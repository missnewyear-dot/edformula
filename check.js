
// ==================================================
// ЕДИНАЯ ФОРМУЛА
// Версия 0.5
// ЕГРЮЛ + налоговая задолженность ФНС
// ==================================================

const APP_VERSION = "0.5";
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
        )
        &&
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

const moneyFormat = new Intl.NumberFormat(
    "ru-RU",
    {
        style: "currency",
        currency: "RUB"
    }
);

function money(value) {
    return moneyFormat.format(value);
}

function checkAmount(value) {
    return money(value / 100);
}

function hasNumber(value) {
    return (
        value !== null &&
        value !== undefined &&
        String(value).trim() !== "" &&
        Number.isFinite(Number(value)) &&
        Number(value) >= 0
    );
}

function formatRub(value) {
    return hasNumber(value)
        ? money(Number(value))
        : UNKNOWN;
}

function formatPercent(value) {
    return hasNumber(value)
        ? Number(value).toLocaleString("ru-RU") + "%"
        : UNKNOWN;
}

function checkText(parent, tag, text) {

    const element = document.createElement(tag);

    element.textContent = text;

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


// 5. ЗАГРУЗКА ДАННЫХ

async function loadJSON(path, allowMissing = false) {

    const controller = new AbortController();

    const timeout = setTimeout(
        () => controller.abort(),
        15000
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
            throw new Error(
                "HTTP " + response.status
            );
        }

        return await response.json();

    } finally {
        clearTimeout(timeout);
    }
}


// 6. ПОИСК НАЛОГОВОЙ ЗАДОЛЖЕННОСТИ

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

        if (typeof item.tax !== "string") {
            throw new Error("Не указан вид платежа");
        }

        for (const key of Object.keys(totals)) {

            if (
                !Number.isSafeInteger(item[key]) ||
                item[key] < 0
            ) {
                throw new Error(
                    "Некорректная сумма ФНС"
                );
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


// 7. ПОИСК СВЕДЕНИЙ ЕГРЮЛ

async function findEGRULCompany(inn) {

    const data = await loadJSON(
        "./data/egrul/" + inn + ".json",
        true
    );

    if (data === null) {
        return null;
    }

    if (
        data.inn !== inn ||
        typeof data.name !== "string" ||
        !/^\d{13}$/.test(data.ogrn) ||
        typeof data.statementDate !== "string" ||
        !Array.isArray(data.participants)
    ) {
        throw new Error(
            "Некорректная запись ЕГРЮЛ"
        );
    }

    for (const participant of data.participants) {

        if (
            !participant ||
            typeof participant !== "object"
        ) {
            throw new Error(
                "Некорректные сведения об участнике"
            );
        }
    }

    return data;
}


// 8. РАСЧЕТ ВОЗРАСТА ОРГАНИЗАЦИИ

function companyAge(registrationDate, statementDate) {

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


// 9. ОЦЕНКА УСТАВНОГО КАПИТАЛА

function capitalAssessment(capital) {

    if (!hasNumber(capital)) {
        return UNKNOWN;
    }

    const value = Number(capital);

    if (value <= 10000) {
        return (
            "Небольшой размер капитала. " +
            "Требует внимания по комментарию юриста. " +
            "Сам по себе не доказывает ненадежность."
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
        "Промежуточный размер. " +
        "Критерий оценки требует согласования."
    );
}


// 10. ОБРАБОТКА УЧРЕДИТЕЛЕЙ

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
            (sum, p) => sum + Number(p.sharePercent),
            0
        )
        : null;

    const nominalKnown = owners.length > 0 &&
        owners.every(p => hasNumber(p.nominalRub));

    const nominalSum = nominalKnown
        ? owners.reduce(
            (sum, p) => sum + Number(p.nominalRub),
            0
        )
        : null;

    const reconciled = (
        data.sharesReconciled === true &&
        shareSum !== null &&
        Math.abs(shareSum - 100) < 0.000001 &&
        nominalSum !== null &&
        hasNumber(data.capitalRub) &&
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
                (sum, p) => sum + Number(p.sharePercent),
                0
            )
            : null;

        return (
            selected.length + " участн.; " +
            formatPercent(percent)
        );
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


// 11. ЗАПОЛНЕНИЕ РЕГИСТРАЦИОННЫХ СВЕДЕНИЙ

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

        "Полное наименование":
            data.name,

        "ОГРН / ОГРНИП":
            data.ogrn,

        "КПП":
            data.kpp,

        "Дата регистрации":
            data.registrationDate,

        "Возраст организации":
            companyAge(
                data.registrationDate,
                data.statementDate
            ),

        "Статус организации":
            data.status,

        "Юридический адрес":
            data.address,

        "Достоверность юридического адреса":
            data.addressReliability,

        "Основной вид деятельности":
            okved ? okved[2] : data.mainOkved,

        "Код ОКВЭД":
            okved ? okved[1] : null,

        "Руководитель":
            data.director,

        "Должность руководителя":
            data.directorRole,

        "Дата выписки":
            data.statementDate
    };
}


// 12. ЗАПОЛНЕНИЕ СВЕДЕНИЙ ОБ УЧРЕДИТЕЛЯХ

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


// 13. ЗАПОЛНЕНИЕ НАЛОГОВЫХ СВЕДЕНИЙ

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


// 14. ПОДРОБНЫЙ ПЕРЕЧЕНЬ УЧРЕДИТЕЛЕЙ

function renderOwners(parent, ownership) {

    if (!ownership?.owners.length) {
        return;
    }

    checkDivider(parent);

    checkText(
        parent,
        "h3",
        "Участники организации"
    );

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


// 15. РАСШИФРОВКА НАЛОГОВ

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


// 16. ФОРМИРОВАНИЕ ЕДИНОЙ КАРТОЧКИ

function checkRender(
    inn,
    egrul,
    tax,
    egrulMessage,
    taxMessage,
    elapsed
) {

    const ownership = egrul
        ? ownershipData(egrul)
        : null;

    checkPanel.replaceChildren();
    checkPanel.hidden = false;

    checkText(
        checkPanel,
        "h2",
        "Карточка контрагента"
    );

    checkText(
        checkPanel,
        "h3",
        egrul?.name ||
        tax?.record?.name ||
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

    checkRow(
        checkPanel,
        "ЕГРЮЛ",
        egrulMessage
    );

    checkRow(
        checkPanel,
        "Налоговая база",
        taxMessage
    );

    if (egrul) {

        checkRow(
            checkPanel,
            "Дата выписки ЕГРЮЛ",
            egrul.statementDate
        );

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

        checkRow(
            checkPanel,
            "Дата налоговых сведений",
            tax.manifest.asOf
        );
    }

    checkDivider(checkPanel);


    // ФОРМИРУЕМ ДЕВЯТЬ РАЗДЕЛОВ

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
            egrul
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

        checkRow(
            details,
            "Источник",
            group.source
        );

        if (
            group.id === "registration" ||
            group.id === "founders"
        ) {

            checkText(
                details,
                "p",
                egrulMessage
            );

            if (egrul) {
                checkRow(
                    details,
                    "Дата выписки",
                    egrul.statementDate
                );
            }
        }

        if (group.id === "taxes") {

            checkText(
                details,
                "p",
                taxMessage
            );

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

            const value =
                values[group.id]?.[field];

            checkRow(
                details,
                field,
                value ?? UNKNOWN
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


    // 17. ПРЕДВАРИТЕЛЬНОЕ ЗАКЛЮЧЕНИЕ

    checkDivider(checkPanel);

    checkText(
        checkPanel,
        "h2",
        "Предварительное заключение"
    );

    let signals = 0;

    if (
        egrul &&
        hasNumber(egrul.capitalRub) &&
        Number(egrul.capitalRub) <= 10000
    ) {

        signals++;

        checkText(
            checkPanel,
            "p",
            "Требует внимания: небольшой уставный " +
            "капитал — " +
            formatRub(egrul.capitalRub) + "."
        );
    }

    if (tax?.record && tax.totals.total > 0) {

        signals++;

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

    if (ownership && !ownership.reconciled) {

        signals++;

        checkText(
            checkPanel,
            "p",
            "Требуется дополнительная проверка " +
            "состава участников и распределения долей."
        );
    }

    checkRow(
        checkPanel,
        "Выявлено обстоятельств для внимания",
        signals
    );

    if (!egrul) {

        checkText(
            checkPanel,
            "p",
            "Регистрационные сведения и учредители " +
            "не подтверждены."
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


// 18. ОСНОВНАЯ ФУНКЦИЯ ПРОВЕРКИ

async function checkCompany() {

    const button = document.getElementById(
        "checkButton"
    );

    if (button.disabled) {
        return;
    }

    const run = ++checkRun;

    const started = performance.now();

    const inn = checkInput.value.trim();

    checkPanel.replaceChildren();
    checkPanel.hidden = true;

    if (!validateINN(inn)) {

        checkResult.textContent =
            "Ошибка: проверьте правильность ИНН.";

        return;
    }

    if (inn.length !== 10) {

        checkResult.textContent =
            "Контрольные цифры ИНН верны.";

        checkRender(
            inn,
            null,
            null,
            "Проверка ИП пока не подключена.",
            "Налоговая база предназначена для юридических лиц.",
            (performance.now() - started) / 1000
        );

        return;
    }

    button.disabled = true;

    checkResult.textContent =
        "Получаем сведения ЕГРЮЛ и ФНС…";

    try {

        // Оба источника запрашиваются одновременно

        const results = await Promise.allSettled([
            findEGRULCompany(inn),
            findFNSCompany(inn)
        ]);

        if (run !== checkRun) {
            return;
        }

        const egrulResult = results[0];
        const taxResult = results[1];

        const egrul =
            egrulResult.status === "fulfilled"
                ? egrulResult.value
                : null;

        const tax =
            taxResult.status === "fulfilled"
                ? taxResult.value
                : null;

        let egrulMessage;

        if (egrulResult.status === "rejected") {

            egrulMessage =
                "Ошибка получения ЕГРЮЛ: " +
                egrulResult.reason.message;

        } else if (egrul) {

            egrulMessage =
                "Сведения из сохраненной выписки ЕГРЮЛ " +
                "от " + egrul.statementDate +
                ". Не онлайн-запрос.";

        } else {

            egrulMessage =
                "В тестовой базе нет сохраненной " +
                "выписки по этому ИНН. " +
                "Сведения ЕГРЮЛ не проверены.";
        }

        let taxMessage;

        if (taxResult.status === "rejected") {

            taxMessage =
                "Ошибка получения налоговой базы: " +
                taxResult.reason.message;

        } else if (tax?.record) {

            taxMessage =
                "Организация найдена в выгрузке ФНС.";

        } else {

            taxMessage =
                "Запись в выгрузке задолженности " +
                "не найдена. Отсутствие задолженности " +
                "не подтверждено.";
        }

        checkResult.textContent =
            "Автоматический поиск завершен.";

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

        if (run === checkRun) {
            button.disabled = false;
        }
    }
}


// 19. СБРОС ПРИ ИЗМЕНЕНИИ ИНН

checkInput.addEventListener("input", function () {

    ++checkRun;

    checkPanel.replaceChildren();
    checkPanel.hidden = true;

    checkResult.textContent = "";

    document.getElementById(
        "checkButton"
    ).disabled = false;
});


// 20. ОБНОВЛЕНИЕ СТАТУСОВ ИСТОЧНИКОВ

for (
    const details of
    document.querySelectorAll("#sources details")
) {

    const summary =
        details.querySelector("summary");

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
                "Статус: подключена тестовая выписка ЕГРЮЛ. " +
                "Онлайн-получение в разработке.";
        }

        if (title === "Открытые данные ФНС") {

            p.textContent =
                "Статус: подключена полная выгрузка " +
                "налоговой задолженности ФНС.";
        }
    }
}


// 21. ОБНОВЛЕНИЕ ВЕРСИИ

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
