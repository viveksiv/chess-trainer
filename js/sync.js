// Online save. Progress is copied to a small database so it survives a cleared browser or a
// reinstalled app, and can be opened on another device. A private sync code identifies the save;
// there is no login. Whichever device saved last wins.
import { state, serialize, restore, setSaveHook } from './store.js';

const API = 'https://tidttbcjlkihdjxzpuor.supabase.co/rest/v1/rpc/';
const KEY = 'sb_publishable_TJDAratKsOrpVhtrPFwFpA_T7bD65YD'; // public key: it can only call the two save functions
const CODE_KEY = 'chess-trainer.sync';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export const status = { state: 'off', at: 0, message: '' };
let pushTimer = null;
let listeners = [];
export function onStatus(fn) { listeners.push(fn); return () => { listeners = listeners.filter(f => f !== fn); }; }
function setStatus(s, message = '') {
  status.state = s; status.message = message;
  if (s === 'ok') status.at = Date.now();
  listeners.forEach(f => f(status));
}

export function syncCode() { return localStorage.getItem(CODE_KEY) || ''; }
export function cleanCode(text) {
  const raw = (text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return raw.length === 20 ? raw.match(/.{4}/g).join('-') : '';
}
function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return cleanCode([...bytes].map(b => ALPHABET[b % ALPHABET.length]).join(''));
}

async function rpc(name, body, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(API + name, {
      method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error('The save server answered ' + res.status);
    return await res.json();
  } finally { clearTimeout(timer); }
}

async function pushNow() {
  clearTimeout(pushTimer);
  const code = syncCode();
  if (!code) return;
  try {
    setStatus('saving');
    await rpc('chess_save', { p_code: code, p_data: JSON.parse(serialize()), p_saved_at: state.savedAt || Date.now() });
    setStatus('ok');
  } catch (e) {
    setStatus('error', navigator.onLine === false ? 'Offline. It will save online when the connection is back.' : (e.message || String(e)));
  }
}
function schedulePush() {
  if (!syncCode()) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(pushNow, 1500);
}

// Fetches the online save. If it is newer than this device's, it replaces local progress and reloads.
async function pull(timeoutMs) {
  const code = syncCode();
  if (!code) return 'off';
  const remote = await rpc('chess_load', { p_code: code }, timeoutMs);
  if (remote && remote.saved_at > (state.savedAt || 0)) {
    restore(JSON.stringify(remote.data));
    location.reload();
    return 'reloading';
  }
  return remote ? 'local-newer' : 'none';
}

// Called once when the app opens, before the first screen is shown.
export async function startSync() {
  setSaveHook(schedulePush);
  if (!syncCode()) return;
  try {
    const r = await pull(5000);
    if (r === 'reloading') { await new Promise(() => {}); }
    if (state.savedAt && (r === 'none' || r === 'local-newer')) await pushNow(); else setStatus('ok');
  } catch (e) {
    setStatus('error', navigator.onLine === false ? 'Offline. Using the progress saved on this device.' : (e.message || String(e)));
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { if (pushTimer) pushNow(); }
    else pull(5000).catch(() => {});
  });
  window.addEventListener('online', () => { pushNow(); });
}

// Turns online save on for this device with a brand new code, and uploads current progress.
export async function createSave() {
  const code = newCode();
  localStorage.setItem(CODE_KEY, code);
  if (!state.savedAt) state.savedAt = Date.now();
  await pushNow();
  if (status.state !== 'ok') { const m = status.message; localStorage.removeItem(CODE_KEY); setStatus('off'); throw new Error(m || 'Could not reach the save server.'); }
  return code;
}

// Connects this device to an existing save. Replaces local progress with the online one.
export async function joinSave(text) {
  const code = cleanCode(text);
  if (!code) throw new Error('A sync code has 20 letters and numbers, like ABCD-EFGH-JKMN-PQRS-TUVW.');
  const remote = await rpc('chess_load', { p_code: code });
  if (!remote) throw new Error('No online save was found for that code. Check it for typing mistakes.');
  localStorage.setItem(CODE_KEY, code);
  restore(JSON.stringify(remote.data));
  location.reload();
}

export function leaveSave() {
  clearTimeout(pushTimer);
  localStorage.removeItem(CODE_KEY);
  setStatus('off');
}

export { pushNow };
