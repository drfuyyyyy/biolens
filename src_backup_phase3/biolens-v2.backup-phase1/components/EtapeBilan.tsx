// ════════════════════════════════════════════════════════════════
// ÉTAPE 2 — Bilan Clinique (Phase 2 : version complète)
// 3 modes : Photo / Brouillon / Formulaire structuré
// ════════════════════════════════════════════════════════════════

import React, { useState, useRef } from "react";
import { useBioLensStore } from "../store/bioLensStore";
import {
  TypePied, Cote, ZoneDouleur, MomentDouleur, AttaqueMarche,
  AppuiMarche, Propulsion, Douleur, Bilan,
} from "../types";

type ModeBilan = "photo" | "brouillon" | "formulaire";

export const EtapeBilan: React.FC = () => {
  const consultation = useBioLensStore((s) => s.getCurrentConsultation());
  const updateConsultation = useBioLensStore((s) => s.updateCurrentConsultation);

  const [mode, setMode] = useState<ModeBilan>("formulaire");

  if (!consultation) return null;

  const bilan = consultation.bilan;

  const updateBilan = (patch: Partial<Bilan>) => {
    updateConsultation({ bilan: { ...bilan, ...patch } });
  };

  return (
    <div style={{
      background: "#ffffff",
      borderRadius: 16,
      padding: 32,
      boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)",
      border: "1px solid #E2E8F0",
      fontFamily: "'Inter', sans-serif",
    }}>
      <h2 style={{ fontSize: 20, fontWeight: 600, color: "#0F172A", margin: "0 0 4px 0" }}>
        📋 Bilan Clinique
      </h2>
      <p style={{ fontSize: 13, color: "#64748B", margin: "0 0 24px 0" }}>
        Saisis ton bilan : photo de ta feuille, écrit en vrac, ou formulaire structuré
      </p>

      {/* ─── Sélecteur de mode (onglets) ─── */}
      <div style={{
        display: "flex",
        gap: 4,
        padding: 4,
        background: "#F8FAFC",
        borderRadius: 12,
        marginBottom: 24,
      }}>
        <ModeTab
          active={mode === "photo"}
          onClick={() => setMode("photo")}
          icon="📸"
          label="Photo"
        />
        <ModeTab
          active={mode === "brouillon"}
          onClick={() => setMode("brouillon")}
          icon="✏️"
          label="Brouillon"
        />
        <ModeTab
          active={mode === "formulaire"}
          onClick={() => setMode("formulaire")}
          icon="📋"
          label="Formulaire"
        />
      </div>

      {/* ─── Contenu selon le mode ─── */}
      {mode === "photo" && <ModePhoto bilan={bilan} updateBilan={updateBilan} />}
      {mode === "brouillon" && <ModeBrouillon bilan={bilan} updateBilan={updateBilan} />}
      {mode === "formulaire" && <ModeFormulaire bilan={bilan} updateBilan={updateBilan} />}

      {/* Note d'info */}
      <div style={{
        marginTop: 24,
        padding: 14,
        background: "#EDE9FE",
        borderRadius: 10,
        fontSize: 12,
        color: "#475569",
        display: "flex",
        gap: 10,
        alignItems: "flex-start",
      }}>
        <span style={{ fontSize: 16 }}>💡</span>
        <div>
          <strong style={{ color: "#6366F1" }}>Les 3 modes sont combinables</strong> — tu peux photographier ta feuille ET compléter le formulaire.
          L'analyse IA (Phase 3) lira les 3 sources ensemble.
        </div>
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// ONGLET MODE
// ═══════════════════════════════════════════════════════════════

const ModeTab: React.FC<{ active: boolean; onClick: () => void; icon: string; label: string }> = ({
  active, onClick, icon, label,
}) => {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        flex: 1,
        padding: "10px 16px",
        background: active ? "#ffffff" : (hovered ? "#ffffff" : "transparent"),
        color: active ? "#6366F1" : "#64748B",
        border: "none",
        borderRadius: 8,
        fontSize: 13,
        fontWeight: active ? 600 : 500,
        cursor: "pointer",
        fontFamily: "'Inter', sans-serif",
        boxShadow: active ? "0 2px 8px rgba(15, 23, 42, 0.08)" : "none",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        transition: "all 150ms ease-out",
      }}
    >
      <span style={{ fontSize: 16 }}>{icon}</span>
      {label}
    </button>
  );
};

// ═══════════════════════════════════════════════════════════════
// MODE 1 : PHOTO
// ═══════════════════════════════════════════════════════════════

const ModePhoto: React.FC<{
  bilan: Bilan;
  updateBilan: (patch: Partial<Bilan>) => void;
}> = ({ bilan, updateBilan }) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      updateBilan({ photoUrl: evt.target?.result as string });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div>
      {bilan.photoUrl ? (
        <div>
          <div style={{
            borderRadius: 12,
            overflow: "hidden",
            border: "1px solid #E2E8F0",
            marginBottom: 16,
            maxHeight: 500,
            background: "#F8FAFC",
          }}>
            <img
              src={bilan.photoUrl}
              alt="Bilan clinique"
              style={{ width: "100%", height: "auto", display: "block" }}
            />
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={() => inputRef.current?.click()}
              style={secondaryBtn}
            >
              📸 Remplacer la photo
            </button>
            <button
              onClick={() => updateBilan({ photoUrl: null })}
              style={{ ...secondaryBtn, color: "#EF4444", borderColor: "#FECACA" }}
            >
              🗑 Supprimer
            </button>
          </div>
        </div>
      ) : (
        <div
          onClick={() => inputRef.current?.click()}
          style={{
            padding: "60px 24px",
            background: "#F8FAFC",
            borderRadius: 12,
            border: "2px dashed #CBD5E1",
            textAlign: "center",
            cursor: "pointer",
            transition: "all 150ms ease-out",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = "#6366F1";
            e.currentTarget.style.background = "#EDE9FE";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = "#CBD5E1";
            e.currentTarget.style.background = "#F8FAFC";
          }}
        >
          <div style={{ fontSize: 48, marginBottom: 12 }}>📸</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: "#334155", marginBottom: 4 }}>
            Photographier ma feuille de bilan
          </div>
          <div style={{ fontSize: 13, color: "#94A3B8" }}>
            Clique ou glisse une image ici (JPG, PNG)
          </div>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        style={{ display: "none" }}
      />
      <div style={{
        marginTop: 16,
        padding: 12,
        background: "#FEF3C7",
        borderRadius: 8,
        fontSize: 12,
        color: "#92400E",
      }}>
        ⚠ L'analyse IA de la photo sera disponible en Phase 3. Pour l'instant, l'image est juste sauvegardée.
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// MODE 2 : BROUILLON
// ═══════════════════════════════════════════════════════════════

const ModeBrouillon: React.FC<{
  bilan: Bilan;
  updateBilan: (patch: Partial<Bilan>) => void;
}> = ({ bilan, updateBilan }) => {
  return (
    <div>
      <label style={{ fontSize: 12, fontWeight: 500, color: "#475569", display: "block", marginBottom: 8 }}>
        Tes notes en vrac (comme sur ta feuille)
      </label>
      <textarea
        value={bilan.brouillon}
        onChange={(e) => updateBilan({ brouillon: e.target.value })}
        placeholder={`Exemple :

Pied D douleur talon matin
pied plat grade 2 bilatéral
valgus 5° D, 7° G
profession debout >8h
antecedent chir hallux G
pense : support voûte + talonnette + BRC
Mme Dupont, 58 ans, 78kg`}
        style={{
          width: "100%",
          minHeight: 320,
          padding: 16,
          fontSize: 14,
          lineHeight: 1.6,
          border: "1.5px solid #E2E8F0",
          borderRadius: 12,
          outline: "none",
          fontFamily: "'JetBrains Mono', 'Courier New', monospace",
          color: "#0F172A",
          background: "#F8FAFC",
          resize: "vertical",
          boxSizing: "border-box",
          transition: "all 150ms ease-out",
        }}
        onFocus={(e) => {
          e.target.style.borderColor = "#6366F1";
          e.target.style.background = "#ffffff";
          e.target.style.boxShadow = "0 0 0 3px rgba(99, 102, 241, 0.1)";
        }}
        onBlur={(e) => {
          e.target.style.borderColor = "#E2E8F0";
          e.target.style.background = "#F8FAFC";
          e.target.style.boxShadow = "none";
        }}
      />
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
        <div style={{ fontSize: 11, color: "#94A3B8" }}>
          {bilan.brouillon.length} caractères — écris comme tu veux, aussi désordonné que tu veux
        </div>
        {bilan.brouillon.length > 0 && (
          <button
            onClick={() => {
              if (confirm("Effacer tout le brouillon ?")) updateBilan({ brouillon: "" });
            }}
            style={{
              background: "transparent",
              border: "none",
              color: "#EF4444",
              fontSize: 12,
              cursor: "pointer",
              fontFamily: "'Inter', sans-serif",
            }}
          >
            🗑 Effacer
          </button>
        )}
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// MODE 3 : FORMULAIRE STRUCTURÉ
// ═══════════════════════════════════════════════════════════════

const ModeFormulaire: React.FC<{
  bilan: Bilan;
  updateBilan: (patch: Partial<Bilan>) => void;
}> = ({ bilan, updateBilan }) => {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>

      {/* ── MORPHOLOGIE DU PIED ── */}
      <Section title="🦶 Morphologie des pieds">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <PiedColonne
            cote="gauche"
            typePied={bilan.typePiedGauche}
            hauteurVoute={bilan.hauteurVouteGauche}
            onTypeChange={(v) => updateBilan({ typePiedGauche: v })}
            onVouteChange={(v) => updateBilan({ hauteurVouteGauche: v })}
          />
          <PiedColonne
            cote="droit"
            typePied={bilan.typePiedDroit}
            hauteurVoute={bilan.hauteurVouteDroit}
            onTypeChange={(v) => updateBilan({ typePiedDroit: v })}
            onVouteChange={(v) => updateBilan({ hauteurVouteDroit: v })}
          />
        </div>
      </Section>

      {/* ── TROUBLES POSTURAUX ── */}
      <Section title="🦵 Troubles posturaux">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 500, color: "#6366F1", marginBottom: 6 }}>Pied GAUCHE</div>
            <SliderField
              label={`Valgus (${bilan.valgusGauche}°)`}
              value={bilan.valgusGauche}
              min={0} max={15}
              onChange={(v) => updateBilan({ valgusGauche: v, varusGauche: v > 0 ? 0 : bilan.varusGauche })}
            />
            <SliderField
              label={`Varus (${bilan.varusGauche}°)`}
              value={bilan.varusGauche}
              min={0} max={15}
              onChange={(v) => updateBilan({ varusGauche: v, valgusGauche: v > 0 ? 0 : bilan.valgusGauche })}
            />
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 500, color: "#6366F1", marginBottom: 6 }}>Pied DROIT</div>
            <SliderField
              label={`Valgus (${bilan.valgusDroit}°)`}
              value={bilan.valgusDroit}
              min={0} max={15}
              onChange={(v) => updateBilan({ valgusDroit: v, varusDroit: v > 0 ? 0 : bilan.varusDroit })}
            />
            <SliderField
              label={`Varus (${bilan.varusDroit}°)`}
              value={bilan.varusDroit}
              min={0} max={15}
              onChange={(v) => updateBilan({ varusDroit: v, valgusDroit: v > 0 ? 0 : bilan.valgusDroit })}
            />
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <Checkbox
            checked={bilan.asymetriePieds}
            onChange={(v) => updateBilan({ asymetriePieds: v })}
            label="Asymétrie notable entre les 2 pieds"
          />
        </div>
      </Section>

      {/* ── MESURES ── */}
      <Section title="📏 Mesures">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16 }}>
          <SliderField
            label={`ILMI (${bilan.ilmiMm > 0 ? "+" : ""}${bilan.ilmiMm} mm)`}
            value={bilan.ilmiMm}
            min={-20} max={20}
            onChange={(v) => updateBilan({ ilmiMm: v })}
            help="+ = jambe G plus courte"
          />
          <SliderField
            label={`Angle marche G (${bilan.angleMarcheGauche}°)`}
            value={bilan.angleMarcheGauche}
            min={-10} max={20}
            onChange={(v) => updateBilan({ angleMarcheGauche: v })}
          />
          <SliderField
            label={`Angle marche D (${bilan.angleMarcheDroit}°)`}
            value={bilan.angleMarcheDroit}
            min={-10} max={20}
            onChange={(v) => updateBilan({ angleMarcheDroit: v })}
          />
        </div>
      </Section>

      {/* ── PATHOLOGIES ── */}
      <Section title="🧠 Pathologies diagnostiquées">
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <PathoSelector
            label="🔥 Fasciite plantaire"
            value={bilan.fasciitePlantaire}
            onChange={(v) => updateBilan({ fasciitePlantaire: v })}
          />
          <PathoSelector
            label="🔴 Épine calcanéenne"
            value={bilan.epineCalcaneenne}
            onChange={(v) => updateBilan({ epineCalcaneenne: v })}
          />
          <PathoSelector
            label="⚪ Hallux valgus"
            value={bilan.halluxValgus}
            onChange={(v) => updateBilan({ halluxValgus: v })}
          />
          <PathoSelector
            label="🟡 Métatarsalgie"
            value={bilan.metatarsalgie}
            onChange={(v) => updateBilan({ metatarsalgie: v })}
          />
          <MortonSelector
            cote={bilan.morton.cote}
            espace={bilan.morton.espace}
            onChange={(cote, espace) => updateBilan({ morton: { cote, espace } })}
          />
          <PathoSelector
            label="🦵 Tendinite d'Achille"
            value={bilan.tendiniteAchille}
            onChange={(v) => updateBilan({ tendiniteAchille: v })}
          />
          <div>
            <label style={labelStyle}>Autre pathologie (texte libre)</label>
            <input
              type="text"
              value={bilan.autrePathologie}
              onChange={(e) => updateBilan({ autrePathologie: e.target.value })}
              placeholder="Ex: hallux rigidus, neuropathie..."
              style={inputStyle}
            />
          </div>
        </div>
      </Section>

      {/* ── DOULEURS ── */}
      <Section title="😣 Douleurs">
        <DouleursManager
          douleurs={bilan.douleurs}
          onChange={(d) => updateBilan({ douleurs: d })}
        />
      </Section>

      {/* ── ANTÉCÉDENTS ── */}
      <Section title="🩹 Antécédents">
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div>
            <Checkbox
              checked={bilan.chirurgiePied}
              onChange={(v) => updateBilan({ chirurgiePied: v })}
              label="Chirurgie du pied"
            />
            {bilan.chirurgiePied && (
              <input
                type="text"
                value={bilan.chirurgiePiedDetail}
                onChange={(e) => updateBilan({ chirurgiePiedDetail: e.target.value })}
                placeholder="Préciser (type, année, côté...)"
                style={{ ...inputStyle, marginTop: 8 }}
              />
            )}
          </div>
          <div>
            <Checkbox
              checked={bilan.blessures}
              onChange={(v) => updateBilan({ blessures: v })}
              label="Blessures significatives"
            />
            {bilan.blessures && (
              <input
                type="text"
                value={bilan.blessuresDetail}
                onChange={(e) => updateBilan({ blessuresDetail: e.target.value })}
                placeholder="Préciser..."
                style={{ ...inputStyle, marginTop: 8 }}
              />
            )}
          </div>
          <div>
            <label style={labelStyle}>Autres antécédents (texte libre)</label>
            <input
              type="text"
              value={bilan.autreAntecedent}
              onChange={(e) => updateBilan({ autreAntecedent: e.target.value })}
              style={inputStyle}
            />
          </div>
        </div>
      </Section>

      {/* ── DÉROULÉ DE LA MARCHE ── */}
      <Section title="🚶 Déroulé de la marche">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 500, color: "#6366F1", marginBottom: 6 }}>Pied GAUCHE</div>
            <SelectField
              label="Attaque"
              value={bilan.attaqueGauche}
              options={[
                { value: "talon", label: "Talon" },
                { value: "medio", label: "Médio" },
                { value: "avant-pied", label: "Avant-pied" },
              ]}
              onChange={(v) => updateBilan({ attaqueGauche: v as AttaqueMarche })}
            />
            <SelectField
              label="Appui"
              value={bilan.appuiGauche}
              options={[
                { value: "interne", label: "Interne" },
                { value: "externe", label: "Externe" },
                { value: "equilibre", label: "Équilibré" },
              ]}
              onChange={(v) => updateBilan({ appuiGauche: v as AppuiMarche })}
            />
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 500, color: "#6366F1", marginBottom: 6 }}>Pied DROIT</div>
            <SelectField
              label="Attaque"
              value={bilan.attaqueDroit}
              options={[
                { value: "talon", label: "Talon" },
                { value: "medio", label: "Médio" },
                { value: "avant-pied", label: "Avant-pied" },
              ]}
              onChange={(v) => updateBilan({ attaqueDroit: v as AttaqueMarche })}
            />
            <SelectField
              label="Appui"
              value={bilan.appuiDroit}
              options={[
                { value: "interne", label: "Interne" },
                { value: "externe", label: "Externe" },
                { value: "equilibre", label: "Équilibré" },
              ]}
              onChange={(v) => updateBilan({ appuiDroit: v as AppuiMarche })}
            />
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <SelectField
            label="Propulsion globale"
            value={bilan.propulsion}
            options={[
              { value: "normale", label: "Normale" },
              { value: "reduite", label: "Réduite" },
              { value: "compensatoire", label: "Compensatoire" },
            ]}
            onChange={(v) => updateBilan({ propulsion: v as Propulsion })}
          />
        </div>
      </Section>

      {/* ── HYPOTHÈSES ── */}
      <Section title="💡 Tes hypothèses (éléments à placer)">
        <textarea
          value={bilan.hypotheses}
          onChange={(e) => updateBilan({ hypotheses: e.target.value })}
          placeholder="Ex: Je pense à un support voûte + BRC + coin supinateur 3°..."
          style={{ ...inputStyle, minHeight: 80, resize: "vertical" }}
        />
      </Section>

    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// SOUS-COMPOSANTS
// ═══════════════════════════════════════════════════════════════

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div>
    <div style={{
      fontSize: 12,
      fontWeight: 600,
      color: "#94A3B8",
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: 12,
    }}>
      {title}
    </div>
    {children}
  </div>
);

// ─ Pied colonne (type + hauteur voûte) ─
const PiedColonne: React.FC<{
  cote: "gauche" | "droit";
  typePied: TypePied | null;
  hauteurVoute: number | null;
  onTypeChange: (v: TypePied | null) => void;
  onVouteChange: (v: number | null) => void;
}> = ({ cote, typePied, hauteurVoute, onTypeChange, onVouteChange }) => {
  const typeOptions: { value: TypePied; label: string }[] = [
    { value: "normal", label: "Normal" },
    { value: "plat-1", label: "Plat 1" },
    { value: "plat-2", label: "Plat 2" },
    { value: "plat-3", label: "Plat 3" },
    { value: "creux-1", label: "Creux 1" },
    { value: "creux-2", label: "Creux 2" },
  ];
  return (
    <div style={{ padding: 12, background: "#F8FAFC", borderRadius: 10, border: "1px solid #E2E8F0" }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: "#6366F1", marginBottom: 10, textTransform: "uppercase" }}>
        Pied {cote}
      </div>
      <label style={labelStyle}>Type de pied</label>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 4, marginBottom: 12 }}>
        {typeOptions.map(opt => {
          const active = typePied === opt.value;
          return (
            <button
              key={opt.value}
              onClick={() => onTypeChange(active ? null : opt.value)}
              style={{
                padding: "6px 4px",
                background: active ? "#6366F1" : "#ffffff",
                color: active ? "#ffffff" : "#475569",
                border: `1px solid ${active ? "#6366F1" : "#E2E8F0"}`,
                borderRadius: 6,
                fontSize: 11,
                fontWeight: active ? 600 : 500,
                cursor: "pointer",
                fontFamily: "'Inter', sans-serif",
                transition: "all 120ms",
              }}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
      <SliderField
        label={`Hauteur voûte (${hauteurVoute ?? "?"})`}
        value={hauteurVoute ?? 50}
        min={0} max={100}
        onChange={(v) => onVouteChange(v)}
        help="0=plat, 50=normal, 100=creux"
      />
    </div>
  );
};

// ─ Slider ─
const SliderField: React.FC<{
  label: string; value: number; min: number; max: number;
  onChange: (v: number) => void; help?: string;
}> = ({ label, value, min, max, onChange, help }) => (
  <div style={{ marginBottom: 10 }}>
    <label style={labelStyle}>{label}</label>
    <input
      type="range"
      min={min} max={max} value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      style={{ width: "100%", accentColor: "#6366F1", cursor: "pointer" }}
    />
    {help && <div style={{ fontSize: 10, color: "#94A3B8", marginTop: 2 }}>{help}</div>}
  </div>
);

// ─ Select ─
const SelectField: React.FC<{
  label: string;
  value: string | null;
  options: { value: string; label: string }[];
  onChange: (v: string | null) => void;
}> = ({ label, value, options, onChange }) => (
  <div style={{ marginBottom: 10 }}>
    <label style={labelStyle}>{label}</label>
    <div style={{ display: "flex", gap: 4 }}>
      {options.map(opt => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            onClick={() => onChange(active ? null : opt.value)}
            style={{
              flex: 1,
              padding: "8px 10px",
              background: active ? "#6366F1" : "#ffffff",
              color: active ? "#ffffff" : "#475569",
              border: `1px solid ${active ? "#6366F1" : "#E2E8F0"}`,
              borderRadius: 6,
              fontSize: 12,
              fontWeight: active ? 600 : 500,
              cursor: "pointer",
              fontFamily: "'Inter', sans-serif",
              transition: "all 120ms",
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  </div>
);

// ─ Checkbox ─
const Checkbox: React.FC<{
  checked: boolean; onChange: (v: boolean) => void; label: string;
}> = ({ checked, onChange, label }) => (
  <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", fontSize: 13, color: "#334155" }}>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      style={{
        width: 18, height: 18,
        accentColor: "#6366F1",
        cursor: "pointer",
      }}
    />
    {label}
  </label>
);

// ─ Pathologie selector (non / gauche / droite / bilatéral) ─
const PathoSelector: React.FC<{
  label: string;
  value: Cote | "non";
  onChange: (v: Cote | "non") => void;
}> = ({ label, value, onChange }) => {
  const options: (Cote | "non")[] = ["non", "gauche", "droit", "bilateral"];
  const labels: Record<Cote | "non", string> = {
    non: "Non", gauche: "G", droit: "D", bilateral: "G+D",
  };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 12px", background: "#F8FAFC", borderRadius: 8 }}>
      <div style={{ flex: 1, fontSize: 13, color: "#334155", fontWeight: 500 }}>{label}</div>
      <div style={{ display: "flex", gap: 4 }}>
        {options.map(opt => {
          const active = value === opt;
          const isNo = opt === "non";
          return (
            <button
              key={opt}
              onClick={() => onChange(opt)}
              style={{
                padding: "5px 12px",
                background: active ? (isNo ? "#94A3B8" : "#6366F1") : "#ffffff",
                color: active ? "#ffffff" : "#475569",
                border: `1px solid ${active ? "transparent" : "#E2E8F0"}`,
                borderRadius: 6,
                fontSize: 11,
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: "'Inter', sans-serif",
                transition: "all 120ms",
                minWidth: 36,
              }}
            >
              {labels[opt]}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ─ Morton selector (avec espace) ─
const MortonSelector: React.FC<{
  cote: Cote | "non";
  espace: "M2-M3" | "M3-M4" | "M4-M5" | null;
  onChange: (cote: Cote | "non", espace: "M2-M3" | "M3-M4" | "M4-M5" | null) => void;
}> = ({ cote, espace, onChange }) => {
  const options: (Cote | "non")[] = ["non", "gauche", "droit", "bilateral"];
  const espaces: ("M2-M3" | "M3-M4" | "M4-M5")[] = ["M2-M3", "M3-M4", "M4-M5"];
  const labels: Record<Cote | "non", string> = { non: "Non", gauche: "G", droit: "D", bilateral: "G+D" };
  return (
    <div style={{ padding: "8px 12px", background: "#F8FAFC", borderRadius: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ flex: 1, fontSize: 13, color: "#334155", fontWeight: 500 }}>⚡ Névrome de Morton</div>
        <div style={{ display: "flex", gap: 4 }}>
          {options.map(opt => {
            const active = cote === opt;
            const isNo = opt === "non";
            return (
              <button
                key={opt}
                onClick={() => onChange(opt, opt === "non" ? null : espace)}
                style={{
                  padding: "5px 12px",
                  background: active ? (isNo ? "#94A3B8" : "#6366F1") : "#ffffff",
                  color: active ? "#ffffff" : "#475569",
                  border: `1px solid ${active ? "transparent" : "#E2E8F0"}`,
                  borderRadius: 6,
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                  transition: "all 120ms",
                  minWidth: 36,
                }}
              >
                {labels[opt]}
              </button>
            );
          })}
        </div>
      </div>
      {cote !== "non" && (
        <div style={{ marginTop: 10, display: "flex", gap: 4 }}>
          {espaces.map(e => {
            const active = espace === e;
            return (
              <button
                key={e}
                onClick={() => onChange(cote, e)}
                style={{
                  flex: 1,
                  padding: "6px 8px",
                  background: active ? "#8B5CF6" : "#ffffff",
                  color: active ? "#ffffff" : "#475569",
                  border: `1px solid ${active ? "transparent" : "#E2E8F0"}`,
                  borderRadius: 6,
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                  transition: "all 120ms",
                }}
              >
                {e}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ─ Manager de douleurs ─
const DouleursManager: React.FC<{
  douleurs: Douleur[];
  onChange: (d: Douleur[]) => void;
}> = ({ douleurs, onChange }) => {
  const addDouleur = () => {
    onChange([...douleurs, { zone: "talon", cote: "gauche", intensite: 5, moment: "matinal" }]);
  };
  const removeDouleur = (idx: number) => {
    onChange(douleurs.filter((_, i) => i !== idx));
  };
  const updateDouleur = (idx: number, patch: Partial<Douleur>) => {
    onChange(douleurs.map((d, i) => i === idx ? { ...d, ...patch } : d));
  };

  return (
    <div>
      {douleurs.length === 0 ? (
        <div style={{ padding: 20, textAlign: "center", background: "#F8FAFC", borderRadius: 8, color: "#94A3B8", fontSize: 13 }}>
          Aucune douleur déclarée
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 10 }}>
          {douleurs.map((d, idx) => (
            <div key={idx} style={{ padding: 12, background: "#F8FAFC", borderRadius: 10, border: "1px solid #E2E8F0" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1.5fr 1fr 1.5fr auto", gap: 8, alignItems: "end" }}>
                <SelectField
                  label="Zone"
                  value={d.zone}
                  options={[
                    { value: "talon", label: "Talon" },
                    { value: "voute", label: "Voûte" },
                    { value: "avant-pied", label: "Avant" },
                    { value: "orteils", label: "Orteils" },
                    { value: "externe", label: "Ext." },
                    { value: "interne", label: "Int." },
                  ]}
                  onChange={(v) => v && updateDouleur(idx, { zone: v as ZoneDouleur })}
                />
                <SelectField
                  label="Côté"
                  value={d.cote}
                  options={[
                    { value: "gauche", label: "G" },
                    { value: "droit", label: "D" },
                    { value: "bilateral", label: "G+D" },
                  ]}
                  onChange={(v) => v && updateDouleur(idx, { cote: v as Cote })}
                />
                <SliderField
                  label={`EVA ${d.intensite}/10`}
                  value={d.intensite}
                  min={0} max={10}
                  onChange={(v) => updateDouleur(idx, { intensite: v })}
                />
                <SelectField
                  label="Moment"
                  value={d.moment}
                  options={[
                    { value: "matinal", label: "Matin" },
                    { value: "fin-journee", label: "Soir" },
                    { value: "marche", label: "Marche" },
                    { value: "repos", label: "Repos" },
                  ]}
                  onChange={(v) => v && updateDouleur(idx, { moment: v as MomentDouleur })}
                />
                <button
                  onClick={() => removeDouleur(idx)}
                  style={{
                    padding: "8px 10px",
                    background: "transparent",
                    color: "#EF4444",
                    border: "1px solid #FECACA",
                    borderRadius: 6,
                    cursor: "pointer",
                    fontSize: 12,
                  }}
                >
                  🗑
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <button
        onClick={addDouleur}
        style={{
          width: "100%",
          padding: "10px",
          background: "#EDE9FE",
          color: "#6366F1",
          border: "1.5px dashed #C7D2FE",
          borderRadius: 8,
          fontSize: 13,
          fontWeight: 600,
          cursor: "pointer",
          fontFamily: "'Inter', sans-serif",
          transition: "all 150ms",
        }}
      >
        ➕ Ajouter une douleur
      </button>
    </div>
  );
};

// ─ Styles partagés ─
const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 11,
  fontWeight: 500,
  color: "#64748B",
  marginBottom: 4,
  fontFamily: "'Inter', sans-serif",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "8px 12px",
  fontSize: 13,
  border: "1px solid #E2E8F0",
  borderRadius: 8,
  outline: "none",
  fontFamily: "'Inter', sans-serif",
  color: "#0F172A",
  background: "#ffffff",
  boxSizing: "border-box",
};

const secondaryBtn: React.CSSProperties = {
  padding: "8px 14px",
  background: "#ffffff",
  color: "#475569",
  border: "1px solid #E2E8F0",
  borderRadius: 8,
  fontSize: 12,
  fontWeight: 500,
  cursor: "pointer",
  fontFamily: "'Inter', sans-serif",
};
