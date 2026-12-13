import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { formatarCentavos, reaisParaCentavos } from '../utils/dinheiro.js'
import '../styles/contas.css'

export default function Contas() {
  const [contas, setContas] = useState(null) // null = carregando
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function carregar() {
    const { data, error } = await supabase.from('contas').select('*').order('criado_em')
    if (error) return setErro(`Não foi possível carregar: ${error.message}`)
    setContas(data)
  }

  useEffect(() => { carregar() }, [])

  async function adicionar(evento) {
    evento.preventDefault()
    const formulario = evento.currentTarget
    const dados = new FormData(formulario)
    const nome = dados.get('nome').trim()
    const centavos = reaisParaCentavos(dados.get('saldo'))
    if (!nome) return setErro('Informe o nome da conta.')
    if (centavos === null) return setErro('Saldo inválido. Exemplo: 1.250,90')

    setErro('')
    setSalvando(true)
    const { error } = await supabase.from('contas')
      .insert({ nome, saldo_inicial_centavos: centavos })
    setSalvando(false)
    if (error) return setErro(`Não foi possível salvar: ${error.message}`)
    formulario.reset()
    carregar()
  }

  async function excluir(conta) {
    if (!window.confirm(`Excluir a conta "${conta.nome}"?`)) return
    const { error } = await supabase.from('contas').delete().eq('id', conta.id)
    if (error) return setErro(`Não foi possível excluir: ${error.message}`)
    carregar()
  }

  return (
    <>
      <h1>Configurações</h1>
      <h2>Minhas contas</h2>
      <form className="contas-form" onSubmit={adicionar}>
        <label>Nome<input name="nome" placeholder="Ex.: Carteira" required /></label>
        <label>Saldo inicial<input name="saldo" inputMode="decimal" placeholder="0,00" required /></label>
        <button disabled={salvando}>{salvando ? 'Salvando…' : 'Adicionar conta'}</button>
      </form>
      {erro && <p className="contas-erro" role="alert">{erro}</p>}
      {contas === null ? <p>{erro ? '' : 'Carregando…'}</p>
        : contas.length === 0 ? <p>Nenhuma conta cadastrada. Adicione a primeira acima.</p>
        : (
          <ul className="contas-lista">
            {contas.map((conta) => (
              <li key={conta.id}>
                <span>{conta.nome}</span>
                <strong>{formatarCentavos(conta.saldo_inicial_centavos)}</strong>
                <button onClick={() => excluir(conta)}>Excluir</button>
              </li>
            ))}
          </ul>
        )}
    </>
  )
}
