'use strict';

const { extractFields } = require('../../src/parser/layout-engine');

const LAYOUT = {
  name: 'Test',
  fields: [
    { name: 'banco',   start: 0,  end: 3,   label: 'Banco' },
    { name: 'lote',    start: 3,  end: 7,   label: 'Lote' },
    { name: 'empresa', start: 72, end: 102, label: 'Empresa' },
  ],
};

function makeLine(overrides = {}) {
  const chars = ' '.repeat(240).split('');
  for (const [start, value] of Object.entries(overrides)) {
    value.split('').forEach((c, i) => { chars[Number(start) + i] = c; });
  }
  return chars.join('');
}

describe('extractFields', () => {
  it('extracts fields at correct positions', () => {
    const line = makeLine({ 0: '341', 3: '0001', 72: 'EMPRESA TESTE' });
    const result = extractFields(line, LAYOUT);
    expect(result.banco).toBe('341');
    expect(result.lote).toBe('0001');
    expect(result.empresa).toBe('EMPRESA TESTE');
  });

  it('trims whitespace from extracted values', () => {
    const line = makeLine({ 0: '341' });
    const result = extractFields(line, LAYOUT);
    expect(result.lote).toBe('');
    expect(result.empresa).toBe('');
  });

  it('returns an object with all field names from the layout', () => {
    const line = makeLine();
    const result = extractFields(line, LAYOUT);
    expect(Object.keys(result)).toEqual(['banco', 'lote', 'empresa']);
  });
});
