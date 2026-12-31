'use client'

import { useState, type FormEvent } from 'react'
import { Copy, KeyRound, UserPlus } from 'lucide-react'
import { linkWhatsApp } from '@/lib/b2b/portal'
import { mostrar, numero, painelApi, type ClientePainel } from './painel'
import type { PropsAba } from './PainelRevenda'
import { Aviso, Botao, Campo, CAMPO, Janela } from './ui'

const SITUACAO = { pending: ['Em análise', '#F59E0B'], active: ['Liberado', '#4ADE50'], blocked: ['Bloqueado', '#EF4444'] } as const

export function AbaClientes({ painel, recarregar }: PropsAba) {
  const [aberto, setAberto] = useState<ClientePainel | 'novo' | null>(null)
  const tabela = (c: ClientePainel) => painel.tables.find(t => t.id === c.price_table_id)?.name ?? 'Tabela padrão'
  const ordem = { pending: 0, active: 1, blocked: 2 }
  const lista = [...painel.customers].sort((a, b) => ordem[a.status] - ordem[b.status])
  return (
    <div className="space-y-4">
      <Botao onClick={() => setAberto('novo')}><UserPlus size={16} />Novo cliente</Botao>
      {!lista.length ? <p className="py-6 text-sm text-zinc-400">Nenhum cliente ainda. Cadastre um aqui ou envie o endereço da página para ele pedir acesso.</p> : (
        <ul className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-900">
          {lista.map(c => (
            <li key={c.id}>
              <button type="button" onClick={() => setAberto(c)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 p-4 text-left hover:bg-zinc-800/50">
                <span className="min-w-[200px] flex-1"><span className="block font-semibold">{c.company_name}</span>
                  <span className="text-sm text-zinc-400">{c.kind === 'farm' ? 'Farm' : 'Revenda'} · {c.contact_name}{c.city ? ` · ${c.city}${c.state ? `/${c.state}` : ''}` : ''}</span></span>
                <span className="text-sm text-zinc-300">{tabela(c)}{c.extra_discount_pct > 0 ? ` + ${mostrar(c.extra_discount_pct)}%` : ''}</span>
                <span className="w-24 text-right text-sm font-semibold" style={{ color: SITUACAO[c.status][1] }}>{SITUACAO[c.status][0]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {aberto && <Editar cliente={aberto === 'novo' ? null : aberto} painel={painel} recarregar={recarregar} aoFechar={() => setAberto(null)} />}
    </div>
  )
}

function Editar({ cliente, painel, recarregar, aoFechar }: PropsAba & { cliente: ClientePainel | null; aoFechar: () => void }) {
  const [c, setC] = useState(cliente)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [link, setLink] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const extra = numero(d.extra_discount_pct) ?? 0
    if (Number.isNaN(extra)) { setErro('Desconto do cliente: use só números, como 3,5.'); return }
    setErro(null); setOcupado(true)
    try {
      const salvo = await painelApi<ClientePainel>(c ? `/customers/${c.id}` : '/customers', c ? 'PATCH' : 'POST', { ...d, extra_discount_pct: extra, price_table_id: d.price_table_id || null })
      await recarregar()
      if (c) aoFechar()
      else { setC(salvo); await gerarLink(salvo.id) }
    } catch (x) { setErro((x as Error).message) }
    setOcupado(false)
  }
  async function gerarLink(id: string) {
    setErro(null)
    try { setLink(window.location.origin + (await painelApi<{ path: string }>(`/customers/${id}/invite`, 'POST')).path) }
    catch (x) { setErro((x as Error).message) }
  }

  if (link && c) return (
    <Janela titulo="Link para criar a senha" aoFechar={aoFechar}>
      <div className="grid gap-4">
        <p className="text-sm leading-relaxed text-zinc-300">Envie só para {c.contact_name}. Vale uma vez, por 7 dias.{painel.settings.enabled ? '' : ' Ele só funciona depois que você abrir a página em Configurar.'}</p>
        <p className="break-all rounded-lg bg-zinc-950 p-3 font-mono text-xs">{link}</p>
        <div className="flex flex-wrap gap-3">
          <Botao onClick={() => void navigator.clipboard.writeText(link).then(() => setCopiado(true), () => setErro('Não consegui copiar. Selecione o texto acima.'))}><Copy size={16} />{copiado ? 'Copiado' : 'Copiar link'}</Botao>
          <a target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center rounded-lg border border-zinc-600 px-4 text-sm font-semibold"
            href={linkWhatsApp(c.phone.length <= 11 ? `55${c.phone}` : c.phone, `Oi, ${c.contact_name.split(' ')[0]}! Seu acesso à página de pedidos da ${painel.store.store_name} está pronto. Crie sua senha aqui: ${link}`)}>Enviar pelo WhatsApp</a>
        </div>
        {erro && <Aviso>{erro}</Aviso>}
      </div>
    </Janela>
  )

  return (
    <Janela titulo={c ? c.company_name : 'Novo cliente'} aoFechar={aoFechar} larga>
      <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Empresa" name="company_name" required defaultValue={c?.company_name} />
        <Campo rotulo="CNPJ" name="doc" defaultValue={c?.doc ?? ''} />
        <Campo rotulo="Contato" name="contact_name" required defaultValue={c?.contact_name} />
        <Campo rotulo="WhatsApp com DDD" name="phone" required defaultValue={c?.phone} />
        <Campo rotulo="E-mail (é o login)" name="email" type="email" required defaultValue={c?.email} />
        <div className="grid grid-cols-[1fr_76px] gap-3"><Campo rotulo="Cidade" name="city" defaultValue={c?.city ?? ''} /><Campo rotulo="UF" name="state" maxLength={2} defaultValue={c?.state ?? ''} /></div>
        <Escolha rotulo="Tipo" name="kind" valor={c?.kind ?? 'farm'} opcoes={[['farm', 'Farm'], ['revenda', 'Revenda']]} />
        <Escolha rotulo="Acesso" name="status" valor={c?.status === 'pending' ? 'active' : c?.status ?? 'active'} opcoes={[['active', 'Liberado'], ['pending', 'Em análise'], ['blocked', 'Bloqueado']]} />
        <Escolha rotulo="Tabela de preço" name="price_table_id" valor={c?.price_table_id ?? ''} opcoes={[['', painel.tables.find(t => t.is_default)?.name ?? 'Tabela padrão'], ...painel.tables.filter(t => !t.is_default).map(t => [t.id, t.name] as [string, string])]} />
        <Campo rotulo="Desconto extra só deste cliente (%)" name="extra_discount_pct" inputMode="decimal" defaultValue={mostrar(c?.extra_discount_pct || null)} placeholder="0" dica="Soma com o desconto da tabela." />
        <label className="text-sm font-medium text-zinc-300 sm:col-span-2">Anotação interna (o cliente não vê)
          <textarea name="notes" defaultValue={c?.notes ?? ''} rows={2} className={`${CAMPO} mt-1.5 py-2 font-normal`} />
        </label>
        {c?.status === 'pending' && <div className="sm:col-span-2"><Aviso tom="info">Este cliente pediu acesso. Confira os dados e salve para liberar.</Aviso></div>}
        {erro && <div className="sm:col-span-2"><Aviso>{erro}</Aviso></div>}
        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
          {c ? <Botao tom="texto" onClick={() => void gerarLink(c.id)}><KeyRound size={16} />{c.has_password ? 'Link de senha nova' : 'Link para criar a senha'}</Botao> : <span />}
          <Botao type="submit" ocupado={ocupado}>{!c ? 'Cadastrar e gerar link' : c.status === 'pending' ? 'Salvar e liberar' : 'Salvar cliente'}</Botao>
        </div>
      </form>
    </Janela>
  )
}

function Escolha({ rotulo, name, valor, opcoes }: { rotulo: string; name: string; valor: string; opcoes: Array<[string, string]> }) {
  return <label className="text-sm font-medium text-zinc-300">{rotulo}
    <select name={name} defaultValue={valor} className={`${CAMPO} mt-1.5`}>{opcoes.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
  </label>
}
