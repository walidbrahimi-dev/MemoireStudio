/* Petits utilitaires partagés */

export const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;

export const mmToPt = (mm: number) => (mm * 72) / 25.4;
export const mmToTwip = (mm: number) => Math.round((mm * 1440) / 25.4);
export const mmToPx = (mm: number) => (mm * 96) / 25.4;
export const twipToMm = (t: number) => (t * 25.4) / 1440;
export const emuToMm = (e: number) => e / 36000;

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export function dataUrlParts(url: string): { mime: string; b64: string } {
  const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(url);
  if (!m) return { mime: 'image/png', b64: '' };
  return { mime: m[1] || 'image/png', b64: m[3] || '' };
}

export function mimeToType(mime: string): 'png' | 'jpg' | 'gif' | 'bmp' | 'svg' {
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
  if (mime.includes('gif')) return 'gif';
  if (mime.includes('bmp')) return 'bmp';
  if (mime.includes('svg')) return 'svg';
  return 'png';
}

/** Découpe un paragraphe en phrases. */
export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?…])\s+(?=[A-ZÀ-ÖØ-Þ«"“(])/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** Tronque proprement sur un mot. */
export function truncateWords(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const i = cut.lastIndexOf(' ');
  const base = i > max * 0.55 ? cut.slice(0, i) : cut;
  return base.replace(/[\s,;:.«»"']+$/u, '') + '…';
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function baseName(file: string): string {
  return file.replace(/\.[^.]+$/, '');
}

/** Remplace toutes les occurrences d'un mot (respecte la casse initiale). */
export function replaceWord(text: string, wrong: string, right: string): string {
  const esc = wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?<![\\p{L}\\p{N}'-])${esc}(?![\\p{L}\\p{N}'-])`, 'gu');
  return text.replace(re, (m) => {
    if (right.length === 0) return m;
    if (m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase()) {
      return right[0].toUpperCase() + right.slice(1);
    }
    return right;
  });
}
