import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ViewType } from "@/types/posture";
import { Upload, Eye, EyeOff, Eraser, Grid, Check, RotateCcw, ZoomIn, Info } from "lucide-react";
import { toast } from "sonner";

interface PhotoProtocolProps {
  view: ViewType;
  onImageReady: (view: ViewType, dataUrl: string) => void;
}

type ToolMode = "guide" | "blur_face" | "erase_tattoo" | "done";

// ─── SILHOUETTE DE GUIDE PAR VUE ─────────────────────────────────────────────

function drawGuide(ctx: CanvasRenderingContext2D, view: ViewType, w: number, h: number) {
  ctx.save();
  ctx.strokeStyle = "rgba(0, 200, 255, 0.5)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);

  const cx = w / 2;
  const scale = h / 600;

  if (view === "front" || view === "back") {
    // Ligne verticale centrale
    ctx.beginPath();
    ctx.moveTo(cx, 20);
    ctx.lineTo(cx, h - 20);
    ctx.stroke();

    // Ligne horizontale épaules
    ctx.beginPath();
    ctx.moveTo(cx - 90 * scale, 120 * scale);
    ctx.lineTo(cx + 90 * scale, 120 * scale);
    ctx.stroke();

    // Ligne horizontale bassin
    ctx.beginPath();
    ctx.moveTo(cx - 65 * scale, 290 * scale);
    ctx.lineTo(cx + 65 * scale, 290 * scale);
    ctx.stroke();

    // Silhouette corps (vue face)
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(0, 200, 255, 0.25)";
    ctx.lineWidth = 1;

    // Tête
    ctx.beginPath();
    ctx.arc(cx, 75 * scale, 38 * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Épaules → hanches
    ctx.beginPath();
    ctx.moveTo(cx - 90 * scale, 120 * scale);
    ctx.lineTo(cx - 65 * scale, 290 * scale);
    ctx.lineTo(cx + 65 * scale, 290 * scale);
    ctx.lineTo(cx + 90 * scale, 120 * scale);
    ctx.closePath();
    ctx.stroke();

    // Jambes
    ctx.beginPath();
    ctx.moveTo(cx - 50 * scale, 290 * scale);
    ctx.lineTo(cx - 45 * scale, 500 * scale);
    ctx.moveTo(cx + 50 * scale, 290 * scale);
    ctx.lineTo(cx + 45 * scale, 500 * scale);
    ctx.stroke();

    // Bras
    ctx.beginPath();
    ctx.moveTo(cx - 90 * scale, 130 * scale);
    ctx.lineTo(cx - 110 * scale, 260 * scale);
    ctx.moveTo(cx + 90 * scale, 130 * scale);
    ctx.lineTo(cx + 110 * scale, 260 * scale);
    ctx.stroke();

    // Lignes de référence sol
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = "rgba(0, 255, 150, 0.3)";
    ctx.beginPath();
    ctx.moveTo(20, 510 * scale);
    ctx.lineTo(w - 20, 510 * scale);
    ctx.stroke();

  } else {
    // Vue profil
    ctx.beginPath();
    ctx.moveTo(cx, 20);
    ctx.lineTo(cx, h - 20);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(0, 200, 255, 0.25)";
    ctx.lineWidth = 1;

    // Tête légèrement en avant
    ctx.beginPath();
    ctx.arc(cx + 15 * scale, 70 * scale, 38 * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Corps profil (légère lordose)
    ctx.beginPath();
    ctx.moveTo(cx, 108 * scale);
    ctx.bezierCurveTo(cx + 20 * scale, 180 * scale, cx - 10 * scale, 250 * scale, cx + 5 * scale, 290 * scale);
    ctx.stroke();

    // Jambes
    ctx.beginPath();
    ctx.moveTo(cx + 5 * scale, 290 * scale);
    ctx.lineTo(cx + 5 * scale, 500 * scale);
    ctx.stroke();
  }

  // Labels
  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(0, 200, 255, 0.7)";
  ctx.font = `${11 * scale}px monospace`;
  ctx.fillText("← centrer →", cx - 35 * scale, h - 8);

  ctx.restore();
}

// ─── COMPOSANT PRINCIPAL ──────────────────────────────────────────────────────

const PhotoProtocol = ({ view, onImageReady }: PhotoProtocolProps) => {
  const [step, setStep] = useState<"upload" | "process" | "ready">("upload");
  const [tool, setTool] = useState<ToolMode>("guide");
  const [showGuide, setShowGuide] = useState(true);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushSize, setBrushSize] = useState(30);
  const [originalImage, setOriginalImage] = useState<HTMLImageElement | null>(null);
  const [faceBlurred, setFaceBlurred] = useState(false);
  const [processing, setProcessing] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const viewLabels = { front: "Vue Face", back: "Vue Dos", side: "Vue Profil" };
  const viewInstructions = {
    front: "Patient debout, face à l'appareil, bras le long du corps, pieds légèrement écartés",
    back: "Patient debout, dos à l'appareil, bras le long du corps",
    side: "Patient debout de profil, bras le long du corps, épaule vers l'objectif",
  };

  // ── CHARGEMENT IMAGE ──────────────────────────────────────────────────────
  const handleFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        setOriginalImage(img);
        setStep("process");
        setTool("guide");
        setTimeout(() => drawToCanvas(img), 50);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  }, []);

  const drawToCanvas = useCallback((img: HTMLImageElement) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const maxW = 500, maxH = 600;
    let w = img.width, h = img.height;
    if (w > maxW) { h = h * maxW / w; w = maxW; }
    if (h > maxH) { w = w * maxH / h; h = maxH; }
    canvas.width = Math.round(w);
    canvas.height = Math.round(h);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, w, h);
  }, []);

  // Guide overlay
  useEffect(() => {
    const overlay = overlayRef.current;
    const canvas = canvasRef.current;
    if (!overlay || !canvas || step !== "process") return;
    overlay.width = canvas.width;
    overlay.height = canvas.height;
    const ctx = overlay.getContext("2d")!;
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    if (showGuide) drawGuide(ctx, view, canvas.width, canvas.height);
  }, [showGuide, step, view, canvasRef.current?.width]);

  // ── FLOUTAGE VISAGE AUTO ──────────────────────────────────────────────────
  const blurFace = useCallback(async () => {
    if (!originalImage || !canvasRef.current) return;
    setProcessing(true);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d")!;
    const w = canvas.width, h = canvas.height;

    // Zone tête approximative (haut de l'image, centré)
    const faceX = Math.round(w * 0.3);
    const faceY = Math.round(h * 0.01);
    const faceW = Math.round(w * 0.4);
    const faceH = Math.round(h * 0.2);

    // Extraire zone visage
    const faceData = ctx.getImageData(faceX, faceY, faceW, faceH);

    // Flou par averaging multiple passes
    const blurCanvas = document.createElement("canvas");
    blurCanvas.width = faceW;
    blurCanvas.height = faceH;
    const blurCtx = blurCanvas.getContext("2d")!;
    blurCtx.putImageData(faceData, 0, 0);

    // Appliquer flou fort avec drawImage redimensionné
    const tempCanvas = document.createElement("canvas");
    const blurFactor = 12;
    tempCanvas.width = Math.max(1, Math.round(faceW / blurFactor));
    tempCanvas.height = Math.max(1, Math.round(faceH / blurFactor));
    const tempCtx = tempCanvas.getContext("2d")!;
    tempCtx.drawImage(blurCanvas, 0, 0, tempCanvas.width, tempCanvas.height);

    // Remettre en taille normale (pixelisé = anonymisé)
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tempCanvas, faceX, faceY, faceW, faceH);
    ctx.imageSmoothingEnabled = true;

    // Contour discret sur la zone floutée
    ctx.strokeStyle = "rgba(0, 200, 255, 0.3)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(faceX, faceY, faceW, faceH);
    ctx.setLineDash([]);

    // Label
    ctx.fillStyle = "rgba(0, 200, 255, 0.6)";
    ctx.font = "10px monospace";
    ctx.fillText("visage anonymisé", faceX + 4, faceY + faceH - 4);

    setFaceBlurred(true);
    setProcessing(false);
    toast.success("Visage anonymisé (RGPD) ✓");
  }, [originalImage, view]);

  // ── OUTIL EFFACEMENT (tatouages, arrière-plan) ────────────────────────────
  const getPos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const startErase = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (tool !== "erase_tattoo") return;
    setIsDrawing(true);
    erase(e);
  };

  const erase = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || tool !== "erase_tattoo") return;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const { x, y } = getPos(e);

    // Prendre la couleur environnante et remplir (skin tone matching)
    const sampleX = Math.max(0, Math.min(canvas.width - 1, Math.round(x + brushSize)));
    const sampleY = Math.max(0, Math.min(canvas.height - 1, Math.round(y)));
    const sample = ctx.getImageData(sampleX, sampleY, 1, 1).data;

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
    ctx.clip();

    // Remplir avec couleur prélevée + léger blur
    ctx.fillStyle = `rgba(${sample[0]}, ${sample[1]}, ${sample[2]}, 0.85)`;
    ctx.fill();

    // Adoucir les bords
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, brushSize / 2);
    gradient.addColorStop(0, `rgba(${sample[0]}, ${sample[1]}, ${sample[2]}, 0.6)`);
    gradient.addColorStop(1, `rgba(${sample[0]}, ${sample[1]}, ${sample[2]}, 0)`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const stopErase = () => setIsDrawing(false);

  // ── VALIDER ET ENVOYER ────────────────────────────────────────────────────
  const valider = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    onImageReady(view, dataUrl);
    setStep("ready");
    toast.success(`${viewLabels[view]} prête pour l'analyse ✓`);
  }, [view, onImageReady]);

  const reset = () => {
    setStep("upload");
    setOriginalImage(null);
    setFaceBlurred(false);
    setTool("guide");
    setShowGuide(true);
  };

  // ─── RENDU ────────────────────────────────────────────────────────────────

  return (
    <div className="rounded-xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>

      {/* Header */}
      <div className="px-4 py-3 flex items-center justify-between" style={{ background: "hsl(220 20% 8%)", borderBottom: "1px solid hsl(var(--border))" }}>
        <div>
          <span className="font-display text-xs tracking-wider text-primary">{viewLabels[view]}</span>
          <p className="text-[10px] font-mono text-muted-foreground mt-0.5">{viewInstructions[view]}</p>
        </div>
        {step === "process" && (
          <button onClick={reset} className="text-[10px] font-mono text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
            <RotateCcw className="w-3 h-3" /> Recommencer
          </button>
        )}
      </div>

      {/* Zone upload */}
      <AnimatePresence mode="wait">
        {step === "upload" && (
          <motion.div
            key="upload"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="p-6"
          >
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />

            {/* Zone drop */}
            <div
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); e.dataTransfer.files[0] && handleFile(e.dataTransfer.files[0]); }}
              className="cursor-pointer rounded-xl p-8 text-center transition-all"
              style={{ border: "2px dashed hsl(196 90% 48% / 0.3)", background: "hsl(196 90% 48% / 0.04)" }}
            >
              {/* Silhouette guide */}
              <svg viewBox="0 0 80 140" width="60" height="105" className="mx-auto mb-3 opacity-30">
                {view === "front" || view === "back" ? (
                  <>
                    <circle cx="40" cy="14" r="10" stroke="hsl(196 90% 48%)" strokeWidth="1.5" fill="none" />
                    <line x1="40" y1="24" x2="40" y2="70" stroke="hsl(196 90% 48%)" strokeWidth="1.5" />
                    <line x1="18" y1="34" x2="62" y2="34" stroke="hsl(196 90% 48%)" strokeWidth="1.5" />
                    <line x1="18" y1="34" x2="14" y2="60" stroke="hsl(196 90% 48%)" strokeWidth="1.5" />
                    <line x1="62" y1="34" x2="66" y2="60" stroke="hsl(196 90% 48%)" strokeWidth="1.5" />
                    <line x1="40" y1="70" x2="32" y2="110" stroke="hsl(196 90% 48%)" strokeWidth="1.5" />
                    <line x1="40" y1="70" x2="48" y2="110" stroke="hsl(196 90% 48%)" strokeWidth="1.5" />
                  </>
                ) : (
                  <>
                    <circle cx="44" cy="14" r="10" stroke="hsl(196 90% 48%)" strokeWidth="1.5" fill="none" />
                    <path d="M40,24 Q45,50 40,70 Q38,90 40,110" stroke="hsl(196 90% 48%)" strokeWidth="1.5" fill="none" />
                    <line x1="40" y1="34" x2="55" y2="55" stroke="hsl(196 90% 48%)" strokeWidth="1.5" />
                  </>
                )}
              </svg>

              <div className="flex items-center justify-center gap-2 mb-2">
                <Upload className="w-4 h-4 text-primary" />
                <span className="font-display text-sm text-primary">Importer {viewLabels[view]}</span>
              </div>
              <p className="text-[11px] font-mono text-muted-foreground">
                Glisser-déposer ou cliquer — JPEG, PNG, HEIC
              </p>
            </div>

            {/* Conseils */}
            <div className="mt-3 p-3 rounded-lg text-[10px] font-mono text-muted-foreground space-y-1" style={{ background: "hsl(220 20% 8%)", border: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-1 text-primary mb-1"><Info className="w-3 h-3" /> Conseils photo</div>
              <div>✓ Fond uni de préférence (blanc ou gris)</div>
              <div>✓ Corps entier visible — tête aux pieds</div>
              <div>✓ Éclairage uniforme, pas de contre-jour</div>
              <div>✓ Photo verticale (portrait)</div>
            </div>
          </motion.div>
        )}

        {step === "process" && (
          <motion.div key="process" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>

            {/* Barre outils */}
            <div className="px-3 py-2 flex items-center gap-2 flex-wrap" style={{ background: "hsl(220 20% 6%)", borderBottom: "1px solid hsl(var(--border))" }}>

              <button
                onClick={() => setShowGuide(!showGuide)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-mono transition-all ${showGuide ? "text-sky-400" : "text-muted-foreground"}`}
                style={{ background: showGuide ? "hsl(196 90% 48% / 0.15)" : "hsl(220 20% 10%)", border: `1px solid ${showGuide ? "hsl(196 90% 48% / 0.4)" : "hsl(var(--border))"}` }}
              >
                <Grid className="w-3 h-3" />
                Guide
              </button>

              <button
                onClick={() => { blurFace(); setTool("blur_face"); }}
                disabled={faceBlurred || processing}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-mono transition-all ${faceBlurred ? "text-green-400" : "text-muted-foreground"}`}
                style={{
                  background: faceBlurred ? "hsl(158 68% 42% / 0.15)" : "hsl(220 20% 10%)",
                  border: `1px solid ${faceBlurred ? "hsl(158 68% 42% / 0.4)" : "hsl(var(--border))"}`,
                  opacity: processing ? 0.6 : 1,
                }}
              >
                {faceBlurred ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                {faceBlurred ? "Visage ✓" : processing ? "..." : "Flouter visage"}
              </button>

              <button
                onClick={() => setTool(tool === "erase_tattoo" ? "guide" : "erase_tattoo")}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-mono transition-all ${tool === "erase_tattoo" ? "text-amber-400" : "text-muted-foreground"}`}
                style={{
                  background: tool === "erase_tattoo" ? "hsl(38 90% 55% / 0.15)" : "hsl(220 20% 10%)",
                  border: `1px solid ${tool === "erase_tattoo" ? "hsl(38 90% 55% / 0.4)" : "hsl(var(--border))"}`,
                }}
              >
                <Eraser className="w-3 h-3" />
                Effacer
              </button>

              {tool === "erase_tattoo" && (
                <div className="flex items-center gap-2 ml-1">
                  <span className="text-[10px] font-mono text-muted-foreground">Taille</span>
                  <input
                    type="range" min={10} max={80} step={5} value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="w-20 h-1 accent-amber-400"
                  />
                  <span className="text-[10px] font-mono text-amber-400">{brushSize}px</span>
                </div>
              )}

              <div className="ml-auto">
                <button
                  onClick={valider}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[11px] font-mono transition-all"
                  style={{ background: "hsl(196 90% 48% / 0.2)", border: "1px solid hsl(196 90% 48% / 0.5)", color: "hsl(196 90% 65%)" }}
                >
                  <Check className="w-3.5 h-3.5" />
                  Valider la photo
                </button>
              </div>
            </div>

            {/* Canvas zone */}
            <div className="relative" style={{ background: "hsl(220 20% 5%)" }}>
              <canvas
                ref={canvasRef}
                className="block mx-auto"
                style={{
                  maxWidth: "100%",
                  cursor: tool === "erase_tattoo" ? "crosshair" : "default",
                  display: "block",
                }}
                onMouseDown={startErase}
                onMouseMove={erase}
                onMouseUp={stopErase}
                onMouseLeave={stopErase}
              />
              {/* Overlay guide */}
              <canvas
                ref={overlayRef}
                className="absolute inset-0 mx-auto pointer-events-none"
                style={{ maxWidth: "100%", display: "block" }}
              />

              {/* Indicateur outil actif */}
              {tool === "erase_tattoo" && (
                <div className="absolute top-2 left-2 px-2 py-1 rounded text-[10px] font-mono text-amber-400" style={{ background: "hsl(38 90% 55% / 0.15)", border: "1px solid hsl(38 90% 55% / 0.3)" }}>
                  <Eraser className="w-3 h-3 inline mr-1" />
                  Mode effacement actif — peindre sur les zones à masquer
                </div>
              )}
            </div>
          </motion.div>
        )}

        {step === "ready" && (
          <motion.div
            key="ready"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-6 text-center space-y-3"
          >
            <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center" style={{ background: "hsl(158 68% 42% / 0.2)", border: "1px solid hsl(158 68% 42% / 0.4)" }}>
              <Check className="w-6 h-6 text-green-400" />
            </div>
            <div>
              <p className="font-display text-sm text-green-400">{viewLabels[view]} validée</p>
              <p className="text-[10px] font-mono text-muted-foreground mt-1">Photo prête pour l'analyse biomécanique</p>
            </div>
            <button onClick={reset} className="text-[10px] font-mono text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 mx-auto">
              <RotateCcw className="w-3 h-3" /> Changer la photo
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PhotoProtocol;
