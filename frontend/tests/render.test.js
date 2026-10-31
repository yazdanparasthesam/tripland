/** Render the actual production bundle and catch browser-side component errors. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM, VirtualConsole } from 'jsdom';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const wait = () => new Promise((resolve) => setTimeout(resolve, 100));

test('production bundle renders the planner, date picker and guest theme selector', async () => {
  const html = await readFile(join(root, 'dist/index.html'), 'utf8');
  const asset = html.match(/src="(\/assets\/[^" ]+\.js)"/);
  assert.ok(asset, 'production JavaScript asset exists');
  const script = await readFile(join(root, 'dist', asset[1]), 'utf8');
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (error) => errors.push(error));
  virtualConsole.on('error', (...args) => errors.push(args.join(' ')));
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole,
  });
  const { window } = dom;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const requests = [];
  window.fetch = async (url, options) => {
    if (url === '/api/route') {
      requests.push(JSON.parse(options.body));
      return { ok: true, json: async () => ({ distance_m: 1000, duration_s: 300, polylines: [], instructions: [] }) };
    }
    return { ok: false };
  };
  Object.defineProperty(window.navigator, 'geolocation', { value: { getCurrentPosition(success) { success({ coords: { latitude: 35.7, longitude: 51.4 } }); } }, configurable: true });
  // jsdom evaluates scripts rather than ES modules. Neutralize module-only syntax;
  // the lazy map import may fail in jsdom, which the map component handles.
  const executable = script.replaceAll('import.meta.resolve', 'undefined').replaceAll('import.meta.url', JSON.stringify('http://localhost' + asset[1])).replace(/export\s*\{[^}]*\};?\s*$/, '');
  window.eval(executable);
  await wait();
  assert.match(window.document.body.textContent, /سفر بعدی‌ات رو بساز/);
  const foodButton = window.document.querySelector('.food-shortcut');
  assert.ok(foodButton, 'food-travel shortcut is visible');
  foodButton.click();
  await wait();
  assert.equal(foodButton.getAttribute('aria-pressed'), 'true');
  assert.equal([...window.document.querySelectorAll('select')].some((select) => select.value === 'شکم‌چرانی'), true);
  const expand = window.document.querySelector('[aria-controls="destination-list"]');
  assert.equal(expand.getAttribute('aria-expanded'), 'false');
  assert.equal(window.document.querySelectorAll('.destination-item').length, 3);
  expand.click();
  await wait();
  assert.equal(expand.getAttribute('aria-expanded'), 'true');
  assert.equal(window.document.querySelectorAll('.destination-item').length, 31);
  window.document.querySelector('[aria-label="انتخاب استان خراسان رضوی، مرکز مشهد"]').click();
  await wait();
  assert.equal(window.document.querySelector('[aria-label="انتخاب استان خراسان رضوی، مرکز مشهد"]').getAttribute('aria-pressed'), 'true');
  window.document.querySelector('[aria-label="انتخاب استان اصفهان، مرکز اصفهان"]').click();
  expand.click();
  await wait();
  assert.equal(window.document.querySelectorAll('.destination-item').length, 3);
  const date = window.document.querySelector('input[placeholder="انتخاب تاریخ رفت"]');
  assert.ok(date, 'departure date input is present');
  date.focus();
  await wait();
  assert.ok(window.document.querySelector('.rmdp-calendar'), 'Persian calendar opens');
  const theme = window.document.querySelector('select[aria-label="تغییر ظاهر برنامه"]');
  assert.ok(theme, 'theme selector is present');
  theme.value = 'dark';
  theme.dispatchEvent(new window.Event('change', { bubbles: true }));
  await wait();
  assert.equal(window.document.documentElement.dataset.theme, 'dark');
  const locationButton = [...window.document.querySelectorAll('button')].find((button) => button.textContent.includes('استفاده از موقعیت فعلی من'));
  assert.ok(locationButton, 'location is an explicit user action');
  locationButton.click();
  await wait();
  assert.match(window.document.body.textContent, /مسیر موقعیت فعلی شما به اصفهان/);
  const link = [...window.document.querySelectorAll('a')].find((item) => item.textContent.includes('باز کردن مسیر در نشان'));
  assert.match(link.href, /origin=35.7,51.4/);
  const routeButton = [...window.document.querySelectorAll('button')].find((button) => button.textContent.includes('دریافت مسیر و زمان از نشان'));
  routeButton.click();
  await wait();
  assert.deepEqual(requests[0].origin, { lat: 35.7, lng: 51.4 });
  assert.equal(window.localStorage.getItem('tripland-saved'), '[]', 'precise location is not persisted');
  assert.match(window.document.body.textContent, /تصاویر و نظرهای مکان/);
  const text = window.document.querySelector('#place-comment');
  const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
  valueSetter.call(text, 'تجربه محلی من');
  text.dispatchEvent(new window.Event('input', { bubbles: true }));
  await wait();
  text.closest('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await wait();
  assert.match(window.document.querySelector('.community-comments').textContent, /تجربه محلی من/);
  const imageInput = window.document.querySelector('input[type=file]');
  Object.defineProperty(imageInput, 'files', { value: [new window.File(['image'], 'image.png', { type: 'image/png' })], configurable: true });
  imageInput.dispatchEvent(new window.Event('change', { bubbles: true }));
  await wait();
  assert.equal(window.document.querySelectorAll('.community-gallery img').length, 1);
  assert.ok(window.localStorage.getItem('tripland-place-v1:32.6546,51.6680'), 'local place content is saved');
  assert.deepEqual(errors, []);
  dom.window.close();
});
