/**
 * Shared shell: header, nav, account sheets (Connect / Register / Reset).
 */
window.FamilyTreeUI = (function () {
  'use strict';

  var A = window.TreeAccess;
  var API = window.FamilyTreeAPI;
  var F = window.Formatters;

  var NAV = [
    { id: 'home', href: 'index.html', ico: '\uD83C\uDFE1', label: 'Home', help: 'chrome.navHome' },
    { id: 'people', href: 'people.html', ico: '\uD83D\uDC65', label: 'People', help: 'chrome.navPeople' },
    { id: 'tree', href: 'tree.html', ico: '\uD83C\uDF33', label: 'Tree', help: 'chrome.navTree' },
    { id: 'gallery', href: 'gallery.html', ico: '\uD83D\uDDBC\uFE0F', label: 'Photos', help: 'chrome.navGallery' },
    { id: 'admin', href: 'admin.html', ico: '\u2699\uFE0F', label: 'Admin', help: 'chrome.navAdmin' }
  ];

  // Pages that are only in the phone menu.
  var MORE = {
    research: { id: 'research', href: 'research.html', ico: '\uD83D\uDD0E', label: 'Research', help: 'home.research' },
    history: { id: 'history', href: 'history.html', ico: '\uD83D\uDD58', label: 'History', help: 'chrome.navHistory' },
    feedback: { id: 'feedback', href: 'feedback.html', ico: '\uD83D\uDCAC', label: 'Reports', help: 'chrome.navReports' }
  };

  // The tab each of these pages belongs to.
  var SECTION = { feedback: 'admin', history: 'admin', research: 'home' };

  var HELP_BTN =
    '<button type="button" class="app-header__btn" data-help-toggle aria-pressed="false" aria-label="Help: tap, then tap a control" title="Help">?</button>';

  // The tree from assets/icons/icon.svg, without its background.
  var LOGO =
    '<svg viewBox="84 96 344 332" aria-hidden="true"><rect x="228" y="300" width="56" height="112" rx="18" fill="#b8623a"/>' +
    '<g fill="#4f7a45"><circle cx="256" cy="210" r="98"/><circle cx="176" cy="248" r="76"/><circle cx="336" cy="248" r="76"/></g>' +
    '<circle cx="214" cy="164" r="48" fill="#68945e"/></svg>';

  var treeName = '';

  function esc(s) {
    return F.esc(s);
  }
  function $(sel, root) {
    return (root || document).querySelector(sel);
  }
  function $$(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  // Header back arrow: return to the previous view in this app; if there is
  // none (opened from a shared link, new tab), follow the link's fallback href.
  function goBack(e) {
    var ref = document.referrer;
    var sameApp = false;
    try {
      var r = new URL(ref);
      sameApp = r.origin === location.origin && r.pathname.replace(/[^/]*$/, '') === location.pathname.replace(/[^/]*$/, '');
    } catch (err) {
      sameApp = false;
    }
    if (sameApp && history.length > 1) {
      e.preventDefault();
      history.back();
    }
  }

  // The tree's front page with the share code, wherever you are. Phones offer their share menu.
  function shareAppLink(anchor) {
    var url = A.shareUrl('index.html');
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      navigator.share({ title: 'Family Tree', url: url }).catch(function (e) {
        if (!e || e.name !== 'AbortError') copyLink(url, anchor);
      });
      return;
    }
    copyLink(url, anchor);
  }

  function copyPageLink(anchor) {
    copyLink(A.shareUrl(), anchor);
  }

  function copyLink(url, anchor) {
    function done() {
      brief('Link copied', anchor);
    }
    function legacy() {
      var ta = document.createElement('textarea');
      ta.value = url;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        done();
      } catch (e) {
        brief('Could not copy the link', anchor);
      }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(legacy);
    } else legacy();
  }

  function brief(text, anchor, ms) {
    if (window.BriefMessage && BriefMessage.show) {
      BriefMessage.show(text, anchor || null, { durationMs: ms || 1400 });
      return;
    }
  }

  function renderShell(opts) {
    opts = opts || {};
    var page = document.body.dataset.page;
    var me = A.getMe();
    var signedIn = A.isSignedIn();
    // Most pages have the tree's name as the subtitle; the others pass it.
    treeName = opts.treeName || opts.subtitle || '';
    var links = NAV.map(function (n) {
      var active = n.id === (SECTION[page] || page);
      return (
        '<a href="' +
        n.href +
        '"' +
        (active ? ' class="is-active" aria-current="page"' : '') +
        ' data-help="' +
        n.help +
        '"><span class="ico" aria-hidden="true">' +
        n.ico +
        '</span><span>' +
        n.label +
        '</span></a>'
      );
    }).join('');
    var header = $('.app-header');
    if (header) {
      var chip = signedIn
        ? '<button type="button" class="me-chip" id="meChip" data-help="chrome.account" title="Signed in as ' +
          esc(me.handle) +
          '"><span class="avatar avatar--sm">' +
          esc(F.initialsFromName(me.displayName || me.handle)) +
          '</span>' +
          esc(me.displayName || me.handle) +
          '</button>'
        : '<button type="button" class="me-chip me-chip--guest" id="meChip" data-help="chrome.account">Connect</button>';
      header.innerHTML =
        (opts.landing
          ? ''
          : '<button type="button" class="menu-btn" id="menuBtn" aria-label="Menu" aria-haspopup="dialog" data-help="chrome.menu">' +
            LOGO +
            '<span class="menu-btn__mark" aria-hidden="true"><i></i><i></i><i></i></span></button>') +
        (opts.landing
          ? '<span class="app-header__btn" aria-hidden="true" style="visibility:hidden;pointer-events:none"></span>'
          : opts.back
            ? '<a class="app-header__btn" id="backBtn" href="' + esc(opts.back) + '" aria-label="Back" data-help="chrome.back">\u2190</a>'
            : '') +
        '<div class="app-header__title">' +
        esc(opts.title || 'Family tree') +
        (opts.subtitle ? '<small>' + esc(opts.subtitle) + '</small>' : '') +
        '</div>' +
        (opts.landing ? '' : '<nav class="topnav" aria-label="Main">' + links + '</nav>') +
        (opts.search !== false && !opts.landing
          ? '<a class="app-header__btn" href="people.html" aria-label="Search" data-help="chrome.search">\uD83D\uDD0D</a>'
          : '') +
        HELP_BTN +
        (opts.landing ? '' : chip);
      var chipEl = $('#meChip');
      if (chipEl) chipEl.addEventListener('click', openAccountMenu);
      var menuEl = $('#menuBtn');
      if (menuEl) menuEl.addEventListener('click', openMenu);
      var backEl = $('#backBtn');
      if (backEl) backEl.addEventListener('click', goBack);
    }
    var tab = $('.tabbar');
    if (tab) tab.innerHTML = links;
    watchTabbar();
  }

  // Phones: the full menu, from the tree logo. Built each time it opens, so it knows who is signed in.
  var wide = window.matchMedia('(min-width: 760px)');

  function menuItem(n) {
    var here = n.id === document.body.dataset.page;
    return (
      '<a class="menu__item' + (here ? ' is-active' : '') + '" href="' + n.href + '"' + (here ? ' aria-current="page"' : '') +
      ' data-help="' + n.help + '"><span class="ico" aria-hidden="true">' + n.ico + '</span>' + n.label + '</a>'
    );
  }

  function menuAction(id, ico, label, help) {
    return (
      '<button type="button" class="menu__item" id="' + id + '" data-help="' + help + '"><span class="ico" aria-hidden="true">' +
      ico + '</span>' + label + '</button>'
    );
  }

  /** Everything behind the menu can't be tapped or tabbed to while it is open. */
  function setMenuOpen(on) {
    $$('.app-header, .app-main, .tabbar, .app-credit').forEach(function (el) { el.inert = on; });
    // On <html>, not <body>: that would make body a scroll box, and the sticky header would jump.
    document.documentElement.style.overflow = on ? 'hidden' : '';
    document.body.classList.toggle('menu-open', on);
  }

  function openMenu() {
    if ($('#menu') || wide.matches) return;
    var me = A.getMe();
    var signedIn = A.isSignedIn();
    var admin = signedIn && me.role === 'admin';
    var root = document.createElement('div');
    root.className = 'menu-backdrop';
    root.id = 'menu';
    root.innerHTML =
      '<div class="menu" role="dialog" aria-modal="true" aria-label="Menu"><div class="menu__head">' +
      '<button type="button" class="menu-btn" data-close aria-label="Close menu" data-help="chrome.menu">' + LOGO + '</button>' +
      '<div class="app-header__title">' + esc(treeName || 'Family tree') + '</div>' +
      HELP_BTN +
      '<button type="button" class="app-header__btn" data-close aria-label="Close menu">\u2715</button></div>' +
      '<div class="menu__list"><nav aria-label="Pages">' +
      NAV.filter(function (n) { return n.id !== 'admin'; }).concat(MORE.research).map(menuItem).join('') +
      '</nav><h3>Do</h3>' +
      (signedIn ? menuAction('menuAdd', '\u2795', 'Add person', 'home.quickAdd') : '') +
      menuAction('menuShare', '\uD83D\uDD17', 'Share app link', 'chrome.share') +
      '<h3>Manage</h3><nav aria-label="Manage">' +
      NAV.filter(function (n) { return n.id === 'admin'; }).concat(admin ? [MORE.history, MORE.feedback] : []).map(menuItem).join('') +
      '</nav></div><div class="menu__foot">' +
      (signedIn
        ? '<button type="button" class="menu__item" id="menuAccount" data-help="chrome.account"><span class="avatar avatar--sm">' +
          esc(F.initialsFromName(me.displayName || me.handle)) +
          '</span><span class="menu__who">' + esc(me.displayName || me.handle) + '<small>Account and sign out</small></span></button>'
        : menuAction('menuAccount', '\uD83D\uDD11', 'Connect', 'chrome.account')) +
      '</div></div>';
    document.body.appendChild(root);
    setMenuOpen(true);
    root.addEventListener('click', function (e) {
      // A link closes it too, so it isn't still open when Back returns to this page.
      if (e.target === root || e.target.closest('[data-close], a')) closeMenu();
    });
    if (signedIn) {
      $('#menuAdd', root).onclick = function () {
        closeMenu();
        addPerson();
      };
    }
    $('#menuShare', root).onclick = function () { shareAppLink(this); };
    $('#menuAccount', root).onclick = function () {
      closeMenu();
      openAccountMenu();
    };
    swipeToClose($('.menu', root));
    $('[data-close]', root).focus({ preventScroll: true });
  }

  function closeMenu() {
    var root = $('#menu');
    if (!root) return;
    root.removeAttribute('id'); // so it can be opened again while this one slides away
    root.classList.add('is-closing');
    setMenuOpen(false);
    var btn = $('#menuBtn');
    if (btn) btn.focus({ preventScroll: true });
    setTimeout(function () { root.remove(); }, 200);
  }

  function swipeToClose(panel) {
    var x = null;
    function moved(e) {
      return Math.min(0, e.changedTouches[0].clientX - x);
    }
    panel.addEventListener('touchstart', function (e) {
      x = e.touches.length === 1 ? e.touches[0].clientX : null;
    }, { passive: true });
    panel.addEventListener('touchmove', function (e) {
      if (x === null) return;
      var dx = moved(e);
      panel.style.transform = dx < -10 ? 'translateX(' + dx + 'px)' : '';
    }, { passive: true });
    panel.addEventListener('touchend', function (e) {
      if (x === null) return;
      if (moved(e) < -60) closeMenu();
      else panel.style.transform = '';
      x = null;
    });
    panel.addEventListener('touchcancel', function () {
      x = null;
      panel.style.transform = '';
    });
  }

  document.addEventListener('keydown', function (e) {
    // Not when Escape is for the report dialog, or has just closed help.
    if (e.key === 'Escape' && !e.defaultPrevented && !document.body.classList.contains('feedback-open')) closeMenu();
  });
  if (wide.addEventListener) wide.addEventListener('change', closeMenu); // turned sideways: the menu is in the header

  // Phones: the tab bar slides away while reading down and returns on a small scroll up, near the top
  // and at the end of the page, where it sits above the JP logo.
  var watching = false;
  function watchTabbar() {
    var tab = $('.tabbar');
    var credit = $('.app-credit');
    if (watching || !tab || !credit) return;
    watching = true;
    var from = window.scrollY; // where the current direction started
    var last = from;
    var down = false;
    var queued = false;
    function update() {
      queued = false;
      var y = Math.max(0, window.scrollY);
      if (y !== last && y > last !== down) {
        down = y > last;
        from = last;
      }
      last = y;
      var left = document.documentElement.scrollHeight - window.innerHeight - y;
      var shown = getComputedStyle(tab).display !== 'none';
      var lift = shown ? Math.max(0, credit.offsetHeight - left) : 0;
      document.body.style.setProperty('--tabbar-lift', lift + 'px');
      if (!shown || y < 60 || left <= credit.offsetHeight + tab.offsetHeight) document.body.classList.remove('tabbar-away');
      else if (Math.abs(y - from) > 12) document.body.classList.toggle('tabbar-away', down);
    }
    function queue() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    }
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    if (window.ResizeObserver) new ResizeObserver(queue).observe(document.body);
    queue();
  }

  function openAccountMenu() {
    var me = A.getMe();
    if (!A.isSignedIn()) {
      openConnectSheet();
      return;
    }
    openSheet(
      'Signed in as ' + me.displayName,
      '<p class="muted small" data-help="chrome.account">Nickname <span class="code">' +
        esc(me.handle) +
        '</span> \u00b7 ' +
        esc(me.role) +
        '<br>Same nickname and password work on any device.</p>' +
        '<div class="btn-row" style="flex-direction:column;align-items:stretch">' +
        '<button class="btn" type="button" id="accShare" data-help="chrome.share">Share app link</button>' +
        '<button class="btn" type="button" id="accSwitch" data-help="sheet.connect">Connect as someone else</button>' +
        '<button class="btn" type="button" id="accPass" data-help="sheet.changePassword">Change password</button>' +
        '<button class="btn" type="button" id="accReset" data-help="sheet.reset">Forgot password\u2026</button>' +
        '<button class="btn btn--danger" type="button" id="accOut" data-help="chrome.account">Sign out</button></div>',
      null,
      function (root) {
        $('#accShare', root).onclick = function () { shareAppLink(this); };
        $('#accSwitch', root).onclick = function () {
          closeSheet();
          openConnectSheet();
        };
        $('#accPass', root).onclick = openChangePasswordSheet;
        $('#accReset', root).onclick = function () {
          closeSheet();
          openResetSheet(me.handle);
        };
        $('#accOut', root).onclick = function () {
          var btn = this;
          API.signOut()
            .catch(function () {
              /* revoke locally even if the request fails */
            })
            .then(function () {
              A.signOutLocal();
              closeSheet();
              brief('Signed out', btn);
              location.reload();
            });
        };
      }
    );
  }

  function openChangePasswordSheet() {
    openSheet(
      'Change password',
      '<div data-help="sheet.changePassword"><p class="muted small">This device stays connected. Any others are signed out and need the new password.</p>' +
        '<div class="field"><label for="cpNow">Current password</label><input type="password" id="cpNow" autocomplete="current-password" /></div>' +
        '<div class="field"><label for="cpNew">New password</label><input type="password" id="cpNew" autocomplete="new-password" /><span class="hint">At least 8 characters</span></div>' +
        '<div class="field"><label for="cpNew2">New password again</label><input type="password" id="cpNew2" autocomplete="new-password" /></div>' +
        '<p class="form-err small" id="cpErr"></p></div>',
      '<button class="btn" type="button" data-close>Cancel</button><button class="btn btn--primary" type="button" id="cpGo">Change password</button>',
      function (root) {
        $('#cpGo', root).onclick = function () {
          var btn = this;
          var errEl = $('#cpErr', root);
          errEl.textContent = '';
          if ($('#cpNew', root).value !== $('#cpNew2', root).value) {
            errEl.textContent = 'The new passwords do not match';
            return;
          }
          btn.disabled = true;
          WorkingIndicator.withWorking(
            API.changePassword({ currentPassword: $('#cpNow', root).value, newPassword: $('#cpNew', root).value }),
            'Saving\u2026'
          )
            .then(function () {
              closeSheet();
              brief('Password changed');
            })
            .catch(function (e) {
              errEl.textContent = e.message || 'Could not change the password';
              btn.disabled = false;
            });
        };
        focusFirstEmpty(root);
      }
    );
  }

  function focusFirstEmpty(root) {
    setTimeout(function () {
      var empty = $$('input', root).filter(function (i) { return !i.value; })[0];
      if (empty) empty.focus();
    }, 50);
  }

  // Shown when a link with a code is opened on a device where someone is already connected.
  function connectedNote(what) {
    var me = A.isSignedIn() && A.getMe();
    return me
      ? '<div class="banner">You are connected here as ' + esc(me.displayName) + '. ' + what + '</div>'
      : '';
  }

  /** From index.html?invite=\u2026 or ?reset=\u2026&handle=\u2026 (home.js has already taken them out of the address). */
  function openCodeFromLink(codes) {
    if (codes.reset) {
      openResetSheet(codes.handle, codes.reset, connectedNote('Setting a new password connects this device to the account below instead.'));
      return;
    }
    if (!codes.invite) return;
    var note = connectedNote('Registering makes a new account and connects this device to it instead. Close this if the invite is not for you.');
    WorkingIndicator.withWorking(API.previewInvite(codes.invite), 'Checking the invite\u2026').then(
      function () {
        openRegisterSheet(codes.invite, note);
      },
      function (e) {
        // Only the server can say it is no good. If it couldn't be asked, Register will find out.
        if (e.status !== 403) return openRegisterSheet(codes.invite, note);
        openSheet(
          'This invite can\u2019t be used',
          '<p>It may have been used already, cancelled, or run out. Ask whoever sent it for a new invite.</p>' +
            (A.isSignedIn() ? '' : '<p class="muted small">Already registered? Connect with your nickname and password. You can look around without either.</p>'),
          '<button class="btn" type="button" data-close>Close</button>' +
            (A.isSignedIn() ? '' : '<button class="btn btn--primary" type="button" id="invConnect" data-help="sheet.connect">Connect</button>'),
          function (root) {
            var b = $('#invConnect', root);
            if (b) b.onclick = function () { openConnectSheet(); };
          }
        );
      }
    );
  }

  function openConnectSheet(prefillHandle) {
    openSheet(
      'Connect as a contributor',
      '<div data-help="sheet.connect"><p class="muted small">Use the nickname and password you chose when you registered.</p>' +
        '<div class="field"><label for="cnHandle">Nickname</label><input type="text" id="cnHandle" autocomplete="username" placeholder="e.g. siobhan" value="' + esc(prefillHandle || '') + '" /></div>' +
        '<div class="field"><label for="cnPass">Password</label><input type="password" id="cnPass" autocomplete="current-password" /></div>' +
        '<p class="small"><a href="#" id="cnForgot" data-help="sheet.reset">Forgot password?</a> \u00b7 <a href="#" id="cnReg" data-help="sheet.register">Register with an invite</a></p>' +
        '<p class="muted small" id="cnErr"></p></div>' +
        (A.getShareCode()
          ? '<button class="btn btn--block" type="button" id="cnShare" data-help="chrome.share">Share app link</button>'
          : ''),
      '<button class="btn" type="button" data-close>Cancel</button><button class="btn btn--primary" type="button" id="cnGo">Connect</button>',
      function (root) {
        function go() {
          var errEl = $('#cnErr', root);
          errEl.textContent = '';
          var handle = $('#cnHandle', root).value;
          var password = $('#cnPass', root).value;
          $('#cnGo', root).disabled = true;
          WorkingIndicator.withWorking(API.connect({ handle: handle, password: password }), 'Connecting\u2026')
            .then(function (data) {
              A.setSession(data.sessionToken, data.contributor);
              closeSheet();
              location.reload();
            })
            .catch(function (e) {
              errEl.textContent = e.message || 'Could not connect';
              $('#cnGo', root).disabled = false;
            });
        }
        if ($('#cnShare', root)) $('#cnShare', root).onclick = function () { shareAppLink(this); };
        $('#cnGo', root).onclick = go;
        $('#cnPass', root).addEventListener('keydown', function (e) {
          if (e.key === 'Enter') go();
        });
        $('#cnForgot', root).onclick = function (e) {
          e.preventDefault();
          closeSheet();
          openResetSheet($('#cnHandle', root).value);
        };
        $('#cnReg', root).onclick = function (e) {
          e.preventDefault();
          closeSheet();
          openRegisterSheet();
        };
        focusFirstEmpty(root);
      }
    );
  }

  function openRegisterSheet(code, noteHtml) {
    openSheet(
      'Register as a contributor',
      (noteHtml || '') +
        '<div data-help="sheet.register"><p class="muted small">You need a one-time invite from an admin. It cannot be reused. After this, Connect with your nickname and password on any device.</p>' +
        '<div class="field"><label for="rgInvite">Invite code</label><input type="text" id="rgInvite" placeholder="e.g. N8KQ2M" autocomplete="off" data-feedback-skip value="' + esc(code || '') + '" /></div>' +
        '<div class="field-row"><div class="field"><label for="rgHandle">Nickname</label><input type="text" id="rgHandle" placeholder="letters, no spaces" autocomplete="username" /></div>' +
        '<div class="field"><label for="rgName">Display name</label><input type="text" id="rgName" placeholder="Shown on edits" /></div></div>' +
        '<div class="field-row"><div class="field"><label for="rgPass">Password</label><input type="password" id="rgPass" autocomplete="new-password" /></div>' +
        '<div class="field"><label for="rgPass2">Confirm</label><input type="password" id="rgPass2" autocomplete="new-password" /></div></div>' +
        '<p class="muted small" id="rgErr"></p></div>',
      '<button class="btn" type="button" data-close>Cancel</button><button class="btn btn--primary" type="button" id="rgGo">Register</button>',
      function (root) {
        $('#rgGo', root).onclick = function () {
          var errEl = $('#rgErr', root);
          errEl.textContent = '';
          if ($('#rgPass', root).value !== $('#rgPass2', root).value) {
            errEl.textContent = 'Passwords do not match';
            return;
          }
          $('#rgGo', root).disabled = true;
          WorkingIndicator.withWorking(
            API.register({
              inviteCode: $('#rgInvite', root).value,
              handle: $('#rgHandle', root).value,
              displayName: $('#rgName', root).value,
              password: $('#rgPass', root).value
            }),
            'Registering\u2026'
          )
            .then(function (data) {
              A.setSession(data.sessionToken, data.contributor);
              closeSheet();
              location.reload();
            })
            .catch(function (e) {
              errEl.textContent = e.message || 'Could not register';
              $('#rgGo', root).disabled = false;
            });
        };
        focusFirstEmpty(root);
      }
    );
  }

  function openResetSheet(prefillHandle, code, noteHtml) {
    openSheet(
      'Reset password',
      (noteHtml || '') +
        '<div data-help="sheet.reset"><p class="muted small">The original invite cannot reset a password. Ask an admin to issue a <strong>reset code</strong> (one use, 24 hours). Then enter it here.</p>' +
        '<div class="field"><label for="rsHandle">Nickname</label><input type="text" id="rsHandle" value="' +
        esc(prefillHandle || '') +
        '" autocomplete="username" /></div>' +
        '<div class="field"><label for="rsCode">Reset code</label><input type="text" id="rsCode" placeholder="from an admin" autocomplete="off" data-feedback-skip value="' + esc(code || '') + '" /></div>' +
        '<div class="field"><label for="rsPass">New password</label><input type="password" id="rsPass" autocomplete="new-password" /></div>' +
        '<p class="muted small" id="rsErr"></p></div>',
      '<button class="btn" type="button" data-close>Cancel</button><button class="btn btn--primary" type="button" id="rsGo">Set new password</button>',
      function (root) {
        $('#rsGo', root).onclick = function () {
          var errEl = $('#rsErr', root);
          errEl.textContent = '';
          $('#rsGo', root).disabled = true;
          var handle = $('#rsHandle', root).value;
          var password = $('#rsPass', root).value;
          WorkingIndicator.withWorking(
            API.resetPassword({ handle: handle, resetCode: $('#rsCode', root).value, newPassword: password })
              .then(function () {
                A.signOutLocal();
                // The new password is set. If this connect fails, they can do it themselves.
                return API.connect({ handle: handle, password: password }).catch(function () { return null; });
              }),
            'Saving\u2026'
          )
            .then(function (data) {
              if (!data) {
                openConnectSheet(handle);
                brief('Password changed \u2013 Connect with the new one');
                return;
              }
              A.setSession(data.sessionToken, data.contributor);
              closeSheet();
              location.reload();
            })
            .catch(function (e) {
              errEl.textContent = e.message || 'Could not reset password';
              $('#rsGo', root).disabled = false;
            });
        };
        focusFirstEmpty(root);
      }
    );
  }

  function requireContributor(thenFn) {
    if (A.isSignedIn()) {
      if (thenFn) thenFn();
      return true;
    }
    openSheet(
      'Connect to edit',
      '<p data-help="sheet.connect">Anyone with the family link can look around. To add or change people, photos or notes, connect as a contributor.</p>' +
        '<div class="btn-row" style="flex-direction:column;align-items:stretch">' +
        '<button class="btn btn--primary" type="button" id="needIn" data-help="sheet.connect">Connect</button>' +
        '<button class="btn" type="button" id="needReg" data-help="sheet.register">Register with an invite</button></div>',
      null,
      function (root) {
        $('#needIn', root).onclick = function () {
          closeSheet();
          openConnectSheet();
        };
        $('#needReg', root).onclick = function () {
          closeSheet();
          openRegisterSheet();
        };
      }
    );
    return false;
  }

  var lastSheet = null;

  /**
   * opts.keepOpen: a tap outside doesn't close it (for things that are shown only once).
   * opts.onClose: called once, however it closes.
   */
  function openSheet(title, bodyHtml, footHtml, onReady, opts) {
    opts = opts || {};
    closeSheet();
    var root = document.createElement('div');
    root.className = 'sheet-backdrop';
    root.id = 'sheet';
    root.innerHTML =
      '<div class="sheet" role="dialog" aria-modal="true" data-help="sheet.dialog"><div class="sheet__grab"></div>' +
      '<div class="sheet__head"><h2>' +
      esc(title) +
      '</h2><span class="btn-row"><button class="btn btn--icon" type="button" data-help-toggle aria-pressed="false" aria-label="Help: tap, then tap a control" title="Help">?</button><button class="btn btn--icon" type="button" data-close aria-label="Close">\u2715</button></span></div>' +
      '<div class="sheet__body">' +
      bodyHtml +
      '</div>' +
      (footHtml ? '<div class="sheet__foot">' + footHtml + '</div>' : '') +
      '</div>';
    document.body.appendChild(root);
    root.addEventListener('click', function (e) {
      if ((e.target === root && !opts.keepOpen) || e.target.closest('[data-close]')) closeSheet();
    });
    root.onSheetClose = opts.onClose || null;
    document.body.style.overflow = 'hidden';
    if (onReady) onReady(root);
    return root;
  }
  function closeSheet() {
    var ex = $('#sheet');
    document.body.style.overflow = '';
    if (!ex) return;
    ex.remove();
    lastSheet = ex;
    var done = ex.onSheetClose;
    ex.onSheetClose = null;
    if (done) done();
  }

  // The sheet's buttons stick to its bottom edge, so scrollIntoView can leave the last lines behind them.
  function scrollToEnd(root) {
    var s = $('.sheet', root);
    s.scrollTop = s.scrollHeight;
  }

  /** A form's save failed after it closed: bring it back as it was, with the reason, so nothing typed is lost. */
  function saveFailed(e) {
    if (e && e.afterSave) {
      brief('Saved, but the page could not be refreshed');
      return;
    }
    var text = (e && e.message) || 'Could not save';
    if (!lastSheet || $('#sheet')) {
      brief(text);
      return;
    }
    document.body.appendChild(lastSheet);
    document.body.style.overflow = 'hidden';
    var err = $('.js-save-err', lastSheet);
    if (!err) {
      err = document.createElement('p');
      err.className = 'form-err small js-save-err';
      err.setAttribute('role', 'alert');
      $('.sheet__body', lastSheet).appendChild(err);
    }
    err.textContent = 'Not saved: ' + text;
    scrollToEnd(lastSheet);
  }

  function avatar(p, size) {
    var cls = 'avatar avatar--' + ((p && p.sex) || 'U') + (size ? ' avatar--' + size : '');
    if (p && p.thumbUrl) {
      return '<span class="' + cls + ' avatar--img" style="background-image:url(\'' + esc(p.thumbUrl) + '\')" aria-hidden="true"></span>';
    }
    return '<span class="' + cls + '" aria-hidden="true">' + esc(F.initialsOf(p)) + '</span>';
  }

  function personRow(p, opts) {
    opts = opts || {};
    var meta = opts.meta != null ? opts.meta : F.lifespan(p) + (p.birthPlaceShort ? ' \u00b7 ' + p.birthPlaceShort : '');
    return (
      '<a class="person-row" data-help="chrome.personRow" href="person.html?id=' +
      esc(p.id) +
      '">' +
      avatar(p) +
      '<span class="person-row__body"><span class="person-row__name">' +
      esc(F.fullName(p)) +
      '</span><span class="person-row__meta">' +
      esc(meta) +
      '</span></span>' +
      (opts.tag ? '<span class="person-row__tag">' + esc(opts.tag) + '</span>' : '') +
      '<span class="person-row__chev">\u203A</span></a>'
    );
  }

  function bindSeg(root, onChange) {
    $$('button', root).forEach(function (b) {
      b.addEventListener('click', function () {
        $$('button', root).forEach(function (x) {
          x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
        });
        if (onChange) onChange(b.dataset.value, b);
      });
    });
  }
  function segValue(root) {
    var b = $('button[aria-pressed="true"]', root);
    return b ? b.dataset.value : null;
  }

  function personPayloadFromForm(root, extra) {
    var sw = $('#fLiving', root);
    var living = sw ? sw.getAttribute('aria-checked') === 'true' : true;
    var birthText = $('#fBirth', root) ? $('#fBirth', root).value.trim() : '';
    var birthPlace = $('#fBirthPlace', root) ? $('#fBirthPlace', root).value.trim() : '';
    var deathText = $('#fDeath', root) ? $('#fDeath', root).value.trim() : '';
    var deathPlace = $('#fDeathPlace', root) ? $('#fDeathPlace', root).value.trim() : '';
    var payload = {
      person: {
        givenNames: $('#fGiven', root).value.trim(),
        surname: $('#fSurname', root).value.trim(),
        birthSurname: $('#fBirthSurname', root) ? $('#fBirthSurname', root).value.trim() : '',
        nickname: $('#fNick', root) ? $('#fNick', root).value.trim() : '',
        sex: segValue($('#fSex', root)),
        living: living
      },
      birth: birthText || birthPlace ? { dateText: birthText, placeText: birthPlace } : null,
      death: !living && (deathText || deathPlace) ? { dateText: deathText, placeText: deathPlace } : null
    };
    if (extra) Object.keys(extra).forEach(function (k) {
      payload[k] = extra[k];
    });
    return payload;
  }

  function openPersonForm(cfg) {
    if (!requireContributor()) return;
    cfg = cfg || {};
    var v = cfg.values || {};
    var sex = v.sex || cfg.defaultSex || 'U';
    var living = v.living != null ? v.living : true;
    var body =
      (cfg.intro ? '<p class="muted small">' + esc(cfg.intro) + '</p>' : '') +
      '<div data-help="sheet.personForm"><div class="field-row">' +
      '<div class="field"><label>Given names</label><input type="text" id="fGiven" autocomplete="off" placeholder="e.g. Mary Josephine" value="' +
      esc(v.given || v.givenNames || '') +
      '" /></div>' +
      '<div class="field"><label>Surname</label><input type="text" id="fSurname" autocomplete="off" value="' +
      esc(v.surname || cfg.defaultSurname || '') +
      '" /></div></div>' +
      '<div class="field-row">' +
      '<div class="field"><label>Birth surname</label><input type="text" id="fBirthSurname" value="' +
      esc(v.birthSurname || '') +
      '" /></div>' +
      '<div class="field"><label>Nickname</label><input type="text" id="fNick" value="' +
      esc(v.nickname || '') +
      '" /></div></div>' +
      '<div class="field" data-help="sheet.sex"><label>Sex</label><div class="seg seg--block" id="fSex">' +
      '<button type="button" data-value="M" aria-pressed="' +
      (sex === 'M') +
      '">Male</button>' +
      '<button type="button" data-value="F" aria-pressed="' +
      (sex === 'F') +
      '">Female</button>' +
      '<button type="button" data-value="U" aria-pressed="' +
      (sex === 'U') +
      '">Unknown</button></div></div>' +
      '<div class="field-row">' +
      '<div class="field" data-help="sheet.dates"><label>Birth date</label><input type="text" id="fBirth" placeholder="e.g. abt 1842, Q2 1864" value="' +
      esc(v.birth || v.birthDateText || '') +
      '" /><span class="hint">Approximate is fine: abt, bef, aft, 1850–1855</span></div>' +
      '<div class="field"><label>Birth place</label><input type="text" id="fBirthPlace" placeholder="Townland, county" value="' +
      esc(v.birthPlace || v.birthPlaceShort || '') +
      '" /></div></div>' +
      '<div class="toggle" data-help="sheet.living"><div><strong>Living</strong><div class="hint muted small">Living people are only shown to family with the link</div></div>' +
      '<button type="button" class="switch" id="fLiving" role="switch" aria-checked="' +
      living +
      '"></button></div>' +
      '<div id="deathFields" class="' +
      (living ? 'hidden' : '') +
      '"><div class="field-row">' +
      '<div class="field" data-help="sheet.dates"><label>Death date</label><input type="text" id="fDeath" placeholder="e.g. 14 Mar 1931" value="' +
      esc(v.death || v.deathDateText || '') +
      '" /></div>' +
      '<div class="field"><label>Death place</label><input type="text" id="fDeathPlace" value="' +
      esc(v.deathPlace || v.deathPlaceShort || '') +
      '" /></div></div></div>' +
      '</div>' +
      (cfg.extraHtml || '');
    openSheet(
      cfg.title || 'Add a person',
      body,
      '<button class="btn" type="button" data-close>Cancel</button><button class="btn btn--primary" type="button" id="fSave">' +
        esc(cfg.saveLabel || 'Save') +
        '</button>',
      function (root) {
        $$('.seg', root).forEach(function (seg) {
          bindSeg(seg);
        });
        var sw = $('#fLiving', root);
        sw.addEventListener('click', function () {
          var on = sw.getAttribute('aria-checked') !== 'true';
          sw.setAttribute('aria-checked', String(on));
          $('#deathFields', root).classList.toggle('hidden', on);
        });
        setTimeout(function () {
          $('#fGiven', root).focus();
        }, 50);
        $('#fSave', root).onclick = function () {
          var given = $('#fGiven', root).value.trim();
          if (!given) {
            brief('Given name is needed', $('#fGiven', root));
            return;
          }
          var payload = personPayloadFromForm(root);
          if (cfg.collectExtra) cfg.collectExtra(root, payload);
          var btn = this;
          var asked = JSON.stringify([payload.person, payload.birth, payload.death]);
          function save() {
            closeSheet();
            cfg.onSave(payload);
          }
          // A new person: say so first if they may be in the tree already. Tapping again adds them.
          if (cfg.editing || asked === btn.dataset.asked) return save();
          btn.disabled = true;
          WorkingIndicator.withWorking(API.findMatches({ person: payload.person, birth: payload.birth, death: payload.death }), 'Checking\u2026').then(
            function (data) {
              btn.disabled = false;
              if ($('#sheet') !== root) return;
              var list = (data && data.matches) || [];
              if (!list.length) return save();
              btn.dataset.asked = asked;
              btn.textContent = 'Add anyway';
              showMatches(root, list);
            },
            function () {
              // The check is a help, not a gate.
              if ($('#sheet') === root) save();
            }
          );
        };
      }
    );
  }

  /** Add someone not connected to anyone yet, then open their profile. name: what to fill in to start with. */
  function addPerson(name) {
    var parts = (name || '').split(/\s+/).filter(Boolean);
    openPersonForm({
      title: 'Add a person',
      intro: 'Not connected to anyone yet \u2013 you can add parents, partners and children from their profile.',
      values: parts.length
        ? { given: parts.slice(0, -1).join(' ') || parts[0], surname: parts.length > 1 ? parts[parts.length - 1] : '' }
        : null,
      onSave: function (payload) {
        WorkingIndicator.withWorking(API.createPerson(payload), 'Saving\u2026')
          .then(function (data) {
            location.href = 'person.html?id=' + data.person.id + '&new=1';
          })
          .catch(saveFailed);
      }
    });
  }

  function showMatches(root, list) {
    var box = $('.js-matches', root);
    if (!box) {
      box = document.createElement('div');
      box.className = 'matches js-matches';
      box.setAttribute('data-help', 'sheet.matches');
      box.setAttribute('role', 'alert');
      $('.sheet__body', root).appendChild(box);
    }
    box.innerHTML =
      '<strong>Already in the tree?</strong><p class="small">If ' +
      (list.length === 1 ? 'this is the same person' : 'one of these is the same person') +
      ', cancel and use that record instead.</p>' +
      list.map(function (p) {
        return personRow(p).replace('<a ', '<a target="_blank" ');
      }).join('');
    scrollToEnd(root);
  }

  function openPersonPicker(title, onPick, excludeId) {
    openSheet(
      title,
      '<div data-help="sheet.picker"><div class="search"><span class="ico">\uD83D\uDD0D</span><input type="search" id="pkQ" placeholder="Search by name or year" autocomplete="off" /></div><div id="pkList" style="margin-top:.6rem"></div></div>',
      null,
      function (root) {
        var list = $('#pkList', root);
        function render(q) {
          API.listPersons({ q: q, limit: 40 })
            .then(function (data) {
              var res = ((data && data.persons) || []).filter(function (p) {
                return p.id !== excludeId;
              });
              list.innerHTML = res.length
                ? res
                    .map(function (p) {
                      return personRow(p).replace(
                        'href="person.html?id=' + p.id + '"',
                        'href="#" data-pick="' + p.id + '"'
                      );
                    })
                    .join('')
                : '<p class="empty">No one matches.</p>';
            })
            .catch(function (e) {
              list.innerHTML = '<p class="empty">' + esc(e.message) + '</p>';
            });
        }
        render('');
        $('#pkQ', root).addEventListener('input', function (e) {
          render(e.target.value);
        });
        list.addEventListener('click', function (e) {
          var a = e.target.closest('[data-pick]');
          if (!a) return;
          e.preventDefault();
          var id = a.getAttribute('data-pick');
          closeSheet();
          API.getPerson(id)
            .then(function (data) {
              onPick(data.person);
            })
            .catch(function () {
              onPick({ id: id });
            });
        });
        setTimeout(function () {
          $('#pkQ', root).focus();
        }, 50);
      }
    );
  }

  function chooseNewOrExisting(title, onNew, onExisting) {
    openSheet(
      title,
      '<div class="btn-row" style="flex-direction:column;align-items:stretch" data-help="sheet.choose">' +
        '<button class="btn btn--primary" type="button" id="chNew">\u2795 Create a new person</button>' +
        '<button class="btn" type="button" id="chExisting">\uD83D\uDD0E Choose someone already in the tree</button></div>',
      null,
      function (root) {
        $('#chNew', root).onclick = function () {
          closeSheet();
          onNew();
        };
        $('#chExisting', root).onclick = function () {
          closeSheet();
          onExisting();
        };
      }
    );
  }

  // Tells listeners (the feedback report button) that the signed-in contributor or their role is now known.
  function accountChanged() {
    try {
      window.dispatchEvent(new Event('familytree-account-change'));
    } catch (e) {
      /* very old browsers: the button keeps its first check */
    }
  }

  function refreshMe() {
    if (!A.isSignedIn()) return Promise.resolve(null);
    return API.whoAmI()
      .then(function (me) {
        A.setSession(A.getSessionToken(), me);
        accountChanged();
        return me;
      })
      .catch(function (e) {
        if (e.status === 403) {
          A.signOutLocal();
          accountChanged();
        }
        return null;
      });
  }

  return {
    $: $,
    $$: $$,
    esc: esc,
    brief: brief,
    copyPageLink: copyPageLink,
    renderShell: renderShell,
    openConnectSheet: openConnectSheet,
    openRegisterSheet: openRegisterSheet,
    openResetSheet: openResetSheet,
    openAccountMenu: openAccountMenu,
    requireContributor: requireContributor,
    openSheet: openSheet,
    closeSheet: closeSheet,
    saveFailed: saveFailed,
    openCodeFromLink: openCodeFromLink,
    refreshMe: refreshMe,
    avatar: avatar,
    personRow: personRow,
    bindSeg: bindSeg,
    segValue: segValue,
    openPersonForm: openPersonForm,
    addPerson: addPerson,
    openPersonPicker: openPersonPicker,
    chooseNewOrExisting: chooseNewOrExisting,
    confirm: function (title, message, label, onYes) {
      if (window.ConfirmDialog) ConfirmDialog.show(title, message, label, onYes);
    }
  };
})();
