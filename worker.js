// ============================================================
// NIGHTSHELF - affiliate product store (one file)
// Runs on Cloudflare Workers + D1 database.
// Change STORE_NAME and TAGLINE below to rename the store.
// ============================================================
const STORE_NAME = "Nightshelf";
const TAGLINE = "Finds worth the click";

const CSS = String.raw`
:root{--bg:#ffffff;--panel:#f5f6fa;--line:#e3e6ee;--violet:#6b4eff;--gold:#2a3cff;--coral:#e5484d;--text:#14182b;--muted:#5d6480}
*{box-sizing:border-box;margin:0}
body{background:var(--bg);color:var(--text);font-family:"DM Sans",system-ui,sans-serif;line-height:1.55;min-height:100vh}
a{color:inherit;text-decoration:none}
h1,h2,h3{font-family:"Fraunces",Georgia,serif;font-weight:700;line-height:1.15}
.wrap{max-width:1040px;margin:0 auto;padding:0 18px}
header{padding:22px 0;border-bottom:1px solid var(--line)}
header .wrap{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap}
.brand{font-family:"Fraunces",serif;font-size:1.6rem;font-weight:700}
.brand span{color:var(--gold)}
.tag{color:var(--muted);font-size:.95rem}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:18px;padding:28px 0}
.card{background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}
.card .ph{aspect-ratio:1;background:#eef0f6;position:relative}
.card img{width:100%;height:100%;object-fit:cover;display:block}
.card .b{padding:14px;display:flex;flex-direction:column;gap:6px;flex:1}
.card h3{font-size:1.05rem}
.badge{position:absolute;top:10px;left:10px;background:var(--coral);color:#fff;font-weight:700;font-size:.8rem;padding:4px 9px;border-radius:999px}
.price{font-weight:700;color:var(--gold);font-size:1.15rem}
.old{color:var(--muted);text-decoration:line-through;margin-left:8px;font-size:.95rem;font-weight:400}
.btn{display:inline-block;background:var(--gold);color:#fff;font-weight:700;padding:14px 22px;border-radius:12px;border:0;font-size:1rem;cursor:pointer;text-align:center}
.btn:hover{filter:brightness(1.08)}
.btn.alt{background:var(--violet);color:#fff}
.btn.ghost{background:transparent;border:1px solid var(--line);color:var(--text)}
:focus-visible{outline:3px solid var(--violet);outline-offset:2px}
.prod{display:grid;grid-template-columns:1fr;gap:26px;padding:26px 0 110px}
@media(min-width:800px){.prod{grid-template-columns:1.05fr 1fr}}
.main{aspect-ratio:1;border-radius:16px;overflow:hidden;background:#eef0f6;border:1px solid var(--line)}
.main img{width:100%;height:100%;object-fit:cover;display:block}
.thumbs{display:flex;gap:8px;margin-top:10px;overflow-x:auto}
.thumbs img{width:64px;height:64px;object-fit:cover;border-radius:8px;border:2px solid transparent;cursor:pointer;flex:none}
.thumbs img.on{border-color:var(--gold)}
.info h1{font-size:1.9rem;margin-bottom:12px}
.info .price{font-size:1.7rem}
.info .desc{margin:18px 0;color:#2b3150}
.desc p{margin-bottom:10px}.desc ul{margin:0 0 12px 20px}.desc li{margin-bottom:5px}
.sticky{position:fixed;left:0;right:0;bottom:0;background:rgba(255,255,255,.96);border-top:1px solid var(--line);padding:12px 18px calc(12px + env(safe-area-inset-bottom,0px));display:flex;gap:12px;align-items:center;justify-content:center}
.sticky .btn{flex:1;max-width:520px}
.note{color:var(--muted);font-size:.85rem;margin-top:14px}
footer{border-top:1px solid var(--line);padding:22px 0 40px;color:var(--muted);font-size:.85rem;margin-top:30px}
.empty{padding:70px 0;text-align:center;color:var(--muted)}
`;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (s) => parseFloat(String(s || "").replace(/[^0-9.]/g, "")) || 0;
const calcDiscount = (price, old) => { const p = num(price), o = num(old); return o > p && p > 0 ? Math.round((1 - p / o) * 100) + "% OFF" : ""; };
const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "product";

function layout(title, body, extraHead = "") {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>${extraHead}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Fraunces:wght@700&display=swap" rel="stylesheet">
<style>${CSS}</style></head><body>${body}</body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}

const header = () => `<header><div class="wrap"><a class="brand" href="/">${esc(STORE_NAME)}<span>.</span></a><span class="tag">${esc(TAGLINE)}</span></div></header>`;
const footer = () => `<footer><div class="wrap">As an affiliate, ${esc(STORE_NAME)} may earn a commission when you buy through our links, at no extra cost to you. Prices and delivery are set by Temu and may change.</div></footer>`;

function fmtDesc(t) {
  let out = "", inList = false;
  for (const raw of String(t || "").split(/\r?\n/)) {
    const l = raw.trim();
    if (!l) { if (inList) { out += "</ul>"; inList = false; } continue; }
    if (/^[-•*]\s+/.test(l)) { if (!inList) { out += "<ul>"; inList = true; } out += "<li>" + esc(l.replace(/^[-•*]\s+/, "")) + "</li>"; }
    else { if (inList) { out += "</ul>"; inList = false; } out += "<p>" + esc(l) + "</p>"; }
  }
  return inList ? out + "</ul>" : out;
}

async function home(env) {
  const { results } = await env.DB.prepare(
    "SELECT id,slug,name,price,old_price,discount,COALESCE(json_array_length(images),0) AS n FROM products WHERE active=1 ORDER BY id DESC"
  ).all();
  const cards = results.map((p) => `<a class="card" href="/p/${esc(p.slug)}"><div class="ph">${p.n ? `<img src="/img/${p.id}/0" alt="${esc(p.name)}" loading="lazy">` : ""}${p.discount ? `<span class="badge">${esc(p.discount)}</span>` : ""}</div><div class="b"><h3>${esc(p.name)}</h3><div><span class="price">${esc(p.price)}</span>${p.old_price ? `<span class="old">${esc(p.old_price)}</span>` : ""}</div></div></a>`).join("");
  return layout(`${STORE_NAME} - ${TAGLINE}`, `${header()}<main class="wrap">${cards ? `<div class="grid">${cards}</div>` : `<div class="empty"><h2>No products yet</h2><p>Add your first product in the admin page.</p></div>`}</main>${footer()}`);
}

async function product(env, slug) {
  const p = await env.DB.prepare("SELECT id,slug,name,price,old_price,discount,description,COALESCE(json_array_length(images),0) AS n FROM products WHERE slug=? AND active=1").bind(slug).first();
  if (!p) return layout("Not found", `${header()}<main class="wrap"><div class="empty"><h2>Product not found</h2><p><a href="/" style="color:var(--gold)">Back to the store</a></p></div></main>`);
  const imgs = Array.from({ length: p.n }, (_, i) => i);
  const gallery = p.n ? `<div><div class="main"><img id="big" src="/img/${p.id}/0" alt="${esc(p.name)}"></div>${p.n > 1 ? `<div class="thumbs">${imgs.map((i) => `<img src="/img/${p.id}/${i}" alt="Photo ${i + 1}" class="${i === 0 ? "on" : ""}" onclick="document.getElementById('big').src=this.src;document.querySelectorAll('.thumbs img').forEach(x=>x.classList.remove('on'));this.classList.add('on')">`).join("")}</div>` : ""}</div>` : `<div class="main"></div>`;
  const body = `${header()}<main class="wrap"><div class="prod">${gallery}<div class="info"><h1>${esc(p.name)}</h1><div><span class="price">${esc(p.price)}</span>${p.old_price ? `<span class="old">${esc(p.old_price)}</span>` : ""} ${p.discount ? `<span class="badge" style="position:static;margin-left:8px">${esc(p.discount)}</span>` : ""}</div><div class="desc">${fmtDesc(p.description)}</div><a class="btn" href="/go/${esc(p.slug)}" rel="sponsored nofollow">Buy now on Temu</a><p class="note">You will be taken to Temu to complete your order. Temu handles payment and delivery.</p></div></div></main><div class="sticky"><a class="btn" href="/go/${esc(p.slug)}" rel="sponsored nofollow">Buy now on Temu</a></div>${footer()}`;
  return layout(`${p.name} | ${STORE_NAME}`, body, `<meta name="description" content="${esc(String(p.description || "").slice(0, 150))}">`);
}

async function go(env, req, slug, url) {
  const p = await env.DB.prepare("SELECT id,temu_link FROM products WHERE slug=? AND active=1").bind(slug).first();
  if (!p) return Response.redirect(url.origin + "/", 302);
  const src = (url.searchParams.get("src") || "").slice(0, 40);
  await env.DB.prepare("INSERT INTO clicks (product_id,source) VALUES (?,?)").bind(p.id, src).run();
  return Response.redirect(p.temu_link, 302);
}

async function img(env, path) {
  const [, , id, n] = path.split("/");
  const row = await env.DB.prepare("SELECT images FROM products WHERE id=?").bind(Number(id)).first();
  const list = row ? JSON.parse(row.images || "[]") : [];
  const d = list[Number(n)];
  const m = d && d.match(/^data:(image\/[a-z+]+);base64,(.+)$/);
  if (!m) return new Response("Not found", { status: 404 });
  const bin = atob(m[2]);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new Response(bytes, { headers: { "content-type": m[1], "cache-control": "public, max-age=300" } });
}

const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });

async function api(req, env, path) {
  const pw = req.headers.get("x-admin-password") || "";
  if (!env.ADMIN_PASSWORD || pw !== env.ADMIN_PASSWORD) return J({ error: "Wrong password" }, 401);

  if (path === "/api/admin/products" && req.method === "GET") {
    const { results } = await env.DB.prepare("SELECT p.*, (SELECT COUNT(*) FROM clicks c WHERE c.product_id=p.id) AS clicks FROM products p ORDER BY p.id DESC").all();
    return J(results.map((r) => ({ ...r, images: JSON.parse(r.images || "[]") })));
  }

  if (path === "/api/admin/save" && req.method === "POST") {
    const b = await req.json();
    const name = String(b.name || "").trim();
    const link = String(b.temu_link || "").trim();
    if (!name) return J({ error: "Add a product name." }, 400);
    if (!/^https?:\/\//i.test(link)) return J({ error: "The Temu link must start with http:// or https://" }, 400);
    const images = Array.isArray(b.images) ? b.images.filter((x) => typeof x === "string" && x.startsWith("data:image/")) : [];
    const imgJson = JSON.stringify(images);
    if (imgJson.length > 1500000) return J({ error: "Images are too large. Use fewer photos (4 or less)." }, 400);
    const price = String(b.price || "").trim(), old = String(b.old_price || "").trim();
    const discount = calcDiscount(price, old);
    const active = b.active === false ? 0 : 1;
    if (b.id) {
      await env.DB.prepare("UPDATE products SET name=?,price=?,old_price=?,discount=?,description=?,images=?,temu_link=?,active=? WHERE id=?")
        .bind(name, price, old, discount, String(b.description || ""), imgJson, link, active, Number(b.id)).run();
      return J({ ok: true });
    }
    let slug = slugify(name);
    const taken = await env.DB.prepare("SELECT 1 FROM products WHERE slug=?").bind(slug).first();
    if (taken) slug += "-" + Math.random().toString(36).slice(2, 6);
    await env.DB.prepare("INSERT INTO products (slug,name,price,old_price,discount,description,images,temu_link,active) VALUES (?,?,?,?,?,?,?,?,?)")
      .bind(slug, name, price, old, discount, String(b.description || ""), imgJson, link, active).run();
    return J({ ok: true, slug });
  }

  if (path === "/api/admin/delete" && req.method === "POST") {
    const b = await req.json();
    await env.DB.prepare("DELETE FROM clicks WHERE product_id=?").bind(Number(b.id)).run();
    await env.DB.prepare("DELETE FROM products WHERE id=?").bind(Number(b.id)).run();
    return J({ ok: true });
  }
  if (path === "/api/admin/stats" && req.method === "GET") {
    const u = new URL(req.url);
    const days = Math.min(90, Math.max(1, Math.floor(Number(u.searchParams.get("days"))) || 14));
    const pid = Math.floor(Number(u.searchParams.get("product"))) || 0;
    const since = "date(created_at,'+1 hour') >= date('now','+1 hour','-" + (days - 1) + " days')";
    const daily = pid
      ? await env.DB.prepare("SELECT date(created_at,'+1 hour') AS d, COUNT(*) AS n FROM clicks WHERE " + since + " AND product_id=? GROUP BY d").bind(pid).all()
      : await env.DB.prepare("SELECT date(created_at,'+1 hour') AS d, COUNT(*) AS n FROM clicks WHERE " + since + " GROUP BY d").all();
    const rank = await env.DB.prepare("SELECT product_id, COUNT(*) AS n FROM clicks WHERE " + since + " GROUP BY product_id ORDER BY n DESC LIMIT 10").all();
    return J({ days: daily.results, rank: rank.results });
  }
  return J({ error: "Not found" }, 404);
}

const ADMIN_JS = String.raw`
var pw=sessionStorage.getItem("pw")||"",imgs=[],items=[];
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function msg(t,bad){var m=$("msg");m.textContent=t;m.style.color=bad?"#e5484d":"#1a8f4c"}
async function call(path,body){
  var o={headers:{"x-admin-password":pw,"content-type":"application/json"}};
  if(body){o.method="POST";o.body=JSON.stringify(body)}
  var r=await fetch(path,o);
  if(r.status===401){logout();throw new Error("Wrong password")}
  var d=await r.json();if(!r.ok)throw new Error(d.error||"Something went wrong");return d}
function logout(){sessionStorage.removeItem("pw");pw="";$("panel").hidden=true;$("login").hidden=false}
async function login(){pw=$("pw").value;try{await call("/api/admin/products");sessionStorage.setItem("pw",pw);$("login").hidden=true;$("panel").hidden=false;load()}catch(e){$("lmsg").textContent=e.message}}
async function load(){
  items=await call("/api/admin/products");fillSel();
  $("list").innerHTML=items.length?items.map(function(p){
    return '<div class="row"><div><b>'+esc(p.name)+'</b><br><small>'+(p.active?'Live':'Hidden')+' | '+p.clicks+' clicks | '+esc(p.price)+'</small><br><small>'+location.origin+'/p/'+esc(p.slug)+'</small></div><div class="acts"><button class="btn ghost" onclick="edit('+p.id+')">Edit</button><button class="btn ghost" onclick="copyLink(\''+esc(p.slug)+'\')">Copy link</button><button class="btn ghost" onclick="del('+p.id+')">Delete</button></div></div>'
  }).join(""):"<p>No products yet. Add one above.</p>";stats()}
function copyLink(s){var u=location.origin+"/p/"+s;if(navigator.clipboard){navigator.clipboard.writeText(u)}msg("Link copied: "+u)}
function drawImgs(){$("imgs").innerHTML=imgs.map(function(d,i){return '<div class="th"><img src="'+d+'"><button type="button" onclick="rmImg('+i+')">x</button></div>'}).join("")}
function rmImg(i){imgs.splice(i,1);drawImgs()}
function resize(f){return new Promise(function(res){var im=new Image(),u=URL.createObjectURL(f);im.onload=function(){var s=Math.min(1,900/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL("image/jpeg",0.8))};im.src=u})}
async function addFiles(e){for(var f of e.target.files){if(imgs.length>=5)break;imgs.push(await resize(f))}e.target.value="";drawImgs()}
function reset(){$("pid").value="";["name","price","old","desc","link"].forEach(function(i){$(i).value=""});$("active").checked=true;imgs=[];drawImgs();$("ftitle").textContent="Add a product"}
function edit(id){var p=items.find(function(x){return x.id===id});$("pid").value=p.id;$("name").value=p.name;$("price").value=p.price||"";$("old").value=p.old_price||"";$("desc").value=p.description||"";$("link").value=p.temu_link;$("active").checked=!!p.active;imgs=p.images.slice();drawImgs();$("ftitle").textContent="Edit product";window.scrollTo(0,0)}
async function save(){
  try{
    var r=await call("/api/admin/save",{id:$("pid").value||null,name:$("name").value,price:$("price").value,old_price:$("old").value,description:$("desc").value,temu_link:$("link").value,images:imgs,active:$("active").checked});
    msg("Saved."+(r.slug?" Your link: "+location.origin+"/p/"+r.slug:""));reset();load()
  }catch(e){msg(e.message,true)}}
async function del(id){if(!confirm("Delete this product and its click history?"))return;await call("/api/admin/delete",{id:id});load()}

var days=14;
function fillSel(){var s=$("sp"),v=s.value;s.innerHTML='<option value="0">All products</option>'+items.map(function(p){return '<option value="'+p.id+'">'+esc(p.name)+'</option>'}).join("");if(items.some(function(p){return String(p.id)===v}))s.value=v}
function setDays(n){days=n;[7,14,30].forEach(function(x){$("d"+x).className=x===n?"btn":"btn ghost"});stats()}
async function stats(){
  var pid=$("sp").value,d=await call("/api/admin/stats?days="+days+"&product="+pid),map={},arr=[],tot=0,best=0,i;
  d.days.forEach(function(x){map[x.d]=x.n});
  var now=Date.now()+3600000;
  for(i=days-1;i>=0;i--){var k=new Date(now-i*86400000).toISOString().slice(0,10),n=map[k]||0;tot+=n;if(n>best)best=n;arr.push({k:k,n:n})}
  var half=Math.floor(days/2),a=0,b=0;
  arr.forEach(function(x,j){if(j<days-half)a+=x.n;else b+=x.n});
  var trend=tot===0?"No clicks yet":(b>a*1.2?"Going up":(b<a*0.8?"Slowing down":"Steady"));
  var W=300,H=110,bw=W/arr.length;
  var bars=arr.map(function(x,j){var h=Math.round(x.n/Math.max(best,1)*H);return '<rect x="'+(j*bw+1)+'" y="'+(H-h)+'" width="'+Math.max(bw-2,1)+'" height="'+Math.max(h,x.n?2:0)+'" rx="2" fill="#2a3cff"><title>'+x.k+': '+x.n+' clicks</title></rect>'}).join("");
  $("chart").innerHTML='<svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none">'+bars+'</svg>';
  $("axis").innerHTML='<span>'+arr[0].k.slice(5)+'</span><span>'+arr[arr.length-1].k.slice(5)+'</span>';
  $("sums").innerHTML='<div class="sum"><b>'+arr[arr.length-1].n+'</b><small>Today</small></div><div class="sum"><b>'+tot+'</b><small>Last '+days+' days</small></div><div class="sum"><b>'+best+'</b><small>Best day</small></div><div class="sum"><b>'+trend+'</b><small>Trend</small></div>';
  if(pid!=="0"){$("rank").innerHTML="";return}
  var top=d.rank.length?d.rank[0].n:1;
  $("rank").innerHTML=d.rank.length?'<h3 style="margin-top:16px">Top products</h3>'+d.rank.map(function(r){var p=items.find(function(x){return x.id===r.product_id});return '<div class="rk"><span style="width:38%">'+esc(p?p.name:"Deleted product")+'</span><i style="width:'+Math.max(4,Math.round(r.n/top*40))+'%"></i><b>'+r.n+'</b></div>'}).join(""):""}
if(pw){call("/api/admin/products").then(function(){$("login").hidden=true;$("panel").hidden=false;load()}).catch(function(){})}
`;

const ADMIN_CSS = String.raw`
.box{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:18px;margin:20px 0}
label{display:block;margin:12px 0 4px;color:var(--muted);font-size:.9rem}
input[type=text],input[type=password],textarea{width:100%;background:#eef0f6;border:1px solid var(--line);color:var(--text);border-radius:10px;padding:12px;font:inherit}
textarea{min-height:150px}
.row{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 0;border-bottom:1px solid var(--line)}
.row small{color:var(--muted);word-break:break-all}
.acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.acts .btn{padding:9px 14px;font-size:.9rem}
.th{position:relative;display:inline-block;margin:8px 8px 0 0}
.th img{width:76px;height:76px;object-fit:cover;border-radius:8px}
.th button{position:absolute;top:-6px;right:-6px;background:var(--coral);color:#fff;border:0;border-radius:50%;width:22px;height:22px;cursor:pointer}
.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#msg{margin-top:12px;word-break:break-all}
select{background:#eef0f6;border:1px solid var(--line);color:var(--text);border-radius:10px;padding:10px;font:inherit;max-width:100%}
.sums{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px;margin:14px 0}
.sum{background:#eef0f6;border-radius:10px;padding:10px}.sum b{display:block;font-size:1.3rem}.sum small{color:var(--muted)}
#chart svg{height:140px;width:100%;display:block;background:#f8f9fc;border-radius:10px}
#axis{display:flex;justify-content:space-between;color:var(--muted);font-size:.8rem;margin-top:4px}
.rk{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:.9rem}.rk i{display:block;height:8px;background:#6b4eff;border-radius:4px}
`;

function adminPage() {
  return layout(`Admin | ${STORE_NAME}`, `<style>${ADMIN_CSS}</style>${header()}
<main class="wrap">
<div id="login" class="box"><h2>Admin login</h2><label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password"><p id="lmsg" style="color:#ff6b6b;margin-top:8px"></p><br><button class="btn" onclick="login()">Log in</button></div>
<div id="panel" hidden>
<div class="box"><h2>Performance</h2><div class="acts"><select id="sp" onchange="stats()"><option value="0">All products</option></select><button id="d7" class="btn ghost" onclick="setDays(7)">7 days</button><button id="d14" class="btn" onclick="setDays(14)">14 days</button><button id="d30" class="btn ghost" onclick="setDays(30)">30 days</button></div><div id="sums" class="sums"></div><div id="chart"></div><div id="axis"></div><div id="rank"></div></div>
<div class="box"><h2 id="ftitle">Add a product</h2><input type="hidden" id="pid">
<label for="name">Product name</label><input id="name" type="text">
<div class="two"><div><label for="price">Price (what shoppers pay)</label><input id="price" type="text" placeholder="₦28,090"></div><div><label for="old">Old price (optional)</label><input id="old" type="text" placeholder="₦58,306"></div></div>
<label for="desc">Description (start a line with - for bullet points)</label><textarea id="desc"></textarea>
<label for="link">Your Temu affiliate link</label><input id="link" type="text" placeholder="https://...">
<label for="files">Photos (up to 5, the first one is the cover)</label><input id="files" type="file" accept="image/*" multiple onchange="addFiles(event)"><div id="imgs"></div>
<label><input id="active" type="checkbox" checked> Show this product in the store</label>
<br><div class="acts"><button class="btn" onclick="save()">Save product</button><button class="btn ghost" onclick="reset()">Clear form</button><a class="btn ghost" href="/" target="_blank">View store</a><button class="btn ghost" onclick="logout()">Log out</button></div><p id="msg"></p></div>
<div class="box"><h2>Your products</h2><div id="list"></div></div>
</div></main><script>${ADMIN_JS}</script>`, `<meta name="robots" content="noindex,nofollow">`);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (p === "/") return await home(env);
      if (p.startsWith("/p/")) return await product(env, decodeURIComponent(p.slice(3)));
      if (p.startsWith("/go/")) return await go(env, req, decodeURIComponent(p.slice(4)), url);
      if (p.startsWith("/img/")) return await img(env, p);
      if (p === "/admin") return adminPage();
      if (p.startsWith("/api/admin/")) return await api(req, env, p);
      return layout("Not found", `${header()}<main class="wrap"><div class="empty"><h2>Page not found</h2><p><a href="/" style="color:var(--gold)">Back to the store</a></p></div></main>`);
    } catch (e) {
      return new Response("Something went wrong: " + e.message, { status: 500 });
    }
  },
};
