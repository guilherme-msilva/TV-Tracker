chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== 'SCROBBLE') return;

  chrome.storage.sync.get(['serverUrl', 'apiToken'], async ({ serverUrl, apiToken }) => {
    if (!serverUrl || !apiToken) {
      sendResponse({ ok: false, error: 'Configure a URL e o Token na extensão.' });
      return;
    }

    const base = serverUrl.replace(/\/+$/, '');
    try {
      const res = await fetch(`${base}/api/episodes/scrobble`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiToken}`,
        },
        body: JSON.stringify(msg.payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        chrome.notifications.create({
          type: 'basic',
          iconUrl: `${base}/icons/icon-192.png`,
          title: 'TV Tracker — Episódio marcado!',
          message: `${data.show} — T${data.season}E${data.episode}`,
        });
        sendResponse({ ok: true, data });
      } else {
        sendResponse({ ok: false, error: data.error || `HTTP ${res.status}` });
      }
    } catch (err) {
      sendResponse({ ok: false, error: String(err) });
    }
  });

  return true;
});
