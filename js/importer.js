// Lee el texto de un PDF, un Word (.docx) o un archivo de texto.

const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const MAMMOTH = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';

const loaded = new Map();
function loadScript(src) {
  if (loaded.has(src)) return loaded.get(src);
  const p = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => { loaded.delete(src); reject(new Error('No pude cargar el lector de archivos. Revisa tu conexión a internet.')); };
    document.head.appendChild(s);
  });
  loaded.set(src, p);
  return p;
}

async function pdfText(file) {
  await loadScript(PDFJS);
  const lib = window.pdfjsLib;
  lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  const doc = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    let text = '';
    let lastY = null;
    let lastHeight = 10;
    for (const item of content.items) {
      if (typeof item.str !== 'string') continue;
      const y = item.transform[5];
      const height = Math.abs(item.transform[3]) || item.height || lastHeight;
      if (lastY !== null && Math.abs(y - lastY) > height * 0.5) {
        text += '\n';
        // Un salto grande entre renglones es un párrafo nuevo.
        if (Math.abs(y - lastY) > Math.max(height, lastHeight) * 1.8) text += '\n';
      } else if (lastY !== null && text && !text.endsWith(' ') && item.str && !item.str.startsWith(' ')) {
        text += ' ';
      }
      text += item.str;
      lastY = y;
      lastHeight = height;
    }
    pages.push(text);
  }
  return pages.join('\n\n');
}

async function docxText(file) {
  await loadScript(MAMMOTH);
  const result = await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return result.value;
}

export async function extractText(file) {
  const name = (file.name || '').toLowerCase();
  let text;
  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    text = await pdfText(file);
  } else if (name.endsWith('.docx')) {
    text = await docxText(file);
  } else if (name.endsWith('.doc')) {
    throw new Error('Los archivos .doc antiguos no se pueden leer aquí. Ábrelo en Word y guárdalo como .docx o PDF, o copia y pega el texto.');
  } else {
    text = await file.text();
  }
  if (!text.trim()) {
    throw new Error('El archivo no tiene texto que se pueda leer. Si es un PDF escaneado, copia y pega el texto.');
  }
  return text;
}
