// src/components/ui/PageTransition.tsx
// Enveloppe chaque "page" de BioLens.
//
// ⚠️ L'animation par navigation a été retirée : elle rejouait un fondu/zoom sur
// TOUTE la page (barre de nav comprise) à chaque changement de route, ce qui
// donnait l'impression que la nav "rechargeait". De plus, le `will-change:
// transform` créait un bloc conteneur qui cassait `position: fixed`.
// On rend donc les enfants tels quels : navigation instantanée, nav stable,
// et positionnement `fixed` correct partout.

import React from 'react'

interface PageTransitionProps {
  pageKey: string
  children: React.ReactNode
}

export function PageTransition({ children }: PageTransitionProps) {
  return <>{children}</>
}
