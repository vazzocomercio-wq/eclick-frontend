'use client'

import { useState } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { rolos } from '@/lib/b2b/portal'
import { mostrarReais, numero, painelApi, type ProdutoPainel } from './painel'
import type { PropsAba } from './PainelRevenda'
import { Aviso, Botao, Campo, CAMPO, Foto } from './ui'

export function AbaFilamentos({ painel, recarregar }: PropsAba) {
  const linhas = [...new Set(painel.products.map(p => p.line))]
  const [linha, setLinha] = useState(linhas[0] ?? '')
  const [lote, setLote] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  if (!painel.products.length) return <p className="py-8 text-sm text-zinc-400">Esta loja ainda não tem produtos. Adicione em Loja, Produtos desta loja.</p>
  const lista = painel.products.filter(p => p.line === linha)

  async function aplicar() {
    const price = numero(lote)
    if (price == null || Number.isNaN(price)) { setErro('Digite o preço, como 59,90.'); return }
    setErro(null); setOcupado(true)
    try {
      for (const p of lista) await painelApi(`/products/${p.id}`, 'PATCH', { price })
      setLote('')
    } catch (e) { setErro((e as Error).message) }
    await recarregar(); setOcupado(false)
  }

  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">O preço daqui é o preço cheio, antes dos descontos da tabela. Fotos e estoque vêm do cadastro do produto.</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium text-zinc-300">Tipo
          <select value={linha} onChange={e => setLinha(e.target.value)} className={`${CAMPO} mt-1.5 min-w-[200px]`}>{linhas.map(l => <option key={l}>{l}</option>)}</select>
        </label>
        <Campo rotulo={`Mesmo preço para todo ${linha} (R$)`} inputMode="decimal" value={lote} onChange={e => setLote(e.target.value)} placeholder="0,00" />
        <Botao tom="borda" ocupado={ocupado} onClick={() => void aplicar()}>Aplicar a todos</Botao>
      </div>
      {erro && <Aviso>{erro}</Aviso>}
      <ul className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-900">
        {lista.map(p => <Linha key={`${p.id}:${p.store_price}:${p.video_url}:${p.visible}`} p={p} recarregar={recarregar} />)}
      </ul>
    </div>
  )
}

function Linha({ p, recarregar }: { p: ProdutoPainel; recarregar: () => Promise<void> }) {
  const [preco, setPreco] = useState(mostrarReais(p.store_price))
  const [video, setVideo] = useState(p.video_url ?? '')
  const [estado, setEstado] = useState<'salvando' | 'salvo' | string | null>(null)
  async function salvar(b: Record<string, unknown>) {
    setEstado('salvando')
    try { await painelApi(`/products/${p.id}`, 'PATCH', b); setEstado('salvo'); await recarregar() } catch (e) { setEstado((e as Error).message) }
  }
  return (
    <li className="flex flex-wrap items-center gap-3 p-3">
      <Foto image={p.image} hex={p.hex} nome={p.color} className="h-12 w-12 shrink-0 rounded" />
      <span className="min-w-[130px] flex-1 text-sm font-medium">{p.color}<span className="block text-xs font-normal text-zinc-400">{rolos(p.available)} em estoque{p.image ? '' : ' · sem foto'}</span></span>
      <input aria-label={`Preço de ${p.name}`} inputMode="decimal" value={preco} onChange={e => setPreco(e.target.value)} placeholder={p.base ? mostrarReais(p.base) : 'Preço'} className={`${CAMPO} !w-28 text-right`}
        onBlur={() => { const n = numero(preco); if (Number.isNaN(n)) setEstado('Use só números, como 59,90.'); else if (n !== p.store_price) void salvar({ price: n }) }} />
      <input aria-label={`Vídeo de ${p.name}`} type="url" value={video} onChange={e => setVideo(e.target.value)} placeholder="Link do vídeo do Click-AI" className={`${CAMPO} min-w-[180px] !w-auto flex-1`}
        onBlur={() => { if (video.trim() !== (p.video_url ?? '')) void salvar({ video_url: video.trim() || null }) }} />
      <label className="inline-flex min-h-[44px] items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={p.visible} onChange={e => void salvar({ visible: e.target.checked })} className="h-5 w-5 accent-[#00E5FF]" />Mostrar</label>
      <span className="grid w-5 place-items-center" aria-live="polite">{estado === 'salvando' ? <Loader2 size={16} className="animate-spin text-zinc-400" /> : estado === 'salvo' ? <Check size={16} aria-label="Salvo" className="text-[#4ADE50]" /> : null}</span>
      {estado && !['salvando', 'salvo'].includes(estado) && <p role="alert" className="w-full text-sm text-[#EF4444]">{estado}</p>}
    </li>
  )
}
