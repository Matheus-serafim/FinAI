import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { formatarCentavos, reaisParaCentavos } from '../utils/dinheiro.js'
import '../styles/contas.css'

export default function Metas() {
  const [metas, setMetas] = useState([])
  const [erro, setErro] = useState('')

  async function carregar() {
    const { data, error } = await supabase.from('metas_progresso').select('*').order('prazo')
    if (error) return setErro(error.message)
    setMetas(data)
  }

  useEffect(() => { carregar() }, [])

  async function concluir(pedido) {
    setErro('')
    const { error } = await pedido
    if (error) setErro(error.message)
    else carregar()
    return !error
  }

  async function criar(evento) {
    evento.preventDefault()
    const formulario = evento.currentTarget
    const { alvo, ...campos } = Object.fromEntries(new FormData(formulario))
    const centavos = reaisParaCentavos(alvo)
    if (!(centavos > 0)) return setErro('Valor inválido. Exemplo: 3.000,00')
    if (await concluir(supabase.from('metas').insert({ ...campos, alvo_centavos: centavos }))) formulario.reset()
  }

  async function guardar(evento, meta) {
    evento.preventDefault()
    const formulario = evento.currentTarget
    const centavos = reaisParaCentavos(new FormData(formulario).get('valor'))
    if (!centavos) return setErro('Valor inválido. Exemplo: 100,00')
    if (await concluir(supabase.rpc('guardar_na_meta', { p_id: meta.id, p_valor: centavos }))) formulario.reset()
  }

  function excluir(meta) {
    if (window.confirm(`Excluir a meta "${meta.nome}"?`)) {
      concluir(supabase.from('metas').delete().eq('id', meta.id))
    }
  }

  return (
    <>
      <h1>Metas</h1>
      <form className="contas-form" onSubmit={criar}>
        <label>Nome<input name="nome" required /></label>
        <label>Valor desejado<input name="alvo" inputMode="decimal" required /></label>
        <label>Prazo<input name="prazo" type="date" min={new Date().toLocaleDateString('en-CA')} required /></label>
        <label>Descrição (opcional)<input name="descricao" /></label>
        <button>Criar meta</button>
      </form>
      {erro && <p className="contas-erro" role="alert">{erro}</p>}
      {metas.length === 0 && <p>Nenhuma meta cadastrada.</p>}
      <ul className="contas-lista">
        {metas.map((meta) => (
          <li key={meta.id}>
            <span>
              {meta.nome}<br />
              <progress value={meta.acumulado_centavos} max={meta.alvo_centavos} aria-label={`Progresso de ${meta.nome}`} /><br />
              <small>
                {formatarCentavos(meta.acumulado_centavos)} de {formatarCentavos(meta.alvo_centavos)}.{' '}
                {meta.falta_centavos === 0 ? 'Meta alcançada!'
                  : meta.vencida ? `Prazo vencido, faltam ${formatarCentavos(meta.falta_centavos)}.`
                  : `Faltam ${formatarCentavos(meta.falta_centavos)}, cerca de ${formatarCentavos(meta.por_mes_centavos)} por mês.`}
              </small>
            </span>
            <form onSubmit={(e) => guardar(e, meta)}>
              <input name="valor" inputMode="decimal" placeholder="100,00" aria-label="Valor a guardar" required />
              <button>Guardar</button>
            </form>
            <button onClick={() => excluir(meta)}>Excluir</button>
          </li>
        ))}
      </ul>
    </>
  )
}
