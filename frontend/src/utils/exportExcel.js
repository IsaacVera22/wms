import api from '../api/axios';

export async function fetchAllPages(url, params = {}) {
  const pageSize = 20;
  let page = 1;
  let all = [];
  const clean = { ...params };
  Object.keys(clean).forEach((k) => {
    if (clean[k] === '' || clean[k] === null || clean[k] === undefined) delete clean[k];
  });

  while (true) {
    const res = await api.get(url, { params: { ...clean, page, page_size: pageSize } });
    const items = res.data.items || [];
    all = all.concat(items);
    const total = res.data.total ?? all.length;
    if (all.length >= total || items.length === 0) break;
    page += 1;
    if (page > 5000) break; // guardia
  }
  return all;
}

export function exportRowsToExcel({ rows, columns, fileName }) {
  const escape = (value) => {
    const str = value == null ? '' : String(value);
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  };

  const header = columns.map((c) => `<th>${escape(c.label)}</th>`).join('');
  const body = rows
    .map((row) => `<tr>${columns.map((c) => `<td>${escape(c.getValue(row))}</td>`).join('')}</tr>`)
    .join('');

  const html = `\uFEFF<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="UTF-8"></head>
<body><table border="1"><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table></body></html>`;

  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${fileName}.xls`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
