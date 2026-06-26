import { useRef, useState } from "react";
import { Plus, Trash2, Download, FileText, RotateCcw, Pencil } from "lucide-react";
import {
  localInvoices, localPraticienConfig,
  type LocalInvoice, type InvoiceLine,
} from "@/lib/localDb";
import { SignaturePad, type SignaturePadHandle } from "./SignaturePad";

// ── Types patient mini ────────────────────────────────────────────────────────

interface PatientInfo {
  id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
}

// ── Actes prédéfinis ──────────────────────────────────────────────────────────

const ACTES_PREDEFS: InvoiceLine[] = [
  { designation: "SP – Soin podologique (cabinet)", qty: 1, prix: 33 },
  { designation: "SPD – Soin podologique diabétique (cabinet)", qty: 1, prix: 34 },
  { designation: "SP – Soin podologique (domicile)", qty: 1, prix: 37 },
  { designation: "SPD – Soin podologique diabétique (domicile)", qty: 1, prix: 40 },
  { designation: "OP – Orthèse plantaire", qty: 1, prix: 66.5 },
];

const MODES = ["Chèque", "CB", "Espèces", "Virement", "Tiers payant"];

// ── Export PDF ────────────────────────────────────────────────────────────────

function exportInvoicePDF(inv: LocalInvoice, patient: PatientInfo) {
  const config = localPraticienConfig.get();
  const cabinet = config.cabinets.find((c) => c.id === inv.cabinet_id) ?? config.cabinets[0];
  const total = inv.lignes.reduce((s, l) => s + l.qty * l.prix, 0);

  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
<title>Facture ${inv.numero} — ${patient.last_name} ${patient.first_name}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;padding:36px 44px;color:#1e293b;font-size:12px}
.flex{display:flex;justify-content:space-between;align-items:flex-start}
.logo{font-size:10px;font-weight:800;letter-spacing:.12em;color:#6366f1;text-transform:uppercase}
.cabinet{font-size:13px;font-weight:700;color:#1e293b;margin-bottom:3px}
.small{font-size:11px;color:#64748b;line-height:1.6}
h1{font-size:22px;font-weight:700;margin:28px 0 4px}
.ref{font-size:11px;color:#64748b;margin-bottom:24px}
.patient-box{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px 18px;margin-bottom:24px}
.patient-box .name{font-size:15px;font-weight:700;margin-bottom:2px}
.patient-box .info{font-size:11px;color:#64748b}
table{width:100%;border-collapse:collapse;margin-bottom:20px}
thead tr{background:#f1f5f9;border-bottom:2px solid #e2e8f0}
th{padding:8px 12px;text-align:left;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#64748b}
td{padding:9px 12px;border-bottom:1px solid #f1f5f9;font-size:12px}
.right{text-align:right}
.total-row td{font-weight:700;font-size:14px;border-top:2px solid #e2e8f0;border-bottom:none;padding-top:12px}
.mode{font-size:11px;color:#64748b;margin-bottom:28px}
.sig-block{margin-top:32px;display:flex;justify-content:flex-end}
.sig-box{text-align:center}
.sig-box .sig-label{font-size:10px;color:#94a3b8;text-transform:uppercase;letter-spacing:.06em;margin-bottom:8px}
.sig-box img{max-width:200px;max-height:80px;display:block;margin:0 auto 4px}
.sig-box .praticien{font-size:11px;font-weight:700;color:#334155;border-top:1px solid #e2e8f0;padding-top:6px;margin-top:4px}
.footer{margin-top:40px;font-size:9px;color:#cbd5e1;display:flex;justify-content:space-between;border-top:1px solid #f1f5f9;padding-top:10px}
@page{margin:15mm 18mm}
</style></head><body>

<div class="flex">
  <div>
    <div class="cabinet">${config.prenom} ${config.nom}</div>
    <div class="small">
      Pédicure-Podologue<br>
      RPPS ${config.rpps}${config.adeli ? ` · ADELI ${config.adeli}` : ""}<br>
      ${cabinet.adresse}, ${cabinet.cp} ${cabinet.ville}${cabinet.tel ? `<br>${cabinet.tel}` : ""}
    </div>
  </div>
  <div class="logo">BioLens<br><span style="font-weight:400;font-size:9px;letter-spacing:0">Podologie</span></div>
</div>

<h1>Note d'honoraires</h1>
<div class="ref">N° ${inv.numero} · ${new Date(`${inv.date}T12:00:00`).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}</div>

<div class="patient-box">
  <div class="name">${patient.last_name} ${patient.first_name}</div>
  <div class="info">
    ${patient.date_of_birth ? `Né(e) le ${new Date(`${patient.date_of_birth}T12:00:00`).toLocaleDateString("fr-FR")} · ` : ""}
    Consulté(e) à ${cabinet.ville}
  </div>
</div>

<table>
  <thead>
    <tr>
      <th>Désignation</th>
      <th class="right">Qté</th>
      <th class="right">Prix unit.</th>
      <th class="right">Total</th>
    </tr>
  </thead>
  <tbody>
    ${inv.lignes.map((l) => `
    <tr>
      <td>${l.designation}</td>
      <td class="right">${l.qty}</td>
      <td class="right">${l.prix.toFixed(2)} €</td>
      <td class="right">${(l.qty * l.prix).toFixed(2)} €</td>
    </tr>`).join("")}
    <tr class="total-row">
      <td colspan="3">Total honoraires</td>
      <td class="right">${total.toFixed(2)} €</td>
    </tr>
  </tbody>
</table>

${inv.mode_paiement ? `<div class="mode">Mode de règlement : <strong>${inv.mode_paiement}</strong></div>` : ""}

${inv.signature ? `
<div class="sig-block">
  <div class="sig-box">
    <div class="sig-label">Signature du praticien</div>
    <img src="${inv.signature}" alt="Signature">
    <div class="praticien">${config.prenom} ${config.nom}</div>
  </div>
</div>` : ""}

<div class="footer">
  <span>${config.prenom} ${config.nom} · RPPS ${config.rpps}</span>
  <span>${cabinet.adresse}, ${cabinet.cp} ${cabinet.ville}</span>
  <span>Facture ${inv.numero}</span>
</div>

<script>window.addEventListener("load",()=>setTimeout(()=>{window.print();},350))</script>
</body></html>`;

  const win = window.open("", "_blank");
  if (!win) { alert("Activez les pop-ups pour exporter en PDF."); return; }
  win.document.write(html);
  win.document.close();
}

// ── Formulaire nouvelle facture ───────────────────────────────────────────────

function InvoiceForm({
  patient,
  onSave,
  onCancel,
}: {
  patient: PatientInfo;
  onSave: (inv: LocalInvoice) => void;
  onCancel: () => void;
}) {
  const config = localPraticienConfig.get();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [cabinetId, setCabinetId] = useState(config.cabinets[0]?.id ?? "");
  const [lignes, setLignes] = useState<InvoiceLine[]>([{ ...ACTES_PREDEFS[0] }]);
  const [mode, setMode] = useState("Chèque");
  const sigRef = useRef<SignaturePadHandle>(null);

  const total = lignes.reduce((s, l) => s + l.qty * l.prix, 0);

  const addLigne = () => setLignes((p) => [...p, { designation: "", qty: 1, prix: 0 }]);
  const removeLigne = (i: number) => setLignes((p) => p.filter((_, j) => j !== i));
  const updateLigne = (i: number, field: keyof InvoiceLine, val: string | number) =>
    setLignes((p) => p.map((l, j) => j === i ? { ...l, [field]: val } : l));

  const save = () => {
    const sig = sigRef.current?.toDataURL() ?? null;
    const inv = localInvoices.add({
      patient_id: patient.id,
      cabinet_id: cabinetId,
      date,
      lignes,
      mode_paiement: mode,
      signature: sig,
    });
    onSave(inv);
  };

  const inp: React.CSSProperties = {
    borderRadius: 6, border: "1px solid hsl(240 6% 82%)", padding: "6px 10px",
    fontSize: 12, fontFamily: "'Inter',sans-serif", outline: "none", background: "#fff",
  };
  const lbl: React.CSSProperties = { fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "hsl(240 5% 45%)", display: "block", marginBottom: 5 };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

      {/* Patient auto-rempli */}
      <div style={{ padding: "12px 16px", borderRadius: 10, background: "hsl(245 58% 97%)", border: "1px solid hsl(245 58% 88%)" }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: "hsl(245 58% 35%)" }}>
          {patient.last_name} {patient.first_name}
        </div>
        {patient.date_of_birth && (
          <div style={{ fontSize: 11, color: "hsl(245 58% 55%)", marginTop: 2 }}>
            Né(e) le {new Date(`${patient.date_of_birth}T12:00:00`).toLocaleDateString("fr-FR")}
          </div>
        )}
      </div>

      {/* Date + Cabinet */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <div>
          <label style={lbl}>Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...inp, width: "100%" }} />
        </div>
        <div>
          <label style={lbl}>Cabinet</label>
          <select value={cabinetId} onChange={(e) => setCabinetId(e.target.value)} style={{ ...inp, width: "100%" }}>
            {config.cabinets.map((c) => (
              <option key={c.id} value={c.id}>{c.ville}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Lignes d'actes */}
      <div>
        <label style={lbl}>Actes</label>
        <div style={{ marginBottom: 8, display: "flex", gap: 6, flexWrap: "wrap" }}>
          {ACTES_PREDEFS.map((a, i) => (
            <button key={i} onClick={() => setLignes((p) => [...p, { ...a }])}
              style={{ padding: "4px 10px", borderRadius: 6, border: "1px solid hsl(240 6% 84%)", background: "#fff", fontSize: 11, cursor: "pointer", color: "hsl(240 5% 35%)", fontFamily: "'Inter',sans-serif" }}>
              + {a.designation.split("–")[0].trim()}
            </button>
          ))}
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid hsl(240 6% 90%)" }}>
              {["Désignation", "Qté", "Prix unit.", "Total", ""].map((h) => (
                <th key={h} style={{ padding: "6px 8px", textAlign: h === "Total" || h === "Qté" || h === "Prix unit." ? "right" : "left", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "hsl(240 5% 45%)" }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lignes.map((l, i) => (
              <tr key={i} style={{ borderBottom: "1px solid hsl(240 6% 93%)" }}>
                <td style={{ padding: "6px 4px" }}>
                  <input value={l.designation} onChange={(e) => updateLigne(i, "designation", e.target.value)}
                    placeholder="Désignation de l'acte"
                    style={{ ...inp, width: "100%", padding: "5px 8px" }} />
                </td>
                <td style={{ padding: "6px 4px", textAlign: "right" }}>
                  <input type="number" min={1} value={l.qty} onChange={(e) => updateLigne(i, "qty", parseInt(e.target.value) || 1)}
                    style={{ ...inp, width: 50, textAlign: "right" }} />
                </td>
                <td style={{ padding: "6px 4px", textAlign: "right" }}>
                  <input type="number" step="0.01" min={0} value={l.prix} onChange={(e) => updateLigne(i, "prix", parseFloat(e.target.value) || 0)}
                    style={{ ...inp, width: 70, textAlign: "right" }} />
                </td>
                <td style={{ padding: "6px 8px", textAlign: "right", fontWeight: 700, fontSize: 13 }}>
                  {(l.qty * l.prix).toFixed(2)} €
                </td>
                <td style={{ padding: "6px 4px" }}>
                  {lignes.length > 1 && (
                    <button onClick={() => removeLigne(i)}
                      style={{ padding: 4, borderRadius: 5, border: "none", background: "transparent", cursor: "pointer", color: "hsl(240 5% 55%)", display: "flex" }}>
                      <Trash2 size={13} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3} style={{ padding: "10px 8px", fontWeight: 700, textAlign: "right", fontSize: 13 }}>Total</td>
              <td style={{ padding: "10px 8px", fontWeight: 800, fontSize: 16, textAlign: "right", color: "hsl(245 58% 45%)" }}>
                {total.toFixed(2)} €
              </td>
              <td />
            </tr>
          </tfoot>
        </table>

        <button onClick={addLigne}
          style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 5, padding: "6px 12px", borderRadius: 7, border: "1px dashed hsl(240 6% 80%)", background: "transparent", cursor: "pointer", fontSize: 12, color: "hsl(240 5% 45%)", fontFamily: "'Inter',sans-serif" }}>
          <Plus size={13} /> Ajouter une ligne
        </button>
      </div>

      {/* Mode de paiement */}
      <div>
        <label style={lbl}>Mode de règlement</label>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {MODES.map((m) => (
            <button key={m} onClick={() => setMode(m)}
              style={{ padding: "6px 14px", borderRadius: 8, border: `1.5px solid ${mode === m ? "#6366f1" : "hsl(240 6% 84%)"}`, background: mode === m ? "hsl(245 58% 97%)" : "#fff", color: mode === m ? "#6366f1" : "hsl(240 5% 40%)", fontWeight: mode === m ? 700 : 400, fontSize: 12, cursor: "pointer", fontFamily: "'Inter',sans-serif", transition: "all 0.15s" }}>
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Signature */}
      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <label style={{ ...lbl, marginBottom: 0 }}>Signature électronique</label>
          <button onClick={() => sigRef.current?.clear()}
            style={{ display: "flex", alignItems: "center", gap: 4, padding: "4px 10px", borderRadius: 6, border: "1px solid hsl(240 6% 84%)", background: "#fff", fontSize: 11, cursor: "pointer", color: "hsl(240 5% 45%)", fontFamily: "'Inter',sans-serif" }}>
            <RotateCcw size={11} /> Effacer
          </button>
        </div>
        <SignaturePad ref={sigRef} width={500} height={130} />
        <p style={{ fontSize: 10, color: "hsl(240 5% 55%)", marginTop: 5 }}>
          Signez dans le cadre avec la souris ou le doigt (iPad)
        </p>
      </div>

      {/* Boutons */}
      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={save}
          style={{ flex: 1, padding: "11px", borderRadius: 10, border: "none", background: "#6366f1", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}>
          Enregistrer la facture
        </button>
        <button onClick={onCancel}
          style={{ padding: "11px 18px", borderRadius: 10, border: "1px solid hsl(240 6% 84%)", background: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", color: "hsl(240 5% 45%)", fontFamily: "'Inter',sans-serif" }}>
          Annuler
        </button>
      </div>
    </div>
  );
}

// ── Carte facture ─────────────────────────────────────────────────────────────

function InvoiceCard({ inv, patient, onDelete }: {
  inv: LocalInvoice;
  patient: PatientInfo;
  onDelete: () => void;
}) {
  const config = localPraticienConfig.get();
  const cabinet = config.cabinets.find((c) => c.id === inv.cabinet_id);
  const total = inv.lignes.reduce((s, l) => s + l.qty * l.prix, 0);

  return (
    <div style={{ padding: "12px 16px", borderRadius: 10, border: "1px solid hsl(240 6% 88%)", background: "#fff", display: "flex", alignItems: "center", gap: 12 }}>
      <FileText size={16} style={{ color: "#6366f1", flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: "hsl(240 5% 15%)" }}>
            {new Date(`${inv.date}T12:00:00`).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}
          </span>
          <span style={{ fontSize: 10, background: "hsl(245 58% 95%)", color: "hsl(245 58% 45%)", borderRadius: 4, padding: "1px 6px", fontWeight: 600 }}>
            N° {inv.numero}
          </span>
          {cabinet && (
            <span style={{ fontSize: 10, background: "hsl(240 6% 95%)", color: "hsl(240 5% 45%)", borderRadius: 4, padding: "1px 6px" }}>
              {cabinet.ville}
            </span>
          )}
        </div>
        <div style={{ fontSize: 12, color: "hsl(240 5% 50%)", marginTop: 2 }}>
          {inv.lignes.map((l) => l.designation.split("–")[0].trim()).join(" · ")} · <strong style={{ color: "hsl(245 58% 45%)" }}>{total.toFixed(2)} €</strong>
          {inv.mode_paiement && <span style={{ marginLeft: 6, color: "hsl(240 5% 55%)" }}>{inv.mode_paiement}</span>}
          {inv.signature && <span style={{ marginLeft: 6, fontSize: 11, color: "#16a34a" }}>✓ Signé</span>}
        </div>
      </div>
      <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
        <button onClick={() => exportInvoicePDF(inv, patient)} title="Exporter PDF"
          style={{ padding: 6, borderRadius: 6, border: "1px solid hsl(240 6% 86%)", background: "#fff", cursor: "pointer", display: "flex", color: "hsl(240 5% 50%)" }}>
          <Download size={13} />
        </button>
        <button onClick={onDelete}
          style={{ padding: 6, borderRadius: 6, border: "1px solid hsl(240 6% 86%)", background: "#fff", cursor: "pointer", display: "flex", color: "hsl(240 5% 50%)" }}>
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}

// ── Panel principal ───────────────────────────────────────────────────────────

export function PanelFactureGen({ patient }: { patient: PatientInfo }) {
  const [invoices, setInvoices] = useState<LocalInvoice[]>(() => localInvoices.list(patient.id));
  const [mode, setMode] = useState<"list" | "new">("list");

  const handleSave = (inv: LocalInvoice) => {
    setInvoices(localInvoices.list(patient.id));
    setMode("list");
  };

  const handleDelete = (id: string) => {
    localInvoices.delete(id);
    setInvoices(localInvoices.list(patient.id));
  };

  if (mode === "new") {
    return (
      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: "hsl(240 5% 15%)", margin: 0 }}>Nouvelle facture</h2>
        </div>
        <InvoiceForm patient={patient} onSave={handleSave} onCancel={() => setMode("list")} />
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: "hsl(240 5% 15%)", margin: 0 }}>Factures</h2>
        <button onClick={() => setMode("new")}
          style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", borderRadius: 8, border: "none", background: "#6366f1", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}>
          <Plus size={14} /> Nouvelle facture
        </button>
      </div>

      {invoices.length === 0 ? (
        <div style={{ textAlign: "center", padding: "40px 20px", borderRadius: 12, border: "2px dashed hsl(240 6% 88%)" }}>
          <FileText size={28} style={{ color: "hsl(240 5% 65%)", margin: "0 auto 12px" }} />
          <div style={{ fontSize: 14, color: "hsl(240 5% 50%)", marginBottom: 12 }}>Aucune facture générée</div>
          <button onClick={() => setMode("new")}
            style={{ padding: "8px 18px", borderRadius: 8, border: "none", background: "#6366f1", color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}>
            Créer la première facture
          </button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {invoices.map((inv) => (
            <InvoiceCard key={inv.id} inv={inv} patient={patient} onDelete={() => handleDelete(inv.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
