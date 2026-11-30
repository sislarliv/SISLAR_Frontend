import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { Accessibility, Bell, ChevronsLeft, ChevronsRight, CircleHelp, Hand, LogOut, Menu, ShieldCheck, UserRound } from 'lucide-react'
import { useSession } from '@/state/session'
import { useA11y } from '@/state/a11y'
import { useCollection } from '@/state/store'
import { profilesLabel } from '@/lib/permissions'
import { cx } from '@/lib/format'
import { Avatar, DemoTag } from '@/components/ui/display'
import { Dropdown, Sheet } from '@/components/ui/overlay'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/feedback'
import { Brand } from './Logo'
import { CORE_NAV, MODULE_NAV, SUPPLY_NAV, type NavItem } from './nav-items'

function useVisibleNav() {
  const { can } = useSession()
  const core = CORE_NAV.filter((i) => (i.anyOf ? i.anyOf.some((p) => can(p)) : !i.perm || can(i.perm)))
  const modules = MODULE_NAV.filter((i) => i.perm && can(i.perm))
  const supply = SUPPLY_NAV.filter((i) => i.perm && can(i.perm))
  return { core, modules, supply }
}

function SideLink({ item, collapsed, onClick }: { item: NavItem; collapsed?: boolean; onClick?: () => void }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onClick}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cx(
          'group relative flex min-h-[var(--tap)] items-center gap-3 rounded-2xl p-1.5 pr-3 font-bold transition-all',
          collapsed && 'justify-center pr-1.5',
          isActive ? 'bg-white/15 text-white shadow-[0_8px_20px_-10px_rgb(0_0_0/0.5)]' : 'text-white/80 hover:bg-white/10 hover:text-white',
        )
      }
    >
      {({ isActive }) => (
        <>
          <span className={cx('flex size-10 shrink-0 items-center justify-center rounded-xl transition-all', isActive ? 'bg-white text-petrol-800 shadow-2' : 'bg-white/10 group-hover:bg-white/20')}>
            <item.icon className="size-5" aria-hidden />
          </span>
          <span className={cx('leading-tight', collapsed && 'sr-only')}>{item.label}</span>
          {isActive && !collapsed && <span aria-hidden className="ml-auto size-2 rounded-full bg-[#5fd0ff]" />}
        </>
      )}
    </NavLink>
  )
}

function NavSection({ title, items, collapsed, onNavigate }: { title: string; items: NavItem[]; collapsed?: boolean; onNavigate?: () => void }) {
  if (!items.length) return null
  return (
    <div>
      <p className={cx('mb-2 px-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/65', collapsed && 'sr-only')}>{title}</p>
      {collapsed && <div aria-hidden className="mx-3 mb-2 h-px bg-white/10" />}
      <ul className="space-y-1">
        {items.map((i) => (
          <li key={i.id}>
            <SideLink item={i} collapsed={collapsed} onClick={onNavigate} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function NavList({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { core, modules, supply } = useVisibleNav()
  return (
    <nav aria-label="Navegação principal" className="space-y-6">
      <NavSection title="Cuidado" items={core.filter((i) => i.id !== 'usuarios' && i.id !== 'configuracoes')} collapsed={collapsed} onNavigate={onNavigate} />
      <NavSection title="Medicação e insumos" items={supply} collapsed={collapsed} onNavigate={onNavigate} />
      <NavSection title="Administração" items={core.filter((i) => i.id === 'usuarios')} collapsed={collapsed} onNavigate={onNavigate} />
      <NavSection title="Outros módulos" items={modules} collapsed={collapsed} onNavigate={onNavigate} />
      <NavSection title="Sistema" items={core.filter((i) => i.id === 'configuracoes')} collapsed={collapsed} onNavigate={onNavigate} />
    </nav>
  )
}

function UserCard({ collapsed }: { collapsed?: boolean }) {
  const { user } = useSession()
  if (!user) return null
  return (
    <Link to="/perfil" title={collapsed ? user.name : undefined} className={cx('flex items-center gap-3 rounded-2xl border border-white/10 bg-white/10 p-2.5 transition hover:bg-white/15', collapsed && 'justify-center p-1.5')}>
      <Avatar name={user.name} size="sm" />
      <span className={cx('min-w-0 leading-tight', collapsed && 'sr-only')}>
        <span className="block truncate text-sm font-bold text-white">{user.name}</span>
        <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-white/75"><ShieldCheck className="size-3.5 shrink-0" aria-hidden />{profilesLabel(user.profiles)}</span>
      </span>
    </Link>
  )
}

function ProfileSwitch({ className }: { className?: string }) {
  const { user, staff, switchProfile } = useSession()
  const nav = useNavigate()
  const toast = useToast()
  return (
    <label className={cx('block', className)}>
      <span className="sr-only">Perfil de demonstração</span>
      <select
        value={user?.id}
        onChange={(e) => {
          switchProfile(e.target.value)
          const s = staff.find((x) => x.id === e.target.value)
          toast.info(`Perfil alterado: ${s ? profilesLabel(s.profiles) : ''}`, 'Menus, rotas e ações foram atualizados.')
          nav('/')
        }}
        className="min-h-11 w-full rounded-full border border-line-strong bg-surface px-4 text-sm font-semibold text-ink"
      >
        {staff.filter((s) => s.demo).map((s) => (
          <option key={s.id} value={s.id}>
            Demo: {profilesLabel(s.profiles)}
          </option>
        ))}
      </select>
    </label>
  )
}

export default function AppShell() {
  const { user, logout } = useSession()
  const { openPanel, settings } = useA11y()
  const [notifs] = useCollection('notifications')
  const unread = notifs.filter((n) => !n.read).length
  const [more, setMore] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const loc = useLocation()
  const { core, modules, supply } = useVisibleNav()
  const pageTitle = [...core, ...supply, ...modules].find((i) => (i.end ? loc.pathname === i.to : loc.pathname.startsWith(i.to)))?.label

  useEffect(() => {
    document.getElementById('conteudo')?.scrollTo?.({ top: 0 })
    window.scrollTo({ top: 0 })
  }, [loc.pathname])

  if (!user) return null
  const bottom = [...core.filter((i) => i.id !== 'usuarios' && i.id !== 'configuracoes'), ...supply].slice(0, 4)

  return (
    <div className="min-h-dvh bg-canvas [--header-h:4rem]">
      <aside className={cx('on-dark fixed inset-y-0 left-0 z-30 hidden flex-col bg-[image:var(--grad-side)] bg-petrol-900 text-white shadow-3 transition-[width] lg:flex', collapsed ? 'w-[88px]' : 'w-[272px]')} aria-label="Menu lateral">
        <div className={cx('flex min-h-[var(--header-h)] items-center border-b border-white/10 px-4', collapsed && 'justify-center px-0')}>
          <Link to="/" aria-label="SISLAR, ir para o início">
            <Brand compact={collapsed} onDark />
          </Link>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-5">
          <NavList collapsed={collapsed} />
        </div>
        <div className="space-y-2 border-t border-white/10 p-3">
          <UserCard collapsed={collapsed} />
          <button type="button" onClick={() => setCollapsed((c) => !c)} aria-pressed={collapsed} className={cx('flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm font-semibold text-white/85 hover:bg-white/10', collapsed && 'justify-center px-0')}>
            {collapsed ? <ChevronsRight className="size-6" aria-hidden /> : <ChevronsLeft className="size-6" aria-hidden />}
            <span className={cx(collapsed && 'sr-only')}>{collapsed ? 'Expandir menu' : 'Recolher menu'}</span>
          </button>
        </div>
      </aside>

      <div className={cx('transition-[padding]', collapsed ? 'lg:pl-[88px]' : 'lg:pl-[272px]')}>
        <header className="sticky top-0 z-20 flex min-h-[var(--header-h)] items-center gap-2 border-b py-2 border-line bg-surface px-3 sm:px-6" data-surface>
          <div className="flex items-center lg:hidden">
            <button type="button" onClick={() => setMore(true)} aria-label="Abrir menu principal" aria-haspopup="dialog" className="-ml-2 mr-1 flex size-11 items-center justify-center rounded-full text-ink hover:bg-primary-soft">
              <Menu className="size-6" aria-hidden />
            </button>
            <Link to="/" aria-label="SISLAR, ir para o início">
              <Brand compact />
            </Link>
          </div>
          <div className="hidden min-w-0 items-center gap-3 lg:flex">
            <p className="truncate font-display text-xl font-extrabold text-ink">{pageTitle ?? 'SISLAR'}</p>
            <DemoTag />
          </div>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <Link to="/perfil" className="hidden min-h-11 max-w-64 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-sm font-bold text-petrol-800 shadow-1 hover:border-primary xl:flex" title="Suas funções neste sistema">
              <ShieldCheck className="size-5 shrink-0 text-primary" aria-hidden />
              <span className="truncate">{profilesLabel(user.profiles)}</span>
            </Link>
            <ProfileSwitch className="hidden w-52 2xl:block" />
            <span aria-hidden className="mx-1 hidden h-6 w-px bg-line xl:block" />
            <HeaderBtn label="Libras" onClick={() => openPanel('libras')}>
              <Hand className="size-6" aria-hidden />
            </HeaderBtn>
            <HeaderBtn label="Acessibilidade" onClick={() => openPanel('a11y')} dot={Object.values(settings).some((v) => v)}>
              <Accessibility className="size-6" aria-hidden />
            </HeaderBtn>
            <HeaderBtn label={unread ? `Notificações, ${unread} não lidas` : 'Notificações'} onClick={() => openPanel('notifications')} count={unread}>
              <Bell className="size-6" aria-hidden />
            </HeaderBtn>
            <Dropdown
              trigger={({ toggle, open }) => (
                <button type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={open} className="flex min-h-11 items-center gap-2 rounded-full border border-transparent py-1 pl-1 pr-2 hover:border-line hover:bg-surface xl:pr-3">
                  <Avatar name={user.name} size="sm" />
                  <span className="hidden max-w-40 text-left leading-tight xl:block">
                    <span className="block truncate text-sm font-bold text-ink">{user.name}</span>
                    <span className="block truncate text-xs text-ink-2">{profilesLabel(user.profiles)}</span>
                  </span>
                  <span className="sr-only xl:hidden">Menu do usuário</span>
                </button>
              )}
              header={
                <div className="border-b border-line px-3 pb-3 pt-2">
                  <p className="font-bold text-ink">{user.name}</p>
                  <p className="text-sm text-ink-2">{user.roleLabel}</p>
                  <p className="mt-1 text-xs font-semibold text-primary">Funções: {profilesLabel(user.profiles)}</p>
                </div>
              }
              items={[
                { label: 'Meu perfil', icon: <UserRound className="size-5" />, to: '/perfil' },
                { label: 'Ajuda e acessibilidade', icon: <CircleHelp className="size-5" />, to: '/ajuda' },
                { label: 'Sair', icon: <LogOut className="size-5" />, onSelect: () => logout('manual'), danger: true },
              ]}
            />
          </div>
        </header>

        <main id="conteudo" tabIndex={-1} className="mx-auto w-full max-w-[1280px] px-4 pb-32 pt-5 outline-none sm:px-6 sm:pt-7 lg:px-8 lg:pb-12">
          <Outlet />
        </main>
      </div>

      <nav aria-label="Navegação rápida" className="on-dark pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden">
        <ul className="pointer-events-auto mx-auto flex max-w-md rounded-[26px] border border-white/10 bg-[image:var(--grad-side)] bg-petrol-900 p-1.5 shadow-3">
          {bottom.map((i) => (
            <li key={i.id} className="min-w-0 flex-1">
              <NavLink to={i.to} end={i.end} className={({ isActive }) => cx('flex min-h-16 min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 text-[min(0.75rem,3.1vw)] font-bold transition-colors', isActive ? 'text-white' : 'text-white/75')}>
                {({ isActive }) => (
                  <>
                    <span className={cx('flex h-9 items-center justify-center rounded-full', 'transition-all duration-200', isActive ? 'w-14 -translate-y-0.5 bg-white text-petrol-800 shadow-2' : 'w-11')}>
                      <i.icon className="size-6" aria-hidden />
                    </span>
                    <span className="max-w-full truncate">{i.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
          <li className="min-w-0 flex-1">
            <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" className="flex min-h-16 w-full min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-[min(0.75rem,3.1vw)] font-bold text-white/80">
              <span className="flex h-9 w-12 items-center justify-center rounded-full">
                <Menu className="size-6" aria-hidden />
              </span>
              Mais
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={more} onClose={() => setMore(false)} variant="drawer-left" title="Menu" dark>
        <div className="space-y-6">
          <NavList onNavigate={() => setMore(false)} />
          <div className="space-y-1 border-t border-white/15 pt-4">
            {[
              { label: 'Acessibilidade', icon: Accessibility, act: () => openPanel('a11y') },
              { label: 'Libras', icon: Hand, act: () => openPanel('libras') },
              { label: 'Meu perfil', icon: UserRound, to: '/perfil' },
              { label: 'Ajuda e acessibilidade', icon: CircleHelp, to: '/ajuda' },
            ].map((i) =>
              i.to ? (
                <Link key={i.label} to={i.to} onClick={() => setMore(false)} className="flex min-h-[var(--tap)] items-center gap-3 rounded-[var(--r-md)] px-3 font-semibold text-white/90 hover:bg-white/10">
                  <i.icon className="size-6" aria-hidden /> {i.label}
                </Link>
              ) : (
                <button
                  key={i.label}
                  type="button"
                  onClick={() => {
                    setMore(false)
                    i.act?.()
                  }}
                  className="flex min-h-[var(--tap)] w-full items-center gap-3 rounded-[var(--r-md)] px-3 text-left font-semibold text-white/90 hover:bg-white/10"
                >
                  <i.icon className="size-6" aria-hidden /> {i.label}
                </button>
              ),
            )}
          </div>
          <div className="space-y-3 border-t border-white/15 pt-4">
            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-white/70">Perfil de demonstração</p>
              <ProfileSwitch />
            </div>
            <Button variant="secondary" block leftIcon={<LogOut className="size-5" />} onClick={() => logout('manual')}>
              Sair
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}

function HeaderBtn({ label, onClick, children, count, dot }: { label: string; onClick: () => void; children: React.ReactNode; count?: number; dot?: boolean }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="relative flex size-11 items-center justify-center rounded-full text-ink transition hover:bg-primary-soft hover:text-primary">
      {children}
      {!!count && (
        <span aria-hidden className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-orange-ink px-1 text-xs font-extrabold text-white" data-badge>
          {count}
        </span>
      )}
      {dot && !count && <span aria-hidden className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-teal ring-2 ring-surface" />}
    </button>
  )
}
