/** Research: open to-dos, gaps and dates to check, and people who may be in the tree twice. */
window.FamilyTreeResearch = (function () {
  'use strict';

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
    var VIEWS = { todo: loadTodos, check: loadCheck, duplicates: loadDuplicates };
    var view = new URLSearchParams(location.search).get('view');
    if (!VIEWS[view]) view = 'todo';
    var me = null;

    Promise.all([API.lookupTree(A.getShareCode()), U.refreshMe()])
      .then(function (pair) {
        me = pair[1];
        U.renderShell({ title: 'Research', subtitle: pair[0].name, back: 'index.html', search: false });
        $('.app-main').innerHTML =
          '<div class="seg seg--block" id="rView" data-help="research.view">' +
          [['todo', 'To do'], ['check', 'Check'], ['duplicates', 'Duplicates']].map(function (v) {
            return '<button type="button" data-value="' + v[0] + '" aria-pressed="' + (v[0] === view) + '">' + v[1] + '</button>';
          }).join('') +
          '</div><div id="rBody" style="margin-top:.9rem"></div>';
        U.bindSeg($('#rView'), function (v) {
          view = v;
          var url = new URL(location.href);
          url.searchParams.set('view', v);
          history.replaceState(null, '', url.pathname + url.search);
          load();
        });
        $('#rBody').addEventListener('click', onClick);
        load();
      })
      .catch(function () {
        location.replace('index.html');
      });

    function load() {
      var asked = view;
      $('#rBody').innerHTML = '<section class="card"><p class="empty">Loading\u2026</p></section>';
      return VIEWS[asked]()
        .catch(function (e) { return card('<p class="empty">' + esc(e.message) + '</p>'); })
        .then(function (html) {
          if (view === asked) $('#rBody').innerHTML = html;
        });
    }

    function card(html, help) {
      return '<section class="card"' + (help ? ' data-help="' + help + '"' : '') + '>' + html + '</section>';
    }

    function loadTodos() {
      return API.listTodos().then(function (d) {
        return card(
          '<p class="muted small">Notes marked \u201cTo do\u201d on anyone\u2019s profile.</p>' +
            (d.todos.length
              ? d.todos.map(function (t) {
                return '<div class="todo"><button class="todo__tick" type="button" data-done="' + esc(t.id) + '" aria-label="Mark done" data-help="person.noteDone"></button>' +
                  '<div class="todo__body"><div class="note__text">' + esc(t.body) + '</div><div class="note__meta"><a href="person.html?id=' + esc(t.personId) + '">' + esc(t.personName) + '</a> \u00b7 ' +
                  esc(t.createdBy || '') + ' \u00b7 ' + esc(F.relativeTime(t.createdAt)) + '</div></div></div>';
              }).join('')
              : '<p class="empty">Nothing to do. Add a note to someone\u2019s profile and choose \u201cTo do\u201d.</p>'),
          'research.todo'
        );
      });
    }

    function loadCheck() {
      return API.treeCheck().then(function (d) {
        if (!d.groups.length) return card('<p class="empty">Nothing to check in ' + d.total + ' people.</p>', 'research.check');
        function group(g) {
          return (
            '<details class="check"><summary><span>' + esc(g.title) + '</span><span class="chip' + (g.kind === 'error' ? ' chip--warm' : '') + '">' + g.items.length + '</span></summary>' +
            g.items.map(function (i) {
              var p = d.persons[i.personId];
              var other = i.otherId && d.persons[i.otherId];
              return U.personRow(p, { meta: i.detail ? i.detail + (other ? ' (' + F.shortName(other) + ')' : '') : F.lifespan(p) });
            }).join('') + '</details>'
          );
        }
        function section(kind, title, hint) {
          var list = d.groups.filter(function (g) { return g.kind === kind; });
          return list.length ? card('<h2>' + title + '</h2><p class="muted small">' + hint + '</p>' + list.map(group).join(''), 'research.check') : '';
        }
        return section('error', 'Can\u2019t be right', 'Usually a slip in a date, or the wrong parent. Worked out from years only.') +
          section('gap', 'Missing', 'Not mistakes: places where the family may know more.');
      });
    }

    function loadDuplicates() {
      var admin = me && me.role === 'admin';
      return API.findDuplicates().then(function (d) {
        return card(
          '<p class="muted small">Same surname, similar given name, and birth years within two years (or not known).' + (admin ? '' : ' A tree admin can merge them.') + '</p>' +
            (d.pairs.length
              ? d.pairs.map(function (x) {
                return '<div class="dupe">' + U.personRow(x.a) + U.personRow(x.b) +
                  (admin
                    ? '<div class="btn-row"><button class="btn btn--sm btn--primary" type="button" data-merge="' + esc(x.a.id) + '" data-other="' + esc(x.b.id) + '" data-help="merge.sheet">Merge\u2026</button>' +
                      '<button class="btn btn--sm" type="button" data-notdupe="' + esc(x.a.id) + '" data-other="' + esc(x.b.id) + '" data-help="research.notDuplicate">Not a duplicate</button></div>'
                    : '') + '</div>';
              }).join('') + (d.total > d.pairs.length ? '<p class="muted small">Showing the first ' + d.pairs.length + ' of ' + d.total + '.</p>' : '')
              : '<p class="empty">No likely duplicates.</p>'),
          'research.duplicates'
        );
      });
    }

    function save(request, label, done) {
      WorkingIndicator.withWorking(request.then(load), label)
        .then(function () { U.brief(done); })
        .catch(function (e) { U.brief(e.message); });
    }

    function onClick(e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.done) {
        if (U.requireContributor()) save(API.updateNote({ id: b.dataset.done, done: true }), 'Saving\u2026', 'Done');
      } else if (b.dataset.merge) {
        window.MergeSheet.open(b.dataset.merge, b.dataset.other);
      } else if (b.dataset.notdupe) {
        save(API.dismissDuplicate(b.dataset.notdupe, b.dataset.other), 'Saving\u2026', 'Won\u2019t be shown again');
      }
    }
  }

  return { init: init };
})();
