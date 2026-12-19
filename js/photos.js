// Iron Log — progress photos (men only): shrink a picked photo on the phone, then keep thumbnails while the app is open.
import * as api from './api.js';

// Shrink to at most 1080 px on the long side, as a JPEG of about 150 KB (never over 550 KB).
export async function shrink(file, max = 1080) {
  let src, w, h, close = () => {};
  try {
    src = await createImageBitmap(file, { imageOrientation: 'from-image' });
    w = src.width; h = src.height; close = () => src.close && src.close();
  } catch {
    const url = URL.createObjectURL(file);
    src = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
    w = src.naturalWidth; h = src.naturalHeight; close = () => URL.revokeObjectURL(url);
  }
  try {
    for (const [size, q] of [[max, 0.8], [max, 0.65], [900, 0.6], [720, 0.55]]) {
      const k = Math.min(1, size / Math.max(w, h));
      const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
      const blob = await new Promise((res) => cv.toBlob(res, 'image/jpeg', q));
      if (blob && blob.size <= 550 * 1024) return blob;
    }
    throw new Error('too big');
  } finally { close(); }
}

export const newName = (day) => `${day}_${Math.random().toString(36).slice(2, 10).padEnd(8, '0')}.jpg`;
export const dayOf = (name) => name.slice(0, 10);

// object URLs of loaded photos, kept while the app is open
const urls = new Map();
export const cachedUrl = (name) => urls.get(name) || null;
export async function urlFor(name) {
  if (urls.has(name)) return urls.get(name);
  const u = URL.createObjectURL(await api.photoBlob(name));
  urls.set(name, u);
  return u;
}
export function remember(name, blob) { urls.set(name, URL.createObjectURL(blob)); }
export function forget(name) { const u = urls.get(name); if (u) URL.revokeObjectURL(u); urls.delete(name); }
