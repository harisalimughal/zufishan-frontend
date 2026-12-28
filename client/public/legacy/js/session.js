// =========================================================
// Account display details from the authenticated backend user.
//
// Load this file LAST on every page (after any page-specific script) so
// it can safely wrap whatever that page already assigned to
// window.onLanguageChange, without the two stepping on each other.
// =========================================================

(function () {
  const SESSION_KEY = 'zf_session';

  const ROLES = {
    STUDENT: 'learner', BUYER: 'learner', TUTOR: 'teacher', VENDOR: 'vendor', ADMIN: 'admin',
  };
  const LABELS = { learner: 'Learner', teacher: 'Ustaz / Teacher', vendor: 'Vendor', admin: 'Admin' };

  function roleFor(serverRole) {
    return Object.hasOwn(ROLES, serverRole) ? ROLES[serverRole] : null;
  }

  function saveSession(user) {
    const role = roleFor(user?.role);
    if (!role || !window.zfApi?.getToken()) return null;
    const session = {
      role,
      roleLabel: LABELS[role],
      name: user.fullName || [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email || '',
      email: user.email || '',
    };
    try {
      const storage = sessionStorage.getItem('zf_token') ? sessionStorage : localStorage;
      storage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch { /* storage unavailable */ }
    return session;
  }

  function getSession() {
    try {
      if (!window.zfApi?.getToken()) return null;
      const storage = sessionStorage.getItem('zf_token') ? sessionStorage : localStorage;
      const raw = storage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
    } catch { /* storage unavailable */ }
    if (window.zfApi && window.zfApi.clearToken) {
      window.zfApi.clearToken();
    }
  }

  async function syncBackendSession() {
    const token = window.zfApi?.getToken();
    if (!token) return;
    try {
      const res = await window.zfApi.get('/auth/me');
      if (token !== window.zfApi.getToken()) return;
      if (res.ok && res.data?.success === true && saveSession(res.data.data)) {
        applySessionToPage();
      }
    } catch (e) {
      // offline / quiet fallback
    }
  }

  function applySessionToPage() {
    const session = getSession();
    if (!session) return;
    document.querySelectorAll('[data-session="name"]').forEach((el) => {
      if ('value' in el) el.value = session.name; else el.textContent = session.name;
    });
    document.querySelectorAll('[data-session="role"]').forEach((el) => {
      el.textContent = session.roleLabel;
    });
    document.querySelectorAll('[data-session="email"]').forEach((el) => {
      if ('value' in el) el.value = session.email; else el.textContent = session.email;
    });
    // Greetings like "Assalamu Alaikum, Mufti Abdul Rahman" — swap just the
    // trailing name rather than replacing the whole sentence, so it keeps
    // working across both languages without needing its own i18n key.
    document.querySelectorAll('[data-session="greeting"]').forEach((el) => {
      el.textContent = el.textContent.replace(/Ahmad Raza|Mufti Abdul Rahman|Zainab Traders|Dr\. Imran Siddiqui|احمد رضا|مفتی عبدالرحمٰن|زینب ٹریڈرز|ڈاکٹر عمران صدیقی/, session.name);
    });
  }

  // Compose with whatever the page's own script already registered for
  // language-change re-rendering (community.js, hifz.js, etc.), so
  // toggling اردو/EN re-applies the signed-in name instead of wiping it
  // back to the static demo text baked into the translations dictionary.
  const previousOnLanguageChange = window.onLanguageChange;
  window.onLanguageChange = function (lang) {
    if (typeof previousOnLanguageChange === 'function') previousOnLanguageChange(lang);
    applySessionToPage();
  };

  window.zfSession = { save: saveSession, get: getSession, clear: clearSession, apply: applySessionToPage, sync: syncBackendSession, roleFor };

  document.addEventListener('DOMContentLoaded', () => {
    applySessionToPage();
    syncBackendSession();
  });
})();
