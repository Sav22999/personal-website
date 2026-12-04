/*
 * Fischietto moved to /projects/fischietto/. This replaces the service worker of the old address: it removes
 * itself and reopens the open pages at the new address (the new service worker clears the old caches).
 */
'use strict';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', event => {
    event.waitUntil(
        self.registration.unregister()
            .then(() => self.clients.matchAll({type: 'window'}))
            .then(list => Promise.all(list.map(c => c.navigate(c.url.replace('/projects/ripasso-fipav/', '/projects/fischietto/')).catch(() => null))))
    );
});
