import './style.css';
import catalogData from './catalog.json';

const catalog = catalogData.plants;
const KEY_PLANTS = 'plantaura-plants-v2';
const KEY_SETTINGS = 'plantaura-settings-v1';
const app = document.querySelector('#app');
const seasons = ['весна','лето','осень','зима'];
const seasonKeys = ['spring','summer','fall','winter'];
const seasonNames = {spring:'Весна',summer:'Лето',fall:'Осень',winter:'Зима'};
const nowDate = () => { const d=new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
const ago = n => { const d=new Date(); d.setDate(d.getDate()-n); return d.toISOString().slice(0,10); };
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read = (key, fallback) => { try { const x=JSON.parse(localStorage.getItem(key)); return x ?? fallback; } catch { return fallback; } };
let plants = read(KEY_PLANTS, read('plantaura-plants', []));
if (!localStorage.getItem(KEY_PLANTS) && plants.length) { plants = plants.map(p=>({...p, lastWatered:p.lastWatered||null, history:p.history||[], seasons:p.seasons||{spring:p.interval||7,summer:p.interval||7,fall:p.interval||10,winter:p.interval||14}})); localStorage.setItem(KEY_PLANTS,JSON.stringify(plants)); }
let settings = read(KEY_SETTINGS, {brightnessLux:null,brightnessLabel:'Не измерена',seasonMode:'auto',ai:{provider:'qwen',endpoint:'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',model:'qwen-plus',apiKey:''}});
settings = {...settings, seasonMode:settings.seasonMode||'auto', ai:{provider:'qwen',endpoint:'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',model:'qwen-plus',apiKey:'',...(settings.ai||{})}};
let activeTab = 'garden';
let catalogLimit = 24;
let localEngine=null,localWebLLM=null,localAiLoading=false,localAiBusy=false,localAiProgress='Модель ещё не загружена',localAiModelId=null,pendingImage=null;
let toastTimer;
function savePlants(){localStorage.setItem(KEY_PLANTS,JSON.stringify(plants));}
function saveSettings(){localStorage.setItem(KEY_SETTINGS,JSON.stringify(settings));}
function season(){const chosen=settings.seasonMode||'auto';if(chosen!=='auto')return chosen;const m=new Date().getMonth()+1;return m>=3&&m<=5?'spring':m>=6&&m<=8?'summer':m>=9&&m<=11?'fall':'winter';}
function plantItem(p){return catalog.find(x=>x.id===p.catalogId);}
function interval(p){return Number(p.seasons?.[season()] || p.interval || 7);}
function daysSince(d){if(!d)return null;const a=new Date();a.setHours(0,0,0,0);const b=new Date(d+'T00:00:00');return Math.max(0,Math.floor((a-b)/86400000));}
function isDue(p){return !p.lastWatered || daysSince(p.lastWatered)>=interval(p);}
function showToast(msg){let el=document.querySelector('.toast');if(!el){el=document.createElement('div');el.className='toast';document.body.append(el);}el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600);}
function nav(){return `<nav class="bottom-nav">
<button data-tab="garden" class="${activeTab==='garden'?'nav-active':''}"><span>⌂</span><small>Мой сад</small></button>
<button data-tab="catalog" class="${activeTab==='catalog'?'nav-active':''}"><span>▦</span><small>Каталог</small></button>
<button data-tab="care" class="${activeTab==='care'?'nav-active':''}"><span>♡</span><small>Уход</small></button>
<button data-tab="ai" class="${activeTab==='ai'?'nav-active':''}"><span>✧</span><small>ИИ-помощник</small></button>
<button data-tab="settings" class="${activeTab==='settings'?'nav-active':''}"><span>⚙</span><small>Настройки</small></button>
</nav>`;}
function header(){return `<header class="topbar"><div class="brand-mark">✿</div><div><div class="brand">PlantAura</div><div class="tagline">ВАШ ЗЕЛЁНЫЙ МИР</div></div><div class="top-spacer"></div><span class="season-chip">${seasonNames[season()]}</span></header>`;}
function plantCard(p){
 const days=daysSince(p.lastWatered), due=isDue(p);
 return `<article class="plant-card">
 <button class="plant-main" data-action="details" data-id="${p.id}"><span class="plant-emoji">${esc(p.emoji||'🌿')}</span><span class="plant-info"><b>${esc(p.name)}</b><small>${esc(p.species||'Комнатное растение')}</small><small>⌖ ${esc(p.location||'Мой дом')}</small><small class="status ${due?'status-due':'status-ok'}">${!p.lastWatered?'● Полив ещё не отмечен':due?'● Проверьте почву':'● Полив по графику'}</small></span></button>
 <div class="plant-action"><span class="days">${days===null?'Нет полива':days===0?'Сегодня':days+' дн. назад'}</span><button class="water-button" data-action="water" data-id="${p.id}">${p.lastWatered===''+nowDate()?'Отменить':'Полил(а)'}</button><button class="more-button" data-action="details" data-id="${p.id}">Управление</button></div>
 </article>`;
}
function gardenScreen(){
 const due=plants.filter(isDue).length;
 return `<section class="welcome"><p class="eyebrow">${new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'}).toUpperCase()}</p><h1>Твой сад<br><span>под заботой</span></h1><p class="muted">Следи за растениями, условиями и историей ухода.</p>
 <div class="summary"><div><strong>${plants.length}</strong><span>в коллекции</span></div><div class="summary-divider"></div><div><strong>${due}</strong><span>нужно проверить</span></div><div class="summary-icon">💧</div></div></section>
 <div class="section-head"><div><p class="eyebrow">ВАША КОЛЛЕКЦИЯ</p><h2>Мои растения</h2></div><button class="add-button" data-action="add-manual">＋</button></div>
 <section class="plant-list">${plants.length?plants.map(plantCard).join(''):'<div class="empty">Пока здесь нет растений. Добавь первое из каталога или вручную 🌱</div>'}</section>
 <div class="tip"><div class="tip-icon">☀️</div><div><b>Помни</b><p>Расписание — ориентир. Перед поливом проверь влажность грунта, вес горшка и состояние листьев.</p></div></div>`;
}
function catalogScreen(){
 const cats=[...new Set(catalog.map(x=>x.category))].sort((a,b)=>a.localeCompare(b,'ru'));
 return `<section class="page-intro"><p class="eyebrow">БОТАНИЧЕСКИЙ СПРАВОЧНИК</p><h1>Каталог <span>растений</span></h1><p class="muted">500 растений с рекомендациями по уходу.</p></section>
 <input id="catalog-search" class="catalog-search" type="search" placeholder="Найти по русскому или латинскому названию…" autocomplete="off">
 <div class="catalog-filters"><select id="catalog-category"><option value="">Все категории</option>${cats.map(c=>`<option>${esc(c)}</option>`).join('')}</select></div>
 <div id="catalog-count" class="catalog-count">500 растений</div><div id="catalog-results" class="catalog-results"></div>`;
}
function careScreen(){
 return `<section class="page-intro"><p class="eyebrow">ПЛАН УХОДА</p><h1>Забота <span>по сезонам</span></h1><p class="muted">Актуальный сезон: ${seasonNames[season()]}. Интервалы можно изменить отдельно для каждого растения.</p></section>
 <div class="care-summary"><b>Сейчас в коллекции: ${plants.length}</b><span>${plants.filter(isDue).length} растений требуют проверки почвы</span></div>
 <div class="plant-list">${plants.length?plants.map(p=>`<article class="care-row"><div><b>${esc(p.name)}</b><small>${p.lastWatered?'Последний полив: '+p.lastWatered:'Полив пока не отмечен'}</small><small>Текущий интервал: раз в ${interval(p)} дн.</small></div><button class="secondary" data-action="details" data-id="${p.id}">Настроить</button></article>`).join(''):'<div class="empty">Добавь растения, чтобы составить план ухода.</div>'}</div>
 <div class="tip"><div class="tip-icon">🌱</div><div><b>Сезонность</b><p>Весной и летом рост обычно активнее. Осенью и зимой многим растениям нужно меньше воды, но ориентируйся на грунт и условия дома.</p></div></div>`;
}
function aiScreen(){return `<section class="page-intro"><p class="eyebrow">БОТАНИЧЕСКИЙ ИНТЕЛЛЕКТ</p><h1>PlantAura <span>ИИ</span></h1><p class="muted">Локальная нейросеть работает прямо на устройстве. После первой загрузки модель остаётся в кэше.</p></section>
<section class="settings-card"><div class="between"><h2>Локальная нейросеть</h2><b>${localEngine?'Подключена':'Не загружена'}</b></div><p>Тот же движок WebLLM, что и в SELFAURA. Qwen 2.5 1.5B или облегчённая 0.5B.</p>
<label>Модель<select id="local-model"><option value="auto">Автоматически — 1.5B, затем 0.5B</option><option value="qwen15">Qwen 2.5 1.5B — качественнее</option><option value="qwen05">Qwen 2.5 0.5B — легче</option></select></label>
<button class="primary wide" data-action="load-local-ai" ${localEngine||localAiLoading?'disabled':''}>${localAiLoading?'Загружаю…':'Загрузить локальную нейросеть'}</button><p id="local-ai-status" class="hint">${esc(localAiProgress)}</p>${localEngine?'<button class="secondary wide" data-action="unload-local-ai">Выгрузить из памяти</button>':''}</section>
<div class="ai-status"><span class="ai-orb">✿</span><div><b>${localEngine?'PlantAura работает на устройстве':'Ожидает загрузки модели'}</b><small>${esc(localAiModelId||'Модель ещё не выбрана')}</small></div></div>
<div class="chat-log" id="chat-log"><div class="chat-message assistant">Привет! Я ботанический помощник PlantAura. Спрашивай об уходе, болезнях, вредителях, поливе, освещении, пересадке и размножении. 🌿</div></div>
<form id="ai-form" class="chat-form"><textarea name="prompt" rows="3" placeholder="Опиши симптомы или задай вопрос. Можно приложить фото…"></textarea><input id="plant-photo" type="file" accept="image/*" capture="environment" hidden><button class="secondary wide" type="button" data-action="choose-photo">📷 Сфотографировать / выбрать фото</button><div id="image-preview" class="image-preview"></div><button class="primary" type="submit" ${localAiBusy?'disabled':''}>Отправить вопрос</button></form><p class="hint">Фото анализируется облачной моделью с поддержкой изображений. Локальная Qwen пока работает только с текстом. Снимок отправляется провайдеру ИИ только после нажатия «Отправить».</p>
<div class="tip"><div class="tip-icon">📚</div><div><b>Ботанические знания</b><p>В ответы подставляются подходящие сведения из каталога 500 растений и твоей коллекции. Это поиск по справочнику и настройка роли, а не переобучение весов Qwen.</p></div></div>
<div class="tip"><div class="tip-icon">📶</div><div><b>Первый запуск</b><p>Нужен интернет, WebGPU и свободная память. Модель может занимать более гигабайта; повторно загружать её обычно не нужно.</p></div></div>`}
function settingsScreen(){
 const ai=settings.ai||{};
 return `<section class="page-intro"><p class="eyebrow">ПЕРСОНАЛИЗАЦИЯ</p><h1>Настройки <span>PlantAura</span></h1><p class="muted">Настрой сезон, условия дома и подключение ИИ.</p></section>
 <section class="settings-card"><h2>Время года</h2><p>Автоматический режим учитывает календарь Северного полушария. При необходимости выбери сезон вручную — интервалы ухода сразу пересчитаются.</p><label>Текущий сезон<select id="season-mode"><option value="auto" ${(settings.seasonMode||'auto')==='auto'?'selected':''}>Автоматически</option><option value="spring" ${settings.seasonMode==='spring'?'selected':''}>Весна</option><option value="summer" ${settings.seasonMode==='summer'?'selected':''}>Лето</option><option value="fall" ${settings.seasonMode==='fall'?'selected':''}>Осень</option><option value="winter" ${settings.seasonMode==='winter'?'selected':''}>Зима</option></select></label></section>
 <section class="settings-card"><h2>Освещённость</h2><p>Измерь примерную яркость места, где стоит растение. Поставь телефон рядом с листьями и направь камеру на источник света или окно.</p><button class="primary" data-action="measure-light">Измерить камерой</button><div class="brightness-result" id="brightness-result"><b>${esc(settings.brightnessLabel||'Не измерена')}</b><small>${settings.brightnessLux===null?'Можно также оценить яркость вручную ниже.':'Оценка яркости: '+settings.brightnessLux+' условных единиц'}</small></div>
 <label>Оценка освещения<select id="manual-light"><option value="Не измерена" ${settings.brightnessLabel==='Не измерена'?'selected':''}>Выбрать вручную</option><option value="Тень" ${settings.brightnessLabel==='Тень'?'selected':''}>Тень / очень темно</option><option value="Полутень" ${settings.brightnessLabel==='Полутень'?'selected':''}>Полутень</option><option value="Яркий рассеянный свет" ${settings.brightnessLabel==='Яркий рассеянный свет'?'selected':''}>Яркий рассеянный свет</option><option value="Прямое солнце" ${settings.brightnessLabel==='Прямое солнце'?'selected':''}>Прямое солнце</option></select></label>
 <p class="hint">Камера даёт приблизительную оценку по яркости изображения, а не точное измерение в люксах. Результат зависит от камеры и экспозиции.</p></section>
 <section class="settings-card"><h2>Подключение ИИ</h2><p>Поддерживаются API, совместимые с форматом OpenAI, включая Qwen через DashScope. Для работы нужен собственный API-ключ провайдера.</p>
 <label>Провайдер<select id="ai-provider"><option value="qwen" ${ai.provider==='qwen'?'selected':''}>Qwen (Alibaba DashScope)</option><option value="openai" ${ai.provider==='openai'?'selected':''}>OpenAI API</option><option value="custom" ${ai.provider==='custom'?'selected':''}>Другой совместимый API</option></select></label>
 <label>Адрес API<input id="ai-endpoint" value="${esc(ai.endpoint||'')}" placeholder="https://…/chat/completions"></label>
 <label>Название модели<input id="ai-model" value="${esc(ai.model||'qwen-plus')}" placeholder="qwen-plus"></label>
 <label>API-ключ<input id="ai-key" type="password" value="${esc(ai.apiKey||'')}" placeholder="Вставь свой API-ключ"></label>
 <button class="primary" data-action="save-ai">Сохранить подключение</button><p class="hint">Ключ не встроен в APK и не передаётся в репозиторий GitHub. Для Qwen его можно получить в консоли Alibaba Cloud. Само приложение не скачивает большую языковую модель на телефон.</p></section>
 <section class="settings-card"><h2>Данные приложения</h2><p>Коллекция хранится локально на устройстве.</p><button class="secondary" data-action="export">Экспортировать коллекцию</button><button class="danger wide" data-action="clear-all">Удалить все растения</button></section>`;
}
function render(){
 app.innerHTML=header()+`<main id="screen">${activeTab==='garden'?gardenScreen():activeTab==='catalog'?catalogScreen():activeTab==='care'?careScreen():activeTab==='ai'?aiScreen():settingsScreen()}</main>`+nav()+`<dialog id="plant-dialog"></dialog><dialog id="camera-dialog"><div id="camera-content"></div></dialog>`;
 bind();
 if(activeTab==='catalog')drawCatalog();
}
function drawCatalog(){
 const search=document.querySelector('#catalog-search');if(!search)return;
 const q=search.value.trim().toLocaleLowerCase('ru'),cat=document.querySelector('#catalog-category').value;
 const matches=catalog.filter(x=>(!cat||x.category===cat)&&(!q||[x.name,x.scientific,x.category].join(' ').toLocaleLowerCase('ru').includes(q)));
 document.querySelector('#catalog-count').textContent='Найдено '+matches.length+' из '+catalog.length;
 const out=document.querySelector('#catalog-results');
 out.innerHTML=matches.slice(0,catalogLimit).map(x=>`<article class="catalog-result"><button class="catalog-open" data-action="catalog-details" data-id="${esc(x.id)}"><span class="catalog-leaf">🌿</span><span class="catalog-result-info"><b>${esc(x.name)}</b><small>${esc(x.scientific)}</small><small>${esc(x.category)}</small></span></button><button class="catalog-plus" data-action="catalog-add" data-id="${esc(x.id)}" ${plants.some(p=>p.catalogId===x.id)?'disabled':''}>${plants.some(p=>p.catalogId===x.id)?'✓':'＋'}</button></article>`).join('')||'<p class="catalog-empty">Ничего не найдено.</p>';
 if(matches.length>catalogLimit)out.insertAdjacentHTML('beforeend','<button class="show-more" data-action="more-catalog">Показать ещё</button>');
}
function plantDetails(p){
 const item=plantItem(p);
 const last=p.lastWatered?'Последний полив: '+p.lastWatered:'Полив не отмечен';
 const seasonal=p.seasons||{spring:p.interval||7,summer:p.interval||7,fall:p.interval||7,winter:p.interval||7};
 return `<div class="dialog-head"><div><p class="eyebrow">МОЁ РАСТЕНИЕ</p><h2>${esc(p.name)}</h2></div><button class="close" data-action="close-dialog">×</button></div>
 <p class="latin-name">${esc(p.species||'')}</p><p class="muted">${esc(last)} · ${isDue(p)?'проверь почву':'по графику'}</p>
 ${p.history?.length?'<p class="hint">Предыдущие отметки полива: '+p.history.slice(-8).reverse().map(esc).join(' · ')+'</p>':'<p class="hint">История полива появится после первой отметки.</p>'}
 ${item?'<p>'+esc(item.description)+'</p>':''}
 <div class="detail-grid"><div><small>Освещение</small><b>${esc(item?.light||'Уточнить вручную')}</b></div><div><small>Влажность</small><b>${esc(item?.humidity||'Не указана')}</b></div><div><small>Температура</small><b>${item?.temperature?.join('–')||'—'} °C</b></div><div><small>Место</small><b>${esc(p.location||'Мой дом')}</b></div></div>
 <h3>Интервал полива по сезонам</h3><div class="season-grid">${seasonKeys.map(k=>`<label>${seasonNames[k]}, дней<input type="number" min="1" max="90" data-season="${k}" value="${Number(seasonal[k])}"></label>`).join('')}</div>
 <label>Место расположения<input id="edit-location" value="${esc(p.location||'')}" maxlength="50"></label>
 <div class="action-row"><button class="secondary" data-action="edit-plant" data-id="${p.id}">Изменить растение</button><button class="secondary" data-action="edit-save" data-id="${p.id}">Сохранить уход</button><button class="secondary" data-action="water" data-id="${p.id}">${p.lastWatered===nowDate()?'Отменить полив':'Отметить полив'}</button></div>
 <button class="danger wide" data-action="delete-plant" data-id="${p.id}">Удалить растение</button>
 ${item?'<h3>Рекомендации</h3><p>'+esc(item.care)+'</p><div class="toxicity-note"><b>Токсичность</b><p>'+esc(item.toxicity||'Нет данных')+'</p></div>':''}`;
}
function openDialog(html){const d=document.querySelector('#plant-dialog');d.innerHTML=html;d.showModal();}
function addCatalog(id){
 const x=catalog.find(i=>i.id===id);if(!x||plants.some(p=>p.catalogId===id))return;
 plants.unshift({id:Date.now(),catalogId:id,name:x.name,species:x.scientific,location:'Мой дом',interval:Number(x[season()]||7),seasons:{spring:Number(x.spring||7),summer:Number(x.summer||7),fall:Number(x.fall||10),winter:Number(x.winter||14)},lastWatered:null,history:[],emoji:'🌱'});
 savePlants();showToast('Растение добавлено. Полив пока не отмечен.');render();
}
function manualForm(p=null){
 const x=p||{id:null,name:'',species:'',location:'Мой дом',interval:7,seasons:{spring:7,summer:7,fall:10,winter:14}};
 openDialog(`<div class="dialog-head"><h2>${p?'Изменить растение':'Новое растение'}</h2><button class="close" data-action="close-dialog">×</button></div>
 <form id="manual-form"><label>Название<input name="name" required maxlength="60" value="${esc(x.name)}"></label><label>Латинское название<input name="species" maxlength="90" value="${esc(x.species)}"></label><label>Где стоит растение?<input name="location" maxlength="50" value="${esc(x.location)}"></label><h3>Полив по сезонам, дней</h3><div class="season-grid">${seasonKeys.map(k=>`<label>${seasonNames[k]}<input type="number" min="1" max="90" name="${k}" value="${Number(x.seasons?.[k]||x.interval||7)}"></label>`).join('')}</div><button class="primary" type="submit">Сохранить</button></form>`);
 document.querySelector('#manual-form').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.currentTarget);const seasons=Object.fromEntries(seasonKeys.map(k=>[k,Number(f.get(k))]));if(p){Object.assign(p,{name:f.get('name').trim(),species:f.get('species').trim(),location:f.get('location').trim(),seasons,interval:seasons[season()]});}else{plants.unshift({id:Date.now(),name:f.get('name').trim(),species:f.get('species').trim(),location:f.get('location').trim(),seasons,interval:seasons[season()],lastWatered:null,history:[],emoji:'🌱'});}savePlants();document.querySelector('#plant-dialog').close();render();showToast(p?'Изменения сохранены':'Растение добавлено без отметки полива');});
}
function toggleWater(id){
 const p=plants.find(x=>x.id===Number(id));if(!p)return;
 if(p.lastWatered===nowDate()){
  const prev=(p.history||[]).pop();p.lastWatered=prev||null;showToast('Последняя отметка полива отменена');
 }else{p.history=p.history||[];if(p.lastWatered)p.history.push(p.lastWatered);p.lastWatered=nowDate();showToast('Полив отмечен');}
 savePlants();render();
}
function handleAction(action,id){
 if(action==='close-dialog'){document.querySelector('#plant-dialog').close();return;}
 if(action==='add-manual'){manualForm();return;}
 if(action==='details'){const p=plants.find(x=>x.id===Number(id));if(p)openDialog(plantDetails(p));return;}
 if(action==='catalog-details'){const x=catalog.find(i=>i.id===id);if(!x)return;openDialog(`<div class="dialog-head"><div><p class="eyebrow">СПРАВОЧНИК</p><h2>${esc(x.name)}</h2></div><button class="close" data-action="close-dialog">×</button></div><p class="latin-name">${esc(x.scientific)}</p><p>${esc(x.description)}</p><div class="detail-grid"><div><small>Свет</small><b>${esc(x.light)}</b></div><div><small>Влажность</small><b>${esc(x.humidity)}</b></div><div><small>Температура</small><b>${x.temperature?.join('–')||'—'} °C</b></div><div><small>Токсичность</small><b>${esc(x.toxicity||'Нет данных')}</b></div>${seasonKeys.map(k=>`<div><small>${seasonNames[k]}</small><b>Около ${x[k]} дней</b></div>`).join('')}</div><h3>Уход</h3><p>${esc(x.care)}</p><button class="primary" data-action="catalog-add" data-id="${esc(x.id)}" ${plants.some(p=>p.catalogId===x.id)?'disabled':''}>Добавить в мой сад</button>`);return;}
 if(action==='catalog-add'){const was=plants.length;addCatalog(id);if(plants.length>was)document.querySelector('#plant-dialog')?.close();return;}
 if(action==='more-catalog'){catalogLimit+=24;drawCatalog();return;}
 if(action==='water'){toggleWater(id);return;}
 if(action==='edit-plant'){const p=plants.find(x=>x.id===Number(id));if(p){document.querySelector('#plant-dialog').close();manualForm(p);}return;}
 if(action==='edit-save'){const p=plants.find(x=>x.id===Number(id));if(!p)return;const d=document.querySelector('#plant-dialog');p.seasons=p.seasons||{};seasonKeys.forEach(k=>p.seasons[k]=Number(d.querySelector('[data-season="'+k+'"]').value));p.interval=p.seasons[season()];p.location=d.querySelector('#edit-location').value.trim();savePlants();d.close();render();showToast('Настройки ухода сохранены');return;}
 if(action==='delete-plant'){if(!confirm('Удалить растение из коллекции?'))return;plants=plants.filter(x=>x.id!==Number(id));savePlants();document.querySelector('#plant-dialog').close();render();showToast('Растение удалено');return;}
 if(action==='choose-photo'){document.querySelector('#plant-photo')?.click();return;}\n if(action==='remove-photo'){pendingImage=null;const p=document.querySelector('#image-preview');if(p)p.innerHTML='';const f=document.querySelector('#plant-photo');if(f)f.value='';return;}\n if(action==='save-ai'){saveAi();return;}
 if(action==='load-local-ai'){loadLocalAI();return;}
 if(action==='unload-local-ai'){unloadLocalAI();return;}
 if(action==='measure-light'){measureLight();return;}
 if(action==='capture-light')return;
 if(action==='export'){const blob=new Blob([JSON.stringify(plants,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='plantaura-collection.json';a.click();URL.revokeObjectURL(url);return;}
 if(action==='clear-all'){if(!confirm('Точно удалить всю коллекцию?'))return;plants=[];savePlants();render();showToast('Коллекция очищена');}
}
function bind(){
 app.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{activeTab=b.dataset.tab;catalogLimit=24;render();window.scrollTo(0,0);}));

 document.querySelector('#catalog-search')?.addEventListener('input',()=>{catalogLimit=24;drawCatalog();});
 document.querySelector('#catalog-category')?.addEventListener('change',()=>{catalogLimit=24;drawCatalog();});
 document.querySelector('#ai-form')?.addEventListener('submit',askAI);\n document.querySelector('#plant-photo')?.addEventListener('change',e=>preparePlantPhoto(e.target.files?.[0]));
}
function saveAi(){
 const provider=document.querySelector('#ai-provider').value;
 settings.ai={provider,endpoint:document.querySelector('#ai-endpoint').value.trim(),model:document.querySelector('#ai-model').value.trim(),apiKey:document.querySelector('#ai-key').value.trim()};
 if(!settings.ai.endpoint||!settings.ai.model||!settings.ai.apiKey){showToast('Заполни адрес API, модель и ключ');return;}
 saveSettings();render();showToast('Настройки ИИ сохранены');
}
function localPlantAdvice(prompt){
 const q=prompt.toLocaleLowerCase('ru');
 const found=[...plants,...catalog].find(p=>q.includes(String(p.name||'').toLocaleLowerCase('ru'))||q.includes(String(p.scientific||'').toLocaleLowerCase('ru')));
 const p=found||null, item=p?.catalogId?plantItem(p):p;
 const lines=[];
 if(p) lines.push('Растение: '+p.name+(p.scientific?' ('+p.scientific+')':'')+'.');
 if(/желт|жёлт|yellow/.test(q)) lines.push('Если желтеют листья: проверь влажность грунта на глубине 2–3 см, наличие воды в поддоне, дренаж и состояние корней. Один старый нижний лист может желтеть естественно; массовое пожелтение требует проверки условий.');
 if(/вял|поник|опуска|droop/.test(q)) lines.push('При увядании сначала проверь грунт: сухой ком и постоянно мокрый ком требуют противоположных действий. Не поливай автоматически, пока не проверена влажность.');
 if(/коричнев|сух(ие|ие кончики)|кончик|brown/.test(q)) lines.push('Сухие кончики часто связаны с пересушкой воздуха, нерегулярным поливом или накоплением солей. Проверь качество воды, влажность и отсутствие сквозняка.');
 if(/вредител|паутин|клещ|тля|мошк|липк/.test(q)) lines.push('Осмотри нижнюю сторону листьев, пазухи и молодые побеги. Изолируй растение от остальных до определения вредителя; не применяй препараты без точной идентификации.');
 if(/полив|поливать|вода|water/.test(q)) lines.push('Перед поливом проверь верхний слой и глубину грунта, массу горшка и наличие воды в поддоне. Календарный интервал — только напоминание, не команда поливать.');
 if(/свет|освещ|окн|солнц|ламп/.test(q)) lines.push('Оцени освещение именно на уровне листьев в течение дня. Яркий рассеянный свет обычно безопаснее резкого полуденного солнца; при перестановке приучай постепенно.');
 if(/пересад|горш|корн/.test(q)) lines.push('Пересаживай, когда корни освоили объём горшка или грунт потерял структуру. Новый горшок обычно берут лишь немного больше корневого кома, с дренажными отверстиями.');
 if(item?.light) lines.push('Справочник для этого растения: освещение — '+item.light+'.');
 if(item?.humidity) lines.push('Предпочтительная влажность: '+item.humidity+'.');
 if(item?.care) lines.push('Рекомендация справочника: '+item.care);
 if(item?.toxicity) lines.push('Безопасность: '+item.toxicity);
 if(lines.length===0) lines.push('Начни с трёх проверок: влажность грунта, освещение на уровне листьев и осмотр нижней стороны листьев на вредителей. Напиши название растения и опиши симптомы, когда они появились и как часто ты поливаешь.');
 lines.push('Это базовая справка, не диагноз. Если пришлёшь фото и условия содержания, можно будет сузить возможные причины.');
 return lines.join('\n\n');
}
function plantKnowledgeFor(prompt){
 const q=prompt.toLocaleLowerCase('ru');
 const tokens=q.split(/[^a-zа-яё0-9]+/i).filter(x=>x.length>3);
 const relevant=catalog.map(p=>({p,score:tokens.reduce((n,w)=>n+([p.name,p.scientific,p.category,p.description,p.care,p.light].join(' ').toLocaleLowerCase('ru').includes(w)?1:0),0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,6).map(x=>x.p);
 const owned=plants.map(p=>{const x=plantItem(p);return {name:p.name,latin:p.species,location:p.location,lastWatered:p.lastWatered,seasons:p.seasons,care:x?{light:x.light,humidity:x.humidity,temperature:x.temperature,care:x.care,toxicity:x.toxicity}:null};});
 return {owned,relevant:relevant.map(p=>({name:p.name,latin:p.scientific,description:p.description,light:p.light,humidity:p.humidity,temperature:p.temperature,care:p.care,toxicity:p.toxicity,spring:p.spring,summer:p.summer,fall:p.fall,winter:p.winter}))};
}
async function loadLocalAI(){
 if(localEngine||localAiLoading)return;
 if(!navigator.gpu){showToast('WebGPU недоступен в этом Android WebView. Попробуй обновить Android System WebView и Chrome.');return;}
 localAiLoading=true;localAiProgress='Подключаю WebLLM…';render();
 try{
  if(!localWebLLM)localWebLLM=await import('https://esm.run/@mlc-ai/web-llm@0.2.79');
  const list=localWebLLM.prebuiltAppConfig.model_list,choice=document.querySelector('#local-model')?.value||'auto';
  const large=list.find(m=>/Qwen2\.5-1\.5B-Instruct-q4f16_1-MLC/i.test(m.model_id));
  const small=list.find(m=>/Qwen2\.5-0\.5B-Instruct-q4/i.test(m.model_id));
  const first=choice==='qwen15'?large:choice==='qwen05'?small:(large||small);
  if(!first)throw new Error('Модель Qwen не найдена в списке WebLLM.');
  const candidates=[first];if(choice==='auto'&&large&&small&&first.model_id!==small.model_id)candidates.push(small);
  let lastError;
  for(const model of candidates){try{
   localAiProgress='Загружаю '+model.model_id;const el=document.querySelector('#local-ai-status');if(el)el.textContent=localAiProgress;
   localEngine=await localWebLLM.CreateMLCEngine(model.model_id,{initProgressCallback:r=>{localAiProgress=r.text;const node=document.querySelector('#local-ai-status');if(node)node.textContent=r.text;}});
   localAiModelId=model.model_id;break;
  }catch(err){lastError=err;localEngine=null;if(choice!=='auto')throw err;}}
  if(!localEngine)throw lastError||new Error('Не удалось запустить Qwen.');
  localAiProgress='Модель загружена и готова. Она останется в кэше устройства.';showToast('Локальная нейросеть готова.');
 }catch(err){console.error(err);localAiProgress='Ошибка: '+(err.message||String(err));showToast('Загрузка не удалась. Проверь WebGPU, память и интернет.');}
 finally{localAiLoading=false;render();}
}
async function unloadLocalAI(){if(localEngine){try{await localEngine.unload();}catch(e){console.warn(e);}localEngine=null;}localAiProgress='Выгружена из оперативной памяти; кэш модели сохранён.';render();showToast('Нейросеть выгружена из памяти.');}
async function askAI(e){
 e.preventDefault();const form=e.currentTarget,prompt=new FormData(form).get('prompt').trim();if(!prompt&&!pendingImage)return;
 const image=pendingImage,log=document.querySelector('#chat-log');if(image&&!(settings.ai||{}).apiKey){showToast('Сначала подключи API с поддержкой фото в Настройках');return;}let userHtml=esc(prompt||'Определи растение и оцени его состояние.')+(image?'<br><img class="chat-photo" src="'+image.dataUrl+'" alt="Фото растения">':'');
 log.insertAdjacentHTML('beforeend','<div class="chat-message user">'+userHtml+'</div><div class="chat-message assistant" id="ai-pending">Анализирую…</div>');form.reset();pendingImage=null;const preview=document.querySelector('#image-preview');if(preview)preview.innerHTML='';const pending=document.querySelector('#ai-pending');
 try{const ai=settings.ai||{};
 if(image){if(!ai.apiKey)throw new Error('Для анализа фото подключи API в Настройках. Локальная Qwen пока не умеет распознавать изображения.');localAiBusy=true;const model=ai.provider==='qwen'?'qwen3-vl-plus':ai.model;
 const system='Ты — PlantAura, эксперт по комнатным растениям и фитопатологии. Проанализируй фото: предположи вид и уверенность; опиши видимые симптомы; назови 2–4 возможные причины по вероятности; оцени повреждение как лёгкое, умеренное или сильное; предложи безопасные проверки и действия на 24–72 часа. Не выдавай гипотезу за диагноз, не назначай препараты без подтверждения вредителя или болезни, не делай выводов о корнях по фото листьев. Запроси дополнительные фото, если нужно. Предупреди, что оценка предварительная. Контекст каталога и коллекции: '+JSON.stringify(plantKnowledgeFor(prompt));
 const response=await fetch(ai.endpoint,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+ai.apiKey},body:JSON.stringify({model:model,messages:[{role:'system',content:system},{role:'user',content:[{type:'text',text:prompt||'Определи растение и оцени его состояние по фото.'},{type:'image_url',image_url:{url:image.dataUrl,detail:'high'}}]}],temperature:0.25,max_tokens:900})});const data=await response.json();if(!response.ok)throw new Error(data.error?.message||'Ошибка API: '+response.status);const answer=data.choices?.[0]?.message?.content;if(!answer)throw new Error('Модель не вернула анализ изображения.');pending.textContent=Array.isArray(answer)?answer.map(x=>x.text||'').join('\n'):answer;
 }else if(localEngine){localAiBusy=true;const knowledge=plantKnowledgeFor(prompt);const system='Ты — PlantAura, русскоязычный ботанический эксперт. Отвечай осторожно, не выдавай гипотезу за диагноз. Перед поливом проси проверить грунт; учитывай сезон, вид растения и токсичность. Справочные данные: '+JSON.stringify(knowledge);const result=await localEngine.chat.completions.create({messages:[{role:'system',content:system},{role:'user',content:prompt}],temperature:0.35,max_tokens:700});const answer=result.choices?.[0]?.message?.content;if(!answer)throw new Error('Модель не вернула ответ.');pending.textContent=answer;
 }else if(!ai.apiKey){pending.textContent=localPlantAdvice(prompt)+'\n\nСначала загрузи локальную нейросеть кнопкой выше.';}
 else{const knowledge=plantKnowledgeFor(prompt);const response=await fetch(ai.endpoint,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+ai.apiKey},body:JSON.stringify({model:ai.model,messages:[{role:'system',content:'Ты — русскоязычный ботанический помощник PlantAura. Учитывай справочник и коллекцию: '+JSON.stringify(knowledge)+'. Не выдумывай диагнозы.'},{role:'user',content:prompt}],temperature:0.35})});const data=await response.json();if(!response.ok)throw new Error(data.error?.message||'Ошибка API: '+response.status);const answer=data.choices?.[0]?.message?.content;if(!answer)throw new Error('Пустой ответ модели.');pending.textContent=answer;}
 }catch(err){pending.textContent='Не удалось выполнить анализ: '+(err.message||String(err));}finally{localAiBusy=false;log.scrollTop=log.scrollHeight;}
}
async function preparePlantPhoto(file){if(!file||!file.type.startsWith('image/')){showToast('Выбери файл изображения');return;}if(file.size>18*1024*1024){showToast('Фото слишком большое. Максимум 18 МБ.');return;}try{const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});const img=await new Promise((resolve,reject)=>{const el=new Image();el.onload=()=>resolve(el);el.onerror=reject;el.src=data;});const scale=Math.min(1,1600/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);pendingImage={dataUrl:canvas.toDataURL('image/jpeg',0.82),name:file.name};const preview=document.querySelector('#image-preview');if(preview)preview.innerHTML='<div class="photo-preview-card"><img src="'+pendingImage.dataUrl+'" alt="Предпросмотр растения"><span>'+esc(file.name)+'</span><button type="button" class="secondary" data-action="remove-photo">Убрать фото</button></div>';showToast('Фото добавлено к сообщению');}catch(err){showToast('Не удалось открыть это изображение');}}
async function measureLight(){
 const dialog=document.querySelector('#camera-dialog');
 dialog.querySelector('#camera-content').innerHTML='<div class="dialog-head"><h2>Оценка освещения</h2><button class="close" data-action="close-camera">×</button></div><p>Разреши доступ к камере. Направь её на место, где стоит растение, без вспышки.</p><video id="light-video" autoplay playsinline></video><canvas id="light-canvas" hidden></canvas><button class="primary" data-action="capture-light">Оценить яркость</button>';
 dialog.showModal();
 try{const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});const video=dialog.querySelector('video');video.srcObject=stream;dialog._stream=stream;}
 catch(e){dialog.querySelector('#camera-content').insertAdjacentHTML('beforeend','<p class="hint">Камера недоступна или доступ запрещён. Выбери освещение вручную в настройках.</p>');}
 dialog.querySelector('[data-action="capture-light"]').addEventListener('click',()=>{
  const video=dialog.querySelector('video');if(!video.videoWidth){showToast('Камера ещё запускается');return;}
  const canvas=dialog.querySelector('canvas'),ctx=canvas.getContext('2d');canvas.width=80;canvas.height=60;ctx.drawImage(video,0,0,80,60);const pixels=ctx.getImageData(0,0,80,60).data;let sum=0;for(let i=0;i<pixels.length;i+=4)sum+=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];const value=Math.round(sum/(pixels.length/4));const label=value<55?'Тень':value<105?'Полутень':value<175?'Яркий рассеянный свет':'Очень ярко — возможно прямое солнце';settings.brightnessLux=value;settings.brightnessLabel=label;saveSettings();closeCamera();render();showToast('Оценка освещения: '+label);
 });
}
function closeCamera(){const d=document.querySelector('#camera-dialog');d._stream?.getTracks().forEach(t=>t.stop());d.close();}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const action=b.dataset.action;if(action==='close-camera'){closeCamera();return;}if(action==='capture-light')return;handleAction(action,b.dataset.id);});
document.addEventListener('change',e=>{if(e.target.id==='ai-provider'){const ep=document.querySelector('#ai-endpoint'),model=document.querySelector('#ai-model');if(e.target.value==='qwen'){ep.value='https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';model.value='qwen-plus';}else if(e.target.value==='openai'){ep.value='https://api.openai.com/v1/chat/completions';model.value='gpt-4o-mini';}}if(e.target.id==='manual-light'){settings.brightnessLabel=e.target.value;settings.brightnessLux=null;saveSettings();const r=document.querySelector('#brightness-result');if(r)r.innerHTML='<b>'+esc(settings.brightnessLabel)+'</b><small>Выбрано вручную</small>'; }if(e.target.id==='season-mode'){settings.seasonMode=e.target.value;saveSettings();render();showToast('Сезон обновлён: '+seasonNames[season()]);window.scrollTo(0,0);}});
if(location.protocol==='https:'&&'serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));}
render();
