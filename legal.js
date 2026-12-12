/* Единая формула 0.9 — ручная фиксация юридических проверок. */
(() => {
    'use strict';
    const VERSION = APP_VERSION;
    if (typeof checkRender !== 'function' || typeof checkPanel === 'undefined' || typeof checkText !== 'function') return;
    const previousRender = checkRender;
    const groups = [
        {title:'Арбитражные дела', url:'https://kad.arbitr.ru/', source:'КАД Арбитр',
         steps:'Введите ИНН в поле участников дела. Проверьте все доступные периоды, роли организации, текущие дела и судебные акты. Картотека не охватывает все суды общей юрисдикции.',
         found:'Найдено судебное дело', none:'В проверенной картотеке дела не найдены',
         detail:'Период поиска, число дел, номера, роль, предмет и исход (либо границы поиска при отсутствии дел).',
         advice:'Передайте юристу роль, суммы и обстоятельства. Обычное дело требует оценки. Отдельно проверьте серию исков.'},
        {title:'Банкротство', url:'https://fedresurs.ru/', source:'Федресурс / КАД Арбитр', extra:'https://kad.arbitr.ru/',
         steps:'1. В КАД выберите «Банкротные» и проверьте графу «Должник», стадию дела. 2. В Федресурсе откройте «Сведения о банкротстве» и «Публикации», проверьте намерения кредиторов. 3. Если их нет, вернитесь к арбитражным делам и проверьте последовательность исков. Различайте намерение, прошлое событие и действующую процедуру.',
         found:'Подтверждена процедура банкротства', none:'В проверенных источниках сведения не найдены',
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
    const statusText = {series:'серия крупных исков подтверждена специалистом',reviewed:'юрист оценил обстоятельства дела',history:'завершённое событие требует оценки',pending:'не проверено', found:'выявлены сведения (ручная проверка)', none:'сведения не найдены в пределах поиска (ручная проверка)', unavailable:'источник недоступен (не проверено)', signals:'признаки банкротства, стадия не подтверждена', tax_current:'подтверждено исключение по текущим налоговым платежам (ручная проверка)'};
    function caseTimeline(form,select){
        const panel=document.createElement('div');
        panel.className='ef-cases';
        form.appendChild(panel);
        checkText(panel,'strong','Предвестники банкротства • серия исков');
        checkText(panel,'p','В КАД снимите фильтр «Банкротные». Добавьте подряд все последние иски к компании как ответчику, от ранних к поздним. Для сильного сигнала нужны минимум пять подряд от 1 млн ₽ каждый с промежутками около 2–4 недель. Интервалы оценивает специалист.');
        const list=document.createElement('div');
        panel.appendChild(list);
        const rows=[];
        const add=checkText(panel,'button','Добавить иск');
        add.type='button';
        const info=checkText(panel,'p','');
        info.setAttribute('aria-live','polite');
        function read(){
            const entries=rows.map(r=>({date:r.date.value,amount:r.amount.value,id:r.id.value.trim()}));
            const {lines,eligible}=window.efEvidence.series(entries);
            let error='';
            const seen=new Set();
            lines.forEach((v,i)=>{
                rows[i].gap.textContent=i&&Number.isFinite(v.gap)?'Интервал: '+v.gap+' дн.':'';
                if(!v.id||!v.date||!window.efEvidence.recent(v.date,Infinity,window.efEvidence.today())||v.gap<0||seen.has(v.id.toLowerCase()))
                    error='Проверьте номера дел, даты и порядок. Не дублируйте дела.';
                if(entries[i].amount.trim()&&v.amount===null)error='Проверьте формат суммы иска.';
                seen.add(v.id.toLowerCase());
            });
            info.textContent=error||(eligible?'Есть пять крупных исков подряд. Сверьте интервалы и вывод специалиста.':'Для подтверждения серии нужны пять последовательных сумм от 1 млн ₽.');
            return {lines,eligible,error};
        }
        panel.addEventListener('input',read);
        function changed(){select.dispatchEvent(new Event('input',{bubbles:true}));read();}
        add.onclick=()=>{
            const block=checkText(list,'div','');
            block.className='ef-case-row';
            function input(title,type){
                const el=document.createElement('input');
                el.type=type;
                el.maxLength=100;
                checkText(block,'label',title).appendChild(el);
                return el;
            }
            const row={id:input('№ дела','text'),date:input('Дата иска','date'),amount:input('Сумма, ₽','text'),gap:checkText(block,'span','')};
            row.date.max=window.efEvidence.today();
            row.amount.inputMode='decimal';
            rows.push(row);
            const remove=checkText(block,'button','Убрать');
            remove.type='button';
            remove.onclick=()=>{rows.splice(rows.indexOf(row),1);block.remove();changed();};
            changed();
        };
        return read;
    }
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
            const done=state.filter(x=>['found','none','signals','tax_current','series','history','reviewed'].includes(x.status)).length;
            const flagged=state.filter(x=>['found','signals','series','history'].includes(x.status)).length;
            progress.textContent=`Зафиксировано результатов: ${done} из 4. Требуют юридической оценки: ${flagged}.`;
            groups.forEach((g,i)=>{
                const s=state[i];
                checkText(results,'li',g.title+': '+statusText[s.status]+(['found','signals','series','history'].includes(s.status)?' — '+g.advice:''));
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
            if(i===1){const o=checkText(select,'option','Выявлены признаки / сообщения, стадия не подтверждена');o.value='signals';}
            if(i===3){const o=checkText(select,'option','Только текущие налоговые платежи — подтверждено юристом');o.value='tax_current';}
            if(i===0){
                checkText(select,'option','Юрист оценил роль и обстоятельства, препятствий нет').value='reviewed';
                checkText(select,'option','Специалист подтвердил серию крупных исков').value='series';
            }
            if(i===1||i===2)checkText(select,'option','Только завершённые события').value='history';
            form.appendChild(select);
            const checked=document.createElement('input');
            checked.type='date';checked.max=checked.value=window.efEvidence.today();
            checked.id='legal-date-'+i;
            checkText(form,'label',i===0?'Дата поиска • до 7 дней':'Дата проверки • обновляйте в день решения').appendChild(checked);
            const timeline=i===0?caseTimeline(form,select):null;
            const opinion=i===0?document.createElement('input'):null;
            if(opinion){
                opinion.dataset.legalKey='opinion';opinion.maxLength=300;
                opinion.placeholder='Дата, реквизиты заключения и вывод';
                checkText(form,'label','Заключение специалиста для подтверждения серии или снятия замечания').appendChild(opinion);
            }
            let bankFields=null;
            if(i===3){
                const bankBox=document.createElement('div');bankBox.hidden=true;form.appendChild(bankBox);
                checkText(bankBox,'p','Укажите причину, сумму, орган, решение и подтверждение. Неизвестные сведения не снимают красный риск. Исключение допустимо только при подтверждении, что все ограничения относятся к текущим налоговым платежам.');
                bankFields={};
                for(const [key,title] of [['reason','Причина ограничения'],['amount','Общая сумма ограничений, руб.'],['authority','Орган, наложивший ограничение'],['decision','Номера, даты решений и источник'],['approval','Реквизиты заключения ответственного юриста']]){
                    const lab=checkText(bankBox,'label',title);lab.style.display='block';const f=document.createElement('input');f.type='text';f.maxLength=500;lab.appendChild(f);f.dataset.bankKey=key;bankFields[key]=f;
                }
                const lab=checkText(bankBox,'label','Подтверждено юристом: все выявленные ограничения связаны только с текущими налоговыми платежами');
                lab.className='ef-check-label';const c=document.createElement('input');c.type='checkbox';lab.prepend(c);c.dataset.bankKey='approved';bankFields.approved=c;
                const sync=()=>{bankBox.hidden=!['found','tax_current'].includes(select.value);};select.addEventListener('change',sync);sync();
            }
            const nl=checkText(form,'label','Подтверждение результата / примечание');nl.htmlFor=noteId;
            const note=document.createElement('textarea');note.id=noteId;note.rows=4;note.maxLength=2000;note.placeholder=g.detail;
            note.style.cssText='box-sizing:border-box;width:100%;padding:10px;margin:6px 0;';form.appendChild(note);
            const save=checkText(form,'button','Зафиксировать результат');save.type='button';
            const message=checkText(form,'p','Результат ещё не зафиксирован.');message.setAttribute('aria-live','polite');
            select.addEventListener('change',()=>{message.textContent='Есть несохранённые изменения. Нажмите «Зафиксировать результат».';});
            note.addEventListener('input',()=>{message.textContent='Есть несохранённые изменения. Нажмите «Зафиксировать результат».';});
            form.addEventListener('input',()=>{message.textContent='Есть несохранённые изменения. Нажмите «Зафиксировать результат».';});
            form.addEventListener('change',()=>{message.textContent='Есть несохранённые изменения. Нажмите «Зафиксировать результат».';});
            save.addEventListener('click',()=>{
                if(!Object.hasOwn(statusText,select.value)||(select.value==='signals'&&i!==1)||(select.value==='tax_current'&&i!==3))return;
                const text=note.value.trim();
                if(select.value!=='pending'&&!text){message.textContent='Укажите параметры поиска или причину недоступности источника.';note.focus();return;}
                const date=checked.value;
                if(select.value!=='pending'&&(!date||date>window.efEvidence.today())){message.textContent='Укажите дату проверки не позднее сегодняшней.';return;}
                const cases=timeline?.();
                let caseNote='';
                if(cases&&select.value!=='pending'){
                    if(cases.error){message.textContent=cases.error;return;}
                    if(cases.lines.some(row=>row.date>date)){message.textContent='Дата иска позже даты поиска. Сверьте обе даты.';return;}
                    if(cases.lines.length&&['none','unavailable'].includes(select.value)){message.textContent='Указаны дела. Сверьте выбранный результат.';return;}
                    if(select.value==='series'&&!cases.eligible){message.textContent='Серия не подтверждена. Проверьте порядок и суммы пяти исков.';return;}
                    if(['series','reviewed'].includes(select.value)&&!opinion.value.trim()){message.textContent='Укажите основание заключения специалиста.';return;}
                    caseNote=cases.lines.map(v=>'\nОтветчик • '+v.id+' • '+v.date+' • '+(v.amount===null?'сумма неизвестна':v.amount+' ₽')+(v.gap===null?'':' • интервал '+v.gap+' дн.')).join('');
                    if(opinion.value.trim())caseNote+='\nЗаключение: '+opinion.value.trim();
                }
                let bank=null;
                if(bankFields&&['found','tax_current'].includes(select.value)){
                    bank=Object.fromEntries(Object.entries(bankFields).map(([k,f])=>[k,k==='approved'?f.checked:f.value.trim()]));
                    if(select.value==='tax_current'){
                        if(!bank.approved||!bank.reason||!bank.authority||!bank.decision||!bank.approval||window.efManualData.money(bank.amount)===null){
                            message.textContent='Исключение не зафиксировано: заполните все поля, сумму и подтверждение юриста. Предыдущий результат сохранён.';return;
                        }
                    }
                }
                const bankNote=bank?' | Причина: '+(bank.reason||'не установлена')+'; сумма: '+(bank.amount||'не установлена')+'; орган: '+(bank.authority||'не установлен')+'; решение: '+(bank.decision||'не установлено')+'; заключение юриста: '+(bank.approval||'не представлено')+'; исключение подтверждено: '+(select.value==='tax_current'?'да':'не применено'):'';
                state[i]={status:select.value,date:select.value==='pending'?'':date,note:select.value==='pending'?'':'Поиск от '+date+'. '+text+caseNote+bankNote,at:select.value==='pending'?'':new Date().toLocaleString('ru-RU'),bank};
                summary.textContent=g.title+' — '+statusText[state[i].status];
                message.textContent=state[i].at?'Зафиксировано сотрудником: '+state[i].at+'; '+state[i].note:'Результат сброшен.';
                refresh();
                section.dispatchEvent(new CustomEvent('ef-legal-result',{detail:{...state[i],bank:state[i].bank?{...state[i].bank}:null}}));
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
