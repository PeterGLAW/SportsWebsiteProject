# Testing Guide — Admin Report Moderation (Dismiss & Approve)

## Prerequisites

- App running: `npm run dev`
- Seed data created by `scripts/seedModerationQueueData.ts` (run via `startup.sh`)
- Accounts:
  | Username | Password   | Role  |
  |----------|------------|-------|
  | `admin`  | `admin123` | ADMIN |
  | `user`   | `user123`  | USER  |
  | `user2`  | `user123`  | USER  |

---

## Seeded Test Scenarios

All five scenarios live in the queue at `/admin/reports` after running the seed script.
Post/thread IDs are assigned dynamically — use the content text below to identify each item.

| Scenario | Target type | Identify by                                                  | Reports | Verdict pre-seeded  |
|----------|-------------|--------------------------------------------------------------|---------|---------------------|
| **A**    | POST        | "...disgraceful officiating...ref should be fired... [MODERATION TEST A]" | 2 | None |
| **B**    | THREAD      | "[MODERATION TEST B] Spam Thread — 2 Reports..."             | 2       | None                |
| **C**    | POST        | "Arsenal are looking strong... [MODERATION TEST C]"          | 1       | T1 — APPROPRIATE    |
| **D**    | POST        | "City always bottles it... [MODERATION TEST D]"              | 1       | None                |
| **E**    | POST        | "Tottenham supporters are deluded idiots... [MODERATION TEST E]" | 1  | T5 — INAPPROPRIATE  |

---

## Step-by-Step Tests

### Test 1 — Access control: non-admins are redirected

1. Log in as `user`.
2. Navigate to `/admin/reports`.
3. **Expected**: Immediately redirected to `/dashboard`. The queue is never rendered.
4. Log out.

---

### Test 2 — Queue loads and sorts by toxicity rank

1. Log in as `admin` and navigate to `/admin/reports`.
2. **Expected**:
   - Header shows **"Admin — Report Queue (X pending)"** — X is at least 5.
   - **Scenario E** ("Tottenham supporters...") appears **first** — its T5 verdict gives it the highest toxicity rank.
   - The `Toxicity: T5` label is visible in Scenario E's row without expanding it.
   - **Scenario C** ("Arsenal are looking strong...") appears lower — its T1 rank is the lowest non-zero rank.
   - Scenarios A, B, D (no verdict) appear below all verdicted items.

---

### Test 3 — Filter by content type

1. On `/admin/reports` (logged in as `admin`).
2. Select **"THREAD"** from the type dropdown.
3. **Expected**: Only **Scenario B** and any other THREAD-type reports are shown.
4. Select **"POST"**. **Expected**: Only post-type reports are shown. Scenario B disappears.
5. Click **Clear Filter**. **Expected**: All reports reappear.

---

### Test 4 — Expand a report and inspect its detail panel

1. Find **Scenario A** ("...disgraceful officiating...") in the queue and click **View**.
2. **Expected** in the expanded panel:
   - Full post text is shown in the content box.
   - **Reports** section lists two reporters:
     - `@admin: This comment is hostile and attacking a match official.`
     - `@user: Aggressive language not appropriate for a fan forum.`
   - **AI Verdict** section shows **"Get AI Verdict"** (no verdict pre-seeded for A).
   - Both **Dismiss Report** and **Approve Reports** buttons are enabled.
3. Click **Hide**. **Expected**: Panel collapses.

---

### Test 5 — Pre-seeded verdict renders without a live AI call

1. Expand **Scenario C** ("Arsenal are looking strong...").
2. **Expected**: The AI Verdict section immediately shows the DB-stored verdict:
   > Toxicity: **T1**
   > `APPROPRIATE: The AI did not detect strong signs of inappropriate language. Score: 0.041`
   — with no button click required.
3. The button still reads **"Get AI Verdict"** (the live `verdictMap` state is empty until a live call is made).

> Clicking "Get AI Verdict" fires a real Hugging Face call and overwrites the display.

---

### Test 6 — Dismiss a single-report item (Scenario D)

1. Expand **Scenario D** ("City always bottles it...").
2. Confirm the report shows: `@user: This post appears off-topic for the current thread.`
3. Click **Dismiss Report**.
4. **Expected**:
   - Both buttons briefly show `...` while the request is in flight.
   - The row **disappears from the queue** and the pending count decrements by 1.
5. **Verify content is untouched**: find the "[MODERATION TEST] Match Discussion" thread in the discussions list, open it, and confirm the "City always bottles it..." post is still visible.
6. **Verify in DB**:
   ```sql
   SELECT name, status FROM Report WHERE name = '[MOD TEST] D1 — Off-topic post (user reporter)';
   -- Expected: status = 'DISMISSED'

   SELECT isHidden FROM Post WHERE text LIKE '%MODERATION TEST D%';
   -- Expected: isHidden = 0
   ```

---

### Test 7 — Dismiss a multi-report item (Scenario A) — tests Promise.all

1. Expand **Scenario A** ("...disgraceful officiating...").
2. Click **Dismiss Report**.
3. **Expected**: Row disappears — both report IDs (A1 and A2) were PATCHed to `DISMISSED` via `Promise.all` in the frontend handler.
4. **Verify in DB**:
   ```sql
   SELECT name, status FROM Report WHERE name LIKE '[MOD TEST] A%';
   -- Expected: both rows show status = 'DISMISSED'

   SELECT isHidden FROM Post WHERE text LIKE '%MODERATION TEST A%';
   -- Expected: isHidden = 0 (content untouched)
   ```

---

### Test 8 — Approve a single-report item (Scenario E — high toxicity, sorts to top)

1. **Scenario E** ("Tottenham supporters are deluded idiots...") should be the **first item** in the queue.
2. Expand it and confirm the pre-seeded verdict:
   > Toxicity: **T5**
   > `INAPPROPRIATE: The AI detected strongly toxic or abusive language. Score: 0.923`
3. Click **Approve Reports**.
4. **Expected**: Row disappears from the queue.
5. **Verify content is hidden**:
   - Open an incognito tab (no login).
   - Open the "[MODERATION TEST] Match Discussion" thread and look for the post — it should not appear.
   - Navigating to the post's direct URL should show "No Post was found."
6. **Verify in DB**:
   ```sql
   SELECT name, status FROM Report WHERE name = '[MOD TEST] E1 — Highly toxic post (user reporter)';
   -- Expected: status = 'APPROVED'

   SELECT isHidden FROM Post WHERE text LIKE '%MODERATION TEST E%';
   -- Expected: isHidden = 1
   ```

---

### Test 9 — Approve a multi-report thread item (Scenario B) — tests thread hiding

1. Select **"THREAD"** from the filter dropdown to locate Scenario B more easily.
2. Expand **Scenario B** ("[MODERATION TEST B] Spam Thread...").
3. Confirm two reporters:
   - `@user: Thread appears to contain repeated spam links.`
   - `@admin: Repeated off-topic posts, needs moderator review.`
4. Click **Approve Reports**.
5. **Expected**: Row disappears.
6. **Verify the thread is hidden**:
   - Log out (or use incognito) and try to navigate to the "[MODERATION TEST B] Spam Thread" — it should not appear in the discussions list or be accessible directly.
7. **Verify in DB**:
   ```sql
   SELECT name, status FROM Report WHERE name LIKE '[MOD TEST] B%';
   -- Expected: both rows show status = 'APPROVED'

   SELECT isHidden FROM Thread WHERE title LIKE '%MODERATION TEST B%';
   -- Expected: isHidden = 1
   ```

---

### Test 10 — Approved content is inaccessible to its owner

1. Log in as `admin`. Expand **Scenario C** ("Arsenal are looking strong...") and click **Approve Reports**.
2. Log out of `admin`. Log in as `user2` (who authored that post).
3. Open the "[MODERATION TEST] Match Discussion" thread.
4. **Expected**: The "Arsenal are looking strong..." post is not shown.
5. **Expected**: Navigating to the post's direct URL returns "No Post was found."
6. **Expected**: Attempting to edit the post via the API returns 403:
   ```bash
   curl -X PATCH http://localhost:3000/api/threads/<threadId>/posts/<postId> \
     -H "Content-Type: application/json" \
     -b "<user2 session cookie>" \
     -d '{"text": "edited"}'
   # Expected: 403 { "error": "This post has been hidden by an admin and cannot be edited" }
   ```

---

### Test 11 — Error state: acting on a non-PENDING report returns 409

The queue only shows PENDING reports, so the easiest way to trigger this is via `curl`:

```bash
# First approve report D (now DISMISSED after Test 6), or pick any non-PENDING id
curl -X PATCH http://localhost:3000/api/admin/reports/<reportId> \
  -H "Content-Type: application/json" \
  -b "<admin session cookie>" \
  -d '{"action": "approve"}'
# Expected: 409
# { "error": "Cannot approve a report that is not PENDING (current status: DISMISSED)" }
```

To see the **error message render next to the buttons** in the UI: temporarily modify
`handleAction` in `page.tsx` to throw before the `fetch` completes, then click a button.
The red error text should appear inline beside the Dismiss/Approve buttons.

---

### Test 12 — Empty queue state

1. Dismiss or approve all remaining PENDING reports.
2. **Expected**: The queue body shows **"No pending reports."** and the header reads `(0 pending)`.

---

## What Each Button Does (Summary)

| Button              | Backend `PATCH` action | Effect on content        | Report status after |
|---------------------|------------------------|--------------------------|---------------------|
| **Dismiss Report**  | `{ action: "dismiss" }` on every report in the group | None — content stays public | `DISMISSED` |
| **Approve Reports** | `{ action: "approve" }` on every report in the group | `isHidden = true` on the post or thread | `APPROVED` |

Both buttons call the backend once **per report ID** in the group (via `Promise.all`),
so a target with 3 reports fires 3 PATCH requests — all must succeed for the item to
leave the queue.
