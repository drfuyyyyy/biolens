import { useState } from "react";
import { Plus, Trash2, FileText, Download } from "lucide-react";
import { localCR, type LocalCompteRendu } from "@/lib/localDb";

const today = () => new Date().toISOString().slice(0, 10);

const inp: React.CSSProperties = {
  width: "100%", borderRadius: 8, border: "1px solid hsl(240 6% 82%)",
  padding: "8px 12px", fontSize: 13, fontFamily: "'Inter',sans-serif",
  outline: "none", background: "#fff", resize: "vertical",
  boxSizing: "border-box", color: "hsl(240 5% 15%)",
};
const lbl: React.CSSProperties = {
  display: "block", fontSize: 10, fontWeight: 700, textTransform: "uppercase",
  letterSpacing: "0.06em", color: "hsl(240 5% 45%)", marginBottom: 5,
};

// ── Export PDF ─────────────────────────────────────────────────────────────────

function exportCR(cr: LocalCompteRendu, patientName: string) {
  const section = (title: string, content: string) =>
    content.trim()
      ? `<div class="section">${title}</div><p>${content.replace(/\n/g, "<br>")}</p>`
      : "";

  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
<title>Compte-rendu — ${patientName}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;padding:40px 48px;color:#1e293b;font-size:13px}
header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:28px;padding-bottom:20px;border-bottom:2px solid #e2e8f0}
h1{font-size:20px;font-weight:700;margin-bottom:4px}
.dest{font-size:12px;color:#475569}
.logo{font-size:11px;font-weight:800;letter-spacing:.1em;color:#6366f1;text-transform:uppercase}
.date{font-size:11px;color:#64748b;margin-top:4px}
.section{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#6366f1;border-bottom:1px solid #e2e8f0;padding-bottom:4px;margin:24px 0 10px}
p{line-height:1.7;color:#334155;white-space:pre-wrap}
.footer{margin-top:40px;font-size:10px;color:#cbd5e1;display:flex;justify-content:space-between;border-top:1px solid #f1f5f9;padding-top:10px}
@page{margin:18mm 20mm}
</style></head><body>
<header>
  <div>
    <h1>Compte-rendu podologique</h1>
    <div class="dest">À l'attention de : <strong>${cr.destinataire || "—"}</strong></div>
    <div class="date">Concernant : <strong>${patientName}</strong> · Le ${new Date(`${cr.date}T12:00:00`).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}</div>
  </div>
  <div class="logo">BioLens<br><span style="font-weight:400;font-size:10px;letter-spacing:0">Podologie</span></div>
</header>
${section("Motif de consultation", cr.motif)}
${section("Examen clinique", cr.examen)}
${section("Bilan podologique", cr.bilan)}
${section("Plan de traitement", cr.traitement)}
${section("Recommandations et suivi", cr.recommandations)}
<div class="footer">
  <span>BioLens Podologie</span>
  <span>${patientName}</span>
  <span>${new Date(cr.created_at).toLocaleDateString("fr-FR")}</span>
</div>
<script>window.addEventListener("load",()=>setTimeout(()=>{window.print();},350))</script>
</body></html>`;

  const win = window.open("", "_blank");
  if (!win) { alert("Activez les pop-ups pour exporter en PDF."); return; }
  win.document.write(html);
  win.document.close();
}

// ── Formulaire ────────────────────────────────────────────────────────────────

function CRForm({
  patientId,
  initial,
  onSave,
  onCancel,
}: {
  patientId: string;
  initial?: LocalCompteRendu;
  onSave: (cr: LocalCompteRendu) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(initial?.date ?? today());
  const [destinataire, setDestinataire] = useState(initial?.destinataire ?? "");
  const [motif, setMotif] = useState(initial?.motif ?? "");
  const [examen, setExamen] = useState(initial?.examen ?? "");
  const [bilan, setBilan] = useState(initial?.bilan ?? "");
  const [traitement, setTraitement] = useState(initial?.traitement ?? "");
  const [recommandations, setReco] = useState(initial?.recommandations ?? "");

  const save = () => {
    const data = { patient_id: patientId, date, destinataire, motif, examen, bilan, traitement, recommandations };
    if (initial) {
      localCR.update(initial.id, data);
      onSave({ ...initial, ...data });
    } else {
      onSave(localCR.add(data));
    }
  };

  const fields: { key: keyof typeof data; label: string; rows: number; placeholder: string }[] = [
    { key: "motif", label: "Motif de consultation", rows: 2, placeholder: "Raison de la consultation, demande initiale..." },
    { key: "examen", label: "Examen clinique", rows: 4, placeholder: "Inspection cutanée, vasculaire, neurologique, ostéo-articulaire..." },
    { key: "bilan", label: "Bilan podologique", rows: 4, placeholder: "Type de pied, déformations, zones d'appui, empreinte, résultats..." },
    { key: "traitement", label: "Plan de traitement", rows: 3, placeholder: "Soins réalisés, orthèses prescrites, actes effectués..." },
    { key: "recommandations", label: "Recommandations et suivi", rows: 3, placeholder: "Conseils hygiéno-diététiques, rythme de suivi conseillé, orientation..." },
  ];

  const stateMap: Record<string, [string, (v: string) => void]> = {
    motif: [motif, setMotif],
    examen: [examen, setExamen],
    bilan: [bilan, setBilan],
    traitement: [traitement, setTraitement],
    recommandations: [recommandations, setReco],
  };

  const data = { patient_id: patientId, date, destinataire, motif, examen, bilan, traitement, recommandations };

  return (
    <div>
      {/* En-tête */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
        <div>
          <label style={lbl}>Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...inp, resize: "none" }} />
        </div>
        <div>
          <label style={lbl}>Destinataire</label>
          <input
            type="text"
            value={destinataire}
            onChange={(e) => setDestinataire(e.target.value)}
            placeholder="Dr. Martin, médecin traitant"
            style={{ ...inp, resize: "none" }}
          />
        </div>
      </div>

      {/* Sections cliniques */}
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {fields.map((f) => {
          const [val, set] = stateMap[f.key];
          return (
            <div key={f.key}>
              <label style={lbl}>{f.label}</label>
              <textarea
                rows={f.rows}
                value={val}
                onChange={(e) => set(e.target.value)}
                placeholder={f.placeholder}
                style={inp}
              />
            </div>
          );
        })}
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
        <button
          onClick={save}
          style={{ flex: 1, padding: "10px", borderRadius: 10, border: "none", background: "#6366f1", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}
        >
          {initial ? "Mettre à jour" : "Enregistrer le CR"}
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

// ── Carte résumé ──────────────────────────────────────────────────────────────

function CRCard({ cr, patientName, onEdit, onDelete }: {
  cr: LocalCompteRendu;
  patientName: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const hasContent = [cr.motif, cr.examen, cr.bilan, cr.traitement, cr.recommandations].some((s) => s.trim());
  const preview = (cr.motif || cr.examen || cr.bilan || cr.traitement || cr.recommandations).slice(0, 120);

  return (
    <div
      onClick={onEdit}
      style={{ padding: "12px 14px", borderRadius: 10, border: "1px solid hsl(240 6% 88%)", background: "#fff", cursor: "pointer", transition: "border-color 0.15s" }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <FileText size={16} style={{ color: "#6366f1", flexShrink: 0, marginTop: 2 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: "hsl(240 5% 15%)" }}>
              {new Date(`${cr.date}T12:00:00`).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}
            </span>
            {cr.destinataire && (
              <span style={{ fontSize: 11, color: "hsl(240 5% 50%)", background: "hsl(240 6% 95%)", borderRadius: 4, padding: "1px 6px" }}>
                → {cr.destinataire}
              </span>
            )}
          </div>
          {preview && (
            <div style={{ fontSize: 12, color: "hsl(240 5% 50%)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {preview}…
            </div>
          )}
        </div>
        <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
          <button
            onClick={(e) => { e.stopPropagation(); exportCR(cr, patientName); }}
            title="Exporter en PDF"
            style={{ padding: "5px", borderRadius: 6, border: "1px solid hsl(240 6% 86%)", background: "#fff", cursor: "pointer", display: "flex", color: "hsl(240 5% 50%)" }}
          >
            <Download size={13} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            style={{ padding: "5px", borderRadius: 6, border: "1px solid hsl(240 6% 86%)", background: "#fff", cursor: "pointer", display: "flex", color: "hsl(240 5% 50%)" }}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Panel principal ───────────────────────────────────────────────────────────

export function PanelCompteRendu({ patientId, patientName }: { patientId: string; patientName: string }) {
  const [crs, setCrs] = useState<LocalCompteRendu[]>(() => localCR.list(patientId));
  const [mode, setMode] = useState<"list" | "new" | "edit">("list");
  const [editing, setEditing] = useState<LocalCompteRendu | null>(null);

  const handleSave = () => {
    setCrs(localCR.list(patientId));
    setMode("list");
    setEditing(null);
  };

  const handleDelete = (id: string) => {
    localCR.delete(id);
    setCrs(localCR.list(patientId));
  };

  if (mode === "new" || mode === "edit") {
    return (
      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: "hsl(240 5% 15%)", margin: 0 }}>
            {mode === "new" ? "Nouveau compte-rendu" : "Modifier le compte-rendu"}
          </h2>
        </div>
        <CRForm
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
        <h2 style={{ fontSize: 16, fontWeight: 700, color: "hsl(240 5% 15%)", margin: 0 }}>Comptes-rendus</h2>
        <button
          onClick={() => setMode("new")}
          style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", borderRadius: 8, border: "none", background: "#6366f1", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}
        >
          <Plus size={14} /> Nouveau CR
        </button>
      </div>

      {crs.length === 0 ? (
        <div style={{ textAlign: "center", padding: "40px 20px", borderRadius: 12, border: "2px dashed hsl(240 6% 88%)" }}>
          <FileText size={28} style={{ color: "hsl(240 5% 65%)", margin: "0 auto 12px" }} />
          <div style={{ fontSize: 14, color: "hsl(240 5% 50%)", marginBottom: 12 }}>
            Aucun compte-rendu pour ce patient
          </div>
          <button
            onClick={() => setMode("new")}
            style={{ padding: "8px 18px", borderRadius: 8, border: "none", background: "#6366f1", color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}
          >
            Rédiger le premier CR
          </button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {crs.map((cr) => (
            <CRCard
              key={cr.id}
              cr={cr}
              patientName={patientName}
              onEdit={() => { setEditing(cr); setMode("edit"); }}
              onDelete={() => handleDelete(cr.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
