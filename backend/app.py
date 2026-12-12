import time
import threading
import math
import re
from collections import OrderedDict, deque
from flask import Flask, jsonify, request
from egrul import get_company, EgrulError, validate_inn
from girbo import get_company_finance, GirboError

app = Flask(__name__)
app.json.ensure_ascii = False
VERSION = '0.9-api'
ALLOWED_ORIGIN = 'https://missnewyear-dot.github.io'
TEST_INN = '7716586011'
TEST_OGRN = '1077760000735'
CACHE_TTL = 300
ERROR_TTL = 30
MAX_CACHE_SIZE = 100
RATE_WINDOW = 600
RATE_LIMIT = 20

# Independent limits: one live request per source, per process.
class SourceState:
    def __init__(self):
        self.cache = OrderedDict()
        self.request_times = deque()
        self.lock = threading.Lock()
        self.busy = False

states = {'egrul': SourceState(), 'girbo': SourceState()}

@app.after_request
def add_headers(response):
    response.vary.add('Origin')
    if request.headers.get('Origin') == ALLOWED_ORIGIN:
        response.headers['Access-Control-Allow-Origin'] = ALLOWED_ORIGIN
    response.headers['Cache-Control'] = 'no-store'
    return response

@app.get('/')
def home():
    return jsonify({'service': 'Единая формула', 'version': VERSION,
                    'status': 'online', 'health': '/health',
                    'egrulTest': '/test-egrul', 'egrulApi': '/api/egrul/{inn}',
                    'financeTest': '/test-girbo',
                    'financeApi': '/api/finance/{inn}/{ogrn}', 'financeByInn': '/api/finance/{inn}'})

@app.get('/health')
def health():
    return jsonify({'status': 'ok', 'version': VERSION})

def error_response(message, code, retry_after=None):
    response = jsonify({'status': 'error', 'message': message})
    response.status_code = code
    if retry_after is not None:
        response.headers['Retry-After'] = str(retry_after)
    return response

def valid_ogrn(ogrn):
    return (re.fullmatch(r'[0-9]{13}', ogrn) is not None
            and int(ogrn[:12]) % 11 % 10 == int(ogrn[-1]))

def guarded_lookup(source, key, loader, expected_error):
    state = states[source]
    started = time.monotonic()
    with state.lock:
        now = time.monotonic()
        for expired in [k for k, v in state.cache.items() if v['expires'] <= now]:
            del state.cache[expired]
        if key in state.cache:
            entry = state.cache[key]
            state.cache.move_to_end(key)
            return jsonify({**entry['data'], 'cached': True,
                            'elapsedSeconds': round(time.monotonic() - started, 2)}), entry['status']
        if state.busy:
            return error_response('Сервер уже получает сведения этого источника ФНС. Повторите запрос немного позже.', 429, 5)
        while state.request_times and state.request_times[0] <= now - RATE_WINDOW:
            state.request_times.popleft()
        if len(state.request_times) >= RATE_LIMIT:
            retry = max(1, math.ceil(state.request_times[0] + RATE_WINDOW - now))
            return error_response('Достигнут временный лимит запросов к ФНС.', 429, retry)
        state.busy = True
        state.request_times.append(now)
    try:
        try:
            result = loader()
            result['sourceElapsedSeconds'] = round(time.monotonic() - started, 2)
            if result.get('company', {}).get('mode') == 'search':
                result['partial'] = True
            status = 200
        except expected_error as error:
            result = {'status': 'error', 'message': str(error)}
            status = 502
        except Exception as error:
            app.logger.warning('%s error: %s', source, type(error).__name__)
            result = {'status': 'error', 'message': 'Не удалось получить или обработать сведения ФНС'}
            status = 502
        with state.lock:
            state.cache[key] = {'expires': time.monotonic() + (CACHE_TTL if status == 200 and not result.get('partial') else ERROR_TTL),
                                'data': result, 'status': status}
            state.cache.move_to_end(key)
            while len(state.cache) > MAX_CACHE_SIZE:
                state.cache.popitem(last=False)
        return jsonify({**result, 'cached': False,
                        'elapsedSeconds': round(time.monotonic() - started, 2)}), status
    finally:
        with state.lock:
            state.busy = False

def lookup_company(inn):
    inn = inn.strip()
    if not validate_inn(inn):
        return error_response('Некорректный ИНН юридического лица', 400)
    def load():
        data = get_company(inn)
        if data.get('inn') != inn:
            raise EgrulError('ИНН полученной выписки не совпадает')
        if not valid_ogrn(data.get('ogrn') or '') or not data.get('name'):
            raise EgrulError('Не подтверждены реквизиты организации')
        if data.get('mode') != 'search' and data.get('pdfReceived') is not True:
            raise EgrulError('Получение выписки не подтверждено')
        return {'status': 'success', 'company': data}
    return guarded_lookup('egrul', inn, load, EgrulError)

def lookup_finance(inn, ogrn=None):
    inn = inn.strip()
    if not validate_inn(inn) or (ogrn is not None and not valid_ogrn(ogrn)):
        return error_response('Некорректный ИНН или ОГРН юридического лица', 400)
    def load():
        data = get_company_finance(inn, ogrn)
        if data.get('inn') != inn or (ogrn is not None and data.get('ogrn') != ogrn):
            raise GirboError('ИНН или ОГРН ответа ГИР БО не совпадает')
        if data.get('status') not in ('ok', 'not_found', 'unverified', 'no_reports'):
            raise GirboError('Неизвестный статус ответа ГИР БО')
        return data
    return guarded_lookup('girbo', (inn, ogrn), load, GirboError)

@app.get('/api/egrul/<inn>')
def egrul_api(inn):
    return lookup_company(inn)

@app.get('/test-egrul')
def test_egrul():
    return lookup_company(TEST_INN)

@app.get('/api/finance/<inn>')
@app.get('/api/finance/<inn>/<ogrn>')
def finance_api(inn, ogrn=None):
    return lookup_finance(inn, ogrn)

@app.get('/test-girbo')
def test_girbo():
    return lookup_finance(TEST_INN, TEST_OGRN)
