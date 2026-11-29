export type Role = 'superbanca' | 'banca' | 'listero' | 'agencia';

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

export const ROLE_LABELS: Record<Role, string> = {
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

