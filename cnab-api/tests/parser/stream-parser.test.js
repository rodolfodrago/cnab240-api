'use strict';

const { Readable } = require('stream');
const { parseCnab240Stream } = require('../../src/parser/stream-parser');

function cnabLine(overrides = {}) {
  const chars = ' '.repeat(240).split('');
  for (const [start, value] of Object.entries(overrides)) {
    value.split('').forEach((c, i) => { chars[Number(start) + i] = c; });
  }
  return chars.join('');
}

function validCnabLines() {
  return [
    cnabLine({ 0: '341', 3: '0000', 7: '0', 18: '12345678000195', 72: 'EMPRESA TESTE', 142: '1', 143: '25052026', 151: '120000' }),
    cnabLine({ 0: '341', 3: '0001', 7: '1', 8: 'C', 9: '20', 11: '01' }),
    cnabLine({ 0: '341', 3: '0001', 7: '3', 8: '00001', 13: 'A', 17: '033', 20: '01234', 40: 'JOAO DA SILVA', 90: '25052026', 116: '000000000010000' }),
    cnabLine({ 0: '341', 3: '0001', 7: '5', 17: '000003', 23: '000000000010000000' }),
    cnabLine({ 0: '341', 3: '9999', 7: '9', 17: '000001', 23: '000005' }),
  ];
}

function streamFrom(lines) {
  return Readable.from(lines.join('\n'));
}

describe('parseCnab240Stream', () => {
  it('returns structured object with fileHeader, batches and fileTrailer', async () => {
    const result = await parseCnab240Stream(streamFrom(validCnabLines()));
    expect(result.fileHeader).toBeDefined();
    expect(result.batches).toHaveLength(1);
    expect(result.fileTrailer).toBeDefined();
  });

  it('extracts fileHeader fields correctly', async () => {
    const result = await parseCnab240Stream(streamFrom(validCnabLines()));
    expect(result.fileHeader.codigoBanco).toBe('341');
    expect(result.fileHeader.nomeEmpresa).toBe('EMPRESA TESTE');
  });

  it('parses segment A records inside batches', async () => {
    const result = await parseCnab240Stream(streamFrom(validCnabLines()));
    const segA = result.batches[0].segments['A'];
    expect(segA).toHaveLength(1);
    expect(segA[0].nomeFavorecido).toBe('JOAO DA SILVA');
    expect(segA[0].dataPagamento).toBe('25052026');
  });

  it('throws when a line is not 240 characters', async () => {
    const lines = validCnabLines();
    lines[2] = 'linha curta';
    await expect(parseCnab240Stream(streamFrom(lines))).rejects.toThrow('Linha 3');
  });

  it('throws when first line is not a file header (type 0)', async () => {
    const lines = validCnabLines();
    lines[0] = cnabLine({ 7: '1' });
    await expect(parseCnab240Stream(streamFrom(lines))).rejects.toThrow('Header de Arquivo');
  });

  it('throws when file trailer (type 9) is absent', async () => {
    const lines = validCnabLines().slice(0, 4);
    await expect(parseCnab240Stream(streamFrom(lines))).rejects.toThrow('Trailer de Arquivo');
  });

  it('silently skips detail records with unknown segment types', async () => {
    const lines = validCnabLines();
    lines.splice(3, 0, cnabLine({ 0: '341', 3: '0001', 7: '3', 8: '00002', 13: 'Z' }));
    const result = await parseCnab240Stream(streamFrom(lines));
    expect(result.batches[0].segments['Z']).toBeUndefined();
  });
});
