/* ==========================================================================
   simulation.js — Gerçekçi Çift Görünümlü HTML5 Canvas Görev & Tehdit Simülatörü
   Üst Canvas: 2B Taktik Harekat Sahası (Radar tarama, yönlü AESA, füze izi,
               çaff/flare parçacıkları, canlı HUD & lejant)
   Alt Canvas: Dikey İrtifa Profili (km ekseni, arazi/pist, SAM/MANPADS kubbeleri,
               gerçekçi iz türbülansı koridoru, gerçek irtifa farkı)
   ========================================================================== */

(function () {
  "use strict";

  window.EscortApp = window.EscortApp || {};

  function getPalette() {
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    if (dark) {
      return {
        bg: "#09101a",
        grid: "#162336",
        gridText: "#7b93b0",
        hudBg: "rgba(14, 23, 36, 0.88)",
        hudBorder: "#2a3e58",
        text: "#e6eef8",
        subtext: "#9ab0c9",
        mainAc: "#38bdf8",
        escort: "#22c55e",
        escort2: "#2dd4bf",
        decoy: "#f59e0b",
        threat: "#ef4444",
        threatFill: "rgba(239, 68, 68, 0.11)",
        burnFill: "rgba(239, 68, 68, 0.24)",
        radarSweep: "rgba(239, 68, 68, 0.28)",
        jamFill: "rgba(56, 189, 248, 0.18)",
        jamStroke: "#38bdf8",
        nullFill: "rgba(9, 16, 26, 0.88)",
        esArc: "rgba(52, 211, 120, 0.52)",
        sarCone: "rgba(245, 179, 66, 0.20)",
        sarStroke: "#f5b342",
        link16: "#38bdf8",
        ok: "#22c55e",
        warn: "#f59e0b",
        fail: "#ef4444",
        wakeFill: "rgba(239, 68, 68, 0.24)",
        lowBand: "rgba(245, 158, 11, 0.11)",
        highBand: "rgba(239, 68, 68, 0.07)",
        terrain: "#1c2b3d",
        terrainLine: "#3b526e",
        runway: "#64748b",
        flare: "#fde047",
        chaff: "#cbd5e1"
      };
    }
    return {
      bg: "#f7fafd",
      grid: "#dde6f2",
      gridText: "#5a6f88",
      hudBg: "rgba(255, 255, 255, 0.92)",
      hudBorder: "#c4d2e2",
      text: "#0f1b2d",
      subtext: "#425770",
      mainAc: "#0f4c81",
      escort: "#146c3a",
      escort2: "#0d7477",
      decoy: "#b45309",
      threat: "#b42318",
      threatFill: "rgba(180, 35, 24, 0.08)",
      burnFill: "rgba(180, 35, 24, 0.17)",
      radarSweep: "rgba(180, 35, 24, 0.22)",
      jamFill: "rgba(15, 76, 129, 0.15)",
      jamStroke: "#0f4c81",
      nullFill: "rgba(247, 250, 253, 0.90)",
      esArc: "rgba(20, 108, 58, 0.48)",
      sarCone: "rgba(180, 83, 9, 0.15)",
      sarStroke: "#b45309",
      link16: "#0f4c81",
      ok: "#146c3a",
      warn: "#9a5508",
      fail: "#b42318",
      wakeFill: "rgba(180, 35, 24, 0.16)",
      lowBand: "rgba(180, 83, 9, 0.08)",
      highBand: "rgba(180, 35, 24, 0.05)",
      terrain: "#dce4ee",
      terrainLine: "#8fa3ba",
      runway: "#475569",
      flare: "#d97706",
      chaff: "#475569"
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

  function getScenarioAircraftName(scId, evalBase) {
    if (scId === "sc1" || scId === "sc4") return "KC-135R";
    if (scId === "sc2") return "A400M";
    if (scId === "sc3") return "C-130";
    return evalBase.aircraft.shortName;
  }

  function drawAircraftIcon(ctx, x, y, angleRad, size, color, type) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angleRad);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;

    if (type === "main") {
      // Büyük gövdeli tanker/nakliye silueti + motor podları
      ctx.beginPath();
      ctx.moveTo(size * 1.12, 0);
      ctx.lineTo(size * 0.22, -size * 0.17);
      ctx.lineTo(-size * 0.25, -size * 0.96);
      ctx.lineTo(-size * 0.44, -size * 0.96);
      ctx.lineTo(-size * 0.20, -size * 0.16);
      ctx.lineTo(-size * 0.86, -size * 0.14);
      ctx.lineTo(-size * 1.04, -size * 0.44);
      ctx.lineTo(-size * 1.14, -size * 0.44);
      ctx.lineTo(-size * 1.0, 0);
      ctx.lineTo(-size * 1.14, size * 0.44);
      ctx.lineTo(-size * 1.04, size * 0.44);
      ctx.lineTo(-size * 0.86, size * 0.14);
      ctx.lineTo(-size * 0.20, size * 0.16);
      ctx.lineTo(-size * 0.44, size * 0.96);
      ctx.lineTo(-size * 0.25, size * 0.96);
      ctx.lineTo(size * 0.22, size * 0.17);
      ctx.closePath();
      ctx.fill();
    } else if (type === "fighter") {
      ctx.beginPath();
      ctx.moveTo(size * 1.12, 0);
      ctx.lineTo(-size * 0.58, -size * 0.78);
      ctx.lineTo(-size * 0.34, 0);
      ctx.lineTo(-size * 0.58, size * 0.78);
      ctx.closePath();
      ctx.fill();
    } else {
      // Ortak jet refakatçi İHA (ince ok kanatlı jet)
      ctx.beginPath();
      ctx.moveTo(size * 1.08, 0);
      ctx.lineTo(size * 0.12, -size * 0.15);
      ctx.lineTo(-size * 0.30, -size * 0.84);
      ctx.lineTo(-size * 0.48, -size * 0.84);
      ctx.lineTo(-size * 0.34, -size * 0.14);
      ctx.lineTo(-size * 0.90, -size * 0.32);
      ctx.lineTo(-size * 0.96, 0);
      ctx.lineTo(-size * 0.90, size * 0.32);
      ctx.lineTo(-size * 0.34, size * 0.14);
      ctx.lineTo(-size * 0.48, size * 0.84);
      ctx.lineTo(-size * 0.30, size * 0.84);
      ctx.lineTo(size * 0.12, size * 0.15);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFlightTrail(ctx, points, color) {
    if (points.length < 2) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i][0], points[i][1]);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawBadge(ctx, x, y, text, bgColor, textColor, maxW, maxH) {
    ctx.save();
    ctx.font = "700 10px ui-monospace, Consolas, monospace";
    const w = ctx.measureText(text).width + 12;
    const h = 18;
    const limW = maxW || 894;
    const limH = maxH || 394;
    const bx = Math.max(6, Math.min(limW - w, x - w / 2));
    const by = Math.max(6, Math.min(limH - h, y - h / 2));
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

  function drawTopAlerts(ctx, alerts, W) {
    if (!alerts.length) return;
    let curY = 14;
    alerts.forEach(function (al) {
      drawBadge(ctx, W / 2, curY, al.text, al.bg, "#ffffff", W - 10, 390);
      curY += 22;
    });
  }

  function drawLink16(ctx, x1, y1, x2, y2, progress, color, label) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 5]);
    ctx.lineDashOffset = -progress * 85;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);

    const t = (progress * 3.8) % 1;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fill();

    if (label && Math.hypot(x2 - x1, y2 - y1) > 48) {
      ctx.font = "700 9px ui-monospace, Consolas, monospace";
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      ctx.fillText(label, mx, my + 12);
    }
    ctx.restore();
  }

  function drawRadarSite(ctx, x, y, baseR, btR, pal, label, eaActive, progress, canvasH) {
    ctx.save();
    // Dış baz tespit menzili
    ctx.beginPath();
    ctx.arc(x, y, baseR, 0, Math.PI * 2);
    ctx.fillStyle = pal.threatFill;
    ctx.fill();
    ctx.strokeStyle = pal.threat;
    ctx.lineWidth = 1.1;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Dönen gerçekçi radar tarama sektörü
    const sweepAng = (progress * Math.PI * 6) % (Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, eaActive ? btR : baseR, sweepAng - 0.35, sweepAng);
    ctx.closePath();
    ctx.fillStyle = pal.radarSweep;
    ctx.fill();

    // Burn-through sınırı (iç kırmızı çember)
    if (eaActive && btR < baseR - 4) {
      ctx.beginPath();
      ctx.arc(x, y, btR, 0, Math.PI * 2);
      ctx.fillStyle = pal.burnFill;
      ctx.fill();
      ctx.strokeStyle = pal.threat;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Etiket asla alt kenardan kesilmesin
      const btLabelY = Math.min((canvasH || 400) - 34, y + btR - 8);
      ctx.font = "700 9px ui-monospace, Consolas, monospace";
      ctx.fillStyle = pal.threat;
      ctx.textAlign = "center";
      ctx.fillText("BURN-THROUGH", x, btLabelY);
    }

    // Radar üçgeni
    ctx.fillStyle = pal.threat;
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x + 7.5, y + 6);
    ctx.lineTo(x - 7.5, y + 6);
    ctx.closePath();
    ctx.fill();

    ctx.font = "700 10px Segoe UI, sans-serif";
    ctx.fillStyle = pal.threat;
    ctx.textAlign = "center";
    ctx.fillText(label, x, y + 18);
    ctx.restore();
  }

  function drawJammingCone(ctx, sx, sy, tx, ty, spreadRad, len, pal, isFratricide, progress) {
    ctx.save();
    const ang = Math.atan2(ty - sy, tx - sx);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.arc(sx, sy, len, ang - spreadRad, ang + spreadRad);
    ctx.closePath();
    ctx.fillStyle = isFratricide ? "rgba(239, 68, 68, 0.25)" : pal.jamFill;
    ctx.fill();
    ctx.strokeStyle = isFratricide ? pal.fail : pal.jamStroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // İlerleyen RF karıştırma dalga yayları
    ctx.strokeStyle = isFratricide ? pal.fail : pal.jamStroke;
    ctx.globalAlpha = 0.55;
    for (let k = 0; k < 3; k++) {
      const r = 34 + (((progress || 0) * 260 + k * (len / 3)) % (len - 34));
      ctx.beginPath();
      ctx.arc(sx, sy, r, ang - spreadRad * 0.85, ang + spreadRad * 0.85);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawNullingWedge(ctx, sx, sy, mx, my, pal) {
    ctx.save();
    const ang = Math.atan2(my - sy, mx - sx);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.arc(sx, sy, 44, ang - 0.26, ang + 0.26);
    ctx.closePath();
    ctx.fillStyle = pal.nullFill;
    ctx.fill();
    ctx.strokeStyle = pal.ok;
    ctx.lineWidth = 1.1;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  /**
   * Gerçekçi füze angajmanı: yaklaşma (0..0.70) → sonuç (0.70..1.0)
   * outcome: "deflected" (çaff/flare/blinking ile saptırıldı) | "hit" (isabet/vuruş)
   */
  function drawMissileEngagement(ctx, sx, sy, ex, ey, normT, pal, label, outcome, outcomeLabel) {
    const t = Math.max(0, Math.min(1, normT));
    const pivotT = 0.70;
    const pivotX = sx + (ex - sx) * pivotT;
    const pivotY = sy + (ey - sy) * pivotT;
    const baseAng = Math.atan2(ey - sy, ex - sx);

    ctx.save();
    if (t <= pivotT || outcome === "hit") {
      // Yaklaşma veya isabet yörüngesi
      const mx = sx + (ex - sx) * t;
      const my = sy + (ey - sy) * t;

      ctx.strokeStyle = pal.threat;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(mx, my);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      if (outcome === "hit" && t >= 0.96) {
        // Çarpışma / İsabet şok dalgası
        const pulse = 14 + Math.sin(t * 20) * 4;
        ctx.fillStyle = "rgba(239, 68, 68, 0.32)";
        ctx.beginPath();
        ctx.arc(ex, ey, pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pal.fail;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ex, ey, pulse + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = pal.flare;
        ctx.beginPath();
        ctx.arc(ex, ey, 6.5, 0, Math.PI * 2);
        ctx.fill();
        drawBadge(ctx, ex, ey - 26, outcomeLabel || "VURUŞ / İSABET ✕", pal.fail, "#ffffff");
      } else {
        ctx.fillStyle = pal.threat;
        ctx.beginPath();
        ctx.arc(mx, my, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(mx, my, 1.8, 0, Math.PI * 2);
        ctx.fill();
        if (label) {
          ctx.font = "700 9px ui-monospace, Consolas, monospace";
          ctx.fillStyle = pal.threat;
          ctx.textAlign = "center";
          ctx.fillText(label, mx, my - 9);
        }
      }
    } else {
      // Saptırıldı / Engellendi (0.70..1.0): füze hedefi ıskalayıp yana sapar ve havada etkisiz kalır
      const dt = (t - pivotT) / (1 - pivotT); // 0..1
      const veerAng = baseAng + 0.95; // Belirgin yön sapması (flare/çaff bulutuna doğru)
      const veerDist = dt * 68;
      const mx = pivotX + Math.cos(veerAng) * veerDist;
      const my = pivotY + Math.sin(veerAng) * veerDist;

      // İlk yaklaşma izi (soluk)
      ctx.strokeStyle = pal.threat;
      ctx.globalAlpha = 0.30;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(pivotX, pivotY);
      ctx.stroke();

      // Sapma izi (kehribar/yeşil)
      ctx.strokeStyle = pal.ok;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(mx, my);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      if (dt < 0.82) {
        // Sapan füze başlığı
        ctx.fillStyle = pal.warn;
        ctx.beginPath();
        ctx.arc(mx, my, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Havada kendini imha / etkisizleşme halkası
        ctx.strokeStyle = pal.ok;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mx, my, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(mx - 5, my - 5);
        ctx.lineTo(mx + 5, my + 5);
        ctx.moveTo(mx + 5, my - 5);
        ctx.lineTo(mx - 5, my + 5);
        ctx.stroke();
      }
      drawBadge(ctx, mx, my + 16, outcomeLabel || "SAPTI / ETKİSİZ ✓", pal.ok, "#ffffff");
    }
    ctx.restore();
  }

  function drawCountermeasureBurst(ctx, x, y, progress, pal) {
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i - 3) * 0.28;
      const dist = 10 + ((progress * 110 + i * 9) % 28);
      const px = x + Math.cos(a) * dist;
      const py = y + Math.sin(a) * dist;
      ctx.fillStyle = i % 2 === 0 ? pal.flare : pal.chaff;
      ctx.beginPath();
      ctx.arc(px, py, i % 2 === 0 ? 2.8 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTacticalHUD(ctx, W, H, pal, acName, state, evalBase, scEval) {
    // Sol üst telemetri HUD kutusu
    ctx.save();
    ctx.fillStyle = pal.hudBg;
    ctx.strokeStyle = pal.hudBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(10, 10, 232, 62, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = "700 9.5px ui-monospace, Consolas, monospace";
    ctx.fillStyle = pal.text;
    ctx.textAlign = "left";
    ctx.fillText("TELEMETRİ · " + acName + " + " + evalBase.config.code, 18, 26);

    ctx.font = "600 9.2px ui-monospace, Consolas, monospace";
    ctx.fillStyle = pal.subtext;
    const btTxt = evalBase.burnThrough.eaActive
      ? "R_bt: " + Math.round(evalBase.burnThrough.burnThroughKm) + " km (-%" + Math.round(evalBase.burnThrough.rangeReductionPct) + ")"
      : "EA: KAPALI";
    ctx.fillText("Hız: " + Math.round(evalBase.envelope.achievableSpeedKt) + " kt | Tavan: " + evalBase.envelope.achievableCeilingFt.toLocaleString("tr-TR") + " ft", 18, 43);
    ctx.fillText(btTxt + " | Kol: " + state.formation + "'li" + (state.decoy ? "+Yem" : ""), 18, 59);

    // Alt lejant şeridi
    ctx.fillStyle = pal.hudBg;
    ctx.fillRect(0, H - 24, W, 24);
    ctx.strokeStyle = pal.hudBorder;
    ctx.beginPath();
    ctx.moveTo(0, H - 24);
    ctx.lineTo(W, H - 24);
    ctx.stroke();

    const items = [
      { c: pal.mainAc, t: "Ana Uçak (<1 sn Öz Koruma)" },
      { c: pal.escort, t: "Refakatçi Platform" },
      { c: pal.jamStroke, t: "EA Karıştırma Hüzmesi" },
      { c: pal.threat, t: "Tehdit SAM / Burn-Through" },
      { c: pal.ok, t: "Nulling / Güvenli Koridor" }
    ];
    let lx = 14;
    ctx.font = "600 9.5px Segoe UI, sans-serif";
    items.forEach(function (it) {
      ctx.fillStyle = it.c;
      ctx.fillRect(lx, H - 16, 9, 9);
      ctx.fillStyle = pal.subtext;
      ctx.fillText(it.t, lx + 13, H - 8.5);
      lx += ctx.measureText(it.t).width + 30;
    });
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
    const p = simState.progress / 100;
    const phaseIdx = Math.min(4, Math.floor(p * 5));
    const scId = simState.scenarioId;
    const flags = scEval.flags;
    const evalBase = scEval.evalBase;
    const pl = state.payloads;
    const acName = getScenarioAircraftName(scId, evalBase);
    const topAlerts = [];

    // Arka plan & taktik ızgara
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let gx = 60; gx < W; gx += 60) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, H - 24);
      ctx.stroke();
    }
    for (let gy = 54; gy < H - 24; gy += 54) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(W, gy);
      ctx.stroke();
    }

    // Ana uçak yörüngesi & uçuş izi
    let mainX = 130 + p * 290;
    let mainY = 225;
    let mainAngle = 0;
    const mainTrail = [[90, 225]];

    if (p > 0.62) {
      const turnT = (p - 0.62) / 0.38;
      mainTrail.push([130 + 0.62 * 290, 225]);
      if (scId === "sc1" || scId === "sc4") {
        mainY = 225 + turnT * 62;
        mainAngle = 0.24 * turnT;
      } else if (scId === "sc2") {
        mainY = 225 - turnT * 42;
        mainAngle = -0.18 * turnT;
      } else if (scId === "sc3" && flags.goAround) {
        mainY = 225 - turnT * 88;
        mainX = 130 + 0.62 * 290 - turnT * 52;
        mainAngle = -0.78 * turnT;
      } else if (scId === "sc5") {
        mainY = 225 + turnT * 52;
        mainAngle = 0.2 * turnT;
      }
    }
    mainTrail.push([mainX, mainY]);
    drawFlightTrail(ctx, mainTrail, pal.mainAc);

    // Refakatçi konumu (Sayfa 2 ofset değerlerini doğrudan yansıtır)
    const fwdPx = flags.lagging ? -44 - p * 40 : Math.max(-25, state.fwdOffset * 3.0);
    const latPx = Math.max(26, state.latOffset * 3.8);

    let esc1X = Math.max(28, mainX + fwdPx);
    let esc1Y = Math.max(82, mainY - latPx);
    let esc1Angle = mainAngle;

    // Senaryo 4: HOJ/ARM kaçınma & gerçekçi blinking darbesi
    const blinkingActive = scId === "sc4" && p > 0.50 && p < 0.84;
    const blinkPulseOff = blinkingActive && (Math.floor(p * 42) % 2 === 0);
    if (blinkingActive) {
      const ev = Math.sin(((p - 0.50) / 0.34) * Math.PI);
      esc1Y = Math.max(76, esc1Y - ev * 42);
      esc1Angle = -0.42 * ev;
    }

    // Senaryo 5: INS kapalıysa GNSS spoofing sapması
    if (scId === "sc5" && flags.insLost && p > 0.45) {
      const drift = (p - 0.45) / 0.55;
      esc1Y = Math.max(76, esc1Y - drift * 72);
      esc1X = Math.max(40, esc1X - drift * 30);
      esc1Angle = -0.62;
    }

    const hasSecond = Number(state.formation) === 2;
    const esc2X = Math.max(28, mainX + (flags.lagging ? -50 - p * 40 : state.fwdOffset * 2.7));
    const esc2Y = Math.min(H - 52, mainY + Math.max(36, latPx + 8));

    // ------------------------------------------------------------------------
    // SENARYO ÖZGÜ TEHDİT SAHNELERİ
    // ------------------------------------------------------------------------
    const redRatio = Math.max(0.38, 1 - evalBase.burnThrough.rangeReductionPct / 100);
    const eaLiveNow = pl.ea && p >= 0.38 && !(blinkingActive && !hasSecond);

    if (scId === "sc1") {
      const samX = 720, samY = 165;
      drawRadarSite(ctx, samX, samY, 165, 165 * redRatio, pal, "Çok Bantlı IADS SAM", eaLiveNow, p, H);

      const hvaaX = 835 - p * 175;
      const hvaaY = 320 - p * 42;
      drawAircraftIcon(ctx, hvaaX, hvaaY, Math.PI + 0.22, 12.5, pal.threat, "fighter");
      ctx.font = "700 9.5px Segoe UI, sans-serif";
      ctx.fillStyle = pal.threat;
      ctx.textAlign = "center";
      ctx.fillText("HVAA Avcısı (IRST+ESM / Pitbull)", hvaaX - 18, hvaaY + 20);

      if (p > 0.50) {
        const mT = Math.min(1, (p - 0.50) / 0.44);
        // Ana uçak öz koruma (RWR/çaff-flare) her zaman ana uçakta kalır; ancak refakatçi EA+hız tamamen başarısızsa kilit baskısı ağırlaşır
        const pitbullOutcome = (flags.lagging && !pl.ea) ? "hit" : "deflected";
        if (mT > 0.42 && pitbullOutcome === "deflected") {
          drawCountermeasureBurst(ctx, mainX, mainY, p, pal);
        }
        drawMissileEngagement(
          ctx,
          hvaaX,
          hvaaY,
          mainX,
          mainY,
          mT,
          pal,
          "PITBULL",
          pitbullOutcome,
          pitbullOutcome === "hit" ? "AĞIR KİLİT / İSABET RİSKİ ✕" : "ÇAFF/FLARE İLE SAPTI ✓"
        );
        if (mT > 0.45) {
          topAlerts.push({
            text: pitbullOutcome === "hit"
              ? "REFAKATÇİ GERİDE & EA KAPALI — PITBULL FÜZESİ ANA UÇAĞA ULAŞTI!"
              : "PITBULL SAFHASI — ANA UÇAK RWR + ÇAFF/FLARE (<1 sn) FÜZEYİ SAPTIRDI ✓",
            bg: pitbullOutcome === "hit" ? pal.fail : pal.ok
          });
        }
      }

      // Aktif tehditlere yönlendirilmiş dinamik EA hüzmeleri
      if (eaLiveNow) {
        drawJammingCone(ctx, esc1X, esc1Y, samX, samY, 0.20, 275, pal, false, p);
        if (hasSecond) {
          drawJammingCone(ctx, esc2X, esc2Y, hvaaX, hvaaY, 0.18, 250, pal, false, p);
        } else if (Number(state.eaBeams) >= 2) {
          drawJammingCone(ctx, esc1X, esc1Y, hvaaX, hvaaY, 0.15, 235, pal, false, p);
        }
      }
    } else if (scId === "sc2") {
      const rwX = 735, rwY = 230;
      ctx.save();
      ctx.fillStyle = pal.runway;
      ctx.fillRect(rwX - 44, rwY - 7, 88, 14);
      ctx.strokeStyle = "#ffffff";
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(rwX - 38, rwY);
      ctx.lineTo(rwX + 38, rwY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = "700 10px Segoe UI, sans-serif";
      ctx.fillStyle = pal.text;
      ctx.textAlign = "center";
      ctx.fillText("İLERİ MEYDAN PİSTİ", rwX, rwY + 22);

      // 5-15 km Left-of-Launch pusu halkası
      ctx.beginPath();
      ctx.arc(rwX, rwY, 102, 0, Math.PI * 2);
      ctx.strokeStyle = pal.warn;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = pal.warn;
      ctx.font = "700 9px ui-monospace, Consolas, monospace";
      ctx.fillText("5–15 km Left-of-Launch Pusu Halkası", rwX - 10, rwY - 108);
      ctx.restore();

      const ambX = 650, ambY = 290;
      ctx.fillStyle = pal.threat;
      ctx.beginPath();
      ctx.arc(ambX, ambY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "700 9.5px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("MANPADS (IIR) + Optik SACLOS", ambX, ambY + 17);

      if (p > 0.56) {
        const mT = Math.min(1, (p - 0.56) / 0.36);
        if (mT > 0.35) {
          drawCountermeasureBurst(ctx, mainX, mainY, p, pal);
        }
        drawMissileEngagement(
          ctx,
          ambX,
          ambY,
          mainX,
          mainY,
          mT,
          pal,
          "MANPADS (3–8 sn)",
          "deflected",
          "DIRCM + FLARE İLE SAPTI ✓"
        );
        topAlerts.push({ text: "ANA UÇAK ÖZ KORUMA: MAWS + DIRCM + FLARE (<1 sn) MANPADS'İ SAPTIRDI ✓", bg: pal.ok });
      }

      drawRadarSite(ctx, 515, 105, 88, 88 * redRatio, pal, "Transit IADS", eaLiveNow, p, H);
      if (eaLiveNow) {
        drawJammingCone(ctx, esc1X, esc1Y, 515, 105, 0.20, 175, pal, false, p);
      }
    } else if (scId === "sc3") {
      const rwX = 765, rwY = 230;
      ctx.fillStyle = pal.runway;
      ctx.fillRect(rwX - 38, rwY - 7, 76, 14);
      ctx.font = "700 9.5px Segoe UI, sans-serif";
      ctx.fillStyle = pal.text;
      ctx.textAlign = "center";
      ctx.fillText("TAHLİYE MEYDANI", rwX, rwY + 22);

      if (simState.sc3Mode === "3b" && simState.groundCuas) {
        ctx.fillStyle = pal.ok;
        ctx.fillRect(rwX - 66, rwY - 68, 14, 14);
        ctx.font = "700 9px ui-monospace, Consolas, monospace";
        ctx.fillText("YER C-UAS (HPM/Lazer)", rwX - 58, rwY - 75);
        if (p > 0.42 && !flags.swarmPenetrated) {
          drawLink16(ctx, esc1X, esc1Y, rwX - 59, rwY - 61, p, pal.ok, "Link 16 Hedefleme");
        }
      }

      // Çok eksenli 9 kamikaze İHA sürüsü (kuzeydoğu, doğu, güneydoğudan sızan dinamik vektörler)
      const swarmSeeds = [
        [640, 105], [705, 125], [760, 148],
        [720, 195], [740, 232], [715, 268],
        [665, 315], [730, 335], [615, 345]
      ];
      let anyNeutralized = false;
      swarmSeeds.forEach(function (seed, i) {
        const sx = seed[0], sy = seed[1];
        const targetX = mainX + 20;
        const targetY = mainY + ((i % 3) - 1) * 16;
        let dx = sx + (targetX - sx) * Math.min(1, p * 0.92);
        let dy = sy + (targetY - sy) * Math.min(1, p * 0.92);
        let neutralized = false;

        if (simState.sc3Mode === "3a" && !flags.noCuas && p > 0.52) {
          const drop = (p - 0.52) / 0.48;
          dy += (i % 2 === 0 ? -1 : 1) * drop * 78;
          dx += drop * 65;
          neutralized = true;
          anyNeutralized = true;
        } else if (simState.sc3Mode === "3b" && simState.groundCuas && !flags.swarmPenetrated && p > 0.60) {
          neutralized = true;
          anyNeutralized = true;
        }

        ctx.save();
        ctx.strokeStyle = neutralized ? pal.subtext : pal.threat;
        ctx.globalAlpha = neutralized ? 0.5 : 0.85;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(dx + 10, dy + (sy > mainY ? 4 : -4));
        ctx.lineTo(dx, dy);
        ctx.stroke();
        ctx.fillStyle = neutralized ? pal.subtext : pal.threat;
        ctx.beginPath();
        ctx.arc(dx, dy, 3.8, 0, Math.PI * 2);
        ctx.fill();
        if (neutralized) {
          ctx.strokeStyle = pal.ok;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(dx - 4.5, dy - 4.5);
          ctx.lineTo(dx + 4.5, dy + 4.5);
          ctx.moveTo(dx + 4.5, dy - 4.5);
          ctx.lineTo(dx - 4.5, dy + 4.5);
          ctx.stroke();
        }
        ctx.restore();
      });

      // Sürü sonuç göstergesi (sızma vs etkisizleştirme)
      if (flags.swarmPenetrated && p > 0.78) {
        ctx.save();
        ctx.strokeStyle = pal.fail;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(mainX + 18, mainY, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        drawBadge(ctx, mainX + 20, mainY - 30, "SÜRÜ KORİDORA SIZDI / RİSK ✕", pal.fail, "#ffffff");
      } else if (anyNeutralized && p > 0.72) {
        drawBadge(ctx, 645, 225, "SÜRÜ ETKİSİZLEŞTİRİLDİ ✓", pal.ok, "#ffffff");
      }

      if (simState.sc3Mode === "3a" && pl.cuas && p > 0.38) {
        drawJammingCone(ctx, esc1X, esc1Y, 630, 225, 0.36, 220, pal, false, p);
        topAlerts.push({ text: "C-UAS PODU AKTİF: ISM/C2 + GNSS KARIŞTIRMA SÜRÜYÜ DAĞITTI ✓", bg: pal.ok });
      } else if (simState.sc3Mode === "3a" && !pl.cuas && p > 0.42) {
        topAlerts.push({ text: "C-UAS PODU EKSİK — STANDART RADAR EA PODU ISM/C2 SÜRÜDE ETKİSİZ!", bg: pal.fail });
      } else if (simState.sc3Mode === "3b" && flags.goAround && p > 0.55) {
        topAlerts.push({ text: "OTONOM SÜRÜ + YER C-UAS KAPALI → SİLAHSIZ SINIR: PAS GEÇİRME / İNİŞ İPTALİ", bg: pal.warn });
      } else if (simState.sc3Mode === "3b" && flags.swarmPenetrated && p > 0.55) {
        topAlerts.push({ text: "MİKRO-DOPPLER / EO-IR KAPALI — SESSİZ SÜRÜ TESPİT EDİLEMEDİ!", bg: pal.fail });
      }
    } else if (scId === "sc4") {
      // İki eksenli SAM (Güney SAM üst kenardan uzak, BURN-THROUGH kesilmez)
      const nSamX = 700, nSamY = 112;
      const sSamX = 715, sSamY = 302;
      const effRed = hasSecond ? redRatio : Math.min(0.86, redRatio + 0.16);

      drawRadarSite(ctx, nSamX, nSamY, 122, 122 * effRed, pal, "Kuzey SAM (Eksen 1)", eaLiveNow, p, H);
      drawRadarSite(ctx, sSamX, sSamY, 118, 118 * effRed, pal, "Güney SAM (Eksen 2)", pl.ea && p >= 0.38, p, H);

      if (p > 0.32) {
        const hT = Math.min(1, (p - 0.32) / 0.56);
        const hojOutcome = pl.selfprot ? "deflected" : "hit";
        drawMissileEngagement(
          ctx,
          nSamX,
          nSamY,
          esc1X,
          esc1Y,
          hT,
          pal,
          "HOJ/ARM",
          hojOutcome,
          hojOutcome === "hit" ? "HOJ/ARM İSABET — KAYIP ✕" : "BLINKING + ÇAFF İLE SAPTI ✓"
        );
      }

      if (blinkingActive) {
        if (pl.selfprot) {
          drawCountermeasureBurst(ctx, esc1X, esc1Y, p, pal);
          topAlerts.push({ text: "REFAKATÇİ-1: HOJ/ARM BLINKING + ÇAFF KAÇINMA → FÜZE SAPTIRILDI ✓", bg: pal.warn });
        } else {
          topAlerts.push({ text: "ÖZ KORUMA PAKETİ KAPALI — HOJ/ARM REFAKATÇİYİ VURDU ✕", bg: pal.fail });
        }
        if (!hasSecond) {
          topAlerts.push({ text: "1'Lİ KOL: BLINKING SIRASINDA ANA UÇAKTA PERDELEME BOŞLUĞU!", bg: pal.fail });
        } else {
          topAlerts.push({ text: "2'Lİ KOL: REFAKATÇİ-2 KESİNTİSİZ EA ŞEMSİYESİNİ DEVRALDI ✓", bg: pal.ok });
        }
      }

      if (pl.ea && p >= 0.38) {
        if (!blinkingActive || !blinkPulseOff) {
          drawJammingCone(ctx, esc1X, esc1Y, nSamX, nSamY, 0.18, 230, pal, false, p);
          if (!hasSecond) {
            drawJammingCone(ctx, esc1X, esc1Y, sSamX, sSamY, 0.16, 235, pal, false, p);
          }
        }
        if (hasSecond) {
          drawJammingCone(ctx, esc2X, esc2Y, sSamX, sSamY, 0.20, 245, pal, false, p);
          if (blinkingActive) {
            drawJammingCone(ctx, esc2X, esc2Y, nSamX, nSamY, 0.17, 265, pal, false, p);
          }
        }
      }
    } else if (scId === "sc5") {
      const txX = 685, txY = 112;
      const rxX = 765, rxY = 310;
      drawRadarSite(ctx, txX, txY, 120, 120 * redRatio, pal, "Bistatik Verici (Tx)", eaLiveNow, p, H);

      ctx.save();
      ctx.strokeStyle = pal.warn;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(txX, txY);
      ctx.lineTo(mainX + 110, mainY);
      ctx.lineTo(rxX, rxY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = pal.warn;
      ctx.beginPath();
      ctx.arc(rxX, rxY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "700 9.5px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Gizli Bistatik Alıcı (60–90°)", rxX - 18, rxY + 18);

      const pclX = 525, pclY = 335;
      ctx.strokeStyle = pal.subtext;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pclX, pclY + 8);
      ctx.lineTo(pclX, pclY - 12);
      ctx.moveTo(pclX - 7, pclY - 6);
      ctx.lineTo(pclX + 7, pclY - 6);
      ctx.stroke();
      ctx.font = "700 9px ui-monospace, Consolas, monospace";
      ctx.fillStyle = pal.warn;
      ctx.fillText("PCL (FM/TV/GSM-5G · ES/EA Etkisiz)", pclX, pclY + 21);
      ctx.restore();

      if (p > 0.36) {
        topAlerts.push({
          text: flags.insLost
            ? "GNSS SPOOFING / C2 KESİLDİ — SAF INS/RTB KAPALI (ROTA SAPMASI)!"
            : "GNSS SPOOFING REDDEDİLDİ — SAF INS/RTB + ZEROIZATION AKTİF",
          bg: flags.insLost ? pal.fail : pal.ok
        });
      }
      if (eaLiveNow) {
        drawJammingCone(ctx, esc1X, esc1Y, txX, txY, 0.19, 225, pal, false, p);
      }
    }

    // ------------------------------------------------------------------------
    // SENSÖR YAYLARI, KONİLER, RF YEMİ & EMNİYET ALARMLARI (Çakışmasız)
    // ------------------------------------------------------------------------
    if (pl.es && !flags.emcBlind && p >= 0.04) {
      ctx.save();
      ctx.strokeStyle = pal.esArc;
      ctx.lineWidth = 1.3;
      for (let r = 0; r < 3; r++) {
        const rad = 22 + ((p * 130 + r * 28) % 82);
        ctx.beginPath();
        ctx.arc(esc1X, esc1Y, rad, -0.68, 0.68);
        ctx.stroke();
      }
      ctx.restore();
    }

    if ((pl.sar || pl.eoir) && p >= 0.16 && p <= 0.72) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(esc1X, esc1Y);
      ctx.arc(esc1X, esc1Y, 124, -0.22, 0.22);
      ctx.closePath();
      ctx.fillStyle = pal.sarCone;
      ctx.fill();
      ctx.strokeStyle = pal.sarStroke;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }

    if (pl.ea && p >= 0.38) {
      if (flags.fratricide) {
        drawJammingCone(ctx, esc1X, esc1Y, mainX, mainY, 0.26, Math.hypot(mainX - esc1X, mainY - esc1Y) + 16, pal, true, p);
        topAlerts.push({ text: "R06 ELEKTROMANYETİK DOST ATEŞİ (FRATRICIDE) — NULLING / YANAL OFSET EKSİK!", bg: pal.fail });
      } else {
        drawNullingWedge(ctx, esc1X, esc1Y, mainX, mainY, pal);
      }
    }

    if (flags.emcBlind && p >= 0.30) {
      topAlerts.push({ text: "R01 EMC KÖRLEŞME — EA+ES AÇIKKEN BLANKING KAPALI!", bg: pal.fail });
    }
    if (flags.lagging) {
      topAlerts.push({ text: "HIZ YETERSİZ (" + Math.round(evalBase.envelope.achievableSpeedKt) + " kt) — REFAKATÇİ ANA UÇAĞIN GERİSİNDE KALIYOR!", bg: pal.fail });
    }

    // Konfigürasyon D — Harcanabilir RF Yemi
    if (state.decoy) {
      const decX = Math.min(W - 42, mainX + 150 + p * 85);
      const decY = Math.max(82, mainY - 88 + Math.sin(p * 6) * 12);
      drawAircraftIcon(ctx, decX, decY, 0, 7, pal.decoy, "escort");
      ctx.font = "700 9px ui-monospace, Consolas, monospace";
      ctx.fillStyle = pal.decoy;
      ctx.textAlign = "center";
      ctx.fillText("Konf. D RF Yemi", decX, decY - 11);
    }

    // Link 16 Ortak Resim (COP) Bağı
    if (p >= 0.08) {
      drawLink16(ctx, esc1X, esc1Y, mainX, mainY, p, pal.link16, "Link 16");
      if (hasSecond) {
        drawLink16(ctx, esc1X, esc1Y, esc2X, esc2Y, p, pal.escort2, "TDOA/FDOA");
      }
    }

    // Ana Uçak (gerçekçi kompakt sembolik 360° öz koruma halkası: 18 px)
    ctx.save();
    ctx.beginPath();
    ctx.arc(mainX, mainY, 18, 0, Math.PI * 2);
    ctx.strokeStyle = pal.mainAc;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 2.5]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    drawAircraftIcon(ctx, mainX, mainY, mainAngle, 14, pal.mainAc, "main");
    ctx.font = "700 10px Segoe UI, sans-serif";
    ctx.fillStyle = pal.mainAc;
    ctx.textAlign = "center";
    ctx.fillText(acName + " (Ana Uçak)", mainX, mainY + 29);

    // Refakatçi #1 İkonu
    drawAircraftIcon(ctx, esc1X, esc1Y, esc1Angle, 10.5, pal.escort, "escort");
    ctx.font = "700 9.5px Segoe UI, sans-serif";
    ctx.fillStyle = pal.escort;
    ctx.textAlign = "center";
    ctx.fillText(hasSecond ? "Refakatçi-1" : "Refakatçi Platform", esc1X, esc1Y - 13);

    // Refakatçi #2 İkonu
    if (hasSecond) {
      drawAircraftIcon(ctx, esc2X, esc2Y, mainAngle, 10.5, pal.escort2, "escort");
      ctx.font = "700 9.5px Segoe UI, sans-serif";
      ctx.fillStyle = pal.escort2;
      ctx.textAlign = "center";
      ctx.fillText("Refakatçi-2", esc2X, esc2Y + 18);
    }

    // Üst uyarı şeridi + Faz rozeti + Telemetri HUD & Lejant
    drawTopAlerts(ctx, topAlerts, W);
    const phaseNames = ["1. DİNLE (ES)", "2. BUL (SAR/GMTI)", "3. TANI (EO/IR)", "4. PAYLAŞ & TEPKİ", "5. SONUÇ"];
    drawBadge(ctx, W - 88, 20, phaseNames[phaseIdx], pal.mainAc, "#ffffff", W - 8, H - 30);
    drawTacticalHUD(ctx, W, H, pal, acName, state, evalBase, scEval);
  }

  /**
   * Alt Canvas: Gerçekçi Dikey İrtifa Profili (0–40.000 ft · km ekseni + arazi + kubbe)
   */
  function drawVerticalCanvas(canvas, state, simState, scEval) {
    const W = 900;
    const H = 215;
    const ctx = setupHiDPI(canvas, W, H);
    const pal = getPalette();
    const p = simState.progress / 100;
    const scId = simState.scenarioId;
    const flags = scEval.flags;
    const evalBase = scEval.evalBase;
    const acName = getScenarioAircraftName(scId, evalBase);
    const scObj = window.EscortApp.DATA.scenarios.find(function (s) { return s.id === scId; });
    const scaleKm = scObj ? scObj.scaleKm : 200;

    const padL = 62;
    const padR = 24;
    const padT = 16;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    function altToY(ft) {
      const clamped = Math.max(0, Math.min(40000, ft));
      return padT + plotH * (1 - clamped / 40000);
    }

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);

    // Katmanlı tehdit bantları
    ctx.fillStyle = pal.highBand;
    ctx.fillRect(padL, altToY(40000), plotW, altToY(15000) - altToY(40000));
    ctx.fillStyle = pal.lowBand;
    ctx.fillRect(padL, altToY(10000), plotW, altToY(0) - altToY(10000));

    // Yatay irtifa ızgarası
    const altTicks = [0, 10000, 20000, 30000, 40000];
    ctx.font = "600 9.5px ui-monospace, Consolas, monospace";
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

    // Dikey km mesafe ekseni
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let k = 0; k <= 4; k++) {
      const x = padL + (plotW * k) / 4;
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, altToY(0));
      ctx.stroke();
      ctx.fillStyle = pal.gridText;
      ctx.fillText(Math.round((scaleKm * k) / 4) + " km", x, altToY(0) + 7);
    }

    // Gerçekçi zemin / arazi profili
    const groundY = altToY(0);
    ctx.save();
    ctx.fillStyle = pal.terrain;
    ctx.beginPath();
    ctx.moveTo(padL, groundY);
    ctx.lineTo(padL + plotW * 0.25, groundY - 5);
    ctx.lineTo(padL + plotW * 0.45, groundY - 10);
    ctx.lineTo(padL + plotW * 0.62, groundY - 3);
    ctx.lineTo(padL + plotW * 0.82, groundY - 7);
    ctx.lineTo(W - padR, groundY - 2);
    ctx.lineTo(W - padR, groundY + 4);
    ctx.lineTo(padL, groundY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.terrainLine;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // Tehdit dikey angajman kubbesi (SAM veya MANPADS)
    ctx.save();
    const domeX = padL + plotW * 0.82;
    const domeRx = scId === "sc3" ? 95 : 155;
    const domeRy = scId === "sc3" ? (altToY(0) - altToY(11000)) : (altToY(0) - altToY(36000));
    ctx.beginPath();
    ctx.ellipse(domeX, groundY, domeRx, domeRy, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = pal.threatFill;
    ctx.fill();
    ctx.strokeStyle = pal.threat;
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Katman etiketleri
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.font = "700 9px Segoe UI, sans-serif";
    ctx.fillStyle = pal.threat;
    ctx.fillText("Yüksek İrtifa IADS / HVAA (15–40k ft)", W - padR - 6, altToY(37000));
    ctx.fillStyle = pal.warn;
    ctx.fillText("Alçak İrtifa MANPADS / Sürü (0–10k ft)", W - padR - 6, altToY(5200));

    // Ana uçak irtifası
    let mainAlt = evalBase.aircraft.altitudeFt;
    if (scId === "sc1") mainAlt = 30000;
    else if (scId === "sc2") mainAlt = 37000 - p * 31000;
    else if (scId === "sc3") mainAlt = flags.goAround && p > 0.6 ? 5500 + (p - 0.6) * 14000 : 8500 - p * 5000;
    else if (scId === "sc4") mainAlt = 30000;
    else if (scId === "sc5") mainAlt = 32000;

    const mainX = padL + 110 + p * 375;
    const mainY = altToY(mainAlt);

    // Gerçekçi ölçekli İz Türbülansı Yasak Bölgesi (~12-16 km arka, ~1.500-2.500 ft alt)
    const wakeLenPx = Math.max(48, Math.min(92, (16 / scaleKm) * plotW));
    ctx.save();
    ctx.fillStyle = pal.wakeFill;
    ctx.strokeStyle = pal.fail;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(mainX, mainY);
    ctx.lineTo(Math.max(padL, mainX - wakeLenPx), mainY + 3);
    ctx.lineTo(Math.max(padL, mainX - wakeLenPx), Math.min(groundY, mainY + 26));
    ctx.lineTo(mainX, Math.min(groundY, mainY + 9));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = "700 8.5px ui-monospace, Consolas, monospace";
    ctx.fillStyle = pal.fail;
    ctx.textAlign = "right";
    ctx.fillText("İZ TÜRBÜLANSI (~15 km)", Math.max(padL + 115, mainX - 10), Math.min(groundY - 22, mainY + 42));
    ctx.restore();

    // Refakatçi gerçek irtifası ve gerçek farkı
    const maxEscAlt = evalBase.envelope.achievableCeilingFt;
    const targetEscAlt = Math.max(1500, mainAlt + state.altOffset);
    const actualEscAlt = Math.min(maxEscAlt, targetEscAlt);
    const actualDiffFt = Math.round(actualEscAlt - mainAlt);
    const escX = Math.max(padL + 16, Math.min(W - padR - 20, mainX + (flags.lagging ? -46 : state.fwdOffset * 3.2)));
    const escY = altToY(actualEscAlt);

    ctx.strokeStyle = pal.link16;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(mainX, mainY);
    ctx.lineTo(escX, escY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Ana uçak noktası
    ctx.fillStyle = pal.mainAc;
    ctx.beginPath();
    ctx.arc(mainX, mainY, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "700 9.5px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(acName + " (" + Math.round(mainAlt).toLocaleString("tr-TR") + " ft)", mainX, Math.max(padT + 8, mainY - 12));

    // Refakatçi noktası (gerçek irtifa farkı ile!)
    const escBelowMain = actualDiffFt < 0;
    ctx.fillStyle = (flags.wakeViolation || flags.ceilingShort) ? pal.fail : pal.escort;
    ctx.beginPath();
    ctx.arc(escX, escY, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "700 9.5px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    const diffSign = actualDiffFt >= 0 ? "+" : "";
    const escLabelY = escBelowMain ? Math.min(groundY - 10, escY + 14) : Math.max(padT + 8, escY - 12);
    ctx.fillText(
      "Refakatçi (" + Math.round(actualEscAlt).toLocaleString("tr-TR") + " ft · " + diffSign + actualDiffFt.toLocaleString("tr-TR") + " ft)",
      escX,
      escLabelY
    );

    if (flags.wakeViolation) {
      drawBadge(ctx, padL + 115, padT + 14, "R06 İZ TÜRBÜLANSI İHLALİ!", pal.fail, "#ffffff", W, H);
    } else if (flags.ceilingShort || actualEscAlt < targetEscAlt - 400) {
      drawBadge(ctx, padL + 135, padT + 14, "TAVAN İRTİFASI KISITI (" + maxEscAlt.toLocaleString("tr-TR") + " ft)", pal.fail, "#ffffff", W, H);
    }
  }

  window.EscortApp.Simulation = {
    render: function (tacticalCanvas, verticalCanvas, state, simState, scEval) {
      if (!tacticalCanvas || !verticalCanvas) return;
      drawTacticalCanvas(tacticalCanvas, state, simState, scEval);
      drawVerticalCanvas(verticalCanvas, state, simState, scEval);
    }
  };
})();
