/**
 * ROTALI FENCİ – SÜRTÜNME KUVVETİ SANAL LABORATUVARI
 * Türkiye Yüzyılı Maarif Modeli – FB.5.2.4 (5. Sınıf Fen Bilimleri | 2. Ünite)
 * 11 Ana Bölüm, 22 Ana Deney, 24 Günlük Yaşam 3D Senaryosu, 1453 Tarihî Bilim Modülü,
 * 5 STEM Mühendislik Görevi, 9 Oyunlaştırma Rozeti ve 64 Soruluk Değerlendirme Havuzu
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FrictionContent = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CURRICULUM_META = {
    code: 'FB.5.2.4',
    grade: '5. Sınıf Fen Bilimleri',
    unit: '2. Ünite – Kuvveti Tanıyalım',
    title: 'SÜRTÜNME KUVVETİ – KEŞFET, DENE, ÖĞREN!',
    outcome: 'Sürtünme kuvvetinin çeşitli ortamlardaki etkilerine yönelik tümevarımsal akıl yürütebilme.',
    processComponents: [
      'a) Sürtünme kuvveti ile ilgili günlük yaşamdan ön bilgilerini kullanarak örüntü oluşturur.',
      'b) Sürtünme kuvvetinin çeşitli ortamlardaki etkilerine yönelik genelleme yapar.'
    ],
    modelNotice: 'Eğitim amaçlı sanal laboratuvar modelidir; ekrandaki sayısal değerler 5. sınıf düzeyinde bilimsel karşılaştırma yapmak için g = 10 N/kg kabulüyle hesaplanır ve gerçek saha ölçümlerinin yerini almaz.'
  };

  const SECTIONS = [
    { id: 'sec-1', num: 1, title: 'Sürtünme Kuvvetini Tanıyalım', subtitle: 'İtme, yavaşlama ve kuvvet yönü keşfi', previewScene: 'solid_push', experiments: ['exp-1'], color: '#0891b2' },
    { id: 'sec-2', num: 2, title: 'Katı Yüzeylerde Sürtünme', subtitle: '6 yüzey, dinamometre, kütle ve yuvarlanma', previewScene: 'solid_multi', experiments: ['exp-2', 'exp-3', 'exp-4', 'exp-5'], color: '#1d4ed8' },
    { id: 'sec-3', num: 3, title: 'Sıvılarda Sürtünme – Su Direnci', subtitle: 'Şeffaf su tankı, şekiller, gemiler ve yüzücüler', previewScene: 'water_tank', experiments: ['exp-6', 'exp-7', 'exp-8', 'exp-9'], color: '#0284c7' },
    { id: 'sec-4', num: 4, title: 'Gazlarda Sürtünme – Hava Direnci', subtitle: 'Rüzgâr tüneli, paraşüt, kâğıt ve havasız ortam', previewScene: 'wind_tunnel', experiments: ['exp-10', 'exp-11', 'exp-12', 'exp-13', 'exp-14'], color: '#0ea5e9' },
    { id: 'sec-5', num: 5, title: 'Sürtünme Kuvvetini Artıralım', subtitle: 'Ayakkabı tabanı, fren mesafesi, bisiklet, kalem', previewScene: 'braking', experiments: ['exp-15', 'exp-16', 'exp-17', 'exp-18'], color: '#0f766e' },
    { id: 'sec-6', num: 6, title: 'Sürtünme Kuvvetini Azaltalım', subtitle: 'Yağlama, rulman, taşıma yöntemleri ve kızaklar', previewScene: 'gears', experiments: ['exp-19', 'exp-20', 'exp-21', 'exp-22'], color: '#0369a1' },
    { id: 'sec-7', num: 7, title: 'Günlük Yaşamda Sürtünme', subtitle: '24 etkileşimli 3B günlük yaşam problemi', previewScene: 'daily_3d', experiments: [], color: '#1e40af' },
    { id: 'sec-8', num: 8, title: 'Tarihin İçinde Bilim', subtitle: '1453 – Fatih Sultan Mehmet ve Gemilerin Karadan Yürütülmesi', previewScene: 'history_1453', experiments: [], color: '#b45309' },
    { id: 'sec-9', num: 9, title: 'STEM Tasarım Atölyesi', subtitle: '5 mühendislik tasarımı – 7 adımlı tasarım döngüsü', previewScene: 'stem_workshop', experiments: [], color: '#047857' },
    { id: 'sec-10', num: 10, title: 'Bilimsel Deney Defterim', subtitle: 'Kayıtlı deneyler, grafikler ve PDF/Yazdır raporu', previewScene: 'main_lab', experiments: [], color: '#334155' },
    { id: 'sec-11', num: 11, title: 'Kendimi Değerlendiriyorum', subtitle: '64 soruluk havuzdan 20 soruluk etkileşimli ölçme', previewScene: 'main_lab', experiments: [], color: '#1e3a8a' }
  ];

  const BADGES = [
    { id: 'badge-dedektif', name: 'Sürtünme Dedektifi', desc: 'Sürtünmenin yönünü ve hareketi engelleyici etkisini keşfettin.', icon: 'fa-magnifying-glass' },
    { id: 'badge-yuzey', name: 'Yüzey Uzmanı', desc: 'Farklı katı yüzeyleri ve pürüzlülüğün etkisini karşılaştırdın.', icon: 'fa-layer-group' },
    { id: 'badge-dinamometre', name: 'Dinamometre Ustası', desc: 'Yaylı dinamometre ile sürtünme kuvvetini Newton cinsinden ölçtün.', icon: 'fa-scale-balanced' },
    { id: 'badge-su', name: 'Su Direnci Uzmanı', desc: 'Su ortamında şekil ve akıcılığın etkisini deneyledin.', icon: 'fa-water' },
    { id: 'badge-hava', name: 'Hava Direnci Uzmanı', desc: 'Rüzgâr tüneli, paraşüt ve havasız ortam deneylerini tamamladın.', icon: 'fa-wind' },
    { id: 'badge-ulasim', name: 'Güvenli Ulaşım Uzmanı', desc: 'Fren, lastik, yağlama ve rulman deneylerini başarıyla bitirdin.', icon: 'fa-car-side' },
    { id: 'badge-muhendis', name: 'Genç Mühendis', desc: 'STEM Tasarım Atölyesinde en az bir mühendislik döngüsü tamamladın.', icon: 'fa-compass-drafting' },
    { id: 'badge-arastirmaci', name: 'Bilimsel Araştırmacı', desc: 'Deney defterine veri, tahmin, değişken ve çıkarım kaydettin.', icon: 'fa-book-open' },
    { id: 'badge-profesor', name: 'Sürtünme Kuvveti Profesörü', desc: 'Bilgi ve beceri değerlendirmesinde üstün başarı gösterdin.', icon: 'fa-graduation-cap' }
  ];

  const EXPERIMENTS = [
    {
      id: 'exp-1',
      sectionId: 'sec-1',
      num: 1,
      title: 'Deney 1: Hareket Eden Cisme Ne Olur?',
      purpose: 'Yatay masa üzerinde kısa süre itilen bloğun neden yavaşlayıp durduğunu ve kuvvet oklarının yönünü keşfetmek.',
      tools: ['Ahşap blok', 'Laboratuvar masası', 'Seçilebilir kaplama yüzeyleri', '3B kuvvet okları'],
      sceneType: 'exp1_push',
      chartType: 'time_velocity',
      badgeId: 'badge-dedektif',
      controls: ['force', 'direction', 'surface', 'arrows', 'slowmo'],
      predictionQuestion: 'Ahşap bloğa kısa süreli bir itme kuvveti uygulayıp bıraktığımızda blok ne yapar?',
      predictionOptions: [
        'Aynı hızla sonsuza kadar hareket etmeye devam eder.',
        'Bir süre ilerledikten sonra temas ettiği yüzeyle arasındaki sürtünme nedeniyle yavaşlar ve durur.',
        'İtme bittiği anda olduğu yerde anında donar.'
      ],
      questions: [
        'Cisim neden yavaşladı?',
        'Cisim neden durdu?',
        'Sürtünme kuvveti hangi yönde etki etti?',
        'Yüzeyi değiştirdiğimizde ne olur?'
      ],
      variablesQuiz: {
        independentOptions: ['Yüzey türü / itme kuvveti', 'Bloğun rengi', 'Masa yüksekliği'],
        independentCorrect: 0,
        dependentOptions: ['Bloğun durma süresi ve aldığı yol', 'Bloğun malzemesi', 'Oda sıcaklığı'],
        dependentCorrect: 0,
        controlledOptions: ['Bloğun kütlesi ve malzemesi', 'Alınan yol', 'Durma süresi'],
        controlledCorrect: 0
      },
      takeaway: 'Sürtünme kuvveti, birbirine temas eden yüzeyler arasındaki göreli harekete veya hareket eğilimine karşı yönde etki eder. Bu nedenle yatay yüzeyde serbest bırakılan cisimler yavaşlar ve durur.'
    },
    {
      id: 'exp-2',
      sectionId: 'sec-2',
      num: 2,
      title: 'Deney 2: Hangi Yüzeyde Daha Kolay Hareket Eder?',
      purpose: 'Altı farklı yüzeyde (buz, cam, fayans, ahşap, halı, zımpara) aynı başlangıç hızıyla bırakılan cismin durma mesafesini karşılaştırmak.',
      tools: ['6 farklı zemin yolu', '5 farklı test cismi', '2 veya 3 kulvarlı eş zamanlı karşılaştırma pisti'],
      sceneType: 'exp2_surfaces',
      chartType: 'surface_distance',
      badgeId: 'badge-yuzey',
      controls: ['surface', 'compareSurfaces', 'objectType', 'initialVelocity', 'arrows', 'slowmo'],
      predictionQuestion: 'Aynı ahşap bloğu eşit başlangıç hızıyla buz, ahşap ve zımpara üzerine bırakırsak en uzun yolu hangisinde alır?',
      predictionOptions: [
        'Zımpara kâğıdı üzerinde en uzun yolu alır.',
        'Buz üzerinde sürtünme çok az olduğu için en uzun yolu alır.',
        'Üçünde de tam olarak aynı mesafede durur.'
      ],
      variablesQuiz: {
        independentOptions: ['Yüzey türü', 'Başlangıç hızı', 'Cismin kütlesi'],
        independentCorrect: 0,
        dependentOptions: ['Durma mesafesi ve sürtünme kuvveti', 'Cismin cinsi', 'Başlangıç hızı'],
        dependentCorrect: 0,
        controlledOptions: ['Başlangıç hızı ve kullanılan cisim', 'Yüzey türü', 'Durma mesafesi'],
        controlledCorrect: 0
      },
      takeaway: 'Pürüzlülüğü az olan yüzeylerde (buz, cam) sürtünme kuvveti küçük olduğu için cisim daha uzun yol alır; pürüzlü yüzeylerde (halı, zımpara) çabuk durur. Ancak sürtünme sadece pürüzlülüğe değil, temas eden malzemelerin cinsine de bağlıdır.'
    },
    {
      id: 'exp-3',
      sectionId: 'sec-2',
      num: 3,
      title: 'Deney 3: Dinamometre ile Sürtünme Kuvvetini Ölçelim',
      purpose: 'Yaylı dinamometre ile yatay yüzeydeki bloğu sabit hızla çekerek sürtünme kuvvetini Newton (N) cinsinden ölçmek.',
      tools: ['Gerçekçi yaylı dinamometre', 'Ahşap blok', 'Farklı yüzey kaplamaları'],
      sceneType: 'exp3_dynamometer',
      chartType: 'surface_friction',
      badgeId: 'badge-dinamometre',
      controls: ['surface', 'objectType', 'constantSpeedPull', 'arrows', 'slowmo'],
      predictionQuestion: 'Aynı ahşap bloğu sabit hızla çekebilmek için dinamometrede okunan kuvvet hangi yüzeyde en büyük olur?',
      predictionOptions: [
        'Cam yüzeyde',
        'Zımpara kâğıdı yüzeyde',
        'Buz yüzeyde'
      ],
      variablesQuiz: {
        independentOptions: ['Yüzey türü', 'Dinamometre markası', 'Çekme hızı (sabit)'],
        independentCorrect: 0,
        dependentOptions: ['Dinamometrede okunan sürtünme kuvveti (N)', 'Bloğun kütlesi', 'Bloğun hacmi'],
        dependentCorrect: 0,
        controlledOptions: ['Bloğun kütlesi ve sabit çekme hızı', 'Okunan Newton değeri', 'Yüzey türü'],
        controlledCorrect: 0
      },
      takeaway: 'Blok harekete geçmeden önce statik sürtünmeyi aşmak için daha fazla kuvvet gerekir. Blok sabit hızla çekildiği sırada dinamometrede okunan çekme kuvveti, sürtünme kuvvetinin büyüklüğüne eşittir.'
    },
    {
      id: 'exp-4',
      sectionId: 'sec-2',
      num: 4,
      title: 'Deney 4: Cismin Kütlesi Değişirse Ne Olur?',
      purpose: 'Aynı yüzey ve temas malzemesi sabitken bloğun kütlesini artırarak sürtünme kuvvetinin nasıl değiştiğini ölçmek.',
      tools: ['Ahşap blok', '500 g, 1 kg, 2 kg kütle ağırlıkları (sürükle-bırak)', 'Yaylı dinamometre'],
      sceneType: 'exp4_mass',
      chartType: 'mass_friction',
      badgeId: 'badge-dinamometre',
      controls: ['massButtons', 'surface', 'arrows', 'slowmo'],
      predictionQuestion: 'Yüzey aynı kalmak şartıyla bloğun üzerine ekstra kütleler koyarsak bloğu sabit hızla çekmek için gereken kuvvet nasıl değişir?',
      predictionOptions: [
        'Kuvvet azalır, blok daha kolay kayar.',
        'Kütle arttıkça yüzeye daha fazla bastırdığı için sürtünme kuvveti büyür ve daha çok çekme kuvveti gerekir.',
        'Kütle değişimi sürtünmeyi hiçbir şekilde etkilemez.'
      ],
      variablesQuiz: {
        independentOptions: ['Cismin toplam kütlesi', 'Masa yüzeyi', 'Yaylı dinamometre'],
        independentCorrect: 0,
        dependentOptions: ['Sürtünme kuvveti (çekme kuvveti)', 'Yüzey cinsi', 'Yer çekimi'],
        dependentCorrect: 0,
        controlledOptions: ['Yüzey türü ve temas eden yüzey malzemesi', 'Toplam kütle', 'Ölçülen kuvvet'],
        controlledCorrect: 0
      },
      takeaway: 'Temas eden yüzeyler aynıyken cismin kütlesi artırıldığında yatay zemine uygulanan bastırma kuvveti artar; bu da oluşan sürtünme kuvvetinin büyümesini sağlar.'
    },
    {
      id: 'exp-5',
      sectionId: 'sec-2',
      num: 5,
      title: 'Deney 5: Kayma mı, Yuvarlanma mı?',
      purpose: 'Özdeş yükü sürükleme, yuvarlak silindirler ve tekerlekli taşıma arabası üzerinde çekerek dinamometre okumalarını karşılaştırmak.',
      tools: ['3 özdeş yük düzeneği', 'Yuvarlak ahşap silindirler', 'Tekerlekli araba', 'Dinamometre'],
      sceneType: 'exp5_rolling',
      chartType: 'surface_friction',
      badgeId: 'badge-yuzey',
      controls: ['transportMode', 'massButtons', 'arrows', 'slowmo'],
      predictionQuestion: 'Aynı yükü yatay ahşap zeminde hareket ettirmek için hangi yöntemde dinamometre en küçük değeri gösterir?',
      predictionOptions: [
        'Doğrudan zeminde sürüklerken',
        'Tekerlekli taşıma arabasıyla çekerken',
        'Üç yöntemde de değerler aynıdır'
      ],
      variablesQuiz: {
        independentOptions: ['Taşıma yöntemi (kayma / silindir / tekerlek)', 'Yükün kütlesi', 'Zeminin cinsi'],
        independentCorrect: 0,
        dependentOptions: ['Hareket için gereken çekme kuvveti (N)', 'Yükün kütlesi', 'Ortam sıcaklığı'],
        dependentCorrect: 0,
        controlledOptions: ['Yükün kütlesi ve zemin türü', 'Taşıma yöntemi', 'Dinamometre ölçümü'],
        controlledCorrect: 0
      },
      takeaway: 'Kayma hareketi yerine tekerlek veya yuvarlak silindirler kullanıldığında sürtünme kaynaklı direnç çok büyük oranda azalır. Tekerleğin icadı bu sayede taşımacılığı kolaylaştırmıştır.'
    },
    {
      id: 'exp-6',
      sectionId: 'sec-3',
      num: 6,
      title: 'Deney 6: Suda Hangi Cisim Daha Kolay Hareket Eder?',
      purpose: 'Eşit kütle ve ön kesit alanına sahip 6 farklı 3B şeklin su tankı içindeki su direncini sabit kuvvet ve sabit hız modlarında ölçmek.',
      tools: ['Şeffaf su tankı', '6 farklı 3B cisim şekli', 'Su akış çizgileri', 'Çekme düzeneği'],
      sceneType: 'exp6_water_shapes',
      chartType: 'shape_water_drag',
      badgeId: 'badge-su',
      controls: ['fluidShape', 'fluidMode', 'driveForce', 'streamlines', 'arrows', 'slowmo'],
      predictionQuestion: 'Ön kesit alanı ve kütlesi aynı olan küp, küre ve damla biçimli cisimler suda aynı hızla hareket ettirilirse hangisi en az su direnciyle karşılaşır?',
      predictionOptions: [
        'Yassı levha ve küp',
        'Damla biçimli akıcı cisim',
        'Hepsine aynı su direnci etki eder'
      ],
      variablesQuiz: {
        independentOptions: ['Cismin geometrik şekli', 'Cismin kütlesi', 'Su ortamı'],
        independentCorrect: 0,
        dependentOptions: ['Su direnci ve hareket hızı', 'Cismin kesit alanı', 'Suyun miktarı'],
        dependentCorrect: 0,
        controlledOptions: ['Cismin kütlesi, ön kesit alanı ve su ortamı', 'Cismin şekli', 'Su direnci'],
        controlledCorrect: 0
      },
      takeaway: 'Su içindeki hareketi zorlaştıran sürtünme etkisine su direnci denir. Suyu yanlara doğru akıcı biçimde yaran damla ve denizaltı biçimleri su direncini büyük ölçüde azaltır.'
    },
    {
      id: 'exp-7',
      sectionId: 'sec-3',
      num: 7,
      title: 'Deney 7: Gemiler Neden Farklı Tasarlanır?',
      purpose: 'Gerçekçi deniz taşıtlarını ve kontrollü deney teknelerinin ön gövde biçimlerini inceleyerek hidrodinamik tasarımı kavramak.',
      tools: ['Hız teknesi, balıkçı teknesi, yük gemisi, denizaltı', 'Kontrollü ön gövde test teknesi'],
      sceneType: 'exp7_ships',
      chartType: 'shape_water_drag',
      badgeId: 'badge-su',
      controls: ['shipType', 'hullBow', 'driveForce', 'streamlines', 'arrows', 'slowmo'],
      predictionQuestion: 'Motor itme gücü ve boyutları aynı tutulan üç model tekneden ön ucu sivri ve V-biçimli olan nasıl hareket eder?',
      predictionOptions: [
        'Küt ön gövdeli tekneye göre daha az su direnciyle karşılaşır ve daha hızlı ilerler.',
        'Önü sivri olduğu için suya daha çok takılır ve yavaşlar.',
        'Ön şekil tekne hızını etkilemez.'
      ],
      variablesQuiz: {
        independentOptions: ['Teknenin ön gövde şekli', 'Suyun yoğunluğu', 'Motor itme kuvveti (kontrollü)'],
        independentCorrect: 0,
        dependentOptions: ['Su direnci ve ulaşılabilen hız', 'Teknenin rengi', 'Depo hacmi'],
        dependentCorrect: 0,
        controlledOptions: ['Motor itme kuvveti ve tekne boyutları', 'Ön gövde şekli', 'Su direnci'],
        controlledCorrect: 0
      },
      takeaway: 'Sivri ve akıcı ön gövdeler suyu kolayca yararak su direncini azaltır. Gerçek gemilerin hızları gövde biçiminin yanında motor gücü ve büyüklüklerine de bağlıdır.'
    },
    {
      id: 'exp-8',
      sectionId: 'sec-3',
      num: 8,
      title: 'Deney 8: Su mu, Hava mı?',
      purpose: 'Yan yana şeffaf bölmelerde aynı hızla ray üzerinde ilerletilen özdeş cisimlere uygulanan hava direnci ve su direncini kıyaslamak.',
      tools: ['İki bölmeli (Hava / Su) şeffaf deney düzeneği', 'Raylı taşıyıcı mekanizma', 'Özdeş iki küre'],
      sceneType: 'exp8_air_vs_water',
      chartType: 'shape_water_drag',
      badgeId: 'badge-su',
      controls: ['fluidShape', 'targetSpeed', 'streamlines', 'arrows', 'slowmo'],
      predictionQuestion: 'Aynı şekil ve büyüklükteki özdeş iki cisim aynı hızla birisi havada, diğeri suda hareket ederse hangisinde direnç daha büyüktür?',
      predictionOptions: [
        'Havadaki direnç sudan daha büyüktür.',
        'Sudaki direnç havadaki dirence göre katbekat daha büyüktür.',
        'İkisi de aynı direnci uygular.'
      ],
      variablesQuiz: {
        independentOptions: ['Akışkan ortamın türü (Hava / Su)', 'Cismin şekli', 'Hareket hızı'],
        independentCorrect: 0,
        dependentOptions: ['Cisme etki eden direnç kuvveti', 'Cismin boyutu', 'Ray uzunluğu'],
        dependentCorrect: 0,
        controlledOptions: ['Cismin şekli, boyutu ve hareket hızı', 'Ortam türü', 'Direnç kuvveti'],
        controlledCorrect: 0
      },
      takeaway: 'Sıvı tanecikleri gaz taneciklerine göre çok daha yoğun ve birbirine yakın olduğundan aynı hızdaki cisimlere uygulanan su direnci, hava direncinden çok daha büyüktür.'
    },
    {
      id: 'exp-9',
      sectionId: 'sec-3',
      num: 9,
      title: 'Deney 9: Yüzücünün Su Direnci',
      purpose: 'Havuz içinde kolları açık duruş ile kolları öne uzatılmış akıcı yüzme duruşunun su direncini karşılaştırmak.',
      tools: ['Yüzme havuzu 3B sahnesi', 'Artiküle yüzücü modelleri', 'Su akışı çizgileri'],
      sceneType: 'exp9_swimmer',
      chartType: 'shape_water_drag',
      badgeId: 'badge-su',
      controls: ['swimmerPose', 'targetSpeed', 'streamlines', 'arrows', 'slowmo'],
      predictionQuestion: 'Yüzücüler suya dalarken ve ilerlerken neden kollarını öne uzatıp vücutlarını ince ve düz tutarlar?',
      predictionOptions: [
        'Suya temas eden ön yüzey alanını küçültüp su direncini azaltmak için',
        'Su direncini artırmak için',
        'Daha çok ses çıkarmak için'
      ],
      variablesQuiz: {
        independentOptions: ['Yüzücünün vücut duruşu', 'Havuzdaki su', 'Çekme hızı'],
        independentCorrect: 0,
        dependentOptions: ['Su direnci kuvveti', 'Yüzücü kütlesi', 'Havuz derinliği'],
        dependentCorrect: 0,
        controlledOptions: ['Çekme hızı ve su ortamı', 'Vücut duruşu', 'Su direnci'],
        controlledCorrect: 0
      },
      takeaway: 'Akıcı vücut duruşu, suyun karşıladığı yüzey alanını daraltarak su direncini önemli ölçüde azaltır ve yüzücünün daha az enerjiyle daha hızlı ilerlemesini sağlar.'
    },
    {
      id: 'exp-10',
      sectionId: 'sec-4',
      num: 10,
      title: 'Deney 10: Düz Kâğıt mı, Buruşturulmuş Kâğıt mı?',
      purpose: 'Aynı kütleye sahip düz ve buruşturulmuş kâğıdın aynı yükseklikten bırakıldığında hava direncinin düşmeye etkisini incelemek.',
      tools: ['Eşit kütleli 2 A4 kâğıdı (Düz ve Buruşturulmuş)', '1m–10m bırakma kulesi', 'Kronometre'],
      sceneType: 'exp10_paper',
      chartType: 'parachute_time',
      badgeId: 'badge-hava',
      controls: ['dropHeight', 'arrows', 'slowmo'],
      predictionQuestion: 'Aynı kütledeki düz kâğıt ile sıkıca buruşturulmuş kâğıt aynı yükseklikten aynı anda bırakılırsa hangisi yere daha önce ulaşır?',
      predictionOptions: [
        'Buruşturulmuş kâğıt daha ağırlaştığı için önce düşer.',
        'İkisinin kütlesi aynıdır; ancak düz kâğıdın yüzey alanı geniş olduğu için daha fazla hava direnciyle yavaşlar, buruşturulmuş kâğıt yere önce ulaşır.',
        'Kütleleri eşit olduğu için kesinlikle aynı anda yere çarparlar.'
      ],
      variablesQuiz: {
        independentOptions: ['Kâğıdın şekli ve havaya bakan yüzey alanı', 'Kâğıdın kütlesi', 'Bırakılma yüksekliği'],
        independentCorrect: 0,
        dependentOptions: ['Düşme süresi ve hava direnci', 'Kâğıdın rengi', 'Bırakma yüksekliği'],
        dependentCorrect: 0,
        controlledOptions: ['Kâğıtların kütlesi ve bırakılma yüksekliği', 'Yüzey alanı', 'Düşme süresi'],
        controlledCorrect: 0
      },
      takeaway: 'Kâğıt buruşturulduğunda kütlesi değişmez! Sadece havaya temas eden geniş yüzey alanı küçüldüğü için hava direnci azalır ve buruşturulmuş kâğıt daha kısa sürede yere ulaşır.'
    },
    {
      id: 'exp-11',
      sectionId: 'sec-4',
      num: 11,
      title: 'Deney 11: Paraşüt Tasarlayalım',
      purpose: 'Küçük, orta ve büyük paraşütler ile farklı biçimleri aynı yükle test ederek yüzey alanının hava direncine etkisini keşfetmek.',
      tools: ['3 boyutlu paraşütler (Küçük/Orta/Büyük + Karşılaştırma)', 'Özdeş test yükleri', 'Yükseklik kulesi'],
      sceneType: 'exp11_parachute',
      chartType: 'parachute_time',
      badgeId: 'badge-hava',
      controls: ['parachuteSize', 'parachuteShape', 'parachuteVent', 'dropHeight', 'compareParachutes', 'streamlines', 'arrows', 'slowmo'],
      predictionQuestion: 'Paraşütlerde hava direncinin artırılması neden istenir?',
      predictionOptions: [
        'İniş hızını yavaşlatarak yükün veya insanın yere güvenli şekilde inmesini sağlamak için',
        'Paraşütün daha hızlı düşmesi için',
        'Kütleyi ortadan kaldırmak için'
      ],
      variablesQuiz: {
        independentOptions: ['Paraşütün büyüklüğü / yüzey alanı', 'Test yükünün kütlesi', 'Bırakılma yüksekliği'],
        independentCorrect: 0,
        dependentOptions: ['Yere inme süresi ve iniş hızı', 'Yükün kütlesi', 'Yükseklik'],
        controlledOptions: ['Test yükünün kütlesi ve bırakılma yüksekliği', 'Paraşüt büyüklüğü', 'Düşme süresi'],
        controlledCorrect: 0
      },
      takeaway: 'Eşit yük ve eşit yükseklikte paraşütün yüzey alanı büyüdükçe karşılaştığı hava direnci artar; böylece iniş hızı azalır ve yük yere daha yavaş ve güvenli iner.'
    },
    {
      id: 'exp-12',
      sectionId: 'sec-4',
      num: 12,
      title: 'Deney 12: Rüzgâr Tünelinde Otomobiller',
      purpose: 'Gerçekçi rüzgâr tünelinde dört farklı araç modelinin çevresindeki hava akış çizgilerini ve hava direncini karşılaştırmak.',
      tools: ['3B Rüzgâr Tüneli', '4 araç modeli', 'Ön kesit eşitleme modu', 'Akış çizgisi görselleştirici'],
      sceneType: 'exp12_wind_tunnel',
      chartType: 'shape_air_drag',
      badgeId: 'badge-hava',
      controls: ['vehicleType', 'windSpeed', 'equalFrontalArea', 'streamlines', 'arrows', 'slowmo'],
      predictionQuestion: 'Aynı ön kesit alanına ve aynı rüzgâr hızına maruz kalan kutu biçimli araç ile akıcı elektrikli otomobilden hangisinde hava direnci daha azdır?',
      predictionOptions: [
        'Kutu biçimli araçta',
        'Akıcı aerodinamik tasarımlı elektrikli otomobilde',
        'İkisinde de hava direnci eşittir'
      ],
      variablesQuiz: {
        independentOptions: ['Araç gövdesinin aerodinamik şekli', 'Rüzgâr hızı', 'Ön kesit alanı (eşitlendiğinde)'],
        independentCorrect: 0,
        dependentOptions: ['Araca etki eden hava direnci (N)', 'Aracın tekerlek sayısı', 'Rüzgâr hızı'],
        dependentCorrect: 0,
        controlledOptions: ['Rüzgâr hızı (ve eşitleme modunda ön kesit alanı)', 'Araç şekli', 'Hava direnci'],
        controlledCorrect: 0
      },
      takeaway: 'Otomobillerin ön kısmı eğimli ve gövdeleri akıcı tasarlandığında hava tanecikleri aracın üzerinden kolayca kayar. Böylece hava direnci azalır ve yakıt/enerji tasarrufu sağlanır.'
    },
    {
      id: 'exp-13',
      sectionId: 'sec-4',
      num: 13,
      title: 'Deney 13: Bisikletçinin Duruşu',
      purpose: 'Dik oturan bisikletçi ile öne eğilen yarış bisikletçisinin aynı hızdaki hava direncini karşılaştırmak.',
      tools: ['3B Bisiklet ve Bisikletçi modelleri', 'Rüzgâr akış çizgileri'],
      sceneType: 'exp13_cyclist',
      chartType: 'shape_air_drag',
      badgeId: 'badge-hava',
      controls: ['cyclistPose', 'windSpeed', 'streamlines', 'arrows', 'slowmo'],
      predictionQuestion: 'Yarış bisikletçileri yüksek hızda giderken neden gidonun üzerine doğru eğilirler?',
      predictionOptions: [
        'Rüzgârla temas eden yüzey alanını küçültüp hava direncini azaltmak için',
        'Bisikleti ağırlaştırmak için',
        'Tekerleklerin havasını indirmek için'
      ],
      variablesQuiz: {
        independentOptions: ['Bisikletçinin sürüş duruşu', 'Bisiklet hızı', 'Ortam (hava)'],
        independentCorrect: 0,
        dependentOptions: ['Hava direnci kuvveti (N)', 'Bisikletin kütlesi', 'Sürüş hızı'],
        dependentCorrect: 0,
        controlledOptions: ['Sürüş hızı ve bisiklet modeli', 'Sürüş duruşu', 'Hava direnci'],
        controlledCorrect: 0
      },
      takeaway: 'Öne eğilmek vücudun rüzgâra karşı duran alanını daraltır ve hava akımının vücudun üzerinden daha akıcı geçmesini sağlar; böylece hava direnci belirgin biçimde azalır.'
    },
    {
      id: 'exp-14',
      sectionId: 'sec-4',
      num: 14,
      title: 'Deney 14: Hava Olmasaydı Ne Olurdu?',
      purpose: 'Yan yana hava dolu tüp ve havası boşaltılmış vakum tüpünde metal bilye ile kuş tüyünün düşüşünü gözlemlemek.',
      tools: ['Hava dolu şeffaf tüp', 'Havası boşaltılmış şeffaf tüp', 'Metal bilye ve kuş tüyü'],
      sceneType: 'exp14_vacuum',
      chartType: 'parachute_time',
      badgeId: 'badge-hava',
      controls: ['dropHeight', 'arrows', 'slowmo'],
      predictionQuestion: 'Havasız (vakum) bir ortamda aynı yükseklikten aynı anda bırakılan bir metal bilye ile kuş tüyü yere nasıl ulaşır?',
      predictionOptions: [
        'Metal bilye çok daha önce düşer.',
        'Hava direnci olmadığı için ikisi de aynı anda yere ulaşır.',
        'Kuş tüyü havada asılı kalır.'
      ],
      variablesQuiz: {
        independentOptions: ['Ortamda hava bulunup bulunmaması', 'Bilye ve tüy', 'Bırakılma yüksekliği'],
        independentCorrect: 0,
        dependentOptions: ['Cisimlerin yere düşme süreleri arasındaki fark', 'Bilyenin kütlesi', 'Tüp boyu'],
        dependentCorrect: 0,
        controlledOptions: ['Bırakılma yüksekliği ve aynı yer çekimi ortamı', 'Hava varlığı', 'Düşme süreleri'],
        controlledCorrect: 0
      },
      takeaway: 'Normalde tüyün geç düşmesinin nedeni hafif olması değil, geniş yüzeyine etki eden hava direncidir. Hava olmayan ortamda engelleyici direnç bulunmadığından bilye ve tüy yere aynı anda ulaşır!'
    },
    {
      id: 'exp-15',
      sectionId: 'sec-5',
      num: 15,
      title: 'Deney 15: Hangi Ayakkabı Daha Az Kayar?',
      purpose: '4 farklı ayakkabı tabanının 5 farklı zeminde kaymaya karşı gösterdiği tutuş direncini ölçmek.',
      tools: ['Düz taban, spor ayakkabı, kışlık bot, krampon', '5 farklı zemin', 'Yatay çekme ölçeri'],
      sceneType: 'exp15_shoes',
      chartType: 'surface_friction',
      badgeId: 'badge-ulasim',
      controls: ['shoeType', 'surfaceShoe', 'arrows', 'slowmo'],
      predictionQuestion: 'Çamurlu veya çim sahada en iyi tutuşu sağlayan ayakkabı ile buzlu zeminde günlük yürüme için uygun ayakkabı aynı mıdır?',
      predictionOptions: [
        'Hayır; her ayakkabı tabanı farklı zemin koşullarına göre tasarlanır ve aynı başarıyı her zeminde göstermez.',
        'Evet, düz kösele taban tüm zeminlerde en iyisidir.',
        'Ayakkabı tabanı kaymayı hiç etkilemez.'
      ],
      variablesQuiz: {
        independentOptions: ['Ayakkabı taban türü / zemin türü', 'Üzerindeki yük', 'Ayakkabı numarası'],
        independentCorrect: 0,
        dependentOptions: ['Kaymaya karşı oluşan sürtünme direnci', 'Zemin uzunluğu', 'Test yükü'],
        dependentCorrect: 0,
        controlledOptions: ['Uygulanan dikey yük ve çekme doğrultusu', 'Ayakkabı türü', 'Tutuş kuvveti'],
        controlledCorrect: 0
      },
      takeaway: 'Dişli ve derin oluklu tabanlar temas yüzeyindeki tutuşu artırarak kaymayı önler; ancak çim sahadaki krampon ile buzlu yoldaki kış botunun verimi zemine göre farklılık gösterir.'
    },
    {
      id: 'exp-16',
      sectionId: 'sec-5',
      num: 16,
      title: 'Deney 16: Araç Lastikleri ve Fren Mesafesi',
      purpose: 'Yaz, kış, aşınmış ve zincirli lastiklerin kuru/ıslak asfalt, kar ve buzlu yoldaki fren mesafelerini karşılaştırmak.',
      tools: ['3B otomobil test pisti (yan yana karşılaştırmalı)', '4 lastik tipi', '4 yol koşulu'],
      sceneType: 'exp16_tires',
      chartType: 'tire_braking',
      badgeId: 'badge-ulasim',
      controls: ['tireType', 'compareTireType', 'roadCondition', 'speedKmh', 'arrows', 'slowmo'],
      predictionQuestion: 'Karlı ve buzlu yolda aynı hızla giderken frene basan iki araçtan hangisi çok daha kısa mesafede güvenle durur?',
      predictionOptions: [
        'Aşınmış lastikli araç',
        'Kış lastiği veya zincirli lastik takılı araç',
        'İkisi de aynı mesafede durur'
      ],
      variablesQuiz: {
        independentOptions: ['Lastik türü / yol koşulu', 'Aracın başlangıç hızı (kontrollü)', 'Aracın rengi'],
        independentCorrect: 0,
        dependentOptions: ['Fren mesafesi ve frenleme süresi', 'Başlangıç hızı', 'Araç kütlesi'],
        dependentCorrect: 0,
        controlledOptions: ['Başlangıç hızı ve araç kütlesi', 'Lastik türü', 'Fren mesafesi'],
        controlledCorrect: 0
      },
      takeaway: 'Fren yapıldığında aracı durduran şey lastik ile yol arasındaki sürtünme kuvvetidir. Kış lastiği ve zincir buz/karda tutuşu artırarak fren mesafesini kısaltır. (Eğitim amaçlı model değerleridir.)'
    },
    {
      id: 'exp-17',
      sectionId: 'sec-5',
      num: 17,
      title: 'Deney 17: Bisiklet Frenleri',
      purpose: 'Bisiklet tekerleği ve disk fren balatalarının temasını yakın çekimde inceleyerek sürtünmenin güvenli durmadaki rolünü görmek.',
      tools: ['Yakın çekim 3B bisiklet jantı ve fren diski', 'Fren kolu kuvvet ayarı', 'Sıcaklık göstergesi'],
      sceneType: 'exp17_bike_brake',
      chartType: 'speed_distance',
      badgeId: 'badge-ulasim',
      controls: ['brakeLever', 'arrows', 'slowmo'],
      predictionQuestion: 'Bisiklet fren kolunu daha güçlü sıktığımızda fren balataları diske nasıl etki eder ve tekerlek nasıl davranır?',
      predictionOptions: [
        'Balatalar diski daha sıkı kavrayarak sürtünme kuvvetini artırır ve tekerleği hızla durdurur.',
        'Sürtünme azalır ve bisiklet hızlanır.',
        'Balatalar tekerleğe dokunmadan fren yapar.'
      ],
      variablesQuiz: {
        independentOptions: ['Fren koluna uygulanan kuvvet', 'Bisiklet tekerleğinin çapı', 'Lastik rengi'],
        independentCorrect: 0,
        dependentOptions: ['Tekerleğin durma süresi ve oluşan sürtünme ısısı', 'Disk malzemesi', 'Başlangıç hızı'],
        dependentCorrect: 0,
        controlledOptions: ['Başlangıç dönüş hızı ve fren sistemi', 'Fren kuvveti', 'Durma süresi'],
        controlledCorrect: 0
      },
      takeaway: 'Fren balataları diski veya jantı sıktığında oluşan sürtünme kuvveti dönme hareketine karşı koyar; hareket enerjisinin bir kısmı ısıya dönüşür ve bisiklet güvenle durur.'
    },
    {
      id: 'exp-18',
      sectionId: 'sec-5',
      num: 18,
      title: 'Deney 18: Kalem, Kâğıt ve Silgi',
      purpose: 'Pürüzlü ve kaygan kâğıtlarda farklı kalemlerle çizim yapıp silgiyle silerek sürtünmenin yazı ve görsel sanatlardaki olumlu rolünü keşfetmek.',
      tools: ['Etkileşimli 3B çizim masası', 'Kurşun kalem / Boya kalemi / Mum boya', 'Pürüzlü ve kaygan kâğıt', 'Silgi ve basınç ayarı'],
      sceneType: 'exp18_pencil',
      chartType: 'surface_friction',
      badgeId: 'badge-yuzey',
      controls: ['paperType', 'pencilType', 'penPressure', 'eraserMode'],
      predictionQuestion: 'Tamamen cam gibi aşırı kaygan bir yüzeye kurşun kalemle yazı yazmaya çalışırsak neden iz bırakmakta zorlanırız?',
      predictionOptions: [
        'Sürtünme kuvveti çok az olduğu için kalem ucundaki grafit yüzeye tutunup aşınamaz.',
        'Kalem ağırlaştığı için yazamaz.',
        'Yer çekimi kalemi yukarı çeker.'
      ],
      variablesQuiz: {
        independentOptions: ['Kâğıt yüzeyinin pürüzlülüğü ve uygulanan basınç', 'Kalemin uzunluğu', 'Odanın ışığı'],
        independentCorrect: 0,
        dependentOptions: ['Çizginin koyuluğu ve silinme kolaylığı', 'Kâğıt boyutu', 'Kalem markası'],
        dependentCorrect: 0,
        controlledOptions: ['Aynı kalem türüyle yapılan karşılaştırmada kalem ucu', 'Kâğıt pürüzlülüğü', 'İz koyuluğu'],
        controlledCorrect: 0
      },
      takeaway: 'Kalem ucu kâğıdın mikro pürüzlerine sürtündüğünde ucundan küçük parçacıklar koparak kâğıda tutunur ve yazı/resim oluşur. Silgi de sürtünme sayesinde bu izi kâğıttan ayırır!'
    },
    {
      id: 'exp-19',
      sectionId: 'sec-6',
      num: 19,
      title: 'Deney 19: Makineleri Yağlayalım',
      purpose: 'Yağlanmamış ve yağlanmış metal dişli sistemlerinin sürtünme kaybı, gereken enerji ve sıcaklık eğilimlerini karşılaştırmak.',
      tools: ['İki özdeş metal dişli ve mil mekanizması', 'Makine yağı damlalığı', 'Enerji ve sıcaklık ölçer'],
      sceneType: 'exp19_gears',
      chartType: 'mass_friction',
      badgeId: 'badge-ulasim',
      controls: ['lubricated', 'gearLoad', 'arrows', 'slowmo'],
      predictionQuestion: 'Metal dişlilerin arasına makine yağı damlattığımızda aynı yük altında çalışan makinede ne değişir?',
      predictionOptions: [
        'Sürtünme kaybı, ısınma ve aşınma azalır; makine daha az enerji harcayarak verimli çalışır.',
        'Makine daha çok ısınır ve dişliler kilitlenir.',
        'Yağ sürtünmeyi daha da artırır.'
      ],
      variablesQuiz: {
        independentOptions: ['Dişlilerin yağlanmış olup olmaması', 'Dişli malzemesi', 'Dönme hızı'],
        independentCorrect: 0,
        dependentOptions: ['Sürtünme kaybı, gereken güç ve sıcaklık artışı', 'Dişli sayısı', 'Mekanizma boyutu'],
        dependentCorrect: 0,
        controlledOptions: ['Aynı yük ve çalışma hızı', 'Yağlama durumu', 'Sürtünme ısısı'],
        controlledCorrect: 0
      },
      takeaway: 'Yağ tabakası metal yüzeyler arasında kaygan bir film oluşturarak doğrudan teması azaltır; böylece sürtünme kaybını, aşınmayı ve gereksiz ısınmayı düşürür.'
    },
    {
      id: 'exp-20',
      sectionId: 'sec-6',
      num: 20,
      title: 'Deney 20: Ağır Dolabı Nasıl Taşırız?',
      purpose: 'Ağır bir dolabı sürükleme, kaydırıcı, yuvarlak silindir, tekerlek ve taşıma arabasıyla çekerek en uygun yöntemi bulmak.',
      tools: ['Ağır ahşap dolap (40 kg)', 'Kaydırıcı pedler, yuvarlak silindirler, tekerlekler, taşıma arabası', 'Dinamometre'],
      sceneType: 'exp20_wardrobe',
      chartType: 'surface_friction',
      badgeId: 'badge-dinamometre',
      controls: ['wardrobeMethod', 'arrows', 'slowmo'],
      predictionQuestion: 'Oda içinde ağır bir dolabı zemini çizmeden ve en az kuvvet harcayarak taşımak için hangi yöntem en etkilidir?',
      predictionOptions: [
        'Doğrudan zeminde sürüklemek',
        'Altına tekerlekli taşıma arabası veya yuvarlak silindirler yerleştirmek',
        'Dolabın üzerine daha fazla eşya koymak'
      ],
      variablesQuiz: {
        independentOptions: ['Taşımada kullanılan düzenek (sürükleme / kaydırıcı / silindir / araba)', 'Dolabın kütlesi', 'Oda zemini'],
        independentCorrect: 0,
        dependentOptions: ['Dinamometrede okunan çekme kuvveti (N)', 'Dolap yüksekliği', 'Oda zemini'],
        dependentCorrect: 0,
        controlledOptions: ['Dolabın kütlesi ve oda zemini', 'Taşıma yöntemi', 'Çekme kuvveti'],
        controlledCorrect: 0
      },
      takeaway: 'Kaydırıcı pedler yüzey pürüzlülüğünü azaltır; tekerlekli araba ve silindirler ise kayma sürtünmesini yuvarlanma hareketine çevirerek gereken kuvveti çok büyük ölçüde düşürür.'
    },
    {
      id: 'exp-21',
      sectionId: 'sec-6',
      num: 21,
      title: 'Deney 21: Rulmanların Çalışması',
      purpose: 'Üç boyutlu rulmanı söküp takarak içindeki metal bilyelerin dönme mekanizmasındaki sürtünme kaybını nasıl azalttığını incelemek.',
      tools: ['Sökülüp takılabilen 3B bilyeli rulman', 'Rulmanlı ve rulmansız dönen mil düzeneği', 'Yavaş çekim'],
      sceneType: 'exp21_bearing',
      chartType: 'time_velocity',
      badgeId: 'badge-ulasim',
      controls: ['hasBearing', 'explodeBearing', 'slowmo'],
      predictionQuestion: 'Aynı ilk hızla döndürülen rulmanlı mil ile rulmansız (doğrudan sürtünen) milden hangisi daha uzun süre dönmeye devam eder?',
      predictionOptions: [
        'Rulmanlı mil, bilyeler kayma yerine yuvarlanma sağladığı için çok daha uzun süre döner.',
        'Rulmansız mil daha uzun döner.',
        'İkisi aynı anda durur.'
      ],
      variablesQuiz: {
        independentOptions: ['Mekanizmada rulman bulunup bulunmaması', 'İlk döndürme hızı', 'Milin çapı'],
        independentCorrect: 0,
        dependentOptions: ['Dönme süresi ve durma hızı', 'Bilye rengi', 'İlk hız'],
        dependentCorrect: 0,
        controlledOptions: ['İlk döndürme hızı ve mil yükü', 'Rulman kullanımı', 'Dönme süresi'],
        controlledCorrect: 0
      },
      takeaway: 'Rulmanların içindeki sert metal bilyeler yuvarlanarak temas alanını ve kayma sürtünmesini en aza indirir. Bu nedenle patenlerden rüzgâr türbinlerine kadar birçok makinede rulman kullanılır.'
    },
    {
      id: 'exp-22',
      sectionId: 'sec-6',
      num: 22,
      title: 'Deney 22: Kayak ve Kızak',
      purpose: 'Karlı dağ eğiminde farklı taban kaplamalarına sahip kızakların iniş süresini ve aldığı yolu karşılaştırmak.',
      tools: ['Karlı dağ eğim pisti', 'Pürüzlü tahta, plastik ve cilalı/mumlanmış kayak tabanlı kızaklar'],
      sceneType: 'exp22_sled',
      chartType: 'time_distance',
      badgeId: 'badge-yuzey',
      controls: ['sledBase', 'slopeDeg', 'arrows', 'slowmo'],
      predictionQuestion: 'Karlı yamaçtan bırakılan eşit ağırlıktaki kızaklardan hangisi yamacın sonuna en hızlı ulaşır?',
      predictionOptions: [
        'Altı pürüzlü halı kaplı kızak',
        'Altı pürüzsüz ve mumlu cilalı kızak',
        'Hepsi aynı anda varır'
      ],
      variablesQuiz: {
        independentOptions: ['Kızak taban kaplaması', 'Eğim açısı ve başlangıç noktası', 'Kızak kütlesi'],
        independentCorrect: 0,
        dependentOptions: ['İniş süresi ve hız', 'Kızak rengi', 'Eğim açısı'],
        dependentCorrect: 0,
        controlledOptions: ['Aynı başlangıç noktası, eğim açısı ve kızak kütlesi', 'Taban kaplaması', 'İniş süresi'],
        controlledCorrect: 0
      },
      takeaway: 'Kayak ve kızakların tabanının pürüzsüz ve suya itici cila ile kaplanması kar ile arasındaki sürtünme kuvvetini azaltır ve kaymayı kolaylaştırır.'
    }
  ];

  // BÖLÜM 7: 24 Etkileşimli Günlük Yaşam Senaryosu (12 Yararlı + 12 Azaltma)
  const DAILY_SCENARIOS = [
    // --- Sürtünmenin Yararlı Olduğu Durumlar (1-12) ---
    {
      id: 'sc-1', category: 'useful', title: '1. Yürüyebilmek', modelKey: 'shoe_walk',
      problem: 'Cilalanmış ıslak koridorda bir öğrenci adım atarken ayağı geriye doğru kayıyor. Rahat ve güvenli yürüyebilmesi için ne yapmalıyız?',
      options: [
        { label: 'Kaymaz tabanlı okul ayakkabısı giymek ve zemini kurulamak', goal: 'increase', outcome: 'Ayak tabanı ile zemin arasındaki sürtünme arttı; öğrenci zemini geriye iterek güvenle yürüdü!', correct: true },
        { label: 'Zemine biraz daha sabunlu su dökmek', goal: 'decrease', outcome: 'Zemin daha kaygan hâle geldi, ayak yere tutunamadığı için kaydı!', correct: false },
        { label: 'Altı tamamen düz parlak terlik giymek', goal: 'decrease', outcome: 'Düz taban zemine tutunamadı ve yürüme zorlaştı.', correct: false }
      ],
      whyAnswer: 'Artırmak isteriz; çünkü yürürken ayağımızın yeri geriye itip kaymadan öne adım atabilmesi için yeterli sürtünme kuvveti gerekir.'
    },
    {
      id: 'sc-2', category: 'useful', title: '2. Koşabilmek', modelKey: 'shoe_run',
      problem: 'Çim ve toprak pistte hızla koşan bir atlet viraj dönerken kayıp düşüyor. Pistte dengeli koşabilmesi için hangi ayakkabı tabanı uygundur?',
      options: [
        { label: 'Tabanı dişli veya çivili koşu/krampon ayakkabı', goal: 'increase', outcome: 'Dişler zemine tutunarak sürtünmeyi artırdı; sporcu kaymadan hızlandı!', correct: true },
        { label: 'Tabanı tamamen düz kösele ayakkabı', goal: 'decrease', outcome: 'Tutuş yetmedi ve virajda kaydı.', correct: false },
        { label: 'Tekerlekli paten giymek', goal: 'decrease', outcome: 'Koşu sırasında ileri itme tutuşu kayboldu!', correct: false }
      ],
      whyAnswer: 'Artırmak isteriz; hızlı koşu ve ani dönüşlerde yere güçlü basabilmek için yüksek sürtünmeye ihtiyaç vardır.'
    },
    {
      id: 'sc-3', category: 'useful', title: '3. Otomobilin Fren Yapması', modelKey: 'car_brake',
      problem: 'Yağmurlu günde seyreden bir otomobil yaya geçidi önünde durmak istiyor. Lastiklerin güvenli durabilmesi için hangi özellik gereklidir?',
      options: [
        { label: 'Derin oluklu sağlam lastik ve güçlü fren balatası', goal: 'increase', outcome: 'Oluklar suyu tahliye etti, lastik asfalta tutundu ve araç kısa mesafede güvenle durdu!', correct: true },
        { label: 'Dişleri tamamen silinmiş kabak lastik', goal: 'decrease', outcome: 'Sürtünme çok azaldı, araç kızaklayarak fren mesafesi uzadı!', correct: false },
        { label: 'Fren disklerini gres yağıyla kaplamak', goal: 'decrease', outcome: 'Fren balatası diski kavrayamadı ve araç duramadı!', correct: false }
      ],
      whyAnswer: 'Artırmak isteriz; fren balatası ile disk arasında ve lastik ile yol arasında güçlü sürtünme olmazsa araç duramaz.'
    },
    {
      id: 'sc-4', category: 'useful', title: '4. Bisikletin Durması', modelKey: 'bike_brake',
      problem: 'Yokuş aşağı inen bisikletli trafik ışığında durmak için fren kolunu sıkıyor ancak bisiklet yavaşlamıyor. Ne kontrol edilip düzeltilmelidir?',
      options: [
        { label: 'Aşınmış fren pabuçlarını yenileyip diske güçlü temas ettirmek', goal: 'increase', outcome: 'Fren pabuçları jantı/diski sıkıca kavradı ve tekerlek güvenle durdu!', correct: true },
        { label: 'Fren diskine bisiklet zincir yağı sürmek', goal: 'decrease', outcome: 'Disk yağlandığı için sürtünme kayboldu ve fren tutmadı!', correct: false },
        { label: 'Fren tellerini tamamen gevşetmek', goal: 'decrease', outcome: 'Balatalar diske değemedi!', correct: false }
      ],
      whyAnswer: 'Artırmak isteriz; bisikletin tekerlek dönme hareketini durdurmak için balata-disk sürtünmesi şarttır.'
    },
    {
      id: 'sc-5', category: 'useful', title: '5. Ayakkabı Tabanlarının Kaymayı Önlemesi', modelKey: 'shoe_ice',
      problem: 'Buzlu okul bahçesinde yürüyen biri sürekli kayıyor. Hangi ayakkabı seçimi kaymayı önler?',
      options: [
        { label: 'Derin tırtıklı kauçuk tabanlı kışlık bot', goal: 'increase', outcome: 'Tırtıklı kauçuk taban buzla tutuşu artırdı ve kayma büyük ölçüde önlendi!', correct: true },
        { label: 'Düz ve sert plastik tabanlı terlik', goal: 'decrease', outcome: 'Buz üzerinde tutuş oluşmadı, hemen kaydı!', correct: false },
        { label: 'Topuklu düz kösele ayakkabı', goal: 'decrease', outcome: 'Temas sürtünmesi yetersiz kaldı.', correct: false }
      ],
      whyAnswer: 'Artırmak isteriz; buz gibi çok az pürüzlü yüzeylerde güvenli adım atmak için tırtıklı tabanla sürtünme artırılır.'
    },
    {
      id: 'sc-6', category: 'useful', title: '6. Kış Lastiklerinin Yol Tutuşuna Katkısı', modelKey: 'tire_winter',
      problem: 'Kar yağışının başladığı dağ yolunda araçlar yokuş çıkamıyor. Hangi lastik yola daha iyi tutunur?',
      options: [
        { label: 'Yumuşak hamurlu, derin kanallı kış lastiği', goal: 'increase', outcome: 'Kış lastiğinin kılcal kanalları karı kavradı ve tekerlek patinaj yapmadan ilerledi!', correct: true },
        { label: 'Sert ve sığ dişli yaz lastiği', goal: 'decrease', outcome: 'Soğukta sertleşti ve karda patinaj yaptı!', correct: false },
        { label: 'Aşınmış eski lastik', goal: 'decrease', outcome: 'Yol tutuşu çok düşük kaldı.', correct: false }
      ],
      whyAnswer: 'Artırmak isteriz; soğuk ve karlı havalarda yol tutuşunu artırmak için özel desenli kış lastikleri kullanılır.'
    },
    {
      id: 'sc-7', category: 'useful', title: '7. Uygun Koşullarda Lastik Zinciri Kullanılması', modelKey: 'tire_chain',
      problem: 'Buzlanmış dik bir köy yolunda kış lastiği dahi zorlanıyor. Sürücü ne uygulamalıdır?',
      options: [
        { label: 'Çekiş tekerleklerine metal kar zinciri takmak', goal: 'increase', outcome: 'Metal zincir halkaları buzlu yüzeye saplanarak sürtünmeyi artırdı ve araç güvenle tırmandı!', correct: true },
        { label: 'Lastiklere vazelin sürmek', goal: 'decrease', outcome: 'Sürtünme neredeyse sıfırlandı, araç geriye kaydı!', correct: false },
        { label: 'Kuru asfalta rağmen zincirle 120 km/sa hız yapmak', goal: 'decrease', outcome: 'Uygunsuz koşulda zincir yola ve araca zarar verdi.', correct: false }
      ],
      whyAnswer: 'Artırmak isteriz; yoğun kar ve buzda lastik zinciri zemini kavrayarak hayat kurtarıcı tutuş sağlar.'
    },
    {
      id: 'sc-8', category: 'useful', title: '8. Kalemle Yazı Yazılması', modelKey: 'pencil_write',
      problem: 'Öğrenci parlak naylon dosya kapağına kurşun kalemle not almak istiyor ama yazı görünmüyor. Neden ve çözüm nedir?',
      options: [
        { label: 'Hafif pürüzlü normal defter kâğıdına yazmak', goal: 'increase', outcome: 'Kâğıdın pürüzleri kalem ucuyla sürtündü, grafit parçacıkları kâğıtta net yazı oluşturdu!', correct: true },
        { label: 'Naylon yüzeyi yağlamak', goal: 'decrease', outcome: 'Kalem iyice kaydı ve hiç iz bırakmadı!', correct: false },
        { label: 'Cam levhaya kurşun kalemle bastırmak', goal: 'decrease', outcome: 'Cam çok pürüzsüz olduğu için kurşun kalem yine tutunamadı.', correct: false }
      ],
      whyAnswer: 'Artırmak isteriz; kalem ucunun kâğıda tutunup iz bırakması sürtünme kuvveti sayesinde gerçekleşir.'
    },
    {
      id: 'sc-9', category: 'useful', title: '9. Silgiyle Yazıların Silinmesi', modelKey: 'eraser_clean',
      problem: 'Defterdeki hatalı kalem çizgisini iz bırakmadan temizlemek istiyoruz. Nasıl başarılı oluruz?',
      options: [
        { label: 'Esnek kauçuk silgiyi uygun basınçla kâğıda sürtmek', goal: 'increase', outcome: 'Silgi ile kâğıt arasındaki sürtünme grafit parçalarını söküp aldı, sayfa temizlendi!', correct: true },
        { label: 'Sert ve pürüzsüz cam bilyeyi kâğıt üzerinde kaydırmak', goal: 'decrease', outcome: 'Cam bilye grafiti yakalayamadı, yazı silinmedi!', correct: false },
        { label: 'Kâğıda yağ damlatıp silgiyle dokunmak', goal: 'decrease', outcome: 'Sürtünme azaldığı için silgi kaydı ve kâğıt kirlendi.', correct: false }
      ],
      whyAnswer: 'Artırmak isteriz; silgi kâğıda sürtünerek kalem izlerini yerinden söker.'
    },
    {
      id: 'sc-10', category: 'useful', title: '10. Eşyaların Elden Kaymaması', modelKey: 'jar_grip',
      problem: 'Islak elle tutulan cam kavanoz veya tenis raketi sapı elden kayıyor. Ne yapılmalıdır?',
      options: [
        { label: 'Tırtıklı kauçuk tutaç veya kuru havluyla tutmak', goal: 'increase', outcome: 'El ile kavrama yüzeyi arasındaki sürtünme arttı ve kavanoz güvenle kavrandı!', correct: true },
        { label: 'Eline sıvı sabun sürmek', goal: 'decrease', outcome: 'Sürtünme düştü ve cam kavanoz elden kaydı!', correct: false },
        { label: 'Raket sapını yağlı kâğıtla sarmak', goal: 'decrease', outcome: 'Kavrama tamamen kayboldu.', correct: false }
      ],
      whyAnswer: 'Artırmak isteriz; bardak, kalem, kavanoz ve spor aletlerini elimizde tutabilmemiz sürtünmeye bağlıdır.'
    },
    {
      id: 'sc-11', category: 'useful', title: '11. Paraşütün Düşüşü Yavaşlatması', modelKey: 'parachute_safe',
      problem: 'Yardım paketi havadan yere bırakılacak; ancak kutu çok hızlı düşerek kırılma riski taşıyor. Ne yapmalıyız?',
      options: [
        { label: 'Pakete geniş yüzeyli bir paraşüt bağlamak', goal: 'increase', outcome: 'Geniş kumaş havayla temas ederek hava direncini büyüttü ve paket yavaşça yere indi!', correct: true },
        { label: 'Paketi iğne gibi sivri metal kapsüle koymak', goal: 'decrease', outcome: 'Hava direnci azaldı ve paket yere çok hızlı çarptı!', correct: false },
        { label: 'Paketi hiç korumasız düz bırakmak', goal: 'decrease', outcome: 'Düşüş hızı tehlikeli düzeyde yüksek kaldı.', correct: false }
      ],
      whyAnswer: 'Artırmak isteriz; hava direncini büyütmek düşme hızını azaltarak güvenli iniş sağlar.'
    },
    {
      id: 'sc-12', category: 'useful', title: '12. Kaymaz Paspas Kullanılması', modelKey: 'nonslip_mat',
      problem: 'Banyo çıkışındaki ıslak seramik zeminde normal bez paspas ayak basınca kayıp gidiyor. Çözüm nedir?',
      options: [
        { label: 'Altı vakumlu ve tırtıklı kauçuk kaymaz paspas kullanmak', goal: 'increase', outcome: 'Kauçuk taban ıslak fayansa sıkıca tutundu ve paspas yerinden oynamadı!', correct: true },
        { label: 'Altına parlak naylon örtü sermek', goal: 'decrease', outcome: 'Paspas çok daha hızlı kaydı!', correct: false },
        { label: 'Fayansı cilalamak', goal: 'decrease', outcome: 'Zemin iyice kayganlaştı.', correct: false }
      ],
      whyAnswer: 'Artırmak isteriz; paspas ile ıslak zemin arasındaki sürtünme artırıldığında düşme kazaları önlenir.'
    },
    // --- Sürtünmenin Azaltılmasının İstendiği Durumlar (13-24) ---
    {
      id: 'sc-13', category: 'reduce', title: '13. Bisiklet Zincirinin Yağlanması', modelKey: 'bike_chain',
      problem: 'Paslanmaya başlayan bisiklet zinciri pedal çevirirken gıcırdıyor ve çok zor dönüyor. Nasıl düzeltiriz?',
      options: [
        { label: 'Zinciri temizleyip özel zincir yağıyla yağlamak', goal: 'decrease', outcome: 'Sürtünme azaldı, gıcırtı kesildi ve pedal çok hafif dönmeye başladı!', correct: true },
        { label: 'Zincirin üzerine ince kum serpmek', goal: 'increase', outcome: 'Sürtünme ve aşınma çok arttı, zincir sıkıştı!', correct: false },
        { label: 'Zinciri paslı hâlde zorlamak', goal: 'increase', outcome: 'Aşınma ve enerji kaybı devam etti.', correct: false }
      ],
      whyAnswer: 'Azaltmak isteriz; hareketli metal parçalar yağlandığında sürtünme, ses, aşınma ve enerji kaybı azalır.'
    },
    {
      id: 'sc-14', category: 'reduce', title: '14. Makine Parçalarının Yağlanması', modelKey: 'machine_gears',
      problem: 'Fabrikadaki metal dişli çarklar yağsız kaldığı için aşırı ısınıyor ve elektrik motorunu zorluyor. Ne yapılmalıdır?',
      options: [
        { label: 'Dişli temas yüzeylerini makine yağı ile yağlamak', goal: 'decrease', outcome: 'Yağ filmi sürtünmeyi düşürdü; sıcaklık normalleşti ve enerji tasarrufu sağlandı!', correct: true },
        { label: 'Dişlileri su ve tuz ile ıslatmak', goal: 'increase', outcome: 'Metal paslandı ve sürtünme daha da yükseldi!', correct: false },
        { label: 'Dişlilerin arasına kâğıt sıkıştırmak', goal: 'increase', outcome: 'Mekanizma sıkışıp durdu.', correct: false }
      ],
      whyAnswer: 'Azaltmak isteriz; makinelerde gereksiz sürtünme hem enerji israfına hem de parçaların aşınıp ısınmasına yol açar.'
    },
    {
      id: 'sc-15', category: 'reduce', title: '15. Bavullara Tekerlek Takılması', modelKey: 'suitcase_wheels',
      problem: '20 kilogramlık ağır bir bavulu havaalanında kolumuzda veya yerde sürükleyerek taşımak çok yorucu. En doğru çözüm nedir?',
      options: [
        { label: 'Dört köşesine rulmanlı tekerlek takılmış bavul kullanmak', goal: 'decrease', outcome: 'Kayma yerine yuvarlanma hareketi sağlandı ve bavul tek elle kolayca çekildi!', correct: true },
        { label: 'Bavulun altına zımpara kâğıdı yapıştırmak', goal: 'increase', outcome: 'Sürtünme katlandı, bavul yerinden bile kıpırdamadı!', correct: false },
        { label: 'Bavulu halı üzerinde sürüklemek', goal: 'increase', outcome: 'Çekmek için gereken kuvvet çok büyük kaldı.', correct: false }
      ],
      whyAnswer: 'Azaltmak isteriz; tekerlekler sürtünmeyi büyük ölçüde azaltarak ağır yüklerin az kuvvetle taşınmasını sağlar.'
    },
    {
      id: 'sc-16', category: 'reduce', title: '16. Ağır Eşyaların Tekerlekli Araçlarla Taşınması', modelKey: 'dolly_cart',
      problem: 'Okuldaki ağır akıllı tahta veya kitap kolileri sınıftan laboratuvara taşınacak. Öğrenciler nasıl en az zorlanmayla taşır?',
      options: [
        { label: 'Kolileri tekerlekli taşıma arabasına yüklemek', goal: 'decrease', outcome: 'Sürtünme kuvveti çok küçüldü ve koliler güvenle laboratuvara ulaştırıldı!', correct: true },
        { label: 'Kolileri tek tek halının üzerinde sürüklemek', goal: 'increase', outcome: 'Zemin sürtünmesi işimizi aşırı zorlaştırdı!', correct: false },
        { label: 'Altına kauçuk paspas koyup itmek', goal: 'increase', outcome: 'Kauçuk zemine yapıştı ve hareket etmedi.', correct: false }
      ],
      whyAnswer: 'Azaltmak isteriz; tekerlekli taşıma araçları kayma sürtünmesini azaltarak işimizi kolaylaştırır.'
    },
    {
      id: 'sc-17', category: 'reduce', title: '17. Otomobillerin Aerodinamik Tasarlanması', modelKey: 'aero_car',
      problem: 'Şehirler arası yolda giden bir elektrikli otomobilin menzili hava direnci yüzünden kısa kalıyor. Gövde tasarımı nasıl olmalı?',
      options: [
        { label: 'Önü eğimli, kenarları yuvarlatılmış akıcı gövde tasarımı', goal: 'decrease', outcome: 'Hava akışı aracın üzerinden süzüldü; hava direnci düştü ve menzil arttı!', correct: true },
        { label: 'Önü duvar gibi düz ve dik açılı kutu tasarım', goal: 'increase', outcome: 'Hava aracın önünde sıkıştı ve direnç iki katına çıktı!', correct: false },
        { label: 'Tavana açık yelken bezi germek', goal: 'increase', outcome: 'Hava direnci aracı sürekli frenledi!', correct: false }
      ],
      whyAnswer: 'Azaltmak isteriz; aerodinamik gövde hava direncini düşürerek enerji tüketimini azaltır.'
    },
    {
      id: 'sc-18', category: 'reduce', title: '18. Uçakların Akıcı Gövde Tasarımı', modelKey: 'aero_plane',
      problem: 'Yolcu uçağının havada çok hızlı ilerleyip az yakıt harcaması gerekiyor. Burun ve gövde şekli nasıl seçilmeli?',
      options: [
        { label: 'Sivri burunlu ve ince silindirik akıcı gövde', goal: 'decrease', outcome: 'Hava direnci en aza indi ve uçak havada akıcı biçimde süzüldü!', correct: true },
        { label: 'Geniş küp şeklinde düz burunlu gövde', goal: 'increase', outcome: 'Devasa hava direnci uçağın hızlanmasını engelledi!', correct: false },
        { label: 'Kanatlara dik engeller takmak', goal: 'increase', outcome: 'Hava akışı bozuldu.', correct: false }
      ],
      whyAnswer: 'Azaltmak isteriz; kuşlardan ilham alınan akıcı uçak gövdesi hava direncini azaltır.'
    },
    {
      id: 'sc-19', category: 'reduce', title: '19. Gemilerin Su Direncini Azaltacak Biçimde Tasarlanması', modelKey: 'ship_bow',
      problem: 'Yeni yapılan yolcu vapuru suda ilerlerken önünde büyük dalgalar yığılıyor ve motor çok yakıt yakıyor. Burun tasarımı nasıl olmalı?',
      options: [
        { label: 'Suyu iki yana kolayca yaran V-kesitli sivri baş (burun)', goal: 'decrease', outcome: 'Su direnci belirgin şekilde azaldı, tekne suyu yararak hızlandı!', correct: true },
        { label: 'Suya dik vuran düz duvar şeklinde burun', goal: 'increase', outcome: 'Su önde toplandı, gemi çok yavaşladı!', correct: false },
        { label: 'Gövde altını pürüzlü halıyla kaplamak', goal: 'increase', outcome: 'Sürtünme arttı.', correct: false }
      ],
      whyAnswer: 'Azaltmak isteriz; gemilerin V-şekilli sivri ön gövdesi su direncini azaltarak verimli seyir sağlar.'
    },
    {
      id: 'sc-20', category: 'reduce', title: '20. Denizaltıların Gövde Tasarımı', modelKey: 'sub_hull',
      problem: 'Derin sularda sessiz ve hızlı hareket edecek araştırma denizaltısının şekli nasıl olmalıdır?',
      options: [
        { label: 'Balıklara benzeyen damla/puro biçimli akıcı gövde', goal: 'decrease', outcome: 'Su akışı gövdeyi pürüzsüzce sardı; su direnci ve gürültü en aza indi!', correct: true },
        { label: 'Keskin köşeli dikdörtgen prizma gövde', goal: 'increase', outcome: 'Gövde arkasında büyük girdaplar ve yüksek su direnci oluştu!', correct: false },
        { label: 'Önüne geniş düz levha eklemek', goal: 'increase', outcome: 'İlerlemek neredeyse imkânsız hâle geldi.', correct: false }
      ],
      whyAnswer: 'Azaltmak isteriz; denizaltıların akıcı damla şekli yoğun su ortamındaki direnci minimuma indirir.'
    },
    {
      id: 'sc-21', category: 'reduce', title: '21. Yüzücülerin Uygun Vücut Duruşları', modelKey: 'swimmer_pose',
      problem: 'Yüzme yarışında suyun içinde çıkış yapan yüzücünün en hızlı şekilde ilerlemesi için vücut duruşu nasıl olmalıdır?',
      options: [
        { label: 'Kolları baş üzerinde birleştirip vücudu ok gibi düz uzatmak', goal: 'decrease', outcome: 'Suya temas eden kesit küçüldü, su direnci azaldı ve yüzücü hızla kaydı!', correct: true },
        { label: 'Kolları ve bacakları iki yana açıp dik durmak', goal: 'increase', outcome: 'Su direnci çok arttı ve yüzücü kısa mesafede yavaşladı!', correct: false },
        { label: 'Suda yan yan dönerek ilerlemek', goal: 'increase', outcome: 'Direnç yüzünden zaman kaybetti.', correct: false }
      ],
      whyAnswer: 'Azaltmak isteriz; akıcı duruş ve bone kullanımı su direncini azaltarak yüzücüye hız kazandırır.'
    },
    {
      id: 'sc-22', category: 'reduce', title: '22. Kayak Tabanlarının Uygun Şekilde Hazırlanması', modelKey: 'ski_wax',
      problem: 'Kayak sporcusunun kayakları karlı pistte yeterince hızlı kaymıyor ve kara yapışıyor. Ne yapılmalıdır?',
      options: [
        { label: 'Kayak tabanını pürüzsüzleştirip özel kayak mumu (cilası) sürmek', goal: 'decrease', outcome: 'Kar ile kayak tabanı arasındaki sürtünme azaldı ve kayak pürüzsüzce hızlandı!', correct: true },
        { label: 'Kayak tabanına zımpara kâğıdı yapıştırmak', goal: 'increase', outcome: 'Sürtünme arttı ve kayakçı neredeyse durdu!', correct: false },
        { label: 'Tabana tırtıklı kauçuk eklemek', goal: 'increase', outcome: 'Kayma hareketi engellendi.', correct: false }
      ],
      whyAnswer: 'Azaltmak isteriz; cilalı ve pürüzsüz kayak tabanı kar üzerindeki sürtünmeyi azaltır.'
    },
    {
      id: 'sc-23', category: 'reduce', title: '23. Rulmanların Kullanılması', modelKey: 'bearing_skate',
      problem: 'Patencinin tekerlekleri birkaç tur döndükten sonra hemen duruyor çünkü tekerlek mili gövdeye sürtünüyor. Çözüm nedir?',
      options: [
        { label: 'Tekerlek göbeklerine çelik bilyeli rulman yerleştirmek', goal: 'decrease', outcome: 'Bilyeler kayma yerine yuvarlanma sağladı; tekerlekler uzun süre akıcı döndü!', correct: true },
        { label: 'Tekerlek milini sıkıca kelepçelemek', goal: 'increase', outcome: 'Sürtünme arttı ve tekerlek hiç dönmedi!', correct: false },
        { label: 'Göbeğe kumaş parçası sarmak', goal: 'increase', outcome: 'Tekerlek sıkışıp durdu.', correct: false }
      ],
      whyAnswer: 'Azaltmak isteriz; rulmanlar dönen millerde kayma sürtünmesini bilyelerin yuvarlanma hareketine dönüştürerek sürtünmeyi azaltır.'
    },
    {
      id: 'sc-24', category: 'reduce', title: '24. Kapı Menteşelerinin Yağlanması', modelKey: 'door_hinge',
      problem: 'Sınıf kapısı her açılıp kapandığında yüksek sesle gıcırdıyor ve zor hareket ediyor. Ne yapmalıyız?',
      options: [
        { label: 'Kapı menteşelerine birkaç damla makine yağı uygulamak', goal: 'decrease', outcome: 'Metal yüzeyler arasındaki sürtünme azaldı; kapı sessiz ve kolay açıldı!', correct: true },
        { label: 'Menteşelerin arasına tebeşir tozu doldurmak', goal: 'increase', outcome: 'Toz sürtünmeyi ve sesi daha da artırdı!', correct: false },
        { label: 'Menteşeleri suya batırıp paslandırmak', goal: 'increase', outcome: 'Pas pürüzlülüğü artırdı ve kapı sıkıştı.', correct: false }
      ],
      whyAnswer: 'Azaltmak isteriz; metal menteşelerin sürtünmesini yağla azaltarak ses ve aşınmayı önleriz.'
    }
  ];

  // BÖLÜM 8: Tarihin İçinde Bilim – 1453
  const HISTORY_1453 = {
    title: 'Fatih Sultan Mehmet ve Gemilerin Karadan Yürütülmesi (1453)',
    disclaimer: 'Tarihî sahne, 1453 İstanbul kuşatması sırasında uygulanan mühendislik çözümünün fiziksel ilkelerini anlamak için hazırlanmış eğitim amaçlı bir 3B canlandırmadır.',
    problem: 'Gemileri karadan geçirmek istiyoruz. Sürtünme kuvvetini nasıl azaltabiliriz?',
    methods: [
      {
        id: 'surukleme',
        title: '1. Doğrudan Zemin Üzerinde Sürükleme',
        transportMode: 'surukleme',
        surface: 'toprak',
        description: 'Gemi gövdesi doğrudan pürüzlü toprak zeminle temas eder. Çok büyük kayma sürtünmesi oluşur.',
        outcome: 'Muazzam çekme kuvveti gerekir; ahşap gövde aşınır ve gemi neredeyse ilerlemez.'
      },
      {
        id: 'yagli_kalas',
        title: '2. Yağlanmış Ahşap Kalaslar Üzerinde Hareket',
        transportMode: 'yagli_kalas',
        surface: 'ahsap',
        description: 'Zemine döşenen ahşap kızaklar ve kalaslar don yağı/zeytinyağı ile kayganlaştırılır.',
        outcome: 'Sürtünme kuvveti doğrudan toprağa göre yaklaşık üçte birine düşer; çekme işi büyük ölçüde kolaylaşır.'
      },
      {
        id: 'silindir_kutuk',
        title: '3. Altında Yuvarlak Kütükler (Kızaklı Silindirler) Kullanımı',
        transportMode: 'silindir_kutuk',
        surface: 'ahsap',
        description: 'Yağlanmış kalas kızakların altında yuvarlanan ahşap silindir kütükler kaymayı yuvarlanmaya dönüştürür.',
        outcome: 'Sürtünme en düşük düzeye iner; çok daha az kuvvetle gemiler tepeden Haliç’e güvenle indirilir!'
      }
    ],
    connectionText: 'Fatih Sultan Mehmet ve Osmanlı mühendisleri, yağlama (yağlı kalaslar) ve yuvarlama (yuvarlak ahşap kütükler) yöntemlerini birlikte kullanarak katı yüzeylerdeki sürtünme kuvvetini en aza indirmiş ve tarihteki en ünlü fen-mühendislik uygulamalarından birini gerçekleştirmiştir.'
  };

  // BÖLÜM 9: STEM Tasarım Atölyesi (5 Görev, her biri 7 adımlı tasarım döngüsü)
  const STEM_CYCLE_STEPS = [
    { step: 1, title: '1. Problemi Belirle', desc: 'Tasarım hedefini ve kısıtlamaları incele.' },
    { step: 2, title: '2. Çözüm Önerisi Geliştir', desc: 'Hangi değişkeni nasıl ayarlaman gerektiğini planla.' },
    { step: 3, title: '3. Tasarımını Oluştur', desc: '3 boyutlu parçaları ve malzemeleri seç.' },
    { step: 4, title: '4. Test Et', desc: 'Düzeneği sanal ortamda çalıştır ve verileri ölç.' },
    { step: 5, title: '5. Sonuçları Değerlendir', desc: 'Ölçülen değerleri hedefinle karşılaştır.' },
    { step: 6, title: '6. Tasarımını Geliştir', desc: 'Önceki sonuca göre bir değişkeni iyileştir.' },
    { step: 7, title: '7. Yeniden Test Et', desc: 'İlk ve son tasarımını yan yana karşılaştır!' }
  ];

  const STEM_TASKS = [
    {
      id: 'stem-1',
      num: 1,
      title: 'Görev 1: En Uzak Mesafeye Giden Aracı Tasarla',
      problem: 'Eşit başlangıç hızıyla (8 m/s) bırakıldığında ahşap pist üzerinde sürtünmeden en az etkilenerek en uzak mesafeye giden aracı tasarla.',
      targetMetricLabel: 'Alınan Toplam Yol (Hedef ≥ 45 m)',
      sceneType: 'stem1_car',
      params: [
        { key: 'body', label: 'Araç Gövdesi', options: [{ id: 'kutu', label: 'Kutu Gövde', aeroMult: 1.35 }, { id: 'standart', label: 'Standart Gövde', aeroMult: 1.0 }, { id: 'akici', label: 'Akıcı Damla Gövde', aeroMult: 0.72 }] },
        { key: 'wheelType', label: 'Tekerlek Türü', options: [{ id: 'genis_kaucuk', label: 'Yumuşak Geniş Lastik', rollMu: 0.095 }, { id: 'sert_plastik', label: 'İnce Sert Tekerlek', rollMu: 0.055 }, { id: 'hassas_yarish', label: 'İnce Pürüzsüz Yarış Tekerleği', rollMu: 0.032 }] },
        { key: 'wheelSize', label: 'Tekerlek Büyüklüğü', options: [{ id: 'kucuk', label: 'Küçük', sizeMult: 1.15 }, { id: 'orta', label: 'Orta', sizeMult: 1.0 }, { id: 'buyuk', label: 'Büyük', sizeMult: 0.85 }] },
        { key: 'mass', label: 'Araç Kütlesi', options: [{ id: '0.8', label: 'Hafif (0.8 kg)', val: 0.8 }, { id: '1.5', label: 'Orta (1.5 kg)', val: 1.5 }, { id: '2.5', label: 'Ağır (2.5 kg)', val: 2.5 }] },
        { key: 'axle', label: 'Tekerlek Bağlantı Sistemi', options: [{ id: 'surten_mil', label: 'Sürtünmeli Sabit Mil', axleMult: 1.6 }, { id: 'yagli_mil', label: 'Yağlanmış Mil', axleMult: 0.9 }, { id: 'rulmanli', label: 'Bilyeli Rulmanlı Mil', axleMult: 0.45 }] }
      ]
    },
    {
      id: 'stem-2',
      num: 2,
      title: 'Görev 2: En Güvenli Fren Sistemini Tasarla',
      problem: 'Islak asfalt yolda 72 km/sa hızla giden 1200 kg aracı en kısa ve güvenli fren mesafesinde (Hedef ≤ 32 m) durduracak lastik ve fren sistemini seç.',
      targetMetricLabel: 'Fren Mesafesi (Hedef ≤ 32 m)',
      sceneType: 'stem2_brake',
      params: [
        { key: 'tire', label: 'Lastik Türü', options: [{ id: 'asinmis', label: 'Aşınmış Lastik' }, { id: 'yaz', label: 'Yaz Lastiği' }, { id: 'kis', label: 'Oluklu Kış Lastiği' }] },
        { key: 'brakePad', label: 'Fren Balata Sistemi', options: [{ id: 'tek_piston', label: 'Standart Tek Pabuç', eff: 0.72 }, { id: 'cift_disk', label: 'Çift Yüzeyli Disk Fren', eff: 1.0 }, { id: 'yuksek_tutush', label: 'Yüksek Tutuşlu Seramik Disk', eff: 1.18 }] },
        { key: 'road', label: 'Test Yolu (Sabit Karşılaştırma)', options: [{ id: 'islak_asfalt', label: 'Islak Asfalt' }, { id: 'kar', label: 'Karlı Yol' }] }
      ]
    },
    {
      id: 'stem-3',
      num: 3,
      title: 'Görev 3: Su Direnci En Az Olan Tekneyi Tasarla',
      problem: 'Motor itme kuvveti sabitlenebilen su tankında en düşük su direncine sahip tekne gövdesini tasarla ve hız/direnç sonuçlarını karşılaştır.',
      targetMetricLabel: '2.5 m/s Hızda Su Direnci (Hedef ≤ 45 N)',
      sceneType: 'stem3_boat',
      params: [
        { key: 'bow', label: 'Ön Gövde Şekli', options: [{ id: 'kut', label: 'Küt Ön Gövde', cd: 0.90 }, { id: 'yuvarlak', label: 'Yuvarlak Ön Gövde', cd: 0.36 }, { id: 'sivri', label: 'Sivri Akıcı Ön Gövde', cd: 0.14 }] },
        { key: 'width', label: 'Gövde Genişliği', options: [{ id: 'genis', label: 'Geniş (0.50 m)', area: 0.32 }, { id: 'orta', label: 'Orta (0.35 m)', area: 0.22 }, { id: 'dar', label: 'İnce (0.24 m)', area: 0.14 }] },
        { key: 'length', label: 'Gövde Uzunluğu', options: [{ id: 'kisa', label: 'Kısa Gövde', lenMult: 1.12 }, { id: 'uzun', label: 'Uzun Akıcı Gövde', lenMult: 0.88 }] },
        { key: 'lockMotor', label: 'Kontrollü Karşılaştırma', options: [{ id: 'locked', label: 'Motor Gücü Sabit (2.5 m/s)' }, { id: 'free', label: 'Yüksek İtme Testi (3.5 m/s)' }] }
      ]
    },
    {
      id: 'stem-4',
      num: 4,
      title: 'Görev 4: Güvenli İniş Yapan Paraşüt Tasarla',
      problem: '2 kg kütleli hassas bilim cihazını 10 metre yükseklikten güvenli iniş hızıyla (Hedef ≤ 4.5 m/s) yere indirecek paraşütü tasarla.',
      targetMetricLabel: 'Yere İniş Hızı (Hedef ≤ 4.5 m/s)',
      sceneType: 'stem4_parachute',
      params: [
        { key: 'size', label: 'Paraşüt Büyüklüğü', options: [{ id: 'kucuk', label: 'Küçük (0.5 m²)', area: 0.5 }, { id: 'orta', label: 'Orta (1.1 m²)', area: 1.1 }, { id: 'buyuk', label: 'Büyük (2.0 m²)', area: 2.0 }] },
        { key: 'shape', label: 'Paraşüt Şekli', options: [{ id: 'duz', label: 'Düz Kare Kumaş', cd: 1.15 }, { id: 'kubbe', label: 'Kubbeli Yarım Küre', cd: 1.48 }, { id: 'konik', label: 'Konik Dar Model', cd: 0.95 }] },
        { key: 'material', label: 'Paraşüt Malzemesi', options: [{ id: 'delikli_bez', label: 'Çok Delikli İnce Tül', vent: 0.55 }, { id: 'kagit', label: 'Kalın Kâğıt', vent: 0.88 }, { id: 'naylon', label: 'Hava Geçirmez Paraşüt Kumaşı', vent: 1.0 }] }
      ]
    },
    {
      id: 'stem-5',
      num: 5,
      title: 'Görev 5: Hava Direnci Az Olan Otomobil Tasarla',
      problem: 'Rüzgâr tünelinde 25 m/s hava akışına karşı en düşük hava direnci kuvvetini üreten 3B otomobil gövde parçalarını birleştir.',
      targetMetricLabel: 'Hava Direnci (Hedef ≤ 220 N)',
      sceneType: 'stem5_car',
      params: [
        { key: 'nose', label: 'Ön Burun Tasarımı', options: [{ id: 'dik', label: 'Dik Duvar Burun', cdDelta: 0.42 }, { id: 'yuvarlak', label: 'Yumuşak Burun', cdDelta: 0.22 }, { id: 'kama', label: 'Eğimli Akıcı Burun', cdDelta: 0.10 }] },
        { key: 'roof', label: 'Tavan Profili', options: [{ id: 'yuksek_kutu', label: 'Yüksek Kutu Tavan', cdDelta: 0.30 }, { id: 'egimli', label: 'Damla Eğimli Tavan', cdDelta: 0.08 }] },
        { key: 'rear', label: 'Arka Kuyruk Yapısı', options: [{ id: 'kut_arka', label: 'Küt Arka Kapak', cdDelta: 0.16 }, { id: 'akici_kuyruk', label: 'Süzülen Arka Tasarım', cdDelta: 0.04 }] }
      ]
    }
  ];

  // BÖLÜM 11: 64 Soruluk Dengeli Değerlendirme Havuzu (12 Soru Türünün Tamamı)
  const QUIZ_BANK = [
    // 1. Çoktan Seçmeli (1..10)
    { id: 'q1', type: 'coktan_secmeli', topic: 'Sürtünme Yönü', prompt: 'Doğu yönünde yatay zeminde kaymakta olan bir kutuya etki eden sürtünme kuvveti hangi yöndedir?', options: ['Doğu yönünde', 'Batı yönünde (harekete zıt)', 'Yukarı doğru', 'Kuzey yönünde'], answer: 1, hint: 'Sürtünme kuvveti kayan cismin hareket yönüne her zaman nasıl etki eder?' },
    { id: 'q2', type: 'coktan_secmeli', topic: 'Birimler', prompt: 'Dinamometre ile ölçülen sürtünme kuvvetinin uluslararası birimi nedir?', options: ['Kilogram (kg)', 'Metre (m)', 'Newton (N)', 'Saniye (s)'], answer: 2, hint: 'Kuvvet büyüklüklerini dinamometre ekranında hangi harf ile okuyorduk?' },
    { id: 'q3', type: 'coktan_secmeli', topic: 'Kütle Etkisi', prompt: 'Aynı ahşap yüzeyde bulunan 1 kg’lık blok ile aynı malzemeden yapılmış 3 kg’lık bloktan hangisini sabit hızla çekmek için dinamometrede daha büyük değer okunur?', options: ['1 kg’lık blok', '3 kg’lık blok', 'İkisinde de eşit okunur', 'Hiç kuvvet gerekmez'], answer: 1, hint: 'Deney 4’te bloğun üzerine ağırlık eklediğimizde yüzeye bastırma kuvveti nasıl değişmişti?' },
    { id: 'q4', type: 'coktan_secmeli', topic: 'Su Direnci', prompt: 'Aşağıdaki cisimlerden hangisinin su ortamında diğerleriyle eşit kesit alanına sahipken en az su direnciyle karşılaşması beklenir?', options: ['Yassı levha', 'Küp', 'Damla biçimli cisim', 'Büyük dikdörtgen kutu'], answer: 2, hint: 'Balıklar ve denizaltılar suyu kolay yarmak için hangi biçime benzer?' },
    { id: 'q5', type: 'coktan_secmeli', topic: 'Hava Direnci', prompt: 'Özdeş iki A4 kâğıttan biri düz, diğeri sıkıca top hâlinde buruşturulmuştur. Kâğıtlarla ilgili hangisi doğrudur?', options: ['Buruşturulan kâğıdın kütlesi artmıştır.', 'Düz kâğıdın havaya bakan yüzey alanı geniş olduğu için hava direnci daha fazladır.', 'İkisi de aynı hızla düşer.', 'Düz kâğıda hava direnci etki etmez.'], answer: 1, hint: 'Kâğıdı buruşturmak içindeki madde miktarını (kütlesini) değiştirmez; sadece alanını küçültür.' },
    { id: 'q6', type: 'coktan_secmeli', topic: 'Statik Sürtünme', prompt: 'Masada duran ağır bir kutuyu 5 N kuvvetle ittiğimizde kutu hiç hareket etmiyorsa bunun bilimsel nedeni nedir?', options: ['Sürtünme kuvveti sıfırdır.', 'Yüzeyler arasındaki durgun (statik) sürtünme kuvveti 5 N’lık itmeye direnç göstermiştir.', 'Yer çekimi yok olmuştur.', 'Kutu sadece havasız ortamda hareket eder.'], answer: 1, hint: 'Cisim henüz hareket etmiyorken de uygulanan kuvvete karşı koyan bir sürtünme vardır.' },
    { id: 'q7', type: 'coktan_secmeli', topic: 'Sürtünmesiz Ortam', prompt: 'Sürtünme kuvvetinin tamamen sıfırlandığı ideal yatay bir zeminde hareket hâlinde olan ve başka hiçbir yatay kuvvetin etki etmediği bir cisim ne yapar?', options: ['Kısa süre sonra kendiliğinden durur.', 'Aynı hız ve yönde hareketini sürdürür.', 'Geriye doğru gider.', 'Aniden hızlanır.'], answer: 1, hint: 'Hareketli cismi yavaşlatıp durduran engel (sürtünme) yoksa durması için bir sebep kalır mı?' },
    { id: 'q8', type: 'coktan_secmeli', topic: 'Kayma vs Yuvarlanma', prompt: 'Aynı yükü yatay ahşap zeminde çektiğimizde hangi durumda sürtünmeden kaynaklanan direnç en azdır?', options: ['Doğrudan zeminde sürüklerken', 'Altına zımpara koyarken', 'Tekerlekli araba veya rulmanlı silindir kullanırken', 'Üzerine ekstra yük koyarken'], answer: 2, hint: 'Deney 5 ve 1453 gemi yürütme düzeneğinde hangi hareket türü çok daha az kuvvet gerektirmişti?' },
    { id: 'q9', type: 'coktan_secmeli', topic: 'Malzeme Etkisi', prompt: 'Sürtünme kuvveti yalnızca yüzeyin pürüzlülüğüne mi bağlıdır?', options: ['Evet, başka hiçbir şeye bağlı değildir.', 'Hayır; temas eden her iki yüzeyin malzemesine ve yüzeye bastırma kuvvetine de bağlıdır.', 'Sadece cismin rengine bağlıdır.', 'Sadece havanın sıcaklığına bağlıdır.'], answer: 1, hint: 'Deney 2’de plastik kutu ile kauçuk tabanlı bloğun aynı yüzeydeki farkını hatırla!' },
    { id: 'q10', type: 'coktan_secmeli', topic: 'Tarihin İçinde Bilim', prompt: '1453’te gemilerin karadan yürütülmesinde ahşap kızakların yağlanması ve altına yuvarlak kütüklerin konmasının ortak amacı nedir?', options: [
      'Sürtünme kuvvetini artırarak gemileri durdurmak',
      'Sürtünme kuvvetini azaltarak gemilerin çok daha az kuvvetle ilerlemesini sağlamak',
      'Gemilerin kütlesini artırmak',
      'Su direncini artırmak'
    ], answer: 1, hint: 'Yağlamak ve yuvarlak silindir kullanmak kayma direncini nasıl değiştirir?' },

    // 2. Doğru-Yanlış (11..18)
    { id: 'q11', type: 'dogru_yanlis', topic: 'Temel Kavram', prompt: 'Doğru mu Yanlış mı?: Sürtünme kuvveti günlük yaşamda her zaman zararlıdır ve her zaman azaltılmalıdır.', options: ['Doğru', 'Yanlış'], answer: 1, hint: 'Sürtünme olmasaydı yürüyebilir, yazı yazabilir veya otomobille fren yapabilir miydik?' },
    { id: 'q12', type: 'dogru_yanlis', topic: 'Havasız Ortam', prompt: 'Doğru mu Yanlış mı?: Havası tamamen boşaltılmış bir tüpte aynı yükseklikten bırakılan metal bilye ve kuş tüyü yere aynı anda ulaşır.', options: ['Doğru', 'Yanlış'], answer: 0, hint: 'Deney 14’teki vakum odasında kuş tüyünü yavaşlatacak hava direnci var mıdır?' },
    { id: 'q13', type: 'dogru_yanlis', topic: 'Akışkan Direnci', prompt: 'Doğru mu Yanlış mı?: Aynı hızla hareket eden özdeş bir cisme su ortamında etki eden direnç, hava ortamındakinden daha büyüktür.', options: ['Doğru', 'Yanlış'], answer: 0, hint: 'Deney 8’de su ve hava bölmelerini karşılaştırdığımızda hangisinde ilerlemek daha zordu?' },
    { id: 'q14', type: 'dogru_yanlis', topic: 'Dinamometre', prompt: 'Doğru mu Yanlış mı?: Yatay zeminde sabit hızla çekilen bir cisimde dinamometrede okunan çekme kuvveti sürtünme kuvvetinin büyüklüğüne eşittir.', options: ['Doğru', 'Yanlış'], answer: 0, hint: 'Sabit hızla hareket ederken ileri çekme ve geri tutan sürtünme kuvveti dengelenmiş olur.' },
    { id: 'q15', type: 'dogru_yanlis', topic: 'Hız ve Direnç', prompt: 'Doğru mu Yanlış mı?: Diğer koşullar eşitken bir otomobil rüzgâr tünelinde daha hızlı hareket ederse karşılaştığı hava direnci genellikle artar.', options: ['Doğru', 'Yanlış'], answer: 0, hint: 'Elini hareket hâlindeki araçtan çıkardığında hız arttıkça rüzgâr itişi artar mı?' },
    { id: 'q16', type: 'dogru_yanlis', topic: 'Kâğıt Kütlesi', prompt: 'Doğru mu Yanlış mı?: Bir A4 kâğıdı avucumuzda buruşturduğumuzda kütlesi arttığı için daha hızlı düşer.', options: ['Doğru', 'Yanlış'], answer: 1, hint: 'Kâğıda yeni madde ekledik mi? Yoksa sadece yüzey alanını mı küçülttük?' },
    { id: 'q17', type: 'dogru_yanlis', topic: 'Yağlama', prompt: 'Doğru mu Yanlış mı?: Bisiklet zincirinin yağlanması sürtünme kuvvetini ve aşınmayı azaltır.', options: ['Doğru', 'Yanlış'], answer: 0, hint: 'Makine yağı iki metal yüzey arasında nasıl bir katman oluşturur?' },
    { id: 'q18', type: 'dogru_yanlis', topic: 'Kalem ve Silgi', prompt: 'Doğru mu Yanlış mı?: Kurşun kalemle deftere yazı yazabilmemizde sürtünme kuvvetinin yararı vardır.', options: ['Doğru', 'Yanlış'], answer: 0, hint: 'Sürtünme olmasaydı kalemin ucu kâğıtta iz bırakabilir miydi?' },

    // 3. Etkileşimli 3D Deney Düzeneği Soruları (19..22)
    {
      id: 'q19', type: 'deney_duzenegi', topic: 'Paraşüt 3B Testi',
      prompt: 'ETKİLEŞİMLİ 3B SORU: Eşit 1 kg yük taşıyan Küçük, Orta ve Büyük paraşüt 10 m yükseklikten bırakılıyor. Hangisi yere en geç ve en yavaş iner? Tahminini seç, istersen 3B düzenekte test et!',
      interactiveRig: { kind: 'parachute_compare' },
      options: ['Küçük paraşüt en geç iner.', 'Orta paraşüt en geç iner.', 'Büyük paraşüt, geniş yüzey alanı sayesinde en fazla hava direnciyle karşılaşır ve en geç iner.', 'Üçü de aynı anda iner.'],
      answer: 2,
      hint: 'Deneyi çalıştır! Paraşütün yüzey alanı büyüdükçe havaya karşı direnci nasıl değişir?'
    },
    {
      id: 'q20', type: 'deney_duzenegi', topic: 'Yüzey Karşılaştırma 3B',
      prompt: 'ETKİLEŞİMLİ 3B SORU: Buz, Ahşap ve Zımpara kulvarlarında eşit ilk hızla bırakılan özdeş bloklardan hangisi en önce durur? 3B pistte deneyip cevabı seç!',
      interactiveRig: { kind: 'surface_compare' },
      options: ['Buz kulvarındaki blok', 'Ahşap kulvarındaki blok', 'Zımpara kulvarındaki blok en kısa mesafede ve en erken durur.', 'Hepsi aynı noktada durur.'],
      answer: 2,
      hint: '3B karşılaştırma testini başlat ve durma mesafelerini izle: Sürtünmesi büyük olan daha çabuk durur.'
    },
    {
      id: 'q21', type: 'deney_duzenegi', topic: 'Havasız Ortam 3B',
      prompt: 'ETKİLEŞİMLİ 3B SORU: Havası boşaltılmış sağ tüpte metal bilye ile kuş tüyü bırakıldığında hangisi yere önce çarpar? 3B tüpü çalıştır ve gözlemle!',
      interactiveRig: { kind: 'vacuum_compare' },
      options: ['Metal bilye daha önce çarpar.', 'Kuş tüyü daha önce çarpar.', 'Havası boşaltılmış ortamda hava direnci olmadığından ikisi aynı anda yere ulaşır.', 'Tüy hiç düşmez.'],
      answer: 2,
      hint: 'Sağdaki vakum odasında ikisini yavaşlatacak hava taneciği olmadığını hatırla ve 3B testi başlat!'
    },
    {
      id: 'q22', type: 'deney_duzenegi', topic: 'Gemi Ön Gövdesi 3B',
      prompt: 'ETKİLEŞİMLİ 3B SORU: Aynı motor gücüyle suda ilerleyen küt (düz) ön gövdeli ve sivri ön gövdeli iki tekneden hangisi daha hızlı ilerler? 3B tankta test et!',
      interactiveRig: { kind: 'ship_compare' },
      options: ['Küt ön gövdeli tekne', 'Sivri ve akıcı ön gövdeli tekne suyu daha kolay yardığı için daha hızlı ilerler.', 'İkisi de aynı hızda kalır.', 'Küt tekneye hiç su direnci etki etmez.'],
      answer: 1,
      hint: 'Su akış çizgilerine bak: Sivri gövde suyu nasıl iki yana ayırıyor?'
    },

    // 4. Grafik Yorumlama (23..28)
    {
      id: 'q23', type: 'grafik_yorumlama', topic: 'Yüzey – Durma Mesafesi',
      prompt: 'Grafiğe göre eşit ilk hızla fırlatılan bloğun durma mesafesi K yüzeyinde 12 m, L yüzeyinde 4 m, M yüzeyinde 25 m ölçülmüştür. Sürtünmesi EN BÜYÜK yüzey hangisidir?',
      graphData: { labels: ['K Yüzeyi', 'L Yüzeyi', 'M Yüzeyi'], values: [12, 4, 25], unit: 'm' },
      options: ['K Yüzeyi', 'L Yüzeyi', 'M Yüzeyi', 'Hepsinde eşittir'], answer: 1,
      hint: 'Sürtünme büyüdükçe cisim ne kadar kısa mesafede duruyordu? En kısa çubuğa bak!'
    },
    {
      id: 'q24', type: 'grafik_yorumlama', topic: 'Kütle – Sürtünme',
      prompt: 'Grafik aynı ahşap yüzeyde 1 kg → 3 N, 2 kg → 6 N, 3 kg → 9 N çekme kuvveti okunduğunu göstermektedir. Buna göre 4 kg’lık aynı bloğu sabit hızla çekmek için yaklaşık kaç N gerekir?',
      graphData: { labels: ['1 kg', '2 kg', '3 kg'], values: [3, 6, 9], unit: 'N' },
      options: ['6 N', '9 N', '12 N', '15 N'], answer: 2,
      hint: 'Her 1 kg artışta sürtünme kuvvetinin 3 N arttığı örüntüye dikkat et!'
    },
    {
      id: 'q25', type: 'grafik_yorumlama', topic: 'Lastik – Fren Mesafesi',
      prompt: 'Islak asfaltta eşit hızla fren yapan araçların fren mesafesi grafiğine göre Kış lastiği 26 m, Yaz lastiği 29 m, Aşınmış lastik 58 m’de durmuştur. Hangi çıkarım yanlıştır?',
      graphData: { labels: ['Kış Lastiği', 'Yaz Lastiği', 'Aşınmış Lastik'], values: [26, 29, 58], unit: 'm' },
      options: ['Aşınmış lastik yol tutuşunu çok azaltmıştır.', 'Kış lastiği ıslak zeminde aşınmış lastikten çok daha güvenlidir.', 'Aşınmış lastik sürtünmeyi diğerlerinden fazla artırmıştır.', 'Lastik dişleri fren mesafesini etkiler.'], answer: 2,
      hint: '58 m durma mesafesi sürtünmenin fazla olduğunu mu, yoksa azaldığını mı gösterir?'
    },
    {
      id: 'q26', type: 'grafik_yorumlama', topic: 'Zaman – Hız',
      prompt: 'Yatay masada itilip bırakılan bir bloğun hızı t = 0 anında 6 m/s, t = 1 s’de 3 m/s, t = 2 s’de 0 m/s oluyor. Bloğun hızındaki bu değişimin nedeni nedir?',
      graphData: { labels: ['0 s', '1 s', '2 s'], values: [6, 3, 0], unit: 'm/s' },
      options: ['Hareket yönünde itme sürmüştür.', 'Hareket yönüne zıt etki eden sürtünme kuvveti bloğu yavaşlatıp durdurmuştur.', 'Bloğun kütlesi sıfırlanmıştır.', 'Hava yer çekimini kaldırmıştır.'], answer: 1,
      hint: 'Hızın zamanla azalması harekete karşı koyan bir kuvvet olduğunu gösterir.'
    },
    {
      id: 'q27', type: 'grafik_yorumlama', topic: 'Şekil – Su Direnci',
      prompt: 'Eşit hızla suda çekilen cisimlerin su direnci grafiği: Yassı levha 128 N, Küp 105 N, Küre 47 N, Damla 8 N. Şeklin akıcılığı arttıkça su direnci nasıl değişmiştir?',
      graphData: { labels: ['Yassı Levha', 'Küp', 'Küre', 'Damla'], values: [128, 105, 47, 8], unit: 'N' },
      options: ['Artmıştır', 'Büyük ölçüde azalmıştır', 'Hiç değişmemiştir', 'Önce sıfırlanıp sonra artmıştır'], answer: 1,
      hint: 'Yassı levhadan damlaya doğru çubuk boylarının nasıl küçüldüğünü incele.'
    },
    {
      id: 'q28', type: 'grafik_yorumlama', topic: 'Paraşüt – Düşme Süresi',
      prompt: 'Aynı yükü taşıyan 0.5 m² paraşüt 2.8 s’de, 1.1 m² paraşüt 3.9 s’de, 2.0 m² paraşüt 5.1 s’de iniyor. Paraşüt alanı artırıldıkça ne gözlemlenmiştir?',
      graphData: { labels: ['0.5 m²', '1.1 m²', '2.0 m²'], values: [2.8, 3.9, 5.1], unit: 's' },
      options: ['Hava direnci artmış ve iniş süresi uzamıştır.', 'Hava direnci azalmıştır.', 'Yük daha hızlı çarpmıştır.', 'Süre değişmemiştir.'], answer: 0,
      hint: 'İniş süresinin uzaması, paraşütün daha yavaş ve kontrollü süzüldüğü anlamına gelir.'
    },

    // 5. Görsel Yorumlama (29..33)
    { id: 'q29', type: 'gorsel_yorumlama', topic: 'Ok Gösterimleri', prompt: 'Görsel şemada sağa doğru kayan bir bloğun üzerinde MAVİ ok sağa (Hareket Yönü), KIRMIZI ok sola (Sürtünme Kuvveti) çizilmiştir. Buna göre sürtünme kuvveti hangi yöndedir?', visualTag: 'arrows_right_left', options: ['Hareket yönüyle aynı (sağa)', 'Hareket yönüne zıt (sola)', 'Yukarıya', 'Bloğun içine doğru'], answer: 1, hint: 'Hareket sağa ise ona engel olan sürtünme kuvveti okunun yönü nereye bakıyor?' },
    { id: 'q30', type: 'gorsel_yorumlama', topic: 'Rulman Kesiti', prompt: 'Rulman mekanizmasının içindeki parlak metal bilyelerin temel görevi nedir?', visualTag: 'bearing_diagram', options: ['Mili tamamen kilitlemek', 'Kayma sürtünmesini yuvarlanma hareketine çevirerek sürtünmeyi azaltmak', 'Makineyi ısıtmak', 'Bilyeleri eritmek'], answer: 1, hint: 'Bilyeler iç ve dış halkalar arasında nasıl hareket eder?' },
    { id: 'q31', type: 'gorsel_yorumlama', topic: 'Rüzgâr Tüneli Akış Çizgileri', prompt: 'Rüzgâr tüneli sahnesindeki hareketli akış çizgilerinin spor otomobil üzerinde sıkışmadan akıp gitmesi neyi gösterir?', visualTag: 'wind_lines', options: ['Aracın hava direncinin düşük olduğunu', 'Havada hiç sürtünme olmadığını', 'Aracın suda yüzdüğünü', 'Aracın geriye gideceğini'], answer: 0, hint: 'Kutu araçta çizgiler öne çarpıp dağılırken akıcı araçta pürüzsüz süzülür.' },
    { id: 'q32', type: 'gorsel_yorumlama', topic: 'Ayakkabı Tabanı', prompt: 'Görseldeki derin dişli kauçuk taban ile tamamen düz tabanlı iki ayakkabıdan hangisi ıslak veya karlı rampada daha güvenlidir?', visualTag: 'shoe_sole', options: ['Düz tabanlı', 'Derin dişli kauçuk tabanlı', 'İkisi de tamamen aynıdır', 'Tabansız çorap'], answer: 1, hint: 'Yüzey pürüzlülüğü ve dişler zemine tutunmayı nasıl etkiler?' },
    { id: 'q33', type: 'gorsel_yorumlama', topic: 'Bisiklet Freni', prompt: 'Bisiklet disk freninde fren kolu sıkıldığında iki balata diski yanlardan kavrar. Bu temas sırasında hızla azalan değer nedir?', visualTag: 'bike_disc', options: ['Tekerleğin dönme hızı', 'Bisikletin kütlesi', 'Tekerlek çapı', 'Yol uzunluğu'], answer: 0, hint: 'Fren balataları diski sıkınca dönme hızı ne olur?' },

    // 6. Günlük Yaşam Problemleri (34..40)
    { id: 'q34', type: 'gunluk_yasam', topic: 'Kış Şartları', prompt: 'Kar yağdığı bir günde belediye ekipleri okul yokuşlarına kum ve tuz serpmektedir. Kum serpme işleminin amacı nedir?', options: ['Yolun sürtünmesini azaltmak', 'Yüzey pürüzlülüğünü ve sürtünmeyi artırarak yayaların ve araçların kaymasını önlemek', 'Yolu cilalamak', 'Hava direncini artırmak'], answer: 1, hint: 'Kum tanecikleri pürüzsüz buz üzerinde nasıl bir etki oluşturur?' },
    { id: 'q35', type: 'gunluk_yasam', topic: 'Ev İşleri', prompt: 'Ağır bir kitaplığı halı üzerinde sürüklemek yerine altına yuvarlak tahta silindirler koyan Kerem neyi amaçlamıştır?', options: ['Sürtünme kuvvetini artırıp halıyı tutmayı', 'Kayma yerine yuvarlanma sağlayarak sürtünme kuvvetini azaltmayı', 'Kitaplığı ağırlaştırmayı', 'Su direncini ölçmeyi'], answer: 1, hint: 'Yuvarlak silindirler ağır yük taşımayı nasıl kolaylaştırır?' },
    { id: 'q36', type: 'gunluk_yasam', topic: 'Spor ve Tasarım', prompt: 'Yüzücüler yarışlarda neden kaygan ve başa oturan yüzücü bonesi takarlar?', options: ['Saçların yarattığı pürüzlülüğü ve su direncini azaltmak için', 'Su direncini büyütmek için', 'Suyun ısısını artırmak için', 'Havadaki hızını artırmak için'], answer: 0, hint: 'Su içinde ilerlerken sürtünmeyi artırmak mı isteriz, azaltmak mı?' },
    { id: 'q37', type: 'gunluk_yasam', topic: 'Ulaşım Güvenliği', prompt: 'Araç lastik dişlerinin belirli bir derinliğin altına düşecek kadar aşınması neden tehlikelidir?', options: ['Fren yapıldığında sürtünme yetersiz kalır ve fren mesafesi tehlikeli şekilde uzar.', 'Araç çok çabuk durur.', 'Aracın kütlesi azalır.', 'Lastikler sessizleştiği için hız artar.'], answer: 0, hint: 'Deney 16’da aşınmış lastik ile diğer lastiklerin fren mesafesini hatırla!' },
    { id: 'q38', type: 'gunluk_yasam', topic: 'Kapı Menteşesi', prompt: 'Gıcırdayan ve zor açılan sınıf kapısının menteşesine birkaç damla yağ damlatan görevli hangi bilimsel ilkeyi uygulamıştır?', options: ['Sürtünmeyi artırma', 'Yağlama ile sürtünme ve aşınmayı azaltma', 'Hava direncini büyütme', 'Kütleyi artırma'], answer: 1, hint: 'Metal-metal sürtünmesini azaltmak için ne kullanılır?' },
    { id: 'q39', type: 'gunluk_yasam', topic: 'Güvenli Tutuş', prompt: 'Kaleci eldivenlerinin iç yüzeyinin özel pürüzlü kauçuk malzemeden yapılmasının nedeni nedir?', options: [
      'Topun elden kaymasını önlemek için sürtünme kuvvetini artırmak',
      'Topun elden kolayca kayması için sürtünmeyi azaltmak',
      'Eldivenin rengini güzelleştirmek',
      'Hava direncini sıfırlamak'
    ], answer: 0, hint: 'Top elinden kaymasın diye sürtünme artırılır mı azaltılır mı?' },
    { id: 'q40', type: 'gunluk_yasam', topic: 'Kış Sporları', prompt: 'Karda hızlı kaymak isteyen bir dağcı kızak tabanını seçerken hangisini tercih etmelidir?', options: ['Zımpara kaplı taban', 'Cilalanmış pürüzsüz taban', 'Tırtıklı kauçuk taban', 'Kalın halı kaplı taban'], answer: 1, hint: 'Kızakta amacımız sürtünmeyi azaltarak hızlı ve akıcı kaymaktır.' },

    // 7. Değişkenleri Belirleme (41..46)
    { id: 'q41', type: 'degisken_belirleme', topic: 'Deney 2 Değişkenleri', prompt: 'Ahşap, halı ve cam yüzeylerde aynı 1 kg’lık tahta blok aynı ilk hızla itiliyor ve durma mesafeleri ölçülüyor. Bu deneyde BAĞIMSIZ (değiştirdiğimiz) değişken nedir?', options: ['Yüzey türü (ahşap, halı, cam)', 'Bloğun kütlesi (1 kg)', 'Durma mesafesi', 'İlk hız'], answer: 0, hint: 'Deneyi yapan öğrencinin bilerek farklı seçtiği koşul hangisidir?' },
    { id: 'q42', type: 'degisken_belirleme', topic: 'Deney 4 Değişkenleri', prompt: 'Aynı ahşap yüzeyde 500 g, 1 kg ve 2 kg kütleli bloklar dinamometre ile sabit hızla çekilerek Newton değerleri okunuyor. Burada BAĞIMLI (ölçülen) değişken nedir?', options: ['Yüzeyin cinsi', 'Bloğun kütlesi', 'Dinamometrede okunan sürtünme kuvveti (N)', 'Çekme hızı'], answer: 2, hint: 'Değiştirdiğimiz kütleye bağlı olarak sonucunda neyi ölçüyoruz?' },
    { id: 'q43', type: 'degisken_belirleme', topic: 'Deney 11 Değişkenleri', prompt: 'Küçük, orta ve büyük paraşütlere özdeş 1 kg yük asılarak 10 m’den bırakılıyor ve iniş süreleri ölçülüyor. Bu deneyde KONTROL EDİLEN (sabit tutulan) değişkenlerden biri hangisidir?', options: ['Paraşüt büyüklüğü', 'İniş süresi', 'Test yükünün kütlesi ve bırakılma yüksekliği', 'Hava direnci'], answer: 2, hint: 'Adil karşılaştırma için tüm denemelerde bilerek eşit bırakılan özellik hangisidir?' },
    { id: 'q44', type: 'degisken_belirleme', topic: 'Deney 6 Değişkenleri', prompt: 'Eşit kütleli küp, küre ve damla biçimli cisimler aynı su tankında aynı hızla çekilip su dirençleri karşılaştırılıyor. Değiştirilen (bağımsız) değişken nedir?', options: ['Cismin şekli', 'Su ortamı', 'Cismin kütlesi', 'Su direnci'], answer: 0, hint: 'Üç cisim arasındaki tek fark nedir?' },
    { id: 'q45', type: 'degisken_belirleme', topic: 'Deney 8 Değişkenleri', prompt: 'Özdeş iki küre aynı hızla biri havada biri suda hareket ettirilip direnç kuvveti ölçülüyor. Bu deneyde BAĞIMSIZ değişken nedir?', options: ['Cismin şekli', 'Cismin içinde hareket ettiği ortam (Hava / Su)', 'Hareket hızı', 'Cismin kütlesi'], answer: 1, hint: 'Bu deneyde hava ile suyu karşılaştırıyoruz; değiştirilen şey ortamdır.' },
    { id: 'q46', type: 'degisken_belirleme', topic: 'Kontrollü Deney İlkesi', prompt: 'Yüzey cinsinin sürtünmeye etkisini araştırmak isteyen bir öğrenci; 1 kg bloğu camda, 3 kg bloğu halıda çekerse deneyi neden bilimsel olmaz?', options: [
      'Aynı anda hem yüzey cinsini hem kütleyi değiştirdiği için farkın hangisinden kaynaklandığını bilemez.',
      'Cam üzerinde dinamometre çalışmaz.',
      'Halıda sürtünme sıfır olur.',
      'Kütle sürtünmeyi hiç etkilemez.'
    ], answer: 0, hint: 'Bilimsel bir deneyde aynı anda sadece tek bir bağımsız değişken değiştirilmelidir!' },

    // 8. Sıralama (47..50)
    {
      id: 'q47', type: 'siralama', topic: 'Yüzey Sürtünmesi Sıralama',
      prompt: 'SIRALAMA: Aşağıdaki 4 yüzeyi üzerlerinde oluşan sürtünme kuvvetine göre EN AZDAN EN ÇOĞA doğru sıraya koy (öğelere sırayla tıkla):',
      items: ['Buz', 'Zımpara Kâğıdı', 'Ahşap', 'Cam'],
      correctOrder: ['Buz', 'Cam', 'Ahşap', 'Zımpara Kâğıdı'],
      hint: 'En kaygan ve en az pürüzlü olan buz ile başla, en pürüzlü zımpara ile bitir.'
    },
    {
      id: 'q48', type: 'siralama', topic: 'Su Direnci Sıralama',
      prompt: 'SIRALAMA: Eşit kesit alanına sahip şekilleri maruz kaldıkları su direncine göre EN AZDAN EN ÇOĞA doğru sırala:',
      items: ['Yassı Levha', 'Damla Biçimli', 'Küre', 'Küp'],
      correctOrder: ['Damla Biçimli', 'Küre', 'Küp', 'Yassı Levha'],
      hint: 'En akıcı damla şekli en az su direnciyle karşılaşır; yassı levha suyu en çok engeller.'
    },
    {
      id: 'q49', type: 'siralama', topic: 'Bilimsel Araştırma Basamakları',
      prompt: 'SIRALAMA: Sanal laboratuvarda izlediğimiz bilimsel araştırma basamaklarını doğru oluş sırasına göre diz:',
      items: ['Verileri kaydet ve karşılaştır', 'Tahmin et', 'Sonuç çıkar', 'Deneyi başlat ve gözlemle'],
      correctOrder: ['Tahmin et', 'Deneyi başlat ve gözlemle', 'Verileri kaydet ve karşılaştır', 'Sonuç çıkar'],
      hint: 'Bilimde önce öngörüde (tahmin) bulunur, sonra deney yapar, verileri inceler ve sonuca ulaşırız.'
    },
    {
      id: 'q50', type: 'siralama', topic: '1453 Çekme Kuvveti Sıralama',
      prompt: 'SIRALAMA: 1453 deneyinde gemiyi hareket ettirmek için gereken kuvveti EN KÜÇÜKTEN EN BÜYÜĞE doğru sırala:',
      items: ['Doğrudan toprakta sürükleme', 'Altına yuvarlak kütük yerleştirme', 'Yağlanmış ahşap kalas üzerinde kaydırma'],
      correctOrder: ['Altına yuvarlak kütük yerleştirme', 'Yağlanmış ahşap kalas üzerinde kaydırma', 'Doğrudan toprakta sürükleme'],
      hint: 'Yuvarlanma hareketi en az kuvveti gerektirir, yağlanmış kalas ortadadır, toprak sürükleme en zordur.'
    },

    // 9. Eşleştirme (51..54)
    {
      id: 'q51', type: 'eslestirme', topic: 'Artırma / Azaltma Eşleştirme',
      prompt: 'EŞLEŞTİRME: Her uygulamayı sürtünme kuvvetini nasıl değiştirdiği ile eşleştir:',
      pairs: [
        { left: 'Kış lastiğine zincir takmak', right: 'Sürtünmeyi Artırır' },
        { left: 'Bisiklet zincirini yağlamak', right: 'Sürtünmeyi Azaltır' },
        { left: 'Kaleci eldiveninin tırtıklı olması', right: 'Sürtünmeyi Artırır' },
        { left: 'Tekerleklere bilyeli rulman takmak', right: 'Sürtünmeyi Azaltır' }
      ],
      hint: 'Güvenli tutuş istediğimiz durumlar sürtünmeyi artırır; akıcı ve kolay hareket istediklerimiz azaltır.'
    },
    {
      id: 'q52', type: 'eslestirme', topic: 'Ortam – Direnç Türü Eşleştirme',
      prompt: 'EŞLEŞTİRME: Verilen olayları baskın sürtünme türü ile eşleştir:',
      pairs: [
        { left: 'Paraşütün havada yavaşça süzülmesi', right: 'Hava Direnci' },
        { left: 'Denizaltının suda ilerlemesi', right: 'Su Direnci' },
        { left: 'Masadaki bloğun dinamometre ile çekilmesi', right: 'Katı Yüzey Sürtünmesi' }
      ],
      hint: 'Cisim hangi ortamla (katı, sıvı su, gaz hava) temas ediyorsa sürtünme türü ona göre adlandırılır.'
    },
    {
      id: 'q53', type: 'eslestirme', topic: 'Değişken Eşleştirme',
      prompt: 'EŞLEŞTİRME: "Aynı bloğu buz, ahşap ve zımparada eşit hızla atıp durma mesafesini ölçme" deneyinde kavramları eşleştir:',
      pairs: [
        { left: 'Yüzey türü (buz / ahşap / zımpara)', right: 'Bağımsız Değişken' },
        { left: 'Bloğun durma mesafesi', right: 'Bağımlı Değişken' },
        { left: 'Bloğun kütlesi ve ilk hızı', right: 'Kontrol Edilen Değişken' }
      ],
      hint: 'Değiştirdiğimiz -> Bağımsız, Ölçtüğümüz -> Bağımlı, Sabit tuttuğumuz -> Kontrol edilen.'
    },
    {
      id: 'q54', type: 'eslestirme', topic: 'Tasarım – Amaç Eşleştirme',
      prompt: 'EŞLEŞTİRME: Canlılar ve araçlardaki tasarımları fiziksel amaçlarıyla eşleştir:',
      pairs: [
        { left: 'Yarış bisikletçisinin öne eğilmesi', right: 'Hava Direncini Azaltmak' },
        { left: 'Gemilerin sivri burunlu yapılması', right: 'Su Direncini Azaltmak' },
        { left: 'Kaymaz banyo paspası', right: 'Sürtünmeyi Artırmak' }
      ],
      hint: 'Hız ve verim için akışkan direnci azaltılır; güvenlik için zemin tutuşu artırılır.'
    },

    // 10. Sürükle-Bırak / Sınıflandırma (55..57)
    {
      id: 'q55', type: 'surukle_birak', topic: 'Sürtünmeyi Artıran / Azaltan Sınıflandırma',
      prompt: 'SINIFLANDIRMA: Aşağıdaki kartları tıklayarak/taşıyarak "Sürtünmeyi Artıranlar" veya "Sürtünmeyi Azaltanlar" kutularına yerleştir:',
      buckets: ['Sürtünmeyi Artıranlar', 'Sürtünmeyi Azaltanlar'],
      cards: [
        { text: 'Buzlu yola kum serpmek', bucket: 0 },
        { text: 'Kapı menteşesini yağlamak', bucket: 1 },
        { text: 'Kış lastiği kullanmak', bucket: 0 },
        { text: 'Bavula tekerlek takmak', bucket: 1 },
        { text: 'Geminin ucunu sivri yapmak', bucket: 1 },
        { text: 'Krampon giymek', bucket: 0 }
      ],
      hint: 'Kaymayı önleyen ve tutuş sağlayanlar artırır; hareketi kaygan ve akıcı yapanlar azaltır.'
    },
    {
      id: 'q56', type: 'surukle_birak', topic: 'Ortam Türü Sınıflandırma',
      prompt: 'SINIFLANDIRMA: Olayları gerçekleştiği sürtünme ortamına göre gruplara ayır:',
      buckets: ['Katı Yüzey Sürtünmesi', 'Su Direnci', 'Hava Direnci'],
      cards: [
        { text: 'Silgiyle defteri silmek', bucket: 0 },
        { text: 'Yüzücünün ellerini öne uzatması', bucket: 1 },
        { text: 'Paraşütün açılması', bucket: 2 },
        { text: 'Bilyeli rulman kullanımı', bucket: 0 },
        { text: 'Meteorun atmosferde ısınması', bucket: 2 },
        { text: 'Balığın akıcı gövdeyle yüzmesi', bucket: 1 }
      ],
      hint: 'Temas edilen ortamın katı zemin mi, su mu, yoksa atmosfer/hava mı olduğuna bak.'
    },
    {
      id: 'q57', type: 'surukle_birak', topic: 'Değişken Sınıflandırma',
      prompt: 'SINIFLANDIRMA: "1 kg yük asılı küçük ve büyük paraşütleri 5 m’den bırakıp iniş sürelerini ölçme" deneyinde öğeleri sınıflandır:',
      buckets: ['Bağımsız Değişken', 'Bağımlı Değişken', 'Kontrol Edilen'],
      cards: [
        { text: 'Paraşütün büyüklüğü', bucket: 0 },
        { text: 'Yere düşme süresi', bucket: 1 },
        { text: 'Yükün kütlesi (1 kg)', bucket: 2 },
        { text: 'Bırakma yüksekliği (5 m)', bucket: 2 }
      ],
      hint: 'Sadece paraşüt boyunu değiştirdik, süreyi ölçtük, yükü ve yüksekliği sabit tuttuk.'
    },

    // 11. Tanılayıcı Dallanmış Ağaç (58..60)
    {
      id: 'q58', type: 'dallanmis_agac', topic: 'Dallanmış Ağaç – Temel Sürtünme',
      prompt: 'TANILAYICI DALLANMIŞ AĞAÇ: İfadeleri sırayla Doğru (D) veya Yanlış (Y) olarak değerlendirerek hangi çıkışa ulaştığını bul!',
      tree: {
        q1: { text: '1. Sürtünme kuvveti her zaman hareket yönüne zıt yönde etki ederek kaymayı zorlaştırır.', dNext: 'q2', yNext: 'q3' },
        q2: { text: '2. (D yolundasın) Kütle arttıkça aynı yatay zemindeki sürtünme kuvveti azalır.', dOut: '1. Çıkış', yOut: '2. Çıkış' },
        q3: { text: '3. (Y yolundasın) Hava direnci cismin yüzey alanına bağlıdır.', dOut: '3. Çıkış', yOut: '4. Çıkış' }
      },
      steps: ['1. İfade: Doğru', '2. İfade: Yanlış (Kütle arttıkça sürtünme artar)'],
      options: ['1. Çıkış', '2. Çıkış', '3. Çıkış', '4. Çıkış'],
      answer: 1,
      hint: '1. ifade doğru olduğu için üst kola (2. soruya) git; 2. ifadede kütle arttıkça sürtünmenin arttığını hatırla!'
    },
    {
      id: 'q59', type: 'dallanmis_agac', topic: 'Dallanmış Ağaç – Akışkan Direnci',
      prompt: 'TANILAYICI DALLANMIŞ AĞAÇ: Aşağıdaki ifadeleri D/Y izleyerek doğru çıkışı işaretle!',
      tree: {
        q1: { text: '1. Su direnci, aynı hızda hareket eden aynı cisme etki eden hava direncinden küçüktür.', dNext: 'q2', yNext: 'q3' },
        q2: { text: '2. (D) Gemilerin sivri ucu su direncini artırır.', dOut: '1. Çıkış', yOut: '2. Çıkış' },
        q3: { text: '3. (Y) Havası boşaltılmış ortamda bilye ve tüy aynı anda yere düşer.', dOut: '3. Çıkış', yOut: '4. Çıkış' }
      },
      options: ['1. Çıkış', '2. Çıkış', '3. Çıkış', '4. Çıkış'],
      answer: 2,
      hint: '1. ifade yanlıştır çünkü su direnci havadan büyüktür! Alt kola (3. ifadeye) geç ve vakum kuralını düşün.'
    },
    {
      id: 'q60', type: 'dallanmis_agac', topic: 'Dallanmış Ağaç – Günlük Yaşam',
      prompt: 'TANILAYICI DALLANMIŞ AĞAÇ: D/Y kararlarını vererek doğru çıkışı bul!',
      tree: {
        q1: { text: '1. Kurşun kalemle yazı yazabilmek için sürtünme kuvvetine ihtiyaç vardır.', dNext: 'q2', yNext: 'q3' },
        q2: { text: '2. (D) Bisiklet frenine basıldığında oluşan sürtünme hareketin durmasını sağlar.', dOut: '1. Çıkış', yOut: '2. Çıkış' },
        q3: { text: '3. (Y) Yağlama sürtünmeyi artırır.', dOut: '3. Çıkış', yOut: '4. Çıkış' }
      },
      options: ['1. Çıkış', '2. Çıkış', '3. Çıkış', '4. Çıkış'],
      answer: 0,
      hint: 'Hem yazı yazma hem de bisiklet freni sürtünmenin yararlı kullanım örnekleridir.'
    },

    // 12. Yapılandırılmış Grid (61..64)
    {
      id: 'q61', type: 'yapilandirilmis_grid', topic: 'Grid – Sürtünmeyi Artıranlar',
      prompt: 'YAPILANDIRILMIŞ GRİD: Tablodaki numaralı kutulardan SÜRTÜNMEYİ ARTIRMAYA yönelik olanların tamamını seç ve "Kontrol Et"e bas:',
      grid: [
        { num: 1, text: 'Kış lastiği takmak' },
        { num: 2, text: 'Makineyi yağlamak' },
        { num: 3, text: 'Buzlu yola kum serpmek' },
        { num: 4, text: 'Rulman kullanmak' },
        { num: 5, text: 'Krampon giymek' },
        { num: 6, text: 'Gemi burnunu sivri yapmak' }
      ],
      correctNums: [1, 3, 5],
      hint: '1, 3 ve 5 numaralı kutular kaymayı önlemek için tutuşu artıran örneklerdir; diğerleri azaltır.'
    },
    {
      id: 'q62', type: 'yapilandirilmis_grid', topic: 'Grid – Sürtünmeyi Azaltanlar',
      prompt: 'YAPILANDIRILMIŞ GRİD: SÜRTÜNMEYİ veya AKIŞKAN DİRENCİNİ AZALTMAYA yönelik uygulamaların kutularını seç:',
      grid: [
        { num: 1, text: 'Kapı menteşesini yağlamak' },
        { num: 2, text: 'Kaymaz paspas sermek' },
        { num: 3, text: 'Otomobili aerodinamik tasarlamak' },
        { num: 4, text: 'Paraşüt açmak' },
        { num: 5, text: 'Kayak altını cilalamak' },
        { num: 6, text: 'Yük altına tekerlek takmak' }
      ],
      correctNums: [1, 3, 5, 6],
      hint: 'Kaymaz paspas ve paraşüt sürtünmeyi artırmak ister; kalan 4 kutu azaltmaya yöneliktir.'
    },
    {
      id: 'q63', type: 'yapilandirilmis_grid', topic: 'Grid – Hava Direncini Etkileyenler',
      prompt: 'YAPILANDIRILMIŞ GRİD: Bir cismin hava içindeki hareketinde HAVA DİRENCİNİ etkileyen etmenleri seç:',
      grid: [
        { num: 1, text: 'Cismin şekli' },
        { num: 2, text: 'Cismin rengi' },
        { num: 3, text: 'Havaya bakan yüzey alanı' },
        { num: 4, text: 'Cismin hareket hızı' },
        { num: 5, text: 'Cismin fiyatı' },
        { num: 6, text: 'Ortamda hava bulunması' }
      ],
      correctNums: [1, 3, 4, 6],
      hint: 'Renk ve fiyat fiziksel hava direncini değiştirmez; şekil, alan, hız ve ortam belirleyicidir.'
    },
    {
      id: 'q64', type: 'yapilandirilmis_grid', topic: 'Grid – Bilimsel Doğrular',
      prompt: 'YAPILANDIRILMIŞ GRİD: Sürtünme kuvvetiyle ilgili BİLİMSEL OLARAK DOĞRU olan tüm kutuları seç:',
      grid: [
        { num: 1, text: 'Birimi Newton (N)’dur.' },
        { num: 2, text: 'Dinamometre ile ölçülebilir.' },
        { num: 3, text: 'Sürtünmesiz ortamda hareketli cisim durmaz.' },
        { num: 4, text: 'Havasız ortamda tüy bilyeden geç düşer.' },
        { num: 5, text: 'Harekete veya hareket eğilimine karşı koyar.' },
        { num: 6, text: 'Kâğıt buruşturulunca kütlesi artar.' }
      ],
      correctNums: [1, 2, 3, 5],
      hint: '4 ve 6 numaralı ifadeler bilimsel kavram yanılgısıdır! Diğer 4 kutuyu işaretle.'
    }
  ];

  /**
   * 64 soruluk havuzdan her sınavda 12 soru türünü dengeli kapsayan 20 soru seçer.
   */
  function selectBalancedQuiz(count) {
    const target = count || 20;
    const byType = {};
    QUIZ_BANK.forEach(function (q) {
      if (!byType[q.type]) byType[q.type] = [];
      byType[q.type].push(q);
    });

    function shuffle(arr) {
      const copy = arr.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    }

    const picked = [];
    const usedIds = new Set();
    const types = Object.keys(byType);
    // Önce her soru türünden en az 1 soru seç
    types.forEach(function (t) {
      const pool = shuffle(byType[t]);
      if (pool.length > 0 && picked.length < target) {
        picked.push(pool[0]);
        usedIds.add(pool[0].id);
      }
    });

    // Kalan kontenjanı havuzdan dengeli tamamla
    const remaining = shuffle(QUIZ_BANK.filter(function (q) { return !usedIds.has(q.id); }));
    for (let i = 0; i < remaining.length && picked.length < target; i++) {
      picked.push(remaining[i]);
      usedIds.add(remaining[i].id);
    }

    return shuffle(picked);
  }

  return {
    CURRICULUM_META: CURRICULUM_META,
    SECTIONS: SECTIONS,
    BADGES: BADGES,
    EXPERIMENTS: EXPERIMENTS,
    DAILY_SCENARIOS: DAILY_SCENARIOS,
    HISTORY_1453: HISTORY_1453,
    STEM_CYCLE_STEPS: STEM_CYCLE_STEPS,
    STEM_TASKS: STEM_TASKS,
    QUIZ_BANK: QUIZ_BANK,
    selectBalancedQuiz: selectBalancedQuiz
  };
}));
