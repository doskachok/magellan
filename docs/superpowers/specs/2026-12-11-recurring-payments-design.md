# Recurring payments: design

Date: 2026-12-11. Covers both repos: `Wise Split` (API) and `magellan` (front end).

## Why

Someone in a group pays for a shared subscription (streaming, cloud storage, a gym) and the group splits it every cycle. Today they have to add the same expense by hand every month. They should set it up once and let the app add the expense each time it charges.

## Goals

- Set up a recurring payment once: name, category, amount, who pays, how it is split, how often it charges and on which day.
- The API adds a normal expense to the group on every charge date, even if nobody opens the app.
- Recurring payments have their own section in the group and can be paused, resumed or stopped.
- Expenses already added are never changed by editing, pausing or stopping the recurring payment.

## Non-goals

End dates, "every N months" intervals, reminders and notifications, a different amount each cycle, a step to confirm each charge before it is added, receipts on the recurring payment itself.

## Anti-goals

- A second split UI or any split maths in TypeScript. The recurring payment reuses the expense form and the API's split validation.
- Duplicate or silently missing charges. Each charge date is posted exactly once.
- A job that fails on the same payment every hour without anyone seeing it.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **Background job in the API (picked)** | Expenses appear on the charge date for everyone, whether or not anyone opens the app. Needs a hosted service, which the API doesn't have yet. |
| Post due charges lazily when someone opens the group | No scheduler, but balances are wrong until someone looks, and reads start writing data. |
| Ask a member to confirm each charge | Handles changing prices, but it isn't what was asked: the group wants it to just happen. |

## Decisions

| Topic | Decision |
|---|---|
| Frequencies | Weekly, monthly, yearly. |
| Billing day | Taken from the first charge date. Monthly on the 31st falls on the last day of shorter months and goes back to the 31st afterwards. Yearly on 29 Feb falls on 28 Feb. Dates are always computed from the first charge date, never from the previous charge, so they don't drift. |
| First charge in the past | Allowed, at most one year back. Every missed charge up to today is added at once when it is created. |
| Pause / resume | Paused payments add nothing. Resuming skips the charges missed while paused; the next charge is the first scheduled date from today on. |
| Stop | Ends it for good. It stays in the list marked "Ended" and can't be resumed or edited. |
| Who can manage it | Any group member, same as expenses. The activity log records who did it. |
| Posted charges | Ordinary expenses. Anyone can edit or delete each one. They link back to their recurring payment (`RecurringPaymentId`, set to null if the link ever goes). The expense screen shows "Part of recurring payment: <name>". |
| Who "adds" the charge | The job posts as the recurring payment's owner (its creator). If the owner has left the group, whoever next resumes or edits it becomes the owner. |
| Someone in the split, or the owner, left the group | The job doesn't post. It pauses the payment and logs "paused automatically". Resuming fails with a message to edit the split first. |
| Placeholder claimed by a real user | Their id is rewritten in recurring templates too, the same way it is rewritten in expenses. |
| Charge time | The charge date at 12:00 UTC, matching how the front end stores expense dates. A charge counts as due once its date is today or earlier in UTC. |
| Editing | Changes apply to future charges only. The editable date is the next charge, which must be today or later; it becomes the new billing anchor. |

## Back end (`Wise Split`)

**Model.** New `RecurringPayment` entity (`ITrackable`): `Id`, `GroupId`, `OwnerId`, `Name`, `Note`, `Category`, `CurrencyCode`, `Frequency` (enum), `AnchorDate` (`DateOnly`), `NextChargeDate` (`DateOnly`), `Status` (Active, Paused, Stopped), and the split template: `PayerDetails` (payer id, amount) and `PartialsAssignments` (user id, partial amount, split method), stored as JSON columns. `Transaction` gets a nullable `RecurringPaymentId` (FK, `OnDelete SetNull`). One migration.

**Schedule maths.** A pure function in `WiseSplit.Domain`: the n-th charge date from the anchor (`AddDays(7n)` / `AddMonths(n)` / `AddYears(n)`), and the first charge date on or after a given day. Unit tests cover the 31st, 29 Feb, and weekly.

**Validation.** `CreateRecurringPayment` and `UpdateRecurringPayment` extend the transaction DTOs and add `Frequency`, so the existing split rules (`TransactionUtils`, `FindAmountIssue`) validate the template exactly like an expense. The first charge date must be within the last year.

**Service and endpoints.** `RecurringPaymentService`, exposed as `/recurring-payments`: list by group, get one, create, update, `POST {id}/pause`, `POST {id}/resume`, `POST {id}/stop`. Each checks group membership and logs an activity. New `GroupActivityType` values are appended at the end: RecurringCreated, RecurringEdited, RecurringPaused, RecurringResumed, RecurringStopped. The view includes the total amount, the next charge date and the status.

**Posting.** `PostDueAsync(today)` finds active payments in non-deleted groups with `NextChargeDate <= today`. Each charge gets its own DI scope, with `AuthorizedUserData.Id` set to the owner. In that scope it moves `NextChargeDate` to the following date and calls `TransactionService.AddAsync` with the template as a `CreateTransaction` linked to the payment. Both are saved in one `SaveChangesAsync`, so a charge can't be posted twice or skipped. Membership, validation and the "expense added" activity entry come from the existing code. A failure caused by membership pauses the payment and logs it; any other failure is logged and retried on the next run. Creating a payment posts its due charges straight away, so the user sees them without waiting for the next run. A thin `BackgroundService` calls `PostDueAsync` on start and then every hour.

**Placeholder replacement.** `TransactionGroupService` rewrites the placeholder id in the group's recurring templates as well as in its expenses.

## Front end (`magellan`)

- **Creating.** Step 1 of the new-expense flow gets a "Repeats" choice: Never, Weekly, Monthly or Yearly. When it repeats, the date field becomes "First charge" and the receipt picker is hidden. Saving sends `POST recurring-payments` instead of creating an expense. The paid-by and split steps don't change.
- **Group page.** A "Recurring" section sits between Balances and Expenses whenever the group has any. Each row shows name, amount and "Monthly · next 15 Jan", or "Paused", or "Ended". Ended rows come last.
- **Recurring payment page** (`/groups/:groupId/recurring/:id`): summary, split shares from the API, Edit, Pause/Resume and Stop (Stop asks for confirmation), and the list of expenses it has added.
- **Edit** (`/groups/:groupId/recurring/:id/edit`): the same expense form pre-filled from the template. "Repeats" can't be set to Never, and the date is "Next charge".
- **Expense screen.** A posted charge shows a link to its recurring payment.
- **Activity feed.** `describeActivity` covers the five new types.
- RTK Query endpoints with a `RecurringPayments` tag per group. Creating, editing or resuming also invalidates the group and its debts, because charges may be added. Paths go in `routes`/`routePatterns`. Text goes in the `expenses` and `groups` namespaces.

## Testing

- **Domain unit tests:** schedule maths.
- **Integration tests on real Postgres** (`PostgreDbFixture`): creating with a past start adds the missed charges; posting twice for the same day adds one expense; pause then resume skips the missed charges; stop; a member who left causes an automatic pause; claiming a placeholder rewrites the template; an invalid split is rejected.
- **Front end:** draft reducer tests for the Repeats field. Checked in the browser against the local API.

## Left to the builder

The exact layout of the new screens, within the existing components. Logging details. Whether the posted-charges list comes from a filter on the existing transactions endpoint or from the recurring payment view.

**Shortcut:** this assumes a single API instance. Two instances could both run the job; if the API is ever scaled out, add a Postgres advisory lock or a row-version check.
