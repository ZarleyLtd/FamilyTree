/**
 * Contextual help copy. Keys match data-help attributes.
 * Text explains features, never a specific person, photo or other record.
 */
window.FamilyTreeHelpCatalog = {
  pages: {
    landing: {
      title: 'Welcome',
      body: 'This site is a shared family tree. Paste a share code from a relative, or open the link they sent you. Without a code you cannot see anyone in the tree.'
    },
    home: {
      title: 'Family home',
      body: 'A snapshot of this tree: search, shortcuts, counts, recent edits and anniversaries. Anyone with the family link can look around. Connect as a contributor to add or change people and photos.'
    },
    people: {
      title: 'People',
      body: 'Everyone in the tree, searchable and filterable. Tap a row to open that person’s profile. Use + to add someone new (you will be asked to connect if you are browsing as a guest).'
    },
    person: {
      title: 'Person profile',
      body: 'Facts, family, a timeline of events and photos, and notes for one person. Buttons along the top open the chart, relationship calculator, editing and photos. Nothing here is shown to the public web — only people with the family link see living relatives.'
    },
    tree: {
      title: 'Charts',
      body: 'Draw this family as ancestors, descendants, hourglass or a fan. Drag to pan, pinch or scroll to zoom. Tap a person to select them, then open their profile or recentre the chart.'
    },
    gallery: {
      title: 'Photos & documents',
      body: 'Pictures and scans attached to the tree, grouped how you like. Tap a tile to open it full screen. The camera button adds a new item (compressed in the browser so originals are not stored here).'
    },
    feedback: {
      title: 'Reports',
      body: 'Bugs and ideas sent with the report button, newest first. A reporter sees their own reports and any reply; tree admins see every report for the tree and set its status.'
    },
    history: {
      title: 'History',
      body: 'For tree admins. Changes lists every edit, newest first, with what it was before; tap one to see more or undo it. Deleted lists what can still be restored.'
    },
    research: {
      title: 'Research',
      body: 'What is left to find out. To do lists open to-do notes, Check lists gaps and dates that can’t be right, and Duplicates lists people who may be in the tree twice.'
    },
    admin: {
      title: 'Admin',
      body: 'For tree admins: people who can edit, invites and codes, the tree’s settings, storage, and links to the history and the reports.'
    }
  },
  topics: {
    'chrome.liveRefresh': {
      title: 'The tree has changed',
      body: 'Someone has added or changed something since you opened this page. Refresh shows it. The page never reloads by itself, so you won’t lose your place.'
    },
    'home.research': {
      title: 'Research',
      body: 'To-dos, gaps, dates that can’t be right and possible duplicates across the whole tree. Anyone with the link can look; contributors can tick things off.'
    },
    'person.noteDone': {
      title: 'Done',
      body: 'Ticks off a to-do so it leaves the Research page. It stays on the profile, crossed out, and can be reopened. You need to be connected.'
    },
    'person.noteEdit': {
      title: 'Edit a note',
      body: 'Change the text or kind of a note, or delete it. You need to be connected.'
    },
    'person.merge': {
      title: 'Merge with another record',
      body: 'For tree admins, when someone is in the tree twice. Choose the other record, then which details to keep. It can be undone from History.'
    },
    'person.history': {
      title: 'History',
      body: 'For tree admins: the changes made to this person’s own record, with Undo.'
    },
    'admin.settings': {
      title: 'Tree settings',
      body: 'The tree’s name, the person charts open on, and the age after which someone with no death recorded is assumed to have died.'
    },
    'admin.newShare': {
      title: 'New share code',
      body: 'Replaces the family link. The old link stops working for everyone at once, so you need to send the new one to each person who should see the tree. Use it if the link has reached someone it shouldn’t.'
    },
    'admin.newAdmin': {
      title: 'New admin code',
      body: 'Replaces the code that turns a contributor into an admin. Existing admins are not affected. The new code is shown once.'
    },
    'admin.history': {
      title: 'History',
      body: 'Opens every change made to the tree, with Undo, and everything deleted, to restore or remove for good.'
    },
    'admin.contributors': {
      title: 'Contributors',
      body: 'Everyone who can add and edit, when they were last here and who is an admin. Tap someone to rename them, make a reset code, change their role or disable them.'
    },
    'admin.contributor': {
      title: 'Contributor',
      body: 'Opens this person’s account: display name, role, signed-in devices, reset code and access.'
    },
    'admin.rename': {
      title: 'Display name',
      body: 'The name shown beside their edits from now on. Earlier edits keep the old name. Their nickname, which they connect with, doesn’t change.'
    },
    'admin.resetCode': {
      title: 'Make reset code',
      body: 'For someone who has forgotten their password. Makes a one-time code and a message to send them. It works for 24 hours.'
    },
    'admin.role': {
      title: 'Admin role',
      body: 'Admins can invite people, manage contributors, undo changes, merge and delete forever. The tree always keeps at least one admin.'
    },
    'admin.signOutAll': {
      title: 'Sign out everywhere',
      body: 'Ends their sessions on every device. They can connect again with the same nickname and password. For your own account, this device stays connected.'
    },
    'admin.disable': {
      title: 'Disable or enable',
      body: 'A disabled contributor is signed out and can’t connect or edit, but their edits stay and they can still view with the family link. Enable lets them connect again.'
    },
    'admin.cancelInvite': {
      title: 'Cancel a code',
      body: 'Stops an unused invite or reset code from working.'
    },
    'code.code': {
      title: 'The code',
      body: 'Shown only while this is open. Copy it, or share the whole message, before you tap Done.'
    },
    'code.share': {
      title: 'Share',
      body: 'Sends one message with the link, the code and what to do. If your device can’t share, it copies the message for you to paste.'
    },
    'code.link': {
      title: 'Link',
      body: 'Opens the right form with the code already filled in.'
    },
    'history.view': {
      title: 'Changes or Deleted',
      body: 'Changes lists every edit. Deleted lists people, events, photos, notes and family groups that have been removed but can still come back.'
    },
    'history.change': {
      title: 'A change',
      body: 'What was done, by whom and when. Tap to see the details before and after, and to undo it.'
    },
    'history.undo': {
      title: 'Undo',
      body: 'Puts back what this change altered and nothing else. If the same thing has been changed again since, it tells you to undo the later change first.'
    },
    'history.restore': {
      title: 'Restore',
      body: 'Puts a deleted item back where it was.'
    },
    'history.purge': {
      title: 'Delete forever',
      body: 'Removes the item, its photo file and its details in the history. This can’t be undone.'
    },
    'research.view': {
      title: 'Research lists',
      body: 'To do, Check and Duplicates. Each covers the whole tree.'
    },
    'research.todo': {
      title: 'To do',
      body: 'Every open note of the kind “To do”. Tick one off when it is done, or tap the name to open the profile.'
    },
    'research.check': {
      title: 'Check',
      body: 'Dates that can’t be right, worked out from years, and people with something missing. Tap a heading to list them.'
    },
    'research.duplicates': {
      title: 'Possible duplicates',
      body: 'Pairs with the same surname, a similar given name and birth years within two years. Relatives often share names, so check before merging.'
    },
    'research.notDuplicate': {
      title: 'Not a duplicate',
      body: 'Hides this pair for everyone, for good.'
    },
    'merge.sheet': {
      title: 'Merge two records',
      body: 'Turns two records of one person into one. Events, photos, notes and family links move to the record you keep. Where details differ, you choose. It can be undone from History.'
    },
    'merge.swap': {
      title: 'Swap',
      body: 'Changes which of the two records is kept.'
    },
    'sheet.changePassword': {
      title: 'Change password',
      body: 'Choose a new password using your current one. This device stays connected and your other devices are signed out. If you have forgotten it, use “Forgot password” instead.'
    },
    'sheet.matches': {
      title: 'Already in the tree?',
      body: 'People with the same surname, a similar given name and a birth year close to the one you typed. If it is someone else, tap Add anyway.'
    },
    'chrome.back': {
      title: 'Back',
      body: 'Returns to the page you were on before this one, like your browser’s back button. If you arrived here from a shared link, it opens the people list instead.'
    },
    'chrome.search': {
      title: 'Find people',
      body: 'Opens the people list so you can search by name, nickname or year. On some pages there is also a search box in the page itself.'
    },
    'chrome.share': {
      title: 'Share app link',
      body: 'Shares or copies a link to the front page of this tree, with the family share code in it. To send one person or chart, use Share on that page. Anyone you send it to can view the same tree, including living people. It does not give them permission to edit.'
    },
    'chrome.account': {
      title: 'Your account',
      body: 'If you are a guest, this opens Connect so you can sign in. If you are signed in, it shows your nickname and lets you share the app link, change your password, switch account or sign out. The same nickname and password work on any device.'
    },
    'chrome.menu': {
      title: 'Menu',
      body: 'On phones, the tree logo opens the full menu: every page, adding a person, sharing the app link and your account. To close it, tap outside it, swipe it to the left or tap the logo again.'
    },
    'chrome.navHistory': {
      title: 'History',
      body: 'Every change made to the tree, with undo, and what has been deleted. Tree admins only.'
    },
    'chrome.navReports': {
      title: 'Reports',
      body: 'The bugs and ideas sent with the report button, and what has happened to them. Tree admins only.'
    },
    'chrome.navHome': {
      title: 'Home',
      body: 'The family landing page: search, shortcuts, counts, recent changes and “on this day”.'
    },
    'chrome.navPeople': {
      title: 'People',
      body: 'A searchable list of everyone in the tree, with filters and a surname index.'
    },
    'chrome.navTree': {
      title: 'Tree',
      body: 'Charts of ancestors, descendants, hourglass and fan for a focus person.'
    },
    'chrome.navGallery': {
      title: 'Photos',
      body: 'All photos and documents in the tree, with a lightbox and upload.'
    },
    'chrome.navAdmin': {
      title: 'Admin',
      body: 'For people who administer this tree: contributors, invites, history, settings and storage. You need to connect, and non-admins must enter the admin code.'
    },
    'chrome.credit': {
      title: 'Created by JP',
      body: 'Who made this site. Tap the JP logo to watch it come apart into a J and a P and fold back together.'
    },
    'chrome.feedback': {
      title: 'Report a bug or idea',
      body: 'Opens a short form to tell the developer about a problem or an idea for this page. It takes a picture of the screen and notes where you are, so you only need to describe what happened. Only tree admins see this button for now.'
    },
    'feedback.kind': {
      title: 'Bug or idea',
      body: 'Bug if something went wrong or looks wrong; Idea for something you would like the site to do. It only changes how the report is sorted.'
    },
    'feedback.description': {
      title: 'Describe it',
      body: 'In your own words: what you did, what happened, and what you expected. For an idea, what you would like and why. The more specific, the easier it is to act on.'
    },
    'feedback.screenshot': {
      title: 'Screenshot',
      body: 'A picture of the screen as it was when you tapped the report button. Tap it to see it larger. Untick it if it shows something you would rather not send.'
    },
    'feedback.attach': {
      title: 'Attach a picture',
      body: 'Adds a picture of your own, such as a screenshot from your phone. Up to three pictures in all; each is made smaller before it is sent.'
    },
    'feedback.includeText': {
      title: 'Text on the page',
      body: 'Sends the words shown on the page and any open form, which helps find the cause. Untick it to leave them out.'
    },
    'feedback.includeFields': {
      title: 'What is filled in',
      body: 'Sends what is typed or chosen in the fields on screen. Passwords are never included. Untick it to leave them out.'
    },
    'feedback.details': {
      title: 'Details sent with it',
      body: 'The technical details that go with every report: page, address, app version, screen size and device. Nothing else is collected.'
    },
    'feedback.send': {
      title: 'Send report',
      body: 'Sends the report. You can follow what happens to it on the Reports page.'
    },
    'feedback.yourReports': {
      title: 'Your reports',
      body: 'Opens the Reports page, where you can see the reports you have sent, their status and any reply.'
    },
    'chrome.personRow': {
      title: 'A person in a list',
      body: 'Opens that person’s profile — family, timeline, photos and notes. This help is about the list row, not about the individual.'
    },

    'landing.shareCode': {
      title: 'Share code',
      body: 'The secret code from a family link (or written down by an admin). Paste it here if you opened the site without ?t= in the address. It is stored on this device so you do not have to enter it every time.'
    },
    'landing.open': {
      title: 'Open the tree',
      body: 'Saves the share code you typed and loads the family home. If the code is wrong you will stay on this screen.'
    },
    'landing.setup': {
      title: 'Create the tree',
      body: 'Used only when no tree exists yet. Creating one shows the share, admin and first-invite codes once — copy them somewhere safe. The first person to register with the invite becomes an admin.'
    },
    'landing.codes': {
      title: 'One-time codes',
      body: 'These plaintext codes are shown only now. The share code lets anyone view; the admin code unlocks admin; the invite is a one-time register for the first admin. They are stored hashed after this.'
    },
    'landing.copy': {
      title: 'Copy a code',
      body: 'Copies that code to the clipboard so you can paste it into a message or password manager. Do this before you leave the page.'
    },

    'home.search': {
      title: 'Search the tree',
      body: 'Type a name, nickname or year. Matching people appear underneath; tap one to open their profile. If nobody matches, you can add a new person (you will need to connect).'
    },
    'home.quickTree': {
      title: 'Tree shortcut',
      body: 'Opens the ancestor chart. You can switch to descendants, hourglass or fan once you are there.'
    },
    'home.quickPeople': {
      title: 'People shortcut',
      body: 'Opens the full people list with search and filters.'
    },
    'home.quickAdd': {
      title: 'Add a person',
      body: 'Creates someone who is not linked to anyone yet. After saving, open their profile to add parents, a partner or children. Guests are asked to connect first.'
    },
    'home.quickAdmin': {
      title: 'Admin shortcut',
      body: 'Opens the admin page. You must be signed in; non-admins also need the tree’s admin code.'
    },
    'home.quickConnect': {
      title: 'Connect',
      body: 'Sign in with the nickname and password you chose when you registered. That is what lets you add and edit. Viewing does not need an account — only the family link.'
    },
    'home.stats': {
      title: 'Counts',
      body: 'How many people, living people, family unions and photos are in this tree. They update as relatives add records.'
    },
    'home.changes': {
      title: 'Recent changes',
      body: 'A short feed of edits (who added or changed something, and when). Tap a row to open what changed: a photo opens the photo, anything else opens the person it was about. Rows about something deleted or removed do not open anything. It is an activity list, not a biography.'
    },
    'home.surnames': {
      title: 'Surnames',
      body: 'The most common surnames in the tree. Tap one to open the people list filtered to that name.'
    },
    'home.statistics': {
      title: 'Statistics',
      body: 'Highlights such as longest lived (living people count, with their age today), oldest living, how many have a photo, and common given names. Names here are links into profiles or the people list — the panel itself is just a summary.'
    },
    'home.onThisDay': {
      title: 'On this day',
      body: 'Births, deaths, marriages and photos whose recorded date falls on today’s calendar day (any year). Tap an item to open the person or the photo.'
    },
    'home.fab': {
      title: 'Add a person',
      body: 'The same as the Add person shortcut: create a new record, then connect them to the tree from their profile. You will be asked to connect if you are a guest.'
    },

    'people.search': {
      title: 'Search people',
      body: 'Filters the list as you type. Matches given names, surname, birth surname, nickname and years. Clear the box to see everyone again.'
    },
    'people.filters': {
      title: 'Filters',
      body: 'Narrow the list to living or deceased people, those with a photo, those missing a birth or death year, or a common surname. Tap All to clear.'
    },
    'people.sort': {
      title: 'Sort',
      body: 'Switches between surname order (with an A–Z jump list) and birth-year order (grouped by decade).'
    },
    'people.surnamesToggle': {
      title: 'Surname index',
      body: 'Switches the page between the people list and a surname index. Tap a surname to filter the list to that name.'
    },
    'people.alpha': {
      title: 'Jump to a letter',
      body: 'On a wide screen, jump the list to that initial letter of the surname. Letters with nobody yet are dimmed.'
    },
    'people.list': {
      title: 'People list',
      body: 'Everyone matching the current search and filters. Tap a row to open that profile. This help is about the list, not about any one person.'
    },
    'people.surnameRow': {
      title: 'A surname',
      body: 'Filters the people list to everyone who uses this surname (including as a birth surname).'
    },
    'people.fab': {
      title: 'Add a person',
      body: 'Creates a new person. They start unlinked; add parents, partners or children from their profile afterwards.'
    },

    'person.living': {
      title: 'Living or deceased',
      body: 'Living people are treated as private: their details are only returned to devices that hold the family share code. The flag is set from dates (no death, and born within about 110 years) unless someone overrides it when editing.'
    },
    'person.familyOnly': {
      title: 'Family only',
      body: 'A reminder that this living person’s details are not on the public internet. Only people with the share link see them.'
    },
    'person.tree': {
      title: 'Open the chart',
      body: 'Opens the ancestor chart centred on this person. From there you can switch view, change how many generations to show, or pick a different focus.'
    },
    'person.related': {
      title: 'Relationship calculator',
      body: 'Pick anyone in the tree to see how this person is related to them, with the path of links between the two. It uses the tree links, not DNA.'
    },
    'person.share': {
      title: 'Share this profile',
      body: 'Copies a link to this person that includes the family share code, so a relative can open the same profile.'
    },
    'person.photo': {
      title: 'Add a photo',
      body: 'Attach a picture or scan to this person. The file is compressed in the browser (about 100 KB) before it is saved. You can also set it as their profile portrait.'
    },
    'person.edit': {
      title: 'Edit this person',
      body: 'Change names, sex, living flag, and birth or death date and place. Dates can be approximate (abt, bef, Q2 1864). Every save is recorded in the history.'
    },
    'person.more': {
      title: 'More actions',
      body: 'Extra tools for this person: jump to their ancestor chart, mark them as you, or soft-delete them. An admin can restore a deleted person later.'
    },
    'person.tabFamily': {
      title: 'Family tab',
      body: 'Parents, siblings, partners and children. Siblings who share the same recorded parents are listed together; a Half-brother or Half-sister tag means they share one parent and the other parent is known and different. Use the + links to add or link people. Change or Remove on a parent if they were linked incorrectly.'
    },
    'person.tabTimeline': {
      title: 'Timeline tab',
      body: 'Events (birth, marriage, census and so on) and dated photos in date order. Tap an event to edit it, or a photo to open the lightbox. Add event records facts that are not just birth and death.'
    },
    'person.tabPhotos': {
      title: 'Photos tab',
      body: 'Pictures and documents linked to this person. Tap a tile to view it full screen, or + Add to upload another.'
    },
    'person.tabNotes': {
      title: 'Notes tab',
      body: 'Free-text notes, research jottings and to-dos attached to this person. They are for the family working on the tree, not a published biography.'
    },
    'person.addParent': {
      title: 'Add a parent',
      body: 'Create a new person or link someone already in the tree as a parent. The tree keeps one parental union where possible. If the wrong parent is already listed, use Change or Remove on that row instead.'
    },
    'person.changeParent': {
      title: 'Change parent',
      body: 'Replace this parent with someone else, new or already in the tree. Only this person’s link changes; brothers and sisters keep the original parent.'
    },
    'person.removeParent': {
      title: 'Remove parent',
      body: 'Unlinks this parent from this person. Brothers and sisters are unchanged. Use this when the wrong parent was attached; you can add the correct one afterwards.'
    },
    'person.addSibling': {
      title: 'Add a sibling',
      body: 'Adds a brother or sister who shares this person’s parents. They are attached to the same parent union, so they show as full siblings. If no parents exist yet, a placeholder parent union is created so the sibling can be attached.'
    },
    'person.addPartner': {
      title: 'Add a partner',
      body: 'Creates or links a spouse or partner. If this couple already exists, that family is reused rather than creating a second group. You can record a marriage date and place at the same time.'
    },
    'person.removePartner': {
      title: 'Remove partner',
      body: 'Unlinks this husband, wife or partner from this person. Both people stay in the tree. Use this when the wrong spouse was attached. Children of this union are not deleted, but they are no longer listed under this couple.'
    },
    'person.addChild': {
      title: 'Add a child',
      body: 'Creates or links a child of this person (and of their partner, if a family already exists). You can mark the relationship as birth, adopted, step or foster.'
    },
    'person.famPhoto': {
      title: 'Family photo',
      body: 'Uploads a picture attached to this couple and their children, not only to one person.'
    },
    'person.familyGroup': {
      title: 'A family group',
      body: 'Parents and siblings of this person, or one of their partners with the children they had together (listed under “Children of …” and labelled son or daughter). The same couple is kept as a single group. Names open profiles. This help is about the grouping, not about the people in it.'
    },
    'person.event': {
      title: 'An event',
      body: 'A dated fact on this person’s timeline (census, residence, occupation, and so on). Tap to edit the date, place and details, attach a photo, or remove it. Approximate dates are fine.'
    },
    'person.addEvent': {
      title: 'Add an event',
      body: 'Records something that happened in this person’s life besides birth and death. Dates can be fuzzy. Birth, death and marriage are usually added from the profile or partner form instead.'
    },
    'person.photos': {
      title: 'Photos of this person',
      body: 'Tiles of media linked to this profile. Tap one to open the lightbox. This help is about the grid, not about a particular picture.'
    },
    'person.addPhoto': {
      title: 'Add a photo here',
      body: 'Same as the camera button on the profile: compress and upload, then link the item to this person.'
    },
    'person.notes': {
      title: 'Notes',
      body: 'Notes, research and to-dos already saved on this person. They are attributed to whoever wrote them.'
    },
    'person.addNote': {
      title: 'Add a note',
      body: 'A short text attached to this person. Choose Note, Research or To do so others can see what kind of reminder it is.'
    },
    'person.thisIsMe': {
      title: 'This is me',
      body: 'Marks this person as you on your contributor account. It does not change the tree data.'
    },
    'person.delete': {
      title: 'Delete person',
      body: 'Soft-deletes this person so they disappear from the tree. An admin can restore them later. You will be asked to confirm.'
    },
    'person.relPath': {
      title: 'Relationship path',
      body: 'A mini chart of how the calculator walked the tree between two people (up to a common ancestor and down again). Each box after the starting person is labelled with how they are related to that starting person. Each link is the direct relationship between those two neighbours. Tap a box to open that profile. The wording is a kinship term, not a DNA result.'
    },
    'person.relOther': {
      title: 'Compare with someone else',
      body: 'Pick a different person to run the relationship calculator against. Useful when you have not marked “this is me”, or you want a cousin-to-cousin path.'
    },
    'person.moreAncestors': {
      title: 'Ancestors chart',
      body: 'Opens the ancestor view centred on this person — the same as the Tree button on the profile.'
    },

    'tree.view': {
      title: 'Chart type',
      body: 'Ancestors looks up from the focus person, Descendants looks down, Hourglass does both, Fan draws ancestors as coloured arcs. The focus person stays the same until you change them.'
    },
    'tree.back': {
      title: 'Previous view',
      body: 'Goes back to the person or chart type you were looking at before this one. Your phone’s or browser’s own Back does the same.'
    },
    'tree.focus': {
      title: 'Focus person',
      body: 'Who the chart is drawn around. Tap to pick someone else. You can also recentre by selecting a person on the chart and choosing Centre.'
    },
    'tree.span': {
      title: 'Fan span',
      body: '180° is a semicircle (often easier to read); 360° wraps all the way around the focus person. Only applies to the fan view.'
    },
    'tree.gens': {
      title: 'Generations',
      body: 'How many generations to load and draw. Fewer is quicker and less crowded; more shows a wider family. There is a cap so the chart stays usable on a phone.'
    },
    'tree.share': {
      title: 'Share this chart',
      body: 'Copies a link that includes the focus person, view and the family share code, so someone else opens the same chart.'
    },
    'tree.chart': {
      title: 'The chart',
      body: 'Drag to pan, pinch or use the mouse wheel to zoom. Tap a person to select them (then open their profile or recentre). Empty space is just the canvas — it is not a record.'
    },
    'tree.personNode': {
      title: 'A person on the chart',
      body: 'Selects this person and shows a small panel: open their profile, or centre the chart on them. This help is about that gesture, not about the individual. Dragging pans the whole chart instead.'
    },
    'tree.placeholder': {
      title: 'Missing parent',
      body: 'A slot where a parent has not been recorded. Tap to add that father or mother (you will need to connect).'
    },
    'tree.collapse': {
      title: 'Show or hide children',
      body: 'On descendants and hourglass, this badge collapses or expands this person’s children so a large tree is easier to read. If the label is a plus and a number, more generations are available — tap to load them.'
    },
    'tree.zoomIn': {
      title: 'Zoom in',
      body: 'Enlarges the chart around the centre of the view. You can also pinch on a phone or scroll the mouse wheel.'
    },
    'tree.zoomOut': {
      title: 'Zoom out',
      body: 'Shrinks the chart so more of the family fits on screen.'
    },
    'tree.fit': {
      title: 'Fit to screen',
      body: 'Zooms and pans so the whole current chart fits in the window.'
    },
    'tree.recentre': {
      title: 'Recentre',
      body: 'Pans so the focus person is in the middle of the view, without changing how many generations are loaded.'
    },
    'tree.legend': {
      title: 'Fan colours',
      body: 'On the fan chart, one colour is the paternal line and the other is the maternal line, so you can see which side of the family an ancestor sits on.'
    },
    'tree.chartInfo': {
      title: 'Selected person',
      body: 'A short panel for whoever you tapped on the chart. Centre redraws around them; Profile opens their page. Close dismisses the panel. It is a navigation aid, not extra private data.'
    },
    'tree.infoCentre': {
      title: 'Centre on this person',
      body: 'Makes the selected person the new focus and reloads the chart around them.'
    },
    'tree.infoProfile': {
      title: 'Open profile',
      body: 'Leaves the chart and opens the selected person’s full page.'
    },

    'gallery.search': {
      title: 'Search photos',
      body: 'Filters tiles by title, caption, place, date text, or the names of people tagged in the item.'
    },
    'gallery.kinds': {
      title: 'Kind of item',
      body: 'Show only photos, portraits, documents, certificates and so on. All brings every item back.'
    },
    'gallery.group': {
      title: 'Group by',
      body: 'Cycles how the grid is arranged: by decade, by person tagged, by kind, or a single ungrouped grid.'
    },
    'gallery.tile': {
      title: 'A photo or document',
      body: 'Opens the lightbox so you can see it larger, swipe between items, and see who is tagged. This help is about the tile, not about the picture itself.'
    },
    'gallery.fab': {
      title: 'Add a photo',
      body: 'Take or choose a picture. It is compressed in the browser to about 100 KB before upload — this is not a place to archive originals.'
    },
    'gallery.lightbox': {
      title: 'Photo viewer',
      body: 'Full-screen view of one item. Pinch or scroll to zoom the picture only — the close button, title and captions stay put. At normal size, swipe to slide to the next photo. The list underneath is people tagged in this picture. Close with the × or Escape.'
    },
    'gallery.prev': {
      title: 'Previous item',
      body: 'Slides in the previous photo or document. On a phone you can also swipe. Zoom does not move these controls.'
    },
    'gallery.next': {
      title: 'Next item',
      body: 'Slides in the next photo or document. On a phone you can also swipe. Arrow keys work on a keyboard.'
    },
    'gallery.zoom': {
      title: 'Zoom the photo',
      body: 'Pinch, use the mouse wheel, or tap + and −. Only the picture zooms and pans. The ×, arrows, title and people list stay where they are. Double-tap the photo to jump in or back out. Swipe between photos once you are back at normal size.'
    },
    'gallery.people': {
      title: 'People in this photo',
      body: 'Who has been tagged on this item. Tap a name to open their profile. Contributors can set it as a profile portrait or remove a tag. This is tagging, not a description of the scene.'
    },
    'gallery.tag': {
      title: 'Tag a face',
      body: 'Turns on face-tagging: tap on the photo to mark a region, then pick who it is. Tap again when you are done. Tags are boxes on the image, not a facial-recognition scan.'
    },
    'gallery.addPerson': {
      title: 'Add a person to this photo',
      body: 'Link someone already in the tree (or create them) so this item shows on their profile too.'
    },
    'gallery.edit': {
      title: 'Edit this item',
      body: 'Change title, caption, kind, date and place, or who is linked. The image file itself stays the compressed copy that was uploaded.'
    },
    'gallery.delete': {
      title: 'Delete this item',
      body: 'Soft-deletes the media record. You will be asked to confirm. An admin can restore it later.'
    },

    'admin.connect': {
      title: 'Connect to use admin',
      body: 'Admin tools need a contributor account. Connect with your nickname and password, then if you are not already an admin you will be asked for the tree admin code.'
    },
    'admin.register': {
      title: 'Register',
      body: 'Create a contributor account with a one-time invite. The first person to use the bootstrap invite becomes an admin; later invites are issued from this page.'
    },
    'admin.unlock': {
      title: 'Admin code',
      body: 'Promotes your signed-in account to admin for this tree. The code was shown once when the tree was created (or rotated later). It is not the same as the share code used for viewing.'
    },
    'admin.tree': {
      title: 'This tree',
      body: 'The tree’s name and share code, its settings, and buttons to replace the share code or the admin code.'
    },
    'admin.storage': {
      title: 'Storage',
      body: 'How much of this app’s 100 MB storage limit photos and documents use, across all trees. Images are kept small on purpose, so the limit holds many hundreds of photos. If the bar nears full, older or duplicate files may need tidying.'
    },
    'admin.invite': {
      title: 'Issue an invite',
      body: 'Makes a code that lets one person register as a contributor. It opens with a message and link ready to send. Add a label so you remember who it was for. It works once, for 30 days.'
    },
    'admin.invites': {
      title: 'Pending invites',
      body: 'Invites and reset codes that have not been used yet, who made them and when they run out. The codes themselves are not shown again. Cancel stops one from working.'
    },
    'admin.feedback': {
      title: 'Bug and idea reports',
      body: 'Opens the Reports page: everything sent with the report button for this tree, with each report’s status and reply.'
    },
    'feedback.list': {
      title: 'Reports',
      body: 'Each row is one report: Bug or Idea, its status, the first line of the description, the page it was sent from and when. Tap a row to open it.'
    },
    'feedback.statusFilter': {
      title: 'Filter by status',
      body: 'Shows only reports with that status. The number is how many there are. New means not yet reviewed; Planned means a fix or change is on the way; Done means it has been made.'
    },
    'feedback.more': {
      title: 'Show older reports',
      body: 'Loads the next batch of older reports.'
    },
    'feedback.open': {
      title: 'Open a report',
      body: 'Opens the report with its pictures, a link back to the page it was sent from, and everything that was captured with it.'
    },
    'feedback.images': {
      title: 'Pictures',
      body: 'The screenshot and any attached pictures. Tap one to open it full size in a new tab. The links stop working after an hour; reopen the report for fresh ones.'
    },
    'feedback.openPage': {
      title: 'Open this page',
      body: 'Goes to the page the report was sent from, to see it for yourself.'
    },
    'feedback.captured': {
      title: 'What was captured',
      body: 'The details sent with the report: device and screen, open forms, what was filled in and the text on the page. Use them to reproduce the problem.'
    },
    'feedback.review': {
      title: 'Review',
      body: 'For admins: set where the report stands and write a reply that the reporter sees on their Reports page.'
    },
    'feedback.status': {
      title: 'Status',
      body: 'New: not reviewed yet. Planned: a fix or change is planned. Done: it has been made. Declined: it will not be done. Duplicate: the same as another report.'
    },
    'feedback.duplicateOf': {
      title: 'Duplicate of',
      body: 'The ID of the report this one repeats. Needed when the status is Duplicate.'
    },
    'feedback.reviewNote': {
      title: 'Reply to the reporter',
      body: 'A plain-language note for the person who sent the report, shown on their Reports page. Say what will happen, or why not.'
    },
    'feedback.planRef': {
      title: 'Plan item or fix',
      body: 'Where the work is planned, and later the change that made it. It is filled in when the reports are reviewed, not here.'
    },
    'feedback.save': {
      title: 'Save',
      body: 'Saves your changes to the report (kind, description, pictures) and, for an admin, the status and the reply. The reporter sees them on their Reports page. Cancel leaves the report as it was.'
    },
    'feedback.edit': {
      title: 'Bug or Idea, and the description',
      body: 'Correct the description or switch the report between Bug and Idea, then tap Save. You can change your own report while it is still New; an admin can change any report.'
    },
    'feedback.markSent': {
      title: 'Yellow and red pens',
      body: 'Tap a pen to draw on this picture in that colour and show what the report is about. The marks go into the stored picture when you tap Save; Cancel leaves it as it was.'
    },
    'feedback.mark': {
      title: 'Draw on the picture',
      body: 'Tap a picture to draw on it: circle or underline what you mean, so it is clear which part of the screen the report is about. Undo takes back the last line, Clear all of them, Done keeps them.'
    },
    'feedback.delete': {
      title: 'Delete',
      body: 'Deletes the report and its pictures for good. Admins can delete any report; a reporter can delete their own while it is still New.'
    },

    'sheet.dialog': {
      title: 'A form overlay',
      body: 'A sheet for a single task (sign in, add a person, upload, and so on). Fill it in and confirm, or cancel. On a phone it rises from the bottom; on a wide screen it is a dialog. Tap ? then a field for details of that field.'
    },
    'sheet.confirm': {
      title: 'Please confirm',
      body: 'A destructive or hard-to-undo action. Cancel leaves things as they were. Confirming runs the action and writes it to the change log where relevant.'
    },
    'sheet.connect': {
      title: 'Connect',
      body: 'Sign in with the nickname and password from when you registered. That session lets this device edit. Forgot password needs a reset code from an admin — the original invite cannot be reused.'
    },
    'sheet.register': {
      title: 'Register',
      body: 'Claim a one-time invite: choose a unique nickname, a display name (shown on edits) and a password. After this, Connect on any device with that nickname and password. The invite cannot be used again.'
    },
    'sheet.reset': {
      title: 'Reset password',
      body: 'For when you have forgotten your password. A tree admin makes you a reset code, which works once for 24 hours. Enter it with your nickname and a new password, and this device is connected.'
    },
    'sheet.personForm': {
      title: 'Person form',
      body: 'Given names and surname are the usual display name. Birth surname is the name at birth if it later changed. Nickname is optional. Saving writes a change-log entry.'
    },
    'sheet.dates': {
      title: 'Genealogy dates',
      body: 'Type dates as you would on a family sheet: 12 Mar 1901, Mar 1901, 1901, abt 1842, bef 1900, 1850–1855, or Q2 1864. The site stores what you typed plus a sort date. Do not use a date picker — approximate is expected.'
    },
    'sheet.living': {
      title: 'Living flag',
      body: 'Turn this off if the person has died, then fill in death date and place if you know them. Living people’s details stay inside the family link. The server also infers living from dates when you leave this unset.'
    },
    'sheet.sex': {
      title: 'Sex',
      body: 'Used for chart colours and for labels such as mother or husband. Unknown is fine when records do not say.'
    },
    'sheet.relationType': {
      title: 'Child relationship',
      body: 'How this child is connected to the family: birth, adopted, step or foster. It does not change whose profile they appear on, only the tag on the family group.'
    },
    'sheet.picker': {
      title: 'Choose a person',
      body: 'Search the tree and tap someone already recorded. Use this when you are linking an existing person rather than creating a duplicate.'
    },
    'sheet.choose': {
      title: 'New or existing',
      body: 'Create a brand-new person, or link someone who is already in the tree. Prefer linking when they are already recorded, so you do not end up with two records for one person.'
    },
    'sheet.upload': {
      title: 'Add a photo or document',
      body: 'Take or choose an image. It is resized to about 100 KB JPEG before upload — keep your originals elsewhere. Then add a title, kind, optional date and place, and who appears in it.'
    },
    'sheet.uploadKind': {
      title: 'Kind of media',
      body: 'What this file is (photo, portrait, certificate, grave, and so on). It only affects labels and gallery filters, not how the file is stored.'
    },
    'sheet.uploadPeople': {
      title: 'People in this item',
      body: 'Link the people who appear in (or are the subject of) this file so it shows on their profiles. Search to add more. Optionally set it as someone’s profile portrait.'
    },
    'sheet.event': {
      title: 'Event form',
      body: 'A dated fact: type, date (approximate is fine), place and optional details. Birth and death are usually edited on the person form; this is for census, occupation, burial and the rest.'
    },
    'sheet.note': {
      title: 'Note form',
      body: 'A short text on this person. Kind is Note, Research or To do so the family can tell a fact from a reminder.'
    },
    'sheet.relation': {
      title: 'Relationship result',
      body: 'The kinship wording and a path through the tree. It only knows links that have been entered. Compare with someone else to run it again from a different starting person.'
    }
  }
};
