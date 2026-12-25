"use client";

import { hashSecret } from "./authCrypto";

const EMAILJS_RUNTIME_KEY = "kopru_agi_emailjs_cfg_v1";
const EMAILJS_SEND_URL = "https://api.emailjs.com/api/v1.0/email/send";
const OTP_SALT = "guardian-email-otp-v2";

// Public client-side EmailJS identifiers for Bridge Network guardian OTP delivery.
// (EmailJS Public Key is designed for browser-side use; no private key or SMTP password is stored.)
const DEFAULT_EMAILJS_CONFIG = {
  serviceId: "service_tvodaix",
  templateId: "template_nyw2sdn",
  publicKey: "Q17svSeYrN3DQH3mf",
};

export interface EmailJsConfig {
  serviceId: string;
  templateId: string;
  publicKey: string;
  source: "env" | "runtime" | "default" | "none";
}

export function getEmailJsConfig(): EmailJsConfig {
  const envService = (process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID ?? "").trim();
  const envTemplate = (process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID ?? "").trim();
  const envKey = (process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY ?? "").trim();

  if (envService && envTemplate && envKey) {
    return {
      serviceId: envService,
      templateId: envTemplate,
      publicKey: envKey,
      source: "env",
    };
  }

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(EMAILJS_RUNTIME_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<EmailJsConfig>;
        if (
          parsed.serviceId?.trim() &&
          parsed.templateId?.trim() &&
          parsed.publicKey?.trim()
        ) {
          return {
            serviceId: parsed.serviceId.trim(),
            templateId: parsed.templateId.trim(),
            publicKey: parsed.publicKey.trim(),
            source: "runtime",
          };
        }
      }
    } catch {
      // Ignore malformed config
    }
  }

  if (
    DEFAULT_EMAILJS_CONFIG.serviceId &&
    DEFAULT_EMAILJS_CONFIG.templateId &&
    DEFAULT_EMAILJS_CONFIG.publicKey
  ) {
    return {
      ...DEFAULT_EMAILJS_CONFIG,
      source: "default",
    };
  }

  return { serviceId: "", templateId: "", publicKey: "", source: "none" };
}

export function saveEmailJsRuntimeConfig(
  serviceId: string,
  templateId: string,
  publicKey: string
): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    EMAILJS_RUNTIME_KEY,
    JSON.stringify({
      serviceId: serviceId.trim(),
      templateId: templateId.trim(),
      publicKey: publicKey.trim(),
    })
  );
}

export function clearEmailJsRuntimeConfig(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(EMAILJS_RUNTIME_KEY);
}

export function isValidEmail(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.trim());
}

export function maskEmailAddress(email: string): string {
  const trimmed = email.trim();
  const [local, domain] = trimmed.split("@");
  if (!local || !domain) return "***@***";
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

function generateCryptoSixDigitOtp(): string {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function hashGuardianOtp(otp: string): string {
  return hashSecret(otp.trim(), OTP_SALT);
}

export function verifyGuardianOtpChallenge(
  enteredOtp: string,
  expectedHash: string,
  expiresAtIso: string
): { valid: true } | { valid: false; reason: "expired" | "mismatch" } {
  if (Date.now() > new Date(expiresAtIso).getTime()) {
    return { valid: false, reason: "expired" };
  }
  const clean = enteredOtp.trim();
  if (!/^\d{6}$/.test(clean) || hashGuardianOtp(clean) !== expectedHash) {
    return { valid: false, reason: "mismatch" };
  }
  return { valid: true };
}

export type SendGuardianOtpResult =
  | {
      ok: true;
      otpHash: string;
      maskedEmail: string;
      expiresAt: string;
    }
  | {
      ok: false;
      code: "not_configured" | "invalid_email" | "provider_error";
      error: string;
    };

/**
 * Sends a real 6-digit verification code to the guardian's email inbox via EmailJS REST API.
 * Plaintext OTP is NEVER returned to the caller — only its one-way hash is returned so the
 * code cannot be read on screen and must come from the guardian's real email inbox.
 * Plaintext guardian email is NEVER persisted to any database (Zero-PII).
 */
export async function sendGuardianOtpEmail(params: {
  guardianEmail: string;
  grade: string;
}): Promise<SendGuardianOtpResult> {
  const cleanEmail = params.guardianEmail.trim();
  if (!isValidEmail(cleanEmail)) {
    return {
      ok: false,
      code: "invalid_email",
      error: "Lütfen geçerli bir veli e-posta adresi girin (örn. veli@gmail.com).",
    };
  }

  const cfg = getEmailJsConfig();
  if (cfg.source === "none") {
    return {
      ok: false,
      code: "not_configured",
      error:
        "Gerçek e-posta gönderim servisi (EmailJS) henüz bağlanmadı. Aşağıdaki 'E-posta Servisini Bağla' butonundan ücretsiz kurulumu 1 dakikada tamamlayın.",
    };
  }

  const otpCode = generateCryptoSixDigitOtp();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  try {
    const response = await fetch(EMAILJS_SEND_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        service_id: cfg.serviceId,
        template_id: cfg.templateId,
        user_id: cfg.publicKey,
        template_params: {
          to_email: cleanEmail,
          email: cleanEmail,
          otp_code: otpCode,
          passcode: otpCode,
          grade: params.grade,
          expires_minutes: "10",
          app_name: "Köprü Ağı (Bridge Network)",
          message: `Köprü Ağı ücretsiz lise matematik akran mentorluğu platformuna çocuğunuzun anonim öğrenci kodu (STD-XX) ile kaydı için tek kullanımlık 6 haneli veli onay kodunuz: ${otpCode}. Bu kod 10 dakika geçerlidir. Öğrenci ve veli ad-soyadı platformda kesinlikle saklanmaz (KVKK uyumlu Zero-PII).`,
        },
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return {
        ok: false,
        code: "provider_error",
        error: `E-posta gönderilemedi (EmailJS HTTP ${response.status}): ${
          detail || "Service ID, Template ID veya Public Key bilgilerini kontrol edin."
        }`,
      };
    }

    return {
      ok: true,
      otpHash: hashGuardianOtp(otpCode),
      maskedEmail: maskEmailAddress(cleanEmail),
      expiresAt,
    };
  } catch (err) {
    return {
      ok: false,
      code: "provider_error",
      error:
        err instanceof Error
          ? `E-posta sunucusuna bağlanılamadı: ${err.message}`
          : "E-posta gönderilirken ağ hatası oluştu.",
    };
  }
}
