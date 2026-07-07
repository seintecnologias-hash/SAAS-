/**
 * Decodificador de modelos Dahua (Addendum §A4).
 * Extrae funciones especiales del número de modelo sin que el vendedor
 * las conozca de memoria. Es una AYUDA, no reemplazo del catálogo:
 * el catálogo JSON tiene la lista definitiva de features por producto.
 * Usos: (1) validar el catálogo, (2) decodificar modelos nuevos,
 * (3) explicar al vendedor qué significan las letras.
 */

export interface DecodedFeature {
  feature: string;
  label: string;
  suffix: string;
}

export interface DecodedModel {
  input: string;
  form_factor: string | null;
  family: 'IPC' | 'HAC' | 'HDCVI' | 'unknown';
  series_level: 'entry' | 'wizsense' | 'wizsense_pro' | 'wizmind' | 'wizmind_pro' | null;
  series_features: string[];
  resolution_mp: number | null;
  resolution_indicator: string | null;
  features: DecodedFeature[];
}

// === SUFIJOS Y SU SIGNIFICADO ===
// Orden importa: los sufijos más largos se evalúan primero para evitar
// que '-A' capture antes que '-AS' o '-A180'.
const SUFFIX_MAP: Record<string, { feature: string; label: string }> = {
  // Óptica y movimiento
  '-ZAS': { feature: 'motorized_zoom_audio_sd', label: 'Zoom motorizado + micrófono + grabación de respaldo' },
  '-A180': { feature: 'panoramic_180', label: 'Vista ultra panorámica de 180° sin punto ciego' },
  '-A360': { feature: 'panoramic_360', label: 'Vista completa de 360° — un ojo que todo lo ve' },
  '-VF': { feature: 'varifocal', label: 'Lente ajustable para cubrir más o menos área' },
  '-Z': { feature: 'motorized_zoom', label: 'Zoom motorizado controlable desde su celular' },
  // Disuasión activa y audio
  '-PV': { feature: 'active_deterrence', label: 'Disuasión activa: sirena de 110 dB + luces policiales rojo/azul si detecta intrusos' },
  '-PIR': { feature: 'pir_sensor', label: 'Sensor corporal — solo detecta personas reales, no animales ni sombras' },
  '-ME': { feature: 'thermal_pir', label: 'Sensor de movimiento térmico corporal' },
  '-AS': { feature: 'audio_alarm', label: 'Micrófono + entradas/salidas de alarma para sirenas externas' },
  '-A': { feature: 'audio', label: 'Micrófono integrado — escuche lo que pasa' },
  // Iluminación
  '-IL': { feature: 'smart_dual_light', label: 'Iluminación inteligente: infrarrojo de noche, luz cálida al detectar personas' },
  '-LED': { feature: 'full_color_24_7', label: 'Imagen a color las 24 horas — nunca se ve en blanco y negro' },
  '-L': { feature: 'full_color_24_7', label: 'Imagen a color permanente' },
  // Conectividad
  '-SW': { feature: 'wifi', label: 'Conexión WiFi' },
  '-W': { feature: 'wifi', label: 'Conexión inalámbrica WiFi — sin cables de red' },
  '-S': { feature: 'micro_sd', label: 'Grabación de respaldo en memoria interna' },
  // Chasis
  '-E': { feature: 'ik10_antivandal', label: 'Blindaje antivandálico — resiste golpes y pedradas' },
};

// Sufijos ordenados por longitud descendente para matching sin ambigüedad
const ORDERED_SUFFIXES = Object.keys(SUFFIX_MAP).sort((a, b) => b.length - a.length);

// Revisiones de hardware que NO son features (S2, S3, 0280B = lente 2.8mm, etc.)
const REVISION_TOKEN = /^(S\d|E\d|T|H|N|\d{4}[A-Z]?)$/;

// === NÚMEROS DE RESOLUCIÓN EN MODELO ===
const RESOLUTION_INDICATORS: Record<string, string> = {
  '49': 'wizcolor_sensor', // Sensor nativo a color de noche (ej. 2849 = 8MP WizColor)
  '31': 'starlight_wdr',
  '41': 'starlight_wdr',
};

// Primer dígito del bloque numérico tras el dígito de serie → MP
const MP_MAP: Record<string, number> = {
  '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '8': 8, '9': 12,
};

// === SERIES Y NIVEL DE IA ===
const SERIES_MAP: Record<string, { level: DecodedModel['series_level']; features: string[] }> = {
  '1': { level: 'entry', features: [] },
  '2': { level: 'wizsense', features: ['tripwire', 'intrusion', 'smd_plus', 'human_vehicle_classification'] },
  '3': { level: 'wizsense_pro', features: ['tripwire', 'intrusion', 'smd_4', 'ai_ssa', 'acupick'] },
  '5': { level: 'wizmind', features: ['people_counting', 'heatmap', 'acupick', 'metadata', 'face_detection'] },
  '7': { level: 'wizmind_pro', features: ['face_recognition', 'anpr', 'stereo_analysis'] },
  '8': { level: 'wizmind_pro', features: ['face_recognition', 'anpr', 'behavior_analysis'] },
};

// === FORMA / CHASIS ===
const CHASSIS_MAP: Record<string, string> = {
  HDBW: 'dome_antivandal',
  HCBW: 'corner_mount',
  HFW: 'bullet',
  HDW: 'dome',
  HUM: 'pinhole',
  EBW: 'fisheye',
  PDW: 'multi_sensor',
  TPC: 'thermal',
  PTS: 'pan_tilt',
  EW: 'fisheye',
  PT: 'pan_tilt',
  SD: 'ptz',
};
const ORDERED_CHASSIS = Object.keys(CHASSIS_MAP).sort((a, b) => b.length - a.length);

/** Decodifica un número de modelo Dahua. Tolerante: nunca lanza. */
export function decodeModel(rawModel: string): DecodedModel {
  const model = rawModel.trim().toUpperCase();
  const result: DecodedModel = {
    input: rawModel,
    form_factor: null,
    family: 'unknown',
    series_level: null,
    series_features: [],
    resolution_mp: null,
    resolution_indicator: null,
    features: [],
  };

  // Familia
  if (model.includes('IPC')) result.family = 'IPC';
  else if (model.includes('HAC') || model.includes('XVR')) result.family = 'HAC';

  // Chasis
  for (const key of ORDERED_CHASSIS) {
    // Buscar como token dentro del cuerpo del modelo (tras familia)
    if (new RegExp(`(?:^|-)${key}`).test(model)) {
      result.form_factor = CHASSIS_MAP[key];
      break;
    }
  }
  // SD como prefijo de PTZ (DH-SD...) sin colisionar con sufijo -S
  if (!result.form_factor && /(?:^|-)SD\d/.test(model)) {
    result.form_factor = 'ptz';
  }

  // Bloque numérico principal: serie + resolución (ej. 3849, 1509, 2449)
  const numMatch = model.match(/(?:^|[A-Z])(\d{4})/);
  if (numMatch) {
    const block = numMatch[1];
    const seriesDigit = block[0];
    const series = SERIES_MAP[seriesDigit];
    if (series) {
      result.series_level = series.level;
      result.series_features = [...series.features];
    }
    const mp = MP_MAP[block[1]];
    if (mp !== undefined) result.resolution_mp = mp;
    const lastTwo = block.slice(2, 4);
    if (RESOLUTION_INDICATORS[lastTwo]) {
      result.resolution_indicator = RESOLUTION_INDICATORS[lastTwo];
    }
  }

  // Sufijos: analizar tokens después del bloque numérico
  const suffixPart = numMatch
    ? model.slice(model.indexOf(numMatch[1]) + numMatch[1].length)
    : model;
  const tokens = suffixPart.split('-').filter(Boolean).filter((t) => !REVISION_TOKEN.test(t));

  const found = new Set<string>();
  for (const token of tokens) {
    // Un token puede ser compuesto (ej. "ZAS"); probar match exacto primero,
    // luego descomposición greedy de izquierda a derecha.
    let rest = token;
    while (rest.length > 0) {
      const hit = ORDERED_SUFFIXES.find((s) => rest.startsWith(s.slice(1)));
      if (!hit) break;
      const entry = SUFFIX_MAP[hit];
      if (!found.has(entry.feature)) {
        found.add(entry.feature);
        result.features.push({ ...entry, suffix: hit });
      }
      rest = rest.slice(hit.length - 1);
    }
  }

  // Indicador de sensor también es feature vendible
  if (result.resolution_indicator === 'wizcolor_sensor' && !found.has('wizcolor')) {
    result.features.push({
      feature: 'wizcolor',
      label: 'Imagen a color incluso de noche (WizColor)',
      suffix: '49',
    });
  }

  return result;
}

/** Labels de venta listos para mostrar al vendedor. */
export function decodedLabels(model: string): string[] {
  return decodeModel(model).features.map((f) => f.label);
}
