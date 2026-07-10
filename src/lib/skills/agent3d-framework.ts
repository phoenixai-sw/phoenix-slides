// 3d-agent 프레임워크 — Phoenix 3D 바이블 §12 (docs/phoenix_slides_3d_demo.html, Fable5 검증본)에서 이식.
// 프레임워크는 절대 수정 금지. LLM은 PAGES 배열(nodes/edges/탭라벨)만 생성한다.
// 이식 변경: preserveDrawingBuffer(캡처), PAGES 주입점, nav 탭 PAGES 자동생성.
/* eslint-disable */
export const AGENT3D_FRAMEWORK = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Phoenix Slides 아키텍처 · 3D 데모</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<style>
  :root{
    --navy:#1B2A4A; --navy-deep:#0E1728; --gold:#C9A84C; --orange:#F1592A;
    --paper:#F5F3EC; --slate:#8896B0; --teal:#2FB6B0; --green:#43C06B; --blue:#4E82C8;
    --ink:#0A0F1C;
  }
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{height:100%}
  body{
    font-family:'Pretendard','Noto Sans KR','Malgun Gothic',sans-serif;
    background:radial-gradient(120% 120% at 70% 0%, #12203A 0%, #0C1424 55%, #070B14 100%);
    color:var(--paper); overflow:hidden; -webkit-font-smoothing:antialiased;
  }
  #scene{position:fixed;inset:0;z-index:0;touch-action:none}
  .mono{font-family:'JetBrains Mono',monospace}

  /* Top bar */
  header{
    position:fixed;top:0;left:0;right:0;z-index:20;
    display:flex;align-items:center;justify-content:space-between;
    padding:16px 24px;pointer-events:none;
  }
  .brand{display:flex;align-items:center;gap:12px;pointer-events:auto}
  .brand .mark{font-weight:900;font-size:15px;letter-spacing:.5px;color:var(--paper)}
  .brand .mark b{color:var(--orange)}
  .brand .div{width:1px;height:22px;background:rgba(201,168,76,.4)}
  .brand .sub{font-size:11.5px;color:var(--slate);line-height:1.35}
  .brand .sub b{color:var(--gold);font-weight:700}
  .hint{
    pointer-events:auto;font-size:11px;color:var(--slate);
    border:1px solid rgba(136,150,176,.28);border-radius:999px;padding:6px 12px;
    background:rgba(10,15,28,.35);backdrop-filter:blur(6px);white-space:nowrap;
  }
  .hint b{color:var(--gold);font-weight:600}

  /* Tabs */
  nav{
    position:fixed;top:60px;left:0;right:0;z-index:20;
    display:flex;justify-content:center;gap:8px;padding:0 16px;flex-wrap:wrap;
  }
  .tab{
    pointer-events:auto;cursor:pointer;border:none;outline:none;
    font-family:inherit;font-size:13px;font-weight:700;color:var(--slate);
    background:rgba(14,23,40,.55);backdrop-filter:blur(8px);
    border:1px solid rgba(136,150,176,.22);border-radius:999px;
    padding:9px 18px;display:flex;align-items:center;gap:9px;transition:.25s;
  }
  .tab .n{font-family:'JetBrains Mono',monospace;font-size:11px;color:var(--gold);opacity:.7}
  .tab:hover{color:var(--paper);border-color:rgba(201,168,76,.5)}
  .tab[aria-selected="true"]{
    color:var(--ink);background:linear-gradient(180deg,#E9C767,#C9A84C);
    border-color:transparent;box-shadow:0 6px 22px -8px rgba(201,168,76,.7)
  }
  .tab[aria-selected="true"] .n{color:rgba(27,42,74,.75);opacity:1}
  .tab:focus-visible{box-shadow:0 0 0 3px rgba(201,168,76,.5)}

  /* Info panel */
  .info{
    position:fixed;left:24px;bottom:24px;z-index:20;max-width:390px;
    background:linear-gradient(180deg, rgba(19,30,53,.86), rgba(10,15,28,.9));
    border:1px solid rgba(201,168,76,.28);border-left:3px solid var(--gold);
    border-radius:14px;padding:18px 20px;backdrop-filter:blur(12px);
    box-shadow:0 24px 60px -30px rgba(0,0,0,.8);
  }
  .info .ey{font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:1.5px;color:var(--gold);text-transform:uppercase}
  .info h1{font-size:20px;font-weight:900;margin:6px 0 2px;line-height:1.25;color:var(--paper)}
  .info .q{font-size:12px;color:var(--slate);margin-bottom:10px}
  .info p{font-size:13px;line-height:1.62;color:#D7DCE6}
  .info .principle{
    margin-top:12px;padding:10px 12px;border-radius:9px;
    background:rgba(201,168,76,.1);border:1px solid rgba(201,168,76,.25);
    font-size:12.5px;line-height:1.5;color:#F0E4C4;
  }
  .info .principle b{color:var(--gold)}

  /* Legend */
  .legend{
    position:fixed;right:24px;bottom:24px;z-index:20;
    background:rgba(10,15,28,.6);backdrop-filter:blur(10px);
    border:1px solid rgba(136,150,176,.22);border-radius:12px;padding:12px 14px;
    display:grid;grid-template-columns:auto auto;gap:7px 16px;
  }
  .legend .li{display:flex;align-items:center;gap:8px;font-size:11.5px;color:#C7CEDB}
  .legend .dot{width:11px;height:11px;border-radius:3px;flex:0 0 auto;box-shadow:0 0 8px currentColor}

  /* Nav arrows */
  .arrow{
    position:fixed;top:50%;transform:translateY(-50%);z-index:20;cursor:pointer;
    width:46px;height:46px;border-radius:50%;border:1px solid rgba(201,168,76,.35);
    background:rgba(14,23,40,.5);backdrop-filter:blur(8px);color:var(--gold);
    font-size:20px;display:flex;align-items:center;justify-content:center;transition:.2s;
  }
  .arrow:hover{background:rgba(201,168,76,.18);border-color:var(--gold)}
  .arrow:focus-visible{box-shadow:0 0 0 3px rgba(201,168,76,.5)}
  #prev{left:20px}#next{right:20px}

  .pagemark{
    position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:5;
    font-family:'JetBrains Mono',monospace;font-weight:500;
    font-size:min(30vw,300px);color:rgba(201,168,76,.05);pointer-events:none;
    letter-spacing:-.04em;user-select:none;
  }

  @media (max-width:720px){
    .info{left:12px;right:12px;bottom:12px;max-width:none}
    .legend{display:none}
    .arrow{width:40px;height:40px}
    .hint{display:none}
    nav{top:54px}
    .brand .sub{display:none}
  }
  @media (max-width:480px){
    .info h1{font-size:17px}
    .tab{padding:8px 13px;font-size:12px}
  }
</style>
</head>
<body>
<canvas id="scene"></canvas>
<div class="pagemark mono" id="pagemark">01</div>

<header>
  <div class="brand">
    <span class="mark">Phoenix AI · PHOENIX <b>AI</b></span>
    <span class="div"></span>
    <span class="sub">AI 청년 위기 발굴·정서지원 자문<br><b>3D 특별판 — 에이전트 아키텍처</b></span>
  </div>
  <div class="hint">드래그 <b>회전</b> · 휠 <b>확대</b> · 자동 <b>회전</b></div>
</header>

<nav role="tablist" id="tablist" aria-label="에이전트 모델 페이지"></nav>

<button id="prev" class="arrow" aria-label="이전 모델">‹</button>
<button id="next" class="arrow" aria-label="다음 모델">›</button>

<div class="info">
  <div class="ey" id="i-ey">AGENT MODEL 01</div>
  <h1 id="i-title"></h1>
  <div class="q" id="i-q"></div>
  <p id="i-desc"></p>
  <div class="principle" id="i-principle"></div>
</div>

<div class="legend" id="legend"></div>

<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script>
const PALETTE = {
  io:'#8896B0', slm:'#C9A84C', llm:'#4E82C8', data:'#2FB6B0', tool:'#43C06B',
  know:'#D9B26A', router:'#C9A84C', proc:'#5AA0D8', safe:'#F1592A', out:'#E7E2D2'
};
const LEGEND = [
  ['io','입력·출력'],['slm','sLM 경량'],['llm','LLM 대형'],['data','데이터·DB'],
  ['tool','도구·API'],['safe','안전·위기'],['router','라우터'],['know','검수 지식']
];

/* ---------- Page (agent architecture) definitions ---------- */
const PAGES = __PAGES__;

/* ---------- Three.js scene ---------- */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true, preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0a1120, 0.020);
const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 200);

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// lights
scene.add(new THREE.AmbientLight(0x9fb0d0, 0.7));
const key = new THREE.DirectionalLight(0xfff2d0, 1.15); key.position.set(6,12,8); scene.add(key);
const rim = new THREE.DirectionalLight(0x6f8fd0, 0.6); rim.position.set(-8,4,-6); scene.add(rim);
const goldPt = new THREE.PointLight(0xC9A84C, 0.9, 60); goldPt.position.set(0,6,6); scene.add(goldPt);

// ground grid for depth
const gridHelper = new THREE.GridHelper(90, 45, 0x2a4a86, 0x16243f);
gridHelper.position.y = -3.4;
gridHelper.material.transparent = true; gridHelper.material.opacity = 0.35;
scene.add(gridHelper);

/* label sprite from canvas */
function makeLabel(a, b, accent){
  const dpr = 2, W = 420, H = b ? 150 : 100;
  const c = document.createElement('canvas'); c.width = W*dpr; c.height = H*dpr;
  const g = c.getContext('2d'); g.scale(dpr,dpr);
  const r = 16;
  g.fillStyle = 'rgba(12,20,36,0.82)';
  g.strokeStyle = accent || 'rgba(201,168,76,0.55)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(r,0); g.arcTo(W,0,W,H,r); g.arcTo(W,H,0,H,r); g.arcTo(0,H,0,0,r); g.arcTo(0,0,W,0,r);
  g.closePath(); g.fill(); g.stroke();
  g.textAlign='center'; g.textBaseline='middle';
  g.fillStyle = '#F5F3EC'; g.font = '700 34px "Noto Sans KR","Malgun Gothic",sans-serif';
  g.fillText(a, W/2, b ? 52 : H/2);
  if(b){ g.fillStyle = accent || '#C9A84C'; g.font = '500 26px "Noto Sans KR","Malgun Gothic",sans-serif'; g.fillText(b, W/2, 104); }
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({map:tex, transparent:true, depthTest:false, fog:false}));
  sp.scale.set(W/100, H/100, 1);
  sp.renderOrder = 10;
  return sp;
}

function nodeGeo(t){
  switch(t){
    case 'data':   return new THREE.CylinderGeometry(0.72,0.72,1.15,28);
    case 'llm':    return new THREE.IcosahedronGeometry(0.92,1);
    case 'slm':    return new THREE.IcosahedronGeometry(0.8,0);
    case 'tool':   return new THREE.BoxGeometry(1.35,1.1,1.0);
    case 'safe':   return new THREE.OctahedronGeometry(0.95,0);
    case 'router': return new THREE.TorusGeometry(0.78,0.24,16,32);
    case 'out':    return new THREE.BoxGeometry(1.5,1.0,0.28);
    case 'know':   return new THREE.DodecahedronGeometry(0.82,0);
    default:       return new THREE.BoxGeometry(1.0,1.0,1.0); // io
  }
}

const pageGroups = [];

function buildPage(def){
  const group = new THREE.Group();
  const nodeMap = {};
  const anim = {nodes:[], particles:[]};

  def.nodes.forEach((n,i)=>{
    const col = new THREE.Color(PALETTE[n.t]);
    const mat = new THREE.MeshStandardMaterial({
      color:col, emissive:col.clone().multiplyScalar(0.55),
      emissiveIntensity:0.55, metalness:0.35, roughness:0.35
    });
    const mesh = new THREE.Mesh(nodeGeo(n.t), mat);
    mesh.position.set(n.x, n.y, n.z);
    if(n.t==='router') mesh.rotation.x = Math.PI/2;
    // core glow for router
    if(n.t==='router'){
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.34,20,20),
        new THREE.MeshBasicMaterial({color:0xF3E2A8}));
      mesh.add(core);
    }
    // halo
    const halo = new THREE.Mesh(new THREE.SphereGeometry(1.5,18,18),
      new THREE.MeshBasicMaterial({color:col, transparent:true, opacity:0.06}));
    mesh.add(halo);

    const accent = (n.t==='safe') ? 'rgba(241,89,42,0.7)'
                 : (n.t==='slm'||n.t==='router') ? 'rgba(201,168,76,0.7)'
                 : (n.t==='tool') ? 'rgba(67,192,107,0.7)' : null;
    const label = makeLabel(n.a, n.b, accent);
    label.position.set(0, 1.55, 0);
    mesh.add(label);

    group.add(mesh);
    nodeMap[n.id] = mesh;
    anim.nodes.push({mesh, phase:i*0.9, baseY:n.y, baseE:0.55});
  });

  def.edges.forEach(e=>{
    const A = nodeMap[e[0]].position, B = nodeMap[e[1]].position;
    const flag = e[2];
    const edgeCol = flag==='o' ? 0xF1592A : flag==='tool' ? 0x43C06B : flag==='g' ? 0xC9A84C : 0xC9A84C;
    const mid = A.clone().add(B).multiplyScalar(0.5);
    mid.y += 0.7 + A.distanceTo(B)*0.03;
    const curve = new THREE.CatmullRomCurve3([A.clone(), mid, B.clone()]);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 40, 0.045, 8, false),
      new THREE.MeshBasicMaterial({color:edgeCol, transparent:true, opacity: flag==='o'?0.4:0.32, fog:false})
    );
    group.add(tube);
    // flow particles
    const pc = 2;
    for(let k=0;k<pc;k++){
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.1,12,12),
        new THREE.MeshBasicMaterial({color:edgeCol, fog:false}));
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.22,12,12),
        new THREE.MeshBasicMaterial({color:edgeCol, transparent:true, opacity:0.35, fog:false}));
      p.add(glow);
      group.add(p);
      anim.particles.push({mesh:p, curve, t:k/pc, speed:0.11 + Math.random()*0.05});
    }
  });

  group.visible = false;
  scene.add(group);
  pageGroups.push({group, anim, def});
  return group;
}
PAGES.forEach(buildPage);

/* ---------- custom orbit controls ---------- */
const ctr = { theta:-0.6, phi:1.12, radius:19, target:new THREE.Vector3(0,0.4,0),
              tTheta:-0.6, tPhi:1.12, tRadius:19, dragging:false, lastX:0, lastY:0,
              idle:0, auto:!reduceMotion };
function applyCam(){
  ctr.theta += (ctr.tTheta-ctr.theta)*0.12;
  ctr.phi   += (ctr.tPhi-ctr.phi)*0.12;
  ctr.radius+= (ctr.tRadius-ctr.radius)*0.12;
  const p = ctr.phi, t = ctr.theta, r = ctr.radius;
  camera.position.set(
    ctr.target.x + r*Math.sin(p)*Math.sin(t),
    ctr.target.y + r*Math.cos(p),
    ctr.target.z + r*Math.sin(p)*Math.cos(t)
  );
  camera.lookAt(ctr.target);
}
function onDown(x,y){ ctr.dragging=true; ctr.lastX=x; ctr.lastY=y; ctr.idle=0; }
function onMove(x,y){
  if(!ctr.dragging) return;
  const dx=(x-ctr.lastX), dy=(y-ctr.lastY); ctr.lastX=x; ctr.lastY=y;
  ctr.tTheta -= dx*0.006; ctr.tPhi -= dy*0.006;
  ctr.tPhi = Math.max(0.35, Math.min(1.5, ctr.tPhi));
  ctr.idle = 0;
}
function onUp(){ ctr.dragging=false; }
canvas.addEventListener('pointerdown', e=>{ canvas.setPointerCapture(e.pointerId); onDown(e.clientX,e.clientY); });
canvas.addEventListener('pointermove', e=>onMove(e.clientX,e.clientY));
canvas.addEventListener('pointerup', onUp);
canvas.addEventListener('pointercancel', onUp);
canvas.addEventListener('wheel', e=>{ e.preventDefault();
  ctr.tRadius = Math.max(9, Math.min(34, ctr.tRadius + e.deltaY*0.012)); ctr.idle=0;
}, {passive:false});
// touch pinch
let pinchD=0;
canvas.addEventListener('touchmove', e=>{
  if(e.touches.length===2){
    const dx=e.touches[0].clientX-e.touches[1].clientX, dy=e.touches[0].clientY-e.touches[1].clientY;
    const d=Math.hypot(dx,dy);
    if(pinchD) ctr.tRadius = Math.max(9, Math.min(34, ctr.tRadius + (pinchD-d)*0.03));
    pinchD=d; ctr.idle=0;
  }
},{passive:true});
canvas.addEventListener('touchend', ()=>pinchD=0);

/* ---------- page switching ---------- */
let active = 0;
var __esc=function(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};document.getElementById('tablist').innerHTML = PAGES.map(function(p,i){var n = p.tab || ('P'+(i+1));var label = p.tabLabel || p.title || ('페이지 '+(i+1));return '<button class="tab" role="tab" aria-selected="'+(i===0)+'" data-i="'+i+'"><span class="n">'+__esc(n)+'</span>'+__esc(label)+'</button>';}).join('');
const tabs = [...document.querySelectorAll('.tab')];
function setPage(i){
  active = (i+PAGES.length)%PAGES.length;
  pageGroups.forEach((pg,idx)=> pg.group.visible = (idx===active));
  const d = PAGES[active];
  ctr.tRadius = d.camRadius; ctr.tTheta = -0.6; ctr.tPhi = 1.12;
  document.getElementById('i-ey').textContent = d.eyebrow;
  document.getElementById('i-title').textContent = d.title;
  document.getElementById('i-q').textContent = d.q;
  document.getElementById('i-desc').textContent = d.desc;
  document.getElementById('i-principle').innerHTML = d.principle;
  document.getElementById('pagemark').textContent = '0'+(active+1);
  tabs.forEach((t,idx)=> t.setAttribute('aria-selected', idx===active));
}
tabs.forEach(t=> t.addEventListener('click', ()=> setPage(+t.dataset.i)));
document.getElementById('prev').addEventListener('click', ()=> setPage(active-1));
document.getElementById('next').addEventListener('click', ()=> setPage(active+1));
window.addEventListener('keydown', e=>{
  if(e.key==='ArrowRight') setPage(active+1);
  if(e.key==='ArrowLeft') setPage(active-1);
});

/* legend */
document.getElementById('legend').innerHTML = LEGEND.map(([k,label])=>
  \`<div class="li"><span class="dot" style="background:\${PALETTE[k]};color:\${PALETTE[k]}"></span>\${label}</div>\`
).join('');

/* ---------- animate ---------- */
const clock = new THREE.Clock();
function resize(){
  const w=window.innerWidth, h=window.innerHeight;
  renderer.setSize(w,h); camera.aspect=w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();

function animate(){
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(),0.05);
  const el = clock.elapsedTime;
  ctr.idle += dt;
  if(ctr.auto && !ctr.dragging && ctr.idle>2.2) ctr.tTheta -= dt*0.12;
  applyCam();

  const pg = pageGroups[active];
  if(pg){
    if(!reduceMotion){
      pg.anim.nodes.forEach(n=>{
        n.mesh.position.y = n.baseY + Math.sin(el*1.1 + n.phase)*0.12;
        n.mesh.rotation.y += dt*0.25;
        n.mesh.material.emissiveIntensity = n.baseE + Math.sin(el*2 + n.phase)*0.18;
      });
      pg.anim.particles.forEach(p=>{
        p.t = (p.t + dt*p.speed) % 1;
        const pt = p.curve.getPointAt(p.t);
        p.mesh.position.copy(pt);
      });
    }
  }
  renderer.render(scene, camera);
}

/* ensure Korean webfont is ready before first label render, then start */
let started=false;
function start(){ if(started) return; started=true; setPage(0); animate(); }
if(document.fonts && document.fonts.ready){
  document.fonts.load('700 34px "Noto Sans KR"').catch(()=>{});
  document.fonts.ready.then(start);
  setTimeout(start, 1800); // fallback if fonts hang
} else { start(); }
</script>
</body>
</html>`;

const NODE_T = ["io", "slm", "llm", "data", "tool", "know", "router", "proc", "safe", "out"];
const EDGE_FLAGS = ["o", "g", "tool"];
const str = (s: unknown, n: number) => String(s == null ? "" : s).slice(0, n);
// principle만 innerHTML로 렌더됨 → <b>만 허용, 나머지 태그/속성 제거.
// (title/q/desc/eyebrow=textContent, 노드 라벨=canvas, tab=빌더의 __esc → 별도 이스케이프 불필요)
const sanitizePrinciple = (s: unknown) => String(s == null ? "" : s)
  .replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as Record<string, string>)[c])
  .replace(/&lt;(\/?)b&gt;/gi, "<$1b>")
  .slice(0, 320);

// LLM이 만든 PAGES(JSON 배열)를 검증·정제 후 프레임워크에 주입해 완전한 HTML 반환.
export function assembleAgent3d(pagesJson: string): string {
  const parsed = JSON.parse(pagesJson);
  if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("PAGES가 비어있거나 배열이 아닙니다.");
  if (parsed.length > 12) throw new Error("PAGES 개수가 너무 많습니다(최대 12).");
  const clean = parsed.map((p: any, pi: number) => {
    if (!p || typeof p !== "object") throw new Error("PAGES[" + pi + "]가 객체가 아닙니다.");
    const nodes = Array.isArray(p.nodes) ? p.nodes : [];
    if (nodes.length === 0 || nodes.length > 40) throw new Error("PAGES[" + pi + "].nodes 개수가 유효하지 않습니다.");
    const ids = new Set<string>();
    const num = (v: any, d = 0) => (typeof v === "number" && isFinite(v) ? Math.max(-40, Math.min(40, v)) : d);
    const cleanNodes = nodes.map((n: any, ni: number) => {
      if (!n || typeof n.id !== "string" || !NODE_T.includes(n.t)) throw new Error("PAGES[" + pi + "].nodes[" + ni + "] id/t가 유효하지 않습니다.");
      ids.add(n.id);
      return { id: n.id, t: n.t, x: num(n.x), y: num(n.y), z: num(n.z), a: str(n.a, 40), b: n.b ? str(n.b, 40) : undefined };
    });
    const cleanEdges = (Array.isArray(p.edges) ? p.edges : [])
      .filter((e: any) => Array.isArray(e) && ids.has(e[0]) && ids.has(e[1]))
      .map((e: any) => (e[2] && EDGE_FLAGS.includes(e[2]) ? [e[0], e[1], e[2]] : [e[0], e[1]]));
    return {
      eyebrow: str(p.eyebrow, 80), title: str(p.title, 80), q: str(p.q, 120), desc: str(p.desc, 400),
      principle: sanitizePrinciple(p.principle),
      tab: str(p.tab, 12), tabLabel: str(p.tabLabel, 24),
      camRadius: typeof p.camRadius === "number" && isFinite(p.camRadius) ? Math.max(9, Math.min(34, p.camRadius)) : 20,
      nodes: cleanNodes, edges: cleanEdges
    };
  });
  // <script> 블록 안에 JSON을 주입하므로 '<'를 유니코드 이스케이프 → </script> 탈출·태그 주입 차단.
  // (JS 파서는 데이터를 정상 '<'로 되돌리고, HTML 파서는 태그로 보지 않음)
  const safeJson = JSON.stringify(clean).replace(/</g, "\\u003c");
  return AGENT3D_FRAMEWORK.replace("__PAGES__", () => safeJson);
}
