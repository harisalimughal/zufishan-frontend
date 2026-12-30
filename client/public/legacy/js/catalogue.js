(() => {
  const grid = document.getElementById('courseGrid');
  const search = document.getElementById('courseSearch');
  const status = document.getElementById('catalogueStatus');
  const slug = new URLSearchParams(window.location.search).get('course');
  let courses = [];

  function node(tag, text, className) {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    return element;
  }
  function card(course) {
    const element = node('article', '', 'course-card-lg');
    const body = node('div', '', 'cbody');
    body.append(node('h2', course.title), node('p', course.instructorName),
      node('p', [course.category, course.level].filter(Boolean).join(' · ')));
    if (slug) {
      body.append(node('p', course.description));
      const enroll=node('button','Enroll in course','btn btn-primary');
      enroll.onclick=async()=>{
        if(!window.zfApi.getToken()){location.href='/login';return;}
        enroll.disabled=true;
        const r=await window.zfApi.post('/enrollments/courses/'+course.id,{});
        if(r.ok||r.status===409) location.href='/profile';
        else {status.textContent=r.data?.message||'Unable to enroll';enroll.disabled=false;}
      };
      body.append(enroll);
      if(window.zfApi.getToken()){
        window.zfApi.get('/enrollments').then(r=>{
          if(r.data?.data?.enrollments?.some(item=>item.courseId===course.id && item.status==='ACTIVE')){
            enroll.textContent='Open my courses';
            enroll.onclick=()=>{location.href='/profile';};
          }
        });
      }
    } else {
      const link = node('a', 'View course', 'btn btn-primary sm');
      link.href = '/courses?course=' + encodeURIComponent(course.detailSlug);
      body.append(link);
    }
    element.append(body);
    return element;
  }
  function render() {
    const query = search.value.trim().toLocaleLowerCase();
    const visible = courses.filter(course => [course.title, course.instructorName, course.category]
      .some(value => value.toLocaleLowerCase().includes(query)));
    grid.replaceChildren(...visible.map(card));
    status.textContent = visible.length ? '' : (query ? 'No courses match your search.' : 'No published courses are available.');
  }
  async function load() {
    const response = await window.zfApi.get(slug ? '/courses/detail/' + encodeURIComponent(slug) : '/courses');
    if (!grid.isConnected) return;
    if (!response.ok) {
      grid.replaceChildren();
      status.textContent = response.status === 404 ? 'This course is unavailable.' : 'Unable to load the catalogue. Reload to retry.';
      return;
    }
    courses = slug ? [response.data] : response.data;
    render();
  }
  if (slug) {
    search.hidden = true;
    const back = node('a', 'Back to courses');
    back.href = '/courses';
    status.before(back);
  } else {
    search.addEventListener('input', render);
  }
  load();
})();
