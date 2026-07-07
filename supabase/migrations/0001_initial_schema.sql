-- ============================================================
-- SEIN SaaS — Migración inicial (Fase 1)
-- Fuente: SEIN-SaaS-Plan-Ejecucion.md §2 + Addendum §A10.5
-- Convención: snake_case, UUID PK, timestamps automáticos
-- ============================================================

-- ============================================================
-- USUARIOS Y ROLES
-- users.id se vincula 1:1 con auth.users(id) de Supabase Auth
-- ============================================================
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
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
  last_location JSONB,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Helper: rol del usuario autenticado (para políticas RLS)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM users WHERE id = auth.uid();
$$;

-- ============================================================
-- CLIENTES
-- ============================================================
CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  client_type TEXT CHECK (client_type IN ('residential', 'commercial', 'government', 'hoa')),
  phone TEXT,
  email TEXT,
  address TEXT,
  city TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  source TEXT,
  avatar_id TEXT,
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
  role TEXT,
  phone TEXT,
  email TEXT
);

CREATE TABLE client_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id),
  type TEXT CHECK (type IN ('call', 'whatsapp', 'visit', 'email', 'note', 'quote_sent', 'follow_up')),
  content TEXT,
  scheduled_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- VISITAS / LEVANTAMIENTOS TÉCNICOS
-- ============================================================
CREATE TABLE site_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id),
  user_id UUID REFERENCES users(id),
  visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
  raw_notes TEXT,
  structured_data JSONB,
  services TEXT[],
  urgency TEXT CHECK (urgency IN ('alta', 'media', 'baja')),
  risks JSONB,
  missing_info JSONB,
  whatsapp_message TEXT,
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
-- ÁRBOL DE CABLEADO (nodos jerárquicos) ★ CORE — Decisión D4 ★
-- root (grabador) | convergence (punto de reunión) | device (cámara/sensor)
-- ============================================================
CREATE TABLE visit_cabling_nodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID REFERENCES site_visits(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES visit_cabling_nodes(id),  -- NULL = root
  node_type TEXT NOT NULL CHECK (node_type IN ('root', 'convergence', 'device')),
  label TEXT NOT NULL,
  description TEXT,
  distance_to_parent NUMERIC(7,2) DEFAULT 0 CHECK (distance_to_parent >= 0),

  -- Solo device:
  device_type TEXT,
  device_category TEXT,
  int_ext TEXT CHECK (int_ext IN ('int', 'ext')),
  location_detail TEXT,
  height_meters NUMERIC(4,1),

  -- Solo root:
  recorder_type TEXT,
  recorder_location TEXT,
  power_nearby BOOLEAN,
  internet_available BOOLEAN,
  desired_recording_days INTEGER,
  client_preference TEXT CHECK (client_preference IN ('economica', 'premium', 'no_dicho')),

  -- Solo convergence:
  route_type TEXT CHECK (route_type IN ('lineal', 'convergente', 'confirmar')),

  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_cabling_parent ON visit_cabling_nodes(parent_id);
CREATE INDEX idx_cabling_visit ON visit_cabling_nodes(visit_id);

CREATE TABLE visit_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID REFERENCES site_visits(id) ON DELETE CASCADE,
  node_id UUID REFERENCES visit_cabling_nodes(id),
  storage_path TEXT NOT NULL,
  caption TEXT,
  taken_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- COTIZACIONES (3 tiers máximo — Decisión D2)
-- ============================================================
CREATE TABLE quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID REFERENCES site_visits(id),
  client_id UUID REFERENCES clients(id),
  user_id UUID REFERENCES users(id),
  quote_number TEXT UNIQUE,
  services TEXT[],
  total_cable_meters NUMERIC(7,2),
  total_conduit_meters NUMERIC(7,2),
  cabling_tree_snapshot JSONB,
  valid_until DATE,
  status TEXT DEFAULT 'draft' CHECK (status IN (
    'draft', 'sent', 'viewed', 'negotiating', 'accepted', 'rejected', 'expired'
  )),
  accepted_tier TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE quote_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id UUID REFERENCES quotes(id) ON DELETE CASCADE,
  tier TEXT NOT NULL CHECK (tier IN ('basica', 'avanzada', 'premium')),
  display_name TEXT NOT NULL,
  tagline TEXT,
  total_price NUMERIC(10,2),
  total_cost NUMERIC(10,2),
  margin_percent NUMERIC(5,2),
  installation_price NUMERIC(10,2),
  monthly_price NUMERIC(10,2),
  highlights TEXT[],
  sort_order INTEGER DEFAULT 0,
  is_recommended BOOLEAN DEFAULT false,
  UNIQUE (quote_id, tier)
);

CREATE TABLE quote_tier_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tier_id UUID REFERENCES quote_tiers(id) ON DELETE CASCADE,
  product_sku TEXT NOT NULL,
  product_name TEXT NOT NULL,
  category TEXT,
  quantity NUMERIC(7,2) DEFAULT 1,
  unit TEXT DEFAULT 'pza',
  unit_cost NUMERIC(10,2),
  unit_price NUMERIC(10,2),
  subtotal_price NUMERIC(10,2),
  description TEXT,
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
  advance_payment NUMERIC(10,2),
  advance_percent NUMERIC(5,2) DEFAULT 50,
  total_quoted NUMERIC(10,2),
  total_cost NUMERIC(10,2),
  actual_profit NUMERIC(10,2),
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
  category TEXT,
  is_checklist_item BOOLEAN DEFAULT false,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'done', 'blocked')),
  sort_order INTEGER DEFAULT 0,
  completed_at TIMESTAMPTZ
);

-- ============================================================
-- CUADRILLAS
-- ============================================================
CREATE TABLE crews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  lead_id UUID REFERENCES users(id),
  zone TEXT,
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

CREATE TABLE project_crew_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  crew_id UUID REFERENCES crews(id),
  assigned_date DATE,
  role TEXT
);

-- ============================================================
-- MARKETING / PROSPECCIÓN
-- ============================================================
CREATE TABLE marketing_prospects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  business_type TEXT,
  address TEXT,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  phone TEXT,
  status TEXT DEFAULT 'identified' CHECK (status IN (
    'identified', 'to_visit', 'visited', 'quoted', 'won', 'lost', 'not_interested'
  )),
  source TEXT,
  assigned_to UUID REFERENCES users(id),
  notes TEXT,
  next_action TEXT,
  next_action_date DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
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
  payment_method TEXT,
  reference TEXT,
  paid_at TIMESTAMPTZ,
  due_date DATE,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'overdue', 'cancelled')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- WHATSAPP (Addendum §A10.5) — Regla D6: NUNCA precios en mensajes
-- ============================================================
CREATE TABLE whatsapp_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id),
  from_number VARCHAR(20),
  to_number VARCHAR(20),
  message_id VARCHAR(100) UNIQUE,
  template_name VARCHAR(100),
  body TEXT,
  direction VARCHAR(10) CHECK (direction IN ('inbound', 'outbound')),
  status VARCHAR(20) DEFAULT 'sent', -- sent, delivered, read, failed
  sent_at TIMESTAMPTZ DEFAULT NOW(),
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ
);

-- ============================================================
-- TRIGGER updated_at
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['users','clients','site_visits','quotes','projects','marketing_prospects']
  LOOP
    EXECUTE format('CREATE TRIGGER trg_%s_updated BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t, t);
  END LOOP;
END $$;

-- ============================================================
-- ROW LEVEL SECURITY (RBAC — Fase 1 tarea 1.4)
-- Principio: installer NO ve finanzas ni cotizaciones de otros;
-- salesperson ve sus clientes/cotizaciones; owner/manager ven todo.
-- ============================================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE visit_cabling_nodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE visit_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_tier_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE crews ENABLE ROW LEVEL SECURITY;
ALTER TABLE crew_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_crew_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketing_prospects ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_messages ENABLE ROW LEVEL SECURITY;

-- users: cada quien ve su perfil; owner/manager ven todos
CREATE POLICY users_self ON users FOR SELECT
  USING (id = auth.uid() OR current_user_role() IN ('owner','manager'));
CREATE POLICY users_admin_write ON users FOR ALL
  USING (current_user_role() = 'owner')
  WITH CHECK (current_user_role() = 'owner');

-- clients: owner/manager todo; salesperson/crew_lead los asignados o creados por ellos
CREATE POLICY clients_read ON clients FOR SELECT USING (
  current_user_role() IN ('owner','manager')
  OR assigned_to = auth.uid()
);
CREATE POLICY clients_write ON clients FOR ALL USING (
  current_user_role() IN ('owner','manager','salesperson')
) WITH CHECK (
  current_user_role() IN ('owner','manager','salesperson')
);

-- site_visits: quien la capturó, o admin
CREATE POLICY visits_read ON site_visits FOR SELECT USING (
  current_user_role() IN ('owner','manager') OR user_id = auth.uid()
);
CREATE POLICY visits_write ON site_visits FOR ALL USING (
  current_user_role() IN ('owner','manager','salesperson','crew_lead')
) WITH CHECK (
  current_user_role() IN ('owner','manager','salesperson','crew_lead')
);

-- cabling nodes y fotos: heredan visibilidad de la visita
CREATE POLICY cabling_via_visit ON visit_cabling_nodes FOR ALL USING (
  EXISTS (SELECT 1 FROM site_visits v WHERE v.id = visit_id
          AND (current_user_role() IN ('owner','manager') OR v.user_id = auth.uid()))
);
CREATE POLICY photos_via_visit ON visit_photos FOR ALL USING (
  EXISTS (SELECT 1 FROM site_visits v WHERE v.id = visit_id
          AND (current_user_role() IN ('owner','manager') OR v.user_id = auth.uid()))
);

-- quotes: installer NUNCA ve cotizaciones (criterio de "hecho" Fase 1)
CREATE POLICY quotes_read ON quotes FOR SELECT USING (
  current_user_role() IN ('owner','manager')
  OR (current_user_role() = 'salesperson' AND user_id = auth.uid())
);
CREATE POLICY quotes_write ON quotes FOR ALL USING (
  current_user_role() IN ('owner','manager','salesperson')
) WITH CHECK (
  current_user_role() IN ('owner','manager','salesperson')
);
CREATE POLICY quote_tiers_via_quote ON quote_tiers FOR ALL USING (
  EXISTS (SELECT 1 FROM quotes q WHERE q.id = quote_id
          AND (current_user_role() IN ('owner','manager')
               OR (current_user_role() = 'salesperson' AND q.user_id = auth.uid())))
);
CREATE POLICY quote_items_via_tier ON quote_tier_items FOR ALL USING (
  EXISTS (SELECT 1 FROM quote_tiers t JOIN quotes q ON q.id = t.quote_id
          WHERE t.id = tier_id
          AND (current_user_role() IN ('owner','manager')
               OR (current_user_role() = 'salesperson' AND q.user_id = auth.uid())))
);

-- projects: admin todo; crew_lead/installer solo los asignados a su cuadrilla
CREATE POLICY projects_read ON projects FOR SELECT USING (
  current_user_role() IN ('owner','manager','salesperson')
  OR EXISTS (
    SELECT 1 FROM project_crew_assignments pca
    JOIN crew_members cm ON cm.crew_id = pca.crew_id
    WHERE pca.project_id = projects.id AND cm.user_id = auth.uid()
  )
);
CREATE POLICY projects_write ON projects FOR ALL USING (
  current_user_role() IN ('owner','manager')
) WITH CHECK (current_user_role() IN ('owner','manager'));

CREATE POLICY tasks_read ON project_tasks FOR SELECT USING (
  current_user_role() IN ('owner','manager')
  OR assigned_to = auth.uid()
  OR EXISTS (
    SELECT 1 FROM project_crew_assignments pca
    JOIN crew_members cm ON cm.crew_id = pca.crew_id
    WHERE pca.project_id = project_tasks.project_id AND cm.user_id = auth.uid()
  )
);
CREATE POLICY tasks_update_own ON project_tasks FOR UPDATE USING (
  current_user_role() IN ('owner','manager') OR assigned_to = auth.uid()
);
CREATE POLICY tasks_admin_write ON project_tasks FOR INSERT WITH CHECK (
  current_user_role() IN ('owner','manager','crew_lead')
);

-- crews / marketing / finanzas: solo admin (installer no ve finanzas — criterio 1.4)
CREATE POLICY crews_admin ON crews FOR ALL USING (current_user_role() IN ('owner','manager'));
CREATE POLICY crews_read_members ON crews FOR SELECT USING (
  current_user_role() IN ('owner','manager')
  OR EXISTS (SELECT 1 FROM crew_members cm WHERE cm.crew_id = crews.id AND cm.user_id = auth.uid())
);
CREATE POLICY crew_members_read ON crew_members FOR SELECT USING (
  current_user_role() IN ('owner','manager') OR user_id = auth.uid()
);
CREATE POLICY crew_members_admin ON crew_members FOR ALL USING (current_user_role() IN ('owner','manager'));
CREATE POLICY pca_read ON project_crew_assignments FOR SELECT USING (
  current_user_role() IN ('owner','manager')
  OR EXISTS (SELECT 1 FROM crew_members cm WHERE cm.crew_id = project_crew_assignments.crew_id AND cm.user_id = auth.uid())
);
CREATE POLICY pca_admin ON project_crew_assignments FOR ALL USING (current_user_role() IN ('owner','manager'));
CREATE POLICY prospects_sales ON marketing_prospects FOR ALL USING (
  current_user_role() IN ('owner','manager','salesperson')
);
CREATE POLICY payments_admin ON payments FOR ALL USING (
  current_user_role() IN ('owner','manager')
);
CREATE POLICY client_contacts_via_client ON client_contacts FOR ALL USING (
  EXISTS (SELECT 1 FROM clients c WHERE c.id = client_id
          AND (current_user_role() IN ('owner','manager') OR c.assigned_to = auth.uid()))
);
CREATE POLICY interactions_via_client ON client_interactions FOR ALL USING (
  EXISTS (SELECT 1 FROM clients c WHERE c.id = client_id
          AND (current_user_role() IN ('owner','manager') OR c.assigned_to = auth.uid()))
);

-- whatsapp: solo owner/manager (Addendum A10.5)
CREATE POLICY wa_messages_owner ON whatsapp_messages FOR ALL USING (
  current_user_role() IN ('owner','manager')
);
