"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  ExternalLink,
  FileQuestion,
  Hand,
  Lightbulb,
  Link2,
  Lock,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  PenTool,
  Play,
  Radio,
  RotateCcw,
  Send,
  ShieldCheck,
  Users,
  Video,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import {
  INITIAL_BOARD_SNAPSHOT,
  MathWhiteboard,
} from "@/components/MathWhiteboard";
import { MathText } from "@/components/MathText";
import { RouteGuard } from "@/components/RouteGuard";
import { STUCK_CATEGORY_LABELS, t, TOPIC_LABELS } from "@/lib/i18n";
import {
  detectBlockedContactInfo,
  generateRoomCode,
  LiveRoomTransport,
  MAX_STUDENTS_PER_GROUP,
  normalizeRoomCode,
  type BoardSnapshot,
  type LiveChatMessage,
  type LivePacket,
  type RoomParticipant,
} from "@/lib/liveSync";
import { dbStore, sanitizeStudentCode, subscribeDatabase } from "@/lib/store";
import type { LiveSessionRecord, QuestionItem } from "@/types";

function LiveRoomContent() {
  const { lang, cloudStatus, currentUser } = useAppContext();
  const searchParams = useSearchParams();
  const urlQuestionId = Number(searchParams.get("questionId") ?? "0");
  const urlRoom = searchParams.get("room") ?? "";

  // Strict RBAC: role ALWAYS comes from authenticated account — never URL params!
  const role: "tutor" | "student" =
    currentUser?.role === "tutor" ? "tutor" : "student";
  const isTutor = role === "tutor";
  const displayCode = currentUser?.display_name ?? (isTutor ? "Mentor" : "STD-01");

  // Collapsible Side Panels (Desktop) + Touch Tab Switcher (Mobile/Tablet)
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [mobileTab, setMobileTab] = useState<"board" | "question" | "chat">("board");

  // Questions, Active Lobby & Per-Question Whiteboard State
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [activeLobby, setActiveLobby] = useState<LiveSessionRecord[]>([]);
  const [remoteQuestion, setRemoteQuestion] = useState<QuestionItem | null>(null);
  const [selectedId, setSelectedId] = useState<number>(urlQuestionId || 1);
  const [boardSnapshot, setBoardSnapshot] = useState<BoardSnapshot>(
    INITIAL_BOARD_SNAPSHOT
  );
  const [chatMessages, setChatMessages] = useState<LiveChatMessage[]>([]);

  // Real-time Multi-User Live Classroom state
  const [roomCodeInput, setRoomCodeInput] = useState(
    urlRoom ? normalizeRoomCode(urlRoom) : ""
  );
  const [activeRoomCode, setActiveRoomCode] = useState("");
  const [liveStatus, setLiveStatus] = useState<
    "idle" | "connecting" | "connected" | "error"
  >("idle");
  const [syncMode, setSyncMode] = useState<"local" | "p2p" | "hybrid" | null>(
    null
  );
  const [liveStatusNote, setLiveStatusNote] = useState("");
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [allowStudentDraw, setAllowStudentDraw] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);

  // Student Hand-Raise Alert ("✋ El Kaldır / Takıldım")
  const [raisedHands, setRaisedHands] = useState<
    Array<{ id: string; studentCode: string; timestamp: string }>
  >([]);
  const [handRaisedCooldown, setHandRaisedCooldown] = useState(false);

  // Embedded Privacy-First Voice Room
  const [voiceOpen, setVoiceOpen] = useState(false);

  // Chat input
  const [chatInput, setChatInput] = useState("");
  const [sendAsHint, setSendAsHint] = useState(false);
  const [safetyBlockWarning, setSafetyBlockWarning] = useState("");

  // 45-min timer & Hint-First checklist
  const [secondsLeft, setSecondsLeft] = useState(45 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [hintSteps, setHintSteps] = useState({
    askStuck: true,
    giveHint: false,
    solveTogether: false,
    confirmConcept: false,
  });
  const [completedBanner, setCompletedBanner] = useState("");

  // Refs for latest state inside real-time callbacks
  const transportRef = useRef<LiveRoomTransport | null>(null);
  const snapshotRef = useRef(boardSnapshot);
  const selectedIdRef = useRef(selectedId);
  const questionsRef = useRef(questions);
  const allowDrawRef = useRef(allowStudentDraw);
  const participantsRef = useRef(participants);
  const chatRef = useRef(chatMessages);
  const autoJoinedRef = useRef(false);

  useEffect(() => {
    snapshotRef.current = boardSnapshot;
  }, [boardSnapshot]);
  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);
  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);
  useEffect(() => {
    allowDrawRef.current = allowStudentDraw;
  }, [allowStudentDraw]);
  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);
  useEffect(() => {
    chatRef.current = chatMessages;
  }, [chatMessages]);

  useEffect(() => {
    if (urlQuestionId > 0) {
      setSelectedId(urlQuestionId);
    }
  }, [urlQuestionId]);

  useEffect(() => {
    const syncFromDb = () => {
      const list = dbStore.listQuestions();
      setQuestions(list);
      setActiveLobby(dbStore.listActiveLiveSessions());

      const targetId =
        urlQuestionId > 0
          ? urlQuestionId
          : list.some((q) => q.id === selectedIdRef.current)
          ? selectedIdRef.current
          : list[0]?.id ?? 1;

      if (targetId !== selectedIdRef.current && urlQuestionId > 0) {
        setSelectedId(targetId);
      }

      if (cloudStatus === "connected") {
        const qObj = list.find((q) => q.id === targetId) ?? null;
        const stored = dbStore.getQuestionBoard(targetId, qObj);
        setBoardSnapshot(stored.snapshot);
        setChatMessages(stored.chat);
      }
    };

    syncFromDb();
    return subscribeDatabase(syncFromDb);
  }, [urlQuestionId, cloudStatus]);

  useEffect(() => {
    const qList = dbStore.listQuestions();
    const qObj = qList.find((q) => q.id === selectedId) ?? remoteQuestion ?? null;
    const stored = dbStore.getQuestionBoard(selectedId, qObj);
    setBoardSnapshot(stored.snapshot);
    setChatMessages(stored.chat);
    setCompletedBanner("");
  }, [selectedId, remoteQuestion]);

  // Auto-join or auto-host if ?room= is passed in URL
  useEffect(() => {
    if (urlRoom && currentUser && !autoJoinedRef.current) {
      autoJoinedRef.current = true;
      const normalized = normalizeRoomCode(urlRoom);
      setRoomCodeInput(normalized);
      setTimeout(() => {
        if (currentUser.role === "tutor") {
          void hostLiveClass(normalized);
        } else {
          void joinLiveClass(normalized);
        }
      }, 140);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlRoom, currentUser]);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  useEffect(() => {
    return () => {
      transportRef.current?.destroy();
    };
  }, []);

  const activeQuestion =
    questions.find((q) => q.id === selectedId) ??
    remoteQuestion ??
    questions[0] ??
    null;

  // Filtered lobby for students (sessions targeting them OR open group rooms)
  const visibleLobby = useMemo(() => {
    if (!currentUser) return [];
    if (isTutor) return activeLobby;
    return activeLobby.filter(
      (s) =>
        !s.target_student_code ||
        s.target_student_code === currentUser.identifier
    );
  }, [activeLobby, currentUser, isTutor]);

  const attachTransport = async (
    transportRole: "tutor" | "student",
    code: string,
    myDisplay: string
  ) => {
    transportRef.current?.destroy();
    setRoomCodeInput(code);
    setActiveRoomCode(code);
    setLiveStatusNote("");

    const initialRoster: RoomParticipant[] = [
      { peerId: "local", displayCode: myDisplay, role: transportRole },
    ];
    setParticipants(initialRoster);

    const transport = new LiveRoomTransport(transportRole, code, {
      onStatusChange: (status, detail, mode) => {
        setLiveStatus(status);
        if (mode) setSyncMode(mode);
        if (detail) setLiveStatusNote(detail);
      },
      onPeerDisconnected: (peerId) => {
        if (transportRole !== "tutor") return;
        const nextRoster = participantsRef.current.filter(
          (p) => p.peerId !== peerId
        );
        setParticipants(nextRoster);
        transport.sendToPeers({
          type: "roster_update",
          participants: nextRoster,
          allowStudentDraw: allowDrawRef.current,
        });
      },
      onPacket: (packet: LivePacket, fromPeerId?: string) => {
        if (packet.type === "join_announce" && transportRole === "tutor") {
          const exists = participantsRef.current.some(
            (p) => p.peerId === packet.peerId
          );
          const studentCount = participantsRef.current.filter(
            (p) => p.role === "student"
          ).length;

          if (!exists && studentCount >= MAX_STUDENTS_PER_GROUP) {
            if (fromPeerId) {
              transport.sendToPeer(fromPeerId, { type: "room_full" });
            }
            return;
          }

          const nextRoster = exists
            ? participantsRef.current
            : [
                ...participantsRef.current,
                {
                  peerId: packet.peerId,
                  displayCode: sanitizeStudentCode(packet.displayCode),
                  role: "student" as const,
                },
              ];
          setParticipants(nextRoster);

          const currentQ =
            questionsRef.current.find((q) => q.id === selectedIdRef.current) ??
            null;

          const fullState: LivePacket = {
            type: "full_state",
            snapshot: snapshotRef.current,
            questionId: selectedIdRef.current,
            question: currentQ,
            allowStudentDraw: allowDrawRef.current,
            participants: nextRoster,
            chat: chatRef.current,
          };
          if (fromPeerId) {
            transport.sendToPeer(fromPeerId, fullState);
          } else {
            transport.sendToPeers(fullState);
          }
          transport.sendToPeers({
            type: "roster_update",
            participants: nextRoster,
            allowStudentDraw: allowDrawRef.current,
          });
          return;
        }

        if (packet.type === "full_state") {
          setSelectedId(packet.questionId);
          if (packet.question) setRemoteQuestion(packet.question);
          setBoardSnapshot(packet.snapshot);
          setAllowStudentDraw(packet.allowStudentDraw);
          setParticipants(packet.participants);
          setChatMessages(packet.chat);
          return;
        }

        if (packet.type === "roster_update") {
          setParticipants(packet.participants);
          setAllowStudentDraw(packet.allowStudentDraw);
          return;
        }

        if (packet.type === "board_patch") {
          setBoardSnapshot(packet.snapshot);
          dbStore.saveQuestionBoard(
            selectedIdRef.current,
            packet.snapshot,
            chatRef.current
          );
          return;
        }

        if (packet.type === "question_change") {
          setSelectedId(packet.questionId);
          if (packet.question) setRemoteQuestion(packet.question);
          return;
        }

        if (packet.type === "permission_change") {
          setAllowStudentDraw(packet.allowStudentDraw);
          return;
        }

        if (packet.type === "hand_raise") {
          setRaisedHands((prev) => {
            if (prev.some((h) => h.id === packet.id)) return prev;
            return [
              ...prev,
              {
                id: packet.id,
                studentCode: packet.studentCode,
                timestamp: packet.timestamp,
              },
            ];
          });
          return;
        }

        if (packet.type === "chat_message") {
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === packet.message.id)) return prev;
            const nextChat = [...prev, packet.message];
            dbStore.saveQuestionBoard(
              selectedIdRef.current,
              snapshotRef.current,
              nextChat
            );
            return nextChat;
          });
          return;
        }

        if (packet.type === "room_full") {
          setLiveStatus("error");
          setLiveStatusNote(
            t(
              lang,
              "Çocuk Güvenliği küçük grup limiti (1 Mentor : maks. 3 Öğrenci) dolu.",
              "Child Safety small-group limit (1 Tutor : max 3 Students) reached."
            )
          );
          transport.destroy();
        }
      },
    });

    transportRef.current = transport;
    await transport.connect(myDisplay);
  };

  // STRICT MENTOR-ONLY: Start & Register a Live Class
  const hostLiveClass = async (rawCode?: string) => {
    if (!currentUser || currentUser.role !== "tutor") {
      setLiveStatus("error");
      setLiveStatusNote(
        t(
          lang,
          "Yetkisiz işlem: Yalnızca üniversiteli mentorlar canlı ders başlatabilir.",
          "Unauthorized: Only verified university mentors can start live lessons."
        )
      );
      return;
    }

    const code = normalizeRoomCode(rawCode || roomCodeInput || generateRoomCode());
    const q = activeQuestion;

    dbStore.startHostedLiveSession({
      room_code: code,
      question_id: q?.id ?? selectedId,
      question_title: q?.title ?? `Soru #${selectedId}`,
      topic: q?.topic ?? "functions",
      tutor: currentUser,
      target_student_code: q?.student_code ?? null,
      delivery_mode: q?.delivery_mode ?? "live_45",
    });

    await attachTransport("tutor", code, `${currentUser.display_name} (Mentor)`);
  };

  // STUDENT JOIN: Join an existing Mentor-Hosted Live Class
  const joinLiveClass = async (rawCode: string, targetQuestionId?: number) => {
    if (!currentUser) return;
    const code = normalizeRoomCode(rawCode);
    if (!code) {
      setLiveStatus("error");
      setLiveStatusNote(
        t(
          lang,
          "Katılmak için aktif lobiden bir ders seçin veya mentorun paylaştığı oda kodunu girin.",
          "Select an active lesson from the lobby or enter the room code shared by your mentor."
        )
      );
      return;
    }

    if (targetQuestionId) {
      setSelectedId(targetQuestionId);
    }
    const myAnonCode = sanitizeStudentCode(currentUser.identifier);
    await attachTransport("student", code, myAnonCode);
  };

  const leaveLiveSession = () => {
    if (isTutor && currentUser && activeRoomCode) {
      dbStore.endHostedLiveSession(activeRoomCode, currentUser);
    }
    transportRef.current?.destroy();
    transportRef.current = null;
    setLiveStatus("idle");
    setSyncMode(null);
    setActiveRoomCode("");
    setParticipants([]);
    setRaisedHands([]);
    setVoiceOpen(false);
    setLiveStatusNote("");
  };

  const handleRaiseHand = () => {
    if (isTutor || liveStatus !== "connected" || handRaisedCooldown) return;
    const now = new Date();
    const packet: LivePacket = {
      type: "hand_raise",
      id: `hand-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      studentCode: displayCode,
      timestamp: `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`,
    };
    transportRef.current?.sendToPeers(packet);
    setHandRaisedCooldown(true);
    setTimeout(() => setHandRaisedCooldown(false), 6000);
  };

  const handleBoardChange = (next: BoardSnapshot) => {
    setBoardSnapshot(next);
    dbStore.saveQuestionBoard(selectedId, next, chatMessages);
    if (liveStatus === "connected") {
      transportRef.current?.sendToPeers({
        type: "board_patch",
        packetId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        snapshot: next,
      });
    }
  };

  const handleSelectQuestion = (nextId: number) => {
    if (!isTutor) return; // Strict RBAC: only mentors can switch room question
    setSelectedId(nextId);
    const nextQ = questions.find((q) => q.id === nextId) ?? null;
    const stored = dbStore.getQuestionBoard(nextId, nextQ);
    setBoardSnapshot(stored.snapshot);
    setChatMessages(stored.chat);

    if (liveStatus === "connected") {
      transportRef.current?.sendToPeers({
        type: "question_change",
        questionId: nextId,
        question: nextQ,
      });
      transportRef.current?.sendToPeers({
        type: "board_patch",
        packetId: `${Date.now()}-qswitch`,
        snapshot: stored.snapshot,
      });
    }
  };

  const handleToggleStudentDraw = () => {
    if (!isTutor) return;
    const next = !allowStudentDraw;
    setAllowStudentDraw(next);
    if (liveStatus === "connected") {
      transportRef.current?.sendToPeers({
        type: "permission_change",
        allowStudentDraw: next,
      });
    }
  };

  const handleCopyInviteLink = () => {
    if (!isTutor || !activeRoomCode || typeof window === "undefined") return;
    const base = `${window.location.origin}${window.location.pathname}`;
    const url = `${base}?room=${encodeURIComponent(activeRoomCode)}&questionId=${selectedId}`;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    setSafetyBlockWarning("");
    const text = chatInput.trim();
    if (!text) return;

    const blockedType = detectBlockedContactInfo(text);
    if (blockedType) {
      setSafetyBlockWarning(
        t(
          lang,
          "Çocuk Güvenliği Filtresi: Kişisel telefon numarası, e-posta veya sosyal medya hesabı paylaşımı engellendi.",
          "Child Safety Filter: Personal phone numbers, emails, and social media handles are automatically blocked."
        )
      );
      return;
    }

    const now = new Date();
    const msg: LiveChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderCode: displayCode,
      senderRole: role,
      text,
      isHint: isTutor && sendAsHint,
      timestamp: `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`,
    };

    const nextChat = [...chatMessages, msg];
    setChatMessages(nextChat);
    setChatInput("");
    dbStore.saveQuestionBoard(selectedId, boardSnapshot, nextChat);

    if (liveStatus === "connected") {
      transportRef.current?.sendToPeers({
        type: "chat_message",
        message: msg,
      });
    }
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const handleCompleteSession = () => {
    if (!isTutor || !currentUser || !activeQuestion) return;
    dbStore.updateQuestion(activeQuestion.id, {
      status: "solved",
      assigned_tutor: currentUser.display_name,
    });
    dbStore.addWalletTransaction({
      tutor_name: currentUser.display_name,
      session_title: activeQuestion.title,
      topic: activeQuestion.topic,
      student_count: Math.max(
        1,
        participants.filter((p) => p.role === "student").length || 1
      ),
      sponsor_name: "Anadolu Eğitim Vakfı (Model Simülasyonu)",
      sponsor_category: "foundation",
      duration_mins: 45,
      amount_try: 180,
      points: 90,
    });
    if (activeRoomCode) {
      dbStore.endHostedLiveSession(activeRoomCode, currentUser);
    }
    setCompletedBanner(
      t(
        lang,
        `Oturum çözüldü olarak işaretlendi! 45 dk gönüllülük kaydı (+90 puan) ${currentUser.display_name} hesabına işlendi.`,
        `Session marked solved! 45 min volunteering credit (+90 pts) logged to ${currentUser.display_name}.`
      )
    );
  };

  const voiceRoomSlug = `KopruAgiGLB300-${(activeRoomCode || `Q${selectedId}`).replace(/[^A-Z0-9]/g, "")}`;
  const jitsiEmbedUrl = `https://meet.ffmuc.net/${voiceRoomSlug}#config.prejoinPageEnabled=false&config.startWithVideoMuted=true&config.disableDeepLinking=true&userInfo.displayName=%22${encodeURIComponent(
    displayCode
  )}%22`;

  const canEditBoard = isTutor || allowStudentDraw;
  const isFocusMode = !showLeftPanel && !showRightPanel;

  const toggleFocusMode = () => {
    if (isFocusMode) {
      setShowLeftPanel(true);
      setShowRightPanel(true);
    } else {
      setShowLeftPanel(false);
      setShowRightPanel(false);
    }
  };

  const boardColSpan =
    showLeftPanel && showRightPanel
      ? "xl:col-span-6"
      : showLeftPanel || showRightPanel
      ? "xl:col-span-9"
      : "xl:col-span-12";

  return (
    <div className="space-y-4">
      {/* Ad-Free & Per-Question DB Status Header */}
      <div className="wf-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/90 to-teal-50/60 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3 py-1 text-xs font-bold text-white shadow-xs">
            <ShieldCheck className="h-3.5 w-3.5" />
            {t(lang, "%100 REKLAMSIZ CANLI ODA", "100% AD-FREE LIVE ROOM")}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
              isTutor
                ? "bg-indigo-600 text-white"
                : "bg-slate-900 text-white"
            }`}
          >
            {isTutor
              ? `👨‍🏫 ${displayCode} (Yönetici Mentor)`
              : `🎓 ${displayCode} (Öğrenci Katılımcı)`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-white px-2.5 py-1 font-mono text-[11px] font-bold text-teal-900">
            <Database className="h-3 w-3 text-teal-700" />
            {t(lang, `Soru #${selectedId}`, `Q #${selectedId}`)} •{" "}
            {cloudStatus === "connected" ? "Supabase" : "Local DB"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Desktop Collapsible Panel & Focus Mode Controls */}
          <div className="hidden items-center gap-1 rounded-xl border border-emerald-200 bg-white p-1 xl:flex">
            <button
              type="button"
              onClick={() => setShowLeftPanel((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                showLeftPanel
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {showLeftPanel ? (
                <PanelLeftClose className="h-3.5 w-3.5" />
              ) : (
                <PanelLeftOpen className="h-3.5 w-3.5" />
              )}
              <span>{t(lang, "Soru", "Question")}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRightPanel((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                showRightPanel
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {showRightPanel ? (
                <PanelRightClose className="h-3.5 w-3.5" />
              ) : (
                <PanelRightOpen className="h-3.5 w-3.5" />
              )}
              <span>{t(lang, "Sohbet", "Chat")}</span>
            </button>

            <button
              type="button"
              onClick={toggleFocusMode}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                isFocusMode
                  ? "bg-teal-700 text-white"
                  : "text-teal-800 hover:bg-teal-50"
              }`}
            >
              {isFocusMode ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
              <span>{t(lang, "Odak", "Focus")}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-2.5 py-1 font-mono text-xs font-bold text-slate-900">
            <Clock className="h-3.5 w-3.5 text-teal-700" />
            <span>
              {mins}:{secs}
            </span>
          </div>

          {isTutor && (
            <>
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100"
                title="Start / Pause 45-min Session Timer"
              >
                {timerRunning ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setSecondsLeft(45 * 60);
                }}
                className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100"
                title="Reset Timer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mentor Live Alert Banner: Raised Hands from Students */}
      {isTutor && raisedHands.length > 0 && (
        <div className="space-y-1.5">
          {raisedHands.map((h) => (
            <div
              key={h.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-950 shadow-xs"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500 text-white">
                  <Hand className="h-4 w-4" />
                </span>
                <span>
                  {t(
                    lang,
                    `${h.studentCode} el kaldırdı (${h.timestamp}) — bir adımda takıldı, Hint-First ipucu bekliyor!`,
                    `${h.studentCode} raised their hand (${h.timestamp}) — stuck on a step and waiting for a hint!`
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setRaisedHands((prev) => prev.filter((item) => item.id !== h.id))
                }
                className="rounded-lg p-1 text-amber-800 hover:bg-amber-200/70"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Real-Time Role-Locked Live Classroom Connection Bar */}
      <div className="wf-card space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Radio
              className={`h-4 w-4 ${
                liveStatus === "connected"
                  ? "animate-pulse text-emerald-600"
                  : "text-teal-700"
              }`}
            />
            <span className="text-xs font-bold text-slate-900">
              {isTutor
                ? t(
                    lang,
                    `Mentor Canlı Ders Kontrolü — Soru #${selectedId}`,
                    `Mentor Live Lesson Control — Question #${selectedId}`
                  )
                : t(
                    lang,
                    "Öğrenci Canlı Ders Lobisi & Katılım",
                    "Student Live Lesson Lobby & Join"
                  )}
            </span>
            {liveStatus === "connected" && (
              <span className="rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-900">
                {activeRoomCode} •{" "}
                {syncMode === "hybrid"
                  ? t(lang, "CANLI (P2P + SEKME)", "LIVE (P2P + TAB)")
                  : syncMode === "p2p"
                  ? t(lang, "CANLI (WEBRTC P2P)", "LIVE (WEBRTC P2P)")
                  : t(lang, "CANLI (SEKME SENKRONU)", "LIVE (TAB SYNC)")}
              </span>
            )}
            {liveStatus === "connecting" && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                {t(lang, "Bağlanıyor...", "Connecting...")}
              </span>
            )}
          </div>

          {liveStatus === "connected" && (
            <div className="flex flex-wrap items-center gap-2">
              {isTutor && (
                <>
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-900 hover:bg-teal-100"
                  >
                    {copiedLink ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedLink
                      ? t(lang, "Kopyalandı!", "Copied!")
                      : t(lang, "Davet Linki", "Invite Link")}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleStudentDraw}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      allowStudentDraw
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                        : "border-slate-300 bg-slate-50 text-slate-700"
                    }`}
                  >
                    <PenTool className="h-3.5 w-3.5" />
                    {allowStudentDraw
                      ? t(lang, "Öğrenci Çizimi: Açık", "Student Draw: ON")
                      : t(lang, "Öğrenci Çizimi: Kapalı", "Student Draw: OFF")}
                  </button>
                </>
              )}

              {!isTutor && (
                <button
                  type="button"
                  onClick={handleRaiseHand}
                  disabled={handRaisedCooldown}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-100 disabled:opacity-60"
                >
                  <Hand className="h-3.5 w-3.5 text-amber-700" />
                  {handRaisedCooldown
                    ? t(lang, "El Kaldırıldı ✓", "Hand Raised ✓")
                    : t(lang, "El Kaldır / Takıldım", "Raise Hand")}
                </button>
              )}

              <button
                type="button"
                onClick={() => setVoiceOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  voiceOpen
                    ? "bg-rose-600 text-white hover:bg-rose-700"
                    : "bg-slate-900 text-white hover:bg-slate-800"
                }`}
              >
                {voiceOpen ? (
                  <MicOff className="h-3.5 w-3.5" />
                ) : (
                  <Mic className="h-3.5 w-3.5" />
                )}
                {voiceOpen
                  ? t(lang, "Sesli Odayı Kapat", "Close Voice")
                  : t(lang, "Sesli Dersi Aç", "Open Voice")}
              </button>

              <button
                type="button"
                onClick={leaveLiveSession}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
              >
                {isTutor
                  ? t(lang, "Dersi Bitir", "End Lesson")
                  : t(lang, "Ayrıl", "Leave")}
              </button>
            </div>
          )}
        </div>

        {/* Not Connected View: Completely different for MENTOR vs STUDENT */}
        {liveStatus !== "connected" ? (
          isTutor ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => hostLiveClass(generateRoomCode())}
                  disabled={liveStatus === "connecting"}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-teal-800 disabled:opacity-60"
                >
                  <Radio className="h-3.5 w-3.5" />
                  {t(
                    lang,
                    `Soru #${selectedId} İçin Yeni Canlı Ders Başlat`,
                    `Start Live Class for Question #${selectedId}`
                  )}
                </button>
                <span className="text-[11px] text-slate-500">
                  {t(
                    lang,
                    "Ders başlatıldığında öğrenci lobisinde anında görünür ve bildirim (🔔) gönderilir.",
                    "Starting a room lists it in the student lobby and pushes a 🔔 notification."
                  )}
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-700">
                <Lock className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                <span>
                  {t(
                    lang,
                    "Canlı ders başlatma yetkisi yalnızca üniversiteli mentorlardadır. Aşağıdaki aktif odalardan birine katılabilir veya mentorun paylaştığı oda kodunu girebilirsin.",
                    "Only verified university mentors can host live classes. Join an active room below or enter your mentor's room code."
                  )}
                </span>
              </div>

              {/* Active Mentor-Hosted Rooms Lobby */}
              {visibleLobby.length > 0 && (
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleLobby.map((room) => (
                    <div
                      key={room.room_code}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/50 p-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] font-bold">
                          <span className="inline-flex items-center gap-1 rounded bg-rose-600 px-1.5 py-0.5 text-white">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                            CANLI • {room.room_code}
                          </span>
                          <span className="font-mono text-teal-900">
                            #{room.question_id}
                          </span>
                        </div>
                        <p className="line-clamp-1 text-xs font-bold text-slate-900">
                          {room.question_title}
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Mentor: <strong>{room.tutor_name}</strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          joinLiveClass(room.room_code, room.question_id)
                        }
                        disabled={liveStatus === "connecting"}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                      >
                        <Video className="h-3.5 w-3.5" />
                        {t(lang, "Derse Katıl", "Join Lesson")}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Manual Room Code Join */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value)}
                  placeholder={t(
                    lang,
                    "Mentor Oda Kodu (örn. KOPRU-2026)",
                    "Mentor Room Code (e.g. KOPRU-2026)"
                  )}
                  className="w-56 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs uppercase focus:border-teal-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => joinLiveClass(roomCodeInput)}
                  disabled={liveStatus === "connecting"}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {t(lang, `${displayCode} Olarak Katıl`, `Join as ${displayCode}`)}
                </button>
              </div>
            </div>
          )
        ) : (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 text-[11px]">
            <span className="font-semibold text-slate-600">
              {t(lang, "Katılımcılar:", "Participants:")}
            </span>
            {participants.map((p) => (
              <span
                key={p.peerId}
                className={`rounded-full px-2.5 py-0.5 font-mono font-bold ${
                  p.role === "tutor"
                    ? "bg-teal-700 text-white"
                    : "bg-slate-900 text-white"
                }`}
              >
                {p.displayCode}
              </span>
            ))}
            <span className="text-slate-500">
              ({participants.filter((p) => p.role === "student").length}/
              {MAX_STUDENTS_PER_GROUP} {t(lang, "öğrenci", "students")})
            </span>
          </div>
        )}

        {liveStatusNote && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
            {liveStatusNote}
          </div>
        )}

        {voiceOpen && (
          <div className="overflow-hidden rounded-xl border border-slate-300 bg-slate-950">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 px-3 py-2 text-[11px] text-slate-200">
              <div className="flex items-center gap-2">
                <Mic className="h-3.5 w-3.5 text-emerald-400" />
                <span>
                  {t(
                    lang,
                    `Anonim Sesli Ders Odası (${displayCode}) — Kamera çocuk güvenliği için kapalı başlar.`,
                    `Anonymous Voice Room (${displayCode}) — Camera starts muted for Child Safety.`
                  )}
                </span>
              </div>
              <a
                href={jitsiEmbedUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-teal-300 hover:underline"
              >
                {t(lang, "Yeni Sekmede Aç", "Open in New Tab")}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <iframe
              src={jitsiEmbedUrl}
              allow="camera; microphone; fullscreen; display-capture; autoplay"
              className="h-[300px] w-full border-0"
              title="Köprü Ağı Live Voice Classroom"
            />
          </div>
        )}
      </div>

      {/* Mobile & Tablet Touch-First Panel Switcher (< xl) */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs xl:hidden">
        <button
          type="button"
          onClick={() => setMobileTab("board")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-colors ${
            mobileTab === "board"
              ? "bg-teal-700 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <PenTool className="h-3.5 w-3.5" />
          {t(lang, "Beyaz Tahta", "Whiteboard")}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("question")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-colors ${
            mobileTab === "question"
              ? "bg-slate-900 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <FileQuestion className="h-3.5 w-3.5" />
          {t(lang, `Soru #${selectedId}`, `Q #${selectedId}`)}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("chat")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-colors ${
            mobileTab === "chat"
              ? "bg-slate-900 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          {t(
            lang,
            `Sohbet (${chatMessages.length})`,
            `Chat (${chatMessages.length})`
          )}
        </button>
      </div>

      {/* Main Responsive Ergonomic Studio Layout */}
      <div className="grid gap-4 xl:grid-cols-12">
        {/* Left: Collapsible Pinned Question Panel */}
        <div
          className={`space-y-3 xl:col-span-3 ${
            mobileTab === "question" ? "block" : "hidden"
          } ${showLeftPanel ? "xl:block" : "xl:hidden"}`}
        >
          <div className="wf-card space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                {t(lang, "Sabitlenen Anonim Soru", "Pinned Anonymized Question")}
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700">
                <Users className="h-3 w-3" /> 1:3
              </span>
            </div>

            {isTutor ? (
              <select
                value={selectedId}
                onChange={(e) => handleSelectQuestion(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium focus:border-teal-600 focus:outline-none"
              >
                {questions.map((q) => (
                  <option key={q.id} value={q.id}>
                    #{q.id} — {q.student_code}: {q.title.slice(0, 28)}
                  </option>
                ))}
              </select>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600">
                {t(
                  lang,
                  `Aktif Soru: #${selectedId} (Soru değişimi mentor yetkisindedir)`,
                  `Active Question: #${selectedId} (Controlled by Mentor)`
                )}
              </div>
            )}

            {activeQuestion && (
              <div className="space-y-2.5">
                <img
                  src={activeQuestion.image_data}
                  alt={activeQuestion.title}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 object-contain"
                />
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded bg-slate-900 px-2 py-0.5 font-mono font-bold text-white">
                    {activeQuestion.student_code}
                  </span>
                  <span className="rounded border border-teal-200 bg-teal-50 px-2 py-0.5 font-semibold text-teal-800">
                    {TOPIC_LABELS[activeQuestion.topic]?.[lang]}
                  </span>
                  <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-semibold text-amber-900">
                    {STUCK_CATEGORY_LABELS[activeQuestion.stuck_category]?.[lang]}
                  </span>
                </div>
                <p className="text-xs font-bold text-slate-900">
                  {activeQuestion.title}
                </p>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-950">
                  <div className="font-bold">
                    {t(
                      lang,
                      "Öğrencinin Takıldığı Nokta:",
                      "Where Student Got Stuck:"
                    )}
                  </div>
                  <p className="mt-0.5 leading-relaxed">
                    {activeQuestion.stuck_point}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Center: Dynamic-Width Math Whiteboard */}
        <div
          className={`${boardColSpan} ${
            mobileTab === "board" ? "block" : "hidden xl:block"
          }`}
        >
          <MathWhiteboard
            snapshot={boardSnapshot}
            onSnapshotChange={handleBoardChange}
            canEdit={canEditBoard}
            authorCode={displayCode}
            isLiveSynced={
              liveStatus === "connected" || cloudStatus === "connected"
            }
            expanded={isFocusMode}
          />
        </div>

        {/* Right: Collapsible Safe Hint-First Chat & Protocol Panel */}
        <div
          className={`space-y-3 xl:col-span-3 ${
            mobileTab === "chat" ? "block" : "hidden"
          } ${showRightPanel ? "xl:block" : "xl:hidden"}`}
        >
          <div className="wf-card flex flex-col space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-800">
                <MessageSquare className="h-3.5 w-3.5 text-teal-700" />
                {t(lang, "Güvenli Hint-First Sohbet", "Safe Hint-First Chat")}
              </h2>
              <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                PII Guard
              </span>
            </div>

            <div className="h-48 space-y-2 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-lg p-2.5 text-[11px] ${
                    msg.isHint
                      ? "border border-amber-300 bg-amber-50 text-amber-950"
                      : msg.senderRole === "tutor"
                      ? "border border-teal-200 bg-teal-50/70 text-slate-900"
                      : "border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className="font-mono">
                      {msg.senderCode}
                      {msg.isHint ? " • 💡 HINT" : ""}
                    </span>
                    <span className="font-normal text-slate-400">
                      {msg.timestamp}
                    </span>
                  </div>
                  <div className="mt-1">
                    <MathText text={msg.text} />
                  </div>
                </div>
              ))}
            </div>

            {safetyBlockWarning && (
              <div className="flex items-start gap-1.5 rounded-lg border border-rose-300 bg-rose-50 p-2 text-[10px] font-semibold text-rose-800">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{safetyBlockWarning}</span>
              </div>
            )}

            <form onSubmit={handleSendChat} className="space-y-1.5">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={t(
                    lang,
                    "Mesaj veya $LaTeX$ ipucu yaz...",
                    "Type message or $LaTeX$ hint..."
                  )}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-white hover:bg-slate-800"
                  title="Send"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
              {isTutor && (
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-amber-900">
                  <input
                    type="checkbox"
                    checked={sendAsHint}
                    onChange={(e) => setSendAsHint(e.target.checked)}
                    className="accent-amber-600"
                  />
                  {t(
                    lang,
                    "Hint-First İpucu Kartı olarak vurgula",
                    "Highlight as Hint-First Nudge"
                  )}
                </label>
              )}
            </form>
          </div>

          <div className="wf-card space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-amber-600" />
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                {t(lang, "Hint-First Protokolü", "Hint-First Protocol")}
              </h2>
            </div>

            <div className="space-y-1.5 text-xs">
              {(
                [
                  [
                    "askStuck",
                    t(
                      lang,
                      "1. Takıldığı yeri sor ve bilinenleri yaz",
                      "1. Ask where stuck & list givens"
                    ),
                  ],
                  [
                    "giveHint",
                    t(
                      lang,
                      "2. Cevabı vermeden ilk ipucunu ver",
                      "2. Give first conceptual hint"
                    ),
                  ],
                  [
                    "solveTogether",
                    t(
                      lang,
                      "3. Tahtada/grafikte birlikte çöz",
                      "3. Solve collaboratively on board"
                    ),
                  ],
                  [
                    "confirmConcept",
                    t(
                      lang,
                      "4. Mini kontrol sorusuyla doğrula",
                      "4. Confirm with a quick check"
                    ),
                  ],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 p-2 hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={hintSteps[key]}
                    onChange={(e) =>
                      setHintSteps((prev) => ({
                        ...prev,
                        [key]: e.target.checked,
                      }))
                    }
                    className="mt-0.5 accent-teal-700"
                  />
                  <span className="text-[11px] leading-snug text-slate-700">
                    {label}
                  </span>
                </label>
              ))}
            </div>

            {isTutor && (
              <button
                type="button"
                onClick={handleCompleteSession}
                disabled={!activeQuestion}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {t(
                  lang,
                  "Oturumu Tamamla & Kaydet",
                  "Complete Session & Log Credit"
                )}
              </button>
            )}

            {completedBanner && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] font-medium text-emerald-900">
                {completedBanner}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LiveRoomPage() {
  return (
    <RouteGuard
      allowedRoles={["student", "tutor"]}
      pageTitleTr="Canlı Soru Çözüm Odası"
      pageTitleEn="Live Question-Solving Room"
    >
      <Suspense
        fallback={
          <div className="p-8 text-center text-xs text-slate-500">
            Loading Live Classroom...
          </div>
        }
      >
        <LiveRoomContent />
      </Suspense>
    </RouteGuard>
  );
}
