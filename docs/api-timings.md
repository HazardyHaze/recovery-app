# Collection portal — API timings

Measured 27 Oct 2026, 10:06 against `https://api.recal.my/recal1_2`, 3 call(s) per endpoint.
Each time runs from the request being sent until the whole response has arrived — what a page waits for — measured from the machine that ran `scripts/time-apis.mjs`, so network distance to the API is included.

🟢 under 300 ms · 🟡 300 ms–1 s · 🟠 1–3 s · 🔴 3 s or more

## Every read endpoint, slowest first

| | Endpoint | Median | Min | Max | Size | Rows | Used by | Note |
|---|---|---:|---:|---:|---:|---:|---|---|
| 🟢 | `/service-collection/collection/query/supabase/calls/list` | **104 ms** | 87 | 115 | 254 KB | 500 | Call Analytics |  |
| 🟢 | `/service-collection/collection/query/dashboard/top-collectors` | **100 ms** | 85 | 155 | 638 B | 6 | Dashboard |  |
| 🟢 | `/service-collection/collection/query/dashboard/collections-trend` | **96 ms** | 61 | 182 | 2.3 KB | — | Dashboard | HTTP 500 |
| 🟢 | `/service-collection/insolvency/query/list-of-cases` | **84 ms** | 80 | 90 | 215 KB | 506 | Insolvency |  |
| 🟢 | `/service-collection/collection/query/assign-case/list` | **65 ms** | 55 | 86 | 87 B | 0 | Assign Case (entity JP) |  |
| 🟢 | `/service-collection/collection/query/dashboard/total-outstanding` | **65 ms** | 62 | 68 | 93 B | 0 | Home |  |
| 🟢 | `/service-collection/collection/query/dashboard/summary` | **65 ms** | 62 | 66 | 713 B | 1 | Dashboard (cached on the server for a few minutes) |  |
| 🟢 | `/service-collection/collection/query/dashboard/call-outcomes` | **63 ms** | 59 | 64 | 89 B | 0 | Dashboard |  |
| 🟢 | `/service-collection/collection/query/dashboard/summary-cases` | **62 ms** | 52 | 69 | 86 B | 0 | Dashboard |  |
| 🟢 | `/service-collection/collection/query/na-case-list` | **60 ms** | 59 | 62 | 81 B | 0 | NA Cases |  |
| 🟢 | `/service-collection/collection/query/dashboard/list-of-cases` | **59 ms** | 52 | 194 | 85 B | 0 | Home, Home (Temp), New Case, account page, sidebar badge |  |
| 🟢 | `/service-collection/collection/query/dashboard/total-cases` | **58 ms** | 57 | 64 | 144 B | 1 | Home |  |
| 🟢 | `/service-collection/collection/query/assign-case/previous-months` | **58 ms** | 56 | 59 | 94 B | 0 | Previous Cases (entity JP) |  |
| 🟢 | `/service-collection/collection/query/dashboard/total-promise` | **58 ms** | 56 | 64 | 86 B | 0 | Home |  |
| 🟢 | `/service-collection/insolvency/query/loanlist/250-000079` | **56 ms** | 51 | 65 | 923 B | 1 | Insolvency case page |  |
| 🟢 | `/service-collection/collection/query/dashboard/reason-breakdown` | **52 ms** | 41 | 70 | 96 B | 0 | Dashboard |  |
| 🟢 | `/service-collection/collection/query/assign-case/options` | **51 ms** | 48 | 69 | 386 B | 1 | Home, Assign Case, Previous Cases, account page |  |

Per-case calls used a case from the list: entity `JP`, D_NO `—`, row —, BL code `—`, insolvency USER_ID `250-000079`. Times for other cases vary with how much history they carry.

## Not timed

These write data, so the script never calls them — timing them would create payments, updates or classifications.

| Endpoint | What it does | Used by |
|---|---|---|
| `/service-collection/collection/modify/dashboard/add-update` | Adds a call, promise, payment or remark to a case's activity | Add Update drawer |
| `/service-collection/collection/modify/manual-payment/add-payment` | Records a payment for Finance | Add Update drawer (Payment) |
| `/service-collection/collection/modify/assign-case/update` | Assigns / classifies a case; saves phone numbers and their remarks | Assign Case, Previous Cases, case detail chips, call picker |
| `/service-collection/insolvency/modify/update-insolvency` | Saves an insolvency stage | Insolvency case page |

The portal's own server routes aren't timed either — they need a signed-in browser session rather than a token, and their time is mostly S3 or the dialer:

| Route | What it does |
|---|---|
| `/api/receipts` | Uploads a payment receipt PDF to S3 (`recals3buckets`, `htdocs/manual_payment/…`) |
| `/api/insolvency-documents` | Lists, uploads, opens and deletes insolvency Stage 1 PDFs in S3 (`htdocs/insolvency/…`) |
| `/api/recordings` | Signs a link to a call recording in S3 |
| `/api/dialer/collection-call…` | Places and hangs up dialer calls |
| `/api/auth/…` | Sign-in, session and sign-out (next-auth) |

## Re-running

```
ACCESS_TOKEN=<token> node scripts/time-apis.mjs
```

Signed in to the portal, open `/api/auth/session` and copy `accessToken` — it expires within minutes, so run straight after. `API_URL` points it at another backend (e.g. a local one), `RUNS` sets calls per endpoint. On Windows PowerShell: `$env:ACCESS_TOKEN="<token>"; node scripts/time-apis.mjs`.
