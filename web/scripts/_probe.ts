// bun scripts/_probe.ts <path> <WxH> <js> [click css]
import puppeteer from 'puppeteer-core';
const [path, size, js, click] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const b = await puppeteer.launch({ executablePath: process.env.CHROME, headless: true, args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width, height, deviceScaleFactor: 1, isMobile: width < 700, hasTouch: width < 700 });
p.on('pageerror', (e) => console.log('ERR', e.message));
p.on('response', (r) => r.status() > 399 && console.log(r.status(), r.url()));
await p.goto('http://localhost:5182' + path, { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1200));
if (click) { await p.click(click); await new Promise((r) => setTimeout(r, 500)); }
console.log(JSON.stringify(await p.evaluate(js), null, 1));
await b.close();
