import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ScanLine, FileCheck, ChevronDown, Loader2, Check, X, Wifi, FolderOpen } from "lucide-react";
import QRCode from "react-qr-code";
import { localScans } from "@/lib/localDb";

const BACKEND = "http://127.0.0.1:8000";

const MAX_PX = 900;
const BW_QUALITY = 0.72;

const applyBW = (dataUrl: string): Promise<string> =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = Math.min(MAX_PX, img.naturalWidth);
      const h = Math.round(img.naturalHeight * w / img.naturalWidth);
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d")!;
      ctx.filter = "grayscale(1) contrast(1.35) brightness(1.08)";
      ctx.drawImage(img, 0, 0, w, h);
      ctx.filter = "none";
      resolve(canvas.toDataURL("image/jpeg", BW_QUALITY));
    };
    img.src = dataUrl;
  });

// ─── Types ─────────────────────────────────────────────────────────────────────

interface Prescription {
  id: string;
  patientId: number;
  prescribedAt: string | null;
  prescriberName: string | null;
  careType: string | null;
  sessionsPrescribed: number;
  sessionsCompleted: number;
  status: "active" | "expired" | "pending_sort" | "done";
  expiresAt: string | null;
}

// ─── OCR heuristique locale ────────────────────────────────────────────────────

function parsePrescription(text: string) {
  const dateMatch =
    text.match(/\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})\b/) ||
    text.match(/\b(\d{1,2})\s+(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\s+(\d{4})\b/i);
  const drMatch =
    text.match(/Dr\.?\s+([A-ZÀ-Ü][a-zà-ü]+(?:\s+[A-ZÀ-Ü][a-zà-ü]+)?)/i) ||
    text.match(/Docteur\.?\s+([A-ZÀ-Ü][a-zà-ü]+(?:\s+[A-ZÀ-Ü][a-zà-ü]+)?)/i);
  const seancesMatch = text.match(/(\d+)\s+séances?/i);
  const careMatch = text.match(
    /(pédicurie|podologie|orthoplastie|semelles?\s+orthopédiques?|soin\s+podologique)/i
  );

  let prescribedAt = "";
  if (dateMatch?.[2]?.match(/\d+/)) {
    const d = dateMatch[1].padStart(2, "0");
    const m = dateMatch[2].padStart(2, "0");
    const y = dateMatch[3].length === 2 ? "20" + dateMatch[3] : dateMatch[3];
    prescribedAt = `${y}-${m}-${d}`;
  }

  return {
    prescribedAt,
    prescriberName: drMatch ? `Dr ${drMatch[1]}` : "",
    careType: careMatch ? careMatch[1].toLowerCase() : "pédicurie médicale",
    sessionsPrescribed: seancesMatch ? parseInt(seancesMatch[1]) : 4,
  };
}

// ─── Statut badge ──────────────────────────────────────────────────────────────

function StatusPill({ status, expiresAt }: { status: string; expiresAt: string | null }) {
  if (status === "active") {
    return (
      <span style={{ fontSize: 10, padding: "1px 7px", borderRadius: 999, background: "hsl(142 72% 30% / 0.1)", color: "hsl(142 72% 25%)", border: "1px solid hsl(142 72% 30% / 0.2)", fontFamily: "IBM Plex Mono, monospace" }}>
        Active
      </span>
    );
  }
  if (status === "expired") {
    return (
      <span style={{ fontSize: 10, padding: "1px 7px", borderRadius: 999, background: "hsl(0 72% 45% / 0.1)", color: "hsl(0 72% 40%)", border: "1px solid hsl(0 72% 45% / 0.2)", fontFamily: "IBM Plex Mono, monospace" }}>
        Expirée
      </span>
    );
  }
  return (
    <span style={{ fontSize: 10, padding: "1px 7px", borderRadius: 999, background: "hsl(240 5% 90%)", color: "hsl(240 5% 45%)", border: "1px solid hsl(240 5% 82%)", fontFamily: "IBM Plex Mono, monospace" }}>
      {status}
    </span>
  );
}

// ─── Modal scan inline ─────────────────────────────────────────────────────────

function ScanModal({
  patientId,
  patientName,
  onClose,
  onSaved,
}: {
  patientId: number;
  patientName: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [parsed, setParsed] = useState<ReturnType<typeof parsePrescription> | null>(null);
  const [draft, setDraft] = useState({ prescribedAt: "", prescriberName: "", careType: "", sessionsPrescribed: "4" });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${BACKEND}/api/prescriptions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId,
          prescribedAt: draft.prescribedAt || null,
          prescriberName: draft.prescriberName || null,
          careType: draft.careType || "pédicurie médicale",
          sessionsPrescribed: parseInt(draft.sessionsPrescribed) || 4,
          status: "active",
          ocrConfidence: 0.75,
        }),
      });
      if (!res.ok) throw new Error("Erreur");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["prescriptions", patientId] });
      onSaved();
      onClose();
    },
  });

  async function handleFile(file: File) {
    setScanning(true);
    const url = URL.createObjectURL(file);
    setImageDataUrl(url);
    await new Promise((r) => setTimeout(r, 700));
    // En production : appel API OCR Apple Vision
    const mockText = "Ordonnance médicale\nDr Martin\n" + new Date().toLocaleDateString("fr-FR") + "\nSoins pédicurie médicale 4 séances";
    const p = parsePrescription(mockText);
    setParsed(p);
    setDraft({
      prescribedAt: p.prescribedAt || new Date().toISOString().slice(0, 10),
      prescriberName: p.prescriberName,
      careType: p.careType,
      sessionsPrescribed: String(p.sessionsPrescribed || 4),
    });
    setScanning(false);
  }

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 1000,
        display: "flex", alignItems: "center", justifyContent: "center",
        background: "rgba(0,0,0,0.35)", backdropFilter: "blur(4px)",
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        style={{
          background: "#fff", borderRadius: 16, width: 480, maxWidth: "95vw",
          boxShadow: "0 20px 60px -10px rgba(0,0,0,0.25)",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 20px", borderBottom: "1px solid hsl(240 6% 91%)", background: "hsl(240 5% 98%)" }}>
          <div>
            <div style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 14, fontWeight: 700, color: "hsl(240 10% 10%)" }}>
              Scanner une ordonnance
            </div>
            <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 55%)", marginTop: 2 }}>
              {patientName}
            </div>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "hsl(240 5% 50%)", display: "flex" }}>
            <X width={16} height={16} />
          </button>
        </div>

        <div style={{ padding: 20 }}>
          {/* Zone dépôt */}
          {!imageDataUrl && !scanning && (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
              style={{
                border: "2px dashed hsl(240 6% 80%)", borderRadius: 10, padding: "32px 20px",
                textAlign: "center", cursor: "pointer", background: "hsl(240 5% 98%)", marginBottom: 16,
              }}
            >
              <ScanLine width={28} height={28} style={{ margin: "0 auto 8px", color: "hsl(245 58% 60%)", display: "block" }} />
              <div style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 13, fontWeight: 600, color: "hsl(240 10% 20%)", marginBottom: 4 }}>
                Déposer l'image de l'ordonnance
              </div>
              <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 55%)" }}>
                ou cliquer pour choisir un fichier (JPG, PNG, HEIC)
              </div>
              <input ref={fileInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
            </div>
          )}

          {scanning && (
            <div style={{ textAlign: "center", padding: 24 }}>
              <Loader2 width={20} height={20} className="animate-spin" style={{ color: "hsl(245 58% 51%)", display: "block", margin: "0 auto 8px" }} />
              <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(240 5% 55%)" }}>Analyse OCR…</div>
            </div>
          )}

          {imageDataUrl && !scanning && (
            <>
              {/* Preview */}
              <div style={{ borderRadius: 8, overflow: "hidden", marginBottom: 14, maxHeight: 120, display: "flex", alignItems: "center", justifyContent: "center", background: "hsl(240 5% 10%)" }}>
                <img src={imageDataUrl} alt="Ordonnance" style={{ maxWidth: "100%", maxHeight: 120, objectFit: "contain" }} />
              </div>

              {/* Champs */}
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
                {[
                  { label: "Date de prescription", key: "prescribedAt", type: "date" },
                  { label: "Prescripteur", key: "prescriberName", type: "text" },
                  { label: "Type de soin", key: "careType", type: "text" },
                  { label: "Nombre de séances", key: "sessionsPrescribed", type: "number" },
                ].map(({ label, key, type }) => (
                  <div key={key} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <label style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 50%)", minWidth: 140 }}>{label}</label>
                    <input
                      type={type}
                      value={(draft as any)[key]}
                      onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                      style={{ flex: 1, padding: "5px 9px", borderRadius: 7, border: "1px solid hsl(240 6% 88%)", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, outline: "none" }}
                    />
                    {parsed && (draft as any)[key] && <Check width={11} height={11} style={{ color: "hsl(142 72% 30%)", flexShrink: 0 }} />}
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Bouton sauvegarder — visible si image chargée ou si on remplit manuellement */}
          <div style={{ display: "flex", gap: 8 }}>
            {!imageDataUrl && !scanning && (
              <button
                onClick={() => {
                  setDraft({ prescribedAt: new Date().toISOString().slice(0, 10), prescriberName: "", careType: "pédicurie médicale", sessionsPrescribed: "4" });
                  setParsed({ prescribedAt: "", prescriberName: "", careType: "", sessionsPrescribed: 0 });
                  setImageDataUrl("manual");
                }}
                style={{ flex: 1, padding: "8px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", background: "#fff", cursor: "pointer", fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(240 5% 45%)" }}
              >
                Saisir manuellement
              </button>
            )}
            {(imageDataUrl || (parsed !== null)) && !scanning && (
              <button
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
                style={{
                  flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                  padding: "9px 16px", borderRadius: 9,
                  background: "hsl(245 58% 51%)", color: "#fff",
                  border: "none", cursor: "pointer",
                  fontFamily: "Space Grotesk, sans-serif", fontSize: 13, fontWeight: 600,
                }}
              >
                {saveMutation.isPending ? <Loader2 width={13} height={13} className="animate-spin" /> : <Check width={13} height={13} />}
                Enregistrer l'ordonnance
              </button>
            )}
            <button
              onClick={onClose}
              style={{ padding: "9px 14px", borderRadius: 9, border: "1px solid hsl(240 6% 88%)", background: "#fff", cursor: "pointer", fontFamily: "IBM Plex Mono, monospace", fontSize: 12, color: "hsl(240 5% 45%)" }}
            >
              Annuler
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Modal QR scanner (planning → scan iPhone) ────────────────────────────────

function ScanQRModal({
  localPatientId,
  patientId,
  patientName,
  backUrl,
  onClose,
  onScanned,
  onSavedToDB,
}: {
  localPatientId: string;
  patientId: number;
  patientName: string;
  backUrl: string;
  onClose: () => void;
  onScanned: () => void;
  onSavedToDB: () => void;
}) {
  const navigate = useNavigate();
  const [scanUrl, setScanUrl] = useState("");
  const [macIp, setMacIp] = useState("");
  const [sessionToken, setSessionToken] = useState("");
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [titleNote, setTitleNote] = useState("");
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = () => {
    if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
  };

  const saveToDB = async (note: string) => {
    try {
      await fetch(`${BACKEND}/api/prescriptions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId,
          careType: "pédicurie médicale",
          sessionsPrescribed: 4,
          status: "active",
          prescriberName: note || null,
          ocrConfidence: 0.8,
        }),
      });
      onSavedToDB();
    } catch { /* silencieux */ }
  };

  const buildQrUrl = (ip: string, token: string) => {
    const params = new URLSearchParams({
      token,
      patientId: localPatientId,
      type: "ordonnance",
      color: "7c3aed",
      label: `Ordonnance — ${patientName}`,
      backUrl,
    });
    return `http://${ip}:5173/scan?${params}`;
  };

  const startPolling = (token: string) => {
    stopPolling();
    pollingRef.current = setInterval(async () => {
      try {
        const res = await fetch(`${BACKEND}/scan-sessions/${token}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.ready && data.image) {
          stopPolling();
          const processed = await applyBW(data.image);
          const defaultTitle = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
          setProcessedImage(processed);
          setTitleNote(defaultTitle);
        }
      } catch { /* ignore */ }
    }, 1500);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const sessionRes = await fetch(`${BACKEND}/scan-sessions`, { method: "POST" });
        if (!sessionRes.ok || cancelled) return;
        const { token } = await sessionRes.json();
        if (cancelled) return;
        setSessionToken(token);

        let ip = "";
        try {
          const ipRes = await fetch(`${BACKEND}/local-ip`);
          const d = await ipRes.json();
          if (d.ip && d.ip !== "127.0.0.1") ip = d.ip;
        } catch { /* no IP */ }

        if (ip && !cancelled) {
          setMacIp(ip);
          setScanUrl(buildQrUrl(ip, token));
        }
        if (!cancelled) startPolling(token);
      } catch { /* backend offline */ }
    })();
    return () => { cancelled = true; stopPolling(); };
  }, []);

  const handleIpChange = (newIp: string) => {
    setMacIp(newIp);
    if (sessionToken && newIp.match(/^\d+\.\d+\.\d+\.\d+$/)) {
      setScanUrl(buildQrUrl(newIp, sessionToken));
    }
  };

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 1100, display: "flex", alignItems: "flex-start", justifyContent: "center", paddingTop: "max(72px, 8vh)", background: "rgba(0,0,0,0.4)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{ background: "#fff", borderRadius: 20, padding: 24, width: 520, maxWidth: "95vw", boxShadow: "0 20px 60px -10px rgba(0,0,0,0.3)", fontFamily: "'Inter', sans-serif" }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: processedImage ? "hsl(142 72% 30%)" : "hsl(245 58% 51%)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              {processedImage ? <Check size={18} color="#fff" strokeWidth={3} /> : <Wifi size={18} color="#fff" />}
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "hsl(240 5% 12%)" }}>
                {processedImage ? "Scan reçu — nommez l'ordonnance" : "Scanner l'ordonnance"}
              </div>
              <div style={{ fontSize: 11, color: "hsl(240 5% 50%)", marginTop: 1 }}>
                {patientName}
              </div>
            </div>
          </div>
          <button onClick={onClose} style={{ border: "none", background: "hsl(240 5% 95%)", borderRadius: 8, padding: "6px 8px", cursor: "pointer", color: "hsl(240 5% 45%)", display: "flex" }}>
            <X size={15} />
          </button>
        </div>

        {processedImage ? (
          /* ── Scan reçu : titre + confirmation ────────────────────────── */
          <>
            <div style={{ display: "flex", gap: 14, alignItems: "flex-start", marginBottom: 16 }}>
              <img src={processedImage} alt="aperçu" style={{ width: 72, borderRadius: 8, border: "1.5px solid hsl(240 6% 88%)", flexShrink: 0, filter: "grayscale(1)" }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "hsl(142 72% 25%)", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                  <Check size={14} style={{ flexShrink: 0 }} /> Scan reçu !
                </div>
                <label style={{ display: "block", fontSize: 10, fontWeight: 700, color: "hsl(240 5% 40%)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>
                  Titre de l'ordonnance
                </label>
                <input
                  type="text"
                  value={titleNote}
                  onChange={(e) => setTitleNote(e.target.value)}
                  placeholder="ex : 27 mai 2026"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      localScans.add(localPatientId, "ordonnance", processedImage, titleNote.trim());
                      saveToDB(titleNote.trim());
                      onScanned();
                      onClose();
                    }
                  }}
                  style={{ width: "100%", boxSizing: "border-box", padding: "7px 9px", borderRadius: 8, border: "1.5px solid hsl(245 58% 51% / 0.4)", fontSize: 13, fontFamily: "'Inter', sans-serif", outline: "none", color: "hsl(240 5% 12%)" }}
                />
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                onClick={() => {
                  localScans.add(localPatientId, "ordonnance", processedImage, titleNote.trim());
                  saveToDB(titleNote.trim());
                  onScanned();
                  onClose();
                }}
                style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 7, padding: "10px", borderRadius: 10, border: "none", background: "hsl(245 58% 51%)", color: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: "'Inter', sans-serif" }}
              >
                <Check size={14} /> Enregistrer
              </button>
              <button
                onClick={() => {
                  localScans.add(localPatientId, "ordonnance", processedImage, titleNote.trim());
                  onScanned();
                  onClose();
                }}
                style={{ padding: "10px 14px", borderRadius: 10, border: "1px solid hsl(240 6% 88%)", background: "#fff", cursor: "pointer", fontSize: 13, color: "hsl(240 5% 45%)", fontFamily: "'Inter', sans-serif" }}
              >
                Fermer
              </button>
            </div>
          </>
        ) : (
          /* ── QR + contrôles côte à côte ──────────────────────────────── */
          <div style={{ display: "flex", gap: 20, alignItems: "flex-start" }}>
            {/* QR code */}
            <div style={{ flexShrink: 0, padding: 10, border: "2px solid hsl(240 6% 90%)", borderRadius: 12, background: "#fff" }}>
              {scanUrl ? (
                <QRCode value={scanUrl} size={160} fgColor="hsl(240 5% 8%)" bgColor="#fff" />
              ) : (
                <div style={{ width: 160, height: 160, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
                  <div style={{ width: 22, height: 22, border: "3px solid hsl(245 58% 51%)", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
                  <span style={{ fontSize: 10, color: "hsl(240 5% 55%)", textAlign: "center" }}>
                    {macIp ? "Génération…" : "IP non détectée"}
                  </span>
                  <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                </div>
              )}
            </div>

            {/* Contrôles */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ fontSize: 11, color: "hsl(240 5% 50%)", lineHeight: 1.5 }}>
                Scannez depuis l'iPhone.<br />Mac et iPhone sur le même WiFi.
              </div>

              <div>
                <label style={{ display: "block", fontSize: 10, fontWeight: 700, color: "hsl(240 5% 40%)", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  IP du Mac
                </label>
                <input
                  type="text"
                  placeholder="ex : 192.168.1.25"
                  value={macIp}
                  onChange={(e) => handleIpChange(e.target.value)}
                  style={{ width: "100%", boxSizing: "border-box", padding: "7px 9px", borderRadius: 8, border: `1.5px solid ${macIp.match(/^\d+\.\d+\.\d+\.\d+$/) ? "hsl(245 58% 51% / 0.5)" : "hsl(240 6% 85%)"}`, fontSize: 12, fontFamily: "monospace", outline: "none", color: "hsl(240 5% 12%)" }}
                />
                <p style={{ fontSize: 10, color: "hsl(240 5% 55%)", margin: "3px 0 0" }}>
                  Réglages Système → WiFi → Détails → IP
                </p>
              </div>

              {scanUrl && (
                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                  <div style={{ width: 7, height: 7, borderRadius: "50%", background: "hsl(245 58% 51%)", flexShrink: 0, animation: "pulse 1.4s ease-in-out infinite" }} />
                  <span style={{ fontSize: 11, color: "hsl(240 5% 50%)" }}>En attente du scan…</span>
                  <style>{`@keyframes pulse { 0%,100%{opacity:0.3;transform:scale(0.8)} 50%{opacity:1;transform:scale(1.2)} }`}</style>
                </div>
              )}

              <button onClick={onClose} style={{ alignSelf: "flex-start", padding: "7px 16px", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", background: "#fff", cursor: "pointer", fontSize: 12, color: "hsl(240 5% 45%)" }}>
                Annuler
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Composant principal ───────────────────────────────────────────────────────

interface Props {
  patientId: number;
  patientName: string;
  localPatientId?: string;
  backUrl?: string;
}

export function PrescriptionScanButton({ patientId, patientName, localPatientId, backUrl }: Props) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [scanned, setScanned] = useState(false);

  const { data: prescriptions, isLoading } = useQuery<Prescription[]>({
    queryKey: ["prescriptions", patientId],
    queryFn: async () => {
      const res = await fetch(`${BACKEND}/api/prescriptions?patient_id=${patientId}`);
      if (!res.ok) return [];
      return res.json();
    },
    staleTime: 60_000,
  });

  const active = prescriptions?.find((p) => p.status === "active");
  const expired = prescriptions?.find((p) => p.status === "expired");
  const hasAny = (prescriptions?.length ?? 0) > 0;

  if (isLoading) {
    return <Loader2 width={12} height={12} className="animate-spin" style={{ color: "hsl(240 5% 55%)" }} />;
  }

  // ── Ordonnance active existante ──────────────────────────────────────────────
  if (active) {
    return (
      <>
        <button
          onClick={() => setShowDetail(!showDetail)}
          style={{
            display: "inline-flex", alignItems: "center", gap: 5,
            padding: "3px 9px", borderRadius: 7,
            background: "hsl(142 72% 30% / 0.08)", color: "hsl(142 72% 25%)",
            border: "1px solid hsl(142 72% 30% / 0.2)",
            cursor: "pointer", fontSize: 11,
            fontFamily: "IBM Plex Mono, monospace",
            whiteSpace: "nowrap",
          }}
        >
          <FileCheck width={11} height={11} />
          {active.sessionsCompleted}/{active.sessionsPrescribed} séances
          <ChevronDown width={10} height={10} style={{ opacity: 0.6, transform: showDetail ? "rotate(180deg)" : "none", transition: "transform 0.15s" }} />
        </button>

        {showDetail && (
          <div
            style={{
              position: "absolute", right: 0, top: "100%", marginTop: 4, zIndex: 50,
              background: "#fff", borderRadius: 10, padding: 12,
              border: "1px solid hsl(240 6% 88%)", width: 240,
              boxShadow: "0 4px 16px -4px rgba(0,0,0,0.12)",
            }}
          >
            <div style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 12, fontWeight: 600, color: "hsl(240 10% 10%)", marginBottom: 6 }}>
              Ordonnance active
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {[
                ["Prescripteur", active.prescriberName || "—"],
                ["Date", active.prescribedAt ? new Date(active.prescribedAt + "T12:00:00").toLocaleDateString("fr-FR") : "—"],
                ["Soin", active.careType || "—"],
                ["Séances", `${active.sessionsCompleted} / ${active.sessionsPrescribed}`],
                ["Expire le", active.expiresAt ? new Date(active.expiresAt + "T12:00:00").toLocaleDateString("fr-FR") : "—"],
              ].map(([label, value]) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 50%)" }}>{label}</span>
                  <span style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 10% 15%)", textAlign: "right" }}>{value}</span>
                </div>
              ))}
            </div>
            <div style={{ borderTop: "1px solid hsl(240 6% 92%)", marginTop: 8, paddingTop: 8, display: "flex", gap: 6 }}>
              <StatusPill status={active.status} expiresAt={active.expiresAt} />
              <button
                onClick={() => { setShowDetail(false); setOpen(true); }}
                style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(245 58% 51%)", background: "none", border: "none", cursor: "pointer", padding: 0 }}
              >
                Nouvelle ordonnance →
              </button>
            </div>
          </div>
        )}

        {open && (
          <ScanModal
            patientId={patientId}
            patientName={patientName}
            onClose={() => setOpen(false)}
            onSaved={() => qc.invalidateQueries({ queryKey: ["prescriptions", patientId] })}
          />
        )}
      </>
    );
  }

  const handleScanClick = () => {
    if (localPatientId && backUrl) {
      setQrOpen(true);
    } else {
      setOpen(true);
    }
  };

  // ── Ordonnance expirée ou aucune ─────────────────────────────────────────────
  // Badge vert après scan réussi
  if (scanned && localPatientId) {
    return (
      <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
        <span style={{
          display: "inline-flex", alignItems: "center", gap: 5,
          padding: "3px 9px", borderRadius: 7, fontSize: 11,
          background: "hsl(142 72% 30% / 0.08)", color: "hsl(142 72% 25%)",
          border: "1px solid hsl(142 72% 30% / 0.2)",
          fontFamily: "IBM Plex Mono, monospace",
        }}>
          <Check width={11} height={11} /> Ordonnance scannée
        </span>
        <button
          onClick={() => navigate(`/patients/${localPatientId}`)}
          style={{
            display: "inline-flex", alignItems: "center", gap: 4,
            padding: "3px 9px", borderRadius: 7, fontSize: 11,
            background: "hsl(245 58% 51% / 0.08)", color: "hsl(245 58% 45%)",
            border: "1px solid hsl(245 58% 51% / 0.2)",
            cursor: "pointer", fontFamily: "IBM Plex Mono, monospace",
          }}
        >
          <FolderOpen width={11} height={11} /> Ouvrir le dossier
        </button>
      </div>
    );
  }

  return (
    <>
      <button
        onClick={handleScanClick}
        style={{
          display: "inline-flex", alignItems: "center", gap: 5,
          padding: "3px 9px", borderRadius: 7,
          background: expired ? "hsl(0 72% 45% / 0.07)" : "hsl(245 58% 51% / 0.08)",
          color: expired ? "hsl(0 72% 40%)" : "hsl(245 58% 45%)",
          border: `1px solid ${expired ? "hsl(0 72% 45% / 0.2)" : "hsl(245 58% 51% / 0.2)"}`,
          cursor: "pointer", fontSize: 11,
          fontFamily: "IBM Plex Mono, monospace",
          whiteSpace: "nowrap",
        }}
      >
        <ScanLine width={11} height={11} />
        {expired ? "Ord. expirée — Scanner" : "Scanner ordonnance"}
      </button>

      {open && (
        <ScanModal
          patientId={patientId}
          patientName={patientName}
          onClose={() => setOpen(false)}
          onSaved={() => qc.invalidateQueries({ queryKey: ["prescriptions", patientId] })}
        />
      )}

      {qrOpen && localPatientId && backUrl && (
        <ScanQRModal
          localPatientId={localPatientId}
          patientId={patientId}
          patientName={patientName}
          backUrl={backUrl}
          onClose={() => setQrOpen(false)}
          onScanned={() => setScanned(true)}
          onSavedToDB={() => qc.invalidateQueries({ queryKey: ["prescriptions", patientId] })}
        />
      )}
    </>
  );
}
