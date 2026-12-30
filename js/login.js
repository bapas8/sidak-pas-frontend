/* ==========================================================
   SIDAK PAS
   LOGIN SCRIPT
   VERSION 2.0 — FETCH API CLIENT (GITHUB PAGES)
========================================================== */

window.SIDAK_AUTH = {
  token: null,
  user: null,
  isAuthenticated: false,

  hasRole: function(roles) {
    if (!this.user) return false;
    if (typeof roles === "string") roles = [roles];
    return roles.some(function(role) {
      return role.toLowerCase() === SIDAK_AUTH.user.role.toLowerCase();
    });
  },

  isAdmin: function() {
    return this.hasRole("Administrator");
  },

  canRegister: function() {
    return this.hasRole(["Registrasi", "Administrator"]);
  },

  canEditAll: function() {
    return this.isAdmin();
  },

  saveSession: function(token, user) {
    this.token = token;
    this.user = user;
    this.isAuthenticated = true;

    localStorage.setItem("SIDAK_PAS_TOKEN", token);
    this.renderUser();

    const loginEl = document.getElementById("sidakLoginView");
    if (loginEl) loginEl.style.display = "none";

    document.getElementById("applicationContainer").style.display = "block";

    document.dispatchEvent(
      new CustomEvent("SIDAK_AUTH_READY", { detail: user })
    );
  },

  renderUser: function() {
    if (!this.user) return;
    document.getElementById("sidakUserName").textContent = this.user.nama;
    document.getElementById("sidakUserRole").textContent = this.user.role;
  },

  clearSession: function() {
    this.token = null;
    this.user = null;
    this.isAuthenticated = false;

    localStorage.removeItem("SIDAK_PAS_TOKEN");

    document.getElementById("applicationContainer").style.display = "none";

    const loginEl = document.getElementById("sidakLoginView");
    if (loginEl) loginEl.style.display = "flex";

    const pwInput = document.getElementById("sidakLoginPassword");
    if (pwInput) pwInput.value = "";
  }
};

/* ==========================================================
   LOGIN MESSAGE
========================================================== */

function SIDAK_loginMessage(message, type) {
  const el = document.getElementById("sidakLoginMessage");
  if (!el) return;
  el.textContent = message;
  el.className = "sidakLoginMessage " + (type || "");
}

/* ==========================================================
   LOGIN FORM (ANTI-RELOAD DENGAN EVENT DELEGATION)
========================================================== */

document.addEventListener("submit", async function(event) {
  if (!event.target || event.target.id !== "sidakLoginForm") return;

  // WAJIB di baris paling pertama agar URL tidak berubah menjadi /?
  event.preventDefault();
  event.stopPropagation();

  console.log("Proses login dimulai...");

  const nip = document.getElementById("sidakLoginNip").value.trim();
  const password = document.getElementById("sidakLoginPassword").value;
  const button = document.getElementById("sidakLoginButton");
  const buttonText = button.querySelector(".sidakLoginButtonText");

  button.disabled = true;
  buttonText.textContent = "MEMERIKSA AKSES...";
  SIDAK_loginMessage("", "");

  try {
    const result = await SIDAK_API.call("login", {
      nip: nip,
      password: password
    });

    console.log("Hasil login dari server:", result);

    if (!result || !result.success) {
      SIDAK_loginMessage(
        result && result.message ? result.message : "Login gagal.",
        "error"
      );
      return;
    }

    SIDAK_AUTH.saveSession(result.token, result.user);
    document.getElementById("sidakLoginPassword").value = "";
  } catch (error) {
    console.error("Error saat login:", error);
    SIDAK_loginMessage(
      error.message || "Terjadi kesalahan koneksi ke server.",
      "error"
    );
  } finally {
    button.disabled = false;
    buttonText.textContent = "MASUK KE SISTEM";
  }
});

/* ==========================================================
   TOGGLE PASSWORD
========================================================== */

const togglePasswordBtn = document.getElementById("sidakTogglePassword");
if (togglePasswordBtn) {
  togglePasswordBtn.addEventListener("click", function() {
    const input = document.getElementById("sidakLoginPassword");
    const icon = this.querySelector(".material-icons");

    if (input.type === "password") {
      input.type = "text";
      icon.textContent = "visibility_off";
    } else {
      input.type = "password";
      icon.textContent = "visibility";
    }
  });
}

/* ==========================================================
   RESTORE SESSION
========================================================== */

async function SIDAK_restoreSession() {
  const token = localStorage.getItem("SIDAK_PAS_TOKEN");

  if (!token) {
    SIDAK_AUTH.clearSession();
    return;
  }

  try {
    const result = await SIDAK_API.call("getCurrentUser", { token: token });

    if (!result || !result.success || !result.user) {
      SIDAK_AUTH.clearSession();
      SIDAK_loginMessage(
        "Sesi login telah berakhir. Silakan login kembali.",
        "error"
      );
      return;
    }

    SIDAK_AUTH.saveSession(token, result.user);
  } catch (error) {
    SIDAK_AUTH.clearSession();
  }
}

/* ==========================================================
   LOGOUT
========================================================== */

async function SIDAK_logout() {
  const token = SIDAK_AUTH.token;

  if (!token) {
    SIDAK_AUTH.clearSession();
    return;
  }

  const button = document.getElementById("sidakLogout");
  button.disabled = true;

  try {
    await SIDAK_API.call("logout", { token: token });
  } catch (error) {
    // Tetap bersihkan sesi lokal walau server gagal merespons.
  } finally {
    SIDAK_AUTH.clearSession();
    button.disabled = false;
    document.dispatchEvent(new Event("SIDAK_AUTH_LOGOUT"));
  }
}

/* ==========================================================
   PASSWORD MODAL
========================================================== */

function SIDAK_openPassword() {
  document.getElementById("sidakPasswordModal").classList.add("active");
  document.getElementById("sidakPasswordForm").reset();
  const msg = document.getElementById("sidakPasswordMessage");
  msg.textContent = "";
  msg.style.color = "";
}

function SIDAK_closePassword() {
  document.getElementById("sidakPasswordModal").classList.remove("active");
}

/* ==========================================================
   CHANGE PASSWORD
========================================================== */

const passwordForm = document.getElementById("sidakPasswordForm");
if (passwordForm) {
  passwordForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const oldPassword = document.getElementById("sidakOldPassword").value;
    const newPassword = document.getElementById("sidakNewPassword").value;
    const confirmPassword = document.getElementById("sidakConfirmPassword").value;
    const message = document.getElementById("sidakPasswordMessage");
    const button = document.getElementById("sidakSavePassword");

    if (newPassword !== confirmPassword) {
      message.style.color = "";
      message.textContent = "Konfirmasi password baru tidak sama.";
      return;
    }

    if (newPassword.length < 8) {
      message.style.color = "";
      message.textContent = "Password minimal 8 karakter.";
      return;
    }

    button.disabled = true;
    button.textContent = "MENYIMPAN...";

    try {
      const result = await SIDAK_API.call("changePassword", {
        token: SIDAK_AUTH.token,
        oldPassword: oldPassword,
        newPassword: newPassword
      });

      if (!result || !result.success) {
        message.style.color = "";
        message.textContent =
          result && result.message ? result.message : "Gagal mengganti password.";
        return;
      }

      message.style.color = "#8affc5";
      message.textContent = "Password berhasil diperbarui.";
      passwordForm.reset();

      setTimeout(function() {
        SIDAK_closePassword();
      }, 1500);
    } catch (error) {
      message.style.color = "";
      message.textContent = error.message || "Terjadi kesalahan.";
    } finally {
      button.disabled = false;
      button.textContent = "SIMPAN PASSWORD";
    }
  });
}

/* ==========================================================
   INITIALIZATION
   (Langsung dijalankan karena js/login.js dimuat setelah
    views/login.html terpasang oleh loader di index.html)
========================================================== */

SIDAK_restoreSession();
