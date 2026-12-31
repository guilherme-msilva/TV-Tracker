const serverUrlInput = document.getElementById('serverUrl');
const apiTokenInput = document.getElementById('apiToken');
const statusEl = document.getElementById('status');

chrome.storage.sync.get(['serverUrl', 'apiToken'], ({ serverUrl, apiToken }) => {
  serverUrlInput.value = serverUrl || 'https://tv.no-ip.org';
  apiTokenInput.value = apiToken || '';
});

document.getElementById('saveBtn').addEventListener('click', () => {
  const serverUrl = serverUrlInput.value.trim().replace(/\/+$/, '');
  const apiToken = apiTokenInput.value.trim();
  chrome.storage.sync.set({ serverUrl, apiToken }, () => {
    statusEl.textContent = 'Configuração salva!';
    setTimeout(() => (statusEl.textContent = ''), 2500);
  });
});
