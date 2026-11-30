import { Outlet } from 'react-router'
import { EmergencyTabs } from './shared'

export default function EmergLayout() {
  return (
    <div className="min-w-0">
      <EmergencyTabs />
      <Outlet />
    </div>
  )
}
