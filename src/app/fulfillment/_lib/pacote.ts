import type { PickTask } from './api'

/**
 * Carrinho do Mercado Livre: o comprador leva vários anúncios de uma vez e o ML
 * cria UM pedido por anúncio, todos no MESMO envio (1 caixa, 1 nota, 1 etiqueta).
 * Na separação isso é UM pacote só — a chave de agrupamento é o envio; sem envio,
 * cada pedido é o seu próprio pacote.
 */
export function chavePacote(t: PickTask): string {
  const env = t.order?.shipment_id
  return env ? `env:${env}` : t.fulfillment_order_id
}

/** Nº do pacote pra tela: o pedido único, ou "1º pedido +N" quando junta vários. */
export function refPacote(tasks: PickTask[]): { ref: string; pedidos: number } {
  const refs: string[] = []
  for (const t of tasks) {
    const r = t.order?.reference ?? t.fulfillment_order_id.slice(0, 8)
    if (!refs.includes(r)) refs.push(r)
  }
  return { ref: refs.length > 1 ? `${refs[0]} +${refs.length - 1}` : (refs[0] ?? ''), pedidos: refs.length }
}

/** Filtro "Tudo / Só a separar": tudo = a caixa inteira (inclui o já bipado de outro
 *  pedido do mesmo envio); separar = só o que falta pegar. Lembrado entre as telas. */
export type VerItens = 'tudo' | 'separar'
const VER_KEY = 'eclick_fulfillment_ver_itens'
export function lerVerItens(): VerItens {
  if (typeof window === 'undefined') return 'tudo'
  return localStorage.getItem(VER_KEY) === 'separar' ? 'separar' : 'tudo'
}
export function salvarVerItens(v: VerItens) {
  if (typeof window !== 'undefined') localStorage.setItem(VER_KEY, v)
}
export function mostraItem(t: PickTask, ver: VerItens) {
  return ver === 'tudo' || t.status !== 'picked'
}
