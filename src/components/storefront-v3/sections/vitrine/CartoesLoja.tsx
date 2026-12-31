/** Formatos de cartão no estilo vitrine: cantos bem redondos, botões à vista.
 *  grade = 1 grande + 3 · topo = texto em cima · campos = usos · apoio = coloridos
 *  com ícone · dados = ícone + fato · cartoes = passos em cartões. */

import { ArrowRight, BookOpen, Calculator, CirclePlay, Headset, PackageCheck, Ruler, Spool, ShoppingBag, Weight, type LucideIcon } from 'lucide-react'
import type { MediaCardsSection } from '@/lib/storefront/v3/types'
import type { RenderCtx } from '../../RenderCtx'
import { ctaButtonStyle } from '../../helpers'
import { LoopVideo } from './LoopVideo'
import { externo, linkDaLoja } from './links'

const ICONES: Record<string, LucideIcon> = { peso: Weight, fio: Spool, medida: Ruler, vacuo: PackageCheck, atendimento: Headset, guia: BookOpen, video: CirclePlay, calculadora: Calculator, pedido: ShoppingBag }
const TONS = ['#5DDCE1', '#F7B955', '#8FD694', '#B3A3F2']
const COLUNAS = {
  grade: 'md:grid-cols-4 md:auto-rows-[230px] lg:auto-rows-[250px]', topo: 'md:grid-cols-3',
  campos: 'grid-cols-2 auto-rows-[190px] md:grid-cols-4 md:auto-rows-[250px]', apoio: 'md:grid-cols-3',
  dados: 'grid-cols-2 lg:grid-cols-4', cartoes: 'md:grid-cols-3',
}
const GRADE = ['md:col-span-2 md:row-span-2 h-[420px] md:h-auto', 'h-[260px] md:h-auto', 'h-[260px] md:h-auto', 'md:col-span-2 h-[260px] md:h-auto']
const CAMPOS = ['md:col-span-2', '', '', '', '', 'md:col-span-2']
const RAIO = 18
const h3: React.CSSProperties = { margin: 0, fontFamily: 'var(--f-heading)', fontWeight: 600, lineHeight: 1.15 }

export function CartoesLoja({ ctx, section }: { ctx: RenderCtx; section: MediaCardsSection }) {
  const { title, subtitle, note, items } = section.settings
  const layout = section.settings.layout as keyof typeof COLUNAS
  const Lista = layout === 'cartoes' ? 'ol' : 'ul'
  return (
    <div className="container mx-auto px-4" style={{ color: 'var(--c-text)' }}>
      {(title || subtitle) && (
        <div className="mb-7">
          {title && <h2 style={{ margin: 0, fontFamily: 'var(--f-heading)', fontWeight: 600, fontSize: 'clamp(1.5rem, 1.2rem + 1.2vw, 2.2rem)', lineHeight: 1.12, letterSpacing: '-0.02em', textWrap: 'balance' }}>{title}</h2>}
          {subtitle && <p style={{ margin: '10px 0 0', maxWidth: '62ch', lineHeight: 1.55, color: 'var(--c-text-muted)' }}>{subtitle}</p>}
        </div>
      )}
      <Lista className={`m-0 grid list-none gap-3 p-0 lg:gap-4 ${COLUNAS[layout] ?? ''}`}>
        {(items ?? []).map((it, i) => {
          const href = it.href ? linkDaLoja(ctx, it.href) : null
          const Icone = ICONES[it.icon ?? '']
          const midia = <LoopVideo src={it.videoUrl} poster={it.imageUrl} alt={it.title} position={it.focus} />
          let classe = '', miolo: React.ReactNode
          if (layout === 'grade' || layout === 'campos') {
            classe = layout === 'grade' ? GRADE[i % 4] : CAMPOS[i % 6]
            miolo = (
              <div className="relative h-full overflow-hidden" style={{ borderRadius: RAIO, background: '#0E1619', color: '#fff' }}>
                <div className="h-full transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none">{midia}</div>
                <div className="absolute inset-x-0 bottom-0 p-4 pt-16 lg:p-6 lg:pt-20" style={{ background: 'linear-gradient(to top, rgba(4,9,11,.9) 25%, rgba(4,9,11,.62) 60%, rgba(4,9,11,0))' }}>
                  <h3 style={{ ...h3, fontSize: layout === 'campos' ? 'clamp(1.05rem, .95rem + .5vw, 1.35rem)' : i % 4 ? 'clamp(1.15rem, 1rem + .6vw, 1.45rem)' : 'clamp(1.6rem, 1.2rem + 1.2vw, 2.3rem)' }}>{it.title}</h3>
                  {it.text && <p style={{ margin: '6px 0 0', maxWidth: '44ch', fontSize: 15, lineHeight: 1.45, color: '#D5DEE1' }}>{it.text}</p>}
                  {it.ctaLabel && <span className="mt-4 inline-flex min-h-[40px] items-center px-5" style={{ borderRadius: 99, background: '#fff', color: '#0B1518', fontWeight: 600, fontSize: 14 }}>{it.ctaLabel}</span>}
                </div>
              </div>
            )
          } else if (layout === 'topo') {
            miolo = (
              <div className="flex h-full flex-col overflow-hidden" style={{ borderRadius: RAIO, background: 'var(--c-surface)', border: '1px solid var(--c-border)' }}>
                <div className="flex-1 p-6 pb-5">
                  <h3 style={{ ...h3, fontSize: 23 }}>{it.title}</h3>
                  {it.text && <p style={{ margin: '8px 0 0', lineHeight: 1.5, color: 'var(--c-text-muted)' }}>{it.text}</p>}
                  {it.ctaLabel && <span className="mt-3 inline-flex items-center gap-1" style={{ color: 'var(--c-primary)', fontWeight: 600 }}>{it.ctaLabel} <ArrowRight size={16} aria-hidden /></span>}
                </div>
                <div className="h-[180px] overflow-hidden md:h-[210px] lg:h-[270px]"><div className="h-full transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none">{midia}</div></div>
              </div>
            )
          } else if (layout === 'apoio') {
            miolo = (
              <div className="flex h-full min-h-[180px] items-center justify-between gap-4 p-6 lg:min-h-[210px] lg:p-8" style={{ borderRadius: RAIO, background: `linear-gradient(135deg, color-mix(in srgb, ${TONS[i % TONS.length]} 14%, var(--c-surface)), color-mix(in srgb, ${TONS[i % TONS.length]} 40%, var(--c-surface)))` }}>
                <div>
                  <h3 style={{ ...h3, fontSize: 'clamp(1.35rem, 1.1rem + .8vw, 1.75rem)' }}>{it.title}</h3>
                  {it.text && <p style={{ margin: '8px 0 0', maxWidth: '26ch', lineHeight: 1.45 }}>{it.text}</p>}
                  {it.ctaLabel && <span className="mt-4 inline-flex items-center gap-1" style={{ fontWeight: 600 }}>{it.ctaLabel} <ArrowRight size={16} aria-hidden /></span>}
                </div>
                {Icone && <Icone aria-hidden strokeWidth={1.25} style={{ color: TONS[i % TONS.length] }} className="h-20 w-20 flex-none transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none lg:h-28 lg:w-28" />}
              </div>
            )
          } else if (layout === 'dados') {
            miolo = (
              <div className="flex h-full flex-col items-center px-3 py-7 text-center" style={{ borderRadius: RAIO, background: 'var(--c-surface)', border: '1px solid var(--c-border)' }}>
                {Icone && <span aria-hidden className="grid h-14 w-14 place-items-center" style={{ borderRadius: 14, background: 'var(--c-primary)', color: 'var(--c-on-accent)' }}><Icone size={26} strokeWidth={1.6} /></span>}
                <h3 className="mt-4" style={{ ...h3, marginTop: 16, fontSize: 18 }}>{it.title}</h3>
                {it.text && <p style={{ margin: '6px 0 0', fontSize: 15, lineHeight: 1.45, color: 'var(--c-text-muted)' }}>{it.text}</p>}
              </div>
            )
          } else {
            miolo = (
              <div className="h-full p-6 lg:p-8" style={{ borderRadius: RAIO, background: 'var(--c-surface)', border: '1px solid var(--c-border)' }}>
                <span aria-hidden className="grid h-11 w-11 place-items-center rounded-full" style={{ background: 'var(--c-primary)', color: 'var(--c-on-accent)', fontFamily: 'var(--f-heading)', fontWeight: 600, fontSize: 18 }}>{i + 1}</span>
                <h3 style={{ ...h3, marginTop: 18, fontSize: 22 }}>{it.title}</h3>
                {it.text && <p style={{ margin: '10px 0 0', lineHeight: 1.55, color: 'var(--c-text-muted)' }}>{it.text}</p>}
              </div>
            )
          }
          return (
            <li key={i} className={classe}>
              {href ? <a href={href} {...externo(href)} className="group block h-full" style={{ color: 'inherit', textDecoration: 'none' }}>{miolo}</a> : miolo}
            </li>
          )
        })}
      </Lista>
      {layout === 'cartoes' && ctx.store.consumer_sales?.enabled === false && (
        <a href={linkDaLoja(ctx, '/pedidos')} className="mt-7" style={{ ...ctaButtonStyle('solid', '#5DDCE1', '#04252A'), borderRadius: 99 }}>Fazer pedido</a>
      )}
      {note && <p style={{ margin: '14px 0 0', fontSize: 14, color: 'var(--c-text-muted)' }}>{note}</p>}
    </div>
  )
}
