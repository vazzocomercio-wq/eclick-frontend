'use client'

/** Escolha de cor: linhas do catálogo em abas, cores em amostras e um carretel
 *  grande que muda de cor. Lê `attributes` (material, acabamento, cor, cor_hex). */

import { useId, useMemo, useState } from 'react'
import type { ColorShowcaseSection } from '@/lib/storefront/v3/types'
import type { RenderCtx } from '../../RenderCtx'
import { ctaButtonStyle } from '../../helpers'
import { linkDaLoja } from './links'

interface Cor { id: string; nome: string; hex: string[]; linha: string; foto: string | null }

const ORDEM = ['PLA Basic', 'PLA Matte', 'PLA Silk', 'PLA Gradiente', 'PETG Basic', 'PETG Gradiente']

function lerCores(ctx: RenderCtx): Map<string, Cor[]> {
  const m = new Map<string, Cor[]>()
  for (const p of ctx.products ?? []) {
    const a = (p.attributes ?? {}) as Record<string, unknown>
    const s = (k: string) => typeof a[k] === 'string' ? (a[k] as string).trim() : ''
    const hex = s('cor_hex').split(/\s+/).filter(c => /^#[0-9a-f]{3,8}$/i.test(c))
    const linha = [s('material'), s('acabamento')].filter(Boolean).join(' ')
    if (!hex.length || !linha) continue
    m.set(linha, [...(m.get(linha) ?? []), { id: p.id, nome: s('cor') || p.name, hex, linha, foto: p.photo_urls?.[0] ?? null }])
  }
  const pos = (l: string) => { const i = ORDEM.indexOf(l); return i < 0 ? 99 : i }
  return new Map([...m].sort(([a], [b]) => pos(a) - pos(b) || a.localeCompare(b))
    .map(([l, c]) => [l, c.sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'))]))
}

const fundo = (hex: string[]) => hex.length > 1 ? `linear-gradient(135deg, ${hex.join(', ')})` : hex[0]

/** Janela do carretel (setor de anel), como as seis do carretel real. */
function janela(i: number): string {
  const a0 = (i * 60 + 9) * Math.PI / 180, a1 = (i * 60 + 51) * Math.PI / 180
  const pt = (r: number, a: number) => `${(200 + r * Math.cos(a)).toFixed(1)} ${(200 + r * Math.sin(a)).toFixed(1)}`
  return `M${pt(166, a0)}A166 166 0 0 1 ${pt(166, a1)}L${pt(98, a1)}A98 98 0 0 0 ${pt(98, a0)}Z`
}

function Carretel({ cor }: { cor: Cor }) {
  const id = useId().replace(/:/g, '')
  const brilho = /silk/i.test(cor.linha) ? 0.5 : /matte/i.test(cor.linha) ? 0.05 : 0.2
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label={`Desenho do carretel na cor ${cor.nome}`} style={{ width: '100%', height: 'auto', display: 'block', margin: '0 auto' }} className="max-w-[230px] lg:max-w-[460px]">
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

export function ColorShowcase({ ctx, section }: { ctx: RenderCtx; section: ColorShowcaseSection }) {
  const { title, subtitle, ctaLabel, ctaHref, facts, note } = section.settings
  const linhas = useMemo(() => lerCores(ctx), [ctx])
  const nomes = [...linhas.keys()]
  const [linha, setLinha] = useState(() => nomes.includes('PLA Silk') ? 'PLA Silk' : nomes[0])
  const cores = linhas.get(linha) ?? []
  const [id, setId] = useState<string | null>(null)
  const cor = cores.find(c => c.id === id) ?? cores[0]
  if (!cor) return null
  return (
    <div className="container mx-auto grid gap-x-16 gap-y-7 px-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:grid-rows-[auto_1fr]">
      <div className="order-2 lg:order-none lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-center">
        {cor.foto
          // eslint-disable-next-line @next/next/no-img-element -- foto do cadastro
          ? <img src={cor.foto} alt={`${cor.linha} ${cor.nome}`} style={{ width: '100%', borderRadius: 'var(--r)' }} />
          : <Carretel cor={cor} />}
        <p aria-live="polite" className="mt-4 text-center lg:mt-6" style={{ fontFamily: 'var(--f-heading)', fontSize: 'clamp(1.25rem, 1rem + 1vw, 1.75rem)' }}>
          {cor.linha} <span style={{ color: 'var(--c-primary)' }}>{cor.nome}</span>
        </p>
      </div>
      <div className="order-1 lg:order-none lg:col-start-2">
        <h2 style={{ fontFamily: 'var(--f-heading)', fontWeight: 500, fontSize: 'clamp(1.9rem, 1.3rem + 2.2vw, 3.1rem)', lineHeight: 1.08, letterSpacing: '-0.02em', margin: 0 }}>{title}</h2>
        {subtitle && <p style={{ marginTop: 14, maxWidth: '52ch', lineHeight: 1.55, color: 'var(--c-text-muted)' }}>{subtitle}</p>}
      </div>
      <div className="order-3 lg:order-none lg:col-start-2">
        <div role="group" aria-label="Linha do filamento" className="flex flex-wrap gap-2">
          {nomes.map(n => (
            <button key={n} type="button" aria-pressed={n === linha} onClick={() => { setLinha(n); setId(null) }}
              className="min-h-[44px] cursor-pointer px-4 text-[15px]"
              style={{ borderRadius: 'var(--r)', border: `1px solid ${n === linha ? 'var(--c-primary)' : 'var(--c-border)'}`, background: n === linha ? 'var(--c-primary)' : 'transparent', color: n === linha ? 'var(--c-on-accent)' : 'var(--c-text)', fontWeight: n === linha ? 600 : 400 }}>{n}</button>
          ))}
        </div>
        <div role="group" aria-label={`Cores de ${linha}`} className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-x-2 gap-y-4 lg:min-h-[250px] lg:content-start">
          {cores.map(c => (
            <button key={c.id} type="button" aria-pressed={c.id === cor.id} onClick={() => setId(c.id)}
              className="flex cursor-pointer flex-col items-center gap-2 border-0 bg-transparent p-1 text-center" style={{ color: 'inherit' }}>
              <span aria-hidden style={{ width: 48, height: 48, borderRadius: 99, background: fundo(c.hex), boxShadow: c.id === cor.id ? '0 0 0 3px var(--c-bg), 0 0 0 5px var(--c-primary)' : 'inset 0 0 0 1px rgba(255,255,255,.22)' }} />
              <span style={{ fontSize: 13, lineHeight: 1.25, color: c.id === cor.id ? 'var(--c-text)' : 'var(--c-text-muted)' }}>{c.nome}</span>
            </button>
          ))}
        </div>
        {!!facts?.length && (
          <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4" style={{ borderTop: '1px solid var(--c-border)', paddingTop: 20 }}>
            {facts.map((f, i) => (
              <div key={i}><dt style={{ fontSize: 13, color: 'var(--c-text-muted)' }}>{f.label}</dt><dd style={{ margin: '2px 0 0', fontFamily: 'var(--f-heading)', fontSize: 20 }}>{f.value}</dd></div>
            ))}
          </dl>
        )}
        {ctaLabel && <a href={linkDaLoja(ctx, ctaHref)} className="mt-8" style={ctaButtonStyle('solid')}>{ctaLabel}</a>}
        {note && <p style={{ marginTop: 14, fontSize: 13, color: 'var(--c-text-muted)' }}>{note}</p>}
      </div>
    </div>
  )
}
