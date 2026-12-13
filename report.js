/* Единая формула 0.15.0 — уточнённая логика оценки. */
(() => {
    'use strict';
    const VERSION=APP_VERSION, KEY='edformula.history.v1';
    if(typeof checkRender!=='function'||typeof checkPanel==='undefined') return;
    const prev=checkRender;
    let manualOnly=false;
    let activeReview=null;
    window.addEventListener('focus',()=>activeReview?.());
    setInterval(()=>activeReview?.(),60000);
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
    const manualLabels={pending:'Не проверено',unavailable:'Источник недоступен',ok:'Соответствует',warn:'Требует внимания',bad:'Не соответствует (критический риск)'};
    const manualGroups=[
        ['Регистрационные сведения',[
            ['identity','Регистрация и идентичность организации','Сверьте ИНН, наименование, ОГРН и регистрационные сведения по актуальной выписке.'],
            ['status','Статус организации и ликвидация','Проверьте актуальные записи ЕГРЮЛ.'],
            ['age','Возраст организации','Ориентир эксперта: от 3 лет; меньший возраст требует внимания, но не означает запрет.',false],
            ['address','Фактический и юридический адрес','Сверьте достоверность адреса и признаки реальной деятельности.'],
            ['activity','Соответствие деятельности и допусков договору','Проверьте предмет договора, необходимые лицензии и СРО; отсутствие одного ОКВЭД само по себе не доказывает незаконность.']
        ]],
        ['Учредители и уставный капитал',[
            ['director','Руководитель, полномочия и ограничения','Сверьте назначение, срок полномочий, доступные сведения об ограничениях и полномочия подписанта.'],
            ['owners','Участники, доли и цепочка владения','Проверьте юридических лиц — участников и конечных бенефициаров.'],
            ['capital','Размер и состав уставного капитала','Оцените внесение, состав и достаточность с учётом договора; универсального минимального порога риска нет.',false]
        ]],
        ['Финансы и имущество',[
            ['autonomy','Финансовая независимость','Расчёт: капитал и резервы / активы. Зелёный ≥ 0,5; жёлтый 0,3–0,5; красный < 0,3.','metric'],
            ['profit','Рентабельность деятельности, %','Расчёт: прибыль от продаж / полная себестоимость × 100. Зелёный ≥ 10%; жёлтый 0–10%; красный < 0%.','metric'],
            ['wear','Износ основных средств, %','Расчёт: накопленная амортизация / первоначальную стоимость × 100. Зелёный < 40%; жёлтый 40–60%; красный > 60%.','metric'],
            ['revenue','Динамика выручки и финансовая отчётность','Сверьте доступные годовые отчёты, выясните причины снижения и оцените обязательства.',false],
            ['staff','Достаточность трудовых ресурсов','Уточните фактический штат, квалификацию, подрядчиков и объём работ.'],
            ['assets','Достаточность имущества и ресурсов','Сверьте состав активов, оборудование, задолженности и ресурсы под договор.']
        ]],
        ['Налоги и задолженности',[
            ['tax','Актуальное состояние налоговых обязательств','Сверьте справку ФНС, задолженность, причины и подтверждение погашения. Отсутствие записи в выгрузке не равно нулю.',false]
        ]]
    ];
    function createManual(company,finance,tax,inn,only,refresh,onOwners){
        const api=window.efManualData;
        const identity={name:'',source:'',at:''}, entries=[],dirty=new Set();
        const ownership={rows:[],source:'',date:'',at:''};
        const financeFacts={year:'',revenue:null,previousRevenue:null,netProfit:null,staff:null,source:'',date:'',at:''};
        const mode=only?'Ручная (без автоматических запросов)':'Автоматическая с ручным дополнением';
        const knownName=company?.name||tax?.record?.name||finance?.name||'';
        const today=window.efEvidence.today;
        const yearMax=()=>Number(today().slice(0,4));
        const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:6});
        const str=x=>x==null?'':String(x);
        const corrections=p=>Array.from(p.querySelectorAll('[data-correction]'),f=>f.dataset.correction);
        const regFields=[['name','Наименование юридического лица',knownName],['ogrn','ОГРН',company?.ogrn||finance?.ogrn],['kpp','КПП (если применимо)',company?.kpp],['registrationDate','Дата регистрации',company?.registrationDate,'date'],['address','Юридический адрес',company?.address],['actualAddress','Фактический адрес',''],['mainOkved','Основной ОКВЭД / деятельность',company?.mainOkved],['director','Руководитель',company?.director],['directorRole','Должность руководителя',company?.directorRole],['capitalRub','Уставный капитал, руб.',company?.capitalRub,'money']];
        const statusLabels={unknown:'Не установлено',active:'Действующая',liquidation:'В процессе ликвидации',terminated:'Прекратила деятельность',other:'Иной статус — требуется оценка'};
        const makeBox=(target,title,first=false)=>{const box=document.createElement('div');box.className='ef-manual-box';box.dataset.reportSkip='1';if(first)target.querySelector('summary').after(box);else target.appendChild(box);add(box,'h3',title);return box;};
        const dateField=(p,label)=>{const f=field(p,label);f.type='date';f.max=today();return f;};
        const yearField=(p,label)=>{const f=field(p,label,'Например: 2025');f.inputMode='numeric';return f;};
        const validYear=v=>/^\d{4}$/.test(v)&&Number(v)>=1900&&Number(v)<yearMax();
        const watch=(inputs,fn)=>inputs.forEach(f=>{f.addEventListener('input',fn);f.addEventListener('change',fn);});
        const invalidate=ids=>{for(const x of entries)if(ids.includes(x.id)&&x.status!=='pending')dirty.add(x.id);};
        const reg=section('Регистрационные сведения');
        if(reg){
            const box=makeBox(reg,'Ручные реквизиты контрагента',true);box.dataset.manualForm='identity';
            add(box,'p','Голубые поля заполнены автоматически. Сверьте их по документам и зафиксируйте результат. Подсказки открываются кнопкой «?». Не вводите закрытые персональные данные.');
            const fields={};for(const [key,title,initial,type] of regFields){const f=type==='date'?dateField(box,title):field(box,title);f.dataset.field=key;f.value=type==='date'?api.isoDate(initial):str(initial);if(type==='money')f.inputMode='decimal';fields[key]=f;}
            add(box,'label','Статус организации по документам');const status=dropdown(box,statusLabels);status.dataset.field='status';status.value=/^(действующая|действующее|действует)$/i.test(str(company?.status).trim())?'active':'unknown';
            const source=field(box,'Источник реквизитов','Например: выписка ЕГРЮЛ');source.dataset.field='source';const date=dateField(box,'Дата сведений');date.dataset.field='date';
            const msg=add(box,'p','Реквизиты ещё не зафиксированы.');msg.setAttribute('aria-live','polite');
            const changed=()=>{dirty.add('name');msg.textContent='Есть незафиксированные изменения.';refresh();};watch([...Object.values(fields),status,source,date],changed);
            button(box,'Зафиксировать реквизиты',()=>{
                const next=Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f.value.trim()]));
                if(next.registrationDate&&api.isoDate(next.registrationDate))next.registrationDate=api.isoDate(next.registrationDate);
                if(!next.name||!source.value.trim()||!api.isoDate(date.value)||api.isoDate(date.value)>today()){msg.textContent='Укажите наименование, источник и корректную дату сведений.';return;}
                if(next.ogrn&&!api.validOGRN(next.ogrn)){msg.textContent='ОГРН должен быть корректным 13-значным номером юридического лица.';return;}
                if(next.kpp&&!/^\d{4}[0-9A-Z]{2}\d{3}$/.test(next.kpp)){msg.textContent='КПП: проверьте 9 символов.';return;}
                if(next.registrationDate&&(!api.isoDate(next.registrationDate)||next.registrationDate>api.isoDate(date.value))){msg.textContent='Дата регистрации не может быть позже даты сведений.';return;}
                const cap=next.capitalRub===''?null:api.money(next.capitalRub);if(next.capitalRub!==''&&(cap===null||cap<0)){msg.textContent='Уставный капитал должен быть неотрицательной суммой.';return;}
                const changedKeys=regFields.filter(([k])=>String(identity[k]??'')!==String(k==='capitalRub'?cap??'':next[k]??'')).map(([k])=>k);
                if(changedKeys.length||identity.status!==status.value||identity.date!==api.isoDate(date.value)||identity.source!==source.value.trim()){invalidate(['identity','status','age','address','activity','director','capital','owners']);if(ownership.at&&changedKeys.includes('capitalRub'))dirty.add('owners-data');}
                Object.assign(identity,next,{corrections:corrections(box),capitalRub:cap,status:status.value,source:source.value.trim(),date:api.isoDate(date.value),at:new Date().toLocaleString('ru-RU')});dirty.delete('name');
                msg.textContent='Зафиксировано сотрудником: '+identity.name+'; '+identity.source+' от '+identity.date+'.';refresh();
            });
        }
        const ownerSection=section('Учредители и уставный капитал');
        if(ownerSection){
            const box=makeBox(ownerSection,'Ручной состав участников',true);box.dataset.manualForm='owners';
            add(box,'p','Укажите прямых участников по документам. Сумма долей должна равняться 100%, номиналы — согласоваться с капиталом, если он известен. Для юридических лиц требуется отдельная проверка цепочки владения.');
            const list=document.createElement('div');box.appendChild(list);const rows=[];
            const msg=add(box,'p','Состав участников не зафиксирован.');msg.setAttribute('aria-live','polite');
            const changed=()=>{dirty.add('owners-data');msg.textContent='Есть незафиксированные изменения состава участников.';refresh();};
            const kinds={unknown:'Выберите тип участника',individual:'Физическое лицо',legal:'Юридическое лицо',government:'Государственное участие',municipal:'Муниципальное участие',other:'Иной участник'};
            function appendOwner(initial={},mark=true){
                const d=document.createElement('div');d.className='ef-owner-row';list.appendChild(d);const n=field(d,'Имя / наименование участника');n.value=str(initial.name);n.dataset.owner='name';
                const k=dropdown(d,kinds);k.value=Object.hasOwn(kinds,initial.kind)?initial.kind:'unknown';k.dataset.owner='kind';k.setAttribute('aria-label','Тип участника');
                const i=field(d,'ИНН участника (если известен)');i.value=str(initial.inn);i.dataset.owner='inn';i.inputMode='numeric';
                const sh=field(d,'Доля, %');sh.value=str(initial.sharePercent);sh.dataset.owner='share';sh.inputMode='decimal';const no=field(d,'Номинал доли, руб.');no.value=str(initial.nominalRub);no.dataset.owner='nominal';no.inputMode='decimal';
                const item={d,name:n,kind:k,inn:i,share:sh,nominal:no};rows.push(item);watch([n,k,i,sh,no],changed);
                button(d,'Удалить участника',()=>{if(!mark&&!confirm("Исключить участника из ручной сверки? Исходная выписка сохранится."))return;rows.splice(rows.indexOf(item),1);d.remove();changed();});if(mark)changed();
            }
            for(const x of (company?.participants||[]))appendOwner(x,false);
            button(box,'Добавить участника',()=>appendOwner());const source=field(box,'Источник состава участников');const date=dateField(box,'Дата сведений об участниках');watch([source,date],changed);
            button(box,'Зафиксировать состав участников',()=>{
                if(!source.value.trim()||!api.isoDate(date.value)||api.isoDate(date.value)>today()){msg.textContent='Укажите источник и дату сведений.';return;}
                const raw=rows.map(({d,...fields})=>Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f.value.trim()])));
                const result=api.validateOwners(raw,identity.capitalRub??api.number(company?.capitalRub));if(result.error){msg.textContent=result.error;return;}
                if(result.rows.some(x=>x.inn&&!validateINN(x.inn))){msg.textContent='Проверьте контрольные цифры ИНН участников.';return;}
                if(JSON.stringify(ownership.rows)!==JSON.stringify(result.rows)||ownership.source!==source.value.trim()||ownership.date!==api.isoDate(date.value))invalidate(['owners','capital']);
                Object.assign(ownership,{corrections:corrections(box),...result,source:source.value.trim(),date:api.isoDate(date.value),at:new Date().toLocaleString('ru-RU')});dirty.delete('owners-data');msg.textContent='Зафиксировано: '+result.rows.length+' участн.; сумма долей '+fmt(result.sum)+'%; номиналы '+fmt(result.nominalSum)+' руб.';onOwners(ownership.rows);refresh();
            });
        }
        const finSection=section('Финансы и имущество');
        if(finSection){
            const box=makeBox(finSection,'Ручные финансовые сведения');box.dataset.manualForm='finance';add(box,'p','Необязательное дополнение. Сведения из ГИР БО уже учтены. При необходимости дополните суммы за один год в рублях. Для расчёта коэффициентов откройте критерии ниже.');
            const year=yearField(box,'Отчётный год');const defs=[['revenue','Выручка за отчётный год'],['previousRevenue','Выручка за предыдущий год'],['netProfit','Чистая прибыль / убыток'],['staff','Численность работников, чел.']];const fs=Object.fromEntries(defs.map(([k,t])=>{const f=field(box,t);f.inputMode='decimal';f.dataset.field=k;return [k,f];}));
            const source=field(box,'Источник финансовых сведений'),date=dateField(box,'Дата финансовых сведений');const msg=add(box,'p','Финансовые сведения не зафиксированы.');
            watch([year,...Object.values(fs),source,date],()=>{dirty.add('finance-data');msg.textContent='Есть незафиксированные изменения.';refresh();});
            button(box,'Зафиксировать финансовые сведения',()=>{const y=year.value.trim();if(!validYear(y)||!source.value.trim()||!api.isoDate(date.value)||api.isoDate(date.value)>today()||Number(api.isoDate(date.value).slice(0,4))<Number(y)+1){msg.textContent='Укажите завершённый отчётный год, источник и корректную дату сведений после отчётного года.';return;}const values=Object.fromEntries(Object.entries(fs).map(([k,f])=>[k,api.number(f.value)]));if(Object.entries(fs).some(([k,f])=>f.value.trim()&&values[k]===null)||Object.values(values).every(v=>v===null)||['revenue','previousRevenue','staff'].some(k=>values[k]!==null&&values[k]<0)||(values.staff!==null&&!Number.isSafeInteger(values.staff))){msg.textContent='Введите хотя бы один корректный показатель. Выручка и численность неотрицательны, численность — целое число.';return;}invalidate(['revenue','staff','assets','autonomy','profit','wear']);Object.assign(financeFacts,values,{corrections:corrections(box),year:y,source:source.value.trim(),date:api.isoDate(date.value),at:new Date().toLocaleString('ru-RU')});dirty.delete('finance-data');msg.textContent='Зафиксировано за '+y+' год. '+(values.revenue!==null&&values.previousRevenue>0?'Изменение выручки: '+fmt((values.revenue/values.previousRevenue-1)*100)+'%.':'Изменение выручки не рассчитано.');refresh();});
            button(box,'Сбросить ручные финансовые сведения',()=>{if(!confirm('Сбросить ручные финансовые сведения? Автоматическая отчётность останется.'))return;if(financeFacts.at)invalidate(['revenue','staff','assets','autonomy','profit','wear']);for(const f of box.querySelectorAll('[data-origin]'))delete f.dataset.origin;year.value='';for(const f of Object.values(fs))f.value='';source.value='';date.value='';Object.assign(financeFacts,{corrections:[],year:'',revenue:null,previousRevenue:null,netProfit:null,staff:null,source:'',date:'',at:''});box.querySelectorAll('input').forEach(f=>f.efRestore?.());dirty.delete('finance-data');msg.textContent='Ручные финансовые сведения сброшены.';refresh();});
        }
        for(const [group,criteria] of manualGroups){
            const target=section(group);if(!target)continue;
            const box=document.createElement('div');box.className='ef-manual-box';box.dataset.reportSkip='1';target.appendChild(box);
            add(box,'h3','Экспертная проверка сотрудником');add(box,'small','Укажите источник, дату сведений и основание оценки. Отметка о ручной экспертизе обозначает задачу и не влияет на оценку риска.');
            for(const [id,title,hint,kind] of criteria){
                const item={id,title,group,hint,status:'pending',note:'',source:'',date:'',at:'',value:null};entries.push(item);
                const d=document.createElement('details');d.className='ef-manual-item';box.appendChild(d);const h=add(d,'summary',title+' — Не проверено');add(d,'p',hint);
                const select=dropdown(d,kind===false?{pending:manualLabels.pending,unavailable:manualLabels.unavailable,ok:manualLabels.ok,warn:manualLabels.warn}:manualLabels);select.setAttribute('aria-label',title);
                const metric=kind==='metric';let sums={},period=null,preview=null;
                const compute=()=>api.calculate(id,Object.fromEntries(Object.entries(sums).map(([k,f])=>[k,f.value])));
                if(metric){select.disabled=true;period=yearField(d,'Отчётный год');period.dataset.metricYear=id;add(d,'small','Все исходные суммы в рублях; расходы вводятся без знака минус. Указывайте ноль только при наличии подтверждения.');for(const [key,label] of api.specs[id]){const f=field(d,label+' , руб.');f.inputMode='decimal';f.dataset.metricField=key;sums[key]=f;}preview=add(d,'p','Заполните исходные суммы для расчёта.');preview.className='ef-calc-result';const recalc=()=>{const x=compute();select.value=x.error?'pending':x.status;preview.textContent=x.error||('Расчёт: '+fmt(x.value)+(id==='autonomy'?'':'%')+' — '+manualLabels[x.status]);preview.dataset.status=x.error?'pending':x.status;};d.efRecalc=recalc;watch(Object.values(sums),recalc);}

                const checks=[];
                if(id==='tax'){
                    checkLink(d,'https://pb.nalog.ru/','Открыть «Прозрачный бизнес» ФНС');
                    add(d,'p','Укажите период и результат по каждому пункту.');
                    for(const title of ['Уплаченные налоги','Задолженность на дату проверки','Доходы','Расходы','Налоговые правонарушения']){
                        checks.push([title,field(d,title,'Период, сумма или результат поиска')]);
                    }
                }
                if(id==='assets')for(const label of ['Имущество и техника','Право, срок и документ','Достаточность для договора']){const f=field(d,label);f.dataset.property='1';checks.push([label,f]);}

                d.dataset.criterion=id;
                const source=field(d,'Источник сведений','Название документа, реестр, ссылка или реквизиты');
                const date=document.createElement('input');date.type='date';date.max=today();const dl=add(d,'label','Дата сведений или проверки источника');dl.appendChild(date);
                const note=document.createElement('textarea');note.rows=3;note.maxLength=2000;note.placeholder='Обоснование: факты, суммы, результаты проверки. Не вводите закрытые персональные данные.';d.appendChild(note);
                const msg=add(d,'p','Результат не зафиксирован.');
                function changed(){dirty.add(id);msg.textContent='Есть незафиксированные изменения.';refresh();}
                watch([select,source,date,note,...checks.map(x=>x[1]),...Object.values(sums),...(period?[period]:[])],changed);
                button(d,'Зафиксировать критерий',()=>{
                    const calc=metric?compute():null;
                    if(metric&&(calc.error||!validYear(period.value.trim())||!api.isoDate(date.value)||Number(api.isoDate(date.value).slice(0,4))<Number(period.value.trim())+1)){msg.textContent=calc.error||'Укажите завершённый отчётный год и дату сведений после этого года.';return;}
                    const v=metric?calc.value:null;
                    const status=metric?calc.status:select.value;
                    if(status!=='pending'&&(!source.value.trim()||!api.isoDate(date.value)||api.isoDate(date.value)>date.max||!note.value.trim())){msg.textContent='Укажите источник, корректную дату и обоснование.';return;}
                    if(id==='tax'&&status==='ok'&&checks.some(([,f])=>!f.value.trim())){msg.textContent='Для положительной оценки заполните все пять пунктов ФНС.';return;}
                    const detail=checks.map(([title,f])=>'\n'+title+': '+(f.value.trim()||'Не проверено')).join('');
                    Object.assign(item,{corrections:status==='pending'?[]:corrections(d),status,source:status==='pending'?'':source.value.trim(),date:status==='pending'?'':api.isoDate(date.value),note:status==='pending'?'':note.value.trim()+detail,at:status==='pending'?'':new Date().toLocaleString('ru-RU'),value:v,inputs:metric?calc.values:null,year:metric?period.value.trim():''});dirty.delete(id);
                    h.textContent=title+' — '+manualLabels[status];h.dataset.manualStatus=status;msg.textContent='Зафиксировано: '+manualLabels[status];refresh();
                });
                button(d,'Сбросить критерий',()=>{for(const f of d.querySelectorAll('[data-origin]'))delete f.dataset.origin;checks.forEach(([,f])=>f.value='');select.value='pending';if(metric){for(const f of Object.values(sums))f.value='';period.value='';preview.textContent='Заполните исходные суммы для расчёта.';preview.dataset.status='pending';}source.value='';date.value='';note.value='';d.querySelectorAll('input').forEach(f=>f.efRestore?.());d.efRecalc?.();Object.assign(item,{corrections:[],status:'pending',source:'',date:'',note:'',at:'',value:null,inputs:null,year:''});dirty.delete(id);h.textContent=title+' — Не проверено';h.dataset.manualStatus='pending';msg.textContent='Результат сброшен.';refresh();});
            }
        }
        const norm=x=>String(x??'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ru-RU');
        const conflicts=()=>{
            const list=[];if(knownName&&identity.name&&norm(knownName)!==norm(identity.name))list.push('Наименование');
            if(company?.status&&identity.status&&identity.status!=='unknown'){const autoActive=/^(действующая|действующее|действует)$/i.test(String(company.status).trim());if(autoActive!==(identity.status==='active'))list.push('Статус организации');}
            if(ownership.at&&company?.participants?.length){const fingerprint=(rows,automatic)=>rows.map(x=>[norm(x.name),x.kind,api.number(automatic?x.sharePercent:x.share),api.number(automatic?x.nominalRub:x.nominal)].join('|')).sort().join(';');if(company.participants.every(x=>x.name&&x.kind&&api.number(x.sharePercent)!==null&&api.number(x.nominalRub)!==null)&&fingerprint(company.participants,true)!==fingerprint(ownership.rows,false))list.push('Состав участников и доли');}
            for(const [key,title] of regFields){if(key==='name'||key==='actualAddress')continue;const auto=company?.[key]??(key==='ogrn'?finance?.ogrn:null), hand=identity[key];if(auto==null||auto===''||hand==null||hand==='')continue;if(key==='capitalRub'?api.number(auto)!==hand:key==='registrationDate'?api.isoDate(auto)!==hand:norm(auto)!==norm(hand))list.push(title);}
            return list;
        };
        const identityReady=()=>!!(identity.at&&identity.name&&identity.ogrn&&identity.registrationDate&&identity.address&&identity.mainOkved&&identity.director&&identity.status==='active'&&identity.capitalRub!==null&&identity.capitalRub!==undefined);
        const ownerReady=()=>!!(ownership.at&&ownership.rows.length&&identity.capitalRub!=null&&Math.abs(ownership.nominalSum-identity.capitalRub)<.005);
        const periods=()=>new Set([...entries.filter(x=>x.year&&x.status!=='pending').map(x=>x.year),...(financeFacts.year?[financeFacts.year]:[])]);
        const syncHero=()=>{const hero=checkPanel.querySelector('.ef-hero');if(!hero)return;const h=hero.querySelector('h2');if(h&&!knownName&&identity.name)h.textContent=identity.name+' (введено сотрудником)';let line=hero.querySelector('.ef-manual-hero');if(!line){line=add(hero.querySelector('.ef-hero-main')||hero,'p','');line.className='ef-manual-hero';}line.hidden=!identity.at&&!financeFacts.at;line.textContent=[identity.at?'Ручные реквизиты: '+[identity.ogrn?'ОГРН '+identity.ogrn:'',identity.registrationDate?'регистрация '+identity.registrationDate:'',identity.director?'руководитель '+identity.director:'',identity.capitalRub!=null?'капитал '+fmt(identity.capitalRub)+' ₽':''].filter(Boolean).join(' · '):'',financeFacts.at?'Ручные финансы ('+financeFacts.year+'): '+[financeFacts.revenue!=null?'выручка '+fmt(financeFacts.revenue)+' ₽':'',financeFacts.netProfit!=null?'прибыль / убыток '+fmt(financeFacts.netProfit)+' ₽':'',financeFacts.staff!=null?'численность '+financeFacts.staff:''].filter(Boolean).join(' · '):''].filter(Boolean).join('\n');
            const manualCards={staff:[financeFacts.staff,financeFacts.year,' чел.'],money:[identity.capitalRub,identity.date,' ₽'],trend:[financeFacts.revenue,financeFacts.year,' ₽'],chart:[financeFacts.netProfit,financeFacts.year,' ₽']};
            for(const card of checkPanel.querySelectorAll('.ef-metric[data-manual-key]')){if(card.dataset.autoKnown==='true')continue;const [v,period,suffix]=manualCards[card.dataset.manualKey]||[];const value=card.querySelector('.ef-metric-value'),note=card.querySelector('.ef-metric-note');if(v!=null){value.textContent=fmt(v)+suffix;note.textContent='Введено сотрудником · '+period;}else{value.textContent=card.dataset.autoValue;note.textContent=card.dataset.autoNote;}}
        };
        return {entries,identity,ownership,financeFacts,dirty,mode,knownName,expected:manualGroups.reduce((n,g)=>n+g[1].length,0),conflicts,identityReady,ownerReady,periods,syncHero,
            report:()=>['Режим: '+mode,'РУЧНЫЕ РЕКВИЗИТЫ (не заменяют сведения ФНС)',...(identity.at?[...regFields.map(([k,t])=>t+': '+(identity[k]===null||identity[k]===''||identity[k]===undefined?'Не указано':k==='capitalRub'?fmt(identity[k]):identity[k])), 'Статус: '+statusLabels[identity.status], 'Источник: '+identity.source+'; дата: '+identity.date+'; зафиксировано: '+identity.at]:['Не зафиксированы']), 'РУЧНОЙ СОСТАВ УЧАСТНИКОВ',...(ownership.at?[...ownership.rows.map((x,i)=>`${i+1}. ${x.name}; тип: ${x.kind}; ИНН: ${x.inn||'не указан'}; доля: ${fmt(x.share)}%; номинал: ${fmt(x.nominal)} руб.`),'Источник: '+ownership.source+'; дата: '+ownership.date+'; зафиксировано: '+ownership.at]:['Не зафиксирован']), 'РУЧНЫЕ ФИНАНСОВЫЕ СВЕДЕНИЯ',...(financeFacts.at?['Год: '+financeFacts.year,'Выручка: '+(financeFacts.revenue==null?'Не указано':fmt(financeFacts.revenue)),'Выручка предыдущего года: '+(financeFacts.previousRevenue==null?'Не указано':fmt(financeFacts.previousRevenue)),'Чистая прибыль / убыток: '+(financeFacts.netProfit==null?'Не указано':fmt(financeFacts.netProfit)),'Численность: '+(financeFacts.staff??'Не указано'),'Источник: '+financeFacts.source+'; дата: '+financeFacts.date+'; зафиксировано: '+financeFacts.at]:['Не зафиксированы']),...entries.filter(x=>x.at).map(x=>`${x.group} / ${x.title}: ${manualLabels[x.status]}${x.value!==null?' (значение: '+fmt(x.value)+')':''}${x.year?' | Отчётный год: '+x.year:''}${x.inputs?' | Исходные суммы, руб.: '+api.specs[x.id].map(([k,t])=>t+' = '+fmt(x.inputs[k])).join('; '):''}${x.at?' | Источник: '+x.source+' | Дата сведений: '+x.date+' | Зафиксировано: '+x.at+'\n  Основание: '+x.note:''}`)].join('\n')};
    }
    const legalNames=['Арбитражные дела','Банкротство','Исполнительные производства','Банковские счета'];
    const labels={series:'Подтверждена серия крупных исков',history:'Завершённое событие',reviewed:'Обстоятельства проверены юристом',pending:'Не проверено',found:'Выявлены сведения',none:'Не найдено в пределах поиска',unavailable:'Источник недоступен',signals:'Признаки банкротства, стадия не подтверждена',tax_current:'Документированное исключение по текущим налоговым платежам'};
    const docLabels={pending:'Не проверено',substitute:'Замена с заключением юриста',requested:'Запрошено',verified:'Проверено сотрудником',issue:'Есть замечания',na:'Не применимо'};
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
    function printReport(text){
        const page=document.createElement('article');
        page.id='ef-print';
        let block;
        for(const raw of text.split('\n')){
            const line=raw.trim();
            if(!line)continue;
            const head=/^[А-ЯЁ][А-ЯЁ ,·—-]{5,}(?:$| ·| \()/.test(line);
            if(head||!block||!raw.startsWith('  '))block=add(page,'section','');
            const node=add(block,head?'h2':'p',line);
            if(/^Итог:|^Организация:|^•/.test(line))node.className='emphasis';
            if(/^Следующий шаг/.test(line))node.className='action';
        }
        document.getElementById('ef-print')?.remove();
        document.body.appendChild(page);
        window.addEventListener('afterprint',()=>page.remove(),{once:true});
        window.print();
    }
    function refreshHistory(){
        for(const [id,title,latest] of [['history','История проверок',false],['database','База контрагентов',true]]){
            const p=document.getElementById(id);if(!p)continue;p.replaceChildren();add(p,'h2',title);add(p,'p',latest?'Здесь последняя сохранённая проверка каждого ИНН. Предыдущие версии доступны в истории.':'Здесь все сохранённые проверки, сначала новые. Раскройте запись, чтобы посмотреть или скачать справку.');
            add(p,'p','Записи доступны только в этом браузере. Не храните конфиденциальные данные на общем устройстве.');
            button(p,'Проверить нового контрагента',()=>openPage('search'));
            let records;try{records=read();}catch(e){add(p,'p','История недоступна: '+e.message);continue;}
            if(latest){const seen=new Set();records=records.filter(r=>!seen.has(r.inn)&&seen.add(r.inn));}
            if(!records.length)add(p,'p','Сохранённых проверок пока нет.');
            for(const r of records){const d=document.createElement('details');p.appendChild(d);add(d,'summary',(r.name||r.inn)+' · '+r.inn+' · '+new Date(r.savedAt).toLocaleString('ru-RU'));add(d,'p',r.rating||'Предварительная проверка');const pre=add(d,'pre',r.report);pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:300px;overflow:auto;';button(d,'Скачать отчёт (.txt)',()=>download(r));button(d,'Печать справки / PDF',()=>printReport(r.report));const msg=add(d,'p','');button(d,'Копировать отчёт',()=>copy(r,msg));button(d,'Удалить эту запись',()=>{if(!confirm('Удалить сохранённую проверку?'))return;try{write(read().filter(x=>x.id!==r.id));refreshHistory();}catch(e){msg.textContent=e.message;}});}
        }
    }
    function documentList(company,finance,staff,tax){
        const result=[
            ['Актуальная выписка ЕГРЮЛ • заверенная копия'],
            ['Устав • заверенная копия'],
            ['Свидетельство о регистрации • заверенная копия'],
            ['Решение / протокол о назначении руководителя и срок полномочий'],
            ['Приказ о назначении директора • заверенная копия'],
            ['Полномочия подписанта по уставу или доверенности, срок и ограничения сделки'],
            ['Заверенная доверенность представителя, включая заказчика • проверено право заключать договор, копия приложена',true,'proxy'],
            ['Лицензии • копии, держатель, срок и виды работ',true],
            ['Допуски, в том числе СРО • копии, срок и соответствие предмету договора',true],
            ['Подтверждение внесения и состава уставного капитала'],
            ['Сведения о бенефициарах и цепочке владения'],
            ['Актуальная справка ФНС об исполнении обязанности по уплате налогов'],
            ['Полный баланс с расшифровками всех статей и Ф-2 за последний и два предшествующих года'],
            ['Расшифровка ОС и НМА: состав, первоначальная стоимость, амортизация и износ'],
            ['Дебиторы, кредиторы (поставщики, покупатели, бюджет), резервы, целевое финансирование'],
            ['Годовой РСВ • фактическая численность, дополнительно штатное расписание и занятые должности'],
            ['Подтверждение наличия ресурсов, оборудования и опыта для договора'],
            ['Документы о привлечении субподрядчиков, если используются',true],
            ['Подтверждение фактического адреса и деятельности']
        ];
        if(company?.participants?.some(p=>p.kind==='legal'))result.push(['Проверка всех юридических лиц — учредителей и их бенефициаров']);
        if(finance?.revenueChange?.status==='yellow')result.push(['Пояснение причин снижения выручки']);
        if(finance?.reports?.[0]?.formType==='simplified')result.push(['Расшифровка укрупнённых статей упрощённой отчётности']);
        if(finance?.status!=='ok')result.push(['Запрос отсутствующей в ГИР БО бухгалтерской отчётности у контрагента']);
        if(!staff||!/^\d+ чел\./.test(staff))result.push(['Подтверждение численности работников, не найденной в открытых данных']);
        if(tax?.totals?.total>0)result.push(['Пояснения и подтверждение актуального состояния налоговой задолженности']);
        return result;
    }
    // Текстовый снимок: не включает незакреплённые поля форм.
    // Справка и экран читают одни и те же основания, включая скрытые подробности.
    const resultLabels={red:'Критические риски',yellow:'Предупреждения',green:'Без выявленного риска',gray:'Не проверено',na:'Неприменимо'};
    const colorHelp={
        red:'Есть стоп-фактор или подтверждённое критическое отклонение.',
        yellow:'Выявлено обстоятельство, требующее оценки.',
        green:'Есть положительный результат проверки или подтверждённое исключение.',
        gray:'Нет зафиксированного актуального результата или требуется повторная сверка.',
        na:'Сотрудник обосновал неприменимость документа.'
    };
    function criteriaView(box,criteria,jump){
        const fingerprint=JSON.stringify(criteria);
        if(fingerprint===box.efKey)return box.efText;
        const previous=box.querySelector('.ef-results-list');
        const offset=previous?.scrollTop||0;
        const opened=new Set(Array.from(box.querySelectorAll('details[open]'),d=>d.dataset.id));
        const active=box.querySelector('[aria-pressed=true]')?.dataset.filter;
        const groups=Object.entries(resultLabels).map(([color,label])=>({color,label,rows:criteria.filter(x=>x.color===color)}));
        const counts=groups.map(g=>g.label+' — '+g.rows.length).join(' · ');
        const lines=['СВОДКА ПРОВЕРОК · '+criteria.length,counts,
            'Один критерий учитывается один раз. Справочные поля и заполнение договора не увеличивают число пройденных проверок.'];
        box.replaceChildren();
        const head=add(box,'div','');head.className='ef-results-head';
        add(head,'strong','Все результаты');
        const fold=button(head,'Показать список',()=>select(list.hidden?'all':null));
        const bar=add(box,'div','');bar.className='ef-filters';bar.setAttribute('role','group');bar.setAttribute('aria-label','Показать проверки по категории');
        const list=add(box,'div','');list.className='ef-results-list';
        const controls=[];
        function select(filter){
            list.hidden=!filter;
            fold.textContent=filter?'Свернуть':'Показать список';
            fold.setAttribute('aria-expanded',String(!!filter));
            for(const b of controls)b.setAttribute('aria-pressed',String(filter===b.dataset.filter));
            for(const d of list.querySelectorAll('details'))d.parentElement.hidden=filter!=='all'&&d.dataset.color!==filter;
            list.scrollTop=0;
        }
        for(const [color,label,n] of [['all','Все',criteria.length],...groups.map(g=>[g.color,g.label,g.rows.length])]){
            const control=button(bar,label+' '+n,()=>select(color));
            control.dataset.filter=color;control.disabled=!n;controls.push(control);
        }
        add(list,'small','Нажмите на название для пояснений или на стрелку для перехода. Ручной прогресс также учитывает реквизиты и договор.');
        for(const {color,label,rows} of groups){
            if(!rows.length)continue;
            lines.push('\n'+label.toUpperCase()+' · '+rows.length+' — '+colorHelp[color]);
            let lastDocumentRule;
            for(const r of rows){
                const row=add(list,'div','');row.className='ef-result-row';
                const d=add(row,'details','');d.dataset.id=r.id;d.dataset.color=color;d.open=opened.has(r.id);
                const h=add(d,'summary','');
                add(h,'span',label);
                add(h,'b',r.title);
                const fields=[['Результат',r.actual],['Источник',r.source],['Условие',r.rule],['Важность',r.importance],
                    ['Влияние',r.effect],['Следующий шаг',r.action]];
                add(d,'small',r.category+' · '+colorHelp[color]);
                for(const [key,value] of fields){
                    const line=add(d,'div','');add(line,'strong',key+' · ');line.append(document.createTextNode(value));
                }
                const go=button(row,'→',()=>jump(r.target,r.id));
                go.className='ef-open-row';
                go.title='К проверке — '+r.title;
                go.setAttribute('aria-label',go.title);
                if(r.target!==r.id)button(d,'К ручной оценке →',()=>jump(r.id,r.id));
                const line='• '+r.title+' — '+r.actual+(color==='gray'&&r.category!=='Документы'?'\n  Следующий шаг · '+r.action:'');
                if(r.category==='Документы'){
                    const key='Источник · '+r.source+' | '+r.importance+'\nУсловие · '+r.rule+' Влияние · '+r.effect;
                    if(key!==lastDocumentRule)lines.push('\nДокументы · '+label.toLowerCase(),key);
                    lastDocumentRule=key;
                    lines.push(line);
                }else if(color==='gray')lines.push(line,'  Источник · '+r.source);else lines.push(line,'  Источник · '+r.source+' | '+r.importance,
                    '  Условие · '+r.rule+' Влияние · '+r.effect);
            }
        }
        select(active&&controls.some(b=>b.dataset.filter===active&&!b.disabled)?active:active?'all':null);
        list.scrollTop=offset;
        box.efKey=fingerprint;
        box.efText=lines.join('\n');
        return box.efText;
    }
    function decisionView(container,result,jump){
        const {buckets,count,level}=result;
        const summary='Замечаний — '+count+' · стоп-факторов — '+buckets[0].items.length+
            ' · существенных рисков — '+buckets[1].items.length+' · предупреждений — '+buckets[2].items.length;
        const explanation={red:'Договор не рекомендуется по внутренней методике.',yellow:count?'Уточните замечания и завершите проверки.':'Для согласования не хватает подтверждений.',
            gray:'Оценивать риск пока рано. Начните со сверки реквизитов.',green:'Передайте результаты на согласование.'}[level];
        const rows=['ОБОСНОВАНИЕ РЕШЕНИЯ',explanation,summary,'Пробелы в данных не считаются замечаниями.'];
        const fingerprint=JSON.stringify(buckets);
        const render=container.efFingerprint!==fingerprint;
        const opened=new Map();
        if(render){
            for(const d of container.querySelectorAll('details'))opened.set(d.dataset.key,d.open);
            container.replaceChildren();
            container.efFingerprint=fingerprint;
        }
        let first=true;
        const ordered=level==='green'?[buckets[4],buckets[3]]:buckets;
        for(const b of ordered){
            if(!b.items.length)continue;
            const label=b.kind==='missing'?'Что ещё нужно уточнить':b.kind==='info'?b.label:b.label+' · '+b.items.length;
            const extra=b.items.filter(f=>!f.inSummary||f.impact==='red'||f.impact==='yellow'&&b.kind==='warning');
            if(extra.length)rows.push('\n'+b.label+' · '+extra.length);
            let section;
            if(render){
                section=add(container,'details','');
                section.className='ef-review-group';
                section.dataset.key=b.kind;
                section.open=first||!!opened.get(b.kind);
                add(section,'summary',label);
                if(b.kind==='missing')add(section,'small','Пробелы в данных не подтверждают нарушения. Один пункт может требовать нескольких документов.');
            }
            const primary=first;
            let wrap=section;
            for(const [index,f] of b.items.entries()){
                const fields=[['Результат',f.actual],['Условие',f.rule],['Источник',f.source],['Влияние',f.effect],['Следующий шаг',f.action]];
                if(extra.includes(f))rows.push(f.title,...fields.filter(([k])=>b.kind!=='missing'||['Результат','Источник','Следующий шаг'].includes(k)).map(([name,value])=>'  '+name+' — '+value));
                if(render){
                    if(primary&&index===1&&b.items.length>2){
                        wrap=add(section,'details','');
                        wrap.dataset.key=b.kind+'-more';
                        wrap.className='ef-more-reasons';
                        wrap.open=!!opened.get(wrap.dataset.key);
                        add(wrap,'summary','Ещё '+(b.items.length-1)+' · раскрыть список');
                    }
                    const item=add(wrap,'details','');
                    item.className='ef-finding';
                    item.dataset.key=[b.kind,f.target,f.title].join('|');
                    item.open=first||!!opened.get(item.dataset.key);
                    const heading=add(item,'summary',f.title);
                    add(heading,'span',' · '+f.effect);
                    for(const [name,value] of fields){
                        if(name==='Влияние')continue;
                        const line=add(item,'div','');
                        add(line,'strong',name+' ');
                        line.append(document.createTextNode(value));
                    }
                    const go=button(item,'К проверке →',()=>jump(f.target));
                    go.setAttribute('aria-label','Перейти к проверке — '+f.title);
                }
                first=false;
            }
        }
        return {text:rows.join('\n'),brief:explanation+' '+summary};
    }
    function financialMetrics(finance){
        const latest=finance?.reports?.[0];
        if(!latest)return [];
        const fmt=n=>n.toLocaleString('ru-RU');
        const b=latest.balance,r=latest.financialResult, formula={};
        if(latest.unit==='thousand_rub'){
            if([b?.['1300'],b?.['1600']].every(Number.isFinite))
                formula.autonomy=fmt(b['1300'])+' / '+fmt(b['1600'])+' (тыс. ₽)';
            if(['2200','2120','2210','2220'].every(k=>Number.isFinite(r?.[k])))
                formula.profit=fmt(r['2200'])+' / ('+['2120','2210','2220'].map(k=>fmt(Math.abs(r[k]))).join(' + ')+') × 100 (тыс. ₽)';
        }
        return [['autonomy','Финансовая независимость',latest.metrics?.autonomy],
            ['profit','Рентабельность деятельности',latest.metrics?.profitability],
            ['wear','Износ основных средств',latest.metrics?.wear],
            ['revenue','Динамика выручки',finance.revenueChange]]
            .map(([id,title,m])=>({...m,id,title,year:latest.year,formula:formula[id]}));
    }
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
        if(!window.efManualData||!window.efEvidence||!window.efAssessRisk){checkText(checkPanel,'p','Модуль проверки не загрузился. Перезагрузите страницу. Итоговая оценка недоступна.');return;}
        const only=manualOnly;setRow('Время автоматического поиска',only?'Не выполнялся':elapsed.toFixed(2)+' сек.');
        const staff=row('Среднесписочная численность')?.textContent.replace(/^Среднесписочная численность: /,'')||'';
        const legal=legalNames.map(()=>({status:'pending',note:'',at:''}));
        const docs=section('Документы и полномочия');if(!docs)return;
        docs.replaceChildren();const docSummary=add(docs,'summary','Документы и полномочия — не проверено');
        add(docs,'p','Индивидуальный перечень по результатам проверки. Отметки сотрудника не являются автоматической проверкой документов. Не вводите паспортные данные и не прикладывайте закрытые документы.');
        const contract=document.createElement('div');contract.dataset.reportSkip='1';docs.appendChild(contract);add(contract,'h3','Параметры договора (обязательны для зелёного статуса)');
        const subject=field(contract,'Предмет договора'), amount=field(contract,'Сумма договора, руб.','Например: 5 000 000'), term=field(contract,'Срок исполнения');
        add(contract,'label','Кто подписывает договор со стороны контрагента?');
        const signer=dropdown(contract,{pending:'Уточните основание подписи',director:'Руководитель без доверенности',proxy:'Представитель по доверенности'});
        signer.setAttribute('aria-label','Основание подписи');
        signer.id='ef-signer';
        const items=documentList(company,finance,staff,tax).map(([title,optional,kind])=>({title,optional,kind,status:'pending',note:''}));
        const list=document.createElement('div');list.dataset.reportSkip='1';docs.appendChild(list);
        const documentProgress=add(docs,'p','');
        const heading=Array.from(checkPanel.children).find(e=>e.tagName==='H2'&&e.textContent==='Предварительное заключение');if(!heading)return;
        const ratingBox=document.createElement('div');ratingBox.style.cssText='border:1px solid #999;padding:12px;margin:12px 0';ratingBox.dataset.reportSkip='1';heading.after(ratingBox);
        ratingBox.id='ef-decision';ratingBox.tabIndex=-1;
        add(ratingBox,'h3','Предварительное заключение');const ratingLine=add(ratingBox,'p','');ratingLine.style.fontWeight='bold';const reasonLine=add(ratingBox,'p','');const reviewLine=document.createElement('div');reviewLine.className='ef-review-types';ratingBox.appendChild(reviewLine);
        const summaryBox=add(ratingBox,'div','');summaryBox.className='ef-results';
        reviewLine.before(summaryBox);
        let reportReasons='',reportReview='',reportSummary='';
        add(ratingBox,'small','Цвет итога определяют основания выше. Решение принимает специалист.');
        // Навигация не пересоздаёт карточку. Строки сводки после правок ищем по коду критерия.
        function toDecision(section){
            const id=section?.dataset.returnCriterion;
            const row=id&&summaryBox.querySelector('[data-id="'+id+'"]');
            if(section)delete section.dataset.returnCriterion;
            let focus=ratingBox;
            if(row&&!row.closest('.ef-results-list').hidden){
                if(row.parentElement.hidden)summaryBox.querySelector('[data-filter="'+row.dataset.color+'"]').click();
                focus=row.querySelector('summary');
                focus.scrollIntoView({block:'center'});
            }
            focus.focus({preventScroll:true});
            ratingBox.scrollIntoView({block:'start'});
        }
        for(const section of checkPanel.querySelectorAll(':scope > details')){
            const back=button(section,'К заключению',()=>toDecision(section));
            back.className='ef-to-decision ef-primary';
            back.dataset.reportSkip='1';
            section.querySelector('summary').after(back);
        }
        function jumpReason(id,origin){
            const forms={identityForm:'identity',ownersForm:'owners',financeForm:'finance'};
            const target=id==='contract'?contract:/^doc\d+$/.test(id)?list.children[Number(id.slice(3))]:
                /^legal\d$/.test(id)?document.getElementById('legal-status-'+id.slice(5)):
                forms[id]?checkPanel.querySelector('[data-manual-form="'+forms[id]+'"]'):
                id==='finance'?section('Финансы и имущество'):
                id.startsWith('metric-')?checkPanel.querySelector('[data-auto-metric="'+id.slice(7)+'"]'):
                checkPanel.querySelector('[data-criterion="'+id+'"]');
            if(!target)return;
            guide?.reveal(target);
            for(let el=target;el&&el!==checkPanel;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
            const focus=target.matches('select')?target:target.querySelector('summary,input:not(:disabled),select:not(:disabled)')||target;
            for(let el=focus;el&&el!==target;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
            if(focus===target&&!focus.matches('select'))focus.tabIndex=-1;
            focus.focus({preventScroll:true});
            const parentSection=target.closest('#checkPanel > details');
            if(parentSection){
                if(origin)parentSection.dataset.returnCriterion=origin;
                else delete parentSection.dataset.returnCriterion;
            }
            focus.scrollIntoView({block:'center'});
        }
        let rating='';
        const oldConclusion=Array.from(checkPanel.children).find(e=>e.tagName==='P'&&e.textContent.startsWith('Окончательная оценка контрагента невозможна.'));if(oldConclusion)oldConclusion.dataset.efConclusion='1';
        const manual=createManual(company,finance,tax,inn,only,refresh,rows=>{if(rows.some(x=>x.kind==='legal')){const title='Проверка всех юридических лиц — учредителей и их бенефициаров';if(!items.some(x=>x.title===title)){const item={title,status:'pending',note:''};items.push(item);renderDoc(item);}}});
        let guide;
        const dirtyForms=new Set();
        const contractReady=()=>!!subject.value.trim()&&!!term.value.trim()&&window.efManualData.money(amount.value)>0&&signer.value!=='pending';
        signer.addEventListener('change',()=>{
            for(const x of items)if(x.kind==='proxy'||x.title.startsWith('Полномочия'))dirtyForms.add(x);
            const director=manual.entries.find(x=>x.id==='director');
            if(director?.status!=='pending')manual.dirty.add('director');
            refresh();
        });
        for(const f of [subject,amount,term])f.addEventListener('input',()=>{
            // Смена предмета/суммы/срока требует повторной оценки зависимых от договора критериев.
            for(const x of manual.entries)if(['activity','capital','staff','assets'].includes(x.id)&&x.status!=='pending')manual.dirty.add(x.id);
            for(const x of items)if(x.status!=='pending')dirtyForms.add(x);
            refresh();
        });
        function refresh(){
            const done=legal.filter(x=>['found','none','signals','tax_current','history','series','reviewed'].includes(x.status)).length;
            const docDone=items.filter(x=>['verified','na','issue','substitute'].includes(x.status)).length;
            const docIssues=items.filter(x=>x.status==='issue').length;
            const fm=financialMetrics(finance);
            const manualDone=manual.entries.filter(x=>!['pending','unavailable'].includes(x.status)).length;
            const dirty=manual.dirty.size+dirtyForms.size;
            const conflicts=manual.conflicts();const conflict=conflicts.length>0;
            const any=!!(company||tax?.record||finance?.status==='ok'||/^\d+ чел\./.test(staff)||done||docDone||manualDone||manual.identity.name||manual.ownership.at||manual.financeFacts.at||dirty||items.some(x=>x.status==='requested'));

            const evidence=window.efEvidence.assess({manual,company,staff:egrulResult?.staff,tax,finance,legal,only});
            const changed=[...manual.dirty,...dirtyForms][0];
            const targetOf=value=>typeof value==='object'?'doc'+items.indexOf(value):
                ({name:'identityForm','owners-data':'ownersForm','finance-data':'financeForm'})[value]||value;
            const dirtyTarget=targetOf(changed);
            const facts=manual.financeFacts;
            const result=window.efAssessRisk({
                legal,evidence,manual:manual.entries,expectedManual:manual.expected,docs:items,financeMetrics:fm,automatic:checkPanel.efAutomatic,
                nameConfirmed:!!manual.identity.name,nameConflict:conflict,recordReady:manual.identityReady(),ownershipReady:manual.ownerReady(),
                manualStatus:manual.identity.status,identitySource:manual.identity.source,financeSource:facts.source,
                manualRevenueDecline:facts.revenue!==null&&facts.previousRevenue>0&&facts.revenue<facts.previousRevenue,
                revenueText:facts.previousRevenue+' → '+facts.revenue+' ₽ · '+facts.year+' г.',
                periods:[...manual.periods()],periodConflict:manual.periods().size>1,recordConflicts:conflicts,contractReady:contractReady(),
                contractMissing:[!subject.value.trim()&&'Предмет',!(window.efManualData.money(amount.value)>0)&&'Сумма',!term.value.trim()&&'Срок',signer.value==='pending'&&'Подписант'].filter(Boolean).join(', '),
                dirty,dirtyTarget,dirtyIds:[...manual.dirty,...dirtyForms].map(targetOf),any,
                ageCheck:checkPanel.efAgeCheck,sharesCheck:checkPanel.efSharesCheck
            });
            const {level}=result;rating=result.rating;const complete=level==='green';ratingBox.dataset.level=level;
            ratingLine.textContent=rating;ratingLine.style.color=colors[level];
            const conclusion=Array.from(checkPanel.children).find(e=>e.tagName==='P'&&e.dataset.efConclusion==='1');if(conclusion)conclusion.textContent=complete?'Предварительная рекомендация к согласованию по зафиксированным сведениям. Решение принимает ответственный специалист.':level==='red'?'По внутренней методике заключение договора не рекомендовано. Это не законодательный запрет; решение принимает ответственный специалист.':'Окончательная оценка контрагента невозможна. Необходимо завершить проверки или передать выявленные риски специалисту.';
            const view=decisionView(reviewLine,result,jumpReason);
            reportReasons='Режим — '+manual.mode+' · Зафиксировано юридических проверок '+done+'/4, экспертных критериев '+manualDone+'/'+manual.expected+', документов '+docDone+'/'+items.length;
            reasonLine.textContent=view.brief+(dirty?' Есть изменения. До фиксации действует предыдущая оценка.':'');
            reportReview=view.text;
            reportSummary=criteriaView(summaryBox,result.criteria,jumpReason);
            manual.syncHero();
            const hero=checkPanel.querySelector('.ef-hero');
            if(hero)window.efProfile?.syncManual(hero,manual.dirty.has('name')?{}:manual.identity,conflicts);
            docSummary.textContent='Документы и полномочия — '+(docDone===items.length&&items.length?'проверено полностью ('+docDone+' из '+items.length+'; замечания: '+docIssues+')':docDone?'проверено частично ('+docDone+' из '+items.length+')':'не проверено');
            guide?.update(rating,view.brief,result.criteria);
            documentProgress.textContent=`Зафиксировано оценок документов: ${docDone} из ${items.length}.`;
        }
        function renderDoc(item){
            const d=document.createElement('details');list.appendChild(d);const h=add(d,'summary',item.title+' — '+docLabels.pending);
            const options={...docLabels};if(item.kind==='proxy')delete options.substitute;if(!item.optional)delete options.na;
            const sel=dropdown(d,options);sel.setAttribute('aria-label',item.title);
            const note=document.createElement('textarea');note.rows=2;note.maxLength=1000;note.placeholder='Основание отметки: дата, реквизиты или замечания (без личных данных)';note.style.cssText='width:100%;box-sizing:border-box';d.appendChild(note);
            const approval=field(d,'Основание замены • заключение юриста','Реквизиты и причина замены');
            approval.parentElement.hidden=true;
            sel.addEventListener('change',()=>approval.parentElement.hidden=sel.value!=='substitute');
            if(item.kind==='proxy')add(d,'small','Для представителя допустима только проверенная заверенная копия с правом заключения договора, приложенная к договору. Для руководителя укажите основание неприменимости.');
            const message=add(d,'p','Результат не зафиксирован.');
            const dirty=()=>{dirtyForms.add(item);message.textContent='Есть несохранённые изменения.';refresh();};sel.addEventListener('change',dirty);note.addEventListener('input',dirty);approval.addEventListener('input',dirty);
            button(d,'Зафиксировать документ',()=>{
                if(item.kind==='proxy'&&['verified','na'].includes(sel.value)&&!((sel.value==='verified'&&signer.value==='proxy')||(sel.value==='na'&&signer.value==='director'))){message.textContent='Сверьте основание подписи. Для представителя доверенность обязательна.';return;}
                if(sel.value==='substitute'&&!approval.value.trim()){message.textContent='Укажите заключение юриста о допустимости замены.';return;}
                if(sel.value!=='pending'&&!note.value.trim()){message.textContent='Укажите основание отметки.';return;}dirtyForms.delete(item);item.approval=sel.value==='substitute'?approval.value.trim():'';item.status=sel.value;item.note=sel.value==='pending'?'':note.value.trim();h.textContent=item.title+' — '+docLabels[item.status];message.textContent='Зафиксировано: '+docLabels[item.status];refresh();});
        }
        items.forEach(renderDoc);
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
            const legalText=legal.filter(s=>s.status!=='pending').map((s,i)=>`${legalNames[legal.indexOf(s)]}: ${labels[s.status]}${s.at?' ('+s.at+')':''}${s.note?'\n  Основание: '+s.note:''}`).join('\n');
            const documentText=items.filter(x=>x.status!=='pending').map(x=>`${x.title}: ${docLabels[x.status]}${x.note?' — '+x.note:''}${x.approval?' • Основание замены: '+x.approval:''}`).join('\n');
            const latest=finance?.reports?.[0];
            const rub=n=>typeof n==='number'&&Number.isFinite(n)?n.toLocaleString('ru-RU',{style:'currency',currency:'RUB'}):'Не подтверждено';
            const money=(code)=>latest?.unit==='thousand_rub'&&typeof latest.financialResult?.[code]==='number'?rub(latest.financialResult[code]*1000):'Не подтверждено';
            const metric=(m,suffix='')=>typeof m?.value==='number'&&Number.isFinite(m.value)?m.value.toLocaleString('ru-RU',{maximumFractionDigits:6})+suffix:'Не оценено';
            const organization=company?.name||tax?.record?.name||finance?.name||(manual.identity.name?manual.identity.name+' (введено сотрудником)':'Наименование не установлено');
            const brief=[`ЕГРЮЛ: ${egrulMessage}`,`ОГРН: ${company?.ogrn||(finance?.ogrn?finance.ogrn+' (ГИР БО)':'')||(manual.identity.ogrn?manual.identity.ogrn+' (введено сотрудником)':'Не подтверждён')}`,`Регистрация: ${company?.registrationDate||'Не подтверждена'}`,`Уставный капитал: ${company?.capitalRub!=null&&String(company.capitalRub).trim()!==''&&Number.isFinite(Number(company.capitalRub))?rub(Number(company.capitalRub)):'Не подтверждён'}`,`Налоговая задолженность: ${tax?.record&&Number.isFinite(tax?.totals?.total)?rub(tax.totals.total/100)+' (на '+(tax.manifest?.asOf||'неизвестную дату')+')':'Не подтверждена'}`,`Среднесписочная численность: ${staff||'Не подтверждена'}`,`Финансовая отчётность: ${latest?.year||'Не получена'}`,`Выручка: ${money('2110')}`,`Прибыль / убыток от продаж (2200): ${money('2200')}`,`Чистая прибыль / убыток (2400): ${money('2400')}`,`Финансовая независимость: ${metric(latest?.metrics?.autonomy)}`,`Рентабельность деятельности: ${metric(latest?.metrics?.profitability,'%')}`,`Изменение выручки: ${metric(finance?.revenueChange,'%')}`,`Износ основных средств: ${metric(latest?.metrics?.wear,'%')}`].join('\n');
            const changes=[manual.identity,manual.ownership,manual.financeFacts,...manual.entries].flatMap(x=>x.corrections||[]);
            const extras=['КАРТОЧКА КОНТРАГЕНТА',...[
                ['КПП',company?.kpp],['Адрес',company?.address],['Статус',company?.status||company?.profile?.status],
                ['Основной ОКВЭД',company?.mainOkved],['Руководитель',company?.director],
                ['Дата выписки',company?.statementDate],['Срез долга ФНС',tax?.manifest?.asOf]
            ].map(([k,v])=>k+' · '+(v||'уточнить по источнику')),brief,
            ...Array.from(checkPanel.querySelectorAll('.eg-bo > *'),x=>x.textContent),
            ...(changes.length?['УТОЧНЕНИЯ ФОРМ · СВЕРЬТЕ С ЗАФИКСИРОВАННЫМИ ДАННЫМИ',...changes]:[])].join('\n');
            const report=['ЕДИНАЯ ФОРМУЛА — ПРЕДВАРИТЕЛЬНАЯ СПРАВКА',`Дата формирования: ${new Date(savedAt).toLocaleString('ru-RU')}`,`Организация: ${organization}`,`ИНН: ${inn}`,`Версия: ${VERSION}`,`Подписант: ${signer.value==='pending'?'не подтверждён':signer.selectedOptions[0].textContent}`,`Итог: ${rating}`,reportReasons,reportSummary.split('\n')[1],reportReview,'Решение о договоре принимает ответственный специалист. Ручные результаты не подтверждены автоматически. PDF-оригиналы ГИР БО не сверены.',`Предмет: ${subject.value||'не указан'}\nСумма договора: ${rub(window.efManualData.money(amount.value))}\nСрок: ${term.value||'не указан'}`,extras,checkPanel.querySelector('.ef-hero')?.efLookup?.report()||'','\n'+reportSummary,'\nРУЧНАЯ ЭКСПЕРТНАЯ ПРОВЕРКА',manual.report(),legalText?'\nЗАФИКСИРОВАННЫЕ ЮРИДИЧЕСКИЕ РЕЗУЛЬТАТЫ\n'+legalText:'',documentText?'\nОТМЕТКИ ПО ДОКУМЕНТАМ\n'+documentText:''].join('\n');
            return {id,inn,name:company?.name||tax?.record?.name||finance?.name||manual.identity.name||inn,savedAt,rating,report};
        }
        if(save){save.disabled=false;save.addEventListener('click',()=>{try{const r=snapshot();const old=read();if(old.length>=30){msg.textContent='Достигнут предел 30 записей. Удалите ненужную запись в истории.';return;}write([r,...old]);msg.textContent='Справка сохранена в этом браузере. Откройте «История проверок».';refreshHistory();}catch(e){msg.textContent='Сохранение недоступно: '+e.message+'; скачайте отчёт.';}});}
        if(get){get.disabled=false;get.textContent='Скачать отчёт (.txt)';get.addEventListener('click',()=>{try{download(snapshot());msg.textContent='Запрошено скачивание. Если Telegram не скачивает файл, используйте копирование.';}catch(e){msg.textContent=e.message;}});}
        button(checkPanel,'Копировать отчёт',()=>copy(snapshot(),msg));
        button(checkPanel,'Печать / PDF',()=>printReport(snapshot().report));
        checkPanel.efGuide=null;
        if(window.efGuide){
            guide=window.efGuide.create({inn,res:egrulResult,tax,manual,items,legal,dirtyForms,contract,contractReady,docList:list});
            checkPanel.efGuide=guide;
        }
        let checkedDay=window.efEvidence.today();
        activeReview=()=>{
            if(!ratingBox.isConnected){activeReview=null;return;}
            const day=window.efEvidence.today();
            if(day!==checkedDay){checkedDay=day;refresh();}
        };
        refresh();
    };
    for(const p of document.querySelectorAll('.version,#settings p'))if(/Версия(?: приложения)?:/.test(p.textContent))p.textContent='Версия приложения: '+VERSION;
    refreshHistory();
})();
