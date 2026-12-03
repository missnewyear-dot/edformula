
// ЕДИНАЯ ФОРМУЛА
// Модуль проверки контрагентов v0.2

// 1. Критерии проверки по требованиям юристов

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


// 2. Проверка контрольных цифр ИНН

function validateINN(inn) {

    if (!/^\d{10}$|^\d{12}$/.test(inn)) {
        return false;
    }

    const digits = inn.split("").map(Number);

    function checksum(weights) {
        return weights.reduce(
            (sum, weight, i) => sum + weight * digits[i],
            0
        ) % 11 % 10;
    }

    if (digits.length === 10) {
        return digits[9] === checksum(
            [2, 4, 10, 3, 5, 9, 4, 6, 8]
        );
    }

    if (digits.length === 12) {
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

    return false;
}


// 3. Создание области результатов

const checkPanel = document.createElement("div");

checkPanel.id = "checkPanel";
checkPanel.hidden = true;

document.getElementById("result").after(checkPanel);


// 4. Основная функция проверки

function checkCompany() {

    const inn = document.getElementById("inn").value.trim();
    const result = document.getElementById("result");

    checkPanel.replaceChildren();
    checkPanel.hidden = true;

    if (!validateINN(inn)) {
        result.textContent =
            "Ошибка: проверьте правильность ИНН.";
        return;
    }

    result.textContent =
        "ИНН прошел проверку контрольных цифр.";

    checkPanel.hidden = false;

    const heading = document.createElement("h2");

    heading.textContent = "Карточка контрагента";

    checkPanel.appendChild(heading);

    const information = [
        "ИНН: " + inn,
        inn.length === 10
            ? "Тип ИНН: юридическое лицо"
            : "Тип ИНН: физическое лицо, возможно ИП",
        "Дата проверки: " +
            new Date().toLocaleString("ru-RU"),
        "Режим: подготовка структуры проверки",
        "Проверено блоков: 0 из " + checkGroups.length
    ];

    information.forEach(text => {
        const p = document.createElement("p");
        p.textContent = text;
        checkPanel.appendChild(p);
    });

    checkPanel.appendChild(
        document.createElement("hr")
    );

    checkGroups.forEach(group => {

        const details = document.createElement("details");

        details.style.margin = "10px 0";
        details.style.padding = "12px";
        details.style.border = "1px solid #999";
        details.style.borderRadius = "4px";

        const summary = document.createElement("summary");

        summary.textContent =
            group.title + " — не проверено";

        details.appendChild(summary);

        const source = document.createElement("p");

        source.textContent =
            "Источник: " + group.source;

        details.appendChild(source);

        group.fields.forEach(field => {

            const row = document.createElement("p");

            const label = document.createElement("strong");

            label.textContent = field + ": ";

            row.appendChild(label);

            row.appendChild(
                document.createTextNode("не проверено")
            );

            details.appendChild(row);
        });

        checkPanel.appendChild(details);
    });

    checkPanel.appendChild(
        document.createElement("hr")
    );

    const conclusionTitle = document.createElement("h2");

    conclusionTitle.textContent = "Итоговое заключение";

    checkPanel.appendChild(conclusionTitle);

    const conclusion = document.createElement("p");

    conclusion.textContent =
        "Недостаточно данных для оценки рисков. " +
        "Источники пока не подключены.";

    checkPanel.appendChild(conclusion);

    const saveButton = document.createElement("button");

    saveButton.textContent = "Сохранить проверку";
    saveButton.disabled = true;

    checkPanel.appendChild(saveButton);

    const reportButton = document.createElement("button");

    reportButton.textContent = "Скачать отчет";
    reportButton.disabled = true;

    checkPanel.appendChild(reportButton);
}


// 5. Сброс результатов при изменении ИНН

document.getElementById("inn").addEventListener(
    "input",
    function () {
        checkPanel.replaceChildren();
        checkPanel.hidden = true;
        document.getElementById("result").textContent = "";
    }
);
