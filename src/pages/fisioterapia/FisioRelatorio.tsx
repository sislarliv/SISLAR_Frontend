import { useMemo, useState } from 'react'
import { FileDown, FileText, Printer } from 'lucide-react'
import { Alert, Badge, Button, Card, EmptyState, ErrorState, KeyValue, PageHeader, SectionTitle, SelectInput, SkeletonList, TextInput, useToast } from '@/components/ui'
import { printNode } from '@/lib/print'
import { useLoadState } from '@/hooks/useLoadState'
import { addDays, dateKey } from '@/data/agenda'
import { LEVEL_LABEL, PHYSIOS, fmtDate, freqLabel } from '@/data/fisioterapia'
import { useAgenda } from '@/pages/agenda/shared'
import { useFisio } from './shared'

export default function FisioRelatorio() {
  const { plans } = useFisio()
  const { appts } = useAgenda()
  const toast = useToast()
  const { status, retry } = useLoadState('fisio:relatorio')
  const [patient, setPatient] = useState('Francisco Nascimento')
  const [pro, setPro] = useState('')
  const [from, setFrom] = useState(dateKey(addDays(new Date(), -30)))
  const [to, setTo] = useState(dateKey(new Date()))

  const err = !from || !to ? 'Informe o período.' : from > to ? 'A data final deve ser igual ou posterior à inicial.' : undefined
  const patients = [...new Set(plans.map((p) => p.patient))]
  const plan = plans.find((p) => p.patient === patient && (!pro || p.pro === pro))

  const sessions = useMemo(() => appts.filter((a) => a.typeId === 't-fisio' && a.patient === patient && a.status !== 'cancelado' && a.date >= from && a.date <= to && a.date <= dateKey(new Date())), [appts, patient, from, to])
  const done = sessions.filter((a) => a.status === 'realizado').length
  const evos = plan ? plan.evolutions.filter((e) => e.date >= from && e.date <= to).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)) : []

  const doPrint = (pdf: boolean) => {
    if (!printNode('fisio-report', 'Relatório de evolução da fisioterapia')) return toast.error('Não foi possível abrir a impressão', 'Permita pop-ups para este site e tente de novo.')
    if (pdf) toast.info('Para gerar o PDF', 'Na janela de impressão, escolha “Salvar como PDF” como destino.')
  }

  return (
    <div className="min-w-0 space-y-5">
      <PageHeader title="Relatório de evolução da fisioterapia" description="Escolha o idoso e o período para ver o relatório antes de imprimir." />
      <section data-surface aria-label="Filtros" className="rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
        <div className="filters grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SelectInput label="Idoso" value={patient} onChange={(e) => setPatient(e.target.value)} options={patients.map((n) => ({ value: n, label: n }))} />
          <SelectInput label="Fisioterapeuta" value={pro} onChange={(e) => setPro(e.target.value)} placeholder="Todos os fisioterapeutas" options={PHYSIOS.map((n) => ({ value: n, label: n }))} />
          <TextInput label="De" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <TextInput label="Até" type="date" value={to} min={from} error={err} onChange={(e) => setTo(e.target.value)} />
        </div>
      </section>

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" leftIcon={<Printer className="size-5" />} onClick={() => doPrint(false)} disabled={!plan || !!err}>Imprimir</Button>
        <Button leftIcon={<FileDown className="size-5" />} onClick={() => doPrint(true)} disabled={!plan || !!err}>Exportar PDF</Button>
      </div>

      {status === 'loading' ? (
        <SkeletonList count={3} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : err ? (
        <Alert tone="warn" title="Revise o período">{err}</Alert>
      ) : !plan ? (
        <EmptyState icon={<FileText />} title="Nenhum plano encontrado" description="Não há plano deste idoso com o fisioterapeuta escolhido." action={<Button variant="secondary" onClick={() => setPro('')}>Limpar fisioterapeuta</Button>} />
      ) : (
        <article id="fisio-report" aria-label="Pré-visualização do relatório" data-surface className="mx-auto w-full max-w-3xl space-y-6 rounded-[var(--r-lg)] border border-line bg-surface p-5 shadow-2 sm:p-8">
          <header className="border-b border-line pb-4">
            <p className="text-sm font-bold uppercase tracking-wide text-ink-3">Sislar · Fisioterapia</p>
            <h2 className="font-display text-2xl font-extrabold text-ink">Relatório de evolução</h2>
            <p className="text-ink-2">Período: {fmtDate(from)} a {fmtDate(to)}</p>
          </header>

          <section>
            <SectionTitle level={3} title="Dados do plano" />
            <div className="mt-3">
              <KeyValue items={[
                { label: 'Idoso', value: plan.patient },
                { label: 'Fisioterapeuta responsável', value: plan.pro },
                { label: 'Objetivo', value: plan.goal },
                { label: 'Vigência', value: `${fmtDate(plan.start)} a ${fmtDate(plan.end)}` },
                { label: 'Frequência', value: freqLabel(plan) },
                { label: 'Status', value: plan.closed ? 'Encerrado' : 'Ativo' },
              ]} />
            </div>
          </section>

          <section>
            <SectionTitle level={3} title="Atividades" />
            {plan.activities.length === 0 ? (
              <p className="mt-2 text-ink-3">Nenhuma atividade cadastrada no plano.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {plan.activities.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                    <span><span className="font-semibold text-ink">{a.description}</span><span className="block text-sm text-ink-3">{a.frequency} · {a.minutes} min{a.adjust ? ` · ${a.adjust}` : ''}</span></span>
                    <Badge tone="teal">{LEVEL_LABEL[a.level]}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <SectionTitle level={3} title="Presença" />
            {sessions.length === 0 ? (
              <p className="mt-2 text-ink-3">Nenhuma sessão no período.</p>
            ) : (
              <p className="mt-2 text-lg text-ink"><span className="font-display text-2xl font-extrabold">{done} de {sessions.length}</span> sessões realizadas <span className="text-ink-3">({Math.round((done / sessions.length) * 100)}%)</span></p>
            )}
          </section>

          <section>
            <SectionTitle level={3} title="Evoluções do período" />
            {evos.length === 0 ? (
              <p className="mt-2 text-ink-3">Nenhuma evolução registrada neste período.</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {evos.map((e) => (
                  <li key={e.id} className="rounded-[var(--r-md)] border border-line p-3">
                    <p className="text-sm font-bold text-ink">{fmtDate(e.date)} às {e.time} · {e.pro}</p>
                    <p className="mt-1 text-ink-2">{e.text}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </article>
      )}
    </div>
  )
}
