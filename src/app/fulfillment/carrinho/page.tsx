'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ShoppingCart, Check, Printer } from 'lucide-react'
import { Scanner } from '../_components/Scanner'
import { ProductThumb } from '../_components/ProductThumb'
import { fulfillmentApi, type PickTask } from '../_lib/api'
import { feedbackOk, feedbackError, feedbackDone } from '../_lib/feedback'
import { chavePacote, refPacote, lerVerItens, salvarVerItens, mostraItem, type VerItens } from '../_lib/pacote'

/**
 * CONFIRMAR SEPARAÇÃO — passo entre a lista impressa e a bipagem.
 * O separador pegou os itens no carrinho e confirma aqui: BIPA o produto (marca o
 * próximo item igual ainda fora do carrinho, do pedido mais urgente) ou TICA.
 * Pedido com todos os itens no carrinho fica liberado pra bipagem/nota/etiqueta.
 */

const WID_KEY = 'eclick_fulfillment_wid'
type Janela = 'hoje' | 'todos'

function ehHoje(prazo: string | null) {
  if (!prazo) return false
  const fim = new Date(); fim.setHours(23, 59, 59, 999)
  return new Date(prazo).getTime() <= fim.getTime()
}
const norm = (s: string | null | undefined) => String(s ?? '').trim().toUpperCase().replace(/\s+/g, '')
function candidatos(raw: string): string[] {
  const s = raw.trim()
  const out = new Set([norm(s)])
  const m = s.match(/^(sku|ean|gtin|cod)\s*[:=]\s*(.+)$/i)
  if (m) out.add(norm(m[2]))
  if (s.startsWith('{')) {
    try { const j = JSON.parse(s) as Record<string, unknown>; for (const k of ['sku', 'ean', 'gtin']) if (typeof j[k] === 'string') out.add(norm(j[k] as string)) } catch { /* texto cru */ }
  }
  if (/^https?:\/\//i.test(s)) out.add(norm(s.split(/[/?#]/).filter(Boolean).pop()))
  return [...out].filter(Boolean)
}

interface Pedido { foId: string; ref: string; pedidos: number; cliente: string; prazo: string | null; tasks: PickTask[] }

export default function CarrinhoPage() {
  const [tasks, setTasks] = useState<PickTask[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [janela, setJanela] = useState<Janela>('hoje')
  const [busy, setBusy] = useState(false)
  const [ver, setVer] = useState<VerItens>(lerVerItens)

  const load = useCallback(async () => {
    try { setTasks(await fulfillmentApi.pickQueue(localStorage.getItem(WID_KEY) ?? undefined)); setErr(null) }
    catch (e) { setErr((e as Error).message) }
  }, [])
  useEffect(() => { void load() }, [load])

  const pedidos = useMemo<Pedido[]>(() => {
    const map = new Map<string, Pedido>()
    for (const t of tasks ?? []) {
      // 'picked' = já bipado de outro pedido da mesma caixa: aparece (filtro Tudo), não conta
      if (t.status !== 'pending' && t.status !== 'in_progress' && t.status !== 'picked') continue
      const k = chavePacote(t)
      const p = map.get(k) ?? { foId: t.fulfillment_order_id, ref: t.order?.reference ?? t.fulfillment_order_id.slice(0, 8), pedidos: 1, cliente: t.order?.customer?.name ?? 'Cliente', prazo: t.sla_deadline, tasks: [] }
      p.tasks.push(t)
      if (t.sla_deadline && (!p.prazo || t.sla_deadline < p.prazo)) p.prazo = t.sla_deadline
      map.set(k, p)
    }
    for (const p of map.values()) { const r = refPacote(p.tasks); p.ref = r.ref; p.pedidos = r.pedidos }
    const arr = [...map.values()].filter((p) => p.tasks.some((t) => t.status !== 'picked')).sort((a, b) => (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999'))
    return janela === 'hoje' ? arr.filter((p) => ehHoje(p.prazo)) : arr
  }, [tasks, janela])

  const aSeparar = (p: Pedido) => p.tasks.filter((t) => t.status !== 'picked')
  const completos = pedidos.filter((p) => aSeparar(p).every((t) => t.staged_at)).length

  async function marcar(ids: string[], staged: boolean) {
    if (!ids.length) return
    const antes = tasks
    const agora = new Date().toISOString()
    setTasks((prev) => (prev ?? []).map((t) => (ids.includes(t.id) ? { ...t, staged_at: staged ? agora : null } : t)))
    try { await fulfillmentApi.stageTasks(ids, staged) }
    catch (e) { setTasks(antes); setMsg({ ok: false, t: (e as Error).message }); feedbackError() }
  }

  async function onScan(code: string) {
    if (busy) return
    setBusy(true); setMsg(null)
    try {
      const cs = candidatos(code)
      const bate = (t: PickTask) => cs.includes(norm(t.sku)) || (!!t.expected_barcode && cs.includes(norm(t.expected_barcode)))
      const todos = pedidos.flatMap(aSeparar).filter(bate)
      const alvo = todos.find((t) => !t.staged_at)
      if (!alvo) {
        feedbackError()
        setMsg({ ok: false, t: todos.length ? `Todos os ${code} da lista já estão no carrinho.` : `${code} não está em nenhum pedido desta lista.` })
        return
      }
      await marcar([alvo.id], true)
      const ped = pedidos.find((p) => p.tasks.some((t) => t.id === alvo.id))
      const fechou = ped ? aSeparar(ped).every((t) => t.id === alvo.id || t.staged_at) : false
      if (fechou) feedbackDone(); else feedbackOk()
      setMsg({ ok: true, t: `${alvo.expected_qty}× ${alvo.sku} → pedido #${ped?.ref ?? ''}${fechou ? ' · pedido completo no carrinho ✓' : ''}` })
    } finally { setBusy(false) }
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center gap-3 pt-1">
        <Link href="/fulfillment" className="rounded-xl p-2.5" style={{ background: '#18181b' }} aria-label="Voltar"><ArrowLeft size={20} /></Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold">Confirmar separação</h1>
          <p className="text-xs" style={{ color: '#71717a' }}>Bipe ou tique o que já está no carrinho</p>
        </div>
        <Link href="/fulfillment/lista" className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold" style={{ background: '#18181b', color: '#00E5FF' }}>
          <Printer size={16} /> Lista
        </Link>
      </header>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl p-3" style={{ background: '#4ADE5014', border: '1px solid #4ADE5055' }}>
          <div className="text-xs font-semibold" style={{ color: '#4ADE50' }}>Prontos p/ bipagem</div>
          <div className="text-2xl font-black tabular-nums">{completos}<span className="text-base font-semibold" style={{ color: '#71717a' }}> / {pedidos.length}</span></div>
        </div>
        <div className="flex overflow-hidden rounded-xl text-sm font-semibold" style={{ border: '1px solid rgba(255,255,255,0.08)' }}>
          {(['hoje', 'todos'] as Janela[]).map((j) => (
            <button key={j} onClick={() => setJanela(j)} className="flex-1" style={{ background: janela === j ? '#00E5FF1f' : '#0c0c10', color: janela === j ? '#00E5FF' : '#a1a1aa' }}>
              {j === 'hoje' ? 'Hoje' : 'Todos'}
            </button>
          ))}
        </div>
      </div>

      <div className="flex overflow-hidden rounded-xl text-sm font-semibold" style={{ border: '1px solid rgba(255,255,255,0.08)' }}>
          {(['tudo', 'separar'] as VerItens[]).map((v) => (
            <button key={v} onClick={() => { setVer(v); salvarVerItens(v) }} className="min-h-11 flex-1 px-2" style={{ background: ver === v ? '#00E5FF1f' : '#0c0c10', color: ver === v ? '#00E5FF' : '#a1a1aa' }}>
              {v === 'tudo' ? 'Tudo' : 'Só a separar'}
            </button>
          ))}
        </div>

      <Scanner onScan={onScan} disabled={busy} hint="Bipe o produto que entrou no carrinho" />
      {msg && <div className="rounded-xl p-3 text-center text-sm font-semibold" style={{ background: msg.ok ? 'rgba(74,222,80,0.10)' : 'rgba(239,68,68,0.12)', color: msg.ok ? '#4ADE50' : '#f87171' }}>{msg.t}</div>}
      {err && <div className="rounded-xl p-3 text-sm" style={{ background: 'rgba(239,68,68,0.10)', color: '#f87171' }}>{err}</div>}
      {completos > 0 && (
        <Link href="/fulfillment/picking" className="rounded-xl py-3 text-center text-sm font-bold" style={{ background: '#4ADE50', color: '#06210d' }}>
          Ir para bipagem / nota / etiqueta ({completos})
        </Link>
      )}

      {tasks === null && !err && <p className="py-8 text-center text-sm" style={{ color: '#71717a' }}>Carregando…</p>}
      {tasks && pedidos.length === 0 && <p className="py-8 text-center text-sm" style={{ color: '#71717a' }}>Nenhum pedido {janela === 'hoje' ? 'para hoje' : 'na fila'}.</p>}

      <ul className="flex flex-col gap-2">
        {pedidos.map((p) => {
          const ok = aSeparar(p).every((t) => t.staged_at)
          return (
            <li key={p.foId} className="rounded-2xl p-3" style={{ background: ok ? '#0c2814' : '#0c0c10', border: `1px solid ${ok ? '#4ADE5055' : 'rgba(255,255,255,0.08)'}` }}>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="font-bold tabular-nums">#{p.ref}</span>
                {p.pedidos > 1 && <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: '#FACC1522', color: '#fcd34d' }}>📦 1 caixa · {p.pedidos} pedidos</span>}
                <span className="min-w-0 flex-1 truncate text-sm" style={{ color: '#a1a1aa' }}>{p.cliente}</span>
                {ok
                  ? <span className="flex items-center gap-1 text-xs font-bold" style={{ color: '#4ADE50' }}><ShoppingCart size={14} /> no carrinho</span>
                  : <button onClick={() => void marcar(aSeparar(p).filter((t) => !t.staged_at).map((t) => t.id), true)} className="min-h-9 rounded-lg px-2.5 text-xs font-bold" style={{ background: '#18181b', color: '#00E5FF' }}>Marcar pedido todo</button>}
              </div>
              <ul className="flex flex-col gap-1.5">
                {p.tasks.filter((t) => mostraItem(t, ver)).map((t) => t.status === 'picked' ? (
                  <li key={t.id} className="flex items-center gap-2.5 rounded-xl p-1.5 opacity-50">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md" style={{ background: '#4ADE50' }}><Check size={18} color="#06210d" strokeWidth={3} /></span>
                    <ProductThumb url={t.image_url} alt={t.title ?? t.sku} size={44} />
                    <span className="shrink-0 text-lg font-black tabular-nums">{t.expected_qty}×</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-mono text-sm font-bold">{t.sku}</span>
                      <span className="block truncate text-xs font-semibold" style={{ color: '#4ADE50' }}>✓ já separado — vai na mesma caixa</span>
                    </span>
                  </li>
                ) : (
                  <li key={t.id}>
                    <button onClick={() => void marcar([t.id], !t.staged_at)} className="flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left" style={{ background: t.staged_at ? 'rgba(74,222,80,0.08)' : 'transparent' }}>
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md" style={{ border: `2px solid ${t.staged_at ? '#4ADE50' : '#52525b'}`, background: t.staged_at ? '#4ADE50' : 'transparent' }}>
                        {t.staged_at && <Check size={18} color="#06210d" strokeWidth={3} />}
                      </span>
                      <ProductThumb url={t.image_url} alt={t.title ?? t.sku} size={44} />
                      <span className="shrink-0 text-lg font-black tabular-nums">{t.expected_qty}×</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-mono text-sm font-bold">{t.sku}{t.components?.length ? <span className="ml-1.5 rounded px-1 font-sans text-[10px]" style={{ background: '#FFE60022', color: '#FFE600' }}>KIT</span> : null}</span>
                        {t.title && <span className="block truncate text-xs" style={{ color: '#a1a1aa' }}>{t.title}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
