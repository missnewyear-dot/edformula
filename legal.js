/* Единая формула 0.9 — ручная фиксация юридических проверок. */
(() => {
    'use strict';
    const VERSION = '0.9';
    if (typeof checkRender !== 'function' || typeof checkPanel === 'undefined' || typeof checkText !== 'function') return;
    const previousRender = checkRender;
    const groups = [
        {title:'Арбитражные дела', url:'https://kad.arbitr.ru/', source:'КАД Арбитр',
         steps:'Введите ИНН в поле участников дела. Проверьте все доступные периоды, роли организации, текущие дела и судебные акты. Картотека не охватывает все суды общей юрисдикции.',
         found:'Найдено судебное дело', none:'В проверенной картотеке дела не найдены',
         detail:'Период поиска, число дел, номера, роль, предмет и исход (либо границы поиска при отсутствии дел).',
         advice:'Передать сведения юристу: по строгому критерию интервью любое найденное дело требует решения об отказе; это не законодательный запрет.'},
        {title:'Банкротство', url:'https://fedresurs.ru/', source:'Федресурс / КАД Арбитр', extra:'https://kad.arbitr.ru/',
         steps:'Найдите организацию по ИНН или ОГРН, проверьте сообщения о банкротстве и намерениях кредиторов. Сверьте номер дела и стадию в КАД Арбитр.',
         found:'Найдены признаки или сообщения о банкротстве', none:'В проверенных источниках сведения не найдены',
         detail:'Какие реестры проверены, период, номер дела, дата сообщения, стадия процедуры либо границы поиска.',
         advice:'Срочно передать юристу для определения стадии и ограничений; при подтверждённой процедуре действует строгий критерий интервью.'},
        {title:'Исполнительные производства', url:'https://fssp.gov.ru/iss/ip/', source:'Банк данных ФССП',
         steps:'Выберите поиск юридического лица, используйте ИНН, если предусмотрено формой, или точное наименование и регион. Сверьте организацию и актуальный статус производства.',
         found:'Найдено действующее производство', none:'В проверенном банке данных действующие производства не найдены',
         detail:'Параметры поиска, номера, основания, статус и сумма производств либо границы поиска.',
         advice:'Передать юристу: любое действующее производство является строгим критерием отказа по интервью, необходима проверка актуальности.'},
        {title:'Банковские счета', url:'https://service.nalog.ru/bi.do', source:'БАНКИНФОРМ / ФНС',
         steps:'Выберите запрос о действующих решениях о приостановлении операций. Введите ИНН и БИК по требованиям формы. При необходимости проверьте все известные банки.',
         found:'Найдено действующее решение о приостановлении', none:'В пределах выполненного запроса решений не найдено',
         detail:'БИК или охват запроса, номера и даты решений, орган, причина и сумма ограничения (если доступны).',
         advice:'Передать юристу для оценки причины, суммы и действующих ограничений; уточнить исключения, связанные с текущими налоговыми платежами.'}
    ];
    const statusText = {pending:'не проверено', found:'выявлены сведения (ручная проверка)', none:'сведения не найдены в пределах поиска (ручная проверка)', unavailable:'источник недоступен (не проверено)'};
    function direct(name) {
        return Array.from(checkPanel.children).find(e => e.tagName==='P' && e.firstElementChild?.textContent===name+': ');
    }
    function replaceRow(name,value) {
        const p=direct(name);
        if(p){p.replaceChildren();checkText(p,'strong',name+': ');p.appendChild(document.createTextNode(String(value)));}
    }
    function findSection(title) {
        return Array.from(checkPanel.children).find(e=>e.tagName==='DETAILS' && e.querySelector('summary')?.textContent.startsWith(title));
    }
    function addCopy(parent,inn) {
        const row=document.createElement('div');
        const input=document.createElement('input');
        input.type='text';input.value=inn;input.readOnly=true;input.setAttribute('aria-label','ИНН для поиска');
        row.appendChild(input);
        const button=checkText(row,'button','Копировать ИНН');button.type='button';
        const message=checkText(row,'small','');message.setAttribute('aria-live','polite');
        button.addEventListener('click',async()=>{
            try{await navigator.clipboard.writeText(inn);message.textContent='ИНН скопирован';}
            catch(_){input.focus();input.select();message.textContent='ИНН выделен. Нажмите Ctrl+C.';}
        });
        parent.appendChild(row);
    }
    checkRender = function(inn,egrulResult,tax,egrulMessage,taxMessage,elapsed) {
        previousRender(inn,egrulResult,tax,egrulMessage,taxMessage,elapsed);
        replaceRow('Версия приложения',VERSION);
        if(inn.length!==10) return;
        const heading=Array.from(checkPanel.children).find(e=>e.tagName==='H2'&&e.textContent==='Предварительное заключение');
        if(!heading) return;
        const overview=document.createElement('div');
        checkText(overview,'h3','Ручная юридическая проверка');
        const progress=checkText(overview,'p','');progress.setAttribute('aria-live','polite');
        const results=document.createElement('ul');overview.appendChild(results);
        checkText(overview,'small','Результаты введены сотрудником, не подтверждены приложением автоматически. Не сохраняются при новой проверке или перезагрузке.');
        heading.after(overview);
        const state=groups.map(()=>({status:'pending',note:'',at:''}));
        function refresh(){
            results.replaceChildren();
            const done=state.filter(x=>x.status==='found'||x.status==='none').length;
            const flagged=state.filter(x=>x.status==='found').length;
            progress.textContent=`Зафиксировано результатов: ${done} из 4. Требуют юридической оценки: ${flagged}.`;
            groups.forEach((g,i)=>{
                const s=state[i];
                checkText(results,'li',g.title+': '+statusText[s.status]+(s.status==='found'?' — '+g.advice:''));
            });
        }
        groups.forEach((g,i)=>{
            const section=findSection(g.title);
            if(!section)return;
            section.replaceChildren();
            const summary=checkText(section,'summary',g.title+' — не проверено');
            checkRow(section,'Источник',g.source);
            checkText(section,'p','Режим: ручная проверка. Автоматическое получение данных не подключено.');
            checkText(section,'p',g.steps);
            addCopy(section,inn);
            checkLink(section,g.url,'Открыть официальный источник');
            if(g.extra){checkText(section,'p','Дополнительная сверка:');checkLink(section,g.extra,'Открыть КАД Арбитр');}
            const form=document.createElement('div');form.style.marginTop='16px';
            const id='legal-status-'+i, noteId='legal-note-'+i;
            const label=checkText(form,'label','Результат проверки');label.htmlFor=id;
            const select=document.createElement('select');select.id=id;select.style.cssText='display:block;width:100%;padding:10px;margin:6px 0;';
            for(const [value,name] of [['pending','Не проверено'],['found',g.found],['none',g.none],['unavailable','Источник недоступен']]){
                const o=checkText(select,'option',name);o.value=value;
            }
            form.appendChild(select);
            const nl=checkText(form,'label','Подтверждение результата / примечание');nl.htmlFor=noteId;
            const note=document.createElement('textarea');note.id=noteId;note.rows=4;note.maxLength=2000;note.placeholder=g.detail;
            note.style.cssText='box-sizing:border-box;width:100%;padding:10px;margin:6px 0;';form.appendChild(note);
            const save=checkText(form,'button','Зафиксировать результат');save.type='button';
            const message=checkText(form,'p','Результат ещё не зафиксирован.');message.setAttribute('aria-live','polite');
            select.addEventListener('change',()=>{message.textContent='Есть несохранённые изменения. Нажмите «Зафиксировать результат».';});
            note.addEventListener('input',()=>{message.textContent='Есть несохранённые изменения. Нажмите «Зафиксировать результат».';});
            save.addEventListener('click',()=>{
                if(!Object.hasOwn(statusText,select.value))return;
                const text=note.value.trim();
                if(select.value!=='pending'&&!text){message.textContent='Укажите параметры поиска или причину недоступности источника.';note.focus();return;}
                state[i]={status:select.value,note:select.value==='pending'?'':text,at:select.value==='pending'?'':new Date().toLocaleString('ru-RU')};
                summary.textContent=g.title+' — '+statusText[state[i].status];
                message.textContent=state[i].at?'Зафиксировано сотрудником: '+state[i].at+'; '+state[i].note:'Результат сброшен.';
                refresh();
            });
            section.appendChild(form);
        });
        refresh();
    };
    for(const p of document.querySelectorAll('.version, #settings p')){
        if(/Версия(?: приложения)?:/.test(p.textContent))p.textContent='Версия приложения: '+VERSION;
    }
    for(const d of document.querySelectorAll('#sources details')){
        const name=d.querySelector('summary')?.textContent.trim();
        if(['КАД Арбитр','Федресурс / ЕФРСБ','ФССП','БАНКИНФОРМ'].includes(name)){
            for(const p of d.querySelectorAll('p'))if(p.textContent.includes('Статус:'))p.textContent='Статус: предусмотрена ручная проверка и фиксация результата; автоматический доступ не подключён.';
        }
    }
})();
