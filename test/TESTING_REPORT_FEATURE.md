# Testing the Report Feature

## Prerequisites

Run `startup.sh` once before testing. It runs all seed scripts including `scripts/seedReportData.ts`, which creates the test threads, posts, and a pre-populated admin report queue used throughout this guide.

Three accounts are available after seeding:

| Username | Role  | Purpose                                  |
|----------|-------|------------------------------------------|
| `user`   | USER  | Primary tester — submits reports         |
| `user2`  | USER  | Content owner — authored the bad content |
| `admin`  | ADMIN | Views and actions the report queue       |

Passwords are whatever `createUsers.ts` set them to.

---

## Test 1 — Report a thread from the discussions list

**Location:** `/discussions`
**Tests:** `app/(app)/discussions/page.tsx` Report button

1. Log in as **user**.
2. Go to `/discussions` and look for the thread titled:
   **"[REPORT TEST] Spam Predictions — Click Report on This Thread"**
3. On the right side of that row (next to the post count), click the red **Report** button.
4. A modal appears titled **"Report Thread"**.
5. Select reason **SPAM**.
6. Enter an explanation such as `"Advertising external ticket links"`.
7. Click **Submit Report** — the button briefly shows "Submitting…".
8. The form is replaced with a green **"Report submitted successfully."** message.
9. Click **Close**.

**Expected API call:** `POST /api/threads/{id}/reports` → 201 Created.

---

## Test 2 — Report a thread from the thread detail view

**Location:** `/discussions/{threadId}`
**Tests:** `app/(app)/discussions/[threadId]/page.tsx` Report button

1. Still logged in as **user**.
2. Click into the thread: **"[REPORT TEST] Spam Predictions — Click Report on This Thread"**.
3. In the top-right corner of the thread header, click **Report**.
4. The modal appears titled **"Report Thread"**.
5. Select reason **OTHER**, leave the explanation blank.
6. Click **Submit Report** — confirm the success message appears.
7. Click **Close**.

**Note:** an empty explanation is valid — the field is optional. The API omits it from the request body rather than sending an empty string.

---

## Test 3 — Report a post from the post detail page

**Location:** `/discussions/{threadId}/{postId}`
**Tests:** `app/(app)/discussions/[threadId]/[postId]/page.tsx` Report button

1. Log in as **user**.
2. Go to `/discussions` and open the thread:
   **"[REPORT TEST] PL Discussion — Contains a Toxic Post Inside"**
3. In the post list, find the post that contains the text:
   `[REPORT THIS POST - TOXICITY]`
   Click its text to navigate to the post detail page.
4. On the post detail page, click the **Report** button in the top-right of the post header.
5. The modal appears titled **"Report Post"** (not "Thread" — confirms `postId` is being passed).
6. Select reason **TOXICITY**, add an explanation, click **Submit Report**.
7. Confirm the success message.

**Expected API call:** `POST /api/threads/{threadId}/posts/{postId}/reports` → 201.

---

## Test 4 — Report an inline post from the thread view

**Location:** `/discussions/{threadId}` post list
**Tests:** `renderPostsAndReplies` in `contexts/DiscussionContext.tsx` — the Report button rendered for each post inside `PostsWrapper`

1. Log in as **user**.
2. Open the thread **"[REPORT TEST] PL Discussion — Contains a Toxic Post Inside"**.
3. Scroll down to the post list below the thread header.
4. Find the post labelled `[REPORT THIS POST - TOXICITY]` in the inline list.
5. Click the red **Report** button that appears next to the Reply button on that post row.
6. The modal appears titled **"Report Post"**.
7. Select **TOXICITY**, submit, confirm success.

**Expected API call:** same post reports endpoint as Test 3. This test specifically verifies that `setReportingPost` is correctly threaded through the `renderPostsAndReplies` function parameters and that `PostsWrapper` renders the modal from its own state.

---

## Test 5 — Report a nested reply

**Location:** `/discussions/{threadId}` — deeply nested reply
**Tests:** that `post.threadId` is forwarded correctly through recursive calls to `renderPostsAndReplies`

1. Log in as **user**.
2. Open the thread **"[REPORT TEST] Nested Reply Thread — Report a Reply Inside"**.
3. Find the top-level post: *"Which team has the best chance in the Champions League this season?"*
4. Expand its reply: *"Real Madrid. They always find a way…"*
5. That reply has a nested reply labelled `[REPORT THIS NESTED REPLY - TOXICITY]`.
6. Click **Report** on the nested reply.
7. The modal appears titled **"Report Post"**.
8. Submit with reason **TOXICITY**.

**Expected:** 201 to the post reports endpoint with the correct `threadId`. A wrong `threadId` (e.g. `undefined`) would cause a 400 or 404 — this test specifically catches that regression.

---

## Test 6 — Auth guard: Report button hidden when logged out

**Tests:** all `{user && <button>Report</button>}` guards across all three page files and `DiscussionContext.tsx`

1. Log out (or open an incognito window).
2. Browse to `/discussions` — confirm **no** Report button appears on any thread row.
3. Open any thread — confirm **no** Report button appears in the thread header.
4. Open any post detail page — confirm **no** Report button appears.
5. Inside a thread, confirm **no** Report button appears on any post in the inline list.

---

## Test 7 — Explanation is optional

1. Log in as **user**, open any test thread.
2. Click **Report**, choose any reason, leave the explanation textarea **empty**.
3. Click **Submit Report** — confirm 201 success.
4. Repeat, this time filling in the explanation — confirm 201 success.

Both paths must work. Internally, an empty explanation is sent as `undefined` (omitted from JSON) rather than `""`.

---

## Test 8 — Error state: report an already-hidden post

The seed creates some content flagged as hidden (`isHidden: true`). The API rejects reports against hidden content with 404.

1. Log in as **user**.
2. In the browser console, find the `id` of a hidden thread (visible in the DB or via the admin panel).
3. Run:
   ```js
   fetch('/api/threads/{hiddenThreadId}/reports', {
     method: 'POST',
     headers: {'Content-Type':'application/json'},
     body: JSON.stringify({ reason: 'SPAM' })
   }).then(r => r.json()).then(console.log)
   ```
4. Expected response: `{ "error": "Thread not found" }` with status 404.
5. The modal would display this error inline (red text above the buttons) without closing.

---

## Test 9 — Admin queue is pre-populated

The seed creates three PENDING reports before you submit any yourself, so the admin queue is non-empty from the start.

1. Log in as **admin**.
2. Navigate to the admin reports panel (e.g. `/admin/reports` or whatever route is wired to `GET /api/admin/reports`).
3. Confirm at least three reports are visible:
   - A **SPAM** post report against the first post in the spam thread.
   - A **SPAM** thread report against the spam thread itself.
   - A **TOXICITY** post report against the toxic post in the PL discussion thread.
