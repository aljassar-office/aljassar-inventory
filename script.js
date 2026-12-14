'use strict';

// ============================================================
// Supabase Setup
// ============================================================
const supabaseUrl = 'https://njdxrdnkcelghflqevjk.supabase.co';
const supabaseKey = 'sb_publishable_gwG_xfiyKEhVpcJzfoWnLQ_r7FpIEtD';

let supabaseClient = null;
try {
  if (window.supabase) supabaseClient = window.supabase.createClient(supabaseUrl, supabaseKey);
} catch (err) { console.error("Supabase Error:", err); }

// ============================================================
// المكان وتاريخ الصلاحية — تحسين #3 (مكانان فقط: المحل والمستودع)
// ============================================================
const LOCATIONS = { shop: 'المحل', warehouse: 'المستودع' };
function normalizeLocation(v) { return v === 'warehouse' ? 'warehouse' : 'shop'; }
function locationLabel(v) { return LOCATIONS[normalizeLocation(v)] || 'المحل'; }

// ============================================================
// كمية كل منتج منفصلة للمحل والمستودع: { shop, warehouse }
// (البيانات القديمة برقم واحد تُقرأ ككمية محل تلقائياً)
// ============================================================
function qtyEntry(inv, id) {
  const v = inv ? inv[id] : 0;
  if (typeof v === 'number') return { shop: v, warehouse: 0 };
  if (v && typeof v === 'object') return { shop: v.shop || 0, warehouse: v.warehouse || 0 };
  return { shop: 0, warehouse: 0 };
}
function qtyOf(inv, id, loc) { const e = qtyEntry(inv, id); return loc === 'all' ? e.shop + e.warehouse : (e[loc] || 0); }
function eqEntry(eqs, id) {
  const v = eqs ? eqs[id] : '';
  if (typeof v === 'string') return { shop: v, warehouse: '' };
  if (v && typeof v === 'object') return { shop: v.shop || '', warehouse: v.warehouse || '' };
  return { shop: '', warehouse: '' };
}
// حساب معادلة مكتوبة مثل 10+5 أو 4*12+3 (الضرب والقسمة أولاً)
function evaluateExpression(expr) {
  const str = String(expr).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/[^0-9+\-*/.]/g, '');
  if (!str) return 0;
  const tokens = str.match(/\d+(?:\.\d+)?|[+\-*/]/g); if (!tokens) return 0;
  const vals = [], ops = []; let expectNum = true;
  for (const t of tokens) {
    if (t.length === 1 && '+-*/'.includes(t)) {
      if (expectNum) { if (t === '-') { vals.push(0); ops.push('-'); } continue; }
      ops.push(t); expectNum = true;
    } else { vals.push(parseFloat(t)); expectNum = false; }
  }
  if (expectNum && ops.length) ops.pop();
  if (!vals.length) return 0;
  for (let i = 0; i < ops.length;) {
    if (ops[i] === '*' || ops[i] === '/') {
      const b = vals[i + 1];
      vals[i] = ops[i] === '*' ? vals[i] * b : (b === 0 ? 0 : vals[i] / b);
      vals.splice(i + 1, 1); ops.splice(i, 1);
    } else i++;
  }
  let r = vals[0];
  for (let i = 0; i < ops.length; i++) r = ops[i] === '+' ? r + vals[i + 1] : r - vals[i + 1];
  return Math.max(0, Math.round(r));
}

// المنتجات الأساسية مدمجة في البرنامج نفسه، فتظهر في أي حساب وأي جهاز
const CATALOG_VERSION = 2;
const DEFAULT_PRODUCTS = [{"id":"p_sa_nc0","code":"","name":"بطارية جهاز الدفاع المدني","type":"simple","components":[],"category":"All"},{"id":"p_sa_C10395","code":"","name":"لاصق","type":"simple","components":[],"category":"All"},{"id":"p_sa_nc2","code":"","name":"ماكينة لاصق","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_nc3","code":"","name":"مجموعة مرشات الجسار (JASSAR1,2,3)","type":"composite","components":[{"productId":"p_sa_M10014","qty":1},{"productId":"p_sa_M10015","qty":1},{"productId":"p_sa_M10016","qty":1},{"productId":"p_sa_C10009","qty":1}],"category":"MARASH"},{"id":"p_sa_A10001","code":"A10001","name":"CARTOON ARDYAT RED (1L) كرتون معطر ارضيات احمر 1 لتر","type":"composite","components":[{"productId":"p_sa_A10007","qty":12},{"productId":"p_sa_C10065","qty":1}],"category":"ARDIYAT"},{"id":"p_sa_A10002","code":"A10002","name":"CARTOON ARDYAT BLUE (1L) كرتون معطر ارضيات ازرق 1 لتر","type":"composite","components":[{"productId":"p_sa_A10008","qty":12},{"productId":"p_sa_C10066","qty":1}],"category":"ARDIYAT"},{"id":"p_sa_A10003","code":"A10003","name":"CARTOON ARDYAT GREEN (1L) كرتون معطر ارضيات اخضر 1 لتر","type":"composite","components":[{"productId":"p_sa_A10009","qty":12},{"productId":"p_sa_C10067","qty":1}],"category":"ARDIYAT"},{"id":"p_sa_A10004","code":"A10004","name":"ARDYAT RED1(500ML) PCS معطر ارضيات احمر500 مل بالحبة","type":"simple","components":[],"category":"ARDIYAT"},{"id":"p_sa_A10005","code":"A10005","name":"ARDYAT BLUE(500ML) PCS معطر ارضيات ازرق 500 مل بالحبة","type":"simple","components":[],"category":"ARDIYAT"},{"id":"p_sa_A10006","code":"A10006","name":"ARDYAT GREEN(500ML) PCS معطر ارضيات اخضر 500مل بالحبة","type":"simple","components":[],"category":"ARDIYAT"},{"id":"p_sa_A10007","code":"A10007","name":"ARDYAT RED1(1L) PCS معطر ارضيات احمر 1 لتر بالحبة","type":"simple","components":[],"category":"ARDIYAT"},{"id":"p_sa_A10008","code":"A10008","name":"ARDYAT BLUE(1L) PCS معطر ارضيات ازرق 1 لتر بالحبة","type":"simple","components":[],"category":"ARDIYAT"},{"id":"p_sa_A10009","code":"A10009","name":"ARDYAT GREEN(1L) PCS معطر ارضيات اخضر 1 لتر بالحبة","type":"simple","components":[],"category":"ARDIYAT"},{"id":"p_sa_A10010","code":"A10010","name":"CARTOON ARDYAT RED (500ML) كرتون معطر ارضيات احمر 500 مل","type":"composite","components":[{"productId":"p_sa_A10004","qty":12},{"productId":"p_sa_C10068","qty":1}],"category":"ARDIYAT"},{"id":"p_sa_A10011","code":"A10011","name":"CARTOON ARDYAT BLUE (500ML) كرتون معطر ارضيات ازرق 500 مل","type":"composite","components":[{"productId":"p_sa_A10005","qty":12},{"productId":"p_sa_C10069","qty":1}],"category":"ARDIYAT"},{"id":"p_sa_A10012","code":"A10012","name":"CARTOON ARDYAT GREEN (500ML) كرتون معطر ارضيات اخضر 500 مل","type":"composite","components":[{"productId":"p_sa_A10006","qty":12},{"productId":"p_sa_C10070","qty":1}],"category":"ARDIYAT"},{"id":"p_sa_A10013","code":"A10013","name":"CARTOON ARDYAT MIX 500ML عرض المعطر المكس 500 مل","type":"composite","components":[{"productId":"p_sa_A10004","qty":4},{"productId":"p_sa_A10005","qty":4},{"productId":"p_sa_A10006","qty":4}],"category":"ARDIYAT"},{"id":"p_sa_A10014","code":"A10014","name":"CARTOON ARDYAT MIX 1L عرض معطر الجسار الفواح 1 لتر ٤ احمر+٤ اخضر+٤ازرق","type":"composite","components":[{"productId":"p_sa_A10007","qty":4},{"productId":"p_sa_A10008","qty":4},{"productId":"p_sa_A10009","qty":4}],"category":"ARDIYAT"},{"id":"p_sa_A10015","code":"A10015","name":"CARTOON ARDYAT RED -3PCS + BLUE-2 PCS +MAMOOL-1PCS بوكس الجسار 3 معطر احمر +2 معطر ازرق ،معمول الجسار","type":"composite","components":[{"productId":"p_sa_A10007","qty":3},{"productId":"p_sa_A10008","qty":2},{"productId":"p_sa_L10001","qty":1}],"category":"ARDIYAT"},{"id":"p_sa_A10016","code":"A10016","name":"ARDYAT RED -5 PCS (1L) 5حبات معطر الجسار الاحمر1لتر","type":"composite","components":[{"productId":"p_sa_A10007","qty":5}],"category":"ARDIYAT"},{"id":"p_sa_A10017","code":"A10017","name":"SPECIAL HOUSE COLLECTION مجموعة البيت المميزة","type":"composite","components":[{"productId":"p_sa_A10007","qty":1},{"productId":"p_sa_A10008","qty":1},{"productId":"p_sa_A10009","qty":1},{"productId":"p_sa_A10004","qty":1},{"productId":"p_sa_A10005","qty":1},{"productId":"p_sa_A10006","qty":1},{"productId":"p_sa_L10001","qty":1}],"category":"ARDIYAT"},{"id":"p_sa_A10018","code":"A10018","name":"CARTOON ARDYAT RED-2PCS + GREEN-2PCS+BLUE-1PCS عرض خمسة معطرات 2 حبة الأحمر+2حبة اخضر + 1حبة ازرق","type":"composite","components":[{"productId":"p_sa_A10007","qty":2},{"productId":"p_sa_A10008","qty":1},{"productId":"p_sa_A10009","qty":2}],"category":"ARDIYAT"},{"id":"p_sa_A10019","code":"A10019","name":"CARTOON ARDYAT MIX6RED+6BLUE كرتون معطر ارضيات ميكس6 احمر+6 ازرق","type":"composite","components":[{"productId":"p_sa_A10007","qty":6},{"productId":"p_sa_A10008","qty":6}],"category":"ARDIYAT"},{"id":"p_sa_A10020","code":"A10020","name":"ARDYAT RED -1 PCS + GREEN-1PCS+BLUE-1PCS معطر احمر + اخضر + ازرق 1 لتر","type":"composite","components":[{"productId":"p_sa_A10007","qty":1},{"productId":"p_sa_A10008","qty":1},{"productId":"p_sa_A10009","qty":1}],"category":"ARDIYAT"},{"id":"p_sa_A10033","code":"A10033","name":"ALJASSAR SET مجموعة الجسار","type":"composite","components":[{"productId":"p_sa_C10028","qty":1},{"productId":"p_sa_A10007","qty":1},{"productId":"p_sa_A10008","qty":1},{"productId":"p_sa_C10019","qty":1}],"category":"ARDIYAT"},{"id":"p_sa_B10005","code":"B10005","name":"SUFI بخور هندي سيوفي","type":"simple","components":[],"category":"BUKHOR"},{"id":"p_sa_B10015","code":"B10015","name":"BUKHOR ALJASSAR","type":"simple","components":[{"productId":"p_sa_C10105","qty":1},{"productId":"p_sa_C10347","qty":24}],"category":"BUKHOR"},{"id":"p_sa_C10001","code":"C10001","name":"NEW DEFICIENCY ORANGE BOX بوكس نقصة الجسار الجديدة البرتقالية","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10002","code":"C10002","name":"MARASH A DEFICIENCY ALJASSAR مرش نقصة الجسار الجديدة البرتقالية","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10003","code":"C10003","name":"NEW DEFICIENCY PERFUME عطر نقصة الجسار الجديدة البرتقالية","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10004","code":"C10004","name":"شنطة نقصة برتقالي","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10005","code":"C10005","name":"ZAFRAN NEGSA زعفران النقصة 1 حبة","type":"composite","components":[{"productId":"p_sa_C10024","qty":1},{"productId":"p_sa_C10025","qty":1},{"productId":"p_sa_C10034","qty":4}],"category":"MATERIAL"},{"id":"p_sa_C10006","code":"C10006","name":"RUFE BOX بوكس مجموعة الريوف","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10007","code":"C10007","name":"MARASH GREEN RUFE مرش مجموعة ريوف الخضراء","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10008","code":"C10008","name":"HAMAD&BAZZA BOX بوكس مجموعة حمد وبزة فارغ","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10009","code":"C10009","name":"BOX SET MARASH بوكس مجموعة مرشات الجسار (JASSAR1,2,3)","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10010","code":"C10010","name":"box set signature بوكس مجموعة سيجنتشر","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10011","code":"C10011","name":"ATTAR HAMAD NO CARTOON عطر حمد بدون كرتون","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10012","code":"C10012","name":"Atar rayan set عطر الريان بدون كرتون","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10013","code":"C10013","name":"عطر العاصمة بدون كرتون","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10014","code":"C10014","name":"BOX HOME NEGSA AND KAYDA بوكس نقصة البيت","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10015","code":"C10015","name":"ATTAR NEGSA HOME عطر نقصة البيت","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10016","code":"C10016","name":"MUBAKHAR  A DEFICIENCY HOME مبخرة نقصة البيت","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10017","code":"C10017","name":"غرشة معمول فارغة","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10018","code":"C10018","name":"غطاء غرشة معمول اللون الأسود","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10019","code":"C10019","name":"MAMOL JASSAR BLACK NO CARTOON معمول الجسار  الاسود بدون كرتون","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10020","code":"C10020","name":"MAMOL JASSAR BLUE NO CARTOON معمول الجسار  الازرق بدون كرتون","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10021","code":"C10021","name":"MAMOL JASSAR GREEN NO CARTOON معمول الجسار  الاخضر بدون كرتون","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10022","code":"C10022","name":"كرتون المعمول الملكي الاسود فارغ","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10023","code":"C10023","name":"بوكس النقصة للشحن","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10024","code":"C10024","name":"غرشة زعفران فارغة","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C100249","code":"C100249","name":"HAMAD +RAYAN+ASAMA CAP","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10025","code":"C10025","name":"غطاء غرشة زعفران","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10026","code":"C10026","name":"ZAFRAAN BOX - 2 PCS بوكس زعفران فارغ 2 حبة","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10027","code":"C10027","name":"ZAFRAN BOX -5 PCS بوكس زعفران فارغ 5 حبة","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10028","code":"C10028","name":"ALJASSAR SET BOX بوكس مجموعة الجسار","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10029","code":"C10029","name":"negsat ramadan BOX بوكس نقصة رمضان","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10030","code":"C10030","name":"RABEA SET BOX بوكس مجموعة الربيع","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10031","code":"C10031","name":"week SET BOX بوكس مجموعة مرشات الاسبوع","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10032","code":"C10032","name":"KAYDA WEEK SET قاعدة مرشات الاسبوع","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10033","code":"C10033","name":"M/BAZZA NO CARTOON معمول بزة بدون كرتون","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10034","code":"C10034","name":"زعفران خام","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10035","code":"C10035","name":"كرتونة غطاء زعفران","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10036","code":"C10036","name":"MINI SECRET ROSE GOLD PERFUMES عطر ميني سيكرت روز قولد","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10037","code":"C10037","name":"بوكس صوغة الجسار","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10039","code":"C10039","name":"CARTOON MAMOOL JASSAR كرتون معمول الجسار اللون الأزرق","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10040","code":"C10040","name":"كرتون  مجموعة البيت","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10041","code":"C10041","name":"كرتون  5حبات معطر","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10042","code":"C10042","name":"كرتون النقصة للشحن  الحجم الكبير","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10043","code":"C10043","name":"كرتون العطر للشحن  الحجم الصغير","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10044","code":"C10044","name":"KISS ALJASSAR SMAL شنطة الجسار الحجم الصغير","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10045","code":"C10045","name":"غرشة سيكرت روز جولد فارغة","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10046","code":"C10046","name":"بخاخ روز جولد فقط بدون غرشات","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10047","code":"C10047","name":"غطاء روز جولد فقط بدون زجاجة","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10048","code":"C10048","name":"كرتون سيكريت روز جولد 100 ML  فارغ","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10049","code":"C10049","name":"ARDIYAT RED BOTTEL  عبوة معطر الارضيات الاحمر","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10050","code":"C10050","name":"ARDIYAT CAP غطاء معطر الارضيات","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10051","code":"C10051","name":"BHUKOOR SMALL BOX بوكس عود هندي سيوفي فارغ","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10052","code":"C10052","name":"بوكس  رويال صغير فارغ","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10053","code":"C10053","name":"صابون الريوف الأخضر","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10054","code":"C10054","name":"صابون الريوف الأحمر","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10055","code":"C10055","name":"غرشة زعفران بدون كرتون","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10065","code":"C10065","name":"كرتون المعطر الاحمر 1 لتر فارغ","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10066","code":"C10066","name":"كرتون المعطر الازرق 1 لتر فارغ","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10067","code":"C10067","name":"كرتون المعطر الاخضر 1 لتر فارغ","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10068","code":"C10068","name":"كرتون المعطر الاحمر 500 مل فارغ","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10069","code":"C10069","name":"كرتون المعطر الازرق 500 مل فارغ","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10070","code":"C10070","name":"كرتون المعطر الاخضر 500 مل فارغ","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10116","code":"C10116","name":"BOX MAMOL  BAZA   NEW LOGO","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10147","code":"C10147","name":"MAMOOL AJASSAR  WOOD BLACK خشب معمول الجسار الاسود","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10161","code":"C10161","name":"WEEK BOTTEL غرشات مرشات الاسبوع","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10208","code":"C10208","name":"MAMOOL ALJASSAR BOTTEL CLEAR GLASS غرشة معمول الجسار  زجاج شفاف","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10268","code":"C10268","name":"cartoon Caesar Pack-m/jassar كرتون عطور ومعمول","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10324","code":"C10324","name":"قاعدة كرتون معمول الجسار صغيرة","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10325","code":"C10325","name":"قاعدة كرتون معمول الجسار كبيرة","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10339","code":"C10339","name":"CAP MAMOL ALJASSAR BLUE","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10340","code":"C10340","name":"بوكس مجموعة المعمول فارغ","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10341","code":"C10341","name":"CAP MAMOL ALJASSAR BLUE","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10342","code":"C10342","name":"CAP MAMOL HAMAMD + MAMOL BAZA","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10343","code":"C10343","name":"WOOD MAMOL ALJASSAR BLUE","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10344","code":"C10344","name":"WOOD MAMOL ALJASSAR GREEN","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10345","code":"C10345","name":"CARTOON MAMOOL JASSAR GREEN","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10348","code":"C10348","name":"زيت المعمول الملكي الاسود","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10362","code":"C10362","name":"RUFE KADA قاعدة مجموعه الريوف","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10395","code":"C10395","name":"لاصق","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_D10001","code":"D10001","name":"MISK MARAISE مسك معاريس","type":"simple","components":[],"category":"DEHN"},{"id":"p_sa_D10002","code":"D10002","name":"ward sparta ورد سبارتا","type":"simple","components":[],"category":"DEHN"},{"id":"p_sa_D10007","code":"D10007","name":"دهن عود كمبودي","type":"simple","components":[],"category":"DEHN"},{"id":"p_sa_D10020","code":"D10020","name":"دهن عود عبدالله","type":"simple","components":[],"category":"DEHN"},{"id":"p_sa_H10003","code":"H10003","name":"HAND WASE PURPLE صابون الايدي البنفسجي اللافندر","type":"simple","components":[],"category":"HAND WASE"},{"id":"p_sa_K10001","code":"K10001","name":"Mubkhar jassar small gold مبخر الجسار ذهبي صغير","type":"simple","components":[],"category":"MUBAKHAR"},{"id":"p_sa_K10002","code":"K10002","name":"Mubkhar jassar small black مبخر الجسار صغير","type":"simple","components":[],"category":"MUBAKHAR"},{"id":"p_sa_K10003","code":"K10003","name":"Mubkhar jassar big black مبخر الجسار كبير اسود","type":"simple","components":[],"category":"MUBAKHAR"},{"id":"p_sa_K10004","code":"K10004","name":"Mubkhar mubarikiya big white مبخر المباركية كبير ابيض","type":"simple","components":[],"category":"MUBAKHAR"},{"id":"p_sa_K10005","code":"K10005","name":"MUBAKHAR  A DEFICIENCY NEW مبخرة نقصة الجسار الجديدة","type":"simple","components":[],"category":"MUBAKHAR"},{"id":"p_sa_L10001","code":"L10001","name":"MAMOOL JASSAR BLACK معمول الجسار الملكي الأسود","type":"composite","components":[{"productId":"p_sa_C10019","qty":1},{"productId":"p_sa_C10022","qty":1},{"productId":"p_sa_C10324","qty":1},{"productId":"p_sa_C10325","qty":1}],"category":"MAMOOL"},{"id":"p_sa_L10002","code":"L10002","name":"MAMOOL JASSAR BLUE معمول الجسار الملكي الأزرق","type":"composite","components":[{"productId":"p_sa_C10039","qty":1},{"productId":"p_sa_C10020","qty":1},{"productId":"p_sa_C10324","qty":1},{"productId":"p_sa_C10325","qty":1}],"category":"MAMOOL"},{"id":"p_sa_L10003","code":"L10003","name":"معمول الجسار الملكي الاخضر","type":"composite","components":[{"productId":"p_sa_C10021","qty":1},{"productId":"p_sa_C10345","qty":1},{"productId":"p_sa_C10324","qty":1},{"productId":"p_sa_C10325","qty":1}],"category":"MAMOOL"},{"id":"p_sa_L10004","code":"L10004","name":"LIBAN ALJASSAR لبان الجسار","type":"simple","components":[],"category":"MAMOOL"},{"id":"p_sa_L10005","code":"L10005","name":"LIBAN DRWAZA لبان الدروازة","type":"simple","components":[],"category":"MAMOOL"},{"id":"p_sa_L10006","code":"L10006","name":"L/JASSAR+L/DRWAZA+MUBAKHAR لبان الجسار +لبان الدروازة + مبخر","type":"composite","components":[{"productId":"p_sa_L10004","qty":1},{"productId":"p_sa_L10005","qty":1},{"productId":"p_sa_K10005","qty":1}],"category":"MAMOOL"},{"id":"p_sa_L10007","code":"L10007","name":"mamool bazza معمول بزة","type":"simple","components":[],"category":"MAMOOL"},{"id":"p_sa_L10008","code":"L10008","name":"mamool royal معمول رويال","type":"simple","components":[],"category":"MAMOOL"},{"id":"p_sa_L10009","code":"L10009","name":"MAMOOL HAMMD معمول حمد","type":"simple","components":[],"category":"MAMOOL"},{"id":"p_sa_L1001","code":"L1001","name":"رسوم الجمارك","type":"simple","components":[],"category":"All"},{"id":"p_sa_L10011","code":"L10011","name":"معمول بزه اللوجو القديم","type":"simple","components":[],"category":"MAMOOL"},{"id":"p_sa_L10012","code":"L10012","name":"معمول نورة","type":"simple","components":[],"category":"MAMOOL"},{"id":"p_sa_L10013","code":"L10013","name":"دخون الريان","type":"simple","components":[],"category":"MAMOOL"},{"id":"p_sa_L1002","code":"L1002","name":"توصيل -سمسا","type":"simple","components":[],"category":"All"},{"id":"p_sa_L1003","code":"L1003","name":"توصيل -ارامكس","type":"simple","components":[],"category":"All"},{"id":"p_sa_M10001","code":"M10001","name":"MARASH A5 مرشA5","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10002","code":"M10002","name":"MARASH A6 مرش A6","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10003","code":"M10003","name":"MARASH SUNDAY مرش الاحد","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10004","code":"M10004","name":"MARASH MONDAY مرش الاثنين","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10005","code":"M10005","name":"MARASH TUESDAY مرش الثلاثاء","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10006","code":"M10006","name":"MARASH WEDNESDAY مرش الاربعاء","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10007","code":"M10007","name":"MARASH THURSDAY مرش الخميس","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10008","code":"M10008","name":"Rayan spray 200 ML مرش الريان","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10009","code":"M10009","name":"SILVER SPRY مرش سلفر بيرل","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10010","code":"M10010","name":"mesilla مرش المسيلة","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10011","code":"M10011","name":"muruj مرش مروج","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10012","code":"M10012","name":"marise مرش معاريس","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10013","code":"M10013","name":"MARASH A DEFICIENCY HOME مرش نقصة البيت","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10014","code":"M10014","name":"MARASH JASSAR1 (500ML) مرش الجسار 1 (500مل)","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10015","code":"M10015","name":"MARASH JASSAR2  (500ML) مرش الجسار 2 (500مل)","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10016","code":"M10016","name":"MARASH JASSAR3  (500ML) مرش الجسار 3 (500مل)","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10017","code":"M10017","name":"مرش بلاك بيرل","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_M10021","code":"M10021","name":"مرش قولدن بيرل","type":"simple","components":[],"category":"MARASH"},{"id":"p_sa_N10001","code":"N10001","name":"NEW DEFICIENCY ORANGE نقصة الجسار الجديدة البرتقالية","type":"composite","components":[{"productId":"p_sa_C10001","qty":1},{"productId":"p_sa_C10002","qty":1},{"productId":"p_sa_C10003","qty":1},{"productId":"p_sa_C10019","qty":1},{"productId":"p_sa_K10005","qty":1},{"productId":"p_sa_C10005","qty":1}],"category":"nogsa"},{"id":"p_sa_N10002","code":"N10002","name":"HOME NOGSA نقصة البيت","type":"composite","components":[{"productId":"p_sa_C10014","qty":1},{"productId":"p_sa_C10015","qty":1},{"productId":"p_sa_C10016","qty":1},{"productId":"p_sa_C10019","qty":1},{"productId":"p_sa_K10005","qty":1},{"productId":"p_sa_C10005","qty":1}],"category":"nogsa"},{"id":"p_sa_N10003","code":"N10003","name":"nOgsat ramadan نقصة رمضان","type":"composite","components":[{"productId":"p_sa_C10029","qty":1},{"productId":"p_sa_C10036","qty":1},{"productId":"p_sa_C10019","qty":1},{"productId":"p_sa_C10005","qty":1},{"productId":"p_sa_M10001","qty":1},{"productId":"p_sa_K10001","qty":1}],"category":"nogsa"},{"id":"p_sa_N10004","code":"N10004","name":"صوغة الجسار","type":"composite","components":[{"productId":"p_sa_A10007","qty":1},{"productId":"p_sa_A10008","qty":1},{"productId":"p_sa_P10008","qty":1},{"productId":"p_sa_M10001","qty":1},{"productId":"p_sa_C10019","qty":1}],"category":"nogsa"},{"id":"p_sa_O10001","code":"O10001","name":"روز ميلك ارضيات","type":"simple","components":[],"category":"OIL"},{"id":"p_sa_O10002","code":"O10002","name":"زيت معطر ارضيات احمر","type":"simple","components":[],"category":"OIL"},{"id":"p_sa_O10067","code":"O10067","name":"MIXED MAMOL","type":"simple","components":[],"category":"MIXED OIL"},{"id":"p_sa_P10001","code":"P10001","name":"Attar rayan عطر الريان","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10002","code":"P10002","name":"ATTAR ALASEMAA عطر العاصمة","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10003","code":"P10003","name":"ATTAR BLACK BEARL عطر بلاك بيرل","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10004","code":"P10004","name":"HAMAD عطر حمد","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10005","code":"P10005","name":"RASAGI عطر رازجي","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10006","code":"P10006","name":"REWAYA عطر رواية","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10007","code":"P10007","name":"ATTAR SILVER BEARL عطر سلفر بيرل","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10008","code":"P10008","name":"SECRET ROSE GOLD عطر سيكرت روز قولد","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10009","code":"P10009","name":"VENEZIA عطر فينيسيا","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10010","code":"P10010","name":"ATTAR GOLDEN BEARL عطر قولدن بيرل","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10011","code":"P10011","name":"MISK ALWARD عطر مسك الورد","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10012","code":"P10012","name":"ATTAR MOLOOK عطر ملوك","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10013","code":"P10013","name":"pen gold قلم عطر ذهبي","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10014","code":"P10014","name":"pen silver قلم عطر سلفر","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10015","code":"P10015","name":"J1 PERFUME عطر جي 1","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10016","code":"P10016","name":"J2 PERFUME عطر جي 2","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10017","code":"P10017","name":"J3 PERFUME عطر جي 3","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10019","code":"P10019","name":"دفيوزر الجسار","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10022","code":"P10022","name":"عطر حمد اللوجو القديم","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10027","code":"P10027","name":"عطر الريان اللوجو القديم","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10028","code":"P10028","name":"عطر العاصمة اللوجو القديم","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_P10044","code":"P10044","name":"قلم عطر وردي","type":"simple","components":[],"category":"PERFUMES"},{"id":"p_sa_S10001","code":"S10001","name":"SIGNTURE SET مجموعة سيجنتشر","type":"composite","components":[{"productId":"p_sa_C10010","qty":1},{"productId":"p_sa_C10011","qty":1},{"productId":"p_sa_C10012","qty":1},{"productId":"p_sa_C10013","qty":1}],"category":"SET"},{"id":"p_sa_S10002","code":"S10002","name":"MARASH (JASSAR1,2,3) SET'  مجموعة مرشات الجسار (JASSAR1,2,3)","type":"composite","components":[{"productId":"p_sa_M10014","qty":1},{"productId":"p_sa_M10015","qty":1},{"productId":"p_sa_M10016","qty":1},{"productId":"p_sa_C10009","qty":1}],"category":"SET"},{"id":"p_sa_S10003","code":"S10003","name":"GREEN RUFE BOX مجموعة ريوف الجديدة الخضراء","type":"composite","components":[{"productId":"p_sa_C10006","qty":1},{"productId":"p_sa_A10009","qty":1},{"productId":"p_sa_C10053","qty":1},{"productId":"p_sa_C10019","qty":1},{"productId":"p_sa_C10007","qty":1},{"productId":"p_sa_C10362","qty":1}],"category":"SET"},{"id":"p_sa_S10004","code":"S10004","name":"RED RUFE BOX مجموعة ريوف الجديدة الحمراء","type":"composite","components":[{"productId":"p_sa_C10006","qty":1},{"productId":"p_sa_A10007","qty":1},{"productId":"p_sa_C10054","qty":1},{"productId":"p_sa_C10019","qty":1},{"productId":"p_sa_M10007","qty":1},{"productId":"p_sa_C10362","qty":1}],"category":"SET"},{"id":"p_sa_S10006","code":"S10006","name":"RABEA SET مجموعة الربيع","type":"composite","components":[{"productId":"p_sa_C10030","qty":1},{"productId":"p_sa_M10010","qty":1},{"productId":"p_sa_M10011","qty":1},{"productId":"p_sa_M10012","qty":1}],"category":"SET"},{"id":"p_sa_S10007","code":"S10007","name":"HAMAD & BAZZA SET مجموعة حمد وبزة","type":"composite","components":[{"productId":"p_sa_C10011","qty":1},{"productId":"p_sa_C10033","qty":1},{"productId":"p_sa_K10001","qty":1},{"productId":"p_sa_D10001","qty":1},{"productId":"p_sa_C10008","qty":1}],"category":"SET"},{"id":"p_sa_S10008","code":"S10008","name":"SILVER BIRL SET مجموعة سلفر بيرل","type":"composite","components":[{"productId":"p_sa_P10007","qty":1},{"productId":"p_sa_M10009","qty":1}],"category":"SET"},{"id":"p_sa_S10009","code":"S10009","name":"week SET مجموعة مرشات الاسبوع","type":"composite","components":[{"productId":"p_sa_M10003","qty":1},{"productId":"p_sa_M10004","qty":1},{"productId":"p_sa_M10005","qty":1},{"productId":"p_sa_M10006","qty":1},{"productId":"p_sa_M10007","qty":1},{"productId":"p_sa_C10031","qty":1}],"category":"SET"},{"id":"p_sa_S10010","code":"S10010","name":"مجموعة قولدن بيرل","type":"composite","components":[{"productId":"p_sa_P10010","qty":1},{"productId":"p_sa_M10021","qty":1}],"category":"SET"},{"id":"p_sa_S10011","code":"S10011","name":"مجموعة المعمول (الاسود,الازرق,الاخضر)","type":"composite","components":[{"productId":"p_sa_C10019","qty":1},{"productId":"p_sa_C10020","qty":1},{"productId":"p_sa_C10340","qty":1},{"productId":"p_sa_C10021","qty":1}],"category":"SET"},{"id":"p_sa_S10019","code":"S10019","name":"مجموعة بلاك بيرل","type":"composite","components":[{"productId":"p_sa_P10003","qty":1},{"productId":"p_sa_M10017","qty":1}],"category":"SET"},{"id":"p_sa_S10026","code":"S10026","name":"مجموعة البيت 1 لتر","type":"composite","components":[{"productId":"p_sa_A10007","qty":2},{"productId":"p_sa_A10008","qty":2},{"productId":"p_sa_A10009","qty":2},{"productId":"p_sa_L10001","qty":1}],"category":"ARDIYAT"},{"id":"p_sa_Z10001","code":"Z10001","name":"ZAFRAAN BOX - 2 PCS بوكس زعفران 2 حبة","type":"composite","components":[{"productId":"p_sa_C10005","qty":2},{"productId":"p_sa_C10026","qty":1}],"category":"ZAFRAAN"},{"id":"p_sa_Z10002","code":"Z10002","name":"بوكس زعفران 5 حبة","type":"composite","components":[{"productId":"p_sa_C10027","qty":1},{"productId":"p_sa_C10005","qty":5}],"category":"ZAFRAAN"},{"id":"p_sa_O10338","code":"O10338","name":"زيت معمول الجسار الاخضر - OIL MAMOMOOL GREEN","type":"simple","components":[],"category":"OIL"},{"id":"p_sa_C10105","code":"C10105","name":"BHUKOOR SMALL BOX بوكس بخور صغير","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10308","code":"C10308","name":"MARASH SET KISS كيس مجموعه المرشات","type":"simple","components":[],"category":"MATERIAL"},{"id":"p_sa_C10347","code":"C10347","name":"J4 BOTTEL","type":"simple","components":[],"category":"MATERIAL"}];

// ============================================================
// تقسيمة المنتجات — مربعات تصفية تعمل مع فلتر المكان (المحل/المستودع)
// التصنيف العلمي: حسب طبيعة المنتج ووظيفته، مش حسب اسمه التجاري فقط
// ============================================================
const PRODUCT_GROUPS = ['معطر أرضيات', 'معمول وبخور', 'مرشات', 'عطور', 'مجموعات', 'نقصة', 'خامات', 'أخرى'];
const CATEGORY_TO_GROUP = {
  'ARDIYAT': 'معطر أرضيات',
  'MAMOOL': 'معمول وبخور', 'BUKHOR': 'معمول وبخور', 'MUBAKHAR': 'معمول وبخور',
  'MARASH': 'مرشات',
  'PERFUMES': 'عطور', 'DEHN': 'عطور', 'OIL': 'عطور', 'MIXED OIL': 'عطور', 'ZAFRAAN': 'عطور',
  'SET': 'مجموعات',
  'nogsa': 'نقصة',
  'MATERIAL': 'خامات'
};
function productGroup(p) {
  if (p && p.group && PRODUCT_GROUPS.includes(p.group)) return p.group;
  return CATEGORY_TO_GROUP[(p && p.category) || ''] || 'أخرى';
}
function renderGroupChips(containerId, products, activeGroup, onClickName) {
  const el = document.getElementById(containerId); if (!el) return;
  const counts = {};
  products.forEach(p => { const g = productGroup(p); counts[g] = (counts[g] || 0) + 1; });
  const chip = (label, value, count) => `<button type="button" class="group-chip${activeGroup === value ? ' active' : ''}" onclick="${onClickName}('${value}')"><span>${label}</span><span class="group-chip-count">${count}</span></button>`;
  el.innerHTML = chip('الكل', 'all', products.length) + PRODUCT_GROUPS.filter(g => counts[g]).map(g => chip(g, g, counts[g])).join('');
}
function normalizeProduct(p) {
  if (!p) return p;
  p.location = normalizeLocation(p.location);
  if (typeof p.expiry !== 'string') p.expiry = '';
  if (typeof p.batch !== 'string') p.batch = '';
  return p;
}
function daysUntilExpiry(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr + 'T00:00:00');
  if (isNaN(d.getTime())) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86400000);
}
// شارة الصلاحية: تنبيه للمنتجات التي تنتهي خلال 90 يوماً، وخطر للمنتهية. اختيارية دائماً.
function expiryBadge(p) {
  const days = daysUntilExpiry(p.expiry);
  if (days === null) return '—';
  if (days < 0) return '<span class="badge badge-danger">منتهي</span>';
  if (days <= 90) return '<span class="badge badge-warning">ينتهي خلال ' + days + ' يوم</span>';
  return '<span class="badge badge-muted">' + p.expiry + '</span>';
}
// مؤشر الحفظ التلقائي — تحسين #1: يظهر وقت آخر حفظ للمسودة.
function markAutosaved() {
  try {
    const el = document.getElementById('autosaveStatus');
    if (!el) return;
    el.textContent = 'تم الحفظ تلقائياً • ' + new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
  } catch (e) {}
}

// ============================================================
// Storage Manager
// ============================================================
const StorageManager = {
  canSync: false,
  _syncStarted: false,
  async initSync() {
    if (!supabaseClient || this._syncStarted) return false;
    try {
      const { data: { session } } = await supabaseClient.auth.getSession();
      if (!session) return false;
      this.canSync = true;
      this._syncStarted = true;
      const { data, error } = await supabaseClient.from('app_data').select('*');
      if (error) throw error;
      if (data && data.length > 0) {
        data.forEach(row => localStorage.setItem(row.id, JSON.stringify(row.data)));
        localStorage.removeItem('wms_catalog_version'); mergeCatalog();
        if (UIManager.currentPage === 'inventory-input') InventoryManager.renderTable();
        if (UIManager.currentPage === 'products') ProductManager.renderTable();
        if (UIManager.currentPage === 'final-report') ReportManager.render();
        if (UIManager.currentPage === 'history') HistoryManager.render();
        UIManager.updateSidebarStats();
      } else {
        // أول مزامنة: السحابة فارغة — ارفع بيانات هذا الجهاز حتى لا تضيع
        const keys = ['wms_products', 'wms_inventory', 'wms_equations', 'wms_approved', 'wms_history'];
        for (const k of keys) {
          const v = this.get(k);
          if (v !== null) await supabaseClient.from('app_data').upsert({ id: k, data: v });
        }
      }
      supabaseClient.channel('public:app_data')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'app_data' }, payload => {
          if (payload.new && payload.new.id) { localStorage.setItem(payload.new.id, JSON.stringify(payload.new.data)); if (payload.new.id === 'wms_products') { localStorage.removeItem('wms_catalog_version'); mergeCatalog(); } }
          else if (payload.eventType === 'DELETE') localStorage.removeItem(payload.old.id);
          
          if (UIManager.currentPage === 'inventory-input') InventoryManager.renderTable();
          if (UIManager.currentPage === 'products') ProductManager.renderTable();
          if (UIManager.currentPage === 'final-report') ReportManager.render();
          if (UIManager.currentPage === 'history') HistoryManager.render();
          UIManager.updateSidebarStats();
        }).subscribe();
      return true;
    } catch (e) { return false; }
  },

  get(key) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null; } catch { return null; } },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      if (supabaseClient && this.canSync) supabaseClient.from('app_data').upsert({ id: key, data: value }).then();
      markAutosaved();
    } catch (e) {}
  },
  remove(key) { localStorage.removeItem(key); if (supabaseClient && this.canSync) supabaseClient.from('app_data').delete().eq('id', key).then(); },

  getProducts()  { return this.get('wms_products')  || []; },
  saveProducts(p){ this.set('wms_products', p); },
  getInventory()  { return this.get('wms_inventory')  || {}; },
  saveInventory(i){ this.set('wms_inventory', i); },
  getEquations()  { return this.get('wms_equations')  || {}; },
  saveEquations(e){ this.set('wms_equations', e); },
  getApproved()  { return this.get('wms_approved')  || {}; },
  saveApproved(a){ this.set('wms_approved', a); },
  getHistory()   { return this.get('wms_history')   || []; },
  saveHistory(h) { this.set('wms_history', h); },
};

// ============================================================
// Auth & Toast & UI Managers
// ============================================================
const AuthManager = {
  async init() {
    const loginModal = document.getElementById('loginModal');
    document.getElementById('loginPassword')?.addEventListener('keypress', e => { if (e.key === 'Enter') this.login(); });
    document.getElementById('loginEmail')?.addEventListener('keypress', e => { if (e.key === 'Enter') document.getElementById('loginPassword')?.focus(); });
    // سبق تسجيل الدخول على هذا الجهاز: لا تُظهر شاشة الدخول، وتحقّق في الخلفية.
    // يسمح هذا بفتح البرنامج بدون إنترنت بالبيانات المحلية.
    const knownUser = localStorage.getItem('wms_logged_in');
    if (!knownUser && loginModal) { loginModal.style.display = 'flex'; loginModal.classList.add('open'); }
    if (!supabaseClient) return;
    try {
      const { data: { session } } = await supabaseClient.auth.getSession();
      if (session) {
        localStorage.setItem('wms_logged_in', session.user.email || '1');
        if (loginModal) loginModal.style.display = 'none';
        ToastManager.info('مزامنة', 'جاري المزامنة مع السحابة...', 2500);
        await StorageManager.initSync();
      } else if (knownUser && navigator.onLine) {
        // الجلسة انتهت والجهاز متصل: اطلب تسجيل الدخول من جديد
        if (loginModal) { loginModal.style.display = 'flex'; loginModal.classList.add('open'); }
      }
    } catch (e) { /* بدون إنترنت: يعمل البرنامج بالبيانات المحلية */ }
  },
  _credentials() {
    const email = (document.getElementById('loginEmail')?.value || '').trim();
    const password = document.getElementById('loginPassword')?.value || '';
    return { email, password };
  },
  async _afterAuth(email, message) {
    localStorage.setItem('wms_logged_in', email);
    document.getElementById('loginModal').style.display = 'none';
    ToastManager.success(message, 'أهلاً بك في النظام');
    await StorageManager.initSync();
  },
  async login() {
    const { email, password } = this._credentials();
    if (!email || !password) { ToastManager.error('خطأ', 'أدخل الإيميل وكلمة السر'); return; }
    if (!supabaseClient) { ToastManager.error('خطأ', 'تعذر الاتصال بالسحابة'); return; }
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error || !data.session) { ToastManager.error('خطأ', 'الإيميل أو كلمة السر غير صحيحة'); return; }
    await this._afterAuth(email, 'تم تسجيل الدخول');
  },
  async signup() {
    const { email, password } = this._credentials();
    if (!email || !password) { ToastManager.error('خطأ', 'أدخل الإيميل وكلمة سر جديدة'); return; }
    if (password.length < 8) { ToastManager.error('خطأ', 'كلمة السر 8 أحرف على الأقل'); return; }
    if (!supabaseClient) { ToastManager.error('خطأ', 'تعذر الاتصال بالسحابة'); return; }
    const { data, error } = await supabaseClient.auth.signUp({ email, password });
    if (error) { ToastManager.error('خطأ', error.message); return; }
    if (data.session) { await this._afterAuth(email, 'تم إنشاء الحساب'); }
    else { ToastManager.info('تم', 'تم إنشاء الحساب — سجّل الدخول الآن'); }
  }
};

const ToastManager = {
  show(title, message = '', type = 'info', duration = 3500) {
    const container = document.getElementById('toastContainer');
    if(!container) return;
    const toast = document.createElement('div'); toast.className = `toast ${type}`;
    toast.innerHTML = `<div class="toast-content"><div class="toast-title">${title}</div>${message ? `<div class="toast-msg">${message}</div>` : ''}</div>`;
    container.appendChild(toast);
    toast._timer = setTimeout(() => { toast.classList.add('removing'); setTimeout(()=>toast.remove(), 260); }, duration);
  },
  success(t, m) { this.show(t, m, 'success'); }, error(t, m) { this.show(t, m, 'error'); }, warning(t, m) { this.show(t, m, 'warning'); }, info(t, m) { this.show(t, m, 'info'); }
};

const UIManager = {
  currentPage: 'inventory-input',
  pageTitles: { 'inventory-input': 'إدخال الجرد', 'final-report': 'التقرير النهائي', 'history': 'سجل الجرد', 'products': 'إدارة المنتجات' },
  init() { this.updateDate(); setInterval(() => this.updateDate(), 60000); this.updateSidebarStats(); },
  navigate(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    const pageEl = document.getElementById(`page-${page}`); if (pageEl) pageEl.classList.add('active');
    const navEl = document.querySelector(`.nav-item[data-page="${page}"]`); if (navEl) navEl.classList.add('active');
    document.getElementById('topbarTitle').textContent = this.pageTitles[page] || '';
    this.currentPage = page;
    if (page === 'inventory-input') InventoryManager.renderTable();
    if (page === 'final-report') ReportManager.render();
    if (page === 'history') HistoryManager.render();
    if (page === 'products') ProductManager.renderTable();
    this.closeSidebar();
  },
  toggleSidebar() { 
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const mainContent = document.getElementById('mainContent');
    if (window.innerWidth >= 769) {
      sidebar.classList.toggle('closed');
      mainContent.classList.toggle('expanded');
    } else {
      sidebar.classList.toggle('open');
      overlay.classList.toggle('open');
    }
  },
  closeSidebar() { 
    if(window.innerWidth < 769) {
      document.getElementById('sidebar').classList.remove('open'); 
      document.getElementById('sidebarOverlay').classList.remove('open'); 
    }
  },
  updateDate() { document.getElementById('currentDate').textContent = new Date().toLocaleDateString('ar-SA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }); },
  updateSidebarStats() { document.getElementById('sidebarProductCount').textContent = StorageManager.getProducts().length; document.getElementById('sidebarHistoryCount').textContent = StorageManager.getHistory().length; },
  closeHistoryModal() { document.getElementById('historyModal').classList.remove('open'); },
  showConfirm(title, message, onConfirm) {
    const backdrop = document.createElement('div'); backdrop.className = 'modal-backdrop open';
    backdrop.innerHTML = `<div class="confirm-modal"><div class="confirm-title">${title}</div><div class="confirm-message">${message}</div><div class="confirm-actions"><button class="btn btn-ghost" id="confirmCancel">إلغاء</button><button class="btn btn-danger" id="confirmOk">تأكيد</button></div></div>`;
    document.body.appendChild(backdrop);
    backdrop.querySelector('#confirmCancel').onclick = () => backdrop.remove();
    backdrop.querySelector('#confirmOk').onclick = () => { backdrop.remove(); onConfirm(); };
  }
};

const NumpadManager = {
  currentProductId: null, equationString: '',
  open(productId) {
    this.currentProductId = productId;
    const eq = StorageManager.getEquations()[productId] || (StorageManager.getInventory()[productId] > 0 ? String(StorageManager.getInventory()[productId]) : '');
    this.equationString = eq; this.updateDisplay(); document.getElementById('numpadModal').classList.add('open');
  },
  close() { document.getElementById('numpadModal').classList.remove('open'); },
  append(char) {
    const isOp = c => ['+', '-', '*', '/'].includes(c);
    if (isOp(char) && (this.equationString === '' || isOp(this.equationString.slice(-1)))) {
        if(this.equationString !== '') this.equationString = this.equationString.slice(0, -1) + char;
    } else this.equationString += char;
    this.updateDisplay();
  },
  backspace() { this.equationString = this.equationString.slice(0, -1); this.updateDisplay(); },
  clear() { this.equationString = ''; this.updateDisplay(); },
  evaluate() {
    try {
      const cleanStr = this.equationString.replace(/[^0-9+\-*/.]/g, '').replace(/[+\-*/]+$/, ''); 
      if (!cleanStr) return 0;
      return Math.max(0, parseFloat(new Function('return ' + cleanStr)().toFixed(2)) || 0);
    } catch { return 0; }
  },
  save() {
    const finalQty = this.evaluate(); const eqs = StorageManager.getEquations();
    if (this.equationString.trim() !== '') eqs[this.currentProductId] = this.equationString; else delete eqs[this.currentProductId];
    StorageManager.saveEquations(eqs); InventoryManager.setQty(this.currentProductId, finalQty);
    InventoryManager.renderTable(); this.close();
  },
  updateDisplay() {
    document.getElementById('numpadDisplayEq').textContent = this.equationString.replace(/\*/g, ' × ').replace(/\//g, ' ÷ ').replace(/\+/g, ' + ').replace(/\-/g, ' - ') || '0';
    document.getElementById('numpadDisplayTotal').textContent = '= ' + this.evaluate();
  }
};

// ============================================================
// Inventory Manager
// ============================================================
// ============================================================
// الآلة الحاسبة: لوحة كتابة الكمية بعمليات + − × ÷
// ============================================================
const Calculator = {
  productId: null, expr: '',
  open(productId) {
    this.productId = productId;
    const p = StorageManager.getProducts().find(x => x.id === productId);
    const loc = InventoryManager.locationFilter;
    const qty = qtyOf(StorageManager.getInventory(), productId, loc);
    const eq = eqEntry(StorageManager.getEquations(), productId)[loc];
    this.expr = (eq && /[+\-*/×÷]/.test(eq.replace(/^-/, ''))) ? eq : (qty > 0 ? String(qty) : '');
    document.getElementById('calcProduct').textContent = p ? p.name : '';
    document.getElementById('calcLoc').innerHTML = 'الكمية في ' + locationLabel(loc) + (p ? ' <span class="code-pill">' + (p.code || 'بدون كود') + '</span> <span class="badge badge-simple">' + productGroup(p) + '</span>' : '');
    document.getElementById('calcBackdrop').classList.add('open');
    this.render();
  },
  close() { document.getElementById('calcBackdrop').classList.remove('open'); this.productId = null; },
  render() {
    document.getElementById('calcExpr').textContent = this.expr || '0';
    document.getElementById('calcTotal').textContent = '= ' + evaluateExpression(this.expr);
  },
  press(key) {
    if (navigator.vibrate) navigator.vibrate(8);
    if (key === 'C') this.expr = '';
    else if (key === 'back') this.expr = this.expr.slice(0, -1);
    else if (key === '=') { const v = evaluateExpression(this.expr); this.expr = v > 0 ? String(v) : ''; }
    else if ('+-×÷'.includes(key)) {
      if (!this.expr) this.expr = '0';
      if (/[+\-×÷]$/.test(this.expr)) this.expr = this.expr.slice(0, -1);
      this.expr += key;
    } else if (key === '.') {
      const seg = this.expr.split(/[+\-×÷]/).pop();
      if (!seg.includes('.')) this.expr += (seg === '' ? '0.' : '.');
    } else {
      this.expr = (this.expr === '0') ? key : this.expr + key;
    }
    this.render();
  },
  save() {
    if (!this.productId) return;
    InventoryManager.setQty(this.productId, this.expr);
    const input = document.getElementById('qty_' + this.productId);
    if (input) input.value = qtyOf(StorageManager.getInventory(), this.productId, InventoryManager.locationFilter);
  },
  saveAndClose() { this.save(); this.close(); },
  quick(action) {
    if (navigator.vibrate) navigator.vibrate(8);
    const current = evaluateExpression(this.expr);
    if (action === 'x12') this.expr = current > 0 ? String(current) + '×12' : '12';
    else this.expr = (this.expr ? this.expr + '+' : '') + action;
    this.render();
  },
  saveAndNext() {
    const currentId = this.productId;
    this.save();
    const inputs = Array.from(document.querySelectorAll('.qty-input'));
    const idx = inputs.findIndex(el => el.id === 'qty_' + currentId);
    const next = inputs[idx + 1];
    if (next) {
      const nextId = next.id.replace('qty_', '');
      next.scrollIntoView({ block: 'center', behavior: 'smooth' });
      this.open(nextId);
    } else {
      this.close();
      ToastManager.success('خلصت القائمة', 'ده آخر منتج في العرض الحالي');
    }
  }
};

const InventoryManager = {
  sortCol: '', sortAsc: true, locationFilter: 'shop', groupFilter: 'all',
  setGroupFilter(g) { this.groupFilter = g; this.renderTable(); },
  getFilteredProducts() {
    const loc = this.getLocationFilteredProducts();
    return this.groupFilter === 'all' ? loc : loc.filter(p => productGroup(p) === this.groupFilter);
  },
  setLocationFilter(loc) {
    this.locationFilter = (loc === 'warehouse') ? 'warehouse' : 'shop';
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.toggle('active', b.dataset.loc === this.locationFilter));
    this.renderTable();
  },
  getLocationFilteredProducts() {
    // كل المنتجات موجودة في المحل والمستودع معاً، والكمية منفصلة لكل مكان
    return StorageManager.getProducts().map(normalizeProduct);
  },
  updateProgress(products, inventory) {
    const total = products.length;
    const counted = products.filter(p => qtyOf(inventory, p.id, this.locationFilter) > 0).length;
    const remaining = total - counted;
    const pct = total ? Math.round((counted / total) * 100) : 0;
    const textEl = document.getElementById('progressText');
    const fillEl = document.getElementById('progressFill');
    if (textEl) {
      let label = 'تم عدّ ' + counted + ' من ' + total + ' منتج • باقي ' + remaining;
      label += ' — ' + locationLabel(this.locationFilter);
      textEl.textContent = label;
    }
    if (fillEl) fillEl.style.width = pct + '%';
  },
  toggleSort(col) {
    if (this.sortCol === col) this.sortAsc = !this.sortAsc; else { this.sortCol = col; this.sortAsc = true; }
    this.renderTable();
  },
  renderTable() {
    const inventory = StorageManager.getInventory();
    const tbody = document.getElementById('inventoryTableBody');
    const empty = document.getElementById('inventoryEmpty');
    const searchTerm = (document.getElementById('inventorySearch')?.value || '').toLowerCase();

    const locProducts = this.getLocationFilteredProducts();
    renderGroupChips('inventoryGroupChips', locProducts, this.groupFilter, 'InventoryManager.setGroupFilter');
    let products = this.groupFilter === 'all' ? locProducts : locProducts.filter(p => productGroup(p) === this.groupFilter);
    this.updateProgress(products, inventory);

    if (searchTerm) products = products.filter(p => p.name.toLowerCase().includes(searchTerm) || p.code.toLowerCase().includes(searchTerm));

    if (this.sortCol) {
      products.sort((a, b) => {
        let valA, valB;
        if (this.sortCol === 'code') { valA = a.code.toLowerCase(); valB = b.code.toLowerCase(); }
        else if (this.sortCol === 'name') { valA = a.name.toLowerCase(); valB = b.name.toLowerCase(); }
        else if (this.sortCol === 'qty') { valA = qtyOf(inventory, a.id, this.locationFilter); valB = qtyOf(inventory, b.id, this.locationFilter); }
        if (valA < valB) return this.sortAsc ? -1 : 1;
        if (valA > valB) return this.sortAsc ? 1 : -1;
        return 0;
      });
    }

    ['code', 'name', 'qty'].forEach(col => {
      const icon = document.getElementById(`invSort_${col}`);
      if (icon) icon.textContent = this.sortCol === col ? (this.sortAsc ? '🔼' : '🔽') : '';
    });

    tbody.innerHTML = '';
    if (!products.length) { if (empty) empty.style.display = 'flex'; return; }
    if (empty) empty.style.display = 'none';

    products.forEach(p => {
      const qty = qtyOf(inventory, p.id, this.locationFilter);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${p.name}</strong><span class="code-pill">${p.code || 'بدون كود'}</span></td>
        <td><span class="badge badge-simple">${productGroup(p)}</span></td>
        <td><span class="badge ${p.type === 'composite' ? 'badge-composite' : 'badge-simple'}">${p.type === 'composite' ? 'مركب' : 'مفرد'}</span></td>
        <td>
          <div class="qty-control">
            <button type="button" class="qty-btn minus" aria-label="إنقاص الكمية" onclick="InventoryManager.changeQty('${p.id}', -1)">−</button>
            <input type="text" readonly class="qty-input" id="qty_${p.id}" value="${qty}" onclick="Calculator.open('${p.id}')" aria-label="كمية ${p.name} — دوس لفتح الآلة الحاسبة" />
            <button type="button" class="qty-btn plus" aria-label="زيادة الكمية" onclick="InventoryManager.changeQty('${p.id}', 1)">+</button>
          </div>
        </td>
        <td><button type="button" class="btn btn-outline btn-sm" style="color:var(--danger);border-color:var(--danger-bg)" onclick="ProductManager.deleteProduct('${p.id}')">حذف</button></td>`;
      tbody.appendChild(tr);
    });
  },
  changeQty(productId, delta) {
    const loc = this.locationFilter;
    const inv = StorageManager.getInventory(), eqs = StorageManager.getEquations();
    const entry = qtyEntry(inv, productId), eqE = eqEntry(eqs, productId);
    const current = entry[loc] || 0; const newVal = Math.max(0, current + delta);
    let eq = eqE[loc] || (current > 0 ? String(current) : '');
    if (delta > 0) eq = eq ? eq + '+' + delta : String(delta);
    else if (delta < 0) { if (!eq) eq = String(current); eq += '-' + Math.abs(delta); }
    eqE[loc] = eq; entry[loc] = newVal;
    eqs[productId] = eqE; inv[productId] = entry;
    StorageManager.saveEquations(eqs); StorageManager.saveInventory(inv);
    const input = document.getElementById(`qty_${productId}`); if (input) input.value = newVal;
    this.updateProgress(this.getFilteredProducts(), inv);
  },
  setQty(productId, value) {
    const loc = this.locationFilter;
    const expr = String(value).trim();
    const val = evaluateExpression(expr);
    const inv = StorageManager.getInventory(), eqs = StorageManager.getEquations();
    const entry = qtyEntry(inv, productId), eqE = eqEntry(eqs, productId);
    entry[loc] = val;
    eqE[loc] = /[+\-*/×÷]/.test(expr.replace(/^-/, '')) ? expr : (val > 0 ? String(val) : '');
    inv[productId] = entry; eqs[productId] = eqE;
    StorageManager.saveInventory(inv); StorageManager.saveEquations(eqs);
    const input = document.getElementById(`qty_${productId}`); if (input && document.activeElement !== input) input.value = val;
    this.updateProgress(this.getFilteredProducts(), inv);
  },
  focusNextQty(currentId) {
    const inputs = Array.from(document.querySelectorAll('.qty-input'));
    const idx = inputs.findIndex(el => el.id === `qty_${currentId}`);
    const next = inputs[idx + 1];
    if (next) { next.focus(); next.select(); next.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    else if (inputs[idx]) inputs[idx].blur();
  },
  syncProducts() { if (UIManager.currentPage === 'inventory-input') this.renderTable(); },
  resetDraft() {
    UIManager.showConfirm('تصفير الجرد', 'هل أنت متأكد من تصفير جميع كميات الجرد الحالية في الشاشة؟', () => {
      StorageManager.saveInventory({}); StorageManager.saveEquations({});
      this.renderTable(); ToastManager.success('تم التصفير', 'تم تصفير مسودة الجرد بنجاح');
    });
  },
  approveInventory() {
    const products = StorageManager.getProducts();
    if (!products.length) return ToastManager.warning('تنبيه', 'يرجى إضافة منتجات أولاً');
    document.getElementById('approveName').value = `جرد يوم ${new Date().toLocaleDateString('ar-SA')}`;
    document.getElementById('approveNotes').value = ''; document.getElementById('approveModal').classList.add('open');
  },
  confirmApprove() {
    const products = StorageManager.getProducts(), inventory = StorageManager.getInventory(), name = document.getElementById('approveName').value.trim() || 'جرد بدون اسم', snapshot = { items: {} };
    products.forEach(p => { snapshot.items[p.id] = qtyEntry(inventory, p.id); });
    StorageManager.saveApproved(snapshot.items);

    const history = StorageManager.getHistory();
    history.unshift({
      id: 'inv_' + Date.now(), name: name, notes: document.getElementById('approveNotes').value.trim(),
      date: new Date().toISOString(), productCount: products.length, items: { ...snapshot.items },
      products: products.map(p => ({ id: p.id, code: p.code, name: p.name, type: p.type, components: p.components || [], location: normalizeLocation(p.location), expiry: p.expiry || '', batch: p.batch || '' }))
    });
    StorageManager.saveHistory(history);
    document.getElementById('approveModal').classList.remove('open'); UIManager.updateSidebarStats(); ToastManager.success('تم الاعتماد', `تم اعتماد "${name}" بنجاح.`);
  }
};

// ============================================================
// Report Manager
// ============================================================
const ReportManager = {
  sortCol: '', sortAsc: true,
  toggleSort(col) {
    if (this.sortCol === col) this.sortAsc = !this.sortAsc; else { this.sortCol = col; this.sortAsc = true; }
    this.render();
  },
  getReportData(source) {
    const approved = source || StorageManager.getApproved(), products = StorageManager.getProducts(), insidePackages = {};
    products.forEach(p => {
      if (p.type === 'composite' && p.components) {
        const pkg = qtyEntry(approved, p.id);
        p.components.forEach(c => {
          const e = insidePackages[c.productId] || { shop: 0, warehouse: 0 };
          e.shop += c.qty * pkg.shop; e.warehouse += c.qty * pkg.warehouse;
          insidePackages[c.productId] = e;
        });
      }
    });
    return products.filter(p => p.type === 'simple').map(p => {
      const d = qtyEntry(approved, p.id), ip = insidePackages[p.id] || { shop: 0, warehouse: 0 };
      return {
        code: p.code, name: p.name, type: 'مفرد', group: productGroup(p), expiry: p.expiry || '', batch: p.batch || '',
        shop: d.shop, warehouse: d.warehouse, inPkg: ip.shop + ip.warehouse,
        shopTotal: d.shop + ip.shop, warehouseTotal: d.warehouse + ip.warehouse,
        total: d.shop + d.warehouse + ip.shop + ip.warehouse
      };
    });
  },
  render() {
    let reportData = this.getReportData();
    const tbody = document.getElementById('reportTableBody'), empty = document.getElementById('reportEmpty'), statsRow = document.getElementById('reportStats');
    const locStatsEl = document.getElementById('reportLocationStats');
    tbody.innerHTML = ''; statsRow.innerHTML = ''; if (locStatsEl) locStatsEl.innerHTML = '';
    if (!reportData.length) { if (empty) empty.style.display = 'flex'; return; }
    if (empty) empty.style.display = 'none';

    if (this.sortCol) {
      reportData.sort((a, b) => {
        let valA = a[this.sortCol], valB = b[this.sortCol];
        if (typeof valA === 'string') { valA = valA.toLowerCase(); valB = valB.toLowerCase(); }
        if (valA < valB) return this.sortAsc ? -1 : 1;
        if (valA > valB) return this.sortAsc ? 1 : -1;
        return 0;
      });
    }

    ['code', 'name', 'shop', 'warehouse', 'inPkg', 'total'].forEach(col => {
      const icon = document.getElementById(`repSort_${col}`);
      if (icon) icon.textContent = this.sortCol === col ? (this.sortAsc ? '🔼' : '🔽') : '';
    });

    let totalItems = 0, totalQty = 0, shopQty = 0, warehouseQty = 0;
    reportData.forEach(d => {
      totalItems++; totalQty += d.total; shopQty += d.shopTotal; warehouseQty += d.warehouseTotal;
      const tr = document.createElement('tr');
      const expCell = expiryBadge(d) + (d.batch ? `<div class="muted-small">دفعة: ${d.batch}</div>` : '');
      tr.innerHTML = `<td><span class="code-cell">${d.code}</span></td><td><strong>${d.name}</strong></td><td>${d.shop}</td><td>${d.warehouse}</td><td class="in-packages">${d.inPkg > 0 ? d.inPkg : '—'}</td><td><span class="total-highlight">${d.total}</span></td><td>${expCell}</td>`;
      tbody.appendChild(tr);
    });

    const locStats = document.getElementById('reportLocationStats');
    if (locStats) {
      locStats.innerHTML = `
      <div class="stat-card"><div class="stat-card-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l1.5-5h15L21 9M3 9h18M3 9v11a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V9M9 21v-6h6v6"/></svg></div>
      <div class="stat-card-info"><div class="stat-card-value">${shopQty}</div><div class="stat-card-label">إجمالي المحل (قطع)</div></div></div>
      <div class="stat-card"><div class="stat-card-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg></div>
      <div class="stat-card-info"><div class="stat-card-value">${warehouseQty}</div><div class="stat-card-label">إجمالي المستودع (قطع)</div></div></div>
      <div class="stat-card"><div class="stat-card-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg></div>
      <div class="stat-card-info"><div class="stat-card-value">${totalQty}</div><div class="stat-card-label">الإجمالي العام (قطع)</div></div></div>
    `;
    }

    statsRow.innerHTML = `
      <div class="stat-card"><div class="stat-card-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg></div>
      <div class="stat-card-info"><div class="stat-card-value">${totalItems}</div><div class="stat-card-label">إجمالي المنتجات</div></div></div>
      <div class="stat-card"><div class="stat-card-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg></div>
      <div class="stat-card-info"><div class="stat-card-value">${totalQty}</div><div class="stat-card-label">إجمالي الكميات (القطع)</div></div></div>
    `;
  }
};

// ============================================================
// History & Product Managers
// ============================================================
const HistoryManager = {
  render() {
    const history = StorageManager.getHistory(), grid = document.getElementById('historyGrid'), empty = document.getElementById('historyEmpty');
    grid.innerHTML = '';
    if (!history.length) { if (empty) empty.style.display = 'block'; return; }
    if (empty) empty.style.display = 'none';

    history.forEach(entry => {
      const d = new Date(entry.date), totalQty = Object.keys(entry.items || {}).reduce((a, id) => a + qtyOf(entry.items, id, 'all'), 0);
      const card = document.createElement('div'); card.className = 'history-card';
      card.innerHTML = `
        <div class="history-card-header"><div><div class="history-card-date">${entry.name || 'جرد معتمد'}</div><div class="history-card-time">${d.toLocaleDateString('ar-SA')} - ${d.toLocaleTimeString('ar-SA', {hour:'2-digit',minute:'2-digit'})}</div></div><span class="badge badge-success">مكتمل</span></div>
        <div class="history-card-body"><div class="history-stat"><div class="history-stat-value">${entry.productCount || 0}</div><div class="history-stat-label">منتج</div></div><div class="history-stat"><div class="history-stat-value">${totalQty}</div><div class="history-stat-label">إجمالي المدخلات</div></div></div>
        <div class="history-card-actions"><button class="btn btn-outline btn-sm" onclick="HistoryManager.viewEntry('${entry.id}')">عرض</button><button class="btn btn-outline btn-sm" onclick="PdfReport.shareHistory('${entry.id}', this)">PDF واتساب</button><button class="btn btn-outline btn-sm" style="color:var(--danger);border-color:var(--danger-bg)" onclick="HistoryManager.deleteEntry('${entry.id}')">حذف</button></div>`;
      grid.appendChild(card);
    });
  },
  viewEntry(id) {
    const history = StorageManager.getHistory(), entry = history.find(h => h.id === id); if (!entry) return;
    const insidePackages = {};
    (entry.products || []).forEach(p => {
      if (p.type === 'composite' && p.components) {
        const packageQty = qtyOf(entry.items, p.id, 'all');
        p.components.forEach(c => { insidePackages[c.productId] = (insidePackages[c.productId] || 0) + (c.qty * packageQty); });
      }
    });
    const rows = (entry.products || []).filter(p => p.type === 'simple').map(p => {
      const e = qtyEntry(entry.items, p.id), inPkg = insidePackages[p.id] || 0;
      return `<tr><td><span class="code-cell">${p.code}</span></td><td>${p.name}</td><td>${e.shop}</td><td>${e.warehouse}</td><td class="in-packages">${inPkg > 0 ? inPkg : '—'}</td><td><span class="total-highlight">${e.shop + e.warehouse + inPkg}</span></td></tr>`;
    }).join('');

    document.getElementById('historyModalTitle').textContent = entry.name || 'تفاصيل الجرد';
    document.getElementById('historyModalBody').innerHTML = `
      ${entry.notes ? `<div style="background: var(--surface-alt); padding: 15px; border-radius: var(--radius-sm); margin-bottom: 20px; font-size: 0.9rem; color: var(--text-secondary); border-right: 3px solid var(--primary);"><strong>الملاحظات:</strong><br>${entry.notes.replace(/\n/g, '<br>')}</div>` : ''}
      <div class="table-wrapper"><table class="data-table"><thead><tr><th>الكود</th><th>الاسم</th><th>المحل</th><th>المستودع</th><th>بالبكجات</th><th>الإجمالي</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    document.getElementById('historyModal').classList.add('open');
  },
  deleteEntry(id) { UIManager.showConfirm('حذف السجل', 'هل تريد حذف هذا السجل؟', () => { StorageManager.saveHistory(StorageManager.getHistory().filter(h => h.id !== id)); this.render(); UIManager.updateSidebarStats(); }); }
};

const ProductManager = {
  editingId: null, componentCount: 0, groupFilter: 'all',
  setGroupFilter(g) { this.groupFilter = g; this.renderTable(); },
  renderTable() {
    const allProducts = StorageManager.getProducts(), tbody = document.getElementById('productsTableBody'), empty = document.getElementById('productsEmpty');
    renderGroupChips('productsGroupChips', allProducts, this.groupFilter, 'ProductManager.setGroupFilter');
    const products = this.groupFilter === 'all' ? allProducts : allProducts.filter(p => productGroup(p) === this.groupFilter);
    tbody.innerHTML = '';
    if (!products.length) { if(empty) empty.style.display = 'flex'; return; }
    if(empty) empty.style.display = 'none';
    products.forEach(p => {
      let componentsHTML = '—';
      if (p.type === 'composite' && p.components) componentsHTML = p.components.map(c => `<span class="badge badge-muted" style="margin:1px">${allProducts.find(x => x.id === c.productId)?.name || c.productId} × ${c.qty}</span>`).join('');
      const tr = document.createElement('tr');
      const expCell = expiryBadge(p) + (p.batch ? `<div class="muted-small">دفعة: ${p.batch}</div>` : '');
      tr.innerHTML = `<td><strong>${p.name}</strong><span class="code-pill">${p.code || 'بدون كود'}</span></td><td><span class="badge badge-simple">${productGroup(p)}</span></td><td><span class="badge ${p.type === 'composite' ? 'badge-composite' : 'badge-simple'}">${p.type === 'composite' ? 'مركب' : 'مفرد'}</span></td><td style="max-width:220px;white-space:normal">${componentsHTML}</td><td>${expCell}</td><td><div class="action-btns"><button class="btn btn-outline btn-sm btn-icon" onclick="ProductManager.openModal('${p.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button><button class="btn btn-outline btn-sm" style="color:var(--danger);border-color:var(--danger-bg)" onclick="ProductManager.deleteProduct('${p.id}')">حذف <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg></button></div></td>`;
      tbody.appendChild(tr);
    });
    UIManager.updateSidebarStats();
  },
  openModal(id) {
    this.editingId = id || null; this.componentCount = 0;
    document.getElementById('productCode').value = ''; document.getElementById('productName').value = ''; document.getElementById('productGroup').value = ''; document.getElementById('productExpiry').value = ''; document.getElementById('productBatch').value = ''; document.getElementById('editProductId').value = ''; document.getElementById('componentsList').innerHTML = ''; document.querySelectorAll('input[name="productType"]').forEach(r => r.checked = r.value === 'simple'); document.getElementById('componentsSection').style.display = 'none';
    if (id) {
      const p = StorageManager.getProducts().find(x => x.id === id);
      if (p) {
        document.getElementById('productCode').value = p.code; document.getElementById('productName').value = p.name; document.getElementById('productGroup').value = p.group || ''; document.getElementById('productExpiry').value = p.expiry || ''; document.getElementById('productBatch').value = p.batch || ''; document.getElementById('editProductId').value = p.id; document.querySelectorAll('input[name="productType"]').forEach(r => r.checked = r.value === p.type);
        if (p.type === 'composite') { document.getElementById('componentsSection').style.display = ''; (p.components || []).forEach(c => this.addComponent(c.productId, c.qty, id)); }
      }
    }
    document.getElementById('productModal').classList.add('open');
  },
  closeModal() { document.getElementById('productModal').classList.remove('open'); },
  onTypeChange() { document.getElementById('componentsSection').style.display = document.querySelector('input[name="productType"]:checked').value === 'composite' ? '' : 'none'; },
  addComponent(selectedProductId = '', qty = 1, excludeId = null) {
    const products = StorageManager.getProducts().filter(p => p.type === 'simple' && p.id !== excludeId), row = document.createElement('div'); row.className = 'component-row';
    const options = products.map(p => `<option value="${p.id}" ${p.id === selectedProductId ? 'selected' : ''}>${p.name} (${p.code})</option>`).join('');
    row.innerHTML = `<select class="form-select" data-role="comp-product"><option value="">-- اختر منتجاً --</option>${options}</select><input type="number" class="component-qty" data-role="comp-qty" min="1" value="${qty}" /><button class="remove-component" onclick="this.closest('.component-row').remove()" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>`;
    document.getElementById('componentsList').appendChild(row);
  },
  saveProduct() {
    const code = document.getElementById('productCode').value.trim(), name = document.getElementById('productName').value.trim(), type = document.querySelector('input[name="productType"]:checked').value, editId = document.getElementById('editProductId').value;
    const location = 'shop'; // كل المنتجات موجودة في المحل والمستودع، والكمية منفصلة لكل مكان
    const expiry = document.getElementById('productExpiry').value || '';
    const batch = document.getElementById('productBatch').value.trim();
    const group = document.getElementById('productGroup').value || '';
    if (expiry && isNaN(new Date(expiry + 'T00:00:00').getTime())) return ToastManager.error('تاريخ غير صحيح', 'يرجى إدخال تاريخ صلاحية صحيح أو تركه فارغاً');
    if (!code || !name) return ToastManager.error('بيانات ناقصة', 'يرجى ملء جميع الحقول المطلوبة');
    const products = StorageManager.getProducts();
    if (products.find(p => p.code === code && p.id !== editId)) return ToastManager.error('كود مكرر', 'كود المنتج موجود مسبقاً');
    let components = [];
    if (type === 'composite') {
      const rows = document.querySelectorAll('#componentsList .component-row');
      for (const row of rows) {
        const productId = row.querySelector('[data-role="comp-product"]').value, qty = parseInt(row.querySelector('[data-role="comp-qty"]').value) || 0;
        if (!productId || qty < 1) return ToastManager.warning('خطأ بالمكونات', 'يرجى التأكد من اختيار المكون والكمية');
        components.push({ productId, qty });
      }
      if (!components.length) return ToastManager.warning('منتج مركب', 'يجب إضافة مكون واحد على الأقل');
    }
    if (editId) { const idx = products.findIndex(p => p.id === editId); if (idx !== -1) products[idx] = { ...products[idx], code, name, type, components, location, expiry, batch, group }; }
    else products.push({ id: 'p_' + Date.now(), code, name, type, components, location, expiry, batch, group, createdAt: new Date().toISOString() });
    StorageManager.saveProducts(products); this.closeModal(); this.renderTable(); InventoryManager.syncProducts(); UIManager.updateSidebarStats(); ToastManager.success('تم الحفظ', `تم حفظ المنتج "${name}"`);
  },
  deleteProduct(id) {
    const product = StorageManager.getProducts().find(x => x.id === id);
    UIManager.showConfirm('حذف المنتج', `هل أنت متأكد من حذف «${product ? product.name : ''}»؟`, () => {
      StorageManager.saveProducts(StorageManager.getProducts().filter(x => x.id !== id));
      const inv = StorageManager.getInventory(), eqs = StorageManager.getEquations();
      delete inv[id]; delete eqs[id];
      StorageManager.saveInventory(inv); StorageManager.saveEquations(eqs);
      this.renderTable(); InventoryManager.renderTable(); UIManager.updateSidebarStats();
    });
  }
};

// ============================================================
// تقرير PDF بالشعار، يُشارك مباشرة على واتساب من الآيفون
// ============================================================
const PdfReport = {
  libsLoaded: false,
  loadLibs() {
    if (this.libsLoaded) return Promise.resolve();
    const load = src => new Promise((res, rej) => { const el = document.createElement('script'); el.src = src; el.onload = res; el.onerror = rej; document.head.appendChild(el); });
    return load('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js')
      .then(() => load('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'))
      .then(() => { this.libsLoaded = true; });
  },
  esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); },
  buildHTML(title, subtitle, data) {
    const counted = data.filter(d => d.total > 0);
    const shopTotal = counted.reduce((a, d) => a + d.shopTotal, 0);
    const whTotal = counted.reduce((a, d) => a + d.warehouseTotal, 0);
    const grand = shopTotal + whTotal;
    const groups = PRODUCT_GROUPS.map(g => ({ name: g, rows: counted.filter(d => d.group === g) })).filter(g => g.rows.length);
    const th = 'padding:9px 10px;background:#1B1206;color:#F3E3BC;font-size:13px;font-weight:800;text-align:right;border:1px solid #E7DCC4;';
    const td = 'padding:8px 10px;font-size:13.5px;border:1px solid #EDE3CC;color:#241A0C;';
    const tdC = td + 'text-align:center;font-weight:700;';
    let tables = '';
    groups.forEach(g => {
      const sub = g.rows.reduce((a, d) => a + d.total, 0);
      tables += `<div style="margin-top:20px;">
        <div style="background:#FAF3E3;border:1px solid #E7DCC4;border-bottom:none;border-radius:10px 10px 0 0;padding:9px 14px;font-weight:800;color:#96701F;font-size:15px;">${g.name} <span style="color:#A08D68;font-size:12.5px;">(${g.rows.length} منتج)</span></div>
        <table style="width:100%;border-collapse:collapse;">
          <thead><tr><th style="${th}width:15%;">الكود</th><th style="${th}">المنتج</th><th style="${th}width:11%;text-align:center;">المحل</th><th style="${th}width:12%;text-align:center;">المستودع</th><th style="${th}width:15%;text-align:center;">داخل المجموعات</th><th style="${th}width:12%;text-align:center;">الإجمالي</th></tr></thead>
          <tbody>
          ${g.rows.map((d, i) => `<tr style="background:${i % 2 ? '#FDF9F0' : '#FFFFFF'};"><td style="${td}font-family:monospace;font-size:12px;">${this.esc(d.code)}</td><td style="${td}font-weight:700;">${this.esc(d.name)}</td><td style="${tdC}">${d.shop || '—'}</td><td style="${tdC}">${d.warehouse || '—'}</td><td style="${tdC}">${d.inPkg || '—'}</td><td style="${tdC}color:#96701F;font-size:15px;">${d.total}</td></tr>`).join('')}
          <tr style="background:#FAF3E3;"><td colspan="5" style="${td}font-weight:800;color:#96701F;">إجمالي ${g.name}</td><td style="${tdC}color:#96701F;font-size:15px;">${sub}</td></tr>
          </tbody>
        </table>
      </div>`;
    });
    const box = (label, value) => `<div style="flex:1;background:#FFFFFF;border:1.5px solid #E7DCC4;border-radius:12px;padding:14px;text-align:center;"><div style="font-size:24px;font-weight:900;color:#1B1206;">${value}</div><div style="font-size:12.5px;color:#6E5F45;font-weight:700;margin-top:2px;">${label}</div></div>`;
    return `<div dir="rtl" style="width:794px;padding:36px 40px;background:#FAF7F0;font-family:'Cairo',Tahoma,Arial,sans-serif;box-sizing:border-box;">
      <div style="text-align:center;border-bottom:3px solid #E0B15F;padding-bottom:18px;">
        <img src="logo.png" style="height:104px;" />
        <div style="font-size:25px;font-weight:900;color:#1B1206;margin-top:10px;">${this.esc(title)}</div>
        <div style="font-size:14px;color:#6E5F45;font-weight:700;margin-top:4px;">${this.esc(subtitle)}</div>
      </div>
      <div style="display:flex;gap:12px;margin-top:20px;">
        ${box('إجمالي المحل (قطع)', shopTotal)}
        ${box('إجمالي المستودع (قطع)', whTotal)}
        ${box('الإجمالي العام (قطع)', grand)}
        ${box('منتجات معدودة', counted.length)}
      </div>
      ${tables || '<div style="text-align:center;padding:40px;color:#A08D68;font-weight:700;">لا توجد كميات معدودة بعد</div>'}
      <div style="margin-top:26px;padding-top:14px;border-top:1px solid #E7DCC4;display:flex;justify-content:space-between;font-size:12px;color:#A08D68;font-weight:700;">
        <span>الجسار للعطور — نظام المخازن والجرد</span>
        <span>${new Date().toLocaleString('ar-SA')}</span>
      </div>
    </div>`;
  },
  async generate(title, subtitle, data, btn) {
    const oldText = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'جاري تجهيز PDF...'; }
    try {
      await this.loadLibs();
      const holder = document.createElement('div');
      holder.style.cssText = 'position:fixed;top:0;right:-10000px;z-index:-1;';
      holder.innerHTML = this.buildHTML(title, subtitle, data);
      document.body.appendChild(holder);
      await new Promise(r => setTimeout(r, 350));
      const canvas = await html2canvas(holder.firstElementChild, { scale: 2, backgroundColor: '#FAF7F0', useCORS: true });
      document.body.removeChild(holder);
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      const pageW = 210, pageH = 297;
      const imgH = canvas.height * pageW / canvas.width;
      let remaining = imgH, position = 0, first = true;
      const imgData = canvas.toDataURL('image/jpeg', 0.92);
      while (remaining > 0) {
        if (!first) pdf.addPage();
        pdf.addImage(imgData, 'JPEG', 0, position, pageW, imgH);
        remaining -= pageH; position -= pageH; first = false;
      }
      const blob = pdf.output('blob');
      const file = new File([blob], 'aljassar-inventory-report.pdf', { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: title, text: title + ' — الجسار للعطور' });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = 'aljassar-inventory-report.pdf';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        ToastManager.success('تم إنشاء التقرير', 'تم تنزيل ملف PDF، شاركه على واتساب من ملفاتك');
      }
    } catch (e) {
      if (e && e.name !== 'AbortError') ToastManager.error('تعذر إنشاء PDF', 'تأكد من الاتصال بالإنترنت وحاول مرة أخرى');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = oldText; }
    }
  },
  shareApproved(btn) {
    const data = ReportManager.getReportData();
    if (!data.some(d => d.total > 0)) return ToastManager.warning('لا يوجد جرد معتمد', 'اعتمد الجرد أولاً أو استخدم تقرير المسودة');
    this.generate('تقرير الجرد المعتمد', 'المخزون الفعلي — المحل والمستودع', data, btn);
  },
  shareDraft(btn) {
    const data = ReportManager.getReportData(StorageManager.getInventory());
    if (!data.some(d => d.total > 0)) return ToastManager.warning('المسودة فارغة', 'ابدأ العد أولاً ثم أنشئ التقرير');
    this.generate('تقرير مسودة الجرد', 'كميات الجرد الحالي قبل الاعتماد — المحل والمستودع', data, btn);
  },
  shareHistory(id, btn) {
    const entry = StorageManager.getHistory().find(h => h.id === id); if (!entry) return;
    const data = ReportManager.getReportData(entry.items || {});
    this.generate(entry.name || 'تقرير جرد', new Date(entry.date).toLocaleDateString('ar-SA') + ' — المحل والمستودع', data, btn);
  }
};

const CSVManager = {
  buildCSV(rows) { return rows.map(row => row.map(cell => { const s = String(cell == null ? '' : cell); return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n'); },
  download(rows, filename) { const BOM = '\uFEFF'; const blob = new Blob([BOM + this.buildCSV(rows)], { type: 'text/csv;charset=utf-8;' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url); },
  parseCSV(text) { if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1); const rows = []; const lines = text.split(/\r?\n/); for (const line of lines) { if (!line.trim()) continue; const cols = []; let inQuote = false, cell = ''; for (let i = 0; i < line.length; i++) { const ch = line[i]; if (ch === '"') { if (inQuote && line[i + 1] === '"') { cell += '"'; i++; } else inQuote = !inQuote; } else if (ch === ',' && !inQuote) { cols.push(cell.trim()); cell = ''; } else cell += ch; } cols.push(cell.trim()); rows.push(cols); } return rows; },
  exportProducts() {
    const products = StorageManager.getProducts(); if (!products.length) return ToastManager.warning('تنبيه', 'لا يوجد شيء للتصدير');
    const rows = [['كود المنتج', 'اسم المنتج', 'نوع المنتج', 'مكونات', 'عدد المكونات', 'المكان', 'تاريخ الصلاحية', 'الدفعة']];
    products.forEach(p => {
      const loc = locationLabel(p.location), exp = p.expiry || '', bat = p.batch || '';
      if (p.type === 'simple') rows.push([p.code, p.name, 'مفرد', '', '', loc, exp, bat]);
      else {
        if (p.components && p.components.length > 0) {
          p.components.forEach((c, index) => { const compCode = products.find(x => x.id === c.productId)?.code || c.productId; rows.push(index === 0 ? [p.code, p.name, 'مركب', compCode, c.qty, loc, exp, bat] : ['', '', '', compCode, c.qty, '', '', '']); });
        } else rows.push([p.code, p.name, 'مركب', '', '', loc, exp, bat]);
      }
    });
    this.download(rows, 'المنتجات.csv');
  },
  importProducts() { document.getElementById('csvProductImportInput').click(); },
  handleProductImport(event) {
    const file = event.target.files[0]; if (!file) return; const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const rows = this.parseCSV(e.target.result); if (rows.length < 2) return ToastManager.error('خطأ', 'الملف فارغ');
        const header = rows[0].map(h => (h || '').trim());
        const locIdx = header.indexOf('المكان') >= 0 ? header.indexOf('المكان') : 5;
        const expIdx = header.indexOf('تاريخ الصلاحية') >= 0 ? header.indexOf('تاريخ الصلاحية') : 6;
        const batIdx = header.indexOf('الدفعة') >= 0 ? header.indexOf('الدفعة') : 7;
        let products = StorageManager.getProducts(), currentComposite = null, addedCount = 0;
        rows.slice(1).forEach(row => {
          const code = row[0]?.trim(), name = row[1]?.trim(), typeStr = row[2]?.trim(), compCode = row[3]?.trim(), compQty = parseInt(row[4]) || 1;
          const locVal = (row[locIdx] || '').trim();
          const location = locVal === 'المستودع' || locVal === 'warehouse' ? 'warehouse' : 'shop';
          const expiry = (row[expIdx] || '').trim(), batch = (row[batIdx] || '').trim();
          if (code) {
            if (products.find(p => p.code === code)) { currentComposite = null; return; }
            const isComposite = typeStr === 'مركب', newP = { id: 'p_' + Date.now() + Math.random().toString(36).slice(2, 6), code, name, type: isComposite ? 'composite' : 'simple', components: [], location, expiry, batch, createdAt: new Date().toISOString() };
            if (isComposite && compCode) newP.components.push({ tempCode: compCode, qty: compQty });
            products.push(newP); addedCount++; currentComposite = isComposite ? newP : null;
          } else if (compCode && currentComposite) currentComposite.components.push({ tempCode: compCode, qty: compQty });
        });
        products.forEach(p => { if (p.type === 'composite' && p.components) { p.components = p.components.map(c => c.tempCode ? { productId: products.find(x => x.code === c.tempCode)?.id, qty: c.qty } : c).filter(c => c.productId); } });
        StorageManager.saveProducts(products); ProductManager.renderTable(); UIManager.updateSidebarStats(); ToastManager.success('اكتمل', `تم استيراد ${addedCount} منتج`);
      } catch { ToastManager.error('خطأ', 'فشل قراءة الملف'); }
    }; reader.readAsText(file, 'UTF-8'); event.target.value = '';
  },
  exportInventory() {
    const products = StorageManager.getProducts(), inventory = StorageManager.getInventory(); if (!products.length) return ToastManager.warning('فارغ', 'لا يوجد جرد');
    const rows = [['كود المنتج', 'اسم المنتج', 'النوع', 'المحل', 'المستودع']]; products.forEach(p => { const e = qtyEntry(inventory, p.id); rows.push([p.code, p.name, p.type === 'composite' ? 'مركب' : 'مفرد', e.shop, e.warehouse]); }); this.download(rows, 'مسودة_الجرد.csv');
  },
  importInventory() { document.getElementById('csvImportInput').click(); },
  handleImport(event) {
    const file = event.target.files[0]; if (!file) return; const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const rows = this.parseCSV(e.target.result), products = StorageManager.getProducts(), inventory = StorageManager.getInventory(); let updated = 0;
        const header = (rows[0] || []).map(h => (h || '').trim());
        const shopIdx = header.indexOf('المحل'), whIdx = header.indexOf('المستودع'), qtyIdx = header.indexOf('الكمية');
        rows.slice(1).forEach(row => {
          const p = products.find(x => x.code === (row[0] || '').trim()); if (!p) return;
          const e = qtyEntry(inventory, p.id);
          if (shopIdx >= 0) { e.shop = Math.max(0, parseInt(row[shopIdx]) || 0); if (whIdx >= 0) e.warehouse = Math.max(0, parseInt(row[whIdx]) || 0); }
          else if (qtyIdx >= 0) e.shop = Math.max(0, parseInt(row[qtyIdx]) || 0);
          else return;
          inventory[p.id] = e; updated++;
        });
        StorageManager.saveInventory(inventory); StorageManager.saveEquations({}); InventoryManager.renderTable(); ToastManager.success('اكتمل', `تم تحديث ${updated} منتج`);
      } catch { ToastManager.error('خطأ', 'فشل قراءة الملف'); }
    }; reader.readAsText(file, 'UTF-8'); event.target.value = '';
  },
  exportReport() {
    const data = ReportManager.getReportData(); if (!data.length) return ToastManager.warning('فارغ', 'لا يوجد بيانات');
    const rows = [['الكود', 'اسم المنتج', 'التقسيمة', 'المحل', 'المستودع', 'داخل البكجات', 'الإجمالي الفعلي', 'تاريخ الصلاحية', 'الدفعة']];
    data.forEach(d => rows.push([d.code, d.name, d.group, d.shop, d.warehouse, d.inPkg, d.total, d.expiry || '', d.batch || ''])); this.download(rows, 'التقرير_النهائي.csv');
  }
};

// دمج الكتالوج المدمج مع منتجات الجهاز: إضافة الجديد وتحديث الأسماء والأكواد والمكونات
// دون حذف أي منتج أضافه المستخدم ودون المساس بكميات الجرد
function mergeCatalog() {
  try {
    const version = parseInt(localStorage.getItem('wms_catalog_version') || '0', 10);
    const current = StorageManager.getProducts();
    if (version >= CATALOG_VERSION && current.length) return;
    let changed = false;
    DEFAULT_PRODUCTS.forEach(def => {
      const idx = current.findIndex(p => p.id === def.id || (def.code && p.code === def.code) || p.name === def.name);
      if (idx === -1) { current.push(JSON.parse(JSON.stringify(def))); changed = true; }
      else {
        const p = current[idx];
        const before = JSON.stringify([p.code, p.name, p.type, p.category, p.components]);
        p.code = def.code; p.name = def.name; p.type = def.type; p.category = def.category;
        p.components = JSON.parse(JSON.stringify(def.components));
        if (JSON.stringify([p.code, p.name, p.type, p.category, p.components]) !== before) changed = true;
      }
    });
    if (changed || !current.length) StorageManager.saveProducts(current);
    localStorage.setItem('wms_catalog_version', String(CATALOG_VERSION));
    localStorage.setItem('wms_seeded', '1');
  } catch (e) {}
}

// ============================================================
// App Init
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
  // المنتجات الأساسية موجودة دائماً على أي جهاز أو حساب، وتُحدَّث مع كل إصدار كتالوج
  mergeCatalog();
  AuthManager.init();
  UIManager.init();
  UIManager.navigate('inventory-input');
  if (Object.keys(StorageManager.getInventory()).length) {
    const el = document.getElementById('autosaveStatus');
    if (el) el.textContent = 'مسودة محفوظة';
  }
  document.getElementById('sidebarOverlay').addEventListener('click', () => UIManager.closeSidebar());

  // المزامنة تبدأ من AuthManager بعد التأكد من تسجيل الدخول
});