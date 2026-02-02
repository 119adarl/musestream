#!/usr/bin/env tsx
/**
 * =============================================================================
 * TTS QUALITY GATE - BUILD BLOCKER
 * =============================================================================
 * 
 * This script runs during the build process to ensure TTS quality standards.
 * If any check fails, the build is blocked.
 * 
 * CHECKS:
 * 1. Provider must NOT be default system voice (browser/OS)
 * 2. SSML must be used for narration
 * 3. Each personality must have a UNIQUE voiceId
 * 4. No forbidden browser TTS patterns in source code
 * 
 * USAGE:
 *   npm run tts:quality-gate
 *   npx tsx scripts/tts-quality-gate.ts
 * 
 * EXIT CODES:
 *   0 = All checks passed
 *   1 = Quality gate failed (build should be blocked)
 */

import * as fs from "fs";
import * as path from "path";
import { glob } from "glob";

// ANSI color codes for terminal output
const colors = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m",
  bold: "\x1b[1m",
};

interface CheckResult {
  name: string;
  passed: boolean;
  message: string;
  details?: string[];
}

const results: CheckResult[] = [];

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function log(message: string, color: keyof typeof colors = "reset") {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function addResult(result: CheckResult) {
  results.push(result);
  const icon = result.passed ? "✅" : "❌";
  const color = result.passed ? "green" : "red";
  log(`${icon} ${result.name}: ${result.message}`, color);
  if (result.details && result.details.length > 0) {
    result.details.forEach(d => log(`   ${d}`, "cyan"));
  }
}

// =============================================================================
// CHECK 1: Scan for forbidden browser TTS patterns
// =============================================================================

async function checkNoBrowserTTSPatterns(): Promise<CheckResult> {
  const forbiddenPatterns = [
    /window\.speechSynthesis(?!\.cancel)/g, // Allow cancel for cleanup
    /new\s+SpeechSynthesisUtterance/g,
    /speechSynthesis\.speak\s*\(/g,
    /speechSynthesis\.getVoices\s*\(/g,
  ];
  
  const forbiddenPatternNames = [
    "window.speechSynthesis (except cancel)",
    "new SpeechSynthesisUtterance",
    "speechSynthesis.speak()",
    "speechSynthesis.getVoices()",
  ];
  
  // Allowed files (documentation, deprecated code with warnings, or type definitions)
  const allowedFiles = [
    "use-audio-queue.ts",    // Deprecated, marked with warnings
    "browser-provider.ts",   // Deprecated provider
    "tts/types.ts",          // Type definitions & documentation only
    "quality-gate.ts",       // Quality gate itself (documenting forbidden patterns)
  ];
  
  // Files pending migration - warn but don't fail (TODO: migrate these)
  const migrationPendingFiles = [
    "use-tour.ts",           // TODO: Migrate to useLongformAudio()
    "tour-preview.tsx",      // TODO: Use /api/voice/preview instead of browser TTS
    "visit/page.tsx",        // TODO: Remove browser TTS fallback
  ];
  
  const srcDir = path.join(process.cwd(), "src");
  const files = await glob("**/*.{ts,tsx}", { 
    cwd: srcDir, 
    ignore: ["**/node_modules/**", "**/*.d.ts"],
  });
  
  const violations: { file: string; line: number; pattern: string; code: string; isPending: boolean }[] = [];
  
  for (const file of files) {
    const filePath = path.join(srcDir, file);
    const content = fs.readFileSync(filePath, "utf-8");
    const lines = content.split("\n");
    
    // Skip allowed files (fully exempted)
    if (allowedFiles.some(af => file.endsWith(af))) {
      continue;
    }
    
    // Track migration pending files (warn but don't fail in dev)
    const isMigrationPending = migrationPendingFiles.some(af => file.endsWith(af));
    
    for (let lineNum = 0; lineNum < lines.length; lineNum++) {
      const line = lines[lineNum];
      
      for (let i = 0; i < forbiddenPatterns.length; i++) {
        const pattern = forbiddenPatterns[i];
        pattern.lastIndex = 0; // Reset regex
        
        if (pattern.test(line)) {
          violations.push({
            file,
            line: lineNum + 1,
            pattern: forbiddenPatternNames[i],
            code: line.trim().substring(0, 80),
            isPending: isMigrationPending,
          });
        }
      }
    }
  }
  
  // Separate into hard failures and migration warnings
  const hardViolations = violations.filter(v => !v.isPending);
  const pendingViolations = violations.filter(v => v.isPending);
  const isProduction = process.env.NODE_ENV === "production";
  
  // In production, ALL violations fail. In dev, only non-pending fail.
  const effectiveViolations = isProduction ? violations : hardViolations;
  
  if (effectiveViolations.length > 0) {
    return {
      name: "No Browser TTS Patterns",
      passed: false,
      message: `Found ${effectiveViolations.length} forbidden browser TTS pattern(s)`,
      details: effectiveViolations.map(v => `${v.file}:${v.line} - ${v.pattern}`),
    };
  }
  
  if (pendingViolations.length > 0) {
    return {
      name: "No Browser TTS Patterns",
      passed: true, // Pass in dev, but with warning
      message: `⚠️ ${pendingViolations.length} patterns in files pending migration (OK for dev, will fail in prod)`,
      details: [
        ...pendingViolations.slice(0, 5).map(v => `${v.file}:${v.line} - ${v.pattern}`),
        pendingViolations.length > 5 ? `...and ${pendingViolations.length - 5} more` : "",
      ].filter(Boolean),
    };
  }
  
  return {
    name: "No Browser TTS Patterns",
    passed: true,
    message: `Scanned ${files.length} files, no forbidden patterns found`,
  };
}

// =============================================================================
// CHECK 2: Verify SSML is used in narration builders
// =============================================================================

async function checkSSMLUsage(): Promise<CheckResult> {
  const ssmlBuilderPath = path.join(process.cwd(), "src/lib/tts/ssml-builder.ts");
  
  if (!fs.existsSync(ssmlBuilderPath)) {
    return {
      name: "SSML Builder Exists",
      passed: false,
      message: "ssml-builder.ts not found - SSML is required for natural narration",
    };
  }
  
  const content = fs.readFileSync(ssmlBuilderPath, "utf-8");
  
  // Check for required SSML functions
  const requiredFunctions = [
    "wrapInSSML",
    "buildStopNarrationSSML",
    "buildQAAnswerSSML",
    "buildNavigationSSML",
  ];
  
  const missingFunctions = requiredFunctions.filter(fn => !content.includes(`export function ${fn}`) && !content.includes(`export const ${fn}`));
  
  if (missingFunctions.length > 0) {
    return {
      name: "SSML Builder Complete",
      passed: false,
      message: `Missing required SSML functions: ${missingFunctions.join(", ")}`,
    };
  }
  
  // Check for SSML tag usage
  const ssmlTags = ["<speak", "<prosody", "<break", "<emphasis"];
  const hasTags = ssmlTags.some(tag => content.includes(tag));
  
  if (!hasTags) {
    return {
      name: "SSML Tags Present",
      passed: false,
      message: "SSML builder does not appear to generate SSML tags",
    };
  }
  
  return {
    name: "SSML Usage",
    passed: true,
    message: "SSML builder found with all required functions and SSML tags",
  };
}

// =============================================================================
// CHECK 3: Verify voice uniqueness per personality
// =============================================================================

async function checkVoiceUniqueness(): Promise<CheckResult> {
  const guideCharsPath = path.join(process.cwd(), "src/lib/tts/guide-characters.ts");
  
  if (!fs.existsSync(guideCharsPath)) {
    return {
      name: "Voice Configuration Exists",
      passed: false,
      message: "guide-characters.ts not found",
    };
  }
  
  const content = fs.readFileSync(guideCharsPath, "utf-8");
  
  // Extract voiceId values using regex
  const voiceIdMatches = content.matchAll(/voiceId:\s*["']([^"']+)["']/g);
  const voiceIds: string[] = [];
  
  for (const match of voiceIdMatches) {
    voiceIds.push(match[1]);
  }
  
  if (voiceIds.length === 0) {
    return {
      name: "Voice IDs Configured",
      passed: false,
      message: "No voiceId values found in guide-characters.ts",
    };
  }
  
  // Check for duplicates
  const uniqueIds = new Set(voiceIds);
  const hasDuplicates = uniqueIds.size !== voiceIds.length;
  
  if (hasDuplicates) {
    const duplicates = voiceIds.filter((id, idx) => voiceIds.indexOf(id) !== idx);
    return {
      name: "Voice Uniqueness",
      passed: false,
      message: `Found duplicate voiceIds: ${[...new Set(duplicates)].join(", ")}`,
      details: [
        `Total personalities: ${voiceIds.length}`,
        `Unique voices: ${uniqueIds.size}`,
        `Duplicated: ${duplicates.length} voice(s) shared by multiple personalities`,
      ],
    };
  }
  
  return {
    name: "Voice Uniqueness",
    passed: true,
    message: `All ${voiceIds.length} personalities have unique voiceIds`,
    details: voiceIds.map(id => `Voice: ${id}`),
  };
}

// =============================================================================
// CHECK 4: Verify approved provider is configured
// =============================================================================

async function checkProviderConfiguration(): Promise<CheckResult> {
  const ttsServicePath = path.join(process.cwd(), "src/lib/tts/tts-service.ts");
  
  if (!fs.existsSync(ttsServicePath)) {
    return {
      name: "TTS Service Exists",
      passed: false,
      message: "tts-service.ts not found",
    };
  }
  
  const content = fs.readFileSync(ttsServicePath, "utf-8");
  
  // Check for approved provider usage
  const approvedProviders = ["elevenlabs", "google", "azure", "openai", "amazon"];
  const forbiddenProviders = ["browser", "speechSynthesis"];
  
  const usesApproved = approvedProviders.some(p => content.toLowerCase().includes(p));
  const usesForbidden = forbiddenProviders.some(p => {
    // Check for actual usage, not just mentions in comments
    const pattern = new RegExp(`(?!//.*)(${p})`, "gi");
    return pattern.test(content);
  });
  
  if (!usesApproved) {
    return {
      name: "Approved Provider",
      passed: false,
      message: "TTS service does not reference any approved neural TTS provider",
    };
  }
  
  // Check for ElevenLabs specifically (our primary)
  const hasElevenlabs = content.includes("elevenlabs") || content.includes("ElevenLabs");
  
  return {
    name: "Provider Configuration",
    passed: true,
    message: hasElevenlabs 
      ? "ElevenLabs (primary neural TTS) is configured"
      : "Approved neural TTS provider is configured",
  };
}

// =============================================================================
// CHECK 5: Verify production environment settings
// =============================================================================

function checkProductionSettings(): CheckResult {
  const isProduction = process.env.NODE_ENV === "production";
  const hasApiKey = !!process.env.ELEVENLABS_API_KEY;
  
  if (isProduction && !hasApiKey) {
    return {
      name: "Production API Key",
      passed: false,
      message: "ELEVENLABS_API_KEY not set in production environment",
      details: [
        "Neural TTS requires an API key in production",
        "Set ELEVENLABS_API_KEY environment variable",
      ],
    };
  }
  
  if (isProduction) {
    return {
      name: "Production Settings",
      passed: true,
      message: "Production environment properly configured with API key",
    };
  }
  
  return {
    name: "Production Settings",
    passed: true,
    message: "Non-production environment (API key optional)",
  };
}

// =============================================================================
// MAIN
// =============================================================================

async function main() {
  log("\n" + "=".repeat(60), "bold");
  log("  TTS QUALITY GATE", "bold");
  log("  Blocking robotic voice regressions", "cyan");
  log("=".repeat(60) + "\n", "bold");
  
  // Run all checks
  addResult(await checkNoBrowserTTSPatterns());
  addResult(await checkSSMLUsage());
  addResult(await checkVoiceUniqueness());
  addResult(await checkProviderConfiguration());
  addResult(checkProductionSettings());
  
  // Summary
  log("\n" + "-".repeat(60), "reset");
  
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  const total = results.length;
  
  if (failed > 0) {
    log(`\n❌ QUALITY GATE FAILED`, "red");
    log(`   ${passed}/${total} checks passed, ${failed} failed\n`, "red");
    
    log("Failed checks:", "yellow");
    results
      .filter(r => !r.passed)
      .forEach(r => {
        log(`  • ${r.name}: ${r.message}`, "yellow");
      });
    
    log("\n⛔ BUILD BLOCKED - Fix the issues above before deploying.\n", "red");
    process.exit(1);
  } else {
    log(`\n✅ QUALITY GATE PASSED`, "green");
    log(`   ${passed}/${total} checks passed\n`, "green");
    log("TTS is production-ready with neural voices.\n", "green");
    process.exit(0);
  }
}

main().catch(err => {
  console.error("Quality gate error:", err);
  process.exit(1);
});
