'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Clock, ClipboardList, LogOut, RefreshCw, ShoppingCart } from 'lucide-react'
import { b2b, ErroApi, guardado, linkWhatsApp, type Catalogo, type Pedido, type Sessao, type Vitrine } from '@/lib/b2b/portal'
import { Entrada } from './Entrada'
import { FazerPedido } from './FazerPedido'
import { MeusPedidos } from './MeusPedidos'
import { Aviso, Botao } from './ui'

export type Carrinho = Record<string, number>

export function PortalRevenda({ slug }: { slug: string }) {
  const chave = `eclick.revenda.${slug}`
  const [vitrine, setVitrine] = useState<Vitrine | null>(null)
  const [token, setToken] = useState<string | null | undefined>(undefined)   // undefined = ainda lendo
  const [convite, setConvite] = useState<string | null>(null)
  const [catalogo, setCatalogo] = useState<Catalogo | null>(null)
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null)
  const [aba, setAba] = useState<'pedir' | 'pedidos'>('pedir')
  const [carrinho, setCarrinho] = useState<Carrinho>({})
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const abrir = useCallback(() => {
    setErro(null)
    b2b<Vitrine>(`/store/${encodeURIComponent(slug)}`).then(setVitrine).catch(e => setErro((e as Error).message))
  }, [slug])
  useEffect(() => {
    abrir()
    const c = /[#&]convite=([\w-]+)/.exec(window.location.hash)?.[1] ?? null
    if (c) window.history.replaceState(null, '', window.location.pathname)   // não deixa o link no histórico
    setConvite(c)
    setToken(c ? null : guardado.ler<string>(chave))
  }, [abrir, chave])

  const sair = useCallback((motivo?: string) => {
    guardado.gravar(chave, null)
    setToken(null); setCatalogo(null); setPedidos(null); setCarrinho({}); setAba('pedir'); setAviso(motivo ?? null)
  }, [chave])

  const carregar = useCallback(async () => {
    if (!token) return
    setErro(null)
    try {
      const [c, p] = await Promise.all([b2b<Catalogo>('/me/catalog', { token }), b2b<Pedido[]>('/me/orders', { token })])
      setCatalogo(c); setPedidos(p)
    } catch (e) {
      if (e instanceof ErroApi && e.status === 401) sair(e.message)
      else setErro((e as Error).message)
    }
  }, [token, sair])
  useEffect(() => { void carregar() }, [carregar])

  // carrinho guardado por cliente: fechou a aba, continua de onde parou
  const idCliente = catalogo?.customer.id
  const chaveCarrinho = idCliente ? `${chave}.carrinho.${idCliente}` : null
  useEffect(() => { if (chaveCarrinho) setCarrinho(guardado.ler<Carrinho>(chaveCarrinho) ?? {}) }, [chaveCarrinho])
  const mudarCarrinho = useCallback((c: Carrinho) => { setCarrinho(c); if (chaveCarrinho) guardado.gravar(chaveCarrinho, c) }, [chaveCarrinho])

  const entrar = (s: Sessao) => { guardado.gravar(chave, s.token); setConvite(null); setAviso(null); setToken(s.token) }

  const repetir = useCallback((p: Pedido) => {
    const existe = new Set(catalogo?.products.map(x => x.id))
    const itens = p.items.filter(i => existe.has(i.product_id))
    mudarCarrinho(Object.fromEntries(itens.map(i => [i.product_id, i.qty])))
    setAviso(itens.length < p.items.length ? 'Um dos filamentos desse pedido não está mais no catálogo.' : null)
    setAba('pedir'); window.scrollTo({ top: 0 })
  }, [catalogo, mudarCarrinho])

  const abas = useMemo(() => [
    { id: 'pedir' as const, nome: 'Fazer pedido', icone: <ShoppingCart size={16} /> },
    { id: 'pedidos' as const, nome: 'Meus pedidos', icone: <ClipboardList size={16} /> },
  ], [])

  const zap = vitrine?.whatsapp_number
  const cliente = catalogo?.customer

  return (
    <div className="min-h-dvh bg-[#09090b] text-zinc-100" style={{ colorScheme: 'dark' }}>
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-[#09090b]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 px-4">
          <div className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- logo vem do cadastro da loja */}
            {vitrine?.logo_url ? <img src={vitrine.logo_url} alt={vitrine.store_name} className="h-8 w-auto max-w-[150px] object-contain" />
              : <span className="text-lg font-bold tracking-tight">{vitrine?.store_name ?? ' '}</span>}
            {cliente && <span className="hidden truncate border-l border-zinc-700 pl-3 text-sm text-zinc-400 sm:block">{cliente.company_name}</span>}
          </div>
          {cliente?.status === 'active' && (
            <nav className="order-last -mx-1 flex w-full sm:order-none sm:mx-0 sm:w-auto">
              {abas.map(a => (
                <button key={a.id} type="button" aria-current={aba === a.id ? 'page' : undefined} onClick={() => { setAba(a.id); setAviso(null) }}
                  className={`inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 whitespace-nowrap border-b-2 px-3 text-sm font-medium sm:min-h-[56px] ${aba === a.id ? 'border-[#00E5FF] text-zinc-50' : 'border-transparent text-zinc-400 hover:text-zinc-100'}`}>
                  {a.icone}{a.nome}
                </button>
              ))}
            </nav>
          )}
          {token && <button type="button" onClick={() => sair()} className="inline-flex min-h-[44px] items-center gap-2 text-sm text-zinc-400 hover:text-zinc-100"><LogOut size={16} />Sair</button>}
        </div>
      </header>

      {erro && !catalogo ? (
        <div className="mx-auto grid max-w-md gap-4 px-4 py-16">
          <Aviso>{erro}</Aviso>
          <Botao tom="borda" onClick={() => { if (!vitrine) abrir(); void carregar() }}><RefreshCw size={16} />Tentar de novo</Botao>
        </div>
      ) : !vitrine || token === undefined || (token && !catalogo) ? <Esqueleto />
      : !token ? <Entrada slug={slug} vitrine={vitrine} convite={convite} aviso={aviso} aoEntrar={entrar} />
      : cliente?.status !== 'active' ? (
        <main className="mx-auto grid max-w-md justify-items-start gap-4 px-4 py-16">
          <Clock size={28} className="text-[#F59E0B]" />
          <h1 className="text-2xl font-bold">Cadastro em análise</h1>
          <p className="text-sm leading-relaxed text-zinc-400">Recebemos os dados da {cliente?.company_name}. Assim que a equipe liberar, você vê aqui o estoque e os seus preços.</p>
          <div className="flex flex-wrap gap-3">
            <Botao onClick={() => void carregar()}><RefreshCw size={16} />Já liberou?</Botao>
            {zap && <a className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#00E5FF]" target="_blank" rel="noopener noreferrer"
              href={linkWhatsApp(zap, `Oi! Pedi acesso à página de pedidos. Empresa: ${cliente?.company_name}.`)}>Falar no WhatsApp</a>}
          </div>
        </main>
      ) : (
        <>
          {(aviso || erro) && <div className="mx-auto max-w-7xl px-4 pt-4"><Aviso tom={erro ? 'erro' : 'info'}>{erro ?? aviso}</Aviso></div>}
          {aba === 'pedir'
            ? <FazerPedido catalogo={catalogo!} token={token} carrinho={carrinho} aoMudar={mudarCarrinho} zap={zap ?? null}
                aoRecarregar={carregar} aoSair={sair} aoVerPedidos={() => setAba('pedidos')} />
            : <MeusPedidos pedidos={pedidos ?? []} zap={zap ?? null} aoRepetir={repetir} aoPedir={() => setAba('pedir')} />}
        </>
      )}
    </div>
  )
}

function Esqueleto() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6" aria-busy="true" aria-label="Carregando">
      <div className="h-11 max-w-md animate-pulse rounded-lg bg-zinc-900" />
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-40 animate-pulse rounded-xl bg-zinc-900" />)}</div>
    </div>
  )
}
