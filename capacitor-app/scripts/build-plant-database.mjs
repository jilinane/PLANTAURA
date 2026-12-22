import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const seed = JSON.parse(await fs.readFile(path.join(root, 'src/catalog.json'), 'utf8'));
const target = 20000;
const limit = 1000;
const records = new Map();
for (const plant of seed.plants || []) records.set(String(plant.scientific || plant.id).toLowerCase(), plant);

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
for (let offset = 0; records.size < target && offset < 100000; offset += limit) {
  const url = new URL('https://api.gbif.org/v1/species/search');
  url.searchParams.set('rank', 'SPECIES');
  url.searchParams.set('higherTaxonKey', '7707728'); // Tracheophyta: vascular plants
  url.searchParams.set('status', 'ACCEPTED');
  url.searchParams.set('isExtinct', 'false');
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('offset', String(offset));
  let payload;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch(url, { headers: { 'accept': 'application/json', 'user-agent': 'PlantAura botanical catalogue build' }, signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error(`GBIF HTTP ${response.status}`);
      payload = await response.json();
      break;
    } catch (error) {
      if (attempt === 3) throw error;
      await wait(1000 * (attempt + 1));
    }
  }
  for (const taxon of payload.results || []) {
    if (!taxon.canonicalName || taxon.rank !== 'SPECIES' || (taxon.taxonomicStatus && taxon.taxonomicStatus !== 'ACCEPTED')) continue;
    const scientific = taxon.canonicalName.trim();
    const key = scientific.toLowerCase();
    const vernacular = Array.isArray(taxon.vernacularNames) ? taxon.vernacularNames : [];
    const russianNames = vernacular.filter(n => ['ru', 'rus'].includes(String(n.language || '').toLowerCase())).map(n => n.vernacularName).filter(Boolean);
    const englishNames = vernacular.filter(n => ['en', 'eng'].includes(String(n.language || '').toLowerCase())).map(n => n.vernacularName).filter(Boolean);
    const old = records.get(key);
    if (old) {
      records.set(key, { ...old, scientific, family: old.family || taxon.family || '', gbifKey: taxon.key, commonName: old.commonName || russianNames[0] || englishNames[0] || '', aliases: [...new Set([...(old.aliases || []), ...russianNames, ...englishNames])] });
    } else {
      records.set(key, {
        id: `gbif-${taxon.key}`,
        name: scientific,
        scientific,
        commonName: russianNames[0] || englishNames[0] || '',
        aliases: [...new Set([...russianNames, ...englishNames])],
        category: taxon.family || 'Семейство не указано',
        family: taxon.family || '',
        synonyms: [],
        description: 'Таксономическая запись из GBIF Backbone. Подробный профиль ухода для этого вида ещё не подготовлен.',
        light: 'Нет проверенных данных',
        humidity: 'Нет проверенных данных',
        toxicity: 'Нет проверенных данных',
        toxicityCode: 'unknown',
        temperature: null,
        care: 'Для этого вида пока нет проверенной инструкции по уходу в PlantAura. Не используйте общие значения как видовую рекомендацию.',
        origin: 'GBIF Backbone Taxonomy',
        gbifKey: taxon.key
      });
    }
  }
  if (payload.endOfRecords || !(payload.results || []).length) break;
  console.log(`GBIF page ${Math.floor(offset / limit) + 1}: ${records.size} catalogue entries`);
  await wait(350);
}

const plants = [...records.values()].slice(0, target);
if (plants.length < 20000) {
  throw new Error(`PlantAura database build stopped: only ${plants.length} accepted vascular plant species were retrieved; at least 20,000 are required.`);
}
const output = {
  source: 'PlantAura curated profiles + GBIF Backbone Taxonomy (GBIF API; taxonomy records are not care recommendations)',
  generatedAt: new Date().toISOString(),
  count: plants.length,
  plants
};
await fs.writeFile(path.join(root, 'src/catalog.generated.json'), JSON.stringify(output));
console.log(`PlantAura offline catalogue generated: ${plants.length.toLocaleString()} taxa (${seed.plants.length} curated seed profiles).`);