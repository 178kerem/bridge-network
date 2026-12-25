"use client";

import type { QuestionItem } from "@/types";
import { hashSecret } from "./authCrypto";

export type BoardToolType = "pen" | "highlighter" | "line" | "eraser";
export type BoardGridType = "cartesian" | "square" | "blank";

export interface BoardStroke {
  id: string;
  tool: BoardToolType;
  color: string;
  size: number;
  points: Array<{ x: number; y: number }>;
  authorCode?: string;
}

export interface BoardEquation {
  id: number;
  latex: string;
  x: number;
  y: number;
}

export interface BoardCurve {
  id: number;
  a: number;
  b: number;
  c: number;
  color: string;
  label: string;
}

export interface BoardSnapshot {
  gridType: BoardGridType;
  strokes: BoardStroke[];
  curves: BoardCurve[];
  equations: BoardEquation[];
}

export interface LiveChatMessage {
  id: string;
  senderCode: string;
  senderRole: "tutor" | "student";
  text: string;
  isHint?: boolean;
  timestamp: string;
}

export interface RoomParticipant {
  peerId: string;
  displayCode: string;
  role: "tutor" | "student";
  voiceActive?: boolean;
}

export interface RemoteAudioFeed {
  peerId: string;
  displayCode: string;
  stream: MediaStream;
}

export type LivePacket =
  | {
      type: "join_announce";
      peerId: string;
      displayCode: string;
      role: "tutor" | "student";
      roomKey: string;
      accountId?: string;
      consentCode?: string;
    }
  | {
      type: "roster_update";
      participants: RoomParticipant[];
      allowStudentDraw: boolean;
      roomLocked?: boolean;
    }
  | {
      type: "full_state";
      snapshot: BoardSnapshot;
      questionId: number;
      question?: QuestionItem | null;
      allowStudentDraw: boolean;
      roomLocked?: boolean;
      participants: RoomParticipant[];
      chat: LiveChatMessage[];
    }
  | {
      type: "board_patch";
      packetId: string;
      snapshot: BoardSnapshot;
    }
  | {
      type: "chat_message";
      message: LiveChatMessage;
    }
  | {
      type: "question_change";
      questionId: number;
      question?: QuestionItem | null;
    }
  | {
      type: "permission_change";
      allowStudentDraw: boolean;
    }
  | {
      type: "hand_raise";
      id: string;
      studentCode: string;
      timestamp: string;
    }
  | {
      type: "force_mute";
      byTutor: string;
    }
  | {
      type: "room_lock_change";
      locked: boolean;
    }
  | {
      type: "auth_rejected";
      reason: "invalid_key" | "room_locked" | "missing_consent";
    }
  | {
      type: "room_full";
    };

export const MAX_STUDENTS_PER_GROUP = 12;

export function generateRoomCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `KOPRU-${num}`;
}

export function generateRoomKey(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let raw = "";
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 8; i++) {
      raw += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < 8; i++) {
      raw += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

export function normalizeRoomCode(input: string): string {
  const cleaned = input.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (!cleaned) return "";
  return cleaned.startsWith("KOPRU-") ? cleaned : `KOPRU-${cleaned}`;
}

export function normalizeRoomKey(input: string): string {
  const cleaned = input.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.length <= 4) return cleaned;
  return `${cleaned.slice(0, 4)}-${cleaned.slice(4, 8)}`;
}

/**
 * Derives an unguessable PeerJS host ID from BOTH roomCode AND cryptographic roomKey.
 * External callers without the site-issued roomKey cannot discover or dial the room.
 */
function roomCodeToPeerId(roomCode: string, roomKey: string): string {
  const keySig = hashSecret(`${roomCode}:${normalizeRoomKey(roomKey)}`, "kopru-room-key").slice(3, 11);
  return `kopru-agi-sec-${roomCode.toLowerCase().replace(/[^a-z0-9-]/g, "")}-${keySig}`;
}

/**
 * Child Safety Guard: blocks personal phone numbers, emails, and social handles in live room chat.
 */
export function detectBlockedContactInfo(text: string): string | null {
  const normalized = text.trim();
  const digitsOnly = normalized.replace(/\D/g, "");
  if (digitsOnly.length >= 10) {
    return "phone";
  }
  if (/(\+?90\s?)?0?5\d{2}[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}/.test(normalized)) {
    return "phone";
  }
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(normalized)) {
    return "email";
  }
  if (/(^|\s)@[a-z0-9._]{3,}/i.test(normalized)) {
    return "social";
  }
  if (/\b(instagram|insta|whatsapp|wp|telegram|snapchat|tiktok|discord\.gg)\b/i.test(normalized)) {
    return "social";
  }
  return null;
}

export interface LiveSessionCallbacks {
  onStatusChange: (
    status: "idle" | "connecting" | "connected" | "error",
    detail?: string,
    mode?: "local" | "p2p" | "hybrid"
  ) => void;
  onPacket: (packet: LivePacket, fromPeerId?: string) => void;
  onPeerDisconnected?: (peerId: string) => void;
  onRemoteStreamsChange?: (feeds: RemoteAudioFeed[]) => void;
  onVoiceError?: (message: string) => void;
}

interface DataConnLike {
  peer: string;
  open: boolean;
  send: (data: unknown) => void;
  close: () => void;
  on: (event: string, cb: (...args: unknown[]) => void) => void;
}

interface MediaConnLike {
  peer: string;
  metadata?: {
    roomKey?: string;
    displayCode?: string;
    role?: "tutor" | "student";
    consentCode?: string;
  };
  answer: (stream?: MediaStream) => void;
  close: () => void;
  on: (event: string, cb: (...args: unknown[]) => void) => void;
}

interface PeerLike {
  id: string;
  on: (event: string, cb: (...args: unknown[]) => void) => void;
  connect: (id: string, opts?: Record<string, unknown>) => DataConnLike;
  call: (
    id: string,
    stream: MediaStream,
    opts?: Record<string, unknown>
  ) => MediaConnLike;
  destroy: () => void;
}

const PEER_CONFIG = {
  debug: 0,
  config: {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
    ],
  },
};

/**
 * In-site, zero-external-redirect WebRTC transport for BOTH Whiteboard DataChannel AND
 * Camera-Off Voice Audio (`MediaConnection`), protected by a cryptographic `roomKey`
 * and Mentor-controlled room lock.
 */
export class LiveRoomTransport {
  private peer: PeerLike | null = null;
  private hostConn: DataConnLike | null = null;
  private guestConns = new Map<string, DataConnLike>();
  private mediaConns = new Map<string, MediaConnLike>();
  private remoteFeeds = new Map<string, RemoteAudioFeed>();
  private localAudioStream: MediaStream | null = null;
  private bc: BroadcastChannel | null = null;
  private storageListener: ((e: StorageEvent) => void) | null = null;
  private localId: string;
  private role: "tutor" | "student";
  private roomCode: string;
  private roomKey: string;
  private roomLocked = false;
  private displayCode = "";
  private accountId = "";
  private consentCode = "";
  private callbacks: LiveSessionCallbacks;
  private destroyed = false;
  private seenPacketIds = new Set<string>();
  private p2pReady = false;
  private localReady = false;
  private retryTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    role: "tutor" | "student",
    roomCode: string,
    roomKey: string,
    callbacks: LiveSessionCallbacks
  ) {
    this.role = role;
    this.roomCode = normalizeRoomCode(roomCode);
    this.roomKey = normalizeRoomKey(roomKey);
    this.callbacks = callbacks;
    this.localId = `${role}-${Math.random().toString(36).slice(2, 9)}`;
  }

  getLocalPeerId(): string {
    return this.peer?.id || this.localId;
  }

  getRoomKey(): string {
    return this.roomKey;
  }

  setRoomLocked(locked: boolean): void {
    if (this.role !== "tutor") return;
    this.roomLocked = locked;
    this.sendToPeers({ type: "room_lock_change", locked });
  }

  private emitRemoteFeeds() {
    this.callbacks.onRemoteStreamsChange?.(Array.from(this.remoteFeeds.values()));
  }

  private emitStatus(detail?: string) {
    if (this.destroyed) return;
    if (this.p2pReady && this.localReady) {
      this.callbacks.onStatusChange("connected", detail, "hybrid");
    } else if (this.p2pReady) {
      this.callbacks.onStatusChange("connected", detail, "p2p");
    } else if (this.localReady) {
      this.callbacks.onStatusChange("connected", detail, "local");
    }
  }

  private handleIncoming(packet: LivePacket, fromPeerId?: string) {
    if (this.destroyed) return;

    if (packet.type === "board_patch") {
      if (this.seenPacketIds.has(packet.packetId)) return;
      this.seenPacketIds.add(packet.packetId);
      if (this.seenPacketIds.size > 100) {
        const first = this.seenPacketIds.values().next().value;
        if (first) this.seenPacketIds.delete(first);
      }
    }
    if (packet.type === "chat_message") {
      if (this.seenPacketIds.has(packet.message.id)) return;
      this.seenPacketIds.add(packet.message.id);
    }
    if (packet.type === "hand_raise") {
      if (this.seenPacketIds.has(packet.id)) return;
      this.seenPacketIds.add(packet.id);
    }

    // Host-side cryptographic key & room lock enforcement on join_announce
    if (this.role === "tutor" && packet.type === "join_announce") {
      if (normalizeRoomKey(packet.roomKey) !== this.roomKey) {
        if (fromPeerId) {
          this.sendToPeer(fromPeerId, {
            type: "auth_rejected",
            reason: "invalid_key",
          });
        }
        return;
      }
      if (this.roomLocked) {
        if (fromPeerId) {
          this.sendToPeer(fromPeerId, {
            type: "auth_rejected",
            reason: "room_locked",
          });
        }
        return;
      }
    }

    if (this.role === "student" && packet.type === "full_state") {
      this.localReady = true;
      if (this.retryTimer) {
        clearInterval(this.retryTimer);
        this.retryTimer = null;
      }
      this.emitStatus();
    }

    if (this.role === "student" && packet.type === "force_mute") {
      this.setMicrophoneMuted(true);
    }

    this.callbacks.onPacket(packet, fromPeerId);
  }

  private broadcastLocal(packet: LivePacket) {
    const channelSig = hashSecret(`${this.roomCode}:${this.roomKey}`, "bc-sig").slice(3, 11);
    const envelope = {
      senderId: this.localId,
      roomCode: this.roomCode,
      nonce: Math.random().toString(36).slice(2, 8),
      packet,
    };
    this.bc?.postMessage(envelope);
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(
          `kopru_agi_signal_${this.roomCode}_${channelSig}`,
          JSON.stringify(envelope)
        );
      }
    } catch {
      // Ignore quota errors
    }
  }

  private wireMediaCall(call: MediaConnLike, remoteLabel: string) {
    this.mediaConns.set(call.peer, call);
    call.on("stream", (rawStream: unknown) => {
      const stream = rawStream as MediaStream;
      if (!stream) return;
      this.remoteFeeds.set(call.peer, {
        peerId: call.peer,
        displayCode: remoteLabel,
        stream,
      });
      this.emitRemoteFeeds();
    });
    call.on("close", () => {
      this.mediaConns.delete(call.peer);
      this.remoteFeeds.delete(call.peer);
      this.emitRemoteFeeds();
    });
    call.on("error", () => {
      this.mediaConns.delete(call.peer);
      this.remoteFeeds.delete(call.peer);
      this.emitRemoteFeeds();
    });
  }

  /**
   * Starts in-site, camera-off WebRTC microphone audio directly inside /room.
   * No third-party conference site or external link is ever used.
   */
  async startVoice(): Promise<{ ok: true } | { ok: false; error: string }> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      return {
        ok: false,
        error: "Tarayıcınız yerleşik sesli görüşme (WebRTC mikrofon) desteklemiyor.",
      };
    }

    try {
      // Strict Child Safety: video is ALWAYS false — camera permission is never requested!
      if (!this.localAudioStream) {
        this.localAudioStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
      }

      if (this.peer && this.localAudioStream) {
        const hostPeerId = roomCodeToPeerId(this.roomCode, this.roomKey);
        if (this.role === "student") {
          const call = this.peer.call(hostPeerId, this.localAudioStream, {
            metadata: {
              roomKey: this.roomKey,
              displayCode: this.displayCode,
              role: "student",
              consentCode: this.consentCode,
            },
          });
          this.wireMediaCall(call, "Mentor");
        } else {
          // Tutor dials all already-connected P2P students so voice connects immediately
          this.guestConns.forEach((_, peerId) => {
            if (!this.mediaConns.has(peerId) && this.localAudioStream && this.peer) {
              const call = this.peer.call(peerId, this.localAudioStream, {
                metadata: {
                  roomKey: this.roomKey,
                  displayCode: this.displayCode,
                  role: "tutor",
                },
              });
              this.wireMediaCall(call, "Öğrenci");
            }
          });
        }
      }

      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error
          ? `Mikrofon izni alınamadı: ${err.message}`
          : "Mikrofon izni reddedildi. Tarayıcı izinlerinden mikrofonu açın.";
      this.callbacks.onVoiceError?.(msg);
      return { ok: false, error: msg };
    }
  }

  setMicrophoneMuted(muted: boolean): void {
    if (!this.localAudioStream) return;
    this.localAudioStream.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
  }

  stopVoice(): void {
    this.mediaConns.forEach((call) => call.close());
    this.mediaConns.clear();
    this.remoteFeeds.clear();
    this.emitRemoteFeeds();
    if (this.localAudioStream) {
      this.localAudioStream.getTracks().forEach((t) => t.stop());
      this.localAudioStream = null;
    }
  }

  async connect(
    displayCode: string,
    authMeta?: { accountId?: string; consentCode?: string }
  ): Promise<void> {
    this.displayCode = displayCode;
    this.accountId = authMeta?.accountId ?? "";
    this.consentCode = authMeta?.consentCode ?? "";
    this.callbacks.onStatusChange("connecting");

    const channelSig = hashSecret(`${this.roomCode}:${this.roomKey}`, "bc-sig").slice(3, 11);

    // 1. Key-scoped same-browser transport (BroadcastChannel + storage mirror)
    if (typeof window !== "undefined") {
      if ("BroadcastChannel" in window) {
        this.bc = new BroadcastChannel(`kopru-agi-bc-${this.roomCode}-${channelSig}`);
        this.bc.onmessage = (event: MessageEvent) => {
          const envelope = event.data as {
            senderId?: string;
            packet?: LivePacket;
          };
          if (!envelope || envelope.senderId === this.localId || !envelope.packet) {
            return;
          }
          this.handleIncoming(envelope.packet, envelope.senderId);
        };
      }

      const signalKey = `kopru_agi_signal_${this.roomCode}_${channelSig}`;
      this.storageListener = (e: StorageEvent) => {
        if (e.key !== signalKey || !e.newValue) return;
        try {
          const envelope = JSON.parse(e.newValue) as {
            senderId?: string;
            packet?: LivePacket;
          };
          if (!envelope || envelope.senderId === this.localId || !envelope.packet) {
            return;
          }
          this.handleIncoming(envelope.packet, envelope.senderId);
        } catch {
          // Ignore malformed signal
        }
      };
      window.addEventListener("storage", this.storageListener);
    }

    if (this.role === "tutor") {
      this.localReady = true;
      this.emitStatus();
    } else {
      const sendLocalAnnounce = () => {
        if (this.destroyed) return;
        this.broadcastLocal({
          type: "join_announce",
          peerId: this.localId,
          displayCode,
          role: "student",
          roomKey: this.roomKey,
          accountId: this.accountId,
          consentCode: this.consentCode,
        });
      };
      sendLocalAnnounce();
      let attempts = 0;
      this.retryTimer = setInterval(() => {
        attempts += 1;
        if (this.localReady || this.p2pReady || attempts > 8 || this.destroyed) {
          if (this.retryTimer) {
            clearInterval(this.retryTimer);
            this.retryTimer = null;
          }
          return;
        }
        sendLocalAnnounce();
      }, 1200);
    }

    // 2. Establish cross-device WebRTC DataChannel & MediaConnection via PeerJS
    try {
      const peerModule = await import("peerjs");
      const PeerCtor = peerModule.default as unknown as new (
        id?: string,
        opts?: Record<string, unknown>
      ) => PeerLike;

      if (this.destroyed) return;

      const hostPeerId = roomCodeToPeerId(this.roomCode, this.roomKey);

      if (this.role === "tutor") {
        const peer = new PeerCtor(hostPeerId, PEER_CONFIG);
        this.peer = peer;

        peer.on("open", () => {
          if (this.destroyed) return;
          this.p2pReady = true;
          this.emitStatus();
        });

        peer.on("connection", (rawConn: unknown) => {
          const conn = rawConn as DataConnLike;
          if (this.roomLocked) {
            conn.on("open", () => {
              conn.send({
                type: "auth_rejected",
                reason: "room_locked",
              } satisfies LivePacket);
              setTimeout(() => conn.close(), 250);
            });
            return;
          }
          if (this.guestConns.size >= MAX_STUDENTS_PER_GROUP) {
            conn.on("open", () => {
              conn.send({ type: "room_full" } satisfies LivePacket);
              setTimeout(() => conn.close(), 250);
            });
            return;
          }

          conn.on("open", () => {
            this.guestConns.set(conn.peer, conn);
          });

          conn.on("data", (rawData: unknown) => {
            const packet = rawData as LivePacket;
            if (!packet || typeof packet !== "object") return;
            this.handleIncoming(packet, conn.peer);
            if (
              packet.type === "board_patch" ||
              packet.type === "chat_message" ||
              packet.type === "hand_raise"
            ) {
              this.sendToPeers(packet, conn.peer);
            }
          });

          conn.on("close", () => {
            this.guestConns.delete(conn.peer);
            this.mediaConns.get(conn.peer)?.close();
            this.mediaConns.delete(conn.peer);
            this.remoteFeeds.delete(conn.peer);
            this.emitRemoteFeeds();
            this.callbacks.onPeerDisconnected?.(conn.peer);
          });
        });

        // Incoming WebRTC Voice Call Handler (Enforces cryptographic roomKey + roomLocked!)
        peer.on("call", (rawCall: unknown) => {
          const call = rawCall as MediaConnLike;
          const incomingKey = normalizeRoomKey(call.metadata?.roomKey ?? "");
          if (incomingKey !== this.roomKey || this.roomLocked) {
            call.close();
            return;
          }
          call.answer(this.localAudioStream ?? undefined);
          this.wireMediaCall(call, call.metadata?.displayCode ?? "Öğrenci");
        });

        peer.on("error", () => {
          this.localReady = true;
          this.emitStatus();
        });
      } else {
        const peer = new PeerCtor(undefined, PEER_CONFIG);
        this.peer = peer;

        peer.on("open", (myId: unknown) => {
          if (this.destroyed) return;
          const peerIdStr = String(myId || this.localId);
          const conn = peer.connect(hostPeerId, { reliable: true });
          this.hostConn = conn;

          conn.on("open", () => {
            if (this.destroyed) return;
            this.p2pReady = true;
            this.emitStatus();
            conn.send({
              type: "join_announce",
              peerId: peerIdStr,
              displayCode,
              role: "student",
              roomKey: this.roomKey,
              accountId: this.accountId,
              consentCode: this.consentCode,
            } satisfies LivePacket);
          });

          conn.on("data", (rawData: unknown) => {
            const packet = rawData as LivePacket;
            if (!packet || typeof packet !== "object") return;
            this.handleIncoming(packet, hostPeerId);
          });

          conn.on("close", () => {
            this.p2pReady = false;
            if (!this.localReady && !this.destroyed) {
              this.callbacks.onStatusChange(
                "error",
                "Bağlantı kesildi veya oda anahtarı geçersiz / kilitli."
              );
            }
          });
        });

        // Accept incoming voice call ONLY from verified room host with matching roomKey
        peer.on("call", (rawCall: unknown) => {
          const call = rawCall as MediaConnLike;
          if (normalizeRoomKey(call.metadata?.roomKey ?? "") !== this.roomKey) {
            call.close();
            return;
          }
          call.answer(this.localAudioStream ?? undefined);
          this.wireMediaCall(call, call.metadata?.displayCode ?? "Mentor");
        });

        peer.on("error", () => {
          if (this.localReady) {
            this.emitStatus();
          }
        });
      }
    } catch {
      if (this.role === "tutor") {
        this.localReady = true;
        this.emitStatus();
      }
    }
  }

  sendToPeer(peerId: string, packet: LivePacket): void {
    const conn = this.guestConns.get(peerId);
    if (conn && conn.open) {
      conn.send(packet);
    }
    this.broadcastLocal(packet);
  }

  sendToPeers(packet: LivePacket, excludePeerId?: string): void {
    if (this.role === "tutor") {
      this.guestConns.forEach((conn, id) => {
        if (id !== excludePeerId && conn.open) {
          conn.send(packet);
        }
      });
    } else if (this.hostConn && this.hostConn.open) {
      this.hostConn.send(packet);
    }
    this.broadcastLocal(packet);
  }

  destroy(): void {
    this.destroyed = true;
    this.stopVoice();
    if (this.retryTimer) {
      clearInterval(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.storageListener && typeof window !== "undefined") {
      window.removeEventListener("storage", this.storageListener);
      this.storageListener = null;
    }
    this.guestConns.forEach((conn) => conn.close());
    this.guestConns.clear();
    this.hostConn?.close();
    this.hostConn = null;
    this.peer?.destroy();
    this.peer = null;
    this.bc?.close();
    this.bc = null;
  }
}
