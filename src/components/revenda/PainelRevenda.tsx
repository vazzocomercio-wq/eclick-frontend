'use client'

import { useCallback, useEffect, useState } from 'react'
import { ExternalLink, RefreshCw } from 'lucide-react'
import { SeletorLoja } from '@/components/loja/SeletorLoja'
import { AbaClientes } from './AbaClientes'
import { AbaConfigurar } from './AbaConfigurar'
import { AbaFilamentos } from './AbaFilamentos'
import { AbaPedidos } from './AbaPedidos'
import { AbaTabelas } from './AbaTabelas'
import { painelApi, type Painel } from './painel'
import { Aviso, Botao } from './ui'

type Aba = 'pedidos' | 'clientes' | 'tabelas' | 'filamentos' | 'configurar'
export interface PropsAba { painel: Painel; recarregar: () => Promise<void> }

/** Loja › Farms e revendas. */
export function PainelRevenda() {
  const [painel, setPainel] = useState<Painel | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aba, setAba] = useState<Aba>('pedidos')
  const recarregar = useCallback(async () => {
    try { setPainel(await painelApi<Painel>('')); setErro(null) } catch (e) { setErro((e as Error).message) }
  }, [])
  useEffect(() => { void recarregar() }, [recarregar])

  const novos = painel?.orders.filter(o => o.status === 'novo' || o.status === 'atendente').length ?? 0
  const analise = painel?.customers.filter(c => c.status === 'pending').length ?? 0
  const abas: Array<[Aba, string, number]> = [['pedidos', 'Pedidos', novos], ['clientes', 'Clientes', analise], ['tabelas', 'Tabelas de preço', 0], ['filamentos', 'Preços e vídeos', 0], ['configurar', 'Configurar', 0]]
  const props = painel && { painel, recarregar }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 text-zinc-100 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Farms e revendas</h1>
          <p className="mt-1 text-sm text-zinc-400">{painel ? (painel.settings.enabled ? 'A página de pedidos está aberta.' : 'A página de pedidos está fechada. Abra em Configurar.') : 'Pedidos, clientes e tabelas de preço.'}</p>
        </div>
        {painel?.settings.enabled && <a href={`/loja/${painel.store.store_slug}/pedidos`} target="_blank" rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-zinc-600 px-4 text-sm font-semibold hover:bg-zinc-800"><ExternalLink size={16} />Ver como cliente</a>}
      </div>
      <SeletorLoja />
      {erro && <Aviso><span className="flex flex-wrap items-center justify-between gap-2">{erro}<Botao tom="texto" onClick={() => void recarregar()}><RefreshCw size={14} />Tentar de novo</Botao></span></Aviso>}
      <nav className="-mx-4 flex overflow-x-auto border-b border-zinc-800 px-4 [scrollbar-width:none]">
        {abas.map(([id, nome, n]) => (
          <button key={id} type="button" aria-current={aba === id ? 'page' : undefined} onClick={() => setAba(id)}
            className={`inline-flex min-h-[48px] shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium ${aba === id ? 'border-[#00E5FF] text-zinc-50' : 'border-transparent text-zinc-400 hover:text-zinc-100'}`}>
            {nome}{n > 0 && <span className="rounded-full bg-[#F59E0B] px-1.5 text-xs font-bold tabular-nums text-zinc-950">{n}</span>}
          </button>
        ))}
      </nav>
      {!props ? !erro && <div className="grid gap-3" aria-busy="true">{[1, 2, 3].map(i => <div key={i} className="h-20 animate-pulse rounded-xl bg-zinc-900" />)}</div>
        : aba === 'pedidos' ? <AbaPedidos {...props} />
        : aba === 'clientes' ? <AbaClientes {...props} />
        : aba === 'tabelas' ? <AbaTabelas {...props} />
        : aba === 'filamentos' ? <AbaFilamentos {...props} />
        : <AbaConfigurar {...props} />}
    </div>
  )
}
