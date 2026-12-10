importScripts('https://cdn.jsdelivr.net/npm/idb@7/build/umd.js');

const CACHE_NAME = 'app-cache-v3';

const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/css/style.css',
    '/js/db.js',
    '/js/app.js',
    '/manifest.json',
    'https://cdn.jsdelivr.net/npm/idb@7/build/umd.js',
    'https://cdn.tailwindcss.com',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css'
];

// FASE DE INSTALACIÓN (Precaché del App Shell)
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(async cache => {
            for (const asset of STATIC_ASSETS) {
                try {
                    await cache.add(asset);
                } catch (err) {
                    console.warn('SW: No se pudo cachear:', asset);
                }
            }
        }).then(() => self.skipWaiting())
    );
});

// FASE DE ACTIVACIÓN (Toma de control)
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))
        ).then(() => self.clients.claim())
    );
});

// FASE FETCH: Estrategia Cache First (Caché primero con respaldo en Red)
self.addEventListener('fetch', event => {
    // Interceptamos la respuesta HTTP
    event.respondWith(
        // 1. Buscamos si el recurso solicitado ya está guardado en la caché
        caches.match(event.request)
            .then(responseInCache => {
                // Si se encuentra en caché, lo devolvemos desde el disco local
                if (responseInCache) {
                    console.log('SW: Sirviendo desde Caché ->', event.request.url);
                    return responseInCache;
                }

                // Si no está en caché, intentamos obtenerlo de la red (Internet)
                console.log('SW: No está en caché. Buscando en Red ->', event.request.url);
                return fetch(event.request);
            })
            .catch(error => {
                console.error('SW: Error en fetch y recurso no disponible en caché:', error);
                // Opcional: Aquí podríamos retornar una página de fallback offline personalizada
            })
    );
});

self.addEventListener('sync', event => {
    console.log('[SW] Evento Sync disparado:', event.tag);

    if (event.tag === 'sync-nuevos-posts') {
        event.waitUntil(enviarPostsEncolados());
    }
});

async function enviarPostsEncolados() {
    try {
        const db = await idb.openDB('devconnect-db', 2);
        const postsPendientes = await db.getAll('sync-posts');

        console.log(`[SW] Procesando ${postsPendientes.length} publicaciones pendientes...`);

        for (const post of postsPendientes) {
            try {
                console.log('[SW] Sincronizando con el servidor ->', post.nota);

                const tx = db.transaction('sync-posts', 'readwrite');
                await tx.objectStore('sync-posts').delete(post.id);
                await tx.done;
                console.log(`[SW] Post ${post.id} sincronizado y eliminado de la cola.`);
            } catch (errorEnvio) {
                console.error('[SW] Error al enviar post individual:', errorEnvio);
                throw errorEnvio;
            }
        }
    } catch (error) {
        console.error('[SW] Error general en el proceso de Background Sync:', error);
        throw error;
    }
}