import React from "react";
export { EtapePatient } from "./EtapePatient";
export { EtapeBilan } from "./EtapeBilan";
export { EtapeValidation } from "./EtapeValidation";
export { EtapeEmpreinte } from "./EtapeEmpreinte";
export { EtapeConception } from "./EtapeConception";

export const EtapeExport: React.FC = () => (
  <PlaceholderCard titre="Export STL" description="Generation du fichier STL imprimable sur Artillery Sidewinder X1.">
    <PlaceholderContent icon="&#x2B07;" titre="Export STL TPU 95A" texte="Cette etape sera implementee en Phase 5." />
  </PlaceholderCard>
);

const PlaceholderCard: React.FC<{ titre: string; description: string; children: React.ReactNode }> = ({ titre, description, children }) => (
  <div style={{ background: "#ffffff", borderRadius: 16, padding: 32, boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)", border: "1px solid #E2E8F0", fontFamily: "'Inter', sans-serif" }}>
    <h2 style={{ fontSize: 20, fontWeight: 600, color: "#0F172A", margin: "0 0 8px 0" }}>{titre}</h2>
    <p style={{ fontSize: 14, color: "#64748B", margin: "0 0 24px 0" }}>{description}</p>
    {children}
  </div>
);

const PlaceholderContent: React.FC<{ icon: string; titre: string; texte: string }> = ({ icon, titre, texte }) => (
  <div style={{ padding: "48px 24px", background: "#F8FAFC", borderRadius: 12, textAlign: "center", border: "2px dashed #E2E8F0" }}>
    <div style={{ fontSize: 48, marginBottom: 16 }}>{icon}</div>
    <h3 style={{ fontSize: 18, fontWeight: 600, color: "#334155", margin: "0 0 8px 0" }}>{titre}</h3>
    <p style={{ fontSize: 13, color: "#94A3B8", margin: 0 }}>{texte}</p>
  </div>
);

