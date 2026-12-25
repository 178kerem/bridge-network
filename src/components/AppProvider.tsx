"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { Language, UserAccount, UserNotification } from "@/types";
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
  // Auth & per-user session state (v2.0)
  currentUser: UserAccount | null;
  authReady: boolean;
  notifications: UserNotification[];
  unreadCount: number;
  login: (
    identifier: string,
    password: string
  ) => { ok: true; user: UserAccount } | { ok: false; error: string };
  quickDemoLogin: (accountId: string) => UserAccount | null;
  logout: () => void;
  refreshUser: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Language>("tr");
  const [wireframeMode, setWireframeMode] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>("local");
  const [cloudError, setCloudError] = useState("");
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);

  const refreshUser = useCallback(() => {
    const user = dbStore.getCurrentUser();
    setCurrentUser(user);
    setNotifications(dbStore.listNotificationsForUser(user));
  }, []);

  useEffect(() => {
    const savedLang = window.localStorage.getItem("kopru_lang");
    if (savedLang === "tr" || savedLang === "en") {
      setLang(savedLang);
    }
    const savedWf = window.localStorage.getItem("kopru_wireframe");
    if (savedWf === "true") {
      setWireframeMode(true);
    }

    const syncAll = () => {
      const info = getCloudSyncInfo();
      setCloudStatus(info.status);
      setCloudError(info.error);
      refreshUser();
    };

    syncAll();
    setAuthReady(true);

    const unsub = subscribeDatabase(syncAll);
    void dbStore.initCloudSync().then(syncAll);
    return unsub;
  }, [refreshUser]);

  useEffect(() => {
    window.localStorage.setItem("kopru_lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    window.localStorage.setItem("kopru_wireframe", String(wireframeMode));
    document.documentElement.dataset.wireframe = wireframeMode
      ? "true"
      : "false";
  }, [wireframeMode]);

  const reconnectCloud = async () => {
    await dbStore.initCloudSync(true);
    const info = getCloudSyncInfo();
    setCloudStatus(info.status);
    setCloudError(info.error);
    refreshUser();
  };

  const login = (identifier: string, password: string) => {
    const res = dbStore.login(identifier, password);
    if (res.ok) {
      refreshUser();
    }
    return res;
  };

  const quickDemoLogin = (accountId: string) => {
    const user = dbStore.quickDemoLogin(accountId);
    refreshUser();
    return user;
  };

  const logout = () => {
    dbStore.logout();
    refreshUser();
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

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
        currentUser,
        authReady,
        notifications,
        unreadCount,
        login,
        quickDemoLogin,
        logout,
        refreshUser,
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
