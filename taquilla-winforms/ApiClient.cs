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
        private string _baseUrl;
        private string _authToken;

        public ApiClient(string baseUrl)
        {
            _json = new JavaScriptSerializer();
            _json.MaxJsonLength = int.MaxValue;
            SetBaseUrl(baseUrl);
        }

        public string BaseUrl
        {
            get { return _baseUrl; }
        }

        public void SetBaseUrl(string url)
        {
            string clean = (url ?? "").Trim().TrimEnd('/');
            if (string.IsNullOrEmpty(clean))
            {
                clean = "http://localhost:3000";
            }
            if (!clean.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
                !clean.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            {
                clean = "https://" + clean;
            }
            _baseUrl = clean;
        }

        public void ClearToken()
        {
            _authToken = null;
        }

        private class ErrorEnvelope
        {
            public string error { get; set; }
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

        private Task<T> SendAsync<T>(string method, string path, object body)
        {
            return Task.Factory.StartNew<T>(delegate
            {
                return SendSync<T>(method, path, body);
            });
        }

        private T SendSync<T>(string method, string path, object body)
        {
            string url = _baseUrl + path;
            HttpWebRequest req = (HttpWebRequest)WebRequest.Create(url);
            req.Method = method;
            req.ContentType = "application/json; charset=utf-8";
            req.Accept = "application/json";
            req.Timeout = 15000;
            req.ReadWriteTimeout = 15000;
            req.UserAgent = "MHplay-Taquilla-WinForms/1.0";

            if (!string.IsNullOrEmpty(_authToken))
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
                using (Stream respStream = resp.GetResponseStream())
                using (StreamReader reader = new StreamReader(respStream, Encoding.UTF8))
                {
                    string text = reader.ReadToEnd();
                    return _json.Deserialize<T>(text);
                }
            }
            catch (WebException ex)
            {
                string serverMsg = null;
                if (ex.Response != null)
                {
                    try
                    {
                        using (Stream errStream = ex.Response.GetResponseStream())
                        using (StreamReader reader = new StreamReader(errStream, Encoding.UTF8))
                        {
                            string errText = reader.ReadToEnd();
                            ErrorEnvelope env = _json.Deserialize<ErrorEnvelope>(errText);
                            if (env != null && !string.IsNullOrEmpty(env.error))
                            {
                                serverMsg = env.error;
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
                throw new Exception("No se pudo conectar con el servidor MHplay (" + ex.Message + ").");
            }
        }

        public async Task<HierarchyNode> LoginAsync(string username, string password)
        {
            var payload = new Dictionary<string, object>();
            payload["username"] = (username ?? "").Trim();
            payload["password"] = password ?? "";
            payload["portal"] = "taquilla";

            LoginEnvelope res = await SendAsync<LoginEnvelope>("POST", "/api/auth/login", payload);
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
                await SendAsync<Dictionary<string, object>>("POST", "/api/auth/logout", null);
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

        public async Task<List<LotteryProduct>> GetProductsAsync()
        {
            ProductsEnvelope res = await SendAsync<ProductsEnvelope>("GET", "/api/products", null);
            return (res != null && res.products != null) ? res.products : new List<LotteryProduct>();
        }

        public async Task<List<DrawResult>> GetDrawsAsync(string dateIso)
        {
            string qs = string.IsNullOrWhiteSpace(dateIso)
                ? ""
                : "?date=" + Uri.EscapeDataString(dateIso.Trim());
            DrawsEnvelope res = await SendAsync<DrawsEnvelope>("GET", "/api/draws" + qs, null);
            return (res != null && res.draws != null) ? res.draws : new List<DrawResult>();
        }

        public async Task<Ticket> CreateTicketAsync(int agencyId, List<DraftPlay> plays)
        {
            var items = new List<Dictionary<string, object>>();
            foreach (DraftPlay p in plays)
            {
                var item = new Dictionary<string, object>();
                item["product_id"] = p.ProductId;
                item["draw_date"] = p.DrawDate;
                item["draw_time"] = p.DrawTime;
                item["animal_number"] = p.AnimalNumber;
                item["amount"] = p.Amount;
                items.Add(item);
            }

            var payload = new Dictionary<string, object>();
            payload["agency_id"] = agencyId;
            payload["items"] = items;

            TicketEnvelope res = await SendAsync<TicketEnvelope>("POST", "/api/tickets", payload);
            if (res == null || res.ticket == null)
            {
                throw new Exception("No se recibio el ticket emitido por el servidor.");
            }
            return res.ticket;
        }

        public async Task<List<Ticket>> GetTicketsAsync(string status, string fromDate, string toDate, string search)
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
            TicketsEnvelope res = await SendAsync<TicketsEnvelope>("GET", "/api/tickets" + suffix, null);
            return (res != null && res.tickets != null) ? res.tickets : new List<Ticket>();
        }

        public async Task<Ticket> VerifyTicketAsync(string query)
        {
            string path = "/api/tickets/verify?q=" + Uri.EscapeDataString((query ?? "").Trim());
            TicketEnvelope res = await SendAsync<TicketEnvelope>("GET", path, null);
            if (res == null || res.ticket == null)
            {
                throw new Exception("Ticket no encontrado.");
            }
            return res.ticket;
        }

        public async Task<Ticket> PayTicketAsync(int ticketId)
        {
            TicketEnvelope res = await SendAsync<TicketEnvelope>("POST", "/api/tickets/" + ticketId + "/pay", null);
            if (res == null || res.ticket == null)
            {
                throw new Exception("No se pudo registrar el pago del ticket.");
            }
            return res.ticket;
        }

        public async Task<Ticket> VoidTicketAsync(int ticketId, string reason)
        {
            var payload = new Dictionary<string, object>();
            payload["reason"] = string.IsNullOrWhiteSpace(reason) ? "Anulado desde Taquilla Windows" : reason;
            TicketEnvelope res = await SendAsync<TicketEnvelope>("POST", "/api/tickets/" + ticketId + "/void", payload);
            if (res == null || res.ticket == null)
            {
                throw new Exception("No se pudo anular el ticket.");
            }
            return res.ticket;
        }

        public async Task<SalesReportResponse> GetReportsAsync(string fromDate, string toDate)
        {
            string path = "/api/reports?from=" + Uri.EscapeDataString(fromDate) + "&to=" + Uri.EscapeDataString(toDate);
            return await SendAsync<SalesReportResponse>("GET", path, null);
        }

        public async Task<ServerPrinterSettings> GetPrinterSettingsAsync()
        {
            PrinterEnvelope res = await SendAsync<PrinterEnvelope>("GET", "/api/settings/printer", null);
            return (res != null && res.settings != null) ? res.settings : new ServerPrinterSettings();
        }

        public async Task<ServerPrinterSettings> SavePrinterSettingsAsync(ServerPrinterSettings s)
        {
            var payload = new Dictionary<string, object>();
            payload["paper_width"] = s.paper_width;
            payload["header_title"] = s.header_title;
            payload["header_subtitle"] = s.header_subtitle;
            payload["footer_note"] = s.footer_note;
            payload["auto_print"] = s.auto_print;
            payload["show_qr"] = s.show_qr;
            payload["copies"] = s.copies;

            PrinterEnvelope res = await SendAsync<PrinterEnvelope>("PUT", "/api/settings/printer", payload);
            return (res != null && res.settings != null) ? res.settings : s;
        }
    }
}
