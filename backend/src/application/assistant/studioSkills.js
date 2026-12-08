import { skillSchema } from "./catalogSchemas.js";

export const studioSkills = [skillSchema.parse({
  id: "graduados.progreso-verificable", nombre: "Siguiente paso verificable",
  descripcion: "Vincula el paso que la persona declara terminado con el procedimiento identificado en el historial.",
  version: "1.0.0", acceso: "graduados", permisos: ["sesion-activa"],
  categoria: "tutorials", estrategias: ["progreso-verificable"],
  intenciones: ["informativa", "explicacion"], modulos: ["ficha", "cv"],
  comportamiento: ["Ofrece el siguiente paso con la numeración del procedimiento documentado.",
    "Si falta el tema anterior, pide aclaración. La declaración del usuario no certifica un guardado."],
  guias: ["grad-cv", "grad-editar-ficha"],
  ejemplos: [{ pregunta: "Ya completé el paso 1. ¿Qué hago después?",
    respuesta: "Consulta el paso 2 del procedimiento identificado.", referencias: ["grad-cv"], estado: "ejemplo_editorial" }],
  navegacion: [], recorridos: [], estado: "habilitada",
  aceptacion: [{ id: "paso-siguiente", dado: "Un procedimiento identificado y un paso declarado.",
    verificar: "Solo se muestra el siguiente paso con su número original." }],
})];
