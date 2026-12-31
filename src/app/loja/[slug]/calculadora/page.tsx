/**
 * Compra pela peça (pública, sem auth): /loja/[slug]/calculadora
 *
 * Existe só em loja ativa, com design v3 e que venda filamento (produto com
 * material, cor, diâmetro e peso líquido no cadastro). Nas demais, 404.
 */

import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getStore, getProducts, resolveDesign } from '@/lib/storefront/v3/data'
import { soAtacado } from '@/lib/storefront/data'
import { paraFilamento, type Filamento } from '@/lib/storefront/filamento'
import { StoreShell } from '@/components/storefront-v3/StoreShell'
import { CalculadoraPeca } from '@/components/storefront-v3/CalculadoraPeca'

interface Props { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const store = await getStore(slug)
  if (!store) return {}
  return {
    title:       `Clickmetria: calculadora de filamento | ${store.store_name}`,
    description: 'Envie o arquivo fatiado ou digite o peso da peça e veja quantos rolos comprar e quanto custa cada impressão.',
  }
}

export default async function CalculadoraRoute({ params }: Props) {
  const { slug } = await params
  const [store, produtos] = await Promise.all([getStore(slug), getProducts(slug, 60, { q: 'filamento' })])
  if (!store || store.status !== 'active') notFound()
  const resolved = resolveDesign(store)
  const atacado = soAtacado(store)
  const filamentos = produtos
    .map(p => paraFilamento(p, atacado))
    .filter((f): f is Filamento => f !== null)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  if (resolved.version !== 3 || filamentos.length === 0) notFound()

  return (
    <StoreShell ctx={{ store, design: resolved.design, theme: resolved.design.theme, slug, page: 'collection', products: [] }}>
      <CalculadoraPeca slug={slug} filamentos={filamentos} pagamentoOnline={!!store.payments_enabled} atacado={atacado ? store : null} />
    </StoreShell>
  )
}
