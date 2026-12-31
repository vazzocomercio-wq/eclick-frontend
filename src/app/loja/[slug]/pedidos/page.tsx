import type { Metadata } from 'next'
import { PortalRevenda } from '@/components/revenda/PortalRevenda'

export const metadata: Metadata = {
  title: 'Pedidos para farms e revendas',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',   // o link de criar senha não vaza para outros sites
}

export default async function PedidosPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <PortalRevenda slug={slug} />
}
