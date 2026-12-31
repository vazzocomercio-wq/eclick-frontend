/** Loja aberta no painel quando a empresa tem mais de uma. Vazio = principal. */
const CHAVE = 'eclick.loja'

export function lojaSelecionada(): string | null {
  try { return window.localStorage.getItem(CHAVE) } catch { return null }
}

export function selecionarLoja(id: string | null): void {
  try {
    if (id) window.localStorage.setItem(CHAVE, id)
    else window.localStorage.removeItem(CHAVE)
  } catch { /* navegador sem armazenamento: fica na principal */ }
}

/** Cabeçalho das rotas `/store/config*`. Some quando é a loja principal. */
export function cabecalhoLoja(): Record<string, string> {
  const id = lojaSelecionada()
  return id ? { 'x-store-id': id } : {}
}
