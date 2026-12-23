/** History (tree admins): every change with Undo, and deleted items with Restore and Delete forever. */
window.FamilyTreeHistory = (function () {
  'use strict';

  var ICONS = {
    persons: '\uD83D\uDC64', events: '\uD83D\uDCC5', media: '\uD83D\uDDBC\uFE0F', notes: '\uD83D\uDCDD',
    families: '\uD83D\uDC6A', contributors: '\uD83D\uDD11', invites: '\u2709\uFE0F', trees: '\uD83C\uDF33', purge: '\uD83D\uDDD1\uFE0F'
  };

  function init() {
    var A = window.TreeAccess;
    var API = window.FamilyTreeAPI;
    var U = window.FamilyTreeUI;
    var F = window.Formatters;
    var $ = U.$;
    var esc = U.esc;
    A.captureShareCode();
    if (!A.getShareCode()) {
      location.replace('index.html');
      return;
    }
    var personId = new URLSearchParams(location.search).get('id') || '';
    var view = 'changes';
    var changes = [];
    var next = null;

    Promise.all([API.lookupTree(A.getShareCode()), U.refreshMe()])
      .then(function (pair) {
        U.renderShell({ title: 'History', subtitle: pair[0].name, back: 'admin.html', search: false });
        if (!pair[1] || pair[1].role !== 'admin') {
          $('.app-main').innerHTML =
            '<section class="card"><h2>History</h2><p>Only tree admins can see every change and undo them.</p>' +
            '<a class="btn btn--primary" href="admin.html">Open Admin</a></section>';
          return;
        }
        $('.app-main').innerHTML =
          '<div class="seg seg--block" id="hView" data-help="history.view">' +
          '<button type="button" data-value="changes" aria-pressed="true">Changes</button>' +
          '<button type="button" data-value="deleted" aria-pressed="false">Deleted</button></div>' +
          '<section class="card" id="hBody" style="margin-top:.9rem"></section>';
        U.bindSeg($('#hView'), function (v) {
          view = v;
          load();
        });
        $('#hBody').addEventListener('click', onClick);
        load();
      })
      .catch(function () {
        location.replace('index.html');
      });

    function load() {
      var asked = view;
      $('#hBody').innerHTML = '<p class="empty">Loading\u2026</p>';
      return (asked === 'changes' ? loadChanges(null) : API.listDeleted().then(function (d) {
        if (view === asked) renderDeleted(d.items || []);
      })).catch(function (e) {
        if (view === asked) $('#hBody').innerHTML = '<p class="empty">' + esc(e.message) + '</p>';
      });
    }

    function loadChanges(before) {
      return API.changeLog({ limit: 30, beforeId: before, targetId: personId || undefined }).then(function (d) {
        changes = before ? changes.concat(d.changes) : d.changes;
        next = d.nextBefore;
        if (view === 'changes') renderChanges();
      });
    }

    function shown(f, v) {
      if (v == null || v === '') return '<span class="muted">empty</span>';
      if (f.label === 'Starting person') return 'a person';
      if (f.label === 'Sex') return { M: 'Male', F: 'Female' }[v] || 'Unknown';
      if (f.label === 'Kind') return esc(F.kindLabel(v) === 'Other' && v !== 'other' ? { todo: 'To do' }[v] || v : F.kindLabel(v));
      if (f.label === 'Done') return 'Yes';
      if (v === true) return 'Yes';
      if (v === false) return 'No';
      return esc(v);
    }

    function changeRow(c) {
      var link = c.targetType === 'persons' && c.targetId && !(c.action === 'delete' && !c.undone) && !/deleted forever$/.test(c.summary || '')
        ? '<a class="btn btn--sm" href="person.html?id=' + esc(c.targetId) + '">Open profile</a>'
        : '';
      return (
        '<details class="hist"><summary data-help="history.change"><span class="hist__ico" aria-hidden="true">' + (ICONS[c.targetType] || '\u270E') + '</span>' +
        '<span class="hist__body">' + esc(c.summary || c.action) + (c.undone ? ' <span class="chip">Undone</span>' : '') +
        '<span class="change__meta">' + esc(c.actorName || '') + ' \u00b7 <span title="' + esc(new Date(c.createdAt).toLocaleString()) + '">' + esc(F.relativeTime(c.createdAt)) + '</span></span></span></summary>' +
        '<div class="hist__more">' +
        (c.fields.length
          ? '<dl class="hist__fields">' + c.fields.map(function (f) {
            return '<dt>' + esc(f.label) + '</dt><dd>' +
              (c.action === 'create' || c.action === 'upload' ? '' : '<span class="hist__was">' + shown(f, f.before) + '</span> \u2192 ') +
              '<span>' + shown(f, f.after) + '</span></dd>';
          }).join('') + '</dl>'
          : '') +
        '<p class="muted small">' + esc(new Date(c.createdAt).toLocaleString()) + '</p>' +
        '<div class="btn-row">' + link +
        (c.canUndo
          ? '<button class="btn btn--sm" type="button" data-undo="' + esc(c.id) + '" data-help="history.undo">Undo</button>'
          : '<span class="muted small">' + esc(c.undoBlock || '') + '</span>') +
        '</div></div></details>'
      );
    }

    function renderChanges() {
      $('#hBody').innerHTML =
        (personId ? '<div class="banner"><span>Changes to one person\u2019s own record</span><a href="history.html">Show all</a></div>' : '') +
        (changes.length ? changes.map(changeRow).join('') : '<p class="empty">No changes yet.</p>') +
        (next ? '<button class="btn btn--block" type="button" id="hMore">Show more</button>' : '');
    }

    function renderDeleted(items) {
      $('#hBody').innerHTML = items.length
        ? '<p class="muted small">Restore puts an item back where it was. Delete forever can\u2019t be undone.</p>' +
          items.map(function (i) {
            return (
              '<div class="hist hist--deleted"><span class="hist__ico" aria-hidden="true">' + (ICONS[i.type] || '') + '</span><span class="hist__body">' +
              esc(i.type === 'media' || i.type === 'notes' || i.type === 'persons' ? i.title : i.title.charAt(0).toUpperCase() + i.title.slice(1)) +
              '<span class="change__meta">' +
              [i.type === 'media' ? F.kindLabel(i.detail) : i.type === 'notes' ? 'Note' : i.detail, i.deletedBy && 'deleted by ' + i.deletedBy, F.relativeTime(i.deletedAt)].filter(Boolean).map(esc).join(' \u00b7 ') +
              (i.merged ? '<br>Merged into another record. To get it back, undo the merge under Changes.' : '') + '</span>' +
              '<span class="btn-row">' +
              (i.merged ? '' : '<button class="btn btn--sm" type="button" data-help="history.restore" data-restore="' + esc(i.id) + '" data-type="' + esc(i.type) + '">Restore</button>') +
              '<button class="btn btn--sm btn--danger" type="button" data-help="history.purge" data-purge="' + esc(i.id) + '" data-type="' + esc(i.type) + '">Delete forever</button></span></span></div>'
            );
          }).join('') +
          '<button class="btn btn--danger btn--block" type="button" id="hPurgeAll" data-help="history.purge">Delete all ' + items.length + ' forever</button>'
        : '<p class="empty">Nothing has been deleted.</p>';
    }

    function run(request, label, done) {
      return WorkingIndicator.withWorking(request.then(function (r) {
        return load().then(function () { return r; });
      }), label)
        .then(function (r) { U.brief(typeof done === 'function' ? done(r) : done, null, 2200); })
        .catch(function (e) { U.brief(e.message, null, 4000); });
    }

    function purge(body, title, message) {
      U.confirm(title, message + ' The details also go from the history. This can\u2019t be undone.', 'Delete forever', function () {
        run(API.purgeDeleted(body), 'Deleting\u2026', function (r) {
          return r.filesLeft ? 'Deleted, but ' + r.filesLeft + ' photo file(s) could not be removed from storage' : 'Deleted forever';
        });
      });
    }

    function onClick(e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'hMore') {
        b.disabled = true;
        loadChanges(next).catch(function (err) {
          b.disabled = false;
          U.brief(err.message, b);
        });
      } else if (b.dataset.undo) {
        var c = changes.filter(function (x) { return String(x.id) === b.dataset.undo; })[0];
        U.confirm('Undo this change?', c.summary + '. Anything changed since stays as it is.', 'Undo', function () {
          run(API.revertChange(c.id), 'Undoing\u2026', 'Undone');
        });
      } else if (b.dataset.restore) {
        run(API.restoreDeleted(b.dataset.type, b.dataset.restore), 'Restoring\u2026', 'Restored');
      } else if (b.dataset.purge) {
        purge({ type: b.dataset.type, id: b.dataset.purge }, 'Delete this forever?',
          b.dataset.type === 'persons' ? 'Their events, notes and family links go too. Photos stay.' : b.dataset.type === 'media' ? 'The picture file goes too.' : 'It will be gone for good.');
      } else if (b.id === 'hPurgeAll') {
        purge({ all: true }, 'Delete everything here forever?', 'Every item in this list goes, with its events, notes and picture files.');
      }
    }
  }

  return { init: init };
})();
