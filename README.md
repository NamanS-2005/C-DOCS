# C-Docs — Real-Time Collaborative Editor

A Google Docs-style collaborative editor built from scratch, demonstrating advanced distributed systems concepts running in the browser.

## Architecture

| Layer | Technology | Why |
|-------|-----------|-----|
| Frontend | React + TypeScript | Strict typing for complex distributed state |
| Editor Framework | TipTap | Headless, customizable, excellent Yjs integration |
| CRDT Engine | Yjs | Industry-standard CRDT with strong performance |
| Communication | Hocuspocus | Robust WebSocket backend for Yjs |
| Database | MongoDB | NoSQL document store for flexible schema |
| Cache/Pub-Sub | Redis | Presence tracking & real-time pub/sub |
| Containerization | Docker Compose | One-command infrastructure setup |

## Features

### Core Foundations
- **CRDT-based collaboration** — Yjs handles conflict-free real-time editing
- **Presence engine** — Live cursors, user selections, "User is typing..." indicators
- **WebSocket sync** — Efficient operation propagation via Hocuspocus
- **TipTap rich text** — Headings, lists, blockquotes, code, formatting

### Advanced Features ("The Unique Tadka")

#### 1. Ghost Mode (Time-Travel Debugger)
A scrubbable timeline slider that reconstructs the document at any point in history. Demonstrates event sourcing and operation log mastery.

#### 2. Semantic Conflict Heatmap
Dynamic overlay showing edit intensity — frequently edited sections glow hotter. Visualizes collaboration patterns in real-time.

#### 3. Audio-Spatial Presence
WebRTC audio integration where volume maps to cursor proximity. Nearby cursors = louder voice, far cursors = faded voice. Creates spatial awareness.

#### 4. Intent-Based Soft Locking
Predictive, non-blocking "soft locks" — when a user edits a paragraph, it subtly highlights in their color, signaling intent without enforcing hard locks.

#### 5. Offline-First Re-Sync
"Tunnel Vision" mode: go offline, make changes, reconnect, and a diff-review UI appears for manual conflict inspection even though CRDT resolved structural conflicts.

#### 6. Network Simulation Toggle
Inject artificial latency (0–2000ms), packet loss (0–50%), and bandwidth throttling. Test resilience under degraded conditions with preset profiles.

## Quick Start

### Prerequisites
- Node.js 20+
- Docker & Docker Compose (for MongoDB + Redis)

### Option 1: Full Docker Setup
```bash
docker-compose up --build
```
- Frontend: http://localhost:5173
- Backend: http://localhost:1234

### Option 2: Local Development

1. **Start infrastructure:**
```bash
docker-compose up mongodb redis
```

2. **Install dependencies:**
```bash
npm install
```

3. **Start the server:**
```bash
cd server
npm run dev
```

4. **Start the client (new terminal):**
```bash
cd client
npm run dev
```

5. Open http://localhost:5173

### Testing Multi-User Collaboration
Open the same document URL in multiple browser tabs/windows. Each tab represents a different user with a unique color.

## Project Structure

```
C-Docs/
├── docker-compose.yml          # MongoDB + Redis + Server + Client
├── package.json                # Monorepo root
│
├── server/
│   ├── src/
│   │   ├── index.ts            # Express + Hocuspocus entry
│   │   ├── hocuspocus.ts       # CRDT sync engine, snapshot storage
│   │   ├── db/
│   │   │   ├── mongo.ts        # MongoDB connection & indexes
│   │   │   └── redis.ts        # Redis connection & pub/sub
│   │   └── routes/
│   │       └── api.ts          # REST API: docs, timeline, operations
│   ├── Dockerfile
│   └── package.json
│
├── client/
│   ├── src/
│   │   ├── App.tsx             # Router setup
│   │   ├── main.tsx            # Entry point
│   │   ├── index.css           # Tailwind + editor styles
│   │   ├── context/
│   │   │   ├── UserContext.tsx  # User identity management
│   │   │   └── NetworkContext.tsx # Network simulation state
│   │   ├── hooks/
│   │   │   └── useCollaboration.ts # Yjs + Hocuspocus + IndexedDB
│   │   ├── pages/
│   │   │   ├── DocumentLanding.tsx # Document list & creation
│   │   │   └── EditorPage.tsx      # Main editor with all features
│   │   └── components/
│   │       ├── Editor/
│   │       │   ├── CollaborativeEditor.tsx # TipTap + Yjs integration
│   │       │   └── Toolbar.tsx     # Rich text formatting toolbar
│   │       ├── Presence/
│   │       │   └── PresenceBar.tsx # Live user avatars & typing
│   │       ├── GhostMode/
│   │       │   └── GhostMode.tsx   # Time-travel timeline player
│   │       ├── Heatmap/
│   │       │   └── HeatmapOverlay.tsx # Edit intensity visualization
│   │       ├── SoftLock/
│   │       │   └── SoftLockIndicator.tsx # Intent-based locking
│   │       ├── Offline/
│   │       │   └── OfflineReSync.tsx # Diff review after reconnect
│   │       ├── Audio/
│   │       │   └── AudioSpatial.tsx # Spatial audio presence
│   │       ├── Network/
│   │       │   └── NetworkSimPanel.tsx # Latency/loss/throttle controls
│   │       └── StatusBar/
│   │           └── StatusBar.tsx    # Connection & sync status
│   ├── Dockerfile
│   └── package.json
```

## Technical Deep Dive

### CRDT Engine (Yjs)
Yjs uses a CRDT (Y.XmlFragment) bound to TipTap's ProseMirror document model. Every keystroke generates a Yjs operation that propagates to all connected clients via Hocuspocus WebSocket. Operations are commutative and idempotent — they can arrive in any order and produce the same result.

### Presence via Awareness Protocol
The Yjs Awareness protocol broadcasts ephemeral state (cursor position, selection, user info, typing status, soft-lock intent) to all connected peers. This data is separate from document state and automatically garbage-collected when users disconnect.

### Offline Persistence
`y-indexeddb` persists the Yjs document to the browser's IndexedDB. When offline, all edits are stored locally. On reconnect, Yjs automatically syncs the delta — only changed operations are transmitted.

### Ghost Mode Architecture
Every `onChange` event stores the operation metadata to MongoDB. Periodic snapshots (full Yjs state) are saved for efficient time-travel. The timeline slider fetches snapshots and reconstructs the document at each point.

## License
MIT
