import type {
  AnimalSet,
  AnimalitoEntry,
  ApiProvider,
  ApiProviderType,
  BancaProductsResponse,
  ConciliacionEstado,
  CorporateBulkResponse,
  CorporateConfigRowPayload,
  CuposStatusResponse,
  DrawResult,
  EffectivePermissions,
  ExtractedDrawItem,
  GameEvaluationMode,
  GameNumberFormat,
  GameTypeDefinition,
  HierarchyNode,
  LotteryProduct,
  MaestraSalesReportResponse,
  MasterDrawResult,
  MasterMaestraAccount,
  MasterRiskLimit,
  MasterRiskMonitorResponse,
  MasterSuperbanca,
  MasterSuperbancaProductsResponse,
  PrinterSettings,
  RbacManageableRole,
  RbacPermissionKey,
  RbacPermissionRow,
  Role,
  SalesReportResponse,
  Ticket,
  TopeJugada,
} from '../shared/animalitos';
import {getAuthToken, setAuthToken, supabase} from './supabase';

export {getAuthToken, setAuthToken};

export class SchemaNotMigratedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SchemaNotMigratedError';
  }
}

async function rpc<T>(fnName: string, params?: Record<string, unknown>): Promise<T> {
  const {data, error} = await supabase.rpc(fnName, params ?? {});
  if (error) {
    const code = (error as {code?: string}).code || '';
    const msg = error.message || 'Error al comunicarse con Supabase.';
    if (
      code === 'PGRST202' ||
      code === 'PGRST205' ||
      code === '42883' ||
      msg.includes('Could not find the function') ||
      msg.includes('Could not find the table')
    ) {
      const hint = fnName === 'mhplay_create_ticket' && msg.includes('p_currency')
        ? 'Falta ejecutar el script SQL 014_mhplay_rbac_vender_dolares.sql en el SQL Editor de tu proyecto Supabase.'
        : fnName.includes('game_type')
        ? 'Falta ejecutar el script SQL 013_mhplay_tripletas_dynamic_products.sql en el SQL Editor de tu proyecto Supabase.'
        : fnName.includes('corporate')
        ? 'Falta ejecutar el script SQL 010_mhplay_corporate_config_bulk.sql en el SQL Editor de tu proyecto Supabase.'
        : 'Falta ejecutar el script SQL 001_mhplay_schema.sql en el SQL Editor de tu proyecto Supabase.';
      throw new SchemaNotMigratedError(hint);
    }
    throw new Error(msg);
  }
  return data as T;
}

export const api = {
  getAuthStatus: () =>
    rpc<{needsSetup: boolean; hasEnvPasscode: boolean}>('mhplay_auth_status'),

  setupSuperbanca: (payload: {
    superbancaName: string;
    username: string;
    password: string;
    seedStarterNetwork: boolean;
  }) =>
    rpc<{token: string; user: HierarchyNode}>('mhplay_setup_superbanca', {
      p_superbanca_name: payload.superbancaName,
      p_username: payload.username,
      p_password: payload.password,
      p_seed_starter_network: payload.seedStarterNetwork,
    }),

  login: (username: string, password: string, portal?: 'banca' | 'taquilla', device_id?: string) =>
    rpc<{token: string; user: HierarchyNode}>('mhplay_login', {
      p_username: username,
      p_password: password,
      p_portal: portal ?? null,
      p_device_id: device_id ?? null,
    }),

  getMyPermissions: () =>
    rpc<{role: Role; permissions: EffectivePermissions}>('mhplay_get_my_permissions'),

  releaseStation: (agenciaId: number) =>
    rpc<{ok: boolean; message: string}>('mhplay_release_station', {
      p_agencia_id: agenciaId,
    }),

  logout: () => rpc<{ok: boolean}>('mhplay_logout'),

  getHierarchy: () => rpc<{nodes: HierarchyNode[]}>('mhplay_get_hierarchy'),

  createNode: (payload: {
    name: string;
    role: Role;
    parent_id: number;
    username: string;
    password: string;
    commission_pct: number;
    max_bet_limit: number;
    comision_animalitos?: number;
    cupo_animalitos?: number;
    comision_triples?: number;
    cupo_triples?: number;
    razon_social?: string | null;
    rif?: string | null;
    direccion_fiscal?: string | null;
    telefono_contacto?: string | null;
  }) =>
    rpc<{node: HierarchyNode}>('mhplay_create_node', {
      p_name: payload.name,
      p_role: payload.role,
      p_parent_id: payload.parent_id,
      p_username: payload.username,
      p_password: payload.password,
      p_commission_pct: payload.commission_pct,
      p_max_bet_limit: payload.max_bet_limit,
      p_comision_animalitos: payload.comision_animalitos ?? payload.commission_pct,
      p_cupo_animalitos: payload.cupo_animalitos ?? payload.max_bet_limit,
      p_comision_triples: payload.comision_triples ?? payload.commission_pct,
      p_cupo_triples: payload.cupo_triples ?? payload.max_bet_limit,
      p_razon_social: payload.razon_social ?? null,
      p_rif: payload.rif ?? null,
      p_direccion_fiscal: payload.direccion_fiscal ?? null,
      p_telefono_contacto: payload.telefono_contacto ?? null,
    }),

  updateNode: (
    id: number,
    payload: Partial<{
      name: string;
      commission_pct: number;
      max_bet_limit: number;
      comision_animalitos: number;
      cupo_animalitos: number;
      comision_triples: number;
      cupo_triples: number;
      active: boolean;
      password: string;
      razon_social: string | null;
      rif: string | null;
      direccion_fiscal: string | null;
      telefono_contacto: string | null;
    }>
  ) =>
    rpc<{node: HierarchyNode}>('mhplay_update_node', {
      p_id: id,
      p_name: payload.name ?? null,
      p_commission_pct: payload.commission_pct ?? null,
      p_max_bet_limit: payload.max_bet_limit ?? null,
      p_comision_animalitos: payload.comision_animalitos ?? null,
      p_cupo_animalitos: payload.cupo_animalitos ?? null,
      p_comision_triples: payload.comision_triples ?? null,
      p_cupo_triples: payload.cupo_triples ?? null,
      p_active: payload.active ?? null,
      p_password: payload.password ?? null,
      p_razon_social: payload.razon_social === undefined ? null : payload.razon_social,
      p_rif: payload.rif === undefined ? null : payload.rif,
      p_direccion_fiscal: payload.direccion_fiscal === undefined ? null : payload.direccion_fiscal,
      p_telefono_contacto: payload.telefono_contacto === undefined ? null : payload.telefono_contacto,
    }),

  getGameTypes: () => rpc<{game_types: GameTypeDefinition[]}>('mhplay_get_game_types'),

  upsertGameType: (payload: {
    id?: number | null;
    code: string;
    name: string;
    description?: string;
    selecciones_por_jugada: number;
    orden_importa: boolean;
    permite_repetidos: boolean;
    formato_numero: GameNumberFormat;
    conjunto_elementos: string;
    modo_evaluacion: GameEvaluationMode;
    multiplicador_defecto: number;
    comision_base_pct: number;
    cupo_base_max: number;
    activo?: boolean;
  }) =>
    rpc<{game_type: GameTypeDefinition}>('mhplay_upsert_game_type', {
      p_id: payload.id ?? null,
      p_code: payload.code,
      p_name: payload.name,
      p_description: payload.description ?? '',
      p_selecciones_por_jugada: payload.selecciones_por_jugada,
      p_orden_importa: payload.orden_importa,
      p_permite_repetidos: payload.permite_repetidos,
      p_formato_numero: payload.formato_numero,
      p_conjunto_elementos: payload.conjunto_elementos,
      p_modo_evaluacion: payload.modo_evaluacion,
      p_multiplicador_defecto: payload.multiplicador_defecto,
      p_comision_base_pct: payload.comision_base_pct,
      p_cupo_base_max: payload.cupo_base_max,
      p_activo: payload.activo ?? true,
    }),

  getProducts: () => rpc<{products: LotteryProduct[]}>('mhplay_get_products'),

  getProductsLite: async (): Promise<{products: LotteryProduct[]}> => {
    try {
      return await rpc<{products: LotteryProduct[]}>('mhplay_get_products_lite');
    } catch (err) {
      if (err instanceof SchemaNotMigratedError) {
        return rpc<{products: LotteryProduct[]}>('mhplay_get_products');
      }
      throw err;
    }
  },

  getProductAnimals: async (
    productId: number
  ): Promise<{product_id: number; animals: AnimalitoEntry[]} | null> => {
    try {
      return await rpc<{product_id: number; animals: AnimalitoEntry[]}>(
        'mhplay_get_product_animals',
        {p_product_id: productId}
      );
    } catch (err) {
      if (err instanceof SchemaNotMigratedError) {
        return null;
      }
      throw err;
    }
  },

  createProduct: (payload: {
    name: string;
    code: string;
    payout_multiplier: number;
    animal_set: AnimalSet;
    animals?: AnimalitoEntry[];
    draw_times: string[];
    close_minutes_before: number;
    min_bet: number;
    max_bet: number;
    currency: string;
    tipo_juego_id?: number | null;
    selecciones_por_jugada?: number | null;
    comision_base_pct?: number | null;
    cupo_base_max?: number | null;
    producto_referencia_id?: number | null;
  }) =>
    rpc<{product: LotteryProduct}>('mhplay_create_product', {
      p_name: payload.name,
      p_code: payload.code,
      p_payout_multiplier: payload.payout_multiplier,
      p_animal_set: payload.animal_set,
      p_animals: payload.animals ?? null,
      p_draw_times: payload.draw_times,
      p_close_minutes_before: payload.close_minutes_before,
      p_min_bet: payload.min_bet,
      p_max_bet: payload.max_bet,
      p_currency: payload.currency,
      p_tipo_juego_id: payload.tipo_juego_id ?? null,
      p_selecciones_por_jugada: payload.selecciones_por_jugada ?? null,
      p_comision_base_pct: payload.comision_base_pct ?? null,
      p_cupo_base_max: payload.cupo_base_max ?? null,
      p_producto_referencia_id: payload.producto_referencia_id ?? null,
    }),

  updateProduct: (
    id: number,
    payload: Partial<{
      name: string;
      payout_multiplier: number;
      active: boolean;
      min_bet: number;
      max_bet: number;
      currency: string;
      draw_times: string[];
      tipo_juego_id: number | null;
      selecciones_por_jugada: number | null;
      comision_base_pct: number | null;
      cupo_base_max: number | null;
      producto_referencia_id: number | null;
    }>
  ) =>
    rpc<{product: LotteryProduct}>('mhplay_update_product', {
      p_id: id,
      p_name: payload.name ?? null,
      p_payout_multiplier: payload.payout_multiplier ?? null,
      p_active: payload.active ?? null,
      p_min_bet: payload.min_bet ?? null,
      p_max_bet: payload.max_bet ?? null,
      p_currency: payload.currency ?? null,
      p_draw_times: payload.draw_times ?? null,
      p_tipo_juego_id: payload.tipo_juego_id ?? null,
      p_selecciones_por_jugada: payload.selecciones_por_jugada ?? null,
      p_comision_base_pct: payload.comision_base_pct ?? null,
      p_cupo_base_max: payload.cupo_base_max ?? null,
      p_producto_referencia_id:
        payload.producto_referencia_id === undefined
          ? null
          : payload.producto_referencia_id === null
          ? 0
          : payload.producto_referencia_id,
    }),

  updateProductAnimals: (
    id: number,
    payload: {
      animals: AnimalitoEntry[];
      animal_set?: AnimalSet | null;
    }
  ) =>
    rpc<{product: LotteryProduct}>('mhplay_update_product_animals', {
      p_id: id,
      p_animals: payload.animals,
      p_animal_set: payload.animal_set ?? null,
    }),

  getTopes: () => rpc<{topes: TopeJugada[]}>('mhplay_get_topes'),

  upsertTope: (payload: {
    nodo_id: number | null;
    producto_id: number | null;
    numero_animal: string | null;
    monto_maximo: number;
    activo?: boolean;
    moneda?: string;
    porcentaje?: number;
    participa?: number;
    limite_minimo?: number;
    venta_fraccion?: number;
    limite_tiempo?: number;
    limite_final?: number;
    limite_terminal?: number;
  }) =>
    rpc<{ok: boolean; id: number; clamped_count?: number}>('mhplay_upsert_tope', {
      p_nodo_id: payload.nodo_id,
      p_producto_id: payload.producto_id,
      p_numero_animal: payload.numero_animal,
      p_monto_maximo: payload.monto_maximo,
      p_activo: payload.activo ?? true,
      p_moneda: payload.moneda ?? 'BOLIVARES',
      p_porcentaje: payload.porcentaje ?? 0,
      p_participa: payload.participa ?? 0,
      p_limite_minimo: payload.limite_minimo ?? 0,
      p_venta_fraccion: payload.venta_fraccion ?? 0,
      p_limite_tiempo: payload.limite_tiempo ?? 0,
      p_limite_final: payload.limite_final ?? 0,
      p_limite_terminal: payload.limite_terminal ?? 0,
    }),

  bulkUpsertCorporateConfig: (payload: {
    banca_id?: number | null;
    listero_id?: number | null;
    agencia_id?: number | null;
    product_ids?: number[] | null;
    monedas?: string[];
    porcentaje: number;
    participa: number;
    limite_minimo: number;
    venta_fraccion: number;
    monto_maximo: number;
    limite_tiempo: number;
    limite_final: number;
    limite_terminal: number;
    cascade_children?: boolean;
  }) =>
    rpc<CorporateBulkResponse>('mhplay_bulk_upsert_corporate_config', {
      p_banca_id: payload.banca_id ?? null,
      p_listero_id: payload.listero_id ?? null,
      p_agencia_id: payload.agencia_id ?? null,
      p_product_ids: payload.product_ids && payload.product_ids.length > 0 ? payload.product_ids : null,
      p_monedas: payload.monedas && payload.monedas.length > 0 ? payload.monedas : ['BOLIVARES', 'DOLARES'],
      p_porcentaje: payload.porcentaje,
      p_participa: payload.participa,
      p_limite_minimo: payload.limite_minimo,
      p_venta_fraccion: payload.venta_fraccion,
      p_monto_maximo: payload.monto_maximo,
      p_limite_tiempo: payload.limite_tiempo,
      p_limite_final: payload.limite_final,
      p_limite_terminal: payload.limite_terminal,
      p_cascade_children: payload.cascade_children ?? false,
    }),

  batchSaveCorporateRows: (payload: {
    banca_id?: number | null;
    listero_id?: number | null;
    agencia_id?: number | null;
    rows: CorporateConfigRowPayload[];
  }) =>
    rpc<CorporateBulkResponse>('mhplay_batch_save_corporate_rows', {
      p_banca_id: payload.banca_id ?? null,
      p_listero_id: payload.listero_id ?? null,
      p_agencia_id: payload.agencia_id ?? null,
      p_rows: payload.rows,
    }),

  deleteTope: (id: number) => rpc<{ok: boolean}>('mhplay_delete_tope', {p_id: id}),

  checkTopes: (payload: {
    agency_id?: number;
    currency?: string;
    items: {
      product_id: number;
      draw_date: string;
      draw_time: string;
      animal_number: string;
      selections?: string[];
      amount: number;
    }[];
  }) =>
    rpc<{valid: boolean; errors: string[]}>('mhplay_check_topes', {
      p_agency_id: payload.agency_id ?? null,
      p_items: payload.items,
      ...(payload.currency ? {p_currency: payload.currency} : {}),
    }),

  getCuposStatus: (params?: {date?: string; product_id?: number}) =>
    rpc<CuposStatusResponse>('mhplay_get_cupos_status', {
      p_date: params?.date || '',
      p_product_id: params?.product_id || 0,
    }),

  getTickets: (params?: {status?: string; from?: string; to?: string; agency_id?: number; search?: string}) =>
    rpc<{tickets: Ticket[]}>('mhplay_get_tickets', {
      p_status: params?.status || 'all',
      p_from: params?.from || '',
      p_to: params?.to || '',
      p_agency_id: params?.agency_id || 0,
      p_search: params?.search || '',
    }),

  createTicket: (payload: {
    agency_id?: number;
    currency?: string;
    items: {
      product_id: number;
      draw_date: string;
      draw_time: string;
      animal_number: string;
      selections?: string[];
      amount: number;
    }[];
  }) =>
    rpc<{ticket: Ticket}>('mhplay_create_ticket', {
      p_agency_id: payload.agency_id ?? null,
      p_items: payload.items,
      ...(payload.currency === '$' ? {p_currency: '$'} : {}),
    }),

  verifyTicket: (q: string) =>
    rpc<{ticket: Ticket}>('mhplay_verify_ticket', {p_query: q}),

  payTicket: (id: number) =>
    rpc<{ticket: Ticket}>('mhplay_pay_ticket', {p_ticket_id: id}),

  voidTicket: (id: number, reason: string) =>
    rpc<{ticket: Ticket}>('mhplay_void_ticket', {p_ticket_id: id, p_reason: reason}),

  getDraws: (params?: {date?: string; product_id?: number; from?: string; to?: string}) =>
    rpc<{draws: DrawResult[]}>('mhplay_get_draws', {
      p_date: params?.date || '',
      p_product_id: params?.product_id || 0,
      p_from: params?.from || '',
      p_to: params?.to || '',
    }),

  publishDraw: (payload: {
    product_id: number;
    draw_date: string;
    draw_time: string;
    winning_number: string;
  }) =>
    rpc<{draw: DrawResult}>('mhplay_publish_draw', {
      p_product_id: payload.product_id,
      p_draw_date: payload.draw_date,
      p_draw_time: payload.draw_time,
      p_winning_number: payload.winning_number,
    }),

  getReports: (from: string, to: string) =>
    rpc<SalesReportResponse>('mhplay_get_reports', {p_from: from, p_to: to}),

  getPrinterSettings: () =>
    rpc<{settings: PrinterSettings}>('mhplay_get_printer_settings'),

  savePrinterSettings: (payload: Omit<PrinterSettings, 'node_id'>) =>
    rpc<{settings: PrinterSettings}>('mhplay_save_printer_settings', {
      p_paper_width: payload.paper_width,
      p_header_title: payload.header_title,
      p_header_subtitle: payload.header_subtitle,
      p_footer_note: payload.footer_note,
      p_auto_print: payload.auto_print,
      p_show_qr: payload.show_qr,
      p_copies: payload.copies,
    }),

  masterGetRiskMonitor: (params?: {date?: string; product_id?: number; draw_time?: string}) =>
    rpc<MasterRiskMonitorResponse>('mhplay_master_risk_monitor', {
      p_date: params?.date || '',
      p_product_id: params?.product_id || 0,
      p_draw_time: params?.draw_time || '',
    }),

  masterGetRiskLimits: () =>
    rpc<{limits: MasterRiskLimit[]}>('mhplay_master_get_risk_limits'),

  masterUpsertRiskLimits: (payload: {
    producto_id: number | null;
    nodo_id: number | null;
    numeros: string[];
    monto_maximo: number;
    activo?: boolean;
  }) =>
    rpc<{ok: boolean; updated_count: number}>('mhplay_master_upsert_risk_limits', {
      p_producto_id: payload.producto_id,
      p_nodo_id: payload.nodo_id,
      p_numeros: payload.numeros,
      p_monto_maximo: payload.monto_maximo,
      p_activo: payload.activo ?? true,
    }),

  masterDeleteRiskLimit: (id: number) =>
    rpc<{ok: boolean}>('mhplay_master_delete_risk_limit', {p_id: id}),

  masterGetRbac: () =>
    rpc<{permissions: RbacPermissionRow[]}>('mhplay_master_get_rbac'),

  masterSetRbac: (payload: {rol: RbacManageableRole; permiso_key: RbacPermissionKey; habilitado: boolean}) =>
    rpc<{ok: boolean}>('mhplay_master_set_rbac', {
      p_rol: payload.rol,
      p_permiso_key: payload.permiso_key,
      p_habilitado: payload.habilitado,
    }),

  // ---- Módulo Máster 1: Premiación Manual/Edición y APIs Automáticas ----
  masterGetSorteoResults: (params?: {date?: string; product_id?: number; from?: string; to?: string}) =>
    rpc<{results: MasterDrawResult[]}>('mhplay_master_get_sorteo_results', {
      p_date: params?.date || '',
      p_product_id: params?.product_id || 0,
      p_from: params?.from || '',
      p_to: params?.to || '',
    }),

  masterPublishOrEditDraw: (payload: {
    product_id: number;
    draw_date: string;
    draw_time: string;
    winning_number: string;
    origen?: 'manual' | 'api';
    provider_id?: number | null;
    raw_payload?: unknown;
    skip_if_manual?: boolean;
    conciliacion_estado?: ConciliacionEstado;
    fuente_secundaria?: string | null;
    numero_secundario?: string | null;
  }) =>
    rpc<{edited: boolean; skipped_manual?: boolean; result: MasterDrawResult}>(
      'mhplay_master_publish_or_edit_draw',
      {
        p_product_id: payload.product_id,
        p_draw_date: payload.draw_date,
        p_draw_time: payload.draw_time,
        p_winning_number: payload.winning_number,
        p_origen: payload.origen ?? 'manual',
        p_provider_id: payload.provider_id ?? null,
        p_raw_payload: payload.raw_payload ?? null,
        p_skip_if_manual: payload.skip_if_manual ?? false,
        p_conciliacion_estado: payload.conciliacion_estado ?? null,
        p_fuente_secundaria: payload.fuente_secundaria ?? null,
        p_numero_secundario: payload.numero_secundario ?? null,
      }
    ),

  masterToggleProductAutoApi: (productId: number, enabled: boolean) =>
    rpc<{ok: boolean; product_id: number; auto_premiar_api: boolean}>(
      'mhplay_master_toggle_product_auto_api',
      {
        p_product_id: productId,
        p_enabled: enabled,
      }
    ),

  masterGetApiProviders: () =>
    rpc<{providers: ApiProvider[]}>('mhplay_master_get_api_providers'),

  masterUpsertApiProvider: (payload: {
    id?: number | null;
    nombre: string;
    tipo: ApiProviderType;
    endpoint_url: string;
    api_token?: string | null;
    intervalo_minutos: number;
    mapeo_productos_json: Record<string, string>;
    activo: boolean;
  }) =>
    rpc<{provider: ApiProvider}>('mhplay_master_upsert_api_provider', {
      p_id: payload.id ?? null,
      p_nombre: payload.nombre,
      p_tipo: payload.tipo,
      p_endpoint_url: payload.endpoint_url,
      p_api_token: payload.api_token ?? null,
      p_intervalo_minutos: payload.intervalo_minutos,
      p_mapeo_productos_json: payload.mapeo_productos_json,
      p_activo: payload.activo,
    }),

  masterDeleteApiProvider: (id: number) =>
    rpc<{ok: boolean}>('mhplay_master_delete_api_provider', {p_id: id}),

  masterRecordApiSync: (payload: {provider_id: number; estado: string; detalle?: string}) =>
    rpc<{ok: boolean}>('mhplay_master_record_api_sync', {
      p_provider_id: payload.provider_id,
      p_estado: payload.estado,
      p_detalle: payload.detalle ?? null,
    }),

  masterFetchExternalResults: async (payload: {
    mode?: 'single' | 'cross_sync';
    provider_id?: number;
    tipo?: ApiProviderType;
    endpoint_url?: string;
    api_token?: string;
    mapeo_productos_json?: Record<string, string>;
    providers?: Array<{
      id?: number;
      tipo: ApiProviderType;
      endpoint_url: string;
      api_token?: string;
      mapeo_productos_json?: Record<string, string>;
    }>;
    target_date?: string;
  }): Promise<{
    ok: boolean;
    target_date?: string;
    extracted: ExtractedDrawItem[];
    stats?: {
      primary_count: number;
      secondary_count: number;
      coincided: number;
      discrepancies: number;
      single_source: number;
      source_errors: string[];
    };
    message?: string;
  }> => {
    const token = getAuthToken();
    const res = await fetch('/api/master/api-providers/fetch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? {'x-mhplay-token': token} : {}),
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Error consultando el endpoint externo.');
    }
    return data;
  },

  // ---- Módulo Máster 2: Creación y Gestión Global de Superbancas ----
  masterGetSuperbancas: () =>
    rpc<{superbancas: MasterSuperbanca[]}>('mhplay_master_get_superbancas'),

  masterCreateSuperbanca: (payload: {
    name: string;
    code: string;
    username: string;
    password: string;
    credit_limit: number;
    currency: string;
    active: boolean;
    comision_animalitos?: number;
    cupo_animalitos?: number;
    comision_triples?: number;
    cupo_triples?: number;
    razon_social?: string | null;
    rif?: string | null;
    direccion_fiscal?: string | null;
    telefono_contacto?: string | null;
  }) =>
    rpc<{superbanca: MasterSuperbanca}>('mhplay_master_create_superbanca', {
      p_name: payload.name,
      p_code: payload.code,
      p_username: payload.username,
      p_password: payload.password,
      p_credit_limit: payload.credit_limit,
      p_currency: payload.currency,
      p_active: payload.active,
      p_comision_animalitos: payload.comision_animalitos ?? 18,
      p_cupo_animalitos: payload.cupo_animalitos ?? 500000,
      p_comision_triples: payload.comision_triples ?? 18,
      p_cupo_triples: payload.cupo_triples ?? 500000,
      p_razon_social: payload.razon_social ?? null,
      p_rif: payload.rif ?? null,
      p_direccion_fiscal: payload.direccion_fiscal ?? null,
      p_telefono_contacto: payload.telefono_contacto ?? null,
    }),

  masterUpdateSuperbanca: (
    usuarioId: number,
    payload: {
      name?: string;
      credit_limit?: number;
      currency?: string;
      active?: boolean;
      password?: string;
      comision_animalitos?: number;
      cupo_animalitos?: number;
      comision_triples?: number;
      cupo_triples?: number;
      razon_social?: string | null;
      rif?: string | null;
      direccion_fiscal?: string | null;
      telefono_contacto?: string | null;
    }
  ) =>
    rpc<{superbanca: MasterSuperbanca}>('mhplay_master_update_superbanca', {
      p_usuario_id: usuarioId,
      p_name: payload.name ?? null,
      p_credit_limit: payload.credit_limit ?? null,
      p_currency: payload.currency ?? null,
      p_active: payload.active ?? null,
      p_password: payload.password ?? null,
      p_comision_animalitos: payload.comision_animalitos ?? null,
      p_cupo_animalitos: payload.cupo_animalitos ?? null,
      p_comision_triples: payload.comision_triples ?? null,
      p_cupo_triples: payload.cupo_triples ?? null,
      p_razon_social: payload.razon_social === undefined ? null : payload.razon_social,
      p_rif: payload.rif === undefined ? null : payload.rif,
      p_direccion_fiscal: payload.direccion_fiscal === undefined ? null : payload.direccion_fiscal,
      p_telefono_contacto: payload.telefono_contacto === undefined ? null : payload.telefono_contacto,
    }),

  masterGetSuperbancaProducts: (superbancaId?: number) =>
    rpc<MasterSuperbancaProductsResponse>('mhplay_master_get_superbanca_products', {
      p_superbanca_id: superbancaId ?? null,
    }),

  masterSetSuperbancaProduct: (payload: {
    superbanca_id: number;
    producto_id: number;
    habilitado: boolean;
  }) =>
    rpc<{ok: boolean; superbanca_id: number; producto_id: number; habilitado: boolean}>(
      'mhplay_master_set_superbanca_product',
      {
        p_superbanca_id: payload.superbanca_id,
        p_producto_id: payload.producto_id,
        p_habilitado: payload.habilitado,
      }
    ),

  masterSetSuperbancaProductsBulk: (payload: {
    superbanca_id: number;
    enabled_product_ids: number[];
  }) =>
    rpc<{ok: boolean; superbanca_id: number; enabled_count: number}>(
      'mhplay_master_set_superbanca_products_bulk',
      {
        p_superbanca_id: payload.superbanca_id,
        p_enabled_product_ids: payload.enabled_product_ids,
      }
    ),

  getBancaProducts: (bancaId?: number) =>
    rpc<BancaProductsResponse>('mhplay_get_banca_products', {
      p_banca_id: bancaId ?? null,
    }),

  setBancaProduct: (payload: {
    banca_id: number;
    producto_id: number;
    habilitado: boolean;
  }) =>
    rpc<{ok: boolean; banca_id: number; producto_id: number; habilitado: boolean}>(
      'mhplay_set_banca_product',
      {
        p_banca_id: payload.banca_id,
        p_producto_id: payload.producto_id,
        p_habilitado: payload.habilitado,
      }
    ),

  setBancaProductsBulk: (payload: {
    banca_id: number;
    enabled_product_ids: number[];
  }) =>
    rpc<{ok: boolean; banca_id: number; enabled_count: number}>(
      'mhplay_set_banca_products_bulk',
      {
        p_banca_id: payload.banca_id,
        p_enabled_product_ids: payload.enabled_product_ids,
      }
    ),

  // ---- Módulo Máster 3: Superbanca Maestra (Solo Ventas) ----
  masterGetMaestras: () =>
    rpc<{maestras: MasterMaestraAccount[]}>('mhplay_master_get_maestras'),

  masterCreateMaestra: (payload: {
    name: string;
    username: string;
    password: string;
    acceso_todas: boolean;
    superbanca_ids: number[];
    active: boolean;
  }) =>
    rpc<{usuario_id: number; code: string}>('mhplay_master_create_maestra', {
      p_name: payload.name,
      p_username: payload.username,
      p_password: payload.password,
      p_acceso_todas: payload.acceso_todas,
      p_superbanca_ids: payload.superbanca_ids,
      p_active: payload.active,
    }),

  masterUpdateMaestra: (
    usuarioId: number,
    payload: {
      name?: string;
      active?: boolean;
      password?: string;
      acceso_todas?: boolean;
      superbanca_ids?: number[];
    }
  ) =>
    rpc<{ok: boolean}>('mhplay_master_update_maestra', {
      p_usuario_id: usuarioId,
      p_name: payload.name ?? null,
      p_active: payload.active ?? null,
      p_password: payload.password ?? null,
      p_acceso_todas: payload.acceso_todas ?? null,
      p_superbanca_ids: payload.superbanca_ids ?? null,
    }),

  getMaestraSalesReport: (params: {from: string; to: string; superbanca_id?: number}) =>
    rpc<MaestraSalesReportResponse>('mhplay_maestra_sales_report', {
      p_from: params.from,
      p_to: params.to,
      p_superbanca_id: params.superbanca_id ?? 0,
    }),
};
