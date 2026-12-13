import { createClient } from '@supabase/supabase-js'

export const config = { path: '/api/assistente' }

const responder = (dados, status = 200) => Response.json(dados, { status })
const reais = (centavos) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const soma = (lista, campo) => lista.reduce((total, item) => total + item[campo], 0)

// Todos os cálculos são feitos aqui e no banco. A IA recebe os valores prontos.
async function montarContexto(db) {
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Fortaleza' })
  const mes = hoje.slice(0, 7)
  const limite = new Date(Date.parse(hoje) + 30 * 86400000).toISOString().slice(0, 10)
  const consultas = await Promise.all([
    db.rpc('resumo_financeiro', { inicio_mes: `${mes}-01` }).single(),
    db.from('gastos_categoria').select('categoria, total').eq('mes', mes),
    db.from('faturas').select('vencimento, total_centavos').lte('vencimento', limite),
    db.from('compromissos_situacao').select('categoria, valor_centavos, vencimento, situacao').neq('situacao', 'Paga').lte('vencimento', limite),
    db.from('metas_progresso').select('prazo, falta_centavos, por_mes_centavos'),
    db.rpc('total_guardado'),
  ])
  const falha = consultas.find((c) => c.error)
  if (falha) throw new Error(falha.error.message)
  const [resumo, gastos, faturas, contas, metas, guardado] = consultas.map((c) => c.data)
  const aPagar = soma(faturas, 'total_centavos') + soma(contas, 'valor_centavos')

  return [
    `Data de hoje: ${hoje}`,
    `Saldo disponível para gastar: ${reais(resumo.saldo - guardado)}`,
    `Guardado em caixinhas (reserva, não contar para compras): ${reais(guardado)}`,
    `Faturas e contas a pagar em até 30 dias (inclui atrasadas): ${reais(aPagar)}`,
    `Saldo menos esses pagamentos: ${reais(resumo.saldo - guardado - aPagar)}`,
    `Receitas recebidas no mês: ${reais(resumo.receitas_mes)}. Despesas do mês: ${reais(resumo.despesas_mes)}`,
    ...gastos.map((g) => `Gasto do mês em ${g.categoria}: ${reais(g.total)}`),
    ...contas.map((c) => `A pagar (${c.categoria}, ${c.situacao}): ${reais(c.valor_centavos)} em ${c.vencimento}`),
    ...metas.map((m) => `Meta até ${m.prazo}: faltam ${reais(m.falta_centavos)}, ${reais(m.por_mes_centavos)} por mês`),
  ].join('\n')
}

const instrucoes = `Você é o FinAI, assistente financeiro pessoal. Responda em português, curto e direto.
Use apenas os dados fornecidos e não invente valores. Não refaça os cálculos já prontos.
Não conte dinheiro ainda não recebido. Se faltar informação, diga qual.`

export default async (req) => {
  if (req.method !== 'POST') return responder({ erro: 'Método não permitido' }, 405)
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: chave, GEMINI_API_KEY, GEMINI_MODEL, IA_EMAIL_TESTE } = process.env
  if (!url || !chave || !GEMINI_API_KEY || !IA_EMAIL_TESTE) return responder({ erro: 'Variáveis de ambiente incompletas' }, 500)

  // O banco é consultado com o token de quem perguntou, então o RLS vale aqui também.
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return responder({ erro: 'Faça login novamente' }, 401)
  const db = createClient(url, chave, { global: { headers: { Authorization: `Bearer ${token}` } } })
  const { data, error } = await db.auth.getUser(token)
  if (error) return responder({ erro: 'Sessão inválida' }, 401)
  // Trava do plano gratuito: só dados de teste saem do banco.
  if (data.user.email !== IA_EMAIL_TESTE) return responder({ erro: 'Use a conta de teste para o assistente' }, 403)

  try {
    const { pergunta } = await req.json()
    if (typeof pergunta !== 'string' || !pergunta.trim() || pergunta.length > 500) {
      return responder({ erro: 'Escreva uma pergunta de até 500 caracteres' }, 400)
    }
    const modelo = GEMINI_MODEL || 'gemini-3.5-flash-lite'
    const resposta = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instrucoes }] },
        contents: [{ role: 'user', parts: [{ text: `DADOS:\n${await montarContexto(db)}\n\nPERGUNTA: ${pergunta}` }] }],
      }),
      signal: AbortSignal.timeout(25000),
    })
    const json = await resposta.json()
    if (!resposta.ok) return responder({ erro: `Gemini (${resposta.status}): ${json.error?.message}` }, 502)
    const texto = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('')
    return texto ? responder({ texto }) : responder({ erro: 'A IA não retornou texto' }, 502)
  } catch (falha) {
    return responder({ erro: `Falha no assistente: ${falha.message}` }, 500)
  }
}
