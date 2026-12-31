'use client'

import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { Loader2, X } from 'lucide-react'
import { STATUS, type StatusPedido } from '@/lib/b2b/portal'

const FOCO = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E5FF]'
export const CAMPO = `w-full min-h-[44px] rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-base sm:text-sm text-zinc-100 placeholder:text-zinc-500 ${FOCO}`

export function Botao({ tom = 'cheio', ocupado, className = '', children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { tom?: 'cheio' | 'borda' | 'texto'; ocupado?: boolean }) {
  const tons = {
    cheio: 'px-4 bg-[#00E5FF] text-zinc-950 hover:bg-[#5cefff]',
    borda: 'px-4 border border-zinc-600 text-zinc-100 hover:border-zinc-400 hover:bg-zinc-800',
    texto: 'text-[#00E5FF] hover:underline',
  }
  return (
    <button type="button" {...p} disabled={p.disabled || ocupado}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${FOCO} ${tons[tom]} ${className}`}>
      {ocupado && <Loader2 size={16} className="animate-spin" />}{children}
    </button>
  )
}

export function Campo({ rotulo, dica, className = '', ...p }: InputHTMLAttributes<HTMLInputElement> & { rotulo: string; dica?: string }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-zinc-300">{rotulo}</label>
      <input id={id} {...p} className={CAMPO} />
      {dica && <p className="mt-1 text-xs text-zinc-400">{dica}</p>}
    </div>
  )
}

export function Aviso({ tom = 'erro', children }: { tom?: 'erro' | 'ok' | 'info'; children: ReactNode }) {
  const cor = { erro: '#EF4444', ok: '#4ADE50', info: '#00E5FF' }[tom]
  return <div role={tom === 'erro' ? 'alert' : 'status'} className="rounded-lg border px-3 py-2.5 text-sm text-zinc-100" style={{ borderColor: `${cor}66`, background: `${cor}1a` }}>{children}</div>
}

export function Pilula({ status }: { status: StatusPedido }) {
  const s = STATUS[status]
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold" style={{ color: s.cor, background: `${s.cor}1f` }}>
    <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.cor }} />{s.nome}
  </span>
}

/** Janela nativa: prende o foco, fecha no Esc e no toque fora. */
export function Janela({ titulo, aoFechar, children, larga }: { titulo: string; aoFechar: () => void; children: ReactNode; larga?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close() }, [])
  return (
    <dialog ref={ref} aria-label={titulo} onCancel={e => { e.preventDefault(); aoFechar() }} onClick={e => { if (e.target === ref.current) aoFechar() }}
      className={`m-auto max-h-[92dvh] w-[calc(100%-24px)] overflow-y-auto rounded-2xl border border-zinc-700 bg-zinc-900 p-0 text-zinc-100 backdrop:bg-black/75 ${larga ? 'max-w-3xl' : 'max-w-lg'}`}>
      <div className="p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="pt-2 text-lg font-semibold leading-tight">{titulo}</h2>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 ${FOCO}`}><X size={18} /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

/** Carretel desenhado na cor real, enquanto o filamento não tem foto. */
export function Carretel({ hex, nome, className = '' }: { hex: string; nome: string; className?: string }) {
  const id = useId()
  const cores = hex.split(/\s+/).filter(c => /^#[0-9a-f]{3,8}$/i.test(c))
  const lista = cores.length ? cores : ['#71717A']
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={`Carretel ${nome}`} className={className}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          {lista.map((c, i) => <stop key={i} offset={lista.length === 1 ? 0 : i / (lista.length - 1)} stopColor={c} />)}
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="47" fill="#2a2a30" stroke="#52525b" />
      <circle cx="50" cy="50" r="40" fill={`url(#${id})`} />
      {[36, 32, 28, 24].map(r => <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#000" strokeOpacity=".16" strokeWidth="1.4" />)}
      <path d="M18 34a36 36 0 0 1 30-20" fill="none" stroke="#fff" strokeOpacity=".32" strokeWidth="3" strokeLinecap="round" />
      <circle cx="50" cy="50" r="20" fill="#2a2a30" stroke="#52525b" />
      <circle cx="50" cy="50" r="10" fill="#09090b" stroke="#52525b" />
    </svg>
  )
}

export function Foto({ image, hex, nome, className = '' }: { image: string | null; hex: string; nome: string; className?: string }) {
  if (!image) return <Carretel hex={hex} nome={nome} className={className} />
  // eslint-disable-next-line @next/next/no-img-element -- foto vem do cadastro, de domínios variados
  return <img src={image} alt={`Filamento ${nome}`} loading="lazy" className={`object-contain ${className}`} />
}
