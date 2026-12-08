/* Единая формула 0.7 — расширение проверенного check.js 0.6. */
(() => {
    'use strict';
    const VERSION = '0.7';
    if (typeof findEGRULCompany !== 'function' || typeof checkRender !== 'function' ||
        typeof loadJSON !== 'function' || typeof checkGroups === 'undefined') {
        console.error('Финансовый модуль: отсутствует основной модуль проверки');
        return;
    }
    const originalLookup = findEGRULCompany;
    const originalRender = checkRender;
    const fmt = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 2});
    const valid = value => typeof value === 'number' && Number.isFinite(value);
    const money = (value, report) => {
        if (!valid(value)) return 'Нет данных';
        if (report.unit !== 'thousand_rub') return 'Единица измерения не подтверждена';
        return fmt.format(value * 1000) + ' ₽';
    };
    const dateTime = value => {
        if (typeof value !== 'string' || !value) return 'Нет данных';
        const d = new Date(value);
        return Number.isNaN(d.getTime()) ? value : d.toLocaleString('ru-RU');
    };
    const statuses = {
        ok: 'Отчётность получена',
        not_found: 'Организация не найдена в поиске ГИР БО',
        no_reports: 'Доступные годовые показатели не получены',
        unverified: 'Организация не идентифицирована однозначно',
        error: 'Ошибка получения ГИР БО',
        skipped: 'ГИР БО не проверено',
        not_applicable: 'Проверка ГИР БО для ИП не предусмотрена в текущей версии'
    };
    const stateNames = {green: 'Норма по критерию', yellow: 'Требует внимания', red: 'Риск по критерию', unknown: 'Не оценено'};
    const colors = {green: '#16713e', yellow: '#946000', red: '#b42318', unknown: '#666666'};
    const forms = {full: 'Полная', simplified: 'Упрощённая', unknown: 'Не распознана'};
    const metricList = [
        ['autonomy', 'Коэффициент финансовой независимости', ''],
        ['profitability', 'Рентабельность деятельности', '%'],
        ['wear', 'Износ основных средств', '%']
    ];
    const balanceRows = [
        ['1110','Нематериальные активы'], ['1150','Основные средства (балансовая стоимость)'],
        ['1170','Долгосрочные финансовые вложения'], ['1200','Оборотные активы'],
        ['1230','Дебиторская задолженность'], ['1240','Краткосрочные финансовые вложения'],
        ['1250','Денежные средства и эквиваленты'], ['1300','Капитал и резервы'],
        ['1400','Долгосрочные обязательства'], ['1430','Долгосрочные оценочные обязательства'],
        ['1500','Краткосрочные обязательства'], ['1520','Кредиторская задолженность'],
        ['1540','Краткосрочные оценочные обязательства'], ['1600','Всего активов'], ['1700','Всего пассивов']
    ];
    const resultRows = [
        ['2110','Выручка'], ['2120','Себестоимость продаж'], ['2210','Коммерческие расходы'],
        ['2220','Управленческие расходы'], ['2200','Прибыль (убыток) от продаж'], ['2400','Чистая прибыль (убыток)']
    ];
    function validateFinance(data, inn, ogrn) {
        if (!data || data.inn !== inn || data.ogrn !== ogrn ||
            !Object.hasOwn(statuses, data.status) || !Array.isArray(data.reports)) {
            throw new Error('Ответ финансового API не подтверждён');
        }
        if (data.status === 'ok') {
            if (!data.reports.length || data.reports.length > 3 ||
                !data.reports.every(r => r && Number.isInteger(r.year) && r.year >= 2000 &&
                    r.balance && r.financialResult && r.metrics) ||
                new Set(data.reports.map(r => r.year)).size !== data.reports.length) {
                throw new Error('Некорректная структура финансовой отчётности');
            }
            return {...data, reports: [...data.reports].sort((a,b) => b.year-a.year)};
        }
        return {...data, reports: []};
    }
    // ЕГРЮЛ и налоговая база по-прежнему запускаются параллельно.
    // ГИР БО начинается сразу после подтверждения ИНН и ОГРН по ЕГРЮЛ.
    findEGRULCompany = async function(inn) {
        const run = checkRun;
        const result = await originalLookup(inn);
        const ogrn = result.data?.ogrn;
        if (run !== checkRun) return result;
        if (!/^\d{13}$/.test(ogrn || '')) {
            return {...result, finance: {status:'skipped', message:'ОГРН не подтверждён', reports:[]}};
        }
        try {
            const data = await loadJSON(API_URL + '/api/finance/' + encodeURIComponent(inn) + '/' + encodeURIComponent(ogrn), false, 55000);
            return {...result, finance: validateFinance(data, inn, ogrn)};
        } catch (error) {
            return {...result, finance: {status:'error', message: error?.message || 'Источник недоступен', reports:[]}};
        }
    };
    function financeDescription(data) {
        if (!data) return 'Не проверено: требуется подтверждение ИНН и ОГРН юридического лица';
        return (statuses[data.status] || 'Не проверено') +
            (data.status === 'ok' ? ' (' + data.reports.map(r=>r.year).join(', ') + ')' : '');
    }
    function metric(parent, label, value, suffix) {
        const state = valid(value?.value) && Object.hasOwn(stateNames, value.status) ? value.status : 'unknown';
        const p = document.createElement('p');
        checkText(p, 'strong', label + ': ');
        const amount = checkText(p, 'span', valid(value?.value) ? (suffix === '%' ? fmt.format(value.value) : value.value.toLocaleString('ru-RU',{maximumFractionDigits:6})) + suffix : 'Нет данных');
        amount.style.color = colors[state];
        checkText(p, 'span', ' — ' + stateNames[state]);
        if (value?.note) checkText(p, 'small', ' (' + value.note + ')');
        parent.appendChild(p);
    }
    function table(parent, reports, rows, key) {
        const box = document.createElement('div');
        box.style.overflowX = 'auto';
        const t = document.createElement('table');
        t.style.borderCollapse = 'collapse';
        t.style.width = '100%';
        const header = t.createTHead().insertRow();
        function cell(tr,tag,value) {
            const c=checkText(tr,tag,value);
            c.style.padding='7px'; c.style.border='1px solid #bbb';
            if (tag==='td') c.style.textAlign='right';
            return c;
        }
        cell(header,'th','Показатель');
        reports.forEach(r=>cell(header,'th',r.year));
        const body=t.createTBody();
        rows.forEach(([code,name])=>{
            const tr=body.insertRow();
            const heading=cell(tr,'th',name+' ('+code+')'); heading.style.textAlign='left';
            for(const r of reports) {
                let value = money(r[key]?.[code],r);
                // Коды упрощённой формы могут обозначать укрупнённую статью.
                if(r.formType !== 'full' && valid(r[key]?.[code]) && !['1600','1700','1300','2110','2400'].includes(code)) value += ' *';
                cell(tr,'td',value);
            }
        });
        box.appendChild(t); parent.appendChild(box);
    }
    function recommendations(data) {
        const out=[];
        if (data?.status === 'not_applicable') return ['Финансовая проверка ИП пока не реализована.'];
        if (data?.status !== 'ok') {
            out.push('Запросить годовую бухгалтерскую отчётность и сверить сведения на сайте ГИР БО.');
            return out;
        }
        const latest=data.reports[0];
        if(data.revenueChange?.status==='yellow') out.push('Запросить пояснение причин снижения выручки.');
        for(const [key,label] of metricList) {
            const m=latest.metrics?.[key];
            if (key==='wear') {
                if(!valid(m?.value)) out.push('Запросить первоначальную стоимость основных средств и накопленную амортизацию.');
                else if(m.status!=='green') out.push('Уточнить состояние оборудования и возможность исполнения договора.');
            } else if(!valid(m?.value)) {
                out.push('Запросить данные для расчёта: '+label.toLowerCase()+'.');
            } else if(['yellow','red'].includes(m.status)) out.push('Экономисту: оценить причины отклонения показателя «'+label+'».');
        }
        if(latest.formType!=='full') out.push('Запросить расшифровки укрупнённых статей упрощённой отчётности.');
        out.push('Запросить состав основных средств, дебиторской и кредиторской задолженности, численность работников (РСВ) и сведения о ресурсах для договора.');
        return out;
    }
    function renderFinance(parent,data) {
        parent.replaceChildren();
        checkText(parent,'summary','Финансы и имущество — '+(data?.status==='ok'?'проверено частично':financeDescription(data)));
        checkRow(parent,'Источник','ГИР БО ФНС');
        checkText(parent,'p',financeDescription(data));
        if(data?.message) checkText(parent,'p',data.message);
        if(data?.fetchedAt) checkRow(parent,'Дата получения',dateTime(data.fetchedAt));
        if(typeof data?.cached==='boolean') checkRow(parent,'Режим получения',data.cached?'Временный серверный кеш':'Онлайн-запрос');
        if(valid(data?.sourceElapsedSeconds)) checkRow(parent,'Время запроса к источнику',fmt.format(data.sourceElapsedSeconds)+' сек.');
        if(data?.status==='ok') {
            const reports=data.reports, latest=reports[0];
            checkRow(parent,'Последний отчётный период',latest.year);
            checkRow(parent,'Дата представления',dateTime(latest.datePresent));
            checkRow(parent,'Вид отчётности',forms[latest.formType] || 'Не распознана');
            checkRow(parent,'Выручка',money(latest.financialResult['2110'],latest));
            checkRow(parent,'Чистая прибыль / убыток',money(latest.financialResult['2400'],latest));
            checkText(parent,'h3','Критерии экономиста');
            for(const [key,label,suffix] of metricList) metric(parent,label,latest.metrics?.[key],suffix);
            metric(parent,'Изменение выручки к предыдущему году',data.revenueChange,'%');
            checkText(parent,'small','Цвет показывает оценку отдельного показателя, не итоговую надёжность предприятия.');
            checkText(parent,'h3','Бухгалтерский баланс');
            table(parent,reports,balanceRows,'balance');
            checkText(parent,'h3','Финансовые результаты');
            table(parent,reports,resultRows,'financialResult');
            checkText(parent,'p','* Упрощённая или нераспознанная форма: код может относиться к укрупнённой статье. Для точного состава требуется расшифровка.');
            checkText(parent,'p','Показаны данные соответствующих годовых отчётов. Сравнительные показатели более позднего отчёта могут отличаться. Снижение выручки рассчитано по сравнительным данным последнего отчёта.');
            checkText(parent,'p','Суммы переведены в рубли по нормативной единице формата (тыс. руб.); оригиналы PDF не сверены.');
            for(const r of reports) {
                checkRow(parent,'Отчёт '+r.year, (forms[r.formType]||'Не распознана')+'; КНД '+(r.knd||'не указан')+'; ID '+(r.reportId??'не указан')+'; корректировка '+(r.correctionVersion??'не указана')+'; представлен '+dateTime(r.datePresent));
            }
            if(Array.isArray(data.warnings)) for(const warning of data.warnings) checkText(parent,'p','Предупреждение источника: '+warning);
        }
        checkText(parent,'h3','Что проверить дополнительно');
        const ul=document.createElement('ul');
        for(const item of recommendations(data)) checkText(ul,'li',item);
        parent.appendChild(ul);
        checkLink(parent,'https://bo.nalog.gov.ru/','Открыть официальный источник');
    }
    function directRow(name,value) {
        const p=Array.from(checkPanel.children).find(e=>e.tagName==='P' && e.firstElementChild?.textContent===name+': ');
        if(p) { p.replaceChildren(); checkText(p,'strong',name+': '); p.appendChild(document.createTextNode(String(value))); }
        return p;
    }
    checkRender = function(inn,egrulResult,tax,egrulMessage,taxMessage,elapsed) {
        originalRender(inn,egrulResult,tax,egrulMessage,taxMessage,elapsed);
        const data=inn.length===10 ? egrulResult?.finance : {status:'not_applicable',reports:[]};
        directRow('Версия приложения',VERSION);
        directRow('Частично проверено блоков',((egrulResult?.data?2:0)+(tax?1:0)+(data?.status==='ok'?1:0))+' из 9');
        const section=Array.from(checkPanel.children).find(e=>e.tagName==='DETAILS' && e.querySelector('summary')?.textContent.startsWith('Финансы и имущество — '));
        if(section) renderFinance(section,data);
        const row=directRow('Налоговая база',taxMessage);
        if(row) {
            const p=document.createElement('p');
            checkText(p,'strong','ГИР БО: '); p.appendChild(document.createTextNode(financeDescription(data))); row.after(p);
        }
        const heading=Array.from(checkPanel.children).find(e=>e.tagName==='H2'&&e.textContent==='Предварительное заключение');
        if(heading) {
            const p=document.createElement('p');
            checkText(p,'strong','Финансы: ');
            const items=recommendations(data);
            p.appendChild(document.createTextNode(data?.status==='ok' ? items.join(' ') : financeDescription(data)+'. '+items[0]));
            heading.after(p);
        }
        // Сохраняем исходное число предупреждений и добавляем финансовые отклонения.
        if(data?.status==='ok') {
            const existing=Array.from(checkPanel.children).find(e=>e.tagName==='P' && e.firstElementChild?.textContent==='Выявлено обстоятельств для внимания: ');
            const old=Number(existing?.textContent.split(': ').pop());
            const flags=[...Object.values(data.reports[0].metrics || {}),data.revenueChange].filter(m=>['yellow','red'].includes(m?.status)).length;
            if(existing && Number.isFinite(old)) directRow('Выявлено обстоятельств для внимания',old+flags);
        }
        // Невыявленные сведения не получают зелёный итоговый статус.
    };
    for(const p of document.querySelectorAll('.version, #settings p')) {
        if(/Версия(?: приложения)?:/.test(p.textContent)) p.textContent='Версия приложения: '+VERSION;
    }
    for(const d of document.querySelectorAll('#sources details')) {
        if(d.querySelector('summary')?.textContent.trim()==='ГИР БО') {
            for(const p of d.querySelectorAll('p')) if(p.textContent.includes('Статус:')) p.textContent='Статус: подключено получение годовой отчётности через Render; доступность проверяется при запросе.';
        }
    }
})();
