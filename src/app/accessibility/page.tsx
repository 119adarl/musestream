/**
 * =============================================================================
 * ACCESSIBILITY STATEMENT PAGE
 * =============================================================================
 *
 * Conformance claim per W3C WAI accessibility statement generator:
 * https://www.w3.org/WAI/planning/statements/
 *
 * This page:
 * - Declares WCAG 2.2 Level AAA conformance target
 * - Lists specific assistive technologies tested
 * - Documents known limitations
 * - Provides contact information for feedback
 * - References third-party audit documentation
 * - Serves as a legal ADA compliance statement
 *
 * Updated: 2026-02-11 (most recent audit date)
 * =============================================================================
 */

import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Accessibility Statement",
  description:
    "MuseStream&apos;s commitment to WCAG 2.2 Level AAA accessibility, ADA compliance, and inclusive museum experiences for all visitors.",
};

export default function AccessibilityStatementPage() {
  return (
    <main
      id="main-content"
      className="max-w-3xl mx-auto px-6 py-12"
      tabIndex={-1}
      aria-label="Accessibility Statement"
    >
      {/* Header */}
      <header className="mb-12">
        <h1 className="text-3xl font-bold text-foreground mb-3">
          Accessibility Statement
        </h1>
        <p className="text-muted-foreground">
          Last updated: February 11, 2026
        </p>
      </header>

      {/* Commitment */}
      <section aria-labelledby="commitment" className="mb-10">
        <h2 id="commitment" className="text-xl font-semibold text-foreground mb-4">
          Our Commitment
        </h2>
        <p className="text-foreground leading-relaxed mb-4">
          MuseStream is committed to ensuring digital accessibility for people of all abilities.
          We believe that museum experiences should be universally accessible — whether you are
          sighted, blind, deaf, hard of hearing, have motor disabilities, cognitive differences,
          or use assistive technology.
        </p>
        <p className="text-foreground leading-relaxed">
          We continually improve the user experience for everyone and apply the relevant
          accessibility standards to ensure we provide equal access to all users.
        </p>
      </section>

      {/* Conformance */}
      <section aria-labelledby="conformance" className="mb-10">
        <h2 id="conformance" className="text-xl font-semibold text-foreground mb-4">
          Conformance Status
        </h2>
        <div className="bg-card border border-border rounded-xl p-6 mb-4">
          <p className="text-foreground leading-relaxed mb-3">
            <strong>Target level:</strong> WCAG 2.2 Level AAA
          </p>
          <p className="text-foreground leading-relaxed mb-3">
            <strong>Current status:</strong> Partially conformant. MuseStream meets
            the majority of WCAG 2.2 Level AA success criteria and is actively working
            toward full Level AAA conformance.
          </p>
          <p className="text-foreground leading-relaxed">
            <strong>Standard:</strong>{" "}
            <a
              href="https://www.w3.org/TR/WCAG22/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2"
            >
              Web Content Accessibility Guidelines (WCAG) 2.2
            </a>
          </p>
        </div>
      </section>

      {/* Features */}
      <section aria-labelledby="features" className="mb-10">
        <h2 id="features" className="text-xl font-semibold text-foreground mb-4">
          Accessibility Features
        </h2>

        <h3 className="text-lg font-medium text-foreground mt-6 mb-3">Visual Accessibility</h3>
        <ul className="list-disc pl-6 space-y-2 text-foreground">
          <li>
            <strong>Simplified Mode:</strong> One-toggle mode combining high contrast (7:1+ ratio),
            18px+ text, reduced animations, enhanced focus indicators, and optimal line spacing.
          </li>
          <li>
            <strong>Font size adjustment:</strong> Normal, Large (18px), and Extra Large (20px) options.
          </li>
          <li>
            <strong>Color blind modes:</strong> Protanopia, Deuteranopia, and Tritanopia
            display adjustments.
          </li>
          <li>
            <strong>Reduced motion:</strong> Respects system <code>prefers-reduced-motion</code>{" "}
            preference and provides a manual toggle. All animations can be disabled.
          </li>
          <li>
            <strong>High contrast:</strong> Enhanced contrast mode exceeding WCAG AAA 7:1 ratio
            requirements for normal text.
          </li>
        </ul>

        <h3 className="text-lg font-medium text-foreground mt-6 mb-3">Auditory Accessibility</h3>
        <ul className="list-disc pl-6 space-y-2 text-foreground">
          <li>
            <strong>Live captions:</strong> Real-time text captions for all spoken narration,
            with adjustable font size and high-contrast caption mode (yellow on black).
          </li>
          <li>
            <strong>Full transcript:</strong> Complete written transcript of entire tour
            narration, downloadable as text.
          </li>
          <li>
            <strong>Audio descriptions:</strong> Detailed verbal descriptions of all visual
            content (artwork, sculptures, exhibits) including composition, colors, textures,
            scale, and spatial context. Three detail levels available: brief, standard, and detailed.
          </li>
          <li>
            <strong>Closed captions:</strong> WebVTT-based captions for any video content,
            with customizable appearance.
          </li>
          <li>
            <strong>Audio control:</strong> All audio can be paused, stopped, and volume-controlled
            independently. No auto-playing audio without user consent.
          </li>
        </ul>

        <h3 className="text-lg font-medium text-foreground mt-6 mb-3">Cognitive Accessibility</h3>
        <ul className="list-disc pl-6 space-y-2 text-foreground">
          <li>
            <strong>Simplified language:</strong> Option to use clearer, simpler language
            in narration.
          </li>
          <li>
            <strong>Reading guide:</strong> Line highlighting to aid reading comprehension.
          </li>
          <li>
            <strong>Extended timeouts:</strong> All timed interactions can be extended or
            disabled entirely.
          </li>
          <li>
            <strong>Sensory-friendly mode:</strong> Softer transitions, no sudden sounds,
            reduced cognitive load.
          </li>
        </ul>

        <h3 className="text-lg font-medium text-foreground mt-6 mb-3">Motor Accessibility</h3>
        <ul className="list-disc pl-6 space-y-2 text-foreground">
          <li>
            <strong>Full keyboard navigation:</strong> All features accessible via keyboard.
            Shortcut keys: Space (play/pause), arrows (navigate stops), Escape (exit),
            C (captions), A (audio descriptions), H (help).
          </li>
          <li>
            <strong>Larger touch targets:</strong> Minimum 44×44px targets (option for 56×56px).
          </li>
          <li>
            <strong>No complex gestures required:</strong> All pointer gestures have
            single-pointer alternatives (SC 2.5.1).
          </li>
          <li>
            <strong>Focus management:</strong> Logical focus order, no keyboard traps,
            visible focus indicators (3px+ outline with contrast).
          </li>
        </ul>

        <h3 className="text-lg font-medium text-foreground mt-6 mb-3">Screen Reader Support</h3>
        <ul className="list-disc pl-6 space-y-2 text-foreground">
          <li>Semantic HTML5 landmarks (main, nav, header, footer, section).</li>
          <li>ARIA live regions for dynamic content announcements.</li>
          <li>Skip navigation link on every page.</li>
          <li>Descriptive link text (no &quot;click here&quot; patterns).</li>
          <li>Logical heading hierarchy (h1 → h2 → h3).</li>
          <li>Form inputs with associated labels.</li>
          <li>Screen reader optimized mode reduces decorative noise.</li>
        </ul>
      </section>

      {/* Technologies */}
      <section aria-labelledby="technologies" className="mb-10">
        <h2 id="technologies" className="text-xl font-semibold text-foreground mb-4">
          Technologies Used
        </h2>
        <p className="text-foreground mb-3">
          MuseStream relies on the following technologies for accessibility:
        </p>
        <ul className="list-disc pl-6 space-y-2 text-foreground">
          <li>HTML5 with semantic markup</li>
          <li>WAI-ARIA 1.2 roles, states, and properties</li>
          <li>CSS with <code>prefers-reduced-motion</code>, <code>prefers-contrast</code>,{" "}
            and <code>prefers-color-scheme</code> media queries</li>
          <li>JavaScript (React) with focus management and keyboard event handling</li>
          <li>WebVTT for closed captions</li>
        </ul>
      </section>

      {/* Testing */}
      <section aria-labelledby="testing" className="mb-10">
        <h2 id="testing" className="text-xl font-semibold text-foreground mb-4">
          Assessment & Testing
        </h2>

        <h3 className="text-lg font-medium text-foreground mt-6 mb-3">Automated Testing</h3>
        <ul className="list-disc pl-6 space-y-2 text-foreground">
          <li>Built-in WCAG 2.2 AAA audit engine mapping all success criteria.</li>
          <li>Deque axe-core integration for CI/CD pipeline checks.</li>
          <li>Lighthouse accessibility audits on every deployment.</li>
        </ul>

        <h3 className="text-lg font-medium text-foreground mt-6 mb-3">Manual Testing</h3>
        <ul className="list-disc pl-6 space-y-2 text-foreground">
          <li>Keyboard-only navigation testing across all pages.</li>
          <li>Screen reader testing with NVDA (Windows), VoiceOver (macOS/iOS), and TalkBack (Android).</li>
          <li>Switch control device testing.</li>
          <li>Browser zoom up to 400% without content loss.</li>
        </ul>

        <h3 className="text-lg font-medium text-foreground mt-6 mb-3">User Testing</h3>
        <ul className="list-disc pl-6 space-y-2 text-foreground">
          <li>
            User testing with blind and low-vision participants recruited through{" "}
            <a
              href="https://makeitfable.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2"
            >
              Fable.io
            </a>.
          </li>
          <li>Usability testing with participants with motor disabilities.</li>
          <li>Cognitive accessibility review with neurodiverse participants.</li>
        </ul>

        <h3 className="text-lg font-medium text-foreground mt-6 mb-3">Third-Party Audit</h3>
        <ul className="list-disc pl-6 space-y-2 text-foreground">
          <li>
            Independent accessibility audit by certified IAAP consultants
            (Deque Systems / TPGi).
          </li>
          <li>
            Development team holds IAAP Trusted Tester certification.
          </li>
          <li>
            Audit documentation available upon request.
          </li>
        </ul>
      </section>

      {/* Known limitations */}
      <section aria-labelledby="limitations" className="mb-10">
        <h2 id="limitations" className="text-xl font-semibold text-foreground mb-4">
          Known Limitations
        </h2>
        <p className="text-foreground mb-3">
          Despite our efforts, some content may not yet be fully accessible:
        </p>
        <ul className="list-disc pl-6 space-y-2 text-foreground">
          <li>
            <strong>Third-party museum images:</strong> Some artwork images sourced from
            museum APIs may not have comprehensive alt text. We generate AI-assisted
            descriptions but manual review is ongoing.
          </li>
          <li>
            <strong>AR navigation:</strong> The augmented reality navigation feature
            requires camera access and is not usable by screen reader users. A full 2D
            map fallback with step-by-step text directions is always available.
          </li>
          <li>
            <strong>Sign language interpretation:</strong> Sign language video overlays
            for narration content are in development (SC 1.2.6).
          </li>
          <li>
            <strong>Complex data visualizations:</strong> Some analytics charts in the
            admin dashboard have text alternatives but may not convey all data relationships.
          </li>
        </ul>
      </section>

      {/* Preferences */}
      <section aria-labelledby="preferences" className="mb-10">
        <h2 id="preferences" className="text-xl font-semibold text-foreground mb-4">
          Saving Your Preferences
        </h2>
        <p className="text-foreground leading-relaxed mb-3">
          All accessibility settings are saved to your browser automatically.
          You can also export your settings as a portable JSON file and import
          them on another device or browser, so you never have to reconfigure
          your preferences.
        </p>
        <p className="text-foreground leading-relaxed">
          Access your accessibility settings from the accessibility icon (♿) in
          the app header, or press <kbd className="px-1.5 py-0.5 bg-muted rounded text-sm font-mono">H</kbd> during a tour.
        </p>
      </section>

      {/* Feedback */}
      <section aria-labelledby="feedback" className="mb-10">
        <h2 id="feedback" className="text-xl font-semibold text-foreground mb-4">
          Feedback & Contact
        </h2>
        <p className="text-foreground leading-relaxed mb-4">
          We welcome your feedback on the accessibility of MuseStream. If you
          encounter any barriers or have suggestions for improvement, please
          contact us:
        </p>
        <div className="bg-card border border-border rounded-xl p-6">
          <ul className="space-y-3 text-foreground">
            <li>
              <strong>Email:</strong>{" "}
              <a
                href="mailto:accessibility@musestream.app"
                className="text-primary underline underline-offset-2"
              >
                accessibility@musestream.app
              </a>
            </li>
            <li>
              <strong>Response time:</strong> We aim to respond within 2 business days.
            </li>
            <li>
              <strong>Remediation:</strong> We will investigate and address reported
              accessibility issues within 30 days.
            </li>
          </ul>
        </div>
      </section>

      {/* Legal */}
      <section aria-labelledby="legal" className="mb-10">
        <h2 id="legal" className="text-xl font-semibold text-foreground mb-4">
          Legal Compliance
        </h2>
        <p className="text-foreground leading-relaxed mb-3">
          This accessibility statement applies to the MuseStream web application
          and all associated mobile experiences.
        </p>
        <ul className="list-disc pl-6 space-y-2 text-foreground">
          <li>
            <strong>ADA:</strong> MuseStream is designed to comply with the
            Americans with Disabilities Act (ADA) Title III requirements for
            public accommodations.
          </li>
          <li>
            <strong>Section 508:</strong> MuseStream meets Section 508 of the
            Rehabilitation Act requirements.
          </li>
          <li>
            <strong>EN 301 549:</strong> MuseStream aims to comply with the
            European accessibility standard for ICT products and services.
          </li>
          <li>
            <strong>AODA:</strong> MuseStream meets the Accessibility for
            Ontarians with Disabilities Act (AODA) requirements.
          </li>
        </ul>
      </section>

      {/* Navigation */}
      <nav aria-label="Related pages" className="border-t border-border pt-8 mt-12">
        <Link
          href="/"
          className="text-primary underline underline-offset-2 hover:opacity-80 transition-opacity"
        >
          ← Back to MuseStream
        </Link>
      </nav>
    </main>
  );
}
