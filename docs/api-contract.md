# FamilyTree API (`familytree-api`)

Supabase Edge Function, deployed with `--no-verify-jwt`. All responses are JSON `{ error: string | null, data: any }` (Scrabble/theConfessional convention). HTTP 200 on success, 400/403/404 with `error` set otherwise.

## Transport

- **GET** `?action=…&treeCode=…&…` with no custom headers.
- **POST** body is a JSON string with `Content-Type: text/plain;charset=UTF-8`: `{ "action": "…", "treeCode": "…", "sessionToken": "…", …params }`.
- CORS: `Access-Control-Allow-Origin: *`.

## Access parameters

| Param | Required for | Notes |
|-------|--------------|-------|
| `treeCode` | all actions except `lookupTree` | share code; invalid → 403 |
| `sessionToken` | all mutations, `whoAmI`, `signOut` | issued by `register` / `connect`; unknown, expired, revoked, or contributor disabled → 403 |
| `adminCode` | admin actions that are not already gated by an admin-role session | tree admin unlock code. Prefer an admin-role session after `unlockAdmin`. |

Living-person detail is only returned when `treeCode` is valid (which is every normal call). A future public mode would omit the code and receive redacted data.

## Actions – Phase 0/1

| Action | Method | Purpose |
|--------|--------|---------|
| `status` | GET | (no tree code) → `{ hasTrees: boolean }` so the landing page can offer first-tree setup |
| `bootstrapTree` | POST | `{ name? }` → `{ tree, shareCode, adminCode, inviteCode, expiresAt }`. Only when there are zero trees. Codes shown once. |
| `lookupTree` | GET | `{ treeCode }` → `{ id, name, personCount, settings.homePersonId }` or 404 |
| `register` | POST | `{ treeCode, inviteCode, handle, displayName, password }` → `{ sessionToken, contributor }`. Invite must be unused, unexpired, `purpose=register`. Handle unique per tree (case-insensitive). The first contributor on a tree is `admin`. Rate-limited. |
| `connect` | POST | `{ treeCode, handle, password }` → `{ sessionToken, contributor }`. Rate-limited. Disabled contributors → 403. |
| `resetPassword` | POST | `{ treeCode, handle, resetCode, newPassword }` → `{ ok: true }`. Invite must be unused, unexpired, `purpose=reset`, matching `contributor_id`. Revokes existing sessions. A wrong nickname and a wrong code give the same error. Rate-limited. |
| `changePassword` | POST | `{ treeCode, sessionToken, currentPassword, newPassword }` → `{ ok: true }`. Wrong current password → 403. Revokes the contributor's other sessions and keeps this one. Rate-limited. Not written to `change_log`. |
| `previewInvite` | POST | `{ treeCode, inviteCode }` → `{ treeName, label, expiresAt }`. No session. Register invites only; unknown, used, expired or reset codes → 403. Does not claim the invite. Rate-limited. |
| `signOut` | POST | `{ sessionToken }` → `{ ok: true }` (revokes that session) |
| `whoAmI` | POST | `{ treeCode, sessionToken }` → `{ id, handle, displayName, role, selfPersonId }`. POST so the session token is not placed in a URL. |
| `setSelfPerson` | POST | `{ personId }` |
| `unlockAdmin` | POST | `{ treeCode, sessionToken, adminCode }` → `{ ok: true }` if the code matches; caller should already be a signed-in contributor. Admin-role contributors skip this. |
| `listPersons` | GET | `{ q?, surname?, living?, hasPhoto?, limit?, offset? }` → `{ persons: PersonSummary[] }` |
| `getPerson` | GET | `{ id }` → `{ person, events, parents: Family[], families: Family[] (with children), siblings: PersonSummary[] (each with `kind`: `full` \| `half`), media, notes }` |
| `createPerson` | POST | `{ person: {...}, birth?: EventInput, death?: EventInput }` → `{ person }` |
| `updatePerson` | POST | `{ id, person, birth?, death? }`. `bio` and `suffix` keep their value when they are not sent |
| `deletePerson` | POST | `{ id }` (soft) |
| `createFamily` | POST | `{ partner1Id?, partner2Id?, relationshipType?, marriage?: EventInput }` → `{ family }`. If both partners are set and that couple already exists, the existing family is returned (relationship may be upgraded; a marriage event is added only if none exists). |
| `updateFamily` | POST | `{ id, patch }` |
| `deleteFamily` | POST | `{ id }` (soft). Drops that union only; the two people and any children remain in the tree |
| `addChild` | POST | `{ familyId, childId, relationType? }` |
| `removeChild` | POST | `{ familyId, childId }` |
| `reorderChildren` | POST | `{ familyId, childIds[] }` |
| `addParentToPerson` | POST | `{ childId, parent: { existingId } \| { new: PersonInput }, sex? }` → creates/extends parent family. Filling the second parent moves the child onto the existing couple if that pair already has a family. |
| `removeParentFromPerson` | POST | `{ childId, parentId }` → unlinks that parent from this child only; siblings keep the original family |
| `replaceParentOfPerson` | POST | `{ childId, oldParentId, parent: { existingId } \| { new: PersonInput }, sex? }` → this child only; siblings keep the original parent |
| `createEvent` | POST | `{ personId \| familyId, type, dateText?, placeText?, description? }` |
| `updateEvent` / `deleteEvent` | POST | |
| `createNote` | POST | `{ targetType, targetId, kind?, body }` |
| `getPedigree` | GET | `{ focusId, generations }` → `{ persons: PersonSummary[], families: FamilyLink[] }` |
| `recentChanges` | GET | `{ limit? }` → `{ changes: ChangeLogRow[] }`. Each row has `link: { page: 'person' \| 'gallery', id } \| null`, what it should open (`links.ts`); null for deletions and when nothing is left to open. `gallery.html?media=<id>` opens one photo |
| `stats` | GET | → `{ persons, living, families, media, surnames, withPhoto, missingBirth, longestLived, oldestLiving, commonNames }`. `longestLived` includes living people at today's age (`living: true`, `deathYear: null`) |

## Actions – Phase 2

| Action | Method | Purpose |
|--------|--------|---------|
| `uploadMedia` | POST | `{ base64, mimeType, kind, title?, caption?, dateText?, placeText?, width?, height?, links?: [{targetType,targetId,isPrimary,region?}] }` → `{ media }`; JPEG/PNG/WebP, max 150 KB. Stored at `trees/<tree_id>/media/<uuid>.jpg` |
| `updateMedia` | POST | `{ id, patch }` title, caption, kind, dateText, placeText |
| `deleteMedia` | POST | `{ id }` (soft; the file goes with `purgeDeleted`) |
| `linkMedia` / `unlinkMedia` | POST | `{ mediaId, targetType, targetId, isPrimary?, region? }` — `region` is `{x,y,w,h}` fractions, or `null` to clear a face box. `isPrimary` on a person sets `profile_media_id` |
| `listMedia` | GET | `{ personId?, kind?, decade?, q?, limit?, offset? }` → `{ media, total }` |
| `storageUsage` | POST | admin session → `{ count, bytes, appBytes, quotaBytes, note }` (`quotaBytes` = app limit, 100 MB; `appBytes` = all trees) |

## Actions – Phase 3

| Action | Method | Purpose |
|--------|--------|---------|
| `getDescendants` | GET | `{ focusId, generations }` → `{ persons, families }` for that many generations down, including partners |
| `getHourglass` | GET | `{ focusId, up, down }` → ancestors and descendants in one bundle |
| `relationship` | GET | `{ fromId, toId }` → `{ term, phrase, path: (PersonSummary & { kinTerm?, hopTerm? })[], commonAncestors, description }`. `to` is `from`'s `term` ("Nuala is James's niece"). `kinTerm` is how that path person is related to `from` (omitted on `from`). `hopTerm` is the direct relationship from the previous person on the path. |
| `timeline` | GET | `{ personId }` → `{ items }` events (including marriages) and linked media, dated ones first |
| `onThisDay` | GET | `{ month, day }` → exact-date events, marriages and photos for that calendar day. Pass the viewer's local month and day |

## Actions – Phase 5

"Admin" = a session of a contributor with `role = 'admin'`; others get 403. All ids are checked against the tree.

### Contributors, codes and settings (admin, POST)

Code: `admin.ts`. Changes are written to `change_log` with target types `contributors`, `invites` and `trees`, never with a code or hash, and are left out of `recentChanges`.

| Action | Body → data |
|--------|-------------|
| `listContributors` | → `{ contributors: [{ id, handle, displayName, role, disabled, lastSeenAt, createdAt, sessions }] }`; `sessions` = how many are active |
| `updateContributor` | `{ id, displayName?, role?, disabled? }` → `{ contributor }`. The last enabled admin can't be demoted or disabled, nor can you do it to yourself (409). Disabling ends their sessions and cancels unused invites they made and reset codes for them |
| `revokeSessions` | `{ contributorId }` → `{ ok }`. Keeps the calling session |
| `issueInvite` | `{ purpose: 'register' \| 'reset', label?, contributorId? }` → `{ code, expiresAt, invite, handle }` (the code only this once). `contributorId` is required for `reset` and must be an enabled contributor of this tree (unknown → 404, disabled → 403); it is ignored for `register` |
| `listInvites` | → `{ invites }` unused and unexpired, with `created_by_name` and `for_name` |
| `revokeInvite` | `{ inviteId }` → `{ ok }`; already used, cancelled or expired → 404 |
| `rotateCodes` | `{ which: 'share' \| 'admin' }` → `{ which, code }`. The old one stops working at once |
| `getTreeSettings` | → `{ name, homePersonId, livingAgeLimit }` |
| `updateTreeSettings` | `{ name?, homePersonId?, livingAgeLimit? }` (80–130) → as above |

`unlockAdmin` is rate-limited per IP and per account.

### History (admin, POST)

Code: `history.ts`, `structure.ts`. Types are `persons`, `events`, `media`, `notes`, `families`.

| Action | Body → data |
|--------|-------------|
| `changeLog` | `{ limit?, beforeId?, targetId? }` → `{ changes: [{ id, actorName, action, targetType, targetId, summary, createdAt, undone, canUndo, undoBlock, fields: [{ label, before, after }] }], nextBefore }` |
| `revertChange` | `{ changeId }` → `{ ok }`. 409 with the reason if it can't be undone, or if the same thing has changed since. The undo is itself logged (`revert`) and the original gets `reverted_by` |
| `listDeleted` | → `{ items: [{ type, id, title, detail, deletedAt, deletedBy, merged }] }` |
| `restoreDeleted` | `{ type, id }` → `{ ok }`. A person merged away comes back by undoing the merge (409) |
| `purgeDeleted` | `{ type, id }` or `{ all: true }` → `{ count, filesLeft }`. Deleted items only. Removes the rows, the photo files and the items' details in `change_log`; `filesLeft` = files Storage failed to remove |

What `change_log` stores for undo: a person edit has `_vitals` (birth and death) in `before` and `after`; anything that changes families or children has the exact difference in `after._links`; a merge has `after._merge`.

### Research and merging

Code: `research.ts`, `dupes.ts`, `quality.ts`, `merge.ts`.

| Action | Who | Params → data |
|--------|-----|---------------|
| `listTodos` | anyone (GET) | → `{ todos: [{ id, body, createdBy, createdAt, personId, personName }] }` open ones only |
| `treeCheck` | anyone (GET) | → `{ total, groups: [{ key, title, kind: 'error' \| 'gap', items: [{ personId, otherId?, detail? }] }], persons: { id: PersonSummary } }` |
| `findDuplicates` | anyone (GET) | → `{ total, pairs: [{ a, b, sure }] }`, at most 100 pairs; `sure` = both have a birth year |
| `findMatches` | anyone (POST) | `{ person, birth?, death? }` as for `createPerson` → `{ matches: PersonSummary[] }`, at most 5 |
| `dismissDuplicate` | admin (POST) | `{ aId, bId }` → `{ ok }`. Kept in `trees.settings.notDuplicates` |
| `mergePersons` | admin (POST) | `{ keepId, mergeId, take?: [] }` → `{ ok, personId }`. `take` lists the details to use from the merged record: `givenNames`, `surname`, `birthSurname`, `nickname`, `suffix`, `sex`, `living`, `birth`, `death`; blanks are filled anyway. Refused (409) for partners and for ancestor and descendant |
| `updateNote` | signed in (POST) | `{ id, body?, kind?, done? }` → `{ note }`; `done` is only for `kind: 'todo'` |
| `deleteNote` | signed in (POST) | `{ id }` (soft) → `{ ok }` |

### Refresh

`pulse` (GET, anyone) → `{ version }`: goes up with every change to the tree (not contributor or settings changes). `components/live-refresh.js` asks once a minute.

## Actions – feedback reports

Spec: `cursor-sites-shared/feedback/FEEDBACK_REPORT.md`. Code: `supabase/functions/familytree-api/feedback.ts`. All POST, all need `treeCode` + `sessionToken`, all scoped to that tree. "Admin" = contributor with `role = 'admin'`.

| Action | Who | Body → data |
|--------|-----|-------------|
| `submitFeedback` | tree admins (`mayReport`) | `{ kind: 'bug'\|'idea', description, page, url, appVersion, context, pageText, images: [{ base64, mimeType }] }` → `{ id }`. Limits: description ≤ 5,000, context ≤ 30 KB JSON, pageText ≤ 60 KB, ≤ 3 images ≤ 1 MB each, 30 reports an hour per contributor (429). Secret URL parameters are stripped. |
| `listFeedback` | signed in: own reports; admin: all (`mine: true` for own) | `{ status?: 'all'\|status, before?, limit? }` → `{ reports[], counts, nextBefore, canReport, canReview }` (no context or page text) |
| `getFeedback` | the reporter, an admin | `{ id }` → `{ report }` with `context`, `pageText`, `images: [{ url }]` (signed, 1 hour) |
| `setFeedbackStatus` | admin | `{ id, status, reviewNote?, planRef?, duplicateOf? }` (`duplicateOf` required for `duplicate`) → `{ report }` |
| `editFeedback` | admin; the reporter while `new` (else 409) | `{ id, kind?, description?, images?: [{ index, base64, mimeType }], addImages?: [{ base64, mimeType }] }` → `{ report }` as `getFeedback`. `images` replaces the stored picture at that 0-based index (a marked copy, overwriting it); `addImages` appends, 3 pictures at most in all. |
| `deleteFeedback` | admin; the reporter while `new` (else 409) | `{ id }` → `{ success }`; deletes the pictures too |

## Actions – Phase 6 (not built)

`exportGedcom`, `importGedcom`, `createSource`, `addCitation`, `listPlaces`, `upsertPlace`.

## Shapes

```ts
PersonSummary {
  id, givenNames, surname, birthSurname, nickname, sex: 'M'|'F'|'U',
  living: boolean, birthYear?: number, deathYear?: number,
  birthDateText?: string, deathDateText?: string, thumbUrl?: string
}
EventInput { type, dateText?, placeText?, description? }
Family { id, partner1: PersonSummary|null, partner2: PersonSummary|null, relationshipType, status, children: (PersonSummary & { relationType })[] , marriage?: Event }
ChangeLogRow { id, actorId, actorName, action, targetType, targetId, summary, createdAt }
Contributor { id, handle, displayName, role, selfPersonId }
```
