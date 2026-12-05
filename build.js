/**
 * Сборка коммерческих предложений.
 *
 * Читает clients/*.json, подставляет значения в template.html
 * и кладёт результат в <slug>/index.html вместе с логотипами.
 *
 * Запуск:  node build.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const CLIENTS = path.join(ROOT, 'clients');
const TEMPLATE = path.join(ROOT, 'template.html');
const ASSETS = path.join(ROOT, 'assets');

const tpl = fs.readFileSync(TEMPLATE, 'utf8');

// поля, без которых КП не собрать
const REQUIRED = ['slug', 'title', 'cityLine', 'h1Query', 'h1Tail', 'lead', 'hook', 'company', 'price'];


/* ============================================================
   Типографика: висячие союзы и предлоги не должны оставаться
   в конце строки — приклеиваем их неразрывным пробелом к слову.
   Правим только текст, не разметку и не скрипты.
   ============================================================ */
const SHORT_WORDS = 'а|без|бы|в|во|всё|где|да|для|до|же|за|и|из|к|как|ко|ли|на|над|не|ни|но|о|об|от|по|под|при|про|с|со|то|у|что|чтобы|или|через';

function fixText(s) {
  // предлог или союз + следующее слово.
  // Проход повторяем: замена съедает пробел, и без повтора цепочка
  // «а не «поищите»» склеивалась бы только на одно звено.
  var re = new RegExp('(^|[\\s(«„"\'])((?:' + SHORT_WORDS + '))[ \\t\\r\\n]+', 'gi');
  var prev;
  do {
    prev = s;
    s = s.replace(re, function (m, pre, w) { return pre + w + '\u00A0'; });
  } while (s !== prev);
  // число + слово: «20 секунд», «250+ позиций», «10 дней»
  s = s.replace(/(\d[+\u00A0]?%?)\s+(?=[А-Яа-яЁё])/g, '$1\u00A0');
  // разряды числа: «95 000»
  s = s.replace(/(\d)\s(\d{3})\b/g, '$1\u00A0$2');
  return s;
}

function typograph(html) {
  return html
    .split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>)/gi)
    .map(function (chunk, i) { return i % 2 ? chunk : fixText(chunk); })
    .join('');
}
function fail(msg) {
  console.error('✗ ' + msg);
  process.exitCode = 1;
}

function tokens(c) {
  return {
    TITLE: c.title,
    DESC: c.desc || '',
    OG_TITLE: c.ogTitle || c.title,
    OG_DESC: c.ogDesc || c.desc || '',
    CITY_LINE: c.cityLine,
    H1_BEFORE: c.h1Before || 'По запросу ',
    H1_QUERY: c.h1Query,
    H1_TAIL: c.h1Tail,
    LEAD: c.lead,
    HOOK: c.hook,
    COMPANY: c.company,
    BRAND: c.brand || c.company.replace(/^Магазин\s*/i, ''),
    PRICE: c.price,
    CITY: c.city || '',
    SOURCE: c.source || '',
    CATALOG_SIZE: c.catalogSize || String((c.catalog || []).length),
    CATALOG_JSON: JSON.stringify(c.catalog || [])
  };
}

const files = fs.readdirSync(CLIENTS).filter(f => f.endsWith('.json') && !f.startsWith('_'));
if (!files.length) {
  console.log('нет клиентов в clients/ — нечего собирать');
}

let built = 0;
for (const file of files) {
  const c = JSON.parse(fs.readFileSync(path.join(CLIENTS, file), 'utf8'));

  const missing = REQUIRED.filter(k => !c[k]);
  if (missing.length) { fail(`${file}: нет полей ${missing.join(', ')}`); continue; }
  if (!/^[a-z0-9-]+$/.test(c.slug)) { fail(`${file}: slug — только строчные латинские буквы, цифры и дефис`); continue; }
  if (!Array.isArray(c.catalog) || !c.catalog.length) { fail(`${file}: пустой catalog`); continue; }

  let html = typograph(tpl);
  for (const [key, value] of Object.entries(tokens(c))) {
    html = html.split('{{' + key + '}}').join(String(value));
  }

  const left = html.match(/\{\{[A-Z_]+\}\}/g);
  if (left) { fail(`${file}: не подставлены ${[...new Set(left)].join(', ')}`); continue; }

  const outDir = path.join(ROOT, c.slug);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), html);

  // логотипы кладём рядом: адреса относительные, а страница живёт в подпапке
  for (const asset of fs.readdirSync(ASSETS)) {
    fs.copyFileSync(path.join(ASSETS, asset), path.join(outDir, asset));
  }

  built++;
  console.log(`✓ ${c.slug}/index.html — ${(html.length / 1024).toFixed(1)} КБ`);
}

console.log(`собрано: ${built} из ${files.length}`);

