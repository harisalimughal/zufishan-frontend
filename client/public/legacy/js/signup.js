// Signup page — role picker, multi-step flow rendering, and validation.
// Flow copy (title/sub/side text) lives in the translations dictionary
// (js/i18n-signup.js, keys flow<Role>Title/Sub/SideH/SideB) so it can
// switch language along with everything else on the page.

const flowSteps = { learner: 2, teacher: 2, vendor: 3, admin: 1 };

let currentRole = null;
let currentStep = 1;

function t(key){
  const lang = window.currentLang || 'en';
  const dict = (window.translations && window.translations[lang]) || {};
  return dict[key] !== undefined ? dict[key] : (window.translations && window.translations.en && window.translations.en[key]) || '';
}

function getFlowCopy(role){
  const cap = role.charAt(0).toUpperCase() + role.slice(1);
  return {
    title: t('flow' + cap + 'Title'),
    sub: t('flow' + cap + 'Sub'),
    sideHeadline: t('flow' + cap + 'SideH'),
    sideBody: t('flow' + cap + 'SideB')
  };
}

document.querySelectorAll('#roleGrid .role-btn').forEach(btn => {
  btn.addEventListener('click', () => startFlow(btn.dataset.role));
});

// If someone arrived via a role-specific link (e.g. the login page's
// "Create a learner account"), skip the "which role?" picker entirely —
// they already told us which one they want.
(function skipPickerIfRoleKnown(){
  const params = new URLSearchParams(window.location.search);
  const requestedRole = params.get('role');
  if (requestedRole && flowSteps.hasOwnProperty(requestedRole)) {
    startFlow(requestedRole);
  }
})();

function startFlow(role){
  currentRole = role;
  currentStep = 1;
  document.getElementById('pickerView').style.display = 'none';
  document.getElementById('flowView').style.display = 'block';
  renderFlowCopy();
  renderStep();
}

// re-render whichever role/step is currently showing, in the new language
window.onLanguageChange = function(){
  if(currentRole){
    renderFlowCopy();
    renderStep();
  }
};

function renderFlowCopy(){
  if(!currentRole) return;
  const d = getFlowCopy(currentRole);
  document.getElementById('formTitle').textContent = d.title;
  document.getElementById('formSub').textContent = d.sub;
  document.getElementById('sideHeadline').textContent = d.sideHeadline;
  document.getElementById('sideBody').textContent = d.sideBody;
}

function backToPicker(){
  document.getElementById('pickerView').style.display = 'block';
  document.getElementById('flowView').style.display = 'none';
}

function renderStep(){
  document.querySelectorAll('.step').forEach(s => {
    s.classList.toggle('active', s.dataset.flow === currentRole && parseInt(s.dataset.step) === currentStep);
  });
  const total = flowSteps[currentRole];
  const isFinal = currentStep >= total;
  const track = document.getElementById('stepTrack');
  const label = document.getElementById('stepLabel');
  if (isFinal || total <= 1) {
    track.style.display = 'none';
    label.style.display = 'none';
  } else {
    track.style.display = 'flex';
    label.style.display = 'block';
    track.innerHTML = '';
    for (let i = 1; i <= total; i++) {
      const dot = document.createElement('div');
      dot.className = 'dot' + (i < currentStep ? ' done' : i === currentStep ? ' current' : '');
      track.appendChild(dot);
    }
    label.textContent = t('stepLabel')
      .replace('{current}', currentStep)
      .replace('{total}', total);
  }
  document.getElementById('backNote').style.display = currentStep === 1 ? 'block' : 'none';
}

function nextStep(){ currentStep++; renderStep(); }
function prevStep(){ currentStep--; renderStep(); }
async function finishFlow(role){
  const status = document.getElementById('signupStatus');
  const showError = (en, ur) => { status.textContent = window.currentLang === 'ur' ? ur : en; };
  if (role !== 'learner') {
    showError('Online applications are unavailable. Your details have not been submitted.', 'آن لائن درخواستیں دستیاب نہیں ہیں۔ آپ کی تفصیلات جمع نہیں ہوئیں۔');
    return;
  }
  const button = document.getElementById('createLearnerBtn');
  if (button.disabled) return;
  const [firstName, ...surname] = document.getElementById('learnerName').value.trim().split(/\s+/);
  const email = document.getElementById('learnerEmail').value.trim();
  const password = document.getElementById('learnerPassword').value;
  status.textContent = '';
  button.disabled = true;
  try {
    const res = await window.zfApi.post('/auth/register', { firstName, lastName: surname.join(' '), email, password });
    if (!button.isConnected) return;
    if (res.ok && res.data?.success === true && res.data.data?.user?.role === 'STUDENT') {
      window.location.assign('/login?registered=1');
    } else if (res.status === 409) {
      showError('An account already exists for this email. Sign in instead.', 'اس ای میل سے پہلے ہی ایک اکاؤنٹ موجود ہے۔ سائن ان کریں۔');
    } else {
      showError('We could not create your account. Please try again.', 'اکاؤنٹ نہیں بنایا جا سکا۔ دوبارہ کوشش کریں۔');
    }
  } catch {
    showError('We could not create your account. Please try again.', 'اکاؤنٹ نہیں بنایا جا سکا۔ دوبارہ کوشش کریں۔');
  } finally {
    button.disabled = false;
  }
}

function isValidEmail(v){
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}
function goNext(role){
  const status = document.getElementById('signupStatus');
  status.textContent = '';
  if (role !== 'learner') {
    finishFlow(role);
    return;
  }
  const emailInput = document.getElementById(role + 'Email');
  const passInput = document.getElementById(role + 'Password');
  const emailError = document.getElementById(role + 'EmailError');
  const passError = document.getElementById(role + 'PasswordError');

  let valid = true;
  const emailVal = emailInput.value.trim();
  const emailOk = isValidEmail(emailVal);

  if (!emailOk) {
    emailInput.classList.add('invalid');
    emailError.classList.add('show');
    valid = false;
  } else {
    emailInput.classList.remove('invalid');
    emailError.classList.remove('show');
  }

  if (passInput.value.length < 8 || !/[A-Z]/.test(passInput.value) || !/[a-z]/.test(passInput.value) || !/[0-9]/.test(passInput.value)) {
    passInput.classList.add('invalid');
    passError.classList.add('show');
    valid = false;
  } else {
    passInput.classList.remove('invalid');
    passError.classList.remove('show');
  }

  const [firstName, ...surname] = document.getElementById('learnerName').value.trim().split(/\s+/);
  const lastName = surname.join(' ');
  if (!firstName || !lastName || firstName.length > 50 || lastName.length > 50) {
    status.textContent = window.currentLang === 'ur' ? 'اپنا پہلا اور آخری نام درج کریں۔' : 'Enter your first and last name, up to 50 characters each.';
    return;
  }
  if (!document.getElementById('learnerConsent').checked) {
    status.textContent = window.currentLang === 'ur' ? 'جاری رکھنے سے پہلے شرائط اور رازداری کی پالیسی قبول کریں۔' : 'Accept the Terms and Privacy Policy to continue.';
    return;
  }
  if (valid) nextStep();
}

function selectChip(el){
  el.parentElement.querySelectorAll('.lang-chip').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
}
