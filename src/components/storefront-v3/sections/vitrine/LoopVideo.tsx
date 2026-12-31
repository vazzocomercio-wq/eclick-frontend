'use client'

/** Vídeo curto sem som, em repetição. Só toca quando está na tela e quando a
 *  pessoa não pediu menos movimento no aparelho; senão fica a capa. */

import { useEffect, useRef } from 'react'

export function LoopVideo({ src, poster, alt, className, position }: {
  src?: string; poster?: string; alt: string; className?: string; position?: string
}) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const v = ref.current
    if (!v || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) v.play().catch(() => { /* navegador bloqueou: fica a capa */ })
      else v.pause()
    }, { threshold: 0.2 })
    io.observe(v)
    return () => io.disconnect()
  }, [src])

  const style: React.CSSProperties = { width: '100%', height: '100%', objectFit: 'cover', objectPosition: position ?? 'center', display: 'block' }
  if (!src) {
    if (!poster) return null
    // eslint-disable-next-line @next/next/no-img-element -- mídia vem do editor, de domínios variados
    return <img src={poster} alt={alt} loading="lazy" className={className} style={style} />
  }
  return <video ref={ref} src={src} poster={poster} aria-label={alt} muted loop playsInline preload="metadata" className={className} style={style} />
}
