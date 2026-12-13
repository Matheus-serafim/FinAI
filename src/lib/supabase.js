import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const chave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !chave) {
  throw new Error('Configure o Supabase no arquivo .env.local e reinicie o npm run dev.')
}

export const supabase = createClient(url, chave)
