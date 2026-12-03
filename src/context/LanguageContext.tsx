import React, { createContext, useContext, useState, useEffect } from 'react';
import { Language, Translation, translations } from '../translations';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: Translation;
  showModal: boolean;
  closeModal: () => void;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const LANGUAGE_STORAGE_KEY = 'ks_contractor_lang';

const readStoredLanguage = (): Language | null => {
  try {
    const savedLang = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);

    if (savedLang === 'pl' || savedLang === 'en') return savedLang;
    // Dutch used to be supported. Keep the old migration, but do not let a
    // blocked storage API prevent the language dialog from working.
    if (savedLang === 'nl') return 'en';
  } catch {
    // Safari privacy settings and embedded mobile browsers may deny storage.
  }

  return null;
};

const storeLanguage = (language: Language) => {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // The chosen language still works for the current page view.
  }
};

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>('pl');
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    const savedLang = readStoredLanguage();

    if (savedLang) {
      setLanguageState(savedLang);
      setShowModal(false);
      storeLanguage(savedLang);
      return;
    }

    setLanguageState('pl');
    setShowModal(true);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    setShowModal(false);
    storeLanguage(lang);
  };

  const closeModal = () => setShowModal(false);

  const t = translations[language];

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, showModal, closeModal }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
