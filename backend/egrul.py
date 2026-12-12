
import json
import re
import time
import urllib.request
import urllib.parse
import http.cookiejar
import http.client

from io import BytesIO
from decimal import Decimal
from datetime import datetime, timezone

import pdfplumber
from company_profile import search_profile, statement_profile


BASE = "https://egrul.nalog.ru"


class EgrulError(Exception):
    pass


# ==================================================
# 1. ПРОВЕРКА ИНН
# ==================================================

def validate_inn(inn):

    if not re.fullmatch(r"[0-9]{10}", inn):
        return False

    if inn == "0000000000":
        return False

    weights = [2, 4, 10, 3, 5, 9, 4, 6, 8]

    checksum = sum(
        int(inn[i]) * weights[i]
        for i in range(9)
    ) % 11 % 10

    return checksum == int(inn[9])


# ==================================================
# 2. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
# ==================================================

def clean(value):

    return " ".join((value or "").split())


def number(value):

    if value is None:
        return None

    try:

        result = Decimal(
            value.replace(" ", "").replace(",", ".")
        )

        if result.is_finite() and result >= 0:
            return str(result)

    except Exception:
        pass

    return None


# ==================================================
# 3. АВТОМАТИЧЕСКИЙ РАЗБОР PDF
# ==================================================

def parse_statement(pdf_bytes, metadata):

    sections = []
    row_numbers = []

    with pdfplumber.open(BytesIO(pdf_bytes)) as pdf:

        if not pdf.pages:
            raise EgrulError("Выписка не содержит страниц")

        page_count = len(pdf.pages)
        # Для объёмных выписок читаем только регистрационный блок.
        # Нельзя объявлять распознанными участников и незавершённые разделы.
        partial = page_count > 80
        pages = pdf.pages[:5] if partial else pdf.pages

        first = pdf.pages[0].extract_text() or ""

        date_match = re.search(
            r"\b\d{2}\.\d{2}\.\d{4}\b",
            first
        )

        if not date_match:
            raise EgrulError(
                "Не удалось определить дату выписки"
            )

        statement_date = date_match.group()

        datetime.strptime(
            statement_date,
            "%d.%m.%Y"
        )

        # Читаем таблицы на каждой странице

        for page in pages:

            for table in page.extract_tables():

                for raw in table:

                    if len(raw) != 3:
                        continue

                    a, b, c = map(clean, raw)

                    if (a, b, c) in [
                        (
                            "№ п/п",
                            "Наименование показателя",
                            "Значение показателя"
                        ),
                        ("1", "2", "3")
                    ]:
                        continue

                    if a.isdigit() and b and c:

                        row_numbers.append(int(a))

                        if not sections:
                            raise EgrulError(
                                "Строка вне раздела выписки"
                            )

                        sections[-1][1].append((b, c))

                    elif (
                        a.isdigit()
                        and not b
                        and not c
                        and sections
                    ):

                        sections[-1][1].append(("#", a))

                    elif a and not b and not c:

                        sections.append((a, []))

            page.close()

    if partial and sections:
        # Последний раздел мог продолжаться на шестой странице.
        sections.pop()
    # Контролируем последовательность строк

    if (
        not row_numbers
        or row_numbers != list(
            range(1, row_numbers[-1] + 1)
        )
    ):

        raise EgrulError(
            "Не удалось полностью распознать таблицу выписки"
        )

    # Поиск раздела

    def section(prefix, exact=False):

        found = [
            rows
            for title, rows in sections
            if (
                title == prefix
                if exact
                else title.startswith(prefix)
            )
        ]

        if len(found) > 1:
            raise EgrulError(
                "Неоднозначный раздел: " + prefix
            )

        return found[0] if found else []

    # Поиск одного значения

    def one(rows, label, prefix=False):

        found = [
            value
            for key, value in rows
            if (
                key.startswith(label)
                if prefix
                else key == label
            )
        ]

        return found[0] if len(found) == 1 else None


    # ==================================================
    # 4. РЕГИСТРАЦИОННЫЕ СВЕДЕНИЯ
    # ==================================================

    registration = section(
        "Сведения о регистрации",
        True
    )

    tax = section(
        "Сведения об учете в налоговом органе"
    )

    # Проверяем принадлежность выписки организации

    if (
        one(tax, "ИНН юридического лица")
        != metadata["inn"]
        or one(registration, "ОГРН")
        != metadata["ogrn"]
    ):

        raise EgrulError(
            "ИНН или ОГРН выписки не совпадает с запросом"
        )

    directors = section(
        "Сведения о лице, имеющем право без доверенности"
    )

    name = one(
        section("Наименование"),
        "Полное наименование на русском языке"
    )

    if not name:
        raise EgrulError(
            "Не удалось извлечь наименование организации"
        )

    capital = number(
        one(
            section("Сведения об уставном капитале"),
            "Размер (в рублях)"
        )
    )


    # ==================================================
    # 5. УЧРЕДИТЕЛИ И УЧАСТНИКИ
    # ==================================================

    owners = [] if partial else section(
        "Сведения об участниках / учредителях"
    )

    blocks = []
    block = []

    for key, value in owners:

        if key == "#":

            if block:
                blocks.append(block)

            block = []

        else:

            block.append((key, value))

    if block:
        blocks.append(block)

    participants = []

    for block in blocks:

        person = one(
            block,
            "Фамилия",
            True
        )

        company = one(
            block,
            "Полное наименование"
        )

        if person and not company:

            kind = "individual"

        elif (
            company
            and not person
            and one(block, "ОГРН")
        ):

            kind = "legal"

        else:

            kind = "unknown"

        participants.append({

            "name": person or company,

            "kind": kind,

            "sharePercent": number(
                one(
                    block,
                    "Размер доли (в процентах)"
                )
            ),

            "nominalRub": number(
                one(
                    block,
                    "Номинальная стоимость доли (в рублях)"
                )
            )

        })


    # ==================================================
    # 6. КОНТРОЛЬ ДОЛЕЙ
    # ==================================================

    complete = bool(participants) and all(

        participant["name"]

        and participant["kind"] != "unknown"

        and participant["sharePercent"] is not None

        and participant["nominalRub"] is not None

        and Decimal(participant["sharePercent"]) <= 100

        for participant in participants

    )

    share_sum = (
        sum(
            Decimal(p["sharePercent"])
            for p in participants
        )
        if complete
        else None
    )

    nominal_sum = (
        sum(
            Decimal(p["nominalRub"])
            for p in participants
        )
        if complete
        else None
    )

    reconciled = bool(

        complete

        and share_sum == 100

        and capital is not None

        and nominal_sum == Decimal(capital)

    )


    # ==================================================
    # 7. ГОТОВАЯ КАРТОЧКА КОНТРАГЕНТА
    # ==================================================

    return {

        "source": "ЕГРЮЛ / ФНС России",
        "profile": statement_profile(sections, pdf_bytes, partial),

        "sourceUrl": BASE,

        "retrievedAt": metadata["retrievedAt"],

        "statementDate": statement_date,

        "inn": metadata["inn"],

        "ogrn": metadata["ogrn"],

        "kpp": one(
            tax,
            "КПП юридического лица"
        ),

        "name": name,

        "registrationDate": one(
            registration,
            "Дата регистрации"
        ) or one(registration, "Дата регистрации до 1 июля 2002 года"),

        "address": one(
            section(
                "Место нахождения и адрес юридического лица"
            ),
            "Адрес юридического лица"
        ),

        "director": one(
            directors,
            "Фамилия",
            True
        ),

        "directorRole": one(
            directors,
            "Должность"
        ),

        "mainOkved": one(
            section(
                "Сведения об основном виде деятельности"
            ),
            "Код и наименование вида деятельности"
        ),

        "capitalRub": capital,

        "participants": participants,

        "sharesReconciled": reconciled,

        "status": None,

        "addressReliability": None,

        "pdfReceived": True,

        "pdfSize": len(pdf_bytes),

        "pdfPages": page_count,

        "parsedRows": len(row_numbers),

        "mode": "partial" if partial else "online",
        "pagesRead": len(pages),
        "partialReason": (f"Распознаны регистрационные разделы первых {len(pages)} из {page_count} страниц. "
                          "Сверьте участников, деятельность и остальные разделы по полной выписке." if partial else None)

    }


# ==================================================
# 8. ПОЛУЧЕНИЕ СВЕЖЕЙ ВЫПИСКИ ФНС
# ==================================================

def get_company(inn):

    if not validate_inn(inn):
        raise EgrulError("Некорректный ИНН")

    # Один TLS-сеанс для последовательных шагов ФНС, cookies только в памяти.
    jar = http.cookiejar.CookieJar()
    deadline = time.monotonic() + 55
    client = http.client.HTTPSConnection('egrul.nalog.ru', timeout=9)

    def request(path, data=None, ajax=True):
        headers = {"User-Agent": "Edformula-Prototype/0.14.4",
                   "Referer": BASE + "/index.html", "Accept": "*/*"}
        if ajax:
            headers["X-Requested-With"] = "XMLHttpRequest"
        if data is not None:
            data = urllib.parse.urlencode(data).encode()
            headers["Content-Type"] = "application/x-www-form-urlencoded"
        req = urllib.request.Request(BASE + path, data=data, headers=headers)
        jar.add_cookie_header(req)
        download = path.startswith('/vyp-download/')
        limit = 5_000_000
        # Один повтор безопасного чтения при обрыве, без повтора поискового POST.
        for attempt in range(2):
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise EgrulError("Истекло время ожидания ФНС")
            client.timeout = min(18 if download or data is not None else 9, remaining)
            if client.sock:
                client.sock.settimeout(client.timeout)
            try:
                client.request(req.get_method(), req.selector, body=data, headers=dict(req.header_items()))
                with client.getresponse() as response:
                    jar.extract_cookies(response, req)
                    if response.status != 200:
                        raise EgrulError("ФНС: HTTP " + str(response.status))
                    if response.length is not None and response.length > limit:
                        raise EgrulError("Превышен допустимый размер ответа ФНС")
                    buf = bytearray()
                    while len(buf) <= limit:
                        if time.monotonic() >= deadline:
                            raise EgrulError("Истекло время ожидания ФНС")
                        part = response.read1(min(65536, limit + 1 - len(buf)))
                        if not part:
                            if response.length:
                                raise EgrulError("ФНС передала неполный ответ")
                            return bytes(buf)
                        buf.extend(part)
                    raise EgrulError("Превышен допустимый размер ответа ФНС")
            except (OSError, http.client.HTTPException) as error:
                client.close()
                if attempt or data is not None or download:
                    raise EgrulError("Соединение с ФНС прервано") from error

    def get_json(path, data=None):

        try:

            result = json.loads(
                request(path, data)
            )

        except (ValueError, UnicodeError):

            raise EgrulError(
                "ФНС вернула неожиданный формат ответа"
            )

        if not isinstance(result, dict):

            raise EgrulError(
                "Некорректный ответ ФНС"
            )

        if result.get("captchaRequired"):

            raise EgrulError(
                "ФНС требует CAPTCHA. "
                "Автоматический запрос остановлен."
            )

        return result

    try:
        return _lookup(inn, request, get_json)
    finally:
        client.close()


def _lookup(inn, request, get_json):
    # Открываем официальный сервис

    request("/index.html", ajax=False)

    # Ищем организацию по ИНН

    result = get_json("/", {

        "query": inn,

        "region": "",

        "page": "",

        "PreventChromeAutocomplete": ""

    })

    token = result.get("t")

    if not token:

        raise EgrulError(
            "Не получен идентификатор поиска"
        )

    token = urllib.parse.quote(
        token,
        safe=""
    )

    rows = None

    for attempt in range(5):

        time.sleep(2)

        result = get_json(
            "/search-result/" + token
        )

        if isinstance(result.get("rows"), list):

            rows = result["rows"]

            break

    if rows is None:

        raise EgrulError(
            "Результат поиска не получен"
        )

    matches = [
        row for row in rows
        if isinstance(row, dict) and str(row.get("i", "")) == inn
    ]

    if len(matches) != 1:

        raise EgrulError(
            "Не получена однозначная запись по ИНН"
        )

    company = matches[0]

    ogrn = company.get("o")

    if not isinstance(ogrn, str) or not re.fullmatch(
        r"\d{13}", ogrn
    ):

        raise EgrulError(
            "Не получен корректный ОГРН"
        )

    if int(ogrn[:12]) % 11 % 10 != int(ogrn[12]):
        raise EgrulError("Контрольная цифра ОГРН не совпадает")
    metadata = {"inn": inn, "ogrn": ogrn,
                "retrievedAt": datetime.now(timezone.utc).isoformat()}
    # Поисковая запись ФНС существует независимо от готовности PDF.
    # Не используем её в качестве подтверждения статуса или состава участников.
    raw_name = company.get('n') or company.get('c')
    name = clean(raw_name) if isinstance(raw_name, str) else None
    try:
        result = _statement(company, request, get_json, metadata)
        result["searchProfile"] = search_profile(company)
        return result
    except (EgrulError, ValueError, OSError, http.client.HTTPException) as exc:
        if not name:
            raise EgrulError("Не удалось подтвердить реквизиты ФНС") from exc
        return {**metadata, "name": name, "searchProfile": search_profile(company), "source": "Поиск ЕГРЮЛ ФНС",
                "sourceUrl": BASE, "participants": [], "sharesReconciled": False,
                "status": None, "addressReliability": None, "mode": "search",
                "statementDate": None, "pdfReceived": False,
                "partialReason": str(exc) if isinstance(exc, EgrulError) else "PDF недоступен"}


def _statement(company, request, get_json, metadata):
    # Запрашиваем PDF-выписку

    pdf_token = company.get("t")

    if not isinstance(pdf_token, str) or not pdf_token:

        raise EgrulError(
            "Не получен идентификатор выписки"
        )

    pdf_token = urllib.parse.quote(
        pdf_token,
        safe=""
    )

    get_json(
        "/vyp-request/" + pdf_token
    )

    ready = False

    for attempt in range(10):

        time.sleep(3)

        status = get_json(
            "/vyp-status/" + pdf_token
        )

        if status.get("status") == "ready":

            ready = True

            break

    if not ready:

        raise EgrulError(
            "Выписка не сформирована"
        )

    # Скачиваем выписку

    pdf_bytes = request(
        "/vyp-download/" + pdf_token
    )

    if not pdf_bytes.startswith(b"%PDF-"):

        raise EgrulError(
            "Полученный документ не является PDF"
        )

    # Обрабатываем PDF сразу в памяти сервера

    try:

        return parse_statement(
            pdf_bytes,
            metadata
        )

    except EgrulError:
        raise

    except Exception as error:

        raise EgrulError(
            "Не удалось обработать структуру выписки: "
            + type(error).__name__
        )


# КОНЕЦ МОДУЛЯ
