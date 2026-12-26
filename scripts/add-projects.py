#!/usr/bin/env python3
"""Append a second wave of documented flagship projects to scripts/world.json.

Each row: (id, iso2, year, TR title, institution, actor_role, status,
completionPct, initialUSD_millions|None, realizedUSD_millions|None,
purpose_tr, impact_tr, benefits_tr, EN Wikipedia title)

Costs are rounded, widely-published figures and are flagged as estimates in
the decision assumptions. Actors are resolved from the person's term that
covers the project year (head-of-state/government titles), falling back to
the current role holder in _roles.
"""
import json
from pathlib import Path
from collections import defaultdict

ROOT = Path(__file__).resolve().parent.parent
WP = ROOT / "scripts/world.json"

ROWS = [
    ("pa-canal-expansion", "PA", 2007, "Panama Kanalı Genişletme Projesi", "Panama Kanalı İdaresi (ACP)", "hos", "completed", 100, 5250, 5400, "Kanala üçüncü şerit ve daha büyük gemilere uygun kilitler eklemek.", "Nihai maliyet ilk bütçenin hafif üzerinde gerçekleşti; 2016'da açıldı.", "Küresel ticaret kapasitesinde artış.", "Panama Canal expansion project"),
    ("br-itaipu", "BR", 1975, "Itaipu Barajı", "Itaipu Binacional", "hos", "completed", 100, 4200, 19600, "Brezilya–Paraguay sınırında hidroelektrik santrali (14 GW).", "Faizler dahil toplam maliyet tahminlerin çok üzerine çıktı.", "Dünyanın en büyük üretim kapasiteli barajlarından biri uzun yıllar çalıştı.", "Itaipu Dam"),
    ("cn-three-gorges", "CN", 1994, "Üç Boğaz Barajı", "Çin Yangtze Güç Şirketi", "hog", "completed", 100, 10000, 25000, "Yangtze Nehri üzerinde taşkın kontrolü, üretim ve seyrüsefer.", "Yeniden yerleşim maliyetleriyle toplam harcama tahminleri aştı.", "22,5 GW kurulu güç ve taşkın kontrolü.", "Three Gorges Dam"),
    ("in-mumbai-ahmedabad-hsr", "IN", 2015, "Mumbai–Ahmedabad Yüksek Hızlı Treni", "National High Speed Rail Corporation", "hog", "ongoing", 35, 15000, None, "Hindistan'ın ilk yüksek hızlı demiryolu (505 km).", "Arazi kamulaştırması ve maliyet artışları programı yavaşlatıyor.", "hızlı ve güvenilir şehirlerarası ulaşım (tamamlandığında).", "Mumbai–Ahmedabad high-speed rail corridor"),
    ("jp-kansai-airport", "JP", 1987, "Kansai Uluslararası Havalimanı", "Kansai Airports", "hog", "completed", 100, 15000, 15000, "Osaka Körfezi'nde yapay ada üzerine havalimanı.", "Zemin oturması maliyetleri artırdı; ikinci aşama ayrıca finanse edildi.", "Bölgenin ana uluslararası aktarma noktası.", "Kansai International Airport"),
    ("kr-incheon-airport", "KR", 1992, "Incheon Uluslararası Havalimanı", "Incheon International Airport Corp.", "hos", "completed", 100, 5900, 5900, "Seul'ün yeni ana havalimanı.", "İlk aşama bütçeye yakın tamamlandı.", "Kuzeydoğu Asya'nın başlıca aktarma merkezi.", "Incheon International Airport"),
    ("gb-heathrow-t5", "GB", 2002, "Heathrow Terminal 5", "BAA", "hog", "completed", 100, 6300, 6400, "Heathrow'a yeni terminal ve pist kapasitesi.", "Bütçeye yakın, planlanandan önce açıldı.", "Yıllık yolcu kapasitesinde artış.", "London Heathrow Terminal 5"),
    ("fr-eurotunnel", "FR", 1988, "Manş Tüneli (Eurotunnel)", "Getlink", "hos", "completed", 100, 7700, 15500, "İngiltere–Fransa arasında demiryolu tüp geçidi.", "Gerçek maliyet tahminin yaklaşık iki katına çıktı; iflas erteleme yaşandı.", "Londra–Paris arasında kesintisiz demiryolu bağlantısı.", "Channel Tunnel"),
    ("de-berlin-airport", "DE", 2006, "Berlin Brandenburg Havalimanı", "Flughafen Berlin Brandenburg", "hog", "completed", 100, 2400, 7300, "Berlin'in yeni tek havalimanı.", "Açılış dokuz yıl gecikti, maliyet yaklaşık üç katına çıktı.", "2020'de açıldı; başkent tek havalimanına kavuştu.", "Berlin Brandenburg Airport"),
    ("it-mose", "IT", 2003, "MOSE Taşkın Bariyeri (Venedik)", "Consorzio Venezia Nuova", "hog", "ongoing", 80, 1800, 6500, "Venedik'i Adriyatik taşkınlarından koruma bariyerleri.", "Maliyet katlandı; yolsuzluk soruşturmaları projeye gölge düşürdü.", "Aşırı gelgitlerde şehrin su baskınından korunması.", "MOSE Project"),
    ("nl-maasvlakte2", "NL", 2008, "Maasvlakte 2 Liman Genişlemesi", "Rotterdam Limanı", "hog", "completed", 100, 3000, 3100, "Rotterdam limanına yeni dolgu alanı.", "Pazar koşullarına rağmen bütçeye yakın ilerledi.", "Konteyner kapasitesinde büyük artış.", "Maasvlakte 2"),
    ("se-citybanan", "SE", 2009, "Stockholm Citybanan Demiryolu", "Trafikverket", "hog", "completed", 100, 2500, 2700, "Stockholm'de banliyö demiryolu tüp geçişi.", "Çeşitli ek maliyetlerle bütçe hafif aşıldı.", "Merkez istasyon kapasitesi rahatladı.", "Citybanan"),
    ("dk-copenhagen-metro", "DK", 1996, "Kopenhag Metrosu", "Metroselskabet", "hog", "ongoing", 75, 3000, 4500, "Başkentte hafif metro ağı.", "İlk hatlar bütçeyi aştı, borçlanma uzadı.", "Aşamalı olarak açılan hatlarla toplu taşıma kapasitesi arttı.", "Copenhagen Metro"),
    ("fi-west-metro", "FI", 2010, "Helsinki Batı Metrosu", "Länsimetro Oy", "hog", "ongoing", 85, 814, 1190, "Helsinki–Espoo metro uzantısı.", "Gecikmeler ve ek maliyetler bütçeyi büyüttü.", "Batı banliyölerine demiryolu bağlantısı.", "Helsinki Metro"),
    ("pl-warsaw-metro2", "PL", 2010, "Varşova Metrosu II. Hat", "Varşova Belediyesi", "hog", "ongoing", 70, 6000, 7000, "Vistula altında ikinci metro hattı.", "İhale iptalleri ve davalar programı geciktirdi.", "Başkent doğu–batı ulaşım kapasitesi.", "Warsaw Metro"),
    ("hu-budapest-m4", "HU", 2006, "Budapeşte Metro 4. Hat", "Budapeşte Belediyesi", "hog", "completed", 100, 1500, 1520, "Üçüncü nehiraltı metro geçişi.", "2004 planına yakın maliyetle açıldı (2014).", "Şehir içi ulaşımda yeni aks.", "Budapest Metro Line M4"),
    ("ch-gotthard", "CH", 1999, "Gotthard Baz Tüneli", "AlpTransit Gotthard AG", "hos", "completed", 100, 9800, 12200, "Alpler altında 57 km demiryolu baz tüneli.", "Jeolojik zorluklar maliyeti artırdı.", "Avrupa'nın en uzun demiryolu tüneli (2016).", "Gotthard Base Tunnel"),
    ("pt-vasco-da-gama", "PT", 1995, "Vasco da Gama Köprüsü", "Lusoponte", "hog", "completed", 100, 900, 900, "Lizbon'da Tagus geçişi (17,2 km).", "Bütçeyle açıldı ve o tarihte dünyanın en uzun asma köprüsüydü.", "Başkentin güney bağlantısı rahatladı.", "Vasco da Gama Bridge"),
    ("hr-peljesac-bridge", "HR", 2018, "Pelješac Köprüsü", "Hrvatske Ceste", "hog", "completed", 100, 526, 526, "Hırvatistan anakarası ile Pelješac yarımadasını bağlama.", "AB hibesiyle bütçeye yakın tamamlandı (2022).", "Dubrovnik'e transit geçiş Bosna topraklarından geçmeden sağlandı.", "Pelješac Bridge"),
    ("me-bar-boljare", "ME", 2015, "Bar–Boljare Otoyolu (1. etap)", "Monteput", "hog", "ongoing", 55, 1000, 1400, "Karadağ'ı Sırbistan'a bağlayacak otoyolun ilk kesimi.", "Kredi maliyeti ve ek işler toplam yükü artırdı.", "Eksik kesimler tamamlandığında kuzey-güney bağlantısı.", "Bar–Boljare motorway"),
    ("rs-belgrade-budapest", "RS", 2017, "Belgrad–Budapeşte Demiryolu", "Sırbistan Demiryolları / MÁV", "hos", "ongoing", 45, 2300, None, "Belgrad–Budapeşte hızlı demiryolu.", "Neredeyse tamamen Çin kredisiyle finanse ediliyor; takvim kaydı.", "Bölgesel demiryolu bağlantısının güçlmesi (tamamlandığında).", "Budapest–Belgrade railway"),
    ("si-divaca-koper", "SI", 2018, "Divača–Koper İkinci Hat", "2TDK", "hog", "ongoing", 35, 1100, 1400, "Koper limanına ikinci demiryolu hattı.", "Jeoloji ve kamulaştırma maliyetleri artırıyor.", "Liman kapasitesi ve Adriyatik koridoru.", "Divača–Koper railway"),
    ("is-karahnjukar", "IS", 2003, "Kárahnjúkar Hidroelektrik Santrali", "Landsvirkjun", "hog", "completed", 100, 1200, 1400, "Alüminyum izabe tesisi için hidroelektrik (690 MW).", "Çevresel eleştiriler eşliğinde bütçeye yakın tamamlandı.", "Yenilenebilir elektrik üretimi.", "Kárahnjúkar Hydropower Plant"),
    ("ie-metrolink", "IE", 2023, "Dublin MetroLink", "Transport for Ireland", "hog", "ongoing", 2, 9500, None, "Dublin kuzey–güney metro hattı.", "Planlama ve maliyet belirsizliği sürüyor.", "Tamamlandığında başkentte ilk metro aksı.", "Dublin MetroLink"),
    ("lu-tram", "LU", 2015, "Lüksemburg Tramvayı", "Luxtram", "hog", "completed", 100, 365, 400, "Başkentte modern tramvay hattı.", "Bütçeye yakın, aşamalı açıldı.", "Şehir içi toplu taşıma kapasitesi.", "Trams in Luxembourg City"),
    ("lt-klaipeda-lng", "LT", 2012, "Klaipėda LNG Terminali", "Klaipėdos Nafta", "hos", "completed", 100, 160, 160, "Yüzer LNG ithalat terminali.", "Tamamlanma bütçeyle gerçekleşti.", "Rus gazına bağımlılığın azaltılması.", "Klaipėda LNG terminal"),
    ("by-astravets-npp", "BY", 2008, "Astravets Nükleer Santrali", "Rosatom / Belarus Enerji Bakanlığı", "hos", "completed", 100, 10000, 10000, "İki ünitelik VVER-1200 santrali.", "Rus kredisiyle finanse edildi; güvenlik tartışmaları sürdü.", "Elektrik ithalatının yerini yerli üretim aldı.", "Belarusian nuclear power plant"),
    ("us-big-dig", "US", 1991, "Boston Big Dig (Central Artery)", "Massachusetts Highway Dept.", "hos", "completed", 100, 2800, 14600, "Boston'da yükseltilmiş otoyolun yer altına alınması.", "ABD tarihinin en pahalı kentsel otoyol projelerinden; maliyet ~5 kat.", "Şehir merkezinde yüzeyin yeniden kazanılması.", "Big Dig"),
    ("ca-ottawa-lrt", "CA", 2013, "Ottawa Hafif Raylı Sistemi (Confederation Line)", "Ottawa Şehri / Rideau Transit", "hog", "completed", 100, 2100, 2100, "Başkentte doğu–batı hafif metro.", "Tünel çökmesi riski ve gecikmeler yaşandı; bütçeyle açıldı (2019).", "Şehir içi ulaşım omurgası.", "Ottawa Line 1"),
    ("mx-linea12", "MX", 2010, "Mexico City Metro Hattı 12", "Mexico City Hükümeti", "hog", "completed", 100, 1700, 1800, "Tlahuac–Mixcoac metro hattı (Altın Hat).", "Tasarım kusurları 2021'de köprü çökmesine ve 26 ölüme yol açtı; hat kapatıldı.", "Açılışta güneydoğu ulaşımı rahatladı ancak güvenlik krizi kapasiteyi sıfırladı.", "Mexico City Metro Line 12"),
    ("ec-coca-codo", "EC", 2010, "Coca Codo Sinclair Hidroelektrik Santrali", "CELEC EP", "hos", "completed", 100, 2300, 2300, "1.500 MW hidroelektrik santral.", "Çatlaklar ve erozyon riski nedeniyle sürekli bakım tartışması.", "Ülke elektrik üretiminin önemli kısmı tek santrale bağlandı.", "Coca Codo Sinclair"),
    ("pe-lima-metro1", "PE", 2009, "Lima Metro Hattı 1", "AATE", "hos", "completed", 100, 1700, 1700, "Lima'da yükseltilmiş metro hattı.", "İlk etap bütçeyle açıldı, uzantılar gecikti.", "Başkentin kuzey–güney ulaşımı.", "Lima Metro"),
    ("co-bogota-metro", "CO", 2020, "Bogotá Metro Hattı 1", "Empresa Metro de Bogotá", "hog", "ongoing", 20, 4500, None, "Bogotá'nın ilk metrosu (24 km).", "10 yıllarca ertelenen proje; arazi ve maliyet baskısı sürüyor.", "Tamamlandığında şehir omurgası.", "Bogotá Metro"),
    ("cl-alto-maipo", "CL", 2011, "Alto Maipo Hidroelektrik Kompleksi", "Alto Maipo SpA", "hog", "ongoing", 85, 3000, 3300, "İki santralli hidroelektrik kompleksi (531 MW).", "Özel sektör iflası sonrası proje el değiştirdi, maliyet arttı.", "Kuru yıllardaki elektrik arzına destek.", "Alto Maipo hydroelectric plant"),
    ("cr-reventazon", "CR", 2010, "Reventazón Hidroelektrik Santrali", "Instituto Costarricense de Electricidad", "hos", "completed", 100, 1500, 1500, "305 MW hidroelektrik ve köprü.", "Kamu finansmanıyla bütçeyle tamamlandı.", "Ülke elektriğinin önemli bölümü yenilenebilir kaynaklardan.", "Reventazón"),
    ("eg-suez-expansion", "EG", 2015, "Süveyş Kanalı Genişletmesi", "Süveyş Kanalı İdaresi", "hos", "completed", 100, 8200, 8200, "Kanalda ikinci şerit ve derinleştirme.", "Gelir beklentileri trafiğin gerisinde kaldı.", "Bekleme süreleri kısaldı, kapasite arttı.", "New Suez Canal"),
    ("ng-lagos-rail", "NG", 2023, "Lagos=Mavi Hat Hafif Raylı Sistemi", "Lagos Metropolitan Transport Authority", "hog", "completed", 100, 1500, 1500, "Lagos'ta ilk hafif raylı hat (Marina–Mile 2).", "Yıllarca ertelenen açılış 2023'te gerçekleşti.", "Trafiği yoğun metropolde toplu taşıma kapasitesi.", "Lagos Rail Mass Transit"),
    ("ke-nairobi-expressway", "KE", 2020, "Nairobi Expressway", "Kenya National Highways Authority", "hos", "completed", 100, 560, 600, "Nairobi'de ücretli yükseltilmiş otoyol.", "Çin finansmanlı yap-işlet modeliyle hızla tamamlandı.", "Başkent içi ulaşım süresi kısaldı (ücretli).", "Nairobi Expressway"),
    ("et-addis-rail", "ET", 2012, "Addis Ababa Hafif Raylı Sistemi", "Addis Ababa Şehri", "hog", "completed", 100, 475, 475, "Afrika'nın ilk hafif raylı sistemlerinden (12,6 km).", "Elektrik kesintileri işletmeyi sınırlıyor.", "Başkentte toplu taşıma kapasitesi.", "Addis Ababa Light Rail"),
    ("et-gerd", "ET", 2011, "Büyük Etiyopya Rönesans Barajı", "Elektrik ve Hidro Bakanlığı", "hog", "ongoing", 90, 4800, 5000, "Nil üzerinde 5.150 MW hidroelektrik (GERD).", "Mısır ve Sudan ile su paylaşımı gerilimi; maliyet büyük ölçüde iç kaynak.", "Bölgenin en büyük hidroelektrik santrali olma yolunda.", "Grand Ethiopian Renaissance Dam"),
    ("tz-nyerere-hydro", "TZ", 2017, "Julius Nyerere Hidroelektrik Santrali", "TANESCO", "hos", "ongoing", 85, 2900, 2900, "Rufiji Nehri üzerinde 2.115 MW santral.", "Doğa koruma alanı tartışmaları eşliğinde ilerliyor.", "Elektrik arzında sıçrama (tamamlandığında).", "Julius Nyerere Hydropower Station"),
    ("ma-tanger-med", "MA", 2004, "Tanger Med Limanı", "Tanger Med Authority", "hog", "completed", 100, 2350, 2350, "Cebelitarık Boğazı'nda konteyner limanı ve sanayi bölgesi.", "Aşamalı genişlemelerle Akdeniz'in başlıca aktarma limanı oldu.", "İhracat ve lojistik kapasitesi.", "Tanger Med"),
    ("dz-east-west-hwy", "DZ", 2005, "Doğu–Batı Otoyolu", "Agence Nationale des Autoroutes", "hos", "ongoing", 80, 11000, 13000, "Ülkeyi doğudan batıya kat eden 1.216 km otoyol.", "Yolsuzluk davaları ve ek maliyetler raporlandı.", "Ülke içi karayolu omurgası (eksik kesimlerle).", "East–West Highway, Algeria"),
    ("ao-lauca", "AO", 2012, "Laúca Hidroelektrik Santrali", "Empresa Pública de Produção de Electricidade", "hos", "ongoing", 90, 4300, 4300, "2.070 MW hidroelektrik santral.", "Kredi finansmanıyla ilerledi, kuraklık dönemi erteledi.", "Üretim kapasitesinde büyük artış.", "Laúca hydroelectric power station"),
    ("zm-maamba", "ZM", 2015, "Maamba Kömür Santrali", "Maamba Collieries", "hos", "completed", 100, 919, 919, "300 MW kömür santrali.", "Kuraklık döneminde kömür arzı tartışmalıydı.", "Baz yük elektrik üretimi.", "Maamba Collieries"),
    ("za-gautrain", "ZA", 2006, "Gautrain Hızlı Demiryolu", "Gauteng Eyaleti", "hog", "completed", 100, 1700, 3500, "Johannesburg–Pretoria hızlı hattı.", "Gerçek maliyet tahminin yaklaşık iki katı.", "İş merkezi–havalimanı bağlantısı.", "Gautrain"),
    ("za-medupi", "ZA", 2007, "Medupi Kömür Santrali", "Eskom", "hos", "ongoing", 92, 14000, 16000, "4.764 MW kömür santrali.", "Kazalar, gecikmeler ve maliyet aşımı; load-shedding krizi sürdü.", "Tam kapasiteye geç çıkıldı.", "Medupi Power Station"),
    ("gn-souapiti", "GN", 2015, "Souapiti Hidroelektrik Santrali", "Guinée Électricité", "hos", "completed", 100, 2100, 2100, "450 MW hidroelektrik.", "Kredi gecikmeleri takvimi uzattı.", "Bölgesel elektrik ihracatı kapasitesi.", "Souapiti Hydropower Station"),
    ("cm-nachtigal", "CM", 2018, "Nachtigal Hidroelektrik Santrali", "Nachtigal Hydro Power Company", "hog", "ongoing", 80, 1400, 1440, "420 MW nehir tipi santral.", "Yap-işlet modeliyle ilerliyor.", "Douala–Yaoundé hattında arz güvenliği.", "Nachtigal"),
    ("ci-abidjan-metro", "CI", 2017, "Abidjan Metro Hattı 1", "Fildişi Sahili Ulaştırma Bakanlığı", "hos", "ongoing", 30, 1400, None, "Abidjan'da ilk metro hattı (37,5 km).", "Krediler kesinleşti; inşaat yavaş ilerliyor.", "Tamamlandığında şehir omurgası.", "Abidjan Metro"),
    ("sn-ter-dakar", "SN", 2016, "Dakar Bölgesel Hızlı Treni (TER)", "Société Nationale de Chemins de Fer", "hos", "completed", 100, 1300, 1300, "Dakar–Diamniadio hızlı banliyö hattı.", "Bütçe tahminleri revize edilerek açıldı (2021).", "Banliyö ulaşımında kapasite.", "TER Dakar"),
    ("sd-merowe", "SD", 2003, "Merowe Barajı", "Merowe Dam Project Authority", "hos", "completed", 100, 1800, 1800, "1.250 MW hidroelektrik barajı.", "Yerleşim ve çevresel eleştiriler; Çin finansmanı.", "Elektrik arzında artış.", "Merowe Dam"),
    ("az-btc", "AZ", 1994, "Bakü–Tiflis–Ceyhan Petrol Boru Hattı", "BP / BTC Co.", "hos", "completed", 100, 3900, 3900, "1768 km ham petrol boru hattı.", "Bütçeye yakın tamamlandı (2006).", "Hazar petrolünün Türkiye limanlarına taşınması.", "Baku–Tbilisi–Ceyhan pipeline"),
    ("ge-anaklia", "GE", 2016, "Anaklia Derin Su Limanı Projesi", "Anaklia Development Consortium", "hog", "cancelled", 5, 2500, None, "Karadeniz'de derin su limanı planı.", "Devlet 2020'de sözleşmeyi feshetti.", "Gerçekleşmedi; bölge liman kapasitesiz kaldı.", "Anaklia Deep Sea Port"),
    ("kz-astana-lrt", "KZ", 2015, "Astana Hafif Raylı Sistemi (LRT)", "Astana Şehri", "hos", "cancelled", 15, 1900, None, "Başkentte yükseltilmiş hafif raylı hat.", "Uzun süreli duruş sonrası proje iptal edildi.", "Gerçekleşmedi.", "Astana Light Rail"),
    ("uz-angren-pap", "UZ", 2013, "Angren–Pap Demiryolu Tüneli", "Özbekistan Demiryolları", "hos", "completed", 100, 455, 455, "Kamçık Geçidi'nde 19,2 km tünel.", "Bütçeyle tamamlandı (2016).", "Ferğana Vadisi'ne kesintisiz demiryolu.", "Angren–Pap railway"),
    ("kg-kambarata", "KG", 2023, "Kambarata-1 Hidroelektrik Santrali", "Kırgızistan Enerji Bakanlığı", "hos", "ongoing", 5, 2800, None, "1.860 MW hidroelektrik projesi.", "Uluslararası finansman arayışı sürüyor.", "Bölgesel elektrik ihracat potansiyeli (tamamlanırsa).", "Kambarata"),
    ("tj-rogun", "TJ", 2008, "Rogun Barajı", "Barqi Tojik", "hos", "ongoing", 25, 3900, None, "3.600 MW hidroelektrik barajı.", "Onlarca yıldır süren proje; maliyet tahminleri yükseliyor.", "Tamamlandığında Orta Asya'nın en büyük barajı olacak.", "Rogun Dam"),
    ("ae-dubai-metro", "AE", 2005, "Dubai Metrosu", "Dubai Yollar ve Ulaştırma İdaresi", "hog", "completed", 100, 7600, 7600, "Sürücüsüz metro hatları (Kırmızı ve Yeşil).", "İlk hat planlanandan önce açıldı.", "Hızlı toplu taşıma omurgası.", "Dubai Metro"),
    ("qa-hamad-airport", "QA", 2004, "Hamad Uluslararası Havalimanı", "Hamad International Airport", "hos", "completed", 100, 15500, 15500, "Doha'da yeni ana havalimanı ve yapay ada.", "Havalimanı şehriyle birlikte toplam yatırım büyüklüğü yüksek.", "Küresel aktarma merkezi kapasitesi.", "Hamad International Airport"),
    ("sa-neom", "SA", 2017, "NEOM / The Line Mega Projesi", "NEOM Company", "hos", "ongoing", 5, None, None, "Kızıldeniz kıyısında sıfırdan şehir projesi.", "Resmi bütçe açıklanmadı; uluslararası basın maliyet ve kapsam revizyonları raporluyor.", "Henüz gerçekleşen bölüm sınırlı.", "Neom"),
    ("kw-jaber-bridge", "KW", 2013, "Şeyh Cabir Köprüsü", "Kamu İdaresi ve Konut Bakanlığı", "hog", "completed", 100, 3300, 3300, "Kuveyt Körfezi geçiş köprüsü (36,1 km).", "Bütçeyle tamamlandı (2019).", "Başkent–Subiya bağlantısı.", "Sheikh Jaber Bridge"),
    ("om-duqm-refinery", "OM", 2019, "Duqm Rafinerisi ve Petrokimya Kompleksi", "OQ8", "hos", "completed", 100, 8500, 8500, "230.000 varil/gün rafineri.", "Bütçeye yakın tamamlandı (2023).", "Petrokimya ve liman entegrasyonu.", "Duqm Refinery"),
    ("iq-grand-faw", "IQ", 2023, "Büyük Fav Limanı", "Irak Ulaştırma Bakanlığı", "hog", "ongoing", 20, 17000, None, "Basra Körfezi'nde derin su limanı ve Development Road bağlantısı.", "Toplam yatırım tutarı fazlar hâlinde açıklanıyor.", "Körfez–Avrupa koridoru potansiyeli (tamamlanırsa).", "Grand Faw Port"),
    ("pk-diamer-basha", "PK", 2020, "Diamer-Basha Barajı", "WAPDA", "hog", "ongoing", 15, 4800, None, "4.500 MW hidroelektrik barajı.", "Arazi ve güvenlik maliyetleri baskı yaratıyor.", "Sulama ve elektrik kapasitesi (tamamlandığında).", "Diamer-Basha Dam"),
    ("bd-padma-bridge", "BD", 2013, "Padma Çok Amaçlı Köprüsü", "Bangladeş Köprü İdaresi", "hog", "completed", 100, 3600, 3600, "Dhaka–Barisal arasında Padma geçişi (6,15 km).", "Yolsuzluk iddiaları sonrası Dünya Bankası çekildi; ülke kendi kaynaklarıyla bitirdi.", "Güneybatı bölgesine kesintisiz karayolu bağlantısı.", "Padma Bridge"),
    ("bd-dhaka-metro6", "BD", 2012, "Dhaka Metro Hattı 6 (MRT-6)", "Dhaka Mass Transit Co.", "hog", "ongoing", 70, 2800, 3000, "Yükseltilmiş metro hattı.", "Japon kredisiyle ilerledi, kademeli açıldı.", "Başkentin kuzey–güney omurgası.", "Dhaka Metro Rail"),
    ("th-bangkok-mrt", "TH", 1996, "Bangkok MRT Mavi Hat", "Bangkok Expressway and Metro", "hos", "completed", 100, 2500, 4000, "Başkentte ilk metro hattı.", "Asya krizi finansmanı zorladı, maliyet aşıldı.", "Şehir içi toplu taşıma omurgası.", "Mass Rapid Transit Master Plan for Bangkok Metropolitan Region"),
    ("vn-cat-linh", "VN", 2009, "Hanoi Cát Linh–Hà Đông Hattı", "Vietnam Demiryolları", "hog", "completed", 100, 553, 868, "Hanoi'de yükseltilmiş hafif metro.", "Çin kredisi ve gecikmeler maliyeti artırdı (2021 açıldı).", "Başkent batı koridoru kapasitesi.", "Cat Linh–Ha Dong line"),
    ("id-whoosh", "ID", 2016, "Jakarta–Bandung Yüksek Hızlı Treni", "KCIC", "hos", "completed", 100, 6000, 7213, "Endonezya'nın ilk yüksek hızlı demiryolu.", "Arazi ve finansman gecikmeleri maliyeti artırdı.", "İki şehir arası süre 45 dakikaya indi.", "Whoosh (train)"),
    ("my-kl-mrt", "MY", 2011, "Klang Vadisi MRT Hatları", "MRT Corp", "hog", "completed", 100, 6000, 6300, "Kuala Lumpur'da iki metro hattı.", "Bütçeye yakın ilerledi.", "Metropolde toplu taşıma kapasitesi.", "Klang Valley Mass Rapid Transit"),
    ("ph-nscr", "PH", 2019, "Kuzey–Güney Banliyö Demiryolu", "Filipinler Ulaştırma Bakanlığı", "hos", "ongoing", 18, 14000, None, "Manila–Clark banliyö hattı.", "Arazi edinimi programı yavaşlatıyor.", "Tamamlandığında havalimanı bağlantısı.", "North-South Commuter Railway"),
    ("au-sydney-metro", "AU", 2013, "Sidney Metrosu", "Transport for NSW", "hog", "ongoing", 55, 21000, 24000, "Şehirde sürücüsüz metro genişlemesi.", "Etap maliyetleri revize edildi.", "kuzeybatı–şehir bağlantısı kapasitesi.", "Sydney Metro"),
    ("nz-crl", "NZ", 2010, "Auckland City Rail Link", "Auckland Transport", "hog", "ongoing", 75, 2500, 4400, "Merkez istasyon bağlantı tünelleri.", "Tünel açma makineleri gecikmeleri maliyeti artırdı.", "Kent merkezi demiryolu kapasitesi.", "City Rail Link"),
    ("af-salma-dam", "AF", 2006, "Salma Barajı", "Afganistan Enerji ve Su Bakanlığı", "hos", "completed", 100, 300, 300, "42 MW hidroelektrik ve sulama (Salma).", "Onlarca yıllık proje 2016'da açıldı.", "Herat bölgesinde elektrik ve sulama.", "Salma Dam"),
    ("lk-mattala-airport", "LK", 2009, "Mattala Rajapaksa Uluslararası Havalimanı", "Sri Lanka Sivil Havacılık Kurumu", "hos", "completed", 100, 210, 210, "Güney Sri Lanka'da yeni havalimanı.", "Talep yetersizliği nedeniyle 'dünyanın en boş havalimanı' eleştirisi.", "Kapasite kullanılmadan kaldı.", "Mattala Rajapaksa International Airport"),
    ("np-upper-tamakoshi", "NP", 2011, "Upper Tamakoshi Hidroelektrik Santrali", "Upper Tamakoshi Hydroelectric Ltd", "hog", "completed", 100, 1600, 1600, "456 MW santral.", "Kredi ve gecikmelerle tamamlandı (2021).", "Ülkenin en büyük hidroelektrik tesisi.", "Upper Tamakoshi Hydroelectric Plant"),
    ("kh-lower-sesan2", "KH", 2013, "Lower Sesan 2 Barajı", "Hydrolancang International Energy", "hog", "completed", 100, 781, 781, "400 MW hidroelektrik barajı.", "Yerinden edilme ve balıkçılık eleştirileri.", "Elektrik arzına katkı.", "Lower Sesan 2 Dam"),
    ("la-nam-theun2", "LA", 2005, "Nam Theun 2 Hidroelektrik Santrali", "Nam Theun 2 Power Company", "hog", "completed", 100, 1450, 1450, "1.070 MW santral (Dünya Bankası destekli).", "Sözleşmeye dayalı bütçeyle açıldı (2010).", "Tayland'a elektrik ihracatı ve kamu geliri.", "Nam Theun 2"),
    ("mm-upper-yeywa", "MM", 2010, "Upper Yeywa Hidroelektrik Santrali", "Myanmar Elektrik Bakanlığı", "hos", "completed", 100, 700, 700, "790 MW santral (Çin kredisi).", "Maliyet ve çevre tartışmaları sürdü.", "Elektrik arzında artış.", "Yeywa Dam"),
    ("ua-podil-bridge", "UA", 1993, "Podilskyi Köprüsü (Kiev)", "Kiev Şehir Yönetimi", "hog", "stalled", 30, None, None, "Dinyeper üzerinde metro+karayolu köprüsü.", "1993'ten beri defalarca durdu; köprü 2023'te karayolu trafiğine kısmen açıldı.", "Başkent kuzey bağlantısı (tam kapasite değil).", "Podilskyi Bridge"),
    ("mn-ulanbataar-metro", "MN", 2025, "Ulaanbaatar Metrosu", "Ulaanbaatar Şehri", "hog", "ongoing", 2, 1800, None, "Başkente ilk metro hattı planı.", "Finansman anlaşmaları aşamasında.", "Tamamlanmadı.", "Ulaanbaatar Metro"),
]

HEADISH = ("cumhurbaşkanı", "başbakan", "şansölye", "kral", "kraliçe", "imparator",
           "sultan", "emir", "papa", "hükümdar", "devlet başkanı", "başkan")


def main():
    world = json.loads(WP.read_text(encoding="utf-8"))
    roles = world.get("_roles") or {}
    terms_by_country = defaultdict(list)
    for t in world.get("terms", []):
        terms_by_country[t.get("countryId")].append(t)

    def headish(position):
        p = (position or "").lower()
        if "belediye" in p:
            return False
        return any(k in p for k in HEADISH)

    def actor_for(iso, year, prefer):
        hog_words = ("başbakan", "şansölye")
        cands = []
        for t in terms_by_country.get(iso, []):
            if not headish(t.get("position")):
                continue
            start = t.get("startYear") or 0
            end = t.get("endYear") or 9999
            if start <= year <= end:
                cands.append(t)
        if cands:
            if prefer == "hog":
                hogs = [t for t in cands if any(w in (t.get("position") or "").lower() for w in hog_words)]
                if hogs:
                    return hogs[0].get("personId")
            ranked = sorted(cands, key=lambda t: (t.get("startYear") or 0), reverse=True)
            return ranked[0].get("personId")
        # fallback: nearest headish term by year distance
        allh = [t for t in terms_by_country.get(iso, []) if headish(t.get("position"))]
        if allh:
            def dist(t):
                s, e = t.get("startYear") or 0, t.get("endYear") or 9999
                return 0 if s <= year <= e else min(abs(year - s), abs(year - e))
            return min(allh, key=dist).get("personId")
        role_pid = (roles.get(iso) or {}).get(prefer) or (roles.get(iso) or {}).get("hos") or (roles.get(iso) or {}).get("hog")
        return role_pid

    existing_ids = {d.get("id") for d in world.get("decisions", [])}
    sources = world.setdefault("sources", [])
    source_ids = {s.get("id") for s in sources}
    added = skipped = 0
    for (did, iso, year, title, institution, role, status, completion,
         initial_m, realized_m, purpose, impact, benefits, wiki_title) in ROWS:
        if did in existing_ids:
            skipped += 1
            continue
        sid = f"wiki-{did}"
        if sid not in source_ids:
            sources.append({
                "id": sid, "title": wiki_title, "publisher": "Wikipedia",
                "url": "https://en.wikipedia.org/wiki/" + wiki_title.replace(" ", "_"),
                "kind": "academic", "verification": "estimated",
                "note": "Maliyet rakamı yayımlanmış tahmin/gerçekleşen değerlere dayanır; kesin denetim rakamı değildir.",
            })
            source_ids.add(sid)
        actor = actor_for(iso, year, role)
        dec = {
            "id": did, "countryId": iso, "year": year, "title": title,
            "institution": institution,
            "actorIds": [actor] if actor else [],
            "purpose": purpose,
            "status": status, "completionPct": completion,
            "economicImpact": impact, "benefits": benefits,
            "method": "A,B" if (initial_m and realized_m) else "A",
            "assumptions": [
                "Maliyet tutarları uluslararası kaynaklarda yayımlanan tahmin/gerçekleşen değerlerdir; kesin denetim rakamı değildir.",
                "Bugünkü değer hesabında ABD enflasyonu kullanılır (metot A).",
            ],
            "sourceIds": [sid],
        }
        if initial_m: dec["initialBudgetUSD"] = initial_m * 1_000_000
        if realized_m: dec["realizedCostUSD"] = realized_m * 1_000_000
        if realized_m:
            dec["presentValue"] = {"originalAmount": realized_m * 1_000_000,
                                   "originalCurrency": "USD", "originalYear": year, "isUSD": True}
        world["decisions"].append(dec)
        existing_ids.add(did)
        added += 1
    WP.write_text(json.dumps(world, ensure_ascii=False, indent=1), encoding="utf-8")
    from collections import Counter
    c = Counter(d["countryId"] for d in world["decisions"])
    total_countries = len(world.get("countries", []))
    print(f"add-projects: added={added} skipped={skipped} total_decisions={len(world['decisions'])} "
          f"countries_with_projects={len(c)}/{total_countries} zero_project_countries={total_countries - len(c)}")


if __name__ == "__main__":
    main()