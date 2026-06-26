// src/components/ui/StatusChip.tsx
// Badge statut animé pour les patients de la journée.
// Remplace tes badges texte actuels.
//
// Usage :
//   <StatusChip status="fait" />
//   <StatusChip status="afaire" />
//   <StatusChip status="absent" />
//   <StatusChip status="annule" />

import React, { useEffect, useState } from 'react'

type Status = 'fait' | 'afaire' | 'absent' | 'annule'

interface StatusChipProps {
  status: Status
  onChange?: (next: Status) => void  // si fourni, le chip devient cliquable
}

const CONFIG: Record<Status, { label: string; bg: string; color: string; dot: string }> = {
  fait:   { label: 'Fait',    bg: '#E1F5EE', color: '#085041', dot: '#1D9E75' },
  afaire: { label: 'À faire', bg: '#FFF3E0', color: '#633806', dot: '#EF9F27' },
  absent: { label: 'Absent',  bg: '#F1EFE8', color: '#444441', dot: '#888780' },
  annule: { label: 'Annulé',  bg: '#FCEBEB', color: '#791F1F', dot: '#E24B4A' },
}

const CYCLE: Status[] = ['afaire', 'fait', 'absent', 'annule']

export function StatusChip({ status, onChange }: StatusChipProps) {
  const [current, setCurrent] = useState<Status>(status)
  const [animKey, setAnimKey] = useState(0)

  useEffect(() => {
    setCurrent(status)
    setAnimKey(k => k + 1)
  }, [status])

  const cfg = CONFIG[current]
  const clickable = !!onChange

  const handleClick = () => {
    if (!onChange) return
    const idx = CYCLE.indexOf(current)
    const next = CYCLE[(idx + 1) % CYCLE.length]
    setCurrent(next)
    setAnimKey(k => k + 1)
    onChange(next)
  }

  return (
    <span
      key={animKey}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={handleClick}
      onKeyDown={(event) => {
        if (!clickable) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          handleClick()
        }
      }}
      className="pop-in"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '3px 9px 3px 6px',
        borderRadius: 20,
        background: cfg.bg,
        color: cfg.color,
        fontSize: 11,
        fontWeight: 600,
        cursor: clickable ? 'pointer' : 'default',
        userSelect: 'none',
        transition: 'background 0.2s ease, color 0.2s ease',
        WebkitTapHighlightColor: 'transparent',
      }}
    >
      <span
        className={current === 'afaire' ? 'pulse-badge' : ''}
        style={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          background: cfg.dot,
          display: 'inline-block',
          flexShrink: 0,
          transition: 'background 0.2s ease',
        }}
      />
      {current === 'fait' ? <CheckMark /> : null}
      {cfg.label}
    </span>
  )
}

function CheckMark() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" style={{ marginRight: -2 }}>
      <polyline
        points="4,13 10,19 20,7"
        stroke="#085041"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="check-draw"
      />
    </svg>
  )
}
