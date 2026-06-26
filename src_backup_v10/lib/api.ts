// Adresse de ton backend Python
const BACKEND_URL = "http://127.0.0.1:8000";

// ── Analyser une vue (face/dos/profil) ──────────────────────────────────────
export async function analyserVue(
  mesures: Record<string, number>,
  vue: "front" | "back" | "side",
  options?: {
    taille_patient?: number;
    age_patient?: number;
    sport?: string;
  }
) {
  const response = await fetch(`${BACKEND_URL}/api/analyse`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mesures,
      vue,
      ...options,
    }),
  });

  if (!response.ok) {
    throw new Error(`Erreur backend : ${response.status}`);
  }

  return response.json();
}

// ── Rapport complet multi-vues ───────────────────────────────────────────────
export async function genererRapportComplet(data: {
  mesures_front?: Record<string, number>;
  mesures_back?: Record<string, number>;
  mesures_side?: Record<string, number>;
  taille_patient?: number;
  age_patient?: number;
  sport?: string;
  plainte_principale?: string;
}) {
  const response = await fetch(`${BACKEND_URL}/api/rapport_complet`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error(`Erreur backend : ${response.status}`);
  }

  return response.json();
}

// ── Récupérer les normes cliniques ───────────────────────────────────────────
export async function getNormes() {
  const response = await fetch(`${BACKEND_URL}/normes`);
  if (!response.ok) throw new Error("Impossible de charger les normes");
  return response.json();
}

// ── Vérifier que le backend est actif ───────────────────────────────────────
export async function verifierBackend(): Promise<boolean> {
  try {
    const response = await fetch(`${BACKEND_URL}/`);
    return response.ok;
  } catch {
    return false;
  }
}