/**
 * Compra pela peça: transforma gramas de impressão em rolos do catálogo.
 * Funções puras, sem React. Vale para qualquer loja que venda filamento:
 * reconhece o produto pelos atributos do cadastro (material, cor, peso líquido).
 */

import type { StorefrontProduct } from './data'

export interface Filamento {
  id:         string
  nome:       string
  material:   string
  acabamento: string
  cor:        string
  /** Uma ou mais cores (dual/tricolor/gradiente). */
  hexes:      string[]
  gramasRolo: number
  preco:      number
  estoque:    number
  imagem?:    string
}

/** `semPreco`: loja só de atacado, aceita produto sem preço (vira 0). */
export function paraFilamento(p: StorefrontProduct, semPreco = false): Filamento | null {
  const a = (p.attributes ?? {}) as Record<string, unknown>
  const texto = (k: string) => String(a[k] ?? '').trim()
  const gramasRolo = Number(texto('peso_liquido_g').replace(',', '.'))
  const material = texto('material')
  const cor = texto('cor')
  const preco = Number(p.effective_price ?? p.price ?? 0)
  if (!material || !cor || !texto('diametro_mm') || !(gramasRolo > 0) || !(preco > 0 || semPreco)) return null
  return {
    id: p.id, nome: p.name, material, cor, gramasRolo, preco,
    acabamento: texto('acabamento'),
    hexes:      texto('cor_hex').match(/#[0-9a-f]{6}/gi) ?? [],
    estoque:    Math.max(0, Math.floor(Number(p.stock ?? 0))),
    imagem:     p.photo_urls?.[0],
  }
}

function lab(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92
  })
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047)
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b)
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

/** Família do material: "PLA Silk", "PLA-CF" → "PLA". */
const familia = (m: string) => m.toUpperCase().match(/PETG|PLA|ABS|ASA|TPU|PC|PA/)?.[0] ?? m.toUpperCase()

/** Filamento de cor lisa mais parecido, sem trocar o material. null = não há esse material. */
export function sugerir(lista: Filamento[], cor: string | null, material: string | null): Filamento | null {
  const servem = material ? lista.filter(f => familia(f.material) === familia(material)) : lista
  if (servem.length === 0) return null
  if (!cor) return servem[0]
  const alvo = lab(cor)
  let melhor: Filamento | null = null
  let menor = Infinity
  for (const f of servem) {
    if (f.hexes.length !== 1) continue
    const c = lab(f.hexes[0])
    const d = Math.hypot(c[0] - alvo[0], c[1] - alvo[1], c[2] - alvo[2])
    if (d < menor) { menor = d; melhor = f }
  }
  return melhor ?? servem[0]
}

export interface LinhaPeca { gramas: number; filamentoId: string | null }
export interface ItemCompra {
  filamento: Filamento
  gramas:    number
  rolos:     number
  sobra:     number
  /** Rolos que o estoque atual não cobre. */
  faltam:    number
}
export interface Resultado {
  itens:         ItemCompra[]
  total:         number
  /** Custo do filamento gasto em 1 cópia (só o que usa, não o rolo inteiro). */
  custoPorCopia: number
}

/** Linhas com o mesmo filamento dividem os mesmos rolos. */
export function calcular(linhas: LinhaPeca[], copias: number, perdaPct: number, lista: Filamento[]): Resultado {
  const n = Math.max(1, Math.floor(copias) || 1)
  const fator = 1 + Math.min(50, Math.max(0, perdaPct || 0)) / 100
  const gramas = new Map<string, number>()
  for (const l of linhas) {
    if (l.filamentoId && l.gramas > 0) gramas.set(l.filamentoId, (gramas.get(l.filamentoId) ?? 0) + l.gramas * n * fator)
  }
  const itens: ItemCompra[] = []
  for (const [id, g] of gramas) {
    const filamento = lista.find(f => f.id === id)
    if (!filamento) continue
    const rolos = Math.ceil(g / filamento.gramasRolo - 1e-9)
    itens.push({ filamento, gramas: g, rolos, sobra: rolos * filamento.gramasRolo - g, faltam: Math.max(0, rolos - filamento.estoque) })
  }
  return {
    itens,
    total:         itens.reduce((s, i) => s + i.rolos * i.filamento.preco, 0),
    custoPorCopia: itens.reduce((s, i) => s + (i.gramas / i.filamento.gramasRolo) * i.filamento.preco, 0) / n,
  }
}
