'use client'

/** Carrossel de Reels/Shorts: capa em pé que toca ali mesmo ao clicar.
 *  O player do YouTube só carrega depois do clique (página leve e sem
 *  rastreio de quem não assistiu). `featured` é um vídeo largo em destaque. */

import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Play } from 'lucide-react'
import type { VideoRailItem, VideoRailSection } from '@/lib/storefront/v3/types'
import type { RenderCtx } from '../../RenderCtx'
import { TituloSecao } from './MediaCards'
import { idYoutube } from './links'

function Video({ item, tocando, onPlay, largo }: { item: VideoRailItem; tocando: boolean; onPlay: () => void; largo?: boolean }) {
  const yt = idYoutube(item.url)
  const caixa: React.CSSProperties = { position: 'relative', width: '100%', aspectRatio: largo ? '16 / 9' : '9 / 16', borderRadius: 'var(--r)', overflow: 'hidden', background: 'var(--c-surface)' }
  const cheio: React.CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', border: 0 }
  if (tocando) return (
    <div style={caixa}>
      {yt
        ? <iframe src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&playsinline=1&rel=0`} title={item.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen style={cheio} />
        : <video src={item.url} poster={item.posterUrl} controls autoPlay playsInline style={{ ...cheio, objectFit: 'contain' }} />}
    </div>
  )
  const capa = item.posterUrl || (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : undefined)
  return (
    <button type="button" onClick={onPlay} aria-label={`Assistir: ${item.title}`} className="group block cursor-pointer border-0 p-0 text-left" style={caixa}>
      {/* eslint-disable-next-line @next/next/no-img-element -- capa vem do editor */}
      {capa && <img src={capa} alt="" loading="lazy" style={cheio} />}
      <span aria-hidden className="absolute bottom-3 right-3 grid h-12 w-12 place-items-center rounded-full transition-transform duration-200 group-hover:scale-110" style={{ background: 'var(--c-primary)', color: 'var(--c-on-accent)' }}><Play size={20} fill="currentColor" /></span>
    </button>
  )
}

export function VideoRail({ section }: { ctx: RenderCtx; section: VideoRailSection }) {
  const { title, subtitle, profileLabel, profileUrl, featured, items } = section.settings
  const [aberto, setAberto] = useState<string | null>(null)
  const trilho = useRef<HTMLUListElement>(null)
  const andar = (d: 1 | -1) => trilho.current?.scrollBy({ left: d * trilho.current.clientWidth * 0.8, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  const lista = (items ?? []).filter(i => i.url)
  const seta = 'grid h-12 w-12 cursor-pointer place-items-center rounded-full bg-transparent'
  return (
    <div className="container mx-auto px-4">
      {featured?.url && (
        <div className={`grid items-center gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14 ${lista.length ? 'mb-20' : ''}`}>
          <Video item={featured} largo tocando={aberto === 'destaque'} onPlay={() => setAberto('destaque')} />
          <div>
            <h2 style={{ margin: 0, fontFamily: 'var(--f-heading)', fontWeight: 500, fontSize: 'clamp(1.7rem, 1.2rem + 1.7vw, 2.6rem)', lineHeight: 1.12, letterSpacing: '-0.02em', textWrap: 'balance' }}>{featured.title}</h2>
            {featured.text && <p style={{ marginTop: 16, maxWidth: '48ch', lineHeight: 1.6, color: 'var(--c-text-muted)' }}>{featured.text}</p>}
          </div>
        </div>
      )}
      {lista.length > 0 && (
        <>
          <div className="flex items-end justify-between gap-6">
            <TituloSecao title={title} subtitle={subtitle} />
            <div className="mb-8 hidden gap-2 md:flex">
              <button type="button" aria-label="Vídeos anteriores" onClick={() => andar(-1)} className={seta} style={{ border: '1px solid var(--c-border)', color: 'var(--c-text)' }}><ArrowLeft size={18} /></button>
              <button type="button" aria-label="Próximos vídeos" onClick={() => andar(1)} className={seta} style={{ border: '1px solid var(--c-border)', color: 'var(--c-text)' }}><ArrowRight size={18} /></button>
            </div>
          </div>
          <ul ref={trilho} className="m-0 -mx-4 flex list-none snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 lg:mx-0 lg:scroll-px-0 lg:px-0" style={{ scrollbarWidth: 'none' }}>
            {lista.map((it, i) => (
              <li key={i} className="w-[62vw] max-w-[250px] flex-none snap-start">
                <Video item={it} tocando={aberto === String(i)} onPlay={() => setAberto(String(i))} />
                <p style={{ margin: '10px 0 0', fontSize: 15, lineHeight: 1.35 }}>{it.title}</p>
              </li>
            ))}
          </ul>
          {profileUrl && /^https:\/\//.test(profileUrl) && (
            <a href={profileUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex min-h-[44px] items-center gap-2" style={{ color: 'var(--c-primary)', fontWeight: 600 }}>
              {profileLabel || 'Ver todos'} <ArrowRight size={16} aria-hidden />
            </a>
          )}
        </>
      )}
    </div>
  )
}
