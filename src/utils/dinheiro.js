const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

// Recebe centavos (inteiro). null = ainda não há dados, diferente de R$ 0,00.
export function formatarCentavos(centavos) {
  return centavos == null ? '—' : moeda.format(centavos / 100)
}
