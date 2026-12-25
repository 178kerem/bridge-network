"use client";

import React, { useEffect, useState } from "react";
import { Kanban, KeyRound, Layers, Wallet } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { MatchingBoard } from "@/components/MatchingBoard";
import { MentorInviteManager } from "@/components/MentorInviteManager";
import { RewardWallet } from "@/components/RewardWallet";
import { RouteGuard } from "@/components/RouteGuard";
import { t } from "@/lib/i18n";
import { dbStore, subscribeDatabase } from "@/lib/store";
import type {
  MentorInviteRecord,
  QuestionItem,
  WalletTransaction,
} from "@/types";

function TutorHubContent() {
  const { lang, currentUser } = useAppContext();
  const [tab, setTab] = useState<"both" | "board" | "invites" | "wallet">("both");
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [invites, setInvites] = useState<MentorInviteRecord[]>([]);

  const loadData = () => {
    setQuestions(dbStore.listQuestions());
    setTransactions(dbStore.listWalletTransactions());
    setInvites(dbStore.listMentorInvites());
  };

  useEffect(() => {
    loadData();
    return subscribeDatabase(loadData);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800 border border-indigo-200">
            👨‍🏫 {currentUser?.display_name} • {currentUser?.department ?? "Mentor"}
          </span>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            {t(
              lang,
              "Mentor Çalışma Alanı: Anonim Eşleştirme Panosu & Sürdürülebilirlik Modeli",
              "Tutor Workspace: Anonymized Matching Board & Sustainability Model"
            )}
          </h1>
          <p className="text-xs text-slate-600">
            {t(
              lang,
              "Sadece üniversiteli mentor hesaplarına açıktır. Soruları üstlenin, canlı ders başlatın veya aynı gün Hint-First çözüm kartı yayınlayın.",
              "Restricted to verified university mentors. Claim questions, host live sessions, or publish same-day Hint-First cards."
            )}
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          {[
            { id: "both" as const, icon: Layers, label: t(lang, "Tümü", "Combined") },
            { id: "board" as const, icon: Kanban, label: t(lang, "Soru Panosu", "Board") },
            { id: "invites" as const, icon: KeyRound, label: t(lang, "Mentor Davet", "Invites") },
            {
              id: "wallet" as const,
              icon: Wallet,
              label: t(lang, "Gönüllülük & Cüzdan", "Wallet"),
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === item.id
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-6">
        {(tab === "both" || tab === "board") && (
          <MatchingBoard questions={questions} onUpdated={loadData} />
        )}
        {(tab === "both" || tab === "invites") && (
          <MentorInviteManager invites={invites} onUpdated={loadData} />
        )}
        {(tab === "both" || tab === "wallet") && (
          <RewardWallet transactions={transactions} />
        )}
      </div>
    </div>
  );
}

export default function TutorHubPage() {
  return (
    <RouteGuard
      allowedRoles={["tutor"]}
      pageTitleTr="Mentor Çalışma Alanı"
      pageTitleEn="Tutor Workspace"
    >
      <TutorHubContent />
    </RouteGuard>
  );
}
