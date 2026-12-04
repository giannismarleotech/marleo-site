(function () {
  'use strict';
  const form = document.getElementById('boost-form');
  if (!form) return;
  const fields = document.getElementById('application-fields');
  const status = document.getElementById('form-status');
  const button = form.querySelector('button[type="submit"]');
  const closeAt = Date.parse('2026-12-13T23:59:00+01:00');
  const announcement = Date.parse('2026-12-14T00:00:00+01:00');
  const labels = {website: 'Custom website', branding: 'Branding package', 'ai-pilot': 'AI pilot', masterclass: 'AI masterclass'};
  let busy = false;
  let submitted = false;
  let reference = null;

  function updateDeadline() {
    const closed = Date.now() >= closeAt;
    const notice = document.getElementById('closed-message');
    notice.hidden = !closed;
    if (Date.now() >= announcement) notice.textContent = 'Applications have closed. Selected businesses are contacted by email on 14 December 2026.';
    fields.disabled = closed || submitted;
    return closed;
  }
  updateDeadline();
  setInterval(updateDeadline, 30000);
  document.addEventListener('visibilitychange', updateDeadline);
  document.querySelectorAll('[data-prize]').forEach(link => {
    link.addEventListener('click', () => {
      if (!fields.disabled) form.elements.prize.value = link.dataset.prize;
    });
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || submitted || updateDeadline()) return;
    if (!form.reportValidity()) return;
    const get = name => form.elements[name].value.trim();
    if (!get('naam') || !get('bedrijf') || !labels[get('prize')] || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(get('email')) || get('business').length < 20 || get('ambition').length < 30) {
      status.dataset.state = 'error';
      status.textContent = 'Please enter your contact details, choose a prize and tell us about your business and plans.';
      return;
    }
    reference = reference || 'BOOST-' + crypto.randomUUID();
    const description = [
      'MARLEO BUSINESS BOOST — DECEMBER 2026',
      'Application reference: ' + reference,
      'Preferred prize: ' + labels[get('prize')],
      'Website / social profile: ' + (get('website') || 'Not supplied'),
      'Business: ' + get('business'),
      'Motivation and goals: ' + get('ambition'),
      'Campaign details and privacy notice accepted: yes',
      'Winners announced: 14 December 2026',
      'Closing time: 13 December 2026, 23:59 Europe/Brussels. Use the server receipt time to assess eligibility.'
    ].join('\n\n');
    const payload = {naam: get('naam'), bedrijf: get('bedrijf'), email: get('email').toLowerCase(), telefoon: '', bericht: description, bron: 'business-boost-2026', website_url: get('website_url')};
    busy = true;
    button.disabled = true;
    form.setAttribute('aria-busy', 'true');
    button.textContent = 'Sending your application…';
    status.dataset.state = 'pending';
    status.textContent = 'Please keep this page open while we register your application.';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
      const response = await fetch('https://ufzwdhbrmycjtlewstaw.supabase.co/functions/v1/aanvraag', {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload), signal: controller.signal
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error('Application could not be confirmed');
      submitted = true;
      fields.disabled = true;
      status.dataset.state = 'success';
      status.textContent = 'Your application has been received. We’ll contact selected businesses by email on 14 December 2026. Your reference is ' + reference + '.';
      button.textContent = 'Application received';
      status.tabIndex = -1;
      status.focus();
    } catch (error) {
      status.dataset.state = 'error';
      status.textContent = 'We could not confirm your application. Your answers are still here. Please retry, or email info@marleo.tech with reference ' + reference + '.';
      button.textContent = 'Retry application';
    } finally {
      clearTimeout(timeout);
      busy = false;
      form.removeAttribute('aria-busy');
      button.disabled = submitted || updateDeadline();
    }
  });
})();
