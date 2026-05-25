'use strict';

const fs = require('fs');
const path = require('path');

// Pad text left-aligned (fill right with spaces)
function text(value, length) {
  return String(value ?? '').padEnd(length, ' ').slice(0, length);
}

// Pad number right-aligned (fill left with zeros)
function num(value, length) {
  return String(value ?? '0').padStart(length, '0').slice(-length);
}

// Build a 240-char line placing each value at its start position
function line(placements) {
  const chars = ' '.repeat(240).split('');
  for (const [start, value] of placements) {
    String(value).split('').forEach((c, i) => {
      if (start + i < 240) chars[start + i] = c;
    });
  }
  const result = chars.join('');
  if (result.length !== 240) throw new Error(`Linha tem ${result.length} chars`);
  return result;
}

// ── Dados da empresa ──────────────────────────────────────────────────────────
const BANCO        = '341';                          // Itaú
const LOTE         = '0001';
const CNPJ         = '12345678000195';
const NOME_EMPRESA = text('EMPRESA EXEMPLO LTDA', 30);
const DATA         = '25052026';                     // DDMMAAAA
const HORA         = '143000';                       // HHMMSS

// ── Header de Arquivo (tipo 0) ────────────────────────────────────────────────
const fileHeader = line([
  [0,   BANCO],
  [3,   '0000'],
  [7,   '0'],
  [17,  '2'],                              // tipo inscrição: CNPJ
  [18,  CNPJ],
  [72,  NOME_EMPRESA],                    // nomeEmpresa (start:72 no layout)
  [102, text('BANCO ITAU SA', 30)],       // nomeBanco   (start:102)
  [142, '1'],                             // codigoRemessa: 1=Remessa (start:142)
  [143, DATA],                            // dataGeracao  (start:143)
  [151, HORA],                            // horaGeracao  (start:151)
  [157, num(1, 7)],                       // numeroArquivo (start:157)
  [164, '089'],                           // versaoLayout  (start:164)
]);

// ── Header de Lote (tipo 1) ───────────────────────────────────────────────────
const batchHeader = line([
  [0,   BANCO],
  [3,   LOTE],
  [7,   '1'],
  [8,   'C'],                             // tipo operação: Crédito
  [9,   '20'],                            // tipo serviço: pagamento fornecedores
  [11,  '01'],                            // forma lançamento: TED
  [13,  '040'],                           // versão layout do lote
  [72,  NOME_EMPRESA],
  [102, text('PAGAMENTOS MAIO 2026', 40)],
]);

// ── Segmento A — TED R$ 150,00 para João da Silva (Santander) ─────────────────
const segA = line([
  [0,   BANCO],
  [3,   LOTE],
  [7,   '3'],
  [8,   num(1, 5)],                       // nroSequencial
  [13,  'A'],
  [14,  '0'],                             // código de movimento: inclusão
  [15,  '18'],                            // câmara: TED
  [17,  '033'],                           // banco do favorecido: Santander
  [20,  '01234'],                         // agência
  [25,  '5'],                             // DV agência
  [26,  '000012345678'],                  // conta
  [38,  '9'],                             // DV conta
  [39,  '1'],                             // DV ag/conta
  [40,  text('JOAO DA SILVA', 30)],       // nomeFavorecido (start:40)
  [90,  DATA],                            // dataPagamento  (start:90)
  [98,  'BRL'],                           // tipoMoeda      (start:98)
  [116, num(15000, 15)],                  // valorPagamento R$150,00 (start:116)
  [131, text('DOC-TED-001', 20)],         // nroDocEmpresa  (start:131)
  [151, DATA],                            // dataEfetivacao (start:151)
  [159, num(15000, 15)],                  // valorEfetivado (start:159)
]);

// ── Segmento J — Boleto R$ 200,00 (Fornecedor XYZ) ───────────────────────────
const segJ = line([
  [0,   BANCO],
  [3,   LOTE],
  [7,   '3'],
  [8,   num(2, 5)],
  [13,  'J'],
  [14,  '0'],
  [17,  text('34191090080100497000261980890000898760000020000', 44)], // codigoBarras (start:17)
  [61,  text('FORNECEDOR XYZ LTDA', 30)], // nomeCedente     (start:61)
  [91,  '30042026'],                      // dataVencimento  (start:91)
  [99,  num(20000, 15)],                  // valorTitulo R$200,00 (start:99)
  [114, num(0, 15)],                      // desconto/abatimento
  [129, num(0, 15)],                      // acrescimo/mora
  [144, DATA],                            // dataPagamento   (start:144)
  [152, num(20000, 15)],                  // valorPagamento  (start:152)
  [167, text('BOL-002', 20)],             // nroDocEmpresa   (start:167)
]);

// ── Segmento N — DARF IRPJ R$ 500,00 ────────────────────────────────────────
const segN = line([
  [0,   BANCO],
  [3,   LOTE],
  [7,   '3'],
  [8,   num(3, 5)],
  [13,  'N'],
  [14,  '0'],
  [15,  '01'],                            // DARF normal
  [17,  text('1708', 6)],                 // codigoReceita: IRPJ (start:17)
  [23,  '2'],                             // tipo inscrição: CNPJ
  [24,  CNPJ],                            // cpfCnpj         (start:24)
  [38,  '04052026'],                      // periodoApuracao  (start:38)
  [46,  text('2026/04', 17)],             // numeroReferencia (start:46)
  [63,  num(50000, 15)],                  // valorPrincipal R$500,00 (start:63)
  [78,  num(0, 15)],                      // valorMulta
  [93,  num(0, 15)],                      // valorJuros
  [108, DATA],                            // dataPagamento    (start:108)
  [116, num(50000, 15)],                  // valorTotalPagamento (start:116)
]);

// ── Trailer de Lote (tipo 5) ──────────────────────────────────────────────────
// Registros no lote: batchHeader(1) + segA(1) + segJ(1) + segN(1) + batchTrailer(1) = 5
// Somatório: R$150 + R$200 + R$500 = R$850 = 85000 centavos
const batchTrailer = line([
  [0,  BANCO],
  [3,  LOTE],
  [7,  '5'],
  [17, num(5, 6)],                        // qtdRegistros (start:17)
  [23, num(85000, 18)],                   // somatorioValores (start:23)
]);

// ── Trailer de Arquivo (tipo 9) ───────────────────────────────────────────────
// Total de registros: fileHeader + batchHeader + 3 segmentos + batchTrailer + fileTrailer = 7
const fileTrailer = line([
  [0,  BANCO],
  [3,  '9999'],
  [7,  '9'],
  [17, num(1, 6)],                        // qtdLotes     (start:17)
  [23, num(7, 6)],                        // qtdRegistros (start:23)
]);

// ── Gravar arquivo ────────────────────────────────────────────────────────────
const lines = [fileHeader, batchHeader, segA, segJ, segN, batchTrailer, fileTrailer];
const outputPath = path.join(__dirname, '..', 'sample.cnab240.txt');
fs.writeFileSync(outputPath, lines.join('\n'), 'utf8');

console.log(`Arquivo gerado: ${outputPath}`);
console.log(`Linhas: ${lines.length} (cada uma com 240 caracteres)`);
console.log('');
console.log('Conteúdo:');
console.log('  Empresa  : EMPRESA EXEMPLO LTDA (CNPJ 12.345.678/0001-95)');
console.log('  Data     : 25/05/2026  |  Banco: Itaú (341)  |  Remessa');
console.log('');
console.log('  Segmento A — TED R$ 150,00');
console.log('    Favorecido : JOAO DA SILVA');
console.log('    Banco      : Santander (033)  Ag 01234-5  Cc 000012345678-9');
console.log('');
console.log('  Segmento J — Boleto R$ 200,00');
console.log('    Cedente    : FORNECEDOR XYZ LTDA');
console.log('    Vencimento : 30/04/2026');
console.log('');
console.log('  Segmento N — DARF IRPJ R$ 500,00');
console.log('    Receita    : 1708  |  Período: 04/05/2026');
console.log('');
console.log('─────────────────────────────────────────');
console.log('Para testar a API:');
console.log('');
console.log('  # Terminal 1 — subir o servidor:');
console.log('  npm start');
console.log('');
console.log('  # Terminal 2 — enviar o arquivo:');
console.log('  curl -X POST http://localhost:3000/cnab/parse \\');
console.log('    -F "file=@sample.cnab240.txt" \\');
console.log('    --output relatorio.xlsx');
console.log('');
console.log('  Abra o relatorio.xlsx para ver o resultado.');
