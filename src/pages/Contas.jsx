import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { formatarCentavos, reaisParaCentavos } from '../utils/dinheiro.js'
import '../styles/contas.css'

export default function Contas() {
  const [contas, setContas] = useState(null) // null = carregando
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  const [transferencias, setTransferencias] = useState([])

  const [guardadas, setGuardadas] = useState([])

  async function carregar() {
    const g = await supabase.from('contas').select('id').eq('guardado', true)
    if (g.error) return setErro(g.error.message)
    setGuardadas(g.data.map((c) => c.id))
    const t = await supabase.from('transferencias').select('*').order('data', { ascending: false })
    if (t.error) return setErro(`Não foi possível carregar: ${t.error.message}`)
    setTransferencias(t.data)
    const { data, error } = await supabase.from('contas_saldos').select('*').order('criado_em')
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

  async function transferir(evento) {
    evento.preventDefault()
    const formulario = evento.currentTarget
    const { valor, ...campos } = Object.fromEntries(new FormData(formulario))
    const centavos = reaisParaCentavos(valor)
    if (!(centavos > 0)) return setErro('Valor inválido. Exemplo: 100,00')
    if (campos.origem_id === campos.destino_id) return setErro('Escolha contas diferentes.')
    setErro('')
    setSalvando(true)
    const { error } = await supabase.from('transferencias').insert({ ...campos, valor_centavos: centavos })
    setSalvando(false)
    if (error) return setErro(`Não foi possível transferir: ${error.message}`)
    formulario.reset()
    carregar()
  }

  async function desfazer(id) {
    if (!window.confirm('Excluir esta transferência?')) return
    const { error } = await supabase.from('transferencias').delete().eq('id', id)
    if (error) return setErro(error.message)
    carregar()
  }

  const nomeConta = (id) => contas?.find((c) => c.id === id)?.nome
  const opcoes = contas?.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)

  async function marcar(conta, guardado) {
    const { error } = await supabase.from('contas').update({ guardado }).eq('id', conta.id)
    if (error) return setErro(error.message)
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
                <label>
                  <input type="checkbox" checked={guardadas.includes(conta.id)}
                    onChange={(e) => marcar(conta, e.target.checked)} /> Caixinha
                </label>
                <strong>{formatarCentavos(conta.saldo_atual_centavos)}</strong>
                <button onClick={() => excluir(conta)}>Excluir</button>
              </li>
            ))}
          </ul>
        )}

      {contas?.length > 1 && (
        <>
          <h2>Transferir entre contas</h2>
          <form className="contas-form" onSubmit={transferir}>
            <label>De<select name="origem_id">{opcoes}</select></label>
            <label>Para<select name="destino_id" defaultValue={contas[1].id}>{opcoes}</select></label>
            <label>Valor<input name="valor" inputMode="decimal" required /></label>
            <button disabled={salvando}>Transferir</button>
          </form>
        </>
      )}
      <ul className="contas-lista">
        {transferencias.map((t) => (
          <li key={t.id}>
            <span>{nomeConta(t.origem_id)} → {nomeConta(t.destino_id)}, {t.data.split('-').reverse().join('/')}</span>
            <strong>{formatarCentavos(t.valor_centavos)}</strong>
            <button onClick={() => desfazer(t.id)}>Excluir</button>
          </li>
        ))}
      </ul>
    </>
  )
}
