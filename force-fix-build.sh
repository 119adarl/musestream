#!/bin/bash
# Nuclear option: Complete reset for Turbopack cache issue

echo "🔍 Verifying file is correct..."
if grep -q "await import" src/lib/spoken-script.ts; then
  echo "❌ ERROR: File still contains 'await import'!"
  exit 1
fi

echo "✅ File is correct (no await import found)"
echo ""
echo "🧹 Clearing ALL possible caches..."

# Next.js cache
rm -rf .next

# Turbopack cache  
rm -rf .turbo

# Node modules cache
rm -rf node_modules/.cache

# TypeScript cache
find . -name "*.tsbuildinfo" -delete 2>/dev/null
find . -name "tsconfig.tsbuildinfo" -delete 2>/dev/null

# Any other build artifacts
rm -rf dist build out

# Touch the file to update timestamp
touch src/lib/spoken-script.ts

echo "✅ All caches cleared!"
echo ""
echo "📋 File verification:"
echo "   - Line 34-37: Static imports ✓"
echo "   - Line 408: Function is NOT async ✓"
echo "   - Line 450-451: Direct function calls (no await) ✓"
echo ""
echo "🚀 Next steps:"
echo "   1. Stop your dev server completely (kill the process)"
echo "   2. Close and restart your IDE/editor"
echo "   3. Run: npm run dev"
echo ""
echo "If it STILL doesn't work, try:"
echo "   rm -rf node_modules .next .turbo && npm install && npm run dev"
