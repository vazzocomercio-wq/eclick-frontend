'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Printer } from 'lucide-react'
import { fulfillmentApi } from '../_lib/api'
import Link from 'next/link'
import { imprimirNaEtiquetadora } from '../_lib/qz'
import { feedbackOk, feedbackError } from '../_lib/feedback'

type Fase = 'emitindo' | 'imprimindo' | 'pronto' | 'erro'

/**
 * Pedido do Mercado Livre confirmado → NF-e no emissor do ML → etiqueta, SOZINHO.
 *  1. pede/acompanha a nota (POST /fulfillment/orders/:id/nf-ml; idempotente);
 *  2. autorizada → gera a etiqueta e manda pra térmica (QZ Tray, impressora salva
 *     na tela Etiquetas) ou abre o PDF.
 * Usado na bipagem (assim que o pedido é confirmado) e na conferência.
 */
export function NotaEtiquetaAuto({ foId, origem = 'conferencia', onPronto }: { foId: string; origem?: 'conferencia' | 'bipagem'; onPronto?: () => void }) {
  const [fase, setFase] = useState<Fase>('emitindo')
  const [texto, setTexto] = useState('Pedindo a nota fiscal ao Mercado Livre…')
  const [label, setLabel] = useState<{ url: string | null; tracking: string | null; naTermica: boolean; pdf: string | null; motivo: string | null } | null>(null)
  const [reenviando, setReenviando] = useState(false)
  const rodando = useRef(false)
  const vivo = useRef(true)
  useEffect(() => () => { vivo.current = false }, [])

  const imprimir = useCallback(async () => {
    setFase('imprimindo')
    const r = await fulfillmentApi.printLabel(foId, origem)
    const t = await imprimirNaEtiquetadora(r.pdfBase64)
    const naTermica = t.ok
    if (!naTermica && r.labelUrl) window.open(r.labelUrl, '_blank')
    setLabel({ url: r.labelUrl, tracking: r.trackingCode, naTermica, pdf: r.pdfBase64 ?? null, motivo: t.ok ? null : t.motivo })
    setFase('pronto')
    setTexto(`${naTermica ? `Etiqueta enviada para a impressora (${t.impressora}).` : 'Etiqueta gerada — abri o PDF.'}${origem === 'bipagem' ? ' Cole no pacote e leve para a expedição.' : ''}`)
    feedbackOk()
    onPronto?.()
  }, [foId, origem, onPronto])

  const rodar = useCallback(async () => {
    if (rodando.current) return
    rodando.current = true
    try {
      setFase('emitindo'); setTexto('Pedindo a nota fiscal ao Mercado Livre…')
      for (let i = 0; i < 40 && vivo.current; i++) {
        const r = await fulfillmentApi.notaMl(foId)
        if (r.status === 'autorizada') { setTexto(`NF-e ${r.numero ?? ''} autorizada — imprimindo etiqueta…`); await imprimir(); return }
        if (r.status === 'nao_se_aplica') { setTexto(r.motivo); await imprimir(); return }
        if (r.status === 'erro') throw new Error(r.erro)
        setTexto(`Aguardando a SEFAZ autorizar a nota… (${r.situacao})`)
        await new Promise((ok) => setTimeout(ok, 4000))
      }
      if (vivo.current) throw new Error('A SEFAZ ainda não autorizou a nota. Tente de novo em instantes.')
    } catch (e) {
      if (!vivo.current) return
      setFase('erro'); setTexto((e as Error).message); feedbackError()
    } finally {
      rodando.current = false
    }
  }, [foId, imprimir])

  useEffect(() => { void rodar() }, [rodar])

  const cor = fase === 'erro' ? '#f87171' : fase === 'pronto' ? '#4ADE50' : '#a5f3fc'
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3 rounded-2xl p-4 text-left" style={{
        background: fase === 'erro' ? 'rgba(239,68,68,0.10)' : '#0c0c10',
        border: `1px solid ${fase === 'erro' ? 'rgba(239,68,68,0.4)' : fase === 'pronto' ? '#4ADE5055' : '#00E5FF55'}`,
      }}>
        {(fase === 'emitindo' || fase === 'imprimindo')
          ? <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
          : <Printer size={20} color={cor} className="shrink-0" />}
        <div className="min-w-0">
          <div className="text-sm font-semibold" style={{ color: cor }}>{texto}</div>
          {label?.tracking && <div className="mt-0.5 font-mono text-xs" style={{ color: '#a1a1aa' }}>{label.tracking}</div>}
        </div>
      </div>
      {fase === 'pronto' && label && !label.naTermica && label.motivo && (
        <div className="rounded-xl p-3 text-xs" style={{ background: 'rgba(252,211,77,0.08)', border: '1px solid rgba(252,211,77,0.35)', color: '#fcd34d' }}>
          <b>Não mandei para a etiquetadora:</b> {label.motivo}{' '}
          <Link href="/fulfillment/etiquetas" className="font-bold underline">Configurar impressora</Link>
          {label.pdf && (
            <button disabled={reenviando} onClick={async () => {
              setReenviando(true)
              const t = await imprimirNaEtiquetadora(label.pdf)
              setLabel({ ...label, naTermica: t.ok, motivo: t.ok ? null : t.motivo })
              if (t.ok) { setTexto(`Etiqueta enviada para a impressora (${t.impressora}).`); feedbackOk() } else feedbackError()
              setReenviando(false)
            }} className="mt-2 block w-full rounded-lg py-2 font-bold disabled:opacity-50" style={{ background: '#18181b', color: '#00E5FF' }}>
              {reenviando ? 'Enviando…' : 'Mandar para a etiquetadora de novo'}
            </button>
          )}
        </div>
      )}
      {fase === 'pronto' && label?.url && (
        <a href={label.url} target="_blank" rel="noreferrer" className="rounded-xl py-2.5 text-center text-sm font-bold" style={{ background: '#18181b', color: '#00E5FF' }}>
          {label.naTermica ? 'Abrir PDF da etiqueta' : 'Abrir / imprimir etiqueta'}
        </a>
      )}
      {fase === 'erro' && (
        <button onClick={() => void rodar()} className="rounded-xl py-3 text-sm font-bold" style={{ background: '#18181b', color: '#00E5FF' }}>
          Tentar de novo (nota + etiqueta)
        </button>
      )}
    </div>
  )
}
