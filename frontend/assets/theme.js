/* Runs in <head> so the saved theme is applied before the first paint. */
(() => {
  'use strict';
  const KEY = 'certichain-theme';
  const root = document.documentElement;
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const saved = () => {
    try { const v = localStorage.getItem(KEY); return v === 'dark' || v === 'light' ? v : null; }
    catch (_) { return null; }
  };
  const apply = theme => {
    root.dataset.theme = theme;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#17263a' : '#ffffff');
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
      const label = theme === 'dark' ? 'Use light theme' : 'Use dark theme';
      button.setAttribute('aria-label', label);
      button.title = label;
      button.querySelector('use')?.setAttribute('href', '/assets/icons.svg#' + (theme === 'dark' ? 'sun' : 'moon'));
    });
  };
  const current = () => saved() || (media.matches ? 'dark' : 'light');
  apply(current());
  try { if (localStorage.getItem('certichain-sidebar') === 'mini') root.dataset.side = 'mini'; } catch (_) { /* full sidebar */ }
  media.addEventListener?.('change', () => apply(current()));
  document.addEventListener('DOMContentLoaded', () => {
    apply(current());
    document.querySelectorAll('[data-theme-toggle]').forEach(button => button.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, next); } catch (_) { /* theme still changes for this page */ }
      apply(next);
    }));
  });
})();
