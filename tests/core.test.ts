/**
 * Tests del núcleo de negocio — ejecutar con: npm test
 * Casos tomados directamente del plan (§4.1, Apéndice B) y addendum (A2, A4, A6.3).
 */
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { CablingTree, type CablingNode } from '../src/modules/cabling/tree';
import {
  cableForDevice,
  totalCable,
  totalCableRaw,
  conduitSegments,
  conduitDiameter,
  hddSizeGB,
} from '../src/modules/cabling/calculator';
import { calculatePrice, isPriceConsistent } from '../src/modules/catalog/pricing';
import { loadCatalog } from '../src/modules/catalog/loader';
import { decodeModel } from '../src/modules/catalog/model-decoder';
import {
  validateDvrCompatibility,
  sortCandidatesForTier,
  suggestRecorders,
  selectHddTb,
  HDD_RULES,
} from '../src/modules/quoting/rules';
import type { CatalogProduct } from '../src/types/catalog';

let passed = 0;
let failed = 0;
function test(name: string, fn: () => void): void {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`  ✗ ${name}\n    ${(e as Error).message}`);
  }
}

// ================================================================
console.log('\n== A2: Regla de precios (D10) ==');
test('cost $192.74 → $299', () => assert.equal(calculatePrice(192.74), 299));
test('cost $1,331.95 → $2,065', () => assert.equal(calculatePrice(1331.95), 2065));
test('override de margen 45%', () => assert.equal(calculatePrice(1000, 0.45), 1450));
test('consistencia catálogo: WD 1TB (1032 → 1600)', () =>
  assert.ok(isPriceConsistent(1032, 1600)));

// ================================================================
console.log('\n== Apéndice B: árbol con sub-convergencia ==');
// Root └── Nodo A (20m) ├── Cam 1 (15m) └── Nodo B (12m) ├── Cam 2 (8m) └── Cam 3 (10m)
const apendiceB: CablingNode[] = [
  { id: 'root', parent_id: null, node_type: 'root', label: 'Grabador', distance_to_parent: 0 },
  { id: 'A', parent_id: 'root', node_type: 'convergence', label: 'Nodo A', distance_to_parent: 20, route_type: 'convergente' },
  { id: 'cam1', parent_id: 'A', node_type: 'device', label: 'Cam 1', distance_to_parent: 15, device_category: 'camera' },
  { id: 'B', parent_id: 'A', node_type: 'convergence', label: 'Nodo B', distance_to_parent: 12, route_type: 'convergente' },
  { id: 'cam2', parent_id: 'B', node_type: 'device', label: 'Cam 2', distance_to_parent: 8, device_category: 'camera' },
  { id: 'cam3', parent_id: 'B', node_type: 'device', label: 'Cam 3', distance_to_parent: 10, device_category: 'camera' },
];
const treeB = new CablingTree(apendiceB);

test('Cable Cam 2 = 8+12+20 = 40m', () =>
  assert.equal(cableForDevice(treeB.getNode('cam2'), treeB), 40));
test('Cable Cam 3 = 10+12+20 = 42m', () =>
  assert.equal(cableForDevice(treeB.getNode('cam3'), treeB), 42));
test('Cable Cam 1 = 15+20 = 35m', () =>
  assert.equal(cableForDevice(treeB.getNode('cam1'), treeB), 35));
test('Cable crudo total = 117m; con 10% holgura = 129m', () => {
  assert.equal(totalCableRaw(treeB), 117);
  assert.equal(totalCable(treeB), Math.ceil(117 * 1.1)); // 129
});
test('Canalización segmento B→A: 12m con 2 cables', () => {
  const seg = conduitSegments(treeB).find((s) => s.from_node_id === 'B');
  assert.ok(seg);
  assert.equal(seg!.distance_meters, 12);
  assert.equal(seg!.cables_passing_through, 2);
});
test('Canalización segmento A→Root: 20m con 3 cables', () => {
  const seg = conduitSegments(treeB).find((s) => s.from_node_id === 'A');
  assert.ok(seg);
  assert.equal(seg!.distance_meters, 20);
  assert.equal(seg!.cables_passing_through, 3);
});

// ================================================================
console.log('\n== §4.1: árbol de ejemplo completo (9 cámaras) ==');
const plan41: CablingNode[] = [
  { id: 'root', parent_id: null, node_type: 'root', label: 'Grabador', distance_to_parent: 0 },
  { id: 'A', parent_id: 'root', node_type: 'convergence', label: 'Nodo A', distance_to_parent: 15, route_type: 'lineal' },
  { id: 'c1', parent_id: 'A', node_type: 'device', label: 'Cam 1', distance_to_parent: 15 },
  { id: 'c2', parent_id: 'A', node_type: 'device', label: 'Cam 2', distance_to_parent: 12 },
  { id: 'c3', parent_id: 'A', node_type: 'device', label: 'Cam 3', distance_to_parent: 18 },
  { id: 'Bn', parent_id: 'root', node_type: 'convergence', label: 'Nodo B', distance_to_parent: 0, route_type: 'convergente' },
  { id: 'c4', parent_id: 'Bn', node_type: 'device', label: 'Cam 4', distance_to_parent: 25 },
  { id: 'c5', parent_id: 'Bn', node_type: 'device', label: 'Cam 5', distance_to_parent: 22 },
  { id: 'c6', parent_id: 'Bn', node_type: 'device', label: 'Cam 6', distance_to_parent: 8 },
  { id: 'Cn', parent_id: 'root', node_type: 'convergence', label: 'Nodo C', distance_to_parent: 40, route_type: 'convergente' },
  { id: 'c7', parent_id: 'Cn', node_type: 'device', label: 'Cam 7', distance_to_parent: 10 },
  { id: 'Dn', parent_id: 'Cn', node_type: 'convergence', label: 'Nodo D', distance_to_parent: 12, route_type: 'lineal' },
  { id: 'c8', parent_id: 'Dn', node_type: 'device', label: 'Cam 8', distance_to_parent: 8 },
  { id: 'c9', parent_id: 'Dn', node_type: 'device', label: 'Cam 9', distance_to_parent: 15 },
];
const tree41 = new CablingTree(plan41);
test('Cable Cam 9 = 15+12+40 = 67m (sub-convergencia doble)', () =>
  assert.equal(cableForDevice(tree41.getNode('c9'), tree41), 67));
test('9 devices detectados', () => assert.equal(tree41.getDevices().length, 9));
test('Grupo lineal A: canalización = distancia máxima (18m), 3 cables', () => {
  const seg = conduitSegments(tree41).find((s) => s.from_node_id === 'group_linear_A');
  assert.ok(seg);
  assert.equal(seg!.distance_meters, 18);
  assert.equal(seg!.cables_passing_through, 3);
});
test('Nodo B a 0m del root: sin segmento troncal, cada cam con su canalización', () => {
  const segs = conduitSegments(tree41);
  assert.equal(segs.find((s) => s.from_node_id === 'Bn'), undefined);
  const cam4 = segs.find((s) => s.from_node_id === 'c4');
  assert.ok(cam4);
  assert.equal(cam4!.cables_passing_through, 1);
});
test('Segmento troncal C→root lleva 3 cables (Cam 7+8+9)', () => {
  const seg = conduitSegments(tree41).find((s) => s.from_node_id === 'Cn');
  assert.equal(seg!.cables_passing_through, 3);
  assert.equal(seg!.distance_meters, 40);
});

// Validación estructural del árbol
test('Árbol sin root lanza error', () => {
  assert.throws(() => new CablingTree([
    { id: 'x', parent_id: 'y', node_type: 'device', label: 'X', distance_to_parent: 5 },
    { id: 'y', parent_id: 'x', node_type: 'convergence', label: 'Y', distance_to_parent: 5 },
  ]));
});

// ================================================================
console.log('\n== Dimensionamiento de conducto y HDD ==');
test('Diámetros por número de cables', () => {
  assert.equal(conduitDiameter(2), '16mm');
  assert.equal(conduitDiameter(4), '20mm');
  assert.equal(conduitDiameter(7), '25mm');
  assert.equal(conduitDiameter(12), '32mm');
  assert.equal(conduitDiameter(13), '40mm');
});
test('HDD: 6 cám 4096kbps × 30 días H.265+ ≈ 30% del H.265', () => {
  const cams = Array(6).fill({ max_bitrate_kbps: 4096 });
  const h265 = hddSizeGB(cams, 30, 'H.265');
  const h265plus = hddSizeGB(cams, 30, 'H.265+');
  assert.ok(h265plus < h265 * 0.31 && h265plus > h265 * 0.29);
  // Sanidad: 1 cámara 4096kbps ≈ 42.2 GB/día en H.265
  assert.ok(Math.abs(hddSizeGB([{ max_bitrate_kbps: 4096 }], 1, 'H.265') - 43) <= 1);
});

// ================================================================
console.log('\n== Catálogo real: carga y validación ==');
const { catalog, issues } = loadCatalog(join(__dirname, '..', 'catalog'));
const errors = issues.filter((i) => i.severity === 'error');
test('Catálogo carga sin errores', () => {
  if (errors.length > 0) {
    throw new Error(errors.map((e) => `${e.file}:${e.sku} ${e.message}`).join('; '));
  }
});
test('≥150 productos activos cargados', () => {
  assert.ok(catalog.totalActive >= 150, `solo ${catalog.totalActive}`);
});
test('SKUs únicos en todo el catálogo', () => {
  assert.equal(catalog.bySku.size, [...Object.values(catalog.files)].reduce((s, f) => s + f.products.length, 0));
});
test('cables.json cargado con los 3 cables del addendum A3', () => {
  assert.ok(catalog.bySku.has('DAH-PFM920-5EU'));
  assert.ok(catalog.bySku.has('SAX-OUTPCAT5EGCOPEXT'));
  assert.ok(catalog.bySku.has('SAX-OFTPCAT5ECOPE305N'));
});

// ================================================================
console.log('\n== A4: decodificador de modelos ==');
test('DH-IPC-HDBW3849E-AS-IL: domo antivandálico wizsense_pro 8MP', () => {
  const d = decodeModel('DH-IPC-HDBW3849E-AS-IL');
  assert.equal(d.form_factor, 'dome_antivandal');
  assert.equal(d.series_level, 'wizsense_pro');
  assert.equal(d.resolution_mp, 8);
  assert.equal(d.resolution_indicator, 'wizcolor_sensor');
  const feats = d.features.map((f) => f.feature);
  assert.ok(feats.includes('audio_alarm'), `features: ${feats.join(',')}`);
  assert.ok(feats.includes('smart_dual_light'));
  assert.ok(feats.includes('ik10_antivandal'));
  assert.ok(feats.includes('wizcolor'));
});
test('-PV detecta disuasión activa', () => {
  const d = decodeModel('DH-HAC-ME1509THN-A-PV-S2');
  const feats = d.features.map((f) => f.feature);
  assert.ok(feats.includes('active_deterrence'));
  assert.ok(feats.includes('audio'));
  assert.equal(d.resolution_mp, 5);
  assert.equal(d.series_level, 'entry');
});

// ================================================================
console.log('\n== A6.3: validación TiOC ↔ DVR (regla crítica) ==');
const tiocCam = catalog.bySku.get('DAH-IPC-PT1239H-PV')! as CatalogProduct; // tiene active_deterrence
const basicDvr = catalog.bySku.get('SAX-XVR1E08-I')! as CatalogProduct; // supports_active_deterrence: false
const proDvr = catalog.bySku.get('DAH-XVR5108HS-I3-T')! as CatalogProduct; // -I3, true

test('Cámara TiOC + DVR básico Saxxon → BLOQUEADO', () => {
  const r = validateDvrCompatibility([tiocCam], basicDvr);
  assert.equal(r.valid, false);
  assert.ok(r.error!.includes('TiOC'));
});
test('Cámara TiOC + DVR -I3 → válido', () => {
  const r = validateDvrCompatibility([tiocCam], proDvr);
  assert.equal(r.valid, true);
});
test('Sin cámaras TiOC → cualquier DVR válido', () => {
  const normalCam = catalog.bySku.get('DAH-HAC-PT1509AN-A-LED')! as CatalogProduct;
  assert.equal(validateDvrCompatibility([normalCam], basicDvr).valid, true);
});

// ================================================================
console.log('\n== A6.2/A9: sort inteligente por categoría de cliente ==');
const ptCams = catalog.files['cameras-pt.json'].products;
test('Residencial avanzada: cámaras con audio/full_color arriba', () => {
  const sorted = sortCandidatesForTier(ptCams, 'avanzada', 'residencial', 'ext');
  assert.ok(sorted.length >= 2);
  assert.ok(sorted[0].score >= sorted[sorted.length - 1].score);
});
test('Industrial evita WiFi: IMOU WiFi penalizada', () => {
  const wifiCams = catalog.files['cameras-wifi.json'].products;
  const sorted = sortCandidatesForTier(wifiCams, 'premium', 'industrial');
  assert.ok(sorted.every((s) => s.score < 0 || !s.product.features?.includes('wifi') || s.reasons.some((r) => r.includes('-wifi'))));
});
test('Sugerencia de grabador: 6 cám analógicas TiOC en premium → solo -I2/-I3 con ≥8ch', () => {
  const dvrs = catalog.files['dvr-xvr.json'].products;
  const suggested = suggestRecorders(dvrs, 6, 'analog', 'premium', [tiocCam]);
  assert.ok(suggested.length > 0);
  for (const r of suggested) {
    assert.ok((r.channels_hdcvi ?? 0) >= 6);
    assert.equal(r.supports_active_deterrence, true, `${r.sku} no soporta TiOC`);
  }
});

// ================================================================
console.log('\n== A7: selección de HDD por tier ==');
const hdds = catalog.files['accessories.json'].products;
test('Básica 15 días, ~800GB requeridos → HDD 1TB', () => {
  const hdd = selectHddTb(800, 'basica', hdds);
  assert.equal(hdd?.capacity_tb, 1);
});
test('Premium 60 días, ~5000GB requeridos → HDD 6TB', () => {
  const hdd = selectHddTb(5000, 'premium', hdds);
  assert.equal(hdd?.capacity_tb, 6);
});
test('Reglas de días por tier: 15/30/60', () => {
  assert.equal(HDD_RULES.basica.recording_days, 15);
  assert.equal(HDD_RULES.avanzada.recording_days, 30);
  assert.equal(HDD_RULES.premium.recording_days, 60);
  assert.equal(HDD_RULES.basica.codec, 'H.265');
  assert.equal(HDD_RULES.premium.codec, 'H.265+');
});

// ================================================================
console.log(`\n${passed} pruebas pasaron, ${failed} fallaron`);
if (failed > 0) process.exit(1);
