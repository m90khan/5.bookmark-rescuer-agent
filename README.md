# 🔖 Bookmark Rescuer

> **Rediscover what you meant to read.**  
> A local-first, privacy-preserving AI agent that intelligently resurfaces your forgotten browser bookmarks — with reasoning for _why now_.

![Architecture Overview](public/overview.png)

---

## The Problem

You save dozens of articles, videos, and tools every week with the best of intentions. Six months later your bookmarks folder is a graveyard. You have no idea what's in there. You definitely don't revisit it.

**Bookmark Rescuer solves this** by running a ReAct AI agent against your Chrome bookmarks. It knows what you're interested in _right now_, finds the bookmarks that match those interests using vector similarity, and uses an LLM to explain — in plain English — why each one is worth reading _today_.

Everything runs on your machine. No cloud sync. No subscription. No data leaves your device.

---

## What's Achieved

- ✅ **One-click Chrome bookmark ingestion** — upload your exported `.html` file, get all bookmarks parsed, embedded, and indexed in seconds
- ✅ **Semantic vector search** — bookmarks are embedded with `nomic-embed-text` and stored in Supabase pgvector, enabling similarity search that works even when keyword titles don't match
- ✅ **ReAct agent loop** — a structured Think → Act → Observe → Final reasoning chain that surfaces 3–5 high-value bookmarks with "why now" explanations
- ✅ **Live streaming thought log** — watch the agent think in real time via Server-Sent Events
- ✅ **Interest-aware ranking** — you describe what you're currently focused on; the LLM ranks bookmarks against your context
- ✅ **Viewed state tracking** — opened bookmarks are marked and suppressed from future rescues
- ✅ **Fully local AI** — zero cloud dependency for inference; Ollama runs both the chat model and the embedding model

---

## Why Locally Deployed Models?

This project makes a deliberate choice to run all AI inference locally via Ollama. Here's why that matters:

### No API costs

`nomic-embed-text` generates embeddings for hundreds of bookmarks without a per-token bill. `qwen2.5:7b` ranks and reasons without a monthly spend. After initial setup, the marginal cost is electricity.

### No rate limits

Cloud APIs throttle. Ollama on your machine doesn't. You can embed 500 bookmarks in one batch without hitting limits or managing queues.

### Offline-capable

Once models are pulled, the agent works on a plane, in a hotel, or anywhere without reliable internet. Your bookmarks don't need connectivity to be useful.

### Reproducibility

Local models don't change without your permission. Cloud models get updated silently. The reasoning you get today will be the same reasoning you get in six months.

### Data sovereignty

GDPR, CCPA, and similar laws exist because cloud data storage creates liability. Local-first eliminates the category of problem entirely.

---

## Architecture & Flow Diagram

```
┌─────────────────────┐    ┌──────────────────────┐
│  Chrome Bookmarks   │    │   Current Interests   │
│  bookmarks.html     │    │   (topics/keywords)   │
│  BookmarkUpload.tsx │    │   InterestsPanel.tsx  │
└────────┬────────────┘    └──────────┬────────────┘
         │                            │
         ▼                            ▼
┌─────────────────────┐    ┌──────────────────────┐
│ POST /api/bookmarks │    │  POST /api/interests  │
│ parse → embed →     │    │  extract keywords     │
│ store in Supabase   │    │  → save to Supabase   │
└────────┬────────────┘    └──────────┬────────────┘
         │                            │
         └──────────┬─────────────────┘
                    ▼
         ┌──────────────────────────────────────────┐
         │              lib/ layer                   │
         │                                           │
         │  bookmarks-parser.ts  embeddings.ts       │
         │  supabase.ts          ollama.ts            │
         │  tools.ts (4 agent tools)                 │
         └──────────────────┬───────────────────────┘
                            │
                            ▼
         ┌──────────────────────────────────────────┐
         │         POST /api/agent                   │
         │         (SSE streaming route)             │
         └──────────────────┬───────────────────────┘
                            │
                            ▼
         ┌──────────────────────────────────────────┐
         │         agent.ts — ReAct Loop             │
         │                                           │
         │  💭 THINK  →  determine strategy          │
         │  ⚡ ACT    →  get_recent_interests()      │
         │  👁 OBSERVE →  parse keywords found       │
         │  ⚡ ACT    →  parse_bookmarks()           │
         │  👁 OBSERVE →  N candidates found         │
         │  ⚡ ACT    →  rank_relevance()            │
         │  👁 OBSERVE →  LLM ranked top picks       │
         │  🎯 FINAL  →  3-5 rescued bookmarks       │
         └──────────────────┬───────────────────────┘
                            │  SSE stream
                    ┌───────┴──────────┐
                    ▼                  ▼
         ┌──────────────────┐  ┌───────────────────┐
         │  AgentLog.tsx    │  │  RescuedCards.tsx  │
         │  live ReAct log  │  │  bookmark results  │
         │  THINK/ACT/OBS   │  │  score + why now   │
         └──────────────────┘  └───────────────────┘
                    │                  │
                    └────────┬─────────┘
                             ▼
                    ┌─────────────────┐
                    │   page.tsx      │
                    │   dashboard     │
                    └─────────────────┘

External services (local):
  Ollama (localhost:11434)
    ├── qwen2.5:7b        → chat completions, ranking
    └── nomic-embed-text  → 768-dim vector embeddings

  Supabase (self-hosted or cloud project)
    ├── bookmarks table   → id, title, url, embedding (vector 768)
    └── interests table   → keywords[], raw_text
```

---

## What Each File Does

### `src/types/index.ts`

Shared TypeScript interfaces used across the entire project. Defines `Bookmark`, `RescuedBookmark`, `AgentStep`, `AgentState`, and `Interests`. Single source of truth for all data shapes.

### `src/lib/ollama.ts`

Thin wrapper around the `ollama` npm package. Exports `ollamaChat()` for single completions, `ollamaChatStream()` for streaming, and `checkOllamaHealth()` to verify Ollama is running. All AI inference routes through here.

### `src/lib/embeddings.ts`

Calls `nomic-embed-text` via Ollama to convert text into 768-dimensional vectors. `embedText()` handles single strings; `embedBatch()` processes arrays in configurable batch sizes with throttling to avoid overwhelming the local server.

### `src/lib/bookmarks-parser.ts`

Parses Chrome's bookmarks HTML export format using regex against the `<DT><A HREF>` and `<DT><H3>` pattern. Extracts titles, URLs, save timestamps (`ADD_DATE`), and infers folder names by position. Deduplicates by URL, skips `chrome://` internal pages.

### `src/lib/supabase.ts`

All database operations. `upsertBookmarks()` stores bookmarks with their embedding vectors. `matchBookmarksByEmbedding()` calls the `match_bookmarks` Postgres function for cosine similarity search. `saveInterests()` / `getInterests()` manages the interests row. `markBookmarkViewed()` flags individual bookmarks.

### `src/lib/tools.ts`

The four agent tools that the ReAct loop can call:

- `parse_bookmarks(query?)` — fetches relevant bookmarks via vector search or full scan
- `get_recent_interests()` — retrieves saved keywords from Supabase
- `rank_relevance(bookmarks, interests)` — calls the LLM with a structured prompt, returns scored + reasoned results
- `mark_viewed(url)` — flags a bookmark as seen

### `src/lib/agent.ts`

The ReAct orchestrator. Hard-codes the Think → Act → Observe cycle across three iterations: (1) fetch interests, (2) find candidate bookmarks, (3) rank and reason. Emits each step as an `AgentStep` via callback so the API route can stream them as SSE.

### `src/app/api/agent/route.ts`

`POST` handler that wraps `runBookmarkRescuerAgent()` in a `ReadableStream` and sends each step as a Server-Sent Event. The frontend receives `{ type: "step", step }` events while the agent runs, and a final `{ type: "complete", rescued }` when done.

### `src/app/api/bookmarks/route.ts`

`POST`: Accepts multipart form data with the Chrome HTML file. Parses it, generates embeddings for all bookmarks in batches, upserts into Supabase.  
`GET`: Returns the current bookmark count for the status indicator.

### `src/app/api/interests/route.ts`

`POST`: Accepts `rawText`, extracts keywords by splitting on punctuation, saves to Supabase.  
`GET`: Returns the saved interests object.

### `src/app/api/mark-viewed/route.ts`

`POST`: Accepts `{ url }`, calls `mark_viewed()` tool, returns success. Called automatically when a user opens a rescued bookmark.

### `src/components/BookmarkUpload.tsx`

Drag-and-drop (or click-to-browse) file input for the Chrome HTML export. Shows upload progress, embedding status, and final indexed count. Validates file extension before upload.

### `src/components/InterestsPanel.tsx`

Textarea for entering current interests. On save, sends to `/api/interests` and shows extracted keyword badges. Loads previously saved interests on mount. Supports `Cmd+Enter` to save.

### `src/components/AgentLog.tsx`

Renders the streaming ReAct thought log. Each step type has a distinct color and icon: THINK (amber), ACT (blue), OBSERVE (green), FINAL (violet). Auto-scrolls as new steps arrive. Shows a spinner when the agent is running.

### `src/components/RescuedCards.tsx`

Renders the rescued bookmark cards. Each card shows title, save age, folder, relevance percentage bar, "why now" reasoning, and matched interest keywords. Clicking "Open" triggers `mark_viewed` automatically and dims the card.

### `src/app/page.tsx`

Main dashboard. Manages all state: bookmark count, interests, agent steps, rescued results, agent status. Opens the SSE connection to `/api/agent` when the user clicks "Rescue bookmarks" and routes incoming events to `AgentLog` and `RescuedCards`.

---

## Project Structure

```
bookmark-rescuer/
├── public/
│   └── overview.png              # Architecture diagram
├── src/
│   ├── app/
│   │   ├── globals.css           # Dark theme + scrollbar styles
│   │   ├── layout.tsx            # Root layout (Crimson Pro + Geist Mono fonts)
│   │   ├── page.tsx              # Main dashboard
│   │   └── api/
│   │       ├── agent/
│   │       │   └── route.ts      # SSE streaming ReAct agent
│   │       ├── bookmarks/
│   │       │   └── route.ts      # Upload + embed + store bookmarks
│   │       ├── interests/
│   │       │   └── route.ts      # Save + retrieve user interests
│   │       └── mark-viewed/
│   │           └── route.ts      # Mark bookmark as viewed
│   ├── components/
│   │   ├── BookmarkUpload.tsx    # Chrome HTML file upload
│   │   ├── InterestsPanel.tsx    # Current interests input
│   │   ├── AgentLog.tsx          # Live ReAct thought stream
│   │   └── RescuedCards.tsx      # Rescued bookmark cards
│   ├── lib/
│   │   ├── agent.ts              # ReAct loop orchestrator
│   │   ├── bookmarks-parser.ts   # Chrome HTML parser
│   │   ├── embeddings.ts         # nomic-embed-text via Ollama
│   │   ├── ollama.ts             # Ollama npm client wrapper
│   │   ├── supabase.ts           # Supabase client + vector ops
│   │   └── tools.ts              # 4 agent tools
│   └── types/
│       └── index.ts              # Shared TypeScript types
├── .env.local                    # Supabase keys + Ollama URL
├── README.md
├── LICENSE
└── package.json
```

---

## How to Start & Run

### Prerequisites

| Requirement | Version | Purpose               |
| ----------- | ------- | --------------------- |
| Node.js     | 18+     | Next.js runtime       |
| Ollama      | Latest  | Local model inference |
| Supabase    | Any     | pgvector database     |

### Step 1 — Clone and install

```bash
git clone <your-repo>
cd bookmark-rescuer
npm install
```

### Step 2 — Pull Ollama models

```bash
# Install Ollama: https://ollama.com
ollama pull qwen2.5:7b        # LLM for reasoning and ranking
ollama pull nomic-embed-text  # Embedding model (768 dims)

# Verify both are available
ollama list
```

### Step 3 — Set up Supabase

1. Create a free project at [supabase.com](https://supabase.com)
2. Open the **SQL Editor** and run this schema:

```sql
-- Enable pgvector extension
create extension if not exists vector;

-- Bookmarks table
create table if not exists bookmarks (
  id text primary key,
  title text not null,
  url text not null,
  add_date bigint,
  folder text,
  embedding vector(768),
  viewed boolean default false,
  created_at timestamptz default now()
);

-- Vector similarity index
create index if not exists bookmarks_embedding_idx
  on bookmarks
  using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

-- Interests table (single row)
create table if not exists interests (
  id integer primary key default 1,
  keywords text[],
  raw_text text,
  updated_at timestamptz default now()
);

-- Similarity search function
create or replace function match_bookmarks(
  query_embedding vector(768),
  match_threshold float default 0.3,
  match_count int default 20
)
returns table (
  id text, title text, url text,
  add_date bigint, folder text,
  viewed boolean, similarity float
)
language sql stable as $$
  select id, title, url, add_date, folder, viewed,
    1 - (embedding <=> query_embedding) as similarity
  from bookmarks
  where 1 - (embedding <=> query_embedding) > match_threshold
    and viewed = false
  order by embedding <=> query_embedding
  limit match_count;
$$;
```

3. Copy your project URL and keys from **Project Settings → API**

### Step 4 — Configure environment

Create `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
OLLAMA_BASE_URL=http://localhost:11434
```

### Step 5 — Run

```bash
npm run dev
# Open http://localhost:3000
```

### Step 6 — Export Chrome bookmarks

1. Open Chrome and go to `chrome://bookmarks`
2. Click the **⋮** menu (top right of bookmark manager)
3. Select **Export bookmarks**
4. Save the `.html` file

### Step 7 — Use the app

1. **Upload** your `bookmarks.html` using the upload panel
   - Wait for embedding to complete (progress shown)
2. **Set your interests** — describe what you're thinking about lately
   - e.g. _"AI agents, building side projects, learning Rust, system design"_
3. **Click "Rescue bookmarks"**
   - Watch the agent think in the live log
   - 3–5 bookmarks will appear with relevance scores and "why now" reasoning
4. **Click "Open"** on any bookmark to visit it — it's automatically marked as viewed

---

## Dependencies

```json
{
  "next": "15.x",
  "react": "19.x",
  "typescript": "5.x",
  "ollama": "latest",
  "@supabase/supabase-js": "^2.x",
  "lucide-react": "latest",
  "tailwindcss": "^3.x"
}
```

**shadcn/ui components used:** `button`, `card`, `badge`, `textarea`, `separator`

---

## Future Implementations

### Near-term

- **Scheduled rescues** — cron job via `node-cron` that runs the agent daily and sends a desktop notification with the day's rescued bookmarks
- **Browser extension** — Chrome extension that reads bookmarks directly without manual export, and auto-syncs on add
- **Tags and folders filter** — let users focus the agent on specific bookmark folders or tag categories
- **Bulk re-embed** — re-generate embeddings when switching to a better embedding model

### Medium-term

- **Reading history integration** — import browser history to weight bookmarks you've _almost_ clicked on highest
- **Multi-profile support** — separate interest profiles for work, personal, research
- **Bookmark clustering** — visualize your bookmark collection as a 2D semantic map using UMAP dimensionality reduction
- **Notes integration** — scan a local Obsidian or Notion export to auto-derive interests without manual input
- **Multiple browser support** — parsers for Firefox, Safari, and Edge bookmark formats

### Long-term

- **Active learning** — when you mark a rescued bookmark as "not relevant," feed that signal back into future ranking
- **LLM-generated summaries** — fetch and summarize the page content at rescue time (offline caching)
- **Local knowledge graph** — build a semantic graph of your bookmarks showing topic clusters and cross-connections
- **Mobile companion** — iOS/Android app that syncs the Supabase state and surfaces rescues as push notifications

---

## Tech Stack

| Layer        | Technology               | Role                           |
| ------------ | ------------------------ | ------------------------------ |
| Framework    | Next.js 15 (App Router)  | Full-stack React framework     |
| UI           | shadcn/ui + Tailwind CSS | Component library              |
| AI Inference | Ollama                   | Local model server             |
| Chat Model   | qwen2.5:7b               | Reasoning, ranking, "why now"  |
| Embed Model  | nomic-embed-text         | 768-dim semantic vectors       |
| Database     | Supabase (pgvector)      | Vector store + relational data |
| Streaming    | Server-Sent Events       | Real-time agent thought log    |
| Language     | TypeScript               | Type safety throughout         |

---
