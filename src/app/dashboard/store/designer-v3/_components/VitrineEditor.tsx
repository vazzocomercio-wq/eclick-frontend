'use client'

/** Campos do editor para as seções com vídeo: topo, escolha de cor, banners e Reels. */

import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react'
import type { ColorShowcaseSection, CtaBandSection, HeroSlidesSection, MaterialRailSection, UsageTabsSection, MediaCardsSection, VideoHeroSection, VideoRailSection } from '@/lib/storefront/v3/types'
import { ImageUploadField } from '@/components/storefront/ImageUploadField'
import { Field, Input, Select, Textarea } from './primitives'

type Secao = VideoHeroSection | ColorShowcaseSection | MediaCardsSection | VideoRailSection | HeroSlidesSection | MaterialRailSection | UsageTabsSection | CtaBandSection
type Item = Record<string, string | undefined>
interface Campo { k: string; label: string; hint?: string; tipo?: 'texto' | 'imagem' }

const LINK = 'Escreva /pedidos para levar à página de pedidos (ou ao formulário, se ela estiver fechada).'
const VIDEO = 'Link do arquivo de vídeo (.mp4), curto e sem som.'

function Campos({ campos, valor, onChange }: { campos: Campo[]; valor: Item; onChange: (p: Item) => void }) {
  return <>{campos.map(c => (
    <Field key={c.k} label={c.label} hint={c.hint}>
      {c.tipo === 'imagem'
        ? <ImageUploadField value={valor[c.k] ?? ''} onChange={v => onChange({ [c.k]: v || undefined })} />
        : c.tipo === 'texto'
          ? <Textarea value={valor[c.k] ?? ''} rows={2} onChange={v => onChange({ [c.k]: v || undefined })} />
          : <Input value={valor[c.k] ?? ''} onChange={v => onChange({ [c.k]: v || undefined })} />}
    </Field>
  ))}</>
}

function Lista({ nome, itens, campos, max = 40, novo, onChange }: {
  nome: string; itens: Item[]; campos: Campo[]; max?: number; novo: Item; onChange: (n: Item[]) => void
}) {
  const mover = (i: number, d: 1 | -1) => { const n = [...itens]; [n[i], n[i + d]] = [n[i + d], n[i]]; onChange(n) }
  const botao = { minWidth: 44, minHeight: 44, display: 'grid', placeItems: 'center', background: 'transparent', border: 'none', color: '#a1a1aa', cursor: 'pointer' } as const
  return (
    <div className="space-y-3">
      {itens.map((it, i) => (
        <div key={i} className="space-y-3 rounded p-3" style={{ background: '#0a0a0e', border: '1px solid #27272a' }}>
          <div className="flex items-center justify-between text-xs" style={{ color: '#a1a1aa' }}>
            <span>{nome} {i + 1}</span>
            <span className="flex">
              {i > 0 && <button type="button" aria-label="Subir" style={botao} onClick={() => mover(i, -1)}><ChevronUp size={16} /></button>}
              {i < itens.length - 1 && <button type="button" aria-label="Descer" style={botao} onClick={() => mover(i, 1)}><ChevronDown size={16} /></button>}
              <button type="button" aria-label="Remover" style={botao} onClick={() => onChange(itens.filter((_, k) => k !== i))}><Trash2 size={16} /></button>
            </span>
          </div>
          <Campos campos={campos} valor={it} onChange={p => onChange(itens.map((x, k) => k === i ? { ...x, ...p } : x))} />
        </div>
      ))}
      {itens.length < max && (
        <button type="button" onClick={() => onChange([...itens, novo])} className="inline-flex w-full items-center justify-center gap-2 rounded text-sm font-medium"
          style={{ minHeight: 44, background: 'rgba(0,229,255,0.05)', border: '1px dashed rgba(0,229,255,0.3)', color: '#00E5FF', cursor: 'pointer' }}>
          <Plus size={14} /> Adicionar {nome.toLowerCase()}
        </button>
      )}
    </div>
  )
}

const REEL: Campo[] = [
  { k: 'url', label: 'Link do vídeo', hint: 'YouTube (vídeo ou Short) ou arquivo .mp4. Link do Instagram não toca dentro do site.' },
  { k: 'title', label: 'Título' }, { k: 'posterUrl', label: 'Capa', tipo: 'imagem' },
]

export function VitrineEditor({ section, onChange }: { section: Secao; onChange: (patch: Record<string, unknown>) => void }) {
  const v = section.settings as unknown as Item
  switch (section.type) {
    case 'videoHero': return (
      <>
        <Campos valor={v} onChange={onChange} campos={[
          { k: 'title', label: 'Frase principal' }, { k: 'subtitle', label: 'Texto de apoio', tipo: 'texto' },
          { k: 'ctaLabel', label: 'Botão principal' }, { k: 'ctaHref', label: 'Link do botão', hint: LINK },
          { k: 'cta2Label', label: 'Segundo botão' }, { k: 'cta2Href', label: 'Link do segundo botão', hint: LINK },
        ]} />
        <Lista nome="Vídeo" max={3} novo={{}} itens={section.settings.panels as Item[]} onChange={panels => onChange({ panels })}
          campos={[{ k: 'caption', label: 'Legenda' }, { k: 'videoUrl', label: 'Vídeo', hint: VIDEO }, { k: 'posterUrl', label: 'Capa', tipo: 'imagem' }]} />
      </>
    )
    case 'colorShowcase': return (
      <>
        <Campos valor={v} onChange={onChange} campos={[
          { k: 'title', label: 'Título' }, { k: 'subtitle', label: 'Texto de apoio', tipo: 'texto' },
          { k: 'ctaLabel', label: 'Botão' }, { k: 'ctaHref', label: 'Link do botão', hint: LINK }, { k: 'note', label: 'Observação' },
        ]} />
        <Lista nome="Dado" max={4} novo={{ label: '', value: '' }} itens={(section.settings.facts ?? []) as Item[]} onChange={facts => onChange({ facts })}
          campos={[{ k: 'label', label: 'Nome (ex.: Peso)' }, { k: 'value', label: 'Valor (ex.: 1 kg)' }]} />
      </>
    )
    case 'mediaCards': return (
      <>
        <Campos valor={v} onChange={onChange} campos={[{ k: 'title', label: 'Título' }, { k: 'subtitle', label: 'Texto de apoio', tipo: 'texto' }]} />
        <Field label="Formato">
          <Select value={section.settings.layout} onChange={layout => onChange({ layout })}
            options={[['mosaico', 'Banners grandes'], ['linha', 'Cartões em linha'], ['passos', 'Passos numerados'], ['grade', 'Um grande e três menores'], ['topo', 'Cartões com texto em cima'], ['campos', 'Grade de usos'], ['apoio', 'Cartões coloridos'], ['dados', 'Ícones com fatos'], ['cartoes', 'Passos em cartões']]} />
        </Field>
        <Lista nome="Cartão" novo={{ title: '' }} itens={section.settings.items as Item[]} onChange={items => onChange({ items })}
          campos={[{ k: 'title', label: 'Título' }, { k: 'text', label: 'Texto', tipo: 'texto' }, { k: 'imageUrl', label: 'Imagem ou capa', tipo: 'imagem' }, { k: 'videoUrl', label: 'Vídeo', hint: VIDEO }, { k: 'href', label: 'Link', hint: LINK }, { k: 'ctaLabel', label: 'Botão' }, { k: 'icon', label: 'Ícone', hint: 'peso, fio, medida, vacuo, atendimento, guia, video, calculadora, pedido' }]} />
      </>
    )
    case 'heroSlides': return (
      <Lista nome="Slide" max={6} novo={{ title: '' }} itens={section.settings.slides as unknown as Item[]} onChange={slides => onChange({ slides })}
        campos={[{ k: 'title', label: 'Frase' }, { k: 'text', label: 'Texto', tipo: 'texto' }, { k: 'ctaLabel', label: 'Botão principal' }, { k: 'ctaHref', label: 'Link do botão', hint: LINK },
          { k: 'cta2Label', label: 'Segundo botão' }, { k: 'cta2Href', label: 'Link do segundo botão', hint: LINK }, { k: 'videoUrl', label: 'Vídeo', hint: VIDEO }, { k: 'posterUrl', label: 'Imagem ou capa', tipo: 'imagem' }]} />
    )
    case 'materialRail': return (
      <Campos valor={v} onChange={onChange} campos={[{ k: 'title', label: 'Título' }, { k: 'linkLabel', label: 'Texto do link' }, { k: 'linkHref', label: 'Link', hint: LINK }]} />
    )
    case 'usageTabs': return (
      <>
        <Campos valor={v} onChange={onChange} campos={[{ k: 'title', label: 'Título' }]} />
        <Lista nome="Uso" max={8} novo={{ label: '', line: '', heading: '' }} itens={section.settings.tabs as unknown as Item[]} onChange={tabs => onChange({ tabs })}
          campos={[{ k: 'label', label: 'Nome da aba' }, { k: 'line', label: 'Linha indicada', hint: 'Igual ao catálogo. Ex.: PLA Silk' }, { k: 'heading', label: 'Título' }, { k: 'text', label: 'Texto', tipo: 'texto' }, { k: 'ctaLabel', label: 'Botão' }, { k: 'ctaHref', label: 'Link do botão', hint: LINK }]} />
      </>
    )
    case 'ctaBand': return (
      <Campos valor={v} onChange={onChange} campos={[{ k: 'title', label: 'Chamada' }, { k: 'text', label: 'Texto', tipo: 'texto' }, { k: 'ctaLabel', label: 'Botão' }, { k: 'ctaHref', label: 'Link do botão', hint: LINK }]} />
    )
    case 'videoRail': {
      const f = section.settings.featured
      return (
        <>
          <Campos valor={v} onChange={onChange} campos={[
            { k: 'title', label: 'Título' }, { k: 'subtitle', label: 'Texto de apoio', tipo: 'texto' },
            { k: 'profileUrl', label: 'Link do perfil', hint: 'Ex.: seu Instagram.' }, { k: 'profileLabel', label: 'Texto do link do perfil' },
          ]} />
          <Lista nome="Vídeo largo em destaque" max={1} novo={{ url: '', title: '' }} itens={f ? [f as unknown as Item] : []} onChange={([x]) => onChange({ featured: x })}
            campos={[...REEL, { k: 'text', label: 'Texto ao lado', tipo: 'texto' }]} />
          <Lista nome="Reel" novo={{ url: '', title: '' }} itens={section.settings.items as unknown as Item[]} onChange={items => onChange({ items })} campos={REEL} />
        </>
      )
    }
  }
}
