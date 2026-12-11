/**
 * RFC 4180 compliant lightweight CSV parser.
 * Handles quoted fields, escaped double-quotes (""), and CRLF/LF newlines.
 */
function parseCSV(text) {
  if (!text || typeof text !== 'string') {
    return { headers: [], rows: [] };
  }

  const normalized = text.replace(/^\uFEFF/, '');
  const records = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i += 1) {
    const char = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field.trim());
      field = '';
    } else if (char === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) records.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (char === '\n' || char === '\r') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) records.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell !== '')) records.push(row);
  }

  if (records.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = records[0].map((h) => h.trim());
  const rows = records.slice(1).map((cells, idx) => {
    const obj = { _rowNumber: idx + 2 };
    headers.forEach((header, colIdx) => {
      obj[header] = cells[colIdx] !== undefined ? cells[colIdx] : '';
    });
    return obj;
  });

  return { headers, rows };
}

module.exports = { parseCSV };
