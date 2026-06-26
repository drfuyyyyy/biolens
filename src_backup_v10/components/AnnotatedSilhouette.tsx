import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Landmark, AnalysisResult, Measurement } from "@/types/posture";
import { Crosshair, ScanLine, Activity, Ruler, TriangleAlert, ChevronRight } from "lucide-react";

interface AnnotatedSilhouetteProps {
  image: string;
  result: AnalysisResult;
}

const getLandmarkColor = (confidence: number) => {
  if (confidence >= 0.8) return "hsl(var(--success))";
  if (confidence >= 0.5) return "hsl(var(--primary))";
  if (confidence >= 0.3) return "hsl(var(--warning))";
  return "hsl(var(--destructive))";
};

const getSeverityColor = (severity: string) => {
  if (severity === "significant") return "var(--destructive)";
  if (severity === "moderate") return "var(--warning)";
  return "var(--primary)";
};

const getConfidenceBar = (confidence: number) => {
  if (confidence >= 0.8) return "var(--success)";
  if (confidence >= 0.5) return "var(--primary)";
  return "var(--warning)";
};

// Map measurements to landmark pairs for line drawing
const getMeasurementEndpoints = (
  measurement: Measurement,
  landmarks: Landmark[]
): { from: Landmark; to: Landmark } | null => {
  if (!measurement.available || measurement.landmarks_used.length < 2) return null;
  const find = (name: string) =>
    landmarks.find(
      (l) => l.visible && l.name.toLowerCase().includes(name.toLowerCase())
    );
  const from = find(measurement.landmarks_used[0]);
  const to = find(measurement.landmarks_used[1]);
  if (!from || !to) return null;
  return { from, to };
};

const AnnotatedSilhouette = ({ image, result }: AnnotatedSilhouetteProps) => {
  const [hoveredLandmark, setHoveredLandmark] = useState<string | null>(null);
  const [hoveredMeasurement, setHoveredMeasurement] = useState<number | null>(null);
  const [showMeasurements, setShowMeasurements] = useState(true);
  const [showAsymmetries, setShowAsymmetries] = useState(true);
  const [showGrid, setShowGrid] = useState(false);

  const visibleLandmarks = result.landmarks.filter((l) => l.visible);
  const availableMeasurements = result.measurements.filter((m) => m.available);

  // Alignment pairs for drawing symmetric lines
  const alignmentPairs = [
    ["acromion droit", "acromion gauche"],
    ["EIAS droite", "EIAS gauche"],
    ["genou droit", "genou gauche"],
    ["malléole droite", "malléole gauche"],
  ];

  const findLandmark = (name: string) =>
    visibleLandmarks.find((l) =>
      l.name.toLowerCase().includes(name.toLowerCase())
    );

  // Compute midpoints for measurement labels
  const getMidpoint = (a: Landmark, b: Landmark) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });

  return (
    <div className="glass-panel glow-border rounded-lg overflow-hidden relative">
      {/* HUD Header */}
      <div className="px-4 py-3 border-b border-border/50 flex items-center justify-between bg-card/50">
        <div className="flex items-center gap-2">
          <Crosshair className="w-4 h-4 text-primary" />
          <h3 className="font-display text-xs tracking-widest text-primary uppercase">
            Analyse Morphologique
          </h3>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-[9px] font-mono text-muted-foreground">
            {visibleLandmarks.length} repères
          </span>
          <span className="text-muted-foreground/30 mx-1">|</span>
          <span className="text-[9px] font-mono text-muted-foreground">
            {availableMeasurements.length} mesures
          </span>
        </div>
      </div>

      {/* Toggle controls */}
      <div className="absolute top-14 right-2 z-20 flex flex-col gap-1">
        {[
          { key: "measures", active: showMeasurements, toggle: () => setShowMeasurements(!showMeasurements), icon: Ruler, label: "Mesures" },
          { key: "asymmetries", active: showAsymmetries, toggle: () => setShowAsymmetries(!showAsymmetries), icon: TriangleAlert, label: "Asymétries" },
          { key: "grid", active: showGrid, toggle: () => setShowGrid(!showGrid), icon: ScanLine, label: "Grille" },
        ].map(({ key, active, toggle, icon: Icon, label }) => (
          <motion.button
            key={key}
            onClick={toggle}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[8px] font-mono transition-all backdrop-blur-sm
              ${active
                ? "bg-primary/20 text-primary border border-primary/30"
                : "bg-muted/40 text-muted-foreground border border-border/30"
              }`}
          >
            <Icon className="w-2.5 h-2.5" />
            {label}
          </motion.button>
        ))}
      </div>

      {/* Main canvas */}
      <div className="relative w-full aspect-[3/4]">
        {/* Patient image with overlay gradient */}
        <img
          src={image}
          alt="Patient"
          className="w-full h-full object-contain bg-background"
        />
        {/* Dark overlay for contrast */}
        <div className="absolute inset-0 bg-gradient-to-b from-background/20 via-transparent to-background/40 pointer-events-none" />

        {/* SVG overlay */}
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <defs>
            <filter id="glow-green">
              <feGaussianBlur stdDeviation="0.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glow-cyan">
              <feGaussianBlur stdDeviation="0.3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <linearGradient id="scanGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0" />
              <stop offset="50%" stopColor="hsl(var(--primary))" stopOpacity="0.15" />
              <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
            </linearGradient>
            <pattern id="gridPattern" width="5" height="5" patternUnits="userSpaceOnUse">
              <line x1="5" y1="0" x2="5" y2="5" stroke="hsl(var(--primary) / 0.08)" strokeWidth="0.1" />
              <line x1="0" y1="5" x2="5" y2="5" stroke="hsl(var(--primary) / 0.08)" strokeWidth="0.1" />
            </pattern>
          </defs>

          {/* Grid overlay */}
          {showGrid && (
            <motion.rect
              x="0" y="0" width="100" height="100"
              fill="url(#gridPattern)"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            />
          )}

          {/* Center vertical axis */}
          <line
            x1={50} y1={2} x2={50} y2={98}
            stroke="hsl(var(--primary) / 0.15)"
            strokeWidth={0.15}
            strokeDasharray="1 1.5"
          />
          {/* Center horizontal axis */}
          <line
            x1={2} y1={50} x2={98} y2={50}
            stroke="hsl(var(--primary) / 0.1)"
            strokeWidth={0.1}
            strokeDasharray="1 2"
          />

          {/* Alignment lines between symmetric pairs */}
          {alignmentPairs.map(([left, right], i) => {
            const l = findLandmark(left);
            const r = findLandmark(right);
            if (!l || !r) return null;
            const dy = Math.abs(l.y - r.y);
            const isLevel = dy < 0.01;
            const lineColor = isLevel
              ? "hsl(var(--success) / 0.6)"
              : dy > 0.03
              ? "hsl(var(--warning) / 0.7)"
              : "hsl(var(--primary) / 0.5)";
            return (
              <g key={`align-${i}`}>
                <motion.line
                  x1={l.x * 100} y1={l.y * 100}
                  x2={r.x * 100} y2={r.y * 100}
                  stroke={lineColor}
                  strokeWidth={0.25}
                  strokeDasharray="0.8 0.5"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.6, delay: i * 0.15 }}
                />
                {/* Level difference indicator */}
                {!isLevel && (
                  <motion.text
                    x={Math.max(l.x, r.x) * 100 + 2}
                    y={((l.y + r.y) / 2) * 100}
                    fill={lineColor}
                    fontSize="1.8"
                    fontFamily="var(--font-mono)"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5 + i * 0.15 }}
                  >
                    Δ{(dy * 100).toFixed(1)}
                  </motion.text>
                )}
              </g>
            );
          })}

          {/* Measurement lines */}
          {showMeasurements &&
            availableMeasurements.map((m, i) => {
              const endpoints = getMeasurementEndpoints(m, result.landmarks);
              if (!endpoints) return null;
              const { from, to } = endpoints;
              const mid = getMidpoint(from, to);
              const isHovered = hoveredMeasurement === i;
              const isAngle = m.unit === "°";

              return (
                <g
                  key={`meas-${i}`}
                  onMouseEnter={() => setHoveredMeasurement(i)}
                  onMouseLeave={() => setHoveredMeasurement(null)}
                  style={{ cursor: "pointer" }}
                >
                  {/* Measurement line */}
                  <motion.line
                    x1={from.x * 100} y1={from.y * 100}
                    x2={to.x * 100} y2={to.y * 100}
                    stroke={isHovered ? "hsl(var(--primary))" : "hsl(var(--primary) / 0.35)"}
                    strokeWidth={isHovered ? 0.35 : 0.18}
                    strokeDasharray={isAngle ? "0.5 0.3" : "none"}
                    filter={isHovered ? "url(#glow-cyan)" : "none"}
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.4, delay: 0.3 + i * 0.06 }}
                  />

                  {/* End ticks */}
                  {!isAngle && (
                    <>
                      <line
                        x1={from.x * 100 - 0.5} y1={from.y * 100}
                        x2={from.x * 100 + 0.5} y2={from.y * 100}
                        stroke="hsl(var(--primary) / 0.5)"
                        strokeWidth={0.15}
                      />
                      <line
                        x1={to.x * 100 - 0.5} y1={to.y * 100}
                        x2={to.x * 100 + 0.5} y2={to.y * 100}
                        stroke="hsl(var(--primary) / 0.5)"
                        strokeWidth={0.15}
                      />
                    </>
                  )}

                  {/* Measurement value label */}
                  <motion.g
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.6 + i * 0.06 }}
                  >
                    <rect
                      x={mid.x * 100 - 5}
                      y={mid.y * 100 - 1.5}
                      width={10}
                      height={3}
                      rx={0.5}
                      fill={isHovered ? "hsl(var(--primary) / 0.25)" : "hsl(var(--background) / 0.7)"}
                      stroke={isHovered ? "hsl(var(--primary) / 0.6)" : "hsl(var(--border) / 0.4)"}
                      strokeWidth={0.1}
                    />
                    <text
                      x={mid.x * 100}
                      y={mid.y * 100 + 0.5}
                      textAnchor="middle"
                      fill={isHovered ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.8)"}
                      fontSize="1.6"
                      fontFamily="var(--font-mono)"
                      fontWeight="600"
                    >
                      {m.value.toFixed(1)}{m.unit}
                    </text>
                  </motion.g>
                </g>
              );
            })}

          {/* Asymmetry zones */}
          {showAsymmetries &&
            result.asymmetries.map((asym, i) => {
              // Try to find landmarks related to asymmetry zone
              const zoneLandmarks = visibleLandmarks.filter((l) =>
                l.name.toLowerCase().includes(asym.zone.toLowerCase().split(" ")[0])
              );
              if (zoneLandmarks.length === 0) return null;
              const avgX = zoneLandmarks.reduce((a, l) => a + l.x, 0) / zoneLandmarks.length;
              const avgY = zoneLandmarks.reduce((a, l) => a + l.y, 0) / zoneLandmarks.length;
              const sColor = getSeverityColor(asym.severity);

              return (
                <motion.g
                  key={`asym-${i}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 1 + i * 0.1 }}
                >
                  {/* Pulsing zone highlight */}
                  <motion.circle
                    cx={avgX * 100}
                    cy={avgY * 100}
                    r={3}
                    fill={`hsl(${sColor} / 0.08)`}
                    stroke={`hsl(${sColor} / 0.4)`}
                    strokeWidth={0.15}
                    strokeDasharray="0.5 0.3"
                    animate={{
                      r: [3, 3.5, 3],
                      opacity: [0.6, 1, 0.6],
                    }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  />
                  {/* Severity indicator */}
                  <text
                    x={avgX * 100}
                    y={avgY * 100 + 5}
                    textAnchor="middle"
                    fill={`hsl(${sColor})`}
                    fontSize="1.3"
                    fontFamily="var(--font-mono)"
                  >
                    {asym.severity === "significant" ? "⚠" : asym.severity === "moderate" ? "△" : "○"}{" "}
                    {asym.zone}
                  </text>
                </motion.g>
              );
            })}

          {/* Landmarks with advanced rendering */}
          {visibleLandmarks.map((landmark, i) => {
            const color = getLandmarkColor(landmark.confidence);
            const isHovered = hoveredLandmark === landmark.name;
            return (
              <motion.g
                key={i}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: i * 0.03, type: "spring", stiffness: 200 }}
                onMouseEnter={() => setHoveredLandmark(landmark.name)}
                onMouseLeave={() => setHoveredLandmark(null)}
                style={{ cursor: "pointer" }}
              >
                {/* Outer pulse ring */}
                <motion.circle
                  cx={landmark.x * 100}
                  cy={landmark.y * 100}
                  r={isHovered ? 2 : 1.2}
                  fill="none"
                  stroke={color}
                  strokeWidth={0.1}
                  opacity={0.3}
                  animate={
                    isHovered
                      ? { r: [2, 2.5, 2], opacity: [0.3, 0.6, 0.3] }
                      : {}
                  }
                  transition={{ duration: 1.5, repeat: Infinity }}
                />
                {/* Core dot */}
                <circle
                  cx={landmark.x * 100}
                  cy={landmark.y * 100}
                  r={isHovered ? 0.7 : 0.5}
                  fill={color}
                  filter="url(#glow-green)"
                />
                {/* Crosshair arms */}
                {isHovered && (
                  <>
                    <line
                      x1={landmark.x * 100 - 1.5} y1={landmark.y * 100}
                      x2={landmark.x * 100 - 0.8} y2={landmark.y * 100}
                      stroke={color} strokeWidth={0.12}
                    />
                    <line
                      x1={landmark.x * 100 + 0.8} y1={landmark.y * 100}
                      x2={landmark.x * 100 + 1.5} y2={landmark.y * 100}
                      stroke={color} strokeWidth={0.12}
                    />
                    <line
                      x1={landmark.x * 100} y1={landmark.y * 100 - 1.5}
                      x2={landmark.x * 100} y2={landmark.y * 100 - 0.8}
                      stroke={color} strokeWidth={0.12}
                    />
                    <line
                      x1={landmark.x * 100} y1={landmark.y * 100 + 0.8}
                      x2={landmark.x * 100} y2={landmark.y * 100 + 1.5}
                      stroke={color} strokeWidth={0.12}
                    />
                  </>
                )}
              </motion.g>
            );
          })}

          {/* Scanning line animation */}
          <motion.rect
            x={0}
            width={100}
            height={3}
            fill="url(#scanGrad)"
            initial={{ y: 0 }}
            animate={{ y: [0, 97, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
          />
        </svg>

        {/* Hover tooltip for landmarks */}
        <AnimatePresence>
          {hoveredLandmark && (() => {
            const lm = visibleLandmarks.find((l) => l.name === hoveredLandmark);
            if (!lm) return null;
            const relatedMeasurements = availableMeasurements.filter((m) =>
              m.landmarks_used.some((lu) =>
                lu.toLowerCase().includes(lm.name.toLowerCase().split(" ")[0])
              )
            );
            return (
              <motion.div
                key={hoveredLandmark}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 5 }}
                className="absolute z-30 pointer-events-none"
                style={{
                  left: `${Math.min(Math.max(lm.x * 100, 15), 75)}%`,
                  top: `${Math.max(lm.y * 100 - 12, 2)}%`,
                  transform: "translateX(-50%)",
                }}
              >
                <div className="bg-card/95 backdrop-blur-md border border-primary/30 rounded-md px-3 py-2 shadow-lg min-w-[140px]"
                  style={{ boxShadow: "0 0 15px hsl(var(--primary) / 0.2)" }}
                >
                  <div className="text-[10px] font-display tracking-wider text-primary mb-1">
                    {lm.name}
                  </div>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="flex-1 h-1 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${lm.confidence * 100}%`,
                          backgroundColor: `hsl(${getConfidenceBar(lm.confidence)})`,
                        }}
                      />
                    </div>
                    <span className="text-[9px] font-mono text-muted-foreground">
                      {Math.round(lm.confidence * 100)}%
                    </span>
                  </div>
                  <div className="text-[8px] font-mono text-muted-foreground">
                    x:{(lm.x * 100).toFixed(1)} y:{(lm.y * 100).toFixed(1)}
                  </div>
                  {relatedMeasurements.length > 0 && (
                    <div className="mt-1.5 pt-1.5 border-t border-border/50">
                      {relatedMeasurements.slice(0, 3).map((m, mi) => (
                        <div key={mi} className="flex items-center justify-between text-[8px] font-mono">
                          <span className="text-muted-foreground truncate max-w-[80px]">{m.name}</span>
                          <span className="text-foreground font-semibold ml-2">
                            {m.value.toFixed(1)}{m.unit}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })()}
        </AnimatePresence>

        {/* Hover tooltip for measurements */}
        <AnimatePresence>
          {hoveredMeasurement !== null && (() => {
            const m = availableMeasurements[hoveredMeasurement];
            if (!m) return null;
            const endpoints = getMeasurementEndpoints(m, result.landmarks);
            if (!endpoints) return null;
            const mid = getMidpoint(endpoints.from, endpoints.to);
            return (
              <motion.div
                key={`meas-tip-${hoveredMeasurement}`}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="absolute z-30 pointer-events-none"
                style={{
                  left: `${Math.min(Math.max(mid.x * 100, 20), 70)}%`,
                  top: `${Math.max(mid.y * 100 - 15, 2)}%`,
                  transform: "translateX(-50%)",
                }}
              >
                <div className="bg-card/95 backdrop-blur-md border border-primary/30 rounded-md px-3 py-2 shadow-lg min-w-[160px]"
                  style={{ boxShadow: "0 0 15px hsl(var(--primary) / 0.2)" }}
                >
                  <div className="text-[10px] font-display tracking-wider text-primary mb-1">
                    {m.name}
                  </div>
                  <div className="text-sm font-mono font-bold text-foreground">
                    {m.value.toFixed(1)}{m.unit}
                  </div>
                  <div className="text-[8px] font-mono text-muted-foreground mt-0.5">
                    {m.interpretation}
                  </div>
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-[8px] font-mono text-muted-foreground">Plan:</span>
                    <span className="text-[8px] font-mono text-primary">{m.plane}</span>
                    <span className="text-muted-foreground/30 mx-0.5">|</span>
                    <span className="text-[8px] font-mono text-muted-foreground">Conf:</span>
                    <span className="text-[8px] font-mono" style={{ color: `hsl(${getConfidenceBar(m.confidence)})` }}>
                      {Math.round(m.confidence * 100)}%
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })()}
        </AnimatePresence>

        {/* Center of mass indicator */}
        {result.center_of_mass && (
          <motion.div
            className="absolute w-5 h-5 pointer-events-none"
            style={{
              left: `${result.center_of_mass.x * 100}%`,
              top: `${result.center_of_mass.y * 100}%`,
              transform: "translate(-50%, -50%)",
            }}
            initial={{ scale: 0, rotate: -90 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 1.2, type: "spring" }}
          >
            <svg viewBox="0 0 20 20" className="w-full h-full">
              <motion.circle
                cx={10} cy={10} r={7}
                fill="none"
                stroke="hsl(var(--warning) / 0.4)"
                strokeWidth={0.5}
                strokeDasharray="2 1"
                animate={{ rotate: 360 }}
                transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                style={{ transformOrigin: "center" }}
              />
              <circle cx={10} cy={10} r={3} fill="none" stroke="hsl(var(--warning) / 0.6)" strokeWidth={0.5} />
              <circle cx={10} cy={10} r={1.5} fill="hsl(var(--warning))" />
              {/* Crosshair */}
              <line x1={10} y1={2} x2={10} y2={6} stroke="hsl(var(--warning) / 0.5)" strokeWidth={0.4} />
              <line x1={10} y1={14} x2={10} y2={18} stroke="hsl(var(--warning) / 0.5)" strokeWidth={0.4} />
              <line x1={2} y1={10} x2={6} y2={10} stroke="hsl(var(--warning) / 0.5)" strokeWidth={0.4} />
              <line x1={14} y1={10} x2={18} y2={10} stroke="hsl(var(--warning) / 0.5)" strokeWidth={0.4} />
            </svg>
          </motion.div>
        )}

        {/* Corner HUD brackets */}
        <div className="absolute top-1 left-1 w-4 h-4 border-l border-t border-primary/30 pointer-events-none" />
        <div className="absolute top-1 right-1 w-4 h-4 border-r border-t border-primary/30 pointer-events-none" />
        <div className="absolute bottom-1 left-1 w-4 h-4 border-l border-b border-primary/30 pointer-events-none" />
        <div className="absolute bottom-1 right-1 w-4 h-4 border-r border-b border-primary/30 pointer-events-none" />
      </div>

      {/* Bottom data strip */}
      <div className="px-4 py-3 border-t border-border/50 bg-card/30">
        {/* Quick stats */}
        <div className="grid grid-cols-4 gap-2 mb-3">
          {[
            { label: "Symétrie", value: result.scores.symmetry, color: "var(--primary)" },
            { label: "Alignement", value: result.scores.alignment, color: "var(--success)" },
            { label: "Stabilité", value: result.scores.stability, color: "var(--glow-secondary)" },
            { label: "Global", value: result.scores.global, color: "var(--warning)" },
          ].map(({ label, value, color }) => (
            <div key={label} className="text-center">
              <div className="text-[8px] font-mono text-muted-foreground uppercase tracking-wider">{label}</div>
              <div className="text-sm font-mono font-bold" style={{ color: `hsl(${color})` }}>
                {Math.round(value)}
              </div>
              <div className="mt-0.5 h-0.5 bg-muted rounded-full overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: `hsl(${color})` }}
                  initial={{ width: 0 }}
                  animate={{ width: `${value}%` }}
                  transition={{ duration: 1, delay: 0.5 }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-3 justify-center">
          <div className="flex items-center gap-1">
            <div className="w-1.5 h-1.5 rounded-full bg-success" style={{ boxShadow: "0 0 4px hsl(var(--success) / 0.5)" }} />
            <span className="text-[8px] font-mono text-muted-foreground">Haute conf.</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-1.5 h-1.5 rounded-full bg-primary" style={{ boxShadow: "0 0 4px hsl(var(--primary) / 0.5)" }} />
            <span className="text-[8px] font-mono text-muted-foreground">Moyenne</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-1.5 h-1.5 rounded-full bg-warning" style={{ boxShadow: "0 0 4px hsl(var(--warning) / 0.5)" }} />
            <span className="text-[8px] font-mono text-muted-foreground">Faible</span>
          </div>
          <div className="flex items-center gap-1">
            <Activity className="w-2.5 h-2.5 text-warning" />
            <span className="text-[8px] font-mono text-muted-foreground">Centre masse</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnnotatedSilhouette;
