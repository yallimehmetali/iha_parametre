/* ==========================================================================
   simulation.js — Çift Görünümlü HTML5 Canvas Görev & Tehdit Simülatörü
   Üst Canvas: 2B Taktik Üstten Görünüş | Alt Canvas: Dikey İrtifa Profili
   ========================================================================== */

(function () {
  "use strict";

  window.EscortApp = window.EscortApp || {};

  function getPalette() {
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    if (dark) {
      return {
        bg: "#0a1019",
        grid: "#18263a",
        gridText: "#7b93b0",
        text: "#e6eef8",
        subtext: "#9ab0c9",
        mainAc: "#38bdf8",
        escort: "#22c55e",
        escort2: "#2dd4bf",
        decoy: "#f59e0b",
        threat: "#ef4444",
        threatFill: "rgba(239, 68, 68, 0.14)",
        burnFill: "rgba(239, 68, 68, 0.24)",
        jamFill: "rgba(56, 189, 248, 0.18)",
        jamStroke: "#38bdf8",
        nullFill: "rgba(10, 16, 25, 0.85)",
        esArc: "rgba(52, 211, 120, 0.55)",
        sarCone: "rgba(245, 179, 66, 0.22)",
        sarStroke: "#f5b342",
        link16: "#38bdf8",
        ok: "#34d378",
        warn: "#f5b342",
        fail: "#f87171",
        wakeFill: "rgba(239, 68, 68, 0.22)",
        lowBand: "rgba(245, 158, 11, 0.12)",
        highBand: "rgba(239, 68, 68, 0.08)",
        runway: "#475569"
      };
    }
    return {
      bg: "#f8fafd",
      grid: "#dde6f2",
      gridText: "#5a6f88",
      text: "#0f1b2d",
      subtext: "#425770",
      mainAc: "#0f4c81",
      escort: "#146c3a",
      escort2: "#0d7477",
      decoy: "#b45309",
      threat: "#b42318",
      threatFill: "rgba(180, 35, 24, 0.09)",
      burnFill: "rgba(180, 35, 24, 0.18)",
      jamFill: "rgba(15, 76, 129, 0.15)",
      jamStroke: "#0f4c81",
      nullFill: "rgba(248, 250, 253, 0.88)",
      esArc: "rgba(20, 108, 58, 0.45)",
      sarCone: "rgba(180, 83, 9, 0.17)",
      sarStroke: "#b45309",
      link16: "#0f4c81",
      ok: "#146c3a",
      warn: "#9a5508",
      fail: "#b42318",
      wakeFill: "rgba(180, 35, 24, 0.16)",
      lowBand: "rgba(180, 83, 9, 0.09)",
      highBand: "rgba(180, 35, 24, 0.06)",
      runway: "#64748b"
    };
  }

  function setupHiDPI(canvas, logicalW, logicalH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== logicalW * dpr || canvas.height !== logicalH * dpr) {
      canvas.width = logicalW * dpr;
      canvas.height = logicalH * dpr;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function drawAircraftIcon(ctx, x, y, angleRad, size, color, type) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angleRad);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;

    if (type === "main") {
      // Büyük gövdeli tanker/nakliye silueti
      ctx.beginPath();
      ctx.moveTo(size * 1.1, 0);
      ctx.lineTo(size * 0.2, -size * 0.18);
      ctx.lineTo(-size * 0.25, -size * 0.95);
      ctx.lineTo(-size * 0.45, -size * 0.95);
      ctx.lineTo(-size * 0.22, -size * 0.16);
      ctx.lineTo(-size * 0.85, -size * 0.14);
      ctx.lineTo(-size * 1.05, -size * 0.45);
      ctx.lineTo(-size * 1.15, -size * 0.45);
      ctx.lineTo(-size * 1.0, 0);
      ctx.lineTo(-size * 1.15, size * 0.45);
      ctx.lineTo(-size * 1.05, size * 0.45);
      ctx.lineTo(-size * 0.85, size * 0.14);
      ctx.lineTo(-size * 0.22, size * 0.16);
      ctx.lineTo(-size * 0.45, size * 0.95);
      ctx.lineTo(-size * 0.25, size * 0.95);
      ctx.lineTo(size * 0.2, size * 0.18);
      ctx.closePath();
      ctx.fill();
    } else if (type === "fighter") {
      // Savaş uçağı / HVAA avcısı (ok kanat)
      ctx.beginPath();
      ctx.moveTo(size * 1.1, 0);
      ctx.lineTo(-size * 0.6, -size * 0.75);
      ctx.lineTo(-size * 0.35, 0);
      ctx.lineTo(-size * 0.6, size * 0.75);
      ctx.closePath();
      ctx.fill();
    } else {
      // Jet refakatçi İHA (ince yüksek hızlı gövde)
      ctx.beginPath();
      ctx.moveTo(size * 1.05, 0);
      ctx.lineTo(size * 0.1, -size * 0.16);
      ctx.lineTo(-size * 0.3, -size * 0.85);
      ctx.lineTo(-size * 0.48, -size * 0.85);
      ctx.lineTo(-size * 0.35, -size * 0.14);
      ctx.lineTo(-size * 0.9, -size * 0.32);
      ctx.lineTo(-size * 0.95, 0);
      ctx.lineTo(-size * 0.9, size * 0.32);
      ctx.lineTo(-size * 0.35, size * 0.14);
      ctx.lineTo(-size * 0.48, size * 0.85);
      ctx.lineTo(-size * 0.3, size * 0.85);
      ctx.lineTo(size * 0.1, size * 0.16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBadge(ctx, x, y, text, bgColor, textColor) {
    ctx.save();
    ctx.font = "700 10.5px ui-monospace, Consolas, monospace";
    const w = ctx.measureText(text).width + 12;
    const h = 18;
    const bx = Math.max(6, Math.min(894 - w, x - w / 2));
    const by = Math.max(6, Math.min(410 - h, y - h / 2));
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, h, 4);
    ctx.fill();
    ctx.fillStyle = textColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, bx + w / 2, by + h / 2 + 0.5);
    ctx.restore();
  }

  function drawLink16(ctx, x1, y1, x2, y2, progress, color, label) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -progress * 90;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Hareketli veri paketi noktası
    const t = (progress * 3.5) % 1;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, 3.5, 0, Math.PI * 2);
    ctx.fill();

    if (label) {
      ctx.font = "600 10px ui-monospace, Consolas, monospace";
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.fillText(label, (x1 + x2) / 2, (y1 + y2) / 2 - 8);
    }
    ctx.restore();
  }

  function drawRadarSite(ctx, x, y, baseR, btR, pal, label, eaActive) {
    ctx.save();
    // Baz tespit menzili (dış kesikli)
    ctx.beginPath();
    ctx.arc(x, y, baseR, 0, Math.PI * 2);
    ctx.fillStyle = pal.threatFill;
    ctx.fill();
    ctx.strokeStyle = pal.threat;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Burn-through sınırı (iç kırmızı)
    if (eaActive && btR < baseR - 4) {
      ctx.beginPath();
      ctx.arc(x, y, btR, 0, Math.PI * 2);
      ctx.fillStyle = pal.burnFill;
      ctx.fill();
      ctx.strokeStyle = pal.threat;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = "700 9.5px ui-monospace, Consolas, monospace";
      ctx.fillStyle = pal.threat;
      ctx.textAlign = "center";
      ctx.fillText("BURN-THROUGH", x, y + btR - 8);
    }

    // Radar ikonu (üçgen)
    ctx.fillStyle = pal.threat;
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x + 8, y + 6);
    ctx.lineTo(x - 8, y + 6);
    ctx.closePath();
    ctx.fill();

    ctx.font = "700 10.5px Segoe UI, sans-serif";
    ctx.fillStyle = pal.threat;
    ctx.textAlign = "center";
    ctx.fillText(label, x, y + 19);
    ctx.restore();
  }

  function drawJammingCone(ctx, sx, sy, tx, ty, spreadRad, len, pal, isFratricide) {
    ctx.save();
    const ang = Math.atan2(ty - sy, tx - sx);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.arc(sx, sy, len, ang - spreadRad, ang + spreadRad);
    ctx.closePath();
    ctx.fillStyle = isFratricide ? "rgba(239, 68, 68, 0.26)" : pal.jamFill;
    ctx.fill();
    ctx.strokeStyle = isFratricide ? pal.fail : pal.jamStroke;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  }

  function drawNullingWedge(ctx, sx, sy, mx, my, pal) {
    ctx.save();
    const ang = Math.atan2(my - sy, mx - sx);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.arc(sx, sy, 58, ang - 0.28, ang + 0.28);
    ctx.closePath();
    ctx.fillStyle = pal.nullFill;
    ctx.fill();
    ctx.strokeStyle = pal.ok;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    const lx = sx + Math.cos(ang) * 44;
    const ly = sy + Math.sin(ang) * 44;
    ctx.font = "700 9px ui-monospace, Consolas, monospace";
    ctx.fillStyle = pal.ok;
    ctx.textAlign = "center";
    ctx.fillText("NULLING", lx, ly + 3);
    ctx.restore();
  }

  /**
   * 2B Üstten Taktik Görünüş Çizimi
   */
  function drawTacticalCanvas(canvas, state, simState, scEval) {
    const W = 900;
    const H = 430;
    const ctx = setupHiDPI(canvas, W, H);
    const pal = getPalette();
    const p = simState.progress / 100; // 0..1
    const phaseIdx = Math.min(4, Math.floor(p * 5));
    const scId = simState.scenarioId;
    const flags = scEval.flags;
    const evalBase = scEval.evalBase;
    const pl = state.payloads;

    // Arka plan & taktik ızgara
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let gx = 60; gx < W; gx += 60) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, H);
      ctx.stroke();
    }
    for (let gy = 54; gy < H; gy += 54) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(W, gy);
      ctx.stroke();
    }

    // Ölçek çubuğu
    ctx.fillStyle = pal.gridText;
    ctx.font = "600 10px ui-monospace, Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText("KUZEY ↑   |   DOĞU →", 14, 18);

    // Ana uçak temel yörüngesi
    let mainX = 135 + p * 310;
    let mainY = 235;
    let mainAngle = 0;

    // Kaçış veya pas geçirme manevrası (Faz 4-5)
    if (p > 0.62) {
      const turnT = (p - 0.62) / 0.38;
      if (scId === "sc1" || scId === "sc4") {
        mainY = 235 + turnT * 68;
        mainAngle = 0.24 * turnT;
      } else if (scId === "sc2") {
        mainY = 235 - turnT * 45;
        mainAngle = -0.18 * turnT;
      } else if (scId === "sc3" && flags.goAround) {
        mainY = 235 - turnT * 95;
        mainX = 135 + 0.62 * 310 - turnT * 60;
        mainAngle = -0.75 * turnT;
      } else if (scId === "sc5") {
        mainY = 235 + turnT * 58;
        mainAngle = 0.2 * turnT;
      }
    }

    // Refakatçi konumu (Sayfa 2 ofset değerlerini doğrudan yansıtır)
    const fwdPx = flags.lagging ? -46 - p * 45 : state.fwdOffset * 3.1;
    const latPx = Math.max(0, state.latOffset) * 3.6;

    let esc1X = mainX + fwdPx;
    let esc1Y = mainY - Math.max(12, latPx);
    let esc1Angle = mainAngle;

    // Senaryo 4: HOJ/ARM kaçınma manevrası (Faz 3-4)
    const blinkingActive = scId === "sc4" && p > 0.52 && p < 0.84;
    if (blinkingActive) {
      const ev = Math.sin(((p - 0.52) / 0.32) * Math.PI);
      esc1Y -= ev * 46;
      esc1Angle = -0.45 * ev;
    }

    // Senaryo 5: INS kapalıysa GNSS spoofing sapması
    if (scId === "sc5" && flags.insLost && p > 0.45) {
      const drift = (p - 0.45) / 0.55;
      esc1Y -= drift * 92;
      esc1X -= drift * 35;
      esc1Angle = -0.65;
    }

    // 2'li kol ikinci refakatçi
    const hasSecond = Number(state.formation) === 2;
    const esc2X = mainX + (flags.lagging ? -52 - p * 45 : state.fwdOffset * 2.8);
    const esc2Y = mainY + Math.max(24, latPx + 14);

    // ------------------------------------------------------------------------
    // SENARYO ÖZGÜ TEHDİT SAHNELERİ
    // ------------------------------------------------------------------------
    const redRatio = Math.max(0.38, 1 - evalBase.burnThrough.rangeReductionPct / 100);
    const eaLiveNow = pl.ea && p >= 0.42 && !(blinkingActive && !hasSecond);

    if (scId === "sc1") {
      // Uzun menzilli çok bantlı IADS SAM
      const samX = 720;
      const samY = 175;
      drawRadarSite(ctx, samX, samY, 175, 175 * redRatio, pal, "Çok Bantlı IADS SAM", eaLiveNow);

      // HVAA Avcısı (200-300+ km)
      const hvaaX = 835 - p * 185;
      const hvaaY = 325 - p * 45;
      drawAircraftIcon(ctx, hvaaX, hvaaY, Math.PI + 0.2, 13, pal.threat, "fighter");
      ctx.font = "700 10px Segoe UI, sans-serif";
      ctx.fillStyle = pal.threat;
      ctx.textAlign = "center";
      ctx.fillText("HVAA Avcısı (IRST+ESM / Pitbull)", hvaaX - 10, hvaaY + 22);

      // Geç açılan aktif arayıcı (pitbull) füzesi
      if (p > 0.55) {
        const mT = (p - 0.55) / 0.45;
        const mx = hvaaX + (mainX - hvaaX) * Math.min(0.82, mT * 0.95);
        const my = hvaaY + (mainY - hvaaY) * Math.min(0.82, mT * 0.95);
        ctx.strokeStyle = pal.threat;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(hvaaX, hvaaY);
        ctx.lineTo(mx, my);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = pal.threat;
        ctx.beginPath();
        ctx.arc(mx, my, 4, 0, Math.PI * 2);
        ctx.fill();
        if (mT > 0.5) {
          drawBadge(ctx, mx, my - 14, "PITBULL · ANA UÇAK RWR/ÇAFF (<1 sn)", pal.fail, "#ffffff");
        }
      }

      if (eaLiveNow) {
        drawJammingCone(ctx, esc1X, esc1Y, samX, samY, 0.24, 290, pal, false);
        if (hasSecond) drawJammingCone(ctx, esc2X, esc2Y, hvaaX, hvaaY, 0.2, 260, pal, false);
      }
    } else if (scId === "sc2") {
      // İleri Meydan Pisti & 5–15 km Left-of-Launch Halkası
      const rwX = 720;
      const rwY = 235;
      ctx.save();
      ctx.fillStyle = pal.runway;
      ctx.fillRect(rwX - 42, rwY - 7, 84, 14);
      ctx.strokeStyle = "#ffffff";
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(rwX - 36, rwY);
      ctx.lineTo(rwX + 36, rwY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = "700 10.5px Segoe UI, sans-serif";
      ctx.fillStyle = pal.text;
      ctx.textAlign = "center";
      ctx.fillText("İLERİ MEYDAN PİSTİ", rwX, rwY + 24);

      // 5–15 km pusu tarama halkası
      ctx.beginPath();
      ctx.arc(rwX, rwY, 108, 0, Math.PI * 2);
      ctx.strokeStyle = pal.warn;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = pal.warn;
      ctx.font = "600 9.5px ui-monospace, Consolas, monospace";
      ctx.fillText("5–15 km Left-of-Launch Pusu Halkası", rwX, rwY - 114);
      ctx.restore();

      // MANPADS & Optik SACLOS mevzisi
      const ambX = 635;
      const ambY = 295;
      ctx.fillStyle = pal.threat;
      ctx.beginPath();
      ctx.arc(ambX, ambY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "700 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("MANPADS (IIR) + Optik SACLOS", ambX, ambY + 18);

      // 3-8 sn MANPADS fırlatması -> Ana uçak MAWS + DIRCM + Flare
      if (p > 0.62) {
        const mT = Math.min(1, (p - 0.62) / 0.25);
        const mx = ambX + (mainX - ambX) * mT * 0.72;
        const my = ambY + (mainY - ambY) * mT * 0.72;
        ctx.strokeStyle = pal.threat;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ambX, ambY);
        ctx.lineTo(mx, my);
        ctx.stroke();
        drawBadge(ctx, mainX, mainY + 26, "ANA UÇAK: MAWS + DIRCM + FLARE (<1 sn)", pal.ok, "#ffffff");
      }

      // Transit IADS kenarda
      drawRadarSite(ctx, 510, 92, 95, 95 * redRatio, pal, "Transit IADS", eaLiveNow);
      if (eaLiveNow) {
        drawJammingCone(ctx, esc1X, esc1Y, 510, 92, 0.22, 180, pal, false);
      }
    } else if (scId === "sc3") {
      // C-130 Tahliye Pisti + 8 Kamikaze İHA Sürüsü
      const rwX = 760;
      const rwY = 235;
      ctx.fillStyle = pal.runway;
      ctx.fillRect(rwX - 38, rwY - 7, 76, 14);
      ctx.font = "700 10px Segoe UI, sans-serif";
      ctx.fillStyle = pal.text;
      ctx.textAlign = "center";
      ctx.fillText("TAHLİYE MEYDANI", rwX, rwY + 24);

      // Yer C-UAS Ağı (3B modunda açıksa)
      if (simState.sc3Mode === "3b" && simState.groundCuas) {
        ctx.fillStyle = pal.ok;
        ctx.fillRect(rwX - 60, rwY - 62, 14, 14);
        ctx.font = "700 9.5px ui-monospace, Consolas, monospace";
        ctx.fillText("YER C-UAS AĞI (HPM/Lazer)", rwX - 50, rwY - 70);
        if (p > 0.45 && !flags.swarmPenetrated) {
          drawLink16(ctx, esc1X, esc1Y, rwX - 53, rwY - 55, p, pal.ok, "Link 16 Hedefleme");
        }
      }

      // 8 Kamikaze / FPV sürü elemanı
      for (let i = 0; i < 8; i++) {
        const angleOff = (i - 3.5) * 0.22;
        const startX = 685 + Math.cos(angleOff) * 35;
        const startY = 160 + i * 22;
        let dx = startX - p * 340;
        let dy = startY + (mainY - startY) * p * 0.65;

        let neutralized = false;
        if (simState.sc3Mode === "3a" && !flags.noCuas && p > 0.55) {
          // C-UAS podu sürüyü dağıtır
          const drop = (p - 0.55) / 0.45;
          dy += (i % 2 === 0 ? -1 : 1) * drop * 95;
          dx += drop * 85;
          neutralized = true;
        } else if (simState.sc3Mode === "3b" && simState.groundCuas && !flags.swarmPenetrated && p > 0.62) {
          neutralized = true;
        }

        ctx.fillStyle = neutralized ? pal.subtext : pal.threat;
        ctx.beginPath();
        ctx.arc(dx, dy, 4, 0, Math.PI * 2);
        ctx.fill();
        if (neutralized) {
          ctx.strokeStyle = pal.ok;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(dx - 4, dy - 4);
          ctx.lineTo(dx + 4, dy + 4);
          ctx.stroke();
        }
      }

      // C-UAS yönlü karıştırma konisi (3A ve C-UAS açıksa)
      if (simState.sc3Mode === "3a" && pl.cuas && p > 0.4) {
        drawJammingCone(ctx, esc1X, esc1Y, 560, 225, 0.34, 210, pal, false);
        drawBadge(ctx, esc1X + 95, esc1Y - 12, "C-UAS ISM/C2 + GNSS KARIŞTIRMA", pal.ok, "#ffffff");
      } else if (simState.sc3Mode === "3a" && !pl.cuas && p > 0.45) {
        drawBadge(ctx, 520, 145, "C-UAS PODU EKSİK — STANDART EA ETKİSİZ!", pal.fail, "#ffffff");
      } else if (simState.sc3Mode === "3b" && flags.goAround && p > 0.58) {
        drawBadge(ctx, mainX, mainY - 26, "SİLAHSIZ SINIR: PAS GEÇİRME / İNİŞ İPTALİ", pal.warn, "#ffffff");
      }
    } else if (scId === "sc4") {
      // İki eksenli SAM (Kuzey ve Güney)
      const nSamX = 680, nSamY = 105;
      const sSamX = 700, sSamY = 340;
      const effRed = hasSecond ? redRatio : Math.min(0.88, redRatio + 0.16);

      drawRadarSite(ctx, nSamX, nSamY, 138, 138 * effRed, pal, "Kuzey SAM (Eksen 1)", eaLiveNow);
      drawRadarSite(ctx, sSamX, sSamY, 138, 138 * effRed, pal, "Güney SAM (Eksen 2)", pl.ea && p >= 0.42);

      // HOJ/ARM Füzesi (Refakatçi #1'e kilitli)
      if (p > 0.35) {
        const hT = Math.min(1, (p - 0.35) / 0.48);
        const hx = nSamX + (esc1X - nSamX) * hT;
        const hy = nSamY + (esc1Y - nSamY) * hT;
        ctx.strokeStyle = pal.fail;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(nSamX, nSamY);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        ctx.fillStyle = pal.fail;
        ctx.beginPath();
        ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "700 9.5px ui-monospace, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("HOJ/ARM", hx, hy - 10);
      }

      if (blinkingActive) {
        if (pl.selfprot) {
          drawBadge(ctx, esc1X, esc1Y - 24, "BLINKING + ÇAFF KAÇINMA", pal.warn, "#ffffff");
        } else {
          drawBadge(ctx, esc1X, esc1Y - 24, "ÖZ KORUMA YOK — HOJ VURUŞU!", pal.fail, "#ffffff");
        }
        if (!hasSecond) {
          drawBadge(ctx, mainX + 40, mainY - 30, "1'Lİ KOL: PERDELEME BOŞLUĞU!", pal.fail, "#ffffff");
        }
      }

      if (pl.ea && p >= 0.42) {
        if (!blinkingActive) {
          drawJammingCone(ctx, esc1X, esc1Y, nSamX, nSamY, 0.2, 230, pal, false);
        }
        if (hasSecond) {
          drawJammingCone(ctx, esc2X, esc2Y, sSamX, sSamY, 0.22, 250, pal, false);
          if (blinkingActive) {
            drawJammingCone(ctx, esc2X, esc2Y, nSamX, nSamY, 0.18, 270, pal, false);
            drawBadge(ctx, esc2X, esc2Y + 24, "2'Lİ KOL KESİNTİSİZ DEVRALMA", pal.ok, "#ffffff");
          }
        }
      }
    } else if (scId === "sc5") {
      // Bistatik 60–90° SAM + PCL (FM/TV/GSM-5G)
      const txX = 670, txY = 100;
      const rxX = 760, rxY = 335;
      drawRadarSite(ctx, txX, txY, 130, 130 * redRatio, pal, "Bistatik Verici (Tx)", eaLiveNow);

      // Gizli Bistatik Alıcı (60–90° çapraz)
      ctx.strokeStyle = pal.warn;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(txX, txY);
      ctx.lineTo(mainX + 120, mainY);
      ctx.lineTo(rxX, rxY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = pal.warn;
      ctx.beginPath();
      ctx.arc(rxX, rxY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "700 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Gizli Bistatik Alıcı (60–90°)", rxX - 10, rxY + 19);

      // Pasif Radar (PCL — FM/TV/GSM-5G Kuleleri)
      const pclX = 520, pclY = 355;
      ctx.strokeStyle = pal.subtext;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pclX, pclY + 8);
      ctx.lineTo(pclX, pclY - 12);
      ctx.moveTo(pclX - 7, pclY - 6);
      ctx.lineTo(pclX + 7, pclY - 6);
      ctx.stroke();
      ctx.font = "700 9.5px ui-monospace, Consolas, monospace";
      ctx.fillStyle = pal.warn;
      ctx.fillText("PCL (FM/TV/GSM-5G · ES/EA Etkisiz)", pclX, pclY + 22);

      // GNSS Spoofing & C2 Kesilmesi
      if (p > 0.38) {
        drawBadge(
          ctx,
          360,
          44,
          flags.insLost
            ? "GNSS SPOOFING / C2 KESİLDİ — SAF INS/RTB KAPALI!"
            : "GNSS SPOOFING REDDEDİLDİ — SAF INS/RTB + ZEROIZATION AKTİF",
          flags.insLost ? pal.fail : pal.ok,
          "#ffffff"
        );
      }
      if (eaLiveNow) {
        drawJammingCone(ctx, esc1X, esc1Y, txX, txY, 0.2, 230, pal, false);
      }
    }

    // ------------------------------------------------------------------------
    // SENSÖR YAYLARI, KONİLER, RF YEMİ & EMNİYET UYARILARI
    // ------------------------------------------------------------------------
    // Pasif ES Dinleme Yayları
    if (pl.es && !flags.emcBlind && p >= 0.04) {
      ctx.save();
      ctx.strokeStyle = pal.esArc;
      ctx.lineWidth = 1.4;
      for (let r = 0; r < 3; r++) {
        const rad = 26 + ((p * 140 + r * 32) % 92);
        ctx.beginPath();
        ctx.arc(esc1X, esc1Y, rad, -0.75, 0.75);
        ctx.stroke();
      }
      ctx.restore();
    }

    // SAR/GMTI + EO/IR Dar Alan Tarama Konisi (Faz 2-3)
    if ((pl.sar || pl.eoir) && p >= 0.18 && p <= 0.72) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(esc1X, esc1Y);
      ctx.arc(esc1X, esc1Y, 135, -0.24, 0.24);
      ctx.closePath();
      ctx.fillStyle = pal.sarCone;
      ctx.fill();
      ctx.strokeStyle = pal.sarStroke;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }

    // Nulling Boşluğu vs R06 Fratricide Dost Ateşi
    if (pl.ea && p >= 0.42) {
      if (flags.fratricide) {
        drawJammingCone(ctx, esc1X, esc1Y, mainX, mainY, 0.28, Math.hypot(mainX - esc1X, mainY - esc1Y) + 20, pal, true);
        drawBadge(ctx, (esc1X + mainX) / 2, (esc1Y + mainY) / 2, "R06 DOST ATEŞİ (FRATRICIDE)!", pal.fail, "#ffffff");
      } else {
        drawNullingWedge(ctx, esc1X, esc1Y, mainX, mainY, pal);
      }
    }

    // R01 EMC Körleşme
    if (flags.emcBlind && p >= 0.35) {
      drawBadge(ctx, esc1X, esc1Y - 26, "R01 EMC KÖRLEŞME (BLANKING KAPALI)!", pal.fail, "#ffffff");
    }

    // Konfigürasyon D — Harcanabilir RF Yemi
    if (state.decoy) {
      const decX = mainX + 145 + p * 95;
      const decY = mainY - 82 + Math.sin(p * 6) * 14;
      drawAircraftIcon(ctx, decX, decY, 0, 7, pal.decoy, "escort");
      ctx.font = "700 9.5px ui-monospace, Consolas, monospace";
      ctx.fillStyle = pal.decoy;
      ctx.textAlign = "center";
      ctx.fillText("Konf. D RF Yemi", decX, decY - 12);
    }

    // Link 16 Ortak Resim (COP) Bağı
    if (p >= 0.1) {
      drawLink16(ctx, esc1X, esc1Y, mainX, mainY, p, pal.link16, "Link 16 COP");
      if (hasSecond) {
        drawLink16(ctx, esc1X, esc1Y, esc2X, esc2Y, p, pal.escort2, "TDOA/FDOA");
      }
    }

    // Ana Uçak Öz Koruma Halkası (<1 sn) & İkonu
    ctx.save();
    ctx.beginPath();
    ctx.arc(mainX, mainY, 26, 0, Math.PI * 2);
    ctx.strokeStyle = pal.mainAc;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    drawAircraftIcon(ctx, mainX, mainY, mainAngle, 15, pal.mainAc, "main");
    ctx.font = "700 10.5px Segoe UI, sans-serif";
    ctx.fillStyle = pal.mainAc;
    ctx.textAlign = "center";
    ctx.fillText(evalBase.aircraft.shortName + " (Ana Uçak)", mainX, mainY - 22);

    // Refakatçi #1 İkonu
    drawAircraftIcon(ctx, esc1X, esc1Y, esc1Angle, 11, pal.escort, "escort");
    ctx.font = "700 10px Segoe UI, sans-serif";
    ctx.fillStyle = pal.escort;
    ctx.textAlign = "center";
    ctx.fillText(hasSecond ? "Refakatçi-1" : "Refakatçi Platform", esc1X, esc1Y - 15);

    if (flags.lagging) {
      drawBadge(ctx, esc1X, esc1Y + 20, "HIZ YETERSİZ — GERİDE KALIYOR!", pal.fail, "#ffffff");
    }

    // Refakatçi #2 İkonu (2'li kol)
    if (hasSecond) {
      drawAircraftIcon(ctx, esc2X, esc2Y, mainAngle, 11, pal.escort2, "escort");
      ctx.font = "700 10px Segoe UI, sans-serif";
      ctx.fillStyle = pal.escort2;
      ctx.textAlign = "center";
      ctx.fillText("Refakatçi-2", esc2X, esc2Y + 19);
    }

    // Sağ üst durum rozeti
    const phaseNames = ["1. DİNLE (ES)", "2. BUL (SAR/GMTI)", "3. TANI (EO/IR)", "4. PAYLAŞ & TEPKİ", "5. SONUÇ"];
    drawBadge(ctx, W - 96, 20, phaseNames[phaseIdx], pal.mainAc, "#ffffff");
  }

  /**
   * Alt Canvas: Dikey İrtifa Profili (0–40.000 ft)
   */
  function drawVerticalCanvas(canvas, state, simState, scEval) {
    const W = 900;
    const H = 210;
    const ctx = setupHiDPI(canvas, W, H);
    const pal = getPalette();
    const p = simState.progress / 100;
    const scId = simState.scenarioId;
    const flags = scEval.flags;
    const evalBase = scEval.evalBase;

    const padL = 62;
    const padR = 24;
    const padT = 18;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    function altToY(ft) {
      const clamped = Math.max(0, Math.min(40000, ft));
      return padT + plotH * (1 - clamped / 40000);
    }

    // Arka plan
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);

    // Katmanlı tehdit bölgeleri
    // 15k-40k ft Yüksek İrtifa IADS katmanı
    ctx.fillStyle = pal.highBand;
    ctx.fillRect(padL, altToY(40000), plotW, altToY(15000) - altToY(40000));

    // 0-10k ft Alçak İrtifa MANPADS / Sürü ölümcül penceresi
    ctx.fillStyle = pal.lowBand;
    ctx.fillRect(padL, altToY(10000), plotW, altToY(0) - altToY(10000));

    // Yatay irtifa çizgileri
    const altTicks = [0, 10000, 20000, 30000, 40000];
    ctx.font = "600 10px ui-monospace, Consolas, monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    altTicks.forEach(function (ft) {
      const y = altToY(ft);
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();

      ctx.fillStyle = pal.gridText;
      ctx.fillText((ft / 1000) + "k ft", padL - 8, y);
    });

    // Katman etiketleri
    ctx.textAlign = "right";
    ctx.font = "700 9.5px Segoe UI, sans-serif";
    ctx.fillStyle = pal.threat;
    ctx.fillText("Yüksek İrtifa IADS / HVAA Katmanı (15–40k ft)", W - padR - 6, altToY(36500));
    ctx.fillStyle = pal.warn;
    ctx.fillText("Alçak İrtifa MANPADS / Sürü Penceresi (0–10k ft)", W - padR - 6, altToY(5200));

    // Senaryoya göre ana uçak irtifası
    let mainAlt = evalBase.aircraft.altitudeFt;
    if (scId === "sc1") mainAlt = 30000;
    else if (scId === "sc2") mainAlt = 37000 - p * 31000; // 37k ft → alçak yaklaşma
    else if (scId === "sc3") mainAlt = flags.goAround && p > 0.6 ? 5500 + (p - 0.6) * 14000 : 8500 - p * 5000;
    else if (scId === "sc4") mainAlt = 30000;
    else if (scId === "sc5") mainAlt = 32000;

    const mainX = padL + 115 + p * 390;
    const mainY = altToY(mainAlt);

    // Kırmızı İz Türbülansı Yasak Bölgesi (ana uçağın arkası ve altı)
    ctx.save();
    ctx.fillStyle = pal.wakeFill;
    ctx.strokeStyle = pal.fail;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(mainX, mainY);
    ctx.lineTo(Math.max(padL, mainX - 150), mainY + 4);
    ctx.lineTo(Math.max(padL, mainX - 150), Math.min(altToY(0), mainY + 46));
    ctx.lineTo(mainX, Math.min(altToY(0), mainY + 14));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = "700 9px ui-monospace, Consolas, monospace";
    ctx.fillStyle = pal.fail;
    ctx.textAlign = "left";
    ctx.fillText("İZ TÜRBÜLANSI YASAK BÖLGESİ", Math.max(padL + 6, mainX - 144), Math.min(altToY(1500), mainY + 27));
    ctx.restore();

    // Refakatçi irtifa ve yatay konumu
    const maxEscAlt = evalBase.envelope.achievableCeilingFt;
    const targetEscAlt = Math.max(1500, mainAlt + state.altOffset);
    const actualEscAlt = Math.min(maxEscAlt, targetEscAlt);
    const escX = Math.max(padL + 16, Math.min(W - padR - 20, mainX + (flags.lagging ? -48 : state.fwdOffset * 3.4)));
    const escY = altToY(actualEscAlt);

    // Ofset bağlantı çizgisi
    ctx.strokeStyle = pal.link16;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(mainX, mainY);
    ctx.lineTo(escX, escY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Ana uçak noktası
    ctx.fillStyle = pal.mainAc;
    ctx.beginPath();
    ctx.arc(mainX, mainY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "700 10px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(evalBase.aircraft.shortName + " (" + Math.round(mainAlt).toLocaleString("tr-TR") + " ft)", mainX, mainY - 12);

    // Refakatçi noktası
    ctx.fillStyle = flags.wakeViolation ? pal.fail : pal.escort;
    ctx.beginPath();
    ctx.arc(escX, escY, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "700 10px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      "Refakatçi (" + Math.round(actualEscAlt).toLocaleString("tr-TR") + " ft · " + (state.altOffset >= 0 ? "+" : "") + state.altOffset + " ft)",
      escX,
      escY - 11
    );

    if (flags.wakeViolation) {
      drawBadge(ctx, escX, Math.min(H - 22, escY + 18), "R06 İZ TÜRBÜLANSI İHLALİ!", pal.fail, "#ffffff");
    } else if (flags.ceilingShort) {
      drawBadge(ctx, escX, Math.min(H - 22, escY + 18), "TAVAN İRTİFASI YETERSİZ!", pal.fail, "#ffffff");
    }

    // Alt eksen etiketi
    ctx.fillStyle = pal.gridText;
    ctx.font = "600 9.5px ui-monospace, Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText("GÖREV ROTASI BOYUNCA DİKEY KESİT  (İleri Ofset: " + (state.fwdOffset >= 0 ? "+" : "") + state.fwdOffset + " km)", padL, H - 9);
  }

  window.EscortApp.Simulation = {
    render: function (tacticalCanvas, verticalCanvas, state, simState, scEval) {
      if (!tacticalCanvas || !verticalCanvas) return;
      drawTacticalCanvas(tacticalCanvas, state, simState, scEval);
      drawVerticalCanvas(verticalCanvas, state, simState, scEval);
    }
  };
})();
