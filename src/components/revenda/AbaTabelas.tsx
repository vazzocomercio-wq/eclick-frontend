'use client'

import { useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { quilos, reais } from '@/lib/b2b/portal'
import { mostrar, mostrarReais, numero, painelApi, type TabelaPreco } from './painel'
import type { PropsAba } from './PainelRevenda'
import { Aviso, Botao, Campo, CAMPO, Janela } from './ui'

export function AbaTabelas({ painel, recarregar }: PropsAba) {
  const [aberta, setAberta] = useState<TabelaPreco | 'nova' | null>(null)
  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">Todo cliente novo entra na tabela padrão. Crie outra tabela para condições especiais e escolha o cliente na aba Clientes.</p>
      <Botao onClick={() => setAberta('nova')}><Plus size={16} />{painel.tables.length ? 'Nova tabela' : 'Criar a tabela padrão'}</Botao>
      <ul className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-900 empty:hidden">
        {painel.tables.map(t => {
          const usam = painel.customers.filter(c => c.price_table_id === t.id || (t.is_default && !c.price_table_id)).length
          const especiais = Object.keys(t.special_prices).length
          return (
            <li key={t.id}><button type="button" onClick={() => setAberta(t)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 p-4 text-left hover:bg-zinc-800/50">
              <span className="min-w-[200px] flex-1"><span className="block font-semibold">{t.name}{t.is_default && <span className="ml-2 rounded-full bg-[#00E5FF]/15 px-2 py-0.5 text-xs text-[#00E5FF]">Padrão</span>}</span>
                <span className="text-sm text-zinc-400">{[t.discount_pct ? `${mostrar(t.discount_pct)}% de desconto` : 'Sem desconto', ...t.tiers.map(f => `${mostrar(f.discount_pct)}% a partir de ${quilos(f.min_kg)}`),
                  t.min_order_kg && `mínimo ${quilos(t.min_order_kg)}`, t.min_order_value && `mínimo ${reais(t.min_order_value)}`, especiais > 0 && `${especiais} com preço especial`].filter(Boolean).join(' · ')}</span></span>
              <span className="text-sm text-zinc-300">{usam} {usam === 1 ? 'cliente' : 'clientes'}</span>
            </button></li>
          )
        })}
      </ul>
      {aberta && <Editar tabela={aberta === 'nova' ? null : aberta} painel={painel} recarregar={recarregar} aoFechar={() => setAberta(null)} />}
    </div>
  )
}

function Editar({ tabela, painel, recarregar, aoFechar }: PropsAba & { tabela: TabelaPreco | null; aoFechar: () => void }) {
  const [faixas, setFaixas] = useState(() => (tabela?.tiers ?? []).map(f => ({ kg: mostrar(f.min_kg), pct: mostrar(f.discount_pct) })))
  const [especiais, setEspeciais] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(tabela?.special_prices ?? {}).map(([k, v]) => [k, mostrarReais(v)])))
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [apagar, setApagar] = useState(false)
  const mudarFaixa = (i: number, k: 'kg' | 'pct', v: string) => setFaixas(f => f.map((x, j) => (j === i ? { ...x, [k]: v } : x)))

  async function fazer(acao: () => Promise<unknown>) {
    setErro(null); setOcupado(true)
    try { await acao(); await recarregar(); aoFechar() } catch (x) { setErro((x as Error).message); setOcupado(false) }
  }
  function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const corpo = {
      name: d.name, discount_pct: numero(d.discount_pct) ?? 0, min_order_kg: numero(d.min_order_kg), min_order_value: numero(d.min_order_value), policy_text: d.policy_text || null,
      tiers: faixas.filter(f => f.kg.trim() || f.pct.trim()).map(f => ({ min_kg: numero(f.kg), discount_pct: numero(f.pct) })),
      special_prices: Object.fromEntries(Object.entries(especiais).filter(([, v]) => v.trim()).map(([k, v]) => [k, numero(v)])),
    }
    const numeros = [corpo.discount_pct, corpo.min_order_kg, corpo.min_order_value, ...corpo.tiers.flatMap(t => [t.min_kg, t.discount_pct]), ...Object.values(corpo.special_prices)]
    if (numeros.some(n => Number.isNaN(n))) { setErro('Há um valor que não é número. Use, por exemplo, 5 ou 59,90.'); return }
    if (corpo.tiers.some(t => t.min_kg == null || t.discount_pct == null)) { setErro('Preencha o peso e o desconto de cada faixa.'); return }
    void fazer(() => painelApi(tabela ? `/tables/${tabela.id}` : '/tables', tabela ? 'PATCH' : 'POST', corpo))
  }

  return (
    <Janela titulo={tabela ? `Tabela ${tabela.name}` : painel.tables.length ? 'Nova tabela' : 'Tabela padrão'} aoFechar={aoFechar} larga>
      <form onSubmit={salvar} className="grid gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Nome" name="name" required maxLength={60} defaultValue={tabela?.name ?? (painel.tables.length ? '' : 'Padrão')} />
          <Campo rotulo="Desconto da tabela (%)" name="discount_pct" inputMode="decimal" placeholder="0" defaultValue={mostrar(tabela?.discount_pct || null)} dica="Sobre o preço de cada filamento." />
          <Campo rotulo="Pedido mínimo (kg)" name="min_order_kg" inputMode="decimal" placeholder="Sem mínimo" defaultValue={mostrar(tabela?.min_order_kg)} />
          <Campo rotulo="Pedido mínimo (R$)" name="min_order_value" inputMode="decimal" placeholder="Sem mínimo" defaultValue={mostrarReais(tabela?.min_order_value)} />
        </div>
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium text-zinc-300">Desconto por volume</legend>
          <p className="text-xs text-zinc-400">Quanto mais quilos no pedido, maior o desconto. Vale a maior faixa alcançada e soma com o desconto da tabela.</p>
          {faixas.map((f, i) => (
            <div key={i} className="flex items-center gap-2 text-sm text-zinc-300">
              A partir de <input aria-label="Peso da faixa em kg" inputMode="decimal" value={f.kg} onChange={e => mudarFaixa(i, 'kg', e.target.value)} className={`${CAMPO} max-w-[90px] text-right`} /> kg:
              <input aria-label="Desconto da faixa em %" inputMode="decimal" value={f.pct} onChange={e => mudarFaixa(i, 'pct', e.target.value)} className={`${CAMPO} max-w-[80px] text-right`} /> %
              <button type="button" aria-label="Tirar faixa" onClick={() => setFaixas(x => x.filter((_, j) => j !== i))} className="grid h-11 w-11 place-items-center text-zinc-500 hover:text-[#EF4444]"><Trash2 size={16} /></button>
            </div>
          ))}
          <Botao tom="texto" className="justify-self-start" onClick={() => setFaixas(f => [...f, { kg: '', pct: '' }])}><Plus size={16} />Adicionar faixa</Botao>
        </fieldset>
        <details className="rounded-lg border border-zinc-800 px-3">
          <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-medium text-zinc-300">Preço especial por filamento</summary>
          <p className="text-xs text-zinc-400">Este é o preço final: não recebe nenhum outro desconto. Em branco, vale a regra acima.</p>
          <ul className="max-h-72 divide-y divide-zinc-800 overflow-y-auto pb-2">
            {painel.products.map(p => <li key={p.id} className="flex items-center gap-3 py-1.5 text-sm"><span className="min-w-0 flex-1">{p.line} {p.color}<span className="block text-xs text-zinc-400">{p.base == null ? 'sem preço' : reais(p.base)}</span></span>
              <input aria-label={`Preço especial de ${p.name}`} inputMode="decimal" placeholder="R$" value={especiais[p.id] ?? ''} onChange={e => setEspeciais(x => ({ ...x, [p.id]: e.target.value }))} className={`${CAMPO} max-w-[110px] text-right`} /></li>)}
          </ul>
        </details>
        <label className="text-sm font-medium text-zinc-300">Condições comerciais (o cliente lê)
          <textarea name="policy_text" rows={4} maxLength={4000} defaultValue={tabela?.policy_text ?? ''} placeholder="Prazo de pagamento, troca, validade dos preços…" className={`${CAMPO} mt-1.5 py-2 font-normal`} />
        </label>
        {erro && <Aviso>{erro}</Aviso>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {tabela && !tabela.is_default ? <Botao tom="texto" className="!text-[#EF4444]" disabled={ocupado}
            onClick={() => (apagar ? void fazer(() => painelApi(`/tables/${tabela.id}`, 'DELETE')) : setApagar(true))}>{apagar ? 'Toque de novo para apagar' : 'Apagar tabela'}</Botao> : <span />}
          <Botao type="submit" ocupado={ocupado}>Salvar tabela</Botao>
        </div>
      </form>
    </Janela>
  )
}
