import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Activity,
  BarChart2,
  Edit3,
  KeyRound,
  Lock,
  Network,
  Plus,
  Power,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import {api} from '../lib/api';
import {
  DEFAULT_EFFECTIVE_PERMISSIONS,
  ROLE_LABELS,
  formatDrawTime12h,
  getLocalTodayISO,
  isTripleProduct,
  normalizePlayNumber,
  type CuposStatusResponse,
  type EffectivePermissions,
  type HierarchyNode,
  type LotteryProduct,
  type Role,
  type TopeJugada,
} from '../shared/animalitos';

interface HierarchyPanelProps {
  nodes: HierarchyNode[];
  products: LotteryProduct[];
  currentUser: HierarchyNode;
  permissions?: EffectivePermissions;
  onRefresh: () => Promise<void>;
}

const NEXT_ROLES_BY_PARENT: Record<Role, Role[]> = {
  ROLE_MASTER_ADMIN: ['superbanca', 'banca', 'listero', 'agencia'],
  ROLE_SUPERBANCA_MAESTRA: [],
  superbanca: ['banca', 'listero', 'agencia'],
  banca: ['listero', 'agencia'],
  listero: ['agencia'],
  agencia: [],
};

export const HierarchyPanel: React.FC<HierarchyPanelProps> = ({
  nodes,
  products,
  currentUser,
  permissions = DEFAULT_EFFECTIVE_PERMISSIONS,
  onRefresh,
}) => {
  const allowedChildRoles = NEXT_ROLES_BY_PARENT[currentUser.role];
  const [roleFilter, setRoleFilter] = useState<'all' | Role>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [role, setRole] = useState<Role>(allowedChildRoles[0] || 'agencia');
  const [parentId, setParentId] = useState<number>(currentUser.id);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [commissionPct, setCommissionPct] = useState('15');
  const [maxBetLimit, setMaxBetLimit] = useState('5000');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [resetNode, setResetNode] = useState<HierarchyNode | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');

  const [topes, setTopes] = useState<TopeJugada[]>([]);
  const [topeNodeId, setTopeNodeId] = useState<string>(
    currentUser.role === 'superbanca' ? 'global' : String(currentUser.id)
  );
  const [topeProductId, setTopeProductId] = useState<string>('all');
  const [topeAnimalNumber, setTopeAnimalNumber] = useState<string>('');
  const [topeMaxAmount, setTopeMaxAmount] = useState<string>('2500');
  const [topeSaving, setTopeSaving] = useState(false);
  const [topeError, setTopeError] = useState<string | null>(null);
  const [topeSuccess, setTopeSuccess] = useState<string | null>(null);
  const [topeRoleFilter, setTopeRoleFilter] = useState<'all' | 'global' | Role>('all');

  const [bancaFilterId, setBancaFilterId] = useState<string>('all');
  const [listeroFilterId, setListeroFilterId] = useState<string>('all');
  const [agenciaFilterId, setAgenciaFilterId] = useState<string>('all');

  const bancasOptions = useMemo(() => nodes.filter((n) => n.role === 'banca'), [nodes]);

  const listerosOptions = useMemo(() => {
    return nodes.filter((n) => {
      if (n.role !== 'listero') return false;
      if (bancaFilterId === 'all') return true;
      return n.parent_id === Number(bancaFilterId);
    });
  }, [nodes, bancaFilterId]);

  const agenciasOptions = useMemo(() => {
    return nodes.filter((n) => {
      if (n.role !== 'agencia') return false;
      if (listeroFilterId !== 'all') {
        return n.parent_id === Number(listeroFilterId);
      }
      if (bancaFilterId !== 'all') {
        const listeroIds = new Set(
          nodes.filter((x) => x.role === 'listero' && x.parent_id === Number(bancaFilterId)).map((x) => x.id)
        );
        return n.parent_id !== null && listeroIds.has(n.parent_id);
      }
      return true;
    });
  }, [nodes, bancaFilterId, listeroFilterId]);

  const corpNodeId = useMemo(() => {
    if (agenciaFilterId !== 'all') return agenciaFilterId;
    if (listeroFilterId !== 'all') return listeroFilterId;
    if (bancaFilterId !== 'all') return bancaFilterId;
    return currentUser.role === 'superbanca' ? 'global' : String(currentUser.id);
  }, [agenciaFilterId, listeroFilterId, bancaFilterId, currentUser]);
  const [corpMonedaFilter, setCorpMonedaFilter] = useState<string>('TODAS');
  const [corpTipoJuegoFilter, setCorpTipoJuegoFilter] = useState<string>('TODOS');

  const [quickPorcentaje, setQuickPorcentaje] = useState('18');
  const [quickParticipa, setQuickParticipa] = useState('35');
  const [quickMin, setQuickMin] = useState('');
  const [quickFraccion, setQuickFraccion] = useState('');
  const [quickMax, setQuickMax] = useState('500000');
  const [quickTiempo, setQuickTiempo] = useState('');
  const [quickFinal, setQuickFinal] = useState('');
  const [quickTerminal, setQuickTerminal] = useState('');
  const [quickMoneda, setQuickMoneda] = useState('BOLIVARES');

  const [rowInputs, setRowInputs] = useState<Record<string, {
    porcentaje: string;
    participa: string;
    limite_minimo: string;
    venta_fraccion: string;
    monto_maximo: string;
    limite_tiempo: string;
    limite_final: string;
    limite_terminal: string;
  }>>({});

  useEffect(() => {
    const nextInputs: Record<string, any> = {};
    for (const p of products) {
      for (const m of ['BOLIVARES', 'DOLARES']) {
        const key = `${corpNodeId}-${p.id}-${m}`;
        const match = topes.find(
          (t) =>
            (t.nodo_id === null ? 'global' : String(t.nodo_id)) === corpNodeId &&
            t.producto_id === p.id &&
            t.numero_animal === null &&
            (t.moneda || 'BOLIVARES') === m
        );
        nextInputs[key] = {
          porcentaje: match ? String(match.porcentaje ?? 18) : '18',
          participa: match ? String(match.participa ?? 35) : '35',
          limite_minimo: match ? String(match.limite_minimo ?? '') : '',
          venta_fraccion: match ? String(match.venta_fraccion ?? '') : '',
          monto_maximo: match ? String(match.monto_maximo ?? 500000) : '500000',
          limite_tiempo: match ? String(match.limite_tiempo ?? '') : '',
          limite_final: match ? String(match.limite_final ?? '') : '',
          limite_terminal: match ? String(match.limite_terminal ?? '') : '',
        };
      }
    }
    setRowInputs(nextInputs);
  }, [topes, products, corpNodeId]);

  const handleSaveProductCorp = async (prodId: number, moneda: string) => {
    const key = `${corpNodeId}-${prodId}-${moneda}`;
    const vals = rowInputs[key];
    if (!vals) return;
    setTopeError(null);
    setTopeSuccess(null);
    setTopeSaving(true);
    try {
      await api.upsertTope({
        nodo_id: corpNodeId === 'global' ? null : Number(corpNodeId),
        producto_id: prodId,
        numero_animal: null,
        moneda: moneda,
        porcentaje: Number(vals.porcentaje) || 0,
        participa: Number(vals.participa) || 0,
        limite_minimo: Number(vals.limite_minimo) || 0,
        venta_fraccion: Number(vals.venta_fraccion) || 0,
        monto_maximo: Number(vals.monto_maximo) || 1000,
        limite_tiempo: Number(vals.limite_tiempo) || 0,
        limite_final: Number(vals.limite_final) || 0,
        limite_terminal: Number(vals.limite_terminal) || 0,
      });
      setTopeSuccess('Configuración guardada correctamente.');
      await loadTopesAndStatus();
    } catch (err) {
      setTopeError(err instanceof Error ? err.message : 'Error al guardar.');
    } finally {
      setTopeSaving(false);
    }
  };

  const handleApplyQuickConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setTopeError(null);
    setTopeSuccess(null);
    setTopeSaving(true);
    try {
      for (const p of products) {
        if (corpTipoJuegoFilter === 'ANIMAL' && isTripleProduct(p)) continue;
        if (corpTipoJuegoFilter === 'TRIPLE' && !isTripleProduct(p)) continue;

        const targetMonedas = quickMoneda === 'TODAS' ? ['BOLIVARES', 'DOLARES'] : [quickMoneda];
        for (const m of targetMonedas) {
          await api.upsertTope({
            nodo_id: corpNodeId === 'global' ? null : Number(corpNodeId),
            producto_id: p.id,
            numero_animal: null,
            moneda: m,
            porcentaje: Number(quickPorcentaje) || 0,
            participa: Number(quickParticipa) || 0,
            limite_minimo: Number(quickMin) || 0,
            venta_fraccion: Number(quickFraccion) || 0,
            monto_maximo: Number(quickMax) || 500000,
            limite_tiempo: Number(quickTiempo) || 0,
            limite_final: Number(quickFinal) || 0,
            limite_terminal: Number(quickTerminal) || 0,
          });
        }
      }
      setTopeSuccess('Configuración rápida aplicada a todos los productos.');
      await loadTopesAndStatus();
    } catch (err) {
      setTopeError(err instanceof Error ? err.message : 'Error al aplicar configuración rápida.');
    } finally {
      setTopeSaving(false);
    }
  };

  const [cupoDate, setCupoDate] = useState<string>(getLocalTodayISO());
  const [cupoProductFilter, setCupoProductFilter] = useState<string>('all');
  const [cuposStatus, setCuposStatus] = useState<CuposStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  const loadTopesAndStatus = useCallback(async () => {
    try {
      const [topesRes, statusRes] = await Promise.all([
        api.getTopes(),
        api
          .getCuposStatus({
            date: cupoDate,
            product_id: cupoProductFilter === 'all' ? 0 : Number(cupoProductFilter),
          })
          .catch(() => null),
      ]);
      setTopes(topesRes.topes || []);
      if (statusRes) setCuposStatus(statusRes);
    } catch {
      // Ignored until authenticated/migrated
    }
  }, [cupoDate, cupoProductFilter]);

  useEffect(() => {
    loadTopesAndStatus();
  }, [nodes.length, loadTopesAndStatus]);

  const refreshStatusOnly = async () => {
    setLoadingStatus(true);
    try {
      const statusRes = await api.getCuposStatus({
        date: cupoDate,
        product_id: cupoProductFilter === 'all' ? 0 : Number(cupoProductFilter),
      });
      setCuposStatus(statusRes);
    } catch {
      // ignore if RPC not yet migrated
    } finally {
      setLoadingStatus(false);
    }
  };

  // Calcular techo jerárquico (Candado Jerárquico) visible en cliente para el nodo/producto/número elegido
  const ancestorCeiling = useMemo(() => {
    if (topeNodeId === 'global') return null;
    const targetId = Number(topeNodeId);
    const targetNode = nodes.find((n) => n.id === targetId);
    if (!targetNode || targetNode.role === 'superbanca') return null;

    const prodId = topeProductId === 'all' ? null : Number(topeProductId);
    const prod = prodId ? products.find((p) => p.id === prodId) : undefined;
    const rawNum = topeAnimalNumber.trim();
    const normNum = rawNum
      ? prod
        ? normalizePlayNumber(rawNum, prod.animal_set)
        : rawNum
      : null;

    // Ancestros estrictos en `nodes` + Global (null) + ancestros fuera de subtree visibles en `topes`
    const ancestorIds: (number | null)[] = [null];
    let cursorParent = targetNode.parent_id;
    const visited = new Set<number>();
    while (cursorParent && !visited.has(cursorParent)) {
      visited.add(cursorParent);
      ancestorIds.push(cursorParent);
      const pNode = nodes.find((n) => n.id === cursorParent);
      cursorParent = pNode?.parent_id ?? null;
    }
    // También incluir reglas de superiores que estén en `topes` (para banca/listero que no ven nodos arriba de ellos en `nodes`)
    const ownSubtreeIds = new Set(nodes.map((n) => n.id));
    for (const t of topes) {
      if (t.nodo_id !== null && !ownSubtreeIds.has(t.nodo_id) && !ancestorIds.includes(t.nodo_id)) {
        ancestorIds.push(t.nodo_id);
      }
    }

    let minCap: {amount: number; label: string} | null = null;
    for (const ancId of ancestorIds) {
      const candidates = topes.filter(
        (t) =>
          t.activo &&
          t.nodo_id === ancId &&
          (t.producto_id === null || (prodId !== null && t.producto_id === prodId)) &&
          (t.numero_animal === null || (normNum !== null && t.numero_animal === normNum))
      );
      if (candidates.length === 0) continue;
      candidates.sort((a, b) => {
        const pa = a.producto_id !== null ? 0 : 1;
        const pb = b.producto_id !== null ? 0 : 1;
        if (pa !== pb) return pa - pb;
        const na = a.numero_animal !== null ? 0 : 1;
        const nb = b.numero_animal !== null ? 0 : 1;
        if (na !== nb) return na - nb;
        return b.id - a.id;
      });
      const best = candidates[0];
      if (!minCap || best.monto_maximo < minCap.amount) {
        minCap = {
          amount: best.monto_maximo,
          label: best.nodo_nombre || 'Superbanca / Red Global',
        };
      }
    }
    return minCap;
  }, [topeNodeId, topeProductId, topeAnimalNumber, nodes, products, topes]);

  const handleSaveTope = async (e: React.FormEvent) => {
    e.preventDefault();
    setTopeError(null);
    setTopeSuccess(null);
    setTopeSaving(true);
    try {
      await api.upsertTope({
        nodo_id: topeNodeId === 'global' ? null : Number(topeNodeId),
        producto_id: topeProductId === 'all' ? null : Number(topeProductId),
        numero_animal: topeAnimalNumber.trim() || null,
        monto_maximo: Number(topeMaxAmount),
      });
      setTopeAnimalNumber('');
      setTopeSuccess('Cupo en cascada guardado correctamente.');
      await loadTopesAndStatus();
    } catch (err) {
      setTopeError(err instanceof Error ? err.message : 'No se pudo guardar el cupo.');
    } finally {
      setTopeSaving(false);
    }
  };

  const handleEditTope = (t: TopeJugada) => {
    setTopeNodeId(t.nodo_id === null ? 'global' : String(t.nodo_id));
    setTopeProductId(t.producto_id === null ? 'all' : String(t.producto_id));
    setTopeAnimalNumber(t.numero_animal ?? '');
    setTopeMaxAmount(String(t.monto_maximo));
    setTopeError(null);
    setTopeSuccess(null);
  };

  const handleDeleteTope = async (id: number) => {
    setTopeError(null);
    setTopeSuccess(null);
    try {
      await api.deleteTope(id);
      await loadTopesAndStatus();
    } catch (err) {
      setTopeError(err instanceof Error ? err.message : 'No se pudo eliminar el cupo.');
    }
  };

  const getStrictParentsForRole = (targetRole: Role) =>
    nodes.filter((n) => {
      if (n.active !== 1) return false;
      if (targetRole === 'banca') return n.role === 'superbanca';
      if (targetRole === 'listero') return n.role === 'banca';
      if (targetRole === 'agencia') return n.role === 'listero';
      return false;
    });

  const validParentsForRole = useMemo(() => {
    return nodes.filter((n) => {
      if (n.active !== 1) return false;
      if (role === 'banca') return n.role === 'superbanca';
      if (role === 'listero') return n.role === 'banca';
      if (role === 'agencia') return n.role === 'listero';
      return false;
    });
  }, [nodes, role]);

  const openModalWithRole = (targetRole: Role) => {
    setRole(targetRole);
    const defaultParents = getStrictParentsForRole(targetRole);
    setParentId(defaultParents[0]?.id ?? 0);
    setCommissionPct(targetRole === 'banca' ? '10' : targetRole === 'listero' ? '5' : '15');
    setMaxBetLimit(targetRole === 'banca' ? '20000' : targetRole === 'listero' ? '10000' : '5000');
    setError(null);
    setShowCreateModal(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.createNode({
        name,
        role,
        parent_id: parentId,
        username,
        password,
        commission_pct: Number(commissionPct),
        max_bet_limit: Number(maxBetLimit),
      });
      setShowCreateModal(false);
      setName('');
      setUsername('');
      setPassword('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear el nivel.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (node: HierarchyNode) => {
    await api.updateNode(node.id, {active: node.active !== 1});
    await onRefresh();
  };

  const [releasingId, setReleasingId] = useState<number | null>(null);
  const [stationMessage, setStationMessage] = useState<{type: 'ok' | 'err'; text: string} | null>(null);

  const canReleaseStation = (node: HierarchyNode): boolean => {
    if (node.role !== 'agencia') return false;
    if (currentUser.role === 'superbanca') return true;
    if (currentUser.role === 'banca') return belongsToNode(node.id, currentUser.id);
    if (currentUser.role === 'listero') return node.parent_id === currentUser.id;
    return false;
  };

  const handleReleaseStation = async (node: HierarchyNode) => {
    setStationMessage(null);
    setReleasingId(node.id);
    try {
      const res = await api.releaseStation(node.id);
      setStationMessage({
        type: 'ok',
        text: res.message || `Estación de "${node.name}" liberada. Ya puede vincularse a un nuevo equipo.`,
      });
      await onRefresh();
    } catch (err) {
      setStationMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo liberar la estación.',
      });
    } finally {
      setReleasingId(null);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetNode || resetPasswordVal.length < 6) return;
    await api.updateNode(resetNode.id, {password: resetPasswordVal});
    setResetNode(null);
    setResetPasswordVal('');
  };

  const counts = useMemo(() => {
    return {
      superbanca: nodes.filter((n) => n.role === 'superbanca').length,
      banca: nodes.filter((n) => n.role === 'banca').length,
      listero: nodes.filter((n) => n.role === 'listero').length,
      agencia: nodes.filter((n) => n.role === 'agencia').length,
    };
  }, [nodes]);

  const [tableBancaId, setTableBancaId] = useState<string>('all');
  const [tableListeroId, setTableListeroId] = useState<string>('all');

  const belongsToNode = (nodeId: number, parentRootId: number): boolean => {
    if (nodeId === parentRootId) return true;
    let curr = nodes.find((n) => n.id === nodeId)?.parent_id ?? null;
    const visited = new Set<number>();
    while (curr !== null && !visited.has(curr)) {
      if (curr === parentRootId) return true;
      visited.add(curr);
      curr = nodes.find((n) => n.id === curr)?.parent_id ?? null;
    }
    return false;
  };

  const tableBancasOptions = useMemo(() => nodes.filter((n) => n.role === 'banca'), [nodes]);

  const tableListerosOptions = useMemo(() => {
    return nodes.filter((n) => {
      if (n.role !== 'listero') return false;
      if (tableBancaId === 'all') return true;
      return belongsToNode(n.id, Number(tableBancaId));
    });
  }, [nodes, tableBancaId]);

  const filteredNodes = useMemo(() => {
    return nodes.filter((n) => {
      if (roleFilter !== 'all' && n.role !== roleFilter) return false;
      if (tableBancaId !== 'all') {
        if (!belongsToNode(n.id, Number(tableBancaId))) return false;
      }
      if (tableListeroId !== 'all') {
        if (!belongsToNode(n.id, Number(tableListeroId))) return false;
      }
      return true;
    });
  }, [nodes, roleFilter, tableBancaId, tableListeroId]);

  const summaryCards = [
    {role: 'superbanca', label: 'Superbanca', count: counts.superbanca, icon: Network, iconTone: 'text-rose-400/80'},
    {role: 'banca', label: 'Bancas', count: counts.banca, icon: Users, iconTone: 'text-slate-400'},
    {role: 'listero', label: 'Listeros', count: counts.listero, icon: BarChart2, iconTone: 'text-slate-400'},
    {role: 'agencia', label: 'Agencias / Taquillas', count: counts.agencia, icon: BarChart2, iconTone: 'text-slate-400'},
  ] as const;

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Estructura Jerárquica de Ventas
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Superbanca → Bancas → Listeros → Agencias / Taquillas. Cada nivel controla comisiones,
            topes de apuesta y acceso independiente a sus reportes.
          </p>
        </div>

        {allowedChildRoles.length > 0 && permissions.act_crear_nodos && (
          <div className="flex flex-wrap items-center gap-2.5">
            {allowedChildRoles.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => openModalWithRole(r)}
                className="btn-emerald inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 px-4 py-2 text-xs font-semibold text-white transition-all whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Nueva {r === 'listero' ? 'Cuenta Listero' : ROLE_LABELS[r].split(' ')[0]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 4-column summary strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {summaryCards.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.role}
              className="kpi-glow rounded-xl border border-white/10 p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-medium text-slate-300">{item.label}</div>
                <Icon className={`h-4 w-4 shrink-0 ${item.iconTone}`} />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                {item.count}
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter segmented bar & Cascading Table Dropdowns */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#141e28] p-1">
            {(
              [
                {id: 'all', label: 'Toda la Red'},
                {id: 'banca', label: 'Bancas'},
                {id: 'listero', label: 'Listeros'},
                {id: 'agencia', label: 'Agencias'},
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleFilter(tab.id)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  roleFilter === tab.id
                    ? 'bg-[#283645] text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={tableBancaId}
              onChange={(e) => {
                setTableBancaId(e.target.value);
                setTableListeroId('all');
              }}
              className="rounded-lg border border-white/15 bg-[#0b131b] px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
            >
              <option value="all">Todas las Bancas</option>
              {tableBancasOptions.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  Banca: {b.name} ({b.code})
                </option>
              ))}
            </select>

            <select
              value={tableListeroId}
              onChange={(e) => setTableListeroId(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#0b131b] px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
            >
              <option value="all">Todos los Listeros</option>
              {tableListerosOptions.map((l) => (
                <option key={l.id} value={String(l.id)}>
                  Listero: {l.name} ({l.code})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="text-xs text-slate-400 tabular-nums">
          Mostrando {filteredNodes.length} nodos activos/registrados
        </div>
      </div>

      {stationMessage && (
        <div
          className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
            stationMessage.type === 'ok'
              ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
              : 'border-rose-500/35 bg-rose-500/15 text-rose-200'
          }`}
        >
          {stationMessage.text}
        </div>
      )}

      {/* Table */}
      <div className="glass-surface overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/10 bg-white/[0.04] text-xs font-semibold text-slate-300">
            <tr>
              <th className="px-4 py-3.5">Código / Nombre</th>
              <th className="px-4 py-3.5">Nivel</th>
              <th className="px-4 py-3.5">Superior Directo</th>
              <th className="px-4 py-3.5">Usuario</th>
              <th className="px-4 py-3.5 text-right">Comisión</th>
              <th className="px-4 py-3.5 text-right">Tope Jugada</th>
              <th className="px-4 py-3.5">Estación / Equipo</th>
              <th className="px-4 py-3.5">Estado</th>
              <th className="px-4 py-3.5 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.08]">
            {filteredNodes.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-400">
                  <Users className="mx-auto mb-2 h-6 w-6 text-slate-500" />
                  No hay cuentas en este nivel todavía.
                </td>
              </tr>
            ) : (
              filteredNodes.map((node) => (
                <tr key={node.id} className="transition-colors hover:bg-white/[0.03]">
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-white">{node.name}</div>
                    <div className="font-mono text-xs text-slate-400">{node.code}</div>
                  </td>
                  <td className="px-4 py-3.5 text-xs font-medium text-slate-200">
                    {ROLE_LABELS[node.role]}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-300">
                    {node.parent_name || 'Raíz'}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-200">{node.username}</td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-slate-100 tabular-nums">
                    {node.commission_pct.toFixed(1)}%
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-200 tabular-nums">
                    Bs. {node.max_bet_limit.toLocaleString('es-VE')}
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    {node.role !== 'agencia' ? (
                      <span className="text-slate-500">—</span>
                    ) : node.device_id ? (
                      <div className="flex flex-col gap-0.5">
                        <span className="inline-flex w-fit items-center gap-1 rounded-md border border-amber-400/30 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                          <Lock className="h-3 w-3" />
                          Vinculada
                        </span>
                        <span className="font-mono text-[10px] text-slate-400" title={node.device_id}>
                          ID: {node.device_id.slice(0, 12)}...
                        </span>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] text-slate-400">
                        Libre
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-xs font-semibold">
                    {node.active === 1 ? (
                      <span className="inline-block rounded-md border border-emerald-400/30 bg-emerald-500/20 px-2.5 py-0.5 text-emerald-300">
                        Activo
                      </span>
                    ) : (
                      <span className="inline-block rounded-md border border-rose-400/30 bg-rose-500/15 px-2.5 py-0.5 text-rose-300">
                        Suspendido
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    {node.id !== currentUser.id && node.role !== 'superbanca' ? (
                      <div className="inline-flex items-center gap-2">
                        {permissions.act_liberar_estacion && canReleaseStation(node) && node.device_id && (
                          <button
                            type="button"
                            disabled={releasingId === node.id}
                            onClick={() => handleReleaseStation(node)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/25 disabled:opacity-50 whitespace-nowrap"
                          >
                            <Unlock className="h-3.5 w-3.5" />
                            {releasingId === node.id ? 'Liberando...' : 'Liberar Estación'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setResetNode(node);
                            setResetPasswordVal('');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.12] hover:text-white whitespace-nowrap"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Clave
                        </button>
                        {permissions.act_suspender_nodos && (
                          <button
                            type="button"
                            onClick={() => handleToggleActive(node)}
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                              node.active === 1
                                ? 'border-rose-400/35 bg-white/[0.05] text-slate-200 hover:bg-rose-500/15 hover:text-rose-200'
                                : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                            }`}
                          >
                            <Power className="h-3.5 w-3.5" />
                            {node.active === 1 ? 'Suspender' : 'Reactivar'}
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Sesión actual</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Estructura Corporativa de Productos y Cupos en Cascada */}
      {currentUser.role !== 'agencia' && (permissions.act_config_corporativa || permissions.act_monitor_cupos) && (
        <div className="glass-surface space-y-6 rounded-xl border border-white/10 p-5">
          {permissions.act_config_corporativa && (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-emerald-400" />
                <h3 className="font-display text-base font-bold text-white">
                  Configuración Corporativa y Cupos por Productos en Cascada
                </h3>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Estructura corporativa para Superbanca, Bancas, Listeros y Agencias: porcentaje de comisión/venta, participación de ganancias, límites mínimos, máximos (cupos), tiempos y terminales por producto y moneda.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                <Lock className="h-3 w-3" />
                Candado Jerárquico Activo
              </span>

              {/* Selector 1: Banca */}
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-semibold text-slate-300">Banca:</span>
                <select
                  value={bancaFilterId}
                  onChange={(e) => {
                    setBancaFilterId(e.target.value);
                    setListeroFilterId('all');
                    setAgenciaFilterId('all');
                  }}
                  className="rounded-lg border border-white/15 bg-[#0b131b] px-2.5 py-1 text-xs text-white focus:border-emerald-400 focus:outline-none"
                >
                  <option value="all">Todas (Global / Superbanca)</option>
                  {bancasOptions.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Selector 2: Listero */}
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-semibold text-slate-300">Listero:</span>
                <select
                  value={listeroFilterId}
                  onChange={(e) => {
                    setListeroFilterId(e.target.value);
                    setAgenciaFilterId('all');
                  }}
                  className="rounded-lg border border-white/15 bg-[#0b131b] px-2.5 py-1 text-xs text-white focus:border-emerald-400 focus:outline-none"
                >
                  <option value="all">Todos los Listeros</option>
                  {listerosOptions.map((l) => (
                    <option key={l.id} value={String(l.id)}>
                      {l.name} ({l.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Selector 3: Agencia */}
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-semibold text-slate-300">Agencia:</span>
                <select
                  value={agenciaFilterId}
                  onChange={(e) => setAgenciaFilterId(e.target.value)}
                  className="rounded-lg border border-white/15 bg-[#0b131b] px-2.5 py-1 text-xs text-white focus:border-emerald-400 focus:outline-none"
                >
                  <option value="all">Todas las Agencias</option>
                  {agenciasOptions.map((a) => (
                    <option key={a.id} value={String(a.id)}>
                      {a.name} ({a.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Configuración Rápida (Quick Configuration Banner) */}
          <form onSubmit={handleApplyQuickConfig} className="rounded-xl border border-white/15 bg-white/[0.03] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold text-emerald-300 uppercase tracking-wider">
                Configuración Rápida Masiva
              </span>
              <span className="text-[11px] text-slate-400">Aplica a todos los productos listados abajo</span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 lg:grid-cols-10">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Porcentaje</label>
                <input
                  type="number"
                  step="0.01"
                  value={quickPorcentaje}
                  onChange={(e) => setQuickPorcentaje(e.target.value)}
                  className="mt-1 w-full rounded border border-white/15 bg-[#0b131b] px-2 py-1 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Participa %</label>
                <input
                  type="number"
                  step="0.01"
                  value={quickParticipa}
                  onChange={(e) => setQuickParticipa(e.target.value)}
                  className="mt-1 w-full rounded border border-white/15 bg-[#0b131b] px-2 py-1 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Lím. Mínimo</label>
                <input
                  type="number"
                  step="0.01"
                  value={quickMin}
                  onChange={(e) => setQuickMin(e.target.value)}
                  placeholder="0"
                  className="mt-1 w-full rounded border border-white/15 bg-[#0b131b] px-2 py-1 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Venta Fracc.</label>
                <input
                  type="number"
                  step="0.01"
                  value={quickFraccion}
                  onChange={(e) => setQuickFraccion(e.target.value)}
                  placeholder="0"
                  className="mt-1 w-full rounded border border-white/15 bg-[#0b131b] px-2 py-1 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Límite Máximo</label>
                <input
                  type="number"
                  step="0.01"
                  value={quickMax}
                  onChange={(e) => setQuickMax(e.target.value)}
                  className="mt-1 w-full rounded border border-white/15 bg-[#0b131b] px-2 py-1 font-mono text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Lím. Tiempo</label>
                <input
                  type="number"
                  step="0.01"
                  value={quickTiempo}
                  onChange={(e) => setQuickTiempo(e.target.value)}
                  placeholder="0"
                  className="mt-1 w-full rounded border border-white/15 bg-[#0b131b] px-2 py-1 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Lím. Final</label>
                <input
                  type="number"
                  step="0.01"
                  value={quickFinal}
                  onChange={(e) => setQuickFinal(e.target.value)}
                  placeholder="0"
                  className="mt-1 w-full rounded border border-white/15 bg-[#0b131b] px-2 py-1 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Lím. Terminal</label>
                <input
                  type="number"
                  step="0.01"
                  value={quickTerminal}
                  onChange={(e) => setQuickTerminal(e.target.value)}
                  placeholder="0"
                  className="mt-1 w-full rounded border border-white/15 bg-[#0b131b] px-2 py-1 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Moneda</label>
                <select
                  value={quickMoneda}
                  onChange={(e) => setQuickMoneda(e.target.value)}
                  className="mt-1 w-full rounded border border-white/15 bg-[#0b131b] px-2 py-1 text-xs text-white"
                >
                  <option value="TODAS">TODAS</option>
                  <option value="BOLIVARES">BOLÍVARES</option>
                  <option value="DOLARES">DÓLARES</option>
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={topeSaving}
                  className="btn-emerald w-full rounded border border-emerald-400/30 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60 whitespace-nowrap"
                >
                  Aplicar
                </button>
              </div>
            </div>
          </form>

          {topeError && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
              {topeError}
            </div>
          )}
          {topeSuccess && (
            <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
              {topeSuccess}
            </div>
          )}

          {/* Filtros de la tabla */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-300">Moneda:</span>
              <select
                value={corpMonedaFilter}
                onChange={(e) => setCorpMonedaFilter(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#0b131b] px-3 py-1 text-xs text-white focus:outline-none"
              >
                <option value="TODAS">TODAS</option>
                <option value="BOLIVARES">BOLÍVARES</option>
                <option value="DOLARES">DÓLARES</option>
              </select>
              <span className="ml-3 text-xs font-semibold text-slate-300">Tipo Juego:</span>
              <select
                value={corpTipoJuegoFilter}
                onChange={(e) => setCorpTipoJuegoFilter(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#0b131b] px-3 py-1 text-xs text-white focus:outline-none"
              >
                <option value="TODOS">TODOS</option>
                <option value="ANIMAL">ANIMALITOS</option>
                <option value="TRIPLE">TRIPLES</option>
              </select>
            </div>
            <div className="text-xs text-slate-400 tabular-nums">
              Mostrando {products.length} loterías activas
            </div>
          </div>

          {/* Tabla de Productos Corporativa (Coincidente con la Referencia) */}
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-white/[0.04] text-slate-300">
                <tr>
                  <th className="px-3.5 py-3">Producto / Lotería</th>
                  <th className="px-3.5 py-3">Moneda</th>
                  <th className="px-3.5 py-3">Porcentaje</th>
                  <th className="px-3.5 py-3">Participa</th>
                  <th className="px-3.5 py-3">Límite Mínimo</th>
                  <th className="px-3.5 py-3">Venta Fracción</th>
                  <th className="px-3.5 py-3">Límite Máximo</th>
                  <th className="px-3.5 py-3">Límite Tiempo</th>
                  <th className="px-3.5 py-3">Límite Final</th>
                  <th className="px-3.5 py-3">Límite Terminal</th>
                  <th className="px-3.5 py-3 text-right">Opciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {products
                  .filter((p) => {
                    if (corpTipoJuegoFilter === 'ANIMAL' && isTripleProduct(p)) return false;
                    if (corpTipoJuegoFilter === 'TRIPLE' && !isTripleProduct(p)) return false;
                    return true;
                  })
                  .flatMap((p) => {
                    const isTriple = isTripleProduct(p);
                    const monedas = corpMonedaFilter === 'TODAS' ? ['BOLIVARES', 'DOLARES'] : [corpMonedaFilter];
                    return monedas.map((moneda) => {
                      const key = `${corpNodeId}-${p.id}-${moneda}`;
                      const vals = rowInputs[key] || {
                        porcentaje: '18',
                        participa: '35',
                        limite_minimo: '',
                        venta_fraccion: '',
                        monto_maximo: '500000',
                        limite_tiempo: '',
                        limite_final: '',
                        limite_terminal: '',
                      };

                      return (
                        <tr key={`${p.id}-${moneda}`} className="hover:bg-white/[0.02]">
                          <td className="px-3.5 py-3 font-medium text-white">
                            <div className="flex items-center gap-1.5">
                              <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${isTriple ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/15 text-emerald-300'}`}>
                                {isTriple ? 'TRIPLE' : 'ANIMAL'}
                              </span>
                              <span>{p.name}</span>
                            </div>
                            <div className="font-mono text-[11px] text-slate-400">{p.code}</div>
                          </td>
                          <td className="px-3.5 py-3 font-semibold text-slate-200">
                            {moneda === 'BOLIVARES' ? 'BOLÍVARES' : 'DÓLARES'}
                          </td>
                          <td className="px-3.5 py-3">
                            <input
                              type="number"
                              step="0.01"
                              value={vals.porcentaje}
                              onChange={(e) => setRowInputs({...rowInputs, [key]: {...vals, porcentaje: e.target.value}})}
                              className="w-20 rounded border border-white/15 bg-[#0b131b] px-2 py-1 text-xs text-white"
                            />
                          </td>
                          <td className="px-3.5 py-3">
                            <input
                              type="number"
                              step="0.01"
                              value={vals.participa}
                              onChange={(e) => setRowInputs({...rowInputs, [key]: {...vals, participa: e.target.value}})}
                              className="w-20 rounded border border-white/15 bg-[#0b131b] px-2 py-1 text-xs text-white"
                            />
                          </td>
                          <td className="px-3.5 py-3">
                            <input
                              type="number"
                              step="0.01"
                              value={vals.limite_minimo}
                              onChange={(e) => setRowInputs({...rowInputs, [key]: {...vals, limite_minimo: e.target.value}})}
                              placeholder="0"
                              className="w-24 rounded border border-white/15 bg-[#0b131b] px-2 py-1 text-xs text-white"
                            />
                          </td>
                          <td className="px-3.5 py-3">
                            <input
                              type="number"
                              step="0.01"
                              value={vals.venta_fraccion}
                              onChange={(e) => setRowInputs({...rowInputs, [key]: {...vals, venta_fraccion: e.target.value}})}
                              placeholder="0"
                              className="w-24 rounded border border-white/15 bg-[#0b131b] px-2 py-1 text-xs text-white"
                            />
                          </td>
                          <td className="px-3.5 py-3">
                            <input
                              type="number"
                              step="0.01"
                              value={vals.monto_maximo}
                              onChange={(e) => setRowInputs({...rowInputs, [key]: {...vals, monto_maximo: e.target.value}})}
                              className="w-28 rounded border border-white/15 bg-[#0b131b] px-2 py-1 font-mono text-xs text-white font-semibold"
                            />
                          </td>
                          <td className="px-3.5 py-3">
                            <input
                              type="number"
                              step="0.01"
                              value={vals.limite_tiempo}
                              onChange={(e) => setRowInputs({...rowInputs, [key]: {...vals, limite_tiempo: e.target.value}})}
                              placeholder="0"
                              className="w-24 rounded border border-white/15 bg-[#0b131b] px-2 py-1 text-xs text-white"
                            />
                          </td>
                          <td className="px-3.5 py-3">
                            <input
                              type="number"
                              step="0.01"
                              value={vals.limite_final}
                              onChange={(e) => setRowInputs({...rowInputs, [key]: {...vals, limite_final: e.target.value}})}
                              placeholder="0"
                              className="w-24 rounded border border-white/15 bg-[#0b131b] px-2 py-1 text-xs text-white"
                            />
                          </td>
                          <td className="px-3.5 py-3">
                            <input
                              type="number"
                              step="0.01"
                              value={vals.limite_terminal}
                              onChange={(e) => setRowInputs({...rowInputs, [key]: {...vals, limite_terminal: e.target.value}})}
                              placeholder="0"
                              className="w-24 rounded border border-white/15 bg-[#0b131b] px-2 py-1 text-xs text-white"
                            />
                          </td>
                          <td className="px-3.5 py-3 text-right">
                            <button
                              type="button"
                              disabled={topeSaving}
                              onClick={() => handleSaveProductCorp(p.id, moneda)}
                              className="btn-emerald inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold text-white whitespace-nowrap disabled:opacity-60"
                            >
                              Aplicar
                            </button>
                          </td>
                        </tr>
                      );
                    });
                  })}
              </tbody>
            </table>
          </div>
            </>
          )}

          {/* Monitor en vivo de números más jugados hoy en tu rama */}
          {permissions.act_monitor_cupos && (
            <div className="space-y-3 border-t border-white/10 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-sky-400" />
                <h4 className="text-sm font-bold text-white">
                  Consumo en Vivo por Número y Sorteo
                </h4>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={cupoDate}
                  onChange={(e) => setCupoDate(e.target.value)}
                  className="rounded-lg border border-white/15 bg-[#0b131b] px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                />
                <select
                  value={cupoProductFilter}
                  onChange={(e) => setCupoProductFilter(e.target.value)}
                  className="rounded-lg border border-white/15 bg-[#0b131b] px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                >
                  <option value="all">Todos los productos</option>
                  {products.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.name} ({p.code})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={refreshStatusOnly}
                  disabled={loadingStatus}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.12] disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
                  Actualizar
                </button>
              </div>
            </div>

            {!cuposStatus || cuposStatus.hot_plays.length === 0 ? (
              <div className="rounded-lg border border-white/10 bg-white/[0.02] px-4 py-5 text-center text-xs text-slate-400">
                No hay apuestas registradas en tu red para la fecha seleccionada ({cupoDate}).
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 bg-white/[0.03] text-slate-300">
                    <tr>
                      <th className="px-3.5 py-2">Producto</th>
                      <th className="px-3.5 py-2">Sorteo</th>
                      <th className="px-3.5 py-2">Jugada</th>
                      <th className="px-3.5 py-2 text-right">Vendido en Red</th>
                      <th className="px-3.5 py-2 text-right">Cupo Tu Nivel</th>
                      <th className="px-3.5 py-2 text-right">Disponible</th>
                      <th className="px-3.5 py-2">Saturación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {cuposStatus.hot_plays.map((hp) => {
                      const barCls =
                        hp.porcentaje >= 90
                          ? 'bg-rose-500'
                          : hp.porcentaje >= 65
                          ? 'bg-amber-400'
                          : 'bg-emerald-400';
                      return (
                        <tr
                          key={`${hp.producto_id}-${hp.hora_sorteo}-${hp.numero_animal}`}
                          className="hover:bg-white/[0.02]"
                        >
                          <td className="px-3.5 py-2 font-medium text-white">
                            {hp.producto_nombre}{' '}
                            <span className="font-mono text-[11px] text-slate-400">
                              ({hp.producto_codigo})
                            </span>
                          </td>
                          <td className="px-3.5 py-2 text-slate-300">
                            {formatDrawTime12h(hp.hora_sorteo)}
                          </td>
                          <td className="px-3.5 py-2 font-mono text-emerald-300">
                            #{hp.numero_animal}{' '}
                            <span className="font-sans text-slate-300">{hp.nombre_animal}</span>
                          </td>
                          <td className="px-3.5 py-2 text-right font-mono text-white tabular-nums">
                            Bs. {hp.vendido_red.toLocaleString('es-VE')}
                          </td>
                          <td className="px-3.5 py-2 text-right font-mono text-slate-300 tabular-nums">
                            Bs. {hp.cupo_mi_nivel.toLocaleString('es-VE')}
                          </td>
                          <td className="px-3.5 py-2 text-right font-mono font-semibold text-emerald-300 tabular-nums">
                            Bs. {hp.disponible.toLocaleString('es-VE')}
                          </td>
                          <td className="px-3.5 py-2 min-w-[130px]">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                                <div
                                  className={`h-full ${barCls}`}
                                  style={{width: `${Math.min(100, hp.porcentaje)}%`}}
                                />
                              </div>
                              <span className="w-10 text-right font-mono text-[11px] text-slate-300 tabular-nums">
                                {hp.porcentaje.toFixed(0)}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            </div>
          )}
        </div>
      )}

      {/* Create Node Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="glass-surface w-full max-w-lg rounded-xl border border-white/15 p-6 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-bold text-white">
                Registrar {ROLE_LABELS[role]}
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Nivel</label>
                  <select
                    value={role}
                    onChange={(e) => {
                      const nextRole = e.target.value as Role;
                      setRole(nextRole);
                      const nextParents = getStrictParentsForRole(nextRole);
                      setParentId(nextParents[0]?.id ?? 0);
                      setCommissionPct(
                        nextRole === 'banca' ? '10' : nextRole === 'listero' ? '5' : '15'
                      );
                      setMaxBetLimit(
                        nextRole === 'banca' ? '20000' : nextRole === 'listero' ? '10000' : '5000'
                      );
                      setError(null);
                    }}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
                  >
                    {allowedChildRoles.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    Depende de (
                    {role === 'banca'
                      ? 'Superbanca'
                      : role === 'listero'
                      ? 'Banca'
                      : 'Listero'}
                    )
                  </label>
                  <select
                    value={parentId}
                    disabled={validParentsForRole.length === 0}
                    onChange={(e) => setParentId(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25 disabled:bg-white/[0.04] disabled:text-slate-500"
                  >
                    {validParentsForRole.length === 0 ? (
                      <option value={0}>
                        {role === 'listero'
                          ? 'Crea primero una Banca activa'
                          : role === 'agencia'
                          ? 'Crea primero un Listero activo'
                          : 'Sin Superbanca disponible'}
                      </option>
                    ) : (
                      validParentsForRole.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.code})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  Nombre comercial / Taquilla
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Taquilla 02 - Mercado"
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    Usuario de acceso
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase())}
                    placeholder="Ej. taquilla02"
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Contraseña</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Comisión (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={100}
                    required
                    value={commissionPct}
                    onChange={(e) => setCommissionPct(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    Tope máximo por jugada
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={maxBetLimit}
                    onChange={(e) => setMaxBetLimit(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-200">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.12]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting || validParentsForRole.length === 0}
                  className="btn-emerald rounded-lg border border-emerald-400/30 px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? 'Registrando...' : 'Crear Cuenta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Password Reset Modal */}
      {resetNode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="glass-surface w-full max-w-sm rounded-xl border border-white/15 p-6 text-slate-100 shadow-2xl">
            <h3 className="font-display text-base font-bold text-white">
              Cambiar Clave · {resetNode.name}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Usuario: <span className="font-mono text-slate-200">{resetNode.username}</span>
            </p>
            <form onSubmit={handleResetPassword} className="mt-4 space-y-4">
              <input
                type="password"
                required
                minLength={6}
                value={resetPasswordVal}
                onChange={(e) => setResetPasswordVal(e.target.value)}
                placeholder="Nueva contraseña (mín. 6 caracteres)"
                className="w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetNode(null)}
                  className="rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.12]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-emerald rounded-lg border border-emerald-400/30 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  Actualizar Clave
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
