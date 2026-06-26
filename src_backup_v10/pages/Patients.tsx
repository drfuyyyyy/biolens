import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Search, User, X, Users, Activity, Footprints, Filter } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import AppHeader from "@/components/AppHeader";
import { PatientCard, PatientCardSkeleton, EmptyState, SectionHeader } from "@/components/ClinicalComponents";

interface Patient {
  id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  gender: string;
  height_cm: number | null;
  weight_kg: number | null;
  shoe_size: string | null;
  sport_activity: string;
  medical_history: string;
  notes: string;
  created_at: string;
  analysis_count?: number;
  last_analysis?: string | null;
}

const inputCls = "input-clinical";
const labelCls = "data-label block mb-1.5";

const Patients = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const emptyForm = {
    first_name: "", last_name: "", date_of_birth: "", gender: "non_specifie",
    height_cm: "", weight_kg: "", shoe_size: "", sport_activity: "", medical_history: "", notes: "",
  };
  const [form, setForm] = useState(emptyForm);

  useEffect(() => { if (user) fetchPatients(); }, [user]);

  const fetchPatients = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("patients")
      .select("*, analyses(id, analysis_date)")
      .order("created_at", { ascending: false });

    if (error) { toast.error("Erreur chargement patients"); setLoading(false); return; }

    const enriched = (data || []).map((p: any) => ({
      ...p,
      analysis_count: p.analyses?.length ?? 0,
      last_analysis: p.analyses?.sort((a: any, b: any) =>
        new Date(b.analysis_date).getTime() - new Date(a.analysis_date).getTime()
      )[0]?.analysis_date ?? null,
    }));

    setPatients(enriched);
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);

    const payload = {
      practitioner_id: user.id,
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      date_of_birth: form.date_of_birth || null,
      gender: form.gender,
      height_cm: form.height_cm ? parseFloat(form.height_cm) : null,
      weight_kg: form.weight_kg ? parseFloat(form.weight_kg) : null,
      shoe_size: form.shoe_size || null,
      sport_activity: form.sport_activity,
      medical_history: form.medical_history,
      notes: form.notes,
    };

    const { error } = editingPatient
      ? await supabase.from("patients").update(payload).eq("id", editingPatient.id)
      : await supabase.from("patients").insert(payload);

    setSubmitting(false);
    if (error) { toast.error("Erreur lors de l'enregistrement"); return; }

    toast.success(editingPatient ? "Patient mis à jour" : "Patient créé avec succès");
    setShowForm(false);
    setEditingPatient(null);
    setForm(emptyForm);
    fetchPatients();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Supprimer ce patient et toutes ses analyses ?")) return;
    const { error } = await supabase.from("patients").delete().eq("id", id);
    if (error) { toast.error("Erreur suppression"); return; }
    toast.success("Patient supprimé");
    fetchPatients();
  };

  const handleEdit = (p: Patient) => {
    setEditingPatient(p);
    setForm({
      first_name: p.first_name, last_name: p.last_name,
      date_of_birth: p.date_of_birth || "", gender: p.gender,
      height_cm: p.height_cm?.toString() || "", weight_kg: p.weight_kg?.toString() || "",
      shoe_size: p.shoe_size || "", sport_activity: p.sport_activity,
      medical_history: p.medical_history, notes: p.notes,
    });
    setShowForm(true);
  };

  const filtered = patients.filter((p) =>
    `${p.first_name} ${p.last_name}`.toLowerCase().includes(search.toLowerCase())
  );

  const totalAnalyses = patients.reduce((s, p) => s + (p.analysis_count ?? 0), 0);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <AppHeader />

      <main className="flex-1 p-5 md:p-6 max-w-[1100px] mx-auto w-full">

        {/* === KPI ROW === */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { label: "Patients total",   value: patients.length,   icon: Users,    color: "hsl(var(--primary))" },
            { label: "Analyses réalisées", value: totalAnalyses,  icon: Activity, color: "hsl(var(--success))" },
            { label: "Sans analyse",     value: patients.filter(p => !p.analysis_count).length, icon: Footprints, color: "hsl(var(--warning))" },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="card-clinical rounded-xl px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: `${color}18`, border: `1px solid ${color}30` }}>
                <Icon className="w-4 h-4" style={{ color }} />
              </div>
              <div>
                <div className="font-display font-bold text-lg leading-none text-foreground">{value}</div>
                <div className="data-label mt-0.5">{label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* === BARRE DE RECHERCHE & ACTION === */}
        <div className="flex items-center gap-3 mb-5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par nom…"
              className={`${inputCls} pl-9`}
            />
          </div>
          <button
            onClick={() => { setShowForm(true); setEditingPatient(null); setForm(emptyForm); }}
            className="btn-primary flex-shrink-0"
          >
            <Plus className="w-4 h-4" />
            Nouveau patient
          </button>
        </div>

        {/* === LISTE === */}
        <SectionHeader
          title="Dossiers patients"
          subtitle={`${filtered.length} dossier${filtered.length > 1 ? "s" : ""}`}
          icon={Users}
        />

        {loading ? (
          <div className="flex flex-col gap-3">
            {[...Array(4)].map((_, i) => <PatientCardSkeleton key={i} />)}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={User}
            title={search ? "Aucun résultat" : "Aucun patient enregistré"}
            description={search ? "Essayez un autre nom ou prénom." : "Créez votre premier dossier patient pour commencer l'analyse posturale."}
            action={!search ? (
              <button onClick={() => setShowForm(true)} className="btn-primary">
                <Plus className="w-4 h-4" /> Créer un patient
              </button>
            ) : undefined}
          />
        ) : (
          <div className="flex flex-col gap-2.5">
            {filtered.map((p, i) => (
              <PatientCard
                key={p.id}
                id={p.id}
                firstName={p.first_name}
                lastName={p.last_name}
                dateOfBirth={p.date_of_birth}
                heightCm={p.height_cm}
                weightKg={p.weight_kg}
                shoeSize={p.shoe_size}
                sportActivity={p.sport_activity}
                lastAnalysis={p.last_analysis}
                analysisCount={p.analysis_count}
                onEdit={() => handleEdit(p)}
                onDelete={() => handleDelete(p.id)}
                onOpen={() => navigate(`/analysis/${p.id}`)}
                index={i}
              />
            ))}
          </div>
        )}
      </main>

      {/* === MODAL FORMULAIRE === */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 backdrop-blur-md p-4"
            onClick={(e) => { if (e.target === e.currentTarget) { setShowForm(false); setEditingPatient(null); } }}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0, y: 8 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.96, opacity: 0, y: 8 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="card-clinical rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto"
              style={{ boxShadow: "var(--shadow-elevated)" }}
            >
              {/* Header modal */}
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
                    <User className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-sm text-foreground leading-none">
                      {editingPatient ? "Modifier le dossier" : "Nouveau dossier patient"}
                    </h3>
                    <p className="data-label mt-0.5 leading-none">Informations cliniques</p>
                  </div>
                </div>
                <button
                  onClick={() => { setShowForm(false); setEditingPatient(null); }}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="divider-clinical mb-5" />

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Identité */}
                <div>
                  <p className="clinical-heading mb-3">Identité</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Prénom *</label>
                      <input required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} className={inputCls} placeholder="Jean" />
                    </div>
                    <div>
                      <label className={labelCls}>Nom *</label>
                      <input required value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} className={inputCls} placeholder="DUPONT" />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Date de naissance</label>
                    <input type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Genre</label>
                    <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}
                      className={inputCls} style={{ appearance: "none", backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23666' d='M6 8L1 3h10z'/%3E%3C/svg%3E\")", backgroundRepeat: "no-repeat", backgroundPosition: "right 0.75rem center" }}>
                      <option value="non_specifie">Non spécifié</option>
                      <option value="homme">Homme</option>
                      <option value="femme">Femme</option>
                    </select>
                  </div>
                </div>

                <div className="divider-clinical" />

                {/* Morphologie */}
                <div>
                  <p className="clinical-heading mb-3">Morphologie</p>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Taille (cm)</label>
                      <input type="number" step="0.1" value={form.height_cm} onChange={(e) => setForm({ ...form, height_cm: e.target.value })} className={inputCls} placeholder="175" />
                    </div>
                    <div>
                      <label className={labelCls}>Poids (kg)</label>
                      <input type="number" step="0.1" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} className={inputCls} placeholder="70" />
                    </div>
                    <div>
                      <label className={labelCls}>Pointure</label>
                      <input value={form.shoe_size} onChange={(e) => setForm({ ...form, shoe_size: e.target.value })} className={inputCls} placeholder="42" />
                    </div>
                  </div>
                </div>

                <div className="divider-clinical" />

                {/* Contexte */}
                <div>
                  <p className="clinical-heading mb-3">Contexte clinique</p>
                  <div className="space-y-3">
                    <div>
                      <label className={labelCls}>Activité sportive</label>
                      <input value={form.sport_activity} onChange={(e) => setForm({ ...form, sport_activity: e.target.value })} className={inputCls} placeholder="Course à pied, natation, football…" />
                    </div>
                    <div>
                      <label className={labelCls}>Antécédents médicaux</label>
                      <textarea value={form.medical_history} onChange={(e) => setForm({ ...form, medical_history: e.target.value })} rows={2}
                        className={`${inputCls} resize-none`} placeholder="Entorses, fractures, chirurgies…" />
                    </div>
                    <div>
                      <label className={labelCls}>Notes praticien</label>
                      <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2}
                        className={`${inputCls} resize-none`} placeholder="Observations, motif de consultation…" />
                    </div>
                  </div>
                </div>

                <div className="divider-clinical" />

                <button type="submit" disabled={submitting} className="btn-primary w-full justify-center py-2.5">
                  {submitting ? (
                    <span className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      Enregistrement…
                    </span>
                  ) : editingPatient ? "Mettre à jour le dossier" : "Créer le dossier"}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Patients;
