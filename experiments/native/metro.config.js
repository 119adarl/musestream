/**
 * =============================================================================
 * METRO BUNDLER CONFIG — Monorepo-aware
 * =============================================================================
 *
 * Allows the native app to import shared modules from ../src/lib/*
 * while keeping native-specific code in ./src/
 *
 * The @shared/* path alias maps to the web project's /src/lib/ directory,
 * enabling 95%+ code sharing for business logic, types, and utilities.
 */

const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "..");

const config = getDefaultConfig(projectRoot);

// 1. Watch both the native project and the shared web source
config.watchFolders = [
  workspaceRoot + "/src/lib",   // Shared business logic
  workspaceRoot + "/src/types", // Shared type definitions
];

// 2. Let Metro resolve from the native node_modules AND shared sources
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

// 3. Resolve platform-specific extensions first
config.resolver.sourceExts = [
  "native.tsx",
  "native.ts",
  "native.jsx",
  "native.js",
  ...config.resolver.sourceExts,
];

// 4. Block server-only modules from being bundled into the native app
config.resolver.blockList = [
  // Prisma / database (server-only)
  /\.\.\/src\/lib\/db\.ts$/,
  /\.\.\/src\/lib\/db-.*\.ts$/,
  // NextAuth internals
  /\.\.\/src\/lib\/auth\/index\.ts$/,
  // TTS server-side synthesis
  /\.\.\/src\/lib\/tts\/(?!types|client).*\.ts$/,
  // Content ingestion pipeline
  /\.\.\/src\/lib\/content-ingestion\/.*\.ts$/,
  // Billing server-side
  /\.\.\/src\/lib\/billing\/(?!plans).*\.ts$/,
];

module.exports = config;
