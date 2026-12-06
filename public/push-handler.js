self.addEventListener('push', (event) => {
  if (!event.data) return

  try {
    const payload = event.data.json()
    const title = payload.title || 'CapyStock'
    const options = {
      body: payload.body || '',
      icon: payload.icon || '/capy-stock-icon.svg',
      badge: payload.badge || '/capy-stock-icon.svg',
      data: payload.data || {},
      vibrate: [100, 50, 100],
      tag: payload.data?.type || 'capystock-alert',
      renotify: true,
    }
    event.waitUntil(self.registration.showNotification(title, options))
  } catch {
    const text = event.data.text()
    event.waitUntil(
      self.registration.showNotification('CapyStock', {
        body: text,
        icon: '/capy-stock-icon.svg',
      })
    )
  }
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = event.notification.data?.url || '/'
  const fullTargetUrl = new URL(targetUrl, self.location.origin).href

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus()
          if ('navigate' in client && targetUrl !== '/') {
            client.navigate(fullTargetUrl)
          }
          return
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(fullTargetUrl)
      }
    })
  )
})
