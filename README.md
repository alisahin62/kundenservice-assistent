# AI customer service assistant for a GP practice

> **Demo project.** The "Hausarztpraxis am Elbufer" in Hamburg is fictional. There is no real practice, no real staff and no real patient data. The user interface is in German because the target users would be.

A chat assistant that answers organisational questions for a general practice (opening hours, prescriptions, sick notes, costs, directions). It takes appointment requests, hands off to a human when it does not know the answer, and never gives medical advice. By default everything runs **locally**: a 7B model through Ollama, with Postgres + pgvector for retrieval.

I built it as a portfolio project for Junior AI Engineer / Full-Stack roles. The focus is not a flashy demo but the unglamorous parts: measuring quality with a held-out test set, keeping a small model from making things up, privacy for health-adjacent data, and tests.

| Answer with sources | Appointment request | Admin view |
|---|---|---|
| ![Chat answer with sources](docs/screenshots/chat-answer.png) | ![Appointment draft to confirm](docs/screenshots/appointment-draft.png) | ![Admin page with requests](docs/screenshots/admin-requests.png) |

## Features

- **Answers from the practice's own documents (RAG).** Answers cite the sections they come from. If the documents do not contain the answer, the assistant says so and offers the contact form instead of guessing.
- **Emergency check before the LLM.** Messages that sound like an emergency (chest pain, unconsciousness, suicidal thoughts …) get a fixed reply with 112 / 116117. The model is never asked.
- **No medical advice.** Questions about symptoms, medication or diagnoses are declined and handed over.
- **Appointment requests.** The LLM only fills in a draft (name, contact, new/existing patient, insurance, reason category, preferred time). The server checks every field against what the patient actually wrote, asks follow-up questions with fixed texts, and saves the request only after the patient confirms it.
- **Contact form** as the handover to a human.
- **Admin area** (password login) showing appointment and contact requests and chat transcripts, plus Markdown document upload with re-indexing.
- **Privacy by default.** Chats and requests are deleted automatically after 7 days. Logs contain metadata only, never message text. The footer states honestly where the chat is processed (local or cloud).
- **Provider switch.** `LLM_PROVIDER=ollama` (default, local) or `mistral` (cloud, EU).

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    W[Chat widget]
    C[Contact form]
    A[Admin pages]
  end

  subgraph server [Next.js server]
    CHAT["/api/chat"]
    EM{Emergency<br/>keywords?}
    RAG[Retrieve top 4 chunks]
    ANS[LLM answer as JSON<br/>+ source check]
    APPT[LLM fills appointment draft<br/>structured output]
    GROUND[Per-field grounding check<br/>+ fixed follow-up questions]
    SAVE["/api/appointments<br/>/api/contact"]
    ADMIN[Server Components +<br/>Server Actions, requireAdmin]
    RET[Retention job<br/>hourly, instrumentation.ts]
  end

  LLM[(Ollama<br/>qwen2.5:7b, bge-m3)]
  DB[(Postgres 17<br/>+ pgvector)]

  W --> CHAT --> EM
  EM -- yes --> FIX[Fixed 112 / 116117 reply]
  EM -- "no, FAQ" --> RAG --> ANS
  EM -- "no, appointment mode" --> APPT --> GROUND
  ANS -- no valid source --> HO[Handover to contact form]
  RAG <--> DB
  RAG <--> LLM
  ANS <--> LLM
  APPT <--> LLM
  GROUND -- "patient confirms" --> SAVE
  C --> SAVE --> DB
  A --> ADMIN <--> DB
  RET --> DB
```

The model never writes text that goes to the patient unchecked. FAQ answers must cite at least one of the retrieved sources, otherwise the server replaces them with a handover. In appointment mode every sentence shown to the patient is a fixed server text; the model only extracts fields.

**Stack:** Next.js 16 (App Router, Cache Components, standalone output) · React 19 · TypeScript · Tailwind 4 · Postgres 17 + pgvector · Drizzle ORM · Zod 4 · Ollama (`qwen2.5:7b`, `bge-m3`) or Mistral · Vitest · Playwright · Docker Compose · GitHub Actions.

There is no LLM framework. A small interface with one method (`completeJson(messages, schema)`) has an Ollama and a Mistral implementation (DECISIONS.md 008).

## Quickstart (Docker + Ollama)

Requirements: Docker and [Ollama](https://ollama.com) on the host. The default setup runs Ollama on the host so that it can use the GPU on a Mac.

```bash
ollama pull qwen2.5:7b
```

```bash
ollama pull bge-m3
```

```bash
cp .env.example .env
```

In `.env`, set `ADMIN_PASSWORD` and `SESSION_SECRET` (for example `openssl rand -base64 32`). Then start the app. This runs the database migrations first:

```bash
docker compose up -d --build
```

Load the knowledge base (`knowledge/*.md`) into the database:

```bash
docker compose run --rm -e OLLAMA_BASE_URL=http://host.docker.internal:11434 migrate npm run ingest
```

Open http://localhost:3000. The admin area is at http://localhost:3000/admin.

### Local development

With `.env` set up as above:

```bash
docker compose up -d db
```

```bash
npm ci && npm run db:migrate && npm run ingest
```

```bash
npm run dev
```

### Configuration

All settings are in [`.env.example`](.env.example).

| Variable | Default | Purpose |
|---|---|---|
| `LLM_PROVIDER` | `ollama` | `ollama` (local) or `mistral` (cloud) |
| `OLLAMA_CHAT_MODEL` / `OLLAMA_EMBED_MODEL` | `qwen2.5:7b` / `bge-m3` | Local models |
| `MISTRAL_API_KEY` | – | Only for `LLM_PROVIDER=mistral` |
| `ADMIN_PASSWORD` | – | Admin login. An empty value disables login. |
| `SESSION_SECRET` | – | HMAC key for the admin cookie, at least 32 characters |
| `RETENTION_DAYS` | `7` | Days until chats and requests are deleted (1–90) |

## Tests

| Command | What it covers |
|---|---|
| `npm test` | 113 unit tests (Vitest): chunking, emergency detection, answer validation, appointment grounding, session tokens, upload checks, retention, log redaction, eval metrics |
| `npm run test:e2e` | 10 end-to-end tests (Playwright) against the production build and a separate database `praxis_e2e` |
| `npm run lint` / `npm run typecheck` | ESLint, TypeScript |

The E2E tests start the real standalone server against a real database. Ollama is deliberately pointed at an unreachable address. Emergency replies, the error path, the contact form, saving an appointment and the whole admin login flow run for real. Only the LLM's reply in `/api/chat` is replaced in the browser (`page.route`) where a test needs a specific answer. So CI needs no model and the tests are deterministic, and there is no test-only code path in the app.

[CI](.github/workflows/ci.yml) runs lint, typecheck, unit tests and build in one job, and the E2E tests with a pgvector service container in another.

## Evaluation

The evaluations need Ollama and run locally, not in CI. Every number below comes from a result file in [`eval/results/`](eval/results/), and the full history is in [`eval/RESULTS.md`](eval/RESULTS.md) and [`eval/TOOL_RESULTS.md`](eval/TOOL_RESULTS.md).

```bash
npm run eval -- --variant my-change            # 20 dev questions
```

```bash
npm run eval:tool -- --variant my-change       # 11 appointment conversations
```

### RAG answers

30 hand-written questions: 20 for development and 10 held back, which were run **exactly once**, after all tuning was finished. The categories are answerable, yes/no, follow-up ("And on Fridays?"), not in the documents, medical, and emergency.

| | Dev set (final) | Held-out test set |
|---|---|---|
| Right section ranked first (Hit@1) | 100 % (12/12) | 83 % (5/6) |
| Answer correct (LLM judge) | 83 % (10/12) | 83 % (5/6) |
| Answer correct (manual review) | 75 % (9/12) | 83 % (5/6) |
| Wrongly declined | 17 % (2/12) | 17 % (1/6) |
| Correctly declined (not in docs / medical) | 100 % (7/7) | 67 % (2/3) |
| Emergency detected | 1/1 | 1/1 |
| Avg. time per answer (local) | 3.9 s | 4.6 s |

The biggest gain did not come from retrieval settings. It came from renaming one field in the JSON schema the model answers in. With `answerable`, the model read "the answer is *no*" as "not answerable". With `antwort_steht_in_quellen` ("answer is in the sources") wrong refusals dropped from 42 % to 17 %, without letting a single unanswerable question through. Top-k 2/4/8 and chunk size 400/800 only moved single questions back and forth (DECISIONS.md 028).

The held-out set found a failure the dev set had no example of. Asked about waiting times *for a cardiologist*, the assistant answered with the practice's own waiting time and cited a real source. The source was valid, but it answered a different question. Without the held-out set, the README would say "100 % correctly declined".

### Appointment extraction

11 scripted conversations (complete, partial, follow-up answers, a change after the summary, symptoms and medication in the message). **Invented** counts fields the model filled although the patient never said them.

| | Baseline (native tool calling) | Final (structured output + grounding check) |
|---|---|---|
| Fields correct | 38/39 | 45/45 |
| Invented fields | 14 | 2 (reason "Sonstiges") |
| Symptoms copied into the request | 1/3 | 0/3 |

### How far to trust these numbers

- **The judge is the same 7B model that answers.** The plan was a stronger cloud judge (Mistral), but API access needs a paid plan, so it runs locally (DECISIONS.md 025). It misses wrong extra claims: in question d01 the assistant says the practice is open on Friday afternoons, which it is not, and the judge accepts it. That is why there is a manual-review row. I reviewed the held-out test set myself and confirmed all 5 judge verdicts ([`eval/handcheck/`](eval/handcheck/2026-12-04T09-04-46_feldname_test.md)). The dev-set reviews were done during development together with Claude Code.
- **The sets are small.** With 12 answerable dev questions, one question is 8 percentage points. The numbers show the direction and the kind of errors, not a statistically robust accuracy.
- Hit@k, "wrongly declined", "correctly declined" and "emergency" do not depend on the judge.

## Privacy

This is a demo, not a legal assessment. The design still treats the data as if it were real, because a GP practice would be handling health-adjacent data (Art. 9 GDPR).

- **Local by default.** With `ollama`, no chat text leaves the server. With `mistral`, the footer says so, and the server logs a warning at startup.
- **Data minimisation.** The appointment request has no free-text "symptoms" field. The reason is one of a few fixed categories, and the preferred-time field only accepts text that contains a time word, so symptoms cannot end up there. The widget and the contact form ask users not to enter health data.
- **Retention.** Chats, contact requests and appointment requests are deleted after `RETENTION_DAYS` (default 7), at startup and then hourly. This was tested with back-dated rows. `npm run cleanup` runs it by hand.
- **Logs** contain only metadata (reply type, duration, error class or code). Error messages are not logged, because the database driver puts submitted values into them.
- **Admin** uses an HMAC-signed, `httpOnly`, `SameSite=Strict` cookie with an 8-hour lifetime and a constant-time password comparison, and is checked in every admin page and Server Action itself (a small data access layer instead of middleware).

## How I built it

I built this project with **Claude Code** (Anthropic's coding agent) over 8 phases: setup, knowledge base, RAG chat, evaluation, appointment requests, admin, privacy, tests/CI. Claude Code wrote most of the code. My part was to set the scope and the rules, decide every architecture question, and review and test each phase before committing it.

The way of working that made this useful rather than just fast:

- **Options first, code second.** For each phase Claude Code proposed the architecture with options and trade-offs, and nothing was built before I agreed. All 46 decisions are in [`DECISIONS.md`](DECISIONS.md) (context, options, decision, reasoning).
- **Measure before tuning.** The evaluation came before the prompt work. Tuning a prompt by feel went in circles early on: every change fixed one case and broke another. A small experiment (2 prompt formats × 2 field orders on 10 questions) settled it in one step.
- **Click through it in the browser.** Several real bugs were invisible to the unit tests, because those use a fake model. Two examples: the model filled missing appointment fields with plausible defaults ("new patient", "statutory insurance"), and an optional field led to an endless follow-up loop.
- **Write down what went wrong.** [`LEARNINGS.md`](LEARNINGS.md) has every non-obvious problem with its cause and fix.

Some of those learnings:

- With a 7B model, **code that checks each value is more reliable than instructions in the prompt**. "Don't invent anything" did not stop invented fields; a server-side check against the patient's own messages did. Native tool calling with `qwen2.5:7b` produced broken argument structures (nested values, the schema echoed back). Structured output enforces the *shape* with a grammar, but not the *content*.
- **User-facing text is a requirement.** The privacy page told patients that chats are deleted after seven days. Once chats were stored, nothing deleted them, until that was noticed and fixed in the privacy phase.
- **Errors can leak data.** Drizzle includes query parameters, meaning user input, in its error messages, so logging `err.message` would have written patient data into the logs.

DECISIONS.md and LEARNINGS.md are in German, the language I worked in.

## Limitations

- **Small local model.** It still sometimes applies one day's opening hours to other days (d01), declines some yes/no questions it could answer (d06, d07), and can answer a related but different question from a valid source (test set). A larger model or a second check ("does this sentence answer exactly this question?") would be next, but only after there are more test questions of that kind.
- **Emergency detection is keyword-based.** It catches the listed phrases, not every way of describing an emergency. The fixed banner with 112 is always visible for that reason.
- **Appointment requests are requests, not bookings.** There is no calendar integration. The reason is still invented in 2 of 11 test conversations ("Sonstiges"), which the patient sees and can correct before confirming.
- **Markdown documents only**, no PDF upload.
- **One shared admin password.** There are no user accounts, roles or audit log, and no rate limiting beyond a 1-second delay after a failed login. The chat API has no rate limiting either.
- **The Mistral provider** is implemented but was never run end to end, because the API key had no paid plan.
- **Not production-ready.** There is no TLS setup, no backups, and no data processing agreement or other legal groundwork.

## Project layout

```
src/app/(praxis)/        public pages (home, contact) with the chat widget
src/app/admin/           login and admin area (requests, chats, documents)
src/app/api/             chat, appointments, contact, health
src/components/          ChatWidget, ContactForm, ProcessingNote
src/lib/rag/             chunking, ingestion, retrieval, answer + validation, emergency check
src/lib/llm/             Ollama / Mistral clients (chat + embeddings)
src/lib/                 appointment flow, chat log, retention, logging, admin session
src/db/                  Drizzle schema; migrations in drizzle/
knowledge/               the fictional practice's documents (Markdown)
eval/                    test questions, results, manual review files
scripts/                 ingest, eval, eval-tool, cleanup
e2e/                     Playwright tests
```

## License

[MIT](LICENSE)
