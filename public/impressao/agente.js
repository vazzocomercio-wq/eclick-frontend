/**
 * e-Click — PROGRAMA DE IMPRESSÃO DE ETIQUETAS
 *
 * Roda escondido no computador ligado na etiquetadora. A cada 4 s busca no
 * e-Click as etiquetas mandadas pelo celular/app da bipagem e imprime pelo
 * QZ Tray (mesmo jeito da tela Etiquetas: PDF rasterizado 100×150 mm, P&B).
 *
 * config.json (mesma pasta):
 *   { "codigo": "eca_...",            ← gerado na tela Etiquetas do e-Click
 *     "impressora": "Itiquetadora",   ← opcional (sem ela acha a etiquetadora)
 *     "api": "https://eclick-backend-production-2a87.up.railway.app" }  ← opcional
 *
 * node agente.js            → roda (fica em loop)
 * node agente.js --teste    → confere código, QZ Tray e impressoras e sai
 * node agente.js --certificado → grava override.crt (certificado do e-Click p/ o QZ Tray) e sai
 */
'use strict'
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const WebSocket = require('ws')
const qz = require('qz-tray')

const DIR = __dirname
// o PowerShell grava UTF-8 com BOM — o JSON.parse não aceita
const CFG = JSON.parse(fs.readFileSync(path.join(DIR, 'config.json'), 'utf8').replace(/^\uFEFF/, ''))
const API = (CFG.api || 'https://eclick-backend-production-2a87.up.railway.app').replace(/\/$/, '')
const H = { 'x-print-agent': CFG.codigo, 'content-type': 'application/json' }
const LOG = path.join(DIR, 'agente.log')
const INTERVALO = 4000

function log(msg) {
  const linha = `${new Date().toISOString()} ${msg}\n`
  process.stdout.write(linha)
  try {
    if (fs.existsSync(LOG) && fs.statSync(LOG).size > 2 * 1024 * 1024) fs.renameSync(LOG, LOG + '.1')
    fs.appendFileSync(LOG, linha)
  } catch { /* log é extra */ }
}

async function api(caminho, init) {
  const r = await fetch(API + '/fulfillment/print-agent' + caminho, { ...init, headers: { ...H, ...(init && init.headers) } })
  const txt = await r.text()
  let j = null
  try { j = JSON.parse(txt) } catch { /* não-JSON */ }
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${(j && j.message) || txt.slice(0, 200)}`)
  return j
}

// ── QZ Tray (assinado com o certificado do e-Click → sem "Allow") ─────────
qz.api.setWebSocketType(WebSocket)
qz.api.setPromiseType((resolver) => new Promise(resolver))
qz.api.setSha256Type((data) => crypto.createHash('sha256').update(data).digest('hex'))
qz.security.setCertificatePromise((resolve, reject) => {
  api('/qz/certificado').then((j) => resolve(j.certificate), reject)
})
qz.security.setSignatureAlgorithm('SHA512')
qz.security.setSignaturePromise((toSign) => (resolve, reject) => {
  api('/qz/assinar', { method: 'POST', body: JSON.stringify({ toSign }) }).then((j) => resolve(j.signature), reject)
})

async function conectarQz() {
  if (qz.websocket.isActive()) return
  // porta sem TLS (8182/8283…): o Node não confia no certificado local do QZ
  await qz.websocket.connect({ usingSecure: false, retries: 3, delay: 2 })
}

let impressoraAchada = null
async function impressora() {
  if (CFG.impressora) return CFG.impressora
  if (impressoraAchada) return impressoraAchada
  const r = await qz.printers.find()
  const nomes = Array.isArray(r) ? r : [r]
  impressoraAchada = nomes.find((n) => /etiq|itiq|label|zebra|elgin|argox|tsc|zjiang|xprinter|4bar/i.test(n)) || null
  if (!impressoraAchada) throw new Error(`não achei a etiquetadora. Impressoras: ${nomes.join(', ')} — ponha "impressora" no config.json`)
  return impressoraAchada
}

async function imprimir(pdfBase64) {
  await conectarQz()
  const imp = await impressora()
  const config = qz.configs.create(imp, {
    size: { width: 100, height: 150 }, units: 'mm', margins: 0,
    colorType: 'blackwhite', scaleContent: true, rasterize: true, interpolation: 'nearest-neighbor',
  })
  await qz.print(config, [{ type: 'pixel', format: 'pdf', flavor: 'base64', data: pdfBase64 }])
  return imp
}

// ── modos ────────────────────────────────────────────────────────────────
async function teste() {
  const j = await api('/qz/certificado')
  log(`código OK (certificado do e-Click recebido, ${j.certificate.length} chars)`)
  await conectarQz()
  const r = await qz.printers.find()
  log(`QZ Tray OK. Impressoras: ${(Array.isArray(r) ? r : [r]).join(' | ')}`)
  log(`etiquetadora usada: ${await impressora()}`)
  await qz.websocket.disconnect()
}

async function certificado() {
  const j = await api('/qz/certificado')
  fs.writeFileSync(path.join(DIR, 'override.crt'), j.certificate)
  log(`override.crt gravado em ${path.join(DIR, 'override.crt')}`)
}

let ocupado = false
let ultimoErroRede = ''
async function ciclo() {
  if (ocupado) return
  ocupado = true
  try {
    const { jobs } = await api('/jobs')
    ultimoErroRede = ''
    for (const job of jobs || []) {
      try {
        const imp = await imprimir(job.pdfBase64)
        await api(`/jobs/${job.id}/resultado`, { method: 'POST', body: JSON.stringify({ ok: true, impressora: imp }) })
        log(`impressa pedido=${job.reference || '?'} job=${job.id.slice(0, 8)} em ${imp}`)
      } catch (e) {
        const erro = (e && e.message) || String(e)
        log(`ERRO pedido=${job.reference || '?'} job=${job.id.slice(0, 8)}: ${erro}`)
        try { if (qz.websocket.isActive()) await qz.websocket.disconnect() } catch { /* reconecta no próximo */ }
        await api(`/jobs/${job.id}/resultado`, { method: 'POST', body: JSON.stringify({ ok: false, erro }) }).catch(() => {})
      }
    }
  } catch (e) {
    const m = (e && e.message) || String(e)
    if (m !== ultimoErroRede) log(`sem acesso ao e-Click: ${m}`)
    ultimoErroRede = m
  } finally {
    ocupado = false
  }
}

async function main() {
  if (!CFG.codigo) throw new Error('config.json sem "codigo" (gere na tela Etiquetas do e-Click)')
  if (process.argv.includes('--teste')) return teste()
  if (process.argv.includes('--certificado')) return certificado()
  log(`programa de impressão iniciado (api ${API})`)
  await ciclo()
  setInterval(() => { void ciclo() }, INTERVALO)
}

process.on('unhandledRejection', (e) => log(`erro não tratado: ${(e && e.message) || e}`))
main().catch((e) => { log(`FALHA: ${(e && e.message) || e}`); process.exitCode = 1 })
