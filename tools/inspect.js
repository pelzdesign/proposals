/**
 * Быстрый разбор сайта магазина: что удаётся вытащить автоматически.
 * Запуск: node tools/inspect.js https://example.ru/catalog
 */
const url = process.argv[2];
if (!url) { console.error('укажите URL'); process.exit(1); }

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

(async () => {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' });
  const html = await res.text();
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ');

  const prices = [...text.matchAll(/(\d[\d\s]{2,7})\s*(?:₽|руб\.?|рублей)/gi)]
    .map(m => Number(m[1].replace(/\s/g, '')))
    .filter(n => n >= 100 && n <= 200000);

  const onRequest = (text.match(/по\s+запросу/gi) || []).length;
  const cart = /добавить\s+в\s+корзин|оформить\s+заказ|корзина|в\s+корзину/i.test(text);
  const booking = /бронир|забронировать|резерв/i.test(text);
  const catalogWord = /каталог|продукц|товар/i.test(text);

  console.log('URL:        ' + url);
  console.log('HTTP:       ' + res.status + ' (' + html.length + ' символов)');
  console.log('цены:       ' + prices.length + ' шт' + (prices.length ? ', от ' + Math.min(...prices) + ' до ' + Math.max(...prices) : ''));
  console.log('«по запросу»: ' + onRequest);
  console.log('корзина:    ' + (cart ? 'есть' : 'нет'));
  console.log('бронь:      ' + (booking ? 'есть' : 'нет'));
  console.log('каталог:    ' + (catalogWord ? 'похоже, есть' : 'не видно'));
})().catch(e => { console.error('ошибка: ' + e.message); process.exit(1); });
