// ============================================================
//  TODO LO EDITABLE DE LA PÁGINA ESTÁ ACÁ
// ============================================================
window.PETITORIO = {
  // Arriba del título, chiquito
  volanta: "Curso de verano 2027",

  // Título del petitorio (pocas palabras: va en letra grande)
  titulo: "Vamos por el curso de verano de carrera",

  // Texto del reclamo: un elemento por párrafo (2 o 3)
  parrafos: [
    "Un curso de verano permite recuperar o adelantar materias sin perder un año entero de cursada. Queremos que en el verano también se puedan cursar materias de las carreras de FADU.",
    "Firmá el petitorio y contanos qué materias necesitás cursar: así sabemos cuáles pedir primero.",
  ],

  // URL de la Web App de Google Apps Script (termina en /exec). Es la misma que la del petitorio del CBC:
  // los dos usan la misma planilla (este guarda en la pestaña "Firmas carrera"). Ver backend/LEEME.md
  backend: "https://script.google.com/macros/s/AKfycbxpG9OgSJn0eR9i0iXdzDvNkW9BxUnFVvAJsRkpXhIVxK33h-vT5g8JOkKTbgCJ4voJXA/exec",

  // "Ya firmaron N estudiantes" debajo del título. Para mostrarlo, cambiá false por true.
  mostrarContador: false,

  // Texto que acompaña al link al tocar "Compartir"
  textoCompartir: "Vamos por el curso de verano de carrera: firmá el petitorio",
};
