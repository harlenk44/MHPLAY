using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Globalization;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace MHplayTaquilla
{
    public class MainPosForm : Form
    {
        private class DrawOption
        {
            public string Key { get; set; }
            public LotteryProduct Product { get; set; }
            public string DrawTime { get; set; }
            public string Period { get; set; } // M, T, N
            public bool Closed { get; set; }
        }

        private readonly ApiClient _api;
        private readonly HierarchyNode _user;
        private readonly LocalConfig _config;

        private List<LotteryProduct> _products = new List<LotteryProduct>();
        private List<DrawResult> _todayDraws = new List<DrawResult>();
        private List<TopeJugada> _topes = new List<TopeJugada>();
        private List<DrawOption> _allDrawOptions = new List<DrawOption>();
        private readonly HashSet<string> _selectedDrawKeys = new HashSet<string>();
        private ServerPrinterSettings _printerSettings = new ServerPrinterSettings();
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

        // 3-Column POS Controls
        private TableLayoutPanel _posGrid;
        private TableLayoutPanel _tblZeroRow;
        private Panel _boardScrollHost;
        private TableLayoutPanel _tblAnimals;

        private TextBox _txtQuickNumber;
        private TextBox _txtAmount;
        private CheckBox _chkAllDraws;
        private CheckBox _chkPeriodM;
        private CheckBox _chkPeriodT;
        private CheckBox _chkPeriodN;
        private Button _btnModeAnimalitos;
        private Button _btnModeLoterias;
        private Button _btnModeTripleta;
        private ComboBox _cmbFilterLottery;
        private DateTimePicker _dtpPosDate;
        private Panel _drawsScrollHost;
        private readonly Dictionary<string, CheckBox> _drawCheckboxes = new Dictionary<string, CheckBox>();
        private bool _suppressDrawEvents;
        private string _centerMode = "animalitos";

        private ComboBox _cmbCurrency;
        private Button _btnReprintLast;
        private Panel _bannerTotal;
        private Label _lblTotalBanner;
        private Label _lblJugadasCount;
        private DataGridView _gridSlip;
        private Label _lblPotentialPrize;
        private Label _lblPosFeedback;
        private Button _btnSellPrint;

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
            MinimumSize = new Size(1060, 700);
            BackColor = Color.FromArgb(20, 23, 36);
            ForeColor = Theme.TextPrimary;
            Font = Theme.FontBody;

            // Top Bar
            Panel topBar = new Panel
            {
                Dock = DockStyle.Top,
                Height = 58,
                BackColor = Color.FromArgb(27, 31, 48),
                Padding = new Padding(14, 8, 14, 8)
            };
            Controls.Add(topBar);

            PictureBox picLogo = new PictureBox
            {
                Size = new Size(40, 40),
                Location = new Point(14, 9),
                SizeMode = PictureBoxSizeMode.Zoom,
                BackColor = Color.FromArgb(27, 31, 48)
            };
            Image logo = Theme.LoadLogo();
            if (logo != null) picLogo.Image = logo;
            topBar.Controls.Add(picLogo);

            Label lblBrand = new Label
            {
                Text = "MHplay",
                Location = new Point(62, 6),
                AutoSize = true,
                Font = Theme.FontTitle,
                ForeColor = Theme.TextPrimary
            };
            topBar.Controls.Add(lblBrand);

            Label lblAgency = new Label
            {
                Text = _user.name + " · Tope: " + FormatHelpers.FormatMoney(_user.max_bet_limit, "Bs."),
                Location = new Point(62, 32),
                AutoSize = true,
                Font = Theme.FontSmall,
                ForeColor = Theme.EmeraldText
            };
            topBar.Controls.Add(lblAgency);

            // Navigation tabs: Ventas | Reportes | Resultados | Herramientas
            _btnTabVender = CreateNavButton("Ventas", 270);
            _btnTabTickets = CreateNavButton("Reportes", 374);
            _btnTabResultados = CreateNavButton("Resultados", 482);
            _btnTabImpresora = CreateNavButton("Herramientas", 602);

            _btnTabVender.Click += delegate { SwitchTab("vender"); };
            _btnTabTickets.Click += async delegate { SwitchTab("tickets"); await RefreshTicketsAndReportAsync(); };
            _btnTabResultados.Click += async delegate { SwitchTab("resultados"); await RefreshResultsAsync(); };
            _btnTabImpresora.Click += delegate { SwitchTab("impresora"); };

            topBar.Controls.Add(_btnTabVender);
            topBar.Controls.Add(_btnTabTickets);
            topBar.Controls.Add(_btnTabResultados);
            topBar.Controls.Add(_btnTabImpresora);

            Button btnLogout = Theme.CreateDangerButton("Salir", 34);
            btnLogout.Width = 96;
            btnLogout.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            btnLogout.Location = new Point(topBar.Width - 112, 12);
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
                BackColor = Color.FromArgb(20, 23, 36),
                Padding = new Padding(10)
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
                Location = new Point(x, 11),
                Height = 36,
                AutoSize = true,
                MinimumSize = new Size(94, 36),
                Padding = new Padding(10, 0, 10, 0),
                FlatStyle = FlatStyle.Flat,
                BackColor = Color.FromArgb(27, 31, 48),
                ForeColor = Theme.TextSecondary,
                Font = Theme.FontBodyBold,
                Cursor = Cursors.Hand
            };
            btn.FlatAppearance.BorderColor = Color.FromArgb(48, 56, 82);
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
                btn.BackColor = Color.FromArgb(42, 48, 71);
                btn.ForeColor = Color.White;
                btn.FlatAppearance.BorderColor = Theme.IndigoAccent;
            }
            else
            {
                btn.BackColor = Color.FromArgb(27, 31, 48);
                btn.ForeColor = Theme.TextSecondary;
                btn.FlatAppearance.BorderColor = Color.FromArgb(48, 56, 82);
            }
        }

        // =====================================================================
        // TAB 1: VENTAS (3 COLUMNAS IDENTICAS A LA ESTRUCTURA SOLICITADA)
        // =====================================================================
        private void BuildVenderView()
        {
            _viewVender = new Panel { Dock = DockStyle.Fill, BackColor = Color.FromArgb(20, 23, 36) };
            _panelContent.Controls.Add(_viewVender);

            _posGrid = new TableLayoutPanel
            {
                Dock = DockStyle.Fill,
                ColumnCount = 3,
                RowCount = 1,
                BackColor = Color.FromArgb(20, 23, 36)
            };
            _posGrid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 34f));
            _posGrid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 34f));
            _posGrid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 32f));
            _posGrid.RowStyles.Add(new RowStyle(SizeType.Percent, 100f));
            _viewVender.Controls.Add(_posGrid);

            BuildLeftBoardColumn();
            BuildCenterDrawsColumn();
            BuildRightTicketColumn();
        }

        private void BuildLeftBoardColumn()
        {
            // Clean neutral card for Animalitos 0, 00, 1..36 (+ extras)
            Panel leftCard = new Panel
            {
                Dock = DockStyle.Fill,
                Margin = new Padding(0, 0, 6, 0),
                BackColor = Color.FromArgb(17, 23, 36),
                BorderStyle = BorderStyle.FixedSingle,
                Padding = new Padding(6)
            };
            _posGrid.Controls.Add(leftCard, 0, 0);

            // Top 0 & 00 Row
            _tblZeroRow = new TableLayoutPanel
            {
                Dock = DockStyle.Top,
                Height = 50,
                ColumnCount = 2,
                RowCount = 1,
                BackColor = Color.FromArgb(17, 23, 36),
                Margin = new Padding(0)
            };
            _tblZeroRow.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50f));
            _tblZeroRow.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50f));
            _tblZeroRow.RowStyles.Add(new RowStyle(SizeType.Percent, 100f));
            leftCard.Controls.Add(_tblZeroRow);

            // Scrollable 3-column Animalitos Grid (1..36 + extras)
            _boardScrollHost = new Panel
            {
                Dock = DockStyle.Fill,
                AutoScroll = true,
                BackColor = Color.FromArgb(17, 23, 36),
                Padding = new Padding(0, 4, 0, 0)
            };
            leftCard.Controls.Add(_boardScrollHost);
            _boardScrollHost.BringToFront();

            _tblAnimals = new TableLayoutPanel
            {
                Dock = DockStyle.Top,
                AutoSize = true,
                ColumnCount = 3,
                BackColor = Color.FromArgb(17, 23, 36)
            };
            _tblAnimals.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 33.33f));
            _tblAnimals.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 33.33f));
            _tblAnimals.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 33.34f));
            _boardScrollHost.Controls.Add(_tblAnimals);
        }

        private void BuildCenterDrawsColumn()
        {
            Panel centerCard = new Panel
            {
                Dock = DockStyle.Fill,
                Margin = new Padding(3, 0, 3, 0),
                BackColor = Color.FromArgb(30, 34, 53),
                BorderStyle = BorderStyle.FixedSingle
            };
            _posGrid.Controls.Add(centerCard, 1, 0);

            // Top Entry Strip (No. / Monto / +) using TableLayoutPanel so nothing clips
            Panel entryHeader = new Panel
            {
                Dock = DockStyle.Top,
                Height = 62,
                BackColor = Color.FromArgb(28, 92, 88),
                Padding = new Padding(8, 12, 8, 12)
            };
            entryHeader.Paint += delegate(object s, PaintEventArgs pe)
            {
                if (entryHeader.ClientRectangle.Width <= 0 || entryHeader.ClientRectangle.Height <= 0) return;
                using (LinearGradientBrush br = new LinearGradientBrush(
                    entryHeader.ClientRectangle,
                    Color.FromArgb(35, 50, 77),
                    Color.FromArgb(29, 142, 93),
                    LinearGradientMode.Horizontal))
                {
                    pe.Graphics.FillRectangle(br, entryHeader.ClientRectangle);
                }
            };
            centerCard.Controls.Add(entryHeader);

            TableLayoutPanel entryTbl = new TableLayoutPanel
            {
                Dock = DockStyle.Fill,
                ColumnCount = 5,
                RowCount = 1,
                BackColor = Color.Transparent
            };
            entryTbl.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            entryTbl.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50f));
            entryTbl.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            entryTbl.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50f));
            entryTbl.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 48f));
            entryTbl.RowStyles.Add(new RowStyle(SizeType.Percent, 100f));
            entryHeader.Controls.Add(entryTbl);

            Label lblNo = new Label
            {
                Text = "No.:",
                AutoSize = true,
                Anchor = AnchorStyles.Left,
                Margin = new Padding(0, 0, 4, 0),
                Font = Theme.FontBodyBold,
                ForeColor = Color.White,
                BackColor = Color.Transparent
            };
            entryTbl.Controls.Add(lblNo, 0, 0);

            _txtQuickNumber = new TextBox
            {
                Dock = DockStyle.Fill,
                Margin = new Padding(0, 3, 8, 3),
                BackColor = Color.FromArgb(37, 42, 66),
                ForeColor = Color.White,
                BorderStyle = BorderStyle.FixedSingle,
                Font = new Font("Consolas", 13f, FontStyle.Bold)
            };
            _txtQuickNumber.KeyDown += delegate(object s, KeyEventArgs ke)
            {
                if (ke.KeyCode == Keys.Enter)
                {
                    ke.SuppressKeyPress = true;
                    SubmitQuickEntry();
                }
            };
            entryTbl.Controls.Add(_txtQuickNumber, 1, 0);

            Label lblMonto = new Label
            {
                Text = "Monto:",
                AutoSize = true,
                Anchor = AnchorStyles.Left,
                Margin = new Padding(0, 0, 4, 0),
                Font = Theme.FontBodyBold,
                ForeColor = Color.White,
                BackColor = Color.Transparent
            };
            entryTbl.Controls.Add(lblMonto, 2, 0);

            _txtAmount = new TextBox
            {
                Dock = DockStyle.Fill,
                Margin = new Padding(0, 3, 8, 3),
                Text = "20",
                BackColor = Color.FromArgb(37, 42, 66),
                ForeColor = Color.White,
                BorderStyle = BorderStyle.FixedSingle,
                Font = new Font("Consolas", 13f, FontStyle.Bold)
            };
            _txtAmount.KeyDown += delegate(object s, KeyEventArgs ke)
            {
                if (ke.KeyCode == Keys.Enter)
                {
                    ke.SuppressKeyPress = true;
                    SubmitQuickEntry();
                }
            };
            entryTbl.Controls.Add(_txtAmount, 3, 0);

            Button btnPlus = new Button
            {
                Text = "+",
                Dock = DockStyle.Fill,
                Margin = new Padding(0),
                FlatStyle = FlatStyle.Flat,
                BackColor = Theme.Emerald,
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 16f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnPlus.FlatAppearance.BorderSize = 0;
            btnPlus.Click += delegate { SubmitQuickEntry(); };
            entryTbl.Controls.Add(btnPlus, 4, 0);

            // Filter Strip (Todos, Animalitos/Loterias/Tripleta, M/T/N, Fecha)
            Panel filterStrip = new Panel
            {
                Dock = DockStyle.Top,
                Height = 80,
                BackColor = Color.FromArgb(37, 41, 64),
                Padding = new Padding(8, 6, 8, 6)
            };
            centerCard.Controls.Add(filterStrip);
            filterStrip.BringToFront();

            Panel filterRow1 = new Panel { Dock = DockStyle.Top, Height = 34, BackColor = Color.Transparent };
            filterStrip.Controls.Add(filterRow1);

            _chkAllDraws = new CheckBox
            {
                Text = "Todos",
                Location = new Point(2, 6),
                AutoSize = true,
                ForeColor = Color.White,
                Font = Theme.FontSmall
            };
            _chkAllDraws.CheckedChanged += delegate { if (!_suppressDrawEvents) ToggleAllDrawsFromCheckbox(); };
            filterRow1.Controls.Add(_chkAllDraws);

            _btnModeAnimalitos = CreateModePill("Animalitos", 76, true);
            _btnModeLoterias = CreateModePill("Loterias", 162, false);
            _btnModeTripleta = CreateModePill("Tripleta", 242, false);

            _btnModeAnimalitos.Click += delegate { SetCenterMode("animalitos"); };
            _btnModeLoterias.Click += delegate { SetCenterMode("loterias"); };
            _btnModeTripleta.Click += delegate { SetCenterMode("tripleta"); };

            filterRow1.Controls.Add(_btnModeAnimalitos);
            filterRow1.Controls.Add(_btnModeLoterias);
            filterRow1.Controls.Add(_btnModeTripleta);

            Panel filterRow2 = new Panel { Dock = DockStyle.Bottom, Height = 32, BackColor = Color.Transparent };
            filterStrip.Controls.Add(filterRow2);

            _chkPeriodM = new CheckBox { Text = "M", Location = new Point(2, 6), AutoSize = true, ForeColor = Color.White, Font = Theme.FontSmall };
            _chkPeriodT = new CheckBox { Text = "T", Location = new Point(44, 6), AutoSize = true, ForeColor = Color.White, Font = Theme.FontSmall };
            _chkPeriodN = new CheckBox { Text = "N", Location = new Point(84, 6), AutoSize = true, ForeColor = Color.White, Font = Theme.FontSmall };

            _chkPeriodM.CheckedChanged += delegate { if (!_suppressDrawEvents) TogglePeriod("M", _chkPeriodM.Checked); };
            _chkPeriodT.CheckedChanged += delegate { if (!_suppressDrawEvents) TogglePeriod("T", _chkPeriodT.Checked); };
            _chkPeriodN.CheckedChanged += delegate { if (!_suppressDrawEvents) TogglePeriod("N", _chkPeriodN.Checked); };

            filterRow2.Controls.Add(_chkPeriodM);
            filterRow2.Controls.Add(_chkPeriodT);
            filterRow2.Controls.Add(_chkPeriodN);

            _cmbFilterLottery = new ComboBox
            {
                Location = new Point(126, 4),
                Width = 104,
                DropDownStyle = ComboBoxStyle.DropDownList,
                BackColor = Color.FromArgb(23, 26, 43),
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 8.5f),
                Visible = false
            };
            _cmbFilterLottery.SelectedIndexChanged += delegate { RenderDrawChecklist(); };
            filterRow2.Controls.Add(_cmbFilterLottery);

            _dtpPosDate = new DateTimePicker
            {
                Dock = DockStyle.Right,
                Width = 108,
                Format = DateTimePickerFormat.Custom,
                CustomFormat = "yyyy-MM-dd",
                Font = new Font("Consolas", 9f)
            };
            _dtpPosDate.ValueChanged += async delegate { await ReloadPosDrawsAsync(); };
            filterRow2.Controls.Add(_dtpPosDate);

            // Bottom 4 Action Buttons: RESULTADOS | ANULA | PAGAR | TRAER
            TableLayoutPanel bottomBar = new TableLayoutPanel
            {
                Dock = DockStyle.Bottom,
                Height = 64,
                ColumnCount = 4,
                RowCount = 1,
                BackColor = Color.FromArgb(23, 26, 43),
                Padding = new Padding(6)
            };
            for (int i = 0; i < 4; i++) bottomBar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 25f));
            centerCard.Controls.Add(bottomBar);

            AddCenterBottomBtn(bottomBar, 0, "RESULTADOS", Theme.BlueAction, async delegate
            {
                SwitchTab("resultados");
                await RefreshResultsAsync();
            });
            AddCenterBottomBtn(bottomBar, 1, "ANULA", Color.FromArgb(44, 51, 77), delegate { OpenVoidDialog(); });
            AddCenterBottomBtn(bottomBar, 2, "PAGAR", Color.FromArgb(44, 51, 77), delegate { OpenVerifyPayDialog(); });
            AddCenterBottomBtn(bottomBar, 3, "TRAER", Theme.BlueAction, delegate { OpenBringTicketDialog(); });

            // Scrollable Checklist of Draws (Lottery + Time)
            _drawsScrollHost = new Panel
            {
                Dock = DockStyle.Fill,
                AutoScroll = true,
                BackColor = Color.FromArgb(30, 34, 53),
                Padding = new Padding(10, 6, 10, 6)
            };
            centerCard.Controls.Add(_drawsScrollHost);
            _drawsScrollHost.BringToFront();
        }

        private Button CreateModePill(string text, int x, bool active)
        {
            Button b = new Button
            {
                Text = text,
                Location = new Point(x, 6),
                Height = 26,
                Width = 82,
                FlatStyle = FlatStyle.Flat,
                BackColor = active ? Theme.IndigoAccent : Color.FromArgb(37, 41, 64),
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            b.FlatAppearance.BorderColor = Theme.IndigoAccent;
            b.FlatAppearance.BorderSize = 1;
            return b;
        }

        private void AddCenterBottomBtn(TableLayoutPanel parent, int col, string text, Color bg, EventHandler click)
        {
            Button b = new Button
            {
                Text = text,
                Dock = DockStyle.Fill,
                Margin = new Padding(3),
                FlatStyle = FlatStyle.Flat,
                BackColor = bg,
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            b.FlatAppearance.BorderColor = Color.FromArgb(72, 82, 118);
            b.FlatAppearance.BorderSize = 1;
            b.Click += click;
            parent.Controls.Add(b, col, 0);
        }

        private void BuildRightTicketColumn()
        {
            Panel rightCard = new Panel
            {
                Dock = DockStyle.Fill,
                Margin = new Padding(6, 0, 0, 0),
                BackColor = Color.FromArgb(24, 28, 44),
                BorderStyle = BorderStyle.FixedSingle,
                Padding = new Padding(8)
            };
            _posGrid.Controls.Add(rightCard, 2, 0);

            // Top TICKET + Currency + F8 + Limpiar
            Panel head = new Panel { Dock = DockStyle.Top, Height = 34, BackColor = Color.FromArgb(24, 28, 44) };
            rightCard.Controls.Add(head);

            Label lblTicket = new Label
            {
                Text = "TICKET",
                Location = new Point(2, 6),
                AutoSize = true,
                Font = Theme.FontHeading,
                ForeColor = Color.FromArgb(129, 140, 248)
            };
            head.Controls.Add(lblTicket);

            _cmbCurrency = new ComboBox
            {
                Location = new Point(78, 5),
                Width = 62,
                DropDownStyle = ComboBoxStyle.DropDownList,
                BackColor = Color.FromArgb(18, 21, 33),
                ForeColor = Color.White,
                Font = Theme.FontSmall
            };
            _cmbCurrency.Items.AddRange(new object[] { "Bs.", "$" });
            _cmbCurrency.SelectedIndex = 0;
            _cmbCurrency.SelectedIndexChanged += delegate { RefreshSlipGrid(); };
            head.Controls.Add(_cmbCurrency);

            _btnReprintLast = Theme.CreateSecondaryButton("F8", 26);
            _btnReprintLast.Width = 44;
            _btnReprintLast.Location = new Point(150, 3);
            _btnReprintLast.Enabled = false;
            _btnReprintLast.Click += delegate { ReprintLastTicket(); };
            head.Controls.Add(_btnReprintLast);

            Button btnClearSlip = Theme.CreateDangerButton("Limpiar", 26);
            btnClearSlip.Width = 72;
            btnClearSlip.Location = new Point(200, 3);
            btnClearSlip.Click += delegate
            {
                _plays.Clear();
                RefreshSlipGrid();
                RenderAnimalBoard();
            };
            head.Controls.Add(btnClearSlip);
            head.Resize += delegate
            {
                btnClearSlip.Left = Math.Max(150, head.ClientSize.Width - btnClearSlip.Width - 2);
                _btnReprintLast.Left = btnClearSlip.Left - _btnReprintLast.Width - 6;
            };

            // Gradient TOTAL / JUGADAS Banner
            _bannerTotal = new Panel
            {
                Dock = DockStyle.Top,
                Height = 52,
                Margin = new Padding(0, 4, 0, 6),
                BackColor = Color.FromArgb(14, 106, 211)
            };
            _bannerTotal.Paint += delegate(object s, PaintEventArgs pe)
            {
                if (_bannerTotal.ClientRectangle.Width <= 0 || _bannerTotal.ClientRectangle.Height <= 0) return;
                using (LinearGradientBrush br = new LinearGradientBrush(
                    _bannerTotal.ClientRectangle,
                    Color.FromArgb(14, 106, 211),
                    Color.FromArgb(18, 165, 113),
                    LinearGradientMode.Horizontal))
                {
                    pe.Graphics.FillRectangle(br, _bannerTotal.ClientRectangle);
                }
            };
            rightCard.Controls.Add(_bannerTotal);
            _bannerTotal.BringToFront();

            _lblTotalBanner = new Label
            {
                Text = "TOTAL: Bs. 0,00",
                Location = new Point(12, 13),
                AutoSize = true,
                BackColor = Color.Transparent,
                ForeColor = Color.White,
                Font = new Font("Consolas", 13.5f, FontStyle.Bold)
            };
            _bannerTotal.Controls.Add(_lblTotalBanner);

            _lblJugadasCount = new Label
            {
                Text = "JUGADAS: 0",
                Location = new Point(220, 16),
                AutoSize = true,
                BackColor = Color.Transparent,
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold)
            };
            _bannerTotal.Controls.Add(_lblJugadasCount);
            _bannerTotal.Resize += delegate
            {
                _lblJugadasCount.Left = Math.Max(180, _bannerTotal.ClientSize.Width - _lblJugadasCount.Width - 14);
            };

            // Footer with feedback, prize, Sell CTA
            Panel slipFooter = new Panel
            {
                Dock = DockStyle.Bottom,
                Height = 118,
                BackColor = Color.FromArgb(18, 21, 33),
                Padding = new Padding(6)
            };
            rightCard.Controls.Add(slipFooter);

            _lblPosFeedback = new Label
            {
                Location = new Point(6, 4),
                Size = new Size(slipFooter.ClientSize.Width - 12, 34),
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right,
                Font = Theme.FontSmall,
                ForeColor = Theme.EmeraldText,
                Text = ""
            };
            slipFooter.Controls.Add(_lblPosFeedback);

            _lblPotentialPrize = new Label
            {
                Location = new Point(6, 40),
                Size = new Size(slipFooter.ClientSize.Width - 12, 22),
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right,
                Font = Theme.FontSmall,
                ForeColor = Theme.TextSecondary,
                Text = "Premio maximo posible: Bs. 0,00"
            };
            slipFooter.Controls.Add(_lblPotentialPrize);

            _btnSellPrint = Theme.CreatePrimaryButton("Vender e Imprimir (F2)", 44);
            _btnSellPrint.Dock = DockStyle.Bottom;
            _btnSellPrint.Font = Theme.FontHeading;
            _btnSellPrint.Click += async delegate { await SellTicketAsync(); };
            slipFooter.Controls.Add(_btnSellPrint);

            // Slip DataGridView
            _gridSlip = new DataGridView { Dock = DockStyle.Fill };
            Theme.StyleDataGrid(_gridSlip);
            _gridSlip.Columns.Add("colPlay", "Jugada");
            _gridSlip.Columns.Add("colDraw", "Sorteo");
            _gridSlip.Columns.Add("colAmt", "Apuesta");
            _gridSlip.Columns["colPlay"].FillWeight = 44;
            _gridSlip.Columns["colDraw"].FillWeight = 32;
            _gridSlip.Columns["colAmt"].FillWeight = 24;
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
            rightCard.Controls.Add(_gridSlip);
            _gridSlip.BringToFront();
        }

        // =====================================================================
        // TAB 2: MIS TICKETS Y CUADRE DE CAJA
        // =====================================================================
        private void BuildTicketsView()
        {
            _viewTickets = new Panel { Dock = DockStyle.Fill, BackColor = Theme.BgCanvas };
            _panelContent.Controls.Add(_viewTickets);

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
        // TAB 4: HERRAMIENTAS (IMPRESORA TERMICA)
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
        // DATA LOADING & UNIFIED DRAWS LOGIC
        // =====================================================================
        private async Task LoadInitialDataAsync()
        {
            try
            {
                List<LotteryProduct> allProds = await _api.GetProductsAsync();
                _products = allProds.FindAll(delegate(LotteryProduct p) { return p.active == 1; });
                _topes = await _api.GetTopesAsync();
                _printerSettings = await _api.GetPrinterSettingsAsync();
                ApplyPrinterSettingsToForm();

                _cmbFilterLottery.Items.Clear();
                _cmbFilterLottery.Items.Add("0|Todas las loterias");
                foreach (LotteryProduct p in _products)
                {
                    _cmbFilterLottery.Items.Add(p.id + "|" + p.name);
                }
                if (_cmbFilterLottery.Items.Count > 0) _cmbFilterLottery.SelectedIndex = 0;

                await ReloadPosDrawsAsync();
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
            RebuildDrawOptionsList();
            RenderDrawChecklist();
        }

        private void RebuildDrawOptionsList()
        {
            string dateIso = _dtpPosDate.Value.ToString("yyyy-MM-dd");
            var closedKeys = new HashSet<string>();
            foreach (DrawResult d in _todayDraws)
            {
                if (d.draw_date == dateIso)
                {
                    closedKeys.Add(d.product_id + "__" + d.draw_time);
                }
            }

            _allDrawOptions = new List<DrawOption>();
            foreach (LotteryProduct prod in _products)
            {
                foreach (string t in prod.draw_times)
                {
                    string key = prod.id + "__" + t;
                    int h = 12;
                    string[] parts = t.Split(':');
                    if (parts.Length > 0) int.TryParse(parts[0], out h);
                    string period = h < 12 ? "M" : (h < 18 ? "T" : "N");

                    _allDrawOptions.Add(new DrawOption
                    {
                        Key = key,
                        Product = prod,
                        DrawTime = t,
                        Period = period,
                        Closed = closedKeys.Contains(key)
                    });
                }
            }

            _allDrawOptions.Sort(delegate(DrawOption a, DrawOption b)
            {
                int cmp = string.CompareOrdinal(a.DrawTime, b.DrawTime);
                return cmp != 0 ? cmp : a.Product.id.CompareTo(b.Product.id);
            });

            // Keep existing open selections or auto-select first open draw
            var validSelected = new HashSet<string>();
            foreach (DrawOption opt in _allDrawOptions)
            {
                if (!opt.Closed && _selectedDrawKeys.Contains(opt.Key))
                {
                    validSelected.Add(opt.Key);
                }
            }
            _selectedDrawKeys.Clear();
            if (validSelected.Count > 0)
            {
                foreach (string k in validSelected) _selectedDrawKeys.Add(k);
            }
            else
            {
                foreach (DrawOption opt in _allDrawOptions)
                {
                    if (!opt.Closed)
                    {
                        _selectedDrawKeys.Add(opt.Key);
                        break;
                    }
                }
            }
        }

        private void SetCenterMode(string mode)
        {
            _centerMode = mode;
            _btnModeAnimalitos.BackColor = (mode == "animalitos") ? Theme.IndigoAccent : Color.FromArgb(37, 41, 64);
            _btnModeLoterias.BackColor = (mode == "loterias") ? Theme.IndigoAccent : Color.FromArgb(37, 41, 64);
            _btnModeTripleta.BackColor = (mode == "tripleta") ? Theme.IndigoAccent : Color.FromArgb(37, 41, 64);
            _cmbFilterLottery.Visible = (mode == "loterias");
            if (mode != "loterias" && _cmbFilterLottery.Items.Count > 0)
            {
                _cmbFilterLottery.SelectedIndex = 0;
            }
            RenderDrawChecklist();
        }

        private void RenderDrawChecklist()
        {
            _drawsScrollHost.SuspendLayout();
            _drawsScrollHost.Controls.Clear();
            _drawCheckboxes.Clear();

            int filterProdId = 0;
            if (_centerMode == "loterias" && _cmbFilterLottery.SelectedItem != null)
            {
                string raw = _cmbFilterLottery.SelectedItem.ToString();
                int.TryParse(raw.Split('|')[0], out filterProdId);
            }

            int y = 4;
            foreach (DrawOption opt in _allDrawOptions)
            {
                if (filterProdId > 0 && opt.Product.id != filterProdId) continue;

                DrawOption captured = opt;
                bool isChecked = !captured.Closed && _selectedDrawKeys.Contains(captured.Key);

                CheckBox chk = new CheckBox
                {
                    Location = new Point(6, y),
                    Width = _drawsScrollHost.ClientSize.Width - 28,
                    Height = 26,
                    Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right,
                    Enabled = !captured.Closed,
                    Checked = isChecked,
                    Text = captured.Product.name + " " + FormatHelpers.FormatDrawTime12h(captured.DrawTime) +
                           (captured.Closed ? " (Cerrado)" : " (" + captured.Product.payout_multiplier.ToString("0") + "x)"),
                    ForeColor = captured.Closed ? Theme.TextMuted : Color.White,
                    Font = captured.Closed ? new Font(Theme.FontSmall, FontStyle.Strikeout) : Theme.FontBodyBold,
                    Cursor = captured.Closed ? Cursors.Default : Cursors.Hand
                };
                chk.CheckedChanged += delegate
                {
                    if (_suppressDrawEvents || captured.Closed) return;
                    if (chk.Checked) _selectedDrawKeys.Add(captured.Key);
                    else _selectedDrawKeys.Remove(captured.Key);
                    RenderAnimalBoard();
                };
                _drawsScrollHost.Controls.Add(chk);
                _drawCheckboxes[captured.Key] = chk;
                y += 28;
            }

            _drawsScrollHost.ResumeLayout();
        }

        private void ToggleAllDrawsFromCheckbox()
        {
            _suppressDrawEvents = true;
            bool checkAll = _chkAllDraws.Checked;
            _selectedDrawKeys.Clear();
            foreach (DrawOption opt in _allDrawOptions)
            {
                if (!opt.Closed && checkAll)
                {
                    _selectedDrawKeys.Add(opt.Key);
                }
                if (_drawCheckboxes.ContainsKey(opt.Key))
                {
                    _drawCheckboxes[opt.Key].Checked = checkAll && !opt.Closed;
                }
            }
            _chkPeriodM.Checked = checkAll;
            _chkPeriodT.Checked = checkAll;
            _chkPeriodN.Checked = checkAll;
            _suppressDrawEvents = false;
            RenderAnimalBoard();
        }

        private void TogglePeriod(string period, bool check)
        {
            _suppressDrawEvents = true;
            foreach (DrawOption opt in _allDrawOptions)
            {
                if (opt.Closed || opt.Period != period) continue;
                if (check) _selectedDrawKeys.Add(opt.Key);
                else _selectedDrawKeys.Remove(opt.Key);

                if (_drawCheckboxes.ContainsKey(opt.Key))
                {
                    _drawCheckboxes[opt.Key].Checked = check;
                }
            }
            _suppressDrawEvents = false;
            RenderAnimalBoard();
        }

        private List<AnimalitoEntry> GetActiveBoardAnimals()
        {
            LotteryProduct refProd = null;
            foreach (DrawOption opt in _allDrawOptions)
            {
                if (_selectedDrawKeys.Contains(opt.Key) && opt.Product.animals != null && opt.Product.animals.Count > 38)
                {
                    refProd = opt.Product;
                    break;
                }
            }
            if (refProd == null)
            {
                foreach (DrawOption opt in _allDrawOptions)
                {
                    if (_selectedDrawKeys.Contains(opt.Key) && opt.Product.animals != null && opt.Product.animals.Count > 0)
                    {
                        refProd = opt.Product;
                        break;
                    }
                }
            }
            if (refProd == null)
            {
                foreach (LotteryProduct p in _products)
                {
                    if (p.animals != null && p.animals.Count > 0)
                    {
                        refProd = p;
                        break;
                    }
                }
            }
            if (refProd != null && refProd.animals != null && refProd.animals.Count > 0)
            {
                return refProd.animals;
            }

            var fallback = new List<AnimalitoEntry>();
            fallback.Add(new AnimalitoEntry { number = "0", name = "Delfin" });
            fallback.Add(new AnimalitoEntry { number = "00", name = "Ballena" });
            for (int i = 1; i <= 36; i++)
            {
                string key = i < 10 ? "0" + i.ToString() : i.ToString();
                string nm = FallbackAnimalNames.ContainsKey(key) ? FallbackAnimalNames[key] : "";
                fallback.Add(new AnimalitoEntry { number = key, name = nm });
            }
            return fallback;
        }

        private void RenderAnimalBoard()
        {
            List<AnimalitoEntry> animals = GetActiveBoardAnimals();

            _tblZeroRow.SuspendLayout();
            _tblZeroRow.Controls.Clear();
            _tblAnimals.SuspendLayout();
            _tblAnimals.Controls.Clear();
            _tblAnimals.RowStyles.Clear();

            var mainList = new List<AnimalitoEntry>();
            int zeroCol = 0;

            foreach (AnimalitoEntry a in animals)
            {
                if (a.number == "0" || a.number == "00")
                {
                    if (zeroCol < 2)
                    {
                        Button zb = CreateAnimalTileButton(a);
                        _tblZeroRow.Controls.Add(zb, zeroCol, 0);
                        zeroCol++;
                    }
                }
                else
                {
                    mainList.Add(a);
                }
            }

            int rows = (int)Math.Ceiling(mainList.Count / 3.0);
            _tblAnimals.RowCount = Math.Max(1, rows);
            for (int r = 0; r < rows; r++)
            {
                _tblAnimals.RowStyles.Add(new RowStyle(SizeType.Absolute, 48f));
            }

            for (int i = 0; i < mainList.Count; i++)
            {
                AnimalitoEntry a = mainList[i];
                Button b = CreateAnimalTileButton(a);
                _tblAnimals.Controls.Add(b, i % 3, i / 3);
            }

            _tblZeroRow.ResumeLayout();
            _tblAnimals.ResumeLayout();
        }

        private static readonly Dictionary<string, string> FallbackAnimalNames = new Dictionary<string, string>
        {
            { "0", "Delfin" }, { "00", "Ballena" }, { "01", "Carnero" }, { "02", "Toro" }, { "03", "Ciempies" },
            { "04", "Alacran" }, { "05", "Leon" }, { "06", "Rana" }, { "07", "Perico" }, { "08", "Raton" },
            { "09", "Aguila" }, { "10", "Tigre" }, { "11", "Gato" }, { "12", "Caballo" }, { "13", "Mono" },
            { "14", "Paloma" }, { "15", "Zorro" }, { "16", "Oso" }, { "17", "Pavo" }, { "18", "Burro" },
            { "19", "Chivo" }, { "20", "Cochino" }, { "21", "Gallo" }, { "22", "Camello" }, { "23", "Cebra" },
            { "24", "Iguana" }, { "25", "Gallina" }, { "26", "Vaca" }, { "27", "Perro" }, { "28", "Zamuro" },
            { "29", "Elefante" }, { "30", "Caiman" }, { "31", "Lapa" }, { "32", "Ardilla" }, { "33", "Pescado" },
            { "34", "Venado" }, { "35", "Jirafa" }, { "36", "Culebra" }, { "37", "Hormiga" }, { "38", "Escorpion" },
            { "39", "Conejo" }, { "40", "Avispa" }, { "41", "Canguro" }, { "42", "Tucan" }, { "43", "Mariposa" },
            { "44", "Chiguire" }, { "45", "Garza" }, { "46", "Puma" }, { "47", "Pavo Real" }, { "48", "Puercoespin" },
            { "49", "Pereza" }, { "50", "Canario" }, { "51", "Pelicano" }, { "52", "Pulpo" }, { "53", "Caracol" },
            { "54", "Grillo" }, { "55", "Oso Horm." }, { "56", "Tiburon" }, { "57", "Pato" }, { "58", "Ciervo" },
            { "59", "Pantera" }, { "60", "Camaleon" }, { "61", "Panda" }, { "62", "Cachicamo" }, { "63", "Cangrejo" },
            { "64", "Gavilan" }, { "65", "Arana" }, { "66", "Lobo" }, { "67", "Avestruz" }, { "68", "Jaguar" },
            { "69", "Nutria" }, { "70", "Bisonte" }, { "71", "Guacamaya" }, { "72", "Gorila" }, { "73", "Hipopotamo" },
            { "74", "Turpial" }, { "75", "Guacharo" }
        };

        private Button CreateAnimalTileButton(AnimalitoEntry a)
        {
            int countInSlip = 0;
            foreach (DraftPlay p in _plays)
            {
                if (p.AnimalNumber == a.number) countInSlip++;
            }

            AnimalitoEntry captured = a;
            string displayName = !string.IsNullOrWhiteSpace(captured.name)
                ? captured.name
                : (FallbackAnimalNames.ContainsKey(captured.number ?? "") ? FallbackAnimalNames[captured.number] : "");

            Button btn = new Button
            {
                Dock = DockStyle.Fill,
                Margin = new Padding(1),
                Padding = new Padding(4, 2, 4, 2),
                FlatStyle = FlatStyle.Flat,
                UseCompatibleTextRendering = true,
                TextAlign = ContentAlignment.MiddleLeft,
                BackColor = countInSlip > 0 ? Theme.EmeraldBg : Color.FromArgb(24, 32, 50),
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 8f, FontStyle.Bold),
                Cursor = Cursors.Hand,
                Text = captured.number + (countInSlip > 0 ? "  x" + countInSlip : "") + Environment.NewLine + displayName
            };
            btn.FlatAppearance.BorderColor = countInSlip > 0 ? Theme.Emerald : Color.FromArgb(46, 56, 80);
            btn.FlatAppearance.BorderSize = 1;
            btn.Click += delegate
            {
                AddAnimalPlays(new List<string> { captured.number });
                _txtQuickNumber.Focus();
            };
            return btn;
        }

        private void SubmitQuickEntry()
        {
            string raw = (_txtQuickNumber.Text ?? "").Trim();
            if (string.IsNullOrEmpty(raw)) return;
            string[] tokens = raw.Split(new char[] { ' ', ',', ';', '\t' }, StringSplitOptions.RemoveEmptyEntries);
            AddAnimalPlays(new List<string>(tokens));
            _txtQuickNumber.Text = "";
            _txtQuickNumber.Focus();
        }

        private double GetEffectiveMaxBet(LotteryProduct product, string animalNumber)
        {
            double effectiveMax = Math.Min(product.max_bet, _user.max_bet_limit > 0 ? _user.max_bet_limit : product.max_bet);
            var bestByNode = new Dictionary<int, TopeJugada>();
            var bestSpecByNode = new Dictionary<int, int>();

            foreach (TopeJugada tj in _topes)
            {
                if (!tj.activo) continue;
                if (tj.producto_id.HasValue && tj.producto_id.Value != product.id) continue;
                if (!string.IsNullOrEmpty(tj.numero_animal) && tj.numero_animal != animalNumber) continue;

                int nodeKey = tj.nodo_id.HasValue ? tj.nodo_id.Value : -1;
                int spec = (tj.producto_id.HasValue ? 2 : 0) + (!string.IsNullOrEmpty(tj.numero_animal) ? 1 : 0);

                if (!bestByNode.ContainsKey(nodeKey) || spec > bestSpecByNode[nodeKey] || (spec == bestSpecByNode[nodeKey] && tj.id > bestByNode[nodeKey].id))
                {
                    bestByNode[nodeKey] = tj;
                    bestSpecByNode[nodeKey] = spec;
                }
            }

            foreach (TopeJugada best in bestByNode.Values)
            {
                if (best.monto_maximo < effectiveMax) effectiveMax = best.monto_maximo;
            }
            return effectiveMax;
        }

        private void AddAnimalPlays(List<string> rawNumbers)
        {
            _lblPosFeedback.Text = "";

            var targetDraws = new List<DrawOption>();
            foreach (DrawOption opt in _allDrawOptions)
            {
                if (!opt.Closed && _selectedDrawKeys.Contains(opt.Key))
                {
                    targetDraws.Add(opt);
                }
            }
            if (targetDraws.Count == 0)
            {
                _lblPosFeedback.ForeColor = Theme.RoseText;
                _lblPosFeedback.Text = "Marca al menos un sorteo disponible en la lista.";
                return;
            }

            double amt;
            if (!double.TryParse(_txtAmount.Text.Replace(',', '.'), NumberStyles.Any, CultureInfo.InvariantCulture, out amt) || amt <= 0)
            {
                _lblPosFeedback.ForeColor = Theme.RoseText;
                _lblPosFeedback.Text = "Ingresa un monto valido mayor a 0.";
                return;
            }

            string curr = (_cmbCurrency.SelectedItem != null) ? _cmbCurrency.SelectedItem.ToString() : "Bs.";
            string dateIso = _dtpPosDate.Value.ToString("yyyy-MM-dd");
            string firstError = null;
            int added = 0;

            foreach (string raw in rawNumbers)
            {
                string rawClean = (raw ?? "").Trim();
                if (rawClean.Length == 0) continue;

                foreach (DrawOption opt in targetDraws)
                {
                    LotteryProduct prod = opt.Product;
                    string norm = FormatHelpers.NormalizePlayNumber(rawClean, prod.animal_set);
                    string playNumber = norm;
                    string playName = "";

                    if (FormatHelpers.IsTripleSet(prod.animal_set))
                    {
                        if (!FormatHelpers.IsValidTriple3Digits(norm))
                        {
                            if (firstError == null) firstError = "#" + rawClean + " invalido para " + prod.name + " (usa 000 a 999)";
                            continue;
                        }
                        playNumber = norm;
                        playName = "Triple";
                    }
                    else
                    {
                        AnimalitoEntry found = prod.animals.Find(delegate(AnimalitoEntry a) { return a.number == norm; });
                        if (found == null)
                        {
                            if (firstError == null) firstError = "#" + norm + " no existe en " + prod.name;
                            continue;
                        }
                        playNumber = found.number;
                        playName = found.name;
                    }

                    string key = prod.id + "-" + dateIso + "-" + opt.DrawTime + "-" + playNumber;
                    DraftPlay existing = _plays.Find(delegate(DraftPlay p) { return p.Key == key; });
                    double alreadyInSlip = existing != null ? existing.Amount : 0;
                    double effectiveMax = GetEffectiveMaxBet(prod, playNumber);
                    if (amt < prod.min_bet || (alreadyInSlip + amt) > effectiveMax)
                    {
                        if (firstError == null) firstError = prod.code + " #" + playNumber + ": tope " + prod.min_bet + " a " + effectiveMax;
                        continue;
                    }

                    if (existing != null)
                    {
                        existing.Amount = Math.Round(existing.Amount + amt, 2);
                    }
                    else
                    {
                        _plays.Add(new DraftPlay
                        {
                            Key = key,
                            ProductId = prod.id,
                            ProductName = prod.name,
                            ProductCode = prod.code,
                            DrawDate = dateIso,
                            DrawTime = opt.DrawTime,
                            AnimalNumber = playNumber,
                            AnimalName = playName,
                            Amount = Math.Round(amt, 2),
                            PayoutMultiplier = prod.payout_multiplier,
                            Currency = curr
                        });
                    }
                    added++;
                }
            }

            if (firstError != null && added == 0)
            {
                _lblPosFeedback.ForeColor = Theme.RoseText;
                _lblPosFeedback.Text = firstError;
            }
            else if (firstError != null)
            {
                _lblPosFeedback.ForeColor = Theme.AmberText;
                _lblPosFeedback.Text = firstError;
            }

            RefreshSlipGrid();
            RenderAnimalBoard();
        }

        private void RefreshSlipGrid()
        {
            _gridSlip.Rows.Clear();
            double total = 0;
            double maxPrize = 0;
            string curr = (_cmbCurrency.SelectedItem != null) ? _cmbCurrency.SelectedItem.ToString() : "Bs.";

            foreach (DraftPlay p in _plays)
            {
                total += p.Amount;
                maxPrize += p.Amount * p.PayoutMultiplier;
                _gridSlip.Rows.Add(
                    "#" + p.AnimalNumber + " " + p.AnimalName,
                    p.ProductCode + " " + FormatHelpers.FormatDrawTime12h(p.DrawTime),
                    p.Amount.ToString("N2", CultureInfo.GetCultureInfo("es-VE"))
                );
            }

            _lblTotalBanner.Text = "TOTAL: " + FormatHelpers.FormatMoney(total, curr);
            _lblJugadasCount.Text = "JUGADAS: " + _plays.Count;
            _lblPotentialPrize.Text = "Premio maximo posible: " + FormatHelpers.FormatMoney(maxPrize, curr);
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
                try
                {
                    _topes = await _api.GetTopesAsync();
                }
                catch
                {
                    // Ignore transient refresh failure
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
        // DIALOGS: PAGAR (F4), ANULA, TRAER / REPETIR
        // =====================================================================
        private void OpenVerifyPayDialog()
        {
            OpenTicketModal("Verificar y Pagar Ticket Premiado", "pagar");
        }

        private void OpenVoidDialog()
        {
            OpenTicketModal("Anular Ticket Pendiente", "anula");
        }

        private void OpenBringTicketDialog()
        {
            OpenTicketModal("Traer / Repetir o Reimprimir Ticket", "traer");
        }

        private void OpenTicketModal(string title, string mode)
        {
            Form dlg = new Form
            {
                Text = title,
                StartPosition = FormStartPosition.CenterParent,
                FormBorderStyle = FormBorderStyle.FixedDialog,
                MaximizeBox = false,
                MinimizeBox = false,
                ClientSize = new Size(460, 320),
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
                Size = new Size(424, 150),
                BackColor = Theme.BgInput,
                BorderStyle = BorderStyle.FixedSingle,
                Padding = new Padding(10),
                Font = Theme.FontMono,
                ForeColor = Theme.TextPrimary,
                Text = "Ingresa el serial o PIN y pulsa Buscar."
            };
            dlg.Controls.Add(lblInfo);

            Button btnAction = (mode == "anula")
                ? Theme.CreateDangerButton("Confirmar Anulacion", 38)
                : Theme.CreatePrimaryButton(mode == "traer" ? "Cargar al Ticket" : "Pagar Premio Ahora", 38);
            btnAction.Location = new Point(18, 254);
            btnAction.Width = 220;
            btnAction.Enabled = false;
            dlg.Controls.Add(btnAction);

            Button btnReprint = Theme.CreateSecondaryButton("Reimprimir", 38);
            btnReprint.Location = new Point(250, 254);
            btnReprint.Width = 110;
            btnReprint.Enabled = false;
            dlg.Controls.Add(btnReprint);

            Ticket currentFound = null;

            btnFind.Click += async delegate
            {
                btnAction.Enabled = false;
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

                    if (mode == "pagar") btnAction.Enabled = (currentFound.status == "premiado");
                    else if (mode == "anula") btnAction.Enabled = (currentFound.status == "pendiente");
                    else if (mode == "traer") btnAction.Enabled = (currentFound.items != null && currentFound.items.Count > 0);
                }
                catch (Exception ex)
                {
                    lblInfo.ForeColor = Theme.RoseText;
                    lblInfo.Text = ex.Message;
                }
            };

            btnAction.Click += async delegate
            {
                if (currentFound == null) return;
                try
                {
                    if (mode == "pagar")
                    {
                        currentFound = await _api.PayTicketAsync(currentFound.id);
                        lblInfo.ForeColor = Theme.EmeraldText;
                        lblInfo.Text = "PREMIO PAGADO EXITOSAMENTE\n\nSERIAL: " + currentFound.serial + "\nMONTO:  " + FormatHelpers.FormatMoney(currentFound.total_prize, currentFound.currency);
                        btnAction.Enabled = false;
                    }
                    else if (mode == "anula")
                    {
                        currentFound = await _api.VoidTicketAsync(currentFound.id, "Anulado desde Taquilla Windows");
                        lblInfo.ForeColor = Theme.RoseText;
                        lblInfo.Text = "TICKET ANULADO\n\nSERIAL: " + currentFound.serial;
                        btnAction.Enabled = false;
                    }
                    else if (mode == "traer")
                    {
                        CloneFoundTicketToSlip(currentFound);
                        dlg.Close();
                    }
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

        private void CloneFoundTicketToSlip(Ticket source)
        {
            if (source == null || source.items == null) return;
            _plays.Clear();
            string dateIso = _dtpPosDate.Value.ToString("yyyy-MM-dd");
            string curr = (_cmbCurrency.SelectedItem != null) ? _cmbCurrency.SelectedItem.ToString() : "Bs.";

            foreach (TicketItem item in source.items)
            {
                DrawOption openOpt = _allDrawOptions.Find(delegate(DrawOption o) { return !o.Closed && o.Product.id == item.product_id; });
                string timeToUse = (openOpt != null) ? openOpt.DrawTime : item.draw_time;
                _plays.Add(new DraftPlay
                {
                    Key = item.product_id + "-" + dateIso + "-" + timeToUse + "-" + item.animal_number,
                    ProductId = item.product_id,
                    ProductName = item.product_name,
                    ProductCode = item.product_code,
                    DrawDate = dateIso,
                    DrawTime = timeToUse,
                    AnimalNumber = item.animal_number,
                    AnimalName = item.animal_name,
                    Amount = item.amount,
                    PayoutMultiplier = item.payout_multiplier,
                    Currency = curr
                });
            }
            RefreshSlipGrid();
            RenderAnimalBoard();
            _lblPosFeedback.ForeColor = Theme.EmeraldText;
            _lblPosFeedback.Text = "Cargadas " + _plays.Count + " jugadas del ticket " + source.serial + ".";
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
