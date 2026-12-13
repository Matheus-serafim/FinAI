import { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { formatarCentavos } from '../utils/dinheiro.js'
import { lerExtrato } from '../utils/extrato.js'

// Motivos para vir desmarcado. A decisão final é de quem revisa.
function alerta(item, conta, existentes) {
  if (existentes.some((e) => e.conta_id === conta && e.id_externo === item.id_externo)) return 'Já importado'
  if (/pagamento de fatura/i.test(item.descricao)) return 'Fatura: registre em Cartões'
  if (/(aplicação|resgate) rdb/i.test(item.descricao)) return 'Caixinha: registre como transferência'
  if (existentes.some((e) => e.data === item.data && e.tipo === item.tipo && e.valor_centavos === item.valor_centavos)) return 'Possível duplicado'
  return ''
}

export default function Importar({ contas, existentes, categorias, aoImportar }) {
  const [conta, setConta] = useState('')
  const [itens, setItens] = useState([])
  const [aviso, setAviso] = useState('')
  const [salvando, setSalvando] = useState(false)

  const alterar = (i, campos) => setItens(itens.map((item, n) => (n === i ? { ...item, ...campos } : item)))

  async function abrir(evento) {
    const arquivo = evento.target.files[0]
    evento.target.value = ''
    if (!arquivo) return
    try {
      setItens(lerExtrato(await arquivo.text()).map((item) => {
        const motivo = alerta(item, conta, existentes)
        return { ...item, motivo, marcado: !motivo, categoria: item.tipo === 'receita' ? 'Outros recebimentos' : 'Outros' }
      }))
      setAviso('')
    } catch (erro) {
      setItens([])
      setAviso(erro.message)
    }
  }

  async function confirmar() {
    const registros = itens.filter((i) => i.marcado).map(({ marcado, motivo, ...campos }) => (
      { ...campos, conta_id: conta, forma_pagamento: /pix/i.test(campos.descricao) ? 'Pix' : 'Débito' }))
    setSalvando(true)
    const { error } = await supabase.from('transacoes')
      .upsert(registros, { onConflict: 'usuario_id,conta_id,id_externo', ignoreDuplicates: true })
    setSalvando(false)
    if (error) return setAviso(`Não foi possível importar: ${error.message}`)
    setItens([])
    setAviso(`${registros.length} lançamento(s) enviados.`)
    aoImportar()
  }

  return (
    <details>
      <summary>Importar extrato (OFX ou CSV)</summary>
      <div className="contas-form">
        <label>Conta do extrato
          <select value={conta} onChange={(e) => { setConta(e.target.value); setItens([]) }}>
            <option value="">Escolha</option>
            {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        <label>Arquivo<input type="file" accept=".ofx,.csv" disabled={!conta} onChange={abrir} /></label>
      </div>
      {aviso && <p role="status">{aviso}</p>}
      {itens.length > 0 && (
        <>
          <ul className="contas-lista">
            {itens.map((item, i) => (
              <li key={item.id_externo}>
                <input type="checkbox" aria-label={`Importar ${item.descricao}`} checked={item.marcado}
                  disabled={item.motivo === 'Já importado'} onChange={(e) => alterar(i, { marcado: e.target.checked })} />
                <span>{item.descricao}<br /><small>{item.data.split('-').reverse().join('/')} {item.motivo}</small></span>
                <select aria-label="Categoria" value={item.categoria} onChange={(e) => alterar(i, { categoria: e.target.value })}>
                  {categorias[item.tipo].map((c) => <option key={c}>{c}</option>)}
                </select>
                <strong>{item.tipo === 'despesa' ? '−' : '+'} {formatarCentavos(item.valor_centavos)}</strong>
              </li>
            ))}
          </ul>
          <div className="contas-form">
            <button disabled={salvando || !itens.some((i) => i.marcado)} onClick={confirmar}>
              Importar {itens.filter((i) => i.marcado).length} selecionados
            </button>
          </div>
        </>
      )}
    </details>
  )
}
