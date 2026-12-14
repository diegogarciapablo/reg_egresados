import { allowsAnchor, anchorRoute, tourStates, tourSurfaces } from "../../../../frontend/js/tour-targets.js";
import { scopePermissions } from "./policy.js";


function extra(id, scope, module, destination, route, guide, title, result, steps) {
  return {
    id, acceso: scope, modulo: module, inicio: destination, rutaInicial: route,
    guias: [guide], titulo: title, resultado: result, estado: "habilitado", version: "1.0.0",
    modo: "interactivo", ejecutaAcciones: false, permisos: scopePermissions[scope],
    pasos: steps.map(([anchor, titulo, instrucciones], index) => ({
      id: id + "-" + (index + 1), superficie: tourSurfaces[anchor.split(".")[0]][1], elemento: "data-tour-id:" + anchor,
      anclaActual: "atributo estable", codigo: "frontend", titulo, instrucciones,
      posicion: "inferior", avance: { tipo: "confirmacion_usuario" }, siFalta: "mostrar_paso_textual",
    })),
  };
}

export const additionalWebTours = [
  extra("tour-directorio", "publico", "directorio", "publico.directorio", "/directorio", "pub-directorio",
    "Buscar graduados en el Directorio", "El Directorio muestra las fichas públicas que coinciden con tus filtros.", [
      ["directorio.buscar", "Escribe un criterio", "Busca por nombre, cargo o tecnología."],
      ["directorio.tecnologia", "Afina con tecnologías", "Usa la lista de tecnologías si quieres acotar la búsqueda."],
      ["directorio.aplicar", "Aplica los filtros", "Pulsa el control de filtros y revisa las fichas públicas que aparecen."],
    ]),
  extra("tour-registro", "publico", "cuenta", "publico.registro", "/registro.html", "pub-registro",
    "Conocer el formulario de registro", "Podrás identificar las etapas de creación de una cuenta.", [
      ["registro.nombre", "Datos de egreso", "Identifica los campos de nombre, apellidos y gestión de egreso. Usa solo datos ficticios en el laboratorio."],
      ["registro.continuar", "Avanza por las etapas", "Usa Continuar para revisar los campos exigidos en la etapa siguiente."],
      ["registro.terminos", "Revisa los términos", "Consulta los términos y revisa los datos antes de decidir si crearás una cuenta."],
    ]),
  extra("tour-verificacion", "publico", "verificacion", "publico.verificacion", "/verificar-certificado", "pub-verificar-certificado",
    "Verificar un certificado", "Podrás distinguir el estado de una verificación pública.", [
      ["verificacion.codigo", "Busca el código UAJ", "Localiza el código junto al QR y usa el campo de búsqueda. Evita pegar códigos personales en el chat."],
      ["verificacion.formulario", "Realiza la consulta", "Usa el botón del formulario para verificar un código autorizado."],
      ["verificacion.resultado", "Lee el estado", "La pantalla indica si el código es válido, revocado, de demostración o si no aparece."],
    ]),
  extra("tour-cv", "graduados", "cv", "graduados.ficha", "/fichapersonal", "grad-cv",
    "Exportar el CV en PDF", "La vista previa permite guardar un PDF local desde el navegador.", [
      ["ficha.cv", "Abre la vista previa", "En Mi ficha, pulsa Exportar CV (PDF)."],
      ["ficha.cv", "Guarda desde el navegador", "En la vista previa, elige Imprimir o Guardar en PDF. Puedes cerrar la vista previa si solo estás practicando."],
    ]),
  extra("tour-experiencia", "graduados", "ficha", "graduados.ficha", "/fichapersonal", "grad-experiencias",
    "Añadir experiencia laboral", "Podrás identificar el bloque dónde se agregan, revisan y guardan las experiencias.", [
      ["ficha.anadir-experiencia", "Abre la etapa de experiencia", "En el asistente de Mi ficha, ve a Experiencia y elige + Agregar laboral."],
      ["ficha.experiencias", "Revisa el registro", "Completa el puesto, la organización y el período. En el laboratorio usa datos ficticios. Guarda solo si deseas registrar la práctica."],
    ]),
  extra("tour-formacion", "graduados", "ficha", "graduados.ficha", "/fichapersonal", "grad-formacion",
    "Añadir formación académica", "Podrás ubicar el formulario y la acción de guardado de formación.", [
      ["ficha.anadir-formacion", "Abre la etapa de formación", "Ve a Formación Académica y Certificaciones. Pulsa + Agregar formación."],
      ["ficha.formacion", "Revisa los datos", "Revisa el título, la institución y el archivo de respaldo si corresponde. Para practicar, utiliza únicamente datos y archivos ficticios."],
    ]),
  extra("tour-banner-capas", "admin", "banners", "admin.banners", "/admin.html?entity=banners", "adm-banner-capas",
    "Revisar capas de Banner Studio", "Puedes inspeccionar una capa en dos dispositivos sin publicar el banner.", [
      ["banner.capas-biblioteca", "Ubica la biblioteca de capas", "Abre un borrador ficticio y ve a Editor visual. El control + Biblioteca permite elegir un recurso."],
      ["banner.capas-movil", "Comprueba el diseño móvil", "Selecciona Móvil y revisa cómo se sitúan las capas. El cambio de vista no publica el banner."],
    ]),
  extra("tour-cert-campos", "admin", "certificados-studio", "admin.certificados", "/admin.html?entity=certificate-studio", "adm-cert-campos",
    "Explorar campos dinámicos", "Identifica un campo reutilizable y revisa su representación ficticia.", [
      ["certificado.campos", "Abre Campos dinámicos", "En el Editor de una plantilla ficticia, abre la herramienta de campos dinámicos."],
      ["certificado.previa", "Verifica el resultado", "Usa Vista previa para comprobar cómo se representa el campo con datos ficticios."],
    ]),
];

export function projectTour(tour, catalog, scope) {
  const destination = catalog.navigation.get(tour?.inicio);
  if (!destination || tour.acceso !== scope || tour.rutaInicial !== destination.ruta || tour.ejecutaAcciones !== false) return null;
  const steps = [];
  for (const step of tour.pasos) {
    const anchor = step.elemento.replace(/^data-tour-id:/, "");
    const observed = Object.hasOwn(tourStates, step.avance.clave) ? tourStates[step.avance.clave] : null;
    if (!allowsAnchor(anchor, scope, step.superficie) || anchorRoute(anchor) !== destination.ruta ||
        (step.tipo === "comprobacion" && !observed) ||
        (step.avance.tipo !== "confirmacion_usuario" && (!allowsAnchor(observed, scope, step.superficie) ||
          anchorRoute(observed) !== destination.ruta))) return null;
    steps.push({
      id: step.id, anchor, route: destination.ruta, surface: step.superficie, title: step.titulo, text: step.instrucciones,
      position: step.posicion, observed, waitMs: step.esperaMs ?? 5500,
      type: step.tipo ?? (observed ? "comprobacion" : step.siFalta === "cerrar_sin_cambios" ? "manual" : "informativo"),
      warning: step.advertencia, expected: step.resultado,
      sensitive: step.siFalta === "cerrar_sin_cambios",
    });
  }
  return { id: tour.id, title: tour.titulo, scope, module: tour.modulo, route: destination.ruta, version: tour.version,
    expected: tour.resultado, practice: tour.modo === "practica_sintetica", steps };
}

export function listWebTours(catalog, scope, evaluation) {
  return [...new Set([...catalog.tutorials.tours.keys(), ...additionalWebTours.filter(tour => tour.acceso === scope).map(tour => tour.id)])]
    .map(id => getWebTour(catalog, scope, id, evaluation)).filter(Boolean);
}

export function getWebTour(catalog, scope, id, evaluation) {
  const additional = additionalWebTours.find(item => item.acceso === scope && item.id === id);
  const tour = catalog.tutorials.get(id, evaluation) ?? additional;
  const portalTour = catalog.interfaceTours?.has(id) || (catalog.interfaceTours && tour === additional);
  if (!evaluation && !portalTour &&
      (!tour || tour.estado !== "habilitado" || tour.guias.some(guide => catalog.guides.get(guide)?.estado !== "aprobada"))) return null;
  return tour ? projectTour(tour, catalog, scope) : null;
}
