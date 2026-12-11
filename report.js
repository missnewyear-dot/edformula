/* Единая формула 0.13.1 — уточнённая логика оценки. */
(() => {
    'use strict';
    const VERSION='0.13.1', KEY='edformula.history.v1';
    if(typeof checkRender!=='function'||typeof checkPanel==='undefined') return;
    const prev=checkRender;
    let manualOnly=false;
    // Не обращаемся к API, не используем остатки предыдущего поиска.
    window.efStartManual=function(){
        const inn=checkInput.value.trim();
        if(!validateINN(inn)||inn.length!==10){checkResult.textContent='Для ручной проверки юридического лица введите корректный 10-значный ИНН.';return;}
        if(document.getElementById('checkButton').disabled)return;
        if(!checkPanel.hidden&&!confirm('Начать новую ручную проверку? Незакреплённая карточка будет заменена. Сначала сохраните нужные результаты.'))return;
        ++checkRun;
        manualOnly=true;
        try{checkRender(inn,null,null,'Ручной режим: автоматический запрос ЕГРЮЛ не выполнялся.','Ручной режим: выгрузка ФНС не запрашивалась.',0);checkResult.textContent='Ручная проверка: заполните сведения и экспертные критерии в разделах карточки.';}
        catch(e){checkPanel.hidden=true;checkResult.textContent='Ошибка ручной проверки: '+e.message;console.error(e);}
        finally{manualOnly=false;}
    };
    const manualLabels={pending:'Не проверено',ok:'Соответствует',warn:'Требует внимания',bad:'Не соответствует (критический риск)'};
    const manualGroups=[
        ['Регистрационные сведения',[
            ['identity','Регистрация и идентичность организации подтверждены','Сверьте ИНН, наименование, ОГРН и регистрационные сведения по актуальной выписке.'],
            ['status','Действующий статус, ликвидация не выявлена','Проверьте актуальные записи ЕГРЮЛ.'],
            ['age','Возраст организации оценён','Ориентир эксперта: от 3 лет; меньший возраст требует внимания, но не означает запрет.',false],
            ['address','Фактический и юридический адрес проверены','Сверьте достоверность адреса и признаки реальной деятельности.'],
            ['activity','Виды деятельности и допуски соответствуют договору','Проверьте предмет договора, необходимые лицензии и СРО; отсутствие одного ОКВЭД само по себе не доказывает незаконность.']
        ]],
        ['Учредители и уставный капитал',[
            ['director','Руководитель, полномочия и ограничения проверены','Сверьте назначение, срок полномочий, доступные сведения об ограничениях и полномочия подписанта.'],
            ['owners','Участники, доли и цепочка владения установлены','Проверьте юридических лиц — участников и конечных бенефициаров.'],
            ['capital','Уставный капитал и его состав оценены','Оцените внесение, состав и достаточность с учётом договора; универсального минимального порога риска нет.',false]
        ]],
        ['Финансы и имущество',[
            ['autonomy','Финансовая независимость','Введите коэффициент: капитал и резервы / активы. Зелёный ≥ 0,5; жёлтый 0,3–0,5; красный < 0,3.','metric'],
            ['profit','Рентабельность деятельности, %','Введите прибыль от продаж / полная себестоимость × 100. Зелёный ≥ 10%; жёлтый 0–10%; красный < 0%.','metric'],
            ['wear','Износ основных средств, %','Введите накопленную амортизацию / первоначальную стоимость × 100. Зелёный < 40%; жёлтый 40–60%; красный > 60%.','metric'],
            ['revenue','Динамика выручки и финансовая отчётность оценены','Сверьте доступные годовые отчёты, выясните причины снижения и оцените обязательства.',false],
            ['staff','Достаточность трудовых ресурсов подтверждена','Уточните фактический штат, квалификацию, подрядчиков и объём работ.'],
            ['assets','Достаточность имущества и ресурсов подтверждена','Сверьте состав активов, оборудование, задолженности и ресурсы под договор.']
        ]],
        ['Налоги и задолженности',[
            ['tax','Актуальное состояние налоговых обязательств оценено','Сверьте справку ФНС, задолженность, причины и подтверждение погашения. Отсутствие записи в выгрузке не равно нулю.',false]
        ]]
    ];
    const metricStatus=(id,v)=>id==='autonomy'?(v>=.5?'ok':v>=.3?'warn':'bad'):id==='profit'?(v>=10?'ok':v>=0?'warn':'bad'):(v<40?'ok':v<=60?'warn':'bad');
    function createManual(company,tax,inn,only,refresh){
        const identity={name:'',source:'',at:''}, entries=[],dirty=new Set();
        const mode=only?'Ручная (без автоматических запросов)':'Автоматическая с ручным дополнением';
        const knownName=company?.name||tax?.record?.name||'';
        const reg=section('Регистрационные сведения');
        if(reg){
            const identityBox=document.createElement('div');identityBox.className='ef-manual-box';identityBox.dataset.reportSkip='1';reg.querySelector('summary').after(identityBox);
            add(identityBox,'h3','Ручные сведения о контрагенте');add(identityBox,'p','Введите точное наименование по документам. Автоматически полученные реквизиты остаются без изменений.');
            const name=field(identityBox,'Наименование юридического лица');name.value=knownName;
            const source=field(identityBox,'Источник и дата сведений о наименовании','Например: выписка ЕГРЮЛ от 10.12.2026');
            const msg=add(identityBox,'p','Наименование сотрудником не подтверждено.');
            for(const f of [name,source])f.addEventListener('input',()=>{dirty.add('name');msg.textContent='Есть незафиксированные изменения.';refresh();});
            button(identityBox,'Подтвердить наименование',()=>{
                if(!name.value.trim()||!source.value.trim()){msg.textContent='Укажите наименование, источник и дату сведений.';return;}
                identity.name=name.value.trim();identity.source=source.value.trim();identity.at=new Date().toLocaleString('ru-RU');dirty.delete('name');
                msg.textContent='Зафиксировано сотрудником: '+identity.name+'; '+identity.source;
                const hero=checkPanel.querySelector('.ef-hero h2');if(hero&&!knownName)hero.textContent=identity.name+' (введено сотрудником)';
                refresh();
            });
        }
        for(const [group,criteria] of manualGroups){
            const target=section(group);if(!target)continue;
            const box=document.createElement('div');box.className='ef-manual-box';box.dataset.reportSkip='1';target.appendChild(box);
            add(box,'h3','Экспертная проверка сотрудником');add(box,'small','Укажите источник, дату сведений и основание оценки. Ручная оценка не заменяет проверку специалистом.');
            for(const [id,title,hint,kind] of criteria){
                const item={id,title,group,status:'pending',note:'',source:'',date:'',at:'',value:null};entries.push(item);
                const d=document.createElement('details');d.className='ef-manual-item';box.appendChild(d);const h=add(d,'summary',title+' — Не проверено');add(d,'p',hint);
                const select=dropdown(d,kind===false?{pending:manualLabels.pending,ok:manualLabels.ok,warn:manualLabels.warn}:manualLabels);select.setAttribute('aria-label',title);
                const value=kind==='metric'?field(d,'Числовое значение (заполняется при оценке)','Например: '+(id==='autonomy'?'0,65':'35')):null;
                if(value){value.inputMode='decimal';select.disabled=true;value.addEventListener('input',()=>{const v=parseMetric(value.value,id);select.value=v===null?'pending':metricStatus(id,v);});}
                const source=field(d,'Источник сведений','Название документа, реестр, ссылка или реквизиты');
                const date=document.createElement('input');date.type='date';date.max=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);const dl=add(d,'label','Дата сведений или проверки источника');dl.appendChild(date);
                const note=document.createElement('textarea');note.rows=3;note.maxLength=2000;note.placeholder='Обоснование: факты, суммы, результаты проверки. Не вводите закрытые персональные данные.';d.appendChild(note);
                const msg=add(d,'p','Результат не зафиксирован.');
                function changed(){dirty.add(id);msg.textContent='Есть незафиксированные изменения.';refresh();}
                for(const f of [select,value,source,date,note].filter(Boolean)){f.addEventListener('change',changed);f.addEventListener('input',changed);}
                button(d,'Зафиксировать критерий',()=>{
                    const v=value?parseMetric(value.value,id):null;
                    if(value&&v===null){msg.textContent='Введите корректное числовое значение; для сброса используйте отдельную кнопку.';return;}
                    const status=value?metricStatus(id,v):select.value;
                    if(status!=='pending'&&(!source.value.trim()||!date.value||date.value>date.max||!note.value.trim())){msg.textContent='Укажите источник, корректную дату и обоснование.';return;}
                    Object.assign(item,{status,source:status==='pending'?'':source.value.trim(),date:status==='pending'?'':date.value,note:status==='pending'?'':note.value.trim(),at:status==='pending'?'':new Date().toLocaleString('ru-RU'),value:v});dirty.delete(id);
                    h.textContent=title+' — '+manualLabels[status];h.dataset.manualStatus=status;msg.textContent='Зафиксировано: '+manualLabels[status];refresh();
                });
                button(d,'Сбросить критерий',()=>{select.value='pending';if(value)value.value='';source.value='';date.value='';note.value='';Object.assign(item,{status:'pending',source:'',date:'',note:'',at:'',value:null});dirty.delete(id);h.textContent=title+' — Не проверено';h.dataset.manualStatus='pending';msg.textContent='Результат сброшен.';refresh();});
            }
        }
        function parseMetric(raw,id){const t=raw.trim().replace(',','.');if(!/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(t))return null;const v=Number(t);return Number.isFinite(v)&&(id!=='wear'||v>=0&&v<=100)?v:null;}
        return {entries,identity,dirty,mode,knownName,expected:manualGroups.reduce((n,g)=>n+g[1].length,0),nameConflict:()=>!!(knownName&&identity.name&&knownName.trim().toLocaleLowerCase('ru-RU')!==identity.name.trim().toLocaleLowerCase('ru-RU')),
            report:()=>['Режим: '+mode,'Наименование по данным сотрудника: '+(identity.name||'Не подтверждено')+(identity.at?' | '+identity.source+' | Зафиксировано: '+identity.at:''),...entries.map(x=>`${x.group} / ${x.title}: ${manualLabels[x.status]}${x.value!==null?' (значение: '+x.value+')':''}${x.at?' | Источник: '+x.source+' | Дата сведений: '+x.date+' | Зафиксировано: '+x.at+'\n  Основание: '+x.note:''}`)].join('\n')};
    }
    const legalNames=['Арбитражные дела','Банкротство','Исполнительные производства','Банковские счета'];
    const labels={pending:'Не проверено',found:'Выявлены сведения',none:'Не найдено в пределах поиска',unavailable:'Источник недоступен',signals:'Признаки банкротства, стадия не подтверждена',tax_current:'Документированное исключение по текущим налоговым платежам'};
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
        const only=manualOnly;setRow('Время автоматического поиска',only?'Не выполнялся':elapsed.toFixed(2)+' сек.');
        const staff=row('Среднесписочная численность')?.textContent.replace(/^Среднесписочная численность: /,'')||'';
        const legal=legalNames.map(()=>({status:'pending',note:'',at:''}));
        const docs=section('Документы и полномочия');if(!docs)return;
        docs.replaceChildren();const docSummary=add(docs,'summary','Документы и полномочия — не проверено');
        add(docs,'p','Индивидуальный перечень по результатам проверки. Отметки сотрудника не являются автоматической проверкой документов. Не вводите паспортные данные и не прикладывайте закрытые документы.');
        const contract=document.createElement('div');contract.dataset.reportSkip='1';docs.appendChild(contract);add(contract,'h3','Параметры договора (обязательны для зелёного статуса)');
        const subject=field(contract,'Предмет договора'), amount=field(contract,'Сумма договора, руб.','Например: 5000000'), term=field(contract,'Срок исполнения');
        const items=documentList(company,finance,staff,tax).map(([title,optional])=>({title,optional,status:'pending',note:''}));
        const list=document.createElement('div');list.dataset.reportSkip='1';docs.appendChild(list);
        const documentProgress=add(docs,'p','');
        const heading=Array.from(checkPanel.children).find(e=>e.tagName==='H2'&&e.textContent==='Предварительное заключение');if(!heading)return;
        const ratingBox=document.createElement('div');ratingBox.style.cssText='border:1px solid #999;padding:12px;margin:12px 0';ratingBox.dataset.reportSkip='1';heading.after(ratingBox);
        add(ratingBox,'h3','Предварительный светофор');const ratingLine=add(ratingBox,'p','');ratingLine.style.fontWeight='bold';const reasonLine=add(ratingBox,'p','');const reviewLine=add(ratingBox,'p','');reviewLine.className='ef-review-types';add(ratingBox,'small','Рабочая логика прототипа: не законодательный запрет и не окончательное решение о договоре. Зелёный статус возможен только при всех подтверждённых критериях, юридических разделах и документах, без неустранённых предупреждений. Это рекомендация к согласованию, а не разрешение на договор.');
        let rating='';
        const oldConclusion=Array.from(checkPanel.children).find(e=>e.tagName==='P'&&e.textContent.startsWith('Окончательная оценка контрагента невозможна.'));if(oldConclusion)oldConclusion.dataset.efConclusion='1';
        const manual=createManual(company,tax,inn,only,refresh);
        const dirtyForms=new Set();
        const contractReady=()=>{const v=amount.value.trim().replace(/\s/g,'').replace(',','.');return !!subject.value.trim()&&!!term.value.trim()&&/^\d+(?:\.\d{1,2})?$/.test(v)&&Number.isFinite(Number(v))&&Number(v)>0;};
        for(const f of [subject,amount,term])f.addEventListener('input',()=>{
            // Смена предмета/суммы/срока требует повторной оценки зависимых от договора критериев.
            for(const x of manual.entries)if(['activity','capital','staff','assets'].includes(x.id)&&x.status!=='pending')manual.dirty.add(x.id);
            for(const x of items)if(x.status!=='pending')dirtyForms.add(x);
            refresh();
        });
        function refresh(){
            const found=legal.filter(x=>x.status==='found').length;
            const done=legal.filter(x=>['found','none','signals','tax_current'].includes(x.status)).length;
            const docDone=items.filter(x=>['verified','na','issue'].includes(x.status)).length;
            const docIssues=items.filter(x=>x.status==='issue').length;
            const fm=[...Object.entries(finance?.reports?.[0]?.metrics||{}).map(([key,m])=>({...m,title:({autonomy:'Финансовая независимость',profitability:'Рентабельность деятельности',wear:'Износ основных средств'})[key]||key})),{...finance?.revenueChange,title:'Динамика выручки'}];
            const high=fm.filter(x=>x?.status==='red').length;
            const attentionRow=row('Выявлено обстоятельств для внимания');const attention=attentionRow?Number(attentionRow.textContent.split(': ').pop()):NaN;
            const manualDone=manual.entries.filter(x=>x.status!=='pending').length;
            const manualBad=manual.entries.filter(x=>x.status==='bad').length;
            const manualWarn=manual.entries.filter(x=>x.status==='warn').length;
            const dirty=manual.dirty.size+dirtyForms.size;
            const conflict=manual.nameConflict();
            const any=!!(company||tax?.record||finance?.status==='ok'||/^\d+ чел\./.test(staff)||done||docDone||manualDone||manual.identity.name||dirty||items.some(x=>x.status==='requested'));

            const result=typeof window.efAssessRisk==='function'?window.efAssessRisk({legal,manual:manual.entries,expectedManual:manual.expected,docs:items,financeMetrics:fm,attention,nameConfirmed:!!manual.identity.name,nameConflict:conflict,contractReady:contractReady(),dirty,any}):{level:(found||high||manualBad)?'red':'yellow',rating:(found||high||manualBad)?'Высокий риск / не рекомендован к заключению договора':'Требуется дополнительная проверка',recommendations:['Модуль оценки не загрузился. Перезагрузите страницу.'],exceptions:[]};
            const {level}=result;rating=result.rating;const complete=level==='green';ratingBox.dataset.level=level;
            ratingLine.textContent=rating;ratingLine.style.color=colors[level];
            const conclusion=Array.from(checkPanel.children).find(e=>e.tagName==='P'&&e.dataset.efConclusion==='1');if(conclusion)conclusion.textContent=complete?'Предварительная рекомендация к согласованию по зафиксированным сведениям. Решение принимает ответственный специалист.':level==='red'?'По внутренней методике заключение договора не рекомендовано. Это не законодательный запрет; решение принимает ответственный специалист.':'Окончательная оценка контрагента невозможна. Необходимо завершить проверки или передать выявленные риски специалисту.';
            reasonLine.textContent=`Юридические результаты: ${done} из 4; выявлено сведений: ${found}. Финансовые показатели с высоким риском: ${high}. Прочие автоматические предупреждения: ${attention}. Документы с зафиксированной оценкой: ${docDone} из ${items.length}; замечания: ${docIssues}. Экспертные критерии: ${manualDone} из ${manual.expected}; критические: ${manualBad}; требуют внимания: ${manualWarn}. Режим: ${manual.mode}.${!contractReady()?' Для зелёного статуса заполните предмет, срок и положительную сумму договора.':''}${dirty?' Есть незафиксированные изменения или оценки, требующие повторной фиксации: '+dirty+'.':''}${conflict?' Наименование расходится с автоматическими сведениями.':''}`;
            reviewLine.textContent=[...(level==='gray'?['Заполните сведения и экспертные критерии.']:result.recommendations),...result.exceptions].join('\n');
            docSummary.textContent='Документы и полномочия — '+(docDone===items.length&&items.length?'проверено полностью ('+docDone+' из '+items.length+'; замечания: '+docIssues+')':docDone?'проверено частично ('+docDone+' из '+items.length+')':'не проверено');
            documentProgress.textContent=`Зафиксировано оценок документов: ${docDone} из ${items.length}.`;
        }
        items.forEach(item=>{
            const d=document.createElement('details');list.appendChild(d);const h=add(d,'summary',item.title+' — '+docLabels.pending);
            const options={...docLabels};if(!item.optional)delete options.na;
            const sel=dropdown(d,options);sel.setAttribute('aria-label',item.title);
            const note=document.createElement('textarea');note.rows=2;note.maxLength=1000;note.placeholder='Основание отметки: дата, реквизиты или замечания (без личных данных)';note.style.cssText='width:100%;box-sizing:border-box';d.appendChild(note);
            const message=add(d,'p','Результат не зафиксирован.');
            const dirty=()=>{dirtyForms.add(item);message.textContent='Есть несохранённые изменения.';refresh();};sel.addEventListener('change',dirty);note.addEventListener('input',dirty);
            button(d,'Зафиксировать документ',()=>{if(sel.value!=='pending'&&!note.value.trim()){message.textContent='Укажите основание отметки.';return;}dirtyForms.delete(item);item.status=sel.value;item.note=sel.value==='pending'?'':note.value.trim();h.textContent=item.title+' — '+docLabels[item.status];message.textContent='Зафиксировано: '+docLabels[item.status];refresh();});
        });
        legalNames.forEach((name,i)=>{
            const d=section(name), sel=d?.querySelector('#legal-status-'+i), note=d?.querySelector('#legal-note-'+i);
            const save=Array.from(d?.querySelectorAll('button')||[]).find(b=>b.textContent==='Зафиксировать результат');
            if(!sel||!note||!save)return;
            for(const event of ['change','input'])d.addEventListener(event,e=>{if(e.target.readOnly)return;dirtyForms.add('legal'+i);refresh();});
            d.addEventListener('ef-legal-result',e=>{if(!Object.hasOwn(labels,e.detail?.status))return;legal[i]=e.detail;dirtyForms.delete('legal'+i);refresh();});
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
            const brief=[`Организация: ${company?.name||tax?.record?.name||(manual.identity.name?manual.identity.name+' (введено сотрудником)':'Наименование не установлено')}`,`ОГРН: ${company?.ogrn||'Не подтверждён'}`,`Регистрация: ${company?.registrationDate||'Не подтверждена'}`,`Уставный капитал: ${company?.capitalRub!=null&&String(company.capitalRub).trim()!==''&&Number.isFinite(Number(company.capitalRub))?rub(Number(company.capitalRub)):'Не подтверждён'}`,`Налоговая задолженность: ${tax?.record&&Number.isFinite(tax?.totals?.total)?rub(tax.totals.total/100)+' (на '+(tax.manifest?.asOf||'неизвестную дату')+')':'Не подтверждена'}`,`Среднесписочная численность: ${staff||'Не подтверждена'}`,`Финансовая отчётность: ${latest?.year||'Не получена'}`,`Выручка: ${money('2110')}`,`Чистая прибыль / убыток: ${money('2400')}`,`Финансовая независимость: ${metric(latest?.metrics?.autonomy)}`,`Рентабельность деятельности: ${metric(latest?.metrics?.profitability,'%')}`,`Изменение выручки: ${metric(finance?.revenueChange,'%')}`,`Износ основных средств: ${metric(latest?.metrics?.wear,'%')}`].join('\n');
            const report=['ЕДИНАЯ ФОРМУЛА — ПРЕДВАРИТЕЛЬНАЯ СПРАВКА',`Дата формирования: ${new Date(savedAt).toLocaleString('ru-RU')}`,`ИНН: ${inn}`,`Итог: ${rating}`,reasonLine.textContent,reviewLine.textContent,'Решение о договоре принимает ответственный специалист. Ручные результаты не подтверждены автоматически. PDF-оригиналы ГИР БО не сверены.',`Предмет: ${subject.value||'не указан'}\nСумма (как введено сотрудником): ${amount.value||'не указана'}\nСрок: ${term.value||'не указан'}`,'\nКРАТКОЕ РЕЗЮМЕ',brief,'\nПОДРОБНЫЕ РЕЗУЛЬТАТЫ ПРОВЕРКИ',extract(checkPanel),'\nРУЧНАЯ ЭКСПЕРТНАЯ ПРОВЕРКА',manual.report(),'\nЗАФИКСИРОВАННЫЕ ЮРИДИЧЕСКИЕ РЕЗУЛЬТАТЫ',legalText,'\nПЕРЕЧЕНЬ ДОКУМЕНТОВ',documentText].join('\n');
            return {id,inn,name:company?.name||tax?.record?.name||manual.identity.name||inn,savedAt,rating,report};
        }
        if(save){save.disabled=false;save.addEventListener('click',()=>{try{const r=snapshot();const old=read();if(old.length>=30){msg.textContent='Достигнут предел 30 записей. Удалите ненужную запись в истории.';return;}write([r,...old]);msg.textContent='Проверка сохранена локально. Откройте «История проверок».';refreshHistory();}catch(e){msg.textContent='Сохранение недоступно: '+e.message+'; скачайте отчёт.';}});}
        if(get){get.disabled=false;get.textContent='Скачать отчёт (.txt)';get.addEventListener('click',()=>{try{download(snapshot());msg.textContent='Запрошено скачивание. Если Telegram не скачивает файл, используйте копирование.';}catch(e){msg.textContent=e.message;}});}
        button(checkPanel,'Копировать отчёт',()=>copy(snapshot(),msg));
        refresh();
    };
    for(const p of document.querySelectorAll('.version,#settings p'))if(/Версия(?: приложения)?:/.test(p.textContent))p.textContent='Версия приложения: '+VERSION;
    refreshHistory();
})();
