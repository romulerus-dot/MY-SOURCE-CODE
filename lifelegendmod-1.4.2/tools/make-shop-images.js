'use strict';
// Images de la boutique de LifeStyle (lifelegend/media/shop/<id>.webp) à partir de PNG détourés : les bords
// transparents sont coupés, l'image est réduite pour tenir dans 440 × 300 px, puis écrite en WebP.
// electron tools/make-shop-images.js <dossier des PNG nommés par id, ex. c-golf.png> [dossier de sortie]
// Chaque image doit avoir sa source dans src/data/shopImages.json (tests/shopImages.test.js le vérifie).

const fs = require('fs');
const path = require('path');
const { app, BrowserWindow } = require('electron');

const args = process.argv.slice(process.argv.findIndex((a) => path.basename(a) === 'make-shop-images.js') + 1);
const [IN, OUT = path.join(__dirname, '..', 'lifelegend', 'media', 'shop')] = args;
const BOX = { w: 440, h: 300 }, QUALITY = 0.86;

// Dans la page : le cadre utile (alpha au-dessus de 10), puis une réduction par moitiés pour garder les détails nets.
const convert = async (src, box, quality) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  const full = canvas(img.naturalWidth, img.naturalHeight);
  const fx = full.getContext('2d', { willReadFrequently: true });
  fx.drawImage(img, 0, 0);
  const { data } = fx.getImageData(0, 0, full.width, full.height);
  let x0 = full.width, y0 = full.height, x1 = -1, y1 = -1, opaque = 0;
  for (let y = 0; y < full.height; y++) {
    for (let x = 0; x < full.width; x++) {
      const a = data[(y * full.width + x) * 4 + 3];
      if (a > 10) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (a > 250) opaque++; }
    }
  }
  if (x1 < 0) return { error: 'image vide' };
  // Un « faux PNG » (fond plein ou damier dessiné) remplit tout son cadre : à refaire avec un vrai détourage.
  if (opaque > full.width * full.height * 0.985) return { error: 'pas de transparence' };
  let w = x1 - x0 + 1, h = y1 - y0 + 1, cur = canvas(w, h);
  cur.getContext('2d').drawImage(full, x0, y0, w, h, 0, 0, w, h);
  const k = Math.min(1, box.w / w, box.h / h), tw = w * k, th = h * k;
  while (cur.width > tw * 1.01) {
    const next = canvas(Math.max(tw, cur.width / 2), Math.max(th, cur.height / 2));
    const cx = next.getContext('2d');
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(cur, 0, 0, next.width, next.height);
    cur = next;
  }
  return { w: cur.width, h: cur.height, from: `${full.width}×${full.height}`, url: cur.toDataURL('image/webp', quality) };
};

app.whenReady().then(async () => {
  if (!IN || !fs.existsSync(IN)) { console.log('usage : electron tools/make-shop-images.js <dossier des PNG> [sortie]'); return app.exit(1); }
  fs.mkdirSync(OUT, { recursive: true });
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  await win.loadURL('data:text/html,<meta charset=utf-8>');
  let total = 0, failed = 0;
  for (const f of fs.readdirSync(IN).filter((n) => /\.png$/i.test(n)).sort()) {
    const id = path.basename(f, path.extname(f));
    const src = `data:image/png;base64,${fs.readFileSync(path.join(IN, f)).toString('base64')}`;
    const r = await win.webContents.executeJavaScript(`(${convert})(${JSON.stringify(src)}, ${JSON.stringify(BOX)}, ${QUALITY})`);
    if (r.error) { failed++; console.log(`${id} : ${r.error}`); continue; }
    const buf = Buffer.from(r.url.split(',')[1], 'base64');
    if (buf.toString('latin1', 8, 12) !== 'WEBP') { failed++; console.log(`${id} : pas un WebP`); continue; }
    fs.writeFileSync(path.join(OUT, `${id}.webp`), buf);
    total += buf.length;
    console.log(`${id} : ${r.from} -> ${r.w}×${r.h}, ${Math.round(buf.length / 1024)} Ko`);
  }
  console.log(`total : ${Math.round(total / 1024)} Ko${failed ? `, ${failed} refusée(s)` : ''}`);
  app.exit(failed ? 1 : 0);
});
