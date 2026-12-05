<div align="center">

<img src="public/brand/hapag-mark.svg" alt="" width="88">

# Hapag

**A place at the table for everyone.**
Surplus food from Baguio shops, sold cheap before it goes to waste, and what still doesn't sell is passed on to the people who need it.

[**Open the live app →**](https://se-hapag.vercel.app/login)

[![CI](https://github.com/malemanape/Hapag/actions/workflows/ci.yml/badge.svg)](https://github.com/malemanape/Hapag/actions/workflows/ci.yml)
![Astro](https://img.shields.io/badge/Astro-17150F?logo=astro&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-C13D1F?logo=typescript&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-17150F?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-C13D1F?logo=postgresql&logoColor=white)
![Celery](https://img.shields.io/badge/Celery-Redis-17150F?logo=celery&logoColor=white)

<picture>
  <source media="(prefers-color-scheme: light)" srcset=".github/readme/signin-light.png">
  <img src=".github/readme/signin-dark.png" alt="Hapag's sign-in screen: the hapag wordmark, &quot;Welcome back.&quot;, three photos of bread and pastries, and a sign-in card with a brick-red button." width="860">
</picture>

</div>

## About

*Hapag* is Tagalog for the dining table. Restaurants, carinderias, bakeries, cafés and groceries list the food they couldn't sell today at a discount. Buyers reserve it, then pick it up or have it delivered. Food that's still on the shelf close to expiry doesn't get thrown out: Hapag moves it on its own to partner organizations, such as LGUs, government agencies, charities and shelters, as a deeper discount or a free donation.

It's a team project for IT 313 at Saint Louis University: an Astro frontend on Vercel and a FastAPI backend on Render, on Supabase's Postgres and auth.

## How it works

<p align="center">
  <img src=".github/readme/flow.gif" alt="Animated walkthrough in three steps: a bakery's Manage Listings with a bag of pandesal expiring in two hours; the pandesal is moved to partners, with the notification &quot;Moved to the Surplus Board&quot;; a community kitchen's orders, where the pandesal is marked distributed." width="800">
  <br>
  <sub>A redrawn walkthrough with sample shops and food. The screens, wording and flow are the app's.</sub>
</p>

1. **On sale.** A shop lists surplus with its photo, price, stock, expiry and how it can be collected. Buyers see it on the marketplace straight away, with the original price struck through and the saving spelled out.
2. **To partners.** A scheduled job checks for food that is close to expiry and still in stock. It moves those listings to the partners' **Surplus Board**, tells the shop ("Moved to the Surplus Board"), lets partners know, and writes an audit record. The shop can lower the price further or make it a free donation.
3. **Rescued.** A partner claims it, collects it or has it delivered, and marks the order **distributed** once the food has reached the people it serves. Every distributed order counts toward the food rescued in Baguio.

## Four roles, one app

| Role | What they do |
| --- | --- |
| **Buyer** | Browse and search the marketplace, save and compare listings, check out a whole cart at once, pick up with a code or track a delivery, and review the shop afterwards. |
| **Seller** | List food in a four-step form with photo upload, manage stock and prices, hand over orders, offer surplus to partners or donate it, and follow sales, savings and food rescued on an analytics page. |
| **Partner** | Register as an organization, then buy discounted surplus or claim donations from the Surplus Board, and mark what was handed out as distributed. |
| **Admin** | Approve sellers and partners, ban accounts, moderate listings, see who is connected, export transactions as CSV, and follow the totals of food rescued. |

## Highlights

**No overselling.** Reservations lock the listing's row in Postgres, so two people can't buy the last item, and a whole cart checks out all at once or not at all. Tests against a real Postgres race two orders for the last unit to prove it.

**Live stock.** When stock changes, every open page updates over WebSockets. With Redis configured, the change reaches every API instance through pub/sub.

**Surplus that moves on its own.** A Celery job on Redis handles listing expiry and surplus escalation. On Render's free plan, which has no background workers, a GitHub Actions schedule calls the same job through a secret-protected endpoint every 15 minutes.

**Secure by default.** Supabase issues the sign-ins and the API checks every token. Each route is guarded by role, sign-up, ordering and other write endpoints are rate limited, and important actions write to an audit log.

**Accessible, light and dark.** WCAG 2.1 AA colour contrast, 44 px touch targets, focus trapped in dialogs, results announced to screen readers, and layouts checked from 320 px to 2560 px. The light and dark themes share one set of colour tokens, and the motion stops for anyone who asks for reduced motion.

<p align="center"><img src=".github/readme/signin-phone.png" alt="The sign-in screen on a phone." width="300"></p>

## Tech stack

| Part | Built with |
| --- | --- |
| Frontend | Astro, TypeScript (strict), hand-written CSS, Supabase JS for sign-in |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy (async) with asyncpg, Alembic |
| Data and auth | PostgreSQL on Supabase (with `pg_trgm` for typo-tolerant search), Supabase Auth and Storage |
| Jobs and email | Celery and Redis, Resend |
| Hosting and CI | Vercel (frontend), Render (API), GitHub Actions (checks, tests and scheduled jobs) |

## Running it locally

**Frontend** (Node 22):

```bash
npm install
cp .env.example .env    # set PUBLIC_API_BASE_URL and the Supabase keys
npm run dev             # http://localhost:4321
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Static build into `dist/` |
| `npm run check` | Type-check every `.astro` and `.ts` file |
| `npm test` | Unit tests for the form helpers |

**Backend** (Python 3.12): see [`backend/README.md`](backend/README.md) for the Supabase setup, environment variables and deployment.

```bash
cd backend
pip install -r requirements-dev.txt
uvicorn app.main:app --reload    # http://localhost:8000/docs
pytest
```

The database tests need a throwaway Postgres in `TEST_DATABASE_URL` and are skipped without one. CI runs them against Postgres 16 on every push.

## Project layout

```
src/            Astro frontend: pages by role, components, layouts, client scripts, styles
public/         Brand marks and the food photos (credits in public/photos/CREDITS.md)
backend/app/    FastAPI app: routers, services, models, schemas, workers, realtime
backend/alembic Database migrations
backend/tests   Unit tests, and Postgres tests for locking, admin and orders
docs/           API contract, decisions, roles, brand, requirements coverage, backups
```

## Team

Built by a team of five for IT 313. Who owned what is in [`docs/ROLES.md`](docs/ROLES.md), and how we worked (branches, commits, reviews) is in [`CONTRIBUTING.md`](CONTRIBUTING.md). The decisions we made along the way, including the rename from SecondServe, are in [`docs/DECISIONS.md`](docs/DECISIONS.md).

Food photos are from Wikimedia Commons under CC0 and CC BY-SA. See [`public/photos/CREDITS.md`](public/photos/CREDITS.md).
