/* UAT-005. Справочные данные не передаются в модуль оценки риска. */
(()=>{
'use strict';
const text=x=>typeof x==='string'?x.trim():'';
const values=x=>Array.isArray(x)?x.map(text).filter(Boolean):[];
const unknown='Не подтверждено';
function node(parent,tag,cls,label){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(label)n.textContent=label;
    parent.append(n);return n;
}
function line(parent,label,value){
    const p=node(parent,'p');node(p,'b','',label+' · ');
    p.append(document.createTextNode(value||unknown));return p;
}
function contactUrl(kind,raw){
    const v=text(raw);
    if(!v||/[\u0000-\u001f\u007f]/.test(v))return '';
    if(kind==='email')return /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(v)?'mailto:'+v:'';
    if(kind==='phone'){
        const phone=v.replace(/[\s()–-]/g,'');
        return /^\+?\d{7,15}$/.test(phone)?'tel:'+phone:'';
    }
    if(!['site','social'].includes(kind)||!/^(https?:\/\/|www\.)/i.test(v))return '';
    try{
        const u=new URL(/^www\./i.test(v)?'https://'+v:v);
        if(u.username||u.password||!u.hostname.includes('.')||u.protocol!=='https:'&&u.protocol!=='http:')return '';
        return u.href;
    }catch{return '';}
}
function select(inn,res,tax){
    const reg=res?.data?.inn===inn?res.data:null;
    const f=res?.finance;
    const bo=f?.inn===inn&&['ok','no_reports'].includes(f.status)&&f.ogrn&&(!reg||reg.ogrn===f.ogrn)?f:null;
    const last=bo?.reports?.[0], org=last?.organization||{};
    const profile=reg?.profile||{},search=reg?.searchProfile||{};
    const yearLabel=last?'ГИР БО, '+last.year+' г.':'ГИР БО';
    const registry=res?.mode==='search'?'Поиск ФНС':(res?.mode==='saved'?'Резервная выписка':'ЕГРЮЛ')+(reg?.statementDate?' от '+reg.statementDate:'');
    const address=text(reg?.address);
    const location=[text(profile.location),address].filter(Boolean).join(', ');
    const region=text(search.region)||text(location.split(',').find(v=>/^\s*(?:республика |респ\.|край |обл\. |область )| (?:область|обл\.|край|автономный округ)\s*$/i.test(v)))||(!reg?text(bo?.profile?.region):'');
    const city=text(location.split(',').find(v=>/^\s*(?:Г\.\s*|ГОРОД\s+)(?!О\.|ОКРУГ(?:\s|$))[А-ЯЁA-Z]/i.test(v)))||
        (!reg?text(bo?.profile?.city)||text(bo?.profile?.settlement):'');
    const short=text(profile.shortName)||text(search.shortName)||text(bo?.profile?.shortName);
    const full=text(reg?.name)||text(org.fullName)||text(tax?.record?.name)||text(bo?.name);
    const kpp=text(reg?.kpp)||text(search.kpp)||(!reg&&/^\d{4}[0-9A-Z]{2}\d{3}$/.test(org.kpp)?org.kpp:'');
    const ogrn=text(reg?.ogrn)||text(bo?.ogrn);
    const activity=text(reg?.mainOkved)||text(org.okved2)||text(bo?.profile?.okved2);
    const units=Array.isArray(profile.units)?profile.units.filter(x=>x&&['Филиал','Представительство','Подразделение'].includes(x.kind)):[];
    const contacts=[];
    for(const [key,label] of [['phone','Телефон'],['email','Электронная почта'],['site','Официальный сайт'],['social','Корпоративные соцсети']]){
        const entries=values(profile.contacts?.[key]).map(value=>({value,href:contactUrl(key,value)})).filter(x=>x.href);
        contacts.push({label,entries});
    }
    const source=[reg&&registry,reg&&reg.mode!=='search'&&search.region&&'Поиск ФНС',
        bo&&(!reg||!reg.mainOkved&&activity||!profile.shortName&&!search.shortName&&short)&&yearLabel,
        !reg&&!org.fullName&&tax?.record&&'Срез ФНС'].filter(Boolean).join(' · ');
    return {inn,full,short,ogrn,kpp,address,city,region,activity,units,contacts,registry,source,
        status:text(reg?.status)||text(profile.status),director:[text(reg?.director),text(reg?.directorRole)].filter(Boolean).join(' · '),
        date:text(reg?.registrationDate),actual:values(profile.actualAddresses),
        reportAddress:text(org.address),yearLabel,manual:!res,registrationKnown:!!reg?.statementDate,
        boActivity:!reg?.mainOkved&&activity};
}
function requisites(c){
    return [['Наименование',c.full],['Сокращённое наименование',c.short],['ИНН',c.inn],['ОГРН',c.ogrn],['КПП',c.kpp],
        ['Юридический адрес',c.address],['Дата регистрации',c.date],['Руководитель',c.director],['Источник',c.source]]
        .filter(([,v])=>v).map(([k,v])=>k+': '+v).join('\n');
}
function title(main,c){
    node(main,'h2','',c.short||c.full||'Наименование не установлено');
    if(!c.manual){
        if(c.short)node(main,'div','ef-full-name',c.full&&c.full!==c.short?c.full:'Полное наименование не подтверждено');
        else node(main,'div','ef-full-name','Сокращённое наименование не подтверждено');
    }
    const ids=node(main,'div','ef-hero-ids');
    const numbers=node(ids,'div','ef-id-list');
    for(const [label,v] of [['ИНН',c.inn],['ОГРН',c.ogrn],['КПП',c.kpp]]){
        if(v||!c.manual)node(numbers,'span','',label+' '+(v||'—'));
    }
    if(!c.manual&&c.ogrn)window.efGuide?.copy(ids,'Копировать реквизиты',requisites(c));
    node(main,'span','ef-hero-status',c.status?'Статус · '+c.status:'Статус автоматически не подтверждён');
    if(!c.status&&!c.manual){
        const verify=node(main,'button','ef-verify-status','Сверить статус');
        verify.type='button';
        verify.onclick=()=>{
            const field=checkPanel.querySelector('[data-manual-form="identity"] [data-field="status"]');
            if(!field)return;
            for(let el=field.parentElement;el&&el!==checkPanel;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
            field.focus();field.scrollIntoView({block:'center'});
        };
    }
}
function additional(p,c){
    const box=node(p,'details','ef-contacts');
    node(box,'summary','','Адреса, подразделения и контакты');
    if(!c.registrationKnown)node(box,'p','','Без выписки ЕГРЮЛ адреса и контакты нужно сверить отдельно.');
    const a=node(box,'div','ef-actual');
    for(const address of c.actual)line(a,'Фактический адрес · '+c.registry,address);
    if(!c.actual.length)node(a,'p','ef-actual-empty','Фактический адрес не подтверждён. Его можно указать в ручных реквизитах.');
    if(c.reportAddress)line(box,'Адрес в отчётности · '+c.yearLabel,c.reportAddress);
    node(box,'h4','','Контакты в данных ЕГРЮЛ');
    for(const {label,entries} of c.contacts){
        if(!entries.length){line(box,label,'Нет подтверждённых данных');continue;}
        for(const entry of entries){
            const row=node(box,'div','ef-contact');
            node(row,'b','',label+' · ');
            const link=node(row,'a','',entry.value);link.href=entry.href;
            if(/^https?:/.test(entry.href)){link.target='_blank';link.rel='noopener noreferrer';}
            node(row,'small','','Источник · '+c.registry);
        }
    }
    const block=node(box,'details','ef-units');
    node(block,'summary','','Филиалы и представительства'+(c.units.length?' · найдено '+c.units.length:''));
    node(block,'p','',c.units.length?'Источник · '+c.registry+'. Показаны распознанные записи. Сверьте полный перечень и КПП с выпиской.':'Подразделения по доступным данным не подтверждены. Сверьте полную выписку ФНС.');
    if(c.units.length){
        const list=node(block,'ol');
        for(const unit of c.units){
            const item=node(list,'li');
            node(item,'b','',unit.kind+(text(unit.name)?' · '+unit.name:''));
            if(text(unit.country))node(item,'div','','Страна · '+unit.country);
            node(item,'div','',text(unit.address)||'Точный адрес не подтверждён');
            node(item,'small','',[text(unit.kpp)&&'КПП '+unit.kpp,Number.isInteger(unit.row)&&'ЕГРЮЛ · строка '+unit.row].filter(Boolean).join(' · '));
        }
    }
    node(box,'p','','У филиала ИНН головной организации. Дочернюю компанию проверяйте отдельно по её ИНН. Для филиала сверьте КПП и полномочия подписанта.');
    const ref=node(box,'a','','Открыть ЕГРЮЛ ФНС ↗');ref.href='https://egrul.nalog.ru/';ref.target='_blank';ref.rel='noopener noreferrer';
}
// Сведения в этой секции принадлежат только открытой проверке.
function lookup(hero,p,c){
    const box=node(p,'details','ef-lookup');
    const heading=node(box,'summary','','Дополнительный поиск в Яндексе');
    node(box,'p','','Откроется новая вкладка. Сверьте ИНН на сайте организации. Отзывы и публикации не влияют на оценку.');
    const links=node(box,'div','ef-search-links');
    const searches=[
        ['Сайт и контакты','официальный сайт контакты'],
        ['Телефоны и почта','телефон электронная почта'],
        ['Фактический адрес','фактический адрес офис'],
        ['Яндекс Карты','',true],
        ['Корпоративные соцсети','официальные социальные сети'],
        ['Отзывы и публикации','отзывы публикации новости']
    ].map(([label,topic,map])=>{
        const link=node(links,'a','',label+' ↗');
        link.target='_blank';link.rel='noopener noreferrer';
        return {link,topic,map};
    });
    function update(record){
        const name=c.short||c.full||text(record?.name);
        const place=c.city||text(record?.address).split(',').map(text).find(x=>/^(г\. *|город +)/i.test(x));
        const city=place?.replace(/^(г\. *|город +)/i,'').trim().match(/^[а-яёa-z-]+(?: [а-яёa-z-]+)*$/i)?.[0];
        for(const {link,topic,map} of searches){
            const url=new URL(map?'https://yandex.ru/maps/':'https://yandex.ru/search/');
            const query=[name,city,c.inn,topic].filter(Boolean).join(' ');
            url.searchParams.set('text',query);
            link.href=url.href;
            link.title=query;
        }
    }
    update();
    const records=[];
    hero.efLookup={update,report:()=>records.length?['\nКОНТАКТЫ · ПОДТВЕРЖДЕНЫ СОТРУДНИКОМ · ИНН '+c.inn,
        ...records.map(r=>r.label+' · '+r.value+'\nИсточник · '+r.source+' · '+r.date)].join('\n'):''};
    const list=node(box,'div','ef-contact-list');
    const editor=node(box,'details','ef-add-contact');
    node(editor,'summary','','Добавить подтверждённый контакт');
    node(editor,'p','','Укажите публичные сведения из первоисточника. Для филиала добавьте его название и КПП в описание документа. Дочернее юрлицо проверяйте отдельно.');
    const types={
        site:['Официальный сайт','https://example.org'],
        phone:['Телефон','+7 (495) 000-00-00'],
        email:['Электронная почта','office@example.org'],
        address:['Фактический адрес','Город, улица, дом, офис'],
        social:['Корпоративная соцсеть','https://vk.com/example']
    };
    const type=node(node(editor,'label','','Вид контакта'),'select');
    for(const [id,[label]] of Object.entries(types))node(type,'option','',label).value=id;
    const value=node(node(editor,'label','','Контакт'),'input');
    const source=node(node(editor,'label','','Источник'),'input');
    value.maxLength=source.maxLength=500;
    source.placeholder='https://example.org/contacts или документ и дата';
    const confirm=node(editor,'label','ef-confirm-contact');
    const checked=node(confirm,'input');checked.type='checkbox';
    confirm.append('Сверил контакт с источником и ИНН '+c.inn);
    const submit=node(editor,'button','','Добавить в проверку');submit.type='button';
    const message=node(box,'p','ef-contact-message');message.setAttribute('role','status');
    function reset(){
        checked.checked=false;
        message.textContent='';
    }
    type.onchange=()=>{reset();value.value='';value.placeholder=types[type.value][1];};
    type.onchange();
    value.oninput=source.oninput=reset;
    function anchor(parent,caption,url){
        if(!url)return node(parent,'span','',caption);
        const a=node(parent,'a','',caption);a.href=url;
        if(/^https?:/.test(url)){a.target='_blank';a.rel='noopener noreferrer';}
    }
    function render(){
        list.replaceChildren();
        heading.textContent='Дополнительный поиск в Яндексе'+(records.length?' · добавлено '+records.length:'');
        for(const r of records){
            const item=node(list,'div','ef-confirmed');
            node(item,'b','',r.label+' · ');anchor(item,r.value,r.href);
            const ref=node(item,'div','','Источник · ');anchor(ref,r.source,r.ref);
            const remove=node(item,'button','','Убрать');
            remove.type='button';remove.setAttribute('aria-label','Убрать из проверки — '+r.value);
            remove.onclick=()=>{records.splice(records.indexOf(r),1);render();message.textContent='Контакт убран из текущей проверки.';};
            node(item,'small','','Подтверждено сотрудником · '+r.date);
        }
        if(records.length)node(list,'p','','Для сохранения в истории нажмите «Сохранить проверку». В TXT и PDF контакты попадут автоматически.');
    }
    submit.onclick=()=>{
        const v=text(value.value),src=text(source.value),kind=type.value;
        const href=contactUrl(kind,v),ref=contactUrl('site',src);
        if(!v||kind!=='address'&&!href){message.textContent='Проверьте формат. Пример — '+value.placeholder;value.focus();return;}
        if(!src||!ref&&(/^(?:[a-z][\w+.-]*:|www\.|\/\/)/i.test(src)||!/\s/.test(src))){
            message.textContent='Укажите ссылку с https:// или название и реквизиты документа.';source.focus();return;
        }
        if(!checked.checked){message.textContent='Подтвердите сверку контакта и ИНН.';checked.focus();return;}
        if(records.some(r=>r.kind===kind&&(r.href||r.value)===(href||v)&&r.source===src)){
            message.textContent='Этот контакт с таким источником уже добавлен.';return;
        }
        records.push({kind,label:types[kind][0],value:v,source:src,href,ref,date:new Date().toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow'})});
        value.value='';source.value='';reset();render();editor.open=false;
        message.textContent='Контакт добавлен в текущую проверку.';
        editor.querySelector('summary').focus({preventScroll:true});
    };
}
function info(hero,c,time){
    const p=node(hero,'div','ef-hero-info');
    if(!c.manual){
        const place=[c.region||'Регион не подтверждён',c.city||'Город не подтверждён'];
        if(place.length===2&&place[0].toLowerCase()===place[1].toLowerCase())place.pop();
        line(p,'Регион и город',place.join(', '));
        line(p,'Юридический адрес',c.address);
        line(p,'Регистрация',c.date);line(p,'Руководитель',c.director);
        line(p,'Основной вид деятельности',c.activity+(c.boActivity?' ('+c.yearLabel+')':''));
        if(c.source)node(p,'small','ef-card-source',c.source);
        additional(p,c);
    }
    lookup(hero,p,c);
    if(time)line(p,'Время поиска',time);
}
function syncManual(hero,record,conflicts){
    hero.efLookup?.update(record.at&&!conflicts.length?record:null);
    const p=hero.querySelector('.ef-actual');if(!p)return;
    const manualStatus={active:'Действующая',liquidation:'В процессе ликвидации',terminated:'Прекратила деятельность',other:'Иной статус'};
    const status=record.at&&manualStatus[record.status]&&!conflicts.length;
    const previous=hero.querySelector('.ef-status-hand');
    if(status){
        const line=previous||node(hero.querySelector('.ef-hero-main'),'div','ef-status-hand');
        line.textContent='Статус по данным сотрудника · '+manualStatus[record.status]+' · '+record.source+' от '+record.date;
    }else previous?.remove();
    const shown=record.at&&record.actualAddress&&record.source&&record.date&&!conflicts.length;
    const empty=p.querySelector('.ef-actual-empty');if(empty)empty.hidden=!!shown;
    const old=p.querySelector('.ef-actual-hand');
    if(!shown){old?.remove();return;}
    const message='Фактический адрес · '+record.actualAddress+' · Введено сотрудником · '+record.source+' от '+record.date;
    const line=old||node(p,'p','ef-actual-hand');
    if(line.textContent!==message)line.textContent=message;
}
window.efProfile={select,title,info,syncManual};
})();
