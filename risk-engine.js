/* Единая формула 0.13.2 — оценка по внутренней методике. */
(function(root){
'use strict';
function validTaxException(bank){
    if(!bank||bank.approved!==true)return false;
    for(const key of ['reason','authority','decision','approval'])if(typeof bank[key]!=='string'||!bank[key].trim())return false;
    const raw=typeof bank.amount==='string'?bank.amount.trim().replace(/\s/g,'').replace(',','.') : '';
    return /^\d+(?:\.\d{1,2})?$/.test(raw)&&Number.isFinite(Number(raw))&&Number(raw)>=0;
}
function assessRisk(input){
    const legal=input.legal||[], manual=input.manual||[], docs=input.docs||[], fm=input.financeMetrics||[];
    const groups=[{title:'Юридическая проверка',red:[],yellow:[]},{title:'Бухгалтерская проверка',red:[],yellow:[]},{title:'Общая аналитическая проверка',red:[],yellow:[]}];
    const [law,fin,general]=groups, exceptions=[];
    const names=['Арбитражные дела','Банкротство','Исполнительные производства','Банковские счета'];
    names.forEach((name,i)=>{const s=legal[i]||{};
        if(s.status==='found')law.red.push(name+': '+(i===1?'подтверждена процедура банкротства':i===3?'действующее ограничение без подтверждённого исключения':'сведения выявлены'));
        else if(i===3&&s.status==='tax_current'&&validTaxException(s.bank)&&s.note?.trim()&&s.at)exceptions.push('Банковские счета: документированное исключение по текущим налоговым платежам');
        else if(i===3&&s.status==='tax_current')law.red.push(name+': действующее ограничение, исключение не подтверждено');
        else if(s.status!=='none')law.yellow.push(name+': '+(s.status==='signals'?'признаки банкротства, стадия не подтверждена':s.status==='unavailable'?'источник недоступен':s.status==='tax_current'?'исключение не подтверждено':'проверка не завершена'));
    });
    const legalIds=new Set(['identity','status','address','activity','director','owners','age']);
    const finIds=new Set(['autonomy','profit','wear','revenue','capital','tax']);
    for(const m of manual){if(m.status==='ok')continue;const g=finIds.has(m.id)?fin:legalIds.has(m.id)?law:general;g[m.status==='bad'?'red':'yellow'].push((m.status==='bad'?'Не соответствует: ':m.status==='warn'?'Требует внимания: ':'Не проверено: ')+(m.title||m.id));}
    for(const m of fm)if(m&&['red','yellow'].includes(m.status))fin[m.status].push(m.title||'Автоматический финансовый показатель');
    const autoFlags=fm.filter(m=>m&&['red','yellow'].includes(m.status)).length, raw=Number(input.attention);
    if(!Number.isFinite(raw)||raw<0)general.yellow.push('Не удалось определить автоматические предупреждения');
    else if(raw>autoFlags)general.yellow.push('Неустранённые предупреждения из автоматических источников: '+(raw-autoFlags));
    if(manual.length!==input.expectedManual||!input.expectedManual)general.yellow.push('Не все обязательные экспертные критерии доступны');
    if(!input.nameConfirmed)law.yellow.push('Наименование не подтверждено сотрудником');
    if(input.nameConflict)law.yellow.push('Расхождения ручных и автоматических реквизитов: '+(input.recordConflicts||['наименование']).join(', '));
    if(input.recordReady===false)law.yellow.push('Зафиксировать обязательные реквизиты и действующий статус организации');
    if(input.ownershipReady===false)law.yellow.push('Подтвердить состав участников и согласованность номиналов с капиталом');
    if(['liquidation','terminated'].includes(input.manualStatus))law.red.push('По ручным сведениям: '+(input.manualStatus==='liquidation'?'организация в процессе ликвидации':'организация прекратила деятельность'));
    if(input.manualRevenueDecline)fin.yellow.push('Снижение выручки по ручным финансовым данным — запросить пояснение');
    if(input.periodConflict)fin.yellow.push('Согласовать отчётные годы ручных финансовых показателей');
    if(!input.contractReady)general.yellow.push('Заполнить параметры договора');
    if(input.dirty)general.yellow.push('Есть изменения, требующие фиксации');
    if(!docs.length||docs.some(d=>d.status!=='verified'&&!(d.status==='na'&&d.optional===true)))general.yellow.push('Завершить проверку обязательных документов и устранить замечания');
    const red=groups.some(g=>g.red.length), pending=groups.some(g=>g.yellow.length);
    const any=!!(input.any||input.dirty||raw>0||legal.some(s=>s.status!=='pending')||manual.some(s=>s.status!=='pending')||docs.some(s=>s.status!=='pending')||input.nameConfirmed||fm.some(m=>m?.status==='red'||m?.status==='yellow'));
    const level=red?'red':!pending?'green':any?'yellow':'gray';
    const rating={red:'Высокий риск / не рекомендован к заключению договора',green:'Рекомендован к согласованию',yellow:'Требуется дополнительная проверка',gray:'Недостаточно данных'}[level];
    return {level,rating,exceptions,groups,recommendations:groups.filter(g=>g.red.length||g.yellow.length).map(g=>g.title+': '+[...g.red.map(s=>'критический риск — '+s),...g.yellow].join('; '))};
}
if(root)root.efAssessRisk=assessRisk;
if(typeof module!=='undefined'&&module.exports)module.exports={assessRisk,validTaxException};
})(typeof window!=='undefined'?window:null);
