// ════════════════════════════════════════════════════════════════
// ÉTAPE 1 — Patient (Phase 2 : version complète)
// Formulaire complet + Archives + Recherche + Validation
// ════════════════════════════════════════════════════════════════

import React, { useState, useMemo } from "react";
import { useBioLensStore } from "../store/bioLensStore";
import { Activite, Patient } from "../types";

export const EtapePatient: React.FC = () => {
  const patient = useBioLensStore((s) => s.getCurrentPatient());
  const updatePatient = useBioLensStore((s) => s.updateCurrentPatient);
  const patients = useBioLensStore((s) => s.patients);
  const selectPatient = useBioLensStore((s) => s.selectPatient);
  const createNewPatient = useBioLensStore((s) => s.createNewPatient);
  const createNewConsultation = useBioLensStore((s) => s.createNewConsultation);
  const supprimerDossierOrtho = useBioLensStore((s) => s.supprimerDossierOrtho);

  const [showArchives, setShowArchives] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const archivedPatients = useMemo(() => {
    // Patient actuel exclu de la liste
    return patients.filter(p => p.id !== patient?.id && (p.nom || p.prenom));
  }, [patients, patient?.id]);

  const filteredPatients = useMemo(() => {
    if (!searchQuery.trim()) return archivedPatients;
    const q = searchQuery.toLowerCase();
    return archivedPatients.filter(p =>
      (p.nom || "").toLowerCase().includes(q) ||
      (p.prenom || "").toLowerCase().includes(q)
    );
  }, [archivedPatients, searchQuery]);

  if (!patient) {
    return <div style={placeholderStyle}>Chargement...</div>;
  }

  const handleLoadPatient = (patientId: string) => {
    selectPatient(patientId);
    createNewConsultation(patientId);
    setShowArchives(false);
  };

  const handleNewPatient = () => {
    const newId = createNewPatient();
    createNewConsultation(newId);
    setShowArchives(false);
  };

  return (
    <div className="blv2-form-card blv2-patient-card" style={{
      background: "#ffffff",
      borderRadius: 16,
      padding: 32,
      boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)",
      border: "1px solid #E2E8F0",
      fontFamily: "'Inter', sans-serif",
    }}>
      {/* Header section */}
      <div className="blv2-form-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 600, color: "#0F172A", margin: "0 0 4px 0" }}>
            Fiche Patient
          </h2>
          <p style={{ fontSize: 13, color: "#64748B", margin: 0 }}>
            Identité + morphologie — tout est auto-sauvegardé
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <SmallButton onClick={() => setShowArchives(!showArchives)}>
            🔍 Archives ({archivedPatients.length})
          </SmallButton>
          <SmallButton onClick={handleNewPatient} variant="primary">
            ➕ Nouveau
          </SmallButton>
        </div>
      </div>

      {/* Panneau Archives (collapsible) */}
      {showArchives && (
        <div style={{
          marginBottom: 24,
          padding: 16,
          background: "#F8FAFC",
          borderRadius: 12,
          border: "1px solid #E2E8F0",
        }}>
          <div style={{ fontSize: 13, fontWeight: 500, color: "#475569", marginBottom: 10 }}>
            Mes patients archivés
          </div>
          <input
            type="text"
            placeholder="Rechercher par nom ou prénom..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={searchInputStyle}
          />
          {filteredPatients.length === 0 ? (
            <div style={{ padding: 16, textAlign: "center", color: "#94A3B8", fontSize: 13 }}>
              {archivedPatients.length === 0 ? "Aucun patient archivé pour le moment" : "Aucun résultat"}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 240, overflowY: "auto" }}>
              {filteredPatients.map(p => (
                <PatientArchiveCard
                  key={p.id}
                  patient={p}
                  onLoad={() => handleLoadPatient(p.id)}
                  onDelete={() => {
                    if (confirm(`Supprimer le dossier semelle de ${p.prenom} ${p.nom} ?\n(Le patient reste dans l'onglet Dossiers.)`)) {
                      supprimerDossierOrtho(p.id);
                    }
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── IDENTITÉ ─── */}
      <Section title="Identité">
        <div style={gridStyle(2)}>
          <InputField
            label="Nom *"
            value={patient.nom}
            onChange={(v) => updatePatient({ nom: v })}
            required
          />
          <InputField
            label="Prénom *"
            value={patient.prenom}
            onChange={(v) => updatePatient({ prenom: v })}
            required
          />
          <InputField
            label="Âge"
            type="number"
            value={patient.age?.toString() || ""}
            onChange={(v) => updatePatient({ age: v ? parseInt(v) : null })}
            suffix="ans"
          />
          <InputField
            label="Téléphone"
            value={patient.telephone}
            onChange={(v) => updatePatient({ telephone: v })}
            placeholder="06 12 34 56 78"
          />
        </div>
      </Section>

      {/* ─── MORPHOLOGIE ─── */}
      <Section title="Morphologie">
        <div style={gridStyle(3)}>
          <InputField
            label="Pointure"
            type="number"
            value={patient.pointure?.toString() || ""}
            onChange={(v) => updatePatient({ pointure: v ? parseInt(v) : null })}
            suffix="EU"
          />
          <InputField
            label="Poids"
            type="number"
            value={patient.poids?.toString() || ""}
            onChange={(v) => updatePatient({ poids: v ? parseFloat(v) : null })}
            suffix="kg"
          />
          <InputField
            label="Taille"
            type="number"
            value={patient.taille?.toString() || ""}
            onChange={(v) => updatePatient({ taille: v ? parseInt(v) : null })}
            suffix="cm"
          />
        </div>
      </Section>

      {/* ─── ACTIVITÉ ─── */}
      <Section title="Activité principale">
        <div className="blv2-activity-grid" style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
          {ACTIVITE_OPTIONS.map(opt => {
            const active = patient.activite === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => updatePatient({ activite: opt.value })}
                style={{
                  padding: "12px 8px",
                  background: active ? "#FFFBEB" : "#ffffff",
                  color: active ? "#7A5600" : "#475569",
                  border: `1.5px solid ${active ? "#D4A017" : "#E2E8F0"}`,
                  borderRadius: 10,
                  fontSize: 12,
                  fontWeight: active ? 600 : 500,
                  cursor: "pointer",
                  fontFamily: "'Inter', sans-serif",
                  transition: "all 150ms ease-out",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <span style={{ fontSize: 20 }}>{opt.icon}</span>
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </Section>

      {/* Note info */}
      <div style={{
        marginTop: 24,
        padding: 14,
        background: "#FFFBEB",
        borderRadius: 10,
        fontSize: 12,
        color: "#475569",
        display: "flex",
        gap: 10,
        alignItems: "flex-start",
      }}>
        <span style={{ fontSize: 16 }}>💡</span>
        <div>
          <strong style={{ color: "#7A5600" }}>Sauvegarde automatique active</strong><br/>
          Tes saisies sont enregistrées en temps réel. Tu peux fermer et rouvrir sans rien perdre.
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────

const ACTIVITE_OPTIONS: { value: Activite; label: string; icon: string }[] = [
  { value: "ville", label: "Ville", icon: "🚶" },
  { value: "sport", label: "Sport", icon: "🏃" },
  { value: "travail-debout", label: "Travail", icon: "💼" },
  { value: "diabetique", label: "Diabétique", icon: "⚠" },
  { value: "senior", label: "Senior", icon: "👴" },
];

// ─────────────────────────────────────────────────────────────
// SOUS-COMPOSANTS
// ─────────────────────────────────────────────────────────────

interface SectionProps {
  title: string;
  children: React.ReactNode;
}

const Section: React.FC<SectionProps> = ({ title, children }) => (
  <div style={{ marginBottom: 24 }}>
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

const gridStyle = (cols: number): React.CSSProperties => ({
  display: "grid",
  gridTemplateColumns: `repeat(${cols}, 1fr)`,
  gap: 16,
});

// ─ Input réutilisable ─
interface InputFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  suffix?: string;
  required?: boolean;
}

const InputField: React.FC<InputFieldProps> = ({
  label, value, onChange, type = "text", placeholder, suffix, required,
}) => {
  const [focused, setFocused] = useState(false);
  return (
    <div>
      <label style={{
        display: "block",
        fontSize: 12,
        fontWeight: 500,
        color: "#475569",
        marginBottom: 6,
        fontFamily: "'Inter', sans-serif",
      }}>
        {label}
      </label>
      <div style={{ position: "relative" }}>
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{
            width: "100%",
            padding: suffix ? "10px 44px 10px 14px" : "10px 14px",
            fontSize: 14,
            border: `1.5px solid ${focused ? "#D4A017" : "#E2E8F0"}`,
            borderRadius: 10,
            outline: "none",
            fontFamily: "'Inter', sans-serif",
            color: "#0F172A",
            background: "#ffffff",
            transition: "all 150ms ease-out",
            boxShadow: focused ? "0 0 0 3px rgba(212, 160, 23, 0.14)" : "none",
            boxSizing: "border-box",
          }}
        />
        {suffix && (
          <span style={{
            position: "absolute",
            right: 12,
            top: "50%",
            transform: "translateY(-50%)",
            fontSize: 12,
            color: "#94A3B8",
            pointerEvents: "none",
          }}>
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
};

// ─ Petit bouton ─
const SmallButton: React.FC<{
  onClick: () => void;
  children: React.ReactNode;
  variant?: "default" | "primary";
}> = ({ onClick, children, variant = "default" }) => {
  const [hovered, setHovered] = useState(false);
  const isPrimary = variant === "primary";
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        padding: "8px 14px",
        background: isPrimary
          ? (hovered ? "#B98505" : "#D4A017")
          : (hovered ? "#F8FAFC" : "#ffffff"),
        color: isPrimary ? "#ffffff" : "#475569",
        border: `1px solid ${isPrimary ? "transparent" : "#E2E8F0"}`,
        borderRadius: 8,
        fontSize: 12,
        fontWeight: 500,
        cursor: "pointer",
        fontFamily: "'Inter', sans-serif",
        transition: "all 150ms ease-out",
      }}
    >
      {children}
    </button>
  );
};

// ─ Carte patient archivé ─
const PatientArchiveCard: React.FC<{
  patient: Patient;
  onLoad: () => void;
  onDelete: () => void;
}> = ({ patient, onLoad, onDelete }) => {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "10px 14px",
        background: hovered ? "#FFFBEB" : "#ffffff",
        border: `1px solid ${hovered ? "#F3C66A" : "#E2E8F0"}`,
        borderRadius: 8,
        transition: "all 150ms ease-out",
      }}
    >
      <div style={{ flex: 1, cursor: "pointer" }} onClick={onLoad}>
        <div style={{ fontSize: 14, fontWeight: 500, color: "#0F172A" }}>
          {patient.prenom} {patient.nom}
        </div>
        <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 2 }}>
          {patient.age ? `${patient.age} ans` : "Âge ?"}
          {patient.pointure ? ` · Pointure ${patient.pointure}` : ""}
          {patient.activite ? ` · ${patient.activite}` : ""}
        </div>
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <SmallButton onClick={onLoad} variant="primary">
          Charger
        </SmallButton>
        <button
          onClick={onDelete}
          style={{
            padding: "6px 8px",
            background: "transparent",
            color: "#EF4444",
            border: "1px solid transparent",
            borderRadius: 6,
            cursor: "pointer",
            fontSize: 14,
            transition: "all 150ms ease-out",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "#FEF2F2";
            e.currentTarget.style.borderColor = "#FECACA";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "transparent";
            e.currentTarget.style.borderColor = "transparent";
          }}
          title="Supprimer"
        >
          🗑
        </button>
      </div>
    </div>
  );
};

// ─ Styles partagés ─
const placeholderStyle: React.CSSProperties = {
  padding: 48,
  textAlign: "center",
  color: "#94A3B8",
  fontFamily: "'Inter', sans-serif",
};

const searchInputStyle: React.CSSProperties = {
  width: "100%",
  padding: "8px 12px",
  fontSize: 13,
  border: "1px solid #E2E8F0",
  borderRadius: 8,
  outline: "none",
  fontFamily: "'Inter', sans-serif",
  marginBottom: 10,
  boxSizing: "border-box",
};

// ─ Validation (exposée pour le bouton Suivant) ─
export const isPatientValid = (patient: Patient | null): { valid: boolean; reason?: string } => {
  if (!patient) return { valid: false, reason: "Aucun patient" };
  if (!patient.nom.trim()) return { valid: false, reason: "Il manque le nom" };
  if (!patient.prenom.trim()) return { valid: false, reason: "Il manque le prénom" };
  return { valid: true };
};
