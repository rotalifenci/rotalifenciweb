/**
 * ROTALI FENCİ – 3B YAŞAM LABORATUVARI: ÖLÇME-DEĞERLENDİRME + ÖĞRETMEN/ÖĞRENCİ MODU
 * 11 Etkinlik Türü: Venn şeması, sürükle-bırak, organ-görev eşleştirme, yapı bulma,
 * yaşam döngüsü sıralama, deney değişkeni belirleme, grafik yorumlama, hipotez oluşturma,
 * bilimsel çıkarım, doğru-yanlış ve çoktan seçmeli sorular (FB.6.3.1–FB.6.3.5).
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'rotali_yasam_lab_progress_v1';

  const QUIZ_BANK = {
    mod1: [
      { type: 'mc', code: 'FB.6.3.1', q: 'Aşağıdaki canlılardan hangisinin bölünerek üremesi sırasında çekirdek bölünmesi görülmez?', opts: ['Amip', 'Öglena', 'Paramesyum', 'Bakteri'], ans: 3, exp: 'Bakterilerde çekirdek yoktur; kalıtsal madde sitoplazmada serbest bulunur (ek bilgi: prokaryot canlı). Bu nedenle çekirdek bölünmesi değil, kalıtsal maddenin kopyalanması gerçekleşir.' },
      { type: 'tf', code: 'FB.6.3.1', q: 'Kertenkelenin kopan kuyruğunu yenilemesi rejenerasyonla üremedir.', ans: false, exp: 'Yanlış! Kertenkelede kopan kuyruk yeniden oluşur ancak birey sayısı artmaz. Bu olay doku/organ onarımıdır, üreme değildir.' },
      { type: 'mc', code: 'FB.6.3.1', q: 'Denizyıldızında yeni bir bireyin rejenerasyonla oluşabilmesi için kopan parçada ne bulunmalıdır?', opts: ['Yalnızca bir kol ucu', 'Merkez diskten bir bölüm', 'Sadece deri tabakası', 'Yumurta hücresi'], ans: 1, exp: 'Denizyıldızının her kopan kolundan yeni birey oluşmaz. Yeni birey gelişimi için kopan parçanın merkez diskten doku içermesi gerekir.' },
      { type: 'mc', code: 'FB.6.3.1', q: 'Çilek bitkisinin toprak üzerinde uzayan sürünücü gövdesiyle yeni bitki oluşturması hangi üreme çeşididir?', opts: ['Tomurcuklanma', 'Bölünme', 'Vejetatif üreme', 'Eşeyli üreme'], ans: 2, exp: 'Çileğin sürünücü gövdeyle, patatesin yumruyla, gülün gövde çeliğiyle ve Afrika menekşesinin yaprak çeliğiyle çoğalması vejetatif üremedir.' },
      { type: 'mc', code: 'FB.6.3.1', q: 'Hidra ve bira mayasında ortak olarak görülen eşeysiz üreme yöntemi hangisidir?', opts: ['Tomurcuklanarak üreme', 'Vejetatif üreme', 'Rejenerasyon', 'Bölünerek üreme'], ans: 0, exp: 'Hidra ve bira mayasında ata canlı üzerinde oluşan tomurcuk büyüyerek yeni bireyi oluşturur.' }
    ],
    mod2: [
      { type: 'mc', code: 'FB.6.3.2', q: 'Çiçekte polenlerin erkek organdan (başçık) dişi organın tepeciğine taşınmasına ne ad verilir?', opts: ['Döllenme', 'Çimlenme', 'Tozlaşma', 'Fotosentez'], ans: 2, exp: 'Tozlaşma yalnızca polenlerin başçıktan tepeciğe taşınmasıdır; döllenme ile aynı olay değildir.' },
      { type: 'tf', code: 'FB.6.3.2', q: 'Döllenme sonrası tohum taslağı tohuma, yumurtalık ise çoğunlukla meyveye dönüşür.', ans: true, exp: 'Doğru! Yumurtalık gelişerek tohumu koruyan meyveyi oluştururken içindeki tohum taslağı tohuma dönüşür.' },
      { type: 'mc', code: 'FB.6.3.2', q: 'Çiçekte böcekleri çekerek tozlaşmaya yardımcı olan renkli ve kokulu yapı hangisidir?', opts: ['Çanak yaprak', 'Taç yaprak', 'Çiçek sapı', 'Çiçek tablası'], ans: 1, exp: 'Taç yapraklar canlı renkleri ve kokularıyla arı ve diğer böcekleri çiçeğe çeker.' },
      { type: 'mc', code: 'FB.6.3.2', q: 'Sanal serada yalnızca su miktarını azaltıp ışık, sıcaklık ve minerali sabit tuttuğumuzda bitkinin gelişiminin yavaşlamasından hangi çıkarım yapılır?', opts: ['Işık gelişimi etkilemez', 'Mineral gelişimi yavaşlatır', 'Sıcaklık sabit tutulmamalıdır', 'Su miktarı gelişimi etkiler'], ans: 3, exp: 'Diğer değişkenler sabit tutulup yalnızca su değiştirildiği için gözlenen farkın su miktarından kaynaklandığı bilimsel olarak çıkarılır.' }
    ],
    mod3: [
      { type: 'tf', code: 'FB.6.3.3', q: 'Fasulye tohumları uygun su, sıcaklık ve oksijen sağlandığında karanlık ortamda da çimlenebilir.', ans: true, exp: 'Doğru! Çimlenme için ışık ve toprak şart değildir. Tohum, ilk yeşil yapraklar açılana kadar kendi besin deposunu kullanır.' },
      { type: 'mc', code: 'FB.6.3.3', q: 'Bir öğrenci A kabına nemli pamuk ve 23 °C’de 10 fasulye, B kabına kuru pamuk ve 4 °C’de 10 fasulye (ikisi de aydınlıkta) koyarsa deney neden hatalı olur?', opts: ['Birden fazla bağımsız değişken değiştirildiği için', 'Pamuk yerine toprak kullanılmadığı için', 'Her iki kaba aynı tür tohum konulduğu için', 'Aydınlık ortam tercih edildiği için'], ans: 0, exp: 'Kontrollü deneyde aynı anda yalnızca 1 bağımsız değişken değiştirilmelidir. Hem su hem sıcaklık değiştiği için sonucun hangisinden kaynaklandığı belirlenemez.' },
      { type: 'mc', code: 'FB.6.3.3', q: 'Grafikte A düzeneği (nemli pamuk, 23 °C) 7. günde %90, B düzeneği (aşırı sulu pamuk, 23 °C) %20 çimlenme gösteriyorsa temel neden nedir?', opts: ['Sıcaklığın çok yüksek olması', 'Işık miktarının yetersiz olması', 'Pamuğun besin içermemesi', 'Oksijen erişiminin azalması'], ans: 3, exp: 'Aşırı su tohumun çevresindeki hava boşluklarını doldurduğu için oksijen erişimini kısıtlar ve çimlenmeyi düşürür.' },
      { type: 'mc', code: 'FB.6.3.3', q: '“Sıcaklık arttıkça belirli bir değere kadar çimlenme hızlanır” ifadesi bilimsel süreçte nedir?', opts: ['Sabit tutulan değişken', 'Hipotez (önerme)', 'Bağımlı değişken', 'Kontrol grubu'], ans: 1, exp: 'Test edilebilir bu önerme bir hipotezdir; kontrollü deney düzenekleriyle desteklenip desteklenmediği incelenir.' }
    ],
    mod4: [
      { type: 'mc', code: 'FB.6.3.4', q: 'Aşağıdaki hayvanlardan hangisi başkalaşım geçirmez?', opts: ['Kurbağa', 'Kelebek', 'Sivrisinek', 'Kedi'], ans: 3, exp: 'Kurbağa, kelebek ve sivrisinek başkalaşım geçirir. Kedi ise doğurarak çoğalan bir memelidir; başkalaşım geçirmez.' },
      { type: 'tf', code: 'FB.6.3.4', q: 'Tavuk yumurtayla, kedi ise doğurarak çoğalan canlılara örnektir.', ans: true, exp: 'Doğru! Tavuk ve kaplumbağa yumurtayla, kedi ise doğurarak çoğalır.' },
      { type: 'mc', code: 'FB.6.3.4', q: 'Hayvanların sağlıklı büyüme ve gelişmesini aşağıdakilerden hangisi olumlu etkiler?', opts: ['Çevre kirliliği', 'Yetersiz beslenme', 'Uygun yaşam alanı', 'Uygunsuz sıcaklık'], ans: 2, exp: 'Yeterli beslenme, su, uygun sıcaklık, temiz yaşam alanı ve yavru bakımı sağlıklı gelişimi destekler.' },
      { type: 'mc', code: 'FB.6.3.4', q: 'Kurbağanın yaşam döngüsünde iribaş aşamasından sonra ilk olarak hangi değişim gözlenir?', opts: ['Arka bacakların oluşması', 'Ön bacakların oluşması', 'Kuyruğun tamamen kaybolması', 'Akciğerlerin tamamen kapanması'], ans: 0, exp: 'Kurbağada iribaştan sonra önce arka bacaklar, ardından ön bacaklar oluşur ve kuyruk küçülür.' }
    ],
    mod5: [
      { type: 'mc', code: 'FB.6.3.5', q: 'İnsanda yumurta hücresinin üretildiği yapı hangisidir?', opts: ['Yumurta kanalı', 'Döl yatağı', 'Yumurtalık', 'Vajina'], ans: 2, exp: 'Yumurtalıklar dişi üreme hücresi olan yumurtayı üretir.' },
      { type: 'mc', code: 'FB.6.3.5', q: 'Döllenme sonrası gelişim aşamalarının doğru sıralaması hangisidir?', opts: ['Embriyo → Zigot → Fetüs → Bebek', 'Zigot → Embriyo → Fetüs → Bebek', 'Fetüs → Zigot → Embriyo → Bebek', 'Zigot → Fetüs → Embriyo → Bebek'], ans: 1, exp: 'Döllenmeyle ilk oluşan hücre zigottur; bölünerek embriyoyu, daha sonraki gelişim döneminde fetüsü ve doğumla bebeği oluşturur.' },
      { type: 'tf', code: 'FB.6.3.5', q: 'Döllenme ile rahim duvarına yerleşme aynı anda gerçekleşen tek bir olaydır.', ans: false, exp: 'Yanlış! Döllenme yumurta kanalında gerçekleşir; zigot bölünerek ilerler ve ayrı bir süreç olarak rahim duvarına yerleşir.' },
      { type: 'mc', code: 'FB.6.3.5', q: 'Erkek üreme sisteminde spermlerin üretildiği yapı hangisidir?', opts: ['Testis', 'Sperm kanalı', 'Salgı bezleri', 'Penis'], ans: 0, exp: 'Spermler testislerde üretilir ve sperm kanalı ile taşınır.' }
    ]
  };

  const MATCH_ACTIVITIES = {
    mod2: {
      title: 'Çiçek Yapısı ve Görevi Eşleştirme',
      pairs: [
        { left: 'Başçık', right: 'Polenlerin üretildiği yerdir' },
        { left: 'Tepecik', right: 'Polenleri yapışkan yüzeyiyle yakalar' },
        { left: 'Yumurtalık', right: 'Döllenme sonrası çoğunlukla meyveye dönüşür' },
        { left: 'Tohum Taslağı', right: 'Döllenme sonrası tohuma dönüşür' },
        { left: 'Çanak Yaprak', right: 'Tomurcuk hâlindeki çiçeği korur' }
      ]
    },
    mod5: {
      title: 'Üreme Organı ve Görevi Eşleştirme',
      pairs: [
        { left: 'Yumurtalık', right: 'Yumurta hücresini üretir' },
        { left: 'Yumurta Kanalı', right: 'Döllenmenin genellikle gerçekleştiği kanaldır' },
        { left: 'Döl Yatağı (Rahim)', right: 'Embriyo ve fetüsün geliştiği organdır' },
        { left: 'Testis', right: 'Sperm hücresini üretir' },
        { left: 'Sperm Kanalı', right: 'Spermleri salgı bezlerine ve dış kanala taşır' }
      ]
    }
  };

  const ORDER_ACTIVITIES = {
    mod4: {
      title: 'Kurbağa Yaşam Döngüsünü Sırala',
      correct: ['Yumurta', 'İribaş', 'Arka bacakların oluşması', 'Ön bacakların oluşması', 'Kuyruğun küçülmesi', 'Yetişkin kurbağa']
    },
    mod5: {
      title: 'İnsanda Gelişim Sırasını Kur',
      correct: ['Döllenme (Sperm + Yumurta)', 'Zigot oluşumu', 'Rahme ilerleme ve yerleşme', 'Embriyo gelişimi', 'Fetüs gelişimi', 'Doğum ve bebek']
    }
  };

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { visitedModules: {}, quizScores: {}, notebook: [], completedActivities: {} };
  }

  function saveProgress(prog) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prog));
    } catch (e) {}
  }

  function buildFlowerFindSvg(onPickId) {
    return `
      <div class="yl-box">
        <h4 class="yl-box-title"><i class="fa-solid fa-crosshairs"></i> Şema Üzerinde Yapı Bul: “Yumurtalık” hangisidir?</h4>
        <svg viewBox="0 0 260 175" style="width:100%;max-width:300px;display:block;margin:0 auto;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;">
          <rect x="122" y="128" width="16" height="40" fill="#15803d" data-find="sap" style="cursor:pointer" />
          <ellipse cx="102" cy="126" rx="18" ry="7" fill="#16a34a" transform="rotate(20 102 126)" data-find="canak" style="cursor:pointer" />
          <ellipse cx="158" cy="126" rx="18" ry="7" fill="#16a34a" transform="rotate(-20 158 126)" data-find="canak" style="cursor:pointer" />
          <ellipse cx="75" cy="70" rx="34" ry="18" fill="#f43f5e" transform="rotate(-25 75 70)" data-find="tac" style="cursor:pointer" />
          <ellipse cx="185" cy="70" rx="34" ry="18" fill="#f43f5e" transform="rotate(25 185 70)" data-find="tac" style="cursor:pointer" />
          <line x1="100" y1="110" x2="88" y2="56" stroke="#d97706" stroke-width="4" data-find="sapcik" style="cursor:pointer" />
          <circle cx="88" cy="52" r="8" fill="#d97706" data-find="bascik" style="cursor:pointer" />
          <line x1="160" y1="110" x2="172" y2="56" stroke="#d97706" stroke-width="4" data-find="sapcik" style="cursor:pointer" />
          <circle cx="172" cy="52" r="8" fill="#d97706" data-find="bascik" style="cursor:pointer" />
          <ellipse cx="130" cy="108" rx="22" ry="26" fill="#22c55e" stroke="#166534" stroke-width="2" data-find="yumurtalik" style="cursor:pointer" />
          <rect x="123" y="54" width="14" height="34" fill="#4ade80" data-find="borusu" style="cursor:pointer" />
          <ellipse cx="130" cy="48" rx="16" ry="8" fill="#facc15" stroke="#a16207" data-find="tepecik" style="cursor:pointer" />
          <circle cx="130" cy="112" r="6" fill="#fef08a" data-find="taslak" style="cursor:pointer" />
        </svg>
        <div id="${onPickId}" style="margin-top:6px;font-size:.73rem;font-weight:700;text-align:center;">Bir parçaya tıkla!</div>
      </div>
    `;
  }

  root.YasamAssessments = {
    QUIZ_BANK,
    MATCH_ACTIVITIES,
    ORDER_ACTIVITIES,
    loadProgress,
    saveProgress,
    buildFlowerFindSvg,
    STORAGE_KEY
  };
})(window);
