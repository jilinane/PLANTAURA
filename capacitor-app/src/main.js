import './style.css';
import catalogData from './catalog.generated.json';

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
let settings = read(KEY_SETTINGS, {brightnessLux:null,brightnessLabel:'Не измерена',seasonMode:'auto',theme:'velvet',plantnetApiKey:'',plantHealthApiKey:''});
settings = {...settings, seasonMode:settings.seasonMode||'auto', theme:settings.theme||'velvet', plantnetApiKey:settings.plantnetApiKey||'',plantHealthApiKey:settings.plantHealthApiKey||''};
delete settings.ai;
localStorage.setItem(KEY_SETTINGS, JSON.stringify(settings));
let activeTab = 'garden';
let catalogLimit = 24;
let pendingImage=null;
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
<button data-tab="identify" class="${activeTab==='identify'?'nav-active':''}"><span>⌕</span><small>Фото-ID</small></button>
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
 return `<section class="page-intro"><p class="eyebrow">БОТАНИЧЕСКИЙ СПРАВОЧНИК</p><h1>Каталог <span>растений</span></h1><p class="muted">Более 20 000 видов и таксонов. Для части популярных растений доступны расширенные карточки ухода.</p></section>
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
function identifyScreen(){ return '<section class="page-intro"><p class="eyebrow">РАСПОЗНАВАНИЕ РАСТЕНИЙ</p><h1>Определи <span>по фото</span></h1><p class="muted">Сфотографируй листья, цветок или всё растение. Получи несколько вероятных видов и открой карточку выбранного.</p></section><section class="settings-card photo-id-card"><h2>Определи растение</h2><p>Снимай при естественном освещении. Не фотографируй несколько растений одновременно.</p><input id="plant-photo" type="file" accept="image/*" capture="environment" hidden><button class="primary wide" data-action="choose-photo">Сделать фото или выбрать из галереи</button><div id="image-preview" class="image-preview"></div><button class="primary wide" data-action="identify-plant" id="identify-submit" disabled>Распознать растение</button><p class="hint">Результат — вероятностная подсказка, а не гарантированное определение.</p></section><section id="identify-results" class="identify-results"></section>'; }
function settingsScreen(){ return '<section class="page-intro"><h1>Настройки PlantAura</h1><p class="muted">Оформление, сезон и освещённость.</p></section><section class="settings-card"><h2>Внешний вид</h2><p>Выбери комфортное оформление приложения.</p><label>Тема интерфейса<select id="theme-mode"><option value="transparent">Прозрачная</option><option value="glass">Жидкое стекло</option><option value="velvet">Бархатная мягкая</option><option value="night">Ночная</option><option value="day">Дневная</option></select></label><div class="theme-preview-grid"><div class="theme-swatch sw-transparent">Прозрачная</div><div class="theme-swatch sw-glass">Стекло</div><div class="theme-swatch sw-velvet">Бархат</div><div class="theme-swatch sw-night">Ночная</div><div class="theme-swatch sw-day">Дневная</div></div></section><section class="settings-card"><h2>Время года</h2><label>Текущий сезон<select id="season-mode"><option value="auto">Автоматически</option><option value="spring">Весна</option><option value="summer">Лето</option><option value="fall">Осень</option><option value="winter">Зима</option></select></label></section><section class="settings-card"><h2>Освещённость</h2><button class="primary" data-action="measure-light">Измерить камерой</button><div id="brightness-result"><b>'+esc(settings.brightnessLabel||'Не измерена')+'</b></div><label>Оценка освещения<select id="manual-light"><option>Не измерена</option><option>Тень</option><option>Полутень</option><option>Яркий рассеянный свет</option><option>Прямое солнце</option></select></label></section><section class="settings-card"><h2>Распознавание вида по фото</h2><p>Pl@ntNet определяет вид растения.</p><label>Ключ Pl@ntNet API<input id="plantnet-key" type="password" value="'+ "'+esc(settings.plantnetApiKey||'')+'" +'" placeholder="API-ключ"></label><button class="primary" data-action="save-plantnet">Сохранить ключ</button><p class="hint">Ключ хранится только на этом устройстве.</p><hr><h2>Диагностика здоровья и болезней</h2><p>Kindwise Plant.health: болезни, вредители, нарушения полива, освещения и питания. Нужен отдельный API-ключ.</p><label>Ключ Plant.health / Plant.id API<input id="plant-health-key" type="password" value="'+ "'+esc(settings.plantHealthApiKey||'')+'" +'" placeholder="API-ключ Kindwise"></label><button class="primary" data-action="save-health-key">Сохранить ключ диагностики</button><p class="hint">Диагностика использует внешний сервис и может расходовать кредиты.</p></section><section class="settings-card"><h2>Данные приложения</h2><button class="secondary" data-action="export">Экспортировать коллекцию</button><button class="danger wide" data-action="clear-all">Удалить все растения</button></section>'; }
function render(){
 document.documentElement.dataset.theme = settings.theme || 'velvet';
 app.innerHTML=header()+`<main id="screen">${activeTab==='garden'?gardenScreen():activeTab==='catalog'?catalogScreen():activeTab==='care'?careScreen():activeTab==='identify'?identifyScreen():settingsScreen()}</main>`+nav()+`<dialog id="plant-dialog"></dialog><dialog id="camera-dialog"><div id="camera-content"></div></dialog>`;
 bind();
 if(activeTab==='catalog')drawCatalog();
 if(activeTab==='settings'){const themeSelect=document.querySelector('#theme-mode');if(themeSelect)themeSelect.value=settings.theme||'velvet';const seasonSelect=document.querySelector('#season-mode');if(seasonSelect)seasonSelect.value=settings.seasonMode||'auto';const lightSelect=document.querySelector('#manual-light');if(lightSelect)lightSelect.value=settings.brightnessLabel||'Не измерена';}
}
function drawCatalog(){
 const search=document.querySelector('#catalog-search');if(!search)return;
 const q=search.value.trim().toLocaleLowerCase('ru'),cat=document.querySelector('#catalog-category').value;
 const matches=catalog.filter(x=>(!cat||x.category===cat)&&(!q||[x.name,x.scientific,x.category,x.family,x.commonName,...(x.synonyms||[]),...(x.aliases||[])].join(' ').toLocaleLowerCase('ru').includes(q)));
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
 <section class="health-card"><h3>Фото и здоровье растения</h3><p class="hint">Добавь до 5 снимков: общий вид, верх и низ листа, стебель и проблемный участок крупным планом.</p><input type="file" accept="image/*" multiple hidden id="health-photos-${p.id}" data-health-photo-input="${p.id}"><button class="secondary wide" type="button" data-action="choose-health-photos" data-id="${p.id}">＋ Добавить фотографии</button><div class="health-photo-grid">${(p.photos||[]).map((src,i)=>`<div class="health-photo"><img src="${src}" alt="Фото растения"><button type="button" class="photo-remove" data-action="remove-health-photo" data-id="${p.id}" data-index="${i}">×</button></div>`).join('')}</div><button class="primary wide" type="button" data-action="diagnose-plant" data-id="${p.id}" ${(p.photos||[]).length?'':'disabled'}>Проверить здоровье по фото</button>${p.healthAssessment?renderHealthAssessment(p.healthAssessment):'<p class="hint">Результат обследования появится здесь и сохранится в карточке.</p>'}</section>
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
function handleAction(action,id,index){
 if(action==='close-dialog'){document.querySelector('#plant-dialog').close();return;}
 if(action==='add-manual'){manualForm();return;}
 if(action==='details'){const p=plants.find(x=>x.id===Number(id));if(p)openDialog(plantDetails(p));return;}
 if(action==='catalog-details'){const x=catalog.find(i=>i.id===id);if(!x)return;openDialog(`<div class="dialog-head"><div><p class="eyebrow">СПРАВОЧНИК</p><h2>${esc(x.name)}</h2></div><button class="close" data-action="close-dialog">×</button></div><p class="latin-name">${esc(x.scientific)}</p><p>${esc(x.description)}</p><div class="detail-grid"><div><small>Свет</small><b>${esc(x.light)}</b></div><div><small>Влажность</small><b>${esc(x.humidity)}</b></div><div><small>Температура</small><b>${x.temperature?.join('–')||'—'} °C</b></div><div><small>Токсичность</small><b>${esc(x.toxicity||'Нет данных')}</b></div>${seasonKeys.map(k=>`<div><small>${seasonNames[k]}</small><b>${x[k] ? "Около "+x[k]+" дней" : "Нет данных"}</b></div>`).join('')}</div><h3>Уход</h3><p>${esc(x.care)}</p><button class="primary" data-action="catalog-add" data-id="${esc(x.id)}" ${plants.some(p=>p.catalogId===x.id)?'disabled':''}>Добавить в мой сад</button>`);return;}
 if(action==='catalog-add'){const was=plants.length;addCatalog(id);if(plants.length>was)document.querySelector('#plant-dialog')?.close();return;}
 if(action==='more-catalog'){catalogLimit+=24;drawCatalog();return;}
 if(action==='water'){toggleWater(id);return;}
 if(action==='edit-plant'){const p=plants.find(x=>x.id===Number(id));if(p){document.querySelector('#plant-dialog').close();manualForm(p);}return;}
 if(action==='edit-save'){const p=plants.find(x=>x.id===Number(id));if(!p)return;const d=document.querySelector('#plant-dialog');p.seasons=p.seasons||{};seasonKeys.forEach(k=>p.seasons[k]=Number(d.querySelector('[data-season="'+k+'"]').value));p.interval=p.seasons[season()];p.location=d.querySelector('#edit-location').value.trim();savePlants();d.close();render();showToast('Настройки ухода сохранены');return;}
 if(action==='delete-plant'){if(!confirm('Удалить растение из коллекции?'))return;plants=plants.filter(x=>x.id!==Number(id));savePlants();document.querySelector('#plant-dialog').close();render();showToast('Растение удалено');return;}
 if(action==='choose-photo'){document.querySelector('#plant-photo')?.click();return;}
 if(action==='remove-photo'){pendingImage=null;const p=document.querySelector('#image-preview');if(p)p.innerHTML='';const f=document.querySelector('#plant-photo');if(f)f.value='';const b=document.querySelector('#identify-submit');if(b)b.disabled=true;return;}
 if(action==='save-plantnet'){savePlantNetKey();return;}
 if(action==='save-health-key'){savePlantHealthKey();return;}
 if(action==='choose-health-photos'){document.querySelector('#health-photos-'+id)?.click();return;}
 if(action==='remove-health-photo'){const p=plants.find(x=>x.id===Number(id));if(p){const idx=Number(index);p.photos=p.photos||[];p.photos.splice(idx,1);savePlants();openDialog(plantDetails(p));}return;}
 if(action==='diagnose-plant'){diagnosePlant(id);return;}
 if(action==='identify-plant'){identifyPlant();return;}
 if(action==='measure-light'){measureLight();return;}
 if(action==='capture-light')return;
 if(action==='export'){const blob=new Blob([JSON.stringify(plants,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='plantaura-collection.json';a.click();URL.revokeObjectURL(url);return;}
 if(action==='clear-all'){if(!confirm('Точно удалить всю коллекцию?'))return;plants=[];savePlants();render();showToast('Коллекция очищена');}
}
function bind(){
 app.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{activeTab=b.dataset.tab;catalogLimit=24;render();window.scrollTo(0,0);}));

 document.querySelector('#catalog-search')?.addEventListener('input',()=>{catalogLimit=24;drawCatalog();});
 document.querySelector('#catalog-category')?.addEventListener('change',()=>{catalogLimit=24;drawCatalog();});
 document.querySelector('#plant-photo')?.addEventListener('change',e=>preparePlantPhoto(e.target.files?.[0]));
}
function savePlantHealthKey(){const key=document.querySelector('#plant-health-key')?.value.trim();if(!key){showToast('Вставь ключ Kindwise Plant.health');return;}settings.plantHealthApiKey=key;saveSettings();render();showToast('Ключ диагностики сохранён');}
async function compressHealthPhoto(file){const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});const img=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=data;});const scale=Math.min(1,1000/Math.max(img.width,img.height));const canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',0.72);}
async function addHealthPhotos(id,files){const p=plants.find(x=>x.id===Number(id));if(!p||!files?.length)return;p.photos=p.photos||[];const remaining=5-p.photos.length;if(remaining<=0){showToast('В карточке уже максимум 5 фото');return;}try{for(const file of Array.from(files).slice(0,remaining)){if(file.type.startsWith('image/')&&file.size<=18*1024*1024)p.photos.push(await compressHealthPhoto(file));}savePlants();openDialog(plantDetails(p));showToast('Фотографии сохранены в карточке');}catch(e){showToast('Не удалось обработать фото');}}
function renderHealthAssessment(a){const r=a.result||{},healthy=r.is_healthy||{},suggestions=r.disease?.suggestions||[];const pct=typeof healthy.probability==='number'?Math.round(healthy.probability*100):null;const status=healthy.binary===true?'Признаки болезни не обнаружены':healthy.binary===false?'Обнаружены признаки проблемы со здоровьем':'Не удалось уверенно оценить состояние';return '<div class="health-report"><b>'+esc(status)+'</b>'+(pct!==null?'<span>Уверенность оценки: '+pct+'%</span>':'')+'<small>Обследование: '+esc(a.date||'')+'</small>'+(suggestions.length?'<h4>Возможные причины</h4>'+suggestions.slice(0,5).map(s=>{const d=s.details||{},t=d.treatment||{};const lines=[...(t.biological||[]),...(t.chemical||[]),...(t.prevention||[])];return '<article class="disease-item"><b>'+esc(d.local_name||s.name||'Возможная проблема')+'</b><span>Вероятность: '+Math.round((s.probability||0)*100)+'%</span>'+(d.description?'<p>'+esc(d.description)+'</p>':'')+(lines.length?'<h5>Что делать</h5><ul>'+lines.slice(0,7).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<p>Подробные рекомендации для этого класса не предоставлены сервисом.</p>')+'</article>';}).join(''):'<p>Сервис не выделил конкретную болезнь. Повтори фото при хорошем освещении и сними проблемный участок крупнее.</p>')+'<p class="hint">Это вероятностная оценка по фото, а не лабораторный диагноз. Не применяй препараты только на основании одного результата.</p></div>';}
async function diagnosePlant(id){const p=plants.find(x=>x.id===Number(id));if(!p)return;if(!settings.plantHealthApiKey){showToast('Добавь отдельный ключ Plant.health в Настройках');return;}if(!p.photos?.length){showToast('Сначала добавь фотографии растения');return;}const btn=document.querySelector('[data-action="diagnose-plant"][data-id="'+id+'"]');if(btn){btn.disabled=true;btn.textContent='Проверяю состояние…';}try{const body={images:p.photos.slice(0,5),details:['description','treatment'],language:'en'};const response=await fetch('https://api.plant.id/v3/health_assessment',{method:'POST',headers:{'Content-Type':'application/json','Api-Key':settings.plantHealthApiKey},body:JSON.stringify(body)});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.message||data.error||('Kindwise API: '+response.status));p.healthAssessment={date:new Date().toLocaleString('ru-RU'),result:data.result||data};savePlants();openDialog(plantDetails(p));showToast('Обследование завершено');}catch(e){let msg=e.message||'Ошибка диагностики';if(/Failed to fetch|NetworkError|CORS/i.test(msg))msg='Запрос заблокирован CORS. Проверь Authorized domains для https://localhost и включи Expose my API key в кабинете Kindwise.';else if(/401|403/.test(msg))msg='Ключ Kindwise недействителен или не имеет доступа к Plant.health.';else if(/402|credit/i.test(msg))msg='Недостаточно кредитов Kindwise для диагностики.';showToast(msg);if(btn){btn.disabled=false;btn.textContent='Проверить здоровье по фото';}}}
function savePlantNetKey(){
 const key=document.querySelector('#plantnet-key').value.trim();
 if(!key){showToast('Вставь ключ Pl@ntNet API');return;}
 settings.plantnetApiKey=key;saveSettings();render();showToast('Ключ распознавания сохранён');
}
async function preparePlantPhoto(file){
 if(!file||!file.type.startsWith('image/')){showToast('Выбери файл изображения');return;}
 if(file.size>18*1024*1024){showToast('Фото слишком большое. Максимум 18 МБ.');return;}
 try{
  const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
  const img=await new Promise((resolve,reject)=>{const el=new Image();el.onload=()=>resolve(el);el.onerror=reject;el.src=data;});
  const scale=Math.min(1,1600/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
  pendingImage={dataUrl:canvas.toDataURL('image/jpeg',0.88),name:file.name};
  const preview=document.querySelector('#image-preview');if(preview)preview.innerHTML='<div class="photo-preview-card"><img src="'+pendingImage.dataUrl+'" alt="Предпросмотр"><span>'+esc(file.name)+'</span><button type="button" class="secondary" data-action="remove-photo">Убрать фото</button></div>';
  const button=document.querySelector('#identify-submit');if(button)button.disabled=false;showToast('Фото готово к распознаванию');
 }catch(err){showToast('Не удалось открыть изображение');}
}
async function identifyPlant(){
 if(!pendingImage){showToast('Сначала добавь фото');return;}
 if(!settings.plantnetApiKey){showToast('Добавь ключ Pl@ntNet в Настройках');activeTab='settings';render();return;}
 const button=document.querySelector('#identify-submit'),results=document.querySelector('#identify-results');
 if(button){button.disabled=true;button.textContent='Определяю…';}if(results)results.innerHTML='<div class="empty">Анализирую изображение…</div>';
 try{
  const blob=await (await fetch(pendingImage.dataUrl)).blob();const form=new FormData();form.append('images',blob,'plant.jpg');form.append('organs','auto');
  const endpoint='https://my-api.plantnet.org/v2/identify/all?api-key='+encodeURIComponent(settings.plantnetApiKey)+'&nb-results=5';
  const response=await fetch(endpoint,{method:'POST',body:form});
  const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.message||data.error||('Ошибка сервиса: '+response.status));
  const items=(data.results||[]).slice(0,5);if(!items.length)throw new Error('Растение не распознано. Попробуй другое фото.');
  const html=items.map((r,i)=>{const species=r.species||{};const latin=species.scientificNameWithoutAuthor||species.scientificName||'Неизвестный вид';const common=(species.commonNames||[]).slice(0,3).join(', ');const score=Math.round((r.score||0)*100);const match=catalog.find(x=>String(x.scientific||'').toLowerCase()===latin.toLowerCase());return '<article class="identify-result"><b>'+(i+1)+'. '+esc(common||latin)+'</b><i>'+esc(latin)+'</i><span>'+esc(species.family?.scientificName||'')+' · совпадение '+score+'%</span>'+(match?'<button class="secondary" data-action="catalog-details" data-id="'+esc(match.id)+'">Открыть карточку</button>':'')+'</article>';}).join('');
  results.innerHTML='<h2>Возможные совпадения</h2>'+html+'<p class="hint">Сравни несколько признаков: оценка сервиса не является гарантией.</p>';
 }catch(err){let message=err.message||'Ошибка распознавания';if(/CORS|Origin not allowed|Failed to fetch|NetworkError/i.test(message)){message='Pl@ntNet заблокировал запрос по CORS. В настройках API-ключа включи “Expose my API key” и добавь https://localhost в Authorized domains для Android APK, а https://jilinane.github.io — для веб-версии. Сохрани настройки ключа и попробуй снова.';}if(results)results.innerHTML='<div class="empty">'+esc(message)+'</div>';}
 finally{const b=document.querySelector('#identify-submit');if(b){b.disabled=!pendingImage;b.textContent='Распознать растение';}}
}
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
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const action=b.dataset.action;if(action==='close-camera'){closeCamera();return;}if(action==='capture-light')return;handleAction(action,b.dataset.id,b.dataset.index);});
document.addEventListener('change',e=>{if(e.target.matches('[data-health-photo-input]'))addHealthPhotos(e.target.dataset.healthPhotoInput,e.target.files);if(e.target.id==='manual-light'){settings.brightnessLabel=e.target.value;settings.brightnessLux=null;saveSettings();const r=document.querySelector('#brightness-result');if(r)r.innerHTML='<b>'+esc(settings.brightnessLabel)+'</b><small>Выбрано вручную</small>'; }if(e.target.id==='theme-mode'){settings.theme=e.target.value;saveSettings();document.documentElement.dataset.theme=settings.theme;showToast('Тема оформления изменена');}if(e.target.id==='season-mode'){settings.seasonMode=e.target.value;saveSettings();render();showToast('Сезон обновлён: '+seasonNames[season()]);window.scrollTo(0,0);}});
if(location.protocol==='https:'&&'serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));}
render();
