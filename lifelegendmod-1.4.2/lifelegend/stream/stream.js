'use strict';
// Une source OBS de LifeLegend (src/stream.js) : /question, /score, /nom ou /titre. Elle écoute ce que LifeLegend montre
// (/events) et l'affiche sur fond transparent ; vide quand aucune conférence n'est ouverte. Textes posés en textContent.
(() => {
  const source = location.pathname.replace(/^\/+|\/+$/g, '') || 'question';
  const opts = new URLSearchParams(location.search);
  const body = document.body;
  const root = document.getElementById('src');
  body.dataset.source = source;
  body.dataset.theme = opts.get('theme') === 'clair' || opts.get('theme') === 'sombre' ? opts.get('theme') : (source === 'question' ? 'clair' : 'sombre');
  body.dataset.align = ['gauche', 'centre', 'droite'].includes(opts.get('align')) ? opts.get('align') : (source === 'nom' ? 'gauche' : 'centre');

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // Le texte rétrécit jusqu'à tenir dans la largeur (noms de clubs longs, réponses longues).
  function fit(node, max) {
    let size = max;
    node.style.fontSize = `${size}px`;
    while (size > 12 && (node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1)) {
      size -= 2;
      node.style.fontSize = `${size}px`;
    }
  }

  function render(s) {
    root.replaceChildren();
    body.classList.toggle('idle', Boolean(!s || s.idle));
    if (!s || s.idle) return;
    if (source === 'titre') {
      const t = el('div', 'line', s.label);
      root.append(t);
      fit(t, 64);
    } else if (source === 'score') {
      const t = el('div', 'line');
      const team = (n) => el('span', 'team', n);
      if (s.score && s.kind !== 'pre') t.append(team(s.home), el('span', 'num', `${s.score[0]} – ${s.score[1]}`), team(s.away));
      else t.append(team(s.home), el('span', 'vs', '–'), team(s.away));
      if (s.status) t.append(el('span', 'status', s.status));
      root.append(t);
      fit(t, 46);
    } else if (source === 'nom') {
      const box = el('div', 'who');
      box.append(el('div', 'name', s.speaker), el('div', 'sub', s.speakerLine));
      root.append(box);
      fit(box.firstChild, 54);
    } else {
      const card = el('div', 'card');
      if (s.step === 'question') {
        if (s.stepLabel) card.append(el('div', 'step', s.stepLabel));
        card.append(el('div', 'asker', [s.journalist, s.outlet].filter(Boolean).join(' · ')), el('div', 'q', s.question));
        if (s.answer || s.typing) {
          const a = el('div', 'a');
          if (s.speaker) a.append(el('span', 'by', `${s.speaker} :`));
          a.append(el('span', 'txt', s.answer ? `« ${s.answer}${s.typing ? '' : ' »'}` : ''));
          if (s.typing) a.append(el('span', 'caret', ''));
          card.append(a);
        }
      } else {
        card.append(el('div', 'q', s.label), el('div', 'asker', [s.home && s.away ? `${s.home} – ${s.away}` : '', s.status].filter(Boolean).join(' · ')));
      }
      root.append(card);
      fit(card, 56);
    }
  }

  let last = { idle: true };
  render(last);
  const es = new EventSource('/events');
  es.onmessage = (e) => { try { last = JSON.parse(e.data); render(last); } catch { /* message abîmé : on garde l'affichage */ } };
  window.addEventListener('resize', () => render(last));
})();
