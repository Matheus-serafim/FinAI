import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { formatarCentavos, reaisParaCentavos } from '../utils/dinheiro.js'
import '../styles/contas.css'

const categorias = {
  despesa: ['Alimentação', 'Transporte', 'Moradia', 'Saúde', 'Educação', 'Lazer', 'Assinaturas', 'Compras', 'Outros'],
  receita: ['Salário', 'Serviços', 'Trabalhos extras', 'Outros recebimentos'],
}
const formas = ['Pix', 'Débito', 'Dinheiro', 'Transferência', 'Boleto']
const hoje = () => new Date().toLocaleDateString('en-CA') // AAAA-MM-DD no fuso local
const opcoes = (lista) => lista.map((item) => <option key={item}>{item}</option>)

export default function Transacoes() {
  const [contas, setContas] = useState([])
  const [lista, setLista] = useState(null)
  const [tipo, setTipo] = useState('despesa')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function carregar() {
    const [c, t] = await Promise.all([
      supabase.from('contas').select('id, nome').order('criado_em'),
      supabase.from('transacoes').select('*').order('data', { ascending: false }),
    ])
    const falha = c.error || t.error
    if (falha) return setErro(`Não foi possível carregar: ${falha.message}`)
    setContas(c.data)
    setLista(t.data)
  }

  useEffect(() => { carregar() }, [])

  async function adicionar(evento) {
    evento.preventDefault()
    const formulario = evento.currentTarget
    const dados = Object.fromEntries(new FormData(formulario))
    const { valor, ...campos } = dados
    const centavos = reaisParaCentavos(valor)
    if (!campos.descricao.trim()) return setErro('Informe a descrição.')
    if (centavos === null || centavos <= 0) return setErro('Valor inválido. Exemplo: 35,90')

    setErro('')
    setSalvando(true)
    const { error } = await supabase.from('transacoes')
      .insert({ ...campos, tipo, valor_centavos: centavos })
    setSalvando(false)
    if (error) return setErro(`Não foi possível salvar: ${error.message}`)
    formulario.reset()
    carregar()
  }

  async function excluir(item) {
    if (!window.confirm(`Excluir "${item.descricao}"?`)) return
    const { error } = await supabase.from('transacoes').delete().eq('id', item.id)
    if (error) return setErro(`Não foi possível excluir: ${error.message}`)
    carregar()
  }

  return (
    <>
      <h1>Transações</h1>
      <form className="contas-form" onSubmit={adicionar}>
        <label>Tipo
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="despesa">Despesa</option>
            <option value="receita">Receita</option>
          </select>
        </label>
        <label>Descrição<input name="descricao" required /></label>
        <label>Valor<input name="valor" inputMode="decimal" placeholder="0,00" required /></label>
        <label>Categoria<select name="categoria">{opcoes(categorias[tipo])}</select></label>
        <label>Data<input name="data" type="date" defaultValue={hoje()} max={hoje()} required /></label>
        <label>Forma<select name="forma_pagamento">{opcoes(formas)}</select></label>
        <label>Conta
          <select name="conta_id" required>
            {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        <label>Observações<input name="observacoes" /></label>
        <button disabled={salvando || contas.length === 0}>{salvando ? 'Salvando…' : 'Adicionar'}</button>
      </form>
      {erro && <p className="contas-erro" role="alert">{erro}</p>}
      {lista === null ? <p>{erro ? '' : 'Carregando…'}</p>
        : lista.length === 0 ? <p>Nenhuma transação registrada.</p>
        : (
          <ul className="contas-lista">
            {lista.map((item) => (
              <li key={item.id}>
                <span>{item.descricao}<br /><small>{item.data.split('-').reverse().join('/')}, {item.categoria}</small></span>
                <strong>{item.tipo === 'despesa' ? '−' : '+'} {formatarCentavos(item.valor_centavos)}</strong>
                <button onClick={() => excluir(item)}>Excluir</button>
              </li>
            ))}
          </ul>
        )}
    </>
  )
}
