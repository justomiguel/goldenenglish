# ADR — Nagô summer 2027 uses the bundle price plan

Status: accepted. Date: 2026-12-30.

## Context

The summer school sells 1 to 4 weeks in three day lengths, with a discount per week count. Public registration has a zero fee today, so families never reach the pay page, and card payment stays hidden.

## Decision

- Store the prices in the bundle plan tables from migration 283. One section is one week and one day length.
- Each day length is one `program` group with four tiers.
- A Nagô-only seed writes the cohort, the sections, and the plan. Shared code does not name the institute.
- The sibling discount uses the existing discount request. Staff confirm the total.

## Options considered

- **A separate weekly pricing engine.** Rejected. It duplicates quote, payment, and staff review.
- **Monthly tuition plus coupons.** Rejected. A coupon does not know the week count.
- **One section per day length with a week picker.** Rejected. The seat cap must hold per week.

## Consequences

- A priced registration opens the pay page with Mercado Pago, transfer, and cash.
- One database keeps one plan. Another Nagô cohort with bundle prices needs a new decision.
- A morning plus afternoon mix goes to staff review.
- Shared picker copy says "monthly". The January amount is the full stay.
- Tests: tier fixture, mix, overlap, and the seed guard.
