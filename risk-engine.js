/* Единая формула 0.14.8 — оценка по внутренней методике. */
(function(root){
'use strict';
function validTaxException(bank){
    if(!bank||bank.approved!==true)return false;
    for(const key of ['reason','authority','decision','approval'])if(typeof bank[key]!=='string'||!bank[key].trim())return false;
    const api=root?.efManualData??require('./manual-data.js');
    return api.money(bank.amount)!==null;
}
const categories={stop:'Критические стоп-факторы',risk:'Существенные риски',warning:'Предупреждения',missing:'Непроверенные сведения',info:'Подтверждения и справочные сведения'};
const rules={
    autonomy:'Стр. 1300 / 1600. Красный < 0,3 · жёлтый 0,3 ≤ К < 0,5 · зелёный ≥ 0,5.',
    profit:'Стр. 2200 / (2120 + 2210 + 2220) × 100. Красный < 0% · жёлтый 0% ≤ Р < 10% · зелёный ≥ 10%.',
    wear:'Амортизация / первоначальная стоимость × 100. Красный > 60% · жёлтый 40–60% · зелёный < 40%.',
    revenue:'При сопоставимых данных снижение выручки даёт жёлтый, отсутствие снижения — зелёный по динамике.'
};
const num=n=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:6}):'нет данных';
// В сводке одна строка на критерий или документ. Сводка не участвует в выборе итогового цвета.
function documentAccepted(d){
    return !!d.note?.trim()&&(d.status==='verified'||d.status==='na'&&d.optional===true||
        d.status==='substitute'&&!!d.approval?.trim());
}
function summarize(input,checks,level){
    const rows=[],dirty=new Set(input.dirtyIds||[]),e=input.evidence||{};
    const unique=parts=>[...new Set(parts.filter(Boolean))].join(' · ');
    function add(id,title,category,parts,reason='',otherTarget=''){
        const danger=parts.find(x=>x.kind==='stop')||parts.find(x=>x.kind==='risk');
        const warning=parts.find(x=>x.kind==='warning');
        const pass=parts.find(x=>x.kind==='info');
        const primary=danger||warning||pass||parts.find(x=>x.target===id)||parts[0];
        const changed=dirty.has(id)||dirty.has(otherTarget);
        const block=changed?'Изменено. Зафиксируйте заново.':reason;
        const color=danger?'red':warning?'yellow':!block&&pass?'green':'gray';
        const importance=danger?(danger.kind==='stop'?'Стоп-фактор':'Существенный риск'):
            warning?'Предупреждение':category==='Документы'?'Документ по перечню':
            category==='Юридические проверки'?'Обязательная юридическая проверка':
            id==='ownersForm'?'Контроль согласованности долей':'Обязательный критерий';
        const actual=unique([block,primary.actual,...parts.filter(f=>f!==primary).map(f=>f.actual)]);
        const source=unique(parts.map(f=>f.source))||'Источник пока не указан';
        const rule=unique(parts.map(f=>f.rule));
        const effect=danger||warning?primary.effect:color==='green'?
            'Условие выполнено. Для согласования нужны все обязательные проверки.':
            level==='gray'?'Данных для оценки недостаточно.':'Нужно подтверждение. Пробел не доказывает риск.';
        const action=changed?'Зафиксируйте изменения. До фиксации действует предыдущая оценка.':
            reason&&!danger&&!warning?'Сверьте источник и обновите подтверждение.':primary.action;
        rows.push({id,title,category,color,actual,source,rule,importance,effect,action,
            target:changed?id:otherTarget||primary.target});
    }
    for(let i=0;i<4;i++){
        const s=input.legal?.[i]||{};
        const id='legal'+i,entry=checks.get(id)?.[0];
        if(!entry)continue;
        const dateRule=(i?'Проверка за сегодня.':'Проверка не старше 7 дней.')+
            ' Зелёный — препятствия не выявлены в пределах поиска или исключение подтверждено. Жёлтый — нужна оценка. Красный — подтверждён стоп-фактор.';
        add(id,entry.title,'Юридические проверки',[{...entry,rule:entry.rule+' '+dateRule}],
            entry.kind==='info'&&!(s.at&&s.note?.trim()&&e.current?.[id])?'Нет актуального подтверждения.':'');
    }
    const shares=checks.get('ownersForm')?.[0];
    if(shares)add('ownersForm',shares.title,'Учредители и уставный капитал',[shares],
        shares.kind==='info'&&!e.current?.registry?'Нужна свежая выписка.':'');
    for(const m of input.manual||[]){
        const id=m.id,parts=[...(checks.get(id)||[])];
        if(!parts.length)continue;
        let reason='',other='';
        if(id==='identity'&&input.nameConflict)other='identityForm';
        if(id==='status'&&['liquidation','terminated'].includes(input.manualStatus))other='identityForm';
        if((id==='owners'&&input.ownershipReady===false)||(id==='identity'&&input.recordReady===false)){
            other=id==='owners'?'ownersForm':'identityForm';
            reason='Ручная сверка не завершена.';
        }
        if(['identity','status','age','address','activity','director','capital','owners'].includes(id)&&dirty.has('identityForm')){
            reason='Реквизиты изменены. Зафиксируйте их заново.';other='identityForm';
        }
        if(id==='owners'&&dirty.has('ownersForm')){reason='Состав участников изменён.';other='ownersForm';}
        if(m.status==='ok'&&!(m.at&&m.source?.trim()&&m.note?.trim()&&m.date))reason='Не зафиксированы источник, дата или основание.';
        if(m.status==='ok'&&e.current?.[id]===false)reason='Дата не соответствует сроку проверки.';
        if(parts.some(f=>f.kind==='info'&&'period' in f&&Number(f.period)!==e.year))
            reason='Нет подтверждения за ожидаемый '+e.year+' год.';
        if(e.disputes?.includes(id))reason='Есть расхождение при сверке данных.';
        const limit=e.limits?.[id]||(parts.some(p=>'period' in p)?'Ожидается отчёт за '+e.year+' г. Ранее выявленный красный риск сохраняет силу.':'');
        if(limit)parts[0]={...parts[0],rule:parts[0].rule+' '+limit};
        if(m.status==='unavailable')reason='Нет подтверждения сотрудника.';
        if(parts.length>1&&m.status==='pending'){
            const pending=parts.findIndex(x=>x.target===id&&x.kind==='missing');
            if(pending>=0)parts[pending]={...parts[pending],source:'',actual:'Ручная оценка ещё не зафиксирована.',
                rule:['autonomy','profit','wear'].includes(id)?'':parts[pending].rule};
        }
        if(!['autonomy','profit','wear'].includes(id)&&m.status!=='pending'&&m.status!=='unavailable'){
            const idx=parts.findIndex(x=>x.target===id&&x.title===m.title);
            if(idx>=0)parts[idx]={...parts[idx],rule:parts[idx].rule+' Оценка сотрудника «'+
                ({ok:'Соответствует',warn:'Требует внимания',bad:'Не соответствует'})[m.status]+'» даёт '+
                ({ok:'зелёный',warn:'жёлтый',bad:'красный'})[m.status]+' при подтверждённых сведениях.'};
        }
        add(id,m.title,m.group,parts,reason,other);
    }
    (input.docs||[]).forEach((d,i)=>{
        const id='doc'+i,ok=documentAccepted(d),na=ok&&d.status==='na'&&!dirty.has(id);
        const rule=d.kind==='proxy'?'Для представителя обязательна заверенная доверенность с правом сделки, приложенная к договору. Для директора обоснуйте неприменимость.':
            'Нужен проверенный документ или замена с заключением юриста.'+(d.optional?' Допустима обоснованная неприменимость.':'');
        const label={verified:'Проверено',na:'Неприменимо',substitute:'Замена согласована юристом',requested:'Запрошено',issue:'Есть замечание'}[d.status]||'Не проверено';
        const detail={kind:ok?'info':'missing',target:id,actual:unique([label,d.note,d.approval]),rule,source:'Опись документов сотрудника',
            action:ok?'Сохраните основание отметки.':'Запросите документ и зафиксируйте проверку.'};
        const issue=checks.get(id)?.[0];
        add(id,d.title,'Документы',[issue?{...issue,actual:detail.actual,rule}:detail]);
        if(na)Object.assign(rows.at(-1),{color:'na',importance:'Неприменимо',effect:'Исключено из цветовых итогов. Основание зафиксировано.'});
    });
    return rows;
}
function assessRisk(input){
    const legal=input.legal||[], manual=input.manual||[], docs=input.docs||[], fm=input.financeMetrics||[];
    const groups=[{title:'Юридическая проверка',red:[],yellow:[]},{title:'Бухгалтерская проверка',red:[],yellow:[]},{title:'Общая аналитическая проверка',red:[],yellow:[]}];
    const [law,fin,general]=groups, exceptions=[], findings=[];
    const year=input.evidence?.year;
    const checks=new Map();
    function register(id,f){
        f.inSummary=true;
        if(!checks.has(id))checks.set(id,[]);
        checks.get(id).push(f);
    }
    function put(group,kind,target,title,actual,rule,source,action,impact={stop:'red',risk:'red',info:'none'}[kind]||'yellow'){
        findings.push({kind,target,title,actual,rule,source,action,impact});
        if(impact!=='none')group[impact].push(title+' — '+actual);
        return findings.at(-1);
    }
    const names=['Арбитражные дела','Банкротство','Исполнительные производства','Банковские счета'];
    const sources=['КАД Арбитр','Федресурс / КАД Арбитр','Банк данных ФССП','БАНКИНФОРМ / ФНС'];
    const conditions=['Обычное дело оценивает юрист. Стоп — подтверждение специалистом серии более четырёх последовательных исков к ответчику от 1 млн ₽ каждый с интервалами около 2–4 недель.','Нет действующей процедуры банкротства. Намерение кредитора требует уточнения.','Нет действующих исполнительных производств.','Нет действующего ограничения либо согласовано документированное исключение по текущим налоговым платежам.'];
    names.forEach((name,i)=>{
        const s=legal[i]||{}, target='legal'+i;
        const show=(kind,value,action)=>put(law,kind,target,name,[value,s.note].filter(Boolean).join(' · '),conditions[i],
            'Ручная проверка · '+sources[i]+(s.date?' · '+s.date:''),action);
        const lawyer='Передайте юристу документы и уточните актуальный статус до согласования договора.';
        if(i===0&&s.status==='series')show('stop','Специалист подтвердил серию крупных исков. Сильный предвестник банкротства',lawyer);
        else if(i===0&&s.status==='found')show('warning','Найдено дело','Передайте юристу роль компании, суммы и обстоятельства дел.');
        else if(i===0&&s.status==='reviewed'&&s.note?.trim()&&s.at){
            exceptions.push('Арбитраж проверен юристом');
            show('info','Юрист оценил обстоятельства, препятствий нет','Сохраните заключение юриста.');
        }else if(s.status==='history')show('warning','Завершённое событие',lawyer);
        else if(i===3&&s.status==='tax_current'&&validTaxException(s.bank)&&s.note?.trim()&&s.at){
            exceptions.push('Исключение по текущим налоговым платежам');
            show('info','Документированное исключение по текущим налоговым платежам','Приложите подтверждение согласования.');
        }else if(s.status==='found'||i===3&&s.status==='tax_current')
            show('stop',['Выявлены сведения','Подтверждена процедура банкротства','Действующее исполнительное производство','Действующее ограничение без подтверждённого исключения'][i],lawyer);
        else if(s.status==='signals')show('warning','Признаки банкротства, стадия не подтверждена',lawyer);
        else if(s.status==='none')show('info','Не найдено в пределах поиска','Сохраните дату и параметры поиска.');
        else show('missing',s.status==='unavailable'?'Источник недоступен':'Проверка не завершена','Проверьте реестр и зафиксируйте результат с датой.');
        register(target,findings.at(-1));
    });
    const data=input.evidence;
    if(data){
        for(const [group,lines] of [[law,data.law],[fin,data.fin],[null,data.notes||[]]]){
            for(const line of lines){
                const x=data.details?.[line]||{};
                put(group,'missing',x.target||(group===fin?'finance':'identityForm'),x.title||'Актуальность сведений',x.actual||line,
                    x.rule||'Нужно актуальное подтверждение.',x.source||'Сверка источников',x.actual?line:'Сверьте сведения с первоисточником.',group?'yellow':'none');
            }
        }
    }else put(general,'missing','identityForm','Давность данных','Актуальность не проверена','Нужна сверка дат.','Система','Повторите поиск.');
    const legalIds=new Set(['identity','status','address','activity','director','owners','age']);
    const finIds=new Set(['autonomy','profit','wear','revenue','capital','tax']);
    const measured=new Map();
    function metric(m,auto){
        const id=m.id, status=auto?m.status:({bad:'red',warn:'yellow',ok:'green'})[m.status];
        const kind=Number.isFinite(m.value)&&({red:'risk',yellow:'warning',green:'info'})[status]||'missing';
        const stale=year&&m.year&&Number(m.year)<year;
        const period=(m.year?m.year+' г.':'Год не указан')+(stale?' · Устаревшие данные. Ожидается '+year+' г.':'');
        const source=(auto?'ГИР БО':m.source+' · ручной расчёт')+' · '+period;
        const actual=(Number.isFinite(m.value)? num(m.value)+(id==='autonomy'?'':'%'):'Не рассчитано')+(m.formula?' · '+m.formula:'');
        const action=(stale?'Запросите баланс и отчёт о финансовых результатах за '+year+' год. ':'')+
            (kind==='missing'?'Уточните исходные суммы.':kind==='info'?'Сохраните расчёт.':id==='revenue'?'Запросите причины снижения выручки.':'Передайте расчёт экономисту для оценки причин отклонения.');
        // Один и тот же расчёт за один год учитывается один раз, с обоими источниками.
        const key=[id,m.year,status,Number.isFinite(m.value)?m.value.toFixed(6):''].join('|');
        if(id&&measured.has(key)){measured.get(key).source+=' / '+source;return;}
        put(fin,kind,auto?'metric-'+id:id,m.title||'Финансовый показатель',actual,rules[id]||'Сверьте расчёт по отчётности.',source,action,kind==='missing'&&!['red','yellow'].includes(status)?'none':undefined);
        const f=findings.at(-1);
        f.period=m.year;
        register(id,f);
        measured.set(key,f);
    }
    for(const m of fm)if(m)metric(m,true);
    for(const m of manual){
        const g=finIds.has(m.id)?fin:legalIds.has(m.id)?law:general;
        if(m.status!=='pending'&&['autonomy','profit','wear'].includes(m.id)){metric(m,false);continue;}
        const kind=({ok:'info',bad:'risk',warn:'warning'})[m.status]||'missing';
        const actual=({ok:'Соответствует',bad:'Не соответствует',warn:'Требует внимания',unavailable:'Источник недоступен'})[m.status]||'Нет зафиксированной оценки';
        put(g,kind,m.id,m.title||m.id,[actual,m.note].filter(Boolean).join(' · '),m.hint||'Нужно подтверждение критерия.',
            [m.source||'Ручной источник не указан',m.date].filter(Boolean).join(' · '),
            m.status==='unavailable'?'Повторите запрос или запросите подтверждение у контрагента.':kind==='missing'?'Сверьте сведения и зафиксируйте критерий.':kind==='info'?'Сохраните основание.':g===law?'Передайте обоснование юристу.':'Передайте обоснование экономисту.');
        register(m.id,findings.at(-1));
    }
    const autoFlags=fm.filter(m=>m&&['red','yellow'].includes(m.status)).length;
    const raw=input.automatic?input.automatic.length+autoFlags:Number(input.attention);
    for(const a of input.automatic||[]){
        const f=put(general,a.kind||'warning',a.target,a.title,a.actual,a.rule,a.source,a.action);
        register(a.target,f);
    }
    if(input.ageCheck&&data?.current?.registry)register('age',input.ageCheck);
    if(input.sharesCheck)register('ownersForm',input.sharesCheck);
    if(!Number.isFinite(raw)||raw<0||(!input.automatic&&raw>autoFlags))
        put(general,'missing','identityForm','Проверка источников','Неполная расшифровка','Нужны результаты поиска.','Система','Повторите автоматическую проверку.');
    const gap=(g,target,title,actual,rule,source,action)=>put(g,'missing',target,title,actual,rule,source,action);
    if(manual.length!==input.expectedManual||!input.expectedManual)gap(general,'identityForm','Экспертная проверка','Недоступны обязательные критерии','Нужны все разделы.','Система','Перезагрузите страницу.');
    if(!input.nameConfirmed||input.recordReady===false)gap(law,'identityForm','Реквизиты организации',!input.nameConfirmed?'Наименование не подтверждено':'Нет полного подтверждения реквизитов и статуса','Требуются полные реквизиты и действующий статус.','ЕГРЮЛ и ручная сверка','Сверьте и зафиксируйте реквизиты.');
    if(input.nameConflict)register('identity',put(law,'warning','identityForm','Расхождения реквизитов',(input.recordConflicts||['наименование']).join(', '),'Данные должны совпадать.','ЕГРЮЛ и ручная сверка','Уточните реквизиты стороны договора.'));
    if(input.ownershipReady===false)gap(law,'ownersForm','Состав участников','Нет подтверждения номиналов и капитала','Номиналы должны согласовываться с капиталом.','Ручная сверка','Зафиксируйте участников и доли.');
    if(['liquidation','terminated'].includes(input.manualStatus))register('status',put(law,'stop','identityForm','Статус организации',input.manualStatus==='liquidation'?'Ликвидация':'Деятельность прекращена','Нужна действующая организация.',input.identitySource||'Ручные реквизиты','Проверьте свежую выписку с юристом.'));
    if(input.manualRevenueDecline)register('revenue',put(fin,'warning','financeForm','Выручка по ручным данным',input.revenueText||'Снижение',rules.revenue,input.financeSource||'Ручной ввод','Запросите объяснение у руководителя организации.'));
    if(input.periodConflict)gap(fin,'financeForm','Сверка ручных показателей','Разные годы · '+(input.periods||[]).join(', '),'Показатели должны относиться к согласованному периоду.','Ручной ввод','Сверьте годы в формах и калькуляторах.');
    if(!input.contractReady)gap(general,'contract','Параметры договора',input.contractMissing||'Не заполнены','Нужны предмет, положительная сумма, срок и подписант.','Проект договора','Заполните параметры договора.');
    if(input.dirty)gap(general,input.dirtyTarget||'contract','Изменённые оценки','Требуют фиксации · '+input.dirty,'Нужно подтвердить изменения.','Формы сотрудника','Зафиксируйте изменения. До фиксации действует предыдущая оценка.');
    let first=-1, pendingDocs=0;
    docs.forEach((d,i)=>{
        if(documentAccepted(d))return;
        if(d.status==='issue')register('doc'+i,put(general,'warning','doc'+i,d.title,d.note||'Замечание сотрудника','Устранить замечание и подтвердить документ.','Опись документов','Уточните документ у контрагента и передайте юристу.'));
        else {if(first===-1)first=i;pendingDocs++;}
    });
    if(!docs.length||pendingDocs)gap(general,first===-1?'contract':'doc'+first,'Комплект документов',docs.length?'Осталось '+pendingDocs+' из '+docs.length+' · '+docs[first].title:'Опись недоступна','Нужны все применимые документы. Замена требует обоснования юриста.','Опись документов','Запросите документы и зафиксируйте оценку каждого.');
    const red=groups.some(g=>g.red.length), pending=groups.some(g=>g.yellow.length);
    const any=!!(input.any||input.dirty||raw>0||legal.some(s=>s.status!=='pending')||manual.some(s=>s.status!=='pending')||docs.some(s=>s.status!=='pending')||input.nameConfirmed||autoFlags);
    const level=red?'red':!pending?'green':any?'yellow':'gray';
    const rating={red:'Высокий риск / не рекомендован к заключению договора',green:'Рекомендован к согласованию',yellow:'Требуется дополнительная проверка',gray:'Недостаточно данных'}[level];
    if(level==='green')findings.unshift({kind:'info',target:'contract',title:'Обязательные проверки',actual:'Критерии подтверждены, замечаний нет',rule:'Нужны актуальные сведения и полный применимый комплект.',source:'Проверки сотрудника и автоматические источники',action:'Передайте справку на согласование.',impact:'green'});
    for(const f of findings)f.effect=f.impact==='red'?'Определяет красный итог':f.impact==='green'?'Основание зелёного итога':
        f.impact==='none'?'Не влияет на итог':level==='red'?'Требует уточнения, не причина красного итога':
        level==='gray'?'Данных для оценки недостаточно':f.kind==='missing'?'Для зелёного итога нужно подтверждение':'Основание жёлтого итога';
    if(level==='gray')findings.sort((a,b)=>Number(b.target==='identityForm')-Number(a.target==='identityForm'));
    const buckets=Object.entries(categories).map(([kind,label])=>({kind,label,items:findings.filter(f=>f.kind===kind).sort((a,b)=>Number(a.impact==='none')-Number(b.impact==='none'))}));
    const count=buckets.slice(0,3).reduce((n,b)=>n+b.items.length,0);
    return {level,rating,exceptions,groups,buckets,count,criteria:summarize(input,checks,level),otherFlags:Number.isFinite(raw)?Math.max(0,raw-autoFlags):null,recommendations:findings.filter(f=>f.impact!=='none').map(f=>f.action)};
}
if(root)root.efAssessRisk=assessRisk;
if(typeof module!=='undefined'&&module.exports)module.exports={assessRisk,validTaxException};
})(typeof window!=='undefined'?window:null);
