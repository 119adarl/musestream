#!/usr/bin/env npx tsx
/**
 * Fix langRecord() closings: find langRecord({ openings and ensure
 * the matching closing brace has }); instead of };
 */

import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";

const ROOT = path.resolve(__dirname, "..");

function getFiles(): string[] {
  const output = execSync(
    `rg "langRecord\\(" --files-with-matches -g "*.ts" -g "*.tsx" src/`,
    { cwd: ROOT, encoding: "utf-8" }
  );
  return output.trim().split("\n");
}

function fixClosings(filePath: string): number {
  const fullPath = path.resolve(ROOT, filePath);
  const content = fs.readFileSync(fullPath, "utf-8");
  const chars = [...content];
  const result: string[] = [];
  let fixes = 0;

  let i = 0;
  while (i < chars.length) {
    // Look for "langRecord(" pattern
    const remaining = content.slice(i);
    if (remaining.startsWith("langRecord(")) {
      // Push "langRecord(" to result
      const prefix = "langRecord(";
      result.push(prefix);
      i += prefix.length;

      // Now find the matching ')' for this langRecord call
      // The next char should be '{' (opening of the object)
      // Skip whitespace
      while (i < chars.length && /\s/.test(chars[i])) {
        result.push(chars[i]);
        i++;
      }

      if (i < chars.length && chars[i] === "{") {
        // Track parens: we need the matching ')' for the langRecord call
        // langRecord({ ... }) - we need depth tracking of ( )
        let parenDepth = 1; // we already passed the opening (
        result.push(chars[i]); // push the {
        i++;

        while (i < chars.length && parenDepth > 0) {
          const ch = chars[i];
          if (ch === "(") parenDepth++;
          if (ch === ")") parenDepth--;

          if (parenDepth === 0) {
            // This is the closing ) - it should already be here
            result.push(ch);
            i++;
            break;
          }

          result.push(ch);
          i++;
        }
      } else {
        // Not followed by { - already wrapped correctly or different pattern
        continue;
      }
    } else {
      result.push(chars[i]);
      i++;
    }
  }

  // Now check if the file has unbalanced langRecord calls
  // Alternative approach: just find langRecord({ and track brace depth to find closing
  // Then check if closing is }; or })
  
  // Let me use a different strategy: regex-based
  // Find all langRecord({ ... }; patterns and change to langRecord({ ... });
  const text = content;
  
  // Find each langRecord({ and track to its close
  let pos = 0;
  const positions: number[] = []; // positions of '}' that need ')' inserted before them
  
  while (pos < text.length) {
    const idx = text.indexOf("langRecord({", pos);
    if (idx === -1) break;
    
    // Start after langRecord({
    let braceDepth = 0;
    const searchStart = idx + "langRecord(".length; // position of the '{'
    
    for (let j = searchStart; j < text.length; j++) {
      if (text[j] === "{") braceDepth++;
      if (text[j] === "}") braceDepth--;
      
      if (braceDepth === 0) {
        // j is the position of the closing }
        // Check if next non-whitespace is ';' or ')' 
        let nextCharIdx = j + 1;
        while (nextCharIdx < text.length && /\s/.test(text[nextCharIdx])) nextCharIdx++;
        
        if (text[nextCharIdx] === ";") {
          // Pattern: }; but should be });
          // Check if there's already a ) between } and ;
          const between = text.slice(j + 1, nextCharIdx);
          if (!between.includes(")")) {
            positions.push(j + 1); // insert ) after }
            fixes++;
          }
        } else if (text[nextCharIdx] === ")") {
          // Already correct: })
        }
        break;
      }
    }
    
    pos = idx + 1;
  }
  
  // Apply fixes from end to start (so positions don't shift)
  if (positions.length > 0) {
    let fixedText = text;
    for (let k = positions.length - 1; k >= 0; k--) {
      const insertPos = positions[k];
      fixedText = fixedText.slice(0, insertPos) + ")" + fixedText.slice(insertPos);
    }
    fs.writeFileSync(fullPath, fixedText, "utf-8");
  }
  
  return fixes;
}

const files = getFiles();
let totalFixes = 0;

for (const file of files) {
  try {
    const count = fixClosings(file);
    if (count > 0) {
      console.log(`  ${file}: fixed ${count} closings`);
      totalFixes += count;
    }
  } catch (e: any) {
    console.log(`  ERROR ${file}: ${e.message}`);
  }
}

console.log(`Total: fixed ${totalFixes} closings`);
