"use client";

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
      allowStudentDraw: boolean;
      participants: RoomParticipant[];
      chat: LiveChatMessage[];
    }
  | {
      type: "board_patch";
      snapshot: BoardSnapshot;
    }
  | {
      type: "chat_message";
      message: LiveChatMessage;
    }
  | {
      type: "question_change";
      questionId: number;
    }
  | {
      type: "permission_change";
      allowStudentDraw: boolean;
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
  onStatusChange: (status: "idle" | "connecting" | "connected" | "error", detail?: string) => void;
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

/**
 * Hybrid WebRTC (PeerJS P2P) + same-browser BroadcastChannel transport.
 * Works 100% statically on GitHub Pages with zero backend servers.
 */
export class LiveRoomTransport {
  private peer: PeerLike | null = null;
  private hostConn: DataConnLike | null = null;
  private guestConns = new Map<string, DataConnLike>();
  private bc: BroadcastChannel | null = null;
  private localId: string;
  private role: "tutor" | "student";
  private roomCode: string;
  private callbacks: LiveSessionCallbacks;
  private destroyed = false;

  constructor(
    role: "tutor" | "student",
    roomCode: string,
    callbacks: LiveSessionCallbacks
  ) {
    this.role = role;
    this.roomCode = normalizeRoomCode(roomCode);
    this.callbacks = callbacks;
    this.localId = `${role}-${Math.random().toString(36).slice(2, 8)}`;
  }

  getLocalPeerId(): string {
    return this.peer?.id || this.localId;
  }

  getConnectedGuestCount(): number {
    return this.guestConns.size;
  }

  async connect(displayCode: string): Promise<void> {
    this.callbacks.onStatusChange("connecting");

    // 1. Always attach same-browser BroadcastChannel for instant local/multi-tab demo sync
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      this.bc = new BroadcastChannel(`kopru-agi-bc-${this.roomCode}`);
      this.bc.onmessage = (event: MessageEvent) => {
        const envelope = event.data as { senderId?: string; packet?: LivePacket };
        if (!envelope || envelope.senderId === this.localId || !envelope.packet) {
          return;
        }
        this.callbacks.onPacket(envelope.packet, envelope.senderId);
      };
    }

    // 2. Establish WebRTC P2P DataChannel via PeerJS for cross-device live lessons
    try {
      const peerModule = await import("peerjs");
      const PeerCtor = peerModule.default as unknown as new (
        id?: string,
        opts?: Record<string, unknown>
      ) => PeerLike;

      if (this.destroyed) return;

      const hostPeerId = roomCodeToPeerId(this.roomCode);

      if (this.role === "tutor") {
        const peer = new PeerCtor(hostPeerId, { debug: 0 });
        this.peer = peer;

        peer.on("open", () => {
          if (this.destroyed) return;
          this.callbacks.onStatusChange("connected");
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
            this.callbacks.onPacket(packet, conn.peer);
            // Relay board/chat updates to other students in the 1:3 small group
            if (packet.type === "board_patch" || packet.type === "chat_message") {
              this.sendToPeers(packet, conn.peer);
            }
          });

          conn.on("close", () => {
            this.guestConns.delete(conn.peer);
            this.callbacks.onPeerDisconnected?.(conn.peer);
          });
        });

        peer.on("error", (err: unknown) => {
          const errObj = err as { type?: string; message?: string };
          if (errObj?.type === "unavailable-id") {
            this.callbacks.onStatusChange(
              "error",
              "Bu oda kodu zaten aktif. Yeni bir oda kodu oluşturun."
            );
          } else {
            // Keep BroadcastChannel active as resilient local fallback
            this.callbacks.onStatusChange(
              "connected",
              "Yerel sekme senkronizasyonu aktif (WebRTC sinyal sunucusu erişilemedi)."
            );
          }
        });
      } else {
        const peer = new PeerCtor(undefined, { debug: 0 });
        this.peer = peer;

        peer.on("open", (myId: unknown) => {
          if (this.destroyed) return;
          const peerIdStr = String(myId || this.localId);
          const conn = peer.connect(hostPeerId, { reliable: true });
          this.hostConn = conn;

          conn.on("open", () => {
            if (this.destroyed) return;
            this.callbacks.onStatusChange("connected");
            const announce: LivePacket = {
              type: "join_announce",
              peerId: peerIdStr,
              displayCode,
              role: "student",
            };
            conn.send(announce);
          });

          conn.on("data", (rawData: unknown) => {
            const packet = rawData as LivePacket;
            if (!packet || typeof packet !== "object") return;
            this.callbacks.onPacket(packet, hostPeerId);
          });

          conn.on("close", () => {
            if (!this.destroyed) {
              this.callbacks.onStatusChange("error", "Mentor oturumu kapattı.");
            }
          });
        });

        peer.on("error", () => {
          // Announce via same-browser BroadcastChannel fallback if testing locally
          this.callbacks.onStatusChange("connected");
          this.bc?.postMessage({
            senderId: this.localId,
            packet: {
              type: "join_announce",
              peerId: this.localId,
              displayCode,
              role: "student",
            } satisfies LivePacket,
          });
        });

        // Also announce on BroadcastChannel for instant multi-tab local testing
        setTimeout(() => {
          if (!this.destroyed) {
            this.bc?.postMessage({
              senderId: this.localId,
              packet: {
                type: "join_announce",
                peerId: this.localId,
                displayCode,
                role: "student",
              } satisfies LivePacket,
            });
          }
        }, 300);
      }
    } catch {
      this.callbacks.onStatusChange("connected");
    }
  }

  sendToPeer(peerId: string, packet: LivePacket): void {
    const conn = this.guestConns.get(peerId);
    if (conn && conn.open) {
      conn.send(packet);
    }
    this.bc?.postMessage({ senderId: this.localId, packet });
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
    this.bc?.postMessage({ senderId: this.localId, packet });
  }

  destroy(): void {
    this.destroyed = true;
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
