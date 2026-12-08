import { z } from "zod";
import { scopes } from "./policy.js";

export const scopeSchema = z.enum(scopes);
export const key = z.string().regex(/^[a-z0-9][a-z0-9_.-]{0,99}$/);
export const version = z.string().regex(/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/);
export const short = z.string().min(1).max(250);
export const prose = z.string().min(1).max(2000);
const editorial = z.enum(["pendiente_aprobacion", "aprobada", "retirada", "borrador"]);
const state = z.enum(["habilitada", "deshabilitada", "borrador", "aprobada"]);
export const permissions = z.array(z.enum([
  "visitante", "sesion-activa", "rol-admin", "titular-cuando-aplica", "elegibilidad-comunidad",
])).min(1).max(5);
export const categories = [
  "core", "navigation", "public", "graduates", "admin", "banner-studio",
  "certificate-studio", "tutorials", "support", "learning", "security",
];
export const intentions = [
  "saludo", "orientacion", "informativa", "navegacion", "tutorial", "explicacion",
  "tecnica", "administrativa", "accion_no_autorizada", "aclarar", "fuera_alcance", "acceso_no_autorizado",
];

export const routeSchema = z.strictObject({
  id: key, ruta: short, permisos: permissions,
});

export const guideSchema = z.strictObject({
  id: key, modulo: key, destino: key, archivo: short, permisos: permissions, version, estado: editorial,
});

export const guideMetadataSchema = z.strictObject({
  id: key, titulo: short, modulo: key, acceso: scopeSchema, permisos: permissions,
  ruta: short, version, estado: editorial, revision_codigo: z.string().regex(/^[a-f0-9]{7,40}$/),
});

export const catalogSchema = z.strictObject({
  version, acceso: scopeSchema, estado: editorial,
  destinos: z.array(routeSchema).max(150), guias: z.array(guideSchema).max(1000),
});

export const skillSchema = z.strictObject({
  id: key, nombre: short, descripcion: prose, version, acceso: scopeSchema, permisos: permissions,
  categoria: z.enum(categories).optional(), dependeDe: z.array(key).max(20).default([]),
  estrategias: z.array(z.enum(["pasos-progresivos", "continuidad", "orientacion-movil", "progreso-verificable"])).max(3).default([]),
  intenciones: z.array(z.enum(intentions)).min(1).max(14), modulos: z.array(key).min(1).max(30),
  comportamiento: z.array(prose).min(1).max(20), guias: z.array(key).max(150),
  ejemplos: z.array(z.strictObject({
    pregunta: short, respuesta: prose, referencias: z.array(z.union([key, z.literal("@aprendizaje")])).max(20),
    estado: z.enum(["ejemplo_editorial", "aprobado"]),
  })).max(30),
  navegacion: z.array(z.strictObject({ tipo: z.literal("ofrecer_enlace"), destino: key })).max(150),
  recorridos: z.array(key).max(30), estado: state,
  aceptacion: z.array(z.strictObject({ id: key, dado: prose, verificar: prose })).min(1).max(30),
});

export const skillBundleSchema = z.strictObject({
  version, acceso: scopeSchema, skills: z.array(skillSchema).max(100),
});

export const tourSchema = z.strictObject({
  id: key, titulo: short, modulo: key, acceso: scopeSchema, inicio: key, rutaInicial: short,
  permisos: permissions, guias: z.array(key).min(1).max(50), resultado: prose, version,
  estado: z.enum(["deshabilitado", "habilitado", "borrador", "aprobado"]),
  modo: z.enum(["interactivo", "practica_sintetica"]), ejecutaAcciones: z.literal(false),
  pasos: z.array(z.strictObject({
    id: key, superficie: z.enum(["documento", "iframe_banner_studio"]),
    elemento: z.string().regex(/^data-tour-id:[a-z0-9_.-]{1,100}$/), anclaActual: short, codigo: short,
    titulo: short, instrucciones: prose, posicion: z.enum(["superior", "inferior", "izquierda", "derecha"]),
    tipo: z.enum(["informativo", "navegacion", "manual", "comprobacion", "final"]).optional(),
    esperaMs: z.number().int().min(1500).max(15000).optional(),
    advertencia: short.optional(), resultado: short.optional(),
    avance: z.discriminatedUnion("tipo", [
      z.strictObject({ tipo: z.literal("confirmacion_usuario") }),
      z.strictObject({ tipo: z.enum(["panel_visible", "estado_validado"]), clave: key }),
    ]),
    siFalta: z.enum(["mostrar_paso_textual", "cerrar_sin_cambios"]),
  })).min(1).max(30),
});
