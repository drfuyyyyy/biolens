import { useRef, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

// ── Constantes ────────────────────────────────────────────────────────────────

const CW = 110;
const CH = 170;

// Zone intérieure du bocal
const JX1 = 15, JX2 = 95, JY1 = 44, JY2 = 152;
const JCX = (JX1 + JX2) / 2;

const GRAVITY    = 0.0;   // pas de gravité → mouvement permanent
const RESTITUTION = 0.98; // rebond quasi parfait
const FRICTION   = 1.0;   // aucun ralentissement
const BALL_R     = 6.5;
const MAX_BALLS  = 18;
const BIOL_PER_BALL = 5;
const MIN_SPEED  = 1.8;   // vitesse minimale garantie

const NEON = [
  "#a78bfa", "#818cf8", "#c084fc", "#7c3aed",
  "#e879f9", "#6366f1", "#a5b4fc", "#8b5cf6",
];

interface Ball {
  id: number;
  x: number; y: number;
  vx: number; vy: number;
  color: string;
  phase: number;   // phase pour glow pulsé
  newborn: number; // frames restants d'effet "newborn"
}

// ── Dessin du bocal ───────────────────────────────────────────────────────────

function drawJar(ctx: CanvasRenderingContext2D) {
  // Glow externe
  ctx.save();
  ctx.shadowColor = "#8b5cf6";
  ctx.shadowBlur = 18;
  ctx.strokeStyle = "rgba(139,92,246,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(22, JY1); ctx.lineTo(JX1, JY2 - 10);
  ctx.quadraticCurveTo(JX1, JY2, JX1 + 10, JY2);
  ctx.lineTo(JX2 - 10, JY2);
  ctx.quadraticCurveTo(JX2, JY2, JX2, JY2 - 10);
  ctx.lineTo(88, JY1);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Remplissage verre sombre
  const bg = ctx.createLinearGradient(JX1, JY1, JX2, JY2);
  bg.addColorStop(0, "rgba(30,10,60,0.55)");
  bg.addColorStop(1, "rgba(15,5,40,0.7)");
  ctx.beginPath();
  ctx.moveTo(22, JY1); ctx.lineTo(JX1, JY2 - 10);
  ctx.quadraticCurveTo(JX1, JY2, JX1 + 10, JY2);
  ctx.lineTo(JX2 - 10, JY2);
  ctx.quadraticCurveTo(JX2, JY2, JX2, JY2 - 10);
  ctx.lineTo(88, JY1);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();

  // Bordure néon gauche
  const leftGrad = ctx.createLinearGradient(JX1, JY1, JX1, JY2);
  leftGrad.addColorStop(0, "#7c3aed");
  leftGrad.addColorStop(0.5, "#a78bfa");
  leftGrad.addColorStop(1, "#6366f1");
  ctx.save();
  ctx.shadowColor = "#a78bfa";
  ctx.shadowBlur = 8;
  ctx.strokeStyle = leftGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(22, JY1); ctx.lineTo(JX1, JY2 - 10);
  ctx.quadraticCurveTo(JX1, JY2, JX1 + 10, JY2);
  ctx.stroke();
  ctx.restore();

  // Bordure néon droite
  ctx.save();
  ctx.shadowColor = "#c084fc";
  ctx.shadowBlur = 8;
  ctx.strokeStyle = "#8b5cf6";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(88, JY1); ctx.lineTo(JX2, JY2 - 10);
  ctx.quadraticCurveTo(JX2, JY2, JX2 - 10, JY2);
  ctx.stroke();
  ctx.restore();

  // Fond bocal
  ctx.save();
  ctx.shadowColor = "#7c3aed";
  ctx.shadowBlur = 6;
  ctx.strokeStyle = "#7c3aed";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(JX1 + 10, JY2); ctx.lineTo(JX2 - 10, JY2);
  ctx.stroke();
  ctx.restore();

  // Reflet gauche (verre)
  const refL = ctx.createLinearGradient(18, JY1, 18, JY2);
  refL.addColorStop(0, "rgba(255,255,255,0.18)");
  refL.addColorStop(0.6, "rgba(255,255,255,0.05)");
  refL.addColorStop(1, "transparent");
  ctx.beginPath();
  ctx.moveTo(21, JY1 + 4); ctx.lineTo(19, JY2 - 20);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = refL;
  ctx.stroke();

  // Col (neck)
  const neckGrad = ctx.createLinearGradient(28, 20, 82, 44);
  neckGrad.addColorStop(0, "rgba(30,10,60,0.7)");
  neckGrad.addColorStop(1, "rgba(15,5,40,0.8)");
  ctx.beginPath();
  ctx.moveTo(28, 30); ctx.lineTo(22, JY1);
  ctx.lineTo(88, JY1); ctx.lineTo(82, 30);
  ctx.closePath();
  ctx.fillStyle = neckGrad;
  ctx.fill();
  ctx.save();
  ctx.shadowColor = "#a78bfa";
  ctx.shadowBlur = 6;
  ctx.strokeStyle = "rgba(167,139,250,0.6)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  // Bouchon
  const capGrad = ctx.createLinearGradient(28, 20, 82, 30);
  capGrad.addColorStop(0, "#4c1d95");
  capGrad.addColorStop(0.5, "#7c3aed");
  capGrad.addColorStop(1, "#4c1d95");
  ctx.save();
  ctx.shadowColor = "#8b5cf6";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.roundRect(28, 20, 54, 11, 4);
  ctx.fillStyle = capGrad;
  ctx.fill();
  ctx.strokeStyle = "#a78bfa";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // Lignes scan sur le bocal (effet holographique)
  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.strokeStyle = "#a78bfa";
  ctx.lineWidth = 1;
  for (let y = JY1 + 4; y < JY2; y += 6) {
    ctx.beginPath(); ctx.moveTo(JX1 + 2, y); ctx.lineTo(JX2 - 2, y);
    ctx.stroke();
  }
  ctx.restore();
}

// ── Dessin d'une boule ────────────────────────────────────────────────────────

function drawBall(ctx: CanvasRenderingContext2D, b: Ball, t: number) {
  const pulse = 0.75 + 0.25 * Math.sin(t * 0.04 + b.phase);
  const glowR = BALL_R * (b.newborn > 0 ? 2.5 : 1.8) * pulse;

  // Bloom externe
  ctx.save();
  ctx.shadowColor = b.color;
  ctx.shadowBlur = b.newborn > 0 ? 22 : 12;
  const outer = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, glowR);
  outer.addColorStop(0, b.color + "55");
  outer.addColorStop(1, "transparent");
  ctx.beginPath();
  ctx.arc(b.x, b.y, glowR, 0, Math.PI * 2);
  ctx.fillStyle = outer;
  ctx.fill();
  ctx.restore();

  // Corps
  ctx.save();
  ctx.shadowColor = b.color;
  ctx.shadowBlur = 8;
  const fill = ctx.createRadialGradient(b.x - 2, b.y - 2, 0.5, b.x, b.y, BALL_R);
  fill.addColorStop(0, "#ffffff");
  fill.addColorStop(0.25, b.color);
  fill.addColorStop(1, b.color + "99");
  ctx.beginPath();
  ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();

  // Reflet
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(b.x - 2, b.y - 2.5, BALL_R * 0.35, 0, Math.PI * 2);
  ctx.fillStyle = "white";
  ctx.fill();
  ctx.restore();
}

// ── Composant principal ───────────────────────────────────────────────────────

export default function BiolJar() {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ballsRef  = useRef<Ball[]>([]);
  const frameRef  = useRef(0);
  const tRef      = useRef(0);
  const prevBal   = useRef(0);
  const [balance, setBalance] = useState(0);

  function spawnBall(id: number) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 2.5 + Math.random() * 2;
    ballsRef.current.push({
      id,
      x: JX1 + BALL_R + Math.random() * (JX2 - JX1 - BALL_R * 2),
      y: JY1 + BALL_R + Math.random() * (JY2 - JY1 - BALL_R * 2),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color: NEON[id % NEON.length],
      phase: Math.random() * Math.PI * 2,
      newborn: 40,
    });
  }

  // Poll solde toutes les 4s
  useEffect(() => {
    const poll = async () => {
      try {
        const r = await fetch("http://localhost:8000/token/balance");
        const d = await r.json();
        setBalance(d.balance);
      } catch { /* offline */ }
    };
    poll();
    const id = setInterval(poll, 4000);
    return () => clearInterval(id);
  }, []);

  // Ajout de boules quand le solde augmente
  useEffect(() => {
    const target = Math.min(Math.floor(balance / BIOL_PER_BALL), MAX_BALLS);
    const current = ballsRef.current.length;
    if (target > current) {
      for (let i = current; i < target; i++) spawnBall(i);
    } else if (target < current) {
      ballsRef.current = ballsRef.current.slice(0, target);
    }
    prevBal.current = balance;
  }, [balance]);

  // Boucle physique + rendu
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;

    function step() {
      tRef.current++;
      const t = tRef.current;
      const balls = ballsRef.current;

      // Mise à jour physique
      for (const b of balls) {
        // Force de swirl sinusoïdale pour mouvement organique continu
        const swirl = 0.04;
        b.vx += Math.sin(t * 0.018 + b.phase) * swirl;
        b.vy += Math.cos(t * 0.022 + b.phase * 1.3) * swirl;

        b.x += b.vx;
        b.y += b.vy;
        if (b.newborn > 0) b.newborn--;

        // Garantie vitesse minimale — relance si la boule s'arrête
        const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (speed < MIN_SPEED) {
          const angle = Math.atan2(b.vy, b.vx);
          b.vx = Math.cos(angle) * MIN_SPEED;
          b.vy = Math.sin(angle) * MIN_SPEED;
        }
        // Vitesse max pour éviter l'emballement
        if (speed > 5) { b.vx = (b.vx / speed) * 5; b.vy = (b.vy / speed) * 5; }

        // Murs — rebond élastique parfait
        if (b.x < JX1 + BALL_R) { b.x = JX1 + BALL_R; b.vx =  Math.abs(b.vx) * RESTITUTION; }
        if (b.x > JX2 - BALL_R) { b.x = JX2 - BALL_R; b.vx = -Math.abs(b.vx) * RESTITUTION; }
        if (b.y < JY1 + BALL_R) { b.y = JY1 + BALL_R; b.vy =  Math.abs(b.vy) * RESTITUTION; }
        if (b.y > JY2 - BALL_R) { b.y = JY2 - BALL_R; b.vy = -Math.abs(b.vy) * RESTITUTION; }
      }

      // Collisions boule-boule
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i], b2 = balls[j];
          const dx = b2.x - a.x, dy = b2.y - a.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const minD = BALL_R * 2;
          if (dist < minD && dist > 0.01) {
            const nx = dx / dist, ny = dy / dist;
            const overlap = (minD - dist) / 2;
            a.x -= nx * overlap; a.y -= ny * overlap;
            b2.x += nx * overlap; b2.y += ny * overlap;
            const dvx = a.vx - b2.vx, dvy = a.vy - b2.vy;
            const dot = dvx * nx + dvy * ny;
            if (dot > 0) {
              const imp = dot * RESTITUTION;
              a.vx -= imp * nx; a.vy -= imp * ny;
              b2.vx += imp * nx; b2.vy += imp * ny;
            }
          }
        }
      }

      // Rendu
      ctx.clearRect(0, 0, CW, CH);

      drawJar(ctx);

      // Clip sur la zone intérieure pour les boules
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(22, JY1); ctx.lineTo(JX1, JY2 - 10);
      ctx.quadraticCurveTo(JX1, JY2, JX1 + 10, JY2);
      ctx.lineTo(JX2 - 10, JY2);
      ctx.quadraticCurveTo(JX2, JY2, JX2, JY2 - 10);
      ctx.lineTo(88, JY1);
      ctx.closePath();
      ctx.clip();
      for (const b of balls) drawBall(ctx, b, t);
      ctx.restore();

      // Compteur HUD
      const label = `${balance}`;
      ctx.save();
      ctx.shadowColor = "#a78bfa";
      ctx.shadowBlur = 12;
      ctx.fillStyle = "#e9d5ff";
      ctx.font = "bold 11px 'Inter', monospace";
      ctx.textAlign = "center";
      ctx.fillText("BIOL", CW / 2, CH - 14);
      ctx.shadowBlur = 18;
      ctx.font = "bold 16px 'Inter', monospace";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(label, CW / 2, CH - 1);
      ctx.restore();

      frameRef.current = requestAnimationFrame(step);
    }

    frameRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameRef.current);
  }, [balance]);

  return (
    <button
      onClick={() => navigate("/token")}
      title={`${balance} BIOL`}
      style={{
        background: "none", border: "none", cursor: "pointer",
        padding: 0, display: "block",
        filter: "drop-shadow(0 0 12px rgba(139,92,246,0.4))",
        transition: "filter 0.2s",
      }}
      onMouseEnter={e => (e.currentTarget.style.filter = "drop-shadow(0 0 20px rgba(139,92,246,0.7))")}
      onMouseLeave={e => (e.currentTarget.style.filter = "drop-shadow(0 0 12px rgba(139,92,246,0.4))")}
    >
      <canvas ref={canvasRef} width={CW} height={CH} style={{ display: "block" }} />
    </button>
  );
}
