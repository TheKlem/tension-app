// Date de prise de vue d'une photo JPEG (métadonnées EXIF), sans bibliothèque.
// Renvoie un horodatage en millisecondes, ou null si la date est absente ou incohérente
// (capture d'écran, image reçue par messagerie, autre format…).

const TAG_EXIF_IFD = 0x8769;
const TAG_ORIGINAL = 0x9003, TAG_DIGITIZED = 0x9004;               // "AAAA:MM:JJ HH:MM:SS"
const TAG_OFFSET_ORIGINAL = 0x9011, TAG_OFFSET_DIGITIZED = 0x9012; // "+02:00"

export async function photoDate(file, now = Date.now()) {
  try {
    const ts = readDate(new DataView(await file.slice(0, 256 * 1024).arrayBuffer()));
    return ts && ts <= now && ts > Date.UTC(2000, 0, 1) ? ts : null;
  } catch { return null; } // fichier tronqué ou inattendu : date inconnue
}

function readDate(v) {
  if (v.getUint16(0) !== 0xffd8) return null;
  let p = 2;
  while (p + 4 <= v.byteLength) {
    const marker = v.getUint16(p), size = v.getUint16(p + 2);
    if (marker === 0xffda || (marker & 0xff00) !== 0xff00) return null; // début de l'image : pas d'EXIF
    if (marker === 0xffe1 && v.getUint32(p + 4) === 0x45786966) return readTiff(v, p + 10); // "Exif"
    p += 2 + size;
  }
  return null;
}

function readTiff(v, base) {
  const le = v.getUint16(base) === 0x4949; // "II" : petit-boutiste
  const u16 = o => v.getUint16(base + o, le), u32 = o => v.getUint32(base + o, le);
  const entries = ifd => {
    const map = new Map();
    for (let i = 0, n = u16(ifd); i < n; i++) {
      const e = ifd + 2 + i * 12;
      map.set(u16(e), { count: u32(e + 4), at: e + 8 });
    }
    return map;
  };
  const ascii = e => {
    if (!e || e.count > 64) return "";
    const from = e.count > 4 ? u32(e.at) : e.at;
    let s = "";
    for (let i = 0; i < e.count; i++) s += String.fromCharCode(v.getUint8(base + from + i));
    return s.replace(/\0.*$/, "").trim();
  };
  const sub = entries(u32(4)).get(TAG_EXIF_IFD);
  if (!sub) return null;
  const exif = entries(u32(sub.at));
  return toTime(ascii(exif.get(TAG_ORIGINAL)), ascii(exif.get(TAG_OFFSET_ORIGINAL)))
    ?? toTime(ascii(exif.get(TAG_DIGITIZED)), ascii(exif.get(TAG_OFFSET_DIGITIZED)));
}

function toTime(date, offset) {
  const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/.exec(date);
  if (!m) return null;
  // Sans décalage horaire dans la photo, l'heure est celle du téléphone.
  const zone = /^[+-]\d\d:\d\d$/.test(offset) ? offset : "";
  const ts = Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${zone}`);
  return Number.isFinite(ts) ? ts : null;
}
