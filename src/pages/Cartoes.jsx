import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { formatarCentavos, reaisParaCentavos } from '../utils/dinheiro.js'
import '../styles/contas.css'

const categorias = ['Alimentação', 'Transporte', 'Moradia', 'Saúde', 'Educação', 'Lazer', 'Assinaturas', 'Compras', 'Outros']
const hoje = () => new Date().toLocaleDateString('en-CA')
const dataBR = (data) => data.split('-').reverse().join('/')

export default function Cartoes() {
  const [dados, setDados] = useState({ cartoes: [], faturas: [], compras: [], contas: [], pagamentos: [], parcelas: [] })
  const [conta, setConta] = useState('')
  const [erro, setErro] = useState('')

  async function carregar() {
    const [c, f, k, a, g, q] = await Promise.all([
      supabase.from('cartoes_resumo').select('*').order('nome'),
      supabase.from('faturas').select('*').order('vencimento'),
      supabase.from('compras_cartao').select('*').order('data', { ascending: false }),
      supabase.from('contas').select('id, nome').order('criado_em'),
      supabase.from('pagamentos_fatura').select('*').order('data', { ascending: false }),
      supabase.from('parcelas').select('*').eq('paga', false).order('vencimento'),
    ])
    const falha = c.error || f.error || k.error || a.error || g.error || q.error
    if (falha) return setErro(`Não foi possível carregar: ${falha.message}`)
    setDados({ cartoes: c.data, faturas: f.data, compras: k.data, contas: a.data, pagamentos: g.data, parcelas: q.data })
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

  async function executar(pergunta, funcao, argumentos) {
    if (!window.confirm(pergunta)) return
    setErro('')
    const { error } = await supabase.rpc(funcao, argumentos)
    if (error) return setErro(error.message)
    carregar()
  }

  const contaEscolhida = conta || dados.contas[0]?.id

  async function excluirCartao(cartao) {
    if (!window.confirm(`Excluir o cartão "${cartao.nome}"?`)) return
    setErro('')
    const { error } = await supabase.from('cartoes').delete().eq('id', cartao.id)
    // 23503: o banco ainda tem compras ou pagamentos ligados a este cartão
    if (error) return setErro(error.code === '23503'
      ? 'Estorne os pagamentos e exclua as compras deste cartão antes.'
      : error.message)
    carregar()
  }

  async function mudarCategoria(compra, categoria) {
    setErro('')
    const { error } = await supabase.from('compras_cartao').update({ categoria }).eq('id', compra.id)
    if (error) return setErro(`Não foi possível salvar: ${error.message}`)
    carregar()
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

      <div className="contas-form">
        <label>Pagar faturas com a conta
          <select value={contaEscolhida ?? ''} onChange={(e) => setConta(e.target.value)}>
            {dados.contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
      </div>

      {dados.cartoes.map((cartao) => (
        <section key={cartao.id}>
          <h2>{cartao.nome}: {formatarCentavos(cartao.disponivel_centavos)} disponíveis de {formatarCentavos(cartao.limite_centavos)}</h2>
          <div className="contas-form">
            <button onClick={() => excluirCartao(cartao)}>Excluir cartão</button>
          </div>
          <ul className="contas-lista">
            {dados.faturas.filter((f) => f.cartao_id === cartao.id).map((f) => (
              <li key={f.vencimento}>
                <span>Fatura com vencimento em {dataBR(f.vencimento)} ({f.fechada ? 'fechada' : 'aberta'})</span>
                <strong>{formatarCentavos(f.total_centavos)}</strong>
                <button disabled={!contaEscolhida} onClick={() => executar(
                  `Pagar ${formatarCentavos(f.total_centavos)}?`, 'pagar_fatura',
                  { p_cartao: cartao.id, p_vencimento: f.vencimento, p_conta: contaEscolhida },
                )}>Pagar</button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <h2>Pagamentos</h2>
      <ul className="contas-lista">
        {dados.pagamentos.map((g) => (
          <li key={g.id}>
            <span>Fatura de {dataBR(g.vencimento)}, paga em {dataBR(g.data)}</span>
            <strong>{formatarCentavos(g.valor_centavos)}</strong>
            <button onClick={() => executar('Estornar este pagamento?', 'estornar_pagamento', { p_id: g.id })}>Estornar</button>
          </li>
        ))}
      </ul>

      <h2>Compras</h2>
      <ul className="contas-lista">
        {dados.compras.map((c) => {
          // a primeira parcela em aberto é a próxima a ser cobrada
          const parcela = dados.parcelas.find((p) => p.compra_id === c.id)
          return (
          <li key={c.id}>
            <span>{c.descricao} ({c.num_parcelas}x, {dataBR(c.data)})<br />
              <small>{dados.cartoes.find((cartao) => cartao.id === c.cartao_id)?.nome}
                {parcela && c.num_parcelas > 1 && `. Parcela ${parcela.numero} de ${c.num_parcelas}, total ${formatarCentavos(c.total_centavos)}`}
                {parcela && `. Vence em ${dataBR(parcela.vencimento)}`}
              </small>
            </span>
            <select aria-label={`Categoria de ${c.descricao}`} value={c.categoria} style={{ font: 'inherit', padding: '.5rem', borderRadius: '.6rem', border: '1px solid var(--borda)', background: 'var(--superficie)', color: 'var(--texto)' }}
              onChange={(e) => mudarCategoria(c, e.target.value)}>
              {categorias.map((categoria) => <option key={categoria}>{categoria}</option>)}
            </select>
            <strong>{parcela ? formatarCentavos(parcela.valor_centavos) : 'Quitada'}</strong>
            <button onClick={() => excluir(c)}>Excluir</button>
          </li>
          )
        })}
      </ul>
    </>
  )
}
