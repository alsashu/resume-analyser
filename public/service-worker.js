// Service Worker for Resume Screening Tool PWA

const CACHE_NAME = "resume-screening-v1";
const urlsToCache = [
  "/",
  "/index.html",
  "/app.js",
  "/manifest.json",
  "https://cdnjs.cloudflare.com/ajax/libs/bootstrap/5.1.3/css/bootstrap.min.css",
  "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css",
  "https://cdnjs.cloudflare.com/ajax/libs/bootstrap/5.1.3/js/bootstrap.bundle.min.js",
];

// Install event - cache resources
self.addEventListener("install", function (event) {
  console.log("Service Worker installing...");
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      console.log("Opened cache");
      return cache.addAll(urlsToCache);
    })
  );
});

// Fetch event - serve from cache when offline
self.addEventListener("fetch", function (event) {
  // Skip non-HTTP requests (chrome-extension, file://, etc.)
  if (
    !event.request.url.startsWith("http://") &&
    !event.request.url.startsWith("https://")
  ) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then(function (response) {
      // Return cached version or fetch from network
      if (response) {
        return response;
      }

      // Clone the request because it's a stream that can only be consumed once
      const fetchRequest = event.request.clone();

      return fetch(fetchRequest)
        .then(function (response) {
          // Check if we received a valid response
          if (
            !response ||
            response.status !== 200 ||
            response.type !== "basic"
          ) {
            return response;
          }

          // Only cache if it's an HTTP request
          if (
            event.request.url.startsWith("http://") ||
            event.request.url.startsWith("https://")
          ) {
            // Clone the response because it's a stream that can only be consumed once
            const responseToCache = response.clone();

            caches
              .open(CACHE_NAME)
              .then(function (cache) {
                // Only cache GET requests
                if (event.request.method === "GET") {
                  try {
                    cache.put(event.request, responseToCache);
                  } catch (error) {
                    console.log("Failed to cache:", event.request.url, error);
                  }
                }
              })
              .catch(function (error) {
                console.log("Cache operation failed:", error);
              });
          }

          return response;
        })
        .catch(function (error) {
          console.log("Fetch failed for:", event.request.url, error);

          // If fetch fails and we're requesting HTML, return offline page
          if (event.request.destination === "document") {
            return caches.match("/index.html");
          }

          // For API requests, return a custom offline response
          if (
            event.request.url.includes("/upload") ||
            event.request.url.includes("/screen") ||
            event.request.url.includes("/job-descriptions") ||
            event.request.url.includes("/export")
          ) {
            return new Response(
              JSON.stringify({
                error:
                  "You are offline. Please check your internet connection.",
                offline: true,
              }),
              {
                status: 503,
                statusText: "Service Unavailable",
                headers: {
                  "Content-Type": "application/json",
                },
              }
            );
          }

          throw error;
        });
    })
  );
});

// Activate event - clean up old caches
self.addEventListener("activate", function (event) {
  console.log("Service Worker activating...");
  event.waitUntil(
    caches.keys().then(function (cacheNames) {
      return Promise.all(
        cacheNames.map(function (cacheName) {
          if (cacheName !== CACHE_NAME) {
            console.log("Deleting old cache:", cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});

// Handle messages from the main application
self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Background sync for offline data
self.addEventListener("sync", function (event) {
  if (event.tag === "background-sync") {
    event.waitUntil(syncOfflineData());
  }
});

async function syncOfflineData() {
  try {
    // Sync any offline data when connection is restored
    console.log("Background sync triggered");

    // Notify the main application that sync is happening
    const clients = await self.clients.matchAll();
    clients.forEach((client) => {
      client.postMessage({
        type: "SYNC_STARTED",
      });
    });

    console.log("Background sync completed");
  } catch (error) {
    console.error("Background sync failed:", error);
  }
}
