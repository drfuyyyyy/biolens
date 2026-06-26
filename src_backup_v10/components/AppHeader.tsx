import { motion } from "framer-motion";
import { Users, Home, Footprints } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";

const AppHeader = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const timeStr = currentTime.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const dateStr = currentTime.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });

  const navItems = [
    { path: "/", label: "Analyse", icon: Home },
    { path: "/patients", label: "Patients", icon: Users },
    { path: "/ortheses", label: "Ortheses", icon: Footprints },
  ];

  const INDIGO = "hsl(245 58% 51%)";
  const BORDER = "hsl(240 6% 88%)";
  const TEXT = "hsl(240 10% 10%)";
  const MUTED = "hsl(240 5% 50%)";

  return (
    <motion.header
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="sticky top-0 z-50"
      style={{
        background: scrolled ? "rgba(250,250,251,0.97)" : "#ffffff",
        borderBottom: `1px solid ${BORDER}`,
        boxShadow: scrolled ? "0 2px 12px -4px rgba(99,102,241,0.1)" : "none",
        backdropFilter: "blur(16px)",
      }}
    >
      <div className="max-w-[1400px] mx-auto px-5 h-14 flex items-center gap-6">

        <button onClick={() => navigate("/")} className="flex items-center gap-2.5 group flex-shrink-0">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)" }}>
            <svg viewBox="0 0 24 24" fill="none" width="20" height="20">
              <circle cx="12" cy="5" r="2" fill={INDIGO} />
              <path d="M12 7v7M8.5 10h7M12 14l-3 5M12 14l3 5" stroke={INDIGO} strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="8.5" cy="10" r="1" fill="hsl(245 58% 68%)" />
              <circle cx="15.5" cy="10" r="1" fill="hsl(245 58% 68%)" />
              <circle cx="12" cy="14" r="1" fill="hsl(245 58% 68%)" />
            </svg>
          </div>
          <div>
            <div style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 600, fontSize: 14, color: TEXT, lineHeight: 1 }}>
              BioLens <span style={{ color: INDIGO }}>AI</span>
            </div>
            <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: MUTED, lineHeight: 1, marginTop: 3 }}>
              Analyse posturale clinique
            </div>
          </div>
        </button>

        <div style={{ width: 1, height: 24, background: BORDER, flexShrink: 0 }} />

        <nav style={{ display: "flex", gap: 4 }}>
          {navItems.map(({ path, label, icon: Icon }) => {
            const active = path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);
            return (
              <button key={path} onClick={() => navigate(path)}
                style={{
                  display: "flex", alignItems: "center", gap: 6,
                  padding: "6px 12px", borderRadius: 8,
                  fontSize: 12, fontWeight: 500, cursor: "pointer",
                  background: active ? "rgba(99,102,241,0.08)" : "transparent",
                  color: active ? "hsl(245 58% 45%)" : MUTED,
                  border: `1px solid ${active ? "rgba(99,102,241,0.2)" : "transparent"}`,
                  transition: "all 0.15s",
                }}>
                <Icon width={14} height={14} />
                {label}
              </button>
            );
          })}
        </nav>

        <div style={{ flex: 1 }} />

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <span style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 12, fontWeight: 500, color: TEXT, fontVariantNumeric: "tabular-nums" }}>{timeStr}</span>
            <span style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: MUTED }}>{dateStr}</span>
          </div>

          <div style={{ width: 1, height: 24, background: BORDER }} />

          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 10px", borderRadius: 8, background: "rgba(22,163,74,0.07)", border: "1px solid rgba(22,163,74,0.18)" }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#16a34a" }} />
            <span style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, fontWeight: 500, color: "#15803d" }}>IA Active</span>
          </div>

          <div style={{ padding: "4px 8px", borderRadius: 6, background: "hsl(240 5% 94%)", border: `1px solid ${BORDER}` }}>
            <span style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: MUTED }}>v2.0</span>
          </div>
        </div>
      </div>
    </motion.header>
  );
};

export default AppHeader;
