'use client'

/** "O que você vai imprimir?": a pessoa escolhe o uso e vê a linha indicada,
 *  com o carretel grande e as cores daquela linha. */

import { useMemo, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import type { UsageTabsSection } from '@/lib/storefront/v3/types'
import type { RenderCtx } from '../../RenderCtx'
import { ctaButtonStyle } from '../../helpers'
import { Carretel, lerCores } from './cores'
import { linkDaLoja } from './links'

export function UsageTabs({ ctx, section }: { ctx: RenderCtx; section: UsageTabsSection }) {
  const linhas = useMemo(() => lerCores(ctx), [ctx])
  const abas = (section.settings.tabs ?? []).filter(t => linhas.has(t.line))
  const [k, setK] = useState(0)
  const [corId, setCorId] = useState<string | null>(null)
  const aba = abas[k]
  if (!aba) return null
  const cores = linhas.get(aba.line)!
  const cor = cores.find(c => c.id === corId)
    ?? (/gradiente/i.test(aba.line) ? [...cores].sort((a, b) => b.hex.length - a.hex.length)[0] : undefined)
    ?? cores[Math.floor(cores.length / 2)]
  // a escolhida + vizinhas, sempre 4 cartões estáveis
  const cartoes = cores.length <= 4 ? cores : [0, 1, 2, 3].map(i => cores[Math.floor(i * cores.length / 4)])
  const tom = cor.hex[0]
  return (
    <div className="container mx-auto px-4">
      <div className="grid overflow-hidden lg:grid-cols-[minmax(0,6fr)_minmax(0,7fr)]" style={{ borderRadius: 22, background: 'var(--c-surface)', border: '1px solid var(--c-border)' }}>
        <div className="flex flex-col items-center px-5 pb-8 pt-9 lg:px-9" style={{ background: `linear-gradient(165deg, color-mix(in srgb, ${tom} 16%, var(--c-surface)), color-mix(in srgb, ${tom} 46%, var(--c-surface)))`, transition: 'background 250ms ease-out' }}>
          <h2 className="text-center" style={{ margin: 0, fontFamily: 'var(--f-heading)', fontWeight: 600, fontSize: 'clamp(1.7rem, 1.2rem + 1.8vw, 2.6rem)', lineHeight: 1.1, letterSpacing: '-0.02em', textWrap: 'balance', background: 'transparent' }}>{section.settings.title}</h2>
          <div role="group" aria-label="Tipo de peça" className="mt-6 flex flex-wrap justify-center gap-2">
            {abas.map((t, i) => (
              <button key={t.label} type="button" aria-pressed={i === k} onClick={() => { setK(i); setCorId(null) }} className="min-h-[44px] cursor-pointer rounded-full border-0 px-5 text-[15px]"
                style={{ background: i === k ? 'var(--c-primary)' : 'var(--c-bg)', color: i === k ? 'var(--c-on-accent)' : 'var(--c-text)', fontWeight: 600 }}>{t.label}</button>
            ))}
          </div>
          <div className="mt-8 w-full" style={{ filter: 'drop-shadow(0 18px 22px rgba(4,9,11,.28))' }}><Carretel cor={cor} className="max-w-[230px] lg:max-w-[340px]" /></div>
          <p aria-live="polite" style={{ margin: '18px 0 0', padding: '6px 16px', borderRadius: 99, background: 'var(--c-bg)', fontWeight: 600, fontSize: 15 }}>{cor.linha} {cor.nome}</p>
        </div>
        <div className="flex flex-col justify-center p-6 lg:p-11">
          <h3 style={{ margin: 0, fontFamily: 'var(--f-heading)', fontWeight: 600, fontSize: 'clamp(1.35rem, 1.1rem + 1vw, 1.9rem)', lineHeight: 1.15 }}>{aba.heading}</h3>
          {aba.text && <p style={{ margin: '12px 0 0', maxWidth: '54ch', lineHeight: 1.6, color: 'var(--c-text-muted)' }}>{aba.text}</p>}
          <a href={`/loja/${ctx.slug}/produtos?q=${encodeURIComponent(aba.line)}`} className="mt-3 inline-flex min-h-[44px] items-center gap-1 self-start" style={{ color: 'var(--c-primary)', fontWeight: 600 }}>Ver a linha {aba.line} <ArrowRight size={16} aria-hidden /></a>
          <div role="group" aria-label={`Cores de ${aba.line}`} className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
            {cartoes.map(c => (
              <button key={c.id} type="button" aria-pressed={c.id === cor.id} onClick={() => setCorId(c.id)} className="cursor-pointer p-3 text-center"
                style={{ borderRadius: 14, background: 'var(--c-bg)', color: 'inherit', border: `2px solid ${c.id === cor.id ? 'var(--c-primary)' : 'transparent'}` }}>
                <Carretel cor={c} className="max-w-[110px]" />
                <span className="mt-2 block" style={{ fontSize: 14, lineHeight: 1.3 }}>{c.nome}</span>
              </button>
            ))}
          </div>
          {aba.ctaLabel && <a href={linkDaLoja(ctx, aba.ctaHref)} className="mt-7 self-start" style={{ ...ctaButtonStyle('solid'), borderRadius: 99 }}>{aba.ctaLabel}</a>}
        </div>
      </div>
    </div>
  )
}
