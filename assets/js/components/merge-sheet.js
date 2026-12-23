/**
 * MergeSheet: two records of the same person become one (tree admins). MergeSheet.open(aId, bId).
 * The server moves events, notes, photos and family links to the record that is kept, and fills its
 * blanks from the other; this sheet only asks about details that differ. Undone from History.
 */
window.MergeSheet = (function () {
  'use strict';

  var FIELDS = [
    ['givenNames', 'Given names'], ['surname', 'Surname'], ['birthSurname', 'Birth surname'],
    ['nickname', 'Nickname'], ['suffix', 'Suffix'], ['sex', 'Sex'], ['living', 'Living'],
    ['birth', 'Birth'], ['death', 'Death']
  ];
  var SEX = { M: 'Male', F: 'Female' };

  function value(data, key) {
    var p = data.person;
    if (key === 'sex') return SEX[p.sex] || '';
    if (key === 'living') return p.living ? 'Living' : 'Deceased';
    if (key === 'birth' || key === 'death') {
      var ev = (data.events || []).filter(function (e) { return e.type === key; })[0];
      return ev ? [ev.dateText, ev.placeText].filter(Boolean).join(', ') : '';
    }
    return p[key] || '';
  }

  function parentIds(data) {
    var ids = [];
    (data.parents || []).forEach(function (f) {
      [f.partner1, f.partner2].forEach(function (x) { if (x) ids.push(x.id); });
    });
    return ids.sort().join();
  }

  function open(aId, bId) {
    var U = window.FamilyTreeUI;
    WorkingIndicator.withWorking(Promise.all([FamilyTreeAPI.getPerson(aId), FamilyTreeAPI.getPerson(bId)]), 'Loading\u2026')
      .then(function (pair) { show(pair[0], pair[1]); })
      .catch(function (e) { U.brief(e.message); });
  }

  function show(keep, drop) {
    var U = window.FamilyTreeUI;
    var F = window.Formatters;
    var esc = U.esc;
    var rows = FIELDS.map(function (f) {
      var a = value(keep, f[0]);
      var b = value(drop, f[0]);
      if (a === b || !a || !b) return '';
      return (
        '<div class="field"><label>' + f[1] + '</label><div class="seg seg--block seg--stack" data-field="' + f[0] + '">' +
        '<button type="button" data-value="keep" aria-pressed="true">' + esc(a) + '</button>' +
        '<button type="button" data-value="take" aria-pressed="false">' + esc(b) + '</button></div></div>'
      );
    }).join('');
    var pa = parentIds(keep);
    var pb = parentIds(drop);
    U.openSheet(
      'Merge two records',
      '<div data-help="merge.sheet"><p class="muted small">Everything on both records ends up on the first one: events, photos, notes, partners and children. You can undo this from History.</p>' +
        '<div class="merge-pair"><div><h3>Keep</h3>' + mini(keep.person) + '</div><div><h3>Merge into it</h3>' + mini(drop.person) + '</div></div>' +
        '<button class="btn btn--sm" type="button" id="mgSwap" data-help="merge.swap">\u21C5 Swap them</button>' +
        (rows ? '<p class="merge-lead">These differ. Choose which to keep:</p>' + rows : '<p class="merge-lead">No details conflict.</p>') +
        (pa && pb && pa !== pb
          ? '<div class="banner">They have different parents recorded. The first record\u2019s parents stay; the other link is removed.</div>'
          : '') +
        '<p class="form-err small" id="mgErr"></p></div>',
      '<button class="btn" type="button" data-close>Cancel</button><button class="btn btn--primary" type="button" id="mgGo">Merge</button>',
      function (root) {
        U.$$('.seg', root).forEach(function (s) { U.bindSeg(s); });
        U.$('#mgSwap', root).onclick = function () { show(drop, keep); };
        U.$('#mgGo', root).onclick = function () {
          var btn = this;
          btn.disabled = true;
          U.$('#mgErr', root).textContent = '';
          WorkingIndicator.withWorking(
            FamilyTreeAPI.mergePersons({
              keepId: keep.person.id,
              mergeId: drop.person.id,
              take: U.$$('[data-field]', root)
                .filter(function (s) { return U.segValue(s) === 'take'; })
                .map(function (s) { return s.dataset.field; })
            }),
            'Merging\u2026'
          )
            .then(function (r) { location.href = 'person.html?id=' + encodeURIComponent(r.personId); })
            .catch(function (e) {
              U.$('#mgErr', root).textContent = e.message;
              btn.disabled = false;
            });
        };
      }
    );

    function mini(p) {
      return '<div class="merge-person">' + U.avatar(p) + '<span><strong>' + esc(F.fullName(p)) + '</strong><br><span class="muted small">' + esc(F.lifespan(p)) + '</span></span></div>';
    }
  }

  return { open: open };
})();
