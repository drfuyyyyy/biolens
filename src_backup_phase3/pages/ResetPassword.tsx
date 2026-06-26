import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Activity, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

const ResetPassword = () => {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.includes("type=recovery")) {
      toast.error("Lien de réinitialisation invalide");
      navigate("/auth");
    }
  }, []);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) { toast.error("Les mots de passe ne correspondent pas"); return; }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) { toast.error(error.message); } else { toast.success("Mot de passe mis à jour !"); navigate("/"); }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <div className="text-center mb-8">
          <Activity className="w-10 h-10 text-primary mx-auto mb-3" />
          <h1 className="text-xl font-display tracking-wider text-foreground">Nouveau mot de passe</h1>
        </div>
        <div className="glass-panel glow-border rounded-xl p-6">
          <form onSubmit={handleReset} className="space-y-4">
            <div>
              <label className="data-label block mb-1">Nouveau mot de passe</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6}
                className="w-full px-3 py-2 rounded-lg bg-muted/50 border border-border text-foreground font-body text-sm focus:outline-none focus:border-primary" />
            </div>
            <div>
              <label className="data-label block mb-1">Confirmer</label>
              <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={6}
                className="w-full px-3 py-2 rounded-lg bg-muted/50 border border-border text-foreground font-body text-sm focus:outline-none focus:border-primary" />
            </div>
            <button type="submit" disabled={loading}
              className="w-full py-3 rounded-lg font-display text-sm tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 transition-all glow-border">
              {loading ? "Mise à jour..." : "Mettre à jour le mot de passe"}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
};

export default ResetPassword;
