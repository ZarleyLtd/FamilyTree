/**
 * CodeSheet: show a freshly made code once, with a Share button that sends one message holding
 * everything the other person needs. Where there is no share sheet, Share copies the message.
 *
 * CodeSheet.show({ title, intro, code, note, link?, message?, shareLabel?, onDone? })
 * CodeSheet.invite(treeName, issued) / CodeSheet.reset(treeName, issued, contributor): the two kinds
 * made by issueInvite. Their links are opened by FamilyTreeUI.openCodeFromLink (index.html).
 *
 * It closes only with Done or the cross, and style.css hides the report button while it is open,
 * so the code can't end up in a report.
 */
window.CodeSheet = (function () {
  'use strict';

  function link(params) {
    var url = new URL('index.html', location.href);
    url.search = '';
    url.searchParams.set('t', TreeAccess.getShareCode());
    Object.keys(params || {}).forEach(function (k) {
      url.searchParams.set(k, params[k]);
    });
    return url.href;
  }

  function when(iso) {
    return new Date(iso).toLocaleString([], { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function copy(text, btn, done, input) {
    var U = window.FamilyTreeUI;
    function failed() {
      if (input) input.select();
      U.brief('Select it and copy', btn);
    }
    if (!navigator.clipboard || !navigator.clipboard.writeText) return failed();
    navigator.clipboard.writeText(text).then(function () { U.brief(done || 'Copied', btn); }, failed);
  }

  function canShare() {
    return !!(navigator.share && window.isSecureContext !== false);
  }

  function share(text, btn) {
    if (!canShare()) return copy(text, btn, 'Message copied');
    navigator.share({ text: text }).catch(function (err) {
      if (err && err.name === 'AbortError') return; // closed the share sheet
      copy(text, btn, 'Message copied');
    });
  }

  function show(o) {
    var U = window.FamilyTreeUI;
    var esc = U.esc;
    return U.openSheet(
      o.title,
      '<p>' + esc(o.intro) + '</p>' +
        '<div class="code-box" data-help="code.code">' + esc(o.code) + '</div>' +
        '<div class="btn-row code-actions">' +
        (o.message
          ? '<button class="btn btn--primary" type="button" id="csShare" data-help="code.share">' +
            esc(canShare() ? o.shareLabel || 'Share' : 'Copy message') + '</button>'
          : '') +
        '<button class="btn" type="button" id="csCopy" data-help="code.code">Copy code</button></div>' +
        (o.link
          ? '<div class="field" data-help="code.link"><label for="csLink">Link</label><div class="copy-row">' +
            '<input type="text" id="csLink" readonly value="' + esc(o.link) + '" />' +
            '<button class="btn btn--sm" type="button" id="csCopyLink">Copy link</button></div></div>'
          : '') +
        '<p class="muted small">' + esc(o.note) + '</p>',
      '<button class="btn btn--primary" type="button" data-close>Done</button>',
      function (root) {
        U.$('#csCopy', root).onclick = function () { copy(o.code, this); };
        var sh = U.$('#csShare', root);
        if (sh) sh.onclick = function () { share(o.message, this); };
        var cl = U.$('#csCopyLink', root);
        if (cl) cl.onclick = function () { copy(o.link, this, 'Copied', U.$('#csLink', root)); };
      },
      { keepOpen: true, onClose: o.onDone }
    );
  }

  function once(iso) {
    return 'Works once, until ' + when(iso) + '. It is shown only now: if it is lost, make a new one.';
  }

  function invite(treeName, issued) {
    var url = link({ invite: issued.code });
    return show({
      title: 'Invite code',
      intro: 'Send this to the person you are inviting. The link opens Register with the code filled in.',
      code: issued.code,
      link: url,
      note: once(issued.expiresAt),
      shareLabel: 'Share invite',
      message:
        'You\u2019re invited to add to our family tree, ' + treeName + '.\n\n' +
        '1. Open this link: ' + url + '\n' +
        '2. Choose a nickname and a password, then tap Register.\n\n' +
        'If the invite code isn\u2019t filled in for you, tap Connect, then \u201cRegister with an invite\u201d, and enter: ' + issued.code + '\n\n' +
        'The code works once, until ' + when(issued.expiresAt) + '.'
    });
  }

  function reset(treeName, issued) {
    var url = link({ reset: issued.code, handle: issued.handle });
    return show({
      title: 'Reset code for ' + issued.handle,
      intro: 'Send this only to them: anyone who has it can choose a new password for this account. The link opens Reset password with everything but the new password filled in.',
      code: issued.code,
      link: url,
      note: once(issued.expiresAt),
      shareLabel: 'Share code',
      message:
        'Here is how to choose a new password for our family tree, ' + treeName + '.\n\n' +
        '1. Open this link: ' + url + '\n' +
        '2. Choose a new password, then tap Set new password.\n\n' +
        'If your nickname and the reset code aren\u2019t filled in for you, tap Connect, then \u201cForgot password?\u201d, and enter your nickname (' + issued.handle + '), this code and a new password: ' + issued.code + '\n\n' +
        'The code works once, until ' + when(issued.expiresAt) + '.'
    });
  }

  return { show: show, link: link, invite: invite, reset: reset };
})();
