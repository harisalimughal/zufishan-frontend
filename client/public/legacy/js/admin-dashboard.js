(() => {
  const api = window.zfApi;
  const byId = id => document.getElementById(id);
  function text(tag, content) {
    const node = document.createElement(tag);
    node.textContent = content;
    return node;
  }
  function button(label, action) {
    const node = text('button', label);
    node.type = 'button';
    node.className = 'btn xs '+(['Flag','Reject','Request revision'].includes(label)?'btn-ghost':'btn-primary');
    node.onclick = action;
    return node;
  }
  async function load(section, count, endpoint, render, empty) {
    const list = byId(section);
    list.textContent = 'Loading…';
    const response = await api.get(endpoint);
    if (!list.isConnected) return;
    if (!response.ok || !Array.isArray(response.data?.data)) {
      list.textContent = 'Unable to load this queue. Reload to try again.';
      return;
    }
    byId(count).textContent = response.data.data.length;
    list.replaceChildren(...response.data.data.map(render));
    if (!list.children.length) list.textContent = empty;
  }
  async function save(row, status, request, refresh) {
    const controls = [...row.querySelectorAll('button')];
    controls.forEach(control => { control.disabled = true; });
    status.textContent = 'Saving…';
    const result = await request();
    if (!row.isConnected) return;
    if (result.ok) await refresh();
    else {
      status.textContent = result.error || 'The change could not be saved.';
      controls.forEach(control => { control.disabled = false; });
    }
  }
  let teachers = null;
  const courses = async () => {
    if (!teachers) {
      const result = await api.get('/admin/course-teachers');
      if (result.ok && Array.isArray(result.data?.data)) teachers = result.data.data;
    }
    return load('moderationList', 'statModeration', '/admin/course-moderation', course => {
    const row = text('div', '');
    row.className = 'td-content-row';
    const status = text('p', course.moderationStatus);
    status.setAttribute('role', 'status');
    const flag = course.moderationStatus === 'PUBLISHED';
    const action = button(flag ? 'Flag' : 'Publish', () => save(row, status,
      () => api.patch('/admin/course-moderation/' + encodeURIComponent(course.id), { status: flag ? 'FLAGGED' : 'PUBLISHED' }), courses));
    row.append(text('strong', course.title), text('p',course.description), status, action);
      if(course.moderationStatus==='REVIEW') row.append(button('Request revision',()=>save(row,status,()=>api.patch('/admin/course-moderation/'+course.id,{status:'FLAGGED'}),courses)));
    if (teachers) {
      const label = text('label', 'Assigned teacher');
      const select = document.createElement('select');
      select.append(new Option('Unassigned', ''), ...teachers.map(teacher => new Option(teacher.fullName, teacher.id)));
      select.value = course.teacherId || '';
      label.append(select);
      const assignmentStatus = text('p', '');
      assignmentStatus.setAttribute('role', 'status');
      const assign = button('Save teacher', async () => {
        assign.disabled = true;
        const result = await api.patch('/admin/course-moderation/' + encodeURIComponent(course.id) + '/teacher',
          { teacherId: select.value || null });
        if (!assign.isConnected) return;
        assignmentStatus.textContent = result.ok ? 'Teacher assignment saved.' : (result.error || 'Unable to save teacher assignment.');
        assign.disabled = false;
      });
      row.append(label, assign, assignmentStatus);
    } else {
      row.append(text('p', 'Teacher accounts could not be loaded.'));
    }
    return row;
    }, 'No courses to moderate.');
  };
  const vendors = () => load('vendorList', 'statVendors', '/admin/marketplace/vendor-applications', vendor => {
    const row = text('div', '');
    row.className = 'td-review-item';
    const status = text('p', 'Pending review');
    status.setAttribute('role', 'status');
    const reason = document.createElement('input');
    reason.setAttribute('aria-label', 'Rejection reason for ' + vendor.businessName);
    reason.placeholder = 'Rejection reason';
    const base = '/admin/marketplace/vendors/' + encodeURIComponent(vendor.id);
    row.append(text('strong', vendor.businessName), status);
    if (vendor.proof) {
      try {
        const proof = new URL(vendor.proof);
        if (proof.protocol === 'https:') {
          const link = text('a', 'Review submitted proof');
          link.href = proof.href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          row.append(link);
        }
      } catch { /* Proof is not an external URL. */ }
    }
    row.append(button('Approve', () => save(row, status, () => api.post(base + '/approval'), vendors)),
      reason, button('Reject', () => {
        const rejectionReason = reason.value.trim();
        if (rejectionReason.length < 3) {
          status.textContent = 'Enter a rejection reason.';
          reason.focus();
          return;
        }
        save(row, status, () => api.post(base + '/rejection', { rejectionReason }), vendors);
      }));
    return row;
  }, 'No pending vendor applications.');

  async function setupSettlements() {
    const form = byId('vendorSettlementForm');
    const select = byId('settlementVendor');
    const status = byId('settlementStatus');
    const submit = form.querySelector('button');
    submit.disabled = true;
    const response = await api.get('/admin/marketplace/vendors');
    if (!form.isConnected) return;
    if (!response.ok || !Array.isArray(response.data?.data)) {
      status.textContent = 'Unable to load vendors. Reload to try again.';
      return;
    }
    select.replaceChildren(new Option('Select vendor', ''), ...response.data.data.map(vendor => new Option(vendor.businessName, vendor.id)));
    submit.disabled = response.data.data.length === 0;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const time = new Date(byId('settlementTime').value);
      if (!Number.isFinite(time.getTime()) || time.getTime() > Date.now()) {
        status.textContent = 'Enter the date and time of a completed transfer.';
        return;
      }
      submit.disabled = true;
      status.textContent = 'Recording settlement…';
      const result = await api.post('/admin/marketplace/vendors/' + encodeURIComponent(select.value) + '/settlements', {
        reference: byId('settlementReference').value.trim(),
        amount: byId('settlementAmount').value.trim(),
        settledAt: time.toISOString(),
      });
      if (!form.isConnected) return;
      status.textContent = result.ok ? 'External settlement recorded.' : (result.error || 'Unable to record settlement.');
      if (result.ok) form.reset();
      submit.disabled = false;
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const list = byId('moderationList');
    if (!list || list.dataset.initialized) return;
    list.dataset.initialized = 'true';
    byId('scholarList').textContent = 'Scholar credential review is not connected.';
    byId('fatwaOversightList').textContent = 'Fatwa oversight is not connected.';
    byId('reportsList').textContent = 'User reports are not connected.';
    for (const id of ['statScholars', 'statReports']) byId(id).textContent = '—';
    courses();
    vendors();
    setupSettlements();
    const form=byId('categoryForm');
    if(form) form.onsubmit=async e=>{
      e.preventDefault();
      const r=await api.post('/marketplace/products/categories',Object.fromEntries(new FormData(form)));
      form.querySelector('p').textContent=r.ok?'Category saved':r.error;
      if(r.ok) form.reset();
    };
  });
})();
