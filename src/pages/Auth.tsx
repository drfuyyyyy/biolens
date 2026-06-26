import { useState } from "react";
import { motion } from "framer-motion";
import { Activity, LogIn, UserPlus, Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Connexion réussie !");
        navigate("/");
      } else {
        if (!fullName.trim()) {
          toast.error("Veuillez entrer votre nom complet.");
          setLoading(false);
          return;
        }
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        toast.success("Inscription réussie ! Vérifiez votre email pour confirmer votre compte.");
      }
    } catch (err: any) {
      const msg: string = err?.message ?? "";
      if (msg.includes("Load failed") || msg.includes("Failed to fetch") || msg.includes("NetworkError") || msg === "") {
        toast.error("Impossible de contacter le serveur — vérifiez votre connexion ou réactivez le projet Supabase.");
      } else {
        toast.error(msg || "Erreur d'authentification");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-primary/10 glow-border flex items-center justify-center">
            <Activity className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-2xl font-display tracking-wider glow-text">POSTURALYTICS</h1>
          <p className="text-sm font-mono text-muted-foreground mt-1">Plateforme d'Analyse Posturale Pro</p>
        </div>

        <div className="glass-panel glow-border rounded-xl p-6">
          <div className="flex gap-1 mb-6 bg-muted/30 rounded-lg p-1">
            <button
              onClick={() => setIsLogin(true)}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-sm font-mono transition-all
                ${isLogin ? "bg-primary/15 text-primary glow-border" : "text-muted-foreground"}`}
            >
              <LogIn className="w-4 h-4" />
              Connexion
            </button>
            <button
              onClick={() => setIsLogin(false)}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-sm font-mono transition-all
                ${!isLogin ? "bg-primary/15 text-primary glow-border" : "text-muted-foreground"}`}
            >
              <UserPlus className="w-4 h-4" />
              Inscription
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <label className="data-label block mb-1">Nom complet</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-muted/50 border border-border text-foreground font-body text-sm focus:outline-none focus:border-primary transition-colors"
                  placeholder="Dr. Jean Dupont"
                  required={!isLogin}
                />
              </div>
            )}

            <div>
              <label className="data-label block mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-muted/50 border border-border text-foreground font-body text-sm focus:outline-none focus:border-primary transition-colors"
                placeholder="praticien@cabinet.fr"
                required
              />
            </div>

            <div>
              <label className="data-label block mb-1">Mot de passe</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 pr-10 rounded-lg bg-muted/50 border border-border text-foreground font-body text-sm focus:outline-none focus:border-primary transition-colors"
                  placeholder="••••••••"
                  required
                  minLength={6}
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg font-display text-sm tracking-wider bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 transition-all glow-border pulse-glow"
            >
              {loading ? "Chargement..." : isLogin ? "Se connecter" : "S'inscrire"}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
};

export default Auth;
