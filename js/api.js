/* ==========================================================
   SIDAK PAS
   API CLIENT WRAPPER (GITHUB PAGES -> APPS SCRIPT)
========================================================== */

window.SIDAK_API = {
  // GANTI URL INI dengan URL Web App hasil Deploy Apps Script Anda
  URL: "https://script.google.com/macros/s/AKfycbygMJCK7puiJe4Zh7KVMfaGcB-dgaHMfVGORdw_Vl2EjGX5im3Vw_RzmnbLhzLM8tj0Tg/exec",

  call: async function(action, payload = {}) {
    const token =
      (window.SIDAK_AUTH && window.SIDAK_AUTH.token) ||
      localStorage.getItem("SIDAK_PAS_TOKEN") ||
      "";

    const response = await fetch(this.URL, {
      method: "POST",
      // text/plain wajib agar tidak memicu preflight CORS error di Apps Script
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify({
        action: action,
        token: token,
        ...payload
      })
    });

    if (!response.ok) {
      throw new Error("Gagal terhubung ke server (" + response.status + ").");
    }

    return await response.json();
  }
};
