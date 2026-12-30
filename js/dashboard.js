/* ==========================================================
   DASHBOARD KLIEN
   VERSION 5.5 — LIVE PREMIUM COMMAND CENTER

   FOUR SOURCE SHEETS
   FIVE PK SLIDES • ROLE ACCESS • SEARCH PAGINATION
   AUTO TICKER • LIVE SUMMARY CARDS
========================================================== */

(function () {
  "use strict";

  /* ========================================================
     01. CONFIGURATION & GLOBAL DATA
  ======================================================== */

  let allData = [];
  let dataDewasa = [];
  let dataAnak = [];
  let statistikPK = [];
  let filteredData = [];

  let clockTimer = null;
  let pkSlideTimer = null;
  let dashboardLiveRefreshTimer = null;

  let liveSummaryInFlight = false;
  let currentPKIndex = 0;

  let dashboardLoading = false;
  let dashboardInitialized = false;
  let pendingReload = false;

  let selectedPerkara = "";
  let searchPKKeyword = "";
  let searchKlienKeyword = "";

  let currentPage = 1;
  let pageSize = 10;

  const PK_SLIDE_INTERVAL = 18000;
  const PK_ITEMS_PER_SLIDE = 4;
  const TABLE_TICKER_DURATION = 1200;
  const DASHBOARD_LIVE_REFRESH_INTERVAL = 15000;

  /* ========================================================
     02. AUTHENTICATION & ROLE HELPERS
  ======================================================== */

  function getAuth() {
    return window.SIDAK_AUTH || null;
  }

  function getToken() {
    const auth = getAuth();
    return auth && auth.token ? auth.token : "";
  }

  function getAuthUser() {
    const auth = getAuth();
    return auth && auth.user ? auth.user : {};
  }

  function getRole() {
    const user = getAuthUser();

    return String(
      user.role ||
      user.hakAkses ||
      user.hak_akses ||
      ""
    ).trim().toLowerCase();
  }

  function getUserName() {
    const user = getAuthUser();

    return String(
      user.nama ||
      user.namaPegawai ||
      user.nama_pegawai ||
      user.name ||
      user.nip ||
      "Pengguna"
    ).trim();
  }

  function isUserRole() {
    return getRole() === "user";
  }

  function hasPKSearchAccess() {
    return ["registrasi", "administrator", "admin"].includes(getRole());
  }

  function hasInputAccess() {
    return ["registrasi", "administrator", "admin"].includes(getRole());
  }

  function isAuthenticated() {
    const auth = getAuth();

    return Boolean(
      auth &&
      auth.token &&
      auth.isAuthenticated !== false
    );
  }

  function applyDashboardRole() {
    const role = getRole();
    const userMode = role === "user";
    const inputAllowed = hasInputAccess();
    const pkSearchAllowed = hasPKSearchAccess();

    const root = document.getElementById("dashboardKlienRoot");

    if (root) {
      root.setAttribute("data-role", role || "user");

      root.classList.remove(
        "role-user",
        "role-registrasi",
        "role-administrator"
      );

      root.classList.add("role-" + (role || "user"));
    }

    document.body.classList.toggle("role-user", userMode);
    document.body.classList.toggle("role-registrasi", role === "registrasi");

    document.body.classList.toggle(
      "role-administrator",
      role === "administrator" || role === "admin"
    );

    /*
     * Mode USER:
     * Dashboard statistik dan slideshow tetap mengikuti
     * ketentuan hak akses sebelumnya.
     *
     * Elemen notificationSystem sudah tidak digunakan.
     */

    setDisplay([
      "#klienTopDashboard",
      "#pkSection",
      "#caseFilterPanel"
    ], !userMode);

    setDisplay([
      "#searchPKContainer",
      "#searchNamaPK",
      "#clearSearchPK"
    ], pkSearchAllowed);

    setDisplay([
      "#btnInputKlien",
      "#inputKlienButton",
      ".btn-input-klien"
    ], inputAllowed);

    const pkInput = document.getElementById("searchNamaPK");

    if (!pkSearchAllowed && pkInput) {
      pkInput.value = "";
      searchPKKeyword = "";
    }

    if (userMode) {
      selectedPerkara = "";

      const caseFilter = document.getElementById("filterPerkara");

      if (caseFilter) {
        caseFilter.value = "";
      }
    }
  }

  function setDisplay(selectors, visible) {
    selectors.forEach(function (selector) {
      document.querySelectorAll(selector).forEach(function (element) {
        element.style.display = visible ? "" : "none";
      });
    });
  }

  function roleLabel(role) {
    if (role === "administrator" || role === "admin") {
      return "ADMINISTRATOR";
    }

    if (role === "registrasi") return "REGISTRASI";
    if (role === "user") return "USER";

    return "PENGGUNA";
  }

  /* ========================================================
     03. INITIALIZATION
  ======================================================== */

  function initializeDashboard() {
    if (!document.getElementById("digitalClock")) return;
    if (!isAuthenticated()) return;
    if (dashboardInitialized) return;

    dashboardInitialized = true;

    applyDashboardRole();

    startClock();
    initializeSearchEvents();
    initializeCaseFilter();
    initializeInputKlienButton();
    initializeClientDetailEvents();
    initializePaginationEvents();

    loadDashboard();
  }

  function resetDashboardInitialization() {
    stopDashboardTimers();

    dashboardInitialized = false;
    dashboardLoading = false;

    allData = [];
    dataDewasa = [];
    dataAnak = [];
    statistikPK = [];
    filteredData = [];

    selectedPerkara = "";
    searchPKKeyword = "";
    searchKlienKeyword = "";
    currentPage = 1;

    initializeDashboard();
  }

  document.addEventListener("SIDAK_AUTH_READY", function () {
    resetDashboardInitialization();
  });

  document.addEventListener("sidig:dashboard-loaded", function () {
    dashboardInitialized = false;
    initializeDashboard();
  });

  document.addEventListener("klienDashboardReady", function () {
    dashboardInitialized = false;
    initializeDashboard();
  });

  document.addEventListener("klien:data-saved", function () {
    window.reloadDashboardKlien();
  });

  document.addEventListener("klien:request-dashboard-refresh", function () {
    window.reloadDashboardKlien();
  });

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initializeDashboard,
      { once: true }
    );
  } else {
    initializeDashboard();
  }

  /* ========================================================
     04. DIGITAL CLOCK
  ======================================================== */

  function startClock() {
    if (clockTimer) {
      clearInterval(clockTimer);
    }

    function updateClock() {
      const now = new Date();

      const clock = document.getElementById("digitalClock");
      const date = document.getElementById("digitalDate");

      if (clock) {
        clock.textContent = now.toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false
        });
      }

      if (date) {
        date.textContent = now.toLocaleDateString("id-ID", {
          weekday: "long",
          day: "2-digit",
          month: "long",
          year: "numeric"
        });
      }
    }

    updateClock();

    clockTimer = setInterval(updateClock, 1000);
  }

  /* ========================================================
     05. LOAD DASHBOARD DATA (API MODE - GITHUB PAGES)
  ======================================================== */

  async function loadDashboard() {
    if (dashboardLoading) {
      pendingReload = true;
      return;
    }

    const token = getToken();

    if (!token) {
      showDashboardError(
        "Sesi login tidak tersedia. Silakan login kembali."
      );
      return;
    }

    if (typeof window.SIDAK_API === "undefined") {
      showDashboardError(
        "Koneksi API (js/api.js) tidak tersedia."
      );
      return;
    }

    dashboardLoading = true;

    try {
      const res = await SIDAK_API.call("getDashboardKlienData", { token: token });
      dashboardLoading = false;

      if (!res || res.success === false) {
        showDashboardError(
          res && res.message
            ? res.message
            : "Data dashboard tidak dapat dimuat."
        );
        processPendingDashboardReload();
        return;
      }

      dataDewasa = normalizeClientRows(
        Array.isArray(res.dataDewasa) ? res.dataDewasa : [],
        "DEWASA"
      );

      dataAnak = normalizeClientRows(
        Array.isArray(res.dataAnak) ? res.dataAnak : [],
        "ANAK"
      );

      if (dataDewasa.length || dataAnak.length) {
        allData = dataDewasa.concat(dataAnak);
      } else if (Array.isArray(res.data)) {
        allData = res.data.map(function (row) {
          const item = normalizeClientRow(row);
          item.jenisKlien = normalizeClientType(getJenisKlien(row));
          return item;
        });

        dataDewasa = allData.filter(function (row) {
          return normalizeClientType(getJenisKlien(row)) === "DEWASA";
        });

        dataAnak = allData.filter(function (row) {
          return normalizeClientType(getJenisKlien(row)) === "ANAK";
        });
      } else {
        allData = [];
      }

      allData = allData.map(function (row, index) {
        const item = Object.assign({}, row);
        item.no = index + 1;
        return item;
      });

      if (Array.isArray(res.statistikPK)) {
        statistikPK = normalizePKStatistics(res.statistikPK);
      } else if (Array.isArray(res.dataPK)) {
        statistikPK = normalizePKStatistics(res.dataPK);
      } else {
        statistikPK = buildPKStatistics(allData);
      }

      if (!statistikPK.length) {
        statistikPK = buildPKStatistics(allData);
      }

      setText(
        "totalAktif",
        numberValue(res.totalAktif != null ? res.totalAktif : allData.length)
      );
      setText(
        "totalDewasa",
        numberValue(res.totalDewasa != null ? res.totalDewasa : dataDewasa.length)
      );
      setText(
        "totalAnak",
        numberValue(res.totalAnak != null ? res.totalAnak : dataAnak.length)
      );
      setText("wajibLaporHariIni", numberValue(res.wajibLaporHariIni));
      setText("wajibLaporBulanIni", numberValue(res.wajibLaporBulanIni));

      populateCaseFilter();
      updateCaseStatistics();
      renderPKSlideshow(statistikPK);
      applyDashboardRole();
      applyDashboardFilters();
      startDashboardLiveRefresh();
      processPendingDashboardReload();

    } catch (err) {
      dashboardLoading = false;
      console.error("Kesalahan mengambil data dashboard:", err);
      showDashboardError(
        err && err.message
          ? err.message
          : "Terjadi kesalahan saat mengambil data."
      );
      processPendingDashboardReload();
    }
  }

  /* ========================================================
     06. NORMALIZE CLIENT DATA
  ======================================================== */

  function normalizeClientRows(rows, type) {
    return rows.map(function (row) {
      const normalized = normalizeClientRow(row);

      normalized.jenisKlien =
        normalizeClientType(getJenisKlien(normalized)) || type;

      return normalized;
    });
  }

  function normalizeClientRow(row) {
    const result = Object.assign({}, row || {});

    result.register = result.register || getRegister(row);
    result.nama = result.nama || getNama(row);
    result.perkara = result.perkara || getPerkara(row);

    result.tglMulai =
      result.tglMulai || getTanggalMulai(row);

    result.tglAkhir =
      result.tglAkhir || getTanggalAkhir(row);

    result.namaPK =
      result.namaPK || getNamaPK(row);

    result.asalUPT =
      result.asalUPT || getAsalUPT(row);

    result.jenisKlien =
      normalizeClientType(getJenisKlien(row));

    /*
     * sumberSheet dipertahankan jika tersedia.
     * Contoh:
     * KLIEN DEWASA
     * FORM DEWASA
     * KLIEN ANAK
     * FORM ANAK
     */

    result.sumberSheet =
      result.sumberSheet ||
      result.sheetName ||
      result.namaSheet ||
      "";

    return result;
  }

  function normalizeClientType(value) {
    const text = normalizeText(value);

    if (
      text === "dewasa" ||
      text === "klien dewasa"
    ) {
      return "DEWASA";
    }

    if (
      text === "anak" ||
      text === "klien anak"
    ) {
      return "ANAK";
    }

    return "";
  }

  /* ========================================================
     07. BASIC HELPERS
  ======================================================== */

  function numberValue(value) {
    const number = Number(value);

    return Number.isFinite(number) ? number : 0;
  }

  function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
      element.textContent = value == null ? "" : value;
    }
  }

  function normalizeText(value) {
    return String(value == null ? "" : value)
      .trim()
      .toLocaleLowerCase("id-ID")
      .replace(/\s+/g, " ");
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function showDashboardError(message) {
    const tbody = document.getElementById("tableBody");

    if (tbody) {
      tbody.classList.remove(
        "ticker-active",
        "ticker-paused"
      );

      tbody.innerHTML = `
        <tr>
          <td colspan="8" class="table-loading">
            ${escapeHtml(message)}
          </td>
        </tr>
      `;
    }

    setText("tableTotal", 0);
    setText("tableInfo", "DATA GAGAL DIMUAT");
    setText("caseTotal", 0);
    setText("caseTotalDewasa", 0);
    setText("caseTotalAnak", 0);

    setSearchResultCount(0);
  }

  /* ========================================================
     08. DATA FIELD HELPERS
  ======================================================== */

  function getField(row, keys) {
    if (!row) return "";

    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];

      if (
        row[key] !== undefined &&
        row[key] !== null &&
        row[key] !== ""
      ) {
        return row[key];
      }
    }

    return "";
  }

  function getRegister(row) {
    return getField(row, [
      "register",
      "NO REGISTER",
      "NO. REGISTER",
      "noRegister",
      "A"
    ]);
  }

  function getNama(row) {
    return getField(row, [
      "nama",
      "NAMA KLIEN",
      "NAMA",
      "namaKlien",
      "B"
    ]);
  }

  function getPerkara(row) {
    return getField(row, [
      "perkara",
      "PERKARA",
      "C"
    ]);
  }

  function getTanggalMulai(row) {
    return getField(row, [
      "tglMulai",
      "TGL MULAI PEMBIMBINGAN",
      "tanggalMulai",
      "D"
    ]);
  }

  function getTanggalAkhir(row) {
    return getField(row, [
      "tglAkhir",
      "TGL AKHIR PEMBIMBINGAN",
      "tanggalAkhir",
      "F"
    ]);
  }

  function getNamaPK(row) {
    return getField(row, [
      "namaPK",
      "NAMA PK",
      "pk",
      "E"
    ]);
  }

  function getAsalUPT(row) {
    return getField(row, [
      "asalUPT",
      "ASAL UPT",
      "G"
    ]);
  }

  function getJenisKlien(row) {
    return getField(row, [
      "jenisKlien",
      "JENIS KLIEN",
      "jenis",
      "tipeKlien"
    ]);
  }

  /* ========================================================
     09. DATE FORMAT
  ======================================================== */

  function formatDate(value) {
    if (!value) return "-";

    if (value instanceof Date && !isNaN(value)) {
      return value.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
      });
    }

    const text = String(value).trim();

    if (!text) return "-";

    if (/^\d{2}\/\d{2}\/\d{4}$/.test(text)) {
      return text;
    }

    const isoMatch = text.match(
      /^(\d{4})-(\d{2})-(\d{2})/
    );

    if (isoMatch) {
      return (
        isoMatch[3] + "/" +
        isoMatch[2] + "/" +
        isoMatch[1]
      );
    }

    const parsed = new Date(text);

    if (!isNaN(parsed)) {
      return parsed.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
      });
    }

    return text;
  }

  /* ========================================================
     10. INPUT KLIEN BUTTON
  ======================================================== */

  function initializeInputKlienButton() {
    if (window.__klienInputButtonInitialized) return;

    window.__klienInputButtonInitialized = true;

    document.addEventListener("click", function (event) {
      const target = event.target;

      if (!target || !target.closest) return;

      const button = target.closest(
        "#btnInputKlien, #inputKlienButton, .btn-input-klien"
      );

      if (!button) return;

      event.preventDefault();

      if (!hasInputAccess()) {
        alert(
          "Anda tidak memiliki hak akses untuk input klien."
        );

        return;
      }

      openInputKlienPopup();
    });
  }

  function openInputKlienPopup() {
    if (!hasInputAccess()) return;

    if (typeof window.openInputKlien === "function") {
      window.openInputKlien();
      return;
    }

    if (typeof window.openInputKlienModal === "function") {
      window.openInputKlienModal();
      return;
    }

    document.dispatchEvent(
      new CustomEvent("klien:open-input", {
        detail: {
          source: "dashboard",
          mode: "create"
        }
      })
    );
  }

  /* ========================================================
     11. CLIENT DETAIL CLICK
  ======================================================== */

  function initializeClientDetailEvents() {
    if (window.__klienDetailEventsInitialized) return;

    window.__klienDetailEventsInitialized = true;

    document.addEventListener("click", function (event) {
      const target = event.target;

      if (!target || !target.closest) return;

      const button = target.closest(
        ".nama-klien-link, .client-name-link, [data-action='detail-klien']"
      );

      if (!button) return;

      event.preventDefault();

      const index = Number(
        button.getAttribute("data-client-index")
      );

      if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= filteredData.length
      ) {
        return;
      }

      const row = filteredData[index];

      if (row) {
        openClientDetail(row);
      }
    });
  }

  function openClientDetail(row) {
    const clientData = Object.assign({}, row);

    document.dispatchEvent(
      new CustomEvent("klien:open-detail", {
        detail: {
          source: "dashboard",
          client: clientData
        }
      })
    );

    if (typeof window.openDetailKlienModal === "function") {
      window.openDetailKlienModal(clientData);
    }
  }

  /* ========================================================
     12. CASE FILTER
  ======================================================== */

  function initializeCaseFilter() {
    if (window.__klienCaseFilterInitialized) return;

    window.__klienCaseFilterInitialized = true;

    document.addEventListener("change", function (event) {
      if (
        !event.target ||
        event.target.id !== "filterPerkara"
      ) {
        return;
      }

      selectedPerkara = event.target.value || "";
      currentPage = 1;

      updateCaseStatistics();
      applyDashboardFilters();
    });
  }

  function populateCaseFilter() {
    const filter = document.getElementById("filterPerkara");

    if (!filter) return;

    const previousValue =
      selectedPerkara || filter.value || "";

    const caseMap = new Map();

    allData.forEach(function (row) {
      const perkara = String(
        getPerkara(row) || ""
      ).trim();

      if (!perkara) return;

      const key = normalizeText(perkara);

      if (!caseMap.has(key)) {
        caseMap.set(key, perkara);
      }
    });

    const cases = Array.from(caseMap.values()).sort(
      function (a, b) {
        return a.localeCompare(" " + b, "id", {
          sensitivity: "base"
        });
      }
    );

    let html = '<option value="">SEMUA PERKARA</option>';

    cases.forEach(function (perkara) {
      html += `
        <option value="${escapeHtml(perkara)}">
          ${escapeHtml(perkara)}
        </option>
      `;
    });

    filter.innerHTML = html;

    const matchingCase = cases.find(function (item) {
      return (
        normalizeText(item) ===
        normalizeText(previousValue)
      );
    });

    if (matchingCase) {
      filter.value = matchingCase;
      selectedPerkara = matchingCase;
    } else {
      filter.value = "";
      selectedPerkara = "";
    }
  }

  function updateCaseStatistics() {
    let selectedRows = allData;

    if (selectedPerkara) {
      selectedRows = allData.filter(function (row) {
        return (
          normalizeText(getPerkara(row)) ===
          normalizeText(selectedPerkara)
        );
      });
    }

    setText("caseTotal", selectedRows.length);

    setText(
      "caseTotalDewasa",
      selectedRows.filter(function (row) {
        return (
          normalizeClientType(getJenisKlien(row)) ===
          "DEWASA"
        );
      }).length
    );

    setText(
      "caseTotalAnak",
      selectedRows.filter(function (row) {
        return (
          normalizeClientType(getJenisKlien(row)) ===
          "ANAK"
        );
      }).length
    );

    const selectedName =
      document.getElementById("caseSelectedName");

    if (selectedName) {
      selectedName.textContent =
        selectedPerkara || "SEMUA PERKARA";

      selectedName.title =
        selectedPerkara || "SEMUA PERKARA";
    }
  }

  /* ========================================================
     13. SEARCH EVENTS
  ======================================================== */

  function initializeSearchEvents() {
    if (window.__klienSearchEventsInitialized) return;

    window.__klienSearchEventsInitialized = true;

    document.addEventListener("input", function (event) {
      const target = event.target;

      if (!target) return;

      if (target.id === "searchNamaPK") {
        if (!hasPKSearchAccess()) {
          target.value = "";
          return;
        }

        searchPKKeyword = target.value || "";
        currentPage = 1;

        applyDashboardFilters();
      }

      if (target.id === "searchNamaKlien") {
        searchKlienKeyword = target.value || "";
        currentPage = 1;

        applyDashboardFilters();
      }
    });

    document.addEventListener("click", function (event) {
      const target = event.target;

      if (!target || !target.closest) return;

      if (target.closest("#clearSearchPK")) {
        event.preventDefault();

        const input =
          document.getElementById("searchNamaPK");

        if (input) {
          input.value = "";
          input.focus();
        }

        searchPKKeyword = "";
        currentPage = 1;

        applyDashboardFilters();
      }

      if (target.closest("#clearSearchKlien")) {
        event.preventDefault();

        const input =
          document.getElementById("searchNamaKlien");

        if (input) {
          input.value = "";
          input.focus();
        }

        searchKlienKeyword = "";
        currentPage = 1;

        applyDashboardFilters();
      }
    });
  }

  /* ========================================================
     14. APPLY ALL DASHBOARD FILTERS
  ======================================================== */

  function applyDashboardFilters() {
    let result = allData.slice();

    if (selectedPerkara) {
      result = result.filter(function (row) {
        return (
          normalizeText(getPerkara(row)) ===
          normalizeText(selectedPerkara)
        );
      });
    }

    const keywordPK = normalizeText(searchPKKeyword);

    if (keywordPK && hasPKSearchAccess()) {
      result = result.filter(function (row) {
        return normalizeText(
          getNamaPK(row)
        ).includes(keywordPK);
      });
    }

    const keywordKlien = normalizeText(searchKlienKeyword);

    if (keywordKlien) {
      result = result.filter(function (row) {
        return normalizeText(
          getNama(row)
        ).includes(keywordKlien);
      });
    }

    filteredData = result;

    currentPage = Math.min(
      currentPage,
      Math.max(
        1,
        Math.ceil(filteredData.length / pageSize)
      )
    );

    renderTable(filteredData);
  }

  /* ========================================================
     15. PK STATISTICS
  ======================================================== */

  function normalizePKStatistics(rows) {
    return rows.map(function (item) {
      return {
        namaPK: getField(item, [
          "namaPK",
          "nama",
          "NAMA PK",
          "pk"
        ]) || "PK BELUM TERDATA",

        jumlahKlien: numberValue(
          getField(item, [
            "jumlahKlien",
            "total",
            "jumlah",
            "totalKlien"
          ])
        ),

        klienDewasa: numberValue(
          getField(item, [
            "klienDewasa",
            "dewasa",
            "totalDewasa"
          ])
        ),

        klienAnak: numberValue(
          getField(item, [
            "klienAnak",
            "anak",
            "totalAnak"
          ])
        )
      };
    }).filter(function (item) {
      return item.namaPK;
    });
  }

  function buildPKStatistics(rows) {
    const map = new Map();

    rows.forEach(function (row) {
      const nama = String(
        getNamaPK(row) || ""
      ).trim();

      if (!nama) return;

      const key = normalizeText(nama);

      if (!map.has(key)) {
        map.set(key, {
          namaPK: nama,
          jumlahKlien: 0,
          klienDewasa: 0,
          klienAnak: 0
        });
      }

      const item = map.get(key);

      item.jumlahKlien++;

      const type = normalizeClientType(
        getJenisKlien(row)
      );

      if (type === "DEWASA") {
        item.klienDewasa++;
      }

      if (type === "ANAK") {
        item.klienAnak++;
      }
    });

    return Array.from(map.values()).sort(
      function (a, b) {
        return b.jumlahKlien - a.jumlahKlien;
      }
    );
  }

  /* ========================================================
     16. MAIN TABLE + AUTO TICKER
  ======================================================== */

  function renderTable(data) {
    const tbody = document.getElementById("tableBody");

    if (!tbody) return;

    tbody.classList.remove(
      "ticker-active",
      "ticker-paused"
    );

    tbody.style.animationDuration =
      TABLE_TICKER_DURATION + "s";

    const hasSearch = Boolean(
      normalizeText(searchPKKeyword) ||
      normalizeText(searchKlienKeyword) ||
      selectedPerkara
    );

    if (!data || !data.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" class="table-loading">
            DATA KLIEN TIDAK DITEMUKAN
          </td>
        </tr>
      `;

      updateTableInformation(0);
      renderPagination(0);
      setSearchResultCount(0);

      return;
    }

    if (hasSearch) {
      renderPaginatedTable(data);

      tbody.classList.add("ticker-paused");

      return;
    }

    let rowsHTML = "";

    data.forEach(function (row, index) {
      rowsHTML += buildTableRow(row, index);
    });

    const shouldAnimate = data.length > 2;

    tbody.innerHTML = shouldAnimate
      ? rowsHTML + rowsHTML
      : rowsHTML;

    updateTableInformation(data.length);
    renderPagination(data.length);
    setSearchResultCount(data.length);

    if (shouldAnimate) {
      requestAnimationFrame(function () {
        tbody.style.animationDuration =
          TABLE_TICKER_DURATION + "s";

        tbody.classList.add("ticker-active");
      });
    } else {
      tbody.classList.add("ticker-paused");
    }
  }

  function renderPaginatedTable(data) {
    const tbody = document.getElementById("tableBody");

    if (!tbody) return;

    const total = data.length;

    const totalPages = Math.max(
      1,
      Math.ceil(total / pageSize)
    );

    currentPage = Math.max(
      1,
      Math.min(currentPage, totalPages)
    );

    const start = (currentPage - 1) * pageSize;

    const pageRows = data.slice(
      start,
      start + pageSize
    );

    let html = "";

    pageRows.forEach(function (row, index) {
      html += buildTableRow(row, start + index);
    });

    tbody.innerHTML = html;

    tbody.classList.remove("ticker-active");
    tbody.classList.add("ticker-paused");

    updateTableInformation(total);
    renderPagination(total);
    setSearchResultCount(total);
  }

  function buildTableRow(row, index) {
    const nama = getNama(row) || "-";

    return `
      <tr>
        <td>${index + 1}</td>

        <td>
          ${escapeHtml(getRegister(row) || "-")}
        </td>

        <td>
          <button
            type="button"
            class="nama-klien-link"
            data-action="detail-klien"
            data-client-index="${index}"
            title="Lihat detail klien: ${escapeHtml(nama)}"
            aria-label="Lihat detail klien ${escapeHtml(nama)}">

            ${escapeHtml(nama)}

          </button>
        </td>

        <td>
          ${escapeHtml(getPerkara(row) || "-")}
        </td>

        <td>
          ${escapeHtml(formatDate(getTanggalMulai(row)))}
        </td>

        <td>
          ${escapeHtml(formatDate(getTanggalAkhir(row)))}
        </td>

        <td>
          ${escapeHtml(getNamaPK(row) || "-")}
        </td>

        <td>
          ${escapeHtml(getAsalUPT(row) || "-")}
        </td>
      </tr>
    `;
  }

  /* ========================================================
     17. TABLE INFORMATION & SEARCH RESULT COUNT
  ======================================================== */

  function updateTableInformation(total) {
    const count =
      typeof total === "number"
        ? total
        : allData.length;

    setText("tableTotal", count);

    let info = "MENAMPILKAN " + count + " KLIEN AKTIF";

    if (selectedPerkara) {
      info += " • PERKARA: " + selectedPerkara;
    }

    if (searchPKKeyword) {
      info += " • FILTER PK";
    }

    if (searchKlienKeyword) {
      info += " • FILTER NAMA KLIEN";
    }

    setText("tableInfo", info);
  }

  function setSearchResultCount(total) {
    const resultText =
      document.getElementById("tableSearchResultText");

    const resultTotal =
      document.getElementById("tableSearchResultTotal");

    const resultWrap =
      document.getElementById("tableSearchResult");

    const isSearching = Boolean(
      normalizeText(searchPKKeyword) ||
      normalizeText(searchKlienKeyword)
    );

    if (resultWrap) {
      resultWrap.style.display = isSearching ? "" : "none";
    }

    if (resultText) {
      resultText.textContent = searchPKKeyword
        ? "HASIL PENCARIAN PEMBIMBING"
        : "HASIL PENCARIAN KLIEN";
    }

    if (resultTotal) {
      resultTotal.textContent = String(total || 0);
    }
  }

  /* ========================================================
     18. PAGINATION
  ======================================================== */

  function initializePaginationEvents() {
    if (window.__klienPaginationInitialized) return;

    window.__klienPaginationInitialized = true;

    document.addEventListener("click", function (event) {
      const target = event.target;

      if (!target || !target.closest) return;

      if (target.closest("#paginationFirst")) {
        event.preventDefault();
        goToPage(1);

      } else if (target.closest("#paginationPrev")) {
        event.preventDefault();
        goToPage(currentPage - 1);

      } else if (target.closest("#paginationNext")) {
        event.preventDefault();
        goToPage(currentPage + 1);

      } else if (target.closest("#paginationLast")) {
        event.preventDefault();

        goToPage(
          Math.ceil(filteredData.length / pageSize)
        );

      } else {
        const pageButton =
          target.closest("[data-page-number]");

        if (pageButton) {
          event.preventDefault();

          goToPage(
            Number(
              pageButton.getAttribute("data-page-number")
            )
          );
        }
      }
    });
  }

  function goToPage(page) {
    const totalPages = Math.max(
      1,
      Math.ceil(filteredData.length / pageSize)
    );

    currentPage = Math.max(
      1,
      Math.min(Number(page) || 1, totalPages)
    );

    renderPaginatedTable(filteredData);
  }

  function renderPagination(total) {
    const wrap =
      document.getElementById("tablePagination");

    const info =
      document.getElementById("paginationInfo");

    const numbers =
      document.getElementById("paginationNumbers");

    const isSearching = Boolean(
      normalizeText(searchPKKeyword) ||
      normalizeText(searchKlienKeyword) ||
      selectedPerkara
    );

    if (!wrap) return;

    wrap.style.display =
      isSearching && total > 0 ? "" : "none";

    const totalPages = Math.max(
      1,
      Math.ceil(total / pageSize)
    );

    const start = total
      ? ((currentPage - 1) * pageSize) + 1
      : 0;

    const end = Math.min(
      currentPage * pageSize,
      total
    );

    if (info) {
      info.textContent = total
        ? "Menampilkan " + start + "–" + end +
          " dari " + total + " klien"
        : "Tidak ada data";
    }

    if (numbers) {
      const first = Math.max(
        1,
        currentPage - 2
      );

      const last = Math.min(
        totalPages,
        first + 4
      );

      let html = "";

      for (let page = first; page <= last; page++) {
        html += `
          <button
            type="button"
            class="pagination-number ${page === currentPage ? "active" : ""}"
            data-page-number="${page}"
            aria-label="Halaman ${page}"
            ${page === currentPage ? 'aria-current="page"' : ""}>

            ${page}

          </button>
        `;
      }

      numbers.innerHTML = html;
    }

    setButtonDisabled(
      "paginationFirst",
      currentPage <= 1
    );

    setButtonDisabled(
      "paginationPrev",
      currentPage <= 1
    );

    setButtonDisabled(
      "paginationNext",
      currentPage >= totalPages
    );

    setButtonDisabled(
      "paginationLast",
      currentPage >= totalPages
    );
  }

  function setButtonDisabled(id, disabled) {
    const button = document.getElementById(id);

    if (!button) return;

    button.disabled = Boolean(disabled);

    button.setAttribute(
      "aria-disabled",
      disabled ? "true" : "false"
    );
  }

  /* ========================================================
     19. PK SLIDESHOW — FIVE CARDS PER VIEW
  ======================================================== */

  function renderPKSlideshow(data) {
    const container =
      document.getElementById("pkSlideContainer");

    if (!container) return;

    stopPKSlideshow();

    statistikPK = Array.isArray(data) ? data : [];

    currentPKIndex = 0;

    if (!statistikPK.length) {
      container.innerHTML = `
        <div class="pk-empty">
          <span>◈</span>

          <h3>DATA PEMBIMBING BELUM TERSEDIA</h3>

          <p>
            Belum ada statistik pembimbing kemasyarakatan.
          </p>
        </div>
      `;

      updatePKSlideNavigation();

      return;
    }

    renderCurrentPKSlide();
    updatePKSlideNavigation();

    if (statistikPK.length > PK_ITEMS_PER_SLIDE) {
      startPKSlideshow();
    }
  }

  function renderCurrentPKSlide() {
    const container =
      document.getElementById("pkSlideContainer");

    if (!container || !statistikPK.length) return;

    const slideItems = statistikPK.slice(
      currentPKIndex,
      currentPKIndex + PK_ITEMS_PER_SLIDE
    );

    let html = "";

    slideItems.forEach(function (item, index) {
      const nama =
        item.namaPK || "PK BELUM TERDATA";

      const jumlah =
        numberValue(item.jumlahKlien);

      const dewasa =
        numberValue(item.klienDewasa);

      const anak =
        numberValue(item.klienAnak);

      const colorClass =
        "pk-slide--color-" + ((index % 5) + 1);

      html += `
        <div class="pk-slide ${colorClass}">

          <div class="pk-slide-label">
            PEMBIMBING KEMASYARAKATAN
          </div>

          <div class="pk-slide-name">
            ${escapeHtml(nama)}
          </div>

          <div class="pk-slide-total">
            ${jumlah}
            <span>KLIEN</span>
          </div>

          <div class="pk-slide-detail">

            <div>
              <span>DEWASA</span>
              <strong>${dewasa}</strong>
            </div>

            <div>
              <span>ANAK</span>
              <strong>${anak}</strong>
            </div>

          </div>
        </div>
      `;
    });

    container.innerHTML = html;

    updatePKSlideNavigation();
  }

  function startPKSlideshow() {
    stopPKSlideshow();

    if (statistikPK.length <= PK_ITEMS_PER_SLIDE) {
      return;
    }

    pkSlideTimer = setInterval(function () {
      const maxStart = Math.max(
        0,
        statistikPK.length - PK_ITEMS_PER_SLIDE
      );

      currentPKIndex += PK_ITEMS_PER_SLIDE;

      if (currentPKIndex > maxStart) {
        currentPKIndex = 0;
      }

      renderCurrentPKSlide();

    }, PK_SLIDE_INTERVAL);
  }

  function stopPKSlideshow() {
    if (pkSlideTimer) {
      clearInterval(pkSlideTimer);
      pkSlideTimer = null;
    }
  }

  function updatePKSlideNavigation() {
    const dots =
      document.getElementById("pkSlideDots");

    const prev =
      document.getElementById("pkSlidePrev");

    const next =
      document.getElementById("pkSlideNext");

    const pages = Math.max(
      1,
      Math.ceil(
        statistikPK.length / PK_ITEMS_PER_SLIDE
      )
    );

    const activePage = Math.floor(
      currentPKIndex / PK_ITEMS_PER_SLIDE
    );

    if (dots) {
      let html = "";

      for (let i = 0; i < pages; i++) {
        html += `
          <button
            type="button"
            class="pk-slide-dot ${i === activePage ? "active" : ""}"
            data-pk-page="${i}"
            aria-label="Slide ${i + 1}">
          </button>
        `;
      }

      dots.innerHTML = html;
    }

    if (prev) {
      prev.disabled = pages <= 1;
    }

    if (next) {
      next.disabled = pages <= 1;
    }
  }

  function initializePKNavigation() {
    if (window.__klienPKNavigationInitialized) return;

    window.__klienPKNavigationInitialized = true;

    document.addEventListener("click", function (event) {
      const target = event.target;

      if (!target || !target.closest) return;

      if (target.closest("#pkSlidePrev")) {
        event.preventDefault();
        movePKSlide(-1);

      } else if (target.closest("#pkSlideNext")) {
        event.preventDefault();
        movePKSlide(1);

      } else {
        const dot = target.closest("[data-pk-page]");

        if (dot) {
          event.preventDefault();

          const page = Number(
            dot.getAttribute("data-pk-page")
          );

          currentPKIndex =
            page * PK_ITEMS_PER_SLIDE;

          renderCurrentPKSlide();
          restartPKSlideshow();
        }
      }
    });
  }

  function movePKSlide(direction) {
    const pages = Math.max(
      1,
      Math.ceil(
        statistikPK.length / PK_ITEMS_PER_SLIDE
      )
    );

    if (pages <= 1) return;

    let page = Math.floor(
      currentPKIndex / PK_ITEMS_PER_SLIDE
    );

    page = (page + direction + pages) % pages;

    currentPKIndex =
      page * PK_ITEMS_PER_SLIDE;

    renderCurrentPKSlide();
    restartPKSlideshow();
  }

  function restartPKSlideshow() {
    stopPKSlideshow();
    startPKSlideshow();
  }

  /* ========================================================
     20. LIVE SUMMARY REFRESH — AUTO UPDATE CARDS
  ======================================================== */

  function startDashboardLiveRefresh() {
    if (dashboardLiveRefreshTimer) {
      clearInterval(dashboardLiveRefreshTimer);
    }

    refreshDashboardLiveSummary();

    dashboardLiveRefreshTimer = setInterval(
      refreshDashboardLiveSummary,
      DASHBOARD_LIVE_REFRESH_INTERVAL
    );
  }

  async function refreshDashboardLiveSummary() {
    if (
      liveSummaryInFlight ||
      !isAuthenticated() ||
      !getToken() ||
      typeof window.SIDAK_API === "undefined"
    ) {
      return;
    }

    liveSummaryInFlight = true;

    try {
      const res = await SIDAK_API.call("getDashboardKlienLiveSummary", {
        token: getToken()
      });

      liveSummaryInFlight = false;

      if (!res || res.success === false) return;

      setText("totalAktif", numberValue(res.totalAktif));
      setText("totalDewasa", numberValue(res.totalDewasa));
      setText("totalAnak", numberValue(res.totalAnak));
      setText("wajibLaporHariIni", numberValue(res.wajibLaporHariIni));
      setText("wajibLaporBulanIni", numberValue(res.wajibLaporBulanIni));

    } catch (err) {
      liveSummaryInFlight = false;
      console.warn("Pembaruan ringkasan dashboard gagal:", err);
    }
  }

  /* ========================================================
     21. CLEANUP & PUBLIC RELOAD
  ======================================================== */

  function stopDashboardTimers() {
    if (clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }

    stopPKSlideshow();

    if (dashboardLiveRefreshTimer) {
      clearInterval(dashboardLiveRefreshTimer);
      dashboardLiveRefreshTimer = null;
    }
  }

  window.stopDashboardKlienTimers = stopDashboardTimers;

  window.reloadDashboardKlien = function () {
    stopPKSlideshow();

    if (!isAuthenticated()) return;

    if (dashboardLoading) {
      pendingReload = true;
      return;
    }

    loadDashboard();
  };

  function processPendingDashboardReload() {
    if (
      !pendingReload &&
      !window.__klienDashboardReloadPending
    ) {
      return;
    }

    if (dashboardLoading) return;

    pendingReload = false;
    window.__klienDashboardReloadPending = false;

    loadDashboard();
  }

  /* ========================================================
     22. PUBLIC FILTER RESET
  ======================================================== */

  window.resetDashboardKlienFilter = function () {
    selectedPerkara = "";
    searchPKKeyword = "";
    searchKlienKeyword = "";
    currentPage = 1;

    const filter =
      document.getElementById("filterPerkara");

    const inputPK =
      document.getElementById("searchNamaPK");

    const inputKlien =
      document.getElementById("searchNamaKlien");

    if (filter) filter.value = "";
    if (inputPK) inputPK.value = "";
    if (inputKlien) inputKlien.value = "";

    updateCaseStatistics();
    applyDashboardFilters();
  };

  /* ========================================================
     23. PUBLIC DATA ACCESS — DETAIL POPUP
  ======================================================== */

  window.getDashboardKlienData = function () {
    return allData.map(function (row) {
      return Object.assign({}, row);
    });
  };

  window.getFilteredDashboardKlienData = function () {
    return filteredData.map(function (row) {
      return Object.assign({}, row);
    });
  };

  /* ========================================================
     24. INPUT KLIEN REFRESH BRIDGE
  ======================================================== */

  window.refreshDashboardKlien = function () {
    window.reloadDashboardKlien();
  };

  window.onInputKlienSaved = function () {
    window.reloadDashboardKlien();
  };

  /* ========================================================
     25. INITIALIZE PK NAVIGATION
  ======================================================== */

  initializePKNavigation();

})();
