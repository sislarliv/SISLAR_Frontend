import { useState } from 'react'
import { BellRing, Mail, MessageCircle, MessageSquareText, MonitorSmartphone, RotateCw, Save } from 'lucide-react'
import { Alert, Badge, Button, Card, Checkbox, DataTable, EmptyState, ErrorState, PageHeader, SectionTitle, SkeletonList, useToast, type Column, type Tone } from '@/components/ui'
import { useLoadState } from '@/hooks/useLoadState'
import { cx } from '@/lib/format'

type Delivery = 'enviado' | 'entregue' | 'falhou'
interface Reminder {
  id: string
  appt: string
  when: string
  to: string
  sentAt: string
  status: Delivery
}
const DELIVERY: Record<Delivery, { label: string; tone: Tone }> = { enviado: { label: 'Enviado', tone: 'petrol' }, entregue: { label: 'Entregue', tone: 'ok' }, falhou: { label: 'Falhou', tone: 'danger' } }

/** Demonstração. Em produção: GET /api/agenda/lembretes */
const SEED: Reminder[] = [
  { id: 'r1', appt: 'Consulta · Helena Barbosa', when: 'hoje às 14:00', to: 'Dra. Camila Rocha', sentAt: 'Hoje, 13:30', status: 'enviado' },
  { id: 'r2', appt: 'Cuidado pessoal · José Antônio Pereira', when: 'hoje às 14:00', to: 'Carlos Eduardo', sentAt: 'Hoje, 13:30', status: 'entregue' },
  { id: 'r3', appt: 'Farmácia · Francisco Nascimento', when: 'hoje às 15:30', to: 'Equipe da farmácia', sentAt: 'Hoje, 13:30', status: 'falhou' },
  { id: 'r4', appt: 'Fisioterapia · Francisco Nascimento', when: 'hoje às 14:00', to: 'Ana Beatriz Lima', sentAt: 'Hoje, 12:00', status: 'entregue' },
  { id: 'r5', appt: 'Cabelo · Maria das Dores Silva', when: 'amanhã às 09:30', to: 'Joana Martins', sentAt: 'Hoje, 09:30', status: 'entregue' },
  { id: 'r6', appt: 'Avaliação · Maria das Dores Silva', when: 'amanhã às 10:00', to: 'Equipe de enfermagem', sentAt: 'Ontem, 10:00', status: 'entregue' },
]

const CHANNELS = [
  { id: 'email', label: 'E-mail', icon: <Mail /> },
  { id: 'whatsapp', label: 'WhatsApp', icon: <MessageCircle /> },
  { id: 'sms', label: 'SMS', icon: <MessageSquareText /> },
]

export default function Lembretes() {
  const toast = useToast()
  const { status, retry } = useLoadState('agenda:lembretes')
  const [lead, setLead] = useState({ d1: true, h2: true, m30: false })
  const [who, setWho] = useState({ pro: true, team: false })
  const [saved, setSaved] = useState({ lead, who })
  const [list, setList] = useState(SEED)

  const dirty = JSON.stringify({ lead, who }) !== JSON.stringify(saved)
  const noLead = !lead.d1 && !lead.h2 && !lead.m30
  const noWho = !who.pro && !who.team
  const invalid = noLead || noWho

  const save = () => {
    if (invalid) return
    setSaved({ lead, who })
    toast.success('Configuração de lembretes salva.')
  }
  const retryOne = (id: string) => {
    setList((l) => l.map((r) => (r.id === id ? { ...r, status: 'enviado' } : r)))
    toast.success('Lembrete reenviado.')
  }

  const columns: Column<Reminder>[] = [
    { key: 'a', header: 'Atendimento', cell: (r) => <span><span className="block font-semibold text-ink">{r.appt}</span><span className="text-sm text-ink-3">{r.when}</span></span> },
    { key: 'to', header: 'Destinatário', cell: (r) => <span className="text-ink-2">{r.to}</span> },
    { key: 's', header: 'Horário de envio', cell: (r) => <span className="whitespace-nowrap text-ink-2">{r.sentAt}</span> },
    { key: 'st', header: 'Status de entrega', cell: (r) => <Badge tone={DELIVERY[r.status].tone}>{DELIVERY[r.status].label}</Badge> },
    {
      key: 'act',
      header: 'Ações',
      className: 'text-right',
      cell: (r) => <div data-no-row className="flex justify-end">{r.status === 'falhou' && <Button variant="secondary" leftIcon={<RotateCw className="size-5" />} onClick={() => retryOne(r.id)}>Tentar novamente</Button>}</div>,
    },
  ]

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader title="Lembretes de atendimento" description="Defina quando e para quem o sistema avisa antes de cada atendimento." />

      <Card>
        <SectionTitle title="Configuração" icon={<BellRing />} />
        <div className="mt-4 grid gap-6 lg:grid-cols-3">
          <fieldset>
            <legend className="font-semibold text-ink">Avisar com antecedência de</legend>
            <Checkbox label="1 dia" checked={lead.d1} onChange={(v) => setLead((s) => ({ ...s, d1: v }))} />
            <Checkbox label="2 horas" checked={lead.h2} onChange={(v) => setLead((s) => ({ ...s, h2: v }))} />
            <Checkbox label="30 minutos" checked={lead.m30} onChange={(v) => setLead((s) => ({ ...s, m30: v }))} />
            {noLead && <p role="alert" className="text-sm font-semibold text-danger">Escolha ao menos uma antecedência.</p>}
          </fieldset>
          <fieldset>
            <legend className="font-semibold text-ink">Quem recebe</legend>
            <Checkbox label="Profissional responsável" checked={who.pro} onChange={(v) => setWho((s) => ({ ...s, pro: v }))} />
            <Checkbox label="Equipe do setor" checked={who.team} onChange={(v) => setWho((s) => ({ ...s, team: v }))} />
            {noWho && <p role="alert" className="text-sm font-semibold text-danger">Escolha ao menos um destinatário.</p>}
          </fieldset>
          <fieldset>
            <legend className="font-semibold text-ink">Canal</legend>
            <Checkbox label={<span className="flex items-center gap-2"><MonitorSmartphone className="size-5 text-primary" aria-hidden />Notificação no sistema</span>} checked onChange={() => {}} description="Aparece no menu de notificações do cabeçalho." />
            {CHANNELS.map((c) => (
              <div key={c.id} aria-disabled className={cx('flex min-h-[var(--tap)] items-center gap-3 py-2 opacity-60')}>
                <span className="size-6 shrink-0 rounded-[7px] border-2 border-line bg-surface-3" aria-hidden />
                <span className="flex flex-1 items-center gap-2 font-medium text-ink-2 [&>svg]:size-5" aria-label={`${c.label}, desabilitado`}>{c.icon}{c.label}</span>
                <Badge tone="neutral">A definir</Badge>
              </div>
            ))}
          </fieldset>
        </div>
        <Alert tone="info" className="mt-4">A instituição ainda não definiu os canais externos. Por enquanto, os lembretes chegam apenas dentro do sistema.</Alert>
        <div className="mt-4 flex justify-end">
          <Button leftIcon={<Save className="size-5" />} onClick={save} disabled={!dirty || invalid}>Salvar configuração</Button>
        </div>
      </Card>

      <section aria-labelledby="enviados">
        <div className="mb-3"><SectionTitle title="Lembretes enviados" description="Últimos avisos gerados pelo sistema." /></div>
        <h3 id="enviados" className="sr-only">Lembretes enviados</h3>
        {status === 'loading' ? (
          <SkeletonList count={4} />
        ) : status === 'error' ? (
          <ErrorState onRetry={retry} />
        ) : list.length === 0 ? (
          <EmptyState icon={<BellRing />} title="Nenhum lembrete enviado" description="Os avisos aparecerão aqui conforme os atendimentos se aproximam." />
        ) : (
          <DataTable caption="Lembretes enviados" columns={columns} rows={list} rowKey={(r) => r.id} renderCard={(r) => (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2"><span className="font-semibold text-ink">{r.appt}</span><Badge tone={DELIVERY[r.status].tone}>{DELIVERY[r.status].label}</Badge></div>
              <p className="text-sm text-ink-3">{r.when} · para {r.to}</p>
              <p className="text-sm text-ink-3">Enviado: {r.sentAt}</p>
              {r.status === 'falhou' && <Button variant="secondary" leftIcon={<RotateCw className="size-5" />} onClick={() => retryOne(r.id)}>Tentar novamente</Button>}
            </div>
          )} />
        )}
      </section>
    </div>
  )
}
