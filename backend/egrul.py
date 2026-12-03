
import json
import re
import time
import urllib.request
import urllib.parse
import http.cookiejar

from io import BytesIO
from decimal import Decimal
from datetime import datetime, timezone

import pdfplumber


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

        if len(pdf.pages) > 80:
            raise EgrulError(
                "Выписка слишком большая для прототипа"
            )

        page_count = len(pdf.pages)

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

        for page in pdf.pages:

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

    owners = section(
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
        ),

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

        "mode": "online"

    }


# ==================================================
# 8. ПОЛУЧЕНИЕ СВЕЖЕЙ ВЫПИСКИ ФНС
# ==================================================

def get_company(inn):

    if not validate_inn(inn):
        raise EgrulError("Некорректный ИНН")

    cookies = http.cookiejar.CookieJar()

    opener = urllib.request.build_opener(
        urllib.request.HTTPCookieProcessor(cookies)
    )

    deadline = time.monotonic() + 65

    def request(path, data=None, ajax=True):

        remaining = deadline - time.monotonic()

        if remaining <= 0:
            raise EgrulError(
                "Истекло время ожидания ФНС"
            )

        headers = {
            "User-Agent": "Edformula-Prototype/0.6",
            "Referer": BASE + "/index.html",
            "Accept": "*/*"
        }

        if ajax:

            headers["X-Requested-With"] = (
                "XMLHttpRequest"
            )

        if data is not None:

            data = urllib.parse.urlencode(
                data
            ).encode()

            headers["Content-Type"] = (
                "application/x-www-form-urlencoded"
            )

        req = urllib.request.Request(
            BASE + path,
            data=data,
            headers=headers
        )

        with opener.open(
            req,
            timeout=min(10, remaining)
        ) as response:

            content = response.read(5000001)

            if len(content) > 5000000:

                raise EgrulError(
                    "Превышен допустимый размер ответа"
                )

            return content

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
        if str(row.get("i", "")) == inn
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

    # Запрашиваем PDF-выписку

    pdf_token = company.get("t")

    if not pdf_token:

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

    metadata = {

        "inn": inn,

        "ogrn": ogrn,

        "retrievedAt": datetime.now(
            timezone.utc
        ).isoformat()

    }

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
