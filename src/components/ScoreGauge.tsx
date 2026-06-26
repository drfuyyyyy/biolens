import { motion } from "framer-motion";

interface ScoreGaugeProps {
  label: string;
  value: number;
  maxValue?: number;
  size?: "sm" | "md" | "lg";
  showTrend?: number | null; // delta vs dernière séance
}

const getScoreColor = (value: number) => {
  if (value >= 80) return "score-excellent";
  if (value >= 60) return "score-good";
  if (value >= 35) return "score-moderate";
  return "score-poor";
};

const getScoreStroke = (value: number) => {
  if (value >= 80) return "hsl(var(--success))";
  if (value >= 60) return "hsl(var(--primary))";
  if (value >= 35) return "hsl(var(--warning))";
  return "hsl(var(--destructive))";
};

const getScoreLabel = (value: number) => {
  if (value >= 80) return "Excellent";
  if (value >= 60) return "Bon";
  if (value >= 35) return "Modéré";
  return "Critique";
};

const sizes = {
  sm: { r: 28, stroke: 3.5, trackStroke: 3, text: "text-base", sub: "text-[8px]", label: "text-[8px]", wrapper: "w-[72px] h-[72px]" },
  md: { r: 40, stroke: 4, trackStroke: 3.5, text: "text-xl", sub: "text-[9px]", label: "text-[9px]", wrapper: "w-[104px] h-[104px]" },
  lg: { r: 54, stroke: 5, trackStroke: 4, text: "text-3xl", sub: "text-[10px]", label: "text-[10px]", wrapper: "w-[136px] h-[136px]" },
};

const ScoreGauge = ({ label, value, maxValue = 100, size = "md", showTrend = null }: ScoreGaugeProps) => {
  const s = sizes[size];
  const circumference = 2 * Math.PI * s.r;
  // Arc de 270° (pas un cercle complet — plus médical/pro)
  const arcLength = circumference * 0.75;
  const progress = (value / maxValue) * arcLength;
  const gapStart = circumference * 0.125; // offset pour centrer l'arc en bas
  const viewBox = (s.r + s.stroke + 2) * 2;
  const center = s.r + s.stroke + 2;
  const strokeColor = getScoreStroke(value);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className={`relative ${s.wrapper} flex items-center justify-center`}>
        <svg
          viewBox={`0 0 ${viewBox} ${viewBox}`}
          className="w-full h-full"
          style={{ transform: "rotate(135deg)" }}
        >
          {/* Track (fond de l'arc) */}
          <circle
            cx={center}
            cy={center}
            r={s.r}
            fill="none"
            stroke="hsl(var(--muted))"
            strokeWidth={s.trackStroke}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={-gapStart}
            strokeLinecap="round"
          />

          {/* Arc de progression */}
          <motion.circle
            cx={center}
            cy={center}
            r={s.r}
            fill="none"
            stroke={strokeColor}
            strokeWidth={s.stroke}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={arcLength - progress + circumference - gapStart}
            strokeLinecap="round"
            initial={{ strokeDashoffset: arcLength + circumference - gapStart }}
            animate={{ strokeDashoffset: arcLength - progress + circumference - gapStart }}
            transition={{ duration: 1.4, ease: [0.4, 0, 0.2, 1], delay: 0.1 }}
            style={{
              filter: `drop-shadow(0 0 5px ${strokeColor}80)`,
            }}
          />
        </svg>

        {/* Contenu central */}
        <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ paddingBottom: "12%" }}>
          <motion.span
            className={`font-display font-bold ${s.text} ${getScoreColor(value)} leading-none`}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            {Math.round(value)}
          </motion.span>
          <span className={`${s.sub} font-mono text-muted-foreground leading-none mt-0.5`}>
            /100
          </span>
          {showTrend !== null && showTrend !== 0 && (
            <span className={`${s.label} font-mono mt-1 leading-none ${showTrend > 0 ? "text-success" : "text-destructive"}`}
              style={{ color: showTrend > 0 ? "hsl(var(--success))" : "hsl(var(--destructive))" }}>
              {showTrend > 0 ? "▲" : "▼"} {Math.abs(showTrend)}
            </span>
          )}
        </div>
      </div>

      {/* Label externe */}
      <div className="flex flex-col items-center gap-0.5">
        <span className="data-label text-center leading-tight">{label}</span>
        {size !== "sm" && (
          <span className={`text-[0.58rem] font-mono font-medium leading-none ${getScoreColor(value)}`}>
            {getScoreLabel(value)}
          </span>
        )}
      </div>
    </div>
  );
};

export default ScoreGauge;
