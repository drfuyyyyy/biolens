import { useState, useMemo } from "react";
import { jsPDF } from "jspdf";
import { FileText, Printer, RotateCcw } from "lucide-react";

// ── Générateur « Facture rapide » réutilisable ────────────────────────────────
// Reproduit le modèle podologue (M. Chestel PALIX), tampon inclus.
// Utilisable en page autonome (FacturesRapides) ou embarqué dans un dossier
// patient (props `initial` pour pré-remplir, `embedded` pour retirer l'habillage).

export type LieuKey = "courchelettes" | "libercourt";

export interface FactureRapideInitial {
  civilite?: string;
  prenom?: string;
  nom?: string;
  adresse1?: string;
  adresse2?: string;
  lieu?: LieuKey;
}

interface Cabinet {
  nom: string;
  titre: string;
  rue: string;
  ville: string;
  numero: string;
  tel: string;
  mobile: string;
  courriel: string;
}

const CABINETS_KEY = "biolens_factures_rapides_cabinets";
const COUNTER_KEY = "biolens_factures_rapides_counter";

const DEFAULT_CABINETS: Record<LieuKey, Cabinet> = {
  courchelettes: {
    nom: "M. Chestel PALIX",
    titre: "Pédicure Podologue",
    rue: "48, rue Paul PAIX",
    ville: "59552 COURCHELETTES",
    numero: "59 8 00857 1",
    tel: "03 27 87 87 69",
    mobile: "06 25 04 41 65",
    courriel: "palix.podo@gmail.com",
  },
  libercourt: {
    nom: "M. Chestel PALIX",
    titre: "Pédicure Podologue",
    rue: "48, rue Paul PAIX",
    ville: "62820 LIBERCOURT",
    numero: "59 8 00857 1",
    tel: "03 27 87 87 69",
    mobile: "06 25 04 41 65",
    courriel: "palix.podo@gmail.com",
  },
};

function loadCabinets(): Record<LieuKey, Cabinet> {
  try {
    const s = localStorage.getItem(CABINETS_KEY);
    if (s) {
      const parsed = JSON.parse(s);
      return {
        courchelettes: { ...DEFAULT_CABINETS.courchelettes, ...parsed.courchelettes },
        libercourt: { ...DEFAULT_CABINETS.libercourt, ...parsed.libercourt },
      };
    }
  } catch { /* ignore */ }
  return JSON.parse(JSON.stringify(DEFAULT_CABINETS));
}

function saveCabinets(c: Record<LieuKey, Cabinet>) {
  localStorage.setItem(CABINETS_KEY, JSON.stringify(c));
}

function nextNumero(): string {
  const n = parseInt(localStorage.getItem(COUNTER_KEY) || "0", 10) + 1;
  return `MCM${String(n).padStart(2, "0")}`;
}
function bumpCounter() {
  const n = parseInt(localStorage.getItem(COUNTER_KEY) || "0", 10) + 1;
  localStorage.setItem(COUNTER_KEY, String(n));
}

const MODES = [
  { key: "espece", label: "Espèces", phrase: "espèce" },
  { key: "cheque", label: "Chèque", phrase: "chèque" },
  { key: "cb",     label: "CB",     phrase: "carte bancaire" },
] as const;
type ModeKey = typeof MODES[number]["key"];

const todayFr = () => {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};

export function FactureRapideForm({ initial, embedded = false }: { initial?: FactureRapideInitial; embedded?: boolean }) {
  const [cabinets, setCabinets] = useState<Record<LieuKey, Cabinet>>(loadCabinets);
  const [lieu, setLieu] = useState<LieuKey>(initial?.lieu ?? "courchelettes");
  const [editCabinet, setEditCabinet] = useState(false);

  const [numero, setNumero] = useState(nextNumero);
  const [date, setDate] = useState(todayFr);
  const [civilite, setCivilite] = useState(initial?.civilite ?? "Mme");
  const [prenom, setPrenom] = useState(initial?.prenom ?? "");
  const [nom, setNom] = useState(initial?.nom ?? "");
  const [adresse1, setAdresse1] = useState(initial?.adresse1 ?? "");
  const [adresse2, setAdresse2] = useState(initial?.adresse2 ?? "");
  const [designation, setDesignation] = useState("Soin de Pédicurie");
  const [tarification, setTarification] = useState("2xAMP2");
  const [qty, setQty] = useState("1");
  const [pu, setPu] = useState("34");
  const [mode, setMode] = useState<ModeKey>("espece");
  const [tampon, setTampon] = useState(true);

  const cab = cabinets[lieu];
  const tamponLines = useMemo(
    () => [cab.nom, cab.titre.toUpperCase(), cab.rue, cab.ville, cab.numero].filter(Boolean),
    [cab],
  );
  const montant = useMemo(() => {
    const q = parseFloat(qty.replace(",", ".")) || 0;
    const p = parseFloat(pu.replace(",", ".")) || 0;
    return q * p;
  }, [qty, pu]);
  const modePhrase = MODES.find((m) => m.key === mode)!.phrase;
  const clientNom = `${civilite} ${prenom} ${nom}`.replace(/\s+/g, " ").trim().toUpperCase();
  const euros = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(2)} €`;

  const updateCab = (field: keyof Cabinet, value: string) => {
    const next = { ...cabinets, [lieu]: { ...cab, [field]: value } };
    setCabinets(next);
    saveCabinets(next);
  };

  const resetForm = () => {
    setNumero(nextNumero());
    setDate(todayFr());
    setCivilite(initial?.civilite ?? "Mme");
    setPrenom(initial?.prenom ?? ""); setNom(initial?.nom ?? "");
    setAdresse1(initial?.adresse1 ?? ""); setAdresse2(initial?.adresse2 ?? "");
    setDesignation("Soin de Pédicurie");
    setTarification("2xAMP2");
    setQty("1"); setPu("34");
    setMode("espece");
    setTampon(true);
  };

  // ── Génération PDF ────────────────────────────────────────────────────────
  const buildPdf = () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const W = 210;
    const M = 20;

    // Cabinet (haut gauche)
    let y = 32;
    doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(150, 75, 30);
    doc.text(cab.nom, M, y);
    doc.setTextColor(20, 20, 20);
    y += 6;
    doc.setFont("helvetica", "bold").setFontSize(9);
    doc.text(cab.titre, M, y); y += 5;
    doc.setFont("helvetica", "normal").setFontSize(9);
    doc.text(cab.rue, M, y); y += 4.5;
    doc.text(cab.ville, M, y); y += 4.5;
    if (cab.numero) { doc.setFont("helvetica", "bold"); doc.text(cab.numero, M, y); doc.setFont("helvetica", "normal"); y += 4.5; }
    if (cab.tel)      { doc.text(`Tel :     ${cab.tel}`, M, y); y += 4.5; }
    if (cab.mobile)   { doc.text(`Mobile :  ${cab.mobile}`, M, y); y += 4.5; }
    if (cab.courriel) { doc.text(`Courriel : ${cab.courriel}`, M, y); y += 4.5; }

    // FACTURE (haut droite)
    doc.setFont("helvetica", "bold").setFontSize(26).setTextColor(20, 20, 20);
    doc.text("FACTURE", W - M, 36, { align: "right" });
    doc.setFont("helvetica", "normal").setFontSize(11);
    doc.text(`N° : ${numero}`, W - M, 48, { align: "right" });
    doc.text(`Le ${date}`, W - M, 56, { align: "right" });

    // Client (droite)
    doc.setFont("helvetica", "bold").setFontSize(13);
    doc.text(clientNom || " ", W - M, 72, { align: "right" });
    doc.setFont("helvetica", "normal").setFontSize(10);
    let cy = 79;
    if (adresse1) { doc.text(adresse1, W - M, cy, { align: "right" }); cy += 5; }
    if (adresse2) { doc.text(adresse2, W - M, cy, { align: "right" }); cy += 5; }

    // Tableau
    const ty = 120;
    const cols = [
      { x: M,   w: 24, label: "Date",        align: "left"   as const },
      { x: 44,  w: 38, label: "Désignation", align: "left"   as const },
      { x: 82,  w: 28, label: "Tarification",align: "center" as const },
      { x: 110, w: 24, label: "Quantité",    align: "center" as const },
      { x: 134, w: 22, label: "P.U.",        align: "center" as const },
      { x: 156, w: 14, label: "I.F",         align: "center" as const },
      { x: 170, w: 20, label: "Montant",     align: "right"  as const },
    ];
    const rowH = 8;
    const tableRight = M + cols.reduce((a, c) => a + c.w, 0);

    const cellText = (txt: string, c: typeof cols[number], rowY: number, bold = false, color: [number, number, number] = [20, 20, 20]) => {
      doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(9).setTextColor(...color);
      const tx = c.align === "left" ? c.x + 2 : c.align === "right" ? c.x + c.w - 2 : c.x + c.w / 2;
      doc.text(txt, tx, rowY + rowH / 2 + 1.5, { align: c.align });
    };

    // Entête tableau
    doc.setDrawColor(180, 180, 180).setLineWidth(0.2);
    doc.setFillColor(245, 245, 245);
    doc.rect(M, ty, tableRight - M, rowH, "FD");
    cols.forEach((c) => cellText(c.label, c, ty, true, [180, 80, 30]));

    // Ligne soin
    const r1 = ty + rowH;
    doc.rect(M, r1, tableRight - M, rowH, "S");
    cellText(date, cols[0], r1);
    cellText(designation, cols[1], r1);
    cellText(tarification, cols[2], r1);
    cellText(qty, cols[3], r1);
    cellText(euros(parseFloat(pu.replace(",", ".")) || 0), cols[4], r1);
    cellText("", cols[5], r1);
    cellText(euros(montant), cols[6], r1);

    // Ligne vide
    const r2 = r1 + rowH;
    doc.rect(M, r2, tableRight - M, rowH, "S");

    // Total
    const r3 = r2 + rowH;
    doc.rect(M, r3, tableRight - M, rowH, "S");
    cellText("Total", cols[4], r3, true, [180, 80, 30]);
    cellText(euros(montant), cols[6], r3, true);

    // Verticales du tableau
    let vx = M;
    doc.setDrawColor(180, 180, 180);
    [...cols.map((c) => c.w)].forEach((w) => { doc.line(vx, ty, vx, r3 + rowH); vx += w; });
    doc.line(tableRight, ty, tableRight, r3 + rowH);

    // Acquittement
    doc.setFont("helvetica", "normal").setFontSize(11).setTextColor(20, 20, 20);
    doc.text(`Facture acquittée par ${modePhrase}.`, M, r3 + rowH + 18);

    // Tampon (cachet praticien) — bas droite, gris et légèrement incliné
    if (tampon && tamponLines.length) {
      const angle = 8;
      const cx = W - 52;
      const baseY = 252;
      doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(150, 150, 150);
      tamponLines.forEach((ln, i) => {
        doc.text(ln, cx, baseY + i * 5, { align: "center", angle });
      });
      doc.setTextColor(20, 20, 20);
    }

    return doc;
  };

  const downloadPdf = () => {
    const doc = buildPdf();
    doc.save(`Facture-${numero}-${(nom || "client").replace(/\s+/g, "_")}.pdf`);
    bumpCounter();
    setNumero(nextNumero());
  };

  const printPdf = () => {
    const doc = buildPdf();
    doc.autoPrint();
    window.open(doc.output("bloburl"), "_blank");
    bumpCounter();
    setNumero(nextNumero());
  };

  // ── UI ────────────────────────────────────────────────────────────────────
  const labelStyle: React.CSSProperties = { display: "block", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "hsl(240 5% 52%)", marginBottom: 5 };
  const inputStyle: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: "9px 11px", borderRadius: 9, border: "1.5px solid hsl(240 6% 86%)", fontSize: 14, fontFamily: "'Inter', sans-serif", color: "hsl(240 5% 14%)", outline: "none", background: "#fafafa" };

  return (
    <div style={{ display: "grid", gridTemplateColumns: embedded ? "1fr" : "minmax(0, 1fr) minmax(0, 1fr)", gap: 24, alignItems: "start" }}>
      {/* ── Formulaire ── */}
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        {/* Lieu */}
        <div style={{ background: "#fff", borderRadius: 16, border: "1.5px solid hsl(240 6% 90%)", padding: 18 }}>
          <span style={labelStyle}>Lieu du cabinet</span>
          <div style={{ display: "flex", gap: 8 }}>
            {(["courchelettes", "libercourt"] as LieuKey[]).map((k) => (
              <button key={k} onClick={() => setLieu(k)}
                style={{ flex: 1, padding: "10px", borderRadius: 10, cursor: "pointer", fontSize: 14, fontWeight: 600,
                  border: lieu === k ? "1.5px solid hsl(210 88% 50%)" : "1.5px solid hsl(240 6% 86%)",
                  background: lieu === k ? "hsl(210 88% 50% / 0.08)" : "#fafafa",
                  color: lieu === k ? "hsl(210 88% 40%)" : "hsl(240 5% 40%)" }}>
                {k === "courchelettes" ? "Courchelettes" : "Libercourt"}
              </button>
            ))}
          </div>
          <button onClick={() => setEditCabinet((v) => !v)} style={{ marginTop: 10, background: "none", border: "none", color: "hsl(210 88% 45%)", fontSize: 12, cursor: "pointer", padding: 0 }}>
            {editCabinet ? "▲ Masquer les infos cabinet" : "▼ Modifier les infos cabinet (nom, adresse…)"}
          </button>
          {editCabinet && (
            <div style={{ marginTop: 12, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {([
                ["nom", "Nom praticien"], ["titre", "Titre"],
                ["rue", "Rue"], ["ville", "CP + Ville"],
                ["numero", "N° (ADELI…)"], ["tel", "Téléphone"],
                ["mobile", "Mobile"], ["courriel", "Courriel"],
              ] as [keyof Cabinet, string][]).map(([f, lbl]) => (
                <div key={f}>
                  <span style={{ ...labelStyle, fontSize: 10 }}>{lbl}</span>
                  <input value={cab[f]} onChange={(e) => updateCab(f, e.target.value)} style={inputStyle} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Facture / date */}
        <div style={{ background: "#fff", borderRadius: 16, border: "1.5px solid hsl(240 6% 90%)", padding: 18, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div>
            <span style={labelStyle}>N° facture</span>
            <input value={numero} onChange={(e) => setNumero(e.target.value)} style={inputStyle} />
          </div>
          <div>
            <span style={labelStyle}>Date</span>
            <input value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle} />
          </div>
        </div>

        {/* Client */}
        <div style={{ background: "#fff", borderRadius: 16, border: "1.5px solid hsl(240 6% 90%)", padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
          <span style={{ ...labelStyle, marginBottom: 0 }}>Client</span>
          <div style={{ display: "grid", gridTemplateColumns: "90px 1fr 1fr", gap: 10 }}>
            <div>
              <span style={{ ...labelStyle, fontSize: 10 }}>Civilité</span>
              <select value={civilite} onChange={(e) => setCivilite(e.target.value)} style={inputStyle}>
                <option>Mme</option><option>M.</option><option>Mlle</option>
              </select>
            </div>
            <div>
              <span style={{ ...labelStyle, fontSize: 10 }}>Prénom</span>
              <input value={prenom} onChange={(e) => setPrenom(e.target.value)} style={inputStyle} placeholder="Marie Christine" />
            </div>
            <div>
              <span style={{ ...labelStyle, fontSize: 10 }}>Nom</span>
              <input value={nom} onChange={(e) => setNom(e.target.value)} style={inputStyle} placeholder="Mugnier" />
            </div>
          </div>
          <div>
            <span style={{ ...labelStyle, fontSize: 10 }}>Adresse</span>
            <input value={adresse1} onChange={(e) => setAdresse1(e.target.value)} style={{ ...inputStyle, marginBottom: 8 }} placeholder="30 rue residence Alexis macart" />
            <input value={adresse2} onChange={(e) => setAdresse2(e.target.value)} style={inputStyle} placeholder="59552 Lambres Les Douai" />
          </div>
        </div>

        {/* Prestation */}
        <div style={{ background: "#fff", borderRadius: 16, border: "1.5px solid hsl(240 6% 90%)", padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
          <span style={{ ...labelStyle, marginBottom: 0 }}>Prestation</span>
          <div>
            <span style={{ ...labelStyle, fontSize: 10 }}>Désignation</span>
            <input value={designation} onChange={(e) => setDesignation(e.target.value)} style={inputStyle} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr 1fr", gap: 10 }}>
            <div>
              <span style={{ ...labelStyle, fontSize: 10 }}>Tarification</span>
              <input value={tarification} onChange={(e) => setTarification(e.target.value)} style={inputStyle} />
            </div>
            <div>
              <span style={{ ...labelStyle, fontSize: 10 }}>Quantité</span>
              <input value={qty} onChange={(e) => setQty(e.target.value)} style={inputStyle} inputMode="decimal" />
            </div>
            <div>
              <span style={{ ...labelStyle, fontSize: 10 }}>P.U. (€)</span>
              <input value={pu} onChange={(e) => setPu(e.target.value)} style={inputStyle} inputMode="decimal" />
            </div>
          </div>
          <div>
            <span style={{ ...labelStyle, fontSize: 10 }}>Mode de paiement</span>
            <div style={{ display: "flex", gap: 8 }}>
              {MODES.map((m) => (
                <button key={m.key} onClick={() => setMode(m.key)}
                  style={{ flex: 1, padding: "9px", borderRadius: 10, cursor: "pointer", fontSize: 13, fontWeight: 600,
                    border: mode === m.key ? "1.5px solid hsl(152 58% 40%)" : "1.5px solid hsl(240 6% 86%)",
                    background: mode === m.key ? "hsl(152 58% 40% / 0.08)" : "#fafafa",
                    color: mode === m.key ? "hsl(152 58% 32%)" : "hsl(240 5% 40%)" }}>
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          {/* Tampon */}
          <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", marginTop: 4 }}>
            <button type="button" onClick={() => setTampon((v) => !v)}
              style={{ width: 42, height: 24, borderRadius: 999, border: "none", cursor: "pointer", padding: 2,
                background: tampon ? "hsl(152 58% 40%)" : "hsl(240 6% 80%)", transition: "background .15s", flexShrink: 0 }}>
              <span style={{ display: "block", width: 20, height: 20, borderRadius: "50%", background: "#fff",
                transform: tampon ? "translateX(18px)" : "translateX(0)", transition: "transform .15s", boxShadow: "0 1px 2px rgba(0,0,0,.2)" }} />
            </button>
            <span style={{ fontSize: 13, fontWeight: 600, color: "hsl(240 5% 30%)" }}>
              Apposer le tampon du praticien
            </span>
          </label>
        </div>
      </div>

      {/* ── Aperçu + actions ── */}
      <div style={{ position: embedded ? "static" : "sticky", top: 20, display: "flex", flexDirection: "column", gap: 16 }}>
        {/* Aperçu facture */}
        <div style={{ position: "relative", background: "#fff", borderRadius: 8, border: "1px solid hsl(240 6% 88%)", padding: "32px 30px 64px", boxShadow: "0 4px 16px hsl(240 6% 50% / 0.1)", fontSize: 12, color: "#141414", lineHeight: 1.4 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <div style={{ maxWidth: "55%" }}>
              <div style={{ fontWeight: 700, color: "rgb(150,75,30)", fontSize: 13 }}>{cab.nom}</div>
              <div style={{ fontWeight: 700 }}>{cab.titre}</div>
              <div>{cab.rue}</div>
              <div>{cab.ville}</div>
              {cab.numero && <div style={{ fontWeight: 700 }}>{cab.numero}</div>}
              {cab.tel && <div>Tel : {cab.tel}</div>}
              {cab.mobile && <div>Mobile : {cab.mobile}</div>}
              {cab.courriel && <div>Courriel : {cab.courriel}</div>}
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 1 }}>FACTURE</div>
              <div style={{ marginTop: 10 }}>N° : {numero}</div>
              <div style={{ marginTop: 6 }}>Le {date}</div>
            </div>
          </div>
          <div style={{ textAlign: "right", marginTop: 26 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{clientNom || "—"}</div>
            {adresse1 && <div>{adresse1}</div>}
            {adresse2 && <div>{adresse2}</div>}
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 40, fontSize: 11 }}>
            <thead>
              <tr style={{ background: "#f5f5f5", color: "rgb(180,80,30)", fontWeight: 700 }}>
                {["Date", "Désignation", "Tarification", "Quantité", "P.U.", "I.F", "Montant"].map((h) => (
                  <th key={h} style={{ border: "1px solid #b4b4b4", padding: "4px 6px" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr style={{ textAlign: "center" }}>
                <td style={{ border: "1px solid #b4b4b4", padding: "4px 6px" }}>{date}</td>
                <td style={{ border: "1px solid #b4b4b4", padding: "4px 6px" }}>{designation}</td>
                <td style={{ border: "1px solid #b4b4b4", padding: "4px 6px" }}>{tarification}</td>
                <td style={{ border: "1px solid #b4b4b4", padding: "4px 6px" }}>{qty}</td>
                <td style={{ border: "1px solid #b4b4b4", padding: "4px 6px" }}>{euros(parseFloat(pu.replace(",", ".")) || 0)}</td>
                <td style={{ border: "1px solid #b4b4b4", padding: "4px 6px" }} />
                <td style={{ border: "1px solid #b4b4b4", padding: "4px 6px" }}>{euros(montant)}</td>
              </tr>
              <tr><td style={{ border: "1px solid #b4b4b4", padding: "10px 6px" }} colSpan={7} /></tr>
              <tr style={{ textAlign: "center", fontWeight: 700 }}>
                <td style={{ border: "1px solid #b4b4b4", padding: "4px 6px" }} colSpan={4} />
                <td style={{ border: "1px solid #b4b4b4", padding: "4px 6px", color: "rgb(180,80,30)" }}>Total</td>
                <td style={{ border: "1px solid #b4b4b4", padding: "4px 6px" }} />
                <td style={{ border: "1px solid #b4b4b4", padding: "4px 6px" }}>{euros(montant)}</td>
              </tr>
            </tbody>
          </table>
          <div style={{ marginTop: 26 }}>Facture acquittée par {modePhrase}.</div>

          {tampon && tamponLines.length > 0 && (
            <div style={{ position: "absolute", right: 30, bottom: 18, textAlign: "center",
              color: "rgb(150,150,150)", fontWeight: 700, fontSize: 10, lineHeight: 1.35,
              transform: "rotate(-8deg)", transformOrigin: "center", pointerEvents: "none" }}>
              {tamponLines.map((ln, i) => <div key={i}>{ln}</div>)}
            </div>
          )}
        </div>

        {/* Actions */}
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={downloadPdf}
            style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "13px", borderRadius: 12, border: "none", cursor: "pointer", background: "hsl(210 88% 50%)", color: "#fff", fontSize: 15, fontWeight: 700 }}>
            <FileText size={18} /> Télécharger le PDF
          </button>
          <button onClick={printPdf} title="Imprimer"
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "13px 16px", borderRadius: 12, border: "1.5px solid hsl(240 6% 84%)", cursor: "pointer", background: "#fff", color: "hsl(240 5% 30%)", fontSize: 15, fontWeight: 600 }}>
            <Printer size={18} />
          </button>
          <button onClick={resetForm} title="Réinitialiser"
            style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "13px 16px", borderRadius: 12, border: "1.5px solid hsl(240 6% 84%)", cursor: "pointer", background: "#fff", color: "hsl(240 5% 30%)" }}>
            <RotateCcw size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default FactureRapideForm;
