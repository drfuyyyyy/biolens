/**
 * Verrou applicatif local — stockage sécurisé du code PIN.
 *
 * But : sur un poste mono-praticien, permettre de verrouiller rapidement l'app
 * en cas d'absence (confidentialité devant le patient). Ce n'est PAS la
 * protection des données au repos — ça reste le rôle de FileVault / session macOS.
 *
 * Le PIN n'est jamais stocké en clair : on garde uniquement un dérivé PBKDF2
 * (SHA-256, sel aléatoire), dans localStorage. La comparaison se fait à temps
 * constant.
 */

const STORAGE_KEY = "biolens.applock.v1";
const PBKDF2_ITERATIONS = 150_000;
const DEFAULT_DELAY_MS = 5 * 60 * 1000; // 5 min

type LockConfig = {
  saltB64: string;
  hashB64: string;
  iterations: number;
  pinLength: number;
  delayMs: number;
};

function bytesToB64(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (const b of arr) s += String.fromCharCode(b);
  return btoa(s);
}

function b64ToBytes(s: string): Uint8Array {
  const bin = atob(s);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

function read(): LockConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as LockConfig) : null;
  } catch {
    return null;
  }
}

function write(cfg: LockConfig): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
}

/** Web Crypto disponible (contexte sécurisé : Tauri, localhost, https). */
export function isAvailable(): boolean {
  return typeof crypto !== "undefined" && !!crypto.subtle;
}

export function hasPin(): boolean {
  const c = read();
  return !!(c && c.hashB64);
}

export function getDelayMs(): number {
  return read()?.delayMs ?? DEFAULT_DELAY_MS;
}

export function getPinLength(): number {
  return read()?.pinLength ?? 4;
}

async function derive(pin: string, salt: Uint8Array, iterations: number): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    keyMaterial,
    256,
  );
  return bytesToB64(bits);
}

/** Définit (ou remplace) le PIN. Conserve le délai courant si non précisé. */
export async function setPin(pin: string, delayMs?: number): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hashB64 = await derive(pin, salt, PBKDF2_ITERATIONS);
  write({
    saltB64: bytesToB64(salt),
    hashB64,
    iterations: PBKDF2_ITERATIONS,
    pinLength: pin.length,
    delayMs: delayMs ?? getDelayMs(),
  });
}

export async function verifyPin(pin: string): Promise<boolean> {
  const c = read();
  if (!c) return false;
  const candidate = await derive(pin, b64ToBytes(c.saltB64), c.iterations);
  // Comparaison à temps constant.
  if (candidate.length !== c.hashB64.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) {
    diff |= candidate.charCodeAt(i) ^ c.hashB64.charCodeAt(i);
  }
  return diff === 0;
}

export function setDelayMs(delayMs: number): void {
  const c = read();
  if (c) write({ ...c, delayMs });
}

/** Désactive le verrou (supprime le PIN). */
export function clearPin(): void {
  localStorage.removeItem(STORAGE_KEY);
}
