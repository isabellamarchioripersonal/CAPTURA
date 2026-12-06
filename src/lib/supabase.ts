// Integração com o Supabase pela API REST (sem biblioteca externa).
// A URL e a chave pública (anon/publishable) vêm das variáveis de ambiente do build.
// Se a hospedagem não injetar as variáveis, os dois campos abaixo são usados.
const MANUAL_URL = 'https://gilactspxvsynwtzwrkl.supabase.co'
const MANUAL_ANON_KEY = 'sb_publishable_nZqYFmkF5TXENrzC8SMFWg_5KPDQDRY'

const env = import.meta.env as Record<string, string | undefined>

export const SUPABASE_URL = (env.VITE_SUPABASE_URL || MANUAL_URL).replace(/\/+$/, '')
export const SUPABASE_ANON_KEY =
  env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || MANUAL_ANON_KEY
export const supabaseConfigurado = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

export type Lead = {
  id: string
  nome: string
  email: string
  whatsapp: string
  criado_em: string
}

async function rpc<T>(funcao: string, args: Record<string, unknown>): Promise<T> {
  if (!supabaseConfigurado) throw new Error('Integração com o banco de dados não configurada.')
  const resp = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${funcao}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  })
  if (!resp.ok) {
    let mensagem = 'Não foi possível concluir a operação.'
    try {
      const corpo = (await resp.json()) as { message?: string }
      if (corpo?.message) mensagem = corpo.message
    } catch {
      // resposta sem corpo
    }
    throw new Error(mensagem)
  }
  return resp.status === 204 ? (undefined as T) : ((await resp.json()) as T)
}

export const salvarLead = (dados: { nome: string; email: string; whatsapp: string; site?: string }) =>
  rpc<unknown>('salvar_lead', {
    p_nome: dados.nome,
    p_email: dados.email,
    p_whatsapp: dados.whatsapp,
    p_site: dados.site ?? '',
  })

export const adminLogin = (email: string, senha: string) =>
  rpc<string>('admin_login', { p_email: email, p_senha: senha })

export const adminListarLeads = (token: string) => rpc<Lead[]>('admin_listar_leads', { p_token: token })

export const adminSair = (token: string) => rpc<void>('admin_sair', { p_token: token })
