const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

// Recebe centavos (inteiro). null = ainda não há dados, diferente de R$ 0,00.
export function formatarCentavos(centavos) {
  return centavos == null ? '—' : moeda.format(centavos / 100)
}

// "1.250,90" -> 125090. Devolve null se o texto não for um valor válido.
export function reaisParaCentavos(texto) {
  const limpo = texto.trim()
  if (!/^-?(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(limpo)) return null
  return Math.round(Number(limpo.replaceAll('.', '').replace(',', '.')) * 100)
}
