import { useEffect, useState } from "react";

const BACKEND_URL = "http://127.0.0.1:8000";

interface PSIdentity {
  rpps: string;
  nom: string;
  prenom: string;
  code_postal: string;
  exp: number;
}

export function usePSCSession() {
  const [identity, setIdentity] = useState<PSIdentity | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("biolens_token");
    if (!token) {
      setLoading(false);
      return;
    }

    fetch(`${BACKEND_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => setIdentity(data))
      .catch(() => setIdentity(null))
      .finally(() => setLoading(false));
  }, []);

  const login = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/auth/login`);
      if (response.redirected) {
        window.location.href = response.url;
        return;
      }
      const data = await response.json();
      if (data.token) {
        localStorage.setItem("biolens_token", data.token);
        const me = await fetch(`${BACKEND_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${data.token}` },
        });
        if (!me.ok) throw new Error("Token invalide");
        setIdentity(await me.json());
      }
    } catch {
      localStorage.removeItem("biolens_token");
      alert("Connexion e-CPS impossible. Vérifiez que le backend tourne sur le port 8000.");
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    const token = localStorage.getItem("biolens_token");
    await fetch(`${BACKEND_URL}/auth/logout`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    }).catch(() => undefined);
    localStorage.removeItem("biolens_token");
    setIdentity(null);
  };

  return { identity, loading, login, logout };
}
