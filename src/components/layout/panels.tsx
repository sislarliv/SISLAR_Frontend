import { useEffect } from 'react'
import { Link } from 'react-router'
import { Bell, BellOff, Hand, Languages, RotateCcw, Type, Check } from 'lucide-react'
import { useA11y, FONT_LABELS, LINE_LABELS } from '@/state/a11y'
import { notificationPath, useNotifications } from '@/state/notifications'
import { errorMessage } from '@/lib/api'
import { Sheet } from '@/components/ui/overlay'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/form'
import { SegmentedControl } from '@/components/ui/nav'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { Badge } from '@/components/ui/display'
import { relativeTime, cx } from '@/lib/format'

/** Painéis globais: acessibilidade, Libras e notificações. Disponíveis também no login. */
export function GlobalPanels() {
  const { panel, openPanel } = useA11y()
  const close = () => openPanel(null)
  return (
    <>
      <A11yPanel open={panel === 'a11y'} onClose={close} />
      <LibrasPanel open={panel === 'libras'} onClose={close} />
      <NotificationsPanel open={panel === 'notifications'} onClose={close} />
    </>
  )
}

function A11yPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings: s, set, reset, changed } = useA11y()
  return (
    <Sheet
      open={open}
      onClose={onClose}
      variant="drawer"
      title="Acessibilidade"
      description="As mudanças valem na hora, em todas as telas, e ficam salvas nesta sessão do navegador."
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" leftIcon={<RotateCcw className="size-5" />} onClick={reset} disabled={!changed} className="flex-1">
            Restaurar padrão
          </Button>
          <Button onClick={onClose} className="flex-1">
            Pronto
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <section aria-labelledby="a11y-font">
          <h3 id="a11y-font" className="mb-2 flex items-center gap-2 font-display font-bold text-ink">
            <Type className="size-5 text-primary" aria-hidden /> Tamanho do texto
          </h3>
          <SegmentedControl label="Tamanho do texto" value={String(s.fontScale)} onChange={(v) => set({ fontScale: Number(v) as 0 | 1 | 2 | 3 })} options={FONT_LABELS.map((l, i) => ({ value: String(i), label: l }))} />
          <p className="mt-2 rounded-[var(--r-md)] bg-surface-2 p-3 text-base text-ink">Exemplo: Dona Maria almoçou bem e caminhou até o jardim.</p>
        </section>
        <section aria-labelledby="a11y-line">
          <h3 id="a11y-line" className="mb-2 font-display font-bold text-ink">
            Espaço entre linhas
          </h3>
          <SegmentedControl label="Espaço entre linhas" value={String(s.lineSpacing)} onChange={(v) => set({ lineSpacing: Number(v) as 0 | 1 | 2 })} options={LINE_LABELS.map((l, i) => ({ value: String(i), label: l }))} />
        </section>
        <section className="divide-y divide-line rounded-[var(--r-lg)] border border-line px-4">
          <Switch checked={s.contrast} onChange={(v) => set({ contrast: v })} label="Contraste aumentado" description="Textos mais escuros e bordas mais firmes." />
          <Switch checked={s.highContrast} onChange={(v) => set({ highContrast: v })} label="Alto contraste" description="Preto sobre branco, bordas pretas e sem sombras ou degradês." />
          <Switch checked={s.reduceMotion} onChange={(v) => set({ reduceMotion: v })} label="Reduzir animações" description="Desliga transições, janelas deslizantes, elevação ao passar o mouse e ícones flutuantes." />
          <Switch checked={s.focusBoost} onChange={(v) => set({ focusBoost: v })} label="Foco reforçado" description="Contorno grosso com halo duplo no item selecionado pelo teclado (Tab), visível em qualquer fundo." />
          <Switch checked={s.bigTouch} onChange={(v) => set({ bigTouch: v })} label="Áreas de toque ampliadas" description="Botões e campos mais altos." />
        </section>
        <Alert tone="info" title="Navegação por teclado">
          Use Tab e Shift+Tab para percorrer os itens, Enter para ativar e Esc para fechar janelas.
        </Alert>
      </div>
    </Sheet>
  )
}

function LibrasPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} variant="drawer" size="sm" title="Libras" description="Língua Brasileira de Sinais" footer={<Button block onClick={onClose}>Entendi</Button>}>
      <div className="space-y-4">
        <div className="flex aspect-video items-center justify-center rounded-[var(--r-lg)] border-2 border-dashed border-line-strong bg-surface-2 text-center" role="img" aria-label="Área reservada para o intérprete virtual de Libras, ainda indisponível">
          <div className="px-4">
            <Hand className="mx-auto size-10 text-ink-3" aria-hidden />
            <p className="mt-2 font-display font-bold text-ink">Janela de Libras</p>
            <Badge tone="warn" className="mt-2">Disponibilidade futura</Badge>
          </div>
        </div>
        <Alert tone="warn" title="Ainda não disponível">
          A tradução para Libras ainda não foi contratada ou integrada ao SISLAR. Este painel mostra onde ela ficará, sem simular tradução.
        </Alert>
        <p className="text-base text-ink-2">Enquanto isso, você pode ampliar o texto, aumentar o contraste e usar a leitura com linguagem simples. Para ajuda presencial, procure a coordenação do Lar.</p>
        <Link to="/ajuda" onClick={onClose} className="inline-flex min-h-[var(--tap)] items-center gap-2 font-bold text-primary underline underline-offset-4">
          <Languages className="size-5" aria-hidden /> Ver Ajuda e acessibilidade
        </Link>
      </div>
    </Sheet>
  )
}

function NotificationsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { notifications: list, pending, error, saving, refresh, mark } = useNotifications()
  useEffect(() => { if (open) void refresh() }, [open, refresh])
  const unread = list.filter((n) => !n.read).length
  const markAll = () => { void mark(list.filter((n) => !n.read).map((n) => n.id)) }
  const sorted = [...list].sort((a, b) => +new Date(b.at) - +new Date(a.at))
  return (
    <Sheet
      open={open}
      onClose={onClose}
      variant="drawer"
      size="sm"
      title="Notificações"
      description={unread ? `${unread} não ${unread === 1 ? 'lida' : 'lidas'}` : 'Tudo em dia'}
      footer={
        <Button variant="secondary" block leftIcon={<Check className="size-5" />} onClick={markAll} disabled={!unread || saving}>
          Marcar todas como lidas
        </Button>
      }
    >
      {error != null && <p role="alert" className="mb-2 text-sm text-red-800">{errorMessage(error)} <button type="button" className="underline" onClick={() => void refresh()}>Tentar novamente</button></p>}
      {pending ? <p role="status">Carregando notificações…</p> : sorted.length === 0 ? (
        <EmptyState icon={<BellOff />} title="Nenhuma notificação" description="Lembretes e alertas da instituição aparecerão aqui." compact />
      ) : (
        <ul className="space-y-2">
          {sorted.map((n) => (
            <li key={n.id}>
              <Link
                to={notificationPath(n.link)}
                onClick={() => {
                  if (!n.read) void mark([n.id])
                  onClose()
                }}
                data-surface
                className={cx('block rounded-[var(--r-md)] border p-3.5 hover:border-line-strong', n.read ? 'border-line bg-surface' : 'border-primary/40 bg-primary-soft')}
              >
                <div className="flex items-start gap-3">
                  <Bell className={cx('mt-0.5 size-5 shrink-0', n.read ? 'text-ink-3' : 'text-primary')} aria-hidden />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-bold text-ink">
                      {n.title}
                      {!n.read && <Badge tone="petrol">Nova</Badge>}
                    </p>
                    <p className="mt-0.5 text-sm text-ink-2">{n.body}</p>
                    <p className="mt-1 text-xs font-semibold text-ink-3">{relativeTime(n.at)}</p>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  )
}
