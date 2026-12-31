# ADR — Optional student ficha and live document lookup

Status: accepted. Date: 2026-12-30.

## Context

Nagô registration asks for health, address, emergency, and protocol data before a family can enroll. The user wants basic data at registration and the full ficha later, as optional.

The document step needs a Continue button to run the lookup. The user wants the same result while the person types.

## Decision

- Store the ficha in `profiles.student_ficha` (JSONB, nullable).
- The API roles get no SELECT on that column, like the care notes in migration 181. Server code reads and writes it after one authorization check: the adult student, the linked tutor, or an admin.
- A linked minor cannot edit it. The tutor does.
- Registration accepts an empty pack. A sent pack is still validated.
- The lookup runs after a 500 ms pause or on blur. The server action has a limit per tenant and IP.

## Options considered

- **Keep the ficha only on `registrations`.** Rejected. A student created by staff has no registration row.
- **A new table.** Rejected. The ficha is one document per student, and the care-note pattern already protects a column.
- **Return only the student name from the lookup.** Rejected by the user. The full prefill stays.

## Consequences

- Staff can enroll a student with no health data and no signed protocol.
- Anyone who knows a document can still read the contact data of that student. The action limit reduces bulk reads. The limit is in memory for each server instance. A direct call to the database function skips it, because `anon` keeps the grant.
- Tests: column privilege, authorization, partial save, and the lookup limit.
- Logs: `[ge:server]` with `lookup_rate_limited`, `lookup_unavailable`, and the ficha save codes. Logs never include ficha text.
