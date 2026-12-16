// Genera assets/notification-icon.png: el logo en blanco sobre fondo
// transparente, 96×96, que Android usa en la barra de estado. El plugin de
// expo-notifications lo convierte en @drawable/notification_icon.
// Usa Chromium/Playwright (no es dependencia del proyecto):
//   node scripts/generar-icono-notificacion.cjs
const { chromium } = require('playwright');
const path = require('node:path');

const r = 268;
const c = 2 * Math.PI * r;
const plate = (x, w, h, rx) => `<rect x="${x - w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${rx}" fill="#FFF"/>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="-312 -312 624 624">
  <circle cx="0" cy="0" r="${r}" fill="none" stroke="#FFF" stroke-width="52" stroke-linecap="round"
    stroke-dasharray="${c * 0.72} ${c}" transform="rotate(130)"/>
  <g transform="rotate(-32) scale(0.95)">
    <rect x="-130" y="-26" width="260" height="52" rx="14" fill="#FFF"/>
    ${plate(-112, 64, 240, 20)}${plate(112, 64, 240, 20)}
    ${plate(-176, 54, 172, 18)}${plate(176, 54, 172, 18)}
  </g>
</svg>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1, viewport: { width: 96, height: 96 } });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  await page.locator('svg').screenshot({ path: path.join(__dirname, '..', 'assets', 'notification-icon.png'), omitBackground: true });
  await browser.close();
  console.log('ok');
})();
