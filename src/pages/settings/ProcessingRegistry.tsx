import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { BookOpen, Edit3, Check, X, Loader2, PlusCircle } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { API_BASE } from "@/lib/api";

const BACKEND = API_BASE;

async function fetchRegistry() {
  const res = await fetch(`${BACKEND}/api/registry`);
  if (!res.ok) throw new Error("Erreur");
  return res.json();
}

async function updateEntry(id: number, data: Record<string, string>) {
  const res = await fetch(`${BACKEND}/api/registry/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Erreur");
}

interface RegistryEntry {
  id: number;
  finalite: string;
  donnees: string;
  personnesConcernees: string;
  destinataires: string;
  conservation: string;
  securite: string;
}

function RegistryCard({ entry }: { entry: RegistryEntry }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ ...entry });

  const mutation = useMutation({
    mutationFn: () =>
      updateEntry(entry.id, {
        finalite: draft.finalite,
        donnees: draft.donnees,
        personnesConcernees: draft.personnesConcernees,
        destinataires: draft.destinataires,
        conservation: draft.conservation,
        securite: draft.securite,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["registry"] });
      setEditing(false);
    },
  });

  const fields: { key: keyof RegistryEntry; label: string }[] = [
    { key: "donnees", label: "Catégories de données" },
    { key: "personnesConcernees", label: "Personnes concernées" },
    { key: "destinataires", label: "Destinataires" },
    { key: "conservation", label: "Durée de conservation" },
    { key: "securite", label: "Mesures de sécurité" },
  ];

  return (
    <div
      style={{
        borderRadius: 12,
        border: "1px solid hsl(240 6% 88%)",
        background: "#fff",
        overflow: "hidden",
        marginBottom: 12,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 16px",
          background: "hsl(240 5% 98%)",
          borderBottom: "1px solid hsl(240 6% 92%)",
        }}
      >
        {editing ? (
          <input
            value={draft.finalite}
            onChange={(e) => setDraft((d) => ({ ...d, finalite: e.target.value }))}
            style={{
              fontFamily: "Space Grotesk, sans-serif",
              fontSize: 14,
              fontWeight: 600,
              flex: 1,
              border: "1px solid hsl(245 58% 51% / 0.4)",
              borderRadius: 6,
              padding: "4px 8px",
              outline: "none",
            }}
          />
        ) : (
          <span style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 14, fontWeight: 600, color: "hsl(240 10% 10%)" }}>
            {entry.finalite}
          </span>
        )}
        <div style={{ display: "flex", gap: 6, marginLeft: 10 }}>
          {editing ? (
            <>
              <button
                onClick={() => mutation.mutate()}
                style={{
                  display: "flex", alignItems: "center", gap: 4,
                  padding: "5px 10px", borderRadius: 7,
                  background: "hsl(142 72% 30%)", color: "#fff",
                  border: "none", cursor: "pointer", fontSize: 11,
                  fontFamily: "IBM Plex Mono, monospace",
                }}
              >
                {mutation.isPending ? <Loader2 width={10} height={10} className="animate-spin" /> : <Check width={10} height={10} />}
                Enregistrer
              </button>
              <button
                onClick={() => { setDraft({ ...entry }); setEditing(false); }}
                style={{
                  display: "flex", alignItems: "center", gap: 4,
                  padding: "5px 10px", borderRadius: 7,
                  background: "transparent", color: "hsl(240 5% 50%)",
                  border: "1px solid hsl(240 6% 88%)", cursor: "pointer", fontSize: 11,
                  fontFamily: "IBM Plex Mono, monospace",
                }}
              >
                <X width={10} height={10} /> Annuler
              </button>
            </>
          ) : (
            <button
              onClick={() => setEditing(true)}
              style={{
                display: "flex", alignItems: "center", gap: 4,
                padding: "5px 10px", borderRadius: 7,
                background: "transparent", color: "hsl(245 58% 51%)",
                border: "1px solid hsl(245 58% 51% / 0.3)", cursor: "pointer", fontSize: 11,
                fontFamily: "IBM Plex Mono, monospace",
              }}
            >
              <Edit3 width={10} height={10} /> Modifier
            </button>
          )}
        </div>
      </div>
      <div style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
        {fields.map(({ key, label }) => (
          <div key={key} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <span
              style={{
                fontFamily: "IBM Plex Mono, monospace",
                fontSize: 10,
                color: "hsl(240 5% 50%)",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                minWidth: 170,
                paddingTop: 2,
                flexShrink: 0,
              }}
            >
              {label}
            </span>
            {editing ? (
              <textarea
                value={draft[key] as string}
                onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                rows={2}
                style={{
                  flex: 1, fontFamily: "IBM Plex Mono, monospace", fontSize: 11,
                  color: "hsl(240 10% 15%)", border: "1px solid hsl(240 6% 88%)",
                  borderRadius: 6, padding: "4px 8px", resize: "vertical", outline: "none",
                }}
              />
            ) : (
              <span style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 11, color: "hsl(240 10% 20%)", lineHeight: 1.5 }}>
                {entry[key] as string}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ProcessingRegistryPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["registry"],
    queryFn: fetchRegistry,
  });

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <AppHeader />
      <main style={{ flex: 1, maxWidth: 900, margin: "0 auto", width: "100%", padding: "24px 20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
          <div
            style={{
              width: 36, height: 36, borderRadius: 10,
              background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            <BookOpen width={16} height={16} style={{ color: "hsl(245 58% 51%)" }} />
          </div>
          <div>
            <h1 style={{ fontFamily: "Space Grotesk, sans-serif", fontSize: 18, fontWeight: 700, color: "hsl(240 10% 10%)" }}>
              Registre des traitements
            </h1>
            <p style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: "hsl(240 5% 55%)", marginTop: 2 }}>
              Art. 30 RGPD — pré-rempli automatiquement · modifiable
            </p>
          </div>
        </div>

        {isLoading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
            <Loader2 width={20} height={20} className="animate-spin" style={{ color: "hsl(245 58% 51%)" }} />
          </div>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {(data || []).map((entry: RegistryEntry) => (
              <RegistryCard key={entry.id} entry={entry} />
            ))}
          </motion.div>
        )}

        <div
          style={{
            marginTop: 16,
            padding: "12px 16px",
            borderRadius: 10,
            background: "hsl(245 58% 51% / 0.05)",
            border: "1px solid hsl(245 58% 51% / 0.15)",
            fontFamily: "IBM Plex Mono, monospace",
            fontSize: 10,
            color: "hsl(245 58% 40%)",
            lineHeight: 1.6,
          }}
        >
          Ce registre est un outil d'aide à la conformité RGPD. BioLens ne certifie pas la conformité — la responsabilité juridique reste celle du responsable de traitement.
        </div>
      </main>
    </div>
  );
}
