# Operations interface: plan

**Goal:** the operations CRM. Leads from enquiry to customer, daily tasks and reminders, documents and reports, payments, doctor commission, and **refunds** (D2: no separate refunds app).
**Users:** operations executives, branch heads, refund pickup staff, refund approvers. Each sees only the screens their permissions allow. Subdomain: `ops.<domain>` (name OPEN).
**Brief refs:** §6, §7, §8. Reminder logic: backend `docs/reminders-spec.md`. Data: backend `docs/data-model.md`.
**Must be fully defined by 2 Dec 2026.** Items marked OPEN wait on the POC.

## Operations refinement, 13 Dec 2026 (supersedes screens 1, 2, 4, 5, 6, 8, 11 where they differ)
Sidebar layout and brand theme from the company logo (`brand-600` red, `stone` neutrals). Screens now: **Dashboard** (`/`: today's tasks grouped as rental payment follow-ups, service reminders, other; overview counts; quick actions), **Leads** (simple table, Convert, Quotation for sale leads), **Convert lead** (type-specific form, rental tenure 15 days / 1 month, bank details for the deposit refund, signed-form upload), **Rentals / Sleep Studies / Sales** (separate tables, `/rentals?filter=ending|due`, `/sales?filter=service`), **Return machine** (`/rentals/:id/return`), **Returned** (tracker + daily return report CSV, needs `returns:report`), **Tasks** (outcomes: follow-up completed, payment received, extended, wants to return). Old `/customers` redirects to `/rentals`; detail stays `/customers/:type/:id`. Rent payments record the first day of the tenure paid for. Shared: `components/Documents.tsx` (signed forms), `TaskCard.tsx`, `RecordBits.tsx`. See the backend `docs/decisions.md` D13 and `docs/open-questions.md` Q23 to Q27.

## Navigation (shown by permission)

| Menu | Needs | Screens |
|---|---|---|
| My Tasks | tasks.view | 1 |
| Leads | leads.view | 2, 3, 4 |
| Customers | leads.view | 5, 6 |
| Payments | payments.view | 7, 8 |
| Commission | commission.view | 9 |
| Refunds | refunds.create or refunds.view | 11, 12, 13 |

Refund pickup staff (only `refunds.create`) land straight on screen 11 and see nothing else.

## Screens

### 1. My Tasks (home)
Sections **Overdue** (red), **Today**, **Upcoming 7 days**. Card per task: title, patient/lead name, tap-to-call phone, due date, link to the record. Buttons: **Done** (optional note) · **Snooze** (date) · **Cancel** (reason required) · **Prepare WhatsApp** when the task has a template (opens the wa.me link from `POST /api/messages/prepare`). All-branch users get a branch filter.
API: `GET /api/tasks?bucket=`, `POST /api/tasks/:id/done|snooze|cancel`, `POST /api/messages/prepare`.

### 2. Leads list
Filters: status, type, source, assignee, follow-up date range, search (name/phone), branch (All users only). Default view: open leads, follow-up date ascending. Desktop: table. Mobile: cards. Row quick actions: call (`tel:`), WhatsApp.
Columns: name, phone, type, source (doctor name if doctor), status, assignee, next follow-up, created.
API: `GET /api/leads`.

### 3. Lead detail
- **Header:** name, phone (call / WhatsApp), type, source/doctor, branch, created date.
- **Status** selector, **Assignee** (needs `leads.assign`), **Next follow-up** date. Rules:
  - `follow_up` requires a next follow-up date.
  - `not_interested` / `lost` require a reason (saved as a note).
  - `converted` only through the **Convert** button (screen 4).
  - Status list itself: OPEN Q2 (proposal: new, contacted, follow_up, quoted, scheduled, converted, not_interested, lost).
- **Branch-head details** (§6.3), fields depend on type:

  | Type | Fields |
  |---|---|
  | Sleep study | precise location, price, appointment date-time |
  | Sale | precise location, machine description, sale price, schedule date-time |
  | Rental | precise location, machine description, monthly rent, deposit, schedule date-time |
  | Technical service | none in this phase (handled in the Service interface) |

- **Timeline:** notes, calls, status changes, documents, prepared messages (newest first). "Add note" and "Log call" buttons.
- **Documents:** upload with a document type; list with download. Quotation for sales is uploaded here (§6.4).
- **Open tasks** for this lead.

API: `GET /api/leads/:id`, `PATCH /api/leads/:id`, `PUT /api/leads/:id/details`, `POST /api/leads/:id/events`, `POST /api/documents`, `GET /api/documents/:id/url`.

### 4. Convert lead
Creates or links the **patient** (matched by phone; confirm if found) and the customer record. Fields by type:

| Type | Fields | Starts reminders |
|---|---|---|
| Rental | start date, end date, monthly rent, deposit, machine serial (optional), doctor (prefilled from source) | report days, last-6-days end check |
| Sale | sale date, machine price, consumables, device type, model, **serial number** (required: drives free service) | service due at 6/12/18/24 months |
| Sleep study | appointment date-time, price, doctor | after "mark done": call next day + day 2 |

API: `POST /api/leads/:id/convert`.

### 5. Customers: Rentals / Sales / Sleep studies (tabs)
- **Rentals:** filters Active, Ending in 7 days, Ended. Columns: patient, machine, start, end, monthly rent, deposit, rent paid up to.
- **Sales:** patient, machine, serial, sale date, next service due.
- **Sleep studies:** patient, appointment, done/not done.

### 6. Customer detail (rental / sale / sleep study)
- **Onboarding checklist** (§6.5): required documents per type, each with an upload button; missing ones highlighted.
  - Sleep study: consent form, sleep study form, payment receipt
  - Rental: consent form, rental form, payment receipt (deposit + rent)
  - Sale: consent form, sales form, payment receipt, invoice
- **Payments** for this customer + "Record payment" (screen 8).
- **Reports:** upcoming report tasks; "Send report" (screen 10).
- **Rental actions:** **Extend** (new end date; reminders move automatically) · **End rental** (then offers "Start refund" → screen 11 prefilled).
- **Sleep study action:** **Mark done** (date) → starts the follow-up calls.
- Doctor commission status (rentals).

### 7. Payments list
Filters: date range, mode, kind, branch. Totals at the bottom. Export: admin interface.

### 8. Record payment (dialog)
| Field | Rules |
|---|---|
| Kind | rent, deposit, sleep study, sale, service (prefilled from context) |
| Amount | whole rupees, > 0 |
| Mode | cash, UPI, transfer, challan, cheque, other |
| UTR | **required for UPI and transfer** |
| Challan ref | shown for challan |
| Received on | defaults to today |
| Rent month | required for rent (rent is collected at the start of the month); one payment per month per rental |
| Receipt | optional upload (doc type payment_receipt) |

The first rent payment on a rental with a doctor creates that doctor's commission (status due).

### 9. Doctor commission
Tabs Due / Paid. Columns: doctor, patient, rental start, amount, status, paid on. "Mark paid" (date, note) needs `commission.pay`. Totals per doctor. The amount rule is OPEN Q6.

### 10. Send report (from a task or customer detail)
1. Pick an uploaded report PDF or upload a new one (doc type report).
2. Choose recipient: patient or doctor.
3. **Prepare WhatsApp** → opens wa.me with the text. The file itself: OPEN Q5 (staff attach it manually, or the text includes a secure expiring link).
4. Staff tap "Sent" → recorded, and the report task is marked done.

### 11. Refund: pickup (mobile, one screen; `refunds.create`)
| Field | Rules |
|---|---|
| Customer | search ended/ending rentals and sales by patient name or phone; shows deposit |
| Returned on | defaults to today |
| Reason | text |
| Problems | text, optional |
| Deductions | add rows: type (transport, damage, other), amount, note |
| Refund amount | shown live: deposit − deductions; never below 0 (block submit) |
| Bank details | account holder name, account number (typed twice, must match), IFSC (format `AAAA0XXXXXX`), bank name |

After submit the pickup user can't reopen it. Bank details go straight to the server, which encrypts them.

### 12. Refunds list (`refunds.view`)
Tabs: Pending, Approved, Paid, Rejected. Columns: patient, returned on, deposit, deductions, refund amount, account (masked `XXXX1234`), status.

### 13. Refund detail
- Summary, deductions, problems.
- **Show bank details** (needs `refunds.bank_details.view`; each view is logged).
- **Approve** / **Reject** (reason) with `refunds.approve`.
- **Record NEFT** with `refunds.record_payment`: UTR, refunded on, upload challan. NEFT itself happens outside (minimum 2 working days).
- **Prepare WhatsApp update:** the same message the team posts today (patient, reason, bank details, returned on, refund amount, refunded on, problems), plus the challan per Q5.

## Edge cases to handle
- Same phone, second lead (e.g. a sleep-study patient now wants a rental): allowed; show the earlier leads on the detail page.
- Lead converted by mistake: admin fixes it (admin interface). No undo button here.
- Rental extended after an end-check task was already done: future tasks move; done tasks stay.
- Payment with a UTR already used (PROPOSED): the API warns (409) and staff confirm.
- Refund deductions larger than the deposit: blocked (refund can't go negative).
- Branch user opens a link to another branch's record: "Not found".

## Build order (client team)
Build each screen once its endpoints show ✓ in the backend `PLAN.md`.
1. ~~Login, layout~~ (done in skeleton)
2. Leads list + lead detail (needs backend step 4)
3. Convert + customers (step 4)
4. My Tasks (step 5)
5. Documents + send report (steps 6, 8)
6. Payments + commission (step 7)
7. Refunds (step 9)

## Business input needed (from POC, by 2 Dec)
Q2 statuses and fields · Q4 reminder details · Q5 report delivery · Q6 commission · Q9 message wording · Q19 rental extensions. Plus: screen wording, and which columns matter most on mobile.

## API needs (not faked in the UI)
- Documents upload/download and reports endpoints: onboarding checklist, lead documents, Send report (screen 10) are not built.
- A users list for non-admins (`GET /api/admin/users` is admin-only): lead assignee picker only offers Assign to me / Unassign.
- Payments list: no `mode` or `branch` filter in `GET /api/payments`; totals are for the current page only.
- Rentals: no "rent paid up to" field; sales: no "next service due" field; commission has no lookup by rental (customer detail cannot show it).
- Leads list: UI has no assignee or follow-up date range filter yet (the API supports them; assignee needs the users list).
- `GET /api/refunds/candidates` returns no ended/ending flag, so "Start refund" relies on the search returning the record.

## Status
- [x] Skeleton: login, layout, typed API client, access check
- [x] Screen plan v1
- [x] Screens 2–4 (leads list, detail, convert). Gaps: documents upload (no endpoint), assignee picker (no users list for non-admins: only Assign to me / Unassign), follow-up date range and assignee filters
- [x] Screens 5–6 (customers list/detail: payments, extend, end rental, mark done). Gaps: onboarding checklist and reports (no documents endpoint), rental 'rent paid up to' and sales 'next service due' columns, commission status on rental
- [x] Screen 1 (My Tasks)
- [ ] Screens 7–9 done (payments, record payment, commission); screen 10 send report blocked (no documents/reports endpoints)
- [x] Screens 11–13 (refunds: New refund form, list with approve/reject/mark paid/bank details on each card). No separate refund detail page; actions live on the list card
- [ ] Two-branch access test

## Changelog
| Date | Change | By |
|---|---|---|
| 28 Nov 2026 | Repo created with skeleton and full screen plan v1 | Sarthak + Claude Code |
| 12 Dec 2026 | Verified in browser at 375px as priya.udupi and admin (tasks, lead, convert, payment + receipt, refund create/approve/paid, commission pay) | Claude Code |
| 12 Dec 2026 | Commission and Refunds (new refund, list, approve/reject/paid, bank details with audit notice) built | Claude Code |
| 12 Dec 2026 | Customers (rentals/sales/sleep studies + detail), Payments list, Record payment, printable receipt built. Payments list has no mode/branch filter (API lacks them) | Claude Code |
| 12 Dec 2026 | My Tasks, Leads list, Lead detail, Convert lead built; nav filtered by `resource:action` permissions; shared helpers in src/lib and src/components/ui | Claude Code |
| 13 Dec 2026 | Operations refinement (D13): brand theme + sidebar, dashboard, simplified leads, type-specific convert with signed forms and bank details, three separate tables, return machine, returned tracker + report CSV, quotation, tenure-based rent payments. Verified in the browser as priya.udupi, admin and ravi.mangalore; 375px checked on dashboard, leads, convert, rentals, return, returns. Not verified: actual printing, refund-pickup-only landing | Claude Code |
| 13 Dec 2026 | Convert rental: accessories (Leakport, Hospipe, other) with a total-to-collect line; convert sleep study: age, weight, height. Detail pages show them; Record payment has an Accessories kind that pre-fills the accessories total. Verified in the browser as priya.udupi | Claude Code |
