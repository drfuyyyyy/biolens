import { useState, useRef } from "react";
import { Plus, Trash2, ChevronDown, ChevronUp, Camera } from "lucide-react";
import { localDiabete, type LocalBilanDiabete } from "@/lib/localDb";

// ── Constantes cliniques ──────────────────────────────────────────────────────

const WAGNER = [
  { grade: 0, label: "Pas de lésion", color: "#16a34a", bg: "#f0fdf4", border: "#bbf7d0" },
  { grade: 1, label: "Ulcère superficiel", color: "#65a30d", bg: "#f7fee7", border: "#d9f99d" },
  { grade: 2, label: "Ulcère profond", color: "#ca8a04", bg: "#fefce8", border: "#fde68a" },
  { grade: 3, label: "Abcès / ostéite", color: "#ea580c", bg: "#fff7ed", border: "#fed7aa" },
  { grade: 4, label: "Gangrène localisée", color: "#dc2626", bg: "#fef2f2", border: "#fecaca" },
  { grade: 5, label: "Gangrène étendue", color: "#7f1d1d", bg: "#fef2f2", border: "#fca5a5" },
];

const MONO_ZONES = [
  { id: "hallux", label: "Hallux",    rx: 26, ry: 38 },
  { id: "o2",     label: "2e orteil", rx: 43, ry: 30 },
  { id: "o5",     label: "5e orteil", rx: 80, ry: 44 },
  { id: "m1",     label: "Tête M1",   rx: 22, ry: 70 },
  { id: "m3",     label: "Tête M3",   rx: 50, ry: 64 },
  { id: "m5",     label: "Tête M5",   rx: 78, ry: 70 },
  { id: "ai",     label: "Arc int.",  rx: 17, ry: 112 },
  { id: "ae",     label: "Arc ext.",  rx: 78, ry: 106 },
  { id: "thm",    label: "Talon m.",  rx: 32, ry: 158 },
  { id: "thl",    label: "Talon l.",  rx: 68, ry: 158 },
];

const EMPTY_MONO: Record<string, boolean | null> = Object.fromEntries(
  MONO_ZONES.map((z) => [z.id, null])
);

const today = () => new Date().toISOString().slice(0, 10);

// ── Pied SVG interactif ───────────────────────────────────────────────────────

function FootSVG({
  side,
  values,
  onChange,
  readonly,
}: {
  side: "g" | "d";
  values: Record<string, boolean | null>;
  onChange: (id: string, val: boolean | null) => void;
  readonly?: boolean;
}) {
  const mirror = side === "g";

  const zoneColor = (v: boolean | null) => {
    if (v === true) return "#16a34a";
    if (v === false) return "#dc2626";
    return "#94a3b8";
  };

  const cycle = (id: string) => {
    if (readonly) return;
    const cur = values[id];
    // null → true (sensible) → false (insensible) → null
    onChange(id, cur === null ? true : cur === true ? false : null);
  };

  const sensibles = Object.values(values).filter((v) => v === true).length;
  const insensibles = Object.values(values).filter((v) => v === false).length;
  const tested = sensibles + insensibles;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: "hsl(240 5% 40%)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
        {side === "g" ? "Gauche" : "Droit"}
      </div>
      <svg
        viewBox="0 0 100 180"
        width={100}
        height={180}
        style={{ overflow: "visible" }}
      >
        {/* Corps du pied */}
        <g transform={mirror ? "scale(-1,1) translate(-100,0)" : undefined}>
          {/* Talon */}
          <ellipse cx="50" cy="148" rx="32" ry="28" fill="#faf7f4" stroke="#d4c5b0" strokeWidth="1.5" />
          {/* Corps */}
          <rect x="18" y="78" width="64" height="72" fill="#faf7f4" />
          {/* Avant-pied */}
          <ellipse cx="50" cy="78" rx="35" ry="22" fill="#faf7f4" stroke="#d4c5b0" strokeWidth="1.5" />
          {/* Arche médiale creuse */}
          <ellipse cx="2" cy="112" rx="20" ry="28" fill="#fff" />
          {/* Contour global */}
          <path
            d="M 18,78 Q 14,95 14,115 Q 14,140 20,158 Q 30,175 50,176 Q 70,175 80,158 Q 86,140 86,115 Q 86,95 82,78"
            fill="none" stroke="#d4c5b0" strokeWidth="1.5"
          />
          {/* Orteils */}
          {[
            { cx: 26, cy: 48, rx: 11, ry: 15 },
            { cx: 41, cy: 40, rx: 8.5, ry: 13 },
            { cx: 54, cy: 40, rx: 7.5, ry: 12 },
            { cx: 66, cy: 44, rx: 6.5, ry: 11 },
            { cx: 77, cy: 50, rx: 5.5, ry: 10 },
          ].map((t, i) => (
            <ellipse key={i} cx={t.cx} cy={t.cy} rx={t.rx} ry={t.ry}
              fill="#faf7f4" stroke="#d4c5b0" strokeWidth="1.5" />
          ))}
        </g>

        {/* Zones monofilament */}
        {MONO_ZONES.map((z) => {
          const x = mirror ? 100 - z.rx : z.rx;
          const y = z.ry;
          const col = zoneColor(values[z.id]);
          return (
            <g key={z.id} onClick={() => cycle(z.id)} style={{ cursor: readonly ? "default" : "pointer" }}>
              <circle cx={x} cy={y} r={8} fill={col} opacity={0.85} />
              <circle cx={x} cy={y} r={8} fill="none" stroke="#fff" strokeWidth="1.5" />
              {values[z.id] === true && (
                <text x={x} y={y + 4} textAnchor="middle" fontSize={10} fill="#fff" fontWeight="bold">✓</text>
              )}
              {values[z.id] === false && (
                <text x={x} y={y + 4} textAnchor="middle" fontSize={10} fill="#fff" fontWeight="bold">✗</text>
              )}
              {values[z.id] === null && (
                <text x={x} y={y + 4} textAnchor="middle" fontSize={9} fill="#fff">?</text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Score */}
      <div style={{ fontSize: 11, textAlign: "center" }}>
        {tested === 0 ? (
          <span style={{ color: "hsl(240 5% 55%)" }}>Non testé</span>
        ) : (
          <>
            <span style={{ color: "#16a34a", fontWeight: 700 }}>{sensibles} sensibles</span>
            {insensibles > 0 && <span style={{ color: "#dc2626", fontWeight: 700 }}> · {insensibles} insensibles</span>}
            <span style={{ color: "hsl(240 5% 50%)" }}> / {tested} testés</span>
          </>
        )}
      </div>
    </div>
  );
}

// ── Formulaire bilan ──────────────────────────────────────────────────────────

function BilanForm({
  patientId,
  initial,
  onSave,
  onCancel,
}: {
  patientId: string;
  initial?: LocalBilanDiabete;
  onSave: (b: LocalBilanDiabete) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(initial?.date ?? today());
  const [wagnerG, setWagnerG] = useState(initial?.wagner_g ?? -1);
  const [wagnerD, setWagnerD] = useState(initial?.wagner_d ?? -1);
  const [monoG, setMonoG] = useState<Record<string, boolean | null>>(initial?.mono_g ?? { ...EMPTY_MONO });
  const [monoD, setMonoD] = useState<Record<string, boolean | null>>(initial?.mono_d ?? { ...EMPTY_MONO });
  const [ipsG, setIpsG] = useState(initial?.ips_g?.toString() ?? "");
  const [ipsD, setIpsD] = useState(initial?.ips_d?.toString() ?? "");
  const [photos, setPhotos] = useState<string[]>(initial?.photos ?? []);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const fileRef = useRef<HTMLInputElement>(null);

  const addPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhotos((p) => [...p, reader.result as string]);
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const save = () => {
    const data = {
      patient_id: patientId,
      date,
      wagner_g: wagnerG,
      wagner_d: wagnerD,
      mono_g: monoG,
      mono_d: monoD,
      ips_g: ipsG ? parseFloat(ipsG) : null,
      ips_d: ipsD ? parseFloat(ipsD) : null,
      photos,
      notes,
    };
    if (initial) {
      localDiabete.update(initial.id, data);
      onSave({ ...initial, ...data });
    } else {
      onSave(localDiabete.add(data));
    }
  };

  const inp: React.CSSProperties = {
    borderRadius: 6, border: "1px solid hsl(240 6% 82%)", padding: "6px 10px",
    fontSize: 13, fontFamily: "'Inter',sans-serif", outline: "none", background: "#fff",
  };
  const lbl: React.CSSProperties = {
    display: "block", fontSize: 10, fontWeight: 700, textTransform: "uppercase",
    letterSpacing: "0.06em", color: "hsl(240 5% 45%)", marginBottom: 6,
  };
  const section: React.CSSProperties = { marginBottom: 20 };

  return (
    <div>
      {/* Date */}
      <div style={section}>
        <label style={lbl}>Date du bilan</label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...inp, width: 160 }} />
      </div>

      {/* Wagner */}
      <div style={section}>
        <label style={lbl}>Grade de Wagner</label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {(["g", "d"] as const).map((side) => {
            const val = side === "g" ? wagnerG : wagnerD;
            const set = side === "g" ? setWagnerG : setWagnerD;
            return (
              <div key={side}>
                <div style={{ fontSize: 11, fontWeight: 600, color: "hsl(240 5% 50%)", marginBottom: 6, textTransform: "uppercase" }}>
                  {side === "g" ? "Gauche" : "Droit"}
                </div>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  {WAGNER.map((w) => (
                    <button
                      key={w.grade}
                      onClick={() => set(val === w.grade ? -1 : w.grade)}
                      style={{
                        width: 34, height: 34, borderRadius: 8, border: `2px solid ${val === w.grade ? w.color : w.border}`,
                        background: val === w.grade ? w.bg : "#fff",
                        color: w.color, fontWeight: 800, fontSize: 14, cursor: "pointer",
                        transition: "all 0.15s",
                      }}
                    >
                      {w.grade}
                    </button>
                  ))}
                </div>
                {val >= 0 && (
                  <div style={{ marginTop: 4, fontSize: 11, color: WAGNER[val].color, fontWeight: 600 }}>
                    {WAGNER[val].label}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Monofilament */}
      <div style={section}>
        <label style={lbl}>Test monofilament 10g — cliquer chaque zone : ? → ✓ → ✗ → ?</label>
        <div style={{ display: "flex", gap: 24, justifyContent: "center", flexWrap: "wrap" }}>
          <FootSVG side="g" values={monoG} onChange={(id, v) => setMonoG((p) => ({ ...p, [id]: v }))} />
          <FootSVG side="d" values={monoD} onChange={(id, v) => setMonoD((p) => ({ ...p, [id]: v }))} />
        </div>
        <div style={{ marginTop: 8, display: "flex", gap: 16, justifyContent: "center", fontSize: 11, color: "hsl(240 5% 50%)" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#94a3b8", display: "inline-block" }} /> Non testé
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#16a34a", display: "inline-block" }} /> Sensible
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#dc2626", display: "inline-block" }} /> Insensible
          </span>
        </div>
      </div>

      {/* IPS */}
      <div style={section}>
        <label style={lbl}>IPS — Indice de Pression Systolique (optionnel)</label>
        <div style={{ display: "flex", gap: 16 }}>
          <div>
            <div style={{ fontSize: 11, color: "hsl(240 5% 50%)", marginBottom: 4 }}>Gauche</div>
            <input type="number" step="0.01" min="0" max="2" placeholder="ex: 0.95"
              value={ipsG} onChange={(e) => setIpsG(e.target.value)} style={{ ...inp, width: 100 }} />
          </div>
          <div>
            <div style={{ fontSize: 11, color: "hsl(240 5% 50%)", marginBottom: 4 }}>Droit</div>
            <input type="number" step="0.01" min="0" max="2" placeholder="ex: 0.95"
              value={ipsD} onChange={(e) => setIpsD(e.target.value)} style={{ ...inp, width: 100 }} />
          </div>
          <div style={{ fontSize: 11, color: "hsl(240 5% 50%)", alignSelf: "flex-end", paddingBottom: 8, lineHeight: 1.4 }}>
            &gt;0.9 normal · 0.7-0.9 modéré · &lt;0.7 sévère
          </div>
        </div>
      </div>

      {/* Photos plaies */}
      <div style={section}>
        <label style={lbl}>Photos de plaies</label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {photos.map((p, i) => (
            <div key={i} style={{ position: "relative" }}>
              <img src={p} alt="" style={{ width: 80, height: 80, objectFit: "cover", borderRadius: 8, border: "1px solid hsl(240 6% 86%)" }} />
              <button
                onClick={() => setPhotos((prev) => prev.filter((_, j) => j !== i))}
                style={{ position: "absolute", top: -6, right: -6, width: 20, height: 20, borderRadius: "50%", border: "none", background: "#dc2626", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12 }}
              >×</button>
            </div>
          ))}
          <button
            onClick={() => fileRef.current?.click()}
            style={{ width: 80, height: 80, borderRadius: 8, border: "2px dashed hsl(240 6% 82%)", background: "#fafafa", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, color: "hsl(240 5% 55%)" }}
          >
            <Camera size={18} />
            <span style={{ fontSize: 10 }}>Photo</span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={addPhoto} />
        </div>
      </div>

      {/* Notes */}
      <div style={section}>
        <label style={lbl}>Notes cliniques</label>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Observations, traitement local, pansement utilisé..."
          style={{ ...inp, width: "100%", resize: "vertical", boxSizing: "border-box" }}
        />
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: 10 }}>
        <button
          onClick={save}
          style={{ flex: 1, padding: "10px", borderRadius: 10, border: "none", background: "#6366f1", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}
        >
          {initial ? "Mettre à jour" : "Enregistrer le bilan"}
        </button>
        <button
          onClick={onCancel}
          style={{ padding: "10px 18px", borderRadius: 10, border: "1px solid hsl(240 6% 84%)", background: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", color: "hsl(240 5% 45%)", fontFamily: "'Inter',sans-serif" }}
        >
          Annuler
        </button>
      </div>
    </div>
  );
}

// ── Résumé d'un bilan ─────────────────────────────────────────────────────────

function BilanSummaryRow({ bilan, onOpen, onDelete }: { bilan: LocalBilanDiabete; onOpen: () => void; onDelete: () => void }) {
  const sensG = Object.values(bilan.mono_g).filter((v) => v === true).length;
  const insG = Object.values(bilan.mono_g).filter((v) => v === false).length;
  const sensD = Object.values(bilan.mono_d).filter((v) => v === true).length;
  const insD = Object.values(bilan.mono_d).filter((v) => v === false).length;
  const totalIns = insG + insD;
  const wagnerMax = Math.max(bilan.wagner_g, bilan.wagner_d);

  const risk = totalIns >= 4 || wagnerMax >= 2 ? "high" : totalIns >= 1 || wagnerMax === 1 ? "mod" : "low";
  const riskColor = risk === "high" ? "#dc2626" : risk === "mod" ? "#ea580c" : "#16a34a";
  const riskLabel = risk === "high" ? "Risque élevé" : risk === "mod" ? "Risque modéré" : "Risque faible";

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderRadius: 10, border: "1px solid hsl(240 6% 88%)", background: "#fff", cursor: "pointer" }}
      onClick={onOpen}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "hsl(240 5% 15%)" }}>
          {new Date(`${bilan.date}T12:00:00`).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}
        </div>
        <div style={{ fontSize: 11, color: "hsl(240 5% 50%)", marginTop: 2 }}>
          {wagnerMax >= 0 && <span>Wagner G:{bilan.wagner_g >= 0 ? bilan.wagner_g : "—"} D:{bilan.wagner_d >= 0 ? bilan.wagner_d : "—"} · </span>}
          Sensibles G:{sensG}/10 D:{sensD}/10
          {totalIns > 0 && <span style={{ color: "#dc2626", marginLeft: 4 }}>· {totalIns} insensible{totalIns > 1 ? "s" : ""}</span>}
        </div>
      </div>
      <div style={{ fontSize: 10, fontWeight: 700, color: riskColor, background: riskColor + "18", border: `1px solid ${riskColor}44`, borderRadius: 6, padding: "3px 8px", whiteSpace: "nowrap" }}>
        {riskLabel}
      </div>
      <button
        onClick={(e) => { e.stopPropagation(); onDelete(); }}
        style={{ padding: 6, borderRadius: 6, border: "none", background: "transparent", cursor: "pointer", color: "hsl(240 5% 55%)", display: "flex" }}
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}

// ── Panel principal ───────────────────────────────────────────────────────────

export function PanelDiabete({ patientId }: { patientId: string }) {
  const [bilans, setBilans] = useState<LocalBilanDiabete[]>(() => localDiabete.list(patientId));
  const [mode, setMode] = useState<"list" | "new" | "edit">("list");
  const [editing, setEditing] = useState<LocalBilanDiabete | null>(null);

  const handleSave = (b: LocalBilanDiabete) => {
    setBilans(localDiabete.list(patientId));
    setMode("list");
    setEditing(null);
  };

  const handleDelete = (id: string) => {
    localDiabete.delete(id);
    setBilans(localDiabete.list(patientId));
  };

  if (mode === "new" || mode === "edit") {
    return (
      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: "hsl(240 5% 15%)", margin: 0 }}>
            {mode === "new" ? "Nouveau bilan diabétique" : "Modifier le bilan"}
          </h2>
        </div>
        <BilanForm
          patientId={patientId}
          initial={editing ?? undefined}
          onSave={handleSave}
          onCancel={() => { setMode("list"); setEditing(null); }}
        />
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: "hsl(240 5% 15%)", margin: 0 }}>Suivi pied diabétique</h2>
        <button
          onClick={() => setMode("new")}
          style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", borderRadius: 8, border: "none", background: "#6366f1", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}
        >
          <Plus size={14} /> Nouveau bilan
        </button>
      </div>

      {/* Légende */}
      <div style={{ display: "flex", gap: 16, marginBottom: 16, padding: "10px 14px", borderRadius: 10, background: "hsl(240 6% 97%)", border: "1px solid hsl(240 6% 90%)" }}>
        {WAGNER.slice(0, 4).map((w) => (
          <div key={w.grade} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11 }}>
            <span style={{ width: 20, height: 20, borderRadius: 5, background: w.bg, border: `2px solid ${w.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, color: w.color, fontSize: 11 }}>{w.grade}</span>
            <span style={{ color: "hsl(240 5% 45%)" }}>{w.label}</span>
          </div>
        ))}
      </div>

      {bilans.length === 0 ? (
        <div style={{ textAlign: "center", padding: "40px 20px", borderRadius: 12, border: "2px dashed hsl(240 6% 88%)" }}>
          <div style={{ fontSize: 14, color: "hsl(240 5% 50%)", marginBottom: 12 }}>Aucun bilan enregistré</div>
          <button
            onClick={() => setMode("new")}
            style={{ padding: "8px 18px", borderRadius: 8, border: "none", background: "#6366f1", color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}
          >
            Premier bilan
          </button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {bilans.map((b) => (
            <BilanSummaryRow
              key={b.id}
              bilan={b}
              onOpen={() => { setEditing(b); setMode("edit"); }}
              onDelete={() => handleDelete(b.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
