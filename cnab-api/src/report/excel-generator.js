'use strict';

const ExcelJS = require('exceljs');

const SEGMENT_LAYOUTS = {
  A: require('../layouts/segment-a.json'),
  B: require('../layouts/segment-b.json'),
  C: require('../layouts/segment-c.json'),
  J: require('../layouts/segment-j.json'),
  N: require('../layouts/segment-n.json'),
  O: require('../layouts/segment-o.json'),
};

const SEGMENT_ORDER = ['A', 'B', 'C', 'J', 'N', 'O'];

async function generateExcel(parsed) {
  const workbook = new ExcelJS.Workbook();

  _addResumoSheet(workbook, parsed);

  for (const segType of SEGMENT_ORDER) {
    const records = parsed.batches.flatMap(b => b.segments[segType] || []);
    if (records.length === 0) continue;

    const layout = SEGMENT_LAYOUTS[segType];
    const sheet = workbook.addWorksheet(`Segmento ${segType}`);

    const headerRow = sheet.addRow(layout.fields.map(f => f.label));
    headerRow.font = { bold: true };

    for (const record of records) {
      sheet.addRow(layout.fields.map(f => record[f.name] ?? ''));
    }

    sheet.columns.forEach((col, i) => {
      const header = layout.fields[i]?.label ?? '';
      const maxDataLen = records.reduce((max, r) => {
        const val = String(r[layout.fields[i]?.name] ?? '');
        return Math.max(max, val.length);
      }, 0);
      col.width = Math.max(header.length, maxDataLen, 10) + 2;
    });
  }

  return workbook.xlsx.writeBuffer();
}

function _addResumoSheet(workbook, parsed) {
  const sheet = workbook.addWorksheet('Resumo');

  const headerRow = sheet.addRow(['Campo', 'Valor']);
  headerRow.font = { bold: true };
  sheet.columns = [{ width: 30 }, { width: 40 }];

  const h = parsed.fileHeader || {};
  sheet.addRow(['Código do Banco', h.codigoBanco ?? '']);
  sheet.addRow(['Nome da Empresa', h.nomeEmpresa ?? '']);
  sheet.addRow(['CNPJ/CPF da Empresa', h.cnpjEmpresa ?? '']);
  sheet.addRow(['Data de Geração', h.dataGeracao ?? '']);
  sheet.addRow(['Tipo', h.codigoRemessa === '1' ? 'Remessa' : 'Retorno']);
  sheet.addRow(['Total de Lotes', parsed.batches.length]);
  sheet.addRow(['Total de Registros no Arquivo', parsed.fileTrailer?.qtdRegistros ?? '']);
}

module.exports = { generateExcel };
