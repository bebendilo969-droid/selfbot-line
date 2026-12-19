export function buatMenu(kategori = "") {
  const lebarIsi = 15;

  const toMono = (s) => s.replace(/[A-Za-z0-9]/g, (ch) => {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) return String.fromCodePoint(0x1D670 + (code - 65));
    if (code >= 97 && code <= 122) return String.fromCodePoint(0x1D68A + (code - 97));
    return String.fromCodePoint(0x1D7F6 + (code - 48));
  });

  const norm = (s) => toMono(s).replace(/\./g, "․").replace(/\//g, "⁄");
  const sp = "\u2002";
  const mikro = "\u200A";

  // Tabel spasi tipis presisi berdasarkan panjang huruf judul
  const tabelMikroJudul = { 4: 10, 5: 9, 6: 8 };

  const ratakanJudul = (judul) => {
    const teks = `◈${sp}${judul}`;
    const sisa = Math.max(1, lebarIsi - teks.length);
    const jmlMikro = tabelMikroJudul[judul.length] ?? Math.round(sisa * 1.1);
    return norm(teks) + sp.repeat(sisa) + mikro.repeat(jmlMikro);
  };

  // Tabel spasi tipis presisi berdasarkan panjang karakter perintah (termasuk titik)
  const tabelMikroCmd = { 4: 6, 5: 5, 6: 4 };

  const formatPerintah = (cmd) => {
    if ([".autounsend", ".setunsend", ".clearchat", ".", ".ambil", ".savetiket", ".protectkick"].includes(cmd)) {
      const sisa = Math.max(1, lebarIsi - cmd.length);
      const tabelKhusus = { ".autounsend": 8, ".setunsend": 9, ".clearchat": 9, ".": 18, ".ambil": 13, ".savetiket": 9, ".protectkick": 7 };
      const jmlMikro = tabelKhusus[cmd] ?? Math.round(sisa * 1.8);
      return norm(cmd) + sp.repeat(sisa) + mikro.repeat(jmlMikro);
    }
    const label = "on/off";
    const sisa = Math.max(1, (lebarIsi + 1) - cmd.length - label.length);
    const jmlMikro = tabelMikroCmd[cmd.length] ?? Math.round(sisa * 1.15);
    return norm(cmd) + sp.repeat(sisa) + mikro.repeat(jmlMikro) + norm(label);
  };

  const lebarGaris  = lebarIsi - 2;
  const luarAtas    = `▛${"▀".repeat(lebarGaris + 4)}▜`;
  const luarBawah   = `▙${"▄".repeat(lebarGaris + 4)}▟`;
  const tengahAtas  = `▌╔${"═".repeat(lebarGaris + 2)}╗▐`;
  const tengahBawah = `▌╚${"═".repeat(lebarGaris + 2)}╝▐`;
  const dalamAtas   = `▌║┏${"━".repeat(lebarGaris)}┓║▐`;
  const dalamMid    = `▌║┣${"━".repeat(lebarGaris)}┫║▐`;
  const dalamBawah  = `▌║┗${"━".repeat(lebarGaris)}┛║▐`;

  const buatKotakKategori = (judul, daftarCmd) => {
    const head = `▌║┃${ratakanJudul(judul)}┃║▐`;
    const rows = daftarCmd
      .map((cmd) => `▌║┃${formatPerintah(cmd)}┃║▐`)
      .join("\n");
    return [
      luarAtas,
      tengahAtas,
      dalamAtas,
      head,
      dalamMid,
      rows,
      dalamBawah,
      tengahBawah,
      luarBawah
    ].join("\n");
  };

  const hasil = [
    buatKotakKategori("ADMIN", [
      ".admin",
      ".addadm",
      ".deladm",
      ".mode",
      ".protect",
      ".kick",
      ".ban",
      ".unban",
      ".banlist"
    ,
      ".unsend",
      ".autounsend",
      ".setunsend",
      ".clearchat",
      ".clearban",
      ".addwl",
      ".delwl",
      ".listwl"
    ]),
    buatKotakKategori("PROFIL", [
      ".mypp",
      ".cekbio",
      ".setbio",
      ".delbio",
      ".setname",
      ".setfoot",
      ".clone",
      ".setbg"
    ]),
    buatKotakKategori("GRUP", [
      ".",
    ".tagall",
    ".ambil",
    ".savetiket",
    ".protectkick", ".gost", ".masuk", ".keluar", ".setin", ".setout", ".restart",
      ".settagl",
      ".tagstk",
      ".deltal",
      ".sider",
      ".setsid",
      ".sidbwh",
      ".sidstk",
      ".delsid",
      ".cmdsid"
    ]),
    buatKotakKategori("RESPON", [
      ".status",
      ".cekresp",
      ".all",
      ".call",
      ".setcall",
      ".tag",
      ".settag",
      ".tagstk",
      ".deltag"
    ]),
    buatKotakKategori("INFO", [
      ".cuaca",
      ".sholat",
      ".quran",
      ".bola",
      ".smule",
      ".say"
    ]),
    buatKotakKategori("SISTEM", [
      ".ping",
      ".cek",
      ".runtime",
      ".cekid",
      ".waktu",
      ".jam"
    ])
  ];
  const k = (kategori || "").trim().toLowerCase();
  const daftarMenu = buatKotakKategori("MENU", [
    ".admin",
    ".info",
    ".sistem",
    ".grup",
    ".respon",
    ".profil"
  ]).replace(/𝚘𝚗\/𝚘𝚏𝚏|on\/off/g, "      ");

  if (!k) return [daftarMenu];
  if (k === "all") return hasil;

  

  const namaKotak = {
    admin: toMono("ADMIN"),
    profil: toMono("PROFIL"),
    grup: toMono("GRUP"),
    respon: toMono("RESPON"),
    info: toMono("INFO"),
    sistem: toMono("SISTEM")
  }[k];

  if (!namaKotak) return [daftarMenu];
  const satuKotak = hasil.find(item => item.includes("◈ " + namaKotak) || item.includes(namaKotak));
  return satuKotak ? [satuKotak] : [daftarMenu];
}
