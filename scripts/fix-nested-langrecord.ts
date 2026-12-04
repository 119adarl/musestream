#!/usr/bin/env npx tsx
/**
 * Fix nested langRecord() calls:
 * Where langRecord({...}) wraps an object whose keys are NOT language codes,
 * replace with langRecordMap({...}).
 * 
 * Pattern detected by tsc as: Type 'FullLanguageRecord<unknown>' is not assignable to type 'Record<X, FullLanguageRecord<Y>>'
 */

import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";

const ROOT = path.resolve(__dirname, "..");

const LANG_CODES = new Set(["en", "es", "he", "fr", "de", "zh", "ja", "ar"]);

function getFiles(): string[] {
  const output = execSync(
    `rg "langRecord\\(" --files-with-matches -g "*.ts" -g "*.tsx" src/`,
    { cwd: ROOT, encoding: "utf-8" }
  );
  return output.trim().split("\n").filter(Boolean);
}

function fixFile(filePath: string): number {
  const fullPath = path.resolve(ROOT, filePath);
  const content = fs.readFileSync(fullPath, "utf-8");
  let fixes = 0;

  // Find all langRecord({ positions
  let pos = 0;
  const replacements: Array<{ start: number; end: number; isNested: boolean }> = [];
  
  while (pos < content.length) {
    const idx = content.indexOf("langRecord({", pos);
    if (idx === -1) break;
    
    const openParen = idx + "langRecord(".length;
    // Find matching closing brace
    let braceDepth = 0;
    let closingBrace = -1;
    for (let j = openParen; j < content.length; j++) {
      if (content[j] === "{") braceDepth++;
      if (content[j] === "}") {
        braceDepth--;
        if (braceDepth === 0) {
          closingBrace = j;
          break;
        }
      }
    }
    
    if (closingBrace === -1) {
      pos = idx + 1;
      continue;
    }
    
    // Extract the object content between { and }
    const objectContent = content.slice(openParen + 1, closingBrace).trim();
    
    // Check the first key - is it a language code or a domain key?
    const firstKeyMatch = objectContent.match(/^\s*(?:"([^"]+)"|'([^']+)'|(\w+))\s*:/);
    if (firstKeyMatch) {
      const firstKey = firstKeyMatch[1] || firstKeyMatch[2] || firstKeyMatch[3];
      if (!LANG_CODES.has(firstKey)) {
        replacements.push({ start: idx, end: closingBrace, isNested: true });
        fixes++;
      }
    }
    
    pos = idx + 1;
  }
  
  if (replacements.length > 0) {
    // Apply replacements in reverse order to preserve positions
    let newContent = content;
    for (let i = replacements.length - 1; i >= 0; i--) {
      const { start, isNested } = replacements[i];
      if (isNested) {
        newContent = newContent.slice(0, start) + "langRecordMap({" + newContent.slice(start + "langRecord({".length);
      }
    }
    
    // Also add langRecordMap to imports
    if (newContent !== content && !newContent.includes("langRecordMap")) {
      // Add to existing import
      newContent = newContent.replace(
        /import\s+\{\s*([^}]*langRecord[^}]*)\}\s+from\s+["']@\/lib\/i18n\/languages["']/,
        (match, imports) => {
          const items = imports.split(",").map((s: string) => s.trim()).filter(Boolean);
          if (!items.includes("langRecordMap")) items.push("langRecordMap");
          return `import { ${items.join(", ")} } from "@/lib/i18n/languages"`;
        }
      );
      // Also check relative imports
      newContent = newContent.replace(
        /import\s+\{\s*([^}]*langRecord[^}]*)\}\s+from\s+["']\.\/i18n\/languages["']/,
        (match, imports) => {
          const items = imports.split(",").map((s: string) => s.trim()).filter(Boolean);
          if (!items.includes("langRecordMap")) items.push("langRecordMap");
          return `import { ${items.join(", ")} } from "./i18n/languages"`;
        }
      );
      // Check for other relative import patterns
      newContent = newContent.replace(
        /import\s+\{\s*([^}]*langRecord[^}]*)\}\s+from\s+["']\.\.\/i18n\/languages["']/,
        (match, imports) => {
          const items = imports.split(",").map((s: string) => s.trim()).filter(Boolean);
          if (!items.includes("langRecordMap")) items.push("langRecordMap");
          return `import { ${items.join(", ")} } from "../i18n/languages"`;
        }
      );
      // Deeper relative paths
      const relativePatterns = [
        /import\s+\{\s*([^}]*langRecord[^}]*)\}\s+from\s+["'](\.\.\/\.\.\/i18n\/languages)["']/,
        /import\s+\{\s*([^}]*langRecord[^}]*)\}\s+from\s+["'](\.\.\/\.\.\/\.\.\/i18n\/languages)["']/,
      ];
      for (const re of relativePatterns) {
        newContent = newContent.replace(re, (match, imports, relPath) => {
          const items = imports.split(",").map((s: string) => s.trim()).filter(Boolean);
          if (!items.includes("langRecordMap")) items.push("langRecordMap");
          return `import { ${items.join(", ")} } from "${relPath}"`;
        });
      }
    }
    
    if (newContent !== content) {
      fs.writeFileSync(fullPath, newContent, "utf-8");
    }
  }
  
  return fixes;
}

const files = getFiles();
let totalFixes = 0;

for (const file of files) {
  try {
    const count = fixFile(file);
    if (count > 0) {
      console.log(`  ${file}: fixed ${count} nested langRecord → langRecordMap`);
      totalFixes += count;
    }
  } catch (e: any) {
    console.error(`  ERROR ${file}: ${e.message}`);
  }
}

console.log(`\nTotal: fixed ${totalFixes} nested langRecord calls`);
