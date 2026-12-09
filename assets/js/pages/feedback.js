/**
 * feedback.html: the Reports page. Bugs and ideas sent with the report button
 * (components/feedback-report.js; spec cursor-sites-shared/feedback/FEEDBACK_REPORT.md).
 * A reporter sees their own reports, their status and the reviewer's reply. A tree admin sees every
 * report of the tree, sets its status and reply, and can delete it. A reporter can delete their own
 * report while it is still New. Report text, page text and field values are data, shown escaped.
 */
window.FamilyTreeFeedback = (function () {
  'use strict';

  var STATUSES = [
    { key: 'new', label: 'New' },
    { key: 'planned', label: 'Planned' },
    { key: 'done', label: 'Done' },
    { key: 'declined', label: 'Declined' },
    { key: 'duplicate', label: 'Duplicate' }
  ];

  var A, API, U;
  var me = null;
  var reports = [];
  var nextBefore = null;
  var canReview = false;
  var filter = 'all';

  function $(sel, root) {
    return (root || document).querySelector(sel);
  }
  function esc(s) {
    return U.esc(s == null ? '' : String(s));
  }
  function when(isoText) {
    if (!isoText) return '';
    var d = new Date(isoText); // a server timestamp, not a genealogy date
    return isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  }
  function statusLabel(key) {
    for (var i = 0; i < STATUSES.length; i++) if (STATUSES[i].key === key) return STATUSES[i].label;
    return key;
  }
  function statusChip(key) {
    return '<span class="chip feedback-status feedback-status--' + esc(key) + '">' + esc(statusLabel(key)) + '</span>';
  }
  function kindChip(kind) {
    return '<span class="chip ' + (kind === 'idea' ? 'chip--living' : 'chip--warm') + '">' + (kind === 'idea' ? 'Idea' : 'Bug') + '</span>';
  }
  function firstLine(text) {
    var line = String(text || '').split('\n')[0].trim();
    return line.length > 140 ? line.slice(0, 137) + '…' : line;
  }
  function safeUrl(url) {
    return /^https?:\/\//i.test(String(url || '')) ? String(url) : '';
  }

  /* ---------- list ---------- */

  function row(r) {
    var meta = [r.page || 'no page', when(r.createdAt)];
    if (canReview) meta.push('by ' + r.reporterHandle);
    if (r.imageCount) meta.push(r.imageCount + (r.imageCount === 1 ? ' picture' : ' pictures'));
    return (
      '<button type="button" class="feedback-row" data-id="' + esc(r.id) + '" data-help="feedback.open">' +
      '<span class="feedback-row__chips">' + kindChip(r.kind) + statusChip(r.status) + '</span>' +
      '<span class="feedback-row__title">' + esc(firstLine(r.description)) + '</span>' +
      '<span class="feedback-row__meta">' + esc(meta.join(' · ')) + '</span>' +
      (r.reviewNote ? '<span class="feedback-row__note">Reply: ' + esc(r.reviewNote) + '</span>' : '') +
      '</button>'
    );
  }

  function renderList() {
    var list = $('#fbList');
    list.innerHTML = reports.length
      ? reports.map(row).join('')
      : '<p class="empty">No reports' + (filter !== 'all' ? ' with this status' : '') + ' yet.</p>';
    $('#fbMore').classList.toggle('hidden', !nextBefore);
  }

  function renderFilter(counts) {
    var total = 0;
    STATUSES.forEach(function (s) {
      total += counts[s.key] || 0;
    });
    var opts = [{ key: 'all', label: 'All', n: total }].concat(
      STATUSES.map(function (s) {
        return { key: s.key, label: s.label, n: counts[s.key] || 0 };
      })
    );
    $('#fbFilter').innerHTML = opts
      .map(function (o) {
        return (
          '<button type="button" class="chip' + (o.key === filter ? ' is-active' : '') + '" data-status="' + o.key + '">' +
          esc(o.label) + ' (' + o.n + ')</button>'
        );
      })
      .join('');
  }

  function load(more) {
    var body = { status: filter };
    if (more && nextBefore) body.before = nextBefore;
    return API.listFeedback(body)
      .then(function (res) {
        canReview = !!res.canReview;
        reports = more ? reports.concat(res.reports || []) : res.reports || [];
        nextBefore = res.nextBefore || null;
        renderFilter(res.counts || {});
        $('#fbIntro').textContent = canReview
          ? 'Every report for this tree, newest first. Open one to read it, see its pictures and what was captured, and set its status.'
          : 'Your reports, newest first, and what has happened to them.';
        renderList();
      })
      .catch(function (e) {
        $('#fbList').innerHTML = '<p class="empty">' + esc(e.message) + '</p>';
      });
  }

  /* ---------- one report ---------- */

  function factsHtml(r) {
    var c = r.context || {};
    var rows = [
      ['Sent', when(r.createdAt)],
      ['By', r.reporterHandle + ' (' + r.reporterRole + ')'],
      ['Tree', r.treeName || ''],
      ['Page', (r.page || 'none') + (c.title ? ' · ' + c.title : '')],
      ['Address', r.url || ''],
      ['Version', r.appVersion || 'unknown'],
      ['Screen', (c.viewport || '?') + ' at ' + (c.devicePixelRatio || 1) + 'x, scrolled ' + (c.scroll || '0,0') + (c.installedApp ? ', installed app' : '')],
      ['Device', c.userAgent || ''],
      ['Dialogs', (c.dialogs || []).map(function (d) { return d.title || '(untitled)'; }).join(', ') || 'none']
    ];
    var html = '<dl class="feedback-dialog__facts">' + rows.map(function (x) {
      return '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>';
    }).join('') + '</dl>';
    if (c.fields && c.fields.length) {
      html += '<h3 class="feedback-detail__sub">What was filled in</h3><table class="feedback-detail__fields"><tbody>' +
        c.fields.map(function (f) {
          return '<tr><th>' + esc(f.label) + '<small>' + esc(f.where) + '</small></th><td>' + esc(f.value) + '</td></tr>';
        }).join('') + '</tbody></table>';
    }
    if (c.page) html += '<h3 class="feedback-detail__sub">Page details</h3><pre class="feedback-detail__pre">' + esc(JSON.stringify(c.page, null, 2)) + '</pre>';
    if (r.pageText) html += '<h3 class="feedback-detail__sub">Text on the page</h3><pre class="feedback-detail__pre">' + esc(r.pageText) + '</pre>';
    return html;
  }

  function reviewHtml(r) {
    return (
      '<div class="feedback-detail__review" data-help="feedback.review">' +
      '<h3 class="feedback-detail__sub">Review</h3>' +
      '<div class="field" data-help="feedback.status"><label for="fbStatus">Status</label><select id="fbStatus">' +
      STATUSES.map(function (s) {
        return '<option value="' + s.key + '"' + (s.key === r.status ? ' selected' : '') + '>' + s.label + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="field' + (r.status === 'duplicate' ? '' : ' hidden') + '" id="fbDupField" data-help="feedback.duplicateOf"><label for="fbDup">Duplicate of (report ID)</label>' +
      '<input type="text" id="fbDup" autocomplete="off" value="' + esc(r.duplicateOf || '') + '" /></div>' +
      '<div class="field" data-help="feedback.reviewNote"><label for="fbNote">Reply to the reporter</label>' +
      '<textarea id="fbNote" rows="3" maxlength="2000">' + esc(r.reviewNote || '') + '</textarea>' +
      '<span class="hint">They see this on their Reports page.</span></div>' +
      '<p class="small" data-help="feedback.planRef"><strong>Plan item or fix:</strong> ' +
      (r.planRef ? '<span class="feedback-detail__ref">' + esc(r.planRef) + '</span>' : '<span class="muted">not planned yet</span>') +
      ' <span class="muted">(filled in by the review)</span></p>' +
      '</div>'
    );
  }

  function openReport(id, anchor) {
    API.getFeedback(id)
      .then(function (res) {
        var r = res.report;
        var url = safeUrl(r.url);
        var mine = me && r.reporterId && String(r.reporterId) === String(me.id);
        var mayDelete = canReview || (mine && r.status === 'new');
        var body =
          '<p class="feedback-detail__chips">' + kindChip(r.kind) + statusChip(r.status) + ' <span class="muted small">' + esc(when(r.createdAt)) + '</span></p>' +
          '<div class="feedback-detail__desc">' + esc(r.description) + '</div>' +
          (r.images && r.images.length
            ? '<div class="feedback-detail__images" data-help="feedback.images">' + r.images.map(function (im, i) {
                return im.url
                  ? '<a href="' + esc(im.url) + '" target="_blank" rel="noopener"><img src="' + esc(im.url) + '" alt="Picture ' + (i + 1) + '"></a>'
                  : '<span class="muted small">Picture ' + (i + 1) + ' is missing</span>';
              }).join('') + '</div>'
            : '') +
          (url ? '<p class="small"><a href="' + esc(url) + '" data-help="feedback.openPage">Open this page</a></p>' : '') +
          (!canReview && r.reviewNote ? '<p class="banner">Reply: ' + esc(r.reviewNote) + '</p>' : '') +
          (canReview ? reviewHtml(r) : '') +
          '<details class="feedback-dialog__details" data-help="feedback.captured"><summary>What was captured</summary>' + factsHtml(r) + '</details>' +
          '<p class="small" id="fbErr" role="alert"></p>';
        var foot =
          (mayDelete ? '<button class="btn btn--danger" type="button" id="fbDelete" data-help="feedback.delete">Delete</button>' : '') +
          '<button class="btn" type="button" data-close>' + (canReview ? 'Cancel' : 'Close') + '</button>' +
          (canReview ? '<button class="btn btn--primary" type="button" id="fbSave">Save</button>' : '');
        U.openSheet((r.kind === 'idea' ? 'Idea' : 'Bug') + ' report', body, foot, function (root) {
          var sel = $('#fbStatus', root);
          if (sel) {
            sel.addEventListener('change', function () {
              $('#fbDupField', root).classList.toggle('hidden', sel.value !== 'duplicate');
            });
          }
          var save = $('#fbSave', root);
          if (save) {
            save.onclick = function () {
              save.disabled = true;
              $('#fbErr', root).textContent = '';
              API.setFeedbackStatus({
                id: r.id,
                status: sel.value,
                reviewNote: $('#fbNote', root).value,
                duplicateOf: $('#fbDup', root).value.trim()
              })
                .then(function () {
                  U.closeSheet();
                  U.brief('Saved', anchor);
                  return load();
                })
                .catch(function (e) {
                  $('#fbErr', root).textContent = e.message || 'Could not save';
                  save.disabled = false;
                });
            };
          }
          var del = $('#fbDelete', root);
          if (del) {
            del.onclick = function () {
              U.confirm('Delete this report?', 'The report and its pictures are deleted for good.', 'Delete', function () {
                API.deleteFeedback(r.id)
                  .then(function () {
                    U.brief('Deleted', anchor);
                    return load();
                  })
                  .catch(function (e) {
                    U.brief(e.message || 'Could not delete', anchor, 2600);
                  });
              });
            };
          }
        });
      })
      .catch(function (e) {
        U.brief(e.message || 'Could not open the report', anchor, 2600);
      });
  }

  /* ---------- page ---------- */

  function renderSignedOut() {
    $('.app-main').innerHTML =
      '<section class="card"><h2>Reports</h2><p>Connect as a contributor to see the bug and idea reports you have sent.</p>' +
      '<div class="btn-row"><button class="btn btn--primary" type="button" id="fbConnect" data-help="sheet.connect">Connect</button></div></section>';
    $('#fbConnect').onclick = function () {
      U.openConnectSheet();
    };
  }

  function renderPage() {
    $('.app-main').innerHTML =
      '<section class="card" data-help="feedback.list">' +
      '<div class="card__head"><h2>Reports</h2></div>' +
      '<p class="muted small" id="fbIntro">Bugs and ideas sent with the report button.</p>' +
      '<div class="chip-row" id="fbFilter" data-help="feedback.statusFilter"></div>' +
      '<div id="fbList" class="feedback-list"><p class="empty">Loading…</p></div>' +
      '<button type="button" class="btn hidden" id="fbMore" data-help="feedback.more">Show older reports</button>' +
      '</section>';
    $('#fbFilter').addEventListener('click', function (e) {
      var b = e.target.closest('[data-status]');
      if (!b) return;
      filter = b.getAttribute('data-status');
      load();
    });
    $('#fbList').addEventListener('click', function (e) {
      var b = e.target.closest('.feedback-row');
      if (b) openReport(b.getAttribute('data-id'), b);
    });
    $('#fbMore').addEventListener('click', function () {
      load(true);
    });
    load();
  }

  function init() {
    A = window.TreeAccess;
    API = window.FamilyTreeAPI;
    U = window.FamilyTreeUI;
    A.captureShareCode();
    if (!A.getShareCode()) {
      location.replace('index.html');
      return;
    }
    API.lookupTree(A.getShareCode())
      .then(function (tree) {
        return U.refreshMe().then(function (who) {
          me = who;
          U.renderShell({ title: 'Reports', subtitle: tree.name, back: 'admin.html' });
          if (me) renderPage();
          else renderSignedOut();
        });
      })
      .catch(function () {
        location.replace('index.html');
      });
  }

  return { init: init };
})();
