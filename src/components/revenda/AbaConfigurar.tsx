'use client'

import { useEffect, useState } from 'react'
import { mostrar, numero, painelApi } from './painel'
import type { PropsAba } from './PainelRevenda'
import { Aviso, Botao, Campo, CAMPO } from './ui'

interface Opcao { id: string; name: string }

export function AbaConfigurar({ painel, recarregar }: PropsAba) {
  const [s, setS] = useState(painel.settings)
  const [caixa, setCaixa] = useState(mostrar(painel.settings.box_units))
  const [funis, setFunis] = useState<Opcao[]>([])
  const [etapas, setEtapas] = useState<Opcao[]>([])
  const [msg, setMsg] = useState<{ tom: 'ok' | 'erro'; texto: string } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => { painelApi<Opcao[]>('/pipelines', 'GET', undefined, '/products/active-config').then(setFunis).catch(() => setFunis([])) }, [])
  useEffect(() => {
    if (!s.pipeline_id) { setEtapas([]); return }
    let vale = true
    painelApi<Opcao[]>(`/pipelines/${s.pipeline_id}/stages`, 'GET', undefined, '/products/active-config').then(e => { if (vale) setEtapas(e) }).catch(() => { if (vale) setEtapas([]) })
    return () => { vale = false }
  }, [s.pipeline_id])

  const semPreco = painel.products.filter(p => p.visible && p.base == null).length
  const semEstoque = painel.products.filter(p => p.visible && p.available === 0).length
  const semFoto = painel.products.filter(p => p.visible && !p.image).length
  const conferir: Array<[boolean, string]> = [
    [painel.tables.some(t => t.is_default), 'Tabela padrão criada'],
    [painel.products.length > 0 && !semPreco, semPreco ? `Preço: faltam ${semPreco} filamentos (aparecem como "sob consulta")` : 'Todos com preço'],
    [painel.products.length > 0 && !semEstoque, semEstoque ? `Estoque: ${semEstoque} filamentos zerados (só pelo atendente)` : 'Todos com estoque'],
    [painel.products.length > 0 && !semFoto, semFoto ? `Foto: faltam ${semFoto} filamentos (mostra um carretel desenhado na cor)` : 'Todos com foto'],
    [!!(painel.settings.pipeline_id && painel.settings.stage_id), 'Funil do Active escolhido'],
  ]

  async function salvar() {
    const box = numero(caixa)
    if (Number.isNaN(box)) { setMsg({ tom: 'erro', texto: 'Rolos por caixa: use só números.' }); return }
    if (s.pipeline_id && !s.stage_id) { setMsg({ tom: 'erro', texto: 'Escolha a etapa do funil.' }); return }
    setOcupado(true); setMsg(null)
    try { await painelApi('/settings', 'PUT', { ...s, box_units: box }); await recarregar(); setMsg({ tom: 'ok', texto: 'Configurações salvas.' }) }
    catch (e) { setMsg({ tom: 'erro', texto: (e as Error).message }) }
    setOcupado(false)
  }
  const Chave = ({ k, nome, dica }: { k: 'enabled' | 'allow_signup'; nome: string; dica: string }) => (
    <label className="flex cursor-pointer items-start gap-3"><input type="checkbox" checked={s[k]} onChange={e => setS({ ...s, [k]: e.target.checked })} className="mt-0.5 h-5 w-5 shrink-0 accent-[#00E5FF]" />
      <span className="text-sm font-medium">{nome}<span className="block font-normal text-zinc-400">{dica}</span></span></label>
  )
  const area = (k: 'payment_text' | 'shipping_text', nome: string, ph: string) => (
    <label className="text-sm font-medium text-zinc-300">{nome}<textarea rows={2} maxLength={1000} value={s[k] ?? ''} onChange={e => setS({ ...s, [k]: e.target.value })} placeholder={ph} className={`${CAMPO} mt-1.5 py-2 font-normal`} /></label>
  )

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="grid content-start gap-5">
        {Chave({ k: 'enabled', nome: 'Página de pedidos aberta', dica: 'Fechada, ninguém entra. Não depende de a loja estar no ar.' })}
        {Chave({ k: 'allow_signup', nome: 'Aceitar pedido de cadastro pela página', dica: 'O cliente fica em análise e só vê preço depois que você liberar.' })}
        <Campo rotulo="Rolos por caixa" inputMode="numeric" value={caixa} onChange={e => setCaixa(e.target.value)} placeholder="Sem botão de caixa" dica='Mostra o botão "+1 caixa" em cada filamento.' className="max-w-xs" />
        {area('payment_text', 'Aviso de pagamento', 'Pagamento combinado com a equipe.')}
        {area('shipping_text', 'Aviso de frete', 'Frete combinado com a equipe antes do envio.')}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-zinc-300">Funil no Active
            <select value={s.pipeline_id ?? ''} onChange={e => setS({ ...s, pipeline_id: e.target.value || null, stage_id: null })} className={`${CAMPO} mt-1.5`}><option value="">Não criar cartão</option>
              {s.pipeline_id && !funis.some(f => f.id === s.pipeline_id) && <option value={s.pipeline_id}>Funil salvo</option>}{funis.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
          </label>
          {s.pipeline_id && <label className="text-sm font-medium text-zinc-300">Etapa
            <select value={s.stage_id ?? ''} onChange={e => setS({ ...s, stage_id: e.target.value || null })} className={`${CAMPO} mt-1.5`}><option value="">Escolha</option>
              {s.stage_id && !etapas.some(f => f.id === s.stage_id) && <option value={s.stage_id}>Etapa salva</option>}{etapas.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
          </label>}
        </div>
        {msg && <Aviso tom={msg.tom}>{msg.texto}</Aviso>}
        <Botao ocupado={ocupado} onClick={() => void salvar()} className="justify-self-start">Salvar configurações</Botao>
      </div>
      <aside className="h-fit rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <h2 className="mb-3 font-semibold">Antes de abrir</h2>
        <ul className="grid gap-2.5 text-sm">{conferir.map(([ok, t]) => <li key={t} className="flex gap-2.5"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: ok ? '#4ADE50' : '#F59E0B' }} />{t}</li>)}</ul>
      </aside>
    </div>
  )
}
