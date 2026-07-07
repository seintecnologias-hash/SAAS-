# SEIN SaaS — Plan de Ejecución Integral

**Autor:** Claude Opus 4.6 (planificación estratégica + arquitectura)
**Ejecutor:** Claude Fable 5 (implementación)
**Fecha de emisión:** Julio 2026
**Versión:** 1.0

---

## 0. CONTEXTO Y DECISIONES FIRMES

### 0.1 Qué es SEIN

SEIN: Seguridad e Innovación es una empresa de seguridad electrónica en Tepic, Nayarit, operada por su dueño con apoyo de un contratista técnico. Cubre Tepic, Puerto Vallarta y Bahía de Banderas. Servicios: CCTV, cercas eléctricas, videoporteros, control de acceso, alarmas. Equipos: Dahua y Hikvision.

### 0.2 Decisiones NO negociables (Fable no debe alterar)

| # | Decisión | Justificación |
|---|----------|---------------|
| D1 | **Un solo sistema integrado**, no herramientas separadas | Decisión explícita del dueño |
| D2 | **Máximo 3 opciones por cotización** (Básica, Avanzada, Premium) | Filosofía de venta: funcionalidad + precio, sin sobrecargar al cliente |
| D3 | **Catálogo de productos aislado** en su propio archivo/módulo | El catálogo crece frecuentemente; editar productos no debe requerir tocar el codebase |
| D4 | **Calculador de cableado con árbol jerárquico de nodos**, no grupos planos | Refleja cómo se instala realmente en campo: puntos de convergencia alimentando otros puntos |
| D5 | **Cotizaciones orientadas a venta**, con lenguaje de valor y diferenciadores claros | El cliente ve funcionalidad y beneficio, nunca specs técnicas crudas |
| D6 | **Sin precios en mensajes de WhatsApp** | El precio se presenta con la cotización formal |
| D7 | **Español mexicano** en toda la interfaz y outputs al cliente | Mercado 100% local |
| D8 | **PWA (Progressive Web App)** como plataforma | Mejor costo-beneficio para empresa de este tamaño (ver justificación en §1.2) |

### 0.3 Decisiones sugeridas (Fable puede ajustar con justificación)

Estas decisiones representan mi mejor criterio arquitectónico, pero si Fable encuentra una alternativa más simple, robusta, o que reduzca complejidad significativamente, puede desviarse documentando el porqué.

| # | Sugerencia | Alternativa aceptable si... |
|---|------------|----------------------------|
| S1 | Next.js 14+ (App Router) como framework | Otro framework React si simplifica hosting o elimina complejidad innecesaria |
| S2 | Supabase como backend (Postgres, Auth, Realtime, Storage) | Firebase o backend propio solo si hay un blocker real con Supabase |
| S3 | Tailwind CSS para estilos | Cualquier sistema CSS que no agregue build complexity |
| S4 | Vercel para deploy (free tier → Pro cuando crezca) | Cualquier CDN/hosting compatible con Next.js |
| S5 | Estructura de archivos por módulo funcional (no por tipo de archivo) | Convención de Next.js App Router si Fable la considera más mantenible |
| S6 | shadcn/ui como biblioteca de componentes base | Cualquier biblioteca ligera que no genere vendor lock-in |

---

## 1. ARQUITECTURA TÉCNICA

### 1.1 Stack tecnológico

```
┌─────────────────────────────────────────────────┐
│                   CLIENTE (PWA)                  │
│  Next.js 14+ · React 18+ · Tailwind · shadcn/ui │
│  Service Worker (offline) · GPS · Cámara · Push  │
├─────────────────────────────────────────────────┤
│                 SUPABASE (BaaS)                  │
│  PostgreSQL · Auth (JWT + RLS) · Realtime        │
│  Storage (fotos de visita) · Edge Functions       │
├─────────────────────────────────────────────────┤
│              INTEGRACIONES EXTERNAS              │
│  WhatsApp Business API · Google Maps Platform    │
│  Higgsfield MCP · Meta Ads MCP · Formspree       │
│  Claude API (generación de cotizaciones)         │
└─────────────────────────────────────────────────┘
```

### 1.2 Por qué PWA y no app nativa

- **Un solo codebase** para escritorio, tablet y celular
- **Cero costo de app stores** (Apple $99/año, Google $25 una vez)
- **Instalable** en pantalla de inicio del teléfono como app nativa
- **Offline-first** con Service Workers — el levantamiento funciona sin señal
- **Acceso a GPS, cámara y notificaciones push** — todo lo que necesita un técnico en campo
- **Actualizaciones instantáneas** sin pasar por revisión de app store
- **Costo de desarrollo ~40-60% menor** que app nativa + web separadas

### 1.3 Estructura de módulos

```
sein-saas/
├── src/
│   ├── app/                          # Next.js App Router pages
│   │   ├── (auth)/                   # Login, registro
│   │   ├── (dashboard)/              # Layout principal post-login
│   │   │   ├── levantamiento/        # Módulo de visita técnica
│   │   │   ├── cotizador/            # Motor de cotizaciones
│   │   │   ├── clientes/             # CRM
│   │   │   ├── proyectos/            # Gestión de proyectos activos
│   │   │   ├── cuadrillas/           # Gestión de equipos
│   │   │   ├── marketing/            # Mapa de prospección + contenido
│   │   │   ├── inventario/           # Stock y proveedores
│   │   │   ├── finanzas/             # Cobranza, flujo, rentabilidad
│   │   │   ├── garantias/            # Contratos de mantenimiento
│   │   │   ├── reportes/             # Dashboards ejecutivos
│   │   │   └── admin/                # Usuarios, roles, configuración
│   │   └── api/                      # API routes (Edge Functions)
│   │
│   ├── modules/                      # Lógica de negocio por dominio
│   │   ├── catalog/                  # ★ CATÁLOGO AISLADO ★
│   │   │   ├── products.ts           # Definiciones de productos
│   │   │   ├── tiers.ts              # Lógica de asignación a tiers
│   │   │   ├── pricing.ts            # Precios y márgenes
│   │   │   └── index.ts              # Exports del módulo
│   │   ├── cabling/                  # ★ CALCULADOR JERÁRQUICO ★
│   │   │   ├── tree.ts               # Estructura de árbol de nodos
│   │   │   ├── calculator.ts         # Cálculos de cable y canalización
│   │   │   └── conduit-sizing.ts     # Dimensionamiento de conducto
│   │   ├── quoting/                  # Motor de cotización 3-tier
│   │   ├── visit/                    # Captura de visita técnica
│   │   ├── crm/                      # Gestión de clientes
│   │   ├── crew/                     # Gestión de cuadrillas
│   │   ├── marketing/                # Prospección y contenido
│   │   ├── inventory/                # Inventario
│   │   ├── finance/                  # Finanzas y cobranza
│   │   ├── warranty/                 # Garantías y mantenimiento
│   │   └── reports/                  # Reportes y analytics
│   │
│   ├── components/                   # Componentes compartidos de UI
│   ├── lib/                          # Utilidades, Supabase client, etc.
│   └── types/                        # TypeScript types globales
│
├── catalog/                          # ★ ARCHIVOS DE CATÁLOGO (editables por Fable) ★
│   ├── cameras-analog.json
│   ├── cameras-ip.json
│   ├── cameras-ptz.json
│   ├── dvr-nvr.json
│   ├── cables.json
│   ├── conduit.json
│   ├── accessories.json
│   ├── electric-fence.json
│   ├── intercoms.json
│   ├── access-control.json
│   ├── alarms.json
│   └── _schema.json                  # Schema de validación del catálogo
│
├── supabase/
│   ├── migrations/                   # SQL migrations
│   └── seed.sql                      # Datos iniciales
│
└── public/
    ├── manifest.json                 # PWA manifest
    └── sw.js                         # Service Worker
```

**Nota para Fable sobre el catálogo:** El directorio `catalog/` en la raíz contiene archivos JSON planos que definen todos los productos. El módulo `src/modules/catalog/` contiene la lógica TypeScript que lee, valida y expone esos datos al resto de la aplicación. Cuando necesites agregar una cámara IP nueva, solo editas `catalog/cameras-ip.json` — el codebase no se toca. El schema `_schema.json` valida que cada producto tenga los campos requeridos antes de que la app los use.

---

## 2. ESQUEMA DE DATOS (PostgreSQL / Supabase)

### 2.1 Diagrama de relaciones principales

```
users ──┬── site_visits ── visit_cabling_nodes
        │        │
        │        └── visit_photos
        │
        ├── quotes ──┬── quote_tiers (3 por quote)
        │             │      └── quote_tier_items (productos por tier)
        │             └── quote_cabling_snapshot
        │
        ├── projects ──┬── project_tasks
        │               ├── project_crew_assignments
        │               ├── project_materials (inventario consumido)
        │               └── project_payments
        │
        ├── clients ──┬── client_contacts
        │              ├── client_sites
        │              └── client_interactions (CRM log)
        │
        ├── crews ── crew_members
        │
        ├── marketing_prospects (mapa)
        │
        ├── warranty_contracts ── warranty_visits
        │
        └── inventory_items ── inventory_movements
```

### 2.2 Tablas core (DDL)

**Nota para Fable:** Estas son las tablas mínimas para el MVP. Agrega columnas o tablas auxiliares según necesites, pero no elimines ni renombres estas columnas sin documentar el cambio. Todas las tablas usan UUID como PK y timestamps automáticos.

```sql
-- ============================================================
-- USUARIOS Y ROLES
-- ============================================================
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL CHECK (role IN (
    'owner',        -- Acceso total
    'manager',      -- Todo excepto config de sistema y facturación
    'crew_lead',    -- Sus cuadrillas + levantamientos + proyectos asignados
    'salesperson',  -- Clientes + levantamientos + cotizaciones
    'installer'     -- Solo tareas asignadas y checklist de instalación
  )),
  avatar_url TEXT,
  is_active BOOLEAN DEFAULT true,
  last_location JSONB,           -- {lat, lng, timestamp} para mapa de admin
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- CLIENTES
-- ============================================================
CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,                          -- "Sr. Ramírez" o "Ferretería Don Beto"
  client_type TEXT CHECK (client_type IN ('residential', 'commercial', 'government', 'hoa')),
  phone TEXT,
  email TEXT,
  address TEXT,
  city TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  source TEXT,                                  -- 'referral', 'meta_ads', 'walk_in', 'website', 'tiktok'
  avatar_id TEXT,                               -- Perfil de cliente (ID del avatar/persona)
  status TEXT DEFAULT 'prospect' CHECK (status IN (
    'prospect', 'quoted', 'negotiating', 'won', 'lost', 'active_client', 'maintenance'
  )),
  notes TEXT,
  assigned_to UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE client_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT,                                    -- 'decision_maker', 'contact', 'gatekeeper'
  phone TEXT,
  email TEXT
);

CREATE TABLE client_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id),
  type TEXT CHECK (type IN ('call', 'whatsapp', 'visit', 'email', 'note', 'quote_sent', 'follow_up')),
  content TEXT,
  scheduled_at TIMESTAMPTZ,                     -- Para seguimientos programados
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- VISITAS / LEVANTAMIENTOS TÉCNICOS
-- ============================================================
CREATE TABLE site_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id),
  user_id UUID REFERENCES users(id),            -- Quién hizo el levantamiento
  visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
  raw_notes TEXT,                                -- Notas crudas del dictado
  structured_data JSONB,                         -- Output procesado (el JSON de captura-visita)
  services TEXT[],                               -- {'CCTV', 'cerca_electrica', 'videoportero', ...}
  urgency TEXT CHECK (urgency IN ('alta', 'media', 'baja')),
  risks JSONB,                                   -- [{risk, implication}]
  missing_info JSONB,                            -- [{item, how_to_confirm}]
  whatsapp_message TEXT,                         -- Mensaje generado listo para enviar
  whatsapp_sent BOOLEAN DEFAULT false,
  quote_due_date DATE,
  status TEXT DEFAULT 'captured' CHECK (status IN (
    'captured', 'processing', 'ready_to_quote', 'quoted', 'archived'
  )),
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- ÁRBOL DE CABLEADO (nodos jerárquicos) ★ CORE ★
-- ============================================================
-- Cada nodo puede ser: root (DVR/NVR), convergence (punto de reunión), o device (cámara/sensor)
-- parent_id apunta al nodo padre en el árbol → forma la jerarquía real de instalación
CREATE TABLE visit_cabling_nodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID REFERENCES site_visits(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES visit_cabling_nodes(id),  -- NULL = root (grabador)
  node_type TEXT NOT NULL CHECK (node_type IN ('root', 'convergence', 'device')),
  label TEXT NOT NULL,             -- 'A', 'B', 'C' para convergencia; 'Cam 1', 'Cam 2' para devices
  description TEXT,                -- 'esquina del medidor', 'poste del portón'
  distance_to_parent NUMERIC(7,2) DEFAULT 0,  -- metros hasta el nodo padre

  -- Solo para nodos tipo 'device':
  device_type TEXT,                -- 'bala', 'domo', 'ptz', 'sensor_movimiento', etc.
  device_category TEXT,            -- 'camera', 'sensor', 'intercom', etc.
  int_ext TEXT CHECK (int_ext IN ('int', 'ext')),
  location_detail TEXT,            -- 'frente-esquina', 'patio de carga'
  height_meters NUMERIC(4,1),     -- Altura de instalación

  -- Solo para nodos tipo 'root':
  recorder_type TEXT,              -- 'DVR', 'NVR', 'XVR'
  recorder_location TEXT,
  power_nearby BOOLEAN,
  internet_available BOOLEAN,
  desired_recording_days INTEGER,
  client_preference TEXT CHECK (client_preference IN ('economica', 'premium', 'no_dicho')),

  -- Solo para nodos tipo 'convergence':
  route_type TEXT CHECK (route_type IN ('lineal', 'convergente', 'confirmar')),

  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Índice para recorrer el árbol eficientemente
CREATE INDEX idx_cabling_parent ON visit_cabling_nodes(parent_id);
CREATE INDEX idx_cabling_visit ON visit_cabling_nodes(visit_id);

CREATE TABLE visit_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID REFERENCES site_visits(id) ON DELETE CASCADE,
  node_id UUID REFERENCES visit_cabling_nodes(id),  -- Opcional: foto asociada a un nodo
  storage_path TEXT NOT NULL,
  caption TEXT,
  taken_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- COTIZACIONES
-- ============================================================
CREATE TABLE quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID REFERENCES site_visits(id),
  client_id UUID REFERENCES clients(id),
  user_id UUID REFERENCES users(id),
  quote_number TEXT UNIQUE,                      -- 'SEIN-2026-0042'
  services TEXT[],
  total_cable_meters NUMERIC(7,2),
  total_conduit_meters NUMERIC(7,2),
  cabling_tree_snapshot JSONB,                   -- Snapshot congelado del árbol al momento de cotizar
  valid_until DATE,
  status TEXT DEFAULT 'draft' CHECK (status IN (
    'draft', 'sent', 'viewed', 'negotiating', 'accepted', 'rejected', 'expired'
  )),
  accepted_tier TEXT,                            -- cuál de las 3 aceptó
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE quote_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id UUID REFERENCES quotes(id) ON DELETE CASCADE,
  tier TEXT NOT NULL CHECK (tier IN ('basica', 'avanzada', 'premium')),
  display_name TEXT NOT NULL,                    -- Nombre orientado al cliente (e.g., 'Protección Esencial')
  tagline TEXT,                                  -- Frase de valor (e.g., 'Vigila lo importante sin complicaciones')
  total_price NUMERIC(10,2),
  total_cost NUMERIC(10,2),                      -- Costo interno (no visible al cliente)
  margin_percent NUMERIC(5,2),                   -- Margen calculado
  installation_price NUMERIC(10,2),
  monthly_price NUMERIC(10,2),                   -- Si aplica (monitoreo, mantenimiento)
  highlights TEXT[],                             -- Diferenciadores clave visibles al cliente (3-5 bullets)
  sort_order INTEGER DEFAULT 0,
  is_recommended BOOLEAN DEFAULT false           -- Marcar la opción sugerida
);

CREATE TABLE quote_tier_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tier_id UUID REFERENCES quote_tiers(id) ON DELETE CASCADE,
  product_sku TEXT NOT NULL,                     -- Referencia al catálogo
  product_name TEXT NOT NULL,                    -- Snapshot del nombre al momento de cotizar
  category TEXT,                                 -- 'camera', 'recorder', 'cable', 'conduit', 'accessory'
  quantity NUMERIC(7,2) DEFAULT 1,
  unit TEXT DEFAULT 'pza',                       -- 'pza', 'm', 'rollo', 'kit'
  unit_cost NUMERIC(10,2),
  unit_price NUMERIC(10,2),
  subtotal_price NUMERIC(10,2),
  description TEXT,                              -- Descripción orientada al cliente (funcionalidad, no spec)
  sort_order INTEGER DEFAULT 0
);

-- ============================================================
-- PROYECTOS (post-venta)
-- ============================================================
CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id UUID REFERENCES quotes(id),
  client_id UUID REFERENCES clients(id),
  name TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN (
    'pending', 'scheduled', 'materials_ordered', 'in_progress', 'paused',
    'pending_payment', 'completed', 'warranty'
  )),
  scheduled_date DATE,
  estimated_hours NUMERIC(5,1),
  actual_hours NUMERIC(5,1),
  advance_payment NUMERIC(10,2),                -- Anticipo recibido
  advance_percent NUMERIC(5,2) DEFAULT 50,      -- Porcentaje de anticipo requerido
  total_quoted NUMERIC(10,2),
  total_cost NUMERIC(10,2),
  actual_profit NUMERIC(10,2),                   -- Se calcula al completar
  notes TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE project_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  assigned_to UUID REFERENCES users(id),
  title TEXT NOT NULL,
  description TEXT,
  category TEXT,                                 -- 'preparation', 'installation', 'testing', 'cleanup'
  is_checklist_item BOOLEAN DEFAULT false,       -- Para el checklist de instalación
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'done', 'blocked')),
  sort_order INTEGER DEFAULT 0,
  completed_at TIMESTAMPTZ
);

CREATE TABLE project_crew_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  crew_id UUID REFERENCES crews(id),
  assigned_date DATE,
  role TEXT                                      -- 'lead', 'support'
);

-- ============================================================
-- CUADRILLAS
-- ============================================================
CREATE TABLE crews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,                            -- 'Cuadrilla Norte', 'Cuadrilla Vallarta'
  lead_id UUID REFERENCES users(id),
  zone TEXT,                                     -- 'Tepic', 'Puerto Vallarta', 'Bahía de Banderas'
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE crew_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  crew_id UUID REFERENCES crews(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id),
  role TEXT DEFAULT 'installer',
  joined_at DATE DEFAULT CURRENT_DATE
);

-- ============================================================
-- MARKETING / PROSPECCIÓN
-- ============================================================
CREATE TABLE marketing_prospects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  business_type TEXT,                            -- 'tienda', 'restaurante', 'farmacia', 'residencial', etc.
  address TEXT,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  phone TEXT,
  status TEXT DEFAULT 'identified' CHECK (status IN (
    'identified', 'to_visit', 'visited', 'quoted', 'won', 'lost', 'not_interested'
  )),
  source TEXT,                                   -- 'google_maps_scan', 'walking', 'referral', 'meta_ad'
  assigned_to UUID REFERENCES users(id),
  notes TEXT,
  next_action TEXT,
  next_action_date DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- INVENTARIO
-- ============================================================
CREATE TABLE inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_sku TEXT NOT NULL,
  product_name TEXT NOT NULL,
  category TEXT,
  quantity_on_hand NUMERIC(7,2) DEFAULT 0,
  quantity_reserved NUMERIC(7,2) DEFAULT 0,      -- Asignada a proyectos pendientes
  min_stock NUMERIC(7,2) DEFAULT 0,              -- Alerta de reorden
  unit_cost NUMERIC(10,2),
  supplier TEXT,
  location TEXT,                                  -- 'almacén Tepic', 'bodega Vallarta'
  last_purchase_date DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID REFERENCES inventory_items(id),
  project_id UUID REFERENCES projects(id),
  movement_type TEXT CHECK (movement_type IN ('purchase', 'consume', 'return', 'adjust', 'transfer')),
  quantity NUMERIC(7,2),
  unit_cost NUMERIC(10,2),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- GARANTÍAS Y MANTENIMIENTO (ingreso recurrente)
-- ============================================================
CREATE TABLE warranty_contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id),
  project_id UUID REFERENCES projects(id),
  contract_type TEXT CHECK (contract_type IN ('warranty', 'maintenance', 'monitoring')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  monthly_fee NUMERIC(10,2),                     -- Para contratos de mantenimiento/monitoreo
  coverage_details TEXT,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'expiring_soon', 'expired', 'renewed', 'cancelled')),
  auto_renew BOOLEAN DEFAULT false,
  next_visit_date DATE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE warranty_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id UUID REFERENCES warranty_contracts(id),
  visit_date DATE,
  type TEXT CHECK (type IN ('preventive', 'corrective', 'emergency')),
  findings TEXT,
  actions_taken TEXT,
  parts_used JSONB,                              -- [{sku, qty, cost}]
  technician_id UUID REFERENCES users(id),
  client_signature_url TEXT,                     -- Firma digital del cliente
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- FINANZAS
-- ============================================================
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id),
  client_id UUID REFERENCES clients(id),
  amount NUMERIC(10,2) NOT NULL,
  payment_type TEXT CHECK (payment_type IN ('advance', 'partial', 'final', 'maintenance', 'credit_installment')),
  payment_method TEXT,                            -- 'transfer', 'cash', 'card', 'credit'
  reference TEXT,
  paid_at TIMESTAMPTZ,
  due_date DATE,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'overdue', 'cancelled')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Para ventas a crédito
CREATE TABLE credit_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id),
  client_id UUID REFERENCES clients(id),
  total_amount NUMERIC(10,2),
  down_payment NUMERIC(10,2),
  num_installments INTEGER,
  installment_amount NUMERIC(10,2),
  interest_rate NUMERIC(5,2) DEFAULT 0,
  start_date DATE,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'defaulted'))
);
```

---

## 3. MÓDULO: CATÁLOGO DE PRODUCTOS (★ AISLADO ★)

### 3.1 Estructura de un producto en el catálogo

Cada archivo JSON en `catalog/` sigue este schema:

```jsonc
// catalog/cameras-analog.json
{
  "category": "cameras_analog",
  "last_updated": "2026-07-05",
  "products": [
    {
      "sku": "DAH-HFW1200C-A",
      "brand": "Dahua",
      "model": "DH-HAC-HFW1200CN-A",
      "short_name": "Bala 2MP Full Color + Audio",
      "client_name": "Cámara a color 24/7 con micrófono",   // ★ Lo que ve el cliente
      "description_by_tier": {
        "basica": null,                                       // No disponible en básica
        "avanzada": "Ve a todo color incluso de noche. Incluye micrófono para escuchar lo que pasa.",
        "premium": null                                       // Se reemplaza por modelo superior
      },
      "type": "bala",
      "resolution_mp": 2,
      "resolution_label": "1080p Full HD",
      "features": ["full_color", "audio", "ip67", "smd_plus"],
      "feature_labels": {                                      // ★ Lenguaje para el cliente
        "full_color": "Imagen a color de día y de noche",
        "audio": "Micrófono integrado — escucha lo que pasa",
        "ip67": "Resistente a lluvia y polvo",
        "smd_plus": "Detecta personas y vehículos (menos falsas alarmas)"
      },
      "codec": ["H.265", "H.265+"],
      "max_bitrate_kbps": 4096,
      "int_ext": "both",
      "tier_assignment": ["avanzada"],                         // En qué tier(s) se ofrece
      "cost_mxn": 850,
      "price_mxn": 1450,
      "supplier": "TVC",
      "supplier_sku": "TVC-12345",
      "compatible_with": ["XVR", "DVR_5en1"],
      "image_url": "/catalog/images/dah-hfw1200c-a.webp",
      "is_active": true
    }
  ]
}
```

### 3.2 Reglas de asignación a tiers

El archivo `src/modules/catalog/tiers.ts` define las reglas de qué productos van en cada tier. La lógica se basa en el servicio y el perfil del cliente:

```typescript
// Ejemplo de la lógica (Fable implementa la versión final)
interface TierRules {
  cctv: {
    basica: {
      cameras: 'resolution_mp <= 2 && !features.includes("full_color")',
      recorder: 'channels == min_needed && hdd_tb == 1',
      cable: 'type == "siames_standard"',
      conduit: 'type == "canaleta_plastica"'
    },
    avanzada: {
      cameras: 'resolution_mp >= 2 && features.includes("full_color")',
      recorder: 'channels == next_tier_up && hdd_tb == 2',
      cable: 'type == "siames_standard"',
      conduit: 'type == "tubo_pvc" || "canaleta_metalica"'
    },
    premium: {
      cameras: 'resolution_mp >= 4 && features.includes("active_deterrence")',
      recorder: 'channels >= 8 && hdd_tb >= 4 && features.includes("ai_search")',
      cable: 'type == "siames_premium" || "utp_cat6"',
      conduit: 'type == "tubo_galvanizado" || "tubo_pvc_pesado"'
    }
  }
}
```

### 3.3 Cómo Fable edita el catálogo

Para agregar un producto:
1. Abrir el archivo JSON correspondiente en `catalog/`
2. Agregar el objeto del producto siguiendo el schema
3. Asignar tier(s) en `tier_assignment`
4. El validador (`_schema.json`) verifica automáticamente que los campos requeridos estén presentes

Para editar precios:
1. Modificar `cost_mxn` y/o `price_mxn` en el producto
2. Los márgenes se recalculan automáticamente

**Nunca tocar `src/modules/catalog/` para cambios de inventario — solo `catalog/*.json`.**

---

## 4. MÓDULO: CALCULADOR DE CABLEADO JERÁRQUICO (★ CORE ★)

### 4.1 Modelo conceptual del árbol

```
Grabador (ROOT)
├── [15m] Nodo A — "esquina del medidor" (LINEAL)
│   ├── [15m] Cam 1 — bala ext, frente-esquina
│   ├── [12m] Cam 2 — bala ext, frente-centro
│   └── [18m] Cam 3 — bala ext, frente-lejana
│
├── [0m] Nodo B — "directo al grabador" (CONVERGENTE)
│   ├── [25m] Cam 4 — ext, patio de carga
│   ├── [22m] Cam 5 — ext, costado
│   └── [8m] Cam 6 — int, mostrador
│
└── [40m] Nodo C — "esquina jardín" (CONVERGENTE)
    ├── [10m] Cam 7 — ext, jardín norte
    └── [12m] Nodo D — "barda fondo" (LINEAL)
        ├── [8m] Cam 8 — ext, barda izquierda
        └── [15m] Cam 9 — ext, barda derecha
```

### 4.2 Algoritmos de cálculo

```typescript
// === CABLE POR DISPOSITIVO ===
// Cada cable recorre la ruta COMPLETA desde el dispositivo hasta el root
function cableForDevice(node: CablingNode, tree: CablingTree): number {
  let totalMeters = 0;
  let current = node;
  while (current.parent_id !== null) {
    totalMeters += current.distance_to_parent;
    current = tree.getNode(current.parent_id);
  }
  return totalMeters;
}

// === CABLE TOTAL DEL PROYECTO ===
function totalCable(tree: CablingTree): number {
  const devices = tree.getDevices();
  const rawTotal = devices.reduce((sum, d) => sum + cableForDevice(d, tree), 0);
  return Math.ceil(rawTotal * 1.10); // +10% holgura, redondeo arriba
}

// === CANALIZACIÓN POR SEGMENTO ===
// Cada segmento (arista del árbol) necesita canalización UNA VEZ,
// pero el TAMAÑO del conducto depende de cuántos cables pasan por ahí
interface ConduitSegment {
  from_node_id: string;
  to_node_id: string;
  distance_meters: number;
  cables_passing_through: number;     // Determina diámetro del conducto
  conduit_type: string;               // Determinado por el tier y la ubicación
}

function conduitSegments(tree: CablingTree): ConduitSegment[] {
  const segments: ConduitSegment[] = [];

  // Para cada arista (nodo → padre):
  for (const node of tree.getAllNonRootNodes()) {
    const convergenceNode = (node.node_type === 'convergence') ? node : null;

    if (convergenceNode) {
      // Nodo de convergencia:
      // El segmento convergencia→padre lleva TODOS los cables de sus descendientes
      const descendantDevices = tree.getDescendantDevices(convergenceNode.id);

      if (convergenceNode.route_type === 'lineal') {
        // LINEAL: una sola canalización con la distancia MÁXIMA del grupo
        // (los cables se van sumando a la misma canaleta/tubo)
        const maxChildDistance = Math.max(
          ...tree.getDirectChildren(convergenceNode.id)
            .filter(c => c.node_type === 'device')
            .map(c => c.distance_to_parent)
        );
        // Segmento local (dentro del grupo lineal)
        segments.push({
          from_node_id: 'group_linear_' + convergenceNode.id,
          to_node_id: convergenceNode.id,
          distance_meters: maxChildDistance,
          cables_passing_through: tree.getDirectChildren(convergenceNode.id)
            .filter(c => c.node_type === 'device').length,
          conduit_type: 'tbd'
        });
      } else {
        // CONVERGENTE: cada cámara trae su propia canalización al punto
        for (const child of tree.getDirectChildren(convergenceNode.id)) {
          if (child.node_type === 'device') {
            segments.push({
              from_node_id: child.id,
              to_node_id: convergenceNode.id,
              distance_meters: child.distance_to_parent,
              cables_passing_through: 1,
              conduit_type: 'tbd'
            });
          }
        }
      }

      // Segmento troncal (convergencia → padre)
      if (convergenceNode.distance_to_parent > 0) {
        segments.push({
          from_node_id: convergenceNode.id,
          to_node_id: convergenceNode.parent_id!,
          distance_meters: convergenceNode.distance_to_parent,
          cables_passing_through: descendantDevices.length,
          conduit_type: 'tbd'
        });
      }
    }
    // Los nodos device no generan segmento propio si están dentro de un grupo
    // (ya manejado arriba por el convergence padre)
  }

  return segments;
}

// === DIMENSIONAMIENTO DE CONDUCTO ===
// Según cuántos cables pasen por un segmento, se elige el diámetro
function conduitDiameter(cablesCount: number, cableType: string): string {
  // Estos valores son para cable siamés estándar (~7mm diámetro)
  if (cablesCount <= 2) return '16mm';  // Tubo de 1/2"
  if (cablesCount <= 4) return '20mm';  // Tubo de 3/4"
  if (cablesCount <= 7) return '25mm';  // Tubo de 1"
  if (cablesCount <= 12) return '32mm'; // Tubo de 1 1/4"
  return '40mm';                         // Tubo de 1 1/2" (raro, muchas cámaras)
}

// === H.265 vs H.265+ — CÁLCULO DE DISCO DURO ===
// H.265+ reduce bitrate ~70% vs H.265 convencional en escenas estáticas
function hddSizeGB(
  cameras: CameraSpec[],
  recordingDays: number,
  codec: 'H.265' | 'H.265+'
): number {
  const hoursPerDay = 24;
  let totalGB = 0;

  for (const cam of cameras) {
    const bitrateKbps = codec === 'H.265+'
      ? cam.max_bitrate_kbps * 0.30   // H.265+ ≈ 30% del bitrate nominal
      : cam.max_bitrate_kbps;

    const gbPerDay = (bitrateKbps / 8) * 3600 * hoursPerDay / (1024 * 1024);
    totalGB += gbPerDay * recordingDays;
  }

  return Math.ceil(totalGB);
}
```

### 4.3 Interfaz de captura del árbol en campo

La UI debe permitir al técnico construir el árbol de forma visual e intuitiva:

1. **Inicio:** El sistema crea automáticamente el nodo ROOT (grabador) y pide ubicación
2. **Agregar punto de convergencia:** Botón "Agregar punto" → pide nombre/descripción, metros al padre, tipo de ruta (lineal/convergente)
3. **Agregar cámara a un punto:** Tap en un nodo de convergencia → "Agregar cámara" → tipo, ubicación, metros al punto, int/ext
4. **Vista de árbol:** Representación visual del árbol con metros en cada arista, colores por tipo de nodo
5. **Resumen en tiempo real:** Total de cable, total de canalización, número de cámaras — se actualiza al agregar/mover nodos
6. **Modo dictado:** Botón para activar dictado por voz que alimenta las notas crudas y luego se procesa

**Nota para Fable:** La UI de captura debe funcionar offline (Service Worker + IndexedDB local). Cuando el técnico regresa a zona con señal, se sincroniza con Supabase.

---

## 5. MÓDULO: COTIZADOR 3-TIER (★ CORE ★)

### 5.1 Flujo del cotizador

```
Visita capturada → Árbol de cableado validado → Motor de cotización
     ↓
Seleccionar productos por tier (automático desde catálogo + reglas)
     ↓
Calcular cable total + canalización + HDD + accesorios por tier
     ↓
Aplicar precios del catálogo + mano de obra + márgenes
     ↓
Generar lenguaje de venta para cada tier (Claude API)
     ↓
Vista previa de 3 columnas comparativas
     ↓
Exportar como PDF profesional o enviar por WhatsApp (link)
```

### 5.2 Estructura de la cotización visible al cliente

Cada cotización muestra 3 columnas lado a lado:

```
┌─────────────────┬──────────────────┬──────────────────┐
│   ESENCIAL      │  AVANZADA ★      │   PREMIUM        │
│                 │  (Recomendada)   │                  │
│ Vigila lo       │ Ve a color 24/7  │ Seguridad        │
│ importante      │ y escucha todo   │ inteligente      │
├─────────────────┼──────────────────┼──────────────────┤
│ ✓ 6 cámaras HD │ ✓ 6 cámaras     │ ✓ 6 cámaras 4K  │
│ ✓ Grabación     │   Full Color     │   con IA         │
│   15 días       │ ✓ Micrófono     │ ✓ Alarma si      │
│ ✓ App en su     │ ✓ Grabación     │   alguien entra  │
│   celular       │   30 días        │ ✓ Grabación      │
│                 │ ✓ App en su     │   60 días         │
│                 │   celular        │ ✓ App en su      │
│                 │                  │   celular         │
├─────────────────┼──────────────────┼──────────────────┤
│   $XX,XXX       │   $XX,XXX        │   $XX,XXX        │
│                 │                  │                  │
│ Incluye         │ Incluye          │ Incluye          │
│ instalación     │ instalación      │ instalación      │
│ + 1 año         │ + 1 año          │ + 2 años         │
│ garantía        │ garantía         │ garantía         │
└─────────────────┴──────────────────┴──────────────────┘
```

### 5.3 Reglas de lenguaje high-ticket

**Decisión firme:** El cotizador NUNCA muestra specs técnicas crudas al cliente. Todo se traduce a beneficios.

| Lo que es técnicamente | Lo que el cliente lee |
|------------------------|----------------------|
| 2MP 1080p | Imagen HD clara de día y de noche |
| 4MP | Imagen ultra-nítida — identifique rostros |
| Full Color / Starlight | Ve a todo color incluso de noche, sin infrarrojo |
| SMD Plus | Detecta personas y vehículos — menos falsas alarmas |
| Active Deterrence | Alarma automática: luz roja + sirena si alguien entra |
| H.265+ / 4TB HDD | Grabación continua por 30 días |
| PoE / NVR | Sin cables de corriente extra por cámara |
| IP67 | Resistente a lluvia, sol y polvo |
| DMSS | Véalo todo desde su celular, en cualquier lugar |

**Para Fable:** La generación del lenguaje de cada tier se hace llamando a la API de Claude (Sonnet) con un prompt que recibe el perfil del cliente, los productos seleccionados y sus features, y devuelve los highlights y la tagline de cada tier. El prompt debe incluir las reglas de lenguaje high-ticket de arriba.

### 5.4 Cálculo de precios por tier

```typescript
interface TierPricing {
  // Componentes de precio
  equipment_cost: number;         // Suma de costos de productos
  equipment_price: number;        // Suma de precios de productos (con markup)
  cable_cost: number;             // Cable total × costo por metro
  cable_price: number;
  conduit_cost: number;           // Canalización total × costo por metro (varía por tipo)
  conduit_price: number;
  accessories_cost: number;       // Conectores, bases, tornillos, etc.
  accessories_price: number;
  labor_price: number;            // Mano de obra (por punto o por proyecto)

  // Totales
  total_cost: number;             // Solo visible internamente
  total_price: number;            // Lo que ve el cliente
  margin_percent: number;         // Objetivo: 35-50% según tier y servicio
}

// Mano de obra: precio por punto instalado (configurable)
const LABOR_PER_POINT = {
  camera_basic: 450,     // Cámara fácil (baja, accesible)
  camera_complex: 750,   // Cámara difícil (alto, exterior, canalización larga)
  fence_per_meter: 85,   // Cerca eléctrica por metro lineal
  intercom_vto: 600,     // Frente de calle
  intercom_vth: 350,     // Monitor interior
  access_door: 800,      // Puerta con control de acceso
  alarm_zone: 250,       // Zona de alarma
};
```

---

## 6. MÓDULO: CUADRILLAS Y PROYECTOS

### 6.1 Funcionalidad

- **Asignación de cuadrilla a proyecto:** Desde el proyecto, seleccionar cuadrilla disponible y asignar fecha
- **Checklist de instalación:** Lista de verificación estándar por tipo de servicio (generada automáticamente desde la cotización aceptada)
- **Seguimiento GPS:** Los installers comparten ubicación cuando están en un proyecto activo (voluntario, solo durante horario laboral)
- **Fotos de avance:** Subir fotos de la instalación por etapa (preparación, canalización, montaje, cableado, configuración, entrega)
- **Reporte de cierre:** Al completar, el crew lead llena un resumen con fotos de "antes vs después", firma digital del cliente, y notas
- **Vista de mapa del admin:** El owner/manager ve en un mapa dónde están las cuadrillas activas

### 6.2 Gestión de anticipos e instalación

**Flujo de cobro (decisión firme — refleja la práctica de SEIN):**
1. Cotización aceptada → sistema genera solicitud de anticipo (50% default, configurable)
2. Anticipo confirmado → proyecto pasa a "materials_ordered"
3. Material en almacén → proyecto pasa a "scheduled"
4. Instalación completada → sistema genera solicitud de pago final
5. Pago final recibido → proyecto pasa a "completed" → se activa garantía

---

## 7. MÓDULO: MARKETING Y PROSPECCIÓN

### 7.1 Mapa interactivo de prospección

**Funcionalidad principal:**
- Mapa (Google Maps o Mapbox) que muestra negocios y residencias en el territorio
- **Colores por estado:** gris = identificado, azul = por visitar, amarillo = visitado/pendiente cotización, verde = ganado, rojo = perdido
- **Filtros:** por zona, por tipo de negocio, por vendedor asignado, por estado
- **Importación masiva:** Buscar negocios por categoría en una zona (via Google Places API) y agregarlos como prospects
- **Integración con CRM:** Tap en un pin → ver historial de interacciones, cotizaciones, notas
- **Rutas de visita:** Generar ruta optimizada para visitar X prospectos en un día

### 7.2 Integración con Higgsfield MCP (contenido visual)

**Flujo:**
1. Desde el módulo de marketing, el usuario describe qué contenido necesita ("video mostrando una instalación de cámaras", "imagen de antes/después para Instagram")
2. El sistema llama a la API de Claude para generar el prompt ideal para Higgsfield
3. Claude invoca los tools de Higgsfield (`generate_image`, `generate_video`, etc.)
4. El contenido generado se guarda en la galería del proyecto y se puede publicar directamente

**Generador de ideas de contenido:**
- El sistema mantiene un calendario de contenido con ideas basadas en:
  - Temporada (robos en Navidad → contenido de seguridad)
  - Proyectos recientes (antes/después con permiso del cliente)
  - Tendencias locales (nueva plaza comercial en la zona → "¿ya protegiste tu local?")
  - Tips educativos (cómo funciona una cámara full color, qué es una cerca eléctrica)

### 7.3 Integración con Meta Ads MCP

- Crear campañas desde el módulo de marketing usando la skill `meta-ads-higgsfield` existente
- Los leads de Meta Ads caen automáticamente al CRM como prospects
- Seguimiento de ROI por campaña (cuánto gasté → cuántos leads → cuántas ventas)

---

## 8. MÓDULO: FINANZAS Y ADMINISTRACIÓN

### 8.1 Dashboard ejecutivo

Vista de "un vistazo" con:
- **Ventas del mes** vs. mes anterior vs. meta
- **Pipeline activo** (cotizaciones pendientes × probabilidad de cierre)
- **Flujo de efectivo:** Ingresos esperados vs. gastos proyectados (próximos 30/60/90 días)
- **Proyectos activos** por estado
- **Cobranza pendiente** (facturas vencidas, seguimiento)
- **Contratos de mantenimiento** activos y por renovar

### 8.2 Rentabilidad por proyecto

Al cerrar un proyecto, el sistema calcula automáticamente:
- Costo real vs. cotizado (materiales consumidos del inventario + horas reales de trabajo)
- Margen real del proyecto
- Comparativa contra margen promedio por tipo de servicio
- Alertas si el margen cae por debajo del umbral (configurable, default 30%)

### 8.3 Cobranza automatizada

- **Recordatorios automáticos** de pago via WhatsApp (pre-aprobados por el dueño)
- **Seguimiento de créditos:** Para ventas a crédito, el sistema rastrea pagos parciales y genera recordatorios antes de la fecha de pago
- **Reporte de morosidad:** Clientes con pagos vencidos, días de atraso, monto

### 8.4 Ventas a crédito

**Decisión sugerida (Fable puede ajustar):** Integrar un módulo simple de crédito directo:
- El vendedor define: monto total, enganche, número de pagos, frecuencia
- El sistema genera la tabla de amortización
- Cada pago tiene recordatorio automático
- Si hay atraso >X días, alerta al dueño

---

## 9. MÓDULOS SUGERIDOS POR OPUS (para decisión del dueño)

Estos módulos **no están** en la solicitud original pero aportan ventaja competitiva significativa para una empresa que quiere escalar. Se presentan por prioridad recomendada.

### 9.1 Garantías y Mantenimiento como Ingreso Recurrente (PRIORIDAD ALTA)

**Por qué:** Una empresa de seguridad que solo vende e instala tiene ingresos irregulares. Los contratos de mantenimiento generan ingreso mensual predecible, mejoran la retención del cliente, y crean oportunidades de upsell ("su sistema ya tiene 3 años, le conviene actualizar a cámaras con IA").

**Implementación:** Ya incluido en el schema (tablas `warranty_contracts` y `warranty_visits`). El módulo debe:
- Generar automáticamente un contrato de garantía al cerrar cada proyecto
- Ofrecer planes de mantenimiento preventivo (visitas trimestrales/semestrales)
- Alertar cuando un contrato está por vencer (oportunidad de renovación)
- Rastrear el costo de cada visita de garantía vs. el ingreso del contrato

### 9.2 Inventario y Gestión de Proveedores (PRIORIDAD ALTA)

**Por qué:** Sin control de inventario, se compra material de más (capital muerto) o de menos (retrasos de instalación). Con tracking de costos por proveedor se negocian mejores precios.

**Implementación:** Ya incluido en el schema. Funcionalidad adicional:
- **Alerta de reorden** cuando un producto baja del mínimo configurado
- **Proyección de consumo:** Basada en pipeline activo, estimar qué material va a necesitar en las próximas 2-4 semanas
- **Comparativa de proveedores:** Historial de precios por producto por proveedor

### 9.3 Portal del Cliente (PRIORIDAD MEDIA)

**Por qué:** Reduce llamadas de soporte, profesionaliza la imagen, y permite al cliente ver el estado de su proyecto, descargar facturas, y solicitar soporte.

**Implementación:** Una vista simplificada con login de cliente que muestra:
- Estado del proyecto (con fotos de avance)
- Cotizaciones y facturas
- Acceso a garantía y solicitud de visita técnica
- Estado de pagos

### 9.4 Base de Conocimiento / Training (PRIORIDAD MEDIA)

**Por qué:** Cuando contrate más instaladores, necesita que aprendan rápido. Las transcripciones de YouTube que va a compartir son la materia prima perfecta.

**Implementación:**
- Repositorio interno de procedimientos y checklists por tipo de instalación
- Videos de referencia organizados por tema
- Evaluaciones básicas para nuevos técnicos

### 9.5 Forecasting Financiero (PRIORIDAD BAJA — fase de escalamiento)

**Por qué:** Para planear contrataciones, inversiones, y detectar estacionalidad.

**Implementación:** Dashboard con:
- Proyección de ingresos a 3/6/12 meses basada en pipeline + recurrencia
- Estacionalidad histórica (¿en qué meses se vende más?)
- Punto de equilibrio y simulación de escenarios

---

## 10. FASES DE IMPLEMENTACIÓN

### FASE 1: Fundación + Core (Semanas 1-4)

**Objetivo:** Un sistema funcional que capture visitas, genere cotizaciones 3-tier, y gestione clientes.

| Tarea | Criterio de "hecho" | Prioridad |
|-------|---------------------|-----------|
| 1.1 Setup del proyecto (Next.js + Supabase + Tailwind + shadcn/ui) | `npm run dev` funciona, Supabase conectado, auth con email/password funcionando | P0 |
| 1.2 Schema de BD: usuarios, clientes, visitas, cabling nodes | Migraciones ejecutadas en Supabase, tablas creadas | P0 |
| 1.3 PWA manifest + Service Worker básico | La app se puede "instalar" en el teléfono y abre offline (aunque sin datos) | P0 |
| 1.4 RBAC (Row Level Security) | Cada rol ve solo lo que le corresponde. Tests de que un installer no ve finanzas | P0 |
| 1.5 Módulo de catálogo: archivos JSON + loader + validador | Los archivos `catalog/*.json` se cargan, validan contra schema, y exponen al app | P0 |
| 1.6 UI de captura de visita con árbol de cableado | El técnico puede construir el árbol visualmente en su celular, agregar cámaras, puntos de convergencia, metros. Funciona offline | P0 |
| 1.7 Calculador de cableado jerárquico | Dado un árbol, calcula: cable total, canalización por segmento, HDD por codec. Tests con los ejemplos de la sección 4 | P0 |
| 1.8 Motor de cotización 3-tier | Recibe un árbol + preferencia del cliente → selecciona productos por tier → calcula precios → genera highlights con Claude API | P0 |
| 1.9 Vista de cotización comparativa (3 columnas) | El vendedor ve la cotización en pantalla con diseño profesional. Puede exportar PDF | P0 |
| 1.10 CRM básico: lista de clientes, estados, historial de interacciones | CRUD de clientes, cambio de estado, log de llamadas/WhatsApp/visitas | P1 |
| 1.11 Generación de WhatsApp de seguimiento (post-visita) | Desde la visita capturada, generar mensaje de WhatsApp listo para copiar/enviar. Sin precio | P1 |

**Entregable de Fase 1:** El dueño puede ir a un levantamiento, capturar el árbol en su celular, regresar a la oficina, y tener 3 cotizaciones profesionales listas para enviar al cliente.

### FASE 2: Operaciones + Equipo (Semanas 5-8)

| Tarea | Criterio de "hecho" | Prioridad |
|-------|---------------------|-----------|
| 2.1 Schema de BD: proyectos, tareas, cuadrillas, pagos | Migraciones ejecutadas | P0 |
| 2.2 Flujo de proyecto: cotización aceptada → proyecto → anticipo → instalación → cierre | El dueño puede llevar un proyecto de inicio a fin en el sistema | P0 |
| 2.3 Checklist de instalación auto-generado | Al crear proyecto desde cotización, se genera checklist según tipo de servicio | P1 |
| 2.4 Gestión de cuadrillas | Crear cuadrilla, asignar miembros, asignar a proyecto | P1 |
| 2.5 Registro de pagos (anticipo + final) | Registrar pagos, ver saldo pendiente por proyecto | P1 |
| 2.6 Fotos de avance y reporte de cierre | El técnico sube fotos por etapa. Al cerrar: antes/después + firma digital | P2 |

**Entregable de Fase 2:** La operación completa desde visita hasta cobro final está sistematizada.

### FASE 3: Marketing + Crecimiento (Semanas 9-12)

| Tarea | Criterio de "hecho" | Prioridad |
|-------|---------------------|-----------|
| 3.1 Mapa de prospección con Google Maps | Mapa funcional con pins por estado, filtros, tap para ver detalle | P0 |
| 3.2 Importación de prospectos desde Google Places | Buscar "farmacias en Tepic" → aparecen como prospects grises en el mapa | P1 |
| 3.3 Pipeline visual (Kanban) | Vista Kanban de prospectos: identificado → por visitar → visitado → cotizado → ganado/perdido | P1 |
| 3.4 Integración Higgsfield: generación de contenido | Desde el módulo, describir contenido → generar con Higgsfield → guardar | P2 |
| 3.5 Calendario de contenido | Sugerencias de contenido por temporada + registros completados | P2 |
| 3.6 Meta Ads: creación de campañas y seguimiento de leads | Leads de Meta caen al CRM automáticamente | P2 |

### FASE 4: Finanzas + Escala (Semanas 13-16)

| Tarea | Criterio de "hecho" | Prioridad |
|-------|---------------------|-----------|
| 4.1 Dashboard ejecutivo | Vista de un vistazo con KPIs principales | P0 |
| 4.2 Rentabilidad por proyecto | Al cerrar proyecto: margen real vs. cotizado | P1 |
| 4.3 Inventario básico | Stock actual, alerta de reorden, consumo por proyecto | P1 |
| 4.4 Cobranza automatizada | Recordatorios de pago programados (aprobados por dueño) | P1 |
| 4.5 Módulo de crédito | Tabla de amortización, seguimiento de pagos parciales | P2 |
| 4.6 Garantías y mantenimiento | Contratos activos, alertas de vencimiento, visitas preventivas | P2 |

### FASE 5: Refinamiento + Módulos avanzados (Semanas 17+)

| Tarea | Prioridad |
|-------|-----------|
| 5.1 Portal del cliente (vista simplificada) | P2 |
| 5.2 Base de conocimiento interna (training) | P2 |
| 5.3 Forecasting financiero | P3 |
| 5.4 Reportes avanzados y analytics | P3 |
| 5.5 Notificaciones push (seguimientos, pagos, garantías) | P2 |
| 5.6 Integración WhatsApp Business API (envío directo desde el sistema) | P2 |

---

## 11. GUÍA DE PRODUCTO DE CATÁLOGO — ESTRUCTURA PARA FABLE

### 11.1 Schema JSON de producto (referencia completa)

Cada producto en cualquier archivo `catalog/*.json` debe tener estos campos:

```jsonc
{
  "sku": "string — REQUERIDO — identificador único (formato: BRAND-MODEL-VARIANT)",
  "brand": "string — REQUERIDO — 'Dahua' | 'Hikvision' | 'Genérico'",
  "model": "string — REQUERIDO — modelo del fabricante",
  "short_name": "string — REQUERIDO — nombre interno corto",
  "client_name": "string — REQUERIDO — nombre que VE el cliente (funcionalidad, no spec)",
  "description_by_tier": {
    "basica": "string|null — descripción de venta para tier básica (null si no aplica)",
    "avanzada": "string|null",
    "premium": "string|null"
  },
  "type": "string — subtipo del producto (bala, domo, ptz, bullet, turret, etc.)",
  "category": "string — REQUERIDO — camera | recorder | cable | conduit | accessory | fence | intercom | access_control | alarm",

  // Specs técnicas (para cálculos internos, nunca visibles al cliente)
  "resolution_mp": "number|null — solo cámaras",
  "resolution_label": "string|null — '1080p Full HD', '4MP Super HD', '4K Ultra HD'",
  "channels": "number|null — solo grabadores",
  "hdd_slots": "number|null — solo grabadores",
  "codec": "string[] — ['H.265', 'H.265+'] — solo cámaras y grabadores",
  "max_bitrate_kbps": "number|null — para cálculo de HDD",
  "poe": "boolean|null — solo grabadores/cámaras IP",

  // Features y su traducción al cliente
  "features": "string[] — tags técnicos: ['full_color', 'smd_plus', 'active_deterrence', ...]",
  "feature_labels": "Record<string, string> — traducción de cada feature a lenguaje de cliente",

  // Clasificación
  "int_ext": "'int' | 'ext' | 'both'",
  "tier_assignment": "string[] — REQUERIDO — ['basica'] | ['avanzada'] | ['premium'] | combinaciones",

  // Precios
  "cost_mxn": "number — REQUERIDO — precio de compra",
  "price_mxn": "number — REQUERIDO — precio de venta sugerido",
  "unit": "'pza' | 'm' | 'rollo' | 'kit' | 'par'",
  "meters_per_unit": "number|null — solo cables/conduit (metros por rollo/tramo)",

  // Proveedor
  "supplier": "string — 'TVC', 'SYSCOM', 'directo', etc.",
  "supplier_sku": "string|null",

  // Compatibilidad
  "compatible_with": "string[] — tipos de equipo con los que es compatible",

  // Media
  "image_url": "string|null",
  "datasheet_url": "string|null",

  // Estado
  "is_active": "boolean — REQUERIDO — false = descontinuado, no se ofrece"
}
```

### 11.2 Cómo agregar un producto nuevo

1. Abre `catalog/[categoria].json`
2. Agrega un objeto al array `products` con todos los campos REQUERIDOS
3. Asigna `tier_assignment` según la tabla de la sección 3.2
4. Escribe `client_name` y `description_by_tier` en lenguaje de venta (ver tabla §5.3)
5. El validador de schema verifica automáticamente al guardar

---

## 12. NOTAS PARA FABLE — CRITERIO PROPIO

### 12.1 Cuándo pausar y preguntar al dueño

- Si una decisión de negocio afecta directamente al flujo de dinero (precios, descuentos, políticas de crédito)
- Si una integración externa tiene costo (API de Google Maps, WhatsApp Business API, etc.)
- Si el schema de datos requiere un cambio que rompe backwards compatibility

### 12.2 Cuándo usar criterio propio sin preguntar

- Optimizaciones de rendimiento o UX
- Elección entre bibliotecas equivalentes
- Estructura interna de componentes
- Simplificación de un flujo que el plan describe de forma más compleja de lo necesario
- Corrección de inconsistencias o vacíos en este plan (documentar el cambio)

### 12.3 Principios de diseño que aplicar siempre

1. **Mobile-first:** El técnico en campo usa el celular. Todo debe funcionar bien en pantalla chica
2. **Offline-first para captura:** Levantamiento y fotos funcionan sin internet
3. **Un tap, no tres:** Minimizar clics para las acciones más frecuentes
4. **Datos del cliente = sagrados:** Nunca perder datos por un crash o pérdida de conexión
5. **El catálogo es un ciudadano de primera clase:** Siempre aislado, siempre validado, siempre fácil de editar

### 12.4 Convenciones de código

- TypeScript estricto (`strict: true`)
- Nombres de tablas y columnas en snake_case (PostgreSQL convention)
- Nombres de componentes React en PascalCase
- Nombres de archivos en kebab-case
- Comentarios de lógica de negocio en español (el dominio es en español)
- Comentarios técnicos en inglés (para consistencia con el ecosistema)

---

## 13. VALIDACIÓN — PREGUNTAS QUE FABLE DEBE VERIFICAR ANTES DE EMPEZAR

Antes de escribir la primera línea de código, Fable debe confirmar con el dueño:

1. **¿Tiene cuenta de Supabase (free tier)?** Si no, crear una
2. **¿Tiene cuenta de Vercel?** Si no, conectar con GitHub
3. **¿Tiene API key de Google Maps Platform?** Para el mapa de prospección. Costo: ~$7 USD/1000 cargas de mapa
4. **¿Tiene API key de Claude?** Para generación de lenguaje de cotizaciones
5. **¿El catálogo de cámaras analógicas ya está listo para pegar?** Si sí, crear `catalog/cameras-analog.json` como primera acción
6. **¿Quiere WhatsApp Business API (envío directo) o copiar-pegar manual?** API tiene costo mensual; copiar-pegar es gratis
7. **¿Las transcripciones de YouTube ya están disponibles?** Si sí, procesarlas para alimentar la base de conocimiento y las reglas de venta del cotizador

---

## APÉNDICE A: Compatibilidad con skills existentes

El SaaS debe **reemplazar progresivamente** las siguientes skills de Claude, no duplicarlas:

| Skill actual | Reemplazada por módulo | Notas |
|-------------|----------------------|-------|
| `captura-visita` | Módulo de Levantamiento (§4 + §6) | La lógica de extracción de notas crudas se mantiene, pero el output va directo al árbol de cableado en la BD, no a JSON en chat |
| `sein-cgo` (ventas) | Módulo CRM + Cotizador | Los scripts de WhatsApp y la lógica de objeciones se incorporan al sistema |
| `meta-ads-higgsfield` | Módulo de Marketing (§7) | La integración con MCP se mantiene tal cual, solo se accede desde la UI del SaaS |

Las skills NO se eliminan inmediatamente — siguen funcionando en Claude como fallback hasta que el módulo correspondiente del SaaS esté operativo y validado.

---

## APÉNDICE B: Migración del árbol de cableado desde el modelo plano

El skill `captura-visita` actual usa "grupos" planos con `punto_reunion` y `m_punto_a_grabador`. La migración al modelo jerárquico es directa:

```
Modelo plano (actual):
  Grupo A → punto_reunion + [cámaras] + m_punto_a_grabador

Modelo jerárquico (nuevo):
  Root (grabador)
  └── Nodo A (convergence, distance_to_parent = m_punto_a_grabador)
      ├── Cam 1 (device, distance_to_parent = m_a_punto)
      ├── Cam 2 (device, distance_to_parent = m_a_punto)
      └── ...

  El tipo_ruta del grupo → route_type del nodo convergence
  El m_punto_a_grabador → distance_to_parent del nodo convergence
  El m_a_punto de cada cámara → distance_to_parent de cada device
```

Para árboles con sub-convergencias (nodos que alimentan a otros nodos), el modelo plano NO puede representarlos. El modelo jerárquico sí:

```
Root
└── Nodo A (distance=20)
    ├── Cam 1 (distance=15)
    └── Nodo B (distance=12)     ← Sub-convergencia: imposible en modelo plano
        ├── Cam 2 (distance=8)
        └── Cam 3 (distance=10)
```

Cable para Cam 2: 8 + 12 + 20 = 40m
Cable para Cam 3: 10 + 12 + 20 = 42m
Canalización segmento B→A: 12m (pasan 2 cables)
Canalización segmento A→Root: 20m (pasan 3 cables: Cam1 + Cam2 + Cam3)

---

*Fin del plan de ejecución. Este documento debe ser la referencia principal durante toda la construcción del SaaS. Fable: si algo en este plan no tiene sentido en el momento de implementar, documenta la desviación y el razonamiento antes de proceder.*
