'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Truck, Check, Printer, RefreshCw } from 'lucide-react'
import { Scanner } from '../_components/Scanner'
import { fulfillmentApi, type SaidaPacote, type Romaneio } from '../_lib/api'
import { feedbackOk, feedbackError, feedbackDone } from '../_lib/feedback'

/**
 * SAÍDA / EXPEDIÇÃO — último passo do CD.
 * Bipa a etiqueta de cada pacote pronto, confere "X de Y", vê o que falta e
 * confirma a saída do lote → romaneio (quem, quando, destino, pacotes) impresso.
 */

const WID_KEY = 'eclick_fulfillment_wid'
const CONF_KEY = 'eclick_saida_conferidos'
const LOGISTICA: Record<string, string> = {
  xd_drop_off: 'Agência ML', drop_off: 'Agência / Correios', cross_docking: 'Coleta ML', self_service: 'Flex',
}
const logistica = (t: string | null) => (t ? LOGISTICA[t] ?? t : 'Outros')
const norm = (s: unknown) => String(s ?? '').trim().toUpperCase().replace(/\s+/g, '')
function candidatos(raw: string): string[] {
  const s = raw.trim()
  const out = new Set([norm(s)])
  if (s.startsWith('{')) {
    // QR da etiqueta do ML: {"id":"44…","t":"lm"} — id = número do envio
    try { const j = JSON.parse(s) as Record<string, unknown>; for (const k of ['id', 'shipment_id', 'tracking', 'order_id']) if (j[k] != null) out.add(norm(j[k])) } catch { /* texto cru */ }
  }
  if (/^https?:\/\//i.test(s)) out.add(norm(s.split(/[/?#]/).filter(Boolean).pop()))
  const digitos = s.replace(/\D/g, '')
  if (digitos.length >= 8) out.add(digitos)
  return [...out].filter(Boolean)
}
const fmtHora = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export default function SaidaPage() {
  const [pacotes, setPacotes] = useState<SaidaPacote[] | null>(null)
  const [conf, setConf] = useState<Set<string>>(new Set())
  const [grupo, setGrupo] = useState<string>('todos')
  const [destino, setDestino] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [feito, setFeito] = useState<Romaneio | null>(null)
  const [historico, setHistorico] = useState<Romaneio[]>([])
  const [imprimir, setImprimir] = useState<Romaneio | null>(null)

  const load = useCallback(async () => {
    try {
      const [q, h] = await Promise.all([
        fulfillmentApi.saida(localStorage.getItem(WID_KEY) ?? undefined),
        fulfillmentApi.romaneios(8).catch(() => [] as Romaneio[]),
      ])
      setPacotes(q.pacotes); setHistorico(h); setErr(null)
      const salvos = new Set<string>(JSON.parse(localStorage.getItem(CONF_KEY) ?? '[]') as string[])
      setConf(new Set(q.pacotes.filter((p) => salvos.has(p.id)).map((p) => p.id)))
    } catch (e) { setErr((e as Error).message) }
  }, [])
  useEffect(() => { void load() }, [load])
  useEffect(() => { localStorage.setItem(CONF_KEY, JSON.stringify([...conf])) }, [conf])
  useEffect(() => {
    if (!imprimir) return
    const t = setTimeout(() => { window.print(); setImprimir(null) }, 150)
    return () => clearTimeout(t)
  }, [imprimir])

  const grupos = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of pacotes ?? []) m.set(logistica(p.logisticType), (m.get(logistica(p.logisticType)) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [pacotes])
  const lista = useMemo(() => (pacotes ?? []).filter((p) => grupo === 'todos' || logistica(p.logisticType) === grupo), [pacotes, grupo])
  const conferidos = lista.filter((p) => conf.has(p.id))
  const faltam = lista.filter((p) => !conf.has(p.id))

  function onScan(code: string) {
    setMsg(null)
    const cs = candidatos(code)
    const p = (pacotes ?? []).find((x) => x.codes.some((c) => cs.includes(norm(c))))
    if (!p) { feedbackError(); setMsg({ ok: false, t: `Pacote ${code} não está na lista de prontos para sair.` }); return }
    if (conf.has(p.id)) { feedbackError(); setMsg({ ok: false, t: `#${p.reference} já foi bipado.` }); return }
    if (grupo !== 'todos' && logistica(p.logisticType) !== grupo) {
      feedbackError(); setMsg({ ok: false, t: `#${p.reference} é de ${logistica(p.logisticType)} — não deste lote (${grupo}).` }); return
    }
    const novo = new Set(conf); novo.add(p.id); setConf(novo)
    const total = lista.filter((x) => novo.has(x.id)).length
    if (total === lista.length) feedbackDone(); else feedbackOk()
    setMsg({ ok: true, t: `✓ #${p.reference} · ${p.customerName ?? ''} — ${total} de ${lista.length}` })
  }

  function alterna(id: string) {
    setConf((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })
  }

  async function confirmar() {
    if (!conferidos.length) return
    if (faltam.length && !window.confirm(`Faltam ${faltam.length} pacote(s) deste lote. Confirmar a saída só dos ${conferidos.length} conferidos?`)) return
    setBusy(true); setMsg(null)
    try {
      const r = await fulfillmentApi.confirmarSaida({
        foIds: conferidos.flatMap((p) => p.foIds ?? [p.id]), pacotes: conferidos.length, expected: lista.length,
        destino: destino || (grupo !== 'todos' ? grupo : null),
      })
      feedbackDone()
      const rom: Romaneio = {
        id: r.romaneioId ?? '', created_at: r.createdAt, created_by: null, destino: destino || (grupo !== 'todos' ? grupo : null), notes: null,
        packages: conferidos.length, expected: lista.length, fo_ids: conferidos.flatMap((p) => p.foIds ?? [p.id]),
        pedidos: conferidos.map((p) => ({ id: p.id, reference: p.reference, customer: p.customerName, logisticType: p.logisticType, tracking: p.tracking })),
      }
      setFeito(rom)
      setConf((prev) => { const n = new Set(prev); for (const p of conferidos) n.delete(p.id); return n })
      void load()
    } catch (e) { setMsg({ ok: false, t: (e as Error).message }); feedbackError() }
    finally { setBusy(false) }
  }

  return (
    <div className="flex flex-col gap-4">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #romaneio-print, #romaneio-print * { visibility: visible !important; }
          #romaneio-print { position: absolute; inset: 0; display: block !important; background: #fff; color: #000; padding: 10mm; }
          @page { size: A4; margin: 8mm; }
        }
      `}</style>

      <header className="flex flex-wrap items-center gap-3 pt-1">
        <Link href="/fulfillment" className="rounded-xl p-2.5" style={{ background: '#18181b' }} aria-label="Voltar"><ArrowLeft size={20} /></Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold">Saída · expedição</h1>
          <p className="text-xs" style={{ color: '#71717a' }}>Bipe a etiqueta de cada pacote que está saindo</p>
        </div>
        <button onClick={() => void load()} className="grid min-h-11 min-w-11 place-items-center rounded-xl" style={{ background: '#18181b', color: '#00E5FF' }} aria-label="Atualizar"><RefreshCw size={18} /></button>
      </header>

      {feito && (
        <div className="rounded-2xl p-4" style={{ background: '#0c2814', border: '1px solid #4ADE5055' }}>
          <div className="flex items-center gap-2 text-lg font-bold"><Check size={22} color="#4ADE50" /> Saída confirmada — {feito.packages} pacote(s)</div>
          <p className="mt-1 text-sm" style={{ color: '#a1a1aa' }}>{fmtHora(feito.created_at)}{feito.destino ? ` · ${feito.destino}` : ''}{feito.expected > feito.packages ? ` · ${feito.expected - feito.packages} ficaram` : ''}</p>
          <div className="mt-3 flex gap-2">
            <button onClick={() => setImprimir(feito)} className="flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold" style={{ background: '#4ADE50', color: '#06210d' }}><Printer size={16} /> Imprimir romaneio</button>
            <button onClick={() => setFeito(null)} className="rounded-xl px-4 py-3 text-sm font-semibold" style={{ background: '#18181b' }}>Fechar</button>
          </div>
        </div>
      )}

      {grupos.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {[['todos', pacotes?.length ?? 0] as [string, number], ...grupos].map(([g, n]) => (
            <button key={g} onClick={() => setGrupo(g)} className="min-h-10 rounded-full px-3 text-sm font-semibold"
              style={{ background: grupo === g ? '#00E5FF1f' : '#0c0c10', color: grupo === g ? '#00E5FF' : '#a1a1aa', border: `1px solid ${grupo === g ? '#00E5FF77' : 'rgba(255,255,255,0.08)'}` }}>
              {g === 'todos' ? 'Todos' : g} ({n})
            </button>
          ))}
        </div>
      )}

      <div className="rounded-2xl p-4 text-center" style={{ background: '#0c0c10', border: `1px solid ${lista.length && !faltam.length ? '#4ADE50' : 'rgba(255,255,255,0.08)'}` }}>
        <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#71717a' }}>Pacotes conferidos</div>
        <div className="text-5xl font-black tabular-nums">
          <span style={{ color: lista.length && !faltam.length ? '#4ADE50' : '#fafafa' }}>{conferidos.length}</span>
          <span className="text-2xl" style={{ color: '#52525b' }}> / {lista.length}</span>
        </div>
        {faltam.length > 0 && conferidos.length > 0 && <div className="mt-1 text-sm font-semibold" style={{ color: '#fcd34d' }}>Faltam {faltam.length}</div>}
      </div>

      <Scanner onScan={onScan} disabled={busy} hint="Bipe a etiqueta do pacote (código de barras ou QR)" />
      {msg && <div className="rounded-xl p-3 text-center text-sm font-semibold" style={{ background: msg.ok ? 'rgba(74,222,80,0.10)' : 'rgba(239,68,68,0.12)', color: msg.ok ? '#4ADE50' : '#f87171' }}>{msg.t}</div>}
      {err && <div className="rounded-xl p-3 text-sm" style={{ background: 'rgba(239,68,68,0.10)', color: '#f87171' }}>{err}</div>}

      {conferidos.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl p-3" style={{ background: '#0c0c10', border: '1px solid rgba(255,255,255,0.08)' }}>
          <input value={destino} onChange={(e) => setDestino(e.target.value)} placeholder={`Destino (ex.: ${grupo !== 'todos' ? grupo : 'Agência ML'}, motorista…) — opcional`}
            className="min-h-11 rounded-xl px-3 text-sm outline-none" style={{ background: '#18181b', color: '#fafafa' }} />
          <button onClick={() => void confirmar()} disabled={busy} className="flex items-center justify-center gap-2 rounded-xl py-4 text-base font-bold disabled:opacity-50" style={{ background: '#4ADE50', color: '#06210d' }}>
            <Truck size={20} /> Confirmar saída ({conferidos.length} pacote{conferidos.length > 1 ? 's' : ''})
          </button>
        </div>
      )}

      {pacotes === null && !err && <p className="py-8 text-center text-sm" style={{ color: '#71717a' }}>Carregando…</p>}
      {pacotes && pacotes.length === 0 && <p className="py-8 text-center text-sm" style={{ color: '#71717a' }}>Nenhum pacote pronto para sair. Os pedidos chegam aqui depois da bipagem com etiqueta.</p>}

      {[['Faltam bipar', faltam] as const, ['Conferidos', conferidos] as const].map(([titulo, arr]) => arr.length > 0 && (
        <section key={titulo}>
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: titulo === 'Conferidos' ? '#4ADE50' : '#71717a' }}>{titulo} ({arr.length})</h2>
          <ul className="flex flex-col gap-1.5">
            {arr.map((p) => {
              const ok = conf.has(p.id)
              return (
                <li key={p.id}>
                  <button onClick={() => alterna(p.id)} className="flex w-full items-center gap-3 rounded-xl p-3 text-left"
                    style={{ background: ok ? 'rgba(74,222,80,0.08)' : '#0c0c10', border: `1px solid ${ok ? '#4ADE5055' : 'rgba(255,255,255,0.06)'}` }}>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md" style={{ border: `2px solid ${ok ? '#4ADE50' : '#52525b'}`, background: ok ? '#4ADE50' : 'transparent' }}>
                      {ok && <Check size={18} color="#06210d" strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold tabular-nums">#{p.reference}</span>
                      <span className="block truncate text-xs" style={{ color: '#a1a1aa' }}>{p.customerName ?? 'Cliente'} · {p.itemsCount} item(ns){p.account ? ` · ${p.account}` : ''}</span>
                    </span>
                    <span className="shrink-0 text-right text-[11px]" style={{ color: '#71717a' }}>
                      {logistica(p.logisticType)}
                      {p.tracking && <span className="block font-mono">{p.tracking}</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      {historico.length > 0 && (
        <section>
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: '#71717a' }}>Últimas saídas</h2>
          <ul className="flex flex-col gap-1.5">
            {historico.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-xl p-3" style={{ background: '#0c0c10', border: '1px solid rgba(255,255,255,0.06)' }}>
                <Truck size={18} color="#71717a" className="shrink-0" />
                <span className="min-w-0 flex-1 text-sm">
                  <b>{r.packages}</b> pacote(s){r.expected > r.packages ? <span style={{ color: '#fcd34d' }}> de {r.expected}</span> : ''}
                  <span className="block truncate text-xs" style={{ color: '#71717a' }}>{fmtHora(r.created_at)}{r.destino ? ` · ${r.destino}` : ''}</span>
                </span>
                <button onClick={() => setImprimir(r)} className="grid min-h-10 min-w-10 place-items-center rounded-lg" style={{ background: '#18181b', color: '#00E5FF' }} aria-label="Imprimir romaneio"><Printer size={16} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Romaneio impresso (A4, só aparece no papel) */}
      {imprimir && (
        <div id="romaneio-print" style={{ display: 'none' }}>
          <h1 style={{ fontSize: 20, fontWeight: 900 }}>Romaneio de saída</h1>
          <p style={{ fontSize: 12 }}>{fmtHora(imprimir.created_at)}{imprimir.destino ? ` · Destino: ${imprimir.destino}` : ''} · <b>{imprimir.packages} pacote(s)</b>{imprimir.expected > imprimir.packages ? ` (de ${imprimir.expected} previstos)` : ''}</p>
          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 10, fontSize: 12 }}>
            <thead><tr>{['#', 'Pedido', 'Cliente', 'Envio', 'Rastreio', '✓'].map((h) => <th key={h} style={{ border: '1px solid #000', padding: 4, textAlign: 'left' }}>{h}</th>)}</tr></thead>
            <tbody>
              {imprimir.pedidos.map((p, i) => (
                <tr key={p.id}>
                  <td style={{ border: '1px solid #000', padding: 4 }}>{i + 1}</td>
                  <td style={{ border: '1px solid #000', padding: 4, fontFamily: 'monospace' }}>{p.reference}</td>
                  <td style={{ border: '1px solid #000', padding: 4 }}>{p.customer ?? ''}</td>
                  <td style={{ border: '1px solid #000', padding: 4 }}>{logistica(p.logisticType)}</td>
                  <td style={{ border: '1px solid #000', padding: 4, fontFamily: 'monospace' }}>{p.tracking ?? ''}</td>
                  <td style={{ border: '1px solid #000', padding: 4, width: 24 }} />
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 40, fontSize: 12 }}>
            <span>Conferido por: ______________________</span>
            <span>Recebido por (motorista/agência): ______________________</span>
          </div>
        </div>
      )}
    </div>
  )
}
