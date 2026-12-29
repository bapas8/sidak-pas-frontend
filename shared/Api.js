
/* ==========================================================
   SIDAK PAS
   CENTRAL API CLIENT
========================================================== */

window.SIDAK_API = (() => {

  const API_URL =
    "https://script.google.com/macros/s/AKfycbxwFdRhND2s_1sIg8VdGougOzIkCb-hXcxz_Hv_qhiha2WOgE2VgA-UnHZ-0icUxSto/exec";

  async function request(action, payload = {}) {

    try {

      const response = await fetch(API_URL, {
        method: "POST",
        redirect: "follow",
        headers: {
          "Content-Type": "text/plain;charset=utf-8"
        },
        body: JSON.stringify({
          action,
          ...payload
        })
      });

      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }

      const result = await response.json();

      if (!result || typeof result.success !== "boolean") {
        throw new Error("Respons API tidak valid.");
      }

      return result;

    } catch (error) {

      console.error("SIDAK API:", error);

      return {
        success: false,
        message:
          "Koneksi ke server SIDAK PAS gagal. " +
          "Periksa koneksi atau konfigurasi API."
      };

    }

  }

  return {

    login(nip, password) {
      return request("login", { nip, password });
    },

    getCurrentUser(token) {
      return request("getCurrentUser", { token });
    },

    logout(token) {
      return request("logout", { token });
    },

    changePassword(token, oldPassword, newPassword) {
      return request("changePassword", {
        token,
        oldPassword,
        newPassword
      });
    },

    testConnection() {
      return request("testConnection");
    }

  };

})();

