/**
 * =============================================================================
 * MOMENT CAPTURE - Save moments during the visit
 * =============================================================================
 * 
 * Capturing is quiet and personal.
 * Sharing comes later.
 */

import { v4 as uuidv4 } from "uuid";
import type {
  SavedMoment,
  MomentType,
  MomentContent,
  VisitJournal,
  JournalSummary,
} from "./types";

// =============================================================================
// MOMENT MANAGER
// =============================================================================

export class MomentManager {
  private currentJournal: VisitJournal | null = null;
  private listeners: Set<(journal: VisitJournal) => void> = new Set();
  
  /**
   * Start a new visit journal
   */
  startVisit(
    userId: string,
    museumId: string,
    museumName: string,
    tourTheme: string
  ): VisitJournal {
    this.currentJournal = {
      id: uuidv4(),
      userId,
      visitDate: new Date(),
      museumId,
      museumName,
      tourTheme,
      moments: [],
      shared: false,
    };
    
    this.notifyListeners();
    return this.currentJournal;
  }
  
  /**
   * Save a moment
   */
  saveMoment(
    type: MomentType,
    stopId: string,
    stopTitle: string,
    content: MomentContent,
    personalNote?: string
  ): SavedMoment | null {
    if (!this.currentJournal) return null;
    
    const moment: SavedMoment = {
      id: uuidv4(),
      type,
      savedAt: new Date(),
      stopId,
      stopTitle,
      museumId: this.currentJournal.museumId,
      museumName: this.currentJournal.museumName,
      content,
      personalNote,
      shared: false,
    };
    
    this.currentJournal.moments.push(moment);
    this.notifyListeners();
    
    return moment;
  }
  
  /**
   * Save a quote from the guide
   */
  saveQuote(
    stopId: string,
    stopTitle: string,
    quote: string,
    attribution?: string
  ): SavedMoment | null {
    return this.saveMoment(
      "quote",
      stopId,
      stopTitle,
      {
        text: quote,
        attribution: attribution || "Museum Guide",
      }
    );
  }
  
  /**
   * Save a personal reflection
   */
  saveReflection(
    stopId: string,
    stopTitle: string,
    reflection: string
  ): SavedMoment | null {
    return this.saveMoment(
      "reflection",
      stopId,
      stopTitle,
      { text: reflection }
    );
  }
  
  /**
   * Save an artwork moment
   */
  saveArtwork(
    stopId: string,
    stopTitle: string,
    artworkTitle: string,
    artistName: string,
    imageUrl?: string,
    personalNote?: string
  ): SavedMoment | null {
    return this.saveMoment(
      "artwork",
      stopId,
      stopTitle,
      {
        text: artworkTitle,
        artworkTitle,
        artistName,
        imageUrl,
      },
      personalNote
    );
  }
  
  /**
   * Save a discovery
   */
  saveDiscovery(
    stopId: string,
    stopTitle: string,
    discovery: string
  ): SavedMoment | null {
    return this.saveMoment(
      "discovery",
      stopId,
      stopTitle,
      { text: discovery }
    );
  }
  
  /**
   * Save a lingering question
   */
  saveQuestion(
    stopId: string,
    stopTitle: string,
    question: string
  ): SavedMoment | null {
    return this.saveMoment(
      "question",
      stopId,
      stopTitle,
      { text: question }
    );
  }
  
  /**
   * Add personal note to existing moment
   */
  addNote(momentId: string, note: string): boolean {
    if (!this.currentJournal) return false;
    
    const moment = this.currentJournal.moments.find(m => m.id === momentId);
    if (!moment) return false;
    
    moment.personalNote = note;
    this.notifyListeners();
    return true;
  }
  
  /**
   * Remove a saved moment
   */
  removeMoment(momentId: string): boolean {
    if (!this.currentJournal) return false;
    
    const index = this.currentJournal.moments.findIndex(m => m.id === momentId);
    if (index === -1) return false;
    
    this.currentJournal.moments.splice(index, 1);
    this.notifyListeners();
    return true;
  }
  
  /**
   * End visit and generate summary
   */
  endVisit(personalReflection?: string): VisitJournal | null {
    if (!this.currentJournal) return null;
    
    // Add overall reflection
    if (personalReflection) {
      this.currentJournal.personalReflection = personalReflection;
    }
    
    // Generate summary
    this.currentJournal.summary = this.generateSummary();
    
    const journal = this.currentJournal;
    this.currentJournal = null;
    this.notifyListeners();
    
    return journal;
  }
  
  /**
   * Generate journal summary
   */
  private generateSummary(): JournalSummary {
    if (!this.currentJournal) {
      return { durationMinutes: 0, stopsVisited: 0 };
    }
    
    const moments = this.currentJournal.moments;
    const uniqueStops = new Set(moments.map(m => m.stopId));
    
    // Find favorite (most saved at same stop)
    const stopCounts = new Map<string, number>();
    for (const moment of moments) {
      stopCounts.set(moment.stopId, (stopCounts.get(moment.stopId) || 0) + 1);
    }
    
    let favoriteStopId: string | undefined;
    let maxCount = 0;
    for (const [stopId, count] of stopCounts) {
      if (count > maxCount) {
        maxCount = count;
        favoriteStopId = stopId;
      }
    }
    
    const favoriteMoment = favoriteStopId 
      ? moments.find(m => m.stopId === favoriteStopId)
      : undefined;
    
    // Detect emergent theme
    const typeCounts = new Map<MomentType, number>();
    for (const moment of moments) {
      typeCounts.set(moment.type, (typeCounts.get(moment.type) || 0) + 1);
    }
    
    let dominantType: MomentType = "artwork";
    let maxTypeCount = 0;
    for (const [type, count] of typeCounts) {
      if (count > maxTypeCount) {
        maxTypeCount = count;
        dominantType = type;
      }
    }
    
    const typeToTheme: Record<MomentType, string> = {
      artwork: "Visual discoveries",
      quote: "Words that resonated",
      reflection: "Personal insights",
      discovery: "Unexpected learnings",
      connection: "Patterns and links",
      question: "Lingering questions",
      feeling: "Emotional journey",
    };
    
    return {
      durationMinutes: Math.floor(
        (Date.now() - this.currentJournal.visitDate.getTime()) / 60000
      ),
      stopsVisited: uniqueStops.size,
      favoriteMoment,
      emergentTheme: typeToTheme[dominantType],
    };
  }
  
  /**
   * Get current journal
   */
  getCurrentJournal(): VisitJournal | null {
    return this.currentJournal;
  }
  
  /**
   * Get moments count
   */
  getMomentsCount(): number {
    return this.currentJournal?.moments.length || 0;
  }
  
  /**
   * Subscribe to changes
   */
  subscribe(callback: (journal: VisitJournal) => void): () => void {
    this.listeners.add(callback);
    if (this.currentJournal) {
      callback(this.currentJournal);
    }
    return () => this.listeners.delete(callback);
  }
  
  private notifyListeners(): void {
    if (this.currentJournal) {
      this.listeners.forEach(cb => cb(this.currentJournal!));
    }
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let manager: MomentManager | null = null;

export function getMomentManager(): MomentManager {
  if (!manager) {
    manager = new MomentManager();
  }
  return manager;
}
