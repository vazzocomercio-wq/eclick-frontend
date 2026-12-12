'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, RefreshCw, Clock, AlertTriangle, Ban, Radio, PackageSearch, PackageCheck, Truck, Inbox, Maximize2, Minimize2, Undo2, Play, XCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { fulfillmentApi, type BoardData, type BoardCard, type BoardUrgency } from '../_lib/api'
import { ProductThumb } from '../_components/ProductThumb'

const WID_KEY = 'eclick_fulfillment_wid'

const LANES: Array<{ key: keyof BoardData['lanes']; label: string; icon: React.ReactNode; color: string }> = [
  { key: 'received',        label: 'Recebido',          icon: <Inbox size={16} />,        color: '#a1a1aa' },
  { key: 'picking',         label: 'Separando',         icon: <PackageSearch size={16} />, color: '#00E5FF' },
  { key: 'packing',         label: 'Conferindo',        icon: <PackageCheck size={16} />,  color: '#4ADE50' },
  { key: 'awaiting_pickup', label: 'Aguardando coleta', icon: <Truck size={16} />,         color: '#a78bfa' },
]

const URGENCY: Record<BoardUrgency, { bg: string; border: string; text: string }> = {
  late: { bg: 'rgba(239,68,68,0.14)', border: '#EF4444', text: '#f87171' },
  soon: { bg: 'rgba(245,158,11,0.12)', border: '#F59E0B', text: '#fcd34d' },
  ok:   { bg: '#0c0c10', border: 'rgba(255,255,255,0.08)', text: '#a1a1aa' },
  none: { bg: '#0c0c10', border: 'rgba(255,255,255,0.08)', text: '#52525b' },
}

export default function PainelPage() {
  const [data, setData] = useState<BoardData | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [live, setLive] = useState(false)
  const [tv, setTv] = useState(false)
  const [aba, setAba] = useState<keyof BoardData['lanes']>('received') // celular: 1 raia por vez
  const [, setTick] = useState(0) // re-render p/ atualizar os contadores de tempo
  const wid = typeof window !== 'undefined' ? localStorage.getItem(WID_KEY) : null
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null)

  async function enterTv() {
    setTv(true)
    try { await document.documentElement.requestFullscreen?.() } catch { /* alguns navegadores bloqueiam sem gesto — segue só com layout */ }
  }
  async function exitTv() {
    setTv(false)
    try { if (document.fullscreenElement) await document.exitFullscreen?.() } catch { /* noop */ }
  }
  // ESC / sair do fullscreen do navegador também sai do modo TV
  useEffect(() => {
    const onFs = () => { if (!document.fullscreenElement) setTv(false) }
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  const load = useCallback(async () => {
    try { setData(await fulfillmentApi.board(wid ?? undefined)); setErr(null) }
    catch (e) { setErr((e as Error).message) }
  }, [wid])

  // Carga inicial + fallback de atualização (caso o realtime caia) + tick do relógio
  useEffect(() => {
    void load()
    const poll = setInterval(() => void load(), 20_000)   // fallback
    const clock = setInterval(() => setTick((t) => t + 1), 30_000) // atualiza "faltam Xh"
    return () => { clearInterval(poll); clearInterval(clock) }
  }, [load])

  // Realtime: qualquer mudança em fulfillment_orders → recarrega (debounced)
  useEffect(() => {
    const supa = createClient()
    const ch = supa
      .channel('fulfillment-board')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fulfillment_orders' }, () => {
        if (debounce.current) clearTimeout(debounce.current)
        debounce.current = setTimeout(() => void load(), 600)
      })
      .subscribe((status) => setLive(status === 'SUBSCRIBED'))
    return () => { supa.removeChannel(ch) }
  }, [load])

  const c = data?.counts

  if (tv) return <TvBoard data={data} live={live} onExit={() => void exitTv()} />

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-3 pt-1">
        <Link href="/fulfillment" className="rounded-xl p-2.5" style={{ background: '#18181b' }}><ArrowLeft size={20} /></Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold">Painel ao vivo</h1>
          <p className="flex items-center gap-1.5 text-xs" style={{ color: live ? '#4ADE50' : '#71717a' }}>
            <Radio size={12} /> {live ? 'tempo real' : 'atualizando…'}
          </p>
        </div>
        <button onClick={enterTv} className="rounded-xl p-2.5" style={{ background: '#18181b' }} aria-label="Tela cheia (TV)"><Maximize2 size={18} color="#a78bfa" /></button>
        <button onClick={() => void load()} className="rounded-xl p-2.5" style={{ background: '#18181b' }} aria-label="Atualizar"><RefreshCw size={18} color="#00E5FF" /></button>
      </header>

      {err && <div className="rounded-xl p-3 text-sm" style={{ background: 'rgba(239,68,68,0.10)', color: '#f87171', border: '1px solid rgba(239,68,68,0.3)' }}>{err}</div>}

      {/* Alertas */}
      {(c?.late ?? 0) > 0 && (
        <div className="flex items-center gap-3 rounded-2xl p-4" style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid #EF444455' }}>
          <AlertTriangle size={22} color="#f87171" />
          <div className="text-lg font-bold" style={{ color: '#f87171' }}>{c?.late} atrasado(s)</div>
          {(c?.dueSoon ?? 0) > 0 && <div className="text-sm" style={{ color: '#fcd34d' }}>· {c?.dueSoon} vencendo em 2h</div>}
        </div>
      )}
      {(data?.blocked.length ?? 0) > 0 && <BlockedPanel cards={data!.blocked} onDone={() => void load()} />}
      {(data?.returnToShelf?.length ?? 0) > 0 && <ReturnToShelfPanel cards={data!.returnToShelf!} />}

      {/* Celular/tablet: abas (1 raia por vez, card compacto sem foto) */}
      <div className="lg:hidden">
        <div className="sticky top-0 z-10 -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 py-2 no-scrollbar" style={{ background: '#09090b' }}>
          {LANES.map((lane) => {
            const n = data?.lanes[lane.key].length ?? 0
            const on = aba === lane.key
            return (
              <button key={lane.key} onClick={() => setAba(lane.key)}
                className="flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold"
                style={{ background: on ? `${lane.color}22` : '#18181b', color: on ? lane.color : '#a1a1aa', border: `1px solid ${on ? lane.color + '66' : 'transparent'}` }}>
                {lane.icon} {lane.label}
                <span className="rounded-full px-1.5 text-xs tabular-nums" style={{ background: on ? `${lane.color}33` : '#27272a' }}>{n}</span>
              </button>
            )
          })}
        </div>
        <div className="flex flex-col gap-2">
          {(data?.lanes[aba] ?? []).length === 0 && <p className="py-10 text-center text-sm" style={{ color: '#52525b' }}>Nada nesta etapa.</p>}
          {(data?.lanes[aba] ?? []).map((card) => <PainelCard key={card.id} card={card} size="compact" />)}
        </div>
      </div>

      {/* Computador: 4 colunas (KDS) com card médio e foto */}
      <div className="hidden min-h-0 gap-3 lg:grid lg:grid-cols-4">
        {LANES.map((lane) => {
          const cards = data?.lanes[lane.key] ?? []
          return (
            <div key={lane.key} className="flex min-w-0 flex-col rounded-2xl" style={{ background: '#0a0a0e', border: '1px solid rgba(255,255,255,0.06)' }}>
              <div className="flex items-center justify-between rounded-t-2xl px-3 py-2.5" style={{ background: '#111114', borderBottom: `2px solid ${lane.color}55` }}>
                <span className="flex items-center gap-2 text-sm font-bold" style={{ color: lane.color }}>{lane.icon} {lane.label}</span>
                <span className="rounded-full px-2 py-0.5 text-xs font-bold tabular-nums" style={{ background: `${lane.color}22`, color: lane.color }}>{cards.length}</span>
              </div>
              <div className="flex max-h-[72dvh] flex-col gap-2 overflow-y-auto p-2">
                {cards.length === 0 && <p className="px-2 py-6 text-center text-xs" style={{ color: '#3f3f46' }}>vazio</p>}
                {cards.map((card) => <PainelCard key={card.id} card={card} size="medium" />)}
              </div>
            </div>
          )
        })}
      </div>

      {data && <p className="text-center text-[11px]" style={{ color: '#3f3f46' }}>atualizado {new Date(data.generatedAt).toLocaleTimeString('pt-BR')}</p>}
    </div>
  )
}

// ── Bloqueados: o supervisor retoma ou cancela (com motivo) ─────────────────
function BlockedPanel({ cards, onDone }: { cards: BoardCard[]; onDone: () => void }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function retomar(card: BoardCard) {
    setBusy(card.id); setMsg(null)
    try {
      const r = await fulfillmentApi.unblockOrder(card.id)
      const etapa = r.status === 'packing' ? 'conferência' : 'separação'
      setMsg({ ok: true, text: `#${card.reference} voltou pra ${etapa}.` }); onDone()
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }) }
    finally { setBusy(null) }
  }
  async function cancelar(card: BoardCard) {
    const motivo = window.prompt(`Cancelar #${card.reference} no CD?\nEscreva o motivo (ex.: produto em falta, cliente desistiu):`)
    if (motivo == null) return
    if (motivo.trim().length < 3) { setMsg({ ok: false, text: 'Informe o motivo do cancelamento.' }); return }
    setBusy(card.id); setMsg(null)
    try {
      const r = await fulfillmentApi.cancelOrder(card.id, motivo.trim())
      setMsg({ ok: true, text: r.devolverPrateleira ? `#${card.reference} cancelado — devolva os itens já separados à prateleira.` : `#${card.reference} cancelado.` })
      onDone()
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }) }
    finally { setBusy(null) }
  }

  return (
    <section className="rounded-2xl p-3" style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid #F59E0B44' }}>
      <h2 className="mb-2 flex items-center gap-2 text-sm font-bold" style={{ color: '#fcd34d' }}>
        <Ban size={16} /> {cards.length} pedido(s) bloqueado(s) — decida: retomar ou cancelar
      </h2>
      {msg && <p className="mb-2 rounded-lg px-3 py-2 text-xs font-semibold" style={{ background: msg.ok ? 'rgba(74,222,80,0.10)' : 'rgba(239,68,68,0.10)', color: msg.ok ? '#4ADE50' : '#f87171' }}>{msg.text}</p>}
      <div className="flex flex-col gap-2">
        {cards.map((card) => (
          <div key={card.id} className="flex flex-wrap items-center gap-2 rounded-xl p-3" style={{ background: '#0c0c10', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-bold">#{card.reference}</span>
                <ChannelPill platform={card.platform} channel={card.channel} />
              </div>
              <div className="truncate text-xs" style={{ color: '#a1a1aa' }}>
                {card.customerName || 'Cliente'} · {card.itemsCount} {card.itemsCount === 1 ? 'item' : 'itens'}
              </div>
              <div className="text-xs" style={{ color: '#fcd34d' }}>Motivo: {card.blockReason || 'não informado'}</div>
            </div>
            <button onClick={() => void retomar(card)} disabled={busy === card.id} className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50" style={{ background: '#4ADE50', color: '#06210d' }}>
              <Play size={14} /> Retomar
            </button>
            <button onClick={() => void cancelar(card)} disabled={busy === card.id} className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50" style={{ background: 'rgba(239,68,68,0.14)', color: '#f87171', border: '1px solid rgba(239,68,68,0.3)' }}>
              <XCircle size={14} /> Cancelar
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}

// ── Cancelados depois de separados: peça já saiu da prateleira ─────────────
function ReturnToShelfPanel({ cards }: { cards: BoardCard[] }) {
  return (
    <section className="rounded-2xl p-3" style={{ background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.3)' }}>
      <h2 className="mb-2 flex items-center gap-2 text-sm font-bold" style={{ color: '#f87171' }}>
        <Undo2 size={16} /> Devolver à prateleira — cancelados depois de separados (48 h)
      </h2>
      <div className="flex flex-col gap-1.5">
        {cards.map((card) => (
          <div key={card.id} className="flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-xs" style={{ background: '#0c0c10' }}>
            <span className="font-bold">#{card.reference}</span>
            <ChannelPill platform={card.platform} channel={card.channel} />
            <span style={{ color: '#a1a1aa' }}>{card.itemsCount} {card.itemsCount === 1 ? 'item' : 'itens'} · {card.blockReason}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

// ── Modo TV (tela cheia, fontes/colunas grandes pra monitor no CD) ──────────
function TvBoard({ data, live, onExit }: { data: BoardData | null; live: boolean; onExit: () => void }) {
  const c = data?.counts
  return (
    <div className="fixed inset-0 z-[100] flex flex-col p-5" style={{ background: '#09090b', color: '#fafafa' }}>
      <div className="mb-4 flex items-center gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-3xl font-black tracking-tight">Painel ao vivo</h1>
          <span className="flex items-center gap-1.5 text-sm font-semibold" style={{ color: live ? '#4ADE50' : '#71717a' }}><Radio size={14} /> {live ? 'tempo real' : 'atualizando…'}</span>
        </div>
        <div className="ml-auto flex items-center gap-3">
          {(c?.late ?? 0) > 0 && <span className="rounded-xl px-4 py-2 text-xl font-black" style={{ background: 'rgba(239,68,68,0.16)', color: '#f87171' }}>{c?.late} atrasado(s)</span>}
          {(c?.dueSoon ?? 0) > 0 && <span className="rounded-xl px-4 py-2 text-lg font-bold" style={{ background: 'rgba(245,158,11,0.14)', color: '#fcd34d' }}>{c?.dueSoon} vencendo</span>}
          {(c?.blocked ?? 0) > 0 && <span className="flex items-center gap-1 rounded-xl px-4 py-2 text-lg font-bold" style={{ background: 'rgba(245,158,11,0.10)', color: '#fcd34d' }}><Ban size={18} /> {c?.blocked}</span>}
          <span className="text-sm tabular-nums" style={{ color: '#52525b' }}>{data ? new Date(data.generatedAt).toLocaleTimeString('pt-BR') : ''}</span>
          <button onClick={onExit} className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold" style={{ background: '#18181b', color: '#a1a1aa' }}><Minimize2 size={16} /> Sair</button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-4 gap-4">
        {LANES.map((lane) => {
          const cards = data?.lanes[lane.key] ?? []
          return (
            <div key={lane.key} className="flex min-h-0 min-w-0 flex-col rounded-2xl" style={{ background: '#0a0a0e', border: '1px solid rgba(255,255,255,0.06)' }}>
              <div className="flex items-center justify-between rounded-t-2xl px-4 py-3" style={{ background: '#111114', borderBottom: `3px solid ${lane.color}66` }}>
                <span className="flex items-center gap-2 text-xl font-black" style={{ color: lane.color }}>{lane.icon} {lane.label}</span>
                <span className="rounded-full px-3 py-1 text-xl font-black tabular-nums" style={{ background: `${lane.color}22`, color: lane.color }}>{cards.length}</span>
              </div>
              <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-3">
                {cards.length === 0 && <p className="px-2 py-8 text-center text-base" style={{ color: '#3f3f46' }}>vazio</p>}
                {cards.map((card) => <PainelCard key={card.id} card={card} size="tv" />)}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Card do pedido — 3 tamanhos: tv (monitor do CD), medium (PC), compact (celular, sem foto)
type CardSize = 'tv' | 'medium' | 'compact'
const SZ: Record<CardSize, { pad: string; ref: string; nome: string; apelido: string; sku: string; titulo: string; prazo: string; clock: number; foto: number; maxItens: number }> = {
  tv:      { pad: 'p-3.5', ref: 'text-2xl', nome: 'text-lg',   apelido: 'text-sm', sku: 'text-base', titulo: 'text-sm', prazo: 'text-lg',  clock: 18, foto: 56, maxItens: 3 },
  medium:  { pad: 'p-3',   ref: 'text-base', nome: 'text-sm',  apelido: 'text-xs', sku: 'text-xs',   titulo: 'text-xs', prazo: 'text-xs',  clock: 12, foto: 40, maxItens: 3 },
  compact: { pad: 'p-3',   ref: 'text-base', nome: 'text-sm',  apelido: 'text-xs', sku: 'text-xs',   titulo: 'text-xs', prazo: 'text-xs',  clock: 12, foto: 0,  maxItens: 2 },
}

function PainelCard({ card, size }: { card: BoardCard; size: CardSize }) {
  const u = URGENCY[card.urgency]
  const z = SZ[size]
  const itens = card.items ?? []
  const resto = Math.max(0, (itens.length || card.itemsCount) - z.maxItens)
  return (
    <div className={`min-w-0 rounded-xl ${z.pad}`} style={{ background: u.bg, border: `${size === 'tv' ? 2 : 1}px solid ${u.border}` }}>
      {/* nº do pedido inteiro + canal */}
      <div className="flex items-start justify-between gap-2">
        <span className={`min-w-0 break-all font-black leading-tight tabular-nums ${z.ref}`}>#{card.reference}</span>
        <ChannelPill platform={card.platform} channel={card.channel} big={size === 'tv'} />
      </div>
      {/* cliente + apelido */}
      <div className="mt-1 min-w-0">
        <div className={`truncate font-semibold ${z.nome}`} style={{ color: '#e4e4e7' }}>{card.customerName || 'Cliente'}</div>
        {card.customerNickname && <div className={`truncate font-mono ${z.apelido}`} style={{ color: '#00E5FF' }}>@{card.customerNickname}</div>}
      </div>
      {/* itens: SKU + nome (+ foto fora do celular) */}
      {itens.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1.5">
          {itens.slice(0, z.maxItens).map((it, i) => (
            <li key={`${it.sku}-${i}`} className="flex min-w-0 items-center gap-2">
              {z.foto > 0 && <ProductThumb url={it.image_url} alt={it.title ?? it.sku} size={z.foto} />}
              <div className="min-w-0 flex-1">
                <div className={`truncate font-mono font-bold ${z.sku}`} style={{ color: '#fafafa' }}>
                  <span className="tabular-nums" style={{ color: '#00E5FF' }}>{it.qty}×</span> {it.sku}
                </div>
                {it.title && <div className={`line-clamp-2 leading-snug ${z.titulo}`} style={{ color: '#a1a1aa' }}>{it.title}</div>}
              </div>
            </li>
          ))}
          {resto > 0 && <li className={z.titulo} style={{ color: '#71717a' }}>+{resto} {resto === 1 ? 'produto' : 'produtos'}</li>}
        </ul>
      )}
      {itens.length === 0 && <div className={`mt-1 ${z.titulo}`} style={{ color: '#71717a' }}>{card.itemsCount} {card.itemsCount === 1 ? 'item' : 'itens'}</div>}
      {/* prazo + empresa */}
      <div className="mt-2 flex min-w-0 items-center justify-between gap-2">
        <span className={`flex shrink-0 items-center gap-1.5 font-bold ${z.prazo}`} style={{ color: u.text }}>
          <Clock size={z.clock} /> {fmtDeadline(card.deadline, card.urgency)}
        </span>
        {(card.companyName || card.accountLabel) && (
          <span className={`truncate ${size === 'tv' ? 'text-sm' : 'text-[10px]'}`} style={{ color: '#52525b' }}>{card.companyName ?? card.accountLabel}</span>
        )}
      </div>
    </div>
  )
}

const CANAL: Record<string, string> = { mercadolivre: 'ML', shopee: 'Shopee', tiktok: 'TikTok', amazon: 'Amazon', magalu: 'Magalu', loja: 'Loja', storefront: 'Loja', b2b: 'B2B' }

function ChannelPill({ platform, channel, big = false }: { platform: string | null; channel: string | null; big?: boolean }) {
  const p = platform ?? channel ?? '—'
  const color = p === 'mercadolivre' ? '#FFE600' : p === 'shopee' ? '#FF7A45' : p === 'loja' || p === 'storefront' ? '#00E5FF' : p === 'b2b' ? '#4ADE50' : '#a1a1aa'
  return <span className={`shrink-0 rounded-full font-semibold ${big ? 'px-3 py-1 text-sm' : 'px-2 py-0.5 text-[10px]'}`} style={{ background: `${color}1a`, color }}>{CANAL[p] ?? p}</span>
}

function fmtDeadline(iso: string | null, urgency: BoardUrgency): string {
  if (!iso) return 'sem prazo'
  const diff = new Date(iso).getTime() - Date.now()
  const abs = Math.abs(diff)
  const h = Math.floor(abs / 3600_000)
  const m = Math.floor((abs % 3600_000) / 60_000)
  const txt = h > 0 ? `${h}h${m > 0 ? ` ${m}min` : ''}` : `${m}min`
  if (urgency === 'late') return `atrasado ${txt}`
  return `faltam ${txt}`
}
