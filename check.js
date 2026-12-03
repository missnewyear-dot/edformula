
// ==================================================
// ЕДИНАЯ ФОРМУЛА
// Модуль проверки контрагентов
// Версия 0.3
// ==================================================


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
        source: "ФНС / Прозрачный бизнес",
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


// 3. СОЗДАНИЕ ОБЛАСТИ РЕЗУЛЬТАТОВ

const checkPanel = document.createElement("div");

checkPanel.id = "checkPanel";
checkPanel.hidden = true;

const checkResult =
    document.getElementById("result");

const checkInput =
    document.getElementById("inn");

checkResult.after(checkPanel);

let checkRun = 0;


// 4. ФОРМАТИРОВАНИЕ ДЕНЕЖНЫХ СУММ

// В базе ФНС суммы хранятся в копейках.

const checkMoney = new Intl.NumberFormat(
    "ru-RU",
    {
        style: "currency",
        currency: "RUB"
    }
);

const checkAmount = cents =>
    checkMoney.format(cents / 100);


// 5. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ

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
        document.createTextNode(value)
    );

    parent.appendChild(row);
}


// 6. ЗАГРУЗКА БАЗЫ ФНС

async function checkLoadDebts() {

    const response = await fetch(
        "./fns_debts.json",
        {
            cache: "no-store"
        }
    );

    if (!response.ok) {

        throw new Error(
            "Ошибка загрузки базы: HTTP " +
            response.status
        );

    }

    const db = await response.json();

    if (
        db.version !== 1 ||
        db.scope !== "sample" ||
        db.unit !== "kopecks" ||
        typeof db.asOf !== "string" ||
        typeof db.documentDate !== "string" ||
        typeof db.sourceFile !== "string" ||
        !db.records ||
        typeof db.records !== "object" ||
        Array.isArray(db.records) ||
        db.count !== Object.keys(db.records).length ||
        db.count < 1
    ) {

        throw new Error(
            "Неожиданный формат базы ФНС"
        );

    }

    return db;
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
                "Нет названия платежа"
            );

        }

        for (const key of Object.keys(totals)) {

            if (
                !Number.isSafeInteger(item[key]) ||
                item[key] < 0
            ) {

                throw new Error(
                    "Некорректная сумма задолженности"
                );

            }

            totals[key] += item[key];

            if (!Number.isSafeInteger(totals[key])) {

                throw new Error(
                    "Слишком большая сумма"
                );

            }

        }

        if (
            item.arrears +
            item.penalties +
            item.fines !== item.total
        ) {

            throw new Error(
                "Суммы задолженности не совпадают"
            );

        }

    }

    return totals;
}


// 8. ФОРМИРОВАНИЕ КАРТОЧКИ КОНТРАГЕНТА

function checkRender(
    inn,
    db,
    record,
    totals,
    status,
    message
) {

    checkPanel.replaceChildren();

    checkPanel.hidden = false;


    // Заголовок карточки

    checkText(
        checkPanel,
        "h2",
        "Карточка контрагента"
    );


    // Наименование организации из базы ФНС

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


    // Основная информация

    checkRow(
        checkPanel,
        "ИНН",
        inn
    );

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
        "Версия модуля",
        "0.3 — налоговая выборка ФНС"
    );

    checkRow(
        checkPanel,
        "Режим",
        "Проверка по загруженному фрагменту базы, " +
        "не онлайн-запрос в ФНС"
    );

    checkRow(
        checkPanel,
        "Полностью проверено блоков",
        "0 из 9"
    );

    checkRow(
        checkPanel,
        "Частично проверено блоков",
        record ? "1 из 9" : "0 из 9"
    );

    checkRow(
        checkPanel,
        "Поиск в налоговой выборке",
        message
    );

    checkPanel.appendChild(
        document.createElement("hr")
    );


    // Формируем все разделы проверки

    for (const group of checkGroups) {

        const details =
            document.createElement("details");

        details.style.margin = "10px 0";
        details.style.padding = "12px";
        details.style.border = "1px solid #999";
        details.style.borderRadius = "4px";

        const isTax = group.id === "taxes";


        // Заголовок раздела

        checkText(
            details,
            "summary",
            group.title + " — " +
            (
                isTax
                    ? status
                    : "не проверено"
            )
        );

        checkRow(
            details,
            "Источник",
            group.source
        );


        // Автоматически раскрываем налоговый блок

        if (isTax) {

            details.open = true;

            checkText(
                details,
                "p",
                message
            );

            if (db) {

                checkRow(
                    details,
                    "Охват базы",
                    "Один файл, " +
                    db.count +
                    " организаций; неполная выгрузка"
                );

                checkRow(
                    details,
                    "Состояние на",
                    db.asOf
                );

                checkRow(
                    details,
                    "Дата формирования документов",
                    db.documentDate
                );

            }

        }


        // Заполняем поля проверки

        for (const field of group.fields) {

            let value = "не проверено";

            if (isTax && record && totals) {

                const values = {

                    "Налоговая задолженность":
                        checkAmount(totals.total) +
                        " (итог по платежам, пеням " +
                        "и штрафам в выгрузке)",

                    "Недоимка":
                        checkAmount(totals.arrears),

                    "Пени":
                        checkAmount(totals.penalties),

                    "Штрафы":
                        checkAmount(totals.fines),

                    "Дата актуальности сведений":
                        db.asOf

                };

                value = values[field] ?? value;

            }

            checkRow(
                details,
                field,
                value
            );

        }


        // Подробная расшифровка задолженности

        if (isTax && record) {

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

                details.appendChild(
                    document.createElement("hr")
                );

            }

        }


        // Ссылка на официальный источник

        if (isTax) {

            const link = checkText(
                details,
                "a",
                "Официальный набор открытых данных ФНС"
            );

            link.href =
                "https://www.nalog.gov.ru/opendata/7707329152-debtam/";

            link.target = "_blank";

            link.rel = "noopener noreferrer";

            if (db) {

                checkRow(
                    details,
                    "Исходный файл",
                    db.sourceFile
                );

            }

        }

        checkPanel.appendChild(details);

    }


    // 9. ИТОГОВОЕ ЗАКЛЮЧЕНИЕ

    checkPanel.appendChild(
        document.createElement("hr")
    );

    checkText(
        checkPanel,
        "h2",
        "Итоговое заключение"
    );

    if (record && totals.total > 0) {

        checkText(
            checkPanel,
            "p",
            "В выгрузке ФНС на " +
            db.asOf +
            " отражена задолженность: " +
            checkAmount(totals.total) +
            ". Необходимо уточнить актуальное " +
            "состояние задолженности и согласовать " +
            "оценку с юристом."
        );

    } else if (record && totals.total === 0) {

        checkText(
            checkPanel,
            "p",
            "В найденной записи ФНС итоговая сумма " +
            "составляет 0 рублей. Это не подтверждает " +
            "отсутствие задолженности на текущую дату."
        );

    } else {

        checkText(
            checkPanel,
            "p",
            "Недостаточно данных. Отсутствие записи " +
            "не подтверждает отсутствие задолженности."
        );

    }

    checkText(
        checkPanel,
        "p",
        "Общая оценка контрагента невозможна: " +
        "остальные критерии не проверены."
    );


    // Кнопки будущих модулей

    for (const name of [
        "Сохранить проверку",
        "Скачать отчет"
    ]) {

        checkText(
            checkPanel,
            "button",
            name
        ).disabled = true;

    }

}


// 10. ОСНОВНАЯ ФУНКЦИЯ ПРОВЕРКИ

async function checkCompany() {

    const run = ++checkRun;

    const inn = checkInput.value.trim();

    checkPanel.replaceChildren();

    checkPanel.hidden = true;


    // Проверяем правильность ИНН

    if (!validateINN(inn)) {

        checkResult.textContent =
            "Ошибка: проверьте правильность ИНН.";

        return;

    }

    checkResult.textContent =
        "ИНН прошел проверку контрольных цифр. " +
        "Выполняется поиск в базе ФНС…";


    // Выборка содержит только юридических лиц

    if (inn.length !== 10) {

        checkResult.textContent =
            "ИНН прошел проверку контрольных цифр.";

        checkRender(
            inn,
            null,
            null,
            null,
            "не проверено",
            "Эта выборка содержит только юридические лица."
        );

        return;

    }


    // Загружаем базу и ищем организацию

    let db;
    let record;
    let totals;

    try {

        db = await checkLoadDebts();

        record = Object.prototype.hasOwnProperty.call(
            db.records,
            inn
        )
            ? db.records[inn]
            : null;

        totals = record
            ? checkDebtTotals(record)
            : null;

    } catch (error) {

        if (run !== checkRun) {
            return;
        }

        checkResult.textContent =
            "ИНН верен, но база недоступна " +
            "или содержит ошибку.";

        checkRender(
            inn,
            null,
            null,
            null,
            "ошибка источника",
            "Не удалось получить данные: " +
            error.message
        );

        return;

    }


    // Не показываем устаревшие результаты,
    // если пользователь изменил ИНН

    if (run !== checkRun) {
        return;
    }

    checkResult.textContent =
        "ИНН прошел проверку контрольных цифр.";


    // Выводим результат проверки

    checkRender(
        inn,
        db,
        record,
        totals,

        record
            ? "проверено частично"
            : "нет сведений в выборке",

        record
            ? "Организация найдена в загруженной выборке ФНС."
            : "ИНН не найден в загруженной выборке. " +
              "Задолженность не установлена и не опровергнута."
    );

}


// 11. СБРОС ПРИ ИЗМЕНЕНИИ ИНН

checkInput.addEventListener(
    "input",
    function () {

        ++checkRun;

        checkPanel.replaceChildren();

        checkPanel.hidden = true;

        checkResult.textContent = "";

    }
);


// 12. ОБНОВЛЕНИЕ СТАТУСА ИСТОЧНИКОВ

for (
    const details of
    document.querySelectorAll("#sources details")
) {

    const summary =
        details.querySelector("summary");

    if (
        summary &&
        summary.textContent.trim() ===
        "Открытые данные ФНС"
    ) {

        for (const p of details.querySelectorAll("p")) {

            if (p.textContent.includes("Статус:")) {

                p.textContent =
                    "Статус: модуль налоговой задолженности " +
                    "подключен. Наличие файла проверяется " +
                    "при поиске. Охват частичный.";

            }

        }

    }

}


// 13. ОБНОВЛЕНИЕ ВЕРСИИ ПРИЛОЖЕНИЯ

for (
    const p of
    document.querySelectorAll(".version, #settings p")
) {

    if (
        /Версия(?: приложения)?:/.test(p.textContent)
    ) {

        p.textContent = "Версия приложения: 0.3";

    }

}

// КОНЕЦ МОДУЛЯ
