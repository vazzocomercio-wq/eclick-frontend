'use client'

import { impressoraSalva } from './qz'

/**
 * Impressão remota: o celular/app da bipagem não alcança o QZ Tray (ele só roda
 * no computador ligado na etiquetadora). Celular → manda a etiqueta pra FILA;
 * o computador "estação de impressão" (com o e-Click aberto) imprime.
 */
const ESTACAO_KEY = 'eclick_estacao_impressao'

/** Celular/tablet (inclusive o app instalado): sem QZ Tray. */
export function ehCelular(): boolean {
  if (typeof navigator === 'undefined') return false
  if (/Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent)) return true
  return typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true && !window.matchMedia?.('(pointer: fine)').matches
}

/** Este computador é a estação? Liga/desliga na tela Etiquetas. Sem escolha
 *  explícita, liga sozinho no computador que já tem a etiquetadora escolhida. */
export function ehEstacao(): boolean {
  if (typeof window === 'undefined' || ehCelular()) return false
  const v = localStorage.getItem(ESTACAO_KEY)
  if (v === '1') return true
  if (v === '0') return false
  return !!impressoraSalva()
}

export function definirEstacao(on: boolean) {
  try { localStorage.setItem(ESTACAO_KEY, on ? '1' : '0') } catch { /* sem storage */ }
  window.dispatchEvent(new Event('eclick-estacao'))
}
