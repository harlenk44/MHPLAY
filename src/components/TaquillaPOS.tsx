import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  CheckCircle2,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {api} from '../lib/api';
import {
  STATUS_LABELS,
  formatDrawTime12h,
  formatMoney,
  getLocalTodayISO,
  normalizeAnimalNumber,
  type DrawResult,
  type HierarchyNode,
  type LotteryProduct,
  type PrinterSettings,
  type Ticket,
} from '../shared/animalitos';

interface DraftPlay {
  key: string;
  product_id: number;
  product_name: string;
  product_code: string;
  draw_date: string;
  draw_time: string;
  animal_number: string;
  animal_name: string;
  amount: number;
  payout_multiplier: number;
  currency: string;
}

interface TaquillaPOSProps {
  currentUser: HierarchyNode;
  nodes: HierarchyNode[];
  products: LotteryProduct[];
  printerSettings: PrinterSettings;
  onPrintTicket: (ticket: Ticket) => void;
  onTicketSold: () => Promise<void>;
}

const QUICK_AMOUNTS = [10, 20, 50, 100, 200, 500];

export const TaquillaPOS: React.FC<TaquillaPOSProps> = ({
  currentUser,
  nodes,
  products,
  printerSettings,
  onPrintTicket,
  onTicketSold,
}) => {
  const activeProducts = useMemo(() => products.filter((p) => p.active === 1), [products]);
  const agencies = useMemo(() => {
    const ags = nodes.filter((n) => n.role === 'agencia' && n.active === 1);
    return ags.length > 0 ? ags : [currentUser];
  }, [nodes, currentUser]);

  const [selectedAgencyId, setSelectedAgencyId] = useState<number>(
    currentUser.role === 'agencia' ? currentUser.id : agencies[0]?.id ?? currentUser.id
  );
  const [selectedProductId, setSelectedProductId] = useState<number>(activeProducts[0]?.id ?? 0);
  const [drawDate, setDrawDate] = useState<string>(getLocalTodayISO());
  const [selectedDrawTimes, setSelectedDrawTimes] = useState<string[]>([]);
  const [animalInput, setAnimalInput] = useState('');
  const [amountInput, setAmountInput] = useState('20');
  const [animalSearch, setAnimalSearch] = useState('');
  const [plays, setPlays] = useState<DraftPlay[]>([]);
  const [todayDraws, setTodayDraws] = useState<DrawResult[]>([]);
  const [selling, setSelling] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'error' | 'success'; text: string} | null>(null);
  const [lastSoldTicket, setLastSoldTicket] = useState<Ticket | null>(null);

  // Quick ticket verify & pay modal
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [verifyQuery, setVerifyQuery] = useState('');
  const [verifiedTicket, setVerifiedTicket] = useState<Ticket | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const animalInputRef = useRef<HTMLInputElement>(null);

  const selectedProduct = useMemo(
    () => activeProducts.find((p) => p.id === selectedProductId) ?? activeProducts[0],
    [activeProducts, selectedProductId]
  );

  // Keep selectedAgencyId valid
  useEffect(() => {
    if (currentUser.role === 'agencia') {
      setSelectedAgencyId(currentUser.id);
    } else if (!agencies.some((a) => a.id === selectedAgencyId) && agencies[0]) {
      setSelectedAgencyId(agencies[0].id);
    }
  }, [agencies, currentUser, selectedAgencyId]);

  // Keep selectedProductId valid
  useEffect(() => {
    if (!selectedProduct && activeProducts[0]) {
      setSelectedProductId(activeProducts[0].id);
    }
  }, [activeProducts, selectedProduct]);

  // Load already published draws for the selected date to mark them closed
  useEffect(() => {
    api
      .getDraws({date: drawDate})
      .then((res) => setTodayDraws(res.draws))
      .catch(() => {});
  }, [drawDate]);

  const closedTimesForProduct = useMemo(() => {
    if (!selectedProduct) return new Set<string>();
    return new Set(
      todayDraws
        .filter((d) => d.product_id === selectedProduct.id && d.draw_date === drawDate)
        .map((d) => d.draw_time)
    );
  }, [todayDraws, selectedProduct, drawDate]);

  // Select first open draw time automatically when product changes
  useEffect(() => {
    if (!selectedProduct) return;
    const firstOpen = selectedProduct.draw_times.find((t) => !closedTimesForProduct.has(t));
    setSelectedDrawTimes(firstOpen ? [firstOpen] : []);
  }, [selectedProduct?.id, drawDate, closedTimesForProduct]);

  const toggleDrawTime = (time: string) => {
    if (closedTimesForProduct.has(time)) return;
    setSelectedDrawTimes((prev) =>
      prev.includes(time) ? prev.filter((t) => t !== time) : [...prev, time]
    );
  };

  const addAnimalPlay = useCallback(
    (animalNumberRaw: string, customAmount?: number) => {
      if (!selectedProduct) return;
      setFeedback(null);
      if (selectedDrawTimes.length === 0) {
        setFeedback({type: 'error', text: 'Selecciona al menos un horario de sorteo abierto.'});
        return;
      }

      const norm = normalizeAnimalNumber(animalNumberRaw);
      const animal = selectedProduct.animals.find((a) => a.number === norm);
      if (!animal) {
        setFeedback({
          type: 'error',
          text: `El número "${animalNumberRaw}" no existe en ${selectedProduct.name}.`,
        });
        return;
      }

      const amt = customAmount ?? Number(amountInput);
      if (!Number.isFinite(amt) || amt < selectedProduct.min_bet || amt > selectedProduct.max_bet) {
        setFeedback({
          type: 'error',
          text: `Monto inválido. Permitido: ${selectedProduct.min_bet} a ${selectedProduct.max_bet}.`,
        });
        return;
      }

      setPlays((prev) => {
        const next = [...prev];
        for (const time of selectedDrawTimes) {
          const key = `${selectedProduct.id}-${drawDate}-${time}-${animal.number}`;
          const existingIdx = next.findIndex((p) => p.key === key);
          if (existingIdx >= 0) {
            next[existingIdx] = {
              ...next[existingIdx],
              amount: Math.round((next[existingIdx].amount + amt) * 100) / 100,
            };
          } else {
            next.push({
              key,
              product_id: selectedProduct.id,
              product_name: selectedProduct.name,
              product_code: selectedProduct.code,
              draw_date: drawDate,
              draw_time: time,
              animal_number: animal.number,
              animal_name: animal.name,
              amount: Math.round(amt * 100) / 100,
              payout_multiplier: selectedProduct.payout_multiplier,
              currency: selectedProduct.currency,
            });
          }
        }
        return next;
      });
    },
    [selectedProduct, selectedDrawTimes, amountInput, drawDate]
  );

  const handleQuickFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!animalInput.trim()) return;
    const tokens = animalInput
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const token of tokens) {
      addAnimalPlay(token);
    }
    setAnimalInput('');
    animalInputRef.current?.focus();
  };

  const totalAmount = useMemo(() => plays.reduce((sum, p) => sum + p.amount, 0), [plays]);
  const maxPotentialPrize = useMemo(
    () => plays.reduce((sum, p) => sum + p.amount * p.payout_multiplier, 0),
    [plays]
  );

  const handleSellTicket = useCallback(async () => {
    if (plays.length === 0 || selling) return;
    setFeedback(null);
    setSelling(true);
    try {
      const res = await api.createTicket({
        agency_id: selectedAgencyId,
        items: plays.map((p) => ({
          product_id: p.product_id,
          draw_date: p.draw_date,
          draw_time: p.draw_time,
          animal_number: p.animal_number,
          amount: p.amount,
        })),
      });
      setLastSoldTicket(res.ticket);
      setPlays([]);
      setFeedback({
        type: 'success',
        text: `Ticket ${res.ticket.serial} vendido por ${formatMoney(res.ticket.total_amount, res.ticket.currency)}.`,
      });
      await onTicketSold();
      if (printerSettings.auto_print === 1) {
        onPrintTicket(res.ticket);
      }
      animalInputRef.current?.focus();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'No se pudo procesar la venta.',
      });
    } finally {
      setSelling(false);
    }
  }, [plays, selling, selectedAgencyId, onTicketSold, printerSettings.auto_print, onPrintTicket]);

  // Keyboard shortcut F2 to Sell & Print
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        handleSellTicket();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSellTicket]);

  const filteredAnimals = useMemo(() => {
    if (!selectedProduct) return [];
    const q = animalSearch.trim().toLowerCase();
    if (!q) return selectedProduct.animals;
    return selectedProduct.animals.filter(
      (a) => a.number.toLowerCase().includes(q) || a.name.toLowerCase().includes(q)
    );
  }, [selectedProduct, animalSearch]);

  const handleVerifySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError(null);
    setVerifiedTicket(null);
    try {
      const res = await api.verifyTicket(verifyQuery);
      setVerifiedTicket(res.ticket);
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Ticket no encontrado.');
    }
  };

  const handlePayVerified = async () => {
    if (!verifiedTicket) return;
    try {
      const res = await api.payTicket(verifiedTicket.id);
      setVerifiedTicket(res.ticket);
      await onTicketSold();
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Error al pagar premio.');
    }
  };

  if (!selectedProduct) {
    return (
      <div className="glass-surface rounded-xl border border-white/10 p-10 text-center text-sm text-slate-300">
        No hay productos de lotería activos. Activa o agrega un producto en el módulo Productos.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* LEFT 8 COLS: PRODUCT, DRAWS, FAST ENTRY & ANIMALITOS GRID */}
      <div className="space-y-4 xl:col-span-8">
        {/* Top POS Context Strip */}
        <div className="glass-surface flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            {currentUser.role !== 'agencia' && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-300">Taquilla:</span>
                <select
                  value={selectedAgencyId}
                  onChange={(e) => setSelectedAgencyId(Number(e.target.value))}
                  className="rounded-lg border border-white/15 bg-[#0b131b] px-2.5 py-1.5 text-xs font-semibold text-white focus:border-emerald-400 focus:outline-none"
                >
                  {agencies.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name} ({ag.code})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-300">Fecha:</span>
              <input
                type="date"
                value={drawDate}
                onChange={(e) => setDrawDate(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#0b131b] px-2.5 py-1.5 font-mono text-xs text-white focus:border-emerald-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowVerifyModal(true);
                setVerifiedTicket(null);
                setVerifyError(null);
                setVerifyQuery('');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/[0.12] whitespace-nowrap"
            >
              <Search className="h-3.5 w-3.5 text-emerald-400" />
              Verificar / Pagar Premio
            </button>
            {lastSoldTicket && (
              <button
                type="button"
                onClick={() => onPrintTicket(lastSoldTicket)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/[0.12] whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reimprimir Último
              </button>
            )}
          </div>
        </div>

        {/* Product Selector Tabs */}
        <div className="glass-surface space-y-4 rounded-xl border border-white/10 p-4">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">1. Selecciona Lotería</span>
              <span className="font-mono text-xs text-emerald-300">
                Paga {selectedProduct.payout_multiplier}x · {selectedProduct.animals.length}{' '}
                animalitos
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeProducts.map((p) => {
                const isSelected = p.id === selectedProduct.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProductId(p.id)}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                      isSelected
                        ? 'btn-emerald border-emerald-400/40 text-white'
                        : 'border-white/10 bg-white/[0.04] text-slate-200 hover:border-white/20 hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    {p.name}
                    <span
                      className={`ml-1.5 font-mono text-[11px] ${
                        isSelected ? 'text-emerald-100' : 'text-slate-400'
                      }`}
                    >
                      {p.payout_multiplier}x
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Draw Hours Selector (Multi-select) */}
          <div className="border-t border-white/10 pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">
                2. Horarios de Sorteo (selección múltiple)
              </span>
              <button
                type="button"
                onClick={() => {
                  const openTimes = selectedProduct.draw_times.filter(
                    (t) => !closedTimesForProduct.has(t)
                  );
                  setSelectedDrawTimes(
                    selectedDrawTimes.length === openTimes.length ? openTimes.slice(0, 1) : openTimes
                  );
                }}
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 hover:underline"
              >
                {selectedDrawTimes.length > 1 ? 'Solo 1 sorteo' : 'Marcar todos los abiertos'}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selectedProduct.draw_times.map((time) => {
                const closed = closedTimesForProduct.has(time);
                const selected = selectedDrawTimes.includes(time);
                return (
                  <button
                    key={time}
                    type="button"
                    disabled={closed}
                    onClick={() => toggleDrawTime(time)}
                    className={`rounded-md border px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors tabular-nums ${
                      closed
                        ? 'cursor-not-allowed border-white/5 bg-white/[0.02] text-slate-600 line-through'
                        : selected
                        ? 'border-emerald-400/50 bg-emerald-500/25 text-emerald-200'
                        : 'border-white/15 bg-[#0b131b] text-slate-200 hover:border-white/30 hover:text-white'
                    }`}
                  >
                    {formatDrawTime12h(time)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fast Keyboard Entry Bar */}
          <form
            onSubmit={handleQuickFormSubmit}
            className="grid grid-cols-1 gap-3 border-t border-white/10 pt-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-semibold text-slate-300">
                Número(s) rápido (ej. 05 12 75)
              </label>
              <input
                ref={animalInputRef}
                type="text"
                value={animalInput}
                onChange={(e) => setAnimalInput(e.target.value)}
                placeholder="0, 00, 05..."
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-sm font-semibold text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-300">
                Monto ({selectedProduct.currency})
              </label>
              <input
                type="number"
                step="1"
                min={selectedProduct.min_bet}
                max={selectedProduct.max_bet}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-sm font-bold text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
              />
            </div>

            <div className="flex items-end sm:col-span-2">
              <button
                type="submit"
                className="w-full rounded-lg border border-white/15 bg-[#283645] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#334457] whitespace-nowrap"
              >
                Agregar (Enter)
              </button>
            </div>

            <div className="flex flex-wrap items-end gap-1 sm:col-span-3">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setAmountInput(String(amt))}
                  className={`rounded-md border px-2 py-2 font-mono text-[11px] font-semibold transition-colors tabular-nums ${
                    Number(amountInput) === amt
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/10 bg-[#0b131b] text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {amt}
                </button>
              ))}
            </div>
          </form>
        </div>

        {/* Visual Animalitos Board */}
        <div className="glass-surface rounded-xl border border-white/10 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-200">
              3. Tablero {selectedProduct.name} (clic para agregar {selectedProduct.currency}{' '}
              {amountInput || '0'})
            </span>
            <input
              type="text"
              value={animalSearch}
              onChange={(e) => setAnimalSearch(e.target.value)}
              placeholder="Filtrar animalito..."
              className="w-44 rounded-lg border border-white/15 bg-[#0b131b] px-2.5 py-1 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div className="grid max-h-[420px] grid-cols-3 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8">
            {filteredAnimals.map((animal) => {
              const inSlipCount = plays.filter(
                (p) => p.product_id === selectedProduct.id && p.animal_number === animal.number
              ).length;
              return (
                <button
                  key={animal.number}
                  type="button"
                  onClick={() => addAnimalPlay(animal.number)}
                  className={`flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors ${
                    inSlipCount > 0
                      ? 'border-emerald-400/60 bg-emerald-500/20'
                      : 'border-white/10 bg-[#0e1721] hover:border-emerald-400/40 hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="font-mono text-sm font-bold text-white tabular-nums">
                      {animal.number}
                    </span>
                    {inSlipCount > 0 && (
                      <span className="font-mono text-[10px] font-bold text-emerald-300">
                        x{inSlipCount}
                      </span>
                    )}
                  </div>
                  <span className="mt-0.5 w-full truncate text-[11px] font-medium text-slate-300">
                    {animal.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT 4 COLS: LIVE TICKET SLIP & SELL/PRINT CTA */}
      <div className="glass-surface flex flex-col overflow-hidden rounded-xl border border-white/10 xl:col-span-4">
        <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-4 py-3.5">
          <div>
            <h3 className="font-display text-sm font-bold text-white">Ticket en Curso</h3>
            <p className="text-[11px] text-slate-400 tabular-nums">
              {plays.length} jugada{plays.length === 1 ? '' : 's'} · Papel{' '}
              {printerSettings.paper_width}
            </p>
          </div>
          {plays.length > 0 && (
            <button
              type="button"
              onClick={() => setPlays([])}
              className="text-xs font-semibold text-rose-400 hover:text-rose-300 hover:underline"
            >
              Limpiar
            </button>
          )}
        </div>

        <div className="min-h-[260px] max-h-[460px] flex-1 divide-y divide-white/[0.08] overflow-y-auto px-4 py-2">
          {plays.length === 0 ? (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center text-center text-xs text-slate-400">
              <p className="font-medium text-slate-300">Sin jugadas agregadas</p>
              <p className="mt-1 max-w-[240px]">
                Haz clic en cualquier animalito del tablero o escribe el número y presiona Enter.
              </p>
            </div>
          ) : (
            plays.map((p) => (
              <div key={p.key} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-white">
                    <span className="font-mono font-bold text-emerald-300">#{p.animal_number}</span>{' '}
                    {p.animal_name}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {p.product_code} · {formatDrawTime12h(p.draw_time)} · {p.draw_date}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <div className="text-right font-mono tabular-nums">
                    <div className="font-bold text-white">
                      {formatMoney(p.amount, p.currency)}
                    </div>
                    <div className="text-[10px] text-emerald-300">
                      Gana {formatMoney(p.amount * p.payout_multiplier, p.currency)}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Eliminar jugada"
                    onClick={() => setPlays((prev) => prev.filter((x) => x.key !== p.key))}
                    className="rounded p-1 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-3 border-t border-white/10 bg-[#0b131b]/80 p-4">
          {feedback && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                feedback.type === 'error'
                  ? 'border-rose-500/35 bg-rose-500/15 text-rose-200'
                  : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-100'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="space-y-1 text-xs tabular-nums">
            <div className="flex justify-between text-slate-300">
              <span>Premio máximo posible:</span>
              <span className="font-mono font-semibold text-emerald-300">
                {formatMoney(maxPotentialPrize, selectedProduct.currency)}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-white">
              <span>TOTAL A COBRAR</span>
              <span className="font-mono">
                {formatMoney(totalAmount, selectedProduct.currency)}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={plays.length === 0 || selling}
            onClick={handleSellTicket}
            className="btn-emerald flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-400/30 px-4 py-3 text-sm font-bold text-white transition-all disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            {selling
              ? 'Registrando Ticket...'
              : printerSettings.auto_print === 1
              ? 'Vender e Imprimir (F2)'
              : 'Vender Ticket (F2)'}
          </button>
        </div>
      </div>

      {/* Verify / Pay Winning Ticket Modal */}
      {showVerifyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="glass-surface w-full max-w-md rounded-xl border border-white/15 p-6 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-bold text-white">
                Verificar y Pagar Ticket Premiado
              </h3>
              <button
                type="button"
                onClick={() => setShowVerifyModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleVerifySearch} className="mt-4 flex gap-2">
              <input
                type="text"
                autoFocus
                required
                value={verifyQuery}
                onChange={(e) => setVerifyQuery(e.target.value)}
                placeholder="Serial (TK-...) o PIN de 6 dígitos"
                className="flex-1 rounded-lg border border-white/15 bg-[#0b131b] px-3 py-2 font-mono text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/25"
              />
              <button
                type="submit"
                className="btn-emerald rounded-lg border border-emerald-400/30 px-4 py-2 text-xs font-semibold text-white"
              >
                Buscar
              </button>
            </form>

            {verifyError && (
              <div className="mt-3 rounded-lg border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-200">
                {verifyError}
              </div>
            )}

            {verifiedTicket && (
              <div className="mt-4 space-y-3 rounded-lg border border-white/10 bg-[#0b131b] p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-white">{verifiedTicket.serial}</span>
                  <span className="font-semibold text-emerald-300">
                    {STATUS_LABELS[verifiedTicket.status]}
                  </span>
                </div>
                <div className="text-slate-300">
                  {verifiedTicket.agency_name} · Jugado:{' '}
                  <strong className="font-mono text-white">
                    {formatMoney(verifiedTicket.total_amount, verifiedTicket.currency)}
                  </strong>
                </div>
                {verifiedTicket.total_prize > 0 && (
                  <div className="rounded-md border border-emerald-400/35 bg-emerald-500/15 p-3 text-emerald-100">
                    <div className="text-[11px] font-semibold text-emerald-300">PREMIO A PAGAR</div>
                    <div className="font-mono text-lg font-bold text-white tabular-nums">
                      {formatMoney(verifiedTicket.total_prize, verifiedTicket.currency)}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => onPrintTicket(verifiedTicket)}
                    className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 font-semibold text-slate-200 hover:bg-white/[0.12]"
                  >
                    Reimprimir
                  </button>
                  {verifiedTicket.status === 'premiado' && (
                    <button
                      type="button"
                      onClick={handlePayVerified}
                      className="btn-emerald inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 px-3.5 py-1.5 font-semibold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Pagar Premio Ahora
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
