import './style.css';
import catalogData from './catalog.json';
const catalog = catalogData.plants;

const starterPlants = [
  { id: 1, name: 'Монстера', species: 'Monstera deliciosa', location: 'Гостиная', interval: 7, lastWatered: daysAgo(5), emoji: '🌿' },
  { id: 2, name: 'Фикус', species: 'Ficus elastica', location: 'Спальня', interval: 9, lastWatered: daysAgo(8), emoji: '🪴' },
  { id: 3, name: 'Калатея', species: 'Calathea', location: 'Кухня', interval: 5, lastWatered: daysAgo(3), emoji: '🍃' }
];

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

const saved = localStorage.getItem('plantaura-plants');
let plants = saved ? JSON.parse(saved) : starterPlants;
const app = document.querySelector('#app');

function save() {
  localStorage.setItem('plantaura-plants', JSON.stringify(plants));
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function localDate(dateString) {
  const date = new Date(dateString + 'T12:00:00');
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function daysSince(dateString) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const then = new Date(dateString + 'T00:00:00');
  return Math.floor((today - then) / 86400000);
}

function needsWater(plant) {
  return daysSince(plant.lastWatered) >= Number(plant.interval);
}

function render() {
  const due = plants.filter(needsWater).length;
  app.innerHTML = `
    <header class="topbar">
      <div class="brand-mark">✿</div>
      <div><div class="brand">PlantAura</div><div class="tagline">ТВОЙ ЗЕЛЁНЫЙ МИР</div></div>
      <div class="top-spacer"></div><div class="avatar">🌱</div>
    </header>
    <main>
      <section class="welcome">
        <p class="eyebrow">ПОНЕДЕЛЬНИК · ВАШ САД</p>
        <h1>Растения<br><span>счастливы?</span></h1>
        <p class="muted">Немного заботы — и они ответят красотой.</p>
        <div class="summary">
          <div><strong>${plants.length}</strong><span>растений</span></div>
          <div class="summary-divider"></div>
          <div><strong>${due}</strong><span>нуждаются в поливе</span></div>
          <div class="summary-icon">💧</div>
        </div>
      </section>
      <section class="section-head">
        <div><p class="eyebrow">ВАША КОЛЛЕКЦИЯ</p><h2>Мои растения</h2></div>
        <button class="add-button" id="add-open" aria-label="Добавить растение">＋</button>
      </section>
      <section class="catalog-panel">
        <div class="catalog-heading"><div><p class="eyebrow">СПРАВОЧНИК</p><h2>Каталог растений <span>500</span></h2></div></div>
        <input id="catalog-search" class="catalog-search" type="search" placeholder="Найти растение или латинское название…" autocomplete="off">
        <div id="catalog-results" class="catalog-results"></div>
      </section>
      <section class="plant-list">
        ${plants.length ? plants.map(plant => {
          const overdue = needsWater(plant);
          const elapsed = daysSince(plant.lastWatered);
          return `<article class="plant-card">
            <div class="plant-emoji">${escapeHtml(plant.emoji || '🌿')}</div>
            <div class="plant-info">
              <h3>${escapeHtml(plant.name)}</h3>
              <p class="species">${escapeHtml(plant.species || 'Комнатное растение')}</p>
              <p class="plant-meta">⌖ ${escapeHtml(plant.location || 'Мой дом')}</p>
              <span class="status ${overdue ? 'status-due' : 'status-ok'}">${overdue ? '● Пора полить' : '● Всё хорошо'}</span>
            </div>
            <div class="plant-action">
              <span class="days">${elapsed} дн.</span>
              <button class="water-button" data-water="${plant.id}">${overdue ? 'Полить' : 'Готово'}</button>
            </div>
          </article>`;
        }).join('') : '<div class="empty">Пока здесь пусто. Добавьте своё первое растение 🌱</div>'}
      </section>
      <section class="tip"><div class="tip-icon">☀️</div><div><b>Маленький совет</b><p>Проверяйте влажность почвы перед поливом. График — подсказка, а не строгoe правило.</p></div></section>
    </main>
    <nav class="bottom-nav"><span class="nav-active">⌂<small>Мой сад</small></span><span>▦<small>Уход</small></span><span>✧<small>Советы</small></span><span>◉<small>Профиль</small></span></nav>
    <dialog id="plant-dialog">
      <form id="plant-form">
        <div class="dialog-head"><h2>Новое растение</h2><button type="button" class="close" id="close-dialog">×</button></div>
        <label>Название<input name="name" required maxlength="40" placeholder="Например, Монстера"></label>
        <label>Вид<input name="species" maxlength="60" placeholder="Вид растения"></label>
        <label>Где стоит?<input name="location" maxlength="40" placeholder="Гостиная"></label>
        <label>Поливать каждые (дней)<input name="interval" type="number" min="1" max="60" value="7" required></label>
        <button class="primary" type="submit">Добавить растение</button>
      </form>
    </dialog>
  `;

  const search = document.querySelector('#catalog-search');
  const results = document.querySelector('#catalog-results');
  function drawCatalog(query = '') {
    const q = query.trim().toLocaleLowerCase('ru');
    const matches = catalog.filter(item => !q || [item.name, item.scientific, item.category, item.description].join(' ').toLocaleLowerCase('ru').includes(q)).slice(0, 8);
    results.innerHTML = matches.length ? matches.map(item => `
      <button class="catalog-result" data-catalog="${escapeHtml(item.id)}">
        <span class="catalog-leaf">🌿</span><span class="catalog-result-info"><b>${escapeHtml(item.name)}</b><small>${escapeHtml(item.scientific)}</small></span><span class="catalog-plus">＋</span>
      </button>`).join('') : '<p class="catalog-empty">Ничего не найдено. Попробуйте другое название.</p>';
    results.querySelectorAll('[data-catalog]').forEach(button => button.addEventListener('click', () => {
      const item = catalog.find(entry => entry.id === button.dataset.catalog);
      if (!item || plants.some(plant => plant.catalogId === item.id)) return;
      plants.unshift({
        id: Date.now(),
        catalogId: item.id,
        name: item.name,
        species: item.scientific,
        location: 'Мой дом',
        interval: Number(item.interval) || 7,
        lastWatered: daysAgo(0),
        emoji: '🌱'
      });
      save();
      render();
    }));
  }
  drawCatalog();
  search.addEventListener('input', () => drawCatalog(search.value));

  document.querySelector('#add-open').addEventListener('click', () => document.querySelector('#plant-dialog').showModal());
  document.querySelector('#close-dialog').addEventListener('click', () => document.querySelector('#plant-dialog').close());
  document.querySelector('#plant-form').addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    plants.unshift({
      id: Date.now(),
      name: data.get('name').trim(),
      species: data.get('species').trim(),
      location: data.get('location').trim(),
      interval: Number(data.get('interval')),
      lastWatered: daysAgo(0),
      emoji: '🌱'
    });
    save();
    render();
  });
  document.querySelectorAll('[data-water]').forEach(button => {
    button.addEventListener('click', () => {
      const plant = plants.find(item => item.id === Number(button.dataset.water));
      if (!plant) return;
      plant.lastWatered = daysAgo(0);
      save();
      render();
    });
  });
}

render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
