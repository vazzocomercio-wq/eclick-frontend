'use client'

import { Fragment, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Printer, Package } from 'lucide-react'
import { fulfillmentApi, type PickTask, type KitComponente } from '../_lib/api'
import { thumbUrl } from '../_components/ProductThumb'
import { chavePacote, refPacote } from '../_lib/pacote'

/**
 * Lista de separação IMPRESSA (A4, preto e branco).
 *  - Por pedido: um bloco por pedido, itens na ordem da prateleira.
 *  - Por produto: consolidada — pega N unidades de cada SKU de uma vez e
 *    distribui nos pedidos na bancada.
 * Imprime pelo próprio navegador (Ctrl+P / botão) — sai em qualquer impressora ou PDF.
 */
const WID_KEY = 'eclick_fulfillment_wid'
type Modo = 'pedido' | 'produto'
type Filtro = 'hoje' | 'urgentes' | 'todos'

const CANAL: Record<string, string> = { mercadolivre: 'ML', shopee: 'Shopee', tiktok: 'TikTok', amazon: 'Amazon', magalu: 'Magalu', loja: 'Loja', storefront: 'Loja', b2b: 'B2B' }

interface Pedido {
  foId: string; ref: string; cliente: string; apelido: string | null; canal: string; conta: string | null
  prazo: string | null; pedidos: number; tasks: PickTask[]
}

/** vence até o fim de hoje (ou já atrasado) */
function ehHoje(prazo: string | null) {
  if (!prazo) return false
  const fim = new Date(); fim.setHours(23, 59, 59, 999)
  return new Date(prazo).getTime() <= fim.getTime()
}
function urgente(prazo: string | null) {
  if (!prazo) return false
  return new Date(prazo).getTime() < Date.now() + 2 * 3600_000
}
function fmtPrazo(prazo: string | null) {
  if (!prazo) return 'sem prazo'
  const d = new Date(prazo)
  const atrasado = d.getTime() < Date.now()
  const txt = d.toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  return atrasado ? `ATRASADO · ${txt}` : `até ${txt}`
}
function refCurta(ref: string) { return ref.length > 8 ? `…${ref.slice(-6)}` : ref }

export default function ListaSeparacaoPage() {
  const [tasks, setTasks] = useState<PickTask[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [modo, setModo] = useState<Modo>('pedido')
  const [filtro, setFiltro] = useState<Filtro>('hoje')
  // tudo = a caixa inteira (inclui o que já foi bipado); separar = só o que falta pegar
  const [ver, setVer] = useState<'tudo' | 'separar'>('tudo')
  const [fora, setFora] = useState<Set<string>>(new Set()) // pedidos desmarcados
  const [agora] = useState(() => new Date())

  useEffect(() => {
    const wid = localStorage.getItem(WID_KEY) ?? undefined
    fulfillmentApi.pickQueue(wid).then(setTasks).catch((e) => setErr((e as Error).message))
  }, [])

  const pedidos = useMemo<Pedido[]>(() => {
    const map = new Map<string, Pedido>()
    for (const t of tasks ?? []) {
      const k = chavePacote(t)
      const p = map.get(k) ?? {
        foId: t.fulfillment_order_id,
        ref: t.order?.reference ?? t.fulfillment_order_id.slice(0, 8),
        cliente: t.order?.customer?.name ?? 'Cliente',
        apelido: t.order?.customerNickname ?? null,
        canal: CANAL[t.order?.platform ?? t.order?.channel ?? ''] ?? (t.order?.platform ?? t.order?.channel ?? '—'),
        conta: t.order?.accountLabel ?? null,
        prazo: t.sla_deadline,
        pedidos: 1,
        tasks: [],
      }
      p.tasks.push(t)
      if (t.sla_deadline && (!p.prazo || t.sla_deadline < p.prazo)) p.prazo = t.sla_deadline
      map.set(k, p)
    }
    const arr = [...map.values()]
    for (const p of arr) { const r = refPacote(p.tasks); p.ref = r.ref; p.pedidos = r.pedidos }
    for (const p of arr) p.tasks.sort((a, b) => (a.location_seq ?? Infinity) - (b.location_seq ?? Infinity) || a.sku.localeCompare(b.sku))
    arr.sort((a, b) => (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999'))
    if (filtro === 'urgentes') return arr.filter((p) => urgente(p.prazo))
    if (filtro === 'hoje') return arr.filter((p) => ehHoje(p.prazo))
    return arr
  }, [tasks, filtro])

  const selecionados = pedidos.filter((p) => !fora.has(p.foId))

  const produtos = useMemo(() => {
    const map = new Map<string, { sku: string; title: string | null; img: string | null; loc: string | null; seq: number; total: number; pedidos: Array<{ ref: string; qty: number }>; comps: KitComponente[] | null }>()
    for (const p of selecionados) for (const t of p.tasks) {
      const falta = Math.max(0, t.expected_qty - (t.picked_qty ?? 0))
      if (!falta) continue
      const g = map.get(t.sku) ?? { sku: t.sku, title: t.title, img: t.image_url ?? null, loc: t.location_code ?? null, seq: t.location_seq ?? Infinity, total: 0, pedidos: [], comps: t.components ?? null }
      g.total += falta
      g.pedidos.push({ ref: p.ref, qty: falta })
      map.set(t.sku, g)
    }
    return [...map.values()].sort((a, b) => a.seq - b.seq || a.sku.localeCompare(b.sku))
  }, [selecionados])

  const totalItens = selecionados.reduce((s, p) => s + p.tasks.reduce((x, t) => x + Math.max(0, t.expected_qty - (t.picked_qty ?? 0)), 0), 0)

  function alterna(foId: string) {
    setFora((prev) => { const n = new Set(prev); if (n.has(foId)) n.delete(foId); else n.add(foId); return n })
  }

  return (
    <div className="lista-print min-h-screen bg-white text-black">
      <style>{`
        @page { size: A4; margin: 10mm; }
        @media print {
          .no-print { display: none !important; }
          .lista-print { font-size: 11px; }
          .bloco { break-inside: avoid; }
          img { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      {/* Barra de controle (não sai no papel) */}
      <div className="no-print sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-zinc-200 bg-zinc-50 px-4 py-3">
        <Link href="/fulfillment/picking" className="flex items-center gap-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold"><ArrowLeft size={16} /> Voltar</Link>
        <div className="flex overflow-hidden rounded-lg border border-zinc-300 text-sm font-semibold">
          {(['pedido', 'produto'] as Modo[]).map((m) => (
            <button key={m} onClick={() => setModo(m)} className={`px-3 py-2 ${modo === m ? 'bg-black text-white' : 'bg-white'}`}>
              {m === 'pedido' ? 'Por pedido' : 'Por produto'}
            </button>
          ))}
        </div>
        <div className="flex overflow-hidden rounded-lg border border-zinc-300 text-sm font-semibold">
          {(['hoje', 'urgentes', 'todos'] as Filtro[]).map((f) => (
            <button key={f} onClick={() => setFiltro(f)} className={`px-3 py-2 ${filtro === f ? 'bg-black text-white' : 'bg-white'}`}>
              {f === 'hoje' ? 'Só de hoje' : f === 'todos' ? 'Todos (inclui próximos dias)' : 'Atrasados e vencendo (2h)'}
            </button>
          ))}
        </div>
        <div className="flex overflow-hidden rounded-lg border border-zinc-300 text-sm font-semibold">
          {(['tudo', 'separar'] as const).map((v) => (
            <button key={v} onClick={() => setVer(v)} className={`px-3 py-2 ${ver === v ? 'bg-black text-white' : 'bg-white'}`}>
              {v === 'tudo' ? 'Tudo' : 'Só a separar'}
            </button>
          ))}
        </div>
        <span className="text-xs text-zinc-500">Desmarque pedidos para tirar da lista.</span>
        <Link href="/fulfillment/carrinho" className="rounded-lg border border-black px-3 py-2 text-sm font-semibold">✓ Confirmar separação</Link>
        <button onClick={() => window.print()} disabled={!selecionados.length}
          className="ml-auto flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-bold text-white disabled:opacity-40">
          <Printer size={16} /> Imprimir
        </button>
      </div>

      <div className="mx-auto max-w-[800px] px-4 py-4">
        {/* Cabeçalho do papel */}
        <header className="mb-3 flex items-end justify-between border-b-2 border-black pb-2">
          <div>
            <h1 className="text-xl font-black">Lista de separação — {modo === 'pedido' ? 'por pedido' : 'por produto'}</h1>
            <p className="text-xs">{agora.toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}{filtro === 'urgentes' ? ' · só atrasados e vencendo' : filtro === 'hoje' ? ' · despachar hoje (inclui atrasados)' : ' · todos, inclui próximos dias'}</p>
          </div>
          <div className="text-right text-sm font-bold">
            {selecionados.length} {selecionados.length === 1 ? 'pedido' : 'pedidos'} · {totalItens} {totalItens === 1 ? 'unidade' : 'unidades'}
            {modo === 'produto' && <div className="text-xs font-normal">{produtos.length} {produtos.length === 1 ? 'produto' : 'produtos'} diferentes</div>}
          </div>
        </header>

        {err && <p className="no-print rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        {!tasks && !err && <p className="no-print py-10 text-center text-sm text-zinc-500">Carregando a fila…</p>}
        {tasks && pedidos.length === 0 && <p className="py-10 text-center text-sm text-zinc-500">Nenhum pedido na fila{filtro === 'urgentes' ? ' atrasado ou vencendo' : filtro === 'hoje' ? ' para despachar hoje' : ''}.</p>}

        {modo === 'pedido' && (
          <div className="flex flex-col gap-2.5">
            {pedidos.map((p) => {
              const off = fora.has(p.foId)
              return (
                <section key={p.foId} className={`bloco rounded border border-zinc-400 ${off ? 'no-print opacity-40' : ''}`}>
                  <div className="flex items-start gap-2 border-b border-zinc-300 bg-zinc-100 px-2.5 py-1.5">
                    <input type="checkbox" checked={!off} onChange={() => alterna(p.foId)} className="no-print mt-1 h-4 w-4" aria-label="Incluir na impressão" />
                    <span className="mt-0.5 hidden h-4 w-4 shrink-0 border-2 border-black print:inline-block" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-base font-black tabular-nums">#{p.ref}</span>
                        <span className="rounded border border-black px-1 text-[10px] font-bold">{p.canal}</span>
                        {p.conta && <span className="text-[11px] text-zinc-600">{p.conta}</span>}
                        {p.pedidos > 1 && <span className="rounded bg-black px-1 text-[10px] font-bold text-white">1 CAIXA · {p.pedidos} PEDIDOS</span>}
                      </div>
                      <div className="text-sm font-semibold">{p.cliente}{p.apelido && <span className="font-mono font-normal"> · @{p.apelido}</span>}</div>
                    </div>
                    <div className={`shrink-0 text-right text-xs font-bold ${urgente(p.prazo) ? 'underline' : ''}`}>{fmtPrazo(p.prazo)}</div>
                  </div>
                  <table className="w-full text-sm">
                    <tbody>
                      {p.tasks.filter((t) => ver === 'tudo' || t.status !== 'picked').map((t) => (
                        <Fragment key={t.id}>
                        <tr className={`${t.components?.length ? '' : 'border-b border-zinc-200 last:border-0'} ${t.status === 'picked' ? 'opacity-50' : ''}`}>
                          <td className="w-[58px] p-1.5"><Foto url={t.image_url} /></td>
                          <td className="w-[90px] px-1 font-mono text-xs font-bold">{t.location_code ?? '—'}</td>
                          <td className="px-1 py-1.5">
                            <div className="font-mono text-sm font-bold">{t.sku}{t.components?.length ? <span className="ml-1.5 rounded bg-black px-1 font-sans text-[10px] font-bold text-white">KIT · {t.components.reduce((s, c) => s + c.qty, 0)} peças</span> : null}</div>
                            <div className="text-xs leading-snug text-zinc-700">{t.title}</div>
                            {t.status === 'picked' && <div className="text-[11px] font-bold">✓ JÁ SEPARADO — vai na mesma caixa</div>}
                          </td>
                          <td className="w-[56px] px-1 text-center text-lg font-black tabular-nums">{t.expected_qty}×</td>
                          <td className="w-[36px] p-1.5">{t.status === 'picked' ? <span className="text-lg font-black">✓</span> : <span className="inline-block h-5 w-5 border-2 border-black" />}</td>
                        </tr>
                        {t.components?.map((c, ci) => (
                          <tr key={c.sku} className={ci === t.components!.length - 1 ? 'border-b border-zinc-200' : ''}>
                            <td className="w-[58px] py-0.5 pl-4 pr-1.5"><Foto url={c.image_url} small /></td>
                            <td className="w-[90px] px-1 text-[10px] text-zinc-500">{ci === 0 ? 'se avulso:' : ''}</td>
                            <td className="border-l-2 border-black py-0.5 pl-2 pr-1">
                              <span className="font-mono text-xs font-bold">{c.sku}</span>
                              <span className="ml-1.5 text-[11px] leading-snug text-zinc-700">{c.name}</span>
                            </td>
                            <td className="w-[56px] px-1 text-center text-sm font-bold tabular-nums">{c.qty * t.expected_qty}×</td>
                            <td className="w-[36px] p-1.5 pl-2.5"><span className="inline-block h-3.5 w-3.5 border border-black" /></td>
                          </tr>
                        ))}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </section>
              )
            })}
          </div>
        )}

        {modo === 'produto' && (
          <table className="w-full border border-zinc-400 text-sm">
            <thead className="bg-zinc-100 text-left text-[11px] uppercase">
              <tr className="border-b border-zinc-400">
                <th className="p-1.5">Foto</th><th className="px-1">Endereço</th><th className="px-1">Produto</th>
                <th className="px-1 text-center">Pegar</th><th className="px-1">Distribuir nos pedidos</th><th className="p-1.5">✓</th>
              </tr>
            </thead>
            <tbody>
              {produtos.map((g) => (
                <tr key={g.sku} className="bloco border-b border-zinc-300 align-top">
                  <td className="w-[58px] p-1.5"><Foto url={g.img} /></td>
                  <td className="w-[80px] px-1 pt-2 font-mono text-xs font-bold">{g.loc ?? '—'}</td>
                  <td className="px-1 py-1.5">
                    <div className="font-mono text-sm font-bold">{g.sku}{g.comps?.length ? <span className="ml-1.5 rounded bg-black px-1 font-sans text-[10px] font-bold text-white">KIT</span> : null}</div>
                    <div className="text-xs leading-snug text-zinc-700">{g.title}</div>
                    {g.comps?.length ? (
                      <div className="mt-1 border-l-2 border-black pl-2">
                        <div className="text-[10px] text-zinc-500">se avulso, pegar:</div>
                        {g.comps.map((c) => (
                          <div key={c.sku} className="flex items-center gap-1 text-[11px] leading-snug">
                            <span className="inline-block h-3 w-3 shrink-0 border border-black" />
                            <b className="tabular-nums">{c.qty * g.total}×</b> <span className="font-mono font-bold">{c.sku}</span> <span className="text-zinc-700">{c.name}</span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </td>
                  <td className="w-[60px] px-1 pt-1 text-center text-2xl font-black tabular-nums">{g.total}</td>
                  <td className="w-[190px] px-1 py-1.5 text-xs">
                    {g.pedidos.map((x, i) => (
                      <div key={i} className="flex items-center gap-1 font-mono">
                        <span className="inline-block h-3 w-3 shrink-0 border border-black" /> #{refCurta(x.ref)} <b>{x.qty}×</b>
                      </div>
                    ))}
                  </td>
                  <td className="w-[36px] p-1.5"><span className="inline-block h-5 w-5 border-2 border-black" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <footer className="mt-4 flex justify-between border-t border-zinc-300 pt-2 text-[10px] text-zinc-500">
          <span>Separado por: ____________________</span>
          <span>Conferido por: ____________________</span>
          <span>e-Click · Separação</span>
        </footer>
      </div>
    </div>
  )
}

function Foto({ url, small }: { url?: string | null; small?: boolean }) {
  if (!url) return <div className={`flex ${small ? 'h-8 w-8' : 'h-12 w-12'} items-center justify-center rounded border border-zinc-300`}><Package size={small ? 12 : 18} className="text-zinc-400" /></div>
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={thumbUrl(url, 120)} alt="" className={`${small ? 'h-8 w-8' : 'h-12 w-12'} rounded border border-zinc-300 object-contain`} />
}
