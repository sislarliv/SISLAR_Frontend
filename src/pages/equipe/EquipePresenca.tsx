import { useMemo, useState } from 'react'
import { ClipboardCheck, ClipboardList, Users } from 'lucide-react'
import { Alert, Avatar, Button, Card, EmptyState, ErrorState, PageHeader, SectionTitle, SelectInput, SkeletonList, TextInput } from '@/components/ui'
import { addDays, dateKey } from '@/data/agenda'
import { KIND_LABEL, PERIOD_LABEL, timeOf, type MemberKind } from '@/data/equipe'
import { dmy } from '@/data/odonto'
import { useLoadState } from '@/hooks/useLoadState'
import { plural } from '@/lib/format'
import PresencaModal from './PresencaModal'
import { KindBadge, useEquipe } from './shared'

export default function EquipePresenca() {
  const { members, presence } = useEquipe()
  const { status, retry } = useLoadState('equipe:presenca')
  const today = dateKey(new Date())
  const [date, setDate] = useState(today)
  const [kind, setKind] = useState('')
  const [modal, setModal] = useState(false)

  const dayRows = useMemo(
    () => presence.filter((p) => p.date === date).flatMap((p) => { const m = members.find((x) => x.id === p.memberId); return m ? [{ p, m }] : [] }),
    [presence, members, date],
  )
  const count = (k: MemberKind) => dayRows.filter((r) => r.m.kind === k).length
  const rows = dayRows.filter((r) => !kind || r.m.kind === kind)
  const groups = useMemo(() => {
    const map = new Map<string, typeof rows>()
    rows.forEach((r) => map.set(r.m.area, [...(map.get(r.m.area) ?? []), r]))
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([area, list]) => [area, list.sort((a, b) => a.m.name.localeCompare(b.m.name))] as const)
  }, [rows])

  const when = date === today ? 'hoje' : `em ${dmy(date)}`
  const parts = [`${plural(count('funcionario'), 'funcionário', 'funcionários')}`, `${plural(count('voluntario'), 'voluntário', 'voluntários')}`, ...(count('externo') ? [plural(count('externo'), 'colaborador externo', 'colaboradores externos')] : [])]
  const summary = `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]} trabalhando ${when}`

  const history = useMemo(() => Array.from({ length: 14 }, (_, i) => dateKey(addDays(new Date(), -i))).map((d) => {
    const l = presence.filter((p) => p.date === d).map((p) => members.find((m) => m.id === p.memberId)?.kind)
    return { d, f: l.filter((k) => k === 'funcionario').length, v: l.filter((k) => k === 'voluntario').length, e: l.filter((k) => k === 'externo').length }
  }), [presence, members])

  const registerBtn = <Button leftIcon={<ClipboardCheck className="size-5" />} onClick={() => setModal(true)}>Registrar presença</Button>
  return (
    <>
      <PageHeader title={date === today ? 'Quem está trabalhando hoje' : 'Quem está trabalhando'} description="Presença da equipe por dia, agrupada por setor." breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Equipe', to: '/equipe' }, { label: 'Quem está trabalhando' }]} actions={registerBtn} />
      <section data-surface aria-label="Filtros" className="mb-4 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
        <div className="filters grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextInput label="Data" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value || today)} />
          <SelectInput label="Vínculo" value={kind} onChange={(e) => setKind(e.target.value)} placeholder="Todos" options={(Object.keys(KIND_LABEL) as MemberKind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))} />
        </div>
      </section>
      {status === 'loading' ? (
        <SkeletonList count={4} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : (
        <div className="space-y-6">
          {dayRows.length > 0 && <Alert tone="info" title={summary} />}
          {dayRows.length === 0 ? (
            <EmptyState icon={<Users />} title="Ninguém registrado neste dia" description="Registre a presença de quem trabalhou." action={registerBtn} />
          ) : rows.length === 0 ? (
            <EmptyState icon={<Users />} title="Ninguém com este vínculo neste dia" action={<Button variant="secondary" onClick={() => setKind('')}>Limpar filtro</Button>} />
          ) : (
            groups.map(([area, list]) => (
              <section key={area} aria-label={area}>
                <SectionTitle level={3} title={area} description={plural(list.length, 'pessoa', 'pessoas')} />
                <ul className="mt-3 divide-y divide-line overflow-hidden rounded-[var(--r-lg)] border border-line bg-surface shadow-1" data-surface>
                  {list.map(({ p, m }) => (
                    <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                      <Avatar name={m.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-ink">{m.name}</p>
                        <p className="truncate text-sm text-ink-3">{m.role}{p.notes ? ` · ${p.notes}` : ''}</p>
                      </div>
                      <KindBadge kind={m.kind} />
                      <p className="w-full text-sm font-semibold tabular-nums text-ink-2 sm:w-auto sm:min-w-[210px] sm:text-right">{timeOf(m, p.period)}{m.kind === 'funcionario' ? ` (${PERIOD_LABEL[p.period].toLowerCase()})` : ''}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
          <Card>
            <SectionTitle title="Histórico dos últimos 14 dias" description="Escolha um dia para ver quem trabalhou." icon={<ClipboardList />} />
            <ul className="mt-3 space-y-2 sm:hidden">
              {history.map((h) => (
                <li key={h.d} className={h.d === date ? 'rounded-[var(--r-md)] bg-primary-soft p-3' : 'rounded-[var(--r-md)] border border-line p-3'}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-bold text-ink">{dmy(h.d)}{h.d === today ? ' · hoje' : ''}</p>
                    <Button size="sm" variant="secondary" aria-label={`Ver ${dmy(h.d)}`} onClick={() => setDate(h.d)}>Ver</Button>
                  </div>
                  <p className="mt-2 text-sm text-ink-2">{h.f} funcionários · {h.v} voluntários{h.e ? ` · ${h.e} externos` : ''}</p>
                </li>
              ))}
            </ul>
            <div className="mt-3 hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[480px] text-left text-base">
                <caption className="sr-only">Presenças por dia</caption>
                <thead className="text-sm text-ink-3"><tr>{['Data', 'Funcionários', 'Voluntários', 'Externos', ''].map((h, i) => <th key={i} scope="col" className="py-2 pr-4 font-bold">{h || <span className="sr-only">Ação</span>}</th>)}</tr></thead>
                <tbody className="divide-y divide-line">
                  {history.map((h) => (
                    <tr key={h.d} className={h.d === date ? 'bg-primary-soft/50' : undefined}>
                      <td className="py-2 pr-4 font-semibold text-ink">{dmy(h.d)}{h.d === today ? ' · hoje' : ''}</td>
                      <td className="py-2 pr-4 tabular-nums text-ink-2">{h.f}</td>
                      <td className="py-2 pr-4 tabular-nums text-ink-2">{h.v}</td>
                      <td className="py-2 pr-4 tabular-nums text-ink-2">{h.e}</td>
                      <td className="py-2 text-right"><Button size="sm" variant="secondary" aria-label={`Ver ${dmy(h.d)}`} onClick={() => setDate(h.d)}>Ver</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
      <PresencaModal open={modal} defaultDate={date} onClose={() => setModal(false)} />
    </>
  )
}
