// Renders the app icon, splash, site icon and share banner from the camel in src/ui/art.tsx.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../src/ui/art.tsx'), 'utf8');
const [body, ear, tail] = ['BODY', 'EAR', 'TAIL'].map((n) => src.match(new RegExp(`${n} = '([^']+)'`))[1]);
const mark = (px, box) => `<svg width="${px}" height="${px}" viewBox="${box}"><circle cx="52" cy="31" r="26" fill="#ffbd2e"/><g stroke-linejoin="round" stroke-linecap="round"><path d="${body}" fill="#fff" stroke="#fff" stroke-width="12"/><g fill="#000" stroke="#000" stroke-width="4"><path d="${ear}"/><path d="${body}"/><path d="${tail}" fill="none"/></g></g></svg>`;
const wrap = (inner) => `<body style="margin:0;background:#fff;height:100vh;display:flex;align-items:center;justify-content:center">${inner}`;
(async () => {
  const b = await chromium.launch(), at = (f) => path.join(__dirname, '..', f);
  const draw = async (html, w, h, files) => { const p = await b.newPage({ viewport: { width: w, height: h } }); await p.setContent(html); await p.evaluate(() => document.fonts.ready); for (const f of files) await p.screenshot({ path: at(f) }); await p.close(); };
  const icon = '-4 -13 139 139';
  await draw(wrap(mark(1024, icon)), 1024, 1024, ['assets/icon.png']);
  await draw(wrap(mark(512, '4 0 122 114')), 512, 512, ['assets/splash.png']);
  await draw(wrap(mark(180, icon)), 180, 180, ['docs/icon.png']);
  const font = fs.readFileSync(require.resolve('@expo-google-fonts/nunito/700Bold/Nunito_700Bold.ttf')).toString('base64');
  await draw(`<style>@font-face{font-family:N;src:url(data:font/ttf;base64,${font})}</style>${wrap(`${mark(400, '4 0 122 114')}<div style="font:72px/1.08 N;margin-left:56px;width:560px">Study your way across the map</div>`)}`, 1200, 630, ['docs/banner.png']);
  await b.close();
})();
