import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

function letter(index) {
  let result = "";
  for (let n = index + 1; n; n = Math.floor((n - 1) / 26)) result = String.fromCharCode(65 + (n - 1) % 26) + result;
  return result;
}

export function fillWorkbook(buffer, rows) {
  const files = unzipSync(new Uint8Array(buffer));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  const cells = rows.map((values, index) => {
    const row = index + 2;
    return `<row r="${row}">${values.map((value, i) => {
      const ref = letter(i) + row;
      if (value === "") return "";
      if (value instanceof Date) {
        const number = (value.getTime() - Date.UTC(1899, 11, 30)) / 86400000;
        return `<c r="${ref}" s="4"><v>${number}</v></c>`;
      }
      const escaped = String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
      return `<c r="${ref}" s="3" t="inlineStr"><is><t>${escaped}</t></is></c>`;
    }).join("")}</row>`;
  }).join("");
  files["xl/worksheets/sheet1.xml"] = strToU8(sheet.replace("</sheetData>", `${cells}</sheetData>`));
  return Buffer.from(zipSync(files));
}
