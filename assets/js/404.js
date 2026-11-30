(function () {
  var pathEl = document.getElementById('nf-path');
  var path = location.pathname || '/';
  try {
    path = decodeURIComponent(path);
  } catch (error) {
    path = location.pathname || '/';
  }
  if (path.length > 80) path = path.slice(0, 77) + '…';
  if (pathEl) pathEl.textContent = path;

  var back = document.getElementById('nf-back');
  if (back) {
    back.addEventListener('click', function () {
      if (history.length > 1) history.back();
      else location.href = '/';
    });
  }
})();
