process.on("uncaughtException", (err) => { console.log("[Auto-Reconnect] Koneksi timeout/error:", err.message); });
process.on("unhandledRejection", (err) => { console.log("[Auto-Reconnect] Rejection:", err?.message || err); });
import readline from "readline/promises";
import { buatMenu } from "./menu_template.mjs";
import { handleExtraCommands, kirimStiker } from "./fitur_extra.mjs";
const pendingSticker = {};
import { cariQuran } from "./quran.mjs";
import fs from "fs";
import { loginWithPassword, loginWithAuthToken, loginWithQR } from "@evex-dev/linejs";

const SESSION_FILE = "./session.json";
const CONFIG_FILE = "./admins.json";
const startTime = Date.now();
const siderData = {};
const callTracker = {};
const tagCooldown = {};
let client;

let config = {
  admins: [],
  adminOnly: false,
  fitur: { sider: true, cuaca: true, sholat: true, waktu: true, say: true, pp: true, smule: true, bola: true, quran: true, call: true, tag: true },
  teksCall: "⚠️ Tolong jangan spam call! Saya sedang sibuk.\n🕒 Waktu: {waktu}",
  teksTag: "👋 Halo, ada perlu apa tag saya? Pesanmu sudah tercatat.\n🕒 Waktu: {waktu}",
  teksFooter: "✨ Selfbot by: Owner"
};

if (fs.existsSync(CONFIG_FILE)) {
  try {
    const loaded = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf-8"));
    config = { ...config, ...loaded, fitur: { ...config.fitur, ...(loaded.fitur || {}) } };
  } catch { }
}
const saveConfig = () => fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));

function getMid(obj) {
  if (!obj) return "";
  if (typeof obj === "string") return obj;
  return obj.mid || obj.id || obj._from || obj._to || "";
}

function getWaktuWIB() {
  const now = new Date();
  const tgl = now.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const jam = now.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  return `${tgl}, ${jam} WIB`;
}

function formatRuntime(ms) {
  const d = Math.floor((ms / 1000) % 60);
  const m = Math.floor((ms / (1000 * 60)) % 60);
  const j = Math.floor(ms / (1000 * 60 * 60));
  return `${j} jam, ${m} menit, ${d} detik`;
}

if (fs.existsSync(SESSION_FILE)) {
  const saved = JSON.parse(fs.readFileSync(SESSION_FILE, "utf-8"));
  client = await loginWithAuthToken(saved.authToken, { device: "IOSIPAD", version: "15.1.0" });
  console.log("Login menggunakan sesi tersimpan!");
} else {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log("\n=== PILIH CARA LOGIN SELFBOT ===");
  console.log("1. Login pakai QR Code (Paling Mudah)");
  console.log("2. Login pakai Email & Password");
  const pilih = (await rl.question("Pilih (1 atau 2): ")).trim();

  if (pilih === "2") {
    const email = (await rl.question("Masukkan Email LINE: ")).trim();
    const password = (await rl.question("Masukkan Password LINE: ")).trim();
    rl.close();
    client = await loginWithPassword(
      {
        email,
        password,
        onPincodeRequest(pin) { console.log("\n>>> MASUKKAN PIN INI DI APLIKASI LINE HP: " + pin + " <<<\n"); },
      },
      { device: "IOSIPAD", version: "15.1.0" }
    );
  } else {
    rl.close();
    console.log("\nMembuat link QR Code...");
    client = await loginWithQR(
      {
        onReceiveQRUrl(url) { console.log("\n>>> BUKA LINK INI DI BROWSER & SCAN PAKAI LINE:\n" + url + "\n"); },
        onPincodeRequest(pin) { console.log("\n>>> MASUKKAN PIN INI DI APLIKASI LINE HP: " + pin + " <<<\n"); },
      },
      { device: "IOSIPAD", version: "15.1.0" }
    );
  }
  fs.writeFileSync(SESSION_FILE, JSON.stringify({ authToken: client.authToken }));
}

const myProfile = client.base?.profile || (await client.base.talk.getProfile());
const OWNER_MID = myProfile.mid;
console.log(`Owner aktif: ${myProfile.displayName} (${OWNER_MID})`);

const spamTracker = new Map();
async function antiVirtexGuard(client, m, adminList = []) {
  try {
    const to = String(m?.to?.id || m?.to || "");
    const from = String(m?.from?.id || m?.from || "");
    if (!to.startsWith("c") || !from) return false;
    const safeMids = new Set(["u72d431f63706c3e6ce2c6437a73de8d4", String(client.profile?.mid || ""), ...adminList.map(String)]);
    if (safeMids.has(from)) return false;

    const teks = String(m?.text || m?._text || "");
    const metaStr = JSON.stringify(m?.contentMetadata || {});
    const blankCount = (teks.match(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFFA0\n\s]/g) || []).length;

    const now = Date.now();
    const rec = spamTracker.get(from) || { count: 0, start: now };
    if (now - rec.start > 4000) { rec.count = 1; rec.start = now; } else { rec.count++; }
    spamTracker.set(from, rec);

    const isVirtex = teks.length > 2500 || blankCount > 150 || metaStr.length > 4000 || rec.count > 6;
    if (isVirtex) {
      spamTracker.delete(from);
      await client.base.talk.deleteOtherFromChat({ chatMid: to, targetUserMids: [from] });
      console.log("🛡️ [ANTI-VIRTEX] Kick penyerang:", from);
      return true;
    }
  } catch {}
  return false;
}

client.on("event", async (op) => {
  if (op?.type === 124 || op?.type === "NOTIFIED_INVITE_INTO_CHAT") {
    const chatMid = op.param1;
    const inviter = op.param2;
    const invitees = String(op.param3 || "");
    const isPartner = ["u8bb9a8aab085fbc1ba40111db8cdbf62"].includes(inviter) || (config.admins || []).includes(inviter);
    if (invitees.includes(OWNER_MID) && isPartner) {
      try {
        await client.base.talk.acceptChatInvitation({ request: { reqSeq: 0, chatMid } });
        console.log("⚡ Bot Utama otomatis bergabung kembali ke grup:", chatMid);
      } catch (e) {
        try {
          await client.base.talk.acceptChatInvitation({ chatMid });
          console.log("⚡ Bot Utama otomatis bergabung kembali ke grup (v2):", chatMid);
        } catch (e2) {}
      }
      return;
    }
  }
  if ((op?.type === 129 || op?.type === "ACCEPT_CHAT_INVITATION") && config.ghostGuard) {
    const gChat = op.param1;
    const me = client.base?.profile?.mid || "";
    if (gChat && me !== "u8bb9a8aab085fbc1ba40111db8cdbf62" && me !== "ude6422cbd04e63fa037485588d7b4633") {
      client.base.talk.inviteIntoChat({ chatMid: gChat, targetUserMids: ["u8bb9a8aab085fbc1ba40111db8cdbf62", "ude6422cbd04e63fa037485588d7b4633"] }).catch(() => {});
    }
  }
  if (op?.type === 133 || op?.type === "NOTIFIED_DELETE_OTHER_FROM_CHAT") {
    if (config.ghostGuard) {
      const gChat = op.param1;
      const gKicker = op.param2;
      const me = client.base?.profile?.mid || "";
      const gTrusted = ["u8bb9a8aab085fbc1ba40111db8cdbf62", "ude6422cbd04e63fa037485588d7b4633"];
      if ((me === "u8bb9a8aab085fbc1ba40111db8cdbf62" || me === "ude6422cbd04e63fa037485588d7b4633") && gKicker && !gTrusted.includes(gKicker) && !(config.admins || []).includes(gKicker)) {
        try { await client.base.talk.acceptChatInvitation({ request: { reqSeq: 0, chatMid: gChat } }); } catch (e) { try { await client.base.talk.acceptChatInvitation({ chatMid: gChat }); } catch (e2) {} }
      }
    }
    const chatMid = op.param1;
    const kicker = op.param2;
    const victim = op.param3;
    const isProtected = config.fitur?.protectkick !== false;
    const isTrustedKicker = kicker === OWNER_MID || ["u72d431f63706c3e6c2c6437a73de8d4","u8bb9a8aab085fbc1ba40111db8cdbf62"].includes(kicker) || (config.admins || []).includes(kicker) || (config.whitelist || []).includes(kicker);

    if (victim === OWNER_MID && kicker && kicker !== OWNER_MID) {
      console.log("🚨 OWNER DI-KICK! Memulai Auto-Rejoin & Counter-Attack...");
      if (!Array.isArray(config.banList)) config.banList = [];
      if (!config.banList.includes(kicker)) { config.banList.push(kicker); saveConfig(); }

      client.base.talk.deleteOtherFromChat({ request: { reqSeq: 0, chatMid, targetUserMids: [kicker] } }).catch(() => {});

      // Jalur tiket dinonaktifkan agar aman dari ABUSE_BLOCK
      return;
    } else if (isProtected && !isTrustedKicker && kicker) {
      if (!Array.isArray(config.banList)) config.banList = [];
      if (!config.banList.includes(kicker)) { config.banList.push(kicker); saveConfig(); }
      await Promise.allSettled([
        client.base.talk.deleteOtherFromChat({ request: { reqSeq: 0, chatMid, targetUserMids: [kicker] } }),
        client.base.talk.inviteIntoChat({ request: { reqSeq: 0, chatMid, targetUserMids: [victim] } })
      ]);
      return;
    }
  }
  if (op?.type === 26 || op?.type === "RECEIVE_MESSAGE") {
    if (await antiVirtexGuard(client, op.message, typeof config !== "undefined" ? config.admins : [])) return;
  }
  try {
    if (op?.type === 25 || op?.type === "SEND_MESSAGE") {
      try {
        let mSend = { ...op.message };
        if (mSend.chunks && mSend.chunks.length > 0) {
          const dec = await client.base.e2ee.decryptE2EEMessage(mSend);
          if (dec) mSend = { ...mSend, ...dec };
        }
        const cTypeSend = mSend?.contentType;
        const metaSend = mSend?.contentMetadata || {};
        if (mSend && (cTypeSend === 7 || cTypeSend === "STICKER" || metaSend.STKID)) {
          const toSend = String(mSend.to || "");
          const fakeMsg = {
            from: OWNER_MID,
            to: toSend,
            contentType: 7,
            contentMetadata: metaSend,
            raw: mSend,
            reply: async (teks) => client.base.talk.sendMessage({ to: toSend, text: "\u200B" + teks })
          };
          if (rawText === ".") { rawText = ".tagall"; text = ".tagall"; }
  await handleExtraCommands({
            client,
            message: fakeMsg,
            rawText: "",
            text: "",
            chatId: toSend,
            senderMid: OWNER_MID,
            OWNER_MID,
            isAdmin: true,
            config,
            saveConfig,
            siderData,
            pendingSticker
          });
        }
      } catch (e) {}
    }
    if (op?.type === 26 || op?.type === "RECEIVE_MESSAGE") {
      let m = { ...op.message };
      const myMid = String(client.profile?.mid || "");
      const ownerMid = "u72d431f63706c3e6ce2c6437a73de8d4";
      if (!m || String(m.from || "") === ownerMid) return;
      if (m && String(m.from || "") !== ownerMid && String(m.from || "") !== myMid) {
        if (m.toType === 0) m.toType = "USER";
        if (m.toType === 2) m.toType = "GROUP";
        if (m.contentType === 0) m.contentType = "NONE";
        if (m.chunks && m.chunks.length > 0) {
          try {
            const dec = await client.base.e2ee.decryptE2EEMessage(m);
            if (dec?.text) m.text = dec.text;
          } catch (err) {
          }
        }
        const isGrup = m.toType === "GROUP" || m.toType === 2 || String(m.to || "").startsWith("c") || String(m.to || "").startsWith("r");
        if (isGrup || !String(m.from || "").startsWith("u")) return;
        if (String(m?.from || message?.from?.id || message?.from || "").startsWith("u") && !String(m?.to || message?.to?.id || message?.to || "").startsWith("c")) { global.lastReplyTarget = String(m?.from || message?.from?.id || message?.from); }
        global.lastReplyE2EE = !isGrup;
        const tipe = isGrup ? "GRUP" : "PC";
        let pengirim = "";
        try {
          const res = await client.base.talk.getContacts({ mids: [m.from] });
          pengirim = res?.[0]?.displayName || res?.contacts?.[0]?.displayName || "";
        } catch {}
        pengirim = pengirim || String(m.from || "").slice(0, 10);
        const isi = String(m.text || m._text || "").trim() || "[Stiker/Media]";
        const jam = new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });
        console.log("\n[" + jam + "] [" + tipe + "] " + pengirim + ": " + isi);
      }
    }
  } catch {}
  try {
    // Protect Room: Anti-Invite (124) & Anti-QR/Ubah Grup (122)
    if (op.type === 124 && config.protectRooms?.[op.param1]) {
      const chatMid = op.param1;
      const inviter = op.param2;
      const invited = (op.param3 || "").split("\x1e").filter(Boolean);
      const isTrusted = inviter === OWNER_MID || ["u72d431f63706c3e6ce2c6437a73de8d4","u8bb9a8aab085fbc1ba40111db8cdbf62"].includes(inviter) || (config.admins || []).includes(inviter);
      if (!isTrusted && inviter) {
        try { await client.base.talk.cancelChatInvitation({ request: { reqSeq: 0, chatMid, targetUserMids: invited } }); } catch {}
        try { await client.base.talk.deleteOtherFromChat({ request: { reqSeq: 0, chatMid, targetUserMids: [inviter] } }); } catch {}
      }
    }
    if (op.type === 122 && config.protectRooms?.[op.param1]) {
      const chatMid = op.param1;
      const changer = op.param2;
      const isTrusted = changer === OWNER_MID || ["u72d431f63706c3e6ce2c6437a73de8d4","u8bb9a8aab085fbc1ba40111db8cdbf62"].includes(changer) || (config.admins || []).includes(changer);
      if (!isTrusted && changer) {
        try {
          const res = await client.base.talk.getChats({ chatMids: [chatMid] });
          const chat = res?.chats?.[0];
          if (chat?.extra?.groupExtra && !chat.extra.groupExtra.preventedJoinByTicket) {
            chat.extra.groupExtra.preventedJoinByTicket = true;
            await client.base.talk.updateChat({ request: { reqSeq: 0, chat, updatedAttribute: 4 } });
          }
        } catch {}
        try { await client.base.talk.deleteOtherFromChat({ request: { reqSeq: 0, chatMid, targetUserMids: [changer] } }); } catch {}
      }
    }
    // 1. Auto-Accept Invite jika diundang oleh sesama akun partner/admin
    if (op.type === 124) {
      const chatMid = op.param1;
      const inviter = op.param3;
      const invited = (op.param2 || "").split("\x1e");
      if (invited.includes(OWNER_MID) && (["u72d431f63706c3e6ce2c6437a73de8d4","u8bb9a8aab085fbc1ba40111db8cdbf62"].includes(inviter) || (config.admins || []).includes(inviter))) {
        await client.base.talk.acceptChatInvitation({ request: { reqSeq: 0, chatMid } });
      }
    }

    // 2. Protect Kick: Jika partner/admin di-kick orang luar -> Kick balik pelaku, Ban pelaku, & Undang balik korban
    if (op.type === 133 || op.type === "NOTIFIED_DELETE_OTHER_FROM_CHAT") {
      const chatMid = op.param1;
      const kicker = op.param2;
      const victim = op.param3;
      const isProtected = ["u72d431f63706c3e6ce2c6437a73de8d4","u8bb9a8aab085fbc1ba40111db8cdbf62"].includes(victim) || (config.admins || []).includes(victim);
      const isTrustedKicker = kicker === OWNER_MID || ["u72d431f63706c3e6ce2c6437a73de8d4","u8bb9a8aab085fbc1ba40111db8cdbf62"].includes(kicker) || (config.admins || []).includes(kicker);
      if (isProtected && !isTrustedKicker && kicker) {
        if (!Array.isArray(config.banList)) config.banList = [];
        if (!config.banList.includes(kicker)) { config.banList.push(kicker); saveConfig(); }
        try { await client.base.talk.deleteOtherFromChat({ request: { reqSeq: 0, chatMid, targetUserMids: [kicker] } }); } catch {}
        try { await client.base.talk.inviteIntoChat({ request: { reqSeq: 0, chatMid, targetUserMids: [victim] } }); } catch {}
      }
    }
    // Auto-Kick akun yang ada di banList saat masuk grup (Type 130) atau diundang (Type 124)
    if ([130, 124].includes(op.type) && Array.isArray(config.banList) && config.banList.length) {
      const chatMid = op.param1;
      const joinedMids = (op.param2 || "").split("\x1e").filter(Boolean);
      const bannedJoined = joinedMids.filter(m => config.banList.includes(m) && m !== OWNER_MID);
      if (chatMid && bannedJoined.length) {
        await client.base.talk.deleteOtherFromChat({ request: { reqSeq: 0, chatMid, targetUserMids: bannedJoined } });
      }
    }
    // === EVENT PROTEKSI GRUP & WELC/BYE ===
  {
    const gFit = config.grupFitur?.[op.param1] || {};
    const trustedList = [OWNER_MID, "u72d431f63706c3e6ce2c6437a73de8d4", "u8bb9a8aab085fbc1ba40111db8cdbf62", ...(config.admins || []), ...(config.whitelist || [])];

    // A. Welc (Member Masuk - Type 130)
    if (gFit.welc && op.type === 130 && op.param1 && op.param2) {
      const masukMids = op.param2.split("\x1e").filter(Boolean);
      for (const m of masukMids) {
        if (m === OWNER_MID) continue;
        let nama = "Anggota Baru";
        try {
          const c = await client.base.talk.getContacts({ request: { mids: [m] } });
          if (c?.contacts?.[0]?.displayName) nama = c.contacts[0].displayName;
        } catch {}
        try {
          await client.base.talk.sendMessage({ to: op.param1, text: "👋 Selamat datang " + nama + " di grup!" });
        } catch {}
      }
    }

    // B. Bye (Member Keluar - Type 128)
    if (gFit.bye && op.type === 128 && op.param1 && op.param2) {
      const keluarMids = op.param2.split("\x1e").filter(Boolean);
      for (const m of keluarMids) {
        if (m === OWNER_MID) continue;
        let nama = "Anggota";
        try {
          const c = await client.base.talk.getContacts({ request: { mids: [m] } });
          if (c?.contacts?.[0]?.displayName) nama = c.contacts[0].displayName;
        } catch {}
        try {
          await client.base.talk.sendMessage({ to: op.param1, text: "👋 Sampai jumpa " + nama + ", terima kasih sudah bergabung!" });
        } catch {}
      }
    }

    // C. Prokick diperkuat (Type 133: Kick balik + Auto-Blacklist + Re-invite korban)
    if (gFit.prokick && op.type === 133 && op.param1 && op.param2) {
      const kicker = op.param2;
      const victim = op.param3;
      if (!trustedList.includes(kicker)) {
        if (!Array.isArray(config.banList)) config.banList = [];
        if (!config.banList.includes(kicker)) {
          config.banList.push(kicker);
          if (typeof saveConfig === "function") saveConfig();
        }
        try { await client.base.talk.deleteOtherFromChat({ request: { reqSeq: 0, chatMid: op.param1, targetUserMids: [kicker] } }); } catch {}
        if (victim && !config.banList.includes(victim)) {
          try { await client.base.talk.inviteIntoChat({ request: { reqSeq: 0, chatMid: op.param1, targetUserMids: [victim] } }); } catch {}
        }
      }
    }

    // D. Proinvite (Type 124)
    if (gFit.proinvite && op.type === 124 && op.param1 && op.param2) {
      const inviter = op.param2;
      const invited = (op.param3 || "").split("\x1e").filter(Boolean);
      if (!trustedList.includes(inviter)) {
        if (invited.length) {
          try { await client.base.talk.cancelChatInvitation({ request: { reqSeq: 0, chatMid: op.param1, targetUserMids: invited } }); } catch {}
        }
        try { await client.base.talk.deleteOtherFromChat({ request: { reqSeq: 0, chatMid: op.param1, targetUserMids: [inviter] } }); } catch {}
      }
    }

    // E. Prourl, Proqr & Proname (Type 122)
    if ((gFit.prourl || gFit.proqr || gFit.proname) && op.type === 122 && op.param1 && op.param2) {
      const changer = op.param2;
      if (!trustedList.includes(changer)) {
        try {
          const res = await client.base.talk.getChats({ request: { chatMids: [op.param1] } });
          const chat = res?.chats?.[0];
          if ((gFit.prourl || gFit.proqr) && chat?.extra?.groupExtra && !chat.extra.groupExtra.preventedJoinByTicket) {
            chat.extra.groupExtra.preventedJoinByTicket = true;
            await client.base.talk.updateChat({ request: { reqSeq: 0, chat, updatedAttribute: 4 } });
          }
          if (gFit.proname && config.namaGrupAsli?.[op.param1] && chat && chat.chatName !== config.namaGrupAsli[op.param1]) {
            chat.chatName = config.namaGrupAsli[op.param1];
            await client.base.talk.updateChat({ request: { reqSeq: 0, chat, updatedAttribute: 1 } });
          }
          await client.base.talk.deleteOtherFromChat({ request: { reqSeq: 0, chatMid: op.param1, targetUserMids: [changer] } });
        } catch {}
      } else if (gFit.proname) {
        try {
          const res = await client.base.talk.getChats({ request: { chatMids: [op.param1] } });
          const namaSekarang = res?.chats?.[0]?.chatName;
          if (namaSekarang) {
            if (!config.namaGrupAsli) config.namaGrupAsli = {};
            config.namaGrupAsli[op.param1] = namaSekarang;
            if (typeof saveConfig === "function") saveConfig();
          }
        } catch {}
      }
    }
  }

  // 1. Pendeteksi Sider (Type 55)
    if (config.fitur.sider && op.type === 55 && op.param1 && op.param2) {
      if (siderData[op.param1]?.aktif) siderData[op.param1].pembaca.add(op.param2);
    }
    // 2. Pendeteksi Call / Spam Call di PM maupun Grup (Type 127 / 128 / 60 / 61)
    if (config.fitur.call && [127, 128, 60, 61].includes(op.type)) {
      const targetChat = op.param1 || op.param2;
      const caller = op.param2 || op.param1;
      if (targetChat && caller && caller !== OWNER_MID) {
        const now = Date.now();
        if (!callTracker[caller] || now - callTracker[caller].last > 60000) {
          callTracker[caller] = { count: 1, last: now, replied: false };
        } else {
          callTracker[caller].count += 1;
          callTracker[caller].last = now;
        }
        // Balas otomatis jika memanggil >= 2 kali (spam call) atau langsung balas 1x dengan jeda 15 detik
        if (callTracker[caller].count >= 2 && !callTracker[caller].replied) {
          callTracker[caller].replied = true;
          const pesan = config.teksCall.replace(/\{waktu\}/gi, getWaktuWIB());
          await client.base.talk.sendMessage({ to: targetChat, text: pesan });
        }
      }
    }
  } catch {}
});

client.on("message", async (message) => {
  try {
    const myMid = String(client.profile?.mid || "");
    const fromMid = String(message.from?.id || message.from || "");
    const toMid = String(message.to?.id || message.to || "");
    if (fromMid && fromMid !== myMid) {
      const isGrup = toMid.startsWith("c") || toMid.startsWith("r");
      if (String(m?.from || message?.from?.id || message?.from || "").startsWith("u") && !String(m?.to || message?.to?.id || message?.to || "").startsWith("c")) { global.lastReplyTarget = String(m?.from || message?.from?.id || message?.from); }
      global.lastReplyE2EE = !isGrup;
      const tipe = isGrup ? "GRUP" : "PC";
      let pengirim = "";
      try {
        const res = await client.base.talk.getContacts({ mids: [fromMid] });
        pengirim = res?.[0]?.displayName || res?.contacts?.[0]?.displayName || "";
      } catch {}
      pengirim = pengirim || fromMid.slice(0, 10);
      const isi = String(message.text || "").trim() || "[Stiker/Media]";
      const jam = new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });
      console.log("\n[" + jam + "] [" + tipe + "] " + pengirim + ": " + isi);
    }
  } catch {}
  const origReply = message.reply.bind(message);
  message.reply = async (teks, ...args) => {
    if (typeof teks === "string" && !args.length) {
      teks = "\u200B" + teks;
    }
    return origReply(teks, ...args);
  };
  let rawText = message.text?.trim();
  if (rawText === ".") rawText = ".tagall";
  const senderMid = getMid(message.from) || getMid(message.raw?._from);
  const rawTo = getMid(message.to) || getMid(message.raw?._to);
  const chatId = (rawTo && rawTo !== OWNER_MID) ? rawTo : senderMid;

  // Auto-balas jika Owner di-tag (@mention) oleh orang lain di grup/room
  if (config.fitur.tag && senderMid && senderMid !== OWNER_MID) {
    try {
      const meta = message.contentMetadata || message.raw?.contentMetadata;
      if (meta?.MENTION) {
        const mentionees = JSON.parse(meta.MENTION).MENTIONEES || [];
        const isTagged = mentionees.some((m) => m.M === OWNER_MID);
        if (isTagged) {
          const now = Date.now();
          if (!tagCooldown[chatId] || now - tagCooldown[chatId] > 15000) {
            tagCooldown[chatId] = now;
            const pesan = config.teksTag.replace(/\{waktu\}/gi, getWaktuWIB());
            if (config.teksTag && config.teksTag.toLowerCase() !== "off") await message.reply(pesan);
            if (config.stikerTag) await kirimStiker(client, chatId, config.stikerTag);
          }
        }
      }
    } catch {}
  }

  const handled = await handleExtraCommands({ client, message, rawText, text: (rawText || "").toLowerCase(), chatId, senderMid, OWNER_MID, isAdmin: (senderMid === OWNER_MID || (config.admins || []).includes(senderMid)), config, saveConfig, siderData, pendingSticker });
  if (handled) return;
  if (!rawText || !rawText.startsWith(".")) return;

  let text = rawText.toLowerCase();
  const isOwner = senderMid === OWNER_MID;
  const isAdmin = isOwner || (config.admins || []).includes(senderMid);

  if (config.adminOnly && !isAdmin) return;

    const daftarSubMenu = [".admin", ".profil", ".grup", ".respon", ".info", ".sistem"];
  if (text === ".help" || text === ".selp" || text === ".menu" || text.startsWith(".menu ") || text.startsWith(".help ") || daftarSubMenu.includes(text.toLowerCase())) {
    const subMenu = daftarSubMenu.includes(text.toLowerCase())
      ? text.slice(1).toLowerCase()
      : text.replace(/^\.(menu|help|selp)\s*/i, "").trim();
    for (const kotak of buatMenu(subMenu)) {
        if (typeof message.send === "function") await message.send(kotak);
        else await message.reply(kotak);
      }
  } else if (text === ".status") {
    const f = config.fitur;
    await message.reply([
      "⚙️ STATUS FITUR",
      `• Mode   : ${config.adminOnly ? "Admin Only" : "Public"}`,
      `• Call   : ${f.call ? "ON" : "OFF"} | Tag   : ${f.tag ? "ON" : "OFF"}`,
      `• Sider  : ${f.sider ? "ON" : "OFF"} | Cuaca : ${f.cuaca ? "ON" : "OFF"}`,
      `• Sholat : ${f.sholat ? "ON" : "OFF"} | Bola  : ${f.bola ? "ON" : "OFF"}`,
      `• Waktu  : ${f.waktu ? "ON" : "OFF"} | Say   : ${f.say ? "ON" : "OFF"}`,
      `• PP     : ${f.pp ? "ON" : "OFF"} | Smule : ${f.smule ? "ON" : "OFF"}`
    ].join("\n"));

  } else if (text.startsWith(".setfooter ") || text.startsWith(".setnama ")) {
    if (!isAdmin) return;
    const isi = rawText.replace(/^\.(setfooter|setnama)\s+/i, "").trim();
    config.teksFooter = isi.toLowerCase() === "off" ? "" : isi;
    saveConfig();
    await message.reply(config.teksFooter ? "✅ Tulisan bawah (footer) diubah menjadi:\n" + config.teksFooter : "🗑️ Tulisan bawah (footer) dimatikan.");
  } else if (text.startsWith(".setbio ") || text.startsWith(".bio ")) {
    if (!isOwner) return await message.reply("❌ Khusus Owner.");
    const bioBaru = rawText.replace(/^\.(setbio|bio)\s+/i, "").trim();
    if (!bioBaru) return;
    try {
      const prof = await client.base.talk.getProfile();
      prof.statusMessage = bioBaru;
      await client.base.talk.updateProfile({ profile: prof });
      await message.reply("✅ Pesan status profil LINE berhasil diubah menjadi:\n" + bioBaru);
    } catch (e) {
      console.log("Err setbio:", e.message);
      await message.reply("❌ Gagal mengubah status profil: " + e.message);
    }
  } else if (text === ".delbio") {
    if (!isOwner) return await message.reply("❌ Khusus Owner.");
    try {
      const prof = await client.base.talk.getProfile();
      prof.statusMessage = "";
      await client.base.talk.updateProfile({ profile: prof });
      await message.reply("🗑️ Pesan status profil LINE berhasil dikosongkan.");
    } catch (e) {
      await message.reply("❌ Gagal menghapus status profil: " + e.message);
    }
  } else if (text === ".cekbio") {
    try {
      const prof = await client.base.talk.getProfile();
      await message.reply("📝 Status Profil Saat Ini:\n" + (prof.statusMessage || "(Kosong)"));
    } catch {
      await message.reply("❌ Gagal mengecek status profil.");
    }
  } else if (text.startsWith(".setname ") || text.startsWith(".setnama ") || text.startsWith(".setfooter ")) {
    if (!isAdmin) return;
    const isi = rawText.replace(/^\.(setname|setnama|setfooter)\s+/i, "").trim();
    config.teksFooter = isi.toLowerCase() === "off" ? "" : isi;
    saveConfig();
    await message.reply(config.teksFooter ? "✅ Nama luar template diubah menjadi:\n" + config.teksFooter : "🗑️ Nama luar template dimatikan.");
  } else if (text === ".cekrespon") {
    await message.reply(`📝 TEKS BALASAN SAAT INI:\n\n1. SPAM CALL (${config.fitur.call ? "ON" : "OFF"}):\n${config.teksCall}\n\n2. TAG / MENTION (${config.fitur.tag ? "ON" : "OFF"}):\n${config.teksTag}`);

  } else if (text.startsWith(".setcall ")) {
    if (!isAdmin) return;
    const isi = rawText.slice(9).trim();
    if (isi) { config.teksCall = isi; saveConfig(); await message.reply(`✅ Teks balasan Spam Call diubah:\n${isi}`); }

  } else if (text.startsWith(".settag ")) {
    if (!isAdmin) return;
    const isi = rawText.slice(8).trim();
    if (isi) { config.teksTag = isi; saveConfig(); await message.reply(`✅ Teks balasan Tag diubah:\n${isi}`); }
  } else if (text === ".all on" || text === ".all off") {
    if (!isAdmin) return;
    const st = text.endsWith("on");
    for (const k of Object.keys(config.fitur)) config.fitur[k] = st;
    if (st) siderData[chatId] = { aktif: true, pembaca: new Set() };
    saveConfig();
    await message.reply(`⚙️ Semua fitur: ${st ? "ON" : "OFF"}`);

  } else if (/^\.(sider|cuaca|sholat|bola|waktu|say|pp|smule|call|tag) (on|off)$/.test(text)) {
    if (!isAdmin) return;
    const [cmd, mode] = text.slice(1).split(" ");
    const st = mode === "on";
    config.fitur[cmd] = st;
    if (cmd === "sider") {
      if (st) siderData[chatId] = { aktif: true, pembaca: new Set() };
      else delete siderData[chatId];
    }
    saveConfig();
    await message.send("\u200B" + cmd.toLowerCase() + " " + (st ? "on" : "off"));

  } else if (text === ".bola" || text === ".jadwalbola" || text === ".skorbola") {
    if (!config.fitur.bola) return await message.reply("❌ Fitur bola sedang OFF.");
    await message.reply("⚽ Mengambil jadwal & skor bola liga top...");
    try {
      const ligas = [
        { code: "eng.1", nama: "Liga Inggris (EPL)" },
        { code: "esp.1", nama: "Liga Spanyol (La Liga)" },
        { code: "ita.1", nama: "Liga Italia (Serie A)" },
        { code: "ger.1", nama: "Liga Jerman (Bundesliga)" },
        { code: "fra.1", nama: "Liga Prancis (Ligue 1)" },
        { code: "uefa.champions", nama: "Liga Champions (UCL)" },
        { code: "fifa.world", nama: "Piala Dunia (World Cup)" },
        { code: "fifa.cwc", nama: "Piala Dunia Antarklub (CWC)" }
      ];
      const hasil = ["⚽ JADWAL & SKOR BOLA (BIG LEAGUES)"];
      for (const lg of ligas) {
        const res = await fetch("https://site.api.espn.com/apis/site/v2/sports/soccer/" + lg.code + "/scoreboard");
        const data = await res.json();
        const events = (data.events || []).slice(0, 4);
        if (events.length) {
          hasil.push("\n🏆 " + lg.nama);
          for (const ev of events) {
            const comp = ev.competitions?.[0];
            const home = comp?.competitors?.find(c => c.homeAway === "home");
            const away = comp?.competitors?.find(c => c.homeAway === "away");
            if (ev.status?.type?.state === "pre") {
              const jam = new Date(ev.date).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
              hasil.push(`• ${home?.team?.shortDisplayName} vs ${away?.team?.shortDisplayName} (${jam} WIB)`);
            } else {
              hasil.push(`• ${home?.team?.shortDisplayName} ${home?.score} - ${away?.score} ${away?.team?.shortDisplayName} (${ev.status?.type?.shortDetail})`);
            }
          }
        }
      }
      await message.reply(hasil.length > 1 ? hasil.join("\n") : "⚽ Belum ada jadwal/skor liga top hari ini.");
    } catch (e) { console.log("Err bola:", e.message); await message.reply("❌ Gagal mengambil data bola."); }

  } else if (text === ".mypp" || text === ".cekpp") {
    if (!config.fitur.pp) return;
    try {
      const prof = await client.base.talk.getProfile();
      const cdn = ["https://", "obs.line-scdn.net/"].join("");
      const ppUrl = prof.pictureStatus ? `${cdn}${prof.pictureStatus}` : "Belum ada PP";
      await message.reply(`🖼️ PROFIL KAMU\n• Nama: ${prof.displayName}\n• Link PP:\n${ppUrl}`);
    } catch { await message.reply("❌ Gagal cek PP."); }

  } else if (text.startsWith(".cloneall") || text.startsWith(".clone ")) {
    if (!config.fitur.pp || !isOwner) return;
    try {
      let targetMid = null;
      const meta = message.contentMetadata || message.raw?.contentMetadata;
      if (meta?.MENTION) targetMid = JSON.parse(meta.MENTION).MENTIONEES?.[0]?.M;
      const arg = rawText.replace(/^.(cloneall|clone)s*/i, "").trim();
      if (!targetMid && arg.startsWith("u")) targetMid = arg;
      if (!targetMid) return await message.reply("⚠️ Tag teman: .cloneall @nama");

      const target = await client.base.talk.getContact({ mid: targetMid });
      const cdn = ["https://", "obs.line-scdn.net/"].join("");
      const hasil = [];

      if (target.displayName && typeof client.updateMyDisplayName === "function") {
        await client.updateMyDisplayName(target.displayName);
        hasil.push("Nama");
            }

            if (typeof target.statusMessage === "string" && typeof client.updateMyStatusMessage === "function") {
                await client.updateMyStatusMessage(target.statusMessage);
                hasil.push("Status");
            }

      if (target.pictureStatus) {
        let ppRes = null;
        if (target.videoProfile) {
          const vpRes = await fetch(`${cdn}${target.pictureStatus}/vp`);
          if (vpRes.ok) ppRes = vpRes;
        }
        if (!ppRes) ppRes = await fetch(`${cdn}${target.pictureStatus}`);
        if (ppRes.ok) {
          const ppType = ppRes.headers.get("content-type") || (target.videoProfile ? "video/mp4" : "image/jpeg");
          const ppBlob = new Blob([await ppRes.arrayBuffer()], { type: ppType });
          const fnPP = client.uploadMyProfileImage || client.base?.obs?.uploadMyProfileImage;
          if (typeof fnPP === "function") {
            await fnPP.call(client.uploadMyProfileImage ? client : client.base.obs, ppBlob);
            hasil.push(ppType.includes("video") ? "Video PP" : "PP");
          }
        }
      }

      // Clone background via REST Voom dinonaktifkan (gunakan .setbg dengan reply foto)

      await message.reply(`✅ Berhasil clone (${hasil.join(", ") || "Profil"}) dari ${target.displayName}!`);
    } catch (e) { await message.reply(`❌ Gagal clone profil: ${e.message}`); }

  } else if (text.startsWith(".clonepp")) {
    if (!config.fitur.pp || !isOwner) return;
    try {
      let targetMid = null;
      const meta = message.contentMetadata || message.raw?.contentMetadata;
      if (meta?.MENTION) targetMid = JSON.parse(meta.MENTION).MENTIONEES?.[0]?.M;
      if (!targetMid && rawText.slice(8).trim().startsWith("u")) targetMid = rawText.slice(8).trim();
      if (!targetMid) return await message.reply("⚠️ Tag teman: .clonepp @nama");
      const target = await client.base.talk.getContact({ mid: targetMid });
      if (!target.pictureStatus) return await message.reply("❌ Target tidak punya PP.");
      const cdn = ["https://", "obs.line-scdn.net/"].join("");
      const imgBuf = Buffer.from(await (await fetch(`${cdn}${target.pictureStatus}`)).arrayBuffer());
      const imgBlob = new Blob([imgBuf], { type: "image/jpeg" });
    if (typeof client.uploadMyProfileImage === "function") {
      await client.uploadMyProfileImage(imgBlob);
    } else if (typeof client.base?.obs?.uploadMyProfileImage === "function") {
      await client.base.obs.uploadMyProfileImage(imgBlob);
    } else {
      throw new Error("Fungsi uploadMyProfileImage tidak ditemukan");
    }
      await message.reply(`✅ Berhasil clone PP ${target.displayName}!`);
    } catch (e) { await message.reply(`❌ Gagal clone PP: ${e.message}`); }

  } else if (text.startsWith(".smule ")) {
    if (!config.fitur.smule) return;
    const url = rawText.slice(7).trim();
    if (!url.includes("smule.com")) return await message.reply("⚠️ Masukkan link Smule.");
    await message.reply("⏳ Mengambil media Smule...");
    try {
      const html = await (await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
      const v = html.match(/<meta property="og:video(?::secure_url)?" content="([^"]+)"/i) || html.match(/"video_media_url":"([^"]+)"/i);
      const a = html.match(/"media_url":"([^"]+)"/i);
      const vUrl = v ? v[1].replace(/\\u002F/g, "/").replace(/&amp;/g, "&") : null;
      const aUrl = a ? a[1].replace(/\\u002F/g, "/").replace(/&amp;/g, "&") : null;
      if (!vUrl && !aUrl) return await message.reply("❌ Media Smule tidak ditemukan.");
      await message.reply(`🎤 SMULE:\n${vUrl ? "🎬 Video:\n" + vUrl + "\n" : ""}${aUrl ? "🎧 Audio:\n" + aUrl : ""}`);
    } catch { await message.reply("❌ Gagal memproses link Smule."); }

  } else if (text === ".cekid") {
    await message.reply(`🆔 MID: ${senderMid}\nChat: ${chatId}`);

  } else if (text === ".admin") {
    const list = [`👑 Owner: ${myProfile.displayName} (${OWNER_MID})`];
    for (const mid of config.admins) list.push(`👤 Admin: ${mid}`);
    await message.reply(list.join("\n"));

  } else if (text.startsWith(".addadmin ") && isOwner) {
    const mid = rawText.slice(10).trim();
    if (mid && !(config.admins || []).includes(mid)) { config.admins.push(mid); saveConfig(); await message.reply(`✅ Admin ditambah: ${mid}`); }

  } else if (text.startsWith(".deladmin ") && isOwner) {
    const mid = rawText.slice(10).trim();
    config.admins = config.admins.filter(x => x !== mid); saveConfig(); await message.reply(`🗑️ Admin dihapus: ${mid}`);

  } else if (text === ".mode admin" && isAdmin) {
    config.adminOnly = true; saveConfig(); await message.reply("🔒 Mode: ADMIN ONLY");

  } else if (text === ".mode public" && isAdmin) {
    config.adminOnly = false; saveConfig(); await message.reply("🌐 Mode: PUBLIC");

  } else if (text === ".ping") {
    const s = Date.now(); await message.reply(`Pong! ⚡ (${Date.now() - s} ms)`);

  } else if (text === ".cek") {
    await message.reply("Selfbot aktif via Termux. ✅");

  } else if (text === ".runtime") {
    await message.reply(`⏱️ Aktif: ${formatRuntime(Date.now() - startTime)}`);

  } else if (text === ".waktu" || text === ".jam" || text === ".tanggal") {
    if (!config.fitur.waktu) return;
    await message.reply(`📅 ${getWaktuWIB()}`);

  } else if (text.startsWith(".cuaca ")) {
    if (!config.fitur.cuaca) return;
    const kota = rawText.slice(7).trim();
    try {
      const u = ["https://", "wttr.in/", encodeURIComponent(kota), "?format=j1"].join("");
      const cur = (await (await fetch(u)).json()).current_condition[0];
      await message.reply(`🌤️ CUACA ${kota.toUpperCase()}\n• ${cur.weatherDesc[0].value}\n• Suhu: ${cur.temp_C}°C | Lembap: ${cur.humidity}%`);
    } catch { await message.reply("❌ Gagal cek cuaca."); }

  } else if (text.startsWith(".sholat ")) {
    if (!config.fitur.sholat) return;
    const kota = rawText.slice(8).trim();
    try {
      const base = ["https://", "api.myquran.com/v2/sholat"].join("");
      const sJson = await (await fetch(`${base}/kota/cari/${encodeURIComponent(kota)}`)).json();
      if (!sJson.status || !sJson.data?.length) return await message.reply("❌ Kota tidak ditemukan.");
      const [thn, bln, tgl] = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }).split("-");
      const j = (await (await fetch(`${base}/jadwal/${sJson.data[0].id}/${thn}/${bln}/${tgl}`)).json()).data.jadwal;
      await message.reply(`🕌 SHOLAT ${sJson.data[0].lokasi}\n📅 ${j.tanggal}\nImsak ${j.imsak} | Subuh ${j.subuh}\nDzuhur ${j.dzuhur} | Ashar ${j.ashar}\nMaghrib ${j.maghrib} | Isya ${j.isya}`);
    } catch { await message.reply("❌ Gagal cek jadwal sholat."); }
  } else if (text === ".sider") {
    if (!config.fitur.sider) return;
    const data = siderData[chatId];
    if (!data?.aktif) return await message.reply("⚠️ Ketik .sider on dulu.");
    if (!data.pembaca.size) return await message.reply("👀 Belum ada pembaca.");
    const list = []; let no = 1;
    for (const mid of data.pembaca) {
      try { list.push(`${no++}. ${(await client.base.talk.getContact({ mid })).displayName}`); }
      catch { list.push(`${no++}. ${mid}`); }
    }
    await message.reply(`👀 SIDER:\n${list.join("\n")}`);

  } else if (text === ".setbg" || text === ".cover") {
    const replyId = message.raw?.relatedMessageId || message.relatedMessageId;
    if (!replyId) return await message.reply("⚠️ Reply/balas foto yang ingin dijadikan background lalu ketik .setbg");
    try {
      await message.reply("⏳ Mengunduh & mengganti background...");
      const media = await client.getMessageObsData(replyId);
      const blob = media instanceof Blob ? media : new Blob([media], { type: "image/jpeg" });
      const res = await client.uploadMyProfileBackground(blob);
      console.log("✅ .setbg sukses:", JSON.stringify(res));
      await message.reply("✅ Background profil berhasil diganti!");
    } catch (e) {
      console.log("❌ .setbg gagal:", e?.message || e);
      await message.reply("❌ Gagal ganti background: " + (e?.message || e));
    }
  } else if (text.startsWith(".say ")) {
    if (!config.fitur.say) return;
    const isi = rawText.slice(5).trim();
    if (isi) await message.reply(isi);
  }
});

console.log("Selfbot siap menerima perintah (.menu)...");
  try { await client.base.e2ee.registerE2EEKeyPair(); console.log("🔐 E2EE Aktif!"); } catch {}
await client.listen({ talk: true });

if (process.stdin.isTTY) process.stdin.setRawMode(false);
process.stdin.resume();
process.stdin.setEncoding("utf8");
let inputBuffer = "";
process.stdin.on("data", async (chunk) => {
  inputBuffer += chunk;
  if (!inputBuffer.includes("\n") && !inputBuffer.includes("\r")) return;
  const teks = inputBuffer.trim();
  inputBuffer = "";
  if (!teks) return;
  if (!global.lastReplyTarget) {
    console.log("⚠️ Belum ada chat PC masuk untuk dibalas.");
    return;
  }
  try {
    await client.base.talk.sendMessage({ to: global.lastReplyTarget, text: teks, e2ee: true });
    console.log("📤 Terkirim ke PC (No Read): " + teks);
  } catch {
    try {
      await client.base.talk.sendMessage({ to: global.lastReplyTarget, text: teks, e2ee: true });
      console.log("📤 Terkirim ke PC (No Read): " + teks);
    } catch (e) {
      console.log("❌ Gagal kirim:", e?.message || e);
    }
  }
});
