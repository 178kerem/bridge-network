"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { Language } from "@/types";
import {
  dbStore,
  getCloudSyncInfo,
  subscribeDatabase,
  type CloudSyncStatus,
} from "@/lib/store";

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  wireframeMode: boolean;
  setWireframeMode: (enabled: boolean) => void;
  toggleWireframeMode: () => void;
  cloudStatus: CloudSyncStatus;
  cloudError: string;
  reconnectCloud: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Language>("tr");
  const [wireframeMode, setWireframeMode] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>("local");
  const [cloudError, setCloudError] = useState("");

  useEffect(() => {
    const savedLang = window.localStorage.getItem("kopru_lang");
    if (savedLang === "tr" || savedLang === "en") {
      setLang(savedLang);
    }
    const savedWf = window.localStorage.getItem("kopru_wireframe");
    if (savedWf === "true") {
      setWireframeMode(true);
    }

    const syncInfo = () => {
      const info = getCloudSyncInfo();
      setCloudStatus(info.status);
      setCloudError(info.error);
    };

    const unsub = subscribeDatabase(syncInfo);
    void dbStore.initCloudSync().then(syncInfo);
    return unsub;
  }, []);

  useEffect(() => {
    window.localStorage.setItem("kopru_lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    window.localStorage.setItem("kopru_wireframe", String(wireframeMode));
    document.documentElement.dataset.wireframe = wireframeMode ? "true" : "false";
  }, [wireframeMode]);

  const reconnectCloud = async () => {
    await dbStore.initCloudSync(true);
    const info = getCloudSyncInfo();
    setCloudStatus(info.status);
    setCloudError(info.error);
  };

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        toggleLang: () => setLang((prev) => (prev === "tr" ? "en" : "tr")),
        wireframeMode,
        setWireframeMode,
        toggleWireframeMode: () => setWireframeMode((prev) => !prev),
        cloudStatus,
        cloudError,
        reconnectCloud,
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
