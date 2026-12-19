import * as pdfjsLib from 'pdfjs-dist/build/pdf.min.mjs';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';
import { getAccessToken } from '../services/tokenStorage';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const READER_PREF_STORAGE_PREFIX = 'booknova-reader-prefs-';
const READER_BM_STORAGE_PREFIX = 'booknova-reader-bm-';

export const DEFAULT_READER_PREFS = {
  brightness_enabled: false,
  brightness_level: 100,
  contrast_enabled: false,
  contrast_level: 100,
  invert_colors: false,
  grayscale: false,
  zoom_scale: 100,
  view_mode: 'double',
  translation_enabled: false,
  target_language: 'hi',
  tts_rate: 1.0,
  tts_accent: 'auto',
  tts_voice_uri: '',
};

export const TTS_ACCENT_OPTIONS = [
  {
    id: 'auto',
    label: 'Default (Auto)',
    shortLabel: 'Auto',
    lang: 'en',
    prefixes: ['en'],
    keywords: [],
  },
  {
    id: 'en-GB',
    label: 'British (UK)',
    shortLabel: 'UK',
    lang: 'en-GB',
    prefixes: ['en-gb', 'en-uk'],
    keywords: ['uk', 'british', 'great britain', 'united kingdom', 'libby', 'sonia', 'ryan', 'hazel', 'george', 'susan', 'daniel', 'serena', 'kate', 'arthur', 'oliver', 'martha'],
  },
  {
    id: 'en-US',
    label: 'American (US)',
    shortLabel: 'US',
    lang: 'en-US',
    prefixes: ['en-us'],
    keywords: ['us', 'american', 'united states', 'aria', 'guy', 'jenny', 'david', 'zira', 'mark', 'samantha', 'alex', 'ava'],
  },
  {
    id: 'en-IN',
    label: 'Indian (IN)',
    shortLabel: 'IN',
    lang: 'en-IN',
    prefixes: ['en-in'],
    keywords: ['india', 'indian', 'heera', 'ravi', 'neerja', 'prabhat', 'rishi', 'veena'],
  },
];

export function resolveTtsAccentOption(accentId = 'auto') {
  return TTS_ACCENT_OPTIONS.find((opt) => opt.id === accentId) || TTS_ACCENT_OPTIONS[0];
}

export function getVoicesForAccent(voices = [], accentId = 'auto') {
  const list = Array.isArray(voices) ? voices : [];
  if (list.length === 0) return [];
  const opt = resolveTtsAccentOption(accentId);
  if (opt.id === 'auto') {
    const english = list.filter((v) => String(v.lang || '').toLowerCase().startsWith('en'));
    return english.length > 0 ? english : list;
  }
  const exact = list.filter((v) => {
    const langNorm = String(v.lang || '').toLowerCase().replace(/_/g, '-');
    const nameNorm = String(v.name || '').toLowerCase();
    return (
      opt.prefixes.some((p) => langNorm.startsWith(p)) ||
      opt.keywords.some((kw) => nameNorm.includes(kw))
    );
  });
  return exact;
}

export function resolveSpeechVoice(voices = [], accentId = 'auto', preferredUri = '') {
  const list = Array.isArray(voices) ? voices : [];
  if (list.length === 0) return null;
  if (preferredUri) {
    const manual = list.find((v) => v.voiceURI === preferredUri);
    if (manual) return manual;
  }
  const matched = getVoicesForAccent(list, accentId);
  if (matched.length > 0) {
    return (
      matched.find((v) => /natural|online|google|enhanced|premium/i.test(v.name || '')) ||
      matched[0]
    );
  }
  const fallbackEn = list.find((v) => String(v.lang || '').toLowerCase().startsWith('en'));
  return fallbackEn || list[0];
}

export function splitTextIntoSpeechChunks(text = '', maxLen = 200) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const sentences = cleaned.match(/[^.!?]+[.!?]*\s*/g) || [cleaned];
  const chunks = [];
  let buffer = '';
  for (const part of sentences) {
    const trimmedPart = part.trim();
    if (!trimmedPart) continue;
    if (buffer && `${buffer} ${trimmedPart}`.length > maxLen) {
      chunks.push(buffer);
      buffer = trimmedPart;
    } else {
      buffer = buffer ? `${buffer} ${trimmedPart}` : trimmedPart;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

export function normalizeUserKey(user) {
  return (user?.email || 'guest').trim().toLowerCase();
}

export function readLocalPreferences(user) {
  try {
    const raw = window.localStorage.getItem(
      `${READER_PREF_STORAGE_PREFIX}${normalizeUserKey(user)}`
    );
    return raw ? { ...DEFAULT_READER_PREFS, ...JSON.parse(raw) } : { ...DEFAULT_READER_PREFS };
  } catch {
    return { ...DEFAULT_READER_PREFS };
  }
}

export function writeLocalPreferences(user, prefs) {
  try {
    window.localStorage.setItem(
      `${READER_PREF_STORAGE_PREFIX}${normalizeUserKey(user)}`,
      JSON.stringify({ ...DEFAULT_READER_PREFS, ...prefs })
    );
  } catch {
    // Ignore storage quota restrictions
  }
}

export function readLocalBookmarks(user, bookId) {
  if (!bookId) return [];
  try {
    const raw = window.localStorage.getItem(
      `${READER_BM_STORAGE_PREFIX}${normalizeUserKey(user)}-${bookId}`
    );
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalBookmarks(user, bookId, bookmarks) {
  if (!bookId) return;
  try {
    window.localStorage.setItem(
      `${READER_BM_STORAGE_PREFIX}${normalizeUserKey(user)}-${bookId}`,
      JSON.stringify(bookmarks || [])
    );
  } catch {
    // Ignore storage quota restrictions
  }
}

export function normalizeReaderAssetUrl(url = '') {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (
    Boolean(import.meta.env?.DEV) &&
    typeof window !== 'undefined' &&
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]):8000(\/(?:api|media)\/.*)$/i.test(raw)
  ) {
    return raw.replace(/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]):8000/i, '');
  }
  return raw;
}

/**
 * Generate multi-page editorial preview chapters so every published/vendor book
 * opens cleanly inside the physical flipbook reader when Read Now is clicked.
 */
export function buildFallbackChaptersForBook(book = {}) {
  const title = book?.title || book?.bookName || 'Untitled Edition';
  const author = book?.author || 'BookNova Author';
  const category = book?.category || 'Editorial Collection';
  const publisher = book?.publisher || 'BookNova Press';
  const description = String(book?.description || '').trim();
  const excerptList = Array.isArray(book?.excerpt)
    ? book.excerpt.map((p) => String(p || '').trim()).filter(Boolean)
    : [];

  const openingParagraphs = [
    ...excerptList,
    description ||
      `${title} brings together reflective storytelling and careful observation crafted by ${author} in this ${category.toLowerCase()} edition.`,
    `In the quiet hours before dawn, every threshold of ${title} opens onto a world shaped by patience, memory, and the unspoken details carried between chapters.`,
    `Bound for unhurried reading, this ${publisher} volume invites the reader to step away from noise and linger inside each scene as it unfolds page by page.`,
  ].filter(Boolean);

  const chapterTwoParagraphs = [
    `Across its central movement, ${title} traces how small turning points alter an ordinary life—from quiet conversations in lamp-lit rooms to letters kept folded between linen endpapers.`,
    book?.aboutNotes
      ? String(book.aboutNotes).trim()
      : `Readers drawn to thoughtful ${category.toLowerCase()} works will find measured prose, vivid setting, and enduring warmth throughout this edition.`,
    book?.readerReview?.quote
      ? `Critical Note: “${book.readerReview.quote}” — ${book.readerReview.reviewer || 'Verified Reader'}.`
      : `Carefully typeset for physical and digital folio reading on BookNova, preserving generous margins and crisp serif clarity across every page.`,
    `Continue reading to explore the full physical hardcover edition and complete unlocked digital access from your BookNova library.`,
  ];

  return [
    {
      title: 'Chapter 1 · Opening Pages',
      paragraphs: openingParagraphs,
    },
    {
      title: 'Chapter 2 · Inside the Edition',
      paragraphs: chapterTwoParagraphs,
    },
  ];
}

export async function fetchArrayBufferWithAuth(url) {
  if (!url) throw new Error('No document URL available.');
  const resolvedUrl = normalizeReaderAssetUrl(url);
  if (resolvedUrl.startsWith('data:')) {
    const commaIdx = resolvedUrl.indexOf(',');
    const header = resolvedUrl.slice(0, commaIdx);
    const body = resolvedUrl.slice(commaIdx + 1);
    if (header.includes(';base64')) {
      const bin = window.atob(body);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) {
        bytes[i] = bin.charCodeAt(i);
      }
      return bytes.buffer;
    }
    return new TextEncoder().encode(decodeURIComponent(body)).buffer;
  }

  const headers = {};
  const token = getAccessToken();
  if (token && !resolvedUrl.startsWith('blob:')) {
    headers.Authorization = `Bearer ${token}`;
  }

  const resp = await fetch(resolvedUrl, {
    method: 'GET',
    headers,
    credentials: resolvedUrl.startsWith('blob:') ? 'same-origin' : 'include',
  });
  if (!resp.ok) {
    throw new Error(`Unable to fetch manuscript (${resp.status}).`);
  }
  return resp.arrayBuffer();
}

/**
 * Deterministic pagination matching backend Book.get_reader_pages().
 */
export function paginateChapters(chapters = []) {
  const cleanChapters = Array.isArray(chapters) ? chapters : [];
  const totalParagraphs = cleanChapters.reduce(
    (sum, ch) => sum + ((ch?.paragraphs || []).length || 0),
    0
  );
  const chunkSize = totalParagraphs <= 5 ? 1 : 2;
  const pages = [];
  let pageNum = 1;

  cleanChapters.forEach((ch, cIdx) => {
    const title = ch?.title || `Chapter ${cIdx + 1}`;
    const paras = (ch?.paragraphs || []).filter((p) => String(p || '').trim().length > 0);
    for (let i = 0; i < paras.length; i += chunkSize) {
      pages.push({
        page_number: pageNum,
        chapter_index: cIdx,
        chapter_title: title,
        paragraphs: paras.slice(i, i + chunkSize),
      });
      pageNum += 1;
    }
  });
  return pages;
}

/**
 * Client-side EPUB archive extractor using JSZip + DOMParser (for uploaded vendor EPUBs
 * or authorized direct EPUB URLs). Extracts genuine chapters without dummy text.
 */
export async function extractEpubPages(epubUrl) {
  const buf = await fetchArrayBufferWithAuth(epubUrl);
  const zip = await JSZip.loadAsync(buf);
  const parser = new DOMParser();

  let opfPath = '';
  const containerFile = zip.file('META-INF/container.xml');
  if (containerFile) {
    const containerXml = await containerFile.async('text');
    const doc = parser.parseFromString(containerXml, 'application/xml');
    const rootfile = doc.querySelector('rootfile');
    opfPath = rootfile?.getAttribute('full-path') || '';
  }

  if (!opfPath || !zip.file(opfPath)) {
    const candidates = Object.keys(zip.files).filter((n) =>
      n.toLowerCase().endsWith('.opf')
    );
    opfPath = candidates[0] || '';
  }

  let spineFiles = [];
  const epubMeta = {};
  if (opfPath && zip.file(opfPath)) {
    const opfText = await zip.file(opfPath).async('text');
    const opfDoc = parser.parseFromString(opfText, 'application/xml');
    const opfDir = opfPath.includes('/')
      ? opfPath.slice(0, opfPath.lastIndexOf('/'))
      : '';

    const readMeta = (tag) =>
      opfDoc.getElementsByTagNameNS('*', tag)?.[0]?.textContent?.trim() || '';
    epubMeta.publisher = readMeta('publisher');
    epubMeta.rights = readMeta('rights');
    epubMeta.date = readMeta('date');
    epubMeta.identifier = readMeta('identifier');
    epubMeta.language = readMeta('language');

    const manifest = new Map();
    opfDoc.querySelectorAll('manifest > item').forEach((item) => {
      const id = item.getAttribute('id');
      const href = item.getAttribute('href') || '';
      const mediaType = item.getAttribute('media-type') || '';
      if (id && href) {
        const cleanHref = opfDir ? `${opfDir}/${href}` : href;
        manifest.set(id, { href: cleanHref, mediaType });
      }
    });

    opfDoc.querySelectorAll('spine > itemref').forEach((ref) => {
      const idref = ref.getAttribute('idref');
      const entry = idref ? manifest.get(idref) : null;
      if (
        entry &&
        (entry.mediaType.includes('html') ||
          /\.(xhtml|html|htm)$/i.test(entry.href))
      ) {
        spineFiles.push(entry.href);
      }
    });
  }

  if (spineFiles.length === 0) {
    spineFiles = Object.keys(zip.files)
      .filter(
        (name) =>
          /\.(xhtml|html|htm)$/i.test(name) && !name.includes('__MACOSX')
      )
      .sort();
  }

  const chapters = [];
  for (let i = 0; i < spineFiles.length; i += 1) {
    const path = spineFiles[i];
    const file = zip.file(path);
    if (!file) continue;
    const html = await file.async('text');
    const doc = parser.parseFromString(html, 'text/html');
    const heading =
      doc.querySelector('h1, h2, h3, title')?.textContent?.trim() ||
      `Section ${chapters.length + 1}`;
    const paras = Array.from(doc.querySelectorAll('p, blockquote'))
      .map((el) => el.textContent.replace(/\s+/g, ' ').trim())
      .filter((txt) => txt.length > 0);
    if (paras.length === 0 && doc.body) {
      const lines = doc.body.textContent
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 20);
      paras.push(...lines);
    }
    if (paras.length > 0) {
      chapters.push({ title: heading, paragraphs: paras });
    }
  }

  return {
    pages: paginateChapters(chapters),
    meta: epubMeta,
  };
}

/**
 * Load PDF.js document lazily without blocking initial render.
 */
export async function loadPdfReaderEngine(pdfUrl) {
  const buf = await fetchArrayBufferWithAuth(pdfUrl);
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
  const pdfDoc = await loadingTask.promise;

  const textCache = new Map();

  const getPageText = async (pageNum) => {
    if (textCache.has(pageNum)) return textCache.get(pageNum);
    if (pageNum < 1 || pageNum > pdfDoc.numPages) return '';
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();
    const text = (textContent.items || [])
      .map((item) => item.str || '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    textCache.set(pageNum, text);
    return text;
  };

  const renderPageToCanvas = async (pageNum, canvas, targetWidth = 460) => {
    if (!canvas || pageNum < 1 || pageNum > pdfDoc.numPages) return;
    const page = await pdfDoc.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const dpr = Math.min(2.2, window.devicePixelRatio || 1.25);
    const cssScale = Math.max(0.5, targetWidth / Math.max(1, baseViewport.width));
    const renderViewport = page.getViewport({ scale: cssScale * dpr });

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = Math.floor(renderViewport.width);
    canvas.height = Math.floor(renderViewport.height);
    canvas.style.width = `${Math.floor(baseViewport.width * cssScale)}px`;
    canvas.style.height = `${Math.floor(baseViewport.height * cssScale)}px`;

    await page.render({ canvasContext: ctx, viewport: renderViewport }).promise;
  };

  const extractSearchIndexPages = async (maxPages = pdfDoc.numPages) => {
    const pages = [];
    let nonEmptyCount = 0;
    const limit = Math.min(pdfDoc.numPages, maxPages);
    for (let p = 1; p <= limit; p += 1) {
      const txt = await getPageText(p);
      if (txt.length > 0) nonEmptyCount += 1;
      pages.push({
        page_number: p,
        chapter_title: `Page ${p}`,
        paragraphs: txt ? [txt] : [],
      });
    }
    return {
      pages,
      hasSelectableText: nonEmptyCount > 0,
    };
  };

  return {
    numPages: pdfDoc.numPages,
    getPageText,
    renderPageToCanvas,
    extractSearchIndexPages,
    destroy: () => pdfDoc.destroy?.(),
  };
}

/**
 * Full-book search across all authorized page content (chapters, EPUB text, or PDF text).
 */
export function searchAuthorizedPages(pages = [], rawQuery = '') {
  const q = String(rawQuery || '').trim();
  if (!q || !Array.isArray(pages)) return [];
  const lowerQ = q.toLowerCase();
  const results = [];

  pages.forEach((pg) => {
    const fullText = (pg.paragraphs || []).join(' ').trim();
    if (!fullText) return;
    const lowerText = fullText.toLowerCase();
    let idx = lowerText.indexOf(lowerQ);
    let matchCount = 0;
    let firstSnippet = '';

    while (idx !== -1) {
      matchCount += 1;
      if (matchCount === 1) {
        const start = Math.max(0, idx - 36);
        const end = Math.min(fullText.length, idx + q.length + 54);
        firstSnippet =
          (start > 0 ? '...' : '') +
          fullText.slice(start, end) +
          (end < fullText.length ? '...' : '');
      }
      idx = lowerText.indexOf(lowerQ, idx + Math.max(1, lowerQ.length));
    }

    if (matchCount > 0) {
      results.push({
        pageNumber: pg.page_number,
        chapterTitle: pg.chapter_title || `Page ${pg.page_number}`,
        snippet: firstSnippet,
        matchCount,
      });
    }
  });

  return results;
}

/**
 * Safely build snippet spans with highlighted search matches.
 */
export function splitSearchMatches(text = '', rawQuery = '') {
  const q = String(rawQuery || '').trim();
  if (!q || !text) return [{ text, match: false }];
  const lowerText = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  const parts = [];
  let cursor = 0;
  let found = lowerText.indexOf(lowerQ, cursor);

  while (found !== -1) {
    if (found > cursor) {
      parts.push({ text: text.slice(cursor, found), match: false });
    }
    parts.push({ text: text.slice(found, found + q.length), match: true });
    cursor = found + q.length;
    found = lowerText.indexOf(lowerQ, cursor);
  }
  if (cursor < text.length) {
    parts.push({ text: text.slice(cursor), match: false });
  }
  return parts.length > 0 ? parts : [{ text, match: false }];
}

const WEBSITE_GREEN_HEXES = new Set([
  '#173226',
  '#0e2118',
  '#122b22',
  '#132c22',
  '#1f4938',
  '#234c3b',
  '#243d30',
  '#2a4329',
  '#1f5c3f',
]);

function normalizeHex(hex) {
  if (typeof hex !== 'string') return '';
  const cleaned = hex.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(cleaned)) return cleaned;
  if (/^#[0-9a-f]{3}$/.test(cleaned)) {
    return `#${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}${cleaned[3]}${cleaned[3]}`;
  }
  return '';
}

function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('')}`;
}

function tuneBookBindingTone(r, g, b) {
  let cr = r;
  let cg = g;
  let cb = b;
  const lum = 0.299 * cr + 0.587 * cg + 0.114 * cb;

  // Tone down overly bright cover edges so the hardcover frame stays grounded against white
  if (lum > 155) {
    const scale = 128 / lum;
    cr *= scale;
    cg *= scale;
    cb *= scale;
  } else if (lum < 22) {
    cr += 20;
    cg += 18;
    cb += 16;
  }

  return {
    base: rgbToHex(cr, cg, cb),
    deep: rgbToHex(cr * 0.66, cg * 0.66, cb * 0.66),
  };
}

export function getBookFallbackBinding(book, readerMeta) {
  const candidates = [
    book?.spineColor,
    readerMeta?.spine_color,
    book?.palette?.bgTop,
    book?.palette?.bgBottom,
  ];
  for (const cand of candidates) {
    const hex = normalizeHex(cand);
    if (hex && !WEBSITE_GREEN_HEXES.has(hex)) {
      const r = Number.parseInt(hex.slice(1, 3), 16);
      const g = Number.parseInt(hex.slice(3, 5), 16);
      const b = Number.parseInt(hex.slice(5, 7), 16);
      return tuneBookBindingTone(r, g, b);
    }
  }
  return { base: '#383029', deep: '#241e19' };
}

function canSampleCorsImage(url) {
  if (!url || typeof window === 'undefined') return false;
  if (url.startsWith('/') || url.startsWith('data:') || url.startsWith('blob:')) {
    return true;
  }
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.origin === window.location.origin) return true;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('openlibrary.org') ||
      host.endsWith('archive.org')
    );
  } catch {
    return false;
  }
}

export async function sampleCoverBindingPalette(coverUrl, fallback) {
  if (!canSampleCorsImage(coverUrl)) return fallback;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      try {
        const size = 24;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(fallback);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let weightSum = 0;

        for (let y = 0; y < size; y += 1) {
          for (let x = 0; x < size; x += 1) {
            const idx = (y * size + x) * 4;
            const alpha = data[idx + 3];
            if (alpha < 120) continue;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            const isEdge = x <= 3 || x >= size - 4 || y <= 3 || y >= size - 4;
            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

            let w = isEdge ? 2.4 : 0.8;
            if (sat > 0.16) w *= 1.5;
            if (lum > 242) w *= 0.25;

            sumR += r * w;
            sumG += g * w;
            sumB += b * w;
            weightSum += w;
          }
        }

        if (weightSum <= 0) {
          resolve(fallback);
          return;
        }

        const avgR = sumR / weightSum;
        const avgG = sumG / weightSum;
        const avgB = sumB / weightSum;

        // Avoid defaulting to website green tints when a non-green book spine color exists
        if (avgG > avgR + 8 && avgG > avgB + 12 && fallback?.base) {
          resolve(fallback);
          return;
        }

        resolve(tuneBookBindingTone(avgR, avgG, avgB));
      } catch {
        resolve(fallback);
      }
    };
    img.onerror = () => resolve(fallback);
    img.src = coverUrl;
  });
}
