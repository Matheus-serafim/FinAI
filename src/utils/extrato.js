const centavos = (texto) => Math.round(Number(texto.replace(',', '.')) * 100)

function montar(id_externo, data, valor, descricao) {
  const v = centavos(valor)
  return { id_externo, data, tipo: v < 0 ? 'despesa' : 'receita', valor_centavos: Math.abs(v), descricao: descricao.trim() || 'Sem descrição' }
}

function lerOfx(texto) {
  return texto.split('<STMTTRN>').slice(1).map((bloco) => {
    const campo = (nome) => bloco.match(new RegExp(`<${nome}>([^<\r\n]*)`))?.[1].trim() ?? ''
    const d = campo('DTPOSTED')
    return montar(campo('FITID'), `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, campo('TRNAMT'), campo('MEMO'))
  })
}

// CSV da conta Nubank: Data,Valor,Identificador,Descrição
function lerCsv(texto) {
  const [cabecalho, ...linhas] = texto.trim().split(/\r?\n/)
  if (!cabecalho.includes('Identificador')) throw new Error('Este não parece o CSV da conta Nubank.')
  return linhas.map((linha) => {
    const [data, valor, id, ...resto] = linha.split(',')
    return montar(id, data.split('/').reverse().join('-'), valor, resto.join(',').replace(/^"|"$/g, ''))
  })
}

export function lerExtrato(texto) {
  const itens = texto.includes('<STMTTRN>') ? lerOfx(texto) : lerCsv(texto)
  const valido = (i) => i.id_externo && /^\d{4}-\d{2}-\d{2}$/.test(i.data) && i.valor_centavos > 0
  if (!itens.length || !itens.every(valido)) throw new Error('Não consegui ler todos os lançamentos do arquivo.')
  return itens
}
