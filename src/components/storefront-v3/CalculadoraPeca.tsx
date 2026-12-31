'use client'

/**
 * Compra pela peça: o cliente envia o arquivo fatiado (ou digita o peso),
 * confere a cor de cada parte e leva os rolos certos pro carrinho.
 *
 * Só usa CSS vars do tema (--c-*, --r, --f-*): a loja é white-label.
 */

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Upload, Plus, Trash2, ShoppingBag, Check, FileCheck, Loader2 } from 'lucide-react'
import { useCart } from '@/lib/storefront/cart'
import { formatBRL, type StorefrontStore } from '@/lib/storefront/data'
import { CompraAtacado } from './CompraAtacado'
import { calcular, sugerir, type Filamento } from '@/lib/storefront/filamento'
import { lerArquivoFatiado, ErroArquivo } from '@/lib/storefront/ler-fatiado'

interface Linha {
  id:          number
  gramas:      string
  filamentoId: string | null
  /** Cor e material lidos do arquivo. */
  cor:         string | null
  material:    string | null
}

const numero = (s: string) => Number(s.replace(',', '.')) || 0
const decimal = (n: number, casas = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas })
const rolos = (n: number) => `${n} ${n === 1 ? 'rolo' : 'rolos'}`
const rotulo = (f: Filamento) => [f.material, f.acabamento, f.cor].filter(Boolean).join(' ')

function fundo(hexes: string[]): string {
  if (hexes.length === 0) return 'var(--c-surface)'
  if (hexes.length === 1) return hexes[0]
  const passo = 100 / hexes.length
  return `linear-gradient(135deg, ${hexes.map((h, i) => `${h} ${i * passo}% ${(i + 1) * passo}%`).join(', ')})`
}

const campo: React.CSSProperties = {
  width: '100%', minHeight: 48, padding: '10px 12px', fontSize: 16,
  color: 'var(--c-text)', background: 'var(--c-bg)',
  border: '1px solid var(--c-border)', borderRadius: 'var(--r)',
}
const botaoTexto: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44, padding: '0 4px',
  background: 'none', border: 0, color: 'var(--c-text)', fontWeight: 600, cursor: 'pointer',
}

export function CalculadoraPeca({ slug, filamentos, pagamentoOnline, atacado }: {
  slug: string; filamentos: Filamento[]; pagamentoOnline: boolean
  /** Loja que atende só farms/revendedores: calcula os rolos, sem preço nem carrinho. */
  atacado: StorefrontStore | null
}) {
  const cart = useCart(slug)
  const proximoId = useRef(1)
  const leitura = useRef(0)
  const inputArquivo = useRef<HTMLInputElement>(null)

  const nova = (gramas = '', cor: string | null = null, material: string | null = null): Linha => ({
    id: proximoId.current++, gramas, cor, material,
    filamentoId: sugerir(filamentos, cor, material)?.id ?? null,
  })
  const [linhas, setLinhas] = useState<Linha[]>(() => [
    { id: 0, gramas: '', cor: null, material: null, filamentoId: filamentos[0]?.id ?? null },
  ])
  const [copias, setCopias] = useState('1')
  const [perda, setPerda] = useState('5')
  const [arquivo, setArquivo] = useState<string | null>(null)
  const [lendo, setLendo] = useState(false)
  const [sobre, setSobre] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [adicionado, setAdicionado] = useState(false)

  const r = useMemo(() => calcular(
    linhas.map(l => ({ gramas: numero(l.gramas), filamentoId: l.filamentoId })),
    numero(copias), numero(perda), filamentos,
  ), [linhas, copias, perda, filamentos])

  const grupos = useMemo(() => {
    const m = new Map<string, Filamento[]>()
    for (const f of filamentos) {
      const k = [f.material, f.acabamento].filter(Boolean).join(' ')
      m.set(k, [...(m.get(k) ?? []), f])
    }
    return [...m]
  }, [filamentos])

  const semOpcao = linhas.some(l => numero(l.gramas) > 0 && !l.filamentoId)
  const faltaEstoque = r.itens.some(i => i.faltam > 0)
  const podeComprar = r.itens.length > 0 && !semOpcao && !faltaEstoque

  function mudar(id: number, patch: Partial<Linha>) {
    setAdicionado(false)
    setLinhas(ls => ls.map(l => (l.id === id ? { ...l, ...patch } : l)))
  }

  async function abrir(f: File | undefined) {
    if (!f) return
    const vez = ++leitura.current
    setErro(null); setLendo(true); setAdicionado(false)
    try {
      const usos = await lerArquivoFatiado(f)
      if (vez !== leitura.current) return
      setLinhas(usos.map(u => nova(u.gramas.toFixed(1).replace('.', ','), u.cor, u.material)))
      setArquivo(f.name)
    } catch (e) {
      if (vez !== leitura.current) return
      setErro(e instanceof ErroArquivo ? e.message : 'Não consegui ler este arquivo. Digite o peso da peça.')
    } finally {
      if (vez === leitura.current) setLendo(false)
      if (inputArquivo.current) inputArquivo.current.value = ''
    }
  }

  function comprar() {
    if (!podeComprar) return
    for (const i of r.itens) {
      cart.add({ productId: i.filamento.id, name: i.filamento.nome, price: i.filamento.preco, imageUrl: i.filamento.imagem }, i.rolos)
    }
    setAdicionado(true)
  }

  return (
    <div className="mx-auto px-4 py-8 md:py-14" style={{ maxWidth: 1160 }}>
      <h1 style={{ margin: 0, fontFamily: 'var(--f-heading)', fontSize: 'clamp(30px, 5vw, 48px)', lineHeight: 1.08, fontWeight: 700, textWrap: 'balance' }}>
        Clickmetria
      </h1>
      <p style={{ margin: '12px 0 0', fontFamily: 'var(--f-heading)', fontSize: 'clamp(19px, 2.4vw, 24px)', lineHeight: 1.3 }}>
        Diga o que vai imprimir. A gente calcula os rolos.
      </p>
      <p style={{ margin: '8px 0 0', maxWidth: '62ch', color: 'var(--c-text-muted)', fontSize: 17 }}>
        Envie o arquivo fatiado para ler o peso e as cores, ou digite o peso da peça.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6 lg:gap-10 mt-8 items-start">
        <div>
          <div
            onDragOver={e => { e.preventDefault(); setSobre(true) }}
            onDragLeave={() => setSobre(false)}
            onDrop={e => { e.preventDefault(); setSobre(false); void abrir(e.dataTransfer.files[0]) }}
            style={{
              padding: 20, borderRadius: 'var(--r)', background: 'var(--c-surface)',
              border: `2px dashed ${sobre ? 'var(--c-primary)' : 'var(--c-border)'}`,
            }}>
            <input ref={inputArquivo} id="arquivo-fatiado" type="file" accept=".3mf,.gcode,.gco,.g" className="sr-only" tabIndex={-1} aria-hidden="true"
              onChange={e => void abrir(e.target.files?.[0])} />
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" disabled={lendo} onClick={() => inputArquivo.current?.click()}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 10, minHeight: 48, padding: '0 20px',
                  background: 'var(--c-text)', color: 'var(--c-bg)', border: 0, borderRadius: 'var(--r)', fontWeight: 600, cursor: 'pointer',
                }}>
                {lendo ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
                {lendo ? 'Lendo arquivo' : arquivo ? 'Trocar arquivo' : 'Enviar arquivo fatiado'}
              </button>
              <p style={{ margin: 0, flex: '1 1 220px', minWidth: 0, fontSize: 14, color: 'var(--c-text-muted)', overflowWrap: 'anywhere' }}>
                {arquivo
                  ? <span className="inline-flex items-center gap-2" style={{ color: 'var(--c-text)' }}><FileCheck size={16} className="shrink-0" />{arquivo}</span>
                  : <>Aceita .gcode.3mf e .gcode. O arquivo é lido aqui no seu aparelho e não é enviado para a loja.</>}
              </p>
            </div>
          </div>
          {erro && <p role="alert" style={{ margin: '12px 0 0', padding: '12px 14px', border: '1px solid var(--c-error)', borderRadius: 'var(--r)', fontSize: 15 }}>{erro}</p>}

          <ul style={{ listStyle: 'none', margin: '24px 0 0', padding: 0 }}>
            {linhas.map((l, n) => {
              const f = filamentos.find(x => x.id === l.filamentoId)
              return (
                <li key={l.id} className="grid grid-cols-[minmax(0,1fr)_44px] sm:grid-cols-[150px_minmax(0,1fr)_44px] gap-3 items-end"
                  style={{ padding: '16px 0', borderTop: n ? '1px solid var(--c-border)' : undefined }}>
                  <div className="col-span-2 sm:col-span-1">
                    <label htmlFor={`g-${l.id}`} style={{ display: 'block', fontWeight: 600, fontSize: 14, marginBottom: 6 }}>
                      Peso{linhas.length > 1 ? ` da cor ${n + 1}` : ' da peça'} (g)
                    </label>
                    <input id={`g-${l.id}`} inputMode="decimal" placeholder="Ex.: 115" value={l.gramas} style={campo}
                      onChange={e => mudar(l.id, { gramas: e.target.value.replace(/[^\d.,]/g, '') })} />
                  </div>
                  <div className={linhas.length > 1 ? '' : 'col-span-2'}>
                    <label htmlFor={`f-${l.id}`} style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 14, marginBottom: 6 }}>
                      Filamento
                      {l.cor && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 400, color: 'var(--c-text-muted)' }}>
                        para a cor do arquivo
                        <span style={{ width: 16, height: 16, borderRadius: '50%', background: l.cor, border: '1px solid var(--c-border)' }} />
                      </span>}
                    </label>
                    <div style={{ position: 'relative' }}>
                      <span aria-hidden style={{
                        position: 'absolute', left: 12, top: 12, width: 24, height: 24, borderRadius: '50%', pointerEvents: 'none',
                        background: fundo(f?.hexes ?? []), border: '1px solid var(--c-border)',
                      }} />
                      <select id={`f-${l.id}`} value={l.filamentoId ?? ''} style={{ ...campo, paddingLeft: 46 }}
                        onChange={e => mudar(l.id, { filamentoId: e.target.value || null })}>
                        {!l.filamentoId && <option value="">Escolha o filamento</option>}
                        {grupos.map(([g, fs]) => (
                          <optgroup key={g} label={g}>
                            {fs.map(x => <option key={x.id} value={x.id}>{rotulo(x)}</option>)}
                          </optgroup>
                        ))}
                      </select>
                    </div>
                  </div>
                  {linhas.length > 1 && (
                    <button type="button" aria-label={`Remover cor ${n + 1}`} onClick={() => { setAdicionado(false); setLinhas(ls => ls.filter(x => x.id !== l.id)) }}
                      style={{ width: 44, height: 48, display: 'grid', placeItems: 'center', background: 'none', border: 0, color: 'var(--c-text-muted)', cursor: 'pointer' }}>
                      <Trash2 size={18} />
                    </button>
                  )}
                  {!l.filamentoId && l.material && (
                    <p className="col-span-full" style={{ margin: 0, fontSize: 14 }}>
                      O arquivo pede {l.material}, e não temos esse material agora. Escolha outro só se a peça aceitar.
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
          <button type="button" style={botaoTexto} onClick={() => { setAdicionado(false); setLinhas(ls => [...ls, nova()]) }}>
            <Plus size={18} /> Adicionar outra cor
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5 pt-6" style={{ borderTop: '1px solid var(--c-border)' }}>
            <div>
              <label htmlFor="copias" style={{ display: 'block', fontWeight: 600, fontSize: 14, marginBottom: 6 }}>
                {arquivo ? 'Quantas vezes vai imprimir o arquivo' : 'Quantas peças vai imprimir'}
              </label>
              <input id="copias" inputMode="numeric" value={copias} style={campo}
                onChange={e => { setAdicionado(false); setCopias(e.target.value.replace(/\D/g, '').slice(0, 6)) }} />
            </div>
            <div>
              <label htmlFor="perda" style={{ display: 'block', fontWeight: 600, fontSize: 14, marginBottom: 6 }}>Reserva para falhas (%)</label>
              <input id="perda" inputMode="numeric" value={perda} style={campo}
                onChange={e => { setAdicionado(false); setPerda(String(Math.min(50, Number(e.target.value.replace(/\D/g, '')) || 0))) }} />
            </div>
          </div>
        </div>

        <aside className="lg:sticky" aria-live="polite"
          style={{ top: 96, padding: 24, borderRadius: 'var(--r)', background: 'var(--c-surface)', border: '1px solid var(--c-border)' }}>
          {r.itens.length === 0 ? (
            <>
              <h2 style={{ margin: 0, fontSize: 22, fontFamily: 'var(--f-heading)' }}>Sua lista de compra</h2>
              <p style={{ margin: '8px 0 0', color: 'var(--c-text-muted)' }}>Informe o peso para ver quantos rolos levar{atacado ? '.' : ' e quanto custa cada peça.'}</p>
            </>
          ) : (
            <>
              <h2 style={{ margin: 0, fontSize: 34, lineHeight: 1.1, fontFamily: 'var(--f-heading)' }}>
                {rolos(r.itens.reduce((s, i) => s + i.rolos, 0))}
              </h2>
              <ul style={{ listStyle: 'none', margin: '16px 0 0', padding: 0 }}>
                {r.itens.map(i => (
                  <li key={i.filamento.id} className="flex gap-3" style={{ padding: '12px 0', borderTop: '1px solid var(--c-border)' }}>
                    <span aria-hidden style={{ width: 32, height: 32, flexShrink: 0, borderRadius: '50%', background: fundo(i.filamento.hexes), border: '1px solid var(--c-border)' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ margin: 0, fontWeight: 600 }}>{i.rolos} × {rotulo(i.filamento)}</p>
                      <p style={{ margin: '2px 0 0', fontSize: 14, color: 'var(--c-text-muted)' }}>
                        Usa {decimal(i.gramas / 1000, 2)} kg, sobra {decimal(i.sobra / 1000, 2)} kg
                      </p>
                      {i.faltam > 0 && <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--c-error)', fontWeight: 600 }}>
                        Temos {rolos(i.filamento.estoque)} desta cor agora.
                      </p>}
                    </div>
                    {!atacado && <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{formatBRL(i.rolos * i.filamento.preco)}</span>}
                  </li>
                ))}
              </ul>
              {atacado ? (
                <CompraAtacado store={atacado} mensagem={`Olá! Quero o preço de farm ou revenda: ${r.itens.map(i => `${rolos(i.rolos)} de ${rotulo(i.filamento)}`).join(', ')}.`} />
              ) : (<>
              <dl className="grid grid-cols-[1fr_auto] gap-y-2" style={{ margin: 0, padding: '14px 0', borderTop: '1px solid var(--c-border)', fontVariantNumeric: 'tabular-nums' }}>
                <dt style={{ color: 'var(--c-text-muted)' }}>{arquivo ? 'Filamento por impressão' : 'Filamento por peça'}</dt>
                <dd style={{ margin: 0, textAlign: 'right' }}>{formatBRL(r.custoPorCopia)}</dd>
                <dt style={{ fontWeight: 700, fontSize: 18 }}>Total sem frete</dt>
                <dd style={{ margin: 0, textAlign: 'right', fontWeight: 700, fontSize: 18 }}>{formatBRL(r.total)}</dd>
              </dl>
              <button type="button" onClick={comprar} disabled={!podeComprar || adicionado}
                className="disabled:cursor-not-allowed"
                style={{
                  width: '100%', minHeight: 52, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                  border: 0, borderRadius: 'var(--r)', fontWeight: 700, fontSize: 16, cursor: 'pointer',
                  background: 'var(--c-primary)', color: 'var(--c-on-accent)', opacity: podeComprar ? 1 : 0.45,
                }}>
                {adicionado ? <Check size={20} /> : <ShoppingBag size={20} />}
                {adicionado ? 'Rolos no carrinho' : 'Colocar os rolos no carrinho'}
              </button>
              {adicionado && (
                <Link href={`/loja/${slug}/${pagamentoOnline ? 'checkout' : 'produtos'}`}
                  className="flex items-center justify-center" style={{ minHeight: 48, marginTop: 8, fontWeight: 600, textDecoration: 'underline', color: 'var(--c-text)' }}>
                  {pagamentoOnline ? 'Fechar pedido' : 'Continuar comprando'}
                </Link>
              )}
              {!podeComprar && <p style={{ margin: '10px 0 0', fontSize: 14 }}>
                {semOpcao ? 'Escolha o filamento de todas as cores para continuar.' : 'Diminua a quantidade ou troque a cor para continuar.'}
              </p>}
              </>)}
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
