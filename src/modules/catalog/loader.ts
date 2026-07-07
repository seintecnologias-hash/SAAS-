/**
 * Loader del catálogo — lee /catalog/*.json en tiempo de ejecución (Regla D3).
 * Nunca hardcodear productos en el código. Para cambiar un precio se edita el JSON.
 *
 * En Next.js este módulo corre solo en el servidor (usa fs). El cliente recibe
 * el catálogo ya cargado vía Server Components o route handlers.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type {
  Catalog,
  CatalogFile,
  CatalogProduct,
  CatalogValidationIssue,
} from '../../types/catalog';
import { isPriceConsistent } from './pricing';

const IGNORED_FILES = new Set(['pending-categories.json', '_schema.json']);

export interface LoadResult {
  catalog: Catalog;
  issues: CatalogValidationIssue[];
}

/** Valida los campos requeridos de un producto (schema §11.1 del plan). */
function validateProduct(
  file: string,
  p: CatalogProduct,
  seenSkus: Set<string>,
  issues: CatalogValidationIssue[],
): boolean {
  const err = (message: string) =>
    issues.push({ file, sku: p.sku ?? null, severity: 'error', message });
  const warn = (message: string) =>
    issues.push({ file, sku: p.sku ?? null, severity: 'warning', message });

  let ok = true;
  if (!p.sku || typeof p.sku !== 'string') {
    err('Producto sin SKU');
    ok = false;
  } else if (seenSkus.has(p.sku)) {
    err(`SKU duplicado: ${p.sku}`);
    ok = false;
  } else {
    seenSkus.add(p.sku);
  }
  if (!p.short_name) {
    err('Falta short_name');
    ok = false;
  }
  if (typeof p.is_active !== 'boolean') {
    err('Falta is_active (boolean)');
    ok = false;
  }
  const hasUnitPrice = typeof p.price_mxn === 'number';
  const hasMeterPrice = typeof p.price_per_meter_mxn === 'number';
  if (!hasUnitPrice && !hasMeterPrice) {
    err('Falta price_mxn o price_per_meter_mxn');
    ok = false;
  }
  // Consistencia con regla D10 cuando hay costo (warning, no error:
  // algunos genéricos usan precio de lista sin costo registrado).
  if (typeof p.cost_mxn === 'number' && hasUnitPrice) {
    if (!isPriceConsistent(p.cost_mxn, p.price_mxn as number)) {
      warn(
        `Precio inconsistente con margen 55%: cost=${p.cost_mxn} → esperado ceil(×1.55), catálogo=${p.price_mxn}`,
      );
    }
  }
  return ok;
}

/**
 * Carga todos los archivos del catálogo desde catalogDir.
 * Archivos nuevos (electric-fence.json, intercoms.json, etc.) se cargan
 * automáticamente cuando aparecen — no requiere cambios de código.
 */
export function loadCatalog(catalogDir: string): LoadResult {
  const issues: CatalogValidationIssue[] = [];
  const files: Record<string, CatalogFile> = {};
  const bySku = new Map<string, CatalogProduct & { source_file: string }>();
  const seenSkus = new Set<string>();
  let totalActive = 0;

  const entries = readdirSync(catalogDir)
    .filter((f) => f.endsWith('.json') && !IGNORED_FILES.has(f))
    .sort();

  for (const fileName of entries) {
    let parsed: CatalogFile;
    try {
      parsed = JSON.parse(readFileSync(join(catalogDir, fileName), 'utf-8')) as CatalogFile;
    } catch (e) {
      issues.push({
        file: fileName,
        sku: null,
        severity: 'error',
        message: `JSON inválido: ${(e as Error).message}`,
      });
      continue;
    }
    if (!Array.isArray(parsed.products)) {
      issues.push({
        file: fileName,
        sku: null,
        severity: 'error',
        message: 'Falta el array "products"',
      });
      continue;
    }
    files[fileName] = parsed;
    for (const product of parsed.products) {
      const valid = validateProduct(fileName, product, seenSkus, issues);
      if (!valid) continue;
      bySku.set(product.sku, { ...product, source_file: fileName });
      if (product.is_active) totalActive += 1;
    }
  }

  return { catalog: { files, bySku, totalActive }, issues };
}

/** Helpers de consulta usados por el cotizador. */
export function activeProducts(catalog: Catalog): (CatalogProduct & { source_file: string })[] {
  return [...catalog.bySku.values()].filter((p) => p.is_active);
}

export function productsFromFile(
  catalog: Catalog,
  fileName: string,
): CatalogProduct[] {
  return catalog.files[fileName]?.products.filter((p) => p.is_active) ?? [];
}
