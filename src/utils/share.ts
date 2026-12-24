import QRCode from 'qrcode';
import type { CardData } from '../types';

export function buildWechatShareText(card: CardData, url: string): string {
  return `圣诞快乐！🎄 ${card.signature}送您一棵会发光的 3D 圣诞树，点开看看吧：\n${url}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const normalized = text.replace(/\r?\n/g, ' ').trim();
  const lines: string[] = [];
  let current = '';

  for (const ch of Array.from(normalized)) {
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = ch;
      if (lines.length === maxLines) break;
    } else {
      current = test;
    }
  }

  if (lines.length < maxLines && current) {
    lines.push(current);
  } else if (lines.length === maxLines && current) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length > 1 ? `${last.slice(0, -1)}…` : `${last}…`;
  }
  return lines;
}

function drawStarShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  color: string,
): void {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.shadowColor = color;
  ctx.shadowBlur = 24;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export async function renderQrPosterDataUrl(card: CardData, url: string): Promise<string> {
  const W = 750;
  const H = 1120;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const isCrimson = card.style === 'crimson';
  const rand = seededRandom(
    Array.from(card.signature + card.greeting).reduce(
      (acc, c) => acc * 31 + c.charCodeAt(0),
      17,
    ),
  );

  // Rich festive gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  if (isCrimson) {
    bgGrad.addColorStop(0, '#7a1224');
    bgGrad.addColorStop(0.45, '#9d1730');
    bgGrad.addColorStop(1, '#3f0711');
  } else {
    bgGrad.addColorStop(0, '#09342c');
    bgGrad.addColorStop(0.45, '#0f4c41');
    bgGrad.addColorStop(1, '#051c18');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Warm golden glow behind tree
  const glow = ctx.createRadialGradient(W / 2, 390, 20, W / 2, 390, 340);
  glow.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
  glow.addColorStop(0.55, isCrimson ? 'rgba(244, 63, 94, 0.2)' : 'rgba(16, 185, 129, 0.22)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 40, W, 620);

  // Snow / stardust
  for (let i = 0; i < 110; i++) {
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, rand() * 2.5 + 0.6, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,248,220,${(rand() * 0.55 + 0.18).toFixed(2)})`;
    ctx.fill();
  }

  // Double gold borders
  drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 34);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
  ctx.lineWidth = 3;
  ctx.stroke();

  drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 26);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.38)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Prominent sender title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 46px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#fef08a';
  ctx.fillText(`${card.signature} 送您一棵圣诞树`, W / 2, 114);
  ctx.restore();

  ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = 'rgba(255,247,237,0.88)';
  ctx.fillText('Merry Christmas · 3D 粒子圣诞树', W / 2, 162);

  // Particle tree illustration
  const treeTopY = 224;
  const treeBottomY = 540;
  const treeHeight = treeBottomY - treeTopY;

  ctx.beginPath();
  ctx.ellipse(W / 2, treeBottomY + 12, 155, 22, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const lightPalette = ['#fde68a', '#fbbf24', '#fb7185', '#fef3c7', '#6ee7b7'];
  for (let i = 0; i < 620; i++) {
    const t = Math.pow(rand(), 0.72);
    const y = treeTopY + t * treeHeight;
    const tierWave = 1 + 0.16 * Math.sin(t * Math.PI * 9);
    const maxR = t * 150 * tierWave;
    const angle = rand() * Math.PI * 2;
    const x = W / 2 + Math.cos(angle) * maxR * (0.18 + 0.82 * Math.sqrt(rand()));
    const isLight = rand() < 0.18;
    const r = isLight ? rand() * 3.4 + 2 : rand() * 2.2 + 0.8;
    const color = isLight
      ? lightPalette[Math.floor(rand() * lightPalette.length)]
      : rand() < 0.65
        ? '#24c58b'
        : '#0f766e';

    ctx.save();
    ctx.globalAlpha = isLight ? 0.95 : 0.45 + rand() * 0.45;
    if (isLight) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  // Golden spiral ribbon
  for (let i = 0; i < 120; i++) {
    const t = i / 119;
    const y = treeTopY + 10 + t * (treeHeight - 16);
    const theta = t * Math.PI * 8;
    if (Math.sin(theta) <= -0.2) continue;
    const x = W / 2 + Math.cos(theta) * (t * 152 + 6);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 2.8, 0, Math.PI * 2);
    ctx.fillStyle = '#fcd34d';
    ctx.shadowColor = '#fcd34d';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.restore();
  }

  drawStarShape(ctx, W / 2, treeTopY - 8, 22, 9.5, '#ffe07d');

  // Blessing card (greeting + signature only)
  const boxX = 64;
  const boxY = 588;
  const boxW = W - 128;
  const boxH = 214;
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 26);
  ctx.fillStyle = 'rgba(10, 14, 18, 0.52)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '400 23px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = 'rgba(255, 250, 245, 0.94)';
  const lines = wrapText(ctx, card.greeting, boxW - 68, 4);
  lines.forEach((line, i) => {
    ctx.fillText(line, boxX + 34, boxY + 28 + i * 36);
  });

  ctx.textAlign = 'right';
  ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#fef08a';
  ctx.fillText(`—— ${card.signature}`, boxX + boxW - 34, boxY + boxH - 48);

  // Bottom QR card
  const qrSize = 196;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, url, {
    width: qrSize,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#0f172a', light: '#ffffff' },
  });

  const qrCardX = 64;
  const qrCardY = 834;
  const qrCardW = W - 128;
  const qrCardH = 224;
  drawRoundedRect(ctx, qrCardX, qrCardY, qrCardW, qrCardH, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.fill();
  ctx.drawImage(qrCanvas, qrCardX + 24, qrCardY + 14, qrSize, qrSize);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 29px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('扫码点亮 3D 圣诞树', qrCardX + 248, qrCardY + 62);

  ctx.fillStyle = '#475569';
  ctx.font = '400 21px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('微信扫一扫或长按识别', qrCardX + 248, qrCardY + 114);
  ctx.fillText('360° 旋转欣赏', qrCardX + 248, qrCardY + 148);

  return canvas.toDataURL('image/png');
}
