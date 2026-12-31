'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/supabase'

const BACKEND = process.env.NEXT_PUBLIC_API_URL ?? 'https://eclick-backend-production-2a87.up.railway.app'

interface Produto { name: string; sku: string | null; photo_urls: string[] | null; stock: number | null; price: number | null }
interface Item { product_id: string; visible: boolean; price: number | null; products: Produto }
type Achado = Produto & { id: string }

/** Vitrine de uma loja secundária: quais produtos aparecem e por qual preço. */
export function ProdutosDaLoja({ storeId }: { storeId: string }) {
  const [itens, setItens] = useState<Item[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [achados, setAchados] = useState<Achado[]>([])

  const chamar = useCallback(async (caminho: string, init?: RequestInit) => {
    const { data } = await createClient().auth.getSession()
    const r = await fetch(`${BACKEND}/store/stores/${storeId}/products${caminho}`, {
      ...init, headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}`, 'Content-Type': 'application/json' },
    })
    const corpo = await r.json().catch(() => null)
    if (!r.ok) throw new Error(corpo?.message ?? 'Não foi possível salvar.')
    return corpo
  }, [storeId])

  const carregar = useCallback(async () => {
    try { setItens(await chamar('')); setErro(null) } catch (e) { setErro((e as Error).message); setItens(v => v ?? []) }
  }, [chamar])
  useEffect(() => { void carregar() }, [carregar])

  const mudar = async (acao: () => Promise<unknown>) => {
    try { await acao(); await carregar() } catch (e) { setErro((e as Error).message) }
  }
  const salvar = (item: { product_id: string; visible?: boolean; price?: number | null }) =>
    mudar(() => chamar('', { method: 'PUT', body: JSON.stringify({ items: [item] }) }))

  // busca no catálogo da empresa (a regra de acesso do banco já limita à empresa)
  useEffect(() => {
    const termo = busca.trim().replace(/[%,()]/g, '')
    if (termo.length < 2) { setAchados([]); return }
    let vale = true
    const espera = setTimeout(async () => {
      const { data } = await createClient().from('products')
        .select('id, name, sku, photo_urls, stock, price')
        .or(`name.ilike.%${termo}%,sku.ilike.%${termo}%`).limit(12)
      if (vale) setAchados((data ?? []) as Achado[])
    }, 300)
    return () => { vale = false; clearTimeout(espera) }
  }, [busca])

  const jaTem = new Set((itens ?? []).map(i => i.product_id))

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-zinc-500 leading-snug">
        Só o que está nesta lista aparece nesta loja. Preço em branco usa o preço do cadastro do produto.
      </p>
      <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar produto por nome ou código" aria-label="Buscar produto"
        className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 text-sm text-zinc-200 min-h-[44px]" />
      {achados.length > 0 && (
        <ul className="rounded border border-zinc-800 divide-y divide-zinc-800">
          {achados.map(p => (
            <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-1">
              <span className="text-sm text-zinc-200 min-w-0 truncate">{p.name} <span className="text-xs text-zinc-500">{p.sku}</span></span>
              <button type="button" disabled={jaTem.has(p.id)} onClick={() => void salvar({ product_id: p.id, visible: true })}
                className="text-xs text-cyan-400 min-h-[44px] px-2 shrink-0 disabled:text-zinc-600">
                {jaTem.has(p.id) ? 'Já está' : 'Adicionar'}
              </button>
            </li>
          ))}
        </ul>
      )}
      {erro && <p className="text-xs text-red-300">{erro}</p>}
      {itens === null ? <Loader2 size={14} className="animate-spin text-zinc-500" />
        : itens.length === 0 ? <p className="text-sm text-zinc-400">Nenhum produto nesta loja ainda. Busque acima para adicionar.</p>
        : (
          <ul className="divide-y divide-zinc-800 max-h-[480px] overflow-y-auto">
            {itens.map(i => (
              <li key={i.product_id} className="flex items-center gap-3 py-2 flex-wrap">
                <span className="flex-1 min-w-[160px] text-sm text-zinc-200">
                  {i.products.name}
                  <span className="block text-xs text-zinc-500">{i.products.sku} · estoque {i.products.stock ?? 0}</span>
                </span>
                <input type="number" min="0.01" step="0.01" defaultValue={i.price ?? ''} aria-label={`Preço de ${i.products.name} nesta loja`}
                  placeholder={i.products.price ? String(i.products.price) : 'sem preço'}
                  onBlur={e => {
                    const v = e.target.value === '' ? null : Number(e.target.value)
                    if (v !== i.price) void salvar({ product_id: i.product_id, price: v })
                  }}
                  className="w-28 bg-zinc-950 border border-zinc-800 rounded px-2 text-sm text-zinc-200 text-right min-h-[44px]" />
                <label className="flex items-center gap-2 text-xs text-zinc-300 min-h-[44px]">
                  <input type="checkbox" checked={i.visible} className="w-4 h-4 accent-cyan-400"
                    onChange={e => void salvar({ product_id: i.product_id, visible: e.target.checked })} />
                  Mostrar
                </label>
                <button type="button" aria-label={`Tirar ${i.products.name} desta loja`}
                  onClick={() => void mudar(() => chamar(`/${i.product_id}`, { method: 'DELETE' }))}
                  className="w-11 h-11 grid place-items-center text-zinc-500 hover:text-red-300"><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
        )}
    </div>
  )
}
