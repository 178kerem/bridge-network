"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const RUNTIME_CONFIG_KEY = "kopru_agi_supabase_cfg_v1";

// Public client-side Supabase project URL & publishable key for Bridge Network
const DEFAULT_SUPABASE_CONFIG = {
  url: "https://fgjjbngsqqmzocqtdyrc.supabase.co",
  anonKey: "sb_publishable_-5Jg276FQxQX45uj9upWLQ_iEFAEVrG",
};

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = "";

function normalizeSupabaseUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/rest\/v1\/?$/i, "")
    .replace(/\/+$/, "");
}

export function getSupabaseConfig(): {
  url: string;
  anonKey: string;
  source: "env" | "runtime" | "default" | "none";
} {
  const envUrl = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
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
            url: normalizeSupabaseUrl(parsed.url),
            anonKey: parsed.anonKey.trim(),
            source: "runtime",
          };
        }
      }
    } catch {
      // Ignore malformed runtime config
    }
  }

  if (DEFAULT_SUPABASE_CONFIG.url && DEFAULT_SUPABASE_CONFIG.anonKey) {
    return {
      url: normalizeSupabaseUrl(DEFAULT_SUPABASE_CONFIG.url),
      anonKey: DEFAULT_SUPABASE_CONFIG.anonKey,
      source: "default",
    };
  }

  return { url: "", anonKey: "", source: "none" };
}

export function saveSupabaseRuntimeConfig(url: string, anonKey: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    RUNTIME_CONFIG_KEY,
    JSON.stringify({ url: normalizeSupabaseUrl(url), anonKey: anonKey.trim() })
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
