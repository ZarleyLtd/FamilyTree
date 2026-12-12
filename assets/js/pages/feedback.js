/**
 * feedback.html: the Reports page. Bugs and ideas sent with the report button
 * (components/feedback-report.js; spec cursor-sites-shared/feedback/FEEDBACK_REPORT.md).
 * A reporter sees their own reports, their status and the reviewer's reply. A tree admin sees every
 * report of the tree, sets its status and reply, and can edit or delete it. A reporter can edit (kind,
 * text, marks on the pictures, added pictures) or delete their own report while it is still New.
 * Report text, page text and field values are data, shown escaped.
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
  var PENS = [
    { color: '#facc15', name: 'yellow' },
    { color: '#e11d48', name: 'red' }
  ];
  var CROSS_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';

  /** A small pen button that opens the mark view drawing in its colour. */
  function penButton(pen) {
    return '<button type="button" class="feedback-pen js-fb-mark" data-color="' + pen.color + '" aria-label="Draw on it in ' + pen.name + '" title="Draw in ' + pen.name + '" data-help="feedback.markSent">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z" fill="' + pen.color + '" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg></button>';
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

  /* ---------- editing (the reporter while New, a tree admin always) ---------- */

  var marked = {}; // stored picture index -> marked JPEG data URL, sent on Save
  var added = []; // pictures added here (JPEG data URLs), sent on Save

  /**
   * The pictures, for whoever may change the report: each stored one with the pens (shown marked once
   * drawn on), the ones added here with the pens and Remove, and Attach while there is room.
   */
  function picturesHtml(r) {
    var max = FeedbackReport.maxImages || 3;
    var pens = PENS.map(penButton).join('');
    var html = (r.images || []).map(function (im, i) {
      if (!im.url) return '<span class="muted small">Picture ' + (i + 1) + ' is missing</span>';
      var img = '<img src="' + esc(marked[i] || im.url) + '" alt="Picture ' + (i + 1) + '">';
      return '<figure class="feedback-detail__pic' + (marked[i] ? ' is-marked' : '') + '" data-pic="s' + i + '">' +
        (marked[i] ? '<a>' + img + '</a>' : '<a href="' + esc(im.url) + '" target="_blank" rel="noopener">' + img + '</a>') +
        '<figcaption class="feedback-detail__pens">' + pens + '</figcaption></figure>';
    }).join('') + added.map(function (u, i) {
      return '<figure class="feedback-detail__pic is-new" data-pic="a' + i + '"><a><img src="' + esc(u) + '" alt="Added picture ' + (i + 1) + '"></a>' +
        '<figcaption class="feedback-detail__pens">' + pens +
        '<button type="button" class="feedback-pen js-fb-remove" aria-label="Remove this picture" title="Remove">' + CROSS_SVG + '</button>' +
        '</figcaption></figure>';
    }).join('');
    if ((r.images || []).length + added.length < max) {
      html += '<p class="feedback-detail__attach"><button type="button" class="btn btn--sm js-fb-attach" data-help="feedback.attach">Attach a picture</button></p>';
    }
    return html;
  }

  function editHtml(r) {
    function kind(value, label) {
      return '<label><input type="radio" name="fbEditKind" value="' + value + '"' + (r.kind === value ? ' checked' : '') + '> ' + label + '</label>';
    }
    return (
      '<div class="feedback-detail__kind" role="radiogroup" aria-label="Kind" data-help="feedback.edit">' + kind('bug', 'Bug') + kind('idea', 'Idea') + '</div>' +
      '<div class="field" data-help="feedback.edit"><label for="fbEditDesc">Description</label>' +
      '<textarea id="fbEditDesc" rows="5" maxlength="5000">' + esc(r.description) + '</textarea></div>' +
      '<div class="feedback-detail__images" id="fbPics" data-help="feedback.images">' + picturesHtml(r) + '</div>' +
      '<input type="file" accept="image/*" hidden id="fbFile">'
    );
  }

  /** A pen (draw in its colour), Remove (an added picture) or Attach a picture. */
  function editPicture(r, btn, root) {
    function redraw() {
      $('#fbPics', root).innerHTML = picturesHtml(r);
    }
    if (btn.classList.contains('js-fb-attach')) {
      $('#fbFile', root).click();
      return;
    }
    var key = btn.closest('[data-pic]').getAttribute('data-pic');
    var i = Number(key.slice(1));
    var stored = key.charAt(0) === 's';
    if (btn.classList.contains('js-fb-remove')) {
      added.splice(i, 1);
      redraw();
      return;
    }
    var src = stored ? marked[i] || r.images[i].url : added[i];
    FeedbackReport.markPicture(src, { color: btn.getAttribute('data-color') })
      .then(function (u) {
        if (!u) return;
        if (stored) marked[i] = u;
        else added[i] = u;
        redraw();
      })
      .catch(function (e) {
        $('#fbErr', root).textContent = e.message || 'Could not open the picture';
      });
  }

  /** The edit to send, or null when nothing changed. Throws when the description is empty. */
  function editBody(r, root) {
    var description = $('#fbEditDesc', root).value.trim();
    if (!description) throw new Error('Describe the bug or idea');
    var checked = $('input[name="fbEditKind"]:checked', root);
    var kind = checked ? checked.value : r.kind;
    var images = Object.keys(marked).map(function (i) {
      return { index: Number(i), base64: marked[i], mimeType: 'image/jpeg' };
    });
    var addImages = added.map(function (u) {
      return { base64: u, mimeType: 'image/jpeg' };
    });
    if (kind === r.kind && description === r.description && !images.length && !addImages.length) return null;
    var body = { id: r.id, kind: kind, description: description };
    if (images.length) body.images = images;
    if (addImages.length) body.addImages = addImages;
    return body;
  }

  function openReport(id, anchor) {
    API.getFeedback(id)
      .then(function (res) {
        var r = res.report;
        var url = safeUrl(r.url);
        var mine = me && r.reporterId && String(r.reporterId) === String(me.id);
        var mayDelete = canReview || (mine && r.status === 'new');
        // The reporter while New, or a tree admin: the same rule as editFeedback and deleteFeedback.
        var canEdit = mayDelete && !!(window.FeedbackReport && FeedbackReport.markPicture);
        marked = {};
        added = [];
        var body =
          '<p class="feedback-detail__chips">' + kindChip(r.kind) + statusChip(r.status) + ' <span class="muted small">' + esc(when(r.createdAt)) + '</span></p>' +
          (canEdit ? editHtml(r) : '<div class="feedback-detail__desc">' + esc(r.description) + '</div>') +
          (!canEdit && r.images && r.images.length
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
          '<button class="btn" type="button" data-close>' + (canEdit || canReview ? 'Cancel' : 'Close') + '</button>' +
          (canEdit || canReview ? '<button class="btn btn--primary" type="button" id="fbSave" data-help="feedback.save">Save</button>' : '');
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
              $('#fbErr', root).textContent = '';
              var work = Promise.resolve();
              if (canEdit) {
                var edit;
                try {
                  edit = editBody(r, root);
                } catch (e) {
                  $('#fbErr', root).textContent = e.message;
                  return;
                }
                if (edit) work = API.editFeedback(edit);
              }
              if (canReview) {
                var review = {
                  id: r.id,
                  status: sel.value,
                  reviewNote: $('#fbNote', root).value,
                  duplicateOf: $('#fbDup', root).value.trim()
                };
                work = work.then(function () {
                  return API.setFeedbackStatus(review);
                });
              }
              save.disabled = true;
              work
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
          if (canEdit) {
            $('#fbPics', root).addEventListener('click', function (e) {
              var b = e.target.closest('.js-fb-mark, .js-fb-remove, .js-fb-attach');
              if (b) editPicture(r, b, root);
            });
            $('#fbFile', root).addEventListener('change', function (e) {
              var file = e.target.files && e.target.files[0];
              e.target.value = '';
              if (!file) return;
              FeedbackReport.compressPicture(file)
                .then(function (u) {
                  added.push(u);
                  $('#fbPics', root).innerHTML = picturesHtml(r);
                })
                .catch(function (err) {
                  $('#fbErr', root).textContent = err.message || 'Could not read the picture';
                });
            });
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
