'use client'

import { useEffect, useMemo, useState, useCallback } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, AlertTriangle, Ban, ChevronRight, PackageSearch, Printer, ShoppingCart } from 'lucide-react'
import { Scanner } from '../_components/Scanner'
import { CameraCapture } from '../_components/CameraCapture'
import { ProductThumb } from '../_components/ProductThumb'
import { NotaEtiquetaAuto } from '../_components/NotaEtiquetaAuto'
import { EtiquetasProntas } from '../_components/EtiquetasProntas'
import { fulfillmentApi, ApiError, type PickTask } from '../_lib/api'
import { sendOrQueue } from '../_lib/offline'
import { chavePacote, refPacote, lerVerItens, salvarVerItens, mostraItem, type VerItens } from '../_lib/pacote'
import { feedbackOk, feedbackError, feedbackDone } from '../_lib/feedback'

const WID_KEY = 'eclick_fulfillment_wid'

interface OrderGroup {
  foId: string
  reference: string
  channel: string
  accountLabel: string | null
  platform: string | null
  company: string | null
  profile: string | null
  customer: string
  /** quantos pedidos do ML saem nesta caixa (carrinho do comprador) */
  pedidos: number
  tasks: PickTask[]
}

/** Prazo mais cedo entre os itens do pedido */
function prazoDo(g: { tasks: PickTask[] }): string | null {
  let p: string | null = null
  for (const t of g.tasks) if (t.sla_deadline && (!p || t.sla_deadline < p)) p = t.sla_deadline
  return p
}
/** Vence até o fim de hoje (ou já atrasado) */
function ehHoje(prazo: string | null): boolean {
  if (!prazo) return false
  const fim = new Date(); fim.setHours(23, 59, 59, 999)
  return new Date(prazo).getTime() <= fim.getTime()
}

export default function PickingPage() {
  const [groups, setGroups] = useState<OrderGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [activeFo, setActiveFo] = useState<string | null>(null)
  // padrão: só o que despacha HOJE (inclui atrasados); o resto fica a um toque
  const [janela, setJanela] = useState<'hoje' | 'proximos' | 'todos'>('hoje')
  // passo "Confirmar separação": por padrão a bipagem mostra só pedidos com TODOS os itens no carrinho
  const [soCarrinho, setSoCarrinho] = useState(true)
  const [ver, setVer] = useState<VerItens>(lerVerItens)
  const [err, setErr] = useState<string | null>(null)

  const wid = typeof window !== 'undefined' ? localStorage.getItem(WID_KEY) : null

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const tasks = await fulfillmentApi.pickQueue(wid ?? undefined)
      const map = new Map<string, OrderGroup>()
      for (const t of tasks) {
        const k = chavePacote(t)
        const g = map.get(k) ?? {
          foId: t.fulfillment_order_id,
          reference: t.order?.reference ?? t.fulfillment_order_id.slice(0, 8),
          channel: t.order?.channel ?? '—',
          accountLabel: t.order?.accountLabel ?? null,
          platform: t.order?.platform ?? null,
          company: t.order?.companyName ?? null,
          profile: t.order?.pick_profile ?? null,
          customer: t.order?.customer?.name ?? '',
          pedidos: 1,
          tasks: [],
        }
        g.tasks.push(t)
        map.set(k, g)
      }
      // ordena os itens de cada pedido pela ROTA (endereço); sem endereço por último
      const groups = [...map.values()]
      for (const g of groups) { const r = refPacote(g.tasks); g.reference = r.ref; g.pedidos = r.pedidos }
      for (const g of groups) g.tasks.sort((a, b) => (a.location_seq ?? Infinity) - (b.location_seq ?? Infinity))
      setGroups(groups)
      setErr(null)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [wid])

  useEffect(() => { load() }, [load])

  const active = useMemo(() => groups.find((g) => g.foId === activeFo) ?? null, [groups, activeFo])
  const prontos = useMemo(() => groups.filter((g) => g.tasks.length > 0 && g.tasks.every((t) => t.staged_at || t.status === 'picked')), [groups])
  const visiveis = soCarrinho ? prontos : groups

  if (active) {
    return <PickSession group={active} onExit={() => { setActiveFo(null); load() }} onChange={load} />
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-3 pt-1">
        <Link href="/fulfillment" className="rounded-xl p-2.5" style={{ background: '#18181b' }}><ArrowLeft size={20} /></Link>
        <h1 className="flex-1 text-xl font-bold">Separar pedidos</h1>
        <Link href="/fulfillment/lista" className="flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold" style={{ background: '#18181b', color: '#00E5FF' }} aria-label="Imprimir lista">
          <Printer size={16} /> <span className="hidden sm:inline">Lista</span>
        </Link>
        <Link href="/fulfillment/carrinho" className="flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold" style={{ background: '#18181b', color: '#4ADE50' }} aria-label="Confirmar separação">
          <ShoppingCart size={16} /> <span className="hidden sm:inline">Carrinho</span>
        </Link>
      </header>

      {err && <ErrBox msg={err} />}

      {loading && <SkeletonList />}

      <EtiquetasProntas />

      {!loading && groups.length === 0 && !err && (
        <Empty icon={<PackageSearch size={30} color="#52525b" />} text="Nenhum pedido na fila de separação." />
      )}

      {groups.length > 0 && (
        <div className="flex overflow-hidden rounded-xl text-sm font-semibold" style={{ border: '1px solid rgba(255,255,255,0.08)' }}>
          <button onClick={() => setSoCarrinho(true)} className="min-h-11 flex-1 px-2" style={{ background: soCarrinho ? '#4ADE501f' : '#0c0c10', color: soCarrinho ? '#4ADE50' : '#a1a1aa' }}>
            🛒 No carrinho ({prontos.length})
          </button>
          <button onClick={() => setSoCarrinho(false)} className="min-h-11 flex-1 px-2" style={{ background: !soCarrinho ? '#00E5FF1f' : '#0c0c10', color: !soCarrinho ? '#00E5FF' : '#a1a1aa' }}>
            Todos da fila ({groups.length})
          </button>
        </div>
      )}
      {groups.length > 0 && (
        <div className="flex overflow-hidden rounded-xl text-sm font-semibold" style={{ border: '1px solid rgba(255,255,255,0.08)' }}>
          {(['tudo', 'separar'] as VerItens[]).map((v) => (
            <button key={v} onClick={() => { setVer(v); salvarVerItens(v) }} className="min-h-11 flex-1 px-2" style={{ background: ver === v ? '#00E5FF1f' : '#0c0c10', color: ver === v ? '#00E5FF' : '#a1a1aa' }}>
              {v === 'tudo' ? 'Tudo' : 'Só a separar'}
            </button>
          ))}
        </div>
      )}
      {groups.length > 0 && soCarrinho && prontos.length === 0 && (
        <div className="rounded-xl p-4 text-center text-sm" style={{ background: '#0c0c10', border: '1px solid rgba(255,255,255,0.08)', color: '#a1a1aa' }}>
          Nenhum pedido confirmado no carrinho ainda.{' '}
          <Link href="/fulfillment/carrinho" className="font-semibold" style={{ color: '#00E5FF' }}>Confirmar separação →</Link>
        </div>
      )}

      {visiveis.length > 0 && (() => {
        const n = visiveis.filter((g) => ehHoje(prazoDo(g))).length
        const Aba = ({ id, rotulo, valor, cor }: { id: 'hoje' | 'proximos' | 'todos'; rotulo: string; valor: number; cor: string }) => {
          const on = janela === id
          return (
            <button onClick={() => setJanela(id)} aria-pressed={on}
              className="min-h-11 rounded-xl p-3 text-left transition"
              style={{ background: on ? `${cor}1f` : '#0c0c10', border: `${on ? 2 : 1}px solid ${on ? cor : 'rgba(255,255,255,0.08)'}` }}>
              <div className="text-xs font-semibold" style={{ color: on ? cor : '#a1a1aa' }}>{rotulo}</div>
              <div className="text-2xl font-black tabular-nums">{valor}</div>
            </button>
          )
        }
        return (
          <div className="grid grid-cols-3 gap-2">
            <Aba id="hoje" rotulo="Despachar hoje" valor={n} cor="#00E5FF" />
            <Aba id="proximos" rotulo="Próximos dias" valor={visiveis.length - n} cor="#a1a1aa" />
            <Aba id="todos" rotulo="Todos" valor={visiveis.length} cor="#a1a1aa" />
          </div>
        )
      })()}

      {visiveis.length > 0 && janela === 'hoje' && !visiveis.some((g) => ehHoje(prazoDo(g))) && (
        <div className="py-8 text-center text-sm" style={{ color: '#a1a1aa' }}>Nada para despachar hoje. 🎉 Veja “Próximos dias” para adiantar.</div>
      )}

      <ul className="flex flex-col gap-2">
        {[...visiveis].filter((g) => janela === 'todos' || (janela === 'hoje') === ehHoje(prazoDo(g))).sort((a, b) => (prazoDo(a) ?? '9999').localeCompare(prazoDo(b) ?? '9999')).map((g, gi, arr) => {
          const hoje = ehHoje(prazoDo(g))
          const divisor = gi === 0 || ehHoje(prazoDo(arr[gi - 1])) !== hoje
          const total = g.tasks.length
          const itensVis = g.tasks.filter((t) => mostraItem(t, ver))
          const done = g.tasks.filter((t) => t.status === 'picked').length
          const late = g.tasks.some((t) => t.sla_deadline && t.status !== 'picked' && new Date(t.sla_deadline).getTime() < Date.now())
          return (
            <li key={g.foId}>
              {divisor && (
                <div className="mb-2 mt-1 text-xs font-bold uppercase tracking-wider" style={{ color: hoje ? '#00E5FF' : '#71717a' }}>
                  {hoje ? 'Despachar hoje (inclui atrasados)' : 'Próximos dias'}
                </div>
              )}
              <button
                onClick={() => setActiveFo(g.foId)}
                className="flex w-full items-center gap-3 rounded-2xl p-4 text-left active:scale-[0.99] transition-transform"
                style={{ background: '#0c0c10', border: `1px solid ${late ? '#EF444455' : 'rgba(255,255,255,0.08)'}` }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-bold">#{g.reference}</span>
                    <ChannelPill platform={g.platform} channel={g.channel} label={g.accountLabel} />
                    <ProfilePill profile={g.profile} />
                    {g.pedidos > 1 && <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: '#FACC1522', color: '#fcd34d' }}>📦 1 CAIXA · {g.pedidos} PEDIDOS</span>}
                    {late && <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: '#EF444422', color: '#f87171' }}>ATRASADO</span>}
                  </div>
                  <div className="mt-0.5 truncate text-sm" style={{ color: '#a1a1aa' }}>{g.customer || 'Cliente'} · {total} {total === 1 ? 'item' : 'itens'}{g.company ? ` · ${g.company}` : ''}</div>
                  <ul className="mt-1.5 flex flex-col gap-0.5">
                    {itensVis.slice(0, 3).map((t) => (
                      <li key={t.id} className="truncate text-xs" style={t.status === 'picked' ? { opacity: 0.5 } : undefined}>
                        {t.status === 'picked' && <span style={{ color: '#4ADE50' }}>✓ </span>}
                        {t.location_code
                          ? <span className="font-mono font-semibold" style={{ color: '#00E5FF' }}>📍{t.location_code} </span>
                          : <span style={{ color: '#52525b' }}>📍— </span>}
                        <span className="tabular-nums" style={{ color: '#71717a' }}>{t.expected_qty}×</span>{' '}
                        <span className="font-mono" style={{ color: '#d4d4d8' }}>{t.sku}</span>
                        {t.title ? <span style={{ color: '#71717a' }}> · {t.title}</span> : null}
                      </li>
                    ))}
                    {itensVis.length > 3 && <li className="text-xs" style={{ color: '#52525b' }}>+{itensVis.length - 3} produto(s)</li>}
                  </ul>
                </div>
                <div className="shrink-0 text-sm font-semibold tabular-nums" style={{ color: done === total ? '#4ADE50' : '#71717a' }}>{done}/{total}</div>
                <ChevronRight size={18} color="#52525b" className="shrink-0" />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function PickSession({ group, onExit, onChange }: { group: OrderGroup; onExit: () => void; onChange: () => void }) {
  const [tasks, setTasks] = useState<PickTask[]>(group.tasks)
  const [flash, setFlash] = useState<'ok' | 'err' | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [showDamage, setShowDamage] = useState(false)
  const [setLoc, setSetLoc] = useState(false)

  // Item atual = primeiro não-concluído
  const idx = tasks.findIndex((t) => t.status !== 'picked' && t.status !== 'cancelled')
  const current = idx >= 0 ? tasks[idx] : null
  const allDone = idx < 0
  // ML: pedido confirmado na bipagem → NF-e no emissor do ML → etiqueta (sem conferência)
  const ehMl = `${group.tasks[0]?.order?.platform ?? ''} ${group.tasks[0]?.order?.channel ?? ''}`.toLowerCase().includes('mercado')

  const flashFx = (kind: 'ok' | 'err') => { setFlash(kind); setTimeout(() => setFlash(null), 450) }

  async function onScan(code: string) {
    if (!current || busy) return
    setBusy(true); setMsg(null)
    try {
      const r = await fulfillmentApi.scanItem(current.id, code)
      setTasks((prev) => prev.map((t) => t.id === current.id ? { ...t, picked_qty: r.picked_qty, status: r.status } : t))
      if (r.status === 'picked') {
        feedbackOk()
        const remaining = tasks.filter((t) => t.id !== current.id && t.status !== 'picked' && t.status !== 'cancelled').length
        if (remaining === 0) { feedbackDone(); setMsg('Pedido separado! ✓') }
      } else {
        feedbackOk()
      }
      flashFx('ok')
    } catch (e) {
      feedbackError(); flashFx('err')
      setMsg(e instanceof ApiError ? e.message : (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function block(reason: string) {
    if (!current) return
    try { await sendOrQueue(`/fulfillment/pick-tasks/${current.id}/block`, 'POST', { reason }); onChange(); onExit() }
    catch (e) { setMsg((e as Error).message) }
  }

  async function captureLocation(code: string) {
    if (!current) return
    setBusy(true); setMsg(null)
    try {
      const r = await fulfillmentApi.setPickLocation(current.id, code)
      setTasks((prev) => prev.map((t) => t.id === current.id ? { ...t, location_code: r.code } : t))
      feedbackOk(); setSetLoc(false); setMsg(`Endereço ${r.code} salvo ✓`)
    } catch (e) { feedbackError(); setMsg((e as Error).message) }
    finally { setBusy(false) }
  }

  async function reportDamage(base64: string, mime: string, severity: string) {
    if (!current) return
    try {
      const r = await sendOrQueue('/fulfillment/damage-reports', 'POST', { pickTaskId: current.id, fulfillmentOrderId: current.fulfillment_order_id, sku: current.sku, severity, photosBase64: [base64] })
      setShowDamage(false); setMsg(r.queued ? 'Avaria salva na fila (offline).' : 'Avaria registrada.')
    } catch (e) { setMsg((e as Error).message) }
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-3 pt-1">
        <button onClick={onExit} className="rounded-xl p-2.5" style={{ background: '#18181b' }}><ArrowLeft size={20} /></button>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold">#{group.reference}</h1>
            <ChannelPill platform={group.platform} channel={group.channel} label={group.accountLabel} />
          </div>
          <p className="text-xs" style={{ color: '#71717a' }}>{group.customer || 'Cliente'}{group.company ? ` · ${group.company}` : ''}</p>
          {group.pedidos > 1 && <p className="mt-0.5 text-xs font-semibold" style={{ color: '#fcd34d' }}>📦 Carrinho do comprador: {group.pedidos} pedidos na MESMA caixa — uma nota e uma etiqueta</p>}
        </div>
      </header>

      {/* progresso */}
      <div className="flex gap-1.5">
        {tasks.map((t) => (
          <div key={t.id} className="h-1.5 flex-1 rounded-full" style={{ background: t.status === 'picked' ? '#4ADE50' : t.id === current?.id ? '#00E5FF' : '#27272a' }} />
        ))}
      </div>

      {allDone ? (
        <div className="rounded-2xl p-6 text-center" style={{ background: '#0c2814', border: '1px solid #4ADE5055' }}>
          <Check size={42} className="mx-auto mb-2" color="#4ADE50" />
          <div className="text-lg font-bold">Pedido separado!</div>
          {ehMl ? (
            <div className="mt-3"><NotaEtiquetaAuto foId={group.foId} origem="bipagem" /></div>
          ) : (
            <p className="mt-1 text-sm" style={{ color: '#a1a1aa' }}>Seguiu para a fila de conferência.</p>
          )}
          <button onClick={onExit} className="mt-4 w-full rounded-xl py-3 font-bold" style={{ background: '#4ADE50', color: '#06210d' }}>Próximo pedido</button>
        </div>
      ) : current && (
        <>
          <div
            className="rounded-2xl p-5 transition-colors"
            style={{
              background: flash === 'ok' ? '#0c2814' : flash === 'err' ? '#2a0d0d' : '#0c0c10',
              border: `1px solid ${flash === 'ok' ? '#4ADE50' : flash === 'err' ? '#EF4444' : 'rgba(255,255,255,0.08)'}`,
            }}
          >
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: '#71717a' }}>ITEM {idx + 1} DE {tasks.length}</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: '#00E5FF' }}>{current.picked_qty}/{current.expected_qty}</span>
            </div>
            <div className="flex items-start gap-3">
              <ProductThumb key={current.id} url={current.image_url} alt={current.title ?? current.sku} />
              <div className="min-w-0 flex-1">
                <div className="break-all font-mono text-2xl font-bold tracking-wide">{current.sku}</div>
                {current.title && <div className="mt-1 text-sm" style={{ color: '#a1a1aa' }}>{current.title}</div>}
                {current.expected_barcode && <div className="mt-2 text-xs" style={{ color: '#52525b' }}>EAN {current.expected_barcode}</div>}
              </div>
            </div>

            {/* KIT: o que pegar avulso na prateleira se não houver o kit montado */}
            {current.components && current.components.length > 0 && (
              <div className="mt-3 rounded-xl p-2.5" style={{ background: '#18181b', border: '1px solid rgba(255,230,0,0.35)' }}>
                <div className="mb-1.5 text-xs font-bold" style={{ color: '#FFE600' }}>
                  KIT · {current.components.reduce((s, c) => s + c.qty, 0)} peças — se avulso, pegar:
                </div>
                <ul className="flex flex-col gap-1.5">
                  {current.components.map((c) => (
                    <li key={c.sku} className="flex items-center gap-2">
                      <ProductThumb url={c.image_url} alt={c.name ?? c.sku} size={40} />
                      <span className="shrink-0 text-base font-black tabular-nums">{c.qty * current.expected_qty}×</span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-mono text-sm font-bold">{c.sku}</div>
                        {c.name && <div className="truncate text-xs" style={{ color: '#a1a1aa' }}>{c.name}</div>}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Endereço de coleta (onde pegar) + capture-on-pick */}
            <div className="mt-3 flex items-center justify-between rounded-xl px-3 py-2"
              style={{ background: current.location_code ? 'rgba(0,229,255,0.10)' : '#18181b', border: `1px solid ${current.location_code ? 'rgba(0,229,255,0.4)' : 'rgba(255,255,255,0.08)'}` }}>
              {current.location_code
                ? <span className="font-mono text-lg font-bold" style={{ color: '#00E5FF' }}>📍 {current.location_code}</span>
                : <span className="text-sm" style={{ color: '#a1a1aa' }}>📍 Sem endereço</span>}
              <button onClick={() => setSetLoc((v) => !v)} className="text-xs font-semibold" style={{ color: '#00E5FF' }}>
                {setLoc ? 'Cancelar' : current.location_code ? 'Trocar' : 'Definir'}
              </button>
            </div>
          </div>

          {setLoc
            ? <Scanner onScan={captureLocation} disabled={busy} hint="Bipe a etiqueta da prateleira (ex.: R02-E05-N3-P01)" />
            : <Scanner onScan={onScan} disabled={busy} hint="Bipe o produto (SKU, EAN ou QR)" />}

          {msg && (
            <div className="rounded-xl p-3 text-center text-sm font-semibold" style={{ background: flash === 'err' ? 'rgba(239,68,68,0.12)' : 'rgba(74,222,80,0.10)', color: flash === 'err' ? '#f87171' : '#4ADE50' }}>
              {msg}
            </div>
          )}

          <div className="flex gap-2">
            <button onClick={() => setShowDamage(true)} className="flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold" style={{ background: '#18181b', color: '#fcd34d' }}>
              <AlertTriangle size={16} /> Avaria
            </button>
            <button onClick={() => block('Item em falta / problema')} className="flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold" style={{ background: '#18181b', color: '#f87171' }}>
              <Ban size={16} /> Bloquear
            </button>
          </div>
        </>
      )}

      {showDamage && current && (
        <DamageSheet sku={current.sku} onClose={() => setShowDamage(false)} onSubmit={reportDamage} />
      )}
    </div>
  )
}

function DamageSheet({ sku, onClose, onSubmit }: { sku: string; onClose: () => void; onSubmit: (b64: string, mime: string, sev: string) => void }) {
  const [severity, setSeverity] = useState('minor')
  const [shoot, setShoot] = useState(false)
  return (
    <div className="fixed inset-0 z-50 flex items-end" style={{ background: 'rgba(0,0,0,0.6)' }} onClick={onClose}>
      <div className="w-full rounded-t-3xl p-5" style={{ background: '#121214' }} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">Registrar avaria</h2>
          <span className="font-mono text-sm" style={{ color: '#71717a' }}>{sku}</span>
        </div>
        <div className="mb-3 grid grid-cols-3 gap-2">
          {[['minor', 'Leve'], ['major', 'Grave'], ['total_loss', 'Perda total']].map(([v, l]) => (
            <button key={v} onClick={() => setSeverity(v)} className="rounded-xl py-3 text-sm font-semibold"
              style={{ background: severity === v ? '#fcd34d22' : '#0c0c10', color: severity === v ? '#fcd34d' : '#a1a1aa', border: `1px solid ${severity === v ? '#fcd34d55' : 'rgba(255,255,255,0.08)'}` }}>
              {l}
            </button>
          ))}
        </div>
        {shoot
          ? <CameraCapture label="Foto da avaria" onCapture={(b64, mime) => onSubmit(b64, mime, severity)} onCancel={() => setShoot(false)} />
          : <button onClick={() => setShoot(true)} className="w-full rounded-xl py-3 font-bold" style={{ background: '#fcd34d', color: '#241c02' }}>Tirar foto e registrar</button>}
      </div>
    </div>
  )
}

function ProfilePill({ profile }: { profile?: string | null }) {
  if (!profile) return null
  const map: Record<string, { t: string; c: string }> = {
    single: { t: 'Unitário', c: '#4ADE50' },
    mono_multi: { t: 'Mono-SKU', c: '#00E5FF' },
    multi: { t: 'Multi-item', c: '#a78bfa' },
  }
  const m = map[profile]
  if (!m) return null
  return <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: `${m.c}1a`, color: m.c }}>{m.t}</span>
}
function ChannelPill({ platform, channel, label }: { platform?: string | null; channel?: string | null; label?: string | null }) {
  const key = (platform ?? channel ?? '').toLowerCase()
  const c = key.includes('mercado') ? '#FFE600'
    : key === 'loja' || key === 'storefront' ? '#00E5FF'
    : key === 'b2b' ? '#4ADE50'
    : key.includes('shopee') ? '#EE4D2D'
    : key.includes('tiktok') ? '#fafafa'
    : '#a1a1aa'
  // Mostra o apelido da conta (ex.: VAZZO_) quando houver — nunca só "mercadolivre".
  const text = label || channel || platform || '—'
  return <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: `${c}1a`, color: c }}>{text}</span>
}
function ErrBox({ msg }: { msg: string }) {
  return <div className="rounded-xl p-3 text-sm" style={{ background: 'rgba(239,68,68,0.10)', color: '#f87171', border: '1px solid rgba(239,68,68,0.3)' }}>{msg}</div>
}
function Empty({ icon, text }: { icon: React.ReactNode; text: string }) {
  return <div className="rounded-2xl p-8 text-center" style={{ background: '#0c0c10', border: '1px solid rgba(255,255,255,0.08)' }}><div className="mb-2 flex justify-center">{icon}</div><p className="text-sm" style={{ color: '#a1a1aa' }}>{text}</p></div>
}
function SkeletonList() {
  return <div className="flex flex-col gap-2">{[0, 1, 2].map((i) => <div key={i} className="h-[72px] animate-pulse rounded-2xl" style={{ background: '#0c0c10' }} />)}</div>
}
