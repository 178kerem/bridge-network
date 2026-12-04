"use client";

import React, { useEffect, useState } from "react";
import { Kanban, Layers, Wallet } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { MatchingBoard } from "@/components/MatchingBoard";
import { RewardWallet } from "@/components/RewardWallet";
import { t } from "@/lib/i18n";
import { dbStore, subscribeDatabase } from "@/lib/store";
import type { QuestionItem, WalletTransaction } from "@/types";

export default function TutorHubPage() {
  const { lang } = useAppContext();
  const [tab, setTab] = useState<"both" | "wallet" | "board">("both");
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);

  const loadData = () => {
    setQuestions(dbStore.listQuestions());
    setTransactions(dbStore.listWalletTransactions());
  };

  useEffect(() => {
    loadData();
    return subscribeDatabase(loadData);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t(
              lang,
              "Mentor Çalışma Alanı: Anonim Eşleştirme Panosu & Sürdürülebilirlik Modeli",
              "Tutor Workspace: Anonymized Matching Board & Sustainability Model"
            )}
          </h1>
          <p className="text-xs text-slate-600">
            {t(
              lang,
              "Soru takip panosu (Faz 1 aktif pilot) ve Vakıf/Sponsor Teşvik Cüzdanı (Faz 2 sürdürülebilirlik prototipi) tek çalışma alanında.",
              "Question tracking board (Phase 1 active pilot) and Foundation/Sponsor Reward Wallet (Phase 2 sustainability prototype)."
            )}
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          {[
            { id: "both" as const, icon: Layers, label: t(lang, "Tümü", "Combined") },
            { id: "board" as const, icon: Kanban, label: t(lang, "Soru Panosu", "Board Only") },
            { id: "wallet" as const, icon: Wallet, label: t(lang, "Gönüllülük & Cüzdan", "Wallet Model") },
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
        {(tab === "both" || tab === "wallet") && (
          <RewardWallet transactions={transactions} />
        )}
      </div>
    </div>
  );
}
