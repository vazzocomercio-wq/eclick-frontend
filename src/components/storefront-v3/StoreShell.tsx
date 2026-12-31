/**
 * StoreShell — wrapper raiz do renderizador v3.
 *
 * Server Component. Recebe `ctx` + `pageKey` e renderiza:
 *  - <link> do Google Fonts do tema
 *  - <style> com CSS vars do tema + body styling
 *  - Header global
 *  - <main> com sections da pagina
 *  - Footer global
 *
 * Floaters (WhatsApp, Carrinho) ficam fora do shell — sao Client Components
 * injetados pela rota.
 */

import { SectionRenderer } from './SectionRenderer'
import { StorefrontPixels } from './StorefrontPixels'
import { AffiliateRefTracker } from './AffiliateRefTracker'
import { StorefrontTracker } from './StorefrontTracker'
import type { RenderCtx } from './RenderCtx'
import { soAtacado } from '@/lib/storefront/data'
import { FaixaAtacado } from './CompraAtacado'
import { googleFontsHrefForDesign, collectSectionFontPairs, themeCssVars } from './helpers'
import type { PageDesign } from '@/lib/storefront/v3/types'
import { WhatsAppFloater } from '@/components/storefront/premium/WhatsAppFloater'

/** Paleta escura pro cabeçalho e o rodapé de uma loja clara (settings.tone). */
const ESCURO = {
  '--c-bg': '#04090B', '--c-surface': '#0E1619', '--c-primary': '#5DDCE1', '--c-on-accent': '#04252A',
  '--c-text': '#F4F8F9', '--c-text-muted': '#A3B3B8', '--c-border': '#22303A',
} as React.CSSProperties

/** `children` substitui as sections da página (rotas com conteúdo próprio, ex.: calculadora). */
export function StoreShell({ ctx, children }: { ctx: RenderCtx; children?: React.ReactNode }) {
  const page: PageDesign = ctx.design.pages[ctx.page]
  const { header, footer } = ctx.design.globals

  // Coleta fontPairs de override de tipografia (página + globals) pra
  // carregar as Google Fonts certas além da fonte do tema.
  const sectionFontPairs = collectSectionFontPairs([header, footer, ...page.sections])

  // Barra de rolagem na paleta da loja (track cor de fundo, thumb taupe,
  // hover na cor de destaque). Aplica no documento só nas páginas da vitrine.
  const c = ctx.theme.colors
  const lojaCompleta = header.settings.variant === 'loja'
  const scrollbarCss = `
    ${header.settings.sticky ? 'html { scroll-padding-top: ${lojaCompleta ? 128 : 64}px; }' : ''}
    html { scrollbar-width: thin; scrollbar-color: ${c.textMuted} ${c.background}; }
    ::-webkit-scrollbar { width: 12px; height: 12px; }
    ::-webkit-scrollbar-track { background: ${c.background}; }
    ::-webkit-scrollbar-thumb { background: ${c.textMuted}; border-radius: 8px; border: 3px solid ${c.background}; }
    ::-webkit-scrollbar-thumb:hover { background: ${c.primary}; }
  `

  return (
    <div style={{
      ...themeCssVars(ctx.theme),
      background: 'var(--c-bg)',
      color:      'var(--c-text)',
      fontFamily: 'var(--f-body)',
      minHeight:  '100vh',
    }}>
      <style dangerouslySetInnerHTML={{ __html: scrollbarCss }} />
      <link rel="stylesheet" href={googleFontsHrefForDesign(ctx.theme, sectionFontPairs)} />
      <StorefrontPixels store={ctx.store} />
      <AffiliateRefTracker slug={ctx.slug} />
      <StorefrontTracker slug={ctx.slug} page={ctx.page} productId={(ctx.products ?? [])[0]?.id} />

      {lojaCompleta && soAtacado(ctx.store) && <div style={ESCURO}><FaixaAtacado store={ctx.store} /></div>}

      {/* Header global (sticky se configurado) */}
      <div style={{
        ...(header.settings.tone === 'dark' ? ESCURO : {}),
        position: header.settings.sticky ? 'sticky' : 'relative',
        top: 0, zIndex: 30,
        background: 'var(--c-bg)',
        borderBottom: '1px solid var(--c-border)',
      }}>
        <SectionRenderer ctx={ctx} section={header} />
      </div>

      {!lojaCompleta && soAtacado(ctx.store) && <FaixaAtacado store={ctx.store} />}

      {/* Main — sections da pagina atual */}
      <main>
        {children ?? page.sections.map(s => (
          <SectionRenderer key={s.id} ctx={ctx} section={s} />
        ))}
      </main>

      {/* Footer global */}
      <div style={{ ...(footer.settings.tone === 'dark' ? { ...ESCURO, background: 'var(--c-bg)' } : { marginTop: 40 }), borderTop: '1px solid var(--c-border)' }}>
        <SectionRenderer ctx={ctx} section={footer} />
      </div>

      {/* WhatsApp floater (botão flutuante bottom-right) — mostrado quando
          a loja tem whatsapp_widget_enabled + whatsapp_number. */}
      {ctx.store.whatsapp_widget_enabled && ctx.store.whatsapp_number && (
        <WhatsAppFloater store={ctx.store} />
      )}
    </div>
  )
}
