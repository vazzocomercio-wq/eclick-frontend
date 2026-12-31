/**
 * Pagina de checkout da Loja Propria — Frente C.
 *
 * Lojas com `payments_enabled=true` enviam o lojista pra ca em vez de
 * abrir o WhatsApp direto. Mostra resumo do carrinho + formulario de
 * cliente + escolha de gateway (MP/Stripe), e ao submeter chama
 * /storefront/checkout no backend.
 */

import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { getStore } from '@/lib/storefront/data'
import { CheckoutForm } from '@/components/storefront/premium/CheckoutForm'
import { DEFAULT_DESIGN } from '@/lib/storefront/templates'

interface Props {
  params: Promise<{ slug: string }>
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('storefront')
  return { title: t('meta.checkout') }
}

export default async function CheckoutPage({ params }: Props) {
  const { slug } = await params
  const store = await getStore(slug)
  if (!store || store.status !== 'active') notFound()
  if (!store.payments_enabled) notFound() // pagamento desabilitado nesta loja
  if (store.consumer_sales?.enabled === false) notFound() // loja só de farms/revendedores

  const design = store.design ?? DEFAULT_DESIGN
  return <CheckoutForm store={store} design={design} slug={slug} />
}
