/**
 * Authentification du backend par token applicatif.
 *
 * Le backend BioLens protège ses routes sensibles avec un secret partagé
 * (`VITE_APP_TOKEN`, identique à `APP_TOKEN` côté serveur). Plutôt que d'éditer
 * chaque `fetch()` du code (ils existent sous plusieurs formes : helper central
 * `requestJson`, appels directs en `127.0.0.1:8000` / `localhost:8000` /
 * `${hostname}:8000`), on installe ici un intercepteur global qui ajoute
 * l'en-tête `X-App-Token` à toute requête destinée au backend.
 *
 * On cible le backend par son port (8000 par défaut, ou celui de VITE_API_URL).
 * Cela couvre les trois formes d'URL ci-dessus et le scan mobile sur le réseau
 * local, tout en laissant intactes les requêtes vers Supabase (443) et le
 * serveur de dev Vite (5173).
 *
 * Importé en tout premier dans `main.tsx` pour être actif avant tout appel.
 */
import { API_BASE } from "@/lib/api";

const APP_TOKEN = (import.meta.env.VITE_APP_TOKEN as string | undefined) ?? "";

const BACKEND_PORT = (() => {
  try {
    return new URL(API_BASE).port || "8000";
  } catch {
    return "8000";
  }
})();

function targetsBackend(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl, window.location.href);
    return url.port === BACKEND_PORT;
  } catch {
    return false;
  }
}

type PatchableWindow = Window & { __biolensFetchPatched?: boolean };

if (APP_TOKEN && typeof window !== "undefined" && !(window as PatchableWindow).__biolensFetchPatched) {
  (window as PatchableWindow).__biolensFetchPatched = true;

  const originalFetch = window.fetch.bind(window);

  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url;

    if (!targetsBackend(url)) {
      return originalFetch(input, init);
    }

    const headers = new Headers(
      init?.headers ?? (input instanceof Request ? input.headers : undefined),
    );
    // Ne pas écraser un en-tête déjà posé (ex. Authorization PSC).
    if (!headers.has("X-App-Token")) {
      headers.set("X-App-Token", APP_TOKEN);
    }
    return originalFetch(input, { ...init, headers });
  };
}
