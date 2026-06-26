import React from "react";

// Formes SVG reelles des elements de decoupe podologique
// ViewBox 0 0 60 80 - inspirees des decoupes reelles

export const FORMES_SVG: Record<string, React.FC<{ color: string; size?: number }>> = {

  "talonnette": ({ color, size = 48 }) => (
    <svg width={size} height={size} viewBox="0 0 60 40">
      <ellipse cx="30" cy="20" rx="26" ry="16" fill={color} opacity="0.9"/>
      <ellipse cx="30" cy="20" rx="18" ry="9" fill="white" opacity="0.2"/>
    </svg>
  ),

  "decharge-epine": ({ color, size = 48 }) => (
    <svg width={size} height={size} viewBox="0 0 60 40">
      <ellipse cx="30" cy="20" rx="26" ry="16" fill={color} opacity="0.9"/>
      <ellipse cx="30" cy="20" rx="10" ry="7" fill="white" opacity="0.5"/>
    </svg>
  ),

  "support-voute": ({ color, size = 48 }) => (
    <svg width={size} height={size} viewBox="0 0 40 70">
      <path d="M8 65 Q6 45 10 30 Q14 15 20 8 Q26 15 30 30 Q34 45 32 65 Q26 68 20 68 Q14 68 8 65 Z" fill={color} opacity="0.9"/>
      <path d="M12 60 Q11 45 14 32 Q17 20 20 14 Q23 20 26 32 Q29 45 28 60" fill="white" opacity="0.15"/>
    </svg>
  ),

  "voute-dynamique": ({ color, size = 48 }) => (
    <svg width={size} height={size} viewBox="0 0 40 70">
      <path d="M10 65 Q8 45 12 28 Q16 12 20 6 Q24 12 28 28 Q32 45 30 65 Q25 69 20 69 Q15 69 10 65 Z" fill={color} opacity="0.9"/>
      <path d="M14 55 Q13 42 16 30 Q18 20 20 15" stroke="white" strokeWidth="2" fill="none" opacity="0.4" strokeDasharray="3 2"/>
    </svg>
  ),

  "coin-pro-post": ({ color, size = 48 }) => (
    <svg width={size} height={size} viewBox="0 0 60 50">
      <path d="M5 45 L55 45 L55 30 Q55 10 30 5 Q10 10 5 30 Z" fill={color} opacity="0.9"/>
      <path d="M10 40 L50 40 L50 32 Q50 18 30 14" stroke="white" strokeWidth="1.5" fill="none" opacity="0.3"/>
    </svg>
  ),

  "coin-supi-post": ({ color, size = 48 }) => (
    <svg width={size} height={size} viewBox="0 0 60 50">
      <path d="M5 45 L55 45 L55 30 Q50 10 30 5 Q10 10 5 30 Z" fill={color} opacity="0.9"/>
      <path d="M52 40 L10 40 L10 32 Q14 18 30 14" stroke="white" strokeWidth="1.5" fill="none" opacity="0.3"/>
    </svg>
  ),

  "coin-pro-ant": ({ color, size = 48 }) => (
    <svg width={size} height={size} viewBox="0 0 60 50">
      <path d="M5 5 L55 5 L55 20 Q55 42 30 47 Q10 42 5 20 Z" fill={color} opacity="0.9"/>
      <path d="M10 10 L50 10 L50 18 Q46 35 30 38" stroke="white" strokeWidth="1.5" fill="none" opacity="0.3"/>
    </svg>
  ),

  "coin-supi-ant": ({ color, size = 48 }) => (
    <svg width={size} height={size} viewBox="0 0 60 50">
      <path d="M5 5 L55 5 L55 20 Q50 42 30 47 Q10 42 5 20 Z" fill={color} opacity="0.9"/>
      <path d="M50 10 L10 10 L10 18 Q14 35 30 38" stroke="white" strokeWidth="1.5" fill="none" opacity="0.3"/>
    </svg>
  ),

  "brc": ({ color, size = 48 }) => (
    <svg width={size} height={size} viewBox="0 0 70 25">
      <path d="M5 20 Q35 5 65 20 L65 22 Q35 10 5 22 Z" fill={color} opacity="0.9"/>
      <path d="M5 14 Q35 2 65 14" stroke="white" strokeWidth="1" fill="none" opacity="0.4"/>
    </svg>
  ),

  "pelote-mt": ({ color, size = 48 }) => (
    <svg width={size} height={size} viewBox="0 0 50 35">
      <ellipse cx="25" cy="18" rx="22" ry="13" fill={color} opacity="0.9"/>
      <ellipse cx="25" cy="18" rx="13" ry="7" fill="white" opacity="0.2"/>
    </svg>
  ),

  "decharge-mt": ({ color, size = 48 }) => (
    <svg width={size} height={size} viewBox="0 0 50 35">
      <ellipse cx="25" cy="18" rx="22" ry="13" fill={color} opacity="0.9"/>
      <ellipse cx="25" cy="18" rx="10" ry="6" fill="white" opacity="0.5"/>
    </svg>
  ),

  "decharge-morton": ({ color, size = 48 }) => (
    <svg width={size} height={size} viewBox="0 0 40 30">
      <ellipse cx="20" cy="15" rx="16" ry="10" fill={color} opacity="0.9"/>
      <ellipse cx="20" cy="15" rx="7" ry="5" fill="white" opacity="0.5"/>
    </svg>
  ),

  "barre-morton": ({ color, size = 48 }) => (
    <svg width={size} height={size} viewBox="0 0 70 20">
      <rect x="4" y="5" width="62" height="10" rx="5" fill={color} opacity="0.9"/>
      <rect x="10" y="7" width="50" height="4" rx="2" fill="white" opacity="0.25"/>
    </svg>
  ),

  "compensation-ilmi": ({ color, size = 48 }) => (
    <svg width={size} height={size} viewBox="0 0 60 40">
      <ellipse cx="30" cy="20" rx="26" ry="16" fill={color} opacity="0.9"/>
      <text x="30" y="25" textAnchor="middle" fontSize="12" fontWeight="bold" fill="white" fontFamily="Inter">+</text>
    </svg>
  ),

  "semelle-compensee": ({ color, size = 48 }) => (
    <svg width={size} height={size} viewBox="0 0 70 80">
      <path d="M10 75 Q8 55 12 35 Q16 15 35 8 Q50 12 58 28 Q64 44 62 75 Q50 79 35 79 Q20 79 10 75 Z" fill={color} opacity="0.9"/>
      <path d="M15 70 Q14 52 17 35 Q20 20 35 14" stroke="white" strokeWidth="2" fill="none" opacity="0.3"/>
    </svg>
  ),
};

export const FormeElement: React.FC<{
  type: string;
  color: string;
  size?: number;
  selected?: boolean;
}> = ({ type, color, size = 44, selected }) => {
  const Forme = FORMES_SVG[type];
  if (!Forme) return (
    <svg width={size} height={size} viewBox="0 0 44 44">
      <rect x="4" y="4" width="36" height="36" rx="8" fill={color} opacity="0.85"/>
    </svg>
  );
  return (
    <div style={{
      filter: selected ? `drop-shadow(0 0 6px ${color})` : "drop-shadow(0 2px 3px rgba(0,0,0,0.2))",
      transition: "all 200ms",
      transform: selected ? "scale(1.12)" : "scale(1)",
    }}>
      <Forme color={color} size={size}/>
    </div>
  );
};
