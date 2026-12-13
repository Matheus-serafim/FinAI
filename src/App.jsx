import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Contas from './pages/Contas.jsx'
import EmConstrucao from './pages/EmConstrucao.jsx'
import Transacoes from './pages/Transacoes.jsx'
import Cartoes from './pages/Cartoes.jsx'
import Compromissos from './pages/Compromissos.jsx'
import { paginas } from './config/navegacao.js'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="/configuracoes" element={<Contas />} />
        <Route path="/transacoes" element={<Transacoes />} />
        <Route path="/cartoes" element={<Cartoes />} />
        <Route path="/compromissos" element={<Compromissos />} />
        {paginas.slice(1).filter((p) => !['/configuracoes', '/transacoes', '/cartoes', '/compromissos'].includes(p.caminho)).map((p) => (
          <Route key={p.caminho} path={p.caminho} element={<EmConstrucao titulo={p.titulo} />} />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
