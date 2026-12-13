export function parseCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let closed = false;
  const value = input.replace(/^\uFEFF/, "");
  const finishCell = () => { row.push(cell.trim()); cell = ""; closed = false; };
  const finishRow = () => {
    finishCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  for (let index = 0; index < value.length; index++) {
    const char = value[index];
    if (quoted) {
      if (char === '"' && value[index + 1] === '"') {
        cell += '"';
        index++;
      } else if (char === '"') {
        quoted = false;
        closed = true;
      } else {
        cell += char;
      }
    } else if (char === ",") {
      finishCell();
    } else if (char === "\r" || char === "\n") {
      if (char === "\r" && value[index + 1] === "\n") index++;
      finishRow();
    } else if (char === '"' && !cell && !closed) {
      quoted = true;
    } else if (char === '"' || closed) {
      if (!closed || char.trim()) throw new Error("Check the quotation marks in the CSV file.");
    } else {
      cell += char;
    }
  }
  if (quoted) throw new Error("A quoted CSV field is missing its closing quote.");
  if (row.length || cell || closed) finishRow();
  return rows;
}

export function csvCell(value: string | number | null) {
  if (value === null) return "";
  const raw = String(value);
  const safe = typeof value === "string" && /^[\s]*[=+@-]/.test(raw) ? `'${raw}` : raw;
  return /[\r\n,"]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}
