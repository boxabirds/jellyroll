/** Explainer cards: each is shown over a stretch of the film, and may point at one layer of the picture. */
export interface Card {
  id: string;
  from: number;
  to: number;
  title: string;
  body: string;
  /** The layer this card is about; it is lit while the card shows. */
  layer?: string;
  /** Where in the game's code this lives, for those who want to read it. */
  source?: string;
}

export function activeCards(cards: readonly Card[], t: number): Card[] {
  return cards.filter(card => t >= card.from && t < card.to);
}

/** Whether the cards are showing (Tab flips it). */
export class CardVisibility {
  shown = true;
  onChange: (shown: boolean) => void = () => {};
  toggle() { this.shown = !this.shown; this.onChange(this.shown); }
}
