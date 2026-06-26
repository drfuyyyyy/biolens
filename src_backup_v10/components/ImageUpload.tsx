import { useCallback, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, X, CheckCircle2, Loader2, ImagePlus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import heic2any from "heic2any";
import { ViewType } from "@/types/posture";

interface ImageUploadProps {
  view: ViewType;
  label: string;
  image?: string;
  onImageSet: (view: ViewType, dataUrl: string) => void;
  onImageRemove: (view: ViewType) => void;
}

// Icônes SVG inline pour chaque vue — style anatomique
const ViewSVG = ({ view }: { view: ViewType }) => {
  const color = "hsl(var(--muted-foreground))";
  const strokeW = 1.2;

  if (view === "front") return (
    <svg viewBox="0 0 40 80" width="28" height="56" fill="none">
      {/* Tête */}
      <circle cx="20" cy="8" r="6" stroke={color} strokeWidth={strokeW} />
      {/* Corps */}
      <line x1="20" y1="14" x2="20" y2="45" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      {/* Épaules */}
      <line x1="8" y1="20" x2="32" y2="20" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      {/* Bras */}
      <line x1="8" y1="20" x2="6" y2="38" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      <line x1="32" y1="20" x2="34" y2="38" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      {/* Hanches */}
      <line x1="12" y1="45" x2="28" y2="45" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      {/* Jambes */}
      <line x1="14" y1="45" x2="12" y2="70" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      <line x1="26" y1="45" x2="28" y2="70" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      {/* Pieds */}
      <line x1="10" y1="70" x2="16" y2="70" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      <line x1="26" y1="70" x2="32" y2="70" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
    </svg>
  );

  if (view === "back") return (
    <svg viewBox="0 0 40 80" width="28" height="56" fill="none">
      <circle cx="20" cy="8" r="6" stroke={color} strokeWidth={strokeW} />
      <line x1="20" y1="14" x2="20" y2="45" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      <line x1="8" y1="20" x2="32" y2="20" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      <line x1="8" y1="20" x2="6" y2="38" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      <line x1="32" y1="20" x2="34" y2="38" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      <line x1="12" y1="45" x2="28" y2="45" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      <line x1="14" y1="45" x2="12" y2="70" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      <line x1="26" y1="45" x2="28" y2="70" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      <line x1="10" y1="70" x2="16" y2="70" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      <line x1="26" y1="70" x2="32" y2="70" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      {/* Colonne vertébrale discrète */}
      <line x1="20" y1="16" x2="20" y2="43" stroke="hsl(var(--primary) / 0.3)" strokeWidth={0.8} strokeDasharray="2 2" strokeLinecap="round" />
    </svg>
  );

  return ( // side
    <svg viewBox="0 0 40 80" width="28" height="56" fill="none">
      <circle cx="22" cy="8" r="6" stroke={color} strokeWidth={strokeW} />
      {/* Colonne légèrement courbée */}
      <path d="M20 14 Q18 30 20 45" stroke={color} strokeWidth={strokeW} fill="none" strokeLinecap="round" />
      {/* Bras avant */}
      <line x1="20" y1="20" x2="10" y2="36" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      {/* Jambe avant */}
      <line x1="18" y1="45" x2="14" y2="70" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      {/* Jambe arrière */}
      <line x1="22" y1="45" x2="26" y2="70" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
      <line x1="12" y1="70" x2="20" y2="70" stroke={color} strokeWidth={strokeW} strokeLinecap="round" />
    </svg>
  );
};

const viewLabels: Record<ViewType, { title: string; hint: string }> = {
  front: { title: "Vue Face",   hint: "Debout, face à l'appareil photo" },
  back:  { title: "Vue Dos",    hint: "Debout, dos à l'appareil photo" },
  side:  { title: "Vue Profil", hint: "Debout de profil, bras le long du corps" },
};

const ImageUpload = ({ view, label, image, onImageSet, onImageRemove }: ImageUploadProps) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [converting, setConverting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const info = viewLabels[view];

  const readAsDataUrl = useCallback((blob: Blob) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) onImageSet(view, e.target.result as string);
    };
    reader.onerror = () => toast.error("Impossible de lire ce fichier.");
    reader.readAsDataURL(blob);
  }, [view, onImageSet]);

  const handleFile = useCallback(async (file: File) => {
    const name = file.name.toLowerCase();
    const isHeic = name.endsWith(".heic") || name.endsWith(".heif") || file.type === "image/heic" || file.type === "image/heif";

    if (isHeic) {
      try {
        setConverting(true);
        const result = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
        readAsDataUrl(Array.isArray(result) ? result[0] : result);
        toast.success("Photo HEIC convertie");
      } catch {
        toast.error("Impossible de convertir le fichier HEIC");
      } finally {
        setConverting(false);
      }
      return;
    }

    if (!file.type.startsWith("image/")) { toast.error("Format non supporté"); return; }
    readAsDataUrl(file);
  }, [readAsDataUrl]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    if (inputRef.current) inputRef.current.value = "";
  }, [handleFile]);

  return (
    <div className="flex flex-col gap-2">
      {/* Label */}
      <div className="flex flex-col items-center gap-0.5">
        <span className="font-body font-medium text-xs text-foreground leading-none">{info.title}</span>
        <span className="data-label text-[0.58rem] text-center leading-tight">{info.hint}</span>
      </div>

      {/* Zone de drop */}
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`
          relative w-36 h-48 rounded-xl overflow-hidden transition-all duration-200 cursor-pointer
          ${image
            ? "border border-primary/30 shadow-[0_0_16px_-4px_hsl(var(--primary)/0.2)]"
            : isDragOver
              ? "border-2 border-dashed border-primary bg-primary/8 scale-[1.02]"
              : "border border-dashed border-border hover:border-primary/40 hover:bg-muted/20"
          }
        `}
        onClick={() => { if (!image && !converting) inputRef.current?.click(); }}
        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*,.heic,.heif"
          className="hidden"
          onChange={handleInputChange}
        />

        <AnimatePresence mode="wait">
          {image ? (
            <motion.div
              key="image"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full h-full"
            >
              <img src={image} alt={info.title} className="w-full h-full object-cover" />

              {/* Overlay actions */}
              <div className="absolute inset-0 bg-gradient-to-t from-background/70 via-transparent to-transparent opacity-0 hover:opacity-100 transition-opacity duration-200 flex flex-col justify-between p-2">
                {/* Boutons haut */}
                <div className="flex justify-end gap-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}
                    className="w-6 h-6 rounded-md bg-muted/90 backdrop-blur flex items-center justify-center hover:bg-primary/20 transition-colors"
                    title="Remplacer"
                  >
                    <RotateCcw className="w-3 h-3 text-foreground" />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); onImageRemove(view); }}
                    className="w-6 h-6 rounded-md bg-destructive/80 backdrop-blur flex items-center justify-center hover:bg-destructive transition-colors"
                    title="Supprimer"
                  >
                    <X className="w-3 h-3 text-white" />
                  </button>
                </div>

                {/* Badge bas */}
                <div className="flex items-center gap-1 bg-background/80 backdrop-blur rounded-md px-2 py-1 self-start">
                  <CheckCircle2 className="w-3 h-3 text-success" style={{ color: "hsl(var(--success))" }} />
                  <span className="text-[0.58rem] font-mono" style={{ color: "hsl(var(--success))" }}>Chargée</span>
                </div>
              </div>

              {/* Badge statique (toujours visible) */}
              <div className="absolute top-1.5 left-1.5">
                <div className="w-2 h-2 rounded-full" style={{ background: "hsl(var(--success))", boxShadow: "0 0 4px hsl(var(--success))" }} />
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="upload"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full h-full flex flex-col items-center justify-center gap-4"
            >
              {converting ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="w-6 h-6 text-primary animate-spin" />
                  <span className="data-label text-[0.6rem]">Conversion…</span>
                </div>
              ) : (
                <>
                  <div className="opacity-30">
                    <ViewSVG view={view} />
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <div className="w-7 h-7 rounded-lg bg-muted/60 border border-border flex items-center justify-center">
                      <Upload className="w-3.5 h-3.5 text-muted-foreground" />
                    </div>
                    <span className="data-label text-[0.6rem]">Glisser ou cliquer</span>
                  </div>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

export default ImageUpload;
