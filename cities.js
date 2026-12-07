// [name, country, lat, lng, hijri adjust, Urdu name]. Hijri adjust: -1 where the moon is usually sighted a day after Saudi Arabia.
const CITIES = [
  ['Gujrat','Pakistan',32.5742,74.0754,-1,'گجرات'],['Karachi','Pakistan',24.8607,67.0011,-1,'کراچی'],['Lahore','Pakistan',31.5204,74.3587,-1,'لاہور'],
  ['Islamabad','Pakistan',33.6844,73.0479,-1,'اسلام آباد'],['Rawalpindi','Pakistan',33.5651,73.0169,-1,'راولپنڈی'],['Faisalabad','Pakistan',31.4504,73.135,-1,'فیصل آباد'],
  ['Multan','Pakistan',30.1575,71.5249,-1,'ملتان'],['Peshawar','Pakistan',34.0151,71.5249,-1,'پشاور'],['Quetta','Pakistan',30.1798,66.975,-1,'کوئٹہ'],
  ['Gujranwala','Pakistan',32.1877,74.1945,-1,'گوجرانوالہ'],['Sialkot','Pakistan',32.4945,74.5229,-1,'سیالکوٹ'],['Hyderabad','Pakistan',25.396,68.3578,-1,'حیدرآباد'],
  ['Sargodha','Pakistan',32.0836,72.6711,-1,'سرگودھا'],['Bahawalpur','Pakistan',29.3956,71.6836,-1,'بہاولپور'],['Sukkur','Pakistan',27.7052,68.8574,-1,'سکھر'],
  ['Larkana','Pakistan',27.559,68.2123,-1,'لاڑکانہ'],['Sheikhupura','Pakistan',31.7167,73.985,-1,'شیخوپورہ'],['Jhelum','Pakistan',32.9425,73.7257,-1,'جہلم'],
  ['Mardan','Pakistan',34.1989,72.0231,-1,'مردان'],['Abbottabad','Pakistan',34.1688,73.2215,-1,'ایبٹ آباد'],['Mingora','Pakistan',34.7717,72.36,-1,'مینگورہ'],
  ['Kohat','Pakistan',33.5869,71.4414,-1,'کوہاٹ'],['Dera Ghazi Khan','Pakistan',30.0489,70.6402,-1,'ڈیرہ غازی خان'],['Rahim Yar Khan','Pakistan',28.4202,70.2952,-1,'رحیم یار خان'],
  ['Sahiwal','Pakistan',30.6682,73.1114,-1,'ساہیوال'],['Okara','Pakistan',30.8138,73.4534,-1,'اوکاڑہ'],['Kasur','Pakistan',31.1187,74.4467,-1,'قصور'],
  ['Mirpur','Pakistan',33.1478,73.7519,-1,'میرپور'],['Muzaffarabad','Pakistan',34.37,73.4711,-1,'مظفرآباد'],['Gilgit','Pakistan',35.9208,74.308,-1,'گلگت'],
  ['Skardu','Pakistan',35.2971,75.6333,-1,'سکردو'],['Chiniot','Pakistan',31.72,72.9789,-1,'چنیوٹ'],['Kamoke','Pakistan',31.9764,74.2236,-1,'کامونکی'],
  ['Hafizabad','Pakistan',32.0709,73.688,-1,'حافظ آباد'],['Mandi Bahauddin','Pakistan',32.5861,73.4917,-1,'منڈی بہاؤالدین'],['Wah Cantt','Pakistan',33.7715,72.7512,-1,'واہ کینٹ'],
  ['Nawabshah','Pakistan',26.2483,68.4096,-1,'نواب شاہ'],['Mirpur Khas','Pakistan',25.5276,69.0125,-1,'میرپور خاص'],['Jacobabad','Pakistan',28.2769,68.4514,-1,'جیکب آباد'],
  ['Khuzdar','Pakistan',27.8,66.6167,-1,'خضدار'],['Gwadar','Pakistan',25.1216,62.3254,-1,'گوادر'],['Turbat','Pakistan',26.0012,63.0544,-1,'تربت'],
  ['Bannu','Pakistan',32.9853,70.604,-1,'بنوں'],['Dera Ismail Khan','Pakistan',31.8314,70.9017,-1,'ڈیرہ اسماعیل خان'],['Swabi','Pakistan',34.12,72.47,-1,'صوابی'],
  ['Charsadda','Pakistan',34.1453,71.7308,-1,'چارسدہ'],['Nowshera','Pakistan',34.0153,71.9747,-1,'نوشہرہ'],['Sadiqabad','Pakistan',28.3061,70.1311,-1,'صادق آباد'],
  ['Burewala','Pakistan',30.1667,72.65,-1,'بورے والا'],['Jhang','Pakistan',31.2681,72.3181,-1,'جھنگ'],['Gojra','Pakistan',31.15,72.6833,-1,'گوجرہ'],
  ['Toba Tek Singh','Pakistan',30.9709,72.4826,-1,'ٹوبہ ٹیک سنگھ'],['Vehari','Pakistan',30.0452,72.3489,-1,'وہاڑی'],['Khanewal','Pakistan',30.3017,71.9321,-1,'خانیوال'],
  ['Muzaffargarh','Pakistan',30.0703,71.1933,-1,'مظفر گڑھ'],['Lodhran','Pakistan',29.5393,71.6325,-1,'لودھراں'],['Layyah','Pakistan',30.9613,70.9394,-1,'لیہ'],
  ['Attock','Pakistan',33.7667,72.3598,-1,'اٹک'],['Chakwal','Pakistan',32.93,72.85,-1,'چکوال'],['Narowal','Pakistan',32.1019,74.8731,-1,'نارووال'],
  ['Gujar Khan','Pakistan',33.25,73.3,-1,'گوجر خان'],['Murree','Pakistan',33.907,73.3943,-1,'مری'],['Taxila','Pakistan',33.746,72.835,-1,'ٹیکسلا'],['Kotli','Pakistan',33.518,73.902,-1,'کوٹلی'],
  ['Makkah','Saudi Arabia',21.3891,39.8579,0],['Madinah','Saudi Arabia',24.5247,39.5692,0],['Riyadh','Saudi Arabia',24.7136,46.6753,0],['Jeddah','Saudi Arabia',21.4858,39.1925,0],
  ['Dubai','United Arab Emirates',25.2048,55.2708,0],['Abu Dhabi','United Arab Emirates',24.4539,54.3773,0],['Doha','Qatar',25.2854,51.531,0],['Kuwait City','Kuwait',29.3759,47.9774,0],
  ['Manama','Bahrain',26.2285,50.586,0],['Muscat','Oman',23.588,58.3829,0],['Istanbul','Turkey',41.0082,28.9784,0],['Ankara','Turkey',39.9334,32.8597,0],['Cairo','Egypt',30.0444,31.2357,0],
  ['Casablanca','Morocco',33.5731,-7.5898,0],['Algiers','Algeria',36.7538,3.0588,0],['Tunis','Tunisia',36.8065,10.1815,0],['Tripoli','Libya',32.8872,13.1913,0],['Khartoum','Sudan',15.5007,32.5599,0],
  ['Amman','Jordan',31.9454,35.9284,0],['Beirut','Lebanon',33.8938,35.5018,0],['Baghdad','Iraq',33.3152,44.3661,0],['Tehran','Iran',35.6892,51.389,0],['Kabul','Afghanistan',34.5553,69.2075,0],
  ['Tashkent','Uzbekistan',41.2995,69.2401,0],['Baku','Azerbaijan',40.4093,49.8671,0],['Delhi','India',28.6139,77.209,-1],['Mumbai','India',19.076,72.8777,-1],['Hyderabad (India)','India',17.385,78.4867,-1],
  ['Dhaka','Bangladesh',23.8103,90.4125,-1],['Chittagong','Bangladesh',22.3569,91.7832,-1],['Colombo','Sri Lanka',6.9271,79.8612,0],['Kuala Lumpur','Malaysia',3.139,101.6869,0],
  ['Jakarta','Indonesia',-6.2088,106.8456,0],['Singapore','Singapore',1.3521,103.8198,0],['Lagos','Nigeria',6.5244,3.3792,0],['Nairobi','Kenya',-1.2921,36.8219,0],
  ['Johannesburg','South Africa',-26.2041,28.0473,0],['Cape Town','South Africa',-33.9249,18.4241,0],['London','United Kingdom',51.5072,-0.1276,0],['Birmingham','United Kingdom',52.4862,-1.8904,0],
  ['Manchester','United Kingdom',53.4808,-2.2426,0],['Paris','France',48.8566,2.3522,0],['Berlin','Germany',52.52,13.405,0],['Amsterdam','Netherlands',52.3676,4.9041,0],['Madrid','Spain',40.4168,-3.7038,0],
  ['Rome','Italy',41.9028,12.4964,0],['Stockholm','Sweden',59.3293,18.0686,0],['Moscow','Russia',55.7558,37.6173,0],['New York','United States',40.7128,-74.006,0],['Chicago','United States',41.8781,-87.6298,0],
  ['Houston','United States',29.7604,-95.3698,0],['Los Angeles','United States',34.0522,-118.2437,0],['Toronto','Canada',43.6532,-79.3832,0],['Sydney','Australia',-33.8688,151.2093,0],
  ['Melbourne','Australia',-37.8136,144.9631,0],['Auckland','New Zealand',-36.8485,174.7633,0]
];

const COUNTRY_UR = { 'Pakistan':'پاکستان','Saudi Arabia':'سعودی عرب','United Arab Emirates':'متحدہ عرب امارات','Qatar':'قطر','Kuwait':'کویت','Bahrain':'بحرین','Oman':'عمان','Turkey':'ترکی','Egypt':'مصر','Morocco':'مراکش','Algeria':'الجزائر','Tunisia':'تیونس','Libya':'لیبیا','Sudan':'سوڈان','Jordan':'اردن','Lebanon':'لبنان','Iraq':'عراق','Iran':'ایران','Afghanistan':'افغانستان','Uzbekistan':'ازبکستان','Azerbaijan':'آذربائیجان','India':'بھارت','Bangladesh':'بنگلہ دیش','Sri Lanka':'سری لنکا','Malaysia':'ملائیشیا','Indonesia':'انڈونیشیا','Singapore':'سنگاپور','Nigeria':'نائجیریا','Kenya':'کینیا','South Africa':'جنوبی افریقہ','United Kingdom':'برطانیہ','France':'فرانس','Germany':'جرمنی','Netherlands':'ہالینڈ','Spain':'ہسپانیہ','Italy':'اٹلی','Sweden':'سویڈن','Russia':'روس','United States':'امریکہ','Canada':'کینیڈا','Australia':'آسٹریلیا','New Zealand':'نیوزی لینڈ' };

function cityLabel(name, country, lang) {
  if (lang !== 'ur') return `${name}, ${country}`;
  const c = CITIES.find(x => x[0] === name);
  return `${(c && c[5]) || name}${country ? '، ' + (COUNTRY_UR[country] || country) : ''}`;
}

function nearestCity(lat, lng) {
  let best = null, bd = Infinity;
  for (const c of CITIES) {
    const dLat = _rad(c[2] - lat), dLng = _rad(c[3] - lng);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(_rad(lat)) * Math.cos(_rad(c[2])) * Math.sin(dLng / 2) ** 2;
    const km = 6371 * 2 * Math.asin(Math.sqrt(a));
    if (km < bd) { bd = km; best = c; }
  }
  return { city: best, km: bd };
}
