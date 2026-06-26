// src/components/ui/BottomSheet.tsx
// Bottom sheet style iOS — glisse depuis le bas, drag pour fermer.
//
// Usage :
//   const [open, setOpen] = useState(false)
//   <BottomSheet open={open} onClose={() => setOpen(false)} title="Actions patient">
//     <p>Contenu libre ici</p>
//   </BottomSheet>

import React, { useEffect, useRef, useState } from 'react'

interface BottomSheetProps {
  open: boolean
  onClose: () => void
  title?: string
  children: React.ReactNode
}

export function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  const [visible, setVisible] = useState(false)
  const [exiting, setExiting] = useState(false)
  const [dragY, setDragY] = useState(0)
  const startY = useRef(0)
  const isDragging = useRef(false)
  const sheetRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) {
      setVisible(true)
      setExiting(false)
      setDragY(0)
    } else if (visible) {
      handleClose()
    }
  }, [open]) // eslint-disable-line

  const handleClose = () => {
    setExiting(true)
    setTimeout(() => {
      setVisible(false)
      setExiting(false)
      setDragY(0)
    }, 280)
  }

  const onPointerDown = (e: React.PointerEvent) => {
    isDragging.current = true
    startY.current = e.clientY
    sheetRef.current?.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!isDragging.current) return
    const dy = Math.max(0, e.clientY - startY.current)
    setDragY(dy)
  }

  const onPointerUp = () => {
    isDragging.current = false
    if (dragY > 80) {
      onClose()
    } else {
      setDragY(0)
    }
  }

  if (!visible) return null

  const opacity = Math.max(0, 1 - dragY / 200)

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
      }}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={exiting ? 'backdrop-exit' : 'backdrop-enter'}
        style={{
          position: 'absolute',
          inset: 0,
          background: `rgba(0,0,0,${0.4 * opacity})`,
        }}
      />

      {/* Sheet */}
      <div
        ref={sheetRef}
        className={exiting ? 'sheet-exit' : 'sheet-enter'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        style={{
          position: 'relative',
          background: 'var(--color-background-primary, white)',
          borderRadius: '20px 20px 0 0',
          padding: '0 0 env(safe-area-inset-bottom, 16px)',
          maxHeight: '85vh',
          display: 'flex',
          flexDirection: 'column',
          transform: `translateY(${dragY}px)`,
          transition: isDragging.current ? 'none' : 'transform 0.2s ease',
          touchAction: 'none',
        }}
      >
        {/* Pill handle */}
        <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 4px', cursor: 'grab' }}>
          <div style={{
            width: 36,
            height: 4,
            borderRadius: 2,
            background: 'rgba(0,0,0,0.15)',
          }} />
        </div>

        {/* Header */}
        {title && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 20px 12px',
            borderBottom: '0.5px solid var(--color-border-tertiary, rgba(0,0,0,0.1))',
          }}>
            <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-text-primary)' }}>
              {title}
            </span>
            <button
              onClick={onClose}
              style={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                border: 'none',
                background: 'var(--color-background-secondary, #f5f5f5)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14,
                color: 'var(--color-text-secondary)',
              }}
              aria-label="Fermer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Content */}
        <div style={{ padding: '16px 20px', overflowY: 'auto', flex: 1 }}>
          {children}
        </div>
      </div>
    </div>
  )
}

// ─── Boutons d'action iOS pour le bottom sheet ────────────────────────────────
// Usage : <SheetAction icon="💶" label="Espèces" onPress={() => {}} />

interface SheetActionProps {
  icon: React.ReactNode
  label: string
  sublabel?: string
  onPress: () => void
  danger?: boolean
}

export function SheetAction({ icon, label, sublabel, onPress, danger }: SheetActionProps) {
  return (
    <button
      onClick={onPress}
      className="press"
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        padding: '13px 16px',
        borderRadius: 12,
        border: '0.5px solid var(--color-border-tertiary, rgba(0,0,0,0.1))',
        background: 'var(--color-background-primary, white)',
        cursor: 'pointer',
        marginBottom: 8,
        textAlign: 'left',
        fontFamily: 'inherit',
      }}
    >
      <span style={{ fontSize: 20 }}>{icon}</span>
      <div style={{ flex: 1 }}>
        <div style={{
          fontSize: 14,
          fontWeight: 500,
          color: danger ? '#C0392B' : 'var(--color-text-primary)',
        }}>
          {label}
        </div>
        {sublabel && (
          <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginTop: 1 }}>
            {sublabel}
          </div>
        )}
      </div>
      <span style={{ color: 'var(--color-text-tertiary)', fontSize: 14 }}>›</span>
    </button>
  )
}
