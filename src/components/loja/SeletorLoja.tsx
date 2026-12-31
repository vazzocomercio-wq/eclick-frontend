'use client'

import { useEffect, useState } from 'react'
import { Plus, Store } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { lojaSelecionada, selecionarLoja } from '@/lib/loja-selecionada'

const BACKEND = process.env.NEXT_PUBLIC_API_URL ?? 'https://eclick-backend-production-2a87.up.railway.app'

interface Loja { id: string; store_name: string; store_slug: string; status: string; is_primary: boolean }

async function cabecalhos(): Promise<Record<string, string>> {
  const { data } = await createClient().auth.getSession()
  return { Authorization: `Bearer ${data.session?.access_token ?? ''}`, 'Content-Type': 'application/json' }
}

function trocar(loja: Loja | undefined) {
  selecionarLoja(!loja || loja.is_primary ? null : loja.id)
  window.location.reload()
}

/** Troca a loja do painel. Não aparece pra quem só tem uma (a não ser pra criar). */
export function SeletorLoja({ permitirCriar = false }: { permitirCriar?: boolean }) {
  const [lojas, setLojas] = useState<Loja[]>([])
  const [atual, setAtual] = useState('')
  const [nome, setNome] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [criando, setCriando] = useState(false)

  useEffect(() => {
    void (async () => {
      try {
        const r = await fetch(`${BACKEND}/store/stores`, { headers: await cabecalhos() })
        if (!r.ok) return
        const lista: Loja[] = await r.json()
        const id = lojaSelecionada()
        // loja guardada de outra empresa/apagada: volta pra principal
        if (id && !lista.some(l => l.id === id)) return trocar(undefined)
        setLojas(lista)
        setAtual(id ?? lista.find(l => l.is_primary)?.id ?? '')
      } catch { /* sem a lista, o painel segue na loja principal */ }
    })()
  }, [])

  async function criar() {
    if (!nome?.trim() || criando) return
    setCriando(true); setErro(null)
    try {
      const r = await fetch(`${BACKEND}/store/stores`, {
        method: 'POST', headers: await cabecalhos(), body: JSON.stringify({ store_name: nome.trim() }),
      })
      const corpo = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(corpo.message ?? 'Não foi possível criar a loja.')
      trocar(corpo as Loja)
    } catch (e) {
      setErro((e as Error).message)
      setCriando(false)
    }
  }

  if (lojas.length === 0 || (lojas.length === 1 && !permitirCriar)) return null

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3 space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <Store size={14} className="text-cyan-400" />
        <label htmlFor="seletor-loja" className="text-xs text-zinc-400">Loja que você está vendo</label>
        <select id="seletor-loja" value={atual} onChange={e => trocar(lojas.find(l => l.id === e.target.value))}
          className="bg-zinc-950 border border-zinc-800 rounded px-3 text-sm text-zinc-100 min-h-[44px] max-w-full">
          {lojas.map(l => (
            <option key={l.id} value={l.id}>
              {l.store_name}{l.is_primary ? ' (principal)' : ''}{l.status === 'active' ? '' : ' · fora do ar'}
            </option>
          ))}
        </select>
        {permitirCriar && nome === null && (
          <button type="button" onClick={() => setNome('')}
            className="inline-flex items-center gap-1 px-3 text-xs text-cyan-400 min-h-[44px]">
            <Plus size={14} /> Nova loja
          </button>
        )}
      </div>
      {nome !== null && (
        <div className="flex items-center gap-2 flex-wrap">
          <input value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome da nova loja" aria-label="Nome da nova loja"
            className="bg-zinc-950 border border-zinc-800 rounded px-3 text-sm text-zinc-200 min-h-[44px]" />
          <button type="button" onClick={criar} disabled={criando || !nome.trim()}
            className="px-4 rounded-lg bg-cyan-400 text-black text-sm font-medium min-h-[44px] disabled:opacity-50">
            {criando ? 'Criando…' : 'Criar fora do ar'}
          </button>
          <button type="button" onClick={() => { setNome(null); setErro(null) }} className="px-3 text-xs text-zinc-400 min-h-[44px]">Cancelar</button>
        </div>
      )}
      {erro && <p className="text-xs text-red-300">{erro}</p>}
    </div>
  )
}
