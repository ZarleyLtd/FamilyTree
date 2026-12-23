# Shared patterns: review and plan

Status: **decisions confirmed 2026-12-23**. Steps 1 (working indicator) and 2 (server and wording) built and released 2026-12-23. Steps 3 and 4 not started. Steps 5 to 9 cover all of Phase 5 in `docs/PLAN.md`; their decisions were confirmed 2026-12-23. Phase 6 is not part of this plan.

This plan checks FamilyTree against every `jp-*` shared pattern in `cursor-sites-shared`, using the specs in `ui/`, `installable-app/`, `account/`, `supabase/`, `jp-logo/` and `feedback/`. FamilyTree is the reference app for contextual help and the original reference for accounts. Since then the account pattern has grown (sending invites and reset codes, Change password, "nickname"), and that is the main gap. `mockups/` was left out.

## Where the app stands

| Pattern | State | Notes |
|---|---|---|
| Brief message | Done | Synced; on every page |
| Confirm dialog | Done, as allowed | FamilyTree keeps its own sheet-based `ConfirmDialog.show(title, message, label, onYes)` on `openSheet`. `CONFIRM_DIALOG.md` allows that as a "sheet adapter", and `sync-ui.ps1` deliberately doesn't overwrite it. The native `confirm` is only a fallback for when `openSheet` is missing |
| Working indicator | Done | Added in step 1 |
| Contextual help | Done | Reference implementation |
| Installable app | Done | |
| User account | **Partly** | Connect, Register (invite) and Reset work; the server can issue reset codes. Missing: a contributor list on the admin page, a way for the admin to make a reset code, Change password, the code sheet and message, invite preview, `?invite=` / `?reset=` links. (Steps 3 and 4; the server side was built in step 2) |
| Shared Supabase | Done | `CLAUDE.md`, `.cursorrules`, `README.md` and `docs/runbook.md` all say never `db push` |
| JP logo | Done | |
| Feedback reports | Done | |

## Decisions (confirmed 2026-12-23)

1. **Who may make reset codes?** Tree admins only, from a new contributor list on `admin.html`.
2. **Change password for every contributor?** Yes, from the account sheet, signing out their other devices.
3. **Working indicator: which actions?** Photo upload (after the resize), all person, family, event and note saves, the photo viewer actions (added after the review), the admin actions, and Connect, Register, Reset and Change password. Not page loads.
4. **Button names in the messages.** Keep FamilyTree's existing labels ("Register with an invite", "Set new password") and word the messages to match them.

### For step 5 (confirmed 2026-12-23)

5. **Last admin.** The tree always keeps at least one enabled admin. The server refuses to disable or demote the last one.
6. **Your own account.** An admin can rename themselves but can't disable or demote themselves; another admin does that.
7. **Changing the admin code.** Include it in this step. Anyone with an account and the admin code can make themselves an admin, so removing the role doesn't last unless the code can change too.
8. **Invites made by someone who is disabled.** Cancel the unused ones, so they can't be used to get back in.
9. **History.** Record these changes in `change_log`, but keep them out of Recent changes on the home page, which anyone with the family link can read.

## Plan

Nine steps, each of which can be released on its own. No database migration is needed. Each step that changes a precached file bumps `CACHE` in `sw.js` (currently `familytree-shell-v10`) and adds any new file to `SHELL`.

### 1. Working indicator (small) — built

1. Add `FamilyTree` to `$workingTargets` in `cursor-sites-shared/scripts/sync-ui.ps1`, run it and commit in `cursor-sites-shared`. The script syncs every app, so check that no other repo changed unexpectedly.
2. `@import` `working-indicator.css` in `style.css` beside `brief-message.css`, and load `working-indicator.js` on every page.
3. Wrap the actions from decision 3 in `WorkingIndicator.withWorking(...)`:
   - the upload in `media-uploader.js`; keep its "Resizing…" text for the local step
   - the person, family, event and note saves in `person.js`
   - the other places a person is added: `people.js:249`, `home.js:237` and `tree.js:258`
   - Connect, Register and Reset in `shell.js`
   - the edit, tag, unlink and delete actions in `lightbox.js`
   - the admin actions in `admin.js`

The overlay shows above an open sheet without changes: its z-index is 1200 and the sheet's is 80.

### 2. Server and wording (medium) — built

**Server, `familytree-api/index.ts`:**

- Add `listContributors`: tree admins only. It returns each contributor's id, handle, display name, role, disabled state and last-seen time, and never the password hash. `docs/api-contract.md` already lists it, but it was never built.
- `issueInvite` with `purpose: 'reset'`: check that `contributorId` belongs to this tree and isn't disabled. At present it accepts any id, so an admin could send a code that can't work.
- Add `changePassword`: it needs the session, is rate-limited per account and per IP, checks the current password with the Connect hash and the new one with the Register rules, and revokes the contributor's other sessions but not the calling one. A wrong current password gives "Current password is wrong".
- Add `previewInvite`: needs the share code but no session, is rate-limited, and returns the tree's name and the invite's label. Only for unused, unexpired `register` invites.
- `resetPassword` needs only the wording change below: it already gives one error for a wrong handle or a wrong code, and already ends every session.
- Password changes and resets do **not** write a `change_log` row, because that log is the tree's public edit history. Record this exception to rule 5 in `CLAUDE.md`.

**Wording:** say "nickname" instead of "handle" in every label, message and help text. Code and API fields keep `handle`.

- `shell.js`: lines 152, 156, 191, 192, 239, 241 and 283
- `home.js:138`
- `help-catalog.js`: lines 55, 169, 486, 506, 599, 603 and 607
- Server messages in `index.ts`: lines 245, 382, 423, 434, 449, 458 and 476

Update `docs/api-contract.md`, then deploy with `supabase functions deploy familytree-api --no-verify-jwt`.

### 3. Change password and the reset flow (small)

- **Account sheet, `openAccountMenu` in `shell.js`:** add **Change password** (current password, new password twice) beside "Connect as someone else", "Forgot password…" and Sign out. Add the client method to `api.js`.
- **After a successful reset:** connect with the new password and carry on as after Connect, as the spec says. At present the app signs out and opens an empty Connect sheet (`shell.js:300`). If that connect fails, open Connect with the nickname filled in.
- **Help:** add a catalog key for Change password, and correct the Reset entry, which says you need to Connect again afterwards.

### 4. Contributor list, code sheet and links (medium to large)

Release these together: the links are no use until the pages that open them exist. Use Alex as the reference (`assets/js/components/code-dialog.js` and `openCodeFromLink` in `account-session.js`), built with FamilyTree's own sheets (`FamilyTreeUI.openSheet`).

**Contributor list, `admin.js`:** add a Contributors card with each person's display name, nickname, role and last-seen time, and **Make reset code** for those not disabled. Confirm first, saying what will happen. Rename, disable and role changes come in step 5.

**Code sheet:** new component `assets/js/components/code-sheet.js`, replacing the inline code with **Copy** (`admin.js:160-167`). It has:

- the code in a large box
- **Share invite** / **Share code** for the whole message (**Copy message** where there is no share sheet)
- **Copy code**
- the link with **Copy link**
- the expiry and "It is shown only now: if it is lost, make a new one"
- **Done**

Two safeguards:

- **It closes only with Done or ✕.** `openSheet` closes on a backdrop tap, which would lose a code that is shown once. Add an option to turn that off.
- **Hide the feedback report button while it is open.** A report would otherwise store the code in its page text and screenshot; `data-feedback-skip` covers only form fields. Do this in FamilyTree's own CSS, not the synced feedback files.

**Messages:** use the spec's templates, naming the tree, with FamilyTree's button names (decision 4):

- Invite: the link to Register is "Register with an invite". Leave out the "Already have an account?" paragraph.
- Reset: step 2 is "Choose a new password, then tap Set new password."

**Links:**

- Invite: `index.html?t=<share code>&invite=<code>`
- Reset: `index.html?t=<share code>&reset=<code>&handle=<nickname>`

Keep `t`, which `tree-access.js` needs. When `home.js` starts:

1. Read `invite`, `reset` and `handle`, then remove them with `history.replaceState` before anything else loads.
2. For an invite, preview it and open Register with the code filled in. A used or expired code says to ask for a new invite.
3. For a reset, open Reset with the nickname and code filled in.
4. Focus the next empty field.
5. If someone is already connected on the device, say so on the sheet. Never register or reset silently.

**Service worker, `sw.js`:** don't cache a page whose address has `invite` or `reset`. It currently caches every page under its full address, which would keep the code on the device after `replaceState`.

**Help:** add catalog keys for the contributor list, Make reset code and the code sheet.

### 5. Contributor management (medium to large)

Needs the Contributors card from step 4. This takes the contributor and invite parts, and changing the admin code, out of Phase 5 in `docs/PLAN.md`. Today nothing in the app can stop someone editing: the server refuses a contributor whose `disabled_at` is set, but nothing sets it.

**Server, `familytree-api/index.ts`** (tree admins only, except `unlockAdmin`; everything checked against this tree):

- `updateContributor` `{ id, displayName?, role?, disabled? }`: rename, make or remove an admin, disable or re-enable. Nicknames don't change, because people sign in with them.
  - Enforce decisions 5 and 6 in a transaction that locks the tree's row, so two admins can't demote each other at the same moment.
  - Disabling also ends the person's sessions and cancels their unused reset codes and the invites they made (decision 8). Re-enabling restores none of these: they Connect again.
  - Earlier edits keep the name they were made under.
- `revokeSessions` `{ contributorId }`: sign someone out on every device. If it is your own account, keep this device connected.
- `revokeInvite` `{ inviteId }`: cancel an unused invite or reset code, by setting its expiry to now.
- `rotateAdminCode`: make a new admin code, store only its hash and return the code once. Existing admins stay admins. Changing the share code is in step 7.
- `unlockAdmin`: add a rate limit per account and per IP. It has none now.
- `listContributors`: add the number of active sessions. A list of individual sessions isn't planned: the table doesn't record which device each one is.
- Write `change_log` rows for contributor changes, invite cancellations and a new admin code, never including a code or a hash. Leave these rows out of `recentChanges` (decision 9).

No migration is needed: the existing columns and the `update` action cover all of this.

**Admin page, `admin.js`:**

- Tapping a contributor opens a sheet with their display name to edit, role, last-seen time and number of signed-in devices, and the actions: **Make reset code**, **Make admin** / **Remove admin**, **Sign out everywhere**, **Disable** / **Enable**. Show disabled people last, greyed out and labelled.
- Hide the actions the server would refuse, and say why ("You are the only admin").
- Confirm everything except a rename, saying what will happen. The confirmation for Disable also says that they can still **view** the tree with the family link; only a new share code stops that.
- **Pending invites:** show who made each one and who a reset code is for, with **Cancel**.
- **Tree card:** **New admin code**, shown in the code sheet from step 4 without a link.
- Use the working indicator on every action. Replace the text on the Tree card that says contributor management arrives in Phase 5.

**Being disabled:** someone disabled while using the app becomes a guest at their next page load, and Connect tells them the account is disabled. Check that a save in progress shows a clear error and doesn't lose what they typed.

**Help and docs:** add catalog keys for the new controls and correct the entries that say these tools come later (`help-catalog.js` lines 37, 75 and 498). Update `docs/api-contract.md`, and tick or reword the Phase 5 item in `docs/PLAN.md`.

### 6. History, undo and restoring deleted items (large)

The app already tells people that an admin can restore what they delete, but nothing can yet.

- New page `history.html`, linked from Admin, for tree admins: **Changes** (every change, with what it was before and after) and **Deleted** (people, events, photos, notes and family groups).
- **Undo** a change: a new item is deleted, an edit goes back to its earlier values, a deleted item comes back, and a changed family link is put back. If the same thing has been changed again since, it says so instead of overwriting the later change.
- From now on each change to family links records exactly which links changed, so it can be undone. Link changes made before this can't be undone; edits and deletions made before it can.
- **Restore** a deleted item, and **Delete forever** (one item or all of them), which also removes the photo file and the item's details from the history.
- Family link changes run in one transaction, so a failure part-way leaves nothing half done.

### 7. Tree settings and the share code (small)

- Tree card on `admin.html`: change the tree's name, the starting person, and the age after which someone with no death recorded is assumed to have died.
- **New share code**: everyone needs the new link to view or edit. The confirmation says so.

### 8. Research: to-dos, missing information, duplicates and merging (large)

- New page `research.html` for everyone with the link, linked from Home:
  - **To do:** open to-do notes across the tree; tick them off here or on the profile. Notes can also be edited and deleted.
  - **Check:** people with no parents, dates or links, and dates that can't be right.
  - **Duplicates:** people with the same surname, a similar given name and birth years within two years. **Not a duplicate** hides a pair.
- Adding a person warns about a possible match first, with **Add anyway**.
- **Merge** (tree admins): pick which details to keep. Events, notes, photos and family links move across. Refused for a parent and child, or for partners. Can be undone from History.

### 9. Live refresh (small)

- When someone else changes the tree, open pages show "The tree has changed" with **Refresh**, rather than reloading under the reader.
- Checked once a minute through the Edge Function while the page is visible. This replaces the Realtime table suggested in `docs/PLAN.md`, which would need public read access to the database that this app doesn't allow.

## Checked and fine

- The synced brief message, feedback and JP logo scripts and styles match `cursor-sites-shared`.
- Every production page has the install tags, the JP logo and the report button; `sw.js` precaches all the shared files.
- `docs/UI_BRIEF_MESSAGE.md` and `docs/UI_CONTEXTUAL_HELP.md` exist.

## Test

Run `node --test tests/`, then check at 360px and 1280px.

**Step 1**
- Upload a photo on a slow connection: the working indicator appears after half a second, above the sheet. On a fast one it doesn't flash.
- Make a save fail: the indicator goes away and the error shows.

**Step 2**
- `listContributors` is refused for a guest and for a contributor who isn't an admin, and returns no password hash.
- A reset code can't be made for a disabled contributor or one from another tree.
- No screen, error or help text says "handle".

**Step 3**
- Change your password: this device stays connected and your other device is signed out. A wrong current password is refused.
- Reset a password: you end up connected.

**Step 4**
- As the tree's admin, make an invite and share it; open the link on another phone, preview it and register.
- Open the same invite link again: it says to ask for a new invite.
- Make a reset code for a contributor and open its link, both as a guest and with someone else connected.
- Tap outside the code sheet: it stays open. The report button is hidden.
- After opening either link, the code is in neither the address bar nor the browser's cache storage.

**Step 5**
- Every new action is refused for a guest, for a contributor who isn't an admin, and for a contributor or invite from another tree.
- Disable a contributor: their devices lose editing, their unused invites and reset codes stop working, and their earlier edits still show their name. Re-enable them: they can Connect again, but their old sessions stay ended.
- The last admin can't be disabled or demoted, including when two admins demote each other at once.
- After a new admin code is made, the old one no longer unlocks admin.
- Cancelled invites can't be used, and disappear from the list.
- None of these changes appear in Recent changes on the home page.

**Steps 6 to 9**
- Undo each kind of change, including after a second change to the same thing. Restore and permanently delete each kind of item.
- Only tree admins can see history, undo, restore, delete forever, merge and change settings.
- After a new share code, the old link shows the landing page.
- Merge two people who share a partner, a photo and a parent; then undo it and check that both are as before.
- With two browsers open, a change in one shows the refresh message in the other, but not in the one that made it.
