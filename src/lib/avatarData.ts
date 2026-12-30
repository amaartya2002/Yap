import type { UserAvatar } from '../../shared/types.ts';

export const AVATAR_PRESETS = [
  { id: 'maya', label: 'Wolfcut' },
  { id: 'alex', label: 'Producer' },
  { id: 'chloe', label: 'Vinyl' },
  { id: 'ben', label: 'Beanie' },
  { id: 'zoe', label: 'Director' },
  { id: 'leo', label: 'Curly' },
  { id: 'nina', label: 'Headset' },
  { id: 'sam', label: 'Cap' },
  { id: 'fox', label: 'Fox' },
  { id: 'cat', label: 'Cat' },
  { id: 'bear', label: 'Bear' },
  { id: 'owl', label: 'Owl' },
] as const;

export const AVATAR_BG_COLORS = [
  '#D6C5A7', // warm sand bone
  '#9DB7B1', // muted sage slate
  '#D29785', // dusty terracotta
  '#8FA6B8', // cool steel mist
  '#B8AECC', // soft lilac fog
  '#A5B89E', // olive linen
  '#C9A29C', // muted clay rose
  '#B6B4AC', // warm ash stone
  '#9F9287', // smoked taupe
  '#7D8B96', // slate blue-grey
] as const;

export function pickRandomAvatar(): UserAvatar {
  const preset = AVATAR_PRESETS[Math.floor(Math.random() * AVATAR_PRESETS.length)].id;
  const bgColor = AVATAR_BG_COLORS[Math.floor(Math.random() * AVATAR_BG_COLORS.length)];
  return { presetId: preset, bgColor, customImageUrl: null };
}

/**
 * Resizes an uploaded image file client-side to a crisp square 512x512 JPEG data URL
 * suitable for full-bleed display as well as small sidebar thumbnails.
 */
export async function resizeImageToAvatarDataUrl(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a PNG, JPG, or WebP image.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image must be under 10 MB.');
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode that image.'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image processing is unavailable in this browser.'));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        let dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl.length > 55_000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.56);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
