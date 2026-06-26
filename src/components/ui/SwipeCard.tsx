// src/components/ui/SwipeCard.tsx
// Wrapper autour des cartes patient.
// Glisse à droite → Fait (vert)   |   glisse à gauche → Absent (gris)
//
// Usage :
//   <SwipeCard onFait={() => marquerFait(patient.id)}
//              onAbsent={() => marquerAbsent(patient.id)}>
//     <MonCardPatientExistant ... />
//   </SwipeCard>

import React, { useRef, useState, useCallback } from 'react'

interface SwipeCardProps {
  children: React.ReactNode
  onFait?: () => void
  onAbsent?: () => void
  disabled?: boolean
}

const SEUIL = 80   // pixels pour déclencher l'action
const MAX   = 120  // translation max visible

const INTERACTIVE_SELECTOR = 'button,input,select,textarea,a,label,[role="button"],[data-swipe-ignore]'

export function SwipeCard({ children, onFait, onAbsent, disabled }: SwipeCardProps) {
  const [dx, setDx] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [settled, setSettled] = useState<'fait' | 'absent' | null>(null)
  const startX = useRef(0)
  const ref = useRef<HTMLDivElement>(null)

  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (disabled || settled) return
    if ((e.target as HTMLElement).closest(INTERACTIVE_SELECTOR)) return
    startX.current = e.clientX
    setIsDragging(true)
    ref.current?.setPointerCapture(e.pointerId)
  }, [disabled, settled])

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDragging) return
    const raw = e.clientX - startX.current
    // résistance élastique au-delà du seuil
    const sign = raw > 0 ? 1 : -1
    const abs  = Math.abs(raw)
    const eased = abs < SEUIL ? abs : SEUIL + (abs - SEUIL) * 0.3
    setDx(sign * clamp(eased, 0, MAX))
  }, [isDragging])

  const onPointerUp = useCallback(() => {
    if (!isDragging) return
    setIsDragging(false)

    if (dx > SEUIL && onFait) {
      setSettled('fait')
      // laisser l'animation partir puis rappeler
      setTimeout(() => { onFait(); setSettled(null); setDx(0) }, 400)
    } else if (dx < -SEUIL && onAbsent) {
      setSettled('absent')
      setTimeout(() => { onAbsent(); setSettled(null); setDx(0) }, 400)
    } else {
      setDx(0)
    }
  }, [isDragging, dx, onFait, onAbsent])

  const progress = Math.abs(dx) / SEUIL  // 0 → 1

  const containerStyle: React.CSSProperties = {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 12,
    touchAction: 'pan-y',
  }

  const actionBgStyle: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    borderRadius: 12,
    display: 'flex',
    alignItems: 'center',
    padding: '0 20px',
    justifyContent: dx >= 0 ? 'flex-start' : 'flex-end',
    background: dx >= 0
      ? `rgba(29,158,117,${Math.min(progress * 0.9, 0.9)})`
      : `rgba(136,135,128,${Math.min(progress * 0.9, 0.9)})`,
    transition: isDragging ? 'none' : 'background 0.25s ease',
  }

  const cardStyle: React.CSSProperties = {
    transform: `translateX(${settled === 'fait' ? 300 : settled === 'absent' ? -300 : dx}px)`,
    transition: isDragging ? 'none' : 'transform 0.35s cubic-bezier(0.34,1.56,0.64,1)',
    position: 'relative',
    zIndex: 1,
    cursor: disabled ? 'default' : 'grab',
  }

  return (
    <div style={containerStyle}>
      {/* Fond action visible pendant le swipe */}
      {!disabled && Math.abs(dx) > 8 && (
        <div style={actionBgStyle}>
          {dx > 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckIcon size={20} color="white" animated={progress >= 1} />
              <span style={{ color: 'white', fontSize: 13, fontWeight: 600, opacity: Math.min(progress, 1) }}>
                Fait
              </span>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ color: 'white', fontSize: 13, fontWeight: 600, opacity: Math.min(progress, 1) }}>
                Absent
              </span>
              <span style={{ color: 'white', fontSize: 18, opacity: Math.min(progress, 1) }}>○</span>
            </div>
          )}
        </div>
      )}

      <div
        ref={ref}
        style={cardStyle}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {children}
      </div>
    </div>
  )
}

function CheckIcon({ size, color, animated }: { size: number; color: string; animated: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <polyline
        points="4,12 10,18 20,7"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={animated ? 'check-draw' : ''}
        style={!animated ? { strokeDasharray: 40, strokeDashoffset: 0 } : {}}
      />
    </svg>
  )
}
