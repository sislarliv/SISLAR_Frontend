import type { MouseEvent as _M, ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { cx } from '@/lib/format'

export interface Column<T> {
  key: string
  header: string
  cell: (row: T) => ReactNode
  className?: string
}
/**
 * Tabela no desktop (md+), lista de cartões no celular (via `renderCard`).
 * `href` torna a linha inteira navegável (clique na linha ou no link da primeira coluna).
 */
const INTERACTIVE = 'a,button,input,select,textarea,label,summary,[role="button"],[role="menuitem"],[data-no-row]'

export function DataTable<T>({ columns, rows, rowKey, renderCard, href, caption }: { columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; renderCard: (r: T) => ReactNode; href?: (r: T) => string; caption: string }) {
  const navigate = useNavigate()
  const openRow = (e: _M, to: string) => {
    if ((e.target as HTMLElement).closest('a,button,input,select,textarea,label,[role=button]')) return
    if (window.getSelection()?.toString()) return
    if (e.metaKey || e.ctrlKey) window.open(to, '_blank')
    else navigate(to)
  }
  return (
    <>
      <ul className="space-y-3 md:hidden" aria-label={caption}>
        {rows.map((r) => (
          <li key={rowKey(r)}>
            {href ? (
              <Link to={href(r)} data-surface className="block rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1 transition hover:border-line-strong hover:shadow-2 active:scale-[0.99]">
                {renderCard(r)}
              </Link>
            ) : (
              <div data-surface className="rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
                {renderCard(r)}
              </div>
            )}
          </li>
        ))}
      </ul>
      <div data-surface className="hidden overflow-x-auto rounded-[var(--r-lg)] border border-line bg-surface shadow-1 md:block">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-line bg-surface-2">
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cx('px-4 py-3 text-sm font-bold text-ink-2', c.className)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={rowKey(r)}
                onClick={href ? (e) => openRow(e, href(r)) : undefined}
                className={cx('group border-b border-line last:border-0 hover:bg-primary-soft/40', href && 'cursor-pointer')}
              >
                {columns.map((c, i) => (
                  <td key={c.key} className={cx('px-4 py-3 align-middle', c.className)}>
                    {href && i === 0 ? (
                      <Link to={href(r)} className="block rounded-sm">
                        {c.cell(r)}
                      </Link>
                    ) : (
                      c.cell(r)
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
