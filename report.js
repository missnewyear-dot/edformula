/* Единая формула 0.11 — предварительная оценка, документы, история, отчёт. */
(() => {
    'use strict';
    const VERSION='0.11.1', KEY='edformula.history.v1';
    if(typeof checkRender!=='function'||typeof checkPanel==='undefined') return;
    const prev=checkRender;
    const legalNames=['Арбитражные дела','Банкротство','Исполнительные производства','Банковские счета'];
    const labels={pending:'Не проверено',found:'Выявлены сведения',none:'Не найдено в пределах поиска',unavailable:'Источник недоступен'};
    const docLabels={pending:'Не проверено',requested:'Запрошено',verified:'Проверено сотрудником',issue:'Есть замечания',na:'Не применимо'};
    const colors={red:'#a61b1b',yellow:'#805800',gray:'#555',green:'#16713e'};
    const add=(p,t,s)=>checkText(p,t,s);
    function button(p,label,fn){const b=add(p,'button',label);b.type='button';b.addEventListener('click',fn);return b;}
    function row(name){return Array.from(checkPanel.children).find(e=>e.tagName==='P'&&e.firstElementChild?.textContent===name+': ');}
    function setRow(name,value){const p=row(name);if(p){p.replaceChildren();add(p,'strong',name+': ');p.appendChild(document.createTextNode(String(value)));}}
    function section(name){return Array.from(checkPanel.children).find(e=>e.tagName==='DETAILS'&&e.querySelector('summary')?.textContent.startsWith(name+' — '));}
    function field(parent,title,placeholder=''){
        const l=add(parent,'label',title); l.style.display='block';
        const input=document.createElement('input');input.type='text';input.maxLength=300;input.placeholder=placeholder;l.appendChild(input);return input;
    }
    function dropdown(parent,entries){const s=document.createElement('select');s.style.cssText='display:block;width:100%;padding:8px;margin:6px 0;';for(const [v,t] of Object.entries(entries)){const o=add(s,'option',t);o.value=v;}parent.appendChild(s);return s;}
    function read(){const raw=localStorage.getItem(KEY);if(!raw)return [];const data=JSON.parse(raw);if(!Array.isArray(data))throw Error('Формат истории не распознан');return data.filter(x=>x&&typeof x.id==='string'&&typeof x.report==='string'&&typeof x.inn==='string'&&typeof x.savedAt==='string');}
    function write(data){localStorage.setItem(KEY,JSON.stringify(data));}
    function download(record){const b=new Blob(['\uFEFF',record.report],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(b);const a=document.createElement('a');a.href=url;a.download='edformula-'+record.inn+'-'+record.savedAt.slice(0,10)+'.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
    async function copy(record,message){try{await navigator.clipboard.writeText(record.report);message.textContent='Отчёт скопирован.';}catch(_){const t=document.createElement('textarea');t.value=record.report;t.readOnly=true;t.style.cssText='width:100%;height:160px;box-sizing:border-box';message.after(t);t.select();message.textContent='Выделен текст отчёта. Скопируйте его вручную.';}}
    function refreshHistory(){
        for(const [id,title,latest] of [['history','История проверок',false],['database','База контрагентов',true]]){
            const p=document.getElementById(id);if(!p)continue;p.replaceChildren();add(p,'h2',title);add(p,'p','Локальные снимки проверок. Не синхронизируются между устройствами, браузером и Telegram. Не храните конфиденциальные данные на общем устройстве.');
            button(p,'Проверить нового контрагента',()=>openPage('search'));
            let records;try{records=read();}catch(e){add(p,'p','История недоступна: '+e.message);continue;}
            if(latest){const seen=new Set();records=records.filter(r=>!seen.has(r.inn)&&seen.add(r.inn));}
            if(!records.length)add(p,'p','Сохранённых проверок пока нет.');
            for(const r of records){const d=document.createElement('details');p.appendChild(d);add(d,'summary',(r.name||r.inn)+' · '+r.inn+' · '+new Date(r.savedAt).toLocaleString('ru-RU'));add(d,'p',r.rating||'Предварительная проверка');const pre=add(d,'pre',r.report);pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:300px;overflow:auto;';button(d,'Скачать отчёт (.txt)',()=>download(r));const msg=add(d,'p','');button(d,'Копировать отчёт',()=>copy(r,msg));button(d,'Удалить эту запись',()=>{if(!confirm('Удалить сохранённую проверку?'))return;try{write(read().filter(x=>x.id!==r.id));refreshHistory();}catch(e){msg.textContent=e.message;}});}
        }
    }
    function documentList(company,finance,staff,tax){
        const result=[['Устав и регистрационные документы'],['Решение / протокол о назначении руководителя и срок полномочий'],['Полномочия подписанта, доверенность при необходимости'],['Подтверждение внесения и состава уставного капитала'],['Сведения о бенефициарах и цепочке владения'],['Лицензии и членство в СРО, если требуются для договора',true],['Актуальная справка ФНС об исполнении обязанности по уплате налогов'],['Годовая бухгалтерская отчётность и приложения за доступные годы'],['Расшифровка основных средств: первоначальная стоимость, амортизация, состав имущества'],['Расшифровки нематериальных активов, дебиторской и кредиторской задолженности, резервов и целевого финансирования'],['Агрегированные сведения РСВ, штат и фактически занятые должности'],['Подтверждение наличия ресурсов, оборудования и опыта для договора'],['Документы о привлечении субподрядчиков, если используются',true],['Подтверждение фактического адреса и деятельности']];
        if(company?.participants?.some(p=>p.kind==='legal'))result.push(['Проверка всех юридических лиц — учредителей и их бенефициаров']);
        if(finance?.revenueChange?.status==='yellow')result.push(['Пояснение причин снижения выручки']);
        if(finance?.reports?.[0]?.formType==='simplified')result.push(['Расшифровка укрупнённых статей упрощённой отчётности']);
        if(finance?.status!=='ok')result.push(['Запрос отсутствующей в ГИР БО бухгалтерской отчётности у контрагента']);
        if(!staff||!/^\d+ чел\./.test(staff))result.push(['Подтверждение численности работников, не найденной в открытых данных']);
        if(tax?.totals?.total>0)result.push(['Пояснения и подтверждение актуального состояния налоговой задолженности']);
        return result;
    }
    // Текстовый снимок: не включает незакреплённые поля форм.
    function extract(root){const lines=[];function visit(el){if(!el||['BUTTON','INPUT','SELECT','TEXTAREA','LABEL','SCRIPT','STYLE'].includes(el.tagName)||el.dataset?.reportSkip==='1')return;
        if(el.tagName==='TABLE'){for(const tr of el.rows)lines.push(Array.from(tr.cells).map(c=>c.textContent.trim()).join(' | '));return;}
        if(el.tagName==='A'){lines.push(el.textContent+' — '+el.href);return;}
                if(['H1','H2','H3','H4','H5','H6','SUMMARY','P','LI','SMALL','STRONG'].includes(el.tagName)){const t=el.textContent.trim();if(t)lines.push(t);return;}
        for(const c of el.children)visit(c);
    }visit(root);return lines.join('\n');}
    checkRender=function(inn,egrulResult,tax,egrulMessage,taxMessage,elapsed){
        prev(inn,egrulResult,tax,egrulMessage,taxMessage,elapsed);setRow('Версия приложения',VERSION);
        if(inn.length!==10)return;
        const company=egrulResult?.data, finance=egrulResult?.finance;
        const staff=row('Среднесписочная численность')?.textContent.replace(/^Среднесписочная численность: /,'')||'';
        const legal=legalNames.map(()=>({status:'pending',note:'',at:''}));
        const docs=section('Документы и полномочия');if(!docs)return;
        docs.replaceChildren();const docSummary=add(docs,'summary','Документы и полномочия — не проверено');
        add(docs,'p','Индивидуальный перечень по результатам проверки. Отметки сотрудника не являются автоматической проверкой документов. Не вводите паспортные данные и не прикладывайте закрытые документы.');
        const contract=document.createElement('div');contract.dataset.reportSkip='1';docs.appendChild(contract);add(contract,'h3','Параметры договора (необязательно)');
        const subject=field(contract,'Предмет договора'), amount=field(contract,'Сумма договора, руб.','Например: 5000000'), term=field(contract,'Срок исполнения');
        const items=documentList(company,finance,staff,tax).map(([title,optional])=>({title,optional,status:'pending',note:''}));
        const list=document.createElement('div');list.dataset.reportSkip='1';docs.appendChild(list);
        const documentProgress=add(docs,'p','');
        const heading=Array.from(checkPanel.children).find(e=>e.tagName==='H2'&&e.textContent==='Предварительное заключение');if(!heading)return;
        const ratingBox=document.createElement('div');ratingBox.style.cssText='border:1px solid #999;padding:12px;margin:12px 0';ratingBox.dataset.reportSkip='1';heading.after(ratingBox);
        add(ratingBox,'h3','Предварительный светофор');const ratingLine=add(ratingBox,'p','');ratingLine.style.fontWeight='bold';const reasonLine=add(ratingBox,'p','');add(ratingBox,'small','Рабочая логика прототипа: не законодательный запрет и не окончательное решение о договоре. Зелёный общий статус пока не присваивается: часть обязательных сведений недоступна для полной проверки.');
        let rating='';
        function refresh(){
            const found=legal.filter(x=>x.status==='found').length;
            const done=legal.filter(x=>['found','none'].includes(x.status)).length;
            const docDone=items.filter(x=>['verified','na','issue'].includes(x.status)).length;
            const docIssues=items.filter(x=>x.status==='issue').length;
            const fm=[...Object.values(finance?.reports?.[0]?.metrics||{}),finance?.revenueChange];
            const high=fm.filter(x=>x?.status==='red').length;
            const attention=Number(row('Выявлено обстоятельств для внимания')?.textContent.split(': ').pop())||0;
            const any=!!(company||tax||finance?.status==='ok'||/^\d+ чел\./.test(staff)||done||docDone);
            let level='gray';rating='Недостаточно данных';
            if(found||high){level='red';rating='Высокий риск / требуется решение специалиста';}
            else if(any){level='yellow';rating='Требуется дополнительная проверка';}
            ratingLine.textContent=rating;ratingLine.style.color=colors[level];
            reasonLine.textContent=`Юридические результаты: ${done} из 4; выявлено сведений: ${found}. Финансовые показатели с высоким риском: ${high}. Прочие автоматические предупреждения: ${attention}. Документы с зафиксированной оценкой: ${docDone} из ${items.length}; замечания: ${docIssues}.`;
            docSummary.textContent='Документы и полномочия — '+(docDone?'проверено частично ('+docDone+' из '+items.length+')':'не проверено');
            documentProgress.textContent=`Зафиксировано оценок документов: ${docDone} из ${items.length}.`;
        }
        items.forEach(item=>{
            const d=document.createElement('details');list.appendChild(d);const h=add(d,'summary',item.title+' — '+docLabels.pending);
            const options={...docLabels};if(!item.optional)delete options.na;
            const sel=dropdown(d,options);sel.setAttribute('aria-label',item.title);
            const note=document.createElement('textarea');note.rows=2;note.maxLength=1000;note.placeholder='Основание отметки: дата, реквизиты или замечания (без личных данных)';note.style.cssText='width:100%;box-sizing:border-box';d.appendChild(note);
            const message=add(d,'p','Результат не зафиксирован.');
            const dirty=()=>message.textContent='Есть несохранённые изменения.';sel.addEventListener('change',dirty);note.addEventListener('input',dirty);
            button(d,'Зафиксировать документ',()=>{if(sel.value!=='pending'&&!note.value.trim()){message.textContent='Укажите основание отметки.';return;}item.status=sel.value;item.note=sel.value==='pending'?'':note.value.trim();h.textContent=item.title+' — '+docLabels[item.status];message.textContent='Зафиксировано: '+docLabels[item.status];refresh();});
        });
        legalNames.forEach((name,i)=>{
            const d=section(name), sel=d?.querySelector('#legal-status-'+i), note=d?.querySelector('#legal-note-'+i);
            const save=Array.from(d?.querySelectorAll('button')||[]).find(b=>b.textContent==='Зафиксировать результат');
            if(!sel||!note||!save)return;
            // Слушатель добавляется после исходного: считываем только успешно зафиксированные данные.
            save.addEventListener('click',()=>{const msg=save.nextElementSibling?.textContent||'';if(sel.value==='pending'&&msg==='Результат сброшен.')legal[i]={status:'pending',note:'',at:''};else if(msg.startsWith('Зафиксировано сотрудником: ')&&Object.hasOwn(labels,sel.value)&&note.value.trim())legal[i]={status:sel.value,note:note.value.trim(),at:new Date().toLocaleString('ru-RU')};refresh();});
        });
        const controls=Array.from(checkPanel.children).filter(e=>e.tagName==='BUTTON');
        const save=controls.find(b=>b.textContent==='Сохранить проверку'), get=controls.find(b=>b.textContent==='Скачать отчет');
        const msg=add(checkPanel,'p','');msg.dataset.reportSkip='1';msg.setAttribute('aria-live','polite');
        function snapshot(){
            refresh();const savedAt=new Date().toISOString();const id=globalThis.crypto?.randomUUID?.()||savedAt+'-'+Math.random().toString(36).slice(2);
            const legalText=legal.map((s,i)=>`${legalNames[i]}: ${labels[s.status]}${s.at?' ('+s.at+')':''}${s.note?'\n  Основание: '+s.note:''}`).join('\n');
            const documentText=items.map(x=>`${x.title}: ${docLabels[x.status]}${x.note?' — '+x.note:''}`).join('\n');
            const latest=finance?.reports?.[0];
            const rub=n=>typeof n==='number'&&Number.isFinite(n)?n.toLocaleString('ru-RU',{style:'currency',currency:'RUB'}):'Не подтверждено';
            const money=(code)=>latest?.unit==='thousand_rub'&&typeof latest.financialResult?.[code]==='number'?rub(latest.financialResult[code]*1000):'Не подтверждено';
            const metric=(m,suffix='')=>typeof m?.value==='number'&&Number.isFinite(m.value)?m.value.toLocaleString('ru-RU',{maximumFractionDigits:6})+suffix:'Не оценено';
            const brief=[`Организация: ${company?.name||tax?.record?.name||'Наименование не установлено'}`,`ОГРН: ${company?.ogrn||'Не подтверждён'}`,`Регистрация: ${company?.registrationDate||'Не подтверждена'}`,`Уставный капитал: ${company?.capitalRub!=null&&String(company.capitalRub).trim()!==''&&Number.isFinite(Number(company.capitalRub))?rub(Number(company.capitalRub)):'Не подтверждён'}`,`Налоговая задолженность: ${tax?.record&&Number.isFinite(tax?.totals?.total)?rub(tax.totals.total/100)+' (на '+(tax.manifest?.asOf||'неизвестную дату')+')':'Не подтверждена'}`,`Среднесписочная численность: ${staff||'Не подтверждена'}`,`Финансовая отчётность: ${latest?.year||'Не получена'}`,`Выручка: ${money('2110')}`,`Чистая прибыль / убыток: ${money('2400')}`,`Финансовая независимость: ${metric(latest?.metrics?.autonomy)}`,`Рентабельность деятельности: ${metric(latest?.metrics?.profitability,'%')}`,`Изменение выручки: ${metric(finance?.revenueChange,'%')}`,`Износ основных средств: ${metric(latest?.metrics?.wear,'%')}`].join('\n');
            const report=['ЕДИНАЯ ФОРМУЛА — ПРЕДВАРИТЕЛЬНАЯ СПРАВКА',`Дата формирования: ${new Date(savedAt).toLocaleString('ru-RU')}`,`ИНН: ${inn}`,`Итог: ${rating}`,reasonLine.textContent,'Решение о договоре принимает ответственный специалист. Ручные результаты не подтверждены автоматически. PDF-оригиналы ГИР БО не сверены.',`Предмет: ${subject.value||'не указан'}\nСумма (как введено сотрудником): ${amount.value||'не указана'}\nСрок: ${term.value||'не указан'}`,'\nКРАТКОЕ РЕЗЮМЕ',brief,'\nПОДРОБНЫЕ РЕЗУЛЬТАТЫ ПРОВЕРКИ',extract(checkPanel),'\nЗАФИКСИРОВАННЫЕ ЮРИДИЧЕСКИЕ РЕЗУЛЬТАТЫ',legalText,'\nПЕРЕЧЕНЬ ДОКУМЕНТОВ',documentText].join('\n');
            return {id,inn,name:company?.name||tax?.record?.name||inn,savedAt,rating,report};
        }
        if(save){save.disabled=false;save.addEventListener('click',()=>{try{const r=snapshot();const old=read();if(old.length>=30){msg.textContent='Достигнут предел 30 записей. Удалите ненужную запись в истории.';return;}write([r,...old]);msg.textContent='Проверка сохранена локально. Откройте «История проверок».';refreshHistory();}catch(e){msg.textContent='Сохранение недоступно: '+e.message+'; скачайте отчёт.';}});}
        if(get){get.disabled=false;get.textContent='Скачать отчёт (.txt)';get.addEventListener('click',()=>{try{download(snapshot());msg.textContent='Запрошено скачивание. Если Telegram не скачивает файл, используйте копирование.';}catch(e){msg.textContent=e.message;}});}
        button(checkPanel,'Копировать отчёт',()=>copy(snapshot(),msg));
        refresh();
    };
    for(const p of document.querySelectorAll('.version,#settings p'))if(/Версия(?: приложения)?:/.test(p.textContent))p.textContent='Версия приложения: '+VERSION;
    refreshHistory();
})();
