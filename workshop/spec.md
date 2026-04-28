# Workshop spec

## Pickup Slot Scheduling Specification

### 1) Feature summary

This specification defines the "scheduled pickup with slot capacity" feature for the canteen pre-order app.
The goal is to reduce line unpredictability and let students place orders with a reliable pickup window.

### 2) Problem statement

Students reported repeated pain points:

- Waiting in long or unpredictable queues.
- Reaching the counter after preferred items are sold out.
- Not knowing when to leave class/lab for pickup.

### 3) Product objective

Enable users to:

- Place an order in advance.
- Select an available pickup time slot.
- Receive a predictable pickup experience without long waits.

### 4) Scope

#### In scope (implemented)

- Pickup slot generation in 15-minute intervals.
- Slot capacity enforcement at order placement.
- API endpoint to fetch available slots.
- Order creation requires a selected pickup slot.
- UI dropdown for slot selection in menu checkout bar.
- Order list displays pickup slot label.

#### Out of scope (future iterations)

- Real-time inventory counters for specials.
- Push/SMS ready notifications.
- Slot-level kitchen prep estimation.
- Admin slot/capacity configuration UI.

### 5) Technical design

#### 5.1 Data model

Order model additions:

- `pickupAt: DateTime` — canonical timestamp for slot.
- `pickupSlot: String` — display label (e.g., "4:30 PM").

Indexes:

- `@@index([pickupAt])`

#### 5.2 Service behavior

`OrderService` responsibilities:

- Generate next `SLOT_COUNT` upcoming slots in `SLOT_MINUTES` intervals.
- Compute remaining capacity per slot (`SLOT_CAPACITY - used`).
- Reject order creation when:
  - pickup timestamp is invalid,
  - slot is no longer valid,
  - slot capacity is full,
  - any ordered item is unavailable.

#### 5.3 API behavior

- `GET /api/orders/slots`
  - Auth required.
  - Returns slot list with:
    - `pickupAt`,
    - `label`,
    - `remaining`,
    - `full`.

- `POST /api/orders`
  - Auth required.
  - Requires:
    - `items` (non-empty),
    - `pickupAt` (string datetime).
  - Returns `400` with clear error for invalid/full slot.

### 6) UX requirements

Menu page checkout bar:

- Show pickup slot dropdown for logged-in users.
- Default-select first non-full slot.
- Disable place-order action when no slot selected.
- Show backend validation errors in UI.

Orders page:

- Display pickup slot label for each order.

### 7) Implementation map

#### Updated files

- `prisma/schema.prisma`
- `prisma/seed.ts`
- `src/lib/services/order.ts`
- `src/app/api/orders/route.ts`
- `src/app/menu/_components/menu-client.tsx`
- `src/app/orders/page.tsx`

#### Added files

- `prisma/migrations/20260428103902_add_pickup_slots/migration.sql`
- `src/app/api/orders/slots/route.ts`

### 8) Validation checklist

Run from project root:

1. `npm install`
2. `npm run db:migrate`
3. `npx prisma generate`
4. `npm run db:seed`
5. `npm run lint`
6. `npm test`
7. `npm run dev`

Manual checks:

- Open `/menu`, add items, choose slot, place order.
- Confirm order appears in `/orders` with pickup slot.
- Attempt placing order with stale/full slot and verify error handling.

### 9) Acceptance criteria

- User can choose a pickup slot before placing order.
- Backend enforces slot validity and capacity.
- Orders persist pickup timestamp and human-readable slot.
- Orders screen displays selected pickup slot.
- No route bypasses auth wrapper and no direct Prisma calls from API routes.
