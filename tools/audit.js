/**
 * Проверка собранных страниц перед публикацией.
 * Запуск: node tools/audit.js
 *
 * Проходит по всем папкам со index.html (кроме корня и служебных)
 * и сообщает о том, что сломается у заказчика.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SKIP = new Set(['assets', 'clients', 'docs', 'tools', 'node_modules']);

const dirs = fs.readdirSync(ROOT, { withFileTypes: true })
  .filter(d => d.isDirectory() && !d.name.startsWith('_') && !d.name.startsWith('.') && !SKIP.has(d.name))
  .map(d => d.name);

if (!dirs.length) {
  console.log('нет собранных страниц — сначала node build.js');
  process.exit(0);
}

let errors = 0;
let warnings = 0;

for (const slug of dirs) {
  const file = path.join(ROOT, slug, 'index.html');
  if (!fs.existsSync(file)) continue;

  const html = fs.readFileSync(file, 'utf8');
  const issues = [];
  const warns = [];

  // 1. незаменённые токены
  const tokens = html.match(/\{\{[A-Z_]+\}\}/g);
  if (tokens) issues.push('не подставлены: ' + [...new Set(tokens)].join(', '));

  // 2. индексация
  if (!/name="robots"\s+content="noindex/.test(html)) issues.push('нет noindex — попадёт в поиск');

  // 3. обязательные блоки
  for (const marker of ['id="quiz"', 'id="booking"', 'id="offer"', 'class="skyline"']) {
    if (!html.includes(marker)) issues.push('нет блока ' + marker);
  }

  // 4. ссылки на мессенджеры
  if (!/data-link="tg"/.test(html)) issues.push('нет ссылки на Telegram');

  // 5. ассеты на месте
  for (const asset of ['logo-compact.svg', 'logo-full.svg', 'logo-mark.svg']) {
    if (!fs.existsSync(path.join(ROOT, slug, asset))) issues.push('нет файла ' + asset);
  }

  // 6. подозрительные дубли в названии
  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  if (/«[^»]*«/.test(html)) warns.push('двойные кавычки в названии — проверить brand/company');
  if (/Магазин\s+.*Магазин/i.test(html)) warns.push('слово «Магазин» дублируется');

  // 7. пустые поля
  if (/<b><\/b>|>\s{0,3}<\/b>/.test(html)) warns.push('пустое значение в разметке');

  const status = issues.length ? '✗' : (warns.length ? '△' : '✓');
  console.log(`${status} ${slug}  (${(html.length / 1024).toFixed(1)} КБ)`);
  console.log(`   title: ${title}`);
  issues.forEach(i => console.log('   ОШИБКА: ' + i));
  warns.forEach(w => console.log('   внимание: ' + w));

  errors += issues.length;
  warnings += warns.length;
}

console.log(`\nитого: страниц ${dirs.length}, ошибок ${errors}, предупреждений ${warnings}`);
process.exit(errors ? 1 : 0);
