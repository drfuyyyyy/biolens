/**
 * Réglages — Verrouillage de l'application (PIN + inactivité).
 */
import { useState } from "react";
import { Lock, ShieldCheck, ShieldOff, Clock, KeyRound, Trash2 } from "lucide-react";
import { toast } from "sonner";
import AppHeader from "@/components/AppHeader";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { useAppLock } from "@/components/AppLock";
import {
  clearPin,
  getDelayMs,
  hasPin,
  isAvailable,
  setDelayMs,
  setPin,
} from "@/lib/appLock";

const PIN_LENGTH = 4;
const DELAY_OPTIONS = [
  { label: "1 min", ms: 60_000 },
  { label: "2 min", ms: 120_000 },
  { label: "5 min", ms: 300_000 },
  { label: "10 min", ms: 600_000 },
  { label: "15 min", ms: 900_000 },
];

const accent = "hsl(245 58% 51%)";

export default function SecurityPage() {
  const { refresh, lock } = useAppLock();
  const [configured, setConfigured] = useState(() => hasPin());
  const [delay, setDelay] = useState(() => getDelayMs());
  const [pin1, setPin1] = useState("");
  const [pin2, setPin2] = useState("");
  const [saving, setSaving] = useState(false);
  const available = isAvailable();

  const savePin = async () => {
    if (pin1.length !== PIN_LENGTH) return;
    if (pin1 !== pin2) {
      toast.error("Les deux codes ne correspondent pas.");
      setPin2("");
      return;
    }
    setSaving(true);
    try {
      await setPin(pin1, delay);
      setConfigured(true);
      setPin1("");
      setPin2("");
      refresh();
      toast.success("Verrouillage activé.");
    } catch {
      toast.error("Impossible d'enregistrer le code.");
    } finally {
      setSaving(false);
    }
  };

  const changeDelay = (ms: number) => {
    setDelay(ms);
    if (hasPin()) {
      setDelayMs(ms);
      refresh();
      toast.success("Délai mis à jour.");
    }
  };

  const disable = () => {
    clearPin();
    setConfigured(false);
    setPin1("");
    setPin2("");
    refresh();
    toast.success("Verrouillage désactivé.");
  };

  return (
    <div style={{ minHeight: "100vh", background: "hsl(240 6% 97%)", fontFamily: "'Inter', sans-serif" }}>
      <AppHeader />
      <main style={{ maxWidth: 720, margin: "0 auto", padding: "32px 24px" }}>
        <div style={{ marginBottom: 28 }}>
          <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "hsl(240 5% 55%)", marginBottom: 8 }}>
            Réglages
          </p>
          <h1 style={{ fontSize: 28, fontWeight: 700, color: "hsl(240 5% 12%)", margin: 0 }}>
            Verrouillage de l'application
          </h1>
          <p style={{ fontSize: 14, color: "hsl(240 5% 48%)", marginTop: 8, lineHeight: 1.6 }}>
            Verrouille l'écran après une période d'inactivité, pour préserver la confidentialité des
            données patients en cas d'absence. Ne remplace pas le chiffrement du disque (FileVault).
          </p>
        </div>

        {!available && (
          <Card>
            <Row icon={<ShieldOff size={18} color="hsl(0 70% 50%)" />} title="Indisponible">
              Le verrouillage nécessite un contexte sécurisé (l'app Tauri ou localhost). Il n'est pas
              disponible dans ce contexte.
            </Row>
          </Card>
        )}

        {available && (
          <>
            {/* État */}
            <Card>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                  background: configured ? "hsl(152 55% 38% / 0.1)" : "hsl(240 5% 50% / 0.08)",
                  border: `1.5px solid ${configured ? "hsl(152 55% 38% / 0.25)" : "hsl(240 6% 86%)"}`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  {configured
                    ? <ShieldCheck size={20} color="hsl(152 55% 38%)" />
                    : <ShieldOff size={20} color="hsl(240 5% 55%)" />}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "hsl(240 5% 14%)" }}>
                    {configured ? "Verrouillage activé" : "Verrouillage désactivé"}
                  </div>
                  <div style={{ fontSize: 12.5, color: "hsl(240 5% 50%)", marginTop: 2 }}>
                    {configured
                      ? `Se verrouille après ${DELAY_OPTIONS.find((d) => d.ms === delay)?.label ?? "5 min"} d'inactivité · Cmd/Ctrl + L pour verrouiller maintenant`
                      : "Définis un code à 4 chiffres pour l'activer."}
                  </div>
                </div>
                {configured && (
                  <button onClick={lock} style={primaryBtn}>
                    <Lock size={14} /> Verrouiller
                  </button>
                )}
              </div>
            </Card>

            {/* Définir / changer le code */}
            <Card>
              <Row icon={<KeyRound size={18} color={accent} />} title={configured ? "Changer le code" : "Définir un code"}>
                Code à 4 chiffres.
              </Row>
              <div style={{ display: "flex", gap: 28, flexWrap: "wrap", marginTop: 18 }}>
                <Field label="Nouveau code">
                  <InputOTP maxLength={PIN_LENGTH} value={pin1} onChange={(v) => setPin1(v.replace(/\D/g, ""))} disabled={saving}>
                    <InputOTPGroup>
                      {Array.from({ length: PIN_LENGTH }).map((_, i) => <InputOTPSlot key={i} index={i} />)}
                    </InputOTPGroup>
                  </InputOTP>
                </Field>
                <Field label="Confirmer">
                  <InputOTP maxLength={PIN_LENGTH} value={pin2} onChange={(v) => setPin2(v.replace(/\D/g, ""))} disabled={saving}>
                    <InputOTPGroup>
                      {Array.from({ length: PIN_LENGTH }).map((_, i) => <InputOTPSlot key={i} index={i} />)}
                    </InputOTPGroup>
                  </InputOTP>
                </Field>
              </div>
              <button
                onClick={savePin}
                disabled={saving || pin1.length !== PIN_LENGTH || pin2.length !== PIN_LENGTH}
                style={{ ...primaryBtn, marginTop: 20, opacity: pin1.length === PIN_LENGTH && pin2.length === PIN_LENGTH ? 1 : 0.5 }}
              >
                <ShieldCheck size={14} /> {configured ? "Mettre à jour le code" : "Activer le verrouillage"}
              </button>
            </Card>

            {/* Délai */}
            <Card>
              <Row icon={<Clock size={18} color={accent} />} title="Délai d'inactivité">
                Durée sans activité avant le verrouillage automatique.
              </Row>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
                {DELAY_OPTIONS.map((opt) => {
                  const active = delay === opt.ms;
                  return (
                    <button
                      key={opt.ms}
                      onClick={() => changeDelay(opt.ms)}
                      style={{
                        padding: "8px 16px", borderRadius: 10, cursor: "pointer",
                        fontSize: 13, fontWeight: 600, fontFamily: "'Inter', sans-serif",
                        border: `1.5px solid ${active ? accent : "hsl(240 6% 86%)"}`,
                        background: active ? accent : "#fff",
                        color: active ? "#fff" : "hsl(240 5% 35%)",
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* Désactiver */}
            {configured && (
              <Card>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
                  <Row icon={<Trash2 size={18} color="hsl(0 70% 50%)" />} title="Désactiver le verrouillage">
                    Supprime le code. L'app ne se verrouillera plus.
                  </Row>
                  <button onClick={disable} style={{
                    padding: "9px 16px", borderRadius: 10, cursor: "pointer", flexShrink: 0,
                    fontSize: 13, fontWeight: 600, fontFamily: "'Inter', sans-serif",
                    border: "1.5px solid hsl(0 70% 50% / 0.3)", background: "hsl(0 70% 50% / 0.06)", color: "hsl(0 70% 45%)",
                  }}>
                    Désactiver
                  </button>
                </div>
              </Card>
            )}
          </>
        )}
      </main>
    </div>
  );
}

// ── Petits composants de présentation ────────────────────────────────────────

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      padding: "20px 24px", borderRadius: 16, marginBottom: 16,
      background: "#fff", border: "1.5px solid hsl(240 6% 88%)",
      boxShadow: "0 2px 8px rgba(15,23,42,0.04)",
    }}>
      {children}
    </div>
  );
}

function Row({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
      <div style={{ marginTop: 1 }}>{icon}</div>
      <div>
        <div style={{ fontSize: 15, fontWeight: 700, color: "hsl(240 5% 14%)" }}>{title}</div>
        <div style={{ fontSize: 12.5, color: "hsl(240 5% 50%)", marginTop: 2, lineHeight: 1.5 }}>{children}</div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: "block", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "hsl(240 5% 52%)", marginBottom: 8 }}>
        {label}
      </label>
      {children}
    </div>
  );
}

const primaryBtn: React.CSSProperties = {
  display: "inline-flex", alignItems: "center", gap: 7,
  padding: "9px 18px", borderRadius: 10, border: "none",
  background: accent, color: "#fff", cursor: "pointer",
  fontSize: 13, fontWeight: 700, fontFamily: "'Inter', sans-serif", flexShrink: 0,
};
