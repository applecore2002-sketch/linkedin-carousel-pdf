/* carousel-engine.js — zero-dependency carousel renderer + pure-JS PDF writer.
   Pure browser JavaScript + Canvas 2D. No jsPDF, no pdf-lib, no CDN. */

export const CAROUSEL_THEMES = [
  { id: 'minimal', name: 'Minimal Ink', pro: false, bg: '#FFFFFF', surface: '#F3F4F6', text: '#111827', muted: '#6B7280', accent: '#111827', fontHeading: 'Georgia, "Times New Roman", serif', fontBody: '"Helvetica Neue", Helvetica, Arial, sans-serif', style: 'minimal' },
  { id: 'dark-editorial', name: 'Dark Editorial', pro: false, bg: '#0B0F14', surface: '#161D26', text: '#F5F7FA', muted: '#94A3B8', accent: '#E7C36B', fontHeading: 'Georgia, "Times New Roman", serif', fontBody: '"Helvetica Neue", Helvetica, Arial, sans-serif', style: 'dark-editorial' },
  { id: 'bold-accent', name: 'Bold Accent', pro: true, bg: '#101012', surface: '#1C1C20', text: '#FFFFFF', muted: '#B8B8C2', accent: '#FF5A36', fontHeading: '"Arial Black", Impact, "Helvetica Neue", Arial, sans-serif', fontBody: '"Helvetica Neue", Helvetica, Arial, sans-serif', style: 'bold-accent' },
  { id: 'warm-paper', name: 'Warm Paper', pro: true, bg: '#F7F0E4', surface: '#EBE0CC', text: '#2A2018', muted: '#7C6A55', accent: '#B4532A', fontHeading: '"Palatino Linotype", Palatino, Georgia, serif', fontBody: 'Georgia, "Times New Roman", serif', style: 'warm-paper' },
  { id: 'blueprint', name: 'Blueprint', pro: true, bg: '#0E2743', surface: '#173A63', text: '#EAF3FF', muted: '#8FB0D9', accent: '#5AC8FA', fontHeading: '"Courier New", Courier, monospace', fontBody: '"Courier New", Courier, monospace', style: 'blueprint' },
  { id: 'sage-clean', name: 'Sage Clean', pro: true, bg: '#EFF3EC', surface: '#E1E9DD', text: '#1E2A21', muted: '#5F7062', accent: '#4C7A58', fontHeading: '"Helvetica Neue", Helvetica, Arial, sans-serif', fontBody: '"Helvetica Neue", Helvetica, Arial, sans-serif', style: 'sage-clean' },
];

const getTheme = (id) => CAROUSEL_THEMES.find((t) => t.id === id) || CAROUSEL_THEMES[0];

/* ───────────────────────── smart pagination ───────────────────────── */

const BULLET_RE = /^\s*(?:[-*•▪▸→]|\d{1,2}[.)])\s+/;
const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean);
const wc = (s) => words(s).length;
const clip = (s, n) => {
  const w = words(s);
  return w.length <= n ? w.join(' ') : w.slice(0, n).join(' ').replace(/[,;:]$/, '') + '…';
};

function chunkWords(text, maxWords) {
  const t = String(text || '').trim();
  if (!t) return [];
  if (wc(t) <= maxWords) return [t];
  const sentences = t.match(/[^.!?]+[.!?]+[\])'"”’]*\s*|[^.!?]+$/g) || [t];
  const out = [];
  let cur = [];
  let curW = 0;
  for (const s of sentences) {
    const w = words(s);
    if (!w.length) continue;
    if (curW && curW + w.length > maxWords) { out.push(cur.join(' ')); cur = []; curW = 0; }
    if (w.length > maxWords) {
      for (let i = 0; i < w.length; i += maxWords) out.push(w.slice(i, i + maxWords).join(' '));
      continue;
    }
    cur.push(w.join(' '));
    curW += w.length;
  }
  if (cur.length) out.push(cur.join(' '));
  return out;
}

function toSlide(block, type, opt) {
  const lines = String(block).split('\n').map((l) => l.trim()).filter(Boolean);
  const bullets = [];
  const rest = [];
  for (const l of lines) (BULLET_RE.test(l) ? bullets : rest).push(l.replace(BULLET_RE, '').trim());
  let title = '';
  let body = rest.join(' ');
  if (type === 'cover') {
    title = clip(rest[0] || block, 12);
    body = clip(rest.slice(1).join(' '), 22);
  } else {
    const head = rest[0] || '';
    if (head && wc(head) <= 9 && (rest.length > 1 || bullets.length)) {
      title = head.replace(/[:.]$/, '');
      body = rest.slice(1).join(' ');
    }
  }
  return {
    type,
    eyebrow: type === 'cover' ? opt.eyebrow : '',
    title,
    body,
    bullets: type === 'cover' ? [] : bullets.slice(0, opt.maxBullets),
  };
}

function smartUnits(paras, opt) {
  const units = [];
  for (const p of paras) {
    const lines = p.split('\n').map((l) => l.trim()).filter(Boolean);
    const bl = lines.filter((l) => BULLET_RE.test(l)).map((l) => l.replace(BULLET_RE, '').trim());
    if (bl.length >= 2) {
      const intro = lines.filter((l) => !BULLET_RE.test(l)).join(' ');
      units.push({ bullets: bl.slice(0, opt.maxBullets), intro: clip(intro, 14), words: wc(intro) + bl.reduce((a, b) => a + wc(b), 0) });
    } else {
      for (const chunk of chunkWords(lines.join(' '), opt.maxWords)) units.push({ text: chunk, words: wc(chunk) });
    }
  }
  const out = [];
  for (const u of units) {
    const prev = out[out.length - 1];
    if (u.text && prev && prev.text && prev.words < opt.minWords && prev.words + u.words <= opt.maxWords) {
      prev.text += ' ' + u.text;
      prev.words += u.words;
    } else out.push(u);
  }
  return out;
}

function unitToSlide(u) {
  if (u.bullets) return { type: 'body', eyebrow: '', title: u.intro || '', body: '', bullets: u.bullets };
  const w = words(u.text);
  const head = w.slice(0, 9).join(' ');
  const hasHead = w.length > 12 && /[:.!?]$/.test(head);
  return { type: 'body', eyebrow: '', title: hasHead ? head.replace(/[:.!?]$/, '') : '', body: hasHead ? w.slice(9).join(' ') : u.text, bullets: [] };
}

export function parseTextToSlides(rawText, options = {}) {
  const opt = { maxWords: 45, minWords: 26, maxBullets: 5, eyebrow: 'CAROUSEL', cta: 'Follow for more', ctaBody: '', ...options };
  const text = String(rawText ?? '').replace(/\r\n?/g, '\n').trim();
  if (!text) return [];

  const manual = text.split(/^\s*---+\s*$/m).map((s) => s.trim()).filter(Boolean);
  let slides;
  if (manual.length > 1) {
    slides = manual.map((b, i) => toSlide(b, i === 0 ? 'cover' : (i === manual.length - 1 ? 'cta' : 'body'), opt));
    return slides;
  } else {
    let paras = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    if (paras.length === 1) paras = text.split('\n').map((p) => p.trim()).filter(Boolean);
    let rest = paras.slice(1);
    if (!rest.length && wc(paras[0]) > opt.maxWords) {
      const w = words(paras[0]);
      rest = [w.slice(10).join(' ')];
      paras[0] = w.slice(0, 10).join(' ');
    }
    slides = [toSlide(paras[0], 'cover', opt), ...smartUnits(rest, opt).map(unitToSlide)];
  }
  if (opt.cta !== false) {
    slides.push({ type: 'cta', eyebrow: 'NEXT STEP', title: String(opt.cta), body: opt.ctaBody || '', bullets: [] });
  }
  return slides;
}

/* ───────────────────────── canvas rendering ───────────────────────── */

const SIZES = { portrait: [1080, 1350], square: [1080, 1080] };
const pad2 = (n) => String(n).padStart(2, '0');

export function wrapCanvasText(ctx, text, maxWidth, maxLines) {
  const out = [];
  let line = '';
  for (const w of words(text)) {
    const t = line ? line + ' ' + w : w;
    if (!line || ctx.measureText(t).width <= maxWidth) line = t;
    else { out.push(line); line = w; }
  }
  if (line) out.push(line);
  if (maxLines && out.length > maxLines) {
    const kept = out.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1).trim();
    kept[maxLines - 1] = last + '…';
    return kept;
  }
  return out;
}

function pill(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function decorate(ctx, W, H, t, accent, M) {
  ctx.save();
  switch (t.style) {
    case 'minimal':
      ctx.fillStyle = accent;
      ctx.fillRect(M, 56, 72, 8);
      break;
    case 'dark-editorial':
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, W, 16);
      ctx.globalAlpha = 0.25;
      ctx.fillRect(M, H - 176, W - M * 2, 2);
      break;
    case 'bold-accent':
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, 36, H);
      break;
    case 'warm-paper':
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.strokeRect(44, 44, W - 88, H - 88);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(58, 58, W - 116, H - 116);
      break;
    case 'blueprint': {
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 60) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
      for (let y = 0; y <= H; y += 60) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      [[M - 40, M - 40, 1, 1], [W - M + 40, M - 40, -1, 1], [M - 40, H - M + 40, 1, -1], [W - M + 40, H - M + 40, -1, -1]]
        .forEach(([x, y, dx, dy]) => { ctx.moveTo(x + dx * 40, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * 40); });
      ctx.stroke();
      break;
    }
    case 'sage-clean':
      ctx.fillStyle = t.surface;
      pill(ctx, 40, 40, W - 80, H - 80, 40);
      ctx.fill();
      break;
  }
  ctx.restore();
}

const blockHeight = (L) =>
  L.title.length * L.ts * 1.16 + (L.title.length ? 30 : 0) +
  L.body.length * L.bs * 1.5 + (L.body.length ? 26 : 0) +
  L.bullets.reduce((a, lines) => a + lines.length * L.bs * 1.45 + 22, 0);

function fitLayout(ctx, slide, theme, maxW, availH, scale, isCover) {
  let L = null;
  for (let ts = Math.round((isCover ? 88 : 64) * scale); ts >= 34; ts -= 3) {
    const bs = Math.round((isCover ? 36 : 34) * scale);
    ctx.font = `700 ${ts}px ${theme.fontHeading}`;
    const title = slide.title ? wrapCanvasText(ctx, slide.title, maxW, 4) : [];
    ctx.font = `400 ${bs}px ${theme.fontBody}`;
    const body = slide.body ? wrapCanvasText(ctx, slide.body, maxW, 6) : [];
    const bullets = (slide.bullets || []).slice(0, 5).map((b) => wrapCanvasText(ctx, b, maxW - 56, 3));
    L = { ts, bs, title, body, bullets };
    if (blockHeight(L) <= availH) break;
  }
  return L;
}

export function renderSlideToCanvas(canvas, slide, index, total, config = {}) {
  const theme = getTheme(config.themeId);
  const [W, H] = SIZES[config.aspect] || SIZES.portrait;
  const s = slide || { type: 'body', eyebrow: '', title: '', body: '', bullets: [] };
  const accent = config.customAccent || theme.accent;
  const M = 96;
  const CW = W - M * 2;
  const scale = H / 1350;
  const isCover = s.type === 'cover';
  const isCta = s.type === 'cta';
  const idx = Number(index) || 0;
  const count = Math.max(1, Number(total) || 1);

  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);
  decorate(ctx, W, H, theme, accent, M);

  const eyebrow = s.eyebrow || (isCover ? 'CAROUSEL' : '');
  const eb = eyebrow ? Math.round(56 * scale) : 0;
  const top = M + 60;
  const availH = H - 230 - top - eb;
  const L = fitLayout(ctx, s, theme, CW, availH, scale, isCover);
  let y = top + (isCover || isCta ? Math.max(0, (availH + eb - blockHeight(L) - eb) / 2) : 0);

  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  if (eyebrow) {
    ctx.font = `700 ${Math.round(22 * scale)}px ${theme.fontBody}`;
    ctx.fillStyle = accent;
    ctx.fillText(String(eyebrow).toUpperCase(), M, y);
    y += eb;
  }

  if (L.title.length) {
    ctx.font = `700 ${L.ts}px ${theme.fontHeading}`;
    ctx.fillStyle = theme.text;
    for (const line of L.title) { ctx.fillText(line, M, y); y += L.ts * 1.16; }
    y += 30;
    if (theme.style === 'dark-editorial' || theme.style === 'bold-accent') {
      ctx.fillStyle = accent;
      ctx.fillRect(M, y - 18, 120, 6);
    }
  }

  if (L.body.length) {
    ctx.font = `400 ${L.bs}px ${theme.fontBody}`;
    ctx.fillStyle = theme.text;
    for (const line of L.body) { ctx.fillText(line, M, y); y += L.bs * 1.5; }
    y += 26;
  }

  if (L.bullets.length) {
    ctx.font = `400 ${L.bs}px ${theme.fontBody}`;
    for (const lines of L.bullets) {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(M + 10, y + L.bs * 0.62, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.text;
      for (const line of lines) { ctx.fillText(line, M + 56, y); y += L.bs * 1.45; }
      y += 22;
    }
  }

  /* footer: author · handle · counter · swipe arrow */
  const fy = H - 140;
  let x = M;
  if (config.authorName) {
    ctx.font = `700 26px ${theme.fontBody}`;
    ctx.fillStyle = theme.text;
    ctx.fillText(String(config.authorName), x, fy);
    x += ctx.measureText(String(config.authorName)).width + 14;
  }
  if (config.authorHandle) {
    ctx.font = `400 26px ${theme.fontBody}`;
    ctx.fillStyle = theme.muted;
    ctx.fillText(String(config.authorHandle), x, fy);
  }

  if (config.showPageNumbers !== false) {
    ctx.font = `700 26px ${theme.fontBody}`;
    ctx.fillStyle = theme.muted;
    ctx.textAlign = 'right';
    ctx.fillText(`${pad2(idx + 1)} / ${pad2(count)}`, W - M - 76, fy);
    ctx.textAlign = 'left';
  }

  if (idx < count - 1 && !isCta) {
    const cx = W - M - 28;
    const cy = fy + 14;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.bg;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy);
    ctx.lineTo(cx + 11, cy);
    ctx.moveTo(cx + 3, cy - 8);
    ctx.lineTo(cx + 11, cy);
    ctx.lineTo(cx + 3, cy + 8);
    ctx.stroke();
  }

  if (config.showWatermark) {
    const label = 'Made with uselocafact.com/carousel';
    ctx.font = `500 20px ${theme.fontBody}`;
    const pw = ctx.measureText(label).width + 36;
    const ph = 38;
    const px = W - M - pw;
    const py = H - 84;
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = theme.text;
    pill(ctx, px, py, pw, ph, 19);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = theme.muted;
    ctx.fillText(label, px + 18, py + 9);
  }
  return canvas;
}

/* ───────────────────────── pure-JS PDF writer ───────────────────────── */

export function dataUrlToUint8Array(dataUrl) {
  const s = String(dataUrl || '');
  const comma = s.indexOf(',');
  const b64 = (comma >= 0 ? s.slice(comma + 1) : s).replace(/\s+/g, '');
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

function jpegSize(b) {
  if (!b || b.length < 4 || b[0] !== 0xFF || b[1] !== 0xD8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xFF) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
    const len = (b[i + 2] << 8) | b[i + 3];
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
      return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8] };
    }
    i += 2 + len;
  }
  return null;
}

export function buildCarouselPdfUint8Array(jpegDataUrls, widthPt, heightPt) {
  const W = Math.max(1, Math.round(Number(widthPt) || 612));
  const H = Math.max(1, Math.round(Number(heightPt) || 792));
  const images = (jpegDataUrls || []).map(dataUrlToUint8Array);
  if (!images.length) throw new Error('buildCarouselPdfUint8Array: no slide images provided');

  const enc = new TextEncoder();
  const parts = [];
  let len = 0;
  const put = (bytes) => { parts.push(bytes); len += bytes.length; };
  const str = (s) => put(enc.encode(s));
  const offsets = [0];
  const obj = (n, body) => { offsets[n] = len; str(`${n} 0 obj\n`); body(); str('\nendobj\n'); };

  str('%PDF-1.4\n');
  put(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));

  const kids = images.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  obj(1, () => str('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => str(`<< /Type /Pages /Count ${images.length} /Kids [${kids}] >>`));

  images.forEach((bytes, i) => {
    const n = 3 + i * 3;
    const dim = jpegSize(bytes) || { w: 1080, h: Math.round((1080 * H) / W) };
    obj(n, () => str(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`));
    const cb = enc.encode(`q\n${W} 0 0 ${H} 0 0 cm\n/Im0 Do\nQ\n`);
    obj(n + 1, () => { str(`<< /Length ${cb.length} >>\nstream\n`); put(cb); str('\nendstream'); });
    obj(n + 2, () => {
      str(`<< /Type /XObject /Subtype /Image /Width ${dim.w} /Height ${dim.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`);
      put(bytes);
      str('\nendstream');
    });
  });

  const count = 3 + images.length * 3;
  const xrefAt = len;
  let x = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let i = 1; i < count; i++) x += `${String(offsets[i] || 0).padStart(10, '0')} 00000 n \n`;
  str(x);
  str(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`);

  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
