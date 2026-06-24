/* ---------------------------------------------------------------------------
   validation.ts — écran 6 : au clic sur « Valider », envoi de l'embed Discord
   (ou test à blanc si aucun webhook n'est configuré), puis vidage du
   localStorage et passage à l'écran de confirmation.
--------------------------------------------------------------------------- */
import {
  collections,
  CATEGORIES,
  sealParcours,
  goTo,
} from "../stores/parcours";

const DISCORD_COLOR = 15710515; // valeur du cahier des charges

type Embed = {
  embeds: {
    title: string;
    color: number;
    timestamp: string;
    fields: { name: string; value: string }[];
  }[];
};

function buildPayload(): Embed {
  const fields = CATEGORIES.map((cat) => {
    const items = collections[cat.key];
    const value = items.length
      ? items.map((it) => `• [${it.title}](${it.url})`).join("\n").slice(0, 1024)
      : "—";
    return { name: cat.discord, value };
  });

  return {
    embeds: [
      {
        title: "Nouveau parcours validé",
        color: DISCORD_COLOR,
        timestamp: new Date().toISOString(),
        fields,
      },
    ],
  };
}

export function initValidation(): void {
  const btn = document.getElementById(
    "recap-validate",
  ) as HTMLButtonElement | null;
  const errorEl = document.getElementById("recap-error");
  if (!btn) return;

  btn.addEventListener("click", async () => {
    if (btn.disabled) return;
    btn.disabled = true;
    if (errorEl) errorEl.style.opacity = "0";

    const payload = buildPayload();
    // Exposé pour vérification en dev (test à blanc).
    (window as unknown as { __parcoursPayload?: Embed }).__parcoursPayload =
      payload;

    const webhook = import.meta.env.PUBLIC_DISCORD_WEBHOOK as
      | string
      | undefined;

    try {
      if (webhook) {
        const res = await fetch(webhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error(`Webhook HTTP ${res.status}`);
      } else {
        // Test à blanc : aucun webhook configuré, on n'envoie rien.
        console.info(
          "[parcours] Test à blanc — PUBLIC_DISCORD_WEBHOOK non défini. Payload qui SERAIT envoyé :",
          payload,
        );
      }

      // Envoi réussi (ou test à blanc) → on scelle (vide + bloque) et on confirme.
      sealParcours();
      goTo("validation");
    } catch (err) {
      console.error("[parcours] Échec de l'envoi du webhook :", err);
      if (errorEl) errorEl.style.opacity = "1";
      btn.disabled = false;
    }
  });
}
