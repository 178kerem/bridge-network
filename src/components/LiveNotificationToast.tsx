"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BellRing, CalendarClock, Radio, Video, X } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { t } from "@/lib/i18n";
import { dbStore } from "@/lib/store";
import type { UserNotification } from "@/types";

/**
 * Global real-time pop-up toast for incoming live room invites, scheduled lessons,
 * and new student questions. Syncs via Supabase Realtime across all open tabs/devices.
 */
export function LiveNotificationToast() {
  const { lang, currentUser, notifications, refreshUser } = useAppContext();
  const router = useRouter();
  const pathname = usePathname();

  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  const [freshPopup, setFreshPopup] = useState<UserNotification | null>(null);

  // Detect brand-new unread notifications arriving in real time
  useEffect(() => {
    if (!currentUser) {
      seenIdsRef.current.clear();
      initializedRef.current = false;
      setFreshPopup(null);
      return;
    }

    const unread = notifications.filter((n) => !n.read);

    if (!initializedRef.current) {
      initializedRef.current = true;
      notifications.forEach((n) => seenIdsRef.current.add(n.id));

      // On first load, surface an active keyed live-room invite immediately for students
      const pendingRoomInvite = unread.find(
        (n) =>
          n.href.includes("/room?") &&
          n.href.includes("key=") &&
          !pathname.startsWith("/room")
      );
      if (pendingRoomInvite) {
        setFreshPopup(pendingRoomInvite);
      }
      return;
    }

    const newlyArrived = unread.find((n) => !seenIdsRef.current.has(n.id));
    notifications.forEach((n) => seenIdsRef.current.add(n.id));

    if (newlyArrived) {
      setFreshPopup(newlyArrived);
    }
  }, [notifications, currentUser, pathname]);

  if (!currentUser || !freshPopup || dismissedIds.includes(freshPopup.id)) {
    return null;
  }

  const isRoomInvite =
    freshPopup.href.includes("/room?") && freshPopup.href.includes("key=");
  const isSchedule = freshPopup.title_tr.includes("Planlandı");

  const handleOpen = () => {
    const targetHref = freshPopup.href;
    dbStore.markNotificationRead(freshPopup.id);
    refreshUser();
    setDismissedIds((prev) => [...prev, freshPopup.id]);
    setFreshPopup(null);
    router.push(targetHref);
  };

  const handleDismiss = () => {
    setDismissedIds((prev) => [...prev, freshPopup.id]);
    setFreshPopup(null);
  };

  return (
    <div className="no-print fixed bottom-5 right-5 z-50 w-[min(92vw,370px)] animate-in fade-in slide-in-from-bottom-4 duration-200">
      <div
        className={`rounded-2xl border p-4 shadow-2xl ${
          isRoomInvite
            ? "border-teal-500 bg-slate-900 text-white"
            : isSchedule
            ? "border-indigo-300 bg-white text-slate-900"
            : "border-slate-200 bg-white text-slate-900"
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              isRoomInvite
                ? "bg-teal-500 text-slate-950"
                : isSchedule
                ? "bg-indigo-100 text-indigo-700"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {isRoomInvite ? (
              <Radio className="h-5 w-5 animate-pulse" />
            ) : isSchedule ? (
              <CalendarClock className="h-5 w-5" />
            ) : (
              <BellRing className="h-5 w-5" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-extrabold leading-snug">
                {lang === "tr" ? freshPopup.title_tr : freshPopup.title_en}
              </p>
              <button
                type="button"
                onClick={handleDismiss}
                className={`rounded-lg p-0.5 ${
                  isRoomInvite
                    ? "text-slate-400 hover:bg-white/10 hover:text-white"
                    : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                }`}
                aria-label="Close notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p
              className={`mt-1 text-[11px] leading-relaxed ${
                isRoomInvite ? "text-slate-300" : "text-slate-600"
              }`}
            >
              {lang === "tr" ? freshPopup.body_tr : freshPopup.body_en}
            </p>

            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={handleOpen}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  isRoomInvite
                    ? "bg-teal-400 text-slate-950 hover:bg-teal-300"
                    : "bg-teal-700 text-white hover:bg-teal-800"
                }`}
              >
                {isRoomInvite && <Video className="h-3.5 w-3.5" />}
                {isRoomInvite
                  ? t(lang, "Hemen Odaya Katıl →", "Join Live Room →")
                  : t(lang, "Görüntüle →", "View →")}
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                  isRoomInvite
                    ? "text-slate-300 hover:bg-white/10"
                    : "text-slate-500 hover:bg-slate-100"
                }`}
              >
                {t(lang, "Sonra", "Later")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
