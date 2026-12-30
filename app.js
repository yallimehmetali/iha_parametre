/* ==========================================================================
   app.js — Merkezi State Yönetimi, Navigasyon, SVG Şemaları, Grafikler & Rapor
   Sıfır bağımlılık · file:// ve GitHub Pages uyumlu (window.EscortApp)
   ========================================================================== */

(function () {
  "use strict";

  const App = window.EscortApp;
  const DATA = App.DATA;
  const Engine = App.Engine;
  const Sim = App.Simulation;

  // --------------------------------------------------------------------------
  // Merkezi Uygulama Durumu (State)
  // --------------------------------------------------------------------------
  function clonePreset(presetId) {
    const p = DATA.presets[presetId] || DATA.presets.b1_full;
    return {
      presetId: presetId,
      aircraft: p.aircraft,
      config: p.config,
      protoMode: p.protoMode,
      formation: p.formation,
      decoy: p.decoy,
      mtow: p.mtow,
      thrust: p.thrust,
      genPower: p.genPower,
      altDerate: p.altDerate,
      payloadCap: p.payloadCap,
      coolCap: p.coolCap,
      payloads: Object.assign({}, p.payloads),
      eaBeams: p.eaBeams,
      eaNulling: p.eaNulling,
      microDoppler: p.microDoppler,
      insZero: p.insZero,
      fwdOffset: p.fwdOffset,
      latOffset: p.latOffset,
      altOffset: p.altOffset,
      blanking: p.blanking
    };
  }

  const state = clonePreset("b1_full");

  const uiState = {
    activePage: "page-1",
    theme: "light",
    selectedZone: "main-aircraft",
    chainStep: 0,
    chainTimer: null,
    selectedGateId: "G01",
    budgetLevers: { k1: true, k2: true, k4: true, blok2: false },
    riskMode: "initial", // "initial" | "residual"
    riskFilterCell: null // { l, i } | null
  };

  const simState = {
    scenarioId: "sc1",
    sc3Mode: "3a",
    groundCuas: true,
    progress: 0, // 0..100
    playing: false,
    speed: 1,
    rafId: null,
    lastTs: 0
  };

  const PAGE_TITLES = {
    "page-1": "01 · Sistem Mimarisi & Sunum Şeması",
    "page-2": "02 · Ön Tasarım & Hesaplama Stüdyosu",
    "page-3": "03 · Görsel Görev & Tehdit Simülatörü",
    "page-4": "04 · MIL-STD-1521B Takvim, Bütçe & 5×5 Risk",
    "page-5": "05 · Tasarım Özeti & Sunum Brifing Raporu"
  };

  // Yardımcı fonksiyonlar
  function $(id) { return document.getElementById(id); }

  function escHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function badgeClass(status) {
    if (status === "ok") return "status-ok";
    if (status === "warn") return "status-warn";
    return "status-fail";
  }

  function meterClass(status) {
    if (status === "ok") return "meter-ok";
    if (status === "warn") return "meter-warn";
    return "meter-fail";
  }

  function fmtM(num) {
    return Number(num).toFixed(1).replace(".", ",");
  }

  // --------------------------------------------------------------------------
  // Navigasyon & Hamburger Menü Çekmecesi & Tema
  // --------------------------------------------------------------------------
  function openDrawer() {
    $("nav-drawer").classList.add("open");
    $("nav-drawer").setAttribute("aria-hidden", "false");
    $("drawer-backdrop").classList.add("open");
    $("btn-open-drawer").setAttribute("aria-expanded", "true");
  }

  function closeDrawer() {
    $("nav-drawer").classList.remove("open");
    $("nav-drawer").setAttribute("aria-hidden", "true");
    $("drawer-backdrop").classList.remove("open");
    $("btn-open-drawer").setAttribute("aria-expanded", "false");
  }

  function navigateTo(pageId) {
    if (!PAGE_TITLES[pageId]) return;
    uiState.activePage = pageId;

    document.querySelectorAll(".page-view").forEach(function (el) {
      el.classList.toggle("active", el.id === pageId);
    });
    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-page") === pageId);
    });

    $("topbar-page-title").textContent = PAGE_TITLES[pageId];
    closeDrawer();
    window.scrollTo({ top: 0, behavior: "instant" });

    if (pageId === "page-3") {
      renderSimulatorAll();
    } else if (pageId === "page-5") {
      renderBriefingReport();
    }
  }

  function toggleTheme() {
    uiState.theme = uiState.theme === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", uiState.theme);
    $("theme-icon").textContent = uiState.theme === "light" ? "☀" : "☾";
    $("theme-label").textContent = uiState.theme === "light" ? "Açık · Sunum" : "Koyu · Kontrol Odası";
    if (uiState.activePage === "page-3") {
      renderSimulatorCanvasOnly();
    }
  }

  function updateSummaryStrip(evalRes) {
    $("strip-aircraft").textContent = evalRes.aircraft.name;
    $("strip-config").textContent = evalRes.config.code;
    $("strip-formation").textContent = state.formation + "'li Kol" + (state.decoy ? " + RF Yemi" : "");
    const badge = $("strip-verdict");
    badge.className = "status-badge " + badgeClass(evalRes.overallStatus);
    badge.textContent = evalRes.overallLabel;
  }

  // ==========================================================================
  // SAYFA 1: SİSTEM MİMARİSİ & SUNUM ŞEMASI
  // ==========================================================================
  function renderMissionSharing() {
    const active = uiState.selectedZone;
    const svgHtml = [
      '<svg viewBox="0 0 820 330" role="img" aria-label="Görev paylaşımı ve öz koruma kırmızı çizgisi şeması">',
      '  <defs>',
      '    <marker id="arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="var(--accent)"/></marker>',
      '    <marker id="arr-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="var(--fail)"/></marker>',
      '  </defs>',
      // Arka güvenli koridor (Ana Uçak Bölgesi)
      '  <g class="svg-zone-hit" data-zone="main-aircraft" style="cursor:pointer">',
      '    <rect x="16" y="24" width="256" height="284" rx="10" fill="' + (active === "main-aircraft" ? "var(--fail-bg)" : "var(--bg-surface)") + '" stroke="var(--fail)" stroke-width="' + (active === "main-aircraft" ? "2.6" : "1.6") + '" stroke-dasharray="6,4"/>',
      '    <text x="144" y="48" text-anchor="middle" fill="var(--fail)" font-size="11" font-weight="700" font-family="var(--font-mono)">ANA UÇAK (ARKA / GÜVENLİ)</text>',
      '    <text x="144" y="65" text-anchor="middle" fill="var(--text-muted)" font-size="10.2">Öz Koruma Kırmızı Çizgisi (&lt;1 sn tepki)</text>',
      '    <circle cx="144" cy="162" r="64" fill="none" stroke="var(--fail)" stroke-width="1.5" stroke-dasharray="4,4"/>',
      '    <text x="144" y="110" text-anchor="middle" fill="var(--fail)" font-size="9.5" font-weight="700">360° ÖZ KORUMA</text>',
      '    <path d="M177,162 L151,156 L133,120 L123,120 L133,156 L109,158 L99,144 L93,144 L99,162 L93,180 L99,180 L109,166 L133,168 L123,204 L133,204 L151,168 Z" fill="var(--accent)"/>',
      '    <text x="144" y="248" text-anchor="middle" fill="var(--text-primary)" font-size="11.5" font-weight="700">KC-135R / A400M / C-130</text>',
      '    <text x="144" y="267" text-anchor="middle" fill="var(--fail)" font-size="10" font-weight="700">RWR · MAWS · DIRCM · çaff/flare</text>',
      '    <text x="144" y="285" text-anchor="middle" fill="var(--text-muted)" font-size="9.5">Son saniye savunma devredilemez</text>',
      '  </g>',
      // Kırmızı çizgi dikey ayraç
      '  <line x1="292" y1="18" x2="292" y2="314" stroke="var(--fail)" stroke-width="2.2" stroke-dasharray="7,5"/>',
      '  <rect x="230" y="6" width="124" height="20" rx="4" fill="var(--fail)"/>',
      '  <text x="292" y="20" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700" font-family="var(--font-mono)">KIRMIZI ÇİZGİ</text>',
      // Refakatçi Bölgesi (Önde/Üstte/Yanal Ofsetli)
      '  <g class="svg-zone-hit" data-zone="escort-uav" style="cursor:pointer">',
      '    <rect x="336" y="24" width="276" height="196" rx="10" fill="' + (active === "escort-uav" ? "var(--accent-soft)" : "var(--bg-surface)") + '" stroke="var(--accent)" stroke-width="' + (active === "escort-uav" ? "2.6" : "1.5") + '"/>',
      '    <text x="474" y="47" text-anchor="middle" fill="var(--accent)" font-size="11" font-weight="700" font-family="var(--font-mono)">REFAKATÇİ PLATFORM (ÖN/ÜST/YANAL)</text>',
      '    <text x="474" y="64" text-anchor="middle" fill="var(--text-muted)" font-size="10">İz türbülansı dışı · Silahsız ortak jet gövdesi</text>',
      '    <path d="M500,112 L472,106 L456,76 L448,76 L454,107 L434,103 L426,94 L422,112 L426,130 L434,121 L454,117 L448,148 L456,148 L472,118 Z" fill="var(--ok)"/>',
      '    <path d="M502,112 L624,66 L624,158 Z" fill="var(--accent)" opacity="0.16"/>',
      '    <text x="474" y="168" text-anchor="middle" fill="var(--text-primary)" font-size="11" font-weight="700">ES · SAR/GMTI · EO/IR · EA Podları</text>',
      '    <text x="474" y="186" text-anchor="middle" fill="var(--ok)" font-size="10" font-weight="700">Erken Uyarı + Burn-Through Daraltma</text>',
      '    <text x="474" y="204" text-anchor="middle" fill="var(--text-muted)" font-size="9.5">Ana uçak yönü nulling + EA–ES blanking</text>',
      '  </g>',
      // Tehdit Radarı (Sağda)
      '  <g>',
      '    <circle cx="722" cy="112" r="70" fill="var(--fail-bg)" stroke="var(--fail)" stroke-width="1.3" stroke-dasharray="5,4"/>',
      '    <circle cx="722" cy="112" r="39" fill="var(--fail)" opacity="0.16" stroke="var(--fail)" stroke-width="1.6"/>',
      '    <polygon points="722,98 734,120 710,120" fill="var(--fail)"/>',
      '    <text x="722" y="138" text-anchor="middle" fill="var(--fail)" font-size="10.5" font-weight="700">TEHDİT IADS / SAM</text>',
      '    <text x="722" y="154" text-anchor="middle" fill="var(--text-muted)" font-size="9">Daraltılmış Kilit Zarfı</text>',
      '  </g>',
      // Link 16 Köprüsü (En üst katmanda, asla örtülmez)
      '  <g>',
      '    <line x1="184" y1="162" x2="416" y2="112" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5,4" marker-start="url(#arr-blue)" marker-end="url(#arr-blue)"/>',
      '    <rect x="234" y="122" width="128" height="34" rx="5" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="1.3"/>',
      '    <text x="298" y="137" text-anchor="middle" fill="var(--accent)" font-size="9.5" font-weight="700" font-family="var(--font-mono)">Link 16 (TDMA)</text>',
      '    <text x="298" y="150" text-anchor="middle" fill="var(--text-muted)" font-size="8.8">Saniye mertebesi · COP</text>',
      '  </g>',
      // Kapsam Dışı Kutusu (Sağ alt — 2 düzenli satır, taşma yok)
      '  <g class="svg-zone-hit" data-zone="out-of-scope" style="cursor:pointer">',
      '    <rect x="336" y="234" width="466" height="74" rx="8" fill="' + (active === "out-of-scope" ? "var(--warn-bg)" : "var(--bg-surface)") + '" stroke="' + (active === "out-of-scope" ? "var(--warn)" : "var(--border-strong)") + '" stroke-width="' + (active === "out-of-scope" ? "2.4" : "1.3") + '"/>',
      '    <text x="354" y="255" fill="var(--text-primary)" font-size="11" font-weight="700" font-family="var(--font-mono)">KAPSAM DIŞI SINIRLAR (YASAK / HARİÇ)</text>',
      '    <text x="354" y="275" fill="var(--text-secondary)" font-size="10.5">✕ Silah / Taarruz Mühimmatı          ✕ Yer Hedefi Vurma</text>',
      '    <text x="354" y="294" fill="var(--text-secondary)" font-size="10.5">✕ Son Saniye Öz Koruma               ✕ Barış Zamanı Rutin Transit</text>',
      '  </g>',
      '</svg>'
    ].join("\n");

    $("svg-mission-share-wrap").innerHTML = svgHtml;

    const cardsHtml = DATA.missionZones.map(function (z) {
      const isAct = z.id === active;
      const toneCls = z.tone === "red" ? " zone-red" : "";
      const bCls = z.tone === "red" ? "status-fail" : (z.tone === "blue" ? "status-ok" : "status-warn");
      return (
        '<button type="button" class="zone-card' + toneCls + (isAct ? " active" : "") + '" data-zone="' + z.id + '">' +
          '<div class="zone-card-head">' +
            '<strong>' + escHtml(z.title) + '</strong>' +
            '<span class="status-badge ' + bCls + '">' + escHtml(z.badge) + '</span>' +
          '</div>' +
          '<p>' + escHtml(isAct ? z.summary + " " + z.detail : z.summary) + '</p>' +
          '<div class="zone-tags">' +
            z.items.map(function (it) { return '<span class="tag-chip">' + escHtml(it) + '</span>'; }).join("") +
          '</div>' +
        '</button>'
      );
    }).join("");

    $("zone-cards-container").innerHTML = cardsHtml;

    document.querySelectorAll("[data-zone]").forEach(function (el) {
      el.addEventListener("click", function () {
        uiState.selectedZone = el.getAttribute("data-zone");
        renderMissionSharing();
      });
    });
  }

  function renderISRChain() {
    const steps = DATA.isrChainSteps;
    const idx = uiState.chainStep;
    const cur = steps[idx];

    $("chain-steps-bar").innerHTML = steps.map(function (s, i) {
      return (
        '<button type="button" class="chain-step-btn' + (i === idx ? " active" : "") + '" data-step-idx="' + i + '" role="tab" aria-selected="' + (i === idx) + '">' +
          '<span class="step-num">' + escHtml(s.code) + '</span>' +
          '<span class="step-title">' + escHtml(s.title) + '</span>' +
          '<span class="step-sub">' + escHtml(s.subsystem) + '</span>' +
        '</button>'
      );
    }).join("");

    document.querySelectorAll("[data-step-idx]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        stopChainTour();
        uiState.chainStep = Number(btn.getAttribute("data-step-idx"));
        renderISRChain();
      });
    });

    function hl(id) { return cur.svgHighlight === id; }

    // Ortak refakatçi gövdesi teknik üstten/yandan ortografik alt sistem şeması
    const airframeSvg = [
      '<svg viewBox="0 0 680 310" role="img" aria-label="Ortak refakatçi gövdesi alt sistem yerleşim şeması">',
      '  <rect x="8" y="8" width="664" height="294" rx="8" fill="none" stroke="var(--border-color)" stroke-dasharray="4,4"/>',
      '  <text x="22" y="29" fill="var(--text-muted)" font-size="10.5" font-weight="700" font-family="var(--font-mono)">ORTAK REFAKATÇİ GÖVDESİ · BLOK 1-B ALT SİSTEM YERLEŞİMİ (ÜSTTEN GÖRÜNÜŞ)</text>',
      // Gövde ve kanatlar
      '  <g fill="var(--bg-subtle)" stroke="var(--border-strong)" stroke-width="1.8">',
      // Kanatlar
      '    <polygon points="365,140 275,38 242,38 292,140"/>',
      '    <polygon points="365,176 275,278 242,278 292,176"/>',
      // Kuyruk
      '    <polygon points="150,148 104,102 86,102 114,148"/>',
      '    <polygon points="150,168 104,214 86,214 114,168"/>',
      // Ana Gövde
      '    <path d="M562,158 C530,138 458,136 390,136 L142,142 L95,158 L142,174 L390,180 C458,180 530,178 562,158 Z"/>',
      '  </g>',
      // Turbofan nozul
      '  <rect x="84" y="149" width="22" height="18" rx="3" fill="var(--text-secondary)"/>',
      '  <text x="95" y="190" text-anchor="middle" fill="var(--text-muted)" font-size="9">8–12 kN Turbofan</text>',

      // 1. ES Podu (Sol Kanat Pilonu — Üst)
      '  <g>',
      '    <rect x="282" y="54" width="76" height="18" rx="8" fill="' + (hl("sub-es") ? "var(--ok)" : "var(--bg-surface)") + '" stroke="' + (hl("sub-es") ? "var(--ok)" : "var(--accent)") + '" stroke-width="' + (hl("sub-es") ? "2.6" : "1.5") + '"/>',
      '    <text x="320" y="66" text-anchor="middle" fill="' + (hl("sub-es") ? "#ffffff" : "var(--text-primary)") + '" font-size="9.5" font-weight="700" font-family="var(--font-mono)">ES PODU</text>',
      '    <line x1="358" y1="63" x2="438" y2="54" stroke="' + (hl("sub-es") ? "var(--ok)" : "var(--border-strong)") + '" stroke-width="1.3"/>',
      '    <text x="444" y="52" fill="' + (hl("sub-es") ? "var(--ok)" : "var(--text-secondary)") + '" font-size="10.5" font-weight="700">1. Pasif ES/ELINT Podu (~30 kg, 400 W)</text>',
      '    <text x="444" y="65" fill="var(--text-muted)" font-size="9.5">Dış pilon · İlk adım (Dinle)</text>',
      '  </g>',

      // 2. SAR/GMTI Radarı (Ön Gövde Altı)
      '  <g>',
      '    <rect x="430" y="145" width="72" height="26" rx="5" fill="' + (hl("sub-sar") ? "var(--warn)" : "var(--bg-surface)") + '" stroke="' + (hl("sub-sar") ? "var(--warn)" : "var(--accent)") + '" stroke-width="' + (hl("sub-sar") ? "2.6" : "1.5") + '"/>',
      '    <text x="466" y="161" text-anchor="middle" fill="' + (hl("sub-sar") ? "#ffffff" : "var(--text-primary)") + '" font-size="9.2" font-weight="700" font-family="var(--font-mono)">SAR/GMTI</text>',
      '    <line x1="485" y1="145" x2="528" y2="104" stroke="' + (hl("sub-sar") ? "var(--warn)" : "var(--border-strong)") + '" stroke-width="1.3"/>',
      '    <text x="532" y="102" fill="' + (hl("sub-sar") ? "var(--warn)" : "var(--text-secondary)") + '" font-size="10.5" font-weight="700">2. Kompakt SAR/GMTI</text>',
      '    <text x="532" y="115" fill="var(--text-muted)" font-size="9.5">~22 kg, 350 W · Dar alan (Bul)</text>',
      '  </g>',

      // 3. EO/IR Taret (Burun Altı)
      '  <g>',
      '    <circle cx="525" cy="158" r="13" fill="' + (hl("sub-eoir") ? "var(--accent)" : "var(--bg-surface)") + '" stroke="var(--accent)" stroke-width="' + (hl("sub-eoir") ? "2.6" : "1.5") + '"/>',
      '    <text x="525" y="161" text-anchor="middle" fill="' + (hl("sub-eoir") ? "#ffffff" : "var(--text-primary)") + '" font-size="8.2" font-weight="700" font-family="var(--font-mono)">EO/IR</text>',
      '    <line x1="532" y1="169" x2="554" y2="210" stroke="' + (hl("sub-eoir") ? "var(--accent)" : "var(--border-strong)") + '" stroke-width="1.3"/>',
      '    <text x="506" y="224" fill="' + (hl("sub-eoir") ? "var(--accent)" : "var(--text-secondary)") + '" font-size="10.5" font-weight="700">3. EO/IR Taret (~15 kg, 250 W)</text>',
      '    <text x="506" y="237" fill="var(--text-muted)" font-size="9.5">Optik/termal teşhis (Tanı)</text>',
      '  </g>',

      // 4. Link 16 + BLOS Anten (Üst Gövde) + EA Podu (Sağ Kanat)
      '  <g>',
      '    <rect x="330" y="146" width="76" height="24" rx="5" fill="' + (hl("sub-link16") ? "var(--accent)" : "var(--bg-surface)") + '" stroke="var(--accent)" stroke-width="' + (hl("sub-link16") ? "2.6" : "1.5") + '"/>',
      '    <text x="368" y="161" text-anchor="middle" fill="' + (hl("sub-link16") ? "#ffffff" : "var(--text-primary)") + '" font-size="9" font-weight="700" font-family="var(--font-mono)">LINK 16/BLOS</text>',
      '    <rect x="278" y="244" width="84" height="18" rx="8" fill="' + (hl("sub-link16") ? "var(--fail)" : "var(--bg-surface)") + '" stroke="' + (hl("sub-link16") ? "var(--fail)" : "var(--fail)") + '" stroke-width="' + (hl("sub-link16") ? "2.6" : "1.5") + '"/>',
      '    <text x="320" y="256" text-anchor="middle" fill="' + (hl("sub-link16") ? "#ffffff" : "var(--fail)") + '" font-size="9.5" font-weight="700" font-family="var(--font-mono)">EA PODU (AESA)</text>',
      '    <line x1="362" y1="253" x2="432" y2="274" stroke="' + (hl("sub-link16") ? "var(--fail)" : "var(--border-strong)") + '" stroke-width="1.3"/>',
      '    <text x="438" y="274" fill="' + (hl("sub-link16") ? "var(--fail)" : "var(--text-secondary)") + '" font-size="10.5" font-weight="700">4. Link 16 COP + EA Podu (~45 kg, 1,1 kW)</text>',
      '    <text x="438" y="287" fill="var(--text-muted)" font-size="9.5">Paylaşım &amp; yönlü karıştırma (nulling/blanking)</text>',
      '  </g>',

      // Öz koruma (Kuyruk bölümü)
      '  <rect x="158" y="149" width="66" height="18" rx="4" fill="var(--bg-surface)" stroke="var(--border-strong)"/>',
      '  <text x="191" y="161" text-anchor="middle" fill="var(--text-muted)" font-size="8.2" font-weight="700" font-family="var(--font-mono)">ÖZ KORUMA</text>',
      '  <text x="191" y="226" text-anchor="middle" fill="var(--text-muted)" font-size="9">RWR+Dağıtıcı (~12 kg, 200 W)</text>',
      '</svg>'
    ].join("\n");

    $("svg-airframe-wrap").innerHTML = airframeSvg;

    $("chain-narration-card").innerHTML =
      '<div>' +
        '<span class="col-badge">' + escHtml(cur.code) + '</span>' +
        '<h3 class="mt-10">' + escHtml(cur.title) + '</h3>' +
        '<p class="small-muted mt-10"><strong>Alt Sistem:</strong> ' + escHtml(cur.subsystem) + '</p>' +
        '<div class="chain-metrics-row mt-12">' +
          '<div class="mini-kpi"><span>Kütle</span><strong>' + escHtml(cur.mass) + '</strong></div>' +
          '<div class="mini-kpi"><span>Elektrik Gücü</span><strong>' + escHtml(cur.power) + '</strong></div>' +
          '<div class="mini-kpi"><span>EMCON Modu</span><strong>' + escHtml(cur.emcon) + '</strong></div>' +
        '</div>' +
        '<div class="callout mt-12"><strong>Görevi:</strong> ' + escHtml(cur.what) + '</div>' +
        '<div class="callout callout-ok mt-10"><strong>Neden bu sırada çalışır?</strong> ' + escHtml(cur.whyOrder) + '</div>' +
      '</div>' +
      '<div class="small-muted">Adım ' + cur.step + ' / 4 — Dinle (ES) → Bul (SAR/GMTI) → Tanı (EO/IR) → Paylaş (Link 16)</div>';
  }

  function stopChainTour() {
    if (uiState.chainTimer) {
      clearInterval(uiState.chainTimer);
      uiState.chainTimer = null;
      $("btn-chain-play").textContent = "Zinciri Adım Adım Anlat";
    }
  }

  function toggleChainTour() {
    if (uiState.chainTimer) {
      stopChainTour();
      return;
    }
    $("btn-chain-play").textContent = "❚❚ Anlatımı Durdur";
    uiState.chainTimer = setInterval(function () {
      uiState.chainStep = (uiState.chainStep + 1) % DATA.isrChainSteps.length;
      renderISRChain();
    }, 3200);
  }

  function getConfigSilhouetteSvg(id) {
    if (id === "blok1b") {
      return '<svg viewBox="0 0 220 90"><path d="M185,45 L125,38 L85,10 L72,10 L86,38 L38,41 L24,28 L18,28 L24,45 L18,62 L24,62 L38,49 L86,52 L72,80 L85,80 L125,52 Z" fill="var(--accent)"/><rect x="92" y="18" width="28" height="8" rx="4" fill="var(--ok)"/><rect x="92" y="64" width="32" height="8" rx="4" fill="var(--fail)"/><circle cx="156" cy="45" r="4.5" fill="var(--warn)"/><text x="110" y="87" text-anchor="middle" font-size="8.5" fill="var(--text-muted)" font-family="var(--font-mono)">Dış Pilon ES + EA Podları</text></svg>';
    }
    if (id === "blok2a") {
      return '<svg viewBox="0 0 220 90"><path d="M148,37 L125,38 L85,10 L72,10 L86,38 L38,41 L24,28 L18,28 L24,45 L18,62 L24,62 L38,49 L86,52 L72,80 L85,80 L125,52 L148,53 Z" fill="var(--accent)"/><path d="M156,37 L194,45 L156,53 Z" fill="var(--ok)"/><line x1="152" y1="31" x2="152" y2="59" stroke="var(--warn)" stroke-width="2" stroke-dasharray="3,2"/><text x="110" y="87" text-anchor="middle" font-size="8.5" fill="var(--text-muted)" font-family="var(--font-mono)">Dış Podsuz &lt;30 dk Modüler Burun</text></svg>';
    }
    if (id === "confc") {
      return '<svg viewBox="0 0 220 90"><path d="M175,45 L120,40 L108,8 L98,8 L100,40 L38,42 L26,30 L22,30 L26,45 L22,60 L26,60 L38,48 L100,50 L98,82 L108,82 L120,50 Z" fill="var(--text-muted)"/><line x1="18" y1="34" x2="18" y2="56" stroke="var(--warn)" stroke-width="2.5"/><rect x="108" y="18" width="22" height="7" rx="3" fill="var(--fail)"/><text x="110" y="87" text-anchor="middle" font-size="8.5" fill="var(--text-muted)" font-family="var(--font-mono)">Pervaneli/Turboprop (Jet Zarfına Yetişemez)</text></svg>';
    }
    return '<svg viewBox="0 0 220 90"><path d="M180,45 L130,39 L98,24 L90,24 L102,40 L48,42 L34,34 L30,45 L34,56 L48,48 L102,50 L90,66 L98,66 L130,51 Z" fill="var(--warn)"/><circle cx="155" cy="45" r="14" fill="none" stroke="var(--warn)" stroke-dasharray="3,3"/><text x="110" y="87" text-anchor="middle" font-size="8.5" fill="var(--text-muted)" font-family="var(--font-mono)">Harcanabilir RF Yemi (Silahsız)</text></svg>';
  }

  function renderConfigurations() {
    const order = ["blok1b", "blok2a", "confc", "confd"];
    $("config-cards-grid").innerHTML = order.map(function (id) {
      const c = DATA.configurations[id];
      return (
        '<div class="config-card' + (c.isPrimary ? " primary-config" : "") + '">' +
          '<div class="zone-card-head">' +
            '<strong>' + escHtml(c.code) + '</strong>' +
            '<span class="col-badge">' + escHtml(c.priority) + '</span>' +
          '</div>' +
          '<div class="config-silhouette">' + getConfigSilhouetteSvg(id) + '</div>' +
          '<h3>' + escHtml(c.name) + '</h3>' +
          '<p>' + escHtml(c.summary) + '</p>' +
        '</div>'
      );
    }).join("");

    $("config-compare-tbody").innerHTML = order.map(function (id) {
      const c = DATA.configurations[id];
      return (
        '<tr>' +
          '<td><strong>' + escHtml(c.name) + '</strong></td>' +
          '<td>' + escHtml(c.envelopeText) + '</td>' +
          '<td>' + escHtml(c.payloadArch) + '</td>' +
          '<td>' + escHtml(c.dragAndTurnaround) + '</td>' +
          '<td>' + escHtml(c.rolePriority) + '</td>' +
        '</tr>'
      );
    }).join("");
  }

  // ==========================================================================
  // SAYFA 2: ÖN TASARIM & SİSTEM MÜHENDİSİ HESAPLAMA STÜDYOSU
  // ==========================================================================
  function syncStudioInputsFromState() {
    document.querySelectorAll(".ac-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-aircraft") === state.aircraft);
    });
    document.querySelectorAll(".preset-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-preset") === state.presetId);
    });

    $("inp-config").value = state.config;
    $("inp-proto-mode").value = state.protoMode;
    $("inp-formation").value = String(state.formation);
    $("inp-decoy").checked = Boolean(state.decoy);

    $("inp-mtow").value = state.mtow;
    $("out-mtow").textContent = Engine.fmt(state.mtow, 2) + " ton";

    const isTurboprop = state.config === "confc";
    $("inp-thrust").value = state.thrust;
    $("inp-thrust").disabled = isTurboprop;
    $("out-thrust").textContent = isTurboprop ? "Turboprop (kN uygulanmaz)" : Engine.fmt(state.thrust, 1) + " kN";

    $("inp-gen-power").value = state.genPower;
    $("out-gen-power").textContent = Engine.fmt(state.genPower, 1) + " kW";

    $("inp-alt-derate").value = state.altDerate;
    $("out-alt-derate").textContent = "%" + state.altDerate;

    $("inp-payload-cap").value = state.payloadCap;
    $("out-payload-cap").textContent = state.payloadCap + " kg";

    $("inp-cool-cap").value = state.coolCap;
    $("out-cool-cap").textContent = Engine.fmt(state.coolCap, 1) + " kW";

    $("pl-es").checked = Boolean(state.payloads.es);
    $("pl-ea").checked = Boolean(state.payloads.ea);
    $("pl-eoir").checked = Boolean(state.payloads.eoir);
    $("pl-sar").checked = Boolean(state.payloads.sar);
    $("pl-selfprot").checked = Boolean(state.payloads.selfprot);
    $("pl-cuas").checked = Boolean(state.payloads.cuas);

    $("inp-ea-beams").value = String(state.eaBeams);
    $("inp-ea-nulling").checked = Boolean(state.eaNulling);
    $("inp-micro-doppler").checked = Boolean(state.microDoppler);
    $("inp-ins-zero").checked = Boolean(state.insZero);

    $("inp-fwd-offset").value = state.fwdOffset;
    $("out-fwd-offset").textContent = (state.fwdOffset >= 0 ? "+" : "") + state.fwdOffset + " km";

    $("inp-lat-offset").value = state.latOffset;
    $("out-lat-offset").textContent = state.latOffset + " km";

    $("inp-alt-offset").value = state.altOffset;
    $("out-alt-offset").textContent = (state.altOffset >= 0 ? "+" : "") + state.altOffset.toLocaleString("tr-TR") + " ft";

    $("inp-blanking").checked = Boolean(state.blanking);

    $("ea-subcontrols").style.opacity = state.payloads.ea ? "1" : "0.5";
    $("sar-subcontrols").style.opacity = state.payloads.sar ? "1" : "0.5";
  }

  function renderAircraftProfile() {
    const ac = DATA.aircraft[state.aircraft];
    $("aircraft-profile-box").innerHTML =
      '<div class="req-metrics-grid">' +
        '<div class="req-metric"><span>Seyir Hızı</span><strong>' + escHtml(ac.speedText) + '</strong></div>' +
        '<div class="req-metric"><span>Görev İrtifası</span><strong>' + escHtml(ac.altitudeText) + '</strong></div>' +
        '<div class="req-metric"><span>RCS Sınıfı</span><strong>' + escHtml(ac.rcsM2 + " m²") + '</strong></div>' +
        '<div class="req-metric"><span>Rol</span><strong>' + escHtml(ac.shortName) + '</strong></div>' +
      '</div>' +
      '<div class="req-detail-block"><strong>Baskın Tehdit Profili:</strong> ' + escHtml(ac.threats) + '</div>' +
      '<div class="req-detail-block"><strong>Fiziksel Handikaplar:</strong><ul class="action-list mt-10">' +
        ac.handicaps.map(function (h) { return '<li>' + escHtml(h) + '</li>'; }).join("") +
      '</ul></div>';
  }

  function renderStudioResults(evalRes) {
    const env = evalRes.envelope;
    const sw = evalRes.swapc;
    const bt = evalRes.burnThrough;
    const sf = evalRes.safety;

    const vCls = evalRes.overallStatus === "ok" ? "verdict-ok" : (evalRes.overallStatus === "warn" ? "verdict-warn" : "verdict-fail");
    $("overall-verdict-banner").className = "verdict-banner " + vCls;
    $("overall-verdict-banner").innerHTML =
      '<div>' +
        '<div class="small-muted">GENEL ÖN TASARIM UYGUNLUĞU</div>' +
        '<strong>' + escHtml(evalRes.aircraft.name + " · " + evalRes.config.name) + '</strong>' +
      '</div>' +
      '<span class="status-badge ' + badgeClass(evalRes.overallStatus) + '">' + escHtml(evalRes.overallLabel) + '</span>';

    function marginStatus(val, minTarget) {
      if (val < 5) return "fail";
      if (val < minTarget) return "warn";
      return "ok";
    }

    const wBarPct = Math.max(0, Math.min(100, (sw.totalCarriedMassKg / state.payloadCap) * 100));
    const pBarPct = Math.max(0, Math.min(100, sw.netGenPowerKw > 0 ? (sw.activePowerKw / sw.netGenPowerKw) * 100 : 100));
    const cBarPct = Math.max(0, Math.min(100, sw.netCoolCapKw > 0 ? (sw.activePowerKw / sw.netCoolCapKw) * 100 : 100));

    const isEst = Boolean(env.isEstimated);
    const speedMetricVal = isEst
      ? "~" + Engine.fmt(env.achievableSpeedKt, 0) + " kt (Tahmini · M " + Engine.fmt(env.achievableMach, 2) + ")"
      : escHtml(env.speedBoundPrefix || "") + Engine.fmt(env.achievableSpeedKt, 0) + " kt (M " + Engine.fmt(env.achievableMach, 2) + ")";
    const ceilingMetricLabel = isEst
      ? "Tahmini Tavan (Turboprop)"
      : "Ulaşılabilir Tavan (@ " + env.ceilingRefKt + " kt, ≥300 ft/dk)";
    const ceilingMetricVal = (isEst ? "~" : escHtml(env.ceilingBoundPrefix || "")) + env.achievableCeilingFt.toLocaleString("tr-TR") + " ft" + (isEst ? " (Tahmini)" : "");
    const enduranceMetricVal = env.fuelInfeasible
      ? "UYGULANAMAZ (Yakıt ≤ 0)"
      : (isEst
          ? "~" + env.enduranceMin + " dk (Tahmini · Referans)"
          : env.enduranceMin + " dk" + (env.lowAltEnduranceMin !== null ? " · 9k ft: " + env.lowAltEnduranceMin + " dk" : ""));
    const tdMetricLabel = isEst ? "İteratif T/D · L/D · 60 dk MTOW" : "İteratif T/D · L/D · 60 dk MTOW";
    const tdMetricVal = isEst
      ? "Jet hesabı uygulanmaz (Tahmini · L/D " + Engine.fmt(env.aeroLD, 1) + ")"
      : "T/D " + Engine.fmt(env.thrustMarginRatio, 2) + " · L/D " + Engine.fmt(env.aeroLD, 1) + " · " + env.convergedMtowKg + " kg";
    const podDragCardTxt = (env.externalPodCount === 0 || env.dragPenaltyKt < 0.5)
      ? "0 kt (pod yok)"
      : "-" + Engine.fmt(env.dragPenaltyKt, 0) + " kt (" + env.externalPodCount + " pod)";
    const spdDiffPrefix = (env.speedBoundPrefix === "< " && env.speedDiffKt <= 0)
      ? "< "
      : ((env.speedBoundPrefix === "≥ " && env.speedDiffKt >= 0) ? "≥ " : "");
    const altDiffPrefix = (env.ceilingBoundPrefix === "< " && env.altDiffFt <= 0)
      ? "< "
      : ((env.ceilingBoundPrefix === "≥ " && env.altDiffFt >= 0) ? "≥ " : "");

    $("calc-cards-container").innerHTML =
      // Kart 1: Uçuş Zarfı & Sürükleme
      '<div class="calc-card">' +
        '<div class="calc-card-head">' +
          '<h3>1. Uçuş Zarfı &amp; Dış Pod Sürükleme Uyumu' + (isEst ? ' (Tahmini Referans)' : '') + '</h3>' +
          '<span class="status-badge ' + badgeClass(env.status) + '">' + escHtml(env.label) + '</span>' +
        '</div>' +
        '<div class="calc-metrics-row">' +
          '<div class="calc-metric-box"><span>' + (isEst ? 'Tahmini Seyir Hızı' : 'Ulaşılabilir Seyir Hızı') + '</span><strong>' + speedMetricVal + '</strong></div>' +
          '<div class="calc-metric-box"><span>' + ceilingMetricLabel + '</span><strong>' + ceilingMetricVal + '</strong></div>' +
          '<div class="calc-metric-box"><span>Stall (V_s) &amp; Pod Sürüklemesi</span><strong>' + Engine.fmt(env.stallSpeedKeas, 1) + ' KEAS · ' + podDragCardTxt + '</strong></div>' +
          '<div class="calc-metric-box"><span>Ana Uçak Farkı</span><strong>' + escHtml(spdDiffPrefix) + (env.speedDiffKt >= 0 ? "+" : "") + Engine.fmt(env.speedDiffKt, 0) + ' kt / ' + escHtml(altDiffPrefix) + (env.altDiffFt >= 0 ? "+" : "") + env.altDiffFt.toLocaleString("tr-TR") + ' ft</strong></div>' +
          '<div class="calc-metric-box"><span>Refakat Süresi (' + env.availableFuelKg + ' kg yakıt)</span><strong>' + enduranceMetricVal + '</strong></div>' +
          '<div class="calc-metric-box"><span>' + tdMetricLabel + '</span><strong>' + tdMetricVal + '</strong></div>' +
          '<div class="calc-metric-box"><span>LOS Ufku (1,23·√h · Eşik: 162 NM)</span><strong>~' + env.losHorizonNm + ' NM' + (env.lowAltLosNm !== null ? ' · 9k ft: ~' + env.lowAltLosNm + ' NM (BLOS)' : '') + '</strong></div>' +
        '</div>' +
        '<details class="formula-details"><summary>Formül ve Sayısal Açılım</summary><div class="formula-body">' + escHtml(env.formula) + '</div></details>' +
      '</div>' +

      // Kart 2: SWaP-C & Marjlar
      '<div class="calc-card">' +
        '<div class="calc-card-head">' +
          '<h3>2. SWaP-C &amp; SRR Marj Hesabı (R05 Düşüşü Dahil)</h3>' +
          '<span class="status-badge ' + badgeClass(sw.status) + '">' + escHtml(sw.label) + '</span>' +
        '</div>' +
        '<div class="calc-metrics-row">' +
          '<div class="calc-metric-box"><span>Toplam Yük (+Balast)</span><strong>' + sw.totalCarriedMassKg + ' kg (' + sw.activeMassKg + '+' + sw.ballastKg + ')</strong></div>' +
          '<div class="calc-metric-box"><span>Aktif Güç / R05 Net Güç</span><strong>' + Engine.fmt(sw.activePowerKw, 2) + ' / ' + Engine.fmt(sw.netGenPowerKw, 2) + ' kW</strong></div>' +
        '</div>' +
        '<div class="meter-bar-wrap">' +
          '<div class="meter-bar-head"><span>Ağırlık Marjı (Hedef ≥ %15)</span><strong class="mono-val">%' + Engine.fmt(sw.weightMarginPct, 1) + '</strong></div>' +
          '<div class="meter-track"><div class="meter-fill ' + meterClass(marginStatus(sw.weightMarginPct, 15)) + '" style="width:' + wBarPct.toFixed(0) + '%"></div></div>' +
        '</div>' +
        '<div class="meter-bar-wrap">' +
          '<div class="meter-bar-head"><span>Elektrik Güç Marjı (Hedef ≥ %20)</span><strong class="mono-val">%' + Engine.fmt(sw.powerMarginPct, 1) + '</strong></div>' +
          '<div class="meter-track"><div class="meter-fill ' + meterClass(marginStatus(sw.powerMarginPct, 20)) + '" style="width:' + pBarPct.toFixed(0) + '%"></div></div>' +
        '</div>' +
        '<div class="meter-bar-wrap">' +
          '<div class="meter-bar-head"><span>Termal Soğutma Marjı (Hedef ≥ %20)</span><strong class="mono-val">%' + Engine.fmt(sw.coolMarginPct, 1) + '</strong></div>' +
          '<div class="meter-track"><div class="meter-fill ' + meterClass(marginStatus(sw.coolMarginPct, 20)) + '" style="width:' + cBarPct.toFixed(0) + '%"></div></div>' +
        '</div>' +
        '<p class="small-muted mt-10">' + escHtml(sw.ballastNote) + '</p>' +
        '<p class="small-muted mt-10">' + escHtml(sw.sortieBandNote) + '</p>' +
        '<details class="formula-details"><summary>Formül ve Sayısal Açılım</summary><div class="formula-body">' + escHtml(sw.formula) + '</div></details>' +
      '</div>' +

      // Kart 3: Burn-Through & J/S
      '<div class="calc-card">' +
        '<div class="calc-card-head">' +
          '<h3>3. Burn-Through &amp; J/S Etkinlik Analizi</h3>' +
          '<span class="status-badge ' + badgeClass(bt.status) + '">' + escHtml(bt.label) + '</span>' +
        '</div>' +
        '<div class="calc-metrics-row">' +
          '<div class="calc-metric-box"><span>Menzil Daralması</span><strong>%' + Engine.fmt(bt.rangeReductionPct, 1) + '</strong></div>' +
          '<div class="calc-metric-box"><span>Burn-Through Mesafesi</span><strong>' + Engine.fmt(bt.burnThroughKm, 1) + ' km (Baz: ' + bt.baseRangeKm + ' km)</strong></div>' +
        '</div>' +
        '<div class="callout callout-info">Refakatçi mutlak görünmezlik kalkanı değil, tespit/kilit menzilini daraltıp kaçış koridoru açan bir kuvvet çarpanıdır.</div>' +
        '<details class="formula-details"><summary>Formül ve Sayısal Açılım</summary><div class="formula-body">' + escHtml(bt.formula) + '</div></details>' +
      '</div>' +

      // Kart 4: EMC, Dost Ateşi & İz Türbülansı
      '<div class="calc-card">' +
        '<div class="calc-card-head">' +
          '<h3>4. EMC, Dost Ateşi (Fratricide) &amp; İz Türbülansı</h3>' +
          '<span class="status-badge ' + badgeClass(sf.status) + '">' + escHtml(sf.label) + '</span>' +
        '</div>' +
        '<div class="safety-check-list">' +
          '<div class="safety-row' + (sf.emcBlindFail ? " row-fail" : "") + '">' +
            '<span><strong>R01 EMC Blanking:</strong> ' + (sf.emcBlindFail ? "EA+ES açıkken blanking kapalı — ES körleşiyor!" : "EA–ES zaman/frekans ayrımı güvenli.") + '</span>' +
            '<span class="status-badge ' + badgeClass(sf.emcStatus) + '">' + Engine.statusLabel(sf.emcStatus) + '</span>' +
          '</div>' +
          '<div class="safety-row' + (sf.fratricideFail ? " row-fail" : (sf.fratStatus === "warn" ? " row-warn" : "")) + '">' +
            '<span><strong>R06 Dost Ateşi (Fratricide):</strong> ' + (sf.fratricideFail ? "Nulling/notching veya yanal ofset yetersiz!" : "Ana uçak yönü anten boşluğu ile korunuyor.") + '</span>' +
            '<span class="status-badge ' + badgeClass(sf.fratStatus) + '">' + Engine.statusLabel(sf.fratStatus) + '</span>' +
          '</div>' +
          '<div class="safety-row' + (sf.wakeFail ? " row-fail" : (sf.wakeBorderline ? " row-warn" : "")) + '">' +
            '<span><strong>R06 İz Türbülansı:</strong> ' + (sf.wakeFail ? "Arka/alt yasak koridor ihlali (İleri ≤ 0 veya İrtifa < 0)!" : (sf.wakeBorderline ? "Ofset sınırda; ayrımı artırın." : "Önden/üstten/yanal güvenli ayrım.")) + '</span>' +
            '<span class="status-badge ' + badgeClass(sf.wakeStatus) + '">' + Engine.statusLabel(sf.wakeStatus) + '</span>' +
          '</div>' +
        '</div>' +
        '<details class="formula-details"><summary>Formül ve Sayısal Açılım</summary><div class="formula-body">' + escHtml(sf.formula) + '</div></details>' +
      '</div>' +

      // Kart 5: Mühendis Aksiyon Önerileri
      '<div class="calc-card">' +
        '<div class="calc-card-head">' +
          '<h3>5. Mühendis Aksiyon Önerileri</h3>' +
        '</div>' +
        '<ul class="action-list">' +
          evalRes.actions.map(function (a) { return '<li>' + escHtml(a) + '</li>'; }).join("") +
        '</ul>' +
      '</div>';
  }

  function onStateChanged() {
    const evalRes = Engine.evaluateDesign(state);
    updateSummaryStrip(evalRes);
    renderAircraftProfile();
    renderStudioResults(evalRes);
    if (uiState.activePage === "page-3") {
      renderSimulatorAll();
    }
    if (uiState.activePage === "page-5") {
      renderBriefingReport();
    }
  }

  function applyPreset(presetId) {
    const next = clonePreset(presetId);
    Object.keys(next).forEach(function (k) {
      state[k] = k === "payloads" ? Object.assign({}, next.payloads) : next[k];
    });
    syncStudioInputsFromState();
    onStateChanged();
  }

  // ==========================================================================
  // SAYFA 3: GÖRSEL GÖREV & TEHDİT SİMÜLATÖRÜ
  // ==========================================================================
  function getActiveScenario() {
    return DATA.scenarios.find(function (s) { return s.id === simState.scenarioId; }) || DATA.scenarios[0];
  }

  function renderScenarioTabs() {
    $("scenario-tabs").innerHTML = DATA.scenarios.map(function (sc) {
      const act = sc.id === simState.scenarioId;
      return (
        '<button type="button" class="scenario-tab-btn' + (act ? " active" : "") + '" data-sc="' + sc.id + '" role="tab" aria-selected="' + act + '">' +
          '<span class="sc-code">' + escHtml(sc.code) + '</span>' +
          '<strong>' + escHtml(sc.shortTitle) + '</strong>' +
        '</button>'
      );
    }).join("");

    document.querySelectorAll("[data-sc]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        simState.scenarioId = btn.getAttribute("data-sc");
        simState.progress = 0;
        pauseSimulation();
        renderScenarioTabs();
        renderScenarioOptionsBar();
        renderSimulatorAll();
      });
    });
  }

  function renderScenarioOptionsBar() {
    const bar = $("scenario-options-bar");
    if (simState.scenarioId === "sc3") {
      bar.hidden = false;
      bar.innerHTML =
        '<div class="inline-controls">' +
          '<strong>Senaryo 3 Sürü Alt Modu:</strong>' +
          '<button type="button" id="btn-sc3a" class="btn btn-sm ' + (simState.sc3Mode === "3a" ? "btn-primary" : "btn-secondary") + '">3A · RF / GNSS / Mesh Sürü</button>' +
          '<button type="button" id="btn-sc3b" class="btn btn-sm ' + (simState.sc3Mode === "3b" ? "btn-primary" : "btn-secondary") + '">3B · Tam Otonom AI/Optik / Fiber-Optik Sürü</button>' +
        '</div>' +
        '<label class="toggle-row" for="chk-ground-cuas" style="' + (simState.sc3Mode === "3b" ? "" : "opacity:0.5") + '">' +
          '<input type="checkbox" id="chk-ground-cuas" ' + (simState.groundCuas ? "checked" : "") + ' ' + (simState.sc3Mode === "3b" ? "" : "disabled") + '>' +
          '<span>Yer C-UAS Ağı (HPM, parçacıklı top, lazer) Aktif (3B Modu)</span>' +
        '</label>';

      $("btn-sc3a").addEventListener("click", function () {
        simState.sc3Mode = "3a";
        renderScenarioOptionsBar();
        renderSimulatorAll();
      });
      $("btn-sc3b").addEventListener("click", function () {
        simState.sc3Mode = "3b";
        renderScenarioOptionsBar();
        renderSimulatorAll();
      });
      $("chk-ground-cuas").addEventListener("change", function (e) {
        simState.groundCuas = e.target.checked;
        renderSimulatorAll();
      });
    } else {
      bar.hidden = true;
      bar.innerHTML = "";
    }
  }

  function renderSimulatorCanvasOnly() {
    const scEval = Engine.evaluateScenario(state, simState.scenarioId, {
      sc3Mode: simState.sc3Mode,
      groundCuas: simState.groundCuas
    });
    Sim.render($("canvas-tactical"), $("canvas-vertical"), state, simState, scEval);
  }

  function renderSimulatorAll() {
    const sc = getActiveScenario();
    const scEval = Engine.evaluateScenario(state, simState.scenarioId, {
      sc3Mode: simState.sc3Mode,
      groundCuas: simState.groundCuas
    });

    const phaseIdx = Math.min(4, Math.floor((simState.progress / 100) * 5));
    const phase = sc.phases[phaseIdx];

    // Zaman çizelgesi ve adım rozetleri
    $("sim-timeline").value = simState.progress;
    const sec = Math.round((simState.progress / 100) * 180);
    $("sim-time-readout").textContent = "T+" + String(sec).padStart(2, "0") + " sn · %" + Math.round(simState.progress);

    document.querySelectorAll(".phase-pill").forEach(function (pill) {
      pill.classList.toggle("active", Number(pill.getAttribute("data-phase")) === phaseIdx);
    });

    $("sim-tactical-meta").textContent = "Ölçek: 0–" + sc.scaleKm + " km · " + state.formation + "'li Refakatçi Kolu";
    const maxEscAlt = scEval.evalBase.envelope.achievableCeilingFt;
    const effAltDiff = Math.round(Math.min(maxEscAlt, Math.max(1500, sc.mainAltFt + state.altOffset)) - sc.mainAltFt);
    const altMetaTxt = effAltDiff !== state.altOffset
      ? (effAltDiff >= 0 ? "+" : "") + effAltDiff.toLocaleString("tr-TR") + " ft (Tavan kısıtı)"
      : (state.altOffset >= 0 ? "+" : "") + state.altOffset.toLocaleString("tr-TR") + " ft";
    $("sim-vertical-meta").textContent = "Ofset: " + (state.fwdOffset >= 0 ? "+" : "") + state.fwdOffset + " km / " + altMetaTxt;

    // Anlatım kartı
    $("sim-phase-badge").textContent = "ADIM " + (phaseIdx + 1) + " / 5 · " + phase.name.toUpperCase();
    const liveBadge = $("sim-design-live-badge");
    liveBadge.className = "status-badge " + badgeClass(scEval.overallStatus);
    liveBadge.textContent = "SENARYO: " + scEval.verdict;

    $("sim-scenario-title").textContent = sc.title;
    $("sim-nar-what").textContent = phase.what;
    $("sim-nar-why").textContent = phase.why;
    $("sim-nar-check").textContent = scEval.checkSummary;

    // 5 Kriterli Senaryo Karnesi
    const scBadge = $("sim-overall-score-badge");
    scBadge.className = "status-badge " + badgeClass(scEval.overallStatus);
    scBadge.textContent = scEval.verdict;

    $("sim-scorecard-list").innerHTML = scEval.criteria.map(function (c) {
      return (
        '<div class="scorecard-item">' +
          '<div><strong>' + escHtml(c.name) + '</strong><small>' + escHtml(c.note) + '</small></div>' +
          '<span class="status-badge ' + badgeClass(c.status) + '">' + escHtml(Engine.verdictLabel(c.status)) + '</span>' +
        '</div>'
      );
    }).join("");

    // Çift Canvas çizimi
    Sim.render($("canvas-tactical"), $("canvas-vertical"), state, simState, scEval);
  }

  function simTick(ts) {
    if (!simState.playing) return;
    if (!simState.lastTs) simState.lastTs = ts;
    const dt = (ts - simState.lastTs) / 1000;
    simState.lastTs = ts;

    simState.progress += dt * 7.5 * simState.speed;
    if (simState.progress >= 100) {
      simState.progress = 100;
      pauseSimulation();
    }
    renderSimulatorAll();
    if (simState.playing) {
      simState.rafId = requestAnimationFrame(simTick);
    }
  }

  function playSimulation() {
    if (simState.progress >= 100) simState.progress = 0;
    simState.playing = true;
    simState.lastTs = 0;
    $("sim-btn-play").textContent = "❚❚ Duraklat";
    simState.rafId = requestAnimationFrame(simTick);
  }

  function pauseSimulation() {
    simState.playing = false;
    if (simState.rafId) {
      cancelAnimationFrame(simState.rafId);
      simState.rafId = null;
    }
    $("sim-btn-play").textContent = "▶ Oynat";
  }

  // ==========================================================================
  // SAYFA 4: MIL-STD-1521B TAKVİM, BÜTÇE & 5×5 RİSK PANELİ
  // ==========================================================================
  function renderGantt() {
    const g = DATA.gantt;
    const W = 980;
    const rowH = 34;
    const barsBottom = 40 + g.bars.length * rowH;
    const b1GateY = barsBottom + 22;
    const b2GateY = b1GateY + 42;
    const H = b2GateY + 32;
    const leftPad = 215;
    const rightPad = 24;
    const plotW = W - leftPad - rightPad;

    function mToX(m) {
      return leftPad + (m / g.totalMonths) * plotW;
    }

    const barColors = {
      accent: "var(--accent)",
      amber: "var(--warn)",
      green: "var(--ok)",
      navy: "#1e3a5f",
      teal: "#0d7477"
    };

    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="MIL-STD-1521B 36 ve 48 aylık Gantt takvimi">';
    // Dikey ay kılavuz çizgileri
    for (let m = 0; m <= 48; m += 3) {
      const x = mToX(m);
      svg += '<line x1="' + x + '" y1="30" x2="' + x + '" y2="' + (H - 14) + '" stroke="var(--border-color)" stroke-width="' + (m % 12 === 0 ? "1.3" : "0.7") + '" stroke-dasharray="' + (m % 12 === 0 ? "" : "3,3") + '"/>';
      svg += '<text x="' + x + '" y="20" text-anchor="middle" fill="var(--text-muted)" font-size="9.5" font-family="var(--font-mono)">Ay ' + m + '</text>';
    }

    // Ay 36 Blok 1 bitiş vurgu çizgisi
    svg += '<line x1="' + mToX(36) + '" y1="26" x2="' + mToX(36) + '" y2="' + (H - 14) + '" stroke="var(--ok)" stroke-width="1.8" stroke-dasharray="5,3"/>';

    // İş paketleri
    g.bars.forEach(function (bar, idx) {
      const y = 40 + idx * rowH;
      const x1 = mToX(bar.start);
      const w = Math.max(12, mToX(bar.end) - x1);
      const leftLabel = bar.track + " · " + bar.label;
      const maxLeftChars = 32;
      svg += '<text x="8" y="' + (y + 14) + '" fill="var(--text-secondary)" font-size="9.8" font-weight="700">' + escHtml(leftLabel.length > maxLeftChars ? leftLabel.slice(0, maxLeftChars - 1) + "…" : leftLabel) + '</text>';
      svg += '<rect x="' + x1 + '" y="' + y + '" width="' + w + '" height="20" rx="4" fill="' + (barColors[bar.color] || "var(--accent)") + '" opacity="0.86"/>';
      // Çubuk içi metin yalnızca genişliğe tam sığacak kadar gösterilir
      const maxInnerChars = Math.floor((w - 14) / 5.7);
      if (maxInnerChars >= 8) {
        const innerTxt = bar.label.length > maxInnerChars ? ("Ay " + bar.start + "–" + bar.end) : bar.label;
        svg += '<text x="' + (x1 + 7) + '" y="' + (y + 13.5) + '" fill="#ffffff" font-size="9" font-weight="700">' + escHtml(innerTxt) + '</text>';
      }
    });

    // 11 Kapı Elmasları (satır sayısına göre dinamik konumlanır)
    svg += '<line x1="' + leftPad + '" y1="' + b1GateY + '" x2="' + mToX(36) + '" y2="' + b1GateY + '" stroke="var(--accent)" stroke-width="2"/>';
    svg += '<text x="8" y="' + (b1GateY + 4) + '" fill="var(--accent)" font-size="10.2" font-weight="700" font-family="var(--font-mono)">BLOK 1 KAPILARI (9)</text>';

    svg += '<line x1="' + mToX(25) + '" y1="' + b2GateY + '" x2="' + mToX(48) + '" y2="' + b2GateY + '" stroke="#0d7477" stroke-width="2"/>';
    svg += '<text x="8" y="' + (b2GateY + 4) + '" fill="#0d7477" font-size="10.2" font-weight="700" font-family="var(--font-mono)">BLOK 2 DELTA (2 GRUP)</text>';

    g.gates.forEach(function (gate) {
      const cx = mToX(gate.month);
      const cy = gate.block === "Blok 1" ? b1GateY : b2GateY;
      const sel = gate.id === uiState.selectedGateId;
      // Bitişik TRR/FRR (Ay 25-26) ve FCA/FQR (Ay 35-36) etiketleri çakışmasın diye FRR ve FQR alta alınır
      const below = gate.code === "FRR" || gate.code === "FQR";
      const labelY = below ? (cy + 20) : (cy - 12);
      const labelX = (gate.code === "TRR" || gate.code === "FCA") ? (cx - 5) : (below ? (cx + 5) : cx);
      svg += '<g class="gantt-gate-hit" data-gate="' + gate.id + '" style="cursor:pointer">';
      svg += '<polygon points="' + cx + ',' + (cy - 8.5) + ' ' + (cx + 8.5) + ',' + cy + ' ' + cx + ',' + (cy + 8.5) + ' ' + (cx - 8.5) + ',' + cy + '" fill="' + (sel ? "var(--fail)" : (gate.block === "Blok 1" ? "var(--accent)" : "#0d7477")) + '" stroke="var(--bg-surface)" stroke-width="1.6"/>';
      svg += '<text x="' + labelX + '" y="' + labelY + '" text-anchor="middle" fill="' + (sel ? "var(--fail)" : "var(--text-primary)") + '" font-size="9.2" font-weight="700" font-family="var(--font-mono)">' + escHtml(gate.code) + '</text>';
      svg += '</g>';
    });

    svg += '</svg>';
    $("svg-gantt-wrap").innerHTML = svg;

    document.querySelectorAll("[data-gate]").forEach(function (el) {
      el.addEventListener("click", function () {
        uiState.selectedGateId = el.getAttribute("data-gate");
        renderGantt();
      });
    });

    const curGate = g.gates.find(function (gt) { return gt.id === uiState.selectedGateId; }) || g.gates[0];
    $("gate-detail-panel").innerHTML =
      '<div class="zone-card-head">' +
        '<h3>' + escHtml(curGate.code + " — " + curGate.name) + '</h3>' +
        '<span class="col-badge">' + escHtml(curGate.block + " · " + curGate.monthLabel) + '</span>' +
      '</div>' +
      '<div class="gate-detail-grid">' +
        '<div>' +
          '<strong class="small-muted">KİLİT ÇIKIŞ KRİTERLERİ</strong>' +
          '<ul class="gate-criteria-list mt-10">' +
            curGate.criteria.map(function (c) { return '<li>' + escHtml(c) + '</li>'; }).join("") +
          '</ul>' +
        '</div>' +
        '<div>' +
          '<strong class="small-muted">UYGULANAN STANDARTLAR</strong>' +
          '<div class="std-chips">' +
            curGate.standards.map(function (s) { return '<span class="tag-chip">' + escHtml(s) + '</span>'; }).join("") +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function computeActiveBudget() {
    const b = DATA.budget;
    const lv = uiState.budgetLevers;

    let baseHwMin = 0, baseHwMax = 0, hwMin = 0, hwMax = 0;
    b.hwItems.forEach(function (it) {
      baseHwMin += it.base[0];
      baseHwMax += it.base[1];
      const act = (it.k1Delta && !lv.k1) ? it.base : it.opt;
      hwMin += act[0];
      hwMax += act[1];
    });

    let baseNreMin = 0, baseNreMax = 0, nreMin = 0, nreMax = 0;
    b.nreItems.forEach(function (it) {
      baseNreMin += it.base[0];
      baseNreMax += it.base[1];
      const useOpt = !it.lever || lv[it.lever];
      const act = useOpt ? it.opt : it.base;
      nreMin += act[0];
      nreMax += act[1];
    });

    const baseTotMin = baseHwMin + baseNreMin;
    const baseTotMax = baseHwMax + baseNreMax;
    const b1Min = hwMin + nreMin;
    const b1Max = hwMax + nreMax;
    const saveMin = baseTotMin - b1Min;
    const saveMax = baseTotMax - b1Max;
    const savePctMin = baseTotMin > 0 ? (saveMin / baseTotMin) * 100 : 0;
    const savePctMax = baseTotMax > 0 ? (saveMax / baseTotMax) * 100 : 0;

    const addMin = lv.blok2 ? b.blok2Option.total[0] : 0;
    const addMax = lv.blok2 ? b.blok2Option.total[1] : 0;

    return {
      baseHw: [baseHwMin, baseHwMax],
      baseNre: [baseNreMin, baseNreMax],
      baseTotal: [baseTotMin, baseTotMax],
      hw: [hwMin, hwMax],
      nre: [nreMin, nreMax],
      b1Total: [b1Min, b1Max],
      grandTotal: [b1Min + addMin, b1Max + addMax],
      save: [saveMin, saveMax],
      savePct: [savePctMin, savePctMax]
    };
  }

  function renderBudget() {
    const b = DATA.budget;
    const lv = uiState.budgetLevers;
    const calc = computeActiveBudget();

    $("budget-kpis").innerHTML =
      '<div class="kpi-card"><span>Baz Plan (Blok 1)</span><strong>' + fmtM(calc.baseTotal[0]) + '–' + fmtM(calc.baseTotal[1]) + ' M$</strong><small>Donanım ' + fmtM(calc.baseHw[0]) + '–' + fmtM(calc.baseHw[1]) + ' + NRE ' + fmtM(calc.baseNre[0]) + '–' + fmtM(calc.baseNre[1]) + ' M$</small></div>' +
      '<div class="kpi-card"><span>Aktif Blok 1 Planı</span><strong class="text-ok">' + fmtM(calc.b1Total[0]) + '–' + fmtM(calc.b1Total[1]) + ' M$</strong><small>Donanım ' + fmtM(calc.hw[0]) + '–' + fmtM(calc.hw[1]) + ' + NRE ' + fmtM(calc.nre[0]) + '–' + fmtM(calc.nre[1]) + ' M$</small></div>' +
      '<div class="kpi-card"><span>Blok 1 Tasarrufu</span><strong>' + fmtM(calc.save[0]) + '–' + fmtM(calc.save[1]) + ' M$</strong><small>%' + fmtM(calc.savePct[0]) + '–%' + fmtM(calc.savePct[1]) + ' maliyet azaltımı</small></div>' +
      '<div class="kpi-card"><span>Genel Toplam ' + (lv.blok2 ? "(Blok 1+2)" : "(Yalnız Blok 1)") + '</span><strong>' + fmtM(calc.grandTotal[0]) + '–' + fmtM(calc.grandTotal[1]) + ' M$</strong><small>' + (lv.blok2 ? "Blok 2 (+" + fmtM(b.blok2Option.total[0]) + "–" + fmtM(b.blok2Option.total[1]) + " M$) dahil" : "Opsiyonel Blok 2 kapalı") + '</small></div>';

    // Kaldıraç anahtarları
    let leversHtml = b.levers.map(function (l) {
      const checked = lv[l.id];
      return (
        '<label class="lever-card' + (checked ? " active" : "") + '">' +
          '<div class="lever-left">' +
            '<input type="checkbox" data-lever="' + l.id + '" ' + (checked ? "checked" : "") + '>' +
            '<div><strong>' + escHtml(l.code + " · " + l.name) + '</strong><p class="small-muted mt-10">' + escHtml(l.detail) + '</p></div>' +
          '</div>' +
          '<span class="lever-saving text-ok">-' + fmtM(l.saving[0]) + '–' + fmtM(l.saving[1]) + ' M$</span>' +
        '</label>'
      );
    }).join("");

    leversHtml +=
      '<label class="lever-card blok2-card' + (lv.blok2 ? " active" : "") + '">' +
        '<div class="lever-left">' +
          '<input type="checkbox" data-lever="blok2" ' + (lv.blok2 ? "checked" : "") + '>' +
          '<div><strong>' + escHtml(b.blok2Option.name) + '</strong><p class="small-muted mt-10">' + escHtml(b.blok2Option.breakdown) + '</p></div>' +
        '</div>' +
        '<span class="lever-saving">+' + fmtM(b.blok2Option.total[0]) + '–' + fmtM(b.blok2Option.total[1]) + ' M$</span>' +
      '</label>';

    $("budget-levers-container").innerHTML = leversHtml;

    document.querySelectorAll("[data-lever]").forEach(function (chk) {
      chk.addEventListener("change", function () {
        uiState.budgetLevers[chk.getAttribute("data-lever")] = chk.checked;
        renderBudget();
        if (uiState.activePage === "page-5") renderBriefingReport();
      });
    });

    $("rejected-levers-list").innerHTML = b.rejectedLevers.map(function (r) {
      return '<div class="rejected-item"><strong>' + escHtml(r.code + " — " + r.name) + ':</strong> ' + escHtml(r.reason) + '</div>';
    }).join("");

    // Kalem dökümü tablosu
    let rows = '<tr class="row-section"><td colspan="4">DONANIM KALEMLERİ (BLOK 1)</td></tr>';
    b.hwItems.forEach(function (it) {
      const actPair = (it.k1Delta && !lv.k1) ? it.base : it.opt;
      rows +=
        '<tr>' +
          '<td>' + escHtml(it.name) + '</td>' +
          '<td>' + escHtml(it.qty) + '</td>' +
          '<td class="num-col">' + fmtM(actPair[0]) + '–' + fmtM(actPair[1]) + '</td>' +
          '<td class="num-col">' + fmtM(it.base[0]) + '–' + fmtM(it.base[1]) + '</td>' +
        '</tr>';
    });
    rows += '<tr class="row-total"><td colspan="2">Donanım Ara Toplam</td><td class="num-col">' + fmtM(calc.hw[0]) + '–' + fmtM(calc.hw[1]) + '</td><td class="num-col">' + fmtM(calc.baseHw[0]) + '–' + fmtM(calc.baseHw[1]) + '</td></tr>';

    rows += '<tr class="row-section"><td colspan="4">NRE (GELİŞTİRME, YAZILIM &amp; TEST) KALEMLERİ</td></tr>';
    b.nreItems.forEach(function (it) {
      const useOpt = !it.lever || lv[it.lever];
      const actPair = useOpt ? it.opt : it.base;
      rows +=
        '<tr>' +
          '<td>' + escHtml(it.name) + '</td>' +
          '<td>' + escHtml(it.qty) + '</td>' +
          '<td class="num-col">' + fmtM(actPair[0]) + '–' + fmtM(actPair[1]) + '</td>' +
          '<td class="num-col">' + fmtM(it.base[0]) + '–' + fmtM(it.base[1]) + '</td>' +
        '</tr>';
    });
    rows += '<tr class="row-total"><td colspan="2">NRE Ara Toplam</td><td class="num-col">' + fmtM(calc.nre[0]) + '–' + fmtM(calc.nre[1]) + '</td><td class="num-col">' + fmtM(calc.baseNre[0]) + '–' + fmtM(calc.baseNre[1]) + '</td></tr>';
    rows += '<tr class="row-total"><td colspan="2">BLOK 1 TOPLAM PROGRAM</td><td class="num-col">' + fmtM(calc.b1Total[0]) + '–' + fmtM(calc.b1Total[1]) + ' M$</td><td class="num-col">' + fmtM(calc.baseTotal[0]) + '–' + fmtM(calc.baseTotal[1]) + ' M$</td></tr>';

    if (lv.blok2) {
      rows += '<tr><td>Opsiyonel Blok 2 (Delta-NRE + 2× Burun &amp; IRST)</td><td>Ay 25–48</td><td class="num-col">+' + fmtM(b.blok2Option.total[0]) + '–' + fmtM(b.blok2Option.total[1]) + '</td><td class="num-col">—</td></tr>';
      rows += '<tr class="row-total"><td colspan="2">BLOK 1 + BLOK 2 GENEL TOPLAM</td><td class="num-col">' + fmtM(calc.grandTotal[0]) + '–' + fmtM(calc.grandTotal[1]) + ' M$</td><td class="num-col">—</td></tr>';
    }
    $("budget-items-tbody").innerHTML = rows;

    // P1 / P2 / P0 Asimetrik Yük Şeması SVG
    $("svg-asymmetric-wrap").innerHTML = [
      '<svg viewBox="0 0 540 215" role="img" aria-label="P1 P2 P0 asimetrik yük paylaşım şeması">',
      // P1
      '  <rect x="10" y="14" width="166" height="186" rx="8" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="1.6"/>',
      '  <text x="93" y="36" text-anchor="middle" fill="var(--accent)" font-size="11.5" font-weight="700" font-family="var(--font-mono)">P1 PROTOTİP (ISR)</text>',
      '  <text x="93" y="53" text-anchor="middle" fill="var(--text-muted)" font-size="9.5">20–25 Paralel Uçuş Sortisi</text>',
      '  <rect x="24" y="68" width="138" height="22" rx="4" fill="var(--ok-bg)" stroke="var(--ok-border)"/><text x="93" y="83" text-anchor="middle" fill="var(--ok)" font-size="9.5" font-weight="700">ES Podu (30 kg) + EO/IR (15 kg)</text>',
      '  <rect x="24" y="96" width="138" height="22" rx="4" fill="var(--ok-bg)" stroke="var(--ok-border)"/><text x="93" y="111" text-anchor="middle" fill="var(--ok)" font-size="9.5" font-weight="700">SAR/GMTI (22 kg) + Link 16</text>',
      '  <rect x="24" y="124" width="138" height="22" rx="4" fill="var(--warn-bg)" stroke="var(--warn-border)"/><text x="93" y="139" text-anchor="middle" fill="var(--warn)" font-size="9.5" font-weight="700">EA Eşdeğer Balast (45 kg)</text>',
      '  <text x="93" y="176" text-anchor="middle" fill="var(--text-secondary)" font-size="9">Aynı CG &amp; aerodinamik zarf</text>',
      '  <text x="93" y="190" text-anchor="middle" fill="var(--text-muted)" font-size="8.8">Son 2–3 sorti çapraz entegrasyon</text>',
      // P2
      '  <rect x="187" y="14" width="166" height="186" rx="8" fill="var(--bg-surface)" stroke="var(--ok)" stroke-width="1.6"/>',
      '  <text x="270" y="36" text-anchor="middle" fill="var(--ok)" font-size="11.5" font-weight="700" font-family="var(--font-mono)">P2 PROTOTİP (EH)</text>',
      '  <text x="270" y="53" text-anchor="middle" fill="var(--text-muted)" font-size="9.5">15–20 Paralel Uçuş Sortisi</text>',
      '  <rect x="201" y="68" width="138" height="22" rx="4" fill="var(--accent-soft)" stroke="var(--accent-border)"/><text x="270" y="83" text-anchor="middle" fill="var(--accent)" font-size="9.5" font-weight="700">EA Podu (45 kg) + ES Podu (30 kg)</text>',
      '  <rect x="201" y="96" width="138" height="22" rx="4" fill="var(--accent-soft)" stroke="var(--accent-border)"/><text x="270" y="111" text-anchor="middle" fill="var(--accent)" font-size="9.5" font-weight="700">Öz Koruma (12 kg) + Blanking</text>',
      '  <rect x="201" y="124" width="138" height="22" rx="4" fill="var(--warn-bg)" stroke="var(--warn-border)"/><text x="270" y="139" text-anchor="middle" fill="var(--warn)" font-size="9.5" font-weight="700">ISR Eşdeğer Balast (37 kg)</text>',
      '  <text x="270" y="176" text-anchor="middle" fill="var(--text-secondary)" font-size="9">K1 Tasarrufu: 4,2–8,8 M$</text>',
      '  <text x="270" y="190" text-anchor="middle" fill="var(--text-muted)" font-size="8.8">Ortak kablaj + 2–3 çapraz sorti</text>',
      // P0
      '  <rect x="364" y="14" width="166" height="186" rx="8" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="1.6"/>',
      '  <text x="447" y="36" text-anchor="middle" fill="var(--text-primary)" font-size="11.5" font-weight="700" font-family="var(--font-mono)">P0 YER TEST GÖVDESİ</text>',
      '  <text x="447" y="53" text-anchor="middle" fill="var(--text-muted)" font-size="9.5">1,3–2,3 M$ (K6 İptal Edilmedi)</text>',
      '  <rect x="378" y="68" width="138" height="22" rx="4" fill="var(--bg-subtle)" stroke="var(--border-color)"/><text x="447" y="83" text-anchor="middle" fill="var(--text-primary)" font-size="9.5" font-weight="700">Statik &amp; GVT Titreşim Testi</text>',
      '  <rect x="378" y="96" width="138" height="22" rx="4" fill="var(--bg-subtle)" stroke="var(--border-color)"/><text x="447" y="111" text-anchor="middle" fill="var(--text-primary)" font-size="9.5" font-weight="700">EMC / Kablolu RF Oda Testi</text>',
      '  <rect x="378" y="124" width="138" height="22" rx="4" fill="var(--fail-bg)" stroke="var(--fail-border)"/><text x="447" y="139" text-anchor="middle" fill="var(--fail)" font-size="9.5" font-weight="700">P1/P2 Hasar Riskini Sıfırlar</text>',
      '  <text x="447" y="176" text-anchor="middle" fill="var(--text-secondary)" font-size="9">Uçmayan kalifikasyon gövdesi</text>',
      '  <text x="447" y="190" text-anchor="middle" fill="var(--text-muted)" font-size="8.8">MIL-STD-461G / 464D / 810H</text>',
      '</svg>'
    ].join("\n");

    // Piyasa Kıyas Grafiği SVG (0–100 M$)
    const maxScale = 100;
    const barW = 360;
    let benchSvg = '<svg viewBox="0 0 540 215" role="img" aria-label="Piyasa maliyet kıyas grafiği">';
    benchSvg += '<text x="14" y="20" fill="var(--text-muted)" font-size="9.5" font-weight="700" font-family="var(--font-mono)">MALİYET KIYASLAMASI (0 – 100 M$ ÖLÇEĞİ)</text>';

    b.benchmarks.forEach(function (bm, i) {
      const y = 38 + i * 58;
      const xStart = 14 + (bm.min / maxScale) * barW;
      const wRange = Math.max(10, ((bm.max - bm.min) / maxScale) * barW);
      const col = i === 0 ? "var(--ok)" : (i === 1 ? "var(--fail)" : "var(--accent)");
      benchSvg += '<text x="14" y="' + y + '" fill="var(--text-primary)" font-size="10.2" font-weight="700">' + escHtml(bm.name) + '</text>';
      benchSvg += '<rect x="14" y="' + (y + 7) + '" width="' + barW + '" height="14" rx="4" fill="var(--bg-subtle)" stroke="var(--border-color)"/>';
      benchSvg += '<rect x="14" y="' + (y + 7) + '" width="' + ((bm.min / maxScale) * barW) + '" height="14" rx="4" fill="' + col + '" opacity="0.32"/>';
      benchSvg += '<rect x="' + xStart + '" y="' + (y + 7) + '" width="' + wRange + '" height="14" rx="4" fill="' + col + '"/>';
      const valTxt = bm.min === bm.max ? "~" + fmtM(bm.min) + " M$" : fmtM(bm.min) + "–" + fmtM(bm.max) + " M$";
      benchSvg += '<text x="' + (14 + barW + 10) + '" y="' + (y + 18) + '" fill="' + col + '" font-size="10.5" font-weight="700" font-family="var(--font-mono)">' + valTxt + '</text>';
      benchSvg += '<text x="14" y="' + (y + 34) + '" fill="var(--text-muted)" font-size="8.8">' + escHtml(bm.note) + '</text>';
    });
    benchSvg += '</svg>';
    $("svg-benchmark-wrap").innerHTML = benchSvg;

    renderSeriUretim();
  }

  function renderSeriUretim() {
    const su = DATA.seriUretim;
    if (!su || !$("seri-uretim-kpis")) return;

    function fmtSeri(v) {
      const rounded2 = Math.round(v * 100) / 100;
      const isTwoDec = Math.abs((rounded2 * 10) - Math.round(rounded2 * 10)) > 1e-6;
      return Engine.fmt(rounded2, isTwoDec ? 2 : 1);
    }

    function veriTuruBadges(rawText) {
      const lower = String(rawText || "").toLowerCase();
      const labels = [];
      if (lower.indexOf("sözleşme") !== -1) labels.push("Sözleşme");
      if (lower.indexOf("bütçe") !== -1 || lower.indexOf("fms") !== -1) labels.push("Bütçe tahmini");
      if (lower.indexOf("piyasa") !== -1) labels.push("Piyasa");
      if (lower.indexOf("şirket") !== -1) labels.push("Şirket beyanı");
      if (labels.length === 0) labels.push(rawText);
      return '<div class="seri-badges" title="' + escHtml(rawText) + '">' +
        labels.map(function (lb) { return '<span class="tag-chip">' + escHtml(lb) + '</span>'; }).join("") +
        '</div>';
    }

    // Tüm hesaplar kalemlerden ve destekOrani'ndan dinamik üretilir
    let flyMin = 0, flyMax = 0, flyMid = 0;
    let platMin = 0, platMax = 0, platMid = 0;
    su.kalemler.forEach(function (k, idx) {
      flyMin += k.min;
      flyMax += k.max;
      flyMid += k.merkez;
      if (idx < 4) {
        platMin += k.min;
        platMax += k.max;
        platMid += k.merkez;
      }
    });

    const supRatioMid = (su.destekOrani.min + su.destekOrani.max) / 2;
    const supMin = flyMin * su.destekOrani.min;
    const supMax = flyMax * su.destekOrani.max;
    const supMid = flyMid * supRatioMid;

    const totMin = flyMin + supMin;
    const totMax = flyMax + supMax;
    const totMid = flyMid + supMid;

    const fleetFlyMin = flyMin * su.adet;
    const fleetFlyMax = flyMax * su.adet;
    const fleetTotMin = totMin * su.adet;
    const fleetTotMax = totMax * su.adet;

    // Varsayımlar
    $("seri-uretim-assumptions").innerHTML =
      '<ul>' +
        su.varsayimlar.map(function (v) { return '<li>' + escHtml(v) + '</li>'; }).join("") +
      '</ul>';

    // Üst 3 KPI kartı
    $("seri-uretim-kpis").innerHTML =
      '<div class="kpi-card"><span>Flyaway / uçak</span><strong>' + Engine.fmt(flyMin, 1) + '–' + Engine.fmt(flyMax, 1) + ' M$</strong><small>Merkez: ' + Engine.fmt(flyMid, 1) + ' M$ · Yalnız platform: ' + Engine.fmt(platMin, 1) + '–' + Engine.fmt(platMax, 1) + ' M$ (merkez ' + Engine.fmt(platMid, 1) + ')</small></div>' +
      '<div class="kpi-card"><span>Destek dahil / uçak</span><strong class="text-ok">' + Engine.fmt(totMin, 1) + '–' + Engine.fmt(totMax, 1) + ' M$</strong><small>Merkez: ' + Engine.fmt(totMid, 1) + ' M$ · Yedek/destek %' + Math.round(su.destekOrani.min * 100) + '–' + Math.round(su.destekOrani.max * 100) + '</small></div>' +
      '<div class="kpi-card"><span>' + su.adet + ' adet filo</span><strong>' + Math.round(fleetTotMin) + '–' + Math.round(fleetTotMax) + ' M$</strong><small>Destek dahil · Yalnız flyaway: ' + Math.round(fleetFlyMin) + '–' + Math.round(fleetFlyMax) + ' M$</small></div>';

    // Kalem tablosu
    let rows = su.kalemler.map(function (k) {
      const linkHtml = k.kaynakUrl
        ? ' <a class="seri-link" href="' + escHtml(k.kaynakUrl) + '" target="_blank" rel="noopener noreferrer">Kaynak ↗</a>'
        : '';
      return (
        '<tr>' +
          '<td>' + escHtml(k.ad) + '</td>' +
          '<td class="num-col">' + fmtSeri(k.min) + '</td>' +
          '<td class="num-col">' + fmtSeri(k.max) + '</td>' +
          '<td class="num-col">' + fmtSeri(k.merkez) + '</td>' +
          '<td>' + escHtml(k.dayanak) + linkHtml + '</td>' +
          '<td>' + veriTuruBadges(k.veriTuru) + '</td>' +
        '</tr>'
      );
    }).join("");

    const supLinkHtml = su.destekOrani.url
      ? ' <a class="seri-link" href="' + escHtml(su.destekOrani.url) + '" target="_blank" rel="noopener noreferrer">Kaynak ↗</a>'
      : '';
    rows +=
      '<tr class="row-total">' +
        '<td>Flyaway toplamı (1 uçak)</td>' +
        '<td class="num-col">' + Engine.fmt(flyMin, 1) + '</td>' +
        '<td class="num-col">' + Engine.fmt(flyMax, 1) + '</td>' +
        '<td class="num-col">' + Engine.fmt(flyMid, 1) + '</td>' +
        '<td>Yalnız platform (1–4): ' + Engine.fmt(platMin, 1) + '–' + Engine.fmt(platMax, 1) + ' M$ (merkez ' + Engine.fmt(platMid, 1) + ' M$) · ' + su.adet + ' adet: ' + Math.round(fleetFlyMin) + '–' + Math.round(fleetFlyMax) + ' M$</td>' +
        '<td><div class="seri-badges"><span class="tag-chip">Toplam</span></div></td>' +
      '</tr>' +
      '<tr>' +
        '<td>Yedek ve destek (%' + Math.round(su.destekOrani.min * 100) + '–' + Math.round(su.destekOrani.max * 100) + ')</td>' +
        '<td class="num-col">' + Engine.fmt(supMin, 1) + '</td>' +
        '<td class="num-col">' + Engine.fmt(supMax, 1) + '</td>' +
        '<td class="num-col">' + Engine.fmt(supMid, 1) + '</td>' +
        '<td>' + escHtml(su.destekOrani.kaynak) + supLinkHtml + '</td>' +
        '<td><div class="seri-badges"><span class="tag-chip">Bütçe tahmini</span></div></td>' +
      '</tr>' +
      '<tr class="row-total">' +
        '<td><strong>Flyaway + destek (1 uçak)</strong></td>' +
        '<td class="num-col"><strong>' + Engine.fmt(totMin, 1) + '</strong></td>' +
        '<td class="num-col"><strong>' + Engine.fmt(totMax, 1) + '</strong></td>' +
        '<td class="num-col"><strong>' + Engine.fmt(totMid, 1) + '</strong></td>' +
        '<td><strong>' + su.adet + ' adet filo toplamı: ' + Math.round(fleetTotMin) + '–' + Math.round(fleetTotMax) + ' M$</strong></td>' +
        '<td><div class="seri-badges"><span class="tag-chip">Toplam</span></div></td>' +
      '</tr>';
    $("seri-uretim-tbody").innerHTML = rows;

    // Kıyas tablosu
    $("seri-uretim-kiyas-tbody").innerHTML = su.kiyas.map(function (item) {
      let costTxt = item.maliyetMetin || "";
      let rowCls = "";
      if (item.hesapTuru === "platform") {
        costTxt = Engine.fmt(platMin, 1) + "–" + Engine.fmt(platMax, 1) + " M$ (merkez " + Engine.fmt(platMid, 1) + ")";
        rowCls = ' class="row-total"';
      } else if (item.hesapTuru === "flyaway") {
        costTxt = Engine.fmt(flyMin, 1) + "–" + Engine.fmt(flyMax, 1) + " M$ (merkez " + Engine.fmt(flyMid, 1) + ")";
        rowCls = ' class="row-total"';
      }
      const kLink = item.kaynakUrl
        ? ' <a class="seri-link" href="' + escHtml(item.kaynakUrl) + '" target="_blank" rel="noopener noreferrer">Kaynak ↗</a>'
        : '';
      return (
        '<tr' + rowCls + '>' +
          '<td>' + escHtml(item.ad) + '</td>' +
          '<td class="num-col">' + escHtml(costTxt) + '</td>' +
          '<td><span class="tag-chip">' + escHtml(item.veriTuru) + '</span>' + kLink + '</td>' +
        '</tr>'
      );
    }).join("");

    // Zayıf noktalar notu
    $("seri-uretim-weaknesses").innerHTML =
      '<h3>Zayıf noktalar</h3>' +
      '<div class="rejected-item">' + escHtml(su.zayifNoktalar) + '</div>';
  }

  function riskBand(score) {
    if (score >= 15) return { key: "crit", label: "Kritik", cellCls: "cell-crit", badgeCls: "status-fail" };
    if (score >= 9) return { key: "high", label: "Yüksek", cellCls: "cell-high", badgeCls: "status-warn" };
    if (score >= 4) return { key: "med", label: "Orta", cellCls: "cell-med", badgeCls: "status-warn" };
    return { key: "low", label: "Düşük", cellCls: "cell-low", badgeCls: "status-ok" };
  }

  function renderRiskPanel() {
    const mode = uiState.riskMode;
    const isInit = mode === "initial";

    $("btn-risk-initial").className = "btn btn-sm " + (isInit ? "btn-primary" : "btn-secondary");
    $("btn-risk-residual").className = "btn btn-sm " + (!isInit ? "btn-primary" : "btn-secondary");

    let sum = 0;
    const counts = { crit: 0, high: 0, med: 0, low: 0 };
    DATA.risks.forEach(function (r) {
      const sc = isInit ? r.initScore : r.resScore;
      sum += sc;
      counts[riskBand(sc).key] += 1;
    });
    const avg = sum / DATA.risks.length;

    $("risk-summary-kpis").innerHTML =
      '<div class="kpi-card"><span>Ortalama Risk Skoru</span><strong>' + Engine.fmt(avg, 1) + '</strong><small>' + (isInit ? "Başlangıç (18 risk)" : "Artık · %58,3 Azaltım") + '</small></div>' +
      '<div class="kpi-card"><span>Kritik (15–25)</span><strong class="text-fail">' + counts.crit + '</strong><small>Acil mimari önlem</small></div>' +
      '<div class="kpi-card"><span>Yüksek (9–14)</span><strong class="text-warn">' + counts.high + '</strong><small>Aktif mühendislik takibi</small></div>' +
      '<div class="kpi-card"><span>Orta (4–8)</span><strong>' + counts.med + '</strong><small>Kontrol altında</small></div>' +
      '<div class="kpi-card"><span>Düşük (1–3)</span><strong class="text-ok">' + counts.low + '</strong><small>Kabul edilebilir</small></div>';

    // 5x5 Matris (Olasılık 5→1 satırlar, Etki 1→5 sütunlar)
    let matHtml = "";
    for (let l = 5; l >= 1; l--) {
      matHtml += '<div class="matrix-axis-label" title="Olasılık ' + l + '">O' + l + '</div>';
      for (let i = 1; i <= 5; i++) {
        const sc = l * i;
        const band = riskBand(sc);
        const matching = DATA.risks.filter(function (r) {
          return (isInit ? r.initL : r.resL) === l && (isInit ? r.initI : r.resI) === i;
        });
        const isSel = uiState.riskFilterCell && uiState.riskFilterCell.l === l && uiState.riskFilterCell.i === i;
        matHtml +=
          '<button type="button" class="matrix-cell ' + band.cellCls + (isSel ? " selected" : "") + '" data-cell-l="' + l + '" data-cell-i="' + i + '">' +
            '<span class="cell-score">' + sc + '</span>' +
            '<div class="cell-chips">' +
              matching.map(function (r) { return '<span class="cell-risk-tag">' + r.id + '</span>'; }).join("") +
            '</div>' +
          '</button>';
      }
    }
    // Alt eksen (Etki E1..E5)
    matHtml += '<div class="matrix-axis-label">O\\E</div>';
    for (let e = 1; e <= 5; e++) {
      matHtml += '<div class="matrix-axis-label">E' + e + '</div>';
    }

    $("risk-matrix-grid").innerHTML = matHtml;

    document.querySelectorAll("[data-cell-l]").forEach(function (cell) {
      cell.addEventListener("click", function () {
        const l = Number(cell.getAttribute("data-cell-l"));
        const i = Number(cell.getAttribute("data-cell-i"));
        if (uiState.riskFilterCell && uiState.riskFilterCell.l === l && uiState.riskFilterCell.i === i) {
          uiState.riskFilterCell = null;
        } else {
          uiState.riskFilterCell = { l: l, i: i };
        }
        renderRiskPanel();
      });
    });

    // Filtrelenmiş detay listesi
    const filtered = uiState.riskFilterCell
      ? DATA.risks.filter(function (r) {
          return (isInit ? r.initL : r.resL) === uiState.riskFilterCell.l && (isInit ? r.initI : r.resI) === uiState.riskFilterCell.i;
        })
      : DATA.risks;

    $("risk-filter-status").textContent = uiState.riskFilterCell
      ? "Filtre: Olasılık " + uiState.riskFilterCell.l + " × Etki " + uiState.riskFilterCell.i + " = " + (uiState.riskFilterCell.l * uiState.riskFilterCell.i) + " (" + filtered.length + " risk)"
      : "Tüm 18 risk gösteriliyor (R01–R18)";

    $("risk-detail-list").innerHTML = filtered.length === 0
      ? '<div class="callout">Bu matris hücresinde kayıtlı risk bulunmuyor.</div>'
      : filtered.map(function (r) {
          const curSc = isInit ? r.initScore : r.resScore;
          const bnd = riskBand(curSc);
          return (
            '<div class="risk-card">' +
              '<div class="risk-card-top">' +
                '<div><span class="risk-id-badge">' + r.id + '</span> <strong>' + escHtml(r.title) + '</strong></div>' +
                '<div class="inline-controls">' +
                  '<span class="tag-chip">' + escHtml(r.cat) + '</span>' +
                  '<span class="status-badge ' + bnd.badgeCls + '">' + r.initScore + ' → ' + r.resScore + ' (' + bnd.label + ')</span>' +
                '</div>' +
              '</div>' +
              '<p><strong>Azaltım Tedbiri:</strong> ' + escHtml(r.mitigation) + '</p>' +
            '</div>'
          );
        }).join("");
  }

  // ==========================================================================
  // SAYFA 5: TASARIM ÖZETİ & SUNUM BRİFİNG RAPORU
  // ==========================================================================
  function renderBriefingReport() {
    const evalRes = Engine.evaluateDesign(state);
    const budgetCalc = computeActiveBudget();
    const nowStr = new Date().toLocaleString("tr-TR");

    const scRows = DATA.scenarios.map(function (sc) {
      const ev = Engine.evaluateScenario(state, sc.id, { sc3Mode: simState.sc3Mode, groundCuas: simState.groundCuas });
      const weak = ev.criteria.filter(function (c) { return c.status !== "ok"; }).map(function (c) { return c.name + ": " + c.note; });
      return (
        '<tr>' +
          '<td><strong>' + escHtml(sc.code) + '</strong><br><small class="small-muted">' + escHtml(sc.shortTitle) + '</small></td>' +
          '<td><span class="status-badge ' + badgeClass(ev.overallStatus) + '">' + escHtml(ev.verdict) + '</span></td>' +
          '<td>' + escHtml(weak.length ? weak.join(" | ") : "Tüm 5 kriter (Zarf, Algılama, EH, Hayatta Kalma, Emniyet) tam karşılanıyor.") + '</td>' +
        '</tr>'
      );
    }).join("");

    $("briefing-report-container").innerHTML =
      '<div class="report-header-card">' +
        '<div>' +
          '<span class="col-badge">SİLAHSIZ REFAKATÇİ EH DESTEK İHA\'SI · MIL-STD-1521B ÖN TASARIM BRİFİNGİ</span>' +
          '<h2 class="mt-10">' + escHtml(evalRes.aircraft.name + " için " + evalRes.config.name) + '</h2>' +
          '<p class="small-muted mt-10">Kol Yapısı: ' + state.formation + '\'li Refakatçi Kolu · Prototip Modu: ' + state.protoMode.toUpperCase() + ' · Konf. D RF Yemi: ' + (state.decoy ? "Açık" : "Kapalı") + ' · Rapor Zamanı: ' + escHtml(nowStr) + '</p>' +
        '</div>' +
        '<span class="status-badge ' + badgeClass(evalRes.overallStatus) + '" style="font-size:0.86rem;padding:6px 13px;">GENEL KARAR: ' + escHtml(evalRes.overallLabel) + '</span>' +
      '</div>' +

      '<div class="report-grid-2">' +
        '<article class="panel">' +
          '<h3>1. Tasarım Parametreleri &amp; SWaP-C Özeti</h3>' +
          '<div class="table-wrap mt-12"><table class="data-table">' +
            '<tbody>' +
              '<tr><td>MTOW / Turbofan İtki</td><td class="num-col">' + Engine.fmt(state.mtow, 2) + ' ton / ' + Engine.fmt(state.thrust, 1) + ' kN</td></tr>' +
              '<tr><td>' + (evalRes.envelope.isEstimated ? 'Tahmini Seyir Hızı / Tavan (Turboprop)' : 'Ulaşılabilir Seyir Hızı / Tavan (@ ' + evalRes.envelope.ceilingRefKt + ' kt)') + '</td><td class="num-col">' +
                (evalRes.envelope.isEstimated
                  ? '~' + Engine.fmt(evalRes.envelope.achievableSpeedKt, 0) + ' kt / ~' + evalRes.envelope.achievableCeilingFt.toLocaleString("tr-TR") + ' ft (Tahmini)'
                  : escHtml(evalRes.envelope.speedBoundPrefix || "") + Engine.fmt(evalRes.envelope.achievableSpeedKt, 0) + ' kt (M ' + Engine.fmt(evalRes.envelope.achievableMach, 2) + ') / ' + escHtml(evalRes.envelope.ceilingBoundPrefix || "") + evalRes.envelope.achievableCeilingFt.toLocaleString("tr-TR") + ' ft') +
              '</td></tr>' +
              '<tr><td>Dış Pod Sürükleme Cezası</td><td class="num-col">' +
                ((evalRes.envelope.externalPodCount === 0 || evalRes.envelope.dragPenaltyKt < 0.5)
                  ? '0 kt (pod yok)'
                  : '-' + Engine.fmt(evalRes.envelope.dragPenaltyKt, 0) + ' kt (' + evalRes.envelope.externalPodCount + ' pod)') +
              '</td></tr>' +
              '<tr><td>Refakat Süresi / LOS Ufku (Eşik: 60 dk / 162 NM)</td><td class="num-col">' +
                (evalRes.envelope.fuelInfeasible
                  ? 'UYGULANAMAZ (Yakıt ≤ 0)'
                  : (evalRes.envelope.isEstimated ? '~' + evalRes.envelope.enduranceMin + ' dk (Tahmini)' : evalRes.envelope.enduranceMin + ' dk')) +
                ' / ~' + evalRes.envelope.losHorizonNm + ' NM' +
                (!evalRes.envelope.fuelInfeasible && !evalRes.envelope.isEstimated && evalRes.envelope.lowAltLosNm !== null ? ' (9k ft: ' + evalRes.envelope.lowAltEnduranceMin + ' dk / ~' + evalRes.envelope.lowAltLosNm + ' NM BLOS)' : '') +
              '</td></tr>' +
              '<tr><td>Toplam Kütle (+Balast) / Ağırlık Marjı</td><td class="num-col">' + evalRes.swapc.totalCarriedMassKg + ' kg / %' + Engine.fmt(evalRes.swapc.weightMarginPct, 1) + '</td></tr>' +
              '<tr><td>R05 İrtifa Düşüşü (%' + state.altDerate + ') Sonrası Güç Marjı</td><td class="num-col">%' + Engine.fmt(evalRes.swapc.powerMarginPct, 1) + ' (' + Engine.fmt(evalRes.swapc.activePowerKw, 2) + '/' + Engine.fmt(evalRes.swapc.netGenPowerKw, 2) + ' kW)</td></tr>' +
              '<tr><td>R05 Sonrası Termal Soğutma Marjı</td><td class="num-col">%' + Engine.fmt(evalRes.swapc.coolMarginPct, 1) + '</td></tr>' +
              '<tr><td>Aktif Görev Yükleri</td><td>' + escHtml(evalRes.swapc.mountedNames.join(", ") || "Yok") + '</td></tr>' +
            '</tbody>' +
          '</table></div>' +
        '</article>' +

        '<article class="panel">' +
          '<h3>2. Burn-Through (J/S), EMC &amp; Emniyet Özeti</h3>' +
          '<div class="table-wrap mt-12"><table class="data-table">' +
            '<tbody>' +
              '<tr><td>Tehdit Menzili Daralması / Burn-Through</td><td class="num-col">%' + Engine.fmt(evalRes.burnThrough.rangeReductionPct, 1) + ' / ' + Engine.fmt(evalRes.burnThrough.burnThroughKm, 1) + ' km</td></tr>' +
              '<tr><td>Refakat Geometrisi (İleri / Yanal / İrtifa)</td><td class="num-col">' + (state.fwdOffset >= 0 ? "+" : "") + state.fwdOffset + ' km / ' + state.latOffset + ' km / ' + (state.altOffset >= 0 ? "+" : "") + state.altOffset + ' ft</td></tr>' +
              '<tr><td>R01 EA–ES Blanking Durumu</td><td class="num-col">' + Engine.statusLabel(evalRes.safety.emcStatus) + '</td></tr>' +
              '<tr><td>R06 Dost Ateşi (Nulling / Notching)</td><td class="num-col">' + Engine.statusLabel(evalRes.safety.fratStatus) + '</td></tr>' +
              '<tr><td>R06 İz Türbülansı (Wake Turbulence)</td><td class="num-col">' + Engine.statusLabel(evalRes.safety.wakeStatus) + '</td></tr>' +
              '<tr><td>Saf INS/RTB &amp; Kripto Sıfırlama (R07)</td><td class="num-col">' + (state.insZero ? "AKTİF" : "KAPALI") + '</td></tr>' +
              '<tr><td>Öz Koruma Kırmızı Çizgisi</td><td>RWR, MAWS, DIRCM, çaff/flare ana uçakta kalır</td></tr>' +
            '</tbody>' +
          '</table></div>' +
        '</article>' +
      '</div>' +

      '<article class="panel">' +
        '<h3>3. Beş Tehdit Senaryosunda Toplu Uygunluk Tablosu</h3>' +
        '<p class="panel-sub">Güncel Sayfa 2 tasarımının tüm operasyonel senaryolardaki canlı uygunluk sonucu (Senaryo 3 modu: ' + simState.sc3Mode.toUpperCase() + ').</p>' +
        '<div class="table-wrap mt-12"><table class="data-table">' +
          '<thead><tr><th>Senaryo</th><th>Sonuç</th><th>Özet Değerlendirme &amp; Açık Noktalar</th></tr></thead>' +
          '<tbody>' + scRows + '</tbody>' +
        '</table></div>' +
      '</article>' +

      '<article class="panel">' +
        '<h3>4. MIL-STD-1521B Program Takvimi, Bütçe &amp; Risk Özeti</h3>' +
        '<div class="budget-top-kpis mt-12">' +
          '<div class="kpi-card"><span>Blok 1 Takvimi</span><strong>36 Ay · 9 Kapı</strong><small>SRR (Ay 3) → FQR (Ay 36) + Blok 2 Ay 25–48</small></div>' +
          '<div class="kpi-card"><span>Aktif Program Bütçesi</span><strong>' + fmtM(budgetCalc.grandTotal[0]) + '–' + fmtM(budgetCalc.grandTotal[1]) + ' M$</strong><small>Optimize Blok 1: ' + fmtM(DATA.budget.optTotal.total[0]) + '–' + fmtM(DATA.budget.optTotal.total[1]) + ' M$ (Baz: ' + fmtM(budgetCalc.baseTotal[0]) + '–' + fmtM(budgetCalc.baseTotal[1]) + ' M$)</small></div>' +
          '<div class="kpi-card"><span>Risk Azaltımı (R01–R18)</span><strong>11,7 → 4,9</strong><small>%58,3 azaltım · Artık: 0 Kritik, 0 Yüksek</small></div>' +
          '<div class="kpi-card"><span>Piyasa Kıyas Ölçeği</span><strong>%35–%50 Daha Düşük</strong><small>EA-18G: 67–90 M$/uçak · NGJ-MB: ~45,4 M$/set</small></div>' +
        '</div>' +
      '</article>';
  }

  let toastTimer = null;
  function showToast(msg) {
    const t = $("report-toast");
    t.textContent = msg;
    t.hidden = false;
    if (toastTimer) {
      clearTimeout(toastTimer);
    }
    toastTimer = setTimeout(function () {
      t.hidden = true;
      toastTimer = null;
    }, 4000);
  }

  function exportDesignJSON() {
    const payload = {
      schema: "escort-ew-uav-v1",
      exportedAt: new Date().toISOString(),
      design: state,
      simOptions: { sc3Mode: simState.sc3Mode, groundCuas: simState.groundCuas },
      budgetLevers: uiState.budgetLevers
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "refakatci-eh-iha-tasarim.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Tasarım JSON dosyası indirildi (refakatci-eh-iha-tasarim.json).");
  }

  function importDesignJSON(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      try {
        const parsed = JSON.parse(String(ev.target.result));
        const d = parsed && typeof parsed === "object" ? (parsed.design || parsed) : null;
        if (!d || typeof d !== "object" || Array.isArray(d) || !d.payloads || typeof d.payloads !== "object" || Array.isArray(d.payloads)) {
          throw new Error("Geçersiz tasarım dosyası biçimi.");
        }

        const validAircraft = ["kc135r", "a400m", "c130"];
        const validConfigs = ["blok1b", "blok2a", "confc"];
        const validProto = ["full", "p1", "p2"];
        if (validAircraft.indexOf(d.aircraft) === -1) throw new Error("Geçersiz ana uçak değeri: " + String(d.aircraft));
        if (validConfigs.indexOf(d.config) === -1) throw new Error("Geçersiz konfigürasyon değeri: " + String(d.config));
        if (d.protoMode !== undefined && validProto.indexOf(d.protoMode) === -1) throw new Error("Geçersiz prototip modu: " + String(d.protoMode));

        const numRanges = {
          mtow: [1.5, 2.6],
          thrust: [8.0, 12.0],
          genPower: [2.0, 5.0],
          altDerate: [15, 35],
          payloadCap: [90, 200],
          coolCap: [1.5, 5.0],
          eaBeams: [1, 4],
          formation: [1, 2],
          fwdOffset: [-5, 40],
          latOffset: [0, 20],
          altOffset: [-3000, 5000]
        };
        const numSteps = {
          mtow: 0.05,
          thrust: 0.5,
          genPower: 0.1,
          altDerate: 1,
          payloadCap: 5,
          coolCap: 0.1,
          eaBeams: 1,
          formation: 1,
          fwdOffset: 1,
          latOffset: 1,
          altOffset: 500
        };
        const intKeys = ["altDerate", "payloadCap", "eaBeams", "formation", "fwdOffset", "latOffset", "altOffset"];

        const candidate = Object.assign({}, state, { payloads: Object.assign({}, state.payloads) });
        candidate.aircraft = d.aircraft;
        candidate.config = d.config;
        if (d.protoMode !== undefined) candidate.protoMode = d.protoMode;
        candidate.presetId = "";
        const snappedFields = [];

        Object.keys(numRanges).forEach(function (k) {
          if (d[k] !== undefined) {
            if (typeof d[k] !== "number" || !Number.isFinite(d[k])) {
              throw new Error("'" + k + "' alanı geçerli bir sayı olmalıdır (alınan: " + JSON.stringify(d[k]) + ").");
            }
            if (intKeys.indexOf(k) !== -1 && !Number.isInteger(d[k])) {
              throw new Error("'" + k + "' alanı tam sayı olmalıdır (alınan: " + d[k] + ").");
            }
            const rng = numRanges[k];
            if (d[k] < rng[0] || d[k] > rng[1]) {
              throw new Error("'" + k + "' alanı [" + rng[0] + " – " + rng[1] + "] aralığı dışında (" + d[k] + ").");
            }
            const step = numSteps[k];
            const decimals = step < 1 ? String(step).split(".")[1].length : 0;
            let snapped = rng[0] + Math.round((d[k] - rng[0]) / step) * step;
            snapped = Math.max(rng[0], Math.min(rng[1], Number(snapped.toFixed(decimals))));
            if (Math.abs(snapped - d[k]) > 1e-9) {
              snappedFields.push(k + ": " + d[k] + "→" + snapped);
            }
            candidate[k] = snapped;
          }
        });

        ["decoy", "eaNulling", "microDoppler", "insZero", "blanking"].forEach(function (bk) {
          if (d[bk] !== undefined) {
            if (typeof d[bk] !== "boolean") throw new Error("'" + bk + "' alanı boolean (true/false) olmalıdır.");
            candidate[bk] = d[bk];
          }
        });

        Object.keys(state.payloads).forEach(function (pk) {
          if (d.payloads[pk] !== undefined) {
            if (typeof d.payloads[pk] !== "boolean") throw new Error("'payloads." + pk + "' alanı boolean olmalıdır.");
            candidate.payloads[pk] = d.payloads[pk];
          }
        });

        // Tüm doğrulamalar geçti — şimdi canlı state'e atomik olarak uygula
        Object.keys(candidate).forEach(function (k) {
          state[k] = k === "payloads" ? Object.assign({}, candidate.payloads) : candidate[k];
        });
        if (parsed.simOptions && typeof parsed.simOptions === "object") {
          if (parsed.simOptions.sc3Mode === "3a" || parsed.simOptions.sc3Mode === "3b") simState.sc3Mode = parsed.simOptions.sc3Mode;
          if (typeof parsed.simOptions.groundCuas === "boolean") simState.groundCuas = parsed.simOptions.groundCuas;
        }
        if (parsed.budgetLevers && typeof parsed.budgetLevers === "object") {
          ["k1", "k2", "k4", "blok2"].forEach(function (lk) {
            if (typeof parsed.budgetLevers[lk] === "boolean") uiState.budgetLevers[lk] = parsed.budgetLevers[lk];
          });
        }
        syncStudioInputsFromState();
        renderBudget();
        renderScenarioOptionsBar();
        onStateChanged();
        const snapNote = snappedFields.length > 0 ? " (Sürgü adımına yuvarlandı: " + snappedFields.join(", ") + ")" : "";
        showToast("Tasarım JSON dosyasından başarıyla doğrulandı ve yüklendi." + snapNote);
      } catch (err) {
        showToast("JSON içe aktarma reddedildi: " + err.message);
      }
    };
    reader.readAsText(file);
  }

  // ==========================================================================
  // OLAY BAĞLANTILARI & BAŞLATMA
  // ==========================================================================
  function bindEvents() {
    // Drawer & Navigasyon
    $("btn-open-drawer").addEventListener("click", openDrawer);
    $("btn-close-drawer").addEventListener("click", closeDrawer);
    $("drawer-backdrop").addEventListener("click", closeDrawer);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeDrawer();
    });

    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.addEventListener("click", function () {
        navigateTo(btn.getAttribute("data-page"));
      });
    });
    document.querySelectorAll("[data-goto]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        navigateTo(btn.getAttribute("data-goto"));
      });
    });

    // Tema anahtarı
    $("btn-theme-toggle").addEventListener("click", toggleTheme);

    // Sayfa 1 ISR/EH Zinciri kontrolleri
    $("btn-chain-prev").addEventListener("click", function () {
      stopChainTour();
      uiState.chainStep = (uiState.chainStep + DATA.isrChainSteps.length - 1) % DATA.isrChainSteps.length;
      renderISRChain();
    });
    $("btn-chain-next").addEventListener("click", function () {
      stopChainTour();
      uiState.chainStep = (uiState.chainStep + 1) % DATA.isrChainSteps.length;
      renderISRChain();
    });
    $("btn-chain-play").addEventListener("click", toggleChainTour);

    // Sayfa 2 Ön Ayarlar & Ana Uçak Seçimi
    document.querySelectorAll(".preset-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyPreset(btn.getAttribute("data-preset"));
      });
    });

    document.querySelectorAll(".ac-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.aircraft = btn.getAttribute("data-aircraft");
        state.presetId = "";
        syncStudioInputsFromState();
        onStateChanged();
      });
    });

    // "Neden belirlenir?" açılır açıklamaları
    document.querySelectorAll(".why-toggle").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const target = $(btn.getAttribute("data-why"));
        const willShow = target.hidden;
        target.hidden = !willShow;
        btn.setAttribute("aria-expanded", String(willShow));
      });
    });

    // Sayfa 2 Form Girdileri
    function bindInput(id, evt, handler) {
      $(id).addEventListener(evt, function (e) {
        state.presetId = "";
        handler(e.target);
        syncStudioInputsFromState();
        onStateChanged();
      });
    }

    bindInput("inp-config", "change", function (el) { state.config = el.value; });
    bindInput("inp-proto-mode", "change", function (el) {
      state.protoMode = el.value;
      if (el.value === "p1") {
        state.payloads.es = true; state.payloads.ea = false; state.payloads.eoir = true; state.payloads.sar = true;
      } else if (el.value === "p2") {
        state.payloads.es = true; state.payloads.ea = true; state.payloads.eoir = false; state.payloads.sar = false;
      }
    });
    bindInput("inp-formation", "change", function (el) { state.formation = Number(el.value); });
    bindInput("inp-decoy", "change", function (el) { state.decoy = el.checked; });

    bindInput("inp-mtow", "input", function (el) { state.mtow = Number(el.value); });
    bindInput("inp-thrust", "input", function (el) { state.thrust = Number(el.value); });
    bindInput("inp-gen-power", "input", function (el) { state.genPower = Number(el.value); });
    bindInput("inp-alt-derate", "input", function (el) { state.altDerate = Number(el.value); });
    bindInput("inp-payload-cap", "input", function (el) { state.payloadCap = Number(el.value); });
    bindInput("inp-cool-cap", "input", function (el) { state.coolCap = Number(el.value); });

    bindInput("pl-es", "change", function (el) { state.payloads.es = el.checked; });
    bindInput("pl-ea", "change", function (el) { state.payloads.ea = el.checked; });
    bindInput("pl-eoir", "change", function (el) { state.payloads.eoir = el.checked; });
    bindInput("pl-sar", "change", function (el) { state.payloads.sar = el.checked; });
    bindInput("pl-selfprot", "change", function (el) { state.payloads.selfprot = el.checked; });
    bindInput("pl-cuas", "change", function (el) { state.payloads.cuas = el.checked; });

    bindInput("inp-ea-beams", "change", function (el) { state.eaBeams = Number(el.value); });
    bindInput("inp-ea-nulling", "change", function (el) { state.eaNulling = el.checked; });
    bindInput("inp-micro-doppler", "change", function (el) { state.microDoppler = el.checked; });
    bindInput("inp-ins-zero", "change", function (el) { state.insZero = el.checked; });

    bindInput("inp-fwd-offset", "input", function (el) { state.fwdOffset = Number(el.value); });
    bindInput("inp-lat-offset", "input", function (el) { state.latOffset = Number(el.value); });
    bindInput("inp-alt-offset", "input", function (el) { state.altOffset = Number(el.value); });
    bindInput("inp-blanking", "change", function (el) { state.blanking = el.checked; });

    // Sayfa 3 Simülasyon Kontrolleri
    $("sim-btn-play").addEventListener("click", function () {
      if (simState.playing) pauseSimulation(); else playSimulation();
    });
    $("sim-btn-reset").addEventListener("click", function () {
      pauseSimulation();
      simState.progress = 0;
      renderSimulatorAll();
    });
    $("sim-btn-prev").addEventListener("click", function () {
      pauseSimulation();
      const curPhase = Math.min(4, Math.floor((simState.progress / 100) * 5));
      const targetPhase = Math.max(0, curPhase - 1);
      simState.progress = targetPhase * 20 + 2;
      renderSimulatorAll();
    });
    $("sim-btn-next").addEventListener("click", function () {
      pauseSimulation();
      const curPhase = Math.min(4, Math.floor((simState.progress / 100) * 5));
      const targetPhase = Math.min(4, curPhase + 1);
      simState.progress = targetPhase * 20 + 2;
      renderSimulatorAll();
    });
    $("sim-timeline").addEventListener("input", function (e) {
      pauseSimulation();
      simState.progress = Number(e.target.value);
      renderSimulatorAll();
    });
    document.querySelectorAll(".phase-pill").forEach(function (pill) {
      pill.addEventListener("click", function () {
        pauseSimulation();
        simState.progress = Number(pill.getAttribute("data-phase")) * 20 + 4;
        renderSimulatorAll();
      });
    });
    document.querySelectorAll(".speed-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        simState.speed = Number(btn.getAttribute("data-speed"));
        document.querySelectorAll(".speed-btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
      });
    });

    // Sayfa 4 Alt Sekmeler & Risk Modu
    document.querySelectorAll(".subtab-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const target = btn.getAttribute("data-subtab");
        document.querySelectorAll(".subtab-btn").forEach(function (b) { b.classList.toggle("active", b === btn); });
        document.querySelectorAll(".subtab-panel").forEach(function (p) { p.classList.toggle("active", p.id === target); });
      });
    });

    $("btn-risk-initial").addEventListener("click", function () {
      uiState.riskMode = "initial";
      uiState.riskFilterCell = null;
      renderRiskPanel();
    });
    $("btn-risk-residual").addEventListener("click", function () {
      uiState.riskMode = "residual";
      uiState.riskFilterCell = null;
      renderRiskPanel();
    });
    $("btn-risk-clear-filter").addEventListener("click", function () {
      uiState.riskFilterCell = null;
      renderRiskPanel();
    });

    // Sayfa 5 Yazdır & JSON Aktarım
    $("btn-print-report").addEventListener("click", function () {
      window.print();
    });
    $("btn-export-json").addEventListener("click", exportDesignJSON);
    $("inp-import-json").addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) {
        importDesignJSON(e.target.files[0]);
        e.target.value = "";
      }
    });
  }

  function init() {
    bindEvents();
    renderMissionSharing();
    renderISRChain();
    renderConfigurations();
    syncStudioInputsFromState();
    onStateChanged();
    renderScenarioTabs();
    renderScenarioOptionsBar();
    renderGantt();
    renderBudget();
    renderRiskPanel();
    renderBriefingReport();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
