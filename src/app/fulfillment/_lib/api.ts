'use client'

import { createClient } from '@/lib/supabase'

export const BACKEND =
  process.env.NEXT_PUBLIC_API_URL ?? 'https://eclick-backend-production-2a87.up.railway.app'

export async function getToken(): Promise<string | null> {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** Fetch autenticado contra o backend. Lança ApiError com a mensagem amigável do backend. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getToken()
  const res = await fetch(`${BACKEND}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  })
  if (!res.ok) {
    let msg = `Erro ${res.status}`
    try {
      const body = await res.json()
      msg = body?.message ?? body?.error ?? msg
      if (Array.isArray(msg)) msg = msg.join(', ')
    } catch { /* corpo não-JSON */ }
    throw new ApiError(String(msg), res.status)
  }
  if (res.status === 204) return undefined as T
  // Corpo pode vir VAZIO quando o backend retorna null (ex.: config fiscal ainda
  // não existe) — res.json() quebraria com "Unexpected end of JSON input".
  const text = await res.text()
  if (!text) return undefined as T
  return JSON.parse(text) as T
}

// ── Tipos ────────────────────────────────────────────────────────────────
export interface Warehouse { id: string; name: string; code: string; is_active: boolean }

export interface FulfillmentSettings {
  organization_id?: string
  ai_damage_triage_enabled: boolean
  ai_pack_verification_enabled: boolean
  ai_smart_queue_enabled: boolean
  photo_required_always: boolean
  photo_required_above_cents: number
  photo_required_vip_channels: string[]
  auto_ingest_enabled: boolean
  auto_ingest_sources: string[]
  default_warehouse_id: string | null
  enforce_roles: boolean
  default_sla_hours: number
  /** chaves extras (jsonb) — fluxo fiscal da expedição */
  settings?: FluxoFiscalSettings
}

/** Fluxo NF → etiqueta. Ausente = padrão (nota antes da etiqueta, emissor do ML). */
export interface FluxoFiscalSettings {
  test_mode?: boolean
  nf_antes_da_etiqueta?: boolean
  emissor_nf_ml?: 'mercadolivre' | 'eclick'
  [k: string]: unknown
}

export type OperatorRole = 'picker' | 'packer' | 'supervisor' | 'admin'
export interface OrgMember { user_id: string; org_role: string; email: string | null; name: string | null }
export interface Operator { id: string; warehouse_id: string; user_id: string; role: OperatorRole; is_active: boolean; operator_code?: string | null; email: string | null; name: string | null }
export interface ProductivityRow { userId: string; name: string | null; email: string | null; items: number; packs: number; mismatches: number; itemsPerHour: number | null }
export interface Productivity { days: number; operators: ProductivityRow[] }

export type NotaMlStatus =
  | { status: 'autorizada'; numero: number | string | null; serie: string | null }
  | { status: 'pendente'; situacao: string }
  | { status: 'erro'; erro: string }
  | { status: 'nao_se_aplica'; motivo: string }

export interface SaidaPacote {
  id: string; reference: string; channel: string | null; logisticType: string | null; account: string | null
  customerName: string | null; itemsCount: number; deadline: string | null
  tracking: string | null; labelPrintedAt: string | null; shipmentId: string | null
  /** códigos que identificam o pacote na leitura (pedido, envio, rastreio) */
  codes: string[]
  /** pedidos dentro deste pacote (carrinho do ML: vários pedidos, 1 etiqueta) */
  foIds?: string[]
}
export interface Romaneio {
  id: string; created_at: string; created_by: string | null; destino: string | null; notes: string | null
  packages: number; expected: number; fo_ids: string[]
  pedidos: Array<{ id: string; reference: string; customer: string | null; logisticType: string | null; tracking: string | null }>
}

export interface KitComponente { sku: string; name: string | null; qty: number; image_url: string | null }

export interface PickTask {
  id: string
  fulfillment_order_id: string
  sku: string
  title: string | null
  expected_qty: number
  picked_qty: number
  expected_barcode: string | null
  status: string
  priority: number
  sla_deadline: string | null
  location_code?: string | null
  location_seq?: number | null
  /** foto de capa do produto (1ª imagem do cadastro), pra identificação visual */
  image_url?: string | null
  /** confirmado no carrinho (passo Confirmar separação) */
  staged_at?: string | null
  /** se o SKU é KIT: o que pegar avulso na prateleira (qty por 1 kit) */
  components?: KitComponente[] | null
  order?: { reference?: string | null; channel?: string | null; customer?: { name?: string }; customerNickname?: string | null; accountLabel?: string | null; platform?: string | null; companyName?: string | null; pick_profile?: PickProfile | null; shipment_id?: string | null } | null
}

export type FullEtapa = 'no_cd_ml' | 'enviado' | 'entregue' | 'cancelado'
export interface FullOrder {
  id: string; packId: string | null; buyer: string | null; nickname: string | null; etapa: FullEtapa
  soldAt: string; shippedAt: string | null; total: number
  items: Array<{ sku: string | null; title: string | null; qty: number; image_url: string | null }>
}
export interface FullData { days: number; counts: Record<FullEtapa, number>; orders: FullOrder[]; generatedAt: string }

export type PickProfile = 'single' | 'mono_multi' | 'multi'

export interface NotaAguardando {
  foId: string; reference: string; cliente: string | null
  nfStatus: 'autorizada' | 'pendente' | 'erro'; numero: string | null; erro: string | null
  conferidaEm: string | null; prazo: string | null
}

export interface PackTask {
  id: string
  fulfillment_order_id: string
  status: string
  requires_photo: boolean
  photo_url: string | null
  scanned_order_at: string | null
  order?: { reference?: string | null; channel?: string | null; customer?: { name?: string }; items_count?: number; accountLabel?: string | null; platform?: string | null; companyName?: string | null } | null
  items?: Array<{ sku: string; title: string | null; qty: number }>
}

export interface DashboardData {
  pickQueue: number
  packQueue: number
  damagesToday: number
  mismatch24h: number
  lateCount: number
  dueSoonCount: number
  recentActions: Array<{ id: string; action_type: string; created_at: string; fulfillment_order_id: string | null; payload?: Record<string, unknown> }>
}

export type ReturnCondition = 'pending' | 'restock' | 'damaged' | 'discard'
export interface ReturnItem { sku: string; product_id: string | null; qty: number; condition: ReturnCondition; restocked: boolean; title?: string | null }
export interface FulfillmentReturn {
  id: string
  reference: string | null
  reason: string | null
  customer: { name?: string }
  items: ReturnItem[]
  status: 'registered' | 'inspecting' | 'resolved' | 'cancelled'
  created_at: string
}

// ── Painel tempo real (Onda B — KDS "McDonald's") ──────────────────────────
export type BoardUrgency = 'ok' | 'soon' | 'late' | 'none'
export interface BoardCard {
  id: string
  reference: string
  channel: string | null
  platform: string | null
  accountLabel: string | null
  companyName: string | null
  itemsCount: number
  deadline: string | null
  urgency: BoardUrgency
  logisticType: string | null
  customerName: string | null
  /** apelido do comprador no marketplace */
  customerNickname?: string | null
  /** itens do pedido (SKU, nome, qtd, foto de capa) */
  items?: Array<{ sku: string; title: string | null; qty: number; image_url: string | null; components?: KitComponente[] | null }>
  status: string
  /** motivo do bloqueio / cancelamento */
  blockReason?: string | null
}
export interface BoardData {
  lanes: { received: BoardCard[]; picking: BoardCard[]; packing: BoardCard[]; awaiting_pickup: BoardCard[] }
  blocked: BoardCard[]
  /** cancelados depois de separados (48 h): itens a devolver à prateleira */
  returnToShelf?: BoardCard[]
  counts: { received: number; picking: number; packing: number; awaiting_pickup: number; blocked: number; returnToShelf?: number; late: number; dueSoon: number }
  generatedAt: string
}

// ── Embalagens (Onda E) ─────────────────────────────────────────────────────
export type PackagingKind = 'caixa' | 'envelope' | 'sacola' | 'outro'
export interface PackagingType {
  id: string; name: string; kind: PackagingKind
  width_cm: number | null; height_cm: number | null; depth_cm: number | null
  weight_g: number | null; cost_cents: number | null; stock: number | null; is_active: boolean
}
export interface PackagingKitItem { packaging_type_id: string; qty: number }
export interface PackagingKit { id: string; name: string; items: PackagingKitItem[]; is_active: boolean }

// ── NF-e (Onda D — preparação + validação fiscal) ───────────────────────────
export type InvoiceKind = 'venda' | 'transferencia' | 'devolucao' | 'outra'
export type InvoiceStatus = 'draft' | 'issued' | 'cancelled'
export type InvoiceValidation = 'not_checked' | 'match' | 'mismatch'
export interface InvoiceItem { sku: string; description?: string | null; qty: number; unit_value?: number | null }
export interface InvoiceValidationDiffRow { sku: string; invoiceQty: number; pickedQty: number; ok: boolean }
export interface FulfillmentInvoice {
  id: string
  fulfillment_order_id: string
  company_id: string | null
  kind: InvoiceKind
  status: InvoiceStatus
  number: string | null
  series: string | null
  access_key: string | null
  danfe_url: string | null
  provider: string | null
  items: InvoiceItem[]
  validation_status: InvoiceValidation
  validation_diff: InvoiceValidationDiffRow[] | null
  validated_at: string | null
}

// ── Aguardando coleta (Onda C — staging por empresa → conta) ────────────────
export interface CollectionOrder {
  id: string
  reference: string
  status: string
  channel: string | null
  platform: string | null
  logisticType: string | null
  tracking: string | null
  shipmentId: string | null
  scheduledFrom: string | null
  scheduledTo: string | null
  deadline: string | null
  itemsCount: number
  customerName: string | null
}
export interface CollectionAccount { accountId: string | null; label: string; platform: string; orders: CollectionOrder[]; count: number }
export interface CollectionGroup { companyId: string | null; companyName: string; accounts: CollectionAccount[]; count: number }
export interface CollectionData { groups: CollectionGroup[]; total: number; generatedAt: string }

// ── Etiquetas do dia (operação simples, sem bipar) ───────────────────────────
export interface EtiquetaEnvio {
  shipmentId: string; accountId: string; contaLabel: string | null; platform: string
  pedidos: string[]; packId: string | null; comprador: string | null
  itens: Array<{ sku: string; title: string | null; qty: number }>
  vendidoEm: string | null; substatus: string | null; logisticType: string | null
  prazoDespacho: string | null; rastreio: string | null
  podeImprimir: boolean; motivo: string | null; impressoNoMl: boolean; impressoPorNosEm: string | null
}
export interface EtiquetaConta { id: string; label: string | null; platform: string; externalAccountId: string; suportado: boolean }
export interface EtiquetasData { contas: EtiquetaConta[]; envios: EtiquetaEnvio[]; geradoEm: string }
export interface EtiquetaImpressa {
  ok: boolean; format: string; trackingCode: string | null; labelUrl: string | null
  fulfillmentOrderId: string; pdfBase64: string | null
}

// ── Empresas & Contas (Onda A — multi-CNPJ / multiconta) ────────────────────
export type CompanyRole = 'matriz' | 'revendedora' | 'unica'
export interface FulfillmentCompany {
  id: string
  name: string
  cnpj: string | null
  role: CompanyRole
  is_default: boolean
  is_active: boolean
}
export interface FulfillmentAccount {
  id: string
  company_id: string | null
  platform: string
  external_account_id: string
  label: string | null
  is_active: boolean
  invoice_sale_pct: number | null      // % de faturamento por conta (null = usa o padrão da empresa)
  invoice_purchase_pct: number | null
}

// Faturador F1 — config fiscal por empresa
export type FiscalProvider = 'nfeio' | 'focusnfe' | 'plugnotas' | 'erp_externo'
export type FiscalEnvironment = 'homologacao' | 'producao'
export type RegimeTributario = 'simples' | 'presumido' | 'real' | 'mei'


// ── Controle de notas (F2b-8) ───────────────────────────────────────────────
export interface NotaEmitida {
  id: string; numero: string | null; serie: string | null; chave: string | null
  status: string; emitidaEm: string; valor: number
  pedido: string | null; comprador: string | null
  plataforma: string | null; conta: string | null; contaLabel: string | null
  noMarketplace: boolean; cancelavelAte: string | null
  temXml: boolean; temPdf: boolean
}
export interface ListaNotas {
  notas: NotaEmitida[]
  resumo: { quantidade: number; valorTotal: number; canceladas: number; pendentesMarketplace: number }
  total: number
}
export interface ContaFiscal { plataforma: string; conta: string; label: string | null }

// ── Classificação fiscal de produto (F2b-9) ─────────────────────────────────
export interface ProdutoPendenteNcm {
  productId: string; sku: string | null; nome: string | null; categoria: string | null
  pedidos: number; receita: number; ultimaVenda: string | null
  viaKit: Array<{ sku: string | null; nome: string | null }>
  sugestao: { ncm: string; origem: string | null; irmaos: number; exemplo: string | null; base: 'kit' | 'categoria' | 'nome' } | null
}
export interface PendentesNcm {
  dias: number
  resumo: { pendentes: number; produtosVendidos: number; pedidosTravados: number }
  itens: ProdutoPendenteNcm[]
}

// ── Fila fiscal (F2b-6) ─────────────────────────────────────────────────────
export interface FilaFiscalPedido {
  orderSn: string
  comprador: string | null
  valor: number
  loja: string | null
  temEndereco: boolean
  temDoc: boolean
  semNcm: string[]
  nota: { id: string; number: string | null; chave: string | null; noMarketplace: boolean; podeCancelar: boolean; horasPraCancelar: number | null } | null
  pronto: boolean
  falta: string[]
}
export interface FilaFiscal {
  pedidos: FilaFiscalPedido[]
  resumo: { total: number; prontos: number; jaEmitidos: number; bloqueados: number }
}
export interface CompanyFiscalConfig {
  id: string
  company_id: string
  provider: FiscalProvider | null
  environment: FiscalEnvironment
  has_provider_token: boolean
  provider_company_ref: string | null
  inscricao_estadual: string | null
  regime_tributario: RegimeTributario | null
  cnae: string | null
  fiscal_address: Record<string, unknown>
  invoice_sale_pct: number
  invoice_purchase_pct: number
  certificate_status: 'pending' | 'uploaded' | 'expired'
  certificate_expires_at: string | null
  is_active: boolean
}
export interface FiscalReadiness { ready: boolean; missing: string[] }

// ── Wave IA (separação em ondas) ───────────────────────────────────────────
export type WaveStatus = 'open' | 'released' | 'collecting' | 'sorting' | 'done' | 'cancelled'
export interface WaveSummary {
  id: string
  name: string | null
  status: WaveStatus
  warehouse_id: string | null
  collected: Record<string, number>
  created_at: string
  released_at: string | null
  closed_at: string | null
  orders_count: number
}
export interface WaveConsolidatedItem {
  sku: string
  title: string | null
  expected_barcode: string | null
  locationCode: string | null
  locationSeq: number | null
  totalQty: number
  collectedQty: number
  perOrder: Array<{ foId: string; ref: string | null; qty: number }>
}

// ── Endereçamento de estoque (WMS slotting) ─────────────────────────────────
export type LocationType = 'picking' | 'pulmao' | 'staging' | 'devolucao'
export type AddressScheme = 'coluna_estante_nivel' | 'rua_estante_nivel_posicao'
export interface WarehouseLocation {
  id: string
  warehouse_id: string
  code: string
  coluna: string | null
  setor: string | null
  rua: number | null
  estante: number | null
  nivel: number | null
  posicao: number | null
  sequence: number
  location_type: LocationType
  is_active: boolean
}
export interface AbcSuggestion { productId: string; sku: string | null; name: string | null; abc: string | null; code: string; locationId: string }

// ── Carrinho de coleta (cubagem) + medição ──────────────────────────────────
export interface PickingCart {
  id: string
  warehouse_id: string | null
  name: string
  width_cm: number
  length_cm: number
  height_cm: number
  fill_factor: number
  is_active: boolean
  usable_volume_cm3: number
}
export interface CartPlanCart { index: number; volumeUsed: number; volumeCap: number; items: Array<{ sku: string; title: string | null; qty: number; locationCode: string | null; split?: boolean }> }
export interface CartPlan { cartName: string; capacity: number; carts: CartPlanCart[]; toMeasure: Array<{ sku: string; title: string | null }>; oversized?: Array<{ sku: string; title: string | null; unitVolumeCm3: number }> }
export interface ProductToMeasure { productId: string | null; sku: string; title: string | null }
export interface WaveOrderLink { fulfillmentOrderId: string; sorted: boolean; reference: string | null; channel: string | null }
export interface WaveDetail extends WaveSummary {
  orders: WaveOrderLink[]
  consolidated: WaveConsolidatedItem[]
  cart_id?: string | null
  cart_plan?: CartPlan | null
}
export interface WaveSuggestion { foId: string; reference: string | null; channel: string | null; score: number; reason: string }
export interface WaveSuggestResponse {
  majorityChannel: string | null
  suggestions: WaveSuggestion[]
  warnings: Array<{ foId: string; reference: string | null; reason: string }>
  rationale: string | null
}

// ── Chamadas ─────────────────────────────────────────────────────────────
export const fulfillmentApi = {
  warehouses: () => api<Warehouse[]>('/fulfillment/warehouses'),
  dashboard: (wid?: string) => api<DashboardData>(`/fulfillment/dashboard${wid ? `?warehouse_id=${wid}` : ''}`),
  board: (wid?: string) => api<BoardData>(`/fulfillment/board${wid ? `?warehouse_id=${wid}` : ''}`),
  collection: (wid?: string) => api<CollectionData>(`/fulfillment/collection${wid ? `?warehouse_id=${wid}` : ''}`),

  // Onda D — NF-e
  invoices: (foId: string) => api<FulfillmentInvoice[]>(`/fulfillment/orders/${foId}/invoices`),
  upsertInvoice: (foId: string, body: { id?: string; companyId?: string | null; kind?: InvoiceKind; status?: InvoiceStatus; number?: string | null; series?: string | null; accessKey?: string | null; danfeUrl?: string | null; provider?: string | null; items?: InvoiceItem[] }) =>
    api<{ ok: boolean; id: string }>(`/fulfillment/orders/${foId}/invoices`, { method: 'PUT', body: JSON.stringify(body) }),
  validateInvoice: (id: string) =>
    api<{ status: 'match' | 'mismatch'; diff: InvoiceValidationDiffRow[] }>(`/fulfillment/invoices/${id}/validate`, { method: 'POST' }),
  removeInvoice: (id: string) => api<{ ok: boolean }>(`/fulfillment/invoices/${id}`, { method: 'DELETE' }),

  // Onda E — embalagens
  packagingTypes: () => api<PackagingType[]>('/fulfillment/packaging/types'),
  createPackagingType: (body: { name: string; kind?: PackagingKind; width_cm?: number | null; height_cm?: number | null; depth_cm?: number | null; weight_g?: number | null; cost_cents?: number | null; stock?: number | null }) =>
    api<{ ok: boolean; id: string }>('/fulfillment/packaging/types', { method: 'POST', body: JSON.stringify(body) }),
  updatePackagingType: (id: string, patch: Record<string, unknown>) =>
    api<{ ok: boolean }>(`/fulfillment/packaging/types/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  removePackagingType: (id: string) => api<{ ok: boolean }>(`/fulfillment/packaging/types/${id}`, { method: 'DELETE' }),
  packagingKits: () => api<PackagingKit[]>('/fulfillment/packaging/kits'),
  createPackagingKit: (body: { name: string; items?: PackagingKitItem[] }) =>
    api<{ ok: boolean; id: string }>('/fulfillment/packaging/kits', { method: 'POST', body: JSON.stringify(body) }),
  updatePackagingKit: (id: string, patch: { name?: string; items?: PackagingKitItem[]; is_active?: boolean }) =>
    api<{ ok: boolean }>(`/fulfillment/packaging/kits/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  removePackagingKit: (id: string) => api<{ ok: boolean }>(`/fulfillment/packaging/kits/${id}`, { method: 'DELETE' }),

  getSettings: () => api<FulfillmentSettings>('/fulfillment/settings'),
  updateSettings: (patch: Partial<FulfillmentSettings>) =>
    api<FulfillmentSettings>('/fulfillment/settings', { method: 'PUT', body: JSON.stringify(patch) }),

  orgMembers: () => api<OrgMember[]>('/fulfillment/org-members'),
  operators: (wid?: string) => api<Operator[]>(`/fulfillment/operators${wid ? `?warehouse_id=${wid}` : ''}`),
  addOperator: (body: { warehouseId: string; userId: string; role: OperatorRole }) =>
    api<{ ok: boolean; id?: string }>('/fulfillment/operators', { method: 'POST', body: JSON.stringify(body) }),
  updateOperator: (id: string, patch: { role?: OperatorRole; is_active?: boolean; operator_code?: string | null }) =>
    api<{ ok: boolean }>(`/fulfillment/operators/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  removeOperator: (id: string) => api<{ ok: boolean }>(`/fulfillment/operators/${id}`, { method: 'DELETE' }),
  productivity: (days?: number, wid?: string) =>
    api<Productivity>(`/fulfillment/productivity?days=${days ?? 7}${wid ? `&warehouse_id=${wid}` : ''}`),
  reconcile: () => api<{ storefront: number; marketplace: number; skipped?: boolean }>('/fulfillment/reconcile', { method: 'POST' }),

  // Onda A — empresas & contas
  companies: () => api<FulfillmentCompany[]>('/fulfillment/companies'),
  createCompany: (body: { name: string; cnpj?: string | null; role?: CompanyRole }) =>
    api<{ ok: boolean; id: string }>('/fulfillment/companies', { method: 'POST', body: JSON.stringify(body) }),
  updateCompany: (id: string, patch: { name?: string; cnpj?: string | null; role?: CompanyRole; is_active?: boolean }) =>
    api<{ ok: boolean }>(`/fulfillment/companies/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  accounts: () => api<FulfillmentAccount[]>('/fulfillment/accounts'),
  updateAccount: (id: string, patch: { company_id?: string | null; label?: string; is_active?: boolean; invoice_sale_pct?: number | null; invoice_purchase_pct?: number | null }) =>
    api<{ ok: boolean }>(`/fulfillment/accounts/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),

  // Faturador F1 — config fiscal
  companyFiscal: (companyId: string) => api<CompanyFiscalConfig | null>(`/fulfillment/fiscal/companies/${companyId}`),
  upsertCompanyFiscal: (companyId: string, body: Record<string, unknown>) =>
    api<{ ok: boolean }>(`/fulfillment/fiscal/companies/${companyId}`, { method: 'PUT', body: JSON.stringify(body) }),
  fiscalReadiness: (companyId: string) => api<FiscalReadiness>(`/fulfillment/fiscal/companies/${companyId}/readiness`),
  uploadCertificate: (companyId: string, body: { pfxBase64: string; password: string }) =>
    api<{ ok: boolean; expiresAt: string | null; subject: string | null }>(`/fulfillment/fiscal/companies/${companyId}/certificate`, { method: 'POST', body: JSON.stringify(body) }),
  certificateInfo: (companyId: string) =>
    api<{ status: string; expiresAt: string | null; daysToExpire: number | null; hasFile: boolean }>(`/fulfillment/fiscal/companies/${companyId}/certificate`),
  sefazStatus: (companyId: string) =>
    api<{ ok: boolean; cStat: string | null; xMotivo: string | null; uf: string; ambiente: string }>(`/fulfillment/fiscal/companies/${companyId}/sefaz-status`),
  emitTestNfe: (companyId: string) =>
    api<{ authorized: boolean; cStat: string | null; xMotivo: string | null; chave: string | null; protocolo: string | null }>(`/fulfillment/fiscal/companies/${companyId}/test-emit`, { method: 'POST' }),
  // F2b-6 — fila fiscal: pedidos na janela de despacho + o que falta em cada um
  filaFiscal: () => api<FilaFiscal>('/fulfillment/fiscal/fila'),
  emitirLote: (orderSns?: string[]) =>
    api<{ emitidas: number; falhas: Array<{ pedido: string; erro: string }>; notas: Array<{ pedido: string; numero: number | null; chave: string | null; noMarketplace: boolean }> }>(
      '/fulfillment/fiscal/emitir-lote', { method: 'POST', body: JSON.stringify({ orderSns }) }),
  listarNotas: (f: Record<string, string> = {}) => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString()
    return api<ListaNotas>(`/fulfillment/fiscal/notas${qs ? `?${qs}` : ''}`)
  },
  contasFiscais: () => api<ContaFiscal[]>('/fulfillment/fiscal/notas/contas'),
  xmlDaNota: (id: string) => api<{ url: string; filename: string }>(`/fulfillment/fiscal/notas/${id}/xml`),
  /** DANFE vem como PDF direto (não JSON) — baixado com o token no header. */
  baixarDanfe: async (id: string, nomeArquivo: string) => {
    const token = await getToken()
    const res = await fetch(`${BACKEND}/fulfillment/fiscal/notas/${id}/danfe`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    if (!res.ok) throw new ApiError(`Não consegui gerar o DANFE (erro ${res.status})`, res.status)
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = nomeArquivo; a.click()
    URL.revokeObjectURL(url)
  },
  // F2b-9 — produtos vendidos ainda sem NCM (o que trava a emissão)
  pendentesNcm: (dias = 120) => api<PendentesNcm>(`/fulfillment/fiscal/products/pendentes?dias=${dias}`),
  salvarFiscalProdutos: (items: Array<{ productId: string; ncm: string; origem?: string; cfop_sale?: string; cst_csosn?: string; unit?: string }>) =>
    api<{ ok: true; gravados: number; pulados: number }>('/fulfillment/fiscal/products', { method: 'PUT', body: JSON.stringify({ items }) }),

  cancelarNota: (body: { invoiceId?: string; accessKey?: string; justificativa: string }) =>
    api<{ cancelada: boolean; cStat: string | null; xMotivo: string | null; protocolo: string | null }>('/fulfillment/fiscal/cancelar', { method: 'POST', body: JSON.stringify(body) }),
  reenviarMarketplace: () =>
    api<{ tentadas: number; enviadas: number; falhas: Array<{ pedido: string; erro: string }> }>(
      '/fulfillment/fiscal/reenviar-marketplace', { method: 'POST' }),

  // F2b-3 — emissão REAL de NF-e de um pedido de marketplace (dryRun = só monta o XML, não emite)
  // dest = override do destinatário quando a plataforma mascara (Shopee: endereço só abre pós-envio)
  emitOrderNfe: (externalOrderId: string, dryRun: boolean, dest?: Record<string, string>) =>
    api<{ authorized: boolean; dryRun?: boolean; cStat: string | null; xMotivo: string | null; chave: string | null; protocolo: string | null; nNF: number | null; serie: number; xml?: string }>(
      '/fulfillment/fiscal/emit', { method: 'POST', body: JSON.stringify({ externalOrderId, dryRun, dest }) }),

  returns: (wid?: string) => api<FulfillmentReturn[]>(`/fulfillment/returns${wid ? `?warehouse_id=${wid}` : ''}`),
  registerReturn: (body: { warehouseId?: string; fulfillmentOrderId?: string; reference?: string; customer?: Record<string, unknown>; reason?: string; items?: Array<{ sku: string; productId?: string; qty: number; title?: string }> }) =>
    api<{ ok: boolean; id: string }>('/fulfillment/returns', { method: 'POST', body: JSON.stringify(body) }),
  resolveReturn: (id: string, resolutions: Array<{ sku: string; condition: ReturnCondition }>) =>
    api<{ ok: boolean; restocked: number }>(`/fulfillment/returns/${id}/resolve`, { method: 'POST', body: JSON.stringify({ resolutions }) }),

  /** Full do ML — só acompanhamento (não entra na fila do CD) */
  full: (days = 30) => api<FullData>(`/fulfillment/full?days=${days}`),
  pickQueue: (wid?: string) => api<PickTask[]>(`/fulfillment/pick-tasks/queue${wid ? `?warehouse_id=${wid}` : ''}`),
  /** Confirmar separação: marca/desmarca itens como "já no carrinho" */
  // Saída / expedição (conferência de pacotes + romaneio)
  saida: (wid?: string) => api<{ pacotes: SaidaPacote[]; total: number; generatedAt: string }>(`/fulfillment/saida${wid ? `?warehouse_id=${wid}` : ''}`),
  confirmarSaida: (body: { foIds: string[]; pacotes?: number; expected?: number; destino?: string | null; notes?: string | null }) =>
    api<{ ok: boolean; romaneioId: string | null; createdAt: string; pacotes: number; ignorados: number }>('/fulfillment/saida/confirmar', { method: 'POST', body: JSON.stringify(body) }),
  romaneios: (limit = 20) => api<Romaneio[]>(`/fulfillment/saida/romaneios?limit=${limit}`),
  stageTasks: (taskIds: string[], staged = true) =>
    api<{ ok: boolean; count: number }>('/fulfillment/pick-tasks/stage', { method: 'POST', body: JSON.stringify({ taskIds, staged }) }),
  scanItem: (id: string, code: string) =>
    api<{ ok: boolean; matched: boolean; picked_qty: number; expected_qty: number; status: string }>(
      `/fulfillment/pick-tasks/${id}/scan-item`, { method: 'POST', body: JSON.stringify({ code }) }),
  /** Concluir item sem bipar — só supervisor, com motivo. */
  pickComplete: (id: string, reason: string) =>
    api<{ ok: boolean }>(`/fulfillment/pick-tasks/${id}/complete`, { method: 'POST', body: JSON.stringify({ reason }) }),
  /** Supervisor: tira o pedido do bloqueio (volta pra etapa onde parou). */
  unblockOrder: (foId: string, note?: string) =>
    api<{ ok: boolean; status: string }>(`/fulfillment/orders/${foId}/unblock`, { method: 'POST', body: JSON.stringify({ note }) }),
  /** Supervisor: cancela o pedido no CD, com motivo. */
  cancelOrder: (foId: string, reason: string) =>
    api<{ ok: boolean; devolverPrateleira: boolean }>(`/fulfillment/orders/${foId}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),
  pickBlock: (id: string, reason: string) =>
    api<{ ok: boolean }>(`/fulfillment/pick-tasks/${id}/block`, { method: 'POST', body: JSON.stringify({ reason }) }),

  packQueue: (wid?: string) => api<PackTask[]>(`/fulfillment/pack-tasks/queue${wid ? `?warehouse_id=${wid}` : ''}`),
  packScanOrder: (id: string, code: string) =>
    api<{ ok: boolean }>(`/fulfillment/pack-tasks/${id}/scan-order`, { method: 'POST', body: JSON.stringify({ code }) }),
  packPhoto: (id: string, imageBase64: string, mimeType?: string) =>
    api<{ ok: boolean; photoUrl: string | null; aiVerification: boolean | null }>(
      `/fulfillment/pack-tasks/${id}/photo`, { method: 'POST', body: JSON.stringify({ imageBase64, mimeType }) }),
  packComplete: (id: string) => api<{ ok: boolean }>(`/fulfillment/pack-tasks/${id}/complete`, { method: 'POST' }),

  /** Caixas ML separadas esperando nota/etiqueta (o servidor confere as notas a cada 3 min) */
  notasMlAguardando: (wid?: string) => api<NotaAguardando[]>(`/fulfillment/nf-ml/aguardando${wid ? `?warehouse_id=${wid}` : ''}`),
  /** NF-e do pedido ML pelo emissor do ML: pede a emissão (se faltar) e devolve a situação */
  notaMl: (fulfillmentOrderId: string) =>
    api<NotaMlStatus>(`/fulfillment/orders/${fulfillmentOrderId}/nf-ml`, { method: 'POST' }),
  printLabel: (fulfillmentOrderId: string, origem: 'conferencia' | 'bipagem' = 'conferencia', remoto = false) =>
    api<{ ok: boolean; format: string; trackingCode: string | null; labelUrl: string | null; pdfBase64?: string | null; jobId?: string | null; estacaoOnline?: boolean }>(
      '/fulfillment/shipment-labels/print', { method: 'POST', body: JSON.stringify({ fulfillmentOrderId, origem, remoto }) }),
  /** Fila de impressão remota (celular → computador da etiquetadora) */
  printJobsProximos: () =>
    api<{ jobs: Array<{ id: string; reference: string | null; trackingCode: string | null; createdAt: string; pdfBase64: string }> }>('/fulfillment/print-jobs/proximos'),
  printJobResultado: (id: string, body: { ok: boolean; erro?: string | null; impressora?: string | null }) =>
    api<{ ok: boolean }>(`/fulfillment/print-jobs/${id}/resultado`, { method: 'POST', body: JSON.stringify(body) }),
  printAgentCodigo: () => api<{ codigo: string }>('/fulfillment/print-agent/codigo', { method: 'POST' }),
  printJobReenviar: (id: string) => api<{ ok: boolean }>(`/fulfillment/print-jobs/${id}/reenviar`, { method: 'POST' }),
  printJobStatus: (id: string) =>
    api<{ id: string; status: 'pending' | 'printing' | 'done' | 'error'; error: string | null; printer: string | null; estacaoOnline: boolean }>(`/fulfillment/print-jobs/${id}`),
  etiquetas: () => api<EtiquetasData>('/fulfillment/etiquetas'),
  imprimirEtiqueta: (externalOrderId: string) =>
    api<EtiquetaImpressa>('/fulfillment/etiquetas/imprimir', { method: 'POST', body: JSON.stringify({ externalOrderId }) }),

  reportDamage: (body: { warehouseId?: string; pickTaskId?: string; fulfillmentOrderId?: string; sku: string; severity: string; description?: string; photosBase64?: string[] }) =>
    api<{ ok: boolean; id?: string; aiSuggested?: unknown }>('/fulfillment/damage-reports', { method: 'POST', body: JSON.stringify(body) }),

  // Wave IA
  waves: (wid?: string) => api<WaveSummary[]>(`/fulfillment/waves${wid ? `?warehouse_id=${wid}` : ''}`),
  wave: (id: string) => api<WaveDetail>(`/fulfillment/waves/${id}`),
  createWave: (body: { warehouseId?: string; name?: string; fulfillmentOrderIds: string[] }) =>
    api<{ ok: boolean; id: string; orders: number }>('/fulfillment/waves', { method: 'POST', body: JSON.stringify(body) }),
  suggestWave: (body: { warehouseId?: string; selectedIds: string[] }) =>
    api<WaveSuggestResponse>('/fulfillment/waves/suggest', { method: 'POST', body: JSON.stringify(body) }),
  releaseWave: (id: string) => api<WaveDetail>(`/fulfillment/waves/${id}/release`, { method: 'POST' }),
  scanWaveItem: (id: string, code: string) =>
    api<{ ok: boolean; sku: string; collected: number; total: number; allCollected: boolean }>(
      `/fulfillment/waves/${id}/scan-item`, { method: 'POST', body: JSON.stringify({ code }) }),
  completeWaveOrder: (id: string, foId: string) =>
    api<{ ok: boolean; allSorted?: boolean; alreadySorted?: boolean }>(`/fulfillment/waves/${id}/orders/${foId}/complete`, { method: 'POST' }),
  cancelWave: (id: string) => api<{ ok: boolean }>(`/fulfillment/waves/${id}/cancel`, { method: 'POST' }),

  // Endereçamento de estoque (WMS slotting)
  locations: (wid?: string) => api<WarehouseLocation[]>(`/fulfillment/locations${wid ? `?warehouse_id=${wid}` : ''}`),
  locationScheme: () => api<{ scheme: AddressScheme }>('/fulfillment/locations/scheme'),
  setLocationScheme: (scheme: AddressScheme) => api<{ ok: boolean; scheme: AddressScheme }>('/fulfillment/locations/scheme', { method: 'PUT', body: JSON.stringify({ scheme }) }),
  createLocation: (body: { warehouseId: string; code?: string; coluna?: string; setor?: string; rua?: number; estante?: number; nivel?: number; posicao?: number; type?: LocationType }) =>
    api<{ ok: boolean; id: string }>('/fulfillment/locations', { method: 'POST', body: JSON.stringify(body) }),
  generateLocations: (body: { warehouseId: string; scheme?: AddressScheme; colFrom?: string; colTo?: string; setores?: Record<string, string>; ruaFrom?: number; ruaTo?: number; posicaoFrom?: number; posicaoTo?: number; estanteFrom: number; estanteTo: number; nivelFrom: number; nivelTo: number; type?: LocationType }) =>
    api<{ ok: boolean; created: number; skipped: number }>('/fulfillment/locations/generate', { method: 'POST', body: JSON.stringify(body) }),
  setSector: (body: { warehouseId: string; coluna: string; setor: string | null }) =>
    api<{ ok: boolean }>('/fulfillment/locations/sector', { method: 'POST', body: JSON.stringify(body) }),
  updateLocation: (id: string, patch: { is_active?: boolean; type?: LocationType; sequence?: number }) =>
    api<{ ok: boolean }>(`/fulfillment/locations/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteLocation: (id: string) => api<{ ok: boolean }>(`/fulfillment/locations/${id}`, { method: 'DELETE' }),
  importLocations: (body: { warehouseId: string; rows: Array<{ sku: string; code: string }> }) =>
    api<{ ok: boolean; linked: number; skippedNoProduct: string[]; total: number }>('/fulfillment/locations/import', { method: 'POST', body: JSON.stringify(body) }),
  abcSuggest: (body: { warehouseId: string; apply?: boolean; limit?: number }) =>
    api<{ ok: boolean; suggestions: AbcSuggestion[]; applied: number }>('/fulfillment/locations/abc-suggest', { method: 'POST', body: JSON.stringify(body) }),
  assignLocation: (body: { productId: string; warehouseId: string; code: string; isPrimary?: boolean }) =>
    api<{ ok: boolean; locationId: string; code: string }>('/fulfillment/locations/assign', { method: 'POST', body: JSON.stringify(body) }),
  setPickLocation: (pickTaskId: string, code: string) =>
    api<{ ok: boolean; code: string }>(`/fulfillment/pick-tasks/${pickTaskId}/set-location`, { method: 'POST', body: JSON.stringify({ code }) }),

  // Carrinhos de coleta (cubagem) + medição
  carts: (wid?: string) => api<PickingCart[]>(`/fulfillment/carts${wid ? `?warehouse_id=${wid}` : ''}`),
  createCart: (body: { warehouseId?: string | null; name: string; width_cm: number; length_cm: number; height_cm: number; fill_factor?: number }) =>
    api<{ ok: boolean; id: string }>('/fulfillment/carts', { method: 'POST', body: JSON.stringify(body) }),
  updateCart: (id: string, patch: { name?: string; width_cm?: number; length_cm?: number; height_cm?: number; fill_factor?: number; is_active?: boolean }) =>
    api<{ ok: boolean }>(`/fulfillment/carts/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteCart: (id: string) => api<{ ok: boolean }>(`/fulfillment/carts/${id}`, { method: 'DELETE' }),
  productsToMeasure: (wid?: string) => api<ProductToMeasure[]>(`/fulfillment/products-to-measure${wid ? `?warehouse_id=${wid}` : ''}`),
  measureProduct: (body: { productId?: string; sku?: string; width_cm: number; length_cm: number; height_cm: number; weight_kg?: number | null }) =>
    api<{ ok: boolean; sku: string | null }>('/fulfillment/products/measure', { method: 'POST', body: JSON.stringify(body) }),
  planWaveCarts: (waveId: string, cartId: string) =>
    api<{ ok: boolean; carts: number; toMeasure: number; plan: CartPlan }>(`/fulfillment/waves/${waveId}/cart-plan`, { method: 'POST', body: JSON.stringify({ cartId }) }),
}
