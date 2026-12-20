import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { PoolErrorBoundary } from './components/pool/PoolErrorBoundary';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <PoolErrorBoundary>
    <App />
  </PoolErrorBoundary>
);
