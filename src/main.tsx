import React from 'react'
import ReactDOM from 'react-dom/client'
import App from "./app/App"
import { createSiteRouter } from './app/routes'
import './styles/index.css'

const root = document.getElementById('root')!
void createSiteRouter(root.dataset.prerenderedPath).then(({ router, hydrate }) => {
  const app = <React.StrictMode><App router={router} /></React.StrictMode>
  if (hydrate) ReactDOM.hydrateRoot(root, app)
  else ReactDOM.createRoot(root).render(app)
})
