import { useState } from "react";
import { Plus, Trash2, Stethoscope, Calendar } from "lucide-react";
import {
  localSoinsCliniques, type LocalSoinClinique, type PainZone,
} from "@/lib/localDb";
import { FootPainMap, zoneLabel, intensityOf } from "./FootPainMap";

interface PatientInfo { id: string; first_name: string; last_name: string; }

const ACTES_PREDEFS = [
  "Soin de pédicurie",
  "Coupe d'ongles",
  "Soin de cor / durillon",
  "Ongle incarné",
  "Hyperkératose / hyperappui",
  "Verrue plantaire",
  "Mycose / onychomycose",
  "Conseil de chaussage",
  "Pose / contrôle orthèse",
  "Pansement / soin de plaie",
];

const todayIso = () => new Date().toISOString().slice(0, 10);
const formatDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });

function painSummary(douleurs: PainZone[]): string {
  if (!douleurs.length) return "Aucune douleur signalée";
  return douleurs
    .slice()
    .sort((a, b) => b.intensity - a.intensity)
    .map((d) => `${d.side === "gauche" ? "G" : "D"} · ${zoneLabel(d.zone)} (${intensityOf(d.intensity)?.label ?? ""})`)
    .join(" · ");
}

// ── Formulaire ────────────────────────────────────────────────────────────────

function NewRecordForm({ patientId, onSaved, onCancel }: { patientId: string; onSaved: () => void; onCancel: () => void }) {
  const [date, setDate] = useState(todayIso());
  const [actes, setActes] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [douleurs, setDouleurs] = useState<PainZone[]>([]);

  const toggleActe = (a: string) =>
    setActes((p) => p.includes(a) ? p.filter((x) => x !== a) : [...p, a]);

  const save = () => {
    localSoinsCliniques.add({ patient_id: patientId, date, actes, description: description.trim(), douleurs });
    onSaved();
  };

  const labelStyle: React.CSSProperties = { display: "block", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "hsl(240 5% 50%)", marginBottom: 7 };
  const card: React.CSSProperties = { background: "#fff", borderRadius: 14, border: "1.5px solid hsl(240 6% 90%)", padding: 16 };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={card}>
        <span style={labelStyle}>Date du soin</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
          style={{ padding: "8px 11px", borderRadius: 9, border: "1.5px solid hsl(240 6% 86%)", fontSize: 14, outline: "none", fontFamily: "'Inter',sans-serif" }} />
      </div>

      <div style={card}>
        <span style={labelStyle}>Soins réalisés</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
          {ACTES_PREDEFS.map((a) => {
            const on = actes.includes(a);
            return (
              <button key={a} type="button" onClick={() => toggleActe(a)}
                style={{ padding: "7px 12px", borderRadius: 999, cursor: "pointer", fontSize: 12.5, fontWeight: 600,
                  border: on ? "1.5px solid hsl(173 58% 39%)" : "1.5px solid hsl(240 6% 86%)",
                  background: on ? "hsl(173 58% 39% / 0.1)" : "#fafafa",
                  color: on ? "hsl(173 58% 30%)" : "hsl(240 5% 45%)" }}>
                {a}
              </button>
            );
          })}
        </div>
      </div>

      <div style={card}>
        <span style={labelStyle}>Description du soin / observations</span>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3}
          placeholder="Ex : ponçage hyperkératose talon D, soin cor inter-orteil, conseil hydratation…"
          style={{ width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 9, border: "1.5px solid hsl(240 6% 86%)", fontSize: 14, outline: "none", fontFamily: "'Inter',sans-serif", resize: "vertical" }} />
      </div>

      <div style={card}>
        <span style={labelStyle}>Localisation des douleurs</span>
        <FootPainMap value={douleurs} onChange={setDouleurs} />
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={save}
          style={{ flex: 1, padding: "12px", borderRadius: 11, border: "none", background: "hsl(173 58% 39%)", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
          Enregistrer le soin
        </button>
        <button onClick={onCancel}
          style={{ padding: "12px 18px", borderRadius: 11, border: "1.5px solid hsl(240 6% 84%)", background: "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer", color: "hsl(240 5% 45%)" }}>
          Annuler
        </button>
      </div>
    </div>
  );
}

// ── Carte d'un soin enregistré ────────────────────────────────────────────────

function RecordCard({ rec, onDelete }: { rec: LocalSoinClinique; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ background: "#fff", borderRadius: 14, border: "1.5px solid hsl(240 6% 90%)", overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", background: "hsl(173 58% 39% / 0.05)", borderBottom: "1px solid hsl(240 6% 93%)" }}>
        <Calendar size={15} color="hsl(173 58% 35%)" />
        <span style={{ fontWeight: 700, fontSize: 14, color: "hsl(240 5% 16%)" }}>{formatDate(rec.date)}</span>
        <div style={{ flex: 1 }} />
        <button onClick={() => setOpen((v) => !v)}
          style={{ fontSize: 12, color: "hsl(173 58% 35%)", background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}>
          {open ? "Masquer les pieds" : "Voir les pieds"}
        </button>
        <button onClick={onDelete} title="Supprimer"
          style={{ display: "flex", padding: 5, borderRadius: 7, border: "1px solid hsl(0 70% 88%)", background: "#fff", cursor: "pointer", color: "hsl(0 70% 50%)" }}>
          <Trash2 size={14} />
        </button>
      </div>
      <div style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
        {rec.actes.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {rec.actes.map((a) => (
              <span key={a} style={{ fontSize: 12, fontWeight: 600, padding: "3px 9px", borderRadius: 999, background: "hsl(173 58% 39% / 0.1)", color: "hsl(173 58% 30%)" }}>{a}</span>
            ))}
          </div>
        )}
        {rec.description && <div style={{ fontSize: 13.5, color: "hsl(240 5% 25%)", lineHeight: 1.5 }}>{rec.description}</div>}
        <div style={{ fontSize: 12.5, color: rec.douleurs.length ? "hsl(0 70% 45%)" : "hsl(240 5% 55%)" }}>
          <strong>Douleurs :</strong> {painSummary(rec.douleurs)}
        </div>
        {open && (
          <div style={{ marginTop: 4 }}>
            <FootPainMap value={rec.douleurs} readOnly />
          </div>
        )}
      </div>
    </div>
  );
}

// ── Panneau principal ─────────────────────────────────────────────────────────

export function PanelSoinClinique({ patient }: { patient: PatientInfo }) {
  const [records, setRecords] = useState<LocalSoinClinique[]>(() => localSoinsCliniques.list(patient.id));
  const [adding, setAdding] = useState(false);

  const refresh = () => setRecords(localSoinsCliniques.list(patient.id));
  const handleSaved = () => { refresh(); setAdding(false); };
  const handleDelete = (id: string) => { localSoinsCliniques.delete(id); refresh(); };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: "hsl(240 5% 15%)", margin: 0 }}>Soins & douleurs</h2>
          <p style={{ fontSize: 13, color: "hsl(240 5% 55%)", margin: "2px 0 0" }}>
            Soin réalisé et zones de douleur de {patient.first_name} {patient.last_name}.
          </p>
        </div>
        {!adding && (
          <button onClick={() => setAdding(true)}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "9px 15px", borderRadius: 10, border: "none", background: "hsl(173 58% 39%)", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
            <Plus size={15} /> Nouveau soin
          </button>
        )}
      </div>

      {adding && <NewRecordForm patientId={patient.id} onSaved={handleSaved} onCancel={() => setAdding(false)} />}

      {!adding && (
        records.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px 20px", borderRadius: 14, border: "2px dashed hsl(240 6% 88%)" }}>
            <Stethoscope size={28} style={{ color: "hsl(240 5% 65%)", margin: "0 auto 12px" }} />
            <div style={{ fontSize: 14, color: "hsl(240 5% 50%)", marginBottom: 14 }}>Aucun soin clinique enregistré</div>
            <button onClick={() => setAdding(true)}
              style={{ padding: "9px 18px", borderRadius: 9, border: "none", background: "hsl(173 58% 39%)", color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
              Enregistrer le premier soin
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {records.map((rec) => (
              <RecordCard key={rec.id} rec={rec} onDelete={() => handleDelete(rec.id)} />
            ))}
          </div>
        )
      )}
    </div>
  );
}

export default PanelSoinClinique;
