'use strict';
// Mode streamer (sa demande du 2026-12-12) : des pages pour OBS (Source › Navigateur), servies sur cet ordinateur
// seulement (127.0.0.1), qui montrent la conférence de presse en direct : la question et la réponse, le score, le nom de
// celui qui parle, le titre. L'interface envoie ce qui est à l'écran (streamUpdate) ; rien d'autre ne sort : ni clé, ni
// sauvegarde, ni réglage. Les pages se reconnectent seules si LifeLegend redémarre.

const http = require('http');
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'lifelegend', 'stream');
const SOURCES = ['question', 'score', 'nom', 'titre'];
const FILES = { 'stream.css': 'text/css; charset=utf-8', 'stream.js': 'text/javascript; charset=utf-8', 'index.html': 'text/html; charset=utf-8', 'source.html': 'text/html; charset=utf-8' };
const DEFAULT_PORT = 4891;

let server = null, port = 0, error = null, current = { idle: true };
const clients = new Set();

// Ce que les pages peuvent montrer : des textes courts, rien d'autre.
const str = (v, max = 400) => (typeof v === 'string' ? v.slice(0, max) : '');
function clean(s) {
  if (!s || s.idle) return { idle: true };
  return {
    kind: s.kind === 'pre' ? 'pre' : 'post',
    step: ['intro', 'question', 'waiting'].includes(s.step) ? s.step : 'intro',
    label: str(s.label, 80), status: str(s.status, 60), stepLabel: str(s.stepLabel, 40),
    home: str(s.home, 80), away: str(s.away, 80), score: Array.isArray(s.score) ? s.score.slice(0, 2).map((n) => Number(n) || 0) : null,
    journalist: str(s.journalist, 80), outlet: str(s.outlet, 80), question: str(s.question, 600),
    speaker: str(s.speaker, 80), speakerLine: str(s.speakerLine, 100), answer: str(s.answer, 2000), typing: Boolean(s.typing),
  };
}

function broadcast() {
  const line = `data: ${JSON.stringify(current)}\n\n`;
  for (const res of clients) res.write(line);
}

function streamUpdate(s) {
  current = clean(s);
  broadcast();
  return true;
}

function send(res, code, type, body) {
  res.writeHead(code, {
    'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self' data:",
  });
  res.end(body);
}

function handler(req, res) {
  // Seulement cet ordinateur, sous son vrai nom (contre le « DNS rebinding »).
  const host = String(req.headers.host || '');
  if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(host)) return send(res, 403, 'text/plain; charset=utf-8', 'Interdit');
  if (req.method !== 'GET') return send(res, 405, 'text/plain; charset=utf-8', 'GET seulement');
  const p = new URL(req.url, `http://127.0.0.1:${port}`).pathname.replace(/\/+$/, '') || '/';
  if (p === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(`retry: 2000\ndata: ${JSON.stringify(current)}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return undefined;
  }
  if (p === '/state') return send(res, 200, 'application/json; charset=utf-8', JSON.stringify(current));
  const name = p === '/' ? 'index.html' : SOURCES.includes(p.slice(1)) ? 'source.html' : p.slice(1);
  if (!FILES[name]) return send(res, 404, 'text/plain; charset=utf-8', 'Introuvable');
  fs.readFile(path.join(DIR, name), (err, body) => (err ? send(res, 500, 'text/plain; charset=utf-8', 'Erreur') : send(res, 200, FILES[name], body)));
  return undefined;
}

// Allume, déplace ou éteint le serveur selon les réglages ; renvoie son état.
function applyStream({ on, port: wanted } = {}) {
  const want = on ? (Number.isInteger(Number(wanted)) && Number(wanted) >= 1024 && Number(wanted) <= 65535 ? Number(wanted) : DEFAULT_PORT) : 0;
  if (server && want === port) return Promise.resolve(streamStatus());
  return stopStream().then(() => {
    if (!want) return streamStatus();
    return new Promise((resolve) => {
      const srv = http.createServer(handler);
      srv.on('error', (err) => { error = err.code === 'EADDRINUSE' ? 'port' : err.message; server = null; port = 0; resolve(streamStatus()); });
      srv.listen(want, '127.0.0.1', () => { server = srv; port = want; error = null; resolve(streamStatus()); });
    });
  });
}

function stopStream() {
  for (const res of clients) res.end();
  clients.clear();
  if (!server) return Promise.resolve();
  const srv = server;
  server = null;
  port = 0;
  return new Promise((resolve) => srv.close(() => resolve()));
}

function streamStatus() {
  return { running: Boolean(server), port, error, url: server ? `http://127.0.0.1:${port}` : null, sources: SOURCES };
}

module.exports = { applyStream, stopStream, streamUpdate, streamStatus, DEFAULT_PORT, SOURCES };
