// Preserve the desktop preference independently of the phone drawer.
(() => {
  document.addEventListener('DOMContentLoaded', () => {
    const app=document.querySelector('.app');
    const toggle=app?.querySelector('#sidebarToggle');
    const sidebar=app?.querySelector('.sidebar');
    if(!toggle || !sidebar || toggle.dataset.bound) return;
    toggle.dataset.bound='true';
    const small=matchMedia('(max-width: 900px)');
    const abort=new AbortController();
    const options={signal:abort.signal};
    const observer=new MutationObserver(()=>{
      if(!app.isConnected){abort.abort();observer.disconnect();}
    });
    observer.observe(document.body,{childList:true,subtree:true});
    sidebar.id ||= 'siteNavigation';
    toggle.setAttribute('aria-controls',sidebar.id);
    function show(open){
      app.classList.toggle('sidebar-open',open);
      toggle.setAttribute('aria-expanded',String(open));
      sidebar.inert=!open;
    }
    function reset(){
      let open=true;
      try{open=localStorage.getItem('zf_sidebar_open')!=='false';}catch{}
      show(!small.matches && open);
    }
    reset();
    small.addEventListener('change',reset,options);
    toggle.addEventListener('click',()=>{
      const open=!app.classList.contains('sidebar-open');
      show(open);
      if(small.matches && open) sidebar.querySelector('a')?.focus();
      if(!small.matches) try{localStorage.setItem('zf_sidebar_open',String(open));}catch{}
    },options);
    const close=()=>{show(false);toggle.focus();};
    app.querySelector('.sidebar-overlay')?.addEventListener('click',close,options);
    sidebar.addEventListener('click',event=>{
      if(small.matches && event.target.closest('a')) show(false);
    },options);
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape' && small.matches && app.classList.contains('sidebar-open')) close();
    },options);
  },{once:true});
})();
