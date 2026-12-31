/**
 * Loja que atende só farms e revendedores (store.consumer_sales.enabled = false).
 * Substitui preço e carrinho: atendimento pra quem compra no atacado e o
 * revendedor oficial pro consumidor.
 */

import type { StorefrontStore } from '@/lib/storefront/data'
import { whatsappLink } from '@/lib/storefront/data'

const base: React.CSSProperties = {
  minHeight: 48, padding: '12px 20px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  borderRadius: 'var(--r)', fontWeight: 600, textAlign: 'center', textDecoration: 'none',
}

export function CompraAtacado({ store, mensagem }: { store: StorefrontStore; mensagem: string }) {
  const { reseller_name, reseller_url } = store.consumer_sales ?? {}
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {store.b2b_portal && (
        <a href={`/loja/${store.store_slug}/pedidos`} style={{ ...base, background: 'var(--c-primary)', color: 'var(--c-on-accent)' }}>
          Entrar e fazer o pedido
        </a>
      )}
      {store.whatsapp_number && (
        <a href={whatsappLink(store.whatsapp_number, mensagem)} target="_blank" rel="noopener noreferrer"
          style={store.b2b_portal ? { ...base, color: 'var(--c-text)', border: '1px solid var(--c-border)' } : { ...base, background: 'var(--c-primary)', color: 'var(--c-on-accent)' }}>
          Pedir preço de farm ou revenda
        </a>
      )}
      {reseller_url && (
        <a href={reseller_url} target="_blank" rel="noopener noreferrer"
          style={{ ...base, color: 'var(--c-text)', border: '1px solid var(--c-border)' }}>
          Comprar para uso próprio{reseller_name ? ` na ${reseller_name}` : ''}
        </a>
      )}
    </div>
  )
}

/** Faixa no topo de todas as páginas da loja. */
export function FaixaAtacado({ store }: { store: StorefrontStore }) {
  const { reseller_name, reseller_url } = store.consumer_sales ?? {}
  return (
    <p style={{ margin: 0, padding: '10px 16px', textAlign: 'center', fontSize: 14, background: 'var(--c-surface)', color: 'var(--c-text)', borderBottom: '1px solid var(--c-border)' }}>
      Vendemos para farms e revendedores.
      {store.b2b_portal && <>{' '}<a href={`/loja/${store.store_slug}/pedidos`} style={{ color: 'inherit', fontWeight: 700, textDecoration: 'underline' }}>Fazer pedido</a>.</>}
      {reseller_url && <> Para uso próprio, compre com o revendedor oficial{' '}
        <a href={reseller_url} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', fontWeight: 700, textDecoration: 'underline' }}>
          {reseller_name ?? 'autorizado'}
        </a>.</>}
    </p>
  )
}
