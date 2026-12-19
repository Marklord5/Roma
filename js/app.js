document.documentElement.classList.add("js");

// ─── Configuración ─────────────────────────────────────────────

const NUMERO_DE_WHATSAPP = "525528276864";
const MENSAJE_PARA_COTIZAR = "Hola, Trío Roma. Quisiera cotizar un evento. Fecha: ___ · Tipo de evento: ___ · Alcaldía o municipio: ___";
const DIRECCION_DE_LA_PAGINA = "https://trio-musical-cdmx.com/";

// Conversiones de Google Ads
const CONVERSION_CLIC_EN_WHATSAPP = "AW-18623973440/oh5RCN3Oj8kdEMCQzbBF";
const CONVERSION_CLIC_PARA_LLAMAR = ""; // Pendiente: crear «clic para llamar» en Google Ads y pegar aquí su etiqueta

// Opiniones reales de clientes (con su permiso). La foto y el enlace son opcionales.
const OPINIONES = [
  {
    nombre: "Marco C.",
    evento: "Serenata de cumpleaños",
    estrellas: 5,
    foto: "img/resena-marco.jpg",
    texto: "Me gustó mucho, muy amables y cantaron todas las que les pedí. Muy agradecido: mi novia se la pasó muy bien en su cumpleaños.",
  },
];

// Ficha de Google Maps («Trío Musical», Acequia 300, Neza). Vacío = solo se ven las OPINIONES de arriba.
const GOOGLE_PLACE_ID = "";

// ─── Clics ─────────────────────────────────────────────────────

// Anota cualquier clic para Google: onclick="registrarClic('cotizar_whatsapp', 'portada')" en index.html.
// Los tipos 'cotizar_whatsapp' y 'cotizar_llamada' también cuentan como conversión en Google Ads (se cuenta el clic, no el mensaje ni la llamada).
function registrarClic(tipo, origen) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: tipo, origin: origen });

  let conversion = "";
  if (tipo === "cotizar_whatsapp") conversion = CONVERSION_CLIC_EN_WHATSAPP;
  if (tipo === "cotizar_llamada") conversion = CONVERSION_CLIC_PARA_LLAMAR;

  if (conversion) {
    try { gtag("event", "conversion", { send_to: conversion }); } catch {} // Si Google no cargó, el botón sigue funcionando
  }
}

// Botón «Compartir con alguien»: abre el menú de compartir del teléfono o, si no hay, copia el link
async function compartirPagina() {
  const textoDelBoton = document.getElementById("share-text");

  if (navigator.share) {
    registrarClic("compartir", "menu");
    try { await navigator.share({ title: "Trío Roma", text: "Mira este trío para tu evento 🎸", url: DIRECCION_DE_LA_PAGINA }); } catch {} // Cerró el menú
    return;
  }

  registrarClic("compartir", "copiar");
  try {
    await navigator.clipboard.writeText(DIRECCION_DE_LA_PAGINA);
    textoDelBoton.textContent = "✓ Link copiado, pégalo donde quieras";
  } catch {
    textoDelBoton.textContent = DIRECCION_DE_LA_PAGINA; // Ni copiar se pudo: se lo mostramos
  }
  setTimeout(function () { textoDelBoton.textContent = "Compartir con alguien"; }, 4000);
}

// Botón del video: cambia la foto por el video de YouTube (la plantilla está en index.html)
function reproducirVideo() {
  const botonDelVideo = document.getElementById("yt");
  if (botonDelVideo.querySelector("iframe")) return;

  botonDelVideo.replaceChildren(document.getElementById("plantilla-video").content.cloneNode(true));
  registrarClic("ver_video", "video");
}

// ─── Opiniones ─────────────────────────────────────────────────

// Pinta las 5 estrellas de un contenedor: llenas, a la mitad o vacías (acepta 4.5)
function pintarEstrellas(contenedor, calificacion) {
  contenedor.setAttribute("aria-label", `${calificacion} de 5 estrellas`);
  contenedor.querySelectorAll("span").forEach(function (estrella, posicion) {
    const numero = posicion + 1;
    estrella.classList.toggle("on", numero <= calificacion);
    estrella.classList.toggle("half", numero > calificacion && numero - 0.5 <= calificacion);
  });
}

// Copia la plantilla #plantilla-opinion de index.html y la llena con una opinión
function crearTarjetaDeOpinion(opinion) {
  const tarjeta = document.getElementById("plantilla-opinion").content.firstElementChild.cloneNode(true);
  const nombre = tarjeta.querySelector(".review-nombre");
  const foto = tarjeta.querySelector(".review-foto");

  pintarEstrellas(tarjeta.querySelector(".stars"), opinion.estrellas);
  tarjeta.querySelector("blockquote").textContent = `“${opinion.texto}”`;
  tarjeta.querySelector(".review-evento").textContent = opinion.evento || "";
  nombre.textContent = opinion.nombre;
  if (opinion.enlace) nombre.href = opinion.enlace;
  if (opinion.foto) {
    foto.src = opinion.foto;
    foto.hidden = false;
  }
  return tarjeta;
}

// Pide a Google la ficha de Maps y muestra su calificación y opiniones arriba de las nuestras
async function mostrarOpinionesDeGoogle() {
  if (!window.GOOGLE_KEY || !GOOGLE_PLACE_ID) return;

  const respuesta = await fetch(`https://places.googleapis.com/v1/places/${GOOGLE_PLACE_ID}?languageCode=es`, {
    headers: { "X-Goog-Api-Key": window.GOOGLE_KEY, "X-Goog-FieldMask": "rating,userRatingCount,reviews,googleMapsUri,googleMapsLinks" },
  });
  if (!respuesta.ok) return; // Si Google falla, se quedan nuestras opiniones
  const ficha = await respuesta.json();

  // Botones «Ver todas las opiniones» y «Califícanos en Google»
  if (ficha.googleMapsUri) document.getElementById("g-maps").href = ficha.googleMapsUri;
  if (ficha.googleMapsLinks && ficha.googleMapsLinks.writeAReviewUri) document.getElementById("g-review").href = ficha.googleMapsLinks.writeAReviewUri;

  // Renglón «4.8 ★★★★★ 37 opiniones en Google Maps»
  if (ficha.rating) {
    document.getElementById("g-promedio").textContent = ficha.rating.toFixed(1);
    document.getElementById("g-total").textContent = ficha.userRatingCount;
    pintarEstrellas(document.getElementById("g-estrellas"), Math.round(ficha.rating * 2) / 2);
    document.getElementById("resumen-google").hidden = false;
  }

  // Tarjetas de las opiniones de Google que traen texto
  const opinionesDeGoogle = (ficha.reviews || []).reverse();
  opinionesDeGoogle.forEach(function (opinion) {
    if (!opinion.text || !opinion.text.text) return;
    const autor = opinion.authorAttribution || {};
    document.getElementById("reviews").prepend(crearTarjetaDeOpinion({
      nombre: autor.displayName || "Cliente de Google",
      enlace: autor.uri,
      foto: autor.photoUri,
      estrellas: opinion.rating,
      texto: opinion.text.text,
      evento: `${opinion.relativePublishTimeDescription || ""} · Google Maps`,
    }));
  });
}

// ─── Vitrina de carteles ───────────────────────────────────────

const vitrina = document.getElementById("track");
const carteles = Array.from(document.querySelectorAll(".slide"));
let cartelQueSeVe = 0;
let pausadaHasta = 0;

// Centra el cartel con ese número; si se pasa del último vuelve al primero, y al revés
function centrarCartel(numero) {
  if (numero < 0) numero = carteles.length - 1;
  if (numero >= carteles.length) numero = 0;
  const cartel = carteles[numero];
  vitrina.scrollTo({ left: cartel.offsetLeft - (vitrina.clientWidth - cartel.offsetWidth) / 2, behavior: "smooth" });
}

// Flechas y puntitos: onclick="verCartel(cartelQueSeVe + 1)", onclick="verCartel(2)". Pausa el avance automático 8 s.
// Al deslizar con el dedo: ontouchstart="verCartel()" solo pausa, sin mover.
function verCartel(numero) {
  pausadaHasta = Date.now() + 8000;
  if (numero !== undefined) centrarCartel(numero);
}

// ─── Al cargar la página ───────────────────────────────────────

// Mensaje para cotizar en todos los enlaces de WhatsApp con la clase wa-direct
document.querySelectorAll(".wa-direct").forEach(function (enlace) {
  enlace.href = `https://wa.me/${NUMERO_DE_WHATSAPP}?text=${encodeURIComponent(MENSAJE_PARA_COTIZAR)}`;
});

// Nuestras opiniones y, si hay, las de Google
OPINIONES.forEach(function (opinion) {
  document.getElementById("reviews").append(crearTarjetaDeOpinion(opinion));
});
mostrarOpinionesDeGoogle().catch(function () {});

// Vitrina: marca el puntito del cartel que se ve
const vigilanteDeCarteles = new IntersectionObserver(function (cambios) {
  cambios.forEach(function (cambio) {
    if (!cambio.isIntersecting) return;
    cartelQueSeVe = carteles.indexOf(cambio.target);
    document.querySelectorAll("#dots button").forEach(function (puntito, numero) {
      puntito.setAttribute("aria-current", numero === cartelQueSeVe);
    });
  });
}, { root: vitrina, threshold: 0.6 });
carteles.forEach(function (cartel) { vigilanteDeCarteles.observe(cartel); });

// Vitrina: avanza sola cada 4 s si está en pantalla, nadie la tocó hace poco y la persona no pidió menos movimiento
setInterval(function () {
  const vitrinaEnPantalla = vitrina.getBoundingClientRect().top < innerHeight && vitrina.getBoundingClientRect().bottom > 0;
  const pidioMenosMovimiento = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (vitrinaEnPantalla && Date.now() > pausadaHasta && !pidioMenosMovimiento) centrarCartel(cartelQueSeVe + 1);
}, 4000);

// Barra superior: aparece cuando la portada ya no se ve
new IntersectionObserver(function (cambios) {
  document.getElementById("bar").classList.toggle("on", !cambios[0].isIntersecting);
}).observe(document.querySelector(".hero"));

// Secciones: aparecen suavemente al entrar en pantalla
function aparecerSecciones() {
  document.querySelectorAll(".reveal:not(.in)").forEach(function (seccion) {
    if (seccion.getBoundingClientRect().top < innerHeight * 0.9) seccion.classList.add("in");
  });
}
aparecerSecciones();
addEventListener("scroll", aparecerSecciones, { passive: true });
