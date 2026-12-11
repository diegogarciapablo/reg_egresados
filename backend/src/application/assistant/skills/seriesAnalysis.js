import PDFDocument from "pdfkit";
import { z } from "zod";
import { missing, ok } from "./strategyTypes.js";

const value = z.number().min(-1e12).max(1e12);
const series = z.strictObject({ values: z.array(value.nullable()).min(1).max(120) });
const point = z.strictObject({ x: z.number().int().min(-1e9).max(1e9), y: value.nullable() });
const label = max => z.string().trim().min(1).max(max).regex(/^[\x20-\x7e\xa0-\xff]+$/u);
const bar = z.strictObject({ label: label(28), value });
const round = number => Number(number.toPrecision(13)) || 0;
const sum = numbers => numbers.reduce((total, number) => total + number, 0);
const sortedValues = values => values.filter(number => number !== null).toSorted((a, b) => a - b);

function percentile(sorted, fraction) {
  const offset = (sorted.length - 1) * fraction;
  const lower = Math.floor(offset);
  return sorted[lower] + (sorted[Math.ceil(offset)] - sorted[lower]) * (offset - lower);
}

function drawChart(title, series) {
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({ size: "A4", compress: false, info: { Title: title } });
    const chunks = [];
    pdf.on("data", chunk => chunks.push(chunk));
    pdf.once("error", reject);
    pdf.once("end", () => resolve(Buffer.concat(chunks)));
    const values = series.map(item => item.value);
    const lower = Math.min(0, ...values);
    const upper = Math.max(0, ...values);
    const x = value => 185 + ((value - lower) / (upper - lower || 1)) * 280;
    const zero = x(0);
    const decimal = new Intl.NumberFormat("es-BO", { maximumSignificantDigits: 8 });
    const scientific = new Intl.NumberFormat("es-BO", { notation: "scientific", maximumSignificantDigits: 8 });
    pdf.font("Helvetica-Bold").fontSize(17).text(title, 42, 54, { width: 510 });
    pdf.font("Helvetica").fontSize(10);
    pdf.strokeColor("#354152").moveTo(zero, 110).lineTo(zero, 128 + series.length * 28).stroke();
    pdf.fillColor("#182434").text("0", zero - 10, 96, { width: 20, align: "center", lineBreak: false });
    for (const [index, item] of series.entries()) {
      const y = 125 + index * 28;
      const end = x(item.value);
      if (end !== zero) pdf.rect(Math.min(end, zero), y, Math.abs(end - zero), 14).fill(item.value < 0 ? "#9a4b23" : "#205c82");
      else pdf.circle(zero, y + 7, 2).fill("#354152");
      pdf.fillColor("#182434").text(item.label, 42, y + 2, { width: 130, ellipsis: true, lineBreak: false });
      const magnitude = Math.abs(item.value);
      const number = magnitude >= 1e7 || (magnitude > 0 && magnitude < 1e-3) ? scientific : decimal;
      pdf.text(number.format(item.value), 473, y + 2, { width: 79, align: "right", lineBreak: false });
    }
    pdf.end();
  });
}

export const seriesAnalysis = {
  "medir-dispersion": {
    input: series,
    run({ input }) {
      const sorted = sortedValues(input.values);
      const count = sorted.length;
      if (count < 2) return missing("Incluye al menos dos observaciones numéricas.");
      const differences = sorted.map(number => number - sorted[0]);
      const mean = sum(differences) / count;
      const populationVariance = sum(differences.map(number => (number - mean) ** 2)) / count;
      const q1 = percentile(sorted, .25);
      const q3 = percentile(sorted, .75);
      return ok("Dispersión y cuantiles calculados.", { count, missing: input.values.length - count,
        q1: round(q1), q3: round(q3), iqr: round(q3 - q1), populationVariance: round(populationVariance),
        populationStdDev: round(Math.sqrt(populationVariance)) });
    },
  },
  "detectar-valores-atipicos": {
    input: series,
    run({ input, contract }) {
      const sorted = sortedValues(input.values);
      if (sorted.length < 5) return missing("Incluye al menos cinco observaciones numéricas para aplicar las cercas de Tukey.");
      const q1 = percentile(sorted, .25);
      const q3 = percentile(sorted, .75);
      const distance = 1.5 * (q3 - q1);
      const lower = q1 - distance;
      const upper = q3 + distance;
      const outliers = input.values.flatMap((number, index) => number !== null && (number < lower || number > upper)
        ? [{ position: index + 1, side: number < lower ? "lower" : "upper" }] : []);
      return ok("Cercas de Tukey calculadas. Los valores señalados requieren revisión.",
        { lower: round(lower), upper: round(upper), count: outliers.length, outliers: outliers.slice(0, contract.limit) });
    },
  },
  "analizar-tendencias": {
    input: z.strictObject({ points: z.array(point).min(3).max(120) }),
    run({ input }) {
      const { points } = input;
      if (points.some(({ x }, index) => index && x <= points[index - 1].x)) {
        return missing("Ordena las coordenadas de tiempo y utiliza una distinta por observación.");
      }
      const observed = points.filter(({ y }) => y !== null);
      const count = observed.length;
      if (count < 3) return missing("Incluye al menos tres observaciones numéricas.");
      const first = observed[0];
      const shifted = observed.map(({ x, y }) => ({ x: x - first.x, y: y - first.y }));
      const meanX = sum(shifted.map(({ x }) => x)) / count;
      const meanY = sum(shifted.map(({ y }) => y)) / count;
      const xx = sum(shifted.map(({ x }) => (x - meanX) ** 2));
      const yy = sum(shifted.map(({ y }) => (y - meanY) ** 2));
      const xy = sum(shifted.map(({ x, y }) => (x - meanX) * (y - meanY)));
      const slope = xy / xx;
      const direction = slope === 0 ? "flat" : slope > 0 ? "up" : "down";
      return ok("Ajuste lineal de las observaciones históricas. La pendiente describe la muestra observada.",
        { count, missing: points.length - count, slope: round(slope), direction,
          rSquared: yy ? round(Math.min(1, (xy / Math.sqrt(xx * yy)) ** 2)) : null });
    },
  },
  "generar-grafico-descargable": {
    input: z.strictObject({ title: label(60), series: z.array(bar).min(1).max(12) }),
    async run({ input, contract }) {
      const labels = input.series.map(item => item.label.normalize("NFC").toLowerCase());
      if (new Set(labels).size !== labels.length || labels.length > contract.limit) {
        return missing("Usa etiquetas distintas dentro del límite del gráfico.");
      }
      return { ...ok("Gráfico de barras generado en PDF."),
        artifact: { extension: "pdf", buffer: await drawChart(input.title, input.series) } };
    },
  },
};
