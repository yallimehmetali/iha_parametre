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
    // 1. İteratif Uçuş Fiziği Çözücü (Tam ISA + Sıkıştırılabilir KCAS→TAS +
    //    Sürükleme Polari + Sürekli Tropopoz İtkisi + Breguet Yakınsama)
    //    Tüm sabitler DATA.model merkezinden okunur (gizli sabit yok)
    // ------------------------------------------------------------------------
    const M_CFG = DATA.model;
    const G = 9.80665;
    const RHO0 = 1.225;
    const P0 = 101325;
    const A0 = 340.294;
    const S_WING = M_CFG.wingAreaM2;
    const AR_WING = M_CFG.aspectRatio;
    const OSWALD_E = M_CFG.oswaldE;
    const CL_MAX = M_CFG.clMax;
    const TSFC_SI = M_CFG.tsfcPerHour / (3600 * G); // kg / (s * N)
    const TROP_FT = M_CFG.tropopauseFt;

    function isaAt(altFt) {
      const hm = Math.max(0, altFt) * 0.3048;
      if (hm <= 11000) {
        const T = 288.15 - 0.0065 * hm;
        const P = P0 * Math.pow(T / 288.15, 5.25588);
        const rho = RHO0 * Math.pow(T / 288.15, 4.25588);
        return { T: T, P: P, rho: rho, sigma: rho / RHO0, a: Math.sqrt(1.4 * 287.05 * T) };
      }
      const T = 216.65;
      const expTerm = Math.exp(-(hm - 11000) / 6341.62);
      const P = 22632.06 * expTerm;
      const rho = 0.363918 * expTerm;
      return { T: T, P: P, rho: rho, sigma: rho / RHO0, a: Math.sqrt(1.4 * 287.05 * T) };
    }

    const SIGMA_TROP = isaAt(TROP_FT).sigma;

    // Sıkıştırılabilir KCAS → TAS (kt) ve Mach dönüşümü
    function kcasToTas(kcas, altFt) {
      const atm = isaAt(altFt);
      const vCasMs = kcas * 0.514444;
      const qc = P0 * (Math.pow(1 + 0.2 * Math.pow(vCasMs / A0, 2), 3.5) - 1);
      const M = Math.sqrt(5 * (Math.pow(qc / atm.P + 1, 2 / 7) - 1));
      return { tasKt: (M * atm.a) / 0.514444, mach: M };
    }

    function calcDrag(massKg, vKt, altFt, extPods, isCleanNose) {
      const atm = isaAt(altFt);
      const vMs = Math.max(40, vKt * 0.514444);
      const M = vMs / atm.a;
      const q = 0.5 * atm.rho * vMs * vMs;
      const cd0 = M_CFG.cd0Clean + (isCleanNose ? 0 : extPods * M_CFG.podDeltaCd0);
      const cdWave = M > M_CFG.waveDragMdd ? M_CFG.waveDragK * Math.pow(M - M_CFG.waveDragMdd, 3.0) : 0;
      const CL = (massKg * G) / (q * S_WING);
      const CDi = (CL * CL) / (Math.PI * AR_WING * OSWALD_E);
      const CD = cd0 + cdWave + CDi;
      return { D: q * S_WING * CD, CL: CL, CD: CD, LD: CL / CD, M: M };
    }

    // Sürekli tropopoz itki modeli (36.089 ft'te sıfır basamak sıçraması)
    function calcJetThrustN(t0Kn, vKt, altFt) {
      const atm = isaAt(altFt);
      const M = (vKt * 0.514444) / atm.a;
      const machFactor = Math.max(M_CFG.machThrustFloor, 1.0 - M_CFG.machThrustSlope * M);
      if (altFt <= TROP_FT) {
        return M_CFG.contThrustRatio * t0Kn * 1000 * Math.pow(atm.sigma, M_CFG.lapseExpTroposphere) * machFactor;
      }
      const tTrop = M_CFG.contThrustRatio * t0Kn * 1000 * Math.pow(SIGMA_TROP, M_CFG.lapseExpTroposphere) * machFactor;
      return tTrop * (atm.sigma / SIGMA_TROP);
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

    // Tanker için Blok 1 (275 KCAS / 25.000 ft → ~397,7 kt TAS) vs Blok 2 (460 kt / 30.000 ft)
    let missionSpeedKt = ac.cruiseSpeedKt;
    let missionAltFt = ac.altitudeFt;
    let profileLabel = ac.shortName + " (" + ac.cruiseSpeedKt + " kt / " + ac.altitudeFt.toLocaleString("tr-TR") + " ft)";
    if (ac.id === "kc135r" && cfg.id !== "blok2a") {
      const conv = kcasToTas(ac.blok1RefuelKcas || 275, ac.blok1RefuelAltFt || 25000);
      missionSpeedKt = conv.tasKt;
      missionAltFt = ac.blok1RefuelAltFt || 25000;
      profileLabel = "KC-135R Blok 1 İkmal Penceresi (275 KCAS = " + fmt(missionSpeedKt, 1) + " kt TAS / 25.000 ft)";
    } else if (ac.id === "kc135r" && cfg.id === "blok2a") {
      profileLabel = "KC-135R Blok 2 Transit (460 kt TAS / 30.000 ft)";
    }

    const speedAllowanceFactor = M_CFG.speedAllowanceFactor;
    const effectiveMissionSpeedKt = missionSpeedKt * speedAllowanceFactor;
    const missionAtm = isaAt(missionAltFt);
    const missionMach = (missionSpeedKt * 0.514444) / missionAtm.a;

    // Stall hızı (KEAS), tanker 275 KCAS (25.000 ft'te sıkıştırılabilir ~266,2 KEAS) ve aktif görev hızı kontrol marjı
    const stallSpeedKeas = Math.sqrt((2 * mtowKg * G) / (RHO0 * S_WING * CL_MAX)) / 0.514444;
    const refuelConv = kcasToTas(275, 25000);
    const refuelEasKt = refuelConv.tasKt * Math.sqrt(isaAt(25000).sigma);
    const refuelControlRatio = refuelEasKt / Math.max(1, stallSpeedKeas);
    const missionEasKt = missionSpeedKt * Math.sqrt(missionAtm.sigma);
    const missionControlRatio = missionEasKt / Math.max(1, stallSpeedKeas);

    let cleanCruiseKt = 0;
    let dragPenaltyKt = 0;
    let achievableSpeedKt = 0;
    let achievableCeilingFt = 0;
    let speedBoundPrefix = "";
    let ceilingBoundPrefix = "";
    let ceilingRefKt = 400;
    let aeroDragKn = 0;
    let aeroThrustKn = 0;
    let aeroLD = 0;
    let thrustMarginRatio = 0;
    let climbRateFpm = 0;

    if (cfg.id === "confc") {
      cleanCruiseKt = 245 - (state.mtow - 1.5) * 18;
      dragPenaltyKt = externalPodCount * podPenalty;
      achievableSpeedKt = clamp(cleanCruiseKt - dragPenaltyKt, 175, 275);
      achievableCeilingFt = Math.round(clamp(27500 - externalPodCount * 800 - (state.mtow - 1.5) * 1800, 20000, 28500));
      ceilingRefKt = Math.round(achievableSpeedKt);
      const dRef = calcDrag(mtowKg, effectiveMissionSpeedKt, Math.min(missionAltFt, achievableCeilingFt), externalPodCount, false);
      aeroDragKn = dRef.D / 1000;
      thrustMarginRatio = clamp((achievableSpeedKt / Math.max(1, effectiveMissionSpeedKt)), 0.45, 0.90);
      aeroThrustKn = aeroDragKn * thrustMarginRatio;
      aeroLD = dRef.LD;
      climbRateFpm = 0;
    } else {
      const V_LO = 260, V_HI = 560;
      function solveMaxSpeedKt(pods, cleanFlag) {
        const dLo = calcDrag(mtowKg, V_LO, missionAltFt, pods, cleanFlag).D;
        if (calcJetThrustN(state.thrust, V_LO, missionAltFt) < dLo) return { v: V_LO, bound: "< " };
        const dHi = calcDrag(mtowKg, V_HI, missionAltFt, pods, cleanFlag).D;
        if (calcJetThrustN(state.thrust, V_HI, missionAltFt) >= dHi) return { v: V_HI, bound: "≥ " };
        let lo = V_LO, hi = V_HI;
        for (let b = 0; b < 20; b++) {
          const mid = 0.5 * (lo + hi);
          const d = calcDrag(mtowKg, mid, missionAltFt, pods, cleanFlag).D;
          const t = calcJetThrustN(state.thrust, mid, missionAltFt);
          if (t >= d) lo = mid; else hi = mid;
        }
        return { v: lo, bound: "" };
      }

      const cleanRes = solveMaxSpeedKt(0, true);
      const netRes = isCleanNose ? cleanRes : solveMaxSpeedKt(externalPodCount, false);
      cleanCruiseKt = cleanRes.v;
      achievableSpeedKt = netRes.v;
      speedBoundPrefix = netRes.bound;
      dragPenaltyKt = Math.max(0, cleanCruiseKt - achievableSpeedKt);

      const C_LO = 22000, C_HI = 46000;
      const ceilTestKt = Math.min(400, achievableSpeedKt);
      ceilingRefKt = Math.round(ceilTestKt);
      function rcAt(altFt) {
        const d = calcDrag(mtowKg, ceilTestKt, altFt, externalPodCount, isCleanNose).D;
        const t = calcJetThrustN(state.thrust, ceilTestKt, altFt);
        return ((t - d) * (ceilTestKt * 0.514444) / (mtowKg * G)) * 196.85;
      }
      if (rcAt(C_LO) < M_CFG.serviceCeilingRcFpm) {
        achievableCeilingFt = C_LO;
        ceilingBoundPrefix = "< ";
      } else if (rcAt(C_HI) >= M_CFG.serviceCeilingRcFpm) {
        achievableCeilingFt = C_HI;
        ceilingBoundPrefix = "≥ ";
      } else {
        let cLo = C_LO, cHi = C_HI;
        for (let c = 0; c < 20; c++) {
          const midFt = 0.5 * (cLo + cHi);
          if (rcAt(midFt) >= M_CFG.serviceCeilingRcFpm) cLo = midFt; else cHi = midFt;
        }
        achievableCeilingFt = Math.round(cLo / 50) * 50;
      }

      const dOp = calcDrag(mtowKg, effectiveMissionSpeedKt, missionAltFt, externalPodCount, isCleanNose);
      const tOp = calcJetThrustN(state.thrust, effectiveMissionSpeedKt, missionAltFt);
      aeroDragKn = dOp.D / 1000;
      aeroThrustKn = tOp / 1000;
      aeroLD = dOp.LD;
      thrustMarginRatio = tOp / Math.max(100, dOp.D);
      climbRateFpm = Math.round(((tOp - dOp.D) * (effectiveMissionSpeedKt * 0.514444) / (mtowKg * G)) * 196.85);
    }

    // Ulaşılabilir seyir hızına karşılık gelen gerçek Mach sayısı (görev irtifasında)
    const achievableMach = (achievableSpeedKt * 0.514444) / missionAtm.a;

    const speedDiffKt = achievableSpeedKt - missionSpeedKt;
    const altDiffFt = achievableCeilingFt - missionAltFt;

    const emptyMassKg = cfg.id === "confc" ? M_CFG.emptyMassTurbopropKg : M_CFG.emptyMassJetKg;
    const availableFuelKg = mtowKg - emptyMassKg - totalCarriedMassKg;
    const fuelInfeasible = availableFuelKg <= 0;
    const transitSec = (M_CFG.transitDistKm * 1000) / (M_CFG.transitSpeedKt * 0.514444);
    const climbFuelKg = M_CFG.climbFuelRefKg * (Math.max(M_CFG.transitAltFt, missionAltFt) / M_CFG.climbFuelRefAltFt);
    const usableRatio = 1 - M_CFG.fuelReserveRatio;

    function calcEnduranceFor(vKt, altFt, fuelBudgetKg) {
      if (fuelBudgetKg <= 0) return 0;
      const vEsc = vKt * speedAllowanceFactor;
      let w = mtowKg - climbFuelKg;
      let fOut = 0;
      for (let i = 0; i < 4; i++) {
        const dt = transitSec / 4;
        const df = TSFC_SI * calcDrag(w, M_CFG.transitSpeedKt, M_CFG.transitAltFt, externalPodCount, isCleanNose).D * dt;
        w -= df;
        fOut += df;
      }
      const usableFuel = fuelBudgetKg * usableRatio;
      const wRetMid = Math.max(emptyMassKg + totalCarriedMassKg + M_CFG.returnMidReserveFloorKg, mtowKg - usableFuel + M_CFG.returnMidFuelOffsetKg);
      const fRet = TSFC_SI * calcDrag(wRetMid, M_CFG.transitSpeedKt, M_CFG.transitAltFt, externalPodCount, isCleanNose).D * transitSec;
      const fEscort = Math.max(0, usableFuel - climbFuelKg - fOut - fRet);
      const wEscMid = Math.max(emptyMassKg + totalCarriedMassKg + M_CFG.escortMidFloorKg, w - fEscort * 0.5);
      const dEsc = calcDrag(wEscMid, vEsc, altFt, externalPodCount, isCleanNose).D;
      return Math.max(0, Math.round((fEscort / (TSFC_SI * dEsc)) / 60));
    }

    const enduranceMin = fuelInfeasible
      ? 0
      : (cfg.id === "confc"
          ? Math.round(calcEnduranceFor(220, 20000, availableFuelKg) * 1.15)
          : calcEnduranceFor(missionSpeedKt, missionAltFt, availableFuelKg));
    const lowAltEnduranceMin = ac.id === "c130"
      ? (fuelInfeasible ? 0 : calcEnduranceFor(ac.lowAltSpeedKt || 335, ac.lowAltFt || 9000, availableFuelKg))
      : null;

    const critSpeedKt = ac.id === "c130" ? (ac.lowAltSpeedKt || 335) : missionSpeedKt;
    const critAltFt = ac.id === "c130" ? (ac.lowAltFt || 9000) : missionAltFt;
    const critClimbFuelKg = M_CFG.climbFuelRefKg * (Math.max(M_CFG.transitAltFt, critAltFt) / M_CFG.climbFuelRefAltFt);
    let iterMtow = emptyMassKg + totalCarriedMassKg + M_CFG.iterInitFuelKg;
    const iterHistory = [];
    for (let it = 1; it <= 12; it++) {
      const fOut = TSFC_SI * calcDrag(iterMtow - critClimbFuelKg * 0.8, M_CFG.transitSpeedKt, M_CFG.transitAltFt, externalPodCount, isCleanNose).D * transitSec;
      const fEsc = TSFC_SI * calcDrag(iterMtow - critClimbFuelKg - fOut - M_CFG.iterEscortMidFuelKg, critSpeedKt * speedAllowanceFactor, critAltFt, externalPodCount, isCleanNose).D * (M_CFG.enduranceThresholdMin * 60);
      const fRet = TSFC_SI * calcDrag(iterMtow - critClimbFuelKg - fOut - fEsc - M_CFG.iterReturnMidFuelKg, M_CFG.transitSpeedKt, M_CFG.transitAltFt, externalPodCount, isCleanNose).D * transitSec;
      const reqFuel = (critClimbFuelKg + fOut + fEsc + fRet) / usableRatio;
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

    const losHorizonNm = Math.round(M_CFG.losFactor * Math.sqrt(missionAltFt));
    const lowAltLosNm = ac.id === "c130" ? Math.round(M_CFG.losFactor * Math.sqrt(ac.lowAltFt || 9000)) : null;
    const escAltForLos = Math.max(1500, Math.min(achievableCeilingFt, missionAltFt + state.altOffset));
    const airToAirLosNm = Math.round(M_CFG.losFactor * (Math.sqrt(missionAltFt) + Math.sqrt(escAltForLos)));
    const airToAirLosBounded = ceilingBoundPrefix === "< " && (missionAltFt + state.altOffset) >= achievableCeilingFt;

    const bindingEnduranceMin = lowAltEnduranceMin !== null ? Math.min(enduranceMin, lowAltEnduranceMin) : enduranceMin;

    let envStatus = "ok";
    if (fuelInfeasible || speedDiffKt < M_CFG.speedFailDeltaKt || altDiffFt < M_CFG.altFailDeltaFt || (cfg.id !== "confc" && thrustMarginRatio < M_CFG.tdFail) || bindingEnduranceMin < M_CFG.enduranceFailMin) {
      envStatus = "fail";
    } else if (speedDiffKt < 0 || altDiffFt < 0 || (cfg.id !== "confc" && thrustMarginRatio < M_CFG.tdThreshold) || bindingEnduranceMin < M_CFG.enduranceThresholdMin) {
      envStatus = "warn";
    }

    const propDesc = cfg.id === "confc"
      ? "(Tahmini · Turboprop Referans, MTOW=" + fmt(state.mtow, 2) + " ton)"
      : "(İtki=" + fmt(state.thrust, 1) + " kN, MTOW=" + fmt(state.mtow, 2) + " ton, T/W=" + fmt(twRatio, 2) + ", Görev M=" + fmt(missionMach, 3) + ", Azami M=" + fmt(achievableMach, 3) + ")";

    const endurLine = fuelInfeasible
      ? "UYGULANAMAZ: Kullanılabilir yakıt " + Math.round(availableFuelKg) + " kg (≤0) — MTOW boş gövde (" + emptyMassKg + " kg) + yük (" + totalCarriedMassKg + " kg) toplamını karşılamıyor!"
      : (cfg.id === "confc"
          ? "Tahmini Turboprop Refakat Süresi (Referans; jet Breguet hesabı uygulanmaz) = ~" + enduranceMin + " dk"
          : (lowAltEnduranceMin !== null
              ? "İteratif Refakat Süresi (" + Math.round(availableFuelKg) + " kg yakıt, %5 hız payı) = " + enduranceMin + " dk (28k ft) / " + lowAltEnduranceMin + " dk (9k ft alçak · eşik ≥" + M_CFG.enduranceThresholdMin + " dk)"
              : "İteratif Refakat Süresi (" + Math.round(availableFuelKg) + " kg yakıt, %5 hız payı) = " + enduranceMin + " dk  (Eşik ≥" + M_CFG.enduranceThresholdMin + " dk, Hedef 120 dk)"));

    const airToAirTxt = airToAirLosBounded
      ? "< ~" + airToAirLosNm + " NM (tavan < " + achievableCeilingFt.toLocaleString("tr-TR") + " ft sınırında, üst sınır)"
      : "~" + airToAirLosNm + " NM";
    const losLine = lowAltLosNm !== null
      ? "LOS Ufku (" + fmt(M_CFG.losFactor, 2) + "·√h): Yer–Hava ~" + losHorizonNm + " NM (28k ft) / ~" + lowAltLosNm + " NM (9k ft < " + M_CFG.losThresholdNm + " NM → Röle/BLOS) | Hava–Hava " + airToAirTxt
      : "LOS Ufku (" + fmt(M_CFG.losFactor, 2) + "·√h): Yer–Hava ~" + losHorizonNm + " NM (eşik " + M_CFG.losThresholdNm + " NM / " + M_CFG.transitDistKm + " km) | Hava–Hava " + airToAirTxt;

    const iterTrace = cfg.id === "confc"
      ? "MTOW İterasyonu: Turboprop/pervaneli sınıf için jet iterasyonu uygulanmaz (Referans tahmini)."
      : "MTOW İterasyonu (" + M_CFG.enduranceThresholdMin + " dk, bağlayıcı " + critSpeedKt.toFixed(0) + " kt / " + critAltFt.toLocaleString("tr-TR") + " ft, " + convergedIters + " adım): " + iterHistory.join(" → ") + " kg (Seçili: " + Math.round(mtowKg) + " kg)";

    const podDragTxt = (externalPodCount === 0 || dragPenaltyKt < 0.05)
      ? "Pod Cezası ΔV = 0,0 kt (dış pod yok)"
      : "Pod Cezası ΔV = -" + fmt(dragPenaltyKt, 1) + " kt";
    const stallMarginLine = ac.id === "kc135r"
      ? "Stall & İkmal Marjı: V_s = " + fmt(stallSpeedKeas, 1) + " KEAS → 275 KCAS (" + fmt(refuelEasKt, 1) + " KEAS) ≈ " + fmt(refuelControlRatio, 2) + "·V_s (eşik ≥1,3·V_s)"
      : "Stall & Görev Hızı Marjı: V_s = " + fmt(stallSpeedKeas, 1) + " KEAS → Görev Hızı (" + fmt(missionEasKt, 1) + " KEAS) ≈ " + fmt(missionControlRatio, 2) + "·V_s (eşik ≥1,3·V_s)";

    const envFormula = [
      "Aktif Profil: " + profileLabel + " | Konfigürasyon: " + cfg.name + " (" + externalPodCount + " dış pod)",
      "Model Sabitleri (DATA.model): S=" + fmt(S_WING, 0) + " m², AR=" + AR_WING + ", e=" + fmt(OSWALD_E, 2) + ", CD0=" + fmt(M_CFG.cd0Clean, 3) + ", Δf_pod=" + fmt(M_CFG.podDeltaCd0 * S_WING, 2) + " m²/pod, CLmax=" + fmt(CL_MAX, 1) + ", %" + Math.round(M_CFG.contThrustRatio * 100) + " sürekli itki, TSFC=" + fmt(M_CFG.tsfcPerHour, 2) + " 1/sa, " + M_CFG.transitDistKm + "+" + M_CFG.transitDistKm + " km (" + M_CFG.transitSpeedKt + " kt/" + (M_CFG.transitAltFt / 1000) + "k ft), %" + Math.round(M_CFG.fuelReserveRatio * 100) + " rezerv",
      "Temiz Hız V_temiz = " + fmt(cleanCruiseKt, 1) + " kt  " + propDesc + " | " + podDragTxt,
      stallMarginLine,
      cfg.id === "confc"
        ? "Görev Noktası (Tahmini · Turboprop): Jet T/D hesabı uygulanmaz; hız açığı nedeniyle jet tanker/nakliye zarfına yetişemez."
        : "Görev Noktası (+%5 pay = " + fmt(effectiveMissionSpeedKt, 1) + " kt): D = " + fmt(aeroDragKn, 2) + " kN, T_avail = " + fmt(aeroThrustKn, 2) + " kN, L/D = " + fmt(aeroLD, 1) + ", T/D = " + fmt(thrustMarginRatio, 2) + " (eşik ≥" + fmt(M_CFG.tdThreshold, 2) + ")",
      "Ulaşılabilir Zarf: V_net = " + speedBoundPrefix + fmt(achievableSpeedKt, 1) + " kt (M " + fmt(achievableMach, 2) + ", " + (speedDiffKt >= 0 ? "+" : "") + fmt(speedDiffKt, 1) + " kt) | Tavan (@ " + ceilingRefKt + " kt, ≥300 ft/dk) = " + ceilingBoundPrefix + achievableCeilingFt.toLocaleString("tr-TR") + " ft (Görev RC=" + climbRateFpm + " ft/dk)",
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
      if (fuelInfeasible) {
        actions.push("KRİTİK (Yakıt): Kullanılabilir yakıt " + Math.round(availableFuelKg) + " kg (≤0) — MTOW değerini artırın (hedef ~" + convergedMtowKg + " kg) veya görev yükünü azaltın.");
      } else if (bindingEnduranceMin < M_CFG.enduranceThresholdMin) {
        actions.push("Refakat süresi " + bindingEnduranceMin + " dk (<" + M_CFG.enduranceThresholdMin + " dk eşiği): 60 dk refakat için MTOW değerini ~" + convergedMtowKg + " kg seviyesine çıkarın veya sürüklemeyi azaltın.");
      }
      if (thrustMarginRatio < M_CFG.tdThreshold) {
        actions.push("İtki marjı T/D = " + fmt(thrustMarginRatio, 2) + " (<" + fmt(M_CFG.tdThreshold, 2) + " eşiği): Turbofan itkisini 11–12 kN bandına çıkarın veya dış pod sürüklemesini azaltın.");
      }
      if (speedDiffKt < 0) {
        const spdMissPrefix = speedBoundPrefix === "< " ? "en az " : "";
        actions.push("Seyir hızı gereksiniminin " + spdMissPrefix + fmt(Math.abs(speedDiffKt), 1) + " kt altında: Turbofan itkisini artırın, dış pod sayısını azaltın veya dış podsuz Blok 2-A modüler buruna geçin.");
      }
      if (altDiffFt < 0) {
        const altMissPrefix = ceilingBoundPrefix === "< " ? "en az " : "";
        actions.push("Tavan irtifası " + altMissPrefix + Math.abs(altDiffFt).toLocaleString("tr-TR") + " ft eksik: İtkiyi artırın, MTOW değerini düşürün veya Blok 2-A seçin.");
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
        speedBoundPrefix: speedBoundPrefix,
        ceilingBoundPrefix: ceilingBoundPrefix,
        ceilingRefKt: ceilingRefKt,
        isEstimated: cfg.id === "confc",
        missionSpeedKt: missionSpeedKt,
        missionAltFt: missionAltFt,
        stallSpeedKeas: stallSpeedKeas,
        refuelEasKt: refuelEasKt,
        refuelControlRatio: refuelControlRatio,
        missionMach: missionMach,
        achievableMach: achievableMach,
        fuelInfeasible: fuelInfeasible,
        speedDiffKt: speedDiffKt,
        altDiffFt: altDiffFt,
        enduranceMin: enduranceMin,
        lowAltEnduranceMin: lowAltEnduranceMin,
        losHorizonNm: losHorizonNm,
        lowAltLosNm: lowAltLosNm,
        airToAirLosNm: airToAirLosNm,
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

    const M_CFG = window.EscortApp.DATA.model;
    const SC_TH = M_CFG.scenarioThresholds;
    const reqSpd = evalBase.envelope.missionSpeedKt;
    const reqAlt = evalBase.envelope.missionAltFt;
    const spdTxt = (evalBase.envelope.speedBoundPrefix || "") + fmt(speedKt, 0) + " kt";
    const ceilTxt = (evalBase.envelope.ceilingBoundPrefix || "") + ceilingFt.toLocaleString("tr-TR") + " ft";
    const spdFailMargin = Math.abs(M_CFG.speedFailDeltaKt);
    const altFailMargin = Math.abs(M_CFG.altFailDeltaFt);

    if (scenarioId === "sc1") {
      // Senaryo 1: KC-135R (Blok 1: 275 KCAS / 25k ft; Blok 2: 460 kt / 30k ft) — eşikler profilden türetilir
      if (speedKt < reqSpd - spdFailMargin || ceilingFt < reqAlt - altFailMargin) {
        flags.lagging = true;
        flags.ceilingShort = ceilingFt < reqAlt - altFailMargin;
        cEnv.status = "fail";
        cEnv.note = "Ulaşılabilir zarf " + spdTxt + " / " + ceilTxt + " (<" + fmt(reqSpd, 0) + " kt / " + reqAlt.toLocaleString("tr-TR") + " ft); refakatçi KC-135R'nin gerisinde kalıyor!";
      } else if (speedKt < reqSpd || ceilingFt < reqAlt || evalBase.envelope.status === "warn") {
        flags.lagging = speedKt < reqSpd;
        cEnv.status = "warn";
        cEnv.note = "Zarf " + spdTxt + " / " + ceilTxt + " (T/D=" + fmt(evalBase.envelope.thrustMarginRatio, 2) + ") ile sınırda.";
      } else {
        cEnv.note = spdTxt + " / " + ceilTxt + " — KC-135R profili (" + fmt(reqSpd, 0) + " kt / " + reqAlt.toLocaleString("tr-TR") + " ft) tam karşılanıyor.";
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
      } else if (flags.lagging || evalBase.burnThrough.rangeReductionPct < SC_TH.sc1RangeRedFailPct) {
        cEw.status = "fail";
        cEw.note = flags.lagging
          ? "Ön koridor kaybı nedeniyle EA Burn-Through etkinliği yetersiz (%" + fmt(evalBase.burnThrough.rangeReductionPct, 0) + ")."
          : "Hüzme bölme/RCS nedeniyle menzil daralması %" + fmt(evalBase.burnThrough.rangeReductionPct, 0) + " (<%" + SC_TH.sc1RangeRedFailPct + ") ile yetersiz!";
      } else if (evalBase.burnThrough.rangeReductionPct < SC_TH.sc1RangeRedWarnPct || Number(state.eaBeams) >= 3) {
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
      if (speedKt < SC_TH.sc2FailSpeedKt || ceilingFt < SC_TH.sc2FailAltFt) {
        flags.lagging = speedKt < SC_TH.sc2FailSpeedKt;
        flags.ceilingShort = ceilingFt < SC_TH.sc2FailAltFt;
        cEnv.status = "fail";
        cEnv.note = "Tavan " + ceilTxt + " / Hız " + spdTxt + " — A400M 37.000 ft transitine yetmiyor.";
      } else if (ceilingFt < SC_TH.sc2WarnAltFt || speedKt < SC_TH.sc2WarnSpeedKt) {
        cEnv.status = "warn";
        cEnv.note = "37.000 ft transit tavanında sınırda (" + ceilTxt + "); Blok 2-A tam rahatlık sağlar.";
      } else {
        cEnv.note = "37.000 ft / 400 kt A400M transit ve alçak yaklaşma zarfı uygun (" + spdTxt + " / " + ceilTxt + ").";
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
      if (speedKt < SC_TH.sc3WarnSpeedKt) {
        cEnv.status = "warn";
        cEnv.note = "Transit hızı düşük (" + spdTxt + "), ancak 110–180 kt tahliye yaklaşmasına eşlik edebilir.";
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
      // Senaryo 4: Çok Eksenli Saldırı & HOJ/ARM Füzesi (KC-135R profilinden türetilen eşikler)
      if (speedKt < reqSpd - spdFailMargin || ceilingFt < reqAlt - altFailMargin) {
        flags.lagging = speedKt < reqSpd - spdFailMargin;
        flags.ceilingShort = ceilingFt < reqAlt - altFailMargin;
        cEnv.status = "fail";
        cEnv.note = "Zarf (" + spdTxt + " / " + ceilTxt + ") iki eksenli yüksek irtifa refakati için yetersiz.";
      } else if (speedKt < reqSpd || ceilingFt < reqAlt) {
        cEnv.status = "warn";
        cEnv.note = "Zarf (" + spdTxt + " / " + ceilTxt + ") " + fmt(reqSpd, 0) + " kt / " + reqAlt.toLocaleString("tr-TR") + " ft sınırında.";
      } else {
        cEnv.note = "Yüksek irtifa çok eksenli koridor zarfı (" + spdTxt + " / " + ceilTxt + ") uygun.";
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
      if (speedKt < SC_TH.sc5FailSpeedKt || ceilingFt < SC_TH.sc5FailAltFt) {
        flags.lagging = true;
        flags.ceilingShort = ceilingFt < SC_TH.sc5FailAltFt;
        cEnv.status = "fail";
        cEnv.note = "Zarf (" + spdTxt + " / " + ceilTxt + ") ileri IADS gölge koridoru manevrası için yetersiz!";
      } else if (speedKt < SC_TH.sc5WarnSpeedKt || ceilingFt < SC_TH.sc5WarnAltFt) {
        flags.lagging = speedKt < SC_TH.sc5WarnSpeedKt;
        cEnv.status = "warn";
        cEnv.note = "İleri IADS kaçınma manevrası için hız/irtifa marjı dar (" + spdTxt + " / " + ceilTxt + ").";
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

    // Yakıt ve refakat süresi (≤0 kg veya <45 dk) senaryoya yansır — yakıtsız/0 dk tasarım GEÇTİ alamaz
    const scBindEnd = evalBase.envelope.lowAltEnduranceMin !== null
      ? Math.min(evalBase.envelope.enduranceMin, evalBase.envelope.lowAltEnduranceMin)
      : evalBase.envelope.enduranceMin;
    if (evalBase.envelope.fuelInfeasible || (!evalBase.envelope.isEstimated && scBindEnd < M_CFG.enduranceFailMin)) {
      cEnv.status = "fail";
      cEnv.note += evalBase.envelope.fuelInfeasible
        ? " [YAKIT YETERSİZ: Kullanılabilir yakıt ≤ 0 kg — platform uçuşa elverişsiz!]"
        : " [REFAKAT SÜRESİ YETERSİZ: " + scBindEnd + " dk (<" + M_CFG.enduranceFailMin + " dk eşiği) — 60 dk görev için MTOW artırılmalı!]";
    } else if (!evalBase.envelope.isEstimated && scBindEnd < M_CFG.enduranceThresholdMin && cEnv.status === "ok") {
      cEnv.status = "warn";
      cEnv.note += " [Refakat süresi " + scBindEnd + " dk (<" + M_CFG.enduranceThresholdMin + " dk eşiği) ile sınırda.]";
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
