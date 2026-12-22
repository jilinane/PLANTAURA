import './style.css';
import catalogData from './catalog.json';

const catalog = catalogData.plants;
const starterPlants = [
  { id: 1, name: 'Монстера', species: 'Monstera deliciosa', location: 'Гостиная', interval: 7, lastWatered: daysAgo(5), emoji: '🌿' },
  { id: 2, name: 'Фикус каучуконосный', species: 'Ficus elastica', location: 'Спальня', interval: 9, lastWatered: daysAgo(8), emoji: '🪴' },
  { id: 3, name: 'Калатея', species: 'Calathea', location: 'Кухня', interval: 5, lastWatered: daysAgo(3), emoji: '🍃' }
];

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.getFullYear() + '-' + String(date.getMonth()+1).padStart(2,'0') + '-' + String(date.getDate()).padStart(2,'0');
}
const saved = localStorage.getItem('plantaura-plants');
let plants = starterPlants;
try { if (saved) { const parsed = JSON.parse(saved); if (Array.isArray(parsed)) plants = parsed; } } catch { localStorage.removeItem('plantaura-plants'); }
const app = document.querySelector('#app');
let activeTab = 'garden';
let selectedCatalogItem = null;
let catalogLimit = 12;

function save() { localStorage.setItem('plantaura-plants', JSON.stringify(plants)); }
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function daysSince(dateString) {
  const today = new Date(); today.setHours(0,0,0,0);
  const then = new Date(dateString + 'T00:00:00');
  return Math.max(0, Math.floor((today - then) / 86400000));
}
function needsWater(plant) { return daysSince(plant.lastWatered) >= Number(plant.interval || 7); }
function currentSeason() {
  const m = new Date().getMonth()+1;
  return m>=3&&m<=5?'весна':m>=6&&m<=8?'лето':m>=9&&m<=11?'осень':'зима';
}
function intervalFor(item) {
  const season=currentSeason();
  return Number(item[season==='весна'?'spring':season==='лето'?'summer':season==='осень'?'fall':'winter'] || item.interval || 7);
}
function catalogForPlant(plant) { return catalog.find(item => item.id === plant.catalogId); }
function render() {
  const due=plants.filter(needsWater).length;
  const today=new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
  app.innerHTML=`
    <header class="topbar"><div class="brand-mark">✿</div><div><div class="brand">PlantAura</div><div class="tagline">ВАШ ЗЕЛЁНЫЙ МИР</div></div><div class="top-spacer"></div><div class="avatar">🌱</div></header>
    <main>
      <section class="welcome"><p class="eyebrow">${escapeHtml(today.toLocaleUpperCase('ru-RU'))} · ВАШ САД</p><h1>Растения<br><span>счастливы?</span></h1><p class="muted">Забота каждый день — здоровый и красивый сад.</p>
        <div class="summary"><div><strong>${plants.length}</strong><span>в коллекции</span></div><div class="summary-divider"></div><div><strong>${due}</strong><span>нуждаются в поливе</span></div><div class="summary-icon">💧</div></div>
      </section>
      <section class="section-head"><div><p class="eyebrow">ВАША КОЛЛЕКЦИЯ</p><h2>Мои растения</h2></div><button class="add-button" id="add-open" aria-label="Добавить растение">＋</button></section>
      <section class="plant-list">
        ${plants.length?plants.map(plant=>{
          const overdue=needsWater(plant),elapsed=daysSince(plant.lastWatered),item=catalogForPlant(plant);
          return `<article class="plant-card"><button class="plant-main" data-details="${escapeHtml(plant.catalogId||'')}" data-plant="${plant.id}"><span class="plant-emoji">${escapeHtml(plant.emoji||'🌿')}</span><span class="plant-info"><b>${escapeHtml(plant.name)}</b><small class="species">${escapeHtml(plant.species||'Комнатное растение')}</small><small class="plant-meta">⌖ ${escapeHtml(plant.location||'Мой дом')}</small><small class="status ${overdue?'status-due':'status-ok'}">${overdue?'● Пора проверить почву':'● Полив отмечен'}</small></span></button><div class="plant-action"><span class="days">${elapsed} дн. назад</span><button class="water-button" data-water="${plant.id}">Полил(а)</button><button class="more-button" data-care="${plant.id}">Уход</button></div></article>`;
        }).join(''):'<div class="empty">Коллекция пока пуста. Найдите растение в справочнике ниже 🌱</div>'}
      </section>
      <section class="catalog-panel"><div class="catalog-heading"><div><p class="eyebrow">БОТАНИЧЕСКИЙ СПРАВОЧНИК</p><h2>Каталог растений <span>500</span></h2></div></div>
        <input id="catalog-search" class="catalog-search" type="search" placeholder="Поиск по русскому или латинскому названию…" autocomplete="off">
        <div class="catalog-filters"><select id="catalog-category" aria-label="Категория"><option value="">Все категории</option>${[...new Set(catalog.map(x=>x.category))].sort((a,b)=>a.localeCompare(b,'ru')).map(x=>`<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join('')}</select></div>
        <div id="catalog-count" class="catalog-count">500 растений в справочнике</div><div id="catalog-results" class="catalog-results"></div>
      </section>
      <section class="tip"><div class="tip-icon">☀️</div><div><b>Важно помнить</b><p>График полива — ориентир. Перед каждым поливом проверяйте влажность грунта и учитывайте сезон, температуру и размер горшка.</p></div></section>
    </main>
    <nav class="bottom-nav"><button class="${activeTab==='garden'?'nav-active':''}" data-tab="garden">⌂<small>Мой сад</small></button><button class="${activeTab==='catalog'?'nav-active':''}" data-tab="catalog">▦<small>Каталог</small></button><button class="${activeTab==='care'?'nav-active':''}" data-tab="care">♡<small>Уход</small></button><button class="${activeTab==='about'?'nav-active':''}" data-tab="about">ⓘ<small>О приложении</small></button></nav>
    <dialog id="plant-dialog"><form id="plant-form"><div class="dialog-head"><h2>Новое растение</h2><button type="button" class="close" id="close-dialog">×</button></div>
      <label>Название<input name="name" required maxlength="60" placeholder="Например, Монстера"></label><label>Латинское название<input name="species" maxlength="80" placeholder="Monstera deliciosa"></label><label>Где стоит растение?<input name="location" maxlength="40" placeholder="Гостиная"></label><label>Интервал проверки полива, дней<input name="interval" type="number" min="1" max="60" value="7" required></label><button class="primary" type="submit">Добавить в мой сад</button></form></dialog>
    <dialog id="details-dialog"><div id="details-content"></div></dialog>
    <dialog id="care-dialog"><div id="care-content"></div></dialog>
    <dialog id="info-dialog"><div class="dialog-head"><h2>О PlantAura</h2><button class="close" data-close="info-dialog">×</button></div><p>PlantAura помогает вести домашнюю коллекцию, помнить о проверке почвы и находить сведения об уходе за растениями.</p><p class="muted">Справочник содержит 500 растений. Информация носит справочный характер и не заменяет рекомендации ботаника или ветеринарного специалиста.</p></dialog>
  `;
  bindEvents();
  drawCatalog();
}
function drawCatalog() {
  const search=document.querySelector('#catalog-search'); if(!search)return;
  const category=document.querySelector('#catalog-category');
  const results=document.querySelector('#catalog-results');
  const count=document.querySelector('#catalog-count');
  const q=search.value.trim().toLocaleLowerCase('ru');
  const cat=category.value;
  const matches=catalog.filter(item=>(!cat||item.category===cat)&&(!q||[item.name,item.scientific,item.category].join(' ').toLocaleLowerCase('ru').includes(q)));
  count.textContent=`Найдено: ${matches.length} из ${catalog.length}`;
  results.innerHTML=matches.slice(0,catalogLimit).map(item=>{
    const added=plants.some(p=>p.catalogId===item.id);
    return `<article class="catalog-result"><button class="catalog-open" data-open-catalog="${escapeHtml(item.id)}"><span class="catalog-leaf">🌿</span><span class="catalog-result-info"><b>${escapeHtml(item.name)}</b><small>${escapeHtml(item.scientific)}</small><small class="catalog-category">${escapeHtml(item.category)}</small></span></button><button class="catalog-plus" data-add-catalog="${escapeHtml(item.id)}" ${added?'disabled':''}>${added?'✓':'＋'}</button></article>`;
  }).join('')||'<p class="catalog-empty">Ничего не найдено. Попробуйте другое название.</p>';
  if(matches.length>catalogLimit) results.insertAdjacentHTML('beforeend', '<button class="show-more" id="catalog-more">Показать ещё растения</button>');
  results.querySelectorAll('[data-open-catalog]').forEach(b=>b.addEventListener('click',()=>showCatalogDetails(b.dataset.openCatalog)));
  results.querySelectorAll('[data-add-catalog]').forEach(b=>b.addEventListener('click',()=>addCatalogPlant(b.dataset.addCatalog)));
  document.querySelector('#catalog-more')?.addEventListener('click',()=>{catalogLimit+=12;drawCatalog();});
}
function addCatalogPlant(id) {
  const item=catalog.find(x=>x.id===id); if(!item||plants.some(p=>p.catalogId===id))return;
  plants.unshift({id:Date.now(),catalogId:id,name:item.name,species:item.scientific,location:'Мой дом',interval:intervalFor(item),lastWatered:daysAgo(0),emoji:'🌱'});
  save();render();
}
function detailsMarkup(item) {
  const toxicity=item.toxicity||'Сведения не указаны';
  return `<div class="dialog-head"><div><p class="eyebrow">КАРТОЧКА РАСТЕНИЯ</p><h2>${escapeHtml(item.name)}</h2></div><button class="close" data-close="details-dialog">×</button></div>
    <p class="latin-name">${escapeHtml(item.scientific)}</p><p>${escapeHtml(item.description)}</p>
    <div class="detail-grid"><div><small>Освещение</small><b>${escapeHtml(item.light)}</b></div><div><small>Влажность воздуха</small><b>${escapeHtml(item.humidity)}</b></div><div><small>Температура</small><b>${escapeHtml(item.temperature?.[0]||18)}–${escapeHtml(item.temperature?.[1]||25)} °C</b></div><div><small>Полив · весна</small><b>примерно раз в ${item.spring} дн.</b></div><div><small>Полив · лето</small><b>примерно раз в ${item.summer} дн.</b></div><div><small>Полив · осень</small><b>примерно раз в ${item.fall} дн.</b></div><div><small>Полив · зима</small><b>примерно раз в ${item.winter} дн.</b></div></div>
    <h3>Рекомендации по уходу</h3><p>${escapeHtml(item.care)}</p><div class="toxicity-note"><b>Осторожно: токсичность</b><p>${escapeHtml(toxicity)}</p>Не позволяйте детям и животным пробовать листья или плоды неизвестного растения.</div>
    <button class="primary" data-add-from-details="${escapeHtml(item.id)}">${plants.some(p=>p.catalogId===item.id)?'Уже в моей коллекции':'Добавить в мой сад'}</button>`;
}
function showCatalogDetails(id) {
  const item=catalog.find(x=>x.id===id);if(!item)return;
  const dialog=document.querySelector('#details-dialog');
  document.querySelector('#details-content').innerHTML=detailsMarkup(item);
  dialog.showModal();
  document.querySelector('[data-add-from-details]')?.addEventListener('click',()=>{addCatalogPlant(id);dialog.close();});
  dialog.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>dialog.close()));
}
function showPlantCare(id) {
  const plant=plants.find(p=>p.id===id);if(!plant)return;
  const item=catalogForPlant(plant);
  const html=item?detailsMarkup(item).replace('data-close="details-dialog"','data-close="care-dialog"'):`<div class="dialog-head"><h2>${escapeHtml(plant.name)}</h2><button class="close" data-close="care-dialog">×</button></div><p>Растение добавлено вручную. Проверьте требования к поливу и освещению по точному ботаническому названию.</p>`;
  document.querySelector('#care-content').innerHTML=html;
  const dialog=document.querySelector('#care-dialog');dialog.showModal();
  dialog.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>dialog.close()));
  dialog.querySelector('[data-add-from-details]')?.remove();
}
function bindEvents() {
  document.querySelector('#catalog-search').addEventListener('input',()=>{catalogLimit=12;drawCatalog();});
  document.querySelector('#catalog-category').addEventListener('change',()=>{catalogLimit=12;drawCatalog();});
  document.querySelector('#add-open').addEventListener('click',()=>document.querySelector('#plant-dialog').showModal());
  document.querySelector('#close-dialog').addEventListener('click',()=>document.querySelector('#plant-dialog').close());
  document.querySelector('#plant-form').addEventListener('submit',event=>{
    event.preventDefault();const data=new FormData(event.currentTarget);
    plants.unshift({id:Date.now(),name:data.get('name').trim(),species:data.get('species').trim(),location:data.get('location').trim(),interval:Number(data.get('interval')),lastWatered:daysAgo(0),emoji:'🌱'});
    save();render();
  });
  document.querySelectorAll('[data-water]').forEach(b=>b.addEventListener('click',()=>{const p=plants.find(x=>x.id===Number(b.dataset.water));if(!p)return;p.lastWatered=daysAgo(0);save();render();}));
  document.querySelectorAll('[data-care]').forEach(b=>b.addEventListener('click',()=>showPlantCare(Number(b.dataset.care))));
  document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{
    activeTab=b.dataset.tab;
    if(activeTab==='catalog'){document.querySelector('.catalog-panel').scrollIntoView({behavior:'smooth'});}
    else if(activeTab==='care'){document.querySelector('.tip').scrollIntoView({behavior:'smooth'});}
    else if(activeTab==='about'){document.querySelector('#info-dialog').showModal();}
    else window.scrollTo({top:0,behavior:'smooth'});
    document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('nav-active',x.dataset.tab===activeTab));
  }));
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>document.getElementById(b.dataset.close)?.close()));
}
render();
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
