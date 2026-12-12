"""Дополнительные реквизиты только из идентифицированной записи ФНС."""
import re
import time
from threading import Lock

_pdf_lock = Lock()  # PDFium требует последовательных вызовов даже для разных PDF.


def text(value):
    return ' '.join(value.split()) if isinstance(value, str) else ''


def search_profile(row):
    # Дата r из поиска может относиться к присвоению ОГРН.
    kpp = text(row.get('p'))
    return {'shortName': text(row.get('c')), 'region': text(row.get('rn')),
            'kpp': kpp if re.fullmatch(r'\d{4}[0-9A-Z]{2}\d{3}', kpp) else ''}


def _branch_rows(content):
    """Связь по границе раздела и последовательной нумерации полей одной записи."""
    start = re.search(r'Сведения о филиалах и представительствах\s+(?:Филиалы|Представительства)\b', content)
    if not start:
        return []
    content = content[start.end():].split('Сведения о записях, внесенных в')[0]
    headers = list(re.finditer(r'\b(\d+) ГРН и дата внесения в ЕГРЮЛ сведений о данном (филиале|представительстве)\b', content))
    result = []
    for i, head in enumerate(headers[:150]):
        stop = headers[i+1].start() if i+1 < len(headers) else len(content)
        block = content[head.end():min(stop, head.end()+2100)]
        number = int(head[1])
        branch = head[2] == 'филиале'
        noun = 'филиала' if branch else 'представительства'
        def value(pattern):
            matches = list(re.finditer(r'\b(\d+) '+pattern+r' (.{1,330}?) (\d+) ГРН\b', block))
            if len(matches) == 1:
                found = matches[0]
                if (number < int(found[1]) <= number+6 and int(found[3]) == int(found[1])+1
                        and not re.search(r'ГРН|Страница|КПП |Выписка из', found[2])):
                    return found[2]
            return ''
        name = value(r'Наименовани[еи] '+noun)
        address = value(r'Адрес места нахождения '+noun+r' на территории Российской Федерации')
        codes = re.findall(r'КПП '+noun+r':\s*(\d{4}[0-9A-Z]{2}\d{3})\b', block)
        country = value(r'Страна места нахождения '+noun+r' за пределами территории Российской Федерации')
        if name or address or country or len(codes) == 1:
            result.append({'kind': 'Филиал' if branch else 'Представительство',
                           'name': name, 'address': address, 'country': country, 'row': number,
                           'kpp': codes[0] if len(codes) == 1 else ''})
    return result


def _branches(pdf_bytes):
    # Быстрое извлечение текста без дополнительного разбора таблиц.
    # На неполном документе не выдаём количество найденного за число всех подразделений.
    import pypdfium2 as pdfium
    with _pdf_lock:
        doc = pdfium.PdfDocument(pdf_bytes)
        try:
            pages = []
            end = time.monotonic() + 1.5
            for i in range(min(80, len(doc))):
                if time.monotonic() >= end:
                    break
                page = doc[i]
                try:
                    layer = page.get_textpage()
                    try:
                        data = layer.get_text_bounded()
                    finally:
                        layer.close()
                finally:
                    page.close()
                body = text(data.split('Страница ')[0])
                pages.append(body[:16000])
                if 'Сведения о записях, внесенных в' in body:
                    break
            return _branch_rows(' '.join(pages))
        finally:
            doc.close()


def statement_profile(sections, pdf_bytes, partial):
    # Поля контактов извлекаются по подписанным строкам именно организации.
    # Игнорируем контакты заявителей, регистраторов, участников и филиалов.
    def values(headings, labels):
        return list(dict.fromkeys(v for title, rows in sections if title in headings
                                  for k,v in rows if k in labels and v and len(v) <= 500))

    def single(headings, labels):
        matches = values(headings, labels)
        return matches[0] if len(matches) == 1 else ''

    location = ['Место нахождения и адрес юридического лица']
    short_name = single(['Наименование'], ['Сокращенное наименование на русском языке',
                                           'Сокращённое наименование на русском языке'])
    status = single(['Сведения о состоянии юридического лица'], ['Состояние юридического лица',
                                                               'Статус юридического лица'])
    if not status and single(['Сведения о прекращении юридического лица'], ['Дата прекращения']):
        status = 'Прекратило деятельность'
    labels = {
        'email': ['Адрес электронной почты юридического лица'],
        'phone': ['Номер телефона юридического лица', 'Телефон юридического лица'],
        'site': ['Официальный сайт юридического лица', 'Адрес официального сайта юридического лица'],
        'social': ['Официальная страница юридического лица в социальной сети']
    }
    contacts = {}
    for kind, keys in labels.items():
        headings = location + keys + ['Сведения о контактных данных юридического лица',
                                      'Сведения об адресе электронной почты юридического лица']
        contacts[kind] = values(headings, keys + (['Адрес электронной почты'] if kind == 'email' else []))
    units = []
    if partial or any(t in ('Филиалы','Представительства','Сведения о филиалах и представительствах')
                      for t, _ in sections):
        try:
            units = _branches(pdf_bytes)
        except Exception:
            # Отсутствие текстового слоя или PDFium не отменяет проверенные реквизиты.
            units = []
    return {'shortName': short_name, 'location': single(location, ['Место нахождения юридического лица']),
            'actualAddresses': values(location, ['Фактический адрес юридического лица']),
            'status': status, 'contacts': contacts, 'units': units}
