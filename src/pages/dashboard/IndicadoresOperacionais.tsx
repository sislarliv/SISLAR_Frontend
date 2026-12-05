import type { Query } from '@/lib/api';
import type { ApiRecord } from '@/lib/types';
import { Panel, QueryResult, Value } from '@/components/ui/api-data';
import { useApiQuery } from '@/hooks/useApiQuery';

function Indicator({ kind, title, query }: { kind: string; title: string; query: Query }) {
  const result = useApiQuery<ApiRecord>(`/indicadores/${kind}`, query)
  return <Panel title={title}><QueryResult result={result}>{(row) => <Value value={row} />}</QueryResult></Panel>
}

export default function IndicadoresOperacionais({ query }: { query: Query }) {
  return <section aria-label="Indicadores de atendimentos, tarefas e equipe" className="grid gap-4 xl:grid-cols-3">
    <Indicator kind="atendimentos" title="Atendimentos" query={query} />
    <Indicator kind="tarefas" title="Tarefas" query={query} />
    <Indicator kind="equipe" title="Equipe" query={query} />
  </section>
}
