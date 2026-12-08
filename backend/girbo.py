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
        r = {'year': year, 'reportId': rid, 'correctionVersion': latest,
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


def get_company_finance(inn, ogrn):
    if not re.fullmatch(r'\d{10}', inn) or not re.fullmatch(r'\d{13}', ogrn):
        raise GirboError('Необходимы ИНН и ОГРН юридического лица из ЕГРЮЛ')
    result = {'inn': inn, 'ogrn': ogrn, 'source': 'ГИР БО ФНС', 'sourceUrl': BASE + '/',
              'fetchedAt': datetime.now(timezone.utc).isoformat(), 'reports': [], 'warnings': []}
    search = get_json('/advanced-search/organizations/search', {'query': inn, 'page': 0, 'size': 20})
    content = obj(search).get('content')
    total = obj(search).get('totalElements')
    if not isinstance(content, list) or type(total) is not int or total < len(content):
        raise GirboError('Неизвестный формат поиска ГИР БО')
    if total == 0 and not content:
        return dict(result, status='not_found', message='Поиск ГИР БО не вернул организацию. Запросить отчетность у контрагента.')
    matches = [r for r in content if clean(obj(r).get('inn')) == inn and clean(obj(r).get('ogrn')) == ogrn]
    if len(matches) != 1 or total > len(content):
        return dict(result, status='unverified', message='Организация в ГИР БО не идентифицирована однозначно')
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
