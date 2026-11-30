import { createRoot } from 'react-dom/client';
import '@fontsource-variable/golos-text/wght.css';
import './styles.css';
import { I18nProvider } from './i18n';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<I18nProvider><App /></I18nProvider>);
