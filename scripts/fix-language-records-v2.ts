#!/usr/bin/env npx tsx
/**
 * V2: Wraps FullLanguageRecord object literals with langRecord().
 * Only handles the wrapping (imports and type replacement already done).
 */

import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";

const ROOT = path.resolve(__dirname, "..");

function getFiles(): string[] {
  const output = execSync(
    `rg "FullLanguageRecord<" --files-with-matches -g "*.ts" -g "*.tsx" src/`,
    { cwd: ROOT, encoding: "utf-8" }
  );
  return output
    .trim()
    .split("\n")
    .filter((f) => !f.includes("i18n/languages.ts"));
}

function wrapWithLangRecord(filePath: string): number {
  const fullPath = path.resolve(ROOT, filePath);
  const content = fs.readFileSync(fullPath, "utf-8");
  let wraps = 0;

  // Strategy: find patterns like `FullLanguageRecord<...> = {` (possibly multi-line)
  // and wrap the object literal with langRecord()
  
  // Pattern 1: Single-line type - `FullLanguageRecord<X> = {`
  // Pattern 2: Multi-line type - `FullLanguageRecord<{\n...\n}> = {`
  
  // We need to find all `= {` that are part of FullLanguageRecord assignments
  // and aren't already wrapped with langRecord
  
  const lines = content.split("\n");
  const result: string[] = [];
  
  // Track whether we're inside a FullLanguageRecord type declaration
  let inFullLangRecordDecl = false;
  let angleDepth = 0;
  
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    
    // Check if this line starts a FullLanguageRecord declaration
    if (line.includes("FullLanguageRecord<") && !line.includes("langRecord(")) {
      inFullLangRecordDecl = true;
      angleDepth = 0;
      // Count angle brackets to track when the type parameter closes
      for (const ch of line) {
        if (ch === "<") angleDepth++;
        if (ch === ">") angleDepth--;
      }
      
      // Check if the assignment is on this same line
      if (angleDepth <= 0 && line.includes("= {")) {
        line = line.replace(/=\s*\{/, "= langRecord({");
        inFullLangRecordDecl = false;
        
        // Find the matching closing brace
        let braceCount = 0;
        for (const ch of line) {
          if (ch === "{") braceCount++;
          if (ch === "}") braceCount--;
        }
        
        if (braceCount === 0) {
          // Single-line object - replace }; with });
          line = line.replace(/\}\s*;/, "});");
          // or just } at end
          if (!line.includes(");")) {
            line = line.replace(/\}(\s*)$/, "})$1");
          }
          wraps++;
          result.push(line);
          continue;
        }
        
        // Multi-line object - need to find closing brace
        result.push(line);
        i++;
        while (i < lines.length && braceCount > 0) {
          const currentLine = lines[i];
          for (const ch of currentLine) {
            if (ch === "{") braceCount++;
            if (ch === "}") braceCount--;
          }
          
          if (braceCount === 0) {
            // Closing line
            let closingLine = currentLine;
            if (closingLine.trimEnd().endsWith("};")) {
              closingLine = closingLine.replace(/\}\s*;/, "});");
            } else if (closingLine.trimEnd().endsWith("}")) {
              closingLine = closingLine.replace(/\}(\s*)$/, "})$1");
            }
            result.push(closingLine);
          } else {
            result.push(currentLine);
          }
          i++;
        }
        wraps++;
        i--; // compensate for outer loop increment
        continue;
      }
      
      result.push(line);
      continue;
    }
    
    // We're tracking a multi-line FullLanguageRecord type
    if (inFullLangRecordDecl) {
      for (const ch of line) {
        if (ch === "<") angleDepth++;
        if (ch === ">") angleDepth--;
      }
      
      // Type parameter closed AND we see the assignment
      if (angleDepth <= 0 && line.includes("= {") && !line.includes("langRecord(")) {
        line = line.replace(/=\s*\{/, "= langRecord({");
        inFullLangRecordDecl = false;
        
        // Find matching close
        let braceCount = 0;
        for (const ch of line) {
          if (ch === "{") braceCount++;
          if (ch === "}") braceCount--;
        }
        
        if (braceCount === 0) {
          line = line.replace(/\}\s*;/, "});");
          wraps++;
          result.push(line);
          continue;
        }
        
        result.push(line);
        i++;
        while (i < lines.length && braceCount > 0) {
          const currentLine = lines[i];
          for (const ch of currentLine) {
            if (ch === "{") braceCount++;
            if (ch === "}") braceCount--;
          }
          
          if (braceCount === 0) {
            let closingLine = currentLine;
            if (closingLine.trimEnd().endsWith("};")) {
              closingLine = closingLine.replace(/\}\s*;/, "});");
            } else if (closingLine.trimEnd().endsWith("}")) {
              closingLine = closingLine.replace(/\}(\s*)$/, "})$1");
            }
            result.push(closingLine);
          } else {
            result.push(currentLine);
          }
          i++;
        }
        wraps++;
        i--;
        continue;
      } else if (angleDepth <= 0 && !line.includes("=")) {
        // Type closed but no assignment on this line - check next lines
        // Continue tracking
      } else if (angleDepth <= 0) {
        inFullLangRecordDecl = false;
      }
      
      result.push(line);
      continue;
    }
    
    result.push(line);
  }
  
  const newContent = result.join("\n");
  if (newContent !== content) {
    fs.writeFileSync(fullPath, newContent, "utf-8");
  }
  
  return wraps;
}

const files = getFiles();
console.log(`Found ${files.length} files to check for wrapping`);

let totalWraps = 0;
for (const file of files) {
  try {
    const count = wrapWithLangRecord(file);
    if (count > 0) {
      console.log(`  ${file}: wrapped ${count} literals`);
      totalWraps += count;
    }
  } catch (e: any) {
    console.log(`  ERROR ${file}: ${e.message}`);
  }
}

console.log(`Total: wrapped ${totalWraps} object literals`);
