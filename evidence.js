/* Проверка применимости сведений. Все даты решения — календарные даты Москвы. */
(function(root){
'use strict';
const data=root?.efManualData ?? require('./manual-data.js');
function today(){
    return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date());
}
function days(from,to){
    const a=data.isoDate(from),b=data.isoDate(to);
    return a&&b?(Date.parse(b)-Date.parse(a))/86400000:NaN;
}
function recent(date,limit,now){
    const n=days(date,now);
    return n>=0&&n<=limit;
}
function withinMonths(date,n,now){
    const iso=data.isoDate(date);
    if(!iso||iso>now)return false;
    const end=new Date(iso);
    end.setUTCMonth(end.getUTCMonth()+n+1,0);
    end.setUTCDate(Math.min(end.getUTCDate(),Number(iso.slice(-2))));
    return end.toISOString().slice(0,10)>=now;
}
function series(rows){
    let streak=0,eligible=false;
    const lines=rows.map((r,i)=>{
        const gap=i?days(rows[i-1].date,r.date):null;
        const amount=data.money(r.amount);
        if(amount!==null&&amount>=1000000)streak++;else streak=0;
        if(streak>=5)eligible=true;
        return {...r,gap,amount};
    });
    return {lines,eligible};
}
function assess({manual,company,staff,tax,finance,legal,only,now=today()}){
    const law=[],fin=[],notes=[],details={},disputes=[];
    function issue(list,target,title,actual,rule,source,action){
        list.push(action);
        details[action]={target,title,actual,rule,source};
    }
    const fact=id=>manual.entries.find(m=>m.id===id&&!['pending','unavailable'].includes(m.status));
    const fresh=(d,n)=>recent(d,n,now);
    const year=Number(now.slice(0,4))-1;
    const reports=finance?.status==='ok'?finance.reports:[];
    const latest=reports[0];
    const egrul=fresh(company?.statementDate,7);
    const debt=fresh(tax?.manifest?.asOf,30);
    const people=staff?.status==='ok'&&withinMonths(staff.manifest?.asOf,18,now);
    const current={registry:egrul},limits={};
    const registryChecks=['status','identity','director','owners','address','age','activity','capital'];
    for(const id of [...registryChecks,'tax']){
        current[id]=fresh(fact(id)?.date,7);
        limits[id]='Подтверждение не старше 7 дней.';
    }
    current.staff=withinMonths(fact('staff')?.date,18,now);
    limits.staff='Сведения не старше 18 месяцев.';
    if(only||(!egrul&&!people&&!(tax?.record&&debt)&&latest?.year!==year))
        issue(law,'identityForm','Покрытие источников','Нет актуального автоматического подтверждения','Полная ручная замена исключает зелёный итог.','Сверка источников',
            'Все актуальные подтверждения требуют ручной проверки. Полная ручная замена не даёт зелёный статус.');
    if(['search','partial'].includes(company?.mode))issue(law,'identityForm','Полнота выписки',company.mode==='search'?'Только поисковая карточка':'Прочитана часть выписки','Нужна полная выписка.','ЕГРЮЛ',
            'Полная выписка ЕГРЮЛ не обработана. Сверьте непрочитанные разделы в ФНС.');
    if(!company)issue(notes,'identityForm','Поиск организации','Карточка не получена','Нужно совпадение ИНН и ОГРН.','ЕГРЮЛ',
            'Организация не подтверждена по ЕГРЮЛ. Сверьте ИНН и ОГРН до работы с договором.');
    if(!egrul)issue(notes,'identityForm','Дата автоматической выписки',company?.statementDate||'Не установлена','Не старше 7 дней.','ЕГРЮЛ',
            'ЕГРЮЛ: нет выписки за последние 7 дней. Нужна актуальная выписка.');
    if(!fresh(manual.identity.date,7)||!fresh(manual.ownership.date,7)||
       registryChecks.some(id=>!current[id]))
        issue(law,'identityForm','Дата сверки реквизитов','Часть подтверждений отсутствует или устарела','Не старше 7 дней.','ЕГРЮЛ и ручные отметки',
            'Сверьте реквизиты, статус, адрес, полномочия и участников по выписке не старше 7 дней.');
    if(!debt)issue(notes,'tax','Дата среза долга',tax?.manifest?.asOf||'Срез недоступен','Не старше 30 дней.','ФНС',
            'Налоги: срез старше 30 дней или недоступен. Сверьте текущее состояние отдельно.');
    if(!current.tax)issue(fin,'tax','Дата подтверждения налогов',fact('tax')?.date||'Нет даты','Не старше 7 дней.','Справка ФНС',
            'Подтвердите налоговое состояние документом не старше 7 дней.');
    if(!people)issue(notes,'staff','Срез численности',staff?.status==='ok'?staff.manifest?.asOf||'Нет даты':'Нет подтверждения','Не старше 18 месяцев.','ФНС',
            'Нет подтверждённой численности за 18 месяцев. Запросите годовой РСВ.');
    if(!current.staff)issue(fin,'staff','Дата сверки штата',fact('staff')?.date||'Нет даты','Не старше 18 месяцев.','Ручная проверка персонала',
            'Нужны сведения о персонале не старше 18 месяцев.');
    const labels=['Арбитраж','Банкротство','Исполнительные производства','Счета'];
    labels.forEach((name,i)=>{
        const s=legal[i];
        current['legal'+i]=fresh(s?.date,i===0?7:0);
        if(s&&s.status!=='pending'&&!current['legal'+i])
            issue(law,'legal'+i,name+' · дата',s.date||'Нет даты',i?'На сегодня.':'Не старше 7 дней.','Журнал ручной проверки',
            name+': обновите проверку '+(i?'на сегодня.':'за последние 7 дней.'));
    });
    if(!latest||latest.year!==year)issue(fin,'finance','Последний отчёт',latest?.year?latest.year+' г.':'Не получен','Ожидается '+year+' г.','ГИР БО',
            'Нет подтверждённой отчётности за '+year+' год. Запросите у контрагента баланс и финансовые результаты.');
    const missing=[year,year-1,year-2].filter(y=>!reports.some(r=>r.year===y&&r.unit==='thousand_rub'&&
        Number.isFinite(r.balance?.['1600'])&&Number.isFinite(r.financialResult?.['2110'])&&Number.isFinite(r.financialResult?.['2400'])));
    if(missing.length)issue(fin,'finance','Полнота отчётности','Пробелы за '+missing.join(', '),'Строки 1600, 2110 и 2400 за три года в тыс. ₽.','ГИР БО',
            'Проверьте пробелы в балансе и финансовых результатах за '+missing.join(', ')+' гг.');
    if(latest){
        const gaps=['1150','1240','1250'].filter(k=>!Number.isFinite(latest.balance?.[k]));
        if(gaps.length||latest.formType!=='full'||latest.unit!=='thousand_rub')
            issue(fin,'assets','Имущество','Не подтверждены '+(gaps.join(', ')||'форма или единицы'),'Полные строки 1150, 1240 и 1250 в тыс. ₽.','ГИР БО · '+latest.year,
            'Нужна расшифровка имущества за '+latest.year+' год: '+(gaps.join(', ')||'укрупнённая форма или неизвестные единицы')+'.');
        if(!Number.isFinite(latest.financialResult?.['2200']))issue(fin,'profit','Прибыль от продаж','Нет строки 2200','Нужна прибыль от продаж отдельно от чистой.','ГИР БО · '+latest.year,
            'Уточните прибыль от продаж по строке 2200.');
        if(finance.warnings?.length)issue(fin,'finance','Корректировки отчётов',finance.warnings.join(' · '),'Проверьте версии форм.','ГИР БО',
            'Сверьте предупреждения ГИР БО и корректировки форм.');
    }
    if(latest?.unit==='thousand_rub'){
        for(const [id,form,fields] of [
            ['autonomy','balance',{equity:'1300',assets:'1600'}],
            ['profit','financialResult',{salesProfit:'2200',cost:'2120',commercial:'2210',management:'2220'}]
        ]){
            const entry=fact(id);
            if(Number(entry?.year)!==latest.year)continue;
            for(const [key,code] of Object.entries(fields)){
                const raw=latest[form]?.[code];
                if(!Number.isFinite(raw)||!Number.isFinite(entry.inputs?.[key]))continue;
                const rubles=(['2120','2210','2220'].includes(code)?Math.abs(raw):raw)*1000;
                if(Math.abs(entry.inputs[key]-rubles)>.005){
                    disputes.push(id);
                    issue(fin,id,'Сверка строки '+code,entry.inputs[key]+' ₽ и '+rubles+' ₽','Суммы за один год должны совпадать.','Калькулятор и ГИР БО · '+latest.year,
            'Калькулятор: сверьте сумму в рублях и единицы строки '+code+' ГИР БО.');
                }
            }
        }
    }
    const periods=[...manual.periods()].map(Number);
    if(periods.some(y=>y!==year||latest&&y!==latest.year))
        issue(fin,'financeForm','Сопоставимость периодов','Ручные годы — '+periods.join(', ')+', ГИР БО — '+(latest?.year||'нет данных'),'Ожидается '+year+' г.','Калькуляторы и ГИР БО',
            'Годы ручного ввода ('+periods.join(', ')+') и отчётности ('+(latest?.year||'нет данных')+') требуют сверки. Ожидается '+year+'.');
    const facts=manual.financeFacts;
    if(facts.at&&Number(facts.year)===latest?.year&&latest.unit==='thousand_rub'){
        for(const [key,code] of [['revenue','2110'],['netProfit','2400']]){
            const value=latest.financialResult?.[code];
            if(Number.isFinite(value)&&Number.isFinite(facts[key])&&Math.abs(facts[key]-value*1000)>.005){
                disputes.push('revenue');
                issue(fin,'financeForm','Сверка строки '+code,facts[key]+' ₽ и '+value*1000+' ₽','Суммы за один год должны совпадать.','Ручная форма и ГИР БО · '+latest.year,
            'Расхождение ручной суммы со строкой '+code+' ГИР БО. Сверьте год и единицы.');
            }
        }
    }
    if(facts.at&&staff?.status==='ok'&&Number(facts.year)===staff.manifest.year&&Number.isFinite(facts.staff)&&facts.staff!==staff.count){
        disputes.push('staff');
        issue(fin,'financeForm','Сверка численности',facts.staff+' и '+staff.count+' чел.','Сопоставимые данные за один год.','Ручная форма и ФНС · '+facts.year,
            'Численность расходится с данными ФНС за тот же год. Сверьте методику и период.');
    }
    return {law,fin,notes,details,year,now,current,limits,disputes};
}
const api={today,days,recent,withinMonths,series,assess};
if(root)root.efEvidence=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?null:window);
