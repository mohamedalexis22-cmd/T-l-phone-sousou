// Remplit les informations de l'organisateur (réglées dans l'admin)
fetch('/api/legal-info', { cache: 'no-store' })
  .then((r) => r.json())
  .then((d) => {
    const set = (cls, v) => document.querySelectorAll('.' + cls).forEach((el) => (el.textContent = v));
    set('org-name', d.org_name);
    set('org-address', d.org_address);
    set('org-email', d.org_email);
    set('legal-version', d.version);
    set('event', d.event);
    document.querySelectorAll('.org-email-link').forEach((a) => (a.href = 'mailto:' + d.org_email));
  })
  .catch(() => {});
