// Petitorio de un solo paso (firma + datos) y pantalla final.
// Los textos y la URL del backend están en config.js.
// Ningún dato personal se guarda en el navegador, se muestra en la consola ni va en una URL.

(() => {
  const C = window.PETITORIO ?? {};
  const $ = (id) => document.getElementById(id);
  const cargada = Date.now();
  const escapar = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const resaltarPendientes = (s) => escapar(s).replace(/\[[^\]]+\]/g, (m) => `<mark class="pendiente">${m}</mark>`);

  // ---------------------------------------------------------------- textos

  $("volanta").textContent = C.volanta ?? "";
  $("volanta").hidden = !C.volanta;
  $("titulo").textContent = C.titulo ?? "";
  $("parrafos").innerHTML = (C.parrafos ?? []).map((p) => `<p>${resaltarPendientes(p)}</p>`).join("");

  // ---------------------------------------------------------------- backend

  const BACKEND = String(C.backend ?? "").trim();
  const LOCAL = location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  // sin backend y en tu compu (o con prueba: true en config.js, para una vista previa): se simula todo
  const PRUEBA = !BACKEND && (LOCAL || C.prueba === true);
  $("modo-prueba").hidden = !PRUEBA;

  /** Va como text/plain para que el navegador no haga la consulta CORS previa (Apps Script no la contesta). */
  async function llamar(accion, cuerpo) {
    if (PRUEBA) return simulado(accion, cuerpo);
    if (!BACKEND) throw new Error("sin-backend");
    const corte = new AbortController();
    const reloj = setTimeout(() => corte.abort(), 25000);
    try {
      const r = await fetch(cuerpo ? BACKEND : `${BACKEND}?accion=${accion}`, {
        method: cuerpo ? "POST" : "GET",
        headers: cuerpo ? { "Content-Type": "text/plain;charset=utf-8" } : undefined,
        body: cuerpo ? JSON.stringify({ accion, ...cuerpo }) : undefined,
        redirect: "follow",
        signal: corte.signal,
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } finally {
      clearTimeout(reloj);
    }
  }

  // Si Google tarda o está "ocupado" (mucha gente enviando a la vez), reintenta solo 2 veces más.
  // Es seguro: el mismo DNI no se duplica, se actualiza su fila.
  async function enviar(accion, cuerpo) {
    for (let intento = 1; ; intento++) {
      try {
        const r = await llamar(accion, cuerpo);
        if (r?.error !== "ocupado" || intento === 3) return { ...r, reintentos: intento - 1 };
      } catch (err) {
        if (intento === 3) throw err;
      }
      await new Promise((listo) => setTimeout(listo, 1500 * intento));
    }
  }

  // Simulación local: imita las respuestas de backend/Codigo.gs. Solo guarda un hash de cada DNI
  // en sessionStorage, para poder probar "este DNI ya firmó".
  const firmasPrueba = [];
  async function simulado(accion, cuerpo) {
    await new Promise((ok) => setTimeout(ok, 600));
    let firmas = firmasPrueba;
    try {
      firmas = JSON.parse(sessionStorage.getItem("petitorio-carrera-prueba") ?? "[]");
    } catch {}
    if (accion.startsWith("contador")) return { ok: true, firmas: firmas.length };
    const h = String([...cuerpo.dni].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7));
    if (firmas.includes(h)) return { ok: true, estado: "repetida", firmas: firmas.length };
    firmas.push(h);
    try {
      sessionStorage.setItem("petitorio-carrera-prueba", JSON.stringify(firmas));
    } catch {}
    return { ok: true, estado: "nueva", firmas: firmas.length };
  }

  // ---------------------------------------------------------------- contador (solo el número)
  // Se prende con mostrarContador: true en config.js.

  const CONTADOR = C.mostrarContador === true;
  function mostrarContador(n) {
    if (!CONTADOR || !Number.isFinite(n) || n < 0) return;
    $("contador-antes").textContent = n === 1 ? "Ya firmó" : "Ya firmaron";
    $("contador-numero").textContent = n.toLocaleString("es-AR");
    $("contador-despues").textContent = n === 1 ? "estudiante" : "estudiantes";
    $("contador").hidden = n === 0;
  }
  if (CONTADOR)
    llamar("contador-carrera")
      .then((r) => r?.ok && mostrarContador(Number(r.firmas)))
      .catch(() => {});

  // ---------------------------------------------------------------- validaciones (las mismas que en backend/Codigo.gs)

  const limpiarTexto = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
  const limpiarDni = (s) => String(s ?? "").replace(/[.\s-]/g, "");
  const dniValido = (s) => /^\d{7,9}$/.test(s);

  /** Celular argentino → +549 + 10 dígitos (código de área + número). null si no se puede. */
  function normalizarTelefono(s) {
    let d = String(s ?? "").replace(/\D/g, "");
    if (d.startsWith("00")) d = d.slice(2);
    if (d.startsWith("54")) d = d.slice(2);
    if (d.startsWith("9") && d.length === 11) d = d.slice(1);
    if (d.startsWith("0")) d = d.slice(1);
    if (d.length === 12) {
      // el 15 después del código de área: 11 15 2345 6789, 351 15 234 5678, 2944 15 23 4567
      for (const largo of [2, 3, 4]) {
        if (d.slice(largo, largo + 2) === "15" && (largo !== 2 || d.startsWith("11"))) {
          d = d.slice(0, largo) + d.slice(largo + 2);
          break;
        }
      }
    }
    // los códigos de área de Argentina empiezan con 11, 2 o 3
    return /^(11\d{8}|[23]\d{9})$/.test(d) ? `+549${d}` : null;
  }
  const mailValido = (s) => s.length <= 254 && /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i.test(s);

  const CARRERAS = [
    "Arquitectura",
    "Diseño Gráfico",
    "Diseño Industrial",
    "Diseño de Indumentaria",
    "Diseño Textil",
    "Diseño de Imagen y Sonido",
    "Lic. en Planificación y Diseño del Paisaje",
  ];
  const ANIOS = ["1.°", "2.°", "3.°", "4.°", "5.°", "6.°"];
  $("anios").innerHTML = ANIOS.map((a) => `<label class="opcion"><input type="radio" name="anio" value="${a}" /><span>${a}</span></label>`).join("");

  $("carreras").innerHTML = CARRERAS.map((c) => `<label class="opcion"><input type="radio" name="carrera" value="${c}" /><span>${c}</span></label>`).join("");

  // ---------------------------------------------------------------- ayudas de formulario

  function marcar(campo, idError, mensaje) {
    $(idError).textContent = mensaje ?? "";
    $(idError).hidden = !mensaje;
    campo.setAttribute("aria-invalid", mensaje ? "true" : "false");
    return !mensaje;
  }
  function limpiarAlEditar(form) {
    form.addEventListener("input", (e) => {
      const campo = e.target.closest("fieldset.campo") ?? e.target;
      if (campo.getAttribute("aria-invalid") !== "true") return;
      (campo.getAttribute("aria-describedby") ?? "")
        .split(" ")
        .filter((id) => id.endsWith("-error"))
        .forEach((id) => marcar(campo, id, ""));
    });
  }
  function enfocarPrimerError(form) {
    const el = form.querySelector('[aria-invalid="true"]');
    (el?.matches("fieldset") ? el.querySelector("input") : el)?.focus();
  }
  function ocupado(boton, si, texto) {
    boton.disabled = si;
    boton.setAttribute("aria-busy", String(si));
    boton.textContent = si ? "Enviando…" : texto;
  }
  function errorGeneral(id, mensaje) {
    $(id).textContent = mensaje;
    $(id).hidden = !mensaje;
  }
  // límite simple: no más de 5 envíos por minuto desde esta pestaña
  const envios = [];
  function demasiadosEnvios() {
    const ahora = Date.now();
    while (envios.length && ahora - envios[0] > 60000) envios.shift();
    if (envios.length >= 5) return true;
    envios.push(ahora);
    return false;
  }
  function irA(paso) {
    for (const id of ["paso-firma", "paso-final"]) $(id).hidden = id !== paso;
    const titulo = $(`${paso}-titulo`);
    titulo.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    titulo.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- firma (todos los datos juntos)

  const form = $("form-firma");
  limpiarAlEditar(form);
  const fsCarrera = $("carreras").closest("fieldset");
  const fsAnio = $("anios").closest("fieldset");
  const fsRecibe = form.querySelector('[name="recibe"]').closest("fieldset");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nombre = limpiarTexto(form.nombre.value);
    const apellido = limpiarTexto(form.apellido.value);
    const dniCrudo = form.dni.value.trim();
    const dni = limpiarDni(dniCrudo);
    const carrera = form.carrera.value;
    const anio = form.anio.value;
    const recibe = form.recibe.value;
    const materias = limpiarTexto(form.materias.value);
    const telCrudo = form.telefono.value.trim();
    const telefono = normalizarTelefono(telCrudo);
    const mail = form.mail.value.trim();
    const ok = [
      marcar(form.nombre, "nombre-error", nombre ? "" : "Escribí tu nombre."),
      marcar(form.apellido, "apellido-error", apellido ? "" : "Escribí tu apellido."),
      marcar(
        form.dni,
        "dni-error",
        !dniCrudo ? "Escribí tu DNI." : !/^\d+$/.test(dni) ? "El DNI va solo con números (los puntos se pueden dejar)." : !dniValido(dni) ? "El DNI tiene que tener entre 7 y 9 números." : "",
      ),
      marcar(fsCarrera, "carrera-error", carrera ? "" : "Elegí tu carrera."),
      marcar(fsAnio, "anio-error", anio ? "" : "Elegí en qué año estás."),
      marcar(form.materias, "materias-error", materias.length >= 2 ? "" : "Escribí qué materias necesitás cursar."),
      marcar(fsRecibe, "recibe-error", recibe ? "" : "Elegí una opción."),
      marcar(
        form.telefono,
        "telefono-error",
        !telCrudo ? "Escribí tu teléfono." : !telefono ? "Revisá el número: tiene que ser un celular con código de área, por ejemplo 11 2345 6789." : "",
      ),
      marcar(form.mail, "mail-error", !mail ? "Escribí tu mail." : !mailValido(mail) ? "Revisá el mail: tiene que ser como nombre@ejemplo.com." : ""),
    ].every(Boolean);
    errorGeneral("firma-error", "");
    if (!ok) return enfocarPrimerError(form);
    if (demasiadosEnvios()) return errorGeneral("firma-error", "Esperá un minuto antes de volver a intentar.");

    const boton = form.querySelector(".boton");
    ocupado(boton, true, "Firmar");
    try {
      const r = await enviar("carrera", { nombre, apellido, dni, carrera, anio, materias, recibe, telefono, mail, sitio: form.sitio.value, ms: Date.now() - cargada });
      if (!r?.ok) {
        if (r?.error === "limite" || r?.error === "ocupado") return errorGeneral("firma-error", "Hay muchas firmas entrando a la vez. Esperá un minuto y probá de nuevo.");
        if (r?.error === "dni") return marcar(form.dni, "dni-error", "El DNI tiene que tener entre 7 y 9 números.") || form.dni.focus();
        if (r?.error === "nombre") return marcar(form.nombre, "nombre-error", "Revisá tu nombre.") || form.nombre.focus();
        if (r?.error === "apellido") return marcar(form.apellido, "apellido-error", "Revisá tu apellido.") || form.apellido.focus();
        if (r?.campo === "carrera") return marcar(fsCarrera, "carrera-error", "Elegí tu carrera.") || fsCarrera.querySelector("input").focus();
        if (r?.campo === "anio") return marcar(fsAnio, "anio-error", "Elegí en qué año estás.") || fsAnio.querySelector("input").focus();
        if (r?.campo === "recibe") return marcar(fsRecibe, "recibe-error", "Elegí una opción.") || fsRecibe.querySelector("input").focus();
        if (r?.campo === "materias") return marcar(form.materias, "materias-error", "Escribí qué materias necesitás cursar.") || form.materias.focus();
        if (r?.campo === "telefono") return marcar(form.telefono, "telefono-error", "Revisá el número de teléfono.") || form.telefono.focus();
        if (r?.campo === "mail") return marcar(form.mail, "mail-error", "Revisá el mail.") || form.mail.focus();
        throw new Error("respuesta");
      }
      if (Number.isFinite(r.firmas)) mostrarContador(r.firmas);
      // si un reintento encuentra la firma del intento anterior, no es "ya habías firmado"
      $("ya-firmo").hidden = r.estado !== "repetida" || r.reintentos > 0;
      form.reset();
      irA("paso-final");
    } catch {
      errorGeneral("firma-error", "No pudimos guardar tu firma, probá de nuevo.");
    } finally {
      ocupado(boton, false, "Firmar");
    }
  });

  // ---------------------------------------------------------------- compartir

  const link = location.href.split(/[?#]/)[0];
  async function copiar(texto) {
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      const area = Object.assign(document.createElement("textarea"), { value: texto });
      area.style.cssText = "position:fixed;opacity:0";
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
  }
  $("compartir").addEventListener("click", async () => {
    const aviso = $("compartir-aviso");
    aviso.textContent = "";
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: document.title, text: C.textoCompartir ?? "", url: link });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }
    await copiar(link);
    aviso.textContent = "Link copiado";
    setTimeout(() => (aviso.textContent = ""), 4000);
  });
})();
