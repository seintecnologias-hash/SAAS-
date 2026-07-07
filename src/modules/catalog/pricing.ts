/**
 * Regla de precios universal (Decisión D10 — NO negociable sin autorización de Esdwin).
 * ÚNICO lugar del codebase donde se calcula precio a partir de costo.
 */

export const MARGIN_DEFAULT = 0.55; // 55% sobre precio distribuidor

/**
 * price = ceil(cost × (1 + margen)) — redondeo arriba al peso entero.
 * El vendedor puede ajustar el margen por proyecto (marginOverride).
 */
export function calculatePrice(costMxn: number, marginOverride?: number): number {
  if (!Number.isFinite(costMxn) || costMxn < 0) {
    throw new Error(`calculatePrice: costo inválido (${costMxn})`);
  }
  const margin = marginOverride ?? MARGIN_DEFAULT;
  return Math.ceil(costMxn * (1 + margin));
}

/** Margen real implícito entre un costo y un precio dados (para vista interna). */
export function impliedMarginPercent(costMxn: number, priceMxn: number): number {
  if (costMxn <= 0) return 0;
  return ((priceMxn - costMxn) / costMxn) * 100;
}

/**
 * Verifica que el price_mxn de un producto sea consistente con la regla D10.
 * Tolerancia de ±1 peso por redondeos históricos del catálogo.
 */
export function isPriceConsistent(costMxn: number, priceMxn: number): boolean {
  const expected = calculatePrice(costMxn);
  return Math.abs(priceMxn - expected) <= 1;
}
