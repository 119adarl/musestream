/**
 * =============================================================================
 * EMAIL TEMPLATES — Localized transactional email content
 * =============================================================================
 *
 * Templates for:
 *   1. Email verification (account creation magic link)
 *   2. Password reset
 *
 * Locales: en, es, fr
 *
 * Design:
 *   - Inline CSS for maximum email client compatibility
 *   - Responsive single-column layout (< 600px)
 *   - Preheader text for inbox preview
 *   - Plain-text fallback for every template
 *   - Brand-consistent with MuseStream design system
 *
 * All templates are pure functions with zero dependencies.
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type EmailLocale = "en" | "es" | "fr";

export interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export interface VerificationTemplateParams {
  locale: EmailLocale;
  recipientName?: string;
  verifyUrl: string;
  expiresInHours: number;
}

export interface PasswordResetTemplateParams {
  locale: EmailLocale;
  recipientName?: string;
  resetUrl: string;
  expiresInMinutes: number;
  ipAddress?: string;
}

// =============================================================================
// LOCALIZED STRINGS
// =============================================================================

const L = {
  en: {
    verification: {
      subject: "Verify your MuseStream email",
      preheader: "Click the link to verify your email address",
      heading: "Verify your email",
      greeting: (name?: string) => name ? `Hi ${name},` : "Hi there,",
      body: "Thanks for signing up for MuseStream! Please verify your email address by clicking the button below.",
      button: "Verify Email Address",
      expiry: (hours: number) => `This link expires in ${hours} hour${hours !== 1 ? "s" : ""}.`,
      ignore: "If you didn't create an account, you can safely ignore this email.",
      noClick: "If the button doesn't work, copy and paste this link into your browser:",
    },
    reset: {
      subject: "Reset your MuseStream password",
      preheader: "You requested a password reset",
      heading: "Reset your password",
      greeting: (name?: string) => name ? `Hi ${name},` : "Hi there,",
      body: "We received a request to reset your MuseStream password. Click the button below to choose a new one.",
      button: "Reset Password",
      expiry: (min: number) => `This link expires in ${min} minute${min !== 1 ? "s" : ""}. After that, you'll need to request a new one.`,
      ignore: "If you didn't request a password reset, you can safely ignore this email. Your password will not be changed.",
      security: (ip?: string) => ip ? `This request was made from IP address ${ip}.` : "",
      noClick: "If the button doesn't work, copy and paste this link into your browser:",
    },
    footer: "© {year} MuseStream. All rights reserved.",
  },
  es: {
    verification: {
      subject: "Verifica tu correo de MuseStream",
      preheader: "Haz clic en el enlace para verificar tu correo",
      heading: "Verifica tu correo",
      greeting: (name?: string) => name ? `Hola ${name},` : "Hola,",
      body: "¡Gracias por registrarte en MuseStream! Verifica tu dirección de correo haciendo clic en el botón de abajo.",
      button: "Verificar correo",
      expiry: (hours: number) => `Este enlace expira en ${hours} hora${hours !== 1 ? "s" : ""}.`,
      ignore: "Si no creaste una cuenta, puedes ignorar este correo.",
      noClick: "Si el botón no funciona, copia y pega este enlace en tu navegador:",
    },
    reset: {
      subject: "Restablece tu contraseña de MuseStream",
      preheader: "Solicitaste restablecer tu contraseña",
      heading: "Restablece tu contraseña",
      greeting: (name?: string) => name ? `Hola ${name},` : "Hola,",
      body: "Recibimos una solicitud para restablecer tu contraseña de MuseStream. Haz clic en el botón de abajo para elegir una nueva.",
      button: "Restablecer contraseña",
      expiry: (min: number) => `Este enlace expira en ${min} minuto${min !== 1 ? "s" : ""}. Después, deberás solicitar uno nuevo.`,
      ignore: "Si no solicitaste restablecer tu contraseña, puedes ignorar este correo. Tu contraseña no será modificada.",
      security: (ip?: string) => ip ? `Esta solicitud se realizó desde la dirección IP ${ip}.` : "",
      noClick: "Si el botón no funciona, copia y pega este enlace en tu navegador:",
    },
    footer: "© {year} MuseStream. Todos los derechos reservados.",
  },
  fr: {
    verification: {
      subject: "Vérifiez votre email MuseStream",
      preheader: "Cliquez sur le lien pour vérifier votre adresse",
      heading: "Vérifiez votre email",
      greeting: (name?: string) => name ? `Bonjour ${name},` : "Bonjour,",
      body: "Merci de vous être inscrit sur MuseStream ! Veuillez vérifier votre adresse email en cliquant sur le bouton ci-dessous.",
      button: "Vérifier l'adresse email",
      expiry: (hours: number) => `Ce lien expire dans ${hours} heure${hours !== 1 ? "s" : ""}.`,
      ignore: "Si vous n'avez pas créé de compte, vous pouvez ignorer cet email.",
      noClick: "Si le bouton ne fonctionne pas, copiez et collez ce lien dans votre navigateur :",
    },
    reset: {
      subject: "Réinitialisez votre mot de passe MuseStream",
      preheader: "Vous avez demandé une réinitialisation de mot de passe",
      heading: "Réinitialisez votre mot de passe",
      greeting: (name?: string) => name ? `Bonjour ${name},` : "Bonjour,",
      body: "Nous avons reçu une demande de réinitialisation de votre mot de passe MuseStream. Cliquez sur le bouton ci-dessous pour en choisir un nouveau.",
      button: "Réinitialiser le mot de passe",
      expiry: (min: number) => `Ce lien expire dans ${min} minute${min !== 1 ? "s" : ""}. Après cela, vous devrez en demander un nouveau.`,
      ignore: "Si vous n'avez pas demandé de réinitialisation, vous pouvez ignorer cet email. Votre mot de passe ne sera pas modifié.",
      security: (ip?: string) => ip ? `Cette demande a été faite depuis l'adresse IP ${ip}.` : "",
      noClick: "Si le bouton ne fonctionne pas, copiez et collez ce lien dans votre navigateur :",
    },
    footer: "© {year} MuseStream. Tous droits réservés.",
  },
} as const;

// =============================================================================
// SHARED HTML LAYOUT
// =============================================================================

const BRAND_COLOR = "#8B4513";
const BRAND_NAME = "MuseStream";

function htmlLayout(params: {
  preheader: string;
  heading: string;
  body: string;
  footer: string;
}): string {
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<title>${BRAND_NAME}</title>
</head>
<body style="margin:0;padding:0;background-color:#f5f1eb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
<!-- Preheader (hidden preview text) -->
<div style="display:none;font-size:1px;color:#f5f1eb;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
  ${params.preheader}
</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f5f1eb;">
<tr><td align="center" style="padding:40px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);">
    <!-- Header -->
    <tr><td style="background-color:${BRAND_COLOR};padding:28px 32px;text-align:center;">
      <span style="color:#ffffff;font-size:22px;font-weight:700;letter-spacing:0.5px;">${BRAND_NAME}</span>
    </td></tr>
    <!-- Content -->
    <tr><td style="padding:36px 32px 24px;">
      <h1 style="margin:0 0 20px;font-size:24px;font-weight:700;color:#1a1a1a;line-height:1.3;">${params.heading}</h1>
      ${params.body}
    </td></tr>
    <!-- Footer -->
    <tr><td style="padding:20px 32px 28px;border-top:1px solid #eee;">
      <p style="margin:0;font-size:12px;color:#999;text-align:center;line-height:1.5;">
        ${params.footer.replace("{year}", String(year))}
      </p>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
}

function ctaButton(url: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;">
<tr><td align="center" style="border-radius:8px;background-color:${BRAND_COLOR};">
  <a href="${escapeHtml(url)}" target="_blank" rel="noopener" style="display:inline-block;padding:14px 36px;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
    ${label}
  </a>
</td></tr>
</table>`;
}

function paragraph(text: string, style?: string): string {
  return `<p style="margin:0 0 16px;font-size:15px;color:#333;line-height:1.6;${style || ""}">${text}</p>`;
}

function smallText(text: string): string {
  return `<p style="margin:0 0 12px;font-size:13px;color:#888;line-height:1.5;">${text}</p>`;
}

function urlFallback(label: string, url: string): string {
  return `<p style="margin:16px 0 0;font-size:12px;color:#999;line-height:1.5;word-break:break-all;">
  ${label}<br>
  <a href="${escapeHtml(url)}" style="color:${BRAND_COLOR};">${escapeHtml(url)}</a>
</p>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// =============================================================================
// TEMPLATE: EMAIL VERIFICATION
// =============================================================================

export function verificationEmail(params: VerificationTemplateParams): EmailTemplate {
  const strings = L[params.locale]?.verification ?? L.en.verification;
  const footer = L[params.locale]?.footer ?? L.en.footer;

  // Escape user-provided name for HTML context
  const safeName = params.recipientName
    ? escapeHtml(params.recipientName)
    : undefined;

  const html = htmlLayout({
    preheader: strings.preheader,
    heading: strings.heading,
    body: [
      paragraph(strings.greeting(safeName)),
      paragraph(strings.body),
      ctaButton(params.verifyUrl, escapeHtml(strings.button)),
      smallText(strings.expiry(params.expiresInHours)),
      smallText(strings.ignore),
      urlFallback(strings.noClick, params.verifyUrl),
    ].join("\n"),
    footer,
  });

  const text = [
    strings.greeting(params.recipientName),
    "",
    strings.body,
    "",
    `${strings.button}: ${params.verifyUrl}`,
    "",
    strings.expiry(params.expiresInHours),
    "",
    strings.ignore,
  ].join("\n");

  return {
    subject: strings.subject,
    html,
    text,
  };
}

// =============================================================================
// TEMPLATE: PASSWORD RESET
// =============================================================================

export function passwordResetEmail(params: PasswordResetTemplateParams): EmailTemplate {
  const strings = L[params.locale]?.reset ?? L.en.reset;
  const footer = L[params.locale]?.footer ?? L.en.footer;

  // Escape user-provided name for HTML context
  const safeName = params.recipientName
    ? escapeHtml(params.recipientName)
    : undefined;

  const securityNote = strings.security(params.ipAddress);

  const html = htmlLayout({
    preheader: strings.preheader,
    heading: strings.heading,
    body: [
      paragraph(strings.greeting(safeName)),
      paragraph(strings.body),
      ctaButton(params.resetUrl, escapeHtml(strings.button)),
      smallText(strings.expiry(params.expiresInMinutes)),
      smallText(strings.ignore),
      securityNote ? smallText(securityNote) : "",
      urlFallback(strings.noClick, params.resetUrl),
    ].filter(Boolean).join("\n"),
    footer,
  });

  const text = [
    strings.greeting(params.recipientName),
    "",
    strings.body,
    "",
    `${strings.button}: ${params.resetUrl}`,
    "",
    strings.expiry(params.expiresInMinutes),
    "",
    strings.ignore,
    securityNote ? `\n${securityNote}` : "",
  ].filter(Boolean).join("\n");

  return {
    subject: strings.subject,
    html,
    text,
  };
}

// =============================================================================
// EXPORTS FOR TESTING
// =============================================================================

export const SUPPORTED_LOCALES: EmailLocale[] = ["en", "es", "fr"];
export { L as localeStrings };
