'use client'

import { useState } from 'react'
import { Package, X } from 'lucide-react'

/** Foto do Supabase Storage em versão reduzida (a capa original tem ~2 MB;
 *  a reduzida ~50 KB). URL de outro lugar volta como está. */
export function thumbUrl(url: string, size: number): string {
  const marca = '/storage/v1/object/public/'
  if (!url.includes(marca)) return url
  const base = url.replace(marca, '/storage/v1/render/image/public/')
  return `${base}${base.includes('?') ? '&' : '?'}width=${size}&height=${size}&resize=contain`
}

/** Miniatura do produto pra identificação visual na bipagem. Toque = ampliar. */
export function ProductThumb({ url, alt, size = 80 }: { url?: string | null; alt: string; size?: number }) {
  const [erro, setErro] = useState(false)
  const [aberta, setAberta] = useState(false)

  if (!url || erro) {
    return (
      <div className="flex shrink-0 items-center justify-center rounded-xl"
        style={{ width: size, height: size, background: '#18181b', border: '1px solid rgba(255,255,255,0.08)' }}
        aria-label="Produto sem foto">
        <Package size={28} style={{ color: '#52525b' }} />
      </div>
    )
  }

  return (
    <>
      <button type="button" onClick={() => setAberta(true)} className="shrink-0 overflow-hidden rounded-xl"
        style={{ width: size, height: size, background: '#ffffff', border: '1px solid rgba(255,255,255,0.08)' }}
        aria-label="Ampliar foto do produto">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumbUrl(url, size * 2)} alt={alt} loading="lazy" onError={() => setErro(true)}
          className="h-full w-full object-contain" />
      </button>
      {aberta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.85)' }}
          onClick={() => setAberta(false)} role="dialog" aria-label="Foto do produto">
          <button type="button" className="absolute right-4 top-4 rounded-full p-2" style={{ background: '#18181b', color: '#fafafa' }}
            aria-label="Fechar"><X size={20} /></button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumbUrl(url, 800)} alt={alt} className="max-h-[80vh] max-w-full rounded-2xl object-contain" style={{ background: '#ffffff' }} />
        </div>
      )}
    </>
  )
}
