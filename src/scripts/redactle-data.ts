/* ---------------------------------------------------------------------------
   redactle-data.ts — texte préchargé + outils de tokenisation/normalisation
   partagés entre le rendu (Redactle.astro) et la logique (redactle.ts).
   Sujet : une sculpture romantique de l'amour.
--------------------------------------------------------------------------- */

export const TITLE = "La Naissance de Vénus";

export const TEXT = `La Naissance de Vénus est une peinture réalisée par Sandro Botticelli, l'un des plus grands artistes de la Renaissance florentine. Le tableau représente la déesse Vénus, née de l'écume de la mer, debout sur un coquillage géant. Nue et pudique, elle est poussée vers le rivage par le souffle des vents, tandis qu'une figure féminine s'apprête à la couvrir d'un manteau fleuri.

L'œuvre fut peinte à Florence vers la fin du quinzième siècle, à une époque où la cité connaissait un extraordinaire rayonnement artistique. Elle aurait été commandée par la famille Médicis, qui régnait alors sur la ville et protégeait les peintres, les poètes et les philosophes. Le sujet s'inspire des poèmes antiques et de la pensée humaniste, qui voyait dans la beauté de Vénus le reflet d'un amour idéal.

Botticelli ne cherche pas le réalisme. Le corps de la déesse est allongé, sa pose impossible, sa peau pâle comme l'ivoire. Tout concourt à une grâce irréelle : la ligne souple des cheveux dorés, la douceur des couleurs, le mouvement léger des drapés. Vénus semble flotter hors du temps.

Longtemps oubliée, la peinture fut redécouverte au dix-neuvième siècle et devint l'une des images les plus célèbres de l'art occidental. Elle incarne aujourd'hui l'idéal de beauté de la Renaissance et le génie de Florence.

Le tableau est conservé à la galerie des Offices, à Florence, où il voisine avec d'autres chefs-d'œuvre de Botticelli. Chaque année, des visiteurs venus du monde entier viennent y admirer le plus beau visage de la beauté.`;

/** minuscules, sans accents, apostrophes typographiques normalisées. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[‘’ʼ]/g, "'")
    .trim();
}

// Mots grammaticaux courts qui restent visibles (en plus de ceux de ≤ 2 lettres).
const STOP = new Set(
  [
    "les", "des", "une", "est", "son", "ses", "qui", "que", "par", "sur",
    "pour", "avec", "sans", "dans", "leur", "leurs", "cette", "ces", "cet",
    "ils", "elle", "elles", "dont", "mais", "car", "donc", "plus", "tres",
    "tout", "tous", "toute", "toutes", "fut", "furent", "etre", "ainsi",
    "comme", "aussi", "meme", "encore", "deja", "entre", "vers", "chez",
    "lors", "depuis", "selon", "contre", "nous", "vous", "ont", "aux",
    "ne", "se", "ce", "il", "on", "et", "ou", "de", "du", "la", "le", "un",
    "en", "au", "sa", "ma", "ta", "ni", "si", "y",
  ].map(normalize),
);

export function isVisible(word: string): boolean {
  const n = normalize(word);
  return n.length <= 2 || STOP.has(n);
}

export type Token =
  | { word: false; text: string }
  | { word: true; text: string; norm: string; masked: boolean };

/** Découpe le texte en mots (lettres accentuées) et séparateurs. */
export function tokenize(text: string): Token[] {
  const parts = text.split(/([A-Za-zÀ-ÖØ-öø-ÿœŒæÆ]+)/);
  const tokens: Token[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!part) continue;
    const isWord = i % 2 === 1; // capture groups en positions impaires
    if (isWord) {
      tokens.push({
        word: true,
        text: part,
        norm: normalize(part),
        masked: !isVisible(part),
      });
    } else {
      tokens.push({ word: false, text: part });
    }
  }
  return tokens;
}

// Formes acceptées pour le titre (tolérant : casse, accents, article, raccourci).
const ACCEPTED = new Set(
  ["La Naissance de Vénus", "Naissance de Vénus", "Vénus"].map(normalize),
);

/** Compare une proposition de titre aux formes acceptées (article toléré). */
export function matchesTitle(guess: string): boolean {
  const strip = (n: string) => n.replace(/^(le |la |les |l'|un |une |des )/, "").trim();
  const g = normalize(guess);
  return ACCEPTED.has(g) || ACCEPTED.has(strip(g));
}
