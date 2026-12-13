
// ==================================================
// ЕДИНАЯ ФОРМУЛА
// Версия 0.15.0
// Онлайн-ЕГРЮЛ + налоговая база ФНС
// ==================================================

const APP_VERSION = "0.15.0";
const API_URL = "https://edformula.onrender.com";
const UNKNOWN = "Не проверено";


// 1. СТРУКТУРА ПРОВЕРКИ

const checkGroups = [
    {
        id: "registration",
        title: "Регистрационные сведения",
        source: "ЕГРЮЛ / ЕГРИП",
        url: "https://egrul.nalog.ru/",
        fields: [
            "Полное наименование",
            "ИНН",
            "ОГРН / ОГРНИП",
            "КПП",
            "Дата регистрации",
            "Возраст организации",
            "Статус организации",
            "Наличие ликвидации",
            "Юридический адрес",
            "Достоверность юридического адреса",
            "Основной вид деятельности",
            "Код ОКВЭД",
            "Руководитель",
            "Должность руководителя",
            "Дата выписки"
        ]
    },
    {
        id: "founders",
        title: "Учредители и уставный капитал",
        source: "ЕГРЮЛ",
        url: "https://egrul.nalog.ru/",
        fields: [
            "Количество участников",
            "Состав участников",
            "Физические лица",
            "Юридические лица",
            "Государственное участие",
            "Муниципальное участие",
            "Размеры долей в процентах",
            "Номинальная стоимость долей",
            "Структура собственности",
            "Размер уставного капитала",
            "Оценка размера капитала",
            "Контроль распределения долей"
        ]
    },
    {
        id: "finance",
        title: "Финансы и имущество",
        source: "ГИР БО",
        url: "https://bo.nalog.gov.ru/",
        fields: [
            "Отчетный период",
            "Наличие бухгалтерской отчетности",
            "Выручка",
            "Чистая прибыль / убыток",
            "Основные средства — строка 1150",
            "Финансовые вложения — строка 1240",
            "Денежные средства — строка 1250",
            "Общая стоимость активов",
            "Динамика финансовых показателей",
            "Сведения об оборудовании",
            "Сведения о транспортных средствах",
            "Сведения о зданиях и сооружениях",
            "Подтверждение наличия имущества",
            "Обременения имущества при наличии сведений"
        ]
    },
    {
        id: "taxes",
        title: "Налоги и задолженности",
        source: "ФНС России",
        url: "https://www.nalog.gov.ru/opendata/7707329152-debtam/",
        fields: [
            "Налоговая задолженность",
            "Недоимка",
            "Пени",
            "Штрафы",
            "Уплаченные налоги",
            "Налоговые правонарушения",
            "Доходы организации",
            "Расходы организации",
            "Дата актуальности сведений"
        ]
    },
    {
        id: "courts",
        title: "Арбитражные дела",
        source: "КАД Арбитр",
        url: "https://kad.arbitr.ru/",
        fields: [
            "Общее количество судебных дел",
            "Количество текущих дел",
            "Дела в качестве истца",
            "Дела в качестве ответчика",
            "Суммы исковых требований",
            "Даты подачи исков",
            "Иски от 1 млн рублей",
            "Последовательность крупных исков",
            "Интервалы между исками",
            "Оценка по критерию юриста"
        ]
    },
    {
        id: "bankruptcy",
        title: "Банкротство",
        source: "Федресурс / ЕФРСБ / КАД Арбитр",
        url: "https://fedresurs.ru/",
        fields: [
            "Действующая процедура банкротства",
            "История банкротства",
            "Банкротные судебные дела",
            "Участие в качестве должника",
            "Намерения кредиторов",
            "Публикации о банкротстве",
            "Предвестники банкротства"
        ]
    },
    {
        id: "enforcement",
        title: "Исполнительные производства",
        source: "ФССП",
        url: "https://fssp.gov.ru/iss/ip",
        fields: [
            "Действующие производства",
            "Количество производств",
            "Сумма задолженности",
            "Основания взыскания"
        ]
    },
    {
        id: "accounts",
        title: "Банковские счета",
        source: "БАНКИНФОРМ / ФНС",
        url: "https://service.nalog.ru/bi.do",
        fields: [
            "Решения о приостановлении операций",
            "Дата решения",
            "Статус решения"
        ]
    },
    {
        id: "documents",
        title: "Документы и полномочия",
        source: "Документы контрагента",
        fields: [
            "Актуальная выписка ЕГРЮЛ",
            "Устав",
            "Регистрационные документы",
            "Приказ о назначении директора",
            "Доверенность",
            "Срок действия доверенности",
            "Право на заключение договора",
            "Лицензии",
            "Допуски",
            "Бухгалтерская отчетность",
            "Перечень недостающих документов"
        ]
    }
];


// 2. ПРОВЕРКА ИНН

function validateINN(inn) {

    if (
        !/^(\d{10}|\d{12})$/.test(inn) ||
        /^0+$/.test(inn)
    ) {
        return false;
    }

    const digits = [...inn].map(Number);

    const checksum = weights =>
        weights.reduce(
            (sum, weight, i) =>
                sum + weight * digits[i], 0
        ) % 11 % 10;

    if (digits.length === 10) {
        return digits[9] === checksum(
            [2, 4, 10, 3, 5, 9, 4, 6, 8]
        );
    }

    return (
        digits[10] === checksum(
            [7, 2, 4, 10, 3, 5, 9, 4, 6, 8]
        ) &&
        digits[11] === checksum(
            [3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8]
        )
    );
}


// 3. ОБЛАСТЬ РЕЗУЛЬТАТОВ

const checkInput = document.getElementById("inn");
const checkResult = document.getElementById("result");

const checkPanel = document.createElement("div");

checkPanel.id = "checkPanel";
checkPanel.hidden = true;

checkResult.after(checkPanel);

let checkRun = 0;


// 4. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ

const moneyFormat = new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB"
});

function hasNumber(value) {
    return (
        (typeof value === "number" ||
         typeof value === "string") &&
        String(value).trim() !== "" &&
        Number.isFinite(Number(value)) &&
        Number(value) >= 0
    );
}

function formatRub(value) {
    return hasNumber(value)
        ? moneyFormat.format(Number(value))
        : UNKNOWN;
}

function checkAmount(value) {
    return moneyFormat.format(value / 100);
}

function formatPercent(value) {
    return hasNumber(value)
        ? Number(value).toLocaleString("ru-RU", {
            maximumFractionDigits: 10
        }) + "%"
        : UNKNOWN;
}

function checkText(parent, tag, text) {

    const element = document.createElement(tag);

    element.textContent = String(text ?? UNKNOWN);

    parent.appendChild(element);

    return element;
}

function checkRow(parent, name, value) {

    const row = document.createElement("p");

    checkText(row, "strong", name + ": ");

    row.appendChild(
        document.createTextNode(
            String(value ?? UNKNOWN)
        )
    );

    parent.appendChild(row);
}

function checkDivider(parent) {
    parent.appendChild(document.createElement("hr"));
}

function checkLink(parent, url, title) {

    const link = checkText(parent, "a", title);

    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
}


// 5. ЗАГРУЗКА JSON

async function loadJSON(
    path,
    allowMissing = false,
    timeoutMs = 15000
) {

    const controller = new AbortController();

    const timeout = setTimeout(
        () => controller.abort(),
        timeoutMs
    );

    try {

        const response = await fetch(path, {
            cache: "no-store",
            signal: controller.signal
        });

        if (response.status === 404 && allowMissing) {
            return null;
        }

        if (!response.ok) {

            let message = "HTTP " + response.status;

            try {

                const error = await response.json();

                if (typeof error.message === "string") {
                    message = error.message;
                }

            } catch (_) {}

            throw new Error(message);
        }

        return await response.json();

    } catch (error) {

        if (error.name === "AbortError") {
            throw new Error(
                "Превышено время ожидания источника"
            );
        }

        if(error instanceof TypeError)throw new Error('Нет связи с источником. Проверьте сеть или откройте реестр вручную.');
        throw error;

    } finally {

        clearTimeout(timeout);
    }
}


// 6. НАЛОГОВАЯ БАЗА ФНС

async function findFNSCompany(inn) {

    const shard = inn.slice(-3);

    const [manifest, database] = await Promise.all([

        loadJSON("./fns_database/manifest.json"),

        loadJSON(
            "./fns_database/" + shard + ".json"
        )
    ]);

    if (
        manifest.version !== 1 ||
        manifest.dataset !== "7707329152-debtam" ||
        manifest.scope !== "archive" ||
        manifest.unit !== "kopecks" ||
        manifest.shards !== 1000 ||
        !Number.isSafeInteger(manifest.organizations) ||
        manifest.organizations < 1 ||
        typeof manifest.asOf !== "string" ||
        typeof manifest.documentDate !== "string"
    ) {
        throw new Error("Ошибка паспорта базы ФНС");
    }

    if (
        database.version !== 1 ||
        database.scope !== "archive" ||
        database.unit !== "kopecks" ||
        database.shard !== shard ||
        database.asOf !== manifest.asOf ||
        database.documentDate !== manifest.documentDate ||
        !database.records ||
        typeof database.records !== "object" ||
        Array.isArray(database.records) ||
        database.count !== Object.keys(database.records).length
    ) {
        throw new Error("Ошибка структуры базы ФНС");
    }

    const record = Object.prototype.hasOwnProperty.call(
        database.records,
        inn
    )
        ? database.records[inn]
        : null;

    if (
        record &&
        (
            record.asOf !== manifest.asOf ||
            record.documentDate !== manifest.documentDate ||
            typeof record.sourceFile !== "string"
        )
    ) {
        throw new Error("Ошибка даты или источника записи");
    }

    return {
        manifest,
        localArchive: manifest.localArchive===true || database.localArchive===true,
        record,
        totals: record
            ? checkDebtTotals(record)
            : null
    };
}

function checkDebtTotals(record) {

    if (
        typeof record.name !== "string" ||
        !Array.isArray(record.items) ||
        !record.items.length
    ) {
        throw new Error("Некорректная запись ФНС");
    }

    const totals = {
        arrears: 0,
        penalties: 0,
        fines: 0,
        total: 0
    };

    for (const item of record.items) {

        if (!item || typeof item.tax !== "string") {
            throw new Error("Не указан вид платежа");
        }

        for (const key of Object.keys(totals)) {

            if (
                !Number.isSafeInteger(item[key]) ||
                item[key] < 0
            ) {
                throw new Error("Некорректная сумма ФНС");
            }

            totals[key] += item[key];

            if (!Number.isSafeInteger(totals[key])) {
                throw new Error(
                    "Превышен допустимый размер суммы"
                );
            }
        }

        if (
            item.arrears +
            item.penalties +
            item.fines !== item.total
        ) {
            throw new Error("Суммы ФНС не совпадают");
        }
    }

    return totals;
}


// 7. ПРОВЕРКА СТРУКТУРЫ ЕГРЮЛ

function validateEgrulData(data, inn) {

    if (
        !data ||
        data.inn !== inn ||
        typeof data.name !== "string" ||
        !data.name.trim() ||
        !/^\d{13}$/.test(data.ogrn) ||
        !window.efManualData.validOGRN(data.ogrn) ||
        (data.mode !== 'search' && (typeof data.statementDate !== 'string' || !parseDate(data.statementDate))) ||
        !Array.isArray(data.participants)
    ) {
        throw new Error(
            "Некорректная запись ЕГРЮЛ"
        );
    }

    for (const participant of data.participants) {

        if (
            !participant ||
            typeof participant !== "object" ||
            Array.isArray(participant)
        ) {
            throw new Error(
                "Некорректная запись участника"
            );
        }
    }

    return data;
}


// 8. ОНЛАЙН-ПОЛУЧЕНИЕ ЕГРЮЛ

async function findEGRULCompany(inn) {

    let onlineError;

    try {

        const path = API_URL + "/api/egrul/" + encodeURIComponent(inn);
        const run = checkRun;
        let response;
        try {
            response = await loadJSON(path, false, 110000);
        } catch (error) {
            // Один повтор только при явном обрыве связи ФНС, без повтора HTTP-отказов.
            if (run !== checkRun || error.message !== "Соединение с ФНС прервано") throw error;
            await new Promise(resolve => setTimeout(resolve, 1200));
            if (run !== checkRun) throw error;
            response = await loadJSON(path, false, 110000);
        }

        if (
            response.status !== "success" ||
            (response.company?.mode === 'search'
                ? response.company.pdfReceived !== false
                : response.company?.pdfReceived !== true || !['online','partial'].includes(response.company.mode))
        ) {
            throw new Error(
                response.message ||
                "Получение выписки не подтверждено"
            );
        }

        const data = validateEgrulData(
            response.company,
            inn
        );

        return {
            data,
            mode: ['search','partial'].includes(data.mode) ? data.mode : response.cached ? 'cache' : 'online',
            cached:response.cached===true,
            sourceElapsed: response.sourceElapsedSeconds
        };

    } catch (error) {

        onlineError = error.message;
    }

    // Резерв: сохраненная выписка

    const saved = await loadJSON(
        "./data/egrul/" + inn + ".json",
        true
    ).catch(()=>null);

    if (saved == null) {

        throw new Error(
            "Онлайн-ЕГРЮЛ недоступен: " +
            onlineError.replace(/\.$/,'') +
            ". Резервная выписка не получена."
        );
    }

    return {
        data: validateEgrulData(saved, inn),
        mode: "saved",
        onlineError
    };
}


// 9. ДАТЫ И ВОЗРАСТ ОРГАНИЗАЦИИ

function parseDate(value) {

    const match = /^(\d{2})\.(\d{2})\.(\d{4})$/
        .exec(value || "");

    if (!match) {
        return null;
    }

    const day = Number(match[1]);
    const month = Number(match[2]) - 1;
    const year = Number(match[3]);

    const date = new Date(
        Date.UTC(year, month, day)
    );

    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month ||
        date.getUTCDate() !== day
    ) {
        return null;
    }

    return date;
}

function companyAge(registrationDate, statementDate) {

    const registered = parseDate(registrationDate);
    const statement = parseDate(statementDate);

    if (
        !registered ||
        !statement ||
        registered > statement
    ) {
        return UNKNOWN;
    }

    let years =
        statement.getUTCFullYear() -
        registered.getUTCFullYear();

    if (
        statement.getUTCMonth() <
            registered.getUTCMonth()
        ||
        (
            statement.getUTCMonth() ===
                registered.getUTCMonth()
            &&
            statement.getUTCDate() <
                registered.getUTCDate()
        )
    ) {
        years--;
    }

    return years +
        " (полных лет на дату выписки)";
}


// 10. ОЦЕНКА УСТАВНОГО КАПИТАЛА

function capitalAssessment(capital) {

    if (!hasNumber(capital)) {
        return UNKNOWN;
    }

    const value = Number(capital);

    if (value <= 10000) {
        return (
            "Небольшой размер капитала. " +
            "Требует внимания по предварительному " +
            "критерию юриста. Сам по себе не доказывает " +
            "ненадежность организации."
        );
    }

    if (value >= 500000) {
        return (
            "Положительный фактор по предварительному " +
            "критерию юриста. Не является гарантией " +
            "платежеспособности."
        );
    }

    return (
        "Промежуточный размер капитала. " +
        "Критерий оценки требует согласования."
    );
}


// 11. УЧРЕДИТЕЛИ И ДОЛИ

const ownerKinds = {
    individual: "Физическое лицо",
    legal: "Юридическое лицо",
    government: "Государственное участие",
    municipal: "Муниципальное участие",
    unknown: "Тип не установлен"
};

function ownershipData(data) {

    const owners = data.participants;

    const knownShares = owners.length > 0 &&
        owners.every(p =>
            hasNumber(p.sharePercent) &&
            Number(p.sharePercent) <= 100
        );

    const shareSum = knownShares
        ? owners.reduce(
            (sum, p) => sum + Number(p.sharePercent), 0
        )
        : null;

    const nominalKnown = owners.length > 0 &&
        owners.every(p => hasNumber(p.nominalRub));

    const nominalSum = nominalKnown
        ? owners.reduce(
            (sum, p) => sum + Number(p.nominalRub), 0
        )
        : null;

    const reconciled = (
        data.sharesReconciled === true &&
        shareSum !== null &&
        Math.abs(shareSum - 100) < 0.000001 &&
        nominalSum !== null &&
        hasNumber(data.capitalRub) &&
        Number(data.capitalRub)>0 &&
        owners.every(p=>Number(p.sharePercent)>0&&Math.abs(Number(p.nominalRub)-Number(data.capitalRub)*Number(p.sharePercent)/100)<=.005+Number.EPSILON*Number(data.capitalRub)) &&
        Math.abs(
            nominalSum - Number(data.capitalRub)
        ) < 0.005
    );

    function byKind(kind) {

        if (!owners.length) {
            return UNKNOWN;
        }

        const selected = owners.filter(
            p => p.kind === kind
        );

        if (!selected.length) {
            return "В извлеченных записях не указаны";
        }

        const allKnown = selected.every(
            p => hasNumber(p.sharePercent)
        );

        const percent = allKnown
            ? selected.reduce(
                (sum, p) =>
                    sum + Number(p.sharePercent), 0
            )
            : null;

        return selected.length +
            " участн.; " + formatPercent(percent);
    }

    return {
        owners,
        reconciled,
        shareSum,
        nominalSum,
        individuals: byKind("individual"),
        legal: byKind("legal"),
        government: byKind("government"),
        municipal: byKind("municipal")
    };
}


// 12. РЕГИСТРАЦИОННЫЕ СВЕДЕНИЯ

function registrationValues(inn, data, tax) {

    const values = {
        "ИНН": inn + " (контрольные цифры верны)"
    };

    if (!data) {

        if (tax?.record) {
            values["Полное наименование"] =
                tax.record.name +
                " (из налоговой выгрузки)";
        }

        return values;
    }

    const okved = /^(\d+(?:\.\d+)*)\s+(.+)$/
        .exec(data.mainOkved || "");

    return {
        ...values,

        "Полное наименование": data.name,

        "ОГРН / ОГРНИП": data.ogrn,

        "КПП": data.kpp,

        "Дата регистрации": data.registrationDate,

        "Возраст организации": companyAge(
            data.registrationDate,
            data.statementDate
        ),

        "Статус организации": data.status,

        "Наличие ликвидации": null,

        "Юридический адрес": data.address,

        "Достоверность юридического адреса":
            data.addressReliability,

        "Основной вид деятельности":
            okved ? okved[2] : data.mainOkved,

        "Код ОКВЭД": okved ? okved[1] : null,

        "Руководитель": data.director,

        "Должность руководителя": data.directorRole,

        "Дата выписки": data.statementDate
    };
}


// 13. СВЕДЕНИЯ ОБ УЧРЕДИТЕЛЯХ

function foundersValues(data, ownership) {

    if (!data || !ownership) {
        return {};
    }

    return {

        "Количество участников":
            ownership.owners.length || UNKNOWN,

        "Состав участников":
            ownership.owners.length
                ? "См. подробный перечень ниже"
                : UNKNOWN,

        "Физические лица":
            ownership.individuals,

        "Юридические лица":
            ownership.legal,

        "Государственное участие":
            ownership.government,

        "Муниципальное участие":
            ownership.municipal,

        "Размеры долей в процентах":
            formatPercent(ownership.shareSum),

        "Номинальная стоимость долей":
            formatRub(ownership.nominalSum),

        "Структура собственности":
            "Прямые участники по выписке. " +
            "Конечные бенефициары и происхождение " +
            "средств не проверены.",

        "Размер уставного капитала":
            formatRub(data.capitalRub),

        "Оценка размера капитала":
            capitalAssessment(data.capitalRub),

        "Контроль распределения долей":
            ownership.reconciled
                ? "Суммы согласованы"
                : "Требуется дополнительная проверка"
    };
}


// 14. НАЛОГОВЫЕ СВЕДЕНИЯ

function taxValues(tax) {

    if (!tax) {
        return {};
    }

    const values = {

        "Дата актуальности сведений":
            tax.manifest.asOf
    };

    if (!tax.record) {

        values["Налоговая задолженность"] =
            "Запись в опубликованной выгрузке " +
            "не найдена. Отсутствие задолженности " +
            "не подтверждено.";

        return values;
    }

    return {

        ...values,

        "Налоговая задолженность":
            checkAmount(tax.totals.total),

        "Недоимка":
            checkAmount(tax.totals.arrears),

        "Пени":
            checkAmount(tax.totals.penalties),

        "Штрафы":
            checkAmount(tax.totals.fines)
    };
}


// 15. ПОДРОБНЫЙ ПЕРЕЧЕНЬ УЧАСТНИКОВ

function renderOwners(parent, ownership) {

    if (!ownership?.owners.length) {
        return;
    }

    checkDivider(parent);

    checkText(parent, "h3", "Участники организации");

    ownership.owners.forEach((owner, index) => {

        checkText(
            parent,
            "h4",
            (index + 1) + ". " +
            (owner.name || UNKNOWN)
        );

        checkRow(
            parent,
            "Тип участника",
            ownerKinds[owner.kind] ||
            "Тип не установлен"
        );

        checkRow(
            parent,
            "Размер доли",
            formatPercent(owner.sharePercent)
        );

        checkRow(
            parent,
            "Номинальная стоимость",
            formatRub(owner.nominalRub)
        );

        if (
            hasNumber(owner.sharePercent) &&
            Number(owner.sharePercent) <= 100
        ) {

            const track = document.createElement("div");

            track.style.height = "8px";
            track.style.background = "#dddddd";
            track.style.margin = "8px 0";

            const bar = document.createElement("div");

            bar.style.height = "100%";
            bar.style.background = "#777777";
            bar.style.width =
                Number(owner.sharePercent) + "%";

            track.appendChild(bar);
            parent.appendChild(track);
        }

        checkDivider(parent);
    });
}


// 16. РАСШИФРОВКА ЗАДОЛЖЕННОСТИ

function renderTaxDetails(parent, tax) {

    if (!tax?.record) {
        return;
    }

    checkDivider(parent);

    checkText(
        parent,
        "h3",
        "Расшифровка задолженности"
    );

    for (const item of tax.record.items) {

        checkText(parent, "strong", item.tax);

        checkRow(
            parent,
            "Недоимка",
            checkAmount(item.arrears)
        );

        checkRow(
            parent,
            "Пени",
            checkAmount(item.penalties)
        );

        checkRow(
            parent,
            "Штрафы",
            checkAmount(item.fines)
        );

        checkRow(
            parent,
            "Всего",
            checkAmount(item.total)
        );

        checkDivider(parent);
    }

    checkRow(
        parent,
        "Исходный XML-файл",
        tax.record.sourceFile
    );
}


// 17. РЕЖИМ ПОЛУЧЕНИЯ ЕГРЮЛ

function egrulDescription(result) {
    if (['search','partial'].includes(result.mode)) {
        const scope=result.mode==='search'?'ФНС подтвердила реквизиты в поиске по ИНН. Выписка не подтверждена.':'Выписка разобрана частично.';
        return [scope,result.data.partialReason,result.cached?'Использован временный кеш.':''].filter(Boolean).join(' ');
    }

    if (result.mode === "online") {

        return (
            "Получена свежая выписка ЕГРЮЛ " +
            "непосредственно из ФНС."
        );
    }

    if (result.mode === "cache") {

        return (
            "Использована выписка из временного " +
            "серверного кеша. Повторный запрос " +
            "в ФНС не выполнялся."
        );
    }

    return (
        "Онлайн-запрос не выполнен: " +
        result.onlineError.replace(/\.$/,'') +
        ". Использована сохраненная выписка " +
        "от " + result.data.statementDate + "."
    );
}


// 18. ЕДИНАЯ КАРТОЧКА КОНТРАГЕНТА

function checkRender(
    inn,
    egrulResult,
    tax,
    egrulMessage,
    taxMessage,
    elapsed
) {

    const egrul = egrulResult?.data ?? null;

    const ownership = egrul && !['search','partial'].includes(egrul.mode)
        ? ownershipData(egrul)
        : null;

    checkPanel.replaceChildren();
    checkPanel.hidden = false;

    checkText(checkPanel, "h2", "Карточка контрагента");

    checkText(
        checkPanel,
        "h3",
        egrul?.name ||
        tax?.record?.name ||
        egrulResult?.finance?.name ||
        "Наименование не установлено"
    );

    checkRow(checkPanel, "ИНН", inn);

    checkRow(
        checkPanel,
        "Тип ИНН",
        inn.length === 10
            ? "Юридическое лицо"
            : "Физическое лицо, возможно ИП"
    );

    checkRow(
        checkPanel,
        "Дата проверки",
        new Date().toLocaleString("ru-RU")
    );

    checkRow(
        checkPanel,
        "Время автоматического поиска",
        elapsed.toFixed(2) + " сек."
    );

    checkRow(
        checkPanel,
        "Версия приложения",
        APP_VERSION
    );

    const partial =
        (egrul ? 2 : 0) +
        (tax ? 1 : 0);

    checkRow(
        checkPanel,
        "Полностью проверено блоков",
        "0 из 9"
    );

    checkRow(
        checkPanel,
        "Частично проверено блоков",
        partial + " из 9"
    );

    checkDivider(checkPanel);


    // КРАТКИЙ РЕЗУЛЬТАТ

    checkText(
        checkPanel,
        "h2",
        "Краткий результат проверки"
    );

    checkRow(checkPanel, "ЕГРЮЛ", egrulMessage);
    checkRow(checkPanel, "Налоговая база", taxMessage);

    if (egrul) {

        const modes = {
            partial: "Регистрационные разделы выписки",
            search: "Реквизиты из поиска ФНС",
            online: "Онлайн-запрос в ФНС",
            cache: "Временный серверный кеш",
            saved: "Сохраненная выписка"
        };

        checkRow(
            checkPanel,
            "Режим получения ЕГРЮЛ",
            modes[egrulResult.mode]
        );

        checkRow(
            checkPanel,
            "Дата выписки ЕГРЮЛ",
            egrul.statementDate || "Не подтверждена"
        );

        if (egrul.retrievedAt) {

            const retrieved = new Date(egrul.retrievedAt);

            if (!Number.isNaN(retrieved.getTime())) {

                checkRow(
                    checkPanel,
                    "Дата получения выписки",
                    retrieved.toLocaleString("ru-RU")
                );
            }
        }

        checkRow(
            checkPanel,
            "Руководитель",
            egrul.director
        );

        checkRow(
            checkPanel,
            "Уставный капитал",
            formatRub(egrul.capitalRub)
        );

        checkRow(
            checkPanel,
            "Возраст организации",
            companyAge(
                egrul.registrationDate,
                egrul.statementDate
            )
        );

        checkRow(
            checkPanel,
            "Количество участников",
            egrul.participants.length || UNKNOWN
        );
    }

    if (tax?.record) {

        checkRow(
            checkPanel,
            "Задолженность",
            checkAmount(tax.totals.total)
        );
    }

    if (tax) {

        checkRow(
            checkPanel,
            "Дата налоговых сведений",
            tax.manifest.asOf
        );
    }

    checkDivider(checkPanel);


    // ДЕВЯТЬ РАЗДЕЛОВ ПРОВЕРКИ

    const values = {

        registration:
            registrationValues(inn, egrul, tax),

        founders:
            foundersValues(egrul, ownership),

        taxes:
            taxValues(tax)
    };

    const statuses = {

        registration:
            egrul
                ? "проверено частично"
                : "не проверено",

        founders:
            ownership
                ? "проверено частично"
                : "не проверено",

        taxes:
            tax?.record
                ? "проверено частично"
                : tax
                    ? "запись не найдена"
                    : "не проверено"
    };

    for (const group of checkGroups) {

        const details = document.createElement("details");

        details.open = false;

        checkText(
            details,
            "summary",
            group.title + " — " +
            (statuses[group.id] || "не проверено")
        );

        checkRow(details, "Источник", group.source);

        if (
            group.id === "registration" ||
            group.id === "founders"
        ) {

            checkText(details, "p", egrulMessage);

            if (egrul) {

                checkRow(
                    details,
                    "Дата выписки",
                    egrul.statementDate
                );
            }
        }

        if (group.id === "taxes") {

            checkText(details, "p", taxMessage);

            if (tax) {

                checkRow(
                    details,
                    "Организаций в выгрузке",
                    tax.manifest.organizations
                        .toLocaleString("ru-RU")
                );

                checkRow(
                    details,
                    "Дата сведений",
                    tax.manifest.asOf
                );

                checkRow(
                    details,
                    "Дата формирования документов",
                    tax.manifest.documentDate
                );
            }
        }

        for (const field of group.fields) {

            checkRow(
                details,
                field,
                values[group.id]?.[field] ?? UNKNOWN
            );
        }

        if (group.id === "founders") {
            renderOwners(details, ownership);
        }

        if (group.id === "taxes") {
            renderTaxDetails(details, tax);
        }

        if (group.url) {

            checkLink(
                details,
                group.url,
                "Открыть официальный источник"
            );
        }

        checkPanel.appendChild(details);
    }


    // ПРЕДВАРИТЕЛЬНОЕ ЗАКЛЮЧЕНИЕ

    checkDivider(checkPanel);

    checkText(
        checkPanel,
        "h2",
        "Предварительное заключение"
    );

    const automatic = checkPanel.efAutomatic = [];
    const registry = "ЕГРЮЛ · " + (egrul?.statementDate || "дата не указана");

    if (
        egrul &&
        hasNumber(egrul.capitalRub) &&
        Number(egrul.capitalRub) <= 10000
    ) {

        automatic.push({target:"capital",title:"Уставный капитал",actual:formatRub(egrul.capitalRub),
            rule:"При сумме до 10 000 ₽ включительно требуется уточнение.",source:registry,
            action:"Сверьте внесение капитала и достаточность ресурсов под договор."});

        checkText(
            checkPanel,
            "p",
            "Требует внимания: небольшой уставный " +
            "капитал — " +
            formatRub(egrul.capitalRub) + "."
        );
    }

    if (tax?.record && tax.totals.total > 0) {

        automatic.push({target:"tax",title:"Задолженность в выгрузке ФНС",actual:checkAmount(tax.totals.total),
            rule:"При наличии долга нужно актуальное подтверждение.",source:"ФНС · срез на " + tax.manifest.asOf,
            action:"Запросите свежую справку и подтверждение погашения."});

        checkText(
            checkPanel,
            "p",
            "Требует внимания: в выгрузке ФНС на " +
            tax.manifest.asOf +
            " отражена задолженность " +
            checkAmount(tax.totals.total) +
            ". Необходимо уточнить ее актуальное состояние."
        );
    }

    checkPanel.efSharesCheck = ownership?.reconciled ? {
        target:"ownersForm",kind:"info",title:"Сверка долей по выписке",
        actual:"Доли — 100%. Номиналы — "+formatRub(ownership.nominalSum)+". Капитал совпадает.",
        rule:"Сумма долей 100%, номиналы соответствуют долям и капиталу.",source:registry,
        action:"Отдельно проверьте участников и конечных бенефициаров."
    } : null;
    if (ownership && !ownership.reconciled) {

        const missing = ownership.shareSum === null || ownership.nominalSum === null || !hasNumber(egrul.capitalRub);
        automatic.push({target:"ownersForm",kind:missing?"missing":"warning",title:"Сверка долей по выписке",
            actual:"Участников в выписке — " + ownership.owners.length + ". Доли — " + (ownership.shareSum === null ? "нет полных данных" : formatPercent(ownership.shareSum)) +
                ". Номиналы — " + (ownership.nominalSum === null ? "нет полных данных" : formatRub(ownership.nominalSum)) + ". Капитал — " + formatRub(egrul.capitalRub),
            rule:"Сумма долей 100%, номиналы соответствуют долям и капиталу.",source:registry,
            action:"Сверьте каждого участника с полной выпиской и документами."});

        checkText(
            checkPanel,
            "p",
            "Требуется дополнительная проверка " +
            "состава участников, долей и соответствия каждого номинала капиталу."
        );
    }

    if (!egrul) {

        checkText(
            checkPanel,
            "p",
            "Регистрационные сведения и учредители " +
            "не подтверждены."
        );
    }

    if (egrulResult?.mode === "saved") {

        checkText(
            checkPanel,
            "p",
            "Использована сохраненная выписка. " +
            "Необходимо проверить актуальность сведений."
        );
    }

    if (!tax?.record) {

        checkText(
            checkPanel,
            "p",
            "Отсутствие налоговой задолженности " +
            "не подтверждено."
        );
    }

    checkText(
        checkPanel,
        "p",
        "Окончательная оценка контрагента невозможна. " +
        "Необходимо завершить остальные проверки."
    );

    checkText(
        checkPanel,
        "button",
        "Сохранить проверку"
    ).disabled = true;

    checkText(
        checkPanel,
        "button",
        "Скачать отчет"
    ).disabled = true;
}


// 19. ЗАПУСК ПРОВЕРКИ

async function checkCompany() {

    const button = document.getElementById("checkButton");

    if (button.disabled) {
        return;
    }

    const run = ++checkRun;

    const started = performance.now();

    const inn = checkInput.value.trim();

    // Для ИП предыдущая карточка и отступы сводки не нужны.
    checkPanel.classList.remove('ef-dashboard','ef-show-meta');
    checkPanel.replaceChildren();
    checkPanel.hidden = true;

    if (!validateINN(inn)) {

        checkResult.textContent =
            "Проверьте цифры ИНН. Для организации требуется 10 цифр, для памятки ИП — 12.";

        return;
    }

    if (inn.length !== 10) {

        checkResult.textContent = "ИП • ручная проверка без рейтинга";
        checkPanel.hidden=false;
        checkText(checkPanel,'h2','Памятка для ИП • '+inn);
        checkText(checkPanel,'p','1. Получите выписку ЕГРИП. Сверьте ИНН, ОГРНИП, действующий статус, дату и вид деятельности.');
        checkLink(checkPanel,'https://egrul.nalog.ru/','Открыть ЕГРИП');
        checkText(checkPanel,'p','2. Сверьте полномочия подписанта, доверенность, необходимые лицензии и допуски. Проверьте дела, банкротство, исполнительные производства и ограничения счетов.');
        for(const [url,name] of [['https://kad.arbitr.ru/','КАД Арбитр'],['https://fedresurs.ru/','Федресурс'],['https://fssp.gov.ru/iss/ip/','ФССП'],['https://service.nalog.ru/bi.do','БАНКИНФОРМ']])checkLink(checkPanel,url,name);
        checkText(checkPanel,'p','3. Запросите применимые сведения об обязательствах и ресурсах. Запишите источники, дату и вывод отдельно. Отчёт и история юридических лиц здесь не формируются.');
        return;
    }

    button.disabled = true;

    const progress=[];
    function showProgress(){
        if(run!==checkRun)return;
        checkResult.textContent='Поиск · '+Math.floor((performance.now()-started)/1000)+' с. '+progress.join(' · ');
    }
    showProgress();
    const timer=setInterval(showProgress,1000);

    try {

        // Запускаем четыре независимых поиска. Асинхронный ответ от прежнего ИНН
        // не должен ни менять карточку, ни попадать в текущую сводку.
        const request=(label,fn)=>Promise.resolve().then(fn).then(data=>{
            if(run===checkRun){
                progress.push(label+(data?.mode==='saved'?' · резервная копия':data?.data?.name?' · '+data.data.name+', ОГРН '+data.data.ogrn:
                    data?.status==='not_found'||data?.record===null?' · записи нет':
                    data?.status==='ok'&&Number.isInteger(data.count)?' · '+data.count+' чел.':
                    data?.status==='ok'&&data.reports?.length?' · отчётность за '+data.reports[0].year+' г.':
                    data?.record?.name?' · '+checkAmount(data.totals.total)+' на '+data.manifest.asOf:' · ответ получен'));
                showProgress();
            }
            return data;
        },error=>{
            if(run===checkRun){progress.push(label+' · нет ответа');showProgress();}
            throw error;
        });
        const registration=request('ЕГРЮЛ',()=>findEGRULCompany(inn));
        const [registry,debt,financial,workers]=await Promise.allSettled([
            registration,
            request('Долги',()=>findFNSCompany(inn)),
            request('ГИР БО',()=>window.efLookupFinance(inn,registration)),
            request('Штат',()=>window.efLookupStaff(inn))
        ]);
        if(run!==checkRun)return;
        const unavailable=r=>({status:'error',message:r.reason?.message||'Источник недоступен',reports:[]});
        const egrul=registry.status==='fulfilled'?registry.value:{data:null,mode:'error',onlineError:unavailable(registry).message};
        const tax=debt.status==='fulfilled'?debt.value:null;
        const finance=financial.status==='fulfilled'?financial.value:unavailable(financial);
        egrul.staff=workers.status==='fulfilled'?workers.value:unavailable(workers);
        egrul.finance=finance;
        if(egrul.data&&finance.ogrn&&finance.ogrn!==egrul.data.ogrn){
            egrul.finance={status:'unverified',message:'ОГРН в ЕГРЮЛ и ГИР БО различаются. Финансовые показатели исключены до сверки.',reports:[]};
        }
        const egrulMessage=egrul.data?egrulDescription(egrul):egrul.onlineError;
        const taxMessage=tax?(tax.localArchive?'Использован локальный архив ФНС. ':'')+(tax.record?'Организация найдена в выгрузке ФНС.':
            'Запись в выгрузке задолженности не найдена. Отсутствие задолженности не подтверждено.'):
            'Не получена выгрузка ФНС: '+unavailable(debt).message;
        egrul.taxError=tax?null:taxMessage;
        const confirmed=[!!egrul.data&&egrul.mode!=='saved',!!tax?.record,egrul.staff.status==='ok',egrul.finance.status==='ok'].filter(Boolean).length;
        checkResult.textContent=confirmed?
            'Источников с данными: '+confirmed+' из 4. '+(confirmed===4?'Сверьте реквизиты и даты.':'Подробности и ссылки для сверки — в карточке.'):
            'Нет подтверждённых данных. Причины по каждому источнику указаны в карточке.';

        checkRender(
            inn,
            egrul,
            tax,
            egrulMessage,
            taxMessage,
            (performance.now() - started) / 1000
        );

    } catch (error) {

        if (run === checkRun) {

            checkResult.textContent =
                "Ошибка проверки: " + error.message;

            checkPanel.hidden = true;
        }

    } finally {

        clearInterval(timer);

        if (run === checkRun) {
            button.disabled = false;
        }
    }
}


// 20. СБРОС ПРИ ИЗМЕНЕНИИ ИНН

checkInput.addEventListener("input", function () {

    ++checkRun;

    checkPanel.replaceChildren();
    checkPanel.hidden = true;

    checkResult.textContent = "";

    document.getElementById("checkButton").disabled = false;
});


// 21. ОБНОВЛЕНИЕ СТАТУСОВ ИСТОЧНИКОВ

for (
    const details of
    document.querySelectorAll("#sources details")
) {

    const summary = details.querySelector("summary");

    if (!summary) {
        continue;
    }

    const title = summary.textContent.trim();

    for (const p of details.querySelectorAll("p")) {

        if (!p.textContent.includes("Статус:")) {
            continue;
        }

        if (title === "ЕГРЮЛ / ЕГРИП") {

            p.textContent =
                "Статус: подключено онлайн-получение " +
                "выписок ЕГРЮЛ через сервер Render. " +
                "Доступность проверяется при запросе. " +
                "Проверка ИП пока не реализована.";
        }

        if (title === "Открытые данные ФНС") {

            p.textContent =
                "Статус: подключена опубликованная " +
                "выгрузка налоговой задолженности ФНС.";
        }
    }
}


// 22. ОБНОВЛЕНИЕ ВЕРСИИ ПРИЛОЖЕНИЯ

for (
    const p of
    document.querySelectorAll(".version, #settings p")
) {

    if (
        /Версия(?: приложения)?:/.test(p.textContent)
    ) {

        p.textContent =
            "Версия приложения: " + APP_VERSION;
    }
}

// КОНЕЦ МОДУЛЯ
