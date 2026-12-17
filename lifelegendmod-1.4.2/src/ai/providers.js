'use strict';
// Appels aux fournisseurs d'IA. Chaque fonction renvoie le texte brut de la réponse.

const { withPaper } = require('../world/paper');
const sdk = require('@anthropic-ai/sdk');
const Anthropic = sdk.Anthropic || sdk.default || sdk;

// Préréglages : les modèles évoluent vite, le champ reste modifiable dans les réglages. models : proposés dans les
// réglages, le 1er choisi d'office quand on change de fournisseur, le dernier (le plus léger) pour les tâches courtes,
// et tous essayés dans cet ordre quand le modèle choisi ne répond pas. more : proposés aussi, hors de cet ordre de
// secours. Noms relevés le 2026-11-23 dans la documentation de chaque fournisseur.
const PROVIDERS = {
  anthropic: {
    label: 'Anthropic (Claude)',
    keyHint: 'sk-ant-…',
    models: ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-fable-5-2', 'claude-haiku-5-5'],
  },
  google: {
    label: 'Google AI Studio (Gemini) — gratuit',
    keyHint: 'AIza…',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    models: ['gemini-3.6-flash', 'gemini-3.5-flash-lite'],
    // Autres modèles gratuits, en dernier recours : ils ont chacun leur quota du jour.
    backups: ['gemini-3.8-flash', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite'],
    // Gratuits aussi, à choisir : Gemini 4 Hydrogen, et 3.8 Flash (le plus doué des Flash, petit quota du jour).
    more: ['gemini-4-hydrogen', 'gemini-3.8-flash'],
  },
  openai: {
    label: 'OpenAI (GPT)',
    keyHint: 'sk-…',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-6.2-sol', 'gpt-6.3-astra', 'gpt-6.1-terra', 'gpt-6-luna'],
  },
  mistral: {
    label: 'Mistral AI',
    keyHint: '',
    baseUrl: 'https://api.mistral.ai/v1',
    models: ['mistral-large-4-0', 'mistral-small-latest'],
  },
  deepseek: {
    label: 'DeepSeek',
    keyHint: 'sk-…',
    baseUrl: 'https://api.deepseek.com',
    models: ['deepseek-v4-pro', 'deepseek-flash'],
  },
  xai: {
    label: 'xAI (Grok)',
    keyHint: 'xai-…',
    baseUrl: 'https://api.x.ai/v1',
    models: ['grok-4.7', 'grok-4.3'],
  },
  groq: {
    label: 'Groq — gratuit',
    keyHint: 'gsk_…',
    baseUrl: 'https://api.groq.com/openai/v1',
    models: ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile', 'openai/gpt-oss-20b'],
  },
  // Ollama (2026-12-13, sa demande « gemma4:12b ») : le modèle tourne sur le PC du joueur, sans clé ni quota. Un seul
  // modèle proposé : un modèle léger ou de secours qu'il n'aurait pas téléchargé ferait échouer la synchro.
  ollama: {
    label: 'Ollama (sur ton PC) — gratuit',
    keyless: true,
    baseUrl: 'http://127.0.0.1:11434',
    models: ['gemma4:12b'],
  },
  cerebras: {
    label: 'Cerebras',
    keyHint: 'csk-…',
    baseUrl: 'https://api.cerebras.ai/v1',
    models: ['gpt-oss-120b', 'qwen-3.8-27b'],
  },
  openrouter: {
    label: 'OpenRouter',
    keyHint: 'sk-or-…',
    baseUrl: 'https://openrouter.ai/api/v1',
    models: [],
  },
  custom: {
    label: 'Autre (compatible OpenAI)',
    keyHint: '',
    models: [],
  },
};

class AIError extends Error {
  constructor(message, { retryable = false, network = false, retryAfter = null, limit = false, stalled = false } = {}) {
    super(message);
    this.retryable = retryable;
    this.network = network; // connexion impossible : changer de modèle n'y changerait rien
    this.stalled = stalled; // le modèle s'est figé : on passe au suivant sans le redemander
    this.limit = limit; // limite de requêtes atteinte (429)
    this.retryAfter = retryAfter; // secondes à attendre avant de réessayer, quand le serveur le dit (limite par minute)
  }
}

// Délai demandé par le serveur avant de réessayer, en secondes : en-tête Retry-After, RetryInfo de Google
// (« retryDelay »: "37s") ou « Please retry in 37.4s » dans le message. null s'il n'en donne pas (quota du jour).
function retryDelayOf(text, header) {
  const h = Number(header);
  if (Number.isFinite(h) && h > 0) return h;
  try {
    const info = (JSON.parse(text).error?.details || []).find((d) => /RetryInfo/.test(d['@type'] || ''));
    const s = parseFloat(String(info?.retryDelay || ''));
    if (Number.isFinite(s) && s > 0) return s;
  } catch { /* texte brut */ }
  const m = /retry in ([\d.]+)\s*s/i.exec(String(text));
  return m ? parseFloat(m[1]) : null;
}

// Les modèles Claude récents acceptent `effort` ; le repli serveur couvre les refus de sécurité.
const supportsEffort = (model) => /claude-(opus|sonnet|haiku)-5|claude-fable|claude-opus-4-[678]/.test(model);
const supportsFallback = (model) => /claude-(opus-5|sonnet-5-5|fable-5)/.test(model);

// Progression envoyée au fil de l'eau (au plus toutes les 250 ms) : réflexion, écriture, nouvel essai…
function throttled(onProgress, model) {
  let last = 0;
  return (p, force = false) => {
    if (!onProgress) return;
    const now = Date.now();
    if (!force && now - last < 250) return;
    last = now;
    onProgress({ model, ...p });
  };
}

async function callAnthropic({ apiKey, model, system, user, maxTokens, progress }) {
  const client = new Anthropic({ apiKey });
  const params = {
    model,
    max_tokens: maxTokens,
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: user }],
  };
  if (supportsEffort(model)) params.output_config = { effort: 'medium' };
  if (supportsFallback(model)) {
    params.betas = ['server-side-fallback-2026-07-01'];
    params.fallbacks = 'default';
  }
  try {
    const stream = supportsFallback(model) ? client.beta.messages.stream(params) : client.messages.stream(params);
    let chars = 0;
    stream.on('text', (delta) => { chars += delta.length; progress({ phase: 'writing', chars }); });
    const message = await stream.finalMessage();
    if (message.stop_reason === 'refusal') throw new AIError("Le modèle a refusé d'écrire cette édition. Relance la synchro.");
    if (message.stop_reason === 'max_tokens') throw new AIError('La réponse a été coupée (trop longue). Relance la synchro.', { retryable: true });
    return message.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  } catch (err) {
    if (err instanceof AIError) throw err;
    if (err instanceof Anthropic.AuthenticationError) throw new AIError('Clé Anthropic refusée. Vérifie-la dans les réglages.');
    if (err instanceof Anthropic.NotFoundError) throw new AIError(`Le modèle « ${model} » est introuvable chez Anthropic. Choisis-en un autre.`);
    if (err instanceof Anthropic.RateLimitError) throw new AIError('Limite de requêtes atteinte chez Anthropic. Réessaie dans une minute.', { retryable: true, limit: true, retryAfter: retryDelayOf('', err.headers?.get?.('retry-after')) });
    if (err instanceof Anthropic.APIConnectionError) throw new AIError('Impossible de joindre Anthropic. Vérifie ta connexion.', { retryable: true, network: true });
    if (err instanceof Anthropic.APIError) throw new AIError(`Erreur Anthropic (${err.status ?? '?'}) : ${err.message}`, { retryable: (err.status ?? 0) >= 500 });
    throw err;
  }
}

function httpError(status, text, providerName, retryHeader = null) {
  let detail = text.slice(0, 300);
  try { const e = JSON.parse(text).error; detail = (typeof e === 'string' ? e : e?.message) || detail; } catch { /* texte brut */ }
  if (status === 401 || status === 403) return new AIError(`Clé ${providerName} refusée : ${detail}`);
  if (status === 404) return new AIError(`Modèle introuvable chez ${providerName} : ${detail}`);
  return new AIError(`Erreur ${providerName} (${status}) : ${detail}`, { retryable: status === 429 || status >= 500, limit: status === 429, retryAfter: status === 429 ? retryDelayOf(text, retryHeader) : null });
}

// Un fournisseur qui ne renvoie plus rien (ni le début de sa réponse, ni le morceau suivant) depuis ce délai s'est
// figé : la requête est coupée et complete() passe au modèle suivant, au lieu d'attendre sans fin. Délai large : un
// modèle qui « réfléchit » peut rester muet une ou deux minutes quand ses serveurs sont chargés.
const STALL = { ms: 5 * 60 * 1000 };

// Requête en streaming (SSE, ou une ligne JSON par morceau chez Ollama). onEvent reçoit chaque événement JSON ; si le
// serveur ne streame pas, la réponse complète est renvoyée telle quelle. stallMs : le silence toléré (STALL.ms d'office).
async function postStream(url, headers, body, providerName, onEvent, { stallMs = STALL.ms } = {}) {
  const ctrl = new AbortController();
  const stalled = () => new AIError(`${providerName} ne répond plus depuis ${Math.round(stallMs / 60000)} min.`, { retryable: true, stalled: true });
  // Chaque attente (en-têtes, morceau suivant, corps) a droit à stallMs ; au-delà, la requête est coupée.
  const guard = (promise) => {
    let timer;
    const limit = new Promise((_, reject) => { timer = setTimeout(() => { ctrl.abort(); reject(stalled()); }, stallMs); });
    return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
  };
  let res;
  try {
    res = await guard(fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ctrl.signal }));
  } catch (err) {
    if (err instanceof AIError) throw err;
    throw new AIError(`Impossible de joindre ${providerName}. Vérifie ta connexion.`, { retryable: true, network: true });
  }
  if (!res.ok) throw httpError(res.status, await guard(res.text()), providerName, res.headers.get('retry-after'));
  const type = res.headers.get('content-type') || '';
  const ndjson = type.includes('ndjson');
  if (!type.includes('event-stream') && !ndjson) {
    const text = await guard(res.text());
    if (!text.trim()) throw new AIError(`Réponse vide de ${providerName} (souvent une limite de requêtes). Réessaie.`, { retryable: true });
    return JSON.parse(text);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const handle = (line) => {
    let data = line.trim();
    if (!ndjson) {
      if (!data.startsWith('data:')) return;
      data = data.slice(5).trim();
    }
    if (!data || data === '[DONE]') return;
    let event;
    try { event = JSON.parse(data); } catch { return; }
    if (event.error) throw httpError(event.error.code || 500, JSON.stringify(event), providerName);
    onEvent(event);
  };
  try {
    for (;;) {
      const { value, done } = await guard(reader.read());
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let i;
      while ((i = buffer.indexOf('\n')) >= 0) {
        handle(buffer.slice(0, i));
        buffer = buffer.slice(i + 1);
      }
    }
    handle(buffer);
  } catch (err) {
    if (err?.stalled) reader.cancel().catch(() => {});
    if (err instanceof AIError) throw err;
    throw new AIError(`La connexion avec ${providerName} a été coupée pendant la réponse.`, { retryable: true, network: true });
  }
  return null;
}

async function callGemini({ apiKey, model, system, user, maxTokens, progress }) {
  const url = `${PROVIDERS.google.baseUrl}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
  let text = '';
  let blocked = null;
  const full = await postStream(url, { 'x-goog-api-key': apiKey }, {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: { responseMimeType: 'application/json', maxOutputTokens: maxTokens },
  }, 'Google', (event) => {
    if (event.promptFeedback?.blockReason) blocked = event.promptFeedback.blockReason;
    const parts = event.candidates?.[0]?.content?.parts || [];
    for (const p of parts) if (p.text && !p.thought) text += p.text;
    progress({ phase: 'writing', chars: text.length });
  });
  if (full) {
    const cand = full.candidates?.[0] || (Array.isArray(full) ? full[0]?.candidates?.[0] : null);
    text = (cand?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
  }
  if (!text) throw new AIError(`Google n'a renvoyé aucun texte (${blocked || 'raison inconnue'}).`, { retryable: true });
  return text;
}

async function callOpenAICompatible({ apiKey, model, system, user, baseUrl, providerName, progress }) {
  const body = {
    model,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    response_format: { type: 'json_object' },
    stream: true,
  };
  const headers = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
  const url = `${baseUrl.replace(/\/$/, '')}/chat/completions`;
  let text = '';
  const onEvent = (event) => {
    text += event.choices?.[0]?.delta?.content || '';
    progress({ phase: 'writing', chars: text.length });
  };
  let full;
  try {
    full = await postStream(url, headers, body, providerName, onEvent);
  } catch (err) {
    // Certains serveurs compatibles ne connaissent pas response_format : on réessaie sans.
    if (!/response_format/i.test(err.message)) throw err;
    delete body.response_format;
    text = '';
    full = await postStream(url, headers, body, providerName, onEvent);
  }
  if (full) text = full.choices?.[0]?.message?.content || '';
  return text;
}

// Ollama : son API à lui (/api/chat) plutôt que sa partie compatible OpenAI, car elle seule laisse choisir la taille du
// contexte à chaque requête. Sous 24 Go de mémoire vidéo, Ollama ne lit d'office que 4 096 jetons : les consignes de
// LifeLegend, bien plus longues, seraient coupées sans un mot. La taille va par paliers (en changer recharge le modèle) :
// la demande (environ 3 caractères par jeton) plus la réponse attendue.
const OLLAMA_CTX = [16384, 32768, 65536, 131072];
const ollamaCtx = (chars, maxTokens) => {
  const need = Math.ceil(chars / 3) + Math.min(maxTokens, 16000) + 1024;
  return OLLAMA_CTX.find((n) => n >= need) || OLLAMA_CTX.at(-1);
};

async function callOllama({ model, system, user, maxTokens, progress }) {
  const body = {
    model,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    format: 'json',
    stream: true,
    // Sans réflexion : sur un PC, elle ferait attendre bien plus longtemps chaque étape de la synchro.
    think: false,
    options: { num_ctx: ollamaCtx(system.length + user.length, maxTokens), num_predict: maxTokens },
  };
  let text = '';
  const onEvent = (event) => {
    text += event.message?.content || '';
    progress({ phase: 'writing', chars: text.length });
  };
  // Le PC lit toute la demande avant d'écrire le premier mot, sans rien envoyer : plus de patience qu'avec un serveur.
  const send = () => postStream(`${PROVIDERS.ollama.baseUrl}/api/chat`, {}, body, 'Ollama', onEvent, { stallMs: STALL.ms * 3 });
  let full;
  try {
    try {
      full = await send();
    } catch (err) {
      // Un modèle sans mode de réflexion peut refuser « think » : on réessaie sans.
      if (!(err instanceof AIError) || !/think/i.test(err.message)) throw err;
      delete body.think;
      text = '';
      full = await send();
    }
  } catch (err) {
    if (!(err instanceof AIError)) throw err;
    if (/^Modèle introuvable/.test(err.message)) throw new AIError(`Le modèle « ${model} » est introuvable dans Ollama : installe-le avec la commande ollama pull ${model}`);
    if (/^Impossible de joindre/.test(err.message)) throw new AIError('Ollama ne répond pas sur ce PC : ouvre Ollama, puis réessaie.', { retryable: true, network: true });
    throw err;
  }
  if (full) text = full.message?.content || '';
  return text;
}

// Modèle léger du fournisseur (le dernier proposé : flash-lite, haiku, mini…), pour les tâches courtes comme les
// discussions sur Kop : il ménage le quota du modèle choisi. Le modèle choisi quand le fournisseur n'en propose pas.
function lightModel(settings) {
  const list = PROVIDERS[settings.provider]?.models || [];
  return list.length > 1 ? list[list.length - 1] : settings.model;
}

// Modèles dont le quota du jour est épuisé (limite sans délai de reprise) : pendant une heure, on passe directement
// au suivant au lieu de le redemander à chaque étape de la synchro.
const exhausted = new Map();
const EXHAUSTED_FOR = 60 * 60 * 1000;
const isExhausted = (provider, model) => (exhausted.get(`${provider}|${model}`) || 0) > Date.now();
// Quota du jour : pas de délai, ou un délai trop long pour attendre (Google en donne un, par exemple « 19h55m »).
const isDailyQuota = (err) => Boolean(err?.limit) && !(err.retryAfter > 0 && err.retryAfter <= MAX_WAIT);

// Plus aucun modèle : on dit combien ont été essayés, car le message du premier laisserait croire qu'il était le seul.
function noModelLeft(provider, failed) {
  const refused = failed.filter((e) => e.retryable);
  if (failed.length < 2 || !refused.length) return failed[0];
  const who = PROVIDERS[provider]?.label.split(' ')[0] || 'Le fournisseur';
  if (refused.every(isDailyQuota)) return new AIError(`Quota du jour épuisé chez ${who} : ${failed.length} modèles essayés.`, { retryable: true, limit: true });
  return new AIError(`${who} ne répond pas pour le moment : ${failed.length} modèles essayés, tous surchargés ou limités.`, { retryable: true });
}

// Relais sur le PC (2026-12-14, sa demande) : quand l'IA choisie ne peut plus écrire (quota du jour, serveurs
// surchargés, pas d'internet), Ollama prend le relais avec le modèle téléchargé, si le joueur a coché « Relais sur ton
// PC ». Jamais pour une clé refusée ou un modèle mal écrit : ces erreurs-là se corrigent dans les réglages.
const relaysToPc = (settings, err) => Boolean(settings.localRelay) && settings.provider !== 'ollama' && err instanceof AIError && err.retryable;
// Ollama ouvert et le modèle téléchargé : une question rapide à Ollama, sur ce PC.
async function relayReady(model) {
  try {
    const res = await fetch(`${PROVIDERS.ollama.baseUrl}/api/tags`, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) return false;
    const names = ((await res.json()).models || []).map((m) => m?.name || m?.model);
    return names.includes(model) || names.includes(`${model}:latest`);
  } catch {
    return false;
  }
}

async function complete(settings, apiKey, { system, user, maxTokens = 16000, log, onProgress, light = false }) {
  // Le nom du journal choisi (src/world/paper.js) : l'IA l'écrit directement, accordé dans sa langue.
  system = withPaper(system, settings);
  user = withPaper(user, settings);
  try {
    return await completeChain(settings, apiKey, { system, user, maxTokens, log, onProgress, light });
  } catch (err) {
    if (!relaysToPc(settings, err)) throw err;
    const model = PROVIDERS.ollama.models[0];
    if (!(await relayReady(model))) {
      log?.(`Relais sur le PC impossible : Ollama est fermé ou ${model} n'est pas téléchargé.`);
      throw err;
    }
    log?.(`${err.message} Ollama prend le relais sur ce PC avec ${model}.`);
    onProgress?.({ model, phase: 'fallback', from: settings.model });
    try {
      return await completeWith({ ...settings, provider: 'ollama' }, model, undefined, { system, user, maxTokens, onProgress, log });
    } catch (relayErr) {
      log?.(`Le relais sur le PC a échoué aussi (${relayErr.message}).`);
      throw err;
    }
  }
}

async function completeChain(settings, apiKey, { system, user, maxTokens, log, onProgress, light }) {
  const { provider } = settings;
  const first = light ? lightModel(settings) : settings.model;
  // Le modèle voulu, puis les autres proposés pour ce fournisseur (modèle surchargé ou limité) ; ceux dont le quota
  // du jour est épuisé passent en dernier.
  const order = [first, settings.model, ...(PROVIDERS[provider]?.models || []), ...(PROVIDERS[provider]?.backups || [])].filter((m, i, all) => m && all.indexOf(m) === i);
  // Tous à court de quota et le relais coché : inutile de les redemander à chaque étape, le PC prend la suite.
  if (settings.localRelay && order.length > 1 && order.every((m) => isExhausted(provider, m))) {
    throw noModelLeft(provider, order.map(() => new AIError('quota', { retryable: true, limit: true })));
  }
  const models = [...order.filter((m) => !isExhausted(provider, m)), ...order.filter((m) => isExhausted(provider, m))];
  if (models[0] !== first) log?.(`Quota du jour de ${first} épuisé : ${models[0]} répond à sa place.`);
  let firstErr = null;
  const failed = [];
  for (const [i, model] of models.entries()) {
    if (i > 0) {
      log?.(`Le modèle ${models[i - 1]} ne répond pas (${firstErr.message}). Essai avec ${model}…`);
      onProgress?.({ model, phase: 'fallback', from: models[i - 1] });
    }
    try {
      return await completeWith(settings, model, apiKey, { system, user, maxTokens, onProgress, log: i === 0 ? log : undefined });
    } catch (err) {
      if (isDailyQuota(err)) exhausted.set(`${provider}|${model}`, Date.now() + EXHAUSTED_FOR);
      // Le premier modèle tranche : clé refusée, modèle mal écrit ou pas de réseau, les autres n'y changeraient rien.
      // Ensuite, un modèle retiré par le fournisseur ou fermé à cette clé est simplement sauté.
      if (!(err instanceof AIError) || (i === 0 && (!err.retryable || err.network))) throw err;
      failed.push(err);
      firstErr ??= err;
    }
  }
  throw noModelLeft(provider, failed);
}

async function completeWith(settings, model, apiKey, { system, user, maxTokens, onProgress, log }) {
  const { provider } = settings;
  if (!model) throw new AIError('Aucun modèle choisi dans les réglages.');
  if (!apiKey && provider !== 'custom' && !PROVIDERS[provider]?.keyless) throw new AIError("Aucune clé d'IA enregistrée. Ajoute-la dans les réglages.");
  const progress = throttled(onProgress, model);
  const run = () => {
    switch (provider) {
      case 'anthropic': return callAnthropic({ apiKey, model, system, user, maxTokens: Math.max(maxTokens, 32000), progress });
      case 'google': return callGemini({ apiKey, model, system, user, maxTokens, progress });
      case 'ollama': return callOllama({ model, system, user, maxTokens, progress });
      case 'custom':
        if (!settings.baseUrl) throw new AIError("Renseigne l'adresse (Base URL) du fournisseur personnalisé.");
        return callOpenAICompatible({ apiKey, model, system, user, baseUrl: settings.baseUrl, providerName: 'le fournisseur', progress });
      default: {
        const p = PROVIDERS[provider];
        if (!p) throw new AIError(`Fournisseur inconnu : ${provider}`);
        return callOpenAICompatible({ apiKey, model, system, user, baseUrl: p.baseUrl, providerName: p.label.split(' ')[0], progress });
      }
    }
  };
  // Les erreurs passagères (serveur) sont réessayées deux fois avec attente croissante. Une limite de requêtes (429) :
  // on attend le délai donné par le serveur (une minute au plus) et on réessaie une fois ; sans délai (quota du jour),
  // réessayer ne ferait qu'user le quota : on laisse complete() passer au modèle suivant.
  for (let attempt = 0; ; attempt++) {
    progress({ phase: 'waiting', chars: 0, attempt }, true);
    try {
      return await run();
    } catch (err) {
      // Un modèle figé n'est pas redemandé : complete() passe directement au suivant.
      if (!(err instanceof AIError) || !err.retryable || err.stalled || attempt >= 2 || provider === 'anthropic') throw err;
      if (err.limit && (!(err.retryAfter > 0) || err.retryAfter > MAX_WAIT || attempt >= 1)) throw err;
      const wait = err.limit ? Math.ceil(err.retryAfter) + 1 : 4 * (attempt + 1);
      if (err.limit) log?.(`Limite de requêtes de ${model} : nouvel essai dans ${wait} s.`);
      progress({ phase: 'retry', attempt: attempt + 1, error: err.message, wait: err.limit ? wait : undefined }, true);
      await new Promise((r) => setTimeout(r, wait * 1000));
    }
  }
}
const MAX_WAIT = 60; // secondes : au-delà, on ne bloque pas la synchro à attendre

// Transcription d'une dictée, à la demande du joueur et jamais pendant une synchro : l'audio part chez Gemini, seul
// fournisseur à l'accepter ici. Le modèle léger d'abord, pour ménager le quota. Rend le texte, '' si personne ne parle.
const NO_SPEECH = '(rien)';
async function transcribe(settings, apiKey, { audio, prompt, mimeType = 'audio/wav' }) {
  if (settings.provider !== 'google') throw new AIError('La dictée passe par Gemini : choisis Google AI Studio dans les réglages.');
  if (!apiKey) throw new AIError("Aucune clé d'IA enregistrée. Ajoute-la dans les réglages.");
  const order = [lightModel(settings), settings.model, ...PROVIDERS.google.models].filter((m, i, all) => m && all.indexOf(m) === i);
  const models = [...order.filter((m) => !isExhausted('google', m)), ...order.filter((m) => isExhausted('google', m))];
  let firstErr = null;
  for (const model of models) {
    try {
      let res;
      try {
        res = await fetch(`${PROVIDERS.google.baseUrl}/models/${encodeURIComponent(model)}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { mimeType, data: audio } }] }], generationConfig: { temperature: 0, maxOutputTokens: 4000 } }),
        });
      } catch {
        throw new AIError('Impossible de joindre Google. Vérifie ta connexion.', { retryable: true, network: true });
      }
      const text = await res.text();
      if (!res.ok) throw httpError(res.status, text, 'Google', res.headers.get('retry-after'));
      const out = (JSON.parse(text).candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('').trim();
      if (!out) throw new AIError("Google n'a renvoyé aucun texte. Réessaie.", { retryable: true });
      return out === NO_SPEECH ? '' : out;
    } catch (err) {
      if (err instanceof AIError && err.limit && !(err.retryAfter > 0 && err.retryAfter <= MAX_WAIT)) exhausted.set(`google|${model}`, Date.now() + EXHAUSTED_FOR);
      if (!(err instanceof AIError) || !err.retryable || err.network) throw err;
      firstErr ??= err;
    }
  }
  throw firstErr;
}

// Extrait le premier objet JSON de la réponse (certains modèles ajoutent du texte ou des ```).
// salvage : pour une étape dont une partie suffit (les discussions sur Kop), une réponse coupée net par la limite de
// longueur (Ollama sur un PC s'y heurte parfois) garde ses éléments complets au lieu d'être jetée.
function parseJson(text, { salvage = false } = {}) {
  const cleaned = text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(cleaned); } catch { /* on cherche l'objet */ }
  const start = cleaned.indexOf('{'), end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { /* invalide */ }
  }
  if (salvage && start >= 0) {
    const kept = closeTruncated(cleaned.slice(start));
    if (kept) return kept;
  }
  throw new AIError("La réponse de l'IA n'était pas lisible (JSON invalide). Relance la synchro.", { retryable: true });
}

// Une réponse JSON coupée au milieu : on la reprend jusqu'à la dernière virgule entre deux éléments complets, puis on
// referme les listes et les objets ouverts. Rend l'objet, ou null si rien de complet n'a été écrit.
function closeTruncated(text) {
  const stack = [];
  let inString = false, escaped = false, cut = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{' || ch === '[') stack.push(ch === '{' ? '}' : ']');
    else if (ch === '}' || ch === ']') { if (stack.pop() !== ch) return null; if (!stack.length) return null; }
    else if (ch === ',' && stack.length) cut = { at: i, close: stack.slice().reverse().join('') };
  }
  if (!cut) return null;
  try {
    const out = JSON.parse(text.slice(0, cut.at) + cut.close);
    return out && typeof out === 'object' && !Array.isArray(out) ? out : null;
  } catch {
    return null;
  }
}

module.exports = { PROVIDERS, AIError, STALL, complete, transcribe, parseJson, isDailyQuota, ollamaCtx };
