import React from 'react'
import ReactDOM from 'react-dom/client'
import { bootstrap } from './services/bootstrap'
import { errorMessage } from './lib/api'
import './index.css'

const rootEl = document.getElementById('root')!
const root = ReactDOM.createRoot(rootEl)

function Splash({ error }: { error?: string }) {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', fontFamily: 'system-ui, sans-serif', padding: 24, textAlign: 'center' }}>
      <div style={{ maxWidth: 420 }}>
        <p style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>SISLAR</p>
        {error ? (
          <>
            <p style={{ marginBottom: 16 }}>{error}</p>
            <button type="button" onClick={() => start()} style={{ padding: '10px 18px', borderRadius: 8, border: '1px solid #ccc', cursor: 'pointer' }}>
              Tentar novamente
            </button>
          </>
        ) : (
          <p>Conectando ao servidor… A primeira conexão do dia pode levar até um minuto.</p>
        )}
      </div>
    </div>
  )
}

/**
 * Carrega sessão + diretórios reais (profissionais e moradores) ANTES de importar o app,
 * para que os módulos que leem esses diretórios já encontrem os dados da API.
 */
async function start() {
  root.render(<Splash />)
  try {
    await bootstrap()
    const { default: App } = await import('./app/App')
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    )
  } catch (e) {
    root.render(<Splash error={errorMessage(e)} />)
  }
}

void start()
