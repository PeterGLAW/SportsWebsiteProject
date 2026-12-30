# Profile Page — Testing Guide

## Setup

1. Run `startup.sh`. This should produce the following state in the database:
   | User   | Avatar | Favourite Team | Followers        | Following |
   |--------|--------|----------------|------------------|-----------|
   | admin  | yes    | Arsenal        | 2 (user, user2)  | 1 (user)  |
   | user   | no     | Liverpool      | 1 (admin)        | 1 (admin) |
   | user2  | no     | Chelsea        | 0                | 1 (admin) |
2. Run `run.sh`
---

## Logging In (Browser Console)
Use these commands to login to an account during the testing process:
   - Navigate to `http://localhost:3000`, open DevTools → Console, and paste the relevant command.
   - The server sets an **HttpOnly cookie**
      - The browser stores it automatically and the page reloads signed in.
      - There is no `localStorage` involved; JavaScript cannot read the token at all.

**Login as `user`:**
```js
fetch('/api/users/login',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"usernameOrEmail":"user","password":"user123"}'}).then(()=>location.reload())
```

**Login as `user2`:**
```js
fetch('/api/users/login',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"usernameOrEmail":"user2","password":"user123"}'}).then(()=>location.reload())
```

**Login as `admin`:**
```js
fetch('/api/users/login',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"usernameOrEmail":"admin","password":"admin123"}'}).then(()=>location.reload())
```

**Sign out:** (Preferably test this by clicking the **Sign Out** button)
```js
fetch('/api/auth/logout',{method:'POST'}).then(()=>location.reload())
```

---

## Testing Each Feature

### 1. Visitor view (no token)

Open a **private/incognito window** so no token is present in localStorage.

Navigate to: `http://localhost:3000/profile/admin`

**Expected:**
- Avatar image is shown (admin has one set)
- Username `admin`, member-since date, Arsenal as Favourite Team with crest
- **2 Followers**, **1 Following**
- **No Follow/Unfollow button** is visible
- Recent threads and posts are listed

---

### 2. Profile owner view (own profile)

Login as `user` using the console command above.

Navigate to: `http://localhost:3000/profile/user`

**Expected:**
- NavBar shows `user` as a clickable link and a **Sign out** button
- Profile shows the **"U" letter placeholder** (user has no avatar)
- Liverpool shown as Favourite Team
- **1 Follower**, **1 Following**
- **No Follow/Unfollow button** (cannot follow yourself)

---

### 3. Following a user you don't currently follow

Still logged in as `user`. Navigate to: `http://localhost:3000/profile/user2`

**Expected:**
- user2 shows **0 Followers**, Chelsea as Favourite Team
- An orange **Follow** button is visible
- Clicking **Follow** → button changes to grey **Unfollow**, follower count increments to **1**
- Refreshing the page → button still shows **Unfollow** (persisted to DB)

---

### 4. Unfollowing a user you already follow

Still logged in as `user`. Navigate to: `http://localhost:3000/profile/admin`

**Expected:**
- admin shows **2 Followers** (user already follows admin from the seed)
- Button shows **Unfollow**
- Clicking **Unfollow** → button changes to orange **Follow**, follower count drops to **1**

---

### 5. Logged-in user viewing another user's profile (Follow button available)

Login as `user2` using the console command above.

Navigate to: `http://localhost:3000/profile/user`

**Expected:**
- user2 does not follow user, so an orange **Follow** button is visible
- Follow and Unfollow work the same as steps 3 and 4

---

### 6. Profile not found

Navigate to: `http://localhost:3000/profile/doesnotexist`

**Expected:**
- Error message **"User not found"** displayed in red

---

### 7. User search in the NavBar

From any page, type a username (e.g. `admin`) into the **Search user…** input in the top-right and press **Go**.

**Expected:**
- Navigates directly to `/profile/admin`

---

### 8. "My Profile" NavBar link

While logged in as any user, the username displayed in the top-right NavBar is a clickable link.

**Expected:**
- Clicking it navigates to `/profile/{username}` for the currently logged-in user
