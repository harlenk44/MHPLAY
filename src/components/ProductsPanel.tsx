import React, {useMemo, useState} from 'react';
import {Download, Pencil, Plus, Power, X} from 'lucide-react';
import {api} from '../lib/api';
import {
  DEFAULT_DRAW_HOURS_ON_HOUR,
  formatDrawTime12h,
  isTripleProduct,
  type AnimalSet,
  type AnimalitoEntry,
  type LotteryProduct,
  type Role,
} from '../shared/animalitos';

interface ProductsPanelProps {
  products: LotteryProduct[];
  userRole: Role;
  canManageOverride?: boolean;
  onRefresh: () => Promise<void>;
}

type CategoryFilter = 'all' | 'animalitos' | 'triples';

const TRIPLE_HOURS_3 = '13:00, 16:00, 19:00';
const TRIPLE_HOURS_ZULIA = '12:45, 16:45, 19:05';
const HOURS_ON_THE_HOUR = DEFAULT_DRAW_HOURS_ON_HOUR.join(', ');

export const ProductsPanel: React.FC<ProductsPanelProps> = ({
  products,
  userRole,
  canManageOverride = true,
  onRefresh,
}) => {
  const canManage =
    (userRole === 'ROLE_MASTER_ADMIN' || userRole === 'superbanca' || userRole === 'banca') &&
    canManageOverride;
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [multiplier, setMultiplier] = useState('600');
  const [animalSet, setAnimalSet] = useState<AnimalSet>('triple_1000');
  const [customAnimalsText, setCustomAnimalsText] = useState(
    '0:Delfín\n00:Ballena\n01:Carnero\n02:Toro\n03:Ciempiés'
  );
  const [drawTimesText, setDrawTimesText] = useState(TRIPLE_HOURS_3);
  const [minBet, setMinBet] = useState('1');
  const [maxBet, setMaxBet] = useState('5000');
  const [currency, setCurrency] = useState('Bs.');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Edit existing product modal (payout, limits, draw times)
  const [editingProduct, setEditingProduct] = useState<LotteryProduct | null>(null);
  const [editName, setEditName] = useState('');
  const [editMult, setEditMult] = useState('');
  const [editMinBet, setEditMinBet] = useState('');
  const [editMaxBet, setEditMaxBet] = useState('');
  const [editDrawTimes, setEditDrawTimes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  const animalitosCount = useMemo(
    () => products.filter((p) => !isTripleProduct(p)).length,
    [products]
  );
  const triplesCount = useMemo(
    () => products.filter((p) => isTripleProduct(p)).length,
    [products]
  );

  const visibleProducts = useMemo(() => {
    if (categoryFilter === 'triples') return products.filter((p) => isTripleProduct(p));
    if (categoryFilter === 'animalitos') return products.filter((p) => !isTripleProduct(p));
    return products;
  }, [products, categoryFilter]);

  const openCreateModal = (presetSet: AnimalSet = 'triple_1000') => {
    setAnimalSet(presetSet);
    setName('');
    setCode('');
    setMultiplier(presetSet === 'triple_1000' ? '600' : presetSet === 'extended_77' ? '60' : '30');
    setDrawTimesText(presetSet === 'triple_1000' ? TRIPLE_HOURS_3 : HOURS_ON_THE_HOUR);
    setMinBet('1');
    setMaxBet('5000');
    setCurrency('Bs.');
    setError(null);
    setShowModal(true);
  };

  const handleSelectAnimalSet = (nextSet: AnimalSet) => {
    setAnimalSet(nextSet);
    if (nextSet === 'triple_1000') {
      setMultiplier('600');
      setDrawTimesText(TRIPLE_HOURS_3);
    } else if (nextSet === 'extended_77') {
      setMultiplier('60');
      setDrawTimesText(HOURS_ON_THE_HOUR);
    } else {
      setMultiplier('30');
      setDrawTimesText(HOURS_ON_THE_HOUR);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const drawTimes = drawTimesText
      .split(/[\s,;]+/)
      .map((t) => t.trim())
      .filter((t) => /^\d{2}:\d{2}$/.test(t));

    if (drawTimes.length === 0) {
      setError('Ingresa al menos un horario válido en formato 24h (ejemplo: 13:00, 16:00, 19:00).');
      return;
    }

    let customAnimals: AnimalitoEntry[] | undefined;
    if (animalSet === 'custom') {
      customAnimals = customAnimalsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [num, ...rest] = line.split(/[:\-|,]/);
          return {number: (num || '').trim(), name: rest.join(' ').trim()};
        })
        .filter((a) => a.number && a.name);
      if (customAnimals.length === 0) {
        setError('Agrega al menos un animalito en formato "01:Carnero" (uno por línea).');
        return;
      }
    }

    setSubmitting(true);
    try {
      await api.createProduct({
        name,
        code,
        payout_multiplier: Number(multiplier),
        animal_set: animalSet,
        animals: customAnimals,
        draw_times: drawTimes,
        close_minutes_before: 5,
        min_bet: Number(minBet),
        max_bet: Number(maxBet),
        currency,
      });
      setShowModal(false);
      setName('');
      setCode('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo agregar el producto.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (product: LotteryProduct) => {
    await api.updateProduct(product.id, {active: product.active !== 1});
    await onRefresh();
  };

  const openEditModal = (product: LotteryProduct) => {
    setEditingProduct(product);
    setEditName(product.name);
    setEditMult(String(product.payout_multiplier));
    setEditMinBet(String(product.min_bet));
    setEditMaxBet(String(product.max_bet));
    setEditDrawTimes(product.draw_times.join(', '));
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setEditError(null);

    const drawTimes = editDrawTimes
      .split(/[\s,;]+/)
      .map((t) => t.trim())
      .filter((t) => /^\d{2}:\d{2}$/.test(t));

    if (drawTimes.length === 0) {
      setEditError('Ingresa al menos un horario válido en formato 24h (ejemplo: 12:45, 16:45, 19:05).');
      return;
    }

    const multVal = Number(editMult);
    const minVal = Number(editMinBet);
    const maxVal = Number(editMaxBet);
    if (!Number.isFinite(multVal) || multVal < 1) {
      setEditError('El multiplicador debe ser mayor o igual a 1.');
      return;
    }
    if (!Number.isFinite(minVal) || minVal <= 0 || !Number.isFinite(maxVal) || maxVal < minVal) {
      setEditError('Verifica los límites mínimo y máximo de apuesta.');
      return;
    }

    setEditSaving(true);
    try {
      await api.updateProduct(editingProduct.id, {
        name: editName.trim(),
        payout_multiplier: multVal,
        min_bet: minVal,
        max_bet: maxVal,
        draw_times: drawTimes,
      });
      setEditingProduct(null);
      await onRefresh();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'No se pudieron guardar los cambios.');
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Catálogo de Animalitos y Triples
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Administra loterías de Animalitos y Triples (Trío Activo, Triple Fácil, Triple Zulia,
            Triple Chance, Triple Zamora), multiplicadores, horarios y nuevos productos en el futuro.
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openCreateModal('triple_1000')}
              className="btn-emerald inline-flex items-center gap-2 rounded-lg border border-emerald-400/30 px-4 py-2 text-xs font-semibold text-white transition-all whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Agregar Nuevo Triple / Lotería
            </button>
          </div>
        )}
      </div>

      {/* Filter tabs: Todos | Animalitos | Triples */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#141e28] p-1">
          {(
            [
              {id: 'all', label: `Todos (${products.length})`},
              {id: 'animalitos', label: `Animalitos (${animalitosCount})`},
              {id: 'triples', label: `Triples (${triplesCount})`},
            ] as {id: CategoryFilter; label: string}[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                categoryFilter === tab.id
                  ? 'bg-[#283645] text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {triplesCount === 0 && (
          <a
            href="/supabase/002_mhplay_triples.sql"
            download="002_mhplay_triples.sql"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
          >
            <Download className="h-3.5 w-3.5" />
            Descargar SQL Triples (002_mhplay_triples.sql)
          </a>
        )}
      </div>

      <div className="glass-surface overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/10 bg-white/[0.04] text-xs font-semibold text-slate-300">
            <tr>
              <th className="px-4 py-3.5">Producto</th>
              <th className="px-4 py-3.5">Modalidad</th>
              <th className="px-4 py-3.5 text-right">Premiación</th>
              <th className="px-4 py-3.5 text-right">
                Límites ({products[0]?.currency || 'Bs.'})
              </th>
              <th className="px-4 py-3.5">Sorteos</th>
              <th className="px-4 py-3.5">Estado</th>
              {canManage && <th className="px-4 py-3.5 text-right">Acciones</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.08]">
            {visibleProducts.length === 0 ? (
              <tr>
                <td colSpan={canManage ? 7 : 6} className="px-4 py-10 text-center text-xs text-slate-400">
                  {categoryFilter === 'triples'
                    ? 'Aún no hay Triples cargados en Supabase. Ejecuta 002_mhplay_triples.sql en Supabase o agrega uno con el botón "Agregar Nuevo Triple / Lotería".'
                    : 'No hay productos en esta categoría.'}
                </td>
              </tr>
            ) : (
              visibleProducts.map((product) => {
                const triple = isTripleProduct(product);
                return (
                  <tr key={product.id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-white">{product.name}</div>
                      <div className="text-xs text-slate-400">
                        Código <span className="font-mono text-slate-300">{product.code}</span> ·{' '}
                        {product.is_default === 1 ? 'Estándar' : 'Manual'}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {triple ? (
                        <span className="inline-block rounded-md border border-indigo-400/35 bg-indigo-500/15 px-2.5 py-0.5 font-mono font-semibold text-indigo-200">
                          Triple (000–999)
                        </span>
                      ) : (
                        <span className="font-mono text-slate-200 tabular-nums">
                          {product.animals.length} figuras
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-sm font-semibold text-emerald-300 tabular-nums">
                      {product.payout_multiplier}x
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-300 tabular-nums">
                      {product.min_bet.toFixed(0)} – {product.max_bet.toLocaleString('es-VE')}
                    </td>
                    <td className="max-w-xs px-4 py-3.5 text-xs text-slate-300">
                      <div className="truncate font-mono tabular-nums">
                        {product.draw_times.length} sorteos (
                        {formatDrawTime12h(product.draw_times[0] || '')} –{' '}
                        {formatDrawTime12h(product.draw_times[product.draw_times.length - 1] || '')})
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold">
                      {product.active === 1 ? (
                        <span className="inline-block rounded-md border border-emerald-400/30 bg-emerald-500/20 px-2.5 py-0.5 text-emerald-300">
                          Activo
                        </span>
                      ) : (
                        <span className="inline-block rounded-md border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-slate-400">
                          Pausado
                        </span>
                      )}
                    </td>
                    {canManage && (
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.12] hover:text-white whitespace-nowrap"
                          >
                            <Pencil className="h-3 w-3" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(product)}
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                              product.active === 1
                                ? 'border-rose-400/35 bg-white/[0.05] text-slate-200 hover:bg-rose-500/15 hover:text-rose-200'
                                : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                            }`}
                          >
                            <Power className="h-3.5 w-3.5" />
                            {product.active === 1 ? 'Pausar' : 'Activar'}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Create Product Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="glass-surface max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-white/15 p-6 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-bold text-white">
                Agregar Nuevo Triple o Lotería
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  Modalidad de Juego
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg border border-white/10 bg-[#141e28] p-1">
                  {[
                    {id: 'triple_1000', label: 'Triple (000–999)'},
                    {id: 'standard_38', label: 'Animalitos Estándar (0–36)'},
                    {id: 'extended_77', label: 'Animalitos Extendida (0–75)'},
                    {id: 'custom', label: 'Lista Personalizada'},
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectAnimalSet(opt.id as AnimalSet)}
                      className={`rounded-md px-2.5 py-2 text-xs font-semibold transition-colors ${
                        animalSet === opt.id
                          ? 'bg-[#283645] text-white shadow-xs'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300">
                    Nombre de la Lotería
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={
                      animalSet === 'triple_1000'
                        ? 'Ej. Triple Caracas, Triple Gordo, Triple Táchira'
                        : 'Ej. Cóndor Gana, Lotto Rey'
                    }
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Código corto</label>
                  <input
                    type="text"
                    required
                    maxLength={8}
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder={animalSet === 'triple_1000' ? 'Ej. TCR' : 'Ej. CG'}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-sm uppercase text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Premio (x)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={2000}
                    value={multiplier}
                    onChange={(e) => setMultiplier(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Moneda</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Mínimo</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={minBet}
                    onChange={(e) => setMinBet(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Máximo</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={maxBet}
                    onChange={(e) => setMaxBet(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
                  />
                </div>
              </div>

              {animalSet === 'custom' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    Elementos personalizados (formato{' '}
                    <code className="font-mono text-emerald-300">número:Nombre</code>, uno por
                    línea)
                  </label>
                  <textarea
                    rows={5}
                    value={customAnimalsText}
                    onChange={(e) => setCustomAnimalsText(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-xs text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
                  />
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-300">
                    Horarios de Sorteo (formato 24h separados por coma)
                  </label>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setDrawTimesText(TRIPLE_HOURS_3)}
                      className="rounded border border-white/15 bg-white/[0.05] px-2 py-0.5 text-slate-300 hover:text-white"
                    >
                      3 sorteos (1/4/7 PM)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawTimesText(TRIPLE_HOURS_ZULIA)}
                      className="rounded border border-white/15 bg-white/[0.05] px-2 py-0.5 text-slate-300 hover:text-white"
                    >
                      Zulia (12:45/4:45/7:05)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawTimesText(HOURS_ON_THE_HOUR)}
                      className="rounded border border-white/15 bg-white/[0.05] px-2 py-0.5 text-slate-300 hover:text-white"
                    >
                      Cada hora (9AM–7PM)
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  required
                  value={drawTimesText}
                  onChange={(e) => setDrawTimesText(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-xs text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-rose-500/35 bg-rose-500/15 px-3.5 py-2 text-xs font-medium text-rose-200">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.12]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-emerald rounded-lg border border-emerald-400/30 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {submitting ? 'Guardando...' : 'Guardar Producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="glass-surface w-full max-w-lg rounded-xl border border-white/15 p-6 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-bold text-white">
                Editar {editingProduct.name} ({editingProduct.code})
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300">Nombre</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Premio (x)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={2000}
                    value={editMult}
                    onChange={(e) => setEditMult(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Mínimo</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={editMinBet}
                    onChange={(e) => setEditMinBet(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Máximo</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={editMaxBet}
                    onChange={(e) => setEditMaxBet(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  Horarios de Sorteo (formato 24h separados por coma)
                </label>
                <input
                  type="text"
                  required
                  value={editDrawTimes}
                  onChange={(e) => setEditDrawTimes(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-xs text-white focus:border-emerald-400 focus:outline-none"
                />
              </div>

              {editError && (
                <div className="rounded-lg border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-200">
                  {editError}
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="rounded-lg border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.12]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="btn-emerald rounded-lg border border-emerald-400/30 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {editSaving ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
