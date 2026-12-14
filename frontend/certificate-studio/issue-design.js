// These named elements and captions are part of the built-in sample artwork.
const sampleNotices = new Map([
  ["Aviso demostración", "DEMOSTRACIÓN — SIN VALIDEZ OFICIAL"],
  ["Etiqueta lateral", "SIN VALIDEZ OFICIAL\nPLANTILLA DEMO"],
  ["Sello textual no oficial", "DISEÑO DE DEMOSTRACIÓN · SIN VALIDEZ OFICIAL"],
]);
const sampleSignatures = new Map([
  ["Cargo firma 1", ["Dirección de Carrera\n(Firma de muestra no oficial)", "Dirección de Carrera"]],
  ["Cargo firma 2", ["Coordinación Académica\n(Firma de muestra no oficial)", "Coordinación Académica"]],
  ["Etiqueta firma", ["Docente / Coordinación de Curso (Muestra)", "Docente / Coordinación de Curso"]],
  ["Autoridad", ["Autoridad Universitaria · UAJMS\n(Sin firma oficial)", "Autoridad Universitaria · UAJMS"]],
]);

export function issueDesign(template, { official }) {
  if (!official || !template.isDemo) return template.document;
  const layers = template.document.layers.filter((layer) => {
    if (layer.type === "text" && sampleNotices.get(layer.name) === layer.text) return false;
    if (layer.type !== "shape" || layer.name !== "Etiqueta no oficial") return true;
    return !template.document.layers.some(({ name, type, text }) =>
      type === "text" && name === "Aviso demostración" && text === sampleNotices.get(name));
  }).map((layer) => {
    const caption = sampleSignatures.get(layer.name);
    return layer.type === "text" && caption?.[0] === layer.text ? { ...layer, text: caption[1] } : layer;
  });
  return { ...template.document, layers };
}
