
/* ==========================================================
   SIDAK PAS
   LOGIN • SESSION • ACCESS CONTROL
   GITHUB FRONTEND VERSION 1.1
   FIX LOGIN VIEW LOADING
   ========================================================== */

(() => {
  "use strict";

  /* ========================================================
     CONFIGURATION
  ======================================================== */

  const CONFIG = {
    LOGIN_VIEW_URL: "./login/Login.html",
    SESSION_KEY: "SIDAK_PAS_TOKEN"
  };

  /* ========================================================
     AUTH OBJECT
  ======================================================== */

  window.SIDAK_AUTH = {

    token: null,
    user: null,
    isAuthenticated: false,

    hasRole(roles) {
      if (!this.user) return false;

      if (!Array.isArray(roles)) {
        roles = [roles];
      }

      return roles.some(role =>
        String(role).toLowerCase() ===
        String(this.user.role || "").toLowerCase()
      );
    },

    isAdmin() {
      return this.hasRole("Administrator");
    },

    canRegister() {
      return this.hasRole([
        "Registrasi",
        "Administrator"
      ]);
    },

    canEditAll() {
      return this.hasRole([
        "Registrasi",
        "Administrator"
      ]);
    },

    saveSession(token, user) {

      this.token = token;
      this.user = user;
      this.isAuthenticated = true;

      sessionStorage.setItem(
        CONFIG.SESSION_KEY,
        token
      );

      const loginView =
        document.getElementById("sidakLoginView");

      const app =
        document.getElementById("applicationContainer");

      if (loginView) {
        loginView.style.display = "none";
      }

      if (app) {
        app.style.display = "block";
      }

      this.renderUser();

      window.dispatchEvent(
        new CustomEvent("SIDAK_AUTH_READY", {
          detail: { user }
        })
      );

    },

    renderUser() {

      if (!this.user) return;

      const name =
        document.getElementById("sidakUserName");

      const role =
        document.getElementById("sidakUserRole");

      if (name) {
        name.textContent = this.user.nama || "-";
      }

      if (role) {
        role.textContent = this.user.role || "-";
      }

    },

    clearSession() {

      sessionStorage.removeItem(
        CONFIG.SESSION_KEY
      );

      this.token = null;
      this.user = null;
      this.isAuthenticated = false;

      const loginView =
        document.getElementById("sidakLoginView");

      const app =
        document.getElementById("applicationContainer");

      if (app) {
        app.style.display = "none";
      }

      if (loginView) {
        loginView.style.display = "";
      }

      const password =
        document.getElementById("sidakLoginPassword");

      const nip =
        document.getElementById("sidakLoginNip");

      if (password) password.value = "";
      if (nip) nip.value = "";

      SIDAK_loginMessage("", "");

      window.dispatchEvent(
        new CustomEvent("SIDAK_AUTH_LOGOUT")
      );

    }

  };


  /* ========================================================
     LOGIN MESSAGE
  ======================================================== */

  window.SIDAK_loginMessage = function(
    message,
    type = "error"
  ) {

    const element =
      document.getElementById("sidakLoginMessage");

    if (!element) return;

    element.textContent = message || "";

    element.className = "sidakLoginMessage";

    if (message) {
      element.classList.add("show");

      if (type) {
        element.classList.add(type);
      }
    }

  };


  /* ========================================================
     PASSWORD MESSAGE
  ======================================================== */

  function SIDAK_passwordMessage(
    message,
    type = "error"
  ) {

    const element =
      document.getElementById("sidakPasswordMessage");

    if (!element) return;

    element.textContent = message || "";

    element.className = "sidakPasswordMessage";

    if (message) {
      element.classList.add("show", type);
    }

  }


  /* ========================================================
     API VALIDATION
  ======================================================== */

  function SIDAK_checkAPI() {

    if (
      !window.SIDAK_API ||
      typeof window.SIDAK_API.login !== "function"
    ) {

      throw new Error(
        "API.js belum berhasil dimuat. Periksa file shared/Api.js."
      );

    }

  }


  /* ========================================================
     LOGIN
  ======================================================== */

  async function SIDAK_handleLogin(event) {

    event.preventDefault();

    const nipElement =
      document.getElementById("sidakLoginNip");

    const passwordElement =
      document.getElementById("sidakLoginPassword");

    const button =
      document.getElementById("sidakLoginButton");

    if (!nipElement || !passwordElement || !button) {
      return;
    }

    const nip = nipElement.value.trim();
    const password = passwordElement.value;

    if (!nip || !password) {

      SIDAK_loginMessage(
        "NIP dan password wajib diisi."
      );

      return;

    }

    const originalText = button.innerHTML;

    button.disabled = true;

    button.innerHTML =
      '<span>MEMERIKSA...</span>' +
      '<span class="material-icons">hourglass_top</span>';

    SIDAK_loginMessage("", "");

    try {

      SIDAK_checkAPI();

      const result =
        await window.SIDAK_API.login(nip, password);

      if (!result || !result.success) {

        SIDAK_loginMessage(
          result?.message || "Login gagal."
        );

        return;

      }

      if (!result.token || !result.user) {

        SIDAK_loginMessage(
          "Respons login server tidak lengkap."
        );

        return;

      }

      window.SIDAK_AUTH.saveSession(
        result.token,
        result.user
      );

    } catch (error) {

      console.error("SIDAK LOGIN:", error);

      SIDAK_loginMessage(
        error.message ||
        "Terjadi kesalahan saat menghubungi server."
      );

    } finally {

      button.disabled = false;
      button.innerHTML = originalText;

    }

  }


  /* ========================================================
     RESTORE SESSION
  ======================================================== */

  async function SIDAK_restoreSession() {

    const token =
      sessionStorage.getItem(CONFIG.SESSION_KEY);

    if (!token) return;

    try {

      SIDAK_checkAPI();

      const result =
        await window.SIDAK_API.getCurrentUser(token);

      if (
        result &&
        result.success &&
        result.user
      ) {

        window.SIDAK_AUTH.saveSession(
          token,
          result.user
        );

      } else {

        window.SIDAK_AUTH.clearSession();

        SIDAK_loginMessage(
          result?.message ||
          "Sesi login telah berakhir. Silakan login kembali."
        );

      }

    } catch (error) {

      console.error(
        "SIDAK RESTORE SESSION:",
        error
      );

      window.SIDAK_AUTH.clearSession();

      SIDAK_loginMessage(
        "Tidak dapat memulihkan sesi. Periksa koneksi API."
      );

    }

  }


  /* ========================================================
     LOGOUT
  ======================================================== */

  window.SIDAK_logout = async function() {

    const token = window.SIDAK_AUTH.token;

    try {

      if (
        token &&
        window.SIDAK_API &&
        typeof window.SIDAK_API.logout === "function"
      ) {

        await window.SIDAK_API.logout(token);

      }

    } catch (error) {

      console.error("SIDAK LOGOUT:", error);

    } finally {

      window.SIDAK_AUTH.clearSession();

    }

  };


  /* ========================================================
     PASSWORD VISIBILITY
  ======================================================== */

  function SIDAK_togglePassword() {

    const input =
      document.getElementById("sidakLoginPassword");

    const button =
      document.getElementById("sidakTogglePassword");

    if (!input || !button) return;

    const icon =
      button.querySelector(".material-icons");

    if (input.type === "password") {

      input.type = "text";

      if (icon) {
        icon.textContent = "visibility_off";
      }

      button.setAttribute(
        "aria-label",
        "Sembunyikan password"
      );

    } else {

      input.type = "password";

      if (icon) {
        icon.textContent = "visibility";
      }

      button.setAttribute(
        "aria-label",
        "Tampilkan password"
      );

    }

  }


  /* ========================================================
     PASSWORD MODAL
  ======================================================== */

  window.SIDAK_openPassword = function() {

    const modal =
      document.getElementById("sidakPasswordModal");

    if (!modal) return;

    modal.classList.add("show");

    SIDAK_passwordMessage("", "");

  };


  window.SIDAK_closePassword = function() {

    const modal =
      document.getElementById("sidakPasswordModal");

    if (!modal) return;

    modal.classList.remove("show");

    const form =
      document.getElementById("sidakPasswordForm");

    if (form) form.reset();

    SIDAK_passwordMessage("", "");

  };


  /* ========================================================
     CHANGE PASSWORD
  ======================================================== */

  async function SIDAK_handleChangePassword(event) {

    event.preventDefault();

    const oldPassword =
      document.getElementById("sidakOldPassword").value;

    const newPassword =
      document.getElementById("sidakNewPassword").value;

    const confirmPassword =
      document.getElementById("sidakConfirmPassword").value;

    const button =
      document.getElementById("sidakSavePassword");

    if (!oldPassword || !newPassword || !confirmPassword) {

      SIDAK_passwordMessage(
        "Semua kolom password wajib diisi."
      );

      return;

    }

    if (newPassword.length < 8) {

      SIDAK_passwordMessage(
        "Password baru minimal 8 karakter."
      );

      return;

    }

    if (newPassword.length > 128) {

      SIDAK_passwordMessage(
        "Password baru maksimal 128 karakter."
      );

      return;

    }

    if (newPassword !== confirmPassword) {

      SIDAK_passwordMessage(
        "Konfirmasi password baru tidak sama."
      );

      return;

    }

    if (newPassword === oldPassword) {

      SIDAK_passwordMessage(
        "Password baru harus berbeda dari password lama."
      );

      return;

    }

    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = "MENYIMPAN...";

    try {

      SIDAK_checkAPI();

      const result =
        await window.SIDAK_API.changePassword(
          window.SIDAK_AUTH.token,
          oldPassword,
          newPassword
        );

      if (!result || !result.success) {

        SIDAK_passwordMessage(
          result?.message ||
          "Gagal memperbarui password."
        );

        return;

      }

      SIDAK_passwordMessage(
        result.message ||
        "Password berhasil diperbarui.",
        "success"
      );

      document
        .getElementById("sidakPasswordForm")
        .reset();

      setTimeout(() => {
        window.SIDAK_closePassword();
      }, 1600);

    } catch (error) {

      console.error(
        "SIDAK CHANGE PASSWORD:",
        error
      );

      SIDAK_passwordMessage(
        error.message ||
        "Terjadi kesalahan saat memperbarui password."
      );

    } finally {

      button.disabled = false;
      button.textContent = originalText;

    }

  }


  /* ========================================================
     LOGIN VIEW ERROR
  ======================================================== */

  function SIDAK_showLoadError(message) {

    const mount =
      document.getElementById("loginMount");

    if (!mount) return;

    mount.innerHTML = `
      <div style="
        min-height:100vh;
        width:100%;
        display:flex;
        align-items:center;
        justify-content:center;
        box-sizing:border-box;
        padding:25px;
        color:#ffffff;
        background:#06172d;
        font-family:Poppins,Arial,sans-serif;
        text-align:center;
      ">

        <div style="
          max-width:480px;
          width:100%;
          padding:35px;
          border:1px solid rgba(255,255,255,.18);
          border-radius:20px;
          background:rgba(255,255,255,.07);
          box-shadow:0 20px 60px rgba(0,0,0,.3);
        ">

          <div style="
            font-size:48px;
            margin-bottom:15px;
          ">⚠</div>

          <h2 style="
            margin:0 0 12px;
            color:#ffffff;
          ">SIDAK PAS</h2>

          <p style="
            line-height:1.7;
            color:#d6e7f8;
          ">Halaman login tidak berhasil dimuat.</p>

          <p style="
            font-size:13px;
            line-height:1.6;
            color:#ffb9c3;
            overflow-wrap:anywhere;
          ">${SIDAK_escapeHTML(message)}</p>

          <button
            type="button"
            onclick="location.reload()"
            style="
              margin-top:15px;
              padding:12px 25px;
              border:0;
              border-radius:10px;
              color:#06203d;
              background:#ffffff;
              font-weight:700;
              cursor:pointer;
            ">
            MUAT ULANG
          </button>

        </div>

      </div>
    `;

  }


  /* ========================================================
     HTML ESCAPE
  ======================================================== */

  function SIDAK_escapeHTML(value) {

    return String(value || "").replace(
      /[&<>"']/g,
      char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[char]
    );

  }


  /* ========================================================
     LOAD LOGIN HTML
  ======================================================== */

  async function SIDAK_loadLoginView() {

    const mount =
      document.getElementById("loginMount");

    const app =
      document.getElementById("applicationContainer");

    if (!mount) {

      console.error(
        "SIDAK PAS: Elemen #loginMount tidak ditemukan."
      );

      return;

    }

    // Pastikan aplikasi tersembunyi sebelum login.
    if (app) {
      app.style.display = "none";
    }

    mount.style.display = "block";
    mount.style.minHeight = "100vh";

    try {

      const loginURL = new URL(
        CONFIG.LOGIN_VIEW_URL,
        document.baseURI
      );

      console.info(
        "SIDAK PAS: Memuat Login HTML:",
        loginURL.href
      );

      const response = await fetch(loginURL.href, {
        method: "GET",
        cache: "no-store"
      });

      if (!response.ok) {

        throw new Error(
          "HTTP " +
          response.status +
          " - Login.html tidak ditemukan. Periksa nama folder dan file."
        );

      }

      const html = await response.text();

      if (!html || !html.trim()) {

        throw new Error(
          "Login.html berhasil diakses tetapi isinya kosong."
        );

      }

      if (!html.includes("sidakLoginForm")) {

        throw new Error(
          "Elemen sidakLoginForm tidak ditemukan di Login.html."
        );

      }

      mount.innerHTML = html;

      const loginView =
        document.getElementById("sidakLoginView");

      const loginForm =
        document.getElementById("sidakLoginForm");

      const toggleButton =
        document.getElementById("sidakTogglePassword");

      if (!loginView || !loginForm) {

        throw new Error(
          "Struktur form login tidak lengkap."
        );

      }

      // Pastikan login terlihat.
      loginView.style.display = "";

      loginForm.addEventListener(
        "submit",
        SIDAK_handleLogin
      );

      if (toggleButton) {

        toggleButton.addEventListener(
          "click",
          SIDAK_togglePassword
        );

      }

      const passwordForm =
        document.getElementById("sidakPasswordForm");

      if (passwordForm) {

        passwordForm.addEventListener(
          "submit",
          SIDAK_handleChangePassword
        );

      }

      console.info(
        "SIDAK PAS: Login view berhasil dimuat."
      );

      // Periksa session setelah form berhasil tampil.
      await SIDAK_restoreSession();

    } catch (error) {

      console.error(
        "SIDAK LOAD LOGIN:",
        error
      );

      SIDAK_showLoadError(
        error.message ||
        "Kesalahan tidak diketahui saat memuat halaman login."
      );

    }

  }


  /* ========================================================
     INITIALIZATION
  ======================================================== */

  function SIDAK_initialize() {

    console.info(
      "SIDAK PAS: Login script initialized."
    );

    SIDAK_loadLoginView();

  }


  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      SIDAK_initialize,
      { once: true }
    );

  } else {

    SIDAK_initialize();

  }

})();
