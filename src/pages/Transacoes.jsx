import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { formatarCentavos, reaisParaCentavos } from '../utils/dinheiro.js'
import Importar from '../components/Importar.jsx'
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

  const [editando, setEditando] = useState(null)
  const [filtro, setFiltro] = useState({ mes: '', tipo: '', categoria: '', forma_pagamento: '' })

  const filtrar = (evento) => setFiltro({ ...filtro, [evento.target.name]: evento.target.value })
  const visiveis = lista?.filter((item) =>
    (!filtro.mes || item.data.startsWith(filtro.mes))
    && ['tipo', 'categoria', 'forma_pagamento'].every((campo) => !filtro[campo] || item[campo] === filtro[campo]))

  function editar(item) {
    setTipo(item?.tipo ?? 'despesa')
    setEditando(item)
    setErro('')
    window.scrollTo({ top: 0 })
  }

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
    const registro = { ...campos, tipo, valor_centavos: centavos }
    const tabela = supabase.from('transacoes')
    const { error } = await (editando ? tabela.update(registro).eq('id', editando.id) : tabela.insert(registro))
    setSalvando(false)
    if (error) return setErro(`Não foi possível salvar: ${error.message}`)
    if (editando) editar(null)
    else formulario.reset()
    carregar()
  }

  async function excluir(item) {
    if (!window.confirm(`Excluir "${item.descricao}"?`)) return
    const { error } = await supabase.from('transacoes').delete().eq('id', item.id)
    if (error) return setErro(`Não foi possível excluir: ${error.message}`)
    if (editando?.id === item.id) editar(null)
    carregar()
  }

  return (
    <>
      <h1>Transações</h1>
      <Importar contas={contas} existentes={lista ?? []} categorias={categorias} aoImportar={carregar} />
      {editando && <h2>Editando: {editando.descricao}</h2>}
      {/* a key recria o formulário, carregando os valores do item editado */}
      <form className="contas-form" onSubmit={adicionar} key={editando?.id ?? 'novo'}>
        <label>Tipo
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="despesa">Despesa</option>
            <option value="receita">Receita</option>
          </select>
        </label>
        <label>Descrição<input name="descricao" defaultValue={editando?.descricao} required /></label>
        <label>Valor<input name="valor" inputMode="decimal" placeholder="0,00" defaultValue={editando && (editando.valor_centavos / 100).toFixed(2).replace('.', ',')} required /></label>
        <label>Categoria<select name="categoria" defaultValue={editando?.categoria}>{opcoes(categorias[tipo])}</select></label>
        <label>Data<input name="data" type="date" defaultValue={editando?.data ?? hoje()} max={hoje()} required /></label>
        <label>Forma<select name="forma_pagamento" defaultValue={editando?.forma_pagamento}>{opcoes(formas)}</select></label>
        <label>Conta
          <select name="conta_id" defaultValue={editando?.conta_id} required>
            {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        <label>Observações<input name="observacoes" defaultValue={editando?.observacoes ?? ''} /></label>
        <button disabled={salvando || contas.length === 0}>{salvando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Adicionar'}</button>
        {editando && <button type="button" onClick={() => editar(null)}>Cancelar</button>}
      </form>
      {erro && <p className="contas-erro" role="alert">{erro}</p>}
      <h2>Filtrar</h2>
      <div className="contas-form">
        <label>Mês<input name="mes" type="month" value={filtro.mes} onChange={filtrar} /></label>
        <label>Tipo
          <select name="tipo" value={filtro.tipo} onChange={filtrar}>
            <option value="">Todos</option><option value="despesa">Despesa</option><option value="receita">Receita</option>
          </select>
        </label>
        <label>Categoria
          <select name="categoria" value={filtro.categoria} onChange={filtrar}>
            <option value="">Todas</option>{opcoes([...categorias.despesa, ...categorias.receita])}
          </select>
        </label>
        <label>Forma
          <select name="forma_pagamento" value={filtro.forma_pagamento} onChange={filtrar}>
            <option value="">Todas</option>{opcoes(formas)}
          </select>
        </label>
      </div>
      {lista === null ? <p>{erro ? '' : 'Carregando…'}</p>
        : visiveis.length === 0 ? <p>Nenhuma transação encontrada.</p>
        : (
          <ul className="contas-lista">
            {visiveis.map((item) => (
              <li key={item.id}>
                <span>{item.descricao}<br /><small>{item.data.split('-').reverse().join('/')}, {item.categoria}</small></span>
                <strong>{item.tipo === 'despesa' ? '−' : '+'} {formatarCentavos(item.valor_centavos)}</strong>
                <button onClick={() => editar(item)}>Editar</button>
                <button onClick={() => excluir(item)}>Excluir</button>
              </li>
            ))}
          </ul>
        )}
    </>
  )
}
