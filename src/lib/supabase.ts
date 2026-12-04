"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const RUNTIME_CONFIG_KEY = "kopru_agi_supabase_cfg_v1";

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = "";

export function getSupabaseConfig(): {
  url: string;
  anonKey: string;
  source: "env" | "runtime" | "none";
} {
  const envUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const envKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();

  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey, source: "env" };
  }

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(RUNTIME_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SupabaseRuntimeConfig>;
        if (parsed.url?.trim() && parsed.anonKey?.trim()) {
          return {
            url: parsed.url.trim(),
            anonKey: parsed.anonKey.trim(),
            source: "runtime",
          };
        }
      }
    } catch {
      // Ignore malformed runtime config
    }
  }

  return { url: "", anonKey: "", source: "none" };
}

export function saveSupabaseRuntimeConfig(url: string, anonKey: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    RUNTIME_CONFIG_KEY,
    JSON.stringify({ url: url.trim(), anonKey: anonKey.trim() })
  );
  cachedClient = null;
  cachedSignature = "";
}

export function clearSupabaseRuntimeConfig(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(RUNTIME_CONFIG_KEY);
  cachedClient = null;
  cachedSignature = "";
}

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return null;

  const sig = `${cfg.url}|${cfg.anonKey}`;
  if (!cachedClient || cachedSignature !== sig) {
    cachedClient = createClient(cfg.url, cfg.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    cachedSignature = sig;
  }
  return cachedClient;
}
