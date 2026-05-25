'use strict';

const FormData = require('form-data');
const { buildApp } = require('../../src/app');

function cnabLine(overrides = {}) {
  const chars = ' '.repeat(240).split('');
  for (const [start, value] of Object.entries(overrides)) {
    value.split('').forEach((c, i) => { chars[Number(start) + i] = c; });
  }
  return chars.join('');
}

function validCnabContent() {
  return [
    cnabLine({ 0: '341', 3: '0000', 7: '0', 18: '12345678000195', 72: 'EMPRESA TESTE', 142: '1', 143: '25052026', 151: '120000' }),
    cnabLine({ 0: '341', 3: '0001', 7: '1', 8: 'C', 9: '20', 11: '01' }),
    cnabLine({ 0: '341', 3: '0001', 7: '3', 8: '00001', 13: 'A', 17: '033', 40: 'JOAO DA SILVA', 90: '25052026', 116: '000000000010000' }),
    cnabLine({ 0: '341', 3: '0001', 7: '5', 17: '000003' }),
    cnabLine({ 0: '341', 3: '9999', 7: '9', 17: '000001', 23: '000005' }),
  ].join('\n');
}

describe('POST /cnab/parse', () => {
  let app;

  beforeAll(async () => {
    app = buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns 200 and Excel file for a valid CNAB 240 upload', async () => {
    const form = new FormData();
    form.append('file', Buffer.from(validCnabContent()), { filename: 'test.txt' });

    const response = await app.inject({
      method: 'POST',
      url: '/cnab/parse',
      headers: form.getHeaders(),
      payload: form.getBuffer(),
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('spreadsheetml');
    expect(response.headers['content-disposition']).toContain('cnab-relatorio.xlsx');
  });

  it('returns 400 when no file is attached', async () => {
    const form = new FormData();

    const response = await app.inject({
      method: 'POST',
      url: '/cnab/parse',
      headers: form.getHeaders(),
      payload: form.getBuffer(),
    });

    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.error).toBeDefined();
  });

  it('returns 400 when file has lines with wrong length', async () => {
    const form = new FormData();
    form.append('file', Buffer.from('linha invalida\n'), { filename: 'bad.txt' });

    const response = await app.inject({
      method: 'POST',
      url: '/cnab/parse',
      headers: form.getHeaders(),
      payload: form.getBuffer(),
    });

    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.error).toMatch(/Linha 1/);
  });

  it('returns 400 when first line is not a file header', async () => {
    const badContent = cnabLine({ 7: '1' }) + '\n' + cnabLine({ 7: '9' });
    const form = new FormData();
    form.append('file', Buffer.from(badContent), { filename: 'bad.txt' });

    const response = await app.inject({
      method: 'POST',
      url: '/cnab/parse',
      headers: form.getHeaders(),
      payload: form.getBuffer(),
    });

    expect(response.statusCode).toBe(400);
  });
});
