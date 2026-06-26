// src/hooks/useCountUp.ts
// Usage : const displayed = useCountUp(215, { duration: 800 })
// Affiche 0 → 215 avec easing dès que la valeur change

import { useEffect, useRef, useState } from 'react'

interface Options {
  duration?: number   // ms, défaut 700
  decimals?: number   // chiffres après virgule, défaut 0
  delay?: number      // délai avant départ, défaut 0
}

function easeOutExpo(t: number): number {
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t)
}

export function useCountUp(target: number, options: Options = {}): string {
  const { duration = 700, decimals = 0, delay = 0 } = options
  const [current, setCurrent] = useState(0)
  const rafRef = useRef<number>(0)
  const startRef = useRef<number | null>(null)
  const fromRef = useRef(0)

  useEffect(() => {
    const timeout = setTimeout(() => {
      fromRef.current = current
      startRef.current = null

      const step = (timestamp: number) => {
        if (!startRef.current) startRef.current = timestamp
        const elapsed = timestamp - startRef.current
        const progress = Math.min(elapsed / duration, 1)
        const eased = easeOutExpo(progress)
        const value = fromRef.current + (target - fromRef.current) * eased
        setCurrent(value)
        if (progress < 1) rafRef.current = requestAnimationFrame(step)
      }

      rafRef.current = requestAnimationFrame(step)
    }, delay)

    return () => {
      clearTimeout(timeout)
      cancelAnimationFrame(rafRef.current)
    }
  }, [target]) // eslint-disable-line react-hooks/exhaustive-deps

  return current.toFixed(decimals).replace('.', ',')
}
