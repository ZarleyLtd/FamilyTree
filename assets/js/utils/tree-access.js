/**
 * Share-code capture (?t=) into localStorage, plus session token for edits.
 * The server is the authority — this only remembers what the user already has.
 */
(function (global) {
  'use strict';

  var CODE_KEY = 'familytree.shareCode';
  var SESSION_KEY = 'familytree.sessionToken';
  var ME_KEY = 'familytree.me';
  var OLD_KEY = 'familytree.oldShareCodes';

  function getShareCode() {
    return (localStorage.getItem(CODE_KEY) || '').trim().toUpperCase();
  }

  function setShareCode(code) {
    code = String(code || '').trim().toUpperCase().replace(/\s+/g, '');
    if (code) localStorage.setItem(CODE_KEY, code);
    else localStorage.removeItem(CODE_KEY);
    return getShareCode();
  }

  function captureShareCode() {
    var params = new URLSearchParams(location.search);
    var t = params.get('t');
    if (t && t.trim() && !isRetired(t)) setShareCode(t);
    return getShareCode();
  }

  // After making a new share code, an earlier page in the browser's history still has the old one in its address.
  function isRetired(code) {
    return (localStorage.getItem(OLD_KEY) || '').split(',').indexOf(String(code).trim().toUpperCase()) !== -1;
  }

  function replaceShareCode(code) {
    localStorage.setItem(OLD_KEY, [getShareCode()].concat((localStorage.getItem(OLD_KEY) || '').split(',')).filter(Boolean).slice(0, 10).join(','));
    return setShareCode(code);
  }

  function clearShareCode() {
    localStorage.removeItem(CODE_KEY);
  }

  function shareUrl(href) {
    var url = new URL(href || location.href, location.href);
    var code = getShareCode();
    if (code) url.searchParams.set('t', code);
    url.hash = '';
    return url.toString();
  }

  function getSessionToken() {
    return localStorage.getItem(SESSION_KEY) || '';
  }

  function setSession(sessionToken, contributor) {
    if (sessionToken) localStorage.setItem(SESSION_KEY, sessionToken);
    else localStorage.removeItem(SESSION_KEY);
    if (contributor) localStorage.setItem(ME_KEY, JSON.stringify(contributor));
    else localStorage.removeItem(ME_KEY);
  }

  function getMe() {
    try {
      return JSON.parse(localStorage.getItem(ME_KEY) || 'null');
    } catch (e) {
      return null;
    }
  }

  function isSignedIn() {
    return !!(getSessionToken() && getMe());
  }

  function signOutLocal() {
    setSession('', null);
  }

  global.TreeAccess = {
    getShareCode: getShareCode,
    setShareCode: setShareCode,
    replaceShareCode: replaceShareCode,
    captureShareCode: captureShareCode,
    clearShareCode: clearShareCode,
    shareUrl: shareUrl,
    getSessionToken: getSessionToken,
    setSession: setSession,
    getMe: getMe,
    isSignedIn: isSignedIn,
    signOutLocal: signOutLocal
  };
})(typeof window !== 'undefined' ? window : this);
