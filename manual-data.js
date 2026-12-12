/* Единая формула 0.14.0 — валидация ручных данных и финансовый калькулятор. */
(function(root){
'use strict';
function number(raw){
    const input=String(raw??'').trim();
    // Пробелы допускаются только между разрядами тысяч.
    if(!/^-?(?:(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d+)?|[.,]\d+)$/.test(input))return null;
    const s=input.replace(/[ \u00a0\u202f]/g,'').replace(',','.');
    const n=Number(s);return Number.isFinite(n)&&Math.abs(n)<=Number.MAX_SAFE_INTEGER?n:null;
}
function money(raw){
    const value=number(raw);
    return value!==null&&value>=0&&/^\d+(?:[.,]\d{1,2})?$/.test(String(raw).trim().replace(/[ \u00a0\u202f]/g,''))&&value<=Number.MAX_SAFE_INTEGER/100?value:null;
}
function validOGRN(raw){const s=String(raw??'');return /^[15]\d{12}$/.test(s)&&Number(s.slice(0,12))%11%10===Number(s[12]);}
function isoDate(raw){const s=String(raw??'').trim();const m=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s);const v=m?`${m[3]}-${m[2]}-${m[1]}`:s;if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return '';const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v?v:'';}
function metricStatus(id,v){if(!Number.isFinite(v))return 'pending';return id==='autonomy'?(v>=.5?'ok':v>=.3?'warn':'bad'):id==='profit'?(v>=10?'ok':v>=0?'warn':'bad'):id==='wear'?(v<40?'ok':v<=60?'warn':'bad'):'pending';}
const specs={autonomy:[['equity','Капитал и резервы (1300)'],['assets','Активы (1600)']],profit:[['salesProfit','Прибыль / убыток от продаж (2200)'],['cost','Себестоимость продаж (2120)'],['commercial','Коммерческие расходы (2210)'],['management','Управленческие расходы (2220)']],wear:[['depreciation','Накопленная амортизация ОС'],['initial','Первоначальная стоимость ОС']]};
function calculate(id,raw){
    if(!Object.hasOwn(specs,id))return {error:'Неизвестный показатель'};
    const values=Object.fromEntries(specs[id].map(([key])=>[key,number(raw[key])]));
    if(Object.values(values).some(v=>v===null))return {error:'Заполните все исходные суммы. Если статья отсутствует, укажите 0 только по документам.'};
    let v;
    if(id==='autonomy'){if(values.assets<=0)return {error:'Активы должны быть больше нуля.'};v=values.equity/values.assets;}
    if(id==='profit'){const costs=values.cost+values.commercial+values.management;if([values.cost,values.commercial,values.management].some(n=>n<0)||costs<=0||!Number.isSafeInteger(Math.trunc(costs)))return {error:'Введите расходы положительными суммами или нулями; полная себестоимость должна быть больше нуля.'};v=values.salesProfit/costs*100;}
    if(id==='wear'){if(values.initial<=0||values.depreciation<0||values.depreciation>values.initial)return {error:'Стоимость ОС должна быть больше нуля, амортизация — от 0 до первоначальной стоимости.'};v=values.depreciation/values.initial*100;}
    if(!Number.isFinite(v))return {error:'Результат не определён.'};
    return {value:v,status:metricStatus(id,v),values};
}
function validateOwners(rows,capital){
    if(!Array.isArray(rows)||!rows.length)return {error:'Добавьте хотя бы одного участника.'};
    const clean=[];for(const x of rows){const share=number(x.share),nominal=money(x.nominal);if(!String(x.name??'').trim()||!['individual','legal','government','municipal','other'].includes(x.kind)||share===null||share<=0||share>100||nominal===null||nominal<0)return {error:'Для каждого участника укажите имя/наименование, тип, долю более 0 и не более 100% и неотрицательный номинал.'};if(x.inn&&!/^\d{10}(?:\d{2})?$/.test(x.inn))return {error:'ИНН участника (если указан) должен содержать 10 или 12 цифр.'};clean.push({name:x.name.trim(),kind:x.kind,share,nominal,inn:String(x.inn??'').trim()});}
    const sum=clean.reduce((s,x)=>s+x.share,0), nominalSum=clean.reduce((s,x)=>s+x.nominal,0);
    if(Math.abs(sum-100)>1e-6)return {error:'Сумма долей должна составлять 100%. Сейчас: '+sum.toFixed(6).replace(/0+$/,'').replace(/\.$/,'')+'%.'};
    if(capital!==null&&Math.abs(nominalSum-capital)>=.005)return {error:'Сумма номиналов не совпадает с указанным уставным капиталом.'};
    const basis=capital??nominalSum;
    if(!(basis>0))return {error:'При нулевом капитале требуется проверка специалистом. Сверьте основание распределения долей.'};
    for(const [index,row] of clean.entries()){
        const expected=basis*row.share/100;
        if(Math.abs(row.nominal-expected)>.005+Number.EPSILON*basis)
            return {error:'Участник '+(index+1)+' ('+row.name+'): при доле '+row.share+'% ожидается '+expected.toFixed(2)+' ₽. Сверьте номинал с документами.'};
    }
    return {rows:clean,sum,nominalSum};
}
const api={number,money,validOGRN,isoDate,metricStatus,specs,calculate,validateOwners};if(root)root.efManualData=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:null);
