# Shared patterns: review and plan

Status: **plan only** (review 2026-12-23). Nothing built.

This plan checks FamilyTree against every `jp-*` shared pattern in `cursor-sites-shared`, using the specs in `ui/`, `installable-app/`, `account/`, `supabase/`, `jp-logo/` and `feedback/`. FamilyTree is the reference app for contextual help and the original reference for accounts. Since then the account pattern has grown (sending invites and reset codes, Change password, "nickname"), and that is the main gap. `mockups/` was left out.

## Where the app stands

| Pattern | State | Notes |
|---|---|---|
| Brief message | Done | Synced; on every page |
| Confirm dialog | Done, as allowed | FamilyTree keeps its own sheet-based `ConfirmDialog.show(title, message, label, onYes)` on `openSheet`. `CONFIRM_DIALOG.md` allows that as a "sheet adapter", and `sync-ui.ps1` deliberately doesn't overwrite it. No `window.confirm` |
| Working indicator | **Missing** | Uploads and saves only disable the button or change its text (item 2) |
| Contextual help | Done | Reference implementation |
| Installable app | Done | |
| User account | **Partly** | Connect, Register (invite) and Reset work; the server can issue reset codes. Missing: a way for the admin to make a reset code, Change password, the code dialog and message, invite preview, `?invite=` / `?reset=` links. The UI says "handle" (item 1) |
| Shared Supabase | Done | `CLAUDE.md`, `.cursorrules`, `README.md` and `docs/runbook.md` all say never `db push` |
| JP logo | Done | |
| Feedback reports | Done | |

## Decisions for you

1. **Who may make reset codes?** The server's `issueInvite` with `purpose: 'reset'` needs a `contributorId` and makes a 24-hour code. The proposal is to let the tree's admin make one from the contributor list on `admin.html`.
2. **Change password for every contributor?** The proposal is yes, from the account sheet, signing out the other devices.
3. **Working indicator: which actions?** The proposal is photo upload (after the resize), person and family saves, and the admin actions. Not page loads.

## Plan

### 1. Accounts up to the spec (medium)

Use Alex as the reference for the code dialog, links and Change password (`assets/js/components/code-dialog.js`, `openCodeFromLink`, `openChangePassword` in `account-session.js`, `changePassword` in `alex-api/accounts.ts`). Build each piece with FamilyTree's own sheets (`FamilyTreeUI.openSheet`), not Alex's dialogs.

- **Server, `familytree-api/index.ts`:**
  - Add `changePassword`: it needs the session, is rate-limited per account and per IP, checks the current password with the Connect hash and the new one with the Register rules, and revokes the contributor's other sessions but not the calling one.
  - Add `previewInvite`: no session needed, rate-limited, says which tree the invite is for and the label.
  - Check that `resetPassword` gives one error ("Nickname or reset code is wrong") for both a wrong nickname and a wrong code, and ends the other sessions.
  - Document the changes in `docs/api-contract.md` and deploy.
- **Admin, `assets/js/pages/admin.js`:** add **Make reset code** for each contributor (decision 1). Show a new invite or reset code in a code sheet instead of the inline code with **Copy** (`admin.js:160-167`). The sheet has the code large; **Share invite** / **Share code** for the whole message (**Copy message** where there is no share sheet); **Copy code**; the link with **Copy link**; the expiry and "shown only now: if it is lost, make a new one"; **Done**. Use the spec's invite and reset message templates, naming the tree.
- **Links:** an invite links to `index.html?t=<share code>&invite=<code>`; a reset to `index.html?t=<share code>&reset=<code>&handle=<nickname>`. Keep `t`, which `tree-access.js` needs. On load, remove `invite`, `reset` and `handle` with `history.replaceState`, preview the invite, open the Register or Reset sheet filled in, and focus the next empty field. If someone else is connected on the device, say so on the sheet.
- **Account sheet, `shell.js` around line 150:** add **Change password** (current password, new password twice) next to "Connect as someone else", "Forgot password…" and Sign out.
- **Wording:** the spec says "nickname" in every label, message and help text. Change "handle" to "nickname" in:
  - `shell.js:156` ("Same handle and password work on any device.")
  - `shell.js:191` ("Use the handle and password you chose…")
  - `help-catalog.js` lines 169, 599 and 603
  - any Register or Reset field labels

  Code and API fields keep `handle`.
- **Help:** add catalog keys for the code sheet, Make reset code and Change password.
- **Cache:** add any new file to `SHELL` in `sw.js` and bump `CACHE` (currently `familytree-shell-v8`).

### 2. Working indicator (small)

1. Add `FamilyTree` to `$workingTargets` in `cursor-sites-shared/scripts/sync-ui.ps1`, run it and commit in `cursor-sites-shared`.
2. Load `working-indicator.css` (`@import` it in `style.css` beside `brief-message.css`) and `working-indicator.js` on every page.
3. Wrap the actions from decision 3 in `WorkingIndicator.withWorking(...)`:
   - the upload in `media-uploader.js`; keep its "Resizing…" text for the local step
   - the person, family and event saves in `person.js` and `shell.js`
   - the admin actions in `admin.js`

   Check that the overlay shows above an open sheet: the working indicator's z-index is 1200, so compare it with the sheet's.
4. Update the `sw.js` shell and cache.

### 3. Housekeeping (small)

Nothing else. `docs/UI_BRIEF_MESSAGE.md` and `docs/UI_CONTEXTUAL_HELP.md` exist.

## Checked and fine

- The feedback reports Reports page has edit, marks and attach, and the catalog has every feedback key.
- Every production page has the install tags, the JP logo and the report button; `sw.js` precaches all the shared files.

## Test

On a phone:

- As the tree's admin, make an invite and share it; open the link on another phone, preview it and register.
- Make a reset code for a contributor and open its link.
- Change your password, then check that your other device is signed out.
- Upload a photo on a slow connection: the working indicator appears after half a second, above the sheet.
