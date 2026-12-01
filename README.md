<div align="center">

# Outreach Agent

**Find people at life's big moments, and answer them with care.**

A social listening tool for a life-insurance team. It finds public posts about a new baby, a first home, a wedding, a new business or a loss. An AI sorts them with care and drafts kind, honest replies. A person approves every word, and nothing is ever posted automatically.

[![CI](https://github.com/egzonah1/social-listening-outreach-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/egzonah1/social-listening-outreach-agent/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)

</div>

---

## Contents

- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [How it works](#how-it-works)
- [Responsible by design](#responsible-by-design)
- [Tech stack](#tech-stack)
- [Run it locally](#run-it-locally)
- [Configuration](#configuration)
- [Tests and quality](#tests-and-quality)
- [Deployment](#deployment)
- [API](#api)
- [Project structure](#project-structure)
- [Decisions and trade-offs](#decisions-and-trade-offs)
- [What I'd build next](#what-id-build-next)

## What it does

1. **Input.** Create a campaign: pick life events (new baby, new home, bereavement, new business, marriage) to get suggested keywords, add your own keywords or hashtags (up to 20), and choose the sources.
2. **Find.** The agent searches **Bluesky** and **Mastodon** through their official APIs, plus clearly labelled **sample data** for testing without accounts. It collects what people said, with the author, a link and the time, and skips duplicates.
3. **Sort.** An AI reads every post and decides what it is about (the life event), how sensitive it is, and whether to reply: *engage*, *supportive only* or *do not contact*. You see the progress live ("120 of 341 analysed").
4. **Suggest.** For each person, the AI drafts replies in different styles: **Warm**, **Helpful**, **Brief** and **With insurance**. Only the last one mentions insurance, and it says openly that the sender works in it. Sad or sensitive posts only get kind words.
5. **Review.** A person edits, approves or rejects. Warnings flag links, prices, sales pressure or a missing disclosure. Then they copy the reply, post it themselves on Bluesky or Mastodon, and mark it as replied. Approved replies can be exported as a spreadsheet (CSV).

## Screenshots

| Campaign inbox | Reply drafts |
|---|---|
| ![Campaign inbox with search progress, filters and sorted posts](docs/screenshots/04-campaign-inbox.png) | ![Post page with the AI assessment and four reply drafts](docs/screenshots/05-post-drafts.png) |
| **Overview** | **New campaign** |
| ![Overview with totals and the life events chart](docs/screenshots/02-overview.png) | ![New campaign form with life events, keywords and sources](docs/screenshots/03-new-campaign.png) |

The screenshots use the built-in sample data: hand-written, fictional posts.

## How it works

```mermaid
flowchart LR
    U([Reviewer]) -->|keywords, life events| C[Campaign]
    C --> S{{Search run}}
    S -->|official API| B[(Bluesky)]
    S -->|official API, hashtags| M[(Mastodon)]
    S --> D[(Sample data)]
    S --> T[AI sorting<br/>10 posts per call]
    T -->|AI unavailable| R[Backup keyword rules]
    T --> P[Automatic drafts<br/>for the 4 best posts]
    P --> I[Review inbox]
    I --> A{Approve?}
    A -->|yes| X[Copy and post<br/>by hand]
    A -->|no| Z[Reject, dismiss<br/>or block author]
```

- **One search run** searches every keyword on every chosen source, up to 25 posts per keyword. One failing source doesn't stop the others.
- **De-duplication** happens in the database (one row per campaign, platform and post), and identical texts from the same author are kept once.
- **AI sorting** uses Google Gemini (fast "flash-lite" models, with backup models). If the AI is busy or out of quota, simple keyword rules take over for that batch, and the post is labelled **Backup rules**. Such a post can be **sorted again with AI** later.
- **Matching:** posts about a life event the campaign isn't looking for are labelled **Different event** and sorted after the matching ones. Nothing is hidden or lost.
- **Automatic drafts** are written right after a search for the 4 best posts the AI checked. Any other post gets drafts with one click.
- **Everything is logged:** each step (drafts written, edited, approved, replied, deleted) appears in the post's history.

## Responsible by design

The core rules are built into the code, not only into the process:

| Rule | How the app keeps it |
|---|---|
| Only public data and official APIs | Bluesky `searchPosts` with a dedicated app password, Mastodon public hashtag timelines, no scraping. Bluesky accounts that hide from logged-out users are skipped. |
| Respect each platform's terms | Posts deleted at the source are removed before drafting or approving, data is deleted on request, and collected posts are deleted automatically after 30 days. A contact address is shown in the footer. |
| Nothing is sent automatically | The app has no code that posts anywhere. The reviewer copies the reply and posts it themselves. |
| A person reviews every message | Drafts must be approved. Warnings flag risky text. Every action is recorded. |

And a few more guardrails:

- **Sensitivity rules:** a post about a loss can never be marked "engage", baby loss is always "do not contact", and supportive-only posts never get an insurance draft.
- **Honesty:** only the "With insurance" draft mentions insurance, and it always says the sender works in it. A warning appears if an edited reply mentions insurance without that.
- **Reply limits:** Bluesky posts whose author lets only some people reply are labelled **Replies limited by the author**.
- **Blocked authors:** "Never contact this author" deletes their collected posts, and they never show up again. Only the handle is kept.
- **Privacy:** deleting a post also clears the person's words from the history.
- **Prompt injection:** post text is passed to the AI as data inside tags, and the model has no tools. The worst a hostile post can do is produce a bad draft, which a person then rejects.
- **Access protection:** one access code, limits on wrong codes (10 per 15 minutes), on searches and on AI actions per visitor and per day, and standard security headers.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query, React Router |
| Backend | Python 3.12, FastAPI, Pydantic, SQLAlchemy 2, Alembic |
| Database | PostgreSQL 17 (Neon in production) |
| AI | Google Gemini (default, free tier) or Anthropic Claude, with keyword rules as a backup |
| Sources | Bluesky (AT Protocol), Mastodon (public API), labelled sample data |
| Tests | pytest, Vitest and Testing Library, ruff, mypy, oxlint |
| Hosting | Render (Docker, free plan) with GitHub Actions CI |

The look ("Twilight") goes from a night sky to a light sky. The **Life orbit** planet, with a house, wedding rings, a baby and a briefcase travelling around it, stands for the app listening to the social web for life moments. It's drawn in SVG and stops moving when the system asks for reduced motion.

## Run it locally

**You need:** Python 3.12+, Node.js 22+, and Docker Desktop (or your own PostgreSQL).

```bash
# 1. Settings: copy the example and fill in your keys (.env is never committed)
cp .env.example .env

# 2. Database: PostgreSQL 17 on port 5433 (also creates the test database)
docker compose up -d

# 3. Backend
cd backend
python -m venv .venv
source .venv/Scripts/activate      # Windows (Git Bash). On macOS/Linux: source .venv/bin/activate
pip install -e ".[dev]"
alembic upgrade head
uvicorn app.main:app --reload      # http://127.0.0.1:8000  (API docs at /docs)

# 4. Frontend (in a second terminal)
cd frontend
npm install
npm run build                      # FastAPI then serves the app at http://127.0.0.1:8000
# or, while working on the UI: npm run dev  → http://localhost:5173 (calls the API on :8000)
```

No API keys? Choose **Sample data** as the source and set `AI_PROVIDER=rules`. The whole flow then works offline with the built-in sample posts and keyword rules.

## Configuration

All settings come from environment variables (see [`.env.example`](.env.example)). The most important ones:

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | local Postgres on 5433 | Database connection |
| `AI_PROVIDER` | `gemini` | `gemini`, `anthropic` or `rules` (no AI at all) |
| `AI_FALLBACK_TO_RULES` | `true` | Use keyword rules when the AI fails |
| `GEMINI_API_KEY` | – | Free key from Google AI Studio |
| `BLUESKY_HANDLE`, `BLUESKY_APP_PASSWORD` | – | A dedicated Bluesky account and app password |
| `MASTODON_INSTANCE` | `https://mastodon.social` | Server for hashtag timelines (no account needed) |
| `PREDRAFT_LIMIT` | `4` | Posts that get drafts automatically after each search |
| `AI_TIME_BUDGET_SECONDS` | `45` | Time limit per AI call, then backup model or rules |
| `RETENTION_DAYS` | `30` | Collected posts are deleted after this many days |
| `ACCESS_CODE` | empty (open) | Protects the app with a shared code |
| `SEARCHES_PER_HOUR`, `AI_ACTIONS_PER_HOUR`, … | 10, 60, … | Usage limits (0 switches a limit off) |
| `CONTACT_EMAIL` | – | Shown in the footer for data requests |

## Tests and quality

```bash
# Backend (PostgreSQL must be running; tests use the separate outreach_test database)
cd backend
pytest                      # 149 tests
ruff check . && ruff format --check .
mypy app tests migrations

# Frontend
cd frontend
npm test                    # 46 tests
npm run lint                # oxlint
npm run typecheck           # tsc -b
npm run build
```

- **No real services in tests:** the AI and the Bluesky and Mastodon APIs are replaced by fakes, so the tests are fast and free.
- **CI** runs all of this on every push and pull request, and also checks that the database migrations apply to an empty database and match the models (`alembic check`).
- **Audits:** `npm audit` and `pip-audit` report no known vulnerabilities, and the Git history contains no secrets.

## Deployment

The app runs on **Render** (free plan, Frankfurt) with a **Neon** PostgreSQL database.

- [`render.yaml`](render.yaml) describes the service. Secrets are entered once in Render and never stored in Git.
- The [`Dockerfile`](Dockerfile) builds the React app, then the Python image. On start it runs `alembic upgrade head` and launches the server, which serves both the API and the frontend from one address (no CORS needed).
- Render deploys automatically after CI passes on `main`.
- The free plan sleeps when unused, so the first visit can take about a minute.

## API

Interactive docs are at `/docs`. All routes are under `/api` and, except `health` and `meta`, need the `X-Access-Code` header when an access code is set.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health`, `/meta` | Status, version and public settings |
| `GET` | `/overview` | Totals, campaigns and the life event chart |
| `POST` / `GET` | `/campaigns` | Create or list campaigns |
| `GET` / `PATCH` / `DELETE` | `/campaigns/{id}` | Read, edit or delete a campaign (with its data) |
| `POST` | `/campaigns/{id}/runs` | Start a search (runs in the background) |
| `GET` | `/runs/{id}` | Search progress |
| `GET` | `/campaigns/{id}/posts` | Review inbox with filters and sorting |
| `GET` | `/campaigns/{id}/life-event-counts`, `/stats` | Counts for filters and tiles |
| `GET` | `/campaigns/{id}/export.csv` | Approved replies as CSV (formula-safe) |
| `GET` / `DELETE` | `/posts/{id}` | Post with drafts and history, or delete its data |
| `POST` | `/posts/{id}/analyze` | Sort the post again with the AI |
| `POST` | `/posts/{id}/drafts` | Write or rewrite drafts (optional instruction) |
| `POST` | `/posts/{id}/replied`, `/dismiss`, `/block-author` | Review actions |
| `PATCH` | `/drafts/{id}` | Edit a draft (warnings are checked again) |
| `POST` | `/drafts/{id}/approve`, `/reject` | Approve or reject a draft |
| `GET` / `POST` / `DELETE` | `/blocked-authors` | The list of authors never to contact |

## Project structure

```text
├── backend/
│   ├── app/
│   │   ├── ai/           # prompts, Gemini/Claude clients, backup rules, guardrails
│   │   ├── api/          # routes, access code and rate limits
│   │   ├── connectors/   # Bluesky, Mastodon, sample data (one search() contract)
│   │   ├── core/         # settings
│   │   ├── db/           # SQLAlchemy models and enums
│   │   ├── schemas/      # request and response shapes
│   │   └── services/     # search, triage, drafts, matching, export, privacy
│   ├── migrations/       # Alembic migrations
│   └── tests/
├── frontend/
│   └── src/
│       ├── components/   # UI pieces (Life orbit, draft cards, form, …)
│       ├── pages/        # Overview, campaign, post, blocked authors
│       └── lib/          # typed API client, labels, formatting
├── Dockerfile · render.yaml · docker-compose.yml
└── .github/workflows/ci.yml
```

## Decisions and trade-offs

- **Official APIs only.** Bluesky has a good public search. On Mastodon, apps can only search hashtags without an account, so phrases find fewer posts there. The form says so.
- **The AI suggests, a person decides.** No auto-posting, and every risky pattern is a warning rather than a block, so the reviewer stays in control.
- **Free and reliable over fancy.** Gemini flash-lite is fast and free. Backup models and keyword rules keep a search working when the AI is busy, and the app says clearly when the rules decided.
- **Fewer automatic drafts.** Drafting costs one AI call per post, so only the 4 best posts get drafts in advance. The rest are one click away.
- **Nothing silently hidden.** "Do not contact" posts and different-event posts can always be shown. The reviewer can check what the AI did.
- **One shared access code instead of user accounts,** to spend the time on the core flow. Every action is still logged.
- **Replies in the campaign's language** (English by default), so the person sending them understands them.

## What I'd build next

- Personal logins with roles (reviewer, manager), so the history shows who approved what.
- Mastodon full-text search through an account on a server that allows it, and more sources with official APIs.
- Sorting several batches at once, for faster large searches.
- An "undo" for "I replied", and a small analytics view (reply rate per life event).
- Learning from approved and rejected drafts to improve the prompts.

---

<div align="center">

Built by **Egzona Haskuka**.

</div>
