import { Accessibility, Hand, Keyboard, Languages, LifeBuoy, Type } from 'lucide-react'
import { useA11y } from '@/state/a11y'
import { Card, Disclosure, SectionTitle } from '@/components/ui/display'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/feedback'
import { PageHeader } from '@/components/ui/nav'

const FAQ: { q: string; a: string }[] = [
  { q: 'Como registro uma evolução de enfermagem?', a: 'Abra o prontuário do morador, toque em “Registrar evolução”, preencha a descrição e confirme. Depois de finalizada, a evolução fica somente leitura. Para alterar, use “Solicitar correção”, que guarda o texto anterior e o motivo.' },
  { q: 'Por que não consigo ver ou usar uma função?', a: 'Cada perfil acessa apenas o que a sua função precisa. Botões bloqueados mostram o motivo. Se precisar de acesso, fale com a administração.' },
  { q: 'Um documento arquivado foi apagado?', a: 'Não. Arquivar tira o documento da lista principal, mas ele continua guardado e pode ser restaurado em “Arquivados”.' },
  { q: 'O que significa “fora da faixa configurada” nos sinais vitais?', a: 'É apenas um aviso operacional: o valor ficou fora da faixa definida pela instituição. O sistema não interpreta nem recomenda condutas.' },
  { q: 'Meus dados se perdem se eu sair do formulário?', a: 'Se houver informação não salva, o sistema avisa antes de sair e você escolhe entre continuar preenchendo ou sair sem salvar.' },
]

export default function Help() {
  const { openPanel } = useA11y()
  return (
    <>
      <PageHeader title="Ajuda e acessibilidade" description="Recursos para usar o SISLAR com conforto e respostas para dúvidas comuns." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <Card>
            <SectionTitle icon={<Accessibility className="size-6" />} title="Recursos de acessibilidade" description="Disponíveis em qualquer tela, pelo ícone no topo ou aqui." />
            <ul className="mt-4 space-y-3 text-base text-ink">
              {['Aumentar o tamanho do texto e o espaço entre linhas', 'Contraste aumentado e modo de alto contraste', 'Reduzir animações', 'Foco reforçado para navegação por teclado', 'Áreas de toque ampliadas para celular'].map((t) => (
                <li key={t} className="flex gap-3"><Type className="mt-0.5 size-5 shrink-0 text-teal-ink" aria-hidden />{t}</li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button leftIcon={<Accessibility className="size-5" />} onClick={() => openPanel('a11y')}>Abrir central de acessibilidade</Button>
              <Button variant="secondary" leftIcon={<Hand className="size-5" />} onClick={() => openPanel('libras')}>Libras</Button>
            </div>
          </Card>
          <Card>
            <SectionTitle icon={<LifeBuoy className="size-6" />} title="Perguntas frequentes" />
            <div className="mt-3 space-y-2">
              {FAQ.map((f, i) => (
                <Disclosure key={f.q} title={f.q} defaultOpen={i === 0}>
                  <p className="text-base text-ink-2">{f.a}</p>
                </Disclosure>
              ))}
            </div>
          </Card>
        </div>
        <div className="space-y-6">
          <Card>
            <SectionTitle icon={<Keyboard className="size-6" />} title="Atalhos de teclado" />
            <dl className="mt-3 divide-y divide-line text-base">
              {[['Tab / Shift + Tab', 'Avançar e voltar entre itens'], ['Enter ou Espaço', 'Ativar botões e links'], ['Esc', 'Fechar janelas e painéis'], ['Setas', 'Navegar em listas de opções']].map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="rounded-md bg-surface-2 px-2 py-1 font-mono text-sm font-bold text-ink">{k}</dt>
                  <dd className="text-right text-ink-2">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Alert tone="warn" title="Libras: disponibilidade futura">
            <span className="flex items-start gap-2"><Languages className="mt-0.5 size-5 shrink-0" aria-hidden />A tradução automática para Libras ainda não está integrada. O painel mostra onde ela ficará e não simula tradução.</span>
          </Alert>
          <Alert tone="info" title="Precisa de ajuda presencial?">Procure a coordenação do Lar do Irmão Velho. Os canais de suporte definitivos serão informados pela instituição.</Alert>
        </div>
      </div>
    </>
  )
}
