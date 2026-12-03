
import time
import threading

from flask import Flask, jsonify, request
from egrul import get_company, EgrulError

app = Flask(__name__)

app.json.ensure_ascii = False

VERSION = "0.6-test"

ALLOWED_ORIGIN = (
    "https://missnewyear-dot.github.io"
)

TEST_INN = "7716586011"

test_lock = threading.Lock()

test_cache = {
    "expires": 0,
    "data": None,
    "status": 200
}


# Разрешаем запросы от нашего сайта

@app.after_request
def add_headers(response):

    if request.headers.get("Origin") == ALLOWED_ORIGIN:

        response.headers[
            "Access-Control-Allow-Origin"
        ] = ALLOWED_ORIGIN

        response.headers["Vary"] = "Origin"

    response.headers["Cache-Control"] = "no-store"

    return response


# Главная страница сервера

@app.get("/")
def home():

    return jsonify({
        "service": "Единая формула",
        "version": VERSION,
        "status": "online",
        "health": "/health",
        "egrulTest": "/test-egrul"
    })


# Проверка доступности сервера

@app.get("/health")
def health():

    return jsonify({
        "status": "ok",
        "version": VERSION
    })


# Диагностика подключения к ФНС

@app.get("/test-egrul")
def test_egrul():

    if not test_lock.acquire(blocking=False):

        return jsonify({
            "status": "busy",
            "message": "Проверка уже выполняется"
        }), 429

    try:

        if time.monotonic() < test_cache["expires"]:

            return jsonify({
                **test_cache["data"],
                "cached": True
            }), test_cache["status"]

        started = time.monotonic()

        try:

            data = get_company(TEST_INN)

            result = {
                "status": "success",
                "elapsedSeconds": round(
                    time.monotonic() - started, 2
                ),
                "company": data
            }

            status = 200

        except EgrulError as error:

            result = {
                "status": "error",
                "message": str(error)
            }

            status = 502

        except Exception:

            result = {
                "status": "error",
                "message": (
                    "Не удалось получить ответ ФНС"
                )
            }

            status = 502

        test_cache.update({
            "expires": time.monotonic() + (
                300 if status == 200 else 60
            ),
            "data": result,
            "status": status
        })

        return jsonify({
            **result,
            "cached": False
        }), status

    finally:
        test_lock.release()
