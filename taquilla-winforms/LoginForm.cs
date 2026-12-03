using System;
using System.Drawing;
using System.Windows.Forms;

namespace MHplayTaquilla
{
    public class LoginForm : Form
    {
        private readonly LocalConfig _config;
        private TextBox _txtServer;
        private TextBox _txtUser;
        private TextBox _txtPass;
        private Button _btnLogin;
        private Label _lblError;

        public ApiClient AuthenticatedClient { get; private set; }
        public HierarchyNode AuthenticatedUser { get; private set; }

        public LoginForm(LocalConfig config)
        {
            _config = config;
            BuildUi();
        }

        private void BuildUi()
        {
            Text = "MHplay Taquilla — Acceso de Agencia";
            StartPosition = FormStartPosition.CenterScreen;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            MinimizeBox = true;
            ClientSize = new Size(460, 566);
            BackColor = Theme.BgCanvas;
            ForeColor = Theme.TextPrimary;
            Font = Theme.FontBody;

            // Logo MHplay
            PictureBox picLogo = new PictureBox
            {
                Size = new Size(168, 128),
                Location = new Point((ClientSize.Width - 168) / 2, 22),
                SizeMode = PictureBoxSizeMode.Zoom,
                BackColor = Theme.BgCanvas
            };
            Image logo = Theme.LoadLogo();
            if (logo != null)
            {
                picLogo.Image = logo;
            }
            Controls.Add(picLogo);

            // Card container
            Panel card = new Panel
            {
                Location = new Point(28, 162),
                Size = new Size(404, 376),
                BackColor = Theme.BgSurface,
                BorderStyle = BorderStyle.FixedSingle
            };
            Controls.Add(card);

            Label lblTitle = new Label
            {
                Text = "Acceso a Taquilla",
                Location = new Point(22, 18),
                AutoSize = true,
                Font = Theme.FontTitle,
                ForeColor = Theme.TextPrimary
            };
            card.Controls.Add(lblTitle);

            Label lblSub = new Label
            {
                Text = "Ingresa el usuario y clave de tu agencia.",
                Location = new Point(22, 48),
                AutoSize = true,
                Font = Theme.FontSmall,
                ForeColor = Theme.TextMuted
            };
            card.Controls.Add(lblSub);

            // Server URL
            Label lblServer = new Label
            {
                Text = "Servidor MHplay (Supabase o *.pages.dev)",
                Location = new Point(22, 82),
                AutoSize = true,
                Font = Theme.FontSmall,
                ForeColor = Theme.TextSecondary
            };
            card.Controls.Add(lblServer);

            _txtServer = Theme.CreateTextBox(true);
            _txtServer.Location = new Point(22, 104);
            _txtServer.Size = new Size(358, 30);
            _txtServer.Text = _config.ServerUrl;
            card.Controls.Add(_txtServer);

            // Username
            Label lblUser = new Label
            {
                Text = "Usuario de Agencia",
                Location = new Point(22, 144),
                AutoSize = true,
                Font = Theme.FontSmall,
                ForeColor = Theme.TextSecondary
            };
            card.Controls.Add(lblUser);

            _txtUser = Theme.CreateTextBox(true);
            _txtUser.Location = new Point(22, 166);
            _txtUser.Size = new Size(358, 30);
            _txtUser.Text = _config.LastUsername;
            card.Controls.Add(_txtUser);

            // Password
            Label lblPass = new Label
            {
                Text = "Contrasena",
                Location = new Point(22, 206),
                AutoSize = true,
                Font = Theme.FontSmall,
                ForeColor = Theme.TextSecondary
            };
            card.Controls.Add(lblPass);

            _txtPass = Theme.CreateTextBox(false);
            _txtPass.Location = new Point(22, 228);
            _txtPass.Size = new Size(358, 30);
            _txtPass.UseSystemPasswordChar = true;
            card.Controls.Add(_txtPass);

            // Error label
            _lblError = new Label
            {
                Location = new Point(22, 264),
                Size = new Size(358, 54),
                Font = Theme.FontSmall,
                ForeColor = Theme.RoseText,
                Text = ""
            };
            card.Controls.Add(_lblError);

            // Submit Button
            _btnLogin = Theme.CreatePrimaryButton("Abrir Taquilla", 40);
            _btnLogin.Location = new Point(22, 322);
            _btnLogin.Size = new Size(358, 40);
            _btnLogin.Click += OnLoginClick;
            card.Controls.Add(_btnLogin);

            AcceptButton = _btnLogin;

            Shown += delegate
            {
                if (string.IsNullOrWhiteSpace(_txtUser.Text)) _txtUser.Focus();
                else _txtPass.Focus();
            };
        }

        private async void OnLoginClick(object sender, EventArgs e)
        {
            _lblError.Text = "";
            string serverUrl = _txtServer.Text.Trim();
            string user = _txtUser.Text.Trim();
            string pass = _txtPass.Text;

            if (string.IsNullOrEmpty(serverUrl) || string.IsNullOrEmpty(user) || string.IsNullOrEmpty(pass))
            {
                _lblError.Text = "Completa servidor, usuario y contrasena.";
                return;
            }

            _btnLogin.Enabled = false;
            _btnLogin.Text = "Conectando...";

            try
            {
                var client = new ApiClient(serverUrl, _config.SupabaseApiKey);
                HierarchyNode node = await client.LoginAsync(user, pass);

                _config.ServerUrl = client.ConfiguredBaseUrl;
                _config.LastUsername = user;
                _config.Save();

                AuthenticatedClient = client;
                AuthenticatedUser = node;
                DialogResult = DialogResult.OK;
                Close();
            }
            catch (Exception ex)
            {
                _lblError.Text = ex.Message;
            }
            finally
            {
                _btnLogin.Enabled = true;
                _btnLogin.Text = "Abrir Taquilla";
            }
        }
    }
}
