#!/bin/bash
# Complete build reset script for Next.js/Turbopack

echo "🧹 Clearing all build caches..."

# Remove Next.js cache
rm -rf .next

# Remove Turbopack cache
rm -rf .turbo

# Remove node_modules cache
rm -rf node_modules/.cache

# Remove any TypeScript build info
find . -name "*.tsbuildinfo" -delete 2>/dev/null

# Touch the problematic file to force rebuild
touch src/lib/spoken-script.ts

echo "✅ All caches cleared!"
echo ""
echo "📝 Next steps:"
echo "1. Stop your dev server (Ctrl+C)"
echo "2. Restart your IDE/editor"
echo "3. Run: npm run dev (or yarn dev)"
echo ""
echo "If the error persists, try:"
echo "  rm -rf node_modules && npm install"
