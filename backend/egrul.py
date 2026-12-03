
import json
import re
import time
import urllib.request
import urllib.parse
import http.cookiejar

from datetime import datetime, timezone

BASE = "https://egrul.nalog.ru"


class EgrulError(Exception):
    pass


def get_company(inn):

    if not re.fullmatch(r"[0-9]{10}", inn):
        raise EgrulError("Некорректный ИНН")

    cookies = http.cookiejar.CookieJar()

    opener = urllib.request.build_opener(
        urllib.request.HTTPCookieProcessor(cookies)
    )

    deadline = time.monotonic() + 65

    def request(path, data=None, ajax=True):

        remaining = deadline - time.monotonic()

        if remaining <= 0:
            raise EgrulError("Истекло время ожидания ФНС")

        headers = {
            "User-Agent": "Edformula-Prototype/0.6",
            "Referer": BASE + "/index.html",
            "Accept": "*/*"
        }

        if ajax:
            headers["X-Requested-With"] = "XMLHttpRequest"

        if data is not None:

            data = urllib.parse.urlencode(data).encode()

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
            result = json.loads(request(path, data))
        except (ValueError, UnicodeError):
            raise EgrulError(
                "ФНС вернула неожиданный формат ответа"
            )

        if not isinstance(result, dict):
            raise EgrulError("Некорректный ответ ФНС")

        if result.get("captchaRequired"):
            raise EgrulError(
                "ФНС требует CAPTCHA. "
                "Автоматический запрос остановлен."
            )

        return result

    # Открываем официальный сервис

    request("/index.html", ajax=False)

    # Ищем организацию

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

    token = urllib.parse.quote(token, safe="")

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

    # Запрашиваем выписку

    pdf_token = company.get("t")

    if not pdf_token:
        raise EgrulError(
            "Не получен идентификатор выписки"
        )

    pdf_token = urllib.parse.quote(
        pdf_token,
        safe=""
    )

    get_json("/vyp-request/" + pdf_token)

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

    pdf = request(
        "/vyp-download/" + pdf_token
    )

    if not pdf.startswith(b"%PDF-"):
        raise EgrulError(
            "Полученный документ не является PDF"
        )

    # Возвращаем результат

    return {
        "source": "ЕГРЮЛ / ФНС России",
        "sourceUrl": BASE,
        "retrievedAt": datetime.now(
            timezone.utc
        ).isoformat(),
        "inn": inn,
        "name": company.get("c"),
        "ogrn": company.get("o"),
        "kpp": company.get("p"),
        "pdfReceived": True,
        "pdfSize": len(pdf)
    }
