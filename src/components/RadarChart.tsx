import { motion } from "framer-motion";
import { Scores } from "@/types/posture";

interface RadarChartProps {
  scores: Scores;
  previousScores?: Scores | null;
}

const dimensions = [
  { key: "symmetry",     label: "Symétrie",      shortLabel: "SYM" },
  { key: "alignment",    label: "Alignement",     shortLabel: "ALN" },
  { key: "stability",    label: "Stabilité",      shortLabel: "STB" },
  { key: "confidence",   label: "Confiance",      shortLabel: "CNF" },
  { key: "compensation", label: "Compensation",   shortLabel: "CMP", invert: true },
  { key: "global",       label: "Global",         shortLabel: "GLB" },
];

const RadarChart = ({ scores, previousScores }: RadarChartProps) => {
  const cx = 140, cy = 140, maxR = 100;
  const n = dimensions.length;

  const getValue = (dim: typeof dimensions[0], src: Scores) => {
    const raw = src[dim.key as keyof Scores] ?? 0;
    return dim.invert ? 100 - raw : raw;
  };

  const getPoint = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / n - Math.PI / 2;
    const r = (value / 100) * maxR;
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
  };

  const currentValues = dimensions.map((d) => getValue(d, scores));
  const prevValues = previousScores ? dimensions.map((d) => getValue(d, previousScores)) : null;

  const currentPoints = currentValues.map((v, i) => getPoint(i, v));
  const prevPoints = prevValues ? prevValues.map((v, i) => getPoint(i, v)) : null;

  const toPath = (pts: { x: number; y: number }[]) =>
    pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ") + " Z";

  const gridLevels = [25, 50, 75, 100];

  return (
    <div className="card-clinical rounded-xl p-5 flex flex-col gap-3">
      {/* Header */}
      <div className="section-header">
        <h3 className="clinical-heading">Radar Biomécanique</h3>
      </div>

      <div className="flex flex-col items-center">
        <svg viewBox="0 0 280 280" className="w-full max-w-[260px] mx-auto">
          {/* Grille concentrique */}
          {gridLevels.map((level) => {
            const pts = Array.from({ length: n }, (_, i) => {
              const p = getPoint(i, level);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            }).join(" ");
            return (
              <polygon
                key={level}
                points={pts}
                fill="none"
                stroke="hsl(var(--border))"
                strokeWidth={level === 100 ? 0.75 : 0.5}
                opacity={0.6}
              />
            );
          })}

          {/* Labels des niveaux */}
          {[50, 100].map((level) => {
            const p = getPoint(1, level);
            return (
              <text
                key={level}
                x={cx + 3}
                y={cy - (level / 100) * maxR - 2}
                fill="hsl(var(--muted-foreground))"
                style={{ fontSize: "7px", fontFamily: "var(--font-mono)" }}
                opacity={0.5}
              >
                {level}
              </text>
            );
          })}

          {/* Axes */}
          {dimensions.map((_, i) => {
            const p = getPoint(i, 100);
            return (
              <line
                key={i}
                x1={cx}
                y1={cy}
                x2={p.x}
                y2={p.y}
                stroke="hsl(var(--border))"
                strokeWidth={0.5}
                opacity={0.5}
              />
            );
          })}

          {/* Zone précédente (si dispo) */}
          {prevPoints && (
            <motion.path
              d={toPath(prevPoints)}
              fill="hsl(var(--muted-foreground) / 0.06)"
              stroke="hsl(var(--muted-foreground))"
              strokeWidth={1}
              strokeDasharray="3 3"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              transition={{ duration: 0.6 }}
            />
          )}

          {/* Zone actuelle */}
          <motion.path
            d={toPath(currentPoints)}
            fill="hsl(var(--primary) / 0.12)"
            stroke="hsl(var(--primary))"
            strokeWidth={1.5}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, ease: [0.4, 0, 0.2, 1] }}
            style={{
              transformOrigin: `${cx}px ${cy}px`,
              filter: "drop-shadow(0 0 6px hsl(var(--primary) / 0.3))",
            }}
          />

          {/* Points actuels */}
          {currentPoints.map((p, i) => (
            <motion.circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={3}
              fill="hsl(var(--primary))"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.6 + i * 0.06, duration: 0.25 }}
              style={{ filter: "drop-shadow(0 0 3px hsl(var(--primary) / 0.7))" }}
            />
          ))}

          {/* Labels */}
          {dimensions.map((d, i) => {
            const p = getPoint(i, 128);
            const anchor = Math.abs(p.x - cx) < 5 ? "middle" : p.x > cx ? "start" : "end";
            const value = currentValues[i];
            return (
              <g key={i}>
                <text
                  x={p.x}
                  y={p.y - 5}
                  textAnchor={anchor}
                  fill="hsl(var(--muted-foreground))"
                  style={{ fontSize: "8px", fontFamily: "var(--font-mono)", fontWeight: 500, letterSpacing: "0.08em" }}
                >
                  {d.shortLabel}
                </text>
                <text
                  x={p.x}
                  y={p.y + 5}
                  textAnchor={anchor}
                  fill={value >= 75 ? "hsl(var(--success))" : value >= 50 ? "hsl(var(--primary))" : value >= 30 ? "hsl(var(--warning))" : "hsl(var(--destructive))"}
                  style={{ fontSize: "9px", fontFamily: "var(--font-mono)", fontWeight: 600 }}
                >
                  {Math.round(value)}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Légende */}
        {previousScores && (
          <div className="flex items-center gap-4 mt-1">
            <div className="flex items-center gap-1.5">
              <div className="w-5 h-[1.5px] rounded" style={{ background: "hsl(var(--primary))" }} />
              <span className="data-label">Session actuelle</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-5 h-0 border-t border-dashed" style={{ borderColor: "hsl(var(--muted-foreground))" }} />
              <span className="data-label">Précédente</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RadarChart;
