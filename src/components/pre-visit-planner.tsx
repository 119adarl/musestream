"use client";

/**
 * Pre-Visit Planning Component
 *
 * A slide-up panel that shows practical information before entering the museum:
 * - Visit hours & ticket info
 * - Amenity locations
 * - Suggested starting areas by theme
 * - Time-based route previews
 * - Quick practical tips
 */

import { useState, useMemo } from "react";
import { useHydrated } from "@/hooks/use-hydrated";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Clock,
  Ticket,
  MapPin,
  Compass,
  Timer,
  Lightbulb,
  ChevronDown,
  ChevronUp,
  X,
  Info,
  Coffee,
  Accessibility,
  ShoppingBag,
  Wifi,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";
import {
  buildPreVisitPlan,
  AMENITY_ICONS,
  type PreVisitPlan,
  type Amenity,
  type ThemeSuggestion,
  type TimeBasedRoute,
} from "@/lib/pre-visit-planner";
import type { Language, FullLanguageRecord } from "@/lib/i18n/languages";
import { langRecord, getLocalizedTemplate } from "@/lib/i18n/languages";

// ─── Prop Types ──────────────────────────────────────────────────────────────

interface PreVisitPlannerProps {
  museumId: string;
  /** Currently selected duration (to highlight matching time route) */
  selectedDuration?: number;
  /** Called when the user picks a theme suggestion (optional — informs vibe selection) */
  onThemeSelect?: (themeId: string) => void;
  /** Called when the user picks a time route (optional — informs duration) */
  onTimeSelect?: (minutes: number) => void;
  /** Compact mode: inline card instead of overlay */
  compact?: boolean;
}

// ─── Section header helper ───────────────────────────────────────────────────

function SectionHeader({
  icon,
  title,
  expanded,
  onToggle,
}: {
  icon: React.ReactNode;
  title: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className="w-full flex items-center justify-between py-3 group"
    >
      <div className="flex items-center gap-2.5">
        <div className="p-1.5 rounded-lg bg-[var(--terracotta)]/10 text-[var(--terracotta)]">
          {icon}
        </div>
        <span className="text-sm font-semibold text-foreground">{title}</span>
      </div>
      <div className="text-muted-foreground group-hover:text-foreground transition-colors">
        {expanded ? (
          <ChevronUp className="w-4 h-4" />
        ) : (
          <ChevronDown className="w-4 h-4" />
        )}
      </div>
    </button>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function HoursCard({ plan, lang }: { plan: PreVisitPlan; lang: Language }) {
  const labels = langRecord({
    en: { hours: "Visit Hours", lateNight: "Late Opening", closed: "Closed", note: "Note" },
    es: { hours: "Horario", lateNight: "Nocturno", closed: "Cerrado", note: "Nota" },
    he: { hours: "שעות ביקור", lateNight: "פתיחה מאוחרת", closed: "סגור", note: "הערה" },
  });
  const l = labels[lang] || labels.en;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{l.hours}</span>
        <span className="text-sm font-medium text-foreground">{plan.hours.standard}</span>
      </div>
      {plan.hours.lateNight && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">{l.lateNight}</span>
          <span className="text-xs font-medium text-[var(--sage)]">{plan.hours.lateNight}</span>
        </div>
      )}
      {plan.hours.closedDays.length > 0 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">{l.closed}</span>
          <span className="text-xs font-medium text-destructive">{plan.hours.closedDays.join(", ")}</span>
        </div>
      )}
      {plan.hours.notes && (
        <div className="flex items-start gap-2 mt-1 p-2 bg-muted/40 rounded-lg">
          <Info className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
          <span className="text-xs text-muted-foreground leading-relaxed">{plan.hours.notes}</span>
        </div>
      )}
    </div>
  );
}

function TicketsCard({ plan, lang }: { plan: PreVisitPlan; lang: Language }) {
  const labels = langRecord({
    en: { adult: "Adult", discounts: "Discounts", free: "Free admission", how: "Purchase", tip: "Tip" },
    es: { adult: "Adulto", discounts: "Descuentos", free: "Entrada gratuita", how: "Compra", tip: "Consejo" },
    he: { adult: "מבוגר", discounts: "הנחות", free: "כניסה חופשית", how: "רכישה", tip: "טיפ" },
  });
  const l = labels[lang] || labels.en;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{l.adult}</span>
        <span className={`text-sm font-bold ${plan.tickets.adultPrice === "Free" ? "text-[var(--sage)]" : "text-foreground"}`}>
          {plan.tickets.adultPrice}
        </span>
      </div>
      {plan.tickets.discounts.length > 0 && (
        <div className="space-y-1">
          <span className="text-xs text-muted-foreground font-medium">{l.discounts}:</span>
          {plan.tickets.discounts.map((d, i) => (
            <div key={i} className="text-xs text-muted-foreground pl-3">• {d}</div>
          ))}
        </div>
      )}
      {plan.tickets.freeWindows && plan.tickets.freeWindows.length > 0 && (
        <div className="p-2 bg-[var(--sage)]/10 rounded-lg">
          <span className="text-xs font-medium text-[var(--sage)]">{l.free}:</span>
          {plan.tickets.freeWindows.map((w, i) => (
            <div key={i} className="text-xs text-[var(--sage)] pl-3 mt-0.5">• {w}</div>
          ))}
        </div>
      )}
      {plan.tickets.tip && (
        <div className="flex items-start gap-2 p-2 bg-[var(--terracotta)]/5 rounded-lg">
          <Lightbulb className="w-3.5 h-3.5 text-[var(--terracotta)] shrink-0 mt-0.5" />
          <span className="text-xs text-foreground leading-relaxed">{plan.tickets.tip}</span>
        </div>
      )}
    </div>
  );
}

function FreshnessDisclaimer({ plan, lang }: { plan: PreVisitPlan; lang: Language }) {
  const disclaimer = plan.freshnessDisclaimer[lang] || plan.freshnessDisclaimer.en;
  if (!disclaimer) return null;

  return (
    <div className="flex items-start gap-2 p-2.5 bg-amber-500/10 rounded-lg border border-amber-500/20">
      <Info className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
      <div className="space-y-1">
        <span className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed block">
          {disclaimer}
        </span>
        {plan.officialWebsite && (
          <a
            href={plan.officialWebsite}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-amber-700 dark:text-amber-300 underline underline-offset-2 hover:text-amber-900 dark:hover:text-amber-100 transition-colors"
          >
            {lang === "es" ? "Sitio web oficial" : lang === "he" ? "אתר רשמי" : "Official website"}
          </a>
        )}
      </div>
    </div>
  );
}

function AmenitiesGrid({ amenities, lang }: { amenities: Amenity[]; lang: Language }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {amenities.map((a, i) => (
        <div
          key={i}
          className="flex items-start gap-2 p-2.5 rounded-xl bg-muted/30 border border-border/50"
        >
          <span className="text-base shrink-0">{AMENITY_ICONS[a.type]}</span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-foreground truncate">
              {a.name[lang] || a.name.en}
            </p>
            <p className="text-[10px] text-muted-foreground leading-snug">{a.location}</p>
            {a.note && (
              <p className="text-[10px] text-[var(--sage)] leading-snug mt-0.5">{a.note}</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function ThemeSuggestionCard({
  theme,
  lang,
  onSelect,
}: {
  theme: ThemeSuggestion;
  lang: Language;
  onSelect?: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      className="w-full text-left p-3 rounded-xl border-2 border-border hover:border-[var(--terracotta)]/50 transition-all group"
    >
      <div className="flex items-start gap-3">
        <span className="text-2xl">{theme.icon}</span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground group-hover:text-[var(--terracotta)] transition-colors">
            {theme.name[lang] || theme.name.en}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
            {theme.hook[lang] || theme.hook.en}
          </p>
          <div className="flex items-center gap-3 mt-2">
            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Timer className="w-3 h-3" /> ~{theme.estimatedMinutes} min
            </span>
            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
              <MapPin className="w-3 h-3" /> {theme.highlightCount} highlights
            </span>
          </div>
          {theme.topHighlights.length > 0 && (
            <p className="text-[10px] text-[var(--sage)] mt-1.5 leading-snug">
              Including: {theme.topHighlights.join(" · ")}
            </p>
          )}
        </div>
      </div>
    </button>
  );
}

function TimeRouteCard({
  route,
  lang,
  isSelected,
  onSelect,
}: {
  route: TimeBasedRoute;
  lang: Language;
  isSelected: boolean;
  onSelect?: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      className={`w-full text-left p-3 rounded-xl border-2 transition-all ${
        isSelected
          ? "border-[var(--sage)] bg-[var(--sage)]/5"
          : "border-border hover:border-[var(--sage)]/50"
      }`}
    >
      <div className="flex items-center justify-between mb-1">
        <span className={`text-sm font-medium ${isSelected ? "text-[var(--sage)]" : "text-foreground"}`}>
          {route.label[lang] || route.label.en}
        </span>
        <span className="text-xs text-muted-foreground">
          ~{route.stopCount} stops
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        {route.preview[lang] || route.preview.en}
      </p>
    </button>
  );
}

function TipsSection({ tips, lang }: { tips: FullLanguageRecord<string[]>; lang: Language }) {
  const tipList = tips[lang] || tips.en;
  return (
    <div className="space-y-2">
      {tipList.map((tip, i) => (
        <div key={i} className="flex items-start gap-2.5">
          <Lightbulb className="w-3.5 h-3.5 text-[var(--terracotta)] shrink-0 mt-0.5" />
          <p className="text-xs text-foreground leading-relaxed">{tip}</p>
        </div>
      ))}
    </div>
  );
}

// ─── Amenity type → Lucide icon mapping ──────────────────────────────────────

function getAmenityIcon(type: Amenity["type"]) {
  switch (type) {
    case "cafe":
    case "restaurant":
      return <Coffee className="w-4 h-4" />;
    case "wheelchair":
    case "strollers":
      return <Accessibility className="w-4 h-4" />;
    case "gift_shop":
      return <ShoppingBag className="w-4 h-4" />;
    case "wifi":
      return <Wifi className="w-4 h-4" />;
    default:
      return <MapPin className="w-4 h-4" />;
  }
}

// ─── Portal wrapper (avoids ancestor transforms breaking position:fixed) ────

function PortaledOverlay({
  isOpen,
  children,
}: {
  isOpen: boolean;
  children: React.ReactNode;
}) {
  // Portals need the DOM, so render nothing until hydrated.
  const mounted = useHydrated();

  if (!mounted) return null;

  // Portal into the phone-frame scroll container when it exists so the
  // overlay stays within the device preview. Falls back to document.body
  // in production where there is no phone frame.
  const container =
    document.querySelector<HTMLElement>(".mobile-frame-scroll") || document.body;

  return createPortal(
    <AnimatePresence>{isOpen && children}</AnimatePresence>,
    container,
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export function PreVisitPlanner({
  museumId,
  selectedDuration,
  onThemeSelect,
  onTimeSelect,
  compact = false,
}: PreVisitPlannerProps) {
  const { language } = useI18n();
  const lang = (language === "fr" ? "en" : language) as Language;

  const plan = useMemo(() => buildPreVisitPlan(museumId), [museumId]);

  const [isOpen, setIsOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(["themes", "time"]) // Themes and time routes open by default
  );

  const toggleSection = (section: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(section)) next.delete(section);
      else next.add(section);
      return next;
    });
  };

  if (!plan) return null;

  const panelLabels = {
    en: {
      planYourVisit: "Plan Your Visit",
      beforeYouGo: "Everything you need to know before you walk in",
      hours: "Hours & Schedule",
      tickets: "Tickets & Pricing",
      amenities: "Amenities & Facilities",
      themes: "Explore by Theme",
      themesDesc: "Starting suggestions based on what interests you",
      timeRoutes: "By Time Available",
      timeDesc: "See how much you can cover",
      tips: "Insider Tips",
    },
    es: {
      planYourVisit: "Planifica tu Visita",
      beforeYouGo: "Todo lo que necesitas saber antes de entrar",
      hours: "Horario",
      tickets: "Entradas y Precios",
      amenities: "Servicios",
      themes: "Explorar por Tema",
      themesDesc: "Sugerencias de inicio según tus intereses",
      timeRoutes: "Según Tiempo Disponible",
      timeDesc: "Mira cuánto puedes recorrer",
      tips: "Consejos",
    },
    he: {
      planYourVisit: "תכננו את הביקור",
      beforeYouGo: "כל מה שצריך לדעת לפני שנכנסים",
      hours: "שעות פעילות",
      tickets: "כרטיסים ומחירים",
      amenities: "מתקנים ושירותים",
      themes: "חקרו לפי נושא",
      themesDesc: "הצעות התחלה לפי מה שמעניין אתכם",
      timeRoutes: "לפי זמן פנוי",
      timeDesc: "ראו כמה אפשר לכסות",
      tips: "טיפים",
    },
  };
  const labels = getLocalizedTemplate(panelLabels, lang);

  // ─── Compact inline card (shown in step 2) ────────────────────────────────

  if (compact) {
    return (
      <>
        <button
          onClick={() => setIsOpen(true)}
          className="w-full flex items-center gap-3 p-4 rounded-xl border-2 border-dashed border-border hover:border-[var(--terracotta)]/40 transition-all group"
        >
          <div className="p-2 rounded-full bg-[var(--terracotta)]/10 group-hover:bg-[var(--terracotta)]/20 transition-colors">
            <Compass className="w-5 h-5 text-[var(--terracotta)]" />
          </div>
          <div className="flex-1 text-left">
            <p className="text-sm font-medium text-foreground group-hover:text-[var(--terracotta)] transition-colors">
              {labels.planYourVisit}
            </p>
            <p className="text-xs text-muted-foreground">{labels.beforeYouGo}</p>
          </div>
          <ChevronDown className="w-4 h-4 text-muted-foreground group-hover:text-[var(--terracotta)]" />
        </button>

        {/* Portal the overlay to document.body so ancestor transforms
            (e.g. framer-motion translateX on parent step container) don't
            break position:fixed on the slide-up panel */}
        <PortaledOverlay isOpen={isOpen}>
          <PlannerPanel
            plan={plan}
            lang={lang}
            labels={labels}
            expandedSections={expandedSections}
            toggleSection={toggleSection}
            selectedDuration={selectedDuration}
            onThemeSelect={onThemeSelect}
            onTimeSelect={onTimeSelect}
            onClose={() => setIsOpen(false)}
          />
        </PortaledOverlay>
      </>
    );
  }

  // ─── Full inline version ───────────────────────────────────────────────────

  return (
    <Card className="border-border/50 overflow-hidden">
      <CardContent className="p-0">
        {/* Header */}
        <div className="px-4 pt-4 pb-2">
          <div className="flex items-center gap-2 mb-1">
            <Compass className="w-4 h-4 text-[var(--terracotta)]" />
            <h3 className="text-sm font-semibold text-foreground">{labels.planYourVisit}</h3>
          </div>
          <p className="text-xs text-muted-foreground">{labels.beforeYouGo}</p>
        </div>

        {/* Collapsible sections */}
        <div className="px-4 pb-4 divide-y divide-border/50">
          {/* Hours */}
          <div>
            <SectionHeader
              icon={<Clock className="w-4 h-4" />}
              title={labels.hours}
              expanded={expandedSections.has("hours")}
              onToggle={() => toggleSection("hours")}
            />
            <AnimatePresence>
              {expandedSections.has("hours") && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="pb-3">
                    <HoursCard plan={plan} lang={lang} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Tickets */}
          <div>
            <SectionHeader
              icon={<Ticket className="w-4 h-4" />}
              title={labels.tickets}
              expanded={expandedSections.has("tickets")}
              onToggle={() => toggleSection("tickets")}
            />
            <AnimatePresence>
              {expandedSections.has("tickets") && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="pb-3">
                    <TicketsCard plan={plan} lang={lang} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Freshness disclaimer for hours & prices */}
          <div className="py-2">
            <FreshnessDisclaimer plan={plan} lang={lang} />
          </div>

          {/* Amenities */}
          <div>
            <SectionHeader
              icon={<MapPin className="w-4 h-4" />}
              title={labels.amenities}
              expanded={expandedSections.has("amenities")}
              onToggle={() => toggleSection("amenities")}
            />
            <AnimatePresence>
              {expandedSections.has("amenities") && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="pb-3">
                    <AmenitiesGrid amenities={plan.amenities} lang={lang} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Theme suggestions */}
          {plan.themeSuggestions.length > 0 && (
            <div>
              <SectionHeader
                icon={<Compass className="w-4 h-4" />}
                title={labels.themes}
                expanded={expandedSections.has("themes")}
                onToggle={() => toggleSection("themes")}
              />
              <AnimatePresence>
                {expandedSections.has("themes") && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="pb-3 space-y-2">
                      <p className="text-xs text-muted-foreground mb-2">{labels.themesDesc}</p>
                      {plan.themeSuggestions.map(theme => (
                        <ThemeSuggestionCard
                          key={theme.id}
                          theme={theme}
                          lang={lang}
                          onSelect={() => onThemeSelect?.(theme.id)}
                        />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Time-based routes */}
          {plan.timeRoutes.length > 0 && (
            <div>
              <SectionHeader
                icon={<Timer className="w-4 h-4" />}
                title={labels.timeRoutes}
                expanded={expandedSections.has("time")}
                onToggle={() => toggleSection("time")}
              />
              <AnimatePresence>
                {expandedSections.has("time") && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="pb-3 space-y-2">
                      <p className="text-xs text-muted-foreground mb-2">{labels.timeDesc}</p>
                      {plan.timeRoutes.map(route => (
                        <TimeRouteCard
                          key={route.minutes}
                          route={route}
                          lang={lang}
                          isSelected={selectedDuration === route.minutes}
                          onSelect={() => onTimeSelect?.(route.minutes)}
                        />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Tips */}
          <div>
            <SectionHeader
              icon={<Lightbulb className="w-4 h-4" />}
              title={labels.tips}
              expanded={expandedSections.has("tips")}
              onToggle={() => toggleSection("tips")}
            />
            <AnimatePresence>
              {expandedSections.has("tips") && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="pb-3">
                    <TipsSection tips={plan.tips} lang={lang} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Full-screen planner panel (used by compact trigger) ─────────────────────

function PlannerPanel({
  plan,
  lang,
  labels,
  expandedSections,
  toggleSection,
  selectedDuration,
  onThemeSelect,
  onTimeSelect,
  onClose,
}: {
  plan: PreVisitPlan;
  lang: Language;
  labels: Record<string, string>;
  expandedSections: Set<string>;
  toggleSection: (s: string) => void;
  selectedDuration?: number;
  onThemeSelect?: (id: string) => void;
  onTimeSelect?: (m: number) => void;
  onClose: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="w-full max-w-lg bg-background rounded-t-3xl max-h-[85%] flex flex-col"
      >
        {/* Handle + Header */}
        <div className="px-5 pt-3 pb-2 border-b border-border/50 shrink-0">
          <div className="w-10 h-1 bg-muted rounded-full mx-auto mb-3" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-[var(--terracotta)]" />
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  {labels.planYourVisit}
                </h2>
                <p className="text-xs text-muted-foreground">{plan.museumName}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 -mr-2 rounded-full hover:bg-muted transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
              aria-label="Close"
            >
              <X className="w-5 h-5 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-5 pb-8 divide-y divide-border/50">
          {/* Hours */}
          <div>
            <SectionHeader
              icon={<Clock className="w-4 h-4" />}
              title={labels.hours}
              expanded={expandedSections.has("hours")}
              onToggle={() => toggleSection("hours")}
            />
            <AnimatePresence>
              {expandedSections.has("hours") && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="pb-3">
                    <HoursCard plan={plan} lang={lang} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Tickets */}
          <div>
            <SectionHeader
              icon={<Ticket className="w-4 h-4" />}
              title={labels.tickets}
              expanded={expandedSections.has("tickets")}
              onToggle={() => toggleSection("tickets")}
            />
            <AnimatePresence>
              {expandedSections.has("tickets") && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="pb-3">
                    <TicketsCard plan={plan} lang={lang} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Freshness disclaimer for hours & prices */}
          <div className="py-2">
            <FreshnessDisclaimer plan={plan} lang={lang} />
          </div>

          {/* Amenities */}
          <div>
            <SectionHeader
              icon={<MapPin className="w-4 h-4" />}
              title={labels.amenities}
              expanded={expandedSections.has("amenities")}
              onToggle={() => toggleSection("amenities")}
            />
            <AnimatePresence>
              {expandedSections.has("amenities") && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="pb-3">
                    <AmenitiesGrid amenities={plan.amenities} lang={lang} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Theme suggestions */}
          {plan.themeSuggestions.length > 0 && (
            <div>
              <SectionHeader
                icon={<Compass className="w-4 h-4" />}
                title={labels.themes}
                expanded={expandedSections.has("themes")}
                onToggle={() => toggleSection("themes")}
              />
              <AnimatePresence>
                {expandedSections.has("themes") && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="pb-3 space-y-2">
                      <p className="text-xs text-muted-foreground mb-2">{labels.themesDesc}</p>
                      {plan.themeSuggestions.map(theme => (
                        <ThemeSuggestionCard
                          key={theme.id}
                          theme={theme}
                          lang={lang}
                          onSelect={() => {
                            onThemeSelect?.(theme.id);
                            onClose();
                          }}
                        />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Time routes */}
          {plan.timeRoutes.length > 0 && (
            <div>
              <SectionHeader
                icon={<Timer className="w-4 h-4" />}
                title={labels.timeRoutes}
                expanded={expandedSections.has("time")}
                onToggle={() => toggleSection("time")}
              />
              <AnimatePresence>
                {expandedSections.has("time") && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="pb-3 space-y-2">
                      <p className="text-xs text-muted-foreground mb-2">{labels.timeDesc}</p>
                      {plan.timeRoutes.map(route => (
                        <TimeRouteCard
                          key={route.minutes}
                          route={route}
                          lang={lang}
                          isSelected={selectedDuration === route.minutes}
                          onSelect={() => {
                            onTimeSelect?.(route.minutes);
                            onClose();
                          }}
                        />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Tips */}
          <div>
            <SectionHeader
              icon={<Lightbulb className="w-4 h-4" />}
              title={labels.tips}
              expanded={expandedSections.has("tips")}
              onToggle={() => toggleSection("tips")}
            />
            <AnimatePresence>
              {expandedSections.has("tips") && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="pb-3">
                    <TipsSection tips={plan.tips} lang={lang} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
