/** Cabeçalho de loja: logo, busca grande com filtro por linha, entrar e fazer
 *  pedido; embaixo, o menu de linhas. No celular a busca fica sempre à vista. */

import { User } from 'lucide-react'
import type { SiteHeaderSection } from '@/lib/storefront/v3/types'
import type { RenderCtx } from '../../RenderCtx'
import { HeaderActions } from '../HeaderActions'
import { BuscaLoja } from './BuscaLoja'
import { externo, linkDaLoja } from './links'

export function CabecalhoLoja({ ctx, section }: { ctx: RenderCtx; section: SiteHeaderSection }) {
  const { logoUrl, logoText, logoMaxHeight, showSearch } = section.settings
  const nav = (section.settings.nav ?? []).map(n => ({ ...n, href: linkDaLoja(ctx, n.href) }))
  const logo = logoUrl?.trim() || ctx.store.logo_url
  const h = Math.max(20, Math.min(80, logoMaxHeight ?? 30))
  const atacado = ctx.store.consumer_sales?.enabled === false
  return (
    <header style={{ color: 'var(--c-text)', fontFamily: 'var(--f-body)' }}>
      <div className="container mx-auto flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 md:flex-nowrap md:py-3 [&>*]:min-w-0">
        <a href={`/loja/${ctx.slug}`} className="flex-none" style={{ color: 'inherit', textDecoration: 'none', fontFamily: 'var(--f-heading)', fontWeight: 600, fontSize: 20 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- logo do editor */}
          {logo ? <img src={logo} alt={logoText ?? ctx.store.store_name} style={{ height: `clamp(${Math.round(h * .66)}px, ${(h / 14).toFixed(2)}vw, ${h}px)`, width: 'auto', display: 'block' }} /> : (logoText ?? ctx.store.store_name)}
        </a>
        {showSearch && <div className="order-last w-full md:order-none md:flex-1"><BuscaLoja slug={ctx.slug} linhas={nav.map(n => n.label).filter(l => /^(PLA|PETG|ABS|TPU|ASA)\b/i.test(l))} /></div>}
        <div className="ml-auto flex items-center gap-1 md:ml-0 md:gap-3">
          {ctx.store.b2b_portal && <a href={`/loja/${ctx.slug}/pedidos`} className="inline-flex min-h-[44px] items-center gap-2 px-2" style={{ color: 'inherit', textDecoration: 'none', fontWeight: 600, fontSize: 15 }}><User size={19} aria-hidden /> Entrar</a>}
          {atacado && <a href={linkDaLoja(ctx, '/pedidos')} className="hidden min-h-[44px] items-center px-5 lg:inline-flex" style={{ borderRadius: 99, background: 'var(--c-primary)', color: 'var(--c-on-accent)', textDecoration: 'none', fontWeight: 600, fontSize: 15, whiteSpace: 'nowrap' }}>Fazer pedido</a>}
          <HeaderActions nav={nav} slug={ctx.slug} showSearch={false} showCart={(section.settings.showCart ?? true) && !atacado} showAccount={section.settings.showAccount ?? true}
            storeName={ctx.store.store_name} whatsappNumber={ctx.store.whatsapp_number} paymentsEnabled={!!ctx.store.payments_enabled} />
        </div>
      </div>
      <nav aria-label="Menu da loja" className="hidden md:block">
        <div className="container mx-auto flex gap-6 overflow-x-auto px-4 lg:gap-8" style={{ scrollbarWidth: 'none' }}>
          {nav.map((n, i) => <a key={i} href={n.href} {...externo(n.href)} className="inline-flex min-h-[44px] flex-none items-center hover:underline" style={{ color: 'inherit', fontSize: 15, fontWeight: 500, textUnderlineOffset: 6 }}>{n.label}</a>)}
        </div>
      </nav>
    </header>
  )
}
