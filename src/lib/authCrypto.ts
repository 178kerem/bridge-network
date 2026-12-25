/**
 * Lightweight deterministic client-side password & consent hashing utilities.
 * Ensures zero plaintext passwords or guardian PII are stored in browser DB or PostgreSQL.
 */

export function hashSecret(raw: string, salt = "kopru-agi-v2"): string {
  const input = `${salt}:${raw.trim()}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `h2_${(h2 >>> 0).toString(16).padStart(8, "0")}${(h1 >>> 0)
    .toString(16)
    .padStart(8, "0")}`;
}

export function generateSixDigitOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function createGuardianProofHash(contactSeed: string, otp: string): string {
  const digest = hashSecret(`${contactSeed}|${otp}|${Date.now()}`, "guardian-proof");
  return `VERIFIED-${digest.slice(3, 7).toUpperCase()} (PII Gizli)`;
}

export function generateMentorInviteCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Excludes confusing O/0/I/1
  let suffix = "";
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 6; i++) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < 6; i++) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `KOPRU-MNT-${suffix}`;
}
