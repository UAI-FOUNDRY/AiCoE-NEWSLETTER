import '@fontsource-variable/hanken-grotesk'
import 'lenis/dist/lenis.css'
import '@fontsource-variable/inter'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { StoreProvider } from '../frontend-new/src/store'
import App from './App'
import '../frontend-new/src/index.css'

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <StoreProvider>
      <App />
    </StoreProvider>
  </BrowserRouter>,
)
