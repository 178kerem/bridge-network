"use client";

import React, { useState } from "react";
import {
  Ban,
  Check,
  Copy,
  KeyRound,
  Link2,
  Plus,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { t } from "@/lib/i18n";
import { dbStore } from "@/lib/store";
import type { MentorInviteRecord } from "@/types";

interface MentorInviteManagerProps {
  invites: MentorInviteRecord[];
  onUpdated: () => void;
}

export function MentorInviteManager({
  invites,
  onUpdated,
}: MentorInviteManagerProps) {
  const { lang, currentUser } = useAppContext();
  const [note, setNote] = useState("");
  const [copiedKey, setCopiedKey] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  if (!currentUser || currentUser.role !== "tutor") {
    return null;
  }

  const activeInvites = invites.filter((i) => i.status === "active");
  const historyInvites = invites.filter((i) => i.status !== "active");

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    const res = dbStore.createMentorInvite(currentUser, note);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setNote("");
    onUpdated();
  };

  const handleRevoke = (code: string) => {
    dbStore.revokeMentorInvite(code, currentUser);
    onUpdated();
  };

  const buildInviteLink = (code: string): string => {
    if (typeof window === "undefined") return `/login/?tab=mentor&invite=${code}`;
    // Preserve GitHub Pages basePath (e.g. /bridge-network) when building invite URL
    const path = window.location.pathname;
    const basePrefix = path.replace(/\/tutor\/?$/, "");
    return `${window.location.origin}${basePrefix}/login/?tab=mentor&invite=${encodeURIComponent(
      code
    )}`;
  };

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="wf-card rounded-xl border border-indigo-200 bg-white p-5 shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-800">
            <ShieldCheck className="h-3 w-3" />
            {t(lang, "Sadece Mentorlar Görebilir • Tek Kullanımlık", "Mentor-Only • Single-Use")}
          </span>
          <h2 className="mt-1.5 flex items-center gap-2 text-base font-bold text-slate-900">
            <KeyRound className="h-4 w-4 text-indigo-700" />
            {t(
              lang,
              "Yeni Mentor Davet Kodu Yönetimi",
              "Single-Use Mentor Invite Manager"
            )}
          </h2>
          <p className="text-xs text-slate-500">
            {t(
              lang,
              "Giriş ekranında hiçbir mentor davet kodu açık gösterilmez. Buradan ürettiğiniz her kod yalnızca 1 yeni mentor kaydında kullanılabilir ve kullanıldığı anda otomatik kapanır.",
              "No mentor invite codes are ever shown on the public login page. Each generated code is valid for a single mentor registration and is consumed automatically upon use."
            )}
          </p>
        </div>
        <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900">
          {activeInvites.length} {t(lang, "aktif davet", "active invites")}
        </span>
      </div>

      {/* Generate New Single-Use Code Form */}
      <form
        onSubmit={handleGenerate}
        className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
      >
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t(
            lang,
            "Opsiyonel not (örn. Matematik Kulübü — Yeni Gönüllü)",
            "Optional note (e.g. Math Club Volunteer)"
          )}
          className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-800"
        >
          <Plus className="h-3.5 w-3.5" />
          {t(lang, "Yeni Tek Kullanımlık Kod Üret", "Generate Single-Use Code")}
        </button>
      </form>

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Active Single-Use Codes */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
          {t(lang, "Aktif Davet Kodları (Paylaşıma Hazır)", "Active Invite Codes (Ready to Share)")}
        </h3>

        {activeInvites.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
            {t(
              lang,
              "Şu an aktif davet kodu yok. Yukarıdan yeni bir tek kullanımlık kod üretebilirsiniz.",
              "No active invite codes right now. Generate a new single-use code above."
            )}
          </div>
        ) : (
          <div className="grid gap-2.5 md:grid-cols-2">
            {activeInvites.map((inv) => (
              <div
                key={inv.code}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-sm font-black tracking-wide text-indigo-950">
                      {inv.code}
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-700">
                      {inv.note}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      {t(lang, "Üreten:", "Created by:")} {inv.created_by} •{" "}
                      {inv.created_at.slice(0, 10)}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    {t(lang, "AKTİF", "ACTIVE")}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => copyText(inv.code, `code-${inv.code}`)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-800 hover:bg-slate-50"
                  >
                    {copiedKey === `code-${inv.code}` ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedKey === `code-${inv.code}`
                      ? t(lang, "Kopyalandı", "Copied")
                      : t(lang, "Kodu Kopyala", "Copy Code")}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      copyText(buildInviteLink(inv.code), `link-${inv.code}`)
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                  >
                    {copiedKey === `link-${inv.code}` ? (
                      <Check className="h-3.5 w-3.5 text-emerald-300" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" />
                    )}
                    {copiedKey === `link-${inv.code}`
                      ? t(lang, "Link Kopyalandı!", "Link Copied!")
                      : t(lang, "Kayıt Linki Kopyala", "Copy Invite Link")}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRevoke(inv.code)}
                    className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                    title={t(lang, "Bu davet kodunu iptal et", "Revoke this invite code")}
                  >
                    <Ban className="h-3 w-3" />
                    {t(lang, "İptal", "Revoke")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit History (Used / Revoked Codes) */}
      {historyInvites.length > 0 && (
        <div className="space-y-2 border-t border-slate-100 pt-4">
          <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
            <UserPlus className="h-3.5 w-3.5" />
            {t(lang, "Kullanılmış / İptal Edilmiş Kod Geçmişi", "Used / Revoked Code Audit Log")}
          </h3>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-600">
                  <th className="px-3 py-2">{t(lang, "Kod", "Code")}</th>
                  <th className="px-3 py-2">{t(lang, "Üreten", "Created By")}</th>
                  <th className="px-3 py-2">{t(lang, "Kullanan Mentor", "Used By")}</th>
                  <th className="px-3 py-2">{t(lang, "Durum", "Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[11px]">
                {historyInvites.map((inv) => (
                  <tr key={inv.code}>
                    <td className="px-3 py-2 font-mono font-bold text-slate-500 line-through">
                      {inv.code}
                    </td>
                    <td className="px-3 py-2 text-slate-700">{inv.created_by}</td>
                    <td className="px-3 py-2 font-semibold text-slate-900">
                      {inv.used_by ?? "—"}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          inv.status === "used"
                            ? "bg-teal-100 text-teal-900"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {inv.status === "used"
                          ? t(lang, "KULLANILDI", "USED")
                          : t(lang, "İPTAL EDİLDİ", "REVOKED")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
