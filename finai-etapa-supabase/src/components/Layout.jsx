import { NavLink, Outlet } from 'react-router-dom'
import { paginas } from '../config/navegacao.js'
import { supabase } from '../lib/supabase.js'

export default function Layout() {
  return (
    <div className="app">
      <nav className="menu" aria-label="Principal">
        <strong className="marca">FinAI</strong>
        {paginas.map(({ caminho, titulo, icone: Icone }) => (
          <NavLink key={caminho} to={caminho} end>
            <Icone size={20} aria-hidden="true" /><span>{titulo}</span>
          </NavLink>
        ))}
        <button className="sair" onClick={() => supabase.auth.signOut()}>Sair</button>
      </nav>
      <main><Outlet /></main>
    </div>
  )
}
