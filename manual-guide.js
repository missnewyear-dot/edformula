/* EDF-003. Справочник полей по двум чек-листам и интервью. Не задаёт оценки. */
(()=>{
'use strict';
const sources={
 reg:['ЕГРЮЛ ФНС','https://egrul.nalog.ru/','Введите ИНН стороны договора, сверьте название и скачайте полную выписку.'],
 tax:['ФНС · Прозрачный бизнес','https://pb.nalog.ru/','Найдите организацию по ИНН, откройте карточку и проверьте дату публикации.'],
 bo:['ГИР БО ФНС','https://bo.nalog.gov.ru/','Найдите компанию по ИНН, сверьте ОГРН, выберите год и последнюю корректировку отчётности.'],
 workers:['ФНС · среднесписочная численность','https://www.nalog.gov.ru/opendata/7707329152-sshr2019/','Сверьте ИНН и год выгрузки с годовым расчётом по страховым взносам (РСВ) у контрагента.'],
 kad:['Картотека арбитражных дел','https://kad.arbitr.ru/','В поле «Участник дела» вставьте ИНН. Проверьте период, роль и карточки дел.'],
 fed:['Федресурс','https://fedresurs.ru/','Найдите компанию по ИНН. Откройте публикации о банкротстве и намерениях кредиторов.'],
 bail:['Банк данных ФССП','https://fssp.gov.ru/iss/ip/','Выберите юридическое лицо. Ищите по региону и названию либо ИНН, если доступен. Сверьте адрес.'],
 bank:['ФНС · БАНКИНФОРМ','https://service.nalog.ru/bi.do','Выберите запрос о приостановлении операций. Укажите ИНН и БИК по форме, проверьте охват запроса.'],
 contract:['Проект договора',null,'Откройте согласуемую редакцию договора и приложения. Проверьте наименование стороны, ИНН и КПП.'],
 opinion:['Заключение юриста',null,'Запросите у ответственного юриста письменный вывод именно по этой компании и сделке.'],
 os:['Расшифровка основных средств',null,'Запросите у бухгалтерии контрагента расшифровку основных средств за выбранный год. Сверьте дату и состав объектов.'],
 private:['Документы контрагента',null,'Запросите документ у контрагента. Сверьте ИНН, дату, подпись и применимость к этой сделке.']
};
// Источник, место поиска, пример и назначение. Примеры никогда не записываются в поля.
const fields={
 inn:['contract reg','В разделе «Реквизиты сторон» возьмите ИНН. Для филиала нужен ИНН головной организации, для дочерней компании — её собственный.','7707083893 · 10 цифр для юрлица, 12 для ИП','Выбрать фактическую сторону договора.'],
 name:['reg','Найдите «Наименование» → полное наименование на русском языке.','Общество с ограниченной ответственностью «Пример»','Исключить одноимённые организации.'],
 ogrn:['reg','В «Сведениях о регистрации» скопируйте ОГРН (13 цифр).','1027700132195','Сопоставить выписку с договором и отчётностью.'],
 kpp:['reg contract','Сверьте КПП в разделе налогового учёта с реквизитами договора. У филиала КПП может отличаться. Уточните расхождение.','770101001 · 9 знаков','Уточнить подразделение, не меняя ИНН организации.'],
 registrationDate:['reg','В разделе регистрации найдите дату регистрации, включая запись до 1 июля 2002 года. Не используйте дату выдачи выписки.','20.06.1991','Определить возраст организации.'],
 address:['reg','Скопируйте адрес из раздела «Место нахождения и адрес». Проверьте отметку о недостоверности.','г. Тула, ул. Примерная, д. 2','Сверить юридический адрес и сведения о достоверности.'],
 actualAddress:['private contract','По письму контрагента и договору аренды установите, где действительно работает компания.','г. Тула, ул. Примерная, д. 2, офис 3','Уточнить фактическое присутствие.'],
 mainOkved:['reg','Найдите основной вид деятельности, скопируйте код ОКВЭД и описание. Проверьте также дополнительные виды.','62.01 · разработка программного обеспечения','Сопоставить деятельность с работами по договору.'],
 director:['reg','В разделе о лице, действующем без доверенности, проверьте имя и наличие ликвидатора.','Иванов Иван Иванович','Сопоставить руководителя с подписантом без паспортных данных.'],
 directorRole:['reg','У того же лица найдите строку «Должность».','Генеральный директор','Проверить основание подписи и ограничения.'],
 capitalRub:['reg','В разделе об уставном капитале возьмите размер в рублях.','100000 ₽','Сверить сумму с номиналами долей.'],
 status:['reg','Проверьте записи о состоянии, ликвидации и прекращении. При неясности оставьте «Не установлено».','В процессе ликвидации — если это указано в записи','Не принять наличие регистрационных реквизитов за действующий статус.'],
 ownerName:['reg','В разделе участников найдите полное наименование или ФИО прямого участника. Для каждого добавьте отдельную строку.','ООО «Пример»','Установить прямых владельцев.'],
 ownerKind:['reg','Определите тип по подзаголовку записи участника.','Юридическое лицо','Выявить необходимость проверки цепочки владения.'],
 ownerInn:['reg','В записи участника найдите его собственный ИНН. Если он не указан, оставьте поле пустым.','7716586011 · 10 или 12 цифр','Отличить владельца от проверяемой организации.'],
 share:['reg','Найдите размер доли в процентах. Для дроби 1/4 введите 25. Сумма всех долей должна быть 100%.','25 %','Проверить полноту состава участников.'],
 nominal:['reg','В записи участника возьмите номинальную стоимость в рублях.','25000 ₽','Сверить итог с уставным капиталом.'],
 subject:['contract','Откройте «Предмет договора» и спецификацию. Укажите работу, товар или услугу и объём.','Поставка 50 комплектов мебели','Определить необходимые ресурсы и разрешения.'],
 amount:['contract','Найдите итоговую цену в разделе «Цена и расчёты». Укажите положительную сумму в рублях без знака валюты.','1250000,50 ₽','Сопоставить масштаб обязательств с ресурсами и полномочиями.'],
 term:['contract','Проверьте сроки исполнения и график в приложениях. Укажите срок выполнения работ или поставки.','До 31.03.2027','Оценить возможность исполнения вовремя.'],
 signer:['contract reg','В преамбуле и блоке подписей найдите основание полномочий. Для филиала проверьте доверенность и право на эту сделку.','Представитель по доверенности','Определить обязательность заверенной доверенности.'],
 revenue:['bo','Отчёт о финансовых результатах (Ф-2), строка 2110 за отчётный год.','93266000 ₽','Определить объём продаж.'],
 previousRevenue:['bo','В той же форме найдите сравнительную колонку строки 2110 за предыдущий год. Сверьте корректировки.','122840000 ₽','Сравнить выручку сопоставимых периодов.'],
 netProfit:['bo','Ф-2, строка 2400. Убыток вводите со знаком минус. Строка 2200 относится к продажам.','−125000 ₽ (введите -125000)','Сохранить итоговый финансовый результат.'],
 staff:['workers','В годовом РСВ найдите среднесписочную численность на титульном листе. Вакансии не включайте.','38 человек','Сопоставить фактический штат с объёмом работ.'],
 equity:['bo','Баланс, строка 1300, капитал и резервы на конец года. Сохраните знак.','66211000 ₽','Числитель коэффициента финансовой независимости.'],
 assets:['bo','Баланс, строка 1600, итог активов за тот же год. Знаменатель должен быть положительным.','76091000 ₽','Определить долю собственных средств в активах.'],
 salesProfit:['bo','Полная Ф-2, строка 2200. Убыток вводите с минусом.','10473000 ₽','Прибыль от продаж для расчёта рентабельности.'],
 cost:['bo','Ф-2, строка 2120. Возьмите величину расхода без минуса.','58375000 ₽','Учесть себестоимость продаж.'],
 commercial:['bo','Ф-2, строка 2210. Введите расход без минуса. Пропуск требует расшифровки.','150000 ₽','Учесть коммерческие расходы в полной себестоимости.'],
 management:['bo','Ф-2, строка 2220. Введите расход без минуса.','24418000 ₽','Учесть управленческие расходы в полной себестоимости.'],
 depreciation:['os bo','В пояснениях к балансу возьмите накопленную амортизацию на конец года по тем же объектам, без минуса.','350000 ₽','Определить уже начисленный износ.'],
 initial:['os bo','Найдите первоначальную стоимость тех же объектов до амортизации. Строка 1150 сама по себе её не заменяет.','1000000 ₽','Основа расчёта износа, должна быть больше нуля.'],
 caseId:['kad','В карточке иска к организации как ответчику скопируйте номер. Добавляйте дела подряд от раннего к позднему.','А40-12345/2025','Исключить повторный учёт дела.'],
 caseDate:['kad','В хронологии найдите дату поступления иска. Дату решения не используйте.','12.03.2025','Показать интервалы между исками для оценки специалистом.'],
 caseAmount:['kad','Уточните сумму требований по иску в карточке и судебных актах. При неизвестной сумме оставьте пустым.','1500000 ₽','Проверить порог 1 млн ₽ по каждому иску.'],
 opinion:['opinion kad','Укажите дату, номер, роль компании и решение специалиста по обстоятельствам или серии исков.','Заключение № 7 от 09.12.2026, роль истца проверена','Зафиксировать основание экспертного вывода.'],
 reason:['bank','В решении или уведомлении банка найдите основание ограничения.','Приостановление по решению инспекции','Установить причину, при неясности передать юристу.'],
 bankAmount:['bank','Сверьте решения, исключите дубликаты и укажите общую подтверждённую сумму в рублях.','85000 ₽','Оценить объём ограничений.'],
 authority:['bank','Найдите орган, вынесший решение, в ответе сервиса.','ИФНС № 1','Уточнить источник ограничения.'],
 decision:['bank','Перечислите номера, даты всех решений и источник.','БАНКИНФОРМ, № 12 от 07.12.2026','Обеспечить повторную проверку.'],
 approval:['opinion bank','Сверьте охват всех действующих решений и укажите реквизиты заключения.','Заключение № 8 от 10.12.2026','Обосновать исключение по текущим налоговым платежам.'],
 approved:['opinion bank','Отметьте только при прямом подтверждении юриста по всем ограничениям.','Флажок снят, если подтверждения нет','Исключить необоснованное снятие стоп-фактора.'],
 replacement:['opinion','Укажите заменяемый документ, допустимую замену, дату, номер и обоснование юриста.','Заключение № 5 от 10.12.2026, допустимость замены подтверждена','Обосновать замену. Для доверенности представителя замена недоступна.']
};
const criteria={
 identity:['reg contract','Сверьте название, ИНН, КПП, ОГРН и регистрацию с договором. Уточните, чьё подразделение подписывает договор.','ИНН и ОГРН совпали, КПП филиала уточняется','Идентифицировать сторону договора.'],
 status:fields.status,
 age:['reg','Сопоставьте дату регистрации и дату выписки. Если прошло менее трёх лет, уточните опыт.','Два года, запросили перечень выполненных работ','Оценить длительность деятельности.'],
 address:['reg private','Проверьте отметку о недостоверности, сравните адрес с письмом контрагента и арендой.','Адрес офиса подтверждён договором аренды','Уточнить реальность деятельности.'],
 activity:['reg contract','Сравните коды ОКВЭД с предметом договора, проверьте лицензии и допуски для этих работ.','Код 62.01 соответствует разработке ПО','Проверить соответствие работ и разрешений.'],
 director:['reg contract','Сравните подписанта с выпиской, уставом, решением о назначении и сроком доверенности. Для филиала проверьте право сделки.','Представитель, заверенная копия приложена, срок проверен','Выявить ограничения полномочий.'],
 owners:['reg','Сверьте доли и номиналы. Проверьте каждое юрлицо по его ИНН до конечного владельца.','Доли 60 и 40 %, цепочка владения уточняется','Проверить контроль над компанией.'],
 capital:['reg private','Сверьте капитал с номиналами, запросите документы о внесении и составе.','100000 ₽, внесение подтверждено выпиской банка','Сопоставить капитал и обязательства.'],
 autonomy:['bo','Сверьте баланс, разделы капитала и активов, строки 1300 и 1600 за один год.','За 2025 год обе строки сверены с балансом','Оценить финансовую независимость.'],
 profit:['bo','Сверьте полную Ф-2, строки 2200, 2120, 2210 и 2220. Запросите расшифровку пропусков.','Все расходы за 2025 год подтверждены','Проверить рентабельность деятельности.'],
 wear:['os bo','Сопоставьте накопленную амортизацию и первоначальную стоимость основных средств.','Оборудование на конец 2025 года, износ 35 %','Оценить состояние оборудования.'],
 revenue:['bo','Сравните баланс и Ф-2 за три периода, выручку 2110, результаты 2200 и 2400. При снижении запросите причину у руководителя.','Выручка снизилась, запрошено объяснение','Выявить изменение объёма деятельности.'],
 staff:['workers private','Сопоставьте годовой РСВ, занятые должности, квалификацию и субподрядчиков с договором.','38 человек, квалификация монтажников уточняется','Оценить доступность специалистов.'],
 assets:['bo private','Баланс за последний год, строки 1150 (основные средства), 1240 (финансовые вложения), 1250 (деньги). Запросите состав, износ, долги и резервы.','1150 — 800 тыс. ₽, 1240 — 20 тыс. ₽, 1250 — 90 тыс. ₽, оборудование сверено','Оценить ресурсы под договор.'],
 tax:['tax private','Сверьте пять разделов, дату среза и актуальную справку об исполнении обязанности. Уточните погашение.','Запись за ноябрь есть, справка запрошена','Отличить прошлый долг от текущего.']
};
const taxExamples=['2025 г., уплачено 150000 ₽','На дату справки долг 12000 ₽','2025 г., доходы 900000 ₽','2025 г., расходы 740000 ₽','За 2025 год записей в проверенном разделе нет'];
const legalSpecs=[
 ['kad','Сравните роль, суммы и исходы. Для серии изучите более четырёх последовательных исков к ответчику от 1 млн ₽ каждый с интервалами около 2–4 недель. Вывод подтверждает специалист.','За 2025 год одно дело, компания истец, передано юристу','Различать роль и обстоятельства спора.'],
 ['fed kad','Проверьте также в КАД раздел «Банкротные» и роль должника. Отделите намерение кредитора от действующей процедуры.','Федресурс, публикация от 09.12.2026, намерение кредитора, стадию уточняем','Установить стадию банкротства и предвестники.'],
 ['bail','Проверьте номер производства, предмет, сумму и отметку о завершении.','По названию и региону на дату поиска действующих производств не найдено','Отделить действующие производства от завершённых.'],
 ['bank','Проверьте действующие решения, причину, сумму и орган. Исключение возможно только по подтверждению юриста.','По проверенному БИК на дату поиска решений не найдено','Выявить ограничения операций.']
];
// Порядок условных документов различается. Выбор делается по названию документа.
const docs=[
 ['Актуальная выписка','reg','Сравните заверенную копию с выпиской по ИНН, сверьте дату и записи.','Копия от 10.12.2026 сверена','Подтвердить актуальные реквизиты.'],
 ['Устав','private','Найдите действующую редакцию, раздел об исполнительном органе и лимитах сделки.','Редакция № 3, пункт 8.2, лимит проверен','Уточнить ограничения директора.'],
 ['Свидетельство','private reg','Сверьте ОГРН и дату регистрации. Иной документ передайте юристу.','ОГРН совпадает с выпиской','Подтвердить регистрацию.'],
 ['Решение /','private reg','Проверьте дату, избранное лицо, начало и срок полномочий.','Протокол № 4, полномочия до 2028 года','Подтвердить назначение.'],
 ['Приказ','private reg','Сверьте дату вступления в должность и руководителя с протоколом.','Приказ № 9, дата совпадает','Подтвердить вступление в должность.'],
 ['Полномочия','contract reg','Сопоставьте подпись с уставом или доверенностью, проверьте вид сделки, лимит и срок.','Пункт 7 устава, цена в пределах лимита','Убедиться в праве подписи.'],
 ['Заверенная доверенность','contract private','Сверьте представителя, срок и право на эту сделку. Приложите заверенную копию, в том числе для представителя заказчика или филиала.','Доверенность № 12, право проверено, копия приложена','Подтвердить представительство.'],
 ['Лицензии','private reg','Проверьте держателя, номер, статус, виды работ и срок у выдавшего органа. Сверьте сведения о лицензиях в выписке.','№ 12, вид работ совпадает, срок проверен','Проверить разрешение на работы.'],
 ['Допуски','private contract','Сверьте выписку из реестра саморегулируемой организации (СРО), членство и предел ответственности с предметом и ценой.','Выписка № 11, лимит достаточен','Уточнить допуск к работам.'],
 ['Подтверждение внесения','private reg','Сопоставьте размер и вид вклада с платёжными документами или актами передачи.','Деньги 100000 ₽, платёж подтверждён','Установить фактическое внесение капитала.'],
 ['Сведения о бенефициарах','private reg','Сопоставьте схему владения с участниками из выписок по каждой организации.','Проверены два звена, запрошено третье','Установить конечный контроль.'],
 ['Актуальная справка','private tax','Проверьте ИНН, дату и вывод об исполнении обязанности по налогам.','Справка от 09.12.2026, обязанность исполнена','Уточнить текущее состояние расчётов.'],
 ['Полный баланс','bo private','Проверьте баланс, Ф-2 и расшифровки за последний и два предшествующих года.','2023–2025 годы, все формы получены','Проверить полноту периодов.'],
 ['Расшифровка ОС','os bo','Сверьте состав основных средств и нематериальных активов, первоначальную стоимость и амортизацию.','ОС и НМА, пояснения за 2025 год','Проверить состав и износ активов.'],
 ['Дебиторы','private bo','Запросите расшифровку задолженности, включая бюджет, сроки, резервы и целевое финансирование.','Кредиторы 400 тыс. ₽, в том числе поставщики 350 тыс. ₽','Уточнить причины и сроки обязательств.'],
 ['Годовой РСВ','private workers','Сверьте титульный лист годового РСВ с фактически занятыми должностями.','РСВ за 2025 г., 38 человек','Отделить сотрудников от вакансий.'],
 ['Подтверждение наличия','private contract','Сверьте перечни техники, договоры аренды и акты аналогичных работ со спецификацией.','Подтверждены две установки и опыт поставки','Проверить исполнимость договора.'],
 ['Документы о привлечении','private contract','Проверьте раздел о субподряде и объём переданных работ.','Монтаж выполняет субподрядчик, договор запрошен','Проверить привлечённые ресурсы.'],
 ['Подтверждение фактического','private reg','Сопоставьте аренду или право собственности с адресом работы и выпиской.','Аренда офиса до 2027 г., адрес совпал','Подтвердить место деятельности.'],
 ['Проверка всех',...criteria.owners],['Пояснение причин',...criteria.revenue],
 ['Расшифровка укрупнённых','private bo','Запросите детализацию укрупнённых статей и разбивку расходов полной Ф-2.','Получена разбивка расходов по строкам 2120, 2210 и 2220','Избежать подстановки нулей.'],
 ['Запрос отсутствующей','private bo','Уточните год, запросите годовой баланс, Ф-2 и подтверждение сдачи.','За 2025 год запрошены обе формы','Отделить отсутствие публикации от несдачи.'],
 ['Подтверждение численности',...criteria.staff],['Пояснения и подтверждение',...criteria.tax]
];
const get=(p,s)=>p.querySelector(s),all=(p,s)=>Array.from(p.querySelectorAll(s));
function el(p,tag,cls,text){
 const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;p.append(n);return n;
}
function btn(p,title,fn,cls=''){
 const b=el(p,'button',cls,title);b.type='button';b.addEventListener('click',fn);return b;
}
function copy(p,title,value){
 const b=btn(p,title,async()=>{
  try{
   await navigator.clipboard.writeText(value);
   b.textContent='Скопировано';setTimeout(()=>b.textContent=title,1800);
  }catch{
   const t=get(p,'.eg-copy-value')||el(p,'textarea','eg-copy-value');
   t.readOnly=true;t.value=value;t.setAttribute('aria-label','Выделено для копирования');t.focus();t.select();
   b.textContent='Выделено · скопируйте';
  }
 },'eg-copy');
 return b;
}
const dialog=el(document.body,'dialog','eg-help');
dialog.addEventListener('click',event=>{if(event.target===dialog){
 const rect=dialog.getBoundingClientRect();
 if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
}});
dialog.setAttribute('aria-labelledby','eg-caption');
function show(inn,title,[codes,step,example,why],extra){
 dialog.replaceChildren();
 const h=el(dialog,'h3','',title);h.id='eg-caption';
 el(dialog,'p','eg-purpose',why);
 const links=el(dialog,'div','eg-links');
 const [primary,...others]=codes.split(' ');
 for(const code of [primary,...others]){
  const [name,url]=sources[code];
  if(url){const a=el(links,'a','',name+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';}
  else el(links,'strong','',name);
 }
 if(inn)copy(links,'Копировать ИНН',inn);
 const steps=el(dialog,'ol');
 for(const s of [sources[primary][2],step,extra])if(s)el(steps,'li','',s);
 const ex=el(dialog,'div','eg-example');
 el(ex,'strong','','Пример');el(ex,'div','',example);
 if(!sources[primary][1]){
  const target=primary==='opinion'?'заключение юриста':primary==='contract'?'проект договора с приложениями':primary==='os'?'расшифровку основных средств':title;
  const request=el(dialog,'div','eg-request');
  el(request,'small','','Документ не опубликован в приложении. Запросите его у ответственного лица.');
  const what=primary==='private'?(step.match(/^Документ «(.+?)»\./)?.[1]||(title.includes('адрес')?'подтверждение фактического адреса':title)):target;
  copy(request,'Скопировать запрос','Прошу предоставить '+what+' для проверки '+(inn?'организации с ИНН '+inn:'стороны договора')+'.');
 }
 btn(dialog,'Закрыть',()=>dialog.close(),'ef-primary').autofocus=true;
 dialog.showModal();
}
function explain(f,title,spec,inn,extra=''){
 if(!f||!spec||f.dataset.guide)return;
 f.dataset.guide=title;
 if(!f.labels?.length&&!f.hasAttribute('aria-label'))f.setAttribute('aria-label',title);
 const wrap=document.createElement('div');wrap.className='eg-field';wrap.dataset.reportSkip='1';
 const label=f.closest('label')||f.labels?.[0]||(f.previousElementSibling?.tagName==='LABEL'?f.previousElementSibling:null);
 const anchor=label||f;
 anchor.before(wrap);
 const help=btn(wrap,'?',()=>show(inn,title,spec,extra),'eg-question');
 help.setAttribute('aria-label','Как заполнить · '+title);help.title='Как заполнить';
 if(!label)el(wrap,'span','eg-label',title);
 wrap.append(anchor);if(anchor!==f&&!anchor.contains(f))wrap.append(f);
}
function mark(f,value,from){
 if(value==null||value===''||!f)return;
 f.value=String(value);
 const w=f.closest('.eg-field');
 if(!w)return;
 const badge=el(w,'small','eg-auto','Из источника · '+from);f.dataset.origin=from;
 const clear=()=>{badge.remove();delete f.dataset.origin};
 f.addEventListener('input',clear,{once:true});f.addEventListener('change',clear,{once:true});
}
function detail(base,kind){
 const [codes,place,example,why]=base;
 if(kind==='source')return [codes,place,sources[codes.split(' ')[0]][0]+' · '+({reg:'выписка от 09.12.2026',bo:'баланс и Ф-2 за 2025 г.',os:'ведомость за 2025 г.',tax:'карточка и справка от 09.12.2026',workers:'РСВ за 2025 г.'}[codes.split(' ')[0]]||'документ № 7 от 09.12.2026'),'Назовите фактически использованный документ, чтобы коллега мог повторить сверку.'];
 if(kind==='date')return [codes,'Возьмите дату сведений из документа или фактическую дату обращения к реестру. '+place,'10.12.2026 · выберите в календаре','Проверить актуальность. Не переносите сегодняшнюю дату на старый документ.'];
 if(kind==='year')return [codes,'Выберите завершённый отчётный год в заголовке формы. Для всех исходных сумм используйте один период.','2025 · четыре цифры','Сравнивать показатели одного года.'];
 return [codes,place,example,why];
}
const moneyHint='Вводите рубли без знака ₽. Суммы в тысячах умножьте на 1000. Ноль введите только при подтверждении документом.';
const states={done:'Сведения получены',manual:'Требуется ручная проверка',none:'Проверено, сведения отсутствуют',unavailable:'Источник недоступен',pending:'Не проверено',na:'Неприменимо'};
function go(f){
 if(!f)return;
 for(let p=f.parentElement;p&&p!==checkPanel;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
 f.focus({preventScroll:true});f.scrollIntoView({block:'center'});
}
const controls=p=>all(p,'input:not([readonly]),select,textarea:not([readonly])');
const save=p=>all(p,'button').find(b=>b.textContent.startsWith('Зафиксировать'));
const blank=f=>!f.value.trim()||['pending','unknown'].includes(f.value);
const missing=(p,skip=[])=>controls(p).find(f=>!skip.includes(f)&&!f.disabled&&!f.closest('[hidden]')&&blank(f));
function create(ctx){
 const {inn,res,tax,manual,items,legal,dirtyForms,contract,contractReady,docList}=ctx;
 const company=res?.data,finance=res?.finance,staff=res?.staff,latest=finance?.status==='ok'?finance.reports[0]:null;
 const year=latest?.year;
 const form=id=>get(checkPanel,'[data-manual-form="'+id+'"]');
 const reg=form('identity'),owners=form('owners'),fin=form('finance');
 const help=(f,title,spec,extra)=>explain(f,title,spec,inn,extra);
 const label=f=>f.getAttribute('aria-label')||f.labels?.[0]?.textContent.trim();
 const auto=(f,v,source)=>mark(f,v,source);
 const docDate=window.efManualData.isoDate(company?.statementDate);
 const regSource=company?.mode==='search'?'Поиск ФНС':'ЕГРЮЛ';
 const dated=(p,spec)=>{
  const [source,date]=controls(p).slice(-2);
  help(source,label(source),detail(spec,'source'));help(date,label(date),detail(spec,'date'));
  return [source,date];
 };
 for(const f of controls(reg)){
  const key=f.dataset.field;
  const spec=['source','date'].includes(key)?detail(criteria.identity,key):fields[key];
  help(f,key==='status'?'Статус по документам':label(f),spec);
  if(['source','date'].includes(key)&&docDate){
   auto(f,key==='source'?'Выписка ЕГРЮЛ':docDate,'ЕГРЮЛ');
  }else if(!blank(f))auto(f,f.value,company?.[key]?regSource:key==='name'&&tax?.record?'ФНС':company?regSource:'ГИР БО');
 }
 const [ownerSrc,ownerDate]=dated(owners,criteria.owners);
 // Переносится только зафиксированный источник. Оценка и обоснование остаются за сотрудником.
 const reuse=[];
 if(company?.participants?.length&&docDate){
  auto(ownerSrc,'Выписка ЕГРЮЛ','ЕГРЮЛ');auto(ownerDate,docDate,'ЕГРЮЛ');
 }
 const [subject,amount,term,signer]=controls(contract);contract.classList.add('eg-manual');docList.classList.add('eg-docs');
 for(const [f,k] of [[subject,'subject'],[amount,'amount'],[term,'term'],[signer,'signer']])help(f,label(f),fields[k]);
 const raw=(group,key)=>latest?.unit==='thousand_rub'&&Number.isFinite(group?.[key])&&Number.isSafeInteger(group[key]*1000)?group[key]*1000:null;
 const curr=latest?.financialResult;
 const sums={revenue:raw(curr,'2110'),previousRevenue:raw(latest?.previousFinancialResult,'2110'),netProfit:raw(curr,'2400'),
  equity:raw(latest?.balance,'1300'),assets:raw(latest?.balance,'1600')};
 if(latest?.formType==='full'){
  sums.salesProfit=raw(curr,'2200');
  for(const [k,n] of [['cost','2120'],['commercial','2210'],['management','2220']]){
   const v=raw(curr,n);if(v!==null)sums[k]=Math.abs(v);
  }
 }
 const sourceBO='ГИР БО · '+year;
 const submitted=window.efManualData.isoDate(String(latest?.datePresent||'').slice(0,10));
 function trackYear(container,input,y){
  input.addEventListener('input',()=>{
   if(input.value.trim()===String(y))return;
   for(const f of controls(container))if(f!==input&&f.dataset.origin){
    f.value='';f.dispatchEvent(new Event('input',{bubbles:true}));
   }
  });
 }
 const finYear=controls(fin)[0];
 help(finYear,'Отчётный год',detail(criteria.revenue,'year'));
 const [finSrc,finDate]=dated(fin,criteria.revenue);
 const staffYear=staff?.status==='ok'?staff.manifest.year:null;
 const finPeriod=year||staffYear;
 for(const f of all(fin,'[data-field]')){
  const k=f.dataset.field;help(f,label(f),fields[k],k==='staff'?'Введите целое число человек.':moneyHint);
  if(k==='staff'){
   if(staffYear&&staffYear===finPeriod)auto(f,staff.count,'ФНС · '+staffYear);
  }else auto(f,sums[k],sourceBO);
 }
 if(get(fin,'[data-origin]')){
  auto(finYear,finPeriod,year?sourceBO:'ФНС');
  if(year){auto(finSrc,sourceBO+(staffYear===year?' и ФНС · численность':''),sourceBO);if(staffYear!==year)auto(finDate,submitted,sourceBO);}else auto(finSrc,'ФНС · численность','ФНС');
  trackYear(fin,finYear,finPeriod);
 }
 const blocks=[];
 function unit(p,title,complete,target,state){
  const u={p,title,complete,target,state};blocks.push(u);
  const footer=el(p,'div','eg-unit');footer.dataset.reportSkip='1';
  u.text=el(footer,'small');
  u.next=btn(footer,'Дальше →',()=>next(u),'eg-next');
  return u;
 }
 unit(contract,'Параметры договора',contractReady,()=>blank(subject)?subject:!(window.efManualData.money(amount.value)>0)?amount:blank(term)?term:signer);
 const requiredReg = controls(reg).filter(f=>!['kpp','actualAddress','directorRole'].includes(f.dataset.field));
 unit(reg,'Реквизиты',()=>!!manual.identity.at&&!manual.dirty.has('name')&&!requiredReg.some(blank),()=>requiredReg.find(blank)||save(reg));
 const addOwner=all(owners,'button').find(b=>b.textContent==='Добавить участника');
 unit(owners,'Состав участников',()=>!!manual.ownership.at&&!manual.dirty.has('owners-data'),()=>!get(owners,'.ef-owner-row')?addOwner:missing(owners,all(owners,'[data-owner="inn"]'))||save(owners));

 for(let i=0;i<legal.length;i++){
  const sel=get(checkPanel,'#legal-status-'+i),p=sel.parentElement;
  p.classList.add('eg-manual');
  const date=get(p,'#legal-date-'+i),note=get(p,'#legal-note-'+i);
  const title=sel.closest('details').querySelector('summary').textContent.split(' — ')[0];
  const base=legalSpecs[i];
  help(sel,title+' · результат',base,'Выберите фактический результат. Если доступ закрыт, отметьте «Источник недоступен». Пустой поиск относится только к заданным условиям.');
  help(date,'Дата проверки',detail(base,'date'),i===0?'Для арбитража сверяйте за последние 7 дней.':'Обновите на день решения.');
  help(note,'Подтверждение результата',base,'Укажите период, параметры поиска и найденные факты или причину недоступности.');
  const opinion=get(p,'[data-legal-key="opinion"]');
  if(opinion)help(opinion,'Заключение специалиста',fields.opinion);
  for(const f of all(p,'[data-bank-key]')){
   const k=f.dataset.bankKey;help(f,label(f),fields[k==='amount'?'bankAmount':k]);
  }
  const done=()=>!dirtyForms.has('legal'+i)&&!['pending','unavailable'].includes(legal[i].status);
  unit(p,title,done,()=>{
   if(blank(sel)||sel.value==='unavailable'&&!dirtyForms.has('legal'+i))return sel;
   if(blank(date))return date;
   if(i===0){
    for(const row of all(p,'.ef-case-row')){
     const [id,day,sum]=controls(row);
     if(blank(id))return id;if(blank(day))return day;if(sel.value==='series'&&blank(sum))return sum;
    }
    if(sel.value==='series'&&all(p,'.ef-case-row').length<5)return get(p,'.ef-cases>button');
    if(['reviewed','series'].includes(sel.value)&&blank(opinion))return opinion;
   }
   if(sel.value==='tax_current'){
    const need=all(p,'[data-bank-key]').find(f=>f.type==='checkbox'?!f.checked:blank(f));if(need)return need;
   }
   return blank(note)?note:save(p);
  },()=>dirtyForms.has('legal'+i)?'manual':({none:'none',unavailable:'unavailable',pending:'pending'}[legal[i].status]||'done'));
 }
 for(const item of manual.entries){
  const id=item.id,p=get(checkPanel,'[data-criterion="'+id+'"]'),spec=criteria[id];
  const sel=get(p,'select'),note=get(p,'textarea'),inputs=all(p,'input'),[src,date]=inputs.slice(-2);
  if(!sel.disabled)help(sel,'Оценка · '+item.title,spec,'Выберите оценку только после сверки. При сомнениях оставьте «Не проверено» и обратитесь к специалисту.');
  help(src,'Источник сведений',detail(spec,'source'));
  help(date,'Дата сведений или проверки',detail(spec,'date'));
  help(note,'Обоснование оценки',spec,'Укажите проверенные факты и основание оценки. Не копируйте пример без проверки.');
  const period=get(p,'[data-metric-year]');
  const record=id==='owners'?manual.ownership:['identity','status','age','address','activity','director','capital'].includes(id)?manual.identity:
   ['revenue','staff','profit','autonomy'].includes(id)?manual.financeFacts:null;
  if(record){
   const b = btn(p,'Взять источник и дату из '+(record===manual.identity?'реквизитов':record===manual.ownership?'состава участников':'финансовых сведений'),()=>{
    if(!record.at||!blank(src)||!blank(date))return;
    src.value=record.source;date.value=record.date;
    src.dispatchEvent(new Event('input',{bubbles:true}));
    date.dispatchEvent(new Event('input',{bubbles:true}));go(note);
   },'eg-reuse');
   src.closest('.eg-field').before(b);
   reuse.push(()=>{b.hidden=!record.at||!blank(src)||!blank(date)||
    manual.dirty.has(record===manual.identity?'name':record===manual.ownership?'owners-data':'finance-data')||
    (period&&period.value!==record.year);});
  }
  if(period){
   help(period,'Год расчёта',detail(spec,'year'));
   for(const f of all(p,'[data-metric-field]')){
    const k=f.dataset.metricField;help(f,label(f),fields[k],moneyHint);
    auto(f,sums[k],sourceBO);
   }
   if(get(p,'[data-origin]')){
    auto(period,year,sourceBO);auto(src,sourceBO,sourceBO);auto(date,submitted,sourceBO);
    trackYear(p,period,year);
    p.efRecalc?.();
   }
  }
  if(id==='tax'){
   inputs.slice(0,-2).forEach((f,i)=>{
    const title=label(f);
    help(f,title,['tax','Найдите раздел «'+title+'». Укажите период, сумму в рублях либо границы и результат поиска.',taxExamples[i],
     ['Сопоставить платежи с деятельностью.','Уточнить актуальный остаток.','Проверить масштаб деятельности.','Сопоставить расходы с доходами.','Отличить правонарушения от штрафов в срезе задолженности.'][i]],
     'Отсутствие записи не подтверждает нулевую сумму. При недоступности укажите причину и выберите «Источник недоступен».');
   });
  }
  const ready=()=>!['pending','unavailable'].includes(item.status)&&!manual.dirty.has(id);
  unit(p,item.title,ready,()=>{
   if(!sel.disabled&&blank(sel))return sel;
   if(id==='tax'&&sel.value!=='ok')return [src,date,note].find(blank)||save(p);
   return missing(p)||save(p);
  },()=>ready()?'done':item.status==='unavailable'&&!manual.dirty.has(id)?'unavailable':'manual');
 }
 const registeredDocs=new WeakSet();
 function dynamic(){
  for(const row of all(owners,'.ef-owner-row:not([data-guided])')){
   row.dataset.guided='1';
   for(const f of controls(row)){
    const k=f.dataset.owner;
    help(f,label(f),fields[({name:'ownerName',kind:'ownerKind',inn:'ownerInn'})[k]||k]);
    if(!blank(f))auto(f,f.value,'ЕГРЮЛ');
   }
  }
  for(const row of all(checkPanel,'.ef-case-row:not([data-guided])')){
   row.dataset.guided='1';controls(row).forEach((f,i)=>help(f,label(f),fields[['caseId','caseDate','caseAmount'][i]]));
  }
  items.forEach((item,i)=>{
   if(registeredDocs.has(item))return;
   const p=docList.children[i];if(!p)return;
   registeredDocs.add(item);
   const [sel,note,approval]=controls(p);
   const base=docs.find(([prefix])=>item.title.startsWith(prefix))?.slice(1);
   if(!base)return;
   const spec=[...base];
   spec[1]='Документ «'+item.title+'». '+spec[1];
   const available=item.optional?'«Неприменимо» требует обоснования. ':'';
   help(sel,'Статус документа',spec,available+'Если документа ещё нет, запросите его. Фиксируйте проверку только после получения.');
   help(note,'Основание отметки',spec,'Запишите дату, реквизиты и вывод. При отсутствии укажите, что запросили и когда.');
   help(approval,'Основание замены',fields.replacement);
   unit(p,item.title,()=>!dirtyForms.has(item)&&['verified','na','issue','substitute'].includes(item.status),()=>{
    if(blank(sel)||sel.value==='requested'&&!dirtyForms.has(item))return sel;
    if(item.kind==='proxy'&&blank(signer))return signer;
    return blank(note)?note:sel.value==='substitute'&&blank(approval)?approval:save(p);
   },()=>dirtyForms.has(item)||item.status==='requested'?'manual':item.status==='pending'?'pending':item.status==='na'?'na':'done');
  });
 }
 const finOptional=unit(fin,'Дополнительные финансовые сведения',()=>!manual.dirty.has('finance-data'),()=>{
  if(blank(finYear))return finYear;
  if(all(fin,'[data-field]').every(blank))return get(fin,'[data-field]');
  return [finSrc,finDate].find(blank)||save(fin);
 });
 const optional=document.createElement('details');optional.className='eg-optional';optional.dataset.reportSkip='1';
 el(optional,'summary','','Дополнить финансовые сведения вручную · необязательно');
 fin.before(optional);optional.append(fin);
 const bar=document.createElement('div');bar.className='eg-bar';bar.dataset.reportSkip='1';
 const head=el(bar,'div','eg-head'),meter=el(head,'div','eg-meter');
 const count=el(meter,'strong');const progress=el(meter,'progress');progress.setAttribute('aria-label','Пункты ручной проверки');
 const advance=btn(head,'К незаполненному',()=>next(),'ef-primary');
 const remaining=el(bar,'details');const summary=el(remaining,'summary');const links=el(remaining,'div','eg-remaining');
 el(remaining,'small','','Считаются заполненные пункты, включая замечания и обоснованную неприменимость. Это не оценка риска. Дополнительные суммы учитываются только при редактировании.');
 function next(after){
  const pos=blocks.indexOf(after)+1;
  const u=[...blocks.slice(pos),...blocks.slice(0,pos)].find(x=>!x.complete());
  if(u)go(u.target());
  else checkPanel.querySelector('.ef-jump-results')?.click();
 }
 function update(){
  dynamic();for(const sync of reuse)sync();
  let total=0,done=0;
  for(const u of blocks){
   const ready=u.complete();
   if(u!==finOptional||!ready){total++;if(ready)done++;}
   const state=u.state?u.state():ready?'done':'manual';
   u.text.textContent=u===finOptional&&ready&&!manual.financeFacts.at?'Дополняйте только при необходимости':states[state];
   u.text.dataset.state=state;
   if(!u.link)u.link=btn(links,u.title,()=>go(u.target()));
   u.link.hidden=ready;
   u.ready=ready;
  }
  count.textContent='Ручная проверка · '+done+' из '+total;
  progress.max=total;progress.value=done;
  advance.textContent=done===total?'К заключению':'К незаполненному';
  summary.textContent=done===total?'Все пункты заполнены':'Осталось '+(total-done)+' · выбрать пункт';
  for(const u of blocks){
   u.next.hidden=!u.ready||u===finOptional;
   u.next.textContent=done===total?'К заключению':'Дальше →';
  }
 }
 function attach(hero,rating){
  const ids=get(hero,'.ef-hero-ids');copy(ids,'Копировать ИНН',inn);
  const sourcesBox=get(hero,'.ef-sources');
  if(sourcesBox){
   const flags=[!company?'unavailable':res.mode==='online'||res.mode==='cache'?'done':'manual',
    finance?.status==='ok'?'done':finance?.status==='not_found'?'none':finance?.status==='error'?'unavailable':'manual',
    !tax?'unavailable':tax.record?'done':'none',
    staff?.status==='ok'?'done':staff?.status==='not_found'?'none':'unavailable'];
   all(sourcesBox,'p').forEach((line,i)=>{
    const flag=el(line,'span','eg-badge',states[flags[i]]);flag.dataset.state=flags[i];line.firstElementChild.after(flag);
   });
  }
  if(rating)rating.before(bar);else hero.after(bar);
 }
 return {update,attach};
}
window.efGuide={create,copy,search(label,input){
 const row=document.createElement('div');row.className='eg-search-label';label.before(row);row.append(label);
 const b=btn(row,'?',()=>show(input.value.trim(),'ИНН стороны договора',fields.inn),'eg-question');
 b.setAttribute('aria-label','Как найти ИНН');
}};
})();
