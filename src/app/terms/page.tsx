import { Metadata } from "next";
import Link from "next/link";
import {
  getTermsOfService,
  getTermsTableOfContents,
  TOS_LAST_UPDATED,
  TOS_VERSION,
} from "@/lib/legal/terms-of-service";

export const metadata: Metadata = {
  title: "Terms of Service — MuseStream",
  description:
    "MuseStream Terms of Service. Read our user agreement covering AI-generated content, privacy, subscriptions, and museum tour usage.",
};

export default function TermsPage() {
  const tos = getTermsOfService();
  const toc = getTermsTableOfContents();

  return (
    <main className="min-h-screen bg-stone-950 text-stone-300">
      <div className="mx-auto max-w-3xl px-6 py-16">
        {/* Header */}
        <header className="mb-12 border-b border-stone-800 pb-8">
          <h1 className="font-serif text-3xl font-bold text-stone-100">
            Terms of Service
          </h1>
          <p className="mt-2 text-sm text-stone-500">
            Version {TOS_VERSION} · Last Updated:{" "}
            {new Date(TOS_LAST_UPDATED).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
          <p className="mt-4 text-sm text-stone-400">
            Please read these Terms of Service carefully before using MuseStream.
            By accessing or using our service, you agree to be bound by these terms.
          </p>
        </header>

        {/* Table of Contents */}
        <nav className="mb-12 rounded-xl border border-stone-800 bg-stone-900/50 p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-stone-500">
            Table of Contents
          </h2>
          <ol className="columns-2 gap-8 text-sm">
            {toc.map((item) => (
              <li key={item.number} className="mb-1">
                <a
                  href={`#section-${item.number}`}
                  className="text-violet-400 hover:text-violet-300 transition-colors"
                >
                  {item.number}. {item.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {/* Sections */}
        {tos.sections.map((section) => (
          <section
            key={section.number}
            id={`section-${section.number}`}
            className="mb-10 scroll-mt-8"
          >
            <h2 className="mb-3 text-lg font-semibold text-stone-100">
              {section.number}. {section.title}
            </h2>
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-stone-400">
              {section.body}
            </div>
          </section>
        ))}

        {/* Footer */}
        <footer className="mt-16 border-t border-stone-800 pt-8 text-center text-xs text-stone-600">
          <p>
            By using MuseStream, you acknowledge that you have read, understood,
            and agree to be bound by these Terms of Service.
          </p>
          <p className="mt-2">
            © {new Date().getFullYear()} MuseStream, Inc. All rights reserved.
          </p>
          <p className="mt-4">
            <Link href="/privacy" className="text-violet-500 hover:text-violet-400">
              Privacy Policy
            </Link>
            {" · "}
            <a
              href="mailto:legal@musestream.app"
              className="text-violet-500 hover:text-violet-400"
            >
              Contact Legal
            </a>
          </p>
        </footer>
      </div>
    </main>
  );
}
