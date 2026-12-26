// Frames app screenshots for the App Store (6.7 inch, 1290x2796). Usage: node scripts/store-screens.cjs <folder of e2e shots taken with SCALE=3>
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const from = path.resolve(process.argv[2]), out = path.join(__dirname, '../store/screens'); fs.mkdirSync(out, { recursive: true });
const uri = (f, t) => `data:${t};base64,${fs.readFileSync(f).toString('base64')}`;
const font = uri(require.resolve('@expo-google-fonts/nunito/700Bold/Nunito_700Bold.ttf'), 'font/ttf');
const S = [['03-plan', 'Pick a city.<br>Study your way there.'], ['05-driving', 'Every minute drives<br>you down a real road'], ['07-arrival', 'Arrive, and the city<br>turns gold'], ['12-friend', 'Your map and study<br>life on one card', 1], ['11-ranks', 'Race your friends<br>every week'], ['20-boulder', '20,000+ US cities<br>over real terrain']];
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1290, height: 2796 } });
  for (const [i, [f, text, dark]] of S.entries()) {
    await p.setContent(`<style>@font-face{font-family:N;src:url(${font})}body{margin:0;height:2796px;overflow:hidden;background:${dark ? '#171717' : '#fff'};color:${dark ? '#fff' : '#000'};text-align:center}h1{font:104px/1.12 N;margin:150px 0 110px}img{width:1090px;border-radius:72px;border:${dark ? 0 : 3}px solid #d4d4d4;display:block;margin:auto}</style><h1>${text}</h1><img src="${uri(`${from}/${f}.png`, 'image/png')}">`);
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/${i + 1}.png` });
  }
  await b.close();
})();
