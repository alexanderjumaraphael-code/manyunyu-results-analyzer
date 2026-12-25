const status = document.getElementById('connection');
function updateConnection(){status.textContent = navigator.onLine ? 'Online' : 'Offline';}
updateConnection();
window.addEventListener('online', updateConnection);
window.addEventListener('offline', updateConnection);
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {
      status.textContent = navigator.onLine ? 'Online' : 'Offline';
    });
  });
}
