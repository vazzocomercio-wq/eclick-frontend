'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ExternalLink, MessageCircle, Minus, Play, Plus, Search, Trash2 } from 'lucide-react'
import { calcular, precoUnitario, type Condicao } from '@/lib/b2b/precos'
import { b2b, ErroApi, lerVideo, linkWhatsApp, pct, quilos, reais, rolos, type Catalogo, type Filamento, type Pedido } from '@/lib/b2b/portal'
import type { Carrinho } from './PortalRevenda'
import { Aviso, Botao, CAMPO, Foto, Janela } from './ui'

interface Props {
  catalogo: Catalogo; token: string; carrinho: Carrinho; zap: string | null
  aoMudar: (c: Carrinho) => void; aoRecarregar: () => Promise<void>; aoSair: (motivo?: string) => void; aoVerPedidos: () => void
}
const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function FazerPedido({ catalogo, token, carrinho, zap, aoMudar, aoRecarregar, aoSair, aoVerPedidos }: Props) {
  const { products } = catalogo
  const caixa = catalogo.settings?.box_units ?? null
  const [busca, setBusca] = useState('')
  const [linha, setLinha] = useState('')
  const [soEstoque, setSoEstoque] = useState(false)
  const [detalhe, setDetalhe] = useState<Filamento | null>(null)
  const [sacola, setSacola] = useState(false)
  const [feito, setFeito] = useState<Pedido | null>(null)

  const condicao: Condicao = useMemo(() => ({
    discount_pct: catalogo.table?.discount_pct ?? 0, extra_discount_pct: catalogo.table?.extra_discount_pct ?? 0, tiers: catalogo.table?.tiers ?? [],
  }), [catalogo.table])
  const itens = useMemo(() => products.filter(p => carrinho[p.id] > 0).map(p => ({ p, qty: carrinho[p.id] })), [products, carrinho])
  const conta = useMemo(() => calcular(itens.map(({ p, qty }) => ({ qty, kg: p.kg, base: p.base, special: p.special })), condicao), [itens, condicao])

  const linhas = useMemo(() => [...new Set(products.map(p => p.line))], [products])
  const grupos = useMemo(() => {
    const termos = semAcento(busca).split(/\s+/).filter(Boolean)
    const achados = products.filter(p => (!linha || p.line === linha) && (!soEstoque || p.available > 0)
      && termos.every(t => semAcento(`${p.name} ${p.color} ${p.line} ${p.sku ?? ''}`).includes(t)))
    return linhas.map(l => ({ linha: l, itens: achados.filter(p => p.line === l) })).filter(g => g.itens.length)
  }, [products, linhas, busca, linha, soEstoque])

  const mudar = (id: string, qty: number) => {
    const c = { ...carrinho }
    if (qty > 0) c[id] = Math.min(qty, 100_000); else delete c[id]
    aoMudar(c)
  }
  const resumo = (
    <Resumo {...{ catalogo, token, itens, conta, condicao, mudar, aoRecarregar, aoSair }}
      aoLimpar={() => aoMudar({})} aoFechar={p => { setSacola(false); aoMudar({}); setFeito(p); void aoRecarregar() }} />
  )

  return (
    <main className="mx-auto max-w-7xl px-4 pb-32 pt-5 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6 lg:pb-10">
      <h1 className="sr-only">Fazer pedido</h1>
      <section aria-label="Filamentos">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <label className="relative min-w-[220px] flex-1">
            <span className="sr-only">Buscar filamento</span>
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input value={busca} onChange={e => setBusca(e.target.value)} type="search" placeholder="Buscar cor ou código" className={`${CAMPO} pl-9`} />
          </label>
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-zinc-300">
            <input type="checkbox" checked={soEstoque} onChange={e => setSoEstoque(e.target.checked)} className="h-5 w-5 accent-[#00E5FF]" />Só com estoque
          </label>
        </div>
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="group" aria-label="Tipo de filamento">
          {['', ...linhas].map(l => (
            <button key={l} type="button" aria-pressed={linha === l} onClick={() => setLinha(l)}
              className={`min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-medium ${linha === l ? 'border-[#00E5FF] bg-[#00E5FF]/10 text-zinc-50' : 'border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-100'}`}>{l || 'Todos'}</button>
          ))}
        </div>

        {products.length === 0 && <p className="mt-10 text-sm text-zinc-400">O catálogo está sendo preparado. Fale com a equipe pelo WhatsApp.</p>}
        {products.length > 0 && grupos.length === 0 && (
          <div className="mt-10 grid justify-items-start gap-3">
            <p className="text-sm text-zinc-400">Nenhum filamento com esse filtro.</p>
            <Botao tom="borda" onClick={() => { setBusca(''); setLinha(''); setSoEstoque(false) }}>Limpar filtros</Botao>
          </div>
        )}
        {grupos.map(g => (
          <div key={g.linha} className="mt-6">
            <h2 className="mb-3 text-base font-semibold text-zinc-200">{g.linha}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {g.itens.map(p => <Cartao key={p.id} p={p} qty={carrinho[p.id] ?? 0} pctAtual={conta.pct} caixa={caixa} aoMudar={mudar} aoAbrir={() => setDetalhe(p)} />)}
            </ul>
          </div>
        ))}
      </section>

      <aside className="hidden lg:block" aria-label="Seu pedido">
        <div className="sticky top-[76px] max-h-[calc(100dvh-92px)] overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900 p-4">{resumo}</div>
      </aside>

      {itens.length > 0 && !sacola && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-700 bg-zinc-900 p-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden">
          <div className="flex items-center gap-3">
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold tabular-nums">{conta.hasUnpriced && !conta.subtotal ? 'A combinar' : reais(conta.subtotal)}</span>
              <span className="block truncate text-xs text-zinc-400">{rolos(conta.units)} · {quilos(conta.kg)}{conta.pct > 0 ? ` · ${pct(conta.pct)} de desconto` : ''}</span>
            </span>
            <Botao onClick={() => setSacola(true)}>Ver pedido</Botao>
          </div>
        </div>
      )}
      {sacola && <Janela titulo="Seu pedido" aoFechar={() => setSacola(false)}>{resumo}</Janela>}
      {detalhe && <Detalhe p={detalhe} pctAtual={conta.pct} qty={carrinho[detalhe.id] ?? 0} caixa={caixa} aoMudar={mudar} aoFechar={() => setDetalhe(null)} />}
      {feito && <Pronto pedido={feito} zap={zap} empresa={catalogo.customer.company_name} aoFechar={() => setFeito(null)} aoVer={() => { setFeito(null); aoVerPedidos() }} />}
    </main>
  )
}

function Preco({ p, pctAtual, grande }: { p: Filamento; pctAtual: number; grande?: boolean }) {
  const v = precoUnitario(p, pctAtual)
  if (v == null) return <span className="text-sm font-medium text-zinc-300">Preço sob consulta</span>
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
      <span className={`font-bold text-zinc-50 ${grande ? 'text-2xl' : 'text-lg'}`}>{reais(v)}</span>
      {p.base != null && v < p.base && <s className="text-xs text-zinc-500">{reais(p.base)}</s>}
    </span>
  )
}

function Estoque({ p, qty }: { p: Filamento; qty: number }) {
  const falta = qty > p.available
  const cor = p.available === 0 || falta ? '#F59E0B' : '#4ADE50'
  return <span className="inline-flex items-center gap-1.5 text-xs text-zinc-300"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: cor }} />
    {p.available === 0 ? 'Sem estoque, peça ao atendente' : falta ? `Só ${rolos(p.available)} em estoque` : `${rolos(p.available)} em estoque`}
  </span>
}

function Quantidade({ p, qty, caixa, aoMudar }: { p: Filamento; qty: number; caixa: number | null; aoMudar: (id: string, n: number) => void }) {
  const b = 'grid h-11 w-11 shrink-0 place-items-center text-zinc-300 hover:bg-zinc-800 disabled:opacity-35'
  return (
    <div className="flex items-center gap-2">
      <div className="flex min-w-0 flex-1 overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950">
        <button type="button" className={b} disabled={!qty} aria-label={`Tirar um ${p.color}`} onClick={() => aoMudar(p.id, qty - 1)}><Minus size={16} /></button>
        <input inputMode="numeric" value={qty || ''} placeholder="0" aria-label={`Quantidade de ${p.name}`} onFocus={e => e.target.select()}
          onChange={e => aoMudar(p.id, Number(e.target.value.replace(/\D/g, '').slice(0, 6)))}
          className="w-full min-w-0 bg-transparent text-center text-base font-semibold tabular-nums text-zinc-50 placeholder:text-zinc-500 focus:outline-none focus-visible:bg-zinc-800" />
        <button type="button" className={b} aria-label={`Pôr mais um ${p.color}`} onClick={() => aoMudar(p.id, qty + 1)}><Plus size={16} /></button>
      </div>
      {caixa && <button type="button" onClick={() => aoMudar(p.id, qty + caixa)} aria-label={`Mais uma caixa de ${p.color}, ${rolos(caixa)}`}
        className="min-h-[46px] shrink-0 rounded-lg border border-zinc-700 px-2.5 text-xs font-semibold text-zinc-200 hover:border-[#00E5FF]">+1 caixa<span className="block font-normal text-zinc-400">{rolos(caixa)}</span></button>}
    </div>
  )
}

function Cartao({ p, qty, pctAtual, caixa, aoMudar, aoAbrir }: { p: Filamento; qty: number; pctAtual: number; caixa: number | null; aoMudar: (id: string, n: number) => void; aoAbrir: () => void }) {
  return (
    <li className={`flex flex-col gap-3 rounded-xl border bg-zinc-900 p-3 transition-colors ${qty ? 'border-[#00E5FF]/70' : 'border-zinc-800'}`}>
      <button type="button" onClick={aoAbrir} aria-label={`Ver ${p.name}`} className="flex items-center gap-3 text-left">
        <span className="relative shrink-0">
          <Foto image={p.image} hex={p.hex} nome={p.color} className="h-20 w-20 rounded-lg" />
          {p.video_url && <span className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full bg-[#00E5FF] text-zinc-950"><Play size={13} fill="currentColor" /></span>}
        </span>
        <span className="grid min-w-0 gap-1">
          <span className="font-semibold leading-tight text-zinc-50">{p.color}</span>
          <Preco p={p} pctAtual={pctAtual} />
          <Estoque p={p} qty={qty} />
        </span>
      </button>
      <div className="mt-auto"><Quantidade p={p} qty={qty} caixa={caixa} aoMudar={aoMudar} /></div>
    </li>
  )
}

function Detalhe({ p, pctAtual, qty, caixa, aoMudar, aoFechar }: { p: Filamento; pctAtual: number; qty: number; caixa: number | null; aoMudar: (id: string, n: number) => void; aoFechar: () => void }) {
  const video = lerVideo(p.video_url)
  const [ver, setVer] = useState(false)
  return (
    <Janela titulo={`${p.line} ${p.color}`} aoFechar={aoFechar} larga>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid place-items-center overflow-hidden rounded-xl bg-zinc-950">
          {ver && video?.tipo === 'youtube' ? <iframe src={video.src} title={`Vídeo: ${p.color} imprimindo o Click-AI`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="aspect-[9/16] max-h-[60dvh] w-full" />
            : ver && video?.tipo === 'arquivo' ? <video src={video.src} controls autoPlay playsInline className="max-h-[60dvh] w-full" />
            : <Foto image={p.image} hex={p.hex} nome={p.color} className="max-h-[320px] w-full p-6" />}
        </div>
        <div className="grid content-start gap-4">
          <Preco p={p} pctAtual={pctAtual} grande />
          <Estoque p={p} qty={qty} />
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-zinc-400">Material</dt><dd>{p.material}</dd>
            {p.finish && <><dt className="text-zinc-400">Acabamento</dt><dd>{p.finish}</dd></>}
            <dt className="text-zinc-400">Peso</dt><dd>{quilos(p.kg)}</dd>
            {p.sku && <><dt className="text-zinc-400">Código</dt><dd className="font-mono text-xs leading-5">{p.sku}</dd></>}
          </dl>
          {video && (video.tipo === 'link'
            ? <a href={video.src} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#00E5FF]"><ExternalLink size={16} />Ver o Click-AI sendo impresso</a>
            : <Botao tom="borda" onClick={() => setVer(v => !v)}><Play size={16} />{ver ? 'Fechar o vídeo' : 'Ver o Click-AI sendo impresso'}</Botao>)}
          <Quantidade p={p} qty={qty} caixa={caixa} aoMudar={aoMudar} />
        </div>
      </div>
    </Janela>
  )
}

function Barra({ feito, meta, children }: { feito: number; meta: number; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5 text-sm text-zinc-300">
      <span>{children}</span>
      <span className="h-1.5 overflow-hidden rounded-full bg-zinc-700"><span className="block h-full rounded-full bg-[#00E5FF] transition-[width]" style={{ width: `${Math.min(100, (feito / meta) * 100)}%` }} /></span>
    </div>
  )
}

function Resumo({ catalogo, token, itens, conta, condicao, mudar, aoLimpar, aoRecarregar, aoSair, aoFechar }: {
  catalogo: Catalogo; token: string; itens: Array<{ p: Filamento; qty: number }>; conta: ReturnType<typeof calcular>; condicao: Condicao
  mudar: (id: string, n: number) => void; aoLimpar: () => void; aoRecarregar: () => Promise<void>; aoSair: (m?: string) => void; aoFechar: (p: Pedido) => void
}) {
  const t = catalogo.table
  const [entrega, setEntrega] = useState('')
  const [obs, setObs] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState<'fechar' | 'atendente' | null>(null)

  // Mesma tentativa = mesma chave: se a internet cair no meio, tocar de novo não cria outro pedido.
  const chave = useRef('')
  useEffect(() => { chave.current = '' }, [itens, entrega, obs])

  if (!itens.length) return (
    <div className="grid gap-2 py-2">
      <h2 className="text-lg font-semibold">Seu pedido</h2>
      <p className="text-sm leading-relaxed text-zinc-400">Escolha as quantidades ao lado. O total e o desconto aparecem aqui na hora.</p>
      {t?.min_order_kg && <p className="text-sm text-zinc-400">Pedido mínimo: {quilos(t.min_order_kg)}.</p>}
      {t?.min_order_value && <p className="text-sm text-zinc-400">Pedido mínimo: {reais(t.min_order_value)}.</p>}
      {t?.policy_text && <Politica texto={t.policy_text} />}
    </div>
  )

  const cheio = itens.reduce((s, { p, qty }) => s + (p.special ?? p.base ?? 0) * qty, 0)
  const desconto = cheio - conta.subtotal
  const proxima = condicao.tiers.filter(f => f.min_kg > conta.kg).sort((a, b) => a.min_kg - b.min_kg)[0]
  const acima = itens.filter(({ p, qty }) => qty > p.available)
  const faltaKg = t?.min_order_kg && conta.kg < t.min_order_kg ? t.min_order_kg : null
  const faltaValor = t?.min_order_value && conta.subtotal < t.min_order_value ? t.min_order_value : null
  const barreira = conta.hasUnpriced ? 'Há filamento com preço sob consulta. Envie ao atendente para receber o valor.'
    : acima.length ? `Estoque menor que o pedido: ${acima.map(a => a.p.color).join(', ')}. Diminua ou envie ao atendente.` : null

  async function enviar(mode: 'fechar' | 'atendente') {
    if (enviando) return
    setErro(null); setEnviando(mode)
    chave.current ||= crypto.randomUUID()
    try {
      aoFechar(await b2b<Pedido>('/me/orders', { token, body: {
        mode, client_key: chave.current, items: itens.map(({ p, qty }) => ({ product_id: p.id, qty })),
        delivery: entrega, note: obs, expected_subtotal: conta.subtotal,
      } }))
    } catch (e) {
      if (e instanceof ErroApi && e.status === 401) { aoSair(e.message); return }
      setErro((e as Error).message)
      if (e instanceof ErroApi && e.status === 409) void aoRecarregar()   // preço ou estoque mudou: mostra o atual
      setEnviando(null)
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{rolos(conta.units)} · {quilos(conta.kg)}</h2>
        <button type="button" onClick={aoLimpar} className="min-h-[44px] text-sm text-zinc-400 hover:text-zinc-100">Limpar</button>
      </div>
      <ul className="grid gap-1">
        {itens.map(({ p, qty }, i) => (
          <li key={p.id} className="flex items-center gap-2.5 text-sm">
            <Foto image={p.image} hex={p.hex} nome={p.color} className="h-9 w-9 shrink-0 rounded" />
            <span className="min-w-0 flex-1 leading-tight">{p.color}<span className="block text-xs text-zinc-400">{p.line} · {qty} × {conta.unit[i] == null ? 'a combinar' : reais(conta.unit[i]!)}</span></span>
            <span className="tabular-nums">{conta.unit[i] == null ? '—' : reais(conta.unit[i]! * qty)}</span>
            <button type="button" aria-label={`Tirar ${p.color} do pedido`} onClick={() => mudar(p.id, 0)} className="grid h-11 w-9 place-items-center text-zinc-500 hover:text-[#EF4444]"><Trash2 size={15} /></button>
          </li>
        ))}
      </ul>

      {proxima && <Barra feito={conta.kg} meta={proxima.min_kg}>Faltam <strong className="text-zinc-50">{quilos(proxima.min_kg - conta.kg)}</strong> para {pct(proxima.discount_pct)} de desconto por volume</Barra>}
      {faltaKg && <Barra feito={conta.kg} meta={faltaKg}>Pedido mínimo de {quilos(faltaKg)}</Barra>}
      {faltaValor && <Barra feito={conta.subtotal} meta={faltaValor}>Pedido mínimo de {reais(faltaValor)}</Barra>}

      <dl className="grid grid-cols-[1fr_auto] gap-y-1 border-t border-zinc-800 pt-3 text-sm tabular-nums">
        {desconto > 0.004 && <><dt className="text-zinc-400">Preço cheio</dt><dd>{reais(cheio)}</dd><dt className="text-[#4ADE50]">Seu desconto{conta.pct > 0 && itens.every(i => i.p.special == null) ? ` (${pct(conta.pct)})` : ''}</dt><dd className="text-[#4ADE50]">-{reais(desconto)}</dd></>}
        <dt className="self-end pt-1 text-base font-semibold">Total{conta.hasUnpriced ? ' parcial' : ''}</dt><dd className="pt-1 text-2xl font-bold">{reais(conta.subtotal)}</dd>
      </dl>
      <p className="text-xs leading-relaxed text-zinc-400">{catalogo.settings?.shipping_text || 'Frete combinado com a equipe antes do envio.'} {catalogo.settings?.payment_text || 'Pagamento combinado com a equipe.'}</p>

      <label className="grid gap-1.5 text-sm font-medium text-zinc-300">Endereço de entrega ou retirada
        <textarea value={entrega} onChange={e => setEntrega(e.target.value)} rows={2} maxLength={500} className={`${CAMPO} py-2 font-normal`} />
      </label>
      <label className="grid gap-1.5 text-sm font-medium text-zinc-300">Observação
        <textarea value={obs} onChange={e => setObs(e.target.value)} rows={2} maxLength={1000} className={`${CAMPO} py-2 font-normal`} />
      </label>

      {(erro || barreira) && <Aviso tom={erro ? 'erro' : 'info'}>{erro ?? barreira}</Aviso>}
      <div className="grid gap-2">
        <Botao onClick={() => void enviar('fechar')} ocupado={enviando === 'fechar'} disabled={!!enviando || !!barreira || !!faltaKg || !!faltaValor}>Fechar pedido</Botao>
        <Botao tom="borda" onClick={() => void enviar('atendente')} ocupado={enviando === 'atendente'} disabled={!!enviando}><MessageCircle size={16} />Enviar para o atendente</Botao>
      </div>
      {t?.policy_text && <Politica texto={t.policy_text} />}
    </div>
  )
}

function Politica({ texto }: { texto: string }) {
  return <details className="text-sm text-zinc-400"><summary className="flex min-h-[44px] cursor-pointer items-center hover:text-zinc-100">Condições comerciais</summary><p className="whitespace-pre-line pb-2 leading-relaxed">{texto}</p></details>
}

function Pronto({ pedido, zap, empresa, aoFechar, aoVer }: { pedido: Pedido; zap: string | null; empresa: string; aoFechar: () => void; aoVer: () => void }) {
  const atendente = pedido.status === 'atendente'
  const texto = [`Oi! ${atendente ? 'Montei o pedido' : 'Fechei o pedido'} ${pedido.number} (${empresa}).`,
    ...pedido.items.slice(0, 30).map(i => `${i.qty}x ${i.name}`), ...(pedido.items.length > 30 ? ['(lista completa no sistema)'] : []),
    `Total: ${pedido.has_unpriced ? 'a combinar' : reais(pedido.total)}`].join('\n')
  return (
    <Janela titulo={atendente ? 'Pedido enviado ao atendente' : 'Pedido fechado'} aoFechar={aoFechar}>
      <div className="grid gap-4">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-[#4ADE50]/15 text-[#4ADE50]"><Check size={22} /></span>
          <p><strong className="block text-xl">Pedido {pedido.number}</strong><span className="text-sm text-zinc-400">{rolos(pedido.units)} · {quilos(pedido.kg)} · {pedido.has_unpriced ? 'valor a combinar' : reais(pedido.total)}</span></p>
        </div>
        <p className="text-sm leading-relaxed text-zinc-300">{atendente
          ? 'A equipe já recebeu a sua lista. Se quiser adiantar, chame no WhatsApp: a mensagem vai pronta.'
          : 'Separamos o estoque para você. A equipe entra em contato para combinar pagamento e entrega.'}</p>
        <div className="grid gap-2">
          {zap && <a href={linkWhatsApp(zap, texto)} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold ${atendente ? 'bg-[#00E5FF] text-zinc-950' : 'border border-zinc-600'}`}><MessageCircle size={16} />Abrir no WhatsApp</a>}
          <Botao tom={atendente ? 'borda' : 'cheio'} onClick={aoVer}>Acompanhar em Meus pedidos</Botao>
        </div>
      </div>
    </Janela>
  )
}
