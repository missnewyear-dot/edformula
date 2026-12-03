
import time
import threading
import math

from collections import OrderedDict, deque
from flask import Flask, jsonify, request
from egrul import get_company, EgrulError, validate_inn


app = Flask(__name__)
app.json.ensure_ascii = False

VERSION = "0.6-api"

ALLOWED_ORIGIN = "https://missnewyear-dot.github.io"

TEST_INN = "7716586011"


# ==================================================
# 1. НАСТРОЙКИ ЗАЩИТЫ И КЕШИРОВАНИЯ
# ==================================================

CACHE_TTL = 300
ERROR_TTL = 30
MAX_CACHE_SIZE = 100

RATE_WINDOW = 600
RATE_LIMIT = 20

cache = OrderedDict()
request_times = deque()

state_lock = threading.Lock()
busy = False


# ==================================================
# 2. РАЗРЕШЕНИЕ ЗАПРОСОВ ОТ НАШЕГО САЙТА
# ==================================================

@app.after_request
def add_headers(response):

    response.vary.add("Origin")

    if request.headers.get("Origin") == ALLOWED_ORIGIN:

        response.headers[
            "Access-Control-Allow-Origin"
        ] = ALLOWED_ORIGIN

    response.headers["Cache-Control"] = "no-store"

    return response


# ==================================================
# 3. ИНФОРМАЦИЯ О СЕРВЕРЕ
# ==================================================

@app.get("/")
def home():

    return jsonify({

        "service": "Единая формула",

        "version": VERSION,

        "status": "online",

        "health": "/health",

        "egrulTest": "/test-egrul",

        "egrulApi": "/api/egrul/{inn}"

    })


@app.get("/health")
def health():

    return jsonify({

        "status": "ok",

        "version": VERSION

    })


# ==================================================
# 4. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
# ==================================================

def error_response(message, code, retry_after=None):

    response = jsonify({

        "status": "error",

        "message": message

    })

    response.status_code = code

    if retry_after is not None:

        response.headers["Retry-After"] = str(
            retry_after
        )

    return response


# ==================================================
# 5. ПРОВЕРКА КОНТРАГЕНТА ПО ИНН
# ==================================================

def lookup_company(inn):

    global busy

    inn = inn.strip()

    if not validate_inn(inn):

        return error_response(
            "Некорректный ИНН юридического лица",
            400
        )

    started = time.monotonic()

    # Проверяем кеш и ограничения запросов

    with state_lock:

        now = time.monotonic()

        expired = [
            key for key, value in cache.items()
            if value["expires"] <= now
        ]

        for key in expired:
            del cache[key]

        if inn in cache:

            entry = cache[inn]

            cache.move_to_end(inn)

            return jsonify({

                **entry["data"],

                "cached": True,

                "elapsedSeconds": round(
                    time.monotonic() - started, 2
                )

            }), entry["status"]

        if busy:

            return error_response(

                "Сервер уже получает сведения ФНС. "
                "Повторите запрос немного позже.",

                429,

                5

            )

        while (
            request_times
            and request_times[0] <= now - RATE_WINDOW
        ):

            request_times.popleft()

        if len(request_times) >= RATE_LIMIT:

            retry_after = max(
                1,
                math.ceil(
                    request_times[0] + RATE_WINDOW - now
                )
            )

            return error_response(

                "Достигнут временный лимит "
                "запросов к ФНС.",

                429,

                retry_after

            )

        busy = True
        request_times.append(now)

    # Получаем и обрабатываем выписку

    try:

        try:

            data = get_company(inn)

            if data.get("inn") != inn:

                raise EgrulError(
                    "ИНН полученной выписки не совпадает"
                )

            if data.get("pdfReceived") is not True:

                raise EgrulError(
                    "Получение выписки не подтверждено"
                )

            result = {

                "status": "success",

                "company": data,

                "sourceElapsedSeconds": round(
                    time.monotonic() - started, 2
                )

            }

            status = 200

        except EgrulError as error:

            result = {

                "status": "error",

                "message": str(error)

            }

            status = 502

        except Exception as error:

            app.logger.warning(
                "EGRUL error: %s",
                type(error).__name__
            )

            result = {

                "status": "error",

                "message": (
                    "Не удалось получить или "
                    "обработать сведения ФНС"
                )

            }

            status = 502

        # Временно сохраняем результат

        with state_lock:

            cache[inn] = {

                "expires": time.monotonic() + (
                    CACHE_TTL
                    if status == 200
                    else ERROR_TTL
                ),

                "data": result,

                "status": status

            }

            cache.move_to_end(inn)

            while len(cache) > MAX_CACHE_SIZE:

                cache.popitem(last=False)

        return jsonify({

            **result,

            "cached": False,

            "elapsedSeconds": round(
                time.monotonic() - started, 2
            )

        }), status

    finally:

        with state_lock:
            busy = False


# ==================================================
# 6. API ДЛЯ ПРОИЗВОЛЬНОГО ИНН
# ==================================================

@app.get("/api/egrul/<inn>")
def egrul_api(inn):

    return lookup_company(inn)


# ==================================================
# 7. СОХРАНЯЕМ СТАРЫЙ ДИАГНОСТИЧЕСКИЙ АДРЕС
# ==================================================

@app.get("/test-egrul")
def test_egrul():

    return lookup_company(TEST_INN)


# КОНЕЦ МОДУЛЯ
