'use strict';

const { parseCnab240Stream } = require('../parser/stream-parser');
const { generateExcel } = require('../report/excel-generator');

async function cnabRoutes(fastify) {
  fastify.post('/cnab/parse', async (request, reply) => {
    const data = await request.file();

    if (!data) {
      return reply.code(400).send({ error: 'Nenhum arquivo enviado. Envie o arquivo CNAB no campo "file".' });
    }

    let parsed;
    try {
      parsed = await parseCnab240Stream(data.file);
    } catch (err) {
      return reply.code(400).send({ error: err.message });
    }

    let buffer;
    try {
      buffer = await generateExcel(parsed);
    } catch (err) {
      request.log.error(err);
      return reply.code(500).send({ error: 'Erro interno ao gerar o relatório.' });
    }

    return reply
      .header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('Content-Disposition', 'attachment; filename="cnab-relatorio.xlsx"')
      .send(buffer);
  });
}

module.exports = cnabRoutes;
