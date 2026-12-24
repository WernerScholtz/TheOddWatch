/** What is in the souvenir camera. Colours are what black and white turn into. */
export interface Film {
  label: string;
  /** 0 = black and white */
  color: number;
  contrast: number;
  low: [number, number, number];
  high: [number, number, number];
  grain: number;
}

export const FILMS = {
  plain: { label: 'As it is', color: 1, contrast: 1, low: [0, 0, 0], high: [1, 1, 1], grain: 1 },
  year12: { label: 'Year 12', color: 0.8, contrast: 0.92, low: [0.085, 0.05, 0.07], high: [1, 0.955, 0.84], grain: 1.8 },
  night: { label: 'Night shift', color: 0.5, contrast: 1.1, low: [0, 0.022, 0.07], high: [0.86, 0.95, 1], grain: 1.4 },
  newsprint: { label: 'Newsprint', color: 0, contrast: 1.28, low: [0.035, 0.034, 0.032], high: [0.96, 0.95, 0.915], grain: 3 },
  phosphor: { label: 'Phosphor', color: 0, contrast: 1.18, low: [0, 0.04, 0.022], high: [0.62, 1, 0.7], grain: 2 },
  violet: { label: 'Violet hour', color: 1.08, contrast: 1.03, low: [0.075, 0, 0.12], high: [1, 0.9, 0.87], grain: 1.2 },
} satisfies Record<string, Film>;

export type FilmName = keyof typeof FILMS;
