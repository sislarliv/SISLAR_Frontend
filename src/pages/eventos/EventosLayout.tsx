import { Outlet } from 'react-router'
import { EventTabs } from './shared'

export default function EventosLayout() {
  return (
    <div className="min-w-0">
      <EventTabs />
      <Outlet />
    </div>
  )
}
