#!/usr/bin/env tsx
/**
 * Fix dangling closing braces left by the main() → describe/it migration.
 * 
 * The pattern to fix:
 *   }         ← extra closing brace from old main()
 *   (empty lines)
 *       expect(failVar).toBe(0);
 *     });
 *   });
 *
 * Should become:
 *   (empty line)
 *       expect(failVar).toBe(0);
 *     });
 *   });
 */

import * as fs from "fs";
import * as path from "path";

const TESTS_DIR = path.resolve(__dirname, "../tests");

function getTestFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      files.push(...getTestFiles(path.join(dir, entry.name)));
    } else if (entry.name.endsWith(".test.ts")) {
      files.push(path.join(dir, entry.name));
    }
  }
  return files;
}

let fixed = 0;

for (const filepath of getTestFiles(TESTS_DIR)) {
  let content = fs.readFileSync(filepath, "utf-8");

  // Pattern: } followed by blank lines followed by expect(...).toBe(0);
  // at the very end of the file (inside the describe/it wrapper)
  const pattern = /\n}\s*\n(\s*\n)*(\s*expect\(\w+\)\.toBe\(0\);\s*\n\s*\}\);\s*\n\s*\}\);\s*)$/;
  
  if (pattern.test(content)) {
    content = content.replace(pattern, "\n\n$2");
    fs.writeFileSync(filepath, content, "utf-8");
    console.log(`✅ Fixed: ${path.relative(TESTS_DIR, filepath)}`);
    fixed++;
  }
}

console.log(`\nFixed ${fixed} files.`);
