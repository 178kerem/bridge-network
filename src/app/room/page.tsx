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
  FileQuestion,
  Hand,
  KeyRound,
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
  PhoneOff,
  Play,
  Radio,
  RotateCcw,
  Send,
  ShieldCheck,
  Unlock,
  UserPlus,
  Users,
  Video,
  Volume2,
  VolumeX,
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
  generateRoomKey,
  LiveRoomTransport,
  MAX_STUDENTS_PER_GROUP,
  normalizeRoomCode,
  normalizeRoomKey,
  type BoardSnapshot,
  type LiveChatMessage,
  type LivePacket,
  type RemoteAudioFeed,
  type RoomParticipant,
} from "@/lib/liveSync";
import { dbStore, sanitizeStudentCode, subscribeDatabase } from "@/lib/store";
import type { LiveSessionRecord, QuestionItem } from "@/types";

function RemoteAudioPlayer({ feed }: { feed: RemoteAudioFeed }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.srcObject = feed.stream;
    }
  }, [feed.stream]);

  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-200">
      <Volume2 className="h-3.5 w-3.5 animate-pulse text-emerald-300" />
      <span>{feed.displayCode}</span>
      <audio ref={audioRef} autoPlay playsInline />
    </div>
  );
}

function extractKeyFromSessionLink(link?: string | null): string {
  if (!link) return "";
  const match = link.match(/[?&]key=([^&]+)/i);
  return match ? normalizeRoomKey(decodeURIComponent(match[1])) : "";
}

function LiveRoomContent() {
  const { lang, cloudStatus, currentUser } = useAppContext();
  const searchParams = useSearchParams();
  const urlQuestionId = Number(searchParams.get("questionId") ?? "0");
  const urlRoom = searchParams.get("room") ?? "";
  const urlKey = searchParams.get("key") ?? "";

  // Strict RBAC: role ALWAYS comes from authenticated account — never URL params!
  const role: "tutor" | "student" =
    currentUser?.role === "tutor" ? "tutor" : "student";
  const isTutor = role === "tutor";
  const displayCode =
    currentUser?.display_name ?? (isTutor ? "Mentor" : "STD-01");

  // Collapsible Side Panels (Desktop) + Touch Tab Switcher (Mobile/Tablet)
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [mobileTab, setMobileTab] = useState<"board" | "question" | "chat">(
    "board"
  );

  // Questions, Active Lobby & Per-Question Whiteboard State
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [activeLobby, setActiveLobby] = useState<LiveSessionRecord[]>([]);
  const [remoteQuestion, setRemoteQuestion] = useState<QuestionItem | null>(
    null
  );
  const [selectedId, setSelectedId] = useState<number>(urlQuestionId || 1);
  const [boardSnapshot, setBoardSnapshot] = useState<BoardSnapshot>(
    INITIAL_BOARD_SNAPSHOT
  );
  const [chatMessages, setChatMessages] = useState<LiveChatMessage[]>([]);

  // Real-time Multi-User Keyed Classroom state
  const [roomCodeInput, setRoomCodeInput] = useState(
    urlRoom ? normalizeRoomCode(urlRoom) : ""
  );
  const [roomKeyInput, setRoomKeyInput] = useState(
    urlKey ? normalizeRoomKey(urlKey) : ""
  );
  const [activeRoomCode, setActiveRoomCode] = useState("");
  const [activeRoomKey, setActiveRoomKey] = useState("");
  const [roomLocked, setRoomLocked] = useState(false);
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

  // In-Site Camera-Off WebRTC Voice State (Zero External Redirects!)
  const [voiceActive, setVoiceActive] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [remoteAudioFeeds, setRemoteAudioFeeds] = useState<RemoteAudioFeed[]>(
    []
  );

  // Student Hand-Raise Alert
  const [raisedHands, setRaisedHands] = useState<
    Array<{ id: string; studentCode: string; timestamp: string }>
  >([]);
  const [handRaisedCooldown, setHandRaisedCooldown] = useState(false);

  // Mentor In-Room Student Invite Modal (Sends live notification + room key directly to selected students)
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [selectedInviteCodes, setSelectedInviteCodes] = useState<string[]>([]);
  const [inviteNote, setInviteNote] = useState("");
  const [inviteSentBanner, setInviteSentBanner] = useState("");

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
  const roomLockedRef = useRef(roomLocked);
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
    roomLockedRef.current = roomLocked;
  }, [roomLocked]);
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

  // Auto-join or auto-host if ?room= AND ?key= are passed in URL
  useEffect(() => {
    if (urlRoom && currentUser && !autoJoinedRef.current) {
      autoJoinedRef.current = true;
      const normalized = normalizeRoomCode(urlRoom);
      const normalizedKey = urlKey ? normalizeRoomKey(urlKey) : "";
      setRoomCodeInput(normalized);
      if (normalizedKey) setRoomKeyInput(normalizedKey);
      setTimeout(() => {
        if (currentUser.role === "tutor") {
          void hostLiveClass(normalized, normalizedKey || generateRoomKey());
        } else if (normalizedKey) {
          void joinLiveClass(normalized, normalizedKey);
        }
      }, 140);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlRoom, urlKey, currentUser]);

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
    key: string,
    myDisplay: string
  ) => {
    transportRef.current?.destroy();
    setRoomCodeInput(code);
    setRoomKeyInput(key);
    setActiveRoomCode(code);
    setActiveRoomKey(key);
    setRoomLocked(false);
    setVoiceActive(false);
    setMicMuted(false);
    setVoiceError("");
    setRemoteAudioFeeds([]);
    setLiveStatusNote("");

    const initialRoster: RoomParticipant[] = [
      { peerId: "local", displayCode: myDisplay, role: transportRole },
    ];
    setParticipants(initialRoster);

    const transport = new LiveRoomTransport(transportRole, code, key, {
      onStatusChange: (status, detail, mode) => {
        setLiveStatus(status);
        if (mode) setSyncMode(mode);
        if (detail) setLiveStatusNote(detail);
      },
      onRemoteStreamsChange: (feeds) => {
        setRemoteAudioFeeds(feeds);
      },
      onVoiceError: (msg) => {
        setVoiceError(msg);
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
          roomLocked: roomLockedRef.current,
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
            roomLocked: roomLockedRef.current,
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
            roomLocked: roomLockedRef.current,
          });
          return;
        }

        if (packet.type === "full_state") {
          setSelectedId(packet.questionId);
          if (packet.question) setRemoteQuestion(packet.question);
          setBoardSnapshot(packet.snapshot);
          setAllowStudentDraw(packet.allowStudentDraw);
          if (typeof packet.roomLocked === "boolean") {
            setRoomLocked(packet.roomLocked);
          }
          setParticipants(packet.participants);
          setChatMessages(packet.chat);
          return;
        }

        if (packet.type === "roster_update") {
          setParticipants(packet.participants);
          setAllowStudentDraw(packet.allowStudentDraw);
          if (typeof packet.roomLocked === "boolean") {
            setRoomLocked(packet.roomLocked);
          }
          return;
        }

        if (packet.type === "room_lock_change") {
          setRoomLocked(packet.locked);
          return;
        }

        if (packet.type === "force_mute") {
          setMicMuted(true);
          setLiveStatusNote(
            t(
              lang,
              `Mentor (${packet.byTutor}) sınıf düzeni için mikrofonunuzu sessize aldı.`,
              `Mentor (${packet.byTutor}) muted your microphone.`
            )
          );
          return;
        }

        if (packet.type === "auth_rejected") {
          setLiveStatus("error");
          setLiveStatusNote(
            packet.reason === "room_locked"
              ? t(
                  lang,
                  "🔒 Bu oda mentor tarafından kilitlendiği için yeni giriş kabul edilmiyor.",
                  "🔒 This room has been locked by the mentor."
                )
              : t(
                  lang,
                  "🔑 Oda Anahtarı geçersiz! Yalnızca mentorun paylaştığı geçerli Oturum Anahtarı ile katılabilirsiniz.",
                  "🔑 Invalid Room Key! You need the active Session Key issued by the mentor."
                )
          );
          transport.destroy();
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
              "Sınıf katılımcı limiti (1 Mentor : maks. 12 Öğrenci) dolu.",
              "Classroom participant limit (1 Tutor : max 12 Students) reached."
            )
          );
          transport.destroy();
        }
      },
    });

    transportRef.current = transport;
    await transport.connect(myDisplay, {
      accountId: currentUser?.id,
      consentCode: currentUser?.consent_code,
    });
  };

  // STRICT MENTOR-ONLY: Start & Register a Keyed Live Class
  const hostLiveClass = async (rawCode?: string, rawKey?: string) => {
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

    const code = normalizeRoomCode(
      rawCode || roomCodeInput || generateRoomCode()
    );
    const key = normalizeRoomKey(rawKey || generateRoomKey());
    const q = activeQuestion;

    dbStore.startHostedLiveSession({
      room_code: code,
      room_key: key,
      question_id: q?.id ?? selectedId,
      question_title: q?.title ?? `Soru #${selectedId}`,
      topic: q?.topic ?? "functions",
      tutor: currentUser,
      target_student_code: q?.student_code ?? null,
      delivery_mode: q?.delivery_mode ?? "live_45",
    });

    await attachTransport(
      "tutor",
      code,
      key,
      `${currentUser.display_name} (Mentor)`
    );
  };

  // STUDENT JOIN: Requires BOTH Room Code AND Mentor-Issued Session Key!
  const joinLiveClass = async (
    rawCode: string,
    rawKey: string,
    targetQuestionId?: number
  ) => {
    if (!currentUser) return;
    const code = normalizeRoomCode(rawCode);
    const key = normalizeRoomKey(rawKey);
    if (!code || key.length < 8) {
      setLiveStatus("error");
      setLiveStatusNote(
        t(
          lang,
          "Güvenli katılım için hem Oda Kodunu (KOPRU-XXXX) hem de mentorun verdiği 8 haneli Oturum Anahtarını (XXXX-XXXX) girin.",
          "Enter both the Room Code (KOPRU-XXXX) and the 8-character Session Key (XXXX-XXXX) issued by your mentor."
        )
      );
      return;
    }

    if (targetQuestionId) {
      setSelectedId(targetQuestionId);
    }
    const myAnonCode = sanitizeStudentCode(currentUser.identifier);
    await attachTransport("student", code, key, myAnonCode);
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
    setActiveRoomKey("");
    setRoomLocked(false);
    setParticipants([]);
    setRaisedHands([]);
    setVoiceActive(false);
    setMicMuted(false);
    setVoiceError("");
    setRemoteAudioFeeds([]);
    setLiveStatusNote("");
  };

  // In-site WebRTC Audio Controls (Zero External Site!)
  const handleToggleVoice = async () => {
    setVoiceError("");
    if (voiceActive) {
      transportRef.current?.stopVoice();
      setVoiceActive(false);
      setMicMuted(false);
      setRemoteAudioFeeds([]);
      return;
    }
    const res = await transportRef.current?.startVoice();
    if (!res) return;
    if (!res.ok) {
      setVoiceError(res.error);
      return;
    }
    setVoiceActive(true);
    setMicMuted(false);
  };

  const handleToggleMicMute = () => {
    const next = !micMuted;
    setMicMuted(next);
    transportRef.current?.setMicrophoneMuted(next);
  };

  const handleToggleRoomLock = () => {
    if (!isTutor) return;
    const next = !roomLocked;
    setRoomLocked(next);
    transportRef.current?.setRoomLocked(next);
  };

  const handleMuteAllStudents = () => {
    if (!isTutor || !currentUser) return;
    transportRef.current?.sendToPeers({
      type: "force_mute",
      byTutor: currentUser.display_name,
    });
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
    if (!isTutor) return;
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
    if (!isTutor || !activeRoomCode || !activeRoomKey || typeof window === "undefined")
      return;
    const base = `${window.location.origin}${window.location.pathname}`;
    const url = `${base}?room=${encodeURIComponent(
      activeRoomCode
    )}&key=${encodeURIComponent(activeRoomKey)}&questionId=${selectedId}`;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const openStudentInviteModal = () => {
    if (!isTutor || !activeRoomCode || !activeRoomKey) return;
    const defaultTarget = activeQuestion?.student_code
      ? [activeQuestion.student_code]
      : [];
    setSelectedInviteCodes(defaultTarget);
    setInviteNote("");
    setInviteModalOpen(true);
  };

  const toggleInviteStudentCode = (code: string) => {
    setSelectedInviteCodes((prev) => {
      if (prev.includes(code)) return prev.filter((c) => c !== code);
      if (prev.length >= MAX_STUDENTS_PER_GROUP) return prev;
      return [...prev, code];
    });
  };

  const handleSendRoomInvites = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTutor || !currentUser || !activeRoomCode || !activeRoomKey) return;
    const res = dbStore.sendRoomInviteNotifications({
      tutor: currentUser,
      studentCodes: selectedInviteCodes,
      roomCode: activeRoomCode,
      roomKey: activeRoomKey,
      questionId: activeQuestion?.id ?? selectedId,
      questionTitle: activeQuestion?.title ?? `Soru #${selectedId}`,
      customNote: inviteNote,
    });
    if (res.ok) {
      setInviteModalOpen(false);
      setInviteSentBanner(
        t(
          lang,
          `${selectedInviteCodes.join(", ")} öğrencisine canlı oda davet bildirimi (anahtar dahil) anlık gönderildi!`,
          `Live room invite notification sent to ${selectedInviteCodes.join(", ")}!`
        )
      );
      setTimeout(() => setInviteSentBanner(""), 4500);
    }
  };

  const registeredStudents = useMemo(
    () =>
      dbStore
        .listAccounts()
        .filter((a) => a.role === "student")
        .sort((a, b) => a.identifier.localeCompare(b.identifier)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inviteModalOpen, questions]
  );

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
            {t(
              lang,
              "%100 SİTE İÇİ • ŞİFRELİ CANLI ODA",
              "100% IN-SITE • KEYED LIVE ROOM"
            )}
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

      {/* Mentor Live Alert Banner: Raised Hands */}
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
                  setRaisedHands((prev) =>
                    prev.filter((item) => item.id !== h.id)
                  )
                }
                className="rounded-lg p-1 text-amber-800 hover:bg-amber-200/70"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Real-Time Keyed Live Classroom & In-Site Voice Bar */}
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
                    "Öğrenci Canlı Ders Lobisi & Anahtarlı Katılım",
                    "Student Live Lesson Lobby & Keyed Join"
                  )}
            </span>
            {liveStatus === "connected" && (
              <>
                <span className="rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-900">
                  {activeRoomCode} •{" "}
                  {syncMode === "hybrid"
                    ? "P2P + SEKME"
                    : syncMode === "p2p"
                    ? "WEBRTC P2P"
                    : "SEKME SENKRONU"}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-indigo-900">
                  <KeyRound className="h-3 w-3" />
                  {activeRoomKey}
                </span>
                {roomLocked && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                    <Lock className="h-3 w-3" />
                    {t(lang, "Kilitli", "Locked")}
                  </span>
                )}
              </>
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
                    onClick={openStudentInviteModal}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-800"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    {t(lang, "Öğrenci Davet Et", "Invite Students")}
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-900 hover:bg-teal-100"
                    title={t(
                      lang,
                      "Sadece site içi giriş yapmış ve veli onaylı öğrencilerin açabildiği anahtarlı ders linkini kopyala",
                      "Copy site-only keyed link (requires login + parental consent)"
                    )}
                  >
                    {copiedLink ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedLink
                      ? t(lang, "Güvenli Link Kopyalandı!", "Keyed Link Copied!")
                      : t(lang, "Site İçi Link", "Site-Only Link")}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleRoomLock}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                      roomLocked
                        ? "border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {roomLocked ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : (
                      <Unlock className="h-3.5 w-3.5" />
                    )}
                    {roomLocked
                      ? t(lang, "Kilidi Aç", "Unlock Room")
                      : t(lang, "Odayı Kilitle", "Lock Room")}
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
                      ? t(lang, "Çizim: Açık", "Draw: ON")
                      : t(lang, "Çizim: Kapalı", "Draw: OFF")}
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

              {/* In-Site Camera-Off WebRTC Voice Toggle */}
              <button
                type="button"
                onClick={handleToggleVoice}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  voiceActive
                    ? "bg-rose-600 text-white hover:bg-rose-700"
                    : "bg-slate-900 text-white hover:bg-slate-800"
                }`}
              >
                {voiceActive ? (
                  <PhoneOff className="h-3.5 w-3.5" />
                ) : (
                  <Mic className="h-3.5 w-3.5" />
                )}
                {voiceActive
                  ? t(lang, "Sesten Ayrıl", "Leave Voice")
                  : t(lang, "Site İçi Sesi Aç", "Join In-Site Voice")}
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

        {/* In-Site Encrypted Camera-Off WebRTC Voice Studio Bar (ZERO External Site!) */}
        {liveStatus === "connected" && voiceActive && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-xs text-white">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                {t(
                  lang,
                  "Site İçi Şifreli WebRTC Ses • Kamera Kapalı • Dış Bağlantı Yok",
                  "In-Site Encrypted WebRTC Audio • Camera Disabled • Zero External Redirect"
                )}
              </span>

              {remoteAudioFeeds.length === 0 ? (
                <span className="text-[11px] text-slate-400">
                  {t(
                    lang,
                    "Karşı taraf sesli dersi açtığında otomatik bağlanacak...",
                    "Waiting for other verified participants to enable voice..."
                  )}
                </span>
              ) : (
                remoteAudioFeeds.map((feed) => (
                  <RemoteAudioPlayer key={feed.peerId} feed={feed} />
                ))
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMicMute}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  micMuted
                    ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
                    : "bg-emerald-600 text-white hover:bg-emerald-500"
                }`}
              >
                {micMuted ? (
                  <MicOff className="h-3.5 w-3.5" />
                ) : (
                  <Mic className="h-3.5 w-3.5" />
                )}
                {micMuted
                  ? t(lang, "Mikrofon Kapalı", "Mic Muted")
                  : t(lang, "Mikrofon Açık", "Mic Live")}
              </button>

              {isTutor && (
                <button
                  type="button"
                  onClick={handleMuteAllStudents}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/20"
                >
                  <VolumeX className="h-3.5 w-3.5" />
                  {t(lang, "Öğrencileri Sustur", "Mute Students")}
                </button>
              )}
            </div>
          </div>
        )}

        {voiceError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
            {voiceError}
          </div>
        )}

        {/* Not Connected View */}
        {liveStatus !== "connected" ? (
          isTutor ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    hostLiveClass(generateRoomCode(), generateRoomKey())
                  }
                  disabled={liveStatus === "connecting"}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-teal-800 disabled:opacity-60"
                >
                  <Radio className="h-3.5 w-3.5" />
                  {t(
                    lang,
                    `Soru #${selectedId} İçin Anahtarlı Canlı Ders Başlat`,
                    `Start Keyed Live Class for Question #${selectedId}`
                  )}
                </button>
                <span className="text-[11px] text-slate-500">
                  {t(
                    lang,
                    "Kriptografik Oturum Anahtarı otomatik üretilir; dış siteye yönlendirme yapılmaz.",
                    "Generates a cryptographic Session Key automatically with zero external redirect."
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
                    "Canlı dersler yalnızca bu site içinde, giriş yapmış veli onaylı öğrenciler ve mentorun verdiği 8 haneli Oturum Anahtarı ile açılır.",
                    "Live sessions run strictly inside this site and require login, verified consent, and the mentor's 8-character Session Key."
                  )}
                </span>
              </div>

              {/* Active Mentor-Hosted Rooms Lobby */}
              {visibleLobby.length > 0 && (
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleLobby.map((room) => {
                    const matchedQ = questions.find(
                      (q) => q.id === room.question_id
                    );
                    const embeddedKey = extractKeyFromSessionLink(
                      matchedQ?.session_link
                    );
                    return (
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
                          onClick={() => {
                            if (embeddedKey) {
                              void joinLiveClass(
                                room.room_code,
                                embeddedKey,
                                room.question_id
                              );
                            } else {
                              setRoomCodeInput(room.room_code);
                              setLiveStatusNote(
                                t(
                                  lang,
                                  `${room.room_code} seçildi — mentorun paylaştığı 8 haneli Oturum Anahtarını girip katılın.`,
                                  `${room.room_code} selected — enter the 8-char Session Key from your mentor.`
                                )
                              );
                            }
                          }}
                          disabled={liveStatus === "connecting"}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                        >
                          <Video className="h-3.5 w-3.5" />
                          {embeddedKey
                            ? t(lang, "Güvenli Derse Katıl", "Join Secure Lesson")
                            : t(lang, "Odayı Seç (Anahtar Gir)", "Select Room (Enter Key)")}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Manual Room Code + Mandatory Session Key Join */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value)}
                  placeholder={t(
                    lang,
                    "Oda Kodu (KOPRU-4821)",
                    "Room Code (KOPRU-4821)"
                  )}
                  className="w-44 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs uppercase focus:border-teal-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={roomKeyInput}
                  onChange={(e) => setRoomKeyInput(e.target.value)}
                  placeholder={t(
                    lang,
                    "Oturum Anahtarı (XXXX-XXXX)",
                    "Session Key (XXXX-XXXX)"
                  )}
                  className="w-48 rounded-lg border border-indigo-300 px-3 py-2 font-mono text-xs font-bold uppercase focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => joinLiveClass(roomCodeInput, roomKeyInput)}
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
              {t(lang, "Doğrulanmış Katılımcılar:", "Verified Participants:")}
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

        {inviteSentBanner && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{inviteSentBanner}</span>
          </div>
        )}

        {liveStatusNote && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900">
            {liveStatusNote}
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
                <Users className="h-3 w-3" /> 1:12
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
      {/* Mentor In-Room Student Invite Modal */}
      {inviteModalOpen && isTutor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSendRoomInvites}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="rounded bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-900">
                  📨 ANLIK CANLI ODA DAVETİ ({activeRoomCode})
                </span>
                <h3 className="mt-1 text-sm font-bold text-slate-900">
                  {t(
                    lang,
                    "Odaya Davet Edilecek Öğrencileri Seç (Maks. 12)",
                    "Select Students to Invite (Max 12)"
                  )}
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedInviteCodes(
                      selectedInviteCodes.length ===
                        Math.min(registeredStudents.length, MAX_STUDENTS_PER_GROUP)
                        ? []
                        : registeredStudents
                            .slice(0, MAX_STUDENTS_PER_GROUP)
                            .map((s) => s.identifier)
                    )
                  }
                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[10px] font-bold text-indigo-800 hover:bg-indigo-100"
                >
                  {selectedInviteCodes.length ===
                  Math.min(registeredStudents.length, MAX_STUDENTS_PER_GROUP)
                    ? t(lang, "Temizle", "Clear")
                    : t(lang, "Tümünü Seç", "Select All")}
                </button>
                <button
                  type="button"
                  onClick={() => setInviteModalOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="max-h-52 grid grid-cols-2 gap-2 overflow-y-auto pr-1">
              {registeredStudents.map((stu) => {
                const selected = selectedInviteCodes.includes(stu.identifier);
                const isOwner = activeQuestion?.student_code === stu.identifier;
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => toggleInviteStudentCode(stu.identifier)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                      selected
                        ? "border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600"
                        : "border-slate-200 bg-slate-50/70 hover:border-indigo-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono font-bold text-slate-900">
                        {stu.identifier}
                      </span>
                      {isOwner && (
                        <span className="rounded bg-teal-700 px-1.5 py-0.5 text-[9px] font-bold text-white">
                          Soru Sahibi
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      {stu.grade}
                    </p>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t(lang, "Davet Mesajı (Opsiyonel)", "Invite Note (Optional)")}
              </label>
              <input
                type="text"
                value={inviteNote}
                onChange={(e) => setInviteNote(e.target.value)}
                placeholder="Örn: Sorunun çözümü başladı, sesli odaya bekliyorum!"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
              {t(
                lang,
                "Seçilen öğrencilerin ekranında anlık 'Canlı Ders Daveti' bildirimi açılır ve tek tıkla (anahtar otomatik girilmiş olarak) bu odaya bağlanırlar.",
                "Selected students receive a live pop-up invite and join this keyed room with one click."
              )}
            </p>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInviteModalOpen(false)}
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700"
              >
                {t(lang, "Vazgeç", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={selectedInviteCodes.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-800 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {t(
                  lang,
                  `Davet Gönder (${selectedInviteCodes.length})`,
                  `Send Invite (${selectedInviteCodes.length})`
                )}
              </button>
            </div>
          </form>
        </div>
      )}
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
