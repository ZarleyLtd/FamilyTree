# Shared patterns: review and plan

Status: **decisions confirmed 2026-12-23**. Steps 1 (working indicator) and 2 (server and wording) built 2026-12-23; step 2 is not deployed yet. Steps 3 and 4 not started.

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

## Plan

Four steps, each of which can be released on its own. No database migration is needed. Each step that changes a precached file bumps `CACHE` in `sw.js` (currently `familytree-shell-v10`) and adds any new file to `SHELL`.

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

### 2. Server and wording (medium) — built, not deployed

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

**Contributor list, `admin.js`:** add a Contributors card with each person's display name, nickname, role and last-seen time, and **Make reset code** for those not disabled. Confirm first, saying what will happen. Rename, disable and role changes stay in Phase 5; update the card text that says contributor management arrives then.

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
