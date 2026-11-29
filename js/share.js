// Compartir una obra con un enlace: la obra va comprimida dentro del enlace, después del "#".
// Esa parte del enlace nunca se envía a ningún servidor: pasa directo de quien comparte a quien lo abre.

import { uid } from './util.js';
import { newLine, newScene } from './parser.js';

const PAKO = new URL('./vendor/pako.min.js', import.meta.url).href;
const PREFIX = '#obra=';
const HL = ['amarillo', 'azul', 'verde', 'rosa', 'naranja', 'lila', 'turquesa'];

let pakoPromise = null;
function loadPako() {
  if (window.pako) return Promise.resolve(window.pako);
  if (!pakoPromise) {
    pakoPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = PAKO;
      s.onload = () => resolve(window.pako);
      s.onerror = () => { pakoPromise = null; reject(new Error('No pude abrir el enlace.')); };
      document.head.appendChild(s);
    });
  }
  return pakoPromise;
}

const hasStreams = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function streamBytes(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

async function deflate(bytes) {
  if (hasStreams) {
    try { return await streamBytes(bytes, new CompressionStream('deflate-raw')); } catch (e) { /* uso pako */ }
  }
  return (await loadPako()).deflateRaw(bytes, { level: 9 });
}

async function inflate(bytes) {
  if (hasStreams) {
    try { return await streamBytes(bytes, new DecompressionStream('deflate-raw')); } catch (e) { /* uso pako */ }
  }
  return (await loadPako()).inflateRaw(bytes);
}

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text) {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** Forma compacta de la obra: solo texto, personajes, resaltados, notas, beats y tonos. */
function compact(script, scenes) {
  const names = script.characters.map((c) => c.name);
  return {
    v: 1,
    t: script.title,
    c: script.characters.map((c) => [c.name, Math.max(0, HL.indexOf(c.color)), c.gender || 0]),
    s: scenes.map((sc) => [sc.title, sc.lines.map((l) => {
      const who = l.kind === 'direction' ? -1 : names.indexOf(l.character);
      const row = [who, l.text];
      if (who === -2 || (who === -1 && l.kind !== 'direction')) row[0] = l.character;
      if (l.highlight || l.note || l.beatBefore || l.tone) {
        row.push(l.highlight ? HL.indexOf(l.highlight) : -1, l.note || '', l.beatBefore ? 1 : 0, l.tone || '');
      }
      return row;
    })]),
  };
}

function expand(data) {
  const characters = (data.c || []).map(([name, color, gender]) => ({
    name: String(name), color: HL[color] || HL[0], gender: gender || null, voice: null,
  }));
  const scenes = (data.s || []).map(([title, rows]) => newScene(String(title || 'Escena'), (rows || []).map((row) => {
    const [who, text, hl, note, beat, tone] = row;
    let line;
    if (who === -1) line = newLine('', String(text || ''), 'direction');
    else if (typeof who === 'string') line = newLine(who, String(text || ''), 'dialogue');
    else line = newLine(characters[who] ? characters[who].name : '', String(text || ''), characters[who] ? 'dialogue' : 'direction');
    if (row.length > 2) {
      line.highlight = hl >= 0 ? HL[hl] || null : null;
      line.note = note || '';
      line.beatBefore = !!beat;
      line.tone = tone || null;
    }
    return line;
  })));
  return {
    id: uid(),
    title: String(data.t || 'Obra compartida'),
    created: Date.now(),
    myCharacters: [],
    characters,
    scenes: scenes.length ? scenes : [newScene('Escena 1')],
  };
}

/** Crea el enlace para compartir la obra entera o solo algunas escenas. */
export async function makeShareLink(script, scenes = script.scenes) {
  const json = JSON.stringify(compact(script, scenes));
  const packed = toBase64Url(await deflate(new TextEncoder().encode(json)));
  const base = location.origin + location.pathname;
  return base + PREFIX + packed;
}

/** Busca un enlace de obra dentro de un texto (por ejemplo, un mensaje pegado de WhatsApp). */
export function findShareCode(text) {
  if (!text) return null;
  const i = text.indexOf(PREFIX);
  if (i < 0) return null;
  const code = text.slice(i + PREFIX.length).match(/^[A-Za-z0-9_-]+/);
  return code ? code[0] : null;
}

/** Abre la obra de un enlace. Devuelve el guion y una clave para no importarla dos veces. */
export async function openShareCode(code) {
  const json = new TextDecoder().decode(await inflate(fromBase64Url(code)));
  const data = JSON.parse(json);
  if (!data || data.v !== 1) throw new Error('formato');
  const script = expand(data);
  script.shareKey = shareKey(code);
  return script;
}

function shareKey(code) {
  let h = 5381;
  for (let i = 0; i < code.length; i++) h = ((h * 33) + code.charCodeAt(i)) & 0x7fffffff;
  return code.length + '-' + h.toString(36);
}
