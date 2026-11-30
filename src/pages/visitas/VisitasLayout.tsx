import { Outlet } from 'react-router'
import { VisitTabs } from './shared'

export default function VisitasLayout() {
  return (
    <div className="min-w-0">
      <VisitTabs />
      <Outlet />
    </div>
  )
}
