'use strict';

const readline = require('readline');
const { extractFields } = require('./layout-engine');

const fileHeaderLayout   = require('../layouts/file-header.json');
const batchHeaderLayout  = require('../layouts/batch-header.json');
const batchTrailerLayout = require('../layouts/batch-trailer.json');
const fileTrailerLayout  = require('../layouts/file-trailer.json');

const SEGMENT_LAYOUTS = {
  A: require('../layouts/segment-a.json'),
  B: require('../layouts/segment-b.json'),
  C: require('../layouts/segment-c.json'),
  J: require('../layouts/segment-j.json'),
  N: require('../layouts/segment-n.json'),
  O: require('../layouts/segment-o.json'),
};

const RECORD = { FILE_HEADER: '0', BATCH_HEADER: '1', DETAIL: '3', BATCH_TRAILER: '5', FILE_TRAILER: '9' };

async function parseCnab240Stream(stream) {
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

  const result = { fileHeader: null, batches: [], fileTrailer: null };
  let currentBatch = null;
  let lineNumber = 0;

  for await (const line of rl) {
    if (line.length === 0) continue;
    lineNumber++;

    if (line.length !== 240) {
      throw new Error(`Linha ${lineNumber} tem ${line.length} caractere(s) (esperado: 240)`);
    }

    const recordType = line[7];

    if (lineNumber === 1 && recordType !== RECORD.FILE_HEADER) {
      throw new Error('Arquivo inválido: a primeira linha deve ser um Header de Arquivo (tipo 0)');
    }

    switch (recordType) {
      case RECORD.FILE_HEADER:
        result.fileHeader = extractFields(line, fileHeaderLayout);
        break;

      case RECORD.BATCH_HEADER:
        currentBatch = {
          batchHeader: extractFields(line, batchHeaderLayout),
          segments: {},
          batchTrailer: null,
        };
        break;

      case RECORD.DETAIL: {
        const segType = line[13];
        const layout = SEGMENT_LAYOUTS[segType];
        if (layout && currentBatch) {
          if (!currentBatch.segments[segType]) currentBatch.segments[segType] = [];
          currentBatch.segments[segType].push(extractFields(line, layout));
        }
        break;
      }

      case RECORD.BATCH_TRAILER:
        if (currentBatch) {
          currentBatch.batchTrailer = extractFields(line, batchTrailerLayout);
          result.batches.push(currentBatch);
          currentBatch = null;
        }
        break;

      case RECORD.FILE_TRAILER:
        result.fileTrailer = extractFields(line, fileTrailerLayout);
        break;
    }
  }

  if (!result.fileTrailer) {
    throw new Error('Arquivo inválido: a última linha deve ser um Trailer de Arquivo (tipo 9)');
  }

  return result;
}

module.exports = { parseCnab240Stream };
