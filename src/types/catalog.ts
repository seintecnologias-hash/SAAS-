/**
 * Types del catálogo de productos SEIN.
 * El catálogo vive en /catalog/*.json — estos types describen su forma.
 * Regla D3: el catálogo es un ciudadano de primera clase, aislado del codebase.
 */

export type Tier = 'basica' | 'avanzada' | 'premium';

export type ClientCategory = 'residencial' | 'pyme' | 'industrial' | 'gobierno';

export type CatalogCategory =
  | 'cameras_analog'
  | 'cameras_ip'
  | 'cameras_ptz'
  | 'cameras_pt'
  | 'cameras_wifi'
  | 'cameras_specialty'
  | 'dvr_xvr'
  | 'nvr'
  | 'switches_poe'
  | 'cables'
  | 'conduit'
  | 'accessories'
  | 'electric_fence'
  | 'intercoms'
  | 'access_control'
  | 'alarms';

/** Producto base — campos comunes a todo el catálogo. */
export interface CatalogProduct {
  sku: string;
  brand?: string;
  model?: string;
  short_name: string;
  /** Nombre que VE el cliente (funcionalidad, no spec). */
  client_name?: string;
  type?: string;
  features?: string[];
  /** Traducción de cada feature a lenguaje de cliente. */
  feature_labels?: Record<string, string>;
  tier_assignment?: Tier[];
  /** Precio de compra a distribuidor (MXN, sin IVA). */
  cost_mxn?: number;
  /** Precio de venta final (MXN, sin IVA). Regla D10: ceil(cost × 1.55). */
  price_mxn?: number;
  cost_per_meter_mxn?: number;
  price_per_meter_mxn?: number;
  unit?: 'pza' | 'm' | 'rollo' | 'kit' | 'par';
  meters_per_roll?: number;
  supplier?: string;
  tvc_sku?: string;
  notes?: string;
  is_active: boolean;
  // Campos específicos por categoría (cámaras, grabadores, switches...)
  connection?: string;
  resolution_mp?: number;
  resolution_label?: string;
  int_ext?: 'int' | 'ext' | 'both';
  use_cases?: string[];
  // Grabadores
  channels_hdcvi?: number;
  channels_ip?: number;
  channels_ip_extra?: number;
  max_channels_ip?: number;
  max_resolution?: string;
  hdd_slots?: number;
  max_hdd_tb?: number;
  ai_level?: 'none' | 'basic' | 'wizsense' | 'wizsense_pro' | 'wizmind' | 'wizmind_pro';
  codec?: string[];
  max_bitrate_kbps?: number;
  supports_active_deterrence?: boolean;
  // Switches
  total_ports?: number;
  poe_ports?: number;
  total_poe_watts?: number;
  managed?: boolean;
  // Accesorios
  capacity_tb?: number;
  cameras?: number;
  // Conduit
  size?: string;
  max_cables?: number | null;
}

export interface CatalogFile {
  category: string;
  last_updated?: string;
  notes?: string;
  products: CatalogProduct[];
}

/** Catálogo completo cargado y validado. */
export interface Catalog {
  files: Record<string, CatalogFile>;
  /** Índice plano por SKU — el SKU es único en todo el catálogo. */
  bySku: Map<string, CatalogProduct & { source_file: string }>;
  totalActive: number;
}

export interface CatalogValidationIssue {
  file: string;
  sku: string | null;
  severity: 'error' | 'warning';
  message: string;
}
