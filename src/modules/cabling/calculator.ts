/**
 * Algoritmos de cálculo de cableado (Plan §4.2).
 * Cálculos DETERMINISTAS en JS/TS — nunca delegados a un LLM.
 */
import type { CablingNode } from './tree';
import { CablingTree } from './tree';

export const SLACK_FACTOR = 1.1; // +10% de holgura (decisión establecida)

/** Cable de UN dispositivo: recorre la ruta completa device → root. */
export function cableForDevice(node: CablingNode, tree: CablingTree): number {
  let totalMeters = 0;
  let current = node;
  while (current.parent_id !== null) {
    totalMeters += current.distance_to_parent;
    current = tree.getNode(current.parent_id);
  }
  return totalMeters;
}

/** Cable total del proyecto con 10% de holgura, redondeado arriba. */
export function totalCable(tree: CablingTree): number {
  const rawTotal = tree
    .getDevices()
    .reduce((sum, d) => sum + cableForDevice(d, tree), 0);
  return Math.ceil(rawTotal * SLACK_FACTOR);
}

/** Cable total SIN holgura (para desglose interno). */
export function totalCableRaw(tree: CablingTree): number {
  return tree.getDevices().reduce((sum, d) => sum + cableForDevice(d, tree), 0);
}

// === CANALIZACIÓN POR SEGMENTO ===
// Cada segmento (arista del árbol) se canaliza UNA VEZ; el tamaño del
// conducto depende de cuántos cables pasan por ahí.
export interface ConduitSegment {
  from_node_id: string;
  to_node_id: string;
  from_label: string;
  to_label: string;
  distance_meters: number;
  cables_passing_through: number;
  conduit_type: string; // 'tbd' hasta que el cotizador asigne por tier/ubicación
}

export function conduitSegments(tree: CablingTree): ConduitSegment[] {
  const segments: ConduitSegment[] = [];

  for (const node of tree.getAllNonRootNodes()) {
    if (node.node_type !== 'convergence') continue;
    const convergenceNode = node;
    const descendantDevices = tree.getDescendantDevices(convergenceNode.id);
    const directDeviceChildren = tree
      .getDirectChildren(convergenceNode.id)
      .filter((c) => c.node_type === 'device');

    if (convergenceNode.route_type === 'lineal') {
      // LINEAL: una sola canalización con la distancia MÁXIMA del grupo
      // (los cables se van sumando a la misma canaleta/tubo).
      if (directDeviceChildren.length > 0) {
        const maxChildDistance = Math.max(
          ...directDeviceChildren.map((c) => c.distance_to_parent),
        );
        segments.push({
          from_node_id: 'group_linear_' + convergenceNode.id,
          to_node_id: convergenceNode.id,
          from_label: `Grupo lineal (${directDeviceChildren.length} cám)`,
          to_label: convergenceNode.label,
          distance_meters: maxChildDistance,
          cables_passing_through: directDeviceChildren.length,
          conduit_type: 'tbd',
        });
      }
    } else {
      // CONVERGENTE: cada cámara trae su propia canalización al punto.
      for (const child of directDeviceChildren) {
        segments.push({
          from_node_id: child.id,
          to_node_id: convergenceNode.id,
          from_label: child.label,
          to_label: convergenceNode.label,
          distance_meters: child.distance_to_parent,
          cables_passing_through: 1,
          conduit_type: 'tbd',
        });
      }
    }

    // Segmento troncal (convergencia → padre) lleva TODOS los cables
    // de sus descendientes.
    if (convergenceNode.distance_to_parent > 0) {
      const parent = tree.getNode(convergenceNode.parent_id!);
      segments.push({
        from_node_id: convergenceNode.id,
        to_node_id: convergenceNode.parent_id!,
        from_label: convergenceNode.label,
        to_label: parent.label,
        distance_meters: convergenceNode.distance_to_parent,
        cables_passing_through: descendantDevices.length,
        conduit_type: 'tbd',
      });
    }
  }

  // Devices que cuelgan DIRECTO del root (sin convergencia): cada uno
  // requiere su propia canalización.
  for (const child of tree.getDirectChildren(tree.getRoot().id)) {
    if (child.node_type === 'device' && child.distance_to_parent > 0) {
      segments.push({
        from_node_id: child.id,
        to_node_id: tree.getRoot().id,
        from_label: child.label,
        to_label: tree.getRoot().label,
        distance_meters: child.distance_to_parent,
        cables_passing_through: 1,
        conduit_type: 'tbd',
      });
    }
  }

  return segments;
}

/** Metros totales de canalización (suma de segmentos). */
export function totalConduitMeters(tree: CablingTree): number {
  return conduitSegments(tree).reduce((sum, s) => sum + s.distance_meters, 0);
}

// === DIMENSIONAMIENTO DE CONDUCTO ===
// Valores para cable siamés/UTP estándar (~7mm de diámetro).
export function conduitDiameter(cablesCount: number): string {
  if (cablesCount <= 2) return '16mm'; // Tubo de 1/2"
  if (cablesCount <= 4) return '20mm'; // Tubo de 3/4"
  if (cablesCount <= 7) return '25mm'; // Tubo de 1"
  if (cablesCount <= 12) return '32mm'; // Tubo de 1 1/4"
  return '40mm'; // Tubo de 1 1/2"
}

// === H.265 vs H.265+ — CÁLCULO DE DISCO DURO ===
// H.265+ reduce el bitrate ~70% vs H.265 en escenas estáticas.
export interface CameraSpecForHdd {
  max_bitrate_kbps: number;
}

export function hddSizeGB(
  cameras: CameraSpecForHdd[],
  recordingDays: number,
  codec: 'H.265' | 'H.265+',
): number {
  const hoursPerDay = 24;
  let totalGB = 0;
  for (const cam of cameras) {
    const bitrateKbps =
      codec === 'H.265+' ? cam.max_bitrate_kbps * 0.3 : cam.max_bitrate_kbps;
    const gbPerDay = ((bitrateKbps / 8) * 3600 * hoursPerDay) / (1024 * 1024);
    totalGB += gbPerDay * recordingDays;
  }
  return Math.ceil(totalGB);
}

/** Bitrate default por resolución cuando el catálogo no lo especifica (kbps). */
export function defaultBitrateKbps(resolutionMp: number): number {
  if (resolutionMp <= 2) return 4096;
  if (resolutionMp <= 4) return 6144;
  if (resolutionMp <= 5) return 8192;
  if (resolutionMp <= 6) return 10240;
  return 12288; // 8MP/4K
}
