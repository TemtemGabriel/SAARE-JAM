export interface PhoneNormalizationResult {
  valid: boolean;
  e164: string;
  error?: string;
}

/**
 * Normalizes a Cameroonian or international phone number to strict E.164 format.
 * Examples accepted:
 *  - "699 12 34 56"        -> "+237699123456"
 *  - "237699123456"        -> "+237699123456"
 *  - "+237 699 123 456"    -> "+237699123456"
 *  - "00237699123456"      -> "+237699123456"
 *  - "+33 6 12 34 56 78"   -> "+33612345678"
 */
export function normalizePhoneToE164(
  raw: string,
  defaultDialCode = '+237'
): PhoneNormalizationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      e164: '',
      error: 'Veuillez saisir votre numéro de téléphone.',
    };
  }

  // Strip visual separators while preserving a leading '+'
  const compact = trimmed.replace(/[\s\-().]/g, '');

  let candidate = compact;
  if (candidate.startsWith('00')) {
    candidate = `+${candidate.slice(2)}`;
  } else if (!candidate.startsWith('+')) {
    const digitsOnly = candidate.replace(/\D/g, '');
    if (!digitsOnly) {
      return {
        valid: false,
        e164: '',
        error: 'Le numéro de téléphone saisi est invalide.',
      };
    }

    const dialDigits = defaultDialCode.replace(/\D/g, '');
    if (digitsOnly.startsWith(dialDigits) && digitsOnly.length === dialDigits.length + 9) {
      candidate = `+${digitsOnly}`;
    } else if (digitsOnly.length === 9) {
      candidate = `${defaultDialCode}${digitsOnly}`;
    } else {
      return {
        valid: false,
        e164: '',
        error:
          'Format invalide. Utilisez un numéro à 9 chiffres (ex. 6XX XXX XXX) ou un format international (ex. +33 6 12 34 56 78).',
      };
    }
  }

  // Ensure only '+' followed by digits remain
  if (!/^\+[1-9]\d{7,14}$/.test(candidate)) {
    return {
      valid: false,
      e164: '',
      error:
        'Numéro invalide. Vérifiez l’indicatif pays et le nombre de chiffres (ex. +237 6XX XXX XXX).',
    };
  }

  // Specific check for Cameroon (+237): local numbers have exactly 9 digits
  if (candidate.startsWith('+237')) {
    const local = candidate.slice(4);
    if (!/^[26]\d{8}$/.test(local)) {
      return {
        valid: false,
        e164: '',
        error:
          'Numéro camerounais invalide. Un numéro +237 doit contenir 9 chiffres commençant par 6 ou 2.',
      };
    }
  }

  return { valid: true, e164: candidate };
}

/**
 * Formats an E.164 phone number for human-friendly display.
 */
export function formatE164Phone(e164: string): string {
  const digits = e164.replace(/\D/g, '');
  if (digits.startsWith('237') && digits.length === 12) {
    const local = digits.slice(3);
    return `+237 ${local.slice(0, 3)} ${local.slice(3, 5)} ${local.slice(5, 7)} ${local.slice(7, 9)}`;
  }
  return e164.startsWith('+') ? e164 : `+${digits}`;
}

/**
 * Sanitizes an SMS OTP input down to digits only (max 6 chars).
 */
export function sanitizeOtpInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 6);
}

/**
 * Validates that an SMS verification code contains exactly 6 digits.
 */
export function validateOtpCode(raw: string): { valid: boolean; code: string; error?: string } {
  const code = sanitizeOtpInput(raw);
  if (code.length !== 6) {
    return {
      valid: false,
      code,
      error: 'Veuillez saisir le code de vérification à 6 chiffres reçu par SMS.',
    };
  }
  return { valid: true, code };
}

/**
 * Formats the resend countdown timer in seconds.
 */
export function formatResendCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${safe}s`;
}
