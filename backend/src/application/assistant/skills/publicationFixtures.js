import { createHash } from "node:crypto";

const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const table = { columns: ["Grupo", "Valor"], rows: [["A", 5], ["A", null], ["B", 4]] };
const paragraph = "Texto de ensayo con tilde, ampersand & y símbolos < >.";
const document = { title: "Árbol de ensayo", paragraphs: [paragraph] };
export const publicationCases = [
  ["generar-word", "Genera un documento Word editable", document, "docx"],
  ["generar-pdf", "Prepara un archivo PDF con el texto de muestra", document, "pdf"],
  ["generar-excel", "Necesito un libro Excel con esta tabla", {
    table: { columns: ["Código", "Valor"], rows: [["=2+3", 3], ["00&4", true]] },
  }, "xlsx"],
  ["generar-presentacion", "Arma una presentación con mis puntos", {
    slides: [{ title: "Plan & alcance", points: ["Objetivo <principal>", "Trabajo de prueba"] },
      { title: "Siguiente", points: ["Una prueba"] }],
  }, "pptx"],
  ["exportar-csv", "Exporta a CSV esta tabla", {
    table: { columns: ["Nombre", "Valor"], rows: [['A"B\nC', " =2+3"], ["Muestra", -1]] },
  }, "csv"],
  ["resumir-series", "Calcula media y mediana de mis datos", { values: [10, 1, 3, null, 8] },
    { count: 4, missing: 1, min: 1, max: 10, sum: 22, mean: 5.5, median: 5.5 }],
  ["agrupar-tabla", "Agrupa las filas por categoría", { table, groupBy: "Grupo", measure: "Valor" },
    [{ key: "A", rows: 2, count: 1, sum: 5 }, { key: "B", rows: 1, count: 1, sum: 4 }]],
  ["comparar-tablas", "Detecta los cambios entre dos tablas", {
    key: "Grupo", before: { ...table, rows: [["A", 5], ["D", 2]] }, after: { ...table, rows: [["A", 1], ["B", 4]] },
  }, { added: ["B"], removed: ["D"], changed: [{ key: "A", columns: ["Valor"] }] }],
  ["deduplicar-tabla", "Quita filas repetidas usando el Grupo", { table, keys: ["Grupo"] },
    { ...table, rows: [["A", 5], ["B", 4]], duplicateRows: [2] }],
  ["validar-tabla", "Valida los tipos de la tabla", {
    table, rules: [{ column: "Valor", type: "number", required: true }],
  }, { valid: false, issueCount: 1, issues: [{ row: 2, column: "Valor", reason: "required" }] }],
  ["contrastar-afirmaciones", "Coteja los extractos adjuntos", {
    claim: "La duración es uniforme", sources: [{ id: "a", content: "Muestra: 8 días" }, { id: "b", content: "Muestra: 9 días" }],
    assertions: [{ source: "a", excerpt: "8 días", stance: "supports" }, { source: "b", excerpt: "9 días", stance: "contradicts" },
      { source: "c", excerpt: "8 días", stance: "supports" }],
  }, { claim: "La duración es uniforme", evidence: "mixed", results: [
    { source: "a", stance: "supports", literalMatch: true }, { source: "b", stance: "contradicts", literalMatch: true },
    { source: "c", stance: "supports", literalMatch: false },
  ] }],
  ["ordenar-cronologia", "Arma una cronología de estas entradas", {
    events: [{ date: "2027-03-11", title: "Entrega" }, { date: "2027-03-10", title: "Revisión", source: "acta" }],
  }, [{ date: "2027-03-10", title: "Revisión", source: "acta" }, { date: "2027-03-11", title: "Entrega" }]],
  ["traducir-con-glosario", "Traduce con el glosario que proporciono", {
    text: "DATA SHEET, data, database, A+B.", from: "en", to: "es",
    terms: [{ source: "data", target: "datos" }, { source: "data sheet", target: "ficha técnica" },
      { source: "A+B", target: "suma" }, { source: "datos", target: "irrelevante" }],
  }, { text: "ficha técnica, datos, database, suma.", matches: 3 }],
  ["previsualizar-recurrencia", "Calcula fechas recurrentes para los lunes", {
    after: "2027-03-08T09:30:00Z", weekdays: ["mon"], time: "09:30", count: 2,
  }, { timezone: "UTC", occurrences: ["2027-03-15T09:30:00.000Z", "2027-03-22T09:30:00.000Z"] }],
  ["simular-reglas", "Simula estas reglas con mi ejemplo", { facts: { status: "ready", paid: false }, rules: [
    { id: "a", when: { status: "ready" }, result: "revisar" },
    { id: "b", when: { paid: false }, result: "esperar" },
    { id: "c", when: { paid: 0 }, result: "ignorar" },
  ] }, { matched: ["a", "b"], conflict: true, result: null }],
  ["revisar-encabezados", "Comprueba los niveles de encabezado", {
    headings: [{ level: 2, text: " " }, { level: 4, text: "Detalle" }],
  }, { valid: false, issues: [{ index: 0, issue: "empty" }, { index: 0, issue: "missing_initial_h1" },
    { index: 1, issue: "level_jump" }] }],
  ["revisar-textos-alternativos", "Revisa los textos alternativos de las imágenes", { images: [
    { id: "a", decorative: false, alt: null }, { id: "b", decorative: true, alt: " " },
    { id: "c", decorative: false, alt: "sample.jpg" }, { id: "d", decorative: true, alt: "" },
  ] }, { valid: false, issues: [{ id: "a", issue: "missing_attribute" }, { id: "b", issue: "decorative_requires_empty_alt" },
    { id: "c", issue: "generic_description" }] }],
  ["enmascarar-columnas", "Enmascara las columnas que te marco", { table, columns: ["Grupo"] },
    { columns: table.columns, rows: [[null, 5], [null, null], [null, 4]] }],
  ["verificar-integridad", "Verifica el SHA-256 del texto", { text: " árbol\n", expected: sha(" árbol\n").toUpperCase() },
    { matches: true, actual: sha(" árbol\n") }],
  ["reducir-contexto", "Ajusta el contexto al presupuesto que te indico", { maxBytes: 38, fragments: [
    { id: "a", text: "Versión útil", priority: 5 }, { id: "b", text: "Versión  útil", priority: 4 },
    { id: "c", text: "Otros datos de ejemplo", priority: 1 },
  ] }, { kept: [{ id: "a", text: "Versión útil" }],
    excluded: [{ id: "b", reason: "duplicate" }, { id: "c", reason: "budget" }],
    bytes: Buffer.byteLength(JSON.stringify([{ id: "a", text: "Versión útil" }])) }],
];
