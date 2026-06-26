/**
 * Verrou applicatif : provider global + écran de déverrouillage.
 *
 * - Verrouille automatiquement après un délai d'inactivité (si un PIN est défini).
 * - Verrouillage manuel via le contexte `useAppLock().lock()` ou le raccourci
 *   Cmd/Ctrl + L.
 * - Ne verrouille jamais si aucun PIN n'est configuré (fonction dormante).
 *
 * L'app reste montée sous l'overlay : aucun état n'est perdu au déverrouillage.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Lock, ShieldAlert } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { getDelayMs, getPinLength, hasPin, verifyPin } from "@/lib/appLock";

type LockContextValue = {
  /** Verrouille immédiatement (sans effet si aucun PIN n'est défini). */
  lock: () => void;
  /** Vrai si un PIN est configuré. */
  enabled: boolean;
  /** À appeler après modification du PIN dans les réglages. */
  refresh: () => void;
};

const LockContext = createContext<LockContextValue>({
  lock: () => {},
  enabled: false,
  refresh: () => {},
});

export const useAppLock = () => useContext(LockContext);

const ACTIVITY_EVENTS = ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "wheel"] as const;

export default function AppLock({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(() => hasPin());
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const [checking, setChecking] = useState(false);
  const timerRef = useRef<number | null>(null);
  const pinLength = getPinLength();

  const refresh = useCallback(() => setEnabled(hasPin()), []);

  const lock = useCallback(() => {
    if (!hasPin()) return;
    setPin("");
    setError(false);
    setLocked(true);
  }, []);

  // ── Minuteur d'inactivité ───────────────────────────────────────────────────
  useEffect(() => {
    if (!enabled || locked) return;

    const delay = getDelayMs();
    const reset = () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(lock, delay);
    };
    reset();

    // Throttle : ne pas réinitialiser le minuteur à chaque micro-mouvement.
    let last = 0;
    const onActivity = () => {
      const now = Date.now();
      if (now - last < 1000) return;
      last = now;
      reset();
    };
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));

    return () => {
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, onActivity));
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [enabled, locked, lock]);

  // ── Raccourci clavier : Cmd/Ctrl + L ─────────────────────────────────────────
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "l" || e.key === "L")) {
        e.preventDefault();
        lock();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, lock]);

  // ── Vérification du PIN quand il est complet ─────────────────────────────────
  useEffect(() => {
    if (!locked || pin.length < pinLength) return;
    let cancelled = false;
    setChecking(true);
    verifyPin(pin).then((ok) => {
      if (cancelled) return;
      setChecking(false);
      if (ok) {
        setLocked(false);
        setPin("");
        setError(false);
      } else {
        setError(true);
        setPin("");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [pin, locked, pinLength]);

  return (
    <LockContext.Provider value={{ lock, enabled, refresh }}>
      {children}
      {locked && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Application verrouillée"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 99999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "hsl(240 12% 8% / 0.75)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            fontFamily: "'Inter', sans-serif",
          }}
        >
          <div
            style={{
              width: "min(92vw, 360px)",
              background: "#fff",
              borderRadius: 20,
              padding: "32px 28px",
              boxShadow: "0 24px 60px rgba(0,0,0,0.35)",
              textAlign: "center",
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 16,
                margin: "0 auto 16px",
                background: "hsl(245 58% 51% / 0.1)",
                border: "1.5px solid hsl(245 58% 51% / 0.22)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Lock size={26} color="hsl(245 58% 51%)" strokeWidth={1.9} />
            </div>

            <h2 style={{ fontSize: 19, fontWeight: 700, color: "hsl(240 5% 12%)", margin: 0 }}>
              Application verrouillée
            </h2>
            <p style={{ fontSize: 13, color: "hsl(240 5% 50%)", margin: "6px 0 22px" }}>
              Saisis ton code pour reprendre.
            </p>

            <div style={{ display: "flex", justifyContent: "center" }}>
              <InputOTP
                maxLength={pinLength}
                value={pin}
                onChange={(v) => {
                  setError(false);
                  setPin(v.replace(/\D/g, ""));
                }}
                disabled={checking}
                autoFocus
              >
                <InputOTPGroup>
                  {Array.from({ length: pinLength }).map((_, i) => (
                    <InputOTPSlot key={i} index={i} />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>

            {error && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  marginTop: 16,
                  fontSize: 13,
                  fontWeight: 600,
                  color: "hsl(0 70% 50%)",
                }}
              >
                <ShieldAlert size={15} /> Code incorrect
              </div>
            )}
          </div>
        </div>
      )}
    </LockContext.Provider>
  );
}
