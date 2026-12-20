// Small enhancements for the profile page. Everything here is optional:
// with scripts off, every card, link and privacy page still works.
(function () {
  'use strict';

  // Project filters
  var group = document.querySelector('.filters');
  var cards = Array.prototype.slice.call(document.querySelectorAll('#project-grid .card'));
  var status = document.querySelector('.filter-status');
  if (group && cards.length) {
    group.hidden = false;
    group.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      var pick = btn.getAttribute('data-filter');
      group.querySelectorAll('button').forEach(function (b) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      var shown = 0;
      cards.forEach(function (c) {
        var on = pick === 'All' || c.getAttribute('data-category') === pick;
        c.hidden = !on;
        if (on) shown += 1;
      });
      if (status) status.textContent = 'Showing ' + shown + (shown === 1 ? ' project' : ' projects');
    });
  }

  // Live demos: hide the Try buttons while a demo page isn't published yet.
  // Only checked on the real site, where the demos share its address.
  var sameSite = location.hostname === 'vivekstudio.github.io';
  document.querySelectorAll('.showcase[data-demo]').forEach(function (card) {
    if (!sameSite || !window.fetch) return;
    fetch(card.getAttribute('data-demo'), { method: 'HEAD', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); })
      .catch(function () {
        card.classList.add('is-offline');
        var soon = card.querySelector('.soon');
        if (soon) soon.hidden = false;
      });
  });

  // Try it here: open the demo in a panel on wide screens.
  var panel = document.querySelector('.try-panel');
  var frameBox = panel && panel.querySelector('.try-frame');
  var lastTrigger = null;
  function openPanel(url, title) {
    panel.querySelector('.try-url').textContent = url.replace(/^https:\/\//, '');
    panel.querySelector('#try-title').textContent = title;
    panel.querySelector('.try-open').href = url;
    var frame = document.createElement('iframe');
    frame.src = url;
    frame.title = title;
    frame.setAttribute('allow', 'clipboard-write');
    frameBox.replaceChildren(frame);
    panel.showModal();
  }
  if (panel && typeof panel.showModal === 'function') {
    document.addEventListener('click', function (e) {
      var link = e.target.closest('.js-try');
      if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      if (!window.matchMedia('(min-width: 760px)').matches) return; // phones open the page itself
      var card = link.closest('.showcase');
      e.preventDefault();
      lastTrigger = link;
      openPanel(link.href, (card && card.getAttribute('data-title')) || link.textContent);
    });
    panel.querySelector('.try-close').addEventListener('click', function () { panel.close(); });
    panel.addEventListener('click', function (e) { if (e.target === panel) panel.close(); });
    panel.addEventListener('close', function () {
      frameBox.replaceChildren();
      if (lastTrigger) lastTrigger.focus();
    });
  }

  // Last-updated dates for public repos, from the GitHub API.
  // Left out quietly if the request fails or hits the rate limit.
  var fmt = new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
  cards.forEach(function (card) {
    var repo = card.getAttribute('data-repo');
    var out = card.querySelector('.updated');
    if (!repo || !out || !window.fetch) return;
    var slug = repo.replace('https://github.com/', '');
    var key = 'repo-updated:' + slug;
    function show(iso) {
      var d = new Date(iso);
      if (isNaN(d)) return;
      out.textContent = 'Updated ' + fmt.format(d);
      out.hidden = false;
    }
    var cached = null;
    try { cached = sessionStorage.getItem(key); } catch (err) { /* storage off */ }
    if (cached) { show(cached); return; }
    fetch('https://api.github.com/repos/' + slug, { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(function (data) {
        if (!data.pushed_at) return;
        try { sessionStorage.setItem(key, data.pushed_at); } catch (err) { /* storage off */ }
        show(data.pushed_at);
      })
      .catch(function () { /* leave it out */ });
  });
})();
