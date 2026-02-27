#!/usr/bin/env npx tsx
/**
 * Wrap multi-line { en: ..., es: ..., he: ... } objects with langRecord()
 * Pattern:
 *   propName: {
 *     en: "...",
 *     es: "...",
 *     he: "...",
 *   },
 * →
 *   propName: langRecord({
 *     en: "...",
 *     es: "...",
 *     he: "...",
 *   }),
 */

import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";

const ROOT = path.resolve(__dirname, "..");
const LANG_CODES = new Set(["en", "es", "he", "fr", "de", "zh", "ja", "ar"]);

function getErrorFiles(): string[] {
  try {
    const output = execSync(
      `npx tsc --noEmit 2>&1 | grep "missing.*fr\\|missing.*de\\|missing.*zh\\|missing.*ja\\|missing.*ar" | sed 's/(.*//' | sort -u`,
      { cwd: ROOT, encoding: "utf-8", timeout: 60000 }
    );
    return output.trim().split("\n").filter(Boolean);
  } catch (e: any) {
    if (e.stdout) {
      return e.stdout.toString().trim().split("\n").filter(Boolean);
    }
    return [];
  }
}

function fixFile(filePath: string): number {
  const fullPath = path.resolve(ROOT, filePath);
  if (!fs.existsSync(fullPath)) return 0;
  
  let content = fs.readFileSync(fullPath, "utf-8");
  let fixes = 0;
  
  // Add langRecord import if needed
  if (!content.includes("langRecord")) {
    const patterns = [
      { match: /import\s+\{([^}]*)\}\s+from\s+["'](@\/lib\/i18n\/languages)["'];?/, type: "runtime" },
      { match: /import\s+type\s+\{([^}]*)\}\s+from\s+["'](@\/lib\/i18n\/languages)["'];?/, type: "type" },
      { match: /import\s+\{([^}]*)\}\s+from\s+["'](\.\.?\/[^"']*languages)["'];?/, type: "runtime" },
      { match: /import\s+type\s+\{([^}]*)\}\s+from\s+["'](\.\.?\/[^"']*languages)["'];?/, type: "type" },
    ];
    
    for (const p of patterns) {
      const m = content.match(p.match);
      if (m) {
        if (p.type === "runtime") {
          const items = m[1].split(",").map(s => s.trim()).filter(Boolean);
          if (!items.includes("langRecord")) items.push("langRecord");
          content = content.replace(p.match, `import { ${items.join(", ")} } from "${m[2]}";`);
        } else {
          content = content.replace(p.match, `$&\nimport { langRecord } from "${m[2]}";`);
        }
        break;
      }
    }
  }
  
  const lines = content.split("\n");
  const newLines: string[] = [];
  let i = 0;
  
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    
    // Pattern: single-line { en: "...", es: "...", he: "..." }
    if (trimmed.includes("{ en:") && !trimmed.includes("langRecord(") && !trimmed.includes("langRecordMap(") && !trimmed.includes("entries:")) {
      if (trimmed.includes("es:") || trimmed.includes("he:")) {
        const idx = line.indexOf("{ en:");
        let depth = 0;
        let closeIdx = -1;
        for (let j = idx; j < line.length; j++) {
          if (line[j] === "{") depth++;
          if (line[j] === "}") {
            depth--;
            if (depth === 0) { closeIdx = j; break; }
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
    
    // Pattern: multi-line property: {  \n  en: ...
    // Look for lines ending with `: {` or `= {` where next meaningful line starts with a lang code
    const openMatch = trimmed.match(/^(\w+)\s*:\s*\{$/) || trimmed.match(/^(\w+)\s*=\s*\{$/);
    if (openMatch && !line.includes("langRecord(") && !line.includes("langRecordMap(")) {
      // Peek at the next non-empty line
      let nextIdx = i + 1;
      while (nextIdx < lines.length && lines[nextIdx].trim() === "") nextIdx++;
      
      if (nextIdx < lines.length) {
        const nextTrimmed = lines[nextIdx].trim();
        const firstKeyMatch = nextTrimmed.match(/^(?:"([^"]+)"|'([^']+)'|(\w+))\s*:/);
        const firstKey = firstKeyMatch ? (firstKeyMatch[1] || firstKeyMatch[2] || firstKeyMatch[3]) : null;
        
        if (firstKey && LANG_CODES.has(firstKey)) {
          // This is a language-keyed object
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
            // Verify ALL top-level keys are language codes
            let allLang = true;
            let innerDepth = 0;
            for (let j = i + 1; j < closeLineIdx; j++) {
              const lt = lines[j].trim();
              // Track depth to skip inner objects
              for (const ch of lines[j]) {
                if (ch === "{") innerDepth++;
                if (ch === "}") innerDepth--;
              }
              
              if (innerDepth === 0 || (innerDepth === 0 && lt !== "")) {
                const keyMatch = lt.match(/^(?:"([^"]+)"|'([^']+)'|(\w+))\s*:/);
                if (keyMatch) {
                  const key = keyMatch[1] || keyMatch[2] || keyMatch[3];
                  if (!LANG_CODES.has(key)) {
                    allLang = false;
                    break;
                  }
                }
              }
            }
            
            if (allLang) {
              // Wrap: `: {` → `: langRecord({`  and  `},` → `}),`  or  `};` → `});`
              const openLine = line.replace(/:\s*\{$/, ": langRecord({").replace(/=\s*\{$/, "= langRecord({");
              newLines.push(openLine);
              for (let j = i + 1; j < closeLineIdx; j++) {
                newLines.push(lines[j]);
              }
              const closeLine = lines[closeLineIdx];
              newLines.push(closeLine.replace(/\}(,?)$/, "})$1").replace(/\}(;?)$/, "})$1"));
              fixes++;
              i = closeLineIdx + 1;
              continue;
            }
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

console.log("Getting files with missing language errors from tsc...");
const errorFiles = getErrorFiles();
console.log(`Found ${errorFiles.length} files with errors`);

// Also include all files with FullLanguageRecord that might have unwrapped objects
let allFiles: string[];
try {
  const output = execSync(
    `rg "FullLanguageRecord" --files-with-matches -g "*.ts" -g "*.tsx" src/`,
    { cwd: ROOT, encoding: "utf-8" }
  );
  allFiles = [...new Set([...errorFiles, ...output.trim().split("\n").filter(Boolean)])];
} catch {
  allFiles = errorFiles;
}

console.log(`Processing ${allFiles.length} files total...`);

let total = 0;
for (const file of allFiles) {
  try {
    const count = fixFile(file);
    if (count > 0) {
      console.log(`  ${file}: wrapped ${count} objects`);
      total += count;
    }
  } catch (e: any) {
    console.error(`  ERROR ${file}: ${e.message}`);
  }
}
console.log(`\nTotal: wrapped ${total} objects`);
