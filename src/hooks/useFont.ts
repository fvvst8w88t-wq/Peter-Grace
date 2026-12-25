import { useCallback, useEffect, useState } from 'react'
import { STORAGE_KEYS } from '../constants'
import type { FontStyle } from '../types'

function readStoredFont(): FontStyle {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.font)
    if (
      stored === 'modern' ||
      stored === 'rounded' ||
      stored === 'editorial' ||
      stored === 'minimal'
    ) {
      return stored
    }
  } catch {
    // ignore storage errors
  }
  return 'modern'
}

/** Manages the user's chosen typography pairing via `data-font` on <html>. */
export function useFont() {
  const [font, setFontState] = useState<FontStyle>(readStoredFont)

  useEffect(() => {
    document.documentElement.dataset.font = font
  }, [font])

  const setFont = useCallback((next: FontStyle) => {
    setFontState(next)
    try {
      localStorage.setItem(STORAGE_KEYS.font, next)
    } catch {
      // ignore storage errors
    }
  }, [])

  return { font, setFont }
}

export type FontController = ReturnType<typeof useFont>
