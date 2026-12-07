import { chromium } from '@playwright/test';
const S='/tmp/claude-1000/s/314196595366/scratchpad/';
const b = await chromium.launch();
for (const scheme of ['light','dark']) {
const p = await b.newPage({ viewport:{width:1440,height:1000}, colorScheme: scheme });
const errs=[]; p.on('pageerror', e=>errs.push(e.message));
await p.goto('http://localhost:3001/', { waitUntil: 'networkidle' });
await p.waitForSelector('#demo .blockcn-editor');
await p.evaluate(() => { document.documentElement.style.scrollBehavior='auto'; document.querySelector('#demo').scrollIntoView({block:'center'}); document.documentElement.style.scrollBehavior=''; });
await p.waitForTimeout(300);
const m = () => p.evaluate(() => {
  const d = document.querySelector('#demo'), pm = d.querySelector('.blockcn-editor'), win = pm.closest('.overflow-clip');
  const r = x => Math.round(x.getBoundingClientRect().height);
  return { demo: r(d), window: r(win), pm: r(pm), demoScroll: d.scrollTop, winScroll: win.scrollTop, scrollY, lastBottom: Math.round(pm.lastElementChild.getBoundingClientRect().bottom), winBottom: Math.round(win.getBoundingClientRect().bottom), notice: !!d.querySelector('[data-hero-overflow-notice]') };
});
console.log(scheme, 'initial', await m());
await p.screenshot({ path: S+`hero-${scheme}-initial.png`, clip: await p.locator('#demo').boundingBox() });
await p.click('#demo .blockcn-editor blockquote p'); await p.keyboard.press('End');
for (let i=0;i<14;i++){ await p.keyboard.press('Enter'); await p.keyboard.type('Line '+i); }
await p.waitForTimeout(400);
console.log(scheme, 'after typing', await m());
await p.screenshot({ path: S+`hero-${scheme}-overflow.png`, clip: await p.locator('#demo').boundingBox() });
for (let i=0;i<60;i++) await p.keyboard.press('Control+z');
await p.waitForTimeout(400);
console.log(scheme, 'after undo', await m(), errs);
}
await b.close();
