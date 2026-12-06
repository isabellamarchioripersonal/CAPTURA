import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Download, Lock, LogOut, RefreshCw, Search, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { adminListarLeads, adminLogin, adminSair, supabaseConfigurado, type Lead } from '@/lib/supabase'

const CHAVE_TOKEN = 'treinao-admin-token'

const fmtData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const formatarData = (iso: string) => fmtData.format(new Date(iso))

function linkWhatsapp(valor: string) {
  const d = valor.replace(/\D/g, '')
  const numero = d.length <= 11 ? `55${d}` : d
  return `https://wa.me/${numero}`
}

function exportarCsv(lista: Lead[]) {
  const celula = (v: string) => `"${String(v).replace(/"/g, '""')}"`
  const linhas = [
    ['Nome', 'E-mail', 'WhatsApp', 'Data do cadastro'],
    ...lista.map((l) => [l.nome, l.email, l.whatsapp, formatarData(l.criado_em)]),
  ]
  const conteudo = '\uFEFF' + linhas.map((l) => l.map(celula).join(';')).join('\r\n')
  const url = URL.createObjectURL(new Blob([conteudo], { type: 'text/csv;charset=utf-8;' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `cadastros-treinao-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function Login({ aoEntrar }: { aoEntrar: (token: string) => void }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function entrar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      aoEntrar(await adminLogin(email, senha))
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível entrar.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={entrar} className="mx-auto max-w-md rounded-3xl border border-purple-200 bg-white/90 p-6 shadow-xl shadow-purple-200/50 sm:p-8">
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-purple-100 text-purple-600">
        <Lock className="size-6" />
      </div>
      <h2 className="text-xl font-bold">Acesso da administradora</h2>
      <p className="mt-1 text-sm text-purple-900/60">Entre com seu e-mail e senha para ver os cadastros.</p>
      <div className="mt-5 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="admin-email" className="text-sm font-semibold">E-mail</label>
          <Input id="admin-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11 rounded-xl" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="admin-senha" className="text-sm font-semibold">Senha</label>
          <Input id="admin-senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} className="h-11 rounded-xl" />
        </div>
        {erro && <p role="alert" className="text-sm font-medium text-red-600">{erro}</p>}
        <Button type="submit" disabled={enviando} className="h-11 w-full rounded-xl bg-purple-600 text-base font-bold text-white hover:bg-purple-500">
          {enviando ? 'Entrando…' : 'Entrar'}
        </Button>
      </div>
      <Link to="/" className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-purple-700 hover:underline">
        <ArrowLeft className="size-4" /> Voltar para a página
      </Link>
    </form>
  )
}

function Painel({ token, aoSair }: { token: string; aoSair: () => void }) {
  const [leads, setLeads] = useState<Lead[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      setLeads(await adminListarLeads(token))
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível carregar os cadastros.'
      if (msg.includes('Sessão expirada')) return aoSair()
      setErro(msg)
    } finally {
      setCarregando(false)
    }
  }, [token, aoSair])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    if (!q) return leads
    return leads.filter((l) => `${l.nome} ${l.email} ${l.whatsapp}`.toLowerCase().includes(q))
  }, [leads, busca])

  const { hoje, semana } = useMemo(() => {
    const agora = new Date()
    const inicioHoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime()
    const inicioSemana = inicioHoje - 6 * 86400000
    return {
      hoje: leads.filter((l) => new Date(l.criado_em).getTime() >= inicioHoje).length,
      semana: leads.filter((l) => new Date(l.criado_em).getTime() >= inicioSemana).length,
    }
  }, [leads])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          ['Total de cadastros', leads.length, Users],
          ['Hoje', hoje, CalendarDays],
          ['Últimos 7 dias', semana, CalendarDays],
        ].map(([titulo, valor, Icon]) => {
          const Ico = Icon as typeof Users
          return (
            <div key={titulo as string} className="rounded-2xl border border-purple-100 bg-white/90 p-4 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-700">
                <Ico className="size-4" /> {titulo as string}
              </div>
              <p className="mt-1 text-3xl font-black">{valor as number}</p>
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-purple-900/40" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, e-mail ou WhatsApp" aria-label="Buscar cadastros" className="h-10 rounded-xl bg-white pl-9" />
        </div>
        <Button variant="outline" onClick={() => void carregar()} disabled={carregando} className="h-10 rounded-xl">
          <RefreshCw className={carregando ? 'animate-spin' : ''} /> Atualizar
        </Button>
        <Button onClick={() => exportarCsv(filtrados)} disabled={filtrados.length === 0} className="h-10 rounded-xl bg-purple-600 text-white hover:bg-purple-500">
          <Download /> Exportar CSV
        </Button>
      </div>

      {erro && <p role="alert" className="text-sm font-medium text-red-600">{erro}</p>}

      {carregando && leads.length === 0 ? (
        <p className="py-10 text-center text-sm text-purple-900/60">Carregando cadastros…</p>
      ) : filtrados.length === 0 ? (
        <p className="rounded-2xl border border-purple-100 bg-white/90 py-10 text-center text-sm text-purple-900/60">
          {leads.length === 0 ? 'Nenhum cadastro recebido ainda.' : 'Nenhum cadastro encontrado para esta busca.'}
        </p>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-purple-100 bg-white/90 shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-purple-50 text-xs font-bold uppercase tracking-wider text-purple-700">
                <tr>
                  <th className="px-4 py-3">Nome</th>
                  <th className="px-4 py-3">E-mail</th>
                  <th className="px-4 py-3">WhatsApp</th>
                  <th className="px-4 py-3">Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-100">
                {filtrados.map((l) => (
                  <tr key={l.id} className="hover:bg-purple-50/50">
                    <td className="px-4 py-3 font-semibold">{l.nome}</td>
                    <td className="px-4 py-3"><a href={`mailto:${l.email}`} className="text-purple-700 hover:underline">{l.email}</a></td>
                    <td className="px-4 py-3"><a href={linkWhatsapp(l.whatsapp)} target="_blank" rel="noreferrer" className="font-medium text-green-700 hover:underline">{l.whatsapp}</a></td>
                    <td className="px-4 py-3 whitespace-nowrap text-purple-900/70">{formatarData(l.criado_em)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 md:hidden">
            {filtrados.map((l) => (
              <li key={l.id} className="rounded-2xl border border-purple-100 bg-white/90 p-4 shadow-sm">
                <p className="font-bold">{l.nome}</p>
                <a href={`mailto:${l.email}`} className="mt-1 block break-all text-sm text-purple-700 hover:underline">{l.email}</a>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <a href={linkWhatsapp(l.whatsapp)} target="_blank" rel="noreferrer" className="font-medium text-green-700 hover:underline">{l.whatsapp}</a>
                  <span className="text-xs text-purple-900/60">{formatarData(l.criado_em)}</span>
                </div>
              </li>
            ))}
          </ul>

          <p className="text-xs text-purple-900/50">
            Mostrando {filtrados.length} de {leads.length} cadastro(s).
            {leads.length >= 5000 && ' Exibindo os 5.000 mais recentes.'}
          </p>
        </>
      )}
    </div>
  )
}

export default function Admin() {
  const [token, setToken] = useState(() => localStorage.getItem(CHAVE_TOKEN) ?? '')

  const sair = useCallback(() => {
    const atual = localStorage.getItem(CHAVE_TOKEN)
    if (atual) void adminSair(atual).catch(() => undefined)
    localStorage.removeItem(CHAVE_TOKEN)
    setToken('')
  }, [])

  const entrar = useCallback((novo: string) => {
    localStorage.setItem(CHAVE_TOKEN, novo)
    setToken(novo)
  }, [])

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="Isabella Marchiori Personal Trainer" className="h-10 w-auto sm:h-12" />
            <div>
              <h1 className="text-lg font-extrabold sm:text-2xl">Painel de cadastros</h1>
              <p className="text-xs text-purple-900/60 sm:text-sm">Treinão gratuito de mobilidade</p>
            </div>
          </div>
          {token && (
            <Button variant="outline" onClick={sair} className="h-10 rounded-xl">
              <LogOut /> Sair
            </Button>
          )}
        </header>

        {!supabaseConfigurado ? (
          <div className="mx-auto max-w-xl rounded-3xl border border-orange-200 bg-white/90 p-6 text-sm leading-relaxed shadow-sm">
            <h2 className="text-lg font-bold">Banco de dados ainda não configurado</h2>
            <p className="mt-2 text-purple-900/70">
              Defina as variáveis <code className="font-mono">VITE_SUPABASE_URL</code> e{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> na hospedagem, ou preencha os campos
              <code className="font-mono"> MANUAL_URL</code> e <code className="font-mono">MANUAL_ANON_KEY</code> em{' '}
              <code className="font-mono">src/lib/supabase.ts</code>.
            </p>
          </div>
        ) : token ? (
          <Painel token={token} aoSair={sair} />
        ) : (
          <Login aoEntrar={entrar} />
        )}
      </div>
    </div>
  )
}
