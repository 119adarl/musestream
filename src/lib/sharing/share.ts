/**
 * =============================================================================
 * SHARE GENERATOR - Create shareable content after the visit
 * =============================================================================
 * 
 * Sharing is:
 * - Optional
 * - After the visit
 * - Personal and beautiful
 */

import type {
  SavedMoment,
  VisitJournal,
  ShareableContent,
  ShareFormat,
  SharePlatform,
  QuoteTemplate,
  SharingPrivacy,
} from "./types";
import { DEFAULT_PRIVACY } from "./types";

// =============================================================================
// QUOTE TEMPLATES
// =============================================================================

const QUOTE_TEMPLATES: QuoteTemplate[] = [
  {
    id: "minimal-light",
    style: "minimal",
    background: "solid",
    fontFamily: "system-ui",
    colors: { background: "#FAFAF9", text: "#1C1917", accent: "#A16207" },
  },
  {
    id: "minimal-dark",
    style: "minimal",
    background: "solid",
    fontFamily: "system-ui",
    colors: { background: "#1C1917", text: "#FAFAF9", accent: "#FCD34D" },
  },
  {
    id: "elegant-cream",
    style: "elegant",
    background: "gradient",
    fontFamily: "Georgia, serif",
    colors: { background: "#FEF3C7", text: "#78350F", accent: "#92400E" },
  },
  {
    id: "bold-terracotta",
    style: "bold",
    background: "solid",
    fontFamily: "system-ui",
    colors: { background: "#C2410C", text: "#FFFFFF", accent: "#FED7AA" },
  },
  {
    id: "artistic-blur",
    style: "artistic",
    background: "blur",
    fontFamily: "Georgia, serif",
    colors: { background: "#000000", text: "#FFFFFF", accent: "#D4D4D8" },
  },
];

// =============================================================================
// SHARE GENERATOR
// =============================================================================

export class ShareGenerator {
  private privacy: SharingPrivacy = DEFAULT_PRIVACY;
  
  setPrivacy(privacy: Partial<SharingPrivacy>): void {
    this.privacy = { ...this.privacy, ...privacy };
  }
  
  /**
   * Generate shareable content for a moment
   */
  async generateMomentShare(
    moment: SavedMoment,
    format: ShareFormat = "card"
  ): Promise<ShareableContent> {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.privacy.shareExpirationDays);
    
    let text = "";
    
    switch (moment.type) {
      case "quote":
        text = this.formatQuote(moment);
        break;
      case "reflection":
        text = this.formatReflection(moment);
        break;
      case "artwork":
        text = this.formatArtwork(moment);
        break;
      case "discovery":
        text = this.formatDiscovery(moment);
        break;
      case "question":
        text = this.formatQuestion(moment);
        break;
      default:
        text = moment.content.text;
    }
    
    return {
      shareId: crypto.randomUUID(),
      type: "moment",
      sourceId: moment.id,
      format,
      content: {
        text,
        imageUrl: moment.content.imageUrl,
      },
      platforms: this.getAvailablePlatforms(format),
      createdAt: new Date(),
      expiresAt,
    };
  }
  
  /**
   * Generate shareable content for a reflection
   */
  async generateReflectionShare(
    reflection: string,
    museumName: string,
    visitDate: Date
  ): Promise<ShareableContent> {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.privacy.shareExpirationDays);
    
    let text = `"${reflection}"`;
    
    if (this.privacy.includeMuseumName) {
      text += `\n\n— ${museumName}`;
    }
    
    if (this.privacy.includeDate) {
      text += `, ${visitDate.toLocaleDateString()}`;
    }
    
    return {
      shareId: crypto.randomUUID(),
      type: "reflection",
      sourceId: crypto.randomUUID(),
      format: "quote_card",
      content: { text },
      platforms: this.getAvailablePlatforms("quote_card"),
      createdAt: new Date(),
      expiresAt,
    };
  }
  
  /**
   * Generate shareable journal summary
   */
  async generateJournalShare(
    journal: VisitJournal
  ): Promise<ShareableContent> {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.privacy.shareExpirationDays);
    
    const lines: string[] = [];
    
    if (this.privacy.includeMuseumName) {
      lines.push(journal.museumName);
    }
    
    if (journal.summary) {
      lines.push(`${journal.summary.stopsVisited} stops • ${journal.summary.durationMinutes} minutes`);
      
      if (journal.summary.emergentTheme) {
        lines.push(`Theme: ${journal.summary.emergentTheme}`);
      }
    }
    
    if (journal.personalReflection && this.privacy.includePersonalNotes) {
      lines.push("");
      lines.push(`"${journal.personalReflection}"`);
    }
    
    // Add a few moment highlights
    const highlights = journal.moments.slice(0, 3);
    if (highlights.length > 0) {
      lines.push("");
      lines.push("Moments saved:");
      for (const moment of highlights) {
        lines.push(`• ${moment.content.text.substring(0, 50)}...`);
      }
    }
    
    return {
      shareId: crypto.randomUUID(),
      type: "journal",
      sourceId: journal.id,
      format: "journal",
      content: { text: lines.join("\n") },
      platforms: this.getAvailablePlatforms("journal"),
      createdAt: new Date(),
      expiresAt,
    };
  }
  
  /**
   * Format a quote for sharing
   */
  private formatQuote(moment: SavedMoment): string {
    const lines = [`"${moment.content.text}"`];
    
    if (moment.content.attribution) {
      lines.push(`— ${moment.content.attribution}`);
    }
    
    if (this.privacy.includeMuseumName) {
      lines.push("");
      lines.push(`at ${moment.museumName}`);
    }
    
    return lines.join("\n");
  }
  
  /**
   * Format a reflection for sharing
   */
  private formatReflection(moment: SavedMoment): string {
    const lines = [moment.content.text];
    
    if (this.privacy.includeMuseumName) {
      lines.push("");
      lines.push(`Reflecting at ${moment.museumName}`);
    }
    
    return lines.join("\n");
  }
  
  /**
   * Format an artwork moment for sharing
   */
  private formatArtwork(moment: SavedMoment): string {
    const lines: string[] = [];
    
    if (moment.content.artworkTitle) {
      lines.push(moment.content.artworkTitle);
    }
    
    if (moment.content.artistName) {
      lines.push(`by ${moment.content.artistName}`);
    }
    
    if (moment.personalNote && this.privacy.includePersonalNotes) {
      lines.push("");
      lines.push(`"${moment.personalNote}"`);
    }
    
    if (this.privacy.includeMuseumName) {
      lines.push("");
      lines.push(`at ${moment.museumName}`);
    }
    
    return lines.join("\n");
  }
  
  /**
   * Format a discovery for sharing
   */
  private formatDiscovery(moment: SavedMoment): string {
    const lines = [`Today I learned: ${moment.content.text}`];
    
    if (this.privacy.includeMuseumName) {
      lines.push("");
      lines.push(`at ${moment.museumName}`);
    }
    
    return lines.join("\n");
  }
  
  /**
   * Format a question for sharing
   */
  private formatQuestion(moment: SavedMoment): string {
    const lines = [`A question that stayed with me: ${moment.content.text}`];
    
    if (this.privacy.includeMuseumName) {
      lines.push("");
      lines.push(`from my visit to ${moment.museumName}`);
    }
    
    return lines.join("\n");
  }
  
  /**
   * Get available platforms for a format
   */
  private getAvailablePlatforms(format: ShareFormat): SharePlatform[] {
    const all: SharePlatform[] = ["copy", "native", "email"];
    
    if (format === "card" || format === "quote_card" || format === "story") {
      all.push("instagram", "save_image");
    }
    
    all.push("twitter", "whatsapp");
    
    return all;
  }
  
  /**
   * Get quote templates
   */
  getTemplates(): QuoteTemplate[] {
    return QUOTE_TEMPLATES;
  }
  
  /**
   * Execute share action
   */
  async share(
    content: ShareableContent,
    platform: SharePlatform
  ): Promise<boolean> {
    switch (platform) {
      case "copy":
        return this.copyToClipboard(content.content.text);
      
      case "native":
        return this.nativeShare(content);
      
      case "email":
        return this.emailShare(content);
      
      case "twitter":
        return this.twitterShare(content);
      
      case "whatsapp":
        return this.whatsappShare(content);
      
      default:
        return false;
    }
  }
  
  private async copyToClipboard(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }
  
  private async nativeShare(content: ShareableContent): Promise<boolean> {
    if (!navigator.share) return false;
    
    try {
      await navigator.share({
        text: content.content.text,
      });
      return true;
    } catch {
      return false;
    }
  }
  
  private emailShare(content: ShareableContent): boolean {
    const subject = encodeURIComponent("A moment from my museum visit");
    const body = encodeURIComponent(content.content.text);
    window.open(`mailto:?subject=${subject}&body=${body}`);
    return true;
  }
  
  private twitterShare(content: ShareableContent): boolean {
    const text = encodeURIComponent(content.content.text.substring(0, 280));
    window.open(`https://twitter.com/intent/tweet?text=${text}`);
    return true;
  }
  
  private whatsappShare(content: ShareableContent): boolean {
    const text = encodeURIComponent(content.content.text);
    window.open(`https://wa.me/?text=${text}`);
    return true;
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let generator: ShareGenerator | null = null;

export function getShareGenerator(): ShareGenerator {
  if (!generator) {
    generator = new ShareGenerator();
  }
  return generator;
}
