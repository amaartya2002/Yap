self.addEventListener('push', (event) => {
  let payload = {
    title: 'Yap',
    body: 'Someone is speaking live.',
    fromUserId: '',
    tag: 'yap-live',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.title === 'string' && parsed.title) payload.title = parsed.title;
        if (typeof parsed.body === 'string' && parsed.body) payload.body = parsed.body;
        if (typeof parsed.fromUserId === 'string') payload.fromUserId = parsed.fromUserId;
        if (typeof parsed.tag === 'string' && parsed.tag) payload.tag = parsed.tag;
      }
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      vibrate: [220, 100, 220, 100, 320],
      tag: payload.tag,
      renotify: true,
      requireInteraction: true,
      data: { fromUserId: payload.fromUserId },
      actions: [{ action: 'listen', title: 'Listen live' }],
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const fromUserId =
    event.notification && event.notification.data && typeof event.notification.data.fromUserId === 'string'
      ? event.notification.data.fromUserId
      : '';
  const targetUrl = fromUserId ? `/?peer=${encodeURIComponent(fromUserId)}` : '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          return client.focus().then(() => {
            if (fromUserId) {
              client.postMessage({ type: 'yap:open-peer', userId: fromUserId });
            }
          });
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
