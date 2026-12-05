import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import enCommon from './locales/en/common.json';
import enNav from './locales/en/nav.json';
import enSettings from './locales/en/settings.json';
import enHome from './locales/en/home.json';
import enDashboard from './locales/en/dashboard.json';
import enQuickCost from './locales/en/quickCost.json';
import enQuoteBuilder from './locales/en/quoteBuilder.json';
import enQuoteView from './locales/en/quoteView.json';
import enQuoteDocument from './locales/en/quoteDocument.json';
import enMergeQuotes from './locales/en/mergeQuotes.json';
import enSales from './locales/en/sales.json';
import enAnalytics from './locales/en/analytics.json';
import enFilaments from './locales/en/filaments.json';
import enPrinters from './locales/en/printers.json';
import enHardware from './locales/en/hardware.json';
import enClients from './locales/en/clients.json';

import esCommon from './locales/es/common.json';
import esNav from './locales/es/nav.json';
import esSettings from './locales/es/settings.json';
import esHome from './locales/es/home.json';
import esDashboard from './locales/es/dashboard.json';
import esQuickCost from './locales/es/quickCost.json';
import esQuoteBuilder from './locales/es/quoteBuilder.json';
import esQuoteView from './locales/es/quoteView.json';
import esQuoteDocument from './locales/es/quoteDocument.json';
import esMergeQuotes from './locales/es/mergeQuotes.json';
import esSales from './locales/es/sales.json';
import esAnalytics from './locales/es/analytics.json';
import esFilaments from './locales/es/filaments.json';
import esPrinters from './locales/es/printers.json';
import esHardware from './locales/es/hardware.json';
import esClients from './locales/es/clients.json';

export const SUPPORTED_LANGUAGES = ['en', 'es'];
export const LANGUAGE_STORAGE_KEY = 'qmaticfdm-ui-language';

const resources = {
  en: {
    common: enCommon,
    nav: enNav,
    settings: enSettings,
    home: enHome,
    dashboard: enDashboard,
    quickCost: enQuickCost,
    quoteBuilder: enQuoteBuilder,
    quoteView: enQuoteView,
    quoteDocument: enQuoteDocument,
    mergeQuotes: enMergeQuotes,
    sales: enSales,
    analytics: enAnalytics,
    filaments: enFilaments,
    printers: enPrinters,
    hardware: enHardware,
    clients: enClients,
  },
  es: {
    common: esCommon,
    nav: esNav,
    settings: esSettings,
    home: esHome,
    dashboard: esDashboard,
    quickCost: esQuickCost,
    quoteBuilder: esQuoteBuilder,
    quoteView: esQuoteView,
    quoteDocument: esQuoteDocument,
    mergeQuotes: esMergeQuotes,
    sales: esSales,
    analytics: esAnalytics,
    filaments: esFilaments,
    printers: esPrinters,
    hardware: esHardware,
    clients: esClients,
  },
};

function storedLanguage() {
  try {
    const value = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return SUPPORTED_LANGUAGES.includes(value) ? value : 'en';
  } catch (error) {
    return 'en';
  }
}

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: storedLanguage(),
    fallbackLng: 'en',
    supportedLngs: SUPPORTED_LANGUAGES,
    defaultNS: 'common',
    ns: [
      'common', 'nav', 'settings', 'home', 'dashboard', 'quickCost',
      'quoteBuilder', 'quoteView', 'quoteDocument', 'mergeQuotes', 'sales',
      'analytics', 'filaments', 'printers', 'hardware', 'clients',
    ],
    interpolation: { escapeValue: false },
    returnNull: false,
  });

i18n.on('languageChanged', (language) => {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch (error) {
    // Storage may be unavailable in private contexts.
  }

  document.documentElement.lang = language === 'es' ? 'es-MX' : 'en';
});

document.documentElement.lang = i18n.language === 'es' ? 'es-MX' : 'en';

export default i18n;
