// Compartido por todas las páginas (portada, /serenatas/, /bodas/). Va antes de app.js.
document.documentElement.classList.add("js");

// Conversiones de Google Ads
const CONVERSION_CLIC_EN_WHATSAPP = "AW-18623973440/oh5RCN3Oj8kdEMCQzbBF";
const CONVERSION_CLIC_PARA_LLAMAR = ""; // Pendiente: crear «clic para llamar» en Google Ads y pegar aquí su etiqueta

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

// Botón del video: cambia la foto por el video de YouTube (la plantilla está en index.html)
function reproducirVideo() {
  const botonDelVideo = document.getElementById("yt");
  if (botonDelVideo.querySelector("iframe")) return;

  botonDelVideo.replaceChildren(document.getElementById("plantilla-video").content.cloneNode(true));
  registrarClic("ver_video", "video");
}

// Secciones: aparecen suavemente al entrar en pantalla
function aparecerSecciones() {
  document.querySelectorAll(".reveal:not(.in)").forEach(function (seccion) {
    if (seccion.getBoundingClientRect().top < innerHeight * 0.9) seccion.classList.add("in");
  });
}
aparecerSecciones();
addEventListener("scroll", aparecerSecciones, { passive: true });
