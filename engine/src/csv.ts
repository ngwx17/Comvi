// Minimal RFC4180-ish CSV parser. No dependency — engine stays framework-free
// (Handoff Brief §1) so it can be imported from a Node script or the browser
// without pulling in a Node-only CSV library.

export function parseCsv(text: string): Record<string, string>[] {
  const rows = parseRows(text);
  if (rows.length === 0) return [];
  const header = rows[0];
  return rows.slice(1).map((row) => {
    const obj: Record<string, string> = {};
    header.forEach((key, i) => {
      obj[key] = row[i] ?? "";
    });
    return obj;
  });
}

function parseRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  // Normalise line endings so \r\n doesn't leak into the last field of a row.
  const s = text.replace(/\r\n/g, "\n");

  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
      continue;
    }
    if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }
  // Trailing field/row (files don't always end with a newline).
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0] === ""));
}

export function toNumber(v: string): number {
  if (v === "" || v === undefined) return 0;
  return Number(v);
}

export function toNullableNumber(v: string): number | null {
  if (v === "" || v === undefined) return null;
  return Number(v);
}

export function toBool(v: string): boolean {
  return v === "True" || v === "true";
}

export function toNullableBool(v: string): boolean | null {
  if (v === "" || v === undefined) return null;
  return toBool(v);
}

export function toNullableString(v: string): string | null {
  return v === "" || v === undefined ? null : v;
}
