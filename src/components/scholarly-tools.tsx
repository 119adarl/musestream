"use client";

/**
 * =============================================================================
 * SCHOLARLY TOOLS — UI components for research mode
 * =============================================================================
 *
 * Five components:
 *   1. CITATION CARD     — Copy-ready Chicago/MLA/BibTeX citations
 *   2. CATALOG LINKS     — Direct museum catalog + IIIF links
 *   3. CROSS-REF PANEL   — Related works in other museums
 *   4. RESEARCH NOTES    — Persistent annotation editor per stop
 *   5. BIBLIOGRAPHY EXPORT — Full session bibliography download
 *
 * Design: Academic, clean, information-dense but organized.
 * Colors: Deep indigo accent for scholarly mode.
 * =============================================================================
 */

import type { Language } from "@/lib/i18n/languages";
import React, { useState, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen,
  Copy,
  Check,
  ExternalLink,
  Link2,
  FileText,
  StickyNote,
  Tag,
  Trash2,
  Download,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Layers,
  Globe,
  X,
  type LucideIcon,
} from "lucide-react";
import { buildBibliography } from "@/lib/scholarly-engine";
import type {
  ArtworkCitationData,
  CitationStyle,
  CatalogEntry,
  CrossReference,
  ResearchNote,
  ResearchNotebook,
  Bibliography,
} from "@/lib/scholarly-engine";
import {
  formatCitation,
  buildCatalogEntry,
  findCrossReferences,
  extractCitationData,
  loadResearchNotebook,
  saveResearchNotebook,
  upsertResearchNote,
  deleteResearchNote,
  getRelationshipLabel,
  RESEARCH_TAGS,
} from "@/lib/scholarly-engine";
import type { VisitPlanStop } from "@/types/tour";

// =============================================================================
// 1. CITATION CARD
// =============================================================================

export interface CitationCardProps {
  stop: VisitPlanStop;
  museumName: string;
  museumCity: string;
  museumId: string;
  language?: string;
}

export function CitationCard({
  stop,
  museumName,
  museumCity,
  museumId,
}: CitationCardProps) {
  const [style, setStyle] = useState<CitationStyle>("chicago");
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const citationData = useMemo(() =>
    extractCitationData(stop, museumName, museumCity, museumId),
    [stop, museumName, museumCity, museumId],
  );

  const citation = useMemo(() =>
    formatCitation(citationData, style),
    [citationData, style],
  );

  const handleCopy = useCallback(async () => {
    try {
      // Strip markdown italics for clipboard
      const plain = citation.replace(/\*/g, "");
      await navigator.clipboard.writeText(plain);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  }, [citation]);

  return (
    <div className="mt-2">
      <button
        onClick={() => setExpanded(prev => !prev)}
        className="flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 transition-colors py-1"
      >
        <GraduationCap className="w-3.5 h-3.5" />
        <span>Cite this work</span>
        {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-2 p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/50 dark:border-indigo-800/30">
              {/* Style selector */}
              <div className="flex gap-1 mb-2">
                {(["chicago", "mla", "bibtex"] as CitationStyle[]).map(s => (
                  <button
                    key={s}
                    onClick={() => setStyle(s)}
                    className={`px-2.5 py-1 text-[11px] rounded-lg font-medium transition-colors ${
                      style === s
                        ? "bg-indigo-600 text-white"
                        : "bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-200"
                    }`}
                  >
                    {s === "chicago" ? "Chicago 17th" : s === "mla" ? "MLA 9th" : "BibTeX"}
                  </button>
                ))}
              </div>

              {/* Citation text */}
              <div className="relative">
                <pre className="text-xs text-stone-700 dark:text-stone-300 whitespace-pre-wrap break-words font-serif leading-relaxed p-2 bg-white/60 dark:bg-stone-900/40 rounded-lg">
                  {citation.replace(/\*([^*]+)\*/g, "$1")}
                </pre>
                <button
                  onClick={handleCopy}
                  className="absolute top-1.5 right-1.5 p-1.5 rounded-md bg-white/80 dark:bg-stone-800/80 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors"
                  title="Copy citation"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-indigo-500" />
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// =============================================================================
// 2. CATALOG LINKS
// =============================================================================

export interface CatalogLinksProps {
  stop: VisitPlanStop;
  museumId: string;
}

export function CatalogLinks({ stop, museumId }: CatalogLinksProps) {
  const catalog = useMemo(
    () => buildCatalogEntry(museumId, "", stop.title),
    [museumId, stop.title],
  );

  if (!catalog) return null;

  const links = [
    catalog.catalogUrl && { label: "Museum catalog", url: catalog.catalogUrl, icon: BookOpen },
    catalog.iiifManifestUrl && { label: "IIIF manifest", url: catalog.iiifManifestUrl, icon: Layers },
    catalog.iiifViewerUrl && { label: "IIIF viewer", url: catalog.iiifViewerUrl, icon: Globe },
    catalog.apiUrl && { label: "API endpoint", url: catalog.apiUrl, icon: Link2 },
    catalog.collectionUrl && { label: "Collection search", url: catalog.collectionUrl, icon: ExternalLink },
  ].filter(Boolean) as Array<{ label: string; url: string; icon: LucideIcon }>;

  if (links.length === 0) return null;

  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {links.map((link) => (
        <a
          key={link.label}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-lg bg-stone-100 dark:bg-stone-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 transition-colors"
        >
          <link.icon className="w-3 h-3" />
          {link.label}
          <ExternalLink className="w-2.5 h-2.5 opacity-50" />
        </a>
      ))}
    </div>
  );
}

// =============================================================================
// 3. CROSS-REFERENCE PANEL
// =============================================================================

export interface CrossRefPanelProps {
  stop: VisitPlanStop;
  museumId: string;
  language?: string;
}

export function CrossRefPanel({ stop, museumId, language = "en" }: CrossRefPanelProps) {
  const [expanded, setExpanded] = useState(false);

  const crossRefs = useMemo(
    () => findCrossReferences(stop, museumId, 3),
    [stop, museumId],
  );

  if (crossRefs.length === 0) return null;

  return (
    <div className="mt-2">
      <button
        onClick={() => setExpanded(prev => !prev)}
        className="flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 transition-colors py-1"
      >
        <Layers className="w-3.5 h-3.5" />
        <span>Compare with {crossRefs.length} related work{crossRefs.length > 1 ? "s" : ""}</span>
        {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-2 space-y-2">
              {crossRefs.map((ref, i) => (
                <div
                  key={`${ref.title}-${i}`}
                  className="p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/30 dark:border-indigo-800/20"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                        {ref.title}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        {ref.artist}, {ref.date}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        {ref.museum}, {ref.city}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 flex-shrink-0">
                      {getRelationshipLabel(ref.relationship, language)}
                    </span>
                  </div>
                  <p className="text-xs text-stone-600 dark:text-stone-400 mt-2 leading-relaxed">
                    {ref.explanation}
                  </p>
                  {ref.catalogUrl && (
                    <a
                      href={ref.catalogUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 mt-2 text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                      View in collection
                    </a>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// =============================================================================
// 4. RESEARCH NOTES EDITOR
// =============================================================================

export interface ResearchNotesEditorProps {
  stop: VisitPlanStop;
  museumId: string;
  language?: string;
}

export function ResearchNotesEditor({ stop, museumId }: ResearchNotesEditorProps) {
  const [notebook, setNotebook] = useState<ResearchNotebook>(() => loadResearchNotebook());
  const [text, setText] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [saved, setSaved] = useState(false);

  const existingNote = notebook.notes[stop.id];

  // Load the existing note into the editor when the stop (or its saved note)
  // changes. Done during render so the previous stop's text is never shown.
  const noteKey = `${stop.id}|${existingNote?.text ?? ""}|${existingNote?.tags?.join(",") ?? ""}`;
  const [loadedNoteKey, setLoadedNoteKey] = useState<string | null>(null);
  if (loadedNoteKey !== noteKey) {
    setLoadedNoteKey(noteKey);
    setText(existingNote ? existingNote.text : "");
    setSelectedTags(existingNote ? existingNote.tags : []);
  }

  const handleSave = useCallback(() => {
    if (!text.trim()) return;
    const updated = upsertResearchNote(notebook, stop.id, stop.title, museumId, text.trim(), selectedTags);
    setNotebook(updated);
    saveResearchNotebook(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }, [notebook, stop.id, stop.title, museumId, text, selectedTags]);

  const handleDelete = useCallback(() => {
    const updated = deleteResearchNote(notebook, stop.id);
    setNotebook(updated);
    saveResearchNotebook(updated);
    setText("");
    setSelectedTags([]);
  }, [notebook, stop.id]);

  const toggleTag = useCallback((tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag],
    );
  }, []);

  const totalNotes = Object.keys(notebook.notes).length;

  return (
    <div className="mt-2">
      <button
        onClick={() => setExpanded(prev => !prev)}
        className="flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 transition-colors py-1"
      >
        <StickyNote className="w-3.5 h-3.5" />
        <span>
          Research notes
          {existingNote ? " (saved)" : ""}
          {totalNotes > 0 ? ` · ${totalNotes} total` : ""}
        </span>
        {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-2 p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/30 dark:border-indigo-800/20">
              {/* Text area */}
              <textarea
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder="Add research notes for this stop..."
                className="w-full h-24 p-2.5 text-sm bg-white dark:bg-stone-900/60 rounded-lg border border-indigo-200/50 dark:border-indigo-800/30 resize-y placeholder:text-stone-400 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                aria-label="Research notes"
              />

              {/* Tags */}
              <div className="flex flex-wrap gap-1 mt-2">
                {RESEARCH_TAGS.map(tag => (
                  <button
                    key={tag}
                    onClick={() => toggleTag(tag)}
                    className={`px-2 py-0.5 text-[10px] rounded-full transition-colors ${
                      selectedTags.includes(tag)
                        ? "bg-indigo-600 text-white"
                        : "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-indigo-100"
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 mt-3">
                <button
                  onClick={handleSave}
                  disabled={!text.trim()}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {saved ? <Check className="w-3.5 h-3.5" /> : <StickyNote className="w-3.5 h-3.5" />}
                  {saved ? "Saved" : existingNote ? "Update" : "Save"}
                </button>
                {existingNote && (
                  <button
                    onClick={handleDelete}
                    className="flex items-center gap-1 px-2 py-1.5 text-xs text-red-500 hover:text-red-700 transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                    Delete
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// =============================================================================
// 5. BIBLIOGRAPHY EXPORT
// =============================================================================

export interface BibliographyExportProps {
  stops: VisitPlanStop[];
  museumName: string;
  museumId: string;
  museumCity: string;
  language?: string;
}

export function BibliographyExport({
  stops,
  museumName,
  museumId,
  museumCity,
}: BibliographyExportProps) {
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState<CitationStyle>("chicago");
  const [copied, setCopied] = useState(false);

  const notebook = useMemo(() => loadResearchNotebook(), []);
  const notesMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const note of Object.values(notebook.notes)) {
      map[note.stopId] = note.text;
    }
    return map;
  }, [notebook]);

  const bib = useMemo(
    () => buildBibliography(stops, museumName, museumId, museumCity, notesMap),
    [stops, museumName, museumId, museumCity, notesMap],
  );

  const currentText = bib.formatted[style];

  const handleCopy = useCallback(async () => {
    try {
      const plain = currentText.replace(/\*/g, "");
      await navigator.clipboard.writeText(plain);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  }, [currentText]);

  const handleDownload = useCallback(() => {
    const ext = style === "bibtex" ? "bib" : "txt";
    const mime = style === "bibtex" ? "application/x-bibtex" : "text/plain";
    const plain = currentText.replace(/\*/g, "");
    const blob = new Blob([plain], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bibliography-${museumId}-${new Date().toISOString().slice(0, 10)}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  }, [currentText, style, museumId]);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 transition-colors py-1"
      >
        <FileText className="w-3.5 h-3.5" />
        <span>Export bibliography ({stops.length} works)</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center p-4"
            onClick={() => setOpen(false)}
          >
            <motion.div
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              className="bg-white dark:bg-stone-900 rounded-2xl p-5 w-full max-w-lg max-h-[80vh] overflow-y-auto shadow-xl"
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-indigo-600" />
                    Bibliography
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {bib.entries.length} works · {museumName}
                  </p>
                </div>
                <button
                  onClick={() => setOpen(false)}
                  className="p-2 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  <X className="w-4 h-4 text-stone-400" />
                </button>
              </div>

              {/* Style selector */}
              <div className="flex gap-1 mb-3">
                {(["chicago", "mla", "bibtex"] as CitationStyle[]).map(s => (
                  <button
                    key={s}
                    onClick={() => setStyle(s)}
                    className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors ${
                      style === s
                        ? "bg-indigo-600 text-white"
                        : "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-indigo-100"
                    }`}
                  >
                    {s === "chicago" ? "Chicago 17th" : s === "mla" ? "MLA 9th" : "BibTeX"}
                  </button>
                ))}
              </div>

              {/* Bibliography text */}
              <pre className="text-xs text-stone-700 dark:text-stone-300 whitespace-pre-wrap break-words font-serif leading-relaxed p-4 bg-stone-50 dark:bg-stone-800/50 rounded-xl border border-stone-200 dark:border-stone-700 max-h-[40vh] overflow-y-auto">
                {currentText.replace(/\*/g, "")}
              </pre>

              {/* Actions */}
              <div className="flex gap-2 mt-4">
                <button
                  onClick={handleDownload}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-indigo-600 text-white text-sm font-medium rounded-xl hover:bg-indigo-700 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download .{style === "bibtex" ? "bib" : "txt"}
                </button>
                <button
                  onClick={handleCopy}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-sm rounded-xl hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// =============================================================================
// 6. SCHOLARLY TOOLBAR — Wraps all tools into one compact bar
// =============================================================================

export interface ScholarlyToolbarProps {
  stop: VisitPlanStop;
  museumName: string;
  museumCity: string;
  museumId: string;
  language?: string;
}

export function ScholarlyToolbar({
  stop,
  museumName,
  museumCity,
  museumId,
  language = "en",
}: ScholarlyToolbarProps) {
  return (
    <div className="space-y-0.5 border-t border-indigo-200/30 dark:border-indigo-800/20 pt-2 mt-3">
      <CitationCard
        stop={stop}
        museumName={museumName}
        museumCity={museumCity}
        museumId={museumId}
        language={language}
      />
      <CatalogLinks stop={stop} museumId={museumId} />
      <CrossRefPanel stop={stop} museumId={museumId} language={language} />
      <ResearchNotesEditor stop={stop} museumId={museumId} language={language} />
    </div>
  );
}
