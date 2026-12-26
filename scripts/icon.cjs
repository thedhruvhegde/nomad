// Renders the app icon and splash from the camel paths in src/ui/art.tsx.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../src/ui/art.tsx'), 'utf8');
const paths = [...src.slice(src.indexOf('CAMEL = ['), src.indexOf('];')).matchAll(/'(M[^']+)'/g)].map((m) => m[1]);
const page = (s, w) => `<body style="margin:0;background:#fff;height:100vh;display:grid;place-items:center"><svg width="${s}%" viewBox="4 0 116 110" fill="none" stroke="#000" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${paths.map((d) => `<path d="${d}"/>`).join('')}<circle cx="100" cy="19.5" r="1.8" fill="#000" stroke="none"/></svg>`;
(async () => {
  const b = await chromium.launch();
  for (const [file, px, s, w] of [['icon', 1024, 68, 4.6], ['splash', 512, 90, 3.6]]) {
    const p = await b.newPage({ viewport: { width: px, height: px } }); await p.setContent(page(s, w)); await p.screenshot({ path: path.join(__dirname, `../assets/${file}.png`) });
  }
  await b.close();
})();
