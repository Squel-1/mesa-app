// Uygulama görüntüleri: oklarla geçiş ve tıklayınca büyütme
(function () {
  var strip = document.querySelector('.gallery');
  var figs = Array.prototype.slice.call(strip.querySelectorAll('figure'));
  var dots = document.querySelector('.dots');
  var viewer = document.querySelector('.viewer');
  var big = viewer.querySelector('img');
  var count = viewer.querySelector('.count');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var current = 0;
  var opened = 0;

  function wrap(i) { return (i + figs.length) % figs.length; }

  function mark(i) {
    current = i;
    figs.forEach(function (f, n) { f.classList.toggle('active', n === i); });
    Array.prototype.forEach.call(dots.children, function (d, n) {
      d.setAttribute('aria-current', n === i ? 'true' : 'false');
    });
  }

  function go(i, instant) {
    var f = figs[wrap(i)];
    mark(wrap(i));
    strip.scrollTo({
      left: f.offsetLeft - (strip.clientWidth - f.offsetWidth) / 2,
      behavior: instant || calm ? 'instant' : 'smooth'
    });
  }

  function show(i) {
    opened = wrap(i);
    var img = figs[opened].querySelector('.phone[data-lang="' + document.documentElement.lang + '"] img');
    big.src = img.src;
    big.alt = img.alt;
    count.textContent = (opened + 1) + ' / ' + figs.length;
  }

  figs.forEach(function (f, i) {
    var d = document.createElement('button');
    d.type = 'button';
    d.setAttribute('aria-label', String(i + 1));
    d.addEventListener('click', function () { go(i); });
    dots.appendChild(d);
    f.addEventListener('click', function (e) {
      if (!e.target.closest('.phone')) return;
      show(i);
      viewer.showModal();
    });
  });

  document.querySelectorAll('.carousel .nav').forEach(function (b) {
    b.addEventListener('click', function () { go(current + Number(b.dataset.step)); });
  });
  viewer.querySelectorAll('.nav').forEach(function (b) {
    b.addEventListener('click', function () { show(opened + Number(b.dataset.step)); });
  });

  // Parmakla kaydırınca ortadaki görseli işaretle
  var timer;
  strip.addEventListener('scroll', function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      var mid = strip.scrollLeft + strip.clientWidth / 2;
      var best = 0;
      figs.forEach(function (f, n) {
        var dist = function (x) { return Math.abs(x.offsetLeft + x.offsetWidth / 2 - mid); };
        if (dist(f) < dist(figs[best])) best = n;
      });
      mark(best);
    }, 120);
  });

  viewer.addEventListener('click', function (e) {
    if (e.target === viewer || e.target.closest('.close')) viewer.close();
  });
  viewer.addEventListener('close', function () { go(opened, true); });
  viewer.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') show(opened - 1);
    if (e.key === 'ArrowRight') show(opened + 1);
  });
  var startX = null;
  viewer.addEventListener('touchstart', function (e) { startX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  viewer.addEventListener('touchend', function (e) {
    if (startX === null) return;
    var dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 45) show(opened + (dx < 0 ? 1 : -1));
    startX = null;
  });

  window.addEventListener('resize', function () { go(current, true); });
  go(0, true);
})();
