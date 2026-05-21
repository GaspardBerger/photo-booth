// ============================================================
//  Photo Booth — Shared Logic
//  IndexedDB persistence, Cloudinary upload, QR helpers, nav.
// ============================================================

const DB_NAME = 'photo_booth';
const DB_VERSION = 1;
const STORE = 'photos';

// ---------- IndexedDB ----------

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const store = transaction.objectStore(STORE);
    let result;
    Promise.resolve(fn(store)).then(r => { result = r; }).catch(reject);
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

const Photos = {
  async save(photo) {
    return tx('readwrite', store => new Promise((res, rej) => {
      const r = store.put(photo);
      r.onsuccess = () => res(photo);
      r.onerror = () => rej(r.error);
    }));
  },

  async get(id) {
    return tx('readonly', store => new Promise((res, rej) => {
      const r = store.get(id);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
  },

  // All non-deleted photos, newest first
  async list() {
    return tx('readonly', store => new Promise((res, rej) => {
      const out = [];
      const cursor = store.index('createdAt').openCursor(null, 'prev');
      cursor.onsuccess = e => {
        const c = e.target.result;
        if (!c) return res(out);
        if (!c.value.deleted) out.push(c.value);
        c.continue();
      };
      cursor.onerror = () => rej(cursor.error);
    }));
  },

  async softDelete(id) {
    const p = await this.get(id);
    if (!p) return;
    p.deleted = true;
    return this.save(p);
  },

  async update(id, patch) {
    const p = await this.get(id);
    if (!p) return null;
    Object.assign(p, patch);
    return this.save(p);
  },

  async count() {
    const all = await this.list();
    return all.length;
  }
};

// ---------- Cloudinary upload ----------

async function uploadToCloudinary(blob) {
  if (!window.CONFIG.cloudinaryCloud || window.CONFIG.cloudinaryCloud.startsWith('PASTE')) {
    throw new Error('Cloudinary not configured — see config.js');
  }
  const form = new FormData();
  form.append('file', blob);
  form.append('upload_preset', window.CONFIG.cloudinaryPreset);
  const url = `https://api.cloudinary.com/v1_1/${window.CONFIG.cloudinaryCloud}/image/upload`;
  const res = await fetch(url, { method: 'POST', body: form });
  if (!res.ok) {
    let detail = '';
    try { detail = (await res.json()).error?.message || ''; } catch (_) {}
    throw new Error(`Cloudinary upload failed: ${res.status} ${detail}`);
  }
  const data = await res.json();
  return data.secure_url;
}

async function retryUpload(photoId) {
  const photo = await Photos.get(photoId);
  if (!photo || !photo.blob) throw new Error('Photo not found');
  await Photos.update(photoId, { uploadState: 'pending' });
  try {
    const cloudUrl = await uploadToCloudinary(photo.blob);
    await Photos.update(photoId, { cloudUrl, uploadState: 'done' });
    return cloudUrl;
  } catch (err) {
    await Photos.update(photoId, { uploadState: 'failed' });
    throw err;
  }
}

// ---------- Image processing ----------

// Make a small thumbnail data URL (~240px wide) for the gallery grid.
async function makeThumbnail(blob, maxW = 240) {
  const img = await blobToImage(blob);
  const ratio = img.width / img.height;
  const w = Math.min(maxW, img.width);
  const h = Math.round(w / ratio);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.8);
}

function blobToImage(blob) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => { resolve(img); URL.revokeObjectURL(img.src); };
    img.onerror = reject;
    img.src = URL.createObjectURL(blob);
  });
}

function canvasToBlob(canvas, type = 'image/jpeg', quality = 0.92) {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

// ---------- Photo framing ----------

// Draws frame + caption around a photo. Returns a new canvas.
function applyFrame(sourceCanvas, captionText) {
  const pad = Math.round(sourceCanvas.width * 0.04);
  const captionH = Math.round(sourceCanvas.width * 0.08);
  const w = sourceCanvas.width + pad * 2;
  const h = sourceCanvas.height + pad * 2 + captionH;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Charcoal background
  ctx.fillStyle = '#141118';
  ctx.fillRect(0, 0, w, h);

  // Subtle gold inner border
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = Math.max(2, Math.round(pad * 0.12));
  const inset = pad / 2;
  ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);

  // Photo
  ctx.drawImage(sourceCanvas, pad, pad);

  // Caption
  ctx.fillStyle = '#d4af37';
  ctx.font = `italic 600 ${Math.round(captionH * 0.42)}px "Playfair Display", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(captionText, w / 2, sourceCanvas.height + pad + captionH / 2 + 4);

  return c;
}

// Stacks N canvases vertically into a single strip canvas with gap between.
function stackVertical(canvases, gap = 16, bg = '#141118') {
  const w = canvases[0].width;
  const totalH = canvases.reduce((acc, c) => acc + c.height, 0) + gap * (canvases.length - 1);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = totalH;
  const ctx = out.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, totalH);
  let y = 0;
  for (const c of canvases) {
    ctx.drawImage(c, 0, y);
    y += c.height + gap;
  }
  return out;
}

// ---------- QR code ----------

function buildPhotoLandingUrl(cloudUrl) {
  // Same origin + photo.html, with the cloudinary URL as a param.
  const base = window.location.href.replace(/[^/]*$/, '') + 'photo.html';
  return `${base}?url=${encodeURIComponent(cloudUrl)}`;
}

function renderQrInto(container, text, size = 280) {
  container.innerHTML = '';
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const cellSize = Math.max(2, Math.floor(size / qr.getModuleCount()));
  const img = new Image();
  img.src = qr.createDataURL(cellSize, 0);
  img.width = qr.getModuleCount() * cellSize;
  img.height = qr.getModuleCount() * cellSize;
  container.appendChild(img);
}

// ---------- Audio (shutter + countdown) ----------

let audioCtx;
function beep(freq = 880, durMs = 120, gain = 0.06) {
  if (!window.CONFIG.soundsEnabled) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    g.gain.value = gain;
    osc.connect(g).connect(audioCtx.destination);
    osc.start();
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + durMs / 1000);
    osc.stop(audioCtx.currentTime + durMs / 1000);
  } catch (_) { /* ignore */ }
}

function shutterClick() {
  if (!window.CONFIG.soundsEnabled) return;
  // Quick pair of clicks
  beep(2400, 30, 0.12);
  setTimeout(() => beep(1800, 40, 0.10), 35);
}

// ---------- Wake Lock + viewport ----------

let wakeLock = null;
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') requestWakeLock();
      });
    }
  } catch (_) { /* ignore */ }
}

// ---------- Navigation helpers ----------

function goHome()    { window.location.href = 'index.html'; }
function goCamera()  { window.location.href = 'camera.html'; }
function goGallery() { window.location.href = 'gallery.html'; }
function goView(id)  { window.location.href = `view.html?id=${encodeURIComponent(id)}`; }

function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

// ---------- Date helpers ----------

function todayCaption() {
  const opts = { year: 'numeric', month: 'long', day: 'numeric' };
  return `${window.CONFIG.appTitle} · ${new Date().toLocaleDateString(undefined, opts)}`;
}

// ---------- Confetti ----------

function startConfetti(host) {
  const colors = ['#d4af37', '#e8c668', '#e89f8e', '#f5ebd8'];
  const count = 24;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    const color = colors[i % colors.length];
    s.style.left = `${Math.random() * 100}%`;
    s.style.background = color;
    s.style.animationDuration = `${10 + Math.random() * 12}s`;
    s.style.animationDelay = `${Math.random() * 14}s`;
    s.style.width = s.style.height = `${4 + Math.random() * 8}px`;
    frag.appendChild(s);
  }
  host.appendChild(frag);
}

// ---------- Init helpers ----------

// Mounts a rotate-warning overlay into every page automatically.
function ensureRotateWarning() {
  if (document.querySelector('.rotate-warning')) return;
  const div = document.createElement('div');
  div.className = 'rotate-warning';
  div.innerHTML = `
    <div class="ico">📱</div>
    <h2 class="title">Please rotate to landscape</h2>
    <p class="subtitle">The photo booth runs sideways</p>
  `;
  document.body.appendChild(div);
}

document.addEventListener('DOMContentLoaded', () => {
  ensureRotateWarning();
});
