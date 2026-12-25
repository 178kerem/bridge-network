"use client";

import type { QuestionItem } from "@/types";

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
}

export type LivePacket =
  | {
      type: "join_announce";
      peerId: string;
      displayCode: string;
      role: "tutor" | "student";
    }
  | {
      type: "roster_update";
      participants: RoomParticipant[];
      allowStudentDraw: boolean;
    }
  | {
      type: "full_state";
      snapshot: BoardSnapshot;
      questionId: number;
      question?: QuestionItem | null;
      allowStudentDraw: boolean;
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
      type: "room_full";
    };

export const MAX_STUDENTS_PER_GROUP = 3;

export function generateRoomCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `KOPRU-${num}`;
}

export function normalizeRoomCode(input: string): string {
  const cleaned = input.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (!cleaned) return "";
  return cleaned.startsWith("KOPRU-") ? cleaned : `KOPRU-${cleaned}`;
}

function roomCodeToPeerId(roomCode: string): string {
  return `kopru-agi-live-${roomCode.toLowerCase().replace(/[^a-z0-9-]/g, "")}`;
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
}

interface DataConnLike {
  peer: string;
  open: boolean;
  send: (data: unknown) => void;
  close: () => void;
  on: (event: string, cb: (...args: unknown[]) => void) => void;
}

interface PeerLike {
  id: string;
  on: (event: string, cb: (...args: unknown[]) => void) => void;
  connect: (id: string, opts?: Record<string, unknown>) => DataConnLike;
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
 * Hybrid WebRTC (PeerJS P2P) + same-browser BroadcastChannel + localStorage event bridge.
 * Guarantees instant sync across tabs on the same machine AND cross-device P2P over HTTPS.
 */
export class LiveRoomTransport {
  private peer: PeerLike | null = null;
  private hostConn: DataConnLike | null = null;
  private guestConns = new Map<string, DataConnLike>();
  private bc: BroadcastChannel | null = null;
  private storageListener: ((e: StorageEvent) => void) | null = null;
  private localId: string;
  private role: "tutor" | "student";
  private roomCode: string;
  private callbacks: LiveSessionCallbacks;
  private destroyed = false;
  private seenPacketIds = new Set<string>();
  private p2pReady = false;
  private localReady = false;
  private retryTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    role: "tutor" | "student",
    roomCode: string,
    callbacks: LiveSessionCallbacks
  ) {
    this.role = role;
    this.roomCode = normalizeRoomCode(roomCode);
    this.callbacks = callbacks;
    this.localId = `${role}-${Math.random().toString(36).slice(2, 9)}`;
  }

  getLocalPeerId(): string {
    return this.peer?.id || this.localId;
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
    // Deduplicate packets that may arrive via both BroadcastChannel and PeerJS in same browser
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

    if (this.role === "student" && packet.type === "full_state") {
      this.localReady = true;
      if (this.retryTimer) {
        clearInterval(this.retryTimer);
        this.retryTimer = null;
      }
      this.emitStatus();
    }

    this.callbacks.onPacket(packet, fromPeerId);
  }

  private broadcastLocal(packet: LivePacket) {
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
          `kopru_agi_signal_${this.roomCode}`,
          JSON.stringify(envelope)
        );
      }
    } catch {
      // Ignore quota errors on local signal mirror
    }
  }

  async connect(displayCode: string): Promise<void> {
    this.callbacks.onStatusChange("connecting");

    // 1. Setup instant same-browser transport (BroadcastChannel + storage event mirror)
    if (typeof window !== "undefined") {
      if ("BroadcastChannel" in window) {
        this.bc = new BroadcastChannel(`kopru-agi-bc-${this.roomCode}`);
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

      const signalKey = `kopru_agi_signal_${this.roomCode}`;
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

    // Tutor is immediately live locally so same-browser students connect instantaneously
    if (this.role === "tutor") {
      this.localReady = true;
      this.emitStatus();
    } else {
      // Student immediately announces join over local channel & retries every 1.2s until host responds
      const sendLocalAnnounce = () => {
        if (this.destroyed) return;
        this.broadcastLocal({
          type: "join_announce",
          peerId: this.localId,
          displayCode,
          role: "student",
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

    // 2. Establish cross-device WebRTC P2P DataChannel via PeerJS
    try {
      const peerModule = await import("peerjs");
      const PeerCtor = peerModule.default as unknown as new (
        id?: string,
        opts?: Record<string, unknown>
      ) => PeerLike;

      if (this.destroyed) return;

      const hostPeerId = roomCodeToPeerId(this.roomCode);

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
            this.callbacks.onPeerDisconnected?.(conn.peer);
          });
        });

        peer.on("error", () => {
          // Stay connected on local transport if signaling server is unreachable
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
              this.callbacks.onStatusChange("error", "Mentor oturumu kapattı.");
            }
          });
        });

        peer.on("error", () => {
          // If local same-browser sync already connected, do not error out!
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
