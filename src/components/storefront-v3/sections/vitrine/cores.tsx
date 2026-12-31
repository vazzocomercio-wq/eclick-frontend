/** Cores do catálogo (atributos dos produtos) e o desenho do carretel. */

import { useId } from 'react'
import type { StorefrontProduct } from '@/lib/storefront/v3/data'
import type { RenderCtx } from '../../RenderCtx'

export interface Cor { id: string; nome: string; hex: string[]; linha: string; foto: string | null }

const ORDEM = ['PLA Basic', 'PLA Matte', 'PLA Silk', 'PLA Gradiente', 'PETG Basic', 'PETG Gradiente']

/** Cor cadastrada num produto; null quando ele não tem cor ou linha. */
export function corDoProduto(p: Pick<StorefrontProduct, 'id' | 'name' | 'attributes' | 'photo_urls'>): Cor | null {
  const a = (p.attributes ?? {}) as Record<string, unknown>
  const s = (k: string) => typeof a[k] === 'string' ? (a[k] as string).trim() : ''
  const hex = s('cor_hex').split(/\s+/).filter(c => /^#[0-9a-f]{3,8}$/i.test(c))
  const linha = [s('material'), s('acabamento')].filter(Boolean).join(' ')
  return hex.length && linha ? { id: p.id, nome: s('cor') || p.name, hex, linha, foto: p.photo_urls?.[0] ?? null } : null
}

export function lerCores(ctx: Pick<RenderCtx, 'products'>): Map<string, Cor[]> {
  const m = new Map<string, Cor[]>()
  for (const p of ctx.products ?? []) {
    const c = corDoProduto(p)
    if (c) m.set(c.linha, [...(m.get(c.linha) ?? []), c])
  }
  const pos = (l: string) => { const i = ORDEM.indexOf(l); return i < 0 ? 99 : i }
  return new Map([...m].sort(([a], [b]) => pos(a) - pos(b) || a.localeCompare(b))
    .map(([l, c]) => [l, c.sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'))]))
}

export const fundo = (hex: string[]) => hex.length > 1 ? `linear-gradient(135deg, ${hex.join(', ')})` : hex[0]

/** Janela do carretel (setor de anel), como as seis do carretel real. */
function janela(i: number): string {
  const a0 = (i * 60 + 9) * Math.PI / 180, a1 = (i * 60 + 51) * Math.PI / 180
  const pt = (r: number, a: number) => `${(200 + r * Math.cos(a)).toFixed(1)} ${(200 + r * Math.sin(a)).toFixed(1)}`
  return `M${pt(166, a0)}A166 166 0 0 1 ${pt(166, a1)}L${pt(98, a1)}A98 98 0 0 0 ${pt(98, a0)}Z`
}

export function Carretel({ cor, className }: { cor: Cor; className?: string }) {
  const id = useId().replace(/:/g, '')
  const brilho = /silk/i.test(cor.linha) ? 0.5 : /matte/i.test(cor.linha) ? 0.05 : 0.2
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label={`Desenho do carretel na cor ${cor.nome}`} style={{ width: '100%', height: 'auto', display: 'block', margin: '0 auto' }} className={className ?? 'max-w-[230px] lg:max-w-[460px]'}>
      <defs>
        <linearGradient id={`c${id}`} x1="0" y1="0" x2="1" y2="1">
          {cor.hex.map((c, i) => <stop key={i} offset={cor.hex.length === 1 ? 0 : i / (cor.hex.length - 1)} stopColor={c} style={{ transition: 'stop-color 250ms ease-out' }} />)}
        </linearGradient>
        <linearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset=".12" stopColor="#fff" stopOpacity="0" /><stop offset=".3" stopColor="#fff" stopOpacity={brilho} /><stop offset=".46" stopColor="#fff" stopOpacity="0" />
          <stop offset=".72" stopColor="#fff" stopOpacity={brilho * .6} /><stop offset=".9" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`j${id}`}>{[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={janela(i)} />)}</clipPath>
      </defs>
      <circle cx="200" cy="200" r="194" fill="#1b2023" stroke="#3a4347" strokeWidth="2" />
      <circle cx="200" cy="200" r="182" fill="none" stroke="#2b3236" strokeWidth="1.5" />
      <g clipPath={`url(#j${id})`}>
        <rect width="400" height="400" fill={`url(#c${id})`} />
        {Array.from({ length: 12 }, (_, i) => <circle key={i} cx="200" cy="200" r={101 + i * 5.7} fill="none" stroke="#000" strokeOpacity=".2" strokeWidth="1.3" />)}
        <rect width="400" height="400" fill={`url(#b${id})`} />
      </g>
      {[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={janela(i)} fill="none" stroke="#0b0f11" strokeWidth="3" />)}
      <circle cx="200" cy="200" r="74" fill="#12171a" stroke="#3a4347" strokeWidth="2" />
      <circle cx="200" cy="200" r="52" fill="var(--c-bg)" stroke="#3a4347" strokeWidth="2" />
    </svg>
  )
}
