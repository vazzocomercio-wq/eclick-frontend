/** Faixa de ponta a ponta com uma chamada e um botão. */

import type { CtaBandSection } from '@/lib/storefront/v3/types'
import type { RenderCtx } from '../../RenderCtx'
import { ctaButtonStyle } from '../../helpers'
import { externo, linkDaLoja } from './links'

export function CtaBand({ ctx, section }: { ctx: RenderCtx; section: CtaBandSection }) {
  const { title, text, ctaLabel, ctaHref } = section.settings
  const href = linkDaLoja(ctx, ctaHref)
  return (
    <div style={{ background: 'linear-gradient(100deg, #5DDCE1, #2FB3C4 55%, #7FE3C8)', color: '#04252A' }}>
      <div className="container mx-auto flex flex-col items-center justify-center gap-5 px-4 py-9 text-center md:flex-row md:gap-9 md:text-left">
        <div>
          <h2 style={{ margin: 0, fontFamily: 'var(--f-heading)', fontWeight: 600, fontSize: 'clamp(1.6rem, 1.2rem + 1.7vw, 2.5rem)', lineHeight: 1.1, letterSpacing: '-0.02em' }}>{title}</h2>
          {text && <p style={{ margin: '8px 0 0', maxWidth: '56ch', lineHeight: 1.5 }}>{text}</p>}
        </div>
        <a href={href} {...externo(href)} className="flex-none" style={{ ...ctaButtonStyle('solid', '#04090B', '#fff'), borderRadius: 99 }}>{ctaLabel}</a>
      </div>
    </div>
  )
}
