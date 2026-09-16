import { displayPosterUrl } from '../domain/covers';
import type { LibraryItem } from '../domain/types';
import { MEDIA_LABELS } from '../domain/media';
import { formatReleaseLabel } from './time';

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
    img.src = url;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

/** Draw a shareable 2:3 poster card and trigger a PNG download. */
export async function downloadShareCard(item: LibraryItem): Promise<void> {
  const width = 720;
  const height = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0b1220');
  bg.addColorStop(1, '#1e3a5f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const poster = displayPosterUrl(item.metadata);
  if (poster) {
    try {
      const img = await loadImage(poster);
      const targetW = 520;
      const targetH = 780;
      const x = (width - targetW) / 2;
      const y = 48;
      ctx.save();
      roundRect(ctx, x, y, targetW, targetH, 28);
      ctx.clip();
      const scale = Math.max(targetW / img.width, targetH / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, x + (targetW - dw) / 2, y + (targetH - dh) / 2, dw, dh);
      ctx.restore();
    } catch {
      // Gradient-only card if the poster is blocked by CORS.
    }
  }

  ctx.fillStyle = 'rgba(7, 11, 20, 0.72)';
  roundRect(ctx, 40, 780, width - 80, 250, 24);
  ctx.fill();

  ctx.fillStyle = '#7dd3fc';
  ctx.font = '600 22px Inter, system-ui, sans-serif';
  ctx.fillText(`${MEDIA_LABELS[item.mediaType]} · BackLogd`, 64, 828);

  ctx.fillStyle = '#f4f7fb';
  ctx.font = '800 42px Inter, system-ui, sans-serif';
  const titleLines = wrapText(ctx, item.metadata.title, width - 140);
  titleLines.forEach((line, i) => ctx.fillText(line, 64, 888 + i * 48));

  const year = formatReleaseLabel(item.metadata.releaseDate, 'year');
  const rating = item.personalRating != null ? ` · ${item.personalRating}/10` : '';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 22px Inter, system-ui, sans-serif';
  ctx.fillText(`${year}${rating}`, 64, 888 + titleLines.length * 48 + 8);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((next) => (next ? resolve(next) : reject(new Error('blob'))), 'image/png');
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = item.metadata.title
    .replace(/[^\w]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  a.href = url;
  a.download = `backlogd-${slug || 'card'}.png`;
  a.click();
  URL.revokeObjectURL(url);
}
