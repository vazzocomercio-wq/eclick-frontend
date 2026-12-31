'use client'

import { useState, type FormEvent } from 'react'
import { linkWhatsApp, quilos, reais, rolos, STATUS, type StatusPedido } from '@/lib/b2b/portal'
import { mostrar, mostrarReais, numero, painelApi, type PedidoPainel } from './painel'
import type { PropsAba } from './PainelRevenda'
import { Aviso, Botao, Campo, CAMPO, Janela, Pilula } from './ui'

/** Situações que a equipe pode escolher a partir da atual (o servidor confere de novo). */
function proximas(s: StatusPedido): StatusPedido[] {
  if (s === 'cancelado' || s === 'entregue') return [s]
  if (s === 'enviado') return ['enviado', 'entregue', 'cancelado']
  return ['atendente', 'novo', 'confirmado', 'pago', 'enviado', 'entregue', 'cancelado']
}

export function AbaPedidos({ painel, recarregar }: PropsAba) {
  const [filtro, setFiltro] = useState<StatusPedido | ''>('')
  const [aberto, setAberto] = useState<PedidoPainel | null>(null)
  const nome = new Map(painel.customers.map(c => [c.id, c.company_name]))
  const lista = painel.orders.filter(o => !filtro || o.status === filtro)
  if (!painel.orders.length) return <p className="py-8 text-sm text-zinc-400">Nenhum pedido ainda. Eles aparecem aqui assim que um cliente fechar ou enviar ao atendente.</p>
  return (
    <div className="space-y-4">
      <select aria-label="Situação" value={filtro} onChange={e => setFiltro(e.target.value as StatusPedido | '')} className={`${CAMPO} max-w-[220px]`}>
        <option value="">Todas as situações</option>
        {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
      </select>
      <ul className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-900">
        {lista.map(o => (
          <li key={o.id}>
            <button type="button" onClick={() => setAberto(o)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 p-4 text-left hover:bg-zinc-800/50">
              <span className="min-w-[180px] flex-1"><span className="block font-semibold">{o.number} · {nome.get(o.customer_id)}</span>
                <span className="text-sm text-zinc-400">{new Date(o.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · {rolos(o.units)} · {quilos(o.kg)}</span></span>
              <Pilula status={o.status} />
              <span className="w-28 text-right font-semibold tabular-nums">{o.has_unpriced && !o.adjustment ? 'A combinar' : reais(o.total)}</span>
            </button>
          </li>
        ))}
        {!lista.length && <li className="p-4 text-sm text-zinc-400">Nenhum pedido nesta situação.</li>}
      </ul>
      {aberto && <Editar pedido={aberto} painel={painel} aoFechar={() => setAberto(null)} recarregar={recarregar} />}
    </div>
  )
}

function Editar({ pedido: o, painel, aoFechar, recarregar }: PropsAba & { pedido: PedidoPainel; aoFechar: () => void }) {
  const cliente = painel.customers.find(c => c.id === o.customer_id)
  const [status, setStatus] = useState<StatusPedido>(o.status)
  const [aj, setAj] = useState(mostrarReais(o.adjustment || null))
  const [frete, setFrete] = useState(mostrarReais(o.shipping || null))
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [estoque, setEstoque] = useState<string | null>(null)
  const total = o.subtotal + (numero(aj) || 0) + (numero(frete) || 0)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const adjustment = numero(aj) ?? 0, shipping = numero(frete) ?? 0
    if (Number.isNaN(adjustment) || Number.isNaN(shipping)) { setErro('Confira os valores: use só números, como 150,00.'); return }
    setErro(null); setOcupado(true)
    try {
      const r = await painelApi<{ stock_warning: string | null }>(`/orders/${o.id}`, 'PATCH', { status, adjustment, shipping, team_note: f.get('team_note'), tracking_code: f.get('tracking_code') })
      await recarregar()
      if (r.stock_warning) { setEstoque(r.stock_warning); setOcupado(false) } else aoFechar()
    } catch (x) { setErro((x as Error).message); setOcupado(false) }
  }

  return (
    <Janela titulo={`Pedido ${o.number}`} aoFechar={aoFechar} larga>
      {estoque ? <div className="grid gap-4"><Aviso tom="info">Pedido salvo. {estoque}</Aviso><Botao onClick={aoFechar}>Entendi</Botao></div> : (
        <form onSubmit={salvar} className="grid gap-5">
          <div className="text-sm">
            <p className="font-semibold">{cliente?.company_name} · {cliente?.contact_name}</p>
            {cliente && <a className="inline-flex min-h-[44px] items-center font-semibold text-[#00E5FF]" target="_blank" rel="noopener noreferrer" href={linkWhatsApp(cliente.phone.length <= 11 ? `55${cliente.phone}` : cliente.phone, `Oi, ${cliente.contact_name.split(' ')[0]}! Sobre o seu pedido ${o.number}:`)}>Chamar no WhatsApp</a>}
            {o.delivery && <p className="text-zinc-300"><span className="text-zinc-400">Entrega: </span>{o.delivery}</p>}
            {o.customer_note && <p className="text-zinc-300"><span className="text-zinc-400">Observação: </span>{o.customer_note}</p>}
          </div>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-zinc-800 border-y border-zinc-800">
              {o.items.map(i => <tr key={i.product_id}><td className="py-2 pr-2">{i.name}<span className="block font-mono text-xs text-zinc-400">{i.sku}</span></td>
                <td className="whitespace-nowrap py-2 text-right tabular-nums">{i.qty} × {i.unit_price == null ? 'sem preço' : reais(i.unit_price)}</td></tr>)}
            </tbody>
          </table>
          <p className="text-sm text-zinc-400">Tabela {o.price_table}{o.discount_pct > 0 ? `, ${mostrar(o.discount_pct)}% de desconto` : ''}. Filamentos: {reais(o.subtotal)}.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="text-sm font-medium text-zinc-300">Situação
              <select value={status} onChange={e => setStatus(e.target.value as StatusPedido)} className={`${CAMPO} mt-1.5`}>{proximas(o.status).map(s => <option key={s} value={s}>{STATUS[s].nome}</option>)}</select>
            </label>
            <Campo rotulo="Desconto ou acréscimo (R$)" value={aj} onChange={e => setAj(e.target.value)} inputMode="text" placeholder="-50,00" dica="Com menos, é desconto." />
            <Campo rotulo="Frete (R$)" value={frete} onChange={e => setFrete(e.target.value)} inputMode="decimal" placeholder="0,00" />
          </div>
          <Campo rotulo="Código de rastreio" name="tracking_code" defaultValue={o.tracking_code ?? ''} maxLength={60} />
          <label className="text-sm font-medium text-zinc-300">Recado para o cliente
            <textarea name="team_note" defaultValue={o.team_note ?? ''} rows={2} maxLength={1000} className={`${CAMPO} mt-1.5 py-2 font-normal`} />
          </label>
          {status !== o.status && ['enviado', 'entregue'].includes(status) && o.status !== 'enviado' && <Aviso tom="info">Ao salvar, o estoque destes filamentos é baixado.</Aviso>}
          {status === 'cancelado' && o.status === 'enviado' && <Aviso tom="info">Ao salvar, o estoque destes filamentos volta.</Aviso>}
          {erro && <Aviso>{erro}</Aviso>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xl font-bold tabular-nums">{Number.isNaN(total) ? '' : reais(total)}</span>
            <Botao type="submit" ocupado={ocupado}>Salvar pedido</Botao>
          </div>
        </form>
      )}
    </Janela>
  )
}
