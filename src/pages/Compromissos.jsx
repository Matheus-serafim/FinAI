import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { formatarCentavos, reaisParaCentavos } from '../utils/dinheiro.js'
import '../styles/contas.css'

const categorias = ['Moradia', 'Assinaturas', 'Educação', 'Saúde', 'Transporte', 'Alimentação', 'Lazer', 'Compras', 'Outros']
const formas = ['Pix', 'Boleto', 'Débito', 'Dinheiro', 'Transferência']

export default function Compromissos() {
  const [lista, setLista] = useState([])
  const [contas, setContas] = useState([])
  const [erro, setErro] = useState('')

  async function carregar() {
    const [l, c] = await Promise.all([
      supabase.from('compromissos_situacao').select('*').order('vencimento'),
      supabase.from('contas').select('id, nome').order('criado_em'),
    ])
    const falha = l.error || c.error
    if (falha) return setErro(falha.message)
    setLista(l.data)
    setContas(c.data)
  }

  useEffect(() => { carregar() }, [])

  async function concluir(pedido) {
    setErro('')
    const { error } = await pedido
    if (error) setErro(error.message)
    else carregar()
    return !error
  }

  async function adicionar(evento) {
    evento.preventDefault()
    const formulario = evento.currentTarget
    const { valor, total_parcelas, recorrente, vencimento, ...campos } = Object.fromEntries(new FormData(formulario))
    const centavos = reaisParaCentavos(valor)
    if (!(centavos > 0)) return setErro('Valor inválido. Exemplo: 99,90')
    const salvou = await concluir(supabase.from('compromissos').insert({
      ...campos, vencimento, primeiro_vencimento: vencimento, valor_centavos: centavos,
      recorrente: Boolean(recorrente), total_parcelas: total_parcelas || null,
    }))
    if (salvou) formulario.reset()
  }

  function pagar(evento, item) {
    evento.preventDefault()
    const { conta, forma } = Object.fromEntries(new FormData(evento.currentTarget))
    if (window.confirm(`Pagar "${item.descricao}" hoje?`)) {
      concluir(supabase.rpc('pagar_compromisso', { p_id: item.id, p_conta: conta, p_forma: forma }))
    }
  }

  function excluir(item) {
    if (window.confirm(`Excluir "${item.descricao}"?`)) {
      concluir(supabase.from('compromissos').delete().eq('id', item.id))
    }
  }

  return (
    <>
      <h1>Compromissos</h1>
      <form className="contas-form" onSubmit={adicionar}>
        <label>Descrição<input name="descricao" required /></label>
        <label>Valor<input name="valor" inputMode="decimal" required /></label>
        <label>Vencimento<input name="vencimento" type="date" required /></label>
        <label>Categoria<select name="categoria">{categorias.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Repete todo mês<input name="recorrente" type="checkbox" /></label>
        <label>Quantas vezes (se repetir)<input name="total_parcelas" type="number" min="1" placeholder="sem fim" /></label>
        <button>Adicionar</button>
      </form>
      {erro && <p className="contas-erro" role="alert">{erro}</p>}
      {lista.length === 0 && <p>Nenhum compromisso cadastrado.</p>}
      <ul className="contas-lista">
        {lista.map((item) => (
          <li key={item.id}>
            <span>{item.descricao}<br />
              <small className={item.situacao === 'Atrasada' ? 'contas-erro' : ''}>
                {item.situacao}, vence em {item.vencimento.split('-').reverse().join('/')}
              </small>
            </span>
            <strong>{formatarCentavos(item.valor_centavos)}</strong>
            {item.situacao !== 'Paga' && (
              <form onSubmit={(e) => pagar(e, item)}>
                <select name="conta" aria-label="Conta" required>
                  {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
                <select name="forma" aria-label="Forma de pagamento">{formas.map((f) => <option key={f}>{f}</option>)}</select>
                <button>Pagar</button>
              </form>
            )}
            <button onClick={() => excluir(item)}>Excluir</button>
          </li>
        ))}
      </ul>
    </>
  )
}
