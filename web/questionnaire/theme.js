(() => {
  const key = 'zhihu-knowledge-display-mode';
  let theme = 'warm';
  try { if (localStorage.getItem(key) === 'arcade') theme = 'arcade'; } catch { /* Storage may be disabled. */ }
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.surface = 'app';
  function apply(mode, persist = true) {
    theme = mode === 'arcade' ? 'arcade' : 'warm';
    document.documentElement.dataset.theme = theme;
    let persisted = true;
    if (persist) { try { localStorage.setItem(key, theme); } catch { persisted = false; } }
    document.querySelectorAll('[data-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === theme)));
    const feedback = document.getElementById('theme-feedback');
    if (feedback) feedback.textContent = `正在使用${theme === 'arcade' ? '街机复古' : '简约温馨'}${persisted ? '，已记住你的选择。' : '。本次选择已应用。'}`;
    document.dispatchEvent(new CustomEvent('zhitan:theme', { detail: theme }));
  }
  document.addEventListener('DOMContentLoaded', () => {
    apply(theme);
    document.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => apply(button.dataset.mode)));
  });
  window.addEventListener('storage', event => { if (event.key === key) apply(event.newValue, false); });
})();
