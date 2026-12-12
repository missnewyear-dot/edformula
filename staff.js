/* Единая формула 0.8 — численность работников и дополнительные критерии. */
(() => {
    'use strict';
    const VERSION = APP_VERSION;
    const SOURCE = 'https://www.nalog.gov.ru/opendata/7707329152-sshr2019/';
    if (typeof findFNSCompany !== 'function' || typeof checkRender !== 'function' ||
        typeof loadJSON !== 'function' || typeof checkPanel === 'undefined') return;
    const previousRender = checkRender;
    const isCount = n => Number.isSafeInteger(n) && n >= 0;
    const isObject = x => x && typeof x === 'object' && !Array.isArray(x);

    async function lookup(inn) {
        const shard = inn.slice(-3);
        const [manifest, data] = await Promise.all([
            loadJSON('./staff_database/manifest.json'),
            loadJSON('./staff_database/' + shard + '.json')
        ]);
        if (!isObject(manifest) || manifest.version !== 1 ||
            manifest.dataset !== '7707329152-sshr2019' || manifest.shards !== 1000 ||
            manifest.year !== 2025 || manifest.asOf !== '31.12.2025' ||
            manifest.releaseDate !== '25.11.2026' || manifest.organizations !== 1922430 ||
            !isObject(data) || data.version !== 1 || data.year !== manifest.year ||
            data.shard !== shard || !isObject(data.records) ||
            !isCount(data.count) || data.count !== Object.keys(data.records).length) {
            throw new Error('Структура или версия базы численности не подтверждена');
        }
        const localArchive=manifest.localArchive===true||data.localArchive===true;
        if (!Object.hasOwn(data.records, inn)) return {status:'not_found',manifest,localArchive};
        const count = data.records[inn];
        if (!isCount(count)) throw new Error('Некорректное значение численности');
        return {status:'ok',count,manifest,localArchive};
    }

    window.efLookupStaff=lookup;
    function section(prefix) {
        return Array.from(checkPanel.children).find(e=>e.tagName==='DETAILS' &&
            e.querySelector('summary')?.textContent.startsWith(prefix));
    }
    function directRow(name) {
        return Array.from(checkPanel.children).find(e=>e.tagName==='P' &&
            e.firstElementChild?.textContent===name+': ');
    }
    function setRow(name,value) {
        const p=directRow(name);
        if(p) { p.replaceChildren(); checkText(p,'strong',name+': '); p.appendChild(document.createTextNode(String(value))); }
        return p;
    }
    function age(data) {
        const parse = s => {
            if(typeof s!=='string' || !/^\d{2}\.\d{2}\.\d{4}$/.test(s)) return null;
            const [d,m,y]=s.split('.').map(Number);
            const date=new Date(Date.UTC(y,m-1,d));
            return date.getUTCDate()===d && date.getUTCMonth()===m-1 && date.getUTCFullYear()===y ? [y,m,d] : null;
        };
        const a=parse(data?.registrationDate), b=parse(data?.statementDate);
        if(!a || !b) return null;
        const before=(b[1]<a[1] || (b[1]===a[1] && b[2]<a[2]));
        const result=b[0]-a[0]-Number(before);
        return result<0?null:result;
    }
    function description(data) {
        if(data?.status==='ok') return `${data.count.toLocaleString('ru-RU')} чел. (2025 год)`;
        if(data?.status==='not_found') return 'Запись в выгрузке ФНС не найдена';
        return 'Не подтверждена';
    }
    function staffNote(data) {
        if(data?.status==='ok' && data.count>0) return 'Уточнить фактическую численность, занятые должности, квалификацию работников и ресурсы под договор. Среднесписочная численность за прошлый год не доказывает текущую обеспеченность персоналом.';
        if(data?.status==='ok') return 'В выгрузке за 2025 год указано 0 работников. Уточнить фактический штат, привлекаемых исполнителей и субподрядчиков; сам по себе показатель не является основанием для отказа.';
        return 'Запросить актуальные сведения о фактической численности и агрегированные данные РСВ. Отсутствие записи не означает отсутствие работников.';
    }
    checkRender = function(inn,egrulResult,tax,egrulMessage,taxMessage,elapsed) {
        previousRender(inn,egrulResult,tax,egrulMessage,taxMessage,elapsed);
        setRow('Версия приложения',VERSION);
        if(inn.length!==10) return;
        const staff=egrulResult?.staff;
        const financial=section('Финансы и имущество');
        if(financial) {
            const panel=document.createElement('div');
            checkDivider(panel);
            checkText(panel,'h3','Трудовые ресурсы');
            checkRow(panel,'Среднесписочная численность',description(staff));
            if(staff?.localArchive)checkRow(panel,'Получение','Использован локальный архив ФНС');
            if(staff?.manifest) {
                checkRow(panel,'Отчётный год',staff.manifest.year);
                checkRow(panel,'Дата состояния сведений',staff.manifest.asOf);
                checkRow(panel,'Дата документа ФНС',staff.manifest.releaseDate);
                checkRow(panel,'Режим получения','Поиск в опубликованной выгрузке ФНС');
            }
            if(staff?.message) checkRow(panel,'Сообщение',staff.message);
            checkText(panel,'p',staffNote(staff));
            checkLink(panel,SOURCE,'Официальный источник численности работников');
            financial.appendChild(panel);
            if(staff?.status==='ok' && egrulResult?.finance?.status!=='ok') {
                const summary=financial.querySelector('summary');
                if(summary) summary.textContent='Финансы и имущество — проверено частично (численность работников)';
                const row=directRow('Частично проверено блоков');
                const match=row?.textContent.match(/(\d+) из 9$/);
                if(match) setRow('Частично проверено блоков',(Number(match[1])+1)+' из 9');
            }
        }
        const row=directRow('ГИР БО') || directRow('Налоговая база');
        if(row) {
            const p=document.createElement('p');
            checkText(p,'strong','Среднесписочная численность: ');
            p.appendChild(document.createTextNode(description(staff)));
            row.after(p);
        }
        const company=egrulResult?.data;
        const years=age(company);
        const registration=section('Регистрационные сведения');
        if(staff?.status==='ok'&&staff.count===0)checkPanel.efAutomatic.push({
            target:'staff',title:'Среднесписочная численность',actual:'0 чел.',source:'ФНС · '+staff.manifest.asOf,
            rule:'При нулевой численности нужна проверка ресурсов.',action:'Запросите годовой РСВ и уточните состав исполнителей.'});
        const notes=[staffNote(staff)];
        checkPanel.efAgeCheck=years!==null&&years>=3?{
            kind:'info',target:'age',actual:'От 3 лет · зарегистрирована '+company.registrationDate,
            source:'ЕГРЮЛ · '+company.statementDate,rule:'Ориентир юриста — от трёх лет.',
            action:'Подтвердите дату и опыт по договору.'}:null;
        if(registration && years!==null) {
            checkRow(registration,'Возраст по критерию юриста',years<3?'Менее 3 лет — требуется дополнительная проверка':'3 года и более — соответствует ориентиру');
            if(years<3) {
                checkPanel.efAutomatic.push({target:'age',title:'Возраст организации',actual:'Менее 3 лет · регистрация '+company.registrationDate,
                    source:'ЕГРЮЛ',rule:'Ориентир юриста — от трёх лет.',action:'Уточните опыт выполнения аналогичных договоров.'});
                notes.push('Организация зарегистрирована менее трёх лет назад. Уточнить опыт выполнения аналогичных договоров, ресурсы и историю деятельности.');
            }
        }
        const founders=section('Учредители и уставный капитал');
        const legal=Array.isArray(company?.participants)?company.participants.filter(p=>p?.kind==='legal'):[];
        if(founders && legal.length) {
            checkText(founders,'h3','Дополнительная проверка учредителей');
            const ul=document.createElement('ul');
            for(const p of legal) checkText(ul,'li',(p.name || 'Юридическое лицо')+' — установить ИНН/ОГРН, провести полную проверку и определить цепочку владения.');
            founders.appendChild(ul);
            checkLink(founders,'https://egrul.nalog.ru/','Поиск юридических лиц в ЕГРЮЛ');
            notes.push('Проверить юридических лиц — учредителей независимо от их доли, установить конечных бенефициаров. Автоматическая проверка цепочки пока не реализована.');
        }
        const heading=Array.from(checkPanel.children).find(e=>e.tagName==='H2'&&e.textContent==='Предварительное заключение');
        if(heading) {
            const p=document.createElement('p');
            checkText(p,'strong','Трудовые ресурсы и регистрационные критерии: ');
            p.appendChild(document.createTextNode(notes.join(' ')));
            heading.after(p);
        }

    };
    for(const p of document.querySelectorAll('.version, #settings p')) {
        if(/Версия(?: приложения)?:/.test(p.textContent)) p.textContent='Версия приложения: '+VERSION;
    }
    for(const d of document.querySelectorAll('#sources details')) {
        if(d.querySelector('summary')?.textContent.trim()==='Открытые данные ФНС') {
            for(const p of d.querySelectorAll('p')) if(p.textContent.includes('Статус:')) p.textContent='Статус: подключены выгрузки налоговой задолженности и среднесписочной численности работников за 2025 год.';
            checkLink(d,SOURCE,'Набор данных о численности работников');
        }
    }
})();
