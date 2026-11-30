import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Ban,
  CheckCircle2,
  Download,
  Eye,
  Printer,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {api} from '../lib/api';
import {
  DEFAULT_EFFECTIVE_PERMISSIONS,
  ROLE_LABELS,
  STATUS_LABELS,
  formatDrawTime12h,
  formatMoney,
  getLocalTodayISO,
  type EffectivePermissions,
  type HierarchyNode,
  type PrinterSettings,
  type SalesReportResponse,
  type Ticket,
  type TicketStatus,
} from '../shared/animalitos';
import {ThermalReceipt} from './ThermalReceipt';

type ReportTab =
  | 'ventas'
  | 'vendidos'
  | 'pendiente'
  | 'premiado'
  | 'pagado'
  | 'anulado';

interface TicketsAndReportsPanelProps {
  mode?: 'banca' | 'taquilla';
  permissions?: EffectivePermissions;
  printerSettings: PrinterSettings;
  onPrintTicket: (ticket: Ticket) => void;
  refreshSignal: number;
}

const STATUS_TEXT_COLOR: Record<TicketStatus, string> = {
  pendiente: 'text-amber-300 font-semibold',
  premiado: 'text-emerald-300 font-bold',
  pagado: 'text-sky-300 font-semibold',
  no_premiado: 'text-slate-400',
  anulado: 'text-rose-400 font-semibold',
};

export const TicketsAndReportsPanel: React.FC<TicketsAndReportsPanelProps> = ({
  mode = 'banca',
  permissions = DEFAULT_EFFECTIVE_PERMISSIONS,
  printerSettings,
  onPrintTicket,
  refreshSignal,
}) => {
  const [activeTab, setActiveTab] = useState<ReportTab>(
    mode === 'taquilla' ? 'vendidos' : 'ventas'
  );
  const [fromDate, setFromDate] = useState(getLocalTodayISO());
  const [toDate, setToDate] = useState(getLocalTodayISO());
  const [search, setSearch] = useState('');
  const [report, setReport] = useState<SalesReportResponse | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const [nodes, setNodes] = useState<HierarchyNode[]>([]);
  const [reportLevelFilter, setReportLevelFilter] = useState<'all' | 'banca' | 'listero' | 'agencia'>('all');
  const [reportBancaId, setReportBancaId] = useState<string>('all');
  const [reportListeroId, setReportListeroId] = useState<string>('all');
  const [reportAgenciaId, setReportAgenciaId] = useState<string>('all');

  useEffect(() => {
    api.getHierarchy().then((res) => setNodes(res.nodes || [])).catch(() => {});
  }, []);

  const isInSubtree = (targetId: number, rootId: number): boolean => {
    if (targetId === rootId) return true;
    let curr = nodes.find((n) => n.id === targetId)?.parent_id ?? null;
    const visited = new Set<number>();
    while (curr !== null && !visited.has(curr)) {
      if (curr === rootId) return true;
      visited.add(curr);
      curr = nodes.find((n) => n.id === curr)?.parent_id ?? null;
    }
    return false;
  };

  const reportBancasOptions = useMemo(() => nodes.filter((n) => n.role === 'banca'), [nodes]);

  const reportListerosOptions = useMemo(() => {
    return nodes.filter((n) => {
      if (n.role !== 'listero') return false;
      if (reportBancaId === 'all') return true;
      return isInSubtree(n.id, Number(reportBancaId));
    });
  }, [nodes, reportBancaId]);

  const reportAgenciasOptions = useMemo(() => {
    return nodes.filter((n) => {
      if (n.role !== 'agencia') return false;
      if (reportListeroId !== 'all') {
        return isInSubtree(n.id, Number(reportListeroId));
      }
      if (reportBancaId !== 'all') {
        return isInSubtree(n.id, Number(reportBancaId));
      }
      return true;
    });
  }, [nodes, reportBancaId, reportListeroId]);

  const filteredReport = useMemo(() => {
    if (!report) return null;
    let rootId: number | null = null;
    if (reportAgenciaId !== 'all') rootId = Number(reportAgenciaId);
    else if (reportListeroId !== 'all') rootId = Number(reportListeroId);
    else if (reportBancaId !== 'all') rootId = Number(reportBancaId);

    const filteredByNode = report.by_node.filter((row) => {
      if (rootId !== null) {
        if (!isInSubtree(row.node_id, rootId)) return false;
      }
      if (reportLevelFilter !== 'all' && row.role !== reportLevelFilter) {
        return false;
      }
      return true;
    });

    const summary = {
      tickets_sold: filteredByNode.reduce((acc, r) => acc + r.tickets_sold, 0),
      tickets_pending: filteredByNode.reduce((acc, r) => acc + r.tickets_pending, 0),
      tickets_won: filteredByNode.reduce((acc, r) => acc + r.tickets_won, 0),
      tickets_paid: filteredByNode.reduce((acc, r) => acc + r.tickets_paid, 0),
      tickets_voided: filteredByNode.reduce((acc, r) => acc + r.tickets_voided, 0),
      gross_sales: filteredByNode.reduce((acc, r) => acc + r.gross_sales, 0),
      total_commission: filteredByNode.reduce((acc, r) => acc + r.commission_amount, 0),
      prizes_generated: filteredByNode.reduce((acc, r) => acc + r.prizes_generated, 0),
      prizes_paid: filteredByNode.reduce((acc, r) => acc + r.prizes_paid, 0),
      prizes_unpaid: filteredByNode.reduce((acc, r) => acc + r.prizes_unpaid, 0),
      net_profit: filteredByNode.reduce((acc, r) => acc + r.net_balance, 0),
    };

    return {
      ...report,
      summary,
      by_node: filteredByNode,
    };
  }, [report, reportLevelFilter, reportBancaId, reportListeroId, reportAgenciaId, nodes]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === 'ventas') {
        const res = await api.getReports(fromDate, toDate);
        setReport(res);
      } else {
        const res = await api.getTickets({
          status: activeTab,
          from: fromDate,
          to: toDate,
          search: search.trim() || undefined,
        });
        setTickets(res.tickets);
      }
    } finally {
      setLoading(false);
    }
  }, [activeTab, fromDate, toDate, search]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshSignal]);

  const setPresetRange = (daysBack: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - daysBack);
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (daysBack === 1) {
      const y = fmt(start);
      setFromDate(y);
      setToDate(y);
    } else {
      setFromDate(fmt(start));
      setToDate(fmt(end));
    }
  };

  const handlePayTicket = async (ticket: Ticket) => {
    setActionMsg(null);
    try {
      const res = await api.payTicket(ticket.id);
      setSelectedTicket(res.ticket);
      setActionMsg(
        `Ticket ${ticket.serial} pagado por ${formatMoney(res.ticket.total_prize, res.ticket.currency)}.`
      );
      await loadData();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Error al pagar ticket.');
    }
  };

  const handleVoidTicket = async (ticket: Ticket) => {
    setActionMsg(null);
    try {
      const res = await api.voidTicket(ticket.id, 'Anulado desde reporte');
      setSelectedTicket(res.ticket);
      setActionMsg(`Ticket ${ticket.serial} anulado correctamente.`);
      await loadData();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'No se pudo anular el ticket.');
    }
  };

  const exportCsv = () => {
    if (!filteredReport || !permissions.rep_exportar_csv) return;
    const headers = [
      'Codigo',
      'Nombre',
      'Nivel',
      'Comision_%',
      'Tickets_Vendidos',
      'Pendientes',
      'Premiados',
      'Pagados',
      'Ventas_Brutas',
      ...(permissions.rep_ver_comisiones ? ['Comision_Monto'] : []),
      'Premios_Generados',
      'Premios_Pagados',
      'Premios_Por_Pagar',
      ...(permissions.rep_ver_utilidad ? ['Balance_Neto'] : []),
    ];
    const rows = filteredReport.by_node.map((r) => [
      r.code,
      `"${r.name.replace(/"/g, '""')}"`,
      ROLE_LABELS[r.role],
      r.commission_pct,
      r.tickets_sold,
      r.tickets_pending,
      r.tickets_won,
      r.tickets_paid,
      r.gross_sales.toFixed(2),
      ...(permissions.rep_ver_comisiones ? [r.commission_amount.toFixed(2)] : []),
      r.prizes_generated.toFixed(2),
      r.prizes_paid.toFixed(2),
      r.prizes_unpaid.toFixed(2),
      ...(permissions.rep_ver_utilidad ? [r.net_balance.toFixed(2)] : []),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-ventas-${fromDate}-a-${toDate}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const tabs: {id: ReportTab; label: string}[] = [
    {id: 'ventas', label: mode === 'taquilla' ? 'Cuadre de Caja' : 'Reporte de Ventas'},
    {id: 'vendidos', label: 'Tickets Vendidos'},
    {id: 'premiado', label: 'Tickets Premiados'},
    {id: 'pendiente', label: 'Tickets Pendientes'},
    {id: 'pagado', label: 'Tickets Pagados'},
    {id: 'anulado', label: 'Anulados'},
  ];

  return (
    <div className="space-y-6">
      {/* Header & Date Filter Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            {mode === 'taquilla'
              ? 'Mis Tickets y Cuadre de Caja'
              : 'Reportes de Venta y Control de Tickets'}
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            {mode === 'taquilla'
              ? 'Consulta tus tickets vendidos, premiados por pagar, pendientes, pagados y el balance diario de esta taquilla.'
              : 'Consulta consolidada por Superbanca, Banca, Listeros y Agencias · Filtrable por estado y rango de fechas.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#141e28] p-1">
            <button
              type="button"
              onClick={() => setPresetRange(0)}
              className="rounded-md px-2.5 py-1 text-xs font-semibold text-slate-300 transition-colors hover:bg-[#283645] hover:text-white"
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={() => setPresetRange(1)}
              className="rounded-md px-2.5 py-1 text-xs font-semibold text-slate-300 transition-colors hover:bg-[#283645] hover:text-white"
            >
              Ayer
            </button>
            <button
              type="button"
              onClick={() => setPresetRange(6)}
              className="rounded-md px-2.5 py-1 text-xs font-semibold text-slate-300 transition-colors hover:bg-[#283645] hover:text-white"
            >
              7 días
            </button>
          </div>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#0b131b] px-2.5 py-1.5 font-mono text-xs text-white focus:border-emerald-400 focus:outline-none"
          />
          <span className="text-xs text-slate-400">a</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#0b131b] px-2.5 py-1.5 font-mono text-xs text-white focus:border-emerald-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.12] hover:text-white whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </div>

      {/* Segmented Report Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/10 bg-[#141e28] p-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-[#283645] text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'ventas' && report && permissions.rep_exportar_csv && (
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/[0.12] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
        )}

        {activeTab !== 'ventas' && (
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar serial, PIN o agencia..."
              className="w-full rounded-lg border border-white/15 bg-[#0b131b] py-1.5 pr-3 pl-8 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>
        )}
      </div>

      {actionMsg && (
        <div className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-4 py-2.5 text-xs font-medium text-emerald-100">
          {actionMsg}
        </div>
      )}

      {/* TAB 1: SALES REPORT */}
      {activeTab === 'ventas' && report && filteredReport && (
        <div className="space-y-6">
          {/* Cascading Hierarchy Filters for Reports */}
          {mode === 'banca' && (
            <div className="glass-surface flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-300">Nivel/Vista:</span>
                <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#141e28] p-0.5 text-xs">
                  {(
                    [
                      {id: 'all', label: 'Toda la Red'},
                      {id: 'banca', label: 'Solo Bancas'},
                      {id: 'listero', label: 'Solo Listeros'},
                      {id: 'agencia', label: 'Solo Agencias'},
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setReportLevelFilter(tab.id)}
                      className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                        reportLevelFilter === tab.id
                          ? 'bg-[#283645] text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <select
                  value={reportBancaId}
                  onChange={(e) => {
                    setReportBancaId(e.target.value);
                    setReportListeroId('all');
                    setReportAgenciaId('all');
                  }}
                  className="rounded-lg border border-white/15 bg-[#0b131b] px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                >
                  <option value="all">Todas las Bancas</option>
                  {reportBancasOptions.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      Banca: {b.name} ({b.code})
                    </option>
                  ))}
                </select>

                <select
                  value={reportListeroId}
                  onChange={(e) => {
                    setReportListeroId(e.target.value);
                    setReportAgenciaId('all');
                  }}
                  className="rounded-lg border border-white/15 bg-[#0b131b] px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                >
                  <option value="all">Todos los Listeros</option>
                  {reportListerosOptions.map((l) => (
                    <option key={l.id} value={String(l.id)}>
                      Listero: {l.name} ({l.code})
                    </option>
                  ))}
                </select>

                <select
                  value={reportAgenciaId}
                  onChange={(e) => setReportAgenciaId(e.target.value)}
                  className="rounded-lg border border-white/15 bg-[#0b131b] px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                >
                  <option value="all">Todas las Agencias</option>
                  {reportAgenciasOptions.map((a) => (
                    <option key={a.id} value={String(a.id)}>
                      Agencia: {a.name} ({a.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="text-xs text-slate-400 tabular-nums">
                Mostrando {filteredReport.by_node.length} registros consolidados
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
            <div className="kpi-glow rounded-xl border border-white/10 p-4">
              <div className="text-xs text-slate-300">Ventas Brutas</div>
              <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                {formatMoney(filteredReport.summary.gross_sales)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                {filteredReport.summary.tickets_sold} tickets vendidos
              </div>
            </div>
            {permissions.rep_ver_comisiones && (
              <div className="kpi-glow rounded-xl border border-white/10 p-4">
                <div className="text-xs text-slate-300">Comisiones</div>
                <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                  {formatMoney(filteredReport.summary.total_commission)}
                </div>
                <div className="mt-1 text-[11px] text-slate-400">Comisión de red</div>
              </div>
            )}
            <div className="kpi-glow rounded-xl border border-white/10 p-4">
              <div className="text-xs text-slate-300">Premios Generados</div>
              <div className="mt-1 font-mono text-lg font-bold text-amber-300 tabular-nums">
                {formatMoney(filteredReport.summary.prizes_generated)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                {filteredReport.summary.tickets_won} tickets ganadores
              </div>
            </div>
            <div className="kpi-glow rounded-xl border border-white/10 p-4">
              <div className="text-xs text-slate-300">Premios Pagados</div>
              <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                {formatMoney(filteredReport.summary.prizes_paid)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                {filteredReport.summary.tickets_paid} pagados
              </div>
            </div>
            <div className="kpi-glow rounded-xl border border-white/10 p-4">
              <div className="text-xs text-slate-300">Premios Por Pagar</div>
              <div className="mt-1 font-mono text-lg font-bold text-rose-400 tabular-nums">
                {formatMoney(filteredReport.summary.prizes_unpaid)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                {filteredReport.summary.tickets_pending} pendientes de sorteo
              </div>
            </div>
            {permissions.rep_ver_utilidad && (
              <div className="kpi-glow rounded-xl border border-white/10 p-4">
                <div className="text-xs text-slate-300">Utilidad Neta</div>
                <div
                  className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                    filteredReport.summary.net_profit >= 0 ? 'text-emerald-300' : 'text-rose-400'
                  }`}
                >
                  {formatMoney(filteredReport.summary.net_profit)}
                </div>
                <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                  {filteredReport.summary.tickets_voided} anulados
                </div>
              </div>
            )}
          </div>

          {/* Breakdown by Hierarchy (Banca / Admin only) */}
          {mode === 'banca' && (
            <div className="space-y-2">
              <h3 className="font-display text-sm font-bold text-white">
                Consolidado por Estructura (Superbanca · Bancas · Listeros · Agencias)
              </h3>
              <div className="glass-surface overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 bg-white/[0.04] font-semibold text-slate-300">
                    <tr>
                      <th className="px-4 py-3.5">Cuenta / Nivel</th>
                      <th className="px-4 py-3.5 text-right">Vendidos</th>
                      <th className="px-4 py-3.5 text-right">Pend.</th>
                      <th className="px-4 py-3.5 text-right">Prem.</th>
                      <th className="px-4 py-3.5 text-right">Pagados</th>
                      <th className="px-4 py-3.5 text-right">Venta Bruta</th>
                      {permissions.rep_ver_comisiones && (
                        <th className="px-4 py-3.5 text-right">Comisión</th>
                      )}
                      <th className="px-4 py-3.5 text-right">Premios</th>
                      {permissions.rep_ver_utilidad && (
                        <th className="px-4 py-3.5 text-right">Balance Neto</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.08] font-mono tabular-nums">
                    {filteredReport.by_node.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7 + (permissions.rep_ver_comisiones ? 1 : 0) + (permissions.rep_ver_utilidad ? 1 : 0)}
                          className="px-4 py-8 text-center text-slate-400 font-sans"
                        >
                          No hay registros para la jerarquía seleccionada.
                        </td>
                      </tr>
                    ) : (
                      filteredReport.by_node.map((row) => (
                        <tr key={row.node_id} className="transition-colors hover:bg-white/[0.03]">
                          <td className="px-4 py-3.5 font-sans">
                            <div className="font-semibold text-white">{row.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {row.code} · {ROLE_LABELS[row.role]} ({row.commission_pct}%)
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-right text-slate-200">{row.tickets_sold}</td>
                          <td className="px-4 py-3.5 text-right text-amber-300">
                            {row.tickets_pending}
                          </td>
                          <td className="px-4 py-3.5 text-right text-emerald-300">
                            {row.tickets_won}
                          </td>
                          <td className="px-4 py-3.5 text-right text-slate-200">{row.tickets_paid}</td>
                          <td className="px-4 py-3.5 text-right font-semibold text-white">
                            {formatMoney(row.gross_sales)}
                          </td>
                          {permissions.rep_ver_comisiones && (
                            <td className="px-4 py-3.5 text-right text-slate-300">
                              {formatMoney(row.commission_amount)}
                            </td>
                          )}
                          <td className="px-4 py-3.5 text-right text-amber-300">
                            {formatMoney(row.prizes_generated)}
                          </td>
                          {permissions.rep_ver_utilidad && (
                            <td
                              className={`px-4 py-3.5 text-right font-bold ${
                                row.net_balance >= 0 ? 'text-emerald-300' : 'text-rose-400'
                              }`}
                            >
                              {formatMoney(row.net_balance)}
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Breakdown by Product */}
          <div className="space-y-2">
            <h3 className="font-display text-sm font-bold text-white">
              Ventas y Premios por Producto de Animalitos
            </h3>
            <div className="glass-surface overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 bg-white/[0.04] font-semibold text-slate-300">
                  <tr>
                    <th className="px-4 py-3.5">Producto</th>
                    <th className="px-4 py-3.5 text-right">Jugadas</th>
                    <th className="px-4 py-3.5 text-right">Total Jugado</th>
                    <th className="px-4 py-3.5 text-right">Premios</th>
                    <th className="px-4 py-3.5 text-right">Saldo Producto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.08] font-mono tabular-nums">
                  {filteredReport.by_product.map((p) => (
                    <tr key={p.product_id} className="transition-colors hover:bg-white/[0.03]">
                      <td className="px-4 py-3.5 font-sans font-semibold text-white">
                        {p.name}{' '}
                        <span className="font-mono text-[11px] font-normal text-slate-400">
                          ({p.code})
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right text-slate-200">{p.plays_count}</td>
                      <td className="px-4 py-3.5 text-right font-semibold text-white">
                        {formatMoney(p.gross_sales)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-amber-300">
                        {formatMoney(p.prizes_generated)}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-bold ${
                          p.net_balance >= 0 ? 'text-emerald-300' : 'text-rose-400'
                        }`}
                      >
                        {formatMoney(p.net_balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TABS 2-6: TICKET LISTS */}
      {activeTab !== 'ventas' && (
        <div className="glass-surface overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-white/[0.04] font-semibold text-slate-300">
              <tr>
                <th className="px-4 py-3.5">Serial / PIN</th>
                <th className="px-4 py-3.5">Fecha / Agencia</th>
                <th className="px-4 py-3.5">Resumen Jugadas</th>
                <th className="px-4 py-3.5 text-right">Apostado</th>
                <th className="px-4 py-3.5 text-right">Premio</th>
                <th className="px-4 py-3.5">Estado</th>
                <th className="px-4 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.08]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    Consultando tickets...
                  </td>
                </tr>
              ) : tickets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                    No se encontraron tickets en esta categoría para las fechas seleccionadas.
                  </td>
                </tr>
              ) : (
                tickets.map((t) => (
                  <tr key={t.id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-4 py-3.5 font-mono tabular-nums">
                      <div className="font-bold text-white">{t.serial}</div>
                      <div className="text-[11px] text-slate-400">PIN {t.verification_code}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-white">{t.agency_name}</div>
                      <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {t.created_at.slice(0, 16)}
                      </div>
                    </td>
                    <td className="max-w-xs px-4 py-3.5 text-slate-300">
                      <div className="truncate">
                        {t.items.length} jugada{t.items.length === 1 ? '' : 's'}:{' '}
                        {t.items
                          .slice(0, 3)
                          .map(
                            (i) =>
                              `${i.product_code} #${i.animal_number} (${formatDrawTime12h(i.draw_time)})`
                          )
                          .join(', ')}
                        {t.items.length > 3 ? ` +${t.items.length - 3}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-white tabular-nums">
                      {formatMoney(t.total_amount, t.currency)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold text-emerald-300 tabular-nums">
                      {t.total_prize > 0 ? formatMoney(t.total_prize, t.currency) : '—'}
                    </td>
                    <td className={`px-4 py-3.5 ${STATUS_TEXT_COLOR[t.status]}`}>
                      <div>{STATUS_LABELS[t.status]}</div>
                      {t.paid_at && (
                        <div className="font-mono text-[10px] font-normal text-slate-400">
                          {t.paid_at.slice(0, 16)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedTicket(t)}
                          className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/[0.06] px-2.5 py-1 font-medium text-slate-200 transition-colors hover:bg-white/[0.12] hover:text-white"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Ver
                        </button>
                        <button
                          type="button"
                          onClick={() => onPrintTicket(t)}
                          className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/[0.06] px-2.5 py-1 font-medium text-slate-200 transition-colors hover:bg-white/[0.12] hover:text-white"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Imprimir
                        </button>
                        {t.status === 'premiado' && permissions.act_pagar_ticket && (
                          <button
                            type="button"
                            onClick={() => handlePayTicket(t)}
                            className="btn-emerald inline-flex items-center gap-1 rounded-md border border-emerald-400/30 px-2.5 py-1 font-semibold text-white whitespace-nowrap"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Pagar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Ticket Detail & Thermal Receipt Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="glass-surface max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-white/15 p-6 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  Detalle de Ticket ·{' '}
                  <span className="font-mono text-emerald-300">{selectedTicket.serial}</span>
                </h3>
                <p className="text-xs text-slate-400">
                  {selectedTicket.agency_name} · {STATUS_LABELS[selectedTicket.status]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-300">Jugadas registradas</div>
                <div className="divide-y divide-white/[0.08] rounded-lg border border-white/10 bg-[#0b131b]">
                  {selectedTicket.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-white">
                          #{item.animal_number} {item.animal_name}
                          {item.is_winner === 1 && (
                            <span className="ml-1.5 font-bold text-emerald-400">GANADOR</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {item.product_name} · {formatDrawTime12h(item.draw_time)} ·{' '}
                          {item.draw_date}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="font-semibold text-white">
                          {formatMoney(item.amount, selectedTicket.currency)}
                        </div>
                        {item.prize_amount > 0 && (
                          <div className="text-[11px] font-bold text-emerald-300">
                            +{formatMoney(item.prize_amount, selectedTicket.currency)}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => onPrintTicket(selectedTicket)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.08] px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/[0.15]"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Reimprimir ({printerSettings.paper_width})
                  </button>
                  {selectedTicket.status === 'premiado' && permissions.act_pagar_ticket && (
                    <button
                      type="button"
                      onClick={() => handlePayTicket(selectedTicket)}
                      className="btn-emerald inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirmar Pago de Premio
                    </button>
                  )}
                  {selectedTicket.status === 'pendiente' && permissions.act_anular_ticket && (
                    <button
                      type="button"
                      onClick={() => handleVoidTicket(selectedTicket)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Anular Ticket
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#0b131b] p-4">
                <ThermalReceipt ticket={selectedTicket} settings={printerSettings} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
