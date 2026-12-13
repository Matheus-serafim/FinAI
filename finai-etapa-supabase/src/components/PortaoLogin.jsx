import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import Login from '../pages/Login.jsx'
import '../styles/auth.css'

// Só mostra o app quando existe uma sessão.
export default function PortaoLogin({ children }) {
  const [sessao, setSessao] = useState(undefined) // undefined = verificando

  useEffect(() => {
    // Dispara com a sessão salva ao abrir e a cada login ou logout.
    const { data } = supabase.auth.onAuthStateChange((_evento, nova) => setSessao(nova))
    return () => data.subscription.unsubscribe()
  }, [])

  if (sessao === undefined) return <p className="login">Carregando…</p>
  return sessao ? children : <Login />
}
