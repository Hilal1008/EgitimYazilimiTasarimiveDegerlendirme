/* =========================================================
   Tektonik Laboratuvar — 5E İnteraktif Coğrafya (app.js)
   PNG Haritalar + Görselli Modal + 8 Türkiye Örneği + Sesli Simülatör
   ========================================================= */

const STEPS = ["engage", "explore", "explain", "elaborate", "evaluate"];
const STORAGE_KEY = "tektonik_lab_state_v3";

let appState = loadState();
let activeSim = "convergent";
let activeScenario = "s1";

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved
      ? JSON.parse(saved)
      : {
          currentStep: "engage",
          engageClues: [],
          engageGuess: "",
          scenarioAnswers: {},
          selfEval: {}
        };
  } catch {
    return {
      currentStep: "engage",
      engageClues: [],
      engageGuess: "",
      scenarioAnswers: {},
      selfEval: {}
    };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
}

/* =========================================================
   SES EFEKTLERİ (Web Audio API — Harici dosya gerektirmez)
   ========================================================= */
function playSimSound(type) {
  const toggle = document.getElementById("soundToggle");
  if (toggle && !toggle.checked) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (type === "convergent") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(95, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.85);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.start(now);
      osc.stop(now + 0.9);
    } else if (type === "divergent") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(65, now);
      osc.frequency.linearRampToValueAtTime(140, now + 0.8);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.start(now);
      osc.stop(now + 0.85);
    } else {
      osc.type = "square";
      osc.frequency.setValueAtTime(75, now);
      osc.frequency.setValueAtTime(55, now + 0.15);
      osc.frequency.setValueAtTime(85, now + 0.3);
      osc.frequency.setValueAtTime(48, now + 0.45);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      osc.start(now);
      osc.stop(now + 0.7);
    }
  } catch {
    // Ses desteklenmiyorsa sessizce devam et
  }
}

/* =========================================================
   5E AŞAMA GEÇİŞLERİ
   ========================================================= */
function goToStep(stepId) {
  if (!STEPS.includes(stepId)) return;

  document.querySelectorAll(".stage").forEach((s) => {
    s.classList.toggle("active", s.id === `step-${stepId}`);
  });

  document.querySelectorAll(".step-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.step === stepId);
  });

  const percent = Math.round(((STEPS.indexOf(stepId) + 1) / STEPS.length) * 100);
  const progressFill = document.getElementById("progressFill");
  const progressLabel = document.getElementById("progressLabel");
  if (progressFill) progressFill.style.width = `${percent}%`;
  if (progressLabel) progressLabel.textContent = `%${percent}`;

  if (stepId === "explain") {
    renderWorldPins(getActiveWorldFilter());
    renderTurkeyExplainPins();
  }
  if (stepId === "elaborate") {
    renderScenarioOverlay(activeScenario);
  }
  if (stepId === "evaluate") {
    updateFinalGuessBox();
  }

  appState.currentStep = stepId;
  saveState();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* =========================================================
   VERİLER
   ========================================================= */
const EARTH_LAYERS = {
  crust: {
    title: "Yer Kabuğu (Sial / Sima)",
    depth: "0 – 70 km",
    density: "2,7 – 3,3 gr/cm³",
    state: "Katı",
    desc: "Kıtasal kabuk (Sial) daha kalın ve hafiftir (2,7 gr/cm³); okyanusal kabuk (Sima) ise daha ince ve yoğundur (3,3 gr/cm³)."
  },
  mantle: {
    title: "Manto (Astenosfer & Alt Manto)",
    depth: "70 – 2.900 km",
    density: "3,3 – 5,7 gr/cm³",
    state: "Eriyik / Yarı akışkan",
    desc: "Yüksek sıcaklık nedeniyle oluşan konveksiyonel akıntılar bu katmanda gerçekleşir ve yer kabuğu levhalarını hareket ettirir."
  },
  outerCore: {
    title: "Dış Çekirdek",
    depth: "2.900 – 5.100 km",
    density: "10 gr/cm³",
    state: "Eriyik",
    desc: "Demir-nikel karışımının eriyik halde bulunduğu katmandır."
  },
  innerCore: {
    title: "İç Çekirdek",
    depth: "5.100 – 6.378 km",
    density: "13 gr/cm³",
    state: "Katı",
    desc: "Yoğunluğu ve sıcaklığı en yüksek olan katı katmandır."
  }
};

// Dünya Haritası (.png — Büyük Okyanus merkezli) + Resim Yolları
const WORLD_PNG_POINTS = [
  {
    top: 44, left: 30, cat: "orojenez",
    img: "assets/himalaya.jpg",
    tag: "Orojenez • Kıvrım Dağları",
    title: "Himalaya Dağları (Antiklinal / Senklinal)",
    body: "Hint ve Avrasya levhalarının çarpışmasıyla tortul tabakalar kıvrılarak yükselmiştir. Yüksek kısım antiklinal, çukur kısım senklinaldir."
  },
  {
    top: 61, left: 17, cat: "orojenez",
    img: "assets/dogu-afrika-rift.jpg",
    tag: "Orojenez • Kırık Tektonizması",
    title: "Doğu Afrika Rift Hattı (Horst / Graben)",
    body: "Kıvrılamayan sert tabakaların kırılmasıyla oluşan yüksek bloklara horst, çöken alanlara graben denir. Doğu Afrika Rift Hattı levhaların ayrıldığı dev bir kırık zonudur."
  },
  {
    top: 38, left: 45, cat: "volkanizma",
    img: "assets/fuji.jpg",
    tag: "Yüzey Volkanizması",
    title: "Tabakalı Volkan — Fuji Dağı",
    body: "Akışkanlığı az lav ve piroklastik malzemelerin üst üste yığılmasıyla oluşan dik yamaçlı volkan konileridir."
  },
  {
    top: 47, left: 66, cat: "volkanizma",
    img: "assets/mauna-loa.jpg",
    tag: "Yüzey Volkanizması",
    title: "Kalkan Volkan — Mauna Loa (Hawaii)",
    body: "Akışkan bazaltik lavların geniş alanlara yayılmasıyla oluşan yayvan volkanlardır."
  },
  {
    top: 49, left: 79, cat: "volkanizma",
    img: "assets/parikutin.jpg",
    tag: "Yüzey Volkanizması",
    title: "Tüf Konisi — Parikutin (Meksika)",
    body: "Dar bacadan çıkan piroklastik malzemelerin çevrede birikmesiyle oluşur. Türkiye'de Kula Divlit Konileri bu türe örnektir."
  },
  {
    top: 32, left: 11, cat: "volkanizma",
    img: "assets/derinlik-volkanizma.jpg",
    tag: "Derinlik Volkanizması",
    title: "Batolit, Lakolit, Sill, Dayk",
    body: "Magmanın yer kabuğu içinde katılaşmasıyla oluşan yapılardır: Batolit (geniş tabanlı dev kütle), Lakolit (mantar görünümlü yapı), Sill (yatay), Dayk (dikey)."
  },
  {
    top: 40, left: 75, cat: "deprem",
    img: "assets/san-andreas.jpg",
    tag: "Deprem & Fay",
    title: "Doğrultu Atımlı Fay — San Andreas",
    body: "İki levhanın birbirine sürtünerek yatay ters yönde kaydığı transform faydır; şiddetli depremlere yol açar."
  },
  {
    top: 68, left: 86, cat: "deprem",
    img: "assets/deprem-kesit.jpg",
    tag: "Deprem Kavramları",
    title: "İç / Dış Merkez ve Fay Türleri",
    body: "İlk kırılmanın olduğu odak noktası İç Merkez, yeryüzünde en çok hissedildiği yer Dış Merkezdir (Merkez Üssü). Normal, Ters ve Doğrultu Atımlı faylar bulunur."
  }
];

// Türkiye Haritası (.png) — 8 Örnek + Resim Yolları
const TURKEY_PNG_POINTS = [
  {
    top: 69, left: 48,
    img: "assets/toroslar.jpg",
    tag: "Türkiye • Kıvrım Dağları",
    title: "Toros Dağları",
    body: "Afrika ve Arabistan levhalarının kuzeye doğru itmesiyle Tethys Denizi tabanındaki tortulların kıvrılıp yükselmesi sonucu oluşmuş genç kıvrım dağlarıdır."
  },
  {
    top: 23, left: 66,
    img: "assets/kuzey-anadolu-daglari.jpg",
    tag: "Türkiye • Kıvrım Dağları",
    title: "Kuzey Anadolu Dağları (Kaçkarlar)",
    body: "Alp-Himalaya orojenez kuşağı içinde Karadeniz boyunca uzanan ve kıvrılma sonucu yükselen sıradağ sistemidir."
  },
  {
    top: 53, left: 19,
    img: "assets/bozdaglar-gediz.jpg",
    tag: "Türkiye • Kırık Dağları",
    title: "Batı Anadolu Horst ve Graben Sistemi",
    body: "Bozdağlar ve Aydın Dağları gibi yükselen bloklar (horst) ile Gediz ve Büyük Menderes gibi çöküntü ovaları (graben) bu kırıklı sistemin parçalarıdır."
  },
  {
    top: 39, left: 82,
    img: "assets/agri-dagi.jpg",
    tag: "Türkiye • Volkanizma",
    title: "Ağrı Dağı",
    body: "5.137 metre yüksekliğiyle Türkiye'nin en yüksek dağıdır; tabakalı volkan (stratovolkan) özelliği gösterir."
  },
  {
    top: 52, left: 50,
    img: "assets/erciyes.jpg",
    tag: "Türkiye • Volkanizma",
    title: "Erciyes Dağı",
    body: "İç Anadolu'nun en yüksek volkanik kütlesidir. Çevresindeki tüf tabakaları Kapadokya'nın oluşumunda etkili olmuştur."
  },
  {
    top: 47, left: 26, isArda: true,
    img: "assets/kula-volkanlari.jpg",
    tag: "Arda'nın Köyüne Dönüş • Kula",
    title: "★ Gizemin Bilimsel Çözümü (Kula Divlitleri)",
    body: "Dağdaki deniz kabuğu fosili Tethys Denizi'nin yükselmesinden; sıcak sular fay hatlarından; çevredeki tepeler ise Türkiye'nin en genç volkanik alanı olan Kula benzeri konilerden kalma!",
    useEngageGuess: true
  },
  {
    top: 49, left: 79,
    img: "assets/nemrut-kaldera.jpg",
    tag: "Türkiye • Kaldera / Krater",
    title: "Nemrut Kalderası",
    body: "Bitlis'te yer alan Nemrut Dağı'nın tepesinde volkanik patlama ve çökme sonucu oluşmuş dev kaldera ile içinde krater gölleri bulunur."
  },
  {
    top: 57, left: 23,
    img: "assets/pamukkale-jeotermal.jpg",
    tag: "Türkiye • Jeotermal & Fay",
    title: "Sıcak Su Kaynakları (Denizli / Pamukkale)",
    body: "Türkiye'deki diri fay hatları ile sıcak su (jeotermal) kaynaklarının dağılışı büyük ölçüde örtüşür. Fay kırıklarından yüzeye çıkan sıcak sular travertenleri oluşturur."
  }
];

const SCENARIOS = {
  s1: {
    title: "Jeotermal Enerji Santrali mi, Şehir Hastanesi mi?",
    legend: "Haritada otomatik gösteriliyor: ♨️ Sıcak Su (Jeotermal) • 🟢 Düşük Riskli Alan",
    prompt: "Bir yatırımcı grubu hem jeotermal enerji santrali hem de büyük bir şehir hastanesi kurmak istiyor. Haritadaki sıcak su kaynakları ve düşük riskli alanlara bakarak bu iki tesis için en uygun birer bölge seç ve gerekçesini yaz."
  },
  s2: {
    title: "Ulaşım ve Mühendislik (Hızlı Tren / Otoyol)",
    legend: "Haritada otomatik gösteriliyor: 🚄 KAF Boyunca Planlanan Güzergâh • ⚠️ Aktif Fay Noktası",
    prompt: "Kuzey Anadolu Fay Sistemi boyunca uzanan şehirler arasında yeni bir hızlı tren hattı ve köprü planlanıyor. Anadolu Levhası'nın yılda ~2-3 cm batıya kaydığı düşünüldüğünde mühendisler hangi risklere karşı önlem almalıdır?"
  },
  s3: {
    title: "Kentsel Dönüşüm Önceliği",
    legend: "Haritada otomatik gösteriliyor: 🟠 Yüksek Deprem Riski Alanları • ▲ Volkanik Alanlar",
    prompt: "Sınırlı bütçeyle kentsel dönüşümde ilk sıraya alınacak 2 bölgeyi seç. Haritadaki yüksek risk alanlarını ve tektonik özellikleri karşılaştırarak gerekçeni yaz."
  }
};

/* =========================================================
   HARİTA PİNLERİNİ VE OTOMATİK SEMBOL KATMANLARINI ÇİZME
   ========================================================= */
function getActiveWorldFilter() {
  const activeBtn = document.querySelector("#worldFilters .filter-btn.active");
  return activeBtn ? activeBtn.dataset.filter : "all";
}

function renderWorldPins(filter = "all") {
  const layer = document.getElementById("worldPinsLayer");
  if (!layer) return;
  layer.innerHTML = "";

  WORLD_PNG_POINTS
    .filter((p) => filter === "all" || p.cat === filter)
    .forEach((pt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "jpg-pin custom-plus-pin";
      btn.style.top = `${pt.top}%`;
      btn.style.left = `${pt.left}%`;
      btn.textContent = "+";
      btn.title = pt.title;
      btn.addEventListener("click", () => openModal(pt));
      layer.appendChild(btn);
    });
}

function renderTurkeyExplainPins() {
  const layer = document.getElementById("turkeyExplainPinsLayer");
  if (!layer) return;
  layer.innerHTML = "";

  TURKEY_PNG_POINTS.forEach((pt) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = pt.isArda ? "jpg-pin custom-arda-pin" : "jpg-pin custom-plus-pin";
    btn.style.top = `${pt.top}%`;
    btn.style.left = `${pt.left}%`;
    btn.textContent = pt.isArda ? "★ Arda'nın Köyü" : "+";
    btn.title = pt.title;
    btn.addEventListener("click", () => openModal(pt));
    layer.appendChild(btn);
  });
}

function renderScenarioOverlay(key) {
  const layer = document.getElementById("elaborateOverlayLayer");
  const legendEl = document.getElementById("scenarioLegend");
  if (!layer) return;
  layer.innerHTML = "";
  if (legendEl && SCENARIOS[key]) legendEl.textContent = SCENARIOS[key].legend;

  if (key === "s1") {
    [
      [50, 14, "♨️ Ege Jeotermal"],
      [57, 22, "♨️ Denizli"],
      [44, 30, "♨️ Afyon"],
      [34, 67, "♨️ Erzincan"]
    ].forEach(([t, l, label]) => {
      layer.innerHTML += `<div class="scenario-symbol" style="top:${t}%;left:${l}%;"><span class="sym-badge" style="border-color:#2e6f8e;">${label}</span></div>`;
    });
    layer.innerHTML += `<div class="sym-zone" style="top:58%;left:38%;width:18%;height:26%;border-color:#3c6e5c;background:rgba(60,110,92,0.28);"></div>`;
    layer.innerHTML += `<div class="scenario-symbol" style="top:58%;left:38%;"><span class="sym-badge" style="border-color:#3c6e5c;color:#a3d5c3;">🟢 Düşük Risk (Konya / Karaman)</span></div>`;
  } else if (key === "s2") {
    [
      [25, 27, "🚄 Sakarya"],
      [23, 36, "🚄 Bolu"],
      [25, 53, "🚄 Amasya"],
      [33, 68, "⚠️ Erzincan (KAF)"]
    ].forEach(([t, l, label]) => {
      layer.innerHTML += `<div class="scenario-symbol" style="top:${t}%;left:${l}%;"><span class="sym-badge" style="border-color:#c86d3b;">${label}</span></div>`;
    });
  } else {
    [
      [25, 26],
      [34, 68],
      [63, 58],
      [50, 15]
    ].forEach(([t, l]) => {
      layer.innerHTML += `<div class="sym-zone" style="top:${t}%;left:${l}%;width:14%;height:22%;border-color:#c86d3b;background:rgba(200,109,59,0.28);"></div>`;
    });
    [
      [35, 86, "▲ Ağrı"],
      [50, 50, "▲ Erciyes"],
      [56, 44, "▲ Hasan Dağı"]
    ].forEach(([t, l, label]) => {
      layer.innerHTML += `<div class="scenario-symbol" style="top:${t}%;left:${l}%;"><span class="sym-badge" style="border-color:#d4a359;">${label}</span></div>`;
    });
  }
}

/* =========================================================
   MODAL VE DİĞER ARAYÜZ YARDIMCILARI
   ========================================================= */
function openModal(info) {
  document.getElementById("modalTag").textContent = info.tag;
  document.getElementById("modalTitle").textContent = info.title;
  document.getElementById("modalBody").textContent = info.body;

  const imgEl = document.getElementById("modalImage");
  if (imgEl) {
    if (info.img) {
      imgEl.src = info.img;
      imgEl.alt = info.title;
      imgEl.classList.remove("hidden");
    } else {
      imgEl.src = "";
      imgEl.classList.add("hidden");
    }
  }

  const extra = document.getElementById("modalExtra");
  const combined = [...(appState.engageClues || []), appState.engageGuess || ""].filter(Boolean).join(" — ");
  if (extra && info.useEngageGuess && combined) {
    extra.textContent = `Giriş'teki ilk tahminin: ${combined}`;
    extra.classList.remove("hidden");
  } else if (extra) {
    extra.classList.add("hidden");
  }

  document.getElementById("infoModal").classList.remove("hidden");
}

function updateSimUI() {
  const platesLayer = document.getElementById("platesLayer");
  const leftPlate = document.getElementById("leftPlate");
  const leftLabel = document.getElementById("leftPlateLabel");
  const rightLabel = document.getElementById("rightPlateLabel");
  const convSub = document.getElementById("convergentSub");
  const badge = document.getElementById("simStatusBadge");

  if (!platesLayer) return;

  platesLayer.className = "plates-layer";
  document.getElementById("simStage").classList.remove("shake");

  if (activeSim === "convergent") {
    convSub.classList.remove("hidden");
    const isOC = document.getElementById("collisionType").value === "oc";
    leftPlate.classList.toggle("oceanic", isOC);
    leftLabel.textContent = isOC ? "Okyanusal Levha (3,3)" : "Kıtasal Levha (2,7)";
    rightLabel.textContent = "Kıtasal Levha (2,7)";
  } else if (activeSim === "divergent") {
    convSub.classList.add("hidden");
    leftPlate.classList.remove("oceanic");
    leftLabel.textContent = "Kıtasal Levha";
    rightLabel.textContent = "Kıtasal Levha";
  } else {
    convSub.classList.add("hidden");
    leftPlate.classList.remove("oceanic");
    leftLabel.textContent = "Levha A";
    rightLabel.textContent = "Levha B";
  }
  badge.textContent = 'Hazır — "Deneyi Çalıştır" butonuna bas';
}

function updateScenarioUI() {
  const s = SCENARIOS[activeScenario];
  if (!s) return;
  document.getElementById("scenarioTitle").textContent = s.title;
  document.getElementById("scenarioPrompt").textContent = s.prompt;
  document.getElementById("scenarioAnswer").value =
    (appState.scenarioAnswers && appState.scenarioAnswers[activeScenario]) || "";
  document.getElementById("scenarioSaveStatus").textContent = "";
  renderScenarioOverlay(activeScenario);
}

function updateFinalGuessBox() {
  // Eski tek satırlık kutu duruyorsa onu da güncelle
  const box = document.getElementById("finalGuessText");
  const clues = (appState.engageClues || []).join(" • ");
  const guess = appState.engageGuess || "";
  if (box) {
    box.textContent = [clues, guess].filter(Boolean).join(" — ") || "Henüz 1. Giriş aşamasında bir tahmin kaydedilmemiş.";
  }

  // Yeni Karşılaştırmalı Tablo
  const se = appState.selfEval || {};
  const firstCluesEl = document.getElementById("tableFirstClues");
  const firstGuessEl = document.getElementById("tableFirstGuess");
  const evalQ1El = document.getElementById("tableEvalQ1");
  const evalQ2El = document.getElementById("tableEvalQ2");
  const evalQ345El = document.getElementById("tableEvalQ345");

  if (firstCluesEl) firstCluesEl.textContent = clues ? `Seçtiğin ipuçları: ${clues}` : "Henüz ipucu seçilmedi.";
  if (firstGuessEl) firstGuessEl.textContent = guess ? `İlk tahminin: "${guess}"` : "Kendi tahmini yazılmadı.";

  if (evalQ1El) evalQ1El.textContent = se.evalQ1 ? `1) ${se.evalQ1}` : "1. soru henüz cevaplanmadı.";
  if (evalQ2El) evalQ2El.textContent = se.evalQ2 ? `2) ${se.evalQ2}` : "2. soru henüz cevaplanmadı.";
  if (evalQ345El) {
    const rest = [
      se.evalQ3 ? `3) ${se.evalQ3}` : "",
      se.evalQ4 ? `4) ${se.evalQ4}` : "",
      se.evalQ5 ? `5) ${se.evalQ5}` : ""
    ].filter(Boolean);
    evalQ345El.textContent = rest.length ? rest.join(" | ") : "3, 4 ve 5. sorular henüz cevaplanmadı.";
  }
}
/* =========================================================
   BAŞLATMA
   ========================================================= */
document.addEventListener("DOMContentLoaded", () => {
  // Üst menü ve ileri/geri butonları
  document.querySelectorAll(".step-btn").forEach((b) => {
    b.addEventListener("click", () => goToStep(b.dataset.step));
  });
  document.querySelectorAll("[data-goto]").forEach((b) => {
    b.addEventListener("click", () => goToStep(b.dataset.goto));
  });

  // 1. Giriş
  const savedClues = appState.engageClues || [];
  document.querySelectorAll(".clue-chip").forEach((chip) => {
    if (savedClues.includes(chip.dataset.clue)) chip.classList.add("selected");
    chip.addEventListener("click", () => chip.classList.toggle("selected"));
  });
  const engageGuessEl = document.getElementById("engageCustomGuess");
  if (engageGuessEl) engageGuessEl.value = appState.engageGuess || "";

  const saveEngageBtn = document.getElementById("saveEngageBtn");
  if (saveEngageBtn) {
    saveEngageBtn.addEventListener("click", () => {
      appState.engageClues = Array.from(document.querySelectorAll(".clue-chip.selected")).map((c) => c.dataset.clue);
      appState.engageGuess = engageGuessEl ? engageGuessEl.value.trim() : "";
      saveState();
      document.getElementById("engageSaveStatus").textContent = "✓ Tahminin kaydedildi!";
    });
  }

  // 2. Keşfetme
  // 2. Keşfetme — Katmanlar ve animasyonlu bilgi kutusu
  const layerInfoBox = document.querySelector(".layer-info-box");

  document.querySelectorAll(".layer-shape").forEach((el) => {
    el.addEventListener("click", () => {
      const info = EARTH_LAYERS[el.dataset.layer];
      if (!info) return;

      // Seçili katmanı SVG üzerinde vurgula
      document.querySelectorAll(".layer-shape").forEach((c) => c.classList.remove("active-layer"));
      el.classList.add("active-layer");

      // Bilgi metinlerini güncelle
      document.getElementById("layerTitle").textContent = info.title;
      document.getElementById("layerDepth").textContent = info.depth;
      document.getElementById("layerDensity").textContent = info.density;
      document.getElementById("layerState").textContent = info.state;
      document.getElementById("layerDesc").textContent = info.desc;

      // Bilgi kutusu animasyonunu her tıklamada yeniden tetikle
      if (layerInfoBox) {
        layerInfoBox.classList.remove("layer-anim");
        void layerInfoBox.offsetWidth; // Reflow tetikleyici
        layerInfoBox.classList.add("layer-anim");
      }
    });
  });

  const startLabBtn = document.getElementById("startLabBtn");
  if (startLabBtn) {
    startLabBtn.addEventListener("click", () => {
      document.getElementById("exploreLayersView").classList.add("hidden");
      document.getElementById("exploreLabView").classList.remove("hidden");
      updateSimUI();
    });
  }
  const backToLayersBtn = document.getElementById("backToLayersBtn");
  if (backToLayersBtn) {
    backToLayersBtn.addEventListener("click", () => {
      document.getElementById("exploreLabView").classList.add("hidden");
      document.getElementById("exploreLayersView").classList.remove("hidden");
    });
  }

  document.querySelectorAll(".sim-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".sim-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      activeSim = tab.dataset.sim;
      updateSimUI();
    });
  });

  const collisionType = document.getElementById("collisionType");
  if (collisionType) collisionType.addEventListener("change", updateSimUI);

  const runSimBtn = document.getElementById("runSimBtn");
  if (runSimBtn) {
    runSimBtn.addEventListener("click", () => {
      const platesLayer = document.getElementById("platesLayer");
      const badge = document.getElementById("simStatusBadge");
      const stage = document.getElementById("simStage");
      platesLayer.className = "plates-layer";
      stage.classList.remove("shake");

      playSimSound(activeSim);

      if (activeSim === "convergent") {
        const isOC = collisionType && collisionType.value === "oc";
        platesLayer.classList.add(isOC ? "anim-oc" : "anim-cc");
        badge.textContent = isOC
          ? "Gözlem: Yoğun okyanusal kabuk alta daldı, hendek ve volkanizma oluştu."
          : "Gözlem: İki kıtasal kabuk çarpıştı, tabakalar kıvrılarak yükseldi.";
      } else if (activeSim === "divergent") {
        platesLayer.classList.add("anim-div");
        badge.textContent = "Gözlem: Levhalar uzaklaştı, magma yükseldi ve yeni deniz tabanı oluştu.";
      } else {
        platesLayer.classList.add("anim-trans");
        stage.classList.add("shake");
        badge.textContent = "Gözlem: Sürtünme ve gerilim ani kırılmayla sarsıntı (deprem) oluşturdu.";
      }
    });
  }

  const resetSimBtn = document.getElementById("resetSimBtn");
  if (resetSimBtn) resetSimBtn.addEventListener("click", updateSimUI);

  // 3. Açıklama (PNG Haritalar + Görselli Modal)
  renderWorldPins("all");
  renderTurkeyExplainPins();

  const worldView = document.getElementById("explainWorldView");
  const turkeyView = document.getElementById("explainTurkeyView");
  const timelineView = document.getElementById("explainTimelineView");

  document.getElementById("toTurkeyBtn").addEventListener("click", () => {
    worldView.classList.add("hidden");
    turkeyView.classList.remove("hidden");
  });
  document.getElementById("backToWorldBtn").addEventListener("click", () => {
    turkeyView.classList.add("hidden");
    worldView.classList.remove("hidden");
  });
  document.getElementById("toTimelineBtn").addEventListener("click", () => {
    turkeyView.classList.add("hidden");
    timelineView.classList.remove("hidden");
  });
  document.getElementById("backToTurkeyBtn").addEventListener("click", () => {
    timelineView.classList.add("hidden");
    turkeyView.classList.remove("hidden");
  });

  document.querySelectorAll("#worldFilters .filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#worldFilters .filter-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderWorldPins(btn.dataset.filter);
    });
  });

  document.getElementById("closeModalBtn").addEventListener("click", () => {
    document.getElementById("infoModal").classList.add("hidden");
  });
  document.getElementById("infoModal").addEventListener("click", (e) => {
    if (e.target.id === "infoModal") e.target.classList.add("hidden");
  });

  // 4. Derinleştirme
  document.querySelectorAll(".scenario-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".scenario-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      activeScenario = tab.dataset.scenario;
      updateScenarioUI();
    });
  });

  const saveScenarioBtn = document.getElementById("saveScenarioBtn");
  if (saveScenarioBtn) {
    saveScenarioBtn.addEventListener("click", () => {
      if (!appState.scenarioAnswers) appState.scenarioAnswers = {};
      appState.scenarioAnswers[activeScenario] = document.getElementById("scenarioAnswer").value.trim();
      saveState();
      document.getElementById("scenarioSaveStatus").textContent = "✓ Cevabın kaydedildi!";
    });
  }
  updateScenarioUI();

  // 5. Değerlendirme
  const evalIds = ["evalQ1", "evalQ2", "evalQ3", "evalQ4", "evalQ5"];
  const savedEval = appState.selfEval || {};
  evalIds.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = savedEval[id] || "";
  });

  const saveEvalBtn = document.getElementById("saveEvalBtn");
  if (saveEvalBtn) {
    saveEvalBtn.addEventListener("click", () => {
      appState.selfEval = {};
      evalIds.forEach((id) => {
        const el = document.getElementById(id);
        if (el) appState.selfEval[id] = el.value.trim();
      });
      saveState();
      document.getElementById("evalSaveStatus").textContent = "✓ Öz değerlendirme cevapların kaydedildi!";
    });
  }

  const finishBtn = document.getElementById("finishBtn");
  if (finishBtn) {
    finishBtn.addEventListener("click", () => {
      alert("Tebrikler! 5E Tektonik Laboratuvar sürecini tamamladın.");
    });
  }

  goToStep(appState.currentStep);
});

