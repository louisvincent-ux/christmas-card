export type EnvelopeStyle = 'crimson' | 'emerald';

export interface CardData {
  greeting: string;
  signature: string;
  style?: EnvelopeStyle;
}

export type AppRoute =
  | { view: 'editor' }
  | { view: 'card'; card: CardData };
