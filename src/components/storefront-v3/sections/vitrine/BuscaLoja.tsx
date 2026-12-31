'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'

/** Busca do cabeçalho, com escolha opcional da linha do catálogo. */
export function BuscaLoja({ slug, linhas }: { slug: string; linhas: string[] }) {
  const [q, setQ] = useState('')
  const [linha, setLinha] = useState('')
  const router = useRouter()
  return (
    <form role="search" className="flex h-11 w-full overflow-hidden rounded-full" style={{ background: '#fff', color: '#0B1518' }}
      onSubmit={e => { e.preventDefault(); const t = [linha, q.trim()].filter(Boolean).join(' '); router.push(`/loja/${slug}/produtos${t ? `?q=${encodeURIComponent(t)}` : ''}`) }}>
      {linhas.length > 0 && (
        <select aria-label="Linha do filamento" value={linha} onChange={e => setLinha(e.target.value)} className="hidden cursor-pointer border-0 pl-5 pr-2 text-[15px] lg:block" style={{ background: '#E6ECEE', color: 'inherit' }}>
          <option value="">Todas as linhas</option>
          {linhas.map(l => <option key={l}>{l}</option>)}
        </select>
      )}
      <input value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar filamento" placeholder="Busque por cor ou material" className="min-w-0 flex-1 border-0 bg-transparent px-5 text-base outline-offset-[-3px]" />
      <button type="submit" aria-label="Buscar" className="grid w-14 flex-none cursor-pointer place-items-center border-0" style={{ background: 'transparent', color: 'inherit' }}><Search size={20} /></button>
    </form>
  )
}
