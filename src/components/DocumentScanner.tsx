import { useEffect, useRef, useState } from "react";
import { Camera, X, ScanLine, Trash2, Wifi, Download, Printer } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import QRCode from "react-qr-code";
import { localScans, type LocalScan } from "@/lib/localDb";
import { toast } from "sonner";

const FRAME_VW = 0.82;
const BACKEND = "http://127.0.0.1:8000";
const MAX_PX = 900;
const BW_QUALITY = 0.72;
const isMobile = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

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

interface Props {
  patientId: string;
  type: LocalScan["type"];
  color: string;
  label: string;
}

export function DocumentScanner({ patientId, type, color, label }: Props) {
  const [scans, setScans] = useState<LocalScan[]>([]);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"qr" | "camera">("qr");

  // QR / desktop states
  const [scanUrl, setScanUrl] = useState("");
  const [qrLoading, setQrLoading] = useState(false);
  const [macIp, setMacIp] = useState("");          // IP du Mac, modifiable
  const [sessionToken, setSessionToken] = useState("");
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Camera / mobile states (unused on desktop)
  const [streaming, setStreaming] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [preview, setPreview] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    setScans(localScans.list(patientId, type));
  }, [patientId, type]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopPolling();
      stopCamera();
    };
  }, []);

  // ── Polling ──────────────────────────────────────────────────────────────────

  const stopPolling = () => {
    if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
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
          const scan = localScans.add(patientId, type, processed);
          setScans((prev) => [scan, ...prev]);
          toast.success("Document scanné !");
          setOpen(false);
          setScanUrl("");
        }
      } catch { /* ignore */ }
    }, 1500);
  };

  // ── QR flow (desktop) ────────────────────────────────────────────────────────

  const buildUrl = (ip: string, token: string) => {
    const params = new URLSearchParams({ token, patientId, type, color: color.replace("#", ""), label });
    return `http://${ip}:5173/scan?${params}`;
  };

  const startQRFlow = async () => {
    setQrLoading(true);
    try {
      // Créer la session d'abord
      const sessionRes = await fetch(`${BACKEND}/scan-sessions`, { method: "POST" });
      if (!sessionRes.ok) throw new Error("backend");
      const { token } = await sessionRes.json();
      setSessionToken(token);

      // Récupérer l'IP locale du Mac
      let ip = macIp; // utilise l'IP mémorisée si déjà saisie
      if (!ip) {
        try {
          const ipRes = await fetch(`${BACKEND}/local-ip`);
          const data = await ipRes.json();
          if (data.ip && data.ip !== "127.0.0.1") {
            ip = data.ip;
            setMacIp(ip);
          }
        } catch { /* continue sans IP */ }
      }

      const url = ip ? buildUrl(ip, token) : "";
      setScanUrl(url);
      setMode("qr");
      setOpen(true);
      startPolling(token);
    } catch {
      toast.error("Backend hors ligne — lancez start.sh d'abord");
    } finally {
      setQrLoading(false);
    }
  };

  const handleIpChange = (newIp: string) => {
    setMacIp(newIp);
    if (sessionToken && newIp.match(/^\d+\.\d+\.\d+\.\d+$/)) {
      setScanUrl(buildUrl(newIp, sessionToken));
    }
  };

  // ── Camera flow (mobile) ─────────────────────────────────────────────────────

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStreaming(false);
  };

  const applyStream = (stream: MediaStream) => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.srcObject = stream;
    vid.play().catch(() => {});
  };

  const startCameraFlow = async () => {
    setMode("camera");
    setPreview(null);
    setZoom(1);
    setOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1080 }, height: { ideal: 1920 } },
      });
      streamRef.current = stream;
      applyStream(stream);
    } catch {
      toast.error("Impossible d'accéder à la caméra");
      setOpen(false);
    }
  };

  // Fallback: apply stream if video wasn't mounted yet
  useEffect(() => {
    if (open && mode === "camera" && !preview && videoRef.current && streamRef.current && !videoRef.current.srcObject) {
      applyStream(streamRef.current);
    }
  });

  const capture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const vw = video.videoWidth, vh = video.videoHeight;
    const sw = window.innerWidth, sh = window.innerHeight;
    const eff = Math.max(sw / vw, sh / vh) * zoom;
    const offX = (sw - vw * eff) / 2, offY = (sh - vh * eff) / 2;
    const fwS = sw * FRAME_VW, fhS = fwS * 1.414;
    const fxS = (sw - fwS) / 2, fyS = (sh - fhS) / 2;
    const fxV = (fxS - offX) / eff, fyV = (fyS - offY) / eff;
    const fwV = fwS / eff, fhV = fhS / eff;
    const outW = Math.min(MAX_PX, Math.round(fwV * 2));
    const outH = Math.round(fhV * 2 * outW / (fwV * 2));
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d")!;
    ctx.filter = "grayscale(1) contrast(1.35) brightness(1.08)";
    ctx.drawImage(video, fxV, fyV, fwV, fhV, 0, 0, outW, outH);
    ctx.filter = "none";
    setPreview(canvas.toDataURL("image/jpeg", BW_QUALITY));
    stopCamera();
  };

  const confirmMobile = () => {
    if (!preview) return;
    const scan = localScans.add(patientId, type, preview);
    setScans((prev) => [scan, ...prev]);
    toast.success("Document enregistré");
    setPreview(null);
    setOpen(false);
  };

  // ── Démarrer ────────────────────────────────────────────────────────────────

  const handleScan = () => {
    if (isMobile()) startCameraFlow();
    else startQRFlow();
  };

  const close = () => {
    stopPolling();
    stopCamera();
    setOpen(false);
    setPreview(null);
    setScanUrl("");
    setSessionToken("");
  };

  const deleteScan = (id: string) => {
    localScans.delete(id);
    setScans((prev) => prev.filter((s) => s.id !== id));
    toast.success("Scan supprimé");
  };

  const c = color;

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: "hsl(240 5% 12%)", margin: 0 }}>{label}</h2>
          <p style={{ fontSize: 12, color: "hsl(240 5% 50%)", marginTop: 2 }}>
            {scans.length} document{scans.length !== 1 ? "s" : ""} enregistré{scans.length !== 1 ? "s" : ""}
          </p>
        </div>
        <button
          onClick={handleScan}
          disabled={qrLoading}
          style={{ display: "flex", alignItems: "center", gap: 7, padding: "9px 18px", borderRadius: 10, border: "none", background: c, color: "#fff", cursor: qrLoading ? "wait" : "pointer", fontSize: 13, fontWeight: 700, fontFamily: "'Inter', sans-serif", boxShadow: `0 2px 12px ${c}55`, opacity: qrLoading ? 0.7 : 1 }}
        >
          <Camera size={14} /> {qrLoading ? "..." : "Scanner"}
        </button>
      </div>

      {/* Galerie */}
      {scans.length === 0 ? (
        <div style={{ border: `2px dashed ${c}40`, borderRadius: 12, padding: "32px 16px", textAlign: "center", background: `${c}08` }}>
          <ScanLine size={28} color={`${c}80`} style={{ margin: "0 auto 8px" }} />
          <p style={{ fontSize: 13, color: "hsl(240 5% 50%)", margin: 0 }}>Aucun document — appuie sur Scanner</p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 12 }}>
          {scans.map((s) => (
            <div key={s.id} style={{ borderRadius: 12, overflow: "hidden", border: "1.5px solid hsl(240 6% 88%)", background: "#fff", boxShadow: "0 2px 12px rgba(0,0,0,0.08)" }}>
              <img src={s.image} alt="scan" style={{ width: "100%", aspectRatio: "1/1.414", objectFit: "cover", display: "block", filter: "grayscale(1) contrast(1.2) brightness(1.05)" }} />
              <div style={{ padding: "5px 8px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
                <span style={{ fontSize: 11, color: "hsl(240 5% 45%)", fontWeight: 600, flexShrink: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 76 }} title={s.note || undefined}>
                  {s.note || new Date(s.created_at).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })}
                </span>
                <div style={{ display: "flex", gap: 2 }}>
                  <button
                    title="Télécharger"
                    onClick={() => {
                      const a = document.createElement("a");
                      a.href = s.image;
                      a.download = `scan-${new Date(s.created_at).toISOString().slice(0,10)}.jpg`;
                      a.click();
                    }}
                    style={{ border: "none", background: "none", cursor: "pointer", padding: 2, color: "hsl(240 5% 50%)" }}
                  >
                    <Download size={12} />
                  </button>
                  <button
                    title="Imprimer"
                    onClick={() => {
                      const win = window.open("", "_blank");
                      if (!win) return;
                      win.document.write(`<!DOCTYPE html><html><head><style>body{margin:0;display:flex;justify-content:center}img{max-width:100%;height:auto}@media print{img{width:100%}}</style></head><body><img src="${s.image}" onload="setTimeout(()=>{window.print();setTimeout(()=>window.close(),500)},150)"></body></html>`);
                      win.document.close();
                    }}
                    style={{ border: "none", background: "none", cursor: "pointer", padding: 2, color: "hsl(240 5% 50%)" }}
                  >
                    <Printer size={12} />
                  </button>
                  <button onClick={() => deleteScan(s.id)} style={{ border: "none", background: "none", cursor: "pointer", padding: 2, color: "#e11d48" }}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal QR code (desktop) */}
      <AnimatePresence>
        {open && mode === "qr" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,0.85)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24, backdropFilter: "blur(8px)", overflowY: "auto" }}
          >
            <button onClick={close} style={{ position: "absolute", top: 20, right: 20, border: "none", background: "rgba(255,255,255,0.15)", borderRadius: 10, padding: "8px 10px", cursor: "pointer", color: "#fff" }}>
              <X size={18} />
            </button>

            <div style={{ background: "#fff", borderRadius: 24, padding: 28, maxWidth: 380, width: "100%", textAlign: "center", boxShadow: "0 24px 64px rgba(0,0,0,0.4)" }}>
              {/* Icône */}
              <div style={{ width: 48, height: 48, borderRadius: 13, background: c, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}>
                <Wifi size={24} color="#fff" />
              </div>

              <h2 style={{ fontSize: 17, fontWeight: 800, color: "hsl(240 5% 12%)", margin: "0 0 4px", fontFamily: "'Inter', sans-serif" }}>
                Scanner depuis l'iPhone
              </h2>
              <p style={{ fontSize: 12, color: "hsl(240 5% 50%)", margin: "0 0 20px", fontFamily: "'Inter', sans-serif", lineHeight: 1.5 }}>
                iPhone et Mac doivent être sur le même WiFi.
              </p>

              {/* QR code ou placeholder */}
              <div style={{ padding: 14, background: "#fff", border: "2px solid hsl(240 6% 90%)", borderRadius: 14, display: "inline-block", marginBottom: 16 }}>
                {scanUrl ? (
                  <QRCode value={scanUrl} size={190} fgColor="hsl(240 5% 8%)" bgColor="#fff" />
                ) : (
                  <div style={{ width: 190, height: 190, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12 }}>
                    <div style={{ width: 28, height: 28, border: `3px solid ${c}`, borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
                    <span style={{ fontSize: 11, color: "hsl(240 5% 55%)", fontFamily: "'Inter', sans-serif" }}>
                      {macIp ? "Génération..." : "IP du Mac non détectée"}
                    </span>
                    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                  </div>
                )}
              </div>

              {/* Champ IP — toujours visible pour correction */}
              <div style={{ marginBottom: 16, textAlign: "left" }}>
                <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "hsl(240 5% 40%)", fontFamily: "'Inter', sans-serif", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  Adresse IP du Mac
                </label>
                <input
                  type="text"
                  placeholder="ex : 192.168.1.25"
                  value={macIp}
                  onChange={(e) => handleIpChange(e.target.value)}
                  style={{ width: "100%", boxSizing: "border-box", padding: "9px 12px", borderRadius: 10, border: `2px solid ${macIp.match(/^\d+\.\d+\.\d+\.\d+$/) ? c + "60" : "hsl(240 6% 85%)"}`, fontSize: 14, fontFamily: "monospace", outline: "none", color: "hsl(240 5% 12%)", background: "hsl(240 6% 98%)" }}
                />
                <p style={{ fontSize: 10, color: "hsl(240 5% 55%)", fontFamily: "'Inter', sans-serif", margin: "4px 0 0", lineHeight: 1.4 }}>
                  Sur le Mac : Réglages Système → WiFi → Détails → IP
                </p>
              </div>

              {/* Indicateur attente */}
              {scanUrl && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 12 }}>
                  <div style={{ width: 7, height: 7, borderRadius: "50%", background: c, animation: "pulse 1.4s ease-in-out infinite" }} />
                  <span style={{ fontSize: 12, color: "hsl(240 5% 50%)", fontFamily: "'Inter', sans-serif" }}>
                    En attente du scan...
                  </span>
                  <style>{`@keyframes pulse { 0%,100%{opacity:0.3;transform:scale(0.8)} 50%{opacity:1;transform:scale(1.2)} }`}</style>
                </div>
              )}

              {/* Copier lien */}
              {scanUrl && (
                <button
                  onClick={() => { navigator.clipboard?.writeText(scanUrl); toast.success("Lien copié !"); }}
                  style={{ fontSize: 10, color: "hsl(240 5% 60%)", background: "hsl(240 6% 97%)", border: "1px solid hsl(240 6% 88%)", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontFamily: "monospace", wordBreak: "break-all", width: "100%", textAlign: "left", lineHeight: 1.4 }}
                >
                  {scanUrl}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal caméra (mobile) */}
      <AnimatePresence>
        {open && mode === "camera" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            style={{ position: "fixed", inset: 0, zIndex: 9999, background: "#000", overflow: "hidden" }}
          >
            {!preview ? (
              <>
                <video
                  ref={videoRef}
                  playsInline autoPlay muted
                  onLoadedMetadata={() => setStreaming(true)}
                  onCanPlay={() => setStreaming(true)}
                  style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", ...(zoom !== 1 && { transform: `scale(${zoom})`, transformOrigin: "center" }) }}
                />
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
                  <div style={{ width: `${FRAME_VW * 100}vw`, height: `calc(${FRAME_VW * 100}vw * 1.414)`, maxHeight: "calc(100dvh - 180px)", boxShadow: "0 0 0 200vmax rgba(0,0,0,0.62)", borderRadius: 6, position: "relative" }}>
                    {(["tl","tr","bl","br"] as const).map((pos) => (
                      <div key={pos} style={{ position: "absolute", width: 26, height: 26, ...(pos.includes("t") ? { top: 0 } : { bottom: 0 }), ...(pos.includes("l") ? { left: 0 } : { right: 0 }), borderTop: pos.includes("t") ? `3px solid ${c}` : undefined, borderBottom: pos.includes("b") ? `3px solid ${c}` : undefined, borderLeft: pos.includes("l") ? `3px solid ${c}` : undefined, borderRight: pos.includes("r") ? `3px solid ${c}` : undefined, borderRadius: pos === "tl" ? "4px 0 0 0" : pos === "tr" ? "0 4px 0 0" : pos === "bl" ? "0 0 0 4px" : "0 0 4px 0" }} />
                    ))}
                  </div>
                </div>
                <div style={{ position: "absolute", top: 0, left: 0, right: 0, paddingTop: "max(env(safe-area-inset-top,0px),14px)", paddingBottom: 14, paddingLeft: 18, paddingRight: 18, display: "flex", alignItems: "center", justifyContent: "space-between", background: "linear-gradient(to bottom, rgba(0,0,0,0.6), transparent)", zIndex: 10 }}>
                  <span style={{ fontSize: 15, fontWeight: 700, color: "#fff", fontFamily: "'Inter', sans-serif", textShadow: "0 1px 4px rgba(0,0,0,0.6)" }}>{label}</span>
                  <button onClick={close} style={{ border: "none", background: "rgba(255,255,255,0.18)", borderRadius: 10, padding: "8px 10px", cursor: "pointer", color: "#fff", backdropFilter: "blur(6px)" }}><X size={18} /></button>
                </div>
                <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, paddingBottom: "max(env(safe-area-inset-bottom,0px),28px)", paddingTop: 20, display: "flex", alignItems: "center", justifyContent: "center", gap: 36, background: "linear-gradient(to top, rgba(0,0,0,0.65), transparent)", zIndex: 10 }}>
                  <button onClick={() => setZoom(z => Math.max(1, Math.round((z - 0.2) * 10) / 10))} style={{ border: "none", background: "rgba(255,255,255,0.18)", borderRadius: "50%", width: 50, height: 50, cursor: "pointer", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(6px)" }}>−</button>
                  <button onClick={capture} disabled={!streaming} style={{ width: 78, height: 78, borderRadius: "50%", border: "3.5px solid #fff", background: "transparent", padding: 5, cursor: streaming ? "pointer" : "not-allowed", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <div style={{ width: "100%", height: "100%", borderRadius: "50%", background: streaming ? "#fff" : "rgba(255,255,255,0.25)", transition: "background 0.2s" }} />
                  </button>
                  <button onClick={() => setZoom(z => Math.min(3, Math.round((z + 0.2) * 10) / 10))} style={{ border: "none", background: "rgba(255,255,255,0.18)", borderRadius: "50%", width: 50, height: 50, cursor: "pointer", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(6px)" }}>+</button>
                </div>
              </>
            ) : (
              <>
                <img src={preview} alt="preview" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }} />
                <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, paddingBottom: "max(env(safe-area-inset-bottom,0px),36px)", paddingTop: 28, display: "flex", alignItems: "center", justifyContent: "center", gap: 16, background: "linear-gradient(to top, rgba(0,0,0,0.8), transparent)", zIndex: 10 }}>
                  <button onClick={() => { setPreview(null); startCameraFlow(); }} style={{ display: "flex", alignItems: "center", gap: 8, padding: "14px 28px", borderRadius: 14, border: "2px solid rgba(255,255,255,0.3)", background: "rgba(255,255,255,0.1)", cursor: "pointer", color: "#fff", fontSize: 15, fontWeight: 600, fontFamily: "'Inter', sans-serif", backdropFilter: "blur(8px)" }}>Reprendre</button>
                  <button onClick={confirmMobile} style={{ display: "flex", alignItems: "center", gap: 8, padding: "14px 28px", borderRadius: 14, border: "none", background: c, cursor: "pointer", color: "#fff", fontSize: 15, fontWeight: 700, fontFamily: "'Inter', sans-serif", boxShadow: `0 4px 20px ${c}70` }}>Enregistrer</button>
                </div>
              </>
            )}
            <canvas ref={canvasRef} style={{ display: "none" }} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
