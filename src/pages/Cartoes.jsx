import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { formatarCentavos, reaisParaCentavos } from '../utils/dinheiro.js'
import '../styles/contas.css'

const categorias = ['Alimentação', 'Transporte', 'Moradia', 'Saúde', 'Educação', 'Lazer', 'Assinaturas', 'Compras', 'Outros']
const hoje = () => new Date().toLocaleDateString('en-CA')
const dataBR = (data) => data.split('-').reverse().join('/')

export default function Cartoes() {
  const [dados, setDados] = useState({ cartoes: [], faturas: [], compras: [] })
  const [erro, setErro] = useState('')

  async function carregar() {
    const [c, f, k] = await Promise.all([
      supabase.from('cartoes_resumo').select('*').order('nome'),
      supabase.from('faturas').select('*').order('vencimento'),
      supabase.from('compras_cartao').select('*').order('data', { ascending: false }),
    ])
    const falha = c.error || f.error || k.error
    if (falha) return setErro(`Não foi possível carregar: ${falha.message}`)
    setDados({ cartoes: c.data, faturas: f.data, compras: k.data })
  }

  useEffect(() => { carregar() }, [])

  async function enviar(evento, montar) {
    evento.preventDefault()
    const formulario = evento.currentTarget
    const botao = evento.nativeEvent.submitter
    const pedido = montar(Object.fromEntries(new FormData(formulario)))
    if (!pedido) return setErro('Valor inválido. Exemplo: 1.500,00')
    setErro('')
    botao.disabled = true // evita registrar duas vezes
    const { error } = await pedido
    botao.disabled = false
    if (error) return setErro(`Não foi possível salvar: ${error.message}`)
    formulario.reset()
    carregar()
  }

  const novoCartao = ({ limite, ...campos }) => {
    const centavos = reaisParaCentavos(limite)
    return centavos > 0 && supabase.from('cartoes').insert({ ...campos, limite_centavos: centavos })
  }

  const novaCompra = (c) => {
    const total = reaisParaCentavos(c.valor)
    return total > 0 && supabase.rpc('registrar_compra', {
      p_cartao: c.cartao, p_descricao: c.descricao, p_categoria: c.categoria,
      p_data: c.data, p_total: total, p_parcelas: Number(c.parcelas),
    })
  }

  async function excluir(compra) {
    if (!window.confirm(`Excluir "${compra.descricao}" e todas as parcelas?`)) return
    const { error } = await supabase.from('compras_cartao').delete().eq('id', compra.id)
    if (error) return setErro(`Não foi possível excluir: ${error.message}`)
    carregar()
  }

  return (
    <>
      <h1>Cartões</h1>
      {erro && <p className="contas-erro" role="alert">{erro}</p>}

      <h2>Novo cartão</h2>
      <form className="contas-form" onSubmit={(e) => enviar(e, novoCartao)}>
        <label>Nome<input name="nome" required /></label>
        <label>Limite<input name="limite" inputMode="decimal" required /></label>
        <label>Dia de fechamento<input name="dia_fechamento" type="number" min="1" max="28" required /></label>
        <label>Dia de vencimento<input name="dia_vencimento" type="number" min="1" max="28" required /></label>
        <button>Adicionar cartão</button>
      </form>

      <h2>Nova compra</h2>
      <form className="contas-form" onSubmit={(e) => enviar(e, novaCompra)}>
        <label>Cartão
          <select name="cartao" required>
            {dados.cartoes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        <label>Descrição<input name="descricao" required /></label>
        <label>Valor total<input name="valor" inputMode="decimal" required /></label>
        <label>Parcelas<input name="parcelas" type="number" min="1" max="48" defaultValue="1" required /></label>
        <label>Categoria<select name="categoria">{categorias.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Data<input name="data" type="date" defaultValue={hoje()} max={hoje()} required /></label>
        <button disabled={dados.cartoes.length === 0}>Registrar compra</button>
      </form>

      {dados.cartoes.map((cartao) => (
        <section key={cartao.id}>
          <h2>{cartao.nome}: {formatarCentavos(cartao.disponivel_centavos)} disponíveis de {formatarCentavos(cartao.limite_centavos)}</h2>
          <ul className="contas-lista">
            {dados.faturas.filter((f) => f.cartao_id === cartao.id).map((f) => (
              <li key={f.vencimento}>
                <span>Fatura com vencimento em {dataBR(f.vencimento)} ({f.fechada ? 'fechada' : 'aberta'})</span>
                <strong>{formatarCentavos(f.total_centavos)}</strong>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <h2>Compras</h2>
      <ul className="contas-lista">
        {dados.compras.map((c) => (
          <li key={c.id}>
            <span>{c.descricao} ({c.num_parcelas}x, {dataBR(c.data)})</span>
            <strong>{formatarCentavos(c.total_centavos)}</strong>
            <button onClick={() => excluir(c)}>Excluir</button>
          </li>
        ))}
      </ul>
    </>
  )
}
