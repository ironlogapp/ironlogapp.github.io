// Profile photo (his ask, Dec 20): tap the circle on the Settings profile card to add a photo.
// With no photo the circle shows the first letter of the name in English.
// The photo is a small square JPEG (data URL) kept in the user's own settings record, so it syncs
// to their other devices and nobody else can read it.

export const AVATAR_MAX = 60000;                       // characters of the data URL (~44 KB of picture)
export const AVATAR_SM_MAX = 9000;                     // the small copy the leaderboard shows (men only)
const OK = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;
export const validAvatar = (x, max = AVATAR_MAX) => (typeof x === 'string' && x.length <= max && OK.test(x) ? x : null);
export const validAvatarSm = (x) => validAvatar(x, AVATAR_SM_MAX);

// First letter of the name, in English. Arabic letters become the Latin letter Egyptians usually write.
const AR = {
  'ا': 'A', 'أ': 'A', 'آ': 'A', 'إ': 'E', 'ء': 'A', 'ب': 'B', 'ت': 'T', 'ث': 'T', 'ج': 'G', 'ح': 'H', 'خ': 'K',
  'د': 'D', 'ذ': 'Z', 'ر': 'R', 'ز': 'Z', 'س': 'S', 'ش': 'S', 'ص': 'S', 'ض': 'D', 'ط': 'T', 'ظ': 'Z', 'ع': 'A',
  'غ': 'G', 'ف': 'F', 'ق': 'K', 'ك': 'K', 'ل': 'L', 'م': 'M', 'ن': 'N', 'ه': 'H', 'ة': 'H', 'و': 'W', 'ؤ': 'O',
  'ي': 'Y', 'ى': 'Y', 'ئ': 'E'
};
export function avatarLetter(name = '', email = '') {
  for (const src of [name, email]) {
    for (const ch of String(src || '').trim()) {
      if (/[a-z]/i.test(ch)) return ch.toUpperCase();
      if (AR[ch]) return AR[ch];
    }
  }
  return '?';
}

// A picked file -> { avatar, avatarSm }: centred square JPEGs (256 px, and 72 px for the leaderboard), small enough to sync.
export async function photoToDataURL(file) {
  if (!file || !/^image\//.test(file.type || '') ) throw new Error('not-image');
  if (file.size > 25 * 1024 * 1024) throw new Error('too-big');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('not-image')); i.src = url; });
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    if (!s) throw new Error('not-image');
    const draw = (size, max) => {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const g = c.getContext('2d');
      g.fillStyle = '#161618'; g.fillRect(0, 0, size, size);
      g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
      for (const q of [0.82, 0.7, 0.55, 0.4, 0.3]) { const d = c.toDataURL('image/jpeg', q); if (validAvatar(d, max)) return d; }
      throw new Error('too-big');
    };
    return { avatar: draw(256, AVATAR_MAX), avatarSm: draw(72, AVATAR_SM_MAX) };
  } finally { URL.revokeObjectURL(url); }
}

// The circle itself: the photo, or the letter.
export const avatarInner = (avatar, letter) => (validAvatar(avatar) ? `<img src="${avatar}" alt="" draggable="false">` : `<span>${letter}</span>`);

// The circle next to a name on the leaderboard: the man's small photo when the server sent one
// (the server never sends a woman's photo), else the first letter of the display name.
export const lbAvatar = (r) => {
  const ph = validAvatarSm(r?.photo);
  return `<span class="lb-av" aria-hidden="true">${ph ? `<img src="${ph}" alt="" loading="lazy" draggable="false">` : `<span>${avatarLetter(r?.display_name)}</span>`}</span>`;
};
