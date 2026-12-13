import { useEffect, useState } from 'react'
import Painel from '../components/Painel.jsx'
import { supabase } from '../lib/supabase.js'
import { formatarCentavos } from '../utils/dinheiro.js'
import '../styles/dashboard.css'

export default function Dashboard() {
  const [resumo, setResumo] = useState(null)
  const [periodo, setPeriodo] = useState('mes')
  const [erro, setErro] = useState('')
  const [proximas, setProximas] = useState([])
  const [guardado, setGuardado] = useState(null)

  useEffect(() => {
    supabase.rpc('total_guardado').then(({ data, error }) => {
      if (error) setErro(error.message)
      else setGuardado(data)
    })
  }, [])

  useEffect(() => {
    const inicio_mes = `${new Date().toLocaleDateString('en-CA').slice(0, 7)}-01`
    supabase.rpc('resumo_financeiro', { inicio_mes }).single().then(({ data, error }) => {
      if (error) setErro(`Não foi possível carregar o resumo: ${error.message}`)
      else setResumo(data)
    })
  }, [])

  useEffect(() => {
    const limite = new Date()
    limite.setDate(limite.getDate() + 7)
    supabase.from('compromissos_situacao').select('*').neq('situacao', 'Paga')
      .lte('vencimento', limite.toLocaleDateString('en-CA')).order('vencimento')
      .then(({ data, error }) => {
        if (error) setErro(error.message)
        else setProximas(data)
      })
  }, [])

  const mes = periodo === 'mes'
  const receitas = mes ? resumo?.receitas_mes : resumo?.receitas_total
  const despesas = mes ? resumo?.despesas_mes : resumo?.despesas_total
  const economia = resumo && resumo.receitas_total - resumo.despesas_total

  return (
    <>
      <h1>Dashboard</h1>
      {erro && <p role="alert">{erro}</p>}
      <section className="saldo">
        <h2>Saldo disponível</h2>
        <p className="valor">{formatarCentavos(resumo && guardado !== null ? resumo.saldo - guardado : null)}</p>
        <p>Guardado em caixinhas: <strong>{formatarCentavos(guardado)}</strong></p>
        <div className="periodo" role="group" aria-label="Período">
          <button aria-pressed={mes} onClick={() => setPeriodo('mes')}>Este mês</button>
          <button aria-pressed={!mes} onClick={() => setPeriodo('tudo')}>Tudo</button>
        </div>
        <dl>
          <div><dt>Receitas</dt><dd>{formatarCentavos(receitas)}</dd></div>
          <div><dt>Despesas</dt><dd>{formatarCentavos(despesas)}</dd></div>
          <div><dt>Economia acumulada</dt><dd>{formatarCentavos(economia)}</dd></div>
        </dl>
      </section>
      <div className="grade">
        <section className="painel">
          <h2>Contas próximas do vencimento</h2>
          {proximas.length === 0 && <p>Nada vencendo nos próximos 7 dias.</p>}
          {proximas.map((c) => (
            <p key={c.id}>{c.descricao}: {formatarCentavos(c.valor_centavos)}, {c.vencimento.split('-').reverse().join('/')} ({c.situacao})</p>
          ))}
        </section>
        <Painel titulo="Faturas abertas" vazio="Disponível na etapa de cartões." />
        <Painel titulo="Evolução mensal" vazio="Disponível na etapa de relatórios." />
        <Painel titulo="Gastos por categoria" vazio="Disponível na etapa de relatórios." />
        <Painel titulo="Alertas da IA" vazio="Disponível na etapa do assistente." />
      </div>
    </>
  )
}
