using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace MHplayTaquilla
{
    public class ApiClient
    {
        private readonly JavaScriptSerializer _json;
        private string _configuredUrl;
        private string _baseUrl;
        private string _supabaseApiKey;
        private string _authToken;
        private string _deviceId;

        public ApiClient(string baseUrl, string supabaseApiKey = null, string deviceId = null)
        {
            _json = new JavaScriptSerializer();
            _json.MaxJsonLength = int.MaxValue;
            _supabaseApiKey = string.IsNullOrWhiteSpace(supabaseApiKey)
                ? LocalConfig.DefaultSupabaseKey
                : supabaseApiKey.Trim();
            _deviceId = (deviceId ?? "").Trim();
            SetBaseUrl(baseUrl);
        }

        public string BaseUrl
        {
            get { return _baseUrl; }
        }

        public string ConfiguredBaseUrl
        {
            get { return string.IsNullOrEmpty(_configuredUrl) ? _baseUrl : _configuredUrl; }
        }

        private bool IsSupabaseMode
        {
            get
            {
                return _baseUrl.IndexOf("supabase.co", StringComparison.OrdinalIgnoreCase) >= 0 ||
                       _baseUrl.IndexOf("supabase.in", StringComparison.OrdinalIgnoreCase) >= 0;
            }
        }

        public void SetBaseUrl(string url)
        {
            string clean = (url ?? "").Trim().TrimEnd('/');
            if (string.IsNullOrEmpty(clean))
            {
                clean = LocalConfig.DefaultSupabaseUrl;
            }
            if (!clean.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
                !clean.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            {
                clean = "https://" + clean;
            }

            try
            {
                Uri parsed;
                if (Uri.TryCreate(clean, UriKind.Absolute, out parsed))
                {
                    clean = parsed.GetLeftPart(UriPartial.Authority).TrimEnd('/');
                }
            }
            catch
            {
                // Keep sanitized string if Uri parsing fails
            }

            _configuredUrl = clean;
            _baseUrl = clean;
        }

        public void ClearToken()
        {
            _authToken = null;
        }

        private class ErrorEnvelope
        {
            public string error { get; set; }
            public string message { get; set; }
            public string code { get; set; }
            public string hint { get; set; }
        }

        private class LoginEnvelope
        {
            public string token { get; set; }
            public HierarchyNode user { get; set; }
        }

        private class ProductsEnvelope
        {
            public List<LotteryProduct> products { get; set; }
        }

        private class DrawsEnvelope
        {
            public List<DrawResult> draws { get; set; }
        }

        private class TicketEnvelope
        {
            public Ticket ticket { get; set; }
        }

        private class TicketsEnvelope
        {
            public List<Ticket> tickets { get; set; }
        }

        private class PrinterEnvelope
        {
            public ServerPrinterSettings settings { get; set; }
        }

        private class TopesCheckEnvelope
        {
            public bool valid { get; set; }
            public List<string> errors { get; set; }
        }

        private class TopesListEnvelope
        {
            public List<TopeJugada> topes { get; set; }
        }

        private class PermissionsEnvelope
        {
            public string role { get; set; }
            public Dictionary<string, bool> permissions { get; set; }
        }

        private class HierarchyEnvelope
        {
            public List<HierarchyNode> nodes { get; set; }
        }

        private class RemoteRuntimeConfig
        {
            public string supabaseUrl { get; set; }
            public string supabasePublishableKey { get; set; }
        }

        private Task ResolveSupabaseFromStaticHostAsync()
        {
            return Task.Factory.StartNew(delegate
            {
                if (IsSupabaseMode)
                {
                    return;
                }

                try
                {
                    string configUrl = _baseUrl.TrimEnd('/') + "/mhplay-config.json";
                    HttpWebRequest req = (HttpWebRequest)WebRequest.Create(configUrl);
                    req.Method = "GET";
                    req.Accept = "application/json";
                    req.Timeout = 8000;
                    req.ReadWriteTimeout = 8000;
                    req.UserAgent = "MHplay-Taquilla-WinForms/2.0";

                    using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                    using (Stream respStream = resp.GetResponseStream())
                    using (StreamReader reader = new StreamReader(respStream, Encoding.UTF8))
                    {
                        string text = (reader.ReadToEnd() ?? "").Trim();
                        if (text.StartsWith("{", StringComparison.Ordinal))
                        {
                            RemoteRuntimeConfig cfg = _json.Deserialize<RemoteRuntimeConfig>(text);
                            if (cfg != null && !string.IsNullOrWhiteSpace(cfg.supabaseUrl))
                            {
                                _baseUrl = cfg.supabaseUrl.Trim().TrimEnd('/');
                                if (!string.IsNullOrWhiteSpace(cfg.supabasePublishableKey))
                                {
                                    _supabaseApiKey = cfg.supabasePublishableKey.Trim();
                                }
                                return;
                            }
                        }
                    }
                }
                catch
                {
                    // Fall through to *.pages.dev fallback below
                }

                if (_baseUrl.IndexOf(".pages.dev", StringComparison.OrdinalIgnoreCase) >= 0 ||
                    _baseUrl.IndexOf(".workers.dev", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    _baseUrl = LocalConfig.DefaultSupabaseUrl;
                    _supabaseApiKey = LocalConfig.DefaultSupabaseKey;
                }
            });
        }

        private Task<T> SendAsync<T>(string method, string path, object body)
        {
            return Task.Factory.StartNew<T>(delegate
            {
                return SendSyncInternal<T>(method, path, body, true);
            });
        }

        private Task<T> RpcAsync<T>(string rpcName, object body)
        {
            return SendAsync<T>("POST", "/rest/v1/rpc/" + rpcName, body ?? new Dictionary<string, object>());
        }

        private T SendSyncInternal<T>(string method, string path, object body, bool allowHttpsUpgradeRetry)
        {
            string url = _baseUrl + path;
            HttpWebRequest req = (HttpWebRequest)WebRequest.Create(url);
            req.Method = method;
            req.ContentType = "application/json; charset=utf-8";
            req.Accept = "application/json";
            req.AllowAutoRedirect = false;
            req.Timeout = 15000;
            req.ReadWriteTimeout = 15000;
            req.UserAgent = "MHplay-Taquilla-WinForms/2.0";

            if (IsSupabaseMode)
            {
                req.Headers["apikey"] = _supabaseApiKey;
                if (!string.IsNullOrEmpty(_authToken))
                {
                    req.Headers["x-mhplay-token"] = _authToken;
                }
            }
            else if (!string.IsNullOrEmpty(_authToken))
            {
                req.Headers["Authorization"] = "Bearer " + _authToken;
            }

            if (body != null)
            {
                string payload = _json.Serialize(body);
                byte[] bytes = Encoding.UTF8.GetBytes(payload);
                req.ContentLength = bytes.Length;
                using (Stream reqStream = req.GetRequestStream())
                {
                    reqStream.Write(bytes, 0, bytes.Length);
                }
            }
            else if (method == "POST" || method == "PUT")
            {
                req.ContentLength = 0;
            }

            try
            {
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                {
                    int code = (int)resp.StatusCode;
                    if (code >= 300 && code < 400)
                    {
                        string loc = resp.Headers["Location"] ?? "";
                        if (allowHttpsUpgradeRetry &&
                            _baseUrl.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
                            loc.StartsWith("https://", StringComparison.OrdinalIgnoreCase) &&
                            loc.IndexOf("__cookie_check", StringComparison.OrdinalIgnoreCase) < 0 &&
                            loc.IndexOf("accounts.google", StringComparison.OrdinalIgnoreCase) < 0)
                        {
                            _baseUrl = "https://" + _baseUrl.Substring(7);
                            return SendSyncInternal<T>(method, path, body, false);
                        }

                        if (loc.IndexOf("__cookie_check", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            loc.IndexOf("accounts.google", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            loc.IndexOf("ServiceLogin", StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            throw new Exception("La URL ais-dev es vista previa privada de AI Studio. Usa tu URL de Supabase: " + LocalConfig.DefaultSupabaseUrl);
                        }

                        throw new Exception("El servidor redirigio la peticion (" + code + ") hacia: " + loc);
                    }

                    using (Stream respStream = resp.GetResponseStream())
                    using (StreamReader reader = new StreamReader(respStream, Encoding.UTF8))
                    {
                        string text = (reader.ReadToEnd() ?? "").Trim();
                        if (string.IsNullOrEmpty(text))
                        {
                            throw new Exception("El servidor respondio vacio (HTTP " + code + "). Verifica la URL del servidor.");
                        }
                        if (text.StartsWith("<", StringComparison.Ordinal))
                        {
                            throw new Exception("La URL respondio HTML en vez de JSON (HTTP " + code + "). Usa tu URL de Supabase.");
                        }
                        try
                        {
                            return _json.Deserialize<T>(text);
                        }
                        catch
                        {
                            throw new Exception("Respuesta JSON inesperada del servidor (HTTP " + code + ").");
                        }
                    }
                }
            }
            catch (WebException ex)
            {
                string serverMsg = null;
                HttpWebResponse errResp = ex.Response as HttpWebResponse;
                if (errResp != null)
                {
                    int errCode = (int)errResp.StatusCode;
                    if (errCode >= 300 && errCode < 400)
                    {
                        string loc = errResp.Headers["Location"] ?? "";
                        if (allowHttpsUpgradeRetry &&
                            _baseUrl.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
                            loc.StartsWith("https://", StringComparison.OrdinalIgnoreCase) &&
                            loc.IndexOf("__cookie_check", StringComparison.OrdinalIgnoreCase) < 0 &&
                            loc.IndexOf("accounts.google", StringComparison.OrdinalIgnoreCase) < 0)
                        {
                            _baseUrl = "https://" + _baseUrl.Substring(7);
                            return SendSyncInternal<T>(method, path, body, false);
                        }
                    }

                    try
                    {
                        using (Stream errStream = errResp.GetResponseStream())
                        using (StreamReader reader = new StreamReader(errStream, Encoding.UTF8))
                        {
                            string errText = (reader.ReadToEnd() ?? "").Trim();
                            if (errText.StartsWith("{", StringComparison.Ordinal))
                            {
                                ErrorEnvelope env = _json.Deserialize<ErrorEnvelope>(errText);
                                if (env != null)
                                {
                                    if (!string.IsNullOrEmpty(env.error)) serverMsg = env.error;
                                    else if (!string.IsNullOrEmpty(env.message)) serverMsg = env.message;
                                }
                            }
                            else if (errCode == 404)
                            {
                                serverMsg = "Endpoint no encontrado (404). Verifica que hayas ejecutado el SQL en Supabase.";
                            }
                        }
                    }
                    catch
                    {
                        // Fallback to generic message below
                    }
                }
                if (!string.IsNullOrEmpty(serverMsg))
                {
                    throw new Exception(serverMsg);
                }
                throw new Exception("No se pudo conectar con Supabase / servidor MHplay (" + ex.Message + ").");
            }
        }

        public async Task<HierarchyNode> LoginAsync(string username, string password)
        {
            await ResolveSupabaseFromStaticHostAsync();

            LoginEnvelope res;
            if (IsSupabaseMode)
            {
                var payload = new Dictionary<string, object>();
                payload["p_username"] = (username ?? "").Trim();
                payload["p_password"] = password ?? "";
                payload["p_portal"] = null;
                payload["p_device_id"] = string.IsNullOrEmpty(_deviceId) ? null : _deviceId;
                res = await RpcAsync<LoginEnvelope>("mhplay_login", payload);
            }
            else
            {
                var payload = new Dictionary<string, object>();
                payload["username"] = (username ?? "").Trim();
                payload["password"] = password ?? "";
                payload["portal"] = "taquilla";
                if (!string.IsNullOrEmpty(_deviceId))
                {
                    payload["device_id"] = _deviceId;
                }
                res = await SendAsync<LoginEnvelope>("POST", "/api/auth/login", payload);
            }

            if (res == null || string.IsNullOrEmpty(res.token) || res.user == null)
            {
                throw new Exception("Respuesta invalida del servidor al iniciar sesion.");
            }
            _authToken = res.token;
            return res.user;
        }

        public async Task LogoutAsync()
        {
            try
            {
                if (IsSupabaseMode)
                {
                    await RpcAsync<Dictionary<string, object>>("mhplay_logout", null);
                }
                else
                {
                    await SendAsync<Dictionary<string, object>>("POST", "/api/auth/logout", null);
                }
            }
            catch
            {
                // Ignore network errors on logout
            }
            finally
            {
                _authToken = null;
            }
        }

        public async Task<HierarchyNode> RefreshCurrentUserAsync(int userId)
        {
            HierarchyEnvelope res = IsSupabaseMode
                ? await RpcAsync<HierarchyEnvelope>("mhplay_get_hierarchy", null)
                : await SendAsync<HierarchyEnvelope>("GET", "/api/hierarchy", null);
            if (res == null || res.nodes == null) return null;
            foreach (HierarchyNode n in res.nodes)
            {
                if (n != null && n.id == userId)
                {
                    return n;
                }
            }
            return null;
        }

        public async Task<List<LotteryProduct>> GetProductsAsync()
        {
            ProductsEnvelope res = IsSupabaseMode
                ? await RpcAsync<ProductsEnvelope>("mhplay_get_products", null)
                : await SendAsync<ProductsEnvelope>("GET", "/api/products", null);
            return (res != null && res.products != null) ? res.products : new List<LotteryProduct>();
        }

        public async Task<List<TopeJugada>> GetTopesAsync()
        {
            if (!IsSupabaseMode) return new List<TopeJugada>();
            TopesListEnvelope res = await RpcAsync<TopesListEnvelope>("mhplay_get_topes", null);
            return (res != null && res.topes != null) ? res.topes : new List<TopeJugada>();
        }

        public async Task<Dictionary<string, bool>> GetMyPermissionsAsync()
        {
            PermissionsEnvelope res = IsSupabaseMode
                ? await RpcAsync<PermissionsEnvelope>("mhplay_get_my_permissions", null)
                : await SendAsync<PermissionsEnvelope>("GET", "/api/auth/permissions", null);
            return (res != null && res.permissions != null) ? res.permissions : new Dictionary<string, bool>();
        }

        public async Task<List<DrawResult>> GetDrawsAsync(string dateIso)
        {
            DrawsEnvelope res;
            if (IsSupabaseMode)
            {
                var payload = new Dictionary<string, object>();
                payload["p_date"] = string.IsNullOrWhiteSpace(dateIso) ? "" : dateIso.Trim();
                payload["p_product_id"] = 0;
                res = await RpcAsync<DrawsEnvelope>("mhplay_get_draws", payload);
            }
            else
            {
                string qs = string.IsNullOrWhiteSpace(dateIso)
                    ? ""
                    : "?date=" + Uri.EscapeDataString(dateIso.Trim());
                res = await SendAsync<DrawsEnvelope>("GET", "/api/draws" + qs, null);
            }
            return (res != null && res.draws != null) ? res.draws : new List<DrawResult>();
        }

        public async Task<Ticket> CreateTicketAsync(int agencyId, List<DraftPlay> plays, string currency = null)
        {
            var items = new List<Dictionary<string, object>>();
            foreach (DraftPlay p in plays)
            {
                var item = new Dictionary<string, object>();
                item["product_id"] = p.ProductId;
                item["draw_date"] = p.DrawDate;
                item["draw_time"] = p.DrawTime;
                item["animal_number"] = p.AnimalNumber;
                if (p.Selections != null && p.Selections.Count > 0)
                {
                    item["selections"] = p.Selections;
                }
                item["amount"] = p.Amount;
                items.Add(item);
            }

            TicketEnvelope res;
            if (IsSupabaseMode)
            {
                var checkPayload = new Dictionary<string, object>();
                checkPayload["p_agency_id"] = agencyId;
                checkPayload["p_items"] = items;
                checkPayload["p_currency"] = string.Equals(currency, "$", StringComparison.Ordinal) ? "$" : "Bs.";
                TopesCheckEnvelope check = await RpcAsync<TopesCheckEnvelope>("mhplay_check_topes", checkPayload);
                if (check != null && !check.valid && check.errors != null && check.errors.Count > 0)
                {
                    throw new Exception(check.errors[0]);
                }

                var payload = new Dictionary<string, object>();
                payload["p_agency_id"] = agencyId;
                payload["p_items"] = items;
                if (string.Equals(currency, "$", StringComparison.Ordinal))
                {
                    payload["p_currency"] = "$";
                }
                res = await RpcAsync<TicketEnvelope>("mhplay_create_ticket", payload);
            }
            else
            {
                var payload = new Dictionary<string, object>();
                payload["agency_id"] = agencyId;
                payload["items"] = items;
                if (!string.IsNullOrWhiteSpace(currency))
                {
                    payload["currency"] = currency;
                }
                res = await SendAsync<TicketEnvelope>("POST", "/api/tickets", payload);
            }

            if (res == null || res.ticket == null)
            {
                throw new Exception("No se recibio el ticket emitido por el servidor.");
            }
            return res.ticket;
        }

        public async Task<List<Ticket>> GetTicketsAsync(string status, string fromDate, string toDate, string search)
        {
            TicketsEnvelope res;
            if (IsSupabaseMode)
            {
                var payload = new Dictionary<string, object>();
                payload["p_status"] = string.IsNullOrWhiteSpace(status) ? "all" : status;
                payload["p_from"] = fromDate ?? "";
                payload["p_to"] = toDate ?? "";
                payload["p_agency_id"] = 0;
                payload["p_search"] = (search ?? "").Trim();
                res = await RpcAsync<TicketsEnvelope>("mhplay_get_tickets", payload);
            }
            else
            {
                var parts = new List<string>();
                if (!string.IsNullOrWhiteSpace(status))
                    parts.Add("status=" + Uri.EscapeDataString(status));
                if (!string.IsNullOrWhiteSpace(fromDate))
                    parts.Add("from=" + Uri.EscapeDataString(fromDate));
                if (!string.IsNullOrWhiteSpace(toDate))
                    parts.Add("to=" + Uri.EscapeDataString(toDate));
                if (!string.IsNullOrWhiteSpace(search))
                    parts.Add("search=" + Uri.EscapeDataString(search.Trim()));

                string suffix = parts.Count > 0 ? "?" + string.Join("&", parts.ToArray()) : "";
                res = await SendAsync<TicketsEnvelope>("GET", "/api/tickets" + suffix, null);
            }
            return (res != null && res.tickets != null) ? res.tickets : new List<Ticket>();
        }

        public async Task<Ticket> VerifyTicketAsync(string query)
        {
            TicketEnvelope res;
            if (IsSupabaseMode)
            {
                var payload = new Dictionary<string, object>();
                payload["p_query"] = (query ?? "").Trim();
                res = await RpcAsync<TicketEnvelope>("mhplay_verify_ticket", payload);
            }
            else
            {
                string path = "/api/tickets/verify?q=" + Uri.EscapeDataString((query ?? "").Trim());
                res = await SendAsync<TicketEnvelope>("GET", path, null);
            }
            if (res == null || res.ticket == null)
            {
                throw new Exception("Ticket no encontrado.");
            }
            return res.ticket;
        }

        public async Task<Ticket> PayTicketAsync(int ticketId)
        {
            TicketEnvelope res;
            if (IsSupabaseMode)
            {
                var payload = new Dictionary<string, object>();
                payload["p_ticket_id"] = ticketId;
                res = await RpcAsync<TicketEnvelope>("mhplay_pay_ticket", payload);
            }
            else
            {
                res = await SendAsync<TicketEnvelope>("POST", "/api/tickets/" + ticketId + "/pay", null);
            }
            if (res == null || res.ticket == null)
            {
                throw new Exception("No se pudo registrar el pago del ticket.");
            }
            return res.ticket;
        }

        public async Task<Ticket> VoidTicketAsync(int ticketId, string reason)
        {
            string cleanReason = string.IsNullOrWhiteSpace(reason) ? "Anulado desde Taquilla Windows" : reason;
            TicketEnvelope res;
            if (IsSupabaseMode)
            {
                var payload = new Dictionary<string, object>();
                payload["p_ticket_id"] = ticketId;
                payload["p_reason"] = cleanReason;
                res = await RpcAsync<TicketEnvelope>("mhplay_void_ticket", payload);
            }
            else
            {
                var payload = new Dictionary<string, object>();
                payload["reason"] = cleanReason;
                res = await SendAsync<TicketEnvelope>("POST", "/api/tickets/" + ticketId + "/void", payload);
            }
            if (res == null || res.ticket == null)
            {
                throw new Exception("No se pudo anular el ticket.");
            }
            return res.ticket;
        }

        public async Task<SalesReportResponse> GetReportsAsync(string fromDate, string toDate)
        {
            if (IsSupabaseMode)
            {
                var payload = new Dictionary<string, object>();
                payload["p_from"] = fromDate ?? "";
                payload["p_to"] = toDate ?? "";
                return await RpcAsync<SalesReportResponse>("mhplay_get_reports", payload);
            }
            string path = "/api/reports?from=" + Uri.EscapeDataString(fromDate) + "&to=" + Uri.EscapeDataString(toDate);
            return await SendAsync<SalesReportResponse>("GET", path, null);
        }

        public async Task<ServerPrinterSettings> GetPrinterSettingsAsync()
        {
            PrinterEnvelope res = IsSupabaseMode
                ? await RpcAsync<PrinterEnvelope>("mhplay_get_printer_settings", null)
                : await SendAsync<PrinterEnvelope>("GET", "/api/settings/printer", null);
            return (res != null && res.settings != null) ? res.settings : new ServerPrinterSettings();
        }

        public async Task<ServerPrinterSettings> SavePrinterSettingsAsync(ServerPrinterSettings s)
        {
            PrinterEnvelope res;
            if (IsSupabaseMode)
            {
                var payload = new Dictionary<string, object>();
                payload["p_paper_width"] = s.paper_width;
                payload["p_header_title"] = s.header_title;
                payload["p_header_subtitle"] = s.header_subtitle;
                payload["p_footer_note"] = s.footer_note;
                payload["p_auto_print"] = s.auto_print;
                payload["p_show_qr"] = s.show_qr;
                payload["p_copies"] = s.copies;
                res = await RpcAsync<PrinterEnvelope>("mhplay_save_printer_settings", payload);
            }
            else
            {
                var payload = new Dictionary<string, object>();
                payload["paper_width"] = s.paper_width;
                payload["header_title"] = s.header_title;
                payload["header_subtitle"] = s.header_subtitle;
                payload["footer_note"] = s.footer_note;
                payload["auto_print"] = s.auto_print;
                payload["show_qr"] = s.show_qr;
                payload["copies"] = s.copies;
                res = await SendAsync<PrinterEnvelope>("PUT", "/api/settings/printer", payload);
            }
            return (res != null && res.settings != null) ? res.settings : s;
        }
    }
}
