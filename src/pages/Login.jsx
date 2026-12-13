import { useState } from 'react'
import { supabase } from '../lib/supabase.js'

export default function Login() {
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function entrar(evento) {
    evento.preventDefault()
    setErro('')
    setEnviando(true)
    const dados = new FormData(evento.currentTarget)
    const { error } = await supabase.auth.signInWithPassword({
      email: dados.get('email'),
      password: dados.get('senha'),
    })
    if (error) {
      setErro(error.code === 'invalid_credentials'
        ? 'E-mail ou senha incorretos.'
        : `Não foi possível entrar: ${error.message}`)
      setEnviando(false)
    }
  }

  return (
    <form className="login" onSubmit={entrar}>
      <h1>FinAI</h1>
      <label>E-mail<input name="email" type="email" autoComplete="email" required /></label>
      <label>Senha<input name="senha" type="password" autoComplete="current-password" required /></label>
      {erro && <p role="alert">{erro}</p>}
      <button disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
    </form>
  )
}
