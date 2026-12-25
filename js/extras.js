// Photos, message vocal et demandes d'achat
var MEDIA_RE = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/medias\/[A-Za-z0-9\/_.-]+$/;
var voice = null, recorder = null;
function mediaHtml(a) {
  return (MEDIA_RE.test(a.photo || "") ? '<img class="ad-photo" loading="lazy" alt="" src="' + a.photo + '">' : '') +
    (MEDIA_RE.test(a.audio || "") ? '<audio class="ad-audio" controls preload="none" src="' + a.audio + '"></audio>' : '');
}
function shrink(file) {
  return new Promise(function (ok, ko) {
    var img = new Image();
    img.onload = function () {
      var k = Math.min(1, 1000 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = img.width * k; c.height = img.height * k;
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      c.toBlob(function (b) { b ? ok(b) : ko(); }, "image/jpeg", 0.8);
    };
    img.onerror = ko; img.src = URL.createObjectURL(file);
  });
}
async function send(blob, ext) {
  var path = currentUid + "/" + Date.now() + "." + ext;
  var r = await db.storage.from("medias").upload(path, blob, { contentType: blob.type });
  if (r.error) throw r.error;
  return db.storage.from("medias").getPublicUrl(path).data.publicUrl;
}
async function uploadMedia() {
  var out = {}, f = document.getElementById("photo").files[0];
  if (f) out.photo_url = await send(await shrink(f), "jpg");
  if (voice) out.audio_url = await send(voice, voice.type.split("/")[1]);
  return out;
}
function clearVoice() { voice = null; var p = document.getElementById("voicePlay"); if (p) { p.removeAttribute("src"); p.classList.add("hidden"); } }
document.addEventListener("DOMContentLoaded", function () {
  var b = document.getElementById("recBtn");
  if (b) b.onclick = async function () {
    if (recorder && recorder.state === "recording") { recorder.stop(); return; }
    try {
      var stream = await navigator.mediaDevices.getUserMedia({ audio: true }), parts = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = function (e) { parts.push(e.data); };
      recorder.onstop = function () {
        stream.getTracks().forEach(function (x) { x.stop(); });
        voice = new Blob(parts, { type: recorder.mimeType.split(";")[0] });
        var p = document.getElementById("voicePlay"); p.src = URL.createObjectURL(voice); p.classList.remove("hidden");
        b.textContent = t("x.rec");
      };
      recorder.start(); b.textContent = t("x.stop");
      var cur = recorder; setTimeout(function () { if (cur.state === "recording") cur.stop(); }, 30000);
    } catch (e) { alert(t("x.nomic")); }
  };

  var form = document.getElementById("dForm"); if (!form) return;
  var list = document.getElementById("dList"), uid = null;
  async function load() {
    var r = await db.from("demandes").select("*").order("created_at", { ascending: false }).limit(100);
    if (r.error) { list.textContent = t("x.err"); return; }
    list.innerHTML = r.data.length ? r.data.map(function (d) {
      var tel = String(d.telephone).replace(/\D/g, "");
      return '<article class="ad"><h3>' + esc(d.produit) + '</h3><p>' + esc(d.quantite) + ' · ' + esc(d.zone) + '</p><div class="acts"><a class="btn" href="tel:+' + tel + '">' + t("js.call") + '</a><a class="btn alt" href="https://wa.me/' + tel + '">WhatsApp</a>' +
        (d.user_id === uid ? '<button type="button" class="btn alt" data-id="' + Number(d.id) + '">' + t("x.del") + '</button>' : '') + '</div></article>';
    }).join("") : '<div class="empty">' + t("x.none") + '</div>';
  }
  list.onclick = async function (e) {
    var id = e.target.getAttribute("data-id"); if (!id) return;
    await db.from("demandes").delete().eq("id", id); load();
  };
  form.onsubmit = async function (e) {
    e.preventDefault();
    var f = new FormData(form), tel = String(f.get("tel")).replace(/\D/g, ""), msg = document.getElementById("dMsg");
    if (tel.length === 9) tel = "221" + tel;
    var r = await db.from("demandes").insert({ produit: f.get("produit").trim(), quantite: f.get("quantite").trim(), zone: f.get("zone").trim(), telephone: tel });
    msg.textContent = t(r.error ? "x.err" : "x.sent");
    if (!r.error) { form.reset(); load(); }
  };
  db.auth.onAuthStateChange(function (_e, s) {
    setTimeout(function () {
      uid = s ? s.user.id : null;
      form.classList.toggle("hidden", !uid);
      document.getElementById("dLogin").classList.toggle("hidden", !!uid);
      load();
    }, 0);
  });
  window.addEventListener("langchange", function () { setTimeout(load, 0); });
});
