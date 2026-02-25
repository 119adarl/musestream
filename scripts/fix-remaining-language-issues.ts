#!/usr/bin/env npx tsx
/**
 * Fix remaining Language-related type issues:
 * 1. Record<UILanguage, X> → FullLanguageRecord<X> with langRecord()
 * 2. Inline { en: ..., es: ..., he: ... } objects indexed by Language → wrap with langRecord()
 * 3. Functions accepting "en" | "es" | "he" → Language
 */

import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";

const ROOT = path.resolve(__dirname, "..");

// Fix Record<UILanguage, X> patterns
function fixUILanguageRecords() {
  let output: string;
  try {
    output = execSync(
      `rg "Record<UILanguage," --files-with-matches -g "*.ts" -g "*.tsx" src/`,
      { cwd: ROOT, encoding: "utf-8" }
    );
  } catch { return; }
  
  for (const file of output.trim().split("\n").filter(Boolean)) {
    const fullPath = path.resolve(ROOT, file);
    let content = fs.readFileSync(fullPath, "utf-8");
    
    // Add imports if needed
    if (!content.includes("langRecord") && content.includes("Record<UILanguage,")) {
      // Add langRecord import
      if (content.includes("from \"@/lib/i18n/languages\"") || content.includes("from '@/lib/i18n/languages'")) {
        // Already has some import from languages
        const importMatch = content.match(/import\s+(?:type\s+)?{([^}]*)}\s+from\s+["']@\/lib\/i18n\/languages["']/);
        if (importMatch) {
          const existing = importMatch[1].split(",").map(s => s.trim()).filter(Boolean);
          if (!existing.includes("langRecord")) {
            // Need to add runtime import
            const typeImportRegex = /import\s+type\s+{([^}]*)}\s+from\s+["']@\/lib\/i18n\/languages["'];?/;
            const runtimeImportRegex = /import\s+{([^}]*)}\s+from\s+["']@\/lib\/i18n\/languages["'];?/;
            
            if (typeImportRegex.test(content)) {
              // Has type import, add runtime import after it
              content = content.replace(typeImportRegex, (match) => {
                return `${match}\nimport { langRecord, getLocalizedTemplate } from "@/lib/i18n/languages";`;
              });
            } else if (runtimeImportRegex.test(content)) {
              // Has runtime import, add to it
              content = content.replace(runtimeImportRegex, (match, imports) => {
                const items = imports.split(",").map((s: string) => s.trim()).filter(Boolean);
                if (!items.includes("langRecord")) items.push("langRecord");
                if (!items.includes("getLocalizedTemplate")) items.push("getLocalizedTemplate");
                return `import { ${items.join(", ")} } from "@/lib/i18n/languages";`;
              });
            }
          }
        }
      }
    }
    
    // Replace Record<UILanguage, to FullLanguageRecord<
    content = content.replace(/Record<UILanguage,\s*/g, "FullLanguageRecord<");
    
    // Add FullLanguageRecord to type imports if needed
    if (content.includes("FullLanguageRecord") && !content.includes("FullLanguageRecord }") && !content.includes("FullLanguageRecord,")) {
      content = content.replace(
        /import\s+type\s+{([^}]*)}\s+from\s+["']@\/lib\/i18n\/languages["']/,
        (match, imports) => {
          const items = imports.split(",").map((s: string) => s.trim()).filter(Boolean);
          if (!items.includes("FullLanguageRecord")) items.push("FullLanguageRecord");
          return `import type { ${items.join(", ")} } from "@/lib/i18n/languages"`;
        }
      );
    }
    
    fs.writeFileSync(fullPath, content, "utf-8");
    console.log(`  Fixed Record<UILanguage>: ${file}`);
  }
}

// Fix inline objects { en: ..., es: ..., he: ... } that are indexed with Language
// These need to use getLocalizedTemplate() or be wrapped with langRecord()
function fixInlineObjects() {
  // Files from tsc errors that have "can't be used to index type { en: ..., es: ..., he: ... }"
  const files = [
    "src/components/post-tour-recommendations.tsx",
    "src/components/pre-visit-planner.tsx",
    "src/components/recommendations-panel.tsx",
  ];
  
  for (const file of files) {
    const fullPath = path.resolve(ROOT, file);
    if (!fs.existsSync(fullPath)) continue;
    let content = fs.readFileSync(fullPath, "utf-8");
    
    // Add getLocalizedTemplate import if not present
    if (!content.includes("getLocalizedTemplate")) {
      if (content.includes("from \"@/lib/i18n/languages\"") || content.includes("from '@/lib/i18n/languages'")) {
        const typeImportRegex = /import\s+type\s+\{([^}]*)\}\s+from\s+["']@\/lib\/i18n\/languages["'];?/;
        const runtimeImportRegex = /import\s+\{([^}]*)\}\s+from\s+["']@\/lib\/i18n\/languages["'];?/;
        
        if (runtimeImportRegex.test(content)) {
          content = content.replace(runtimeImportRegex, (match, imports) => {
            const items = imports.split(",").map((s: string) => s.trim()).filter(Boolean);
            if (!items.includes("getLocalizedTemplate")) items.push("getLocalizedTemplate");
            return `import { ${items.join(", ")} } from "@/lib/i18n/languages";`;
          });
        } else if (typeImportRegex.test(content)) {
          content = content.replace(typeImportRegex, (match) => {
            return `${match}\nimport { getLocalizedTemplate } from "@/lib/i18n/languages";`;
          });
        }
      }
    }
    
    // Replace patterns like `LABELS[key][language]` with `getLocalizedTemplate(LABELS[key], language)`
    // This is tricky to do generically, but we can handle the common patterns
    
    // Pattern: someObject[language] where someObject is typed as { en: string; es: string; he: string }
    // Change to: getLocalizedTemplate(someObject, language)
    content = content.replace(
      /(\w+Label|catLabel|periodLabel|movementLabel)\[language\]/g,
      "getLocalizedTemplate($1 as Record<string, string>, language)"
    );
    
    fs.writeFileSync(fullPath, content, "utf-8");
    console.log(`  Fixed inline objects: ${file}`);
  }
}

// Fix old "en" | "es" | "he" type references
function fixOldLanguageLiterals() {
  const patterns = [
    '"en" | "es" | "he"',
    "'en' | 'es' | 'he'",
  ];
  
  for (const pattern of patterns) {
    let output: string;
    try {
      output = execSync(
        `rg "${pattern.replace(/"/g, '\\"')}" --files-with-matches -g "*.ts" -g "*.tsx" src/`,
        { cwd: ROOT, encoding: "utf-8" }
      );
    } catch { continue; }
    
    for (const file of output.trim().split("\n").filter(Boolean)) {
      const fullPath = path.resolve(ROOT, file);
      let content = fs.readFileSync(fullPath, "utf-8");
      
      // Only replace in parameter type positions, not in other contexts
      content = content.replace(
        /:\s*"en"\s*\|\s*"es"\s*\|\s*"he"\s*(?=\s*[;,)\]}])/g,
        ": Language"
      );
      content = content.replace(
        /:\s*"en"\s*\|\s*"es"\s*\|\s*"he"\s*\|\s*undefined/g,
        ": Language | undefined"
      );
      
      fs.writeFileSync(fullPath, content, "utf-8");
      console.log(`  Fixed old Language literal: ${file}`);
    }
  }
}

fixUILanguageRecords();
fixInlineObjects();
fixOldLanguageLiterals();
console.log("Done!");
