import { cariQuran } from "./quran.mjs";

export async function kirimStiker(client, chatId, stiker) {
  if (!stiker || !stiker.STKID || !stiker.STKPKGID) return;
  try {
    await client.base.talk.sendMessage({
      to: chatId,
      contentType: 7,
      contentMetadata: {
        STKID: String(stiker.STKID),
        STKPKGID: String(stiker.STKPKGID),
        STKVER: String(stiker.STKVER || "1")
      }
    });
  } catch (e) {
    console.log("Err kirim stiker:", e.message);
  }
}

async function tampilkanHasilSider(client, message, chatId, config, siderData) {
  if (!config.fitur.sider) {
    return await message.reply("❌ Fitur sider sedang OFF. Ketik .sider on dulu.");
  }
  const data = siderData[chatId];
  if (!data?.aktif) {
    return await message.reply("⚠️ Ketik .sider on terlebih dahulu untuk mulai memantau pembaca.");
  }
  if (!data.pembaca.size) {
    return await message.reply("👀 Belum ada yang terdeteksi membaca.");
  }
  const list = [];
  let no = 1;
  for (const mid of data.pembaca) {
    try {
      const c = await client.base.talk.getContact({ mid });
      list.push(`${no++}. ${c.displayName}`);
    } catch {
      list.push(`${no++}. ${mid}`);
    }
  }
  const header = config.teksSider || "👀 DAFTAR PEMBACA (SIDER):";
  const footer = config.teksSiderBawah ? `\n\n${config.teksSiderBawah}` : "";
  // Hanya mengirim tulisan/teks saja sesuai permintaan
  await message.reply(`${header}\n${list.join("\n")}${footer}`);
}

export async function handleExtraCommands({
  client, message, rawText, text, chatId, senderMid,
  OWNER_MID, isAdmin, config, saveConfig, siderData, pendingSticker
}) {
  const bolehAkses = isAdmin || (senderMid && senderMid === OWNER_MID) || Boolean(message.fromMe);
  if (pendingSticker[senderMid] || pendingSticker[OWNER_MID]) {
    console.log("DEBUG STIKER:", JSON.stringify({
      cType: message.contentType,
      rawType: message.raw?.contentType,
      meta: message.contentMetadata,
      rawMeta: message.raw?.contentMetadata,
      sticker: message.sticker
    }));
  }
  const cType = message.contentType ?? message.raw?.contentType;
  const meta = message.contentMetadata || message.raw?.contentMetadata || {};
  const stkId = meta.STKID || message.sticker?.id || message.raw?.sticker?.id;
  if (stkId && senderMid !== OWNER_MID) { global.lastFriendSticker = { STKID: String(stkId), STKPKGID: String(meta.STKPKGID || message.sticker?.packageId || "1"), STKVER: String(meta.STKVER || message.sticker?.version || "1") }; }
  const stkPkgId = meta.STKPKGID || message.sticker?.packageId || message.raw?.sticker?.packageId || "1";
  const stkVer = meta.STKVER || message.sticker?.version || message.raw?.sticker?.version || "1";

  // 1. Jika sedang mode simpan stiker (.settagstiker / .setsiderstiker)
  const pKey = pendingSticker[senderMid] ? senderMid : (pendingSticker[OWNER_MID] ? OWNER_MID : null);
  if (stkId && pKey) {
    const mode = pendingSticker[pKey];
    delete pendingSticker[senderMid]; delete pendingSticker[OWNER_MID];
    const dataStiker = { STKID: String(stkId), STKPKGID: String(stkPkgId), STKVER: String(stkVer) };
    if (mode === "tag") {
      config.stikerTag = dataStiker;
      saveConfig();
      await message.reply("✅ Stiker balasan TAG berhasil disimpan!");
    } else if (mode === "tagall") {
      config.stikerTriggerTagall = dataStiker;
      saveConfig();
      await message.reply("✅ Stiker pemicu TAGALL berhasil disimpan! Kirim stiker ini kapan saja di grup untuk memanggil semua member.");
    } else if (mode === "sider") {
      config.stikerTriggerSider = dataStiker;
      saveConfig();
      await message.reply("✅ Stiker pemicu cek SIDER berhasil disimpan! Kirim stiker ini kapan saja di grup untuk mengecek sider.");
    }
    return true;
  }

  // Cek apakah stiker yang dikirim cocok dengan stiker pemicu TAGALL
  if (stkId && config.stikerTriggerTagall && bolehAkses) {
    if (String(stkId) === String(config.stikerTriggerTagall.STKID)) {
      if (!config.fitur.tagall) {
        await message.reply("❌ Fitur Tagall sedang OFF. Ketik .tagall on dulu.");
        return true;
      }
      try {
        const chatData = await client.base.talk.getChats({ chatMids: [chatId] });
        const members = chatData.chats?.[0]?.extra?.groupExtra?.memberMids || {};
        const mids = Object.keys(members).filter((m) => m !== OWNER_MID);
        if (mids.length) {
          for (let i = 0; i < mids.length; i += 20) {
            const chunk = mids.slice(i, i + 20);
            let teks = "";
            const mentionees = [];
            chunk.forEach((m, idx) => {
              const tag = `@${idx + 1} `;
              mentionees.push({ S: String(teks.length), E: String(teks.length + tag.length - 1), M: m });
              teks += tag;
            });
            await client.base.talk.sendMessage({
              to: chatId,
              text: teks.trim(),
              contentMetadata: { MENTION: JSON.stringify({ MENTIONEES: mentionees }) }
            });
          }
        }
      } catch (e) {
        console.log("Err trigger stiker tagall:", e.message);
      }
      return true;
    }
  }

  // 2. Cek apakah stiker yang dikirim cocok dengan stiker pemicu SIDER
  if (cType === 7 && meta.STKID && config.stikerTriggerSider) {
    if (String(meta.STKID) === String(config.stikerTriggerSider.STKID)) {
      await tampilkanHasilSider(client, message, chatId, config, siderData);
      return true;
    }
  }

  if (text.trim().toLowerCase() === ".restart") {
    if (!bolehAkses) return true;
    await message.send("🔄 Menyegarkan bot...");
    const { spawn } = await import("child_process");
    spawn(process.argv[0], process.argv.slice(1), {
      detached: true,
      stdio: "inherit"
    }).unref();
    setTimeout(() => process.exit(0), 500);
    return true;
  }
  const cmdMasuk = (config.cmdMasuk || ".masuk").toLowerCase();
  const cmdKeluar = (config.cmdKeluar || ".keluar").toLowerCase();
  const txtLow = text.trim().toLowerCase();
  if (txtLow.startsWith(".setin ")) {
    if (!bolehAkses) return true;
    const baru = text.trim().slice(7).trim();
    if (!baru) return true;
    config.cmdMasuk = baru;
    saveConfig();
    await message.send("Perintah undang bot diubah menjadi: " + baru);
    return true;
  }
  if (txtLow.startsWith(".setout ")) {
    if (!bolehAkses) return true;
    const baru = text.trim().slice(8).trim();
    if (!baru) return true;
    config.cmdKeluar = baru;
    saveConfig();
    await message.send("Perintah keluar bot diubah menjadi: " + baru);
    return true;
  }
  if (txtLow === cmdMasuk) {
    if (!bolehAkses) return true;
    const me = client.base?.profile?.mid || "";
    if (me !== "u8bb9a8aab085fbc1ba40111db8cdbf62" && me !== "ude6422cbd04e63fa037485588d7b4633") {
      try {
        await client.base.talk.inviteIntoChat({ chatMid: chatId, targetUserMids: ["u8bb9a8aab085fbc1ba40111db8cdbf62", "ude6422cbd04e63fa037485588d7b4633"] });
        await message.send("Mengundang ohayo & Tanaka masuk grup!");
      } catch (e) {
        await message.send("Gagal mengundang bot: " + (e?.reason || e?.message || String(e)));
      }
    }
    return true;
  }
  if (txtLow === cmdKeluar) {
    if (!bolehAkses) return true;
    const me = client.base?.profile?.mid || "";
    if (me === "u8bb9a8aab085fbc1ba40111db8cdbf62" || me === "ude6422cbd04e63fa037485588d7b4633") {
      try {
        await message.send("Pamit keluar grup...");
        await client.base.talk.deleteSelfFromChat({ request: { reqSeq: 0, chatMid: chatId } });
      } catch (e) {}
    }
    return true;
  }
  if (txtLow === ".gost on" || txtLow === ".gost off") {
    if (!bolehAkses) return true;
    config.ghostGuard = (txtLow === ".gost on");
    saveConfig();
    await message.send(config.ghostGuard ? "GHOST GUARD AKTIF (stay di pending)" : "GHOST GUARD NONAKTIF)");
    return true;
  }
  if (text === ".protect on" || text === ".protect off") {
    if (!bolehAkses) return true;
    const st = text === ".protect on";
    if (!config.protectRooms) config.protectRooms = {};
    config.protectRooms[chatId] = st;
    saveConfig();
    await message.send(st ? "Bot ready! Proteksi grup aktif" : "Proteksi grup dimatikan");
    return true;
  }

  // === PAKET FITUR GRUP & PROTEKSI (PRIORITAS UTAMA) ===
  {
    const teksKecil = text.trim().toLowerCase();
    const isOwnerOrAdmin = senderMid === OWNER_MID || (config.admins || []).includes(senderMid);
    const msgId = message?.raw?.id || message?.id;

    const autoUnsend = async () => {
      if (!msgId) {
        console.log("⚠️ autoUnsend: msgId tidak ditemukan", Object.keys(message?.raw || {}));
        return;
      }
      await new Promise(r => setTimeout(r, 600));
      try {
        await client.base.talk.unsendMessage({ messageId: String(msgId) });
      } catch (e1) {
        try {
          if (typeof client.unsendMessage === "function") {
            await client.unsendMessage({ messageId: String(msgId) });
          } else {
            console.log("❌ Gagal autoUnsend:", e1?.reason || e1?.message || e1);
          }
        } catch (e2) {
          console.log("❌ Gagal autoUnsend:", e2?.reason || e2?.message || e2);
        }
      }
    };

    const ambilTargets = () => {
      let list = [];
      const meta = message?.raw?.contentMetadata || message?.contentMetadata || message?.rawMessage?.contentMetadata || {};
      if (meta.MENTION) {
        try {
          const mData = typeof meta.MENTION === "string" ? JSON.parse(meta.MENTION) : meta.MENTION;
          list = (mData.MENTIONEES || []).map(x => x.M).filter(Boolean);
        } catch {}
      }
      if (!list.length && Array.isArray(message?.mentions)) {
        list = message.mentions.map(x => x.mid || x.M || x).filter(Boolean);
      }
      return [...new Set(list)];
    };

    // 1. .kick / .vkick (Otomatis Unsend Pesan Perintah)
    if (teksKecil.startsWith(".kick ") || teksKecil === ".kick" || teksKecil.startsWith(".vkick ") || teksKecil === ".vkick") {
      if (!bolehAkses && !isOwnerOrAdmin) return true;
      const targets = ambilTargets().filter(m => m !== OWNER_MID && !(config.admins || []).includes(m));
      if (!targets.length) {
        await message.reply("⚠️ Tag anggota yang ingin dikeluarkan: .kick @nama");
        return true;
      }
      try {
        await client.base.talk.deleteOtherFromChat({ request: { reqSeq: 0, chatMid: chatId, targetUserMids: targets } });
        await autoUnsend();
      } catch (e) {
        await message.reply("❌ Gagal kick: " + (e?.reason || e?.message || String(e)));
      }
      return true;
    }

    // 2. .invite / .undang (Otomatis Unsend Pesan Perintah)
    if (teksKecil.startsWith(".invite ") || teksKecil === ".invite" || teksKecil.startsWith(".undang ") || teksKecil === ".undang") {
      if (!bolehAkses && !isOwnerOrAdmin) return true;
      const targets = ambilTargets();
      if (!targets.length) {
        await message.reply("⚠️ Tag pengguna yang ingin diundang: .invite @nama");
        return true;
      }
      try {
        await client.base.talk.inviteIntoChat({ request: { reqSeq: 0, chatMid: chatId, targetUserMids: targets } });
        await autoUnsend();
      } catch (e) {
        await message.reply("❌ Gagal mengundang: " + (e?.reason || e?.message || String(e)));
      }
      return true;
    }

    // 3. .ginfo / .infogrup
    if (teksKecil === ".ginfo" || teksKecil === ".infogrup") {
      if (!bolehAkses && !isOwnerOrAdmin) return true;
      try {
        const res = await client.base.talk.getChats({ chatMids: [chatId] });
        const chat = res?.chats?.[0];
        if (!chat) {
          await message.reply("⚠️ Data grup tidak ditemukan (pastikan dijalankan di dalam grup).");
          return true;
        }
        const namaGrup = chat.chatName || "-";
        const extra = chat.extra?.groupExtra || {};
        const jmlAnggota = Object.keys(extra.memberMids || {}).length || (chat.memberMids?.length || 0);
        const jmlPending = Object.keys(extra.inviteeMids || {}).length || (chat.inviteeMids?.length || 0);
        const creatorMid = extra.creator || "-";
        let namaCreator = creatorMid;
        if (creatorMid !== "-") {
          try {
            const cRes = await client.base.talk.getContacts({ request: { mids: [creatorMid] } });
            if (cRes?.contacts?.[0]?.displayName) namaCreator = cRes.contacts[0].displayName;
          } catch {}
        }
        const linkStatus = extra.preventedJoinByTicket === false ? "Terbuka (ON)" : "Tertutup (OFF)";

        const infoTeks = [
          "◈ INFO GRUP",
          "• Nama : " + namaGrup,
          "• ID : " + chatId,
          "• Anggota : " + jmlAnggota + " orang",
          "• Pending : " + jmlPending + " orang",
          "• Pembuat : " + namaCreator,
          "• Link Undangan : " + linkStatus
        ].join("\n");
        await message.reply(infoTeks);
      } catch (e) {
        await message.reply("❌ Gagal mengambil info grup: " + (e?.reason || e?.message || String(e)));
      }
      return true;
    }

    // 3b. .unsend (All / 1-20 / Reply), .autounsend on/off, & .setunsend <detik>
    if (teksKecil.startsWith(".setunsend ")) {
      if (!bolehAkses && !isOwnerOrAdmin) return true;
      const detik = parseInt(teksKecil.split(/\s+/)[1], 10);
      if (isNaN(detik) || detik < 1 || detik > 60) {
        await message.reply("⚠️ Masukkan jeda antara 1 sampai 60 detik (contoh: .setunsend 5)");
        return true;
      }
      config.autoUnsendDelay = detik;
      if (typeof saveConfig === "function") saveConfig();
      await message.reply("✅ Jeda .autounsend diatur menjadi: " + detik + " detik.");
      return true;
    }

    const mAutoUnsend = teksKecil.match(/^\.autounsend\s+(on|off)$/);
    if (mAutoUnsend) {
      if (!bolehAkses && !isOwnerOrAdmin) return true;
      const nyala = mAutoUnsend[1] === "on";
      if (!config.autoUnsendRooms) config.autoUnsendRooms = {};
      config.autoUnsendRooms[chatId] = nyala;
      if (typeof saveConfig === "function") saveConfig();
      const detikSekarang = config.autoUnsendDelay || 3;
      await message.reply(nyala
        ? "✅ Auto-unsend di room ini: ON (pesan otomatis ditarik setelah " + detikSekarang + " detik)."
        : "🛑 Auto-unsend di room ini: OFF.");
      return true;
    }

    if (teksKecil === ".unsend" || teksKecil === ".unsendall" || teksKecil.startsWith(".unsend ")) {
      if (!bolehAkses && !isOwnerOrAdmin) return true;

      if (teksKecil === ".unsendall" || teksKecil === ".unsend all") {
        const listSemua = (global._mySentMsgs?.[chatId] || []).filter(id => id !== String(msgId)).reverse();
        if (!listSemua.length) {
          await message.reply("⚠️ Tidak ada riwayat pesan yang tersimpan di room ini untuk di-unsend.");
          return true;
        }
        for (const tid of listSemua) {
          try {
            await client.base.talk.unsendMessage({ messageId: String(tid) });
            await new Promise(r => setTimeout(r, 350));
          } catch {}
        }
        global._mySentMsgs[chatId] = [];
        await autoUnsend();
        return true;
      }

      const replyId = message?.raw?.relatedMessageId || message?.relatedMessageId;
      if (replyId) {
        try {
          await client.base.talk.unsendMessage({ messageId: String(replyId) });
          await autoUnsend();
        } catch (e) {
          await message.reply("❌ Gagal unsend: " + (e?.reason || e?.message || String(e)));
        }
        return true;
      }

      const argStr = teksKecil.split(/\s+/)[1];
      const jml = parseInt(argStr || "1", 10);
      if (isNaN(jml) || jml < 1 || jml > 20) {
        await message.reply("⚠️ Reply pesan target, atau ketik: .unsend 1-20 atau .unsend all");
        return true;
      }

      const listChat = (global._mySentMsgs?.[chatId] || []).filter(id => id !== String(msgId));
      const targetIds = listChat.slice(-jml).reverse();
      if (!targetIds.length) {
        await message.reply("⚠️ Tidak ada riwayat pesan terakhir untuk di-unsend.");
        return true;
      }

      for (const tid of targetIds) {
        try {
          await client.base.talk.unsendMessage({ messageId: String(tid) });
          await new Promise(r => setTimeout(r, 350));
        } catch {}
      }
      global._mySentMsgs[chatId] = listChat.filter(id => !targetIds.includes(id));
      await autoUnsend();
      return true;
    }

    // 3c. .clearchat / .cc (Hapus riwayat chat di akun bot)
    if (teksKecil === ".clearchat" || teksKecil === ".cc") {
      if (!bolehAkses && !isOwnerOrAdmin) return true;
      try {
        if (typeof client.base.talk.removeAllMessages === "function") {
          await client.base.talk.removeAllMessages({ request: { reqSeq: 0, lastMessageId: msgId || "0" } });
        }
        await message.reply("🧹 Riwayat chat berhasil dibersihkan dari sisi bot.");
      } catch (e) {
        await message.reply("❌ Gagal clear chat: " + (e?.reason || e?.message || String(e)));
      }
      return true;
    }

    // 3d. .clearban / .cb (Kosongkan seluruh daftar ban/blacklist)
    if (teksKecil === ".clearban" || teksKecil === ".cb") {
      if (!bolehAkses && !isOwnerOrAdmin) return true;
      const jml = Array.isArray(config.banList) ? config.banList.length : 0;
      config.banList = [];
      if (typeof saveConfig === "function") saveConfig();
      await message.reply("✅ Daftar ban berhasil dikosongkan (" + jml + " akun dihapus dari blacklist).");
      return true;
    }

    // 3e. .spamcall & .stopcall (Manual wajib angka 2-5)
    if (teksKecil === ".stopcall") {
      if (!bolehAkses && !isOwnerOrAdmin) return true;
      if (!config.stopCallFlag) config.stopCallFlag = {};
      config.stopCallFlag[chatId] = true;
      await message.reply("🛑 Spam call dihentikan.");
      return true;
    }

    if (teksKecil === ".spamcall" || teksKecil.startsWith(".spamcall ")) {
      if (!bolehAkses && !isOwnerOrAdmin) return true;
      if (!chatId.startsWith("c")) {
        await message.reply("⚠️ Perintah .spamcall hanya bisa digunakan di dalam grup.");
        return true;
      }
      const argStr = teksKecil.split(/\s+/)[1];
      const jumlah = parseInt(argStr, 10);
      if (!argStr || isNaN(jumlah) || jumlah < 2 || jumlah > 5) {
        await message.reply("⚠️ Masukkan jumlah panggilan manual (2-5), contoh: .spamcall 3");
        return true;
      }
      if (!config.stopCallFlag) config.stopCallFlag = {};
      config.stopCallFlag[chatId] = false;

      await message.reply("📞 Memulai panggilan grup " + jumlah + "x (ketik .stopcall untuk berhenti)...");
      (async () => {
        for (let i = 0; i < jumlah; i++) {
          if (config.stopCallFlag[chatId]) break;
          try {
            if (typeof client.base?.call?.acquireGroupCallRoute === "function") {
              await client.base.call.acquireGroupCallRoute({ chatMid: chatId, mediaType: 1 });
            } else if (typeof client.acquireGroupCallRoute === "function") {
              await client.acquireGroupCallRoute({ chatMid: chatId, mediaType: 1 });
            } else {
              await message.reply("⚠️ Versi library LINEJS ini tidak mendukung API group call.");
              break;
            }
          } catch (e) {
            await message.reply("❌ Panggilan terhenti: " + (e?.reason || e?.message || String(e)));
            break;
          }
          if (i < jumlah - 1) await new Promise(r => setTimeout(r, 2000));
        }
      })();
      return true;
    }

    // 3f. Manajemen Whitelist (.addwl, .delwl, .listwl)
    if (teksKecil.startsWith(".addwl ") || teksKecil === ".addwl") {
      if (!bolehAkses && !isOwnerOrAdmin) return true;
      let targets = ambilTargets();
      const midCocok = text.match(/u[0-9a-f]{32}/gi);
      if (midCocok && midCocok.length) targets = [...new Set([...targets, ...midCocok])];
      if (!targets.length) {
        await message.reply("⚠️ Tag pengguna atau masukkan MID untuk whitelist: .addwl @nama");
        return true;
      }
      if (!Array.isArray(config.whitelist)) config.whitelist = [];
      let ditambah = 0;
      for (const m of targets) {
        if (!config.whitelist.includes(m)) {
          config.whitelist.push(m);
          ditambah++;
        }
      }
      if (typeof saveConfig === "function") saveConfig();
      await message.reply("🛡️ " + ditambah + " akun ditambahkan ke Whitelist proteksi.");
      return true;
    }

    if (teksKecil.startsWith(".delwl ") || teksKecil === ".delwl") {
      if (!bolehAkses && !isOwnerOrAdmin) return true;
      let targets = ambilTargets();
      const midCocok = text.match(/u[0-9a-f]{32}/gi);
      if (midCocok && midCocok.length) targets = [...new Set([...targets, ...midCocok])];
      if (!targets.length) {
        await message.reply("⚠️ Tag pengguna atau masukkan MID untuk dihapus dari whitelist: .delwl @nama");
        return true;
      }
      if (!Array.isArray(config.whitelist)) config.whitelist = [];
      const awal = config.whitelist.length;
      config.whitelist = config.whitelist.filter(m => !targets.includes(m));
      if (typeof saveConfig === "function") saveConfig();
      await message.reply("🗑️ " + (awal - config.whitelist.length) + " akun dihapus dari Whitelist.");
      return true;
    }

    if (teksKecil === ".listwl") {
      if (!bolehAkses && !isOwnerOrAdmin) return true;
      const list = Array.isArray(config.whitelist) ? config.whitelist : [];
      if (!list.length) {
        await message.reply("📋 Daftar Whitelist masih kosong.");
        return true;
      }
      const baris = [];
      for (let i = 0; i < list.length; i++) {
        let nama = list[i];
        try {
          const c = await client.base.talk.getContacts({ request: { mids: [list[i]] } });
          if (c?.contacts?.[0]?.displayName) nama = c.contacts[0].displayName + " (" + list[i].slice(0, 8) + "...)";
        } catch {}
        baris.push((i + 1) + ". " + nama);
      }
      await message.reply("🛡️ DAFTAR WHITELIST:\n" + baris.join("\n"));
      return true;
    }

    // 4. Saklar .welc, .bye, .protect, .prokick, .prourl, .proinvite, .proqr, .proname
    const mSaklar = teksKecil.match(/^\.(welc|bye|protect|prokick|prourl|proinvite|proqr|proname)\s+(on|off)$/);
    if (mSaklar) {
      if (!bolehAkses && !isOwnerOrAdmin) return true;
      const fiturNama = mSaklar[1] === "proinv" ? "proinvite" : mSaklar[1];
      const nyala = mSaklar[2] === "on";
      if (!config.grupFitur) config.grupFitur = {};
      if (!config.grupFitur[chatId]) config.grupFitur[chatId] = {};

      if (fiturNama === "protect") {
        ["prokick", "prourl", "proinvite", "proqr", "proname"].forEach(k => {
          config.grupFitur[chatId][k] = nyala;
        });
        if (!config.protectRooms) config.protectRooms = {};
        config.protectRooms[chatId] = nyala;
      } else {
        config.grupFitur[chatId][fiturNama] = nyala;
        if (["prokick", "prourl", "proinvite", "proqr", "proname"].includes(fiturNama) && nyala) {
          if (!config.protectRooms) config.protectRooms = {};
          config.protectRooms[chatId] = true;
        }
      }
      if (typeof saveConfig === "function") saveConfig();
      await message.reply("✅ Fitur ." + fiturNama + " di grup ini: " + (nyala ? "ON" : "OFF"));
      return true;
    }
  }

  // 3. Pengaturan Nama Perintah & Stiker Sider
  if (text.startsWith(".setcmdsider ") && bolehAkses) {
    let namaBaru = rawText.slice(13).trim().toLowerCase().replace(/\s+/g, "");
    if (!namaBaru) return true;
    if (!namaBaru.startsWith(".")) namaBaru = "." + namaBaru;
    config.cmdSider = namaBaru;
    saveConfig();
    await message.reply(`✅ Nama perintah cek sider diubah menjadi: ${namaBaru}\n(Perintah .sider juga tetap bisa dipakai).`);
    return true;
  }
  if (text === ".setsiderstiker" && bolehAkses) {
    pendingSticker[pKey] = "sider";
    await message.reply("🎨 Silakan kirim 1 stiker sekarang untuk dijadikan tombol/pemicu cek SIDER.");
    return true;
  }
  if (text === ".delsiderstiker" && bolehAkses) {
    delete config.stikerTriggerSider;
    saveConfig();
    await message.reply("🗑️ Stiker pemicu SIDER dihapus.");
    return true;
  }

  // 4. Edit Tulisan Atas & Bawah Hasil Sider
  if (text.startsWith(".setsider ") && bolehAkses) {
    const isi = rawText.slice(7).trim();
    if (isi) {
      config.teksSider = isi;
      saveConfig();
      await message.reply(`✅ Tulisan pembuka SIDER diubah menjadi:\n${isi}`);
    }
    return true;
  }
  if (text.startsWith(".setsiderbawah ") && bolehAkses) {
    const isi = rawText.slice(15).trim();
    config.teksSiderBawah = isi === "off" ? "" : isi;
    saveConfig();
    await message.reply(isi === "off" ? "🗑️ Tulisan penutup SIDER dihapus." : `✅ Tulisan penutup SIDER diubah menjadi:\n${isi}`);
    return true;
  }

  // 5. Pengaturan Stiker Tag
  if ((text === ".settagstiker" || text === ".settag stiker" || text === ".settag sticker") && bolehAkses) {
    pendingSticker[pKey] = "tag";
    await message.reply("🎨 Silakan kirim 1 stiker sekarang untuk dijadikan balasan saat kamu di-tag.");
    return true;
  }
  if (text === ".deltagstiker" && bolehAkses) {
    delete config.stikerTag;
    saveConfig();
    await message.reply("🗑️ Stiker balasan TAG dihapus.");
    return true;
  }

  if ((text === ".setstikertagall" || text === ".setstiker tagall") && bolehAkses) {
    pendingSticker[pKey] = "tagall";
    await message.reply("🎨 Silakan kirim 1 stiker sekarang untuk dijadikan pemicu TAGALL otomatis di grup.");
    return true;
  }
  if ((text === ".delstikertagall" || text === ".delstiker tagall") && bolehAkses) {
    delete config.stikerTriggerTagall;
    saveConfig();
    await message.reply("🗑️ Stiker pemicu TAGALL dihapus.");
    return true;
  }

  // 6. Jalankan Cek Sider (.sider atau nama custom seperti .cctv / .intip)
  const customCmd = (config.cmdSider || ".sider").toLowerCase();
  if (text === ".sider" || text === customCmd) {
    await tampilkanHasilSider(client, message, chatId, config, siderData);
    return true;
  }

  // Toggle Tagall ON / OFF
  if ((text === ".tagall on" || text === ".taggal on") && bolehAkses) {
    config.fitur.tagall = true;
    saveConfig();
    await message.reply("✅ Fitur Tagall sekarang ON.");
    return true;
  }
  if ((text === ".tagall off" || text === ".taggal off") && bolehAkses) {
    config.fitur.tagall = false;
    saveConfig();
    await message.reply("❌ Fitur Tagall sekarang OFF.");
    return true;
  }

  // Pemicu cepat Tagall pakai emoji 📣 atau .t
  if ((text === "📣" || text === ".t") && bolehAkses) {
    text = ".tagall";
  }

  // Ambil stiker terakhir dari teman tanpa perlu reply
  if ((text === ".ambil" || text === ".copystiker") && bolehAkses) {
    if (global.lastFriendSticker && global.lastFriendSticker.STKID) {
      config.stikerTag = { ...global.lastFriendSticker };
      saveConfig();
      await message.reply("✅ Stiker terakhir dari teman berhasil disimpan jadi stiker TAGALL!");
    } else {
      await message.reply("⚠️ Belum ada stiker dari teman yang masuk sejak bot nyala. Minta teman kirim 1 stiker dulu.");
    }
    return true;
  }

  // Saklar Global Protect Kick di semua room
  if (text === ".protectkick on" && bolehAkses) {
    config.fitur.protectkick = true;
    saveConfig();
    await message.reply("🛡️ Anti-Kick Global sekarang ON di semua room!");
    return true;
  }
  if (text === ".protectkick off" && bolehAkses) {
    config.fitur.protectkick = false;
    saveConfig();
    await message.reply("⚠️ Anti-Kick Global sekarang OFF.");
    return true;
  }

  // Simpan tiket grup diam-diam untuk jalur darurat Anti-Kick Auto-Rejoin
  if (text === ".savetiket" && bolehAkses) {
    try {
      if (!String(chatId).startsWith("c")) {
        await message.reply("⚠️ Perintah ini hanya untuk di dalam grup.");
        return true;
      }
      const res = await client.base.talk.getChats({ chatMids: [chatId] });
      const chat = res?.chats?.[0];
      if (!chat?.extra?.groupExtra) {
        await message.reply("⚠️ Gagal membaca data grup.");
        return true;
      }
      if (chat.extra.groupExtra.preventedJoinByTicket) {
        chat.extra.groupExtra.preventedJoinByTicket = false;
        await client.base.talk.updateChat({ request: { reqSeq: 0, chat, updatedAttribute: 4 } });
      }
      const tRes = await client.base.talk.reissueChatTicket({ request: { reqSeq: 0, groupMid: chatId } });
      const ticketId = tRes?.ticketId || tRes;

      if (ticketId && typeof ticketId === "string") {
        if (!config.groupTickets) config.groupTickets = {};
        config.groupTickets[chatId] = ticketId;
        saveConfig();
        await message.reply("🔐 Tiket darurat grup aktif & valid (" + ticketId + ")! Siap tahan 25x kick.");
      } else {
        await message.reply("⚠️ Gagal mengambil tiket: " + JSON.stringify(tRes));
      }
    } catch (e) {
      await message.reply("❌ Error tiket: " + e.message);
    }
    return true;
  }

  // Saklar Global Protect Kick di semua room
  if (text === ".protectkick on" && bolehAkses) {
    config.fitur.protectkick = true;
    saveConfig();
    await message.reply("🛡️ Anti-Kick Global sekarang ON di semua room!");
    return true;
  }
  if (text === ".protectkick off" && bolehAkses) {
    config.fitur.protectkick = false;
    saveConfig();
    await message.reply("⚠️ Anti-Kick Global sekarang OFF.");
    return true;
  }

  // Simpan tiket grup diam-diam untuk jalur darurat Anti-Kick Auto-Rejoin
  if (text === ".savetiket" && bolehAkses) {
    try {
      if (!String(chatId).startsWith("c")) {
        await message.reply("⚠️ Perintah ini hanya untuk di dalam grup.");
        return true;
      }
      const res = await client.base.talk.getChats({ chatMids: [chatId] });
      const chat = res?.chats?.[0];
      if (!chat?.extra?.groupExtra) {
        await message.reply("⚠️ Gagal membaca data grup.");
        return true;
      }
      chat.extra.groupExtra.preventedJoinByTicket = false;
      await client.base.talk.updateChat({ request: { reqSeq: 0, chat, updatedAttribute: 4 } });

      const tRes = await client.base.talk.reissueChatTicket({ request: { reqSeq: 0, groupMid: chatId } });
      const ticketId = tRes?.ticketId || tRes;

      chat.extra.groupExtra.preventedJoinByTicket = false;
      await client.base.talk.updateChat({ request: { reqSeq: 0, chat, updatedAttribute: 4 } });

      if (ticketId && typeof ticketId === "string") {
        if (!config.groupTickets) config.groupTickets = {};
        config.groupTickets[chatId] = ticketId;
        saveConfig();
        await message.reply("🔐 Tiket darurat grup aktif & siap tempur! (Jangan tutup/buka QR manual agar tiket tidak hangus).");
      } else {
        await message.reply("⚠️ Gagal mengambil tiket: " + JSON.stringify(tRes));
      }
    } catch (e) {
      await message.reply("❌ Error tiket: " + e.message);
    }
    return true;
  }

  // Saklar Global Protect Kick di semua room
  if (text === ".protectkick on" && bolehAkses) {
    config.fitur.protectkick = true;
    saveConfig();
    await message.reply("🛡️ Anti-Kick Global sekarang ON di semua room!");
    return true;
  }
  if (text === ".protectkick off" && bolehAkses) {
    config.fitur.protectkick = false;
    saveConfig();
    await message.reply("⚠️ Anti-Kick Global sekarang OFF.");
    return true;
  }

  // Simpan tiket grup diam-diam untuk jalur darurat Anti-Kick Auto-Rejoin
  if (text === ".savetiket" && bolehAkses) {
    try {
      if (!String(chatId).startsWith("c")) {
        await message.reply("⚠️ Perintah ini hanya untuk di dalam grup.");
        return true;
      }
      const res = await client.base.talk.getChats({ chatMids: [chatId] });
      const chat = res?.chats?.[0] || res?.[0];
      if (chat?.extra?.groupExtra) {
        chat.extra.groupExtra.preventedJoinByTicket = false;
        await client.base.talk.updateChat({ chat, updatedAttribute: 4 });
      }
      const tRes = await client.base.talk.reissueChatTicket({ groupMid: chatId });
      const ticketId = tRes?.ticketId || tRes;
      if (chat?.extra?.groupExtra) {
        chat.extra.groupExtra.preventedJoinByTicket = true;
        await client.base.talk.updateChat({ chat, updatedAttribute: 4 });
      }

      if (ticketId && typeof ticketId === "string") {
        if (!config.groupTickets) config.groupTickets = {};
        config.groupTickets[chatId] = ticketId;
        saveConfig();
        await message.reply("🔐 Tiket darurat grup berhasil disimpan (pintu QR tetap terkunci aman).");
      } else {
        await message.reply("⚠️ Gagal mengambil tiket grup: " + JSON.stringify(tRes));
      }
    } catch (e) {
      await message.reply("❌ Error tiket: " + e.message);
    }
    return true;
  }

  // Saklar Global Protect Kick di semua room
  if (text === ".protectkick on" && bolehAkses) {
    config.fitur.protectkick = true;
    saveConfig();
    await message.reply("🛡️ Anti-Kick Global sekarang ON di semua room!");
    return true;
  }
  if (text === ".protectkick off" && bolehAkses) {
    config.fitur.protectkick = false;
    saveConfig();
    await message.reply("⚠️ Anti-Kick Global sekarang OFF.");
    return true;
  }

  // Simpan tiket grup diam-diam untuk jalur darurat Anti-Kick Auto-Rejoin
  if (text === ".savetiket" && bolehAkses) {
    try {
      const res = await client.base.talk.getChats({ request: { chatMids: [chatId] } });
      const chat = res?.chats?.[0];
      if (!chat?.extra?.groupExtra) {
        await message.reply("⚠️ Perintah ini hanya untuk di dalam grup.");
        return true;
      }
      // Buka tiket sementara, ambil kode tiket, lalu tutup kembali pintu tiket agar aman
      chat.extra.groupExtra.preventedJoinByTicket = false;
      await client.base.talk.updateChat({ chat, updatedAttribute: 4 });
      const tRes = await client.base.talk.reissueChatTicket({ groupMid: chatId });
      const ticketId = tRes?.ticketId;
      chat.extra.groupExtra.preventedJoinByTicket = true;
      await client.base.talk.updateChat({ chat, updatedAttribute: 4 });

      if (ticketId) {
        if (!config.groupTickets) config.groupTickets = {};
        config.groupTickets[chatId] = ticketId;
        saveConfig();
        await message.reply("🔐 Tiket darurat grup berhasil disimpan (pintu QR tetap terkunci aman). Jika kamu di-kick, bot otomatis masuk lagi & kick balik pelaku!");
      } else {
        await message.reply("⚠️ Gagal mengambil tiket grup.");
      }
    } catch (e) {
      await message.reply("❌ Error tiket: " + e.message);
    }
    return true;
  }

  // 7. Tagall Grup (Stiker + Invisible Mention tanpa tulisan)
  if (text === ".tagall" || text === ".taggal" || text.startsWith(".tagall ") || text.startsWith(".taggal ")) {
    if (!bolehAkses) return true;
    if (!config.fitur.tagall) {
      await message.reply("❌ Fitur Tagall sedang OFF. Ketik .tagall on dulu.");
      return true;
    }
    try {
      const chatData = await client.base.talk.getChats({ chatMids: [chatId] });
      const members = chatData.chats?.[0]?.extra?.groupExtra?.memberMids || {};
      const mids = Object.keys(members).filter((m) => m !== OWNER_MID);
      if (!mids.length) {
        await message.reply("⚠️ Perintah .tagall hanya bisa dipakai di dalam grup.");
        return true;
      }

      // 2. Kirim Mention standar LINE (setelah stiker)
      for (let i = 0; i < mids.length; i += 20) {
        const chunk = mids.slice(i, i + 20);
        let teks = "";
        const mentionees = [];
        chunk.forEach((m, idx) => {
          const tag = `@${idx + 1} `;
          mentionees.push({ S: String(teks.length), E: String(teks.length + tag.length - 1), M: m });
          teks += tag;
        });
        await client.base.talk.sendMessage({
          to: chatId,
          text: teks.trim(),
          contentMetadata: { MENTION: JSON.stringify({ MENTIONEES: mentionees }) }
        });
      }
    } catch (e) {
      console.log("Err tagall:", e.message);
      await message.reply("❌ Gagal melakukan tagall.");
    }
    return true;
  }

  // 8. Al-Quran (Teks Ayat + Kirim Voice Note via client.sendAudio)
  if (text === ".quran" || text.startsWith(".quran ")) {
    if (!config.fitur.quran) {
      await message.reply("❌ Fitur Quran sedang OFF.");
      return true;
    }
    const q = rawText.replace(/^\.quran\s*/i, "").trim();
    try {
      const hasil = await cariQuran(q);
      const teksKirim = typeof hasil === "string" ? hasil : hasil.teks;
      const audioUrl = typeof hasil === "object" ? hasil.audioUrl : null;
      await message.reply(teksKirim);

      if (audioUrl) {
        try {
          const mp3Res = await fetch(audioUrl);
          const audioBlob = new Blob([await mp3Res.arrayBuffer()], { type: "audio/m4a" });
          if (typeof client.sendAudio === "function") {
            await client.sendAudio(chatId, audioBlob, "voice.m4a", 15000);
          } else if (typeof message.send === "function") {
            await message.send({ contentType: 3, file: audioBlob, filename: "voice.m4a", contentMetadata: { AUDLEN: "15000" } });
          } else {
            console.log("Client keys:", Object.getOwnPropertyNames(Object.getPrototypeOf(client)));
            await message.reply("🎧 Audio MP3:\n" + audioUrl);
          }
        } catch (errA) {
          console.log("Err Voice Note:", errA.message);
          await message.reply("🎧 Putar Audio:\n" + audioUrl);
        }
      }
    } catch (e) {
      console.log("Err quran:", e.message);
      await message.reply("❌ Gagal mengambil ayat Al-Quran.");
    }
    return true;
  }

  // --- FITUR MODERASI GRUP (.kick / .ban / .unban / .banlist) ---
  const getTargetMids = (rawCmd) => {
    const meta = message.contentMetadata || message.raw?.contentMetadata || {};
    let mids = [];
    if (meta.MENTION) {
      try {
        const parsed = JSON.parse(meta.MENTION);
        if (Array.isArray(parsed.MENTIONEES)) {
          mids = parsed.MENTIONEES.map(m => m.M).filter(Boolean);
        }
      } catch {}
    }
    if (!mids.length) {
      const arg = rawText.slice(rawCmd.length).trim();
      if (arg.startsWith("u") && arg.length > 20) mids.push(arg);
    }
    return [...new Set(mids)];
  };

  if (text.toLowerCase().startsWith(".kick ") || text.toLowerCase() === ".kick") {
    const isOwnerOrAdmin = isOwn || senderMid === OWNER_MID || (config.admins || []).includes(senderMid);
    if (!bolehAkses && !isOwnerOrAdmin) return true;

    let targets = typeof getTargetMids === "function" ? getTargetMids(".kick") : [];
    if (!targets.length && message?.contentMetadata?.MENTION) {
      try {
        const mData = JSON.parse(message.contentMetadata.MENTION);
        targets = (mData.MENTIONEES || []).map(x => x.M).filter(Boolean);
      } catch {}
    }
    targets = [...new Set(targets)].filter(m => m !== OWNER_MID && !(config.admins || []).includes(m));

    if (!targets.length) {
      await message.reply("⚠️ Tag anggota yang ingin dikeluarkan: .kick @nama");
      return true;
    }
    try {
      if (typeof client.deleteOtherFromChat === "function") {
        await client.deleteOtherFromChat({ chatMid: chatId, targetUserMids: targets });
      } else {
        await client.base.talk.deleteOtherFromChat({ request: { reqSeq: 0, chatMid: chatId, targetUserMids: targets } });
      }
      await message.reply("👢 Berhasil mengeluarkan " + targets.length + " anggota.");
    } catch (e) {
      console.error("❌ Err Kick Detail:", e);
      await message.reply("❌ Gagal kick: " + (e?.reason || e?.message || String(e)));
    }
    return true;
  }

  if (text.startsWith(".ban ") || text === ".ban") {
    if (!bolehAkses) return true;
    if (!Array.isArray(config.banList)) config.banList = [];
    const targets = getTargetMids(".ban").filter(m => m !== OWNER_MID && !config.admins.includes(m));
    if (!targets.length) {
      await message.reply("⚠️ Tag anggota yang ingin di-ban: .ban @nama");
      return true;
    }
    for (const mid of targets) {
      if (!config.banList.includes(mid)) config.banList.push(mid);
    }
    saveConfig();
    try {
      await client.base.talk.deleteOtherFromChat({ request: { reqSeq: 0, chatMid: chatId, targetUserMids: targets } });
    } catch {}
    await message.send("\u200B🚫 " + targets.length + " akun ditambahkan ke daftar BAN & dikeluarkan.");
    return true;
  }

  if (text.startsWith(".unban ") || text === ".unban") {
    if (!bolehAkses) return true;
    if (!Array.isArray(config.banList)) config.banList = [];
    const arg = rawText.slice(6).trim();
    const targets = getTargetMids(".unban");
    if (!targets.length && /^\d+$/.test(arg)) {
      const idx = parseInt(arg, 10) - 1;
      if (config.banList[idx]) targets.push(config.banList[idx]);
    }
    if (!targets.length) {
      await message.reply("⚠️ Gunakan: .unban @nama atau .unban <nomor_urut_banlist>");
      return true;
    }
    config.banList = config.banList.filter(m => !targets.includes(m));
    saveConfig();
    await message.send("\u200B✅ Akun berhasil dihapus dari daftar BAN.");
    return true;
  }

  if (text === ".banlist") {
    if (!bolehAkses) return true;
    const list = Array.isArray(config.banList) ? config.banList : [];
    if (!list.length) {
      await message.reply("✅ Daftar BAN saat ini kosong.");
      return true;
    }
    let teks = ["🚫 DAFTAR AKUN DI-BAN:"];
    for (let i = 0; i < list.length; i++) {
      let nama = list[i];
      try { nama = (await client.base.talk.getContact({ mid: list[i] })).displayName; } catch {}
      teks.push((i + 1) + ". " + nama + " (" + list[i].slice(0, 8) + "...)");
    }
    teks.push("\nKetik .unban <nomor> untuk membuka ban.");
    await message.reply(teks.join("\n"));
    return true;
  }

  return false;
}