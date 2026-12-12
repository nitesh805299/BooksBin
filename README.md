# BooksBin

Single-seller online bookstore for customers in India (INR ₹). Personal learning project.

The catalogue (593 titles, 12 categories) uses public metadata and covers from Open Library.
Prices are generated demo values and stock is an assumed 5 copies per title — neither is real.

## Tech stack

| Layer    | Technology                                                    |
| -------- | ------------------------------------------------------------- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Motion |
| Backend  | Node.js, Express 5, TypeScript, Zod, REST                      |
| Database | PostgreSQL 17 with Prisma 7                                    |
| Pattern  | MVC + Three-Tier: Route → Controller → Service → Repository → Prisma → PostgreSQL |

## Folder structure

```
Books_Bin/
├── backend/
│   ├── prisma/            schema.prisma, migrations/, seed.ts, seed-data/
│   ├── src/
│   │   ├── config/        env + Prisma client
│   │   ├── routes/        URL -> controller (no logic)
│   │   ├── controllers/   HTTP in/out + Zod validation         (Tier 1)
│   │   ├── services/      business rules, transactions          (Tier 2)
│   │   ├── repositories/  all database queries                  (Tier 3)
│   │   ├── models/        API response shapes (DTOs), order status rules
│   │   ├── validators/    Zod schemas
│   │   ├── middlewares/   auth, errors, security, logging
│   │   ├── container.ts   wires repositories -> services -> controllers
│   │   ├── app.ts / server.ts
│   └── tests/             48 API + integration tests (separate test database)
├── frontend/
│   └── src/
│       ├── app/(store)/   customer pages: home, shop, book, cart, checkout, account
│       ├── app/admin/     admin dashboard pages
│       ├── components/    UI building blocks
│       ├── services/      API clients (browser and server)
│       ├── hooks/, types/, utils/
├── docs/                  BRD, PRD, SRS, SDD, HLD, LLD, Database Design, DEPLOYMENT.md
└── render.yaml            backend deployment blueprint (Render free plan)
```

## Running locally

Needs Node.js 20+ and PostgreSQL 17 running on port 5432.

Backend (http://localhost:5000):

```
cd backend
npm install
npm run db:migrate     # create tables
npm run db:seed        # categories, 593 books, admin + demo customer, coupons
npm run dev
```

Frontend (http://localhost:3000):

```
cd frontend
npm install
npm run dev
```

Seeded sign-ins: the admin and demo customer emails and passwords are the `SEED_*` values in
`backend/.env` (that file is not committed).

### Useful commands

| Where    | Command              | What it does                                     |
| -------- | -------------------- | ------------------------------------------------ |
| backend  | `npm test`           | Creates `booksbin_test` DB if needed, runs all tests |
| backend  | `npm run db:studio`  | Opens Prisma Studio (browse tables in the browser) |
| backend  | `npm run catalogue:build` | Re-fetches catalogue metadata from Open Library |
| frontend | `npm run build`      | Production build (catches prerender/type errors) |
| frontend | `npm run lint`       | ESLint                                           |

## Key business rules (where to read them)

- Overselling prevention — `backend/src/repositories/InventoryRepository.ts` (conditional updates)
- Checkout transaction — `backend/src/services/OrderService.ts` (`placeOrder`)
- Order status transitions and stock effects — `backend/src/models/order.model.ts`, `OrderService.applyTransition`
- Payment webhook verification and idempotency — `backend/src/services/PaymentService.ts`
- Totals always computed on the server — `backend/src/services/PricingService.ts`

## Decisions made where the documents were open

| Topic | Decision (change in code/env if the business decides otherwise) |
| --- | --- |
| Backend runtime | Separate Express server (CLAUDE.md), not Next.js Route Handlers (SDD/HLD/LLD) |
| Stock timing | Reserved at order placement; sold on confirmation; released on cancel or after 30 min unpaid |
| Shipping | ₹49 flat, free at ₹499 and above (`SHIPPING_FLAT_FEE`, `FREE_SHIPPING_THRESHOLD`) |
| Payment gateway | Demo gateway with signed webhooks (`PAYMENT_PROVIDER=demo`); no real money |
| Guest checkout | Not allowed — sign-in required |
| Reviews | Any signed-in customer; published only after admin approval; "Verified purchase" from delivered orders |
| Order statuses | SRS list including Refunded |
| Email | Not chosen yet — messages are logged by the backend |
| Google sign-in | Not built yet: needs a Google Cloud OAuth client from the owner |

## Status

- [x] Phase 1 — Environment and project setup
- [x] Phase 2 — PostgreSQL 17 + pgAdmin 4 installed, Prisma connected
- [x] Phase 3 — Backend architecture
- [x] Phase 4 — Database schema (17 tables, CHECK constraints) and seed
- [x] Phase 5 — Backend modules: auth, catalogue, cart, wishlist, addresses, orders, payments, reviews, coupons, admin
- [x] Phase 6 — Frontend: storefront and admin dashboard
- [x] Phase 7 — Integration
- [x] Phase 8 — Testing (48 backend tests; browser walkthrough)
- [ ] Google sign-in (needs OAuth credentials)
- [ ] Phase 10 — Deployment: guide ready in `docs/DEPLOYMENT.md`
