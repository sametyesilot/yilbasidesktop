// Sahnede çıkan tüm yazılar. Yeni mesaj eklemek için listelere satır eklemen yeterli.
/* eslint-disable no-unused-vars */
const MESSAGES = {
  // Bacadaki hediyeye tıklayınca açılan yeni yıl dilekleri
  wishes: [
    'Yeni yılda sağlık, huzur ve bol kahkaha seninle olsun! 🎉',
    'Bu yıl hayallerinin hepsi bir bir gerçek olsun. ✨',
    'Yeni yıl sana yeni kapılar, yeni dostluklar ve güzel sürprizler getirsin. 🚪',
    'Kalbin hep sıcak, sofran hep kalabalık olsun. 🍲',
    'Başladığın her işte bereket, bitirdiğin her işte gurur olsun. 💪',
    'Yeni yıl, eski dertleri kapının önüne bıraksın! 🧹',
    'Bu yıl kendine daha çok zaman ayır, daha çok gül. 😊',
    'Her sabah güzel bir haberle uyanacağın bir yıl dilerim. ☀️',
    'Sevdiklerinle bol bol anı biriktireceğin bir yıl olsun. 📸',
    'Cebin dolu, aklın rahat, yüzün gülsün! 💸',
    'Kodun derlensin, testlerin geçsin, bug\'ların az olsun! 💻',
    'Yeni yılda seni mutlu eden her şey çoğalsın. 🌟',
    'Çayın demli, kahven köpüklü, günlerin bereketli olsun. ☕',
    'Bu yıl yorgunluğun az, keyfin bol olsun. 🛋️',
    'Ertelediğin o güzel şeye bu yıl nihayet başla! 🚀',
    'Yeni yıl sana bol bol "iyi ki" dedirtsin. 💛',
    'Kapın çalınsın, gelen hep güzel haber olsun. 📬',
    'Hayallerin büyük, adımların cesur olsun. 🦁',
    'Bu yıl şansın hep yanında, uğurun hep cebinde olsun. 🍀',
    'Yolların açık, trafiğin az, otoparkın hep boş olsun! 🚗',
    'Gönlünden geçenler bir bir kapını çalsın. 🔔',
    'Her mevsimin baharın tadında geçsin. 🌸',
    'Kahkahaların komşulardan bile duyulsun! 😂',
    'Yeni yılda kalbin hafif, bavulun dolu olsun; bol gezi! ✈️',
    'Bu yıl istediğin o tatil gerçekleşsin. 🏖️',
    'Uykun deliksiz, rüyaların tatlı olsun. 🌙',
    'Telefonun şarjı ve sabrın hiç bitmesin! 🔋',
    'Yeni yıl sana kocaman bir "başardım!" anı getirsin. 🏆',
    'Dostların vefalı, sohbetlerin uzun olsun. 🤝',
    'Bu yıl öğrendiğin her şey hayatını güzelleştirsin. 📚',
    'İçindeki çocuk hep oyun oynasın. 🪁',
    'Yeni yılın ilk günü gibi, her günün umut dolu olsun. 🌅',
    'Bu yıl bütün işlerin "tek seferde" olsun! ✅',
    'Mutluluğun bulaşıcı olsun, herkese yayılsın. 🤗',
    'Sana bol kar, bol sıcak çikolata ve bol battaniye diliyorum. ☃️',
    'Yeni yıl, dileklerini not alan bir sihirbaz gibi gelsin. 🪄',
    'Bu yıl attığın her tohum filiz versin. 🌱',
    'Kendine iyi bak; çünkü sen çok kıymetlisin. 💎',
    'Ailenle geçireceğin bol bol huzurlu akşamlar dilerim. 🏡',
    'Yeni yılda maaşın artsın, faturaların azalsın! 📈',
    'Bu yıl kimseye borcun, kimseden alacağın kalmasın. 🧾',
    'Mutfaktan hep güzel kokular gelsin. 🍪',
    'Yeni yıl, kalbine iyi gelecek insanlarla dolsun. 👫',
    'Her sabah kahvaltın keyifli, her akşam sofran neşeli olsun. 🥐',
    'Bu yıl sınavların kolay, notların yüksek olsun! 📝',
    'Yeni yılda bol bol kitap, bol bol film, bol bol müzik! 🎶',
    'Bu yıl en çok kendinle gurur duy. 🌈',
    'Hayat sana bu yıl hep yeşil ışık yaksın. 🚦',
    'İçin rahat, yüzün güleç, adımların sağlam olsun. 👣',
    'Yeni yıl yepyeni bir sayfa: kalemin hep güzel yazsın. ✍️',
    'Sevdiğin şarkılar hep doğru anda çalsın. 🎧',
    'Bu yıl her "keşke"n bir "iyi ki"ye dönüşsün. 🔁',
    'Bahçende çiçekler, gönlünde umutlar hiç solmasın. 🌻',
    'Bu yıl az stres, çok dinlenme diliyorum. 🧘',
    'Yeni yılda bol enerji, bol motivasyon! ⚡',
    'Her yeni gün sana küçük bir mucize getirsin. 🎁',
    'Yeni yılın tadı, kar tanesi kadar özel olsun. ❄️',
    'Bu yıl yüreğin hep sıcak, ellerin hiç üşümesin. 🧤',
    'Dileklerinin listesi uzun, gerçekleşenler daha uzun olsun! 📜',
    'Bu yıl en güzel haberleri sen ver, sen al. 📣',
    'Evin şenlikli, kapın misafirli olsun. 🎊',
    'Yeni yılda sağlığın demir gibi, keyfin yerinde olsun. 🛡️',
    'Bu yıl hiçbir tren kaçmasın, hiçbir fırsat kaçmasın! 🚆',
    'Yeni yıl, kalbindeki bütün ışıkları yaksın. 💡',
    'Her gün en az bir kere kahkaha at! 😆',
    'Bu yıl yaptığın her iyilik sana katlanarak dönsün. 🔄',
    'Yeni yılda bol sürpriz, hepsi de güzel olsun! 🎈',
    'Bu yıl hedeflerine bir adım değil, koşarak git! 🏃',
    'Tatlı bir yıl dilerim; tıpkı baklava gibi! 🍯',
    'Yılın her ayı sana ayrı bir güzellik getirsin. 📅',
    'Yeni yılda bol kar, bol neşe, bol sevgi! ⛄',
    'Bu yıl umduğundan da güzel geçsin. 🌠',
    'Gönül kapın açık, şansın bol olsun. 🗝️',
    'Bu yıl her şeyin gönlünce olsun. 💝',
    'Yeni yıl, bu yılın en güzel anlarını katlayarak getirsin. ✖️',
    'Bu yıl başarı peşinden koşsun, sen değil! 🏅',
    'Hayatın bir kış masalı kadar huzurlu olsun. 📖',
    'Sevdiklerin hep yanında, kötülükler hep uzağında olsun. 🧿',
    'Bu yıl attığın her gol 90+5\'te değil, ilk dakikada gelsin! ⚽',
    'Yeni yılda içindeki ışık hiç sönmesin. 🕯️',
    'Pişirdiğin her kek kabarsın! 🎂',
    'Bu yıl bütün bitkilerin yaşasın! 🪴',
    'Yeni yıl sana bol sabır, bol şans ve bol çikolata getirsin. 🍫',
    'Bu yıl kendine verdiğin sözleri tut, gerisi kolay. 🤞',
    'Mutlu, sağlıklı ve bol kahkahalı bir yeni yıl! 🥳',
    'Yeni yılın kar kadar beyaz, yıldız kadar parlak olsun. ⭐',
    'Bu yıl dertler kar gibi erisin, mutluluk kar gibi yağsın. 🌨️',
    'Yeni yılda yüzündeki gülümseme hiç eksik olmasın. 😁',
    'Bu yıl istediğin her kapı açılsın, istemediğin her kapı kapansın. 🚪',
    'Ve en önemlisi: yeni yılda hep sen olarak kal! 🫶',
  ],
  // Ağaca tıklayıp Noel Baba'yı yollayınca
  treeSend: [
    '🎁 Yeni hediye yolda!', '🛷 Kızak hazır, hediye yolda!', '🎅 Noel Baba yola çıkıyor!',
    '✨ Hediye paketlendi!', '🦌 Rudolf, haydi!', '📦 Teslimat başladı!',
    '🔔 Çıngıraklar çalıyor!', '🎄 Ağaçtan bir hediye daha!',
  ],
  // Noel Baba yoldayken ağaca tıklanırsa (sıraya alınmaz)
  treeBusy: [
    'Noel Baba zaten yolda! 🛷', 'Biraz bekle, dönüyor! ⏳', 'Önce bu hediyeyi bırakalım! 📦',
    'Rudolf koşuyor, sabır! 🦌', 'Dönünce tekrar tıkla! 🎄',
  ],
  // Noel Baba
  santaDepart: [
    'Ho ho ho! Gidiyorum!', 'Hediyeler yolda! 🎁', 'Haydi Rudolf! 🦌', 'Kimse uyumasın! 🌙',
    'Teslimat zamanı! 📦', 'Çıngıraklar çalsın! 🔔',
  ],
  santaDeliver: [
    'Ho ho ho! 🎁', 'Tam isabet! 🎯', 'Bacaya girdi! 🏠', 'Bir hediye daha teslim! ✅',
    'Mutlu yıllar! 🎉', 'İyi çocuklar için! ⭐',
  ],
  santaClick: [
    'Ho ho ho!', 'Acelem var! 🏃', 'Hediyeler geliyor! 🎁', 'Kurabiye var mı? 🍪',
    'Süt de olur! 🥛', 'Listemi iki kez kontrol ettim! 📜', 'Sen iyi çocuk listesindesin! 😉',
    'Rudolf\'un burnu parlıyor mu? 🔴', 'Kızağım yeni boyandı! 🛷', 'Sakalımı çekme! 😄',
    'Bu yıl çok çalıştın! 👏', 'Yılbaşına az kaldı! ⏰',
  ],
  santaIdle: [
    'Ağaca tıkla, yola çıkayım! 🎄', 'Hediyeler hazır! 🎁', 'Hadi gidelim mi? 🛷',
  ],
  // Ev
  houseDelivered: [
    'Bacaya hediye geldi, tıkla! 🎁', 'Bacada bir sürpriz var! ✨', 'Hediye geldi, açsana! 🎀',
    'Bacaya bak! 👀', 'Paket bacaya indi! 📦',
  ],
  houseClick: [
    'Evde kimse yok mu? 🏠', 'Şömine yanıyor! 🔥', 'Sıcak çikolata hazır! ☕',
    'Kapıda çelenk var! 🎄', 'Bacadan tüten duman ne güzel! 💨', 'İçeride kurabiye kokusu var! 🍪',
    'Işıklar yandı! 💡', 'Misafir geldi! 🔔',
  ],
  // Çocuklar ve kardan adam
  kidsClick: [
    'Kartopu savaşı! ❄️', 'Iska geçti! 😜', 'Vuruldum! 😂', 'Bir daha! 🔁',
    'Sen de gel! 🙌', 'Burnum dondu! 🥶', 'Eldivenim ıslandı! 🧤', 'Ben kazanıyorum! 🏆',
    'Hile yok! 🙅', 'Kar çok güzel! 🌨️',
  ],
  kidsFight: ['Vurdum! 🎯', 'Ahh! 😂', 'Al bakalım! ❄️', 'Hah! 😆', 'Tam isabet! 🎯', 'Ay soğuk! 🥶', 'Ensemden girdi! 😫'],
  kidsMiss: ['Iska! 😜', 'Tutturamadın! 😝', 'Kıl payı! 😅', 'Daha hızlı at! 😛', 'Bana değmedi! 🙃'],
  kidsBig: ['Bu ne büyüklük! 😱', 'Kar yığını oldum! ☃️', 'Dev kartopu! 💥', 'Gömüldüm! 😵', 'Kardan adama döndüm! ⛄', 'Bu haksızlık! 😤'],
  kidsSlip: ['Aaa kayıyorum! 😵', 'Buz varmış! 🧊', 'Hoppala! 🙈', 'Düştüüüm! 😂', 'Kim buz bıraktı buraya?! 😠', 'Popom dondu! 🥶'],
  kidsTag: ['Şimdi sıra bende! 😤', 'Gel buraya! 🏃', 'Bekle sen! ❄️', 'Ödeşeceğiz! 😆', 'Kaçamazsın! 🏃', 'İntikam zamanı! ⛄'],
  kidsSeeSanta: ['Noel Baba! 👋', 'Bize de hediye! 🎁', 'Ho ho ho! 😄', 'Rudolf\'u gördüm! 🦌'],
  snowmanClick: [
    'Burnum havuç! 🥕', 'Erimek istemiyorum! 🥶', 'Şapkam nasıl? 🎩', 'Kucak ister misin? ☃️',
    'Atkım çok sıcak! 🧣', 'Yaza kadar buradayım! 😎', 'Merhaba! 👋',
  ],
  snowmanDone: ['Kardan adam hazır! ⛄', 'Bitti! 🎉', 'Çok yakışıklı oldu! 😍'],
  // Yıldız / ışıklar
  modes: ['Pırıltı', 'Kovalamaca', 'Gökkuşağı', 'Nefes'],
};

// Aynı mesajı arka arkaya iki kez göstermeden rastgele seç
const __lastPick = {};
function pickMessage(key, vars) {
  const list = MESSAGES[key];
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && i === __lastPick[key]) i = (i + 1) % list.length;
  __lastPick[key] = i;
  let s = list[i];
  if (vars) for (const k of Object.keys(vars)) s = s.replace(`{${k}}`, vars[k]);
  return s;
}
