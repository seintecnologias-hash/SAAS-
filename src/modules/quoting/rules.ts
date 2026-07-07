/**
 * Reglas del cotizador interactivo (Addendum §A6, §A7, §A9).
 * El sistema SUGIERE, el vendedor SELECCIONA (Decisión D11).
 */
import type { CatalogProduct, ClientCategory, Tier } from '../../types/catalog';

// === A6.2 — Configuración por categoría de cliente (D12) ===
export interface ClientCategoryConfig {
  budget_range_per_point: { min: number; max: number };
  default_tier_focus: Tier;
  preferred_features: string[];
  preferred_features_exterior_only?: string[];
  avoid_features: string[];
  cable_default: string;
  max_total_budget?: number;
}

export const CLIENT_CATEGORIES: Record<ClientCategory, ClientCategoryConfig> = {
  residencial: {
    budget_range_per_point: { min: 250, max: 1200 },
    default_tier_focus: 'avanzada',
    preferred_features: ['full_color', 'audio', 'smart_dual_light', 'wifi', 'active_deterrence'],
    preferred_features_exterior_only: ['wizcolor'], // WizColor solo en cámaras de exterior
    avoid_features: ['anpr', 'people_counting', 'heatmap', 'ppe_detection', 'parking_detection'],
    cable_default: 'DAH-PFM920-5EU',
    max_total_budget: 45000,
  },
  pyme: {
    budget_range_per_point: { min: 300, max: 2000 },
    default_tier_focus: 'avanzada',
    preferred_features: ['full_color', 'audio', 'smd_plus', 'active_deterrence', 'wizcolor', 'smart_dual_light'],
    avoid_features: ['ppe_detection', 'fall_detection', 'thermal'],
    cable_default: 'DAH-PFM920-5EU',
    max_total_budget: 80000,
  },
  industrial: {
    budget_range_per_point: { min: 800, max: 15000 },
    default_tier_focus: 'premium',
    preferred_features: ['active_deterrence', 'anpr', 'ptz', 'autotracking', 'alarm_io', 'ik10', 'ppe_detection'],
    avoid_features: ['wifi'], // WiFi no es confiable en nave industrial
    cable_default: 'SAX-OFTPCAT5ECOPE305N', // Blindado por default (FTP)
  },
  gobierno: {
    budget_range_per_point: { min: 1000, max: 20000 },
    default_tier_focus: 'premium',
    preferred_features: ['face_recognition', 'anpr', 'ptz', 'autotracking', 'people_counting', 'ik10'],
    avoid_features: [],
    cable_default: 'SAX-OFTPCAT5ECOPE305N',
  },
};

// === A7 — Reglas de HDD por tier ===
export const HDD_RULES: Record<Tier, { recording_days: number; codec: 'H.265' | 'H.265+'; hdd_sizes_tb: number[] }> = {
  basica: { recording_days: 15, codec: 'H.265', hdd_sizes_tb: [1, 2] },
  avanzada: { recording_days: 30, codec: 'H.265+', hdd_sizes_tb: [2, 4] },
  premium: { recording_days: 60, codec: 'H.265+', hdd_sizes_tb: [4, 6, 8] },
};

/**
 * Selección automática de HDD: el más pequeño que cubra los días requeridos.
 * Si el cliente especificó días de grabación, sobreescribe el default del tier.
 */
export function selectHddTb(requiredGB: number, tier: Tier, hddCatalog: CatalogProduct[]): CatalogProduct | null {
  const allowedSizes = HDD_RULES[tier].hdd_sizes_tb;
  const candidates = hddCatalog
    .filter((h) => h.is_active && h.type === 'hdd' && typeof h.capacity_tb === 'number')
    .filter((h) => allowedSizes.includes(h.capacity_tb as number))
    .sort((a, b) => (a.capacity_tb as number) - (b.capacity_tb as number));
  const requiredTB = requiredGB / 1000;
  for (const hdd of candidates) {
    if ((hdd.capacity_tb as number) >= requiredTB) return hdd;
  }
  // Si ninguno alcanza, devolver el más grande permitido del tier
  return candidates.length > 0 ? candidates[candidates.length - 1] : null;
}

// === A6.3 — Regla de compatibilidad DVR ↔ Disuasión Activa (NO negociable) ===
export interface ValidationResult {
  valid: boolean;
  error?: string;
  suggestion?: string;
}

export function validateDvrCompatibility(
  cameras: CatalogProduct[],
  recorder: CatalogProduct,
): ValidationResult {
  const hasActiveDeterrence = cameras.some((c) => (c.features ?? []).includes('active_deterrence'));
  if (!hasActiveDeterrence) return { valid: true };

  // NVRs IP: la disuasión activa la gestiona la cámara TiOC directamente;
  // la regla dura aplica a grabadores analógicos (DVR/XVR).
  const isAnalogRecorder = recorder.type === 'dvr' || recorder.type === 'xvr';
  const supportsFlag = recorder.supports_active_deterrence === true;
  const modelHasI = /-I[23]\b|-I[23]\//.test(recorder.model ?? '');
  const isWizSensePro = (recorder.features ?? []).includes('wizsense_pro');

  if (isAnalogRecorder && !(supportsFlag || modelHasI || isWizSensePro)) {
    return {
      valid: false,
      error:
        '⚠️ Las cámaras con disuasión activa (TiOC) REQUIEREN un DVR serie WizSense (-I2 o -I3). El DVR seleccionado no es compatible.',
      suggestion: 'Cambiar a DH-XVR5108HS-I3/T o superior.',
    };
  }
  return { valid: true };
}

// === Sort inteligente por tier + categoría de cliente ===
export interface ScoredProduct {
  product: CatalogProduct;
  score: number;
  reasons: string[];
}

/**
 * Ordena candidatos de un tier para un tipo de cliente. No excluye por
 * presupuesto (el vendedor decide), pero penaliza fuera de rango y
 * features sin sentido para el cliente.
 */
export function sortCandidatesForTier(
  products: CatalogProduct[],
  tier: Tier,
  clientCategory: ClientCategory,
  intExt?: 'int' | 'ext',
): ScoredProduct[] {
  const cfg = CLIENT_CATEGORIES[clientCategory];
  const scored: ScoredProduct[] = [];

  for (const p of products) {
    if (!p.is_active) continue;
    if (!(p.tier_assignment ?? []).includes(tier)) continue;

    const features = p.features ?? [];
    const price = p.price_mxn ?? 0;
    let score = 0;
    const reasons: string[] = [];

    // Features preferidas para esta categoría de cliente
    for (const f of cfg.preferred_features) {
      if (features.includes(f)) {
        score += 10;
        reasons.push(`+${f}`);
      }
    }
    // Features preferidas solo en exterior (ej. wizcolor en residencial)
    if (cfg.preferred_features_exterior_only && intExt === 'ext') {
      for (const f of cfg.preferred_features_exterior_only) {
        if (features.includes(f)) {
          score += 10;
          reasons.push(`+${f} (ext)`);
        }
      }
    }
    // Features a evitar
    for (const f of cfg.avoid_features) {
      if (features.includes(f)) {
        score -= 15;
        reasons.push(`-${f} (no aplica a ${clientCategory})`);
      }
    }
    // Presupuesto por punto
    const { min, max } = cfg.budget_range_per_point;
    if (price >= min && price <= max) {
      score += 5;
      reasons.push('en presupuesto');
    } else if (price > max) {
      score -= Math.min(20, Math.ceil((price - max) / max) * 10);
      reasons.push('sobre presupuesto');
    }
    // Ubicación int/ext si el producto la declara
    if (intExt && p.int_ext && p.int_ext !== 'both' && p.int_ext !== intExt) {
      score -= 25;
      reasons.push(`ubicación ${p.int_ext} ≠ ${intExt}`);
    }

    scored.push({ product: p, score, reasons });
  }

  return scored.sort(
    (a, b) => b.score - a.score || (a.product.price_mxn ?? 0) - (b.product.price_mxn ?? 0),
  );
}

/**
 * Sugerencia de grabador: cubre el número de cámaras del proyecto en el tier,
 * respetando la regla TiOC.
 */
export function suggestRecorders(
  recorders: CatalogProduct[],
  cameraCount: number,
  connection: 'analog' | 'ip',
  tier: Tier,
  selectedCameras: CatalogProduct[],
): CatalogProduct[] {
  const channelOk = (r: CatalogProduct): boolean => {
    if (connection === 'analog') return (r.channels_hdcvi ?? 0) >= cameraCount;
    return (r.channels_ip ?? 0) >= cameraCount;
  };
  return recorders
    .filter((r) => r.is_active)
    .filter((r) => (r.tier_assignment ?? []).includes(tier))
    .filter(channelOk)
    .filter((r) => validateDvrCompatibility(selectedCameras, r).valid)
    .sort((a, b) => (a.price_mxn ?? 0) - (b.price_mxn ?? 0));
}
