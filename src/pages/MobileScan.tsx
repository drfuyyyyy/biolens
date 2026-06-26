import { useRef, useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, RotateCcw, Camera, Crop, Share2, Printer } from "lucide-react";

const A4 = 1.414;
const MAX_PX = 900;
const QUALITY = 0.72;

type Status = "start" | "cropping" | "preview" | "sending" | "done" | "error";
type Box = { x: number; y: number; w: number; h: number };

export default function MobileScan() {
  const [params] = useSearchParams();
  const token   = params.get("token") ?? "";
  const raw     = params.get("color") ?? "0ea5e9";
  const c       = raw.startsWith("#") ? raw : `#${raw}`;
  const label   = decodeURIComponent(params.get("label") ?? "Scanner");
  const backUrl = decodeURIComponent(params.get("backUrl") ?? "");

  const [status,  setStatus]  = useState<Status>("start");
  const [rawImg,  setRawImg]  = useState<string | null>(null);
  const [cropped, setCropped] = useState<string | null>(null);
  const [box,     setBox]     = useState<Box>({ x: 0, y: 0, w: 0, h: 0 });
  const [errMsg,  setErrMsg]  = useState("");

  const inputRef  = useRef<HTMLInputElement>(null);
  const imgRef    = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef   = useRef<{ kind: "move" | "br"; sx: number; sy: number; sb: Box } | null>(null);

  useEffect(() => {
    document.body.style.background = "#000";
    return () => { document.body.style.background = ""; };
  }, []);

  const resetBox = () => {
    const sw = window.innerWidth;
    const sh = window.innerHeight;
    const maxH = sh - 160;
    const w = Math.min(sw * 0.84, maxH / A4);
    const h = w * A4;
    setBox({ x: (sw - w) / 2, y: 56 + (maxH - h) / 2, w, h });
  };

  useEffect(() => { if (rawImg) resetBox(); }, [rawImg]);

  // ── Prise de photo ────────────────────────────────────────────────────────────

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => { setRawImg(ev.target?.result as string); setStatus("cropping"); };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // ── Touch handlers pour le cadre ──────────────────────────────────────────────

  const touchStart = (e: React.TouchEvent, kind: "move" | "br") => {
    e.stopPropagation();
    const t = e.touches[0];
    dragRef.current = { kind, sx: t.clientX, sy: t.clientY, sb: { ...box } };
  };

  const touchMove = (e: React.TouchEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const t = e.touches[0];
    const dx = t.clientX - d.sx;
    const dy = t.clientY - d.sy;
    const sw = window.innerWidth;
    const sh = window.innerHeight;
    if (d.kind === "move") {
      setBox({
        ...d.sb,
        x: Math.max(0, Math.min(sw - d.sb.w, d.sb.x + dx)),
        y: Math.max(0, Math.min(sh - d.sb.h, d.sb.y + dy)),
      });
    } else {
      const nw = Math.max(80, Math.min(sw - d.sb.x, d.sb.w + dx));
      const nh = nw * A4;
      if (d.sb.y + nh < sh - 100) setBox({ ...d.sb, w: nw, h: nh });
    }
  };

  const touchEnd = () => { dragRef.current = null; };

  // ── Rognage + N&B ─────────────────────────────────────────────────────────────

  const applyCrop = () => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return;

    const sw = window.innerWidth, sh = window.innerHeight;
    const ar = img.naturalWidth / img.naturalHeight;
    const sa = sw / sh;
    let rw: number, rh: number, rx: number, ry: number;
    if (ar > sa) { rw = sw; rh = sw / ar; rx = 0; ry = (sh - rh) / 2; }
    else         { rh = sh; rw = sh * ar; rx = (sw - rw) / 2; ry = 0; }

    const sx = img.naturalWidth  / rw;
    const sy = img.naturalHeight / rh;

    const cx = Math.max(0, (box.x - rx) * sx);
    const cy = Math.max(0, (box.y - ry) * sy);
    const cw = Math.min(img.naturalWidth  - cx, box.w * sx);
    const ch = Math.min(img.naturalHeight - cy, box.h * sy);

    const outW = Math.min(MAX_PX, Math.round(cw));
    const outH = Math.round(ch * outW / cw);
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d")!;
    ctx.filter = "grayscale(1) contrast(1.35) brightness(1.08)";
    ctx.drawImage(img, cx, cy, cw, ch, 0, 0, outW, outH);
    ctx.filter = "none";

    setCropped(canvas.toDataURL("image/jpeg", QUALITY));
    setStatus("preview");
  };

  // ── Sauvegarder sur Mac ───────────────────────────────────────────────────────

  const save = async () => {
    if (!cropped) return;
    setStatus("sending");
    const base = `http://${window.location.hostname}:8000`;
    const body = JSON.stringify({ image: cropped });

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(`${base}/scan-sessions/${token}/image`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        });
        if (res.ok) { setStatus("done"); return; }
        if (res.status === 404) {
          setErrMsg("Session expirée — relancez le scanner depuis le Mac.");
          setStatus("error"); return;
        }
      } catch { /* réseau, on réessaie */ }
      if (attempt < 3) await new Promise(r => setTimeout(r, 1200));
    }

    setErrMsg("Envoi échoué après 3 essais — vérifiez que le Mac est sur le même WiFi.");
    setStatus("error");
  };

  // ── Exporter (partager / télécharger) ─────────────────────────────────────────

  const exportImage = async (src: string | null) => {
    if (!src) return;
    const filename = `scan-${label.replace(/\s+/g, "-")}-${Date.now()}.jpg`;

    if ("share" in navigator) {
      try {
        const blob = await (await fetch(src)).blob();
        const file = new File([blob], filename, { type: "image/jpeg" });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: label });
          return;
        }
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    // Fallback : lien de téléchargement
    const a = document.createElement("a");
    a.href = src;
    a.download = filename;
    a.click();
  };

  // ── Imprimer ──────────────────────────────────────────────────────────────────

  const printImage = (src: string | null) => {
    if (!src) return;
    const win = window.open("", "_blank");
    if (!win) { alert("Activez les pop-ups pour imprimer."); return; }
    win.document.write(`<!DOCTYPE html><html><head>
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <title>Impression — ${label}</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { background: #fff; display: flex; justify-content: center; padding: 16px; }
        img { max-width: 100%; height: auto; display: block; }
        @media print { body { padding: 0; } img { width: 100%; page-break-inside: avoid; } }
      </style>
    </head><body>
      <img src="${src}" onload="setTimeout(()=>{window.print();setTimeout(()=>window.close(),800)},200)">
    </body></html>`);
    win.document.close();
  };

  // ── Styles partagés ───────────────────────────────────────────────────────────

  const centered: React.CSSProperties = {
    position: "fixed", inset: 0, background: "#000", overflow: "hidden",
    display: "flex", flexDirection: "column", alignItems: "center",
    justifyContent: "center", gap: 24, padding: 32, textAlign: "center",
    fontFamily: "'Inter', system-ui, sans-serif",
  };
  const btnSecondary: React.CSSProperties = {
    display: "flex", alignItems: "center", gap: 8, padding: "13px 20px",
    borderRadius: 14, border: "2px solid rgba(255,255,255,0.3)",
    background: "rgba(255,255,255,0.1)", cursor: "pointer", color: "#fff",
    fontSize: 14, fontWeight: 600, backdropFilter: "blur(8px)",
  };
  const btnPrimary: React.CSSProperties = {
    display: "flex", alignItems: "center", gap: 8, padding: "13px 20px",
    borderRadius: 14, border: "none", background: c, cursor: "pointer",
    color: "#fff", fontSize: 14, fontWeight: 700, boxShadow: `0 4px 20px ${c}70`,
  };
  const btnAction: React.CSSProperties = {
    display: "flex", flexDirection: "column", alignItems: "center", gap: 5,
    padding: "12px 16px", borderRadius: 14,
    border: "1.5px solid rgba(255,255,255,0.22)",
    background: "rgba(255,255,255,0.08)", cursor: "pointer", color: "#fff",
    fontSize: 11, fontWeight: 600, backdropFilter: "blur(8px)", flex: 1,
  };
  const bottomBar: React.CSSProperties = {
    position: "absolute", bottom: 0, left: 0, right: 0,
    paddingBottom: "max(env(safe-area-inset-bottom,0px),28px)",
    paddingTop: 16, paddingLeft: 16, paddingRight: 16,
    display: "flex", flexDirection: "column", gap: 10,
    background: "linear-gradient(to top,rgba(0,0,0,0.88),transparent)",
  };

  return (
    <>
      <canvas ref={canvasRef} style={{ display: "none" }} />
      <input ref={inputRef} type="file" accept="image/*" capture="environment"
        onChange={handleFile} style={{ display: "none" }} />

      {/* ── Accueil ─────────────────────────────────────────────────────────── */}
      {status === "start" && (
        <div style={centered}>
          <div style={{ width: 76, height: 76, borderRadius: 22, background: c, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 8px 32px ${c}55` }}>
            <Camera size={38} color="#fff" />
          </div>
          <div>
            <p style={{ color: "#fff", fontSize: 22, fontWeight: 800, margin: "0 0 8px" }}>{label}</p>
            <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 14, margin: 0, lineHeight: 1.6 }}>
              Photographiez le document.<br />Vous pourrez ensuite le cadrer précisément.
            </p>
          </div>
          <button onClick={() => inputRef.current?.click()} style={{ display: "flex", alignItems: "center", gap: 10, padding: "18px 44px", borderRadius: 18, border: "none", background: c, color: "#fff", fontSize: 18, fontWeight: 800, cursor: "pointer", boxShadow: `0 8px 28px ${c}60` }}>
            <Camera size={22} /> Prendre la photo
          </button>
        </div>
      )}

      {/* ── Rognage ─────────────────────────────────────────────────────────── */}
      {status === "cropping" && rawImg && (
        <div style={{ position: "fixed", inset: 0, background: "#000", overflow: "hidden", touchAction: "none" }}
          onTouchMove={touchMove} onTouchEnd={touchEnd}>

          <img ref={imgRef} src={rawImg} alt="doc"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", pointerEvents: "none", userSelect: "none" }} />

          <div style={{ position: "absolute", top: 0,           left: 0, right: 0,           height: box.y,           background: "rgba(0,0,0,0.58)", pointerEvents: "none" }} />
          <div style={{ position: "absolute", top: box.y+box.h, left: 0, right: 0,           bottom: 0,               background: "rgba(0,0,0,0.58)", pointerEvents: "none" }} />
          <div style={{ position: "absolute", top: box.y,       left: 0, width: box.x,       height: box.h,           background: "rgba(0,0,0,0.58)", pointerEvents: "none" }} />
          <div style={{ position: "absolute", top: box.y, left: box.x+box.w, right: 0,       height: box.h,           background: "rgba(0,0,0,0.58)", pointerEvents: "none" }} />

          <div style={{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, border: `2px solid ${c}`, touchAction: "none" }}
            onTouchStart={(e) => touchStart(e, "move")}>
            {[
              { top: -1, left: -1,    borderTop: `3px solid ${c}`, borderLeft:   `3px solid ${c}`, borderRadius: "3px 0 0 0" },
              { top: -1, right: -1,   borderTop: `3px solid ${c}`, borderRight:  `3px solid ${c}`, borderRadius: "0 3px 0 0" },
              { bottom: -1, left: -1, borderBottom: `3px solid ${c}`, borderLeft: `3px solid ${c}`, borderRadius: "0 0 0 3px" },
            ].map((s, i) => (
              <div key={i} style={{ position: "absolute", width: 22, height: 22, pointerEvents: "none", ...s as React.CSSProperties }} />
            ))}
            <div style={{ position: "absolute", bottom: -1, right: -1, width: 48, height: 48, borderBottom: `3px solid ${c}`, borderRight: `3px solid ${c}`, borderRadius: "0 0 3px 0", display: "flex", alignItems: "flex-end", justifyContent: "flex-end", touchAction: "none" }}
              onTouchStart={(e) => touchStart(e, "br")}>
              <div style={{ width: 18, height: 18, margin: 3, background: c, borderRadius: 4, opacity: 0.95 }} />
            </div>
          </div>

          <div style={{ position: "absolute", top: "max(env(safe-area-inset-top,0px),10px)", left: 0, right: 0, textAlign: "center", pointerEvents: "none" }}>
            <span style={{ fontSize: 11, color: "rgba(255,255,255,0.8)", background: "rgba(0,0,0,0.5)", padding: "4px 14px", borderRadius: 20 }}>
              Glissez le cadre · Coin coloré pour redimensionner
            </span>
          </div>

          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, paddingBottom: "max(env(safe-area-inset-bottom,0px),32px)", paddingTop: 20, display: "flex", alignItems: "center", justifyContent: "center", gap: 14, background: "linear-gradient(to top,rgba(0,0,0,0.82),transparent)" }}>
            <button style={btnSecondary} onClick={() => { setRawImg(null); setStatus("start"); setTimeout(() => inputRef.current?.click(), 80); }}>
              <RotateCcw size={15} /> Reprendre
            </button>
            <button style={btnPrimary} onClick={applyCrop}>
              <Crop size={15} /> Rogner
            </button>
          </div>
        </div>
      )}

      {/* ── Aperçu ──────────────────────────────────────────────────────────── */}
      {status === "preview" && cropped && (
        <div style={{ position: "fixed", inset: 0, background: "#000", overflow: "hidden" }}>
          <img src={cropped} alt="Aperçu" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }} />

          <div style={{ position: "absolute", top: 0, left: 0, right: 0, paddingTop: "max(env(safe-area-inset-top,0px),18px)", paddingBottom: 14, paddingLeft: 20, background: "linear-gradient(to bottom,rgba(0,0,0,0.7),transparent)" }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: "#fff", fontFamily: "'Inter',sans-serif" }}>Aperçu — {label}</span>
          </div>

          <div style={bottomBar}>
            {/* Ligne 1 : actions rapides */}
            <div style={{ display: "flex", gap: 10 }}>
              <button style={btnAction} onClick={() => setStatus("cropping")}>
                <RotateCcw size={18} /> Recadrer
              </button>
              <button style={btnAction} onClick={() => exportImage(cropped)}>
                <Share2 size={18} /> Exporter
              </button>
              <button style={btnAction} onClick={() => printImage(cropped)}>
                <Printer size={18} /> Imprimer
              </button>
            </div>
            {/* Ligne 2 : enregistrer sur Mac */}
            {token && (
              <button style={{ ...btnPrimary, justifyContent: "center", width: "100%" }} onClick={save}>
                <Check size={16} /> Enregistrer sur le Mac
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Envoi ───────────────────────────────────────────────────────────── */}
      {status === "sending" && (
        <div style={centered}>
          <div style={{ width: 44, height: 44, border: `3px solid ${c}`, borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
          <p style={{ color: "#fff", fontSize: 16, margin: 0 }}>Envoi en cours...</p>
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
      )}

      {/* ── Succès ──────────────────────────────────────────────────────────── */}
      {status === "done" && (
        <div style={{ ...centered, justifyContent: "flex-start", paddingTop: "max(env(safe-area-inset-top,0px),48px)" }}>
          <div style={{ width: 76, height: 76, borderRadius: "50%", background: c, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <Check size={38} color="#fff" strokeWidth={3} />
          </div>
          <div>
            <p style={{ color: "#fff", fontSize: 22, fontWeight: 800, margin: "0 0 8px" }}>Document enregistré !</p>
            <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 14, margin: 0 }}>Visible dans le dossier sur le Mac.</p>
          </div>

          {/* Aperçu miniature */}
          {cropped && (
            <img src={cropped} alt="doc" style={{ width: 140, borderRadius: 10, border: "2px solid rgba(255,255,255,0.12)", flexShrink: 0 }} />
          )}

          {/* Actions post-enregistrement */}
          <div style={{ display: "flex", gap: 12, width: "100%", maxWidth: 320 }}>
            <button style={{ ...btnAction, flex: 1 }} onClick={() => exportImage(cropped)}>
              <Share2 size={20} /> Exporter
            </button>
            <button style={{ ...btnAction, flex: 1 }} onClick={() => printImage(cropped)}>
              <Printer size={20} /> Imprimer
            </button>
          </div>

          <button style={{ ...btnSecondary, marginTop: 4 }} onClick={() => { setCropped(null); setRawImg(null); setStatus("start"); }}>
            <Camera size={16} /> Nouveau scan
          </button>

          {backUrl && (
            <a href={backUrl} style={{ ...btnSecondary, marginTop: 4, textDecoration: "none", justifyContent: "center" }}>
              ← Retour au planning
            </a>
          )}
        </div>
      )}

      {/* ── Erreur ──────────────────────────────────────────────────────────── */}
      {status === "error" && (
        <div style={centered}>
          <p style={{ color: "#f87171", fontSize: 15, fontWeight: 700, margin: 0, lineHeight: 1.5 }}>
            {errMsg || "Une erreur est survenue."}
          </p>
          {cropped && (
            <div style={{ display: "flex", gap: 12 }}>
              <button style={btnAction} onClick={() => exportImage(cropped)}>
                <Share2 size={18} /> Exporter
              </button>
              <button style={btnAction} onClick={() => printImage(cropped)}>
                <Printer size={18} /> Imprimer
              </button>
            </div>
          )}
          <button onClick={() => { setErrMsg(""); setStatus("preview"); }}
            style={{ padding: "13px 32px", borderRadius: 14, border: "none", background: c, color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
            Réessayer l'envoi
          </button>
        </div>
      )}
    </>
  );
}
