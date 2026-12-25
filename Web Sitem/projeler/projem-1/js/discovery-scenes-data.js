// ============================================================================
// TÜBİTAK 2204-B – SİVAS KÜLTÜREL MİRAS ATLASI
// Etkileşimli Tarihî Eser Keşif Sistemi — Veri Şeması, 18 Kriter & Pilot İçerik
// 39 Türk-İslam Tarihî Eserine Ölçeklenebilir Modüler Altyapı
// ============================================================================

window.SIVAS_RESEARCH_CRITERIA = [
  { key: "name", label: "1. Eserin Adı", type: "text" },
  { key: "buildDate", label: "2. Yapım Tarihi", type: "text" },
  { key: "civilization", label: "3. Ait Olduğu Medeniyet", type: "text" },
  { key: "location", label: "4. Coğrafi Konumu", type: "text" },
  { key: "patron", label: "5. Yaptıran Kişi (Bani)", type: "text" },
  { key: "architect", label: "6. Mimarı", type: "text" },
  { key: "purpose", label: "7. Yapılış Amacı", type: "textarea" },
  { key: "history", label: "8. Tarihçesi", type: "textarea" },
  { key: "architecture", label: "9. Mimari Özellikleri", type: "textarea" },
  { key: "materials", label: "10. Yapım Malzemeleri", type: "text" },
  { key: "elements", label: "11. Mimari Unsurları", type: "textarea" },
  { key: "ornaments", label: "12. Süsleme ve Motifleri", type: "textarea" },
  { key: "inscription", label: "13. Kitabesi", type: "textarea" },
  { key: "importance", label: "14. Tarihsel ve Kültürel Önemi", type: "textarea" },
  { key: "restoration", label: "15. Restorasyon ve Korunma Durumu", type: "textarea" },
  { key: "currentUsage", label: "16. Günümüzdeki Kullanım Amacı", type: "text" },
  { key: "visualDocs", label: "17. Görsel Dokümanlar", type: "textarea" },
  { key: "references", label: "18. Kaynakça", type: "textarea" }
];

window.SIVAS_SCENE_CATEGORIES = [
  { id: "on-cephe", label: "Ön Cephe", icon: "fa-building-columns" },
  { id: "arka-cephe", label: "Arka Cephe", icon: "fa-rotate-left" },
  { id: "yan-cephe", label: "Yan Cephe", icon: "fa-left-right" },
  { id: "mimari-ayrinti", label: "Mimari Ayrıntı", icon: "fa-magnifying-glass-plus" },
  { id: "yakin-plan", label: "Yakın Plan", icon: "fa-expand" },
  { id: "ic-mekan", label: "İç Mekân", icon: "fa-archway" }
];

window.SIVAS_IMAGE_SOURCE_LABELS = {
  "digital-viz": "Dijital Görselleştirme",
  "historical-photo": "Özgün Tarihî Fotoğraf",
  "current-photo": "Güncel Saha Fotoğrafı",
  "measured-drawing": "Rölöve / Bilimsel Çizim"
};

// Varsayılan Pilot İçerik (Çifte Minareli Medrese — 1024x771)
// NOT: Görsel yapay zekâ / dijital görselleştirmedir; özgün tarihî fotoğraf veya
// ölçüme dayanan bilimsel 3B model olarak tanıtılmaz.
window.SIVAS_DEFAULT_DISCOVERY_DATA = {
  "cifte-minareli-medrese": {
    monumentId: "cifte-minareli-medrese",
    status: "published",
    updatedAt: "2026-12-24T17:00:00Z",
    research18: {
      name: "Çifte Minareli Medrese (Dârülhadis)",
      buildDate: "1271–1272 (H. 670)",
      civilization: "İlhanlı / Anadolu Selçuklu Dönemi",
      location: "Sivas Merkez, Tarihî Kent Meydanı (Şifaiye Medresesi karşısı) — 39.7483° K, 37.0142° D",
      patron: "Şemseddin Muhammed el-Cüveynî (İlhanlı Başveziri / Sahip-Divan)",
      architect: "Kaynaklarda tespit edilememiştir (Üslup, Tebriz ve Azerbaycan etkili Selçuklu taş ustalarına işaret eder)",
      purpose: "Hadis ilimlerinin okutulduğu yükseköğretim kurumu (Dârülhadis) olarak inşa edilmiştir.",
      history: "1271 (H. 670) yılında Sivas'taki büyük imar hamlesi sırasında Gök Medrese ve Buruciye Medresesi ile aynı yıl yükselmiştir. 19. yüzyıl sonlarında arka avlu ve öğrenci hücreleri yıkılmış; 1963'te Prof. Dr. Haluk Karamağara'nın kazılarıyla özgün planı tespit edilmiştir.",
      architecture: "Günümüze doğu cephesi ve üzerindeki ikiz minareler ulaşmıştır. Kazı verilerine göre özgün yapı iki katlı, dört eyvanlı ve revaklı açık avlulu klasik Selçuklu medrese şemasına sahiptir.",
      materials: "Ön cephede kesme taş ve mermer; minare gövdelerinde pişmiş tuğla, firuze (turkuaz) sırlı tuğla ve çini mozaik.",
      elements: "Anıtsal taç kapı, çift minare, şerefeler, çini panolar, sivri kemerli yan nişler, köşe payandaları, pencereler ve giriş kapısı.",
      ornaments: "Yüksek kabartma mukarnaslar, geometrik yıldız geçmeler, bitkisel rumi-palmet motifleri ve firuze çini örgüler.",
      inscription: "Doğu taçkapısının kavsara kuşağı üzerinde iki satırlık sülüs hatlı Arapça yapım kitabesi mevcuttur (H. 670 / M. 1271-1272).",
      importance: "1271 yılında Sivas'ta aynı anda yükselen üç büyük medreseden biridir; Anadolu Selçuklu taş işçiliği ile İlhanlı çini sanatının birleşimini temsil eder.",
      restoration: "Ön cephe ve minareler çeşitli dönemlerde onarılarak koruma altına alınmıştır. Arka avlu bölümü günümüzde açık alan ve arkeolojik iz olarak muhafaza edilmektedir.",
      currentUsage: "Açık hava mimari anıtı ve Sivas Tarihî Kent Meydanı odak noktası.",
      visualDocs: "Bu pilottaki ön cephe görseli dijital görselleştirmedir (1024×771). Özgün kitabe ve taş ayrıntıları için saha fotoğrafları ve rölöve arşivleriyle karşılaştırma yapılmalıdır.",
      references: "Karamağara, H. (1964). Sivas Çifte Minareli Medrese Kazısı. Türk Arkeoloji Dergisi, XIII(2), 220–235.\nKuran, A. (1969). Anadolu Medreseleri, Cilt I. ODTÜ Mimarlık Fakültesi.\nSözen, M. (1970). Anadolu Medreseleri: Selçuklu ve Beylikler Devri. İTÜ.\nÖney, G. (1992). Anadolu Selçuklu Çini Sanatı. Türkiye İş Bankası Kültür Yayınları.\nT.C. Kültür ve Turizm Bakanlığı Sivas Kültür Varlıklarını Koruma Bölge Kurulu Envanteri."
    },
    scenes: [
      {
        id: "cifte-on-cephe",
        name: "Ön Cephe Görünümü",
        category: "on-cephe",
        sourceType: "digital-viz",
        sourceNote: "Dijital görselleştirme — özgün tarihî fotoğraf veya ölçüme dayalı bilimsel 3B model değildir.",
        imageUrl: "assets/images/cifte_minareli_3d.jpg",
        naturalWidth: 1024,
        naturalHeight: 771,
        generalAudioText: "Sivas Çifte Minareli Medrese'nin dijital ön cephe görselleştirmesindesiniz. 1271 yılında İlhanlı Başveziri Şemseddin Cüveynî tarafından Dârülhadis olarak yaptırılan yapının en ayırt edici unsuru olan çift minare, çini panolar, taç kapı ve kemerli nişlerin üzerine tıklayarak ayrıntılı bilgileri keşfedebilirsiniz.",
        hotspots: [
          {
            id: "cm-sol-minare",
            title: "Sol Minare",
            category: "Minare",
            shape: "polygon",
            points: [
              [446, 2], [474, 118], [476, 174], [488, 174], [488, 245],
              [478, 248], [478, 336], [492, 355], [492, 408], [404, 408],
              [404, 355], [418, 336], [418, 248], [406, 245], [406, 174],
              [418, 174], [420, 118]
            ],
            zoomTarget: { x: 448, y: 205, scale: 2.2 },
            closeUpImage: "",
            description: "Ön cephe üzerinde yükselen tuğla örgülü ikiz minarelerden soldaki minaredir. Silindirik gövdesi kareye yakın kaide üzerinde yükselir ve konik külahla sonlanır.",
            archFeatures: "Kare/sekizgen geçişli tuğla kaide, firuze sırlı çini bilezikli silindirik gövde, taş-tuğla geçişli şerefe ve konik külah.",
            materials: "Pişmiş tuğla, kireç harcı, firuze (turkuaz) sırlı çini, külah üstü metal alem.",
            purpose: "Yapının şehir siluetinde anıtsal bir simge oluşturmasını sağlamak ve cepheye dikey denge kazandırmak.",
            motifMeaning: "Firuze çini kuşaklar Anadolu Selçuklu-İlhanlı sanatında gökyüzünü, sonsuzluğu ve ilahi düzeni simgeleyen estetik unsurlar olarak yorumlanır.",
            importance: "Anadolu'da çift minareli cephe geleneğinin Sivas'taki en erken ve simgesel örneklerinden biridir.",
            audioText: "Sol minare, medresenin ön cephesi üzerinde yükselen simetrik iki tuğla minareden biridir. Gövdesindeki firuze çini bilezikler, yapının İlhanlı ve Anadolu Selçuklu çini geleneğiyle kurduğu estetik bağı gösterir.",
            audioUrl: "",
            sources: "Öney, G. (1992). Anadolu Selçuklu Çini Sanatı.\nSözen, M. (1970). Anadolu Medreseleri.",
            guideHint: "Sol minaredeki şerefeye ve tabanındaki kare çini panoya ayrıca tıklayarak daha küçük detayları inceleyebilirsin!"
          },
          {
            id: "cm-sag-minare",
            title: "Sağ Minare",
            category: "Minare",
            shape: "polygon",
            points: [
              [594, 8], [622, 122], [624, 178], [636, 178], [636, 248],
              [626, 250], [626, 338], [640, 355], [640, 408], [556, 408],
              [556, 355], [568, 338], [568, 250], [556, 248], [556, 178],
              [568, 178], [570, 122]
            ],
            zoomTarget: { x: 596, y: 208, scale: 2.2 },
            closeUpImage: "",
            description: "Sol minare ile simetrik olarak yerleştirilmiş sağdaki tuğla minaredir. Cephenin düşey simetrisini tamamlar.",
            archFeatures: "Silindirik tuğla gövde, turkuaz sırlı tuğla kuşaklar, çıkıntılı şerefe balkonu ve sivri konik külah.",
            materials: "Pişmiş tuğla, firuze sırlı çini şeritler, harç ve metal alem.",
            purpose: "Medresenin giriş cephesine anıtsal bir simetri ve uzak mesafeden fark edilirlik kazandırmak.",
            motifMeaning: "İkili simetri, dengeli yapı düzeni ve anıtsal kapı vurgusunun mimari ifadesidir.",
            importance: "Çifte Minareli Medrese'ye adını veren ikiz minare kompozisyonunun ayrılmaz parçasıdır.",
            audioText: "Sağ minare, sol minare ile kusursuz bir simetri oluşturarak taç kapının üzerinde yükselir. Tuğla gövde ile alt kısımdaki kesme taş duvarın renk ve doku karşıtlığı, yapıya eşsiz bir görsel zenginlik katar.",
            audioUrl: "",
            sources: "Kuran, A. (1969). Anadolu Medreseleri, Cilt I.",
            guideHint: "İki minare arasındaki simetriye dikkat et; sağ şerefeyi ayrıca tıklayarak yakından görebilirsin."
          },
          {
            id: "cm-sol-serefe",
            title: "Sol Minare Şerefesi",
            category: "Minare Şerefesi",
            shape: "rect",
            x: 403,
            y: 170,
            w: 88,
            h: 76,
            zoomTarget: { x: 447, y: 208, scale: 3.4 },
            closeUpImage: "",
            description: "Sol minarenin üst bölümünde dışa taşkın şekilde konumlanan şerefe balkonu ve taşıyıcı tuğla konsol dizisidir.",
            archFeatures: "Kademeli tuğla bindirmelerle oluşturulan alt destek sırası ve korkuluk çevreli balkon kuşağı.",
            materials: "Özenle kesilmiş pişmiş tuğla ve bağlayıcı harç.",
            purpose: "Minarenin dikey yükselişini kademelendiren mimari unsur ve ezan okunabilecek yüksek platform.",
            motifMeaning: "Kademeli konsol dizilimi, taş ve tuğla sanatındaki ışık-gölge ritmini oluşturur.",
            importance: "Selçuklu ve İlhanlı tuğla minare işçiliğinin yapısal zarafetini yansıtır.",
            audioText: "Şerefe, minare gövdesinden dışa taşan balkon bölümüdür. Altındaki kademeli tuğla konsollar hem yükü taşır hem de gün ışığında zengin gölgeler oluşturur.",
            audioUrl: "",
            sources: "Sözen, M. (1970). Anadolu Medreseleri: Selçuklu ve Beylikler Devri.",
            guideHint: "Şerefenin altındaki kademeli tuğla çıkıntılar, taşıyıcı görevi görür."
          },
          {
            id: "cm-sag-serefe",
            title: "Sağ Minare Şerefesi",
            category: "Minare Şerefesi",
            shape: "rect",
            x: 553,
            y: 174,
            w: 86,
            h: 76,
            zoomTarget: { x: 596, y: 212, scale: 3.4 },
            closeUpImage: "",
            description: "Sağ minare üzerinde sol şerefe ile aynı hizada yer alan balkon ve kademeli alt destek bölümüdür.",
            archFeatures: "Dışa taşkın korkuluk çemberi ve mukarnas etkisini çağrıştıran tuğla bindirme dizisi.",
            materials: "Pişmiş tuğla, kireç harcı.",
            purpose: "Simetrik minare görünümünü ve işlevsel şerefe alanını sağlamak.",
            motifMeaning: "Tekrarlayan ritmik konsol dizileri, anıtsal mimaride düzen duygusunu pekiştirir.",
            importance: "Anıtsal tuğla minarelerin tipik dönem karakteristiğidir.",
            audioText: "Sağ minare şerefesi, soldaki şerefe ile aynı yükseklikte ve biçimde tasarlanarak cephede denge sağlar.",
            audioUrl: "",
            sources: "Sözen, M. (1970). Anadolu Medreseleri: Selçuklu ve Beylikler Devri.",
            guideHint: "Minarelerin üzerindeki külah ve şerefe oranlarını karşılaştırmayı dene!"
          },
          {
            id: "cm-sol-cini",
            title: "Sol Çini Pano (Firuze Çini Süslemeler)",
            category: "Çini Süslemeler",
            shape: "rect",
            x: 432,
            y: 407,
            w: 52,
            h: 53,
            zoomTarget: { x: 458, y: 433, scale: 4.0 },
            closeUpImage: "",
            description: "Sol minarenin kaidesinin hemen altında yer alan kare biçimli firuze (turkuaz) sırlı çini süsleme panosudur.",
            archFeatures: "Taş cephe yüzeyine gömülü kare çerçeve içinde geometrik ve hat etkili düzenleme.",
            materials: "Firuze (turkuaz) sırlı çini ve sırlı tuğla parçaları.",
            purpose: "Taşın sıcak sarı tonu ile canlı turkuaz rengi birleştirerek cephede görsel odak oluşturmak.",
            motifMeaning: "Geometrik hat ve kufi etkili düzenlemeler, İslam sanatında yazı ile süslemenin bütünleşmesini yansıtır. Not: Bu görsel dijital görselleştirmedir; özgün pano desenleri saha fotoğrafıyla doğrulanmalıdır.",
            importance: "İlhanlı ve Anadolu Selçuklu dönemi dış cephe çini kullanımının dikkat çekici bir yansımasıdır.",
            audioText: "Taş duvarın içinde ışıldayan bu turkuaz pano, taş ile çininin uyumunu gösterir. Bu görsel bir dijital görselleştirme olduğu için özgün desen detayları mutlaka gerçek saha fotoğraflarıyla karşılaştırılmalıdır.",
            audioUrl: "",
            sources: "Öney, G. (1992). Anadolu Selçuklu Çini Sanatı.",
            guideHint: "Bu görseldeki çini pano bir dijital görselleştirmedir. Gerçek fotoğrafla karşılaştırarak motifleri doğrulayabiliriz!"
          },
          {
            id: "cm-sag-cini",
            title: "Sağ Çini Pano (Firuze Çini Süslemeler)",
            category: "Çini Süslemeler",
            shape: "rect",
            x: 593,
            y: 407,
            w: 49,
            h: 53,
            zoomTarget: { x: 617, y: 433, scale: 4.0 },
            closeUpImage: "",
            description: "Sağ minare kaidesinin altında yer alan, sol panoyla simetrik firuze renkli çini süsleme alanıdır.",
            archFeatures: "Kare niş çerçeve içerisinde geometrik düzenli sırlı çini uygulaması.",
            materials: "Firuze sırlı çini ve harç dolgusu.",
            purpose: "Taç kapının üst kotunu vurgulamak ve ikiz minare kaidelerini görsel olarak cepheye bağlamak.",
            motifMeaning: "Sol pano ile birlikte simetrik denge ve renk vurgusu oluşturur. Özgün hat/motif ayrıntıları kaynak fotoğraflarla teyit edilmelidir.",
            importance: "Anıtsal Sivas medreselerinin ortak özelliği olan firuze renk vurgusunu taşır.",
            audioText: "Sağdaki firuze çini pano, soldakiyle simetrik durarak gözü doğrudan ortadaki taç kapıya ve minarelere yönlendirir.",
            audioUrl: "",
            sources: "Öney, G. (1992). Anadolu Selçuklu Çini Sanatı.",
            guideHint: "Sol ve sağ çini panoların taş duvarın doğal rengine nasıl canlılık kattığına bak."
          },
          {
            id: "cm-ust-pencere-sol",
            title: "Sol Üst Alınlık Penceresi",
            category: "Pencereler",
            shape: "rect",
            x: 445,
            y: 465,
            w: 18,
            h: 26,
            zoomTarget: { x: 454, y: 478, scale: 4.5 },
            closeUpImage: "",
            description: "Sol çini panonun hemen altında, kesme taş duvar içinde yer alan küçük sivri kemerli açıklıktır.",
            archFeatures: "Dikey dikdörtgen formlu, üstü kemerli küçük cephe penceresi.",
            materials: "Kesme taş söve ve iç gölge derinliği.",
            purpose: "Cephenin üst kotunda görsel ritim ve iç hacme ışık/havalandırma geçişi sağlamak.",
            motifMeaning: "Kaynaklarda bu açıklığa özel bir sembolik anlam tespit edilememiştir.",
            importance: "Küçük ölçeğine karşın çini pano ile alt kemer arasındaki oran geçişini dengeler.",
            audioText: "Çini panonun hemen altında yer alan bu küçük kemerli pencere, üst cephe duvarının masif görünümünü hafifletir.",
            audioUrl: "",
            sources: "Karamağara, H. (1964). Sivas Çifte Minareli Medrese Kazısı.",
            guideHint: "Küçük detayları da keşfetmeyi unutma; pencerenin sağdaki eşini de bulabilirsin."
          },
          {
            id: "cm-ust-pencere-sag",
            title: "Sağ Üst Alınlık Penceresi",
            category: "Pencereler",
            shape: "rect",
            x: 606,
            y: 465,
            w: 18,
            h: 26,
            zoomTarget: { x: 615, y: 478, scale: 4.5 },
            closeUpImage: "",
            description: "Sağ çini panonun hemen altında bulunan küçük kemerli duvar açıklığıdır.",
            archFeatures: "Sol pencere ile simetrik yerleştirilmiş dikey kemerli pencere.",
            materials: "Kesme taş söve ve duvar işçiliği.",
            purpose: "Cephe simetrisini desteklemek ve üst kot duvar yüzeyine açıklık kazandırmak.",
            motifMeaning: "Kaynaklarda tespit edilememiştir.",
            importance: "Cephe duvarındaki simetri disiplinini gösteren ayrıntılardan biridir.",
            audioText: "Sağ üst alınlık penceresi, sol taraftaki eşiyle tam hizada konumlanarak cephedeki simetriyi tamamlar.",
            audioUrl: "",
            sources: "Karamağara, H. (1964). Sivas Çifte Minareli Medrese Kazısı.",
            guideHint: "Bu pencereyi keşfettiğinde küçük detayları da başarıyla taramış olacaksın!"
          },
          {
            id: "cm-tac-kapi",
            title: "Taç Kapı ve Anıtsal Ön Cephe",
            category: "Taç Kapı",
            shape: "polygon",
            points: [
              [485, 412], [593, 412], [593, 464], [642, 464],
              [642, 502], [608, 535], [608, 668], [490, 668],
              [490, 535], [432, 502], [432, 464], [485, 464]
            ],
            zoomTarget: { x: 548, y: 545, scale: 2.3 },
            closeUpImage: "",
            description: "Çifte Minareli Medrese'nin ana giriş eksenini oluşturan ve özgün yapıda yüksek kabartmalı mukarnas ile taş süslemelerin yoğunlaştığı anıtsal taç kapı bölümüdür.",
            archFeatures: "Yüksek kesme taş bloklarla çevrili merkezi giriş ekseni; gerçek yapıda kademeli sivri kemer, mukarnaslı kavsara, geometrik yıldız geçmeler ve iki satırlık H. 670 tarihli kitabe kuşağı bulunur.",
            materials: "Sarımsı kesme taş (kalker), yer yer moloz taş dolgu ve gerçek yapıda mermer bezeme elemanları.",
            purpose: "Medreseye görkemli bir giriş sağlamak ve dönemin ilim-sanat gücünü kent meydanına yansıtmak.",
            motifMeaning: "Özgün taç kapıdaki rumi, palmet ve geometrik yıldız geçmeler sonsuzluk ve evren düzenini simgeler. Not: Bu sahne dijital görselleştirme olduğundan gerçek kitabe ve mukarnas detayları saha fotoğraflarından incelenmelidir.",
            importance: "Anadolu Selçuklu ve İlhanlı dönemi taş işçiliğinin Sivas'taki başyapıtı kabul edilir.",
            audioText: "Taç kapı, medresenin en önemli mimari odağıdır. Özgün yapıda bu bölüm, dantel gibi oyulmuş taş mukarnasları, geometrik motifleri ve 1271 tarihli Arapça kitabesiyle Anadolu'nun en görkemli kapılarından biridir. Kitabe transkripsiyonunu sitenin Gerçek Kitabe bölümünden de inceleyebilirsin.",
            audioUrl: "",
            sources: "Kuran, A. (1969). Anadolu Medreseleri, Cilt I.\nT.C. Kültür ve Turizm Bakanlığı Envanteri.",
            guideHint: "Taç kapının tam ortasındaki ahşap giriş kapısına da ayrı tıklayabilirsin!"
          },
          {
            id: "cm-giris-kapisi",
            title: "Giriş Kapısı (Çift Kanatlı Ahşap)",
            category: "Giriş Kapısı",
            shape: "rect",
            x: 520,
            y: 549,
            w: 61,
            h: 118,
            zoomTarget: { x: 550, y: 608, scale: 3.4 },
            closeUpImage: "",
            description: "Taç kapı ekseninin merkezinde yer alan, taş lentolu/kemerli çerçeve içine oturtulmuş çift kanatlı ahşap giriş kapısıdır.",
            archFeatures: "Simetrik panelli çift ahşap kanat ve metal kapı kulpları/halkaları; çevresi kalın kesme taş söve ile çevrilidir.",
            materials: "Ahşap kanatlar, metal aksam ve çevresinde kesme taş söve.",
            purpose: "Öğrencilerin, müderrislerin ve ziyaretçilerin medrese avlusuna giriş-çıkışını sağlamak.",
            motifMeaning: "Basit dikdörtgen kündekâri etkili pano düzeni sade ve dengeli bir görünüm sunar.",
            importance: "Anıtsal dış cephe ile iç avlu/eğitim mekânı arasındaki geçiş eşiğidir.",
            audioText: "Çift kanatlı ahşap giriş kapısı, öğrencilerin yüzyıllar önce Dârülhadis medresesine adım attığı geçiş noktasıdır. Taşın görkemini sıcak ahşap dokusuyla dengeler.",
            audioUrl: "",
            sources: "Karamağara, H. (1964). Sivas Çifte Minareli Medrese Kazısı.",
            guideHint: "Eskiden bu kapıdan geçildiğinde iki katlı, dört eyvanlı büyük bir medrese avlusuna çıkılırdı!"
          },
          {
            id: "cm-sol-kemer",
            title: "Sol Yan Sivri Kemerli Niş ve Payanda",
            category: "Arka Cephe / Kemerler",
            shape: "polygon",
            points: [
              [345, 504], [452, 504], [488, 560], [492, 672], [358, 672], [342, 620]
            ],
            zoomTarget: { x: 416, y: 585, scale: 2.8 },
            closeUpImage: "",
            description: "Taç kapının sol yanında yer alan derin sivri kemerli niş ve cepheyi destekleyen eğimli taş payanda kütlesidir.",
            archFeatures: "Anadolu Selçuklu etkisindeki sivri kemer açıklığı, derin niş gölgesi ve eğimli kesme taş destek ayağı.",
            materials: "Kesme taş ve iç bölümlerde moloz taş dolgu.",
            purpose: "Cephenin yapısal dayanımını artırmak ve derinlikli ışık-gölge etkisi yaratmak.",
            motifMeaning: "Sivri kemer formu, taşıyıcı kuvvetleri yan ayaklara aktarırken görsel olarak yükseliş etkisi verir.",
            importance: "Günümüzde yalnızca ön cephesi kalan medresenin statik olarak ayakta durmasında payandaların rolü büyüktür.",
            audioText: "Bu sivri kemerli niş ve kalın taş payanda, ağır ön cephe duvarını destekleyerek yapının yüzyıllarca ayakta kalmasına yardımcı olur.",
            audioUrl: "",
            sources: "Karamağara, H. (1964). Sivas Çifte Minareli Medrese Kazısı.",
            guideHint: "Kemerin sağ taraftaki simetrik eşiyle arasındaki taş örgü benzerliğine dikkat et."
          },
          {
            id: "cm-sag-kemer",
            title: "Sağ Yan Sivri Kemerli Niş ve Payanda",
            category: "Arka Cephe / Kemerler",
            shape: "polygon",
            points: [
              [638, 504], [744, 504], [776, 588], [778, 668], [642, 668]
            ],
            zoomTarget: { x: 706, y: 585, scale: 2.8 },
            closeUpImage: "",
            description: "Taç kapının sağ yanında konumlanan, sol taraftaki kemerle simetrik sivri kemerli niş ve eğimli taş payandadır.",
            archFeatures: "Kalın kesme taş kemer taşları (voussoirs), derin niş boşluğu ve sağa doğru genişleyen payanda eğimi.",
            materials: "Kesme taş, moloz taş ve bağlayıcı harç.",
            purpose: "Sağ cephe aksının statik dengesini sağlamak ve yan giriş/pencere açıklığını korumak.",
            motifMeaning: "Taş örgünün sade ve güçlü karakteri anıtsal etkiyi destekler.",
            importance: "Ön cephenin yatay simetrisini tamamlayan temel taşıyıcı unsurlardan biridir.",
            audioText: "Sağdaki sivri kemerli niş, soldakiyle birlikte taç kapıyı çevreleyerek cepheye dengeli ve güçlü bir görünüm kazandırır.",
            audioUrl: "",
            sources: "Karamağara, H. (1964). Sivas Çifte Minareli Medrese Kazısı.",
            guideHint: "Kemerlerin içindeki küçük pencere ve yan kapı açıklıklarını fark ettin mi?"
          },
          {
            id: "cm-sol-yan-duvar",
            title: "Sol Yan Cephe Duvarı ve Pencereler",
            category: "Cephe Duvarları",
            shape: "polygon",
            points: [
              [58, 480], [202, 456], [344, 504], [344, 678], [60, 658]
            ],
            zoomTarget: { x: 205, y: 565, scale: 2.5 },
            closeUpImage: "",
            description: "Görselleştirmede sol tarafa uzanan kesme ve moloz taş duvarlı yan bölüm, dikdörtgen pencereler ve kiremit kaplı eğimli çatı bölümüdür.",
            archFeatures: "Düzenli kesme taş köşe bağlantıları, kaba yontu/moloz taş dolgu yüzeyler ve dikdörtgen pencere açıklıkları.",
            materials: "Kesme taş, moloz taş, ahşap/kiremit çatı kaplaması (dijital görselleştirme temsili).",
            purpose: "Medresenin yan duvar kapanımını ve iç mekân aydınlatmasını temsil eder.",
            motifMeaning: "Sade taş yüzey, merkezdeki süslü taç kapı ve çinili minarelerin ön plana çıkmasını sağlar.",
            importance: "Bu bölüm dijital görselleştirmede temsilî olarak sunulmuştur; özgün arka ve yan kanatların 19. yy sonunda yıkıldığı unutulmamalıdır.",
            audioText: "Sol yan cephedeki bu duvar bölümü ve kiremit çatı, dijital görselleştirmenin temsilî bir parçasıdır. Gerçekte Çifte Minareli Medrese'nin arka avlusu ve yan odaları 19. yüzyıl sonunda yıkılmıştır.",
            audioUrl: "",
            sources: "Karamağara, H. (1964). Sivas Çifte Minareli Medrese Kazısı.",
            guideHint: "Özgün yapıda arka bölümün yıkılmış olduğunu bilmek, tarihî kanıtları doğru okumamız için çok önemli!"
          },
          {
            id: "cm-avlu-sutunlar",
            title: "Ön Avlu Sütun Kalıntıları",
            category: "Mimari Ayrıntı",
            shape: "polygon",
            points: [
              [278, 648], [398, 648], [398, 735], [278, 735]
            ],
            zoomTarget: { x: 338, y: 690, scale: 3.4 },
            closeUpImage: "",
            description: "Ön döşemeli platform üzerinde sıralanan kısa taş sütun kaidesi ve gövde parçalarıdır.",
            archFeatures: "Silindirik taş gövdeli, sade bilezikli sütun alt parçaları.",
            materials: "Yontma kalker / kesme taş.",
            purpose: "Görsel sunumda tarihî kazı ve ön çevre atmosferini vurgulamak.",
            motifMeaning: "Kaynaklarda bu ön sütun parçalarına özgü ikonografik veri tespit edilememiştir.",
            importance: "Tarihî yapılarda günümüze ulaşan parçaların korunması ve belgelenmesi gerekliliğini hatırlatır.",
            audioText: "Ön plandaki kısa taş sütunlar, medresenin tarihî çevre dokusunu ve arkeolojik kalıntı bilincini simgeleyen dijital görselleştirme unsurlarıdır.",
            audioUrl: "",
            sources: "Karamağara, H. (1964). Sivas Çifte Minareli Medrese Kazısı.",
            guideHint: "Tarihî yapılarda günümüze ulaşan her taş parçası bir kanıttır!"
          }
        ]
      }
    ]
  }
};

// ============================================================================
// Kalıcı Veri Yönetimi (Draft / Published / Progress / 18 Kriter)
// ============================================================================
window.SIVAS_DISCOVERY_STORE = {
  KEY_PUBLISHED: "sivas_discovery_published_v1",
  KEY_DRAFTS: "sivas_discovery_drafts_v1",
  KEY_PROGRESS: "sivas_discovery_progress_v1",

  _safeRead(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  },

  _safeWrite(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.warn("Discovery store write failed (quota?):", e);
      return false;
    }
  },

  // Bir eserin yayınlanmış veya taslak keşif verisini getir (yoksa güvenli şablon döndür)
  getMonumentDiscovery(monumentId, includeDraft = false) {
    if (includeDraft) {
      const drafts = this._safeRead(this.KEY_DRAFTS, {});
      if (drafts[monumentId]) return JSON.parse(JSON.stringify(drafts[monumentId]));
    }

    const published = this._safeRead(this.KEY_PUBLISHED, {});
    if (published[monumentId]) return JSON.parse(JSON.stringify(published[monumentId]));

    if (window.SIVAS_DEFAULT_DISCOVERY_DATA[monumentId]) {
      return JSON.parse(JSON.stringify(window.SIVAS_DEFAULT_DISCOVERY_DATA[monumentId]));
    }

    // Diğer 9 (ve ileride eklenecek 39) eser için otomatik güvenli şablon
    const mon = (window.SIVAS_MONUMENTS || []).find((m) => m.id === monumentId);
    const notFound = "Kaynaklarda tespit edilememiştir.";
    return {
      monumentId,
      status: "draft",
      updatedAt: new Date().toISOString(),
      research18: {
        name: mon?.name || notFound,
        buildDate: mon?.buildYear || notFound,
        civilization: mon?.period || notFound,
        location: mon ? `${mon.district || "Sivas"} — ${mon.locationDesc || ""}`.trim() : notFound,
        patron: mon?.builder || notFound,
        architect: mon?.architect || notFound,
        purpose: mon?.comparisonData?.purpose || mon?.type || notFound,
        history: mon?.writtenHistory || notFound,
        architecture: mon?.comparisonData?.plan || notFound,
        materials: mon?.comparisonData?.materials || notFound,
        elements: mon?.hotspots?.map((h) => h.name).join(", ") || notFound,
        ornaments: mon?.comparisonData?.stonework || notFound,
        inscription: mon?.realInscription?.translation || notFound,
        importance: mon?.digitalTablet?.historicalImportance || notFound,
        restoration: mon?.condition?.surviving || notFound,
        currentUsage: mon?.comparisonData?.currentUsage || notFound,
        visualDocs: "Henüz doğrulanmış sahne görseli yüklenmemiştir. Yönetim Paneli > Etkileşimli Görsel Düzenleyici'den görsel ekleyebilirsiniz.",
        references: Array.isArray(mon?.references) ? mon.references.join("\n") : notFound
      },
      scenes: []
    };
  },

  saveDraft(monumentId, data) {
    const drafts = this._safeRead(this.KEY_DRAFTS, {});
    data.status = "draft";
    data.updatedAt = new Date().toISOString();
    drafts[monumentId] = data;
    return this._safeWrite(this.KEY_DRAFTS, drafts);
  },

  publish(monumentId, data) {
    const published = this._safeRead(this.KEY_PUBLISHED, {});
    const drafts = this._safeRead(this.KEY_DRAFTS, {});
    data.status = "published";
    data.updatedAt = new Date().toISOString();
    published[monumentId] = data;
    delete drafts[monumentId];
    const ok = this._safeWrite(this.KEY_PUBLISHED, published);
    this._safeWrite(this.KEY_DRAFTS, drafts);
    return ok;
  },

  // Öğrenci Keşif Takibi
  getExploredIds(monumentId) {
    const all = this._safeRead(this.KEY_PROGRESS, {});
    return Array.isArray(all[monumentId]) ? all[monumentId] : [];
  },

  markExplored(monumentId, hotspotId) {
    const all = this._safeRead(this.KEY_PROGRESS, {});
    if (!Array.isArray(all[monumentId])) all[monumentId] = [];
    if (!all[monumentId].includes(hotspotId)) {
      all[monumentId].push(hotspotId);
      this._safeWrite(this.KEY_PROGRESS, all);
    }
    return all[monumentId];
  },

  resetProgress(monumentId) {
    const all = this._safeRead(this.KEY_PROGRESS, {});
    delete all[monumentId];
    this._safeWrite(this.KEY_PROGRESS, all);
  },

  // Yedekleme / Geri Yükleme için tüm veriyi dışa/içe aktar
  exportAll() {
    return {
      published: this._safeRead(this.KEY_PUBLISHED, {}),
      drafts: this._safeRead(this.KEY_DRAFTS, {}),
      progress: this._safeRead(this.KEY_PROGRESS, {})
    };
  },

  importAll(bundle) {
    if (!bundle) return false;
    if (bundle.published) this._safeWrite(this.KEY_PUBLISHED, bundle.published);
    if (bundle.drafts) this._safeWrite(this.KEY_DRAFTS, bundle.drafts);
    if (bundle.progress) this._safeWrite(this.KEY_PROGRESS, bundle.progress);
    return true;
  }
};
