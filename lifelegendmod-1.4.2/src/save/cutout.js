'use strict';
// Nettoyage du détourage des minifaces de joueurs (2026-12-14). Beaucoup ont été détourées sur un fond blanc ou gris clair :
// il en reste un liseré clair autour des cheveux, parfois des morceaux de fond pris entre les boucles, un bord crénelé, et
// quelques visages un peu transparents partout. Sur le fond sombre de LifeLegend, agrandis dans les vignettes, ça se voit.
// Le visage lui-même n'est pas retouché : seulement son bord. L'image du jeu ne change pas, c'est la copie de la carrière.

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const HEAD = 0.74; // le haut de l'image : la tête ; en dessous, le maillot, qui peut être blanc

// Distance (en pixels, 4 voisins) de chaque pixel plein au fond ; le fond vaut 0. Le bord de l'image ne compte pas comme du
// fond : les épaules coupées en bas ne sont pas un bord à rogner. Un pixel que le fond n'atteint jamais vaut 99.
function distances(w, h, solid) {
  const n = w * h, d = new Int16Array(n).fill(-1);
  let front = [];
  for (let p = 0; p < n; p++) if (!solid[p]) { d[p] = 0; front.push(p); }
  for (let k = 1; front.length; k++) {
    const next = [];
    for (const p of front) {
      const x = p % w, y = (p - x) / w;
      for (const [dx, dy] of N4) {
        const X = x + dx, Y = y + dy, q = Y * w + X;
        if (X < 0 || Y < 0 || X >= w || Y >= h || d[q] >= 0) continue;
        d[q] = k; next.push(q);
      }
    }
    front = next;
  }
  for (let p = 0; p < n; p++) if (d[p] < 0) d[p] = 99;
  return d;
}

// La couleur de l'intérieur du visage (les pixels `known`), étalée pas à pas vers le bord : ce que serait la couleur d'un
// pixel du bord sans le fond mélangé.
function spread(w, h, px, known0) {
  const n = w * h, out = Buffer.from(px), known = Uint8Array.from(known0);
  let todo = [];
  for (let p = 0; p < n; p++) if (!known[p]) todo.push(p);
  for (let pass = 0; pass < 10 && todo.length; pass++) {
    const done = [], rest = [];
    for (const p of todo) {
      const x = p % w, y = (p - x) / w;
      let r = 0, g = 0, b = 0, t = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy;
        if ((!dx && !dy) || X < 0 || Y < 0 || X >= w || Y >= h || !known[Y * w + X]) continue;
        const q = (Y * w + X) * 4, k = dx && dy ? 0.7 : 1;
        r += out[q] * k; g += out[q + 1] * k; b += out[q + 2] * k; t += k;
      }
      if (t) done.push([p, r / t, g / t, b / t]); else rest.push(p);
    }
    for (const [p, r, g, b] of done) { out[p * 4] = Math.round(r); out[p * 4 + 1] = Math.round(g); out[p * 4 + 2] = Math.round(b); known[p] = 1; }
    todo = rest;
  }
  return out;
}

// Rend une copie RGBA nettoyée de l'image (w × h, RGBA 8 bits).
function cleanCutout(w, h, rgba) {
  const n = w * h, px = Buffer.from(rgba), headEnd = w * Math.round(h * HEAD);
  // 1) Un visage un peu transparent partout (compression du jeu) redevient plein.
  const alphas = [];
  for (let p = 0; p < n; p++) if (px[p * 4 + 3] > 0) alphas.push(px[p * 4 + 3]);
  alphas.sort((a, b) => a - b);
  const top = alphas[Math.floor(alphas.length * 0.9)] || 255;
  if (top < 255 && top > 180) for (let p = 0; p < n; p++) px[p * 4 + 3] = Math.min(255, Math.round((px[p * 4 + 3] * 255) / top));
  const A = new Uint8Array(n);
  for (let p = 0; p < n; p++) A[p] = px[p * 4 + 3];
  // 2) Le fond du détourage resté opaque sur la tête, au bord ou relié au bord (morceaux de fond pris entre les boucles,
  //    parfois cernés d'un anneau gris) : retiré, jusqu'à 10 pixels de profondeur. Seulement si le détourage a été fait sur un fond blanc : au moins un pixel à demi
  //    transparent sur cinq est presque blanc et gris. Des cheveux blonds (jaunes) ne sont pas gris : ils restent.
  const whitish = (p) => { const q = p * 4, lo = Math.min(px[q], px[q + 1], px[q + 2]); return lo >= 190 && Math.max(px[q], px[q + 1], px[q + 2]) - lo < 34; };
  let semi = 0, white = 0;
  for (let p = 0; p < n; p++) if (A[p] > 10 && A[p] < 230) { semi++; if (whitish(p)) white++; }
  if (white >= 10 && white >= semi * 0.2) {
    const seen = new Uint8Array(n);
    let front = [];
    const edge = distances(w, h, A.map((a) => (a >= 128 ? 1 : 0)));
    for (let p = 0; p < n; p++) {
      if (A[p] < 128) { seen[p] = 1; front.push(p); } else if (edge[p] <= 4 && p < headEnd && whitish(p)) { seen[p] = 1; A[p] = 0; front.push(p); }
    }
    for (let d = 0; d < 10 && front.length; d++) {
      const next = [];
      for (const p of front) {
        const x = p % w, y = (p - x) / w;
        for (const [dx, dy] of N4) {
          const X = x + dx, Y = y + dy, q = Y * w + X;
          if (X < 0 || Y < 0 || X >= w || Y >= h || seen[q] || q >= headEnd || !whitish(q)) continue;
          seen[q] = 1; A[q] = 0; next.push(q);
        }
      }
      front = next;
    }
  }
  const dist = distances(w, h, A.map((a) => (a >= 128 ? 1 : 0)));
  const inside = spread(w, h, px, dist.map((d) => (d >= 5 ? 1 : 0)));
  // 3) Le bord rogné de deux pixels (l'anneau mêlé au fond), le troisième à demi, puis adouci (flou 1-2-1) pour qu'il ne
  //    crénelle pas quand la vignette agrandit le visage.
  const A1 = new Uint8Array(n);
  for (let p = 0; p < n; p++) A1[p] = dist[p] <= 2 ? 0 : dist[p] === 3 ? Math.min(A[p], 170) : A[p];
  const at = (x, y) => A1[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  // 4) Couleurs : l'anneau prend celle de l'intérieur (plus de fond mélangé), la rangée suivante moitié-moitié.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, q = p * 4;
    let t = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t += at(x + dx, y + dy) * (dx ? 1 : 2) * (dy ? 1 : 2);
    const k = dist[p] <= 3 ? 1 : dist[p] === 4 ? 0.5 : 0;
    if (k) for (let c = 0; c < 3; c++) px[q + c] = Math.round(px[q + c] * (1 - k) + inside[q + c] * k);
    px[q + 3] = Math.round(t / 16);
  }
  return px;
}

module.exports = { cleanCutout };
