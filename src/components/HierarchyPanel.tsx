import React, {useMemo, useState} from 'react';
import {BarChart2, KeyRound, Network, Plus, Power, Users, X} from 'lucide-react';
import {api} from '../lib/api';
import {ROLE_LABELS, type HierarchyNode, type Role} from '../shared/animalitos';

interface HierarchyPanelProps {
  nodes: HierarchyNode[];
  currentUser: HierarchyNode;
  onRefresh: () => Promise<void>;
}

const NEXT_ROLES_BY_PARENT: Record<Role, Role[]> = {
  superbanca: ['banca', 'listero', 'agencia'],
  banca: ['listero', 'agencia'],
  listero: ['agencia'],
  agencia: [],
};

export const HierarchyPanel: React.FC<HierarchyPanelProps> = ({
  nodes,
  currentUser,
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

  const filteredNodes = useMemo(
    () => (roleFilter === 'all' ? nodes : nodes.filter((n) => n.role === roleFilter)),
    [nodes, roleFilter]
  );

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

        {allowedChildRoles.length > 0 && (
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

      {/* Filter segmented bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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
        <div className="text-xs text-slate-400 tabular-nums">
          Mostrando {filteredNodes.length} nodos activos/registrados
        </div>
      </div>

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
              <th className="px-4 py-3.5">Estado</th>
              <th className="px-4 py-3.5 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.08]">
            {filteredNodes.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-400">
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
