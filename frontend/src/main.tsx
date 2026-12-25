import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ApolloProvider } from '@apollo/client/react'
import '@fontsource/shrikhand/latin-400.css'
import '@fontsource-variable/figtree/wght.css'
import './index.css'
import App from './App.tsx'
import Intro from './components/Intro'
import SiteMotion from './components/motion/SiteMotion'
import { AuthProvider } from './context/AuthContext'
import { CartProvider } from './context/CartContext'
import { ThemeProvider } from './context/ThemeContext'
import { ToastProvider } from './context/ToastContext'
import { client } from './lib/apolloClient'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SiteMotion>
      <ApolloProvider client={client}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <CartProvider>
                <BrowserRouter>
                  <Intro />
                  <App />
                </BrowserRouter>
              </CartProvider>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </ApolloProvider>
    </SiteMotion>
  </StrictMode>,
)
