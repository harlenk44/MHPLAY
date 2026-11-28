using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace MHplayTaquilla
{
    public class MainPosForm : Form
    {
        private readonly ApiClient _api;
        private readonly HierarchyNode _user;
        private readonly LocalConfig _config;

        private List<LotteryProduct> _products = new List<LotteryProduct>();
        private List<DrawResult> _todayDraws = new List<DrawResult>();
        private ServerPrinterSettings _printerSettings = new ServerPrinterSettings();
        private LotteryProduct _selectedProduct;
        private readonly HashSet<string> _selectedDrawTimes = new HashSet<string>();
        private readonly List<DraftPlay> _plays = new List<DraftPlay>();
        private Ticket _lastSoldTicket;

        // Top nav
        private Button _btnTabVender;
        private Button _btnTabTickets;
        private Button _btnTabResultados;
        private Button _btnTabImpresora;
        private Panel _panelContent;

        // Views
        private Panel _viewVender;
        private Panel _viewTickets;
        private Panel _viewResultados;
        private Panel _viewImpresora;

        // POS controls
        private DateTimePicker _dtpPosDate;
        private FlowLayoutPanel _flowProducts;
        private FlowLayoutPanel _flowHours;
        private FlowLayoutPanel _flowAnimals;
        private TextBox _txtQuickNumber;
        private TextBox _txtAmount;
        private TextBox _txtAnimalFilter;
        private DataGridView _gridSlip;
        private Label _lblSlipSummary;
        private Label _lblPotentialPrize;
        private Label _lblTotal;
        private Label _lblPosFeedback;
        private Button _btnSellPrint;
        private Button _btnReprintLast;

        // Tickets & Cuadre controls
        private DateTimePicker _dtpRepFrom;
        private DateTimePicker _dtpRepTo;
        private ComboBox _cmbStatus;
        private TextBox _txtTicketSearch;
        private Label _lblKpiVentas;
        private Label _lblKpiComision;
        private Label _lblKpiPremios;
        private Label _lblKpiPorPagar;
        private Label _lblKpiNeto;
        private DataGridView _gridTickets;
        private List<Ticket> _loadedTickets = new List<Ticket>();

        // Results controls
        private DateTimePicker _dtpResDate;
        private DataGridView _gridResults;

        // Printer controls
        private ComboBox _cmbPrinter;
        private ComboBox _cmbPrintMode;
        private ComboBox _cmbPaperWidth;
        private ComboBox _cmbCopies;
        private TextBox _txtHeaderTitle;
        private TextBox _txtHeaderSubtitle;
        private TextBox _txtFooterNote;
        private CheckBox _chkAutoPrint;
        private CheckBox _chkShowQr;
        private Label _lblPrinterFeedback;

        public bool LoggedOutToLogin { get; private set; }

        public MainPosForm(ApiClient api, HierarchyNode user, LocalConfig config)
        {
            _api = api;
            _user = user;
            _config = config;

            BuildUi();
            KeyPreview = true;
            KeyDown += OnGlobalKeyDown;
            Load += async delegate { await LoadInitialDataAsync(); };
        }

        private void BuildUi()
        {
            Text = "MHplay Taquilla — " + _user.name + " (" + _user.code + ")";
            StartPosition = FormStartPosition.CenterScreen;
            WindowState = FormWindowState.Maximized;
            MinimumSize = new Size(1024, 680);
            BackColor = Theme.BgCanvas;
            ForeColor = Theme.TextPrimary;
            Font = Theme.FontBody;

            // Top Bar
            Panel topBar = new Panel
            {
                Dock = DockStyle.Top,
                Height = 62,
                BackColor = Theme.BgSurface,
                Padding = new Padding(14, 8, 14, 8)
            };
            Controls.Add(topBar);

            PictureBox picLogo = new PictureBox
            {
                Size = new Size(44, 44),
                Location = new Point(14, 9),
                SizeMode = PictureBoxSizeMode.Zoom,
                BackColor = Theme.BgSurface
            };
            Image logo = Theme.LoadLogo();
            if (logo != null) picLogo.Image = logo;
            topBar.Controls.Add(picLogo);

            Label lblBrand = new Label
            {
                Text = "MHplay",
                Location = new Point(66, 8),
                AutoSize = true,
                Font = Theme.FontTitle,
                ForeColor = Theme.TextPrimary
            };
            topBar.Controls.Add(lblBrand);

            Label lblAgency = new Label
            {
                Text = _user.name + " · " + _user.code,
                Location = new Point(66, 34),
                AutoSize = true,
                Font = Theme.FontSmall,
                ForeColor = Theme.EmeraldText
            };
            topBar.Controls.Add(lblAgency);

            // Navigation tabs
            _btnTabVender = CreateNavButton("Vender (POS)", 280);
            _btnTabTickets = CreateNavButton("Mis Tickets y Cuadre", 418);
            _btnTabResultados = CreateNavButton("Resultados", 602);
            _btnTabImpresora = CreateNavButton("Impresora", 726);

            _btnTabVender.Click += delegate { SwitchTab("vender"); };
            _btnTabTickets.Click += async delegate { SwitchTab("tickets"); await RefreshTicketsAndReportAsync(); };
            _btnTabResultados.Click += async delegate { SwitchTab("resultados"); await RefreshResultsAsync(); };
            _btnTabImpresora.Click += delegate { SwitchTab("impresora"); };

            topBar.Controls.Add(_btnTabVender);
            topBar.Controls.Add(_btnTabTickets);
            topBar.Controls.Add(_btnTabResultados);
            topBar.Controls.Add(_btnTabImpresora);

            Button btnLogout = Theme.CreateDangerButton("Cerrar Sesion", 36);
            btnLogout.Width = 128;
            btnLogout.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            btnLogout.Location = new Point(topBar.Width - 144, 13);
            btnLogout.Click += async delegate
            {
                await _api.LogoutAsync();
                LoggedOutToLogin = true;
                Close();
            };
            topBar.Controls.Add(btnLogout);

            // Content host
            _panelContent = new Panel
            {
                Dock = DockStyle.Fill,
                BackColor = Theme.BgCanvas,
                Padding = new Padding(12)
            };
            Controls.Add(_panelContent);
            _panelContent.BringToFront();

            BuildVenderView();
            BuildTicketsView();
            BuildResultadosView();
            BuildImpresoraView();

            SwitchTab("vender");
        }

        private Button CreateNavButton(string text, int x)
        {
            Button btn = new Button
            {
                Text = text,
                Location = new Point(x, 12),
                Height = 38,
                AutoSize = true,
                MinimumSize = new Size(116, 38),
                Padding = new Padding(10, 0, 10, 0),
                FlatStyle = FlatStyle.Flat,
                BackColor = Theme.BgTabBar,
                ForeColor = Theme.TextSecondary,
                Font = Theme.FontBodyBold,
                Cursor = Cursors.Hand
            };
            btn.FlatAppearance.BorderColor = Theme.BorderSubtle;
            btn.FlatAppearance.BorderSize = 1;
            return btn;
        }

        private void SwitchTab(string tab)
        {
            _viewVender.Visible = (tab == "vender");
            _viewTickets.Visible = (tab == "tickets");
            _viewResultados.Visible = (tab == "resultados");
            _viewImpresora.Visible = (tab == "impresora");

            SetNavActive(_btnTabVender, tab == "vender");
            SetNavActive(_btnTabTickets, tab == "tickets");
            SetNavActive(_btnTabResultados, tab == "resultados");
            SetNavActive(_btnTabImpresora, tab == "impresora");

            if (tab == "vender" && _txtQuickNumber != null)
            {
                _txtQuickNumber.Focus();
            }
        }

        private void SetNavActive(Button btn, bool active)
        {
            if (active)
            {
                btn.BackColor = Theme.Emerald;
                btn.ForeColor = Color.White;
                btn.FlatAppearance.BorderColor = Theme.EmeraldText;
            }
            else
            {
                btn.BackColor = Theme.BgTabBar;
                btn.ForeColor = Theme.TextSecondary;
                btn.FlatAppearance.BorderColor = Theme.BorderSubtle;
            }
        }

        // =====================================================================
        // TAB 1: VENDER (POS RAPIDO)
        // =====================================================================
        private void BuildVenderView()
        {
            _viewVender = new Panel { Dock = DockStyle.Fill, BackColor = Theme.BgCanvas };
            _panelContent.Controls.Add(_viewVender);

            SplitContainer split = new SplitContainer
            {
                Dock = DockStyle.Fill,
                Orientation = Orientation.Vertical,
                BackColor = Theme.BgCanvas,
                SplitterWidth = 8,
                FixedPanel = FixedPanel.Panel2
            };
            _viewVender.Controls.Add(split);
            Load += delegate
            {
                try { split.SplitterDistance = Math.Max(600, split.Width - 390); } catch { }
            };

            // LEFT PANEL
            Panel leftHost = new Panel { Dock = DockStyle.Fill, BackColor = Theme.BgCanvas };
            split.Panel1.Controls.Add(leftHost);

            // Top context strip
            Panel strip = new Panel
            {
                Dock = DockStyle.Top,
                Height = 50,
                BackColor = Theme.BgSurface,
                Padding = new Padding(10, 8, 10, 8)
            };
            leftHost.Controls.Add(strip);

            Label lblFecha = new Label
            {
                Text = "Fecha:",
                Location = new Point(10, 14),
                AutoSize = true,
                ForeColor = Theme.TextSecondary
            };
            strip.Controls.Add(lblFecha);

            _dtpPosDate = new DateTimePicker
            {
                Location = new Point(66, 10),
                Width = 135,
                Format = DateTimePickerFormat.Custom,
                CustomFormat = "yyyy-MM-dd",
                Font = Theme.FontMono
            };
            _dtpPosDate.ValueChanged += async delegate { await ReloadPosDrawsAsync(); };
            strip.Controls.Add(_dtpPosDate);

            Button btnVerify = Theme.CreateSecondaryButton("Verificar / Pagar Premio (F4)", 34);
            btnVerify.Width = 225;
            btnVerify.Location = new Point(216, 8);
            btnVerify.Click += delegate { OpenVerifyPayDialog(); };
            strip.Controls.Add(btnVerify);

            _btnReprintLast = Theme.CreateSecondaryButton("Reimprimir Ultimo (F8)", 34);
            _btnReprintLast.Width = 185;
            _btnReprintLast.Location = new Point(450, 8);
            _btnReprintLast.Enabled = false;
            _btnReprintLast.Click += delegate { ReprintLastTicket(); };
            strip.Controls.Add(_btnReprintLast);

            // Products & Draw Hours box
            Panel prodBox = new Panel
            {
                Dock = DockStyle.Top,
                Height = 162,
                BackColor = Theme.BgCard,
                Padding = new Padding(10, 8, 10, 8)
            };
            leftHost.Controls.Add(prodBox);
            prodBox.BringToFront();

            Label lblStep1 = new Label
            {
                Text = "1. Loteria / Producto",
                Location = new Point(10, 6),
                AutoSize = true,
                Font = Theme.FontSmall,
                ForeColor = Theme.EmeraldText
            };
            prodBox.Controls.Add(lblStep1);

            _flowProducts = new FlowLayoutPanel
            {
                Location = new Point(10, 26),
                Size = new Size(prodBox.ClientSize.Width - 20, 44),
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right,
                WrapContents = false,
                AutoScroll = true,
                BackColor = Theme.BgCard
            };
            prodBox.Controls.Add(_flowProducts);

            Label lblStep2 = new Label
            {
                Text = "2. Horarios de Sorteo (clic para marcar varios)",
                Location = new Point(10, 76),
                AutoSize = true,
                Font = Theme.FontSmall,
                ForeColor = Theme.EmeraldText
            };
            prodBox.Controls.Add(lblStep2);

            Button btnAllHours = Theme.CreateSecondaryButton("Todos / Solo 1", 24);
            btnAllHours.Width = 120;
            btnAllHours.Location = new Point(340, 72);
            btnAllHours.Click += delegate { ToggleAllOpenHours(); };
            prodBox.Controls.Add(btnAllHours);

            _flowHours = new FlowLayoutPanel
            {
                Location = new Point(10, 100),
                Size = new Size(prodBox.ClientSize.Width - 20, 56),
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right,
                AutoScroll = true,
                BackColor = Theme.BgCard
            };
            prodBox.Controls.Add(_flowHours);

            // Fast keyboard entry bar
            Panel entryBar = new Panel
            {
                Dock = DockStyle.Top,
                Height = 76,
                BackColor = Theme.BgSurface,
                Padding = new Padding(10, 8, 10, 8)
            };
            leftHost.Controls.Add(entryBar);
            entryBar.BringToFront();

            Label lblNum = new Label { Text = "Numero(s) rapido (ej. 05 12 75):", Location = new Point(10, 6), AutoSize = true, Font = Theme.FontSmall, ForeColor = Theme.TextSecondary };
            entryBar.Controls.Add(lblNum);

            _txtQuickNumber = Theme.CreateTextBox(true);
            _txtQuickNumber.Location = new Point(10, 28);
            _txtQuickNumber.Size = new Size(210, 32);
            _txtQuickNumber.KeyDown += delegate(object s, KeyEventArgs ke)
            {
                if (ke.KeyCode == Keys.Enter)
                {
                    ke.SuppressKeyPress = true;
                    SubmitQuickEntry();
                }
            };
            entryBar.Controls.Add(_txtQuickNumber);

            Label lblAmt = new Label { Text = "Monto:", Location = new Point(232, 6), AutoSize = true, Font = Theme.FontSmall, ForeColor = Theme.TextSecondary };
            entryBar.Controls.Add(lblAmt);

            _txtAmount = Theme.CreateTextBox(true);
            _txtAmount.Location = new Point(232, 28);
            _txtAmount.Size = new Size(95, 32);
            _txtAmount.Text = "20";
            _txtAmount.KeyDown += delegate(object s, KeyEventArgs ke)
            {
                if (ke.KeyCode == Keys.Enter)
                {
                    ke.SuppressKeyPress = true;
                    SubmitQuickEntry();
                }
            };
            entryBar.Controls.Add(_txtAmount);

            Button btnAdd = Theme.CreatePrimaryButton("Agregar (Enter)", 34);
            btnAdd.Width = 145;
            btnAdd.Location = new Point(338, 27);
            btnAdd.Click += delegate { SubmitQuickEntry(); };
            entryBar.Controls.Add(btnAdd);

            int[] quickAmts = new int[] { 10, 20, 50, 100, 200, 500 };
            int qx = 494;
            foreach (int amt in quickAmts)
            {
                int captured = amt;
                Button b = Theme.CreateSecondaryButton(captured.ToString(), 34);
                b.Width = 48;
                b.Location = new Point(qx, 27);
                b.Font = Theme.FontMono;
                b.Click += delegate { _txtAmount.Text = captured.ToString(); _txtQuickNumber.Focus(); };
                entryBar.Controls.Add(b);
                qx += 52;
            }

            // Animalitos Grid Board
            Panel boardHost = new Panel
            {
                Dock = DockStyle.Fill,
                BackColor = Theme.BgCard,
                Padding = new Padding(10)
            };
            leftHost.Controls.Add(boardHost);
            boardHost.BringToFront();

            Panel boardHeader = new Panel { Dock = DockStyle.Top, Height = 36, BackColor = Theme.BgCard };
            boardHost.Controls.Add(boardHeader);

            Label lblBoardTitle = new Label
            {
                Text = "3. Tablero de Animalitos (clic para agregar al ticket)",
                Location = new Point(2, 6),
                AutoSize = true,
                Font = Theme.FontSmall,
                ForeColor = Theme.EmeraldText
            };
            boardHeader.Controls.Add(lblBoardTitle);

            _txtAnimalFilter = Theme.CreateTextBox(false);
            _txtAnimalFilter.Width = 190;
            _txtAnimalFilter.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            _txtAnimalFilter.Location = new Point(boardHeader.Width - 196, 2);
            _txtAnimalFilter.TextChanged += delegate { RenderAnimalBoard(); };
            boardHeader.Controls.Add(_txtAnimalFilter);

            Label lblFilterHint = new Label
            {
                Text = "Filtrar:",
                Anchor = AnchorStyles.Top | AnchorStyles.Right,
                Location = new Point(boardHeader.Width - 252, 6),
                AutoSize = true,
                Font = Theme.FontSmall,
                ForeColor = Theme.TextMuted
            };
            boardHeader.Controls.Add(lblFilterHint);

            _flowAnimals = new FlowLayoutPanel
            {
                Dock = DockStyle.Fill,
                AutoScroll = true,
                BackColor = Theme.BgSurface,
                Padding = new Padding(6)
            };
            boardHost.Controls.Add(_flowAnimals);
            _flowAnimals.BringToFront();

            // RIGHT PANEL: TICKET SLIP
            Panel slipPanel = new Panel
            {
                Dock = DockStyle.Fill,
                BackColor = Theme.BgSurface,
                BorderStyle = BorderStyle.FixedSingle,
                Padding = new Padding(10)
            };
            split.Panel2.Controls.Add(slipPanel);

            Panel slipHead = new Panel { Dock = DockStyle.Top, Height = 46, BackColor = Theme.BgSurface };
            slipPanel.Controls.Add(slipHead);

            Label lblSlipTitle = new Label
            {
                Text = "Ticket en Curso",
                Location = new Point(2, 2),
                AutoSize = true,
                Font = Theme.FontHeading,
                ForeColor = Theme.TextPrimary
            };
            slipHead.Controls.Add(lblSlipTitle);

            _lblSlipSummary = new Label
            {
                Text = "0 jugadas",
                Location = new Point(2, 24),
                AutoSize = true,
                Font = Theme.FontSmall,
                ForeColor = Theme.TextMuted
            };
            slipHead.Controls.Add(_lblSlipSummary);

            Button btnClearSlip = Theme.CreateDangerButton("Limpiar", 30);
            btnClearSlip.Width = 84;
            btnClearSlip.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            btnClearSlip.Location = new Point(slipHead.Width - 88, 6);
            btnClearSlip.Click += delegate
            {
                _plays.Clear();
                RefreshSlipGrid();
                RenderAnimalBoard();
            };
            slipHead.Controls.Add(btnClearSlip);

            // Slip Footer (Totals + F2 button)
            Panel slipFooter = new Panel
            {
                Dock = DockStyle.Bottom,
                Height = 165,
                BackColor = Theme.BgInput,
                Padding = new Padding(10)
            };
            slipPanel.Controls.Add(slipFooter);

            _lblPosFeedback = new Label
            {
                Location = new Point(10, 6),
                Size = new Size(slipFooter.ClientSize.Width - 20, 34),
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right,
                Font = Theme.FontSmall,
                ForeColor = Theme.EmeraldText,
                Text = ""
            };
            slipFooter.Controls.Add(_lblPosFeedback);

            _lblPotentialPrize = new Label
            {
                Location = new Point(10, 44),
                Size = new Size(slipFooter.ClientSize.Width - 20, 22),
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right,
                Font = Theme.FontSmall,
                ForeColor = Theme.TextSecondary,
                Text = "Premio maximo posible: Bs. 0,00"
            };
            slipFooter.Controls.Add(_lblPotentialPrize);

            _lblTotal = new Label
            {
                Location = new Point(10, 68),
                Size = new Size(slipFooter.ClientSize.Width - 20, 32),
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right,
                Font = Theme.FontBigTotal,
                ForeColor = Theme.TextPrimary,
                Text = "TOTAL: Bs. 0,00"
            };
            slipFooter.Controls.Add(_lblTotal);

            _btnSellPrint = Theme.CreatePrimaryButton("Vender e Imprimir (F2)", 46);
            _btnSellPrint.Dock = DockStyle.Bottom;
            _btnSellPrint.Font = Theme.FontHeading;
            _btnSellPrint.Click += async delegate { await SellTicketAsync(); };
            slipFooter.Controls.Add(_btnSellPrint);

            // Slip DataGridView
            _gridSlip = new DataGridView { Dock = DockStyle.Fill };
            Theme.StyleDataGrid(_gridSlip);
            _gridSlip.Columns.Add("colPlay", "Jugada");
            _gridSlip.Columns.Add("colDraw", "Sorteo");
            _gridSlip.Columns.Add("colAmt", "Monto");
            _gridSlip.Columns["colPlay"].FillWeight = 46;
            _gridSlip.Columns["colDraw"].FillWeight = 28;
            _gridSlip.Columns["colAmt"].FillWeight = 26;
            _gridSlip.Columns["colAmt"].DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight;
            _gridSlip.CellDoubleClick += delegate(object s, DataGridViewCellEventArgs ce)
            {
                if (ce.RowIndex >= 0 && ce.RowIndex < _plays.Count)
                {
                    _plays.RemoveAt(ce.RowIndex);
                    RefreshSlipGrid();
                    RenderAnimalBoard();
                }
            };
            slipPanel.Controls.Add(_gridSlip);
            _gridSlip.BringToFront();
        }

        // =====================================================================
        // TAB 2: MIS TICKETS Y CUADRE DE CAJA
        // =====================================================================
        private void BuildTicketsView()
        {
            _viewTickets = new Panel { Dock = DockStyle.Fill, BackColor = Theme.BgCanvas };
            _panelContent.Controls.Add(_viewTickets);

            // Top filters
            Panel filterBar = new Panel { Dock = DockStyle.Top, Height = 54, BackColor = Theme.BgSurface, Padding = new Padding(10) };
            _viewTickets.Controls.Add(filterBar);

            filterBar.Controls.Add(new Label { Text = "Desde:", Location = new Point(10, 15), AutoSize = true, ForeColor = Theme.TextSecondary });
            _dtpRepFrom = new DateTimePicker { Location = new Point(66, 12), Width = 128, Format = DateTimePickerFormat.Custom, CustomFormat = "yyyy-MM-dd", Font = Theme.FontMono };
            filterBar.Controls.Add(_dtpRepFrom);

            filterBar.Controls.Add(new Label { Text = "Hasta:", Location = new Point(204, 15), AutoSize = true, ForeColor = Theme.TextSecondary });
            _dtpRepTo = new DateTimePicker { Location = new Point(256, 12), Width = 128, Format = DateTimePickerFormat.Custom, CustomFormat = "yyyy-MM-dd", Font = Theme.FontMono };
            filterBar.Controls.Add(_dtpRepTo);

            _cmbStatus = new ComboBox
            {
                Location = new Point(398, 12),
                Width = 175,
                DropDownStyle = ComboBoxStyle.DropDownList,
                BackColor = Theme.BgInput,
                ForeColor = Theme.TextPrimary,
                Font = Theme.FontSmall
            };
            _cmbStatus.Items.AddRange(new object[]
            {
                "vendidos|Todos Vendidos",
                "premiado|Premiados",
                "pendiente|Pendientes",
                "pagado|Pagados",
                "anulado|Anulados"
            });
            _cmbStatus.SelectedIndex = 0;
            filterBar.Controls.Add(_cmbStatus);

            _txtTicketSearch = Theme.CreateTextBox(true);
            _txtTicketSearch.Location = new Point(584, 12);
            _txtTicketSearch.Width = 180;
            filterBar.Controls.Add(_txtTicketSearch);

            Button btnBuscar = Theme.CreatePrimaryButton("Consultar", 32);
            btnBuscar.Width = 105;
            btnBuscar.Location = new Point(774, 11);
            btnBuscar.Click += async delegate { await RefreshTicketsAndReportAsync(); };
            filterBar.Controls.Add(btnBuscar);

            // KPI Strip
            TableLayoutPanel kpiRow = new TableLayoutPanel
            {
                Dock = DockStyle.Top,
                Height = 82,
                ColumnCount = 5,
                RowCount = 1,
                BackColor = Theme.BgCanvas,
                Padding = new Padding(0, 8, 0, 8)
            };
            for (int i = 0; i < 5; i++)
            {
                kpiRow.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 20f));
            }
            _viewTickets.Controls.Add(kpiRow);
            kpiRow.BringToFront();

            _lblKpiVentas = AddKpiCard(kpiRow, 0, "Ventas Brutas", Theme.TextPrimary);
            _lblKpiComision = AddKpiCard(kpiRow, 1, "Comision", Theme.TextPrimary);
            _lblKpiPremios = AddKpiCard(kpiRow, 2, "Premios Generados", Theme.AmberText);
            _lblKpiPorPagar = AddKpiCard(kpiRow, 3, "Premios Por Pagar", Theme.RoseText);
            _lblKpiNeto = AddKpiCard(kpiRow, 4, "Balance Neto", Theme.EmeraldText);

            // Action strip at bottom
            Panel bottomActions = new Panel { Dock = DockStyle.Bottom, Height = 50, BackColor = Theme.BgSurface, Padding = new Padding(10, 8, 10, 8) };
            _viewTickets.Controls.Add(bottomActions);

            Button btnReprint = Theme.CreateSecondaryButton("Reimprimir Seleccionado", 34);
            btnReprint.Width = 195;
            btnReprint.Location = new Point(10, 8);
            btnReprint.Click += delegate
            {
                Ticket t = GetSelectedTicketRow();
                if (t == null) return;
                TryPrintWithFeedback(t, true);
            };
            bottomActions.Controls.Add(btnReprint);

            Button btnPay = Theme.CreatePrimaryButton("Pagar Premio Seleccionado", 34);
            btnPay.Width = 215;
            btnPay.Location = new Point(216, 8);
            btnPay.Click += async delegate
            {
                Ticket t = GetSelectedTicketRow();
                if (t == null) return;
                if (t.status != "premiado")
                {
                    MessageBox.Show("Solo se pueden pagar tickets en estado Premiado.", "MHplay", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return;
                }
                try
                {
                    Ticket paid = await _api.PayTicketAsync(t.id);
                    MessageBox.Show("Premio pagado: " + FormatHelpers.FormatMoney(paid.total_prize, paid.currency), "Pago Confirmado", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    await RefreshTicketsAndReportAsync();
                }
                catch (Exception ex)
                {
                    MessageBox.Show(ex.Message, "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                }
            };
            bottomActions.Controls.Add(btnPay);

            Button btnVoid = Theme.CreateDangerButton("Anular Ticket Pendiente", 34);
            btnVoid.Width = 195;
            btnVoid.Location = new Point(442, 8);
            btnVoid.Click += async delegate
            {
                Ticket t = GetSelectedTicketRow();
                if (t == null) return;
                if (t.status != "pendiente")
                {
                    MessageBox.Show("Solo se pueden anular tickets en estado Pendiente.", "MHplay", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return;
                }
                if (MessageBox.Show("¿Seguro que deseas anular el ticket " + t.serial + "?", "Confirmar Anulacion", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes)
                {
                    return;
                }
                try
                {
                    await _api.VoidTicketAsync(t.id, "Anulado desde Taquilla Windows");
                    await RefreshTicketsAndReportAsync();
                }
                catch (Exception ex)
                {
                    MessageBox.Show(ex.Message, "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                }
            };
            bottomActions.Controls.Add(btnVoid);

            _gridTickets = new DataGridView { Dock = DockStyle.Fill };
            Theme.StyleDataGrid(_gridTickets);
            _gridTickets.Columns.Add("colSerial", "Serial");
            _gridTickets.Columns.Add("colPin", "PIN");
            _gridTickets.Columns.Add("colDate", "Fecha");
            _gridTickets.Columns.Add("colSummary", "Jugadas");
            _gridTickets.Columns.Add("colBet", "Apostado");
            _gridTickets.Columns.Add("colPrize", "Premio");
            _gridTickets.Columns.Add("colStatus", "Estado");
            _viewTickets.Controls.Add(_gridTickets);
            _gridTickets.BringToFront();
        }

        private Label AddKpiCard(TableLayoutPanel parent, int col, string title, Color valueColor)
        {
            Panel card = new Panel
            {
                Dock = DockStyle.Fill,
                Margin = new Padding(4, 0, 4, 0),
                BackColor = Theme.BgCard,
                BorderStyle = BorderStyle.FixedSingle,
                Padding = new Padding(10, 6, 10, 6)
            };
            Label lTitle = new Label { Text = title, Location = new Point(10, 8), AutoSize = true, Font = Theme.FontSmall, ForeColor = Theme.TextMuted };
            Label lVal = new Label { Text = "Bs. 0,00", Location = new Point(10, 30), AutoSize = true, Font = Theme.FontHeading, ForeColor = valueColor };
            card.Controls.Add(lTitle);
            card.Controls.Add(lVal);
            parent.Controls.Add(card, col, 0);
            return lVal;
        }

        // =====================================================================
        // TAB 3: RESULTADOS OFICIALES
        // =====================================================================
        private void BuildResultadosView()
        {
            _viewResultados = new Panel { Dock = DockStyle.Fill, BackColor = Theme.BgCanvas };
            _panelContent.Controls.Add(_viewResultados);

            Panel bar = new Panel { Dock = DockStyle.Top, Height = 52, BackColor = Theme.BgSurface, Padding = new Padding(10) };
            _viewResultados.Controls.Add(bar);

            bar.Controls.Add(new Label { Text = "Fecha de Sorteos:", Location = new Point(10, 15), AutoSize = true, ForeColor = Theme.TextSecondary });
            _dtpResDate = new DateTimePicker { Location = new Point(140, 12), Width = 135, Format = DateTimePickerFormat.Custom, CustomFormat = "yyyy-MM-dd", Font = Theme.FontMono };
            bar.Controls.Add(_dtpResDate);

            Button btnLoadRes = Theme.CreatePrimaryButton("Actualizar Resultados", 32);
            btnLoadRes.Width = 180;
            btnLoadRes.Location = new Point(290, 10);
            btnLoadRes.Click += async delegate { await RefreshResultsAsync(); };
            bar.Controls.Add(btnLoadRes);

            _gridResults = new DataGridView { Dock = DockStyle.Fill };
            Theme.StyleDataGrid(_gridResults);
            _gridResults.Columns.Add("colDateTime", "Fecha / Hora");
            _gridResults.Columns.Add("colProd", "Producto");
            _gridResults.Columns.Add("colWinner", "Animalito Ganador");
            _gridResults.Columns.Add("colCount", "Ganadores");
            _gridResults.Columns.Add("colPayout", "Total Premios");
            _viewResultados.Controls.Add(_gridResults);
            _gridResults.BringToFront();
        }

        // =====================================================================
        // TAB 4: IMPRESORA TERMICA
        // =====================================================================
        private void BuildImpresoraView()
        {
            _viewImpresora = new Panel { Dock = DockStyle.Fill, BackColor = Theme.BgCanvas, AutoScroll = true };
            _panelContent.Controls.Add(_viewImpresora);

            Panel card = new Panel
            {
                Location = new Point(16, 16),
                Size = new Size(680, 520),
                BackColor = Theme.BgSurface,
                BorderStyle = BorderStyle.FixedSingle,
                Padding = new Padding(20)
            };
            _viewImpresora.Controls.Add(card);

            Label lblH = new Label { Text = "Configuracion de Impresora Termica (58mm / 80mm)", Location = new Point(20, 16), AutoSize = true, Font = Theme.FontTitle, ForeColor = Theme.TextPrimary };
            card.Controls.Add(lblH);

            int y = 62;
            AddFieldLabel(card, "Impresora instalada en Windows:", 20, y);
            _cmbPrinter = new ComboBox { Location = new Point(260, y - 3), Width = 390, DropDownStyle = ComboBoxStyle.DropDownList, BackColor = Theme.BgInput, ForeColor = Theme.TextPrimary, Font = Theme.FontSmall };
            foreach (string p in ThermalPrinter.GetInstalledPrinters())
            {
                _cmbPrinter.Items.Add(p);
            }
            if (_cmbPrinter.Items.Count > 0)
            {
                int idx = _cmbPrinter.FindStringExact(_config.PrinterName ?? "");
                _cmbPrinter.SelectedIndex = idx >= 0 ? idx : 0;
            }
            card.Controls.Add(_cmbPrinter);

            y += 42;
            AddFieldLabel(card, "Motor de Impresion Silenciosa:", 20, y);
            _cmbPrintMode = new ComboBox { Location = new Point(260, y - 3), Width = 390, DropDownStyle = ComboBoxStyle.DropDownList, BackColor = Theme.BgInput, ForeColor = Theme.TextPrimary, Font = Theme.FontSmall };
            _cmbPrintMode.Items.Add("ESC/POS Directo RAW (Mas rapido, sin dialogo)");
            _cmbPrintMode.Items.Add("Windows GDI Silencioso (Compatible con cualquier impresora)");
            _cmbPrintMode.SelectedIndex = _config.UseRawEscPos ? 0 : 1;
            card.Controls.Add(_cmbPrintMode);

            y += 42;
            AddFieldLabel(card, "Ancho de Papel:", 20, y);
            _cmbPaperWidth = new ComboBox { Location = new Point(260, y - 3), Width = 170, DropDownStyle = ComboBoxStyle.DropDownList, BackColor = Theme.BgInput, ForeColor = Theme.TextPrimary, Font = Theme.FontSmall };
            _cmbPaperWidth.Items.AddRange(new object[] { "58mm", "80mm" });
            _cmbPaperWidth.SelectedIndex = 0;
            card.Controls.Add(_cmbPaperWidth);

            AddFieldLabel(card, "Copias:", 450, y);
            _cmbCopies = new ComboBox { Location = new Point(515, y - 3), Width = 135, DropDownStyle = ComboBoxStyle.DropDownList, BackColor = Theme.BgInput, ForeColor = Theme.TextPrimary, Font = Theme.FontSmall };
            _cmbCopies.Items.AddRange(new object[] { "1", "2", "3" });
            _cmbCopies.SelectedIndex = 0;
            card.Controls.Add(_cmbCopies);

            y += 42;
            AddFieldLabel(card, "Encabezado del Ticket:", 20, y);
            _txtHeaderTitle = Theme.CreateTextBox(false);
            _txtHeaderTitle.Location = new Point(260, y - 3);
            _txtHeaderTitle.Width = 390;
            card.Controls.Add(_txtHeaderTitle);

            y += 42;
            AddFieldLabel(card, "Subtitulo / Agencia:", 20, y);
            _txtHeaderSubtitle = Theme.CreateTextBox(false);
            _txtHeaderSubtitle.Location = new Point(260, y - 3);
            _txtHeaderSubtitle.Width = 390;
            card.Controls.Add(_txtHeaderSubtitle);

            y += 42;
            AddFieldLabel(card, "Nota al pie del Ticket:", 20, y);
            _txtFooterNote = Theme.CreateTextBox(false);
            _txtFooterNote.Location = new Point(260, y - 3);
            _txtFooterNote.Width = 390;
            card.Controls.Add(_txtFooterNote);

            y += 46;
            _chkAutoPrint = new CheckBox { Text = "Imprimir automaticamente al vender (F2)", Location = new Point(260, y), AutoSize = true, ForeColor = Theme.TextPrimary, Checked = true };
            card.Controls.Add(_chkAutoPrint);

            y += 30;
            _chkShowQr = new CheckBox { Text = "Incluir codigo de verificacion en el pie", Location = new Point(260, y), AutoSize = true, ForeColor = Theme.TextPrimary, Checked = true };
            card.Controls.Add(_chkShowQr);

            y += 46;
            Button btnSavePr = Theme.CreatePrimaryButton("Guardar Configuracion", 38);
            btnSavePr.Width = 210;
            btnSavePr.Location = new Point(20, y);
            btnSavePr.Click += async delegate { await SavePrinterSettingsAsync(); };
            card.Controls.Add(btnSavePr);

            Button btnTestPr = Theme.CreateSecondaryButton("Imprimir Ticket de Prueba", 38);
            btnTestPr.Width = 220;
            btnTestPr.Location = new Point(244, y);
            btnTestPr.Click += delegate { PrintTestTicket(); };
            card.Controls.Add(btnTestPr);

            _lblPrinterFeedback = new Label
            {
                Location = new Point(20, y + 48),
                Size = new Size(630, 34),
                Font = Theme.FontSmall,
                ForeColor = Theme.EmeraldText,
                Text = ""
            };
            card.Controls.Add(_lblPrinterFeedback);
        }

        private void AddFieldLabel(Control parent, string text, int x, int y)
        {
            parent.Controls.Add(new Label { Text = text, Location = new Point(x, y), AutoSize = true, Font = Theme.FontSmall, ForeColor = Theme.TextSecondary });
        }

        // =====================================================================
        // DATA LOADING & POS LOGIC
        // =====================================================================
        private async Task LoadInitialDataAsync()
        {
            try
            {
                List<LotteryProduct> allProds = await _api.GetProductsAsync();
                _products = allProds.FindAll(delegate(LotteryProduct p) { return p.active == 1; });
                _printerSettings = await _api.GetPrinterSettingsAsync();
                ApplyPrinterSettingsToForm();

                if (_products.Count > 0)
                {
                    _selectedProduct = _products[0];
                }

                await ReloadPosDrawsAsync();
                RenderProductButtons();
                RenderHoursButtons();
                RenderAnimalBoard();
                RefreshSlipGrid();
            }
            catch (Exception ex)
            {
                _lblPosFeedback.ForeColor = Theme.RoseText;
                _lblPosFeedback.Text = "Error cargando datos: " + ex.Message;
            }
        }

        private void ApplyPrinterSettingsToForm()
        {
            if (_printerSettings == null) return;
            _cmbPaperWidth.SelectedIndex = (_printerSettings.paper_width == "80mm") ? 1 : 0;
            int copyIdx = _cmbCopies.FindStringExact(_printerSettings.copies.ToString());
            _cmbCopies.SelectedIndex = copyIdx >= 0 ? copyIdx : 0;
            _txtHeaderTitle.Text = _printerSettings.header_title ?? "MHPLAY TAQUILLA";
            _txtHeaderSubtitle.Text = _printerSettings.header_subtitle ?? "Taquilla Oficial de Animalitos";
            _txtFooterNote.Text = _printerSettings.footer_note ?? "Conserve su ticket. Valido por 3 dias.";
            _chkAutoPrint.Checked = _printerSettings.auto_print == 1;
            _chkShowQr.Checked = _printerSettings.show_qr == 1;
        }

        private async Task ReloadPosDrawsAsync()
        {
            try
            {
                string dateIso = _dtpPosDate.Value.ToString("yyyy-MM-dd");
                _todayDraws = await _api.GetDrawsAsync(dateIso);
            }
            catch
            {
                _todayDraws = new List<DrawResult>();
            }
            SelectFirstOpenHour();
            RenderHoursButtons();
        }

        private HashSet<string> GetClosedTimesForSelectedProduct()
        {
            var closed = new HashSet<string>();
            if (_selectedProduct == null) return closed;
            string dateIso = _dtpPosDate.Value.ToString("yyyy-MM-dd");
            foreach (DrawResult d in _todayDraws)
            {
                if (d.product_id == _selectedProduct.id && d.draw_date == dateIso)
                {
                    closed.Add(d.draw_time);
                }
            }
            return closed;
        }

        private void SelectFirstOpenHour()
        {
            _selectedDrawTimes.Clear();
            if (_selectedProduct == null) return;
            var closed = GetClosedTimesForSelectedProduct();
            foreach (string t in _selectedProduct.draw_times)
            {
                if (!closed.Contains(t))
                {
                    _selectedDrawTimes.Add(t);
                    break;
                }
            }
        }

        private void ToggleAllOpenHours()
        {
            if (_selectedProduct == null) return;
            var closed = GetClosedTimesForSelectedProduct();
            var open = new List<string>();
            foreach (string t in _selectedProduct.draw_times)
            {
                if (!closed.Contains(t)) open.Add(t);
            }
            _selectedDrawTimes.Clear();
            if (open.Count == 0) return;

            if (open.Count > 1 && _flowHours.Tag as string != "all")
            {
                foreach (string t in open) _selectedDrawTimes.Add(t);
                _flowHours.Tag = "all";
            }
            else
            {
                _selectedDrawTimes.Add(open[0]);
                _flowHours.Tag = "one";
            }
            RenderHoursButtons();
        }

        private void RenderProductButtons()
        {
            _flowProducts.SuspendLayout();
            _flowProducts.Controls.Clear();
            foreach (LotteryProduct prod in _products)
            {
                LotteryProduct captured = prod;
                bool active = (_selectedProduct != null && _selectedProduct.id == captured.id);
                Button b = new Button
                {
                    Text = captured.name + " (" + captured.payout_multiplier.ToString("0") + "x)",
                    Height = 36,
                    AutoSize = true,
                    Padding = new Padding(8, 0, 8, 0),
                    Margin = new Padding(0, 0, 6, 4),
                    FlatStyle = FlatStyle.Flat,
                    BackColor = active ? Theme.Emerald : Theme.BgSurface,
                    ForeColor = active ? Color.White : Theme.TextPrimary,
                    Font = Theme.FontSmall,
                    Cursor = Cursors.Hand
                };
                b.FlatAppearance.BorderColor = active ? Theme.EmeraldText : Theme.BorderSubtle;
                b.Click += delegate
                {
                    _selectedProduct = captured;
                    SelectFirstOpenHour();
                    RenderProductButtons();
                    RenderHoursButtons();
                    RenderAnimalBoard();
                    _txtQuickNumber.Focus();
                };
                _flowProducts.Controls.Add(b);
            }
            _flowProducts.ResumeLayout();
        }

        private void RenderHoursButtons()
        {
            _flowHours.SuspendLayout();
            _flowHours.Controls.Clear();
            if (_selectedProduct == null)
            {
                _flowHours.ResumeLayout();
                return;
            }
            var closed = GetClosedTimesForSelectedProduct();
            foreach (string t in _selectedProduct.draw_times)
            {
                string captured = t;
                bool isClosed = closed.Contains(captured);
                bool isSelected = _selectedDrawTimes.Contains(captured);

                Button b = new Button
                {
                    Text = FormatHelpers.FormatDrawTime12h(captured),
                    Height = 30,
                    Width = 88,
                    Margin = new Padding(0, 0, 6, 4),
                    FlatStyle = FlatStyle.Flat,
                    Enabled = !isClosed,
                    BackColor = isClosed ? Theme.BgInput : (isSelected ? Theme.EmeraldBg : Theme.BgSurface),
                    ForeColor = isClosed ? Theme.TextMuted : (isSelected ? Theme.EmeraldText : Theme.TextPrimary),
                    Font = isClosed ? new Font(Theme.FontSmall, FontStyle.Strikeout) : Theme.FontSmall,
                    Cursor = isClosed ? Cursors.Default : Cursors.Hand
                };
                b.FlatAppearance.BorderColor = isSelected ? Theme.Emerald : Theme.BorderSubtle;
                b.Click += delegate
                {
                    if (_selectedDrawTimes.Contains(captured)) _selectedDrawTimes.Remove(captured);
                    else _selectedDrawTimes.Add(captured);
                    RenderHoursButtons();
                };
                _flowHours.Controls.Add(b);
            }
            _flowHours.ResumeLayout();
        }

        private void RenderAnimalBoard()
        {
            _flowAnimals.SuspendLayout();
            _flowAnimals.Controls.Clear();
            if (_selectedProduct == null)
            {
                _flowAnimals.ResumeLayout();
                return;
            }
            string q = (_txtAnimalFilter.Text ?? "").Trim().ToLowerInvariant();
            foreach (AnimalitoEntry a in _selectedProduct.animals)
            {
                if (!string.IsNullOrEmpty(q) &&
                    !a.number.ToLowerInvariant().Contains(q) &&
                    !a.name.ToLowerInvariant().Contains(q))
                {
                    continue;
                }

                AnimalitoEntry captured = a;
                int countInSlip = 0;
                foreach (DraftPlay p in _plays)
                {
                    if (p.ProductId == _selectedProduct.id && p.AnimalNumber == captured.number)
                    {
                        countInSlip++;
                    }
                }

                Button btn = new Button
                {
                    Width = 104,
                    Height = 52,
                    Margin = new Padding(3),
                    FlatStyle = FlatStyle.Flat,
                    TextAlign = ContentAlignment.MiddleLeft,
                    BackColor = countInSlip > 0 ? Theme.EmeraldBg : Theme.BgInput,
                    ForeColor = Theme.TextPrimary,
                    Font = Theme.FontSmall,
                    Cursor = Cursors.Hand,
                    Text = captured.number + (countInSlip > 0 ? "  x" + countInSlip : "") + "\n" + captured.name
                };
                btn.FlatAppearance.BorderColor = countInSlip > 0 ? Theme.Emerald : Theme.BorderSubtle;
                btn.Click += delegate
                {
                    AddAnimalPlay(captured.number);
                    _txtQuickNumber.Focus();
                };
                _flowAnimals.Controls.Add(btn);
            }
            _flowAnimals.ResumeLayout();
        }

        private void SubmitQuickEntry()
        {
            string raw = (_txtQuickNumber.Text ?? "").Trim();
            if (string.IsNullOrEmpty(raw)) return;
            string[] tokens = raw.Split(new char[] { ' ', ',', ';', '\t' }, StringSplitOptions.RemoveEmptyEntries);
            foreach (string token in tokens)
            {
                AddAnimalPlay(token);
            }
            _txtQuickNumber.Text = "";
            _txtQuickNumber.Focus();
        }

        private void AddAnimalPlay(string rawNumber)
        {
            if (_selectedProduct == null) return;
            _lblPosFeedback.Text = "";

            if (_selectedDrawTimes.Count == 0)
            {
                _lblPosFeedback.ForeColor = Theme.RoseText;
                _lblPosFeedback.Text = "Selecciona al menos un horario de sorteo abierto.";
                return;
            }

            string norm = FormatHelpers.NormalizeAnimalNumber(rawNumber);
            AnimalitoEntry found = _selectedProduct.animals.Find(delegate(AnimalitoEntry a) { return a.number == norm; });
            if (found == null)
            {
                _lblPosFeedback.ForeColor = Theme.RoseText;
                _lblPosFeedback.Text = "Numero '" + rawNumber + "' no existe en " + _selectedProduct.name + ".";
                return;
            }

            double amt;
            if (!double.TryParse(_txtAmount.Text.Replace(',', '.'), NumberStyles.Any, CultureInfo.InvariantCulture, out amt) ||
                amt < _selectedProduct.min_bet || amt > _selectedProduct.max_bet)
            {
                _lblPosFeedback.ForeColor = Theme.RoseText;
                _lblPosFeedback.Text = "Monto invalido (" + _selectedProduct.min_bet + " a " + _selectedProduct.max_bet + ").";
                return;
            }

            string dateIso = _dtpPosDate.Value.ToString("yyyy-MM-dd");
            foreach (string time in _selectedDrawTimes)
            {
                string key = _selectedProduct.id + "-" + dateIso + "-" + time + "-" + found.number;
                DraftPlay existing = _plays.Find(delegate(DraftPlay p) { return p.Key == key; });
                if (existing != null)
                {
                    existing.Amount = Math.Round(existing.Amount + amt, 2);
                }
                else
                {
                    _plays.Add(new DraftPlay
                    {
                        Key = key,
                        ProductId = _selectedProduct.id,
                        ProductName = _selectedProduct.name,
                        ProductCode = _selectedProduct.code,
                        DrawDate = dateIso,
                        DrawTime = time,
                        AnimalNumber = found.number,
                        AnimalName = found.name,
                        Amount = Math.Round(amt, 2),
                        PayoutMultiplier = _selectedProduct.payout_multiplier,
                        Currency = _selectedProduct.currency
                    });
                }
            }

            RefreshSlipGrid();
            RenderAnimalBoard();
        }

        private void RefreshSlipGrid()
        {
            _gridSlip.Rows.Clear();
            double total = 0;
            double maxPrize = 0;
            string curr = (_selectedProduct != null) ? _selectedProduct.currency : "Bs.";

            foreach (DraftPlay p in _plays)
            {
                total += p.Amount;
                maxPrize += p.Amount * p.PayoutMultiplier;
                _gridSlip.Rows.Add(
                    "#" + p.AnimalNumber + " " + p.AnimalName,
                    p.ProductCode + " " + FormatHelpers.FormatDrawTime12h(p.DrawTime),
                    FormatHelpers.FormatMoney(p.Amount, p.Currency)
                );
            }

            _lblSlipSummary.Text = _plays.Count + (_plays.Count == 1 ? " jugada" : " jugadas") + " · Doble clic para quitar";
            _lblPotentialPrize.Text = "Premio maximo posible: " + FormatHelpers.FormatMoney(maxPrize, curr);
            _lblTotal.Text = "TOTAL: " + FormatHelpers.FormatMoney(total, curr);
            _btnSellPrint.Enabled = _plays.Count > 0;
        }

        private async Task SellTicketAsync()
        {
            if (_plays.Count == 0 || !_btnSellPrint.Enabled) return;
            _btnSellPrint.Enabled = false;
            _btnSellPrint.Text = "Registrando...";
            _lblPosFeedback.Text = "";

            try
            {
                Ticket sold = await _api.CreateTicketAsync(_user.id, _plays);
                _lastSoldTicket = sold;
                _btnReprintLast.Enabled = true;
                _plays.Clear();
                RefreshSlipGrid();
                RenderAnimalBoard();

                _lblPosFeedback.ForeColor = Theme.EmeraldText;
                _lblPosFeedback.Text = "Ticket " + sold.serial + " vendido · " + FormatHelpers.FormatMoney(sold.total_amount, sold.currency);

                if (_printerSettings != null && _printerSettings.auto_print == 1)
                {
                    TryPrintWithFeedback(sold, false);
                }
                _txtQuickNumber.Focus();
            }
            catch (Exception ex)
            {
                _lblPosFeedback.ForeColor = Theme.RoseText;
                _lblPosFeedback.Text = ex.Message;
            }
            finally
            {
                _btnSellPrint.Text = (_printerSettings != null && _printerSettings.auto_print == 1)
                    ? "Vender e Imprimir (F2)"
                    : "Vender Ticket (F2)";
                _btnSellPrint.Enabled = _plays.Count > 0;
            }
        }

        private void ReprintLastTicket()
        {
            if (_lastSoldTicket == null) return;
            TryPrintWithFeedback(_lastSoldTicket, true);
        }

        private void TryPrintWithFeedback(Ticket ticket, bool showDialogOnError)
        {
            try
            {
                ThermalPrinter.PrintTicket(ticket, _printerSettings, _config);
            }
            catch (Exception ex)
            {
                if (showDialogOnError)
                {
                    MessageBox.Show("Error de impresion: " + ex.Message, "Impresora Termica", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                }
                else
                {
                    _lblPosFeedback.ForeColor = Theme.AmberText;
                    _lblPosFeedback.Text = "Ticket " + ticket.serial + " vendido (impresora: " + ex.Message + ")";
                }
            }
        }

        private void OnGlobalKeyDown(object sender, KeyEventArgs e)
        {
            if (!_viewVender.Visible) return;
            if (e.KeyCode == Keys.F2)
            {
                e.Handled = true;
                Task ignored = SellTicketAsync();
            }
            else if (e.KeyCode == Keys.F4)
            {
                e.Handled = true;
                OpenVerifyPayDialog();
            }
            else if (e.KeyCode == Keys.F8)
            {
                e.Handled = true;
                ReprintLastTicket();
            }
        }

        // =====================================================================
        // VERIFY & PAY WINNER DIALOG (F4)
        // =====================================================================
        private void OpenVerifyPayDialog()
        {
            Form dlg = new Form
            {
                Text = "Verificar y Pagar Ticket Premiado",
                StartPosition = FormStartPosition.CenterParent,
                FormBorderStyle = FormBorderStyle.FixedDialog,
                MaximizeBox = false,
                MinimizeBox = false,
                ClientSize = new Size(460, 310),
                BackColor = Theme.BgSurface,
                ForeColor = Theme.TextPrimary,
                Font = Theme.FontBody
            };

            dlg.Controls.Add(new Label { Text = "Serial (TK-...) o PIN de 6 digitos:", Location = new Point(18, 16), AutoSize = true, Font = Theme.FontSmall, ForeColor = Theme.TextSecondary });

            TextBox txtQ = Theme.CreateTextBox(true);
            txtQ.Location = new Point(18, 40);
            txtQ.Size = new Size(310, 32);
            dlg.Controls.Add(txtQ);

            Button btnFind = Theme.CreatePrimaryButton("Buscar", 32);
            btnFind.Location = new Point(338, 39);
            btnFind.Width = 104;
            dlg.Controls.Add(btnFind);

            Label lblInfo = new Label
            {
                Location = new Point(18, 86),
                Size = new Size(424, 145),
                BackColor = Theme.BgInput,
                BorderStyle = BorderStyle.FixedSingle,
                Padding = new Padding(10),
                Font = Theme.FontMono,
                ForeColor = Theme.TextPrimary,
                Text = "Ingresa el serial o PIN y pulsa Buscar."
            };
            dlg.Controls.Add(lblInfo);

            Button btnPayNow = Theme.CreatePrimaryButton("Pagar Premio Ahora", 38);
            btnPayNow.Location = new Point(18, 250);
            btnPayNow.Width = 220;
            btnPayNow.Enabled = false;
            dlg.Controls.Add(btnPayNow);

            Button btnReprint = Theme.CreateSecondaryButton("Reimprimir", 38);
            btnReprint.Location = new Point(250, 250);
            btnReprint.Width = 110;
            btnReprint.Enabled = false;
            dlg.Controls.Add(btnReprint);

            Ticket currentFound = null;

            btnFind.Click += async delegate
            {
                btnPayNow.Enabled = false;
                btnReprint.Enabled = false;
                currentFound = null;
                try
                {
                    currentFound = await _api.VerifyTicketAsync(txtQ.Text);
                    lblInfo.ForeColor = (currentFound.status == "premiado") ? Theme.EmeraldText : Theme.TextPrimary;
                    lblInfo.Text =
                        "SERIAL:  " + currentFound.serial + "\n" +
                        "AGENCIA: " + currentFound.agency_name + "\n" +
                        "ESTADO:  " + FormatHelpers.StatusLabel(currentFound.status).ToUpperInvariant() + "\n" +
                        "JUGADO:  " + FormatHelpers.FormatMoney(currentFound.total_amount, currentFound.currency) + "\n" +
                        "PREMIO:  " + FormatHelpers.FormatMoney(currentFound.total_prize, currentFound.currency);
                    btnReprint.Enabled = true;
                    btnPayNow.Enabled = (currentFound.status == "premiado");
                }
                catch (Exception ex)
                {
                    lblInfo.ForeColor = Theme.RoseText;
                    lblInfo.Text = ex.Message;
                }
            };

            btnPayNow.Click += async delegate
            {
                if (currentFound == null) return;
                try
                {
                    currentFound = await _api.PayTicketAsync(currentFound.id);
                    lblInfo.ForeColor = Theme.EmeraldText;
                    lblInfo.Text = "PREMIO PAGADO EXITOSAMENTE\n\nSERIAL: " + currentFound.serial + "\nMONTO:  " + FormatHelpers.FormatMoney(currentFound.total_prize, currentFound.currency);
                    btnPayNow.Enabled = false;
                }
                catch (Exception ex)
                {
                    MessageBox.Show(ex.Message, "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                }
            };

            btnReprint.Click += delegate
            {
                if (currentFound != null) TryPrintWithFeedback(currentFound, true);
            };

            dlg.AcceptButton = btnFind;
            dlg.ShowDialog(this);
        }

        // =====================================================================
        // TICKETS, CUADRE, RESULTS & PRINTER HANDLERS
        // =====================================================================
        private Ticket GetSelectedTicketRow()
        {
            if (_gridTickets.SelectedRows.Count == 0) return null;
            int idx = _gridTickets.SelectedRows[0].Index;
            if (idx < 0 || idx >= _loadedTickets.Count) return null;
            return _loadedTickets[idx];
        }

        private async Task RefreshTicketsAndReportAsync()
        {
            try
            {
                string fromIso = _dtpRepFrom.Value.ToString("yyyy-MM-dd");
                string toIso = _dtpRepTo.Value.ToString("yyyy-MM-dd");
                string statusRaw = (_cmbStatus.SelectedItem != null) ? _cmbStatus.SelectedItem.ToString() : "vendidos|Todos";
                string statusCode = statusRaw.Split('|')[0];

                SalesReportResponse rep = await _api.GetReportsAsync(fromIso, toIso);
                if (rep != null && rep.summary != null)
                {
                    _lblKpiVentas.Text = FormatHelpers.FormatMoney(rep.summary.gross_sales, "Bs.");
                    _lblKpiComision.Text = FormatHelpers.FormatMoney(rep.summary.total_commission, "Bs.");
                    _lblKpiPremios.Text = FormatHelpers.FormatMoney(rep.summary.prizes_generated, "Bs.");
                    _lblKpiPorPagar.Text = FormatHelpers.FormatMoney(rep.summary.prizes_unpaid, "Bs.");
                    _lblKpiNeto.Text = FormatHelpers.FormatMoney(rep.summary.net_profit, "Bs.");
                }

                _loadedTickets = await _api.GetTicketsAsync(statusCode, fromIso, toIso, _txtTicketSearch.Text);
                _gridTickets.Rows.Clear();
                foreach (Ticket t in _loadedTickets)
                {
                    string summary = (t.items != null ? t.items.Count : 0) + " jugada(s)";
                    if (t.items != null && t.items.Count > 0)
                    {
                        summary += ": " + t.items[0].product_code + " #" + t.items[0].animal_number;
                        if (t.items.Count > 1) summary += " +" + (t.items.Count - 1);
                    }
                    string created = (t.created_at != null && t.created_at.Length >= 16) ? t.created_at.Substring(0, 16) : (t.created_at ?? "");
                    _gridTickets.Rows.Add(
                        t.serial,
                        t.verification_code,
                        created,
                        summary,
                        FormatHelpers.FormatMoney(t.total_amount, t.currency),
                        t.total_prize > 0 ? FormatHelpers.FormatMoney(t.total_prize, t.currency) : "—",
                        FormatHelpers.StatusLabel(t.status)
                    );
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show("Error consultando tickets: " + ex.Message, "MHplay", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private async Task RefreshResultsAsync()
        {
            try
            {
                string dateIso = _dtpResDate.Value.ToString("yyyy-MM-dd");
                List<DrawResult> draws = await _api.GetDrawsAsync(dateIso);
                _gridResults.Rows.Clear();
                foreach (DrawResult d in draws)
                {
                    _gridResults.Rows.Add(
                        d.draw_date + " · " + FormatHelpers.FormatDrawTime12h(d.draw_time),
                        d.product_name + " (" + d.product_code + ")",
                        "#" + d.winning_number + " " + d.winning_animal,
                        d.winning_tickets_count.ToString(),
                        FormatHelpers.FormatMoney(d.total_payout, "Bs.")
                    );
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show("Error consultando resultados: " + ex.Message, "MHplay", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private async Task SavePrinterSettingsAsync()
        {
            _lblPrinterFeedback.Text = "";
            _config.PrinterName = (_cmbPrinter.SelectedItem != null) ? _cmbPrinter.SelectedItem.ToString() : "";
            _config.UseRawEscPos = (_cmbPrintMode.SelectedIndex == 0);
            _config.Save();

            var next = new ServerPrinterSettings
            {
                paper_width = (_cmbPaperWidth.SelectedIndex == 1) ? "80mm" : "58mm",
                copies = int.Parse(_cmbCopies.SelectedItem != null ? _cmbCopies.SelectedItem.ToString() : "1"),
                header_title = _txtHeaderTitle.Text.Trim(),
                header_subtitle = _txtHeaderSubtitle.Text.Trim(),
                footer_note = _txtFooterNote.Text.Trim(),
                auto_print = _chkAutoPrint.Checked ? 1 : 0,
                show_qr = _chkShowQr.Checked ? 1 : 0
            };

            try
            {
                _printerSettings = await _api.SavePrinterSettingsAsync(next);
                _lblPrinterFeedback.ForeColor = Theme.EmeraldText;
                _lblPrinterFeedback.Text = "Configuracion guardada correctamente.";
            }
            catch (Exception ex)
            {
                _lblPrinterFeedback.ForeColor = Theme.RoseText;
                _lblPrinterFeedback.Text = "Guardado local OK, pero fallo sincronizar con servidor: " + ex.Message;
            }
        }

        private void PrintTestTicket()
        {
            _config.PrinterName = (_cmbPrinter.SelectedItem != null) ? _cmbPrinter.SelectedItem.ToString() : "";
            _config.UseRawEscPos = (_cmbPrintMode.SelectedIndex == 0);

            var previewSettings = new ServerPrinterSettings
            {
                paper_width = (_cmbPaperWidth.SelectedIndex == 1) ? "80mm" : "58mm",
                copies = 1,
                header_title = _txtHeaderTitle.Text.Trim(),
                header_subtitle = _txtHeaderSubtitle.Text.Trim(),
                footer_note = _txtFooterNote.Text.Trim(),
                show_qr = _chkShowQr.Checked ? 1 : 0
            };

            var sample = new Ticket
            {
                serial = "TK-PRUEBA-0001",
                verification_code = "492817",
                agency_name = _user.name,
                agency_code = _user.code,
                currency = "Bs.",
                total_amount = 120,
                created_at = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"),
                items = new List<TicketItem>
                {
                    new TicketItem { product_name = "Guacharo Activo", product_code = "GA", draw_time = "11:00", animal_number = "75", animal_name = "Guacharo", amount = 50 },
                    new TicketItem { product_name = "Lotto Activo", product_code = "LA", draw_time = "12:00", animal_number = "05", animal_name = "Leon", amount = 70 }
                }
            };

            try
            {
                ThermalPrinter.PrintTicket(sample, previewSettings, _config);
                _lblPrinterFeedback.ForeColor = Theme.EmeraldText;
                _lblPrinterFeedback.Text = "Ticket de prueba enviado a la impresora termica.";
            }
            catch (Exception ex)
            {
                _lblPrinterFeedback.ForeColor = Theme.RoseText;
                _lblPrinterFeedback.Text = ex.Message;
            }
        }
    }
}
