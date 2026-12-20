/**
 * ÖLÇME VE DEĞERLENDİRME MERKEZİ (FB.6.3.6 – FB.6.3.7)
 * 3B Model Üzerinde Organ Bulma • İç Salgı Bezlerini Konumlarına Yerleştirme
 * Eşleştirme • Refleks Sıralama • Sürükle-Bırak Karşılaştırma • Grafik Yorumlama
 * Tam Dengeli Çoktan Seçmeli (A:3, B:3, C:3, D:3) + Doğru/Yanlış + Sıfır PII Yerel Kayıt
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'rotali_denetleyici_3d_progress_v1';

  const FIND_3D_TARGETS = [
    { id: 'brain', label: 'Beyin', hint: 'Öğrenme, düşünme ve istemli hareketlerin merkezidir.' },
    { id: 'cerebellum', label: 'Beyincik', hint: 'Beynin arka-alt kısmındadır; denge ve kas uyumuna katkı sağlar.' },
    { id: 'medulla', label: 'Omurilik Soğanı', hint: 'Solunum, kalp atışı ve istemsiz tepkilere katkı sağlar.' },
    { id: 'spinalCord', label: 'Omurilik', hint: 'Omurga kanalının içinde yer alan sinir yapısıdır.' },
    { id: 'pituitary', label: 'Hipofiz Bezi', hint: 'Beynin alt kısmındadır; büyüme hormonunu salgılar.' },
    { id: 'thyroid', label: 'Tiroit Bezi', hint: 'Boynun ön kısmındadır; tiroksin salgılar.' },
    { id: 'adrenals', label: 'Böbrek Üstü Bezleri', hint: 'Böbreklerin üzerinde yer alan ayrı bezlerdir; adrenalin salgılar.' },
    { id: 'pancreas', label: 'Pankreas', hint: 'Midenin arkasındadır; insülin ve glukagon salgılar.' }
  ];

  const MATCH_SETS = {
    nervous: {
      title: 'Sinir Sistemi Bölümü ve Görevi Eşleştirme',
      pairs: [
        { left: 'Beyin', right: 'Öğrenme, hafıza ve istemli hareketleri yönetir' },
        { left: 'Beyincik', right: 'Denge ve kaslar arası koordinasyona yardımcı olur' },
        { left: 'Omurilik Soğanı', right: 'Solunum, kalp hızı ve öksürme/yutmaya katkı sağlar' },
        { left: 'Omurilik', right: 'Beyin–vücut iletişimi ve bazı refleksleri yürütür' },
        { left: 'Çevresel Sinirler', right: 'Uyarı ve komutları vücut ile merkez arasında taşır' }
      ]
    },
    glandHormone: {
      title: 'İç Salgı Bezi ve Hormon Eşleştirme',
      pairs: [
        { left: 'Hipofiz Bezi', right: 'Büyüme hormonu' },
        { left: 'Tiroit Bezi', right: 'Tiroksin' },
        { left: 'Böbrek Üstü Bezi', right: 'Adrenalin' },
        { left: 'Pankreas', right: 'İnsülin ve Glukagon' },
        { left: 'Eşeysel Bezler', right: 'Östrojen / Testosteron' }
      ]
    },
    hormoneRole: {
      title: 'Hormon ve Görevi Eşleştirme',
      pairs: [
        { left: 'Büyüme Hormonu', right: 'Büyüme ve gelişmeyi destekler' },
        { left: 'Tiroksin', right: 'Enerji kullanımı ve metabolizmayı düzenler' },
        { left: 'Adrenalin', right: 'Korku ve heyecana uyumu destekler' },
        { left: 'İnsülin', right: 'Kan şekerinin azalmasına katkı sağlar' },
        { left: 'Glukagon', right: 'Kan şekerinin yükselmesine katkı sağlar' }
      ]
    }
  };

  const REFLEX_ORDER = {
    title: 'Sıcak Yüzeyden El Çekme Refleksini Sırala',
    correct: [
      'El sıcak yüzeye temas eder',
      'Derideki alıcılar uyarılır',
      'Uyarı duyu sinirleriyle omuriliğe ulaşır',
      'Omurilikte sinirsel bağlantılar görev alır',
      'Kaslara sinyal iletilir ve el çekilir',
      'Uyarı bilgisi beyne de ulaşır'
    ]
  };

  const SLOT_GLANDS = [
    { id: 'pituitary', label: 'Hipofiz Bezi', y: 40, x: 90 },
    { id: 'thyroid', label: 'Tiroit Bezi', y: 74, x: 90 },
    { id: 'adrenals', label: 'Böbrek Üstü Bezleri', y: 128, x: 76 },
    { id: 'pancreas', label: 'Pankreas', y: 138, x: 102 },
    { id: 'gonads', label: 'Eşeysel Bezler', y: 174, x: 90 }
  ];

  // Tam dengeli ÇS cevap anahtarı: A(0):3, B(1):3, C(2):3, D(3):3
  const QUIZ_BANK = [
    { type: 'mc', code: 'FB.6.3.6', q: 'Bisiklet sürerken dengeye ve kaslar arasındaki koordinasyona yardımcı olan merkezî sinir sistemi bölümü hangisidir?', opts: ['Beyincik', 'Beyin', 'Omurilik', 'Omurilik soğanı'], ans: 0, exp: 'Beyincik hareketleri tek başına başlatmaz; dengeye ve kaslar arasındaki uyuma yardımcı olur.' },
    { type: 'mc', code: 'FB.6.3.6', q: 'Omurilik ile omurga arasındaki doğru ilişki aşağıdakilerden hangisidir?', opts: ['İkisi de aynı sinir sistemi organıdır', 'Omurga koruyucu kemik, omurilik sinir yapısıdır', 'Omurilik kemiktir, omurga bir iç salgı bezidir', 'Omurga ve omurilik yalnızca kolda bulunur'], ans: 1, exp: 'Omurilik ile omurga aynı yapı değildir. Omurga kemikten koruyucu sütundur; omurilik içindeki sinir sistemi organıdır.' },
    { type: 'mc', code: 'FB.6.3.6', q: 'Göz bebeğinin parlak ışıkta küçülmesi refleksi hangi yapının görev alanındadır?', opts: ['Omurilik', 'Beyincik', 'Beyin sapı (orta beyin)', 'Böbrek üstü bezi'], ans: 2, exp: 'Bütün refleksler omurilik tarafından yönetilmez! Göz bebeği ve göz kırpma reflekslerinde beyin sapı görev alır.' },
    { type: 'mc', code: 'FB.6.3.6', q: 'Tepki süresi oyununda ekrandaki yeşil ışığı görüp düğmeye basmak neden doğrudan omurilik refleksi değildir?', opts: ['Işık uyarısı yalnızca deride algılandığı için', 'Kaslar yerine yalnızca hormonlar çalıştığı için', 'Sinirler yerine yalnızca kan dolaşımı çalıştığı için', 'Beynin değerlendirme ve karar süreci devrede olduğu için'], ans: 3, exp: 'Ekrandaki ışığa basmak istemli tepki süresini ölçer; göz → beyin değerlendirme/karar → omurilik → el kasları yolu izlenir.' },
    { type: 'mc', code: 'FB.6.3.6', q: 'Omurilik soğanı ile ilgili aşağıdaki ifadelerden hangisi doğrudur?', opts: ['Kalbin her atışını tek başına başlatır', 'Solunum ve kalp hızının düzenlenmesine katkı sağlar', 'Büyüme hormonunu doğrudan kana salgılar', 'Kandaki şeker miktarını azaltmayı sağlar'], ans: 1, exp: 'Kalbin kendi ritim oluşturma özelliği vardır; omurilik soğanı kalp atışı ve solunumun düzenlenmesine katkı sağlar.' },
    { type: 'mc', code: 'FB.6.3.6', q: 'Duyu organlarıyla ilgili aşağıdaki eşleştirmelerden hangisi doğrudur?', opts: ['Işık → Deri → Omurilik → Beyin', 'Ses → Dil → Omurilik → Beyin', 'Dokunma → Deri → Omurilik → Beyin', 'Koku → Kulak → Omurilik → Beyin'], ans: 2, exp: 'Dokunma, basınç ve sıcaklık bilgileri derideki alıcılardan sinirler ve omurilik üzerinden beyne iletilir.' },
    { type: 'mc', code: 'FB.6.3.7', q: 'Boynun ön bölümünde bulunan ve enerji kullanımının düzenlenmesine katkı sağlayan iç salgı bezi hangisidir?', opts: ['Tiroit bezi', 'Hipofiz bezi', 'Pankreas', 'Eşeysel bezler'], ans: 0, exp: 'Tiroit bezi tiroksin hormonu salgılayarak enerji kullanımı ve metabolizmanın düzenlenmesine katkı sağlar.' },
    { type: 'mc', code: 'FB.6.3.7', q: 'Midenin arka bölümünde bulunan ve insülin ile glukagon hormonlarını salgılayan organ hangisidir?', opts: ['Böbrek', 'Hipofiz', 'Tiroit', 'Pankreas'], ans: 3, exp: 'Pankreas midenin arkasında bulunur; kan şekerinin dengelenmesinde insülin ve glukagon salgılar.' },
    { type: 'mc', code: 'FB.6.3.7', q: 'Grafikte yemek sonrasında kan şekeri yükseldiğinde hangi hormon salgısının artması beklenir?', chartScenario: 'after_meal', opts: ['Adrenalin', 'İnsülin', 'Glukagon', 'Tiroksin'], ans: 1, exp: 'Yemek sonrası yükselen kan şekerini dengeye doğru azaltmak için pankreastan insülin salgılanır.' },
    { type: 'mc', code: 'FB.6.3.7', q: 'Böbrek üstü bezleriyle ilgili hangi açıklama bilimsel olarak doğrudur?', opts: ['Böbrek üstündeki ayrı bezlerdir, adrenalin salgılar', 'Böbreklerle tamamen aynı boşaltım organıdır', 'İnsülin salgılayarak kan şekerini düşürür', 'Beynin alt kısmında bulunur ve büyümeyi yönetir'], ans: 0, exp: 'Böbrek üstü bezleri böbreklerden ayrı yapılardır; korku ve heyecan anlarında adrenalin salgılar.' },
    { type: 'mc', code: 'FB.6.3.7', q: 'Hormonların kandaki taşınması ve etki biçimi hakkında hangisi doğrudur?', opts: ['Tüm vücut hücrelerini aynı şekilde etkiler', 'Yalnızca sinir lifleriyle organlara taşınır', 'Kanla taşınır, uygun hedef hücreleri etkiler', 'Gerçekte mor, sarı ve kırmızı renktedir'], ans: 2, exp: 'Hormonlar kan yoluyla taşınır ve yalnızca uygun hedef hücrelerde etki gösterir; simülasyon renkleri yalnızca eğitim amaçlıdır.' },
    { type: 'mc', code: 'FB.6.3.7', q: 'Bir öğrencinin “Ani korkuda kalbin hızlanması yalnızca adrenalinin etkisidir” ifadesi nasıl düzeltilmelidir?', opts: ['Adrenalin yalnızca sindirim sistemini etkiler', 'Yalnızca tiroit bezi bu tepkiyi oluşturur', 'İnsülin ve glukagon solunumu hızlandırır', 'Sinir ve hormonal sistem birlikte çalışır'], ans: 3, exp: 'Ani korku ve heyecanda kalp atışı ve solunum değişimi, sinir sistemi ile böbrek üstü bezlerinden salgılanan adrenalinin birlikte çalışmasının sonucudur.' },
    { type: 'tf', code: 'FB.6.3.6', q: 'Beyincik hareketleri tek başına başlatan merkezdir.', ans: false, exp: 'Yanlış! Beyincik hareketleri tek başına başlatmaz; denge ve kas koordinasyonuna yardımcı olur.' },
    { type: 'tf', code: 'FB.6.3.6', q: 'Sıcak yüzeye dokunulduğunda elin çekilmesi refleksinde uyarıya ilişkin bilgi beyne de ulaşır.', ans: true, exp: 'Doğru! El omurilik refleksiyle hızla çekilir; bilgi beyne de ulaşarak sıcaklık ve acı algılanır.' },
    { type: 'tf', code: 'FB.6.3.7', q: 'Öğünler arasında kan şekeri düşebildiğinde glukagon salgısı artarak karaciğerden kana glikoz verilmesini destekler.', ans: true, exp: 'Doğru! Glukagon kan şekerinin dengeye doğru yükselmesine katkı sağlar.' },
    { type: 'tf', code: 'FB.6.3.7', q: 'Büyüme ve gelişme yalnızca büyüme hormonuna bağlıdır; çevresel faktörler etkisizdir.', ans: false, exp: 'Yanlış! Büyüme; kalıtsal özellikler, hormonlar (hipofiz ve tiroit) ve çevresel faktörlerin birlikte etkisiyle gerçekleşir.' },
    { type: 'tf', code: 'FB.6.3.6–7', q: 'Sinirsel tepkiler genellikle hızlı, hormonal etkiler genellikle daha uzun sürer; ancak bu mutlak bir kural değildir.', ans: true, exp: 'Doğru! İki sistem farklı hız ve sürelerde çalışır ve birlikte vücudun uyumunu sağlar.' }
  ];

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { visited: {}, quizScores: {}, find3dBest: 0, completed: {} };
  }

  function saveProgress(p) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch (e) {}
  }

  root.DenetleyiciAssessments = {
    FIND_3D_TARGETS,
    MATCH_SETS,
    REFLEX_ORDER,
    SLOT_GLANDS,
    QUIZ_BANK,
    loadProgress,
    saveProgress
  };
})(window);
