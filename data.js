/* ==========================================================================
   data.js — Kilitli Sistem Mühendisliği Veri Seti (MIL-STD-1521B Programı)
   Tüm sayısal veriler, MOTS alt sistem türleri ve terminoloji birebir kilitlidir.
   ========================================================================== */

(function () {
  "use strict";

  window.EscortApp = window.EscortApp || {};

  const DATA = {
    // ------------------------------------------------------------------------
    // 1. Korunan Ana Uçaklar (3 Platform)
    // ------------------------------------------------------------------------
    aircraft: {
      kc135r: {
        id: "kc135r",
        name: "KC-135R Tanker",
        shortName: "KC-135R",
        role: "Stratejik Havada Yakıt İkmali",
        cruiseSpeedKt: 460,
        blok1RefuelKcas: 275,
        blok1RefuelAltFt: 25000,
        speedText: "Blok 1: 275 KCAS (~398 kt TAS) · Blok 2: 460 kt",
        altitudeFt: 30000,
        altitudeText: "Blok 1: 25.000 ft · Blok 2: 30.000 ft",
        rcsM2: 100,
        rcsLabel: "Çok Yüksek (~100 m² · devasa RCS)",
        threats: "Uzun menzilli SAM, savaş uçağı / HVAA avcıları (200–300+ km), pasif IRST+ESM pususu",
        handicaps: [
          "Devasa RCS (σ_ana uçak) nedeniyle uzun menzilden radar tespiti",
          "Yüksek motor ısı izi ve düşük G manevra sınırı",
          "Motor kaynaklı JEM (Jet Engine Modulation) imzası",
          "Ağır gövde kaynaklı güçlü iz türbülansı (arka/alt yasak koridor)"
        ],
        baseThreatRangeKm: 190
      },
      a400m: {
        id: "a400m",
        name: "A400M Nakliye",
        shortName: "A400M",
        role: "Stratejik/Taktik Hava Nakliyesi",
        cruiseSpeedKt: 400,
        speedRangeText: "~390–410 kt",
        speedText: "~390–410 kt",
        altitudeFt: 37000,
        altitudeText: "37.000 ft",
        rcsM2: 65,
        rcsLabel: "Yüksek (~65 m²)",
        threats: "Transit IADS + ileri meydan iniş-kalkışında MANPADS, uçaksavar, kamikaze İHA sürüsü",
        handicaps: [
          "37.000 ft yüksek transit irtifası (refakatçi güç/soğutma düşüşü R05)",
          "İleri meydan iniş-kalkışında 5–15 km pusu halkası ve 3–8 sn MANPADS penceresi",
          "Yüksek radar ve kızılötesi imza, kısıtlı kaçınma manevrası"
        ],
        baseThreatRangeKm: 165
      },
      c130: {
        id: "c130",
        name: "C-130 Nakliye",
        shortName: "C-130",
        role: "Taktik Nakliye & Tahliye Operasyonu",
        cruiseSpeedKt: 380,
        speedRangeText: "335–380 kt",
        speedText: "380 kt (28k ft) · 335 kt (9k ft)",
        altitudeFt: 28000,
        lowAltSpeedKt: 335,
        lowAltFt: 9000,
        altitudeText: "9.000–28.000 ft",
        rcsM2: 45,
        rcsLabel: "Orta-Yüksek (~45 m²)",
        threats: "Tahliye/alçak yaklaşmada hafif silah, MANPADS, FPV ve kamikaze sürü (örn. 2023 Sudan)",
        handicaps: [
          "0–10.000 ft ve 110–180 kt yaklaşma penceresinde yoğun alçak irtifa tehditleri",
          "RF/GNSS güdümlü veya tam otonom AI/optik/fiber-optik sürü tehdidi",
          "Kısa pist yaklaşmasında manevra ve rota değiştirme kısıtı"
        ],
        baseThreatRangeKm: 140
      }
    },

    // ------------------------------------------------------------------------
    // 2. Kilitli Hedef Zarf ve SRR Marjları
    // ------------------------------------------------------------------------
    requirements: {
      minSpeedKt: 335,
      maxSpeedKt: 460,
      minCeilingFt: 30000,
      preferredCeilingFt: 37000,
      targetWeightBandKg: [80, 100],
      targetPowerBandKw: [1.5, 2.0],
      minWeightMarginPct: 15,
      minPowerMarginPct: 20,
      minCoolingMarginPct: 20
    },

    // Merkezi fizik, görev profili ve eşik sabitleri (gizli sihirli sayı yok)
    model: {
      wingAreaM2: 10.0,
      aspectRatio: 8.0,
      oswaldE: 0.80,
      cd0Clean: 0.022,
      podDeltaCd0: 0.003,
      clMax: 1.40,
      waveDragMdd: 0.76,
      waveDragK: 16.0,
      contThrustRatio: 0.90,
      tsfcPerHour: 0.80,
      tropopauseFt: 36089.24,
      lapseExpTroposphere: 0.72,
      machThrustSlope: 0.22,
      machThrustFloor: 0.58,
      emptyMassJetKg: 1250,
      emptyMassTurbopropKg: 920,
      transitDistKm: 300,
      transitSpeedKt: 380,
      transitAltFt: 30000,
      fuelReserveRatio: 0.10,
      speedAllowanceFactor: 1.05,
      climbFuelRefKg: 115,
      climbFuelRefAltFt: 30000,
      enduranceThresholdMin: 60,
      enduranceFailMin: 45,
      tdThreshold: 1.15,
      tdFail: 1.06,
      losFactor: 1.23,
      losThresholdNm: 162,
      serviceCeilingRcFpm: 300,
      speedFailDeltaKt: -15,
      altFailDeltaFt: -2000,
      returnMidReserveFloorKg: 120,
      returnMidFuelOffsetKg: 85,
      escortMidFloorKg: 150,
      iterInitFuelKg: 680,
      iterEscortMidFuelKg: 180,
      iterReturnMidFuelKg: 60,
      scenarioThresholds: {
        sc1RangeRedFailPct: 24,
        sc1RangeRedWarnPct: 35,
        sc2FailSpeedKt: 385,
        sc2FailAltFt: 35000,
        sc2WarnSpeedKt: 400,
        sc2WarnAltFt: 37000,
        sc3WarnSpeedKt: 300,
        sc5FailSpeedKt: 340,
        sc5FailAltFt: 28000,
        sc5WarnSpeedKt: 385,
        sc5WarnAltFt: 31000
      }
    },

    // ------------------------------------------------------------------------
    // 3. 4 Konfigürasyon (Sayfa 1 + Sayfa 2 Motoru)
    // ------------------------------------------------------------------------
    configurations: {
      blok1b: {
        id: "blok1b",
        code: "Blok 1 · Konf. B",
        name: "Blok 1-B (Jet, Pod Taşıyan)",
        priority: "ÖNCELİKLİ (BAZ PROGRAM)",
        isPrimary: true,
        airframeType: "jet",
        hasExternalPods: true,
        baseSpeedFactor: 1.0,
        podDragPenaltyKtPerPod: 8,
        maxCeilingBaseFt: 36500,
        summary: "Ortak refakatçi gövdesi (2,1–2,2 ton MTOW, ~780 kg yakıt, 8–12 kN turbofan sınıfı) + dış pilonlarda EA (~45 kg, 1,1 kW) ve ES (~30 kg, 400 W) podları + gövde altı EO/IR taret ve kompakt SAR/GMTI.",
        envelopeText: "2,1–2,2 ton MTOW · 8–12 kN turbofan · Blok 1 335–420 kt (Tanker 398 kt) / ≥30.000 ft",
        payloadArch: "Harici pilon EA + ES podları, gövde altı EO/IR taret + SAR/GMTI",
        dragAndTurnaround: "Dış pod sürükleme cezası mevcut · standart pilon değişimi",
        rolePriority: "36 ay / 9 kapı öncelikli ana geliştirme hattı (Blok 1)"
      },
      blok2a: {
        id: "blok2a",
        code: "Blok 2 · Konf. A",
        name: "Blok 2-A (Jet, Modüler Burun)",
        priority: "PARALEL / OPSİYONEL",
        isPrimary: false,
        airframeType: "jet",
        hasExternalPods: false,
        baseSpeedFactor: 1.04,
        podDragPenaltyKtPerPod: 0,
        maxCeilingBaseFt: 39000,
        summary: "Aynı ortak refakatçi gövdesi üzerinde dış podsuz <30 dk saha değişimli hızlı sök-tak burun (kör bağlantı / blind-mate konnektör; ES/IRST keşif veya EA karıştırma); düşük sürükleme ile tam 460 kt / 37.000 ft tanker zarfı.",
        envelopeText: "Aynı ortak jet gövde · Dış podsuz tam 460 kt / 37.000 ft zarfı",
        payloadArch: "<30 dk saha değişimli hızlı sök-tak modüler burun (ES/IRST veya EA, blind-mate)",
        dragAndTurnaround: "Sıfır dış pod sürüklemesi · <30 dk saha görev dönüşümü",
        rolePriority: "Ay 25–48 delta geliştirme (+12,5–20,0 M$) · Tam tanker zarfı"
      },
      confc: {
        id: "confc",
        code: "Konfigürasyon C",
        name: "Konfigürasyon C (Mevcut İHA + Pod)",
        priority: "KISA VADELİ YEDEK",
        isPrimary: false,
        airframeType: "turboprop",
        hasExternalPods: true,
        baseSpeedFactor: 0.56,
        podDragPenaltyKtPerPod: 10,
        maxCeilingBaseFt: 28000,
        summary: "Pervaneli/turboprop sınıfı mevcut İHA gövdesine harici pod entegrasyonu. Blok 1 (398 kt) ve Blok 2 (460 kt) jet refakat zarflarına yetişemez; yalnızca alçak hız/nakliye kıyaslaması ve kısa vadeli yedek konsepttir.",
        envelopeText: "Pervaneli/turboprop sınıfı · ~220–265 kt / ≤28.000 ft",
        payloadArch: "Mevcut pilonlara harici ES veya EA podu entegrasyonu",
        dragAndTurnaround: "Yüksek göreceli sürükleme · Jet refakat zarfına yetişemez",
        rolePriority: "Kısa vadeli yedek / hız kısıtı kıyaslama referansı"
      },
      confd: {
        id: "confd",
        code: "Konfigürasyon D",
        name: "Konfigürasyon D (Harcanabilir RF Yemi)",
        priority: "TAMAMLAYICI KONSEPT",
        isPrimary: false,
        airframeType: "decoy",
        hasExternalPods: false,
        baseSpeedFactor: 1.0,
        podDragPenaltyKtPerPod: 0,
        maxCeilingBaseFt: 35000,
        summary: "MALD-J sınıfı harcanabilir RF yemi. Ön bölge temizliği veya çok eksenli saldırıda ek RF aldatma ve sahte hedef üretimi için silahsız sınırı bozmayan tamamlayıcı konsept.",
        envelopeText: "Tek kullanımlık jet yem · 400–500 kt / ön bölge temizliği",
        payloadArch: "Aktif RF aldatıcı / tekrarlayıcı (silahsız, mühimmatsız)",
        dragAndTurnaround: "Harcanabilir · çok eksenli saldırıda SAM ateşini dağıtır",
        rolePriority: "Blok 1 / Blok 2 ile birlikte çalışan tamamlayıcı kuvvet çarpanı"
      }
    },

    // ------------------------------------------------------------------------
    // 4. MOTS Alt Sistem Türleri (Kesin Ağırlık & Güç Değerleri)
    // ------------------------------------------------------------------------
    payloads: {
      es: {
        id: "es",
        name: "Harici Pasif ES/ELINT Podu",
        massKg: 30,
        powerKw: 0.40,
        externalPod: true,
        role: "Geniş bant pasif dinleme, erken uyarı ve tehdit radar yön/konumlama"
      },
      ea: {
        id: "ea",
        name: "Harici EA Karıştırma Podu (AESA)",
        massKg: 45,
        powerKw: 1.10,
        externalPod: true,
        role: "Yüksek güçlü yönlendirilmiş aktif RF karıştırma, nulling/notching"
      },
      eoir: {
        id: "eoir",
        name: "EO/IR Taret",
        massKg: 15,
        powerKw: 0.25,
        externalPod: false,
        role: "Gündüz/gece elektro-optik ve kızılötesi teşhis, pusu doğrulama"
      },
      sar: {
        id: "sar",
        name: "Kompakt SAR/GMTI Radarı",
        massKg: 22,
        powerKw: 0.35,
        externalPod: false,
        role: "Dar alana yönelerek hareketli yer/hava hedef ve Mikro-Doppler tespiti"
      },
      selfprot: {
        id: "selfprot",
        name: "Öz Koruma Paketi (RWR + EH Yöneticisi + Dağıtıcı)",
        massKg: 12,
        powerKw: 0.20,
        externalPod: false,
        role: "Refakatçi platformun kendi HOJ/ARM ve SAM tehdidine karşı çaff/kaçınma koruması"
      },
      cuas: {
        id: "cuas",
        name: "Opsiyonel C-UAS Karıştırma Podu / Blok 2 Burnu",
        massKg: 25,
        powerKw: 0.60,
        externalPod: true,
        role: "ISM/C2 (433/900 MHz, 1.2/2.4/5.8 GHz) + GNSS L1/L2/L5 yönlü sürü karıştırma"
      }
    },

    // ------------------------------------------------------------------------
    // 5. Sayfa 1 — Görev Paylaşımı Bölgeleri & ISR/EH Zinciri Adımları
    // ------------------------------------------------------------------------
    missionZones: [
      {
        id: "main-aircraft",
        title: "Ana Uçakta Kalanlar (Kırmızı Çizgi)",
        badge: "DEVREDİLEMEZ · <1 SN",
        tone: "red",
        summary: "Saniye altı tepki ve 360° gövde kapsaması gerektiren RWR, MAWS, DIRCM ve çaff/flare sistemleri kesinlikle ana uçakta kalır.",
        detail: "Link 16 (TDMA) gecikmesi saniye mertebesinde olduğu için son saniye füze öz savunması refakatçiye devredilemez. Link 16 yalnızca ortak resim (COP), erken tehdit uyarısı ve güvenli rota paylaşımı içindir.",
        items: ["RWR (Radar Uyarı)", "MAWS (Füze Yaklaşma)", "DIRCM (Yönlü IR Karşı Tedbir)", "Çaff / Flare Dağıtıcı"]
      },
      {
        id: "escort-uav",
        title: "Refakatçi Platformun Görevi",
        badge: "SİLAHSIZ JET · ÖN KORİDOR",
        tone: "blue",
        summary: "Ana uçağın önünde, üstünde ve yanal ofsetli koridorda uçarak erken uyarı, pasif/aktif EH ve Link 16 ortak resim desteği sağlar.",
        detail: "Tehdit radarlarının tespit ve kilit menzilini daraltarak ana uçağa kaçış koridoru açar. İz türbülansından ve elektromanyetik dost ateşinden korunmak için önden/üstten/yanal ofsetle görev yapar.",
        items: ["Önden Pasif ES Tarama", "Dar Alan SAR/GMTI + EO/IR", "Yönlü EA Karıştırma", "Link 16 COP & Rota Paylaşımı"]
      },
      {
        id: "out-of-scope",
        title: "Kapsam Dışı Sınırlar",
        badge: "YASAK / HARİÇ",
        tone: "neutral",
        summary: "Platform kesinlikle silahsızdır; taarruz mühimmatı, yer hedefi vurma, son saniye öz koruma ve barış zamanı rutin transit kapsam dışıdır.",
        detail: "Silah entegrasyonunun dışlanması; sertifikasyon, emniyet (MIL-STD-882E), ağırlık/sürükleme ve 36 aylık takvim riskini kontrol altında tutar. Gerektiğinde harcanabilir RF yemi (Konfigürasyon D) silahsız sınırı bozmadan eklenir.",
        items: ["Silah / Taarruz Mühimmatı", "Yer Hedefi Vurma", "Son Saniye Öz Koruma", "Barış Zamanı Rutin Transit"]
      }
    ],

    isrChainSteps: [
      {
        step: 1,
        code: "01 · DİNLE",
        title: "Dinle (ES, Pasif)",
        subsystem: "Harici Pasif ES/ELINT Podu",
        svgHighlight: "sub-es",
        mass: "30 kg",
        power: "400 W",
        emcon: "Tam Pasif (Yayın Yok)",
        what: "Refakatçi platform, ana uçağın 15–30 km önünde sessizce uçarak tehdit radar ve haberleşme yayınlarını geniş bantta dinler.",
        whyOrder: "İlk adım mutlaka pasif olmalıdır: kendi yerimizi belli etmeden (EMCON) tehdit radarını, onun bizi görebileceği menzilin ötesinden tespit eder ve yön/konumlama bilgisini çıkarır."
      },
      {
        step: 2,
        code: "02 · BUL",
        title: "Bul (SAR/GMTI, Dar Alana Yönelerek)",
        subsystem: "Kompakt SAR/GMTI Radarı",
        svgHighlight: "sub-sar",
        mass: "22 kg",
        power: "350 W",
        emcon: "Dar Sektör Kontrollü Yayın",
        what: "Pasif ES'nin işaret ettiği dar tehdit sektörüne yönelerek batarya araçlarını, alçak irtifa hareketli hedefleri veya Mikro-Doppler ile küçük İHA'ları saptar.",
        whyOrder: "360° sürekli radar yayını yapmak yerine yalnızca ES'nin daralttığı kutuya kısa süreli bakılır; böylece güç tasarrufu sağlanır ve düşman ES sensörlerine karşı görünürlük en aza iner."
      },
      {
        step: 3,
        code: "03 · TANI",
        title: "Tanı (EO/IR Taret)",
        subsystem: "EO/IR Taret",
        svgHighlight: "sub-eoir",
        mass: "15 kg",
        power: "250 W",
        emcon: "Pasif Optik / Termal",
        what: "SAR/GMTI koordinatlarına kilitlenen EO/IR taret; hedefin gerçek bir SAM/MANPADS pususu mu yoksa sivil/sahte bir unsur mu olduğunu görsel ve termal olarak doğrular.",
        whyOrder: "Yanlış alarm nedeniyle ana uçağın görev iptali veya gereksiz aktif EA yayını yapması engellenir; özellikle ileri meydan iniş öncesi 5–15 km pusu taramasında kesin teşhis sağlar."
      },
      {
        step: 4,
        code: "04 · PAYLAŞ",
        title: "Paylaş (Link 16) & Aktif EA Tepkisi",
        subsystem: "Link 16 + LOS/BLOS Veri Bağı (& EA Podu ~45 kg / 1,1 kW)",
        svgHighlight: "sub-link16",
        mass: "Temel Aviyonik (+45 kg EA)",
        power: "Temel (+1,1 kW EA)",
        emcon: "TDMA COP + Kontrollü EA",
        what: "Doğrulanan tehdit resmi saniye mertebesinde Link 16 üzerinden ana uçağa ve komuta ağına aktarılır; gerekiyorsa EA podu nulling/notching korumasıyla tehdit radarını karıştırır.",
        whyOrder: "Link 16 gecikmesi nedeniyle bu paylaşım son saniye füze savunması için değil, ana uçağa erken kaçış rotası açmak ve EA şemsiyesiyle burn-through mesafesini daraltmak içindir."
      }
    ],

    // ------------------------------------------------------------------------
    // 6. Hazır Ön Ayarlar (Sayfa 2)
    // ------------------------------------------------------------------------
    presets: {
      b1_full: {
        label: "Blok 1 Tam Paket",
        aircraft: "kc135r",
        config: "blok1b",
        protoMode: "full",
        formation: 1,
        decoy: false,
        mtow: 2.15,
        thrust: 12.0,
        genPower: 4.0,
        altDerate: 25,
        payloadCap: 155,
        coolCap: 4.0,
        payloads: { es: true, ea: true, eoir: true, sar: true, selfprot: true, cuas: false },
        eaBeams: 1,
        eaNulling: true,
        microDoppler: true,
        insZero: true,
        fwdOffset: 18,
        latOffset: 6,
        altOffset: 2000,
        blanking: true
      },
      b1_p1: {
        label: "Blok 1 P1 ISR",
        aircraft: "a400m",
        config: "blok1b",
        protoMode: "p1",
        formation: 1,
        decoy: false,
        mtow: 2.15,
        thrust: 11.5,
        genPower: 3.4,
        altDerate: 25,
        payloadCap: 155,
        coolCap: 3.4,
        payloads: { es: true, ea: false, eoir: true, sar: true, selfprot: true, cuas: false },
        eaBeams: 1,
        eaNulling: true,
        microDoppler: true,
        insZero: true,
        fwdOffset: 15,
        latOffset: 5,
        altOffset: 2000,
        blanking: true
      },
      b1_p2: {
        label: "Blok 1 P2 EH",
        aircraft: "kc135r",
        config: "blok1b",
        protoMode: "p2",
        formation: 1,
        decoy: false,
        mtow: 2.15,
        thrust: 12.0,
        genPower: 3.6,
        altDerate: 25,
        payloadCap: 155,
        coolCap: 3.6,
        payloads: { es: true, ea: true, eoir: false, sar: false, selfprot: true, cuas: false },
        eaBeams: 1,
        eaNulling: true,
        microDoppler: false,
        insZero: true,
        fwdOffset: 20,
        latOffset: 7,
        altOffset: 2500,
        blanking: true
      },
      b2_nose: {
        label: "Blok 2 Modüler Burun",
        aircraft: "kc135r",
        config: "blok2a",
        protoMode: "full",
        formation: 2,
        decoy: true,
        mtow: 2.20,
        thrust: 12.0,
        genPower: 4.4,
        altDerate: 25,
        payloadCap: 165,
        coolCap: 4.4,
        payloads: { es: true, ea: true, eoir: true, sar: true, selfprot: true, cuas: false },
        eaBeams: 1,
        eaNulling: true,
        microDoppler: true,
        insZero: true,
        fwdOffset: 22,
        latOffset: 8,
        altOffset: 3000,
        blanking: true
      },
      conf_c: {
        label: "Konfigürasyon C Kıyas",
        aircraft: "kc135r",
        config: "confc",
        protoMode: "full",
        formation: 1,
        decoy: false,
        mtow: 1.60,
        thrust: 10.0,
        genPower: 2.6,
        altDerate: 30,
        payloadCap: 120,
        coolCap: 2.6,
        payloads: { es: true, ea: true, eoir: true, sar: false, selfprot: true, cuas: false },
        eaBeams: 1,
        eaNulling: true,
        microDoppler: false,
        insZero: true,
        fwdOffset: 10,
        latOffset: 4,
        altOffset: 1000,
        blanking: true
      }
    },

    // ------------------------------------------------------------------------
    // 7. 5 Görev & Tehdit Senaryosu (Sayfa 3 + Sayfa 5)
    // ------------------------------------------------------------------------
    scenarios: [
      {
        id: "sc1",
        code: "SENARYO 1",
        shortTitle: "KC-135R Yüksek İrtifa Refakati",
        title: "Senaryo 1 — KC-135R Yüksek İrtifa Refakati (460 kt, 30.000 ft)",
        recommendedAircraft: "kc135r",
        reqSpeedKt: 460,
        reqAltFt: 30000,
        mainAltFt: 30000,
        scaleKm: 240,
        threatSummary: "Uzun menzilli çok bantlı IADS SAM + 200–300+ km HVAA avcısı (geç açılan aktif arayıcı / pitbull) + pasif IRST+ESM pususu uyarısı.",
        phases: [
          {
            name: "1. Dinle",
            what: "KC-135R 460 kt ve 30.000 ft irtifada ikmal koridoruna girerken, uzun menzilli çok bantlı IADS SAM arama radarı ve 240 km mesafedeki HVAA avcısı yaklaşmaktadır.",
            why: "Pasif ES/ELINT podu sessizce tarama yaparak çok bantlı IADS yayınını ve düşman avcısının veri bağı/radar geçişini erken safhada yakalar."
          },
          {
            name: "2. Bul",
            what: "Pasif ES kerterizleri ile SAM bataryası konumlanırken, 200–300+ km menzilli HVAA avcısının pasif IRST+ESM pususu ihtimaline karşı ön sektör izlenir.",
            why: "Kompakt SAR/GMTI dar sektöre yönelerek yerdeki mobil batarya unsurunu teyit eder; pasif avcı pususuna karşı yüksek irtifa koridoru sürekli taranır."
          },
          {
            name: "3. Tanı",
            what: "Tehdit sınıfı doğrulanır: yüksek RCS ve motor JEM imzasına sahip KC-135R için HVAA avcısının geç açılan aktif arayıcısı (pitbull) kritik risk oluşturur.",
            why: "ES parametre kütüphanesi ve EO/IR doğrulaması tehdidi sınıflandırır; refakatçi platform hızını koruyarak ön koridorda pozisyon tutmalıdır."
          },
          {
            name: "4. Paylaş & Tepki",
            what: "Link 16 ortak resmiyle KC-135R'ye erken kaçış rotası iletilir; EA podu SAM/avcı yönünde karıştırma hüzmesi açarak tespit/kilit menzilini daraltır.",
            why: "Nulling/notching ile ana uçak yönü korunur; pitbull safhasında füze ana uçağa yaklaşırsa saniye altı RWR/çaff-flare öz koruması ana uçakta devreye girer."
          },
          {
            name: "5. Sonuç",
            what: "Burn-through mesafesi daraltıldığı için KC-135R kilit zarfına girmeden güvenli dönüş koridoruna çıkar ve görevi hayatta kalarak sürdürür.",
            why: "460 kt hız uyumu, ES+EA uyumu ve nulling/blanking disiplini birlikte sağlandığında refakatçi gerçek bir kuvvet çarpanına dönüşür."
          }
        ]
      },
      {
        id: "sc2",
        code: "SENARYO 2",
        shortTitle: "A400M Transit + İleri Meydan İniş",
        title: "Senaryo 2 — A400M Transit + İleri Meydan İniş-Kalkış (390–410 kt, 37.000 ft → Alçak)",
        recommendedAircraft: "a400m",
        reqSpeedKt: 400,
        reqAltFt: 37000,
        mainAltFt: 37000,
        scaleKm: 180,
        threatSummary: "İnişten 10–15 dk önce 5–15 km yarıçapta Left-of-Launch pusu taraması; yaklaşmada pasif IIR/çift bantlı MANPADS (3–8 sn) ve optik SACLOS.",
        phases: [
          {
            name: "1. Dinle",
            what: "A400M 37.000 ft / 400 kt transit sonrası ileri meydana alçalmaya hazırlanırken, refakatçi inişten 10–15 dk önce meydana önden ulaşır.",
            why: "Pasif ES/ELINT podu meydan çevresindeki uçaksavar ve orta menzilli SAM yayınlarını dinler; 37.000 ft transit için R05 güç/soğutma marjı devrededir."
          },
          {
            name: "2. Bul",
            what: "Refakatçi platform, pist etrafındaki 5–15 km yarıçaplı kritik yaklaşma halkasında Left-of-Launch pusu taraması icra eder.",
            why: "Kompakt SAR/GMTI radarı gizlenmiş hareketli araçları ve pusu mevzilerini yerden fırlatma gerçekleşmeden önce (Left-of-Launch) saptar."
          },
          {
            name: "3. Tanı",
            what: "Yaklaşma hattında pasif IIR/çift bantlı MANPADS ekibi ve RF yayını yapmayan optik güdümlü SACLOS mevzisi tespit edilir.",
            why: "EO/IR taret pusu unsurunu optik/termal olarak doğrular; optik SACLOS ve pasif IIR MANPADS için RF EA karıştırmanın etkisiz olduğu netleştirilir."
          },
          {
            name: "4. Paylaş & Tepki",
            what: "Link 16 ile pusu koordinatları A400M'ye iletilerek yaklaşma açısı değiştirilir; kalan ani 3–8 sn MANPADS fırlatmasında ana uçak kendi MAWS+DIRCM+flare sistemini ateşler.",
            why: "Link 16 gecikmesi 3–8 sn pencereye yetişemeyeceği için son saniye öz koruma ana uçakta kalır; optik SACLOS'a karşı tek çözüm yaklaşma açısı değişikliğidir."
          },
          {
            name: "5. Sonuç",
            what: "A400M pusu sektörünü pas geçip güvenli koridordan inişini tamamlar; Left-of-Launch erken tarama + ana uçak öz koruması birlikte başarı sağlar.",
            why: "37.000 ft zarfı, SAR/GMTI + EO/IR ikilisi ve ana uçak öz koruma kırmızı çizgisinin korunması belirleyicidir."
          }
        ]
      },
      {
        id: "sc3",
        code: "SENARYO 3",
        shortTitle: "C-130 Tahliye + Kamikaze İHA Sürüsü",
        title: "Senaryo 3 — C-130 Tahliye + Kamikaze İHA Sürüsü (0–10.000 ft, 110–180 kt)",
        recommendedAircraft: "c130",
        reqSpeedKt: 335,
        reqAltFt: 10000,
        mainAltFt: 6500,
        scaleKm: 60,
        hasSubmodes: true,
        threatSummary: "Alt mod 3A (RF/GNSS/Mesh sürü — C-UAS podu gerekir) vs Alt mod 3B (Tam otonom AI/optik veya fiber-optik sürü — RF etkisiz, Mikro-Doppler + yer C-UAS ağı veya pas geçirme).",
        phases: [
          {
            name: "1. Dinle",
            what: "C-130 tahliye yaklaşması için 0–10.000 ft bandında 110–180 kt hıza düşerken çoklu kamikaze/FPV İHA sürüsü yaklaşmaktadır.",
            why: "3A modunda ES/C-UAS alıcısı ISM/C2 (433/900 MHz, 1.2/2.4/5.8 GHz) ve GNSS kanallarını saptar; 3B otonom/fiber-optik sürüde RF yayını yoktur."
          },
          {
            name: "2. Bul",
            what: "0,01 m² çok düşük RCS değerine sahip küçük kamikaze İHA'lar alçak irtifa yer yansıması (clutter) içinde sürüyü oluşturur.",
            why: "SAR/GMTI Mikro-Doppler modu pervane imzasından 0,01 m² hedefleri ayırır; Blok 2 IRST optik/termal iz sürümüyle sessiz 3B sürüyü yakalar."
          },
          {
            name: "3. Tanı",
            what: "Sürünün RF/GNSS güdümlü (3A) mü yoksa RF'ye bağışık tam otonom AI/optik veya fiber-optik (3B) mi olduğu sınıflandırılır.",
            why: "EO/IR taret sürü yoğunluğunu ve yaklaşma vektörünü doğrular; standart yüksek güçlü radar EA podunun ISM/C2 sürü bantlarında etkisiz olduğu görülür."
          },
          {
            name: "4. Paylaş & Tepki",
            what: "3A'da C-UAS podu/burnu ISM/C2 + GNSS yönlü karıştırma açar ve C-130 saf INS ile yaklaşır; 3B'de yer C-UAS ağı açıksa Link 16 hedefleme gözü olunur, kapalıysa iniş iptal edilip pas geçilir.",
            why: "Platform silahsız olduğu için kinetik/lazer imha yapmaz; 3B'de yer HPM/parçacıklı top/lazer ağı yoksa silahsız sınır gereği C-130'a derhal pas geçirme verilir."
          },
          {
            name: "5. Sonuç",
            what: "Doğru görev yükü ve doktrin uygulandığında C-130 sürünün ölümcül 0–10.000 ft penceresinden zarar görmeden çıkar.",
            why: "C-UAS podu (3A), Mikro-Doppler + IRST (3B) ve silahsız doktrin sınırına sadakat bu senaryoda belirleyicidir."
          }
        ]
      },
      {
        id: "sc4",
        code: "SENARYO 4",
        shortTitle: "Çok Eksenli Saldırı & HOJ/ARM Füzesi",
        title: "Senaryo 4 — Çok Eksenli Saldırı & HOJ/ARM Füzesi (1'li vs 2'li Kol + RF Yemi)",
        recommendedAircraft: "kc135r",
        reqSpeedKt: 460,
        reqAltFt: 30000,
        mainAltFt: 30000,
        scaleKm: 220,
        threatSummary: "İki eksenden eşzamanlı SAM + refakatçiye kilitlenen HOJ/ARM füzesi; 1'li kolda hüzme bölme ERP düşüşü ve blinking boşluğu vs 2'li kol (TDOA/FDOA) + Konfigürasyon D RF yemi.",
        phases: [
          {
            name: "1. Dinle",
            what: "İki farklı eksenden (kuzey ve güney) eşzamanlı uzun menzilli SAM bataryaları yayın açar; 2'li refakatçi kolu varsa iki platform arası TDOA/FDOA pasif konumlama yapılır.",
            why: "Tek refakatçide yalnızca açısal kerteriz alınırken, 2'li kol zaman/frekans farkı (TDOA/FDOA) ile batarya koordinatlarını hızla hassaslaştırır."
          },
          {
            name: "2. Bul",
            what: "Kuzey bataryası refakatçinin aktif EA yayınına kilitlenen bir HOJ/ARM (karıştırmaya güdümlü / anti-radyasyon) füzesi fırlatır.",
            why: "Refakatçi üzerindeki Öz Koruma Paketi (RWR) yaklaşan HOJ/ARM tehdidini saptar ve tehdit yöneticisini uyarır."
          },
          {
            name: "3. Tanı",
            what: "1'li refakatçi hem iki SAM eksenine AESA hüzmesini bölmek (ERP düşüşü) hem de HOJ/ARM'den kaçınmak için yayını kesmek (blinking) zorunda kalır.",
            why: "Blinking sırasında tek refakatçili tasarımda ana uçak üzerinde tehlikeli perdeleme boşluğu doğar; 2'li kolda ikinci platform EA şemsiyesini kesintisiz devralır."
          },
          {
            name: "4. Paylaş & Tepki",
            what: "Tehdit altındaki refakatçi blinking + çaff dağıtımı + yüksek G kaçınma manevrası yaparken, 2'li kolun diğer üyesi ve varsa Konfigürasyon D RF yemi SAM ateşini üstlenir/dağıtır.",
            why: "Öz Koruma Paketi (12 kg, 200 W) refakatçiyi kurtarır; 2'li kol ve Konf. D RF yemi ana uçağın koruma şemsiyesinin hiç kopmamasını sağlar."
          },
          {
            name: "5. Sonuç",
            what: "HOJ/ARM füzesi şaşırtılır ve iki eksenli SAM baskısı altında ana uçak güvenli koridorda tutulur.",
            why: "Çok eksenli + HOJ/ARM senaryosunda tam başarı için 2'li kol, Öz Koruma Paketi ve tercihen Konfigürasyon D RF yemi gerekir."
          }
        ]
      },
      {
        id: "sc5",
        code: "SENARYO 5",
        shortTitle: "İleri IADS & İç Tehdit Testi",
        title: "Senaryo 5 — İleri IADS & İç Tehdit Testi (Bistatik, PCL, GNSS Spoofing, Emniyet)",
        recommendedAircraft: "a400m",
        reqSpeedKt: 400,
        reqAltFt: 32000,
        mainAltFt: 32000,
        scaleKm: 200,
        threatSummary: "Bistatik 60–90° çapraz SAM pususu, Pasif Radar (PCL — FM/TV/GSM-5G yansıması), GNSS Spoofing / C2 kesilmesi (saf INS + RTB + zeroization) ve canlı Fratricide/İz Türbülansı testi.",
        phases: [
          {
            name: "1. Dinle",
            what: "Verici ile alıcısı 60–90° ayrık konumlanan bistatik SAM pususu ve FM/TV/GSM-5G yansımalarını kullanan Pasif Radar (PCL) sahası aktiftir.",
            why: "PCL kendi radar yayını yapmadığından klasik ES/EA etkisiz kalır; pasif ES yalnızca bistatik vericiyi görür, gizli alıcı açısı taktik rota planıyla aşılır."
          },
          {
            name: "2. Bul",
            what: "Düşman yoğun GNSS Spoofing (sahte uydu konumu) ve C2 veri bağı karıştırması başlatır; aynı anda refakatçinin mevcut ofset ve blanking ayarları test edilir.",
            why: "Saf INS/RTB otonomisi GNSS sapmasını algılayıp uydu verisini reddeder; hatalı geometride (arka/alt ofset veya nulling kapalı) iç emniyet alarmları tetiklenir."
          },
          {
            name: "3. Tanı",
            what: "Bistatik 60–90° yan yansıma koridoru ve PCL verici kuleleri (FM/TV/GSM-5G) haritalanır; C2 kaybı durumunda görev güvenlik protokolü doğrulanır.",
            why: "EA–ES Blanking (R01) kapalıysa ES kendi yayınımızla körleşir; nulling/notching kapalıysa ana uçağa elektromanyetik dost ateşi (R06) oluşur."
          },
          {
            name: "4. Paylaş & Tepki",
            what: "Ana uçak ve refakatçi bistatik/PCL gölge koridoruna kayar; C2 tamamen kesilirse refakatçi saf INS ile eve dönüşe (RTB) geçer ve düşme riskinde kripto sıfırlama (zeroization) uygular.",
            why: "İleri IADS ortamında kaba güç karıştırma yerine taktik rota ayrımı, güvenli geometri (iz türbülansı dışı) ve otonom INS + zeroization hayati önemdedir."
          },
          {
            name: "5. Sonuç",
            what: "İç emniyet ihlali (EMC/Fratricide/İz Türbülansı) yoksa ve INS/RTB + zeroization aktifse platform güvenli biçimde görevini tamamlar veya üsse döner.",
            why: "Bu senaryo, sistem mühendisliği tasarımındaki gizli güvenlik ve siber/seyir açıklarını canlı olarak sınar."
          }
        ]
      }
    ],

    // ------------------------------------------------------------------------
    // 8. 36 Aylık MIL-STD-1521B Takvimi & 11 Kapı (Blok 1: 9 + Blok 2: 2)
    // ------------------------------------------------------------------------
    gantt: {
      totalMonths: 48,
      bars: [
        { id: "b1-req", track: "Blok 1", label: "Sistem Gereksinimleri & Tasarım (SRR → CDR)", start: 0, end: 18, color: "accent" },
        { id: "b1-eng", track: "Blok 1", label: "Motor Tedariki (2 + 1 yedek · PDR Sipariş)", start: 13, end: 22, color: "amber" },
        { id: "b1-pod", track: "Blok 1", label: "Pod ve Link 16 Tedariki (PDR Sipariş)", start: 13, end: 27, color: "amber" },
        { id: "b1-mfg", track: "Blok 1", label: "İmalat / P0 Yapısal / SIL-HIL Entegrasyon", start: 17, end: 25, color: "amber" },
        { id: "b1-flt", track: "Blok 1", label: "Paralel Uçuş Testi [P1 20–25 + P2 15–20 + son 2–3 çapraz sorti]", start: 27, end: 34, color: "green" },
        { id: "b1-qual", track: "Blok 1", label: "Denetim & Kalifikasyon (FCA → FQR)", start: 35, end: 36, color: "navy" },
        { id: "b2-des", track: "Blok 2", label: "Blok 2 Modüler Burun (Delta-PDR & Delta-CDR)", start: 25, end: 33, color: "teal" },
        { id: "b2-tst", track: "Blok 2", label: "Blok 2 Burun İmalat, Blind-Mate & Delta-FQR", start: 33, end: 48, color: "teal" }
      ],
      gates: [
        {
          id: "G01", code: "SRR", name: "Sistem Gereksinimleri Gözden Geçirmesi (SRR)", block: "Blok 1", month: 3, monthLabel: "Ay 3",
          criteria: [
            "Blok 1 uçuş zarfının 335–420 kt / 9.000–37.000 ft ve KC-135R tanker ikmal penceresinin 398 kt TAS (275 KCAS / 25.000 ft) olarak dondurulması; Blok 2 460 kt hedefinin tanımlanması",
            "Sorti bazlı ~80–100 kg / 1,5–2,0 kW SWaP-C bütçesi, min. %15 ağırlık ve %20 güç-soğutma marjı onayı",
            "Silahsız sınır ve ana uçak öz koruma kırmızı çizgisinin sözleşmeye bağlanması"
          ],
          standards: ["MIL-STD-1521B", "MIL-STD-882E"]
        },
        {
          id: "G02", code: "SDR", name: "Sistem Tasarım Gözden Geçirmesi (SDR)", block: "Blok 1", month: 6, monthLabel: "Ay 6",
          criteria: [
            "Ortak refakatçi gövdesi (~2,15 ton MTOW) ve 8–12 kN turbofan sınıfı seçimi: 398 kt TAS tanker ikmal penceresinde 10 kN sınır (T/D≈1,15), 11–12 kN rahat marj verir; kesin itki PDR CFD pod sürüklemesiyle kilitlenir",
            "MOTS görev yükü arayüzlerinin (ES, EA, EO/IR, SAR/GMTI, Öz Koruma, Link 16) ve Blok 1-B dış pilon mimarisinin belirlenmesi",
            "P1 (ISR) ve P2 (EH) asimetrik görev yükü + balast stratejisinin onayı (K1)"
          ],
          standards: ["MIL-STD-1521B", "MIL-HDBK-1763", "STANAG 4586"]
        },
        {
          id: "G03", code: "SSR", name: "Yazılım Belirtim Gözden Geçirmesi (SSR)", block: "Blok 1", month: 8, monthLabel: "Ay 8",
          criteria: [
            "Uçuş kontrol, saf INS/RTB otonomi ve kripto sıfırlama (zeroization) yazılım isterleri",
            "EA–ES Blanking zaman/frekans paylaşım protokolü (R01) ve nulling/notching mantığı",
            "Link 16 (STANAG 5516) ve YKİ (STANAG 4586) mesaj sözlüklerinin dondurulması"
          ],
          standards: ["MIL-STD-1521B", "DO-178C", "STANAG 4586", "STANAG 5516"]
        },
        {
          id: "G04", code: "PDR", name: "Ön Tasarım Gözden Geçirmesi (PDR)", block: "Blok 1", month: 12, monthLabel: "Ay 12",
          criteria: [
            "CFD aerodinamik/sürükleme analizi, dış pilon yükleri ve 30–37k ft termal düşüş (R05) doğrulaması",
            "Uzun tedarikli erken siparişlerin bağlanması (3× motor, FCC/aviyonik, EA/ES podu ve Link 16 · 9,9–17,7 M$): motor hedef Ay 22 (en geç Ay 24), pod/Link 16 ≤ Ay 27 teslim şartı",
            "Ön EMC/EMI anten yerleşimi, ana uçak dost ateşi (R06) önleme, Soft Tooling (K2) ve SIL/HIL tasarım onayı"
          ],
          standards: ["MIL-STD-1521B", "MIL-STD-461G", "MIL-STD-464D", "DO-254"]
        },
        {
          id: "G05", code: "CDR", name: "Kritik Tasarım Gözden Geçirmesi (CDR)", block: "Blok 1", month: 18, monthLabel: "Ay 18",
          criteria: [
            "Gövde, pilon, kablaj ve soğutma üretim çizimlerinin %100 serbest bırakılması",
            "P0 yapısal/yer/EMC test gövdesi + P1/P2 uçuş prototipi üretim hazırlığı",
            "Ön uçuşa elverişlilik (MIL-HDBK-516C) ve sistem emniyeti (MIL-STD-882E) izlenebilirliği"
          ],
          standards: ["MIL-STD-1521B", "MIL-HDBK-516C", "MIL-STD-810H", "DO-178C", "DO-254"]
        },
        {
          id: "G06", code: "TRR", name: "Test Hazırlık Gözden Geçirmesi (TRR)", block: "Blok 1", month: 25, monthLabel: "Ay 25",
          criteria: [
            "Ay 17–25 döneminde tamamlanan imalat, P0 statik/GVT yapısal testi ve kablolu RF / EMC oda doğrulaması",
            "SIL/HIL laboratuvarında (12,0–22,0 M$ kesintisiz bütçe) yazılım, lost-link ve blanking senaryolarının %100 geçilmesi",
            "8 ayda 35–45 sortilik uçuş test kartlarının ve yer kontrol emniyet prosedürlerinin onayı (K4)"
          ],
          standards: ["MIL-STD-1521B", "MIL-STD-461G", "MIL-STD-464D", "MIL-STD-810H"]
        },
        {
          id: "G07", code: "FRR", name: "Uçuş Hazırlık Gözden Geçirmesi (FRR)", block: "Blok 1", month: 26, monthLabel: "Ay 26",
          criteria: [
            "P1 (ISR + balast) ve P2 (EH + balast) prototiplerinde motor çalıştırma, taksi ve RF bağışıklık testleri",
            "Uçuş sonlandırma, saf INS/RTB yedekliliği ve iz türbülansı ofset limitlerinin sertifikasyonu (Aşama 1 zarf Ay 26 / Aşama 2 EH en geç Ay 30)",
            "İlk uçuş ve paralel uçuş test kampanyası (Ay 27–34) uçuş izninin verilmesi"
          ],
          standards: ["MIL-STD-1521B", "MIL-HDBK-516C", "MIL-STD-882E"]
        },
        {
          id: "G08", code: "FCA", name: "İşlevsel Konfigürasyon Denetimi (FCA)", block: "Blok 1", month: 35, monthLabel: "Ay 35",
          criteria: [
            "Paralel uçuş testinin tamamlanması (Ay 27–34): P1 (20–25 sorti) + P2 (15–20 sorti) + son 2–3 çapraz sorti",
            "Canlı J/S burn-through daralması, blanking, nulling/notching ve Link 16 COP doğrulaması",
            "Tüm SRR gereksinimlerinin test raporlarıyla birebir doğrulanması"
          ],
          standards: ["MIL-STD-1521B", "STANAG 5516", "MIL-HDBK-1763"]
        },
        {
          id: "G09", code: "FQR", name: "Biçimsel Kalifikasyon Gözden Geçirmesi (FQR)", block: "Blok 1", month: 36, monthLabel: "Ay 36",
          criteria: [
            "Blok 1-B tam sistem kalifikasyonu ve fiziksel/işlevsel konfigürasyon temel çizgisinin kapatılması",
            "Seri üretim teknik veri paketi (TDP), bakım/idame dokümantasyonu ve eğitim paketinin teslimi",
            "36. ay itibarıyla operasyonel kabul ve Blok 2 delta hattına tam aktarım"
          ],
          standards: ["MIL-STD-1521B", "MIL-HDBK-516C", "MIL-STD-810H", "MIL-STD-882E"]
        },
        {
          id: "G10", code: "Δ-PDR/CDR", name: "Blok 2 Delta-PDR & Delta-CDR (Modüler Burun)", block: "Blok 2", month: 30, monthLabel: "Ay 25–33",
          criteria: [
            "Aynı ortak gövdede dış podsuz <30 dk saha değişimli hızlı sök-tak burun mekanik/elektrik tasarımı",
            "Kör bağlantı (blind-mate) güç, RF, soğutma ve veri konnektörü kalifikasyon tasarımı",
            "ES/IRST keşif burnu ile EA karıştırma burnu için sıfır dış sürükleme (460 kt / 37.000 ft) CFD onayı"
          ],
          standards: ["MIL-STD-1521B", "MIL-STD-464D", "MIL-STD-810H", "DO-254"]
        },
        {
          id: "G11", code: "Δ-TRR/FQR", name: "Blok 2 Delta-TRR/FRR & Delta-FQR", block: "Blok 2", month: 44, monthLabel: "Ay 40–48",
          criteria: [
            "2× Modüler Burun & IRST prototipinin yer titreşim, blind-mate tekrarlı sök-tak ve EMC testi",
            "460 kt / 37.000 ft tam tanker zarfında uçuş doğrulaması ve IRST pasif tehdit tespiti",
            "Ay 48 itibarıyla Blok 2-A modüler burun konfigürasyonunun biçimsel kalifikasyonu"
          ],
          standards: ["MIL-STD-1521B", "MIL-HDBK-516C", "MIL-STD-461G", "STANAG 4586"]
        }
      ]
    },

    // ------------------------------------------------------------------------
    // 9. Bütçe & Tasarruf Kaldıraçları (M$ — Rev 5 Doğrulanmış Aralıklar)
    // ------------------------------------------------------------------------
    budget: {
      baseTotal: { hw: [26.2, 50.1], nre: [39.5, 62.5], total: [65.7, 112.6] },
      optTotal: { hw: [22.0, 41.3], nre: [33.5, 52.5], total: [55.5, 93.8] },
      savingsRange: [10.2, 18.8],
      savingsPctRange: [15.5, 16.7],
      levers: [
        {
          id: "k1",
          code: "K1",
          name: "Asimetrik Görev Yükü (P1 ISR / P2 EH + Balast)",
          saving: [4.2, 8.8],
          affects: "hw",
          detail: "2 uçan prototipte tüm pahalı sensörleri çiftlemek yerine P1'e ISR + balast, P2'ye EH + balast takılır; son 2–3 çapraz sortiyle tam entegrasyon doğrulanır."
        },
        {
          id: "k2",
          code: "K2",
          name: "Soft Tooling (Min. 5 Gövde Kapasiteli Kalıp)",
          saving: [2.0, 3.0],
          affects: "nre_tooling",
          detail: "Prototip aşamasında yüksek maliyetli seri üretim çelik kalıpları yerine min. 5 gövde çıkarabilen kompozit soft tooling kullanılır."
        },
        {
          id: "k4",
          code: "K4",
          name: "CFD + SIL/HIL + Kablolu RF + 35–45 Sorti Optimizasyonu",
          saving: [4.0, 7.0],
          affects: "nre_eng_test",
          detail: "SIL/HIL bütçesi (12,0–22,0 M$) KESİNTİSİZ korunarak; CFD, kablolu RF ve 8 ayda 35–45 hedefli sorti ile gövde mühendisliği ve uçuş test maliyeti düşürülür."
        }
      ],
      rejectedLevers: [
        { code: "K3", name: "Sivil motor / ticari YKİ kullanımı", reason: "Elendi — ITAR/ihracat kısıtı ve askeri uçuşa elverişlilik kalifikasyon riski (FJ44 yalnızca 8–12 kN itki sınıfı referansı olarak alınmıştır, sivil motor seçimi değildir)." },
        { code: "K5", name: "GFE / platform veya sensör kiralama", reason: "Elendi — Dış kurum takvim bağımlılığı 36 aylık kritik yolu kırar." },
        { code: "K6", name: "P0 yapısal/EMC yer test gövdesinin iptali", reason: "Elendi — Uçan P1/P2 prototiplerinde yapısal hasar ve yüksek program kayıp riski." }
      ],
      blok2Option: {
        id: "blok2",
        name: "Opsiyonel Blok 2 — Modüler Burun & IRST (Ay 25–48)",
        total: [12.5, 20.0],
        breakdown: "Delta-NRE 8,5–13,0 M$ (Blok 2 hazırlığı) + 2× Modüler Burun & IRST 4,0–7,0 M$"
      },
      hwItems: [
        { name: "Ortak Refakatçi Gövdesi (teklifle netleşecek)", qty: "×2 (P1, P2)", opt: [6.0, 11.0], base: [6.0, 11.0] },
        { name: "Turbofan İtki Sistemi (8–12 kN sınıfı · teklifle teyit)", qty: "×3 (2 + 1 yedek)", opt: [3.0, 4.8], base: [3.0, 4.8] },
        { name: "FCC / Temel Aviyonik Paketi", qty: "×2", opt: [0.8, 1.8], base: [0.8, 1.8] },
        { name: "Link 16 + LOS/BLOS Veri Bağı", qty: "×2", opt: [2.4, 4.6], base: [2.4, 4.6] },
        { name: "Harici Pasif ES/ELINT Podu", qty: "×2", opt: [2.4, 4.0], base: [2.4, 4.0] },
        { name: "EO/IR Taret", qty: "×1 (Baz: ×2)", opt: [1.2, 2.0], base: [2.4, 4.0], k1Delta: [1.2, 2.0] },
        { name: "Kompakt SAR/GMTI Radarı (teklifle netleşecek)", qty: "×1 (Baz: ×2)", opt: [0.6, 2.5], base: [1.2, 5.0], k1Delta: [0.6, 2.5] },
        { name: "Harici EA Karıştırma Podu (AESA)", qty: "×1 (Baz: ×2)", opt: [1.3, 2.5], base: [2.6, 5.0], k1Delta: [1.3, 2.5] },
        { name: "Öz Koruma Paketi (RWR+Yönetici+Dağıtıcı)", qty: "×1 (Baz: ×2)", opt: [1.1, 1.8], base: [2.2, 3.6], k1Delta: [1.1, 1.8] },
        { name: "P0 Yer / Yapısal / EMC Test Gövdesi", qty: "×1", opt: [1.3, 2.3], base: [1.3, 2.3] },
        { name: "Yer Kontrol İstasyonu (YKİ · STANAG 4586)", qty: "×1", opt: [1.0, 2.0], base: [1.0, 2.0] },
        { name: "Yedek Parça & İlk Sarf Paketi (%7–10 donanım)", qty: "×1 (Ortak)", opt: [0.9, 2.0], base: [0.9, 2.0] }
      ],
      nreItems: [
        { name: "Sistem Mühendisliği & Gövde Tasarımı", qty: "Blok 1 NRE", opt: [9.0, 11.5], base: [10.5, 14.0], lever: "k4" },
        { name: "Program Yönetimi, Kalite & Uçuşa Elverişlilik (~%12)", qty: "PMO · EVM · Sertifikasyon", opt: [3.0, 4.5], base: [3.0, 4.5], lever: null },
        { name: "Yazılım, Aviyonik & SIL/HIL Laboratuvarı (KESİNTİSİZ)", qty: "Blok 1 NRE", opt: [12.0, 22.0], base: [12.0, 22.0], lever: null },
        { name: "Soft Tooling & İmalat Kalıpları", qty: "Min. 5 gövde", opt: [3.0, 5.0], base: [5.0, 8.0], lever: "k2" },
        { name: "Yer, EMC/EMI & Uçuş Test Kampanyası (FTI dahil · 35–45 sorti)", qty: "P0 + P1 + P2", opt: [6.5, 9.5], base: [9.0, 14.0], lever: "k4" }
      ],
      benchmarks: [
        {
          name: "Optimize Blok 1 Programı (Rev 5 · Hedef 75 M$, Risk Üstü 93,8 M$)",
          min: 55.5,
          max: 93.8,
          unit: "M$ (Program Toplamı)",
          note: "Rev 5: NRE + 3 gövde + 2+1 motor + MOTS görev yükleri dahil komple 36 aylık program (ort. 74,7 M$)"
        },
        {
          name: "EA-18G Growler (İnsanlı EH Savaş Uçağı)",
          min: 67.0,
          max: 90.0,
          unit: "M$/uçak",
          note: "Yalnızca tek bir insanlı uçak tedarik birim maliyeti (ABD kaynaklı yaklaşık)"
        },
        {
          name: "AN/ALQ-249 NGJ-MB (Harici Yeni Nesil Karıştırma Pod Seti)",
          min: 45.4,
          max: 45.4,
          unit: "~45,4 M$/set",
          note: "2 pod = 1 set (platform hariç; lot ve teknik kaynak doğrulanmalı)"
        }
      ]
    },

    // ------------------------------------------------------------------------
    // 10. 18 Risk (R01–R18 · Başlangıç Ort. 11,7 → Artık Ort. 4,9 · %58,3 Azaltım)
    // ------------------------------------------------------------------------
    risks: [
      { id: "R01", title: "EA–ES Öz-Körleşme ve Gövde İçi EMC/EMI Girişimi", cat: "EH / EMC", initL: 4, initI: 5, initScore: 20, resL: 2, resI: 4, resScore: 8, mitigation: "EA–ES Blanking zaman/frekans paylaşımı, anten fiziksel ayrımı, P0 EMC oda ve kablolu RF doğrulaması (MIL-STD-461G/464D)." },
      { id: "R02", title: "Dış Pod Sürüklemesi, İtki Seçimi ve Pod/Link 16 Teslim Gecikmesi (Rev 5)", cat: "Performans / Takvim", initL: 4, initI: 4, initScore: 16, resL: 2, resI: 3, resScore: 6, mitigation: "Blok 1 tanker ikmal penceresi (398 kt TAS) için PDR CFD ile 8–12 kN kesin itki seçimi; pod/Link 16 Ay 27–30 gecikmesinde iki aşamalı FRR (Aşama 1 balastlı zarf Ay 26, Aşama 2 EH en geç Ay 30) ve Blok 2 dış podsuz modüler burun." },
      { id: "R03", title: "36 Aylık Program Takviminde MOTS Tedarik / Entegrasyon Gecikmesi", cat: "Takvim", initL: 3, initI: 5, initScore: 15, resL: 2, resI: 3, resScore: 6, mitigation: "K5 GFE bağımlılığının elenmesi, erken ICD dondurma (SDR/SSR) ve P1/P2 paralel uçuş test stratejisi." },
      { id: "R04", title: "Görev Yükü Ağırlık Artışı ve SRR %15 Marjının Aşılması", cat: "SWaP-C", initL: 3, initI: 4, initScore: 12, resL: 2, resI: 3, resScore: 6, mitigation: "SRR'de %15 ağırlık marjı kilidi, sorti bazlı ~80–100 kg bütçe kontrolü ve P1/P2 asimetrik balast yönetimi." },
      { id: "R05", title: "30–37.000 ft İrtifada Jeneratör Güç & Termal Soğutma Düşüşü", cat: "SWaP-C", initL: 3, initI: 4, initScore: 12, resL: 2, resI: 3, resScore: 6, mitigation: "%15–%35 irtifa düşüşü varsayımıyla ≥%20 net güç/soğutma marjı tasarımı ve yüksek irtifa çevre testi (MIL-STD-810H)." },
      { id: "R06", title: "Ana Uçağa Elektromanyetik Dost Ateşi (Fratricide) ve İz Türbülansı", cat: "Emniyet", initL: 3, initI: 5, initScore: 15, resL: 1, resI: 4, resScore: 4, mitigation: "AESA ana uçak yönünde anten boşluğu (nulling), dost bant koruma (notching) ve önden/üstten/yanal ofset zorunluluğu." },
      { id: "R07", title: "GNSS Spoofing ve C2 Veri Bağı Kesilmesi", cat: "Siber / Seyir", initL: 2, initI: 5, initScore: 10, resL: 1, resI: 4, resScore: 4, mitigation: "Saf INS tabanlı otonom eve dönüş (RTB), çoklu antenli CRPA/filtreleme ve kripto sıfırlama (zeroization)." },
      { id: "R08", title: "HOJ/ARM Füzesinin Aktif EA Yayınını Takip Etmesi", cat: "Hayatta Kalma", initL: 2, initI: 5, initScore: 10, resL: 1, resI: 3, resScore: 3, mitigation: "Refakatçi Öz Koruma Paketi (RWR + çaff), otomatik blinking kaçınma profili, 2'li kol devralma ve Konf. D RF yemi." },
      { id: "R09", title: "Link 16 TDMA Gecikmesi ile Son Saniye Tehdit Kaçırma Yanılgısı", cat: "Mimari", initL: 3, initI: 4, initScore: 12, resL: 2, resI: 3, resScore: 6, mitigation: "Öz koruma kırmızı çizgisi: RWR, MAWS, DIRCM ve çaff/flare ana uçakta kalır; Link 16 yalnızca COP/rota paylaşımıdır." },
      { id: "R10", title: "Çoklu Tehditte AESA Hüzme Bölme Kaynaklı ERP/Burn-Through Düşüşü", cat: "EH Etkinlik", initL: 3, initI: 3, initScore: 9, resL: 2, resI: 2, resScore: 4, mitigation: "Tehdit önceliklendirme algoritması, ileri ofset ile J/S iyileştirmesi ve kritik görevlerde 2'li refakatçi kolu." },
      { id: "R11", title: "P0 Yapısal/Titreşim/Flutter ve Dış Pilon Ayrılma Emniyeti", cat: "Yapısal", initL: 3, initI: 3, initScore: 9, resL: 1, resI: 3, resScore: 3, mitigation: "K6 iptal edilerek P0 yer test gövdesinin korunması, yer titreşim testi (GVT) ve MIL-HDBK-1763 yük uyumu." },
      { id: "R12", title: "Alçak İrtifa Kamikaze Sürüsü (RF/GNSS ve Otonom AI/Fiber-Optik)", cat: "Tehdit", initL: 3, initI: 4, initScore: 12, resL: 2, resI: 3, resScore: 6, mitigation: "3A için C-UAS podu/burnu, 3B için Mikro-Doppler (0,01 m²) + Blok 2 IRST ve yer C-UAS ağıyla Link 16 entegrasyonu / pas geçirme." },
      { id: "R13", title: "İleri IADS (Bistatik 60–90° SAM & Pasif Radar PCL) Tespiti", cat: "Tehdit", initL: 3, initI: 4, initScore: 12, resL: 2, resI: 3, resScore: 6, mitigation: "2'li kol TDOA/FDOA pasif konumlama, görev öncesi FM/TV/GSM-5G PCL gölge rota planlaması." },
      { id: "R14", title: "Yazılım/Otonomi Sertifikasyon Yükü (DO-178C / DO-254)", cat: "Yazılım", initL: 3, initI: 3, initScore: 9, resL: 2, resI: 2, resScore: 4, mitigation: "Uçuş kritik çekirdek ile görev yazılımının donanımsal ayrımı ve kesintisiz SIL/HIL doğrulama bütçesi (12,0–22,0 M$)." },
      { id: "R15", title: "P1 / P2 Asimetrik Yükte Ağırlık Merkezi (CG) ve Çapraz Entegrasyon", cat: "Test", initL: 3, initI: 3, initScore: 9, resL: 2, resI: 2, resScore: 4, mitigation: "Kütlesel eşdeğer balast blokları, ortak kablaj demeti ve uçuş testinin sonunda 2–3 çapraz konfigürasyon sortisi." },
      { id: "R16", title: "Soft Tooling (K2) Üretim Toleransı ve Yüzey Kalitesi Sapması", cat: "Üretim", initL: 2, initI: 4, initScore: 8, resL: 1, resI: 3, resScore: 3, mitigation: "Lazer taramalı kalıp kontrolü, min. 5 gövdelik doğrulanmış kompozit kürleme prosedürü." },
      { id: "R17", title: "Blok 2 Blind-Mate Modüler Burun Konnektör Güvenilirliği (<30 dk)", cat: "Blok 2", initL: 3, initI: 4, initScore: 12, resL: 2, resI: 3, resScore: 6, mitigation: "Blok 2'nin Ay 25–48 delta programına ayrılması, tekrarlı sök-tak ve çevresel sızdırmazlık testleri." },
      { id: "R18", title: "Program Bütçesi Aşımı ve İhracat/Tedarik Maliyet Dalgalanması (Rev 5)", cat: "Maliyet", initL: 3, initI: 3, initScore: 9, resL: 1, resI: 3, resScore: 3, mitigation: "K1, K2 ve K4 kaldıraçlarıyla 10,2–18,8 M$ (%15,5–%16,7) tasarruf, 75 M$ hedef / 93,8 M$ risk üst sınırı, %10 yönetim rezervi (5,6–9,4 M$), %5 EVM erken uyarı tetikleyicisi ve K3 ITAR riskinin elenmesi." }
    ],

    // ------------------------------------------------------------------------
    // 11. Seri Üretim Birim Maliyeti (24 Adet — Tek Lot, 2026 M$)
    // ------------------------------------------------------------------------
    seriUretim: {
      adet: 24,
      varsayimlar: [
        "24 platform, tek lot · Tam EH refakat kiti (gövde, motor, FCC/aviyonik, veri bağı, ES podu, EA podu, öz koruma; EO/IR ve SAR yok).",
        "Kapsam: flyaway + ilk yedek parça ve destek. NRE, YKİ ve üretim hazırlığı dahil değil.",
        "Tüm tutarlar 2026 milyon dolar (M$), enflasyon BLS CPI-U (Kasım 2026 = 336,04)."
      ],
      kalemler: [
        {
          ad: "Gövde (yapı, alt sistemler, son montaj)",
          min: 2.5,
          max: 6.0,
          merkez: 4.0,
          dayanak: "Alt sınır BQM-167A lot fiyatı (~1,4 M$), üst sınır DAPCA IV, Valkyrie 6–8 M$ çapraz kontrol",
          veriTuru: "Sözleşme + parametrik + şirket beyanı",
          kaynakUrl: "https://ir.kratosdefense.com/node/30076/pdf"
        },
        {
          ad: "Turbofan motor (FJ44 sınıfı, 1 adet)",
          min: 1.0,
          max: 1.6,
          merkez: 1.3,
          dayanak: "FJ44 çift motor değişim paketleri 1,47–2,185 M$ → motor başına 1,2–1,75 M$",
          veriTuru: "Piyasa fiyatı",
          kaynakUrl: "https://www.ainonline.com/aviation-news/business-aviation/2006-11-13/williams-powered-citation-conversion-gets-stc"
        },
        {
          ad: "FCC, INS/GPS, temel aviyonik",
          min: 0.3,
          max: 0.6,
          merkez: 0.45,
          dayanak: "Askeri görev bilgisayarı 0,33 M$ (2025), EGI ~0,13 M$ (2007)",
          veriTuru: "Sözleşme",
          kaynakUrl: "https://www.defense.gov/News/Contracts/Contract/Article/4176180"
        },
        {
          ad: "Veri bağı (Link 16 + LOS, ops. BLOS)",
          min: 0.7,
          max: 1.6,
          merkez: 1.15,
          dayanak: "MIDS JTRS 0,24–0,36 M$; LOS ~0,47, BLOS ~0,8 M$",
          veriTuru: "FMS tavanı + bütçe tahmini",
          kaynakUrl: "https://www.govinfo.gov/content/pkg/CREC-2024-09-25/html/CREC-2024-09-25-pt1-PgS6418.htm"
        },
        {
          ad: "Pasif ES podu",
          min: 1.3,
          max: 2.0,
          merkez: 1.65,
          dayanak: "ANG 2024: ELINT yükü 0,7 + pod 0,9 M$",
          veriTuru: "Bütçe ihtiyacı",
          kaynakUrl: "https://www.ang.af.mil/Portals/77/ANG%20Priorities/2024%20Mod%20Book.pdf"
        },
        {
          ad: "EA podu",
          min: 1.3,
          max: 2.6,
          merkez: 2.3,
          dayanak: "ANG 2024 MQ-9 EH podu 2,1 M$ (2026 ≈ 2,3)",
          veriTuru: "Bütçe ihtiyacı",
          kaynakUrl: "https://www.ang.af.mil/Portals/77/ANG%20Priorities/2024%20Mod%20Book.pdf"
        },
        {
          ad: "Öz koruma (RWR + EH yöneticisi + dağıtıcı)",
          min: 0.9,
          max: 1.4,
          merkez: 1.15,
          dayanak: "ALR-69A 34 adet 19,8 M$ (2009); ALQ-213 0,16 M$; ALE-47 ~0,15 M$",
          veriTuru: "Sözleşme + bütçe ihtiyacı",
          kaynakUrl: "https://raytheon.mediaroom.com/index.php?item=1419"
        }
      ],
      destekOrani: {
        min: 0.33,
        max: 0.34,
        kaynak: "MQ-9 SAR %32,8 · MQ-4C SAR %34,0",
        url: "https://www.esd.whs.mil/Portals/54/Documents/FOID/Reading%20Room/Selected_Acquisition_Reports/FY_2019_SARS/20-F-0568_DOC_61_MQ-9_Reaper_SAR_Dec_2019.pdf"
      },
      kiyas: [
        { ad: "Refakatçi yalnız platform", hesapTuru: "platform", veriTuru: "Bu hesap", kaynakUrl: null },
        { ad: "XQ-58 Valkyrie (Kasım 2026)", maliyetMetin: "6–8 M$", veriTuru: "Şirket beyanı", kaynakUrl: "https://www.twz.com/air/mq-58-valkyrie-drones-now-cost-6m-8m-each" },
        { ad: "XQ-58 (USMC 2022)", maliyetMetin: "7,75 M$ (2026 ≈ 8,9)", veriTuru: "Sözleşme", kaynakUrl: "https://www.navalnews.com/naval-news/2023/01/u-s-navy-awards-kratos-15-5-million-contract-for-2-xq-58a-valkyrie-uavs/" },
        { ad: "MQ-9 halefi hedefi", maliyetMetin: "~10 M$", veriTuru: "Resmî hedef", kaynakUrl: "https://www.twz.com/air/usaf-wants-mq-9-reaper-successor-at-a-fraction-of-the-cost-at-10m-each" },
        { ad: "Refakatçi tam EH kitli", hesapTuru: "flyaway", veriTuru: "Bu hesap", kaynakUrl: null },
        { ad: "CCA Increment 1 hedefi", maliyetMetin: "25–30 M$", veriTuru: "Resmî beyan", kaynakUrl: "https://www.airandspaceforces.com/kendall-air-force-100-ccas-five-years/" }
      ],
      zayifNoktalar: "Gövde motor/aviyonikten ayrı fiyatlanmıyor (merkez değer yorum); yeni üretim motor fiyatı kamuya açık değil (sivil paketlerden türetildi); EH podu rakamları sözleşme değil, ANG bütçe ihtiyacı."
    }
  };

  window.EscortApp.DATA = DATA;
})();
