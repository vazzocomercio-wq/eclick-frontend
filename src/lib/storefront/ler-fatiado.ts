/**
 * Lê o consumo de filamento de um arquivo JÁ FATIADO, direto no navegador.
 * O arquivo nunca sai do computador do cliente.
 *
 * Aceita:
 *  - .gcode.3mf / .3mf fatiado (Bambu Studio, OrcaSlicer): um zip com
 *    `Metadata/slice_info.config`, que traz gramas e cor de cada filamento.
 *  - .gcode (Bambu, Orca, PrusaSlicer, Cura): comentários do cabeçalho/rodapé.
 *
 * STL e 3MF sem fatiar não têm peso: devolve erro com orientação.
 */

export interface UsoFilamento {
  gramas:   number
  /** #RRGGBB, quando o fatiador informa. */
  cor:      string | null
  material: string | null
}

export class ErroArquivo extends Error {}

const SEM_PESO = 'Este arquivo ainda não foi fatiado. Abra no seu fatiador, fatie e exporte o arquivo pronto (.gcode.3mf ou .gcode), ou digite o peso da peça.'
const NAO_LI   = 'Não consegui ler este arquivo. Exporte de novo pelo fatiador ou digite o peso da peça.'

const num = (s: string | undefined) => Number((s ?? '').trim().replace(',', '.'))

function hex(s: string | null | undefined): string | null {
  const m = /^#?([0-9a-f]{6})/i.exec((s ?? '').trim())
  return m ? `#${m[1].toUpperCase()}` : null
}

/** slice_info.config: soma as placas, juntando filamentos de mesma cor e material. */
export function lerSliceInfo(xml: string): UsoFilamento[] {
  const mapa = new Map<string, UsoFilamento>()
  for (const [tag] of xml.matchAll(/<filament\s[^>]*>/g)) {
    const attr = (n: string) => new RegExp(`\\s${n}="([^"]*)"`).exec(tag)?.[1]
    const gramas = num(attr('used_g'))
    if (!(gramas > 0)) continue
    const cor = hex(attr('color'))
    const material = attr('type')?.trim() || null
    const chave = `${cor}|${material}`
    const atual = mapa.get(chave)
    if (atual) atual.gramas += gramas
    else mapa.set(chave, { gramas, cor, material })
  }
  return [...mapa.values()]
}

/** Comentários de um .gcode. Recebe só o começo e o fim do arquivo. */
export function lerGcode(txt: string): UsoFilamento[] {
  const campo = (re: RegExp) => re.exec(txt)?.[1]?.trim()
  const cores = (campo(/^; *filament_colou?r *= *(.+)$/m) ?? '').split(';')
  const tipos = (campo(/^; *filament_type *= *(.+)$/m) ?? '').split(';')

  // Bambu: "; total filament weight [g] : 10.2,3.1" + "; filament: 1,3" (posições usadas)
  const bambu = campo(/^; *total filament weight \[g\] *: *(.+)$/m)
  // Prusa/Orca: "; filament used [g] = 10.20, 0.00" (uma posição por extrusora)
  const prusa = campo(/^; *filament used \[g\] *= *(.+)$/m)
  const pesos = bambu ?? prusa
  if (pesos) {
    const usados = bambu ? campo(/^; *filament: *([\d, ]+)$/m)?.split(',').map(n => Number(n) - 1) : undefined
    return pesos.split(',').map((g, i) => {
      const pos = usados?.[i] ?? i
      return { gramas: num(g), cor: hex(cores[pos]), material: tipos[pos]?.trim() || null }
    }).filter(u => u.gramas > 0)
  }

  // Cura: ";Filament used: 1.234m, 0.5m" — só comprimento; converte por 1,75 mm e 1,24 g/cm³
  const cura = campo(/^;Filament used: *(.+)$/m)
  if (cura) {
    const gPorMetro = Math.PI * 0.0875 ** 2 * 100 * 1.24
    return cura.split(',')
      .map(m => ({ gramas: num(m.replace(/m\s*$/, '')) * gPorMetro, cor: null, material: null }))
      .filter(u => u.gramas > 0)
  }
  return []
}

/** Extrai um arquivo pequeno de dentro de um zip sem carregar o zip inteiro. */
async function extrairDoZip(arq: Blob, nome: string): Promise<string | null> {
  const ler = async (ini: number, fim: number) => new DataView(await arq.slice(ini, fim).arrayBuffer())
  const iniCauda = Math.max(0, arq.size - 65_557)
  const cauda = await ler(iniCauda, arq.size)
  let p = cauda.byteLength - 22
  while (p >= 0 && cauda.getUint32(p, true) !== 0x06054b50) p--
  if (p < 0) throw new ErroArquivo(NAO_LI)

  const tam = cauda.getUint32(p + 12, true)
  const ini = cauda.getUint32(p + 16, true)
  const dir = await ler(ini, ini + tam)
  const dec = new TextDecoder()
  for (let o = 0; o + 46 <= dir.byteLength && dir.getUint32(o, true) === 0x02014b50;) {
    const metodo = dir.getUint16(o + 10, true)
    const comp   = dir.getUint32(o + 20, true)
    const nNome  = dir.getUint16(o + 28, true)
    const local  = dir.getUint32(o + 42, true)
    const este   = dec.decode(new Uint8Array(dir.buffer, o + 46, nNome))
    if (este === nome) {
      const cab = await ler(local, local + 30)
      const dados = local + 30 + cab.getUint16(26, true) + cab.getUint16(28, true)
      const bruto = arq.slice(dados, dados + comp)
      if (metodo === 0) return bruto.text()
      if (metodo !== 8) throw new ErroArquivo(NAO_LI)
      return new Response(bruto.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()
    }
    o += 46 + nNome + dir.getUint16(o + 30, true) + dir.getUint16(o + 32, true)
  }
  return null
}

export async function lerArquivoFatiado(arq: File): Promise<UsoFilamento[]> {
  const nome = arq.name.toLowerCase()
  if (/\.(stl|obj|step|stp)$/.test(nome)) throw new ErroArquivo(SEM_PESO)
  let usos: UsoFilamento[]
  try {
    if (nome.endsWith('.3mf')) {
      const xml = await extrairDoZip(arq, 'Metadata/slice_info.config')
      usos = xml ? lerSliceInfo(xml) : []
    } else if (/\.(gcode|gco|g)$/.test(nome)) {
      const parte = 512 * 1024
      const txt = arq.size <= parte * 2
        ? await arq.text()
        : `${await arq.slice(0, parte).text()}\n${await arq.slice(arq.size - parte).text()}`
      usos = lerGcode(txt)
    } else {
      throw new ErroArquivo('Envie o arquivo fatiado: .gcode.3mf ou .gcode.')
    }
  } catch (e) {
    if (e instanceof ErroArquivo) throw e
    throw new ErroArquivo(NAO_LI)
  }
  if (usos.length === 0) throw new ErroArquivo(SEM_PESO)
  return usos
}
