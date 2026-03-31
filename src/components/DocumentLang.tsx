import { useEffect } from "react";
import { useTranslation } from "react-i18next";

/** Keeps <html lang> in sync with the active locale (English / Bangla). */
export const DocumentLang = () => {
  const { i18n } = useTranslation();
  useEffect(() => {
    const lng = i18n.language?.startsWith("bn") ? "bn" : "en";
    document.documentElement.lang = lng;
  }, [i18n.language]);
  return null;
};
