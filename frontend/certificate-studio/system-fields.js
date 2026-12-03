export const SYSTEM_FIELDS = [
  { key: "verificacion_codigo", label: "Código de verificación", sample: "UAJ-XXXX-XXXX-XXXX" },
  { key: "folio_certificado", label: "Folio del certificado", sample: "PRUEBA-SIN-FOLIO" },
];

export const VERIFICATION_CODE_FIELD = SYSTEM_FIELDS[0].key;
export const FOLIO_FIELD = SYSTEM_FIELDS[1].key;

export function systemField(key) {
  return SYSTEM_FIELDS.find((field) => field.key === key);
}
