#!/usr/bin/env npx tsx
/**
 * Batch script to update all Record<Language, ...> to use FullLanguageRecord + langRecord.
 * 
 * For each file:
 * 1. Add imports for FullLanguageRecord, langRecord, getLocalizedTemplate
 * 2. Replace Record<Language, X> with FullLanguageRecord<X> in type positions
 * 3. Wrap object literals with langRecord() so missing languages get English fallback
 */

import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";

const ROOT = path.resolve(__dirname, "..");

function getFiles(): string[] {
  const output = execSync(
    `rg "Record<Language," --files-with-matches -g "*.ts" -g "*.tsx" src/`,
    { cwd: ROOT, encoding: "utf-8" }
  );
  return output
    .trim()
    .split("\n")
    .filter((f) => !f.includes("spoken-script.ts") && !f.includes("i18n/languages.ts"));
}

function computeImportPath(filePath: string): string {
  const fileDir = path.dirname(path.resolve(ROOT, filePath));
  const langFile = path.resolve(ROOT, "src/lib/i18n/languages");
  let rel = path.relative(fileDir, langFile).replace(/\\/g, "/");
  if (!rel.startsWith(".")) rel = "./" + rel;
  return rel;
}

function fixFile(filePath: string): void {
  const fullPath = path.resolve(ROOT, filePath);
  let content = fs.readFileSync(fullPath, "utf-8");

  // Step 1: Add/update imports
  const importPath = computeImportPath(filePath);
  const isAtImport = content.includes("@/lib/i18n/languages") || content.includes("@/lib/i18n/languages.ts");
  
  const neededImports = {
    types: ["FullLanguageRecord"],
    values: ["langRecord", "getLocalizedTemplate"],
  };

  // Check what's already imported
  const hasFullLanguageRecord = content.includes("FullLanguageRecord");
  const hasLangRecord = content.includes("langRecord");
  const hasGetLocalizedTemplate = content.includes("getLocalizedTemplate");

  if (!hasFullLanguageRecord || !hasLangRecord || !hasGetLocalizedTemplate) {
    // Find existing Language import
    const langImportRegex = /import\s+(?:type\s+)?{([^}]*)}\s+from\s+["']([^"']*languages(?:\.ts)?)["'];?/;
    const match = content.match(langImportRegex);

    if (match) {
      const existingImports = match[1];
      const importSrc = match[2];
      const fullMatch = match[0];

      // Parse existing imports
      const existing = existingImports
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const isTypeOnly = fullMatch.includes("import type");

      // For type-only imports, we need to split: types stay as type import, values need runtime import
      if (isTypeOnly) {
        // Add FullLanguageRecord to the type import
        const typeImports = [...existing];
        if (!hasFullLanguageRecord) typeImports.push("FullLanguageRecord");
        const uniqueTypeImports = [...new Set(typeImports)];

        const newTypeImport = `import type { ${uniqueTypeImports.join(", ")} } from "${importSrc}";`;

        // Add runtime import for langRecord and getLocalizedTemplate
        const runtimeImports: string[] = [];
        if (!hasLangRecord) runtimeImports.push("langRecord");
        if (!hasGetLocalizedTemplate) runtimeImports.push("getLocalizedTemplate");

        if (runtimeImports.length > 0) {
          const newRuntimeImport = `import { ${runtimeImports.join(", ")} } from "${importSrc}";`;
          content = content.replace(fullMatch, `${newTypeImport}\n${newRuntimeImport}`);
        } else {
          content = content.replace(fullMatch, newTypeImport);
        }
      } else {
        // Regular import - just add everything
        const allImports = [...existing];
        if (!hasFullLanguageRecord) allImports.push("FullLanguageRecord");
        if (!hasLangRecord) allImports.push("langRecord");
        if (!hasGetLocalizedTemplate) allImports.push("getLocalizedTemplate");
        const uniqueImports = [...new Set(allImports)];

        const newImport = `import { ${uniqueImports.join(", ")} } from "${importSrc}";`;
        content = content.replace(fullMatch, newImport);
      }
    } else {
      // No existing Language import found - this shouldn't happen but add one
      const firstImportIdx = content.indexOf("import ");
      if (firstImportIdx >= 0) {
        const importLine = `import type { Language, FullLanguageRecord } from "${importPath}";\nimport { langRecord, getLocalizedTemplate } from "${importPath}";\n`;
        content = importLine + content;
      }
    }
  }

  // Step 2: Replace Record<Language, X> with FullLanguageRecord<X>
  // This regex matches Record<Language, followed by the type parameter
  content = content.replace(/Record<Language,\s*/g, "FullLanguageRecord<");

  // Step 3: Wrap object literals assigned to FullLanguageRecord vars with langRecord()
  // Pattern: look for FullLanguageRecord<...> = { and change to FullLanguageRecord<...> = langRecord({
  // Then find matching closing }; and change to });
  
  // We need to be smarter about this - find FullLanguageRecord assignments and wrap the value
  const lines = content.split("\n");
  const result: string[] = [];
  let i = 0;
  
  while (i < lines.length) {
    const line = lines[i];
    
    // Check if this line has a FullLanguageRecord type annotation followed by = {
    // Patterns:
    //   const X: FullLanguageRecord<...> = {
    //   FullLanguageRecord<...> = {
    //   : FullLanguageRecord<...> = {
    const assignPattern = /FullLanguageRecord<[^>]*>\s*=\s*\{/;
    
    if (assignPattern.test(line) && !line.includes("langRecord(")) {
      // Replace = { with = langRecord({
      const newLine = line.replace(/=\s*\{/, "= langRecord({");
      result.push(newLine);
      
      // Now find the matching closing brace
      let braceCount = 0;
      // Count braces in current line
      for (const ch of newLine) {
        if (ch === "{") braceCount++;
        if (ch === "}") braceCount--;
      }
      
      i++;
      while (i < lines.length && braceCount > 0) {
        const currentLine = lines[i];
        for (const ch of currentLine) {
          if (ch === "{") braceCount++;
          if (ch === "}") braceCount--;
        }
        
        if (braceCount === 0) {
          // This is the closing line - change }; to });
          const closingLine = currentLine.replace(/\}\s*;/, "});");
          // If it's just } without ; (inside another structure), add the )
          if (closingLine === currentLine && currentLine.trimEnd().endsWith("}")) {
            result.push(currentLine.replace(/\}(\s*)$/, "})$1"));
          } else {
            result.push(closingLine);
          }
        } else {
          result.push(currentLine);
        }
        i++;
      }
    } else {
      result.push(line);
      i++;
    }
  }
  
  content = result.join("\n");

  fs.writeFileSync(fullPath, content, "utf-8");
}

const files = getFiles();
console.log(`Found ${files.length} files to update`);

let updated = 0;
const errors: string[] = [];

for (const file of files) {
  try {
    fixFile(file);
    updated++;
  } catch (e: any) {
    errors.push(`${file}: ${e.message}`);
  }
}

console.log(`Updated ${updated}/${files.length} files`);
if (errors.length > 0) {
  console.log(`Errors:`);
  errors.forEach((e) => console.log(`  ${e}`));
}
