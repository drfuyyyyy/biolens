import { motion } from "framer-motion";
import { Compensation } from "@/types/posture";

interface CompensationMapProps {
  compensations: Compensation[];
}

const segments = [
  { key: "tête", label: "Tête", y: 8 },
  { key: "épaules", label: "Épaules", y: 22 },
  { key: "tronc", label: "Tronc", y: 38 },
  { key: "bassin", label: "Bassin", y: 52 },
  { key: "genoux", label: "Genoux", y: 68 },
  { key: "chevilles", label: "Chevilles", y: 80 },
  { key: "pieds", label: "Pieds", y: 92 },
];

const CompensationMap = ({ compensations }: CompensationMapProps) => {
  const getSegmentInvolvement = (segKey: string) => {
    return compensations.filter((c) =>
      c.segments.some((s) => s.toLowerCase().includes(segKey.toLowerCase()))
    );
  };

  const getColor = (prob: number) => {
    if (prob >= 0.7) return "hsl(var(--destructive))";
    if (prob >= 0.4) return "hsl(var(--warning))";
    return "hsl(var(--primary))";
  };

  return (
    <div className="glass-panel glow-border rounded-lg p-4">
      <h3 className="data-label mb-3 text-center">Carte des Compensations</h3>
      <svg viewBox="0 0 200 100" className="w-full">
        {/* Body axis */}
        <line x1={100} y1={5} x2={100} y2={95} stroke="hsl(var(--border))" strokeWidth={0.5} strokeDasharray="2 2" />

        {/* Segments */}
        {segments.map((seg, i) => {
          const involvements = getSegmentInvolvement(seg.key);
          const maxProb = involvements.length > 0 ? Math.max(...involvements.map((c) => c.probability)) : 0;
          const isInvolved = involvements.length > 0;

          return (
            <motion.g
              key={seg.key}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.1 }}
            >
              {/* Node */}
              <circle
                cx={100}
                cy={seg.y}
                r={isInvolved ? 4 : 2.5}
                fill={isInvolved ? getColor(maxProb) : "hsl(var(--muted))"}
                style={isInvolved ? { filter: `drop-shadow(0 0 4px ${getColor(maxProb)})` } : undefined}
              />

              {/* Label */}
              <text
                x={isInvolved ? 60 : 70}
                y={seg.y + 1}
                textAnchor="end"
                className="fill-muted-foreground"
                style={{ fontSize: "5px", fontFamily: "var(--font-mono)" }}
              >
                {seg.label}
              </text>

              {/* Probability bar */}
              {isInvolved && (
                <>
                  <rect x={108} y={seg.y - 2} width={50} height={4} rx={1} fill="hsl(var(--muted))" />
                  <motion.rect
                    x={108}
                    y={seg.y - 2}
                    height={4}
                    rx={1}
                    fill={getColor(maxProb)}
                    initial={{ width: 0 }}
                    animate={{ width: maxProb * 50 }}
                    transition={{ duration: 0.8, delay: i * 0.1 }}
                    style={{ filter: `drop-shadow(0 0 3px ${getColor(maxProb)})` }}
                  />
                  <text
                    x={162}
                    y={seg.y + 1.5}
                    className="fill-foreground"
                    style={{ fontSize: "4px", fontFamily: "var(--font-mono)" }}
                  >
                    {Math.round(maxProb * 100)}%
                  </text>
                </>
              )}
            </motion.g>
          );
        })}

        {/* Compensation chains */}
        {compensations.map((comp, i) => {
          const arrow = comp.chain === "ascending" ? "↑" : "↓";
          return (
            <text
              key={i}
              x={190}
              y={10 + i * 8}
              className="fill-muted-foreground"
              style={{ fontSize: "4px", fontFamily: "var(--font-mono)" }}
            >
              {arrow} {comp.chain === "ascending" ? "Asc." : "Desc."}
            </text>
          );
        })}
      </svg>
    </div>
  );
};

export default CompensationMap;
