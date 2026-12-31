/** Draws the social card and the home-screen icon. Run by hand after changing the photo, the name or the theme line. */
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const read = (path, encoding) => readFile(new URL(`../${path}`, import.meta.url), encoding);
const profile = JSON.parse(await read('src/content/profile.json', 'utf8'));
const font = await read('node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2', 'base64');
const photo = await read('src/assets/portrait.jpg', 'base64');
const out = (name) => new URL(`../public/${name}`, import.meta.url).pathname;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>
@font-face{font-family:I;src:url(data:font/woff2;base64,${font});font-weight:400 700}
body{margin:0;width:1200px;height:630px;box-sizing:border-box;padding:0 80px;display:flex;align-items:center;justify-content:space-between;background:radial-gradient(520px 420px at 82% 45%,#2f9fdc40,transparent),#0a1322;color:#e8eef8;font-family:I}
h1{font-size:84px;line-height:1.02;letter-spacing:-.025em;font-weight:600;margin:0 0 24px;max-width:640px}p{margin:0;font-size:38px;color:#6cc9fb}small{display:block;margin-top:44px;font-size:27px;color:#a3b4cc}
img{height:470px;border-radius:12px;box-shadow:0 0 0 1px #5fb8ec3d}</style>
<div><h1>${profile.heading}</h1><p>${profile.theme}</p><small>aminkamali.com</small></div><img src="data:image/jpeg;base64,${photo}">`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: out('social-card.png') });
await browser.close();
await sharp(await read('public/favicon.svg'), { density: 300 }).resize(180, 180).flatten({ background: '#0a1322' }).png().toFile(out('apple-touch-icon.png'));
