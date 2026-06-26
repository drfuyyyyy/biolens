import type { PainZone, PiedSide } from "@/lib/localDb";

// ── Cartographie des douleurs sur les pieds ───────────────────────────────────
// Vraie maquette de pied (orteils + plante), zones cliquables.
// Clic = cycle d'intensité (0→1→2→3→0). Édition (onChange) ou lecture seule.

// Silhouette d'un pied DROIT vu de dessus (orteils en haut, talon en bas).
// viewBox 0 0 200 460. Le pied gauche est obtenu par symétrie horizontale.
const FOOT_BODY =
  "M 70,92 C 54,150 50,200 60,250 C 58,312 62,362 80,394 C 88,410 112,410 120,394 C 138,362 142,312 140,250 C 150,200 146,150 130,92 C 110,76 90,76 70,92 Z";

// 5 orteils (gros orteil côté médial = gauche de l'image pour le pied droit).
const TOES = [
  { cx: 66,  cy: 50, rx: 14, ry: 22 }, // gros orteil
  { cx: 92,  cy: 38, rx: 10, ry: 17 },
  { cx: 112, cy: 38, rx: 9,  ry: 16 },
  { cx: 130, cy: 44, rx: 8,  ry: 14 },
  { cx: 146, cy: 56, rx: 7,  ry: 12 },
];

// Zones cliquables. `medial:true` → positionnée côté médial (suit le côté du pied).
const PAIN_ZONES: { id: string; cx: number; cy: number; rx: number; ry: number; label: string; medial?: boolean }[] = [
  { id: "orteils", cx: 102, cy: 48,  rx: 64, ry: 30, label: "Orteils" },
  { id: "avant",   cx: 100, cy: 120, rx: 56, ry: 42, label: "Avant-pied" },
  { id: "medio",   cx: 104, cy: 200, rx: 50, ry: 34, label: "Médio-pied" },
  { id: "voute",   cx: 74,  cy: 250, rx: 30, ry: 40, label: "Voûte", medial: true },
  { id: "arriere", cx: 100, cy: 310, rx: 52, ry: 34, label: "Arrière-pied" },
  { id: "talon",   cx: 100, cy: 388, rx: 48, ry: 34, label: "Talon" },
];

export const INTENSITIES = [
  { level: 1, label: "Légère",  color: "#facc15" },
  { level: 2, label: "Modérée", color: "#f97316" },
  { level: 3, label: "Forte",   color: "#dc2626" },
] as const;

export const zoneLabel = (id: string) => PAIN_ZONES.find((z) => z.id === id)?.label ?? id;
export const intensityOf = (lvl: number) => INTENSITIES.find((i) => i.level === lvl);

function Foot({
  side, zones, readOnly, onToggle,
}: {
  side: PiedSide;
  zones: PainZone[];
  readOnly: boolean;
  onToggle: (zoneId: string) => void;
}) {
  const mirror = side === "gauche";
  const intensityFor = (id: string) =>
    zones.find((z) => z.side === side && z.zone === id)?.intensity ?? 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <span style={{ fontSize: 12, fontWeight: 700, color: "hsl(240 5% 40%)", letterSpacing: "0.04em" }}>
        Pied {side === "gauche" ? "gauche" : "droit"}
      </span>
      <svg viewBox="0 0 200 460" style={{ width: 150, height: 345 }}>
        {/* Silhouette du pied (miroir pour le pied gauche, sans texte) */}
        <g transform={mirror ? "translate(200,0) scale(-1,1)" : undefined}>
          <path d={FOOT_BODY} fill="hsl(28 50% 94%)" stroke="hsl(28 35% 70%)" strokeWidth={2} strokeLinejoin="round" />
          {TOES.map((t, i) => (
            <ellipse key={i} cx={t.cx} cy={t.cy} rx={t.rx} ry={t.ry}
              fill="hsl(28 50% 94%)" stroke="hsl(28 35% 70%)" strokeWidth={2} />
          ))}
        </g>

        {/* Zones cliquables (texte non miroité) */}
        {PAIN_ZONES.map((g) => {
          const cx = g.medial && mirror ? 200 - g.cx : g.cx;
          const lvl = intensityFor(g.id);
          const info = intensityOf(lvl);
          const color = info?.color ?? "hsl(240 6% 55%)";
          return (
            <g key={g.id} onClick={readOnly ? undefined : () => onToggle(g.id)} style={{ cursor: readOnly ? "default" : "pointer" }}>
              <ellipse
                cx={cx} cy={g.cy} rx={g.rx} ry={g.ry}
                fill={lvl ? color : "transparent"}
                opacity={lvl ? 0.45 : 1}
                stroke={lvl ? color : "hsl(28 30% 62%)"}
                strokeWidth={lvl ? 2.5 : 1}
                strokeDasharray={lvl ? "" : "3,3"}
              />
              <text x={cx} y={g.cy} textAnchor="middle" dominantBaseline="middle"
                fontSize={11} fontWeight={lvl ? 800 : 600}
                fill={lvl ? "#7f1d1d" : "hsl(240 5% 45%)"}
                style={{ pointerEvents: "none" }}>
                {g.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function FootPainMap({
  value, onChange, readOnly = false,
}: {
  value: PainZone[];
  onChange?: (zones: PainZone[]) => void;
  readOnly?: boolean;
}) {
  const toggle = (side: PiedSide, zoneId: string) => {
    if (!onChange) return;
    const existing = value.find((z) => z.side === side && z.zone === zoneId);
    const nextLevel = ((existing?.intensity ?? 0) + 1) % 4; // 0→1→2→3→0
    const without = value.filter((z) => !(z.side === side && z.zone === zoneId));
    onChange(nextLevel === 0 ? without : [...without, { side, zone: zoneId, intensity: nextLevel }]);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "center", gap: 20 }}>
        <Foot side="gauche" zones={value} readOnly={readOnly} onToggle={(z) => toggle("gauche", z)} />
        <Foot side="droit" zones={value} readOnly={readOnly} onToggle={(z) => toggle("droit", z)} />
      </div>
      {!readOnly && (
        <div style={{ display: "flex", justifyContent: "center", gap: 16, flexWrap: "wrap" }}>
          {INTENSITIES.map((i) => (
            <span key={i.level} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "hsl(240 5% 45%)" }}>
              <span style={{ width: 14, height: 14, borderRadius: 4, background: i.color, opacity: 0.6, border: `1.5px solid ${i.color}` }} />
              {i.label}
            </span>
          ))}
          <span style={{ fontSize: 11.5, color: "hsl(240 5% 60%)" }}>Clic répété sur une zone pour changer l'intensité</span>
        </div>
      )}
    </div>
  );
}

export default FootPainMap;
