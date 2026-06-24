/* ---------------------------------------------------------------------------
   redactle.ts — écran 7 : révélation des mots masqués + proposition du titre.
--------------------------------------------------------------------------- */
import { matchesTitle, normalize } from "./redactle-data";

export function initRedactle(): void {
  const root = document.querySelector<HTMLElement>('[data-screen="redactle"]');
  if (!root) return;

  const wordForm = root.querySelector<HTMLFormElement>(".rdx-word-form");
  const wordInput = root.querySelector<HTMLInputElement>(".rdx-word-input");
  const titleForm = root.querySelector<HTMLFormElement>(".rdx-title-form");
  const titleInput = root.querySelector<HTMLInputElement>(".rdx-title-input");
  const countEl = root.querySelector("#rdx-count");
  const doneEl = root.querySelector<HTMLElement>("#rdx-done");
  const controls = root.querySelector<HTMLElement>("#rdx-controls");
  const titleError = root.querySelector<HTMLElement>("#rdx-title-error");
  if (!wordForm || !wordInput || !titleForm || !titleInput) return;

  const masked = [
    ...root.querySelectorAll<HTMLElement>(".rdx-word.rdx-masked"),
  ];
  const groups = new Map<string, HTMLElement[]>();
  for (const el of masked) {
    const w = el.dataset.w ?? "";
    if (!groups.has(w)) groups.set(w, []);
    groups.get(w)!.push(el);
  }

  let count = 0;
  let solved = false;

  const reveal = (el: HTMLElement) => el.classList.remove("rdx-masked");
  const shake = (el: HTMLElement) => {
    el.classList.remove("animate-parcours-shake");
    void el.offsetWidth;
    el.classList.add("animate-parcours-shake");
  };

  wordForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (solved) return;
    const g = normalize(wordInput.value);
    if (!g) return;
    count += 1;
    if (countEl) countEl.textContent = String(count);

    const grp = groups.get(g);
    if (grp && grp.some((el) => el.classList.contains("rdx-masked"))) {
      grp.forEach((el, i) => window.setTimeout(() => reveal(el), i * 70));
    } else {
      shake(wordInput);
    }
    wordInput.value = "";
    wordInput.focus();
  });

  titleForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (solved) return;
    if (matchesTitle(titleInput.value)) {
      solved = true;
      masked.forEach((el, i) => window.setTimeout(() => reveal(el), i * 18));
      if (titleError) titleError.style.opacity = "0";
      if (controls) controls.hidden = true;
      if (doneEl) {
        doneEl.hidden = false;
        doneEl.classList.add("animate-parcours-in");
      }
    } else {
      if (titleError) {
        titleError.style.opacity = "1";
        window.setTimeout(() => {
          if (titleError) titleError.style.opacity = "0";
        }, 1800);
      }
      shake(titleInput);
    }
  });
}
