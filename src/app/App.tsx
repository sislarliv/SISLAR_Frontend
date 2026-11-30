import { RouterProvider } from 'react-router'
import { DemoProvider } from '@/state/demo'
import { A11yProvider } from '@/state/a11y'
import { SessionProvider } from '@/state/session'
import { StoreProvider } from '@/state/store'
import { ToastProvider } from '@/components/ui/feedback'
import { router } from './routes'

export default function App() {
  return (
    <DemoProvider>
      <A11yProvider>
        <SessionProvider>
          <StoreProvider>
            <ToastProvider>
              <RouterProvider router={router} />
            </ToastProvider>
          </StoreProvider>
        </SessionProvider>
      </A11yProvider>
    </DemoProvider>
  )
}
