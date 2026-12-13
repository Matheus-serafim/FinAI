import { LayoutDashboard, ArrowLeftRight, CreditCard, CalendarClock, Target, ChartColumn, Sparkles, Settings } from 'lucide-react'

// Fonte única: o menu e as rotas são gerados a partir desta lista.
export const paginas = [
  { caminho: '/', titulo: 'Dashboard', icone: LayoutDashboard },
  { caminho: '/transacoes', titulo: 'Transações', icone: ArrowLeftRight },
  { caminho: '/cartoes', titulo: 'Cartões', icone: CreditCard },
  { caminho: '/compromissos', titulo: 'Compromissos', icone: CalendarClock },
  { caminho: '/metas', titulo: 'Metas', icone: Target },
  { caminho: '/relatorios', titulo: 'Relatórios', icone: ChartColumn },
  { caminho: '/assistente', titulo: 'Assistente IA', icone: Sparkles },
  { caminho: '/configuracoes', titulo: 'Configurações', icone: Settings },
]
