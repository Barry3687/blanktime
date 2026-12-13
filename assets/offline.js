// 註冊離線快取（sw.js）。本機預覽預設不啟用，避免舊快取干擾開發與回歸頁；
// 本機要測時在網址加 ?sw=1，或設 localStorage「blanktime:sw-test」為 1。
(() => {
  'use strict';
  if (!('serviceWorker' in navigator) || window.top !== window) return;
  const local = ['127.0.0.1', 'localhost'].includes(location.hostname);
  let testing = false;
  try { testing = new URLSearchParams(location.search).has('sw') || localStorage.getItem('blanktime:sw-test') === '1'; } catch {}
  if (local && !testing) {
    navigator.serviceWorker.getRegistrations().then(rows => rows.forEach(row => row.unregister())).catch(() => {});
    return;
  }
  const hadController = !!navigator.serviceWorker.controller;
  // 新版接手時，已開著的頁面仍是舊程式：提示重新整理，不自動換掉正在用的畫面。
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    window.BlanktimeLearningUI?.toast('網站已更新到新版本。', { action: { label: '重新整理', run: () => location.reload() } });
  });
  const register = () => navigator.serviceWorker.register('sw.js', { scope: './' }).catch(error => console.warn('離線快取未啟用：', error.message));
  if (document.readyState === 'complete') register(); else window.addEventListener('load', register, { once: true });
})();
