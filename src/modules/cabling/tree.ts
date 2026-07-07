/**
 * Árbol jerárquico de nodos de cableado (Decisión D4 — NO negociable).
 * Modela cómo se instala realmente en campo: puntos de convergencia
 * que alimentan otros puntos, con sub-convergencias arbitrarias.
 * Espejo en memoria de la tabla `visit_cabling_nodes`.
 */

export type NodeType = 'root' | 'convergence' | 'device';
export type RouteType = 'lineal' | 'convergente' | 'confirmar';
export type IntExt = 'int' | 'ext';

export interface CablingNode {
  id: string;
  parent_id: string | null; // null = root (grabador)
  node_type: NodeType;
  label: string;
  description?: string;
  /** Metros hasta el nodo padre. */
  distance_to_parent: number;
  // Solo device:
  device_type?: string; // 'bala' | 'domo' | 'ptz' | ...
  device_category?: string; // 'camera' | 'sensor' | 'intercom' | ...
  int_ext?: IntExt;
  location_detail?: string;
  height_meters?: number;
  // Solo root:
  recorder_type?: 'DVR' | 'NVR' | 'XVR';
  desired_recording_days?: number;
  client_preference?: 'economica' | 'premium' | 'no_dicho';
  // Solo convergence:
  route_type?: RouteType;
  sort_order?: number;
}

export class CablingTree {
  private nodes = new Map<string, CablingNode>();
  private childrenIndex = new Map<string | null, CablingNode[]>();

  constructor(nodes: CablingNode[]) {
    for (const n of nodes) this.nodes.set(n.id, n);
    for (const n of nodes) {
      const list = this.childrenIndex.get(n.parent_id) ?? [];
      list.push(n);
      this.childrenIndex.set(n.parent_id, list);
    }
    this.validate();
  }

  private validate(): void {
    const roots = [...this.nodes.values()].filter((n) => n.parent_id === null);
    if (roots.length !== 1) {
      throw new Error(`El árbol debe tener exactamente 1 nodo root (grabador); tiene ${roots.length}`);
    }
    if (roots[0].node_type !== 'root') {
      throw new Error('El nodo sin padre debe ser de tipo root');
    }
    // Padres existentes + detección de ciclos
    for (const n of this.nodes.values()) {
      if (n.parent_id !== null && !this.nodes.has(n.parent_id)) {
        throw new Error(`Nodo "${n.label}" apunta a un padre inexistente (${n.parent_id})`);
      }
      if (n.distance_to_parent < 0) {
        throw new Error(`Nodo "${n.label}" tiene distancia negativa`);
      }
    }
    const visited = new Set<string>();
    for (const n of this.nodes.values()) {
      let current: CablingNode | undefined = n;
      const path = new Set<string>();
      while (current && current.parent_id !== null) {
        if (path.has(current.id)) {
          throw new Error(`Ciclo detectado en el árbol en el nodo "${current.label}"`);
        }
        path.add(current.id);
        if (visited.has(current.id)) break;
        current = this.nodes.get(current.parent_id);
      }
      for (const id of path) visited.add(id);
    }
  }

  getNode(id: string): CablingNode {
    const n = this.nodes.get(id);
    if (!n) throw new Error(`Nodo no encontrado: ${id}`);
    return n;
  }

  getRoot(): CablingNode {
    return [...this.nodes.values()].find((n) => n.parent_id === null)!;
  }

  getAllNodes(): CablingNode[] {
    return [...this.nodes.values()];
  }

  getAllNonRootNodes(): CablingNode[] {
    return [...this.nodes.values()].filter((n) => n.parent_id !== null);
  }

  getDevices(): CablingNode[] {
    return [...this.nodes.values()].filter((n) => n.node_type === 'device');
  }

  getDirectChildren(id: string | null): CablingNode[] {
    return this.childrenIndex.get(id) ?? [];
  }

  /** Todos los devices descendientes de un nodo (recursivo). */
  getDescendantDevices(id: string): CablingNode[] {
    const out: CablingNode[] = [];
    const stack = [...this.getDirectChildren(id)];
    while (stack.length > 0) {
      const n = stack.pop()!;
      if (n.node_type === 'device') out.push(n);
      stack.push(...this.getDirectChildren(n.id));
    }
    return out;
  }
}
