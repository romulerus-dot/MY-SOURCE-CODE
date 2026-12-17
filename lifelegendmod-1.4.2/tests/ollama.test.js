'use strict';
// Ollama (2026-12-13, sa demande « gemma4:12b ») : le modèle tourne sur le PC du joueur. Sans clé, à l'adresse locale,
// par l'API d'Ollama (/api/chat) pour choisir la taille du contexte ; réponse lue ligne par ligne. Réponses simulées :
// aucune requête ne part.

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { PROVIDERS, complete, ollamaCtx } = require(path.join(ROOT, 'src/ai/providers.js'));
const { listModels } = require(path.join(ROOT, 'src/ai/modelList.js'));
const { trError } = require(path.join(ROOT, 'src/i18n.js'));

const ndjson = (chunks) => new Response(chunks.map((c) => JSON.stringify(c)).join('\n') + '\n', { status: 200, headers: { 'content-type': 'application/x-ndjson' } });
const settings = { provider: 'ollama', model: 'gemma4:12b' };

test('Ollama : sans clé, à son adresse locale, JSON demandé, contexte assez grand pour la demande', async () => {
  const sent = [];
  global.fetch = async (url, init) => {
    sent.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    return ndjson([
      { message: { role: 'assistant', content: '{"titre":' }, done: false },
      { message: { role: 'assistant', content: '"Sedan gagne"}' }, done: false },
      { message: { role: 'assistant', content: '' }, done: true, done_reason: 'stop' },
    ]);
  };
  const user = 'x'.repeat(60000);
  const text = await complete(settings, undefined, { system: 'consigne', user, maxTokens: 8000 });
  assert.strictEqual(text, '{"titre":"Sedan gagne"}');
  const { url, headers, body } = sent[0];
  assert.strictEqual(url, 'http://127.0.0.1:11434/api/chat');
  assert.strictEqual(headers.Authorization, undefined);
  assert.strictEqual(body.model, 'gemma4:12b');
  assert.strictEqual(body.format, 'json');
  assert.strictEqual(body.stream, true);
  assert.strictEqual(body.think, false);
  assert.deepStrictEqual(body.messages.map((m) => m.role), ['system', 'user']);
  // 60 000 caractères ≈ 20 000 jetons, plus 8 000 de réponse : le palier de 32 768 jetons.
  assert.strictEqual(body.options.num_ctx, 32768);
  assert.strictEqual(body.options.num_predict, 8000);
});

test('Ollama : paliers de contexte, plafonnés', () => {
  assert.strictEqual(ollamaCtx(1000, 4000), 16384);
  assert.strictEqual(ollamaCtx(90000, 8000), 65536);
  assert.strictEqual(ollamaCtx(150000, 16000), 131072);
  assert.strictEqual(ollamaCtx(10_000_000, 16000), 131072);
  assert.strictEqual(PROVIDERS.ollama.keyless, true);
  assert.deepStrictEqual(PROVIDERS.ollama.models, ['gemma4:12b']);
});

test('Ollama : un modèle sans mode de réflexion est redemandé sans « think »', async () => {
  const bodies = [];
  global.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    bodies.push(body);
    if ('think' in body) return new Response(JSON.stringify({ error: '"gemma4:12b" does not support thinking' }), { status: 400 });
    return ndjson([{ message: { content: '{"ok":1}' }, done: true }]);
  };
  assert.strictEqual(await complete(settings, undefined, { system: 's', user: 'u' }), '{"ok":1}');
  assert.strictEqual(bodies.length, 2);
  assert.ok(!('think' in bodies[1]));
});

test('Ollama : modèle pas téléchargé, la commande pour l’installer (traduite)', async () => {
  global.fetch = async () => new Response(JSON.stringify({ error: "model 'gemma4:12b' not found" }), { status: 404 });
  await assert.rejects(complete(settings, undefined, { system: 's', user: 'u' }), (err) => {
    assert.strictEqual(err.message, 'Le modèle « gemma4:12b » est introuvable dans Ollama : installe-le avec la commande ollama pull gemma4:12b');
    assert.strictEqual(trError('en', err.message), 'The model “gemma4:12b” can’t be found in Ollama: install it with the command ollama pull gemma4:12b');
    return true;
  });
});

test('Ollama : la liste des modèles téléchargés sur le PC, sans clé ; Ollama fermé', async () => {
  let asked = '';
  const fetchImpl = async (url) => {
    asked = url;
    return new Response(JSON.stringify({ models: [{ name: 'gemma4:12b', model: 'gemma4:12b' }, { name: 'nomic-embed-text:latest' }, { name: 'llama3.2:3b' }] }), { status: 200 });
  };
  assert.deepStrictEqual(await listModels({ provider: 'ollama', apiKey: '', fetchImpl }), ['gemma4:12b', 'llama3.2:3b']);
  assert.strictEqual(asked, 'http://127.0.0.1:11434/api/tags');
  await assert.rejects(listModels({ provider: 'ollama', apiKey: '', fetchImpl: async () => { throw new TypeError('fetch failed'); } }), /^Error: Ollama ne répond pas sur ce PC : ouvre Ollama, puis réessaie\.$/);
});

// Relais sur le PC (2026-12-14) : quand l'IA choisie ne peut plus écrire, Ollama continue, si la case est cochée.
const file = path.join(ROOT, 'src/ai/providers.js');
const fresh = () => { delete require.cache[require.resolve(file)]; return require(file); }; // sans les quotas déjà vus
const quota = () => new Response(JSON.stringify({ error: { code: 429, message: 'You exceeded your current quota.', details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '71746s' }] } }), { status: 429 });
function pc({ google = quota, tags = ['gemma4:12b'] } = {}) {
  const asked = [];
  global.fetch = async (url, init) => {
    asked.push(String(url).includes('11434') ? new URL(url).pathname : 'google');
    if (String(url).endsWith('/api/tags')) {
      if (!tags) throw new TypeError('fetch failed');
      return new Response(JSON.stringify({ models: tags.map((name) => ({ name })) }), { status: 200 });
    }
    if (String(url).endsWith('/api/chat')) return ndjson([{ message: { content: `{"par":"${JSON.parse(init.body).model}"}` }, done: true }]);
    return google();
  };
  return asked;
}
const gemini = { provider: 'google', model: 'gemini-3.6-flash' };

test('relais : quota du jour épuisé chez Google, gemma4:12b continue sur le PC ; ensuite directement', async () => {
  const { complete: run } = fresh();
  const asked = pc();
  const logs = [];
  const progress = [];
  assert.strictEqual(await run({ ...gemini, localRelay: true }, 'cle', { system: 's', user: 'u', log: (l) => logs.push(l), onProgress: (p) => progress.push(p) }), '{"par":"gemma4:12b"}');
  assert.ok(asked.filter((a) => a === 'google').length >= 2, asked.join(' '));
  assert.deepStrictEqual(asked.slice(-2), ['/api/tags', '/api/chat']);
  assert.ok(logs.some((l) => /Quota du jour épuisé chez Google .* Ollama prend le relais sur ce PC avec gemma4:12b\./.test(l)), logs.join('\n'));
  assert.ok(progress.some((p) => p.phase === 'fallback' && p.model === 'gemma4:12b'));
  // Étape suivante de la même synchro : Google n'est plus redemandé.
  asked.length = 0;
  assert.strictEqual(await run({ ...gemini, localRelay: true }, 'cle', { system: 's', user: 'u', light: true }), '{"par":"gemma4:12b"}');
  assert.deepStrictEqual(asked, ['/api/tags', '/api/chat']);
});

test('relais : rien sans la case cochée, ni pour une clé refusée', async () => {
  let asked = pc();
  await assert.rejects(fresh().complete(gemini, 'cle', { system: 's', user: 'u' }), /Quota du jour épuisé chez Google/);
  assert.ok(!asked.some((a) => a.startsWith('/api')));
  asked = pc({ google: () => new Response(JSON.stringify({ error: { code: 400, message: 'API key not valid.' } }), { status: 400 }) });
  await assert.rejects(fresh().complete({ ...gemini, localRelay: true }, 'cle', { system: 's', user: 'u' }), /API key not valid/);
  assert.ok(!asked.some((a) => a.startsWith('/api')));
});

test('relais : Ollama fermé ou modèle pas téléchargé, l’erreur de Google reste', async () => {
  for (const tags of [null, ['llama3.2:3b']]) {
    const asked = pc({ tags });
    const logs = [];
    await assert.rejects(fresh().complete({ ...gemini, localRelay: true }, 'cle', { system: 's', user: 'u', log: (l) => logs.push(l) }), /Quota du jour épuisé chez Google/);
    assert.ok(!asked.includes('/api/chat'));
    assert.ok(logs.some((l) => /Relais sur le PC impossible : Ollama est fermé ou gemma4:12b n'est pas téléchargé\./.test(l)), logs.join('\n'));
  }
});

// Le 2026-12-15, gemma4:12b a écrit les discussions de Kop jusqu'à la limite de 12 000 jetons : la réponse coupée net
// était jetée en entier. Les discussions gardent maintenant leurs éléments complets ; les autres étapes restent strictes.
test('réponse coupée par la limite : les discussions gardent les fils complets', () => {
  const { parseJson } = require(path.join(ROOT, 'src/ai/providers.js'));
  const full = JSON.stringify({ threads: [{ post_id: 'a', messages: [{ handle: 'x', text: 'un, deux "trois" \\ ok' }, { handle: 'y', text: 'b' }] }, { post_id: 'b', messages: [{ handle: 'z', text: 'c' }] }] });
  const cut = full.slice(0, full.indexOf('{"handle":"z"') + 18); // au milieu du dernier message
  assert.throws(() => parseJson(cut), /JSON invalide/, 'sans salvage : toujours une erreur');
  const out = parseJson(cut, { salvage: true });
  assert.deepStrictEqual(out.threads[0].messages.map((m) => m.text), ['un, deux "trois" \\ ok', 'b']);
  assert.strictEqual(out.threads[1].post_id, 'b');
  assert.ok(!out.threads[1].messages?.some((m) => m.text), 'le message coupé n’est pas gardé');
  assert.throws(() => parseJson('{"threads":[{"post', { salvage: true }), /JSON invalide/, 'rien de complet : erreur');
  assert.deepStrictEqual(parseJson(full, { salvage: true }), JSON.parse(full));
});
