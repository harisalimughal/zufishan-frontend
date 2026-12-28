(() => {
  const root=document.getElementById('studio');
  if(!root || root.dataset.ready) return;
  root.dataset.ready='true';
  const api=window.zfApi;
  const vendor=!!document.getElementById('statListings');
  const tutor=!!document.querySelector('a[href="#studio"]');
  let selected,tab='Overview',courses=[],categories=[];
  const date=value=>new Date(value).toLocaleString();
  function el(tag,text='',cls=''){
    const n=document.createElement(tag);
    n.textContent=text;
    n.className=cls;
    return n;
  }
  const notice=el('p');
  notice.setAttribute('role','status');
  const panel=el('div');
  root.replaceChildren(notice,panel);
  function button(text,fn){
    const b=el('button',text,'btn btn-primary sm');
    b.type='button';
    b.onclick=fn;
    return b;
  }
  function link(parent,url,label){
    if(!url?.startsWith('https://')) return;
    const a=el('a',label,'btn btn-primary sm');
    a.href=url;
    a.target='_blank';
    a.rel='noopener noreferrer';
    parent.append(a);
  }
  function card(parent,label){
    const box=el('section');
    box.append(el('h3',label));
    parent.append(box);
    return box;
  }
  function form(parent,save,label){
    const f=el('form');
    const submit=button(label);
    submit.type='submit';
    const error=el('p','','error');
    error.setAttribute('role','alert');
    f.append(error,submit);
    f.onsubmit=async e=>{
      e.preventDefault();
      submit.disabled=true;
      try{
        const values=Object.fromEntries(new FormData(f));
        for(const input of f.querySelectorAll('input[type=number]')) values[input.name]=input.value===''?null:input.valueAsNumber;
        await save(values,e.submitter);
      }catch(err){error.textContent=err.message;}
      finally{submit.disabled=false;}
    };
    parent.append(f);
    return f;
  }
  function field(f,key,label,type='text',value='',optional=false){
    const wrap=el('label',label);
    const n=el(Array.isArray(type)?'select':type==='textarea'?'textarea':'input');
    if(Array.isArray(type)) for(const [id,name] of type) n.add(new Option(name,id));
    else if(type!=='textarea') n.type=type;
    n.name=key;
    if(value!==null && value!=='') n.value=value;
    if(type==='number') n.min=0;
    if(type==='textarea') n.minLength=10;
    n.required=!optional;
    wrap.append(n);
    f.insertBefore(wrap,f.querySelector('.error'));
    return n;
  }
  async function save(path,body){
    const r=await api.post(path,body);
    if(!r.ok) throw Error(r.data?.errors?.map(e=>e.field+' '+e.message).join(', ')||r.error||'Could not save');
    if(path==='/studio/courses') selected=r.data.data.id;
    await load('Saved');
  }
  function courseForm(parent,c={}){
    const f=form(parent,v=>save('/studio/courses',{id:c.id,...v}),'Save course');
    field(f,'title','Course title','text',c.title);
    field(f,'category','Category','text',c.category);
    field(f,'level','Level','text',c.level||'Beginner');
    field(f,'description','Description (10–3,000 characters)','textarea',c.description).maxLength=3000;
    field(f,'moderationStatus','Visibility',[['DRAFT','Private draft'],['REVIEW','Submit for admin approval']]);
    if(c.moderationStatus==='PUBLISHED') f.prepend(el('p','Saving changes hides this course from learners until it is approved again.'));
  }
  function render(){
    panel.replaceChildren();
    if(tutor){
      const create=el('details');
      create.append(el('summary','Create a course'));
      courseForm(create);
      panel.append(create);
    }
    if(!courses.length){panel.append(el('p',tutor?'Create your first course to start teaching.':'No active published courses.'));return;}
    const c=courses.find(item=>item.id===selected)||courses[0];
    selected=c.id;
    const picker=el('select');
    picker.setAttribute('aria-label','My courses');
    for(const course of courses) picker.add(new Option(course.title+(tutor?' · '+course.moderationStatus:''),course.id));
    picker.value=selected;
    picker.onchange=()=>{selected=picker.value;render();};
    panel.append(el('h2','My courses ('+courses.length+')'),picker);
    const tabs=el('div','','choices');
    for(const name of ['Overview','Classes & recordings','Attendance','Assignments',...(tutor?['Students']:[])]){
      const b=button(name,()=>{tab=name;render();});
      b.setAttribute('aria-pressed',String(name===tab));
      tabs.append(b);
    }
    panel.append(tabs);
    const action=body=>save('/studio/courses/'+c.id,body);
    const now=Date.now();
    const events=c.calendarEvents;
    const members=c.enrollments;
    if(tab==='Overview'){
      const box=card(panel,c.title);
      box.append(el('p',c.description),el('p',c.instructorName+' · '+c.level));
      if(tutor){
        box.append(el('p','Active learners · '+members.length+' | Classes · '+events.length+' | Assignments · '+c.assignments.length));
        const edit=el('details');edit.append(el('summary','Edit course or submit for review'));courseForm(edit,c);box.append(edit);
      }else{
        box.append(el('p',members[0].progressPercent+'% of assignments graded'));
        const next=events.filter(e=>Date.parse(e.endTime)>=now).reverse()[0];
        if(next){box.append(el('p',next.title+' · '+date(next.startTime)));link(box,next.location,'Join class');}
        else box.append(el('p','No upcoming classes'));
      }
    }
    if(tab==='Students'){
      if(!members.length) panel.append(el('p','No enrolled learners yet.'));
      for(const m of members){
        const logs=c.attendanceLogs.filter(a=>a.userId===m.userId);
        const graded=c.assignments.flatMap(a=>a.submissions).filter(s=>s.userId===m.userId && s.status==='GRADED');
        const box=card(panel,m.user.fullName);
        box.append(el('p','Enrolled '+date(m.enrolledAt)),el('p',logs.filter(a=>['PRESENT','LATE'].includes(a.status)).length+' of '+logs.length+' marked sessions attended'),
          el('p',m.progressPercent+'% of assignments graded · '+(graded.length?'Average '+Math.round(graded.reduce((sum,s)=>sum+s.score,0)/graded.length)+'/100':'No scores yet')));
      }
    }
    if(tab==='Classes & recordings'){
      if(tutor && c.moderationStatus==='PUBLISHED'){
        const f=form(card(panel,'Schedule a class'),v=>save('/calendar-events/teacher/live',{...v,courseId:c.id,startTime:new Date(v.startTime).toISOString(),endTime:new Date(v.endTime).toISOString()}),'Schedule');
        field(f,'title','Topic');
        field(f,'startTime','Starts (local time)','datetime-local');
        field(f,'endTime','Ends (local time)','datetime-local');
        field(f,'location','HTTPS meeting link','url');
      }else if(tutor) panel.append(el('p','Publish this course before scheduling classes.'));
      if(!events.length) panel.append(el('p','No classes scheduled.'));
      for(const e of events){
        const box=card(panel,e.title);
        box.append(el('p',date(e.startTime)+' – '+date(e.endTime)));
        if(Date.parse(e.endTime)>now) link(box,e.location,tutor?'Open meeting':'Join meeting');
        link(box,e.recordingUrl,'Watch recording');
        const endpoint='/api/studio/recordings/'+e.id;
        const auth={Authorization:'Bearer '+api.getToken()};
        const uploaded=e.recordingUrl?.startsWith('private:');
        if(uploaded) box.append(button('Play recording',async ev=>{
          const btn=ev.currentTarget;
          btn.disabled=true;
          try{
            const r=await fetch(endpoint,{headers:auth});
            if(!r.ok) throw Error();
            const player=el('video');
            player.controls=true;
            player.style.width='100%';
            player.src=URL.createObjectURL(await r.blob());
            const cleanup=new MutationObserver(()=>{
              if(!player.isConnected){URL.revokeObjectURL(player.src);cleanup.disconnect();}
            });
            cleanup.observe(document.body,{childList:true,subtree:true});
            btn.replaceWith(player);
          }catch{btn.disabled=false;notice.textContent='Could not load recording.';}
        }));
        if(tutor){
          if(Date.parse(e.startTime)>now) box.append(button('Cancel class',async()=>{
            if(confirm('Cancel this class for all learners?')) try{await action({kind:'cancel',id:e.id});}catch(err){notice.textContent=err.message;}
          }));
          const f=form(box,v=>action({kind:'recording',id:e.id,recordingUrl:v.url||null}),'Save recording');
          field(f,'url',uploaded?'HTTPS link (leave blank and save to remove uploaded video)':'HTTPS recording link (clear to remove)','url',uploaded?'':e.recordingUrl,true);
          const upload=form(box,async()=>{
            const file=input.files[0];
            if(file.size>104857600) throw Error('Choose an MP4 up to 100 MB');
            const r=await fetch(endpoint,{method:'PUT',headers:{...auth,'Content-Type':'video/mp4'},body:file});
            if(!r.ok) throw Error((await r.json()).message||'Upload failed');
            await load('Recording uploaded');
          },'Upload MP4');
          const input=field(upload,'video','Class video (up to 100 MB)','file');
          input.accept='video/mp4';
        }
      }
    }
    if(tab==='Attendance'){
      const started=events.filter(e=>Date.parse(e.startTime)<=now);
      if(!started.length) panel.append(el('p','Attendance opens when a class starts.'));
      for(const e of started){
        const box=card(panel,e.title+' · '+date(e.startTime));
        if(!members.length) box.append(el('p','No enrolled students.'));
        for(const m of members){
          const log=c.attendanceLogs.find(a=>a.classId===e.id&&a.userId===m.userId);
          if(!tutor){box.append(el('p',log?.status||'Unmarked'));continue;}
          const f=form(box,v=>action({kind:'attendance',classId:e.id,userId:m.userId,status:v.status}),'Save attendance');
          field(f,'status',m.user.fullName,[['','Unmarked'],['PRESENT','Present'],['LATE','Late'],['ABSENT','Absent'],['LEAVE','Excused']],log?.status);
        }
      }
    }
    if(tab==='Assignments'){
      if(tutor){
        const f=form(card(panel,'New assignment'),v=>action({...v,kind:'assignment',dueDate:new Date(v.dueDate).toISOString()}),'Assign');
        field(f,'title','Title');field(f,'description','Instructions (at least 10 characters)','textarea');field(f,'dueDate','Deadline (local time)','datetime-local');
      }
      if(!c.assignments.length) panel.append(el('p','No assignments yet.'));
      for(const a of c.assignments){
        const box=card(panel,a.title);
        box.append(el('p',a.description),el('p','Due '+date(a.dueDate)));
        if(tutor) box.append(el('p',a.submissions.length+' submissions'));
        else if(!a.submissions.length){
          if(Date.parse(a.dueDate)<now) box.append(el('p','Deadline passed'));
          else field(form(box,v=>save('/studio/submit',{...v,assignmentId:a.id}),'Submit final answer'),'content','Answer (10–3,000 characters)','textarea').maxLength=3000;
        }
        for(const s of a.submissions){
          box.append(el('h4',s.user.fullName),el('p',s.content),el('p',s.score==null?'Awaiting review':s.score+'/100 · '+s.feedback));
          if(tutor){
            const f=form(box,v=>action({...v,kind:'grade',id:s.id}),'Save grade');
            field(f,'score','Score out of 100','number',s.score).max=100;
            field(f,'feedback','Feedback','text',s.feedback).maxLength=150;
          }
        }
      }
    }
  }
  async function photo(file){
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5000000) throw Error('Select JPEG, PNG or WebP images under 5 MB.');
    const bitmap=await createImageBitmap(file);
    const canvas=el('canvas');
    const scale=Math.min(1,640/Math.max(bitmap.width,bitmap.height));
    canvas.width=bitmap.width*scale;canvas.height=bitmap.height*scale;
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    bitmap.close();
    return canvas.toDataURL('image/jpeg',0.78);
  }
  const identity=name=>name.normalize('NFKC').toLowerCase().replace(/[\s!-/:-@[-`{-~–—،]+/gu,'');
  let inventory=[];
  function productForm(parent,p={}){
    const f=form(parent,async v=>{
      const files=Array.from(input.files);
      if(files.length>4) throw Error('Select at most four photos');
      const images=files.length?await Promise.all(files.map(photo)):remove.checked?[]:(p.images||[]).map(i=>i.imageUrl);
      delete v.photos;delete v.remove;
      await save('/studio/inventory',{...v,id:p.id,updatedAt:p.updatedAt,images,sku:v.sku.trim()||null,isActive:v.isActive==='true'});
    },p.id?'Save changes':'Create listing');
    field(f,'name','Product name','text',p.name);
    field(f,'categoryId','Category',categories.map(c=>[c.id,c.name]),p.categoryId);
    field(f,'description','Description (10–3,000 characters). Use **bold** or *italic*.','textarea',p.description).maxLength=3000;
    field(f,'sku','SKU (optional)','text',p.sku,true);
    for(const [key,label] of [['price','Regular price'],['discountPrice','Sale price (optional)'],['deliveryFee','Delivery per unit']]){
      field(f,key,label+' · PKR','number',p[key]??(key==='deliveryFee'?0:''),key==='discountPrice').step='0.01';
    }
    field(f,'stock','Units available','number',p.stock??0);
    field(f,'lowStockThreshold','Warn me at this quantity','number',p.lowStockThreshold??5);
    field(f,'isActive','Visibility',[['true','Public'],['false','Hidden']],String(p.isActive??true));
    const input=field(f,'photos','Replace photos (up to 4)','file','',true);
    input.multiple=true;input.accept='image/jpeg,image/png,image/webp';
    const remove=field(f,'remove','Remove existing photos','checkbox','',true);
    if(!p.id) remove.parentElement.hidden=true;
  }
  async function load(message=''){
    const r=await api.get('/studio/'+(vendor?'inventory':'courses'));
    if(!root.isConnected) return;
    notice.textContent=message;
    if(!r.ok){notice.textContent=r.error||'Could not load data';panel.replaceChildren(button('Retry',()=>load()));return;}
    if(!vendor){courses=r.data.data;render();return;}
    const {products,categories:options}=r.data.data;
    categories=options;inventory=products;
    document.getElementById('statListings').textContent=products.length;
    panel.replaceChildren();
    if(!categories.length){panel.append(el('p','An administrator must add a product category first.'));return;}
    const create=el('details');create.append(el('summary','Add product'));productForm(create);panel.append(create);
    const low=products.filter(p=>p.isActive&&p.stock<=p.lowStockThreshold);
    if(low.length) panel.append(el('p','Restock soon · '+low.map(p=>p.name+' ('+p.stock+')').join(', '),'error'));
    if(!products.length) panel.append(el('p','No products yet.'));
    for(const p of products){
      const box=card(panel,p.name);
      box.className='inventory-item';
      const photos=el('div','','inventory-photos');
      for(const photo of p.images||[]){
        if(!/^(https:\/\/|data:image\/jpeg;base64,)/.test(photo.imageUrl)) continue;
        const img=el('img');img.src=photo.imageUrl;img.alt=p.name;img.loading='lazy';
        photos.append(img);
      }
      if(!photos.childElementCount) photos.textContent='No photo';
      box.prepend(photos);
      box.append(el('p',p.description.replace(/\*+/g,''),'item-description'));
      if(p.sku) box.append(el('small','SKU · '+p.sku));
      const stockForm=form(box,async v=>{
        const r=await api.patch('/studio/inventory/'+p.id+'/stock',{stock:v.stock,updatedAt:p.updatedAt});
        if(!r.ok) throw Error(r.error||'Unable to update stock');
        await load('Quantity updated for '+p.name);
      },'Update quantity');
      stockForm.className='stock-form';
      const units=field(stockForm,'stock','Units available','number',p.stock);
      units.id='units-'+p.id;units.max=1000000;
      units.setAttribute('aria-label','Units available for '+p.name);
      box.append(el('p',(p.isActive?'Public':'Hidden')+' · PKR '+(p.discountPrice??p.price)+' · '+(p.stock?p.stock+' in stock':'Out of stock')));
      box.append(stockForm);
      const edit=el('details');edit.append(el('summary','Edit listing'));productForm(edit,p);box.append(edit);
    }
  }
  load();
})();
