'use client'

/** Escolha de cor: linhas do catálogo em abas, cores em amostras e um carretel
 *  grande que muda de cor. Lê `attributes` (material, acabamento, cor, cor_hex). */

import { useMemo, useState } from 'react'
import type { ColorShowcaseSection } from '@/lib/storefront/v3/types'
import type { RenderCtx } from '../../RenderCtx'
import { ctaButtonStyle } from '../../helpers'
import { linkDaLoja } from './links'
import { Carretel, fundo, lerCores } from './cores'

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
        <h2 style={{ fontFamily: 'var(--f-heading)', fontWeight: 600, fontSize: 'clamp(1.5rem, 1.2rem + 1.2vw, 2.2rem)', lineHeight: 1.12, letterSpacing: '-0.02em', margin: 0 }}>{title}</h2>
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
              <span aria-hidden style={{ width: 48, height: 48, borderRadius: 99, background: fundo(c.hex), boxShadow: c.id === cor.id ? '0 0 0 3px var(--c-bg), 0 0 0 5px var(--c-primary)' : 'inset 0 0 0 1px color-mix(in srgb, var(--c-text) 22%, transparent)' }} />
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
