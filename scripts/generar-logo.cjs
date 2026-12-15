// Genera el logo de la app (SVG → PNG con Chromium/Playwright, que no es
// dependencia del proyecto). Escribe los SVG y PNG de 1024 px en la carpeta
// actual. Los PNG van a assets/: icon.png a 1024 y las capas del ícono
// adaptativo (android-icon-*) a 512. Las fuentes SVG quedan en assets/logo/.
const { chromium } = require('playwright');
const { writeFileSync } = require('node:fs');
(async () => {

const BG = `
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#3B8BFF"/>
    <stop offset="0.55" stop-color="#1F5FD6"/>
    <stop offset="1" stop-color="#0B2A6B"/>
  </linearGradient>
  <linearGradient id="arc" x1="0" y1="1" x2="1" y2="0">
    <stop offset="0" stop-color="#FFB547"/>
    <stop offset="1" stop-color="#FF6B3D"/>
  </linearGradient>
  <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
    <feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#061A45" flood-opacity="0.45"/>
  </filter>`;

// Pesa centrada en (0,0), horizontal; luego se rota.
function dumbbell(fill) {
  const plate = (x, w, h, r) => `<rect x="${x - w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  return [
    `<rect x="-130" y="-23" width="260" height="46" rx="14" fill="${fill}"/>`, // barra
    plate(-112, 60, 240, 20), plate(112, 60, 240, 20), // discos grandes
    plate(-176, 50, 172, 18), plate(176, 50, 172, 18), // discos chicos
    `<rect x="-226" y="-27" width="34" height="54" rx="12" fill="${fill}"/>`, // topes
    `<rect x="192" y="-27" width="34" height="54" rx="12" fill="${fill}"/>`,
  ].join('');
}

// Anillo de progreso: pista + arco de 3/4 con punta redonda.
function ring({ r, w, track, arc }) {
  const c = 2 * Math.PI * r;
  return `
    ${track ? `<circle cx="0" cy="0" r="${r}" fill="none" stroke="${track}" stroke-width="${w}"/>` : ''}
    <circle cx="0" cy="0" r="${r}" fill="none" stroke="${arc}" stroke-width="${w}" stroke-linecap="round"
      stroke-dasharray="${c * 0.72} ${c}" transform="rotate(130)"/>`;
}

/** variant: icon (todo), background, foreground, monochrome */
function svg(variant, size = 1024) {
  const glyphScale = variant === 'icon' ? 1.1 : 0.9; // el adaptativo necesita margen (zona segura)
  const showBg = variant === 'icon' || variant === 'background';
  const showGlyph = variant !== 'background';
  const mono = variant === 'monochrome';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
    <defs>${BG}</defs>
    ${showBg ? '<rect width="1024" height="1024" fill="url(#bg)"/>' : ''}
    ${showBg ? '<circle cx="830" cy="170" r="420" fill="#FFFFFF" opacity="0.06"/>' : ''}
    ${showGlyph ? `<g transform="translate(512 512) scale(${glyphScale})">
      ${ring({ r: 268, w: 46, track: mono ? null : 'rgba(255,255,255,0.18)', arc: mono ? '#FFFFFF' : 'url(#arc)' })}
      <g transform="rotate(-32)" ${mono ? '' : 'filter="url(#shadow)"'}>${dumbbell('#FFFFFF')}</g>
    </g>` : ''}
  </svg>`;
}

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
async function render(name, markup, size) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${markup}</body></html>`);
  await page.locator('svg').screenshot({ path: name, omitBackground: true });
}
for (const v of ['icon', 'background', 'foreground', 'monochrome']) {
  writeFileSync(`${v}.svg`, svg(v));
  await render(`${v}.png`, svg(v), 1024);
}
// Vista previa: cómo se ve recortado en círculo (launcher) y en pequeño.
const preview = `<div style="display:flex;gap:24px;align-items:center;padding:24px;background:#ECEFF3;font-family:sans-serif">
  <div style="width:256px;height:256px;border-radius:50%;overflow:hidden;position:relative">
    <img src="data:image/svg+xml;base64,${Buffer.from(svg('background')).toString('base64')}" style="position:absolute;inset:-24%;width:148%;height:148%"/>
    <img src="data:image/svg+xml;base64,${Buffer.from(svg('foreground')).toString('base64')}" style="position:absolute;inset:-24%;width:148%;height:148%"/>
  </div>
  <div style="width:256px;height:256px;border-radius:28%;overflow:hidden"><img src="data:image/svg+xml;base64,${Buffer.from(svg('icon')).toString('base64')}" width="256" height="256"/></div>
  <div style="width:96px;height:96px;border-radius:50%;overflow:hidden;position:relative">
    <img src="data:image/svg+xml;base64,${Buffer.from(svg('background')).toString('base64')}" style="position:absolute;inset:-24%;width:148%;height:148%"/>
    <img src="data:image/svg+xml;base64,${Buffer.from(svg('foreground')).toString('base64')}" style="position:absolute;inset:-24%;width:148%;height:148%"/>
  </div>
  <div style="width:48px;height:48px;border-radius:50%;overflow:hidden;position:relative">
    <img src="data:image/svg+xml;base64,${Buffer.from(svg('background')).toString('base64')}" style="position:absolute;inset:-24%;width:148%;height:148%"/>
    <img src="data:image/svg+xml;base64,${Buffer.from(svg('foreground')).toString('base64')}" style="position:absolute;inset:-24%;width:148%;height:148%"/>
  </div>
  <div style="width:96px;height:96px;border-radius:50%;overflow:hidden;position:relative;background:#3A4A5E">
    <img src="data:image/svg+xml;base64,${Buffer.from(svg('monochrome')).toString('base64')}" style="position:absolute;inset:-24%;width:148%;height:148%;filter:brightness(0) invert(0.85)"/>
  </div>
</div>`;
await page.setViewportSize({ width: 900, height: 320 });
await page.setContent(`<html><body style="margin:0">${preview}</body></html>`);
await page.locator('div').first().screenshot({ path: 'preview.png' });
await browser.close();
console.log('ok');
})();
