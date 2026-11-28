# Gnomon — Product Requirements Document

**Status:** Draft v0.1 · **Last updated:** 2026-11-24

## 1. Overview

Gnomon (pronounced NO-mon) is a web app where a visitor enters their birth details, sees their natal chart, and asks an AI "oracle" questions about their life — *Should I leave my job? Should I go freelance? Should I go on this date? Should I go for the promotion?* The oracle answers in a mystical-but-grounded voice, citing specific placements in the person's birth chart and the planets' current positions (transits).

**The name:** a gnomon is the pointer on a sundial that casts the shadow telling the time. Like a gnomon, the app reads the sky's position and points to what time it is in your life.

Inspiration: Co–Star's personalized, transit-aware tone, but conversational.

## 2. Goals and non-goals

### Goals
- A polished, working demo suitable for a portfolio site and a LinkedIn post.
- Accurate chart calculations (same engine professional astrology sites use).
- Answers that feel personal because they reference the user's real placements and today's transits.
- Predictable, capped hosting and AI costs.
- Safe, responsible answers on sensitive topics.

### Non-goals (v1)
- User accounts or logins.
- Scraping or reusing content from astro-seek or other astrology sites.
- Synastry (compatibility between two charts), daily push notifications, mobile apps.
- Monetization.

## 3. Audience

The general public, in practice a small audience arriving from a portfolio site or LinkedIn. Most visitors will try it once or twice. The first-run experience must be fast and frictionless: no sign-up, no API key.

## 4. User flow

1. **Landing:** short pitch, privacy note, "Get my chart" button.
2. **Birth details form:** name (optional), birth date, birth time (with a "I don't know my birth time" option), birth city (autocomplete).
3. **Chart view:** Big Three (Sun, Moon, Rising), planet placements by sign and house, major aspects, chart wheel image.
4. **Ask the oracle:** chat box with example questions; streamed answers that reference placements and current transits.
5. **Limit reached:** friendly message when the visitor's daily free questions are used up ("The oracle rests until tomorrow").

## 5. Functional requirements

### 5.1 Birth details and location
- Geocode the birth city to latitude/longitude (GeoNames or OpenCage).
- Resolve the historical time zone for that place and date (daylight saving included).
- **Unknown birth time:** calculate with a noon default, hide houses and Rising sign, and tell the oracle that houses are unknown.

### 5.2 Chart calculation
- Library: **kerykeion** 6 (Python), using its built-in **libephemeris** engine (the successor to its Swiss Ephemeris backend).
- Natal chart: planets (Sun–Pluto, plus North Node and Chiron), signs, houses (Placidus by default), major aspects, chart wheel SVG.
- **Transits:** today's planet positions and their aspects to the natal chart, recalculated on each question.
- Charts are calculated on demand and never stored on the server.

### 5.3 Oracle (AI)
- Provider: **Claude API** (Anthropic Python SDK).
- Model: configurable via environment variable. Default to be decided (see Open Questions).
- The **server builds the whole prompt**: system prompt + structured chart summary + current transits + the user's question. The browser sends only the question text and birth details.
- Answers are streamed to the browser.
- The chart portion of the prompt uses prompt caching to reduce the cost of follow-up questions.
- Conversation memory: only the last few turns are kept.

### 5.4 Oracle voice and behavior
- Mystical, warm, specific. Cites placements ("With Saturn transiting your 10th house…").
- Offers perspective and questions to reflect on, not commands.
- Stays on topic: politely declines requests unrelated to the user's life and chart (essays, code, general chat).
- Framed as reflection and entertainment.

## 6. Safety, abuse, and cost controls

### 6.1 Spending ceiling (outside the app)
- Dedicated Anthropic Console **workspace and API key** used only for this app.
- **Monthly spend limit** on that workspace (starting at $20).
- Prepaid credit with **auto-reload off**.

### 6.2 API key protection
- Key lives only in a server-side environment variable: never in frontend code, the browser, or git.
- `.env` files are git-ignored from the first commit.
- If a leak is suspected: delete the key in the Console and issue a new one.

### 6.3 Endpoint abuse (using the app as free Claude)
- The client cannot choose the model, system prompt, or `max_tokens`.
- Question length capped (about 500 characters); answer length capped.
- System prompt keeps the oracle in character and on topic.

### 6.4 Usage limits
| Layer | Setting |
|---|---|
| Per-visitor limit (IP + browser cookie) | 3 questions per day |
| Global daily cap (all users) | 100 questions per day |
| Bot protection | Cloudflare Turnstile |
| Kill switch | Environment variable that disables the oracle instantly |

Approximate worst-case cost at the global cap of 100 questions per day:

| Model | Per day | Per month |
|---|---|---|
| Claude Opus 5.5 | ~$3 | ~$90 |
| Claude Sonnet 5.5 | ~$1.50 | ~$45 |
| Claude Haiku 5.5 | ~$0.15 | ~$5 |

The Console spend limit sits above all of these.

### 6.5 Sensitive topics
- Health, medication, legal, and financial decisions: give astrological perspective but clearly point to qualified professionals.
- Self-harm or crisis signals: step out of the oracle persona and share crisis resources.
- Visible note in the UI: answers are for reflection and entertainment, not professional advice.

### 6.6 Privacy
- No birth details or questions stored on the server. Birth details are kept in the visitor's browser only.
- Logs record counts and errors, never question text alongside identifying information.
- One-line privacy note: "Your birth details stay in your browser; questions are sent to Claude to generate answers."

## 7. Architecture

```
Browser (Next.js frontend)
  ├─ Birth form, chart view, oracle chat
  └─ Birth details stored in localStorage
        │
        ▼
Python backend (FastAPI + kerykeion)
  ├─ /geocode     city → lat/lng + timezone
  ├─ /chart       natal chart + wheel SVG
  ├─ /oracle      rate-limit check → natal + transits → Claude (streamed)
  └─ Rate-limit counters (small key-value store, e.g. Redis)
        │
        ▼
Claude API (server-side key)
```

## 8. Hosting

- Frontend and backend hosted on managed platforms with deploys triggered by pushing to GitHub.
- Served on the owner's custom domain (likely a subdomain such as `oracle.<domain>`).
- Exact platforms to be decided at deploy time (see Open Questions).

## 9. Licensing

- kerykeion and libephemeris are licensed under the **AGPL-3.0**. Serving the app publicly means its source code must be made available, which a public GitHub repository satisfies. A closed-source or paid version would need different licensing.
- Chart interpretations are written by Claude, not copied from any astrology site.

## 10. Future ideas

- **Bring your own key (BYOK):** a setting where visitors use their own Claude key, which removes their daily limit. The browser calls Claude directly so the key never touches the server.
- **Hybrid:** free daily allowance on the owner's key plus optional BYOK.
- Accounts, saved charts, daily horoscope, compatibility readings, paid tier.

## 11. Milestones

1. Local backend: geocoding, natal chart, transits.
2. Oracle endpoint with system prompt, streaming, and caching.
3. Frontend: form, chart view, chat.
4. Safety layer: rate limits, global cap, Turnstile, kill switch, sensitive-topic behavior.
5. Deploy to custom domain.
6. Polish: visual design, example questions, share-worthy screenshots.

## 12. Open questions

- Which Claude model for the free tier (cost vs. answer quality)?
- Which hosting platforms for the frontend and backend?
- Which domain or subdomain?
- Visual style and branding.
