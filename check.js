
// ==================================================
// ЕДИНАЯ ФОРМУЛА
// Модуль проверки контрагентов
// Версия 0.4
// Полная поисковая база налоговой задолженности ФНС
// ==================================================

const APP_VERSION = "0.4";


// 1. СТРУКТУРА ПРОВЕРКИ

const checkGroups = [
    {
        id: "registration",
        title: "Регистрационные сведения",
        source: "ЕГРЮЛ / ЕГРИП",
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
            "Руководитель"
        ]
    },
    {
        id: "founders",
        title: "Учредители и уставный капитал",
        source: "ЕГРЮЛ",
        fields: [
            "Состав участников",
            "Физические лица",
            "Юридические лица",
            "Государственное участие",
            "Муниципальное участие",
            "Размеры долей в процентах",
            "Номинальная стоимость долей",
            "Структура собственности",
            "Размер уставного капитала",
            "Оценка размера капитала"
        ]
    },
    {
        id: "finance",
        title: "Финансы и имущество",
        source: "ГИР БО",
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
                sum + weight * digits[i],
            0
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


// 4. ФОРМАТИРОВАНИЕ

const moneyFormat = new Intl.NumberFormat(
    "ru-RU",
    {
        style: "currency",
        currency: "RUB"
    }
);

function checkAmount(value) {
    return moneyFormat.format(value / 100);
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
        document.createTextNode(String(value))
    );

    parent.appendChild(row);
}

function checkDivider(parent) {
    parent.appendChild(document.createElement("hr"));
}


// 5. ЗАГРУЗКА JSON

async function loadJSON(path) {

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

        if (!response.ok) {
            throw new Error(
                "HTTP " + response.status +
                ": " + path
            );
        }

        return await response.json();

    } finally {
        clearTimeout(timeout);
    }
}


// 6. ПОИСК ПО ПОЛНОЙ БАЗЕ ФНС

async function findFNSCompany(inn) {

    const shard = inn.slice(-3);

    const [manifest, database] = await Promise.all([
        loadJSON("./fns_database/manifest.json"),
        loadJSON("./fns_database/" + shard + ".json")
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
        throw new Error(
            "Некорректный паспорт базы ФНС"
        );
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
        throw new Error(
            "Некорректная часть базы ФНС"
        );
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
        throw new Error(
            "Даты или источник записи не совпадают"
        );
    }

    return {
        manifest,
        record,
        shard
    };
}


// 7. РАСЧЕТ ЗАДОЛЖЕННОСТИ

function checkDebtTotals(record) {

    if (
        typeof record.name !== "string" ||
        !Array.isArray(record.items) ||
        !record.items.length
    ) {
        throw new Error(
            "Некорректная запись организации"
        );
    }

    const totals = {
        arrears: 0,
        penalties: 0,
        fines: 0,
        total: 0
    };

    for (const item of record.items) {

        if (typeof item.tax !== "string") {
            throw new Error(
                "Не указан вид платежа"
            );
        }

        for (const key of Object.keys(totals)) {

            if (
                !Number.isSafeInteger(item[key]) ||
                item[key] < 0
            ) {
                throw new Error(
                    "Некорректная денежная сумма"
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
            throw new Error(
                "Несовпадение сумм задолженности"
            );
        }
    }

    return totals;
}


// 8. ССЫЛКИ НА ИСТОЧНИКИ

const sourceLinks = {
    registration: "https://egrul.nalog.ru/",
    founders: "https://egrul.nalog.ru/",
    finance: "https://bo.nalog.gov.ru/",
    taxes: "https://www.nalog.gov.ru/opendata/7707329152-debtam/",
    courts: "https://kad.arbitr.ru/",
    bankruptcy: "https://fedresurs.ru/",
    enforcement: "https://fssp.gov.ru/iss/ip",
    accounts: "https://service.nalog.ru/bi.do"
};


// 9. ФОРМИРОВАНИЕ КАРТОЧКИ

function checkRender(
    inn,
    data,
    totals,
    status,
    message,
    elapsed
) {

    const manifest = data?.manifest ?? null;
    const record = data?.record ?? null;

    checkPanel.replaceChildren();
    checkPanel.hidden = false;

    checkText(
        checkPanel,
        "h2",
        "Карточка контрагента"
    );

    if (record) {

        checkText(
            checkPanel,
            "h3",
            record.name
        );

        checkText(
            checkPanel,
            "p",
            "Наименование из выгрузки ФНС. " +
            "Не сверено с ЕГРЮЛ."
        );
    }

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

    checkRow(
        checkPanel,
        "Полностью проверено блоков",
        "0 из 9"
    );

    checkRow(
        checkPanel,
        "Частично проверено блоков",
        manifest ? "1 из 9" : "0 из 9"
    );

    checkDivider(checkPanel);


    // Краткий результат проверки

    checkText(
        checkPanel,
        "h3",
        "Краткий результат"
    );

    checkText(
        checkPanel,
        "p",
        message
    );

    if (record && totals) {

        checkRow(
            checkPanel,
            "Задолженность по выгрузке ФНС",
            checkAmount(totals.total)
        );

        checkRow(
            checkPanel,
            "По состоянию на",
            manifest.asOf
        );
    }

    checkDivider(checkPanel);


    // Формируем девять разделов

    for (const group of checkGroups) {

        const details = document.createElement("details");

        const isTax = group.id === "taxes";

        details.style.margin = "10px 0";
        details.style.padding = "12px";
        details.style.border = "1px solid #999";
        details.style.borderRadius = "4px";

        checkText(
            details,
            "summary",
            group.title + " — " +
            (isTax ? status : "не проверено")
        );

        checkRow(
            details,
            "Источник",
            group.source
        );

        if (isTax) {

            details.open = true;

            checkText(
                details,
                "p",
                message
            );

            if (manifest) {

                checkRow(
                    details,
                    "Организаций в выгрузке",
                    manifest.organizations.toLocaleString("ru-RU")
                );

                checkRow(
                    details,
                    "Дата сведений",
                    manifest.asOf
                );

                checkRow(
                    details,
                    "Дата формирования документов",
                    manifest.documentDate
                );

                checkRow(
                    details,
                    "Режим",
                    "Поиск по опубликованной выгрузке ФНС"
                );
            }
        }

        for (const field of group.fields) {

            let value = "не проверено";

            if (
                group.id === "registration" &&
                field === "ИНН"
            ) {
                value = inn +
                    " (контрольные цифры верны)";
            }

            if (
                group.id === "registration" &&
                field === "Полное наименование" &&
                record
            ) {
                value = record.name +
                    " (по выгрузке ФНС, без сверки с ЕГРЮЛ)";
            }

            if (isTax && manifest) {

                if (field === "Дата актуальности сведений") {
                    value = manifest.asOf;
                }

                if (
                    field === "Налоговая задолженность" &&
                    !record
                ) {
                    value =
                        "Запись в опубликованной выгрузке " +
                        "не найдена. Текущая задолженность " +
                        "не установлена.";
                }
            }

            if (isTax && record && totals) {

                const values = {
                    "Налоговая задолженность":
                        checkAmount(totals.total),

                    "Недоимка":
                        checkAmount(totals.arrears),

                    "Пени":
                        checkAmount(totals.penalties),

                    "Штрафы":
                        checkAmount(totals.fines),

                    "Дата актуальности сведений":
                        manifest.asOf
                };

                value = values[field] ?? value;
            }

            checkRow(details, field, value);
        }


        // Расшифровка налоговой задолженности

        if (isTax && record && totals) {

            checkDivider(details);

            checkText(
                details,
                "h3",
                "Расшифровка задолженности"
            );

            for (const item of record.items) {

                checkText(
                    details,
                    "strong",
                    item.tax
                );

                checkRow(
                    details,
                    "Недоимка",
                    checkAmount(item.arrears)
                );

                checkRow(
                    details,
                    "Пени",
                    checkAmount(item.penalties)
                );

                checkRow(
                    details,
                    "Штрафы",
                    checkAmount(item.fines)
                );

                checkRow(
                    details,
                    "Всего",
                    checkAmount(item.total)
                );

                checkDivider(details);
            }

            checkRow(
                details,
                "Исходный XML-файл",
                record.sourceFile
            );
        }


        // Переход к официальному источнику

        if (sourceLinks[group.id]) {

            const link = checkText(
                details,
                "a",
                "Открыть официальный источник"
            );

            link.href = sourceLinks[group.id];

            link.target = "_blank";
            link.rel = "noopener noreferrer";
        }

        checkPanel.appendChild(details);
    }


    // 10. ИТОГОВОЕ ЗАКЛЮЧЕНИЕ

    checkDivider(checkPanel);

    checkText(
        checkPanel,
        "h2",
        "Предварительное заключение"
    );

    if (record && totals.total > 0) {

        checkText(
            checkPanel,
            "p",
            "В официальной выгрузке ФНС на " +
            manifest.asOf +
            " отражена задолженность " +
            checkAmount(totals.total) +
            ". Необходимо уточнить ее актуальное состояние."
        );

    } else if (record && totals.total === 0) {

        checkText(
            checkPanel,
            "p",
            "В найденной записи итоговая сумма равна нулю. " +
            "Это не подтверждает отсутствие задолженности " +
            "на текущую дату."
        );

    } else if (manifest) {

        checkText(
            checkPanel,
            "p",
            "Запись о контрагенте в опубликованной " +
            "выгрузке задолженности ФНС не найдена. " +
            "Это не является подтверждением " +
            "отсутствия задолженности."
        );

    } else {

        checkText(
            checkPanel,
            "p",
            "Налоговую задолженность установить не удалось."
        );
    }

    checkText(
        checkPanel,
        "p",
        "Окончательная оценка контрагента невозможна: " +
        "остальные источники еще не подключены."
    );


    // Будущие функции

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


// 11. ЗАПУСК ПРОВЕРКИ

async function checkCompany() {

    const run = ++checkRun;

    const started = performance.now();

    const inn = checkInput.value.trim();

    const button = document.getElementById("checkButton");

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
            "не проверено",
            "Текущая база содержит только юридические лица.",
            (performance.now() - started) / 1000
        );

        return;
    }

    button.disabled = true;

    checkResult.textContent =
        "Выполняется поиск в базе ФНС…";

    try {

        const data = await findFNSCompany(inn);

        const totals = data.record
            ? checkDebtTotals(data.record)
            : null;

        if (run !== checkRun) {
            return;
        }

        const elapsed =
            (performance.now() - started) / 1000;

        checkResult.textContent =
            "Автоматический поиск завершен.";

        checkRender(
            inn,
            data,
            totals,

            data.record
                ? "проверено частично"
                : "запись не найдена",

            data.record
                ? "Организация найдена в выгрузке ФНС."
                : "Запись в выгрузке задолженности отсутствует. " +
                  "Отсутствие задолженности не подтверждено.",

            elapsed
        );

    } catch (error) {

        if (run !== checkRun) {
            return;
        }

        checkResult.textContent =
            "Ошибка получения сведений ФНС.";

        checkRender(
            inn,
            null,
            null,
            "источник недоступен",
            "Не удалось получить данные: " + error.message,
            (performance.now() - started) / 1000
        );

    } finally {

        if (run === checkRun) {
            button.disabled = false;
        }
    }
}


// 12. СБРОС ПРИ ИЗМЕНЕНИИ ИНН

checkInput.addEventListener("input", function () {

    ++checkRun;

    checkPanel.replaceChildren();
    checkPanel.hidden = true;

    checkResult.textContent = "";

    document.getElementById("checkButton").disabled = false;
});


// 13. СТАТУС ИСТОЧНИКОВ

for (
    const details of
    document.querySelectorAll("#sources details")
) {

    const summary = details.querySelector("summary");

    if (
        summary &&
        summary.textContent.trim() ===
        "Открытые данные ФНС"
    ) {

        for (const p of details.querySelectorAll("p")) {

            if (p.textContent.includes("Статус:")) {

                p.textContent =
                    "Статус: поиск по полной выгрузке " +
                    "налоговой задолженности подключен. " +
                    "Доступность проверяется при запросе.";
            }
        }
    }
}


// 14. ОБНОВЛЕНИЕ ВЕРСИИ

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
