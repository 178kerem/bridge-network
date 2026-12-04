"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { Language } from "@/types";

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  wireframeMode: boolean;
  setWireframeMode: (enabled: boolean) => void;
  toggleWireframeMode: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Language>("tr");
  const [wireframeMode, setWireframeMode] = useState(false);

  useEffect(() => {
    const savedLang = window.localStorage.getItem("kopru_lang");
    if (savedLang === "tr" || savedLang === "en") {
      setLang(savedLang);
    }
    const savedWf = window.localStorage.getItem("kopru_wireframe");
    if (savedWf === "true") {
      setWireframeMode(true);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem("kopru_lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    window.localStorage.setItem("kopru_wireframe", String(wireframeMode));
    document.documentElement.dataset.wireframe = wireframeMode ? "true" : "false";
  }, [wireframeMode]);

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        toggleLang: () => setLang((prev) => (prev === "tr" ? "en" : "tr")),
        wireframeMode,
        setWireframeMode,
        toggleWireframeMode: () => setWireframeMode((prev) => !prev),
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used inside AppProvider");
  }
  return ctx;
}
