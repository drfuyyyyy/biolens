import { useRef, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE } from "@/lib/api";

// ── « Noyau d'énergie BIOL » ────────────────────────────────────────────────────
// Une orbe de plasma qui se remplit d'un liquide animé (vagues + bulles) selon le
// solde, avec des étincelles en orbite et un halo pulsé. Tap → page BIOL.

const CW = 108;
const CH = 132;
const CX = 54;
const CY = 56;
const R = 40;

const NEON = ["#a78bfa", "#818cf8", "#c084fc", "#e879f9", "#6366f1"];

interface Bubble { x: number; y: number; r: number; vy: number; }
interface Spark { angle: number; speed: number; radius: number; size: number; color: string; }

export default function BiolOrb() {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tRef = useRef(0);
  const frameRef = useRef(0);
  const bubblesRef = useRef<Bubble[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const levelRef = useRef(0.15);     // niveau de liquide animé (lissé)
  const balanceRef = useRef(0);
  const flashRef = useRef(0);        // éclat lors d'un gain
  const [balance, setBalance] = useState(0);

  // Niveau cible : asymptotique, se remplit avec le solde sans jamais se vider.
  const targetLevel = (b: number) => 0.15 + 0.72 * (1 - 1 / (1 + b / 130));

  // Init bulles + étincelles
  useEffect(() => {
    bubblesRef.current = Array.from({ length: 7 }, () => ({
      x: CX - R * 0.6 + Math.random() * R * 1.2,
      y: CY + R - Math.random() * R * 1.5,
      r: 1 + Math.random() * 2,
      vy: 0.2 + Math.random() * 0.5,
    }));
    sparksRef.current = Array.from({ length: 5 }, (_, i) => ({
      angle: (i / 5) * Math.PI * 2,
      speed: 0.012 + Math.random() * 0.01,
      radius: R + 7 + Math.random() * 6,
      size: 1.4 + Math.random() * 1.6,
      color: NEON[i % NEON.length],
    }));
  }, []);

  // Poll du solde
  useEffect(() => {
    const poll = async () => {
      try {
        const r = await fetch(`${API_BASE}/token/balance`);
        const d = await r.json();
        setBalance(d.balance ?? 0);
      } catch { /* offline */ }
    };
    poll();
    const id = setInterval(poll, 4000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (balance > balanceRef.current) flashRef.current = 1; // gain → éclat
    balanceRef.current = balance;
  }, [balance]);

  // Boucle d'animation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    function ring(stroke: string, blur: number, lw: number) {
      ctx.save();
      ctx.shadowColor = stroke;
      ctx.shadowBlur = blur;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(CX, CY, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    function step() {
      const t = (tRef.current += 1);
      const target = targetLevel(balanceRef.current);
      levelRef.current += (target - levelRef.current) * 0.04;
      const level = levelRef.current;
      if (flashRef.current > 0) flashRef.current = Math.max(0, flashRef.current - 0.02);
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.05);

      ctx.clearRect(0, 0, CW, CH);

      // Halo externe pulsé
      const haloR = R + 10 + pulse * 4 + flashRef.current * 12;
      const halo = ctx.createRadialGradient(CX, CY, R * 0.5, CX, CY, haloR);
      halo.addColorStop(0, `rgba(167,139,250,${0.16 + flashRef.current * 0.3})`);
      halo.addColorStop(1, "rgba(167,139,250,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(CX, CY, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Étincelles en orbite (derrière)
      for (const s of sparksRef.current) {
        s.angle += s.speed;
        const x = CX + Math.cos(s.angle) * s.radius;
        const y = CY + Math.sin(s.angle) * s.radius * 0.92;
        if (Math.sin(s.angle) < 0) drawSpark(ctx, x, y, s);
      }

      // Corps de l'orbe (verre sombre)
      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, R, 0, Math.PI * 2);
      const glass = ctx.createRadialGradient(CX - 8, CY - 10, 4, CX, CY, R);
      glass.addColorStop(0, "rgba(40,20,75,0.55)");
      glass.addColorStop(1, "rgba(12,6,32,0.78)");
      ctx.fillStyle = glass;
      ctx.fill();
      ctx.restore();

      // Liquide (clippé dans le cercle)
      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, R - 1.5, 0, Math.PI * 2);
      ctx.clip();

      const surfaceY = CY + R - level * 2 * R;
      const drawWave = (amp: number, phase: number, color1: string, color2: string, alpha: number) => {
        ctx.beginPath();
        ctx.moveTo(CX - R, CH);
        for (let x = CX - R; x <= CX + R; x += 4) {
          const y = surfaceY + Math.sin((x * 0.12) + t * 0.05 + phase) * amp + Math.sin(x * 0.05 + t * 0.03) * (amp * 0.5);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(CX + R, CH);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, surfaceY - 6, 0, CY + R);
        g.addColorStop(0, color1);
        g.addColorStop(1, color2);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = g;
        ctx.fill();
        ctx.globalAlpha = 1;
      };
      // Vague arrière + vague avant
      drawWave(3, 1.6, "#6d28d9", "#4c1d95", 0.55);
      drawWave(4, 0, "#a78bfa", "#7c3aed", 0.85);

      // Ligne de surface lumineuse
      ctx.save();
      ctx.shadowColor = "#e9d5ff";
      ctx.shadowBlur = 8;
      ctx.strokeStyle = "rgba(233,213,255,0.7)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = CX - R; x <= CX + R; x += 4) {
        const y = surfaceY + Math.sin((x * 0.12) + t * 0.05) * 4 + Math.sin(x * 0.05 + t * 0.03) * 2;
        x === CX - R ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // Bulles montantes
      for (const b of bubblesRef.current) {
        b.y -= b.vy;
        if (b.y < surfaceY + 1) {
          b.y = CY + R - 1;
          b.x = CX - R * 0.6 + Math.random() * R * 1.2;
        }
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(233,213,255,0.5)";
        ctx.fill();
      }
      ctx.restore(); // fin clip liquide

      // Reflet verre
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.ellipse(CX - 12, CY - 14, 9, 14, -0.5, 0, Math.PI * 2);
      const hl = ctx.createLinearGradient(CX - 22, CY - 26, CX - 4, CY);
      hl.addColorStop(0, "rgba(255,255,255,0.35)");
      hl.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = hl;
      ctx.fill();
      ctx.restore();

      // Anneau néon
      ring(`rgba(167,139,250,${0.5 + pulse * 0.3})`, 10, 1.6);

      // Étincelles devant
      for (const s of sparksRef.current) {
        const x = CX + Math.cos(s.angle) * s.radius;
        const y = CY + Math.sin(s.angle) * s.radius * 0.92;
        if (Math.sin(s.angle) >= 0) drawSpark(ctx, x, y, s);
      }

      // Compteur central
      ctx.save();
      ctx.textAlign = "center";
      ctx.shadowColor = "#a78bfa";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 19px 'Inter', system-ui, sans-serif";
      ctx.fillText(`${balanceRef.current}`, CX, CY + 3);
      ctx.shadowBlur = 6;
      ctx.font = "bold 9px 'Inter', system-ui, sans-serif";
      ctx.fillStyle = "rgba(233,213,255,0.85)";
      ctx.fillText("BIOL", CX, CY + 15);
      ctx.restore();

      // Légende sous l'orbe
      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(167,139,250,0.7)";
      ctx.font = "600 8px 'Inter', system-ui, sans-serif";
      ctx.fillText("NOYAU BIOL", CX, CH - 6);
      ctx.restore();

      frameRef.current = requestAnimationFrame(step);
    }

    frameRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameRef.current);
  }, []);

  return (
    <button
      onClick={() => navigate("/token")}
      title={`${balance} BIOL`}
      style={{
        background: "none", border: "none", cursor: "pointer", padding: 0, display: "block",
        filter: "drop-shadow(0 0 12px rgba(139,92,246,0.4))",
        transition: "filter 0.2s, transform 0.2s",
      }}
      onMouseEnter={(e) => { e.currentTarget.style.filter = "drop-shadow(0 0 22px rgba(139,92,246,0.75))"; e.currentTarget.style.transform = "scale(1.05)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.filter = "drop-shadow(0 0 12px rgba(139,92,246,0.4))"; e.currentTarget.style.transform = "scale(1)"; }}
    >
      <canvas ref={canvasRef} width={CW} height={CH} style={{ display: "block" }} />
    </button>
  );
}

function drawSpark(ctx: CanvasRenderingContext2D, x: number, y: number, s: Spark) {
  ctx.save();
  ctx.shadowColor = s.color;
  ctx.shadowBlur = 8;
  const g = ctx.createRadialGradient(x, y, 0, x, y, s.size * 2.5);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.4, s.color);
  g.addColorStop(1, "transparent");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, s.size * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
