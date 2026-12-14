'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, RefreshCw, Warehouse, Info } from 'lucide-react'
import { fulfillmentApi, type FullData, type FullEtapa } from '../_lib/api'
import { ProductThumb } from '../_components/ProductThumb'

/**
 * Full (Mercado Livre) — SÓ ACOMPANHAMENTO. O ML guarda o estoque no galpão
 * dele, separa e despacha; nada daqui entra na fila do nosso CD.
 */
const ETAPAS: Array<{ key: FullEtapa; label: string; color: string }> = [
  { key: 'no_cd_ml',  label: 'No CD do ML', color: '#FFE600' },
  { key: 'enviado',   label: 'Enviados',    color: '#00E5FF' },
  { key: 'entregue',  label: 'Entregues',   color: '#4ADE50' },
  { key: 'cancelado', label: 'Cancelados',  color: '#f87171' },
]
const PERIODOS = [7, 15, 30, 60]

export default function FullPage() {
  const [data, setData] = useState<FullData | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [etapa, setEtapa] = useState<FullEtapa>('no_cd_ml')
  const [dias, setDias] = useState(30)

  const load = useCallback(async () => {
    setLoading(true)
    try { setData(await fulfillmentApi.full(dias)); setErr(null) }
    catch (e) { setErr((e as Error).message) }
    finally { setLoading(false) }
  }, [dias])
  useEffect(() => { void load() }, [load])

  const lista = useMemo(() => (data?.orders ?? []).filter((o) => o.etapa === etapa), [data, etapa])
  const unidades = lista.reduce((s, o) => s + o.items.reduce((x, i) => x + i.qty, 0), 0)
  const valor = lista.reduce((s, o) => s + o.total, 0)

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-3 pt-1">
        <Link href="/fulfillment" className="rounded-xl p-2.5" style={{ background: '#18181b' }}><ArrowLeft size={20} /></Link>
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-xl font-bold"><Warehouse size={20} color="#FFE600" /> Full · Mercado Livre</h1>
          <p className="text-xs" style={{ color: '#71717a' }}>Acompanhamento — não entra na separação do nosso CD</p>
        </div>
        <button onClick={() => void load()} className="rounded-xl p-2.5" style={{ background: '#18181b' }} aria-label="Atualizar"><RefreshCw size={18} color="#00E5FF" /></button>
      </header>

      <div className="flex items-start gap-2 rounded-xl p-3 text-xs" style={{ background: 'rgba(255,230,0,0.06)', border: '1px solid #FFE60033', color: '#d4d4d8' }}>
        <Info size={14} className="mt-0.5 shrink-0" color="#FFE600" />
        <span>No Full o estoque fica no galpão do Mercado Livre: <b>o ML separa, embala e envia</b>. Aqui é só para acompanhar as vendas. A fila de separação do CD mostra apenas os pedidos que <b>nós</b> despachamos.</span>
      </div>

      {/* Etapas (abas com contador) */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ETAPAS.map((e) => {
          const on = etapa === e.key
          return (
            <button key={e.key} onClick={() => setEtapa(e.key)} className="rounded-2xl p-3 text-left"
              style={{ background: on ? `${e.color}14` : '#0c0c10', border: `1px solid ${on ? e.color + '88' : 'rgba(255,255,255,0.08)'}` }}>
              <div className="text-xs font-semibold" style={{ color: on ? e.color : '#a1a1aa' }}>{e.label}</div>
              <div className="text-2xl font-black tabular-nums" style={{ color: on ? e.color : '#fafafa' }}>{data?.counts[e.key] ?? '—'}</div>
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: '#a1a1aa' }}>
        <span>Período:</span>
        {PERIODOS.map((d) => (
          <button key={d} onClick={() => setDias(d)} className="rounded-lg px-2.5 py-1 font-semibold"
            style={{ background: dias === d ? '#00E5FF22' : '#18181b', color: dias === d ? '#00E5FF' : '#a1a1aa' }}>{d} dias</button>
        ))}
        <span className="ml-auto tabular-nums">{lista.length} pedidos · {unidades} un. · {valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
      </div>

      {err && <div className="rounded-xl p-3 text-sm" style={{ background: 'rgba(239,68,68,0.10)', color: '#f87171', border: '1px solid rgba(239,68,68,0.3)' }}>{err}</div>}
      {loading && !data && <p className="py-8 text-center text-sm" style={{ color: '#52525b' }}>Carregando…</p>}
      {data && lista.length === 0 && <p className="py-8 text-center text-sm" style={{ color: '#52525b' }}>Nenhum pedido nesta etapa no período.</p>}

      <ul className="flex flex-col gap-2">
        {lista.map((o) => (
          <li key={o.id} className="rounded-2xl p-3.5" style={{ background: '#0c0c10', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="font-bold tabular-nums">#{o.packId ?? o.id}</span>
              <span className="text-xs tabular-nums" style={{ color: '#71717a' }}>
                {new Date(o.soldAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                {o.shippedAt && ` · enviado ${new Date(o.shippedAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`}
              </span>
            </div>
            <div className="mt-0.5 min-w-0 text-sm">
              <span className="font-semibold">{o.buyer || 'Comprador'}</span>
              {o.nickname && <span className="font-mono text-xs" style={{ color: '#00E5FF' }}> @{o.nickname}</span>}
            </div>
            <ul className="mt-2 flex flex-col gap-1.5">
              {o.items.map((it, i) => (
                <li key={i} className="flex min-w-0 items-center gap-2.5">
                  <ProductThumb url={it.image_url} alt={it.title ?? it.sku ?? ''} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-mono text-xs font-bold"><span style={{ color: '#FFE600' }}>{it.qty}×</span> {it.sku ?? '—'}</div>
                    <div className="line-clamp-2 text-xs leading-snug" style={{ color: '#a1a1aa' }}>{it.title}</div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-2 text-right text-sm font-bold tabular-nums">{o.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
          </li>
        ))}
      </ul>
    </div>
  )
}
