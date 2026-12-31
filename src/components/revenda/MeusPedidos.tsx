'use client'

import { useState } from 'react'
import { ChevronDown, RotateCcw } from 'lucide-react'
import { linkWhatsApp, quilos, reais, rolos, type Pedido } from '@/lib/b2b/portal'
import { Botao, Carretel, Pilula } from './ui'

export function MeusPedidos({ pedidos, zap, aoRepetir, aoPedir }: { pedidos: Pedido[]; zap: string | null; aoRepetir: (p: Pedido) => void; aoPedir: () => void }) {
  const [aberto, setAberto] = useState<string | null>(pedidos[0]?.id ?? null)
  if (!pedidos.length) return (
    <main className="mx-auto grid max-w-md justify-items-start gap-4 px-4 py-16">
      <h1 className="text-2xl font-bold">Nenhum pedido ainda</h1>
      <p className="text-sm text-zinc-400">Seus pedidos e o andamento de cada um aparecem aqui.</p>
      <Botao onClick={aoPedir}>Fazer o primeiro pedido</Botao>
    </main>
  )
  return (
    <main className="mx-auto max-w-4xl px-4 py-6">
      <h1 className="sr-only">Meus pedidos</h1>
      <ul className="grid gap-3">
        {pedidos.map(p => (
          <li key={p.id} className="rounded-xl border border-zinc-800 bg-zinc-900">
            <button type="button" aria-expanded={aberto === p.id} onClick={() => setAberto(aberto === p.id ? null : p.id)}
              className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 p-4 text-left">
              <span className="min-w-[130px] flex-1">
                <span className="block font-semibold">Pedido {p.number}</span>
                <span className="text-sm text-zinc-400">{new Date(p.created_at).toLocaleDateString('pt-BR')} · {rolos(p.units)} · {quilos(p.kg)}</span>
              </span>
              <Pilula status={p.status} />
              <span className="text-right font-semibold tabular-nums">{p.has_unpriced && !p.adjustment ? 'A combinar' : reais(p.total)}</span>
              <ChevronDown size={18} className={`text-zinc-400 transition-transform ${aberto === p.id ? 'rotate-180' : ''}`} />
            </button>
            {aberto === p.id && (
              <div className="grid gap-4 border-t border-zinc-800 p-4">
                <ul className="grid gap-2">
                  {p.items.map(i => (
                    <li key={i.product_id} className="flex items-center gap-3 text-sm">
                      <Carretel hex={i.hex ?? ''} nome={i.color ?? i.name} className="h-8 w-8 shrink-0" />
                      <span className="min-w-0 flex-1">{i.name}</span>
                      <span className="whitespace-nowrap tabular-nums text-zinc-400">{i.qty} × {i.unit_price == null ? 'a combinar' : reais(i.unit_price)}</span>
                    </li>
                  ))}
                </ul>
                {(p.adjustment !== 0 || p.shipping > 0) && (
                  <dl className="grid grid-cols-[1fr_auto] gap-y-1 border-t border-zinc-800 pt-3 text-sm tabular-nums">
                    <dt className="text-zinc-400">Filamentos</dt><dd>{reais(p.subtotal)}</dd>
                    {p.adjustment !== 0 && <><dt className="text-zinc-400">{p.adjustment < 0 ? 'Desconto combinado' : 'Valor combinado'}</dt><dd>{reais(p.adjustment)}</dd></>}
                    {p.shipping > 0 && <><dt className="text-zinc-400">Frete</dt><dd>{reais(p.shipping)}</dd></>}
                  </dl>
                )}
                {p.tracking_code && <p className="text-sm">Rastreio: <span className="font-mono">{p.tracking_code}</span></p>}
                {p.team_note && <p className="rounded-lg bg-zinc-800 p-3 text-sm"><strong className="block text-xs text-zinc-400">Recado da equipe</strong>{p.team_note}</p>}
                <div className="flex flex-wrap items-center gap-3">
                  <Botao tom="borda" onClick={() => aoRepetir(p)}><RotateCcw size={16} />Repetir pedido</Botao>
                  {zap && <a href={linkWhatsApp(zap, `Oi! Quero falar do pedido ${p.number}.`)} target="_blank" rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#00E5FF]">Falar deste pedido</a>}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </main>
  )
}
