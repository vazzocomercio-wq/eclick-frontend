/** Topo da página: frase da marca + até três vídeos em pé, lado a lado, que
 *  contam uma sequência (ex.: o fio → o rolo → a forma). */

import type { VideoHeroSection } from '@/lib/storefront/v3/types'
import type { RenderCtx } from '../../RenderCtx'
import { ctaButtonStyle } from '../../helpers'
import { LoopVideo } from './LoopVideo'
import { externo, linkDaLoja } from './links'

export function VideoHero({ ctx, section }: { ctx: RenderCtx; section: VideoHeroSection }) {
  const { title, subtitle, ctaLabel, ctaHref, cta2Label, cta2Href, panels } = section.settings
  const p = (panels ?? []).filter(x => x.videoUrl || x.posterUrl).slice(0, 3)
  const h1 = linkDaLoja(ctx, ctaHref), h2 = linkDaLoja(ctx, cta2Href)
  return (
    <div className="container mx-auto grid items-center gap-10 px-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
      <div>
        <h1 style={{ fontFamily: 'var(--f-heading)', fontWeight: 500, fontSize: 'clamp(2.9rem, 1.6rem + 5vw, 5.9rem)', lineHeight: 0.98, letterSpacing: '-0.035em', textWrap: 'balance', margin: 0 }}>{title}</h1>
        {subtitle && <p style={{ marginTop: 22, maxWidth: '34ch', fontSize: 'clamp(1.06rem, 1rem + .4vw, 1.3rem)', lineHeight: 1.5, color: 'var(--c-text-muted)' }}>{subtitle}</p>}
        <div className="mt-8 flex flex-wrap gap-3">
          {ctaLabel && <a href={h1} {...externo(h1)} style={ctaButtonStyle('solid', undefined, undefined, 'md')}>{ctaLabel}</a>}
          {cta2Label && <a href={h2} {...externo(h2)} style={{ ...ctaButtonStyle('outline', 'var(--c-text)', undefined, 'md'), border: '1px solid var(--c-border)' }}>{cta2Label}</a>}
        </div>
      </div>
      {p.length > 0 && (
        <ol className="m-0 grid list-none gap-2 p-0 sm:gap-3" style={{ gridTemplateColumns: `repeat(${p.length}, minmax(0, 1fr))` }}>
          {p.map((x, i) => (
            <li key={i}>
              <div className="h-[46vh] min-h-[260px] overflow-hidden lg:h-[min(72vh,680px)]" style={{ borderRadius: 'var(--r)', background: 'var(--c-surface)' }}>
                <LoopVideo src={x.videoUrl} poster={x.posterUrl} alt={x.caption ?? ''} position={x.focus} />
              </div>
              {x.caption && (
                <div className="mt-3 flex items-center gap-2">
                  <span aria-hidden style={{ width: 8, height: 8, borderRadius: 99, background: 'var(--c-primary)', flex: 'none' }} />
                  <span style={{ fontFamily: 'var(--f-heading)', fontSize: 'clamp(.95rem, .85rem + .3vw, 1.15rem)', whiteSpace: 'nowrap' }}>{x.caption}</span>
                  {/* o fio que liga uma etapa à outra */}
                  <span aria-hidden className="mr-[-8px] h-[2px] flex-1 sm:mr-[-12px]" style={{ background: i < p.length - 1 ? 'var(--c-primary)' : 'transparent', opacity: .55 }} />
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
