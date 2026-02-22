"use client";

/**
 * =============================================================================
 * MUSEUM REQUEST FORM — "Request this museum" flow
 * =============================================================================
 *
 * Shown when a museum search returns no supported results.
 * Collects basic info and calls POST /api/museum/onboard to create a
 * request, then polls GET /api/museum/onboard/[id] for status updates.
 *
 * DESIGN: Museum-like calm aesthetic, mobile-first, minimal fields.
 * =============================================================================
 */

import { useState, useCallback, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Clock,
  ExternalLink,
  X,
} from "lucide-react";
import { resilientFetchJSON } from "@/lib/network/resilient-fetch";

// =============================================================================
// TYPES
// =============================================================================

interface MuseumRequestFormProps {
  /** Pre-filled museum name from search input */
  initialMuseumName: string;
  /** Callback to close the form */
  onClose: () => void;
  /** Language code */
  language: string;
}

type RequestStatus =
  | "idle"
  | "submitting"
  | "submitted"
  | "error"
  | "duplicate";

interface SubmissionResult {
  requestId: string;
  status: string;
  existingRequest?: boolean;
}

// =============================================================================
// LOCALIZED COPY
// =============================================================================

const COPY = {
  en: {
    title: "Request this museum",
    subtitle: "We'll work on adding it. Most museums are ready within 48 hours.",
    museumName: "Museum name",
    city: "City",
    country: "Country (optional)",
    website: "Official website URL",
    websitePlaceholder: "https://www.museum.org",
    email: "Your email (optional, for updates)",
    submit: "Submit request",
    submitting: "Submitting...",
    success: "Request received!",
    successDetail: "We'll start working on adding this museum. You'll be able to use it once it's approved.",
    duplicate: "Good news — this museum has already been requested!",
    duplicateDetail: "It's currently being processed. Check back soon.",
    error: "Something went wrong. Please try again.",
    trackingId: "Tracking ID",
    status: "Status",
    close: "Close",
  },
  es: {
    title: "Solicitar este museo",
    subtitle: "Trabajaremos en agregarlo. La mayoría de los museos están listos en 48 horas.",
    museumName: "Nombre del museo",
    city: "Ciudad",
    country: "País (opcional)",
    website: "URL del sitio web oficial",
    websitePlaceholder: "https://www.museo.org",
    email: "Tu email (opcional, para actualizaciones)",
    submit: "Enviar solicitud",
    submitting: "Enviando...",
    success: "¡Solicitud recibida!",
    successDetail: "Comenzaremos a trabajar en agregar este museo.",
    duplicate: "¡Buenas noticias — este museo ya fue solicitado!",
    duplicateDetail: "Está siendo procesado. Vuelve pronto.",
    error: "Algo salió mal. Intenta de nuevo.",
    trackingId: "ID de seguimiento",
    status: "Estado",
    close: "Cerrar",
  },
  he: {
    title: "בקש מוזיאון זה",
    subtitle: "נעבוד על הוספתו. רוב המוזיאונים מוכנים תוך 48 שעות.",
    museumName: "שם המוזיאון",
    city: "עיר",
    country: "מדינה (אופציונלי)",
    website: "כתובת האתר הרשמי",
    websitePlaceholder: "https://www.museum.org",
    email: "האימייל שלך (אופציונלי)",
    submit: "שלח בקשה",
    submitting: "שולח...",
    success: "הבקשה התקבלה!",
    successDetail: "נתחיל לעבוד על הוספת המוזיאון הזה.",
    duplicate: "חדשות טובות — המוזיאון הזה כבר התבקש!",
    duplicateDetail: "הוא בתהליך עיבוד. חזור בקרוב.",
    error: "משהו השתבש. נסה שוב.",
    trackingId: "מזהה מעקב",
    status: "סטטוס",
    close: "סגור",
  },
} as const;

type CopyLang = keyof typeof COPY;

// =============================================================================
// COMPONENT
// =============================================================================

export function MuseumRequestForm({
  initialMuseumName,
  onClose,
  language,
}: MuseumRequestFormProps) {
  const copy = COPY[(language in COPY ? language : "en") as CopyLang];

  // Form state
  const [museumName, setMuseumName] = useState(initialMuseumName);
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [website, setWebsite] = useState("");
  const [email, setEmail] = useState("");

  // Submission state
  const [status, setStatus] = useState<RequestStatus>("idle");
  const [result, setResult] = useState<SubmissionResult | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  // Validation
  const isValid = museumName.trim().length >= 2 && city.trim().length >= 1 && website.trim().length >= 8;

  // ── Submit handler ──
  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!isValid || status === "submitting") return;

      setStatus("submitting");
      setErrorMessage("");

      try {
        const { data } = await resilientFetchJSON<{
          success: boolean;
          requestId?: string;
          status?: string;
          existingRequest?: boolean;
          error?: string;
          details?: Array<{ field: string; message: string }>;
        }>("/api/museum/onboard", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            museumName: museumName.trim(),
            city: city.trim(),
            country: country.trim() || undefined,
            officialWebsite: website.trim(),
            submittedBy: email.trim() || undefined,
          }),
          circuitKey: "musestream:onboard",
        });

        if (data.success && data.requestId) {
          if (data.existingRequest) {
            setStatus("duplicate");
          } else {
            setStatus("submitted");
          }
          setResult({
            requestId: data.requestId,
            status: data.status || "pending",
            existingRequest: data.existingRequest,
          });
        } else {
          setStatus("error");
          if (data.details) {
            setErrorMessage(data.details.map((d) => `${d.field}: ${d.message}`).join(". "));
          } else {
            setErrorMessage(data.error || copy.error);
          }
        }
      } catch {
        setStatus("error");
        setErrorMessage(copy.error);
      }
    },
    [museumName, city, country, website, email, isValid, status, copy.error],
  );

  // ── Auto-focus name field ──
  useEffect(() => {
    if (formRef.current) {
      const nameInput = formRef.current.querySelector<HTMLInputElement>('input[name="city"]');
      nameInput?.focus();
    }
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="bg-card border border-border rounded-2xl shadow-lg overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-5 pb-3">
        <div>
          <h3 className="text-lg font-semibold text-foreground">{copy.title}</h3>
          <p className="text-sm text-muted-foreground mt-0.5">{copy.subtitle}</p>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-full hover:bg-muted/60 transition-colors"
          aria-label={copy.close}
        >
          <X className="w-4 h-4 text-muted-foreground" />
        </button>
      </div>

      <AnimatePresence mode="wait">
        {status === "submitted" || status === "duplicate" ? (
          /* ── Success / Duplicate state ── */
          <motion.div
            key="success"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="px-5 pb-5 space-y-3"
          >
            <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">
                  {status === "duplicate" ? copy.duplicate : copy.success}
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
                  {status === "duplicate" ? copy.duplicateDetail : copy.successDetail}
                </p>
              </div>
            </div>

            {result && (
              <div className="text-xs text-muted-foreground space-y-1 px-1">
                <p>
                  <span className="font-medium">{copy.trackingId}:</span>{" "}
                  <code className="bg-muted px-1.5 py-0.5 rounded text-[10px]">{result.requestId}</code>
                </p>
                <p>
                  <span className="font-medium">{copy.status}:</span>{" "}
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {result.status}
                  </span>
                </p>
              </div>
            )}

            <Button variant="outline" onClick={onClose} className="w-full mt-2">
              {copy.close}
            </Button>
          </motion.div>
        ) : (
          /* ── Form state ── */
          <motion.form
            key="form"
            ref={formRef}
            onSubmit={handleSubmit}
            className="px-5 pb-5 space-y-3"
          >
            {/* Museum name */}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">
                {copy.museumName} *
              </label>
              <Input
                name="museumName"
                value={museumName}
                onChange={(e) => setMuseumName(e.target.value)}
                className="h-11 rounded-lg"
                required
              />
            </div>

            {/* City + Country */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">
                  {copy.city} *
                </label>
                <Input
                  name="city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="h-11 rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">
                  {copy.country}
                </label>
                <Input
                  name="country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="h-11 rounded-lg"
                />
              </div>
            </div>

            {/* Website */}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">
                {copy.website} *
              </label>
              <div className="relative">
                <Input
                  name="website"
                  type="url"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder={copy.websitePlaceholder}
                  className="h-11 rounded-lg pr-10"
                  required
                />
                <ExternalLink className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              </div>
            </div>

            {/* Email (optional) */}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">
                {copy.email}
              </label>
              <Input
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 rounded-lg"
              />
            </div>

            {/* Error */}
            {status === "error" && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-start gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
                <p className="text-xs text-red-700 dark:text-red-400">{errorMessage}</p>
              </motion.div>
            )}

            {/* Submit */}
            <Button
              type="submit"
              disabled={!isValid || status === "submitting"}
              className="w-full h-12 rounded-xl text-base"
            >
              {status === "submitting" ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {copy.submitting}
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  {copy.submit}
                </>
              )}
            </Button>
          </motion.form>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
