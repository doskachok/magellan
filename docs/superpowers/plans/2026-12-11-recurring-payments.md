# Recurring payments Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a group set up a subscription once and have the API add it as an ordinary expense every cycle, with pause, resume and stop.

**Architecture:** A `RecurringPayment` row holds the schedule and the split template. Posting goes through the existing `TransactionService.AddAsync`, so validation, membership checks and the activity log are reused. A hosted job calls `PostDueAsync` every hour. The front end reuses the new-expense flow with a "Repeats" chip and adds a recurring section and page.

**Tech Stack:** ASP.NET Core 10, EF Core 10 + Npgsql (JSON owned collections, `xmin` row version), xUnit v3 + Testcontainers; React 19, RTK Query, styled-components, i18next.

**Spec:** `docs/superpowers/specs/2026-12-11-recurring-payments-design.md`

## Global Constraints

- Split maths stays in the API. The front end only encodes input and shows what the API returns.
- `GroupActivityType` values are only appended (20 onwards); existing numbers never change.
- Charges are dated at 12:00 UTC on the charge date. The front end sends recurring dates as `YYYY-MM-DDT12:00:00Z`.
- First charge at most one year in the past. The edited next charge must be no earlier than yesterday (UTC), to allow for time zones.
- Branches: `feature/recurring-payments` in both repos.

## Review Focus

1. A monthly charge anchored on the 31st must land on 28/29 Feb and then on 31 Mar (it computes from the anchor, never from the previous charge). Covered by `RecurrenceScheduleTests`.
2. Running `PostDueAsync` twice on the same day must add one expense, not two. Covered by `PostDue_twice_adds_once`.
3. Someone in the split leaves: the job pauses instead of throwing every hour, and resume is refused until the split is edited. Covered by `PostDue_pauses_when_member_left` and `Resume_refused_while_locked`.
4. Claiming a placeholder must rewrite the template's ids. Covered by `Placeholder_takeover_rewrites_template`.
5. Resuming after a pause must skip the missed charges. Covered by `Resume_skips_missed_charges`.

---

### Task 1: Model, migration, schedule maths (API)

**Files:**
- Create: `WiseSplit.Database/Recurring/RecurringPayment.cs` (entity + `RecurringFrequency { Weekly, Monthly, Yearly }`, `RecurringStatus { Active, Paused, Stopped }`, `RecurringPayer { PayerId, Amount }`, `RecurringShare { UserId, PartialAmount, SplitMethod }`)
- Modify: `Transaction.cs` (`Guid? RecurringPaymentId`), `DbContext.cs` (DbSet, key, `OwnsMany(...).ToJson()` for both template lists, FK `SetNull`, `Version` as `IsRowVersion()` mapped to `xmin`), `GroupActivityType.cs` (RecurringCreated=20, RecurringEdited=21, RecurringPaused=22, RecurringResumed=23, RecurringStopped=24, RecurringAutoPaused=25)
- Create: migration `AddRecurringPayments`
- Create: `WiseSplit.Domain/Recurring/RecurrenceSchedule.cs`
- Test: `WiseSplit.Tests/RecurrenceScheduleTests.cs`

**Interfaces (produces):**
- `RecurrenceSchedule.ChargeDate(DateOnly anchor, RecurringFrequency frequency, int n) : DateOnly`, which gives the n-th charge, with n=0 being the anchor.
- `RecurrenceSchedule.FirstOnOrAfter(DateOnly anchor, RecurringFrequency frequency, DateOnly day) : DateOnly`

- [ ] Tests: monthly anchor 2026-01-31 gives n=1 → 2026-02-28, n=2 → 2026-03-31. Yearly anchor 2028-02-29, n=1 → 2029-02-28. Weekly anchor 2026-12-01, n=2 → 2026-12-15. `FirstOnOrAfter(2026-01-31, Monthly, 2026-03-01)` → 2026-03-31. `FirstOnOrAfter(anchor, f, anchor)` → anchor. A day before the anchor gives the anchor.
- [ ] Implement, add the migration, `dotnet build`, run the tests, commit.

### Task 2: Service, endpoints, posting job (API)

**Files:**
- Create: `WiseSplit.DTO/Recurring/` with `CreateRecurringPayment : CreateTransaction { RecurringFrequency Frequency }`, `UpdateRecurringPayment : CreateRecurringPayment { Guid Id }`, `RecurringPaymentView { Id, GroupId, OwnerId, Name, Note, Category, CurrencyCode, Frequency, Status, AnchorDate, NextChargeDate, TotalAmount, IsLocked, PayerDetails, PartialsAssignments }`
- Create: `WiseSplit.DTO/Validations/Recurring/*Validator.cs`. Each includes `CreateTransactionValidator`, plus `Frequency` IsInEnum and the date windows from Global Constraints.
- Create: `WiseSplit.DTO/Mappings/RecurringMappings.cs` (`ToView`, `ApplyTo(RecurringPayment)`, `ToCharge(RecurringPayment, DateOnly) : CreateTransaction`)
- Create: `WiseSplit.Core/Services/Abstractions/IRecurringPaymentService.cs`, `WiseSplit.Core/Services/RecurringPaymentService.cs`, registered in `CoreModule`
- Modify: `ITransactionService.AddAsync(CreateTransaction, CancellationToken, Guid? recurringPaymentId = null)`, `TransactionView`/`TransactionListView` + mappings (`RecurringPaymentId`), `TransactionGroupService.TakeOverPlaceholder` (rewrites templates)
- Create: `WiseSplit/Controllers/RecurringPaymentsController.cs`, `WiseSplit/RecurringPaymentsJob.cs` (`BackgroundService`, hourly `PeriodicTimer`, one DI scope per run)
- Test: `WiseSplit.Tests/RecurringPaymentServiceTests.cs`; extend `TestInfrastructure` with `Recurring`

**Interfaces (produces):** `GET recurring-payments?groupId=`, `GET recurring-payments/{id}`, `POST recurring-payments` (returns the view), `PUT recurring-payments`, `POST recurring-payments/{id}/pause|resume|stop`. Service: `GetListAsync(Guid groupId)`, `FetchAsync(Guid id)`, `AddAsync`, `UpdateAsync`, `PauseAsync`, `ResumeAsync`, `StopAsync`, `PostDueAsync(DateOnly today)`.

Posting: for each active payment in a live group with `NextChargeDate <= today`, set the scoped `AuthorizedUserData.Id` to its owner. If the owner or anyone in the template isn't a member, set it to Paused and log RecurringAutoPaused (actor = owner). Otherwise move `NextChargeDate` on and call `AddAsync(charge, ct, id)`, so both are saved together. On `DbUpdateConcurrencyException`, skip that payment; the change tracker is cleared after each one. Creating a payment calls the same per-payment posting.

- [ ] Tests:
  - `Create_with_past_start_adds_missed_charges` (monthly, anchor 2 months back gives 3 expenses linked to it, and the next charge is in the future)
  - `PostDue_twice_adds_once`
  - `Pause_then_resume_skips_missed_charges`
  - `Stop_blocks_resume_and_edit`
  - `PostDue_pauses_when_member_left`
  - `Resume_refused_while_locked`
  - `Placeholder_takeover_rewrites_template`
  - `Edit_changes_future_only` (a past expense keeps its old amount)
  - `Non_member_cannot_read`
- [ ] Implement, `dotnet test`, commit.

### Task 3: Front end: data and form

**Files:**
- Create: `src/features/recurring/types.ts` (`RecurringFrequency` enum 0..2, `RecurringStatus` 0..2, `RecurringPayment`, `CreateRecurringPayment`, `UpdateRecurringPayment`), `src/features/recurring/api.ts` (tag `RecurringPayments` by group id and by recurring id; mutations also invalidate `expenseTags(groupId)`)
- Modify: `store/api.ts` (tag), `lib/routes.ts` (`recurringPayment`, `editRecurringPayment`, patterns `/groups/:groupId/recurring/:recurringId[/edit]`), `features/expenses/types.ts` (`recurringPaymentId?: string | null` on `Transaction` and the group list type)
- Modify: `features/expenses/new/draft.ts` (`repeats: RecurringFrequency | null`, `draftFromRecurring`), `steps.tsx` (Repeats chip + dialog, "First charge"/"Next charge" label, receipts chip hidden while repeating), `NewExpensePage.tsx` (save branch, `EditRecurring`, Never hidden when editing)
- Test: `draft.test.ts` (`draftFromRecurring` round-trips the template; `createDraft` has `repeats: null`)

### Task 4: Front end: screens

**Files:**
- Create: `src/features/recurring/RecurringPaymentPage.tsx` (summary, Pause/Resume/Stop with `ConfirmDialog`, a banner when paused or locked, split shares from `usePreviewSplitQuery`, the group's expenses filtered by `recurringPaymentId`)
- Modify: `GroupDetailsPage.tsx` (Recurring section with active, then paused, then ended; repeat icon on linked expense rows), `ExpenseDetailsPage.tsx` (link row), `app/router.tsx`, `features/activity/types.ts` + `describeActivity.ts`, `public/locales/en/{expenses,groups}.json`
- [ ] `npm run lint`, `npx vitest run`, `npm run build`; check in the browser against the local API with the seed data. Commit.
