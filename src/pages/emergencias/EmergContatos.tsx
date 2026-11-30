import { useState } from 'react'
import { Phone } from 'lucide-react'
import { Badge, Card, PageHeader, SearchSelect, SectionTitle } from '@/components/ui'
import { EMERGENCY_CONTACTS } from '@/data/emergencies'
import { PATIENTS } from '@/data/patients'

const tel = (p: string) => `tel:${p.replace(/\D/g, '')}`

export default function EmergContatos() {
  const [id, setId] = useState('')
  const patient = PATIENTS.find((p) => p.id === id)
  return (
    <>
      <PageHeader title="Contatos de emergência" description="Números institucionais e contatos da família de cada morador, a um toque." />
      <div className="space-y-6">
        <section aria-label="Contatos institucionais">
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {EMERGENCY_CONTACTS.map((c) => (
              <li key={c.id}>
                <Card className="flex h-full flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-ink">{c.name}</h3>
                    {c.public && <Badge tone="danger">Serviço público</Badge>}
                  </div>
                  <p className="text-sm text-ink-2">{c.role}</p>
                  <a href={tel(c.phone)} className="mt-auto inline-flex min-h-[var(--tap)] items-center gap-2 font-display text-2xl font-extrabold text-primary"><Phone className="size-5" aria-hidden />{c.phone}</a>
                </Card>
              </li>
            ))}
          </ul>
        </section>
        <Card>
          <SectionTitle title="Família do morador" description="Escolha o idoso para ver quem avisar." level={3} />
          <div className="mt-3 max-w-xl">
            <SearchSelect label="Idoso" hideOptional value={id} onChange={setId} placeholder="Busque pelo nome" options={[...PATIENTS].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map((p) => ({ value: p.id, label: p.name, description: `${p.wing} · Quarto ${p.room}` }))} />
          </div>
          {patient && (
            <ul className="mt-4 divide-y divide-line">
              {patient.contacts.map((c) => (
                <li key={c.name} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span><span className="font-semibold text-ink">{c.name}</span><span className="block text-sm text-ink-3">{c.relation}</span></span>
                  <span className="flex items-center gap-3">{c.primary && <Badge tone="teal">Referência</Badge>}<a href={tel(c.phone)} className="inline-flex min-h-[var(--tap)] items-center gap-2 font-bold text-primary"><Phone className="size-4" aria-hidden />{c.phone}</a></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
