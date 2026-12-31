/** Painel "Farms e revendas": tipos e chamadas do lado da equipe. */
import { createClient } from '@/lib/supabase'
import { cabecalhoLoja } from '@/lib/loja-selecionada'
import type { Faixa } from '@/lib/b2b/precos'
import type { Cliente, Filamento, Pedido } from '@/lib/b2b/portal'

const BACKEND = process.env.NEXT_PUBLIC_API_URL ?? 'https://eclick-backend-production-2a87.up.railway.app'

export interface TabelaPreco {
  id: string; name: string; is_default: boolean; discount_pct: number; tiers: Faixa[]; special_prices: Record<string, number>
  min_order_kg: number | null; min_order_value: number | null; policy_text: string | null
}
export interface ClientePainel extends Cliente {
  price_table_id: string | null; extra_discount_pct: number; notes: string | null; has_password: boolean; last_login_at: string | null; created_at: string
}
export interface PedidoPainel extends Pedido { customer_id: string; price_table: string; discount_pct: number; active_deal_id: string | null }
export interface ProdutoPainel extends Filamento { visible: boolean; store_price: number | null }
export interface Config {
  enabled: boolean; allow_signup: boolean; box_units: number | null; payment_text: string | null; shipping_text: string | null
  pipeline_id: string | null; stage_id: string | null
}
export interface Painel {
  store: { id: string; store_name: string; store_slug: string; whatsapp_number: string | null; status: string }
  settings: Config; tables: TabelaPreco[]; customers: ClientePainel[]; orders: PedidoPainel[]; products: ProdutoPainel[]
}

/** `rota` começa em /store/b2b; `raiz` serve às outras rotas do painel. */
export async function painelApi<T>(rota: string, method = 'GET', body?: unknown, raiz = '/store/b2b'): Promise<T> {
  const { data } = await createClient().auth.getSession()
  let r: Response
  try {
    r = await fetch(`${BACKEND}${raiz}${rota}`, {
      method, headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}`, 'Content-Type': 'application/json', ...cabecalhoLoja() },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch { throw new Error('Sem conexão. Confira a internet e tente de novo.') }
  const corpo = await r.json().catch(() => null)
  if (!r.ok) throw new Error(typeof corpo?.message === 'string' ? corpo.message : 'Não foi possível concluir. Tente de novo.')
  return corpo as T
}

/** Lê "1.234,56" ou "1234.56". Vazio = null; texto inválido = NaN. */
export function numero(v: string): number | null {
  const s = v.trim().replace(/[R$\s%]/g, '')
  if (!s) return null
  return Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s)
}
/** Valor em reais para campo de texto: 62.5 vira "62,50". */
export const mostrarReais = (n: number | null | undefined) => (n == null ? '' : n.toFixed(2).replace('.', ','))
export const mostrar = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))
