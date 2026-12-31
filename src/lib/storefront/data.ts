import type { StorefrontDesign } from './types'

/**
 * Acesso aos dados publicos da Loja Propria (sem auth).
 * Usado pelas rotas /loja/[slug] e /loja/[slug]/produto/[id] em SSR.
 */

const BACKEND =
  process.env.NEXT_PUBLIC_API_URL ?? 'https://eclick-backend-production-2a87.up.railway.app'

export interface StorefrontStore {
  id:                      string
  organization_id:         string
  store_name:              string
  store_slug:              string
  store_description:       string | null
  logo_url:                string | null
  /** Favicon da loja (ícone na aba do navegador). NULL = usa o logo_url. */
  favicon_url:             string | null
  custom_domain:           string | null
  whatsapp_widget_enabled: boolean
  whatsapp_number:         string | null
  social_links:            Record<string, string> | null
  seo_title:               string | null
  seo_description:         string | null
  status:                  'setup' | 'active' | 'paused' | 'suspended'
  design:                  StorefrontDesign | null
  /** Pagamento online habilitado — quando true, o CartButton e a pagina
   *  de produto oferecem "Finalizar compra" (redirect pra /checkout) ao
   *  inves de so "Finalizar pelo WhatsApp". */
  payments_enabled?:       boolean
  /** Venda ao consumidor final. Ausente/NULL = ligada. Desligada: a vitrine
   *  fica no ar sem preço e sem compra (o backend também bloqueia). */
  consumer_sales?:         { enabled: boolean; reseller_name: string | null; reseller_url: string | null } | null
  /** Página de pedidos de farms e revendedores aberta (`/loja/<slug>/pedidos`). */
  b2b_portal?:             boolean
  /** Paginas customizadas (sobre/contato/politica/etc). Chave = slug
   *  publico (`/loja/[slug]/p/[pageSlug]`). NULL/ausente = sem pagina. */
  pages?:                  Record<string, { title: string; content: string }> | null
  /** Quando a org tem catalogo do WhatsApp Business vinculado, o
   *  backend devolve este bloco — o widget da loja oferece "Ver
   *  catalogo no WhatsApp" alem de "Conversar". */
  whatsapp_catalog?:       { enabled: boolean; phone: string | null; link: string | null } | null
  /** Settings de exibição de preço (parcelas, Pix discount, formato).
   *  Vem de store_config.payment_display_settings. NULL = usa defaults. */
  payment_display_settings?: PaymentDisplaySettings | null
  /** Settings de cashback. Quando enabled=true, vitrine mostra badge
   *  "Ganhe X% em cashback" perto do preço do produto. */
  cashback_settings?: {
    enabled:                  boolean
    earnPct:                  number
    expirationDays:           number
    minBalanceToUseCents:     number
    maxRedemptionPctPerOrder: number
    earnDelay:                'immediate' | 'after_delivery' | 'after_7_days'
  } | null
}

/** Settings de exibição de preço + condições de pagamento. */
export interface PaymentDisplaySettings {
  installments: {
    enabled:          boolean
    max:              number    // 1..12
    interestFreeUpTo: number    // 1..max
  }
  pix: {
    enabled:      boolean
    discountPct:  number        // 0..30
  }
  display: {
    format:               'total_first' | 'installment_first' | 'pix_first'
    showInstallmentLabel: boolean
    showPixPrice:         boolean
  }
}

export const DEFAULT_PAYMENT_DISPLAY: PaymentDisplaySettings = {
  installments: { enabled: true, max: 12, interestFreeUpTo: 6 },
  pix:          { enabled: true, discountPct: 5 },
  display:      { format: 'installment_first', showInstallmentLabel: true, showPixPrice: true },
}

/**
 * Produto público da vitrine — agora com dados ricos (lista usa SELECT
 * expandido em store-config.service.listPublicProducts).
 */
export interface StorefrontProduct {
  id:                   string
  name:                 string
  price:                number
  photo_urls:           string[] | null
  category:             string | null
  category_ml_id?:      string | null   // categoria do ML (Cat-2) — usada pro filtro de categorias
  ai_score:             number | null
  ai_short_description: string | null
  // ─ Dados ricos (vem do SELECT expandido em listPublicProducts) ─
  sku?:                 string | null
  model?:                string | null
  cost_price?:           number | null
  my_price?:             number | null
  images?:               unknown
  brand?:                string | null
  condition?:            string | null
  stock?:                number | null
  weight_kg?:            number | null
  gtin?:                 string | null
  ai_long_description?:  string | null
  ai_keywords?:          string[] | null
  bullets?:              string[] | null
  description?:          string | null
  attributes?:           unknown
  wholesale_enabled?:    boolean | null
  wholesale_levels?:     unknown
  sale_format?:          string | null
  // ─ Promoções por produto (migration 20260604) ─
  sale_price?:           number | null
  sale_start_at?:        string | null
  sale_end_at?:          string | null
  sale_badge_text?:      string | null
  // ─ Campos derivados (server calcula em listPublicProducts) ─
  effective_price?:      number | null
  on_sale?:              boolean | null
  discount_pct?:         number | null
  has_sale_set?:         boolean | null
  // ─ Reviews (denormalizado — AD1) ─
  review_count?:         number | null
  review_avg?:           number | null
  // ─ FAQ (Q&A reais gerados/curados — products.faq jsonb) ─
  faq?:                  Array<{ q: string; a: string }> | null
  created_at?:           string | null
  updated_at?:           string | null
}

/** Detalhe — herda do StorefrontProduct (mesmo shape, getPublicProduct já
 *  faz SELECT *). Mantido por compat. */
export type StorefrontProductDetail = StorefrontProduct

/**
 * Fetch público com distinção entre "não existe" e "backend fora do ar":
 *  - HTTP 404 (ou 200 com corpo null) → null → rotas chamam notFound() (correto)
 *  - Erro de rede / 5xx / resposta inválida → throw → error.tsx da rota
 *    mostra "Loja temporariamente indisponível" em vez de um 404 enganoso.
 */
async function fetchJson<T>(url: string): Promise<T | null> {
  let res: Response
  try {
    res = await fetch(url, { next: { revalidate: 60 } })
  } catch (e) {
    // Falha de rede/DNS — NÃO significa que a loja não existe
    throw new Error(`Falha de rede ao consultar a loja: ${e instanceof Error ? e.message : String(e)}`)
  }
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Backend da loja respondeu ${res.status}`)
  const text = await res.text()
  if (!text || text === 'null') return null
  try {
    return JSON.parse(text) as T
  } catch {
    throw new Error('Resposta inválida do backend da loja')
  }
}

export async function getStore(slug: string): Promise<StorefrontStore | null> {
  return fetchJson<StorefrontStore>(
    `${BACKEND}/public/store/by-slug/${encodeURIComponent(slug)}`,
  )
}

export async function getProducts(
  slug: string,
  limit = 24,
  opts: { q?: string; sort?: 'newest' | 'bestsellers'; onSale?: boolean } = {},
): Promise<StorefrontProduct[]> {
  const p = new URLSearchParams({ limit: String(limit) })
  if (opts.q?.trim()) p.set('q', opts.q.trim())
  if (opts.sort)      p.set('sort', opts.sort)
  if (opts.onSale)    p.set('onSale', 'true')
  const data = await fetchJson<{ products?: StorefrontProduct[] } | StorefrontProduct[]>(
    `${BACKEND}/public/store/${encodeURIComponent(slug)}/products?${p.toString()}`,
  )
  if (!data) return []
  if (Array.isArray(data)) return data
  return data.products ?? []
}

/** Categorias da loja (Cat-2) — só as que têm produto (vazia = oculta),
 *  agrupadas por domínio do ML, com nome resolvido no espelho ml_categories. */
export interface StoreCategoryGroup {
  id:       string
  name:     string
  count:    number
  children: Array<{ id: string; name: string; count: number }>
}

export async function getStoreCategories(slug: string): Promise<StoreCategoryGroup[]> {
  // Dado acessório (filtro de categorias) — erro de backend NÃO derruba a
  // página, só degrada (sem filtro).
  try {
    const data = await fetchJson<{ groups?: StoreCategoryGroup[] }>(
      `${BACKEND}/public/store/${encodeURIComponent(slug)}/categories`,
    )
    return data?.groups ?? []
  } catch {
    return []
  }
}

/** Regras de bônus ativas — vitrine usa pra renderizar badge "LEVE 2 PAGUE 1"
 *  ou "GANHA BRINDE" no card do produto. Retorna [] em erro. */
export async function getActiveBonusRules(slug: string): Promise<Array<{
  id:                 string
  name:               string
  type:               'bogo' | 'free_above_value' | 'gift_with_product'
  trigger_product_id: string | null
  trigger_qty:        number
  gift_product_id:    string | null
  gift_qty:           number
}>> {
  // Dado acessório (badges de bônus) — erro de backend NÃO derruba a página.
  try {
    const data = await fetchJson<{ rules?: Array<{
      id: string; name: string;
      type: 'bogo' | 'free_above_value' | 'gift_with_product';
      trigger_product_id: string | null; trigger_qty: number;
      gift_product_id: string | null; gift_qty: number;
    }> }>(
      `${BACKEND}/public/bonus/by-slug/${encodeURIComponent(slug)}/active-rules`,
    )
    return data?.rules ?? []
  } catch {
    return []
  }
}

export async function getProduct(
  slug: string,
  productId: string,
): Promise<{ store: StorefrontStore; product: StorefrontProductDetail } | null> {
  const data = await fetchJson<{
    config?: StorefrontStore | null
    product?: StorefrontProductDetail | null
  }>(
    `${BACKEND}/public/store/${encodeURIComponent(slug)}/product/${encodeURIComponent(productId)}`,
  )
  if (!data?.config || !data?.product) return null
  return { store: data.config, product: data.product }
}

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/** A loja atende só farms/revendedores? (consumer_sales.enabled = false) */
export function soAtacado(store: Pick<StorefrontStore, 'consumer_sales'>): boolean {
  return store.consumer_sales?.enabled === false
}

/** Monta um link wa.me com mensagem opcional pre-preenchida. */
export function whatsappLink(rawNumber: string, message?: string): string {
  const digits = rawNumber.replace(/\D/g, '')
  const base = `https://wa.me/${digits}`
  return message ? `${base}?text=${encodeURIComponent(message)}` : base
}
