
/* ==========================================================
   SIDAK PAS
   LOGIN • SESSION • ACCESS CONTROL

   GITHUB FRONTEND
   VERSION 1.1 — LOGIN LOADER FIX
========================================================== */

(() => {

  "use strict";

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
      return this.hasRole(["Administrator"]);
    },

    canRegister() {
      return this.hasRole(["Registrasi", "Administrator"]);
    },

    canEditAll() {
      return this.hasRole(["Registrasi", "Administrator"]);
    },

    saveSession(token, user) {

      this.token = token;
      this.user = user;
      this.isAuthenticated = true;

      sessionStorage.setItem("SIDAK_PAS_TOKEN", token);

      const loginView = document.getElementById("sidakLoginView");
      const app = document.getElementById("applicationContainer");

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

      const name = document.getElementById("sidakUserName");
      const role = document.getElementById("sidakUserRole");

      if (name) name.textContent = this.user.nama || "-";
      if (role) role.textContent = this.user.role || "-";

    },

    clearSession() {

      sessionStorage.removeItem("SIDAK_PAS_TOKEN");

      this.token = null;
      this.user = null;
      this.isAuthenticated = false;

      const loginView = document.getElementById("sidakLoginView");
      const app = document.getElementById("applicationContainer");

      if (app) {
        app.style.display = "none";
      }

      if (loginView) {
        loginView.style.display = "";
      }

      const password = document.getElementById("sidakLoginPassword");
      const nip = document.getElementById("sidakLoginNip");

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

  window.SIDAK_loginMessage = function(message, type = "error") {

    const element = document.getElementById("sidakLoginMessage");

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

  function SIDAK_passwordMessage(message, type = "error") {

    const element = document.getElementById("sidakPasswordMessage");

    if (!element) return;

    element.textContent = message || "";
    element.className = "sidakPasswordMessage";

    if (message) {
      element.classList.add("show", type);
    }

  }


  /* ========================================================
     CHECK API
  ======================================================== */

  function SIDAK_checkAPI() {

    if (
      !window.SIDAK_API ||
      typeof window.SIDAK_API.login !== "function"
    ) {

      throw new Error(
        "API belum tersedia. Periksa file shared/Api.js."
      );

    }

  }


  /* ========================================================
     LOGIN
  ======================================================== */

  async function SIDAK_handleLogin(event) {

    event.preventDefault();

    const nipElement = document.getElementById("sidakLoginNip");
    const passwordElement = document.getElementById("sidakLoginPassword");
    const button = document.getElementById("sidakLoginButton");

    if (!nipElement || !passwordElement || !button) return;

    const nip = nipElement.value.trim();
    const password = passwordElement.value;

    if (!nip || !password) {

      SIDAK_loginMessage("NIP dan password wajib diisi.");
      return;

    }

    button.disabled = true;

    const originalText = button.innerHTML;

    button.innerHTML =
      '<span>MEMERIKSA...</span>' +
      '<span class="material-icons">hourglass_top</span>';

    SIDAK_loginMessage("", "");

    try {

      SIDAK_checkAPI();

      const result = await SIDAK_API.login(nip, password);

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

      SIDAK_AUTH.saveSession(
        result.token,
        result.user
      );

    } catch (error) {

      console.error("SIDAK LOGIN:", error);

      SIDAK_loginMessage(
        error.message || "Terjadi kesalahan saat menghubungi server."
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

    const token = sessionStorage.getItem("SIDAK_PAS_TOKEN");

    if (!token) return;

    try {

      SIDAK_checkAPI();

      const result = await SIDAK_API.getCurrentUser(token);

      if (
        result &&
        result.success &&
        result.user
      ) {

        SIDAK_AUTH.saveSession(
          token,
          result.user
        );

      } else {

        SIDAK_AUTH.clearSession();

        SIDAK_loginMessage(
          result?.message ||
          "Sesi login telah berakhir. Silakan login kembali."
        );

      }

    } catch (error) {

      console.error("SIDAK RESTORE SESSION:", error);

      SIDAK_AUTH.clearSession();

      SIDAK_loginMessage(
        error.message ||
        "Tidak dapat memulihkan sesi. Periksa koneksi internet."
      );

    }

  }


  /* ========================================================
     LOGOUT
  ======================================================== */

  window.SIDAK_logout = async function() {

    const token = SIDAK_AUTH.token;

    try {

      if (token) {
        await SIDAK_API.logout(token);
      }

    } catch (error) {

      console.error("SIDAK LOGOUT:", error);

    } finally {

      SIDAK_AUTH.clearSession();

    }

  };


  /* ========================================================
     PASSWORD VISIBILITY
  ======================================================== */

  function SIDAK_togglePassword() {

    const input = document.getElementById("sidakLoginPassword");
    const button = document.getElementById("sidakTogglePassword");

    if (!input || !button) return;

    const icon = button.querySelector(".material-icons");

    if (input.type === "password") {

      input.type = "text";

      if (icon) icon.textContent = "visibility_off";

      button.setAttribute(
        "aria-label",
        "Sembunyikan password"
      );

    } else {

      input.type = "password";

      if (icon) icon.textContent = "visibility";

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

    const modal = document.getElementById("sidakPasswordModal");

    if (!modal) return;

    modal.classList.add("show");

    SIDAK_passwordMessage("", "");

  };


  window.SIDAK_closePassword = function() {

    const modal = document.getElementById("sidakPasswordModal");

    if (!modal) return;

    modal.classList.remove("show");

    const form = document.getElementById("sidakPasswordForm");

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

    button.disabled = true;
    button.textContent = "MENYIMPAN...";

    try {

      SIDAK_checkAPI();

      const result = await SIDAK_API.changePassword(
        SIDAK_AUTH.token,
        oldPassword,
        newPassword
      );

      if (!result || !result.success) {

        SIDAK_passwordMessage(
          result?.message || "Gagal memperbarui password."
        );

        return;

      }

      SIDAK_passwordMessage(
        result.message || "Password berhasil diperbarui.",
        "success"
      );

      document.getElementById("sidakPasswordForm").reset();

      setTimeout(() => {
        SIDAK_closePassword();
      }, 1600);

    } catch (error) {

      console.error("SIDAK CHANGE PASSWORD:", error);

      SIDAK_passwordMessage(
        error.message ||
        "Terjadi kesalahan saat memperbarui password."
      );

    } finally {

      button.disabled = false;
      button.textContent = "SIMPAN PASSWORD";

    }

  }


  /* ========================================================
     SHOW LOAD ERROR
  ======================================================== */

  function SIDAK_showLoadError(message) {

    const mount = document.getElementById("loginMount");

    if (!mount) return;

    mount.innerHTML = `
      <div class="sidakFatalError">

        <div class="sidakFatalErrorCard">

          <h2>SIDAK PAS</h2>

          <p>Halaman login gagal dimuat.</p>

          <p style="
            color:#ffb7c4;
            font-size:12px;
            background:rgba(255,60,90,.10);
            padding:12px;
            border-radius:8px;
          ">
            ${String(message).replace(/[&<>"']/g, char => ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              '"': "&quot;",
              "'": "&#39;"
            })[char])}
          </p>

          <button onclick="location.reload()">
            MUAT ULANG
          </button>

        </div>

      </div>
    `;

  }


  /* ========================================================
     LOAD LOGIN HTML
  ======================================================== */

  async function SIDAK_loadLoginView() {

    const mount = document.getElementById("loginMount");

    if (!mount) {

      console.error("Elemen loginMount tidak ditemukan.");

      return;

    }

    const loginURL = new URL(
      "./login/Login.html",
      document.baseURI
    );

    console.log("SIDAK PAS: memuat login dari", loginURL.href);

    try {

      const response = await fetch(loginURL.href, {
        method: "GET",
        cache: "no-store"
      });

      if (!response.ok) {

        throw new Error(
          "Login.html tidak ditemukan. HTTP " + response.status
        );

      }

      const html = await response.text();

      if (!html || !html.includes('id="sidakLoginForm"')) {

        throw new Error(
          "Isi Login.html tidak lengkap atau form sidakLoginForm tidak ditemukan."
        );

      }

      mount.innerHTML = html;

      const loginForm =
        document.getElementById("sidakLoginForm");

      const toggleButton =
        document.getElementById("sidakTogglePassword");

      const passwordForm =
        document.getElementById("sidakPasswordForm");

      if (!loginForm) {

        throw new Error("Elemen form login tidak berhasil dipasang.");

      }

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

      if (passwordForm) {

        passwordForm.addEventListener(
          "submit",
          SIDAK_handleChangePassword
        );

      }

      console.log("SIDAK PAS: halaman login berhasil dimuat.");

      await SIDAK_restoreSession();

    } catch (error) {

      console.error("SIDAK LOAD LOGIN:", error);

      SIDAK_showLoadError(error.message);

    }

  }


  /* ========================================================
     INITIALIZATION
  ======================================================== */

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      SIDAK_loadLoginView
    );

  } else {

    SIDAK_loadLoginView();

  }

})();
