// WebClient PC · HMI 4.9.3
const CACHE_NAME = 'simuplc-web-hmi-4.9.3';
const CONTROL_SHELL = [
  "./assets/logo/am4.png",
  "./assets/logo/aq.png",
  "./assets/logo/cpu8.png",
  "./assets/logo/cpu8hv.png",
  "./assets/logo/cpu9.png",
  "./assets/logo/cpu9hv.png",
  "./assets/logo/dm8.png",
  "./assets/logo/dm8hv.png",
  "./assets/logo/dm9.png",
  "./assets/logo/dm9hv.png",
  "./assets/logo/power.svg",
  "./assets/js/split-view.js",
  "./assets/css/split-view.css",
  "./docs/audio/motor-continuo.mp3",
  "./docs/audio/motor-potente.mp3",
  "./docs/audio/motor-directo.mp3",
  "./docs/audio/motor-progresivo.mp3",
  "./docs/audio/motor-agudo.mp3",
  "./docs/audio/motor-suave.mp3",
  "./docs/audio/motor-industrial.mp3",
  "./docs/audio/motor-variador.mp3",
  "./",
  "./index.html",
  "./control.html",
  "./control.html?v=493-logo",
  "./ladder_mobile_compact.html",
  "./ladder_mobile_compact.html?v=25.3",
  "./assets/css/edit-tools.css",
  "./assets/css/editor-themes.css",
  "./assets/js/core/editor-themes.js",
  "./assets/js/fbd/fbd-groups.js",
  "./assets/js/fbd/fbd-labels.js",
  "./assets/js/fbd/fbd-movement-service.js",
  "./assets/js/fbd/fbd-segments.js",
  "./assets/js/fbd/fbd-simulation-view.js",
  "./assets/js/fbd/fbd-wiring-service.js",
  "./assets/js/shared/branch-routes.js",
  "./assets/js/shared/edit-history.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./assets/css/app.css",
  "./assets/js/main.js",
  "./assets/js/core/app-config.js",
  "./assets/js/core/storage-safe.js",
  "./assets/js/core/project-schema.js",
  "./assets/js/core/plc-profile.js?v=16",
  "./assets/js/core/editor-frame-bridge.js",
  "./assets/js/core/editor-service.js",
  "./assets/js/fbd/fbd-simulation-engine.js",
  "./assets/js/fbd/fbd-simulation-service.js",
  "./assets/js/fbd/fbd-selection-service.js",
  "./assets/js/fbd/fbd-wire-geometry.js",
  "./assets/js/fbd/fbd-component-service.js",
  "./assets/js/shared/analog-block-catalog.js",
  "./assets/js/fbd/fbd-analog-service.js",
  "./assets/js/shared/text-palette.js",
  "./assets/js/fbd/fbd-documentation-service.js",
  "./assets/js/core/project-repository.js",
  "./assets/js/core/project-io.js",
  "./assets/js/core/phase1-bootstrap.js",
  "./assets/js/core/recovery-manager.js",
  "./assets/js/core/action-controller.js",
  "./assets/js/pid/pid-fbd-extension.js",
  "./assets/js/codegen/esp32-codegen.js?v=5",
  "./assets/js/codegen/mcu-codegen-controller.js?v=5",
  "./assets/js/control/control-host.js?v=25",
  "./assets/js/codegen/variable-manager.js",
  "./assets/js/core/plc-profile-ui.js?v=16",
  "./assets/js/hmi-processes-v435.js?v=4713",
  "./assets/js/hmi-mixer.js?v=4713",
  "./assets/js/hmi-network-v440.js?v=4713",
  "./assets/js/hmi-air.js?v=480",
  "./assets/js/machine-audio.js?v=4713",
  "./assets/js/hmi-hoses.js?v=4713",
  "./assets/css/hmi-conveyor-v460.css",
  "./assets/js/hmi-liquid-v467.js?v=4713",
  "./assets/js/hmi-gear-v467.js",
  "./assets/js/hmi-motor-v462.js?v=4713",
  "./assets/js/hmi-pump-v450.js?v=4713",
  "./assets/js/hmi-valve-v440.js",
  "./assets/js/webusb-serial-v21.js?v=12",
  "./assets/js/hmi-global-control-v23.js?v=25",
  "./assets/js/core/unified-project-manager-v19.js?v=25.2",
  "./assets/js/core/pdf-composer-v25.js?v=25.4",
  "./assets/css/hmi-design.css?v=4714",
  "./assets/js/hmi-editor.js?v=4713",
  "./assets/js/hmi-design.js?v=412b",
  "./assets/js/ladder/ladder-wiring-service.js",
  "./assets/js/ladder/ladder-documentation-service.js",
  "./assets/js/ladder/ladder-analog-input-service.js",
  "./assets/js/ladder/ladder-analog-processing-service.js",
  "./assets/js/pid/pid-ladder-extension.js",
  "./assets/js/core/ladder-foundation.js",
  "./assets/js/core/ladder-host-bridge.js",
  "./assets/js/ladder/ladder-plc-profile.js?v=16",
  "./assets/js/core/ladder-recovery-bridge.js"
];
const APP_SHELL = [
  "./arduino512.jpg",
  "./assets/js/arduino-uno-programmer-v1.js",
  "./assets/js/codegen/esp32-codegen.js",
  "./assets/js/codegen/mcu-codegen-controller.js",
  "./assets/js/control/control-editor.js",
  "./assets/js/control/control-host.js",
  "./assets/js/core/pdf-composer-v25.js",
  "./assets/js/core/plc-profile-ui.js",
  "./assets/js/core/plc-profile.js",
  "./assets/js/core/unified-project-manager-v19.js",
  "./assets/js/hmi-global-control-v23.js",
  "./assets/js/ladder/ladder-plc-profile.js",
  "./assets/js/webusb-serial-v21.js",
  "./icons/cursos.png",
  "./icons/icon-144.png",
  "./icons/icon-152.png",
  "./icons/icon-384.png",
  "./icons/icon-512.png",
  "./icons/icon-72.png",
  "./icons/icon-96.png",
  "./icons/icon-clean-sim.png",
  "./icons/icon-fbd.png",
  "./icons/icon-ladder.png",
  "./icons/miscursos.png",
  "./icons/tiktok.png",
  "./icons/tutorial_logicsoft.png",
  "./icons/youtube.png",
  "./privacy.html",
  "./service-worker.js",
  "./terms.html"
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all([
        cache.addAll(CONTROL_SHELL.map(url => new Request(url, {cache:'reload'}))),
        Promise.allSettled(APP_SHELL.filter(url => !CONTROL_SHELL.includes(url))
          .map(url => cache.add(new Request(url, {cache:'reload'}))))
      ])
    )
  );
});

self.addEventListener('activate', (event) => {
  // La instalación refresca Control en la caché actual sin purgar datos del origen.
  event.waitUntil(Promise.all([
    caches.delete('simuplc-web-hmi-4.7.1'),
    self.clients.claim()
  ]));
});

async function localFallback(request, url) {
  const cache = await caches.open(CACHE_NAME);
  const direct = await cache.match(request);
  if (direct) return direct;
  // Las URLs internas suelen llevar ?v=...; la copia precargada no.
  const clean = new Request(url.origin + url.pathname, {method:'GET'});
  const cleanHit = await cache.match(clean, {ignoreSearch:true});
  if (cleanHit) return cleanHit;
  if (request.mode === 'navigate') return (await cache.match('./index.html'));
  return Response.error();
}

async function networkFirst(request, url) {
  try {
    const fresh = await fetch(request, {cache:'no-store'});
    if (fresh && fresh.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, fresh.clone()).catch(() => {});
    }
    return fresh;
  } catch (_error) {
    return localFallback(request, url);
  }
}

async function cacheFirst(request, url) {
  const cached = await localFallback(request, url);
  if (cached && cached.type !== 'error') return cached;
  const response = await fetch(request);
  if (response && response.ok) {
    const cache = await caches.open(CACHE_NAME);
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const request = event.request;
  const url = new URL(request.url);

  // APIs externas (Billing/backend/licencias) nunca se falsifican con caché.
  if (url.origin !== self.location.origin) {
    event.respondWith(fetch(request, {cache:'no-store'}));
    return;
  }

  const isNavigation = request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  // Todo JavaScript y CSS de la app consulta primero la red. Así los nuevos modales
  // y compiladores no quedan congelados en la caché de una instalación anterior.
  const isAppCode = /\.(?:js|css)$/i.test(url.pathname);
  event.respondWith((isNavigation || isAppCode) ? networkFirst(request, url) : cacheFirst(request, url));
});
