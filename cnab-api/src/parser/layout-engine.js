'use strict';

function extractFields(line, layout) {
  const record = {};
  for (const field of layout.fields) {
    record[field.name] = line.substring(field.start, field.end).trim();
  }
  return record;
}

module.exports = { extractFields };
