import LZString from 'lz-string';
import type { AppRoute, CardData, EnvelopeStyle } from '../types';

interface CompactCardPayload {
  v?: number;
  g?: string;
  s?: string;
  f?: string; // legacy v1 fromName
  st?: 'r' | 'e';
}

export function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function encodeCard(card: CardData): string {
  const payload: CompactCardPayload = {
    v: 2,
    g: sanitizeText(card.greeting, 300),
    s: sanitizeText(card.signature, 24),
  };
  if (card.style === 'crimson') payload.st = 'r';
  else if (card.style === 'emerald') payload.st = 'e';

  return LZString.compressToEncodedURIComponent(JSON.stringify(payload));
}

export function decodeCard(encoded: string): CardData | null {
  if (!encoded || encoded.length > 4000) return null;
  try {
    const json = LZString.decompressFromEncodedURIComponent(encoded);
    if (!json) return null;
    const raw = JSON.parse(json) as CompactCardPayload;
    if (!raw || typeof raw !== 'object') return null;

    const greeting =
      sanitizeText(raw.g, 300) ||
      '圣诞快乐，愿星光与温暖常伴你左右！';
    const signature =
      sanitizeText(raw.s, 24) ||
      sanitizeText(raw.f, 24) ||
      '你的朋友';
    const style: EnvelopeStyle = raw.st === 'r' ? 'crimson' : 'emerald';

    return { greeting, signature, style };
  } catch {
    return null;
  }
}

export function getBaseUrl(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

export function buildCardHash(card: CardData): string {
  return `#c=${encodeCard(card)}`;
}

export function buildCardUrl(card: CardData): string {
  return `${getBaseUrl()}${buildCardHash(card)}`;
}

export function parseRouteFromLocation(
  loc: { hash: string; search: string } = window.location,
): AppRoute {
  const rawHash = loc.hash.startsWith('#') ? loc.hash.slice(1) : loc.hash;

  if (rawHash.startsWith('c=')) {
    const encoded = rawHash.slice(2).split('&')[0];
    const card = decodeCard(encoded);
    if (card) return { view: 'card', card };
  }

  if (loc.search) {
    const encoded = new URLSearchParams(loc.search).get('c');
    if (encoded) {
      const card = decodeCard(encoded);
      if (card) return { view: 'card', card };
    }
  }

  return { view: 'editor' };
}
