/**
 * Export Excel parse — hand-written types matching backend contract.
 * Replace with OpenAPI generated types via `npm run api:sync` once BE endpoint is published.
 */

export interface ExportParsedLineApiDto {
  rowNumbers: number[];
  materialCode: string;
  materialName: string;
  unit: string;
  qty: number;
}

export interface ExportParseErrorApiDto {
  row: number;
  field: string;
  message: string;
}

export interface ExportParseResultApiDto {
  lines: ExportParsedLineApiDto[];
  errors: ExportParseErrorApiDto[];
  totalRows: number;
  validRows: number;
}
