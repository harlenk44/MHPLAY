import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import TaquillaApp from './TaquillaApp.tsx';
import './index.css';

registerSW({immediate: true});

createRoot(document.getElementById('root')!).render(<TaquillaApp />);
