import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import PortaoLogin from './components/PortaoLogin.jsx'
import './styles/global.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <PortaoLogin>
      <BrowserRouter><App /></BrowserRouter>
    </PortaoLogin>
  </StrictMode>,
)
