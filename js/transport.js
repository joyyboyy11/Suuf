// Espace Transporteur
document.addEventListener("DOMContentLoaded", function () {
  var $id = function (i) { return document.getElementById(i); };
  var form = $id("tForm"), list = $id("tList"), search = $id("tZone");
  var icons = { charrette: "🐴", moto: "🛵", pickup: "🛻", camion: "🚚" };
  var rows = [], uid = null, admin = false;
  search.value = new URLSearchParams(location.search).get("zone") || "";

  function render() {
    var q = norm(search.value);
    var shown = rows.filter(function (r) { return !q || norm(r.zone + " " + r.trajets).indexOf(q) !== -1; });
    list.innerHTML = shown.length ? shown.map(function (r) {
      var tel = String(r.telephone).replace(/\D/g, "");
      return '<article class="ad">' + mediaHtml({ photo: r.photo_url }) +
        '<h3>' + (icons[r.vehicule] || "") + ' ' + t("tr." + r.vehicule) + '</h3><p><b>' + esc(r.zone) + '</b><br>' + esc(r.trajets) + '</p>' +
        '<div class="acts"><a class="btn" href="tel:+' + tel + '">' + t("js.call") + '</a><a class="btn alt" href="https://wa.me/' + tel + '">WhatsApp</a>' +
        (r.user_id === uid || admin ? '<button type="button" class="btn alt" data-id="' + Number(r.id) + '">' + t("x.del") + '</button>' : '') + '</div></article>';
    }).join("") : '<div class="empty">' + t("tr.none") + '</div>';
  }
  async function load() {
    var r = await db.from("transporteurs").select("*").order("created_at", { ascending: false }).limit(200);
    if (r.error) { list.textContent = t("x.err"); return; }
    rows = r.data; render();
  }
  search.oninput = render;
  list.onclick = async function (e) {
    var id = e.target.getAttribute("data-id"); if (!id) return;
    if (!e.target.dataset.sure) { e.target.dataset.sure = "1"; e.target.textContent = t("tr.confirm"); return; }
    var row = rows.filter(function (r) { return String(r.id) === id; })[0];
    var r = await db.from("transporteurs").delete().eq("id", id);
    if (!r.error && admin && row && MEDIA_RE.test(row.photo_url || "")) await db.storage.from("medias").remove([row.photo_url.split("/public/medias/")[1]]);
    load();
  };
  form.onsubmit = async function (e) {
    e.preventDefault();
    var f = new FormData(form), msg = $id("tMsg"), btn = form.querySelector('[type="submit"]');
    var tel = String(f.get("tel")).replace(/\D/g, ""); if (tel.length === 9) tel = "221" + tel;
    var row = { vehicule: f.get("vehicule"), zone: f.get("zone").trim(), trajets: f.get("trajets").trim(), telephone: tel };
    btn.disabled = true;
    try {
      var file = $id("tPhoto").files[0];
      if (file) row.photo_url = await send(await shrink(file), "jpg");
      var r = await db.from("transporteurs").insert(row);
      if (r.error) throw r.error;
      form.reset(); msg.textContent = t("tr.sent"); load();
    } catch (err) { console.error(err); msg.textContent = t("x.err"); }
    btn.disabled = false;
  };
  db.auth.onAuthStateChange(function (_e, s) {
    setTimeout(async function () {
      uid = currentUid = s ? s.user.id : null;
      form.classList.toggle("hidden", !uid);
      $id("tLogin").classList.toggle("hidden", !!uid);
      admin = uid ? (await db.rpc("is_admin")).data === true : false;
      load();
    }, 0);
  });
  window.addEventListener("langchange", function () { setTimeout(render, 0); });
});
