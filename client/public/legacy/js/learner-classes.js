(() => {
  const root = document.getElementById('learnerClasses');
  const status = document.getElementById('learnerClassesStatus');
  window.zfApi.get('/calendar-events/learner/live').then(response => {
    if (!root.isConnected) return;
    const classes = response.data?.data;
    if (!response.ok || !Array.isArray(classes)) {
      status.textContent = 'Unable to load classes. Reload to try again.';
      return;
    }
    status.textContent = classes.length ? '' : 'No upcoming classes in your enrolled courses.';
    const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    root.replaceChildren(...classes.map(event => {
      const item = document.createElement('li');
      item.textContent = event.title + ' · ' + event.course.title + ' · ' + date.format(new Date(event.startTime));
      return item;
    }));
  });
})();
