# MuseStream

> Voice-first AI museum tour guide - put on headphones, pick a museum, and let the tour begin.

## Overview

MuseStream is a mobile-first web application that provides personalized, voice-guided museum tours. The app generates real tour routes with walking directions and speaks to visitors in a warm, human-like voice.

## Tech Stack

- **Frontend**: Next.js 15, TypeScript, Tailwind CSS v4
- **UI Components**: shadcn/ui, Framer Motion
- **Backend**: Next.js API Routes (placeholder for now)

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Installation

```bash
# Install dependencies
npm install

# Run development server
npm run dev
```

The app will be available at [http://localhost:3000](http://localhost:3000)

### Environment Variables

Create a `.env.local` file for environment variables (none required for scaffold):

```bash
# TTS Provider (future)
# ELEVENLABS_API_KEY=

# Database (future)
# DATABASE_URL=

# Auth (future)
# NEXTAUTH_SECRET=
# NEXTAUTH_URL=
```

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── museum/
│   │   │   ├── resolve/route.ts    # Museum search/lookup
│   │   │   └── sync/route.ts       # Sync museum data from sources
│   │   ├── tour/
│   │   │   └── generate/route.ts   # Generate VisitPlan
│   │   └── voice/
│   │       └── tts/route.ts        # Text-to-speech
│   ├── start/
│   │   └── page.tsx                # Museum selection screen
│   ├── visit/
│   │   └── page.tsx                # Live tour interface
│   ├── layout.tsx
│   ├── page.tsx                    # Redirects to /start
│   └── globals.css
├── components/
│   └── ui/                         # shadcn/ui components
└── lib/
    └── utils.ts
```

## Features (Golden Path)

### /start - Museum Selection
- Search museums by name or city
- Select a museum to tour
- Start tour button

### /visit - Live Tour
- Current stop display with audio visualization
- Play/Pause control
- Next Stop button
- Ask (mic) button
- Scan (camera) button
- Pocket Mode (screen-off listening)

## API Endpoints

All endpoints are placeholders and return mock data:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/museum/resolve` | POST | Search/resolve museums |
| `/api/museum/sync` | POST | Sync museum data from external sources |
| `/api/tour/generate` | POST | Generate a personalized VisitPlan |
| `/api/voice/tts` | POST | Convert text to speech |

## Design System

The app uses a museum-inspired color palette:
- **Background**: Warm cream tones
- **Accent**: Sage green
- **CTA**: Terracotta
- **Dark mode** supported

## Non-Negotiables (from AGENTS.md)

1. Voice-first: the guide speaks by default
2. Tour must be truly generated (real VisitPlan object)
3. Tour must auto-start within 5 seconds of generation
4. Accuracy: every claim grounded with sources and confidence labels
5. Simple UX: start a tour in under 30 seconds

## License

Private - All rights reserved
