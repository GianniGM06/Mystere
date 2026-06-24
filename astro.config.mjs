// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

// --- GitHub Pages (project site) ----------------------------------------
// Repo "Mystere" → site de projet servi sur https://<owner>.github.io/Mystere/
// En dev, base = "/" (confort). Au build, base = "/Mystere" pour que les
// assets pointent vers le bon sous-chemin.
const REPO = "Mystere";
const OWNER = "GianniGM06";

const isDev = process.argv.includes("dev");
const base = isDev ? "/" : `/${REPO}`;

export default defineConfig({
  site: `https://${OWNER}.github.io/${REPO}`,
  base,
  trailingSlash: "ignore",
  devToolbar: { enabled: false },
  // Serveur de dev : écoute en IPv4 (127.0.0.1) pour que http://localhost:4321
  // fonctionne sur Windows (sinon Vite ne bind que ::1 / IPv6). Dev uniquement.
  server: { host: "127.0.0.1" },
  vite: {
    plugins: [tailwindcss()],
  },
});
