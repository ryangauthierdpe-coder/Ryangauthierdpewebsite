import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '../App';
import { createSiteRouter } from '../routes';
import '../../styles/globals.css';

void createSiteRouter().then(({ router }) => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode><App router={router} /></React.StrictMode>,
  );
});
