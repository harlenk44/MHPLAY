using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;

namespace MHplayTaquilla
{
    public class HierarchyNode
    {
        public int id { get; set; }
        public string code { get; set; }
        public string name { get; set; }
        public string role { get; set; }
        public int? parent_id { get; set; }
        public string parent_name { get; set; }
        public string username { get; set; }
        public double commission_pct { get; set; }
        public double max_bet_limit { get; set; }
        public int active { get; set; }
        public string created_at { get; set; }
    }

    public class AnimalitoEntry
    {
        public string number { get; set; }
        public string name { get; set; }
    }

    public class LotteryProduct
    {
        public int id { get; set; }
        public string code { get; set; }
        public string name { get; set; }
        public double payout_multiplier { get; set; }
        public string animal_set { get; set; }
        public List<AnimalitoEntry> animals { get; set; }
        public List<string> draw_times { get; set; }
        public int close_minutes_before { get; set; }
        public double min_bet { get; set; }
        public double max_bet { get; set; }
        public string currency { get; set; }
        public int active { get; set; }
        public int is_default { get; set; }

        public LotteryProduct()
        {
            animals = new List<AnimalitoEntry>();
            draw_times = new List<string>();
            currency = "Bs.";
        }
    }

    public class TicketItem
    {
        public int id { get; set; }
        public int ticket_id { get; set; }
        public int product_id { get; set; }
        public string product_name { get; set; }
        public string product_code { get; set; }
        public string draw_date { get; set; }
        public string draw_time { get; set; }
        public string animal_number { get; set; }
        public string animal_name { get; set; }
        public double amount { get; set; }
        public double payout_multiplier { get; set; }
        public double potential_prize { get; set; }
        public int is_winner { get; set; }
        public double prize_amount { get; set; }
        public int evaluated { get; set; }
    }

    public class Ticket
    {
        public int id { get; set; }
        public string serial { get; set; }
        public string verification_code { get; set; }
        public int agency_id { get; set; }
        public string agency_name { get; set; }
        public string agency_code { get; set; }
        public int? listero_id { get; set; }
        public int? banca_id { get; set; }
        public int sold_by_user_id { get; set; }
        public string sold_by_name { get; set; }
        public string currency { get; set; }
        public double total_amount { get; set; }
        public double total_prize { get; set; }
        public string status { get; set; }
        public string paid_at { get; set; }
        public string paid_by_name { get; set; }
        public string voided_at { get; set; }
        public string void_reason { get; set; }
        public string created_at { get; set; }
        public List<TicketItem> items { get; set; }

        public Ticket()
        {
            items = new List<TicketItem>();
            currency = "Bs.";
        }
    }

    public class DrawResult
    {
        public int id { get; set; }
        public int product_id { get; set; }
        public string product_name { get; set; }
        public string product_code { get; set; }
        public string draw_date { get; set; }
        public string draw_time { get; set; }
        public string winning_number { get; set; }
        public string winning_animal { get; set; }
        public int winning_tickets_count { get; set; }
        public double total_payout { get; set; }
        public string published_by_name { get; set; }
        public string created_at { get; set; }
    }

    public class ServerPrinterSettings
    {
        public int node_id { get; set; }
        public string paper_width { get; set; }
        public string header_title { get; set; }
        public string header_subtitle { get; set; }
        public string footer_note { get; set; }
        public int auto_print { get; set; }
        public int show_qr { get; set; }
        public int copies { get; set; }

        public ServerPrinterSettings()
        {
            paper_width = "58mm";
            header_title = "MHPLAY TAQUILLA";
            header_subtitle = "Taquilla Oficial de Animalitos";
            footer_note = "Conserve su ticket. Valido por 3 dias.";
            auto_print = 1;
            show_qr = 1;
            copies = 1;
        }
    }

    public class ReportSummary
    {
        public int tickets_sold { get; set; }
        public int tickets_pending { get; set; }
        public int tickets_won { get; set; }
        public int tickets_paid { get; set; }
        public int tickets_voided { get; set; }
        public double gross_sales { get; set; }
        public double total_commission { get; set; }
        public double prizes_generated { get; set; }
        public double prizes_paid { get; set; }
        public double prizes_unpaid { get; set; }
        public double net_profit { get; set; }
    }

    public class SalesReportResponse
    {
        public string from { get; set; }
        public string to { get; set; }
        public ReportSummary summary { get; set; }
    }

    public class TopeJugada
    {
        public int id { get; set; }
        public int? nodo_id { get; set; }
        public string nodo_nombre { get; set; }
        public string nodo_rol { get; set; }
        public int? producto_id { get; set; }
        public string producto_nombre { get; set; }
        public string numero_animal { get; set; }
        public double monto_maximo { get; set; }
        public bool activo { get; set; }
    }

    public class DraftPlay
    {
        public string Key { get; set; }
        public int ProductId { get; set; }
        public string ProductName { get; set; }
        public string ProductCode { get; set; }
        public string DrawDate { get; set; }
        public string DrawTime { get; set; }
        public string AnimalNumber { get; set; }
        public string AnimalName { get; set; }
        public double Amount { get; set; }
        public double PayoutMultiplier { get; set; }
        public string Currency { get; set; }
    }

    public class LocalConfig
    {
        public const string DefaultSupabaseUrl = "https://gfyklenmryccqyfgxqxq.supabase.co";
        public const string DefaultSupabaseKey = "sb_publishable_rVQ51cVdyeaNUjvikCSutA_R4cv1Nnu";

        public string ServerUrl { get; set; }
        public string SupabaseApiKey { get; set; }
        public string PrinterName { get; set; }
        public bool UseRawEscPos { get; set; }
        public string LastUsername { get; set; }

        public LocalConfig()
        {
            ServerUrl = DefaultSupabaseUrl;
            SupabaseApiKey = DefaultSupabaseKey;
            PrinterName = "";
            UseRawEscPos = true;
            LastUsername = "";
        }

        private static string ConfigPath
        {
            get { return Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "mhplay-config.ini"); }
        }

        public static LocalConfig Load()
        {
            var cfg = new LocalConfig();
            try
            {
                if (!File.Exists(ConfigPath)) return cfg;
                foreach (var rawLine in File.ReadAllLines(ConfigPath))
                {
                    var line = rawLine.Trim();
                    if (string.IsNullOrEmpty(line) || line.StartsWith("#") || line.StartsWith(";"))
                        continue;
                    int eq = line.IndexOf('=');
                    if (eq <= 0) continue;
                    string key = line.Substring(0, eq).Trim();
                    string val = line.Substring(eq + 1).Trim();
                    if (key.Equals("ServerUrl", StringComparison.OrdinalIgnoreCase) && !string.IsNullOrEmpty(val))
                        cfg.ServerUrl = val.TrimEnd('/');
                    else if (key.Equals("SupabaseApiKey", StringComparison.OrdinalIgnoreCase) && !string.IsNullOrEmpty(val))
                        cfg.SupabaseApiKey = val;
                    else if (key.Equals("PrinterName", StringComparison.OrdinalIgnoreCase))
                        cfg.PrinterName = val;
                    else if (key.Equals("UseRawEscPos", StringComparison.OrdinalIgnoreCase))
                        cfg.UseRawEscPos = !val.Equals("false", StringComparison.OrdinalIgnoreCase) && val != "0";
                    else if (key.Equals("LastUsername", StringComparison.OrdinalIgnoreCase))
                        cfg.LastUsername = val;
                }
            }
            catch
            {
                // Ignore read errors, use defaults
            }
            return cfg;
        }

        public void Save()
        {
            try
            {
                var lines = new[]
                {
                    "# Configuracion local de MHplay Taquilla (.NET Framework 4.x - Conexion Directa Supabase)",
                    "ServerUrl=" + (ServerUrl ?? DefaultSupabaseUrl).Trim().TrimEnd('/'),
                    "SupabaseApiKey=" + (string.IsNullOrEmpty(SupabaseApiKey) ? DefaultSupabaseKey : SupabaseApiKey),
                    "PrinterName=" + (PrinterName ?? ""),
                    "UseRawEscPos=" + (UseRawEscPos ? "true" : "false"),
                    "LastUsername=" + (LastUsername ?? "")
                };
                File.WriteAllLines(ConfigPath, lines);
            }
            catch
            {
                // Ignore write errors in read-only directories
            }
        }
    }

    public static class FormatHelpers
    {
        private static readonly CultureInfo EsCulture = CultureInfo.GetCultureInfo("es-VE");

        public static string FormatMoney(double amount, string currency)
        {
            string curr = string.IsNullOrWhiteSpace(currency) ? "Bs." : currency;
            return curr + " " + amount.ToString("N2", EsCulture);
        }

        public static string FormatDrawTime12h(string time24)
        {
            if (string.IsNullOrWhiteSpace(time24)) return "";
            var parts = time24.Split(':');
            if (parts.Length != 2) return time24;
            int h;
            if (!int.TryParse(parts[0], out h)) return time24;
            string suffix = h >= 12 ? "PM" : "AM";
            int h12 = h % 12 == 0 ? 12 : h % 12;
            return string.Format("{0}:{1} {2}", h12, parts[1], suffix);
        }

        public static bool IsTripleSet(string animalSet)
        {
            return string.Equals(animalSet, "triple_1000", StringComparison.OrdinalIgnoreCase);
        }

        public static bool IsValidTriple3Digits(string value)
        {
            if (string.IsNullOrEmpty(value) || value.Length != 3) return false;
            for (int i = 0; i < 3; i++)
            {
                if (value[i] < '0' || value[i] > '9') return false;
            }
            return true;
        }

        public static string NormalizeAnimalNumber(string raw)
        {
            if (raw == null) return "";
            string trimmed = raw.Trim();
            if (trimmed == "0" || trimmed == "00") return trimmed;
            int parsed;
            if (!int.TryParse(trimmed, out parsed) || parsed < 0) return trimmed;
            if (parsed == 0) return "0";
            return parsed < 10 ? "0" + parsed.ToString() : parsed.ToString();
        }

        public static string NormalizeTripleNumber(string raw)
        {
            if (raw == null) return "";
            string trimmed = raw.Trim();
            if (trimmed.Length == 0 || trimmed.Length > 3) return trimmed;
            for (int i = 0; i < trimmed.Length; i++)
            {
                if (trimmed[i] < '0' || trimmed[i] > '9') return trimmed;
            }
            int parsed;
            if (!int.TryParse(trimmed, out parsed) || parsed < 0 || parsed > 999) return trimmed;
            return parsed.ToString("000");
        }

        public static string NormalizePlayNumber(string raw, string animalSet)
        {
            return IsTripleSet(animalSet) ? NormalizeTripleNumber(raw) : NormalizeAnimalNumber(raw);
        }

        public static string StatusLabel(string status)
        {
            switch (status)
            {
                case "pendiente": return "Pendiente";
                case "premiado": return "Premiado";
                case "pagado": return "Pagado";
                case "no_premiado": return "No premiado";
                case "anulado": return "Anulado";
                default: return status ?? "";
            }
        }
    }
}
