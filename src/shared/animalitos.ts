export type Role =
  | 'ROLE_MASTER_ADMIN'
  | 'ROLE_SUPERBANCA_MAESTRA'
  | 'superbanca'
  | 'banca'
  | 'listero'
  | 'agencia';

export type TicketStatus = 'pendiente' | 'premiado' | 'pagado' | 'no_premiado' | 'anulado';

export interface AnimalitoEntry {
  number: string;
  name: string;
}

export interface HierarchyNode {
  id: number;
  code: string;
  name: string;
  role: Role;
  parent_id: number | null;
  parent_name?: string | null;
  username: string;
  commission_pct: number;
  max_bet_limit: number;
  active: number;
  device_id?: string | null;
  locked_at?: string | null;
  razon_social?: string | null;
  rif?: string | null;
  direccion_fiscal?: string | null;
  telefono_contacto?: string | null;
  created_at: string;
}

export type AnimalSet = 'standard_38' | 'extended_77' | 'custom' | 'triple_1000';

export interface LotteryProduct {
  id: number;
  code: string;
  name: string;
  payout_multiplier: number;
  animal_set: AnimalSet;
  animals: AnimalitoEntry[];
  draw_times: string[];
  close_minutes_before: number;
  min_bet: number;
  max_bet: number;
  currency: string;
  active: number;
  is_default: number;
  auto_premiar_api?: boolean;
  created_at: string;
}

export interface TicketItem {
  id: number;
  ticket_id: number;
  product_id: number;
  product_name: string;
  product_code: string;
  draw_date: string;
  draw_time: string;
  animal_number: string;
  animal_name: string;
  amount: number;
  payout_multiplier: number;
  potential_prize: number;
  is_winner: number;
  prize_amount: number;
  evaluated: number;
}

export interface Ticket {
  id: number;
  serial: string;
  verification_code: string;
  agency_id: number;
  agency_name: string;
  agency_code: string;
  agency_razon_social?: string | null;
  agency_rif?: string | null;
  agency_direccion_fiscal?: string | null;
  agency_telefono_contacto?: string | null;
  listero_id: number | null;
  banca_id: number | null;
  sold_by_user_id: number;
  sold_by_name: string;
  currency: string;
  total_amount: number;
  total_prize: number;
  status: TicketStatus;
  paid_at: string | null;
  paid_by_name: string | null;
  voided_at: string | null;
  void_reason: string | null;
  created_at: string;
  items: TicketItem[];
}

export interface DrawResult {
  id: number;
  product_id: number;
  product_name: string;
  product_code: string;
  draw_date: string;
  draw_time: string;
  winning_number: string;
  winning_animal: string;
  winning_tickets_count: number;
  total_payout: number;
  published_by_name: string;
  created_at: string;
}

export interface PrinterSettings {
  node_id: number;
  paper_width: '58mm' | '80mm';
  header_title: string;
  header_subtitle: string;
  footer_note: string;
  auto_print: number;
  show_qr: number;
  copies: number;
}

export interface TopeJugada {
  id: number;
  nodo_id: number | null;
  nodo_nombre: string | null;
  nodo_rol: Role | null;
  producto_id: number | null;
  producto_nombre: string | null;
  producto_codigo?: string | null;
  conjunto_animales?: AnimalSet | null;
  numero_animal: string | null;
  moneda: string;
  porcentaje: number;
  participa: number;
  limite_minimo: number;
  venta_fraccion: number;
  monto_maximo: number;
  limite_tiempo: number;
  limite_final: number;
  limite_terminal: number;
  activo: boolean;
  created_at: string;
}

export interface CorporateConfigRowPayload {
  producto_id: number;
  moneda: string;
  porcentaje: number;
  participa: number;
  limite_minimo: number;
  venta_fraccion: number;
  monto_maximo: number;
  limite_tiempo: number;
  limite_final: number;
  limite_terminal: number;
}

export interface CorporateBulkResponse {
  ok: boolean;
  target_node_id: number | null;
  updated_count: number;
  clamped_count: number;
}

export interface CupoRuleStatus {
  tope_id: number;
  nodo_id: number | null;
  nodo_nombre: string | null;
  nodo_rol: Role | null;
  producto_id: number | null;
  producto_nombre: string | null;
  producto_codigo: string | null;
  conjunto_animales: AnimalSet | null;
  numero_animal: string | null;
  monto_maximo: number;
  pico_vendido: number;
  pico_detalle: string | null;
  total_vendido_dia: number;
  porcentaje_pico: number;
}

export interface CupoHotPlay {
  producto_id: number;
  producto_nombre: string;
  producto_codigo: string;
  conjunto_animales: AnimalSet;
  hora_sorteo: string;
  numero_animal: string;
  nombre_animal: string;
  vendido_red: number;
  cupo_mi_nivel: number;
  disponible: number;
  porcentaje: number;
}

export interface CuposStatusResponse {
  date: string;
  rules: CupoRuleStatus[];
  hot_plays: CupoHotPlay[];
}

export interface HierarchyReportRow {
  node_id: number;
  code: string;
  name: string;
  role: Role;
  commission_pct: number;
  razon_social?: string | null;
  rif?: string | null;
  direccion_fiscal?: string | null;
  telefono_contacto?: string | null;
  tickets_sold: number;
  tickets_pending: number;
  tickets_won: number;
  tickets_paid: number;
  tickets_voided: number;
  gross_sales: number;
  commission_amount: number;
  prizes_generated: number;
  prizes_paid: number;
  prizes_unpaid: number;
  net_balance: number;
}

export interface ProductReportRow {
  product_id: number;
  code: string;
  name: string;
  plays_count: number;
  gross_sales: number;
  prizes_generated: number;
  net_balance: number;
}

export interface SalesReportResponse {
  from: string;
  to: string;
  summary: {
    tickets_sold: number;
    tickets_pending: number;
    tickets_won: number;
    tickets_paid: number;
    tickets_voided: number;
    gross_sales: number;
    total_commission: number;
    prizes_generated: number;
    prizes_paid: number;
    prizes_unpaid: number;
    net_profit: number;
  };
  by_node: HierarchyReportRow[];
  by_product: ProductReportRow[];
}

export type RbacManageableRole = 'superbanca' | 'banca' | 'listero';

export type RbacPermissionKey =
  | 'mod_jerarquia'
  | 'mod_premiacion'
  | 'mod_productos'
  | 'mod_reportes'
  | 'act_crear_nodos'
  | 'act_suspender_nodos'
  | 'act_liberar_estacion'
  | 'act_config_corporativa'
  | 'act_monitor_cupos'
  | 'act_publicar_resultados'
  | 'act_gestionar_productos'
  | 'act_pagar_ticket'
  | 'act_anular_ticket'
  | 'rep_exportar_csv'
  | 'rep_ver_comisiones'
  | 'rep_ver_utilidad';

export type EffectivePermissions = Record<RbacPermissionKey, boolean>;

export const DEFAULT_EFFECTIVE_PERMISSIONS: EffectivePermissions = {
  mod_jerarquia: true,
  mod_premiacion: true,
  mod_productos: true,
  mod_reportes: true,
  act_crear_nodos: true,
  act_suspender_nodos: true,
  act_liberar_estacion: true,
  act_config_corporativa: true,
  act_monitor_cupos: true,
  act_publicar_resultados: true,
  act_gestionar_productos: true,
  act_pagar_ticket: true,
  act_anular_ticket: true,
  rep_exportar_csv: true,
  rep_ver_comisiones: true,
  rep_ver_utilidad: true,
};

export interface RbacCatalogItem {
  key: RbacPermissionKey;
  category: 'Módulos' | 'Red y Hardware' | 'Operación y Cupos' | 'Reportes y Campos';
  label: string;
  description: string;
}

export const RBAC_PERMISSION_CATALOG: RbacCatalogItem[] = [
  {key: 'mod_jerarquia', category: 'Módulos', label: 'Módulo Red Jerárquica', description: 'Ver sección de estructura de red'},
  {key: 'mod_premiacion', category: 'Módulos', label: 'Módulo Premiación', description: 'Ver historial y pizarra de resultados'},
  {key: 'mod_productos', category: 'Módulos', label: 'Módulo Productos', description: 'Acceso al catálogo de loterías'},
  {key: 'mod_reportes', category: 'Módulos', label: 'Módulo Reportes', description: 'Acceso a reportes consolidados y tickets'},
  {key: 'act_crear_nodos', category: 'Red y Hardware', label: 'Crear Cuentas en Red', description: 'Botones para crear Bancas, Listeros o Agencias'},
  {key: 'act_suspender_nodos', category: 'Red y Hardware', label: 'Suspender / Reactivar', description: 'Bloquear o reactivar nodos subordinados'},
  {key: 'act_liberar_estacion', category: 'Red y Hardware', label: 'Liberar Estación (Hardware)', description: 'Desvincular equipo registrado en taquillas'},
  {key: 'act_config_corporativa', category: 'Operación y Cupos', label: 'Configuración Corporativa y Cupos', description: 'Editar porcentajes, participa y cupos por producto'},
  {key: 'act_monitor_cupos', category: 'Operación y Cupos', label: 'Monitor de Cupos en Vivo', description: 'Ver barras de consumo y jugadas calientes'},
  {key: 'act_publicar_resultados', category: 'Operación y Cupos', label: 'Publicar Resultados', description: 'Cargar ganador oficial y liquidar premios'},
  {key: 'act_gestionar_productos', category: 'Operación y Cupos', label: 'Crear / Editar Productos', description: 'Modificar multiplicadores, horarios y estado'},
  {key: 'act_pagar_ticket', category: 'Operación y Cupos', label: 'Pagar Tickets Premiados', description: 'Botón Pagar / Confirmar Pago de Premio'},
  {key: 'act_anular_ticket', category: 'Operación y Cupos', label: 'Anular Tickets', description: 'Botón Anular en tickets pendientes'},
  {key: 'rep_exportar_csv', category: 'Reportes y Campos', label: 'Exportar CSV', description: 'Botón de descarga de reporte consolidado'},
  {key: 'rep_ver_comisiones', category: 'Reportes y Campos', label: 'Ver Comisiones', description: 'Tarjeta y columna de comisiones en reportes'},
  {key: 'rep_ver_utilidad', category: 'Reportes y Campos', label: 'Ver Utilidad / Balance Neto', description: 'Tarjeta de utilidad neta y balance en tabla'},
];

export interface RbacPermissionRow {
  id: number;
  rol: RbacManageableRole;
  permiso_key: RbacPermissionKey;
  habilitado: boolean;
  orden_jerarquia: number;
  updated_at: string;
}

export interface MasterRiskMonitorRow {
  product_id: number;
  product_name: string;
  product_code: string;
  animal_set: AnimalSet;
  numero_animal: string;
  nombre_animal: string;
  plays_count: number;
  tickets_count: number;
  total_bet: number;
  potential_payout: number;
  global_limit: number | null;
  saturation_pct: number | null;
}

export interface MasterRiskMonitorResponse {
  date: string;
  total_bet_red: number;
  total_potential_payout: number;
  rows: MasterRiskMonitorRow[];
}

export interface MasterRiskLimit {
  id: number;
  producto_id: number | null;
  producto_nombre: string | null;
  producto_codigo: string | null;
  nodo_id: number | null;
  nodo_nombre: string | null;
  nodo_rol: Role | null;
  numero_animal: string;
  monto_maximo: number;
  activo: boolean;
  updated_at: string;
}

export interface MasterDrawResult extends DrawResult {
  origen: 'manual' | 'api';
  provider_id: number | null;
  provider_name: string | null;
  editado_by_name: string | null;
  editado_at: string | null;
}

export type ApiProviderType = 'tuazar' | 'loteriadehoy' | 'custom_json' | 'scraping';

export interface ApiProvider {
  id: number;
  nombre: string;
  tipo: ApiProviderType;
  endpoint_url: string;
  api_token: string;
  intervalo_minutos: number;
  mapeo_productos_json: Record<string, string>;
  activo: boolean;
  ultimo_sync_at: string | null;
  ultimo_estado: string | null;
  ultimo_detalle: string | null;
  created_at: string;
}

export interface MasterSuperbanca {
  id: number;
  usuario_id: number;
  code: string;
  name: string;
  username: string;
  credit_limit: number;
  currency: string;
  active: boolean;
  razon_social?: string | null;
  rif?: string | null;
  direccion_fiscal?: string | null;
  telefono_contacto?: string | null;
  bancas_count: number;
  listeros_count: number;
  agencias_count: number;
  created_at: string;
}

export interface MasterMaestraAccount {
  usuario_id: number;
  code: string;
  name: string;
  username: string;
  active: boolean;
  acceso_todas: boolean;
  superbancas: {id: number; code: string; name: string}[];
  created_at: string;
}

export interface MaestraSalesReportResponse {
  from: string;
  to: string;
  acceso_todas: boolean;
  assigned_superbancas: {
    id: number;
    code: string;
    name: string;
    currency: string;
    active: boolean;
  }[];
  summary: {
    tickets_sold: number;
    gross_sales: number;
    total_commission: number;
    prizes_generated: number;
    net_profit: number;
    avg_ticket: number;
  };
  by_superbanca: {
    superbanca_id: number;
    code: string;
    name: string;
    currency: string;
    razon_social?: string | null;
    rif?: string | null;
    direccion_fiscal?: string | null;
    telefono_contacto?: string | null;
    bancas_count: number;
    tickets_sold: number;
    gross_sales: number;
    commission_amount: number;
    prizes_generated: number;
    net_profit: number;
    avg_ticket: number;
  }[];
  by_banca: {
    banca_id: number;
    code: string;
    name: string;
    superbanca_id: number;
    superbanca_name: string;
    razon_social?: string | null;
    rif?: string | null;
    direccion_fiscal?: string | null;
    telefono_contacto?: string | null;
    tickets_sold: number;
    gross_sales: number;
    commission_amount: number;
    prizes_generated: number;
    net_profit: number;
    avg_ticket: number;
  }[];
  by_product: {
    product_id: number;
    code: string;
    name: string;
    plays_count: number;
    gross_sales: number;
    prizes_generated: number;
    net_profit: number;
  }[];
}

export const ROLE_LABELS: Record<Role, string> = {
  ROLE_MASTER_ADMIN: 'Máster Global',
  ROLE_SUPERBANCA_MAESTRA: 'Superbanca Maestra (Solo Ventas)',
  superbanca: 'Superbanca',
  banca: 'Banca',
  listero: 'Listero',
  agencia: 'Agencia / Taquilla',
};

export const STATUS_LABELS: Record<TicketStatus, string> = {
  pendiente: 'Pendiente',
  premiado: 'Premiado',
  pagado: 'Pagado',
  no_premiado: 'No premiado',
  anulado: 'Anulado',
};

export const STANDARD_38_ANIMALITOS: AnimalitoEntry[] = [
  {number: '0', name: 'Delfín'},
  {number: '00', name: 'Ballena'},
  {number: '01', name: 'Carnero'},
  {number: '02', name: 'Toro'},
  {number: '03', name: 'Ciempiés'},
  {number: '04', name: 'Alacrán'},
  {number: '05', name: 'León'},
  {number: '06', name: 'Rana'},
  {number: '07', name: 'Perico'},
  {number: '08', name: 'Ratón'},
  {number: '09', name: 'Águila'},
  {number: '10', name: 'Tigre'},
  {number: '11', name: 'Gato'},
  {number: '12', name: 'Caballo'},
  {number: '13', name: 'Mono'},
  {number: '14', name: 'Paloma'},
  {number: '15', name: 'Zorro'},
  {number: '16', name: 'Oso'},
  {number: '17', name: 'Pavo'},
  {number: '18', name: 'Burro'},
  {number: '19', name: 'Chivo'},
  {number: '20', name: 'Cochino'},
  {number: '21', name: 'Gallo'},
  {number: '22', name: 'Camello'},
  {number: '23', name: 'Cebra'},
  {number: '24', name: 'Iguana'},
  {number: '25', name: 'Gallina'},
  {number: '26', name: 'Vaca'},
  {number: '27', name: 'Perro'},
  {number: '28', name: 'Zamuro'},
  {number: '29', name: 'Elefante'},
  {number: '30', name: 'Caimán'},
  {number: '31', name: 'Lapa'},
  {number: '32', name: 'Ardilla'},
  {number: '33', name: 'Pescado'},
  {number: '34', name: 'Venado'},
  {number: '35', name: 'Jirafa'},
  {number: '36', name: 'Culebra'},
];

export const EXTENDED_77_ANIMALITOS: AnimalitoEntry[] = [
  ...STANDARD_38_ANIMALITOS,
  {number: '37', name: 'Hormiga'},
  {number: '38', name: 'Escorpión'},
  {number: '39', name: 'Conejo'},
  {number: '40', name: 'Avispa'},
  {number: '41', name: 'Canguro'},
  {number: '42', name: 'Tucán'},
  {number: '43', name: 'Mariposa'},
  {number: '44', name: 'Chigüire'},
  {number: '45', name: 'Garza'},
  {number: '46', name: 'Puma'},
  {number: '47', name: 'Pavo Real'},
  {number: '48', name: 'Puercoespín'},
  {number: '49', name: 'Pereza'},
  {number: '50', name: 'Canario'},
  {number: '51', name: 'Pelícano'},
  {number: '52', name: 'Pulpo'},
  {number: '53', name: 'Caracol'},
  {number: '54', name: 'Grillo'},
  {number: '55', name: 'Oso Hormiguero'},
  {number: '56', name: 'Tiburón'},
  {number: '57', name: 'Pato'},
  {number: '58', name: 'Ciervo'},
  {number: '59', name: 'Pantera'},
  {number: '60', name: 'Camaleón'},
  {number: '61', name: 'Panda'},
  {number: '62', name: 'Cachicamo'},
  {number: '63', name: 'Cangrejo'},
  {number: '64', name: 'Gavilán'},
  {number: '65', name: 'Araña'},
  {number: '66', name: 'Lobo'},
  {number: '67', name: 'Avestruz'},
  {number: '68', name: 'Jaguar'},
  {number: '69', name: 'Nutria'},
  {number: '70', name: 'Bisonte'},
  {number: '71', name: 'Guacamaya'},
  {number: '72', name: 'Gorila'},
  {number: '73', name: 'Hipopótamo'},
  {number: '74', name: 'Turpial'},
  {number: '75', name: 'Guácharo'},
];

export const DEFAULT_DRAW_HOURS_ON_HOUR = [
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
];

export const DEFAULT_DRAW_HOURS_HALF_HOUR = [
  '09:30',
  '10:30',
  '11:30',
  '12:30',
  '13:30',
  '14:30',
  '15:30',
  '16:30',
  '17:30',
  '18:30',
  '19:30',
];

export interface DefaultProductSeed {
  code: string;
  name: string;
  payout_multiplier: number;
  animal_set: 'standard_38' | 'extended_77' | 'triple_1000';
  draw_times: string[];
}

export const DEFAULT_LOTTERY_PRODUCTS: DefaultProductSeed[] = [
  {
    code: 'GA',
    name: 'Guácharo Activo',
    payout_multiplier: 60,
    animal_set: 'extended_77',
    draw_times: DEFAULT_DRAW_HOURS_ON_HOUR,
  },
  {
    code: 'LA',
    name: 'Lotto Activo',
    payout_multiplier: 30,
    animal_set: 'standard_38',
    draw_times: DEFAULT_DRAW_HOURS_ON_HOUR,
  },
  {
    code: 'GR',
    name: 'La Granjita',
    payout_multiplier: 30,
    animal_set: 'standard_38',
    draw_times: DEFAULT_DRAW_HOURS_ON_HOUR,
  },
  {
    code: 'SP',
    name: 'Selva Plus',
    payout_multiplier: 30,
    animal_set: 'standard_38',
    draw_times: DEFAULT_DRAW_HOURS_ON_HOUR,
  },
  {
    code: 'LC',
    name: 'Loto Chaima',
    payout_multiplier: 30,
    animal_set: 'standard_38',
    draw_times: DEFAULT_DRAW_HOURS_ON_HOUR,
  },
  {
    code: 'GU',
    name: 'Guacharito',
    payout_multiplier: 30,
    animal_set: 'standard_38',
    draw_times: DEFAULT_DRAW_HOURS_HALF_HOUR,
  },
];

export const DEFAULT_TRIPLE_PRODUCTS: DefaultProductSeed[] = [
  {
    code: 'TA',
    name: 'Trío Activo',
    payout_multiplier: 600,
    animal_set: 'triple_1000',
    draw_times: DEFAULT_DRAW_HOURS_ON_HOUR,
  },
  {
    code: 'TF',
    name: 'Triple Fácil',
    payout_multiplier: 600,
    animal_set: 'triple_1000',
    draw_times: ['13:00', '16:00', '19:00'],
  },
  {
    code: 'TZ',
    name: 'Triple Zulia',
    payout_multiplier: 600,
    animal_set: 'triple_1000',
    draw_times: ['12:45', '16:45', '19:05'],
  },
  {
    code: 'TC',
    name: 'Triple Chance',
    payout_multiplier: 600,
    animal_set: 'triple_1000',
    draw_times: ['13:00', '16:30', '19:00'],
  },
  {
    code: 'TZM',
    name: 'Triple Zamora',
    payout_multiplier: 600,
    animal_set: 'triple_1000',
    draw_times: ['12:00', '16:00', '19:00'],
  },
];

export function isTripleProduct(product: Pick<LotteryProduct, 'animal_set'>): boolean {
  return product.animal_set === 'triple_1000';
}

export function formatDrawTime12h(time24: string): string {
  const parts = time24.split(':');
  if (parts.length !== 2) return time24;
  const h = Number(parts[0]);
  const m = parts[1];
  if (Number.isNaN(h)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${suffix}`;
}

export function normalizeAnimalNumber(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed === '0' || trimmed === '00') return trimmed;
  const parsed = Number.parseInt(trimmed, 10);
  if (Number.isNaN(parsed) || parsed < 0) return trimmed;
  if (parsed === 0) return '0';
  return parsed < 10 ? `0${parsed}` : String(parsed);
}

export function normalizeTripleNumber(raw: string): string {
  const trimmed = raw.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return trimmed;
  const parsed = Number.parseInt(trimmed, 10);
  if (Number.isNaN(parsed) || parsed < 0 || parsed > 999) return trimmed;
  return String(parsed).padStart(3, '0');
}

export function normalizePlayNumber(raw: string, animalSet?: AnimalSet): string {
  return animalSet === 'triple_1000' ? normalizeTripleNumber(raw) : normalizeAnimalNumber(raw);
}

export function getLocalTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatMoney(amount: number, currency = 'Bs.'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${safe.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const ROULETTE_RED_NUMBERS = new Set<number>([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export type RouletteColor = 'green' | 'red' | 'black';

export function getRouletteColor(animalNumber: string): RouletteColor {
  const trimmed = animalNumber.trim();
  if (trimmed === '0' || trimmed === '00') return 'green';
  const num = Number.parseInt(trimmed, 10);
  if (Number.isNaN(num) || num <= 0) return 'green';
  if (num > 36) return num % 2 === 0 ? 'black' : 'red';
  return ROULETTE_RED_NUMBERS.has(num) ? 'red' : 'black';
}

