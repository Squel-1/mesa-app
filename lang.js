(function () {
  var root = document.documentElement;
  function pick() {
    var q = new URLSearchParams(location.search).get('lang');
    if (q === 'tr' || q === 'en') return q;
    try { var s = localStorage.getItem('mesa_lang'); if (s === 'tr' || s === 'en') return s; } catch (e) {}
    return (navigator.language || 'tr').toLowerCase().indexOf('tr') === 0 ? 'tr' : 'en';
  }
  function set(l) {
    root.lang = l;
    document.querySelectorAll('.lang button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.set === l ? 'true' : 'false');
    });
    var t = root.getAttribute('data-title-' + l);
    if (t) document.title = t;
    try { localStorage.setItem('mesa_lang', l); } catch (e) {}
  }
  set(pick());
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.lang button');
    if (b) set(b.dataset.set);
  });
})();
