/** Banners com foto ou vídeo. `mosaico` alterna largo/estreito (destaques);
 *  `linha` põe todos iguais; `passos` é uma sequência numerada, sem imagem. */

import type { MediaCardsSection } from '@/lib/storefront/v3/types'
import type { RenderCtx } from '../../RenderCtx'
import { LoopVideo } from './LoopVideo'
import { externo, linkDaLoja } from './links'
import { CartoesLoja } from './CartoesLoja'

const LARGURA = ['md:col-span-7', 'md:col-span-5', 'md:col-span-5', 'md:col-span-7']

export function TituloSecao({ title, subtitle }: { title?: string; subtitle?: string }) {
  if (!title && !subtitle) return null
  return (
    <div className="mb-8">
      {title && <h2 style={{ fontFamily: 'var(--f-heading)', fontWeight: 600, fontSize: 'clamp(1.5rem, 1.2rem + 1.2vw, 2.2rem)', lineHeight: 1.12, letterSpacing: '-0.02em', margin: 0, textWrap: 'balance' }}>{title}</h2>}
      {subtitle && <p style={{ marginTop: 14, maxWidth: '58ch', lineHeight: 1.55, color: 'var(--c-text-muted)' }}>{subtitle}</p>}
    </div>
  )
}

export function MediaCards({ ctx, section }: { ctx: RenderCtx; section: MediaCardsSection }) {
  const { title, subtitle, layout, items } = section.settings
  if (layout !== 'mosaico' && layout !== 'linha' && layout !== 'passos') return <CartoesLoja ctx={ctx} section={section} />
  const Lista = layout === 'passos' ? 'ol' : 'ul'
  return (
    <div className="container mx-auto px-4">
      <TituloSecao title={title} subtitle={subtitle} />
      <Lista className={`m-0 grid list-none gap-3 p-0 ${layout === 'mosaico' ? 'md:grid-cols-12' : layout === 'passos' ? 'gap-y-8 md:grid-cols-3 md:gap-x-10' : 'grid-cols-2 lg:grid-cols-4'}`}>
        {(items ?? []).map((it, i) => {
          const href = it.href ? linkDaLoja(ctx, it.href) : null
          if (layout === 'passos') return (
            <li key={i} style={{ borderTop: '2px solid var(--c-primary)', paddingTop: 18 }}>
              <span style={{ fontFamily: 'var(--f-heading)', fontSize: 15, color: 'var(--c-primary)' }}>{i + 1}</span>
              <h3 style={{ margin: '6px 0 8px', fontFamily: 'var(--f-heading)', fontWeight: 500, fontSize: 22 }}>{it.title}</h3>
              {it.text && <p style={{ margin: 0, lineHeight: 1.55, color: 'var(--c-text-muted)' }}>{it.text}</p>}
            </li>
          )
          const midia = <LoopVideo src={it.videoUrl} poster={it.imageUrl} alt={it.title} position={it.focus} />
          const miolo = layout === 'mosaico' ? (
            <div className="relative h-[380px] overflow-hidden lg:h-[460px]" style={{ borderRadius: 'var(--r)', background: 'var(--c-surface)' }}>
              {midia}
              <div className="absolute inset-x-0 bottom-0 p-5 pt-24 lg:p-7 lg:pt-28" style={{ background: 'linear-gradient(to top, rgba(4,9,11,.94) 25%, rgba(4,9,11,.72) 58%, rgba(4,9,11,0))', color: '#fff' }}>
                <h3 style={{ margin: 0, fontFamily: 'var(--f-heading)', fontWeight: 500, fontSize: 'clamp(1.35rem, 1.1rem + .9vw, 1.9rem)', lineHeight: 1.15 }}>{it.title}</h3>
                {it.text && <p style={{ margin: '8px 0 0', maxWidth: '46ch', lineHeight: 1.5, color: '#d5dee1' }}>{it.text}</p>}
              </div>
            </div>
          ) : (
            <>
              <div className="overflow-hidden" style={{ aspectRatio: '4 / 5', borderRadius: 'var(--r)', background: 'var(--c-surface)', border: '1px solid var(--c-border)' }}>{midia}</div>
              <h3 style={{ margin: '12px 0 0', fontFamily: 'var(--f-heading)', fontWeight: 500, fontSize: 17, lineHeight: 1.3 }}>{it.title}</h3>
              {it.text && <p style={{ margin: '4px 0 0', fontSize: 14, lineHeight: 1.45, color: 'var(--c-text-muted)' }}>{it.text}</p>}
            </>
          )
          return (
            <li key={i} className={layout === 'mosaico' ? LARGURA[i % 4] : ''}>
              {href ? <a href={href} {...externo(href)} className="block" style={{ color: 'inherit', textDecoration: 'none' }}>{miolo}</a> : miolo}
            </li>
          )
        })}
      </Lista>
    </div>
  )
}
