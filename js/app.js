document.documentElement.classList.add("js");

// ─── Configuración ─────────────────────────────────────────────

// Número de WhatsApp con lada de país, solo dígitos. Ej: "525512345678"
const WHATSAPP = "525528276864";

// Opiniones reales de clientes (lo que les dijeron, con su permiso). Vacío = no se muestra la sección.
const REVIEWS = [
  // { name: "Nombre A.", event: "Boda · Neza", stars: 5, text: "Lo que les dijo el cliente.", photo: "img/foto.jpg" (opcional) },
  {
    name: "Marco C.", event: "Serenata de cumpleaños", stars: 5, photo: "img/resena-marco.jpg",
    text: "Me gustó mucho, muy amables y cantaron todas las que les pedí. Muy agradecido: mi novia se la pasó muy bien en su cumpleaños.",
  },
];

// Ficha de Google Maps («Trío Musical», Acequia 300, Neza). Con su Place ID y window.GOOGLE_KEY (js/config.js)
// la sección de opiniones muestra las estrellas y opiniones de Google. Vacío = solo las de REVIEWS.
const GOOGLE_PLACE_ID = "";

// ─── Utilidades ────────────────────────────────────────────────

const $ = id => document.getElementById(id);

// Medición (Google Tag Manager). Nunca debe romper la página: si GTM no carga, no pasa nada.
// Solo datos de categoría: jamás nombres, teléfonos, direcciones, coordenadas, canciones ni mensajes.
function measure(event, params = {}) {
  try { (window.dataLayer = window.dataLayer || []).push({ event, ...params }); } catch {}
}

// Conversiones de Google Ads: solo los botones de cotización (data-quote), nunca galería, redes ni opiniones.
// Miden el clic, no que llegue el mensaje o se complete la llamada.
const ADS_CONVERSION = {
  whatsapp: "AW-18623973440/oh5RCN3Oj8kdEMCQzbBF", // «clic en WhatsApp»
  call: "",                                          // «clic para llamar»: pega aquí su etiqueta de Google Ads
};

function adsConversion(kind) {
  if (ADS_CONVERSION[kind]) try { gtag("event", "conversion", { send_to: ADS_CONVERSION[kind] }); } catch {}
}

// ─── Contacto ──────────────────────────────────────────────────

$("wa-social").href = `https://wa.me/${WHATSAPP}`;
const QUOTE_TEXT = "Hola, Trío Roma. Quisiera cotizar un evento. Fecha: ___ · Tipo de evento: ___ · Alcaldía o municipio: ___";
document.querySelectorAll(".wa-direct").forEach(a =>
  a.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(QUOTE_TEXT)}`);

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

function reviewCard(r) {
  const card = document.createElement("figure");
  card.className = "review";
  card.innerHTML = `<div class="stars"></div><blockquote></blockquote><figcaption><img alt="" hidden><span><b><a target="_blank" rel="noopener"></a></b><small></small></span></figcaption>`;
  if (r.photo) Object.assign(card.querySelector("img"), { src: r.photo, hidden: false, loading: "lazy", referrerPolicy: "no-referrer" });
  card.querySelector(".stars").append(...starSpans(r.stars));
  card.querySelector(".stars").setAttribute("aria-label", `${r.stars} de 5 estrellas`);
  card.querySelector("blockquote").textContent = `“${r.text}”`;
  Object.assign(card.querySelector("b a"), { textContent: r.name, href: r.link || "" });
  if (!r.link) card.querySelector("b a").removeAttribute("href");
  card.querySelector("small").textContent = r.event || "";
  return card;
}

$("reviews").append(...REVIEWS.map(reviewCard));

// Opiniones de la ficha de Google Maps (si hay clave y Place ID). Si falla, se quedan las de arriba.
async function googleReviews() {
  if (!window.GOOGLE_KEY || !GOOGLE_PLACE_ID) return;
  const res = await fetch(`https://places.googleapis.com/v1/places/${GOOGLE_PLACE_ID}?languageCode=es`, {
    headers: { "X-Goog-Api-Key": window.GOOGLE_KEY, "X-Goog-FieldMask": "rating,userRatingCount,reviews,googleMapsUri,googleMapsLinks" },
  });
  if (!res.ok) return;
  const place = await res.json();

  if (place.googleMapsUri) $("g-maps").href = place.googleMapsUri;
  if (place.googleMapsLinks?.writeAReviewUri) $("g-review").href = place.googleMapsLinks.writeAReviewUri;
  if (place.rating) {
    $("g-summary").replaceChildren(
      Object.assign(document.createElement("b"), { textContent: place.rating.toFixed(1) }),
      Object.assign(document.createElement("span"), { className: "stars" }),
      ` ${place.userRatingCount} opiniones en Google Maps`);
    $("g-summary").querySelector(".stars").append(...starSpans(Math.round(place.rating * 2) / 2));
    $("g-summary").hidden = false;
  }
  $("reviews").prepend(...(place.reviews || []).filter(g => g.text?.text).map(g => reviewCard({
    name: g.authorAttribution?.displayName || "Cliente de Google",
    link: g.authorAttribution?.uri,
    photo: g.authorAttribution?.photoUri,
    stars: g.rating,
    text: g.text.text,
    event: `${g.relativePublishTimeDescription || ""} · Google Maps`,
  })));
}
googleReviews().catch(() => {});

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
  : el.closest("#informacion") ? "informacion"
  : el.closest(".showcase") ? "galeria"
  : el.closest(".social") ? "redes"
  : "contacto";

let videoTracked;

document.addEventListener("click", e => {
  const el = e.target.closest?.("a, button");
  if (!el) return;
  const href = el.getAttribute("href") || "";

  adsConversion(el.dataset.quote);

  if (el.id === "g-review") measure("review_click", { action: "escribir_google" });
  else if (el.id === "g-maps") measure("review_click", { action: "ver_google" });
  else if (href.startsWith("https://wa.me/")) measure("whatsapp_click", { origin: clickOrigin(el), quote: !!el.dataset.quote });
  else if (href.startsWith("tel:")) measure("phone_click", { origin: clickOrigin(el), quote: !!el.dataset.quote });
  else if (href.startsWith("https://m.me/")) measure("messenger_click", { origin: clickOrigin(el) });
  else if (href.includes("facebook.com/") && href.includes("/reviews")) measure("review_click", { action: "ver_facebook" });
  else if (el.id === "share") measure("share_click", { method: navigator.share ? "menu" : "copiar" });
  else if (el.id === "yt" && !videoTracked) { videoTracked = true; measure("video_click"); }
}, true);
