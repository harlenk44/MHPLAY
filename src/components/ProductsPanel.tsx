import React, {useState} from 'react';
import {Plus, Power, X} from 'lucide-react';
import {api} from '../lib/api';
import {
  DEFAULT_DRAW_HOURS_ON_HOUR,
  formatDrawTime12h,
  type AnimalitoEntry,
  type LotteryProduct,
  type Role,
} from '../shared/animalitos';

interface ProductsPanelProps {
  products: LotteryProduct[];
  userRole: Role;
  onRefresh: () => Promise<void>;
}

export const ProductsPanel: React.FC<ProductsPanelProps> = ({products, userRole, onRefresh}) => {
  const canManage = userRole === 'superbanca' || userRole === 'banca';
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [multiplier, setMultiplier] = useState('30');
  const [animalSet, setAnimalSet] = useState<'standard_38' | 'extended_77' | 'custom'>('standard_38');
  const [customAnimalsText, setCustomAnimalsText] = useState(
    '0:Delfín\n00:Ballena\n01:Carnero\n02:Toro\n03:Ciempiés'
  );
  const [drawTimesText, setDrawTimesText] = useState(DEFAULT_DRAW_HOURS_ON_HOUR.join(', '));
  const [minBet, setMinBet] = useState('1');
  const [maxBet, setMaxBet] = useState('5000');
  const [currency, setCurrency] = useState('Bs.');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingMultId, setEditingMultId] = useState<number | null>(null);
  const [editingMultValue, setEditingMultValue] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const drawTimes = drawTimesText
      .split(/[\s,;]+/)
      .map((t) => t.trim())
      .filter((t) => /^\d{2}:\d{2}$/.test(t));

    if (drawTimes.length === 0) {
      setError('Ingresa al menos un horario válido en formato 24h (ejemplo: 09:00, 10:00, 13:00).');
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
      setMultiplier('30');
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

  const handleSaveMultiplier = async (product: LotteryProduct) => {
    const val = Number(editingMultValue);
    if (!Number.isFinite(val) || val < 1) return;
    await api.updateProduct(product.id, {payout_multiplier: val});
    setEditingMultId(null);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Catálogo de Productos de Animalitos
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Productos activos disponibles en taquilla, multiplicadores de premiación y horarios de
            sorteo. Puedes agregar nuevas loterías manualmente en cualquier momento.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="btn-emerald inline-flex items-center gap-2 rounded-lg border border-emerald-400/30 px-4 py-2 text-xs font-semibold text-white transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Agregar Producto Manual
          </button>
        )}
      </div>

      <div className="glass-surface overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/10 bg-white/[0.04] text-xs font-semibold text-slate-300">
            <tr>
              <th className="px-4 py-3.5">Producto</th>
              <th className="px-4 py-3.5">Animalitos</th>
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
            {products.map((product) => (
              <tr key={product.id} className="transition-colors hover:bg-white/[0.03]">
                <td className="px-4 py-3.5">
                  <div className="font-semibold text-white">{product.name}</div>
                  <div className="text-xs text-slate-400">
                    Código <span className="font-mono text-slate-300">{product.code}</span> ·{' '}
                    {product.is_default === 1 ? 'Estándar' : 'Manual'}
                  </div>
                </td>
                <td className="px-4 py-3.5 font-mono text-xs text-slate-200 tabular-nums">
                  {product.animals.length} figuras
                </td>
                <td className="px-4 py-3.5 text-right font-mono text-sm font-semibold text-emerald-300 tabular-nums">
                  {editingMultId === product.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={editingMultValue}
                        onChange={(e) => setEditingMultValue(e.target.value)}
                        className="w-20 rounded border border-white/20 bg-[#0b131b] px-2 py-1 text-right font-mono text-xs text-white focus:border-emerald-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveMultiplier(product)}
                        className="btn-emerald rounded px-2 py-1 text-xs font-semibold text-white"
                      >
                        OK
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingMultId(null)}
                        className="rounded border border-white/15 bg-white/[0.06] px-2 py-1 text-xs text-slate-200 hover:bg-white/[0.12]"
                      >
                        X
                      </button>
                    </div>
                  ) : (
                    <span>{product.payout_multiplier}x</span>
                  )}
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
                        onClick={() => {
                          setEditingMultId(product.id);
                          setEditingMultValue(String(product.payout_multiplier));
                        }}
                        className="rounded-md border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.12] hover:text-white whitespace-nowrap"
                      >
                        Editar Pago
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
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="glass-surface max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-white/15 p-6 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-bold text-white">
                Agregar Nuevo Producto de Lotería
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
                    placeholder="Ej. Cóndor Gana, Lotto Rey"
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
                    placeholder="Ej. CG"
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
                    max={500}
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

              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  Tabla de Animalitos
                </label>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-lg border border-white/10 bg-[#141e28] p-1">
                  {[
                    {id: 'standard_38', label: 'Estándar (0, 00, 01-36)'},
                    {id: 'extended_77', label: 'Extendida (0-75)'},
                    {id: 'custom', label: 'Lista Personalizada'},
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAnimalSet(opt.id as typeof animalSet)}
                      className={`rounded-md px-2 py-2 text-xs font-semibold transition-colors ${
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

              {animalSet === 'custom' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    Animalitos personalizados (formato{' '}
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
                <label className="block text-xs font-semibold text-slate-300">
                  Horarios de Sorteo (formato 24h separados por coma)
                </label>
                <input
                  type="text"
                  required
                  value={drawTimesText}
                  onChange={(e) => setDrawTimesText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-xs text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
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
    </div>
  );
};
