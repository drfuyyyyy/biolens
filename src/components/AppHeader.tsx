import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { Search, X, User, Footprints } from "lucide-react";
import { localPatients, type LocalPatient } from "@/lib/localDb";
import BiolJar from "./BiolOrb";

// ── Icônes SVG ────────────────────────────────────────────────────────────────

const IconHome = () => (
  <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 1024 1024" height="1.15em" width="1.15em" xmlns="http://www.w3.org/2000/svg">
    <path d="M946.5 505L560.1 118.8l-25.9-25.9a31.5 31.5 0 0 0-44.4 0L77.5 505a63.9 63.9 0 0 0-18.8 46c.4 35.2 29.7 63.3 64.9 63.3h42.5V940h691.8V614.3h43.4c17.1 0 33.2-6.7 45.3-18.8a63.6 63.6 0 0 0 18.7-45.3c0-17-6.7-33.1-18.8-45.2zM568 868H456V664h112v204zm217.9-325.7V868H632V640c0-22.1-17.9-40-40-40H432c-22.1 0-40 17.9-40 40v228H238.1V542.3h-96l370-369.7 23.1 23.1L882 542.3h-96.1z" />
  </svg>
);

const IconPatients = () => (
  <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" height="1.15em" width="1.15em" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2.5a5.5 5.5 0 0 1 3.096 10.047 9.005 9.005 0 0 1 5.9 8.181.75.75 0 1 1-1.499.044 7.5 7.5 0 0 0-14.993 0 .75.75 0 0 1-1.5-.045 9.005 9.005 0 0 1 5.9-8.18A5.5 5.5 0 0 1 12 2.5ZM8 8a4 4 0 1 0 8 0 4 4 0 0 0-8 0Z" />
  </svg>
);

const IconPlanning = () => (
  <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" height="1.15em" width="1.15em" xmlns="http://www.w3.org/2000/svg">
    <path fillRule="evenodd" d="M6.75 2.25A.75.75 0 0 1 7.5 3v1.5h9V3A.75.75 0 0 1 18 3v1.5h.75a3 3 0 0 1 3 3v11.25a3 3 0 0 1-3 3H5.25a3 3 0 0 1-3-3V7.5a3 3 0 0 1 3-3H6V3a.75.75 0 0 1 .75-.75Zm13.5 9a1.5 1.5 0 0 0-1.5-1.5H5.25a1.5 1.5 0 0 0-1.5 1.5v7.5a1.5 1.5 0 0 0 1.5 1.5h13.5a1.5 1.5 0 0 0 1.5-1.5v-7.5Z" clipRule="evenodd" />
  </svg>
);

const IconGestion = () => (
  <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" height="1.15em" width="1.15em" xmlns="http://www.w3.org/2000/svg">
    <path fillRule="evenodd" d="M11.078 2.25c-.917 0-1.699.663-1.85 1.567L9.05 4.889c-.02.12-.115.26-.297.348a7.493 7.493 0 0 0-.986.57c-.166.115-.334.126-.45.083L6.3 5.508a1.875 1.875 0 0 0-2.282.819l-.922 1.597a1.875 1.875 0 0 0 .432 2.385l.84.692c.095.078.17.229.154.43a7.598 7.598 0 0 0 0 1.139c.015.2-.059.352-.153.43l-.841.692a1.875 1.875 0 0 0-.432 2.385l.922 1.597a1.875 1.875 0 0 0 2.282.818l1.019-.382c.115-.043.283-.031.45.082.312.214.641.405.985.57.182.088.277.228.297.35l.178 1.071c.151.904.933 1.567 1.85 1.567h1.844c.916 0 1.699-.663 1.85-1.567l.178-1.072c.02-.12.114-.26.297-.349.344-.165.673-.356.985-.57.167-.114.335-.125.45-.082l1.02.382a1.875 1.875 0 0 0 2.28-.819l.923-1.597a1.875 1.875 0 0 0-.432-2.385l-.84-.692c-.095-.078-.17-.229-.154-.43a7.614 7.614 0 0 0 0-1.139c-.016-.2.059-.352.153-.43l.84-.692c.708-.582.891-1.59.433-2.385l-.922-1.597a1.875 1.875 0 0 0-2.282-.818l-1.02.382c-.114.043-.282.031-.449-.083a7.49 7.49 0 0 0-.985-.57c-.183-.087-.277-.227-.297-.348l-.179-1.072a1.875 1.875 0 0 0-1.85-1.567h-1.843ZM12 15.75a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5Z" clipRule="evenodd" />
  </svg>
);

const IconToken = () => (
  <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" height="1.15em" width="1.15em" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm.75 14.5v.75a.75.75 0 0 1-1.5 0v-.75a3.75 3.75 0 0 1-3.75-3.75.75.75 0 0 1 1.5 0 2.25 2.25 0 0 0 2.25 2.25h1.5a2.25 2.25 0 0 0 0-4.5h-1.5a3.75 3.75 0 0 1 0-7.5V7a.75.75 0 0 1 1.5 0v-.75a3.75 3.75 0 0 1 3.75 3.75.75.75 0 0 1-1.5 0 2.25 2.25 0 0 0-2.25-2.25h-1.5a2.25 2.25 0 0 0 0 4.5h1.5a3.75 3.75 0 0 1 0 7.5z" />
  </svg>
);

const IconForum = () => (
  <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" height="1.15em" width="1.15em" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 3C6.477 3 2 6.925 2 11.5c0 2.274.95 4.344 2.5 5.874V21l4.144-2.303A11.3 11.3 0 0 0 12 19c5.523 0 10-3.925 10-8.5S17.523 3 12 3zm1 11H7v-2h6v2zm4-4H7V8h10v2z"/>
  </svg>
);

const IconOrthese = () => <Footprints size={18} strokeWidth={2} />;

const NAV_ITEMS = [
  { path: "/",            Icon: IconHome,     label: "Accueil",  color: "#6366f1", exact: true  },
  { path: "/patients",    Icon: IconPatients, label: "Dossiers", color: "#10b981", exact: false },
  { path: "/biolens-v2",  Icon: IconOrthese,  label: "Orthèses", color: "#14b8a6", exact: false },
  { path: "/soins",       Icon: IconPlanning, label: "Planning", color: "#f43f5e", exact: false },
  { path: "/forum",    Icon: IconForum,    label: "Forum",    color: "#f59e0b", exact: false },
  { path: "/token",    Icon: IconToken,    label: "BIOL",     color: "#a78bfa", exact: false },
  { path: "/gestion",  Icon: IconGestion,  label: "Gestion",  color: "#64748b", exact: false },
];

const SPRING = { type: "spring" as const, stiffness: 500, damping: 35, mass: 0.6 };

// ── Recherche globale ─────────────────────────────────────────────────────────

function SearchOverlay({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LocalPatient[]>([]);
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  useEffect(() => {
    const q = query.trim().toLowerCase();
    if (!q) { setResults([]); return; }
    const all = localPatients.list();
    setResults(
      all
        .filter((p) => `${p.first_name} ${p.last_name}`.toLowerCase().includes(q))
        .slice(0, 7)
    );
    setSelected(0);
  }, [query]);

  const go = (p: LocalPatient) => { navigate(`/patients/${p.id}`); onClose(); };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSelected((s) => Math.min(s + 1, results.length - 1)); }
    if (e.key === "ArrowUp")   { e.preventDefault(); setSelected((s) => Math.max(s - 1, 0)); }
    if (e.key === "Enter" && results[selected]) go(results[selected]);
    if (e.key === "Escape") onClose();
  };

  const age = (dob: string | null) => {
    if (!dob) return null;
    return new Date().getFullYear() - new Date(dob).getFullYear();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 400,
        background: "rgba(15,23,42,0.55)",
        backdropFilter: "blur(4px)",
        display: "flex", alignItems: "flex-start", justifyContent: "center",
        paddingTop: 72,
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: -12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.97 }}
        transition={SPRING}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(520px, calc(100vw - 32px))",
          background: "#fff",
          borderRadius: 18,
          boxShadow: "0 24px 64px -8px rgba(15,23,42,0.28), 0 0 0 1px rgba(0,0,0,0.06)",
          overflow: "hidden",
        }}
      >
        {/* Champ de recherche */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 16px", borderBottom: "1px solid hsl(240 6% 91%)" }}>
          <Search size={16} color="hsl(240 5% 52%)" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Rechercher un patient..."
            style={{
              flex: 1, border: "none", outline: "none",
              fontSize: 15, color: "hsl(240 5% 12%)",
              fontFamily: "'Inter', system-ui, sans-serif",
              background: "transparent",
            }}
          />
          {query && (
            <button onClick={() => setQuery("")} style={{ border: "none", background: "none", cursor: "pointer", color: "hsl(240 5% 55%)", display: "flex" }}>
              <X size={14} />
            </button>
          )}
        </div>

        {/* Résultats */}
        {results.length > 0 && (
          <div style={{ maxHeight: 320, overflowY: "auto" }}>
            {results.map((p, i) => (
              <button
                key={p.id}
                onClick={() => go(p)}
                style={{
                  width: "100%", display: "flex", alignItems: "center", gap: 12,
                  padding: "11px 16px", border: "none", cursor: "pointer", textAlign: "left",
                  background: i === selected ? "hsl(245 58% 51% / 0.07)" : "transparent",
                  borderLeft: i === selected ? "3px solid #6366f1" : "3px solid transparent",
                  transition: "background 0.1s",
                }}
                onMouseEnter={() => setSelected(i)}
              >
                <div style={{
                  width: 34, height: 34, borderRadius: "50%", flexShrink: 0,
                  background: "hsl(245 58% 51% / 0.1)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  color: "#6366f1",
                }}>
                  <User size={15} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "hsl(240 5% 12%)", fontFamily: "'Inter', sans-serif" }}>
                    {p.first_name} {p.last_name}
                  </div>
                  {(p.date_of_birth || p.sport_activity) && (
                    <div style={{ fontSize: 11, color: "hsl(240 5% 52%)", fontFamily: "'Inter', sans-serif", marginTop: 1 }}>
                      {age(p.date_of_birth) && `${age(p.date_of_birth)} ans`}
                      {age(p.date_of_birth) && p.sport_activity && " · "}
                      {p.sport_activity}
                    </div>
                  )}
                </div>
                <span style={{ fontSize: 10, color: "hsl(240 5% 60%)", fontFamily: "'Inter', sans-serif" }}>↵</span>
              </button>
            ))}
          </div>
        )}

        {query && results.length === 0 && (
          <div style={{ padding: "24px 16px", textAlign: "center", color: "hsl(240 5% 52%)", fontSize: 13, fontFamily: "'Inter', sans-serif" }}>
            Aucun patient trouvé pour « {query} »
          </div>
        )}

        {!query && (
          <div style={{ padding: "16px", color: "hsl(240 5% 60%)", fontSize: 12, fontFamily: "'Inter', sans-serif" }}>
            Tapez le nom d'un patient · <kbd style={{ background: "hsl(240 6% 94%)", padding: "1px 5px", borderRadius: 4, fontSize: 11 }}>↑↓</kbd> pour naviguer · <kbd style={{ background: "hsl(240 6% 94%)", padding: "1px 5px", borderRadius: 4, fontSize: 11 }}>↵</kbd> pour ouvrir
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

// ── Composant principal ───────────────────────────────────────────────────────

const AppHeader = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);

  const activeIndex = NAV_ITEMS.findIndex((item) =>
    item.exact ? location.pathname === item.path : location.pathname.startsWith(item.path)
  );

  // Raccourci clavier ⌘K / Ctrl+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") { e.preventDefault(); setSearchOpen(true); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <>
      <AnimatePresence>
        {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}
      </AnimatePresence>

      {/* Bocal BIOL — widget flottant en bas à droite (n'empiète sur aucun
          en-tête/bouton de page ; passe sous les fenêtres modales). */}
      <div style={{
        position: "fixed", bottom: 20, right: 20,
        zIndex: 40,
        display: "flex", flexDirection: "column", alignItems: "center",
        pointerEvents: "auto",
      }}>
        <BiolJar />
      </div>

      <div
        style={{
          position: "fixed", top: 16, left: "50%", transform: "translateX(-50%)",
          zIndex: 200, display: "flex", alignItems: "center", gap: 2,
          padding: "4px 5px",
          background: "rgba(255,255,255,0.88)",
          backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)",
          borderRadius: 18,
          boxShadow: "0 4px 24px -2px rgba(15,23,42,0.14), 0 0 0 1px rgba(0,0,0,0.06)",
        }}
      >
        {/* Logo */}
        <div style={{
          width: 34, height: 34, borderRadius: 12, flexShrink: 0,
          background: "linear-gradient(135deg,#6366f1,#4f46e5)",
          display: "flex", alignItems: "center", justifyContent: "center",
          marginRight: 3, boxShadow: "0 2px 8px #6366f155",
        }}>
          <svg viewBox="0 0 24 24" fill="none" width="16" height="16">
            <circle cx="12" cy="5" r="2" fill="white" />
            <path d="M12 7v7M8.5 10h7M12 14l-3 5M12 14l3 5" stroke="white" strokeWidth="1.7" strokeLinecap="round" />
            <circle cx="8.5" cy="10" r="1" fill="rgba(255,255,255,0.7)" />
            <circle cx="15.5" cy="10" r="1" fill="rgba(255,255,255,0.7)" />
            <circle cx="12" cy="14" r="1" fill="rgba(255,255,255,0.7)" />
          </svg>
        </div>

        <div style={{ width: 1, height: 20, background: "rgba(0,0,0,0.08)", marginRight: 3 }} />

        {/* Boutons nav */}
        {NAV_ITEMS.map((item, i) => {
          const isActive = i === activeIndex;
          return (
            <motion.button
              key={item.path}
              onClick={() => navigate(item.path)}
              whileTap={{ scale: 0.88 }}
              transition={SPRING}
              title={item.label}
              style={{
                position: "relative", height: 36, borderRadius: 12,
                border: "none", background: "transparent", cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center",
                gap: 6,
                paddingLeft:  isActive ? 14 : 9,
                paddingRight: isActive ? 14 : 9,
                color: isActive ? item.color : "hsl(240 5% 54%)",
                flexShrink: 0, overflow: "hidden",
              }}
            >
              {isActive && (
                <motion.div
                  layoutId="nav-pill"
                  transition={SPRING}
                  style={{
                    position: "absolute", inset: 0, borderRadius: 12,
                    background: `${item.color}15`,
                    border: `1.5px solid ${item.color}28`,
                  }}
                />
              )}
              <span style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", flexShrink: 0 }}>
                <item.Icon />
              </span>
              <AnimatePresence mode="wait">
                {isActive && (
                  <motion.span
                    key="label"
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: "auto" }}
                    exit={{ opacity: 0, width: 0 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                    style={{
                      position: "relative", zIndex: 1,
                      fontSize: 12, fontWeight: 700,
                      fontFamily: "'Inter', system-ui, sans-serif",
                      whiteSpace: "nowrap", overflow: "hidden",
                      color: item.color,
                    }}
                  >
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          );
        })}

        <div style={{ width: 1, height: 20, background: "rgba(0,0,0,0.08)", marginLeft: 3 }} />

        {/* Bouton recherche */}
        <motion.button
          onClick={() => setSearchOpen(true)}
          whileTap={{ scale: 0.88 }}
          title="Rechercher un patient (⌘K)"
          style={{
            width: 36, height: 36, borderRadius: 12,
            border: "none", background: "transparent",
            cursor: "pointer", display: "flex",
            alignItems: "center", justifyContent: "center",
            color: "hsl(240 5% 52%)",
            marginLeft: 1,
          }}
        >
          <Search size={15} />
        </motion.button>
      </div>

      <div style={{ height: 66 }} aria-hidden />
    </>
  );
};

export default AppHeader;
