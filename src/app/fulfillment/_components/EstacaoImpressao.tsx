'use client'

import { useEffect, useRef, useState } from 'react'
import { Printer } from 'lucide-react'
import { fulfillmentApi } from '../_lib/api'
import { imprimirNaEtiquetadora } from '../_lib/qz'
import { ehEstacao, ehCelular, definirEstacao } from '../_lib/estacao'

/**
 * Roda em QUALQUER tela do e-Click Separação aberta no computador da etiquetadora:
 * a cada 4 s busca as etiquetas mandadas pelo celular e imprime pelo QZ Tray.
 */
export function EstacaoImpressao() {
  const [on, setOn] = useState(false)
  const [impressas, setImpressas] = useState(0)
  const [erro, setErro] = useState<string | null>(null)
  const ocupado = useRef(false)

  useEffect(() => {
    const ler = () => setOn(ehEstacao())
    ler()
    window.addEventListener('eclick-estacao', ler)
    window.addEventListener('storage', ler)
    return () => { window.removeEventListener('eclick-estacao', ler); window.removeEventListener('storage', ler) }
  }, [])

  useEffect(() => {
    if (!on) return
    const tick = async () => {
      if (ocupado.current) return
      ocupado.current = true
      try {
        const { jobs } = await fulfillmentApi.printJobsProximos()
        for (const j of jobs) {
          const r = await imprimirNaEtiquetadora(j.pdfBase64)
          await fulfillmentApi.printJobResultado(j.id, r.ok ? { ok: true, impressora: r.impressora } : { ok: false, erro: r.motivo })
          if (r.ok) { setImpressas((n) => n + 1); setErro(null) } else setErro(r.motivo)
        }
      } catch { /* sem rede: tenta no próximo ciclo */ }
      finally { ocupado.current = false }
    }
    void tick()
    const t = setInterval(() => { void tick() }, 4000)
    return () => clearInterval(t)
  }, [on])

  if (!on) return null
  return (
    <div className="fixed bottom-3 right-3 z-50 flex max-w-xs items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold shadow-lg"
      title="Este computador imprime as etiquetas mandadas pelo celular"
      style={{ background: erro ? '#2a0d0d' : '#0c2814', border: `1px solid ${erro ? '#EF444477' : '#4ADE5077'}`, color: erro ? '#f87171' : '#4ADE50' }}>
      <Printer size={14} className="shrink-0" />
      <span className="truncate">{erro ? `Estação: ${erro}` : `Estação de impressão ligada${impressas ? ` · ${impressas} impressa(s)` : ''}`}</span>
    </div>
  )
}

/** Liga/desliga "este computador é a estação de impressão" (tela Etiquetas). */
export function ToggleEstacao() {
  const [on, setOn] = useState(false)
  const [celular, setCelular] = useState(false)
  useEffect(() => { setOn(ehEstacao()); setCelular(ehCelular()) }, [])
  if (celular) return null
  return (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl p-3 text-sm" style={{ background: '#0c0c10', border: `1px solid ${on ? 'rgba(74,222,80,0.3)' : 'rgba(255,255,255,0.08)'}` }}>
      <input type="checkbox" checked={on} onChange={(e) => { setOn(e.target.checked); definirEstacao(e.target.checked) }} className="mt-0.5 h-4 w-4" />
      <span>
        <b style={{ color: on ? '#4ADE50' : '#fafafa' }}>Este computador é a estação de impressão</b>
        <span className="block text-xs" style={{ color: '#a1a1aa' }}>Imprime aqui as etiquetas mandadas pelo celular/app da bipagem. Deixe o e-Click Separação aberto e o QZ Tray ligado.</span>
      </span>
    </label>
  )
}

/** Código do PROGRAMA DE IMPRESSÃO (computador da etiquetadora, sem navegador). */
export function CodigoProgramaImpressao() {
  const [codigo, setCodigo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)
  async function gerar() {
    if (!window.confirm('Gerar um código novo? O programa de impressão que usa o código antigo para de funcionar até receber o novo.')) return
    setBusy(true); setErro(null)
    try { setCodigo((await fulfillmentApi.printAgentCodigo()).codigo) }
    catch (e) { setErro((e as Error).message) }
    finally { setBusy(false) }
  }
  return (
    <div className="rounded-2xl p-3 text-sm" style={{ background: '#0c0c10', border: '1px solid rgba(255,255,255,0.08)' }}>
      <b>Programa de impressão</b>
      <span className="block text-xs" style={{ color: '#a1a1aa' }}>Para o computador da etiquetadora imprimir as etiquetas do celular mesmo sem o e-Click aberto.</span>
      {!codigo && (
        <button disabled={busy} onClick={() => void gerar()} className="mt-2 rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50" style={{ background: '#18181b', color: '#00E5FF' }}>
          {busy ? 'Gerando…' : 'Gerar código do programa'}
        </button>
      )}
      {codigo && (
        <div className="mt-2 flex flex-col gap-2">
          <code className="block break-all rounded-lg p-2 text-[11px]" style={{ background: '#0a0a0e', color: '#fcd34d' }}>{codigo}</code>
          <button onClick={() => { void navigator.clipboard.writeText(codigo).then(() => setCopiado(true)) }} className="rounded-lg px-3 py-2 text-xs font-bold" style={{ background: '#00E5FF', color: '#04222a' }}>
            {copiado ? 'Copiado ✓' : 'Copiar código'}
          </button>
          <span className="text-[11px]" style={{ color: '#a1a1aa' }}>O código aparece só agora. Guarde ou use na instalação; se perder, gere outro.</span>
        </div>
      )}
      {erro && <span className="mt-2 block text-xs" style={{ color: '#f87171' }}>{erro}</span>}
    </div>
  )
}
