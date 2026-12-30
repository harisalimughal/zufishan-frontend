// Login page — role-based form copy switching + basic client-side validation.
// Role copy lives in window.roleTranslations (js/i18n-login.js), keyed by language then role.

let currentActiveRole = 'learner';

function selectRole(role){
  currentActiveRole = role;
  document.querySelectorAll('.role-btn').forEach(b => b.classList.toggle('active', b.dataset.role === role));
  renderRoleCopy();
}

function renderRoleCopy(){
  const lang = window.currentLang || 'en';
  const d = (window.roleTranslations && window.roleTranslations[lang] && window.roleTranslations[lang][currentActiveRole])
    || window.roleTranslations.en[currentActiveRole];

  document.getElementById('formTitle').textContent = d.title;
  document.getElementById('formSub').textContent = d.sub;
  document.getElementById('idLabel').textContent = d.idLabel;
  document.getElementById('fieldNote').textContent = d.note;
  document.getElementById('submitBtn').textContent = d.submit;
  document.getElementById('signupNote').innerHTML = d.signup;
  document.getElementById('sideHeadline').textContent = d.sideHeadline;
  document.getElementById('sideBody').textContent = d.sideBody;
  if (new URLSearchParams(window.location.search).get('registered') === '1') {
    document.getElementById('registrationStatus').textContent = lang === 'ur'
      ? 'اکاؤنٹ بن گیا ہے۔ اپنی ای میل اور پاسورڈ سے سائن ان کریں۔'
      : 'Your account was created. Sign in with your email and password.';
  }
  const banner = document.getElementById('statusBanner');
  if (d.banner) {
    banner.classList.add('show');
    document.getElementById('statusText').textContent = d.banner;
  } else {
    banner.classList.remove('show');
  }
}

// re-render role copy in the new language whenever the toggle is used
window.onLanguageChange = function(){ renderRoleCopy(); };

document.querySelectorAll('.role-btn').forEach(btn => {
  btn.addEventListener('click', () => selectRole(btn.dataset.role));
});

function isValidEmail(v){
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}
function handleSubmit(){
  const idInput = document.getElementById('identifier');
  const idError = document.getElementById('identifierError');
  const val = idInput.value.trim();

  const passInput = document.getElementById('password');
  const passError = document.getElementById('passwordError');

  let valid = true;

  const ok = isValidEmail(val);

  if (!ok) {
    idInput.classList.add('invalid');
    idError.classList.add('show');
    valid = false;
  } else {
    idInput.classList.remove('invalid');
    idError.classList.remove('show');
  }

  if (!passInput.value) {
    passInput.classList.add('invalid');
    passError.classList.add('show');
    valid = false;
  } else {
    passInput.classList.remove('invalid');
    passError.classList.remove('show');
  }

  if (!valid) return false;

  const button = document.getElementById('submitBtn');
  if (button.disabled) return false;
  const role = currentActiveRole;
  const status = document.getElementById('loginStatus');
  status.textContent = '';
  button.disabled = true;
  const showError = (en, ur) => { status.textContent = window.currentLang === 'ur' ? ur : en; };
  const destination = {
    learner: '/profile', teacher: '/teacher-dashboard', vendor: '/vendor-dashboard', admin: '/admin-dashboard',
  };

  (async () => {
    try {
      const res = await window.zfApi.post('/auth/login', { email: val, password: passInput.value });
      if (role !== currentActiveRole || !button.isConnected) return;
      const result = res.data?.data;
      const token = result?.tokens?.accessToken;
      if (!res.ok || res.data?.success !== true || typeof token !== 'string' || !token) {
        if ([400, 401, 403].includes(res.status)) {
          showError('The email or password is incorrect.', 'ای میل یا پاسورڈ غلط ہے۔');
        } else if (res.status === 429) {
          showError('Too many requests. Wait a few minutes before trying again.', 'بہت زیادہ درخواستیں موصول ہوئیں۔ چند منٹ بعد دوبارہ کوشش کریں۔');
        } else {
          showError('Sign-in is unavailable. Please try again.', 'سائن ان دستیاب نہیں۔ دوبارہ کوشش کریں۔');
        }
        return;
      }
      if (window.zfSession.roleFor(result.user?.role) !== role) {
        showError('Choose the sign-in option for your account.', 'اپنے اکاؤنٹ کے لیے درست سائن ان اختیار منتخب کریں۔');
        return;
      }
      window.zfSession.clear();
      window.zfApi.setToken(token, document.getElementById('staySignedIn').checked);
      if (window.zfApi.getToken() !== token) throw new Error('Session storage unavailable');
      window.zfSession.save(result.user);
      window.location.assign(destination[role]);
    } catch {
      showError('Sign-in is unavailable. Please try again.', 'سائن ان دستیاب نہیں۔ دوبارہ کوشش کریں۔');
    } finally {
      button.disabled = false;
    }
  })();
  return false;
}

renderRoleCopy();
