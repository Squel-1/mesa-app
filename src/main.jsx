import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { hydrateStorage } from './storage.js'

// Telefondaki kalıcı veriler yüklendikten sonra uygulamayı çiz
hydrateStorage().finally(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
