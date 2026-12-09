/**
 * FamilyTree's settings for the shared feedback report button (assets/js/components/feedback-report.js,
 * synced from cursor-sites-shared/feedback/; don't edit that copy). Loaded before it.
 * Spec: cursor-sites-shared/feedback/FEEDBACK_REPORT.md. Server: supabase/functions/familytree-api/feedback.ts.
 */
var FeedbackReportConfig = {
  cachePrefix: 'familytree-shell-',
  /** Fired by FamilyTreeUI.refreshMe() once the server has confirmed who is signed in (and their role). */
  accountEvent: 'familytree-account-change',
  /** Tree admins only. Keep in step with mayReport() in supabase/functions/familytree-api/feedback.ts. */
  canReport: function () {
    var A = window.TreeAccess;
    if (!A || !A.isSignedIn() || !A.getShareCode()) return false;
    var me = A.getMe();
    return !!(me && me.role === 'admin');
  },
  submit: function (payload) {
    return FamilyTreeAPI.submitFeedback(payload);
  },
  /** The Reports page. */
  reportsUrl: function () {
    return 'feedback.html';
  },
  /** The dialog uses FamilyTree's sheet, field and button styles. */
  ui: {
    card: 'sheet feedback-dialog__card',
    head: 'sheet__head',
    title: 'feedback-dialog__title',
    aside: 'small',
    body: 'sheet__body',
    hint: 'muted small',
    error: 'feedback-dialog__error small',
    actions: 'sheet__foot',
    field: 'field',
    label: 'field__label',
    input: 'field__input',
    button: 'btn',
    primary: 'btn--primary',
    quiet: 'btn--ghost',
    small: 'btn--sm'
  }
};
