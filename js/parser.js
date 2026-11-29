// Convierte el texto de un guion en escenas y líneas (misma lógica que la app de Mac).
// Reconoce: "JUAN: Hola", "JUAN.—Hola", "JUAN. Hola", "Juan: Hola", el formato de guion de cine
// (nombre en mayúsculas en su propia línea) y encabezados como ESCENA, ACTO, CUADRO, INT./EXT.
// Si no encuentra personajes, cada párrafo es una línea de "YO".

import { uid } from './util.js';

const EXCLUDED = new Set([
  'CORTE A', 'CORTA A', 'FUNDIDO', 'FUNDIDO A NEGRO', 'FADE IN', 'FADE OUT', 'CUT TO',
  'TELÓN', 'TELON', 'OSCURO', 'OSCURIDAD', 'FIN', 'MUTIS', 'PAUSA', 'SILENCIO', 'THE END',
  'CONTINÚA', 'CONTINUA', 'CONTINUED', 'MÁS', 'MAS', 'MORE', 'APAGÓN', 'APAGON', 'TRANSICIÓN',
]);
const CONNECTORS = new Set(['de', 'del', 'la', 'las', 'los']);

const RX_HEADING_WORD = /^(?:escena|acto|cuadro|jornada|scene|act)\s+([0-9]+|[IVXLC]+|primer[oa]?|segund[oa]|tercer[oa]?|cuart[oa]|quint[oa]|sext[oa]|[úu]nic[oa])(?![\p{L}\p{N}])/iu;
const RX_HEADING_UPPER = /^(ESCENA|ACTO|CUADRO|JORNADA|PR[OÓ]LOGO|EP[IÍ]LOGO|SCENE|ACT)(?![\p{L}\p{N}])/u;
const RX_HEADING_FILM = /^(INT|EXT|INT\.\/EXT|I\/E)[./ ]/u;
const RX_SPEAKER = /^([A-ZÁÉÍÓÚÑÜ][\p{L}'’ .]{0,30}?)\s*(\([^)]*\))?\s*(:|\.?\s*[—–]+|\.\s*-+)\s*(.*)$/u;
const RX_SPEAKER_PERIOD = /^([A-ZÁÉÍÓÚÑÜ][A-ZÁÉÍÓÚÑÜ'’ ]{1,30}?)\s*(\([^)]*\))?\.\s+(.+)$/u;
const RX_CUE = /^([A-ZÁÉÍÓÚÑÜ][A-ZÁÉÍÓÚÑÜ0-9 .'’-]*?)\s*(\([^)]*\))?\s*[:.]?$/u;

const isUpper = (s) => s === s.toUpperCase() && s !== s.toLowerCase();
const letterCount = (s) => (s.match(/\p{L}/gu) || []).length;
const wordCount = (s) => s.split(' ').filter(Boolean).length;

function cleanName(raw) {
  let name = raw.trim();
  while (name && '.:'.includes(name[name.length - 1])) name = name.slice(0, -1);
  return name.trim().toUpperCase();
}

export function isSceneHeading(line) {
  if (line.length > 80) return false;
  if (RX_HEADING_WORD.test(line)) return true;
  if (line === line.toUpperCase() && RX_HEADING_UPPER.test(line)) return true;
  return RX_HEADING_FILM.test(line);
}

function isParenthetical(line) {
  return (line.startsWith('(') && line.endsWith(')')) || (line.startsWith('[') && line.endsWith(']'));
}

function isCapitalizedName(s) {
  const parts = s.split(' ').filter(Boolean);
  if (!parts.length || parts.length > 4) return false;
  return parts.every((w, i) => (i > 0 && CONNECTORS.has(w)) || /^\p{Lu}/u.test(w));
}

export function speakerPrefix(line) {
  let m = RX_SPEAKER.exec(line);
  if (m) {
    const name = m[1].trim();
    const sep = m[3] || '';
    const valid = isUpper(name)
      ? letterCount(name) >= 2 && wordCount(name) <= 4
      : sep === ':' && isCapitalizedName(name);
    if (valid && !EXCLUDED.has(cleanName(name)) && !isSceneHeading(line)) {
      let body = (m[4] || '').trim();
      if (m[2]) body = body ? m[2] + ' ' + body : m[2];
      return [cleanName(name), body];
    }
  }
  m = RX_SPEAKER_PERIOD.exec(line);
  if (m) {
    const name = m[1].trim();
    if (isUpper(name) && letterCount(name) >= 2 && wordCount(name) <= 4 &&
        !EXCLUDED.has(cleanName(name)) && !isSceneHeading(line)) {
      let body = (m[3] || '').trim();
      if (m[2]) body = m[2] + ' ' + body;
      return [cleanName(name), body];
    }
  }
  return null;
}

export function characterCue(line) {
  if (line.length > 40) return null;
  const m = RX_CUE.exec(line);
  if (!m) return null;
  const name = cleanName(m[1]);
  if (letterCount(name) >= 2 && isUpper(name) && wordCount(name) <= 4 &&
      !EXCLUDED.has(name) && !isSceneHeading(line)) return name;
  return null;
}

function isPageNumber(line) {
  const stripped = line.replace(/^[.\-– ]+|[.\-– ]+$/g, '');
  return stripped.length > 0 && stripped.length <= 4 && /^\d+$/.test(stripped);
}

export function newLine(character, text, kind = 'dialogue') {
  return { id: uid(), character, text, kind, highlight: null, note: '', beatBefore: false, comments: [], audio: null, tone: null };
}

export function newScene(title, lines = []) {
  return { id: uid(), title, lines, takes: [] };
}

export function parse(raw) {
  let text = raw;
  for (const [from, to] of [['\r\n', '\n'], ['\r', '\n'], ['\f', '\n'], [' ', '\n'], [' ', '\n'], [' ', ' '], ['\t', ' ']]) {
    text = text.split(from).join(to);
  }
  const scenes = [];
  let current = newScene('Escena 1');
  let pending = null;
  let openDialogue = false;
  let lastBlank = true;
  const counts = new Map();

  const addDialogue = (name, body) => {
    current.lines.push(newLine(name, body));
    counts.set(name, (counts.get(name) || 0) + 1);
  };
  const appendToLast = (piece) => {
    const last = current.lines[current.lines.length - 1];
    if (last.text.endsWith('-') && !last.text.endsWith(' -')) last.text = last.text.slice(0, -1) + piece;
    else last.text += ' ' + piece;
  };

  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim().replace(/\s+/g, ' ');
    if (!line) { lastBlank = true; openDialogue = false; continue; }
    if (isPageNumber(line)) continue;
    const wasBlank = lastBlank;
    lastBlank = false;

    if (isSceneHeading(line)) {
      if (current.lines.length) scenes.push(current);
      current = newScene(line);
      pending = null; openDialogue = false;
      continue;
    }
    const speaker = speakerPrefix(line);
    if (speaker) {
      const [name, body] = speaker;
      if (!body) { pending = name; openDialogue = false; }
      else { addDialogue(name, body); pending = null; openDialogue = true; }
      continue;
    }
    const cue = characterCue(line);
    if (cue) { pending = cue; openDialogue = false; continue; }
    if (pending) {
      if (isParenthetical(line)) { current.lines.push(newLine('', line, 'direction')); continue; }
      addDialogue(pending, line); pending = null; openDialogue = true;
      continue;
    }
    if (openDialogue && !wasBlank && current.lines.length) { appendToLast(line); continue; }
    const last = current.lines[current.lines.length - 1];
    if (!wasBlank && last && last.kind === 'direction') { appendToLast(line); continue; }
    current.lines.push(newLine('', line, 'direction'));
    openDialogue = false;
  }
  if (current.lines.length) scenes.push(current);

  let characters = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a));
  if (!counts.size) {
    for (const scene of scenes) {
      for (const l of scene.lines) {
        if (!isParenthetical(l.text)) { l.character = 'YO'; l.kind = 'dialogue'; }
      }
    }
    if (scenes.length) characters = ['YO'];
  }
  if (!scenes.length) scenes.push(newScene('Escena 1'));
  return { scenes, characters };
}
