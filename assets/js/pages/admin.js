window.FamilyTreeAdmin = (function () {
  'use strict';

  function $(sel, root) {
    return (root || document).querySelector(sel);
  }

  function init() {
    var A = window.TreeAccess;
    var API = window.FamilyTreeAPI;
    var U = window.FamilyTreeUI;
    var F = window.Formatters;
    var shell;
    A.captureShareCode();
    if (!A.getShareCode()) {
      location.replace('index.html');
      return;
    }
    API.lookupTree(A.getShareCode())
      .then(function (tree) {
        return U.refreshMe().then(function (me) {
          shell = function () {
            U.renderShell({ title: 'Admin', subtitle: tree.name });
          };
          shell();
          render(tree, me);
        });
      })
      .catch(function () {
        location.replace('index.html');
      });

    function render(tree, me) {
      var main = $('.app-main');
      if (!me) {
        main.innerHTML =
          '<section class="card"><h2>Admin</h2><p>Connect as a contributor first. The first person to register with the bootstrap invite is an admin. Others can enter the admin code to be promoted.</p>' +
          '<div class="btn-row"><button class="btn btn--primary" type="button" id="admConnect" data-help="admin.connect">Connect</button>' +
          '<button class="btn" type="button" id="admReg" data-help="admin.register">Register with an invite</button></div></section>';
        $('#admConnect').onclick = function () {
          U.openConnectSheet();
        };
        $('#admReg').onclick = function () {
          U.openRegisterSheet();
        };
        return;
      }
      if (me.role !== 'admin') {
        main.innerHTML =
          '<section class="card"><h2>Unlock admin</h2>' +
          '<p class="muted small">Signed in as <span class="code">' +
          U.esc(me.handle) +
          '</span>. Enter the tree admin code to unlock this page for your account.</p>' +
          '<div class="field" data-help="admin.unlock"><label for="adminCode">Admin code</label><input type="text" id="adminCode" autocomplete="off" data-feedback-skip /></div>' +
          '<p class="muted small" id="admErr"></p>' +
          '<button class="btn btn--primary" type="button" id="admUnlock" data-help="admin.unlock">Unlock</button></section>';
        $('#admUnlock').onclick = function () {
          var err = $('#admErr');
          err.textContent = '';
          WorkingIndicator.withWorking(
            API.unlockAdmin($('#adminCode').value)
              .then(function () {
                return U.refreshMe();
              }),
            'Unlocking\u2026'
          )
            .then(function (next) {
              render(tree, next);
            })
            .catch(function (e) {
              err.textContent = e.message || 'Could not unlock';
            });
        };
        return;
      }
      main.innerHTML =
        '<div class="two-col">' +
        '<section class="card" data-help="admin.tree"><div class="card__head"><h2>Tree</h2>' +
        '<button class="btn btn--sm" type="button" id="treeEdit" data-help="admin.settings">Settings</button></div>' +
        '<div class="kv"><div class="kv__k">Name</div><div class="kv__v" id="treeName">' +
        U.esc(tree.name) +
        '</div></div>' +
        '<div class="kv"><div class="kv__k">Share code</div><div><span class="code" id="shareCode">' +
        U.esc(A.getShareCode()) +
        '</span></div></div>' +
        '<div class="btn-row" style="margin-top:.6rem"><button class="btn btn--sm" type="button" id="newShare" data-help="admin.newShare">New share code</button>' +
        '<button class="btn btn--sm" type="button" id="newAdmin" data-help="admin.newAdmin">New admin code</button></div></section>' +
        '<section class="card" data-help="admin.history"><div class="card__head"><h2>History</h2>' +
        '<a class="btn btn--sm" href="history.html">Open history</a></div>' +
        '<p class="muted small">Every change to the tree, with Undo, and deleted items to restore or delete forever.</p></section>' +
        '</div>' +
        '<section class="card" data-help="admin.contributors"><div class="card__head"><h2>Contributors</h2></div><div id="conList"><p class="empty">Loading\u2026</p></div></section>' +
        '<div class="two-col">' +
        '<section class="card" data-help="admin.invite"><div class="card__head"><h2>Invite someone</h2></div>' +
        '<p class="muted small">Makes a register code that works once, for 30 days, with a message to send.</p>' +
        '<div class="field"><label for="invLabel">Label (optional)</label><input type="text" id="invLabel" placeholder="e.g. for Siobh\u00e1n" /></div>' +
        '<p class="form-err small" id="invErr"></p>' +
        '<button class="btn btn--primary" type="button" id="invGo">Make an invite</button></section>' +
        '<section class="card" data-help="admin.invites"><div class="card__head"><h2>Pending invites</h2></div><div id="invList"><p class="empty">Loading\u2026</p></div></section>' +
        '</div>' +
        '<div class="two-col">' +
        '<section class="card" data-help="admin.feedback"><div class="card__head"><h2>Bug and idea reports</h2>' +
        '<a class="btn btn--sm" href="feedback.html">Open reports</a></div>' +
        '<p class="muted small">Reports sent with the report button (bottom left) and their status. Only admins can send them for now.</p></section>' +
        '<section class="card" data-help="admin.storage"><div class="card__head"><h2>Storage</h2></div>' +
        '<div id="storageBox"><p class="empty">Loading\u2026</p></div></section>' +
        '</div>';

      function fmtBytes(n) {
        n = Number(n) || 0;
        if (n < 1024) return n + ' B';
        if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
        if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + ' MB';
        return (n / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
      }
      API.storageUsage()
        .then(function (usage) {
          var bytes = Number(usage.bytes) || 0;
          var appBytes = usage.appBytes != null ? Number(usage.appBytes) || 0 : bytes;
          var quota = Number(usage.quotaBytes) || 100 * 1024 * 1024;
          var pct = Math.max(appBytes ? 1 : 0, Math.min(100, (appBytes / quota) * 100));
          $('#storageBox').innerHTML =
            '<div class="small">' +
            fmtBytes(appBytes) +
            ' of ' +
            fmtBytes(quota) +
            ' used (' +
            Math.round((appBytes / quota) * 100) +
            '%) \u00b7 this tree: ' +
            fmtBytes(bytes) +
            ' in ' +
            (usage.count || 0) +
            ' file' +
            (usage.count === 1 ? '' : 's') +
            '</div><div class="bar"><span style="width:' +
            pct.toFixed(2) +
            '%"></span></div>' +
            '<p class="muted small">' +
            U.esc(usage.note || "Measured against this app's 100 MB limit.") +
            '</p>';
        })
        .catch(function (e) {
          $('#storageBox').innerHTML = '<p class="empty">' + U.esc(e.message) + '</p>';
        });

      var people = [];

      function busy(request, label, done) {
        return WorkingIndicator.withWorking(request, label)
          .then(function (r) {
            if (done) U.brief(done);
            return r;
          })
          .catch(function (e) {
            U.brief(e.message, null, 3000);
          });
      }

      function loadContributors() {
        return API.listContributors()
          .then(function (data) {
            people = data.contributors || [];
            $('#conList').innerHTML = people
              .map(function (c) {
                return (
                  '<button type="button" class="person-row' + (c.disabled ? ' is-off' : '') + '" data-help="admin.contributor" data-con="' + U.esc(c.id) + '">' +
                  '<span class="avatar">' + U.esc(F.initialsFromName(c.displayName)) + '</span>' +
                  '<span class="person-row__body"><span class="person-row__name">' + U.esc(c.displayName) + (c.id === me.id ? ' (you)' : '') + '</span>' +
                  '<span class="person-row__meta">' + U.esc(c.handle) + ' \u00b7 ' + (c.lastSeenAt ? 'seen ' + U.esc(F.relativeTime(c.lastSeenAt)) : 'not seen yet') + '</span></span>' +
                  (c.disabled ? '<span class="chip">Disabled</span>' : c.role === 'admin' ? '<span class="chip chip--living">Admin</span>' : '') +
                  '<span class="person-row__chev">\u203A</span></button>'
                );
              })
              .join('');
          })
          .catch(function (e) {
            $('#conList').innerHTML = '<p class="empty">' + U.esc(e.message) + '</p>';
          });
      }

      function openContributor(c) {
        var self = c.id === me.id;
        var admins = people.filter(function (x) { return x.role === 'admin' && !x.disabled; }).length;
        var why = self ? (admins < 2 ? 'You are the only admin, so your role and access can\u2019t change.' : 'Another admin can change your role or access.') : '';
        function act(id, label, help, danger) {
          return '<button class="btn' + (danger ? ' btn--danger' : '') + '" type="button" id="' + id + '" data-help="' + help + '">' + label + '</button>';
        }
        U.openSheet(
          c.displayName,
          '<p class="muted small">Nickname <span class="code">' + U.esc(c.handle) + '</span> \u00b7 ' + (c.disabled ? 'disabled' : U.esc(c.role)) +
            '<br>' + (c.lastSeenAt ? 'Last seen ' + U.esc(F.relativeTime(c.lastSeenAt)) : 'Not seen yet') +
            ' \u00b7 signed in on ' + c.sessions + ' device' + (c.sessions === 1 ? '' : 's') + '</p>' +
            '<div class="field" data-help="admin.rename"><label for="coName">Display name</label><div class="copy-row"><input type="text" id="coName" maxlength="80" value="' + U.esc(c.displayName) + '" />' +
            '<button class="btn btn--sm" type="button" id="coRename">Rename</button></div></div>' +
            '<div class="btn-row" style="flex-direction:column;align-items:stretch">' +
            (c.disabled ? '' : act('coReset', 'Make reset code', 'admin.resetCode')) +
            (c.disabled || self ? '' : act('coRole', c.role === 'admin' ? 'Remove admin' : 'Make admin', 'admin.role')) +
            (c.sessions ? act('coOut', self ? 'Sign out my other devices' : 'Sign out everywhere', 'admin.signOutAll') : '') +
            (self ? '' : c.disabled ? act('coAble', 'Enable', 'admin.disable') : act('coAble', 'Disable', 'admin.disable', true)) +
            '</div>' + (why ? '<p class="muted small" style="margin-top:.6rem">' + why + '</p>' : ''),
          null,
          function (root) {
            function on(id, fn) {
              var b = U.$('#' + id, root);
              if (b) b.onclick = fn;
            }
            function change(patch, done) {
              U.closeSheet();
              return busy(API.updateContributor(Object.assign({ id: c.id }, patch)).then(function () {
                return Promise.all([loadContributors(), loadInvites()]);
              }), 'Saving\u2026', done);
            }
            on('coRename', function () {
              var name = U.$('#coName', root).value.trim();
              if (!name) return U.brief('Enter a name', this);
              change({ displayName: name }, 'Renamed').then(function () {
                if (self) U.refreshMe().then(function () { shell(); });
              });
            });
            on('coReset', function () {
              U.confirm('Make a reset code for ' + c.displayName + '?', 'It lets them choose a new password, once, in the next 24 hours. Their current password works until then. Setting a new one signs them out on their other devices.', 'Make code', function () {
                busy(API.issueInvite({ purpose: 'reset', contributorId: c.id }), 'Making the code\u2026').then(function (r) {
                  if (!r) return;
                  CodeSheet.reset(tree.name, r);
                  loadInvites();
                });
              });
            });
            on('coRole', function () {
              if (c.role === 'admin') {
                U.confirm('Remove ' + c.displayName + ' as an admin?', 'They can still add and edit. If they know the admin code they can make themselves an admin again, so make a new one too.', 'Remove admin', function () {
                  change({ role: 'contributor' }, 'No longer an admin');
                });
              } else {
                U.confirm('Make ' + c.displayName + ' an admin?', 'They will be able to invite people, manage contributors, undo changes, merge and delete forever.', 'Make admin', function () {
                  change({ role: 'admin' }, 'Now an admin');
                });
              }
            });
            on('coOut', function () {
              U.confirm(self ? 'Sign out your other devices?' : 'Sign ' + c.displayName + ' out everywhere?', self ? 'This device stays connected.' : 'They can connect again with their nickname and password.', 'Sign out', function () {
                busy(API.revokeSessions(c.id).then(loadContributors), 'Signing out\u2026', 'Signed out');
              });
            });
            on('coAble', function () {
              if (c.disabled) return change({ disabled: false }, 'Enabled \u2013 they need to connect again');
              U.confirm('Disable ' + c.displayName + '?', 'They are signed out and can\u2019t connect or edit, and unused invites they made stop working. Their edits stay. They can still view the tree with the family link; only a new share code stops that.', 'Disable', function () {
                change({ disabled: true }, 'Disabled');
              });
            });
          }
        );
      }

      function loadInvites() {
        return API.listInvites()
          .then(function (data) {
            var list = (data && data.invites) || [];
            var el = $('#invList');
            if (!list.length) {
              el.innerHTML = '<p class="empty">None pending.</p>';
              return;
            }
            el.innerHTML = list
              .map(function (inv) {
                return (
                  '<div class="contrib"><div class="contrib__body"><strong>' +
                  (inv.purpose === 'reset' ? 'Reset code for ' + U.esc(inv.for_name || 'someone') : 'Invite' + (inv.label ? ': ' + U.esc(inv.label) : '')) +
                  '</strong><div class="muted small">' +
                  (inv.created_by_name ? 'Made by ' + U.esc(inv.created_by_name) + ' \u00b7 ' : '') +
                  'until ' + U.esc(inv.expires_at ? new Date(inv.expires_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '') +
                  '</div></div><button class="btn btn--sm" type="button" data-help="admin.cancelInvite" data-cancel="' + U.esc(inv.id) + '">Cancel</button></div>'
                );
              })
              .join('');
          })
          .catch(function (e) {
            $('#invList').innerHTML = '<p class="empty">' + U.esc(e.message) + '</p>';
          });
      }

      function openSettings(s) {
        function read(root) {
          s.name = U.$('#tsName', root).value.trim();
          s.livingAgeLimit = U.$('#tsAge', root).value.trim();
        }
        U.openSheet(
          'Tree settings',
          '<div data-help="admin.settings"><div class="field"><label for="tsName">Tree name</label><input type="text" id="tsName" maxlength="80" value="' + U.esc(s.name) + '" /></div>' +
            '<div class="field"><label>Starting person</label><div class="copy-row"><button class="btn" type="button" id="tsHome">' + U.esc(s.homeName || 'Choose someone') + '</button>' +
            (s.homePersonId ? '<button class="btn btn--sm" type="button" id="tsClear">Clear</button>' : '') + '</div>' +
            '<span class="hint">Charts open on this person, unless you have chosen \u201cThis is me\u201d</span></div>' +
            '<div class="field"><label for="tsAge">Assume someone has died after this many years</label><input type="text" inputmode="numeric" id="tsAge" value="' + U.esc(s.livingAgeLimit) + '" />' +
            '<span class="hint">For people with no death recorded. 80 to 130; 110 is usual</span></div>' +
            '<p class="form-err small" id="tsErr"></p></div>',
          '<button class="btn" type="button" data-close>Cancel</button><button class="btn btn--primary" type="button" id="tsSave">Save</button>',
          function (root) {
            U.$('#tsHome', root).onclick = function () {
              read(root);
              U.openPersonPicker('Starting person', function (x) {
                s.homePersonId = x.id;
                s.homeName = F.fullName(x);
                openSettings(s);
              });
            };
            var clear = U.$('#tsClear', root);
            if (clear) {
              clear.onclick = function () {
                read(root);
                s.homePersonId = null;
                s.homeName = '';
                openSettings(s);
              };
            }
            U.$('#tsSave', root).onclick = function () {
              read(root);
              U.$('#tsErr', root).textContent = '';
              WorkingIndicator.withWorking(API.updateTreeSettings({ name: s.name, homePersonId: s.homePersonId, livingAgeLimit: Number(s.livingAgeLimit) }), 'Saving\u2026')
                .then(function (r) {
                  tree.name = r.name;
                  $('#treeName').textContent = r.name;
                  shell();
                  U.closeSheet();
                  U.brief('Saved');
                })
                .catch(function (e) {
                  U.$('#tsErr', root).textContent = e.message;
                });
            };
          }
        );
      }

      loadContributors();
      loadInvites();
      $('#conList').onclick = function (e) {
        var b = e.target.closest('[data-con]');
        var c = b && people.filter(function (x) { return x.id === b.dataset.con; })[0];
        if (c) openContributor(c);
      };
      $('#invList').onclick = function (e) {
        var b = e.target.closest('[data-cancel]');
        if (!b) return;
        U.confirm('Cancel this code?', 'It stops working straight away. You can always make another.', 'Cancel the code', function () {
          busy(API.revokeInvite(b.dataset.cancel).then(loadInvites), 'Cancelling\u2026', 'Cancelled');
        });
      };
      $('#invGo').onclick = function () {
        var err = $('#invErr');
        err.textContent = '';
        WorkingIndicator.withWorking(API.issueInvite({ purpose: 'register', label: $('#invLabel').value }), 'Making the invite\u2026')
          .then(function (data) {
            $('#invLabel').value = '';
            CodeSheet.invite(tree.name, data);
            loadInvites();
          })
          .catch(function (e) {
            err.textContent = e.message || 'Could not make the invite';
          });
      };
      $('#treeEdit').onclick = function () {
        busy(API.getTreeSettings().then(function (s) {
          if (!s.homePersonId) return s;
          return API.getPerson(s.homePersonId).then(function (d) {
            s.homeName = F.fullName(d.person);
            return s;
          }, function () {
            s.homePersonId = null; // deleted since
            return s;
          });
        }), 'Loading\u2026').then(function (s) {
          if (s) openSettings(s);
        });
      };
      $('#newAdmin').onclick = function () {
        U.confirm('Make a new admin code?', 'The old one stops working. People who are already admins stay admins.', 'Make a new code', function () {
          busy(API.rotateCodes('admin'), 'Making the code\u2026').then(function (r) {
            if (!r) return;
            CodeSheet.show({
              title: 'New admin code',
              intro: 'A contributor who enters this on the Admin page becomes an admin.',
              code: r.code,
              note: 'It is shown only now: save it somewhere safe. If it is lost, make a new one.'
            });
          });
        });
      };
      $('#newShare').onclick = function () {
        U.confirm('Make a new share code?', 'Every link to this tree stops working at once, for viewing and editing, including invites already sent. Everyone will need the new link from you.', 'Make a new code', function () {
          busy(API.rotateCodes('share'), 'Making the code\u2026').then(function (r) {
            if (!r) return;
            A.replaceShareCode(r.code);
            history.replaceState(null, '', location.pathname); // it may hold the old code
            $('#shareCode').textContent = r.code;
            var url = CodeSheet.link();
            CodeSheet.show({
              title: 'New share code',
              intro: 'Send the new link to everyone who should see the tree.',
              code: r.code,
              link: url,
              note: 'This device already uses it. You can see it again on the Admin page.',
              shareLabel: 'Share link',
              message: 'Our family tree, ' + tree.name + ', has a new link. The old one no longer works.\n\n' + url + '\n\nIf you add to the tree, connect again with the same nickname and password if it asks.'
            });
          });
        });
      };
    }
  }

  return { init: init };
})();
