import Painel from '../components/Painel.jsx'
import { formatarCentavos } from '../utils/dinheiro.js'

// Virá do backend. Até lá, null (nenhum valor inventado).
const resumo = { saldo: null, receitas: null, despesas: null, economia: null }

export default function Dashboard() {
  return (
    <>
      <h1>Dashboard</h1>
      <section className="saldo">
        <h2>Saldo disponível</h2>
        <p className="valor">{formatarCentavos(resumo.saldo)}</p>
        <dl>
          <div><dt>Receitas do mês</dt><dd>{formatarCentavos(resumo.receitas)}</dd></div>
          <div><dt>Despesas do mês</dt><dd>{formatarCentavos(resumo.despesas)}</dd></div>
          <div><dt>Economia acumulada</dt><dd>{formatarCentavos(resumo.economia)}</dd></div>
        </dl>
      </section>
      <div className="grade">
        <Painel titulo="Contas próximas do vencimento" vazio="Cadastre um compromisso para ver os vencimentos aqui." />
        <Painel titulo="Faturas abertas" vazio="Cadastre um cartão para acompanhar as faturas." />
        <Painel titulo="Evolução mensal" vazio="O gráfico aparece depois dos primeiros lançamentos." />
        <Painel titulo="Gastos por categoria" vazio="Registre despesas para ver a divisão." />
        <Painel titulo="Alertas da IA" vazio="As recomendações usarão apenas seus dados registrados." />
      </div>
    </>
  )
}
