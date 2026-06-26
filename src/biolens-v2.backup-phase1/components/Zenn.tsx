// ════════════════════════════════════════════════════════════════
// BIOLENS v2 — Composant Zenn (mascotte)
// Respire, cligne, flotte en permanence
// Bulle de dialogue contextuelle selon l'étape
// ════════════════════════════════════════════════════════════════

import React, { useState, useEffect } from "react";

interface ZennProps {
  message?: string;
  variant?: "normal" | "pensif";
  size?: "small" | "medium" | "large";
  showBubble?: boolean;
}

export const Zenn: React.FC<ZennProps> = ({
  message,
  variant = "normal",
  size = "medium",
  showBubble = true,
}) => {
  const [bubbleVisible, setBubbleVisible] = useState(false);

  useEffect(() => {
    if (message && showBubble) {
      setBubbleVisible(false);
      const t = setTimeout(() => setBubbleVisible(true), 100);
      return () => clearTimeout(t);
    }
  }, [message, showBubble]);

  const dimensions = {
    small: { w: 80, h: 110 },
    medium: { w: 140, h: 200 },
    large: { w: 200, h: 280 },
  }[size];

  return (
    <div style={{
      position: "relative",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 12,
    }}>
      {/* Bulle de dialogue */}
      {message && showBubble && (
        <div
          style={{
            maxWidth: 280,
            padding: "12px 16px",
            background: "#ffffff",
            border: "1.5px solid #E2E8F0",
            borderRadius: 16,
            fontSize: 13,
            lineHeight: 1.5,
            color: "#334155",
            boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
            position: "relative",
            opacity: bubbleVisible ? 1 : 0,
            transform: bubbleVisible ? "translateY(0)" : "translateY(8px)",
            transition: "all 300ms ease-out",
            fontFamily: "'Inter', sans-serif",
          }}
        >
          {message}
          {/* Petite flèche en bas de la bulle */}
          <div style={{
            position: "absolute",
            bottom: -8,
            left: "50%",
            transform: "translateX(-50%)",
            width: 0,
            height: 0,
            borderLeft: "8px solid transparent",
            borderRight: "8px solid transparent",
            borderTop: "8px solid #E2E8F0",
          }} />
          <div style={{
            position: "absolute",
            bottom: -6,
            left: "50%",
            transform: "translateX(-50%)",
            width: 0,
            height: 0,
            borderLeft: "7px solid transparent",
            borderRight: "7px solid transparent",
            borderTop: "7px solid #ffffff",
          }} />
        </div>
      )}

      {/* SVG Zenn */}
      <svg
        viewBox="0 0 240 340"
        width={dimensions.w}
        height={dimensions.h}
        xmlns="http://www.w3.org/2000/svg"
      >
        <style>{`
          @keyframes zenn-breathe {
            0%, 100% { transform: scale(1); }
            50% { transform: scale(1.015); }
          }
          @keyframes zenn-blink {
            0%, 92%, 100% { transform: scaleY(1); }
            94%, 98% { transform: scaleY(0.08); }
          }
          @keyframes zenn-float {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-3px); }
          }
          @keyframes zenn-halo {
            0%, 100% { opacity: 0.15; transform: scale(1); }
            50% { opacity: 0.3; transform: scale(1.08); }
          }
          @keyframes zenn-think {
            0%, 100% { transform: rotate(-5deg); }
            50% { transform: rotate(5deg); }
          }
          @keyframes zenn-dots {
            0%, 100% { opacity: 0.3; }
            50% { opacity: 1; }
          }
          .zenn-body-anim {
            transform-origin: 120px 190px;
            animation: zenn-breathe 3.5s ease-in-out infinite;
          }
          .zenn-full-anim {
            transform-origin: 120px 180px;
            animation: zenn-float 4s ease-in-out infinite;
          }
          .zenn-eye-anim {
            transform-origin: center;
            animation: zenn-blink 4.5s ease-in-out infinite;
          }
          .zenn-halo-anim {
            transform-origin: 120px 180px;
            animation: zenn-halo 3.5s ease-in-out infinite;
          }
          .zenn-head-think {
            transform-origin: 120px 100px;
            animation: zenn-think 2s ease-in-out infinite;
          }
          .zenn-dot-1 { animation: zenn-dots 1.2s ease-in-out infinite; }
          .zenn-dot-2 { animation: zenn-dots 1.2s ease-in-out infinite 0.2s; }
          .zenn-dot-3 { animation: zenn-dots 1.2s ease-in-out infinite 0.4s; }
        `}</style>

        {/* Halo */}
        <circle
          cx="120" cy="180" r="120"
          fill={variant === "pensif" ? "#F59E0B" : "#6366F1"}
          className="zenn-halo-anim"
          opacity={variant === "pensif" ? 0.1 : 0.2}
        />

        <g className="zenn-full-anim">
          <g className={variant === "normal" ? "zenn-body-anim" : ""}>
            {/* Ombre */}
            <ellipse cx="120" cy="290" rx="65" ry="7" fill="#E2E8F0" opacity="0.5" />

            {/* Chaussures */}
            <path d="M 80 255 L 80 285 L 100 285 L 100 255 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
            <path d="M 140 255 L 140 285 L 160 285 L 160 255 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />

            {/* Blouse */}
            <path
              d="M 120 100 Q 70 100 58 150 L 55 250 Q 55 270 75 270 L 165 270 Q 185 270 185 250 L 182 150 Q 170 100 120 100 Z"
              fill="#6366F1"
            />
            <path d="M 120 100 L 120 270" stroke="#FFFFFF" strokeWidth="1" opacity="0.4" />

            {/* Boutons */}
            <circle cx="92" cy="155" r="3" fill="#FFFFFF" />
            <circle cx="92" cy="170" r="3" fill="#FFFFFF" />
            <circle cx="92" cy="185" r="3" fill="#FFFFFF" />

            {/* Badge */}
            <rect x="140" y="140" width="30" height="22" rx="3" fill="#FFFFFF" />
            <circle cx="148" cy="151" r="2.5" fill="#6366F1" />
            <circle cx="155" cy="151" r="2.5" fill="#FFFFFF" stroke="#6366F1" strokeWidth="1" />
            <circle cx="162" cy="151" r="2.5" fill="#EF4444" />

            {/* Carnet */}
            <rect x="78" y="197" width="20" height="25" rx="2" fill="#FFFFFF" />
            <rect x="82" y="201" width="12" height="17" rx="1" fill="#6366F1" opacity="0.15" />
            <line x1="86" y1="207" x2="90" y2="207" stroke="#6366F1" strokeWidth="0.8" />
            <line x1="86" y1="211" x2="90" y2="211" stroke="#6366F1" strokeWidth="0.8" />

            {/* Bras gauche */}
            <ellipse cx="60" cy="195" rx="12" ry="35" fill="#6366F1" />
            <circle cx="60" cy="232" r="10" fill="#FDE9D7" />

            {/* Bras droit (différent si pensif) */}
            {variant === "pensif" ? (
              <>
                <ellipse cx="175" cy="170" rx="12" ry="28" fill="#6366F1" transform="rotate(-45 175 170)" />
                <circle cx="145" cy="110" r="10" fill="#FDE9D7" />
              </>
            ) : (
              <>
                <ellipse cx="180" cy="195" rx="12" ry="35" fill="#6366F1" />
                <circle cx="180" cy="232" r="10" fill="#FDE9D7" />
              </>
            )}

            {/* Tête */}
            <g className={variant === "pensif" ? "zenn-head-think" : ""}>
              <circle cx="120" cy="80" r="38" fill="#FDE9D7" />

              {/* Cheveux */}
              <path
                d="M 82 55 Q 85 33 110 30 Q 120 27 130 30 Q 155 33 158 55 Q 158 65 155 70 Q 148 65 140 63 Q 130 62 120 63 Q 110 62 100 63 Q 92 65 85 70 Q 82 65 82 55 Z"
                fill="#1E293B"
              />
              <path d="M 82 60 Q 76 65 78 73 Q 80 77 85 75" fill="none" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
              <path d="M 158 60 Q 164 65 162 73 Q 160 77 155 75" fill="none" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />

              {/* Yeux */}
              {variant === "pensif" ? (
                <>
                  <ellipse cx="105" cy="83" rx="5" ry="6" fill="#FFFFFF" />
                  <circle cx="106" cy="81" r="3.5" fill="#1E293B" />
                  <circle cx="107" cy="80" r="1" fill="#FFFFFF" />
                  <ellipse cx="135" cy="83" rx="5" ry="6" fill="#FFFFFF" />
                  <circle cx="136" cy="81" r="3.5" fill="#1E293B" />
                  <circle cx="137" cy="80" r="1" fill="#FFFFFF" />
                </>
              ) : (
                <>
                  <ellipse cx="105" cy="83" rx="5" ry="6" fill="#FFFFFF" />
                  <circle cx="105" cy="85" r="3.5" fill="#1E293B" className="zenn-eye-anim" />
                  <circle cx="106" cy="84" r="1" fill="#FFFFFF" />
                  <ellipse cx="135" cy="83" rx="5" ry="6" fill="#FFFFFF" />
                  <circle cx="135" cy="85" r="3.5" fill="#1E293B" className="zenn-eye-anim" />
                  <circle cx="136" cy="84" r="1" fill="#FFFFFF" />
                </>
              )}

              {/* Joues */}
              <circle cx="97" cy="95" r="3" fill="#F9A8A8" opacity="0.6" />
              <circle cx="143" cy="95" r="3" fill="#F9A8A8" opacity="0.6" />

              {/* Bouche */}
              {variant === "pensif" ? (
                <ellipse cx="120" cy="104" rx="3" ry="4" fill="#1E293B" />
              ) : (
                <path d="M 110 103 Q 120 108 130 103" fill="none" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
              )}
            </g>

            {/* Stéthoscope (uniquement en mode normal) */}
            {variant === "normal" && (
              <g transform="translate(120, 125)">
                <ellipse cx="0" cy="0" rx="28" ry="6" fill="#FFFFFF" />
                <ellipse cx="-10" cy="-2" rx="3" ry="4" fill="#6366F1" />
                <ellipse cx="10" cy="-2" rx="3" ry="4" fill="#8B5CF6" />
              </g>
            )}

            {/* Bulle de pensée (uniquement si pensif) */}
            {variant === "pensif" && (
              <>
                <circle cx="170" cy="55" r="3" fill="#6366F1" opacity="0.4" />
                <circle cx="180" cy="45" r="5" fill="#6366F1" opacity="0.5" />
                <g transform="translate(195, 30)">
                  <circle cx="0" cy="0" r="18" fill="#FFFFFF" stroke="#6366F1" strokeWidth="1.5" />
                  <circle cx="-6" cy="0" r="2" fill="#6366F1" className="zenn-dot-1" />
                  <circle cx="0" cy="0" r="2" fill="#6366F1" className="zenn-dot-2" />
                  <circle cx="6" cy="0" r="2" fill="#6366F1" className="zenn-dot-3" />
                </g>
              </>
            )}

          </g>
        </g>
      </svg>
    </div>
  );
};
