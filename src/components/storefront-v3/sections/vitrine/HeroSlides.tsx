'use client'

/** Banner grande do topo em slides. Texto de um lado, vídeo ou foto do outro
 *  (no celular, mídia no fundo e texto embaixo). Troca sozinho, para quando a
 *  pessoa interage e nunca se move para quem pediu menos movimento. */

import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react'
import type { HeroSlidesSection } from '@/lib/storefront/v3/types'
import type { RenderCtx } from '../../RenderCtx'
import { ctaButtonStyle } from '../../helpers'
import { LoopVideo } from './LoopVideo'
import { externo, linkDaLoja } from './links'

export function HeroSlides({ ctx, section }: { ctx: RenderCtx; section: HeroSlidesSection }) {
  const slides = section.settings.slides ?? []
  const tempo = Math.max(4, section.settings.seconds ?? 7) * 1000
  const [i, setI] = useState(0)
  const [parado, setParado] = useState(false)
  const [sobre, setSobre] = useState(false)
  const [vistos, setVistos] = useState<number[]>([0]) // o vídeo só carrega quando o slide aparece
  const n = slides.length
  const ir = (x: number) => { const p = (x + n) % n; setI(p); setVistos(v => v.includes(p) ? v : [...v, p]) }

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setParado(true)
  }, [])
  useEffect(() => {
    if (parado || sobre || n < 2) return
    const t = setTimeout(() => ir(i + 1), tempo)
    return () => clearTimeout(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `ir` só depende de n
  }, [i, parado, sobre, n, tempo])

  if (!n) return null
  const botao = 'grid h-11 w-11 cursor-pointer place-items-center rounded-full border-0 bg-transparent'
  return (
    <div role="group" aria-roledescription="carrossel" aria-label="Destaques"
      onMouseEnter={() => setSobre(true)} onMouseLeave={() => setSobre(false)} onFocusCapture={() => setSobre(true)} onBlurCapture={() => setSobre(false)}
      className="relative h-[min(76svh,640px)] min-h-[520px] overflow-hidden" style={{ background: '#04090B', color: '#F4F8F9' }}>
      {slides.map((s, k) => {
        const h1 = linkDaLoja(ctx, s.ctaHref), h2 = linkDaLoja(ctx, s.cta2Href)
        const Titulo = k === 0 ? 'h1' : 'h2'
        return (
          <div key={k} inert={k !== i} aria-hidden={k !== i} className="absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none" style={{ opacity: k === i ? 1 : 0 }}>
            <div className="absolute inset-x-0 top-0 h-[62%] md:left-[42%] md:h-full">
              <LoopVideo src={vistos.includes(k) ? s.videoUrl : undefined} poster={s.posterUrl} alt={s.title} position={s.focus} />
              <div aria-hidden className="absolute inset-0 md:hidden" style={{ background: 'linear-gradient(to top, #04090B, rgba(4,9,11,0) 55%)' }} />
              <div aria-hidden className="absolute inset-y-0 left-0 hidden w-2/5 md:block" style={{ background: 'linear-gradient(to right, #04090B, rgba(4,9,11,0))' }} />
            </div>
            <div className="container relative mx-auto flex h-full items-end px-4 pb-20 md:items-center md:pb-10">
              <div className="md:w-1/2 lg:w-[46%]">
                <Titulo style={{ margin: 0, fontFamily: 'var(--f-heading)', fontWeight: 600, fontSize: 'clamp(2.4rem, 1.5rem + 3.4vw, 4.6rem)', lineHeight: 1.02, letterSpacing: '-0.03em', textWrap: 'balance' }}>{s.title}</Titulo>
                {s.text && <p style={{ margin: '16px 0 0', maxWidth: '38ch', fontSize: 'clamp(1.02rem, .95rem + .35vw, 1.25rem)', lineHeight: 1.5, color: '#C9D5D9' }}>{s.text}</p>}
                <div className="mt-7 flex flex-wrap gap-3">
                  {s.ctaLabel && <a href={h1} {...externo(h1)} style={{ ...ctaButtonStyle('solid', '#5DDCE1', '#04252A'), borderRadius: 99 }}>{s.ctaLabel}</a>}
                  {s.cta2Label && <a href={h2} {...externo(h2)} style={{ ...ctaButtonStyle('outline', '#F4F8F9'), border: '1px solid rgba(244,248,249,.55)', borderRadius: 99 }}>{s.cta2Label}</a>}
                </div>
              </div>
            </div>
          </div>
        )
      })}
      {n > 1 && (
        <div className="absolute inset-x-0 bottom-3 flex items-center justify-start gap-1 px-2 md:justify-center">
          <button type="button" aria-label="Slide anterior" onClick={() => ir(i - 1)} className={botao} style={{ color: 'inherit' }}><ArrowLeft size={18} /></button>
          {slides.map((s, k) => (
            <button key={k} type="button" aria-label={`Slide ${k + 1}: ${s.title}`} aria-current={k === i} onClick={() => ir(k)} className="flex h-11 w-10 cursor-pointer items-center border-0 bg-transparent p-0">
              <span aria-hidden style={{ height: 3, width: '100%', borderRadius: 9, background: k === i ? '#5DDCE1' : 'rgba(244,248,249,.4)' }} />
            </button>
          ))}
          <button type="button" aria-label="Próximo slide" onClick={() => ir(i + 1)} className={botao} style={{ color: 'inherit' }}><ArrowRight size={18} /></button>
          <button type="button" aria-label={parado ? 'Voltar a trocar sozinho' : 'Parar a troca'} onClick={() => setParado(p => !p)} className={botao} style={{ color: 'inherit' }}>{parado ? <Play size={16} /> : <Pause size={16} />}</button>
        </div>
      )}
    </div>
  )
}
