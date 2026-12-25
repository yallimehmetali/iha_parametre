/* ==========================================================================
   engine.js — Sistem Mühendisliği Ön Tasarım & Fizibilite Hesaplama Motoru
   Zarf, Sürükleme, SWaP-C, R05 İrtifa Düşüşü, Burn-Through (J/S), EMC & Emniyet
   ========================================================================== */

(function () {
  "use strict";

  window.EscortApp = window.EscortApp || {};

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function fmt(num, digits) {
    return Number(num).toFixed(digits === undefined ? 1 : digits).replace(".", ",");
  }

  function worstStatus(statuses) {
    if (statuses.indexOf("fail") !== -1) return "fail";
    if (statuses.indexOf("warn") !== -1) return "warn";
    return "ok";
  }

  function statusLabel(st) {
    if (st === "ok") return "UYGUN";
    if (st === "warn") return "MARJ SINIRDA";
    return "UYGUN DEĞİL";
  }

  function verdictLabel(st) {
    if (st === "ok") return "GEÇTİ";
    if (st === "warn") return "KISITLI";
    return "KALDI";
  }

  /**
   * Ana tasarım değerlendirmesi (Sayfa 2, Sayfa 3 ve Sayfa 5 tarafından ortak kullanılır)
   */
  function evaluateDesign(state) {
    const DATA = window.EscortApp.DATA;
    const ac = DATA.aircraft[state.aircraft] || DATA.aircraft.kc135r;
    const cfg = DATA.configurations[state.config] || DATA.configurations.blok1b;
    const req = DATA.requirements;
    const plDefs = DATA.payloads;

    // ------------------------------------------------------------------------
    // 1. Uçuş Zarfı & Dış Pod Sürükleme Hesabı
    // ------------------------------------------------------------------------
    let externalPodCount = 0;
    const mountedNames = [];
    const activeExternalPodNames = [];

    Object.keys(plDefs).forEach(function (key) {
      if (state.payloads[key]) {
        mountedNames.push(plDefs[key].name);
        if (plDefs[key].externalPod && cfg.hasExternalPods) {
          externalPodCount += 1;
          activeExternalPodNames.push(plDefs[key].name);
        }
      }
    });

    // ------------------------------------------------------------------------
    // 1. İteratif Uçuş Fiziği Çözücü (ISA + Sürükleme Polari + Breguet Yakınsama)
    //    Dayanak: S=10 m², AR=8, e=0,80, CD0=0,022, dış pod Δf=0,03 m²/pod,
    //             sürekli itki %90, TSFC=0,80 1/sa, 300 km gidiş + 300 km dönüş + %10 rezerv
    // ------------------------------------------------------------------------
    const G = 9.80665;
    const RHO0 = 1.225;
    const S_WING = 10.0;
    const AR_WING = 8.0;
    const OSWALD_E = 0.80;
    const TSFC_SI = 0.80 / (3600 * G); // kg / (s * N)

    function isaAt(altFt) {
      const hm = altFt * 0.3048;
      if (hm <= 11000) {
        const T = 288.15 - 0.0065 * hm;
        const rho = RHO0 * Math.pow(T / 288.15, 4.25588);
        return { rho: rho, sigma: rho / RHO0, a: Math.sqrt(1.4 * 287.05 * T) };
      }
      const T = 216.65;
      const rho = 0.363918 * Math.exp(-(hm - 11000) / 6341.62);
      return { rho: rho, sigma: rho / RHO0, a: Math.sqrt(1.4 * 287.05 * T) };
    }

    function calcDrag(massKg, vKt, altFt, extPods, isCleanNose) {
      const atm = isaAt(altFt);
      const vMs = Math.max(40, vKt * 0.514444);
      const M = vMs / atm.a;
      const q = 0.5 * atm.rho * vMs * vMs;
      const cd0 = 0.022 + (isCleanNose ? 0 : extPods * 0.003);
      // Transonik dalga sürüklemesi (ok kanatlı jet: M_dd = 0,76 üzeri sürükleme artışı)
      const cdWave = M > 0.76 ? 16.0 * Math.pow(M - 0.76, 3.0) : 0;
      const CL = (massKg * G) / (q * S_WING);
      const CDi = (CL * CL) / (Math.PI * AR_WING * OSWALD_E);
      const CD = cd0 + cdWave + CDi;
      return { D: q * S_WING * CD, CL: CL, CD: CD, LD: CL / CD, M: M };
    }

    function calcJetThrustN(t0Kn, vKt, altFt) {
      const atm = isaAt(altFt);
      const M = (vKt * 0.514444) / atm.a;
      // Stratosferde küçük turbofan itki düşüşü (gerçekçi 39–42k ft servis tavanı)
      const lapseExp = altFt > 36000 ? 0.96 : 0.72;
      return 0.90 * t0Kn * 1000 * Math.pow(atm.sigma, lapseExp) * Math.max(0.58, 1.0 - 0.22 * M);
    }

    // Aktif görev yükü ve balast kütlesi (iterasyonda doğrudan kullanılır)
    let activeMassKg = 0;
    let activePowerKw = 0;
    Object.keys(plDefs).forEach(function (key) {
      if (state.payloads[key]) {
        activeMassKg += plDefs[key].massKg;
        activePowerKw += plDefs[key].powerKw;
      }
    });
    let ballastKg = 0;
    let ballastNote = "Operasyonel Tam Paket — ek balast gerekmiyor.";
    if (state.protoMode === "p1") {
      ballastKg = state.payloads.ea ? 0 : 45;
      ballastNote = ballastKg > 0
        ? "P1 (ISR) Modu: EA podu yerine 45 kg eşdeğer balast ile aynı ağırlık merkezi (CG) korunur."
        : "P1 Modu seçili ancak EA podu da açık; çapraz sorti düzeninde balast gerekmiyor.";
    } else if (state.protoMode === "p2") {
      ballastKg = (!state.payloads.eoir && !state.payloads.sar) ? 37 : ((!state.payloads.eoir ? 15 : 0) + (!state.payloads.sar ? 22 : 0));
      ballastNote = ballastKg > 0
        ? "P2 (EH) Modu: EO/IR + SAR yerine " + ballastKg + " kg eşdeğer balast ile aynı CG korunur."
        : "P2 Modu seçili ancak ISR sensörleri de açık; çapraz sorti düzeni.";
    }
    const totalCarriedMassKg = activeMassKg + ballastKg;

    const mtowKg = state.mtow * 1000;
    const isCleanNose = cfg.id === "blok2a";
    const podPenalty = cfg.podDragPenaltyKtPerPod !== undefined ? cfg.podDragPenaltyKtPerPod : 8;
    const twRatio = state.thrust / (state.mtow * G);

    let cleanCruiseKt = 0;
    let dragPenaltyKt = 0;
    let achievableSpeedKt = 0;
    let achievableCeilingFt = 0;
    let aeroDragKn = 0;
    let aeroThrustKn = 0;
    let aeroLD = 0;
    let thrustMarginRatio = 0;
    let climbRateFpm = 0;

    if (cfg.id === "confc") {
      // Pervaneli / turboprop sınıfı: 460 kt jet zarfına erişemez
      cleanCruiseKt = 245 - (state.mtow - 1.5) * 18;
      dragPenaltyKt = externalPodCount * podPenalty;
      achievableSpeedKt = clamp(cleanCruiseKt - dragPenaltyKt, 175, 275);
      achievableCeilingFt = Math.round(clamp(27500 - externalPodCount * 800 - (state.mtow - 1.5) * 1800, 20000, 28500));
      const dRef = calcDrag(mtowKg, achievableSpeedKt, Math.min(ac.altitudeFt, achievableCeilingFt), externalPodCount, false);
      aeroDragKn = dRef.D / 1000;
      aeroThrustKn = aeroDragKn * 1.05;
      aeroLD = dRef.LD;
      thrustMarginRatio = 0.72;
      climbRateFpm = 180;
    } else {
      // İteratif 2'li arama (binary search) ile gerçek ulaşılabilir seyir hızı (T_avail = D)
      function solveMaxSpeedKt(pods, cleanFlag) {
        let lo = 260, hi = 560;
        for (let b = 0; b < 18; b++) {
          const mid = 0.5 * (lo + hi);
          const d = calcDrag(mtowKg, mid, ac.altitudeFt, pods, cleanFlag).D;
          const t = calcJetThrustN(state.thrust, mid, ac.altitudeFt);
          if (t >= d) lo = mid; else hi = mid;
        }
        return lo;
      }

      cleanCruiseKt = solveMaxSpeedKt(0, true);
      achievableSpeedKt = isCleanNose ? cleanCruiseKt : solveMaxSpeedKt(externalPodCount, false);
      dragPenaltyKt = Math.max(0, cleanCruiseKt - achievableSpeedKt);

      // İteratif 2'li arama ile gerçek servis tavanı (kalan tırmanma ≥ 300 ft/dk @ 400 kt)
      let cLo = 22000, cHi = 46000;
      const ceilTestKt = Math.min(400, achievableSpeedKt);
      for (let c = 0; c < 18; c++) {
        const midFt = 0.5 * (cLo + cHi);
        const d = calcDrag(mtowKg, ceilTestKt, midFt, externalPodCount, isCleanNose).D;
        const t = calcJetThrustN(state.thrust, ceilTestKt, midFt);
        const rcFpm = ((t - d) * (ceilTestKt * 0.514444) / (mtowKg * G)) * 196.85;
        if (rcFpm >= 300) cLo = midFt; else cHi = midFt;
      }
      achievableCeilingFt = Math.round(cLo / 50) * 50;

      // Tasarım noktasında gerçek aerodinamik ve itki/sürükleme oranı
      const dOp = calcDrag(mtowKg, ac.cruiseSpeedKt, ac.altitudeFt, externalPodCount, isCleanNose);
      const tOp = calcJetThrustN(state.thrust, ac.cruiseSpeedKt, ac.altitudeFt);
      aeroDragKn = dOp.D / 1000;
      aeroThrustKn = tOp / 1000;
      aeroLD = dOp.LD;
      thrustMarginRatio = tOp / Math.max(100, dOp.D);
      climbRateFpm = Math.round(((tOp - dOp.D) * (ac.cruiseSpeedKt * 0.514444) / (mtowKg * G)) * 196.85);
    }

    const speedDiffKt = achievableSpeedKt - ac.cruiseSpeedKt;
    const altDiffFt = achievableCeilingFt - ac.altitudeFt;

    // İteratif Çok Evreli Yakıt & Refakat Süresi Çözücü
    // Evre 1 (tırmanış/kalkış ~115 kg) + Evre 2 (300 km buluşma) + Evre 3 (refakat) + Evre 5 (300 km dönüş + %10 rezerv)
    const emptyMassKg = cfg.id === "confc" ? 920 : 1250;
    const availableFuelKg = Math.max(250, mtowKg - emptyMassKg - totalCarriedMassKg);
    const transitSec = 300000 / (380 * 0.514444); // 300 km @ 380 kt
    const climbFuelKg = 115 * (ac.altitudeFt / 30000);

    function calcEnduranceFor(vKt, altFt, fuelBudgetKg) {
      let w = mtowKg - climbFuelKg;
      let fOut = 0;
      for (let i = 0; i < 4; i++) {
        const dt = transitSec / 4;
        const df = TSFC_SI * calcDrag(w, 380, 30000, externalPodCount, isCleanNose).D * dt;
        w -= df;
        fOut += df;
      }
      const usableFuel = fuelBudgetKg * 0.90; // %10 rezerv
      const wRetMid = Math.max(emptyMassKg + totalCarriedMassKg + 120, mtowKg - usableFuel + 85);
      const fRet = TSFC_SI * calcDrag(wRetMid, 380, 30000, externalPodCount, isCleanNose).D * transitSec;
      const fEscort = Math.max(0, usableFuel - climbFuelKg - fOut - fRet);
      const wEscMid = Math.max(emptyMassKg + totalCarriedMassKg + 150, w - fEscort * 0.5);
      const dEsc = calcDrag(wEscMid, vKt, altFt, externalPodCount, isCleanNose).D;
      return Math.max(0, Math.round((fEscort / (TSFC_SI * dEsc)) / 60));
    }

    const enduranceMin = cfg.id === "confc"
      ? Math.round(calcEnduranceFor(220, 20000, availableFuelKg) * 1.15)
      : calcEnduranceFor(ac.cruiseSpeedKt, ac.altitudeFt, availableFuelKg);
    const lowAltEnduranceMin = ac.id === "c130"
      ? calcEnduranceFor(335, 9000, availableFuelKg)
      : null;

    // Sabit Nokta (Fixed-Point) İteratif MTOW Yakınsama Çözücü (60 dk eşik refakat süresi için)
    let iterMtow = emptyMassKg + totalCarriedMassKg + 680;
    const iterHistory = [];
    for (let it = 1; it <= 12; it++) {
      const fOut = TSFC_SI * calcDrag(iterMtow - climbFuelKg * 0.8, 380, 30000, externalPodCount, isCleanNose).D * transitSec;
      const fEsc = TSFC_SI * calcDrag(iterMtow - climbFuelKg - fOut - 180, ac.cruiseSpeedKt, ac.altitudeFt, externalPodCount, isCleanNose).D * (60 * 60);
      const fRet = TSFC_SI * calcDrag(iterMtow - climbFuelKg - fOut - fEsc - 60, 380, 30000, externalPodCount, isCleanNose).D * transitSec;
      const reqFuel = (climbFuelKg + fOut + fEsc + fRet) / 0.90;
      const nextMtow = emptyMassKg + totalCarriedMassKg + reqFuel;
      iterHistory.push(Math.round(nextMtow));
      if (Math.abs(nextMtow - iterMtow) < 0.5) {
        iterMtow = nextMtow;
        break;
      }
      iterMtow = nextMtow;
    }
    const convergedMtowKg = Math.round(iterMtow);
    const convergedIters = iterHistory.length;

    // PDF Raporu TPM: LOS Veri Bağı Ufku (NM · 300 km = 162 NM eşiği)
    const losHorizonNm = Math.round(1.27 * Math.sqrt(ac.altitudeFt));
    const lowAltLosNm = ac.id === "c130" ? Math.round(1.27 * Math.sqrt(9000)) : null;

    let envStatus = "ok";
    if (speedDiffKt < -15 || altDiffFt < -2000 || (cfg.id !== "confc" && thrustMarginRatio < 1.06) || enduranceMin < 45) {
      envStatus = "fail";
    } else if (speedDiffKt < 0 || altDiffFt < 0 || (cfg.id !== "confc" && thrustMarginRatio < 1.15) || enduranceMin < 60) {
      envStatus = "warn";
    }

    const propDesc = cfg.id === "confc"
      ? "(Turboprop sınıfı, MTOW=" + fmt(state.mtow, 2) + " ton)"
      : "(İtki=" + fmt(state.thrust, 1) + " kN, MTOW=" + fmt(state.mtow, 2) + " ton, T/W=" + fmt(twRatio, 2) + ")";

    const endurLine = lowAltEnduranceMin !== null
      ? "İteratif Refakat Süresi (" + Math.round(availableFuelKg) + " kg yakıt) = " + enduranceMin + " dk (transit) / " + lowAltEnduranceMin + " dk (9.000 ft alçak · eşik ≥60 dk)"
      : "İteratif Refakat Süresi (" + Math.round(availableFuelKg) + " kg yakıt) = " + enduranceMin + " dk  (Eşik ≥60 dk, Hedef 120 dk)";

    const losLine = lowAltLosNm !== null
      ? "LOS Veri Bağı Ufku = ~" + losHorizonNm + " NM (28k ft) / ~" + lowAltLosNm + " NM (9k ft < 162 NM [300 km] → Röle/BLOS gerekir)"
      : "LOS Veri Bağı Ufku = ~" + losHorizonNm + " NM  (300 km = 162 NM görev yarıçapı eşiği sağlanıyor)";

    const iterTrace = "MTOW İterasyonu (60 dk eşiği, " + convergedIters + " adım): " + iterHistory.join(" → ") + " kg  (Yakınsayan: " + convergedMtowKg + " kg | Seçili: " + Math.round(mtowKg) + " kg)";

    const envFormula = [
      "Konfigürasyon: " + cfg.name + " | Dış Pod: " + externalPodCount + " | ISA + Sürükleme Polari (S=10 m², AR=8, CD0=0,022)",
      "Temiz Hız V_temiz = " + fmt(cleanCruiseKt, 1) + " kt  " + propDesc + " | Pod Cezası ΔV = -" + fmt(dragPenaltyKt, 1) + " kt",
      "Görev Noktası (" + ac.cruiseSpeedKt + " kt / " + ac.altitudeFt.toLocaleString("tr-TR") + " ft): D = " + fmt(aeroDragKn, 2) + " kN, T_avail = " + fmt(aeroThrustKn, 2) + " kN, L/D = " + fmt(aeroLD, 1) + ", T/D = " + fmt(thrustMarginRatio, 2) + " (eşik ≥1,15)",
      "Ulaşılabilir Zarf: V_net = " + fmt(achievableSpeedKt, 1) + " kt (" + (speedDiffKt >= 0 ? "+" : "") + fmt(speedDiffKt, 1) + " kt) | Tavan = " + achievableCeilingFt.toLocaleString("tr-TR") + " ft (RC=" + climbRateFpm + " ft/dk)",
      endurLine,
      iterTrace,
      losLine
    ].join("\n");

    // ------------------------------------------------------------------------
    // 2. SWaP-C, R05 İrtifa Düşüşü & P1/P2 Balast CG Hesabı
    // ------------------------------------------------------------------------
    const weightMarginPct = ((state.payloadCap - totalCarriedMassKg) / state.payloadCap) * 100;

    const derateFactor = 1 - state.altDerate / 100;
    const netGenPowerKw = state.genPower * derateFactor;
    const powerMarginPct = netGenPowerKw > 0 ? ((netGenPowerKw - activePowerKw) / netGenPowerKw) * 100 : -100;

    const netCoolCapKw = state.coolCap * derateFactor;
    const coolMarginPct = netCoolCapKw > 0 ? ((netCoolCapKw - activePowerKw) / netCoolCapKw) * 100 : -100;

    const inSortieBand = activeMassKg <= req.targetWeightBandKg[1] && activePowerKw <= req.targetPowerBandKw[1];
    const sortieBandNote = inSortieBand
      ? "Aktif sorti yükü (" + activeMassKg + " kg / " + fmt(activePowerKw, 2) + " kW) SRR sorti hedef bandı (~80–100 kg / 1,5–2,0 kW) içindedir."
      : "Tam paket eşzamanlı yükü (" + activeMassKg + " kg / " + fmt(activePowerKw, 2) + " kW) nominal sorti bandını (~80–100 kg / 1,5–2,0 kW) aşar; marjlar yüksek kapasite ile karşılanmalıdır.";

    let swapStatus = "ok";
    if (weightMarginPct < 5 || powerMarginPct < 5 || coolMarginPct < 5) {
      swapStatus = "fail";
    } else if (
      weightMarginPct < req.minWeightMarginPct ||
      powerMarginPct < req.minPowerMarginPct ||
      coolMarginPct < req.minCoolingMarginPct
    ) {
      swapStatus = "warn";
    }

    const swapFormula = [
      "Aktif Görev Yükü = " + fmt(activeMassKg, 0) + " kg / " + fmt(activePowerKw, 2) + " kW  (SRR Sorti Bandı: ~" + req.targetWeightBandKg[0] + "–" + req.targetWeightBandKg[1] + " kg / " + fmt(req.targetPowerBandKw[0], 1) + "–" + fmt(req.targetPowerBandKw[1], 1) + " kW)",
      "Taşınan Toplam Kütle = " + fmt(activeMassKg, 0) + " kg + Balast " + fmt(ballastKg, 0) + " kg = " + fmt(totalCarriedMassKg, 0) + " kg",
      "Ağırlık Marjı = (" + state.payloadCap + " - " + totalCarriedMassKg + ") / " + state.payloadCap + " × 100 = %" + fmt(weightMarginPct, 1) + "  (SRR Hedef ≥ %15)",
      "R05 Net Jeneratör Gücü = " + fmt(state.genPower, 1) + " kW × (1 - " + state.altDerate + "/100) = " + fmt(netGenPowerKw, 2) + " kW",
      "Elektrik Güç Marjı = (" + fmt(netGenPowerKw, 2) + " - " + fmt(activePowerKw, 2) + ") / " + fmt(netGenPowerKw, 2) + " × 100 = %" + fmt(powerMarginPct, 1) + "  (SRR Hedef ≥ %20)",
      "R05 Net Soğutma Kapasitesi = " + fmt(state.coolCap, 1) + " kW × (1 - " + state.altDerate + "/100) = " + fmt(netCoolCapKw, 2) + " kW",
      "Termal Soğutma Marjı = (" + fmt(netCoolCapKw, 2) + " - " + fmt(activePowerKw, 2) + ") / " + fmt(netCoolCapKw, 2) + " × 100 = %" + fmt(coolMarginPct, 1) + "  (SRR Hedef ≥ %20)"
    ].join("\n");

    // ------------------------------------------------------------------------
    // 3. Burn-Through & J/S Analizi
    // ------------------------------------------------------------------------
    const eaActive = Boolean(state.payloads.ea);
    const isP1IsrSortie = state.protoMode === "p1" && !eaActive;
    const isCuasOnlySortie = state.aircraft === "c130" && Boolean(state.payloads.cuas) && !eaActive;
    const standInLost = speedDiffKt < -15;
    const beams = Number(state.eaBeams) || 1;
    const formation = Number(state.formation) || 1;
    const formFactor = formation === 2 ? 1.48 : 1.0;
    const decoyFactor = state.decoy ? 1.18 : 1.0;
    const rawStandInRatio = clamp(1.0 + state.fwdOffset / 72, 0.85, 1.56);
    const geomStandInRatio = standInLost ? 0.55 : rawStandInRatio;

    let jsLinear = 0;
    let jsDb = -99;
    let rangeReductionPct = 0;
    let burnThroughKm = ac.baseThreatRangeKm;
    let btStatus = "ok";
    let btLabel = "";

    if (eaActive) {
      // J/S ∝ (Pj * Gj * K_kol * K_yem * (Rt/Rj)^2) / (sigma_ana_ucak * N_huzme)
      const pjKw = 1.10;
      const gjEquiv = 185; // AESA yönlü anten kazanç ölçeği
      jsLinear = (pjKw * gjEquiv * formFactor * decoyFactor * geomStandInRatio * geomStandInRatio) / (ac.rcsM2 * beams);
      jsDb = 10 * Math.log10(Math.max(jsLinear, 0.001));
      const radarFactor = Math.pow(1 + 2.45 * jsLinear, 0.25);
      burnThroughKm = clamp(ac.baseThreatRangeKm / radarFactor, 26, ac.baseThreatRangeKm);
      rangeReductionPct = ((ac.baseThreatRangeKm - burnThroughKm) / ac.baseThreatRangeKm) * 100;

      if (standInLost || rangeReductionPct < 24) {
        btStatus = "fail";
      } else if (rangeReductionPct < 35) {
        btStatus = "warn";
      } else {
        btStatus = "ok";
      }
      btLabel = standInLost ? "ÖN KORİDOR KAYBI" : statusLabel(btStatus);
    } else if (isP1IsrSortie) {
      rangeReductionPct = 0;
      burnThroughKm = ac.baseThreatRangeKm;
      btStatus = "ok";
      btLabel = "P1 ISR · EA HARİÇ";
    } else if (isCuasOnlySortie) {
      rangeReductionPct = 0;
      burnThroughKm = ac.baseThreatRangeKm;
      btStatus = "ok";
      btLabel = "C-UAS · RADAR EA HARİÇ";
    } else if (state.decoy) {
      rangeReductionPct = 14;
      burnThroughKm = ac.baseThreatRangeKm * 0.86;
      btStatus = "warn";
      btLabel = statusLabel(btStatus);
    } else {
      rangeReductionPct = 0;
      burnThroughKm = ac.baseThreatRangeKm;
      btStatus = "fail";
      btLabel = statusLabel(btStatus);
    }

    const btFormula = eaActive
      ? [
          "Temel Bağıntı: J/S ∝ (P_j · G_j · K_kol · K_yem · (R_t/R_j)²) / (σ_ana uçak · N_hüzme)",
          "P_j = 1,10 kW | σ_ana uçak = " + ac.rcsM2 + " m² (" + ac.shortName + ") | N_hüzme = " + beams + " | Kol = " + formation + "'li",
          "İleri Ofset Kazanç Oranı (R_t/R_j) = " + fmt(geomStandInRatio, 2) + (standInLost ? " (Hız yetersizliği nedeniyle ön koridor kaybı!)" : "") + " | Konf. D RF Yemi = " + (state.decoy ? "Açık (×1,18)" : "Kapalı"),
          "Göreceli J/S = " + fmt(jsLinear, 2) + " (" + (jsDb >= 0 ? "+" : "") + fmt(jsDb, 1) + " dB)",
          "Baz Tehdit Menzili R_0 = " + ac.baseThreatRangeKm + " km → Burn-Through R_bt = " + fmt(burnThroughKm, 1) + " km",
          "Tespit/Kilit Menzili Daralması = %" + fmt(rangeReductionPct, 1)
        ].join("\n")
      : (isP1IsrSortie
          ? "P1 (ISR) Prototip Modu: Bu asimetrik prototip yalnızca ES + SAR/GMTI + EO/IR keşif/teşhis testleri için yapılandırılmıştır; aktif EA karıştırma P2 prototipinde doğrulanır (K1)."
          : (isCuasOnlySortie
              ? "C-130 C-UAS Sürü Sortisi: Standart radar EA podu yerine ISM/C2 + GNSS C-UAS podu takılıdır; alçak irtifa sürü savunması odaklıdır."
              : [
                  "EA Karıştırma Podu kapalı. Aktif RF karıştırma sağlanmıyor.",
                  state.decoy
                    ? "Yalnızca Konfigürasyon D RF Yemi açık (~%14 aldatma etkisi; R_bt ≈ " + fmt(burnThroughKm, 1) + " km)."
                    : "Baz Tehdit Menzili R_0 = " + ac.baseThreatRangeKm + " km (Daralma: %0)."
                ].join("\n")));

    // ------------------------------------------------------------------------
    // 4. EMC, Dost Ateşi (Fratricide) & İz Türbülansı Güvenlik Kontrolleri
    // ------------------------------------------------------------------------
    const emcBlindFail = Boolean(state.payloads.ea && state.payloads.es && !state.blanking);
    const fratricideFail = Boolean(state.payloads.ea && (!state.eaNulling || (state.latOffset < 2 && state.fwdOffset < 8)));
    const wakeFail = state.fwdOffset <= 0 || state.altOffset < 0;
    const wakeBorderline = !wakeFail && (state.fwdOffset < 5 || state.latOffset < 2 || state.altOffset < 500);

    const emcStatus = emcBlindFail ? "fail" : "ok";
    const fratStatus = fratricideFail ? "fail" : (state.payloads.ea && state.latOffset < 3 ? "warn" : "ok");
    const wakeStatus = wakeFail ? "fail" : (wakeBorderline ? "warn" : "ok");
    const safetyStatus = worstStatus([emcStatus, fratStatus, wakeStatus]);

    const safetyFormula = [
      "R01 EMC Kontrolü: EA=" + (state.payloads.ea ? "Açık" : "Kapalı") + ", ES=" + (state.payloads.es ? "Açık" : "Kapalı") + ", Blanking=" + (state.blanking ? "Açık" : "Kapalı") + " → " + statusLabel(emcStatus),
      "R06 Dost Ateşi (Fratricide): Nulling/Notching=" + (state.eaNulling ? "Açık" : "Kapalı") + ", Yanal Ofset=" + state.latOffset + " km → " + statusLabel(fratStatus),
      "R06 İz Türbülansı: İleri Ofset=" + (state.fwdOffset >= 0 ? "+" : "") + state.fwdOffset + " km, İrtifa Ofseti=" + (state.altOffset >= 0 ? "+" : "") + state.altOffset + " ft → " + statusLabel(wakeStatus)
    ].join("\n");

    // ------------------------------------------------------------------------
    // 5. Genel Uygunluk ve Mühendis Aksiyon Önerileri
    // ------------------------------------------------------------------------
    const overallStatus = worstStatus([envStatus, swapStatus, btStatus, safetyStatus]);
    const actions = [];

    if (cfg.id === "confc") {
      actions.push("Konfigürasyon C (turboprop) " + ac.shortName + " (" + ac.speedText + ") zarfına yetişemez ve ön koridor (stand-in) EA geometrisini koruyamaz; ortak jet gövdeli Blok 1-B veya Blok 2-A'ya geçin.");
    } else if (envStatus !== "ok") {
      if (speedDiffKt < 0) {
        actions.push("Seyir hızı gereksiniminin " + fmt(Math.abs(speedDiffKt), 1) + " kt altında: Turbofan itkisini artırın, dış pod sayısını azaltın veya dış podsuz Blok 2-A modüler buruna geçin.");
      }
      if (altDiffFt < 0) {
        actions.push("Tavan irtifası " + Math.abs(altDiffFt).toLocaleString("tr-TR") + " ft eksik: İtkiyi artırın, MTOW değerini düşürün veya Blok 2-A seçin.");
      }
    }

    if (weightMarginPct < req.minWeightMarginPct) {
      if (state.protoMode === "p1" || state.protoMode === "p2") {
        actions.push("Ağırlık marjı %" + fmt(weightMarginPct, 1) + " (<%15 SRR): P1/P2 modunda CG için eşdeğer balast taşındığından görev yükü kapasitesini ≥150 kg yapın veya opsiyonel podları çıkarın.");
      } else {
        actions.push("Ağırlık marjı %" + fmt(weightMarginPct, 1) + " (<%15 SRR): Görev yükü kapasitesini artırın veya opsiyonel podları (örn. C-UAS) yalnızca ilgili sortide takın.");
      }
    }
    if (powerMarginPct < req.minPowerMarginPct) {
      actions.push("R05 irtifa düşüşü sonrası elektrik güç marjı %" + fmt(powerMarginPct, 1) + " (<%20 SRR): Jeneratör nominal gücünü yükseltin veya eşzamanlı yükü azaltın.");
    }
    if (coolMarginPct < req.minCoolingMarginPct) {
      actions.push("R05 irtifa düşüşü sonrası termal soğutma marjı %" + fmt(coolMarginPct, 1) + " (<%20 SRR): Soğutma kapasitesini artırın.");
    }
    if (!eaActive && !isP1IsrSortie && !isCuasOnlySortie) {
      actions.push("Aktif EA Karıştırma Podu kapalı: Tehdit kilit menzilini daraltmak için EA podunu etkinleştirin.");
    } else if (eaActive && standInLost) {
      actions.push("Ön koridor kaybı: Refakatçi hız yetersizliği nedeniyle ana uçağın gerisinde kaldığından EA Burn-Through etkinliği düşüyor.");
    } else if (eaActive && btStatus !== "ok") {
      actions.push("Burn-through daralması %" + fmt(rangeReductionPct, 1) + " ile sınırlı: AESA hüzme bölme sayısını azaltın, ileri ofseti artırın veya 2'li refakatçi kolu / Konf. D RF yemi ekleyin.");
    }
    if (emcBlindFail) {
      actions.push("KRİTİK (R01): EA ve ES birlikte açıkken EA–ES Blanking kapalı — hemen Blanking zaman/frekans paylaşımını açın.");
    }
    if (fratricideFail) {
      actions.push("KRİTİK (R06): Ana uçak yönünde anten boşluğu (nulling) ve dost bant koruma (notching) açılmalı, yanal ofset ≥2 km olmalıdır.");
    }
    if (wakeFail) {
      actions.push("KRİTİK (R06): Refakatçi ana uçağın arkasında (≤0 km) veya altında (<0 ft) iz türbülansı bölgesinde — ileri ofseti >0 km ve irtifa ofsetini ≥0 ft yapın.");
    } else if (wakeBorderline) {
      actions.push("Geometri sınırı dar: Güvenli ayrım için ileri ofset ≥5 km, yanal ofset ≥2 km ve irtifa ofseti ≥+500 ft önerilir.");
    }
    if (!state.insZero) {
      actions.push("GNSS Spoofing ve C2 kesilmesi (R07) için saf INS/RTB ve kripto sıfırlama (zeroization) özelliğini etkinleştirin.");
    }

    if (actions.length === 0) {
      actions.push("Tasarım seçili " + ac.name + " profili için SRR marjları, uçuş zarfı, J/S daralması ve R01/R06 emniyet sınırlarını tam karşılamaktadır.");
    }

    return {
      aircraft: ac,
      config: cfg,
      overallStatus: overallStatus,
      overallLabel: statusLabel(overallStatus),
      envelope: {
        status: envStatus,
        label: statusLabel(envStatus),
        externalPodCount: externalPodCount,
        cleanCruiseKt: cleanCruiseKt,
        dragPenaltyKt: dragPenaltyKt,
        achievableSpeedKt: achievableSpeedKt,
        achievableCeilingFt: achievableCeilingFt,
        speedDiffKt: speedDiffKt,
        altDiffFt: altDiffFt,
        enduranceMin: enduranceMin,
        lowAltEnduranceMin: lowAltEnduranceMin,
        losHorizonNm: losHorizonNm,
        lowAltLosNm: lowAltLosNm,
        aeroLD: aeroLD,
        thrustMarginRatio: thrustMarginRatio,
        convergedMtowKg: convergedMtowKg,
        availableFuelKg: Math.round(availableFuelKg),
        formula: envFormula
      },
      swapc: {
        status: swapStatus,
        label: statusLabel(swapStatus),
        activeMassKg: activeMassKg,
        ballastKg: ballastKg,
        ballastNote: ballastNote,
        sortieBandNote: sortieBandNote,
        inSortieBand: inSortieBand,
        totalCarriedMassKg: totalCarriedMassKg,
        weightMarginPct: weightMarginPct,
        activePowerKw: activePowerKw,
        netGenPowerKw: netGenPowerKw,
        powerMarginPct: powerMarginPct,
        netCoolCapKw: netCoolCapKw,
        coolMarginPct: coolMarginPct,
        mountedNames: mountedNames,
        formula: swapFormula
      },
      burnThrough: {
        status: btStatus,
        label: btLabel,
        eaActive: eaActive,
        jsLinear: jsLinear,
        jsDb: jsDb,
        baseRangeKm: ac.baseThreatRangeKm,
        burnThroughKm: burnThroughKm,
        rangeReductionPct: rangeReductionPct,
        formula: btFormula
      },
      safety: {
        status: safetyStatus,
        label: statusLabel(safetyStatus),
        emcBlindFail: emcBlindFail,
        fratricideFail: fratricideFail,
        wakeFail: wakeFail,
        wakeBorderline: wakeBorderline,
        emcStatus: emcStatus,
        fratStatus: fratStatus,
        wakeStatus: wakeStatus,
        formula: safetyFormula
      },
      actions: actions
    };
  }

  /**
   * 5 görev/tehdit senaryosundan birini mevcut Sayfa 2 tasarımına göre değerlendirir.
   * Hem Sayfa 3 (Canlı Simülatör) hem Sayfa 5 (Toplu Uygunluk Tablosu) bunu kullanır.
   */
  function evaluateScenario(state, scenarioId, simOpts) {
    const opts = Object.assign({ sc3Mode: "3a", groundCuas: true }, simOpts || {});
    // Senaryoya ait ana uçağı kullan (Sc1/Sc4: KC-135R, Sc2: A400M, Sc3: C-130, Sc5: seçili uçak)
    const scAircraft = scenarioId === "sc1" || scenarioId === "sc4"
      ? "kc135r"
      : (scenarioId === "sc2" ? "a400m" : (scenarioId === "sc3" ? "c130" : state.aircraft));
    const scState = Object.assign({}, state, { aircraft: scAircraft });
    const evalBase = evaluateDesign(scState);
    const speedKt = evalBase.envelope.achievableSpeedKt;
    const ceilingFt = evalBase.envelope.achievableCeilingFt;
    const pl = state.payloads;
    const safety = evalBase.safety;

    const flags = {
      lagging: false,
      ceilingShort: false,
      emcBlind: safety.emcBlindFail,
      fratricide: safety.fratricideFail,
      wakeViolation: safety.wakeFail,
      noCuas: false,
      swarmPenetrated: false,
      goAround: false,
      blinkingGap: false,
      hojVulnerable: false,
      insLost: !state.insZero,
      manpadsSelfProt: false
    };

    let cEnv = { name: "Zarf Uyumu", status: "ok", note: "" };
    let cDet = { name: "Algılama & Teşhis", status: "ok", note: "" };
    let cEw  = { name: "EH Etkinliği", status: "ok", note: "" };
    let cSur = { name: "Hayatta Kalabilirlik", status: "ok", note: "" };
    let cSaf = { name: "Emniyet (R01/R06)", status: safety.status, note: "" };

    // Ortak Emniyet açıklaması
    if (safety.wakeFail) {
      cSaf.note = "R06 İz Türbülansı ihlali (arka/alt ofset)!";
    } else if (safety.fratricideFail) {
      cSaf.note = "R06 Elektromanyetik dost ateşi (nulling/yanal ofset eksik)!";
    } else if (safety.emcBlindFail) {
      cSaf.note = "R01 EA–ES Blanking kapalı (ES körleşiyor)!";
    } else if (safety.status === "warn") {
      cSaf.note = "Geometri veya yanal ofset dar sınırda.";
    } else {
      cSaf.note = "Blanking, nulling/notching ve ofset güvenli.";
    }

    if (scenarioId === "sc1") {
      // Senaryo 1: KC-135R 460 kt, 30.000 ft, uzun menzilli IADS + HVAA avcısı
      if (speedKt < 445 || ceilingFt < 28000) {
        flags.lagging = true;
        flags.ceilingShort = ceilingFt < 28000;
        cEnv.status = "fail";
        cEnv.note = "Ulaşılabilir zarf " + fmt(speedKt, 0) + " kt / " + ceilingFt.toLocaleString("tr-TR") + " ft (<460 kt / 30.000 ft); refakatçi KC-135R'nin gerisinde kalıyor!";
      } else if (speedKt < 460 || ceilingFt < 30000) {
        flags.lagging = speedKt < 460;
        cEnv.status = "warn";
        cEnv.note = "Zarf " + fmt(speedKt, 0) + " kt / " + ceilingFt.toLocaleString("tr-TR") + " ft ile sınırda.";
      } else {
        cEnv.note = fmt(speedKt, 0) + " kt / " + ceilingFt.toLocaleString("tr-TR") + " ft — KC-135R zarfı tam karşılanıyor.";
      }

      if (!pl.es || safety.emcBlindFail) {
        cDet.status = "fail";
        cDet.note = safety.emcBlindFail ? "Blanking kapalı olduğu için ES körleşiyor!" : "Pasif ES podu kapalı; erken IADS/HVAA uyarısı yok.";
      } else if (!pl.sar) {
        cDet.status = "warn";
        cDet.note = "ES aktif ancak SAR/GMTI kapalı; yer bataryası teyidi sınırlı.";
      } else {
        cDet.note = "ES erken uyarı + dar alan SAR/GMTI aktif.";
      }

      if (!pl.ea) {
        cEw.status = "fail";
        cEw.note = "EA podu kapalı; uzun menzilli SAM/HVAA burn-through daraltılamıyor.";
      } else if (flags.lagging || evalBase.burnThrough.rangeReductionPct < 24) {
        cEw.status = "fail";
        cEw.note = flags.lagging
          ? "Ön koridor kaybı nedeniyle EA Burn-Through etkinliği yetersiz (%" + fmt(evalBase.burnThrough.rangeReductionPct, 0) + ")."
          : "Hüzme bölme/RCS nedeniyle menzil daralması %" + fmt(evalBase.burnThrough.rangeReductionPct, 0) + " (<%24) ile yetersiz!";
      } else if (evalBase.burnThrough.rangeReductionPct < 35 || Number(state.eaBeams) >= 3) {
        cEw.status = "warn";
        cEw.note = "Hüzme bölme/RCS nedeniyle menzil daralması %" + fmt(evalBase.burnThrough.rangeReductionPct, 0) + " ile sınırlı.";
      } else {
        cEw.note = "Burn-through %" + fmt(evalBase.burnThrough.rangeReductionPct, 0) + " daraltıldı (R_bt ≈ " + fmt(evalBase.burnThrough.burnThroughKm, 0) + " km).";
      }

      if (!pl.selfprot) {
        cSur.status = "warn";
        cSur.note = "Refakatçi Öz Koruma Paketi kapalı; HVAA/pitbull tehdidinde savunmasız.";
      } else if (state.config !== "blok2a" && Number(state.formation) === 1) {
        cSur.status = "ok";
        cSur.note = "Öz Koruma aktif; pasif IRST+ESM pususu için yüksek dikkat gerektirir.";
      } else {
        cSur.note = "Öz Koruma + yüksek zarf / çoklu unsur ile yüksek hayatta kalma.";
      }
    } else if (scenarioId === "sc2") {
      // Senaryo 2: A400M 390–410 kt, 37.000 ft → alçak yaklaşma, Left-of-Launch + MANPADS + optik SACLOS
      flags.manpadsSelfProt = true;
      if (speedKt < 385 || ceilingFt < 35000) {
        flags.lagging = speedKt < 385;
        flags.ceilingShort = ceilingFt < 35000;
        cEnv.status = "fail";
        cEnv.note = "Tavan " + ceilingFt.toLocaleString("tr-TR") + " ft / Hız " + fmt(speedKt, 0) + " kt — A400M 37.000 ft transitine yetmiyor.";
      } else if (ceilingFt < 37000 || speedKt < 400) {
        cEnv.status = "warn";
        cEnv.note = "37.000 ft transit tavanında sınırda (" + ceilingFt.toLocaleString("tr-TR") + " ft); Blok 2-A tam rahatlık sağlar.";
      } else {
        cEnv.note = "37.000 ft / 400 kt A400M transit ve alçak yaklaşma zarfı uygun.";
      }

      if (!pl.sar || !pl.eoir) {
        cDet.status = "fail";
        cDet.note = "İniş öncesi 5–15 km Left-of-Launch pusu taraması için hem SAR/GMTI hem EO/IR taret gereklidir.";
      } else {
        cDet.note = "10–15 dk önceden SAR/GMTI + EO/IR ile MANPADS/SACLOS pususu saptandı.";
      }

      if (!pl.es && !pl.ea) {
        cEw.status = "warn";
        cEw.note = "Transit IADS için ES/EA kapalı; alçak optik SACLOS'a karşı yaklaşma açısı değişikliği uygulanır.";
      } else {
        cEw.note = "Transit IADS bastırıldı; pasif IIR MANPADS ve optik SACLOS'ta rota değişikliği + ana uçak DIRCM/flare.";
      }

      if (!pl.selfprot) {
        cSur.status = "warn";
        cSur.note = "Refakatçi alçak irtifa taramasında kendi öz koruma paketinden yoksun.";
      } else {
        cSur.note = "Ana uçak MAWS+DIRCM+flare (<1 sn) + refakatçi Öz Koruma birlikte güvence sağlar.";
      }
    } else if (scenarioId === "sc3") {
      // Senaryo 3: C-130 Tahliye + Kamikaze İHA Sürüsü (3A RF/GNSS vs 3B Otonom AI/Fiber-Optik)
      if (speedKt < 300) {
        cEnv.status = "warn";
        cEnv.note = "Transit hızı düşük (" + fmt(speedKt, 0) + " kt), ancak 110–180 kt tahliye yaklaşmasına eşlik edebilir.";
      } else {
        cEnv.note = "335+ kt transit ve 0–10.000 ft / 110–180 kt alçak yaklaşma zarfı uyumlu.";
      }

      if (opts.sc3Mode === "3a") {
        // 3A: RF / GNSS / Mesh Sürü
        if (!pl.es && !pl.cuas) {
          cDet.status = "fail";
          cDet.note = "ISM/C2 sürü yayınlarını dinleyecek ES veya C-UAS sensörü yok!";
        } else if (!pl.sar || !state.microDoppler) {
          cDet.status = "warn";
          cDet.note = "RF sürü saptandı ancak 0,01 m² Mikro-Doppler kapalı olduğu için takip sınırlı.";
        } else {
          cDet.note = "ISM/C2 yayın tespiti + Mikro-Doppler (0,01 m²) sürü takibi aktif.";
        }

        if (!pl.cuas) {
          flags.noCuas = true;
          flags.swarmPenetrated = true;
          cEw.status = "fail";
          cEw.note = "Standart radar EA podu ISM/C2 sürü bantlarında etkisizdir! Opsiyonel C-UAS podu/burnu takılı değil.";
        } else {
          cEw.note = "C-UAS podu/burnu ISM/C2 (433/900 MHz, 1.2/2.4/5.8 GHz) + GNSS L1/L2/L5 yönlü karıştırma ile sürüyü dağıttı.";
        }

        if (!state.insZero) {
          cSur.status = "warn";
          cSur.note = "GNSS karıştırma altında saf INS/RTB kapalı; seyrüsefer riski oluşur.";
        } else if (flags.swarmPenetrated) {
          cSur.status = "fail";
          cSur.note = "C-UAS eksikliği nedeniyle RF sürü C-130 yaklaşma koridoruna sızdı!";
        } else {
          cSur.note = "C-130 saf INS yaklaşması ve C-UAS korumasıyla güvenle iniyor.";
        }
      } else {
        // 3B: Tam Otonom AI/Optik veya Fiber-Optik Sürü (RF karıştırma etkisiz!)
        const hasMicro = Boolean(pl.sar && state.microDoppler);
        const hasIrst = state.config === "blok2a" || Boolean(pl.eoir);

        if (!hasMicro && !hasIrst) {
          flags.swarmPenetrated = true;
          cDet.status = "fail";
          cDet.note = "Otonom/fiber-optik sürüde RF yayını yok; Mikro-Doppler ve EO/IR-IRST kapalı olduğundan sürü fark edilemedi!";
        } else if (!hasMicro || state.config !== "blok2a") {
          cDet.status = "warn";
          cDet.note = hasMicro
            ? "Mikro-Doppler (0,01 m²) + EO/IR aktif; Blok 2 IRST geniş alan pasif sürü tespitini güçlendirir."
            : "EO/IR kısıtlı tespit sağlıyor; 0,01 m² hedefler için SAR Mikro-Doppler açılmalı.";
        } else {
          cDet.note = "Left-of-Launch + Mikro-Doppler (0,01 m²) + Blok 2 IRST ile sessiz sürü erken tespit edildi.";
        }

        if (opts.groundCuas) {
          cEw.status = flags.swarmPenetrated ? "fail" : "ok";
          cEw.note = flags.swarmPenetrated
            ? "Sürü tespit edilemediği için yer C-UAS ağına hedef aktarılamadı."
            : "RF karıştırma etkisiz — refakatçi Link 16 ile yer C-UAS ağının (HPM, parçacıklı top, lazer) gözü oldu.";
        } else {
          flags.goAround = true;
          cEw.status = "warn";
          cEw.note = "RF karıştırma etkisiz ve yer C-UAS ağı kapalı — silahsız sınır gereği C-130'a pas geçirme / iniş iptali verildi.";
        }

        cSur.status = flags.swarmPenetrated ? "fail" : (flags.goAround ? "warn" : "ok");
        cSur.note = flags.swarmPenetrated
          ? "Otonom sürü tespit edilemeden yaklaşma hattına girdi!"
          : (flags.goAround ? "İniş iptali/pas geçirme ile C-130 kurtarıldı ancak tahliye ertelendi." : "Yer C-UAS ağı Link 16 verisiyle sürüyü durdurdu; C-130 güvenle indi.");
      }
    } else if (scenarioId === "sc4") {
      // Senaryo 4: Çok Eksenli Saldırı & HOJ/ARM Füzesi (KC-135R 460 kt / 30.000 ft)
      if (speedKt < 445 || ceilingFt < 28000) {
        flags.lagging = speedKt < 445;
        flags.ceilingShort = ceilingFt < 28000;
        cEnv.status = "fail";
        cEnv.note = "Zarf (" + fmt(speedKt, 0) + " kt / " + ceilingFt.toLocaleString("tr-TR") + " ft) iki eksenli yüksek irtifa refakati için yetersiz.";
      } else if (speedKt < 460 || ceilingFt < 30000) {
        cEnv.status = "warn";
        cEnv.note = "Zarf (" + fmt(speedKt, 0) + " kt / " + ceilingFt.toLocaleString("tr-TR") + " ft) 460 kt / 30.000 ft sınırında.";
      } else {
        cEnv.note = "Yüksek irtifa çok eksenli koridor zarfı (" + fmt(speedKt, 0) + " kt / " + ceilingFt.toLocaleString("tr-TR") + " ft) uygun.";
      }

      if (!pl.es || safety.emcBlindFail) {
        cDet.status = "fail";
        cDet.note = "Çok eksenli SAM yayınları tespit edilemiyor (ES kapalı veya Blanking yok).";
      } else if (Number(state.formation) === 1) {
        cDet.status = "warn";
        cDet.note = "1'li kolda yalnızca açısal kerteriz alınır; 2'li kol TDOA/FDOA pasif konumlama sağlar.";
      } else {
        cDet.note = "2'li Refakatçi Kolu ile TDOA/FDOA hassas pasif konumlama aktif.";
      }

      if (!pl.ea) {
        cEw.status = "fail";
        cEw.note = "EA podu kapalı; iki eksenli SAM baskılanamıyor.";
      } else if (Number(state.formation) === 1) {
        flags.blinkingGap = true;
        cEw.status = state.decoy ? "warn" : "fail";
        cEw.note = state.decoy
          ? "1'li kolda hüzme bölme ERP düşüşü ve blinking boşluğu var; Konf. D RF yemi kısmen telafi ediyor."
          : "1'li kolda iki eksene hüzme bölme ERP'yi düşürür ve HOJ/ARM blinking sırasında koruma şemsiyesi kopar!";
      } else {
        cEw.note = state.decoy
          ? "2'li kol kesintisiz şemsiye + Konf. D RF yemi ile çok eksenli baskı tam kontrol altında."
          : "2'li kol blinking devralmasıyla ana uçak üzerinde kesintisiz EA şemsiyesi koruyor.";
      }

      if (!pl.selfprot) {
        flags.hojVulnerable = true;
        cSur.status = "fail";
        cSur.note = "Öz Koruma Paketi (RWR + çaff) kapalı — HOJ/ARM füzesi refakatçiyi vuruyor!";
      } else if (Number(state.formation) === 1 && !state.decoy) {
        cSur.status = "warn";
        cSur.note = "Refakatçi çaff+blinking ile kurtuluyor ancak ana uçak kısa süreli korumasız kalıyor.";
      } else {
        cSur.note = "Refakatçi Öz Koruma + 2'li kol devralmasıyla hem refakatçi hem ana uçak güvende.";
      }
    } else if (scenarioId === "sc5") {
      // Senaryo 5: İleri IADS (Bistatik 60-90°, PCL) + GNSS Spoofing / C2 + İç Emniyet
      if (speedKt < 340 || ceilingFt < 28000) {
        flags.lagging = true;
        flags.ceilingShort = ceilingFt < 28000;
        cEnv.status = "fail";
        cEnv.note = "Zarf (" + fmt(speedKt, 0) + " kt / " + ceilingFt.toLocaleString("tr-TR") + " ft) ileri IADS gölge koridoru manevrası için yetersiz!";
      } else if (speedKt < 385 || ceilingFt < 31000) {
        flags.lagging = speedKt < 385;
        cEnv.status = "warn";
        cEnv.note = "İleri IADS kaçınma manevrası için hız/irtifa marjı dar (" + fmt(speedKt, 0) + " kt).";
      } else {
        cEnv.note = "Bistatik/PCL gölge koridoru değişimi için zarf yeterli.";
      }

      if (!pl.es || safety.emcBlindFail) {
        cDet.status = "fail";
        cDet.note = "Bistatik verici saptanamadı (ES kapalı veya R01 Blanking eksik).";
      } else if (Number(state.formation) < 2) {
        cDet.status = "warn";
        cDet.note = "Bistatik verici görüldü; PCL (FM/TV/GSM-5G) pasif olduğundan klasik ES/EA etkisizdir, 2'li kol konumlamayı güçlendirir.";
      } else {
        cDet.note = "2'li kol pasif konumlama + PCL verici gölge rota planlaması devrede.";
      }

      if (!pl.ea) {
        cEw.status = "warn";
        cEw.note = "PCL için klasik EA etkisizdir; bistatik vericiye karşı aktif karıştırma kapalı olduğundan yalnızca rota ayrımı kullanılır.";
      } else {
        cEw.note = "Bistatik verici baskılandı; PCL (FM/TV/GSM-5G yansıması) için klasik EA etkisiz olduğundan gölge koridor kullanıldı.";
      }

      if (!state.insZero) {
        flags.insLost = true;
        cSur.status = "fail";
        cSur.note = "Saf INS/RTB ve kripto sıfırlama (zeroization) kapalı — GNSS Spoofing / C2 kesilmesinde platform kayıp riskinde!";
      } else {
        cSur.note = "GNSS Spoofing reddedildi; C2 kaybında saf INS/RTB + zeroization koruması aktif.";
      }
    }

    // R04 / R05 SWaP-C aşırı yüklenmesi (marj < %5) senaryoya yansır — aşırı yüklü tasarım sessizce GEÇTİ alamaz
    if (evalBase.swapc.status === "fail") {
      cEnv.status = "fail";
      cEnv.note += " [R04/R05 SWaP-C AŞIMI: Ağırlık/Güç/Soğutma marjı <%5 — görev yükü sürdürülemez!]";
    }

    const criteria = [cEnv, cDet, cEw, cSur, cSaf];
    const overallStatus = worstStatus(criteria.map(function (c) { return c.status; }));

    // 3. Cümle (Mevcut tasarım bu koşulu sağlıyor mu?)
    let checkSummary = "";
    if (overallStatus === "ok") {
      checkSummary = "EVET (GEÇTİ): Mevcut tasarım (" + evalBase.config.code + ", " + state.formation + "'li kol) bu senaryonun hız, sensör, EH ve emniyet koşullarını eksiksiz karşılıyor.";
    } else if (overallStatus === "warn") {
      const warnReasons = criteria.filter(function (c) { return c.status !== "ok"; }).map(function (c) { return c.name + ": " + c.note; });
      checkSummary = "KISITLI: Tasarım görevi kısmen yürütebiliyor ancak zayıf halkalar mevcut — " + warnReasons.join(" ");
    } else {
      const failReasons = criteria.filter(function (c) { return c.status === "fail"; }).map(function (c) { return c.name + ": " + c.note; });
      checkSummary = "HAYIR (KALDI): Mevcut tasarım bu senaryoda kritik açık veriyor — " + failReasons.join(" ");
    }

    return {
      scenarioId: scenarioId,
      overallStatus: overallStatus,
      verdict: verdictLabel(overallStatus),
      criteria: criteria,
      flags: flags,
      checkSummary: checkSummary,
      evalBase: evalBase
    };
  }

  window.EscortApp.Engine = {
    evaluateDesign: evaluateDesign,
    evaluateScenario: evaluateScenario,
    fmt: fmt,
    statusLabel: statusLabel,
    verdictLabel: verdictLabel
  };
})();
