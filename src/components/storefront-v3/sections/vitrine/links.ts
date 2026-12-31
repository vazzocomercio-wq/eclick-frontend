import type { RenderCtx } from '../../RenderCtx'

/** Link escrito no editor → endereço real. "/pedidos" leva à página de pedidos
 *  quando ela está aberta; fechada, cai no formulário de contato da home. */
export function linkDaLoja(ctx: Pick<RenderCtx, 'slug' | 'store' | 'design'>, href?: string): string {
  const h = (href ?? '').trim()
  if (/^\s*(javascript|data):/i.test(h)) return '#'
  if (h === '/pedidos' && !ctx.store.b2b_portal) {
    const form = ctx.design.pages.home.sections.find(s => s.type === 'leadForm')
    return `/loja/${ctx.slug}${form ? `#${form.id}` : ''}`
  }
  if (h.startsWith('/') && !h.startsWith('//') && !h.startsWith('/loja/')) return `/loja/${ctx.slug}${h === '/' ? '' : h}`
  return h || '#'
}

export const externo = (href: string) => /^https?:\/\//.test(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {}

/** Código do vídeo em links do YouTube (watch, shorts, youtu.be, embed). */
export function idYoutube(url: string): string | null {
  return url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:shorts\/|embed\/|watch\?(?:.*&)?v=))([\w-]{11})/)?.[1] ?? null
}
