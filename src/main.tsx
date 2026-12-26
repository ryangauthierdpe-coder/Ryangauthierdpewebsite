import React from 'react'
import ReactDOM from 'react-dom/client'
import App from "./app/App"
import { createSiteRouter } from './app/routes'
import { RouteRecovery } from './app/components/route-recovery'
import { ModuleLoadError } from './app/deployment-recovery'
import './styles/index.css'

const root = document.getElementById('root')!
void createSiteRouter(root.dataset.prerenderedPath).then(({ router, hydrate }) => {
  const app = <React.StrictMode><App router={router} /></React.StrictMode>
  if (hydrate) ReactDOM.hydrateRoot(root, app)
  else ReactDOM.createRoot(root).render(app)
}).catch((error: unknown) => {
  ReactDOM.createRoot(root).render(<main><RouteRecovery moduleFailure={error instanceof ModuleLoadError} /></main>)
})
