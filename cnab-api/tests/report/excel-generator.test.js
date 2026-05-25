'use strict';

const ExcelJS = require('exceljs');
const { generateExcel } = require('../../src/report/excel-generator');

const PARSED = {
  fileHeader: {
    codigoBanco: '341',
    nomeEmpresa: 'EMPRESA TESTE',
    cnpjEmpresa: '12345678000195',
    dataGeracao: '25052026',
    codigoRemessa: '1',
  },
  batches: [
    {
      batchHeader: { lote: '0001' },
      segments: {
        A: [
          {
            nomeFavorecido: 'JOAO DA SILVA',
            bancoFavorecido: '033',
            agenciaFavorecido: '01234',
            contaFavorecido: '000012345678',
            dataPagamento: '25052026',
            valorPagamento: '000000000010000',
          },
        ],
        J: [
          {
            codigoBarras: '34191.09008 01004.970002 61980.890000 8 98760000020000',
            nomeCedente: 'CEDENTE TESTE',
            dataVencimento: '25052026',
            valorTitulo: '000000000020000',
            dataPagamento: '25052026',
            valorPagamento: '000000000020000',
          },
        ],
      },
      batchTrailer: {},
    },
  ],
  fileTrailer: { qtdLotes: '000001', qtdRegistros: '000005' },
};

describe('generateExcel', () => {
  let buffer;

  beforeAll(async () => {
    buffer = await generateExcel(PARSED);
  });

  it('returns a non-empty Buffer', () => {
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(0);
  });

  it('generates a valid Excel workbook', async () => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    expect(workbook.worksheets.length).toBeGreaterThan(0);
  });

  it('includes a Resumo sheet', async () => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const sheet = workbook.getWorksheet('Resumo');
    expect(sheet).toBeDefined();
  });

  it('creates a sheet for Segmento A with data rows', async () => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const sheet = workbook.getWorksheet('Segmento A');
    expect(sheet).toBeDefined();
    expect(sheet.rowCount).toBeGreaterThan(1);
  });

  it('creates a sheet for Segmento J with data rows', async () => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const sheet = workbook.getWorksheet('Segmento J');
    expect(sheet).toBeDefined();
    expect(sheet.rowCount).toBeGreaterThan(1);
  });

  it('does NOT create a sheet for segments with no records', async () => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    expect(workbook.getWorksheet('Segmento N')).toBeUndefined();
  });
});
