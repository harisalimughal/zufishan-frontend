(() => {
  const form=document.getElementById('passwordForm');
  if(!form) return;
  form.onsubmit=async e=>{
    e.preventDefault();
    const status=form.querySelector('[role=status]');
    const {currentPassword,newPassword,confirm}=Object.fromEntries(new FormData(form));
    if(newPassword!==confirm){status.textContent='Passwords do not match.';return;}
    const button=form.querySelector('button');
    button.disabled=true;
    const r=await window.zfApi.request('/auth/change-password',{method:'PUT',body:JSON.stringify({currentPassword,newPassword})});
    status.textContent=r.ok?'Password updated.':r.data?.errors?.[0]?.message||r.error;
    if(r.ok) form.reset();
    button.disabled=false;
  };
})();
