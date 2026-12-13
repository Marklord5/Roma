document.documentElement.classList.add("js");

// ─── Configuración ─────────────────────────────────────────────

// Número de WhatsApp con lada de país, solo dígitos. Ej: "525512345678"
const WHATSAPP = "525528276864";
const FB_ID = "648121918380718";

// Clave de Google para el buscador de direcciones: va en js/config.js (no se sube a git).
// Sin clave usa el buscador gratuito, que casi no conoce números de casa.
const GOOGLE_KEY = window.GOOGLE_KEY || "";

// Opiniones reales de clientes (lo que les dijeron, con su permiso). Vacío = no se muestra la sección.
const REVIEWS = [
  // { name: "Nombre A.", event: "Boda · Neza", stars: 5, text: "Lo que les dijo el cliente.", photo: "img/foto.jpg" (opcional) },
  {
    name: "Marco C.", event: "Serenata de cumpleaños", stars: 5, photo: "img/resena-marco.jpg",
    text: "Me gustó mucho, muy amables y cantaron todas las que les pedí. Muy agradecido: mi novia se la pasó muy bien en su cumpleaños.",
  },
];

const SERVICES = [
  {
    name: "Tocada en Estado de México (zona oriente)",
    short: "Estado de México · Oriente",
    sub: "Neza, Chimalhuacán, La Paz, Chalco, Ixtapaluca, Texcoco",
    price: 2500,
    center: [19.40, -98.99],
  },
  {
    name: "Tocada en Ciudad de México",
    short: "Ciudad de México",
    price: 3000,
    center: [19.4326, -99.1332],
  },
  {
    name: "Tocada foránea (fuera del área metropolitana)",
    short: "Eventos foráneos",
    sub: "Puebla, Morelos, Hidalgo y alrededores",
    price: 3000,
    note: "El precio final depende de la distancia; te lo confirmamos por mensaje.",
    center: [19.4326, -99.1332],
    zoom: 8,
    noZones: true, // precio "desde": se confirma por mensaje según la distancia
  },
  {
    name: "Serenata entre semana (área metropolitana)",
    short: "Serenata entre semana",
    sub: "Lunes a viernes · área metropolitana",
    price: 1800,
    serenata: true,
    note: "Solo de lunes a viernes, en el área metropolitana.",
    center: [19.4326, -99.1332],
  },
];

// Precio por distancia desde donde sale el trío (Neza).
// Los km son aproximados por carretera (línea recta × 1.3).
const BASE = [19.40, -99.01]; // Nezahualcóyotl
const ZONES = [
  { upTo: 10, plus: 0 },
  { upTo: 20, plus: 500 },
  { upTo: 35, plus: 1000 },
  // más de 35 km: se cotiza por WhatsApp
];

// ─── Utilidades ────────────────────────────────────────────────

const $ = id => document.getElementById(id);
const money = n => "$" + n.toLocaleString("es-MX");
const field = id => $(id).value.trim();
const toDate = value => new Date(value + "T12:00");

// Medición (Google Tag Manager). Nunca debe romper la página: si GTM no carga, no pasa nada.
// Solo datos de categoría: jamás nombres, teléfonos, direcciones, coordenadas, canciones ni mensajes.
function measure(event, params = {}) {
  try { (window.dataLayer = window.dataLayer || []).push({ event, ...params }); } catch {}
  if (["whatsapp_click", "phone_click", "messenger_click"].includes(event)) {
    try { gtag("event", "conversion", { send_to: "AW-18623973440/oh5RCN3Oj8kdEMCQzbBF" }); } catch {}
  }
}

let current, quoteStarted, lastQuote, switched;

// ─── Opciones de servicio ──────────────────────────────────────

SERVICES.forEach(service => {
  const btn = document.createElement("button");
  btn.className = "opt";
  btn.setAttribute("aria-pressed", "false");
  btn.innerHTML = `
    <span>
      <b>${service.short}</b>
      ${service.sub ? `<small>${service.sub}</small>` : ""}
    </span>
    <span class="p serif">desde ${money(service.price)}</span>`;
  btn.onclick = () => select(service, btn);
  $("options").append(btn);
});

function setService(service, btn) {
  current = service;
  document.querySelectorAll(".opt")
    .forEach(o => o.setAttribute("aria-pressed", o === btn));
  $("svc").textContent = service.name;
  $("note").textContent = service.note || "";
  $("note").hidden = !service.note;
}

// Aviso en ventana: los cambios que hace el cotizador solo deben verse, no quedarse escondidos arriba
function notify(title, text, amount) {
  $("aviso-title").textContent = title;
  $("aviso-text").textContent = text;
  $("aviso-price").hidden = !amount;
  $("aviso-svc").textContent = current.short;
  $("aviso-amount").textContent = amount || "";
  if (!$("aviso").open) $("aviso").showModal();
}
$("aviso-ok").onclick = () => $("aviso").close();
$("aviso").onclick = e => { // tocar fuera de la tarjeta también cierra
  const r = $("aviso").getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) $("aviso").close();
};

// El servicio lo decide el lugar del pin, no el botón que tocaron (la serenata se respeta):
// cerca → CDMX o Edomex según el estado; lejos y fuera de CDMX → foráneo
function fixZone() {
  const d = km();
  if (!region || d === null || current.serenata) return;
  const near = d <= ZONES.at(-1).upTo;
  const i = near ? (region === "cdmx" ? 1 : 0) : region === "cdmx" ? 1 : 2;
  if (current === SERVICES[i]) return;

  setService(SERVICES[i], document.querySelectorAll(".opt")[i]);
  switched = true;
  const p = price();
  const exact = p !== null && !current.noZones;
  notify("Ajustamos tu cotización",
    `Tu evento es en ${REGION_NAME[region]}, ${d < 2 ? "muy cerca de nosotros" : `a unos ${d} km de nosotros`}. `
    + (exact ? "Este es tu precio:" : `Te dejamos "${current.short}" y el precio te lo damos por WhatsApp.`),
    exact && money(p) + " MXN");
}

// Estado donde cae el pin, leído del mapa (no de lo que escribió el cliente)
const REGION_NAME = { cdmx: "la Ciudad de México", edomex: "el Estado de México", otro: "otro estado" };
let region, regionId = 0;

async function findRegion(lat, lng) {
  const id = ++regionId;
  region = null;
  try {
    const text = await addressAt(lat, lng);
    if (id !== regionId) return; // el pin ya se movió
    region = /ciudad de m[eé]xico|cdmx|distrito federal/i.test(text) ? "cdmx"
      : /m[eé]x\.?$|estado de m[eé]xico|m[eé]xico$/i.test(text) ? "edomex" : "otro";
    update();
  } catch {} // sin respuesta del mapa: se queda el servicio que eligió
}

function select(service, btn) {
  setService(service, btn);
  switched = false;
  // Otra opción = otra cotización: se borra la dirección anterior para que no vuelva a ajustarla
  if (spot || field("lugar") || noAddress) setNoAddress(false, false);
  if (!quoteStarted) measure("quote_start", { service: service.short });
  quoteStarted = true;

  const result = $("result");
  result.hidden = false;
  result.classList.remove("pop");
  void result.offsetWidth; // reinicia la animación
  result.classList.add("pop");

  showMap(service.center, service.zoom || 12);
  update();
  result.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ─── Fecha y hora (flatpickr) ──────────────────────────────────

if (window.flatpickr) {
  flatpickr.localize(flatpickr.l10ns.es);
  $("fecha").type = "text";

  flatpickr("#fecha", {
    altInput: true,
    altInputClass: "pick cal",
    altFormat: "l j \\d\\e F, Y",
    dateFormat: "Y-m-d",
    minDate: "today",
    disableMobile: true,
    onChange: update,
  });
}

// Hora: lista normal (en el teléfono sale la ruedita, sin teclado). Cada 30 min, desde las 8 AM.
for (let i = 16; i < 64; i++) {
  const h = Math.floor(i / 2) % 24, m = i % 2 ? "30" : "00";
  $("hora").add(new Option(`${h % 12 || 12}:${m} ${h < 12 ? "AM" : "PM"}`));
}

// ─── Ubicación: buscador + mapa para confirmar ─────────────────

const CDMX = { lat: 19.4326, lng: -99.1332 };
let map, spot, userMoved, autoLabel, geoTimer;

function showMap(center, zoom) {
  if (!window.L) {
    document.querySelectorAll(".map-only").forEach(el => el.hidden = true);
    return;
  }

  if (!map) {
    map = L.map("map", { zoomControl: false, scrollWheelZoom: false,
      dragging: false, touchZoom: false, doubleClickZoom: false, // fijo: evita moverlo por error con el dedo
    }).setView(center, zoom);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(map);
    L.control.zoom({ position: "bottomright" }).addTo(map);

    map.on("movestart", () => $("map-box").classList.add("moving"));
    map.on("moveend", onMapMove);
  } else if (!spot) {
    map.setView(center, zoom);
  }
}

// Muestra el mapa (oculto hasta elegir una dirección) con el pin en ese punto
function goTo(lat, lng) {
  if (!map) return;
  $("map-box").hidden = false;
  map.invalidateSize();
  userMoved = true;
  map.setView([lat, lng], 17);
  hint("Así queda tu dirección en el mapa. Si no es el lugar, revisa cómo está escrita.");
}

function onMapMove() {
  $("map-box").classList.remove("moving");
  if (!userMoved) return;

  const { lat, lng } = map.getCenter();
  spot = [lat.toFixed(5), lng.toFixed(5)];
  findRegion(lat, lng);
  update();

  // Solo escribe la dirección sola si el cliente no la eligió de la lista
  if (!autoLabel && field("lugar")) return;

  clearTimeout(geoTimer); // espera a que el mapa se quede quieto
  geoTimer = setTimeout(async () => {
    try {
      const text = await addressAt(lat, lng);
      if (!spot) return; // borraron la dirección mientras se buscaba
      $("lugar").value = text;
      autoLabel = true;
      update();
    } catch {}
  }, 700);
}

// Dirección del punto del mapa: Google (trae número de casa) o, si no hay, OpenStreetMap
async function addressAt(lat, lng) {
  const g = await loadGoogle();
  if (g) {
    const { results } = await g.geocoder.geocode({ location: { lat, lng } });
    if (results[0]) return results[0].formatted_address.replace(/, (México|Mexico)$/, "");
  }
  const query = new URLSearchParams({ format: "jsonv2", "accept-language": "es", lat, lon: lng, zoom: 18 });
  const { address: a } = await (await fetch(`https://nominatim.openstreetmap.org/reverse?${query}`)).json();
  return [
    [a.road, a.house_number].filter(Boolean).join(" "),
    a.neighbourhood || a.suburb,
    a.city || a.town || a.village || a.municipality || a.county,
    a.state,
  ].filter(Boolean).join(", ");
}

function hint(text) {
  $("map-hint").textContent = text;
}

$("locate").onclick = () => {
  if (!navigator.geolocation) return hint("Tu teléfono no permite compartir la ubicación.");
  hint("Buscando tu ubicación…");
  navigator.geolocation.getCurrentPosition(
    p => { autoLabel = !field("lugar"); goTo(p.coords.latitude, p.coords.longitude); },
    () => hint("No pudimos obtener tu ubicación. Mejor escribe la dirección."),
  );
};

// No encuentra su dirección: deja el campo vacío y se acuerda por mensaje
let noAddress = false;

function setNoAddress(on, focus = true) {
  noAddress = on;
  clearTimeout(geoTimer);
  closeList();
  spot = region = null;
  userMoved = false; // si no, al recentrar el mapa pondría un pin solo
  regionId++;
  $("lugar").value = "";
  $("map-box").hidden = true;
  $("addr-box").hidden = $("no-addr").hidden = on;
  $("addr-later").hidden = !on;
  hint("Calle y número, o nombre del salón.");
  if (!on && focus) $("lugar").focus();
  update();
}

$("no-addr").onclick = () => setNoAddress(true);
$("addr-back").onclick = () => setNoAddress(false);
$("clear").onclick = () => setNoAddress(false); // borra la dirección y el pin para volver a escribirla

// ─── Sugerencias mientras escribe ──────────────────────────────
// Con GOOGLE_KEY usa Google (conoce números de casa y salones).
// Sin clave usa Photon: gratis, pero casi no tiene números de casa en México.

const list = $("sugerencias");
let results = [], active = -1, suggestTimer, requestId = 0, usingGoogle;

const PIN_ICON = `<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>`;

$("lugar").addEventListener("input", () => {
  autoLabel = false;
  $("clear").hidden = !field("lugar");
  clearTimeout(suggestTimer);
  suggestTimer = setTimeout(suggest, 300);
});

$("lugar").addEventListener("blur", closeList);

$("lugar").addEventListener("keydown", e => {
  if (list.hidden || !results.length) return;

  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    const step = e.key === "ArrowDown" ? 1 : -1;
    highlight((active + step + results.length) % results.length);
  } else if (e.key === "Enter") {
    e.preventDefault();
    pick(Math.max(active, 0));
  } else if (e.key === "Escape") {
    closeList();
  }
});

async function suggest() {
  const q = field("lugar");
  if (q.length < 3) return closeList();

  const id = ++requestId;
  try {
    const places = await loadGoogle();
    const found = places ? await googleSuggestions(q, places) : await photonSuggestions(q);
    if (id !== requestId) return; // llegó tarde: ya escribió otra cosa
    usingGoogle = !!places;
    results = found;
    renderList();
  } catch {}
}

// Google Places ─────────────────────────────────────────────────

let googleReady, sessionToken;

function loadGoogle() {
  if (!GOOGLE_KEY) return null;
  googleReady ||= new Promise((resolve, reject) => {
    window.__googleReady = resolve;
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_KEY}&v=weekly&loading=async&language=es&region=MX&callback=__googleReady`;
    script.onerror = reject;
    document.head.append(script);
  })
    .then(async () => {
      const { AutocompleteService, AutocompleteSessionToken } = await google.maps.importLibrary("places");
      const { Geocoder } = await google.maps.importLibrary("geocoding");
      return { service: new AutocompleteService(), geocoder: new Geocoder(), AutocompleteSessionToken };
    })
    .catch(() => null); // si Google falla, seguimos con Photon
  return googleReady;
}

// Usa el buscador clásico de Google (Places API), el que tiene activada la clave
async function googleSuggestions(input, g) {
  sessionToken ||= new g.AutocompleteSessionToken();
  const center = map?.getCenter() || CDMX;

  const { predictions } = await g.service.getPlacePredictions({
    input,
    sessionToken,
    language: "es",
    componentRestrictions: { country: "mx" },
    locationBias: { center: { lat: center.lat, lng: center.lng }, radius: 50000 },
  });

  return predictions.map(p => ({
    title: p.structured_formatting.main_text,
    detail: p.structured_formatting.secondary_text || "",
    label: p.description,
    approx: p.types.includes("route"), // calle sin número
    locate: async () => {
      sessionToken = null; // la búsqueda termina al elegir
      const { results } = await g.geocoder.geocode({ placeId: p.place_id });
      const loc = results[0].geometry.location;
      return { lat: loc.lat(), lng: loc.lng() };
    },
  }));
}

// Photon (respaldo gratuito) ───────────────────────────────────

async function photonSuggestions(q) {
  const center = map?.getCenter() || CDMX;
  const query = new URLSearchParams({
    q,
    limit: 12, // pide de más: la misma calle llega repetida por tramos
    lat: center.lat,
    lon: center.lng,
    bbox: "-100.6,18.2,-97.0,21.0", // Centro del país: CDMX, Edo. Méx. y estados vecinos
  });
  const search = async () => (await (await fetch(`https://photon.komoot.io/api/?${query}`)).json()).features;
  const number = houseNumber(q);

  // Con el número casi nunca encuentra nada: busca la calle sola y luego le pone el número
  // (primero lo intenta con número por calles como "Calle 5")
  let features = await search();
  if (!features.length && number) {
    query.set("q", q.replace(/(?:#|\bn[oú]m?\.?\s*)?\b\d{1,5}[a-z]?\b(?!.*\d)/i, " ").trim());
    features = await search();
  }

  return features
    .map(f => photonPlace(f, number))
    .filter((place, i, all) => all.findIndex(o => o.label === place.label) === i)
    .sort((a, b) => number ? b.isStreet - a.isStreet : 0) // con número, calles primero
    .slice(0, 6);
}

// Número exterior que escribió el cliente: "Av. Chimalhuacán 245", "Calle 5 #12", "Reforma No. 30"
const houseNumber = q =>
  q.match(/(?:#|\bn[oú]m?\.?\s*)?\b(\d{1,5}[a-z]?)\b(?!.*\d)/i)?.[1];

function photonPlace({ properties: p, geometry }, number) {
  const isStreet = p.osm_key === "highway";
  const street = [p.street, p.housenumber].filter(Boolean).join(" ");
  let title = p.name || street || p.city || p.state;

  // Photon casi no tiene números de casa: se lo ponemos a la calle
  // (sin repetirlo si ya es parte del nombre, como en "Calle 5")
  const hasNumber = new RegExp(`\\b${number}\\b`, "i").test(title);
  if (isStreet && number && !hasNumber) title += " " + number;
  const approx = isStreet && !number; // calle sin número: falta escribirlo

  const detail = [p.name && street, p.district || p.locality, p.city || p.county, p.state]
    .filter(part => part && part !== title).join(", ");
  const [lng, lat] = geometry.coordinates;
  const [w, n, e, s] = p.extent || [];

  return {
    title, detail, isStreet, approx,
    label: [title, detail].filter(Boolean).join(", "),
    // En calles damos el tramo completo: no sabemos dónde está la casa
    locate: async () => ({ lat, lng, bounds: isStreet && p.extent && [[s, w], [n, e]] }),
  };
}

// Lista ─────────────────────────────────────────────────────────

function renderList() {
  active = -1;

  if (!results.length) {
    list.innerHTML = `<li class="empty"><b>No aparece tu dirección</b><small>Toca aquí y te la pedimos por mensaje</small></li>`;
    list.firstChild.onmousedown = e => e.preventDefault(); // evita que se cierre la lista antes del toque
    list.firstChild.onclick = () => setNoAddress(true);
  } else {
    list.replaceChildren(...results.map((place, i) => {
      const li = document.createElement("li");
      li.id = "sug-" + i;
      li.setAttribute("role", "option");
      li.innerHTML = `${PIN_ICON}<span><b></b><small></small></span>`;
      li.querySelector("b").textContent = place.title;
      li.querySelector("small").textContent = place.detail;
      li.onmousedown = e => e.preventDefault(); // evita que el campo pierda el foco
      li.onclick = () => pick(i);
      return li;
    }));
    // Google pide mostrar su crédito cuando sus resultados van sin su mapa
    if (usingGoogle) list.insertAdjacentHTML("beforeend", `<li class="powered" aria-hidden="true">Búsqueda por Google</li>`);
  }

  list.hidden = false;
  $("lugar").setAttribute("aria-expanded", "true");
}

function highlight(i) {
  active = i;
  list.querySelectorAll("[role=option]").forEach((li, j) => li.setAttribute("aria-selected", j === i));
  $("lugar").setAttribute("aria-activedescendant", "sug-" + i);
}

function closeList() {
  list.hidden = true;
  $("lugar").setAttribute("aria-expanded", "false");
  $("lugar").removeAttribute("aria-activedescendant");
}

async function pick(i) {
  const place = results[i];
  $("lugar").blur(); // cierra el teclado y evita que se desfase con el texto nuevo
  $("lugar").value = place.label;
  autoLabel = false; // la eligió el cliente: no la cambies al mover el pin
  closeList();
  update();

  try {
    const { lat, lng, bounds } = await place.locate();
    goTo(lat, lng);
    if (bounds) {
      map?.fitBounds(bounds, { maxZoom: 18 });
      if (!place.approx) hint("Encontramos la calle, pero no la casa exacta. Revisa que el número de la casa esté escrito.");
    }
  } catch {
    hint("No pudimos mostrarla en el mapa, pero tu dirección sí se enviará.");
  }

  // Calle sin número: deja el cursor después de la calle para escribirlo ahí mismo
  if (place.approx) {
    const input = $("lugar");
    input.value = place.title + " " + place.label.slice(place.title.length);
    input.focus();
    input.setSelectionRange(place.title.length + 1, place.title.length + 1);
    hint("Escribe el número de la casa después del nombre de la calle.");
  }
}

// ─── Mensaje de cotización ─────────────────────────────────────

// Quita el espacio que dejamos para el número si no lo escribió
const address = () => field("lugar").replace(/\s+,/g, ",");

// Km aproximados por carretera desde Neza hasta el pin
function km() {
  if (!spot) return null;
  const rad = d => d * Math.PI / 180;
  const [lat, lng] = spot.map(Number);
  const x = rad(lng - BASE[1]) * Math.cos(rad((lat + BASE[0]) / 2));
  const y = rad(lat - BASE[0]);
  return Math.round(Math.hypot(x, y) * 6371 * 1.3);
}

// Precio según el servicio y la distancia. null = se cotiza por WhatsApp
function price() {
  const d = km();
  if (current.noZones || d === null) return current.price;
  const zone = ZONES.find(z => d <= z.upTo);
  return zone ? current.price + zone.plus : null;
}

function showPrice() {
  const p = price(), d = km();
  $("price").innerHTML = p === null ? "Te damos el precio por WhatsApp"
    : (d === null || current.noZones ? "<small>desde </small>" : "")
      + money(p);

  $("zone").hidden = current.noZones;
  $("zone").textContent =
    switched && d !== null ? `Ajustado a tu dirección (a unos ${d} km de nosotros): "${current.short}".`
    : d === null ? "Este es el precio base. Escribe la dirección y te mostramos el precio para tu zona."
    : p === null ? `El lugar queda a unos ${d} km. Mándanos tu solicitud y te damos el precio.`
    : `Precio para tu dirección (a unos ${d} km de nosotros).`;

  // Cotización completa = ya hay dirección en el mapa. Una vez por servicio y resultado, no en cada tecla.
  const quote = d === null ? null : current.short + "|" + p;
  if (quote && quote !== lastQuote) {
    measure("quote_completed", { service: current.short, quote_type: p === null || current.noZones ? "por_mensaje" : "precio_exacto" });
    if (p === null) notify("Te damos el precio por WhatsApp",
      `Tu evento queda a unos ${d} km de nosotros. Mándanos tu solicitud y te decimos el precio.`);
  }
  lastQuote = quote;
}

function message() {
  const fecha = field("fecha") && toDate(field("fecha")).toLocaleDateString("es-MX", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

  return [
    "Hola Trío Roma, quiero cotizar:",
    `• Servicio: ${current.name}`,
    // Sin precio: puede variar (días festivos, fechas especiales…) y se confirma por mensaje
    field("evento") && `• Evento: ${field("evento")}`,
    fecha           && `• Fecha: ${fecha}`,
    field("hora")   && `• Hora: ${field("hora")}`,
    noAddress ? "• Lugar: lo acordamos por mensaje" : address() && `• Lugar: ${address()}`,
    spot            && `• Mapa: https://maps.google.com/?q=${spot.join(",")}`,
    field("temas")  && `• Canciones: ${field("temas")}`,
  ].filter(Boolean).join("\n");
}

function update() {
  $("clear").hidden = !field("lugar");
  if (!current) return;
  fixZone();
  showPrice();

  const day = field("fecha") && toDate(field("fecha")).getDay();
  const isWeekend = day === 0 || day === 6;
  $("weekend").hidden = !(current.serenata && isWeekend);
  $("wa").href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message())}`;
}

// ─── Formulario y contacto ─────────────────────────────────────

$("form").addEventListener("submit", e => e.preventDefault());
$("form").addEventListener("input", update);

// Messenger no deja mandar el texto escrito: lo copiamos y explicamos cómo pegarlo
$("fb-open").href = `https://m.me/${FB_ID}`;

$("fb").onclick = async () => {
  const text = message();
  $("fb-steps").hidden = false;
  try {
    await navigator.clipboard.writeText(text);
    $("fb-copy").textContent = "✓ Ya copiamos tu solicitud.";
    $("fb-text").hidden = true;
  } catch {
    // No se pudo copiar solo: se lo mostramos para que lo copie
    $("fb-copy").textContent = "Deja el dedo apretado sobre el texto de abajo y elige Copiar.";
    $("fb-text").value = text;
    $("fb-text").hidden = false;
  }
  $("fb-steps").scrollIntoView({ behavior: "smooth", block: "center" });
};

$("wa-social").href = `https://wa.me/${WHATSAPP}`;
document.querySelectorAll(".wa-direct").forEach(a =>
  a.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent("Hola Trío Roma, quiero información para un evento.")}`);

// Compartir la página: menú del teléfono o, si no hay, copiar el link
const SITE = "https://trio-musical-cdmx.com/";

$("share").onclick = async () => {
  const data = { title: "Trío Roma", text: "Mira este trío para tu evento 🎸", url: SITE };
  if (navigator.share) {
    try { await navigator.share(data); } catch {} // cerró el menú: no pasa nada
    return;
  }
  try {
    await navigator.clipboard.writeText(SITE);
    $("share-text").textContent = "✓ Link copiado, pégalo donde quieras";
  } catch {
    $("share-text").textContent = SITE; // ni copiar se pudo: se lo mostramos
  }
  setTimeout(() => $("share-text").textContent = "Compartir con alguien", 4000);
};

// ─── Video (carga YouTube solo al tocarlo) ─────────────────────

$("yt").onclick = function () {
  this.innerHTML = `
    <iframe
      src="https://www.youtube-nocookie.com/embed/Gs9F0rgJSzE?autoplay=1&rel=0&playsinline=1"
      title="Trío Roma en vivo"
      referrerpolicy="strict-origin-when-cross-origin"
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowfullscreen></iframe>`;
  this.onclick = null;
};

// ─── Opiniones ─────────────────────────────────────────────────

// 5 estrellas llenas, medias o vacías (acepta 4.5)
const starSpans = value => [1, 2, 3, 4, 5].map(n => {
  const s = document.createElement("span");
  s.textContent = "★";
  s.className = n <= value ? "on" : n - 0.5 <= value ? "half" : "";
  return s;
});

$("reviews").append(...REVIEWS.map(r => {
  const card = document.createElement("figure");
  card.className = "review";
  card.innerHTML = `<div class="stars"></div><blockquote></blockquote><figcaption><img alt="" hidden><span><b></b><small></small></span></figcaption>`;
  if (r.photo) Object.assign(card.querySelector("img"), { src: r.photo, hidden: false, loading: "lazy" });
  card.querySelector(".stars").append(...starSpans(r.stars));
  card.querySelector(".stars").setAttribute("aria-label", `${r.stars} de 5 estrellas`);
  card.querySelector("blockquote").textContent = `“${r.text}”`;
  card.querySelector("b").textContent = r.name;
  card.querySelector("small").textContent = r.event || "";
  return card;
}));

// Escribir una opinión: llega por WhatsApp y ustedes la publican en REVIEWS
let rating = 0; // empieza sin estrellas: que se note que hay que tocarlas
const RATING_WORDS = ["", "Malo", "Regular", "Bueno", "Muy bueno", "¡Excelente!"];

const starBtns = [1, 2, 3, 4, 5].map(n => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = "★";
  b.setAttribute("role", "radio");
  b.setAttribute("aria-label", `${n} estrella${n > 1 ? "s" : ""}`);
  b.onclick = e => {
    // Mitad izquierda = media estrella (con teclado, completa)
    const box = b.getBoundingClientRect();
    rating = e.detail && e.clientX - box.left < box.width / 2 ? n - 0.5 : n;
    paintStars();
    reviewLink();
  };
  $("rate").append(b);
  return b;
});

function paintStars() {
  starBtns.forEach((b, i) => {
    b.className = i < Math.floor(rating) ? "on" : i < rating ? "half" : "";
    b.setAttribute("aria-checked", i + 1 === Math.ceil(rating));
  });
  $("rate-label").classList.toggle("set", rating > 0);
  $("rate-label").textContent = rating
    ? `${rating} de 5 estrellas · ${RATING_WORDS[Math.ceil(rating)]}`
    : "👆 Toca las estrellas para calificar";
}

function reviewLink() {
  const text = [
    "Hola Trío Roma, les dejo mi opinión para su página:",
    rating && `• Calificación: ${"★".repeat(rating) + (rating % 1 ? "½" : "")} (${rating} de 5)`,
    field("r-name")  && `• Nombre: ${field("r-name")}`,
    field("r-event") && `• Evento: ${field("r-event")}`,
    field("r-text")  && `• Opinión: ${field("r-text")}`,
  ].filter(Boolean).join("\n");
  $("r-send").href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
}

$("review-form").addEventListener("submit", e => e.preventDefault());
$("review-form").addEventListener("input", reviewLink);

// Sin estrellas no se envía: se le recuerda calificar
$("r-send").addEventListener("click", e => {
  if (rating) return;
  e.preventDefault();
  $("rate-label").classList.remove("shake");
  void $("rate-label").offsetWidth; // reinicia la animación
  $("rate-label").classList.add("shake");
  $("rate").scrollIntoView({ behavior: "smooth", block: "center" });
});
paintStars();
reviewLink();

// ─── Vitrina de carteles ───────────────────────────────────────

const track = $("track");
const slides = [...document.querySelectorAll(".slide")];
let shown = 0, pausedUntil = 0;

// Centra el cartel i (da la vuelta al llegar al final)
function showSlide(i) {
  const slide = slides[(i + slides.length) % slides.length];
  track.scrollTo({ left: slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2, behavior: "smooth" });
}

// Si la persona lo mueve, el automático espera un rato
const pause = () => pausedUntil = Date.now() + 8000;

const dots = slides.map((slide, i) => {
  const dot = document.createElement("button");
  dot.type = "button";
  dot.setAttribute("aria-label", `Ver cartel ${i + 1}`);
  dot.onclick = () => { pause(); showSlide(i); };
  $("dots").append(dot);
  return dot;
});

dots[0]?.setAttribute("aria-current", true);

$("prev").onclick = () => { pause(); showSlide(shown - 1); };
$("next").onclick = () => { pause(); showSlide(shown + 1); };
track.addEventListener("touchstart", pause, { passive: true });

// Marca el puntito del cartel que se está viendo
const slideObserver = new IntersectionObserver(entries => entries.forEach(e => {
  if (!e.isIntersecting) return;
  shown = slides.indexOf(e.target);
  dots.forEach((d, i) => d.setAttribute("aria-current", i === shown));
}), { root: track, threshold: 0.6 });
slides.forEach(s => slideObserver.observe(s));

// Avanza solo cada 4 s, solo cuando la vitrina está en pantalla
let showcaseVisible = false;
new IntersectionObserver(([e]) => showcaseVisible = e.isIntersecting).observe(track);
setInterval(() => {
  if (showcaseVisible && Date.now() > pausedUntil && !matchMedia("(prefers-reduced-motion: reduce)").matches) showSlide(shown + 1);
}, 4000);

// ─── Efectos de scroll ─────────────────────────────────────────

// Barra superior al pasar la portada
new IntersectionObserver(([entry]) => {
  $("bar").classList.toggle("on", !entry.isIntersecting);
}).observe(document.querySelector(".hero"));

// Aparición suave de secciones
function reveal() {
  document.querySelectorAll(".reveal:not(.in)").forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight * 0.9) el.classList.add("in");
  });
}

addEventListener("scroll", reveal, { passive: true });
reveal();

// ─── Medición de clics ─────────────────────────────────────────
// Un solo escucha (fase de captura): no toca los botones ni sus enlaces.
// Se mide el clic, no si el mensaje o la llamada se completaron.

const clickOrigin = el =>
  el.closest(".hero") ? "portada"
  : el.closest("#cotiza") ? "cotizador"
  : el.closest(".showcase") ? "galeria"
  : el.closest(".social") ? "redes"
  : "contacto";

let videoTracked;

document.addEventListener("click", e => {
  const el = e.target.closest?.("a, button");
  if (!el) return;
  const href = el.getAttribute("href") || "";

  if (el.id === "r-send") { if (rating) measure("review_click", { action: "enviar_opinion" }); }
  else if (href.startsWith("https://wa.me/")) measure("whatsapp_click", { origin: clickOrigin(el) });
  else if (href.startsWith("tel:")) measure("phone_click", { origin: clickOrigin(el) });
  else if (href.startsWith("https://m.me/")) measure("messenger_click", { origin: clickOrigin(el) });
  else if (href.includes("facebook.com/") && href.includes("/reviews")) measure("review_click", { action: "ver_facebook" });
  else if (el.id === "share") measure("share_click", { method: navigator.share ? "menu" : "copiar" });
  else if (el.id === "yt" && !videoTracked) { videoTracked = true; measure("video_click"); }
}, true);
