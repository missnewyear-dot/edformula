"""Read public GIR BO data for a single legal entity. No PDF dependency."""
import argparse
import json
import math
import re
from datetime import datetime, timezone
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from http.client import HTTPException

BASE = 'https://bo.nalog.gov.ru'
BALANCE = ('1110', '1150', '1170', '1200', '1230', '1240', '1250',
           '1300', '1400', '1430', '1500', '1520', '1540', '1600', '1700')
RESULT = ('2110', '2120', '2210', '2220', '2200', '2400')


class GirboError(Exception):
    pass


def clean(value):
    return re.sub(r'<[^>]+>', '', str(value if value is not None else '')).strip()


def obj(value):
    return value if isinstance(value, dict) else {}


def num(value):
    if type(value) in (int, float) and math.isfinite(value):
        return value
    return None


def get_json(path, params=None):
    url = BASE + path + ('?' + urlencode(params) if params else '')
    req = Request(url, headers={'User-Agent': 'Edformula-Prototype/0.14.4',
                                'Accept': 'application/json', 'Referer': BASE + '/search'})
    # Два GET максимум при сетевом сбое. HTTP-отказы не повторяем.
    for attempt in range(2):
        try:
            with urlopen(req, timeout=10) as response:
                data = response.read(10_000_001)
                if len(data) > 10_000_000:
                    raise GirboError('Слишком большой ответ ГИР БО')
                return json.loads(data)
        except HTTPError as exc:
            raise GirboError(f'ГИР БО: HTTP {exc.code}') from exc
        except ValueError as exc:
            raise GirboError('Формат ответа ГИР БО не распознан.') from exc
        except (URLError, OSError, HTTPException) as exc:
            if attempt:
                raise GirboError('Не удалось получить ответ от ГИР БО после повторного запроса.') from exc


def rows(form, prefix, codes):
    return {code: num(obj(form).get(prefix + code)) for code in codes}


def indicator(value, status, note=''):
    return {'value': value, 'status': status, 'note': note}


def metrics(report):
    b, f = report['balance'], report['financialResult']
    assets, equity = b['1600'], b['1300']
    a = equity / assets if equity is not None and assets is not None and assets > 0 else None
    autonomy = indicator(None, 'unknown', 'Недостаточно данных') if a is None else indicator(
        round(a, 6), 'green' if a >= .5 else 'yellow' if a >= .3 else 'red')
    profitability = indicator(None, 'unknown', 'Нет достаточных данных о прибыли от продаж и расходах')
    if report['formType'] == 'full':
        revenue, profit = f['2110'], f['2200']
        expenses = [f[k] for k in ('2120', '2210', '2220')]
        if revenue is not None and profit is not None and expenses[0] is not None:
            known = sum(abs(v) for v in expenses if v is not None)
            # Missing optional expenses are not silently assumed to be zero.
            # Allow the result only if the disclosed sales-profit equation reconciles.
            if known > 0 and abs(revenue - profit - known) < 0.000001:
                p = profit / known * 100
                note = ('Незаполненные расходы; сумма согласуется с выручкой и прибылью от продаж'
                        if any(v is None for v in expenses) else 'Полная себестоимость')
                profitability = indicator(round(p, 6), 'green' if p >= 10 else 'yellow' if p >= 0 else 'red', note)
    elif report['formType'] == 'simplified':
        profitability['note'] = 'Упрощенная форма: прибыль от продаж отдельно не подтверждена'
    return {'autonomy': autonomy, 'profitability': profitability,
            'wear': indicator(None, 'unknown', 'Запросить первоначальную стоимость и накопленную амортизацию ОС')}


def parse_reports(raw, inn):
    if not isinstance(raw, list):
        raise GirboError('Неизвестный формат списка отчетов')
    years = {}
    warnings = []
    for report in raw:
        if not isinstance(report, dict):
            raise GirboError('Неизвестный формат записи отчета')
        year = clean(report.get('period'))
        if not re.fullmatch(r'20\d{2}', year):
            continue
        if clean(obj(report.get('organizationInfo')).get('inn')) != inn:
            warnings.append(f'{year}: ИНН отчета не подтвержден')
            continue
        corrections = report.get('typeCorrections')
        if not isinstance(corrections, list):
            warnings.append(f'{year}: список корректировок недоступен')
            continue
        for item in corrections:
            if clean(obj(item).get('type')) != '12':
                continue
            c = obj(obj(item).get('correction'))
            if not c:
                warnings.append(f'{year}: годовая форма недоступна')
                continue
            if clean(obj(c.get('bfoOrganizationInfo')).get('inn')) != inn:
                warnings.append(f'{year}: ИНН корректировки не подтвержден')
                continue
            rid, version = c.get('id'), clean(c.get('correctionVersion'))
            if type(rid) is not int or rid <= 0 or not version.isdigit():
                warnings.append(f'{year}: не определена версия отчета')
                continue
            years.setdefault(int(year), []).append((int(version), rid, c))
    result = []
    for year in sorted(years, reverse=True)[:3]:
        candidates = years[year]
        latest = max(x[0] for x in candidates)
        top = {rid: c for v, rid, c in candidates if v == latest}
        if len(top) != 1:
            warnings.append(f'{year}: неоднозначная последняя корректировка')
            continue
        rid, c = next(iter(top.items()))
        knd = clean(c.get('knd'))
        form_type = {'0710099': 'full', '0710096': 'simplified'}.get(knd, 'unknown')
        b, f = obj(c.get('balance')), obj(c.get('financialResult'))
        if clean(b.get('okud')) != '0710001':
            b = {}
        if clean(f.get('okud')) != '0710002':
            f = {}
        if not b and not f:
            warnings.append(f'{year}: поддерживаемые формы отсутствуют')
            continue
        # Адрес в отчётности относится к её периоду. Его тип из формы не выводим.
        org = obj(c.get('bfoOrganizationInfo'))
        r = {'organization': {k: clean(org[k]) for k in ('fullName','kpp','address','okved2')
                              if isinstance(org.get(k), str)},
             'year': year, 'reportId': rid, 'correctionVersion': latest,
             'datePresent': c.get('datePresent'), 'knd': knd, 'formType': form_type,
             'unit': 'thousand_rub' if form_type != 'unknown' and year >= 2020 else 'unknown',
             'unitBasis': 'report_format_not_pdf',
             'balance': rows(b, 'current', BALANCE),
             'financialResult': rows(f, 'current', RESULT),
             'previousBalance': rows(b, 'previous', BALANCE),
             'previousFinancialResult': rows(f, 'previous', RESULT)}
        if not any(v is not None for form in ('balance', 'financialResult') for v in r[form].values()):
            warnings.append(f'{year}: числовые показатели недоступны')
            continue
        r['metrics'] = metrics(r) if form_type != 'unknown' else {
            key: indicator(None, 'unknown', 'Неизвестная форма отчета')
            for key in ('autonomy', 'profitability', 'wear')}
        result.append(r)
    return result, warnings


def get_company_finance(inn, ogrn=None):
    if not re.fullmatch(r'[0-9]{10}', inn) or (ogrn is not None and not re.fullmatch(r'[0-9]{13}', ogrn)):
        raise GirboError('Проверьте ИНН и ОГРН юридического лица')
    result = {'inn': inn, 'ogrn': ogrn, 'source': 'ГИР БО ФНС', 'sourceUrl': BASE + '/',
              'fetchedAt': datetime.now(timezone.utc).isoformat(), 'reports': [], 'warnings': []}
    search = get_json('/advanced-search/organizations/search', {'query': inn, 'page': 0, 'size': 20})
    content = obj(search).get('content')
    total = obj(search).get('totalElements')
    if not isinstance(content, list) or type(total) is not int or total < len(content):
        raise GirboError('Неизвестный формат поиска ГИР БО')
    if total == 0 and not content:
        return dict(result, status='not_found', message='Поиск ГИР БО не вернул организацию. Запросить отчетность у контрагента.')
    matches = [r for r in content if clean(obj(r).get('inn')) == inn
               and (ogrn is None or clean(obj(r).get('ogrn')) == ogrn)]
    if len(matches) != 1 or total > len(content):
        return dict(result, status='unverified', message='Организация в ГИР БО не идентифицирована однозначно')
    # При поиске по одному ИНН допустима только одна точная запись с корректным ОГРН.
    number = clean(matches[0].get('ogrn'))
    if not re.fullmatch(r'[0-9]{13}', number) or int(number[:12]) % 11 % 10 != int(number[-1]):
        return dict(result, status='unverified', message='ГИР БО не подтвердил корректный ОГРН')
    result.update(ogrn=number, name=clean(matches[0].get('fullName') or matches[0].get('shortName')))
    result['profile'] = {k: clean(matches[0][k]) for k in ('shortName','region','city','settlement','okved2')
                         if isinstance(matches[0].get(k), str)}
    oid = matches[0].get('id')
    if type(oid) is not int or oid <= 0:
        raise GirboError('Не получен ID организации ГИР БО')
    reports, warnings = parse_reports(get_json(f'/nbo/organizations/{oid}/bfo/'), inn)
    result.update(organizationId=oid, reports=reports, warnings=warnings)
    if not reports:
        return dict(result, status='no_reports', message='Доступные годовые показатели не получены. Запросить отчетность.')
    latest = reports[0]
    current, previous = (latest['financialResult']['2110'], latest['previousFinancialResult']['2110'])
    growth = (current / previous - 1) * 100 if current is not None and previous is not None and previous > 0 else None
    result['revenueChange'] = indicator(None, 'unknown', 'Нет сопоставимых данных') if growth is None else indicator(
        round(growth, 6), 'yellow' if growth < 0 else 'green', 'По сравнительным данным последнего отчета; не итоговый рейтинг')
    return dict(result, status='ok')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('inn')
    parser.add_argument('ogrn')
    args = parser.parse_args()
    try:
        print(json.dumps(get_company_finance(args.inn, args.ogrn), ensure_ascii=False, indent=2, allow_nan=False))
    except GirboError as exc:
        print(str(exc))
        raise SystemExit(1)
