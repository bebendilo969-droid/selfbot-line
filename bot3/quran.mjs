const DAFTAR_PILIHAN = [
  { key: "1", nama: "Ayat Kursi (Al-Baqarah: 255)", no: 2, start: 255, end: 255 },
  { key: "2", nama: "Surah Al-Fatihah (1-7)", no: 1, start: null, end: null },
  { key: "3", nama: "Surah Al-Ikhlas (1-4)", no: 112, start: null, end: null },
  { key: "4", nama: "Surah Al-Falaq (1-5)", no: 113, start: null, end: null },
  { key: "5", nama: "Surah An-Nas (1-6)", no: 114, start: null, end: null },
  { key: "6", nama: "Surah Al-Kautsar (1-3)", no: 108, start: null, end: null },
  { key: "7", nama: "Surah Al-Asr (1-3)", no: 103, start: null, end: null },
  { key: "8", nama: "Surah Al-Qadr (1-5)", no: 97, start: null, end: null },
  { key: "9", nama: "Surah Al-Insyirah (1-8)", no: 94, start: null, end: null },
  { key: "10", nama: "Surah Ad-Duha (1-11)", no: 93, start: null, end: null },
  { key: "11", nama: "Surah Al-A'la (1-19)", no: 87, start: null, end: null },
  { key: "12", nama: "Surah An-Naba (1-40)", no: 78, start: null, end: null },
  { key: "13", nama: "Surah Al-Kahfi (Ayat 1-10)", no: 18, start: 1, end: 10 },
  { key: "14", nama: "Surah Al-Kahfi (Ayat 101-110)", no: 18, start: 101, end: 110 }
];

const ALIAS_NAMA = {
  "ayatkursi": { no: 2, start: 255, end: 255 },
  "alkahfi": { no: 18, start: 1, end: 10 },
  "kahfi": { no: 18, start: 1, end: 10 },
  "alkahfiakhir": { no: 18, start: 101, end: 110 },
  "alfatihah": 1, "fatihah": 1, "alikhlas": 112, "ikhlas": 112,
  "alfalaq": 113, "falaq": 113, "annas": 114, "nas": 114,
  "alkautsar": 108, "kautsar": 108, "alasr": 103, "asr": 103,
  "alqadr": 97, "qadr": 97, "alinsyirah": 94, "insyirah": 94,
  "adduha": 93, "duha": 93, "alala": 87, "ala": 87,
  "annaba": 78, "naba": 78, "alkafirun": 109, "annasr": 110,
  "allahab": 111, "almaun": 107, "quraisy": 106, "alfil": 105,
  "alhumazah": 104, "attakasur": 102, "alqariah": 101, "aladiyat": 100,
  "alzalzalah": 99, "albayyinah": 98, "alalaq": 96, "attin": 95
};

export async function cariQuran(query) {
  const cleanQ = query.trim();
  if (!cleanQ) {
    const baris = ["📖 DAFTAR PILIHAN AYAT & SURAH"];
    for (const item of DAFTAR_PILIHAN) baris.push(`• ${item.key}. ${item.nama}`);
    baris.push("\n🎧 Ketik: .quran <nomor/nama>\nContoh: .quran 1 (Ayat Kursi) | .quran 13 (Al-Kahfi 1-10)");
    return { teks: baris.join("\n"), audioUrl: null };
  }

  const parts = cleanQ.split(/\s+/);
  let startAyat = null;
  let endAyat = null;

  const lastPart = parts[parts.length - 1];
  if (parts.length > 1 && /^(\d+)-(\d+)$/.test(lastPart)) {
    const m = parts.pop().match(/^(\d+)-(\d+)$/);
    startAyat = parseInt(m[1], 10);
    endAyat = parseInt(m[2], 10);
  } else if (parts.length > 1 && /^\d+$/.test(lastPart)) {
    startAyat = parseInt(parts.pop(), 10);
    endAyat = startAyat;
  }

  const key = parts.join("").toLowerCase().replace(/[^a-z0-9]/g, "");
  let noSurah = null;

  const dariTabel = DAFTAR_PILIHAN.find(d => d.key === key && !startAyat);
  if (dariTabel) {
    noSurah = dariTabel.no;
    startAyat = dariTabel.start;
    endAyat = dariTabel.end;
  } else if (ALIAS_NAMA[key]) {
    const val = ALIAS_NAMA[key];
    if (typeof val === "object") {
      noSurah = val.no;
      if (!startAyat) { startAyat = val.start; endAyat = val.end; }
    } else {
      noSurah = val;
    }
  } else if (/^\d+$/.test(key)) {
    const num = parseInt(key, 10);
    if (num === 1 || num === 18 || (num >= 78 && num <= 114)) noSurah = num;
  }

  if (!noSurah) {
    return { teks: "❌ Pilihan tidak ditemukan. Ketik .quran untuk melihat daftar.", audioUrl: null };
  }

  const apiUrl = Buffer.from("aHR0cHM6Ly9lcXVyYW4uaWQvYXBpL3YyL3N1cmF0Lw==", "base64").toString() + noSurah;
  const detail = (await (await fetch(apiUrl)).json()).data;
  const audioFull = detail.audioFull?.["05"] || Object.values(detail.audioFull || {})[0] || null;

  if (!startAyat) {
    const daftarAyat = (detail.ayat || []).map(a => `${a.nomorAyat}. ${a.teksArab}\nArtinya: "${a.teksIndonesia}"`).join("\n\n");
    return {
      teks: `📖 SURAH ${detail.namaLatin.toUpperCase()} (${detail.nama})\nArti: ${detail.arti} (${detail.jumlahAyat} Ayat)\n\n${daftarAyat}`,
      audioUrl: audioFull
    };
  }

  if (startAyat === endAyat) {
    const ayat = detail.ayat?.find(a => a.nomorAyat === startAyat);
    if (!ayat) return { teks: `❌ Ayat ${startAyat} tidak ada.`, audioUrl: null };
    const audioAyat = ayat.audio?.["05"] || Object.values(ayat.audio || {})[0] || audioFull;
    return {
      teks: `📖 QS. ${detail.namaLatin} (${detail.nomor}): Ayat ${ayat.nomorAyat}\n\n${ayat.teksArab}\n\nLatin:\n${ayat.teksLatin}\n\nArtinya:\n"${ayat.teksIndonesia}"`,
      audioUrl: audioAyat
    };
  }

  const listAyat = (detail.ayat || []).filter(a => a.nomorAyat >= startAyat && a.nomorAyat <= endAyat);
  if (!listAyat.length) return { teks: `❌ Rentang ayat ${startAyat}-${endAyat} tidak ditemukan.`, audioUrl: null };

  const teksRentang = listAyat.map(a => `${a.nomorAyat}. ${a.teksArab}\nArtinya: "${a.teksIndonesia}"`).join("\n\n");
  return {
    teks: `📖 QS. ${detail.namaLatin} (${detail.nomor}): Ayat ${startAyat}-${endAyat}\n\n${teksRentang}`,
    audioUrl: listAyat[0].audio?.["05"] || audioFull
  };
}
