/** Linhas do catálogo em círculos de "fios", pintados com as cores reais dos
 *  produtos de cada linha. Clicar abre a lista já filtrada. */

import { ArrowRight } from 'lucide-react'
import type { MaterialRailSection } from '@/lib/storefront/v3/types'
import type { RenderCtx } from '../../RenderCtx'
import { lerCores, type Cor } from './cores'
import { linkDaLoja } from './links'

const FIOS = 14

function Fios({ cores }: { cores: Cor[] }) {
  const hex = cores.flatMap(c => c.hex)
  return (
    <svg viewBox="0 0 140 140" aria-hidden preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
      {Array.from({ length: FIOS }, (_, i) => <rect key={i} x={i * 10} width="10.2" height="140" fill={hex[i % hex.length]} />)}
      {Array.from({ length: FIOS }, (_, i) => (
        <g key={i}><rect x={i * 10} width="2.4" height="140" fill="#000" opacity=".28" /><rect x={i * 10 + 4} width="2" height="140" fill="#fff" opacity=".3" /></g>
      ))}
    </svg>
  )
}

export function MaterialRail({ ctx, section }: { ctx: RenderCtx; section: MaterialRailSection }) {
  const linhas = [...lerCores(ctx)]
  if (!linhas.length) return null
  const { title, linkLabel, linkHref } = section.settings
  return (
    <div className="container mx-auto px-4">
      <div className="mb-7 flex items-baseline justify-between gap-4">
        {title && <h2 style={{ margin: 0, fontFamily: 'var(--f-heading)', fontWeight: 600, fontSize: 'clamp(1.5rem, 1.2rem + 1.2vw, 2.2rem)', letterSpacing: '-0.02em' }}>{title}</h2>}
        {linkLabel && <a href={linkDaLoja(ctx, linkHref || '/produtos')} className="inline-flex min-h-[44px] flex-none items-center" style={{ color: 'var(--c-primary)', fontWeight: 600 }}>{linkLabel}</a>}
      </div>
      <ul className="m-0 -mx-4 flex list-none snap-x gap-5 overflow-x-auto px-4 pb-2 lg:mx-0 lg:justify-between lg:px-0" style={{ scrollbarWidth: 'none' }}>
        {linhas.map(([linha, cores]) => (
          <li key={linha} className="w-[136px] flex-none snap-start lg:w-[168px]">
            <a href={`/loja/${ctx.slug}/produtos?q=${encodeURIComponent(linha)}`} className="group block text-center" style={{ color: 'inherit', textDecoration: 'none' }}>
              <span className="block overflow-hidden rounded-full transition-transform duration-200 group-hover:scale-[1.04] motion-reduce:transition-none" style={{ aspectRatio: '1', boxShadow: '0 0 0 1px var(--c-border)' }}><Fios cores={cores} /></span>
              <span className="mt-4 block" style={{ fontFamily: 'var(--f-heading)', fontWeight: 600, fontSize: 17 }}>{linha}</span>
              <span className="mt-1 inline-flex items-center gap-1" style={{ fontSize: 14, color: 'var(--c-primary)' }}>Ver a linha <ArrowRight size={14} aria-hidden /></span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
