import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, MailCheck, Mail } from 'lucide-react'
import { Brand } from '@/components/layout/Logo'
import { Alert } from '@/components/ui/feedback'
import { Button } from '@/components/ui/button'
import { TextInput } from '@/components/ui/form'
import { api, errorMessage } from '@/lib/api'

export default function RecoverPassword() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Informe um e-mail válido, como nome@instituicao.com.br.')
    setError(undefined)
    setLoading(true)
    try {
      await api('/api/auth/recuperar-senha', { method: 'POST', body: { email: email.trim().toLowerCase() }, skipAuthRedirect: true })
      setSent(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }
  return (
    <main id="conteudo" tabIndex={-1} className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10 outline-none">
      <Brand />
      <div className="mt-8" data-surface>
        {sent ? (
          <div className="space-y-4">
            <span className="flex size-14 items-center justify-center rounded-full bg-ok-soft text-ok-ink" aria-hidden>
              <MailCheck className="size-7" />
            </span>
            <h1 className="font-display text-2xl font-extrabold text-ink">Solicitação registrada</h1>
            <p className="text-base text-ink-2">
              Se <strong>{email}</strong> estiver cadastrado, a administração receberá o pedido de nova senha.
            </p>
            <Button to="/login" block>
              Voltar ao login
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-4">
            <h1 className="font-display text-2xl font-extrabold text-ink">Recuperar senha</h1>
            <p className="text-base text-ink-2">Informe o e-mail institucional. Vamos registrar o pedido para a administração.</p>
            <Alert tone="info" title="Demonstração">Nenhum e-mail real será enviado.</Alert>
            <TextInput label="E-mail" type="email" required icon={<Mail className="size-5" />} value={email} onChange={(e) => setEmail(e.target.value)} error={error} autoComplete="username" />
            <Button type="submit" block size="lg" loading={loading}>
              Solicitar nova senha
            </Button>
            <Link to="/login" className="flex min-h-[var(--tap)] items-center justify-center gap-2 font-bold text-primary">
              <ArrowLeft className="size-5" aria-hidden /> Voltar ao login
            </Link>
          </form>
        )}
      </div>
    </main>
  )
}
