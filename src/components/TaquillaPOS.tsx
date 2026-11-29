import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Ban,
  CheckCircle2,
  CopyPlus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {api} from '../lib/api';
import {
  EXTENDED_77_ANIMALITOS,
  STANDARD_38_ANIMALITOS,
  STATUS_LABELS,
  formatDrawTime12h,
  formatMoney,
  getLocalTodayISO,
  isTripleProduct,
  normalizePlayNumber,
  type AnimalitoEntry,
  type DrawResult,
  type HierarchyNode,
  type LotteryProduct,
  type PrinterSettings,
  type Ticket,
  type TopeJugada,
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

interface DrawOption {
  key: string; // `${product.id}__${draw_time}`
  product: LotteryProduct;
  draw_time: string;
  period: 'M' | 'T' | 'N';
  closed: boolean;
}

interface TaquillaPOSProps {
  currentUser: HierarchyNode;
  nodes: HierarchyNode[];
  products: LotteryProduct[];
  printerSettings: PrinterSettings;
  onPrintTicket: (ticket: Ticket) => void;
  onTicketSold: () => Promise<void>;
  onOpenResultsTab?: () => void;
}

type CenterMode = 'animalitos' | 'loterias' | 'tripleta';
type QuickModalMode = 'resultados' | 'anula' | 'pagar' | 'traer' | null;

function getTimePeriod(time24: string): 'M' | 'T' | 'N' {
  const hour = Number.parseInt(time24.split(':')[0] ?? '12', 10);
  if (hour < 12) return 'M';
  if (hour < 18) return 'T';
  return 'N';
}

export const TaquillaPOS: React.FC<TaquillaPOSProps> = ({
  currentUser,
  nodes,
  products,
  printerSettings,
  onPrintTicket,
  onTicketSold,
  onOpenResultsTab,
}) => {
  const activeProducts = useMemo(() => products.filter((p) => p.active === 1), [products]);
  const agencies = useMemo(() => {
    const ags = nodes.filter((n) => n.role === 'agencia' && n.active === 1);
    return ags.length > 0 ? ags : [currentUser];
  }, [nodes, currentUser]);

  const [selectedAgencyId, setSelectedAgencyId] = useState<number>(
    currentUser.role === 'agencia' ? currentUser.id : agencies[0]?.id ?? currentUser.id
  );
  const [drawDate, setDrawDate] = useState<string>(getLocalTodayISO());
  const [selectedDrawKeys, setSelectedDrawKeys] = useState<string[]>([]);
  const [centerMode, setCenterMode] = useState<CenterMode>('animalitos');
  const [filterProductId, setFilterProductId] = useState<number | 'all'>('all');
  const [periodChecks, setPeriodChecks] = useState<{M: boolean; T: boolean; N: boolean}>({
    M: false,
    T: false,
    N: false,
  });

  const [currencyOverride, setCurrencyOverride] = useState<string>('Bs.');
  const [animalInput, setAnimalInput] = useState('');
  const [amountInput, setAmountInput] = useState('20');
  const [plays, setPlays] = useState<DraftPlay[]>([]);
  const [todayDraws, setTodayDraws] = useState<DrawResult[]>([]);
  const [topes, setTopes] = useState<TopeJugada[]>([]);
  const [selling, setSelling] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'error' | 'success'; text: string} | null>(null);
  const [lastSoldTicket, setLastSoldTicket] = useState<Ticket | null>(null);

  // Unified Bottom Modal for RESULTADOS / ANULA / PAGAR / TRAER
  const [modalMode, setModalMode] = useState<QuickModalMode>(null);
  const [ticketQuery, setTicketQuery] = useState('');
  const [foundTicket, setFoundTicket] = useState<Ticket | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalSuccess, setModalSuccess] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState('Error de digitación');
  const [modalBusy, setModalBusy] = useState(false);

  const animalInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (currentUser.role === 'agencia') {
      setSelectedAgencyId(currentUser.id);
    } else if (!agencies.some((a) => a.id === selectedAgencyId) && agencies[0]) {
      setSelectedAgencyId(agencies[0].id);
    }
  }, [agencies, currentUser, selectedAgencyId]);

  // Load draws & topes
  useEffect(() => {
    api
      .getDraws({date: drawDate})
      .then((res) => setTodayDraws(res.draws))
      .catch(() => {});
  }, [drawDate]);

  useEffect(() => {
    api
      .getTopes()
      .then((res) => setTopes(res.topes))
      .catch(() => {});
  }, []);

  const closedSet = useMemo(() => {
    return new Set(
      todayDraws
        .filter((d) => d.draw_date === drawDate)
        .map((d) => `${d.product_id}__${d.draw_time}`)
    );
  }, [todayDraws, drawDate]);

  // Flatten all product + draw_time options chronologically
  const allDrawOptions = useMemo<DrawOption[]>(() => {
    const list: DrawOption[] = [];
    for (const product of activeProducts) {
      for (const time of product.draw_times) {
        const key = `${product.id}__${time}`;
        list.push({
          key,
          product,
          draw_time: time,
          period: getTimePeriod(time),
          closed: closedSet.has(key),
        });
      }
    }
    list.sort((a, b) => {
      if (a.draw_time !== b.draw_time) return a.draw_time.localeCompare(b.draw_time);
      return a.product.id - b.product.id;
    });
    return list;
  }, [activeProducts, closedSet]);

  const visibleDrawOptions = useMemo(() => {
    if (centerMode === 'loterias' && filterProductId !== 'all') {
      return allDrawOptions.filter((opt) => opt.product.id === filterProductId);
    }
    return allDrawOptions;
  }, [allDrawOptions, centerMode, filterProductId]);

  const openDrawOptions = useMemo(
    () => visibleDrawOptions.filter((o) => !o.closed),
    [visibleDrawOptions]
  );

  // Ensure at least first open draw is selected on initial load
  useEffect(() => {
    setSelectedDrawKeys((prev) => {
      const validOpen = prev.filter((k) => allDrawOptions.some((o) => o.key === k && !o.closed));
      if (validOpen.length > 0) return validOpen;
      const firstOpen = allDrawOptions.find((o) => !o.closed);
      return firstOpen ? [firstOpen.key] : [];
    });
  }, [allDrawOptions]);

  // Determine active board animals: if any selected draw uses extended_77 or custom > 38, show those extras below 1-36
  const boardModel = useMemo(() => {
    const selectedProducts = allDrawOptions
      .filter((o) => selectedDrawKeys.includes(o.key))
      .map((o) => o.product);
    const selectedWithAnimals = selectedProducts.filter((p) => p.animals.length > 0);
    const hasExtended = selectedWithAnimals.some((p) => p.animals.length > 38);
    const referenceProduct =
      selectedWithAnimals[0] ?? activeProducts.find((p) => p.animals.length > 0);
    const baseSource: AnimalitoEntry[] =
      referenceProduct && referenceProduct.animals.length > 0
        ? referenceProduct.animals
        : hasExtended
        ? EXTENDED_77_ANIMALITOS
        : STANDARD_38_ANIMALITOS;

    const zero = baseSource.find((a) => a.number === '0') ?? STANDARD_38_ANIMALITOS[0];
    const doubleZero = baseSource.find((a) => a.number === '00') ?? STANDARD_38_ANIMALITOS[1];
    const main36 = baseSource.filter((a) => {
      if (a.number === '0' || a.number === '00') return false;
      const n = Number.parseInt(a.number, 10);
      return !Number.isNaN(n) && n >= 1 && n <= 36;
    });
    const extras = hasExtended
      ? (selectedProducts.find((p) => p.animals.length > 38)?.animals ?? EXTENDED_77_ANIMALITOS).filter(
          (a) => {
            const n = Number.parseInt(a.number, 10);
            return !Number.isNaN(n) && n > 36;
          }
        )
      : [];

    return {zero, doubleZero, main36, extras};
  }, [allDrawOptions, selectedDrawKeys, activeProducts]);

  const toggleDrawKey = (key: string) => {
    const opt = allDrawOptions.find((o) => o.key === key);
    if (!opt || opt.closed) return;
    setSelectedDrawKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const allOpenChecked =
    openDrawOptions.length > 0 && openDrawOptions.every((o) => selectedDrawKeys.includes(o.key));

  const toggleAllOpen = () => {
    if (allOpenChecked) {
      setSelectedDrawKeys([]);
      setPeriodChecks({M: false, T: false, N: false});
    } else {
      setSelectedDrawKeys(openDrawOptions.map((o) => o.key));
      setPeriodChecks({M: true, T: true, N: true});
    }
  };

  const togglePeriod = (period: 'M' | 'T' | 'N') => {
    const nextVal = !periodChecks[period];
    setPeriodChecks((prev) => ({...prev, [period]: nextVal}));
    const periodKeys = openDrawOptions.filter((o) => o.period === period).map((o) => o.key);
    setSelectedDrawKeys((prev) => {
      if (nextVal) {
        const merged = new Set([...prev, ...periodKeys]);
        return Array.from(merged);
      }
      return prev.filter((k) => !periodKeys.includes(k));
    });
  };

  const getEffectiveMaxBet = useCallback(
    (product: LotteryProduct, animalNumber: string) => {
      const agencyNode = nodes.find((n) => n.id === selectedAgencyId) ?? currentUser;
      let maxAllowed =
        agencyNode.max_bet_limit > 0
          ? Math.min(product.max_bet, agencyNode.max_bet_limit)
          : product.max_bet;

      // Construir cadena válida (agencia seleccionada + sus ancestros visibles + reglas globales/superiores)
      const validNodeIds = new Set<number | null>([null, selectedAgencyId]);
      let cursorParent = agencyNode.parent_id;
      const visited = new Set<number>();
      while (cursorParent && !visited.has(cursorParent)) {
        visited.add(cursorParent);
        validNodeIds.add(cursorParent);
        const parentNode = nodes.find((n) => n.id === cursorParent);
        cursorParent = parentNode?.parent_id ?? null;
      }
      const ownSubtreeIds = new Set(nodes.map((n) => n.id));
      for (const t of topes) {
        if (t.nodo_id !== null && !ownSubtreeIds.has(t.nodo_id)) {
          validNodeIds.add(t.nodo_id);
        }
      }

      // Para cada nodo aplicable, tomar la regla más específica y luego el mínimo en cascada
      for (const nodeId of validNodeIds) {
        const candidates = topes.filter(
          (t) =>
            t.activo &&
            t.nodo_id === nodeId &&
            (t.producto_id === null || t.producto_id === product.id) &&
            (!t.numero_animal || t.numero_animal === animalNumber)
        );
        if (candidates.length === 0) continue;
        candidates.sort((a, b) => {
          const pa = a.producto_id !== null ? 0 : 1;
          const pb = b.producto_id !== null ? 0 : 1;
          if (pa !== pb) return pa - pb;
          const na = a.numero_animal ? 0 : 1;
          const nb = b.numero_animal ? 0 : 1;
          if (na !== nb) return na - nb;
          return b.id - a.id;
        });
        const best = candidates[0];
        if (nodeId === selectedAgencyId || nodeId === null || best.monto_maximo < maxAllowed) {
          if (best.monto_maximo < maxAllowed) {
            maxAllowed = best.monto_maximo;
          }
        }
      }
      return maxAllowed;
    },
    [nodes, currentUser, topes, selectedAgencyId]
  );

  const addAnimalPlay = useCallback(
    (animalNumbersRaw: string | string[]) => {
      setFeedback(null);
      const targetDraws = allDrawOptions.filter(
        (o) => !o.closed && selectedDrawKeys.includes(o.key)
      );
      if (targetDraws.length === 0) {
        setFeedback({type: 'error', text: 'Marca al menos un sorteo disponible en la lista.'});
        return;
      }

      const amt = Number(amountInput);
      if (!Number.isFinite(amt) || amt <= 0) {
        setFeedback({type: 'error', text: 'Ingresa un monto válido mayor a 0.'});
        return;
      }

      const rawList = (Array.isArray(animalNumbersRaw) ? animalNumbersRaw : [animalNumbersRaw])
        .map((r) => r.trim())
        .filter(Boolean);

      const errors: string[] = [];
      const additions: DraftPlay[] = [];

      for (const rawToken of rawList) {
        for (const drawOpt of targetDraws) {
          const prod = drawOpt.product;
          const norm = normalizePlayNumber(rawToken, prod.animal_set);
          let playNumber = norm;
          let playName = '';

          if (isTripleProduct(prod)) {
            if (!/^\d{3}$/.test(norm)) {
              errors.push(`#${rawToken} inválido para ${prod.name} (usa 000 a 999)`);
              continue;
            }
            playNumber = norm;
            playName = 'Triple';
          } else {
            const animal = prod.animals.find((a) => a.number === norm);
            if (!animal) {
              errors.push(`#${norm} no existe en ${prod.name}`);
              continue;
            }
            playNumber = animal.number;
            playName = animal.name;
          }

          const playKey = `${prod.id}-${drawDate}-${drawOpt.draw_time}-${playNumber}`;
          const alreadyInSlip = plays.find((p) => p.key === playKey)?.amount ?? 0;
          const maxBet = getEffectiveMaxBet(prod, playNumber);
          if (amt < prod.min_bet || alreadyInSlip + amt > maxBet) {
            errors.push(`${prod.code} #${playNumber}: monto permitido ${prod.min_bet} a ${maxBet}`);
            continue;
          }
          additions.push({
            key: playKey,
            product_id: prod.id,
            product_name: prod.name,
            product_code: prod.code,
            draw_date: drawDate,
            draw_time: drawOpt.draw_time,
            animal_number: playNumber,
            animal_name: playName,
            amount: Math.round(amt * 100) / 100,
            payout_multiplier: prod.payout_multiplier,
            currency: currencyOverride || prod.currency,
          });
        }
      }

      if (additions.length > 0) {
        setPlays((prev) => {
          const next = [...prev];
          for (const add of additions) {
            const idx = next.findIndex((p) => p.key === add.key);
            if (idx >= 0) {
              next[idx] = {
                ...next[idx],
                amount: Math.round((next[idx].amount + add.amount) * 100) / 100,
              };
            } else {
              next.push(add);
            }
          }
          return next;
        });
      }

      if (errors.length > 0) {
        setFeedback({type: 'error', text: errors[0]});
      }
    },
    [
      allDrawOptions,
      selectedDrawKeys,
      amountInput,
      drawDate,
      currencyOverride,
      getEffectiveMaxBet,
      plays,
      centerMode,
    ]
  );

  const handleQuickFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!animalInput.trim()) return;
    const tokens = animalInput
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    addAnimalPlay(tokens);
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
        text: `Ticket ${res.ticket.serial} vendido · ${formatMoney(
          res.ticket.total_amount,
          res.ticket.currency
        )}`,
      });
      await onTicketSold();
      api
        .getTopes()
        .then((tRes) => setTopes(tRes.topes))
        .catch(() => {});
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

  // F2 Sell & Print, F8 Reprint Last
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        handleSellTicket();
      } else if (e.key === 'F8' && lastSoldTicket) {
        e.preventDefault();
        onPrintTicket(lastSoldTicket);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSellTicket, lastSoldTicket, onPrintTicket]);

  const openActionModal = (mode: QuickModalMode) => {
    setModalMode(mode);
    setTicketQuery('');
    setFoundTicket(null);
    setModalError(null);
    setModalSuccess(null);
  };

  const handleModalTicketSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setModalSuccess(null);
    setFoundTicket(null);
    setModalBusy(true);
    try {
      const res = await api.verifyTicket(ticketQuery);
      setFoundTicket(res.ticket);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Ticket no encontrado.');
    } finally {
      setModalBusy(false);
    }
  };

  const handleModalPay = async () => {
    if (!foundTicket) return;
    setModalBusy(true);
    setModalError(null);
    try {
      const res = await api.payTicket(foundTicket.id);
      setFoundTicket(res.ticket);
      setModalSuccess(`Premio pagado: ${formatMoney(res.ticket.total_prize, res.ticket.currency)}`);
      await onTicketSold();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Error al pagar premio.');
    } finally {
      setModalBusy(false);
    }
  };

  const handleModalVoid = async () => {
    if (!foundTicket) return;
    setModalBusy(true);
    setModalError(null);
    try {
      const res = await api.voidTicket(foundTicket.id, voidReason);
      setFoundTicket(res.ticket);
      setModalSuccess(`Ticket ${res.ticket.serial} anulado correctamente.`);
      await onTicketSold();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Error al anular ticket.');
    } finally {
      setModalBusy(false);
    }
  };

  const handleModalCloneToSlip = () => {
    if (!foundTicket || foundTicket.items.length === 0) return;
    const targetDraws = allDrawOptions.filter((o) => !o.closed && selectedDrawKeys.includes(o.key));
    const cloned: DraftPlay[] = [];

    for (const item of foundTicket.items) {
      // If user has checked draws, clone to first matching product draw or keep original open draws
      const matchingChecked = targetDraws.filter((d) => d.product.id === item.product_id);
      if (matchingChecked.length > 0) {
        for (const draw of matchingChecked) {
          cloned.push({
            key: `${draw.product.id}-${drawDate}-${draw.draw_time}-${item.animal_number}`,
            product_id: draw.product.id,
            product_name: draw.product.name,
            product_code: draw.product.code,
            draw_date: drawDate,
            draw_time: draw.draw_time,
            animal_number: item.animal_number,
            animal_name: item.animal_name,
            amount: item.amount,
            payout_multiplier: draw.product.payout_multiplier,
            currency: currencyOverride || draw.product.currency,
          });
        }
      } else {
        const prod = activeProducts.find((p) => p.id === item.product_id);
        const openForProd = allDrawOptions.find(
          (o) => !o.closed && o.product.id === item.product_id
        );
        const chosenTime = openForProd ? openForProd.draw_time : item.draw_time;
        cloned.push({
          key: `${item.product_id}-${drawDate}-${chosenTime}-${item.animal_number}`,
          product_id: item.product_id,
          product_name: prod?.name ?? item.product_name,
          product_code: prod?.code ?? item.product_code,
          draw_date: drawDate,
          draw_time: chosenTime,
          animal_number: item.animal_number,
          animal_name: item.animal_name,
          amount: item.amount,
          payout_multiplier: prod?.payout_multiplier ?? item.payout_multiplier,
          currency: currencyOverride || prod?.currency || 'Bs.',
        });
      }
    }

    setPlays(cloned);
    setFeedback({
      type: 'success',
      text: `Se cargaron ${cloned.length} jugadas del ticket ${foundTicket.serial}.`,
    });
    setModalMode(null);
  };

  const countAnimalInSlip = useCallback(
    (num: string) => plays.filter((p) => p.animal_number === num).length,
    [plays]
  );

  if (activeProducts.length === 0) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#1c2033] p-10 text-center text-sm text-slate-300">
        No hay productos de lotería activos. Activa o agrega un producto en el panel de Banca.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
      {/* =====================================================================
          COLUMN 1: TABLERO DE ANIMALITOS (SOLO NUMEROS Y NOMBRES SIN COLORES)
          ===================================================================== */}
      <section className="flex flex-col rounded-xl border border-white/15 bg-[#111724] p-2 lg:col-span-4">
        {/* 0 Delfin & 00 Ballena top neutral row */}
        <div className="grid grid-cols-2 gap-1.5">
          {[boardModel.zero, boardModel.doubleZero].map((entry) => {
            const count = countAnimalInSlip(entry.number);
            return (
              <button
                key={entry.number}
                type="button"
                onClick={() => addAnimalPlay(entry.number)}
                className={`flex items-center justify-between rounded-md border px-2.5 py-2 text-left transition-colors ${
                  count > 0
                    ? 'border-emerald-400 bg-emerald-500/20 text-white'
                    : 'border-white/10 bg-[#182032] text-slate-100 hover:border-emerald-400/50 hover:bg-[#1f2940]'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-mono text-base font-extrabold leading-none text-white tabular-nums">
                    {entry.number}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] font-semibold text-slate-300">
                    {entry.name}
                  </div>
                </div>
                {count > 0 && (
                  <span className="font-mono text-xs font-extrabold text-emerald-300 tabular-nums">
                    x{count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* 1..36 (+37-75) 3-column neutral grid */}
        <div className="mt-1.5 max-h-[600px] flex-1 overflow-y-auto pr-0.5">
          <div className="grid grid-cols-3 gap-1">
            {[...boardModel.main36, ...boardModel.extras].map((animal) => {
              const count = countAnimalInSlip(animal.number);
              return (
                <button
                  key={animal.number}
                  type="button"
                  onClick={() => addAnimalPlay(animal.number)}
                  className={`flex items-center justify-between rounded border px-2 py-1.5 text-left transition-colors ${
                    count > 0
                      ? 'border-emerald-400 bg-emerald-500/20 text-white'
                      : 'border-white/10 bg-[#182032] text-slate-100 hover:border-emerald-400/50 hover:bg-[#1f2940]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-mono text-sm font-extrabold leading-tight text-white tabular-nums">
                      {animal.number}
                    </div>
                    <div className="truncate text-[10px] font-medium leading-tight text-slate-300">
                      {animal.name}
                    </div>
                  </div>
                  {count > 0 && (
                    <span className="ml-1 shrink-0 font-mono text-[10px] font-extrabold text-emerald-300 tabular-nums">
                      x{count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          COLUMN 2: CAPTURA RAPIDA + LISTA UNIFICADA DE SORTEOS + 4 BOTONES
          ===================================================================== */}
      <section className="flex flex-col overflow-hidden rounded-xl border border-indigo-400/40 bg-[#1e2235] lg:col-span-4">
        {/* Top Green Entry Strip (No. / Monto / +) */}
        <form
          onSubmit={handleQuickFormSubmit}
          className="flex items-center gap-2 bg-gradient-to-r from-[#23324d] via-[#1c6458] to-[#1d8e5d] px-3 py-3"
        >
          <label className="flex flex-1 items-center gap-1.5">
            <span className="text-xs font-bold text-white whitespace-nowrap">No.:</span>
            <input
              ref={animalInputRef}
              type="text"
              value={animalInput}
              onChange={(e) => setAnimalInput(e.target.value)}
              placeholder="0, 05, 123"
              className="w-full min-w-0 rounded-md border border-indigo-300/60 bg-[#252a42] px-2.5 py-2 font-mono text-base font-bold text-white placeholder:text-slate-400 focus:border-white focus:outline-none"
            />
          </label>

          <label className="flex flex-1 items-center gap-1.5">
            <span className="text-xs font-bold text-white whitespace-nowrap">Monto:</span>
            <div className="relative flex w-full items-center">
              <span className="pointer-events-none absolute left-2 text-xs font-semibold text-slate-300">
                {currencyOverride}
              </span>
              <input
                type="number"
                step="1"
                min="1"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full min-w-0 rounded-md border border-indigo-300/60 bg-[#252a42] py-2 pl-9 pr-2 font-mono text-base font-bold text-white focus:border-white focus:outline-none tabular-nums"
              />
            </div>
          </label>

          <button
            type="submit"
            title="Agregar jugada (Enter)"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-emerald-500 text-white shadow hover:bg-emerald-400"
          >
            <Plus className="h-5 w-5" />
          </button>
        </form>

        {/* Filter Bar: Todos + Animalitos / Loterias / Tripleta + M / T / N + Date */}
        <div className="space-y-2 border-b border-white/10 bg-[#252940] px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-white">
              <input
                type="checkbox"
                checked={allOpenChecked}
                onChange={toggleAllOpen}
                className="h-4 w-4 accent-indigo-500"
              />
              Todos
            </label>

            <div className="flex items-center gap-1">
              {(
                [
                  {id: 'animalitos', label: 'Animalitos'},
                  {id: 'loterias', label: 'Loterías'},
                  {id: 'tripleta', label: 'Tripleta'},
                ] as {id: CenterMode; label: string}[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setCenterMode(m.id);
                    if (m.id !== 'loterias') setFilterProductId('all');
                  }}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                    centerMode === m.id
                      ? 'border-indigo-400 bg-indigo-500 text-white'
                      : 'border-indigo-400/50 bg-transparent text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-xs font-bold text-slate-100">
              {(['M', 'T', 'N'] as const).map((period) => (
                <label key={period} className="inline-flex cursor-pointer items-center gap-1">
                  <input
                    type="checkbox"
                    checked={periodChecks[period]}
                    onChange={() => togglePeriod(period)}
                    className="h-3.5 w-3.5 accent-indigo-500"
                  />
                  {period}
                </label>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {currentUser.role !== 'agencia' && (
                <select
                  value={selectedAgencyId}
                  onChange={(e) => setSelectedAgencyId(Number(e.target.value))}
                  className="max-w-[130px] rounded border border-white/15 bg-[#171a2b] px-1.5 py-1 text-[11px] font-semibold text-white"
                >
                  {agencies.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name}
                    </option>
                  ))}
                </select>
              )}
              <input
                type="date"
                value={drawDate}
                onChange={(e) => setDrawDate(e.target.value)}
                className="rounded border border-white/15 bg-[#171a2b] px-2 py-0.5 font-mono text-[11px] text-white"
              />
            </div>
          </div>

          {centerMode === 'loterias' && (
            <div className="flex flex-wrap gap-1 pt-1">
              <button
                type="button"
                onClick={() => setFilterProductId('all')}
                className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                  filterProductId === 'all'
                    ? 'bg-emerald-500 text-white'
                    : 'bg-[#171a2b] text-slate-300'
                }`}
              >
                Todas
              </button>
              {activeProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setFilterProductId(p.id)}
                  className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                    filterProductId === p.id
                      ? 'bg-emerald-500 text-white'
                      : 'bg-[#171a2b] text-slate-300'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}

          {centerMode === 'tripleta' && (
            <div className="rounded bg-indigo-950/70 px-2.5 py-1 text-[11px] text-indigo-200">
              Modo rápido: escribe 3 números separados por espacio en <strong>No.:</strong> (ej.{' '}
              <span className="font-mono">05 12 24</span>) y pulsa Enter.
            </div>
          )}
        </div>

        {/* Unified Checklist of Draws (Lottery + Draw Hour) */}
        <div className="max-h-[430px] flex-1 space-y-1 overflow-y-auto px-3 py-2.5">
          {visibleDrawOptions.map((opt) => {
            const checked = selectedDrawKeys.includes(opt.key) && !opt.closed;
            return (
              <label
                key={opt.key}
                className={`flex items-center justify-between rounded px-2 py-1 text-xs transition-colors ${
                  opt.closed
                    ? 'cursor-not-allowed text-slate-500 line-through opacity-60'
                    : checked
                    ? 'cursor-pointer bg-indigo-500/20 font-bold text-white'
                    : 'cursor-pointer font-semibold text-slate-200 hover:bg-white/[0.06]'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <input
                    type="checkbox"
                    disabled={opt.closed}
                    checked={checked}
                    onChange={() => toggleDrawKey(opt.key)}
                    className="h-4 w-4 accent-indigo-500"
                  />
                  <span className="truncate">
                    {opt.product.name} {formatDrawTime12h(opt.draw_time)}
                  </span>
                </span>
                <span className="ml-2 shrink-0 font-mono text-[11px] text-slate-400">
                  {opt.closed ? 'Cerrado' : `${opt.product.payout_multiplier}x`}
                </span>
              </label>
            );
          })}
        </div>

        {/* Bottom 4 Action Buttons: RESULTADOS | ANULA | PAGAR | TRAER */}
        <div className="grid grid-cols-4 gap-2 border-t border-white/10 bg-[#171a2b] p-2.5">
          <button
            type="button"
            onClick={() => (onOpenResultsTab ? onOpenResultsTab() : openActionModal('resultados'))}
            className="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#1d63b8] px-2 py-2.5 text-[11px] font-extrabold text-white transition-colors hover:bg-[#2473d3]"
          >
            <Trophy className="h-4 w-4" />
            RESULTADOS
          </button>
          <button
            type="button"
            onClick={() => openActionModal('anula')}
            className="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#2c334d] px-2 py-2.5 text-[11px] font-extrabold text-slate-200 transition-colors hover:bg-rose-600 hover:text-white"
          >
            <Ban className="h-4 w-4" />
            ANULA
          </button>
          <button
            type="button"
            onClick={() => openActionModal('pagar')}
            className="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#2c334d] px-2 py-2.5 text-[11px] font-extrabold text-slate-200 transition-colors hover:bg-emerald-600 hover:text-white"
          >
            <CheckCircle2 className="h-4 w-4" />
            PAGAR
          </button>
          <button
            type="button"
            onClick={() => openActionModal('traer')}
            className="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#1d63b8] px-2 py-2.5 text-[11px] font-extrabold text-white transition-colors hover:bg-[#2473d3]"
          >
            <Search className="h-4 w-4" />
            TRAER
          </button>
        </div>
      </section>

      {/* =====================================================================
          COLUMN 3: TICKET SLIP + GRADIENT TOTAL/JUGADAS BANNER + VENDER (F2)
          ===================================================================== */}
      <section className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#181c2c] lg:col-span-4">
        {/* Ticket Header */}
        <div className="flex items-center justify-between px-3.5 pt-3 pb-2">
          <div className="flex items-center gap-3">
            <span className="font-display text-sm font-extrabold tracking-wide text-indigo-400">
              TICKET
            </span>
            <select
              value={currencyOverride}
              onChange={(e) => setCurrencyOverride(e.target.value)}
              className="rounded border border-white/15 bg-[#121521] px-2 py-0.5 text-xs font-bold text-white"
            >
              <option value="Bs.">Bs.</option>
              <option value="$">$ USD</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            {lastSoldTicket && (
              <button
                type="button"
                onClick={() => onPrintTicket(lastSoldTicket)}
                title="Reimprimir último ticket (F8)"
                className="inline-flex items-center gap-1 rounded border border-white/15 bg-white/[0.06] px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/[0.12]"
              >
                <RotateCcw className="h-3 w-3" />
                F8
              </button>
            )}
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
        </div>

        {/* Gradient TOTAL / JUGADAS Banner */}
        <div className="mx-3 mb-2 flex items-center justify-between rounded-xl bg-gradient-to-r from-[#0e6ad3] via-[#0d8b98] to-[#12a571] px-4 py-3 text-white shadow">
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-white/90">TOTAL:</span>
            <span className="font-mono text-xl font-extrabold tabular-nums">
              {formatMoney(totalAmount, currencyOverride)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase text-white/90">JUGADAS:</span>
            <span className="rounded bg-black/25 px-2 py-0.5 font-mono text-sm font-extrabold tabular-nums">
              {plays.length}
            </span>
          </div>
        </div>

        {/* Ticket Plays Table Header */}
        <div className="grid grid-cols-12 border-y border-white/10 bg-[#141725] px-3 py-1.5 text-[11px] font-semibold text-slate-300">
          <div className="col-span-5">Jugada</div>
          <div className="col-span-4">Sorteo</div>
          <div className="col-span-3 text-right">Apuesta</div>
        </div>

        {/* Ticket Plays Rows */}
        <div className="min-h-[260px] max-h-[380px] flex-1 divide-y divide-white/[0.06] overflow-y-auto px-3">
          {plays.length === 0 ? (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center text-center text-xs text-slate-400">
              <p className="font-semibold text-slate-300">Ticket vacío</p>
              <p className="mt-1 max-w-[230px]">
                Marca uno o varios sorteos en el centro y haz clic en cualquier animalito o ingresa{' '}
                <span className="font-mono">No.</span> + Enter.
              </p>
            </div>
          ) : (
            plays.map((p) => (
              <div
                key={p.key}
                className="grid grid-cols-12 items-center gap-1 py-2 text-xs hover:bg-white/[0.03]"
              >
                <div className="col-span-5 min-w-0">
                  <div className="truncate font-bold text-white">
                    <span className="font-mono text-emerald-300">#{p.animal_number}</span>{' '}
                    {p.animal_name}
                  </div>
                </div>
                <div className="col-span-4 truncate text-[11px] text-slate-300">
                  {p.product_code} {formatDrawTime12h(p.draw_time)}
                </div>
                <div className="col-span-3 flex items-center justify-end gap-1.5 font-mono font-bold text-white tabular-nums">
                  <span>{p.amount.toFixed(2)}</span>
                  <button
                    type="button"
                    aria-label="Quitar jugada"
                    onClick={() => setPlays((prev) => prev.filter((x) => x.key !== p.key))}
                    className="rounded p-0.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Bottom Sell & Feedback Area */}
        <div className="space-y-2.5 border-t border-white/10 bg-[#121521] p-3">
          {feedback && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                feedback.type === 'error'
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                  : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-slate-300 tabular-nums">
            <span>Premio máximo posible:</span>
            <span className="font-mono font-bold text-emerald-300">
              {formatMoney(maxPotentialPrize, currencyOverride)}
            </span>
          </div>

          <button
            type="button"
            disabled={plays.length === 0 || selling}
            onClick={handleSellTicket}
            className="btn-emerald flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-400/30 px-4 py-3 text-sm font-extrabold text-white transition-all disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            {selling
              ? 'Registrando Ticket...'
              : printerSettings.auto_print === 1
              ? 'Vender e Imprimir (F2)'
              : 'Vender Ticket (F2)'}
          </button>
        </div>
      </section>

      {/* =====================================================================
          MODAL UNIFICADO PARA ANULA / PAGAR / TRAER / RESULTADOS
          ===================================================================== */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#1b1f30] p-5 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-bold text-white">
                {modalMode === 'anula' && 'Anular Ticket Pendiente'}
                {modalMode === 'pagar' && 'Verificar y Pagar Premio'}
                {modalMode === 'traer' && 'Traer / Repetir o Reimprimir Ticket'}
                {modalMode === 'resultados' && `Resultados (${drawDate})`}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {modalMode === 'resultados' ? (
              <div className="mt-4 max-h-[360px] space-y-2 overflow-y-auto text-xs">
                {todayDraws.length === 0 ? (
                  <p className="py-6 text-center text-slate-400">
                    No hay resultados publicados para {drawDate}.
                  </p>
                ) : (
                  todayDraws.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between rounded-lg border border-white/10 bg-[#121521] px-3 py-2"
                    >
                      <div>
                        <div className="font-bold text-white">{d.product_name}</div>
                        <div className="text-[11px] text-slate-400">
                          {formatDrawTime12h(d.draw_time)}
                        </div>
                      </div>
                      <div className="text-right font-mono font-bold text-emerald-300">
                        #{d.winning_number} {d.winning_animal}
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <>
                <form onSubmit={handleModalTicketSearch} className="mt-4 flex gap-2">
                  <input
                    type="text"
                    autoFocus
                    required
                    value={ticketQuery}
                    onChange={(e) => setTicketQuery(e.target.value)}
                    placeholder="Serial (TK-...) o PIN de 6 dígitos"
                    className="flex-1 rounded-lg border border-white/15 bg-[#121521] px-3 py-2 font-mono text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={modalBusy}
                    className="btn-emerald rounded-lg px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                  >
                    Buscar
                  </button>
                </form>

                {modalError && (
                  <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                    {modalError}
                  </div>
                )}

                {modalSuccess && (
                  <div className="mt-3 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-100">
                    {modalSuccess}
                  </div>
                )}

                {foundTicket && (
                  <div className="mt-4 space-y-3 rounded-lg border border-white/10 bg-[#121521] p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-white">{foundTicket.serial}</span>
                      <span className="font-bold text-emerald-300">
                        {STATUS_LABELS[foundTicket.status]}
                      </span>
                    </div>
                    <div className="text-slate-300">
                      {foundTicket.agency_name} · {foundTicket.items.length} jugadas ·{' '}
                      <strong className="font-mono text-white">
                        {formatMoney(foundTicket.total_amount, foundTicket.currency)}
                      </strong>
                    </div>

                    {foundTicket.total_prize > 0 && (
                      <div className="rounded-md border border-emerald-400/40 bg-emerald-500/15 p-2.5 text-emerald-100">
                        <div className="text-[11px] font-bold text-emerald-300">PREMIO</div>
                        <div className="font-mono text-base font-extrabold text-white tabular-nums">
                          {formatMoney(foundTicket.total_prize, foundTicket.currency)}
                        </div>
                      </div>
                    )}

                    {modalMode === 'anula' && foundTicket.status === 'pendiente' && (
                      <input
                        type="text"
                        value={voidReason}
                        onChange={(e) => setVoidReason(e.target.value)}
                        placeholder="Motivo de anulación"
                        className="w-full rounded border border-white/15 bg-[#1b1f30] px-2.5 py-1.5 text-xs text-white"
                      />
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onPrintTicket(foundTicket)}
                        className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 font-semibold text-slate-200 hover:bg-white/[0.12]"
                      >
                        Reimprimir
                      </button>

                      {modalMode === 'traer' && (
                        <button
                          type="button"
                          onClick={handleModalCloneToSlip}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#1d63b8] px-3 py-1.5 font-bold text-white hover:bg-[#2473d3]"
                        >
                          <CopyPlus className="h-3.5 w-3.5" />
                          Cargar al Ticket
                        </button>
                      )}

                      {modalMode === 'pagar' && foundTicket.status === 'premiado' && (
                        <button
                          type="button"
                          disabled={modalBusy}
                          onClick={handleModalPay}
                          className="btn-emerald inline-flex items-center gap-1 rounded-lg px-3.5 py-1.5 font-bold text-white"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Pagar Premio
                        </button>
                      )}

                      {modalMode === 'anula' && foundTicket.status === 'pendiente' && (
                        <button
                          type="button"
                          disabled={modalBusy}
                          onClick={handleModalVoid}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3.5 py-1.5 font-bold text-white hover:bg-rose-500"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Confirmar Anulación
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
