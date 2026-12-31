'use client'

import { useState, type FormEvent } from 'react'
import { b2b, linkWhatsApp, type Sessao, type Vitrine } from '@/lib/b2b/portal'
import { Aviso, Botao, Campo } from './ui'

type Tela = 'entrar' | 'cadastro' | 'senha'

/** Entrar, pedir cadastro ou criar a senha pelo link enviado pela equipe. */
export function Entrada({ slug, vitrine, convite, aviso, aoEntrar }: { slug: string; vitrine: Vitrine; convite: string | null; aviso: string | null; aoEntrar: (s: Sessao) => void }) {
  const [tela, setTela] = useState<Tela>(convite ? 'senha' : 'entrar')
  const [tipo, setTipo] = useState<'farm' | 'revenda'>('farm')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (ocupado) return
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    if (tela === 'senha' && d.password !== d.repetir) { setErro('As duas senhas estão diferentes.'); return }
    delete d.repetir
    setErro(null); setOcupado(true)
    try {
      const rota = { entrar: 'login', cadastro: 'signup', senha: 'password' }[tela]
      const extra = tela === 'cadastro' ? { kind: tipo } : tela === 'senha' ? { invite: convite } : {}
      aoEntrar(await b2b<Sessao>(`/store/${encodeURIComponent(slug)}/${rota}`, { body: { ...d, ...extra } }))
    } catch (x) { setErro((x as Error).message); setOcupado(false) }
  }
  const ir = (t: Tela) => { setTela(t); setErro(null) }
  const titulo = { entrar: 'Entre para fazer seu pedido', cadastro: 'Peça seu acesso', senha: 'Crie sua senha' }[tela]

  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 sm:py-16">
      <h1 className="text-2xl font-bold tracking-tight text-zinc-50">{titulo}</h1>
      <p className="mt-2 text-sm leading-relaxed text-zinc-400">
        {tela === 'entrar' && 'Para farms e revendedores. Veja estoque, preço e cores e feche o pedido em poucos minutos.'}
        {tela === 'cadastro' && 'Conferimos os dados da empresa e liberamos a sua tabela de preços.'}
        {tela === 'senha' && 'Depois é só usar o seu e-mail e esta senha para entrar.'}
      </p>
      <form onSubmit={enviar} key={tela} className="mt-6 grid gap-4">
        {aviso && !erro && <Aviso tom="info">{aviso}</Aviso>}
        {tela === 'cadastro' && (
          <>
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium text-zinc-300">Minha empresa é</legend>
              <div className="grid grid-cols-2 gap-2">
                {([['farm', 'Farm de impressão'], ['revenda', 'Revenda']] as const).map(([v, n]) => (
                  <button key={v} type="button" aria-pressed={tipo === v} onClick={() => setTipo(v)}
                    className={`min-h-[44px] rounded-lg border px-3 text-sm font-medium ${tipo === v ? 'border-[#00E5FF] bg-[#00E5FF]/10 text-zinc-50' : 'border-zinc-700 text-zinc-400 hover:border-zinc-500'}`}>{n}</button>
                ))}
              </div>
            </fieldset>
            <Campo rotulo="Nome da empresa" name="company_name" required maxLength={120} autoComplete="organization" />
            <Campo rotulo="CNPJ" name="doc" required maxLength={20} placeholder="00.000.000/0000-00" />
            <Campo rotulo="Seu nome" name="contact_name" required maxLength={80} autoComplete="name" />
            <Campo rotulo="WhatsApp com DDD" name="phone" type="tel" required autoComplete="tel" />
            <div className="grid grid-cols-[1fr_84px] gap-3">
              <Campo rotulo="Cidade" name="city" maxLength={80} autoComplete="address-level2" />
              <Campo rotulo="UF" name="state" maxLength={2} autoComplete="address-level1" />
            </div>
          </>
        )}
        {tela !== 'senha' && <Campo rotulo="E-mail" name="email" type="email" required autoComplete="email" />}
        <Campo rotulo="Senha" name="password" type="password" required minLength={tela === 'entrar' ? undefined : 8}
          dica={tela === 'entrar' ? undefined : 'Pelo menos 8 caracteres.'} autoComplete={tela === 'entrar' ? 'current-password' : 'new-password'} />
        {tela === 'senha' && <Campo rotulo="Repita a senha" name="repetir" type="password" required minLength={8} autoComplete="new-password" />}
        {erro && <Aviso>{erro}</Aviso>}
        <Botao type="submit" ocupado={ocupado} className="w-full">{{ entrar: 'Entrar', cadastro: 'Pedir acesso', senha: 'Salvar senha e entrar' }[tela]}</Botao>
      </form>
      <div className="mt-6 grid justify-items-start gap-1 border-t border-zinc-800 pt-4">
        {tela === 'entrar' && vitrine.allow_signup && <Botao tom="texto" onClick={() => ir('cadastro')}>Ainda não tenho acesso</Botao>}
        {tela !== 'entrar' && <Botao tom="texto" onClick={() => ir('entrar')}>Já tenho senha</Botao>}
        {tela === 'entrar' && vitrine.whatsapp_number && (
          <a href={linkWhatsApp(vitrine.whatsapp_number, 'Oi! Esqueci minha senha da página de pedidos.')} target="_blank" rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center text-sm text-zinc-400 hover:text-zinc-100">Esqueci minha senha</a>
        )}
      </div>
    </main>
  )
}
