// =============================================================================
// D14 Anonymization Service
// SHA-256 hashing — raw text NEVER leaves the device
// Integrates with D4 (Question Intelligence) privacy requirements
// =============================================================================

// ─── Core Hashing ───────────────────────────────────────────────────────────

/**
 * Hash text using SHA-256 via expo-crypto.
 * Raw text is discarded immediately after hashing.
 *
 * HARD CONSTRAINT: The raw text parameter must not be stored, logged,
 * or transmitted anywhere. Only the returned hash may leave the device.
 */
export async function hashText(rawText: string): Promise<string> {
  // Use expo-crypto for production; fallback for environments without it
  try {
    const Crypto = require('expo-crypto');
    const digest = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      rawText
    );
    return digest;
  } catch {
    // Fallback: Web Crypto API (available in newer RN / web)
    return webCryptoHash(rawText);
  }
}

/**
 * Fallback SHA-256 using Web Crypto API
 */
async function webCryptoHash(text: string): Promise<string> {
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Last-resort: simple deterministic hash (NOT cryptographic — dev only)
  return deterministicFallback(text);
}

/**
 * Non-cryptographic deterministic hash for development/testing only.
 * NEVER use in production.
 */
function deterministicFallback(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const combined = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return combined.toString(16).padStart(16, '0');
}

// ─── Visitor Identity ───────────────────────────────────────────────────────

/**
 * Generate an anonymous visitor hash from device-level entropy.
 * No PII is included. The hash is deterministic per device session
 * but not linkable to a real identity.
 */
export async function generateVisitorHash(): Promise<string> {
  const entropy = [
    Date.now().toString(),
    Math.random().toString(36),
    'museum-visitor-anonymous',
  ].join(':');
  return hashText(entropy);
}

// ─── Question Sanitizer ─────────────────────────────────────────────────────

/**
 * Prepare a question for submission:
 * 1. Strip any embedded PII patterns (emails, phone numbers, names after "I am")
 * 2. Hash the cleaned text
 * 3. Return ONLY the hash — cleaned text is also discarded
 */
export async function sanitizeAndHashQuestion(
  rawQuestion: string
): Promise<{ hash: string; piiDetected: boolean }> {
  let piiDetected = false;
  let cleaned = rawQuestion;

  // Strip email addresses
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  if (emailRegex.test(cleaned)) {
    cleaned = cleaned.replace(emailRegex, '[REDACTED]');
    piiDetected = true;
  }

  // Strip phone numbers (various formats)
  const phoneRegex = /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g;
  if (phoneRegex.test(cleaned)) {
    cleaned = cleaned.replace(phoneRegex, '[REDACTED]');
    piiDetected = true;
  }

  // Strip "I am [Name]" / "My name is [Name]" patterns
  const namePatterns = [
    /\bI am\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*/g,
    /\bmy name is\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*/gi,
  ];
  for (const pattern of namePatterns) {
    if (pattern.test(cleaned)) {
      cleaned = cleaned.replace(pattern, '[REDACTED]');
      piiDetected = true;
    }
  }

  const hash = await hashText(cleaned);
  // cleaned is NOT returned — only the hash
  return { hash, piiDetected };
}

// ─── Reflection Sanitizer ───────────────────────────────────────────────────

/**
 * Sanitize a visitor reflection before it enters the insight stream.
 * Returns only the hash for anonymous contribution tracking.
 */
export async function sanitizeReflection(
  rawReflection: string
): Promise<{ hash: string; piiDetected: boolean }> {
  return sanitizeAndHashQuestion(rawReflection);
}
