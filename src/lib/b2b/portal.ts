/** Portal de pedidos (farms e revendedores): tipos e chamadas do lado do cliente. */
import type { Faixa } from './precos'

const BACKEND = process.env.NEXT_PUBLIC_API_URL ?? 'https://eclick-backend-production-2a87.up.railway.app'

export type StatusPedido = 'atendente' | 'novo' | 'confirmado' | 'pago' | 'enviado' | 'entregue' | 'cancelado'
export interface Vitrine { store_name: string; logo_url: string | null; whatsapp_number: string | null; allow_signup: boolean }
export interface Cliente {
  id: string; kind: 'farm' | 'revenda'; status: 'pending' | 'active' | 'blocked'; company_name: string; contact_name: string
  email: string; phone: string; doc: string | null; city: string | null; state: string | null
}
export interface Filamento {
  id: string; sku: string | null; name: string; line: string; material: string; finish: string; color: string; hex: string
  image: string | null; video_url: string | null; kg: number; available: number; base: number | null; special: number | null
}
export interface Tabela {
  discount_pct: number; extra_discount_pct: number; tiers: Faixa[]
  min_order_kg: number | null; min_order_value: number | null; policy_text: string | null
}
export interface Catalogo {
  customer: Cliente; products: Filamento[]; table: Tabela | null
  settings: { box_units: number | null; payment_text: string | null; shipping_text: string | null } | null
}
export interface ItemPedido { product_id: string; sku: string | null; name: string; color: string | null; hex: string | null; qty: number; kg: number; unit_price: number | null }
export interface Pedido {
  id: string; number: number; status: StatusPedido; items: ItemPedido[]; units: number; kg: number; subtotal: number; adjustment: number
  shipping: number; total: number; has_unpriced: boolean; delivery: string | null; customer_note: string | null; team_note: string | null
  tracking_code: string | null; created_at: string
}
export interface Sessao { token: string; customer: Cliente }

export class ErroApi extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

export async function b2b<T>(caminho: string, opcoes: { token?: string | null; body?: unknown } = {}): Promise<T> {
  let r: Response
  try {
    r = await fetch(`${BACKEND}/public/b2b${caminho}`, {
      method: opcoes.body === undefined ? 'GET' : 'POST', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', ...(opcoes.token ? { Authorization: `Bearer ${opcoes.token}` } : {}) },
      body: opcoes.body === undefined ? undefined : JSON.stringify(opcoes.body),
    })
  } catch {
    throw new ErroApi('Sem conexão. Confira a internet e tente de novo.', 0)
  }
  const corpo = await r.json().catch(() => null)
  if (!r.ok) throw new ErroApi(typeof corpo?.message === 'string' ? corpo.message : 'Algo deu errado. Tente de novo.', r.status)
  return corpo as T
}

/** Guarda no navegador; sem armazenamento (aba anônima restrita) segue só na memória da tela. */
export const guardado = {
  ler<T>(chave: string): T | null { try { return JSON.parse(localStorage.getItem(chave) ?? 'null') as T | null } catch { return null } },
  gravar(chave: string, valor: unknown): void {
    try { if (valor == null) localStorage.removeItem(chave); else localStorage.setItem(chave, JSON.stringify(valor)) } catch { /* sem armazenamento */ }
  },
}

export const STATUS: Record<StatusPedido, { nome: string; cor: string }> = {
  atendente:  { nome: 'Com o atendente', cor: '#F59E0B' },
  novo:       { nome: 'Recebido',        cor: '#00E5FF' },
  confirmado: { nome: 'Confirmado',      cor: '#00E5FF' },
  pago:       { nome: 'Pago',            cor: '#4ADE50' },
  enviado:    { nome: 'Enviado',         cor: '#4ADE50' },
  entregue:   { nome: 'Entregue',        cor: '#A1A1AA' },
  cancelado:  { nome: 'Cancelado',       cor: '#EF4444' },
}

export const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const quilos = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`
export const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`
export const rolos = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'rolo' : 'rolos'}`

export function linkWhatsApp(numero: string, texto: string): string {
  return `https://wa.me/${numero.replace(/\D/g, '')}?text=${encodeURIComponent(texto)}`
}

export type Video = { tipo: 'youtube' | 'arquivo' | 'link'; src: string }
/** YouTube (Shorts incluso) e arquivo tocam dentro da página; o resto abre em outra aba. */
export function lerVideo(url: string | null): Video | null {
  if (!url) return null
  let u: URL
  try { u = new URL(url) } catch { return null }
  if (u.protocol !== 'https:') return null
  const host = u.hostname.replace(/^(www|m)\./, '')
  const id = host === 'youtu.be' ? u.pathname.slice(1)
    : host === 'youtube.com' ? u.searchParams.get('v') ?? /^\/(?:shorts|embed)\/([^/]+)/.exec(u.pathname)?.[1] : null
  if (id && /^[\w-]{6,20}$/.test(id)) return { tipo: 'youtube', src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1` }
  return { tipo: /\.(mp4|webm)$/i.test(u.pathname) ? 'arquivo' : 'link', src: u.toString() }
}
