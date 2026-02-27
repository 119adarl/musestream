#!/usr/bin/env npx tsx
/**
 * Wrap inline { en: ..., es: ..., he: ... } objects with langRecord()
 * when they're assigned to FullLanguageRecord typed properties/variables.
 * 
 * Handles both single-line and multi-line patterns.
 */

import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

const FILES = [
  "src/lib/accessibility/eyes-free-engine.ts",
  "src/lib/audience/types.ts",
  "src/lib/audience/content-adapter.ts",
  "src/lib/content/content-narration.ts",
  "src/lib/errors/messages.ts",
  "src/lib/express-mode-engine.ts",
  "src/lib/masterpiece-approach.ts",
  "src/lib/museum-profiles.ts",
  "src/lib/narrative-first-builder.ts",
  "src/lib/pacing-engine.ts",
  "src/lib/pre-visit-planner.ts",
  "src/lib/recommendations/engine.ts",
  "src/lib/return-visit-digest.ts",
  "src/lib/subtle-achievements.ts",
  "src/lib/tour-closing-dispatcher.ts",
  "src/lib/tour-quality-gate.ts",
  "src/lib/tts/guide-characters.ts",
  "src/lib/voice-qa-engine.ts",
  "src/components/express-mode.tsx",
  "src/components/pre-visit-planner.tsx",
  "src/components/qr-anchor-scanner.tsx",
  "src/components/tour-preview.tsx",
  "src/components/visit/couple-controls.tsx",
  "src/app/api/qa/route.ts",
  "src/app/api/tour/generate/route.ts",
  "src/app/start/page.tsx",
  "src/app/visit/page.tsx",
];

function wrapInlineLangObjects(filePath: string): number {
  const fullPath = path.resolve(ROOT, filePath);
  if (!fs.existsSync(fullPath)) return 0;
  
  let content = fs.readFileSync(fullPath, "utf-8");
  let fixes = 0;
  
  // Ensure langRecord is imported
  if (!content.includes("langRecord")) {
    const importPatterns = [
      /(import\s+type\s+\{[^}]*\}\s+from\s+["']@\/lib\/i18n\/languages["'];?)/,
      /(import\s+\{[^}]*\}\s+from\s+["']@\/lib\/i18n\/languages["'];?)/,
    ];
    
    let added = false;
    for (const pattern of importPatterns) {
      if (pattern.test(content)) {
        content = content.replace(pattern, `$1\nimport { langRecord } from "@/lib/i18n/languages";`);
        added = true;
        break;
      }
    }
    
    if (!added) {
      // Check for relative imports
      const relPatterns = [
        /(import\s+(?:type\s+)?\{[^}]*\}\s+from\s+["']\.\.?\/[^"']*languages["'];?)/,
      ];
      for (const pattern of relPatterns) {
        const match = content.match(pattern);
        if (match) {
          const importPath = match[0].match(/from\s+["']([^"']+)["']/)?.[1] || "@/lib/i18n/languages";
          content = content.replace(pattern, `$1\nimport { langRecord } from "${importPath}";`);
          added = true;
          break;
        }
      }
    }
  }
  
  // Pattern 1: Single-line { en: "...", es: "...", he: "..." }
  // that is NOT already inside langRecord( or langRecordMap(
  const singleLinePattern = /(?<!langRecord\()(?<!langRecordMap\()\{\s*en:\s*(?:"[^"]*"|'[^']*'|\{[^}]*\}|`[^`]*`)[^}]*(?:es:|he:)[^}]*\}/g;
  
  // Instead of regex, let's go line by line and find { en: patterns
  const lines = content.split("\n");
  const newLines: string[] = [];
  let i = 0;
  
  while (i < lines.length) {
    const line = lines[i];
    
    // Check for single-line { en: "...", ... } pattern
    // that is NOT already wrapped with langRecord
    if (line.includes("{ en:") && !line.includes("langRecord(") && !line.includes("langRecordMap(")) {
      // Check if this appears to be a language object (has es: or he: on same line)
      if ((line.includes("es:") || line.includes("he:")) && !line.includes("entries:")) {
        // Find the { en: start position
        const idx = line.indexOf("{ en:");
        // Find the matching closing }
        let depth = 0;
        let closeIdx = -1;
        for (let j = idx; j < line.length; j++) {
          if (line[j] === "{") depth++;
          if (line[j] === "}") {
            depth--;
            if (depth === 0) {
              closeIdx = j;
              break;
            }
          }
        }
        
        if (closeIdx > idx) {
          const before = line.slice(0, idx);
          const obj = line.slice(idx, closeIdx + 1);
          const after = line.slice(closeIdx + 1);
          newLines.push(before + "langRecord(" + obj + ")" + after);
          fixes++;
          i++;
          continue;
        }
      }
    }
    
    // Check for multi-line { en: { ... on its own line or with assignment
    // Pattern: variable = { \n  en: { ... }, \n  es: { ... }, \n  he: { ... }, \n }
    if (line.match(/=\s*\{$/) && i + 1 < lines.length && lines[i + 1].trim().startsWith("en:")) {
      // Check if NOT already wrapped
      if (!line.includes("langRecord(") && !line.includes("langRecordMap(")) {
        // Find the matching closing }
        let depth = 0;
        let closeLineIdx = -1;
        for (let j = i; j < lines.length; j++) {
          for (const ch of lines[j]) {
            if (ch === "{") depth++;
            if (ch === "}") {
              depth--;
              if (depth === 0) {
                closeLineIdx = j;
                break;
              }
            }
          }
          if (closeLineIdx >= 0) break;
        }
        
        if (closeLineIdx > i) {
          // Check: is this a lang-keyed object (keys are en/es/he only)?
          let isLangKeyed = true;
          for (let j = i + 1; j < closeLineIdx; j++) {
            const trimmed = lines[j].trim();
            if (trimmed.startsWith("en:") || trimmed.startsWith("es:") || trimmed.startsWith("he:") ||
                trimmed.startsWith("fr:") || trimmed.startsWith("de:") || trimmed.startsWith("zh:") ||
                trimmed.startsWith("ja:") || trimmed.startsWith("ar:") ||
                trimmed === "" || trimmed.startsWith("//") || trimmed.startsWith("}") || trimmed.startsWith("{")) {
              continue;
            }
            isLangKeyed = false;
            break;
          }
          
          if (isLangKeyed) {
            // Wrap: = { → = langRecord({  and  }; → });
            newLines.push(line.replace(/=\s*\{$/, "= langRecord({"));
            for (let j = i + 1; j < closeLineIdx; j++) {
              newLines.push(lines[j]);
            }
            const closeLine = lines[closeLineIdx];
            newLines.push(closeLine.replace(/\}(;?)$/, "})$1"));
            fixes++;
            i = closeLineIdx + 1;
            continue;
          }
        }
      }
    }
    
    newLines.push(line);
    i++;
  }
  
  if (fixes > 0) {
    fs.writeFileSync(fullPath, newLines.join("\n"), "utf-8");
  }
  
  return fixes;
}

let total = 0;
for (const file of FILES) {
  try {
    const count = wrapInlineLangObjects(file);
    if (count > 0) {
      console.log(`  ${file}: wrapped ${count} inline lang objects`);
      total += count;
    }
  } catch (e: any) {
    console.error(`  ERROR ${file}: ${e.message}`);
  }
}
console.log(`\nTotal: wrapped ${total} inline lang objects`);
