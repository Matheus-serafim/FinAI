import { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import '../styles/contas.css'

export default function Assistente() {
  const [pergunta, setPergunta] = useState('')
  const [resposta, setResposta] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function perguntar(evento) {
    evento.preventDefault()
    setErro('')
    setResposta('')
    setEnviando(true)
    try {
      const { data } = await supabase.auth.getSession()
      const r = await fetch('/api/assistente', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session.access_token}` },
        body: JSON.stringify({ pergunta }),
      })
      const json = await r.json()
      if (!r.ok) throw new Error(json.erro)
      setResposta(json.texto)
    } catch (falha) {
      setErro(falha.message)
    }
    setEnviando(false)
  }

  return (
    <>
      <h1>Assistente IA</h1>
      <p className="apagado">Plano gratuito: use apenas dados de teste.</p>
      <form className="contas-form" onSubmit={perguntar}>
        <label>Sua pergunta
          <input value={pergunta} onChange={(e) => setPergunta(e.target.value)} maxLength={500} size={50} placeholder="Posso comprar um fone de R$ 350?" required />
        </label>
        <button disabled={enviando}>{enviando ? 'Analisando…' : 'Perguntar'}</button>
      </form>
      {erro && <p className="contas-erro" role="alert">{erro}</p>}
      <p style={{ whiteSpace: 'pre-wrap' }}>{resposta}</p>
    </>
  )
}
