import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Video, VideoOff, Camera, Maximize2, Minimize2 } from "lucide-react";
import { toast } from "sonner";
import { Landmark, Scores, Measurement } from "@/types/posture";
import {
  initVideoLandmarker, detectPoseFromVideo, mapToAnatomicalLandmarks,
  computeBiomechanicalMeasurements, computeScores,
} from "@/lib/poseDetection";
import { computePodologyMeasurements } from "@/lib/advancedMeasurements";
import { calibrateMeasurements } from "@/lib/calibration";
import WebcamHUD from "@/components/webcam/WebcamHUD";
import LiveDataPanel from "@/components/webcam/LiveDataPanel";
import PostureAlerts from "@/components/webcam/PostureAlerts";
import SessionTimeline from "@/components/webcam/SessionTimeline";

interface WebcamAnalysisProps {
  patientHeight: number | null;
  onHeightChange: (h: number | null) => void;
}

export interface SessionSnapshot {
  timestamp: number;
  scores: Scores;
  measurements: Measurement[];
  landmarks: Landmark[];
}

const WebcamAnalysis = ({ patientHeight, onHeightChange }: WebcamAnalysisProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isActive, setIsActive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [liveScores, setLiveScores] = useState<Scores | null>(null);
  const [liveLandmarks, setLiveLandmarks] = useState<Landmark[]>([]);
  const [liveMeasurements, setLiveMeasurements] = useState<Measurement[]>([]);
  const [fps, setFps] = useState(0);
  const [sessionSnapshots, setSessionSnapshots] = useState<SessionSnapshot[]>([]);
  const [sessionStart, setSessionStart] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<"front" | "back" | "side">("front");
  const [poseDetected, setPoseDetected] = useState(false);
  const [guidanceMessage, setGuidanceMessage] = useState("");
  const animFrameRef = useRef<number>(0);
  const lastFrameTime = useRef<number>(0);
  const lastSnapshotTime = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const startWebcam = useCallback(async () => {
    try {
      toast.info("Initialisation du système de détection...");
      await initVideoLandmarker();

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        toast.error("Caméra non supportée — utilisez Chrome ou Edge.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsActive(true);
        setSessionStart(Date.now());
        setSessionSnapshots([]);
        toast.success("Analyse temps réel activée");
      }
    } catch (err: any) {
      toast.error("Impossible d'accéder à la caméra: " + err.message);
    }
  }, []);

  const stopWebcam = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    setIsActive(false);
    setPoseDetected(false);
    setGuidanceMessage("");
  }, []);

  const analyzeFrame = useCallback(async () => {
    if (!videoRef.current || !isActive) return;

    const now = performance.now();
    if (now - lastFrameTime.current < 100) {
      animFrameRef.current = requestAnimationFrame(analyzeFrame);
      return;
    }

    try {
      const result = await detectPoseFromVideo(videoRef.current);
      if (result && result.landmarks && result.landmarks.length > 0) {
        setPoseDetected(true);
        const landmarks = mapToAnatomicalLandmarks(result, viewMode);
        setLiveLandmarks(landmarks);

        const baseMeasurements = computeBiomechanicalMeasurements(landmarks, viewMode);
        const podoMeasurements = computePodologyMeasurements(landmarks);
        let measurements = [...baseMeasurements, ...podoMeasurements];

        if (patientHeight) {
          measurements = calibrateMeasurements(measurements, landmarks, patientHeight);
        }

        const scores = computeScores(landmarks, baseMeasurements);
        setLiveScores(scores);
        setLiveMeasurements(measurements);

        // Guidance logic
        const visibleCount = landmarks.filter(l => l.visible).length;
        const totalCount = landmarks.length;
        if (visibleCount < totalCount * 0.5) {
          setGuidanceMessage("Reculez pour que le corps entier soit visible");
        } else if (visibleCount < totalCount * 0.7) {
          setGuidanceMessage("Ajustez la position — certains repères manquent");
        } else {
          setGuidanceMessage("");
        }

        // Snapshot every 3s for timeline
        if (now - lastSnapshotTime.current > 3000) {
          lastSnapshotTime.current = now;
          setSessionSnapshots(prev => [...prev.slice(-59), {
            timestamp: Date.now(),
            scores,
            measurements,
            landmarks,
          }]);
        }

        drawSkeleton(landmarks, scores);
      } else {
        setPoseDetected(false);
        setGuidanceMessage("Aucune pose détectée — placez le patient face à la caméra");
        clearCanvas();
      }

      const elapsed = performance.now() - now;
      setFps(Math.round(1000 / Math.max(elapsed, 1)));
      lastFrameTime.current = now;
    } catch {}

    animFrameRef.current = requestAnimationFrame(analyzeFrame);
  }, [isActive, patientHeight, viewMode]);

  useEffect(() => {
    if (isActive) {
      animFrameRef.current = requestAnimationFrame(analyzeFrame);
    }
    return () => { if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current); };
  }, [isActive, analyzeFrame]);

  useEffect(() => {
    return () => stopWebcam();
  }, []);

  const toggleFullscreen = () => {
    if (!isFullscreen && containerRef.current) {
      containerRef.current.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
    setIsFullscreen(!isFullscreen);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  };

  const drawSkeleton = (landmarks: Landmark[], scores: Scores) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const getColor = (confidence: number, score: number) => {
      const alpha = Math.max(0.4, confidence);
      if (score >= 80) return `hsla(150, 70%, 45%, ${alpha})`;
      if (score >= 60) return `hsla(185, 80%, 50%, ${alpha})`;
      if (score >= 30) return `hsla(40, 90%, 55%, ${alpha})`;
      return `hsla(0, 70%, 50%, ${alpha})`;
    };

    const globalColor = getColor(1, scores.global);

    // Draw connections with gradient severity
    const connections = [
      ["acromion gauche", "acromion droit"],
      ["EIAS gauche", "EIAS droite"],
      ["acromion gauche", "EIAS gauche"],
      ["acromion droit", "EIAS droite"],
      ["EIAS gauche", "genou gauche"],
      ["EIAS droite", "genou droit"],
      ["genou gauche", "cheville gauche"],
      ["genou droit", "cheville droite"],
      ["cheville gauche", "talon gauche"],
      ["cheville droite", "talon droit"],
      ["talon gauche", "avant-pied gauche"],
      ["talon droit", "avant-pied droit"],
      ["sternum", "centre bassin"],
      ["sommet", "nez"],
      ["nez", "sternum"],
    ];

    ctx.lineWidth = 3;
    ctx.shadowBlur = 8;
    connections.forEach(([a, b]) => {
      const la = landmarks.find((l) => l.name.toLowerCase().includes(a) && l.visible);
      const lb = landmarks.find((l) => l.name.toLowerCase().includes(b) && l.visible);
      if (la && lb) {
        const conf = Math.min(la.confidence, lb.confidence);
        ctx.strokeStyle = getColor(conf, scores.alignment);
        ctx.shadowColor = ctx.strokeStyle;
        ctx.beginPath();
        ctx.moveTo(la.x * canvas.width, la.y * canvas.height);
        ctx.lineTo(lb.x * canvas.width, lb.y * canvas.height);
        ctx.stroke();
      }
    });

    // Draw landmarks with glow
    ctx.shadowBlur = 12;
    landmarks.filter((l) => l.visible).forEach((l) => {
      const x = l.x * canvas.width;
      const y = l.y * canvas.height;
      const color = getColor(l.confidence, scores.global);

      // Outer glow ring
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fillStyle = color.replace(/[\d.]+\)$/, "0.15)");
      ctx.shadowColor = color;
      ctx.fill();

      // Inner point
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      // Center dot
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = "white";
      ctx.fill();
    });

    ctx.shadowBlur = 0;

    // Draw midline reference
    const sommet = landmarks.find(l => l.name.includes("sommet") && l.visible);
    const bassin = landmarks.find(l => l.name.includes("centre bassin") && l.visible);
    if (sommet && bassin) {
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = "hsla(185, 80%, 50%, 0.2)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      const midX = (sommet.x + bassin.x) / 2 * canvas.width;
      ctx.moveTo(midX, 0);
      ctx.lineTo(midX, canvas.height);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  };

  const captureSnapshot = () => {
    if (!liveScores || !liveLandmarks.length) return;
    const snapshot: SessionSnapshot = {
      timestamp: Date.now(),
      scores: { ...liveScores },
      measurements: [...liveMeasurements],
      landmarks: [...liveLandmarks],
    };
    setSessionSnapshots(prev => [...prev, snapshot]);
    toast.success("Capture enregistrée");
  };

  return (
    <div ref={containerRef} className="space-y-4">
      {/* Top controls */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <button onClick={isActive ? stopWebcam : startWebcam}
            className={`flex items-center gap-2 px-6 py-3 rounded-lg font-display text-sm tracking-wider transition-all glow-border
              ${isActive ? "bg-destructive/20 text-destructive hover:bg-destructive/30" : "bg-primary text-primary-foreground hover:bg-primary/90 pulse-glow"}`}>
            {isActive ? <><VideoOff className="w-4 h-4" /> Arrêter</> : <><Video className="w-4 h-4" /> Démarrer l'analyse</>}
          </button>

          {isActive && (
            <div className="flex items-center gap-1 glass-panel rounded-lg p-1">
              {(["front", "back", "side"] as const).map(v => (
                <button key={v} onClick={() => setViewMode(v)}
                  className={`px-3 py-1.5 rounded-md text-xs font-mono transition-all
                    ${viewMode === v ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"}`}>
                  {v === "front" ? "Face" : v === "back" ? "Dos" : "Profil"}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 glass-panel rounded-lg px-3 py-2">
            <label className="data-label whitespace-nowrap">Taille (cm)</label>
            <input
              type="number"
              value={patientHeight || ""}
              onChange={(e) => onHeightChange(e.target.value ? parseFloat(e.target.value) : null)}
              className="w-20 px-2 py-1 rounded bg-muted/50 border border-border text-foreground font-mono text-sm focus:outline-none focus:border-primary text-center"
              placeholder="175"
            />
          </div>
          {isActive && (
            <button onClick={toggleFullscreen} className="p-2 rounded-lg glass-panel text-muted-foreground hover:text-foreground transition-all">
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Main layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Video feed with HUD */}
        <div className="lg:col-span-3">
          <div className="glass-panel glow-border rounded-xl overflow-hidden relative">
            <div className="relative aspect-video bg-muted/20">
              <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
              <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

              {/* HUD overlay */}
              {isActive && (
                <WebcamHUD
                  scores={liveScores}
                  fps={fps}
                  poseDetected={poseDetected}
                  viewMode={viewMode}
                  patientHeight={patientHeight}
                  sessionDuration={sessionStart ? Math.floor((Date.now() - sessionStart) / 1000) : 0}
                  guidanceMessage={guidanceMessage}
                  onCapture={captureSnapshot}
                />
              )}

              {/* Idle state */}
              {!isActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/60 backdrop-blur-sm">
                  <div className="w-20 h-20 rounded-2xl bg-primary/10 glow-border flex items-center justify-center mb-4">
                    <Camera className="w-8 h-8 text-primary/50" />
                  </div>
                  <h2 className="font-display text-lg tracking-wider text-muted-foreground mb-1">
                    Analyse Posturale Live
                  </h2>
                  <p className="text-sm text-muted-foreground/60 font-body max-w-md text-center">
                    Cliquez sur "Démarrer" pour lancer la détection de pose en temps réel
                  </p>
                </div>
              )}
            </div>

            {/* Guidance bar */}
            <AnimatePresence>
              {guidanceMessage && isActive && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute bottom-0 left-0 right-0 bg-warning/10 border-t border-warning/30 px-4 py-2 text-center"
                >
                  <span className="text-xs font-mono text-warning tracking-wider">{guidanceMessage}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Alerts */}
          {isActive && liveMeasurements.length > 0 && (
            <PostureAlerts measurements={liveMeasurements} scores={liveScores} />
          )}
        </div>

        {/* Right panel: live data */}
        <div className="space-y-4">
          <LiveDataPanel
            scores={liveScores}
            measurements={liveMeasurements}
            patientHeight={patientHeight}
            isActive={isActive}
          />
        </div>
      </div>

      {/* Session timeline */}
      {sessionSnapshots.length > 1 && (
        <SessionTimeline snapshots={sessionSnapshots} />
      )}
    </div>
  );
};

export default WebcamAnalysis;
