import * as fs from "fs";
import * as path from "path";

const FILES_NEEDING_LANGRECORDMAP = `src/lib/museum-profiles.ts
src/lib/narrative-first-builder.ts
src/lib/inspiration-mode.ts
src/lib/pre-visit-planner.ts
src/components/time-check-modal.tsx
src/lib/scriptwriter/transitions.ts
src/lib/scriptwriter/curatorial.ts
src/lib/emotional-intelligence.ts
src/lib/contemplative-pauses.ts
src/lib/credibility.ts
src/lib/reflective-conclusion.ts
src/lib/subtle-achievements.ts
src/lib/planner/future/ethical-scenario-simulator.ts
src/lib/planner/future/preference-fidelity-engine.ts
src/lib/meaningful-closing.ts
src/lib/planner/future/productive-ambiguity-engine.ts
src/components/achievements-reveal.tsx
src/lib/planner/future/interpretive-flexibility-engine.ts
src/lib/planner/future/situational-awareness-engine.ts
src/lib/planner/future/cognitive-load-regulator.ts
src/lib/planner/future/museum-identity-differentiator.ts
src/lib/tour-ending.ts
src/lib/planner/future/narrative-compression-expansion.ts
src/lib/institutional-config.ts
src/lib/tour-generation/helpers.ts
src/lib/planner/future/return-visit-intelligence.ts
src/lib/planner/future/cultural-fluidity-engine.ts
src/lib/planner/future/cross-session-concept-mastery.ts
src/lib/planner/future/social-presence-engine.ts
src/lib/planner/future/authority-calibration.ts
src/lib/grounded-qa.ts
src/lib/planner/future/cross-museum-continuity-engine.ts
src/lib/thoughtful-transitions.ts
src/lib/planner/future/long-horizon-emotional-stability.ts
src/lib/analytical-mode.ts
src/lib/planner/future/intellectual-challenge-gradient.ts
src/lib/planner/future/narrative-smoothness-engine.ts
src/lib/journey-closing.ts
src/lib/narrative-tour-builder.ts
src/lib/path-personalization.ts
src/lib/time-adjustment.ts
src/lib/discovery-mode.ts
src/lib/audience/content-adapter.ts
src/components/tour-closing.tsx
src/components/recommendations-panel.tsx`.trim().split("\n");

const FILES_NEEDING_LANGRECORD = [
  "src/lib/errors/messages.ts",
  "src/lib/express-mode-engine.ts",
];

const FILES_NEEDING_GETLOCALIZEDTEMPLATE = [
  "src/components/qr-anchor-scanner.tsx",
  "src/components/express-mode.tsx",
  "src/components/tour-preview.tsx",
];

let totalFixed = 0;

function addToImport(filePath: string, symbols: string[]) {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) {
    console.log(`SKIP (not found): ${filePath}`);
    return;
  }
  let content = fs.readFileSync(abs, "utf-8");

  for (const symbol of symbols) {
    if (content.includes(`import.*${symbol}`) || new RegExp(`import\\s+.*${symbol}.*from`).test(content)) {
      continue;
    }

    const importLineRegex = /import\s+\{([^}]*)\}\s+from\s+["']([^"']*i18n\/languages)["'];/;
    const match = content.match(importLineRegex);
    if (match) {
      const existingImports = match[1];
      if (existingImports.includes(symbol)) continue;
      const newImports = existingImports.trimEnd() + `, ${symbol}`;
      content = content.replace(match[0], `import { ${newImports.trim()} } from "${match[2]}";`);
      totalFixed++;
      console.log(`ADDED ${symbol} to existing import in ${filePath}`);
    } else {
      const typeImportRegex = /import\s+type\s+\{([^}]*)\}\s+from\s+["']([^"']*i18n\/languages)["'];/;
      const typeMatch = content.match(typeImportRegex);
      if (typeMatch) {
        const langPath = typeMatch[2];
        content = content.replace(typeMatch[0], typeMatch[0] + `\nimport { ${symbol} } from "${langPath}";`);
        totalFixed++;
        console.log(`ADDED new import line for ${symbol} in ${filePath}`);
      } else {
        // Determine the correct relative path
        const fileDir = path.dirname(abs);
        const langFile = path.resolve("src/lib/i18n/languages");
        let rel = path.relative(fileDir, langFile).replace(/\\/g, "/");
        if (!rel.startsWith(".")) rel = "./" + rel;
        // Check if file uses @/ path alias
        if (content.includes('from "@/')) {
          rel = "@/lib/i18n/languages";
        }
        const firstImportIdx = content.indexOf("import ");
        if (firstImportIdx >= 0) {
          const insertAt = content.indexOf("\n", firstImportIdx);
          content = content.slice(0, insertAt + 1) + `import { ${symbol} } from "${rel}";\n` + content.slice(insertAt + 1);
        } else {
          content = `import { ${symbol} } from "${rel}";\n` + content;
        }
        totalFixed++;
        console.log(`ADDED brand new import for ${symbol} in ${filePath}`);
      }
    }
  }

  fs.writeFileSync(abs, content);
}

for (const f of FILES_NEEDING_LANGRECORDMAP) {
  addToImport(f, ["langRecordMap"]);
}

for (const f of FILES_NEEDING_LANGRECORD) {
  addToImport(f, ["langRecord"]);
}

for (const f of FILES_NEEDING_GETLOCALIZEDTEMPLATE) {
  addToImport(f, ["getLocalizedTemplate"]);
}

console.log(`\nTotal fixes: ${totalFixed}`);
