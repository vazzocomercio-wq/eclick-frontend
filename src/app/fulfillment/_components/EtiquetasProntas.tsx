'use client'

import { useCallback, useEffect, useState } from 'react'
import { Printer, Clock, AlertTriangle } from 'lucide-react'
import { fulfillmentApi, type NotaAguardando } from '../_lib/api'
import { NotaEtiquetaAuto } from './NotaEtiquetaAuto'

const WID_KEY = 'eclick_fulfillment_wid'

function hora(iso: string | null) {
  return iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—'
}

/**
 * Pedidos do ML já separados cuja nota ficou "em processamento" (instabilidade
 * ML/SEFAZ) depois que a tela da bipagem fechou. O servidor confere as notas a cada
 * 3 min; aqui aparece "Etiqueta pronta para imprimir" assim que a nota é autorizada.
 */
export function EtiquetasProntas() {
  const [lista, setLista] = useState<NotaAguardando[]>([])
  const [abrindo, setAbrindo] = useState<string | null>(null)

  const load = useCallback(async () => {
    try { setLista(await fulfillmentApi.notasMlAguardando(localStorage.getItem(WID_KEY) ?? undefined)) }
    catch { /* aviso é extra — sem ele a bipagem segue */ }
  }, [])
  useEffect(() => {
    void load()
    const t = setInterval(() => { void load() }, 60_000)
    return () => clearInterval(t)
  }, [load])

  const prontas = lista.filter((n) => n.nfStatus === 'autorizada')
  const pendentes = lista.filter((n) => n.nfStatus === 'pendente')
  const erros = lista.filter((n) => n.nfStatus === 'erro')
  if (!lista.length) return null

  const Linha = ({ n, cor, acao }: { n: NotaAguardando; cor: string; acao: string }) => (
    <li className="flex flex-col gap-2 rounded-xl p-2.5" style={{ background: '#0c0c10' }}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold">#{n.reference}{n.numero ? <span className="ml-1.5 font-normal" style={{ color: '#a1a1aa' }}>· NF {n.numero}</span> : null}</div>
          <div className="truncate text-xs" style={{ color: '#a1a1aa' }}>{n.cliente ?? 'Cliente'}{n.nfStatus === 'erro' && n.erro ? ` · ${n.erro}` : ''}</div>
        </div>
        {abrindo !== n.foId && (
          <button onClick={() => setAbrindo(n.foId)} className="min-h-10 shrink-0 rounded-lg px-3 text-xs font-bold" style={{ background: cor, color: '#06210d' }}>{acao}</button>
        )}
      </div>
      {abrindo === n.foId && <NotaEtiquetaAuto foId={n.foId} origem="bipagem" onPronto={() => { void load() }} />}
    </li>
  )

  return (
    <div className="flex flex-col gap-2">
      {prontas.length > 0 && (
        <section className="rounded-2xl p-3" style={{ background: '#0c2814', border: '1px solid #4ADE5077' }}>
          <div className="mb-2 flex items-center gap-2 text-sm font-bold" style={{ color: '#4ADE50' }}>
            <Printer size={16} /> Etiqueta pronta para imprimir ({prontas.length}) — nota autorizada
          </div>
          <ul className="flex flex-col gap-1.5">{prontas.map((n) => <Linha key={n.foId} n={n} cor="#4ADE50" acao="Imprimir etiqueta" />)}</ul>
        </section>
      )}
      {erros.length > 0 && (
        <section className="rounded-2xl p-3" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.4)' }}>
          <div className="mb-2 flex items-center gap-2 text-sm font-bold" style={{ color: '#f87171' }}>
            <AlertTriangle size={16} /> Nota com problema ({erros.length})
          </div>
          <ul className="flex flex-col gap-1.5">{erros.map((n) => <Linha key={n.foId} n={n} cor="#fcd34d" acao="Tentar de novo" />)}</ul>
        </section>
      )}
      {pendentes.length > 0 && (
        <div className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs" style={{ background: '#0c0c10', border: '1px solid rgba(255,255,255,0.08)', color: '#a1a1aa' }}>
          <Clock size={14} className="shrink-0" />
          <span><b style={{ color: '#fcd34d' }}>{pendentes.length} nota(s) em processamento no ML</b> ({pendentes.map((n) => `#${n.reference.slice(-6)}`).join(', ')}) — conferidas a cada 3 min, última às {hora(pendentes[0].conferidaEm)}. A etiqueta aparece aqui quando autorizar.</span>
        </div>
      )}
    </div>
  )
}
