// Words and place names the plain-code matcher understands.
// Districts: every spelling a volunteer might type maps to one canonical name.
// Remote Config can add more at runtime (key "district_aliases", JSON {alias: canonical}).
export const DISTRICTS = {
  gonda: ["gonda", "gonde", "गोंडा"],
  bahraich: ["bahraich", "behraich", "baraich", "बहराइच"],
  basti: ["basti", "बस्ती"],
  ayodhya: ["ayodhya", "faizabad", "ajodhya", "अयोध्या", "फैजाबाद"],
  sultanpur: ["sultanpur", "सुल्तानपुर"],
  prayagraj: ["prayagraj", "allahabad", "ilahabad", "prayag", "प्रयागराज", "इलाहाबाद"],
  varanasi: ["varanasi", "banaras", "benares", "kashi", "वाराणसी", "बनारस"],
  jaunpur: ["jaunpur", "जौनपुर"],
  mirzapur: ["mirzapur", "मिर्जापुर"],
  pratapgarh: ["pratapgarh", "partapgarh", "प्रतापगढ़"],
  rewa: ["rewa", "reewa", "रीवा"],
  satna: ["satna", "सतना"],
  chhapra: ["chhapra", "chapra", "saran", "छपरा"],
  ballia: ["ballia", "baliya", "बलिया"],
  gorakhpur: ["gorakhpur", "गोरखपुर"],
  deoria: ["deoria", "devriya", "देवरिया"],
  patna: ["patna", "पटना"],
  gaya: ["gaya", "गया"],
  darbhanga: ["darbhanga", "दरभंगा"],
  nashik: ["nashik", "nasik", "नाशिक"],
  pune: ["pune", "poona", "पुणे"],
  jaipur: ["jaipur", "जयपुर"],
  indore: ["indore", "इंदौर"],
  kolkata: ["kolkata", "calcutta", "कोलकाता"],
  kathmandu: ["kathmandu", "nepal", "काठमांडू"],
  lucknow: ["lucknow", "lakhnau", "लखनऊ"],
  kanpur: ["kanpur", "कानपुर"],
  agra: ["agra", "आगरा"],
  kushinagar: ["kushinagar", "कुशीनगर"],
  mau: ["mau", "मऊ"],
  bhopal: ["bhopal", "भोपाल"],
};

export const COLOURS = {
  green: ["green", "hirvi", "hara", "hari", "hare", "हरा", "हरी", "हरे"],
  red: ["red", "laal", "lal", "लाल"],
  yellow: ["yellow", "peela", "peeli", "pila", "pili", "पीला", "पीली"],
  white: ["white", "safed", "sufed", "safet", "सफेद", "सफ़ेद"],
  blue: ["blue", "neela", "neeli", "nila", "nili", "नीला", "नीली"],
  black: ["black", "kala", "kaala", "kali", "kaali", "काला", "काली"],
  saffron: ["saffron", "orange", "kesariya", "bhagwa", "narangi", "केसरिया", "भगवा"],
  pink: ["pink", "gulabi", "गुलाबी"],
  brown: ["brown", "bhura", "bhoora", "भूरा"],
  maroon: ["maroon", "mehroon", "kathai", "मैरून"],
  grey: ["grey", "gray", "sleti", "स्लेटी"],
  purple: ["purple", "baingani", "jamuni", "बैंगनी"],
};

export const GARMENTS = {
  saree: ["saree", "sari", "saari", "साड़ी"],
  dhoti: ["dhoti", "धोती"],
  kurta: ["kurta", "kurti", "कुर्ता"],
  shawl: ["shawl", "chadar", "chaadar", "शॉल", "चादर"],
  sweater: ["sweater", "swetar", "स्वेटर"],
  shirt: ["shirt", "kameez", "kamij", "कमीज"],
  frock: ["frock", "फ्रॉक"],
  turban: ["pagdi", "pagri", "safa", "turban", "पगड़ी"],
  topi: ["topi", "cap", "टोपी"],
  lungi: ["lungi", "लुंगी"],
  gamchha: ["gamchha", "gamcha", "गमछा"],
  suit: ["suit", "salwar"],
  tshirt: ["t-shirt", "tshirt", "t shirt"],
  coat: ["coat", "jacket", "कोट"],
};

export const FEMALE = ["female", "aurat", "mahila", "amma", "amma ji", "maai", "mai", "dadi", "nani", "budhiya", "lady", "woman", "auntie", "aunty",
  "girl", "ladki", "bitiya", "beti", "bahu", "mother", "maa", "mataji", "mata ji", "grandmother", "aaji", "she", "her", "wife", "patni", "didi",
  "महिला", "औरत", "अम्मा", "दादी", "नानी", "लड़की", "बिटिया", "माँ", "माताजी", "बुढ़िया"];
export const MALE = ["male", "aadmi", "admi", "baba", "babaji", "dada", "nana", "man", "ladka", "boy", "beta", "father", "pita", "pitaji",
  "grandfather", "he", "his", "husband", "pati", "chacha", "bhaiya", "uncle", "budhau", "bachcha", "बाबा", "आदमी", "दादा", "नाना", "लड़का", "पिताजी"];

// Relation words: "looking for son Ramesh" -> relation "son", name "Ramesh".
export const RELATIONS = {
  son: ["son", "chhele", "chhora", "mulga", "beta", "bete", "betva", "bitwa", "बेटा", "बेटे"],
  daughter: ["daughter", "beti", "bitiya", "बेटी", "बिटिया"],
  husband: ["husband", "pati", "aadmi", "पति"],
  wife: ["wife", "patni", "mehraru", "mehraaru", "पत्नी"],
  grandson: ["grandson", "pota", "nati", "naati", "पोता", "नाती"],
  granddaughter: ["granddaughter", "poti", "naatin", "natin", "पोती", "नातिन"],
  mother: ["mother", "mummy", "mumma", "maa", "amma", "mai", "माँ", "अम्मा"],
  father: ["father", "papa", "pita", "pitaji", "babuji", "पिता", "बाबूजी"],
  brother: ["brother", "bhai", "bhaiya", "भाई"],
  daughterinlaw: ["bahu", "daughter-in-law", "बहू"],
};

// Merge extra aliases from Remote Config: {"gondaa": "gonda"}.
export function addDistrictAliases(extra) {
  for (const [alias, canon] of Object.entries(extra || {})) {
    if (!DISTRICTS[canon]) DISTRICTS[canon] = [canon];
    if (!DISTRICTS[canon].includes(alias)) DISTRICTS[canon].push(alias.toLowerCase());
  }
}

export function canonical(table, word) {
  if (!word) return null;
  const w = String(word).toLowerCase().trim();
  for (const [canon, list] of Object.entries(table)) if (canon === w || list.includes(w)) return canon;
  return null;
}
