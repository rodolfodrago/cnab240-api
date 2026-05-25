# CNAB 240 Parser API — Design Spec

**Data:** 2026-05-25
**Status:** Aprovado

## Objetivo

API REST em Node.js (Fastify) que recebe um arquivo CNAB 240 via upload, parseia todas as linhas via streaming, e retorna um relatório Excel (.xlsx) com os dados estruturados por tipo de segmento.

---

## Arquitetura

Três camadas com responsabilidades isoladas, sem dependência cruzada das internals:

```
Cliente → Fastify Route → Stream Parser → Layout Engine → Excel Generator → Download
```

### Estrutura de Pastas

```
cnab-api/
├── src/
│   ├── app.js                  # setup do Fastify e registro de plugins/rotas
│   ├── routes/
│   │   └── cnab.js             # endpoint POST /cnab/parse
│   ├── parser/
│   │   ├── stream-parser.js    # lê o arquivo linha por linha via stream
│   │   └── layout-engine.js   # aplica JSON de layout em uma linha de 240 chars
│   ├── layouts/
│   │   ├── file-header.json
│   │   ├── batch-header.json
│   │   ├── batch-trailer.json
│   │   ├── file-trailer.json
│   │   ├── segment-a.json
│   │   ├── segment-b.json
│   │   ├── segment-c.json
│   │   ├── segment-j.json
│   │   ├── segment-n.json
│   │   └── segment-o.json
│   └── report/
│       └── excel-generator.js  # monta o workbook Excel com ExcelJS
└── package.json
```

---

## Componentes

### 1. `stream-parser.js`

Recebe o stream do arquivo CNAB 240 e o processa linha por linha usando `readline`. Identifica o tipo de cada linha pela posição 7 (0-indexed):

| Char na posição 7 | Tipo de Registro |
|-------------------|-----------------|
| `0` | Header de Arquivo |
| `1` | Header de Lote |
| `3` | Detalhe (segmento) |
| `5` | Trailer de Lote |
| `9` | Trailer de Arquivo |

Para registros tipo `3`, o tipo de segmento está na posição 13 (A, B, C, J, N, O...).

**Saída:** objeto estruturado:
```js
{
  fileHeader: { ...campos },
  batches: [
    {
      batchHeader: { ...campos },
      segments: {
        A: [ { ...campos }, ... ],
        J: [ { ...campos }, ... ],
        N: [ { ...campos }, ... ],
      },
      batchTrailer: { ...campos }
    }
  ],
  fileTrailer: { ...campos }
}
```

**Validações durante o parse:**
- Toda linha deve ter exatamente 240 caracteres — lança erro com número da linha.
- Primeira linha deve ser tipo `0` (Header de Arquivo).
- Última linha deve ser tipo `9` (Trailer de Arquivo).

### 2. `layout-engine.js`

Recebe uma linha de 240 chars e um objeto de layout JSON. Retorna um objeto com todos os campos extraídos via `line.substring(start, end).trim()`.

**Formato do JSON de layout:**
```json
{
  "name": "Segmento A",
  "fields": [
    { "name": "codigoBanco",  "start": 0,   "end": 3,   "label": "Banco" },
    { "name": "lote",         "start": 3,   "end": 7,   "label": "Lote" },
    { "name": "nomeEmpresa",  "start": 72,  "end": 102, "label": "Nome da Empresa" },
    { "name": "valor",        "start": 119, "end": 134, "label": "Valor" }
  ]
}
```

Para suportar um novo banco com campos adicionais, basta criar ou ajustar o JSON — zero alteração no código.

### 3. `excel-generator.js`

Recebe o objeto estruturado do parser e produz um workbook ExcelJS em memória (buffer).

**Abas geradas dinamicamente** — só cria a aba se houver registros do tipo:

| Aba | Conteúdo |
|-----|----------|
| `Resumo` | Banco, empresa, CNPJ, data de geração, total de lotes, total de registros, valor total |
| `Segmento A` | Favorecido, banco favorecido, agência, conta, valor, data de pagamento |
| `Segmento B` | CPF/CNPJ do favorecido, endereço, dados complementares |
| `Segmento C` | Informações adicionais do crédito |
| `Segmento J` | Código de barras, nome do cedente, vencimento, valor |
| `Segmento N` | Tipo de tributo, código de receita, período de apuração, valor |
| `Segmento O` | Pagamento de concessionárias |

A primeira linha de cada aba contém os cabeçalhos (campo `label` do JSON de layout) em negrito. O buffer é retornado diretamente para o Fastify enviar como download.

### 4. `routes/cnab.js`

```
POST /cnab/parse
Content-Type: multipart/form-data
Campo: file (.txt ou .rem)

200 OK → arquivo cnab-relatorio.xlsx como download
         Content-Disposition: attachment; filename="cnab-relatorio.xlsx"
         Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet

400 Bad Request → { "error": "<mensagem descritiva>" }
  Casos: arquivo ausente, linha com tamanho != 240, primeira linha não é header, última linha não é trailer

500 Internal Server Error → { "error": "Erro interno ao processar o arquivo" }
```

O multipart é processado com `@fastify/multipart` em modo stream — o arquivo não é gravado em disco.

---

## Dependências

```json
{
  "fastify": "^4",
  "@fastify/multipart": "^8",
  "exceljs": "^4",
  "readline": "built-in Node.js"
}
```

---

## Fora de Escopo (v1)

- Autenticação/autorização
- Persistência em banco de dados
- Suporte a CNAB 400
- Geração de PDF
- Interface web (apenas API)
- Validação de totalizadores dos trailers (contagem e soma de valores)
