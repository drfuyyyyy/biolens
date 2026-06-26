// ════════════════════════════════════════════════════════════════
// UI PRIMITIVES — Composants réutilisables partout dans l'app
// Tous les styles viennent de theme/tokens pour cohérence
// ════════════════════════════════════════════════════════════════

import React from "react";
import { TOKENS, RADIUS, SPACING, FONT } from "../../theme/tokens";

// ── Card — conteneur standard ────────────────────────────────
export const Card: React.FC<React.PropsWithChildren<{ style?: React.CSSProperties }>> = ({ children, style }) => (
  <div style={{
    background: TOKENS.card,
    border: `1px solid ${TOKENS.border}`,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    ...style,
  }}>
    {children}
  </div>
);

// ── Tab — onglet de navigation ───────────────────────────────
export const Tab: React.FC<{
  id: string;
  label: string;
  icon?: string;
  active: boolean;
  onClick: () => void;
}> = ({ label, icon, active, onClick }) => (
  <button
    onClick={onClick}
    style={{
      padding: "8px 14px",
      borderRadius: RADIUS.md,
      fontSize: FONT.size.sm,
      fontFamily: FONT.mono,
      fontWeight: FONT.weight.bold,
      background: active ? TOKENS.accent + "20" : "transparent",
      color: active ? TOKENS.accent : TOKENS.muted,
      border: `1px solid ${active ? TOKENS.accent : TOKENS.border}`,
      cursor: "pointer",
      display: "flex",
      alignItems: "center",
      gap: 6,
      whiteSpace: "nowrap" as const,
    }}>
    {icon && <span>{icon}</span>}
    {label}
  </button>
);

// ── Slider — contrôle numérique avec label et unité ──────────
export const Slider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  color?: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step = 0.5, unit = "mm", color = TOKENS.accent, onChange }) => (
  <div style={{ marginBottom: SPACING.sm }}>
    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
      <span style={{ fontSize: FONT.size.xs, color: TOKENS.muted, fontFamily: FONT.mono }}>
        {label}
      </span>
      <span style={{
        fontSize: FONT.size.sm,
        fontWeight: FONT.weight.bold,
        color: value !== 0 ? color : TOKENS.muted,
        fontFamily: FONT.mono,
      }}>
        {value > 0 ? "+" : ""}{value}{unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={e => onChange(+e.target.value)}
      style={{ width: "100%", accentColor: color }}
    />
  </div>
);

// ── Toggle — switch on/off ───────────────────────────────────
export const Toggle: React.FC<{
  label: string;
  value: boolean;
  color?: string;
  onChange: (v: boolean) => void;
}> = ({ label, value, color = TOKENS.accent, onChange }) => (
  <div
    onClick={() => onChange(!value)}
    style={{
      display: "flex",
      alignItems: "center",
      gap: 8,
      cursor: "pointer",
      padding: "6px 10px",
      borderRadius: RADIUS.md,
      userSelect: "none" as const,
      background: value ? color + "18" : "transparent",
      border: `1px solid ${value ? color : TOKENS.border}`,
      transition: "all 0.15s",
    }}>
    <div style={{
      width: 28,
      height: 16,
      borderRadius: 8,
      background: value ? color : TOKENS.border,
      position: "relative" as const,
      transition: "background 0.2s",
      flexShrink: 0,
    }}>
      <div style={{
        position: "absolute" as const,
        top: 2,
        left: value ? 12 : 2,
        width: 12,
        height: 12,
        borderRadius: "50%",
        background: TOKENS.white,
        transition: "left 0.2s",
      }} />
    </div>
    <span style={{
      fontSize: FONT.size.sm,
      fontFamily: FONT.mono,
      color: value ? color : TOKENS.muted,
      fontWeight: value ? FONT.weight.bold : FONT.weight.regular,
    }}>
      {label}
    </span>
  </div>
);

// ── Button — bouton principal avec variants ──────────────────
export const Button: React.FC<React.PropsWithChildren<{
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "success" | "danger";
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  style?: React.CSSProperties;
}>> = ({ children, onClick, variant = "primary", size = "md", disabled, style }) => {
  const colors = {
    primary:   { bg: TOKENS.accent, fg: TOKENS.white, border: TOKENS.accent },
    secondary: { bg: TOKENS.accent + "20", fg: TOKENS.accent, border: TOKENS.accent + "50" },
    ghost:     { bg: "transparent", fg: TOKENS.text, border: TOKENS.border },
    success:   { bg: TOKENS.green, fg: TOKENS.white, border: TOKENS.green },
    danger:    { bg: TOKENS.red + "20", fg: TOKENS.red, border: TOKENS.red + "50" },
  };
  const sizes = {
    sm: { padding: "5px 10px", fontSize: FONT.size.xs },
    md: { padding: "8px 14px", fontSize: FONT.size.sm },
    lg: { padding: "12px 20px", fontSize: FONT.size.md },
  };
  const c = colors[variant];
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: sizes[size].padding,
        fontSize: sizes[size].fontSize,
        fontFamily: FONT.mono,
        fontWeight: FONT.weight.bold,
        background: disabled ? TOKENS.border : c.bg,
        color: disabled ? TOKENS.muted : c.fg,
        border: `1px solid ${disabled ? TOKENS.border : c.border}`,
        borderRadius: RADIUS.md,
        cursor: disabled ? "not-allowed" : "pointer",
        transition: "all 0.15s",
        ...style,
      }}>
      {children}
    </button>
  );
};

// ── SectionTitle — titre de section ──────────────────────────
export const SectionTitle: React.FC<{ color?: string; children: React.ReactNode }> = ({ color = TOKENS.accent, children }) => (
  <div style={{
    fontSize: FONT.size.base,
    fontWeight: FONT.weight.bold,
    color,
    fontFamily: FONT.mono,
    marginBottom: SPACING.md,
    paddingBottom: SPACING.xs,
    borderBottom: `1px solid ${TOKENS.border}`,
  }}>
    {children}
  </div>
);
