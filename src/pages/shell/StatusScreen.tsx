import type { ReactNode } from 'react'
import { Brand } from '@/components/layout/Logo'

export default function StatusScreen({ icon, tone, title, children, actions }: { icon: ReactNode; tone: string; title: string; children: ReactNode; actions: ReactNode }) {
  return (
    <main id="conteudo" tabIndex={-1} className="mx-auto flex min-h-dvh w-full max-w-lg flex-col items-center justify-center px-5 py-10 text-center outline-none">
      <Brand />
      <span className={`mt-10 flex size-20 items-center justify-center rounded-full [&>svg]:size-10 ${tone}`} aria-hidden>
        {icon}
      </span>
      <h1 className="mt-6 font-display text-3xl font-extrabold text-ink">{title}</h1>
      <div className="mt-3 space-y-2 text-base text-ink-2">{children}</div>
      <div className="mt-8 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">{actions}</div>
    </main>
  )
}
