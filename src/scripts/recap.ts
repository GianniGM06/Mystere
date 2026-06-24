/* ---------------------------------------------------------------------------
   recap.ts — écran 5 : rendu (lecture seule, plus valorisé) de la sélection,
   reconstruit à chaque entrée sur l'écran pour refléter les modifications.
--------------------------------------------------------------------------- */
import {
  collections,
  CATEGORIES,
  totalCount,
  type LinkItem,
} from "../stores/parcours";

function faviconUrl(domain: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
}

function buildThumb(item: LinkItem): HTMLElement {
  const thumb = document.createElement("div");
  thumb.className =
    "flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-foreground/10 bg-secondary shadow-sm";
  const img = document.createElement("img");
  img.alt = "";
  img.referrerPolicy = "no-referrer";
  const useFavicon = () => {
    img.src = faviconUrl(item.domain);
    img.className = "h-10 w-10 object-contain opacity-80";
    img.onerror = () => {
      img.style.display = "none";
    };
  };
  if (item.image) {
    img.src = item.image;
    img.className = "h-full w-full object-cover";
    img.onerror = useFavicon;
  } else {
    useFavicon();
  }
  thumb.appendChild(img);
  return thumb;
}

function buildCard(item: LinkItem): HTMLLIElement {
  const li = document.createElement("li");
  li.className =
    "flex items-center gap-6 rounded-3xl border border-foreground/10 bg-card/50 p-5 shadow-sm";
  li.appendChild(buildThumb(item));

  const body = document.createElement("div");
  body.className = "min-w-0 flex-1";
  const title = document.createElement("p");
  title.className =
    "text-pretty font-serif text-2xl font-light leading-snug text-foreground";
  title.textContent = item.title;
  const domain = document.createElement("p");
  domain.className =
    "mt-1 truncate font-sans text-xs tracking-wide text-muted-foreground";
  domain.textContent = item.domain;
  body.append(title, domain);
  li.appendChild(body);
  return li;
}

function render(container: HTMLElement): void {
  container.innerHTML = "";
  for (const cat of CATEGORIES) {
    const items = collections[cat.key];

    const section = document.createElement("section");
    section.className = "animate-parcours-in flex flex-col";

    const h2 = document.createElement("h2");
    h2.className =
      "font-serif text-4xl font-light italic leading-tight tracking-tight text-foreground sm:text-5xl";
    h2.textContent = cat.title;
    section.appendChild(h2);

    const hr = document.createElement("hr");
    hr.className = "mt-5 h-px w-full border-0 bg-foreground/20";
    section.appendChild(hr);

    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.className =
        "mt-8 font-serif text-xl font-light italic leading-relaxed text-muted-foreground";
      empty.textContent = "Rien n'a été déposé ici.";
      section.appendChild(empty);
    } else {
      const ul = document.createElement("ul");
      ul.className = "mt-10 flex flex-col gap-6";
      for (const item of items) ul.appendChild(buildCard(item));
      section.appendChild(ul);
    }

    container.appendChild(section);
  }
}

export function initRecap(): void {
  const container = document.getElementById("recap-sections");
  const validateBtn = document.getElementById(
    "recap-validate",
  ) as HTMLButtonElement | null;
  if (!container) return;

  document.addEventListener("parcours:enter", (e) => {
    const stage = (e as CustomEvent).detail?.stage;
    if (stage !== "recap") return;
    render(container);
    // On n'envoie pas un parcours entièrement vide.
    if (validateBtn) validateBtn.disabled = totalCount() === 0;
  });
}
