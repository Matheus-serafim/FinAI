import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { formatarCentavos } from '../utils/dinheiro.js'
import '../styles/contas.css'
import '../styles/relatorios.css'

const nomeMes = (mes) => mes.split('-').reverse().join('/')

// A largura da barra é proporcional ao maior valor do gráfico.
function Barra({ rotulo, valor, maximo, cor = 'var(--destaque)' }) {
  return (
    <div className="barra">
      <span>{rotulo}</span>
      <div><i style={{ width: `${(valor / maximo) * 100}%`, background: cor }} /></div>
      <strong>{formatarCentavos(valor)}</strong>
    </div>
  )
}

export default function Relatorios() {
  const [meses, setMeses] = useState(null)
  const [gastos, setGastos] = useState([])
  const [escolhido, setEscolhido] = useState('')
  const [erro, setErro] = useState('')

  useEffect(() => {
    Promise.all([
      supabase.from('relatorio_mensal').select('*').order('mes', { ascending: false }).limit(12),
      supabase.from('gastos_categoria').select('*').order('total', { ascending: false }),
    ]).then(([m, g]) => {
      const falha = m.error || g.error
      if (falha) return setErro(falha.message)
      setMeses(m.data)
      setGastos(g.data)
    })
  }, [])

  if (erro) return <p className="contas-erro" role="alert">{erro}</p>
  if (!meses) return <p>Carregando…</p>
  if (meses.length === 0) return <><h1>Relatórios</h1><p>Registre transações para ver os relatórios.</p></>

  const mes = escolhido || meses[0].mes
  const doMes = gastos.filter((g) => g.mes === mes)
  const maximo = Math.max(...meses.flatMap((m) => [m.receitas, m.despesas]))

  return (
    <>
      <h1>Relatórios</h1>
      <h2>Receitas e despesas por mês</h2>
      {meses.map((m) => (
        <section className="mes" key={m.mes}>
          <h3>{nomeMes(m.mes)}: resultado de {formatarCentavos(m.receitas - m.despesas)}</h3>
          <Barra rotulo="Receitas" valor={m.receitas} maximo={maximo} />
          <Barra rotulo="Despesas" valor={m.despesas} maximo={maximo} cor="#e8836b" />
        </section>
      ))}

      <h2>Gastos por categoria</h2>
      <div className="contas-form">
        <label>Mês
          <select value={mes} onChange={(e) => setEscolhido(e.target.value)}>
            {meses.map((m) => <option key={m.mes} value={m.mes}>{nomeMes(m.mes)}</option>)}
          </select>
        </label>
      </div>
      {doMes.length === 0 && <p>Nenhuma despesa neste mês.</p>}
      {doMes.map((g) => <Barra key={g.categoria} rotulo={g.categoria} valor={g.total} maximo={doMes[0].total} />)}
    </>
  )
}
