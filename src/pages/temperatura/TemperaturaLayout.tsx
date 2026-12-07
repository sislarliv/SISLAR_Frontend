import { Outlet } from 'react-router'
import { Activity, Bell, Cpu, Refrigerator } from 'lucide-react'
import { PageHeader, Tabs } from '@/components/ui'
import { useCollection } from '@/state/store'

export default function TemperaturaLayout() {
  const [alerts] = useCollection('tempAlerts')
  const pending = alerts.filter((a) => a.status !== 'resolvido').length
  return (
    <>
      <PageHeader eyebrow="Monitoramento" title="Temperatura" description="Geladeiras, freezers e ambientes: leituras, faixas permitidas e alertas." />
      <Tabs
        label="Seções de temperatura"
        className="mb-5"
        items={[
          { id: 'painel', label: 'Painel', to: '/temperatura', end: true, icon: <Activity /> },
          { id: 'equipamentos', label: 'Equipamentos', to: 'equipamentos', icon: <Refrigerator /> },
          { id: 'alertas', label: 'Alertas', to: 'alertas', icon: <Bell />, count: pending },
          { id: 'sensores', label: 'Sensores', to: 'sensores', icon: <Cpu /> },
        ]}
      />
      <Outlet />
    </>
  )
}
