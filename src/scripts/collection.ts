/* ---------------------------------------------------------------------------
   collection.ts — écran 4 : ajout/retrait de liens, aperçus microlink.io,
   persistance via le store. Le store reste la source de vérité (le récap et la
   validation le relisent).
--------------------------------------------------------------------------- */
import {
  addLink,
  removeLink,
  updateLink,
  collections,
  type CategoryKey,
  type LinkItem,
} from "../stores/parcours";

function normalizeUrl(raw: string): string | null {
  let u = raw.trim();
  if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  try {
    const parsed = new URL(u);
    if (!parsed.hostname.includes(".")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function faviconUrl(domain: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
}

/** Déduit un titre lisible depuis l'URL (dernier segment du chemin), ex.
 *  /products/cocotte-oeuf-vibrant-telecommande → "Cocotte oeuf vibrant telecommande".
 *  Sert de repli quand l'aperçu distant (microlink) échoue — fréquent sur les
 *  sites avec protection antibot, où ni le titre ni l'image ne sont récupérables. */
function titleFromUrl(url: string): string | null {
  try {
    const { pathname } = new URL(url);
    const slug = pathname.split("/").filter(Boolean).pop();
    if (!slug) return null;
    const words = decodeURIComponent(slug)
      .replace(/\.[a-z0-9]+$/i, "") // extension éventuelle (.html, .php…)
      .replace(/[-_]+/g, " ")
      .trim();
    if (!words) return null;
    return words.charAt(0).toUpperCase() + words.slice(1);
  } catch {
    return null;
  }
}

type MicroResult = { title: string | null; image: string | null };

async function microlink(url: string): Promise<MicroResult> {
  const res = await fetch(
    `https://api.microlink.io?url=${encodeURIComponent(url)}`,
  );
  const json = await res.json();
  if (json && json.status === "success" && json.data) {
    return {
      title: json.data.title ?? json.data.publisher ?? null,
      image: json.data.image?.url ?? json.data.logo?.url ?? null,
    };
  }
  throw new Error("microlink: réponse inattendue");
}

const CARD_SKELETON = `
  <div class="thumb flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-foreground/10 bg-secondary shadow-sm"></div>
  <div class="min-w-0 flex-1">
    <p class="card-title truncate font-serif text-xl font-light leading-snug text-foreground"></p>
    <p class="card-domain mt-0.5 truncate font-sans text-xs tracking-wide text-muted-foreground"></p>
  </div>
  <button type="button" class="remove-btn absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground/60 transition-colors duration-200 hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" aria-label="Retirer ce lien">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
  </button>`;

function setThumb(li: HTMLElement, item: LinkItem): void {
  const thumb = li.querySelector(".thumb");
  if (!thumb) return;
  thumb.innerHTML = "";
  const img = document.createElement("img");
  img.alt = "";
  img.referrerPolicy = "no-referrer";
  const useFavicon = () => {
    img.src = faviconUrl(item.domain);
    img.className = "h-8 w-8 object-contain opacity-80";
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
}

function fillCard(li: HTMLElement, item: LinkItem): void {
  const title = li.querySelector(".card-title");
  const domain = li.querySelector(".card-domain");
  if (title) title.textContent = item.title;
  if (domain) domain.textContent = item.domain;
  setThumb(li, item);
}

function buildCard(item: LinkItem): HTMLLIElement {
  const li = document.createElement("li");
  li.dataset.id = item.id;
  li.className =
    "animate-parcours-in group relative flex items-center gap-4 rounded-2xl border border-foreground/10 bg-card/50 p-3 pr-10";
  li.innerHTML = CARD_SKELETON;
  fillCard(li, item);
  return li;
}

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function initCollection(): void {
  const sections =
    document.querySelectorAll<HTMLElement>("[data-cat]");

  sections.forEach((section) => {
    const key = section.dataset.cat as CategoryKey;
    const form = section.querySelector<HTMLFormElement>(".add-form");
    const input = section.querySelector<HTMLInputElement>(".add-input");
    const list = section.querySelector<HTMLUListElement>(".cards");
    if (!form || !input || !list) return;

    // 1) Rendu des liens restaurés depuis localStorage
    for (const item of collections[key]) {
      const li = buildCard(item);
      li.classList.remove("animate-parcours-in");
      list.appendChild(li);
    }

    // 2) Ajout
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const url = normalizeUrl(input.value);
      if (!url) {
        input.classList.remove("animate-parcours-shake");
        void input.offsetWidth;
        input.classList.add("animate-parcours-shake");
        return;
      }
      const domain = domainOf(url);
      // Repli immédiat : titre déduit de l'URL (ou domaine si rien d'exploitable).
      const fallbackTitle = titleFromUrl(url) || domain;
      const item: LinkItem = {
        id: makeId(),
        url,
        title: fallbackTitle,
        domain,
        image: null,
      };
      addLink(key, item);
      list.appendChild(buildCard(item));
      input.value = "";
      input.focus();

      // 3) Aperçu microlink (asynchrone) — patch carte + store si succès.
      //    En cas d'échec (antibot, quota…), on garde le titre déduit de l'URL.
      microlink(url)
        .then(({ title, image }) => {
          const patch = { title: title || fallbackTitle, image: image || null };
          updateLink(key, item.id, patch);
          const li = list.querySelector<HTMLElement>(
            `[data-id="${item.id}"]`,
          );
          if (li) fillCard(li, { ...item, ...patch });
        })
        .catch(() => {
          /* échec : on garde l'URL nue + favicon (déjà affichés) */
        });
    });

    // 4) Retrait (délégation)
    list.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest(".remove-btn");
      if (!btn) return;
      const li = btn.closest("li");
      if (!li || !li.dataset.id) return;
      removeLink(key, li.dataset.id);
      li.classList.add("animate-parcours-out");
      window.setTimeout(() => li.remove(), 380);
    });
  });
}
