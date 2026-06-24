/* ---------------------------------------------------------------------------
   parcours.ts — orchestrateur central du parcours
   - machine à états des écrans (stages) + transitions douces
   - modèle de données de la collecte + persistance localStorage
   Les logiques spécifiques d'écran (énigme, collecte, validation, redactle)
   importent ce module et s'y branchent.
--------------------------------------------------------------------------- */

export type Stage =
  | "intro"
  | "puzzle"
  | "presentation"
  | "collection"
  | "recap"
  | "validation"
  | "redactle"
  | "final";

export const STAGES: Stage[] = [
  "intro",
  "puzzle",
  "presentation",
  "collection",
  "recap",
  "validation",
  "redactle",
  "final",
];

export type CategoryKey = "seule" | "surToi" | "surMoi";

export const CATEGORY_KEYS: CategoryKey[] = ["seule", "surToi", "surMoi"];

export type Category = {
  key: CategoryKey;
  title: string; // libellé affiché (verbatim brief)
  subtitle: string; // rappel discret « tu peux laisser vide »
  discord: string; // nom du champ dans l'embed Discord
};

export const CATEGORIES: Category[] = [
  {
    key: "seule",
    title: "Que tu aimerais utiliser seule",
    subtitle: "Tu peux laisser vide.",
    discord: "Pour elle, seule",
  },
  {
    key: "surToi",
    title: "Que tu aimerais que j'utilise sur toi",
    subtitle: "Tu peux laisser vide.",
    discord: "Pour elle, par moi",
  },
  {
    key: "surMoi",
    title: "Que tu aimerais utiliser sur moi",
    subtitle: "Tu peux laisser vide.",
    discord: "Pour moi, par elle",
  },
];

export type LinkItem = {
  id: string;
  url: string;
  title: string;
  domain: string;
  image: string | null;
};

export type Collections = Record<CategoryKey, LinkItem[]>;

const STORAGE_KEY = "parcours-state-v1";

type PersistedState = {
  stage: Stage;
  collections: Collections;
};

function emptyCollections(): Collections {
  return { seule: [], surToi: [], surMoi: [] };
}

/* --------------------------------- État ---------------------------------- */

export const collections: Collections = emptyCollections();
let currentStage: Stage = "intro";
// Une fois le parcours validé, on scelle : plus aucune écriture localStorage.
let sealed = false;

type Listener = (c: Collections) => void;
const listeners: Listener[] = [];

export function onCollectionsChange(fn: Listener): void {
  listeners.push(fn);
}

function emit(): void {
  for (const fn of listeners) fn(collections);
}

export function totalCount(): number {
  return CATEGORY_KEYS.reduce((n, k) => n + collections[k].length, 0);
}

/* ------------------------------ Persistance ------------------------------ */

export function save(): void {
  if (sealed) return;
  try {
    const data: PersistedState = { stage: currentStage, collections };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* localStorage indisponible : on continue sans persistance */
  }
}

/** Scelle le parcours après validation : vide le state et bloque toute sauvegarde. */
export function sealParcours(): void {
  sealed = true;
  clearStorage();
}

function restore(): Stage | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<PersistedState>;
    if (data.collections) {
      for (const k of CATEGORY_KEYS) {
        const list = data.collections[k];
        if (Array.isArray(list)) collections[k] = list as LinkItem[];
      }
    }
    return (data.stage as Stage) ?? null;
  } catch {
    return null;
  }
}

export function clearStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* no-op */
  }
  for (const k of CATEGORY_KEYS) collections[k] = [];
  emit();
}

/* ------------------------------ Mutations -------------------------------- */

export function addLink(key: CategoryKey, item: LinkItem): void {
  collections[key].push(item);
  emit();
  save();
}

export function updateLink(key: CategoryKey, id: string, patch: Partial<LinkItem>): void {
  const list = collections[key];
  const i = list.findIndex((it) => it.id === id);
  if (i >= 0) {
    list[i] = { ...list[i], ...patch };
    emit();
    save();
  }
}

export function removeLink(key: CategoryKey, id: string): void {
  collections[key] = collections[key].filter((it) => it.id !== id);
  emit();
  save();
}

/* ------------------------- Navigation / écrans --------------------------- */

const screenEls = new Map<Stage, HTMLElement>();

export function currentStageValue(): Stage {
  return currentStage;
}

function applyVisible(stage: Stage): void {
  for (const [s, el] of screenEls) {
    el.hidden = s !== stage;
  }
}

/**
 * Transition vers un écran : fade-out de l'actuel, fade-in du suivant.
 * Si `instant`, on saute l'animation (restauration / premier rendu).
 */
export function goTo(stage: Stage, instant = false): void {
  const from = screenEls.get(currentStage);
  const to = screenEls.get(stage);
  if (!to) return;

  const finish = () => {
    if (from && from !== to) {
      from.hidden = true;
      from.classList.remove("animate-parcours-out");
    }
    currentStage = stage;
    applyVisible(stage);
    to.classList.remove("animate-parcours-out");
    if (!instant) {
      to.classList.remove("animate-parcours-in");
      // reflow pour rejouer l'animation
      void to.offsetWidth;
      to.classList.add("animate-parcours-in");
    }
    window.scrollTo({ top: 0, behavior: instant ? "auto" : "smooth" });
    save();
    document.dispatchEvent(new CustomEvent("parcours:enter", { detail: { stage } }));
  };

  if (instant || !from || from === to) {
    finish();
    return;
  }

  from.classList.add("animate-parcours-out");
  window.setTimeout(finish, 380);
}

/* --------------------------------- Init ---------------------------------- */

export function initParcours(): void {
  document.querySelectorAll<HTMLElement>("[data-screen]").forEach((el) => {
    const stage = el.dataset.screen as Stage;
    screenEls.set(stage, el);
  });

  // Boutons de progression : [data-goto="stage"]
  document.addEventListener("click", (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-goto]");
    if (!target) return;
    const stage = target.dataset.goto as Stage;
    if (stage) goTo(stage);
  });

  // Restauration : on ne saute jamais l'énigme (sécurité), donc si l'état
  // sauvegardé est au-delà de la collecte sans être validé, on revient à la
  // collecte ; sinon on démarre à l'intro.
  const restoredStage = restore();
  let start: Stage = "intro";
  if (restoredStage && totalCount() > 0) {
    // l'utilisatrice avait commencé à collecter : on la ramène à la collecte
    start = restoredStage === "recap" ? "recap" : "collection";
  }

  applyVisible(start);
  currentStage = start;
  emit();
  document.dispatchEvent(new CustomEvent("parcours:enter", { detail: { stage: start } }));
}
