import{s as tv,a as rv,b as nv,u as iv,p as lv,w as Mu,v as Fd,x as ov,f as lf,q as sv,e as av,c as ba,m as cv,l as fv,y as Eu,d as uv,n as dv,z as Sn,A as xt,o as pv,k as gv,j as Cu,C as xa,B as Uu,D as vv,i as ya,h as ha,E as mv,F as bv,G as xv,H as yv,I as hv}from"./renderworker-CNi5oHLZ.js";import{l as ir,o as fs,w as Gd,q as Td,t as fo,M as Da,H as as,a as wv,I as Pv,N as wa,J as Lu,K as Sv,L as Bv,G as _d,u as xf}from"./healpix-BLmy07ZT.js";import{a9 as _f,aa as Fv,f as Gv,l as Tv,d as _v,e as zv,p as Mv,g as Ev,b as Cv,j as Uv,i as Lv,N as Ru,D as ml,H as bl,E as Pa,k as Rv,h as Av,y as Au,w as Ov,X as Dv,m as kv,q as Iv,n as Nv,s as qv,ab as Ou,t as Vv,u as Wv,v as Hv,x as Xv,B as $v,r as jv,z as Yv,S as Du,ac as Kv,ad as Qv,G as Zv,A as ku,F as Jv,W as of,ae as e1,L as t1,M as r1,T as n1,U as i1,I as sf,J as Iu,K as l1,af as Nu,ag as qu,V as o1,Q as Vu,O as s1,P as a1,Y as c1,Z as f1,a6 as Wu,a7 as Hu,a5 as ls,a8 as Xu,a3 as $u,a1 as u1,a2 as d1,_ as ju,a0 as p1,$ as g1,a4 as v1}from"./drawdata-DqG9uE90.js";import{e as m1}from"./paintzoom-DaGDMwBl.js";import{b as b1,s as Sa}from"./scene-CSrSMvaz.js";import{c as x1,f as y1,e as h1,l as w1,F as P1,d as S1,i as Yu,g as B1,b as F1,v as G1,h as T1,s as _1,k as z1,S as M1,a as E1,t as C1}from"./bake-T02FWENx.js";import{a as os,g as Ku,b as Qu,t as U1}from"./tierflag-OfjlPKyJ.js";import{f as L1}from"./identify-BNKpmIpU.js";const zf=`
struct SphereHit { A: vec3f, d: vec3f, t: f32, aa: f32, bb: f32, cc: f32, disc: f32 };
fn sphereRay(ndc: vec2f, rF: vec4f, rX: vec4f, rY: vec4f, eyeC: vec4f) -> SphereHit {
	let d = rF.xyz + ndc.x * rX.xyz + ndc.y * rY.xyz;
	let A = eyeC.xyz; let cc = eyeC.w;
	let aa = dot(d, d); let bb = 2.0 * dot(A, d);
	let disc = bb * bb - 4.0 * aa * cc;
	var t = -1.0;
	if (disc >= 0.0 && !(bb >= 0.0 && cc >= 0.0)) { let q = -bb + sqrt(disc); if (q > 0.0) { t = 2.0 * cc / q; } }   // 外から上向き＝交点なし（c≈0 で q が丸めの ±ulp＝空が地面に化けた・2026-10-28）
	return SphereHit(A, d, t, aa, bb, cc, disc);
}
// 交点の原点相対 δ（＝EO＋t·d・f32 で mm 級）から経緯度の差（deg・測地）を桁落ちなしで：O＝原点（β単位球）・rhoO＝cos β0・beta0（rad）・ell＝楕円体ゲート。
// δlon＝atan2(δz·Ox−δx·Oz, ρO²+δx·Ox+δz·Oz)（atan の差の恒等式＝O² の項は代数的に消える）。
// δβ＝atan2(δy·ρO−dρ·Oy, ρP·ρO+Py·Oy)・dρ＝ρP−ρO＝s/(ρP+ρO)・s＝2(Ox·δx+Oz·δz)+δx²+δz²（ρ の差も桁落ちなし）。測地の補正は差（sin の差）で
fn deltaLL(dl: vec3f, O: vec3f, rhoO: f32, beta0: f32, ell: f32) -> vec2f {
	let dlon = atan2(dl.z * O.x - dl.x * O.z, rhoO * rhoO + dl.x * O.x + dl.z * O.z);
	let s = 2.0 * (O.x * dl.x + O.z * dl.z) + dl.x * dl.x + dl.z * dl.z;
	let rhoP = sqrt(max(rhoO * rhoO + s, 0.0));
	let drho = s / max(rhoP + rhoO, 1e-12);
	let dbeta = atan2(dl.y * rhoO - drho * O.y, rhoP * rhoO + (O.y + dl.y) * O.y);
	let b1 = beta0 + dbeta;
	let corr = ell * (0.0016792203863837047 * (sin(2.0 * b1) - sin(2.0 * beta0)) + 0.0000014098905530233192 * (sin(4.0 * b1) - sin(4.0 * beta0)));
	return vec2f(dlon, dbeta + corr) * 57.29577951308232;
}
`,zd=(s,p,z)=>`
fn ${s}(h: f32, gEN: vec2f, dh: f32, gm: vec4f, gmC: vec4f, gmP: vec4f) -> vec4f {
	let k = gm.x;
	var m = vec4f(0.0);
	if (k < 3.5) {
		var v = clamp((h - gm.y) * gm.z, 0.0, 1.0);
		if (k > 1.5 && k < 2.5) { v = acos(inverseSqrt(1.0 + dot(gEN, gEN))) / 1.5707963267948966; }
		else if (k > 2.5) { v = fract(atan2(-gEN.y, -gEN.x) / 6.283185307179586 + 1.0); }
		m = textureSampleLevel(${p}, ${z}, vec2f(v, 0.5), 0.0);
	}
	if (gmC.a > 0.0 && (h - floor(h / gmP.x) * gmP.x) < dh * gmP.y) { m = gmC; }   // 等高線（Cesium の ElevationContour）＝標高の画素差 × 太さ の帯
	if (gm.w > 0.5 && h <= 0.0) { m.a = 0.0; }   // 陸だけ（WaterMask の逆）＝標高 0 以下（海面）は塗らない
	m.a *= gmP.z;
	return m;
}`,Md=`
// 窓 uv → テクスチャ uv（v 反転）。分割（Cesium の ImageryLayer.splitDirection・p.y ≥ 0）は窓が左右の半分に焼いてある＝画面の x（fx）で半分を選ぶ（gl/glsl.ts gndUV と同式）
fn gndUV0(uv: vec2f, fx: f32, sp: f32) -> vec2f {
	var t = vec2f(clamp(uv.x, 0.0, 1.0), 1.0 - clamp(uv.y, 0.0, 1.0));
	if (sp >= 0.0) { t.x = clamp(t.x * 0.5, 0.002, 0.498) + select(0.0, 0.5, fx >= sp); }
	return t;
}
`,on=`
struct Frame {
	mvp: mat4x4f,
	rayF: vec4f,       // 全画面レイキャスト（#65・旧 invMvp の枠）：視線の基底（CPU f64・camera.js viewRays）v(ndc)＝F＋x·X＋y·Y。等高線が読む
	rayX: vec4f,
	rayY: vec4f,
	eyeC: vec4f,       // xyz＝目の位置・w＝|E|²−1（f64）＝sphereRay の c
	clipT: vec4f,      // mvp*[originPt,1]（CPU double）＝RTE の錨
	trig: vec4f,       // (cosLon, sinLon, cosLat, sinLat) of origin
	originPt: vec3f,   // lonlatTo3D(origin)
	eye: vec3f,        // カメラ位置（単位球ワールド）
	origin: vec2f,     // シーン原点 lon/lat (deg)
	viewport: vec2f,   // canvas 幅高 (device px)
	fogColor: vec3f,   // 霞む先の色（fill/line/bld=land基色・terrain=遠山ブルー）
	params: vec4f,     // fogNear, fogFar, logCoef, dpr
	elevBounds: vec4f, // originLng, originLat, spanLng, spanLat（アトラス被覆）
	elevP: vec4f,      // elevScaleEff((誇張/半径)×pitchフェード), hasElev(0/1), edgeFade(deg), 負の標高をそのまま描く(0/1＝低地フェード無し)
	mesh: vec4f,       // 地形メッシュの窓：xy=原点(lon,lat) zw=幅(deg)。頂点は単位格子 uv＝窓替えで作り直さない（terrain/terrainFar slot のみ非0）
	farBounds: vec4f,  // 遠景層（far）アトラス被覆＝近窓の外を受け持つ粗い R10 第2アトラス（深ズーム×チルトで常設）
	farP: vec4f,       // hasFar(0/1), farEdgeFade(deg), farPass(1=遠景メッシュパス・terrainFar slot のみ), Cesium の霧の濃さ（csFogDensity・地形と模型の頂点で csFogV）
	ellTrig: vec4f,    // 楕円体 dβ 錨 (cos2φ0, sin2φ0, cos4φ0, sin4φ0)（CPU double・原点の測地緯度）。球=vec4(0)＝補正が厳密0
	ellP: vec4f,       // x=1:楕円体（変位方向・β→φ復元のゲート）0:球, y=案A の格子 G（fill/line 系）, z=1:建物の頂点の標高は 1 標本（?elevcheap=1）, w=near 面（単位球・?nearclip=M・0＝従来＝切らない）
	cogP: vec4f,       // ユーザ COG uv 係数（f64 前計算＝f32 絶対経緯度ジッタ根治）: fill系 slot=(off.xy, 1/span)・terrain系 slot=(off.xy, mesh.zw/span)
	gnd0: vec4f,       // 地面アトラス（近窓）uv 係数＝cogP と同形（fill系＝(off.xy, 1/span)・terrain系＝(off.xy, mesh.zw/span)）
	gnd1: vec4f,       // 同・中窓
	gnd2: vec4f,       // 同・遠窓
	gnd3: vec4f,       // 同・4 段目（前景あり＝[前景,近,中,遠]・無し＝[近,中,遠,−]）
	eyeO: vec4f,       // xyz＝目−originPt（f64 で引く＝原点相対の目）・w＝原点の β（rad）。等高線の交点 δ＝eyeO＋t·d（#65）
	elevOff: vec4f,    // 等高線の標高 uv 係数（f64 前計算）：(原点の uv, 1/span)＝uv＝off＋δll·inv
	sun: vec4f,        // 太陽（#46 段 0・2026-09-26）：xyz＝方向の単位ベクトル（地球固定・y=北極＝shadow.js sunVector と同軸）・w＝昼の度合い（原点の太陽高度 −6°→+6° の smoothstep）。夜は減光した固定光へ落とす量の鍵＝段 2 の PBR が読む。段 0 では運ぶだけ
	cg: vec4f,         // 地面の照明（setGroundLighting・2026-10-26）：xyz＝光へ向く単位ベクトル（世界）・w＝0 無し／1 地形の法線／2 楕円体の上向き（cgLambert）。sun の後ろ＝packFrame の詰め順（sun 116・cg 120）と一致させる
	cgP: vec4f,        // (lambert の倍率, 足す値, 効き 0..1＝距離のフェード済み, 大気の夜側の明るさ 0.05..1・負＝暗くしない)
	cgC: vec4f,        // 光の色（czm_lightColor）
	nearBounds: vec4f, // 近景層（near・順 1a 2026-10-28）＝目の足元の細密窓（1 セル）の被覆。末尾に足す＝前の欄の詰め順は不変（tests/frame-layout.mjs）
	nearP: vec4f,      // hasNear(0/1), nearEdgeFade(deg), 0, 1/K＝clip 空間の倍率の逆数（?clipk・0＝倍率なし・上の wTrue）
	fineBounds: vec4f, // 足元層（fine・2026-10-31）＝近景層の窓の内側の 1/512°〜1/32° の窓（近景テクスチャの右半分）
	fineP: vec4f,      // hasFine(0/1), fineEdgeFade(deg), 0, 0
};
@group(0) @binding(0) var<uniform> F: Frame;
${zf}
@group(0) @binding(1) var elevTex: texture_2d<f32>;
@group(0) @binding(2) var elevSamp: sampler;
@group(0) @binding(3) var farElevTex: texture_2d<f32>;
@group(0) @binding(13) var csEnvTex: texture_cube<f32>;   // the model's specular environment (Cesium ImageBasedLighting.specularEnvironmentMaps, a prefiltered cube, mip = roughness; a dummy cube when none)
@group(0) @binding(14) var csEnvSamp: sampler;
@group(0) @binding(12) var nearElevTex: texture_2d<f32>;   // 近景層（elev() が静的参照＝bgl0/bglOvFrame の全レイアウトに必須・未使用は dummy）
// ユーザ COG（等経緯度整列 RGBA・geopbf/cog が warp 済み）。FRAME を含む全モジュールが宣言＝bgl0 が常に充足
// （未使用モジュールでは宣言だけ＝コスト無し）。bbox=[west,south,spanLon,spanLat] 絶対deg・p.x=has・行0=北＝v反転。
@group(0) @binding(4) var cogTex0: texture_2d<f32>;
@group(0) @binding(5) var<uniform> CG0: Cog0P;
// 見比べ（2 枚組・2026-10-27）＝p.y＝組か・p.z＝境の u・p.w＝半テクセル（gl/glsl.ts の COG と同式）
struct Cog0P { bbox: vec4f, p: vec4f };
fn cogPairV(uv: vec2f, p: vec4f) -> f32 {
	let v = 1.0 - uv.y;
	if (p.y < 0.5) { return v; }
	return clamp(v * 0.5, p.w, 0.5 - p.w) + select(0.0, 0.5, uv.x >= p.z);
}
fn cogTexMix0(col: vec3f, uv: vec2f) -> vec3f {
	if (CG0.p.x < 0.5) { return col; }
	if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { return col; }
	let c = textureSampleLevel(cogTex0, elevSamp, vec2f(uv.x, cogPairV(uv, CG0.p)), 0.0);
	return mix(col, c.rgb, c.a);
}
// 地面アトラス（RTT ドレープ・2026-09-21）：ラスタ基図→ベクタ塗り（3D 時）→ラスタ重ね を renderer が 3 段窓（近/中/遠・前乗算）へ合成し、
// COG と同じ場所で画素標本化（地形面そのものに写る）。行0＝北（WebGPU のレンダーターゲット）＝v 反転。3 枚とも無条件に標本化してから選ぶ（uniformity）。
@group(0) @binding(6) var gndTex0: texture_2d<f32>;
@group(0) @binding(7) var gndTex1: texture_2d<f32>;
@group(0) @binding(8) var gndTex2: texture_2d<f32>;
@group(0) @binding(9) var<uniform> GD0: GndP;
@group(0) @binding(10) var gndSamp: sampler;
@group(0) @binding(11) var gndTex3: texture_2d<f32>;
struct GndP { w0: vec4f, w1: vec4f, w2: vec4f, w3: vec4f, p: vec4f };   // w*=[W,S,spanLon,spanLat]・p.x=有効な窓の数（0..4・細かい順）・p.y=分割の画面 x（device px・負＝なし）
${Md}
fn gndMix0(col: vec3f, uv0: vec2f, uv1: vec2f, uv2: vec2f, uv3: vec2f, fx: f32) -> vec3f {
	if (GD0.p.x < 0.5) { return col; }   // 地面アトラス無し＝標本化しない（perf plan P6・2026-09-27）。GD0 は var<uniform>＝一様な分岐＝以後の textureSample は合法。GL の gndMix と同順（旧＝4 本標本化してから捨てていた）
	let c0 = textureSample(gndTex0, gndSamp, gndUV0(uv0, fx, GD0.p.y));
	let c1 = textureSample(gndTex1, gndSamp, gndUV0(uv1, fx, GD0.p.y));
	let c2 = textureSample(gndTex2, gndSamp, gndUV0(uv2, fx, GD0.p.y));
	let c3 = textureSample(gndTex3, gndSamp, gndUV0(uv3, fx, GD0.p.y));
	// 窓の縁 4% はひとつ外の窓へクロスフェード＝解像度の段差を溶かす（gl/glsl.js gndMix と同式）
	let w0 = gndEdge(uv0);
	let w1 = select(0.0, gndEdge(uv1), GD0.p.x > 1.5);
	let w2 = select(0.0, gndEdge(uv2), GD0.p.x > 2.5);
	let w3 = select(0.0, gndEdge(uv3), GD0.p.x > 3.5);
	let c = mix(mix(mix(mix(vec4f(0.0), c3, w3), c2, w2), c1, w1), c0, w0);
	return col * (1.0 - c.a) + c.rgb;   // 前乗算＝over 合成
}
fn gndEdge(uv: vec2f) -> f32 {   // 窓内 1・縁 4% で 0 へ・外 0
	let d = min(uv, vec2f(1.0) - uv);
	return clamp(min(d.x, d.y) / 0.04, 0.0, 1.0);
}
// 描画役割毎の小物（renderer.js が役割別スロットに詰める）：
//   fill/line … p0 = (seaGate, lift(m・線の接地リフト。塗りは 3D では地面アトラス側＝未使用), 0, α)
//   terrain  … p0 = (land.rgb, 0)  p1 = (hypso.rgb, hypso量)  p2 = (1/hypso最大標高, 0, 0, 0)
//   building … p0 = (bldColor.rgb, 0)
//   contour  … p0 = (cColor.rgb, 主曲線間隔m)  p1 = (計曲線間隔m, 濃さ, 0, 0)
//   fill/line の層の画面効果（style 互換 S-P1-1/3/4/5・2026-10-22・gl の u_tr/u_blur/u_cj/u_dashP/u_dashI/u_patP/u_patK と同じ意味）＝
//   tr = (東 px, 南 px, 今の zoom の 1px の弧（度）, 破線でずらす md の列のずらし（CSS px・線分プールの語 6 が距離＝paintzoom.ts の層で 1 つの値）)  lx = (blur（px か半径の割合）, blur の種類 0 線/1 円, cj＝cap|join<<2|round(ml×8)<<4, patK＝模様の 1 度の px)
//   dashP = (周期 P, 線の区間の数（0＝破線でない）, 丸い端 1/0, floor(zoom) の px ÷ z24 の px)  dashI0/1 = 区間 [a,b]×4  patP = (原点の位相 x, y, 1/幅, 1/高さ・z＝0 で模様なし)
//   役割だけのスロット（paramBG）は全部 0＝今までの絵。層ごとの値は renderer の lxBind が別のスロットに詰める
//   ズーム連続（V-Ph3＝S-P1-2・paintzoom.ts・gl の u_pz/u_pzC/u_pzO と同じ意味・2026-11-01 WebGPU 版）＝pz = (色を差し替える 1, 線幅を差し替える 1, 半幅（CSS px）, floor(z) の半幅（破線の尺）)
//   pzC = 差し替える色（RGBA・不透明度を掛けた値）  pzO = (ずらしを差し替える 1, 今の z のずらし（CSS px）, paint 表の (b) 類＝描く列が表を読む（1＝色・2＝色と線の半幅）, 0)。全部 0＝頂点の値
struct DrawP { p0: vec4f, p1: vec4f, p2: vec4f, tr: vec4f, lx: vec4f, dashP: vec4f, dashI0: vec4f, dashI1: vec4f, patP: vec4f, pz: vec4f, pzC: vec4f, pzO: vec4f };
@group(1) @binding(0) var<uniform> P: DrawP;
const D2R: f32 = 0.017453292519943295;
// 層の *-translate（S-P1-4/5）：地面の上でずらす（gl FX_TR の trLL と同式）＝経度だけ cos φ で割る。P.tr.z＝0 で 0
fn trLL(ll: vec2f) -> vec2f { return vec2f(P.tr.x / max(cos(ll.y * D2R), 1e-3), -P.tr.y) * P.tr.z; }
// GPU の sin() は微小角で信用できない（glsl.js sinP と同一のテイラー切替）
fn sinP(x: f32) -> f32 {
	let x2 = x * x;
	return select(sin(x), x * (1.0 - x2 * (1.0 / 6.0) * (1.0 - x2 * (1.0 / 20.0))), abs(x) < 0.1);
}
fn cosP(x: f32) -> f32 { let s = sinP(0.5 * x); return 1.0 - 2.0 * s * s; }
// ── 楕円体（?ell=1・段階B）＝glsl.js と1:1：dlat（測地緯度差分）→dβ（更成緯度差分）の閉形式差分。
// 球＝F.ellTrig=vec4(0) で補正が厳密0。F.trig は β の三角を運ぶ（renderer packFrame が配る）。
const ELL_NU: f32 = 0.0016792203863837047;
const ELL_NU2: f32 = 0.0000014098905530233192;
const ELL_INV_R: f32 = 1.0033640898209764;
fn dBeta(dp: f32) -> f32 {
	if (F.ellP.x < 0.5) { return dp; }   // 球＝恒等を早期return（uniform分岐）＝補正の三角関数を毎頂点払わない
	let sd = sinP(dp); let cd = cosP(dp); let s2d = sinP(2.0 * dp); let c2d = cosP(2.0 * dp);
	return dp - 2.0 * ELL_NU  * (F.ellTrig.x * cd  - F.ellTrig.y * sd)  * sd
	          + 2.0 * ELL_NU2 * (F.ellTrig.z * c2d - F.ellTrig.w * s2d) * s2d;
}
// 標高の変位方向：球＝β動径（従来の dir）・楕円体＝測地法線の β空間像（glsl.js liftDir と同式）
fn liftDir(ll: vec2f, dir: vec3f) -> vec3f {
	if (F.ellP.x < 0.5) { return dir; }
	let p = ll.y * D2R; let l = ll.x * D2R; let cp = cos(p);
	return vec3f(cp * cos(l), sin(p) * ELL_INV_R, cp * sin(l));
}
// β→φ 復元（deg）＝レイキャスト系（asin=β）から elev() を引く時に通す。球=恒等（glsl.js geoLat と同式）
fn geoLat(betaDeg: f32) -> f32 {
	let b = betaDeg * D2R;
	return betaDeg + F.ellP.x * degrees(ELL_NU * sin(2.0 * b) + ELL_NU2 * sin(4.0 * b));
}
// 頂点3D − originPt を桁落ちなしで直接作る（cos(θ)-1=-2sin²(θ/2)）＝glsl.js deltaToRel と同式
// dlat は dBeta で β差分へ（球では恒等）＝以降は純粋な球面幾何（β単位球）
fn deltaToRel(dDeg: vec2f) -> vec3f {
	let da = dDeg.x * D2R; let db = dBeta(dDeg.y * D2R);
	let sda = sinP(da); let sdb = sinP(db);
	let sha = sinP(da * 0.5); let shb = sinP(db * 0.5);
	let cdaM1 = -2.0 * sha * sha; let cdbM1 = -2.0 * shb * shb;
	let cda = 1.0 + cdaM1; let cdb = 1.0 + cdbM1;
	let ccM1 = cdaM1 + cdbM1 + cdaM1 * cdbM1;
	let cLon = F.trig.x; let sLon = F.trig.y; let cLat = F.trig.z; let sLat = F.trig.w;
	let rx = cLat * cLon * ccM1 - cLat * sLon * cdb * sda - sLat * cLon * sdb * cda + sLat * sLon * sdb * sda;
	let ry = sLat * cdbM1 + cLat * sdb;
	let rz = cLat * sLon * ccM1 + cLat * cLon * cdb * sda - sLat * sLon * sdb * cda - sLat * cLon * sdb * sda;
	return vec3f(rx, ry, rz);
}
fn fogOf(w: vec3f) -> f32 {
	return clamp((distance(F.eye, w) - F.params.x) / max(F.params.y - F.params.x, 1e-6), 0.0, 1.0);
}
// clip 空間の倍率 K（?clipk=N＝2^N・2026-11-05 Galaxy/Mali-G615 実機「手前の建物が足元へ細長く伸びる」）：単位球の世界では近景の clip w が 1e-6 級と極端に小さく、
// Mali の固定機能（透視除算／クリッパ）が w≈0 と扱う読み。packFrame が F.mvp と F.clipT（模型は B.clipMesh）を K 倍して渡す＝斉次座標なので x/w・z/w は不変（K は 2 のべき＝ビット同値）。
// 深度の式だけは本当の w（K 分の 1）が要る＝ここで戻す（F.nearP.w＝1/K・0＝従来＝倍率なし）
fn wTrue(w: f32) -> f32 { return select(w, w * F.nearP.w, F.nearP.w > 0.0); }
// クリップ z ← 対数深度（WebGPU z01）。GL 版 applyLogDepth の window 深度と同値
fn logDepthZ(w: f32) -> f32 {
	return log1pS(max(wTrue(w), 1e-30)) * 1.4426950 * F.params.z * 0.5 * w;   // 1.0+w を f32 で作らない（下の log1pS）：目が数 m まで寄った 1 m 級の模型は表と裏が同じ深度になり裏が透けた（2026-10-28）
}
// 画素ごとの深度（frag_depth・#62）＝z_ndc＝logDepthZ(w)/w＝0.5·logCoef·log2(1+w)。1+w を f32 で作ると w が 1.2e-7（≈0.76m）刻みに量子化され、
// 画素ごとに書くと 0.76m の階段になる（AO が横縞の壁として見た＝実 GPU 2026-09-29）。log1p を級数で（AO の expm1s と対・w<0.1＝7 次・相対 1e-9）
fn log1pS(w: f32) -> f32 { if (w < 0.1) { return w * (1.0 - w * (0.5 - w * (0.33333334 - w * (0.25 - w * (0.2 - w * (0.16666667 - w * 0.14285715)))))); } return log(1.0 + w); }
fn fragDepthOf(w: f32) -> f32 { return log1pS(max(wTrue(w), 1e-30)) * 1.4426950 * F.params.z * 0.5; }
// 近景の切り取り（?nearclip=M・2026-11-05 Galaxy/Mali-G615 実機「手前の建物が手前に伸びる」）：対数深度を頂点で書くと clip z≈0（w≪1 で z∝w²）＝
// 本当の near 面で切れず、カメラの後ろにかかる壁は w≈0 の点で切られて x/w が無限遠に飛ぶ（Apple/デスクトップは同次座標のまま耐える・Mali は固定小数点の範囲を超えて壊れる）。
// frag_depth を書くパイプライン（fragDepthWgsl）だけ、頂点の z を透視の線形（z=(w−n)·f/(f−n)＝near n・far f＝logCoef から復元）にして GPU に n で切らせる。深度の値は frag_depth が書く＝不変。
fn nearClipZ(w: f32) -> f32 { let n = F.ellP.w; let f = exp2(2.0 / F.params.z) - 1.0; let k = select(1.0, 1.0 / F.nearP.w, F.nearP.w > 0.0); return (w - n * k) * f / (f - n); }   // w は K 倍の clip w（上の wTrue）
// sRGB ⇄ リニア（#46 段 0）。模型の baseColor は rgba8unorm-srgb ビューで読む＝標本化の時点でリニア。照明の計算はリニアで、出口で符号化する。
// 出力面は素の bgra8/rgba8（sRGB ビューにしない＝基図・地形・建物は今までどおり表示空間の値をそのまま書く）。
fn srgbEncode(c: vec3f) -> vec3f {
	let x = max(c, vec3f(0.0));
	return select(1.055 * pow(x, vec3f(1.0 / 2.4)) - 0.055, x * 12.92, x <= vec3f(0.0031308));
}
fn srgbDecode(c: vec3f) -> vec3f {
	let x = max(c, vec3f(0.0));
	return select(pow((x + 0.055) / 1.055, vec3f(2.4)), x / 12.92, x <= vec3f(0.04045));
}
// ── PBR の部品（#46 段 2・2026-09-26）。単位は「原点で水平な白が 1」（CPU が E_ref で正規化＝自動露出）。
// 環境光＝空の放射輝度（段 1 と同じ散乱式・CPU で天球を積分）の SH9（照度の係数 A_l と 1/E_ref を CPU が畳み済み）＝局所系（x=東・y=北・z=上）で評価。
// 太陽＝F.sun.xyz（地球固定）・強さ lp.rgb（透過率込み・正規化）。夜（F.sun.w→0）は段 0 の固定光（局所系・北寄り 64°）へ連続に落とす（lp.w＝固定光の重み）。
// fill＝昼でも固定光を少し混ぜて陰の壁を読めるようにする（地図の読みやすさ・view.pbrFill・sh[0].w）。
const PBR_PI: f32 = 3.14159265;
fn pbrLocal(pos: vec3f) -> mat3x3f {   // 列＝東・北・上
	let up = normalize(pos);
	let e0 = cross(vec3f(0.0, 1.0, 0.0), up);
	let east = select(normalize(e0), vec3f(1.0, 0.0, 0.0), dot(e0, e0) < 1e-12);
	return mat3x3f(east, cross(up, east), up);
}
fn pbrSH(sh: array<vec4f, 9>, nl: vec3f) -> vec3f {   // 照度 E(n)/E_ref（実数 SH の基底・係数は CPU 側で A_l/E_ref 込み）
	let x = nl.x; let y = nl.y; let z = nl.z;
	return max(sh[0].xyz * 0.282095 + sh[1].xyz * (0.488603 * y) + sh[2].xyz * (0.488603 * z) + sh[3].xyz * (0.488603 * x)
		+ sh[4].xyz * (1.092548 * x * y) + sh[5].xyz * (1.092548 * y * z) + sh[6].xyz * (0.315392 * (3.0 * z * z - 1.0))
		+ sh[7].xyz * (1.092548 * x * z) + sh[8].xyz * (0.546274 * (x * x - y * y)), vec3f(0.0));
}
fn pbrFixed(nl: vec3f) -> f32 {   // 段 0 の固定光（局所系）＝屋根 0.9・陰の壁 0.62
	return 0.62 + 0.28 * clamp(dot(nl, normalize(vec3f(0.0, 0.44, 0.90))), 0.0, 1.0);
}
fn pbrEnvBRDF(F0: vec3f, rough: f32, nv: f32) -> vec3f {   // Karis の解析近似（LUT 無し）
	let r = rough * vec4f(-1.0, -0.0275, -0.572, 0.022) + vec4f(1.0, 0.0425, 1.04, -0.04);
	let a004 = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
	let AB = vec2f(-1.04, 1.04) * a004 + r.zw;
	return F0 * AB.x + AB.y;
}
// Cesium の模型の照明（@ortho-earth/cesium の setMeshLighting・2026-10-26）＝gl/glsl.ts csLit と同式：czm_pbrLighting（直接光）＋環境光（SH9 の拡散＋反射の向きの SH9 の鏡面・Karis の brdf 近似）
// → czm_pbrNeutralTonemapping → pow(1/2.2)。SH は Cesium の立方体図の系（x 東・y 上・z 南）＝局所系（東・北・上）から写す
fn csSH(sh: array<vec4f, 9>, n: vec3f) -> vec3f {
	let L = sh[0].xyz + sh[1].xyz * n.y + sh[2].xyz * n.z + sh[3].xyz * n.x + sh[4].xyz * (n.y * n.x) + sh[5].xyz * (n.y * n.z)
		+ sh[6].xyz * (3.0 * n.z * n.z - 1.0) + sh[7].xyz * (n.z * n.x) + sh[8].xyz * (n.x * n.x - n.y * n.y);
	return max(L, vec3f(0.0));
}
fn csTonemap(c0: vec3f) -> vec3f {
	let x = min(c0.r, min(c0.g, c0.b));
	let offset = select(0.04, x - 6.25 * x * x, x < 0.08);
	var color = c0 - offset;
	let peak = max(color.r, max(color.g, color.b));
	if (peak < 0.76) { return color; }
	let dd = 0.24; let newPeak = 1.0 - dd * dd / (peak + dd - 0.76);
	color *= newPeak / peak;
	let g = 1.0 - 1.0 / (0.15 * (peak - newPeak) + 1.0);
	return mix(color, vec3f(newPeak), g);
}
// CESIUM_primitive_outline (PrimitiveOutlineStageFS): an edge coordinate within 0.75 px of 1 takes the outline colour; Cesium's mip-mapped lookup
// fades the line as the coordinate's footprint grows past 1/16 (cf. glsl MESH_FS olMix). The mesh FS sets these (olC.a = 0: none)
var<private> olV: vec3f; var<private> olW: vec3f; var<private> olC: vec4f;
fn olMix(b: vec3f) -> vec3f {
	if (olC.a <= 0.0) { return b; }
	let t = max(olW, vec3f(1.0 / 4096.0));
	let o = 0.753 * clamp((olV - 1.0) / t + 1.5, vec3f(0.0), vec3f(1.0)) * min(vec3f(1.0), 1.0 / (16.0 * t));
	return mix(b, olC.rgb, olC.a * max(o.x, max(o.y, o.z)));
}
// Cesium's czm_phong (the entity geometry / Primitive appearances, csL.w 3) = gl/glsl.ts csPhong: two lights at the eye, along the view (eye z)
// and from the camera's up (eye y); ambient 0.5·diffuse; specular 0. F.rayF / F.rayY = the camera's forward and up (world)
fn csPhong(n: vec3f) -> f32 { return 0.5 + 0.5 * (max(dot(n, -normalize(F.rayF.xyz)), 0.0) + max(dot(n, normalize(F.rayY.xyz)), 0.0)); }
struct CsIn { base: vec3f, n: vec3f, pos: vec3f, v: vec3f, metallic: f32, rough: f32, ao: f32, emissive: vec3f, sunK: f32, cc: vec2f, ncc: vec3f };   // cc＝KHR_materials_clearcoat (factor, roughness)・ncc＝its normal (the geometric one)
fn csLit(i: CsIn, sh: array<vec4f, 9>, csL: vec4f, csC: vec4f, csI: vec4f) -> vec3f {   // base＝リニア。戻り＝表示空間（sRGB）
	let l = normalize(csL.xyz); let h = normalize(i.v + l);
	let M = pbrLocal(i.pos);
	let nl3 = transpose(M) * i.n; let rl3 = transpose(M) * reflect(-i.v, i.n);
	let nC = vec3f(-nl3.x, nl3.z, -nl3.y); let rC = vec3f(-rl3.x, rl3.z, -rl3.y);   // cube-map frame (x east, y up, z south): pbrLocal's first column points west (the world axes are mirrored)
	let diffuse = olMix(i.base * (1.0 - i.metallic)); let f0 = mix(vec3f(0.04), i.base, i.metallic);
	let VdotH = clamp(dot(i.v, h), 0.0, 1.0); let NdotL = clamp(dot(i.n, l), 0.001, 1.0); let NdotV = clamp(dot(i.n, i.v), 0.0, 1.0); let NdotH = clamp(dot(i.n, h), 0.0, 1.0);
	let f90 = vec3f(clamp(max(f0.r, max(f0.g, f0.b)) * 25.0, 0.0, 1.0));
	let vs = 1.0 - VdotH; let F = f0 + (f90 - f0) * vs * vs * vs * vs * vs;
	let a = i.rough * i.rough; let a2 = a * a;
	let GGX = NdotL * sqrt(NdotV * NdotV * (1.0 - a2) + a2) + NdotV * sqrt(NdotL * NdotL * (1.0 - a2) + a2);
	let G = select(0.0, 0.5 / GGX, GGX > 0.0);
	let f = (NdotH * a2 - NdotH) * NdotH + 1.0;
	let D = a2 / (PBR_PI * f * f);
	var color = ((vec3f(1.0) - F) * diffuse / PBR_PI + F * G * D) * NdotL * csC.rgb * i.sunK + i.emissive;
	let rr = i.rough * vec4f(-1.0, -0.0275, -0.572, 0.022) + vec4f(1.0, 0.0425, 1.04, -0.04);
	let a004 = min(rr.x * rr.x, exp2(-9.28 * NdotV)) * rr.x + rr.y;
	let AB = vec2f(-1.04, 1.04) * a004 + rr.zw;
	let f90i = max(vec3f(1.0 - i.rough), f0); let vn = 1.0 - NdotV; let Fn = f0 + (f90i - f0) * vn * vn * vn * vn * vn;
	let FssEss = Fn * AB.x + AB.y;
	let avgF = f0 + (vec3f(1.0) - f0) / 21.0; let Ems = 1.0 - AB.x - AB.y;
	let FmsEms = FssEss * avgF * Ems / (vec3f(1.0) - avgF * Ems);
	color += (csSH(sh, nC) * (FmsEms + (vec3f(1.0) - FssEss - FmsEms) * diffuse) * csI.x + select(csSH(sh, rC) * csC.w, textureSampleLevel(csEnvTex, csEnvSamp, rC, i.rough * csI.w).rgb, csI.z > 0.5) * FssEss * csI.y) * i.ao;
	if (i.cc.x > 0.0) {   // KHR_materials_clearcoat (Cesium's clearcoat layer): GGX with f0 0.04 on the geometric normal, its Fresnel taking from the base under it
		let cn = i.ncc; let cNdotL = clamp(dot(cn, l), 0.001, 1.0); let cNdotV = clamp(dot(cn, i.v), 0.0, 1.0); let cNdotH = clamp(dot(cn, h), 0.0, 1.0);
		let crl = transpose(M) * reflect(-i.v, cn); let crC = vec3f(-crl.x, crl.z, -crl.y);
		let cr = clamp(i.cc.y, 0.0, 1.0); let ca = cr * cr; let ca2 = ca * ca; let cF = 0.04 + 0.96 * pow(1.0 - VdotH, 5.0);
		let cGGX = cNdotL * sqrt(cNdotV * cNdotV * (1.0 - ca2) + ca2) + cNdotV * sqrt(cNdotL * cNdotL * (1.0 - ca2) + ca2); let cG = select(0.0, 0.5 / cGGX, cGGX > 0.0);
		let cf = (cNdotH * ca2 - cNdotH) * cNdotH + 1.0; let cD = ca2 / (PBR_PI * cf * cf);
		let crr = cr * vec4f(-1.0, -0.0275, -0.572, 0.022) + vec4f(1.0, 0.0425, 1.04, -0.04);
		let ca004 = min(crr.x * crr.x, exp2(-9.28 * cNdotV)) * crr.x + crr.y; let cAB = vec2f(-1.04, 1.04) * ca004 + crr.zw;
		let cFv = 0.04 + 0.96 * pow(1.0 - cNdotV, 5.0);
		let cEnv = select(csSH(sh, crC) * csC.w, textureSampleLevel(csEnvTex, csEnvSamp, crC, cr * csI.w).rgb, csI.z > 0.5);
		color = color * (1.0 - i.cc.x * cFv) + i.cc.x * (cF * cG * cD * cNdotL * csC.rgb * i.sunK + cEnv * (0.04 * cAB.x + cAB.y) * csI.y * i.ao);
	}
	return pow(max(csTonemap(color), vec3f(0.0)), vec3f(1.0 / 2.2));
}
struct PbrIn { base: vec3f, n: vec3f, pos: vec3f, v: vec3f, metallic: f32, rough: f32, ao: f32, sunK: f32, lp: vec4f, fill: f32 };
// 戻り＝リニアの放射輝度（正規化）。metallic 0・rough 1・ao 1＝拡散だけ（素の建物メッシュ）
fn pbrShade(i: PbrIn, sh: array<vec4f, 9>) -> vec3f {
	let M = pbrLocal(i.pos);
	let nl3 = transpose(M) * i.n;
	let s = F.sun.xyz;
	let nv = max(dot(i.n, i.v), 1e-4); let nl = max(dot(i.n, s), 0.0);
	let h = normalize(i.v + s); let nh = max(dot(i.n, h), 0.0); let vh = max(dot(i.v, h), 0.0);
	let F0 = mix(vec3f(0.04), i.base, i.metallic);
	let a = max(i.rough * i.rough, 0.002); let a2 = a * a;
	let dd = nh * nh * (a2 - 1.0) + 1.0;
	let D = a2 / (PBR_PI * dd * dd);
	let k = (i.rough + 1.0) * (i.rough + 1.0) / 8.0;
	let G = (nv / (nv * (1.0 - k) + k)) * (nl / (nl * (1.0 - k) + k));
	let Fr = F0 + (vec3f(1.0) - F0) * pow(1.0 - vh, 5.0);
	let spec = D * G * Fr / (4.0 * nv * nl + 1e-4);
	let kd = (vec3f(1.0) - Fr) * (1.0 - i.metallic);
	let sunE = i.lp.rgb * i.sunK;
	let Esky = pbrSH(sh, nl3) * i.ao;
	let r = reflect(-i.v, i.n);
	let envSpec = pbrSH(sh, transpose(M) * r) * pbrEnvBRDF(F0, i.rough, nv) * i.ao;
	let phys = kd * i.base * (nl * sunE + Esky) + PBR_PI * spec * nl * sunE + envSpec * (1.0 - i.metallic * 0.0);
	let wP = (1.0 - i.fill) * (1.0 - i.lp.w);   // 物理の重み＝昼×(1−fill)。残りは固定光
	return phys * wP + i.base * pbrFixed(nl3) * (1.0 - wP);
}
// 標高サンプラ（アトラス範囲内なら高さm・外は0）。窓の縁の edgeFade 込み＝glsl.js ELEV と同式。
// textureSampleLevel＝頂点/フラグメント両ステージで合法（暗黙 LOD 不要。mip 無し＝GL の texture() と同値）
fn elevFadeAt(uv: vec2f) -> f32 {
	if (F.elevP.z <= 0.0) { return 1.0; }
	let w = vec2f(F.elevP.z) / F.elevBounds.zw;
	return min(smoothstep(0.0, w.x, min(uv.x, 1.0 - uv.x)), smoothstep(0.0, w.y, min(uv.y, 1.0 - uv.y)));
}
// 遠景層＝近窓の縁は「0 へ落とす」でなく「遠層の値へ溶かす」（ズームインで近窓が縮んでも遠方の山が
// 消えない一般則）。遠層なし（farP.x=0）は elevFar=0 で従来式 near×fade に厳密一致＝挙動不変。glsl.js ELEV と同式。
fn elevFar(ll: vec2f) -> f32 {
	if (F.farP.x < 0.5) { return 0.0; }
	let uv = (ll - F.farBounds.xy) / F.farBounds.zw;
	if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { return 0.0; }
	var f = 1.0;
	if (F.farP.y > 0.0) {   // 遠窓自身の縁は従来どおり 0 へフェード（その先は覆いが無い）
		let w = vec2f(F.farP.y) / F.farBounds.zw;
		f = min(smoothstep(0.0, w.x, min(uv.x, 1.0 - uv.x)), smoothstep(0.0, w.y, min(uv.y, 1.0 - uv.y)));
	}
	return textureSampleLevel(farElevTex, elevSamp, uv, 0.0).r * f;
}
// 近景層（near）＝近窓の内側に重ねる細密窓。縁は近窓の値へ溶かす（far の一般則の内側版）。無し（nearP.x=0）は base＝挙動不変。glsl.ts ELEV と同式
// 近景テクスチャは 2 セル幅：左半分＝近景層・右半分＝足元層（fine）。足元層は近景層の値へ縁で溶かす。無し（fineP.x=0）は近景層のまま。glsl.ts ELEV と同式
fn elevFine(ll: vec2f, base: f32) -> f32 {
	if (F.fineP.x < 0.5) { return base; }
	let uv = (ll - F.fineBounds.xy) / F.fineBounds.zw;
	if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { return base; }
	let w = vec2f(F.fineP.y) / F.fineBounds.zw;
	let f = min(smoothstep(0.0, w.x, min(uv.x, 1.0 - uv.x)), smoothstep(0.0, w.y, min(uv.y, 1.0 - uv.y)));
	return mix(base, textureSampleLevel(nearElevTex, elevSamp, vec2f(0.5 + uv.x * 0.5, uv.y), 0.0).r, f);
}
fn elevNear(ll: vec2f, base: f32) -> f32 {
	if (F.nearP.x < 0.5) { return base; }
	let uv = (ll - F.nearBounds.xy) / F.nearBounds.zw;
	if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { return base; }
	let w = vec2f(F.nearP.y) / F.nearBounds.zw;
	let f = min(smoothstep(0.0, w.x, min(uv.x, 1.0 - uv.x)), smoothstep(0.0, w.y, min(uv.y, 1.0 - uv.y)));
	return elevFine(ll, mix(base, textureSampleLevel(nearElevTex, elevSamp, vec2f(uv.x * 0.5, uv.y), 0.0).r, f));
}
// 窓の縁の溶かし幅の内側か（＝その層の重みが 1）。elevNear／elevFine の f と同じ式
fn elevIn(uv: vec2f, wDeg: f32, span: vec2f) -> bool {
	let w = vec2f(wDeg) / span;
	return min(smoothstep(0.0, w.x, min(uv.x, 1.0 - uv.x)), smoothstep(0.0, w.y, min(uv.y, 1.0 - uv.y))) >= 1.0;
}
// 層を重ねた標高。どの層も「窓の縁だけ下の層へ溶かす」＝縁の帯の外では一番上の層の値そのもの（重み 1）＝その 1 標本だけ引く
// （2026-11-30・M1 の傾けた眺め：線・塗り・建物の頂点ごとの標高読みが 1 描画 39 ms のうち約 20 ms。足元まで寄ると 1 点で主・遠・近景・足元の 4 標本、
// elevQ の 4 隅で 16 標本だった）。縁の帯の中だけ従来どおり全部の層を引いて溶かす＝値は同じ
fn elev(ll: vec2f) -> f32 {
	if (F.elevP.y < 0.5) { return 0.0; }
	let uv = (ll - F.elevBounds.xy) / F.elevBounds.zw;
	if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { return elevFar(ll); }
	var inNear = false;
	if (F.nearP.x > 0.5) {
		let un = (ll - F.nearBounds.xy) / F.nearBounds.zw;
		if (un.x >= 0.0 && un.x <= 1.0 && un.y >= 0.0 && un.y <= 1.0) {
			inNear = true;
			var inFine = false;
			if (F.fineP.x > 0.5) {
				let uf = (ll - F.fineBounds.xy) / F.fineBounds.zw;
				if (uf.x >= 0.0 && uf.x <= 1.0 && uf.y >= 0.0 && uf.y <= 1.0) {
					inFine = true;
					if (elevIn(uf, F.fineP.y, F.fineBounds.zw)) { return textureSampleLevel(nearElevTex, elevSamp, vec2f(0.5 + uf.x * 0.5, uf.y), 0.0).r; }
				}
			}
			if (!inFine && elevIn(un, F.nearP.y, F.nearBounds.zw)) { return textureSampleLevel(nearElevTex, elevSamp, vec2f(un.x * 0.5, un.y), 0.0).r; }
		}
	}
	if (!inNear && elevFadeAt(uv) >= 1.0) { return textureSampleLevel(elevTex, elevSamp, uv, 0.0).r; }
	return elevNear(ll, mix(elevFar(ll), textureSampleLevel(elevTex, elevSamp, uv, 0.0).r, elevFadeAt(uv)));
}
// 軽い標高（?elevcheap=1・F.ellP.z＝1・2026-11-04 実機 Mali：建物の頂点ごとの elev/elevQ（3〜12 標本）が床だった）＝主アトラス 1 標本だけ。
// 近景・足元層と縁フェードは引かない＝建物の足元が描画メッシュ面と数十 cm〜数 m ずれ得る（非力 GPU の見た目の代償）。窓の外は遠層 1 標本。
fn elev1(ll: vec2f) -> f32 {
	if (F.elevP.y < 0.5) { return 0.0; }
	let uv = (ll - F.elevBounds.xy) / F.elevBounds.zw;
	if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { return elevFar(ll); }
	return textureSampleLevel(elevTex, elevSamp, uv, 0.0).r;
}
// 案A（gl/glsl.js QELEV と 1:1）: 線・塗りのドレープ標高を「地形メッシュと同じ折れ線面」に量子化＝
// 同じ格子頂点で elev() を取り同じ三角形分割（対角 a-c-b / b-c-d）で補間＝描画されている面に厳密に乗る。
// fill系 slot は packFrame が F.mesh=近メッシュ窓・F.ellP.y=G を配る（地形なしは G=0＝素の elev()）。
fn elevQ(ll: vec2f) -> f32 {
	let G = F.ellP.y;
	if (G < 1.5) { return elev(ll); }
	// 近景層（順 1a）の窓の内側は近景メッシュパス（同じ単位格子を窓へ縮めた物）が地面＝その格子で量子化（主パスはそこを discard 済み・2026-10-28）
	var win = F.mesh;
	if (F.nearP.x > 0.5) { let gn = (ll - F.nearBounds.xy) / F.nearBounds.zw; if (gn.x >= 0.0 && gn.x <= 1.0 && gn.y >= 0.0 && gn.y <= 1.0) { win = F.nearBounds; } }
	if (F.fineP.x > 0.5) { let gf = (ll - F.fineBounds.xy) / F.fineBounds.zw; if (gf.x >= 0.0 && gf.x <= 1.0 && gf.y >= 0.0 && gf.y <= 1.0) { win = F.fineBounds; } }   // 足元層の窓の内側は足元メッシュパスの格子
	let g = (ll - win.xy) / win.zw;
	if (g.x < 0.0 || g.x > 1.0 || g.y < 0.0 || g.y > 1.0) { return elev(ll); }
	let N = G - 1.0;
	let gc = min(g * N, vec2f(N - 1e-4));
	let gi = floor(gc);
	let gf = gc - gi;
	let st = win.zw / N;
	let b0 = win.xy + gi * st;
	// 三角形の 3 頂点だけ引く（4 隅のうち、点が乗っている側の三角形に無い 1 隅は式に出ない）＝標本 4→3・値は同じ
	let lo = gf.x + gf.y < 1.0;
	let pc = b0 + select(st, vec2f(0.0), lo);   // 直角の頂点＝下の三角形は h00・上の三角形は h11
	let p1 = b0 + vec2f(st.x, 0.0);
	let p2 = b0 + vec2f(0.0, st.y);
	var hc = 0.0; var h10 = 0.0; var h01 = 0.0;
	// 近景・足元の層が無く（外来 DEM の地形など）、点が主窓の縁の帯から格子 1 升より内側＝3 頂点とも主アトラスの値そのもの（elev の速い道と同じ値）。
	// 層と帯の判定を 1 頂点 1 回にする（2026-11-30・M1：1 標本にしても elev を 4 回呼ぶ分が残った＝線 1 頂点で elevQ 5 回・建物の全頂点で 1 回）
	let dm = min(min(ll.x - F.elevBounds.x, F.elevBounds.x + F.elevBounds.z - ll.x), min(ll.y - F.elevBounds.y, F.elevBounds.y + F.elevBounds.w - ll.y));
	if (F.nearP.x < 0.5 && F.elevP.y > 0.5 && dm >= max(F.elevP.z, 0.0) + max(st.x, st.y)) {
		hc = textureSampleLevel(elevTex, elevSamp, (pc - F.elevBounds.xy) / F.elevBounds.zw, 0.0).r;
		h10 = textureSampleLevel(elevTex, elevSamp, (p1 - F.elevBounds.xy) / F.elevBounds.zw, 0.0).r;
		h01 = textureSampleLevel(elevTex, elevSamp, (p2 - F.elevBounds.xy) / F.elevBounds.zw, 0.0).r;
	} else { hc = elev(pc); h10 = elev(p1); h01 = elev(p2); }
	if (lo) { return hc + gf.x * (h10 - hc) + gf.y * (h01 - hc); }
	return hc + (1.0 - gf.x) * (h01 - hc) + (1.0 - gf.y) * (h10 - hc);
}
// 線の深度の余白が引く端点の標高：位置に使った値（elevL）が elevQ そのもの（F.fineP.z＝0・既定）なら、それを使い回す＝同じ点を 2 度引かない
fn elevQr(ll: vec2f, prev: f32) -> f32 {
	if (F.fineP.z < 0.5) { return prev; }
	return elevQ(ll);
}
// 線・overlay 塗りの標高の軽い版（F.fineP.z＝?lineelev・2026-11-07）：1＝elevQ と同じ格子量子化だが 4 隅を elev1（主アトラス 1 標本）で引く＝標本 16→4、
// 2＝elev1 そのまま＝標本 1（格子に乗らない＝線が地形の三角形の間で浮き沈みし得る）。0＝elevQ（従来）。
// 動機：Galaxy の滑走（京都→日本）で、線・塗りの頂点ごとの標高読み（elevQ＝elev×4＝近・遠・近景・足元で最大 16 標本）が地図の描画 125 ms のうち約 50 ms。
fn elevQ1(ll: vec2f) -> f32 {
	let G = F.ellP.y;
	if (G < 1.5) { return elev1(ll); }
	var win = F.mesh;
	if (F.nearP.x > 0.5) { let gn = (ll - F.nearBounds.xy) / F.nearBounds.zw; if (gn.x >= 0.0 && gn.x <= 1.0 && gn.y >= 0.0 && gn.y <= 1.0) { win = F.nearBounds; } }
	if (F.fineP.x > 0.5) { let gf = (ll - F.fineBounds.xy) / F.fineBounds.zw; if (gf.x >= 0.0 && gf.x <= 1.0 && gf.y >= 0.0 && gf.y <= 1.0) { win = F.fineBounds; } }
	let g = (ll - win.xy) / win.zw;
	if (g.x < 0.0 || g.x > 1.0 || g.y < 0.0 || g.y > 1.0) { return elev1(ll); }
	let N = G - 1.0;
	let gc = min(g * N, vec2f(N - 1e-4));
	let gi = floor(gc);
	let gf = gc - gi;
	let st = win.zw / N;
	let b0 = win.xy + gi * st;
	let h00 = elev1(b0);
	let h10 = elev1(b0 + vec2f(st.x, 0.0));
	let h01 = elev1(b0 + vec2f(0.0, st.y));
	let h11 = elev1(b0 + st);
	if (gf.x + gf.y < 1.0) { return h00 + gf.x * (h10 - h00) + gf.y * (h01 - h00); }
	return h11 + (1.0 - gf.x) * (h01 - h11) + (1.0 - gf.y) * (h10 - h11);
}
// 線・overlay 塗りの頂点が引く標高＝F.fineP.z（0 従来 elevQ／1 elevQ1／2 elev1）で選ぶ。uniform＝一様な分岐
fn elevL(ll: vec2f) -> f32 {
	if (F.fineP.z > 1.5) { return elev1(ll); }
	if (F.fineP.z > 0.5) { return elevQ1(ll); }
	return elevQ(ll);
}
`,Zu=`	if (GD0.p.x < 0.5) { return col; }   // 地面アトラス無し＝標本化しない（perf plan P6・2026-09-27）。GD0 は var<uniform>＝一様な分岐＝以後の textureSample は合法。GL の gndMix と同順（旧＝4 本標本化してから捨てていた）
`,af=`	let c3 = textureSample(gndTex3, gndSamp, gndUV0(uv3, fx, GD0.p.y));
`;function Ju(s){if(!s.includes("fn gndMix0("))return s;if(!s.includes(Zu)||!s.includes(af))throw new Error("gndMixSlow: rewrite markers missing = the gndMix0 source format changed");return s.replace(Zu,"").replace(af,af+`	if (GD0.p.x < 0.5) { return col; }
`)}const R1=/if \(F\.ellP\.z > 0\.5\) \{([^{}]*)\} else \{([^{}]*)\}/g;function A1(s){return s.replace(R1,(p,z)=>`{${z}}`)}const O1={noelev:[["(elA + liftP)","(liftP)"],["(elB + liftP)","(liftP)"]],nolift:[[`	if (liftZ > 0.0) {
`,`	if (false) {
`]],nogw:[["let wz = select(lineGroundW(relDb, la2, db, cdb, posS - toScreen(cdb)), lineGroundW(relDa, la1, da, cda, posS - toScreen(cda)), corner.x < 0.5);","let wz = select(cdb.w, cda.w, corner.x < 0.5);"]],nojoin:[[`	if (P.lx.z > 0.5) {
		let hp = hw0 * F.params.w;`,`	if (false) {
		let hp = hw0 * F.params.w;`]],joinfs0:[["o.jk = vec4f(ra.k, rb.k, ra.bev, rb.bev);","o.jk = vec4f(0.0, 0.0, ra.bev, rb.bev);"]],joinflag0:[["	let la1 = F.origin + q1; let la2 = F.origin + q2;",`	jf0 = 0u;
	let la1 = F.origin + q1; let la2 = F.origin + q2;`]],joinold:[[`struct LineEnd { k: f32, j: vec4f, bev: f32, ext: f32 };
struct RelD { r: vec3f, e: vec3f, n: vec3f };
fn relD(dDeg: vec2f) -> RelD {
	let da = dDeg.x * D2R; let db = dBeta(dDeg.y * D2R);
	let sda = sinP(da); let sdb = sinP(db);
	let sha = sinP(da * 0.5); let shb = sinP(db * 0.5);
	let cdaM1 = -2.0 * sha * sha; let cdbM1 = -2.0 * shb * shb;
	let cda = 1.0 + cdaM1; let cdb = 1.0 + cdbM1;
	let ccM1 = cdaM1 + cdbM1 + cdaM1 * cdbM1;
	let cLon = F.trig.x; let sLon = F.trig.y; let cLat = F.trig.z; let sLat = F.trig.w;
	var o: RelD;
	o.r = vec3f(cLat * cLon * ccM1 - cLat * sLon * cdb * sda - sLat * cLon * sdb * cda + sLat * sLon * sdb * sda, sLat * cdbM1 + cLat * sdb, cLat * sLon * ccM1 + cLat * cLon * cdb * sda - sLat * sLon * sdb * cda - sLat * cLon * sdb * sda);
	o.e = D2R * vec3f(-cLat * cLon * sda * cdb - cLat * sLon * cdb * cda + sLat * cLon * sdb * sda + sLat * sLon * sdb * cda, 0.0, -cLat * sLon * sda * cdb + cLat * cLon * cdb * cda + sLat * sLon * sdb * sda - sLat * cLon * sdb * cda);
	o.n = D2R * vec3f(-cLat * cLon * cda * sdb + cLat * sLon * sdb * sda - sLat * cLon * cdb * cda + sLat * sLon * cdb * sda, -sLat * sdb + cLat * cdb, -cLat * sLon * cda * sdb - cLat * cLon * sdb * sda - sLat * sLon * cdb * cda - sLat * cLon * cdb * sda);
	return o;
}
fn jDir(c: vec4f, R: RelD, dq: vec2f) -> vec2f {
	let dc = F.mvp * vec4f(R.e * dq.x + R.n * dq.y, 0.0);
	let g = (dc.xy * c.w - c.xy * dc.w) / (c.w * c.w);
	return vec2f(g.x * 0.5 * F.viewport.x, -g.y * 0.5 * F.viewport.y);
}
`,`struct LineEnd { k: f32, j: vec4f, bev: f32, ext: f32 };
`],["fn lineEnd(d0in: vec2f, sj: vec2f, d1in: vec2f, hp: f32, start: bool, link: u32) -> LineEnd {","fn lineEnd(x: vec2f, jt: vec2f, y: vec2f, h: f32, hp: f32, start: bool, link: u32) -> LineEnd {"],[`	var d0 = d0in; var d1 = d1in;
`,`	let sx = jScr(x, h); let sj = jScr(jt, h); let sy = jScr(y, h);
	var d0 = sj.xy - sx.xy; var d1 = sy.xy - sj.xy;
`],["if (l0 < 1e-4 || l1 < 1e-4) { return r; }","if (sx.z * sj.z * sy.z < 0.5 || l0 < 1e-4 || l1 < 1e-4) { return r; }"],[`	r.j = vec4f(sj, N);
`,`	r.j = vec4f(sj.xy, N);
`],["	let RA = relD(q1); let RB = relD(q2); let rela = RA.r; let relb = RB.r;","	let rela = deltaToRel(q1); let relb = deltaToRel(q2);"],["let ra = lineEnd(jDir(ca, RA, q1 - q0), toScreen(ca), jDir(ca, RA, q2 - q1), hp, true, lA);","let ra = lineEnd(q0, q1, q2, ha, hp, true, lA);"],["let rb = lineEnd(jDir(cb, RB, q2 - q1), toScreen(cb), jDir(cb, RB, q3 - q2), hp, false, lB);","let rb = lineEnd(q1, q2, q3, hb, hp, false, lB);"]],none:[[`	var hw0 = halfPx; var off0 = offT; var q1 = p1; var q2 = p2;
`,`	if (F.viewport.x > 0.0) { o.front = -1.0; o.pos = vec4f(2.0, 2.0, 2.0, 1.0); return o; }
	var hw0 = halfPx; var off0 = offT; var q1 = p1; var q2 = p2;
`]]};function D1(s,p){if(!s.includes("fn lineGroundW(")||!s.includes("-> LineOut {"))return s;for(const z of p.split(/[,.]/))for(const[L,O]of O1[z]||[])s.includes(L)||console.warn(`[linedbg] ${z}: anchor not found, no effect in this module`),s=s.replace(L,O);return s}const La=`
${on}
struct FillOut {
	@builtin(position) pos: vec4f,
	@location(0) color: vec4f,
	@location(1) front: f32,
	@location(2) fog: f32,
	@location(3) ll: vec2f,
	@location(4) pat: vec2f,   // fill-pattern（S-P1-4/5）＝模様の px（原点からの差＝メルカトルの px・縦は中ほどの緯度の cos で割る）
	@location(5) cuv: vec2f,   // COG uv（F.cogP＝f64 前計算係数×原点相対 dLL）
	@location(6) guv0: vec2f,  // 地面アトラス uv（前景/近/中/遠＝F.gnd0..3・同じ前計算）
	@location(7) guv1: vec2f,
	@location(8) guv2: vec2f,
	@location(9) guv3: vec2f,
};
@group(1) @binding(1) var patTex: texture_2d<f32>;   // fill-pattern（S-P1-4/5）＝記号帳の画像 1 枚（repeat）・模様の無い層は 1×1 の透明
@group(1) @binding(2) var patSamp: sampler;
@vertex fn vs(@location(0) a_delta: vec2f, @location(1) a_color: vec4f) -> FillOut {
	var o: FillOut;
	let dLL = a_delta + trLL(F.origin + a_delta);   // fill-translate（S-P1-4/5）＝原点相対 delta をずらす（md は a_tile を足した後）
	o.pat = vec2f(dLL.x, -dLL.y / cos((F.origin.y + dLL.y * 0.5) * D2R)) * P.lx.w;
	let ll = F.origin + dLL;                  // elev 参照用の絶対（粗くて可）
	let rel = deltaToRel(dLL);                // 頂点3D − 原点3D（小・正確）
	let dir = F.originPt + rel;               // 絶対単位球点（front/fog 用＝粗くて可）
	var p = F.clipT + F.mvp * vec4f(rel, 0.0);   // RTE：mvp*[w,1] を相殺なしで（海抜0の球面）
	p.z = logDepthZ(p.w);
	o.pos = p;
	o.color = a_color;
	if (P.pz.x > 0.5) { o.color = P.pzC; }   // ズーム連続の色（V-Ph3＝S-P1-2・paint 表の (b) 類は md の派生がここを差し替える）
	o.front = select(dot(dir, F.eye) - 1.0, 1.0, dot(F.eye, F.eye) < 1.0);
	o.fog = fogOf(dir);
	o.ll = ll;
	o.cuv = F.cogP.xy + dLL * F.cogP.zw;
	o.guv0 = F.gnd0.xy + dLL * F.gnd0.zw;
	o.guv1 = F.gnd1.xy + dLL * F.gnd1.zw;
	o.guv2 = F.gnd2.xy + dLL * F.gnd2.zw;
	o.guv3 = F.gnd3.xy + dLL * F.gnd3.zw;
	return o;
}
fn fillColor(in0: FillOut) -> vec4f {
	var in = in0;
	// 霧はフェードアウト（透明化）＝地平線の先の塗りが空に浮かない（glsl.js FILL_FS と同式）
	// ×P.p0.w＝グローバルα（シーン差し替えクロスフェード用。通常は1）
	var af = in.color.a * clamp(1.0 - 1.2 * in.fog, 0.0, 1.0) * P.p0.w;
	// 模様（S-P1-4/5）＝画像の色と α（MapLibre と同じく fill-color は読まない・fill-opacity は掛ける）。画像は前乗算で届く。P は uniform＝標本化は一様な分岐
	let pt = textureSample(patTex, patSamp, fract((P.patP.xy + in.pat) * P.patP.zw));
	if (P.patP.z > 0.0) { af *= pt.a; in.color = vec4f(select(vec3f(0.0), pt.rgb / max(pt.a, 1e-6), pt.a > 0.0), in.color.a); }
	if (af <= 0.003) { discard; }
	return vec4f(mix(gndMix0(cogTexMix0(in.color.rgb, in.cuv), in.guv0, in.guv1, in.guv2, in.guv3, in.pos.x), F.fogColor, in.fog) * af, af);   // ユーザ COG／地面アトラス（2D のラスタ重ね）＝塗りの上・線/建物/ラベルの下
}
@fragment fn fs(in: FillOut) -> @location(0) vec4f {
	if (in.front < -0.0015) { discard; }
	if (P.p0.x > 0.5 && elev(in.ll) > 0.0) { discard; }   // 図郭外＝陸は塗り残す（紙色+等高線に委ねる）
	return fillColor(in);
}
`,us=`
${on}
struct LineOut {
	@builtin(position) pos: vec4f,
	@location(0) @interpolate(flat) a: vec2f,
	@location(1) @interpolate(flat) b: vec2f,
	@location(2) @interpolate(flat) halfw: f32,
	@location(3) sp: vec2f,
	@location(4) color: vec4f,
	@location(5) front: f32,
	@location(10) @interpolate(flat) ja: vec4f,   // 端 A の継ぎの切り口（二等分線）：点 xy・線分の側を向く法線 zw（S-P1-1）
	@location(11) @interpolate(flat) jb: vec4f,   // 端 B の同じ物
	@location(12) @interpolate(flat) jk: vec4f,   // 端の形 x＝A・y＝B（0 丸＝capsule・1 butt・2 square・3 miter・4 bevel・5 丸い継ぎ）・zw＝bevel の切り線の距離（符号＝外側の向き）
	@location(13) @interpolate(flat) dd: vec2f,   // 破線（S-P1-3）：始点の位相・線分の長さ（線幅の倍数）
	@location(14) @interpolate(flat) gp: vec2f,   // line-gradient（G-3）：始点・終点の進み（0..1）
	@location(6) fog: f32,
};
// 線の色の見本（G-3＝line-gradient の 256 段・RGBA8・前乗算しない）＝塗りの模様と同じ group(1) の binding 1/2（P.patP.x＝1 の層だけ読む・他は 1×1 の透明）。
// P.patP.x＝2 は line-pattern（G-4）＝模様の画像（塗りの模様と同じテクスチャ）・patP.y＝破線と同じ尺・patP.z＝層の line-opacity
@group(1) @binding(1) var ltTex: texture_2d<f32>;
@group(1) @binding(2) var ltSamp: sampler;
fn toScreen(c: vec4f) -> vec2f {
	let ndc = c.xy / c.w;
	return vec2f((ndc.x * 0.5 + 0.5) * F.viewport.x, (1.0 - (ndc.y * 0.5 + 0.5)) * F.viewport.y);
}
// 継ぎの 3 点を画面へ（高さは継ぎ目の高さで揃える＝継ぎ目を共有する 2 本の線分が同じ値を得る）。z＝1 なら有効（カメラの背後は 0）
fn jScr(p: vec2f, h: f32) -> vec3f {
	let rel = deltaToRel(p);
	let c = F.clipT + F.mvp * vec4f(rel + h * liftDir(F.origin + p, F.originPt + rel), 0.0);
	return vec3f(toScreen(c), select(1.0, 0.0, c.w <= 0.0));
}
// 太い線の四隅の深度＝その画素の下の地面（端点の接平面）の深さ（gl LINE_VARY の lineGroundW と同式・2026-11-06「傾けた高速道路の縁がギザギザ」）。
// 端点の深度のままだと手前側の縁が地形の深度テストに食われて波打つ。手前へ寄せるだけ（奥へは押さない）
fn lineGroundW(relW: vec3f, ll: vec2f, dAbs: vec3f, c: vec4f, off: vec2f) -> f32 {
	let up = normalize(liftDir(ll, dAbs));
	let t1 = normalize(cross(up, select(vec3f(1.0, 0.0, 0.0), vec3f(0.0, 1.0, 0.0), abs(up.y) < 0.9)));
	let t2 = cross(up, t1);
	let e = 0.01 * wTrue(c.w);
	let c1 = F.clipT + F.mvp * vec4f(relW + e * t1, 0.0); let c2 = F.clipT + F.mvp * vec4f(relW + e * t2, 0.0);
	if (c1.w <= 0.0 || c2.w <= 0.0) { return c.w; }
	let s0 = toScreen(c); let d1 = toScreen(c1) - s0; let d2 = toScreen(c2) - s0;
	let det = d1.x * d2.y - d1.y * d2.x;
	if (abs(det) < 1e-3) { return c.w; }
	let a = (off.x * d2.y - off.y * d2.x) / det; let b = (d1.x * off.y - d1.y * off.x) / det;
	return max(c.w + min(a * (c1.w - c.w) + b * (c2.w - c.w), 0.0), c.w * 0.5);
}
// 継ぎの向きは、継ぎ目の点での「経緯度 1 度あたりの画面の動き」（投影の微分）から作る（2026-11-17）。前後の点を球面から投影し直すと 1 点あたり sin が 4 回かかり、
// Galaxy（4GB・Mali）では基図の線の GPU 時間の半分がそれだった（都心 z12：34 → 25 ms・絵は画素比較で同じ）。gl LINE_VARY の lineEnd は旧来の式のまま。?linedbg=joinold で旧来
// relD＝deltaToRel と同じ値（r）と、その経度・緯度 1 度あたりの変化（e・n）。三角関数は deltaToRel と同じ回数
// jDir＝点（clip＝c）から経緯度で dq 度だけ動いたときの画面の動き（px・y 下向き＝toScreen と同じ向き）
struct LineEnd { k: f32, j: vec4f, bev: f32, ext: f32 };
struct RelD { r: vec3f, e: vec3f, n: vec3f };
fn relD(dDeg: vec2f) -> RelD {
	let da = dDeg.x * D2R; let db = dBeta(dDeg.y * D2R);
	let sda = sinP(da); let sdb = sinP(db);
	let sha = sinP(da * 0.5); let shb = sinP(db * 0.5);
	let cdaM1 = -2.0 * sha * sha; let cdbM1 = -2.0 * shb * shb;
	let cda = 1.0 + cdaM1; let cdb = 1.0 + cdbM1;
	let ccM1 = cdaM1 + cdbM1 + cdaM1 * cdbM1;
	let cLon = F.trig.x; let sLon = F.trig.y; let cLat = F.trig.z; let sLat = F.trig.w;
	var o: RelD;
	o.r = vec3f(cLat * cLon * ccM1 - cLat * sLon * cdb * sda - sLat * cLon * sdb * cda + sLat * sLon * sdb * sda, sLat * cdbM1 + cLat * sdb, cLat * sLon * ccM1 + cLat * cLon * cdb * sda - sLat * sLon * sdb * cda - sLat * cLon * sdb * sda);
	o.e = D2R * vec3f(-cLat * cLon * sda * cdb - cLat * sLon * cdb * cda + sLat * cLon * sdb * sda + sLat * sLon * sdb * cda, 0.0, -cLat * sLon * sda * cdb + cLat * cLon * cdb * cda + sLat * sLon * sdb * sda - sLat * cLon * sdb * cda);
	o.n = D2R * vec3f(-cLat * cLon * cda * sdb + cLat * sLon * sdb * sda - sLat * cLon * cdb * cda + sLat * sLon * cdb * sda, -sLat * sdb + cLat * cdb, -cLat * sLon * cda * sdb - cLat * cLon * sdb * sda - sLat * sLon * cdb * cda - sLat * cLon * cdb * sda);
	return o;
}
fn jDir(c: vec4f, R: RelD, dq: vec2f) -> vec2f {
	let dc = F.mvp * vec4f(R.e * dq.x + R.n * dq.y, 0.0);
	let g = (dc.xy * c.w - c.xy * dc.w) / (c.w * c.w);
	return vec2f(g.x * 0.5 * F.viewport.x, -g.y * 0.5 * F.viewport.y);
}
// 端 1 つの形（gl LINE_VARY の lineEnd と同式＝MapLibre の LineBucket と同じ選び方）。x→jt→y＝前の点・この端・次の点（start＝始点の端）。
// link＝0：端（line-cap）・1：隣と継ぐ・2：閉じた環の継ぎ目（隣が並びの前後に無い＝丸に倒す）。
// 継ぎは二等分線で切る：j＝切り口（点・線分の側を向く法線）・bev＝bevel の切り線・ext＝四角形を端から伸ばす長さ
fn lineEnd(d0in: vec2f, sj: vec2f, d1in: vec2f, hp: f32, start: bool, link: u32) -> LineEnd {
	let cj = u32(P.lx.z);
	let capK = cj & 3u; let joinK = (cj >> 2u) & 3u; let ml = f32(cj >> 4u) / 8.0;
	var r: LineEnd; r.k = 0.0; r.j = vec4f(0.0); r.bev = 0.0; r.ext = hp + 1.0;
	if (link == 0u) {   // 端
		if (capK == 1u) { r.ext = 1.0; r.k = 1.0; return r; }   // butt＝端で切る（AA の 1px だけ伸ばす）
		r.k = select(0.0, 2.0, capK == 2u); return r;
	}
	if (link == 2u) { return r; }
	var d0 = d0in; var d1 = d1in;
	let l0 = length(d0); let l1 = length(d1);
	if (l0 < 1e-4 || l1 < 1e-4) { return r; }   // カメラの背後・画面で長さ 0＝丸（capsule）に倒す
	d0 = d0 / l0; d1 = d1 / l1;
	let sv = d0 + d1; let ls = length(sv);
	if (ls < 1e-3) { return r; }   // 折り返し（180°）＝丸に倒す
	let n = sv / ls;               // 二等分線の法線（前→次の向き）
	let N = select(-n, n, start);  // 線分の側を向く
	r.j = vec4f(sj, N);
	if (joinK == 0u) { r.k = 5.0; return r; }
	let c = dot(n, d1); let mlen = 1.0 / max(c, 1e-6);   // 曲がりの半角の cos・マイターの長さ（半幅の何倍）
	r.bev = sign(dot(d0 - d1, vec2f(-N.y, N.x))) * hp * c;   // 外の角どうしを結ぶ線＝二等分線の点から外へ hp·c
	// miter は限界を超えたら bevel・bevel は限界未満なら miter（見分けられない＝MapLibre と同じ）
	if (r.bev == 0.0 || select(mlen < ml, mlen <= ml, joinK == 1u)) { r.ext = hp * max(1.0, sqrt(max(mlen * mlen - 1.0, 0.0))) + 1.0; r.k = 3.0; return r; }
	r.k = 4.0; return r;
}
@vertex fn vs(
	@location(0) corner: vec2f,
	@location(1) p1: vec2f, @location(2) p2: vec2f,
	@location(3) col: vec4f, @location(4) halfPx: f32, @location(5) offT: vec3f,
) -> LineOut {
	var o: LineOut;
	var hw0 = halfPx; var off0 = offT; var q1 = p1; var q2 = p2;
	var col0 = col; let hwD = select(hw0, P.pz.w, P.pz.y > 0.5);   // ズーム連続（V-Ph3＝S-P1-2・gl LINE_MAIN と同式）：破線の尺の線幅＝floor(z) の線幅（MapLibre の floorwidth）・差し替えない層は作ったタイルの z の値
	if (P.pz.y > 0.5) { hw0 = P.pz.z; }   // 今の z の線幅と色
	if (P.pz.x > 0.5) { col0 = P.pzC; }
	if (P.pzO.x > 0.5) { off0.x = P.pzO.y; }   // 今の z のずらし（破線の列は md の派生が P.tr.w＝同じ値を入れる）
	o.gp = select(vec2f(0.0), vec2f(col.x + col.y * 256.0, col.z + col.w * 256.0) * (255.0 / 65535.0), P.patP.x > 0.5 && P.patP.x < 1.5);   // line-gradient（G-3）＝色の語の 4 バイト → unorm16×2（gl LINE_MAIN と同式）
	var q0 = p1; var q3 = p2; var jf0 = 0u; var dist0 = 0.0;   // LINEX：端と継ぎの相手の点と旗・破線の距離（classic の X 派生と md の派生が差し替える）
	if (P.tr.z != 0.0) { let tr = trLL(F.origin + q1); q0 += tr; q1 += tr; q2 += tr; q3 += tr; }   // line-translate（S-P1-4/5）＝線分ごとに同じだけ（継ぎの相手も）
	let la1 = F.origin + q1; let la2 = F.origin + q2;   // elev 参照用の絶対（粗くて可）
	let RA = relD(q1); let RB = relD(q2); let rela = RA.r; let relb = RB.r;
	let da = F.originPt + rela; let db = F.originPt + relb;
	// 標高変位は地形と同じ距離フェード＝遠景の平ら化に追随（無いと地平線に「漂う点線の鎖」）
	let dfa = 1.0 - smoothstep(F.params.y * 0.8, F.params.y * 2.0, distance(F.eye, da));
	let dfb = 1.0 - smoothstep(F.params.y * 0.8, F.params.y * 2.0, distance(F.eye, db));
	// p0.y＜0＝深度だけのリフト（基図・利用者の vector の層＝gl LINE_MAIN と同式・2026-11-11「チルトを深くすると、基図と建物がズレる？」）：位置は地面のまま
	let liftP = max(P.p0.y, 0.0); let liftZ = abs(P.p0.y);
	let elA = elevL(la1); let elB = elevL(la2);   // 下の深度の余白でも使う（elevQr）
	let ha = (elA + liftP) * F.elevP.x * dfa;   // 案A（F.fineP.z＝?lineelev で軽い版）
	let hb = (elB + liftP) * F.elevP.x * dfb;
	let relWa = rela + ha * liftDir(la1, da); let relWb = relb + hb * liftDir(la2, db);   // 楕円体＝測地法線
	let wa = F.originPt + relWa; let wb = F.originPt + relWb;
	let ca = F.clipT + F.mvp * vec4f(relWa, 0.0);
	let cb = F.clipT + F.mvp * vec4f(relWb, 0.0);
	let fa = dot(da, F.eye) - 1.0; let fb = dot(db, F.eye) - 1.0;
	if (ca.w <= 0.0 || cb.w <= 0.0) {        // カメラ背後（var o はゼロ初期化済）
		o.front = -1.0; o.pos = vec4f(2.0, 2.0, 2.0, 1.0); return o;
	}
	var sa = toScreen(ca); var sb = toScreen(cb);
	let d = sb - sa; let len = length(d);
	var dirS = vec2f(1.0, 0.0);
	if (len > 1e-6) { dirS = d / len; }
	let perp = vec2f(-dirS.y, dirS.x);   // 画面は y 下向き＝進行方向の右
	// line-offset（#49・glsl.js LINE_MAIN と同式）：端点を perp＋dir×t だけ（t＝角の継ぎ）
	let offPx = off0.x * F.params.w;
	sa += (perp + dirS * off0.y) * offPx; sb += (perp + dirS * off0.z) * offPx;
	let hw = hw0 * F.params.w + 1.0;      // +1px の AA/丸端余白
	// 端と継ぎ（S-P1-1）：丸でない層（P.lx.z≠0）だけ端ごとに形を決め、四角形を端から伸ばす長さ（eA・eB）を変える
	var eA = hw; var eB = hw;
	o.ja = vec4f(0.0); o.jb = vec4f(0.0); o.jk = vec4f(0.0);
	if (P.lx.z > 0.5) {
		let hp = hw0 * F.params.w;
		let lA = select(select(0u, 2u, (jf0 & 4u) != 0u), 1u, (jf0 & 1u) != 0u);   // JF_PREV／JF_RING_PREV（build.ts）
		let lB = select(select(0u, 2u, (jf0 & 8u) != 0u), 1u, (jf0 & 2u) != 0u);   // JF_NEXT／JF_RING_NEXT
		let ra = lineEnd(jDir(ca, RA, q1 - q0), toScreen(ca), jDir(ca, RA, q2 - q1), hp, true, lA);
		let rb = lineEnd(jDir(cb, RB, q2 - q1), toScreen(cb), jDir(cb, RB, q3 - q2), hp, false, lB);
		o.ja = ra.j; o.jb = rb.j; o.jk = vec4f(ra.k, rb.k, ra.bev, rb.bev); eA = ra.ext; eB = rb.ext;
	}
	// 破線（S-P1-3）：模様の位相は地面の長さ（z24 の px）を floor(zoom) の px にして線幅で割る＝MapLibre の tileRatio／floorwidth と同じ。
	// 線分の長さは経緯度から（縦は中点の緯度のメルカトル＝scene.ts の segLen24 と同式）
	o.dd = vec2f(0.0);
	if (P.dashP.y > 0.5 || P.patP.x > 1.5) {   // line-pattern（G-4）の横の位相も同じ（尺は P.patP.y）
		let my = (q2.y - q1.y) * D2R / cos((F.origin.y + (q1.y + q2.y) * 0.5) * D2R) / 6.2831853;
		o.dd = vec2f(dist0, length(vec2f((q2.x - q1.x) / 360.0, my)) * 4294967296.0) * (select(P.patP.y, P.dashP.w, P.dashP.y > 0.5) / max(2.0 * hwD, 1e-3));
	}
	var base = sb; var capSign = 1.0; var ext = eB;
	if (corner.x < 0.5) { base = sa; capSign = -1.0; ext = eA; }
	let posS = base + perp * (hw * corner.y) + dirS * (capSign * ext);
	o.a = sa; o.b = sb; o.halfw = hw0 * F.params.w; o.sp = posS;
	o.color = col0; o.front = min(fa, fb);
	o.fog = fogOf((wa + wb) * 0.5);
	// 端点の深度は対数系＝地形・建物と同じ深度空間（山岳ビューで尾根の向こうを遮蔽）
	// 深度だけの余白（gl LINE_MAIN と同式・2026-11-07）：画素は動かさず、深度テストの点だけ lift＋弦のたるみ（中点の地面−弦）だけ上げる＝市街地（lift>0）限定
	var relDa = relWa; var relDb = relWb; var cda = ca; var cdb = cb;
	if (liftZ > 0.0) {
		// 軽い標高（F.ellP.z＝?elevcheap・LOW_MEM 既定）は 3 点を 1 標本（elev1）で引く＝建物の頂点と同じ扱い。elevQ だと 1 頂点あたり
		// 標本 12×3 が足され、2026-11-07 Mali 実機で #997 公開後に基図 59 枚の最初の描画が 3.9 秒の GPU 待ちに戻った（bldrange=1.5 でも）。
		// 深度の余白は数 m 単位の話＝格子量子化（elevQ）でなく 1 標本でも縁の波打ちは抑えられる。?elevcheap=0 で従来（全機種の既定）
		var ga = 0.0; var gb = 0.0; var gm = 0.0;
		if (F.ellP.z > 0.5) { ga = elev1(la1); gb = elev1(la2); gm = elev1((la1 + la2) * 0.5); } else { ga = elevQr(la1, elA); gb = elevQr(la2, elB); gm = elevQ((la1 + la2) * 0.5); }
		let dz = 2.0 * liftZ - liftP + max(0.0, gm - 0.5 * (ga + gb));   // 地面から 2|lift|＋たるみ（位置のリフトの分は差し引く＝基図の深度は従来と同じ高さ）
		relDa = relWa + (dz * F.elevP.x * dfa) * liftDir(la1, da); relDb = relWb + (dz * F.elevP.x * dfb) * liftDir(la2, db);
		cda = F.clipT + F.mvp * vec4f(relDa, 0.0); cdb = F.clipT + F.mvp * vec4f(relDb, 0.0);
	}
	let wz = select(lineGroundW(relDb, la2, db, cdb, posS - toScreen(cdb)), lineGroundW(relDa, la1, da, cda, posS - toScreen(cda)), corner.x < 0.5);   // 四隅＝その下の地面の深さ（lineGroundW）
	let ndc = vec2f(posS.x / F.viewport.x * 2.0 - 1.0, 1.0 - posS.y / F.viewport.y * 2.0);
	o.pos = vec4f(ndc, log1pS(max(wTrue(wz), 1e-30)) * 1.4426950 * F.params.z * 0.5, 1.0);
	return o;
}
// 端の先の覆い（S-P1-1）：k＝端の形（jk）・e＝端からの距離（先へ正）・q＝端からの位置・j＝切り口・bev＝bevel の切り線。丸い形の時だけ dist（芯からの距離）を端の点からの距離に替える
fn lineTail(k: f32, e: f32, q: vec2f, j: vec4f, bev: f32, hw: f32, dist: ptr<function, f32>) -> f32 {
	if (k == 0.0 || k == 5.0) { *dist = length(q); return 1.0; }   // 丸い端・丸い継ぎ
	if (k == 1.0) { return clamp(0.5 - e * 2.0, 0.0, 1.0); }          // butt＝端で切る
	if (k == 2.0) { return clamp((hw - e) * 2.0 + 0.5, 0.0, 1.0); }   // square＝半幅だけ出す
	if (k == 4.0) { return clamp((abs(bev) - sign(bev) * dot(q, vec2f(-j.w, j.z))) * 2.0 + 0.5, 0.0, 1.0); }   // bevel＝外の角どうしを結ぶ線で切る
	return 1.0;   // miter＝切り口まで伸ばした帯そのもの
}
@fragment fn fs(in: LineOut) -> @location(0) vec4f {
	if (in.front < -0.0015) { discard; }
	let pa = in.sp - in.a; let ba = in.b - in.a;
	var dist = 0.0; var cov = 1.0;
	if (in.jk.x == 0.0 && in.jk.y == 0.0) {   // 丸い端・丸い継ぎ＝capsule（線分までの距離）
		let t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
		dist = length(pa - ba * t);
	} else {   // 端と継ぎ（S-P1-1）：継ぎは二等分線の向こうを捨てる（隣の線分の受け持ち＝同じ線で切るので隙も重なりも無い）
		// 切り口は画素の中心（framebuffer 座標＝左上原点・y 下向き＝toScreen と同じ向き）で測る＝補間した sp の三角形ごとの丸めの差で継ぎ目に二度塗り・塗り残しを出さない。
		// 線の上の画素（ちょうど 0）は始点の側（次の線分）が取る＝終点の側は 0 も捨てる
		let fp = in.pos.xy;
		if (in.jk.x >= 3.0 && dot(fp - in.ja.xy, in.ja.zw) < 0.0) { discard; }
		if (in.jk.y >= 3.0 && dot(fp - in.jb.xy, in.jb.zw) <= 0.0) { discard; }
		let L = length(ba);
		if (L < 1e-3 && (in.jk.x == 1.0 || in.jk.x == 2.0)) { discard; }   // 長さ 0 の線分の角い端＝描かない（MapLibre は重なった点を捨てる）
		var dir = vec2f(1.0, 0.0);
		if (L > 1e-6) { dir = ba / L; }
		let u = dot(pa, dir);
		dist = abs(dot(pa, vec2f(-dir.y, dir.x)));
		let hw0 = max(in.halfw, 0.5);
		// 端の先の位置は、継ぎなら切り口の点から（両隣で同じ点）・端なら自分の端点から
		if (u < 0.0) { cov = lineTail(in.jk.x, -u, in.sp - select(in.a, in.ja.xy, in.jk.x >= 3.0), in.ja, in.jk.z, hw0, &dist); }
		else if (u > L) { cov = lineTail(in.jk.y, u - L, in.sp - select(in.b, in.jb.xy, in.jk.y >= 3.0), in.jb, in.jk.w, hw0, &dist); }
	}
	// 破線（S-P1-3）：画素の線に沿う位相 x を模様の周期に畳み、線の区間までの距離で切る。butt・square＝区間の端で切る（MapLibre の addRegularDash）・
	// round＝区間の芯からの距離を半幅で丸く切る（長さ 0 の線＝点・MapLibre の addRoundDash）。線分の外（端と継ぎ）は端点の位相のまま
	if (P.dashP.y > 0.5) {
		let Ls = length(ba);
		var k = 0.0;
		if (Ls > 1e-3) { k = in.dd.y / Ls; }   // 線幅の倍数／画素（地面の尺＝傾いた画面では縮む＝MapLibre と同じ）
		if (k > 1e-7) {
			var x = in.dd.x + clamp(dot(pa, ba / Ls), 0.0, Ls) * k;
			x -= P.dashP.x * floor(x / P.dashP.x);
			var s = -1e9;   // 線の区間までの符号つき距離（画素・内が正）
			for (var i = 0; i < 4; i++) {
				if (f32(i) >= P.dashP.y) { break; }
				var ab = P.dashI1.zw;
				if (i == 0) { ab = P.dashI0.xy; } else if (i == 1) { ab = P.dashI0.zw; } else if (i == 2) { ab = P.dashI1.xy; }
				for (var m = -1; m <= 1; m++) {
					let xm = x + f32(m) * P.dashP.x;
					if (P.dashP.z > 0.5) { s = max(s, -length(vec2f(max(max(ab.x - xm, xm - ab.y), 0.0) / k, dist))); }
					else { s = max(s, min(xm - ab.x, ab.y - xm) / k); }
				}
			}
			if (P.dashP.z > 0.5) { dist = -s; } else { cov *= clamp(s * 2.0 + 0.5, 0.0, 1.0); }
		}
	}
	// 細線のシャープ化（glsl.js LINE_FS と同式）：幾何幅±0.5px保証＋細さはカバレッジ・フェザー半減
	let hw = max(in.halfw, 0.5);
	var edge = clamp((hw - dist) * 2.0 + 0.5, 0.0, 1.0);
	// ぼかし（S-P1-4/5）：line-blur＝縁（＋半画素）から内へ blur＋1 画素で線形（MapLibre の blur2）・circle-blur＝半径の (1−blur) から縁へ smoothstep（MapLibre の circle）
	if (P.lx.x > 0.0) { edge = select(clamp((hw + 0.5 - dist) / (P.lx.x + 1.0), 0.0, 1.0), 1.0 - smoothstep(hw * (1.0 - P.lx.x), hw, dist), P.lx.y > 0.5); }
	let alpha = edge * cov * min(in.halfw * 2.0, 1.0);
	if (alpha <= 0.0) { discard; }
	// line-gradient（G-3・gl LINE_FS と同式）：画素の進み＝線分の上の位置で始点・終点の進みを補う → 見本の 256 段の真ん中を引く（Level＝一様な流れを要さない）
	var lc = in.color;
	if (P.patP.x > 1.5) {   // line-pattern（G-4・gl LINE_FS と同式）：横＝線に沿う位相（floor(zoom) の線幅の倍数）×画像の高さ÷幅、縦＝線の幅（右が下）。線分の外（端と継ぎ）は位相を延ばす＝隣の線分と続く。line-color は読まない
		let Ls = length(ba);
		var k = 0.0;
		if (Ls > 1e-3) { k = in.dd.y / Ls; }
		let ts = vec2f(textureDimensions(ltTex, 0));
		let x = in.dd.x + dot(pa, ba) / max(Ls, 1e-6) * k;
		let sd = select(0.0, dot(pa, vec2f(-ba.y, ba.x)) / max(Ls, 1e-6), Ls > 1e-6);
		let t = textureSampleLevel(ltTex, ltSamp, vec2f(fract(x * ts.y / ts.x), clamp(0.5 + sd / (2.0 * max(in.halfw, 0.5)), 0.5 / ts.y, 1.0 - 0.5 / ts.y)), 0.0);
		lc = vec4f(select(vec3f(0.0), t.rgb / max(t.a, 1e-6), t.a > 0.0), t.a * P.patP.z);
	} else if (P.patP.x > 0.5) { lc = textureSampleLevel(ltTex, ltSamp, vec2f(mix(in.gp.x, in.gp.y, clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0)) * (255.0 / 256.0) + 0.5 / 256.0, 0.5), 0.0); }
	let a = lc.a * alpha * clamp(1.0 - 1.2 * in.fog, 0.0, 1.0) * P.p0.w;   // p0.w＝クロスフェード×基図の濃さ
	if (a <= 0.003) { discard; }
	let ga = a * P.p0.w;   // ×グローバルα（クロスフェード用・通常1）
	return vec4f(mix(lc.rgb, F.fogColor, in.fog) * ga, ga);
}
`,Ed=`
// テーマパレット（正準既定＝worldpal.js・view.worldHypso で部分上書き）。struct はここ・var<uniform> WP は
// 注入先モジュールが自分の group/binding で宣言（globe=group(0)binding(4)・terrain=group(2)binding(2)＝同一バッファ）。
// vec3 は align16 の踏み抜き防止で全部 vec4f（rgb のみ使用・grat だけ w=α係数）＝10×vec4f=160B
struct WorldPal {
	lowHumid: vec4f, lowArid: vec4f,   // 低地 湿潤/乾燥
	midHumid: vec4f, midArid: vec4f,   // 〜400m 湿潤/乾燥
	ramp1: vec4f, ramp2: vec4f, peak: vec4f, snow: vec4f,   // 400-1300 / 1300-2800 / 2800-4800 / 氷床
	belowSea: vec4f,   // wdepr 専用＝海面下の締め（乗算ティント）
	grat: vec4f,       // レチクル rgb＋α係数
};
fn wetBox(ll: vec2f, b: vec4f) -> f32 {   // b=(lon0,lon1,lat0,lat1)・縁3°ソフト
	return smoothstep(b.x - 3.0, b.x + 3.0, ll.x) * (1.0 - smoothstep(b.y - 3.0, b.y + 3.0, ll.x))
	     * smoothstep(b.z - 3.0, b.z + 3.0, ll.y) * (1.0 - smoothstep(b.w - 3.0, b.w + 3.0, ll.y));
}
fn worldHypsoColor(e: f32, ll: vec2f, clim: vec2f, hasClim: f32) -> vec3f {
	let latD = ll.y;
	var arid: f32; var pol: f32;
	if (hasClim > 0.5) {
		arid = clim.x; pol = clim.y;
	} else {
		let al = abs(latD);
		arid = smoothstep(10.0, 17.0, al) * (1.0 - smoothstep(32.0, 45.0, al));
		var wet = wetBox(ll, vec4f(95.0, 148.0, 17.0, 40.0));
		wet = max(wet, wetBox(ll, vec4f(118.0, 150.0, 40.0, 55.0)));
		wet = max(wet, wetBox(ll, vec4f(-100.0, -70.0, 24.0, 40.0)));
		wet = max(wet, wetBox(ll, vec4f(-63.0, -35.0, -35.0, -15.0)));
		wet = max(wet, wetBox(ll, vec4f(74.0, 95.0, 8.0, 30.0)));
		arid = arid * (1.0 - wet);
		pol = 1.0 - smoothstep(-64.0, -58.0, latD);
	}
	let lowc = mix(WP.lowHumid.rgb, WP.lowArid.rgb, arid);
	let midc = mix(WP.midHumid.rgb, WP.midArid.rgb, arid);
	var c = mix(lowc, midc, smoothstep(0.0, 400.0, e));
	c = mix(c, WP.ramp1.rgb, smoothstep(400.0, 1300.0, e));
	c = mix(c, WP.ramp2.rgb, smoothstep(1300.0, 2800.0, e));
	c = mix(c, WP.peak.rgb, smoothstep(2800.0, 4800.0, e));
	let snow = pol + smoothstep(56.0, 62.0, latD) * smoothstep(1100.0, 1900.0, e);
	c = mix(c, WP.snow.rgb, clamp(snow, 0.0, 1.0));
	return mix(c, vec3f(dot(c, vec3f(0.299, 0.587, 0.114))), 0.10);
}
fn climUV(ll: vec2f) -> vec2f { return vec2f(fract(ll.x / 360.0 + 0.5), 0.5 - ll.y / 180.0); }   // 経度は一周で折り返す（原点相対の経度は ±180 を越えうる）
`,ka=`
${on}
// 地面の照明（setGroundLighting・Cesium の globe.enableLighting・2026-10-26）：経緯度（deg）の点の東・北・上（世界軸＝ECEF の (x, z, y)）での lambert。
//   cg＝xyz 光へ向く単位ベクトル（世界）・w 0 無し／1 地形の法線（gEN＝勾配 東・北 m/m）／2 楕円体の上向き。cgP＝(倍率, 足す値, 効き 0..1＝距離のフェード済み, 大気の夜側の明るさ)
fn cgLambert(ll: vec2f, gEN: vec2f, cg: vec4f, cgP: vec4f) -> f32 {
	let lr = ll * 0.017453292519943295;
	let cl = cos(lr.y); let sl = sin(lr.y); let co = cos(lr.x); let so = sin(lr.x);
	let L = vec3f(dot(cg.xyz, vec3f(-so, 0.0, co)), dot(cg.xyz, vec3f(-sl * co, cl, -sl * so)), dot(cg.xyz, vec3f(cl * co, sl, cl * so)));
	let n = select(normalize(vec3f(-gEN, 1.0)), vec3f(0.0, 0.0, 1.0), cg.w > 1.5);
	let diff = clamp(max(dot(n, L), 0.0) * cgP.x + cgP.y, 0.0, 1.0);
	return mix(1.0, diff, cgP.z);
}
${Ed}
${_f}
// 気候場（全球ハイプソの cross-blend）＝terrain 専用 group(2)。未着は dummy（hasClim=P.p2.z=0 で不使用）
@group(2) @binding(0) var climTex: texture_2d<f32>;
@group(2) @binding(1) var climSamp: sampler;
@group(2) @binding(3) var gmRamp: texture_2d<f32>;   // 地面の材質のランプ（n×1・無ければ dummy＝P.tr.x=0 で不使用）
${zd("gmColor","gmRamp","climSamp")}
@group(2) @binding(2) var<uniform> WP: WorldPal;   // 世界パレット＝globe 側 binding(4) と同一バッファ（同色契約）
struct TerrOut {
	@builtin(position) pos: vec4f,
	@location(0) ll: vec2f,
	@location(1) front: f32,
	@location(2) fog: f32,
	@location(3) h: f32,
	@location(4) cuv: vec2f,   // COG uv（terrain slot の F.cogP＝メッシュ窓→bbox の f64 前計算係数×a_uv）
	@location(5) guv0: vec2f,  // 地面アトラス uv（前景/近/中/遠＝F.gnd0..3）
	@location(6) guv1: vec2f,
	@location(7) guv2: vec2f,
	@location(12) csFog: vec4f,   // Cesium の霧（頂点で色と量・csFogV）＝派生（影 9・切り抜き 10〜11・cw 15）と重ならない番号
	@location(8) guv3: vec2f,
};
// 画素の地上寸法(m)の目安＝緯度の画面微分（fwidth＝x/y 両方向の和・方位に依らず拾う）。経度は使わない：
// 絶対経度の f32 刻み（135°で 1.7m）が深ズームの画素と同オーダー＝揺れる。緯度は 0.4m 刻み・深ズームは下限 2m に埋もれる
fn terrMpp(ll: vec2f) -> f32 { return fwidth(ll.y) * 111320.0; }
@vertex fn vs(@location(0) a_uv: vec2f) -> TerrOut {
	var o: TerrOut;
	let a_ll = F.mesh.xy + F.mesh.zw * a_uv;   // 単位格子 uv→絶対 lon/lat（頂点属性でなく uniform 窓＝窓替えで作り直さない）
	let dDeg = a_ll - F.origin;               // 原点相対 (deg)。renderer は main シーン原点を渡す
	let rel = deltaToRel(dDeg);
	let dir = F.originPt + rel;
	// 遠景は変位を距離フェードで平ら化＝grazing で粗い格子が縦壁に見えるのを消す（glsl.js と同式）
	let df = 1.0 - smoothstep(F.params.y * 0.8, F.params.y * 2.0, distance(F.eye, dir));
	let h = elev(a_ll) * df;
	o.h = h;
	o.ll = a_ll;
	o.cuv = F.cogP.xy + a_uv * F.cogP.zw;
	o.guv0 = F.gnd0.xy + a_uv * F.gnd0.zw;
	o.guv1 = F.gnd1.xy + a_uv * F.gnd1.zw;
	o.guv2 = F.gnd2.xy + a_uv * F.gnd2.zw;
	o.guv3 = F.gnd3.xy + a_uv * F.gnd3.zw;
	let relW = rel + (h * F.elevP.x) * liftDir(a_ll, dir);   // 楕円体＝測地法線
	o.front = select(dot(dir, F.eye) - 1.0, 1.0, dot(F.eye, F.eye) < 1.0);
	o.fog = fogOf(F.originPt + relW);
	o.csFog = csFogV(F.eye * CS_R, (F.originPt + relW) * CS_R, F.farP.w, F.cg.xyz, select(-1.0, 1.0, F.cg.w > 0.5 && F.cgP.w >= 0.0));
	var p = F.clipT + F.mvp * vec4f(relW, 0.0);
	p.z = logDepthZ(p.w);
	o.pos = p;
	return o;
}
@fragment fn fs(in: TerrOut) -> @location(0) vec4f {
	let mpp = terrMpp(in.ll);   // 画素の地上寸法(m)＝下の低地フェード帯の上端。微分は discard より前（一様制御フロー）
	if (in.front < -0.0015) { discard; }   // 接線より少し先まで許容＝地平線に頭を出す高山。遮蔽は深度とフォグ
	if (F.farP.z > 0.5 && F.farP.z < 1.5) {   // 遠景メッシュパス：近窓の内側は近メッシュの担当＝discard（縁の連続は elev() が保証）
		let uvN = (in.ll - F.elevBounds.xy) / F.elevBounds.zw;
		if (uvN.x >= 0.0 && uvN.x <= 1.0 && uvN.y >= 0.0 && uvN.y <= 1.0) { discard; }
	}
	if (F.farP.z < 0.5 && F.nearP.x > 0.5) {   // 主パス：近景層の窓の内側は近景メッシュパス（farP.z=2）の担当＝discard（縁の連続は elevNear の溶かし）
		let uvF = (in.ll - F.nearBounds.xy) / F.nearBounds.zw;
		if (uvF.x >= 0.0 && uvF.x <= 1.0 && uvF.y >= 0.0 && uvF.y <= 1.0) { discard; }
	}
	if (F.farP.z > 1.5 && F.farP.z < 2.5 && F.fineP.x > 0.5) {   // 近景メッシュパス：足元層の窓の内側は足元メッシュパス（farP.z=3）の担当＝discard
		let uvG = (in.ll - F.fineBounds.xy) / F.fineBounds.zw;
		if (uvG.x >= 0.0 && uvG.x <= 1.0 && uvG.y >= 0.0 && uvG.y <= 1.0) { discard; }
	}
	// 海〜低地は地形を透明化し海岸線は精細なベクタに委ねる（粗いメッシュの海岸の崖・平野ノイズを消す）。
	// 帯の上端＝画素 2 個分の標高（1〜100m）：透けた先は海抜0の球の床（同じ地面アトラスを貼る）＝チルトで
	// h·tanθ ずれた二重像になる（京都 40m×60° で堀が 70m ずれて水色の四角が浮く）。ずれが 2px 未満の高さでだけ透かす＝
	// 低ズーム（1px≧50m）は従来の 1〜100m のまま・寄るほど帯が縮む。gl/glsl.js TERRAIN_FS と同式。
	let t = select(smoothstep(1.0, clamp(2.0 * mpp, 2.0, 100.0), in.h), 1.0, F.elevP.w > 0.5);   // 負の標高をそのまま描く DEM（CWT の楕円体高・海底）＝フェード無し（gl TERRAIN_FS u_terrNeg と同じ）
	if (t <= 0.0) { discard; }
	// 北西光の hillshade（前方差分）。歩幅＝アトラス1texel（下限0.004°≈R10 texel＝遠層域の歩幅としても妥当）
	let tsz = vec2f(textureDimensions(elevTex, 0));
	var d = max(0.004, F.elevBounds.w / tsz.y);
	var dTex = F.elevBounds.w / tsz.y;   // アトラス 1 texel（勾配・材質用）
	var shadeK = 1.0;
	let h0 = elev(in.ll);
	if (F.farP.z > 1.5) {   // 近景メッシュパス：歩幅は近景層の 1 texel（下限 0.004° を外す）・陰影の利得は歩幅比で揃える（gl と同式）
		// ただし r16float の刻み q（1024〜2048 m で 1 m）の 32 倍を下限に＝1 texel 差分が丸め 1 段を勾配に化けさせて粒々の陰影になった（2026-10-31・MapLibre 例 adding-3d-models-using-threejs-on-terrain）。低地（q≤1/32 m）は 1 texel のまま
		let q = exp2(floor(log2(max(abs(h0), 1.0))) - 10.0);
		let nbw = select(F.nearBounds.w, F.fineBounds.w, F.farP.z > 2.5);   // 足元メッシュパス（3）は足元層の 1 texel
		dTex = max(nbw / f32(textureDimensions(nearElevTex, 0).y), q * 32.0 / 111320.0);
		shadeK = 0.004 / max(dTex, 1e-6); d = dTex;
	}
	let hx = elev(in.ll + vec2f(d, 0.0)) - h0;
	let hy = elev(in.ll + vec2f(0.0, d)) - h0;
	var shade = clamp(0.82 + (-hx + hy) * 0.0007 * shadeK, 0.45, 1.15);
	var cgK = 1.0;   // 地面の照明（Cesium）＝北西の陰影の代わりに太陽の lambert を画像ごと掛ける
	let gmDh = fwidth(h0);   // 地面の材質の等高線＝標高の画素差（一様な制御の流れで）
	var gmEN = vec2f(0.0);   // 勾配（東・北 m/m）＝地面の照明と材質（傾斜・方位）が使う。アトラスの 1 texel 差分（陰影の 0.004° の下限を使わない＝近景の急斜面が鈍らない）
	if (F.cg.w > 0.5 || P.tr.x > 1.5) {
		let dL = dTex; let hxL = elev(in.ll + vec2f(dL, 0.0)) - h0; let hyL = elev(in.ll + vec2f(0.0, dL)) - h0;
		gmEN = vec2f(hxL / (dL * 111320.0 * max(cos(in.ll.y * 0.017453292519943295), 0.01)), hyL / (dL * 111320.0));
	}
	if (F.cg.w > 0.5) { shade = 1.0; cgK = cgLambert(in.ll, gmEN, F.cg, F.cgP); }
	// 標高ティント：land を高所ほど hypso 色へ寄せる（テーマのノブ・未指定は量0で恒等）。陰影の前
	var landC = mix(P.p0.rgb, P.p1.rgb, clamp(h0 * P.p2.x, 0.0, 1.0) * P.p1.w);
	// 全球ハイプソ（低ズーム帯・p2.y=出現度/p2.z=hasClim）＝globe パスと同色でピッチ不変（gl 側と同式）
	if (P.p2.y > 0.001) {
		let clim = textureSampleLevel(climTex, climSamp, climUV(in.ll), 0.0).rg;
		landC = mix(landC, worldHypsoColor(h0, in.ll, clim, P.p2.z), P.p2.y);
	}
	// 陰影の立ち上がりは従来の 1〜100m 帯のまま（低地＝陰影なしの紙色）：不透明化した分（t≧tS）を「床と同色＝陰影なし」で埋める
	// ＝ t·X + (1−t)·床 が旧 tS·地形 + (1−tS)·床 と一致（床≈landC）。低ズーム（t＝tS）は旧式と恒等
	let tS = smoothstep(1.0, 100.0, in.h);
	var colBase = gndMix0(cogTexMix0(landC * mix(1.0, shade, min(tS / t, 1.0)), in.cuv), in.guv0, in.guv1, in.guv2, in.guv3, in.pos.x);
	if (P.tr.x > 0.5) { let m = gmColor(h0, gmEN, gmDh, P.tr, P.lx, P.dashP); colBase = mix(colBase, m.rgb, m.a); }   // 地面の材質（Cesium の globe.material）＝画像の上・照明の下
	if (F.cg.w > 0.5) { colBase *= F.cgC.rgb * cgK; }   // ユーザ COG／地面アトラス（ラスタ＋3D の塗り）＝陰影の上・フォグの下
	var col = mix(colBase, F.fogColor, in.fog);
	col = mix(col, in.csFog.rgb, in.csFog.a);   // Cesium の霧（800 km より下・globe の csFogL と同じ式）
	return vec4f(col * t * P.p2.w, t * P.p2.w);   // premultiplied（globe基色→地形へ滑らかに）× 球体の不透明度（p2.w）
}
`,ds=`
${on}
// メッシュ被覆マスク（group(2)）：実フットプリントが立つ区（最大4）を uv 正規化で参照し、基図の押し出し
// 建物を伏せる＝同一体積の全面 z-fight を断ちつつ範囲外は残す（GL BUILDING_FS の u_meshMaskN 移植）。
// mparams.count=0（メッシュ無し）なら discard は起きない＝素通し。
struct MaskP { count: vec4u, bbox: array<vec4f, 4> };
@group(2) @binding(0) var<uniform> M: MaskP;
@group(2) @binding(1) var maskTex0: texture_2d<f32>;
@group(2) @binding(2) var maskTex1: texture_2d<f32>;
@group(2) @binding(3) var maskTex2: texture_2d<f32>;
@group(2) @binding(4) var maskTex3: texture_2d<f32>;
@group(2) @binding(5) var maskSamp: sampler;
fn maskedBy(offInv: vec4f, uvOK: vec2f, hit: f32) -> bool {   // offInv.xy=(origin−bboxMin)/span・zw=1/span（空きスロット=uv圏外）
	return uvOK.x >= 0.0 && uvOK.x <= 1.0 && uvOK.y >= 0.0 && uvOK.y <= 1.0 && hit > 0.5;
}
struct BldOut {
	@builtin(position) pos: vec4f,
	@location(0) shade: f32,
	@location(1) front: f32,
	@location(2) fog: f32,
	@location(3) ll: vec2f,   // 絶対 lon/lat＝被覆マスクの uv 参照
};
@vertex fn vs(@location(0) a_pos: vec3f, @location(1) a_shade: f32, @location(2) a_anchor: vec2f) -> BldOut {
	var o: BldOut;
	let rel = deltaToRel(a_pos.xy);
	let dir = F.originPt + rel;
	var base = 0.0;   // 基準点の標高で足元を揃える（案A＝描画メッシュ面）。軽い標高（ellP.z）は 1 標本＝if で分ける（select は両方を評価する）
	if (F.ellP.z > 0.5) { base = elev1(F.origin + a_anchor) * F.elevP.x; } else { base = elevQ(F.origin + a_anchor) * F.elevP.x; }
	let h = base + a_pos.z;                              // 地形標高 + 建物高さ
	let relW = rel + h * liftDir(F.origin + a_pos.xy, dir);   // 楕円体＝測地法線
	o.shade = a_shade;
	o.front = select(dot(dir, F.eye) - 1.0, 1.0, dot(F.eye, F.eye) < 1.0);
	o.fog = fogOf(F.originPt + relW);
	// ⚠絶対経緯度を varying で運ばない：f32 ulp≈1.4m(経度139°)がマスクセル境界の画素ジッタ＝深ズームの点描ゴースト。
	// 原点相対の小値を渡し、大きい定数部は MaskP 側（CPU f64 前計算の off）に持たせる（glsl.js BUILDING_VS と同文）。
	o.ll = a_pos.xy;
	var p = F.clipT + F.mvp * vec4f(relW, 0.0);
	p.z = logDepthZ(p.w);
	o.pos = p;
	return o;
}
@fragment fn fs(in: BldOut) -> @location(0) vec4f {
	if (in.front < 0.0) { discard; }
	// 実フットプリントが立つセルだけ基図建物を伏せる（矩形でなく被覆マスク＝空白地帯なし）。GLSL ES の
	// sampler 配列動的添字不可に倣い 4本アンロール（uv は各 bbox 正規化・textureSampleLevel＝FS でも明示 LOD）。
	if (M.count.x > 0u) {
		let uv0 = M.bbox[0].xy + in.ll * M.bbox[0].zw;   // (off,inv)方式＝uv=off+rel×inv（off/invはCPUのf64前計算）
		if (maskedBy(M.bbox[0], uv0, textureSampleLevel(maskTex0, maskSamp, uv0, 0.0).r)) { discard; }
	}
	if (M.count.x > 1u) {
		let uv1 = M.bbox[1].xy + in.ll * M.bbox[1].zw;   // (off,inv)方式＝uv=off+rel×inv（off/invはCPUのf64前計算）
		if (maskedBy(M.bbox[1], uv1, textureSampleLevel(maskTex1, maskSamp, uv1, 0.0).r)) { discard; }
	}
	if (M.count.x > 2u) {
		let uv2 = M.bbox[2].xy + in.ll * M.bbox[2].zw;   // (off,inv)方式＝uv=off+rel×inv（off/invはCPUのf64前計算）
		if (maskedBy(M.bbox[2], uv2, textureSampleLevel(maskTex2, maskSamp, uv2, 0.0).r)) { discard; }
	}
	if (M.count.x > 3u) {
		let uv3 = M.bbox[3].xy + in.ll * M.bbox[3].zw;   // (off,inv)方式＝uv=off+rel×inv（off/invはCPUのf64前計算）
		if (maskedBy(M.bbox[3], uv3, textureSampleLevel(maskTex3, maskSamp, uv3, 0.0).r)) { discard; }
	}
	let c = mix(P.p0.rgb * in.shade, F.fogColor, in.fog);
	return vec4f(c * P.p0.w, P.p0.w);   // ×グローバルα（クロスフェード・通常1＝不変）
}
`,ps=`
${on}
${_f}
struct PB { meshOrigin: vec4f, clipMesh: vec4f, alpha: vec4f, pbr0: vec4f, emis: vec4f, lp: vec4f, sh: array<vec4f, 9>, pad: vec4f, ln: vec4f, lt: array<vec4f, 32>, xf: mat3x3f, xt: vec4f, sl0: vec4f, sl1: vec4f, cs: vec4f, csL: vec4f, csC: vec4f, csI: vec4f, eyeRel: vec4f, tint: vec4f, tintB: vec4f, sil: vec4f, cc: vec4f, dr0: vec4f, dr1: vec4f, dr2: vec4f };   // dr0/dr1＝重ねる絵の uv の平面写像（原点相対の位置 → u・v＝float 256〜263）・dr2.x＝重ねる絵あり（set "meshDrape"）   // tint/tintB＝Cesium の Model.color（float 240〜245）：tint＝色 rgba・tintB.x＝混ぜ方（−1 無し・0 HIGHLIGHT・1 REPLACE・間 MIX の量）・tintB.y＝輪郭線の太さ（device px）・sil＝輪郭線の色 rgba（float 248〜251・Model.silhouetteColor）   // eyeRel＝F.eye − meshOrigin（CPU double・float 236〜238）＝toEye を原点相対で組む（近接の裏面判定）   // csL/csC/csI＝Cesium の模型の照明（setMeshLighting・float 224〜235）：csL＝(光へ向く世界系の単位ベクトル, on)・csC＝(光の色×強さ HDR, 一様な環境で L00 が 1 になる倍率)・csI＝(拡散の係数, 鏡面の係数, 鏡面の環境の立方体図あり, その最大 mip)・sh[9] の xyz には Cesium の並びの SH9   // sl0/sl1＝style の light（setLight・float 212〜219）：sl0＝(東, 北, 上, on)・sl1＝(色 rgb, 強さ)／cs.x＝1 で頂点色は sRGB（押し出し＝表示空間の色・float 220）・cs.y＝街明かりの強さ（float 221）・cs.z＝1 で窓の明かりを canvas の α に印す（夜の色 grade の間・float 222）   // xf/xt＝バッチの剛体変換（glTF の rigid アニメ・W4・float 196〜211・xt.w＝on）   // pad＝clipO の枠（断面の派生が clipO に替える）・ln.x＝局所の光源の数（W2）・lt＝8 灯×(A,B,C,D)（light.js localLightsPayload と同じ並び）   // xyz+cullBack, clip錨, alpha.z＝noLift（1＝地形へ持ち上げない）・alpha.w＝drape（1＝DTM 保証域に縛らず持ち上げる・2026-09-22）。
// #46 段 2：pbr0=(metallic, roughness, normalScale, occlusionStrength)・emis=(発光 rgb, fx.pbr の旗)・lp=(太陽の強さ rgb 正規化, 固定光の重み)・sh=空の SH9（sh[0].w＝fill）
@group(2) @binding(0) var<uniform> B: PB;
struct PlOut {
	@builtin(position) pos: vec4f,
	@location(12) wl: vec3f,     // バッチ原点からの位置（m）＝街明かりの窓の格子（派生が使う 4〜8 と重ならない番号）
	@location(0) n: vec3f,       // 実法線（巻き順非依存で表向きへ）
	@location(1) toEye: vec3f,
	@location(2) front: f32,
	@location(13) csFog: vec4f,   // Cesium の霧（頂点で色と量・csFogV）＝派生（uv/col 4〜5・影 4/6・切り抜き 5〜8・wl 12・cw 15）と重ならない番号
	@location(14) ol: vec3f,     // CESIUM_primitive_outline の辺の座標（法線の 4 バイト目の 3 bit）
	@location(3) fog: f32,
};
@vertex fn vs(@location(0) a_pos: vec3f, @location(1) a_normal: vec4f) -> PlOut {
	var o: PlOut;
	let ap = select(a_pos, B.xf * a_pos + B.xt.xyz, B.xt.w > 0.5);   // バッチの剛体変換（W4）＝原点相対のまま
	let wp = B.meshOrigin.xyz + ap;                    // 絶対位置（陰影/フォグ/半球判定＝粗くて可）
	let dir = normalize(wp);
	o.wl = ap * 6371000.0;   // 原点相対＝f32 でも mm 級（絶対位置の f32 は 0.4m 刻み＝窓の格子が揺れる）
	o.n = select(a_normal.xyz, B.xf * a_normal.xyz, B.xt.w > 0.5);
	let olK = floor(a_normal.w * 127.0 + 0.5);
	o.ol = vec3f(olK % 2.0, floor(olK / 2.0) % 2.0, floor(olK / 4.0));
	o.toEye = B.eyeRel.xyz - ap;                      // ＝F.eye − wp を原点相対で（≈1 同士の差は float32 で 0.4 m 級の誤差＝数 m まで寄った 1 m 級の模型で裏面判定が乱れた・2026-10-28）
	o.front = select(dot(dir, F.eye) - 1.0, 1.0, dot(F.eye, F.eye) < 1.0);
	o.fog = fogOf(wp);
	o.csFog = csFogV(F.eye * CS_R, wp * CS_R, F.farP.w, F.cg.xyz, select(-1.0, 1.0, F.cg.w > 0.5 && F.cgP.w >= 0.0));
	// 接地リフト（DTM 保証域 P.p0=liftBounds 内だけ・境界 0.05° smoothstep）。域外/bounds無しは h=0（r=1 接地）
	let lat = geoLat(degrees(asin(clamp(dir.y, -1.0, 1.0))));   // β球点→測地緯度（elev/リフト域は測地の台帳。球=恒等）
	let lon = degrees(atan2(dir.z, dir.x));
	let lb = P.p0;   // [lng0, lat0, spanLng, spanLat]
	let inX = smoothstep(0.0, 0.05, min(lon - lb.x, lb.x + lb.z - lon));
	let inY = smoothstep(0.0, 0.05, min(lat - lb.y, lb.y + lb.w - lat));
	var hE = 0.0;   // 軽い標高（F.ellP.z＝?elevcheap=1）は 1 標本（if＝select は両方を評価する）。noLift／焼き済み（B.alpha.z・?bakelift=1）は引かない
	if (B.alpha.z < 0.5) { if (F.ellP.z > 0.5) { hE = elev1(vec2f(lon, lat)); } else { hE = elev(vec2f(lon, lat)); } }
	let h = hE * F.elevP.x * select(inX * inY, 1.0, B.alpha.w > 0.5) * (1.0 - B.alpha.z);   // noLift＝平面に浮かせた統計・drape＝全域で地形に沿わせる
	var p = B.clipMesh + F.mvp * vec4f(ap + h * liftDir(vec2f(lon, lat), dir), 0.0);   // 楕円体＝測地法線
	if (a_normal.w < -0.004) {   // a glTF line's ribbon (gl/glsl.ts LINE_RIBBON): across the line's direction on screen by half its width (CSS px × dpr)
		let lb = floor(-a_normal.w * 127.0 + 0.5); let hp = floor(lb * 0.5) * 0.125 * max(F.params.w, 1.0);
		let dc = F.mvp * vec4f(o.n, 0.0);
		var sd = (dc.xy * p.w - p.xy * dc.w) * F.viewport;
		if (dot(sd, sd) < 1e-30) { sd = vec2f(1.0, 0.0); }
		p = vec4f(p.xy + normalize(vec2f(-sd.y, sd.x)) * ((lb % 2.0) * 2.0 - 1.0) * hp * 2.0 / F.viewport * p.w, p.zw) * 0.999;   // 0.1% nearer the eye (gl/glsl.ts LINE_RIBBON)
		o.ol = vec3f(0.0);
		o.n = o.toEye;   // faces the eye (the FS's back-face test; lines are unlit in Cesium)
	}
	p.z = logDepthZ(p.w);
	o.pos = p;
	return o;
}
// 局所の光源（第 3 波 W2・2026-10-12）＝陰影の係数に足す（gl/glsl.js localLights と同式）。pos＝画素の世界座標（単位球）
fn localLights(n: vec3f, pos: vec3f) -> vec3f {
	var acc = vec3f(0.0);
	let up = normalize(pos);
	let cnt = u32(B.ln.x + 0.5);
	for (var i = 0u; i < 8u; i++) {
		if (i >= cnt) { break; }
		let A = B.lt[i * 4u]; let Bc = B.lt[i * 4u + 1u]; let C = B.lt[i * 4u + 2u]; let D = B.lt[i * 4u + 3u];
		let kind = i32(A.w + 0.5);
		if (kind == 3) { acc += Bc.rgb * Bc.w; }
		else if (kind == 4) { acc += mix(C.rgb, Bc.rgb, dot(n, up) * 0.5 + 0.5) * Bc.w; }
		else {
			let dv = A.xyz - pos; let dist = length(dv); let L = dv / max(dist, 1e-9);
			var at = select(1.0, pow(clamp(1.0 - dist / C.w, 0.0, 1.0), D.z), C.w > 0.0);
			if (kind == 2) { at *= smoothstep(D.x, D.y, dot(-L, C.xyz)); }
			acc += Bc.rgb * Bc.w * at * max(dot(n, L), 0.0);
		}
	}
	return acc;
}
// 夜の街明かり（2026-10-24）＝壁に窓の格子（幅 3.4m × 階 3.6m・窓は横長 80%×45%）を敷き、窓ごとに点く/点かない・色を hash で決める（建物の用途は PLQ に無い＝見た目の夜景）。
// 点く割合は高さで変える（低層 28%→高層 50%・高い所ほど冷たい白の事務所の灯りが混じる）。強さ＝B.cs.y（素の建物メッシュのバッチだけ CPU が詰める・橋は 0）×
// 夜の度合い（太陽高度 +2°→−8°＝日没後の薄暮から点き始めて夜に満ちる）。窓が 1〜3 画素を切る遠くは「点いた割合」の平均へ溶かす（ちらつかない・遠景の高層群も夜に沈まない）。
// wx/wy＝wl の画面微分（fs の頭＝一様制御フローで取る）。戻り＝(色, 混ぜる量)
fn cwHash(c: vec3i) -> f32 {
	var h = (bitcast<u32>(c.x) * 73856093u) ^ (bitcast<u32>(c.y) * 19349663u) ^ (bitcast<u32>(c.z) * 83492791u);
	h = (h ^ (h >> 16u)) * 0x7feb352du; h = (h ^ (h >> 15u)) * 0x846ca68bu; h = h ^ (h >> 16u);
	return f32(h >> 8u) / 16777216.0;
}
fn cityWin(n: vec3f, wl: vec3f, wx: vec3f, wy: vec3f) -> vec4f {
	if (B.cs.y <= 0.0) { return vec4f(0.0); }
	let up = normalize(B.meshOrigin.xyz);
	let k = B.cs.y * (1.0 - smoothstep(-0.139, 0.035, dot(up, F.sun.xyz)));   // sin(−8°)〜sin(+2°)
	if (k <= 0.0) { return vec4f(0.0); }
	if (abs(dot(n, up)) > 0.35) { return vec4f(0.0); }   // 壁だけ（屋根・床は点けない）
	let t = normalize(cross(up, n));
	let sz = vec2f(3.4, 3.6);
	let hgt = dot(wl, up);   // バッチ原点（地面の近く）からの高さ m
	let uv = vec2f(dot(wl, t), hgt) / sz;
	let fw = max(vec2f(length(vec2f(dot(wx, t), dot(wy, t))), length(vec2f(dot(wx, up), dot(wy, up)))) / sz, vec2f(1e-4));
	let cell = vec2i(floor(uv)); let f = fract(uv);
	let face = i32(floor(dot(wl, n) * 0.5));   // 壁ごとに別の並び（壁の面の位置＝面内で一定）
	let h0 = cwHash(vec3i(cell, face)); let h1 = cwHash(vec3i(cell.x + 7919, cell.y - 104729, face + 31));
	let tall = smoothstep(25.0, 90.0, hgt);
	let rate = mix(0.28, 0.5, tall);
	let on = select(0.0, 1.0, h0 < rate);
	let ex = smoothstep(0.10 - fw.x, 0.10 + fw.x, f.x) * (1.0 - smoothstep(0.90 - fw.x, 0.90 + fw.x, f.x));
	let ey = smoothstep(0.28 - fw.y, 0.28 + fw.y, f.y) * (1.0 - smoothstep(0.73 - fw.y, 0.73 + fw.y, f.y));
	let warm = vec3f(1.0, 0.70, 0.36); let cool = vec3f(0.90, 0.94, 1.0);
	let col = mix(warm, cool, select(0.0, 1.0, h1 > mix(0.85, 0.55, tall))) * (0.75 + 0.25 * fract(h1 * 7.0));
	let far = smoothstep(0.35, 0.9, max(fw.x, fw.y));   // 窓の格子が 1〜3 画素を切る＝平均へ
	// 遠景の平均＝暗めの暖色を、4 列×4 階の塊ごとに明るさを揺らす（一様な乳白の面でなく「灯りの並ぶ高層」に読める・塊は数画素以上＝動いても揺れない）
	let blk = cwHash(vec3i(cell.x >> 2u, cell.y >> 2u, face + 97));
	let farCol = vec3f(0.95, 0.70, 0.40) * (0.35 + 0.65 * blk);
	let m = mix(on * ex * ey, rate * 1.1, far);
	return vec4f(mix(col, farCol, far), clamp(m * k, 0.0, 1.0));
}
@fragment fn fs(in: PlOut, @builtin(front_facing) ff: bool) -> @location(0) vec4f {
	let wlx = dpdx(in.wl); let wly = dpdy(in.wl);   // 街明かりの窓の画素幅（discard より前＝一様制御フロー）
	olV = in.ol; olW = fwidth(in.ol);   // the outline's screen-space width (uniform control flow: before any discard)
	let olPk = u32(B.cc.w); olC = vec4f(f32((olPk >> 16u) & 255u), f32((olPk >> 8u) & 255u), f32(olPk & 255u), 255.0 * B.cc.z) / 255.0;   // cc.z = alpha, cc.w = rgb packed 8 bits each
	// 面の幾何法線＝スクリーン微分（FS冒頭＝uniform control flow・discard より前＝fwidth の轍と同じ掟）。
	// toEye = eye − pos で eye は定数＝微分は −dPos、cross で符号相殺＝位置微分の面法線と等価（varying追加不要）。
	let gnRaw = cross(dpdx(in.toEye), dpdy(in.toEye));
	if (in.front < 0.0) { discard; }
	if (B.tintB.w != 0.0 && sign(B.tintB.w) * (in.pos.x - (abs(B.tintB.w) - 1.0) * F.viewport.x) < 0.0) { discard; }   // Cesium splitDirection (tintB.w: sign = side kept, |w| - 1 = the split as a fraction of the width)
	var n = normalize(in.n);
	var ltBase = P.p1.rgb;   // 局所の光源（W2）が掛かる素の色（模型の派生＝頂点色×テクスチャ）
	// 裏面カリングは幾何法線＝面内で一定＝画素毎の揺れゼロ。旧・補間int8法線のdot閾値は「すれすれ帯≈1px」
	// 前提が深ズーム(z20)で崩れ点描ゴーストになった（glsl.js MESH_FS と同文・2026-08-02）。
	// 向きは属性法線で採決＝巻き順非依存。退化面（微分ゼロ）だけ旧判定へフォールバック。
	let g2 = dot(gnRaw, gnRaw);
	var fe = select(dot(n, normalize(in.toEye)), dot(normalize(gnRaw * sign(dot(gnRaw, n))), normalize(in.toEye)), g2 > 1e-18);
	if (B.meshOrigin.w > 1.5) { fe = select(-1.0, max(abs(fe), 1e-3), ff); }   // 2＝Cesium の表裏（gl/glsl.ts MESH_FS と同文）：巻き順で裏を捨て、法線は書かれたまま。glTF の表（反時計回り）＝front_facing
	// 裏面カリング。cullBack=B.meshOrigin.w
	if (B.meshOrigin.w > 0.5 && fe < -0.02) { discard; }
	if (fe < 0.0) { n = -n; }   // 両面時は法線を視線側へ＝裏から見ても陰影が成立
	// 光の向き＝接地の局所系（上＝その画素の動径・東・北）で固定（#46 段 0・2026-09-26）。旧＝地球固定の定数 (-0.35,0.85,0.30)＝
	// 置いた経度で当たる面が変わっていた（東京では北寄り・仰角 64° の光＝その向きを局所系で写した値が下の 0.44/0.90）。
	// 段 2 で太陽（F.sun）＋環境光へ寄せる（本人裁定）。gl/glsl.js は据え置き（WebGPU だけ）。
	let up = normalize(F.eye - in.toEye);   // = 画素の絶対位置の向き（toEye = eye − pos）
	let e0 = cross(vec3f(0.0, 1.0, 0.0), up);
	let east = select(normalize(e0), vec3f(1.0, 0.0, 0.0), dot(e0, e0) < 1e-12);   // 極では退化＝任意の水平
	let north = cross(up, east);
	let L = normalize(north * 0.44 + up * 0.90);   // 斜め上の光＝屋根が立つ
	var d = vec3f(clamp(dot(n, L) * 0.28 + 0.76, 0.72, 1.0));   // 基図建物の屋根1.0/壁0.76に合わせる
	if (B.sl0.w > 0.5) {   // style の light（MapLibre の setLight・2026-10-13）＝gl/glsl.js MESH_FS と同式：局所系で向きを写し mix(1−強さ, 1, max(dot, 0))×色。fx.pbr の経路（太陽＋環境光）には掛けない
		let Ls = normalize(east * B.sl0.x + north * B.sl0.y + up * B.sl0.z);
		d = B.sl1.rgb * mix(1.0 - B.sl1.w, 1.0, clamp(dot(n, Ls), 0.0, 1.0));
	}
	let sunK = 1.0;   // 影の受け手（MESH_SH）は shLit(in.sc) に差し替える＝太陽の項だけ影が消す（環境光は残る）
	var lit = P.p1.rgb * d;   // 従来（fx.pbr off）
	if (B.emis.w > 0.5) {   // #46 段 2＝太陽＋空の環境光（拡散だけ・rough 1・metallic 0）。夜は固定光へ
		var pi: PbrIn; pi.base = srgbDecode(P.p1.rgb); pi.n = n; pi.pos = F.eye - in.toEye; pi.v = normalize(in.toEye); pi.metallic = 0.0; pi.rough = 1.0; pi.ao = 1.0; pi.sunK = sunK; pi.lp = B.lp; pi.fill = B.sh[0].w;
		lit = srgbEncode(min(pbrShade(pi, B.sh), vec3f(1.0)));
	}
	if (B.csL.w > 1.5) { lit = P.p1.rgb; }   // Cesium の unlit（KHR_materials_unlit・法線無し）＝素の色
	else if (B.csL.w > 0.5) {   // Cesium の模型の照明（@ortho-earth/cesium の setMeshLighting）＝固定光・style の light・fx.pbr の代わり
		var ci: CsIn; ci.base = srgbDecode(P.p1.rgb); ci.n = n; ci.pos = F.eye - in.toEye; ci.v = normalize(in.toEye); ci.metallic = B.pbr0.x; ci.rough = B.pbr0.y; ci.ao = 1.0; ci.emissive = vec3f(0.0); ci.sunK = sunK; ci.cc = B.cc.xy; ci.ncc = n;
		lit = csLit(ci, B.sh, B.csL, B.csC, B.csI);
	}
	if (B.csL.w > 2.5) { lit = min(ltBase * csPhong(select(n, -n, B.csL.w > 3.5 && fe < 0.0)), vec3f(1.0)); }   /* clamped as Cesium's 8-bit target does before blending: a translucent face lit over 1 is not brighter */   // czm_phong（entity geometry）・4＝閉じた外観（faceForward なし＝裏は書かれた法線のまま）
	if (B.ln.x > 0.5) { lit += ltBase * localLights(n, F.eye - in.toEye); }   // 局所の光源（W2）
	let cwin = cityWin(select(n, normalize(gnRaw * sign(dot(gnRaw, n))), g2 > 1e-18), in.wl, wlx, wly);   // 夜の街明かり（cs.y＝0 のバッチ＝模型などは何もしない）・向きは面の幾何法線（面内で一定＝角で丸めた頂点法線でも壁は壁）
	lit = mix(lit, cwin.rgb, cwin.w);
	let wm = cwin.w * B.cs.z * (1.0 - in.fog);   // 窓の印＝canvas の α を 1−wm に（後処理の夜の色が窓だけ暗くしない・cs.z＝grade の間だけ）
	var c = mix(lit, F.fogColor, in.fog);
	c = mix(c, in.csFog.rgb, in.csFog.a);   // Cesium の霧
	return vec4f(c, 1.0 - wm);
}
`,k1=`
struct Sky {
	mvp: mat4x4f,
	rayF: vec4f,       // 夜面レイキャスト（#65・旧 invMvp の枠）：視線の基底（CPU f64）
	rayX: vec4f,
	rayY: vec4f,
	eyeC: vec4f,       // xyz＝目・w＝|E|²−1
	gmst: vec2f,       // (cos, sin) 恒星時
	fadeSky: vec2f,    // (fade=出現α, sky=天球倍率)
	viewport: vec2f,   // device px（星の四角形展開）
	pad: vec2f,
	sun: vec3f,        // 夜面の太陽方向（地球固定・単位）
	alpha: f32,        // 夜面の濃さ
};
${zf}
@group(0) @binding(0) var<uniform> SK: Sky;
@group(1) @binding(0) var<uniform> LC: vec4f;   // 星座線の色（per-buffer）
fn rotY(cel: vec3f) -> vec3f {   // 天球→地球固定＝GMST の y 軸回転（STARS_VS と同式）
	return vec3f(cel.x * SK.gmst.x + cel.z * SK.gmst.y, cel.y, cel.z * SK.gmst.x - cel.x * SK.gmst.y);
}
const QUAD = array<vec2f, 6>(vec2f(-0.5, -0.5), vec2f(0.5, -0.5), vec2f(-0.5, 0.5), vec2f(-0.5, 0.5), vec2f(0.5, -0.5), vec2f(0.5, 0.5));
struct StarOut { @builtin(position) pos: vec4f, @location(0) col: vec4f, @location(1) uv: vec2f };
@vertex fn vsStar(@builtin(vertex_index) vi: u32, @location(0) a_cel: vec3f, @location(1) a_col: vec4f, @location(2) a_size: f32) -> StarOut {
	var o: StarOut;
	let d = rotY(a_cel);
	let p = SK.mvp * vec4f(d, 0.0);
	let corner = QUAD[vi];
	// GL: gl_Position=vec4(p.xy*sky,0,p.w) の点を、corner を size×2/viewport（NDC）で広げる（×p.w＝rasterの/w相殺）
	o.pos = vec4f(p.xy * SK.fadeSky.y + corner * (a_size * 2.0 / SK.viewport) * p.w, 0.0, p.w);
	o.uv = corner;
	o.col = vec4f(a_col.rgb, a_col.a * SK.fadeSky.x);
	return o;
}
@fragment fn fsStar(in: StarOut) -> @location(0) vec4f {
	let r = length(in.uv) * 2.0;                     // GL gl_PointCoord 相当（edge-mid=1・corner=1.41）
	let a = in.col.a * smoothstep(1.0, 0.3, r);      // 柔らかい円盤＝回転中のシマーを抑える
	return vec4f(in.col.rgb * a, a);                 // premultiplied
}
struct LineOut { @builtin(position) pos: vec4f, @location(0) col: vec4f };
@vertex fn vsLine(@location(0) a_cel: vec3f) -> LineOut {
	var o: LineOut;
	let d = rotY(a_cel);
	let p = SK.mvp * vec4f(d, 0.0);
	o.pos = vec4f(p.xy * SK.fadeSky.y, 0.0, p.w);    // w<0（背後）は自然にクリップ
	o.col = vec4f(LC.rgb, LC.a * SK.fadeSky.x);
	return o;
}
@fragment fn fsLine(in: LineOut) -> @location(0) vec4f {
	return vec4f(in.col.rgb * in.col.a, in.col.a);   // premultiplied
}
struct NOut { @builtin(position) pos: vec4f, @location(0) ndc: vec2f };
@vertex fn vsNight(@builtin(vertex_index) vi: u32) -> NOut {
	var o: NOut;
	let p = vec2f(select(-1.0, 3.0, vi == 1u), select(-1.0, 3.0, vi == 2u));
	o.ndc = p;
	o.pos = vec4f(p, 0.0, 1.0);
	return o;
}
@fragment fn fsNight(in: NOut) -> @location(0) vec4f {
	let h = sphereRay(in.ndc, SK.rayF, SK.rayX, SK.rayY, SK.eyeC);   // #65
	if (h.t < 0.0) { discard; }
	let Pt = h.A + h.t * h.d;
	let night = smoothstep(0.08, -0.18, dot(Pt, SK.sun));   // 太陽直下から遠い半球ほど夜
	let a = night * SK.alpha;
	if (a <= 0.001) { discard; }
	return vec4f(vec3f(0.0, 0.02, 0.078) * a, a);           // v1 の夜紺（premultiplied）
}
`,Cd=`
${on}
struct SOut { @builtin(position) pos: vec4f };
@vertex fn vsStencil(@location(0) a_delta: vec2f) -> SOut {
	var o: SOut;
	// 塗り(fan)を地形にドレープ＝FILL_WGSL と同じ標高変位。elev 無しだと塗りが海抜0の平面に貼られ、
	// 地形に沿う境界線と乖離して浮く（本人報告 2026-08-12・豊浦町ハイライト）。p0.y=線と同じリフト(3m)で一致。
	let ll = F.origin + a_delta;
	let rel = deltaToRel(a_delta);
	let dir = F.originPt + rel;
	let df = 1.0 - smoothstep(F.params.y * 0.8, F.params.y * 2.0, distance(F.eye, dir));
	let h = (elevL(ll) + P.p0.y) * F.elevP.x * df;   // 案A＝overlay 塗りも描画メッシュ面に乗せる（F.fineP.z＝?lineelev で軽い版）
	var relW = rel + h * liftDir(ll, dir);
	// p0.z=1（wdepr＝全球スケールのポリゴン）＝裏半球の頂点を地平円へ射影クランプ＝球体カリング
	// （gl/glsl.js STENCIL_VS u_sphereClip と対＝裏側は円周に縮退・地平線跨ぎは可視部だけを囲む＝
	// 投影折返しの±1巻き数斑を根絶）。通常 overlay は p0.z=0＝完全不変。
	if (P.p0.z > 0.5) {
		var Pt = F.originPt + relW;
		let e2 = dot(F.eye, F.eye);
		if (dot(Pt, F.eye) < 1.0) {
			let Pp = Pt - F.eye * (dot(Pt, F.eye) / e2);
			let lp = length(Pp);
			var t = normalize(vec3f(-F.eye.z, 0.0, F.eye.x));
			if (lp > 1e-6) { t = Pp / lp; }
			Pt = F.eye / e2 + sqrt(max(1.0 - 1.0 / e2, 0.0)) * t;
			relW = Pt - F.originPt;
		}
	}
	// 巻き数で塗る＝fan の形は問わない。クリップ座標のまま（GL[-w,w]→WebGPU[0,w] へ z 写像・深度は off）
	let c = F.clipT + F.mvp * vec4f(relW, 0.0);
	o.pos = vec4f(c.xy, (c.z + c.w) * 0.5, c.w);
	return o;
}
@fragment fn fsNull(in: SOut) -> @location(0) vec4f { return vec4f(0.0); }   // colorWriteMask 0 で無視
struct CoOut { @builtin(position) pos: vec4f };
@vertex fn vsCover(@builtin(vertex_index) vi: u32) -> CoOut {
	var o: CoOut;
	o.pos = vec4f(select(-1.0, 3.0, vi == 1u), select(-1.0, 3.0, vi == 2u), 0.5, 1.0);
	return o;
}
@fragment fn fsCover(in: CoOut) -> @location(0) vec4f {
	return vec4f(P.p1.rgb * P.p1.a, P.p1.a);   // premultiplied 塗り色（DrawP.p1）
}
`,I1=`
${on}
struct COut { @builtin(position) pos: vec4f, @location(0) ndc: vec2f };
@vertex fn vs(@builtin(vertex_index) vi: u32) -> COut {
	var o: COut;
	let p = vec2f(select(-1.0, 3.0, vi == 1u), select(-1.0, 3.0, vi == 2u));
	o.ndc = p;
	o.pos = vec4f(p, 0.0, 1.0);
	return o;
}
const R2D: f32 = 57.29577951308232;
fn elevAt(uv: vec2f) -> f32 {   // 等高線は edgeFade 無し（GL CONTOUR_FS と同じ・uv 範囲外=0）。uv＝原点相対（#65）
	if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { return 0.0; }
	return textureSampleLevel(elevTex, elevSamp, uv, 0.0).r;
}
fn band(g: f32) -> f32 {   // iso線：整数の g で 1（fwidth で画面一定幅・AA）。勾配ゼロ抑制＝平坦地に等高線の面は無い
	let dd = abs(fract(g + 0.5) - 0.5);
	let fw = fwidth(g);
	let w = fw * 0.5 + 1e-5;
	return (1.0 - smoothstep(0.0, w, dd)) * smoothstep(0.0, 1e-4, fw);
}
@fragment fn fs(in: COut) -> @location(0) vec4f {
	if (P.p1.y <= 0.002 || F.elevP.y < 0.5) { discard; }
	let h = sphereRay(in.ndc, F.rayF, F.rayX, F.rayY, F.eyeC);   // #65：視線は CPU f64 の基底・交点は原点相対 δ で持つ（絶対経緯度を経ない）
	if (h.t < 0.0) { discard; }
	let dl = F.eyeO.xyz + h.t * h.d;
	let dll = deltaLL(dl, F.originPt, F.trig.z, F.eyeO.w, F.ellP.x);   // 経緯度の差（deg・測地）
	let e = elevAt(F.elevOff.xy + dll * F.elevOff.zw);
	let landMask = smoothstep(0.5, 4.0, e);   // 海/データ無し(≈0)は等高線を出さない
	if (landMask <= 0.0) { discard; }
	let line = max(band(e / P.p0.w) * 0.2, band(e / P.p1.x) * 0.4);   // 主曲線ごく薄・計曲線も薄め
	let a = line * landMask * P.p1.y;
	if (a <= 0.003) { discard; }
	return vec4f(P.p0.rgb * a, a);   // premultiplied
}
`,Mf=`
struct Globe {
	rayF: vec4f,         // 全画面レイキャスト（#65・旧 invMvp の枠）：視線の基底（CPU f64・camera.js viewRays）
	rayX: vec4f,
	rayY: vec4f,
	eyeC: vec4f,         // xyz＝目の位置・w＝|E|²−1（f64）
	land: vec4f,
	atmo: vec4f,   // 大気色 rgb + 強さ(a)
	elevBounds: vec4f,   // 全球ハイプソ用（R90 全球窓の被覆）
	whP: vec4f,          // (出現度whK, hasElev, ell, hasClim)
	seaC: vec4f,         // 海の平色（NE流の淡青）
	farBounds: vec4f,    // far床（世界帯z<8=R90全球固定窓）の被覆＝近窓の外を受ける（タイラーのバグ根治 9/2）
	farP: vec4f,         // (hasFar, 近窓縁フェード幅deg, Cesium の霧の濃さ＝csFogDensity, 0)
	misc: vec4f,         // (globeAlpha=球体の不透明度・本人裁定 2026-09-13, Cesium の地面の大気の効き 0..1, Cesium の大気を点ける 0/1, Cesium の空の大気 0/1)＝view.csAtmo（../csatmo.ts）
	sun: vec4f,          // 大気散乱（#46 段 1）：xyz＝太陽の方向（地球固定）・w＝散乱を点ける度合い（fx.atmosphere × 全球ハイプソの出現度＝0 は従来のリム光と霞）
	anc: vec4f,          // 錨（#65）：xyz＝シーン原点の β単位球の点 O・w＝cos β0
	anc2: vec4f,         // xy＝原点 lon/lat（deg・測地）・z＝β0（rad）
	eyeO: vec4f,         // xyz＝目−O（f64 で引く）＝交点 δ＝eyeO＋t·d（原点相対・f32 で mm 級）
	atmP: vec4f,         // (太陽の強さ, 露出, 球の床の空気遠近の強さ 0..1＝地理の読みやすさのため既定は半分, 帯の幅 k＝殻を k 倍に広げ係数を 1/k＝色は物理のまま)
	cogOff: vec4f,       // 球の床の uv 係数（f64 前計算・#65）：ユーザ COG＝(原点の uv, 1/span)＝uv＝off＋δll·inv
	gndOff0: vec4f,      // 地面アトラス（前景/近/中/遠）＝同形
	gndOff1: vec4f,
	gndOff2: vec4f,
	gndOff3: vec4f,
	elevOff: vec4f,      // 近窓の標高（海面下 fsWdepr）＝同形
	cg: vec4f,           // 地面の照明（setGroundLighting・2026-10-26）＝Frame.cg と同形
	cgP: vec4f,
	cgC: vec4f,
	gm: vec4f,           // 地面の材質（setGroundMaterial・2026-10-28）＝terrain の P.tr/P.lx/P.dashP と同形（GM_WGSL）
	gmC: vec4f,
	gmP: vec4f,
	ugC: vec4f,          // 地下から見た球の裏面（Cesium の globe.undergroundColor）：rgb＋α・α<0＝切
	ugNF: vec4f,         // その α の距離 (near, nearValue, far, farValue)・距離は世界単位
	csHsb: vec4f,        // xyz＝空の大気の色相・彩度・明るさのずらし（Cesium の skyAtmosphere.hueShift…・csHsbShift）
};
@group(0) @binding(0) var<uniform> G: Globe;
// 地面の照明（setGroundLighting・Cesium の globe.enableLighting・2026-10-26）：経緯度（deg）の点の東・北・上（世界軸＝ECEF の (x, z, y)）での lambert。
//   cg＝xyz 光へ向く単位ベクトル（世界）・w 0 無し／1 地形の法線（gEN＝勾配 東・北 m/m）／2 楕円体の上向き。cgP＝(倍率, 足す値, 効き 0..1＝距離のフェード済み, 大気の夜側の明るさ)
fn cgLambert(ll: vec2f, gEN: vec2f, cg: vec4f, cgP: vec4f) -> f32 {
	let lr = ll * 0.017453292519943295;
	let cl = cos(lr.y); let sl = sin(lr.y); let co = cos(lr.x); let so = sin(lr.x);
	let L = vec3f(dot(cg.xyz, vec3f(-so, 0.0, co)), dot(cg.xyz, vec3f(-sl * co, cl, -sl * so)), dot(cg.xyz, vec3f(cl * co, sl, cl * so)));
	let n = select(normalize(vec3f(-gEN, 1.0)), vec3f(0.0, 0.0, 1.0), cg.w > 1.5);
	let diff = clamp(max(dot(n, L), 0.0) * cgP.x + cgP.y, 0.0, 1.0);
	return mix(1.0, diff, cgP.z);
}
${_f}
${zf}
// 全球ハイプソ：標高（R90全球窓）＋気候場。未着/K=0 は dummy（whP が使用をゲート）
@group(0) @binding(1) var gElevTex: texture_2d<f32>;
@group(0) @binding(2) var gSamp: sampler;
@group(0) @binding(3) var gClimTex: texture_2d<f32>;
@group(0) @binding(4) var<uniform> WP: WorldPal;   // 世界パレット＝terrain 側 binding(2) と同一バッファ（同色契約）
@group(0) @binding(5) var gFarTex: texture_2d<f32>;   // far床（未使用時は dummy。farP.x=0 ガード）
// ユーザ COG（terrain 側 group(2) binding(3-4) と同じ素材・低地は terrain の t フェードで抜けるためここが床）
@group(0) @binding(6) var gCogTex: texture_2d<f32>;
@group(0) @binding(7) var<uniform> GCG: GCogP;
struct GCogP { bbox: vec4f, p: vec4f };   // p＝(has, 組か, 境の u, 半テクセル)＝Cog0P と同じバッファ
// 地面アトラス（近/中/遠）＝基球の床（真俯瞰 2D の下地・地形の低地フェードの穴）。絶対経緯度→uv・行0＝北
@group(0) @binding(8) var gGnd0: texture_2d<f32>;
@group(0) @binding(9) var gGnd1: texture_2d<f32>;
@group(0) @binding(10) var gGnd2: texture_2d<f32>;
@group(0) @binding(11) var<uniform> GGD: GGndP;
@group(0) @binding(12) var gGnd3: texture_2d<f32>;
@group(0) @binding(13) var gGmRamp: texture_2d<f32>;   // 地面の材質のランプ（無ければ dummy＝G.gm.x=0 で不使用）
${zd("gGmColor","gGmRamp","gSamp")}
struct GGndP { w0: vec4f, w1: vec4f, w2: vec4f, w3: vec4f, p: vec4f };   // GndP と同じバッファ（p.y＝分割の画面 x）
${Md}
${Ed}
const R2Dg: f32 = 57.29577951308232;
fn gElevFar(ll0: vec2f) -> f32 {   // far床＝近窓の外の受け（GL elevFar と同式）
	if (G.farP.x < 0.5) { return 0.0; }
	let ll = vec2f(ll0.x - 360.0 * floor((ll0.x + 180.0) / 360.0), ll0.y);   // 経度を -180..180 へ（原点相対の経度は ±180 を越えうる）
	let uv = (ll - G.farBounds.xy) / G.farBounds.zw;
	if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { return 0.0; }
	return textureSampleLevel(gFarTex, gSamp, uv, 0.0).r;
}
fn gElevAt(ll: vec2f) -> f32 { return gElevUV((ll - G.elevBounds.xy) / G.elevBounds.zw, ll); }
fn gElevUV(uv0: vec2f, ll: vec2f) -> f32 {   // uv＝原点相対で作った近窓の uv（#65）・ll＝far 床の受け（粗くて可）
	// 全球の窓（R90＝経度幅 360°）は経度が一周＝uv.x を折り返す。原点（最初の視点）から 180° 超回った先は原点相対の uv/経度が窓の外
	//（例 原点 138°E→米州で 276°）に出て far 床（世界帯では未読込＝0）へ落ち、陸が海色に抜けた（本人 2026-10-01「回すと欠ける」）
	var uv = uv0;
	if (G.elevBounds.z > 359.0) { uv.x = fract(uv.x); }
	if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { return gElevFar(ll); }
	var fade = 1.0;
	if (G.farP.y > 0.0) {   // 近窓縁＝far値へ溶かす（R90全球窓=0＝従来どおり）
		let w = vec2f(G.farP.y) / G.elevBounds.zw;
		fade = min(smoothstep(0.0, w.x, min(uv.x, 1.0 - uv.x)), smoothstep(0.0, w.y, min(uv.y, 1.0 - uv.y)));
	}
	return mix(gElevFar(ll), textureSampleLevel(gElevTex, gSamp, uv, 0.0).r, fade);
}
// ── 大気散乱（#46 段 1・2026-09-26）＝Rayleigh＋Mie の単散乱・Nishita 流のレイマーチ。単位＝地球半径（1.0）。誇張しない＝実寸の殻と実測の係数。
// 視線 ATM_N 段・各段から太陽への透過は ATM_NS 段。太陽の方向は G.sun.xyz（地球固定）。露出＝1−exp(−L×露出)・出口で sRGB 符号化。
// 点ける度合い G.sun.w＝0 なら呼ばれない（従来のリム光と霞）。fsWdepr も同じ関数＝球の床と画素一致。
// 帯の幅 k＝G.atmP.w（本人裁定 2026-09-26＝4）：殻の上端とスケール高を k 倍・散乱係数を 1/k＝光学的厚みは不変＝色と明るさは物理のまま、帯の幅だけ k 倍
//（実寸 100 km は z2 で 1〜2px＝「寂しい」。k=4 で 6〜8px・旧リム光 1.09R は k≈6 相当）
const ATM_RT0: f32 = 0.0157;                         // 大気の上端 ≈ 100 km（半径比）
const ATM_HR0: f32 = 0.001256;                       // Rayleigh のスケール高 8 km
const ATM_HM0: f32 = 0.000188;                       // Mie 1.2 km
const ATM_BR0: vec3f = vec3f(36.9, 86.0, 210.9);     // Rayleigh 散乱係数（5.8/13.5/33.1 e-6 /m × 6371 km）
const ATM_BM0: f32 = 133.8;                          // Mie 散乱（21e-6 /m）
const ATM_BME0: f32 = 147.2;                         // Mie 消散（散乱×1.1）
fn atmK() -> f32 { return max(G.atmP.w, 1.0); }
fn atmRt() -> f32 { return 1.0 + ATM_RT0 * atmK(); }
const ATM_G: f32 = 0.76;                             // Mie の非対称
const ATM_N: i32 = 8;
const ATM_NS: i32 = 3;
struct AtmR { L: vec3f, T: vec3f };
// 球（半径 r）と半直線 o+t·d（d は単位）の交点 (t0,t1)。交わらなければ (-1,-1)
fn atmShell(o: vec3f, d: vec3f, r: f32) -> vec2f {
	let b = dot(o, d); let c = dot(o, o) - r * r; let h = b * b - c;
	if (h < 0.0) { return vec2f(-1.0); }
	let sq = sqrt(h);
	return vec2f(-b - sq, -b + sq);
}
fn atmDensity(p: vec3f) -> vec2f { let h = max(length(p) - 1.0, 0.0) / atmK(); return vec2f(exp(-h / ATM_HR0), exp(-h / ATM_HM0)); }
// p から太陽の方向へ上端までの光学的厚み（Rayleigh, Mie）。地球に遮られれば ∞ 扱い
fn atmOptSun(p: vec3f, s: vec3f) -> vec2f {
	let b = dot(p, s);
	if (b < 0.0 && dot(p, p) - b * b < 1.0) { return vec2f(1e9); }   // 最接近が前方かつ球の中＝地球の影
	let sh = atmShell(p, s, atmRt());
	let ds = max(sh.y, 0.0) / f32(ATM_NS);
	var od = vec2f(0.0);
	for (var i = 0; i < ATM_NS; i++) { od += atmDensity(p + s * (ds * (f32(i) + 0.5))) * ds; }
	return od;
}
// o+t·d の t∈[t0,t1] を積分。戻り＝散乱光 L（リニア・放射輝度）と透過率 T（rgb）
fn atmScatter(o: vec3f, d: vec3f, t0: f32, t1: f32, s: vec3f) -> AtmR {
	let mu = dot(d, s);
	let phR = 3.0 / (16.0 * 3.14159265) * (1.0 + mu * mu);
	let g2 = ATM_G * ATM_G;
	let phM = 3.0 / (8.0 * 3.14159265) * (1.0 - g2) * (1.0 + mu * mu) / ((2.0 + g2) * pow(1.0 + g2 - 2.0 * ATM_G * mu, 1.5));
	let ds = (t1 - t0) / f32(ATM_N);
	let BR = ATM_BR0 / atmK(); let BM = ATM_BM0 / atmK(); let BME = ATM_BME0 / atmK();
	var odV = vec2f(0.0); var sumR = vec3f(0.0); var sumM = vec3f(0.0);
	for (var i = 0; i < ATM_N; i++) {
		let p = o + d * (t0 + ds * (f32(i) + 0.5));
		let dn = atmDensity(p) * ds;
		odV += dn;
		let od = odV + atmOptSun(p, s);
		let tr = exp(-(BR * od.x + vec3f(BME * od.y)));
		sumR += tr * dn.x; sumM += tr * dn.y;
	}
	var r: AtmR;
	r.L = (sumR * BR * phR + sumM * BM * phM) * G.atmP.x;
	r.T = exp(-(BR * odV.x + vec3f(BME * odV.y)));
	return r;
}
fn atmTone(L: vec3f) -> vec3f { return srgbEncodeG(vec3f(1.0) - exp(-L * G.atmP.y)); }
fn srgbEncodeG(c: vec3f) -> vec3f { let x = max(c, vec3f(0.0)); return select(1.055 * pow(x, vec3f(1.0 / 2.4)) - 0.055, x * 12.92, x <= vec3f(0.0031308)); }
fn srgbDecodeG(c: vec3f) -> vec3f { let x = max(c, vec3f(0.0)); return select(pow((x + 0.055) / 1.055, vec3f(2.4)), x / 12.92, x <= vec3f(0.04045)); }
// 球に当たった画素の空気遠近＝base（表示空間）を透過率で減らし散乱光を足す（リニアで合成し戻す）。k＝点ける度合い（従来の霞と混ぜる）
fn atmGround(base: vec3f, A: vec3f, Pt: vec3f, viewDir: vec3f, k: f32) -> vec3f {
	let ndv = clamp(dot(Pt, viewDir), 0.0, 1.0);
	let haze = pow(1.0 - ndv, 3.0);
	let old = mix(base, G.atmo.rgb, haze * G.atmo.a * 0.9);
	if (k <= 0.0) { return old; }
	let dn = normalize(Pt - A);
	let sh = atmShell(A, dn, atmRt());
	let t0 = max(sh.x, 0.0); let t1 = length(Pt - A);
	let r = atmScatter(A, dn, t0, t1, G.sun.xyz);
	let kg = G.atmP.z;   // 床の空気遠近の強さ（宇宙から見た陸の青い霞は物理どおりだと段彩が読みにくい＝既定は半分・view.atmGround で調整）
	// 露出のトーン（1−exp）は散乱光だけに掛ける＝地の色（表示用の段彩）は透過率で減らすだけ（トーンまで掛けると 0.91→0.6 に潰れる・2026-09-26 実機）
	let lin = srgbDecodeG(base) * mix(vec3f(1.0), r.T, kg) + (vec3f(1.0) - exp(-r.L * G.atmP.y)) * kg;
	let phys = srgbEncodeG(min(lin, vec3f(1.0)));
	return mix(old, phys, k);
}
struct GOut { @builtin(position) pos: vec4f, @location(0) ndc: vec2f };
@vertex fn vs(@builtin(vertex_index) vi: u32) -> GOut {
	var o: GOut;
	let p = vec2f(select(-1.0, 3.0, vi == 1u), select(-1.0, 3.0, vi == 2u));
	o.ndc = p;
	o.pos = vec4f(p, 0.0, 1.0);
	return o;
}
// 球の床が深度を書く変種（view.globeDepth・gl の u_gDepth と同じ）：G.farP.w＝0.5·logCoef。不透明な地面（α≥0.5）だけ球の交点の対数深度・他は 1（＝消した値）。
// 光線は t あたり clip w が 1 増える（viewRays の正規化・f64 の mvp）＝w＝t。地下の目（裏面）は書かない
struct GFragD { @location(0) c: vec4f, @builtin(frag_depth) d: f32 };
@fragment fn fsDepth(in: GOut) -> GFragD {
	var o: GFragD;
	let c = globeColor(in);
	o.d = 1.0;
	let h = sphereRay(in.ndc, G.rayF, G.rayX, G.rayY, G.eyeC);
	if (h.t > 0.0 && c.a >= 0.5) { o.d = clamp(log2(1.0 + h.t) * G.farP.w, 0.0, 1.0); }   // 深度は手前の面の α で（裏面は模型の後ろ）
	o.c = globeBack(in, c);
	return o;
}
@fragment fn fs(in: GOut) -> @location(0) vec4f { return globeBack(in, globeColor(in)); }
// 球の裏面（Cesium の translucency の backFace・G.cgC.w）：手前の地面の色の穴（colorToAlpha）の向こう＝遠い根の床の画像を下に敷く（霞・照明なし・gl と同じ）
// a ground atlas window at the origin-relative lon/lat dll: xy = its uv, z = its weight (1 inside, fading to 0 over the outer 4%, 0 outside).
// An edge at a pole is no edge of the ground (the pole cap is in the window) and keeps the weight: faded there, the coarsest window let
// the floor through (a dark smudge at the pole). u is not wrapped (#1063): a window a turn wide or more holds imagery only in −180…180,
// so the longitude is folded into that range instead (#1065, below)
fn gndWin(dll: vec2f, off: vec4f) -> vec3f {
	// a window a turn wide or more (globe zoom) holds imagery only for lon −180…180, but dll is relative to the floor anchor (the view
	// centre since #1062): anchor ± 180° reaches past ±180 → fold that lon back by a turn (else the far side samples empty atlas = navy)
	var dl = dll;
	if (abs(off.z) * 360.0 <= 1.001) { let lon = G.anc2.x + dl.x; if (lon < -180.0) { dl.x += 360.0; } else if (lon > 180.0) { dl.x -= 360.0; } }
	let u = off.xy + dl * off.zw;
	let vS = off.y + (-90.0 - G.anc2.y) * off.w; let vN = off.y + (90.0 - G.anc2.y) * off.w;
	let e0 = select(u.y, 1.0, min(abs(vS), abs(vN)) < 1e-3 && u.y >= -1e-3);
	let e1 = select(1.0 - u.y, 1.0, min(abs(vS - 1.0), abs(vN - 1.0)) < 1e-3 && u.y <= 1.0 + 1e-3);
	let ex = min(u.x, 1.0 - u.x);
	return vec3f(u, clamp(min(ex, min(e0, e1)) / 0.04, 0.0, 1.0));
}
// the ground atlas (up to 4 windows, finest first) at the origin-relative lon/lat dll, premultiplied: one copy for the near side
// (globeColor) and the far side (globeBack), so a change to the window weights reaches both (#1061 had to patch two copies)
fn gndAtlas(dll: vec2f, px: f32) -> vec4f {
	let k0 = gndWin(dll, G.gndOff0); let k1 = gndWin(dll, G.gndOff1); let k2 = gndWin(dll, G.gndOff2); let k3 = gndWin(dll, G.gndOff3);
	let w0 = k0.z;
	let w1 = select(0.0, k1.z, GGD.p.x > 1.5);
	let w2 = select(0.0, k2.z, GGD.p.x > 2.5);
	let w3 = select(0.0, k3.z, GGD.p.x > 3.5);
	let g0 = textureSampleLevel(gGnd0, gSamp, gndUV0(k0.xy, px, GGD.p.y), 0.0);
	let g1 = textureSampleLevel(gGnd1, gSamp, gndUV0(k1.xy, px, GGD.p.y), 0.0);
	let g2 = textureSampleLevel(gGnd2, gSamp, gndUV0(k2.xy, px, GGD.p.y), 0.0);
	let g3 = textureSampleLevel(gGnd3, gSamp, gndUV0(k3.xy, px, GGD.p.y), 0.0);
	return mix(mix(mix(mix(vec4f(0.0), g3, w3), g2, w2), g1, w1), g0, w0);
}
fn globeBack(in: GOut, c: vec4f) -> vec4f {
	if (G.cgC.w < 0.5 || c.a >= 0.999) { return c; }
	let h = sphereRay(in.ndc, G.rayF, G.rayX, G.rayY, G.eyeC);
	if (h.t <= 0.0 || h.disc < 0.0) { return c; }
	let t2 = (-h.bb + sqrt(h.disc)) / (2.0 * h.aa);
	let dll = deltaLL(G.eyeO.xyz + t2 * h.d, G.anc.xyz, G.anc.w, G.anc2.z, G.whP.z);
	var b = vec4f(G.land.rgb * G.land.a, G.land.a);
	if (GGD.p.x > 0.5) {
		let gc = gndAtlas(dll, in.pos.x);
		b = b * (1.0 - gc.a) + gc;
	}
	return c + b * G.misc.x * (1.0 - c.a);
}
fn globeColor(in: GOut) -> vec4f {
	let h = sphereRay(in.ndc, G.rayF, G.rayX, G.rayY, G.eyeC);   // #65：視線は CPU f64 の基底・交点は桁落ちなし
	let A = h.A; let d = h.d; let aa = h.aa; let bb = h.bb; let cc = h.cc;
	let aDotd = bb * 0.5; let tstar = -aDotd / aa;
	var t = h.t;
	var ug = false;   // 目が球の中（地下）＝前方の遠い根＝球の裏面（Cesium の globe.undergroundColor・gl と同じ）
	let disc = bb * bb - 4.0 * aa * cc;
	if (t < 0.0 && G.ugC.a >= 0.0 && cc < 0.0 && disc >= 0.0) { t = (-bb + sqrt(disc)) / (2.0 * aa); ug = true; }
	// 地面の材質の等高線用 fwidth(標高)＝ここ（空の return より前＝一様な制御の流れ）で。WGSL の掟：微分は画素ごとの分岐の後では呼べず、
	// Tint が 'fwidth' must only be called from uniform control flow でパイプラインごと落とす（Metal の実 WebGPU で地球が真っ黒）。naga は見逃す
	var gmDe = 0.0;
	if (G.gm.x > 0.5 && G.whP.y > 0.5) {
		let dllS = deltaLL(G.eyeO.xyz + max(t, 0.0) * d, G.anc.xyz, G.anc.w, G.anc2.z, G.whP.z);
		gmDe = fwidth(gElevAt(G.anc2.xy + dllS));
	}
	if (t < 0.0) {                             // 前方に球ヒット無し＝空：地平の霞から宇宙へ連続減衰
		if (G.misc.z > 0.5) {   // Cesium の空の大気（gl と同じ）
			if (G.misc.w < 0.5) { discard; }
			let cs = csSkyL(A * CS_R, normalize(d), 0.0, G.cg.xyz, select(-1.0, G.cgP.w, G.cg.w > 0.5), G.csHsb.xyz);   // lit by the sun with the globe's lighting (Cesium's dynamic atmosphere)
			if (cs.a <= 0.002) { discard; }
			return cs;
		}
		let lenA = length(A);
		var m = lenA;
		if (tstar > 0.0) { m = sqrt(max((cc + 1.0) - aDotd * aDotd / aa, 0.0)); }
		var g = 1.0 - smoothstep(1.0, 1.09, m);
		g = g * (1.0 - smoothstep(0.0, 0.55, dot(normalize(d), A / lenA)));
		let limbCol = mix(G.land.rgb, G.atmo.rgb, G.atmo.a * 0.9);
		let oa = g * g * mix(G.atmo.a, 1.0, g);
		let old = vec4f(mix(G.atmo.rgb, limbCol, g) * oa, oa);   // premultiplied（従来のリム光）
		let k = G.sun.w;
		if (k <= 0.0) { if (g <= 0.0 || G.atmo.a <= 0.0) { discard; } return old; }   // 大気の強さ 0（MapLibre の口＝sky の無い style）＝リム光も描かない（B5・gl と同じ）
		// 大気散乱（#46 段 1）：大気殻を通る区間だけ積分。殻の外＝宇宙＝discard（星がそのまま）。星は透過率のぶん透ける（α＝1−平均透過率）
		let dn = normalize(d);
		let sh = atmShell(A, dn, atmRt());
		var phys = vec4f(0.0);
		if (sh.y > 0.0) {
			let r = atmScatter(A, dn, max(sh.x, 0.0), sh.y, G.sun.xyz);
			let a = clamp(1.0 - (r.T.x + r.T.y + r.T.z) / 3.0, 0.0, 1.0);
			phys = vec4f(atmTone(r.L), a);
		}
		let o = mix(old, phys, k);
		if (o.a <= 0.002) { discard; }
		return o;
	}
	let Pt = A + t * d;                                                       // 絶対（霞・大気・低ズームの粗い用途）
	let dll = deltaLL(G.eyeO.xyz + t * d, G.anc.xyz, G.anc.w, G.anc2.z, G.whP.z);   // 原点相対の経緯度差（deg・測地）＝uv の正本（#65）
	let ll = G.anc2.xy + dll;                                                  // 絶対経緯度（粗くて可＝ハイプソ・気候）
	var base = G.land.rgb;
	// 床の不透明度（B5・gl の ba と同じ）＝G.land.a。透明を明示した地図（clearAlpha・Cesium の globe.baseColor TRANSPARENT）だけ CPU が land.a を載せる（他は 1＝従来とビット同一）
	var ba = mix(G.land.a, 1.0, G.whP.x);
	if (G.whP.x > 0.001 && G.whP.y > 0.5) {   // 全球ハイプソ：標高×気候→配色＋陰影（gl/glsl.js GLOBE_FS と同式）
		let e = gElevAt(ll);
		let tsz = vec2f(textureDimensions(gElevTex, 0));
		let dstep = G.elevBounds.w / tsz.y;
		let hx = gElevAt(ll + vec2f(dstep, 0.0)) - e;
		let hy = gElevAt(ll + vec2f(0.0, dstep)) - e;
		let shade = select(clamp(0.86 + (-hx + hy) * 0.00013, 0.62, 1.08), 1.0, G.cg.w > 0.5);   // 地面の照明（Cesium）の間は陰影は lambert が受け持つ
		let landK = smoothstep(0.2, 4.0, e);   // 海(=0クランプ)↔陸の境（低平地を海に沈めない・干拓地級のみ海側）
		let clim = textureSampleLevel(gClimTex, gSamp, climUV(ll), 0.0).rg;
		let hyp = mix(G.seaC.rgb, worldHypsoColor(e, ll, clim, G.whP.w) * shade, landK);
		base = mix(base, hyp, G.whP.x);
	}
	if (GCG.p.x > 0.5) {   // ユーザ COG（uv＝原点相対の係数＝f32 の絶対経緯度を経ない・#65）
		let cuv = G.cogOff.xy + dll * G.cogOff.zw;
		if (cuv.x >= 0.0 && cuv.x <= 1.0 && cuv.y >= 0.0 && cuv.y <= 1.0) {
			var cv = 1.0 - cuv.y;
			if (GCG.p.y > 0.5) { cv = clamp(cv * 0.5, GCG.p.w, 0.5 - GCG.p.w) + select(0.0, 0.5, cuv.x >= GCG.p.z); }   // 見比べ（cogPairV と同式）
			let cc = textureSampleLevel(gCogTex, gSamp, vec2f(cuv.x, cv), 0.0);
			base = mix(base, cc.rgb, cc.a);
		}
		ba = 1.0;
	}
	if (GGD.p.x > 0.5) {   // 地面アトラス（球の床）：uv＝原点相対の係数（#65＝写真の床がズーム摂動で揺れない）
		let gc = gndAtlas(dll, in.pos.x);
		if (ba < 1.0) {   // 前乗算の重ね（gl の gndOver と同じ）＝穴（Cesium の colorToAlpha）は床の α のまま
			let ga = ba * (1.0 - gc.a) + gc.a;
			base = (base * ba * (1.0 - gc.a) + gc.rgb) / max(ga, 1e-4);
			ba = ga;
		} else { base = base * (1.0 - gc.a) + gc.rgb; }
	}
	if (G.gm.x > 0.5) {   // 地面の材質（Cesium の globe.material）＝球の床（低地の t フェードの穴と真俯瞰）にも地形面と同じ式で。標高が無い所は Cesium と同じく高さ 0 の色
		var e = 0.0; var gEN = vec2f(0.0);
		if (G.whP.y > 0.5) {
			e = gElevAt(ll); let dstep = G.elevBounds.w / vec2f(textureDimensions(gElevTex, 0)).y;
			gEN = vec2f((gElevAt(ll + vec2f(dstep, 0.0)) - e) / (dstep * 111320.0 * max(cos(ll.y * 0.017453292519943295), 0.01)), (gElevAt(ll + vec2f(0.0, dstep)) - e) / (dstep * 111320.0));
		}
		let m = gGmColor(e, gEN, gmDe, G.gm, G.gmC, G.gmP); if (ba < 1.0) { base = (base * ba * (1.0 - m.a) + m.rgb * m.a) / max(ba * (1.0 - m.a) + m.a, 1e-4); ba = max(ba, m.a); } else { base = mix(base, m.rgb, m.a); }   // 標高の画素差は冒頭で（一様な制御の流れ）
	}
	if (G.cg.w > 0.5) { base *= G.cgC.rgb * cgLambert(ll, vec2f(0.0), vec4f(G.cg.xyz, 2.0), G.cgP); }   // 地面の照明（Cesium の globe.enableLighting）：遠景球は楕円体の上向きで
	let col = atmGround(base, A, Pt, normalize(A - Pt), G.sun.w);   // 空気遠近＝従来の霞か大気散乱（#46 段 1・G.sun.w）
	var colC = col;
	if (G.misc.z > 0.5) { let night = select(-1.0, G.cgP.w, G.cg.w > 0.5); colC = csFogL(csGroundL(base, A * CS_R, Pt * CS_R, G.misc.y, G.cg.xyz, night), A * CS_R, Pt * CS_R, G.farP.z, G.cg.xyz, night); }   // Cesium の地面の大気（遠くから）と霧（800 km より下・farP.z＝濃さ）＝従来の霞の代わり
	if (ug) {   // 裏面：霞・大気は掛けない＝床の色に undergroundColor を距離の α で重ねる（gl と同じ）
		let kd = clamp((t * sqrt(aa) - G.ugNF.x) / max(G.ugNF.z - G.ugNF.x, 1e-12), 0.0, 1.0);
		let ua = max(G.ugC.a, 0.0) * mix(G.ugNF.y, G.ugNF.w, kd);   // α<0＝undergroundColor 無し（切った面の向こうの裏面＝cgC.w）
		colC = G.ugC.rgb * ua + base * (1.0 - ua);
	}
	var outC = vec4f(colC * ba * G.misc.x, ba * G.misc.x);   // 球体の不透明度（地中の震源等を透かす）
	// 球が透ける時（globe:false・translucency）は Cesium と同じく空の大気の殻が地面の向こうに見える（gl と同じ）
	if (G.misc.z > 0.5 && G.misc.w > 0.5 && G.misc.x < 1.0) { let cs = csSky2(A * CS_R, normalize(d), select(1.0, 2.0, G.misc.x > 0.0)); outC += cs * (1.0 - outC.a); }
	return outC;
}
// 海面下の陸地（wdepr）カバー：stencil-then-cover の cover 側を「landK=1 強制のハイプソ本体」で塗る＝
// 海→海面下→陸の描画順（2026-09-01 本人設計・gl/glsl.js WDEPR_FS と対）。同モジュール＝globe と同一バインド
//（G/gElevTex/gSamp/gClimTex）を共有し、色は globe パスの陸側と画素単位で厳密一致＝ポリゴン境界が
// e≳4m（landK≈1）の土地に落ちれば継ぎ目が消える。α＝whP.x（whK フェード）。
@fragment fn fsWdepr(in: GOut) -> @location(0) vec4f {
	let h = sphereRay(in.ndc, G.rayF, G.rayX, G.rayY, G.eyeC);   // #65
	let A = h.A; let d = h.d; let aa = h.aa; let bb = h.bb; let disc = h.disc;
	if (disc < 0.0) { discard; }
	let t = (-bb - sqrt(disc)) / (2.0 * aa);
	if (t < 0.0) { discard; }
	let Pt = A + t * d;
	let dll = deltaLL(G.eyeO.xyz + t * d, G.anc.xyz, G.anc.w, G.anc2.z, G.whP.z);   // 原点相対（#65）
	let ll = G.anc2.xy + dll;
	let uv = G.elevOff.xy + dll * G.elevOff.zw;
	let e = gElevUV(uv, ll);
	let tsz = vec2f(textureDimensions(gElevTex, 0));
	let dstep = G.elevBounds.w / tsz.y;
	let hx = gElevUV(uv + vec2f(dstep * G.elevOff.z, 0.0), ll + vec2f(dstep, 0.0)) - e;
	let hy = gElevUV(uv + vec2f(0.0, dstep * G.elevOff.w), ll + vec2f(0.0, dstep)) - e;
	let shade = clamp(0.86 + (-hx + hy) * 0.00013, 0.62, 1.08);
	let clim = textureSampleLevel(gClimTex, gSamp, climUV(ll), 0.0).rg;
	// 以降は fs（globe）の末尾と厳密同式（landK=1 だけが違い）：紙とのwhK混合も大気ヘイズも同じに通し、
	// α=1 の不透明で置く＝ポリゴン境界の e≳4m では画素値が globe と bit 一致し縁が完全に消える。
	var hyp = worldHypsoColor(e, ll, clim, G.whP.w) * shade;   // landK=1 強制＝「陸」の上塗り
	// 海面下の締め（NE流「最深帯」）：0→-60m で僅かに暗く・緑側へ＝乾燥帯でも読める（gl WDEPR_FS と同式）
	hyp = mix(hyp, hyp * WP.belowSea.rgb, clamp(-e / 60.0, 0.0, 1.0));
	let base = mix(G.land.rgb, hyp, G.whP.x);
	return vec4f(atmGround(base, A, Pt, normalize(A - Pt), G.sun.w) * G.misc.x, G.misc.x);   // 球体の不透明度に従う・空気遠近は globe fs と同じ関数（画素一致）
}
// 10度レチクル（v1 ortho-map geoGraticule10/Canvas2D の移植・gl GRAT_FS と対）：レイ→球→測地経緯度→
// 10°格子への画素距離を fwidth で解析AA（≈0.7px 白細線）。度距離の上限ゲート＝極（経線収束）と atan 継ぎ目で
// fwidth が爆発して線が面に化けるのを防ぐ。d3.geoGraticule10 と同じ約束＝±80°打切り・90°毎の経線だけ極まで。
// 出現度＝G.seaC.w（レンダラが z帯フェード×基礎αを書く）。
@fragment fn fsGrat(in: GOut) -> @location(0) vec4f {
	let h = sphereRay(in.ndc, G.rayF, G.rayX, G.rayY, G.eyeC);   // #65
	let A = h.A; let d = h.d; let aa = h.aa; let bb = h.bb; let disc = h.disc;
	if (disc < 0.0) { discard; }
	let t = (-bb - sqrt(disc)) / (2.0 * aa);
	if (t < 0.0) { discard; }
	let Pt = A + t * d;
	let bl = asin(clamp(Pt.y, -1.0, 1.0));
	let latD = bl * R2Dg + G.whP.z * (0.0016792203863837047 * sin(2.0 * bl) + 0.0000014098905530233192 * sin(4.0 * bl)) * R2Dg;
	let ll = vec2f(atan2(Pt.z, Pt.x) * R2Dg, latD);
	let fw = max(fwidth(ll), vec2f(1e-6));
	let g10 = abs(fract(ll / 10.0 + 0.5) - 0.5) * 10.0;
	var mer = (1.0 - smoothstep(0.25, 0.75, g10.x / fw.x)) * (1.0 - smoothstep(0.8, 1.6, g10.x));
	let par = (1.0 - smoothstep(0.25, 0.75, g10.y / fw.y)) * (1.0 - smoothstep(0.8, 1.6, g10.y)) * step(abs(latD), 80.0);
	let in80 = step(abs(latD), 80.0);
	let g90 = abs(fract(ll.x / 90.0 + 0.5) - 0.5) * 90.0;
	let mer90 = (1.0 - smoothstep(0.25, 0.75, g90 / fw.x)) * (1.0 - smoothstep(0.8, 1.6, g90));
	mer = mer * in80 + mer90 * (1.0 - in80);
	let a = max(mer, par) * G.seaC.w * WP.grat.w;
	if (a <= 0.003) { discard; }
	return vec4f(WP.grat.rgb * a, a);   // premultiplied（既定=白）
}
`,Qt=(s,p,z)=>p.reduce((L,[O,E])=>{if(L.split(O).length!==2)throw new Error(`wgsl derive(${z}): anchor missing/ambiguous: ${O.slice(0,50)}`);return L.replace(O,E)},s),N1=`
${on}
struct PB { meshOrigin: vec4f, clipMesh: vec4f, alpha: vec4f, pbr0: vec4f, emis: vec4f, lp: vec4f, sh: array<vec4f, 9>, pad: vec4f, ln: vec4f, lt: array<vec4f, 32>, xf: mat3x3f, xt: vec4f, sl0: vec4f, sl1: vec4f, cs: vec4f, csL: vec4f, csC: vec4f, csI: vec4f, eyeRel: vec4f, tint: vec4f, tintB: vec4f, sil: vec4f, cc: vec4f, dr0: vec4f, dr1: vec4f, dr2: vec4f };   // dr0/dr1＝重ねる絵の uv の平面写像（原点相対の位置 → u・v＝float 256〜263）・dr2.x＝重ねる絵あり（set "meshDrape"）   // tint/tintB＝Cesium の Model.color（float 240〜245）：tint＝色 rgba・tintB.x＝混ぜ方（−1 無し・0 HIGHLIGHT・1 REPLACE・間 MIX の量）・tintB.y＝輪郭線の太さ（device px）・sil＝輪郭線の色 rgba（float 248〜251・Model.silhouetteColor）   // eyeRel＝F.eye − meshOrigin（CPU double・float 236〜238）＝toEye を原点相対で組む（近接の裏面判定）   // csL/csC/csI＝Cesium の模型の照明（setMeshLighting・float 224〜235）：csL＝(光へ向く世界系の単位ベクトル, on)・csC＝(光の色×強さ HDR, 一様な環境で L00 が 1 になる倍率)・csI＝(拡散の係数, 鏡面の係数, 鏡面の環境の立方体図あり, その最大 mip)・sh[9] の xyz には Cesium の並びの SH9   // sl0/sl1＝style の light（setLight・float 212〜219）：sl0＝(東, 北, 上, on)・sl1＝(色 rgb, 強さ)／cs.x＝1 で頂点色は sRGB（押し出し＝表示空間の色・float 220）・cs.y＝街明かりの強さ（float 221）・cs.z＝1 で窓の明かりを canvas の α に印す（夜の色 grade の間・float 222）   // xf/xt＝バッチの剛体変換（glTF の rigid アニメ・W4・float 196〜211・xt.w＝on）   // pad＝clipO の枠（断面の派生が clipO に替える）・ln.x＝局所の光源の数（W2）・lt＝8 灯×(A,B,C,D)（light.js localLightsPayload と同じ並び）   // xyz+cullBack, clip錨, alpha.z＝noLift（1＝地形へ持ち上げない）・alpha.w＝drape（1＝DTM 保証域に縛らず持ち上げる・2026-09-22）。
@group(2) @binding(0) var<uniform> B: PB;
struct PlLiteOut {
	@builtin(position) pos: vec4f,
	@location(0) n: vec3f,
	@location(3) fog: f32,
};
@vertex fn vs(@location(0) a_pos: vec3f, @location(1) a_normal: vec4f) -> PlLiteOut {
	var o: PlLiteOut;
	let ap = select(a_pos, B.xf * a_pos + B.xt.xyz, B.xt.w > 0.5);
	let wp = B.meshOrigin.xyz + ap;
	let dir = normalize(wp);
	o.n = select(a_normal.xyz, B.xf * a_normal.xyz, B.xt.w > 0.5);
	o.fog = fogOf(wp);
	let lat = geoLat(degrees(asin(clamp(dir.y, -1.0, 1.0))));
	let lon = degrees(atan2(dir.z, dir.x));
	let lb = P.p0;
	let inX = smoothstep(0.0, 0.05, min(lon - lb.x, lb.x + lb.z - lon));
	let inY = smoothstep(0.0, 0.05, min(lat - lb.y, lb.y + lb.w - lat));
	var hE = 0.0;
	if (B.alpha.z < 0.5) { if (F.ellP.z > 0.5) { hE = elev1(vec2f(lon, lat)); } else { hE = elev(vec2f(lon, lat)); } }
	let h = hE * F.elevP.x * select(inX * inY, 1.0, B.alpha.w > 0.5) * (1.0 - B.alpha.z);
	var p = B.clipMesh + F.mvp * vec4f(ap + h * liftDir(vec2f(lon, lat), dir), 0.0);
	p.z = logDepthZ(p.w);
	o.pos = p;
	return o;
}
@fragment fn fs(in: PlLiteOut) -> @location(0) vec4f {
	let n = normalize(in.n);
	let up = normalize(B.meshOrigin.xyz);   // 束の原点の動径＝束の中では一定（画素の動径との差は数 km で 0.05° 以下）
	let e0 = cross(vec3f(0.0, 1.0, 0.0), up);
	let east = select(normalize(e0), vec3f(1.0, 0.0, 0.0), dot(e0, e0) < 1e-12);
	let north = cross(up, east);
	let L = normalize(north * 0.44 + up * 0.90);
	let d = clamp(dot(n, L) * 0.28 + 0.76, 0.72, 1.0);   // MESH_WGSL の固定光と同じ式
	return vec4f(mix(P.p1.rgb * d, F.fogColor, in.fog), 1.0);
}
`,q1=`
${on}
struct PB { meshOrigin: vec4f, clipMesh: vec4f, alpha: vec4f, pbr0: vec4f, emis: vec4f, lp: vec4f, sh: array<vec4f, 9>, pad: vec4f, ln: vec4f, lt: array<vec4f, 32>, xf: mat3x3f, xt: vec4f, sl0: vec4f, sl1: vec4f, cs: vec4f, csL: vec4f, csC: vec4f, csI: vec4f, eyeRel: vec4f, tint: vec4f, tintB: vec4f, sil: vec4f, cc: vec4f, dr0: vec4f, dr1: vec4f, dr2: vec4f, fc: vec4f };   // MESH_WGSL の PB＋fc（float 268〜271）＝束が 1 色の時の表示空間の色（w＝1・CPU が sRGB へ符号化済み）
@group(2) @binding(0) var<uniform> B: PB;
struct PlFastOut {
	@builtin(position) pos: vec4f,
	@location(0) n: vec3f,
	@location(1) toEye: vec3f,
	@location(3) fog: f32,
	@location(5) col: vec4f,
};
@vertex fn vs(@location(0) a_pos: vec3f, @location(1) a_normal: vec4f, @location(3) a_col: vec4f) -> PlFastOut {
	var o: PlFastOut;
	let wp = B.meshOrigin.xyz + a_pos;
	o.n = a_normal.xyz;
	o.toEye = B.eyeRel.xyz - a_pos;
	o.fog = fogOf(wp);
	o.col = a_col;
	var lift = vec3f(0.0);
	if (B.alpha.z < 0.5) {   // 地形へ持ち上げる束だけ（MESH_WGSL と同じ式）。noLift／焼き済み＝h は厳密に 0＝足さないのと同じ
		let dir = normalize(wp);
		let lat = geoLat(degrees(asin(clamp(dir.y, -1.0, 1.0))));
		let lon = degrees(atan2(dir.z, dir.x));
		let lb = P.p0;
		let inX = smoothstep(0.0, 0.05, min(lon - lb.x, lb.x + lb.z - lon));
		let inY = smoothstep(0.0, 0.05, min(lat - lb.y, lb.y + lb.w - lat));
		var hE = 0.0;
		if (F.ellP.z > 0.5) { hE = elev1(vec2f(lon, lat)); } else { hE = elev(vec2f(lon, lat)); }
		lift = (hE * F.elevP.x * select(inX * inY, 1.0, B.alpha.w > 0.5)) * liftDir(vec2f(lon, lat), dir);
	}
	var p = B.clipMesh + F.mvp * vec4f(a_pos + lift, 0.0);
	p.z = logDepthZ(p.w);
	o.pos = p;
	return o;
}
@fragment fn fs(in: PlFastOut) -> @location(0) vec4f {
	let gnRaw = cross(dpdx(in.toEye), dpdy(in.toEye));   // 面の幾何法線（MESH_WGSL と同じ）
	var n = normalize(in.n);
	let g2 = dot(gnRaw, gnRaw);
	let fe = select(dot(n, normalize(in.toEye)), dot(normalize(gnRaw * sign(dot(gnRaw, n))), normalize(in.toEye)), g2 > 1e-18);
	if (fe < 0.0) { n = -n; }   // 両面＝法線を視線側へ
	let up = normalize(F.eye - in.toEye);
	let e0 = cross(vec3f(0.0, 1.0, 0.0), up);
	let east = select(normalize(e0), vec3f(1.0, 0.0, 0.0), dot(e0, e0) < 1e-12);
	let north = cross(up, east);
	let L = normalize(north * 0.44 + up * 0.90);
	let d = clamp(dot(n, L) * 0.28 + 0.76, 0.72, 1.0);
	var base = B.fc.rgb;
	if (B.fc.w < 0.5) { base = srgbEncode(select(in.col.rgb, srgbDecode(in.col.rgb), B.cs.x > 0.5)); }   // 色の混じる束＝画素ごとに（MESH_TEX_WGSL の tx → srgbEncode と同じ）
	return vec4f(mix(base * d, F.fogColor, in.fog), 1.0);
}
`,hl=Qt(ps,[[`@group(2) @binding(0) var<uniform> B: PB;
`,`@group(2) @binding(0) var<uniform> B: PB;
fn tintW(c: vec3f) -> vec3f { if (B.tintB.x < -0.5) { return c; } let m = mix(c, B.tint.rgb, B.tintB.x); return m * mix(B.tint.rgb, vec3f(1.0), ceil(B.tintB.x)); }   // Cesium の ModelColorStage（diffuse はリニア）
@group(3) @binding(0) var texS: sampler;
@group(3) @binding(1) var texT: texture_2d<f32>;
@group(3) @binding(2) var texMR: texture_2d<f32>;
@group(3) @binding(3) var texN: texture_2d<f32>;
@group(3) @binding(4) var texOcc: texture_2d<f32>;
@group(3) @binding(5) var texEm: texture_2d<f32>;
@group(3) @binding(99) var texP: texture_2d<f32>;
// imagery draped on the mesh (set "meshDrape": Cesium3DTileset.imageryLayers): uv = the window's plane map of the origin-relative point, over the base colour by its alpha in display space. Level 0 = no derivatives.
// The picture sits in texP's slot (a batch with a paint picture has no drape: one more texture would pass the 16 sampled textures per stage)
fn drapeW(c: vec4f, p: vec3f) -> vec4f { if (B.dr2.x < 0.5) { return c; } let uv = vec2f(dot(B.dr0.xyz, p) + B.dr0.w, dot(B.dr1.xyz, p) + B.dr1.w); if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return c; } let d = textureSampleLevel(texP, texS, uv, 0.0); return vec4f(srgbDecode(mix(srgbEncode(c.rgb), d.rgb, d.a)), c.a); }
// the style colour of the feature under this texel (feature ID texture, nearest texel; alpha 0 = no colour), blended like tintW in display space (Cesium colorBlendMode)
fn paintW(c: vec4f, uv: vec2f) -> vec4f { if (B.tintB.z < -0.5) { return c; } let sz = vec2i(textureDimensions(texP)); let p = textureLoad(texP, clamp(vec2i(floor(uv * vec2f(sz))), vec2i(0), sz - 1), 0); if (p.a < 0.5) { return c; } let m = mix(srgbEncode(c.rgb), p.rgb, B.tintB.z) * mix(p.rgb, vec3f(1.0), ceil(B.tintB.z)); return vec4f(srgbDecode(m), c.a); }
`],[`	@location(3) fog: f32,
};`,`	@location(3) fog: f32,
	@location(4) uv: vec2f,
	@location(5) col: vec4f,
};`],[`@vertex fn vs(@location(0) a_pos: vec3f, @location(1) a_normal: vec4f) -> PlOut {
	var o: PlOut;
`,`@vertex fn vs(@location(0) a_pos: vec3f, @location(1) a_normal: vec4f, @location(2) a_uv: vec2f, @location(3) a_col: vec4f) -> PlOut {
	var o: PlOut;
	o.uv = a_uv; o.col = a_col;
`],[`	let gnRaw = cross(dpdx(in.toEye), dpdy(in.toEye));
`,`	let gnRaw = cross(dpdx(in.toEye), dpdy(in.toEye));
	let txT = drapeW(paintW(textureSample(texT, texS, in.uv), in.uv), B.eyeRel.xyz - in.toEye);   // uniform control flow（discard より前）・塗る絵（meshPaint）
	let tx = vec4f(tintW(txT.rgb * select(in.col.rgb, srgbDecode(in.col.rgb), B.cs.x > 0.5)), txT.a * in.col.a);   // cs.x＝頂点色が sRGB（押し出し）＝リニアへ戻してから掛ける＝出口の srgbEncode で元の色（gl と同じ絵・2026-10-13）
	let mr = textureSample(texMR, texS, in.uv); let nm = textureSample(texN, texS, in.uv); let oc = textureSample(texOcc, texS, in.uv); let em = textureSample(texEm, texS, in.uv);   // #46 段 2＝材質 4 枚（無い物は 1×1 の既定）
	let dpx = dpdx(in.toEye); let dpy = dpdy(in.toEye); let dux = dpdx(in.uv); let duy = dpdy(in.uv);   // 法線マップの接線（微分＝ここで確定）
`],["	var ltBase = P.p1.rgb;   // 局所の光源（W2）","	var ltBase = srgbEncode(tx.rgb);   // 局所の光源（W2）"],[`	var lit = P.p1.rgb * d;   // 従来（fx.pbr off）
`,`	if (tx.a < B.alpha.x) { discard; }
	let a = select(1.0, select(tx.a, 1.0, B.alpha.y > 1.5) * select(1.0, B.tint.a, B.tintB.x > -0.5), B.alpha.y > 0.5);   // alpha.y＝1 BLEND・2 Model.color の α だけで半透明
	var lit = srgbEncode(tx.rgb) * d;   // 従来（fx.pbr off）＝tx はリニア（srgb ビュー）・陰影 d は表示空間
`],[`		var pi: PbrIn; pi.base = srgbDecode(P.p1.rgb); pi.n = n; pi.pos = F.eye - in.toEye; pi.v = normalize(in.toEye); pi.metallic = 0.0; pi.rough = 1.0; pi.ao = 1.0; pi.sunK = sunK; pi.lp = B.lp; pi.fill = B.sh[0].w;
		lit = srgbEncode(min(pbrShade(pi, B.sh), vec3f(1.0)));
`,`		// normal map via screen-space tangents (no TANGENT attribute; degenerate = plain normal). default 1x1 (128,128,255) = identity
		let nmv = vec3f((nm.xy * 2.0 - 1.0) * B.pbr0.z, nm.z * 2.0 - 1.0);
		let dp1 = -dpx; let dp2 = -dpy;
		let dp2p = cross(dp2, n); let dp1p = cross(n, dp1);
		let T = dp2p * dux.x + dp1p * duy.x; let Bt = dp2p * dux.y + dp1p * duy.y;
		let mx = max(dot(T, T), dot(Bt, Bt));
		var nn = n;
		if (mx > 1e-20) { let im = inverseSqrt(mx); nn = normalize(T * im * nmv.x + Bt * im * nmv.y + n * max(nmv.z, 0.05)); }
		var pi: PbrIn; pi.base = tx.rgb; pi.n = nn; pi.pos = F.eye - in.toEye; pi.v = normalize(in.toEye); pi.metallic = clamp(B.pbr0.x * mr.b, 0.0, 1.0); pi.rough = clamp(B.pbr0.y * mr.g, 0.04, 1.0); pi.ao = mix(1.0, oc.r, B.pbr0.w); pi.sunK = sunK; pi.lp = B.lp; pi.fill = B.sh[0].w;
		lit = srgbEncode(min(pbrShade(pi, B.sh) + B.emis.rgb * em.rgb, vec3f(1.0)));   // emissive (srgb view = linear) added as is
`],["	if (B.csL.w > 1.5) { lit = P.p1.rgb; }","	if (B.csL.w > 1.5) { lit = srgbEncode(tx.rgb); }"],[`		var ci: CsIn; ci.base = srgbDecode(P.p1.rgb); ci.n = n; ci.pos = F.eye - in.toEye; ci.v = normalize(in.toEye); ci.metallic = B.pbr0.x; ci.rough = B.pbr0.y; ci.ao = 1.0; ci.emissive = vec3f(0.0); ci.sunK = sunK; ci.cc = B.cc.xy; ci.ncc = n;
`,`		let cnm = vec3f((nm.xy * 2.0 - 1.0) * B.pbr0.z, nm.z * 2.0 - 1.0);   // 法線マップ（fx.pbr の経路と同じ接線）
		let cdp1 = -dpx; let cdp2 = -dpy; let cdp2p = cross(cdp2, n); let cdp1p = cross(n, cdp1);
		let cT = cdp2p * dux.x + cdp1p * duy.x; let cB = cdp2p * dux.y + cdp1p * duy.y; let cmx = max(dot(cT, cT), dot(cB, cB));
		var cn = n; if (cmx > 1e-20) { let im = inverseSqrt(cmx); cn = normalize(cT * im * cnm.x + cB * im * cnm.y + n * max(cnm.z, 0.05)); }
		var ci: CsIn; ci.base = tx.rgb; ci.n = cn; ci.pos = F.eye - in.toEye; ci.v = normalize(in.toEye); ci.metallic = clamp(B.pbr0.x * mr.b, 0.0, 1.0); ci.rough = clamp(B.pbr0.y * mr.g, 0.04, 1.0); ci.ao = mix(1.0, oc.r, B.pbr0.w); ci.emissive = B.emis.rgb * em.rgb; ci.sunK = sunK; ci.cc = B.cc.xy; ci.ncc = n;
`],[`	c = mix(c, in.csFog.rgb, in.csFog.a);   // Cesium の霧
	return vec4f(c, 1.0 - wm);
}
`,`	c = mix(c, in.csFog.rgb, in.csFog.a);   // Cesium の霧
	return vec4f(c * a, a);
}
`]],"MESH_TEX_WGSL");function V1(s){const p=Fv(s,3,6),z=hl,L=z.indexOf("fn csLit(i: CsIn, sh: array<vec4f, 9>, csL: vec4f, csC: vec4f, csI: vec4f) -> vec3f {"),O=z.indexOf(`
}
`,L),E=Qt(z.slice(L,O+3),[["fn csLit(i: CsIn, sh: array<vec4f, 9>, csL: vec4f, csC: vec4f, csI: vec4f) -> vec3f {","fn csLitM(i: CsIn, f0m: vec3f, sh: array<vec4f, 9>, csL: vec4f, csC: vec4f, csI: vec4f) -> vec3f {"],["let diffuse = olMix(i.base * (1.0 - i.metallic)); let f0 = mix(vec3f(0.04), i.base, i.metallic);","let diffuse = olMix(i.base); let f0 = f0m;"]],"csLitM");return{code:Qt(hl,[[`@group(3) @binding(5) var texEm: texture_2d<f32>;
`,`@group(3) @binding(5) var texEm: texture_2d<f32>;
`+p.decl+E],[`	@location(5) col: vec4f,
};`,`	@location(5) col: vec4f,
	@location(9) mc: vec4f,
	@location(10) uvm: vec2f,
};`],[`@vertex fn vs(@location(0) a_pos: vec3f, @location(1) a_normal: vec4f, @location(2) a_uv: vec2f, @location(3) a_col: vec4f) -> PlOut {
	var o: PlOut;
	o.uv = a_uv; o.col = a_col;
`,`@vertex fn vs(@location(0) a_pos: vec3f, @location(1) a_normal: vec4f, @location(2) a_uv: vec2f, @location(3) a_col: vec4f, @location(4) a_mc: vec4f, @location(5) a_uvm: vec2f) -> PlOut {
	var o: PlOut;
	o.uv = a_uv; o.col = a_col;
	o.mc = a_mc; o.uvm = a_uvm;
`],[`	let ap = select(a_pos, B.xf * a_pos + B.xt.xyz, B.xt.w > 0.5);   // バッチの剛体変換（W4）＝原点相対のまま
`,`	var ap = select(a_pos, B.xf * a_pos + B.xt.xyz, B.xt.w > 0.5);   // バッチの剛体変換（W4）＝原点相対のまま
`+(p.hasVs?`	csVi.attributes = csAttrsOf(a_mc.xyz, B.meshOrigin.xyz + ap, CU.V * (ap - B.eyeRel.xyz) * 6378137.0, select(a_normal.xyz, B.xf * a_normal.xyz, B.xt.w > 0.5), a_uv, a_col, a_mc.w);
	csVi.featureIds.featureId_0 = i32(a_mc.w + 0.5); csVi.metadata = csMetaOf(a_uvm);
	csVo.positionMC = a_mc.xyz; csVo.pointSize = 1.0;
	vertexMain();
	ap += CU.J * (csVo.positionMC - a_mc.xyz);
	o.mc = vec4f(csVo.positionMC, a_mc.w);
`:"")],["	if (B.csL.w > 1.5) { lit = srgbEncode(tx.rgb); }",`	let csUnlit = CU.misc.z > 0.5 || (B.csL.w > 1.5 && CU.misc.z > -0.5);
	let csMet = select(clamp(B.pbr0.x * mr.b, 0.0, 1.0), 0.0, csUnlit);
	csM.baseColor = tx; csM.diffuse = tx.rgb * (1.0 - csMet); csM.alpha = tx.a; csM.specular = mix(vec3f(0.04), tx.rgb, csMet); csM.roughness = clamp(B.pbr0.y * mr.g, 0.04, 1.0);
	csM.normalEC = normalize(CU.V * n); csM.occlusion = mix(1.0, oc.r, B.pbr0.w); csM.emissive = B.emis.rgb * em.rgb;
`+(p.hasFs?`	csFi.attributes = csAttrsOf(in.mc.xyz, F.eye - in.toEye, CU.V * (-in.toEye) * 6378137.0, n, in.uv, in.col, in.mc.w);
	csFi.featureIds.featureId_0 = i32(in.mc.w + 0.5); csFi.metadata = csMetaOf(in.uvm);
	fragmentMain();
`:"")+`	let csN = normalize(transpose(CU.V) * csM.normalEC);
	var csA = a;
	if (csUnlit) { lit = czm_linearToSrgb3(csM.diffuse); }   // UNLIT＝Cesium の lightingStage（diffuse を sRGB へ）
	else if (B.csL.w > 0.5) { var ci: CsIn; ci.base = csM.diffuse; ci.n = csN; ci.pos = F.eye - in.toEye; ci.v = normalize(in.toEye); ci.metallic = 0.0; ci.rough = csM.roughness; ci.ao = csM.occlusion; ci.emissive = csM.emissive; ci.sunK = sunK; lit = csLitM(ci, csM.specular, B.sh, B.csL, B.csC, B.csI); }
	else { lit = czm_linearToSrgb3(csM.diffuse) * d; }
	if (CU.misc.w > 0.5) { csA = clamp(csM.alpha, 0.0, 1.0); }
	if (true) { }`],[`	return vec4f(c * a, a);
}
`,`	return vec4f(c * csA, csA);
}
`]],"MESH_CS_WGSL"),textures:p.textures,cuSize:p.layout.size,layout:p.layout}}const W1=Qt(hl,[[`	o.pos = p;
	return o;
}
`,`	let cn = (F.mvp * vec4f(o.n, 0.0)).xy;
	if (dot(cn, cn) > 1e-30) { p = vec4f(p.xy + normalize(cn) * B.tintB.y * 2.0 / F.viewport * p.w, p.zw); }
	o.pos = p;
	return o;
}
@fragment fn fsSil(in: PlOut) -> @location(0) vec4f {
	if (in.front < 0.0) { discard; }
	return vec4f(B.sil.rgb * B.sil.a, B.sil.a);
}
`]],"MESH_SIL_WGSL"),H1=`
struct AP { off: vec4f, uvT: vec4f, p: vec4f };
@group(0) @binding(0) var<uniform> A: AP;
@group(1) @binding(0) var aS: sampler;
@group(1) @binding(1) var aT: texture_2d<f32>;
struct AOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@location(0) a_delta: vec2f, @location(1) a_uv: vec2f) -> AOut {
	var o: AOut;
	let p = (A.off.xy + a_delta) * A.off.zw;
	o.pos = vec4f(p * 2.0 - 1.0, 0.0, 1.0);
	o.uv = A.uvT.xy + a_uv * A.uvT.zw;
	return o;
}
@fragment fn fs(in: AOut) -> @location(0) vec4f {
	let c = textureSample(aT, aS, in.uv);
	let a = c.a * A.p.x;
	return vec4f(c.rgb * a, a);
}
`,yf=`
${on}
struct AtlP { off: vec4f, p: vec4f };
@group(2) @binding(0) var<uniform> A: AtlP;
struct AFOut { @builtin(position) pos: vec4f, @location(0) color: vec4f, @location(1) ll: vec2f };
@vertex fn vs(@location(0) a_delta: vec2f, @location(1) a_color: vec4f) -> AFOut {
	var o: AFOut;
	let p = (A.off.xy + a_delta) * A.off.zw;
	o.pos = vec4f(p * 2.0 - 1.0, 0.0, 1.0);
	o.color = a_color;
	if (P.pz.x > 0.5) { o.color = P.pzC; }   // ズーム連続の色（V-Ph3＝S-P1-2・paint 表の (b) 類は md の派生がここを差し替える）
	o.ll = F.origin + a_delta;
	return o;
}
@fragment fn fs(in: AFOut) -> @location(0) vec4f {
	if (A.p.x > 0.5 && elev(in.ll) > 0.0) { discard; }   // 図郭外＝陸は塗り残す
	let a = in.color.a * A.p.y;
	if (a <= 0.003) { discard; }
	return vec4f(in.color.rgb * a, a);
}
`,X1=s=>`	if (FT.count.x > ${s}u) { let uv${s} = FT.bbox[${s}].xy + in.rel * FT.bbox[${s}].zw; if (uv${s}.x >= 0.0 && uv${s}.x <= 1.0 && uv${s}.y >= 0.0 && uv${s}.y <= 1.0 && textureSampleLevel(footTex${s}, footSamp, uv${s}, 0.0).r > 0.5) { hit = true; } }
`,ed=Qt(yf,[[`@group(2) @binding(0) var<uniform> A: AtlP;
`,`@group(2) @binding(0) var<uniform> A: AtlP;
struct FootP { count: vec4u, bbox: array<vec4f, 4>, color: vec4f };
@group(2) @binding(1) var<uniform> FT: FootP;
@group(2) @binding(2) var footTex0: texture_2d<f32>;
@group(2) @binding(3) var footTex1: texture_2d<f32>;
@group(2) @binding(4) var footTex2: texture_2d<f32>;
@group(2) @binding(5) var footTex3: texture_2d<f32>;
@group(2) @binding(6) var footSamp: sampler;
`],["struct AFOut { @builtin(position) pos: vec4f, @location(0) color: vec4f, @location(1) ll: vec2f };","struct AFOut { @builtin(position) pos: vec4f, @location(0) color: vec4f, @location(1) ll: vec2f, @location(2) rel: vec2f };   // rel＝原点相対（マスクの uv・絶対経緯度の f32 ジッタを避ける＝BUILDING と同じ）"],[`	o.ll = F.origin + a_delta;
`,`	o.ll = F.origin + a_delta;
	o.rel = a_delta;
`],[`@fragment fn fs(in: AFOut) -> @location(0) vec4f {
	if (A.p.x > 0.5 && elev(in.ll) > 0.0) { discard; }   // 図郭外＝陸は塗り残す
	let a = in.color.a * A.p.y;
	if (a <= 0.003) { discard; }
	return vec4f(in.color.rgb * a, a);
}`,`@fragment fn fs(in: AFOut) -> @location(0) vec4f {
	var hit = false;
`+[0,1,2,3].map(X1).join("")+`	if (!hit) { discard; }   // メッシュの区の外＝基図の押し出しが立つ所（足元は塗らない＝静止の絵と同じ）
	let a = FT.color.a * A.p.y;
	return vec4f(FT.color.rgb * a, a);
}`]],"ATLAS_FOOT"),wl=(s,p=0)=>`
struct ShadowP { mvp: mat4x4f, clipT: vec4f, anchor: vec4f, p: vec4f, cs: array<vec4f, 3>, cb: array<vec4f, 3>, q: vec4f };
@group(${s}) @binding(${p}) var<uniform> SH: ShadowP;
@group(${s}) @binding(${p+1}) var shTex: texture_depth_2d_array;
@group(${s}) @binding(${p+2}) var shSamp: sampler_comparison;
var<private> SH_PD: array<vec2f, 16> = array<vec2f, 16>(
	vec2f(-0.94201624, -0.39906216), vec2f(0.94558609, -0.76890725), vec2f(-0.09418410, -0.92938870), vec2f(0.34495938, 0.29387760),
	vec2f(-0.91588581, 0.45771432), vec2f(-0.81544232, -0.87912464), vec2f(-0.38277543, 0.27676845), vec2f(0.97484398, 0.75648379),
	vec2f(0.44323325, -0.97511554), vec2f(0.53742981, -0.47373420), vec2f(-0.26496911, -0.41893023), vec2f(0.79197514, 0.19090188),
	vec2f(-0.24188840, 0.99706507), vec2f(-0.81409955, 0.91437590), vec2f(0.19984126, 0.78641367), vec2f(0.14383161, -0.14100790));
fn shClip(relA: vec3f) -> vec4f { return SH.clipT + SH.mvp * vec4f(relA, 0.0); }
// 点をずらした先では受け手自身の深さも変わる＝ずらした距離×面の傾きの上限（SH.cb[i].w＝cot(高度)・深度/uv）を足して比べる。
// これが無いと、広い半影で平らな屋根や地面が自分の影を拾ってまだらになる（低い太陽では 1 texel 動くと深さが cot(高度) texel 変わる）。
// 画面の微分（receiver plane）は使えない＝受け手の多くが分岐の中で影を読むので dpdx が一様な流れに置けない。足元は幅 1 texel＝足す量も小さい
fn shPcss(uv: vec2f, layer: i32, d: f32, i: u32) -> f32 {
	let g = SH.cb[i].w;
	let tx = SH.cb[i].y;
	let dim = vec2f(textureDimensions(shTex));
	var zs = 0.0; var zn = 0.0;
	for (var k = 0; k < 16; k++) {
		let o = SH_PD[k] * (tx * SH.q.w);
		let q = clamp(vec2i((uv + o) * dim), vec2i(0), vec2i(dim) - 1);
		let z = textureLoad(shTex, q, layer, 0);
		if (z < d + length(o) * g) { zs += z; zn += 1.0; }
	}
	if (zn < 0.5) { return 1.0; }   // 周りに遮る物が無い＝日向（比較の 16 点も省く）
	let w = clamp((d - zs / zn) * SH.q.y * SH.q.z / SH.cb[i].z, 1.0, 8.0) * tx;   // 半影の幅（uv）＝遮る物までの距離(m)×係数 を texel に直して 1〜8
	var s = 0.0;
	for (var k = 0; k < 16; k++) { let o = SH_PD[k] * w; s += textureSampleCompareLevel(shTex, shSamp, uv + o, layer, d + length(o) * g); }
	return s / 16.0;
}
// 段 i の日向の度合い（x）と、窓の縁までの距離（y・uv・≤0＝窓の外）
fn shAt(pb: vec3f, i: u32) -> vec2f {
	let c = SH.cs[i];
	let xy = pb.xy * c.x + c.yz;
	let uv = vec2f(xy.x * 0.5 + 0.5, 0.5 - xy.y * 0.5);
	let e = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
	if (e <= 0.0) { return vec2f(1.0, e); }
	var lit = shPcss(uv, i32(c.w), pb.z - SH.cb[i].x, i);
	if (i + 1u >= u32(SH.q.x)) {   // 基の窓＝縁は中心からの距離で丸く日向へ溶かす（#112 段 3）
		lit = mix(1.0, lit, 1.0 - smoothstep(SH.p.w, 1.0, length(xy)));
	}
	return vec2f(lit, e);
}
fn shLit(sc: vec4f) -> f32 {   // 1＝日向・0＝影
	if (sc.w <= 0.0) { return 1.0; }
	let pb = sc.xyz / sc.w;
	if (pb.z <= 0.0 || pb.z >= 1.0) { return 1.0; }
	let n = u32(SH.q.x);
	for (var i = 0u; i < n; i++) {
		let a = shAt(pb, i);
		if (a.y <= 0.0) { continue; }
		if (i + 1u < n && a.y < 0.04) {   // 段の縁の帯＝次の段と混ぜる（次の段の外なら混ぜない）
			let b = shAt(pb, i + 1u);
			if (b.y > 0.0) { return mix(b.x, a.x, a.y / 0.04); }
		}
		return a.x;
	}
	return 1.0;
}
fn shShade(col: vec3f, sc: vec4f) -> vec3f { return col * mix(SH.p.x, 1.0, shLit(sc)); }
`,hf=Qt(ka,[[`	@location(8) guv3: vec2f,
};`,`	@location(8) guv3: vec2f,
	@location(9) sc: vec4f,
};`],[`	let relW = rel + (h * F.elevP.x) * liftDir(a_ll, dir);   // 楕円体＝測地法線
`,`	let relW = rel + (h * F.elevP.x) * liftDir(a_ll, dir);   // 楕円体＝測地法線
	o.sc = shClip(relW + (F.originPt - SH.anchor.xyz));
`],["	var col = mix(colBase, F.fogColor, in.fog);","	var col = mix(shShade(colBase, in.sc), F.fogColor, in.fog);"],["	var shade = clamp(0.82 + (-hx + hy) * 0.0007 * shadeK, 0.45, 1.15);",`	let sdir = -normalize(vec3f(SH.mvp[0].z, SH.mvp[1].z, SH.mvp[2].z));
	let lr = in.ll * 0.017453292519943295;
	let cl = cos(lr.y); let sl = sin(lr.y); let co = cos(lr.x); let so = sin(lr.x);
	let sH = vec2f(dot(sdir, vec3f(-so, 0.0, co)), dot(sdir, vec3f(-sl * co, cl, -sl * so)));   // 太陽の方位（東・北）
	let aH = sH / max(length(sH), 1e-6);
	let gEN = vec2f(hx / (d * 111320.0 * max(cl, 0.01)), hy / (d * 111320.0));   // 勾配（東・北・m/m）
	var shade = clamp(0.82 - 0.44 * dot(gEN, aH), 0.45, 1.15);`]],"TERRAIN_SH_WGSL")+wl(3),Ea=Qt(La,[[`	@location(9) guv3: vec2f,
};`,`	@location(9) guv3: vec2f,
	@location(10) sc: vec4f,
};`],[`	o.pos = p;
	o.color = a_color;`,`	o.pos = p;
	o.sc = shClip(rel + (F.originPt - SH.anchor.xyz));
	o.color = a_color;`],["mix(gndMix0(cogTexMix0(in.color.rgb, in.cuv), in.guv0, in.guv1, in.guv2, in.guv3, in.pos.x), F.fogColor, in.fog)","mix(shShade(gndMix0(cogTexMix0(in.color.rgb, in.cuv), in.guv0, in.guv1, in.guv2, in.guv3, in.pos.x), in.sc), F.fogColor, in.fog)"]],"FILL_SH_WGSL")+wl(2),uo=Qt(us,[[`	@location(6) fog: f32,
};`,`	@location(6) fog: f32,
	@location(7) sc: vec4f,
};`],[`	o.fog = fogOf((wa + wb) * 0.5);
`,`	o.fog = fogOf((wa + wb) * 0.5);
	o.sc = shClip(select(relWb, relWa, corner.x < 0.5) + (F.originPt - SH.anchor.xyz));
`],["	return vec4f(mix(lc.rgb, F.fogColor, in.fog) * ga, ga);","	return vec4f(mix(shShade(lc.rgb, in.sc), F.fogColor, in.fog) * ga, ga);"]],"LINE_SH_WGSL")+wl(2),Ca=Qt(ds,[[`	@location(3) ll: vec2f,   // 絶対 lon/lat＝被覆マスクの uv 参照
};`,`	@location(3) ll: vec2f,   // 絶対 lon/lat＝被覆マスクの uv 参照
	@location(4) sc: vec4f,
};`],[`	let relW = rel + h * liftDir(F.origin + a_pos.xy, dir);   // 楕円体＝測地法線
`,`	let relW = rel + h * liftDir(F.origin + a_pos.xy, dir);   // 楕円体＝測地法線
	o.sc = shClip(relW + (F.originPt - SH.anchor.xyz));
`],["	let c = mix(P.p0.rgb * in.shade, F.fogColor, in.fog);","	let c = mix(shShade(P.p0.rgb * in.shade, in.sc), F.fogColor, in.fog);"]],"BUILDING_SH_WGSL")+wl(3),wf=Qt(ps,[[`	@location(3) fog: f32,
};`,`	@location(3) fog: f32,
	@location(4) sc: vec4f,
};`],[`	var p = B.clipMesh + F.mvp * vec4f(ap + h * liftDir(vec2f(lon, lat), dir), 0.0);   // 楕円体＝測地法線
`,`	let lp = ap + h * liftDir(vec2f(lon, lat), dir);
	o.sc = shClip(B.meshOrigin.xyz - SH.anchor.xyz + lp);   // バッチ原点−main 原点（f32 差＝バッチ内一定の ≤0.4m）
	var p = B.clipMesh + F.mvp * vec4f(lp, 0.0);
`],["	let sunK = 1.0;   // 影の受け手","	let sunK = shLit(in.sc);   // 影の受け手"],[`	var lit = P.p1.rgb * d;   // 従来（fx.pbr off）
`,`	var lit = shShade(P.p1.rgb * d, in.sc);   // 従来（fx.pbr off）＝全体を暗く
`]],"MESH_SH_WGSL")+wl(3),Pf=Qt(hl,[[`	@location(5) col: vec4f,
};`,`	@location(5) col: vec4f,
	@location(6) sc: vec4f,
};`],[`	var p = B.clipMesh + F.mvp * vec4f(ap + h * liftDir(vec2f(lon, lat), dir), 0.0);   // 楕円体＝測地法線
`,`	let lp = ap + h * liftDir(vec2f(lon, lat), dir);
	o.sc = shClip(B.meshOrigin.xyz - SH.anchor.xyz + lp);   // バッチ原点−main 原点（MESH_SH と同じ）
	var p = B.clipMesh + F.mvp * vec4f(lp, 0.0);
`],["	let sunK = 1.0;   // 影の受け手","	let sunK = shLit(in.sc);   // 影の受け手"],["	var lit = srgbEncode(tx.rgb) * d;   // 従来（fx.pbr off）","	var lit = shShade(srgbEncode(tx.rgb) * d, in.sc);   // 従来（fx.pbr off）"]],"MESH_TEX_SH_WGSL")+wl(2,1),Sf=Qt(Mf,[["	let col = atmGround(base, A, Pt, normalize(A - Pt), G.sun.w);",`	base = shShade(base, shClip(Pt - SH.anchor.xyz));   // 球の床（海抜0）＝低地と真俯瞰の地面
	let col = atmGround(base, A, Pt, normalize(A - Pt), G.sun.w);`]],"GLOBE_SH_WGSL")+wl(1),Ua=Qt(ds,[[`	p.z = logDepthZ(p.w);
	o.pos = p;`,"	o.pos = p;"],[`@fragment fn fs(in: BldOut) -> @location(0) vec4f {
	if (in.front < 0.0) { discard; }`,"@fragment fn fs(in: BldOut) {"],[`	let c = mix(P.p0.rgb * in.shade, F.fogColor, in.fog);
	return vec4f(c * P.p0.w, P.p0.w);   // ×グローバルα（クロスフェード・通常1＝不変）
}`,"}"]],"BUILDING_CAST_WGSL"),Bf=Qt(ps,[[`	p.z = logDepthZ(p.w);
`,""]],"MESH_CAST_WGSL"),Ff=Qt(hl,[[`	p.z = logDepthZ(p.w);
`,""]],"MESH_TEX_CAST_WGSL")+`
@fragment fn fsCast(in: PlOut) {
	let a = textureSample(texT, texS, in.uv).a * in.col.a;
	if (a < B.alpha.x) { discard; }
}
`,$1=2.5,Ra=Qt(ka,[[`	var p = F.clipT + F.mvp * vec4f(relW, 0.0);
	p.z = logDepthZ(p.w);
	o.pos = p;`,`	var p = F.clipT + F.mvp * vec4f(relW - (select(${$1.toFixed(1)}, 0.0, F.elevP.w > 0.5) * F.elevP.x) * liftDir(a_ll, dir), 0.0);   // 落とす側だけ沈める（SH_TERR_SINK_M）
	o.pos = p;`]],"TERRAIN_CAST_WGSL"),j1=Ra+`
@fragment fn fsCast(in: TerrOut) {
	if (F.farP.z < 0.5 && F.nearP.x > 0.5) {
		let uvF = (in.ll - F.nearBounds.xy) / F.nearBounds.zw;
		if (uvF.x >= 0.0 && uvF.x <= 1.0 && uvF.y >= 0.0 && uvF.y <= 1.0) { discard; }
	}
	if (F.farP.z > 1.5 && F.farP.z < 2.5 && F.fineP.x > 0.5) {
		let uvG = (in.ll - F.fineBounds.xy) / F.fineBounds.zw;
		if (uvG.x >= 0.0 && uvG.x <= 1.0 && uvG.y >= 0.0 && uvG.y <= 1.0) { discard; }
	}
}
`,Ef=(s,p=0)=>`
struct ClipP { pl: array<vec4f, 6>, p: vec4f, capT: vec4f, capB: vec4f, edgeC: vec4f, pe: vec4f, pn: vec4f, pv: array<vec4f, 64> };   // p.x＝面の枚数（clip.js CLIP_MAX と対）・p.y＝縁の帯の幅（CSS px・0＝無し）・p.z＝多角形の辺の数（CLIP_POLY_MAX と対）・p.w＝1 で内側だけ残す
@group(${s}) @binding(${p}) var<uniform> CL: ClipP;
// 多角形（P0 #4）：pe・pn＝重心の接平面の東・北（w＝K）・pv[i]＝辺 (a.xy, b.xy)。2D の点は原点相対の位置から線形＝頂点で出して補間してよい
fn polyXY(rel: vec3f) -> vec2f { return vec2f(dot(CL.pe.xyz, rel) + CL.pe.w, dot(CL.pn.xyz, rel) + CL.pn.w); }
fn polyD(q: vec2f) -> f32 {   // 符号付きの距離（残る側が正）＝辺までの最短・内外は偶奇
	let n = u32(CL.p.z);
	if (n == 0u) { return 1e30; }
	var d2 = 1e30;
	var inside = false;
	for (var i = 0u; i < n; i++) {
		let a = CL.pv[i].xy; let b = CL.pv[i].zw;
		if ((a.y > q.y) != (b.y > q.y) && q.x < (b.x - a.x) * (q.y - a.y) / (b.y - a.y) + a.x) { inside = !inside; }
		let v = b - a; let t = clamp(dot(q - a, v) / max(dot(v, v), 1e-30), 0.0, 1.0); let w = q - a - t * v;
		d2 = min(d2, dot(w, w));
	}
	var d = sqrt(d2);
	if (inside != (CL.p.w > 0.5)) { d = -d; }
	return d;
}
fn clipDist(rel: vec3f) -> f32 {   // 画素で位置が分かる時（球の床・蓋）＝全部の面と多角形の最小
	var d = 1e30;
	let n = u32(CL.p.x);
	for (var i = 0u; i < n; i++) { d = min(d, dot(CL.pl[i].xyz, rel) + CL.pl[i].w); }
	return min(d, polyD(polyXY(rel)));
}
fn clipD(rel: vec3f, i: u32) -> f32 { if (i < u32(CL.p.x)) { return dot(CL.pl[i].xyz, rel) + CL.pl[i].w; } return 1e30; }
fn clipA(rel: vec3f) -> vec4f { return vec4f(clipD(rel, 0u), clipD(rel, 1u), clipD(rel, 2u), clipD(rel, 3u)); }   // 面 0〜3 の距離（頂点）
fn clipB(rel: vec3f) -> vec4f { return vec4f(clipD(rel, 4u), clipD(rel, 5u), polyXY(rel)); }                    // 面 4〜5＋多角形の 2D の点
fn clipMin(a: vec4f, b: vec4f) -> f32 { return min(min(min(min(a.x, a.y), min(a.z, a.w)), min(b.x, b.y)), polyD(b.zw)); }   // 画素で最小（負＝どれかの面の外か多角形で消す側）
fn clipOut(a: vec4f, b: vec4f) -> bool { return clipMin(a, b) < 0.0; }
`,Ud=(s,p,z)=>p.reduce((L,O)=>{for(const[E,F]of O){const ie=L.split(E).length;if(ie===2)return L.replace(E,F);if(ie>2)throw new Error(`wgsl derive(${z}): anchor ambiguous: ${E.slice(0,50)}`)}throw new Error(`wgsl derive(${z}): anchor missing: ${O[0][0].slice(0,50)}`)},s),Wn=(s,p)=>[[s,`${s}	@location(${p}) cdA: vec4f,
	@location(${p+1}) cdB: vec4f,
`]],ki=s=>`o.cdA = clipA(${s}); o.cdB = clipB(${s});`,cf=`	let cm = clipMin(in.cdA, in.cdB); let cw = fwidth(cm);
	if (cm < 0.0) { discard; }
	if (CL.p.y > 0.0 && cm < CL.p.y * F.params.w * cw) { return vec4f(CL.edgeC.rgb, 1.0); }
`,Y1=`	let cm = clipMin(in.cdA, in.cdB); let cw = fwidth(cm);
	if (cm < 0.0) { discard; }
	let edgeOn = CL.p.y > 0.0 && cm < CL.p.y * F.params.w * cw;
`,Ba=`	if (clipOut(in.cdA, in.cdB)) { discard; }
`,Fa=[[`	var p = B.clipMesh + F.mvp * vec4f(ap + h * liftDir(vec2f(lon, lat), dir), 0.0);   // 楕円体＝測地法線
`,`	let lp = ap + h * liftDir(vec2f(lon, lat), dir);
	${ki("B.clipO.xyz + lp")}
	var p = B.clipMesh + F.mvp * vec4f(lp, 0.0);
`],[`	var p = B.clipMesh + F.mvp * vec4f(lp, 0.0);
`,`	${ki("B.clipO.xyz + lp")}
	var p = B.clipMesh + F.mvp * vec4f(lp, 0.0);
`]],Ga=[["sh: array<vec4f, 9>, pad: vec4f,","sh: array<vec4f, 9>, clipO: vec4f,"]],td=[[`	if (B.meshOrigin.w > 0.5 && fe < -0.02) { discard; }
`,`	if (B.meshOrigin.w > 0.5 && fe < -0.02) { if (CL.capB.w > 0.5) { return vec4f(CL.capB.rgb, 1.0); } discard; }
`]],K1={terr:[Wn(`	@location(8) guv3: vec2f,
`,10),[[`	let relW = rel + (h * F.elevP.x) * liftDir(a_ll, dir);   // 楕円体＝測地法線
`,`	let relW = rel + (h * F.elevP.x) * liftDir(a_ll, dir);   // 楕円体＝測地法線
	${ki("relW")}
`]],[[`	let mpp = terrMpp(in.ll);   // 画素の地上寸法(m)＝下の低地フェード帯の上端。微分は discard より前（一様制御フロー）
`,`	let mpp = terrMpp(in.ll);   // 画素の地上寸法(m)＝下の低地フェード帯の上端。微分は discard より前（一様制御フロー）
`+Y1]],[["	return vec4f(col * t * P.p2.w, t * P.p2.w);",`	if (edgeOn) { return vec4f(CL.edgeC.rgb, 1.0); }
	return vec4f(col * t * P.p2.w, t * P.p2.w);`]]],mesh:[Ga,Wn(`	@location(3) fog: f32,
`,5),Fa,[[`	let gnRaw = cross(dpdx(in.toEye), dpdy(in.toEye));
`,`	let gnRaw = cross(dpdx(in.toEye), dpdy(in.toEye));
`+cf]],td],meshTex:[Ga,Wn(`	@location(5) col: vec4f,
`,7),Fa,[[`	let dpx = dpdx(in.toEye); let dpy = dpdy(in.toEye); let dux = dpdx(in.uv); let duy = dpdy(in.uv);   // 法線マップの接線（微分＝ここで確定）
`,`	let dpx = dpdx(in.toEye); let dpy = dpdy(in.toEye); let dux = dpdx(in.uv); let duy = dpdy(in.uv);   // 法線マップの接線（微分＝ここで確定）
`+cf]],td],fill:[Wn(`	@location(9) guv3: vec2f,
`,11),[["	o.color = a_color;",`	${ki("rel")}
	o.color = a_color;`]],[[`@fragment fn fs(in: FillOut) -> @location(0) vec4f {
`,`@fragment fn fs(in: FillOut) -> @location(0) vec4f {
`+Ba]]],line:[Wn(`	@location(6) fog: f32,
`,8),[[`	o.fog = fogOf((wa + wb) * 0.5);
`,`	o.fog = fogOf((wa + wb) * 0.5);
	let cpos = select(relWb, relWa, corner.x < 0.5);   // 端点ごと＝線分に沿って線形（幅の張り出しは同じ値）
	${ki("cpos")}
`]],[[`@fragment fn fs(in: LineOut) -> @location(0) vec4f {
`,`@fragment fn fs(in: LineOut) -> @location(0) vec4f {
`+Ba]]],bld:[Wn(`	@location(3) ll: vec2f,   // 絶対 lon/lat＝被覆マスクの uv 参照
`,5),[[`	let relW = rel + h * liftDir(F.origin + a_pos.xy, dir);   // 楕円体＝測地法線
`,`	let relW = rel + h * liftDir(F.origin + a_pos.xy, dir);   // 楕円体＝測地法線
	${ki("relW")}
`]],[[`@fragment fn fs(in: BldOut) -> @location(0) vec4f {
`,`@fragment fn fs(in: BldOut) -> @location(0) vec4f {
`+cf]]],globe:[[[`	let Pt = A + t * d;                                                       // 絶対（霞・大気・低ズームの粗い用途）
`,`	let Pt = A + t * d;                                                       // 絶対（霞・大気・低ズームの粗い用途）
	if (clipDist(G.eyeO.xyz + t * d) < 0.0) {
		let t2 = select(-1.0, (-bb + sqrt(max(disc, 0.0))) / (2.0 * aa), disc >= 0.0);   // 裏面（Cesium の globe.backFaceCulling=false・G.cgC.w）＝遠い根の内側を裏面の色で
		if (G.cgC.w > 0.5 && !ug && t2 > t && clipDist(G.eyeO.xyz + t2 * d) >= 0.0) { t = t2; ug = true; } else { discard; }
	}
`]]],terrCast:[Wn(`	@location(8) guv3: vec2f,
`,10),[[`	let relW = rel + (h * F.elevP.x) * liftDir(a_ll, dir);   // 楕円体＝測地法線
`,`	let relW = rel + (h * F.elevP.x) * liftDir(a_ll, dir);   // 楕円体＝測地法線
	${ki("relW")}
`]]],meshCast:[Ga,Wn(`	@location(3) fog: f32,
`,5),Fa],meshTexCast:[Ga,Wn(`	@location(5) col: vec4f,
`,7),Fa,[[`@fragment fn fsCast(in: PlOut) {
`,`@fragment fn fsCast(in: PlOut) {
`+Ba]]],bldCast:[Wn(`	@location(3) ll: vec2f,   // 絶対 lon/lat＝被覆マスクの uv 参照
`,5),[[`	let relW = rel + h * liftDir(F.origin + a_pos.xy, dir);   // 楕円体＝測地法線
`,`	let relW = rel + h * liftDir(F.origin + a_pos.xy, dir);   // 楕円体＝測地法線
	${ki("relW")}
`]],[["@fragment fn fs(in: BldOut) {",`@fragment fn fs(in: BldOut) {
`+Ba]]]},sr=(s,p,z,L,O=0,E="")=>Ud(s,K1[p],z)+Ef(L,O)+E,Q1=sr(ka,"terr","TERRAIN_CLIP_WGSL",3),Z1=sr(ps,"mesh","MESH_CLIP_WGSL",3),J1=sr(hl,"meshTex","MESH_TEX_CLIP_WGSL",2,1),rd=sr(La,"fill","FILL_CLIP_WGSL",2),ff=sr(us,"line","LINE_CLIP_WGSL",2),nd=sr(ds,"bld","BUILDING_CLIP_WGSL",3),em=sr(Mf,"globe","GLOBE_CLIP_WGSL",1),tm=sr(hf,"terr","TERRAIN_SH_CLIP_WGSL",3,3),rm=sr(wf,"mesh","MESH_SH_CLIP_WGSL",3,3),nm=sr(Pf,"meshTex","MESH_TEX_SH_CLIP_WGSL",2,4),id=sr(Ea,"fill","FILL_SH_CLIP_WGSL",2,3),uf=sr(uo,"line","LINE_SH_CLIP_WGSL",2,3),ld=sr(Ca,"bld","BUILDING_SH_CLIP_WGSL",3,3),im=sr(Sf,"globe","GLOBE_SH_CLIP_WGSL",1,3),lm=sr(Ra,"terrCast","TERRAIN_CAST_CLIP_WGSL",1,0,`
@fragment fn fsClip(in: TerrOut) { if (clipOut(in.cdA, in.cdB)) { discard; } }
`),om=sr(Bf,"meshCast","MESH_CAST_CLIP_WGSL",3,0,`
@fragment fn fsClip(in: PlOut) { if (clipOut(in.cdA, in.cdB)) { discard; } }
`),sm=sr(Ff,"meshTexCast","MESH_TEX_CAST_CLIP_WGSL",2,1),od=sr(Ua,"bldCast","BUILDING_CAST_CLIP_WGSL",3),am=Ud(Cd,[[[`@fragment fn fsCover(in: CoOut) -> @location(0) vec4f {
`,`@fragment fn fsCover(in: CoOut) -> @location(0) vec4f {
	if (ovClipped(in.pos.xy)) { discard; }
`]]],"OVERLAY_CLIP_WGSL")+Ef(2)+`
fn ovClipped(px: vec2f) -> bool {
	let ndc = vec2f(px.x / F.viewport.x * 2.0 - 1.0, 1.0 - px.y / F.viewport.y * 2.0);
	let d = F.rayF.xyz + ndc.x * F.rayX.xyz + ndc.y * F.rayY.xyz;
	let aa = dot(d, d); let bb = 2.0 * dot(F.eyeC.xyz, d);
	let O = F.originPt; let rho = length(O.xz);
	var hW = 0.0;   // 球の半径の上乗せ（単位球）＝地表の高さ
	var rel = vec3f(0.0);
	for (var k = 0; k < 3; k++) {
		let cc = F.eyeC.w - (2.0 * hW + hW * hW);   // |E|² − (1+h)²（|E|²−1 は CPU f64）
		let disc = bb * bb - 4.0 * aa * cc;
		if (disc < 0.0 || (bb >= 0.0 && cc >= 0.0)) { return true; }
		let q = -bb + sqrt(disc);
		if (q <= 0.0) { return true; }
		rel = F.eyeO.xyz + (2.0 * cc / q) * d;
		let dll = deltaLL(rel, O, rho, F.eyeO.w, F.ellP.x);
		hW = (elevQ(F.origin + dll) + P.p0.y) * F.elevP.x;
	}
	return clipDist(rel) < 0.0;
}
`,cm=`
${on}
${Ef(1,0)}
struct CapP { g: vec4f, h: vec4f, q: array<vec4f, 18> };   // g＝(原点の格子座標 xy, 格子/度 xy)・h＝(G−1, 遠窓の回, 0, 0)・q[i*3..]＝面 i の四角（中心の原点相対 xyz, 軸 A, 軸 B）
@group(1) @binding(1) var<uniform> CP: CapP;
struct CapOut { @builtin(position) pos: vec4f, @location(0) x: vec3f, @location(1) @interpolate(flat) pi: u32 };
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> CapOut {
	var o: CapOut;
	var cs = array<vec2f, 6>(vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0), vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0));
	let c = cs[vi];
	let X = CP.q[ii * 3u].xyz + c.x * CP.q[ii * 3u + 1u].xyz + c.y * CP.q[ii * 3u + 2u].xyz;
	var p = F.clipT + F.mvp * vec4f(X, 0.0);
	p.z = 0.5 * p.w;   // 深度は FS で画素ごとに書く＝頂点の z はクリップ（0≤z≤w＝目の面 w=0 で正しく切る）のためだけ。対数深度を頂点に書くと、目の後ろへ回った隅（w<0）で z が壊れ、見えている部分まで切り落とされた
	o.pos = p; o.x = X; o.pi = ii;
	return o;
}
fn capDf(dll: vec2f) -> f32 {   // 地形の頂点と同じ距離フェード（遠景の平ら化）
	let dir = F.originPt + deltaToRel(dll);
	return 1.0 - smoothstep(F.params.y * 0.8, F.params.y * 2.0, distance(F.eye, dir));
}
fn capVert(gi: vec2f) -> f32 {   // 格子頂点 gi の高さ（地形の VS と同じ：絶対経緯度＝窓の原点＋窓の幅×uv）
	let N = CP.h.x;
	let ll = F.mesh.xy + F.mesh.zw * (gi / N);
	return elev(ll) * capDf(ll - F.origin);
}
struct CapFrag { @location(0) c: vec4f, @builtin(frag_depth) d: f32 };
@fragment fn fs(in: CapOut) -> CapFrag {
	let X = in.x;
	// 他の面の外（箱の角）
	let n = u32(CL.p.x);
	for (var i = 0u; i < n; i++) { if (i != in.pi && dot(CL.pl[i].xyz, X) + CL.pl[i].w < 0.0) { discard; } }
	if (polyD(polyXY(X)) < 0.0) { discard; }   // 多角形で消す側（P0 #4）
	// 足と高さ：動径の足から始めて、測地法線に沿って 2 回詰める（楕円体の法線は動径から最大 0.19° 開く）
	let O = F.originPt; let rho = length(O.xz);
	var dll = deltaLL(X, O, rho, F.eyeO.w, F.ellP.x);
	var z = 0.0;
	for (var k = 0; k < 2; k++) {
		let u = deltaToRel(dll);
		let L = liftDir(F.origin + dll, O + u);
		z = dot(X - u, L) / dot(L, L);
		dll = deltaLL(X - z * L, O, rho, F.eyeO.w, F.ellP.x);
	}
	let zm = z / max(F.elevP.x, 1e-30);
	if (zm < 0.0) { discard; }   // 床（海抜 0）より下＝地面の外
	if (dot(O + deltaToRel(dll), F.eye) - 1.0 < -0.0015) { discard; }   // 地平線の向こう（地形と同じ）
	// 窓の分担：近窓の回＝窓の外を捨てる／遠窓の回＝近窓（標高アトラス）の内側を捨てる
	let N = CP.h.x;
	let gc = CP.g.xy + dll * CP.g.zw;
	if (CP.h.y > 0.5) {
		let uvN = (F.origin + dll - F.elevBounds.xy) / F.elevBounds.zw;
		if (uvN.x >= 0.0 && uvN.x <= 1.0 && uvN.y >= 0.0 && uvN.y <= 1.0) { discard; }
	}
	if (gc.x < 0.0 || gc.y < 0.0 || gc.x > N || gc.y > N) { discard; }
	// 地表の高さ＝地形メッシュと同じ三角形
	let g = min(gc, vec2f(N - 1e-4));
	let gi = floor(g); let gf = g - gi;
	var ht: f32;
	if (gf.x + gf.y < 1.0) { let h00 = capVert(gi); ht = h00 + gf.x * (capVert(gi + vec2f(1.0, 0.0)) - h00) + gf.y * (capVert(gi + vec2f(0.0, 1.0)) - h00); }
	else { let h11 = capVert(gi + vec2f(1.0)); ht = h11 + (1.0 - gf.x) * (capVert(gi + vec2f(0.0, 1.0)) - h11) + (1.0 - gf.y) * (capVert(gi + vec2f(1.0, 0.0)) - h11); }
	if (zm > ht) { discard; }   // 地表より上＝空
	var out: CapFrag;
	out.c = vec4f(mix(CL.capT.rgb, F.fogColor, fogOf(O + X)), 1.0);
	let pc = F.clipT + F.mvp * vec4f(X, 0.0);
	out.d = fragDepthOf(pc.w);   // 級数の log1p（#62・0.76m の階段を作らない）
	return out;
}
`,fm=`
struct RP {
	dim: vec4u,   // w, h, kind(0=Int16 1=Float32), mode(0=down 1=box 2=crop 3=float)
	a: vec4f,     // mode 3: ax, bx, ay, by（gx = ax + bx·(i+0.5)）
	lo: vec4f,    // mode 3: gx∈[x,y]・gy∈[z,w]
	o: vec4u,     // ox, oy（セル原点 texel）, N, k
	box: vec4u,   // mode 1: AW, rowN0, col0, 0／mode 0: M（読まない最外周の画素数）
	ix: vec4u,    // mode 0/2: Ax, Bx, Dx, shift（gx = (Ax + Bx·(2i+1))/Dx − shift＝画素中心の −½ を符号なしで書くための下駄・2026-10-02）
	iy: vec4u,    // mode 0/2: Ay, By, Dy, shift
};
@group(0) @binding(0) var<uniform> R: RP;
@group(0) @binding(1) var<storage, read> raw: array<u32>;
fn rdRaw(idx: u32) -> f32 {
	if (R.dim.z == 0u) { return f32(extractBits(bitcast<i32>(raw[idx >> 1u]), (idx & 1u) * 16u, 16u)); }
	return bitcast<f32>(raw[idx]);
}
fn rd(idx: u32) -> f32 {
	let v = rdRaw(idx);
	if (!(v >= select(-420.0, -11500.0, R.box.w == 1u) && v <= 9000.0)) { return 0.0; }   // 異常値（int16 巨大値／-9999／NaN）は 0（box.w＝1：海底＝GEBCO の負値を通す）
	return v;
}
@vertex fn vs(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4f {
	return vec4f(f32(i32(vi & 1u) * 4 - 1), f32(i32(vi >> 1u) * 4 - 1), 0.0, 1.0);   // (-1,-1) (3,-1) (-1,3)
}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	let i = u32(pos.x) - R.o.x; let j = u32(pos.y) - R.o.y;   // セル内 (列, 南からの行)
	let w = R.dim.x; let h = R.dim.y; let mode = R.dim.w;
	var v: f32;
	if (mode == 1u) {
		let k = R.o.w; let C = R.o.z * k;
		let srcRow = R.box.y + (C - 1u - j * k);
		var sum = 0.0;
		for (var jj = 0u; jj < k; jj++) { let s = (srcRow - jj) * R.box.x + R.box.z + i * k; for (var ii = 0u; ii < k; ii++) { sum += rdRaw(s + ii); } }
		v = sum / f32(k * k);
	} else {
		var x0: u32; var fx: f32; var y0: u32; var fy: f32;
		if (mode == 3u) {
			let gx = clamp(R.a.x + R.a.y * (f32(i) + 0.5), R.lo.x, R.lo.y);
			let gy = clamp(R.a.z + R.a.w * (f32(j) + 0.5), R.lo.z, R.lo.w);
			x0 = u32(clamp(floor(gx), 0.0, f32(w - 2u))); fx = clamp(gx - f32(x0), 0.0, 1.0);
			y0 = u32(clamp(floor(gy), 0.0, f32(h - 2u))); fy = clamp(gy - f32(y0), 0.0, 1.0);
		} else {
			let nx = R.ix.x + R.ix.y * (2u * i + 1u); var qx = nx / R.ix.z; let rx = nx - qx * R.ix.z;
			let ny = R.iy.x + R.iy.y * (2u * j + 1u); var qy = ny / R.iy.z; let ry = ny - qy * R.iy.z;
			let negx = qx < R.ix.w; let negy = qy < R.iy.w;   // gx < 0（タイル西端・南端の半画素）＝画素 0 でクランプ（CPU の x0=0・fx=0 と同じ）
			qx = select(qx - R.ix.w, 0u, negx); qy = select(qy - R.iy.w, 0u, negy);
			x0 = qx; fx = select(f32(rx) / f32(R.ix.z), 0.0, negx); y0 = qy; fy = select(f32(ry) / f32(R.iy.z), 0.0, negy);
			if (mode == 0u) {   // downsampleFlipped：gx を [M, w−1−M] に clamp
				let M = R.box.x;
				if (qx < M) { x0 = M; fx = 0.0; } else if (qx > w - 1u - M || (qx == w - 1u - M && rx > 0u)) { x0 = w - 1u - M; fx = 0.0; }
				if (qy < M) { y0 = M; fy = 0.0; } else if (qy > h - 1u - M || (qy == h - 1u - M && ry > 0u)) { y0 = h - 1u - M; fy = 0.0; }
			} else {            // cropResample：x0 = clamp(floor, 0, w−2)・fx = clamp(gx − x0, 0, 1)
				if (qx > w - 2u) { x0 = w - 2u; fx = 1.0; }
				if (qy > h - 2u) { y0 = h - 2u; fy = 1.0; }
			}
		}
		let r0 = (h - 1u - y0) * w; let r1 = r0 - w;   // データ行（北上げ）：y0 の行と 1 行北
		let a = rd(r0 + x0); let b = rd(r0 + x0 + 1u); let c = rd(r1 + x0); let d = rd(r1 + x0 + 1u);
		let t = a + (b - a) * fx;
		v = t + ((c + (d - c) * fx) - t) * fy;
	}
	return vec4f(select(max(v, 0.0), v, R.box.w == 1u), 0.0, 0.0, 1.0);
}
`,Ld=3e-9,po=Ld.toExponential();function Aa(s,p=""){let z=s.split("log1pS(max(wTrue(w), 1e-30)) * 1.4426950 * F.params.z * 0.5 * w").join(`select(${po}, ${po} / F.nearP.w, F.nearP.w > 0.0)`);if(z=z.replace(/log1p[SG]\(max\(([\w.]+), 1e-30\)\) \* 1\.4426950 \* [\w.]+ \* 0\.5 \* \1/g,po),z=z.replace(/log1p[SG]\(max\((wTrue\(\w+\)|[\w.]+), 1e-30\)\) \* 1\.4426950 \* [\w.]+ \* 0\.5/g,`clamp(${po} / max($1, 1e-30), 0.0, 1.0)`),z=z.split(`	o.d = 1.0;
	let h = sphereRay(`).join(`	o.d = 0.0;
	let h = sphereRay(`).split("o.d = clamp(log2(1.0 + h.t) * G.farP.w, 0.0, 1.0);").join(`o.d = clamp(${po} / max(h.t, 1e-30), 0.0, 1.0);`),z=z.split("select(0.0, clamp(").join("select(1.0, clamp("),z.includes("1.4426950"))throw new Error(`rzWgsl(${p}): a log-depth expression is left`);return z}function go(s,p,z){if(!new RegExp(`var ${p}\\s*:`).test(s))return s;const L=`rzLog_${p}`,O=`textureLoad(${p},`;let E="",F=0;for(;;){const ie=s.indexOf(O,F);if(ie<0){E+=s.slice(F);break}let Se=0,te=ie+11;for(;te<s.length;te++){const N=s[te];if(N==="(")Se++;else if(N===")"&&--Se===0)break}E+=s.slice(F,ie)+`${L}(${s.slice(ie,te+1)})`,F=te+1}return E+`
fn ${L}(d: f32) -> f32 {   // near／w → 対数深度の値（ln(1+w)／k）。0＝消した値＝深度なし（1）
	if (d <= 0.0) { return 1.0; }
	let w = ${po} / d;
	var l = log(1.0 + w);
	if (w < 0.1) { l = w * (1.0 - w * (0.5 - w * (0.33333334 - w * (0.25 - w * (0.2 - w * (0.16666667 - w * 0.14285715)))))); }
	return min(l / (${z}), 0.99999994);
}
`}function sd(s,p=""){const z=/@fragment fn fs\(in: (\w+)(, @builtin\(front_facing\) ff: bool)?\) -> @location\(0\) vec4f \{/.exec(s);if(!z)throw new Error(`fragDepth(${p}): fs not found`);const L=z[1],O=s.indexOf(`struct ${L} {`);if(O<0)throw new Error(`fragDepth(${p}): struct ${L} not found`);const E=s.indexOf(`
};`,O);if(E<0)throw new Error(`fragDepth(${p}): struct ${L} not closed`);let F=s.slice(0,E)+`
	@location(15) cw: f32,   // clip w（frag_depth 用・#62）`+s.slice(E);const ie=`	p.z = logDepthZ(p.w);
	o.pos = p;`;if(F.split(ie).length!==2)throw new Error(`fragDepth(${p}): vs anchor missing/ambiguous`);F=F.replace(ie,`	p.z = select(logDepthZ(p.w), nearClipZ(p.w), F.ellP.w > 0.0);
	o.pos = p; o.cw = p.w;`);const Se=!!z[2];return F=F.replace(z[0],`fn fsColor(in: ${L}${Se?", ff: bool":""}) -> vec4f {`),F+`
struct ${L}Frag { @location(0) c: vec4f, @builtin(frag_depth) d: f32 };
@fragment fn fs(in: ${L}${Se?", @builtin(front_facing) ff: bool":""}) -> ${L}Frag {   // 色は元の fs（fsColor）・深度は画素ごとに対数深度（#62）
	var o: ${L}Frag;
	o.c = fsColor(in${Se?", ff":""});
	o.d = fragDepthOf(in.cw);
	return o;
}
`}const um=`fn ptRowOf(c: vec4f) -> u32 { return u32(c.r * 255.0 + 0.5) + u32(c.g * 255.0 + 0.5) * 256u; }
`,df=(s,p,z)=>Qt(s,[[`@vertex fn vs(@location(0) a_delta: vec2f, @location(1) a_color: vec4f) -> ${p} {
	var o: ${p};
`,`@group(3) @binding(0) var<storage, read> PT: array<vec4f>;   // paint 表の (b) 類（2 語/行）
${um}@vertex fn vs(@location(0) a_delta0: vec2f, @location(1) a_color: vec4f, @location(2) a_tile: vec2f) -> ${p} {
	var o: ${p};
	let a_delta = a_tile + a_delta0;   // タイル原点差（小）を先に足す＝原点相対 delta を確定
`],["	if (P.pz.x > 0.5) { o.color = P.pzC; }","	if (P.pz.x > 0.5) { o.color = P.pzC; } else if (P.pzO.z > 0.5) { o.color = PT[ptRowOf(a_color) * 2u]; }   // ズーム連続の色・paint 表の (b) 類（色の語が行）"]],z),Rd=`	var q0 = p1; var q3 = p2; var jf0 = 0u; var dist0 = 0.0;   // LINEX：端と継ぎの相手の点と旗・破線の距離（classic の X 派生と md の派生が差し替える）
`,dm=(s,p)=>Qt(s,[[`@vertex fn vs(
	@location(0) corner: vec2f,
	@location(1) p1: vec2f, @location(2) p2: vec2f,
	@location(3) col: vec4f, @location(4) halfPx: f32, @location(5) offT: vec3f,
) -> LineOut {
	var o: LineOut;
`,`@group(3) @binding(0) var<storage, read> SEG: array<vec4u>;   // 線分プール（2 語組/線分）
@group(3) @binding(1) var<storage, read> PT: array<vec4f>;   // paint 表の (b) 類（2 語/行）
@vertex fn vs(@builtin(vertex_index) vi: u32, @location(0) a_tile: vec2f) -> LineOut {
	var o: LineOut;
	let seg = vi / 6u; let k = vi - seg * 6u;
	let corner = vec2f(select(0.0, 1.0, k == 2u || k == 3u || k == 5u), select(-1.0, 1.0, k == 1u || k == 4u || k == 5u));   // CORNERS＝(0,-1)(0,1)(1,-1)(1,-1)(0,1)(1,1)
	let A = SEG[seg * 2u]; let B = SEG[seg * 2u + 1u];
	let p1 = bitcast<vec2f>(A.xy) + a_tile; let p2 = bitcast<vec2f>(A.zw) + a_tile;   // タイル原点差はここ（小さい値同士）で足す
	let ptRow = B.x & 65535u;   // paint 表の (b) 類＝語 4 が行（P.pzO.z＝1 色・2 色と線の半幅＝段 2b・gl LINE_MD_VS と同式）
	let col = select(unpack4x8unorm(B.x), PT[ptRow * 2u], P.pzO.z > 0.5); let halfPx = select(bitcast<f32>(B.y & ~15u), bitcast<f32>(bitcast<u32>(PT[ptRow * 2u + 1u].x) & ~15u), P.pzO.z > 1.5);   // 下位 4 bit＝端と継ぎの旗（S-P1-1・GL2 の LINE_MD_VS と同じ読み方）＝表の半幅も旗の 4 bit を落とす（焼いた半幅と bit 同値）
	let offT = vec3f(bitcast<f32>(B.z), unpack2x16snorm(B.w) * 2.0);
`],[Rd,`	var q0 = p1; var q3 = p2; var jf0 = 0u; var dist0 = 0.0;
	if (P.dashP.y > 0.5 || P.patP.x > 1.5) { dist0 = bitcast<f32>(B.z); off0.x = P.tr.w; }   // 破線の列（S-P1-3）・線の模様（G-4）＝語 6 は始点までの線に沿う距離・ずらしは層で 1 つの値（P.tr.w・語 7＝角の継ぎ）
	if (P.lx.z > 0.5) {   // 端と継ぎ（S-P1-1）：旗は半幅の下位 4 bit・継ぐ相手は同じ塊のすぐ前後の線分（旗が立つ時だけ読む）＝p1/p2 と同じ足し算でビット同値
		jf0 = B.y & 15u;
		if ((jf0 & 1u) != 0u) { let Pv = SEG[seg * 2u - 2u]; q0 = bitcast<vec2f>(Pv.xy) + a_tile; }
		if ((jf0 & 2u) != 0u) { let Nv = SEG[seg * 2u + 2u]; q3 = bitcast<vec2f>(Nv.zw) + a_tile; }
	}
`]],p),ss=(s,p)=>Qt(s,[[`	@location(3) col: vec4f, @location(4) halfPx: f32, @location(5) offT: vec3f,
) -> LineOut {
	var o: LineOut;
`,`	@location(3) col: vec4f, @location(4) halfPx: f32, @location(5) offT: vec3f,
	@location(6) p0: vec2f, @location(7) p3: vec2f, @location(8) jd: vec2f,
) -> LineOut {
	var o: LineOut;
`],[Rd,`	var q0 = p0; var q3 = p3; var jf0 = u32(jd.x); var dist0 = jd.y;   // 端と継ぎ（S-P1-1）・破線（S-P1-3）＝属性から
`]],p),ad=(s,p)=>Qt(s,[[`@vertex fn vs(@location(0) a_pos: vec3f, @location(1) a_shade: f32, @location(2) a_anchor: vec2f) -> BldOut {
	var o: BldOut;
`,`@vertex fn vs(@location(0) a_pos0: vec3f, @location(1) a_shade: f32, @location(2) a_anchor0: vec2f, @location(3) a_tile: vec2f) -> BldOut {
	var o: BldOut;
	let a_pos = vec3f(a_tile + a_pos0.xy, a_pos0.z); let a_anchor = a_tile + a_anchor0;   // タイル原点差（小）を先に足す
`]],p),Ad=globalThis.Float16Array,pm=Ad!==void 0;function gm(s){return s instanceof Uint16Array?s:pm?new Uint16Array(new Ad(s).buffer):vm(s)}function vm(s){const p=s.length,z=new Uint16Array(p),L=new Uint32Array(s.buffer,s.byteOffset,p);for(let O=0;O<p;O++){const E=L[O],F=E>>>16&32768;let ie=E>>>23&255,Se=E&8388607;if(ie===255){z[O]=F;continue}if(ie<113){z[O]=F;continue}const te=Se&8191;Se>>=13,(te>4096||te===4096&&Se&1)&&(Se++,Se===1024&&(Se=0,ie++)),z[O]=ie>142?F|31743:F|ie-112<<10|Se}return z}function mm(s){const p=s&32768?-1:1,z=s>>10&31,L=s&1023;return z===0?p*L*2**-24:z===31?L?NaN:p*(1/0):p*(1+L/1024)*2**(z-15)}const bm=`
struct AP { mvp: mat4x4f, clipT: vec4f, q: vec4f };
@group(0) @binding(0) var<uniform> U: AP;
@group(0) @binding(1) var depth: texture_depth_2d;
@group(0) @binding(2) var<storage, read> pos: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> cnt: array<u32>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u) {
	let i = g.x;
	if (i >= u32(U.q.y)) { return; }
	let c = U.clipT + U.mvp * vec4f(pos[i].xyz, 0.0);
	let uv = vec2f(c.x * 0.5 + 0.5, 0.5 - c.y * 0.5);
	if (uv.x < 0.0 || uv.x >= 1.0 || uv.y < 0.0 || uv.y >= 1.0 || c.z <= 0.0 || c.z >= 1.0) { return; }
	let dim = vec2f(textureDimensions(depth));
	let z = textureLoad(depth, vec2i(uv * dim), 0);
	if (z < c.z - U.q.x) { cnt[i] = cnt[i] + 1u; }
}`,xm=`
struct AP { mvp: mat4x4f, clipT: vec4f, q: vec4f };
@group(0) @binding(0) var<uniform> U: AP;
@group(0) @binding(1) var depth: texture_depth_2d;
@group(0) @binding(2) var<storage, read> pos: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> S: array<f32>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u) {
	let i = g.x;
	if (i >= u32(U.q.y)) { return; }
	let c = U.clipT + U.mvp * vec4f(pos[i].xyz, 0.0);
	let uv = vec2f(c.x * 0.5 + 0.5, 0.5 - c.y * 0.5);
	var h = pos[i].w;
	if (uv.x >= 0.0 && uv.x < 1.0 && uv.y >= 0.0 && uv.y < 1.0) {
		let dim = vec2f(textureDimensions(depth));
		let z = textureLoad(depth, vec2i(uv * dim), 0);
		if (z < 1.0) { h = max(h, (c.z - z) * U.q.x * U.q.z); }   // 深度が手前（＝高い）＝海抜 0 の点との差を m に（正射影＝深度は線形）・誇張を外す
	}
	S[i] = h;
}`,ym=`
struct MP { q0: vec4f, q1: vec4f, q2: vec4f };
@group(0) @binding(0) var<uniform> U: MP;
@group(0) @binding(1) var<storage, read> S: array<f32>;
@group(0) @binding(2) var<storage, read_write> vis: array<atomic<u32>>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u) {
	let N = i32(U.q0.x);
	let r = i32(g.x);
	if (r >= 4 * N) { return; }
	let fN = f32(N);
	var tx = 0.0; var ty = 0.0;
	if (r < N) { tx = f32(r) + 0.5; ty = 0.5; }
	else if (r < 2 * N) { tx = f32(r - N) + 0.5; ty = fN - 0.5; }
	else if (r < 3 * N) { tx = 0.5; ty = f32(r - 2 * N) + 0.5; }
	else { tx = fN - 0.5; ty = f32(r - 3 * N) + 0.5; }
	let ox = U.q0.y; let oy = U.q0.z; let rCells = U.q0.w;
	let cellX = U.q1.x; let cellY = U.q1.y; let dropK = U.q1.z;
	let oi = clamp(i32(oy), 0, N - 1) * N + clamp(i32(ox), 0, N - 1);
	let z0 = S[oi] + U.q1.w;
	let dx = tx - ox; let dy = ty - oy; let L = sqrt(dx * dx + dy * dy);
	if (L < 1e-6) { return; }
	let steps = i32(ceil(L * 2.0));
	let sx = dx / f32(steps); let sy = dy / f32(steps);
	var maxSlope = -1e30;
	for (var k = 1; k <= steps; k++) {
		let x = ox + sx * f32(k); let y = oy + sy * f32(k);
		let ix = i32(x); let iy = i32(y);
		if (ix < 0 || iy < 0 || ix >= N || iy >= N) { break; }
		let ex = (x - ox) * cellX; let ey = (y - oy) * cellY;
		let d = sqrt(ex * ex + ey * ey);
		let i = iy * N + ix;
		let dr = d * d * dropK;
		let s = S[i];
		let tSlope = (s + U.q2.x - dr - z0) / d;
		let seen = tSlope >= maxSlope;
		let gx = x - ox; let gy = y - oy;
		if (seen && sqrt(gx * gx + gy * gy) <= rCells) { atomicMax(&vis[i], 1u); }
		let sSlope = (s - dr - z0) / d;
		if (sSlope > maxSlope) { maxSlope = sSlope; }
	}
}`;function cd(s,p,z,L,O,E,F){const[ie,Se,te,N]=s,ce=Gd(),V=fs(),X=new Float32Array(p*z*4);for(let ye=0;ye<z;ye++){const l=N-(ye+.5)/z*(N-Se);for(let Ee=0;Ee<p;Ee++){const J=ie+(Ee+.5)/p*(te-ie),R=ye*p+Ee,D=L&&L[R]||0,A=ir(J,l),G=D*O+E/ce;let xe;if(V)xe=Td(J,l);else{const ke=Math.hypot(A[0],A[1],A[2])||1;xe=[A[0]/ke,A[1]/ke,A[2]/ke]}X[R*4]=A[0]+xe[0]*G-F[0],X[R*4+1]=A[1]+xe[1]*G-F[1],X[R*4+2]=A[2]+xe[2]*G-F[2],X[R*4+3]=D}}return X}function fd(s,p,z){const[L,O,E,F]=s,ie=Gd(),Se=[];for(const[te,N]of[[L,O],[E,O],[L,F],[E,F],[(L+E)/2,(O+F)/2]]){const ce=ir(te,N);for(const V of[p,z]){const X=1+V/ie;Se.push([ce[0]*X,ce[1]*X,ce[2]*X])}}return Se}const ud=s=>`
@group(0) @binding(0) var dep: ${s?"texture_depth_multisampled_2d":"texture_depth_2d"};
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
	let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
	return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	let dim = vec2i(textureDimensions(dep));
	let xy = vec2i(i32(pos.x), dim.y - 1 - i32(pos.y));
	let v = min(floor(textureLoad(dep, xy, 0) * 16777215.0 + 0.5), 16777215.0);   // min＝d=1 の丸め上がり（GL 版の注）
	let r = floor(v / 65536.0);
	let g = floor((v - r * 65536.0) / 256.0);
	let b = v - r * 65536.0 - g * 256.0;
	return vec4f(r, g, b, 255.0) / 255.0;
}`;function hm(s,p=!1){const z=p?s.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}):null,L=new OffscreenCanvas(1,1),O=L.getContext("webgpu");if(!O)throw new Error("depthout: webgpu context unavailable");O.configure({device:s,format:"rgba8unorm",alphaMode:"premultiplied",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_DST});let E=null;const F=new Map,ie=V=>{let X=F.get(V);if(!X){const ye=s.createShaderModule({code:p?go(ud(V)+`
@group(0) @binding(1) var<uniform> RK: vec4f;   // x＝2·ln2／logCoef（逆向きの浮動小数深度 → 対数深度の値へ直して詰める＝受け手の式は不変）
`,"dep","RK.x"):ud(V)});X=s.createRenderPipeline({label:"depthout",layout:"auto",vertex:{module:ye,entryPoint:"vs"},fragment:{module:ye,entryPoint:"fs",targets:[{format:"rgba8unorm"}]},primitive:{topology:"triangle-list"}}),F.set(V,X)}return X};let Se=null,te=null;function N(V){(!E||E.width!==V.w||E.height!==V.h)&&(E?.destroy(),E=s.createTexture({size:[V.w,V.h],format:"rgba8unorm",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC}));const X=V.samples>1,ye=ie(X);Se!==V.tex&&(te=s.createBindGroup({layout:ye.getBindGroupLayout(0),entries:[{binding:0,resource:V.tex.createView({aspect:"depth-only"})},...z?[{binding:1,resource:{buffer:z}}]:[]]}),Se=V.tex),z&&s.queue.writeBuffer(z,0,new Float32Array([2*Math.LN2/Math.max(V.logCoef||0,1e-9),0,0,0]));const l=s.createCommandEncoder(),Ee=l.beginRenderPass({colorAttachments:[{view:E.createView(),loadOp:"clear",clearValue:{r:1,g:1,b:1,a:1},storeOp:"store"}]});Ee.setPipeline(ye),Ee.setBindGroup(0,te),Ee.draw(3),Ee.end(),s.queue.submit([l.finish()]);const J=E,R=V.w,D=V.h;return{texture:J,bitmap(){(L.width!==R||L.height!==D)&&(L.width=R,L.height=D);const A=s.createCommandEncoder();return A.copyTextureToTexture({texture:J},{texture:O.getCurrentTexture()},[R,D]),s.queue.submit([A.finish()]),L.transferToImageBitmap()}}}function ce(){te=null,Se=null,F.clear(),E?.destroy(),E=null,z?.destroy();try{O.unconfigure()}catch{}}return{encode:N,dispose:ce,bytes:()=>(E?E.width*E.height*4:0)+L.width*L.height*4}}const dd=`
struct U { mvp: mat4x4f, clip: vec4f, color: vec4f, p: vec4f, rel0: vec4f, eye: vec4f };   // rel0＝原点−目・eye.w＝|目|²−1（double）
@group(0) @binding(0) var<uniform> u: U;
struct O { @builtin(position) pos: vec4f, @location(0) w: f32, @location(1) rel: vec3f };
@vertex fn vs(@location(0) a: vec3f) -> O {
	var o: O;
	var p = u.clip + u.mvp * vec4f(a, 0.0);
	o.w = p.w;
	o.rel = u.rel0.xyz + a;
	p.z = log1pS(max(p.w, 1e-30)) * 1.4426950 * u.p.x * 0.5 * p.w;   // 1.0+w の桁落ちを避ける（下の log1pS）
	o.pos = p;
	return o;
}
fn log1pS(w: f32) -> f32 { if (w < 0.1) { return w * (1.0 - w * (0.5 - w * (0.33333334 - w * (0.25 - w * (0.2 - w * (0.16666667 - w * 0.14285715)))))); } return log(1.0 + w); }
struct F { @location(0) c: vec4f, @builtin(frag_depth) d: f32 };
@fragment fn fs(i: O) -> F {
	var f: F;
	f.c = vec4f(u.color.rgb * u.color.a, u.color.a);
	f.d = clamp(log1pS(max(i.w, 1e-30)) * 1.4426950 * u.p.x * 0.5, 0.0, 1.0);
	return f;
}
// ①b 深度の無い平らな地面（単位球）：目から画素への線分（t＝0..1）が球に当たる最初の t＜1 ＝地面の向こう＝残す（gl/classify.ts と同じ）
@fragment fn fsg(i: O) -> F {
	let A = dot(i.rel, i.rel); let B = dot(u.eye.xyz, i.rel); let D = B * B - A * u.eye.w;
	if (u.eye.w <= 0.0 || D < 0.0) { discard; }
	let t = (-B - sqrt(D)) / A;
	if (t <= 0.0 || t >= 1.0) { discard; }
	var f: F;
	f.c = vec4f(0.0);
	f.d = clamp(log1pS(max(i.w, 1e-30)) * 1.4426950 * u.p.x * 0.5, 0.0, 1.0);
	return f;
}
`;function wm(s,p,z,L,O=!1){const E=new Map,F=s.createShaderModule({code:O?Aa(dd,"classify"):dd,label:"classify"}),ie=s.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{}}]}),Se=s.createPipelineLayout({bindGroupLayouts:[ie]}),te=new Map,N=(A,G="keep",xe="keep")=>({compare:A,failOp:"keep",depthFailOp:xe,passOp:G}),ce=A=>{const G=(xe,ke,se,Fe="fs")=>s.createRenderPipeline({label:"classify:"+se,layout:Se,vertex:{module:F,entryPoint:"vs",buffers:[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]}]},fragment:{module:F,entryPoint:Fe,targets:[ke?{format:p,blend:L}:{format:p,writeMask:0}]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:{format:z,depthWriteEnabled:!1,depthCompare:"always",stencilReadMask:255,stencilWriteMask:127,...xe},multisample:{count:A}});return{stencil:G({depthCompare:O?"greater":"less",stencilFront:N("always","keep","decrement-wrap"),stencilBack:N("always","keep","increment-wrap")},!1,"stencil"),ground:G({depthCompare:O?"greater":"less",stencilFront:N("always","decrement-wrap"),stencilBack:N("always","increment-wrap")},!1,"ground","fsg"),occ:G({stencilFront:N("equal","replace"),stencilBack:N("equal","replace"),stencilReadMask:128},!1,"occ"),cover:G({stencilFront:N("not-equal","zero"),stencilBack:N("not-equal","zero"),stencilReadMask:127},!0,"cover"),cover3d:G({stencilFront:N("less","zero"),stencilBack:N("less","zero")},!0,"cover3d"),zero:G({stencilFront:N("always","zero"),stencilBack:N("always","zero")},!1,"zero")}},V=A=>{let G=te.get(A);return G||(G=ce(A),te.set(A,G)),G},X=(A,G)=>{const xe=s.createBuffer({size:Math.max(16,Math.ceil(A.byteLength/4)*4),usage:G|GPUBufferUsage.COPY_DST});return s.queue.writeBuffer(xe,0,A.buffer,A.byteOffset,A.byteLength),xe},ye=A=>{A.vbo.destroy(),A.ibo.destroy(),A.ubo.destroy()};function l(A,G){const xe=E.get(A);if(xe&&(ye(xe),E.delete(A)),!G||!G.pos?.length||!G.idx?.length)return;const ke=s.createBuffer({size:144,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});E.set(A,{vbo:X(G.pos,GPUBufferUsage.VERTEX),ibo:X(G.idx,GPUBufferUsage.INDEX),ubo:ke,bg:s.createBindGroup({layout:ie,entries:[{binding:0,resource:{buffer:ke}}]}),count:G.idx.length,origin:Array.from(G.origin).slice(0,3),color:Array.from(G.color).slice(0,4),type:G.type??0})}function Ee(A,G){const xe=E.get(A);!xe||!G||(G.color&&(xe.color=Array.from(G.color).slice(0,4)),G.type!=null&&(xe.type=G.type))}const J=new Float32Array(36);function R(A,G,xe,ke,se,Fe=0,je=!1){if(!E.size)return;const Je=V(G);for(const T of E.values()){if(!(T.color[3]>0))continue;J.set(xe,0);const De=Gv(T.origin,Fe),ee=fo(xe,[De[0],De[1],De[2],1]);J[16]=ee[0],J[17]=ee[1],J[18]=ee[2],J[19]=ee[3],J[20]=T.color[0],J[21]=T.color[1],J[22]=T.color[2],J[23]=T.color[3],J[24]=ke,J[28]=De[0]-se[0],J[29]=De[1]-se[1],J[30]=De[2]-se[2];const lt=Math.hypot(se[0],se[1],se[2]);J[32]=se[0],J[33]=se[1],J[34]=se[2],J[35]=(lt-1)*(lt+1),s.queue.writeBuffer(T.ubo,0,J.buffer,0,144),A.setBindGroup(0,T.bg),A.setVertexBuffer(0,T.vbo),A.setIndexBuffer(T.ibo,"uint32"),A.setPipeline(Je.stencil),A.setStencilReference(0),A.drawIndexed(T.count),je&&T.type!==2&&(A.setPipeline(Je.ground),A.drawIndexed(T.count)),T.type===1&&(A.setPipeline(Je.occ),A.setStencilReference(128),A.drawIndexed(T.count)),T.type===2?(A.setPipeline(Je.cover3d),A.setStencilReference(128),A.drawIndexed(T.count),A.setPipeline(Je.zero),A.drawIndexed(T.count)):(A.setPipeline(Je.cover),A.setStencilReference(0),A.drawIndexed(T.count))}}function D(){for(const A of E.values())ye(A);E.clear(),te.clear()}return{set:l,style:Ee,draw:R,dispose:D,get size(){return E.size}}}const Pm="fn encW(w: f32) -> vec2f { let g = clamp(log2(1.0 + w * 1.0e5) / 25.0, 0.0, 1.0); let hi = floor(g * 255.0); return vec2f(hi, floor((g * 255.0 - hi) * 255.0)) / 255.0; }",Od="fn decW(gb: vec2f) -> f32 { let g = (gb.x * 255.0 + gb.y) / 255.0; return (exp2(g * 25.0) - 1.0) * 1.0e-5; }",Dd=`@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
	let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
	return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}`,kd=s=>`
struct AoP { rF: vec4f, rX: vec4f, rY: vec4f, eye: vec4f, p: vec4f, size: vec4f };
// rF/rX/rY.xyz＝視線 v(ndc)＝rF＋ndc.x·rX＋ndc.y·rY（clip w が 1 の長さ＝P_rel＝w·v）・rF.w＝焦点距離（AO 面の px）・rX.w＝|eye|²−1・rY.w＝2·ln2／logCoef
// eye.xyz＝目（β 単位球）・p=(0, 半径の係数, 強さ, 接平面の sin の下駄)・size=(W,H,1/W,1/H)（AO 面）
@group(0) @binding(0) var<uniform> A: AoP;
@group(0) @binding(1) var dep: ${s?"texture_depth_multisampled_2d":"texture_depth_2d"};
const M_PER_R: f32 = 1.5696e-7;   // 1m／地球半径
fn expm1s(x: f32) -> f32 {   // exp(x)−1 を 0 の近くでも桁落ちなしに（x＜0.1＝7 次の級数・誤差 1e-11 相対）
	if (x < 0.1) { return x * (1.0 + x * (0.5 + x * (0.16666667 + x * (0.041666668 + x * (0.008333334 + x * 0.0013888889))))); }
	return exp(x) - 1.0;
}
fn linW(z: f32) -> f32 { return expm1s(z * A.rY.w); }   // 対数深度（wgsl.js logDepthZ：z＝logCoef/2·log2(1+w)）の逆＝clip w（目からの奥行き）
${Pm}
${Od}
fn posAt(q: vec2i) -> vec4f {   // 本体の画素 q → xyz＝目からの相対位置・w＝clip w（空は w<0）。深度は sample 0・視線は同じ画素の中心
	let dim = vec2i(textureDimensions(dep));
	let z = textureLoad(dep, q, 0);
	let uv = (vec2f(q) + 0.5) / vec2f(dim);
	let v = A.rF.xyz + (uv.x * 2.0 - 1.0) * A.rX.xyz + (1.0 - uv.y * 2.0) * A.rY.xyz;
	if (z >= 1.0) {   // 深度が無い＝球の床（GLOBE パスは深度を書かない）か空。視線と単位球の交点で床を復元（地形がある所は地形の深度が来る）
		let a = dot(v, v); let b = dot(A.eye.xyz, v); let c = A.rX.w;
		let h = b * b - a * c;
		if (h < 0.0 || b >= 0.0 || c <= 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }   // 当たらない・目が球の中（地中）＝空扱い
		let s = c / (-b + sqrt(h));   // 手前の根（打ち消しの無い形）＝そのまま clip w
		return vec4f(v * s, s);
	}
	let w = linW(z);
	return vec4f(v * w, w);
}
fn posRel(xy: vec2i) -> vec4f {   // AO 面の texel → 本体の 2×2 の左上の画素
	return posAt(clamp(xy * 2, vec2i(0), vec2i(textureDimensions(dep)) - vec2i(1)));
}
${Dd}`,Sm=s=>`
${kd(s)}
// 4×4 の Bayer＝隣り合う画素ほど離れた番号＝どの 4×4 の窓にも 16 通りが 1 つずつ
const B4 = array<u32, 16>(0u, 8u, 2u, 10u, 12u, 4u, 14u, 6u, 3u, 11u, 1u, 9u, 15u, 7u, 13u, 5u);
// 地平線型（HBAO）：画面上の 8 方向（4×4 の周期で回す）× 4 歩（同じ周期でジッタ）で最大仰角（接平面からの sin）を取り、距離で減衰。
// 半球サンプル型は壁の手前 6m で遮蔽が 1〜2 割にしかならず足元が出ない（机上シミュレーション 2026-09-26）＝壁の方向は仰角 80° 超＝ほぼ全遮蔽になる地平線型へ。
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	let xy = vec2i(pos.xy);
	let P = posRel(xy);
	if (P.w < 0.0) { return vec4f(1.0, 1.0, 1.0, 1.0); }
	// 法線＝隣の texel との差（手前側の差を採る＝縁で反対側へ跳ばない）
	let Px1 = posRel(xy + vec2i(1, 0)); let Px0 = posRel(xy - vec2i(1, 0));
	let Py1 = posRel(xy + vec2i(0, 1)); let Py0 = posRel(xy - vec2i(0, 1));
	let dx = select(P.xyz - Px0.xyz, Px1.xyz - P.xyz, abs(Px1.w - P.w) < abs(Px0.w - P.w) || Px0.w < 0.0);
	let dy = select(P.xyz - Py0.xyz, Py1.xyz - P.xyz, abs(Py1.w - P.w) < abs(Py0.w - P.w) || Py0.w < 0.0);
	var n = cross(dx, dy);
	if (dot(n, n) < 1e-30) { return vec4f(1.0, encW(P.w), 1.0); }
	n = normalize(n);
	if (dot(n, P.xyz) > 0.0) { n = -n; }   // 視線に向ける
	// 半径＝視距離の 10%（20m〜400m）・画面上の半径（AO 面の px・4〜48）
	let radius = clamp(P.w * A.p.y, 20.0 * M_PER_R, 400.0 * M_PER_R);
	let rpx = clamp(radius / P.w * A.rF.w, 4.0, 48.0);
	let biasS = A.p.w;   // 接平面からの sin の下駄（自己遮蔽・平面の縞を切る）
	// 回しとジッタ＝4×4 の周期（16 通り）。回しは π/4 を 16 等分・ジッタは同じ番号の別の並び（×7＋5 は 16 の置換）＝ぼかしが 1 周ずつ足して消す。
	// p.x＝模様の位相（横へ texel ずらす・検定の口＝位相を変えても AO が変わらない＝動いても模様が泳がない）
	let r = B4[u32((xy.y & 3) * 4 + ((xy.x + i32(A.p.x)) & 3))];
	let ang0 = (f32(r) + 0.5) * (0.7853982 / 16.0);
	let jit = (f32((r * 7u + 5u) & 15u) + 0.5) / 16.0;
	let fxy = vec2f(xy);
	let dim = vec2i(A.size.xy);
	var occ = 0.0;
	for (var k = 0; k < 8; k++) {
		let a = ang0 + f32(k) * 0.7853982;
		let dv = vec2f(cos(a), sin(a));
		var hmax = 0.0;
		for (var s = 0; s < 4; s++) {
			let q = clamp(vec2i(fxy + 0.5 + dv * (rpx * (f32(s) + 0.3 + 0.7 * jit) / 4.0)), vec2i(0), dim - vec2i(1));
			let Q = posRel(q);
			if (Q.w < 0.0) { continue; }
			let D = Q.xyz - P.xyz; let l = length(D);
			if (l < 1e-12 || l > radius) { continue; }
			let se = dot(D, n) / l;                      // 接平面からの仰角の sin
			let fall = 1.0 - (l * l) / (4.0 * radius * radius);   // 遠い遮蔽は弱く（R で 0.75＝壁の最良の地平線は R 付近に来るので 0 にしない）
			hmax = max(hmax, se * fall);
		}
		occ += max(hmax - biasS, 0.0) / (1.0 - biasS);
	}
	let ao = 1.0 - A.p.z * occ / 8.0;
	return vec4f(clamp(ao, 0.0, 1.0), encW(P.w), 1.0);
}`,pd=s=>`
@group(0) @binding(0) var aoT: texture_2d<f32>;   // R=AO・GB=深度（AO パスが同梱）
${Od}
const BW = array<f32, 7>(0.5, 2.0, 3.5, 4.0, 3.5, 2.0, 0.5);
${Dd}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	let xy = vec2i(pos.xy);
	let dim = vec2i(textureDimensions(aoT));
	let c0 = textureLoad(aoT, xy, 0);
	let w0 = decW(c0.gb); let tol = max(w0 * 0.05, 1.0e-6);
	var s = 0.0; var wsum = 0.0;
	for (var i = -3; i <= 3; i++) {
		let q = clamp(xy + vec2i(${s[0]}, ${s[1]}) * i, vec2i(0), dim - vec2i(1));
		let cq = textureLoad(aoT, q, 0);
		let wq = BW[i + 3] * select(0.0, 1.0, abs(decW(cq.gb) - w0) < tol);
		s += cq.r * wq; wsum += wq;
	}
	return vec4f(select(c0.r, s / wsum, wsum > 0.0), c0.gb, 1.0);
}`,Bm=s=>`
${kd(s)}
@group(0) @binding(2) var aoT: texture_2d<f32>;
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	let P = posAt(vec2i(pos.xy));
	if (P.w < 0.0) { return vec4f(1.0); }   // 空
	let dimA = vec2i(textureDimensions(aoT));
	let s = (pos.xy - 0.5) * 0.5;   // AO 面の texel 番号の座標（texel i の中心＝i）
	let i0 = vec2i(floor(s)); let f = fract(s);
	var acc = 0.0; var wsum = 0.0; var best = 1.0; var bestD = 1e30;
	for (var k = 0; k < 4; k++) {
		let o = vec2i(k & 1, k >> 1);
		let c = textureLoad(aoT, clamp(i0 + o, vec2i(0), dimA - vec2i(1)), 0);
		let dw = abs(decW(c.gb) - P.w);
		let bw = select(1.0 - f.x, f.x, o.x == 1) * select(1.0 - f.y, f.y, o.y == 1);
		let wk = bw * select(0.0, 1.0, dw < P.w * 0.05);
		acc += c.r * wk; wsum += wk;
		if (dw < bestD) { bestD = dw; best = c.r; }
	}
	let a = select(best, acc / wsum, wsum > 1e-4);
	return vec4f(a, a, a, 1.0);
}`;function Fm(s,p,z=!1){const L=GPUShaderStage.FRAGMENT,O=se=>s.createBindGroupLayout({entries:[{binding:0,visibility:L,buffer:{}},{binding:1,visibility:L,texture:{sampleType:"depth",multisampled:se}}]}),E=se=>s.createBindGroupLayout({entries:[{binding:0,visibility:L,buffer:{}},{binding:1,visibility:L,texture:{sampleType:"depth",multisampled:se}},{binding:2,visibility:L,texture:{sampleType:"unfilterable-float"}}]}),F=s.createBindGroupLayout({entries:[{binding:0,visibility:L,texture:{sampleType:"unfilterable-float"}}]}),ie=new Map,Se=se=>{let Fe=ie.get(se);return Fe||(Fe={ao:O(se),comp:E(se)},ie.set(se,Fe)),Fe},te=new Map,N=(se,Fe,je,Je=1)=>{const T=s.createShaderModule({code:z?go(se,"dep","A.rY.w"):se});return s.createRenderPipeline({label:"ao",layout:s.createPipelineLayout({bindGroupLayouts:[Fe]}),vertex:{module:T,entryPoint:"vs"},fragment:{module:T,entryPoint:"fs",targets:je},primitive:{topology:"triangle-list"},multisample:{count:Je}})},ce=(se,Fe)=>{let je=te.get(se);return je||(je=Fe(),te.set(se,je)),je},V=[{format:"rgba8unorm"}],X=[{format:p,blend:{color:{srcFactor:"zero",dstFactor:"src",operation:"add"},alpha:{srcFactor:"zero",dstFactor:"one",operation:"add"}}}],ye=s.createBuffer({size:96,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),l=new Float32Array(24);let Ee=null,J=null,R=0,D=0,A=null;function G(se,Fe){const je=Math.max(1,se>>1),Je=Math.max(1,Fe>>1);Ee&&R===je&&D===Je||(Ee?.destroy(),J?.destroy(),Ee=s.createTexture({size:[je,Je],format:"rgba8unorm",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),J=s.createTexture({size:[je,Je],format:"rgba8unorm",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),R=je,D=Je,A=null)}function xe(se,Fe){G(Fe.W,Fe.H);const je=Fe.samples>1,Je=Se(je),T=ce(je?"ms":"ss",()=>N(Sm(je),Je.ao,V)),De=ce("blurH",()=>N(pd([1,0]),F,V)),ee=ce("blurV",()=>N(pd([0,1]),F,V)),lt=ce("comp"+Fe.samples,()=>N(Bm(je),Je.comp,X,Fe.samples));if(A?.dep!==Fe.depthTex){const Ie=Fe.depthTex.createView({aspect:"depth-only"}),et={buffer:ye};A={dep:Fe.depthTex,ao:s.createBindGroup({layout:Je.ao,entries:[{binding:0,resource:et},{binding:1,resource:Ie}]}),blurH:s.createBindGroup({layout:F,entries:[{binding:0,resource:Ee.createView()}]}),blurV:s.createBindGroup({layout:F,entries:[{binding:0,resource:J.createView()}]}),comp:s.createBindGroup({layout:Je.comp,entries:[{binding:0,resource:et},{binding:1,resource:Ie},{binding:2,resource:Ee.createView()}]})}}const Qe=Da(Fe.mvp,Fe.invMvp),it=Fe.eye,fe=l;fe.set(Qe.F,0),fe[3]=Fe.focal/2,fe.set(Qe.X,4),fe[7]=it[0]*it[0]+it[1]*it[1]+it[2]*it[2]-1,fe.set(Qe.Y,8),fe[11]=2*Math.LN2/Fe.logCoef,fe[12]=it[0],fe[13]=it[1],fe[14]=it[2],fe[15]=0,fe[16]=Fe.phase|0,fe[17]=Fe.radiusK,fe[18]=Fe.strength,fe[19]=Fe.biasSin,fe[20]=R,fe[21]=D,fe[22]=1/R,fe[23]=1/D,s.queue.writeBuffer(ye,0,fe);const ae=(Ie,et,$,_=!0)=>{const H=se.beginRenderPass({colorAttachments:[{view:Ie,loadOp:_?"clear":"load",clearValue:{r:1,g:1,b:1,a:1},storeOp:"store"}]});H.setPipeline(et),H.setBindGroup(0,$),H.draw(3),H.end()};ae(Ee.createView(),T,A.ao),ae(J.createView(),De,A.blurH),ae(Ee.createView(),ee,A.blurV),ae(Fe.colorView,lt,A.comp,!1)}function ke(){Ee?.destroy(),J?.destroy(),Ee=J=null,A=null,ye.destroy(),te.clear()}return{encode:xe,dispose:ke,bytes:()=>R*D*8}}const yl=1/6371e3,Gm=3072,Id=`
fn fxHash(p: vec3i) -> f32 {
	var h = (u32(p.x) * 73856093u) ^ (u32(p.y) * 19349663u) ^ (u32(p.z) * 83492791u);
	h = (h ^ (h >> 13u)) * 1274126177u;
	h = h ^ (h >> 16u);
	return f32(h & 0xffffu) / 65535.0;
}
fn fxWrap(p: vec3i, n: i32) -> vec3i { return ((p % vec3i(n)) + vec3i(n)) % vec3i(n); }
fn fxNoise(x: vec3f, n: i32) -> f32 {
	let i = floor(x); let f = x - i; let u = f * f * (3.0 - 2.0 * f);
	let b = vec3i(i);
	let a000 = fxHash(fxWrap(b, n)); let a100 = fxHash(fxWrap(b + vec3i(1, 0, 0), n));
	let a010 = fxHash(fxWrap(b + vec3i(0, 1, 0), n)); let a110 = fxHash(fxWrap(b + vec3i(1, 1, 0), n));
	let a001 = fxHash(fxWrap(b + vec3i(0, 0, 1), n)); let a101 = fxHash(fxWrap(b + vec3i(1, 0, 1), n));
	let a011 = fxHash(fxWrap(b + vec3i(0, 1, 1), n)); let a111 = fxHash(fxWrap(b + vec3i(1, 1, 1), n));
	return mix(mix(mix(a000, a100, u.x), mix(a010, a110, u.x), u.y), mix(mix(a001, a101, u.x), mix(a011, a111, u.x), u.y), u.z);
}
// 水たまり（0..1）＝6 m と 3 m の雑音の和を閾で切る
fn fxPuddle(m: vec3f) -> f32 {
	let v = fxNoise(m / 6.0, 512) * 0.65 + fxNoise(m / 3.0 + vec3f(7.0, 3.0, 1.0), 1024) * 0.35;
	return smoothstep(0.48, 0.62, v);
}
// 水たまりの斑を遠くで均す（画素より細かい斑はちらつく＝150 m より先は平均 0.5 へ）。w＝視距離（R）
fn fxPuddleFar(m: vec3f, w: f32) -> f32 { return mix(0.5, fxPuddle(m), clamp(150.0 * ${yl.toExponential(6)} / max(w, 1e-12), 0.0, 1.0)); }
// 雨の波紋（接平面の 2 成分・−0.5..0.5）＝0.75 m の雑音を時間で流す
fn fxRipple(m: vec3f, t: f32) -> vec2f {
	let z = vec3f(0.0, 0.0, t * 1.7);
	return vec2f(fxNoise(m / 0.75 + z, 4096), fxNoise(m / 0.75 + vec3f(11.0, 5.0, 3.0) + z, 4096)) - 0.5;
}`,Cf=`@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
	let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
	return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}`,gs=s=>`
struct FxP { rF: vec4f, rX: vec4f, rY: vec4f, i0: vec4f, i1: vec4f, i2: vec4f, eye: vec4f, sun: vec4f, sunS: vec4f, cs: vec4f, fog: vec4f, fogC: vec4f, ray: vec4f, rain: vec4f, toon: vec4f, ex: vec4f, ny: vec4f, an: vec4f, size: vec4f, on: vec4f, on2: vec4f };
// rF/rX/rY.xyz＝視線 v(ndc)＝rF＋ndc.x·rX＋ndc.y·rY（clip w が 1 の長さ）・rX.w＝|eye|²−1・rY.w＝2·ln2／logCoef
// i0/i1/i2＝[rF rX rY] の逆の行・eye＝(目 xyz, 目の高度 R)・sun＝(太陽 xyz, 目の所の昼の度合い)・sunS＝(画面の太陽 ndc xy, 前にあるか, 光芒の太陽の高さの重み)
// cs＝接触影 (強さ, 長さ（視距離の割合）, 厚み（視距離の割合）, 歩数)・fog＝(濃さ／R, 高さの尺 R, 底 R, 太陽の散乱)・fogC＝(霧の色, 異方性 g)
// ray＝光芒 (強さ, 減衰, 長さ, 歩数)・rain＝(濡れ＝強さ×濡れ, 暗さ, 時刻 s, 筋＝筋×強さ)・toon＝(段数, 線の濃さ, 線の閾, 彩度)
// ex/ny＝目の所の東・北（β）・an＝目−錨（β）・size＝(W, H, 1/W, 1/H)・on＝(接触影, 霧, 光芒, 雨)・on2＝(イラスト, dpr, 線の消える距離 R, 積み上げの番目)
@group(0) @binding(0) var<uniform> U: FxP;
@group(0) @binding(1) var fxDep: ${s?"texture_depth_multisampled_2d":"texture_depth_2d"};
const FX_M: f32 = ${yl.toExponential(6)};
fn fxExpm1(x: f32) -> f32 {
	if (x < 0.1) { return x * (1.0 + x * (0.5 + x * (0.16666667 + x * (0.041666668 + x * (0.008333334 + x * 0.0013888889))))); }
	return exp(x) - 1.0;
}
fn fxClampQ(q: vec2i) -> vec2i { return clamp(q, vec2i(0), vec2i(U.size.xy) - vec2i(1)); }
fn fxRay(q: vec2i) -> vec3f {
	let uv = (vec2f(q) + 0.5) * U.size.zw;
	return U.rF.xyz + (uv.x * 2.0 - 1.0) * U.rX.xyz + (1.0 - uv.y * 2.0) * U.rY.xyz;
}
// 本体の画素 q → xyz＝目からの相対位置・w＝clip w（空は w<0）。深度の無い画素は球の床
fn fxPos(q0: vec2i) -> vec4f {
	let q = fxClampQ(q0);
	let z = textureLoad(fxDep, q, 0);
	let v = fxRay(q);
	if (z >= 1.0) {
		let a = dot(v, v); let b = dot(U.eye.xyz, v); let c = U.rX.w;
		let h = b * b - a * c;
		if (h < 0.0 || b >= 0.0 || c <= 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
		let s = c / (-b + sqrt(h));
		return vec4f(v * s, s);
	}
	let w = fxExpm1(z * U.rY.w);
	return vec4f(v * w, w);
}
fn fxProj(Q: vec3f) -> vec3f {
	let a = vec3f(dot(U.i0.xyz, Q), dot(U.i1.xyz, Q), dot(U.i2.xyz, Q));
	if (a.x <= 0.0) { return vec3f(-1.0, 0.0, 0.0); }
	return vec3f(a.x, a.yz / a.x);
}
fn fxPix(ndc: vec2f) -> vec2i { return vec2i(vec2f(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5) * U.size.xy); }
fn fxUp(Pc: vec4f) -> vec3f { return normalize(U.eye.xyz + Pc.xyz); }
// 画素の高度（R）＝|E＋P|−1 を桁落ち無しで
fn fxAlt(Pc: vec4f) -> f32 { return (2.0 * dot(U.eye.xyz, Pc.xyz) + dot(Pc.xyz, Pc.xyz) + U.rX.w) / (length(U.eye.xyz + Pc.xyz) + 1.0); }
// 法線＝隣の画素との差（奥行きの揃う側）。差は視距離で割って f32 の小さい数の積を避ける。球の床は上向き。0 ベクトル＝決まらない
fn fxNormal(q: vec2i, Pc: vec4f) -> vec3f {
	if (textureLoad(fxDep, fxClampQ(q), 0) >= 1.0) { return fxUp(Pc); }
	let Px1 = fxPos(q + vec2i(1, 0)); let Px0 = fxPos(q - vec2i(1, 0));
	let Py1 = fxPos(q + vec2i(0, 1)); let Py0 = fxPos(q - vec2i(0, 1));
	let dx = select(Pc.xyz - Px0.xyz, Px1.xyz - Pc.xyz, abs(Px1.w - Pc.w) < abs(Px0.w - Pc.w) || Px0.w < 0.0);
	let dy = select(Pc.xyz - Py0.xyz, Py1.xyz - Pc.xyz, abs(Py1.w - Pc.w) < abs(Py0.w - Pc.w) || Py0.w < 0.0);
	let cn = cross(dx / Pc.w, dy / Pc.w);
	if (dot(cn, cn) < 1e-24) { return vec3f(0.0); }
	var n = normalize(cn);
	if (dot(n, Pc.xyz) > 0.0) { n = -n; }
	return n;
}
fn fxIGN(p0: vec2f) -> f32 { let p = p0 + U.on2.w * 5.588238; return fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715)))); }   // on2.w＝静止の積み上げの番目（毎フレームずらす）
${Id}
${Cf}`,Tm=s=>gs(s)+`
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	let q = vec2i(pos.xy) * 2;
	let Pc = fxPos(q);
	if (Pc.w < 0.0) { return vec4f(1.0, -1.0, 0.0, 0.0); }
	let L = U.sun.xyz;
	let n = fxNormal(q, Pc);
	let up = fxUp(Pc);
	if (dot(n, n) < 0.5 || dot(up, L) < 0.0 || dot(n, L) <= 0.02) { return vec4f(1.0, Pc.w, 0.0, 0.0); }   // 夜・太陽に背を向けた面（照明が既に暗い）は触らない
	let len = Pc.w * U.cs.y;
	let O = Pc.xyz + n * (Pc.w * 1.0e-3);
	let thick = Pc.w * U.cs.z;
	let N = i32(U.cs.w);
	let jit = fxIGN(pos.xy);
	var occ = 0.0;
	for (var i = 0; i < N; i++) {
		let s = (f32(i) + jit) / f32(N);
		let t = len * s * s;
		let a = fxProj(O + L * t);
		if (a.x <= 0.0 || abs(a.y) > 1.0 || abs(a.z) > 1.0) { break; }
		let px = fxPix(a.yz);
		let dq = vec2f(px - q);
		if (dot(dq, dq) < 9.0) { continue; }   // 出発の 3 px の内＝自分の面（画素の量子化）
		let S = fxPos(px);
		if (S.w > 0.0 && a.x > S.w && a.x - S.w < thick + t * 0.05) { occ = 1.0 - smoothstep(0.55, 1.0, s); break; }
	}
	let edge = 1.0 - smoothstep(0.9, 1.0, max(abs(f32(q.x) * U.size.z * 2.0 - 1.0), abs(f32(q.y) * U.size.w * 2.0 - 1.0)));
	return vec4f(1.0 - U.cs.x * occ * edge, Pc.w, 0.0, 0.0);
}`,_m=s=>gs(s)+`
@group(0) @binding(2) var csT: texture_2d<f32>;
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	let q = vec2i(pos.xy);
	let Pc = fxPos(q);
	if (Pc.w < 0.0) { return vec4f(1.0); }
	var k = 1.0;
	if (U.on.x > 0.5) {
		let hp = pos.xy * 0.5 - 0.5;
		let b = vec2i(floor(hp)); let f = hp - floor(hp);
		let dim = vec2i(textureDimensions(csT)) - vec2i(1);
		var sv = 0.0; var sw = 0.0; var best = 1.0; var bestD = 1e30;
		for (var j = 0; j < 4; j++) {
			let o = vec2i(j & 1, j >> 1u);
			let c = textureLoad(csT, clamp(b + o, vec2i(0), dim), 0);
			let bw = select(1.0 - f.x, f.x, o.x == 1) * select(1.0 - f.y, f.y, o.y == 1);
			let dd = abs(c.y - Pc.w) / Pc.w;
			if (c.y > 0.0 && dd < bestD) { bestD = dd; best = c.x; }
			let dw = select(0.0, 1.0, c.y > 0.0 && dd < 0.03);
			sv += c.x * bw * dw; sw += bw * dw;
		}
		k = select(best, sv / sw, sw > 1e-3);
	}
	if (U.on.w > 0.5) {   // 雨の濡れ＝上を向いた面を暗く（水たまりはもっと）
		let n = fxNormal(q, Pc);
		let nUp = dot(n, fxUp(Pc));
		let m = (Pc.xyz + U.an.xyz) / FX_M;
		let wet = U.rain.x * smoothstep(0.75, 0.95, nUp) * (0.8 + 0.2 * fxPuddleFar(m, Pc.w));
		k *= 1.0 - U.rain.y * wet;
	}
	return vec4f(k, k, k, 1.0);
}`,zm=s=>gs(s)+`
fn fxH1(x: f32) -> f32 { return fract(sin(x * 127.1) * 43758.5453); }
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	let q = vec2i(pos.xy);
	let Pc = fxPos(q);
	let vn = normalize(fxRay(q));
	var fc = vec3f(0.0); var fa = 0.0;
	if (U.on.y > 0.5) {
		let H = U.fog.y; let base = U.fog.z;
		let h0 = max(U.eye.w - base, 0.0);
		let e0 = exp(-h0 / H);
		var od = 0.0;
		if (Pc.w < 0.0) {   // 空＝上へ抜ける光線の積分（d·H·e0／sinθ）。水平に近いほど濃い＝地平線で地面の霧と繋がる
			let s = dot(vn, normalize(U.eye.xyz));
			od = U.fog.x * H * e0 / max(s, 0.002);
		} else {
			let Lm = length(Pc.xyz);
			let h1 = max(fxAlt(Pc) - base, 0.0);
			let k = (h1 - h0) / H;
			od = select(U.fog.x * Lm * e0 * (1.0 - exp(-k)) / k, U.fog.x * Lm * e0 * (1.0 - 0.5 * k), abs(k) < 1e-3);
		}
		fa = 1.0 - exp(-max(od, 0.0));
		let g = U.fogC.w;
		let ct = dot(vn, U.sun.xyz);
		let hg = 0.04 * (1.0 - g * g) / pow(max(1.0 + g * g - 2.0 * g * ct, 1e-4), 1.5);
		let day = U.sun.w;
		let sunC = mix(vec3f(1.0, 0.62, 0.38), vec3f(1.0, 0.94, 0.84), day);
		fc = min(U.fogC.rgb * (0.2 + 0.8 * day) + sunC * (U.fog.w * hg * smoothstep(0.0, 0.15, day + 0.05)), vec3f(1.2)) * fa;
	}
	if (U.on.w > 0.5 && U.rain.w > 0.0) {   // 雨の筋＝奥行き 3 層（6/18/50 m）。手前に物がある層は描かない
		let uv = pos.xy * U.size.zw;
		let asp = U.size.x * U.size.w;
		var sa = 0.0;
		for (var l = 0; l < 3; l++) {
			let dM = select(select(50.0, 18.0, l == 1), 6.0, l == 0);
			if (Pc.w > 0.0 && Pc.w < dM * FX_M) { continue; }
			let sc = select(select(0.35, 0.6, l == 1), 1.0, l == 0);
			let p = vec2f((uv.x * asp + uv.y * 0.12) * 70.0 / sc, uv.y * 3.0 / sc + U.rain.z * (2.2 / sc));
			let col = floor(p.x) + f32(l) * 101.0;
			let h = fxH1(col); let h2 = fxH1(col + 37.0);
			let y = fract(p.y + h * 7.0);
			let st = smoothstep(0.0, 0.04, y) * (1.0 - smoothstep(0.04, 0.3, y)) * step(0.55, h2) * (1.0 - smoothstep(0.05, 0.2, abs(p.x - floor(p.x) - 0.5)));
			sa = max(sa, st * (0.45 + 0.55 * sc));
		}
		sa = clamp(sa * U.rain.w * 0.35, 0.0, 1.0);
		fc = vec3f(0.78, 0.82, 0.88) * sa + fc * (1.0 - sa);
		fa = sa + fa * (1.0 - sa);
	}
	return vec4f(fc, fa);
}`,Mm=s=>gs(s)+`
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	if (U.sunS.z < 0.5) { return vec4f(0.0); }
	let uv = (pos.xy * 2.0 + 1.0) * U.size.zw;
	let sUV = vec2f(U.sunS.x * 0.5 + 0.5, 0.5 - U.sunS.y * 0.5);
	let N = i32(U.ray.w);
	let dlt = (sUV - uv) * (U.ray.z / f32(N));
	var p = uv + dlt * fxIGN(pos.xy);
	var ill = 1.0; var acc = 0.0;
	for (var i = 0; i < N; i++) {
		p += dlt;
		if (all(p >= vec2f(0.0)) && all(p <= vec2f(1.0))) {
			if (fxPos(vec2i(p * U.size.xy)).w < 0.0) { acc += ill; }
		}
		ill *= U.ray.y;
	}
	acc /= f32(N);
	let d = length((uv - sUV) * vec2f(U.size.x * U.size.w, 1.0));
	let w = exp(-d * 1.6);
	let c = mix(vec3f(1.0, 0.62, 0.36), vec3f(1.0, 0.93, 0.8), U.sun.w) * (U.ray.x * acc * w * U.sunS.w);
	return vec4f(c, 0.0);
}`,Em=`
@group(0) @binding(2) var rT: texture_2d<f32>;
@group(0) @binding(3) var rS: sampler;
@group(0) @binding(4) var<uniform> CP: vec4f;
${Cf}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	return vec4f(textureSampleLevel(rT, rS, pos.xy * CP.xy, 0.0).rgb, 0.0);
}`,Cm=`
@group(0) @binding(0) var hT: texture_2d<f32>;
${Cf}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f { return vec4f(textureLoad(hT, vec2i(pos.xy), 0).rgb, 1.0); }`,Um=s=>gs(s)+`
@group(0) @binding(2) var colT: texture_2d<f32>;
fn fxIz(q: vec2i) -> f32 { let P = fxPos(q); return select(1.0 / P.w, 0.0, P.w < 0.0); }
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	let q = vec2i(pos.xy);
	let c = textureLoad(colT, fxClampQ(q), 0).rgb;
	let LW = vec3f(0.2126, 0.7152, 0.0722);
	let l = dot(c, LW);
	let x = l * U.toon.x;
	let fl = floor(x);
	let lq = (fl + smoothstep(0.42, 0.58, x - fl)) / U.toon.x;
	var col = c * (max(lq, 0.02) / max(l, 0.02));
	col = clamp(mix(vec3f(dot(col, LW)), col, U.toon.w), vec3f(0.0), vec3f(1.0));
	let Pc = fxPos(q);
	if (Pc.w > 0.0 && U.toon.y > 0.0) {
		let st = max(1, i32(round(U.on2.y)));
		let iz = 1.0 / Pc.w;
		let izl = fxIz(q - vec2i(st, 0)); let izr = fxIz(q + vec2i(st, 0));
		let izu = fxIz(q - vec2i(0, st)); let izd = fxIz(q + vec2i(0, st));
		let d2 = max(abs(izl + izr - 2.0 * iz), abs(izu + izd - 2.0 * iz)) / iz;
		let fade = 1.0 - smoothstep(0.6, 1.0, Pc.w / U.on2.z);
		let e = smoothstep(U.toon.z, U.toon.z * 2.5, d2) * U.toon.y * fade;
		col = mix(col, vec3f(0.08, 0.08, 0.1), clamp(e, 0.0, 1.0));
	}
	return vec4f(col, 1.0);
}`;function Nd(s,p){const z=Math.hypot(s[0],s[1],s[2]),L=[s[0]/z,s[1]/z,s[2]/z],O=(N,ce)=>[N[1]*ce[2]-N[2]*ce[1],N[2]*ce[0]-N[0]*ce[2],N[0]*ce[1]-N[1]*ce[0]];let E=O(p,L);const F=Math.hypot(E[0],E[1],E[2])||1;E=E.map(N=>N/F);const ie=O(L,E),Se=Gm*yl,te=[0,1,2].map(N=>s[N]-Math.round(s[N]/Se)*Se);return{ex:E,ny:ie,an:te}}function gd(s,p,z=!1){const L=GPUShaderStage.FRAGMENT,O=new Map,E=(Y,P)=>{let C=O.get(Y);return C||(C=P(),O.set(Y,C)),C},F=(Y,P)=>[{binding:0,visibility:L,buffer:{}},{binding:1,visibility:L,texture:{sampleType:"depth",multisampled:Y}},...P?[{binding:2,visibility:L,texture:{sampleType:"unfilterable-float"}}]:[]],ie=Y=>E("d"+Y,()=>s.createBindGroupLayout({entries:F(Y,!1)})),Se=Y=>E("dt"+Y,()=>s.createBindGroupLayout({entries:F(Y,!0)})),te=E("rc",()=>s.createBindGroupLayout({entries:[{binding:2,visibility:L,texture:{sampleType:"float"}},{binding:3,visibility:L,sampler:{type:"filtering"}},{binding:4,visibility:L,buffer:{}}]})),N=new Map,ce=(Y,P)=>{let C=N.get(Y);return C||(C=P(),N.set(Y,C)),C},V=(Y,P,C,pe,U)=>{const Re=s.createShaderModule({code:z?go(Y,"fxDep","U.rY.w"):Y,label:U});return s.createRenderPipeline({label:U,layout:s.createPipelineLayout({bindGroupLayouts:[P]}),vertex:{module:Re,entryPoint:"vs"},fragment:{module:Re,entryPoint:"fs",targets:C},primitive:{topology:"triangle-list"},multisample:{count:pe}})},X={srcFactor:"zero",dstFactor:"one",operation:"add"},ye=[{format:p,blend:{color:{srcFactor:"zero",dstFactor:"src",operation:"add"},alpha:X}}],l=[{format:p,blend:{color:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"},alpha:X}}],Ee=[{format:p,blend:{color:{srcFactor:"one",dstFactor:"one",operation:"add"},alpha:X}}],J=[{format:p,writeMask:7}],R=s.createBuffer({size:336,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),D=s.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),A=s.createSampler({magFilter:"linear",minFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"}),G=new Float32Array(84);let xe=null,ke=null,se=null,Fe=0,je=0;const Je=new Map;function T(Y,P){if(xe&&Fe===Y&&je===P)return;xe?.destroy(),ke?.destroy(),se?.destroy(),se=null;const C=Math.max(1,Y>>1),pe=Math.max(1,P>>1);xe=s.createTexture({size:[C,pe],format:"rg16float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),ke=s.createTexture({size:[C,pe],format:"rgba16float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),Fe=Y,je=P,Je.clear()}function De(){return se??=s.createTexture({size:[Fe,je],format:p,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),se}function ee(Y,P,C,pe){const U=Je.get(Y);if(U&&U.dep===C)return U.bg;const Re=[{binding:0,resource:{buffer:R}},{binding:1,resource:C.createView({aspect:"depth-only"})}];pe&&Re.push({binding:2,resource:pe.createView()});const Ce=s.createBindGroup({layout:P,entries:Re});return Je.set(Y,{dep:C,bg:Ce}),Ce}let lt=null,Qe=null;function it(Y){const P=Da(Y.mvp,Y.invMvp),C=qd(P.F,P.X,P.Y),pe=Y.eye,U=Y.opt,Re=Y.sun,Ce=Math.hypot(pe[0],pe[1],pe[2]),le=(pe[0]*Re[0]+pe[1]*Re[1]+pe[2]*Re[2])/Ce,ut=Nd(pe,Y.pole);G.fill(0),G.set(P.F,0),G.set(P.X,4),G[7]=pe[0]*pe[0]+pe[1]*pe[1]+pe[2]*pe[2]-1,G.set(P.Y,8),G[11]=2*Math.LN2/Y.logCoef,G.set(C[0],12),G.set(C[1],16),G.set(C[2],20),G[24]=pe[0],G[25]=pe[1],G[26]=pe[2],G[27]=Ce-1,G[28]=Re[0],G[29]=Re[1],G[30]=Re[2];{const ht=Math.max(0,Math.min(1,(le+.1045)/.209));G[31]=ht*ht*(3-2*ht)}const vt=C[0][0]*Re[0]+C[0][1]*Re[1]+C[0][2]*Re[2],Ve=C[1][0]*Re[0]+C[1][1]*Re[1]+C[1][2]*Re[2],At=C[2][0]*Re[0]+C[2][1]*Re[1]+C[2][2]*Re[2];vt>0&&Math.abs(Ve/vt)<2.5&&Math.abs(At/vt)<2.5&&(G[32]=Ve/vt,G[33]=At/vt,G[34]=1);{const ht=Math.max(0,Math.min(1,(le+.02)/.06));G[35]=ht*ht*(3-2*ht)}U.contact&&(G[36]=U.contact.strength*Y.fade,G[37]=U.contact.length,G[38]=U.contact.thickness,G[39]=U.contact.steps),U.fog&&(G[40]=U.fog.density/1e3/yl,G[41]=U.fog.height*yl,G[42]=U.fog.base*yl,G[43]=U.fog.sun,G.set(U.fog.color.slice(0,3),44),G[47]=U.fog.anisotropy),U.rays&&(G[48]=U.rays.strength*Y.fade,G[49]=U.rays.decay,G[50]=U.rays.length,G[51]=U.rays.samples),U.rain&&(G[52]=U.rain.intensity*U.rain.wetness,G[53]=U.rain.darken,G[54]=Y.time%600,G[55]=U.rain.streaks*U.rain.intensity),U.toon&&(G[56]=U.toon.levels,G[57]=U.toon.edge,G[58]=U.toon.threshold,G[59]=U.toon.saturation),G.set(ut.ex,60),G.set(ut.ny,64),G.set(ut.an,68),G[72]=Y.W,G[73]=Y.H,G[74]=1/Y.W,G[75]=1/Y.H,G[76]=U.contact?1:0,G[77]=U.fog?1:0,G[78]=U.rays?1:0,G[79]=U.rain?1:0,G[80]=U.toon?1:0,G[81]=Y.dpr,G[82]=Math.max(Ce-1,50*yl)*40,G[83]=Y.phase??0,s.queue.writeBuffer(R,0,G)}function fe(Y,P,C,pe,U=!1){const Re=Y.beginRenderPass({colorAttachments:[{view:P,loadOp:U?"clear":"load",clearValue:{r:0,g:0,b:0,a:0},storeOp:"store"}]});Re.setPipeline(C),Re.setBindGroup(0,pe),Re.draw(3),Re.end()}function ae(Y,P){const C=P.opt;if(!C.contact&&!C.rain)return;T(P.W,P.H),it(P);const pe=P.samples>1;C.contact&&fe(Y,xe.createView(),ce("cs"+pe,()=>V(Tm(pe),ie(pe),[{format:"rg16float"}],1,"fxContact")),ee("cs"+pe,ie(pe),P.depthTex,null),!0),fe(Y,P.colorView,ce("pre"+P.samples,()=>V(_m(pe),Se(pe),ye,P.samples,"fxPre")),ee("pre"+pe,Se(pe),P.depthTex,xe))}function Ie(Y,P){const C=P.opt,pe=!!C.fog||!!(C.rain&&C.rain.streaks>0);if(!pe&&!C.rays&&!C.toon)return;T(P.W,P.H),it(P);const U=P.samples>1;if(pe&&fe(Y,P.colorView,ce("fog"+P.samples,()=>V(zm(U),ie(U),l,P.samples,"fxFog")),ee("fog"+U,ie(U),P.depthTex,null)),C.rays&&G[34]>.5&&G[35]>0&&(fe(Y,ke.createView(),ce("rays"+U,()=>V(Mm(U),ie(U),[{format:"rgba16float"}],1,"fxRays")),ee("rays"+U,ie(U),P.depthTex,null),!0),(!lt||Qe!==ke)&&(Qe=ke,lt=s.createBindGroup({layout:te,entries:[{binding:2,resource:ke.createView()},{binding:3,resource:A},{binding:4,resource:{buffer:D}}]})),s.queue.writeBuffer(D,0,new Float32Array([1/P.W,1/P.H,0,0])),fe(Y,P.colorView,ce("rc"+P.samples,()=>V(Em,te,Ee,P.samples,"fxRaysComp")),lt)),C.toon){const Re=De();P.canvasTex?Y.copyTextureToTexture({texture:P.canvasTex},{texture:Re},[P.W,P.H]):Y.beginRenderPass({colorAttachments:[{view:P.colorView,resolveTarget:Re.createView(),loadOp:"load",storeOp:"store"}]}).end();const Ce="toon"+U;Je.get(Ce)?.dep!==P.depthTex&&Je.delete(Ce),fe(Y,P.colorView,ce("toon"+P.samples,()=>V(Um(U),Se(U),J,P.samples,"fxToon")),ee(Ce,Se(U),P.depthTex,Re))}}let et=null,$=0,_=0,H=null;const _e=E("acc",()=>s.createBindGroupLayout({entries:[{binding:0,visibility:L,texture:{sampleType:"unfilterable-float"}}]})),he=[{format:p,blend:{color:{srcFactor:"constant",dstFactor:"one-minus-constant",operation:"add"},alpha:X}}];function ze(Y,P){if((!et||$!==P.W||_!==P.H)&&(et?.destroy(),et=s.createTexture({size:[P.W,P.H],format:p,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),$=P.W,_=P.H,H=s.createBindGroup({layout:_e,entries:[{binding:0,resource:et.createView()}]}),P.k>0&&(P={...P,k:0})),P.k>0){const C=P.k/(P.k+1),pe=Y.beginRenderPass({colorAttachments:[{view:P.colorView,loadOp:"load",storeOp:"store"}]});pe.setPipeline(ce("acc"+P.samples,()=>V(Cm,_e,he,P.samples,"fxAcc"))),pe.setBindGroup(0,H),pe.setBlendConstant({r:C,g:C,b:C,a:C}),pe.draw(3),pe.end()}P.canvasTex?Y.copyTextureToTexture({texture:P.canvasTex},{texture:et},[P.W,P.H]):Y.beginRenderPass({colorAttachments:[{view:P.colorView,resolveTarget:et.createView(),loadOp:"load",storeOp:"store"}]}).end()}function ot(){xe?.destroy(),ke?.destroy(),se?.destroy(),et?.destroy(),xe=ke=se=et=null,Je.clear(),lt=null,H=null,R.destroy(),D.destroy(),N.clear()}return{pre:ae,post:Ie,accumulate:ze,dispose:ot,bytes:()=>(Fe>>1)*(je>>1)*12+(se?Fe*je*4:0)+$*_*4}}const Gf=1/6371e3,Lm=s=>`
${on}
struct SsrP { rF: vec4f, rX: vec4f, rY: vec4f, i0: vec4f, i1: vec4f, i2: vec4f, eye: vec4f, p: vec4f, q: vec4f, size: vec4f, rn: vec4f, an: vec4f, ex: vec4f, ny: vec4f };
// rF/rX/rY.xyz＝視線 v(ndc)＝rF＋ndc.x·rX＋ndc.y·rY（clip w が 1 の長さ）・rX.w＝|eye|²−1・rY.w＝2·ln2／logCoef
// i0/i1/i2＝[rF rX rY] の逆行列の行（Q → (w, w·ndc.x, w·ndc.y)）・eye.xyz＝目（β 単位球）
// p＝(強さ, 歩く長さ（R）, 厚み（R）, 歩数)・q＝(ocean, ground, facades, 0)・size＝(W, H, 1/W, 1/H)（本体の画素）
// rn＝雨 (濡れ 0..1, 時刻 s, 積み上げの番目, 0)・an＝目−雑音の錨（β）・ex/ny＝目の所の東・北（β）＝水たまりの斑と波紋（scenefx.ts FX_NOISE_WGSL）
@group(2) @binding(0) var<uniform> SS: SsrP;
@group(2) @binding(1) var ssrDep: ${s?"texture_depth_multisampled_2d":"texture_depth_2d"};
@group(2) @binding(2) var ssrStn: ${s?"texture_multisampled_2d<u32>":"texture_2d<u32>"};
@group(2) @binding(3) var ssrCol: texture_2d<f32>;
const SSR_M: f32 = ${Gf.toExponential(6)};
${Id}
fn ssrExpm1(x: f32) -> f32 {
	if (x < 0.1) { return x * (1.0 + x * (0.5 + x * (0.16666667 + x * (0.041666668 + x * (0.008333334 + x * 0.0013888889))))); }
	return exp(x) - 1.0;
}
fn ssrClampQ(q: vec2i) -> vec2i { return clamp(q, vec2i(0), vec2i(SS.size.xy) - vec2i(1)); }
// 本体の画素 q → xyz＝目からの相対位置・w＝clip w（空は w<0）。深度の無い画素は球の床（AO の posAt と同式）
fn ssrPos(q0: vec2i) -> vec4f {
	let q = ssrClampQ(q0);
	let z = textureLoad(ssrDep, q, 0);
	let uv = (vec2f(q) + 0.5) * SS.size.zw;
	let v = SS.rF.xyz + (uv.x * 2.0 - 1.0) * SS.rX.xyz + (1.0 - uv.y * 2.0) * SS.rY.xyz;
	if (z >= 1.0) {
		let a = dot(v, v); let b = dot(SS.eye.xyz, v); let c = SS.rX.w;
		let h = b * b - a * c;
		if (h < 0.0 || b >= 0.0 || c <= 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
		let s = c / (-b + sqrt(h));
		return vec4f(v * s, s);
	}
	let w = ssrExpm1(z * SS.rY.w);
	return vec4f(v * w, w);
}
// 目からの相対位置 Q → (w, ndc.x, ndc.y)（w≤0＝目の後ろ）
fn ssrProj(Q: vec3f) -> vec3f {
	let a = vec3f(dot(SS.i0.xyz, Q), dot(SS.i1.xyz, Q), dot(SS.i2.xyz, Q));
	if (a.x <= 0.0) { return vec3f(-1.0, 0.0, 0.0); }
	return vec3f(a.x, a.yz / a.x);
}
fn ssrPix(ndc: vec2f) -> vec2i { return vec2i(vec2f(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5) * SS.size.xy); }
// 標高の窓（近・遠）の内か＝海の判定は窓の外（標高 0＝データ無し）を海にしない
fn ssrCovered(ll: vec2f) -> bool {
	let u = (ll - F.elevBounds.xy) / F.elevBounds.zw;
	if (all(u >= vec2f(0.0)) && all(u <= vec2f(1.0))) { return true; }
	if (F.farP.x < 0.5) { return false; }
	let g = (ll - F.farBounds.xy) / F.farBounds.zw;
	return all(g >= vec2f(0.0)) && all(g <= vec2f(1.0));
}
${Uf}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	let k4 = u32(SS.rn.z) & 3u;   // 静止の積み上げの番目で 2×2 のどの画素を受け持つかを回す（4 枚で全画素＝細い部材が埋まる・動いている間は 0）
	let q = vec2i(pos.xy) * 2 + vec2i(i32(k4 & 1u), i32(k4 >> 1u));   // 半解像度の texel → 本体の 2×2 の左上
	let Pc = ssrPos(q);
	if (Pc.w < 0.0) { return vec4f(0.0); }
	let wp = SS.eye.xyz + Pc.xyz;
	let up = normalize(wp);
	// 法線＝深度のある画素は隣の画素との差（手前側の差＝縁で跳ばない・AO と同式）。球の床は上向き
	var n = up;
	if (textureLoad(ssrDep, ssrClampQ(q), 0) < 1.0) {
		let Px1 = ssrPos(q + vec2i(1, 0)); let Px0 = ssrPos(q - vec2i(1, 0));
		let Py1 = ssrPos(q + vec2i(0, 1)); let Py0 = ssrPos(q - vec2i(0, 1));
		let dx = select(Pc.xyz - Px0.xyz, Px1.xyz - Pc.xyz, abs(Px1.w - Pc.w) < abs(Px0.w - Pc.w) || Px0.w < 0.0);
		let dy = select(Pc.xyz - Py0.xyz, Py1.xyz - Pc.xyz, abs(Py1.w - Pc.w) < abs(Py0.w - Pc.w) || Py0.w < 0.0);
		let cn = cross(dx, dy);
		if (dot(cn, cn) < 1e-30) { return vec4f(0.0); }
		n = normalize(cn);
	}
	if (dot(n, Pc.xyz) > 0.0) { n = -n; }   // 視線に向ける
	let nUp = dot(n, up);
	// 雨（rain）＝上を向いた面は水たまりの所ほど鏡に近く・近くは波紋で揺らす（遠くは画素より細かいので揺らさない）
	var wetK = 1.0;
	if (SS.rn.x > 0.0 && nUp > 0.9) {
		let m = (Pc.xyz + SS.an.xyz) / SSR_M;
		wetK = mix(0.3, 1.0, fxPuddleFar(m, Pc.w));
		let rp = fxRipple(m, SS.rn.y) * (0.12 * SS.rn.x * clamp(60.0 * SSR_M / Pc.w, 0.0, 1.0));
		n = normalize(n + SS.ex.xyz * rp.x + SS.ny.xyz * rp.y);
	}
	// 映す面と反射率
	var r = 0.0;
	if (nUp > 0.9) { r = SS.q.y * wetK; }   // ground
	if (SS.q.z > 0.0 && abs(nUp) < 0.35 && (textureLoad(ssrStn, ssrClampQ(q), 0).r & 0x80u) != 0u) { r = max(r, SS.q.z); }   // facades（建物・模型の立った面）
	if (SS.q.x > 0.0 && nUp > 0.9 && F.elevP.y > 0.5) {   // ocean＝標高 0 m 以下の地面（屋上を除く＝高さ 30 m 未満）
		let alt = (2.0 * dot(SS.eye.xyz, Pc.xyz) + dot(Pc.xyz, Pc.xyz) + SS.rX.w) / (length(wp) + 1.0) / SSR_M;   // |E＋P|−1（桁落ち無し）→ m
		let dll = deltaLL(F.eyeO.xyz + Pc.xyz, F.originPt, F.trig.z, F.eyeO.w, F.ellP.x);
		let ll = F.origin + dll;
		if (alt < 30.0 && ssrCovered(ll)) { r = max(r, SS.q.x * (1.0 - smoothstep(0.0, 1.0, elev(ll)))); }
	}
	if (r <= 0.0) { return vec4f(0.0); }
	// 反射の向きと Fresnel（Schlick＝r が真上から見た反射率・斜めほど 1 へ。小さい r は斜めの伸びも抑える）
	let V = normalize(Pc.xyz);
	let R = reflect(V, n);
	let cosT = clamp(-dot(V, n), 0.0, 1.0);
	let fres = r + (1.0 - r) * pow(1.0 - cosT, 5.0) * min(1.0, 2.0 * r);
	// 深度の中を歩く：t＝長さ×s²（手前ほど細かい）・s のジッタは画素ごと（IGN）＝縞を拡大の双線形で均す。
	// 当たり＝「物の手前」から「物の裏」へ入った 1 歩を見つけ、その歩の中を 6 回の二分で面まで詰め、詰めた所の深度の差が厚みの内なら当たり（厚みを超える＝物の後ろを通った＝歩き続ける）
	let nSteps = i32(SS.p.w);
	let jit = fract(52.9829189 * fract(dot(pos.xy + SS.rn.z * 5.588238, vec2f(0.06711056, 0.00583715))));   // rn.z＝静止の積み上げの番目（毎フレームずらす）
	let O = Pc.xyz + n * (Pc.w * 2.0e-4);   // 自分の面に当たらない下駄（視距離の 0.02%）
	let maxD = SS.p.y;   // 歩く長さ＝maxDistance（視距離の 2 倍で頭打ちにすると、手前の水面から奥の岸のビルへ届かず映り込みが途中で切れた・Mac 2026-11-02）
	var tPrev = 0.0; var tHit = -1.0; var front = true;
	for (var i = 0; i < nSteps; i++) {
		let s = (f32(i) + jit) / f32(nSteps);
		let t = maxD * s * s;
		let a = ssrProj(O + R * t);
		if (a.x <= 0.0 || abs(a.y) > 1.0 || abs(a.z) > 1.0) { break; }   // 目の後ろ・画面の外＝映らない
		let Sx = ssrPos(ssrPix(a.yz));
		let px = ssrPix(a.yz);
		let near = dot(vec2f(px - q), vec2f(px - q)) < 16.0;   // 出発の画素から 4 px の内＝画素の量子化で自分の面の裏に見える（床の自己交差）＝当たりと見ない
		let behind = !near && Sx.w > 0.0 && a.x > Sx.w;
		if (behind && front) {
			var lo = tPrev; var hi = t;
			for (var k = 0; k < 6; k++) {
				let mid = 0.5 * (lo + hi);
				let am = ssrProj(O + R * mid);
				let Sm = ssrPos(ssrPix(am.yz));
				if (am.x > 0.0 && Sm.w > 0.0 && am.x > Sm.w) { hi = mid; } else { lo = mid; }
			}
			let ah = ssrProj(O + R * hi);
			let Sh = ssrPos(ssrPix(ah.yz));
			if (Sh.w > 0.0 && ah.x - Sh.w < SS.p.z + (hi - lo) + Sh.w * 0.004) { tHit = hi; break; }
		}
		front = !behind;
		tPrev = t;
	}
	if (tHit < 0.0) { return vec4f(0.0); }
	let hi = tHit;
	let a = ssrProj(O + R * hi);
	if (a.x <= 0.0) { return vec4f(0.0); }
	let edgeF = 1.0 - smoothstep(0.85, 1.0, max(abs(a.y), abs(a.z)));   // 画面の縁で消す
	let dfade = 1.0 - smoothstep(0.6, 1.0, hi / maxD);                    // 歩く長さの終わりで消す
	let wgt = clamp(SS.p.x * fres * edgeF * dfade, 0.0, 1.0);
	let c = textureLoad(ssrCol, ssrClampQ(ssrPix(a.yz)), 0).rgb;
	return vec4f(c * wgt, wgt);
}`,Uf=`@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
	let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
	return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}`,Rm=`
@group(0) @binding(0) var rT: texture_2d<f32>;
@group(0) @binding(1) var rS: sampler;
@group(0) @binding(2) var<uniform> CP: vec4f;   // (1/W, 1/H, 0, 0)（本体の画素）
${Uf}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	return textureSampleLevel(rT, rS, (pos.xy - CP.zw) * CP.xy, 0.0);   // CP.zw＝半解像度の texel が受け持つ画素のずれ（積み上げで 2×2 を回す）
}`,vd=(s,p)=>`
@group(0) @binding(0) var bT: texture_2d<f32>;
@group(0) @binding(1) var bD: ${p?"texture_depth_multisampled_2d":"texture_depth_2d"};
@group(0) @binding(2) var<uniform> BP: vec4f;   // x＝2·ln2／logCoef（深度 → ln(1+w)）
${Uf}
fn lw(p: vec2i) -> f32 {
	let q = clamp(p * 2, vec2i(0), vec2i(textureDimensions(bD)) - vec2i(1));
	let z = textureLoad(bD, q, 0);
	if (z >= 1.0) { return 1.0e4; }   // 空
	return z * BP.x;
}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	let xy = vec2i(pos.xy); let dim = vec2i(textureDimensions(bT));
	let c0 = lw(xy);
	let g = 0.5 * abs(lw(xy + vec2i(0, 1)) - lw(xy - vec2i(0, 1)));
	let kg = exp(-(g * g) / (0.025 * 0.025));
	var s = vec4f(0.0); var ws = 0.0;
	for (var i = -2; i <= 2; i++) {
		let t = clamp(xy + vec2i(${s[0]}, ${s[1]}) * i, vec2i(0), dim - vec2i(1));
		var w = 6.0;
		if (i != 0) { let dl = lw(t) - c0; w = select(1.0, 4.0, abs(i) == 1) * kg * exp(-(dl * dl) / (0.05 * 0.05)); }
		s += w * textureLoad(bT, t, 0); ws += w;
	}
	return s / ws;
}`;function qd(s,p,z){const L=[[s[0],p[0],z[0]],[s[1],p[1],z[1]],[s[2],p[2],z[2]]],O=(ie,Se,te,N)=>L[ie][Se]*L[te][N]-L[ie][N]*L[te][Se],E=[[O(1,1,2,2),-O(0,1,2,2),O(0,1,1,2)],[-O(1,0,2,2),O(0,0,2,2),-O(0,0,1,2)],[O(1,0,2,1),-O(0,0,2,1),O(0,0,1,1)]],F=L[0][0]*E[0][0]+L[0][1]*E[1][0]+L[0][2]*E[2][0];return E.map(ie=>ie.map(Se=>Se/F))}function Am(s,p,z,L,O=!1){const E=GPUShaderStage.FRAGMENT,F=fe=>s.createBindGroupLayout({entries:[{binding:0,visibility:E,buffer:{}},{binding:1,visibility:E,texture:{sampleType:"depth",multisampled:fe}},{binding:2,visibility:E,texture:{sampleType:"uint",multisampled:fe}},{binding:3,visibility:E,texture:{sampleType:"unfilterable-float"}}]}),ie=s.createBindGroupLayout({entries:[{binding:0,visibility:E,texture:{sampleType:"float"}},{binding:1,visibility:E,sampler:{type:"filtering"}},{binding:2,visibility:E,buffer:{}}]}),Se=new Map,te=fe=>{let ae=Se.get(fe);return ae||(ae=F(fe),Se.set(fe,ae)),ae},N=new Map,ce=(fe,ae)=>{let Ie=N.get(fe);return Ie||(Ie=ae(),N.set(fe,Ie)),Ie},V=(fe,ae,Ie,et=1,$="ssr")=>{const _=s.createShaderModule({code:O?go(go(fe,"ssrDep","SS.rY.w"),"bD","BP.x"):fe,label:$});return s.createRenderPipeline({label:$,layout:s.createPipelineLayout({bindGroupLayouts:ae}),vertex:{module:_,entryPoint:"vs"},fragment:{module:_,entryPoint:"fs",targets:Ie},primitive:{topology:"triangle-list"},multisample:{count:et}})},X=[{format:p,blend:{color:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"},alpha:{srcFactor:"zero",dstFactor:"one",operation:"add"}}}],ye=s.createBuffer({size:224,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),l=s.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),Ee=s.createSampler({magFilter:"linear",minFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"}),J=new Float32Array(56);let R=null,D=null,A=null,G=0,xe=0,ke=null,se=null,Fe=null,je=null;const Je=fe=>s.createBindGroupLayout({entries:[{binding:0,visibility:E,texture:{sampleType:"unfilterable-float"}},{binding:1,visibility:E,texture:{sampleType:"depth",multisampled:fe}},{binding:2,visibility:E,buffer:{}}]}),T=new Map,De=s.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});let ee=null;function lt(fe,ae){R&&G===fe&&xe===ae||(R?.destroy(),D?.destroy(),A?.destroy(),R=s.createTexture({size:[fe,ae],format:p,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),D=s.createTexture({size:[Math.max(1,fe>>1),Math.max(1,ae>>1)],format:"rgba16float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),A=s.createTexture({size:[Math.max(1,fe>>1),Math.max(1,ae>>1)],format:"rgba16float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),G=fe,xe=ae,ke=null,se=null,Fe=null,je=null)}function Qe(fe,ae){lt(ae.W,ae.H);const Ie=ae.samples>1,et=te(Ie),$=ce(Ie?"ms":"ss",()=>V(Lm(Ie),[z,L,et],[{format:"rgba16float"}],1,"ssr")),_=ce("comp"+ae.samples,()=>V(Rm,[ie],X,ae.samples,"ssrComp"));(!ke||ke.dep!==ae.depthTex||ke.col!==R)&&(ke={dep:ae.depthTex,col:R,bg:s.createBindGroup({layout:et,entries:[{binding:0,resource:{buffer:ye}},{binding:1,resource:ae.depthTex.createView({aspect:"depth-only"})},{binding:2,resource:ae.depthTex.createView({aspect:"stencil-only"})},{binding:3,resource:R.createView()}]})});let H=T.get(Ie);H||(H=Je(Ie),T.set(Ie,H));const _e=H,he=Ie?"m":"s",ze=ce("blurH"+he,()=>V(vd([1,0],Ie),[_e],[{format:"rgba16float"}],1,"ssrBlurH")),ot=ce("blurV"+he,()=>V(vd([0,1],Ie),[_e],[{format:"rgba16float"}],1,"ssrBlurV"));ee!==ae.depthTex&&(Fe=je=null,ee=ae.depthTex);const Y=vt=>[{binding:0,resource:vt.createView()},{binding:1,resource:ae.depthTex.createView({aspect:"depth-only"})},{binding:2,resource:{buffer:De}}];Fe??=s.createBindGroup({layout:_e,entries:Y(D)}),je??=s.createBindGroup({layout:_e,entries:Y(A)}),se??=s.createBindGroup({layout:ie,entries:[{binding:0,resource:D.createView()},{binding:1,resource:Ee},{binding:2,resource:{buffer:l}}]}),ae.canvasTex?fe.copyTextureToTexture({texture:ae.canvasTex},{texture:R},[ae.W,ae.H]):fe.beginRenderPass({colorAttachments:[{view:ae.colorView,resolveTarget:R.createView(),loadOp:"load",storeOp:"store"}]}).end();const P=Da(ae.mvp,ae.invMvp),C=qd(P.F,P.X,P.Y),pe=ae.eye,U=ae.opt;if(J.fill(0),J.set(P.F,0),J.set(P.X,4),J[7]=pe[0]*pe[0]+pe[1]*pe[1]+pe[2]*pe[2]-1,J.set(P.Y,8),J[11]=2*Math.LN2/ae.logCoef,J.set(C[0],12),J.set(C[1],16),J.set(C[2],20),J[24]=pe[0],J[25]=pe[1],J[26]=pe[2],J[28]=U.intensity*ae.fade,J[29]=U.maxDistance*Gf,J[30]=U.thickness*Gf,J[31]=U.steps,J[32]=U.ocean,J[33]=U.ground,J[34]=U.facades,J[36]=ae.W,J[37]=ae.H,J[38]=1/ae.W,J[39]=1/ae.H,J[42]=ae.phase??0,U.rain&&U.rain>0&&ae.pole){const vt=Nd(pe,ae.pole);J[40]=U.rain,J[41]=(ae.time??0)%600,J.set(vt.an,44),J.set(vt.ex,48),J.set(vt.ny,52)}s.queue.writeBuffer(ye,0,J),s.queue.writeBuffer(De,0,new Float32Array([J[11],0,0,0]));const Re=(ae.phase??0)&3;s.queue.writeBuffer(l,0,new Float32Array([1/ae.W,1/ae.H,Re&1,Re>>1]));const Ce=fe.beginRenderPass({colorAttachments:[{view:D.createView(),loadOp:"clear",clearValue:{r:0,g:0,b:0,a:0},storeOp:"store"}]});Ce.setPipeline($),Ce.setBindGroup(0,ae.bg0),Ce.setBindGroup(1,ae.bg1),Ce.setBindGroup(2,ke.bg),Ce.draw(3),Ce.end();const le=(vt,Ve,At)=>{const ht=fe.beginRenderPass({colorAttachments:[{view:vt,loadOp:"clear",clearValue:{r:0,g:0,b:0,a:0},storeOp:"store"}]});ht.setPipeline(Ve),ht.setBindGroup(0,At),ht.draw(3),ht.end()};le(A.createView(),ze,Fe),le(D.createView(),ot,je);const ut=fe.beginRenderPass({colorAttachments:[{view:ae.colorView,loadOp:"load",storeOp:"store"}]});ut.setPipeline(_),ut.setBindGroup(0,se),ut.draw(3),ut.end()}function it(){R?.destroy(),D?.destroy(),A?.destroy(),R=D=A=null,ke=null,se=null,Fe=null,je=null,ye.destroy(),l.destroy(),De.destroy(),ee=null,N.clear()}return{encode:Qe,dispose:it,bytes:()=>G*xe*4+(G>>1)*(xe>>1)*16}}const Om=6378137,Oa=1,Vd=5e8,Lf=`struct VOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VOut {
	var o: VOut;
	let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
	o.pos = vec4f(p * 2.0 - 1.0, 0.0, 1.0); o.uv = p;
	return o;
}`,md=s=>`struct DP { p: vec4f };
@group(0) @binding(0) var<uniform> P: DP;
@group(0) @binding(1) var dep: ${s?"texture_depth_multisampled_2d":"texture_depth_2d"};
${Lf}
fn expm1s(x: f32) -> f32 { if (x < 0.1) { return x * (1.0 + x * (0.5 + x * (0.16666667 + x * (0.041666668 + x * (0.0083333335 + x * (0.0013888889 + x * 0.00019841270)))))); } return exp(x) - 1.0; }
struct FOut { @builtin(frag_depth) d: f32 };
@fragment fn fs(in: VOut) -> FOut {
	var o: FOut;
	let d = textureLoad(dep, vec2i(in.pos.xy), 0);
	if (d >= 1.0) { o.d = 1.0; return o; }
	let w = expm1s(d * P.p.x) * ${Om.toFixed(1)};
	o.d = clamp(log2(max(w - P.p.z, 0.0) + 1.0) * P.p.y, 0.0, 1.0);
	return o;
}`,Ia=`struct SP { c: vec4f, p: vec4f, size: vec4f };
@group(0) @binding(0) var<uniform> S: SP;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var smp: sampler;
@group(0) @binding(3) var dep: texture_depth_2d;
fn luminance(rgb: vec3f) -> f32 { return dot(rgb, vec3f(0.2125, 0.7154, 0.0721)); }
fn depthAt(p: vec2i) -> f32 { let dim = vec2i(textureDimensions(dep)); return textureLoad(dep, clamp(p, vec2i(0), dim - 1), 0); }
`+Lf,Dm=Ia+`
@fragment fn fs(in: VOut) -> @location(0) vec4f {
	let q = vec2i(in.pos.xy); let pad = max(1, i32(round(S.p.z)));
	let dirs = array<i32, 3>(-1, 0, 1); let sc = array<f32, 3>(3.0, 10.0, 3.0);
	var h = 0.0; var v = 0.0;
	for (var i = 0; i < 3; i++) {
		let dir = dirs[i]; let s = sc[i];
		h -= depthAt(q + vec2i(-pad, dir * pad)) * s;
		h += depthAt(q + vec2i(pad, dir * pad)) * s;
		v -= depthAt(q + vec2i(dir * pad, -pad)) * s;
		v += depthAt(q + vec2i(dir * pad, pad)) * s;
	}
	let len = sqrt(h * h + v * v);
	let a = select(0.0, S.c.a, len > S.p.x);
	let c = textureLoad(src, q, 0);
	return mix(c, vec4f(S.c.rgb, a), a);
}`,km=Ia+`
@fragment fn fs(in: VOut) -> @location(0) vec4f {
	let rgb = textureLoad(src, vec2i(in.pos.xy), 0).rgb;
	var darkness = luminance(rgb) * S.p.x;
	darkness = (darkness - fract(darkness)) / S.p.x;
	return vec4f(vec3f(darkness), 1.0);
}`,bd=Ia+`
@fragment fn fs(in: VOut) -> @location(0) vec4f { let rgb = textureLoad(src, vec2i(in.pos.xy), 0).rgb; return vec4f(mix(vec3f(0.0), rgb, S.p.x), 1.0); }`,Im=Ia+`
fn rand(co: vec2f) -> f32 { return fract(sin(dot(co, vec2f(12.9898, 78.233))) * 43758.5453); }
@fragment fn fs(in: VOut) -> @location(0) vec4f {
	let noise = rand(in.uv + sin(S.p.y)) * 0.1;
	let rgb = textureLoad(src, vec2i(in.pos.xy), 0).rgb;
	return vec4f((noise + rgb) * vec3f(0.0, 1.0, 0.0), 1.0);
}`,vs=`struct XP { a: vec4f, b: vec4f, c: vec4f, d: vec4f, size: vec4f };
@group(0) @binding(0) var<uniform> X: XP;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var smp: sampler;
@group(0) @binding(3) var dep: texture_depth_2d;
@group(0) @binding(4) var texA: texture_2d<f32>;
@group(0) @binding(5) var texB: texture_2d<f32>;
fn tex(t: texture_2d<f32>, uv: vec2f) -> vec4f { return textureSampleLevel(t, smp, vec2f(uv.x, 1.0 - uv.y), 0.0); }
`+Lf,Nm=vs+`
fn isInEarth(texcoord: vec2f, sceneSize: vec2f) -> f32 {
	var ndc = texcoord * 2.0 - 1.0;
	ndc -= X.d.xy;
	let x = abs(ndc.x) * sceneSize.x; let y = abs(ndc.y) * sceneSize.y;
	// Cesium の本文は clamp(0.0, 1.0, m)（下限＞上限＝GLSL では未定義）。実機（Mac の Metal）の Cesium の絵＝min(1, m)＝地球を隠す（gl/poststage.js と同じ）
	return min(1.0, max(sqrt(x * x + y * y) / max(abs(X.d.z * sceneSize.x), 1.0) - 0.8, 0.0));
}
// 太陽の光の玉（gl/poststage.js sunGlow と同式）
fn sunGlow(uv: vec2f) -> vec3f {
	let sp = (X.c.xy * 0.5 + 0.5) * X.size.xy;
	let d = length(uv * X.size.xy - sp) / X.b.w;
	return vec3f(1.0, 1.0, 0.72) * 0.75 * clamp(1.0 - d / 22.0, 0.0, 1.0) + vec3f(exp(-d * d / 2.0));
}
fn sceneAt(uv: vec2f) -> vec4f { let c = tex(src, uv); return vec4f(c.rgb + sunGlow(uv), c.a);
}
fn distorted(texcoord: vec2f, direction: vec2f, distortion: vec3f) -> vec4f {
	let sceneSize = X.size.xy;
	let r = isInEarth(texcoord + direction * distortion.r, sceneSize) * sceneAt(texcoord + direction * distortion.r).r;
	let g = isInEarth(texcoord + direction * distortion.g, sceneSize) * sceneAt(texcoord + direction * distortion.g).g;
	let b = isInEarth(texcoord + direction * distortion.b, sceneSize) * sceneAt(texcoord + direction * distortion.b).b;
	return vec4f(clamp(vec3f(r, g, b), vec3f(0.0), vec3f(1.0)), 0.0);
}
@fragment fn fs(in: VOut) -> @location(0) vec4f {
	let uv = in.uv;
	let originalColor = tex(src, uv);
	let sunPos = X.c.xy;
	if (X.b.y < 0.5 || !(sunPos.x >= -1.1 && sunPos.x <= 1.1 && sunPos.y >= -1.1 && sunPos.y <= 1.1)) { return originalColor; }
	let intensity = X.a.x; let distortion = X.a.y; let ghostDispersal = X.a.z; let haloWidth = X.a.w; let dirtAmount = X.b.x;
	let texcoord = vec2f(1.0) - uv;
	let pixelSize = X.b.w * X.size.zw;
	let invPixelSize = 1.0 / pixelSize;
	let distortionVec = pixelSize.x * vec3f(-distortion, 0.0, distortion);
	let ghostVec = (vec2f(0.5) - texcoord) * ghostDispersal;
	let direction = normalize(vec3f(ghostVec, 0.0));
	var result = vec4f(0.0);
	for (var i = 0; i < 4; i++) { result += distorted(fract(texcoord + ghostVec * f32(i)), direction.xy, distortionVec); }
	let haloVec = normalize(ghostVec) * haloWidth;
	var weightForHalo = length(vec2f(0.5) - fract(texcoord + haloVec)) / length(vec2f(0.5));
	weightForHalo = pow(1.0 - weightForHalo, 5.0);
	result += distorted(texcoord + haloVec, direction.xy, distortionVec) * weightForHalo * 1.5;
	var dc = (uv * invPixelSize) / X.c.zw;
	if (dc.x > 1.0) { dc.x = select(fract(dc.x), 1.0 - fract(dc.x), floor(dc.x) % 2.0 == 1.0); }
	if (dc.y > 1.0) { dc.y = select(fract(dc.y), 1.0 - fract(dc.y), floor(dc.y) % 2.0 == 1.0); }
	result += dirtAmount * tex(texA, dc);
	let camrot = X.b.z; let cs = cos(camrot); let sn = sin(camrot);
	let rotation = mat3x3f(cs, -sn, 0.0, sn, cs, 0.0, 0.0, 0.0, 1.0);
	let st1 = vec3f(uv * 2.0 - vec2f(1.0), 1.0);
	let st2 = vec3f((rotation * st1).xy, 1.0);
	let st3 = st2 * 0.5 + vec3f(0.5);
	let weightForLensFlare = length(vec3f(sunPos, 0.0));
	let oneMinus = max(1.0 - weightForLensFlare, 0.0);
	result *= oneMinus * intensity;
	result *= tex(texB, st3.xy) * weightForLensFlare * max(1.0 - length(st1.xy), 0.0) * 2.0;
	let o = result + sceneAt(uv);
	return vec4f(o.rgb, clamp(max(o.a, max(o.r, max(o.g, o.b))), 0.0, 1.0));   // 透かした宇宙（premultiplied）の上でも光が乗る＝α を色の明るさまで上げる（色＞α は合成で落ちる）
}`,qm=vs+`
@fragment fn fs(in: VOut) -> @location(0) vec4f {
	let delta = X.a.x; let sigma = X.a.y; let dir = vec2f(1.0 - X.a.w, X.a.w);
	let stp = vec2f(X.a.z * X.b.w) * X.size.zw;
	var g = vec3f(1.0 / (sqrt(6.283185307179586) * sigma), exp((-0.5 * delta * delta) / (sigma * sigma)), 0.0);
	g.z = g.y * g.y;
	var result = tex(src, in.uv) * g.x;
	for (var i = 1; i < 8; i++) { g = vec3f(g.x * g.y, g.y * g.z, g.z); let o = f32(i) * dir * stp; result += tex(src, in.uv - o) * g.x; result += tex(src, in.uv + o) * g.x; }
	return result;
}`,Vm=vs+`
fn groundW(uv: vec2f) -> f32 {
	if (X.a.w < 0.5) { return X.a.z; }
	let dir = vec3f((uv * 2.0 - 1.0) * X.d.xy, -1.0);
	let a = dot(dir, dir); let b = -2.0 * dot(dir, X.c.xyz); let c = dot(X.c.xyz, X.c.xyz) - X.c.w * X.c.w;
	let disc = b * b - 4.0 * a * c;
	if (disc < 0.0) { return X.a.z; }
	let t = (-b - sqrt(disc)) / (2.0 * a);
	return select(X.a.z, t, t > 0.0);
}
fn computeDepthBlur(depth: f32) -> f32 {
	let focalDistance = X.a.x; let near = X.a.y; let far = X.a.z;
	var f: f32;
	if (depth < focalDistance) { f = (focalDistance - depth) / (focalDistance - near); }
	else { f = pow((depth - focalDistance) / (far - focalDistance), 0.1); }
	f *= f;
	return pow(clamp(f, 0.0, 1.0), 0.5);
}
@fragment fn fs(in: VOut) -> @location(0) vec4f {
	let dim = vec2i(textureDimensions(dep));
	let d = textureLoad(dep, clamp(vec2i(in.pos.xy), vec2i(0), dim - 1), 0);
	let w = select(exp2(d * ${Math.log2(Vd-Oa+1).toFixed(6)}) - 1.0 + ${Oa.toFixed(1)}, groundW(in.uv), d >= 1.0);
	return mix(tex(src, in.uv), tex(texA, in.uv), computeDepthBlur(w));
}`,Wm=vs+`
fn rgbToHsb(rgb: vec3f) -> vec3f {
	let K = vec4f(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
	let p = mix(vec4f(rgb.bg, K.wz), vec4f(rgb.gb, K.xy), step(rgb.b, rgb.g));
	let q = mix(vec4f(p.xyw, rgb.r), vec4f(rgb.r, p.yzx), step(p.x, rgb.r));
	let d = q.x - min(q.w, q.y);
	return vec3f(abs(q.z + (q.w - q.y) / (6.0 * d + 0.0000001)), d / (q.x + 0.0000001), q.x);
}
fn hsbToRgb(hsb: vec3f) -> vec3f {
	let K = vec4f(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
	let p = abs(fract(hsb.xxx + K.xyz) * 6.0 - K.www);
	return hsb.z * mix(K.xxx, clamp(p - K.xxx, vec3f(0.0), vec3f(1.0)), hsb.y);
}
@fragment fn fs(in: VOut) -> @location(0) vec4f {
	var c = rgbToHsb(textureLoad(src, vec2i(in.pos.xy), 0).rgb);
	c.z += X.a.y;
	let factor = (259.0 * (X.a.x + 255.0)) / (255.0 * (259.0 - X.a.x));
	return vec4f(factor * (hsbToRgb(c) - vec3f(0.5)) + vec3f(0.5), 1.0);
}`,Hm=vs+`
@fragment fn fs(in: VOut) -> @location(0) vec4f {
	let q = vec2i(in.pos.xy);
	let bloom = textureLoad(texA, q, 0);
	if (X.a.x > 0.5) { return bloom; }
	return bloom + textureLoad(src, q, 0);
}`;function Xm(s,p,z,L=!1){const O=GPUShaderStage.FRAGMENT,E=s.createBindGroupLayout({entries:[{binding:0,visibility:O,buffer:{}},{binding:1,visibility:O,texture:{}},{binding:2,visibility:O,sampler:{}},{binding:3,visibility:O,texture:{sampleType:"depth"}}]}),F=_=>s.createBindGroupLayout({entries:[{binding:0,visibility:O,buffer:{}},{binding:1,visibility:O,texture:{sampleType:"depth",multisampled:_}}]}),ie=s.createBindGroupLayout({entries:[{binding:0,visibility:O,buffer:{}},{binding:1,visibility:O,texture:{}},{binding:2,visibility:O,sampler:{}},{binding:3,visibility:O,texture:{sampleType:"depth"}},{binding:4,visibility:O,texture:{}},{binding:5,visibility:O,texture:{}}]}),Se={lensFlare:Nm,blur:qm,depthOfField:Vm,bloomCB:Wm,bloomComp:Hm},te=new Map,N=(_,H)=>{let _e=te.get(_);return _e||(_e=s.createRenderPipeline({label:`post.${_}`,layout:s.createPipelineLayout({bindGroupLayouts:[Se[_]?ie:E]}),vertex:{module:s.createShaderModule({code:H}),entryPoint:"vs"},fragment:{module:s.createShaderModule({code:H}),entryPoint:"fs",targets:[{format:p}]},primitive:{topology:"triangle-list"}}),te.set(_,_e)),_e},ce=new Map,V=_=>{let H=ce.get(_);if(!H){const _e=F(_),he=L?go(md(_),"dep","P.p.x"):md(_);H={l:_e,p:s.createRenderPipeline({label:`postDepth${_}x`,layout:s.createPipelineLayout({bindGroupLayouts:[_e]}),vertex:{module:s.createShaderModule({code:he}),entryPoint:"vs"},fragment:{module:s.createShaderModule({code:he}),entryPoint:"fs",targets:[]},primitive:{topology:"triangle-list"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"always"}})},ce.set(_,H)}return H},X=s.createSampler({magFilter:"linear",minFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"}),ye=16,l=256,Ee=s.createBuffer({size:l*ye,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),J=s.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});let R=null,D=null,A=!1,G;const xe=new Map,ke=s.createTexture({size:[1,1],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});s.queue.writeTexture({texture:ke},new Uint8Array([0,0,0,255]),{bytesPerRow:4},[1,1]);const se=ke.createView();function Fe(_){if(!_)return null;let H=xe.get(_);if(H)return H.view?{view:H.view,w:H.w,h:H.h}:null;H={tex:null,view:null,w:1,h:1},xe.set(_,H);const _e=H;return fetch(_).then(he=>{if(!he.ok)throw new Error(`${he.status} ${_}`);return he.blob()}).then(he=>createImageBitmap(he)).then(he=>{if(xe.get(_)!==_e){he.close();return}const ze=s.createTexture({size:[he.width,he.height],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});s.queue.copyExternalImageToTexture({source:he},{texture:ze},[he.width,he.height]),_e.tex=ze,_e.view=ze.createView(),_e.w=he.width,_e.h=he.height,he.close(),z?.()}).catch(he=>console.warn("[gpu] post stage image failed:",he?.message||he)),null}function je(){if(D){for(const _ of D.tex)_.destroy();D=null}}function Je(_,H){if(D&&D.w===_&&D.h===H)return;je();const _e=[0,1].map(()=>s.createTexture({size:[_,H],format:p,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT}));D={w:_,h:H,tex:_e,view:_e.map(he=>he.createView())}}function T(){if(je(),!!R){for(const _ of R.tex)_.destroy();R.d.destroy(),R=null}}function De(_,H){if(R&&R.w===_&&R.h===H)return;T();const _e=[0,1].map(()=>s.createTexture({size:[_,H],format:p,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_DST})),he=s.createTexture({size:[_,H],format:"depth24plus",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT});R={w:_,h:H,tex:_e,view:_e.map(ze=>ze.createView()),d:he,dv:he.createView()}}let ee=!1,lt=!1;const Qe=()=>(G===void 0&&!ee&&(ee=!0,import("./glslbridge-BEnFq_oc.js").then(_=>{if(!lt)try{G=_.createGlslBridge(s,p,z,L)}catch(H){G=null,console.warn("[gpu] glsl post stages:",H?.message||H)}}).catch(_=>{G=null,console.warn("[gpu] glsl post stages:",_?.message||_)}).finally(()=>z?.())),G??null),it=_=>_.type!=="glsl"||Qe()?!0:(G===null&&!A&&(A=!0,console.warn('[gpu] post stage "glsl" needs WebGL2 in this worker (skipped on WebGPU)')),!1);function fe(_,H){return De(_,H),R.view[1]}const ae=_=>_.some(it);function Ie(_,H,_e,he,ze,ot){De(he,ze);const Y=H.filter(it).slice(0,ye-3);if(Y.some(Ce=>Ce.type==="silhouette"||Ce.type==="depthOfField")){const Ce=ot.samples>1,le=V(Ce);s.queue.writeBuffer(J,0,new Float32Array([2*Math.LN2/Math.max(ot.logCoef,1e-9),1/Math.log2(Vd-Oa+1),Oa,0]));const ut=_.beginRenderPass({colorAttachments:[],depthStencilAttachment:{view:R.dv,depthLoadOp:"clear",depthClearValue:1,depthStoreOp:"store"}});ut.setPipeline(le.p),ut.setBindGroup(0,s.createBindGroup({layout:le.l,entries:[{binding:0,resource:{buffer:J}},{binding:1,resource:ot.depthTex.createView({aspect:"depth-only"})}]})),ut.draw(3),ut.end()}const P=new Float32Array(l/4*ye);let C=0;const pe=Ce=>{P[Ce+16]=he,P[Ce+17]=ze,P[Ce+18]=1/he,P[Ce+19]=1/ze},U=(Ce,le,ut,vt,Ve,At,ht,Ot,mr)=>{const sn=C*(l/4);P.set(le,sn),P.set(ut,sn+4),P.set(vt,sn+8),P.set(Ve,sn+12),pe(sn);const Ii=s.createBindGroup({layout:ie,entries:[{binding:0,resource:{buffer:Ee,offset:C*l,size:80}},{binding:1,resource:At},{binding:2,resource:X},{binding:3,resource:R.dv},{binding:4,resource:Ot},{binding:5,resource:mr}]});C++;const yr=_.beginRenderPass({colorAttachments:[{view:ht,loadOp:"clear",clearValue:{r:0,g:0,b:0,a:0},storeOp:"store"}]});yr.setPipeline(N(Ce,Se[Ce])),yr.setBindGroup(0,Ii),yr.draw(3),yr.end()};let Re=R.view[1];for(let Ce=0;Ce<Y.length;Ce++){const le=Y[Ce];if(le.type==="glsl"){let Ve=Ce;for(;Ve+1<Y.length&&Y[Ve+1].type==="glsl";)Ve++;s.queue.writeBuffer(Ee,0,P,0,C*(l/4));const At=Qe()?.run(_,Y.slice(Ce,Ve+1),Re,R.tex[Ve&1],he,ze,{...ot,fovy:ot.fovy??50*Math.PI/180});if(At&&(_=At,Re=R.view[Ve&1]),Ce=Ve,Ce===Y.length-1){const ht=C*(l/4);P[ht+4]=1;const Ot=s.createBindGroup({layout:E,entries:[{binding:0,resource:{buffer:Ee,offset:C*l,size:48}},{binding:1,resource:Re},{binding:2,resource:X},{binding:3,resource:R.dv}]});C++;const mr=_.beginRenderPass({colorAttachments:[{view:_e,loadOp:"clear",clearValue:{r:0,g:0,b:0,a:0},storeOp:"store"}]});mr.setPipeline(N("brightness",bd)),mr.setBindGroup(0,Ot),mr.draw(3),mr.end()}continue}const ut=Ce===Y.length-1,vt=ut?_e:R.view[Ce&1];if(le.type==="lensFlare"){const Ve=Fe(le.dirt),At=Fe(le.star);U("lensFlare",[le.intensity,le.distortion,le.ghostDispersal,le.haloWidth],[Ve?le.dirtAmount:0,le.space?1:0,le.camrot,ot.dpr],[le.sun[0],le.sun[1],Ve?Ve.w:1,Ve?Ve.h:1],[le.earth[0],le.earth[1],le.earth[2],0],Re,vt,Ve?.view??se,At?.view??se)}else if(le.type==="depthOfField"){Je(he,ze),U("blur",[le.delta,le.sigma,le.stepSize,0],[0,0,0,ot.dpr],[0,0,0,0],[0,0,0,0],Re,D.view[0],se,se),U("blur",[le.delta,le.sigma,le.stepSize,1],[0,0,0,ot.dpr],[0,0,0,0],[0,0,0,0],D.view[0],D.view[1],se,se);const Ve=le.earth,At=le.tan??[1,1];U("depthOfField",[le.focalDistance,le.near,le.far,Ve?1:0],[0,0,0,ot.dpr],Ve?Ve.slice(0,4):[0,0,0,0],[At[0],At[1],0,0],Re,vt,D.view[1],se)}else if(le.type==="cesiumBloom")Je(he,ze),U("bloomCB",[le.contrast,le.brightness,0,0],[0,0,0,ot.dpr],[0,0,0,0],[0,0,0,0],Re,D.view[0],se,se),U("blur",[le.delta,le.sigma,le.stepSize,0],[0,0,0,ot.dpr],[0,0,0,0],[0,0,0,0],D.view[0],D.view[1],se,se),U("blur",[le.delta,le.sigma,le.stepSize,1],[0,0,0,ot.dpr],[0,0,0,0],[0,0,0,0],D.view[1],D.view[0],se,se),U("bloomComp",[le.glowOnly?1:0,0,0,0],[0,0,0,ot.dpr],[0,0,0,0],[0,0,0,0],Re,vt,D.view[0],se);else{const Ve=C*(l/4);le.type==="silhouette"?(P.set(le.color,Ve),P[Ve+4]=le.length):le.type==="grey"?P[Ve+4]=le.gradations:le.type==="brightness"&&(P[Ve+4]=le.value),P[Ve+5]=ot.frame,P[Ve+6]=ot.dpr,P[Ve+8]=he,P[Ve+9]=ze,P[Ve+10]=1/he,P[Ve+11]=1/ze;const At=le.type==="silhouette"?Dm:le.type==="grey"?km:le.type==="brightness"?bd:Im,ht=s.createBindGroup({layout:E,entries:[{binding:0,resource:{buffer:Ee,offset:C*l,size:48}},{binding:1,resource:Re},{binding:2,resource:X},{binding:3,resource:R.dv}]});C++;const Ot=_.beginRenderPass({colorAttachments:[{view:vt,loadOp:"clear",clearValue:{r:0,g:0,b:0,a:0},storeOp:"store"}]});Ot.setPipeline(N(le.type,At)),Ot.setBindGroup(0,ht),Ot.draw(3),Ot.end()}Re=R.view[Ce&1]}return s.queue.writeBuffer(Ee,0,P,0,C*(l/4)),_}function et(){lt=!0,G?.dispose(),G=null,T(),Ee.destroy(),J.destroy(),ke.destroy();for(const _ of xe.values())_.tex?.destroy();xe.clear(),te.clear(),ce.clear()}return{target:fe,drawable:ae,encode:Ie,dispose:et,bytes:()=>(R?R.w*R.h*12:0)+(D?D.w*D.h*8:0)}}const $m={linear:0,reinhard:1,aces:2,agx:3,filmic:4},Rf=`@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
	let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
	return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}`,Af=`struct PostP { b: vec4f, vig: vec4f, size: vec4f, dir: vec4f, tm: vec4f, lut: vec4f, gr: vec4f };
@group(0) @binding(0) var<uniform> U: PostP;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var smp: sampler;
fn graded(c: vec4f) -> vec3f { if (U.gr.w < 0.5) { return c.rgb; } return c.rgb * mix(U.gr.rgb, vec3f(1.0), 1.0 - c.a); }
`,jm=Af+Rf+`
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	let p = vec2i(pos.xy) * 2;
	let c = (graded(textureLoad(src, p, 0)) + graded(textureLoad(src, p + vec2i(1, 0), 0)) + graded(textureLoad(src, p + vec2i(0, 1), 0)) + graded(textureLoad(src, p + vec2i(1, 1), 0))) * 0.25;
	let l = dot(c, vec3f(0.2126, 0.7152, 0.0722));
	let k = max(l - U.b.x, 0.0) / max(l, 1e-4);
	return vec4f(c * k, 1.0);
}`,Ym=Af+Rf+`
const W = array<f32, 5>(0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	let ts = 1.0 / vec2f(textureDimensions(src));
	let uv = pos.xy * ts;
	var s = textureSample(src, smp, uv).rgb * W[0];
	for (var i = 1; i < 5; i++) { let d = U.dir.xy * f32(i) * ts; s += textureSample(src, smp, uv + d).rgb * W[i]; s += textureSample(src, smp, uv - d).rgb * W[i]; }
	return vec4f(s, 1.0);
}`,Km=Af+`@group(0) @binding(3) var bloom: texture_2d<f32>;
@group(0) @binding(4) var lut: texture_2d<f32>;
`+Rf+`
fn tmReinhard(x: vec3f) -> vec3f { return x / (1.0 + x); }
fn tmAces(x: vec3f) -> vec3f { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0)); }
fn tmFilmic(x: vec3f) -> vec3f {   // Hable（Uncharted 2）・白点 11.2
	let A = 0.15; let B = 0.50; let C = 0.10; let D = 0.20; let E = 0.02; let F = 0.30; let W = 11.2;
	let c = ((x * (A * x + C * B) + D * E) / (x * (A * x + B) + D * F)) - E / F;
	let w = ((W * (A * W + C * B) + D * E) / (W * (A * W + B) + D * F)) - E / F;
	return clamp(c / w, vec3f(0.0), vec3f(1.0));
}
fn tmAgx(c0: vec3f) -> vec3f {   // AgX の最小版＝入出力の行列と 6 次の S 字（GL2 と同じ係数）
	let IN = mat3x3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
	let OUT = mat3x3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
	var c = IN * c0;
	c = clamp((log2(max(c, vec3f(1e-10))) + 12.47393) / 16.5, vec3f(0.0), vec3f(1.0));
	let x2 = c * c; let x4 = x2 * x2;
	c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
	return clamp(OUT * c, vec3f(0.0), vec3f(1.0));
}
fn tonemap(c0: vec3f) -> vec3f {
	let c = c0 * U.tm.y;
	let m = i32(U.tm.x + 0.5);
	if (m == 1) { return tmReinhard(c); }
	if (m == 2) { return tmAces(c); }
	if (m == 3) { return tmAgx(c); }
	if (m == 4) { return tmFilmic(c); }
	return clamp(c, vec3f(0.0), vec3f(1.0));
}
fn fxaa(fc: vec2f, inv: vec2f) -> vec3f {   // FXAA 3.11 の簡約版（GL2 の depthout.js と同じ式）
	let SPAN = 8.0; let RMIN = 1.0 / 128.0; let RMUL = 1.0 / 8.0;
	let L = vec3f(0.299, 0.587, 0.114);
	let rgbM = textureSample(src, smp, fc * inv).rgb;
	let lNW = dot(textureSample(src, smp, (fc + vec2f(-1.0, -1.0)) * inv).rgb, L); let lNE = dot(textureSample(src, smp, (fc + vec2f(1.0, -1.0)) * inv).rgb, L);
	let lSW = dot(textureSample(src, smp, (fc + vec2f(-1.0, 1.0)) * inv).rgb, L); let lSE = dot(textureSample(src, smp, (fc + vec2f(1.0, 1.0)) * inv).rgb, L); let lM = dot(rgbM, L);
	let lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))); let lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
	var dir = vec2f(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
	let red = max((lNW + lNE + lSW + lSE) * (0.25 * RMUL), RMIN); let rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
	dir = min(vec2f(SPAN), max(vec2f(-SPAN), dir * rcp)) * inv;
	let uv = fc * inv;
	let a = 0.5 * (textureSample(src, smp, uv + dir * (1.0 / 3.0 - 0.5)).rgb + textureSample(src, smp, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
	let b = a * 0.5 + 0.25 * (textureSample(src, smp, uv - dir * 0.5).rgb + textureSample(src, smp, uv + dir * 0.5).rgb);
	let lB = dot(b, L);
	if (lB < lMin || lB > lMax) { return a; }
	return b;
}
fn lut3(c0: vec3f) -> vec3f {   // 帯＝x に B の板×size＋R・y に G
	let n = U.lut.x; let c = clamp(c0, vec3f(0.0), vec3f(1.0));
	let bb = c.b * (n - 1.0); let b0 = floor(bb); let b1 = min(b0 + 1.0, n - 1.0); let f = bb - b0;
	let x = (c.r * (n - 1.0) + 0.5) / (n * n); let y = (c.g * (n - 1.0) + 0.5) / n;
	return mix(textureSample(lut, smp, vec2f(b0 / n + x, y)).rgb, textureSample(lut, smp, vec2f(b1 / n + x, y)).rgb, f);
}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
	let uv = pos.xy * U.size.zw;
	var c = textureLoad(src, vec2i(pos.xy), 0);
	if (U.tm.w > 0.5) { c = vec4f(fxaa(pos.xy, U.size.zw), c.a); }
	if (U.gr.w > 0.5) { c = vec4f(graded(c), 1.0); }   // 夜の色（窓の印の所は掛けない）
	if (U.b.y > 0.0) { c = vec4f(c.rgb + textureSample(bloom, smp, uv).rgb * U.b.y, c.a); }
	if (U.tm.z > 0.5) { c = vec4f(tonemap(c.rgb), c.a); }
	if (U.lut.z > 0.5) { c = vec4f(mix(c.rgb, lut3(c.rgb), U.lut.y), c.a); }
	if (U.vig.w > 0.5) { let d = length(uv - 0.5) * 1.41421356; c = vec4f(c.rgb * (1.0 - U.vig.x * smoothstep(U.vig.y - U.vig.z, U.vig.y, d)), c.a); }
	return c;
}`;function Qm(s,p,z,L=!1){const O=GPUShaderStage.FRAGMENT,E=s.createBindGroupLayout({entries:[{binding:0,visibility:O,buffer:{}},{binding:1,visibility:O,texture:{}},{binding:2,visibility:O,sampler:{}}]}),F=s.createBindGroupLayout({entries:[{binding:0,visibility:O,buffer:{}},{binding:1,visibility:O,texture:{}},{binding:2,visibility:O,sampler:{}},{binding:3,visibility:O,texture:{}},{binding:4,visibility:O,texture:{}}]}),ie=(T,De,ee)=>s.createRenderPipeline({label:"postfx",layout:s.createPipelineLayout({bindGroupLayouts:[De]}),vertex:{module:s.createShaderModule({code:T}),entryPoint:"vs"},fragment:{module:s.createShaderModule({code:T}),entryPoint:"fs",targets:[{format:ee}]},primitive:{topology:"triangle-list"}}),Se=ie(jm,E,"rgba8unorm"),te=ie(Ym,E,"rgba8unorm"),N=ie(Km,F,p),ce=s.createSampler({magFilter:"linear",minFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"}),V=[0,1,2,3].map(()=>s.createBuffer({size:112,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}));let X=null;function ye(T,De){if(X&&X.w===T&&X.h===De)return;l();const ee=Math.max(1,Math.ceil(T/2)),lt=Math.max(1,Math.ceil(De/2)),Qe=s.createTexture({size:[T,De],format:p,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),it=[0,1,2].map(()=>s.createTexture({size:[ee,lt],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT}));X={w:T,h:De,hw:ee,hh:lt,scratch:Qe,half:it,sv:Qe.createView(),hv:it.map(fe=>fe.createView())}}function l(){if(X){X.scratch.destroy();for(const T of X.half)T.destroy();X=null}}const Ee=new Float32Array(28);let J=[1,1,1,0];function R(T,De,ee,lt,Qe,it=[0,1,0,0],fe=[1,0,0,0]){Ee.set(De,0),Ee.set(ee,4),Ee.set(lt,8),Ee.set(Qe,12),Ee.set(it,16),Ee.set(fe,20),Ee.set(J,24),s.queue.writeBuffer(V[T],0,Ee)}let D=null,A=null;const G=()=>(A??=s.createTexture({size:[1,1],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING}),A.createView());function xe(){D&&(D.tex?.destroy(),D=null)}function ke(T){if(!T){xe();return}if(D&&D.url===T.url&&D.size===T.size)return;xe();const De=D={url:T.url,size:T.size,tex:null,view:null,n:0,ready:!1};Tv(T.url,T.size).then(ee=>{D===De&&(De.tex=s.createTexture({size:[ee.size*ee.size,ee.size],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),s.queue.writeTexture({texture:De.tex},ee.data,{bytesPerRow:ee.size*ee.size*4},{width:ee.size*ee.size,height:ee.size}),De.view=De.tex.createView(),De.n=ee.size,De.ready=!0,z?.())}).catch(ee=>{console.warn("[gpu] post lut load failed:",ee?.message||ee)})}let se=null;function Fe(T,De,ee,lt,Qe,it){ye(ee,lt);const fe=Qe.stages?.length&&it?Qe.stages:null;fe?se??=Xm(s,p,z,L):se&&(se.dispose(),se=null);const ae=!!(fe&&se.drawable(fe)),Ie=Qe.bloom,et=Qe.vignette,$=Qe.tonemap,_=Qe.grade;J=_&&_.length>=3?[_[0],_[1],_[2],1]:[1,1,1,0],ke(Qe.lut);const H=!!(Qe.lut&&D&&D.ready&&D.url===Qe.lut.url),_e=[$?$m[$.mode]??2:0,$?$.exposure:1,$?1:0,Qe.fxaa?1:0],he=[H?D.n:1,H?Qe.lut.intensity:0,H?1:0,0];T.copyTextureToTexture({texture:De},{texture:X.scratch},{width:ee,height:lt});const ze=Ie?[Ie.threshold,Ie.strength,Ie.radius,0]:[1,0,1,0],ot=et?[et.strength,et.radius,et.softness,1]:[0,1,.5,0],Y=[ee,lt,1/ee,1/lt],P=(U,Re,Ce)=>{const le=T.beginRenderPass({colorAttachments:[{view:Re,loadOp:"clear",clearValue:{r:0,g:0,b:0,a:0},storeOp:"store"}]});le.setPipeline(U),le.setBindGroup(0,Ce),le.draw(3),le.end()},C=(U,Re)=>s.createBindGroup({layout:E,entries:[{binding:0,resource:{buffer:V[U]}},{binding:1,resource:Re},{binding:2,resource:ce}]});Ie&&(R(0,ze,ot,Y,[0,0,0,0]),P(Se,X.hv[0],C(0,X.sv)),R(1,ze,ot,Y,[Ie.radius,0,0,0]),P(te,X.hv[1],C(1,X.hv[0])),R(2,ze,ot,Y,[0,Ie.radius,0,0]),P(te,X.hv[2],C(2,X.hv[1]))),R(3,ze,ot,Y,[0,0,0,0],_e,he);const pe=s.createBindGroup({layout:F,entries:[{binding:0,resource:{buffer:V[3]}},{binding:1,resource:X.sv},{binding:2,resource:ce},{binding:3,resource:Ie?X.hv[2]:X.sv},{binding:4,resource:H?D.view:G()}]});return P(N,ae?se.target(ee,lt):De.createView(),pe),ae?se.encode(T,fe,De.createView(),ee,lt,it):T}function je(){l(),xe(),A?.destroy(),A=null;for(const T of V)T.destroy();se?.dispose(),se=null}return{encode:Fe,dispose:je,bytes:()=>(X?X.w*X.h*4+X.hw*X.hh*4*3:0)+(se?se.bytes():0)+(D?.ready?D.n*D.n*D.n*4:0)}}const Zm=new Float32Array([0,-1,0,1,1,-1,1,-1,0,1,1,1]),Jm=new Float32Array([0,-1,0,1,1,-1,1,1]),xd=new Uint16Array([0,1,2,2,1,3]),zt=768,eb=148,Hn={base:0,main:1,terrain:2,bld:3,terrainFar:4,user:5,terrainNear:6,terrainFine:7},St=256,Ta=192,yd=3,Xe={normal:0,water:1,seaFb:2,terrain:3,bld:4,contour:5,mesh:6,fadeNormal:7,fadeWater:8,fadeSeaFb:9,fadeBld:10,user:11},pf=12,hd=180,gf=99,tb=254.5/255,Et=1280,Oi=512,vf=16384,ao=4,xl=96,wd=(()=>{const s=[],p=Math.PI*(3-Math.sqrt(5));for(let z=0;z<xl;z++){const L=1-2*(z+.5)/xl,O=Math.sqrt(1-L*L),E=p*z;s.push([O*Math.cos(E),O*Math.sin(E),L])}return s})();function rb(s,p,{k:z=4,sunI:L=20,fill:O=.35}={}){const E=1+.0157*z,F=[36.9/z,86/z,210.9/z],ie=133.8/z,Se=147.2/z,te=.76,N=8,ce=3,V=($,_)=>$[0]*_[0]+$[1]*_[1]+$[2]*_[2],X=($,_,H)=>[$[0]+_[0]*H,$[1]+_[1]*H,$[2]+_[2]*H],ye=$=>Math.hypot($[0],$[1],$[2]),l=($,_,H)=>{const _e=V($,_),he=V($,$)-H*H,ze=_e*_e-he;if(ze<0)return[-1,-1];const ot=Math.sqrt(ze);return[-_e-ot,-_e+ot]},Ee=$=>{const _=Math.max(ye($)-1,0)/z;return[Math.exp(-_/.001256),Math.exp(-_/188e-6)]},J=($,_)=>{const H=V($,_);if(H<0&&V($,$)-H*H<1)return[1e9,1e9];const _e=l($,_,E),he=Math.max(_e[1],0)/ce;let ze=0,ot=0;for(let Y=0;Y<ce;Y++){const P=Ee(X($,_,he*(Y+.5)));ze+=P[0]*he,ot+=P[1]*he}return[ze,ot]},R=($,_,H,_e,he)=>{const ze=V(_,he),ot=3/(16*Math.PI)*(1+ze*ze),Y=te*te,P=3/(8*Math.PI)*(1-Y)*(1+ze*ze)/((2+Y)*Math.pow(1+Y-2*te*ze,1.5)),C=(_e-H)/N;let pe=0,U=0;const Re=[0,0,0],Ce=[0,0,0];for(let le=0;le<N;le++){const ut=X($,_,H+C*(le+.5)),vt=Ee(ut);pe+=vt[0]*C,U+=vt[1]*C;const Ve=J(ut,he),At=pe+Ve[0],ht=U+Ve[1];for(let Ot=0;Ot<3;Ot++){const mr=Math.exp(-(F[Ot]*At+Se*ht));Re[Ot]+=mr*vt[0]*C,Ce[Ot]+=mr*vt[1]*C}}return[0,1,2].map(le=>(Re[le]*F[le]*ot+Ce[le]*ie*P)*L)},D=[p[0],p[1],p[2]],A=ye(D);for(let $=0;$<3;$++)D[$]/=A;const G=[D[2],0,-D[0]],xe=ye(G),ke=xe>1e-6?G.map($=>$/xe):[1,0,0],se=[D[1]*ke[2]-D[2]*ke[1],D[2]*ke[0]-D[0]*ke[2],D[0]*ke[1]-D[1]*ke[0]],Fe=D.map($=>$*(1+1e-6)),je=V(D,s),Je=J(Fe,s),De=[0,1,2].map($=>Math.exp(-(F[$]*Je[0]+Se*Je[1]))).map($=>L*$),ee=new Array(xl),lt=4*Math.PI/xl;let Qe=[0,0,0];for(let $=0;$<xl;$++){const _=wd[$];if(_[2]<=0){ee[$]=null;continue}const H=[0,1,2].map(he=>ke[he]*_[0]+se[he]*_[1]+D[he]*_[2]),_e=l(Fe,H,E);ee[$]=R(Fe,H,0,Math.max(_e[1],0),s);for(let he=0;he<3;he++)Qe[he]+=ee[$][he]*_[2]*lt}const it=[0,1,2].map($=>.3/Math.PI*(De[$]*Math.max(je,0)+Qe[$]));for(let $=0;$<xl;$++)ee[$]||(ee[$]=it);const fe=$=>{const[_,H,_e]=$;return[.282095,.488603*H,.488603*_e,.488603*_,1.092548*_*H,1.092548*H*_e,.315392*(3*_e*_e-1),1.092548*_*_e,.546274*(_*_-H*H)]},ae=[Math.PI,2*Math.PI/3,2*Math.PI/3,2*Math.PI/3,Math.PI/4,Math.PI/4,Math.PI/4,Math.PI/4,Math.PI/4],Ie=new Float32Array(36);for(let $=0;$<xl;$++){const _=fe(wd[$]);for(let H=0;H<9;H++)for(let _e=0;_e<3;_e++)Ie[H*4+_e]+=ee[$][_e]*_[H]*lt}const et=Math.max((De[0]+De[1]+De[2])/3*Math.max(je,.6)+(Qe[0]+Qe[1]+Qe[2])/3,L*.03);for(let $=0;$<9;$++)for(let _=0;_<3;_++)Ie[$*4+_]*=ae[$]/et;return Ie[3]=O,{sh:Ie,lp:Float32Array.of(De[0]/et,De[1]/et,De[2]/et,0),Eref:et}}async function nb(s,p={}){if(tv(p.meshLod||1),rv(p.meshRange||0),nv(p.meshLodZ0||15,p.meshLodZ||1),typeof navigator>"u"||!navigator.gpu)throw new Error("WebGPU unavailable");const z=performance.now(),L=iv(p.powerPreference??lv()),O=e=>navigator.gpu.requestAdapter(e).catch(t=>(console.warn("[gpu] requestAdapter threw:",t?.message||t),null));let E=await O(L);for(let e=1,t=300;!E&&e<(p.adapterTries||2);e++,t*=2)console.warn(`[gpu] requestAdapter returned null = retrying in ${t} ms`),await new Promise(i=>setTimeout(i,t)),E=await O(L);if(!E&&L&&Object.keys(L).length&&(console.warn("[gpu] still no adapter = retrying without powerPreference"),E=await O()),!E)throw new Error("WebGPU adapter unavailable (requestAdapter kept returning null)");const F=performance.now(),ie=E.info||{},Se=[ie.vendor,ie.architecture,ie.device,ie.description].filter(Boolean).join(" ")||"unknown",te=!p.noTQ&&!!(E.features&&E.features.has&&E.features.has("timestamp-query")),N=[];te&&N.push("timestamp-query"),E.features?.has?.("float32-blendable")&&N.push("float32-blendable");const ce=p.depthRZ??!/[?&]depth=log/.test(globalThis.location?.search||""),V=ce&&!!E.features?.has?.("depth32float-stencil8");V&&N.push("depth32float-stencil8"),console.log(`[gpu] depth=${V?"rz":"log"}: ${ce?V?"reversed float depth (near/w, depth32float-stencil8, no frag_depth)":"depth32float-stencil8 not available = log depth":"log depth (?depth=log)"}`);const X=E.limits||{},ye={...N.length?{requiredFeatures:N}:{},requiredLimits:{maxTextureDimension2D:X.maxTextureDimension2D||8192,...X.maxStorageBufferBindingSize?{maxStorageBufferBindingSize:X.maxStorageBufferBindingSize}:{},...X.maxBufferSize?{maxBufferSize:X.maxBufferSize}:{},...X.maxSampledTexturesPerShaderStage?{maxSampledTexturesPerShaderStage:X.maxSampledTexturesPerShaderStage}:{},...X.maxSamplersPerShaderStage?{maxSamplersPerShaderStage:X.maxSamplersPerShaderStage}:{}}},l=await E.requestDevice(ye).catch(async e=>(console.warn("[gpu] requestDevice with adapter limits failed = retrying with default limits:",e?.message||e),E.requestDevice(N.length?{requiredFeatures:N}:{}))),Ee=performance.now(),J=s.getContext("webgpu");if(!J)throw new Error("webgpu context unavailable");const R=navigator.gpu.getPreferredCanvasFormat();J.configure({device:l,format:R,alphaMode:"opaque",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});let D=!1;const A=e=>{e!==D&&(D=e,J.configure({device:l,format:R,alphaMode:e?"premultiplied":"opaque",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC}))},G=R==="bgra8unorm",xe=e=>{const t=e.error,i=String(t?.message||t||"");console.error("[gpu] uncaptured:",i);const n=t?.constructor?.name||"",o=typeof GPUOutOfMemoryError<"u"&&t instanceof GPUOutOfMemoryError||n==="GPUOutOfMemoryError"?"oom":typeof GPUInternalError<"u"&&t instanceof GPUInternalError||n==="GPUInternalError"?"internal":"validation";try{p.onDeviceError?.(o,i)}catch{}};l.addEventListener?l.addEventListener("uncapturederror",xe):"onuncapturederror"in l&&(l.onuncapturederror=xe);const ke=[];let se=0;const Fe=(e,t)=>{const i=`${e}: ${t}`;ke.push(i),console.error("[gpu] "+i)},je=new Set(["terrain","building","mesh","meshTex","meshTexFast","terrainSh","buildingSh","meshSh","meshTexSh","terrainClip","buildingClip","meshClip","meshTexClip","terrainShClip","buildingShClip","meshShClip","meshTexShClip"]),Je=p.fragDepth!==!1,T=(e,t)=>{p.lineDbg&&(e=D1(e,p.lineDbg)),p.elevCheap===!0&&(e=A1(e)),p.gndFast===!1&&(e=Ju(e)),V?e=Aa(e,t):Je&&je.has(t)&&(e=sd(e,t));const i=l.createShaderModule({code:e});return i.getCompilationInfo&&i.getCompilationInfo().then(n=>{for(const o of n.messages||[])o.type==="error"&&Fe(`WGSL ${t}`,`${o.lineNum}:${o.linePos} ${o.message}`)}),i};l.pushErrorScope("validation");const De=16;let ee=te?{qs:l.createQuerySet({type:"timestamp",count:De}),resolve:l.createBuffer({size:De*8,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),staging:Array.from({length:3},()=>({buf:l.createBuffer({size:De*8,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),busy:!1,spans:null,n:0})),idx:0,spans:[],ready:[]}:null;function lt(e){console.warn("[gpu] timestamp-query disabled (unavailable in this environment):",e&&(e.message||e));try{ee&&ee.qs.destroy&&ee.qs.destroy()}catch{}ee=null}function Qe(e){if(!ee||ee.idx+2>De)return;const t=ee.idx;return ee.idx+=2,ee.spans.push({tag:e,i0:t}),{querySet:ee.qs,beginningOfPassWriteIndex:t,endOfPassWriteIndex:t+1}}const it={color:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"},alpha:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"}},fe=p.msaa1?1:4,ae=!!p.lazyPipes,Ie=p.meshCull===1?"front":p.meshCull===2?"back":"none",et=p.meshLiteFs||0;et>0&&console.log(`[gpu] meshlitefs=${et}: lite fragment shader while moving (${et>=2?"vertex depth":"frag_depth"})`);const $=!!p.meshSort,_={atmosphere:!1,pbr:!1,ao:!1,...p.fx||{}},H=V?"depth32float-stencil8":"depth24plus-stencil8",_e=V?0:1,he=V?"greater-equal":"less-equal",ze={format:R,blend:it},ot=l.createShaderModule({label:"alphaOne",code:`@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return vec4f(p * 2.0 - 1.0, 0.0, 1.0); }
@fragment fn fs() -> @location(0) vec4f { return vec4f(0.0, 0.0, 0.0, 1.0); }`}),Y={format:R,blend:{color:{srcFactor:"one",dstFactor:"zero",operation:"add"},alpha:{srcFactor:"one",dstFactor:"zero",operation:"add"}}},P=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,C=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{}},{binding:1,visibility:P,texture:{sampleType:"float"}},{binding:2,visibility:P,sampler:{type:"filtering"}},{binding:3,visibility:P,texture:{sampleType:"float"}},{binding:4,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:5,visibility:GPUShaderStage.FRAGMENT,buffer:{}},{binding:6,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:7,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:8,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:9,visibility:GPUShaderStage.FRAGMENT,buffer:{}},{binding:10,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}},{binding:11,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:12,visibility:P,texture:{sampleType:"float"}},{binding:13,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float",viewDimension:"cube"}},{binding:14,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}}]}),pe=[{binding:1,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:2,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}}],U=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{}},...pe]}),Re=l.createPipelineLayout({bindGroupLayouts:[C,U]}),Ce=l.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,buffer:{}},{binding:1,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:2,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:3,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:4,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:5,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}}]}),le=l.createPipelineLayout({bindGroupLayouts:[C,U,Ce]}),ut=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{hasDynamicOffset:!0}}]}),vt=l.createPipelineLayout({bindGroupLayouts:[C,U,ut]}),Ve=l.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}},{binding:1,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}}]}),At={binding:gf,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},ht=l.createBindGroupLayout({entries:[...[0,1,2,3,4,5].map(e=>e===0?{binding:0,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}}:{binding:e,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}}),At]}),Ot=l.createPipelineLayout({bindGroupLayouts:[C,U,ut,ht]}),mr=T(La,"fill"),sn=T(us,"line"),Ii=T(ss(us,"LINE_X"),"line"),yr=T(Mf,"globe"),qa=T(ka,"terrain"),fi=T(ds,"building"),ui=T(I1,"contour"),We=T(ps,"mesh"),Zt=et>0?T(N1,et>=2?"meshLite":"mesh"):null,Ni=T(hl,"meshTex"),Bn=p.meshFast!==!1,Fn=Bn?p.meshFastCull===0?"none":p.meshFastCull===2?"front":"back":"none",hr=Bn?T(q1,"meshTexFast"):null,vo=T(W1,"meshSil"),Pl=T(H1,"rasterAtlas"),Jt=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{hasDynamicOffset:!0}}]}),$n=l.createPipelineLayout({bindGroupLayouts:[Jt,Ve]}),mo=T(yf,"atlasFill"),bo=l.createPipelineLayout({bindGroupLayouts:[C,U,Jt]}),di=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{hasDynamicOffset:!0}},{binding:1,visibility:GPUShaderStage.FRAGMENT,buffer:{}},...[2,3,4,5].map(e=>({binding:e,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}})),{binding:6,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}}]}),xo=p.shedFoot!==!1?T(ed,"atlasFoot"):null,Sl=[{arrayStride:8,attributes:[{shaderLocation:0,offset:0,format:"float32x2"}]},{arrayStride:8,attributes:[{shaderLocation:1,offset:0,format:"float32x2"}]}],Lt={format:H,depthWriteEnabled:!1,depthCompare:"always"},Gn={format:H,depthWriteEnabled:!1,depthCompare:he},pi={format:H,depthWriteEnabled:!0,depthCompare:he},Yr={...pi,depthBias:V?-4:4,depthBiasSlopeScale:V?-1:1},an={compare:"always",failOp:"keep",depthFailOp:"keep",passOp:"replace"},Vt={...pi,stencilFront:an,stencilBack:an,stencilWriteMask:128},gi={...Vt,depthWriteEnabled:!1},yo={compare:"not-equal",failOp:"keep",depthFailOp:"keep",passOp:"keep"},ho={...Lt,stencilFront:yo,stencilBack:yo,stencilReadMask:128,stencilWriteMask:0},Tn=[{arrayStride:8,attributes:[{shaderLocation:0,offset:0,format:"float32x2"}]},{arrayStride:4,attributes:[{shaderLocation:1,offset:0,format:"unorm8x4"}]}],jn=[{arrayStride:8,stepMode:"vertex",attributes:[{shaderLocation:0,offset:0,format:"float32x2"}]},{arrayStride:8,stepMode:"instance",attributes:[{shaderLocation:1,offset:0,format:"float32x2"}]},{arrayStride:8,stepMode:"instance",attributes:[{shaderLocation:2,offset:0,format:"float32x2"}]},{arrayStride:4,stepMode:"instance",attributes:[{shaderLocation:3,offset:0,format:"unorm8x4"}]},{arrayStride:4,stepMode:"instance",attributes:[{shaderLocation:4,offset:0,format:"float32"}]},{arrayStride:12,stepMode:"instance",attributes:[{shaderLocation:5,offset:0,format:"float32x3"}]}],vi=[jn[0],jn[1],jn[2],{arrayStride:8,stepMode:"instance",attributes:[{shaderLocation:3,offset:0,format:"unorm8x4"},{shaderLocation:4,offset:4,format:"float32"}]},jn[5],{arrayStride:8,stepMode:"instance",attributes:[{shaderLocation:6,offset:0,format:"float32x2"}]},{arrayStride:8,stepMode:"instance",attributes:[{shaderLocation:7,offset:0,format:"float32x2"}]},{arrayStride:8,stepMode:"instance",attributes:[{shaderLocation:8,offset:0,format:"float32x2"}]}],ar=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{}},{binding:1,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:2,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}},{binding:3,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:4,visibility:GPUShaderStage.FRAGMENT,buffer:{}},{binding:5,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:6,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:7,visibility:GPUShaderStage.FRAGMENT,buffer:{}},{binding:8,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:9,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:10,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:11,visibility:GPUShaderStage.FRAGMENT,buffer:{}},{binding:12,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:13,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}}]}),Bl=l.createPipelineLayout({bindGroupLayouts:[ar]}),_n=l.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:1,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}},{binding:2,visibility:GPUShaderStage.FRAGMENT,buffer:{}},{binding:3,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}}]}),Kr=l.createPipelineLayout({bindGroupLayouts:[C,U,_n]}),zn=T(k1,"sky"),Fl=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{}}]}),wo=l.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX,buffer:{}}]}),Mr=l.createPipelineLayout({bindGroupLayouts:[Fl]}),Po=l.createPipelineLayout({bindGroupLayouts:[Fl,wo]}),So=[{arrayStride:32,stepMode:"instance",attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x4"},{shaderLocation:2,offset:28,format:"float32"}]}],Or=T(Cd,"overlay"),Yn=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{hasDynamicOffset:!0}},{binding:1,visibility:P,texture:{sampleType:"float"}},{binding:2,visibility:P,sampler:{type:"filtering"}},{binding:3,visibility:P,texture:{sampleType:"float"}},{binding:12,visibility:P,texture:{sampleType:"float"}}]}),qi=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{hasDynamicOffset:!0}},...pe]}),mi=l.createPipelineLayout({bindGroupLayouts:[Yn,qi]}),Gl={format:H,depthWriteEnabled:!1,depthCompare:"always",stencilFront:{compare:"always",failOp:"keep",depthFailOp:"keep",passOp:"increment-wrap"},stencilBack:{compare:"always",failOp:"keep",depthFailOp:"keep",passOp:"decrement-wrap"},stencilWriteMask:255},Bo={format:H,depthWriteEnabled:!1,depthCompare:"always",stencilFront:{compare:"not-equal",failOp:"keep",depthFailOp:"keep",passOp:"zero"},stencilBack:{compare:"not-equal",failOp:"keep",depthFailOp:"keep",passOp:"zero"},stencilWriteMask:255},Vi={format:H,depthWriteEnabled:!1,depthCompare:"always",stencilFront:{compare:"equal",failOp:"keep",depthFailOp:"keep",passOp:"keep"},stencilBack:{compare:"equal",failOp:"keep",depthFailOp:"keep",passOp:"keep"},stencilWriteMask:0},bs={format:H,depthWriteEnabled:!1,depthCompare:"always",stencilFront:{compare:"not-equal",failOp:"keep",depthFailOp:"keep",passOp:"zero"},stencilBack:{compare:"not-equal",failOp:"keep",depthFailOp:"keep",passOp:"zero"},stencilWriteMask:255},Tl=l.createPipelineLayout({bindGroupLayouts:[Yn,qi,Ce]}),xs=[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]},{arrayStride:4,attributes:[{shaderLocation:1,offset:0,format:"float32"}]},{arrayStride:8,attributes:[{shaderLocation:2,offset:0,format:"float32x2"}]}];function Va(e){const t={count:e},i=(n,o,a,u="fs",d=Re,x="none",c=ze)=>l.createRenderPipeline({label:xt(),layout:d,vertex:{module:n,entryPoint:"vs",buffers:o},fragment:{module:n,entryPoint:u,targets:[c]},primitive:{topology:"triangle-list",cullMode:x},depthStencil:a,multisample:t});return Sn(`main${e}x`,ae,{fillOff:()=>i(mr,Tn,Lt),fillTest:()=>i(mr,Tn,Gn),lineOff:()=>i(Ii,vi,Lt),lineTest:()=>i(Ii,vi,Gn),terrain:()=>i(qa,[{arrayStride:8,attributes:[{shaderLocation:0,offset:0,format:"float32x2"}]}],Yr,"fs",Kr),bld:()=>i(fi,[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]},{arrayStride:4,attributes:[{shaderLocation:1,offset:0,format:"float32"}]},{arrayStride:8,attributes:[{shaderLocation:2,offset:0,format:"float32x2"}]}],Vt,"fs",le),mesh:()=>i(We,[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]},{arrayStride:4,attributes:[{shaderLocation:1,offset:0,format:"snorm8x4"}]}],Vt,"fs",vt,"none",Y),meshCull:()=>i(We,[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]},{arrayStride:4,attributes:[{shaderLocation:1,offset:0,format:"snorm8x4"}]}],Vt,"fs",vt,Ie,Y),meshLite:()=>Zt?i(Zt,[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]},{arrayStride:4,attributes:[{shaderLocation:1,offset:0,format:"snorm8x4"}]}],Vt,"fs",vt,"front",Y):null,meshTex:()=>i(Ni,[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]},{arrayStride:4,attributes:[{shaderLocation:1,offset:0,format:"snorm8x4"}]},{arrayStride:8,attributes:[{shaderLocation:2,offset:0,format:"float32x2"}]},{arrayStride:4,attributes:[{shaderLocation:3,offset:0,format:"unorm8x4"}]}],Vt,"fs",Ot),meshTexFast:()=>hr?i(hr,[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]},{arrayStride:4,attributes:[{shaderLocation:1,offset:0,format:"snorm8x4"}]},{arrayStride:4,attributes:[{shaderLocation:3,offset:0,format:"unorm8x4"}]}],Vt,"fs",vt,"none",Y):null,meshTexFastCull:()=>hr?i(hr,[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]},{arrayStride:4,attributes:[{shaderLocation:1,offset:0,format:"snorm8x4"}]},{arrayStride:4,attributes:[{shaderLocation:3,offset:0,format:"unorm8x4"}]}],Vt,"fs",vt,Fn,Y):null,meshTexBlend:()=>i(Ni,[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]},{arrayStride:4,attributes:[{shaderLocation:1,offset:0,format:"snorm8x4"}]},{arrayStride:8,attributes:[{shaderLocation:2,offset:0,format:"float32x2"}]},{arrayStride:4,attributes:[{shaderLocation:3,offset:0,format:"unorm8x4"}]}],gi,"fs",Ot),meshSil:()=>i(vo,[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]},{arrayStride:4,attributes:[{shaderLocation:1,offset:0,format:"snorm8x4"}]},{arrayStride:8,attributes:[{shaderLocation:2,offset:0,format:"float32x2"}]},{arrayStride:4,attributes:[{shaderLocation:3,offset:0,format:"unorm8x4"}]}],gi,"fsSil",Ot),contour:()=>i(ui,void 0,Lt),alphaOne:()=>l.createRenderPipeline({label:xt(),layout:"auto",vertex:{module:ot,entryPoint:"vs"},fragment:{module:ot,entryPoint:"fs",targets:[{format:R,writeMask:8}]},primitive:{topology:"triangle-list"},depthStencil:ho,multisample:t}),globe:()=>l.createRenderPipeline({label:xt(),layout:Bl,vertex:{module:yr,entryPoint:"vs"},fragment:{module:yr,entryPoint:"fs",targets:[ze]},primitive:{topology:"triangle-list"},depthStencil:Lt,multisample:t}),wdCover:()=>l.createRenderPipeline({label:xt(),layout:Bl,vertex:{module:yr,entryPoint:"vs"},fragment:{module:yr,entryPoint:"fsWdepr",targets:[ze]},primitive:{topology:"triangle-list"},depthStencil:Bo,multisample:t}),grat:()=>l.createRenderPipeline({label:xt(),layout:Bl,vertex:{module:yr,entryPoint:"vs"},fragment:{module:yr,entryPoint:"fsGrat",targets:[ze]},primitive:{topology:"triangle-list"},depthStencil:Lt,multisample:t}),stars:()=>l.createRenderPipeline({label:xt(),layout:Mr,vertex:{module:zn,entryPoint:"vsStar",buffers:So},fragment:{module:zn,entryPoint:"fsStar",targets:[ze]},primitive:{topology:"triangle-list"},depthStencil:Lt,multisample:t}),starLine:()=>l.createRenderPipeline({label:xt(),layout:Po,vertex:{module:zn,entryPoint:"vsLine",buffers:[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]}]},fragment:{module:zn,entryPoint:"fsLine",targets:[ze]},primitive:{topology:"line-list"},depthStencil:Lt,multisample:t}),night:()=>l.createRenderPipeline({label:xt(),layout:Mr,vertex:{module:zn,entryPoint:"vsNight"},fragment:{module:zn,entryPoint:"fsNight",targets:[ze]},primitive:{topology:"triangle-list"},depthStencil:Lt,multisample:t}),ovStencil:()=>l.createRenderPipeline({label:xt(),layout:mi,vertex:{module:Or,entryPoint:"vsStencil",buffers:[{arrayStride:8,attributes:[{shaderLocation:0,offset:0,format:"float32x2"}]}]},fragment:{module:Or,entryPoint:"fsNull",targets:[{format:R,writeMask:0}]},primitive:{topology:"triangle-list"},depthStencil:Gl,multisample:t}),ovCover:()=>l.createRenderPipeline({label:xt(),layout:mi,vertex:{module:Or,entryPoint:"vsCover"},fragment:{module:Or,entryPoint:"fsCover",targets:[ze]},primitive:{topology:"triangle-list"},depthStencil:Bo,multisample:t}),ovMaskCover:()=>l.createRenderPipeline({label:xt(),layout:mi,vertex:{module:Or,entryPoint:"vsCover"},fragment:{module:Or,entryPoint:"fsCover",targets:[ze]},primitive:{topology:"triangle-list"},depthStencil:Vi,multisample:t}),ovZero:()=>l.createRenderPipeline({label:xt(),layout:mi,vertex:{module:Or,entryPoint:"vsCover"},fragment:{module:Or,entryPoint:"fsNull",targets:[{format:R,writeMask:0}]},primitive:{topology:"triangle-list"},depthStencil:bs,multisample:t}),ovLine:()=>l.createRenderPipeline({label:xt(),layout:mi,vertex:{module:sn,entryPoint:"vs",buffers:jn},fragment:{module:sn,entryPoint:"fs",targets:[ze]},primitive:{topology:"triangle-list"},depthStencil:Lt,multisample:t}),gbLine:()=>l.createRenderPipeline({label:xt(),layout:Tl,vertex:{module:fi,entryPoint:"vs",buffers:xs},fragment:{module:fi,entryPoint:"fs",targets:[ze]},primitive:{topology:"line-list"},depthStencil:pi,multisample:t}),gbPoint:()=>l.createRenderPipeline({label:xt(),layout:Tl,vertex:{module:fi,entryPoint:"vs",buffers:xs},fragment:{module:fi,entryPoint:"fs",targets:[ze]},primitive:{topology:"point-list"},depthStencil:pi,multisample:t})})}const Nt=new Map,$t=new Map,Kn=e=>{let t=$t.get(e);return t||(t=l.createRenderPipeline({label:"globeDepth",layout:Bl,vertex:{module:yr,entryPoint:"vs"},fragment:{module:yr,entryPoint:"fsDepth",targets:[ze]},primitive:{topology:"triangle-list"},depthStencil:{format:H,depthWriteEnabled:!0,depthCompare:"always"},multisample:{count:e}}),$t.set(e,t)),t},_l=e=>{let t=Nt.get(e);return t||(t=Va(e),Nt.set(e,t)),t};let rt=_l(fe);const Fo=et>0?["meshLite"]:[],qt=["globe","fillOff","lineOff","terrain","fillTest","lineTest","bld","mesh","meshTex","meshTexBlend",...Fo];if(ae&&p.warmPipes){const e=performance.now();if(p.warmPipes>=3){const t=["globe","terrain"];for(const a of t)rt[a];const i=["lineOff","lineTest","fillOff","fillTest","bld","mesh","meshTex","meshTexBlend",...Fo],n=p.warmPar??0,o=Mu(rt,l,i,()=>p.requestDraw?.(),n);o.done.then(a=>console.log(`[boot] warm pipes progressive: base ${t.length} sync in ${performance.now()-e|0} ms · ${a.made}/${o.asked} async (par ${n||"all"}) done at +${a.ms|0} ms${a.failed.length?" failed "+a.failed.join(","):""}`))}else if(p.warmPipes>=2){const t=await Fd(rt,l,qt);console.log(`[boot] warm pipes async: ${t.made}/${t.asked} in ${t.ms|0} ms${t.failed.length?" failed "+t.failed.join(","):""}`)}else{for(const t of qt)rt[t];console.log(`[boot] warm pipes sync: ${qt.length} in ${performance.now()-e|0} ms`)}}let Mn={on:!1};const Ct=new Float32Array([0,1,0,1]),Qn={key:"",env:{sh:new Float32Array(36),lp:new Float32Array([0,0,0,1])}};let He=null;const Qr=p.lowMem?1024:2048,Wi=p.lowMem?2:3,Wa=.018,Ha=4,Xa=.7,zl=[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]},{arrayStride:4,attributes:[{shaderLocation:1,offset:0,format:"float32"}]},{arrayStride:8,attributes:[{shaderLocation:2,offset:0,format:"float32x2"}]}],En=[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]},{arrayStride:4,attributes:[{shaderLocation:1,offset:0,format:"snorm8x4"}]}],Cn=[...En,{arrayStride:8,attributes:[{shaderLocation:2,offset:0,format:"float32x2"}]},{arrayStride:4,attributes:[{shaderLocation:3,offset:0,format:"unorm8x4"}]}];function Zn(){if(He)return He;const e=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{}},{binding:1,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"depth",viewDimension:"2d-array"}},{binding:2,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"comparison"}}]}),t=l.createTexture({size:[Qr,Qr,Wi],format:"depth32float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),i=t.createView({dimension:"2d-array"}),n=l.createBuffer({size:256,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),o=[];for(let x=0;x<Wi;x++){const c=l.createBuffer({size:Et*Oi,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});o.push({view:t.createView({dimension:"2d",baseArrayLayer:x,arrayLayerCount:1}),frameB:l.createBuffer({size:zt,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),frameT:l.createBuffer({size:zt,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),frameN:l.createBuffer({size:zt,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),frameF:l.createBuffer({size:zt,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),batch:c,batchCPU:new Float32Array(Et/4*Oi),batchBG:l.createBindGroup({layout:ut,entries:[{binding:0,resource:{buffer:c,offset:0,size:Et}}]}),bg0:null,bg0T:null})}const a=l.createSampler({compare:"less-equal",magFilter:"linear",minFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"});Hi||={terr:T(hf,"terrainSh"),fill:T(Ea,"fillSh"),line:T(uo,"lineSh"),lineX:T(ss(uo,"LINE_SH_X"),"lineSh"),bld:T(Ca,"buildingSh"),mesh:T(wf,"meshSh"),meshTex:T(Pf,"meshTexSh"),globe:T(Sf,"globeSh"),bldCast:T(Ua,"buildingCast"),meshCast:T(Bf,"meshCast"),meshTexCast:T(Ff,"meshTexCast"),terrCast:T(Ra,"terrainCast")};const u=x=>l.createPipelineLayout({bindGroupLayouts:x}),d=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{hasDynamicOffset:!0}},{binding:1,visibility:P,buffer:{}},{binding:2,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"depth",viewDimension:"2d-array"}},{binding:3,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"comparison"}}]});return He={bgl:e,tex:t,view:i,pBuf:n,samp:a,L:o,bg:l.createBindGroup({layout:e,entries:[{binding:0,resource:{buffer:n}},{binding:1,resource:i},{binding:2,resource:a}]}),bglPlSh:d,plShBG:l.createBindGroup({layout:d,entries:[{binding:0,resource:{buffer:Ln,offset:0,size:Et}},{binding:1,resource:{buffer:n}},{binding:2,resource:i},{binding:3,resource:a}]}),lay:{terr:u([C,U,_n,e]),fill:u([C,U,e]),bld:u([C,U,Ce,e]),mesh:u([C,U,ut,e]),meshTex:u([C,U,d,ht]),globe:u([ar,e])},cast:Ut(),pipes:new Map,cpu:new Float32Array(64)},He}let ve=null;function Ut(){if(ve)return ve;const e=Hi||(Hi={terr:T(hf,"terrainSh"),fill:T(Ea,"fillSh"),line:T(uo,"lineSh"),lineX:T(ss(uo,"LINE_SH_X"),"lineSh"),bld:T(Ca,"buildingSh"),mesh:T(wf,"meshSh"),meshTex:T(Pf,"meshTexSh"),globe:T(Sf,"globeSh"),bldCast:T(Ua,"buildingCast"),meshCast:T(Bf,"meshCast"),meshTexCast:T(Ff,"meshTexCast"),terrCast:T(Ra,"terrainCast")}),t={format:"depth32float",depthWriteEnabled:!0,depthCompare:"less",depthBiasSlopeScale:3};return ve=Sn("cast",ae,{bld:()=>l.createRenderPipeline({label:xt(),layout:le,vertex:{module:e.bldCast,entryPoint:"vs",buffers:zl},fragment:{module:e.bldCast,entryPoint:"fs",targets:[]},primitive:{topology:"triangle-list"},depthStencil:t}),mesh:()=>l.createRenderPipeline({label:xt(),layout:vt,vertex:{module:e.meshCast,entryPoint:"vs",buffers:En},primitive:{topology:"triangle-list"},depthStencil:t}),meshTex:()=>l.createRenderPipeline({label:xt(),layout:Ot,vertex:{module:e.meshTexCast,entryPoint:"vs",buffers:Cn},fragment:{module:e.meshTexCast,entryPoint:"fsCast",targets:[]},primitive:{topology:"triangle-list"},depthStencil:t}),terr:()=>l.createRenderPipeline({label:xt(),layout:l.createPipelineLayout({bindGroupLayouts:[C]}),vertex:{module:e.terrCast,entryPoint:"vs",buffers:[{arrayStride:8,attributes:[{shaderLocation:0,offset:0,format:"float32x2"}]}]},primitive:{topology:"triangle-list"},depthStencil:t}),terrNF:()=>{const i=e.terrCastNF??=T(j1,"terrainCastNF");return l.createRenderPipeline({label:xt(),layout:l.createPipelineLayout({bindGroupLayouts:[C]}),vertex:{module:i,entryPoint:"vs",buffers:[{arrayStride:8,attributes:[{shaderLocation:0,offset:0,format:"float32x2"}]}]},fragment:{module:i,entryPoint:"fsCast",targets:[]},primitive:{topology:"triangle-list"},depthStencil:t})}})}let Hi=null,er=0;const Dr={passes:0,skipped:0,active:!1,last:null};function bi(){if(He){He.tex.destroy(),He.pBuf.destroy();for(const e of He.L)e.frameB.destroy(),e.frameT.destroy(),e.frameN?.destroy(),e.frameF?.destroy(),e.batch.destroy();He=null}}function wr(e){let t=He.pipes.get(e);if(t)return t;const i={count:e},n=Hi,o=He.lay,a=(u,d,x,c,B=ze,k="none")=>l.createRenderPipeline({label:xt(),layout:c,vertex:{module:u,entryPoint:"vs",buffers:d},fragment:{module:u,entryPoint:"fs",targets:[B]},primitive:{topology:"triangle-list",cullMode:k},depthStencil:x,multisample:i});return t=Sn(`shadow${e}x`,ae,{fillOff:()=>a(n.fill,Tn,Lt,o.fill),fillTest:()=>a(n.fill,Tn,Gn,o.fill),lineOff:()=>a(n.lineX,vi,Lt,o.fill),lineTest:()=>a(n.lineX,vi,Gn,o.fill),terrain:()=>a(n.terr,[{arrayStride:8,attributes:[{shaderLocation:0,offset:0,format:"float32x2"}]}],Yr,o.terr),bld:()=>a(n.bld,zl,Vt,o.bld),mesh:()=>a(n.mesh,En,Vt,o.mesh,Y),meshCull:()=>a(n.mesh,En,Vt,o.mesh,Y,Ie),meshTex:()=>a(n.meshTex,Cn,Vt,o.meshTex),meshTexBlend:()=>a(n.meshTex,Cn,gi,o.meshTex),globe:()=>l.createRenderPipeline({label:xt(),layout:o.globe,vertex:{module:n.globe,entryPoint:"vs"},fragment:{module:n.globe,entryPoint:"fs",targets:[ze]},primitive:{topology:"triangle-list"},depthStencil:Lt,multisample:i})}),He.pipes.set(e,t),t}function xi(e,t="bg0"){const i=Ae.has&&gn?gn:yt,n=kt.has&&il?il:yt,o=$l||yt,a=Yt.has&&ll?ll:yt,u=e[t+"K"];return e[t]&&u&&u.v===i&&u.fv===n&&u.cv===o&&u.nv===a&&u.ev===tl?e[t]:(e[t+"K"]={v:i,fv:n,cv:o,nv:a,ev:tl},e[t]=l.createBindGroup({layout:C,entries:[{binding:0,resource:{buffer:t==="bg0T"?e.frameT:t==="bg0N"?e.frameN:t==="bg0F"?e.frameF:e.frameB,offset:0,size:zt}},{binding:1,resource:i},{binding:2,resource:el},{binding:3,resource:n},{binding:4,resource:o},{binding:5,resource:{buffer:rl}},{binding:6,resource:yt},{binding:7,resource:yt},{binding:8,resource:yt},{binding:9,resource:{buffer:jl}},{binding:10,resource:Ds},{binding:11,resource:yt},{binding:12,resource:a},{binding:13,resource:tl},{binding:14,resource:oc}]}))}const cr=p.lowMem?1024:2048;let yi=!1,Ml=null;function El(){if(Ml)return Ml;const e=GPUShaderStage.COMPUTE,t=l.createBindGroupLayout({entries:[{binding:0,visibility:e,buffer:{}},{binding:1,visibility:e,texture:{sampleType:"depth",viewDimension:"2d"}},{binding:2,visibility:e,buffer:{type:"read-only-storage"}},{binding:3,visibility:e,buffer:{type:"storage"}}]}),i=l.createBindGroupLayout({entries:[{binding:0,visibility:e,buffer:{}},{binding:1,visibility:e,buffer:{type:"read-only-storage"}},{binding:2,visibility:e,buffer:{type:"storage"}}]}),n=(o,a,u)=>l.createComputePipeline({layout:l.createPipelineLayout({bindGroupLayouts:[u]}),compute:{module:T(o,a),entryPoint:"main"}});return Ml={count:n(bm,"anSunCount",t),surf:n(xm,"anSurface",t),march:n(ym,"anMarch",i),bglA:t,bglM:i}}function Cl(){const e=l.createTexture({size:[cr,cr,1],format:"depth32float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),t=l.createBuffer({size:Et*Oi,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return{tex:e,view:e.createView({dimension:"2d"}),frameB:l.createBuffer({size:zt,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),frameT:l.createBuffer({size:zt,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),batch:t,batchCPU:new Float32Array(Et/4*Oi),batchBG:l.createBindGroup({layout:ut,entries:[{binding:0,resource:{buffer:t,offset:0,size:Et}}]}),bg0:null,bg0T:null}}function Er(e){e.tex.destroy(),e.frameB.destroy(),e.frameT.destroy(),e.batch.destroy()}function ys(e,t,i,n){const o=Vl,a=Le.main.origin||[0,0],u=ir(i[0],i[1]),d=[u[0]*1.001,u[1]*1.001,u[2]*1.001],x={mvp:t.mvp,invMvp:o.invMvp,eye:d,rays:o.rays};l.queue.writeBuffer(e.frameB,0,gr(x,a,10,10,[0,0,0],1,1)),n&&l.queue.writeBuffer(e.frameT,0,gr(x,[i[0],i[1]],10,10,[0,0,0],1,1,dt.mesh)),e.castKey=void 0;const c=l.createCommandEncoder();yi=!0;let B=null;try{B=Ic(c,t,e,{...l0,center:[i[0],i[1]]},null,n,null)}finally{yi=!1}return l.queue.submit([c.finish()]),B||{bldTris:0,meshBatches:0,meshTris:0,terrTris:0}}function hi(e){const t={e:ni,q:en,g:al},i=!!(dt&&Ae.has);ni=i?Ae.scale:0,en=i?dt.mesh:null,al=i?dt.G:0;try{return e(i)}finally{ni=t.e,en=t.q,al=t.g}}function Go(e){const t=ir(e[0],e[1]),i=fs()?Td(e[0],e[1]):t,n=Math.hypot(i[0],i[1],i[2])||1;return[i[0]/n,i[1]/n,i[2]/n]}function cn(e,t,i){const n=l.createBuffer({size:Math.max(16,Math.ceil(e/16)*16),usage:t});return i&&l.queue.writeBuffer(n,0,i.buffer,i.byteOffset,i.byteLength),n}async function hs(e){const t=l.createCommandEncoder(),i=e.map(o=>{const a=l.createBuffer({size:o.size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});return t.copyBufferToBuffer(o,0,a,0,o.size),a});l.queue.submit([t.finish()]),await new Promise(o=>setTimeout(o,0)),await Promise.all(i.map(o=>o.mapAsync(GPUMapMode.READ)));const n=i.map(o=>o.getMappedRange().slice(0));for(const o of i)o.unmap(),o.destroy();return n}const kr=new Float32Array(24);function Ir(e,t,i){kr.set(e.mvp,0);const n=fo(e.mvp,[t[0],t[1],t[2],1]);return kr[16]=n[0],kr[17]=n[1],kr[18]=n[2],kr[19]=n[3],kr[20]=i[0],kr[21]=i[1],kr[22]=i[2],kr[23]=i[3],kr}const Ul=e=>[(e[0]+e[2])/2,(e[1]+e[3])/2],Ll=(e,t)=>{let i=0,n=0;if(e)for(let o=0;o<e.length;o++){const a=e[o]||0;a<i&&(i=a),a>n&&(n=a)}return[i*t,n*t]},fn={async sunHours({bbox:e,W:t,H:i,ground:n,planeH:o,suns:a}){if(!Vl)throw new Error("analysis: draw first");rr&&oa();const u=t*i,d=Ul(e),x=ir(d[0],d[1]),c=Go(d),B=El(),k=Cl(),j=Ae.has&&Ae.exag||1,K=cn(u*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST,cd(e,t,i,n,Ae.has?Ae.scale:0,o,x)),Ge=cn(u*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST),$e=cn(96,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST),W=l.createBindGroup({layout:B.bglA,entries:[{binding:0,resource:{buffer:$e}},{binding:1,resource:k.view},{binding:2,resource:{buffer:K}},{binding:3,resource:{buffer:Ge}}]}),[ue,Be]=Ll(n,Ae.has?j:0),de=fd(e,ue+o,Be+o);let I=0,oe=0,Pe=0;hi(Ue=>{for(const nt of a){const st=Ou(nt,de,cr,of,c);if(!st)continue;const Ye=ys(k,st,d,Ue);oe=Ye.bldTris+Ye.meshTris+Ye.terrTris,Pe=st.texelM,I++,l.queue.writeBuffer($e,0,Ir(st,x,[Vu(st),u,0,0]));const Ke=l.createCommandEncoder(),bt=Ke.beginComputePass();bt.setPipeline(B.count),bt.setBindGroup(0,W),bt.dispatchWorkgroups(Math.ceil(u/64)),bt.end(),l.queue.submit([Ke.finish()])}});const[pt]=await hs([Ge]);return K.destroy(),Ge.destroy(),$e.destroy(),Er(k),{cnt:new Uint32Array(pt,0,u),used:I,tris:oe,texelM:Pe,exag:j}},async surface(e){const t=await Jn(e,null);return{S:t.S,tris:t.tris}},async viewshed(e){const t=await Jn(e,e);return{vis:t.vis,S:t.S,tris:t.tris}}};async function Jn({bbox:e,N:t,ground:i},n){if(!Vl)throw new Error("analysis: draw first");rr&&oa();const o=t*t,a=Ul(e),u=ir(a[0],a[1]),d=Go(a),x=El(),c=Cl(),B=Ae.has&&Ae.exag||1,k=cn(o*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST,cd(e,t,t,Ae.has?i:null,0,0,u)),j=cn(o*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),K=cn(96,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST),Ge=l.createBindGroup({layout:x.bglA,entries:[{binding:0,resource:{buffer:K}},{binding:1,resource:c.view},{binding:2,resource:{buffer:k}},{binding:3,resource:{buffer:j}}]}),[$e,W]=Ll(i,Ae.has?B:0),ue=Ou(d,fd(e,Math.min(0,$e),Math.max(0,W)),cr,of,d),Be=hi(nt=>ys(c,ue,a,nt)),de=Be.bldTris+Be.meshTris+Be.terrTris;l.queue.writeBuffer(K,0,Ir(ue,u,[ue.zRangeM,o,1/B,0]));const I=l.createCommandEncoder(),oe=I.beginComputePass();oe.setPipeline(x.surf),oe.setBindGroup(0,Ge),oe.dispatchWorkgroups(Math.ceil(o/64)),oe.end();let Pe=null,pt=null;if(n){Pe=cn(o*4,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC),pt=cn(48,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST,new Float32Array([t,n.ox,n.oy,n.rCells,n.cellX,n.cellY,n.dropK,n.eyeH,n.targetH,0,0,0]));const nt=l.createBindGroup({layout:x.bglM,entries:[{binding:0,resource:{buffer:pt}},{binding:1,resource:{buffer:j}},{binding:2,resource:{buffer:Pe}}]}),st=I.beginComputePass();st.setPipeline(x.march),st.setBindGroup(0,nt),st.dispatchWorkgroups(Math.ceil(4*t/64)),st.end()}l.queue.submit([I.finish()]);const Ue=await hs(Pe?[j,Pe]:[j]);return k.destroy(),j.destroy(),K.destroy(),Pe?.destroy(),pt?.destroy(),Er(c),{S:new Float32Array(Ue[0],0,o),vis:Pe?new Uint32Array(Ue[1],0,o):null,tris:de}}const un=["terrain","buildings","models","main","base","user","globe"],Nr=1280,wi=Object.fromEntries(un.map((e,t)=>[e,t])),Xi=512;let fr=null,be=null,Un=null,Pi=null,To=fe;function $a(){if(be)return be;const e=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{}}]}),t=l.createBuffer({size:Nr*un.length,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),i=l.createBuffer({size:Xi*2,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});Un??={terr:T(Q1,"terrainClip"),mesh:T(Z1,"meshClip"),meshTex:T(J1,"meshTexClip"),fill:T(rd,"fillClip"),line:T(ff,"lineClip"),lineX:T(ss(ff,"LINE_CLIP_X"),"lineClip"),bld:T(nd,"buildingClip"),globe:T(em,"globeClip"),cap:T(cm,"clipCap")};const n=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{hasDynamicOffset:!0}},{binding:1,visibility:P,buffer:{}}]}),o=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{}},{binding:1,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"depth",viewDimension:"2d-array"}},{binding:2,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"comparison"}},{binding:3,visibility:P,buffer:{}}]}),a=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{hasDynamicOffset:!0}},{binding:1,visibility:P,buffer:{}},{binding:2,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"depth",viewDimension:"2d-array"}},{binding:3,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"comparison"}},{binding:4,visibility:P,buffer:{}}]}),u=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{}},{binding:1,visibility:P,buffer:{}}]}),d=k=>l.createPipelineLayout({bindGroupLayouts:k}),x=k=>({buffer:t,offset:k*Nr,size:xa*4}),c=l.createBindGroupLayout({entries:[{binding:0,visibility:P,buffer:{hasDynamicOffset:!0}}]}),B=l.createBuffer({size:Nr*Dl,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return be={bgl:e,buf:t,capBuf:i,bglShCl:o,bglPlShCl:a,bglPlCl:n,slotRes:x,ovBuf:B,ovCPU:new Float32Array(Nr/4*Dl),pipesOv:new Map,ovBG:l.createBindGroup({layout:c,entries:[{binding:0,resource:{buffer:B,offset:0,size:xa*4}}]}),layOv:d([Yn,qi,c]),bg:Object.fromEntries(un.map((k,j)=>[k,l.createBindGroup({layout:e,entries:[{binding:0,resource:x(j)}]})])),plBG:l.createBindGroup({layout:n,entries:[{binding:0,resource:{buffer:Ln,offset:0,size:Et}},{binding:1,resource:x(wi.models)}]}),capBG:[0,1].map(k=>l.createBindGroup({layout:u,entries:[{binding:0,resource:x(wi.terrain)},{binding:1,resource:{buffer:i,offset:k*Xi,size:320}}]})),lay:{terr:d([C,U,_n,e]),mesh:d([C,U,ut,e]),meshTex:d([C,U,n,ht]),fill:d([C,U,e]),bld:d([C,U,Ce,e]),globe:d([ar,e]),cap:d([C,u])},laySh:{terr:d([C,U,_n,o]),mesh:d([C,U,ut,o]),meshTex:d([C,U,a,ht]),fill:d([C,U,o]),bld:d([C,U,Ce,o]),globe:d([ar,o])},layCast:{terr:d([C,e]),bld:d([C,U,Ce,e]),mesh:d([C,U,ut,e]),meshTex:d([C,U,n,ht])},pipes:new Map,pipesSh:new Map,cast:null,shx:null,cpu:new Float32Array(Nr/4*un.length),capCPU:new Float32Array(Xi/4*2)},be}function ws(){be&&(be.buf.destroy(),be.capBuf.destroy(),be.ovBuf.destroy(),be=null)}function ja(e){let t=be.pipesOv.get(e);if(t)return t;const i={count:e},n=Un.ov??=T(am,"overlayClip"),o=a=>l.createRenderPipeline({label:xt(),layout:be.layOv,vertex:{module:n,entryPoint:"vsCover"},fragment:{module:n,entryPoint:"fsCover",targets:[ze]},primitive:{topology:"triangle-list"},depthStencil:a,multisample:i});return t=Sn(`clipOv${e}x`,ae,{ovCover:()=>o(Bo),ovMaskCover:()=>o(Vi),ovLine:()=>l.createRenderPipeline({label:xt(),layout:be.layOv,vertex:{module:Un.line,entryPoint:"vs",buffers:jn},fragment:{module:Un.line,entryPoint:"fs",targets:[ze]},primitive:{topology:"triangle-list"},depthStencil:Lt,multisample:i})}),be.pipesOv.set(e,t),t}function _o(e,t,i,n){const o={count:e},a=(u,d,x,c,B=ze,k="none")=>l.createRenderPipeline({label:xt(),layout:c,vertex:{module:u,entryPoint:"vs",buffers:d},fragment:{module:u,entryPoint:"fs",targets:[B]},primitive:{topology:"triangle-list",cullMode:k},depthStencil:x,multisample:o});return Sn(`${n}${e}x`,ae,{terrain:()=>a(t.terr,[{arrayStride:8,attributes:[{shaderLocation:0,offset:0,format:"float32x2"}]}],Yr,i.terr),mesh:()=>a(t.mesh,En,Vt,i.mesh,Y),meshCull:()=>a(t.mesh,En,Vt,i.mesh,Y,Ie),meshTex:()=>a(t.meshTex,Cn,Vt,i.meshTex),meshTexBlend:()=>a(t.meshTex,Cn,gi,i.meshTex),fillOff:()=>a(t.fill,Tn,Lt,i.fill),fillTest:()=>a(t.fill,Tn,Gn,i.fill),lineOff:()=>a(t.lineX,vi,Lt,i.fill),lineTest:()=>a(t.lineX,vi,Gn,i.fill),bld:()=>a(t.bld,zl,Vt,i.bld),globe:()=>l.createRenderPipeline({label:xt(),layout:i.globe,vertex:{module:t.globe,entryPoint:"vs"},fragment:{module:t.globe,entryPoint:"fs",targets:[ze]},primitive:{topology:"triangle-list"},depthStencil:Lt,multisample:o}),cap:()=>t.cap?l.createRenderPipeline({label:xt(),layout:i.cap,vertex:{module:t.cap,entryPoint:"vs"},fragment:{module:t.cap,entryPoint:"fs",targets:[ze]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:pi,multisample:o}):null})}function zo(e){let t=be.pipes.get(e);return t||(t=_o(e,Un,be.lay,"clip"),be.pipes.set(e,t)),t}function Ps(e){let t=be.pipesSh.get(e);return t||(Un.sh??={terr:T(tm,"terrainShClip"),mesh:T(rm,"meshShClip"),meshTex:T(nm,"meshTexShClip"),fill:T(id,"fillShClip"),line:T(uf,"lineShClip"),lineX:T(ss(uf,"LINE_SH_CLIP_X"),"lineShClip"),bld:T(ld,"buildingShClip"),globe:T(im,"globeShClip")},t=_o(e,Un.sh,be.laySh,"clipSh"),be.pipesSh.set(e,t),t)}function Mo(){if(be.shx&&be.shx.sh===He)return be.shx;const e=[{binding:0,resource:{buffer:He.pBuf}},{binding:1,resource:He.view},{binding:2,resource:He.samp}];return be.shx={sh:He,bg:Object.fromEntries(un.map((t,i)=>[t,l.createBindGroup({layout:be.bglShCl,entries:[...e,{binding:3,resource:be.slotRes(i)}]})])),plBG:l.createBindGroup({layout:be.bglPlShCl,entries:[{binding:0,resource:{buffer:Ln,offset:0,size:Et}},{binding:1,resource:{buffer:He.pBuf}},{binding:2,resource:He.view},{binding:3,resource:He.samp},{binding:4,resource:be.slotRes(wi.models)}]}),castPlBG:He.L.map(t=>l.createBindGroup({layout:be.bglPlCl,entries:[{binding:0,resource:{buffer:t.batch,offset:0,size:Et}},{binding:1,resource:be.slotRes(wi.models)}]}))},be.shx}function Ya(){if(be.cast)return be.cast;const e=Un.cast??={terr:T(lm,"terrainCastClip"),mesh:T(om,"meshCastClip"),meshTex:T(sm,"meshTexCastClip"),bld:T(od,"buildingCastClip")},t=be.layCast,i={format:"depth32float",depthWriteEnabled:!0,depthCompare:"less",depthBiasSlopeScale:3},n=(o,a,u,d)=>l.createRenderPipeline({label:xt(),layout:d,vertex:{module:o,entryPoint:"vs",buffers:a},fragment:{module:o,entryPoint:u,targets:[]},primitive:{topology:"triangle-list"},depthStencil:i});return be.cast=Sn("clipCast",ae,{terr:()=>n(e.terr,[{arrayStride:8,attributes:[{shaderLocation:0,offset:0,format:"float32x2"}]}],"fsClip",t.terr),bld:()=>n(e.bld,zl,"fs",t.bld),mesh:()=>n(e.mesh,En,"fsClip",t.mesh),meshTex:()=>n(e.meshTex,Cn,"fsCast",t.meshTex)}),be.cast}function $i(e,t,i,n,o,a,u){const d=be.capCPU,x=e*Xi/4,c=dt.G-1;d.fill(0,x,x+80),d[x]=(n[0]-o[0])/o[2]*c,d[x+1]=(n[1]-o[1])/o[3]*c,d[x+2]=c/o[2],d[x+3]=c/o[3],d[x+4]=c,d[x+5]=u?1:0,f1(d,x+8,t,i,o,a)}const qr=l.createBuffer({size:zt*8,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),Rl=l.createBuffer({size:St*pf,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),Eo=l.createBuffer({size:512,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),Co=l.createBuffer({size:160,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});let Si=null;const r=l.createTexture({size:[1,1],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}).createView(),f=l.createSampler({magFilter:"linear",minFilter:"linear",addressModeU:"repeat",addressModeV:"repeat"}),g=e=>[{binding:1,resource:e},{binding:2,resource:f}],h=[];for(let e=0;e<pf;e++)h.push(l.createBindGroup({layout:U,entries:[{binding:0,resource:{buffer:Rl,offset:e*St,size:Ta}},...g(r)]}));const y=St/4;let M=l.createBuffer({size:St*64,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),Q=64,v=new Float32Array(y*64);const Me=new Map;let qe=0,Ne=!1;const wt=new Map,me={zoom:0,bearing:0,dpr:1,cosLat:1};function Wt(e){Me.clear(),qe=0,me.zoom=e.zoom||0,me.bearing=e.bearing||0,me.dpr=e.dpr||1,me.cosLat=Math.cos((e.center?.[1]||0)*Math.PI/180),Ne&&(Ne=!1,M.destroy(),wt.clear(),Q*=2,M=l.createBuffer({size:St*Q,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),v=new Float32Array(y*Q))}function Dt(e,t,i,n,o){const a=e+"|"+t;let u=Me.get(a);if(u===void 0){if(qe>=Q)return Ne=!0,null;u=qe++,Me.set(a,u);const c=u*y;v.fill(0,c,c+y),v.set(kc.subarray(e*y,e*y+12),c),o(c+12),l.queue.writeBuffer(M,u*St,v.buffer,u*St,St)}const d=u+"|"+i;let x=wt.get(d);return x||(x=l.createBindGroup({layout:U,entries:[{binding:0,resource:{buffer:M,offset:u*St,size:Ta}},...g(n)]}),wt.set(d,x)),x}function jt(e,t,i){const n=v;if(t&&(t[0]||t[1])){const o=t[2]?me.bearing:0,a=Math.cos(o),u=Math.sin(o);n[e]=t[0]*a-t[1]*u,n[e+1]=t[0]*u+t[1]*a,n[e+2]=360/(256*2**me.zoom),n[e+3]=0}i&&t&&(n[e+4]=t[4]?t[3]:t[3]*me.dpr,n[e+5]=t[4])}const Ft=!!p.noLx,Cr=(e,t)=>!Ft&&(e&&(e[0]||e[1])||t)?`f|${e?e.join(","):""}|${t||""}`:null,Rt=(e,t,i,n)=>!Ft&&(e||t||i&&(i[0]||i[1]||i[3])||n)?`l|${e}|${t?t.join(","):""}|${i?i.join(","):""}|${n?n.key:""}`:null,ur=new Map;function we(e){if(!e?.name)return;const t=ur.get(e.name);t?.tex&&t.tex.destroy();for(const i of[...wt.keys()])i.endsWith("|"+e.name)&&wt.delete(i);e.bitmap?ur.set(e.name,{bm:e.bitmap,pr:e.pixelRatio||1,view:null,tex:null}):ur.delete(e.name)}function ti(e){const t=ur.get(e);if(!t)return null;if(!t.view)try{t.tex=l.createTexture({size:[t.bm.width,t.bm.height],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT}),l.queue.copyExternalImageToTexture({source:t.bm},{texture:t.tex},[t.bm.width,t.bm.height]),t.view=t.tex.createView()}catch{return t.tex?.destroy(),ur.delete(e),null}return t}const Tt=new WeakMap;let Pt=new Map;const Zr=e=>m1(Tt,e,me.zoom,re.dashDz??1),Pr=(e,t)=>(e?`|pz${e.c?e.c.join(","):""}:${e.hw??""}:${e.hwF}:${e.off??""}`:"")+(t?`|pt${t}`:"");function Al(e,t,i){const n=v;t&&(n[e+24]=t.c?1:0,n[e+25]=t.hw!=null?1:0,n[e+26]=t.hw??0,n[e+27]=t.hwF,t.c&&(n[e+28]=t.c[0],n[e+29]=t.c[1],n[e+30]=t.c[2],n[e+31]=t.c[3]),n[e+32]=t.off!=null?1:0,n[e+33]=t.off??0),n[e+34]=i}function dn(e,t,i,n,o,a=null,u=0){let d;if(n&&(d=ti(n)??void 0,!d))return null;const x=n?`${t}|${o[0]},${o[1]}`:t;return Dt(e,x,n||"",d?d.view:r,c=>{if(jt(c,i,!1),Al(c,a,u),!d)return;const B=re.dashDz??1,k=Math.floor(me.zoom-B)+B,j=256*2**k,K=d.bm.width/d.pr,Ge=d.bm.height/d.pr,$e=(o[0]+180)/360*j,W=Math.sin(o[1]*Math.PI/180),ue=(.5-Math.log((1+W)/(1-W))/(4*Math.PI))*j;v[c+7]=j/360,v[c+20]=$e-K*Math.floor($e/K),v[c+21]=ue-Ge*Math.floor(ue/Ge),v[c+22]=1/K,v[c+23]=1/Ge})??h[e]}const Sr=new Map;function ji(e){let t=Sr.get(e.key);if(!t){if(Sr.size>=64){const o=Sr.keys().next().value;Sr.get(o).tex.destroy(),Sr.delete(o);for(const a of[...wt.keys()])a.endsWith("|lt:"+o)&&wt.delete(a)}const i=e.lut.length>>2,n=l.createTexture({size:[i,1],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});l.queue.writeTexture({texture:n},e.lut,{bytesPerRow:i*4},[i,1]),Sr.set(e.key,t={tex:n,view:n.createView()})}return t.view}function Uo(e,t,i,n,o,a=0,u=null,d=null,x=0){const c=u?.lut?u:null,B=u?.pat?ti(u.pat):null;return u?.pat&&!B?null:Dt(e,a?`${t}|${a}`:t,c?"lt:"+c.key:B?u.pat:"",c?ji(c):B?B.view:r,k=>{if(Al(k,d,x),c&&(v[k+20]=1),B){const j=me.zoom-(re.dashDz??1);v[k+20]=2,v[k+21]=2**(me.zoom-24-(j-Math.floor(j)))*me.cosLat,v[k+22]=u.o??1}if(jt(k,o,!0),v[k+3]=a,v[k+6]=i,n){const j=me.zoom,K=j-(re.dashDz??1);v[k+8]=n.P,v[k+9]=n.n,v[k+10]=n.round,v[k+11]=2**(j-24-(K-Math.floor(K)))*me.cosLat,v.set(n.iv,k+12)}})??h[e]}let Bi=Oi,Ln=l.createBuffer({size:Et*Oi,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),Yi=l.createBindGroup({layout:ut,entries:[{binding:0,resource:{buffer:Ln,offset:0,size:Et}}]}),ne=new Float32Array(Et/4*Oi);const Ka=[];function Of(e){if(e<=Bi)return!0;if(Bi>=vf)return!1;let t=Bi;for(;t<e&&t<vf;)t*=2;const i=l.createBuffer({size:Et*t,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),n=new Float32Array(Et/4*t);n.set(ne),Ka.push(Ln),Ln=i,ne=n,Bi=t;const o={buffer:i,offset:0,size:Et};if(Yi=l.createBindGroup({layout:ut,entries:[{binding:0,resource:o}]}),He&&(He.plShBG=l.createBindGroup({layout:He.bglPlSh,entries:[{binding:0,resource:o},{binding:1,resource:{buffer:He.pBuf}},{binding:2,resource:He.view},{binding:3,resource:He.samp}]})),be){be.plBG=l.createBindGroup({layout:be.bglPlCl,entries:[{binding:0,resource:o},{binding:1,resource:be.slotRes(wi.models)}]});const a=be.shx;a?.sh&&(a.plBG=l.createBindGroup({layout:be.bglPlShCl,entries:[{binding:0,resource:o},{binding:1,resource:{buffer:a.sh.pBuf}},{binding:2,resource:a.sh.view},{binding:3,resource:a.sh.samp},{binding:4,resource:be.slotRes(wi.models)}]}))}return!0}const pn=256,Ss=1200,Qa=l.createBuffer({size:pn*Ss,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),Zd=l.createBindGroup({layout:Jt,entries:[{binding:0,resource:{buffer:Qa,offset:0,size:48}}]}),Vr=new Float32Array(pn/4*Ss),Za=l.createBuffer({size:192,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),Df=new Float32Array(48),kf=l.createBindGroup({layout:Fl,entries:[{binding:0,resource:{buffer:Za}}]}),Ki=256,Qi={constel:0,ecliptic:1,celeq:2},Bs=l.createBuffer({size:Ki*3,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),Fs=new Float32Array(Ki/4*3),Jd=[0,1,2].map(e=>l.createBindGroup({layout:wo,entries:[{binding:0,resource:{buffer:Bs,offset:e*Ki,size:16}}]}));let Ja=null;Fs.set([.47,.63,1,.4],Qi.constel*(Ki/4)),Fs.set([1,.8,.45,.35],Qi.ecliptic*(Ki/4)),Fs.set([1,.55,.5,.32],Qi.celeq*(Ki/4)),l.queue.writeBuffer(Bs,0,Fs);let Zi=null,Ji=null,Ol=null,Lo=null,Ro=null;function Ao(e,t,i){if(e&&e.buf.destroy(),!t||!t.length)return null;const n=t instanceof Float32Array?t:new Float32Array(t),o=l.createBuffer({size:n.byteLength+3&-4,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});return l.queue.writeBuffer(o,0,n),{buf:o,count:n.length/i}}const Dl=32,kl=Dl,ec=8,If=Dl+ec,ep=If+1,tc=Dl+ec+2,Oo=l.createBuffer({size:zt*tc,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),Do=l.createBuffer({size:St*tc,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),Ur=new Float32Array(St/4*tc);let Rn=null,Nf=null,qf=null,Vf=null;const Fi=l.createBindGroup({layout:qi,entries:[{binding:0,resource:{buffer:Do,offset:0,size:Ta}},...g(r)]});function rc(){const e=Ae.has&&gn?gn:yt,t=kt.has&&il?il:yt,i=Yt.has&&ll?ll:yt;Rn&&Nf===e&&qf===t&&Vf===i||(Nf=e,qf=t,Vf=i,Rn=l.createBindGroup({layout:Yn,entries:[{binding:0,resource:{buffer:Oo,offset:0,size:zt}},{binding:1,resource:e},{binding:2,resource:el},{binding:3,resource:t},{binding:12,resource:i}]}))}let ko=null,Gi=null,Io=null,Gs=[],Il=null,Nl=null;const ri=new Float32Array(St/4),tp=e=>{const t=new Uint8Array(e.length);for(let i=0;i<e.length;i++)t[i]=Math.max(0,Math.min(255,Math.round(e[i]*255)));return t};function ql(e,t){if(!e||!e.fanPos.length&&!(e.lineHalf&&e.lineHalf.length))return null;const i={origin:e.origin,fill:t,minZoom:e.minZoom||0,fanCount:e.fanPos.length/2,lineCount:0,bufs:[],feats:e.feats||null};return e.fanPos.length&&(i.fanBuf=Ht(e.fanPos,GPUBufferUsage.VERTEX),i.bufs.push(i.fanBuf)),e.lineHalf&&e.lineHalf.length&&(i.lineCount=e.lineHalf.length,i.bP1=Ht(e.P1,GPUBufferUsage.VERTEX),i.bP2=Ht(e.P2,GPUBufferUsage.VERTEX),i.bCol=Ht(tp(e.lineCol),GPUBufferUsage.VERTEX),i.bHalf=Ht(e.lineHalf,GPUBufferUsage.VERTEX),i.bufs.push(i.bP1,i.bP2,i.bCol,i.bHalf),$f(i.lineCount)),i}function Jr(e){if(e)for(const t of e.bufs)t.destroy()}function rp(e,t){Jr(ko),ko=e?ql(e,t||[.2,.45,.85,.32]):null}function np(e,t){if(Jr(Gi),!e){Gi=null;return}const i=Jv(t);Gi=ql(e,i.color),Gi&&(Gi.mask=i.mask)}function ip(e){Jr(Io),Io=e?ql(e,[0,0,0,0]):null}function lp(e){for(const t of Gs)Jr(t);Gs=(e||[]).map(t=>ql(t,[0,0,0,0]))}function op(e){Jr(Il),Il=e?ql(e,[0,0,0,0]):null}function sp(e){Jr(Nl),Nl=e?ql(e,[0,0,0,0]):null}function Wf(e,t,i,n,o,a){rc(),l.queue.writeBuffer(Oo,o*zt,t(n.origin)),ri.fill(0),ri[1]=yd,ri[2]=1,ri[3]=1,a&&(ri[4]=a[0],ri[5]=a[1],ri[6]=a[2],ri[7]=a[3]),l.queue.writeBuffer(Do,o*St,ri.buffer,0,St);const u=o*zt,d=o*St;return e.setStencilReference(0),e.setPipeline(rt.ovStencil),e.setBindGroup(0,Rn,[u]),e.setBindGroup(1,Fi,[d]),e.setVertexBuffer(0,n.fanBuf),n.feats?Du(n.feats,i.eye,(x,c)=>e.draw(c,1,x)):e.draw(n.fanCount),[u,d]}function ap(e,t,i){!Il||!Il.fanCount||!Si||(Wf(e,t,i,Il,If,null),e.setPipeline(rt.wdCover),e.setBindGroup(0,Si),e.draw(3))}function cp(e,t,i,n){if(!Nl||!Nl.fanCount)return;const o=lc().sea,[a,u]=Wf(e,t,i,Nl,ep,[o[0],o[1],o[2],n*(re.globeAlpha??1)]);e.setPipeline(rt.ovCover),e.setBindGroup(0,Rn,[a]),e.setBindGroup(1,Fi,[u]),e.draw(3)}let Ti=null;function Hf(e){return!e||!e.pos?.length?null:{bPos:Ht(e.pos,GPUBufferUsage.VERTEX),bSh:Ht(e.shade,GPUBufferUsage.VERTEX),bAnc:Ht(e.anchor,GPUBufferUsage.VERTEX),count:e.pos.length/3}}function Xf(){if(Ti){for(const e of Ti.batches)for(const t of[e.line,e.point])if(t)for(const i of[t.bPos,t.bSh,t.bAnc])i.destroy();Ti=null}}function fp(e){if(Xf(),!e)return;const i=(e.batches||[e]).slice(0,ec).map(n=>({line:Hf(n.lines),point:Hf(n.points),color:n.color||null})).filter(n=>n.line||n.point);i.length&&(Ti={origin:e.origin,batches:i})}function up(e,t,i,n){const o=[];if(re.showRail!==!1)for(const x of Gs)x&&n>=x.minZoom&&o.push(x);if(ko&&o.push(ko),Gi&&o.push(Gi),Io&&o.push(Io),!o.length)return;rc();const a=Math.min(o.length,Dl);Ur.fill(0);for(let x=0;x<a;x++){const c=o[x];l.queue.writeBuffer(Oo,x*zt,i(c.origin));const B=x*(St/4);Ur[B+1]=yd,Ur[B+3]=1,c.feats&&(Ur[B+2]=1),Ur[B+4]=c.fill[0],Ur[B+5]=c.fill[1],Ur[B+6]=c.fill[2],Ur[B+7]=c.fill[3]}l.queue.writeBuffer(Do,0,Ur.buffer,0,a*St);const u=Pi?ja(To):null;if(u){const x=fr.style;for(let c=0;c<a;c++){const B=o[c].origin;Cu(Pi.planes,ir(B[0],B[1]),be.ovCPU.subarray(c*Nr/4,c*Nr/4+xa),x,Pi.poly)}l.queue.writeBuffer(be.ovBuf,0,be.ovCPU.buffer,0,a*Nr)}const d=x=>{u&&e.setBindGroup(2,be.ovBG,[x*Nr])};e.setStencilReference(0);for(let x=0;x<a;x++){const c=o[x],B=x*zt,k=x*St;c.fanCount&&(e.setPipeline(rt.ovStencil),e.setBindGroup(0,Rn,[B]),e.setBindGroup(1,Fi,[k]),e.setVertexBuffer(0,c.fanBuf),c.feats?Du(c.feats,t.eye,(j,K)=>e.draw(K,1,j)):e.draw(c.fanCount),c.mask?(e.setPipeline(u?u.ovMaskCover:rt.ovMaskCover),e.setBindGroup(0,Rn,[B]),e.setBindGroup(1,Fi,[k]),d(x),e.draw(3),e.setPipeline(rt.ovZero),e.setBindGroup(0,Rn,[B]),e.setBindGroup(1,Fi,[k]),e.draw(3)):(e.setPipeline(u?u.ovCover:rt.ovCover),e.setBindGroup(0,Rn,[B]),e.setBindGroup(1,Fi,[k]),d(x),e.draw(3),u&&(e.setPipeline(rt.ovZero),e.draw(3)))),c.lineCount&&(e.setPipeline(u?u.ovLine:rt.ovLine),e.setBindGroup(0,Rn,[B]),e.setBindGroup(1,Fi,[k]),d(x),e.setVertexBuffer(0,_s),e.setVertexBuffer(1,c.bP1),e.setVertexBuffer(2,c.bP2),e.setVertexBuffer(3,c.bCol),e.setVertexBuffer(4,c.bHalf),e.setVertexBuffer(5,No),Kf(e,c.lineCount))}}let No=null,Ts=0;function $f(e){e<=Ts||(No?.destroy(),Ts=Math.max(e,Ts*2,4096),No=l.createBuffer({size:Ts*12,usage:GPUBufferUsage.VERTEX}))}const nc=p.quad4!==!1,jf=nc?Jm:Zm,_s=l.createBuffer({size:jf.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});l.queue.writeBuffer(_s,0,jf);const Yf=l.createBuffer({size:xd.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST});l.queue.writeBuffer(Yf,0,xd);const Kf=(e,t)=>{nc?(e.setIndexBuffer(Yf,"uint16"),e.drawIndexed(6,t)):e.draw(6,t)};let re={clear:null,land:null,atmo:null,bldColor:null},Qf=!1,zs=null;const dr=()=>Vv(zs,re.fog===!1);let ic=!1,Wr=null,Ms=null,Zf=1,Jf=null;const e0=new Float32Array(40),lc=()=>{const e=re.worldHypsoOpacity??1;return(re.worldHypso!==ic||(re.sea??null)!==Ms||e!==Zf||re.land!==Jf)&&(ic=re.worldHypso,Ms=re.sea??null,Zf=e,Jf=re.land,Wr=$v(jv(ic),e,re.land||[.96,.96,.95]),Ms&&(Wr.sea=Ms),[Wr.lowHumid,Wr.lowArid,Wr.midHumid,Wr.midArid,Wr.ramp1,Wr.ramp2,Wr.peak,Wr.snow,Wr.belowSea,Wr.grat].forEach((t,i)=>e0.set(t,i*4)),l.queue.writeBuffer(Co,0,e0)),Wr};let Hr={li:-1,minzoom:1/0},Es={ranges:[],rev:0};const t0=e=>Yv(Es.ranges,e);let qo=null,r0=-1,n0=-1;function dp(){if(r0===Kl)return n0;let e=-1;for(const t of["base","main"]){const i=Le[t];for(const n of i.draws)n.li>e&&(e=n.li);if(i.md)for(const n of i.md.layers)n.li>e&&(e=n.li)}return r0=Kl,n0=e,e}let Br={li:-1},Cs=0,Us=0,i0=0,Vl=null,l0=null,ni=0,Ls=1;const el=l.createSampler({magFilter:"linear",minFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"}),o0=l.createTexture({size:[1,1],format:"r16float",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),yt=o0.createView(),oc=l.createSampler({magFilter:"linear",minFilter:"linear",mipmapFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge",addressModeW:"clamp-to-edge"}),s0=l.createTexture({size:[1,1,6],format:"rgba16float",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}).createView({dimension:"cube"});let Wl=null,tl=s0,sc=0,_i=null,ac=null,Rs=null;function pp(e){if(_i=e&&typeof e.kind=="number"?e:null,_i?.ramp&&_i.rampN>0){const t=Rs;Rs=l.createTexture({size:[_i.rampN,1],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),l.queue.writeTexture({texture:Rs},_i.ramp,{bytesPerRow:_i.rampN*4},[_i.rampN,1]),ac=Rs.createView(),t&&zi(t),Xr()}}function a0(e,t,i){const n=_i,o=n?.contour;e[t]=n?n.kind:0,e[t+1]=n?n.min:0,e[t+2]=n?1/Math.max(1e-6,n.max-n.min):0,e[t+3]=n&&n.landOnly?1:0,e[t+4]=o?o[0]:0,e[t+5]=o?o[1]:0,e[t+6]=o?o[2]:0,e[t+7]=o?o[3]:0,e[t+8]=n?Math.max(.001,n.spacing):1,e[t+9]=n?n.width*i:0,e[t+10]=n?n.opacity:0,e[t+11]=0}let Hl=null,c0=!1,f0=null;function gp(e){Hl||c0||!e||(c0=!0,fetch(e).then(t=>t.blob()).then(t=>createImageBitmap(t,{premultiplyAlpha:"none"})).then(t=>{const i=l.createTexture({size:[t.width,t.height],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});l.queue.copyExternalImageToTexture({source:t},{texture:i},[t.width,t.height]),Hl=i.createView(),t.close(),Xr(),p.requestDraw?.()}).catch(t=>console.warn("[hypso] climate texture load failed (continuing with latitude approximation)",t)))}const rl=l.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});let Xl=null,$l=null,cc=0,nl=null,fc=0,u0=0,uc=null;function vp(e){if(Xl&&(Xl.destroy(),Xl=null,$l=null),cc=e?1:0,nl=e?[e.bboxLL[0],e.bboxLL[1],e.bboxLL[2]-e.bboxLL[0],e.bboxLL[3]-e.bboxLL[1]]:null,e){const{rgba:t,w:i,h:n,bboxLL:o}=e;Xl=l.createTexture({size:[i,n],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});const a=i*4,u=Math.ceil(a/256)*256;let d=new Uint8Array(t.buffer||t,t.byteOffset||0,t.byteLength??t.length);if(u!==a){const x=new Uint8Array(u*n);for(let c=0;c<n;c++)x.set(d.subarray(c*a,(c+1)*a),c*u);d=x}l.queue.writeTexture({texture:Xl},d,{bytesPerRow:u},{width:i,height:n}),$l=Xl.createView(),fc=e.pair?1:0,u0=.5/n,l.queue.writeBuffer(rl,0,new Float32Array([o[0],o[1],o[2]-o[0],o[3]-o[1],1,fc,d0(),u0]))}else fc=0,l.queue.writeBuffer(rl,0,new Float32Array(8));Xr()}const d0=()=>uc==null||!nl?2:(uc-nl[0])/nl[2];function mp(e){uc=Number.isFinite(e)?e:null,cc&&l.queue.writeBuffer(rl,24,new Float32Array([d0()]))}let Lr=null,gn=null,Ae={bounds:[0,0,1,0],scale:0,has:0},dt=null,Fr=null,Gr=null,il=null,kt={bounds:[0,0,1,0],has:0,edgeFade:0},vn=null,ll=null,Yt={bounds:[0,0,1,0],has:0,edgeFade:0},lr={bounds:[0,0,1,0],has:0,edgeFade:0},dc=0,As=0,pc=0,gc=0,vc=0;const Vo={gndBake:0,gndMip:0,cellGpu:0,cellCpu:0};let tr=null,Os=null;const ge={split:!1,w:[null,null,null,null],n:0,key:"",tiles:0,bytes:0,rasterOn:!1,fillsIn:!1,faces:0},jl=l.createBuffer({size:80,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),Ds=l.createSampler({magFilter:"linear",minFilter:"linear",mipmapFilter:"linear",maxAnisotropy:8,addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"}),bp=l.createSampler({magFilter:"nearest",minFilter:"nearest",mipmapFilter:"nearest",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"});function Xr(){gn=Lr?Lr.createView():null,il=Gr?Gr.createView():null,ll=vn?vn.createView():null;const e=Ae.has&&gn?gn:yt,t=kt.has&&il?il:yt,i=Yt.has&&ll?ll:yt;tr={},Os={};for(const[n,o]of Object.entries(Hn))Os[n]=l.createBindGroup({layout:C,entries:[{binding:0,resource:{buffer:qr,offset:o*zt,size:zt}},{binding:1,resource:e},{binding:2,resource:el},{binding:3,resource:t},{binding:4,resource:$l||yt},{binding:5,resource:{buffer:rl}},{binding:6,resource:yt},{binding:7,resource:yt},{binding:8,resource:yt},{binding:9,resource:{buffer:jl}},{binding:10,resource:Ds},{binding:11,resource:yt},{binding:12,resource:i},{binding:13,resource:tl},{binding:14,resource:oc}]});for(const[n,o]of Object.entries(Hn))tr[n]=l.createBindGroup({layout:C,entries:[{binding:0,resource:{buffer:qr,offset:o*zt,size:zt}},{binding:1,resource:e},{binding:2,resource:el},{binding:3,resource:t},{binding:4,resource:$l||yt},{binding:5,resource:{buffer:rl}},{binding:6,resource:ge.w[0]?ge.w[0].view:yt},{binding:7,resource:ge.w[1]?ge.w[1].view:yt},{binding:8,resource:ge.w[2]?ge.w[2].view:yt},{binding:9,resource:{buffer:jl}},{binding:10,resource:Ds},{binding:11,resource:ge.w[3]?ge.w[3].view:yt},{binding:12,resource:i},{binding:13,resource:tl},{binding:14,resource:oc}]});Si=l.createBindGroup({layout:ar,entries:[{binding:0,resource:{buffer:Eo}},{binding:1,resource:e},{binding:2,resource:el},{binding:3,resource:Hl||yt},{binding:4,resource:{buffer:Co}},{binding:5,resource:t},{binding:6,resource:$l||yt},{binding:7,resource:{buffer:rl}},{binding:8,resource:ge.w[0]?ge.w[0].view:yt},{binding:9,resource:ge.w[1]?ge.w[1].view:yt},{binding:10,resource:ge.w[2]?ge.w[2].view:yt},{binding:11,resource:{buffer:jl}},{binding:12,resource:ge.w[3]?ge.w[3].view:yt},{binding:13,resource:ac||yt}]}),f0=l.createBindGroup({layout:_n,entries:[{binding:0,resource:Hl||yt},{binding:1,resource:el},{binding:2,resource:{buffer:Co}},{binding:3,resource:ac||yt}]})}Xr();const ks=[],zi=e=>{ks.push(e)},Is=(e,t)=>l.createTexture({size:[e,t],format:"r16float",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});function p0(e,t,i,n,o){Vo.cellCpu++,er++;const a=self.__perfElev,u=a?performance.now():0,d=gm(n),x=a?performance.now():0;l.queue.writeTexture({texture:e,origin:{x:t*o,y:i*o}},d,{bytesPerRow:o*2},{width:o,height:o}),a&&(self.__perfElevLast={f16:x-u,write:performance.now()-x})}function xp(e){const t=Number.isFinite(+e)&&+e>0?+e:1,i=t/Ls;Ls=t,Ae.has&&(Ae.scale*=i,Ae.exag=(Ae.exag||1)*i),er++}function g0(e,t){const i=e.cellSpan||10;Ae={bounds:[e.originLng,e.originLat,e.cellsX*i,e.cellsY*i],scale:t*Ls,exag:(e.exag||1)*Ls,has:1,edgeFade:e.edgeFade||0,liftBounds:e.liftBounds||null,neg:e.negative?1:0};const n=Math.min(e.gMax||1536,Math.max(768,768*Math.max(e.cellsX,e.cellsY)));kp(e.originLng,e.originLat,e.cellsX*i,e.cellsY*i,n)}function yp(e,t){Lr&&zi(Lr),Lr=Is(e.cellsX*e.cellRes,e.cellsY*e.cellRes),dc=e.cellsX*e.cellRes*e.cellsY*e.cellRes*2,g0(e,t),Xr()}function hp(e,t,i,n){Lr&&Vs(Lr,e,t,i,n)}function wp(e,t){Fr&&zi(Fr.tex),Fr={tex:Is(e.cellsX*e.cellRes,e.cellsY*e.cellRes),a:e,scale:t},As=e.cellsX*e.cellRes*e.cellsY*e.cellRes*2}function Pp(e,t,i,n){Fr&&Vs(Fr.tex,e,t,i,n)}function Sp(){Fr&&(Lr&&zi(Lr),Lr=Fr.tex,dc=As,As=0,g0(Fr.a,Fr.scale),Fr=null,Xr())}function Bp(e){const t=e.cellSpan||10;Gr&&zi(Gr),Gr=Is(e.cellsX*e.cellRes,e.cellsY*e.cellRes),pc=e.cellsX*e.cellRes*e.cellsY*e.cellRes*2,kt={bounds:[e.originLng,e.originLat,e.cellsX*t,e.cellsY*t],has:1,edgeFade:e.edgeFade||0},Xr()}function Fp(e,t,i,n){Gr&&Vs(Gr,e,t,i,n)}function Gp(){Gr&&(zi(Gr),Gr=null,kt={bounds:[0,0,1,0],has:0,edgeFade:0},pc=0,Xr())}function Tp(e){const t=e.cellSpan||.25;vn&&zi(vn),vn=Is(2*e.cellsX*e.cellRes,e.cellsY*e.cellRes),Yt={bounds:[e.originLng,e.originLat,e.cellsX*t,e.cellsY*t],has:0,edgeFade:e.edgeFade||0},lr.has=0,Xr()}function _p(e,t,i,n){vn&&(Vs(vn,e,t,i,n),e===1?lr.has=lr.bounds[3]>0?1:0:Yt.has||(Yt.has=1,Xr()))}function zp(){vn&&(zi(vn),vn=null,Yt={bounds:[0,0,1,0],has:0,edgeFade:0},lr={bounds:[0,0,1,0],has:0,edgeFade:0},Xr())}function Mp(e){lr={bounds:[e.originLng,e.originLat,e.span,e.span],has:0,edgeFade:e.edgeFade||0}}function Ep(){lr.has=0}const v0=!p.cpuElev,mc=256,m0=64,Ns=112;let ol=null;const Mi=new Map;let qs=0;const Cp=(p.lowMem?16:64)<<20;function b0(){if(ol)return ol;const e=T(fm,"elevResample"),t=l.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,buffer:{hasDynamicOffset:!0,minBindingSize:Ns}},{binding:1,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}}]}),i=l.createRenderPipeline({label:"elevResample",layout:l.createPipelineLayout({bindGroupLayouts:[t]}),vertex:{module:e,entryPoint:"vs"},fragment:{module:e,entryPoint:"fs",targets:[{format:"r16float"}]},primitive:{topology:"triangle-list"}}),n=l.createBuffer({size:mc*m0,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),o=new Uint32Array(Ns/4);return ol={pipe:i,bgl:t,ubuf:n,u32:o,f32:new Float32Array(o.buffer),slot:0},ol}function Up(e){const t=Mi.get(e);if(t)return Mi.delete(e),Mi.set(e,t),t.fresh=0,t;const i=e.data,n=i instanceof Int16Array?0:i instanceof Float32Array?1:-1;if(n<0)return null;let o=i,a=i.byteLength;a&3&&(o=new Int16Array(i.length+1),o.set(i),a=o.byteLength);const u=b0(),d=l.createBuffer({size:a,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});l.queue.writeBuffer(d,0,o.buffer,o.byteOffset,a);const x=l.createBindGroup({layout:u.bgl,entries:[{binding:0,resource:{buffer:u.ubuf,offset:0,size:Ns}},{binding:1,resource:{buffer:d}}]}),c={buf:d,bg:x,bytes:a,kind:n,fresh:a};Mi.set(e,c),qs+=a;for(const[B,k]of Mi){if(qs<=Cp||B===e)break;Mi.delete(B),qs-=k.bytes,k.buf.destroy()}return c}const x0=new WeakMap,Lp=e=>{let t=x0.get(e);return t||(t=e.createView(),x0.set(e,t)),t};function Rp(e,t,i,n,o){if(!v0)return!1;const a=b0(),u=a.u32,d=a.f32;if(!n1(u,d,o,t,i,n))return!1;Vo.cellGpu++;const x=Up(o.tile||o.atlas);if(!x)return!1;er++,u[2]=x.kind;const c=a.slot;a.slot=(c+1)%m0,l.queue.writeBuffer(a.ubuf,c*mc,u.buffer,0,Ns);const B=l.createCommandEncoder(),k=B.beginRenderPass({colorAttachments:[{view:Lp(e),loadOp:"load",storeOp:"store"}]});return k.setViewport(t*n,i*n,n,n,0,1),k.setScissorRect(t*n,i*n,n,n),k.setPipeline(a.pipe),k.setBindGroup(0,x.bg,[c*mc]),k.draw(3),k.end(),l.queue.submit([B.finish()]),self.__perfElev&&(self.__perfElevLast={f16:0,write:0,gpu:1,raw:x.fresh}),!0}const Ap=i1;function Vs(e,t,i,n,o){n&&n.mode?Rp(e,t,i,o,n)||p0(e,t,i,Ap(n,o),o):p0(e,t,i,n,o)}async function Op(e,t,i,n){const o=e==="far"?Gr:e==="stage"?Fr&&Fr.tex:Lr;if(!o)return null;const a=Math.ceil(n*2/256)*256,u=l.createBuffer({size:a*n,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),d=l.createCommandEncoder();d.copyTextureToBuffer({texture:o,origin:{x:t*n,y:i*n}},{buffer:u,bytesPerRow:a,rowsPerImage:n},{width:n,height:n}),l.queue.submit([d.finish()]),await new Promise(B=>setTimeout(B,0)),await u.mapAsync(GPUMapMode.READ);const x=new Uint8Array(u.getMappedRange()),c=new Float32Array(n*n);for(let B=0;B<n;B++){const k=new Uint16Array(x.buffer,x.byteOffset+B*a,n);for(let j=0;j<n;j++)c[B*n+j]=mm(k[j])}return u.unmap(),u.destroy(),c}const Wo=256,Dp=6;let ii=null;function kp(e,t,i,n,o){const a=[e,t,i,n];if(dt&&dt.G===o){dt.mesh=a,ii=null;return}if(p.terrSync||!p.requestDraw||o<=Wo){ii=null,bc(Iu(o),sf(o),o,a);return}if(dt?dt.mesh=a:bc(Iu(Wo),sf(Wo),Wo,a),ii&&ii.G===o){ii.mesh=a;return}const u=ii={G:o,mesh:a,it:l1(o)},d=()=>{if(ii!==u)return;if(u.it.step(Dp)){setTimeout(d,0);return}ii=null;const x=u.it.result();bc(x.uv,x,o,u.mesh),p.requestDraw?.()};setTimeout(d,0)}function bc(e,{idx:t,chunks:i},n,o){dt&&(dt.vbo.destroy(),dt.ibo.destroy(),dt.coarse?.ibo.destroy());const a=l.createBuffer({size:e.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),u=l.createBuffer({size:t.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST});l.queue.writeBuffer(a,0,e),l.queue.writeBuffer(u,0,t),gc=e.byteLength+t.byteLength;let d=null;const x=p.terrCoarse|0;if(x>1&&n>Wo){const c=sf(n,void 0,x),B=l.createBuffer({size:c.idx.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST});l.queue.writeBuffer(B,0,c.idx),gc+=c.idx.byteLength,d={ibo:B,count:c.idx.length,chunks:c.chunks}}dt={vbo:a,ibo:u,count:t.length,G:n,mesh:o,chunks:i,coarse:d}}let y0=p.terrLod!==!1;const Kt={of:0,drawn:0,cull:0,lod0:0,hidden:0,tris:0,pre:0,sil:0,shed:0,fs:0,fast:0},An={near:{drawn:0,of:0},far:{drawn:0,of:0},fine:{drawn:0,of:0},foot:{drawn:0,of:0}};let sl={ibo:null,count:0,chunks:[]},xc=0;const Ip=e=>{const t=dt?.coarse;xc=t&&(e||p.terrCoarseAlways)?p.terrCoarse|0:0,sl=xc?t:dt},Ws=(e,t,i)=>y0?c1(sl.chunks,e,t,Ae.scale,An[i]):(An[i].drawn=An[i].of=sl.chunks.length,[[0,sl.count]]),_t=new Map,Yl=wm(l,R,H,it,V),Np=()=>{for(const e of _t.values())if(e.keep2d)return!0;return!1},mn=new Map;let qp=0;const On=new Set,yc=l.createSampler({magFilter:"nearest",minFilter:"nearest",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"}),h0=l.createSampler({magFilter:"linear",minFilter:"linear",mipmapFilter:"linear",maxAnisotropy:8,addressModeU:"repeat",addressModeV:"repeat"});let Hs=null,w0=null;function Xs(e,t,i){if(Vo.gndMip++,!Hs){const o=l.createShaderModule({code:`@group(0) @binding(0) var s: sampler; @group(0) @binding(1) var t: texture_2d<f32>;
struct VO { @builtin(position) p: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VO { var o: VO; let x = f32((i << 1u) & 2u); let y = f32(i & 2u); o.uv = vec2f(x, 1.0 - y); o.p = vec4f(x * 2.0 - 1.0, y * 2.0 - 1.0, 0.0, 1.0); return o; }
@fragment fn fs(in: VO) -> @location(0) vec4f { return textureSample(t, s, in.uv); }`});Hs=l.createRenderPipeline({label:"mip",layout:"auto",vertex:{module:o,entryPoint:"vs"},fragment:{module:o,entryPoint:"fs",targets:[{format:"rgba8unorm"}]},primitive:{topology:"triangle-list"}}),w0=l.createSampler({magFilter:"linear",minFilter:"linear"})}const n=i??l.createCommandEncoder();for(let o=1;o<t;o++){const a=l.createBindGroup({layout:Hs.getBindGroupLayout(0),entries:[{binding:0,resource:w0},{binding:1,resource:e.createView({baseMipLevel:o-1,mipLevelCount:1})}]}),u=n.beginRenderPass({colorAttachments:[{view:e.createView({baseMipLevel:o,mipLevelCount:1}),loadOp:"clear",storeOp:"store"}]});u.setPipeline(Hs),u.setBindGroup(0,a),u.draw(3),u.end()}i||l.queue.submit([n.finish()])}const P0={format:"rgba8unorm-srgb"},Ho=(e,t)=>{const i=l.createTexture({size:[1,1],format:"rgba8unorm",viewFormats:["rgba8unorm-srgb"],usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});return l.queue.writeTexture({texture:i},new Uint8Array(e),{bytesPerRow:4},[1,1]),{tex:i,view:i.createView(t?P0:void 0)}},Vp=Ho([255,255,255,255],!0),Ei=Ho([255,255,255,255],!1),Wp=Ho([128,128,255,255],!1),Hp=Ho([255,255,255,255],!1),Xp=Ho([255,255,255,255],!0),S0=[Vp,Ei,Wp,Hp,Xp],$p=[!0,!1,!1,!1,!0];function B0(e,t=!0){if(!e)return null;const i=e.bitmap?e.bitmap.width:e.w,n=e.bitmap?e.bitmap.height:e.h,o=1+Math.floor(Math.log2(Math.max(i,n))),a=l.createTexture({size:[i,n],mipLevelCount:o,format:"rgba8unorm",viewFormats:["rgba8unorm-srgb"],usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});return e.bitmap?l.queue.copyExternalImageToTexture({source:e.bitmap},{texture:a},[i,n]):l.queue.writeTexture({texture:a},e.rgba,{bytesPerRow:i*4,rowsPerImage:n},[i,n]),o>1&&Xs(a,o),{tex:a,view:a.createView(t?P0:void 0)}}function jp(e){if(!e)return Ei;const t=e.bitmap?e.bitmap.width:e.w,i=e.bitmap?e.bitmap.height:e.h,n=l.createTexture({size:[t,i],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});return e.bitmap?l.queue.copyExternalImageToTexture({source:e.bitmap},{texture:n},[t,i]):l.queue.writeTexture({texture:n},e.rgba,{bytesPerRow:t*4,rowsPerImage:i},[t,i]),{tex:n,view:n.createView()}}const hc=e=>e<=.0031308?e*12.92:1.055*Math.pow(e,1/2.4)-.055;function F0(e,t){if(!e||e.length<4)return null;const i=e[0],n=e[1],o=e[2];for(let a=4;a<e.length;a+=4)if(e[a]!==i||e[a+1]!==n||e[a+2]!==o)return null;return t?Float32Array.of(i/255,n/255,o/255):Float32Array.of(hc(i/255),hc(n/255),hc(o/255))}const G0=e=>{for(let t=3;t<e.length;t+=4)if(e[t]<0)return!1;return!0},T0=new Set,wc=new WeakMap;let Yp=0;function _0(e,t="meshTexFast"){if(Uu(e,t))return e[t];if(vv(e,t))return null;wc.has(e)||wc.set(e,++Yp);const i=`${wc.get(e)}.${t}`;return T0.has(i)?e[t]:(T0.add(i),Mu(e,l,[t],()=>p.requestDraw?.()),Uu(e,t)?e[t]:null)}const Kp=(e,t)=>{const i=t[0]*t[0]+t[1]*t[1]+t[2]*t[2];if(i<1)return!0;const n=e.bbox;if(!(n[2]>=n[0]&&n[3]>=n[1]))return!1;const o=ir((n[0]+n[2])/2,(n[1]+n[3])/2),a=Math.sqrt(i),u=Math.acos(Math.max(-1,Math.min(1,(o[0]*t[0]+o[1]*t[1]+o[2]*t[2])/a)))+Math.hypot(n[2]-n[0],n[3]-n[1])*(Math.PI/360)+.005;return u<Math.PI/2&&a*Math.cos(u)>1};function Pc(e,t=null,i=null){return l.createBindGroup({layout:ht,entries:[{binding:0,resource:h0},...e.map((n,o)=>({binding:o+1,resource:(n||S0[o]).view})),{binding:gf,resource:(t||i||Ei).view}]})}const $s=new Map,Ci=e=>(e.imagery&&!e.paint?$s.get(e.imagery):void 0)??null;function Sc(e){const t=Ci(e)?.t??null;return e.texs&&(e.texBGDrape??null)!==t&&(e.texBG=Pc(e.texs,e.paint??null,t),e.texBGDrape=t),e.texBG}let bn=null,js=0,Kl=0,Bc=null,Ys=null,Fc=null,Gc=null,Ks=null;const Qs=l.createBuffer({size:pn*24,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),Qp=l.createBindGroup({layout:Jt,entries:[{binding:0,resource:{buffer:Qs,offset:0,size:32}}]}),li=new Float32Array(pn/4*24);function Zp(e){const t=e.width,i=e.height,n=1+Math.floor(Math.log2(Math.max(t,i))),o=l.createTexture({size:[t,i],mipLevelCount:n,format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});l.queue.copyExternalImageToTexture({source:e},{texture:o},[t,i]),n>1&&Xs(o,n);const a=Math.round(t*i*4*4/3);js+=a;const u=o.createView(),d={kind:"tex",tex:o,bg:l.createBindGroup({layout:Ve,entries:[{binding:0,resource:Ds},{binding:1,resource:u}]}),bgN:null,bytes:a,w:t,h:i};return d.bgOf=x=>x?d.bgN||=l.createBindGroup({layout:Ve,entries:[{binding:0,resource:bp},{binding:1,resource:u}]}):d.bg,d}function Jp({pos:e,uv:t,idx:i}){const n=Ht(e,GPUBufferUsage.VERTEX),o=Ht(t,GPUBufferUsage.VERTEX),a=Ht(i,GPUBufferUsage.INDEX),u=e.byteLength+t.byteLength+i.byteLength;return js+=u,{kind:"mesh",bPos:n,bUv:o,bIdx:a,count:i.length,bufs:[n,o,a],bytes:u}}const Tc=[];function eg(e){e&&(Tc.push(e),js-=e.bytes||0)}function z0(){for(const e of Tc)if(e.kind==="tex")e.tex.destroy();else for(const t of e.bufs)t.destroy();Tc.length=0}function tg(e){bn=e}function Zs(){const e=new Float32Array(20);for(let t=0;t<4;t++){const i=t<ge.n?ge.w[t]:null;e[t*4]=i?i.win[0]:0,e[t*4+1]=i?i.win[1]:0,e[t*4+2]=i?i.win[2]:1,e[t*4+3]=i?i.win[3]:1}e[16]=ge.n,e[17]=ge.n&&ge.split?Xc*s.width:-1,l.queue.writeBuffer(jl,0,e)}function rg(e){const t=1+Math.floor(Math.log2(e)),i=l.createTexture({size:[e,e],mipLevelCount:t,format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_DST}),n=Math.round(e*e*4*4/3);return ge.bytes+=n,{tex:i,view:i.createView(),view0:i.createView({baseMipLevel:0,mipLevelCount:1}),size:e,levels:t,win:[0,0,1,1],bytes:n}}function M0(e){e&&(e.tex.destroy(),ge.bytes-=e.bytes)}let E0=null,_c=null;function ng(e,t){E0=e||null,_c=t||null}function ig(e,t,i){const n=!!(bn&&bn.layers.length),o=t&&!(n&&bn.hideFills);ge.rasterOn=n,ge.fillsIn=t;const a=t&&E0;if(!n&&!o&&!a)return ge.split=!1,ge.n&&(ge.n=0,ge.key="",ge.tiles=0,Zs()),null;ge.split=n&&bn.layers.some(W=>W.split);const u=Wv(e,s.width,s.height,kt.has&&kt.maxElev||0),d=e.zoom<Hr.minzoom,x=re.baseAlpha??1,c=t&&i.indexOf("user")>=0,B=c?i.filter(W=>W!=="user"):i,k=o?lg(e):[],j=Hv(u)+`|${n?bn.rev:-1}|${o?Kl+":"+B.join(""):-1}|${d}|${x}|${Br.li}|${a?_c?_c():"":-1}`+(c?`|u${Kl}:${Es.rev}`:"")+(k.length?`|f${k.map(W=>W.ward+":"+W.rev).join(",")}`:"");if(j===ge.key||O0>0&&Xo&&ge.n&&performance.now()-D0<O0)return ge.split&&Zs(),null;let K=!1;const Ge=p.lowMem?1024:2048,$e=Xv(u,Ge);for(let W=0;W<u.length;W++){const ue=u[W],Be=$e[W];(!ge.w[W]||ge.w[W].size!==Be)&&(ge.w[W]&&M0(ge.w[W]),ge.w[W]=rg(Be),K=!0),ge.w[W].win=[ue[0],ue[1],ue[2]-ue[0],ue[3]-ue[1]]}return ge.n!==u.length&&(K=!0),ge.n=u.length,ge.key=j,K&&Xr(),Zs(),{wins:u,rasterOn:n,wantFills:o,seaOff:d,baseA:x,cam:e,hook:a,userIn:c,baseSlots:B,foot:k}}function lg(e){return!xo||Eu()<=0||Br.li<0||(e.pitch||0)<.02||!mn.size?[]:ba(mn,On,e.center,ao)}const zc=.96,Js=new Map,Mc=new ArrayBuffer(96),C0=new Uint32Array(Mc),Ui=new Float32Array(Mc);function og(e,t,i){const n=re.bldColor||[.86,.86,.85],o=t.map(u=>u.ward+":"+u.rev).join("|")+"@"+i[0]+","+i[1]+"#"+n.join(",");let a=Js.get(e);if(a&&a.sig===o)return a.bg;a||(a={sig:"",bg:null,buf:l.createBuffer({size:96,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})},Js.set(e,a)),C0.fill(0),C0[0]=t.length;for(let u=0;u<ao;u++){const d=t[u]&&t[u].bbox,x=d?d[2]-d[0]:1,c=d?d[3]-d[1]:1;Ui[4+u*4]=d?(i[0]-d[0])/x:2e9,Ui[5+u*4]=d?(i[1]-d[1])/c:2e9,Ui[6+u*4]=d?1/x:0,Ui[7+u*4]=d?1/c:0}return Ui[20]=n[0]*zc,Ui[21]=n[1]*zc,Ui[22]=n[2]*zc,Ui[23]=1,l.queue.writeBuffer(a.buf,0,Mc),a.sig=o,a.bg=l.createBindGroup({layout:di,entries:[{binding:0,resource:{buffer:Qs,offset:0,size:32}},{binding:1,resource:{buffer:a.buf}},...[0,1,2,3].map(u=>({binding:2+u,resource:t[u]?t[u].view:oi})),{binding:6,resource:yc}]}),a.bg}function sg(e,t){if(!e)return;Vo.gndBake++;const{wins:i,rasterOn:n,wantFills:o,seaOff:a,baseA:u,cam:d,hook:x,userIn:c,baseSlots:B,foot:k}=e;if(ge.tiles=0,ge.faces=0,Bc||(Bc=l.createRenderPipeline({label:"rasAtlas",layout:$n,vertex:{module:Pl,entryPoint:"vs",buffers:Sl},fragment:{module:Pl,entryPoint:"fs",targets:[{format:"rgba8unorm",blend:it}]},primitive:{topology:"triangle-list"}})),Ys||(Ys=l.createRenderPipeline({label:"atlasFill",layout:bo,vertex:{module:mo,entryPoint:"vs",buffers:Tn},fragment:{module:mo,entryPoint:"fs",targets:[{format:"rgba8unorm",blend:it}]},primitive:{topology:"triangle-list"}})),mt&&!Fc){const W=T(df(yf,"AFOut","ATLAS_FILL_MD"),"atlasFillMd");Fc=l.createRenderPipeline({label:"atlasFillMD",layout:l.createPipelineLayout({bindGroupLayouts:[C,U,Jt,ia]}),vertex:{module:W,entryPoint:"vs",buffers:la},fragment:{module:W,entryPoint:"fs",targets:[{format:"rgba8unorm",blend:it}]},primitive:{topology:"triangle-list"}})}if(k.length&&!Gc&&(Gc=l.createRenderPipeline({label:"atlasFoot",layout:l.createPipelineLayout({bindGroupLayouts:[C,U,di]}),vertex:{module:xo,entryPoint:"vs",buffers:Tn},fragment:{module:xo,entryPoint:"fs",targets:[{format:"rgba8unorm",blend:it}]},primitive:{topology:"triangle-list"}})),k.length&&mt&&!Ks){const W=T(df(ed,"AFOut","ATLAS_FOOT_MD"),"atlasFootMd");Ks=l.createRenderPipeline({label:"atlasFootMD",layout:l.createPipelineLayout({bindGroupLayouts:[C,U,di,ia]}),vertex:{module:W,entryPoint:"vs",buffers:la},fragment:{module:W,entryPoint:"fs",targets:[{format:"rgba8unorm",blend:it}]},primitive:{topology:"triangle-list"}})}let j=0,K=0;const Ge=[];for(let W=0;W<i.length;W++){const ue=ge.w[W],Be=i[W],de=[];if(n){for(const Ue of["under","over"])for(const nt of bn.layers)if(nt.order===Ue)for(const st of nt.draws){const Ye=st.bounds;if(Ye[2]<=Be[0]||Ye[0]>=Be[2]||Ye[3]<=Be[1]||Ye[1]>=Be[3])continue;if(j>=Ss){console.warn(`[gpu] raster atlas draws exceed ${Ss} = truncated`);break}const Ke=j*(pn/4);Vr[Ke]=st.nw[0]-ue.win[0],Vr[Ke+1]=st.nw[1]-ue.win[1],Vr[Ke+2]=1/ue.win[2],Vr[Ke+3]=1/ue.win[3],Vr[Ke+4]=st.uvT[0],Vr[Ke+5]=st.uvT[1],Vr[Ke+6]=st.uvT[2],Vr[Ke+7]=st.uvT[3],Vr[Ke+8]=nt.opacity*(st.a??1),Vr[Ke+9]=0,Vr[Ke+10]=0,Vr[Ke+11]=0,de.push({d:st,slot:j,order:Ue,nearest:nt.resampling==="nearest",split:nt.split||0}),j++,ge.tiles++}}const I=[],oe={},Pe=[...o?B:[],...c?["user"]:[]];for(const Ue of Pe){const nt=Le[Ue];if(!na(nt))continue;const st=Ue==="user";oe[Ue]=[];for(const Ye of st?[0]:[0,1]){const Ke=K*(pn/4);li[Ke]=nt.origin[0]-ue.win[0],li[Ke+1]=nt.origin[1]-ue.win[1],li[Ke+2]=1/ue.win[2],li[Ke+3]=1/ue.win[3],li[Ke+4]=Ye,li[Ke+5]=st?1:u,li[Ke+6]=0,li[Ke+7]=0,oe[Ue][Ye]=K,K++}}const pt=t0(oe.user&&o?[...B].reverse().find(Ue=>oe[Ue]):null);for(const Ue of Pe){if(!oe[Ue]||Ue==="user")continue;if(Ue!==pt.host||!pt.anchors.length){I.push({slot:Ue,gate:0,at:oe[Ue][0],user:!1},{slot:Ue,gate:1,at:oe[Ue][1],user:!1});continue}let nt=-1/0;for(const st of pt.anchors)I.push({slot:Ue,gate:0,at:oe[Ue][0],user:!1,lo:nt,hi:st},{slot:"user",gate:0,at:oe.user[0],user:!0,pick:Ye=>pt.anchorOf(Ye.li)===st}),nt=st;I.push({slot:Ue,gate:0,at:oe[Ue][0],user:!1,lo:nt,hi:1/0},{slot:Ue,gate:1,at:oe[Ue][1],user:!1})}oe.user&&I.push({slot:"user",gate:0,at:oe.user[0],user:!0,pick:pt.host?Ue=>pt.anchorOf(Ue.li)===1/0:null}),Ge.push({a:ue,tiles:de,fills:I,index:W})}j&&l.queue.writeBuffer(Qa,0,Vr.buffer,0,j*pn),K&&l.queue.writeBuffer(Qs,0,li.buffer,0,K*pn);const $e=l.createCommandEncoder();for(const{a:W,tiles:ue,fills:Be,index:de}of Ge){let I=$e.beginRenderPass({colorAttachments:[{view:W.view0,loadOp:"clear",clearValue:{r:0,g:0,b:0,a:0},storeOp:"store"}]});for(const oe of ge.split?[-1,1]:[0]){const Pe=oe>0?W.size>>1:0,pt=oe?W.size>>1:W.size;I.setViewport(Pe,0,pt,W.size,0,1);const Ue=Ye=>{let Ke=!1;for(const bt of ue)bt.order!==Ye||oe&&bt.split&&bt.split!==oe||(Ke||(I.setPipeline(Bc),Ke=!0),I.setBindGroup(0,Zd,[bt.slot*pn]),I.setBindGroup(1,bt.d.tex.bgOf?bt.d.tex.bgOf(bt.nearest):bt.d.tex.bg),I.setVertexBuffer(0,bt.d.mesh.bPos),I.setVertexBuffer(1,bt.d.mesh.bUv),I.setIndexBuffer(bt.d.mesh.bIdx,"uint16"),I.drawIndexed(bt.d.mesh.count))},nt=()=>{if(Be.length){I.setPipeline(Ys),I.setBindGroup(1,h[Xe.normal]);for(const{slot:Ye,gate:Ke,at:bt,user:Nn,lo:hn=-1/0,hi:tn=1/0,pick:It=null}of Be){const $r=Le[Ye];if(I.setBindGroup(0,Os[Ye]),I.setBindGroup(2,Qp,[bt*pn]),$r.md){I.setPipeline(Fc),I.setBindGroup(3,Rc()),I.setVertexBuffer(0,mt.fillV.buf),I.setIndexBuffer(mt.fillI.buf,"uint32");for(const gt of $r.md.layers){if(gt.kind!=="fill"||!(It?It(gt):gt.li>=hn&&gt.li<tn)||gt.pat)continue;const fl=Sa(gt.li)!=null,wn=gt.li===Hr.li||gt.li===Hr.li2;if((fl?1:0)===Ke&&!(!Nn&&(fl||wn)&&a)&&!(Br.li>=0&&gt.li===Br.li)){I.setBindGroup(1,gt.pt?wg[gt.pt-1]:h[Xe.normal]),I.setVertexBuffer(1,$r.md.orgBuf,gt.orgOff);for(let rn=0;rn<gt.counts.length;rn++)I.drawIndexed(gt.counts[rn],1,gt.offsets[rn]>>2,0,rn)}}I.setPipeline(Ys),I.setBindGroup(1,h[Xe.normal]);continue}for(const gt of $r.draws){if(gt.kind!=="fill"||!(It?It(gt):gt.li>=hn&&gt.li<tn))continue;const fl=Sa(gt.li)!=null,wn=gt.li===Hr.li||gt.li===Hr.li2;(fl?1:0)===Ke&&(!Nn&&(fl||wn)&&a||Br.li>=0&&gt.li===Br.li||(I.setVertexBuffer(0,gt.bPos),I.setVertexBuffer(1,gt.bCol),gt.bIdx?(I.setIndexBuffer(gt.bIdx,"uint32"),I.drawIndexed(gt.count)):I.draw(gt.count)))}}}},st=()=>{if(!k.length)return;const Ye=new Set;for(const{slot:Ke,gate:bt,at:Nn,user:hn}of Be){if(hn||bt!==0||Ye.has(Ke))continue;Ye.add(Ke);const tn=Le[Ke];if(I.setBindGroup(0,Os[Ke]),I.setBindGroup(1,h[Xe.normal]),I.setBindGroup(2,og(Ke,k,tn.origin||[0,0]),[Nn*pn]),tn.md){if(!Ks)continue;I.setPipeline(Ks),I.setBindGroup(3,Rc()),I.setVertexBuffer(0,mt.fillV.buf),I.setIndexBuffer(mt.fillI.buf,"uint32");for(const It of tn.md.layers)if(!(It.kind!=="fill"||It.li!==Br.li)){I.setVertexBuffer(1,tn.md.orgBuf,It.orgOff);for(let $r=0;$r<It.counts.length;$r++)I.drawIndexed(It.counts[$r],1,It.offsets[$r]>>2,0,$r)}continue}I.setPipeline(Gc);for(const It of tn.draws)It.kind!=="fill"||It.li!==Br.li||(I.setVertexBuffer(0,It.bPos),I.setVertexBuffer(1,It.bCol),It.bIdx?(I.setIndexBuffer(It.bIdx,"uint32"),I.drawIndexed(It.count)):I.draw(It.count))}};if(Ue("under"),nt(),st(),Ue("over"),x){I.end();try{ge.faces+=x(d,{enc:$e,view:W.view0,size:W.size,win:W.win,index:de,...oe?{vp:[Pe,pt]}:{}})|0}catch(Ye){console.error("[gpu] ground hook",Ye?.message)}I=$e.beginRenderPass({colorAttachments:[{view:W.view0,loadOp:"load",storeOp:"store"}]}),I.setViewport(Pe,0,pt,W.size,0,1)}}I.end()}if(!p.gndMipSep)for(const{a:W}of Ge)W.levels>1&&Xs(W.tex,W.levels,$e);if(l.queue.submit([$e.finish()]),p.gndMipSep)for(const{a:W}of Ge)W.levels>1&&Xs(W.tex,W.levels);D0=performance.now()}const U0=l.createTexture({size:[1,1],format:"r8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),oi=U0.createView(),Ec=l.createBuffer({size:96,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),Cc=new ArrayBuffer(96),ag=new Uint32Array(Cc),ea=new Float32Array(Cc);let ta=null,Ql="";function Uc(e,t){const i=e.map(n=>n.ward+":"+n.rev).join("|")+"@"+t[0]+","+t[1];if(ta&&i===Ql)return ta;Ql=i,ag[0]=e.length;for(let n=0;n<ao;n++){const o=e[n]&&e[n].bbox,a=o?o[2]-o[0]:1,u=o?o[3]-o[1]:1;ea[4+n*4]=o?(t[0]-o[0])/a:2e9,ea[5+n*4]=o?(t[1]-o[1])/u:2e9,ea[6+n*4]=o?1/a:0,ea[7+n*4]=o?1/u:0}return l.queue.writeBuffer(Ec,0,Cc),ta=l.createBindGroup({layout:Ce,entries:[{binding:0,resource:{buffer:Ec}},{binding:1,resource:e[0]?e[0].view:oi},{binding:2,resource:e[1]?e[1].view:oi},{binding:3,resource:e[2]?e[2].view:oi},{binding:4,resource:e[3]?e[3].view:oi},{binding:5,resource:yc}]}),ta}const L0=l.createBuffer({size:96,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),cg=l.createBindGroup({layout:Ce,entries:[{binding:0,resource:{buffer:L0}},{binding:1,resource:oi},{binding:2,resource:oi},{binding:3,resource:oi},{binding:4,resource:oi},{binding:5,resource:yc}]});function fg(e){er++;for(const i of[...Li.keys()])(i===e||i.startsWith(e+"#"))&&I0(i);for(const i of[..._t.keys()]){if(i!==e&&!i.startsWith(e+"#"))continue;const n=_t.get(i);n.vbo.destroy(),n.nbo.destroy(),n.ibo.destroy(),n.uvbo?.destroy(),n.cbo?.destroy(),n.mcbo?.destroy(),n.cs?.cub.destroy(),n.uvmbo?.destroy();for(const o of n.meta?.texs||[])o!==Ei&&o.tex.destroy();n.paint?.tex.destroy();for(const o of n.texs||[])o?.tex.destroy();_t.delete(i)}const t=mn.get(e);t&&(t.tex.destroy(),mn.delete(e)),On.delete(e),Ql="\0"}function R0(e,t,i){if(i){for(let n=0;n<3;n++)e[t+196+n*4]=i[n*3],e[t+197+n*4]=i[n*3+1],e[t+198+n*4]=i[n*3+2];e[t+208]=i[9],e[t+209]=i[10],e[t+210]=i[11],e[t+211]=1}else e[t+196]=1,e[t+197]=0,e[t+198]=0,e[t+200]=0,e[t+201]=1,e[t+202]=0,e[t+204]=0,e[t+205]=0,e[t+206]=1,e[t+208]=0,e[t+209]=0,e[t+210]=0,e[t+211]=0}const ug=p.flatVec===!0,dg=p.lineElev|0,A0=p.lineElevMove|0,O0=p.gndHold>0?p.gndHold:0;let D0=-1e9,Xo=!1;const pg=p.elevCheap===!0,gg=p.nearClip>0?p.nearClip:0,br=p.clipK>0?2**Math.round(p.clipK):1,vg=p.meshChunk===!0,k0=1<<20,Li=new Map,ra=[];function I0(e){const t=Li.get(e);t&&(t.pre.vbo.destroy(),t.pre.nbo.destroy(),t.pre.ibo.destroy(),Li.delete(e),ra.push(t.data))}function mg(e){const t=performance.now();for(;Li.size;){const[i,n]=Li.entries().next().value;for(;n.jobs.length;){const o=n.jobs[0],a=o.src,u=Math.min(k0,a.byteLength-o.off);if(l.queue.writeBuffer(o.buf,o.off,a.buffer,a.byteOffset+o.off,u),o.off+=u,o.off>=a.byteLength&&n.jobs.shift(),performance.now()-t>=e)break}if(n.jobs.length||(Li.delete(i),N0(i,n.data,n.pre),ra.push(n.data),performance.now()-t>=e))break}return ra.splice(0)}function N0(e,t,i){if(er++,i||I0(e),!t){fg(e);return}if(vg&&!i&&t.pos?.length&&t.idx?.length&&!(t.uv&&t.col)&&t.pos.byteLength+t.idx.byteLength>k0){const o=t.nrm instanceof Int8Array?t.nrm:Int8Array.from(t.nrm||new Int8Array(t.pos.length/3*4)),a=(d,x)=>l.createBuffer({size:d.byteLength+3&-4,usage:x|GPUBufferUsage.COPY_DST}),u={vbo:a(t.pos,GPUBufferUsage.VERTEX),nbo:a(o,GPUBufferUsage.VERTEX),ibo:a(t.idx,GPUBufferUsage.INDEX)};Li.set(e,{data:t,nrm:o,pre:u,jobs:[{buf:u.vbo,src:t.pos,off:0},{buf:u.nbo,src:o,off:0},{buf:u.ibo,src:t.idx,off:0}]});return}const n=_t.get(e);if(n){n.vbo.destroy(),n.nbo.destroy(),n.ibo.destroy(),n.uvbo?.destroy(),n.cbo?.destroy(),n.mcbo?.destroy(),n.cs?.cub.destroy(),n.uvmbo?.destroy();for(const o of n.meta?.texs||[])o!==Ei&&o.tex.destroy();for(const o of n.texs||[])o?.tex.destroy();_t.delete(e)}if(t.pos?.length&&t.idx?.length){const o=t.nrm instanceof Int8Array?t.nrm:Int8Array.from(t.nrm||new Int8Array(t.pos.length/3*4)),a=i?i.vbo:l.createBuffer({size:t.pos.byteLength+3&-4,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),u=i?i.nbo:l.createBuffer({size:o.byteLength+3&-4,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),d=i?i.ibo:l.createBuffer({size:t.idx.byteLength+3&-4,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST});i||(l.queue.writeBuffer(a,0,t.pos.buffer,t.pos.byteOffset,t.pos.byteLength),l.queue.writeBuffer(u,0,o.buffer,o.byteOffset,o.byteLength),l.queue.writeBuffer(d,0,t.idx.buffer,t.idx.byteOffset,t.idx.byteLength));const x=!!(t.uv&&t.col);let c=null,B=null,k=null,j=null;x&&(c=l.createBuffer({size:t.uv.byteLength+3&-4,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),B=l.createBuffer({size:t.col.byteLength+3&-4,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),l.queue.writeBuffer(c,0,t.uv.buffer,t.uv.byteOffset,t.uv.byteLength),l.queue.writeBuffer(B,0,t.col.buffer,t.col.byteOffset,t.col.byteLength),k=["tex","texMR","texN","texOcc","texEm"].map((de,I)=>B0(t[de],$p[I])),j=Pc(k));let K=null;x&&t.mc?.length&&(K=l.createBuffer({size:t.mc.byteLength+3&-4,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),l.queue.writeBuffer(K,0,t.mc.buffer,t.mc.byteOffset,t.mc.byteLength));let Ge=null;x&&t.uvm?.length&&(Ge=l.createBuffer({size:t.uvm.byteLength+3&-4,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),l.queue.writeBuffer(Ge,0,t.uvm.buffer,t.uvm.byteOffset,t.uvm.byteLength));const $e=x&&t.meta?.props&&t.meta.texs?.length?{props:t.meta.props,sig:JSON.stringify(t.meta.props),texs:t.meta.texs.map(de=>jp(de))}:null,W=t.pbr||null,ue=x&&t.alphaMode==="BLEND",Be=x?t.alphaMode==="MASK"?t.alphaCutoff??.5:ue?1/255:-1:-1;_t.set(e,{vbo:a,nbo:u,ibo:d,textured:x,blend:ue,cut:Be,pre:ue&&!!t.preOpaque,uvbo:c,cbo:B,texs:k,texBG:j,pbr:W,csLit:t.csLit||"pbr",wind:!!t.wind,count:t.idx.length,origin:t.origin||[0,0,0],bbox:t.bbox||[1e9,1e9,-1e9,-1e9],ward:t.ward||String(e).split("#")[0],lodH:t.lodH||null,lodCounts:t.lodCounts||null,liteCounts:t.liteCounts||null,backCull:!!t.backCull&&!!t.wind,wound:!!t.wound,two:t.twoSided?1:0,noCull:!!t.noCull,colSrgb:!!t.colSrgb,noLift:!!t.noLift,baked:!!t.liftBaked,drape:!!t.drape,keep2d:!!t.keep2d,noCast:t.castShadow===!1||!!t.keep2d&&t.castShadow!==!0,custom:t.custom??null,split:t.split??0,sh:t.sh&&t.sh.length>=27?Float32Array.from(t.sh):null,ol:t.outline?Float32Array.from(t.outline):null,noClip:!!t.noClip,imagery:t.imagery??null,mcJ:t.mcJ&&t.mcJ.length>=9?Float32Array.from(t.mcJ):null,mcbo:K,cs:null,uvmbo:Ge,meta:$e,plain:Bn&&x&&!k.some(Boolean)&&G0(o),flat:Bn&&x?F0(t.col,!!t.colSrgb):null})}if(t.ward&&(t.maskCells||t.mask)&&(t.maskN|0)>0&&t.maskBbox){const o=t.maskN|0;let a=mn.get(t.ward),u=!1;if(!a||a.n!==o){a&&a.tex.destroy();const c=l.createTexture({size:[o,o],format:"r8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});a={ward:t.ward,rev:0,tex:c,view:c.createView(),bbox:t.maskBbox,n:o,bytes:new Uint8Array(o*o)},mn.set(t.ward,a),u=!0}a.bbox=t.maskBbox,pv(a.bytes,t.maskCells,t.mask);const[d,x]=u||t.mask||!t.maskCells?[0,o-1]:gv(t.maskCells,o);x>=d&&l.queue.writeTexture({texture:a.tex,origin:[0,d]},a.bytes,{offset:d*o,bytesPerRow:o,rowsPerImage:x-d+1},[o,x-d+1]),a.rev=++qp,Ql="\0"}}function bg(e,t){er++,t?On.delete(e):On.add(e),Ql="\0"}const Le={base:{origin:[0,0],draws:[],bld:null},main:{origin:[0,0],draws:[],bld:null},user:{origin:[0,0],draws:[],bld:null}};let pr=null;function Ht(e,t){const i=l.createBuffer({size:e.byteLength+3&-4,usage:t|GPUBufferUsage.COPY_DST});return l.queue.writeBuffer(i,0,e.buffer,e.byteOffset,e.byteLength),i}const q0=e=>e instanceof Uint8Array?e:Uint8Array.from(e,t=>Math.max(0,Math.min(255,Math.round(t*255))));function Lc(e){const t=Le[e].fadePrev;if(t){for(const i of t.draws)for(const n of i.bufs)n.destroy();if(t.bld)for(const i of t.bld.bufs)i.destroy();Le[e].fadePrev=null}}function $o(e){Lc(e);for(const t of Le[e].draws)for(const i of t.bufs)i.destroy();if(Le[e].bld)for(const t of Le[e].bld.bufs)t.destroy();Le[e].md&&Le[e].md.orgBuf.destroy(),Le[e]={origin:Le[e].origin,draws:[],bld:null}}const xg=4096,na=e=>e.draws.length>0||!!(e.md&&e.md.layers.length),mt=p.noMD?null:{fillV:{buf:null,bytes:0},fillI:{buf:null,bytes:0},bldV:{buf:null,bytes:0},line:{buf:null,bytes:0},lineBG:null,lineOver:!1};let V0=0,W0=0;const H0=l.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}},{binding:1,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}}]}),ia=l.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}}]}),X0=l.createBindGroupLayout({entries:[]}),$0=l.createBindGroup({layout:X0,entries:[]}),la=[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x2"},{shaderLocation:1,offset:8,format:"unorm8x4"}]},{arrayStride:8,stepMode:"instance",attributes:[{shaderLocation:2,offset:0,format:"float32x2"}]}],j0=[{arrayStride:8,stepMode:"instance",attributes:[{shaderLocation:0,offset:0,format:"float32x2"}]}],Y0=[{arrayStride:24,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32"},{shaderLocation:2,offset:16,format:"float32x2"}]},{arrayStride:8,stepMode:"instance",attributes:[{shaderLocation:3,offset:0,format:"float32x2"}]}],K0={fillV:12,fillI:4,bldV:24,line:32},yg={fillV:GPUBufferUsage.VERTEX,fillI:GPUBufferUsage.INDEX,bldV:GPUBufferUsage.VERTEX,line:GPUBufferUsage.STORAGE};function Q0(){const e=l.limits.maxStorageBufferBindingSize,t=mt.line;t.bytes>e&&!mt.lineOver&&(mt.lineOver=!0,console.warn(`[gpu] md line pool ${t.bytes>>20}MB exceeds maxStorageBufferBindingSize ${e>>20}MB = segments beyond the limit are not drawn`)),mt.lineBG=l.createBindGroup({layout:H0,entries:[{binding:0,resource:{buffer:t.buf,offset:0,size:Math.min(t.bytes,e)}},{binding:1,resource:{buffer:Dn.buf}}]})}const Zl=Zv(),Dn={buf:l.createBuffer({size:64,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),bytes:64,bg:null},Rc=()=>Dn.bg??=l.createBindGroup({layout:ia,entries:[{binding:0,resource:{buffer:Dn.buf}}]});function hg(){const e=Zl.takeDirty();if(!e)return;const t=Zl.data,i=e1*4;if(t.byteLength>Dn.bytes){Dn.buf.destroy(),Dn.buf=l.createBuffer({size:t.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),Dn.bytes=t.byteLength,Dn.bg=null,l.queue.writeBuffer(Dn.buf,0,t),mt&&mt.line.buf&&Q0();return}l.queue.writeBuffer(Dn.buf,e[0]*i,t.buffer,e[0]*i,(e[1]-e[0]+1)*i)}const Z0=l.createBuffer({size:St*2,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),wg=[1,2].map(e=>l.createBindGroup({layout:U,entries:[{binding:0,resource:{buffer:Z0,offset:(e-1)*St,size:Ta}},...g(r)]})),Ac=new Float32Array(St/4*2);function Pg(e,t){const i=mt[e];if(!i||!K0[e])return;const n=t*K0[e];if(n<=i.bytes)return;const o=l.createBuffer({size:n,usage:yg[e]|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC});if(i.buf){const a=l.createCommandEncoder();a.copyBufferToBuffer(i.buf,0,o,0,i.bytes),l.queue.submit([a.finish()]),i.buf.destroy()}V0+=n-i.bytes,i.buf=o,i.bytes=n,e==="line"&&Q0()}function Sg(e){e.fill&&mt.fillV.buf&&l.queue.writeBuffer(mt.fillV.buf,e.fill.base*12,e.fill.buf),e.idx&&mt.fillI.buf&&l.queue.writeBuffer(mt.fillI.buf,e.idx.base*4,e.idx.arr),e.line&&mt.line.buf&&l.queue.writeBuffer(mt.line.buf,e.line.base*32,e.line.arr),e.bld&&mt.bldV.buf&&l.queue.writeBuffer(mt.bldV.buf,e.bld.base*24,e.bld.arr),e.rows&&Zl.rows(e.rows)}function Bg(e){if(!Le[e.slot])return;const t=self.__perfScene?performance.now():0;Kl++,W0++,$o(e.slot);let i=0;for(const c of e.layers)i+=c.counts.length;if(e.bld)for(const c of e.bld)i+=c.counts.length;const n=new Float32Array(Math.max(2,i*2));let o=0;const a=c=>{const B=o*8;return n.set(c,o*2),o+=c.length>>1,B},u=e.layers.map(c=>{const B=c.cj||0,k=c.kind==="line"?ku(c.dash,B):null,j=c.fx||null;return{kind:c.kind,li:c.li,counts:c.counts,offsets:c.offsets,firsts:c.firsts,orgOff:a(c.origins),...c.pat?{pat:c.pat}:{},cj:B,dash:k,fx:j,lxk:c.kind==="fill"?Cr(j,c.pat):Rt(B,c.dash,j,c.lt),pz:c.pz||null,pt:c.pt||0,lt:c.lt||null}}),d=e.bld?e.bld.map(c=>({counts:c.counts,firsts:c.firsts,orgOff:a(c.origins)})):null,x=l.createBuffer({size:n.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});if(l.queue.writeBuffer(x,0,n),Le[e.slot]={origin:e.origin,draws:[],bld:null,md:{layers:u,bld:d,orgBuf:x}},t){const c=performance.now()-t;c>4&&(self.__perfHitch||={elev:0,scene:0}).scene++,console.log(`[scene] apply ${e.slot} ${c.toFixed(1)}ms ${n.byteLength/1024|0}KB layers=${u.length} md=1 draws=${i}`)}}const J0=new Map,eu=new Map,Oc=(e,t,i)=>{let n=eu.get(e);return n||eu.set(e,n=T(t,i)),n};function tu(e,t){const i=`${e}:${t}`;let n=J0.get(i);if(n)return n;const o=e==="p"?{fill:La,line:us,bld:ds,lbl:""}:e==="r"?{fill:Ea,line:uo,bld:Ca,lbl:"Sh"}:e==="c"?{fill:rd,line:ff,bld:nd,lbl:"Clip"}:{fill:id,line:uf,bld:ld,lbl:"ShClip"},a=e==="p"?X0:e==="r"?He.bgl:e==="c"?be.bgl:be.bglShCl,u=l.createPipelineLayout({bindGroupLayouts:[C,U,a,ia]}),d=e==="p"?le:e==="r"?He.lay.bld:e==="c"?be.lay.bld:be.laySh.bld,x=l.createPipelineLayout({bindGroupLayouts:[C,U,a,H0]}),c=Oc(`fill${o.lbl}`,df(o.fill,"FillOut",`FILL_MD${o.lbl}`),`fill${o.lbl}`),B=Oc(`line${o.lbl}`,dm(o.line,`LINE_MD${o.lbl}`),`line${o.lbl}`),k=Oc(`bld${o.lbl}`,ad(o.bld,`BUILDING_MD${o.lbl}`),`building${o.lbl}`),j={count:t},K=(Ge,$e,W,ue,Be=ze)=>l.createRenderPipeline({label:xt(),layout:ue,vertex:{module:Ge,entryPoint:"vs",buffers:$e},fragment:{module:Ge,entryPoint:"fs",targets:[Be]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:W,multisample:j});return n=Sn(`md${t}x`,ae,{fillOff:()=>K(c,la,Lt,u),fillTest:()=>K(c,la,Gn,u),lineOff:()=>K(B,j0,Lt,x),lineTest:()=>K(B,j0,Gn,x),bld:()=>K(k,Y0,Vt,d)}),J0.set(i,n),n}let ru=null,nu=null;function Fg(e){const t=e?nu:ru;if(t)return t;const i=T(ad(e?od:Ua,e?"BUILDING_CAST_CLIP_MD":"BUILDING_CAST_MD"),e?"buildingCastClip":"buildingCast"),n=l.createRenderPipeline({label:e?"mdCastClip":"mdCast",layout:e?be.layCast.bld:le,vertex:{module:i,entryPoint:"vs",buffers:Y0},fragment:{module:i,entryPoint:"fs",targets:[]},primitive:{topology:"triangle-list"},depthStencil:{format:"depth32float",depthWriteEnabled:!0,depthCompare:"less",depthBiasSlopeScale:3}});return e?nu=n:ru=n,n}function Gg(e,t="main"){if(!Le[t])return;const i=self.__perfScene?performance.now():0;Kl++;let n=null;!p.noFade&&!e.noFade&&t==="main"&&Le[t].draws.length&&Le[t].origin&&e.origin&&Le[t].origin[0]===e.origin[0]&&Le[t].origin[1]===e.origin[1]&&(Lc(t),n={draws:Le[t].draws,bld:Le[t].bld},Le[t].draws=[],Le[t].bld=null),$o(t);const o=[];for(let u of e.layers||[])if(u)if(u.kind==="fill"){if(!u.pos.length||Ft&&u.pat)continue;const d=Ht(u.pos,GPUBufferUsage.VERTEX),x=Ht(q0(u.col),GPUBufferUsage.VERTEX),c=u.idx&&u.idx.length,B=c?Ht(u.idx instanceof Uint32Array?u.idx:Uint32Array.from(u.idx),GPUBufferUsage.INDEX):null,k=u.fx||null,j=u.pat||null;o.push({kind:"fill",li:u.li,bufs:B?[d,x,B]:[d,x],bPos:d,bCol:x,bIdx:B,count:c?u.idx.length:u.pos.length/2,fx:k,pat:j,lxk:Cr(k,j),pz:u.pz||null})}else{if(Ft&&u.dist&&(u=b1(u,e.origin)),!u.half.length)continue;const d=u.half.length,x=Ft?null:u.jf||null,c=!!x,B=(Ue,nt)=>{const st=new Float32Array(Ue.length+2);return st.set(Ue,nt?2:0),st},k=Ht(c?B(u.P1,!0):u.P1,GPUBufferUsage.VERTEX),j=Ht(c?B(u.P2,!1):u.P2,GPUBufferUsage.VERTEX),K=new ArrayBuffer(d*8),Ge=new Uint8Array(K),$e=new Float32Array(K),W=q0(u.col);for(let Ue=0;Ue<d;Ue++)Ge[Ue*8]=W[Ue*4],Ge[Ue*8+1]=W[Ue*4+1],Ge[Ue*8+2]=W[Ue*4+2],Ge[Ue*8+3]=W[Ue*4+3],$e[Ue*2+1]=u.half[Ue];const ue=Ht($e,GPUBufferUsage.VERTEX),Be=u.off?Ht(u.off,GPUBufferUsage.VERTEX):null;let de=null;if(x||u.dist){const Ue=new Float32Array(d*2);for(let nt=0;nt<d;nt++)Ue[nt*2]=x?x[nt]:0,Ue[nt*2+1]=u.dist?u.dist[nt]:0;de=Ht(Ue,GPUBufferUsage.VERTEX)}(!Be||!de)&&$f(d);const I=x?u.cj??0:0,oe=u.dist?ku(u.dash,I):null,Pe=u.fx||null,pt=[k,j,ue];Be&&pt.push(Be),de&&pt.push(de),o.push({kind:"line",li:u.li,bufs:pt,bP1:k,bP2:j,bCH:ue,bOff:Be,bJd:de,pad:c,count:d,cj:I,dash:oe,fx:Pe,lxk:Rt(I,oe?u.dash:void 0,Pe,u.lt),lt:u.lt||null,pz:u.pz||null})}let a=null;if(e.buildings&&e.buildings.pos.length){const u=Ht(e.buildings.pos,GPUBufferUsage.VERTEX),d=Ht(e.buildings.shade,GPUBufferUsage.VERTEX),x=Ht(e.buildings.anchor,GPUBufferUsage.VERTEX);a={bufs:[u,d,x],bPos:u,bSh:d,bAnc:x,count:e.buildings.pos.length/3}}if(Le[t]={origin:e.origin,draws:o,bld:a,fadePrev:n,fadeT0:n?performance.now():0},i){let u=0,d=0;for(const c of e.layers||[])if(c){d++;for(const B of["pos","col","idx","P1","P2","half","off"])c[B]&&(u+=c[B].byteLength)}e.buildings&&(u+=e.buildings.pos.byteLength+e.buildings.shade.byteLength+e.buildings.anchor.byteLength);const x=performance.now()-i;x>4&&(self.__perfHitch||={elev:0,scene:0}).scene++,console.log(`[scene] apply ${t} ${x.toFixed(1)}ms ${u/1024|0}KB layers=${d} fade=${n?1:0}`)}}const Tg=new Float32Array(eb);let en=null,al=0;function Dc(e,t,i){const n=as(i);e[t]=n.F[0],e[t+1]=n.F[1],e[t+2]=n.F[2],e[t+3]=0,e[t+4]=n.X[0],e[t+5]=n.X[1],e[t+6]=n.X[2],e[t+7]=0,e[t+8]=n.Y[0],e[t+9]=n.Y[1],e[t+10]=n.Y[2],e[t+11]=0,e[t+12]=n.E[0],e[t+13]=n.E[1],e[t+14]=n.E[2],e[t+15]=n.c}const Tr=e=>zs?zs.fog:e;function iu(e,t,i){const n=au,o=Math.hypot(i.eye[0],i.eye[1],i.eye[2])*6378137,a=(u,d)=>u?Math.max(d,Math.min(1,(o-u[0])/(u[1]-u[0]))):1;e[t]=n?n.dir[0]:0,e[t+1]=n?n.dir[1]:0,e[t+2]=n?n.dir[2]:1,e[t+3]=n?n.normal==="up"?2:1:0,e[t+4]=n?n.lambert[0]:1,e[t+5]=n?n.lambert[1]:0,e[t+6]=n?a(n.fade,0):0,e[t+7]=n&&n.night?a(n.night,.05):-1,e[t+8]=n?n.color[0]:1,e[t+9]=n?n.color[1]:1,e[t+10]=n?n.color[2]:1,e[t+11]=0}function gr(e,t,i,n,o,a,u,d,x){const c=Tg;if(br!==1)for(let W=0;W<16;W++)c[W]=e.mvp[W]*br;else c.set(e.mvp,0);Dc(c,16,e);const B=ir(t[0],t[1]),k=fo(e.mvp,[B[0],B[1],B[2],1]);c[32]=k[0]*br,c[33]=k[1]*br,c[34]=k[2]*br,c[35]=k[3]*br;const j=t[0]*Math.PI/180,K=_d(t[1])*Math.PI/180;c[36]=Math.cos(j),c[37]=Math.sin(j),c[38]=Math.cos(K),c[39]=Math.sin(K),c[40]=B[0],c[41]=B[1],c[42]=B[2],c[43]=0,c[44]=e.eye[0],c[45]=e.eye[1],c[46]=e.eye[2],c[47]=0,c[48]=t[0],c[49]=t[1],c[50]=s.width,c[51]=s.height,c[52]=o[0],c[53]=o[1],c[54]=o[2],c[55]=0,c[56]=i,c[57]=n,c[58]=a,c[59]=u,c[60]=Ae.bounds[0],c[61]=Ae.bounds[1],c[62]=Ae.bounds[2],c[63]=Ae.bounds[3],c[64]=ni,c[65]=Ae.has,c[66]=Ae.edgeFade||0,c[67]=Ae.neg||0,c[68]=d?d[0]:0,c[69]=d?d[1]:0,c[70]=d?d[2]:0,c[71]=d?d[3]:0,c[72]=kt.bounds[0],c[73]=kt.bounds[1],c[74]=kt.bounds[2],c[75]=kt.bounds[3],c[76]=kt.has,c[77]=kt.edgeFade||0,c[78]=x||0,c[79]=Cs;const Ge=fs(),$e=t[1]*Math.PI/180;if(c[80]=Ge?Math.cos(2*$e):0,c[81]=Ge?Math.sin(2*$e):0,c[82]=Ge?Math.cos(4*$e):0,c[83]=Ge?Math.sin(4*$e):0,c[84]=Ge?1:0,c[85]=0,c[86]=pg?1:0,c[87]=gg,!d&&en&&(c[68]=en[0],c[69]=en[1],c[70]=en[2],c[71]=en[3],c[85]=al),!d&&ug&&(c[64]=0,c[65]=0,c[85]=0),nl){const[W,ue,Be,de]=nl;d?(c[88]=(d[0]-W)/Be,c[89]=(d[1]-ue)/de,c[90]=d[2]/Be,c[91]=d[3]/de):(c[88]=(t[0]-W)/Be,c[89]=(t[1]-ue)/de,c[90]=1/Be,c[91]=1/de)}else c[88]=0,c[89]=0,c[90]=0,c[91]=0;{const W=as(e,t),ue=wa(t,Ae.bounds);c[108]=W.EO[0],c[109]=W.EO[1],c[110]=W.EO[2],c[111]=W.beta0,c[112]=ue[0],c[113]=ue[1],c[114]=ue[2],c[115]=ue[3]}c[116]=Ct[0],c[117]=Ct[1],c[118]=Ct[2],c[119]=Ct[3],iu(c,120,e);for(let W=0;W<4;W++){const ue=92+W*4,Be=W<ge.n?ge.w[W]:null;if(!Be){c[ue]=0,c[ue+1]=0,c[ue+2]=0,c[ue+3]=0;continue}const[de,I,oe,Pe]=Be.win;d?(c[ue]=(d[0]-de)/oe,c[ue+1]=(d[1]-I)/Pe,c[ue+2]=d[2]/oe,c[ue+3]=d[3]/Pe):(c[ue]=(t[0]-de)/oe,c[ue+1]=(t[1]-I)/Pe,c[ue+2]=1/oe,c[ue+3]=1/Pe)}return c[132]=Yt.bounds[0],c[133]=Yt.bounds[1],c[134]=Yt.bounds[2],c[135]=Yt.bounds[3],c[136]=Yt.has,c[137]=Yt.edgeFade||0,c[138]=0,c[139]=br!==1?1/br:0,c[140]=lr.bounds[0],c[141]=lr.bounds[1],c[142]=lr.bounds[2],c[143]=lr.bounds[3],c[144]=lr.has&&Yt.has?1:0,c[145]=lr.edgeFade||0,c[146]=Xo&&A0?A0:dg,c[147]=0,c}const kc=new Float32Array(St/4*pf);function _g({cityLift:e,land:t,bldColor:i,contour:n,liftBounds:o,fadeK:a=1,worldHypsoK:u=0,hasClim:d=0,dpr:x=1}){const c=re.baseAlpha??1,B=kc;B.fill(0);const k=($e,W)=>{const ue=$e*(St/4);for(let Be=0;Be<W.length;Be++)B[ue+Be]=W[Be]};k(Xe.normal,[0,-e,0,c]),k(Xe.water,[0,0,0,c]),k(Xe.seaFb,[1,0,0,c]);const j=re.hypso,K=new Float32Array(12);a0(K,0,x),k(Xe.terrain,[t[0],t[1],t[2],0,j?j.color[0]:0,j?j.color[1]:0,j?j.color[2]:0,j?j.amount??.5:0,j?1/(j.max||3e3):0,u,d,re.globeAlpha??1,...K]),k(Xe.bld,[i[0],i[1],i[2],1]),k(Xe.contour,[n.color[0],n.color[1],n.color[2],n.interval,n.major,n.alpha,0,0]);const Ge=o||[0,0,0,0];return k(Xe.mesh,[Ge[0],Ge[1],Ge[2],Ge[3],i[0],i[1],i[2],0]),k(Xe.fadeNormal,[0,-e,0,a*c]),k(Xe.fadeWater,[0,0,0,a*c]),k(Xe.fadeSeaFb,[1,0,0,a*c]),k(Xe.fadeBld,[i[0],i[1],i[2],a]),k(Xe.user,[0,-e,0,1]),B}const jo=new Map;function zg(e,t,i){let n=jo.get(i);if(!n||n.w!==e||n.h!==t){n&&(n.tex?.destroy(),n.depth.destroy());const o=i>1?l.createTexture({size:[e,t],sampleCount:i,format:R,usage:GPUTextureUsage.RENDER_ATTACHMENT}):null,a=l.createTexture({size:[e,t],sampleCount:i,format:H,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});n={tex:o,depth:a,view:o?o.createView():null,depthView:a.createView(),w:e,h:t},jo.set(i,n),vc=0;for(const[u,d]of jo)vc+=d.w*d.h*u*((u>1?4:0)+4)}return n}function Ic(e,t,i,n,o,a,u,d=null){const x=!(o&&o.skipMain)&&!(o&&o.noBld)?Le.main.bld:null,c=`${t.mvp.join(",")}|${er}|${ni}|${al}|${en?en.join(","):""}|${Ql}|${Ae.has}|${kt.has}|${a?1:0}|${u?JSON.stringify(u):""}|${u?(Le.main.origin||[0,0]).join(","):""}|${W0}|${d&&!u&&d.near?Yt.bounds.join(",")+(d.fine?"/"+lr.bounds.join(","):""):""}`,B=u?Ya():null,k=u?Mo():null;if(i.castKey===c&&i.castBld===x)return Dr.skipped++,null;i.castKey=c,i.castBld=x;const j={colorAttachments:[],depthStencilAttachment:{view:i.view,depthLoadOp:"clear",depthClearValue:1,depthStoreOp:"store"},timestampWrites:yi?void 0:Qe("shadow")};let K;try{K=e.beginRenderPass(j)}catch(Be){if(!ee)throw Be;lt(Be),delete j.timestampWrites,K=e.beginRenderPass(j)}const Ge={bldTris:0,meshBatches:0,meshTris:0,terrTris:0};if(a){const Be=sl.ibo?sl:dt,de=Nu(Be.chunks,dt.mesh,t.mvp,1+qu*(Ae.scale||0)),I=!B&&!!d&&d.near&&!!i.frameN;if(de.length){K.setPipeline(B?B.terr:I?Ut().terrNF:Ut().terr),K.setBindGroup(0,xi(i,"bg0T")),B&&K.setBindGroup(1,be.bg.terrain),K.setVertexBuffer(0,dt.vbo),K.setIndexBuffer(Be.ibo,"uint32");for(const[oe,Pe]of de)K.drawIndexed(Pe,1,oe),Ge.terrTris+=Pe/3}if(I){const oe=1+qu*(Ae.scale||0),Pe=[[Yt.bounds,"bg0N"]];d.fine&&i.frameF&&Pe.push([lr.bounds,"bg0F"]);for(const[pt,Ue]of Pe){const nt=Nu(Be.chunks,pt,t.mvp,oe);if(nt.length){K.setPipeline(Ut().terrNF),K.setBindGroup(0,xi(i,Ue)),K.setVertexBuffer(0,dt.vbo),K.setIndexBuffer(Be.ibo,"uint32");for(const[st,Ye]of nt)K.drawIndexed(Ye,1,st),Ge.terrTris+=Ye/3}}}}const $e=xi(i,"bg0"),W=!(o&&o.skipMain)&&!(o&&o.noBld)?Le.main.bld:null;if(W){const Be=ba(mn,On,n.center,ao);K.setPipeline(B?B.bld:Ut().bld),K.setBindGroup(0,$e),K.setBindGroup(1,h[Xe.bld]),K.setBindGroup(2,Uc(Be,Le.main.origin||[0,0])),B&&K.setBindGroup(3,be.bg.buildings),K.setVertexBuffer(0,W.bPos),K.setVertexBuffer(1,W.bSh),K.setVertexBuffer(2,W.bAnc),K.draw(W.count),Ge.bldTris=W.count/3}const ue=!(o&&o.skipMain)&&!(o&&o.noBld)&&Le.main.md?Le.main.md.bld:null;if(ue&&ue.length){const Be=ba(mn,On,n.center,ao);K.setPipeline(Fg(!!B)),K.setBindGroup(0,$e),K.setBindGroup(1,h[Xe.bld]),K.setBindGroup(2,Uc(Be,Le.main.origin||[0,0])),B&&K.setBindGroup(3,be.bg.buildings),K.setVertexBuffer(0,mt.bldV.buf);for(const de of ue){K.setVertexBuffer(1,Le.main.md.orgBuf,de.orgOff);for(let I=0;I<de.counts.length;I++)K.draw(de.counts[I],1,de.firsts[I],I),Ge.bldTris+=de.counts[I]/3}}if(_t.size){const Be=[];for(const de of _t.values()){if(Be.length>=Oi)break;if(On.has(de.ward)||de.noCast||de.blend&&!de.pre||!o1(t.mvp,de.bbox,of))continue;const I=Be.length,oe=I*(Et/4),Pe=i.batchCPU,pt=fo(t.mvp,[de.origin[0],de.origin[1],de.origin[2],1]);Pe[oe]=de.origin[0],Pe[oe+1]=de.origin[1],Pe[oe+2]=de.origin[2],Pe[oe+3]=0,Pe[oe+4]=pt[0]*br,Pe[oe+5]=pt[1]*br,Pe[oe+6]=pt[2]*br,Pe[oe+7]=pt[3]*br;const Ue=de.textured&&(de.cut>0||de.pre);if(Pe[oe+8]=Ue?de.pre?.5/255:de.cut:-1,Pe[oe+9]=0,Pe[oe+10]=de.noLift||de.baked?1:0,Pe[oe+11]=de.drape?1:0,u){const nt=ir(...Le.main.origin||[0,0]);Pe[oe+60]=de.origin[0]-nt[0],Pe[oe+61]=de.origin[1]-nt[1],Pe[oe+62]=de.origin[2]-nt[2]}R0(Pe,oe,de.xf),Be.push({p:de,slot:I,mask:Ue})}if(Be.length){l.queue.writeBuffer(i.batch,0,i.batchCPU.buffer,0,Be.length*Et);for(const de of[!1,!0]){const I=Be.filter(oe=>oe.mask===de);if(I.length){K.setPipeline(de?B?B.meshTex:Ut().meshTex:B?B.mesh:Ut().mesh),K.setBindGroup(0,$e),K.setBindGroup(1,h[Xe.mesh]);for(const{p:oe,slot:Pe}of I)B&&!de&&K.setBindGroup(3,oe.textured?be.bg.models:be.bg.buildings),K.setBindGroup(2,B&&de?k.castPlBG[He.L.indexOf(i)]:i.batchBG,[Pe*Et]),K.setVertexBuffer(0,oe.vbo),K.setVertexBuffer(1,oe.nbo),de&&(K.setVertexBuffer(2,oe.uvbo),K.setVertexBuffer(3,oe.cbo),K.setBindGroup(3,Sc(oe))),K.setIndexBuffer(oe.ibo,"uint32"),K.drawIndexed(oe.count),Ge.meshTris+=oe.count/3}}Ge.meshBatches=Be.length}}return K.end(),Dr.passes++,He&&i===He.L[0]&&(Dr.last={N:Qr,halfM:t.texelM*Qr/2,texelM:t.texelM,altDeg:t.alt*180/Math.PI,mvp:Array.from(t.mvp),...Ge}),Ge}let rr=null,Nc=null;function Mg(e,t){rr&&oa();const i=s.width,n=s.height;if(!i||!n)return!1;const o=t&&t.aa===!1?1:fe;rt=_l(o),To=o;const a=wv(e,i,n);Vl=a,l0=e,Us=_v(Us,i0,a.camDist,dr()),Cs=re.csAtmo&&re.csAtmo.ground!==!1?zv((Math.hypot(a.eye[0],a.eye[1],a.eye[2])-1)*6378137,Math.abs(Math.cos(e.pitch||0)),re.csAtmo.fogDensity):0,i0=a.camDist,a.fogDist=Us;const u=Us!==a.camDist,d=Mv(e.pitch),x=Ev(e.pitch);ni=Ae.scale*x;const c=m=>m&&m[3]<1?[m[0]*m[3]+(1-m[3]),m[1]*m[3]+(1-m[3]),m[2]*m[3]+(1-m[3]),1]:m,B=c(re.land)||[.96,.96,.95,1],k=re.atmo||[.45,.62,.95,.6],j=Mn.on&&e.zoom>=13?t1(Ru(Mn.time??lf(re.clock)),e.center,r1(e.zoom,e.center[1],i,n,e.dpr||1),Qr):null;let K=[];if(j&&Wi>1){const m=[];for(let w=0;w<=6;w++)for(let tt=0;tt<=6;tt++){const Oe=xf(a,i*tt/6,n*w/6);Oe&&m.push(ir(Oe[0],Oe[1]))}K=s1(j,m,a.eye,Qr,Wi-1)}const Ge=fr?{terrain:ha(fr,"terrain"),buildings:ha(fr,"buildings"),models:ha(fr,"models"),vector:ha(fr,"vector")}:null,$e=fr?{terrain:ya(fr,"terrain"),buildings:ya(fr,"buildings"),models:ya(fr,"models"),vector:ya(fr,"vector")}:null,W=!!Ge&&(Ge.terrain.length+Ge.buildings.length+Ge.models.length+Ge.vector.length>0||!!($e.terrain||$e.buildings||$e.models||$e.vector)),ue=!j&&!W&&(e.pitch||0)<.02&&e.zoom>=9&&!cc&&!ge.rasterOn,Be=!ue&&!!re.clearAlpha&&!!re.clear&&re.clear[3]<1;A(Be);const de=ue?[B[0],B[1],B[2],1]:Be?re.clear:c(re.clear)||[1,1,1,1],I=Cv(a.camDist),oe=Uv(a.fogDist,d,dr()),Pe=!!(dt&&Ae.has&&ni>1e-9)&&!(t&&t.noTerrain);Xo=!!(t&&t.moving),Pe&&Ip(Xo),en=Pe?dt.mesh:null,al=Pe?dt.G:0;const pt=Pe,nt=5*Lv(e.zoom,pt),st=Br.li>=0&&(e.pitch||0)>=.02,Ye=e.dpr||1,Ke=Le.main.origin||[0,0],bt=[e.center[0],e.center[1]],Nn=Pv(Le.main.origin,e.center),hn=[e.center[0],e.center[1]];{const m=Ru(lf(re.clock)),w=ir(hn[0],hn[1]),tt=(m[0]*w[0]+m[1]*w[1]+m[2]*w[2])/Math.hypot(w[0],w[1],w[2]),Oe=Math.max(0,Math.min(1,(tt+.1045)/.209));Ct[0]=m[0],Ct[1]=m[1],Ct[2]=m[2],Ct[3]=Oe*Oe*(3-2*Oe)}const tn=_.pbr?`${Ct[0].toFixed(3)},${Ct[1].toFixed(3)},${Ct[2].toFixed(3)}|${Math.round(hn[0]*2)},${Math.round(hn[1]*2)}|${re.atmScale??4},${re.atmSun??20},${re.pbrFill??.35}`:"";tn&&tn!==Qn.key&&(Qn.key=tn,Qn.env=rb([Ct[0],Ct[1],Ct[2]],ir(hn[0],hn[1]),{k:re.atmScale??4,sunI:re.atmSun??20,fill:re.pbrFill??.35}));const It=Qn.env;It.lp[3]=1-Ct[3],z0();const $r=t&&t.skipMain?["base"]:t&&t.skipBase?["main"]:["base","main"],gt=Le.user.draws.length>0;gt&&$r.push("user");const fl=ig(e,Pe,$r);l.queue.writeBuffer(qr,Hn.base*zt,gr(a,Le.base.origin||[0,0],ml(a.fogDist,dr()),oe,Tr(B),I,Ye)),l.queue.writeBuffer(qr,Hn.main*zt,gr(a,Ke,ml(a.fogDist,dr()),oe,Tr(B),I,Ye));const wn=re.distColor||[.63,.72,.83];l.queue.writeBuffer(qr,Hn.terrain*zt,gr(a,bt,bl(a.fogDist,d,dr()),oe,Tr(wn),I,Ye,dt?dt.mesh:null));const rn=Pe&&kt.has&&!!Gr;rn&&l.queue.writeBuffer(qr,Hn.terrainFar*zt,gr(a,bt,bl(a.fogDist,d,dr()),oe,Tr(wn),I,Ye,kt.bounds,1));const Wg=Pe?Ws(dt.mesh,a,"near"):null,Hg=rn?Ws(kt.bounds,a,"far"):null;rn||(An.far.drawn=0,An.far.of=0);const ul=Pe&&Yt.has&&!!vn;ul&&l.queue.writeBuffer(qr,Hn.terrainNear*zt,gr(a,bt,bl(a.fogDist,d,dr()),oe,Tr(wn),I,Ye,Yt.bounds,2));const Xg=ul?Ws(Yt.bounds,a,"fine"):null;ul||(An.fine.drawn=0,An.fine.of=0);const no=ul&&lr.has;no&&l.queue.writeBuffer(qr,Hn.terrainFine*zt,gr(a,bt,bl(a.fogDist,d,dr()),oe,Tr(wn),I,Ye,lr.bounds,3));const $g=no?Ws(lr.bounds,a,"foot"):null;if(no||(An.foot.drawn=0,An.foot.of=0),l.queue.writeBuffer(qr,Hn.bld*zt,gr(a,Ke,ml(a.fogDist,dr()),Pa(a.fogDist,dr()),Tr(B),I,Ye)),gt&&l.queue.writeBuffer(qr,Hn.user*zt,gr(a,Le.user.origin||[0,0],ml(a.fogDist,dr()),oe,Tr(B),I,Ye)),j){Zn();const m=[j,...K];for(let S=0;S<m.length;S++){const Ze=He.L[S],Mt=m[S];l.queue.writeBuffer(Ze.frameB,0,gr({mvp:Mt.mvp,invMvp:a.invMvp,eye:j.eye,rays:a.rays},Ke,a.fogDist*2.5,a.fogDist*14,Tr(B),I,Ye)),Pe&&l.queue.writeBuffer(Ze.frameT,0,gr({mvp:Mt.mvp,invMvp:a.invMvp,eye:a.eye,rays:a.rays},bt,bl(a.fogDist,d,1),oe,Tr(wn),I,Ye,dt.mesh)),ul&&Ze.frameN&&l.queue.writeBuffer(Ze.frameN,0,gr({mvp:Mt.mvp,invMvp:a.invMvp,eye:a.eye,rays:a.rays},bt,bl(a.fogDist,d,1),oe,Tr(wn),I,Ye,Yt.bounds,2)),no&&Ze.frameF&&l.queue.writeBuffer(Ze.frameF,0,gr({mvp:Mt.mvp,invMvp:a.invMvp,eye:a.eye,rays:a.rays},bt,bl(a.fogDist,d,1),oe,Tr(wn),I,Ye,lr.bounds,3))}const w=ir(e.center[0],e.center[1]),tt=[Math.fround(w[0]),Math.fround(w[1]),Math.fround(w[2])],Oe=fo(j.mvp,[tt[0],tt[1],tt[2],1]),q=He.cpu;q.fill(0),q.set(j.mvp,0),q[16]=Oe[0],q[17]=Oe[1],q[18]=Oe[2],q[19]=Oe[3],q[20]=tt[0],q[21]=tt[1],q[22]=tt[2],q[23]=0,q[24]=a1(j.alt,Mn.darkness),q[27]=Xa;const at=[...K.map((S,Ze)=>({w:S,s:S.s,ox:S.ox,oy:S.oy,layer:Ze+1})),{w:j,s:1,ox:0,oy:0,layer:0}];at.forEach((S,Ze)=>{q[28+Ze*4]=S.s,q[29+Ze*4]=S.ox,q[30+Ze*4]=S.oy,q[31+Ze*4]=S.layer,q[40+Ze*4]=Vu(S.w),q[41+Ze*4]=1/Qr,q[42+Ze*4]=S.w.texelM,q[43+Ze*4]=Math.min(1/Math.tan(j.alt),6)*S.w.texelM*Qr/j.zRangeM}),q[52]=at.length,q[53]=j.zRangeM,q[54]=Wa,q[55]=Ha,l.queue.writeBuffer(He.pBuf,0,q),Dr.cascades=at.map(S=>({layer:S.layer,halfM:Math.round(S.w.texelM*Qr/2),texelM:+S.w.texelM.toFixed(3)}))}const Ai=W?ir(Ke[0],Ke[1]):null;if(Pi=W&&(Ge.vector.length||$e.vector)?{planes:Ge.vector,poly:$e.vector,st:a}:null,Ai){$a();const m=fr.style;un.forEach((w,tt)=>{const Oe=w==="globe"?"terrain":w,q=w==="base"||w==="user"?Le[w].origin||[0,0]:w==="terrain"?bt:w==="globe"?Nn:Ke,at=Ge[Oe]||Ge.vector,S=$e[Oe]??(Oe in $e?null:$e.vector);Cu(at,ir(q[0],q[1]),be.cpu.subarray(tt*Nr/4,tt*Nr/4+xa),{...m,capOn:m.capOn&&at.length>0},S)}),l.queue.writeBuffer(be.buf,0,be.cpu)}hg(),sg(fl);const jc=Math.max(0,Math.min(1,((e.pitch||0)-.01)/.05)),jg=1-Math.max(0,Math.min(1,(e.zoom-17.5)/1.5)),gu=ge.rasterOn&&!!(bn&&bn.hideFills),vu=Ae.has&&!(t&&t.noTerrain)&&re.showContour===!0&&!gu?(1-jc*jc*(3-2*jc))*jg:0,mu=e.zoom>=15?15:e.zoom>=12?30:60;let Yc=1,io=!1;if(Le.main.fadePrev){const m=performance.now()-Le.main.fadeT0;m>=hd?Lc("main"):(Yc=m/hd,io=!0)}const ua=re.worldHypsoZ??6.5,Yo=re.worldHypso&&Ae.has?Au(e.zoom,ua):0;Yo>0&&gp(re.worldHypso.clim),lc(),Wt(e),l.queue.writeBuffer(Rl,0,_g({dpr:e.dpr||1,fadeK:Yc,cityLift:nt,land:B,bldColor:re.bldColor||[.86,.86,.85],contour:{color:re.contourColor||[.42,.3,.18],interval:mu,major:mu*5,alpha:vu*(re.contourAlpha||1)},liftBounds:Ae.liftBounds,worldHypsoK:Yo,hasClim:Hl?1:0}));for(let m=0;m<2;m++){const w=m*(St/4);Ac.set(kc.subarray(Xe.normal*(St/4),Xe.normal*(St/4)+12),w),Ac[w+46]=m+1}if(l.queue.writeBuffer(Z0,0,Ac),!ue){const m=new Float32Array(128);Dc(m,0,a);const w=Be&&re.land?re.land:B;m[16]=w[0],m[17]=w[1],m[18]=w[2],m[19]=w[3]??1,m[20]=k[0],m[21]=k[1],m[22]=k[2],m[23]=k[3],m[24]=Ae.bounds[0],m[25]=Ae.bounds[1],m[26]=Ae.bounds[2],m[27]=Ae.bounds[3],m[28]=Yo,m[29]=Ae.has?1:0,m[30]=fs()?1:0,m[31]=Hl?1:0;const tt=lc().sea;m[32]=tt[0],m[33]=tt[1],m[34]=tt[2],m[35]=re.graticule?Rv(e.zoom,ua):0,m[36]=kt.bounds[0],m[37]=kt.bounds[1],m[38]=kt.bounds[2],m[39]=kt.bounds[3],m[40]=kt.has,m[41]=Ae.edgeFade||0,m[44]=re.globeAlpha??1;const Oe=re.csAtmo;m[45]=Oe&&Oe.ground!==!1?Av((1+a.camDist)*6378137):0,m[46]=Oe?1:0,m[47]=Oe&&Oe.sky!==!1?1:0,m[42]=Cs,m[43]=re.globeDepth?I*.5:0;{const q=Oe?.skyHsb;q&&(m[124]=q[0],m[125]=q[1],m[126]=q[2])}m[48]=Ct[0],m[49]=Ct[1],m[50]=Ct[2],m[51]=_.atmosphere&&re.worldHypso?Au(e.zoom,ua):0;{const q=as(a,Nn);m[52]=q.O[0],m[53]=q.O[1],m[54]=q.O[2],m[55]=q.rho,m[56]=q.ll[0],m[57]=q.ll[1],m[58]=q.beta0,m[59]=0,m[60]=q.EO[0],m[61]=q.EO[1],m[62]=q.EO[2],m[63]=0,m.set(wa(Nn,nl),68);for(let at=0;at<4;at++)m.set(wa(Nn,at<ge.n?ge.w[at].win:null),72+at*4);m.set(wa(Nn,Ae.bounds),88)}iu(m,92,a),m[103]=re.globeBack?1:0,a0(m,104,e.dpr||1);{const q=re.underground;m.set(q?[q.color[0],q.color[1],q.color[2],q.color[3],q.nf[0]/6378137,q.nf[1],q.nf[2]/6378137,q.nf[3]]:[0,0,0,-1,0,1,1,1],116)}m[64]=re.atmSun??20,m[65]=re.atmExposure??1,m[66]=re.atmGround??.5,m[67]=re.atmScale??4,l.queue.writeBuffer(Eo,0,m)}const da=ue?0:Ov(e.zoom),bu=Zi||Ol||Ji?da:0,Yg=re.showConst&&(Ol||Lo||Ro);if(da>0){const m=lf(re.clock),w=sv(m),tt=Dv(e.zoom),[Oe,q]=av(m),at=Math.cos(q),S=Df;S.set(a.mvp,0),Dc(S,16,a),S[32]=Math.cos(w),S[33]=Math.sin(w),S[34]=bu,S[35]=tt,S[36]=i,S[37]=n,S[40]=at*Math.cos(Oe),S[41]=Math.sin(q),S[42]=at*Math.sin(Oe),S[43]=.5*da*(re.globeAlpha??1),l.queue.writeBuffer(Za,0,Df)}const ai=zg(i,n,o),Pn=l.createCommandEncoder();se||(se=1,l.pushErrorScope("validation")),ee&&(ee.idx=0,ee.spans.length=0);const qn=j?wr(o):null,Vn=Ai?zo(o):null,Ko=Vn&&qn?Ps(o):null,xu=Ko?Mo():null,xr=Ko||Vn||qn||rt,or=m=>Ko?xu.bg[m]:Vn?be.bg[m]:qn?He.bg:null;if(Mn.on&&(Dr.active=!!j),j){const m={near:!!ul,fine:!!no};Ic(Pn,j,He.L[0],e,t,Pe,Ai?Ge:null,m),K.forEach((w,tt)=>Ic(Pn,w,He.L[tt+1],e,t,Pe,Ai?Ge:null,m))}const dl=o>1?ai.view:J.getCurrentTexture().createView(),Kc={timestampWrites:Qe("map"),colorAttachments:[{view:dl,loadOp:"clear",clearValue:{r:de[0]*de[3],g:de[1]*de[3],b:de[2]*de[3],a:de[3]},storeOp:"store"}],depthStencilAttachment:{view:ai.depthView,depthLoadOp:"clear",depthClearValue:_e,depthStoreOp:"store",stencilLoadOp:"clear",stencilStoreOp:"store"}};let b;try{b=Pn.beginRenderPass(Kc)}catch(m){if(!ee)throw m;lt(m),delete Kc.timestampWrites,b=Pn.beginRenderPass(Kc)}if(bu>0&&(b.setBindGroup(0,kf),Zi&&(b.setPipeline(rt.stars),b.setVertexBuffer(0,Zi.buf),b.draw(6,Zi.count)),Ji&&(b.setPipeline(rt.stars),b.setVertexBuffer(0,Ji.buf),b.draw(6,Ji.count)),Yg)){Ja!==!!re.skySolar&&(Ja=!!re.skySolar,l.queue.writeBuffer(Bs,Qi.constel*Ki,new Float32Array([.47,.63,1,.4*(Ja?.55:1)]))),b.setPipeline(rt.starLine);for(const[m,w]of[[Ol,Qi.constel],[re.skySolar?null:Lo,Qi.ecliptic],[re.skySolar?null:Ro,Qi.celeq]])m&&(b.setBindGroup(1,Jd[w]),b.setVertexBuffer(0,m.buf),b.draw(m.count))}if(ue||(b.setPipeline(re.globeDepth&&xr===rt?Kn(To):xr.globe),b.setBindGroup(0,Si),or("globe")&&b.setBindGroup(1,or("globe")),b.draw(3)),Pe){b.setPipeline(xr.terrain),b.setBindGroup(0,tr.terrain),b.setBindGroup(1,h[Xe.terrain]),b.setBindGroup(2,f0),or("terrain")&&b.setBindGroup(3,or("terrain")),b.setVertexBuffer(0,dt.vbo),b.setIndexBuffer(sl.ibo,"uint32");for(const[m,w]of Wg)b.drawIndexed(w,1,m);if(rn){b.setBindGroup(0,tr.terrainFar);for(const[m,w]of Hg)b.drawIndexed(w,1,m)}if(ul){b.setBindGroup(0,tr.terrainNear);for(const[m,w]of Xg)b.drawIndexed(w,1,m)}if(no){b.setBindGroup(0,tr.terrainFine);for(const[m,w]of $g)b.drawIndexed(w,1,m)}if(Vn&&Ge.terrain.length&&fr.style.capOn){const m=ir(bt[0],bt[1]),w=Ge.terrain;$i(0,w,m,bt,dt.mesh,e.center,!1),rn&&$i(1,w,m,bt,kt.bounds,e.center,!0),l.queue.writeBuffer(be.capBuf,0,be.capCPU),b.setPipeline(Vn.cap),b.setBindGroup(0,tr.terrain),b.setBindGroup(1,be.capBG[0]),b.draw(6,w.length),rn&&(b.setBindGroup(0,tr.terrainFar),b.setBindGroup(1,be.capBG[1]),b.draw(6,w.length))}}if(vu>.003&&e.zoom>=9&&(b.setPipeline(rt.contour),b.setBindGroup(0,tr.main),b.setBindGroup(1,h[Xe.contour]),b.draw(3)),Yo>0&&!gu){const m=w=>gr(a,w,ml(a.fogDist,dr()),Pa(a.fogDist,dr()),Tr(B),I,Ye);ap(b,m,a),cp(b,m,a,Yo)}pr={baseFill:0,baseLine:0,mainFill:0,mainLine:0,pt:0,ptw:0,textMid:0,skipMain:!!(t&&t.skipMain),skipBase:!!(t&&t.skipBase),fadeK:Yc,terrainDepth:!!pt,zoom:+(e.zoom||0).toFixed(1),aa:o,get raster(){return ge.rasterOn?ge.tiles:0},get fillsIn(){return ge.fillsIn},get gndFaces(){return ge.fillsIn?ge.faces:0}},pr.shadow=j?+(j.alt*180/Math.PI).toFixed(1):0;const Qo=t&&t.skipMain?["base"]:t&&t.skipBase?["main"]:["base","main"];gt&&Qo.push("user");const yu=Qo.indexOf("main")>=0&&na(Le.main),Kg=pt?xr.fillTest:xr.fillOff,hu=pt?xr.lineTest:xr.lineOff,wu=ge.fillsIn||!!(bn&&bn.hideFills&&ge.rasterOn),Qg=(m,w,tt)=>{const Oe=m==="user";if(w.kind==="fill"){if(Oe?ge.fillsIn:wu)return;const q=Sa(w.li)!=null,at=w.li===Hr.li||w.li===Hr.li2;if((q||at)&&e.zoom<Hr.minzoom||st&&w.li===Br.li)return;const S=qn&&!Vn&&w.li===Br.li,Ze=Oe?Xe.user:tt?q?Xe.fadeSeaFb:at?Xe.fadeWater:Xe.fadeNormal:q?Xe.seaFb:at?Xe.water:Xe.normal,Mt=Pt.get(w.li)??w.pz,Z=Mt?Zr(Mt):null,nr=w.lxk||Z?dn(Ze,(w.lxk??"f")+Pr(Z,0),w.fx,w.pat,Le[m].origin,Z):h[Ze];if(!nr)return;const ct=S?pt?rt.fillTest:rt.fillOff:Kg;if(!ct)return;b.setPipeline(ct),b.setBindGroup(0,tr[m]),b.setBindGroup(1,nr),!S&&or(m)&&b.setBindGroup(2,or(m)),b.setVertexBuffer(0,w.bPos),b.setVertexBuffer(1,w.bCol),w.bIdx?(b.setIndexBuffer(w.bIdx,"uint32"),b.drawIndexed(w.count)):b.draw(w.count),m==="base"?pr.baseFill++:pr.mainFill++}else{if(m==="base"&&yu)return;const q=Oe?Xe.user:tt?Xe.fadeNormal:Xe.normal,at=Pt.get(w.li)??w.pz,S=at?Zr(at):null,Ze=w.lxk||S?Uo(q,(w.lxk??"l")+Pr(S,0),w.cj,w.dash,w.fx,0,w.lt,S):h[q];if(!Ze||!hu)return;b.setPipeline(hu),b.setBindGroup(0,tr[m]),b.setBindGroup(1,Ze),or(m)&&b.setBindGroup(2,or(m)),b.setVertexBuffer(0,_s),b.setVertexBuffer(1,w.bP1,w.pad?8:0),b.setVertexBuffer(2,w.bP2),b.setVertexBuffer(3,w.bCH),b.setVertexBuffer(4,w.bOff||No),b.setVertexBuffer(5,w.bP1),b.setVertexBuffer(6,w.bP2,w.pad?8:0),b.setVertexBuffer(7,w.bJd||No),Kf(b,w.count),m==="base"?pr.baseLine++:pr.mainLine++}},pa=mt?tu(Ko?"cr":Vn?"c":qn?"r":"p",o):null,Zg=(m,w,tt)=>{if(w.kind==="fill"){if(wu||Ft&&w.pat)return;const Oe=Sa(w.li)!=null,q=w.li===Hr.li||w.li===Hr.li2;if((Oe||q)&&e.zoom<Hr.minzoom||st&&w.li===Br.li)return;const at=qn&&!Vn&&w.li===Br.li,S=at?tu("p",o):pa,Ze=Oe?Xe.seaFb:q?Xe.water:Xe.normal,Mt=Pt.get(w.li)??w.pz,Z=Mt?Zr(Mt):null,nr=w.lxk||Z||w.pt?dn(Ze,(w.lxk??"f")+Pr(Z,w.pt),w.fx,w.pat||null,Le[m].origin,Z,w.pt):h[Ze];if(!nr)return;b.setPipeline(pt?S.fillTest:S.fillOff),b.setBindGroup(0,tr[m]),b.setBindGroup(1,nr),b.setBindGroup(2,(at?null:or(m))||$0),b.setBindGroup(3,Rc()),b.setVertexBuffer(0,mt.fillV.buf),b.setVertexBuffer(1,tt,w.orgOff),b.setIndexBuffer(mt.fillI.buf,"uint32");const ct=w.counts,vr=w.offsets;for(let Xt=0;Xt<ct.length;Xt++)b.drawIndexed(ct[Xt],1,vr[Xt]>>2,0,Xt);m==="base"?pr.baseFill+=ct.length:pr.mainFill+=ct.length,w.pt&&(pr.pt+=ct.length)}else{if(m==="base"&&yu||!mt.lineBG)return;const Oe=Pt.get(w.li)??w.pz,q=Oe?Zr(Oe):null,at=w.lxk||q||w.pt?Uo(Xe.normal,(w.lxk??"l")+Pr(q,w.pt),w.cj,w.dash,w.fx,(w.dash||w.lt?.pat)&&q?.off!=null?q.off:0,w.lt,q,w.pt):h[Xe.normal];if(!at)return;b.setPipeline(pt?pa.lineTest:pa.lineOff),b.setBindGroup(0,tr[m]),b.setBindGroup(1,at),b.setBindGroup(2,or(m)||$0),b.setBindGroup(3,mt.lineBG),b.setVertexBuffer(0,tt,w.orgOff);const S=w.counts,Ze=w.firsts;for(let Mt=0;Mt<S.length;Mt++)b.draw(S[Mt],1,Ze[Mt],Mt);m==="base"?pr.baseLine+=S.length:pr.mainLine+=S.length,w.pt&&(pr.pt+=S.length),w.pt===2&&(pr.ptw+=S.length)}},Zo=(m,w,tt,Oe,q,at=null)=>{if(Array.isArray(w)){for(const S of w)(at?at(S):S.li>=Oe&&S.li<q)&&Qg(m,S,tt);return}for(const S of w.layers)(at?at(S):S.li>=Oe&&S.li<q)&&Zg(m,S,w.orgBuf)},lo=t0(gt?[...Qo].reverse().find(m=>m!=="user"&&na(Le[m])):null),Qc=qo?qo.midAnchors():[],Pu=Qc.length?[...Qo].reverse().find(m=>m!=="user"&&na(Le[m]))??null:null,Su={format:R,samples:o,depth:H,W:i,H:n,dpr:Ye};let Bu=!1;for(const m of Qo){if(m==="user"){Zo("user",Le.user.draws,!1,-1/0,1/0,Bu?Oe=>lo.anchorOf(Oe.li)===1/0:null);continue}const w=Le[m],tt=w.md?[[w.md,!1]]:m==="main"&&io?[[w.fadePrev.draws,!1],[w.draws,!0]]:[[w.draws,!1]];tt.forEach(([Oe,q],at)=>{if(Array.isArray(Oe)?!Oe.length:!Oe.layers.length)return;const S=at===tt.length-1,Ze=m===lo.host&&S&&lo.anchors.length>0,Mt=m===Pu&&S;if(!Ze&&!Mt){Zo(m,Oe,q,-1/0,1/0);return}const Z=[...new Set([...Ze?lo.anchors:[],...Mt?Qc:[]])].sort((ct,vr)=>ct-vr);let nr=-1/0;for(const ct of Z)Zo(m,Oe,q,nr,ct),Ze&&lo.anchors.includes(ct)&&Zo("user",Le.user.draws,!1,0,0,vr=>lo.anchorOf(vr.li)===ct),Mt&&(pr.textMid+=qo.drawMid(b,ct,ct+1,Su)),nr=ct;Zo(m,Oe,q,nr,1/0),Ze&&(Bu=!0)})}Qc.length&&!Pu&&(pr.textMid+=qo.drawMid(b,-1/0,1/0,Su)),up(b,a,m=>gr(a,m,ml(a.fogDist,dr()),Pa(a.fogDist,dr()),Tr(B),I,Ye),e.zoom||0),!ue&&re.graticule&&Si&&e.zoom>1.7&&e.zoom<ua&&(b.setPipeline(rt.grat),b.setBindGroup(0,Si),b.draw(3)),b.setStencilReference(128);const Jo=(e.pitch||0)>=.02,Jg=ba(mn,On,e.center,ao),Zc=Uc(Jg,Le.main.origin||[0,0]),es=Jo&&!(t&&t.skipMain)&&!(t&&t.noBld)?Le.main.bld:null,ts=Jo&&!(t&&t.skipMain)&&!(t&&t.noBld)&&io?Le.main.fadePrev.bld:null;ts&&xr.bld&&(b.setPipeline(xr.bld),b.setBindGroup(0,tr.bld),b.setBindGroup(1,h[Xe.bld]),b.setBindGroup(2,Zc),or("buildings")&&b.setBindGroup(3,or("buildings")),b.setVertexBuffer(0,ts.bPos),b.setVertexBuffer(1,ts.bSh),b.setVertexBuffer(2,ts.bAnc),b.draw(ts.count)),es&&xr.bld&&(b.setPipeline(xr.bld),b.setBindGroup(0,tr.bld),b.setBindGroup(1,h[io?Xe.fadeBld:Xe.bld]),b.setBindGroup(2,Zc),or("buildings")&&b.setBindGroup(3,or("buildings")),b.setVertexBuffer(0,es.bPos),b.setVertexBuffer(1,es.bSh),b.setVertexBuffer(2,es.bAnc),b.draw(es.count));const Jc=Jo&&!(t&&t.skipMain)&&!(t&&t.noBld)&&Le.main.md?Le.main.md.bld:null;if(Jc&&Jc.length){b.setPipeline(pa.bld),b.setBindGroup(0,tr.bld),b.setBindGroup(1,h[Xe.bld]),b.setBindGroup(2,Zc),or("buildings")&&b.setBindGroup(3,or("buildings")),b.setVertexBuffer(0,mt.bldV.buf);for(const m of Jc){b.setVertexBuffer(1,Le.main.md.orgBuf,m.orgOff);for(let w=0;w<m.counts.length;w++)b.draw(m.counts[w],1,m.firsts[w],w)}}if(Ti){rc(),l.queue.writeBuffer(Oo,kl*zt,gr(a,Ti.origin,ml(a.fogDist,dr()),Pa(a.fogDist,dr()),Tr(B),I,Ye)),b.setBindGroup(0,Rn,[kl*zt]),b.setBindGroup(2,cg);for(let m=0;m<Ti.batches.length;m++){const w=Ti.batches[m],tt=w.color||re.bldColor||[.86,.86,.85],Oe=(kl+m)*(St/4);Ur[Oe]=tt[0],Ur[Oe+1]=tt[1],Ur[Oe+2]=tt[2],Ur[Oe+3]=1,l.queue.writeBuffer(Do,(kl+m)*St,Ur.buffer,(kl+m)*St,St),b.setBindGroup(1,Fi,[(kl+m)*St]),w.line&&(b.setPipeline(rt.gbLine),b.setVertexBuffer(0,w.line.bPos),b.setVertexBuffer(1,w.line.bSh),b.setVertexBuffer(2,w.line.bAnc),b.draw(w.line.count)),w.point&&(b.setPipeline(rt.gbPoint),b.setVertexBuffer(0,w.point.bPos),b.setVertexBuffer(1,w.point.bSh),b.setVertexBuffer(2,w.point.bAnc),b.draw(w.point.count))}}if(_t.size&&Pe&&((re.globeAlpha??1)<1||re.meshOverGround&&!cl&&!xn&&!Yl.size)&&(b.end(),b=Pn.beginRenderPass({colorAttachments:[{view:dl,loadOp:"load",storeOp:"store"}],depthStencilAttachment:{view:ai.depthView,depthLoadOp:"clear",depthClearValue:_e,depthStoreOp:"store",stencilLoadOp:"load",stencilStoreOp:"store"}}),b.setStencilReference(128)),_t.size&&(Jo||Np())){const m=.5*Math.max(a.W,a.H),w=cv(kv(e.zoom),e.zoom),tt=Math.cos((e.center[1]||0)*Math.PI/180),Oe=Lu(a.eye),q=[],at=fv(e.centerAlt);Kt.of=_t.size,Kt.cull=Kt.lod0=Kt.hidden=Kt.tris=Kt.pre=0,Kt.shed=Eu();for(const S of _t.values()){if(q.length>=Bi&&!Of(q.length+1)){Qf||(Qf=!0,console.warn(`[gpu] mesh visible batches exceed ${vf} = truncated`));break}if(!Jo&&!S.keep2d)continue;if(On.has(S.ward)){Kt.hidden++;continue}if(!Sv(a,Bv(S.bbox,S.origin,S.xf),e.center,Oe,m,Lu(S.xf?[S.origin[0]+S.xf[9],S.origin[1]+S.xf[10],S.origin[2]+S.xf[11]]:S.origin)[2],S.noLift?0:at)){Kt.cull++;continue}const Ze=uv(S,e.center,tt,w);if(!Ze){Kt.lod0++;continue}Kt.tris+=Ze/3;const Mt=q.length,Z=Mt*(Et/4),nr=fo(a.mvp,[S.origin[0],S.origin[1],S.origin[2],1]);ne[Z]=S.origin[0],ne[Z+1]=S.origin[1],ne[Z+2]=S.origin[2],ne[Z+3]=S.wind&&(_r||S.csLit==="phong")&&S.csLit!=="off"?2:S.two||S.noCull?0:1,ne[Z+4]=nr[0]*br,ne[Z+5]=nr[1]*br,ne[Z+6]=nr[2]*br,ne[Z+7]=nr[3]*br,ne[Z+8]=S.cut??-1,ne[Z+9]=fa(S),ne[Z+10]=S.noLift||S.baked?1:0,ne[Z+11]=S.drape?1:0;const ct=S.pbr;if(ne[Z+12]=ct?ct.metallic:0,ne[Z+13]=ct?ct.roughness:1,ne[Z+14]=ct?ct.normalScale:1,ne[Z+15]=ct?ct.occlusion:1,ne[Z+16]=ct?ct.emissive[0]:0,ne[Z+17]=ct?ct.emissive[1]:0,ne[Z+18]=ct?ct.emissive[2]:0,ne[Z+19]=_.pbr?1:0,ne.set(It.lp,Z+20),ne.set(It.sh,Z+24),ro?(ne[Z+64]=ro.n,ne.set(ro.data,Z+68)):ne[Z+64]=0,R0(ne,Z,S.xf),Ri){const Xt=Ri.color||[1,1,1];ne[Z+212]=Ri.dir[0],ne[Z+213]=Ri.dir[1],ne[Z+214]=Ri.dir[2],ne[Z+215]=1,ne[Z+216]=Xt[0],ne[Z+217]=Xt[1],ne[Z+218]=Xt[2],ne[Z+219]=Ri.intensity??.5}else ne[Z+215]=0;if(S.flat?(ne[Z+268]=S.flat[0],ne[Z+269]=S.flat[1],ne[Z+270]=S.flat[2],ne[Z+271]=1):ne[Z+271]=0,ne[Z+220]=S.colSrgb?1:0,_r){ne[Z+224]=_r.dir[0],ne[Z+225]=_r.dir[1],ne[Z+226]=_r.dir[2],ne[Z+227]=S.csLit==="off"?0:S.csLit==="unlit"?2:1,ne[Z+228]=_r.color[0],ne[Z+229]=_r.color[1],ne[Z+230]=_r.color[2],ne[Z+231]=_r.invL00,ne[Z+232]=_r.ibl[0],ne[Z+233]=_r.ibl[1],ne[Z+234]=Wl?1:0,ne[Z+235]=sc;const Xt=S.sh??_r.sh;for(let zr=0;zr<9;zr++)ne[Z+24+zr*4]=Xt[zr*3],ne[Z+25+zr*4]=Xt[zr*3+1],ne[Z+26+zr*4]=Xt[zr*3+2]}else ne[Z+227]=0;(S.csLit==="phong"||S.csLit==="phongc")&&(ne[Z+227]=S.csLit==="phongc"?4:3),ne[Z+244]=S.tint?S.tint[4]:-1,S.tint&&ne.set(S.tint.subarray(0,4),Z+240),ne[Z+246]=S.paint?S.paintB??0:-1,ne[Z+247]=S.split?Math.sign(S.split)*(1+Xc):0,ne[Z+252]=ct?.clearcoat?.[0]??0,ne[Z+253]=ct?.clearcoat?.[1]??0;const vr=_r?S.ol:null;if(Iv(ne,Z+256,Ci(S)?.map??null,S.origin),ne[Z+254]=vr?vr[3]:0,ne[Z+255]=vr?Math.round(vr[0]*255)*65536+Math.round(vr[1]*255)*256+Math.round(vr[2]*255):0,S.sil&&(ne[Z+245]=S.sil[4],ne.set(S.sil.subarray(0,4),Z+248)),ne[Z+236]=a.eye[0]-S.origin[0],ne[Z+237]=a.eye[1]-S.origin[1],ne[Z+238]=a.eye[2]-S.origin[2],ne[Z+221]=S.textured||S.two?0:$c,ne[Z+222]=cl?.grade?1:0,Ai&&(ne[Z+60]=S.origin[0]-Ai[0],ne[Z+61]=S.origin[1]-Ai[1],ne[Z+62]=S.origin[2]-Ai[2]),q.push({p:S,count:Ze,slot:Mt}),S.pre&&S.textured&&(q.length<Bi||Of(q.length+1))){const Xt=q.length,zr=Xt*(Et/4);ne.copyWithin(zr,Z,Z+Et/4),ne[zr+8]=tb,ne[zr+9]=0,q.push({p:S,count:Ze,slot:Xt,pre:!0}),Kt.pre++}}if(Kt.drawn=q.length-Kt.pre,pr.pl=q.length,q.length){l.queue.writeBuffer(Ln,0,ne.buffer,0,q.length*Et);const S=a.eye,Ze=Te=>(Te.origin[0]-S[0])**2+(Te.origin[1]-S[1])**2+(Te.origin[2]-S[2])**2;let Mt=null;to.size&&cu++;const Z=xr.mesh,nr=xr,ct=mv(w),vr=Ie!=="none"?xr.meshCull:null,Xt=ct&&et>0&&xr===rt&&$c<=0?rt.meshLite:null;Kt.fs=Xt?1:0;const zr=Te=>(!!vr||!!Xt)&&Te.p.wound&&!Te.p.textured&&!Te.p.two&&!Te.p.noCull;Kt.fast=0;let rs=null,ns=null;if(Bn&&xr===rt&&!_r&&!Ri&&!(ro&&ro.n>0)&&!_.pbr&&Cs<=0){const Te=q.filter(({p:Gt,pre:ln})=>!ln&&Gt.plain&&!Gt.blend&&Gt.cut<0&&(!!Gt.two||Gt.noCull)&&!Gt.xf&&!Gt.paint&&!Gt.tint&&!Gt.sil&&!Gt.split&&!Gt.custom&&!Ci(Gt)&&Gt.csLit!=="phong"&&Gt.csLit!=="phongc"&&Kp(Gt,a.eye));if(Te.length&&(rs=_0(rt))){for(const Gt of Te)Gt.fast=!0;Kt.fast=Te.length}rs&&Fn!=="none"&&Te.some(Gt=>Gt.p.backCull)&&(ns=_0(rt,"meshTexFastCull"))}const va=q.filter(Te=>!Te.p.textured);if($&&va.length>1){const Te=Math.hypot(S[0],S[1],S[2])||1,Gt=Math.asin(Math.max(-1,Math.min(1,S[1]/Te)))*180/Math.PI,ln=Math.atan2(S[2],S[0])*180/Math.PI,oo=Math.cos(Gt*Math.PI/180),ft=jr=>{const ci=((jr.bbox[0]+jr.bbox[2])/2-ln)*oo,pl=(jr.bbox[1]+jr.bbox[3])/2-Gt;return ci*ci+pl*pl};va.sort((jr,ci)=>ft(jr.p)-ft(ci.p))}const ev=[[Z,va.filter(Te=>!zr(Te))],[Xt||vr,Xt||vr?va.filter(zr):[]],[rs,rs?q.filter(Te=>Te.fast&&!(ns&&Te.p.backCull)):[]],[ns,ns?q.filter(Te=>Te.fast&&Te.p.backCull):[]],[nr.meshTex,q.filter(Te=>Te.p.textured&&!Te.fast&&(Te.pre||!fa(Te.p)))],[nr.meshTexBlend,q.filter(Te=>Te.p.textured&&!Te.pre&&fa(Te.p)).sort((Te,Gt)=>Ze(Gt.p)-Ze(Te.p))]].filter(Te=>!!Te[0]),tf=q.filter(Te=>Te.p.textured&&Te.p.sil&&!Te.pre&&!fa(Te.p));if(Kt.sil=tf.length,tf.length){b.setPipeline(rt.meshSil),b.setBindGroup(0,tr.bld),b.setBindGroup(1,h[Xe.mesh]);for(const{p:Te,count:Gt,slot:ln}of tf)b.setBindGroup(2,Yi,[ln*Et]),b.setVertexBuffer(0,Te.vbo),b.setVertexBuffer(1,Te.nbo),b.setVertexBuffer(2,Te.uvbo),b.setVertexBuffer(3,Te.cbo),b.setBindGroup(3,Sc(Te)),b.setIndexBuffer(Te.ibo,"uint32"),b.drawIndexed(Gt)}for(const[Te,Gt]of ev){const ln=Te!==Z&&Te!==vr&&Te!==Xt;if(!Gt.length)continue;if(b.setPipeline(Te),b.setBindGroup(0,tr.bld),b.setBindGroup(1,h[Xe.mesh]),Te===rs||Te===ns){for(const{p:ft,count:jr,slot:ci}of Gt)b.setBindGroup(2,Yi,[ci*Et]),b.setVertexBuffer(0,ft.vbo),b.setVertexBuffer(1,ft.nbo),b.setVertexBuffer(2,ft.cbo),b.setIndexBuffer(ft.ibo,"uint32"),b.drawIndexed(jr);continue}!ln&&or("buildings")&&b.setBindGroup(3,or("buildings"));let oo=Te;for(const{p:ft,count:jr,slot:ci}of Gt){const pl=ln?fu(ft):null,rf=pl?Ug(pl,ft):null,nf=rf?Lg(rf,o):null;if(nf){const so=Te===nr.meshTexBlend?nf.bl:nf.op;if(oo!==so&&(b.setPipeline(so),oo=so),!Mt){const gl=a.invMvp?Da(a.mvp,a.invMvp):null;Mt=gl?Nv(gl.F,gl.X,gl.Y):Float32Array.of(1,0,0,0,1,0,0,0,1)}const is=Rg(ft,ft.custom,pl,rf);Ag(ft,pl,Mt),ft.mcbo||(ft.mcbo=l.createBuffer({size:Math.max(16,ft.vbo.size/12*16),usage:GPUBufferUsage.VERTEX})),ft.uvmbo||(ft.uvmbo=l.createBuffer({size:Math.max(8,ft.vbo.size/12*8),usage:GPUBufferUsage.VERTEX})),b.setBindGroup(2,Yi,[ci*Et]),b.setVertexBuffer(0,ft.vbo),b.setVertexBuffer(1,ft.nbo),b.setVertexBuffer(2,ft.uvbo),b.setVertexBuffer(3,ft.cbo),b.setVertexBuffer(4,ft.mcbo),b.setVertexBuffer(5,ft.uvmbo),b.setBindGroup(3,is.bg),b.setIndexBuffer(ft.ibo,"uint32"),b.drawIndexed(jr);continue}const Tu=ln&&Vn&&ft.noClip,ma=Tu?Te===nr.meshTex?(qn??rt).meshTex:(qn??rt).meshTexBlend:Te;if(ma)if(oo!==ma&&(b.setPipeline(ma),oo=ma),b.setBindGroup(2,ln?Tu?qn?He.plShBG:Yi:Ko?xu.plBG:Vn?be.plBG:qn?He.plShBG:Yi:Yi,[ci*Et]),b.setVertexBuffer(0,ft.vbo),b.setVertexBuffer(1,ft.nbo),ln&&(b.setVertexBuffer(2,ft.uvbo),b.setVertexBuffer(3,ft.cbo),b.setBindGroup(3,Sc(ft))),b.setIndexBuffer(ft.ibo,"uint32"),!ln&&ct&&ft.liteCounts&&ft.lodCounts){const so=ft.lodCounts,is=ft.liteCounts,gl=so.length;let _u=0;for(let vl=gl-1;vl>=0;vl--){const zu=vl===gl-1?0:so[vl+1];if(zu>=jr)break;is[vl]>0&&(b.drawIndexed(is[vl],1,zu),_u+=is[vl])}Kt.tris-=(jr-_u)/3}else b.drawIndexed(jr)}}}}Yl.size&&(Yl.draw(b,o,a.mvp,I,a.eye,dt&&Ae.has&&Ae.scale>0?1-(Pe?ni/Ae.scale:0):0,!0),b.setStencilReference(128)),da>0&&re.night!==!1&&(b.setPipeline(rt.night),b.setBindGroup(0,kf),b.draw(3)),cl?.grade&&(b.setStencilReference(128),b.setPipeline(rt.alphaOne),b.draw(3)),b.end();const nn=Math.min(1,Math.max(0,((e.pitch||0)-.02)/.08));_.ao&&!ue&&nn>0?(xn??=Fm(l,R,V),xn.encode(Pn,{depthTex:ai.depth,samples:o,W:i,H:n,colorView:dl,mvp:a.mvp,invMvp:a.invMvp,eye:a.eye,focal:a.focal,logCoef:I,strength:(re.aoStrength??.6)*nn*nn*(3-2*nn),radiusK:re.aoRadius??.1,biasSin:re.aoBias??.15,phase:re.aoPhase??0})):xn&&!_.ao&&(xn.dispose(),xn=null);const Fu=performance.now()/1e3,Gu=ir(0,90),ef=!ue&&!(yn&&yn.rain)&&(!!(yn&&(yn.contact||yn.rays))||!!Jl&&nn>0);if((u||io)&&(eo=!0),ef){const m=`${i}x${n}x${o}|${Array.from(a.mvp,w=>w.toPrecision(12)).join(",")}`;m!==Vc?(Vc=m,si=0,Wc=qc*3):si=eo||si>=qc-1?0:si+1,Wc--}else Vc="",si=0;eo=!1,ou=ef&&si<qc-1&&Wc>0;const ga=yn&&!ue?{depthTex:ai.depth,samples:o,W:i,H:n,colorView:dl,canvasTex:o>1?null:J.getCurrentTexture(),mvp:a.mvp,invMvp:a.invMvp,eye:a.eye,logCoef:I,sun:[Ct[0],Ct[1],Ct[2]],dpr:e.dpr||1,pole:Gu,time:Fu,opt:yn,fade:nn*nn*(3-2*nn),phase:si}:null;return ga?(Ar??=gd(l,R,V),Ar.pre(Pn,ga)):Ar&&!yn&&!Jl&&(Ar.dispose(),Ar=null),Jl&&!ue&&nn>0?(kn??=Am(l,R,C,U,V),kn.encode(Pn,{depthTex:ai.depth,samples:o,W:i,H:n,colorView:dl,canvasTex:o>1?null:J.getCurrentTexture(),mvp:a.mvp,invMvp:a.invMvp,eye:a.eye,logCoef:I,bg0:tr.main,bg1:h[Xe.contour],opt:Jl,fade:nn*nn*(3-2*nn),time:Fu,pole:Gu,phase:si})):kn&&!Jl&&(kn.dispose(),kn=null),ga&&Ar&&Ar.post(Pn,ga),ef&&(Ar??=gd(l,R,V),Ar.accumulate(Pn,{samples:o,W:i,H:n,colorView:dl,canvasTex:o>1?null:J.getCurrentTexture(),k:si})),lu={depthTex:ai.depth,samples:o,logCoef:I,dpr:e.dpr||1,frame:++Eg,fovy:e.fovy||50*Math.PI/180},sa=Rr?{tex:ai.depth,samples:o,w:i,h:n,logCoef:I}:null,rr={enc:Pn,colorView:dl,depthView:ai.depthView,w:i,h:n,samples:o},x1.on=re.gintFarPivot!==!1,Nc=pt?{terrainDepth:!0,logCoef:I,fogFar:oe,elevView:Ae.has&&gn?gn:null,elevSampler:el,elevBounds:Ae.bounds,elevScale:ni,hasElev:Ae.has,edgeFade:Ae.edgeFade||0,meshQ:en,meshG:al,noSub:re.gintSub===!1,subBudget:re.gintSubBudget>0?re.gintSubBudget:0,subMove:re.gintSubMove??1,subBudgetMove:re.gintSubBudgetMove>0?re.gintSubBudgetMove:0,moving:Xo,facesInAtlas:ge.fillsIn}:null,u||io||ca>0||!!(yn&&yn.rain&&!ue)}function oa(){if(!rr)return;if(rr.samples>1){const t={timestampWrites:Qe("map"),colorAttachments:[{view:rr.colorView,resolveTarget:J.getCurrentTexture().createView(),loadOp:"load",storeOp:"discard"}]};let i;try{i=rr.enc.beginRenderPass(t)}catch(n){if(!ee)throw n;lt(n),delete t.timestampWrites,i=rr.enc.beginRenderPass(t)}i.end()}if(cl)try{In??=Qm(l,R,()=>p.requestDraw?.(),V),rr.enc=In.encode(rr.enc,J.getCurrentTexture(),rr.w,rr.h,cl,lu)}catch(t){console.warn("[gpu] post-process failed (disabled):",t?.message||t),cl=null,In?.dispose(),In=null}else In&&(In.dispose(),In=null);let e=null;if(ee&&ee.idx&&(rr.enc.resolveQuerySet(ee.qs,0,ee.idx,ee.resolve,0),e=ee.staging.find(t=>!t.busy)||null,e&&(e.busy=!0,e.spans=ee.spans.slice(),e.n=ee.idx,rr.enc.copyBufferToBuffer(ee.resolve,0,e.buf,0,ee.idx*8))),l.queue.submit([rr.enc.finish()]),rr=null,Ka.length){const t=Ka.splice(0);l.queue.onSubmittedWorkDone().then(()=>{for(const i of t)i.destroy()}).catch(()=>{})}if(ks.length){const t=ks.splice(0);l.queue.onSubmittedWorkDone().then(()=>{for(const i of t)i.destroy()}).catch(()=>{})}se===1&&(se=2,l.popErrorScope().then(t=>{t&&Fe("初回フレーム検証",t.message)}).catch(()=>{})),e&&setTimeout(()=>{e.buf.mapAsync(GPUMapMode.READ).then(()=>{const t=new BigUint64Array(e.buf.getMappedRange(0,e.n*8)),i={};for(const n of e.spans){const o=Number(t[n.i0+1]-t[n.i0])/1e6;o>=0&&o<1e4&&(i[n.tag]=(i[n.tag]||0)+o)}e.buf.unmap(),e.busy=!1;for(const n in i)ee.ready.push({tag:n,ms:i[n]})}).catch(()=>{e.busy=!1})},0)}let lu=null,Eg=0,Rr=null,sa=null,aa=!1,xn=null,kn=null,Jl=null,Ar=null,yn=null;const qc=8;let si=0,Vc="",ou=!1,eo=!1,Wc=0,su=-3,au=null;const to=new Map;let cu=0,ca=0;const fu=e=>e.textured&&e.custom?to.get(e.custom)??null:null,Cg=[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]},{arrayStride:4,attributes:[{shaderLocation:1,offset:0,format:"snorm8x4"}]},{arrayStride:8,attributes:[{shaderLocation:2,offset:0,format:"float32x2"}]},{arrayStride:4,attributes:[{shaderLocation:3,offset:0,format:"unorm8x4"}]},{arrayStride:16,attributes:[{shaderLocation:4,offset:0,format:"float32x4"}]},{arrayStride:8,attributes:[{shaderLocation:5,offset:0,format:"float32x2"}]}],uu=new Map,Hc=(e,t)=>{const i=`${+e}${+t}`;let n=uu.get(i);if(!n){const o=e?"nearest":"linear",a=t?"repeat":"clamp-to-edge";n=l.createSampler({magFilter:o,minFilter:o,mipmapFilter:e?"nearest":"linear",addressModeU:a,addressModeV:a}),uu.set(i,n)}return n};function Ug(e,t){const i=t.meta?.sig??"";let n=e.vars.get(i);if(n)return n.err?null:n;n={code:null,bgl:null,textures:[],nMeta:t.meta?.texs.length??0,cuSize:0,pipes:new Map,err:!1},e.vars.set(i,n);try{const u=V1(t.meta?{...e.spec,metadata:{...e.spec.metadata,...t.meta.props}}:e.spec);n.code=u.code,n.textures=u.textures,n.cuSize=Math.max(Kv*16+16,u.cuSize+15&-16)}catch(u){return n.err=!0,console.warn("[customShader] cannot translate to WGSL = drawn without it:",u.message),null}const o=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,a=u=>[{binding:u,visibility:o,sampler:{type:"filtering"}},{binding:u+1,visibility:o,texture:{sampleType:"float"}}];return n.bgl=l.createBindGroupLayout({entries:[...[0,1,2,3,4,5].map(u=>u===0?{binding:0,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}}:{binding:u,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}}),{binding:6,visibility:o,buffer:{type:"uniform"}},At,...n.textures.flatMap((u,d)=>a(7+d*2)),...Array.from({length:n.nMeta},(u,d)=>a(7+n.textures.length*2+d*2)).flat()]}),n}function Lg(e,t){if(e.err)return null;const i=e.pipes.get(t);if(i)return i==="pending"?null:i;let n=e.code;p.gndFast===!1&&(n=Ju(n)),V?n=Aa(n,"meshTexCustom"):Je&&(n=sd(n,"meshTex")),l.pushErrorScope("validation");const o=l.createShaderModule({code:n}),a=l.createPipelineLayout({bindGroupLayouts:[C,U,ut,e.bgl]}),u=x=>l.createRenderPipelineAsync({layout:a,vertex:{module:o,entryPoint:"vs",buffers:Cg},fragment:{module:o,entryPoint:"fs",targets:[ze]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:x,multisample:{count:t}});e.pipes.set(t,"pending"),ca++;const d=Promise.all([u(Vt),u(gi)]);return l.popErrorScope().then(x=>{x&&console.warn("[customShader] WGSL:",x.message.split(`
`)[0])}).catch(()=>{}),d.then(([x,c])=>{ca--,e.pipes.set(t,{op:x,bl:c})}).catch(async x=>{ca--;const B=(await o.getCompilationInfo().catch(()=>null))?.messages.find(k=>k.type==="error");e.err=!0,console.warn("[customShader] WGSL pipeline failed = drawn without it:",B?`${B.lineNum}:${B.linePos} ${B.message}`:x.message)}),null}function Rg(e,t,i,n){if(e.cs&&e.cs.id===t&&e.cs.rev===i.rev&&e.cs.bgl===n.bgl&&e.cs.paint===(e.paint??null)&&e.cs.drape===(Ci(e)?.t??null))return e.cs;e.cs?.cub.destroy();const o=l.createBuffer({size:n.cuSize,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),a=7+n.textures.length*2,u=Hc(!0,!1),d=l.createBindGroup({layout:n.bgl,entries:[{binding:0,resource:h0},...(e.texs||[null,null,null,null,null]).map((x,c)=>({binding:c+1,resource:(x||S0[c]).view})),{binding:6,resource:{buffer:o}},{binding:gf,resource:(e.paint||Ci(e)?.t||Ei).view},...n.textures.flatMap((x,c)=>{const B=i.tex.get(x);return[{binding:7+c*2,resource:B?B.samp:Hc(!1,!0)},{binding:8+c*2,resource:(B?B.t:Ei).view}]}),...Array.from({length:n.nMeta},(x,c)=>[{binding:a+c*2,resource:u},{binding:a+1+c*2,resource:(e.meta?.texs[c]??Ei).view}]).flat()]});return e.cs={id:t,rev:i.rev,bgl:n.bgl,cub:o,bg:d,cpu:new ArrayBuffer(n.cuSize),paint:e.paint??null,drape:Ci(e)?.t??null}}function Ag(e,t,i){const n=e.cs,o=new Float32Array(n.cpu),a=e.mcJ??Float32Array.of(1,0,0,0,1,0,0,0,1);Qv(t.spec,t.spec.values||{},n.cpu);for(let u=0;u<3;u++)for(let d=0;d<3;d++)o[u*4+d]=a[u*3+d],o[12+u*4+d]=i[u*3+d];o[24]=cu,o[25]=0,o[26]=t.spec.lighting==="UNLIT"?1:t.spec.lighting==="PBR"?-1:0,l.queue.writeBuffer(n.cub,0,n.cpu)}function Og(e,t){const i=to.get(e);if(!t){if(i){for(const o of i.tex.values())o.t.tex.destroy();to.delete(e)}return}const n=i&&i.spec.vs===t.vs&&i.spec.fs===t.fs&&JSON.stringify(i.spec.uniforms)===JSON.stringify(t.uniforms)&&JSON.stringify(i.spec.metadata)===JSON.stringify(t.metadata);if(i&&n){i.spec=t;return}to.set(e,{spec:t,tex:i?i.tex:new Map,rev:(i?.rev??0)+1,vars:new Map})}function Dg(e,t){const i=to.get(e);if(!i||!t?.name||!t.tex)return;const n=B0(t.tex,!1);n&&(i.tex.get(t.name)?.t.tex.destroy(),i.tex.set(t.name,{t:n,samp:Hc(!!t.nearest,t.repeat!==!1)}),i.rev++)}const fa=e=>e.blend?1:e.tint&&e.tint[3]<1||fu(e)?.spec.translucency==="TRANSLUCENT"?2:0;let Xc=.5,_r=null,Ri=null,ro=null,$c=0,cl=null,In=null;function du(e){if(!e||aa)return Rr&&(Rr.dispose(),Rr=null),sa=null,null;if(!Rr)try{Rr=hm(l,V)}catch(t){return aa=!0,console.warn("[gpu] depthOut unavailable:",t?.message||t),null}return{begin:()=>{if(aa||!Rr)throw new Error("depthOut disabled");return!0},abort:()=>{},end:()=>{const t=sa;if(sa=null,!t||!Rr)return null;try{const i=Rr.encode(t),n=Vl?as(Vl):null;return{bitmap:i.bitmap,gpu:{device:l,texture:i.texture},w:t.w,h:t.h,logCoef:t.logCoef,globe:n?{F:n.F,X:n.X,Y:n.Y,E:n.E,c:n.c}:null}}catch(i){return aa=!0,console.warn("[gpu] depthOut failed (disabled):",i?.message||i),du(!1),null}}}}function kg(){if(!ee)return null;if(!ee.ready.length)return[];const e=ee.ready;return ee.ready=[],e}async function Ig(){const e=s.width,t=s.height;if(!e||!t)return null;const i=Math.ceil(e*4/256)*256,n=l.createBuffer({size:i*t,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),o=l.createCommandEncoder();o.copyTextureToBuffer({texture:J.getCurrentTexture()},{buffer:n,bytesPerRow:i,rowsPerImage:t},{width:e,height:t}),l.queue.submit([o.finish()]),await new Promise(d=>setTimeout(d,0)),await n.mapAsync(GPUMapMode.READ);const a=new Uint8Array(n.getMappedRange()),u=new Uint8Array(e*t*4);for(let d=0;d<t;d++){const x=d*i,c=d*e*4;if(G)for(let B=0;B<e;B++){const k=x+B*4,j=c+B*4;u[j]=a[k+2],u[j+1]=a[k+1],u[j+2]=a[k],u[j+3]=a[k+3]}else u.set(a.subarray(x,x+e*4),c)}return n.unmap(),n.destroy(),{base:u.buffer,w:e,h:t}}const Ng=new Set(["mdGrow","mdUp","mdScene"]),pu=new Set;function qg(e,t,i){switch(eo=!0,e){case"overlay":rp(t,i);break;case"overlayHi":np(t,i);break;case"overlayHover":ip(t);break;case"rail":lp(t);break;case"wdepr":op(t);break;case"lakes":sp(t);break;case"gintBld":fp(t);break;case"view":re={...re,...t};break;case"patImage":we(t);break;case"sky":zs=t&&Array.isArray(t.sky)?t:null;break;case"lights":ro=t&&t.n>0&&t.data?t:null;break;case"groundLight":au=t&&Array.isArray(t.dir)?t:null;break;case"groundMaterial":pp(t);break;case"meshSpecEnv":{const n=t;Wl?.destroy(),Wl=null,tl=s0,sc=0,n&&n.size>0&&n.levels?.length&&(Wl=l.createTexture({size:[n.size,n.size,6],mipLevelCount:n.levels.length,format:"rgba16float",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),n.levels.forEach((o,a)=>{const u=Math.max(1,n.size>>a);l.queue.writeTexture({texture:Wl,mipLevel:a},o,{bytesPerRow:u*8,rowsPerImage:u},[u,u,6])}),tl=Wl.createView({dimension:"cube"}),sc=n.levels.length-1),Xr();break}case"meshLight":_r=t&&Array.isArray(t.dir)&&t.sh?t:null;break;case"light":Ri=t&&Array.isArray(t.dir)?t:null;break;case"sea":Hr={...Hr,...t};break;case"shadow":Mn={...Mn,...t},Mn.on||bi();break;case"clip":fr=dv(t),fr||ws();break;case"post":cl=t||null;break;case"cityLights":$c=Math.max(0,Math.min(1,+t||0));break;case"ssr":Jl=t?{...t}:null;break;case"sceneFx":{const n=t;yn=n&&(n.contact||n.fog||n.rays||n.rain||n.toon)?{contact:n.contact??null,fog:n.fog??null,rays:n.rays??null,rain:n.rain??null,toon:n.toon??null}:null;break}case"fx":Object.assign(_,t||{});break;case"text":qo=t||null;break;case"bldFill":Br={...Br,...t};break;case"userAnchor":Es={ranges:Array.isArray(t?.ranges)?t.ranges:[],rev:Es.rev+1};break;case"scene":Gg(t,i);break;case"mdGrow":mt&&Pg(t.pool,t.units);break;case"mdUp":mt&&Sg(t);break;case"mdScene":mt&&Bg(t);break;case"elevAtlas":yp(t,i);break;case"elevCell":hp(i.cx,i.cy,t,i.cellRes);break;case"elevAtlasStage":wp(t,i);break;case"elevCellStage":Pp(i.cx,i.cy,t,i.cellRes);break;case"elevAtlasCommit":Sp();break;case"terrainExag":xp(t);break;case"elevAtlasFar":Bp(t);break;case"elevCellFar":Fp(i.cx,i.cy,t,i.cellRes);break;case"elevFarMax":kt.maxElev=+t||0;break;case"elevAtlasFarOff":Gp();break;case"elevAtlasNear":Tp(t);break;case"elevCellNear":_p(i.cx,i.cy,t,i.cellRes);break;case"elevAtlasNearOff":zp();break;case"elevFineOn":Mp(t);break;case"elevFineOff":Ep();break;case"terrLod":y0=t!==!1;break;case"meshSet":N0(i,t);break;case"meshPaint":{const n=_t.get(i),o=t;if(!n?.textured||!n.texs)break;if(n.paint?.tex.destroy(),n.paint=null,o&&o.w>0&&o.h>0&&o.rgba?.length>=o.w*o.h*4){const a=l.createTexture({size:[o.w,o.h],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});l.queue.writeTexture({texture:a},o.rgba,{bytesPerRow:o.w*4,rowsPerImage:o.h},[o.w,o.h]),n.paint={tex:a,view:a.createView()},n.paintB=o.blend}n.texBG=Pc(n.texs,n.paint,Ci(n)?.t??null),n.texBGDrape=Ci(n)?.t??null;break}case"meshCol":{const n=_t.get(i);n?.cbo&&t?.length&&t.byteLength<=n.cbo.size&&(l.queue.writeBuffer(n.cbo,0,t.buffer,t.byteOffset,t.byteLength),Bn&&(n.flat=t.byteLength===n.cbo.size?F0(t,n.colSrgb):null));break}case"meshPos":{const n=_t.get(i),o=t;if(!n||!o?.pos?.length&&!o?.nrm?.length||o.pos?.length&&(o.pos.byteLength+3&-4)!==n.vbo.size)break;o.pos?.length&&l.queue.writeBuffer(n.vbo,0,o.pos.buffer,o.pos.byteOffset,o.pos.byteLength),o.nrm?.length&&(o.nrm.byteLength+3&-4)===n.nbo.size&&(l.queue.writeBuffer(n.nbo,0,o.nrm.buffer,o.nrm.byteOffset,o.nrm.byteLength),n.plain&&(n.plain=G0(o.nrm))),er++;break}case"classify":Yl.set(i,t);break;case"classifyStyle":Yl.style(i,t);break;case"meshCut":{const n=_t.get(i);n&&n.textured&&!n.blend&&typeof t=="number"&&(n.cut=t);break}case"meshSil":{const n=_t.get(i);n&&(n.sil=t&&t.length>=5&&t[4]>0?Float32Array.from(t):null);break}case"meshEnv":{const n=_t.get(i);n&&(n.sh=t&&t.length>=27?Float32Array.from(t):null);break}case"meshOutline":{const n=_t.get(i);n&&(n.ol=t&&t.length>=4?Float32Array.from(t):null);break}case"customShader":Og(String(i),t);break;case"customShaderTex":Dg(String(i),t);break;case"meshCustom":{const n=_t.get(i);n&&(n.custom=t!=null&&t!==""?String(t):null);break}case"meshNoClip":{const n=_t.get(i);n&&(n.noClip=!!t);break}case"meshImagery":{const n=_t.get(i);n&&(n.imagery=t!=null&&t!==""?String(t):null);break}case"meshDrape":{const n=String(i),o=t,a=$s.get(n);$s.delete(n),a&&queueMicrotask(()=>a.t.tex.destroy());const u=o?qv(o):null,d=o?o.bitmap?o.bitmap.width:o.w??0:0,x=o?o.bitmap?o.bitmap.height:o.h??0:0;if(o&&u&&d>0&&x>0){const c=l.createTexture({size:[d,x],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});o.bitmap?l.queue.copyExternalImageToTexture({source:o.bitmap},{texture:c},[d,x]):o.rgba&&l.queue.writeTexture({texture:c},o.rgba,{bytesPerRow:d*4,rowsPerImage:x},[d,x]),$s.set(n,{t:{tex:c,view:c.createView()},map:u})}o?.bitmap?.close?.();break}case"meshSplit":{const n=_t.get(i);n&&(n.split=typeof t=="number"?t:0);break}case"splitPos":{Xc=typeof t=="number"?Math.max(0,Math.min(1,t)):.5;break}case"meshTint":{const n=_t.get(i);n&&(n.tint=t&&t.length>=5?Float32Array.from(t):null);break}case"meshXf":{const n=_t.get(i);n&&(n.xf=t&&t.length>=12?t:null,er++);break}case"meshVis":bg(i,t);break;case"stars":Zi=Ao(Zi,t,8);break;case"planets":Ji=Ao(Ji,t,8);break;case"constellations":Ol=Ao(Ol,t,3);break;case"ecliptic":Lo=Ao(Lo,t,3);break;case"celequator":Ro=Ao(Ro,t,3);break;case"cogSplit":mp(t);break;case"cogTex":vp(t);break;case"pzOver":Pt=new Map(t??[]);break;case"ptOver":Zl.setOver(t);break;case"ptFsLayers":Zl.setFsLayers(t);break;case"ptFs":Zl.setFs(t);break;default:Ng.has(e)?pu.has(e)||(pu.add(e),console.log(`[gpu] set("${e}") not implemented = ignored (next phase of WebGPU port)`)):console.warn("[gpu] renderer.set: unknown cmd",e)}}function Vg(){Yl.dispose(),rr=null,Nc=null,bi(),ws(),$o("base"),$o("main"),$o("user"),qr.destroy(),Rl.destroy(),Eo.destroy(),_s.destroy(),Ln.destroy(),Ec.destroy();for(const e of Js.values())e.buf.destroy();Js.clear(),Qa.destroy(),Qs.destroy(),jl.destroy(),z0();for(let e=0;e<4;e++)M0(ge.w[e]),ge.w[e]=null;ge.n=0,Za.destroy(),Bs.destroy(),Oo.destroy(),Do.destroy(),L0.destroy(),Jr(ko),Jr(Gi),Jr(Io),Jr(Il),Jr(Nl);for(const e of Gs)Jr(e);Xf();for(const e of[Zi,Ji,Ol,Lo,Ro])e&&e.buf.destroy();for(const e of _t.values()){e.vbo.destroy(),e.nbo.destroy(),e.ibo.destroy(),e.uvbo?.destroy(),e.cbo?.destroy();for(const t of e.texs||[])t?.tex.destroy();e.paint?.tex.destroy()}_t.clear();for(const e of mn.values())e.tex.destroy();mn.clear(),On.clear(),U0.destroy(),ii=null,dt&&(dt.vbo.destroy(),dt.ibo.destroy(),dt.coarse?.ibo.destroy(),dt=null),Lr&&(Lr.destroy(),Lr=null),Gr&&(Gr.destroy(),Gr=null),Fr&&(Fr.tex.destroy(),Fr=null);for(const e of ks.splice(0))e.destroy();for(const e of Mi.values())e.buf.destroy();Mi.clear(),qs=0,ol&&(ol.ubuf.destroy(),ol=null),o0.destroy(),Rr&&(Rr.dispose(),Rr=null),xn&&(xn.dispose(),xn=null),kn&&(kn.dispose(),kn=null),Ar&&(Ar.dispose(),Ar=null),In&&(In.dispose(),In=null);for(const e of jo.values())e.tex?.destroy(),e.depth.destroy();jo.clear(),l.destroy()}return l.popErrorScope().then(e=>{e&&Fe("init検証",e.message)}).catch(()=>{}),{set:qg,draw:Mg,flush:oa,readback:Ig,dispose:Vg,lazyPipes:ae,gintWarm:p.gintWarm>0?p.gintWarm:0,md:!!mt,mdMax:mt?xg:0,mdDash:!Ft,pt:!!mt,gintCtx:()=>Nc,clipInfo:()=>Pi,backend:"webgpu",lost:l.lost,maxTex:l.limits.maxTextureDimension2D,gpuResample:v0,readElevCell:Op,pipeLog:ov,terrStats:()=>({...An,coarse:xc,sub:{...Vo}}),meshStats:()=>({...Kt}),device:l,format:R,gpuInfo:Se,frameInfo:()=>rr,passTS:Qe,tqTake:kg,gpuErrors:ke,boot:{adapterMs:F-z,deviceMs:Ee-F,initMs:performance.now()-Ee},meshUpPump:mg,meshUpBusy:()=>Li.size>0||ra.length>0,shadowStats:()=>Mn.on?{on:!0,active:Dr.active,passes:Dr.passes,skipped:Dr.skipped,...Dr.last||{},cascades:Dr.cascades||[]}:null,analysis:fn,depthFormat:H,depthRZ:V?Ld:0,samples:fe,quad4:nc,fx:_,accumulating:()=>ou,memEstimate:()=>({atlas:dc+As+pc,mesh:gc,msaa:vc,raster:js+ge.bytes,depthOut:Rr?Rr.bytes():0,ao:xn?xn.bytes():0,ssr:kn?kn.bytes():0,sceneFx:Ar?Ar.bytes():0,pool:V0}),depthOut:du,groundGpu:()=>({windows:ge.w.slice(0,ge.n).filter(e=>!!e).map(e=>({view:e.view,win:[e.win[0],e.win[1],e.win[2],e.win[3]],size:e.size})),split:ge.split,elev:Ae.has&&gn?{view:gn,bounds:[Ae.bounds[0],Ae.bounds[1],Ae.bounds[2],Ae.bounds[3]]}:null}),rasterTex:((...e)=>(eo=!0,Zp(...e))),rasterMesh:Jp,rasterFree:eg,setRasterDraws:((...e)=>{const t=e[0]?e[0].rev??-1:-2;return t!==su&&(su=t,eo=!0),tg(...e)}),setGroundHook:ng,textSplit:dp,dbg:()=>pr}}const Wd=`
fn log1pG(w: f32) -> f32 { if (w < 0.1) { return w * (1.0 - w * (0.5 - w * (0.33333334 - w * (0.25 - w * (0.2 - w * (0.16666667 - w * 0.14285715)))))); } return log(1.0 + w); }   // log(1+w) を桁落ちなしに（wgsl.ts log1pS と同じ・対数深度の頂点側）
struct GF {
	mvp: mat4x4f,
	clipT: vec4f,      // mvp*[原点3D,1]（CPU double）＝MVP相殺回避の錨
	trig: vec4f,       // 原点の三角比 (cosLon,sinLon,cosLat,sinLat)
	eye: vec3f,
	originPt: vec3f,   // 原点3D（drape の絶対方向 dir=originPt+rel 用）
	origin: vec2f,     // シーン原点 lon/lat (deg)＝Morton 中心
	viewport: vec2f,   // device px
	centers: vec2u,    // (u_ix_center, u_iy_center)
	texw: vec2i,       // (u_arc_w, u_meta_w)
	originZr: f32,     // dot(原点3D,eye)-1（CPU double）＝zr相殺回避の錨
	lodRank: f32,      // GPU Dynamic LOD 閾値（VW rank 0-63）
	ellT2: vec2f,      // 楕円体 dβ 錨 (cos2φ0, sin2φ0)（旧 _pad0。球＝(0,0)＝補正が厳密0）
	vbb: vec4u,        // 視野 bbox（e7整数・線幅マージン込み）
	flags: vec4u,      // has_pivot, use_vbb, pivot_w, fidstyle_w(0=無効)
	depthP: vec4f,     // logCoef, fogFar, elevScale, hasElev
	elevBounds: vec4f,
	elevP: vec4f,      // edgeFade, cos4φ0, sin4φ0, ell(1=楕円体)＝予備3枠に dβ 錨の残りとゲート（球＝0,0,0）
	meshQ: vec4f,      // 案A: 地形メッシュ窓（xy=原点・zw=span deg）＝ドレープ標高の量子化先
	meshP: vec4f,      // 案A: (格子の頂点数 G, near.x, near.y, skipE7)。G=0＝量子化オフ。yz＝地形適応細分の近傍窓（deg 半幅・0=集中なし）・w＝メイン描画が飛ばす長辺の下限スパン（e7・0=飛ばさない）（⚠GF スロットは 512B へ拡張済み）
	atlas: vec4f,      // 地面アトラスへの焼き込み（窓座標モード）：xy＝原点−窓南西隅(deg)・zw＝1/窓幅（gl/gint u_atlas と対・packGF 72-75）
	atlasQ: vec4f,     // x＝窓座標モード(1)。塗り扇だけ＝球面投影・地平クランプ・ドレープ無し（地形には FS の標本化で乗る・packGF 76-79）
	gfRsv: array<vec4f, 12>,   // float 80〜127＝断面（#111 段 3）の派生だけが clipPl/clipP/ray… として宣言し直す欄（GINT_CLIP_FIELDS）。素の GF は読まない
	farA: vec4f,       // 遠方の要（塗り扇の画面カリング・gint/utility.js farPivotParams）：NDC の東(xy)・北(zw)（packGF 128-131）
	farQ: vec4f,       // (経度差の重み, 緯度差の重み, 有効(1), 距離 K)＝z=0 は無効＝従来の bbox 中心・z=2＝単一要を farA.xy（NDC）へ（packGF 132-135）
	farBig: vec4u,     // xy＝要を遠方へ置く feature の幅/高さ下限（e7）・z＝辺→塗り扇の鍵の表（compTex）の幅（0＝表なし＝鍵は fid）（packGF 136-139）
};
@group(0) @binding(0) var<uniform> F: GF;
struct Styles { style: array<vec4f, 256>, dash: array<vec4f, 256> };   // dash は xy のみ使用（uniform 配列は 16B stride）
@group(0) @binding(1) var<uniform> S: Styles;
struct GP {
	a: vec4f,      // lineWidth(device px), widthAdd, ptRadius(device px), hidden(0/1)（点ロールでは w＝dpr）
	b: vec4i,      // activeId, pass(0=clean/1=highlight), 表の line-width の倍率（f32 のビット＝dpr・0＝1）, 0
	color: vec4f,  // fill/mask 色（cover 用）
};
@group(1) @binding(0) var<uniform> P: GP;
`,Hd=`
${Wd}
@group(2) @binding(0) var arcTex: texture_2d_array<u32>;
@group(2) @binding(1) var metaTex: texture_2d_array<u32>;
@group(3) @binding(0) var pivotTex: texture_2d<u32>;
@group(3) @binding(1) var fidTex: texture_2d<u32>;
@group(3) @binding(4) var compTex: texture_2d<u32>;   // ポリゴン辺→塗り扇の鍵（R32UI・多片地物の層だけ・bake comp）
@group(3) @binding(2) var elevTex: texture_2d<f32>;
@group(3) @binding(3) var elevSamp: sampler;
// group(2) の読み＝層ごと TEX_LAYER_H 行の 2D 配列（gint.js texArrU32 と対・分割送り＝1 枚 268 MB の壁を外す）。
// 線形添字 → (x, y, layer)。storage 経路は toStorageWGSL がこの 2 関数の本体だけを添字 1 回に書き換える
const TEX_LAYER_H: i32 = 4096;
fn arcAt(idx: u32) -> vec2u {
	let r = i32(idx) / F.texw.x;
	return textureLoad(arcTex, vec2i(i32(idx) % F.texw.x, r % TEX_LAYER_H), r / TEX_LAYER_H, 0).rg;
}
fn metaAt(edgeId: i32) -> vec4u {
	let r = edgeId / F.texw.y;
	return textureLoad(metaTex, vec2i(edgeId % F.texw.y, r % TEX_LAYER_H), r / TEX_LAYER_H, 0);
}
const D2R: f32 = 0.017453292519943295;
// 標高（renderer と同式＝基図の線/塗りと同じドレープ＝重ねてズレない）
fn elevAt(ll: vec2f) -> f32 {
	if (F.depthP.w < 0.5) { return 0.0; }
	let uv = (ll - F.elevBounds.xy) / F.elevBounds.zw;
	if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { return 0.0; }
	var fade = 1.0;
	if (F.elevP.x > 0.0) {
		let w = vec2f(F.elevP.x) / F.elevBounds.zw;
		fade = min(smoothstep(0.0, w.x, min(uv.x, 1.0 - uv.x)), smoothstep(0.0, w.y, min(uv.y, 1.0 - uv.y)));
	}
	return textureSampleLevel(elevTex, elevSamp, uv, 0.0).r * fade;
}
// 案A（gl/gint/programs.js elevQAt と 1:1）: 描画メッシュと同じ折れ線面へ量子化
fn elevQAt(ll: vec2f) -> f32 {
	let G = F.meshP.x;
	if (G < 1.5) { return elevAt(ll); }
	let g = (ll - F.meshQ.xy) / F.meshQ.zw;
	if (g.x < 0.0 || g.x > 1.0 || g.y < 0.0 || g.y > 1.0) { return elevAt(ll); }
	let N = G - 1.0;
	let gc = min(g * N, vec2f(N - 1e-4));
	let gi = floor(gc);
	let gf = gc - gi;
	let st = F.meshQ.zw / N;
	let b0 = F.meshQ.xy + gi * st;
	let h00 = elevAt(b0);
	let h10 = elevAt(b0 + vec2f(st.x, 0.0));
	let h01 = elevAt(b0 + vec2f(0.0, st.y));
	let h11 = elevAt(b0 + st);
	if (gf.x + gf.y < 1.0) { return h00 + gf.x * (h10 - h00) + gf.y * (h01 - h00); }
	return h11 + (1.0 - gf.x) * (h01 - h11) + (1.0 - gf.y) * (h10 - h11);
}
// GPU sin の微小角誤差回避（テイラー切替＝GLSL 版と同一）
fn sinP(x: f32) -> f32 {
	let x2 = x * x;
	return select(sin(x), x * (1.0 - x2 * (1.0 / 6.0) * (1.0 - x2 * (1.0 / 20.0))), abs(x) < 0.1);
}
fn cosP(x: f32) -> f32 { let s = sinP(0.5 * x); return 1.0 - 2.0 * s * s; }
// 楕円体 dβ（GLSL gint 版と同式・球＝ellT2/elevP.yz=0 で補正が厳密0。F.trig は β の三角）
fn dBeta(dp: f32) -> f32 {
	if (F.elevP.w < 0.5) { return dp; }   // 球＝恒等を早期return＝補正の三角関数を毎頂点払わない
	let sd = sinP(dp); let cd = cosP(dp); let s2d = sinP(2.0 * dp); let c2d = cosP(2.0 * dp);
	return dp - 2.0 * 0.0016792203863837047    * (F.ellT2.x * cd  - F.ellT2.y * sd)  * sd
	          + 2.0 * 0.0000014098905530233192 * (F.elevP.y * c2d - F.elevP.z * s2d) * s2d;
}
// 原点相対 RTE：頂点3D − 原点3D を桁落ちなしで直接作る（cos(θ)-1=-2sin²(θ/2)）
// dlat は dBeta で β差分へ（球では恒等）＝以降は純粋な球面幾何（β単位球）
fn deltaToRel(dlonDeg: f32, dlatDeg: f32) -> vec3f {
	let da = dlonDeg * D2R; let db = dBeta(dlatDeg * D2R);
	let sda = sinP(da); let sdb = sinP(db);
	let sha = sinP(da * 0.5); let shb = sinP(db * 0.5);
	let cdaM1 = -2.0 * sha * sha; let cdbM1 = -2.0 * shb * shb;
	let cda = 1.0 + cdaM1; let cdb = 1.0 + cdbM1;
	let ccM1 = cdaM1 + cdbM1 + cdaM1 * cdbM1;
	let cLon = F.trig.x; let sLon = F.trig.y; let cLat = F.trig.z; let sLat = F.trig.w;
	let rx = cLat * cLon * ccM1 - cLat * sLon * cdb * sda - sLat * cLon * sdb * cda + sLat * sLon * sdb * sda;
	let ry = sLat * cdbM1 + cLat * sdb;
	let rz = cLat * sLon * ccM1 + cLat * cLon * cdb * sda - sLat * sLon * sdb * cda - sLat * cLon * sdb * sda;
	return vec3f(rx, ry, rz);
}
fn compact16(m0: u32) -> u32 {
	var m = m0 & 0x55555555u;
	m = (m | (m >> 1u)) & 0x33333333u;
	m = (m | (m >> 2u)) & 0x0F0F0F0Fu;
	m = (m | (m >> 4u)) & 0x00FF00FFu;
	m = (m | (m >> 8u)) & 0x0000FFFFu;
	return m;
}
// 経度Δ（1e-7°単位・符号付き最短）。360e7 周期を uint のまま畳む＝exact（float 化の格子化を避ける）
fn dlonE7(a: u32, b: u32) -> f32 {
	var d = max(a, b) - min(a, b);
	var sg = select(-1.0, 1.0, a >= b);
	if (d > 1800000000u) { d = 3600000000u - d; sg = -sg; }
	return f32(d) * sg;
}
// gint 整数 → 原点相対 delta (deg)
fn decodeDLL(idx: u32) -> vec2f {
	let px = arcAt(idx);
	let lo = px.r; let hi = px.g;
	let lo_c = select(lo & 0xFFFFFFC0u, lo, (hi >> 31u) != 0u);
	let hi_c = hi & 0x7FFFFFFFu;
	let ix = (compact16(hi_c) << 16u) | compact16(lo_c);
	let iy = (compact16(hi_c >> 1u) << 16u) | compact16(lo_c >> 1u);
	return vec2f(dlonE7(ix, F.centers.x) * 1e-7, f32(i32(iy - F.centers.y)) * 1e-7);
}
fn decodeRel(idx: u32) -> vec3f {
	let dLL = decodeDLL(idx);
	return deltaToRel(dLL.x, dLL.y);
}
// 縫い目上の頂点か（ix が ±180 ちょうど）＝切断の痕。両端が縫い目上の辺は線パスで描かない（GL onSeam と同じ・9/15）
fn onSeam(idx: u32) -> bool {
	let px = arcAt(idx);
	let lo = px.r; let hi = px.g;
	let lo_c = select(lo & 0xFFFFFFC0u, lo, (hi >> 31u) != 0u);
	let ix = (compact16(hi & 0x7FFFFFFFu) << 16u) | compact16(lo_c);
	return ix == 0u || ix == 3600000000u;
}
struct Proj { xy: vec2f, zr: f32, w: f32 };
// gint 整数 → screen px（zr>0 手前半球）
fn fetchProject(idx: u32) -> Proj {
	let rel = decodeRel(idx);
	let zr = F.originZr + dot(rel, F.eye);
	let clip = F.clipT + F.mvp * vec4f(rel, 0.0);
	if (clip.w <= 0.0) { return Proj(F.viewport * 0.5, -1.0, clip.w); }
	let ndc = clip.xy / clip.w;
	return Proj(vec2f((ndc.x * 0.5 + 0.5) * F.viewport.x, (1.0 - (ndc.y * 0.5 + 0.5)) * F.viewport.y), zr, clip.w);
}
// 深度統合用：標高ドレープ込み投影（elevScale=0 なら fetchProject と同一）。
// drapeRelW（rel＋経緯度 → 標高変位後の relW）と projectRel（rel/relW → screen px）に分けてある＝地形適応細分の
// サブ端点（大円上の内挿点＝idx を持たない）も同じ式で乗せる（GL programs.js と 1:1・2026-09-21）。
fn drapeRelW(rel: vec3f, dLL: vec2f) -> vec3f {
	var relW = rel;
	if (F.depthP.z > 0.0 && F.depthP.w > 0.5) {
		var dir = F.originPt + rel;
		let df = 1.0 - smoothstep(F.depthP.y * 0.8, F.depthP.y * 2.0, distance(F.eye, dir));
		let ll = F.origin + dLL;
		let h = elevQAt(ll) * F.depthP.z * df;   // 案A
		if (F.elevP.w > 0.5) {   // 楕円体＝測地法線で変位（renderer liftDir と同式＝基図の線と同じ高さ）
			let p = ll.y * D2R; let l = ll.x * D2R; let cp = cos(p);
			dir = vec3f(cp * cos(l), sin(p) * 1.0033640898209764, cp * sin(l));
		}
		relW = rel + h * dir;
	}
	return relW;
}
fn projectRel(rel: vec3f, relW: vec3f) -> Proj {
	let zr = F.originZr + dot(rel, F.eye);
	let clip = F.clipT + F.mvp * vec4f(relW, 0.0);
	if (clip.w <= 0.0) { return Proj(F.viewport * 0.5, -1.0, clip.w); }
	let ndc = clip.xy / clip.w;
	return Proj(vec2f((ndc.x * 0.5 + 0.5) * F.viewport.x, (1.0 - (ndc.y * 0.5 + 0.5)) * F.viewport.y), zr, clip.w);
}
fn projectDrape(idx: u32) -> Proj {
	let dLL = decodeDLL(idx);
	let rel = deltaToRel(dLL.x, dLL.y);
	return projectRel(rel, drapeRelW(rel, dLL));
}
// ── 地形適応細分（3D ドレープの地形貫きの根治・2026-09-21・GL programs.js subRange/slerpRel と 1:1）──
// 線 VS を辺×N インスタンスで起動し、辺を N 個までのサブ区間に割って各サブ端点を地形メッシュ面へ乗せる。
// N は draw の firstInstance 上位16bit（instance_index=firstInstance+i）で運ぶ＝UBO を run ごとに書き換えない。
// 区間長の目安＝メッシュ1セル・近傍窓 meshP.yz の内側に集中（外側 1/8）・窓境界 1/32 倍数・窓内は辺の 2 進格子（入れ子＝滑らない）。
fn pow2ceil(x: i32) -> i32 { var p = 1; while (p < x) { p = p << 1u; } return p; }
fn slerpRel(ra: vec3f, rb: vec3f, t: f32) -> vec3f {
	let c = distance(ra, rb);
	if (c < 1e-9) { return ra; }
	let w = 2.0 * asin(min(0.5 * c, 1.0));
	let sw = sinP(w);
	let ka = sinP((1.0 - t) * w) / sw; let kb = sinP(t * w) / sw;
	let ko = 2.0 * sinP(0.5 * t * w) * sinP(0.5 * (1.0 - t) * w) / cosP(0.5 * w);   // ka+kb−1（相殺なし）
	return ka * ra + kb * rb + ko * F.originPt;
}
struct SubR { ok: bool, ts: f32, te: f32 };
fn subRange(dA: vec2f, dB: vec2f, s: i32, N: i32) -> SubR {
	var r = SubR(s == 0, 0.0, 1.0);
	if (N <= 1 || F.meshP.x < 1.5 || !(F.depthP.z > 0.0 && F.depthP.w > 0.5)) { return r; }
	let cell = F.meshQ.zw / (F.meshP.x - 1.0);
	let d = dB - dA;
	var t0 = 0.0; var t1 = 1.0;
	if (F.meshP.y > 0.0) {
		let near = F.meshP.yz;
		for (var i = 0; i < 2; i++) {
			var p = -d[i]; var q = dA[i] + near[i];
			if (p == 0.0) { if (q < 0.0) { t0 = 1.0; t1 = 0.0; } } else { let rr = q / p; if (p < 0.0) { t0 = max(t0, rr); } else { t1 = min(t1, rr); } }
			p = d[i]; q = near[i] - dA[i];
			if (p == 0.0) { if (q < 0.0) { t0 = 1.0; t1 = 0.0; } } else { let rr = q / p; if (p < 0.0) { t0 = max(t0, rr); } else { t1 = min(t1, rr); } }
		}
		if (t0 > t1) { t0 = 0.0; t1 = 0.0; } else { t0 = floor(t0 * 32.0) / 32.0; t1 = ceil(t1 * 32.0) / 32.0; }
	}
	let pre = select(0, 1, t0 > 0.0); let post = select(0, 1, t1 < 1.0);
	if (N < pre + post + 1) { return r; }
	var nIn = 0;   // 窓内＝辺自身のパラメータの 2 進格子（GL と同じ＝窓が動いても境界は同じ格子＝完全な入れ子）
	if (t1 > t0) {
		let cAll = max(abs(d.x) / cell.x, abs(d.y) / cell.y);
		var Ln = 0; while (f32(1 << u32(Ln)) < cAll && Ln < 12) { Ln++; }
		var Lc = 0; while (f32(1 << u32(Lc + 1)) * (t1 - t0) <= f32(N - pre - post) && Lc < 12) { Lc++; }
		let L = min(Ln, Lc);
		if (L >= 5) { nIn = i32((t1 - t0) * f32(1 << u32(L)) + 0.5); }
		else { nIn = min(pow2ceil(i32(ceil(min(cAll * (t1 - t0), 4096.0)))), N - pre - post); }
		nIn = max(nIn, 1);
	}
	let rem = N - nIn; var nPre = 0; var nPost = 0;
	if (pre == 1) { let c = max(abs(d.x) * t0 / cell.x, abs(d.y) * t0 / cell.y) * 0.125; nPre = clamp(pow2ceil(i32(ceil(min(c, 4096.0)))), 1, select(rem, rem / 2, post == 1)); }
	if (post == 1) { let c = max(abs(d.x) * (1.0 - t1) / cell.x, abs(d.y) * (1.0 - t1) / cell.y) * 0.125; nPost = clamp(pow2ceil(i32(ceil(min(c, 4096.0)))), 1, rem - nPre); }
	let n = nPre + nIn + nPost;
	if (s >= n) { r.ok = false; return r; }
	r.ok = true;
	if (s < nPre) { r.ts = t0 * f32(s) / f32(nPre); r.te = t0 * f32(s + 1) / f32(nPre); }
	else if (s < nPre + nIn) { let k = s - nPre; r.ts = t0 + (t1 - t0) * f32(k) / f32(nIn); r.te = t0 + (t1 - t0) * f32(k + 1) / f32(nIn); }
	else { let k = s - nPre - nIn; r.ts = t1 + (1.0 - t1) * f32(k) / f32(nPost); r.te = t1 + (1.0 - t1) * f32(k + 1) / f32(nPost); }
	return r;
}
// stencil 用：クリップ座標のまま（部分表示でも巻き数が壊れない）。z は GL[-w,w]→WebGPU[0,w] へ等価写像
// 裏半球の頂点を地平円へ射影クランプ（GL horizonClamp・wgsl.js OVERLAY vsStencil p0.z と同式）＝塗り扇の端点専用。
// 裏の面は円周上に縮退（巻き数 0）・跨ぎ面は可視部だけを囲む＝球を透かしたゴースト/±1 相殺の根治（2026-09-15）。
fn horizonClamp(relW: vec3f) -> vec3f {
	// 可視判定は RTE 形（F.originZr＋dot(rel,eye)）＝絶対座標の内積は高ズームで相殺し可視頂点が地平円へ飛ぶ（GL 版と同じ根治 9/15）
	if (F.originZr + dot(relW, F.eye) >= 0.0) { return relW; }
	let Pt = F.originPt + relW;
	let e2 = dot(F.eye, F.eye);
	let Pp = Pt - F.eye * (dot(Pt, F.eye) / e2);
	let lp = length(Pp);
	var t = normalize(vec3f(-F.eye.z, 0.0, F.eye.x));
	if (lp > 1e-6) { t = Pp / lp; }
	return F.eye / e2 + sqrt(max(1.0 - 1.0 / e2, 0.0)) * t - F.originPt;
}
fn atlasClip(dlon: f32, dlat: f32) -> vec4f {   // 窓座標モード＝原点相対 dLL(deg) を経緯度整列の窓へ線形写像（ATLAS_FILL_WGSL と同式）
	let p = (F.atlas.xy + vec2f(dlon, dlat)) * F.atlas.zw;
	return vec4f(p * 2.0 - 1.0, 0.5, 1.0);
}
fn fetchClip(idx: u32) -> vec4f {
	let c = F.clipT + F.mvp * vec4f(horizonClamp(decodeRel(idx)), 0.0);
	return vec4f(c.xy, (c.z + c.w) * 0.5, c.w);
}
// 塗り扇(stencil/idfill)を地形にドレープ＝projectDrape と同じ標高変位のクリップ座標版。elevScale=0(真俯瞰)なら fetchClip と同一
//（既存挙動を壊さない）。町丁目 overlay の面ドレープ(wgsl.js OVERLAY_WGSL vsStencil・2026-08-13)を gint 塗り扇へ写す＝
// 汚い土砂ポリゴン(自己交差/重なり)も winding で斜面に貼る。扇の pivot は非ドレープでよい（winding は screen で pivot 不変）。
fn fetchClipDrape(idx: u32) -> vec4f {
	let dLL = decodeDLL(idx);
	if (F.atlasQ.x > 0.5) { return atlasClip(dLL.x, dLL.y); }   // 窓座標モード
	let rel = deltaToRel(dLL.x, dLL.y);
	var relW = rel;
	if (F.depthP.z > 0.0 && F.depthP.w > 0.5) {
		var dir = F.originPt + rel;
		let df = 1.0 - smoothstep(F.depthP.y * 0.8, F.depthP.y * 2.0, distance(F.eye, dir));
		let ll = F.origin + dLL;
		let h = elevQAt(ll) * F.depthP.z * df;   // 案A
		if (F.elevP.w > 0.5) { let p = ll.y * D2R; let l = ll.x * D2R; let cp = cos(p); dir = vec3f(cp * cos(l), sin(p) * 1.0033640898209764, cp * sin(l)); }
		relW = rel + h * dir;
	}
	let c = F.clipT + F.mvp * vec4f(horizonClamp(relW), 0.0);
	return vec4f(c.xy, (c.z + c.w) * 0.5, c.w);
}
fn toNDC(p: vec2f) -> vec4f {
	return vec4f(2.0 * p.x / F.viewport.x - 1.0, 1.0 - 2.0 * p.y / F.viewport.y, 0.0, 1.0);
}
fn fetchEdgeMeta(edgeId: i32) -> vec4u {
	return metaAt(edgeId);
}
// gint 整数 (ix, iy)（decodeDLL と同じ展開・整数のまま）と辺スパン（e7・経度は 360e7 周期の最短側）＝bake の細分バケット分類と厳密同値
fn decodeIXY(idx: u32) -> vec2u {
	let px = arcAt(idx);
	let lo = px.r; let hi = px.g;
	let loC = select(lo & 0xFFFFFFC0u, lo, (hi >> 31u) != 0u);
	let hiC = hi & 0x7FFFFFFFu;
	return vec2u((compact16(hiC) << 16u) | compact16(loC), (compact16(hiC >> 1u) << 16u) | compact16(loC >> 1u));
}
fn spanE7(a: u32, b: u32) -> u32 {
	let A = decodeIXY(a); let B = decodeIXY(b);
	var dx = max(A.x, B.x) - min(A.x, B.x); if (dx > 1800000000u) { dx = 3600000000u - dx; }
	let dy = max(A.y, B.y) - min(A.y, B.y);
	return max(dx, dy);
}
// 頂点の VW rank（terminal=63 常時保持、他は低6bit）
fn fetchRank(idx: u32) -> u32 {
	let px = arcAt(idx);
	return select(px.r & 0x3Fu, 63u, (px.g >> 31u) != 0u);
}
fn fetchFidBbox(fid: u32) -> vec4u {
	return textureLoad(pivotTex, vec2i(i32(fid) % i32(F.flags.z), i32(fid) / i32(F.flags.z)), 0);
}
// 塗り扇の鍵（GL fanKey と同式）：表が無ければ fid・あれば fid か構成ポリゴンの行（pivot の fid の後ろ）＝要と裏側カリングをポリゴン単位に。
// 世界規模の気候区分（アジアと南米が 1 地物）を地物 bbox で見ると半球級＝裏側の片も描かれ、地平円へ潰れた環が画面を一周して海まで塗った（2026-10-17）
fn fanKey(edgeId: i32, fid: u32) -> u32 {
	if (F.farBig.z == 0u) { return fid; }
	return textureLoad(compTex, vec2i(edgeId % i32(F.farBig.z), edgeId / i32(F.farBig.z)), 0).r;
}
// feature 単位 GPU bbox カリング
// 球面キャップの可視判定（GL capVisible と同式）：bbox を囲む小円 (C, rad) が可視キャップ（Ê, hor）と交わらなければ
// 完全に裏＝捨てる。rad＝矩形内の最遠点（緯線上は角・経線上は Δλ>90° のくぼみを解析的に）＋3.5° の余裕。
// 経度スパン ≥180° の免除は外した（GL と同じ・2026-10-17）：全幅の bbox でも rad が中心の対蹠経線まで伸びる＝保守的に正しい。免除は南極の EF 等を裏側でも描き、環が地平円を一周して画面全体を塗った
fn capVisible(bb: vec4u) -> bool {
	let cx = (bb.x + (bb.z - bb.x) / 2u) % 3600000000u; let cy = bb.y + (bb.w - bb.y) / 2u;   // 周期対応 bbox＝中心を [0,360e7) へ
	let latC = (F.origin.y + f32(i32(cy - F.centers.y)) * 1e-7) * D2R;
	let lat0 = (F.origin.y + f32(i32(bb.y - F.centers.y)) * 1e-7) * D2R;
	let lat1 = (F.origin.y + f32(i32(bb.w - F.centers.y)) * 1e-7) * D2R;
	let dl = min(f32(bb.z - bb.x) * 0.5e-7, 180.0) * D2R;
	let A = sin(latC); let B = cos(latC) * cos(dl);
	var cr = min(A * sin(lat0) + B * cos(lat0), A * sin(lat1) + B * cos(lat1));
	if (B < 0.0) {
		var phiT = atan2(A, B);
		phiT += select(3.141592653589793, -3.141592653589793, phiT > 0.0);
		if (phiT >= lat0 && phiT <= lat1) { cr = -sqrt(A * A + B * B); }
	}
	cr = clamp(cr, -1.0, 1.0);
	let sr = sqrt(1.0 - cr * cr);
	let crm = cr * 0.998135 - sr * 0.061049;
	let srm = sqrt(max(1.0 - crm * crm, 0.0));
	let el = length(F.eye); let ch = min(1.0, 1.0 / el); let sh = sqrt(max(1.0 - ch * ch, 0.0));
	if (crm <= -ch) { return true; }   // rad'+hor ≥ 180°＝キャップは必ず交わる（GL と同じ・閾値 cos(hor+rad') は和が 180° を超えると裏と誤判定＝縫い目に頂点を持つ環が消えた 2026-10-17）
	let C = normalize(F.originPt + deltaToRel(dlonE7(cx, F.centers.x) * 1e-7, f32(i32(cy - F.centers.y)) * 1e-7));
	return dot(C, F.eye) / el > ch * crm - sh * srm;
}
fn bboxVisible(fid: u32) -> bool {
	if (F.flags.x == 0u) { return true; }   // bbox テクスチャ無し（境界メタ＝fid 混成ループ）＝カリング不可
	let bb = fetchFidBbox(fid);
	if (F.flags.y != 0u) {   // 縫い目跨ぎ（x>360e7）＝東片 [0, bb.z−360e7] と西片 [bb.x, 360e7] の 2 区間（GL と同じ）
		if (bb.w < F.vbb.y || bb.y > F.vbb.w) { return false; }
		let xi = select(!(bb.z < F.vbb.x || bb.x > F.vbb.z), (F.vbb.x <= bb.z - 3600000000u || F.vbb.z >= bb.x), bb.z > 3600000000u);
		if (!xi) { return false; }
	}
	if (F.atlasQ.x > 0.5) { return true; }   // 窓座標モード＝vbb（窓 bbox）だけで刈る・地平キャップは無い
	return capVisible(bb);
}
// ── 窓座標モード（地面アトラスへの焼き込み）の塗り扇の頂点（GL programs.ts atlasFanVertex と 1:1）──
// 頂点ごとの最短周回では原点の対蹠経線（origin±180°）を跨ぐ環が窓の両端に割れ、割れ目の辺（幅 360°）と扇の閉じ残しが緯線帯として
// 窓を横切った（チルトの「世界の地形」でケッペンの帯・2026-10-17）。環（鍵＝構成ポリゴン）の bbox 中心の周りで連続になるよう ±360° ずらし、
// 原点±180° を跨ぐ環は反対側の写し（±360°）をインスタンス 1 で描く。ずらす量は整数（e7）で決め、位置は従来の dlonE7＋360 の整数倍
fn dlonE7i(a: u32, b: u32) -> i32 {
	var d = max(a, b) - min(a, b); var neg = a < b;
	if (d > 1800000000u) { d = 3600000000u - d; neg = !neg; }
	return select(i32(d), -i32(d), neg);
}
fn keyLonSpan(key: u32) -> vec2i {   // x＝鍵の bbox 中心の原点相対経度（e7）・y＝半幅（e7）。bbox 無し＝(0,0)
	if (F.flags.x == 0u) { return vec2i(0, 0); }
	let bb = fetchFidBbox(key);
	let cx = (bb.x + (bb.z - bb.x) / 2u) % 3600000000u;
	return vec2i(dlonE7i(cx, F.centers.x), i32((bb.z - bb.x) / 2u));
}
fn atlasCopyShift(cs: vec2i) -> f32 {   // 写し（インスタンス 1）のずらし量（deg）。0＝写し不要
	if (f32(cs.x) + f32(cs.y) > 1.8e9) { return -360.0; }
	if (f32(cs.x) - f32(cs.y) < -1.8e9) { return 360.0; }
	return 0.0;
}
fn atlasFanVertex(idx: u32, cs: vec2i, shift: f32) -> vec4f {
	let v = decodeIXY(idx);
	let dx = dlonE7i(v.x, F.centers.x);
	var k = 0.0;
	if (F.flags.x != 0u) { let diff = f32(dx) - f32(cs.x); if (diff > 1.8e9) { k = -1.0; } else if (diff < -1.8e9) { k = 1.0; } }
	return atlasClip(f32(dx) * 1e-7 + 360.0 * k + shift, f32(i32(v.y - F.centers.y)) * 1e-7);
}
// stencil 塗りの扇要（feature bbox 中心）＝TBDR パラメータバッファ対策。無し＝クリップ原点（z01写像済み）
fn pivotClip(fid: u32) -> vec4f {
	if (F.flags.x == 0u) {   // 単一要（境界メタ）＝クリップ原点（z は WebGPU [0,w] の中央）か遠方の 1 点（farQ.z=2・GL と同じ）
		if (F.farQ.z > 1.5) { return vec4f(F.farA.xy, 0.5, 1.0); }
		return vec4f(0.0, 0.0, 0.5, 1.0);
	}
	let bb = fetchFidBbox(fid);
	if (bb.z - bb.x >= 1800000000u) { return vec4f(0.0, 0.0, 0.5, 1.0); }   // 経度全幅＝中心が裏側＝遠クリップの円盤→クリップ原点（GL と同じ・9/15）
	// 視野より大きい feature＝要を遠方へ（画面外の辺の三角形を画面外に収める＝GPU が捨てる・GL pivotClip と同式）。
	// 張り出し最小の側へ帯が伸びるよう、要はその反対側の遠方。縫い目跨ぎ（x>360e7）は従来どおり
	if (F.farQ.z > 0.5 && F.flags.y != 0u && bb.z <= 3600000000u && (bb.z - bb.x > F.farBig.x || bb.w - bb.y > F.farBig.y)) {
		let oL = (f32(F.vbb.x) - f32(bb.x)) * F.farQ.x; let oR = (f32(bb.z) - f32(F.vbb.z)) * F.farQ.x;
		let oB = (f32(F.vbb.y) - f32(bb.y)) * F.farQ.y; let oT = (f32(bb.w) - f32(F.vbb.w)) * F.farQ.y;
		var d = F.farA.xy; var m = oL;   // 西が最小＝帯は西へ・要は東の遠方
		if (oR < m) { m = oR; d = -F.farA.xy; }
		if (oB < m) { m = oB; d = F.farA.zw; }
		if (oT < m) { d = -F.farA.zw; }
		return vec4f(d * F.farQ.w, 0.5, 1.0);
	}
	let cx = (bb.x + (bb.z - bb.x) / 2u) % 3600000000u; let cy = bb.y + (bb.w - bb.y) / 2u;   // 周期対応 bbox＝中心を [0,360e7) へ
	let dlon = dlonE7(cx, F.centers.x) * 1e-7;
	let dlat = f32(i32(cy - F.centers.y)) * 1e-7;
	if (F.atlasQ.x > 0.5) { return atlasClip(dlon, dlat); }   // 窓座標モード
	let c = F.clipT + F.mvp * vec4f(deltaToRel(dlon, dlat), 0.0);
	return vec4f(c.xy, (c.z + c.w) * 0.5, c.w);
}
// GPU Dynamic LOD（gap無し）：A が閾値未満は捨て、B は「次に閾値を満たす頂点」まで前方スナップ
struct Snap { keep: bool, a: u32, b: u32 };
fn lodSnap(a: u32, b0: u32, edgeId: i32) -> Snap {
	if (f32(fetchRank(a)) < F.lodRank) { return Snap(false, a, b0); }
	var b = b0;
	for (var k = 1; k < 4096; k++) {
		if (f32(fetchRank(b)) >= F.lodRank) { break; }
		let m = fetchEdgeMeta(edgeId + k);
		if (m.r != b) { break; }
		b = m.g;
	}
	return Snap(true, a, b);
}
fn fmod(x: f32, y: f32) -> f32 { return x - y * floor(x / y); }   // GLSL mod（floor型）
const DEGEN: vec4f = vec4f(2.0, 0.0, 0.5, 1.0);   // 画面外へ捨てる縮退頂点
`,cs=`
${Hd}
struct LineOut {
	@builtin(position) pos: vec4f,
	@location(0) color: vec4f,
	@location(1) zr: f32,
	@location(2) dist: f32,
	@location(3) @interpolate(flat) halfw: f32,
	@location(4) @interpolate(flat) dash: vec2f,
	@location(5) @interpolate(flat) distBase: f32,
	@location(6) frag: vec2f,
	@location(7) @interpolate(flat) ea: vec2f,
	@location(8) @interpolate(flat) eb: vec2f,
};
@vertex fn vsRender(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> LineOut {
	var o: LineOut;
	o.pos = DEGEN;
	var edgeId = i32(vi) / 4;   // index の 4 頂点/辺（perf plan P3・2026-09-27）＝drawIndexed の baseVertex に est×4 が乗る。旧 6 頂点の draw は quad6WGSL（?quad4=0）
	let sub = i32(vi) % 4;
	let subN = i32(ii >> 16u); let subS = i32(ii & 0xFFFFu);   // 地形適応細分：N（firstInstance 上位16bit）と区間番号 s
	var em = fetchEdgeMeta(edgeId);
	let dupRow = (em.b & 128u) != 0u;   // 複製行（長辺の細分用・メタ末尾）＝元の辺へ引き直す（歩行・破線位相は元の辺）
	if (dupRow) { edgeId = i32(em.b >> 8u); em = fetchEdgeMeta(edgeId); }
	let featId = i32(em.a);
	// feature bbox カリング（ポリゴン辺のみ＝styleId 0）
	if ((em.b & 255u) == 0u && !bboxVisible(em.a)) { return o; }
	// 地形適応細分：メイン描画（clean）は skip 下限以上の長辺を飛ばす＝同じ辺の複製行がインスタンス描画で細分する（整数スパン＝bake と厳密一致）
	let skipE7 = u32(F.meshP.w);
	if (!dupRow && P.b.y == 0 && skipE7 > 0u && spanE7(em.r, em.g) >= skipE7) { return o; }
	let sn = lodSnap(em.r, em.g, edgeId);
	if (!sn.keep) { return o; }
	if ((em.b & 255u) == 0u && onSeam(sn.a) && onSeam(sn.b)) { return o; }   // 切断の縦線（縫い目辺）は描かない
	if (P.b.y == 0 && featId == P.b.x) { return o; }   // clean パス＝アクティブ除外
	if (P.b.y == 1 && featId != P.b.x) { return o; }   // highlight パス＝アクティブのみ
	// per-fid スタイル（paint 時のみ）：visibility=filter・width=0=非表示・線色上書き
	var lw = P.a.x;
	var fidColor = vec4f(0.0);
	var fidDash = vec2f(0.0);   // 表の第 4 語（線の地物）＝[線, 間] 1/8 CSS px の u16×2（MapLibre の line-dasharray・GL programs.js と対・2026-09-26）
	if (F.flags.w != 0u) {
		let rec = textureLoad(fidTex, vec2i(i32(em.a) % i32(F.flags.w), i32(em.a) / i32(F.flags.w)), 0);
		if (rec.a != 0u) { fidDash = vec2f(f32(rec.a >> 16u), f32(rec.a & 0xFFFFu)) * 0.125 * select(1.0, bitcast<f32>(P.b.z), P.b.z != 0); }
		if ((rec.b & 1u) == 0u) { return o; }
		let w8 = (rec.b >> 24u) | (((rec.b >> 16u) & 255u) << 8u);   // 線幅 u16（1/8px・下位は bit 24〜・上位は bit 16〜＝2026-10-22 から）
		if (w8 == 0u) { return o; }
		lw = f32(w8) * 0.125 * select(1.0, bitcast<f32>(P.b.z), P.b.z != 0) + P.a.y;   // 表は 1/8 CSS px → device px（×dpr・GL の u_fid_wscale と対・U1）
		let lc = rec.g;
		if ((lc & 255u) != 0u) {
			fidColor = vec4f(f32(lc >> 24u), f32((lc >> 16u) & 255u), f32((lc >> 8u) & 255u), f32(lc & 255u)) / 255.0;
		}
	}
	if (P.b.y == 1 && P.a.z > 0.0) { lw = P.a.z; }   // ホバー(hilite)＝指定全幅(device px・radius欄で運搬)を最優先＝per-fid幅/コロプレスに左右されず overlay 町丁目線と一致
	// クアッドは「辺の正準方向（a→b）」で tang/perp を共有（GL版 programs.js と同時修正 8/20）。
	// 旧＝各頂点が自端基準で dir を取り A/B で perp が反転＝ボウタイ（太線のねじれ・片側欠けの根治）
	let useA = sub < 2;   // 4 頂点＝0:A− 1:A+ 2:B+ 3:B−（index [0,1,2,0,2,3]＝旧 6 列 (A−)(A+)(B+)(A−)(B+)(B−) と同じ三角形・同じ向き）
	let side = select(-1.0, 1.0, sub == 1 || sub == 2);
	var pa3: Proj; var pb3: Proj;
	var subOff = 0.0;   // 破線位相の近似基底（このサブ区間より前の区間数）
	if (subN <= 1) {
		pa3 = projectDrape(sn.a);   // 従来経路（2D/地形なし）
		pb3 = projectDrape(sn.b);
	} else {                       // 地形適応細分：サブ区間 s の端点を大円上に内挿して面へ乗せる
		let dA = decodeDLL(sn.a); let dB = decodeDLL(sn.b);
		let sr = subRange(dA, dB, subS, subN);
		if (!sr.ok) { return o; }
		let rA = deltaToRel(dA.x, dA.y); let rB = deltaToRel(dB.x, dB.y);
		let r0 = slerpRel(rA, rB, sr.ts); let r1 = slerpRel(rA, rB, sr.te);
		pa3 = projectRel(r0, drapeRelW(r0, mix(dA, dB, sr.ts)));   // 標高は経緯度線形の t で標本（大円との差は ≤120m×(span/1°)²）
		pb3 = projectRel(r1, drapeRelW(r1, mix(dA, dB, sr.te)));
		subOff = f32(subS);
	}
	o.zr = select(pb3.zr, pa3.zr, useA);
	var axy = pa3.xy; var bxy = pb3.xy;
	if (pb3.zr < 0.0 && pa3.zr > 0.0) { bxy = pa3.xy + (pa3.zr / (pa3.zr - pb3.zr)) * (pb3.xy - pa3.xy); }
	if (pa3.zr < 0.0 && pb3.zr > 0.0) { axy = pb3.xy + (pb3.zr / (pb3.zr - pa3.zr)) * (pa3.xy - pb3.xy); }
	// 対数深度（renderer と同式・同係数の z01）。logCoef=0（深度オフ）は z=0
	let wS = select(pb3.w, pa3.w, useA);
	let zc = select(0.0, log1pG(max(wS, 1e-30)) * 1.4426950 * F.depthP.x * 0.5, F.depthP.x > 0.0);   // 1.0+w の桁落ちを避ける（GF の log1pG）
	let dir = bxy - axy;
	let len = length(dir);
	if (len < 1e-4) { let nd0 = toNDC(axy); o.pos = vec4f(nd0.xy, zc, 1.0); return o; }
	let tang = dir / len;
	let perp = vec2f(-tang.y, tang.x);
	let halfPx = lw * 0.5 + 1.0;   // AA余白込み（device px 一本＝GL の u_dpr=1 と同じ）
	let qpos = select(bxy, axy, useA) + side * halfPx * perp + select(halfPx, -halfPx, useA) * tang;
	let nd = toNDC(qpos);
	o.pos = vec4f(nd.xy, zc, 1.0);
	o.frag = qpos; o.ea = axy; o.eb = bxy;
	let styleIdx = i32(em.b & 0xFFu);
	let baseC = select(S.style[styleIdx], fidColor, fidColor.a > 0.0);
	// ホバー(pass1)＝P.color(hiliteColor)指定ならそれ（census=青）／未指定は黄（凍結デモの既定ハイライトを維持）
	o.color = select(baseC, select(vec4f(1.0, 0.9, 0.0, 1.0), P.color, P.color.a > 0.0), P.b.y == 1);
	o.dash = select(S.dash[styleIdx].xy, fidDash, fidDash.y > 0.0);
	o.distBase = f32(em.b >> 8u) * 0.017453292 + subOff * len;   // ＋サブ区間ぶん（等長近似＝破線位相を辺内で繋ぐ）
	o.dist = select(len, 0.0, useA);
	o.halfw = lw * 0.5;
	return o;
}
@fragment fn fsRender(in: LineOut) -> @location(0) vec4f {
	// fwidth は WGSL の uniformity 規則で分岐内から呼べない＝無条件で先に取る（discard は demote＝微分は健在）
	let aaD = max(fwidth(in.dist), 0.001);
	let pa = in.frag - in.ea; let ba = in.eb - in.ea;
	let t2 = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
	let dcap = length(pa - ba * t2);
	let aaW = max(fwidth(dcap), 1e-3);
	if (in.zr < -0.05) { discard; }
	if (in.color.a == 0.0) { discard; }
	// 地平線フェード窓＝カメラ高さ比例（GL版 FS_RENDER と同時修正 8/20：固定窓は高ズームで全面半透明化）
	// 下限 2e-4（≈1.3km）はカメラ高度がそれを割る近景で線を全面半透明にした（GL 版 FS_RENDER と同時修正 2026-11-05）
	let win = clamp((length(F.eye) - 1.0) * 0.5, 1e-8, 0.02);
	var alpha = in.color.a * smoothstep(-win * 0.5, win, in.zr);
	if (P.a.w > 0.5) {   // 隠線（尾根の向こう）＝淡い固定破線（CAD流）
		let t = fmod(in.distBase + in.dist, 10.0);
		alpha *= (1.0 - smoothstep(6.0 - aaD, 6.0 + aaD, t)) * 0.35;
	}
	if (in.dash.y > 0.0) {
		let d = in.distBase + in.dist;
		let period = in.dash.x + in.dash.y;
		let t = fmod(d, period);
		alpha *= 1.0 - smoothstep(in.dash.x - aaD, in.dash.x + aaD, t);
	}
	// カプセルSDF：両端が半円＝鋭角の繋ぎ目でもトゲが出ない
	alpha *= clamp((in.halfw - dcap) / aaW + 0.5, 0.0, 1.0);
	if (alpha < 0.004) { discard; }
	return vec4f(in.color.rgb, alpha);   // straight alpha（blend が SRC_ALPHA/1-SRC_ALPHA）
}
struct PickOut {
	@builtin(position) pos: vec4f,
	@location(0) color: vec4f,
	@location(1) zr: f32,
};
@vertex fn vsPickLine(@builtin(vertex_index) vi: u32) -> PickOut {
	var o: PickOut;
	o.pos = DEGEN;
	let edgeId = i32(vi) / 4;   // index の 4 頂点/辺（P3・描画 VS と同じ）
	let sub = i32(vi) % 4;
	let em = fetchEdgeMeta(edgeId);
	if ((em.b & 255u) == 0u) { return o; }   // ポリゴン辺＝JSレイキャスト側＝pick から除外
	if (F.flags.w != 0u &&
		(textureLoad(fidTex, vec2i(i32(em.a) % i32(F.flags.w), i32(em.a) / i32(F.flags.w)), 0).b & 1u) == 0u) { return o; }
	let sn = lodSnap(em.r, em.g, edgeId);
	if (!sn.keep) { return o; }
	let useA = sub < 2;   // 4 頂点＝0:A− 1:A+ 2:B+ 3:B−（index [0,1,2,0,2,3]＝旧 6 列 (A−)(A+)(B+)(A−)(B+)(B−) と同じ三角形・同じ向き）
	let side = select(-1.0, 1.0, sub == 1 || sub == 2);
	// 描画VSと同じ「辺の正準方向」でクアッドを張る（ボウタイ根治・同時修正 8/20）
	let pa3 = fetchProject(sn.a);
	let pb3 = fetchProject(sn.b);
	o.zr = select(pb3.zr, pa3.zr, useA);
	var axy = pa3.xy; var bxy = pb3.xy;
	if (pb3.zr < 0.0 && pa3.zr > 0.0) { bxy = pa3.xy + (pa3.zr / (pa3.zr - pb3.zr)) * (pb3.xy - pa3.xy); }
	if (pa3.zr < 0.0 && pb3.zr > 0.0) { axy = pb3.xy + (pb3.zr / (pb3.zr - pa3.zr)) * (pa3.xy - pb3.xy); }
	let dir = bxy - axy;
	let len = length(dir);
	if (len < 1e-4) { o.pos = toNDC(axy); return o; }
	let tang = dir / len;
	let perp = vec2f(-tang.y, tang.x);
	o.pos = toNDC(select(bxy, axy, useA) + side * (P.a.x * 0.5) * perp + select(1.0, -1.0, useA) * tang * (P.a.x * 0.5));
	let fid1 = em.a + 1u;
	o.color = vec4f(f32(fid1 & 255u) / 255.0, f32((fid1 >> 8u) & 255u) / 255.0, f32((fid1 >> 16u) & 255u) / 255.0, 1.0);
	return o;
}
@fragment fn fsPick(in: PickOut) -> @location(0) vec4f {
	if (in.zr < 0.0) { discard; }
	return in.color;
}
`,Xd=`
${Hd}
struct SOut { @builtin(position) pos: vec4f };
@vertex fn vsStencil(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> SOut {
	var o: SOut;
	o.pos = DEGEN;
	let edgeId = i32(vi) / 3;
	let sub = i32(vi) % 3;
	let em = fetchEdgeMeta(edgeId);
	let key = fanKey(edgeId, em.a);   // 扇の鍵＝fid か構成ポリゴン（多片地物の層）
	if (!bboxVisible(key)) { return o; }
	let sn = lodSnap(em.r, em.g, edgeId);   // 塗り stencil は lodRank=0（GF側）＝全密度
	if (!sn.keep) { return o; }
	if (F.atlasQ.x > 0.5) {   // 窓座標モード＝環を鍵の中心の周りで連続に・写し（インスタンス 1）は ±360°
		let cs = keyLonSpan(key); let shift = select(atlasCopyShift(cs), 0.0, ii == 0u);
		if (ii != 0u && shift == 0.0) { return o; }
		o.pos = select(atlasFanVertex(select(sn.b, sn.a, sub == 1), cs, shift), pivotClip(key), sub == 0);
		return o;
	}
	if (sub == 0) { o.pos = pivotClip(key); return o; }
	o.pos = fetchClipDrape(select(sn.b, sn.a, sub == 1));   // 塗り扇の辺端点を地形へドレープ（真俯瞰=無変化）
	return o;
}
@fragment fn fsNull(in: SOut) -> @location(0) vec4f { return vec4f(0.0); }   // 色は writeMask=0 で殺す
struct MOut { @builtin(position) pos: vec4f, @location(0) @interpolate(flat) featId: i32 };
@vertex fn vsStencilMask(@builtin(vertex_index) vi: u32) -> MOut {
	var o: MOut;
	o.pos = DEGEN;
	let edgeId = i32(vi) / 3;
	let sub = i32(vi) % 3;
	let em = fetchEdgeMeta(edgeId);
	o.featId = i32(em.a);
	if (sub == 0) { o.pos = pivotClip(fanKey(edgeId, em.a)); return o; }
	o.pos = fetchClip(select(em.g, em.r, sub == 1));
	return o;
}
@fragment fn fsStencilMask(in: MOut) -> @location(0) vec4f {
	if (in.featId != P.b.x) { discard; }
	return vec4f(0.0);
}
struct FOut { @builtin(position) pos: vec4f };
@vertex fn vsFull(@builtin(vertex_index) vi: u32) -> FOut {   // フルスクリーン（cover / stencil ゼロ書き共用）
	var o: FOut;
	let x = select(-1.0, 3.0, vi == 1u);
	let y = select(-1.0, 3.0, vi == 2u);
	o.pos = vec4f(x, y, 0.5, 1.0);
	return o;
}
@fragment fn fsFill(in: FOut) -> @location(0) vec4f { return P.color; }   // straight alpha
// コロプレス ID 蓄積（idfill.js VS_ID/FS_ID）：stencil と同じ fan 幾何＋fid を flat varying へ。
// FS は front_facing で ±(fid+1) を rg16float へ加算＝R=Σ±(fid+1)・G=Σ±1(winding)。解決パスが R/G で fid 復元。
struct IdOut { @builtin(position) pos: vec4f, @location(0) @interpolate(flat) fid1: f32 };
@vertex fn vsId(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> IdOut {
	var o: IdOut;
	o.pos = DEGEN; o.fid1 = 0.0;
	let edgeId = i32(vi) / 3;
	let sub = i32(vi) % 3;
	let em = fetchEdgeMeta(edgeId);
	o.fid1 = f32(em.a + 1u);
	let key = fanKey(edgeId, em.a);   // 扇の鍵＝fid か構成ポリゴン（多片地物の層）＝要とカリングはポリゴン単位・ID は fid のまま
	if (!bboxVisible(key)) { return o; }
	// 不可視fid（filter で落とした feature）は winding 蓄積から除外する。含めると重複被覆時に
	// R/G が非整数化して解決パスが discard＝下の feature まで塗りが消える（振興局が市区町村に重なる
	// 北海道で実証 2026-08-12）。単被覆前提の idfill を「除外した feature は無い物」として正す。
	if (F.flags.w != 0u &&
		(textureLoad(fidTex, vec2i(i32(em.a) % i32(F.flags.w), i32(em.a) / i32(F.flags.w)), 0).b & 1u) == 0u) { return o; }
	let sn = lodSnap(em.r, em.g, edgeId);   // lodRank=0（GF側）＝全密度（自己交差斑点を出さない）
	if (!sn.keep) { return o; }
	if (F.atlasQ.x > 0.5) {   // 窓座標モード＝環を鍵の中心の周りで連続に・写し（インスタンス 1）は ±360°（vsStencil と対）
		let cs = keyLonSpan(key); let shift = select(atlasCopyShift(cs), 0.0, ii == 0u);
		if (ii != 0u && shift == 0.0) { return o; }
		o.pos = select(atlasFanVertex(select(sn.b, sn.a, sub == 1), cs, shift), pivotClip(key), sub == 0);
		return o;
	}
	if (sub == 0) { o.pos = pivotClip(key); return o; }
	o.pos = fetchClipDrape(select(sn.b, sn.a, sub == 1));   // 塗り扇の辺端点を地形へドレープ（真俯瞰=無変化）
	return o;
}
@fragment fn fsId(in: IdOut, @builtin(front_facing) ff: bool) -> @location(0) vec4f {
	let sgn = select(-1.0, 1.0, ff);
	return vec4f(sgn * in.fid1, sgn, 0.0, in.fid1);   // rg＝加算(ONE,ONE)・a＝MAX＝扇が触れた最大 fid+1（重複の後勝ち・向きに依らず＝CW 環も）
}
`,$d=`
@group(0) @binding(0) var idTex: texture_2d<f32>;
@group(0) @binding(1) var fidTex: texture_2d<u32>;
@group(0) @binding(2) var<uniform> R: vec4u;   // (fid_w, fid_count, overlap, 0)
struct FOut { @builtin(position) pos: vec4f };
@vertex fn vs(@builtin(vertex_index) vi: u32) -> FOut {
	var o: FOut;
	o.pos = vec4f(select(-1.0, 3.0, vi == 1u), select(-1.0, 3.0, vi == 2u), 0.5, 1.0);
	return o;
}
@fragment fn fs(in: FOut) -> @location(0) vec4f {
	let t = textureLoad(idTex, vec2i(floor(in.pos.xy)), 0);
	if (R.z == 1u) {   // 監査プローブ（品質監査）：winding 和の異常だけ色分け
		let ar = abs(t.r); let ag = abs(t.g);
		if (ag < 0.5) { if (ar > 0.5) { return vec4f(0.0, 0.9, 1.0, 0.85); } discard; }   // シアン＝向き矛盾
		let qo = t.r / t.g;
		if (abs(qo - round(qo)) > 0.25) { return vec4f(1.0, 0.0, 0.8, 0.85); }   // マゼンタ＝別筆の重なり
		if (ag > 1.5) { return vec4f(1.0, 0.55, 0.0, 0.85); }                    // 橙＝同一筆の多重登記
		discard;
	}
	var g = t.g; var r = t.r;
	if (g < 0.0) { g = -g; r = -r; }       // 外環 CW＝符号ごと反転
	if (g < 0.5) { discard; }               // 被覆なし（穴・外）
	var q = r / g;                          // 多重登記は約分で消える（R=k(fid+1),G=k → q=fid+1）
	var multi = g > 1.5 || abs(q - round(q)) > 0.25;   // 重複＝A（扇が触れた最大 fid+1）で後勝ち（GL FS_RESOLVE と同じ）
	var fid = -1;
	if (multi && t.a >= 0.5) { fid = i32(round(t.a)) - 1; }
	else if (!multi) { fid = i32(round(q)) - 1; }
	else { discard; }
	// 上側に塗りが無ければ 1 枚剥がして下を出す（2 重なりまで厳密・GL と同じ）
	var col = vec4f(0.0);
	for (var peel = 0; peel < 3; peel++) {
		if (fid < 0 || fid >= i32(R.y)) { discard; }
		let rec = textureLoad(fidTex, vec2i(fid % i32(R.x), fid / i32(R.x)), 0);
		let c = rec.r;                          // R = fill 色 RGBA8
		col = vec4f(f32(c >> 24u), f32((c >> 16u) & 255u), f32((c >> 8u) & 255u), f32(c & 255u)) / 255.0;
		if ((rec.b & 1u) != 0u && col.a > 0.0) { break; }
		if (!multi || g < 1.5) { discard; }
		r -= f32(fid + 1); g -= 1.0;
		q = r / g;
		if (g < 0.5 || abs(q - round(q)) > 0.25) { discard; }
		fid = i32(round(q)) - 1;
		multi = g > 1.5;
	}
	return vec4f(col.rgb, col.a);           // straight alpha（blend が SRC_ALPHA/1-SRC_ALPHA）
}
`,jd=`
${Wd}
@group(2) @binding(0) var ptTex: texture_2d_array<u32>;
@group(2) @binding(1) var ptMetaTex: texture_2d_array<u32>;
@group(3) @binding(1) var fidTex: texture_2d<u32>;   // fid スタイル表（線系と同じ group(3) スロット＝aux bind group を共有）
@group(3) @binding(2) var elevTex: texture_2d<f32>;   // 標高（線系と同じ aux bind group）＝点も地形へドレープ
@group(3) @binding(3) var elevSamp: sampler;
const TEX_LAYER_H: i32 = 4096;   // 線系 HEADER と同じ（2D 配列の層の高さ）
fn ptAt(ptId: i32) -> vec2u {
	let r = ptId / F.texw.x;
	return textureLoad(ptTex, vec2i(ptId % F.texw.x, r % TEX_LAYER_H), r / TEX_LAYER_H, 0).rg;
}
fn ptMetaAt(ptId: i32) -> u32 {
	let r = ptId / F.texw.x;
	return textureLoad(ptMetaTex, vec2i(ptId % F.texw.x, r % TEX_LAYER_H), r / TEX_LAYER_H, 0).r;
}
const D2R: f32 = 0.017453292519943295;
fn sinP(x: f32) -> f32 {
	let x2 = x * x;
	return select(sin(x), x * (1.0 - x2 * (1.0 / 6.0) * (1.0 - x2 * (1.0 / 20.0))), abs(x) < 0.1);
}
fn cosP(x: f32) -> f32 { let s = sinP(0.5 * x); return 1.0 - 2.0 * s * s; }
fn dBeta(dp: f32) -> f32 {   // 楕円体 dβ（arc 側と同一・球＝錨全0で厳密0）
	let sd = sinP(dp); let cd = cosP(dp); let s2d = sinP(2.0 * dp); let c2d = cosP(2.0 * dp);
	return dp - 2.0 * 0.0016792203863837047    * (F.ellT2.x * cd  - F.ellT2.y * sd)  * sd
	          + 2.0 * 0.0000014098905530233192 * (F.elevP.y * c2d - F.elevP.z * s2d) * s2d;
}
fn deltaToRel(dlonDeg: f32, dlatDeg: f32) -> vec3f {
	let da = dlonDeg * D2R; let db = dBeta(dlatDeg * D2R);
	let sda = sinP(da); let sdb = sinP(db);
	let sha = sinP(da * 0.5); let shb = sinP(db * 0.5);
	let cdaM1 = -2.0 * sha * sha; let cdbM1 = -2.0 * shb * shb;
	let cda = 1.0 + cdaM1; let cdb = 1.0 + cdbM1;
	let ccM1 = cdaM1 + cdbM1 + cdaM1 * cdbM1;
	let cLon = F.trig.x; let sLon = F.trig.y; let cLat = F.trig.z; let sLat = F.trig.w;
	let rx = cLat * cLon * ccM1 - cLat * sLon * cdb * sda - sLat * cLon * sdb * cda + sLat * sLon * sdb * sda;
	let ry = sLat * cdbM1 + cLat * sdb;
	let rz = cLat * sLon * ccM1 + cLat * cLon * cdb * sda - sLat * sLon * sdb * cda - sLat * cLon * sdb * sda;
	return vec3f(rx, ry, rz);
}
fn compact16(m0: u32) -> u32 {
	var m = m0 & 0x55555555u;
	m = (m | (m >> 1u)) & 0x33333333u;
	m = (m | (m >> 2u)) & 0x0F0F0F0Fu;
	m = (m | (m >> 4u)) & 0x00FF00FFu;
	m = (m | (m >> 8u)) & 0x0000FFFFu;
	return m;
}
fn dlonE7(a: u32, b: u32) -> f32 {
	var d = max(a, b) - min(a, b);
	var sg = select(-1.0, 1.0, a >= b);
	if (d > 1800000000u) { d = 3600000000u - d; sg = -sg; }
	return f32(d) * sg;
}
// 点を地形へドレープ（GL programs.js ptDrapeRelW と 1:1・線系 HEADER の elevAt/elevQAt/drapeRelW と同式）。
// elevScale=0（真俯瞰・地形なし）なら rel のまま＝従来どおり（choju 本人指摘 2026-10-14＝傾けると点が地形からずれる）
fn elevAt(ll: vec2f) -> f32 {
	if (F.depthP.w < 0.5) { return 0.0; }
	let uv = (ll - F.elevBounds.xy) / F.elevBounds.zw;
	if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { return 0.0; }
	var fade = 1.0;
	if (F.elevP.x > 0.0) {
		let w = vec2f(F.elevP.x) / F.elevBounds.zw;
		fade = min(smoothstep(0.0, w.x, min(uv.x, 1.0 - uv.x)), smoothstep(0.0, w.y, min(uv.y, 1.0 - uv.y)));
	}
	return textureSampleLevel(elevTex, elevSamp, uv, 0.0).r * fade;
}
fn elevQAt(ll: vec2f) -> f32 {
	let G = F.meshP.x;
	if (G < 1.5) { return elevAt(ll); }
	let g = (ll - F.meshQ.xy) / F.meshQ.zw;
	if (g.x < 0.0 || g.x > 1.0 || g.y < 0.0 || g.y > 1.0) { return elevAt(ll); }
	let N = G - 1.0;
	let gc = min(g * N, vec2f(N - 1e-4));
	let gi = floor(gc);
	let gf = gc - gi;
	let st = F.meshQ.zw / N;
	let b0 = F.meshQ.xy + gi * st;
	let h00 = elevAt(b0);
	let h10 = elevAt(b0 + vec2f(st.x, 0.0));
	let h01 = elevAt(b0 + vec2f(0.0, st.y));
	let h11 = elevAt(b0 + st);
	if (gf.x + gf.y < 1.0) { return h00 + gf.x * (h10 - h00) + gf.y * (h01 - h00); }
	return h11 + (1.0 - gf.x) * (h01 - h11) + (1.0 - gf.y) * (h10 - h11);
}
fn ptDrapeRelW(rel: vec3f, dLL: vec2f) -> vec3f {
	if (!(F.depthP.z > 0.0 && F.depthP.w > 0.5)) { return rel; }
	var dir = F.originPt + rel;
	let df = 1.0 - smoothstep(F.depthP.y * 0.8, F.depthP.y * 2.0, distance(F.eye, dir));
	let ll = F.origin + dLL;
	let h = elevQAt(ll) * F.depthP.z * df;
	if (F.elevP.w > 0.5) { let p = ll.y * D2R; let l = ll.x * D2R; let cp = cos(p); dir = vec3f(cp * cos(l), sin(p) * 1.0033640898209764, cp * sin(l)); }
	return rel + h * dir;
}
struct Pt { xy: vec2f, zr: f32 };
fn fetchPoint(ptId: i32) -> Pt {
	let px = ptAt(ptId);
	let hi_c = px.g & 0x7FFFFFFFu;
	let ix = (compact16(hi_c) << 16u) | compact16(px.r);
	let iy = (compact16(hi_c >> 1u) << 16u) | compact16(px.r >> 1u);
	let dlon = dlonE7(ix, F.centers.x) * 1e-7;
	let dlat = f32(i32(iy - F.centers.y)) * 1e-7;
	let rel = deltaToRel(dlon, dlat);
	let zr = F.originZr + dot(rel, F.eye);
	let clip = F.clipT + F.mvp * vec4f(ptDrapeRelW(rel, vec2f(dlon, dlat)), 0.0);   // 地形の高さへ（線の drapeRelW と同式）
	if (clip.w <= 0.0) { return Pt(F.viewport * 0.5, -1.0); }
	let ndc = clip.xy / clip.w;
	return Pt(vec2f((ndc.x * 0.5 + 0.5) * F.viewport.x, (1.0 - (ndc.y * 0.5 + 0.5)) * F.viewport.y), zr);
}
// per-fid 点スタイル（paint 時のみ・GL programs.js fidPointStyle と同じ約束）：visible bit0=0 か radius=0 は棄却、
// radius＝表(1/4 CSS px)×dpr（P.a.w）、色＝G（α=0 は既定色のまま）。
// 円の縁（2026-09-26・GL fidPointStyle と対）＝第 4 語が縁の色・線幅の欄が縁の幅（1/8 CSS px×dpr）・flags bit1＝塗り無し（中空の円）
struct PtStyle { keep: bool, r: f32, col: vec4f, hasCol: bool, scol: vec4f, sw: f32 };
fn fidPointStyle(featId: i32, r0: f32) -> PtStyle {
	var s = PtStyle(true, r0, vec4f(0.0), false, vec4f(0.0), 0.0);
	if (F.flags.w == 0u) { return s; }
	let rec = textureLoad(fidTex, vec2i(featId % i32(F.flags.w), featId / i32(F.flags.w)), 0);
	if ((rec.b & 1u) == 0u) { s.keep = false; return s; }
	let r4 = (rec.b >> 8u) & 255u;
	if (r4 == 0u) { s.keep = false; return s; }
	s.r = f32(r4) * 0.25 * P.a.w;
	let lc = rec.g;
	if ((rec.b & 2u) != 0u) { s.col = vec4f(0.0); s.hasCol = true; }
	else if ((lc & 255u) != 0u) { s.col = vec4f(f32(lc >> 24u), f32((lc >> 16u) & 255u), f32((lc >> 8u) & 255u), f32(lc & 255u)) / 255.0; s.hasCol = true; }
	let w8 = (rec.b >> 24u) | (((rec.b >> 16u) & 255u) << 8u);   // 線幅 u16（1/8px・下位は bit 24〜・上位は bit 16〜＝2026-10-22 から）
	if (rec.a != 0u && w8 != 0u) { s.scol = vec4f(f32(rec.a >> 24u), f32((rec.a >> 16u) & 255u), f32((rec.a >> 8u) & 255u), f32(rec.a & 255u)) / 255.0; s.sw = f32(w8) * 0.125 * P.a.w; }
	return s;
}
struct POut {
	@builtin(position) pos: vec4f,
	@location(0) zr: f32,
	@location(1) uv: vec2f,
	@location(2) color: vec4f,
	@location(3) @interpolate(flat) stroke: vec4f,   // 縁の色（α0＝縁なし）
	@location(4) @interpolate(flat) inner: f32,      // 塗りの半径／外径
};
@vertex fn vsPoint(@builtin(vertex_index) vi: u32) -> POut {
	var o: POut;
	let ptId = i32(vi) / 4;   // index の 4 頂点/点（P3）
	let sub = i32(vi) % 4;
	let ox = select(-1.0, 1.0, sub == 2 || sub == 3);   // 4 隅＝0:(−,−) 1:(−,+) 2:(+,+) 3:(+,−)（index [0,1,2,0,2,3]＝旧 6 列と同じ三角形）
	let oy = select(-1.0, 1.0, sub == 1 || sub == 2);
	let p = fetchPoint(ptId);
	o.zr = p.zr;
	o.uv = vec2f(ox, oy);
	let featId = i32(ptMetaAt(ptId));
	let fs = fidPointStyle(featId, P.a.z);
	if (!fs.keep) { return o; }   // per-fid：非表示/半径0＝棄却（o.pos=0 の縮退）
	let isActive = featId == P.b.x;
	let r = select(fs.r, fs.r * 1.6, isActive);
	let R = r + fs.sw;   // 外径＝半径＋縁（縁は外側）
	o.pos = vec4f(2.0 * (p.xy.x + ox * R) / F.viewport.x - 1.0, 1.0 - 2.0 * (p.xy.y + oy * R) / F.viewport.y, 0.0, 1.0);
	let base = select(vec4f(1.0, 0.420, 0.208, 1.0), fs.col, fs.hasCol);
	o.color = select(base, vec4f(1.0, 0.9, 0.0, 1.0), isActive);
	o.stroke = fs.scol;
	o.inner = select(1.0, r / R, R > 0.0);
	return o;
}
@fragment fn fsPoint(in: POut) -> @location(0) vec4f {
	if (in.zr < 0.0) { discard; }
	let d = dot(in.uv, in.uv);
	if (d > 1.0) { discard; }
	var c = in.color;
	if (in.stroke.a > 0.0 && d > in.inner * in.inner) { c = in.stroke; }   // 縁の輪か塗りか
	if (c.a == 0.0) { discard; }   // 中空の円の内側
	return c;
}
@vertex fn vsPickPoint(@builtin(vertex_index) vi: u32) -> POut {
	var o: POut;
	let ptId = i32(vi) / 4;   // index の 4 頂点/点（P3）
	let sub = i32(vi) % 4;
	let ox = select(-1.0, 1.0, sub == 2 || sub == 3);   // 4 隅＝0:(−,−) 1:(−,+) 2:(+,+) 3:(+,−)（index [0,1,2,0,2,3]＝旧 6 列と同じ三角形）
	let oy = select(-1.0, 1.0, sub == 1 || sub == 2);
	let p = fetchPoint(ptId);
	o.zr = p.zr;
	o.uv = vec2f(ox, oy);
	let fid1 = ptMetaAt(ptId) + 1u;
	let fs = fidPointStyle(i32(fid1 - 1u), P.a.z);
	if (!fs.keep) { return o; }   // filter 非表示の点は pick からも外す（線と同じ）
	let r = max(fs.r + fs.sw, P.a.z);   // pick 半径＝max(表の半径＋縁, マージン)
	o.pos = vec4f(2.0 * (p.xy.x + ox * r) / F.viewport.x - 1.0, 1.0 - 2.0 * (p.xy.y + oy * r) / F.viewport.y, 0.0, 1.0);
	o.color = vec4f(f32(fid1 & 255u) / 255.0, f32((fid1 >> 8u) & 255u) / 255.0, f32((fid1 >> 16u) & 255u) / 255.0, 1.0);
	return o;
}
@fragment fn fsPickPoint(in: POut) -> @location(0) vec4f {
	if (in.zr < 0.0) { discard; }
	if (dot(in.uv, in.uv) > 1.0) { discard; }
	return in.color;
}
`;function co(s){const p=[[/@group\(2\) @binding\(0\) var arcTex: texture_2d_array<u32>;/,"@group(2) @binding(0) var<storage, read> arcBuf: array<vec2u>;"],[/@group\(2\) @binding\(1\) var metaTex: texture_2d_array<u32>;/,"@group(2) @binding(1) var<storage, read> metaBuf: array<vec4u>;"],[/@group\(2\) @binding\(0\) var ptTex: texture_2d_array<u32>;/,"@group(2) @binding(0) var<storage, read> ptBuf: array<vec2u>;"],[/@group\(2\) @binding\(1\) var ptMetaTex: texture_2d_array<u32>;/,"@group(2) @binding(1) var<storage, read> ptMetaBuf: array<u32>;"],[/fn arcAt\(idx: u32\) -> vec2u \{\n\tlet r = i32\(idx\) \/ F\.texw\.x;\n\treturn textureLoad\(arcTex, [^\n]*\n\}/,`fn arcAt(idx: u32) -> vec2u {
	return arcBuf[idx];
}`],[/fn metaAt\(edgeId: i32\) -> vec4u \{\n\tlet r = edgeId \/ F\.texw\.y;\n\treturn textureLoad\(metaTex, [^\n]*\n\}/,`fn metaAt(edgeId: i32) -> vec4u {
	return metaBuf[u32(edgeId)];
}`],[/fn ptAt\(ptId: i32\) -> vec2u \{\n\tlet r = ptId \/ F\.texw\.x;\n\treturn textureLoad\(ptTex, [^\n]*\n\}/,`fn ptAt(ptId: i32) -> vec2u {
	return ptBuf[u32(ptId)];
}`],[/fn ptMetaAt\(ptId: i32\) -> u32 \{\n\tlet r = ptId \/ F\.texw\.x;\n\treturn textureLoad\(ptMetaTex, [^\n]*\n\}/,`fn ptMetaAt(ptId: i32) -> u32 {
	return ptMetaBuf[u32(ptId)];
}`]];let z=s;for(const[L,O]of p)z=z.replace(L,O);if(/textureLoad\((arcTex|metaTex|ptTex|ptMetaTex)/.test(z))throw new Error("toStorageWGSL: 変換漏れ（textureLoad が残っている）＝原本の書式が変わった疑い");return z}function _a(s,p){if(!p||p===4096)return s;const z=s.replace(/const TEX_LAYER_H: i32 = 4096;/g,`const TEX_LAYER_H: i32 = ${p|0};`);if(z===s)throw new Error("withLayerH: TEX_LAYER_H not found = the source shader format changed");return z}function ib(s){const p=[[/i32\(vi\) \/ 4;/g,"i32(vi) / 6;"],[/i32\(vi\) % 4;/g,"i32(vi) % 6;"],[/let useA = sub < 2;/g,"let useA = (sub == 0 || sub == 1 || sub == 3);"],[/let side = select\(-1\.0, 1\.0, sub == 1 \|\| sub == 2\);/g,"let side = select(-1.0, 1.0, sub == 1 || sub == 2 || sub == 4);"],[/let ox = select\(-1\.0, 1\.0, sub == 2 \|\| sub == 3\);/g,"let ox = select(-1.0, 1.0, sub == 2 || sub == 4 || sub == 5);"],[/let oy = select\(-1\.0, 1\.0, sub == 1 \|\| sub == 2\);/g,"let oy = select(-1.0, 1.0, sub == 1 || sub == 2 || sub == 4);"]];let z=s,L=0;for(const[O,E]of p){const F=z;z=z.replace(O,E),z!==F&&L++}if(L===0||/i32\(vi\) [/%] 4;/.test(z))throw new Error("quad6WGSL: rewrite incomplete (4-vertex markers missing or left over) = the source shader format changed");return z}const Yd=`	clipPl: array<vec4f, 6>,   // 面（xyz＝法線・w＝K）＝#111 段 3
	clipP: vec4f,              // x＝面の枚数
	rayF: vec4f, rayX: vec4f, rayY: vec4f, eyeC: vec4f, eyeO: vec4f,   // 全画面レイ（renderer と同じ視線の基底・eyeO＝目−gint 原点）
`,za=s=>`
fn clipD(rel: vec3f, i: u32) -> f32 { if (i < u32(${s}.clipP.x)) { return dot(${s}.clipPl[i].xyz, rel) + ${s}.clipPl[i].w; } return 1e30; }
fn clipA(rel: vec3f) -> vec4f { return vec4f(clipD(rel, 0u), clipD(rel, 1u), clipD(rel, 2u), clipD(rel, 3u)); }
fn polyXY(rel: vec3f) -> vec2f { return vec2f(dot(${s}.cpe.xyz, rel) + ${s}.cpe.w, dot(${s}.cpn.xyz, rel) + ${s}.cpn.w); }
fn polyD(q: vec2f) -> f32 {   // 多角形までの符号付きの距離（残る側が正・内外は偶奇）＝wgsl.ts の polyD と同じ式
	let n = u32(${s}.clipP.z);
	if (n == 0u) { return 1e30; }
	var d2 = 1e30;
	var inside = false;
	for (var i = 0u; i < n; i++) {
		let a = ${s}.cpv[i].xy; let b = ${s}.cpv[i].zw;
		if ((a.y > q.y) != (b.y > q.y) && q.x < (b.x - a.x) * (q.y - a.y) / (b.y - a.y) + a.x) { inside = !inside; }
		let v = b - a; let t = clamp(dot(q - a, v) / max(dot(v, v), 1e-30), 0.0, 1.0); let w = q - a - t * v;
		d2 = min(d2, dot(w, w));
	}
	var d = sqrt(d2);
	if (inside != (${s}.clipP.w > 0.5)) { d = -d; }
	return d;
}
fn clipB(rel: vec3f) -> vec4f { return vec4f(clipD(rel, 4u), clipD(rel, 5u), polyXY(rel)); }   // zw＝多角形の 2D（線形＝補間してよい）
fn clipOut(a: vec4f, b: vec4f) -> bool { return min(min(min(a.x, a.y), min(a.z, a.w)), min(min(b.x, b.y), polyD(b.zw))) < 0.0; }
fn clipPx(px: vec2f, vp: vec2f) -> bool {   // 画素 px（device）の視線が球（海抜 0）に当たる点が切られているか（当たらない＝切る）
	let ndc = vec2f(px.x / vp.x * 2.0 - 1.0, 1.0 - px.y / vp.y * 2.0);
	let d = ${s}.rayF.xyz + ndc.x * ${s}.rayX.xyz + ndc.y * ${s}.rayY.xyz;
	let A = ${s}.eyeC.xyz; let cc = ${s}.eyeC.w;
	let aa = dot(d, d); let bb = 2.0 * dot(A, d);
	let disc = bb * bb - 4.0 * aa * cc;
	if (disc < 0.0 || (bb >= 0.0 && cc >= 0.0)) { return true; }
	let q = -bb + sqrt(disc);
	if (q <= 0.0) { return true; }
	let t = 2.0 * cc / q;
	let rel = ${s}.eyeO.xyz + t * d;
	let n = u32(${s}.clipP.x);
	for (var i = 0u; i < n; i++) { if (dot(${s}.clipPl[i].xyz, rel) + ${s}.clipPl[i].w < 0.0) { return true; } }
	return polyD(polyXY(rel)) < 0.0;
}
`,Ma=(s,p,z)=>p.reduce((L,[O,E,F])=>{const ie=L.split(O).length-1;if(F?ie<1:ie!==1)throw new Error(`gint clip derive(${z}): anchor ${ie?"ambiguous":"missing"}: ${O.slice(0,50)}`);return F?L.split(O).join(E):L.replace(O,E)},s),Kd=`	cpe: vec4f, cpn: vec4f,   // 多角形の接平面の東・北（xyz＝軸・w＝K）
	cpv: array<vec4f, 64>,     // 辺（xy→zw）
`,lb=`（packGF 136-139）
};`,ob=[lb,`（packGF 136-139）
`+Kd+"};"],sb=`	gfRsv: array<vec4f, 12>,   // float 80〜127＝断面（#111 段 3）の派生だけが clipPl/clipP/ray… として宣言し直す欄（GINT_CLIP_FIELDS）。素の GF は読まない
`,ab=[sb,Yd],mf=[ab,ob];function Na(s,p){if(p==="line")return Ma(s,[...mf,[`	@location(8) @interpolate(flat) eb: vec2f,
};`,`	@location(8) @interpolate(flat) eb: vec2f,
	@location(9) cdA: vec4f,
	@location(10) cdB: vec4f,
};`],[`	var pa3: Proj; var pb3: Proj;
`,`	var pa3: Proj; var pb3: Proj;
	var cwA = vec3f(0.0); var cwB = vec3f(0.0);   // 端点のドレープ後の位置（面の距離）
`],[`		pa3 = projectDrape(sn.a);   // 従来経路（2D/地形なし）
		pb3 = projectDrape(sn.b);
`,`		let dAc = decodeDLL(sn.a); let dBc = decodeDLL(sn.b);
		let rAc = deltaToRel(dAc.x, dAc.y); let rBc = deltaToRel(dBc.x, dBc.y);
		cwA = drapeRelW(rAc, dAc); cwB = drapeRelW(rBc, dBc);
		pa3 = projectRel(rAc, cwA);   // 従来経路（2D/地形なし）＝projectDrape と同式
		pb3 = projectRel(rBc, cwB);
`],["		pa3 = projectRel(r0, drapeRelW(r0, mix(dA, dB, sr.ts)));",`		cwA = drapeRelW(r0, mix(dA, dB, sr.ts)); cwB = drapeRelW(r1, mix(dA, dB, sr.te));
		pa3 = projectRel(r0, cwA);`],["		pb3 = projectRel(r1, drapeRelW(r1, mix(dA, dB, sr.te)));","		pb3 = projectRel(r1, cwB);"],[`	o.halfw = lw * 0.5;
	return o;
}`,`	o.halfw = lw * 0.5;
	let cpos = select(cwB, cwA, useA);
	o.cdA = clipA(cpos); o.cdB = clipB(cpos);
	return o;
}`],[`	let aaW = max(fwidth(dcap), 1e-3);
`,`	let aaW = max(fwidth(dcap), 1e-3);
	if (clipOut(in.cdA, in.cdB)) { discard; }
`],[`	@location(1) zr: f32,
};
@vertex fn vsPickLine`,`	@location(1) zr: f32,
	@location(2) cdA: vec4f,
	@location(3) cdB: vec4f,
};
@vertex fn vsPickLine`],[`	let pa3 = fetchProject(sn.a);
	let pb3 = fetchProject(sn.b);
`,`	let pa3 = fetchProject(sn.a);
	let pb3 = fetchProject(sn.b);
	let cp = select(decodeRel(sn.b), decodeRel(sn.a), useA);
	o.cdA = clipA(cp); o.cdB = clipB(cp);
`],[`@fragment fn fsPick(in: PickOut) -> @location(0) vec4f {
`,`@fragment fn fsPick(in: PickOut) -> @location(0) vec4f {
	if (clipOut(in.cdA, in.cdB)) { discard; }
`]],"line")+za("F");if(p==="stencil")return Ma(s,[...mf,["@fragment fn fsFill(in: FOut) -> @location(0) vec4f { return P.color; }",`@fragment fn fsFill(in: FOut) -> @location(0) vec4f {
	if (clipPx(in.pos.xy, F.viewport)) { discard; }
	return P.color;
}`]],"stencil")+za("F");if(p==="point")return Ma(s,[...mf,["struct Pt { xy: vec2f, zr: f32 };","struct Pt { xy: vec2f, zr: f32, rel: vec3f };"],["	if (clip.w <= 0.0) { return Pt(F.viewport * 0.5, -1.0); }","	if (clip.w <= 0.0) { return Pt(F.viewport * 0.5, -1.0, rel); }"],["	return Pt(vec2f((ndc.x * 0.5 + 0.5) * F.viewport.x, (1.0 - (ndc.y * 0.5 + 0.5)) * F.viewport.y), zr);","	return Pt(vec2f((ndc.x * 0.5 + 0.5) * F.viewport.x, (1.0 - (ndc.y * 0.5 + 0.5)) * F.viewport.y), zr, rel);"],[`	@location(4) @interpolate(flat) inner: f32,      // 塗りの半径／外径
};`,`	@location(4) @interpolate(flat) inner: f32,      // 塗りの半径／外径
	@location(5) @interpolate(flat) cdA: vec4f,
	@location(6) @interpolate(flat) cdB: vec4f,
};`],[`	let p = fetchPoint(ptId);
`,`	let p = fetchPoint(ptId);
	o.cdA = clipA(p.rel); o.cdB = clipB(p.rel);
`,!0],[`@fragment fn fsPoint(in: POut) -> @location(0) vec4f {
`,`@fragment fn fsPoint(in: POut) -> @location(0) vec4f {
	if (clipOut(in.cdA, in.cdB)) { discard; }
`],[`@fragment fn fsPickPoint(in: POut) -> @location(0) vec4f {
`,`@fragment fn fsPickPoint(in: POut) -> @location(0) vec4f {
	if (clipOut(in.cdA, in.cdB)) { discard; }
`]],"point")+za("F");if(p==="resolve")return Ma(s,[["@group(0) @binding(2) var<uniform> R: vec4u;   // (fid_w, fid_count, overlap, 0)",`struct RC {
	r: vec4u,   // (fid_w, fid_count, overlap, 0)＝素の R
${Yd}	vp: vec4f,   // xy＝画面（device px）
${Kd}};
@group(0) @binding(2) var<uniform> RC0: RC;`],[`@fragment fn fs(in: FOut) -> @location(0) vec4f {
`,`@fragment fn fs(in: FOut) -> @location(0) vec4f {
	if (clipPx(in.pos.xy, RC0.vp.xy)) { discard; }
`],["R.z","RC0.r.z",!0],["R.y","RC0.r.y",!0],["R.x","RC0.r.x",!0]],"resolve")+za("RC0");throw new Error("gintClipWGSL: unknown kind "+p)}const cb=Na(cs,"line"),fb=Na(Xd,"stencil"),ub=Na(jd,"point"),db=Na($d,"resolve"),Pd=`	o.zr = select(pb3.zr, pa3.zr, useA);
`,pb=s=>s.replace(Pd,Pd+`	if (pa3.zr < -0.02 && pb3.zr < -0.02) { return o; }
`),Sd=`	if (in.zr < -0.05) { discard; }
	if (in.color.a == 0.0) { discard; }
`,gb=s=>s.replace(Sd,Sd+`	if (in.zr >= -0.05) { return in.color; }
`),vb=64,bf=(s,p)=>Math.ceil(s/p)*p;function mb(s,{texW:p=4096}={}){const z=new Map,L=s.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},...[1,2,3,4,5].map(te=>({binding:te,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}})),{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),O=s.createPipelineLayout({bindGroupLayouts:[L]});async function E(te){let N=z.get(te);return N||(N=(async()=>{const ce=s.createShaderModule({code:te}),X=((await ce.getCompilationInfo()).messages||[]).filter(ye=>ye.type==="error").map(ye=>`${ye.lineNum}:${ye.linePos} ${ye.message}`);if(X.length)throw new Error("WGSL gint-expr: "+X.join("; "));return s.createComputePipelineAsync({layout:O,compute:{module:ce,entryPoint:"main"}})})(),z.set(te,N),N.catch(()=>z.delete(te))),N}const F=(te,N,ce)=>s.createBuffer({size:Math.max(16,bf(te,16)),usage:N,label:ce}),ie=(te,N,ce,V=1)=>{const X=F(te.byteLength*V,N|GPUBufferUsage.COPY_DST,ce);return te.byteLength&&s.queue.writeBuffer(X,0,te.buffer,te.byteOffset,te.byteLength),X};async function Se(te,N){const ce=await E(te.wgsl),V=N.count|0,X=Math.max(1,Math.ceil(V/p)),ye=GPUBufferUsage.STORAGE,l={count:V,H:X,texW:p,prog:te,uni:F(16,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST,"gint-expr-uni"),props:ie(N.props??new Uint32Array(0),ye,"gint-expr-props"),states:ie(N.states??new Uint32Array(0),ye,"gint-expr-states"),geom:ie(N.geom??new Uint32Array(0),ye,"gint-expr-geom"),dnum:ie(N.dnum??new Uint32Array(0),ye,"gint-expr-dnum",2),dcol:ie(N.dcol??new Float32Array(0),ye,"gint-expr-dcol",2),out:F(p*X*16,ye|GPUBufferUsage.COPY_SRC,"gint-expr-out"),dictN:(N.dnum?.length??0)/2|0,zoom:+N.zoom||0,bg:null,stateKeys:te.stateKeys??[]},Ee=()=>{l.bg=s.createBindGroup({layout:L,entries:[l.uni,l.props,l.states,l.geom,l.dnum,l.dcol,l.out].map((R,D)=>({binding:D,resource:{buffer:R}}))})};Ee();const J=()=>{const R=new ArrayBuffer(16);new Uint32Array(R)[0]=V,new Float32Array(R)[1]=l.zoom,s.queue.writeBuffer(l.uni,0,R)};return l.run=({zoom:R,tex:D,enc:A}={})=>{R!=null&&(l.zoom=+R||0),J();const G=A??s.createCommandEncoder({label:"gint-expr"}),xe=G.beginComputePass();xe.setPipeline(ce),xe.setBindGroup(0,l.bg),xe.dispatchWorkgroups(Math.ceil(Math.max(1,V)/vb)),xe.end(),D&&G.copyBufferToTexture({buffer:l.out,bytesPerRow:p*16,rowsPerImage:X},{texture:D},[p,X]),A||s.queue.submit([G.finish()])},l.setState=(R,D)=>{if(!(R>=0&&R<V)||!D)return;const A=l.stateKeys.length,G=new Uint32Array(2);for(let xe=0;xe<A;xe++){const ke=D[xe];G[0]=ke?.[0]??0,G[1]=ke?.[1]??0,s.queue.writeBuffer(l.states,(xe*V+R)*8,G)}},l.growDict=(R,D)=>{const A=R.length/2|0;A<=l.dictN||(R.byteLength>l.dnum.size?(l.dnum.destroy(),l.dnum=ie(R,ye,"gint-expr-dnum",2),l.dcol.destroy(),l.dcol=ie(D,ye,"gint-expr-dcol",2),Ee()):(s.queue.writeBuffer(l.dnum,0,R.buffer,R.byteOffset,R.byteLength),s.queue.writeBuffer(l.dcol,0,D.buffer,D.byteOffset,D.byteLength)),l.dictN=A)},l.setStates=R=>{R.byteLength>l.states.size?(l.states.destroy(),l.states=ie(R,ye,"gint-expr-states"),Ee()):R.byteLength&&s.queue.writeBuffer(l.states,0,R.buffer,R.byteOffset,R.byteLength)},l.readback=async()=>{const R=V*16;if(!R)return new Uint32Array(0);const D=s.createBuffer({size:bf(R,4),usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),A=s.createCommandEncoder();A.copyBufferToBuffer(l.out,0,D,0,bf(R,4)),s.queue.submit([A.finish()]),await D.mapAsync(GPUMapMode.READ);const G=new Uint32Array(D.getMappedRange().slice(0,R));return D.unmap(),D.destroy(),G},l.destroy=()=>{for(const R of[l.uni,l.props,l.states,l.geom,l.dnum,l.dcol,l.out])R.destroy()},l}return{create:Se,pipelineFor:E,dispose:()=>z.clear()}}const bb=13,Xn=256,Di=4096,Bd=4096,Tf=4096;function xb(s,p,z,L,O=0){const E=Math.max(O,Math.ceil(s/p)),F=Math.max(1,Math.ceil(E/z)),ie=Math.ceil(F/L),Se=ie>1?L:F,te=z*p,N=Math.floor(s/te),ce=s-N*te,V=[];for(let X=0;X<ie;X++){const ye=X*L,l=Math.min(F,ye+L),Ee=Math.min(l,N);Ee>ye&&V.push({layer:X,y:0,rows:Ee-ye,from:ye*te,to:Ee*te,tail:!1}),ce&&N>=ye&&N<l&&V.push({layer:X,y:N-ye,rows:1,from:N*te,to:s,tail:!0})}return{w:z,h:Se,layers:ie,rows:F,writes:V}}const Qd=(s,p)=>{try{return p(s)}catch(z){if(!(z instanceof TypeError)||!(typeof SharedArrayBuffer<"u"&&s.buffer instanceof SharedArrayBuffer))throw z;return p(s.slice())}};function yb(s,p,z,L,O,E=Tf,F=0){const{h:ie,layers:Se,writes:te}=xb(p.length,O,z,E,F),N=s.createTexture({size:[z,ie,Se],format:L,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),ce=z*O*4;for(const V of te){let X=p.subarray(V.from,V.to);if(V.tail){const ye=new Uint32Array(z*O);ye.set(X),X=ye}Qd(X,ye=>s.queue.writeTexture({texture:N,origin:[0,V.y,V.layer]},ye,{bytesPerRow:ce,rowsPerImage:V.rows},[z,V.rows,1]))}return N}const Bt={stencil:0,fill:1,line:2,lineHidden:3,hilite:4,maskStencil:5,maskFill:6,point:7,pointHi:8,pickLine:9,pickPoint:10};function hb(s,{requestDraw:p,noSB:z,quad4:L=s.quad4!==!1,layerH:O=0}={}){const E=!!s.lazyPipes,{device:F,format:ie}=s;let Se=0;const te=()=>{Se++,p?.()},N=F.limits?.maxStorageBufferBindingSize??0,ce=!z&&N>0&&(F.limits?.maxStorageBuffersPerShaderStage??0)>=2,V=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,X=F.createBindGroupLayout({entries:[{binding:0,visibility:V,buffer:{}},{binding:1,visibility:V,buffer:{}}]}),ye=F.createBindGroupLayout({entries:[{binding:0,visibility:V,buffer:{}}]}),l=F.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX,texture:{sampleType:"uint",viewDimension:"2d-array"}},{binding:1,visibility:GPUShaderStage.VERTEX,texture:{sampleType:"uint",viewDimension:"2d-array"}}]}),Ee=F.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX,texture:{sampleType:"uint"}},{binding:1,visibility:GPUShaderStage.VERTEX,texture:{sampleType:"uint"}},{binding:2,visibility:GPUShaderStage.VERTEX,texture:{sampleType:"float"}},{binding:3,visibility:GPUShaderStage.VERTEX,sampler:{type:"filtering"}},{binding:4,visibility:GPUShaderStage.VERTEX,texture:{sampleType:"uint"}}]}),J=F.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}},{binding:1,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}}]}),R=F.createPipelineLayout({bindGroupLayouts:[X,ye,l,Ee]}),D=F.createPipelineLayout({bindGroupLayouts:[X,ye,J,Ee]}),A=(r,f)=>{const g=F.createShaderModule({code:s.depthRZ?Aa(r,"gint-"+f):r});return g.getCompilationInfo&&g.getCompilationInfo().then(h=>{for(const y of h.messages||[])if(y.type==="error"){const M=`WGSL gint-${f}: ${y.lineNum}:${y.linePos} ${y.message}`;s.gpuErrors&&s.gpuErrors.push(M),console.error("[gpu] "+M)}}),g},G=(O|0)>0?Math.min(O|0,Tf):Tf,xe=L?r=>_a(r,G):r=>_a(ib(r),G),ke=`o.pos = vec4f(nd.xy, zc, 1.0);
	o.frag = qpos;`,se=`o.pos = vec4f(nd.xy * 1e-6 + vec2f(2.0, 0.0), zc, 1.0);
	o.frag = qpos;`;os.noFrag&&!cs.includes(ke)&&console.warn("[gint] gintdbg=nofrag: line shader text changed, knob has no effect");const Fe=Ku.back?pb(cs):cs,je=os.flatFs?gb(Fe):Fe;Ku.back&&Fe===cs&&console.warn("[gint] gintback: line shader text changed, knob has no effect");const Je=xe(os.noFrag?je.replace(ke,se):je),T=xe(jd),De=_a(Xd,G),ee=A(Je,"line"),lt=A(De,"stencil"),Qe=A(T,"point"),it=ce?A(co(Je),"line-sb"):null,fe=ce?A(co(De),"stencil-sb"):null,ae=ce?A(co(T),"point-sb"):null,Ie={color:{srcFactor:"src-alpha",dstFactor:"one-minus-src-alpha",operation:"add"},alpha:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"}},$={format:s.depthFormat||"depth24plus-stencil8",depthWriteEnabled:!1,depthCompare:"always"},_=(r,f,g,{ds:h=$,blend:y=Ie,writeMask:M,samples:Q=s.samples||4,fmt:v=ie,lay:Me=R}={})=>F.createRenderPipeline({label:xt(),layout:Me,vertex:{module:r,entryPoint:f},fragment:{module:r,entryPoint:g,targets:[{format:v,blend:y,writeMask:M}]},primitive:{topology:"triangle-list"},...h?{depthStencil:h}:{},multisample:{count:Q}}),H={compare:"always",failOp:"keep",depthFailOp:"keep",passOp:"increment-wrap"},_e={...H,passOp:"decrement-wrap"},he={...$,stencilFront:H,stencilBack:_e,stencilWriteMask:127},ze={...$,stencilFront:{compare:"not-equal",failOp:"keep",depthFailOp:"keep",passOp:"keep"},stencilBack:{compare:"not-equal",failOp:"keep",depthFailOp:"keep",passOp:"keep"},stencilReadMask:127,stencilWriteMask:0},ot={...$,stencilFront:{compare:"equal",failOp:"keep",depthFailOp:"keep",passOp:"keep"},stencilBack:{compare:"equal",failOp:"keep",depthFailOp:"keep",passOp:"keep"},stencilReadMask:127,stencilWriteMask:0},Y={...$,stencilFront:{compare:"always",failOp:"keep",depthFailOp:"keep",passOp:"replace"},stencilBack:{compare:"always",failOp:"keep",depthFailOp:"keep",passOp:"replace"},stencilWriteMask:127},P={...$,stencilFront:{compare:"equal",failOp:"keep",depthFailOp:"keep",passOp:"replace"},stencilBack:{compare:"equal",failOp:"keep",depthFailOp:"keep",passOp:"replace"},stencilReadMask:128,stencilWriteMask:127},C=Sn("gintPick",E,{line:()=>_(ee,"vsPickLine","fsPick",{ds:null,blend:void 0,samples:1,fmt:"rgba8unorm"}),point:()=>_(Qe,"vsPickPoint","fsPickPoint",{ds:null,blend:void 0,samples:1,fmt:"rgba8unorm"}),lineSB:()=>ce?_(it,"vsPickLine","fsPick",{ds:null,blend:void 0,samples:1,fmt:"rgba8unorm",lay:D}):null,pointSB:()=>ce?_(ae,"vsPickPoint","fsPickPoint",{ds:null,blend:void 0,samples:1,fmt:"rgba8unorm",lay:D}):null}),pe=()=>s.clipInfo?.()||null;let U=null;const Re=()=>U??=(()=>{const r=xe(cb),f=xe(ub),g=_a(fb,G);return{line:A(r,"line-clip"),stencil:A(g,"stencil-clip"),point:A(f,"point-clip"),lineSB:ce?A(co(r),"line-clip-sb"):null,stencilSB:ce?A(co(g),"stencil-clip-sb"):null,pointSB:ce?A(co(f),"point-clip-sb"):null,resolve:A(db,"idresolve-clip")}})(),Ce={},le=(r,f)=>{if(!f)return r?[C.lineSB,C.pointSB]:[C.line,C.point];const g=r?"b":"t";if(!Ce[g]){const h=Re(),y={ds:null,blend:void 0,samples:1,fmt:"rgba8unorm",...r?{lay:D}:{}};Ce[g]=bv(`gintPickClip${r?"SB":""}`,()=>[_(r?h.lineSB:h.line,"vsPickLine","fsPick",y),_(r?h.pointSB:h.point,"vsPickPoint","fsPickPoint",y)])}return Ce[g]},ut=!!F.features?.has?.("float32-blendable"),vt=ut?1<<20:2047,Ve=ut?"rgba32float":"rgba16float";ut||console.warn("[gint] no float32-blendable = idfill uses rg16float (fill holes possible in large-fid municipality choropleth)");const At=(r,f)=>F.createRenderPipeline({label:xt(),layout:f,vertex:{module:r,entryPoint:"vsId"},fragment:{module:r,entryPoint:"fsId",targets:[{format:Ve,blend:{color:{srcFactor:"one",dstFactor:"one",operation:"add"},alpha:{srcFactor:"one",dstFactor:"one",operation:"max"}}}]},primitive:{topology:"triangle-list"},multisample:{count:1}}),ht=Sn("gintIdAccum",E,{t:()=>At(lt,R),sb:()=>ce?At(fe,D):null}),Ot=A($d,"idresolve"),mr=F.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"unfilterable-float"}},{binding:1,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"uint"}},{binding:2,visibility:GPUShaderStage.FRAGMENT,buffer:{}}]}),sn=F.createPipelineLayout({bindGroupLayouts:[mr]}),Ii=(r,f,g=Ot)=>F.createRenderPipeline({label:xt(),layout:sn,vertex:{module:g,entryPoint:"vs"},fragment:{module:g,entryPoint:"fs",targets:[{format:ie,blend:Ie}]},primitive:{topology:"triangle-list"},depthStencil:r,multisample:{count:f}}),yr={...$,stencilFront:{compare:"equal",failOp:"keep",depthFailOp:"keep",passOp:"keep"},stencilBack:{compare:"equal",failOp:"keep",depthFailOp:"keep",passOp:"keep"},stencilReadMask:128,stencilWriteMask:0},qa=(r,f,g)=>{const h=g?Re():null,[y,M,Q,v]=f?h?[h.lineSB,h.stencilSB,h.pointSB,D]:[it,fe,ae,D]:h?[h.line,h.stencil,h.point,R]:[ee,lt,Qe,R],Me=h?h.resolve:Ot;return Sn(`gint${f?"SB":""}${g?"Clip":""}${r}x`,E,{stencilFan:()=>_(M,"vsStencil","fsNull",{ds:he,blend:void 0,writeMask:0,samples:r,lay:v}),cover:()=>_(M,"vsFull","fsFill",{ds:ze,samples:r,lay:v}),coverEq:()=>_(M,"vsFull","fsFill",{ds:ot,samples:r,lay:v}),zero:()=>_(M,"vsFull","fsNull",{ds:Y,blend:void 0,writeMask:0,samples:r,lay:v}),occlude:()=>_(M,"vsFull","fsNull",{ds:P,blend:void 0,writeMask:0,samples:r,lay:v}),line:()=>_(y,"vsRender","fsRender",{samples:r,lay:v}),lineTest:()=>_(y,"vsRender","fsRender",{ds:{...$,depthCompare:s.depthRZ?"greater-equal":"less-equal"},samples:r,lay:v}),lineHidden:()=>_(y,"vsRender","fsRender",{ds:{...$,depthCompare:s.depthRZ?"less":"greater"},samples:r,lay:v}),point:()=>_(Q,"vsPoint","fsPoint",{samples:r,lay:v}),idResolve:()=>Ii($,r,Me),idResolveOcc:()=>Ii(yr,r,Me)})},fi=new Map,ui=(r,f,g=!1)=>{const h=`${f?"b":"t"}#${r}${g?"#c":""}`;let y=fi.get(h);return y||(y=qa(r,f,g),fi.set(h,y)),y};ui(s.samples||4,!1),ce&&ui(s.samples||4,!0),E&&s.gintWarm>0&&setTimeout(()=>{const r=s.samples||4,f=["lineTest","lineHidden","line"],g=performance.now(),h=r>1?[ui(r,ce),ui(1,ce)]:[ui(1,ce)];Promise.all(h.map(y=>Fd(y,F,f))).then(y=>{const M=y.reduce((v,Me)=>v+Me.made,0),Q=y.reduce((v,Me)=>v+Me.asked,0);console.log(`[gint/gpu] warm lines: ${M}/${Q} in ${performance.now()-g|0} ms`)}).catch(()=>{})},s.gintWarm);const We={width:0,height:0,dpr:1,cam:null,lastViewBbox:null};let Zt=-1,Ni=NaN,Bn=NaN,Fn=null,hr=null,vo=NaN,Pl=NaN,Jt=!1,$n=0,mo=null,bo=!1;const di=F.createTexture({size:[1,1],format:"r32uint",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),ms=F.createTexture({size:[1,1],format:"r16float",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),xo=F.createSampler({magFilter:"linear",minFilter:"linear"}),Sl=1<<17;let Lt=null;const Gn=()=>{if(Lt)return Lt;const r=new Uint32Array(Sl*6);for(let f=0,g=0;f<Sl;f++,g+=6){const h=f*4;r[g]=h,r[g+1]=h+1,r[g+2]=h+2,r[g+3]=h,r[g+4]=h+2,r[g+5]=h+3}return Lt=F.createBuffer({size:r.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST}),F.queue.writeBuffer(Lt,0,r),Lt},pi=r=>{L&&r.setIndexBuffer(Gn(),"uint32")},Yr=(r,f,g,h=1,y=0)=>{if(!L){r.draw(f*6,h,g*6,y);return}for(let M=0;M<f;M+=Sl)r.drawIndexed(Math.min(Sl,f-M)*6,h,0,(g+M)*4,y)};let an=null,Vt=null,gi=0,yo=0,ho=0;function Tn(){return an&&gi===We.width&&yo===We.height||(an&&an.destroy(),an=F.createTexture({size:[We.width,We.height],format:Ve,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),Vt=an.createView(),gi=We.width,yo=We.height,ho++),!0}function jn(r){return r._idrBG&&r._idrGen===ho&&r._idrFid===r.fidStyleTex?r._idrBG:(r._idrGen=ho,r._idrFid=r.fidStyleTex,r._idrBG=r.fidStyleTex?F.createBindGroup({layout:mr,entries:[{binding:0,resource:Vt},{binding:1,resource:r.fidStyleTex.createView()},{binding:2,resource:{buffer:r.idRBuf}}]}):null)}const vi=r=>!!r.fidStyleTex&&r.polyEdges>0&&!r.fillOff&&!!r.arcTex&&r.fidStyleCount<=vt,ar=new WeakMap,Bl=r=>{const f=F.createBuffer({size:Math.max(4,r.byteLength),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});return Qd(r,g=>F.queue.writeBuffer(f,0,g)),f},_n=(r,f)=>(ce&&f&&f.byteLength<=N&&ar.set(r,Bl(f)),r),Kr=r=>{if(!r)return;const f=ar.get(r);f&&(f.destroy(),ar.delete(r)),r.destroy()},zn=r=>ce&&(!r.arcTex||ar.has(r.arcTex))&&(!r.metaTex||ar.has(r.metaTex))&&(!r.metaTexB||ar.has(r.metaTexB))&&(!r.ptTex||ar.has(r.ptTex))&&(!r.ptMetaTex||ar.has(r.ptMetaTex))&&(r.lodTiers??[]).every(f=>ar.has(f.tex)),Fl=new WeakMap,wo=new WeakMap,Mr=(r,f,g)=>{if(r){const M=ar.get(f),Q=ar.get(g);if(M&&Q){let v=wo.get(M);v||wo.set(M,v=new WeakMap);let Me=v.get(Q);return Me||v.set(Q,Me=F.createBindGroup({layout:J,entries:[{binding:0,resource:{buffer:M}},{binding:1,resource:{buffer:Q}}]})),Me}}let h=Fl.get(f);h||Fl.set(f,h=new WeakMap);let y=h.get(g);return y||h.set(g,y=F.createBindGroup({layout:l,entries:[{binding:0,resource:f.createView({dimension:"2d-array"})},{binding:1,resource:g.createView({dimension:"2d-array"})}]})),y};function Po(r,f,g){const h=r.pivotTex||di,y=r.fidStyleTex||di,M=r.compTex||di,Q=f||ms.createView(),v=g||xo,Me=[h,y,f||ms,v,M];return r._auxBG&&r._auxKey&&r._auxKey.every((qe,Ne)=>qe===Me[Ne])?r._auxBG:(r._auxKey=Me,r._auxBG=F.createBindGroup({layout:Ee,entries:[{binding:0,resource:h.createView()},{binding:1,resource:y.createView()},{binding:2,resource:Q},{binding:3,resource:v},{binding:4,resource:M.createView()}]}))}function So(r,f,g,h,y){const M=F.createTexture({size:[f,g],format:h,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});return F.queue.writeTexture({texture:M},r,{bytesPerRow:f*y*4,rowsPerImage:g},[f,g]),M}const Or=(r,f,g,h,y=0)=>yb(F,r,f,g,h,G,y);function Yn(r,f){return _n(Or(r,Bd,"rgba32uint",4,f),r)}function qi(r,f){const{gintData:g}=r,{arcBuffer:h,pointBuffer:y}=g;if(Kr(r.arcTex),r.arcTex=null,h?.length){const M=new Uint32Array(h.buffer,h.byteOffset,h.byteLength/4);r.arcTex=_n(Or(M,Di,"rg32uint",2),M)}if(Kr(r.metaTex),r.metaTex=null,r.totalEdges=f.base.edgeCount,r.polyEdges=f.base.polyEdgeCount,r.polyEdgeByFid=f.base.polyEdgeByFid,r.metaChunks=f.base.chunks,r.span=[f.base.spanX??-1,f.base.spanY??-1],r.polyBboxByFid=f.polyBboxByFid,r.outlineZoom=f.outlineZoom,r.fillOff=f.fillOff,r.lowFill=!!f.lowFill,console.debug("[gint/gpu] edges=%d chunks=%d",r.totalEdges,r.metaChunks?.length??0),r.totalEdges>0&&(r.metaTex=Yn(f.base.metaU32,r.totalEdges)),r.pivotTex&&(r.pivotTex.destroy(),r.pivotTex=null),r.pivotW=0,f.pivot&&f.pivot.w<=Di&&(r.pivotTex=So(f.pivot.px,f.pivot.w,f.pivot.h,"rgba32uint",4),r.pivotW=f.pivot.w),r.compTex&&(r.compTex.destroy(),r.compTex=null),r.compW=0,r.pivotTex&&f.comp&&f.comp.w<=Di&&(r.compTex=So(f.comp.keys,f.comp.w,f.comp.h,"r32uint",1),r.compW=f.comp.w),Kr(r.metaTexB),r.metaTexB=null,r.totalEdgesB=0,r.polyEdgesB=0,r.spanB=[-1,-1],r.subB=null,f.boundary&&(r.totalEdgesB=f.boundary.edgeCount,r.polyEdgesB=f.boundary.polyEdgeCount,r.spanB=[f.boundary.spanX??-1,f.boundary.spanY??-1],r.subB=f.boundary.sub??null,r.metaTexB=Yn(f.boundary.metaU32,f.boundary.edgeCount)),Kr(r.ptTex),r.ptTex=null,Kr(r.ptMetaTex),r.ptMetaTex=null,y?.length){const M=new Uint32Array(y.buffer,y.byteOffset,y.byteLength/4);r.totalPoints=M.length/2,r.ptTex=_n(Or(M,Di,"rg32uint",2),M);const Q=g.point.subarray(0,r.totalPoints);r.ptMetaTex=_n(Or(Q,Di,"r32uint",1),Q)}else r.totalPoints=0;r.lodTiers?.length&&r.lodTiers.forEach(M=>Kr(M.tex)),r.lodTiers=[],r.tiersDone=!1}function mi(r,{weightHist:f=null}={}){const{gintData:g}=r,h=g?.arcBuffer,y=r.tierGen=(r.tierGen??0)+1;if(!h?.length||r.totalEdges<=U1.minEdges){r.tiersDone=!0;return}let M=null;const Q=()=>{const Me=new Set((r.lodTiers??[]).map(Wt=>Wt.minW)),qe=C1(g,r.totalEdges,f,Me),Ne=r.lastDrawData?.lodRank??0,wt=qe.filter(Wt=>Wt<=Ne),me=wt.length?Math.max(...wt):null;return[...me!=null?[me]:[],...qe.filter(Wt=>Wt!==me).reverse()]};r.tiersDone=!1;const v=()=>{if(y!==r.tierGen||r.gintData?.arcBuffer!==h)return;if(Jt){setTimeout(v,120);return}M??=Q();const Me=M.shift();if(Me==null){r.tiersDone=!0,postMessage({action:"tiers",layer:r.id,tiers:r.lodTiers.map(Ne=>({minW:Ne.minW,edgeCount:Ne.edgeCount}))}),p?.();return}const qe=E1(g,Me,r.polyBboxByFid);qe.edgeCount&&(r.lodTiers.push({minW:qe.minW,edgeCount:qe.edgeCount,chunks:qe.chunks,tex:Yn(qe.metaU32,qe.edgeCount)}),r.lodTiers.sort((Ne,wt)=>Ne.minW-wt.minW)),setTimeout(v,0)};setTimeout(v,0)}function Gl(r){for(const f of["arcTex","metaTex","metaTexB","ptTex","ptMetaTex","pivotTex","compTex"])Kr(r[f]),r[f]=null;r.lodTiers?.length&&r.lodTiers.forEach(f=>Kr(f.tex)),r.lodTiers=[],r.metaChunks=null,r.totalEdgesB=r.polyEdgesB=0,r.pivotW=0,r.compW=0}function Bo(r,f,g){const h=f instanceof Uint32Array?f:new Uint32Array(f);if(!g||h.length<g*4){Vi(r);return}const y=Math.min(4096,Di),M=Math.ceil(g/y);r.fidStyleTex&&r.fidStyleTex.destroy();const Q=new Uint32Array(y*M*4);Q.set(h.subarray(0,g*4)),r.fidStyleTex=So(Q,y,M,"rgba32uint",4),r.fidStyleW=y,r._fidStyleH=M,r.fidStyleCount=g,r._fidStyleData={u32:h,count:g}}function Vi(r){r.fidStyleTex&&r.fidStyleTex.destroy(),r.fidStyleTex=null,r.fidStyleW=0,r._fidStyleH=0,r.fidStyleCount=0,r._fidStyleData=null,Tl(r)}let bs=null;const Tl=r=>{r._exprJob&&(r._exprJob.destroy(),r._exprJob=null)};async function xs(r,f){if(!f?.prog||!(f.count>0))return Vi(r),r.idOverlapMode=!!f?.overlap,te(),null;bs||=mb(F,{texW:Math.min(4096,Di)});const g=await bs.create(f.prog,f);Tl(r),r._exprJob=g;const h=g.texW,y=g.H;return(!r.fidStyleTex||r.fidStyleW!==h||r._fidStyleH!==y)&&(r.fidStyleTex&&r.fidStyleTex.destroy(),r.fidStyleTex=F.createTexture({size:[h,y],format:"rgba32uint",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST})),g.run({tex:r.fidStyleTex}),r.fidStyleW=h,r._fidStyleH=y,r.fidStyleCount=f.count,r._fidStyleData=null,r.idOverlapMode=!!f.overlap,te(),f.table?g.readback():null}function Va(r,f){const g=r._exprJob;if(!g||!r.fidStyleTex)return null;if(f?.dnum&&g.growDict(f.dnum,f.dcol),f?.rows)for(const[h,y]of f.rows)g.setState(h,y);return g.run({tex:r.fidStyleTex,zoom:f?.zoom}),te(),f?.table?g.readback():Promise.resolve(null)}const Nt=[];let $t=null;const Kn=0,_l=1,rt=2,Fo=3,qt=1792;function Mn(){const r={...ls(),id:null,order:0,slots:new Map,activeKey:null,drawStyle:null,visible:!0,stylesDirty:!0,idOverlapMode:!1,tierGen:0,sbOn:!1,lastDrawData:null,_inRange:!1,_forceLowMove:!1,_budgetSkipped:!1,_pfLineEdges:0,_pfTierW:-1,_pfRuns:-1,_pfChunks:-1,_pfDrawn:0,_pfFbo:0,_pfPickMs:0,_dbg:null,_dbgRing:[],_auxBG:null,_auxKey:null,_idrBG:null,_idrGen:-1,_idrFid:null,gfBuf:F.createBuffer({size:qt*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),gpBuf:F.createBuffer({size:Xn*11,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),styleBuf:F.createBuffer({size:8192,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),idRBuf:F.createBuffer({size:1280,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})};r.frameBG=[0,qt,qt*2,qt*3].map(f=>F.createBindGroup({layout:X,entries:[{binding:0,resource:{buffer:r.gfBuf,offset:f,size:qt}},{binding:1,resource:{buffer:r.styleBuf}}]})),r.gfBufA=F.createBuffer({size:qt*8,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),r.frameBGA=[0,1,2,3,4,5,6,7].map(f=>F.createBindGroup({layout:X,entries:[{binding:0,resource:{buffer:r.gfBufA,offset:f*qt,size:qt}},{binding:1,resource:{buffer:r.styleBuf}}]})),r.paramBG=[];for(let f=0;f<11;f++)r.paramBG.push(F.createBindGroup({layout:ye,entries:[{binding:0,resource:{buffer:r.gpBuf,offset:f*Xn,size:48}}]}));return r}const Ct=r=>{if(r.activeKey==null)return;const f=r.slots.get(r.activeKey)??{};for(const g of Xu)f[g]=r[g];r.slots.set(r.activeKey,f)},Qn=(r,f)=>{for(const g of Xu)r[g]=f[g];r.tierGen=(r.tierGen??0)+1,r===$t&&(Zt=-1),r.lastDrawData=null,r._pfLineEdges=0,r._pfTierW=-1},He=r=>{for(const f of["arcTex","metaTex","metaTexB","ptTex","ptMetaTex","pivotTex","compTex","fidStyleTex"])Kr(r[f]),r[f]=null;r.lodTiers?.length&&r.lodTiers.forEach(f=>Kr(f.tex)),r.lodTiers=[]};function Qr(r,f){f!==r.activeKey&&(Ct(r),Qn(r,r.slots.get(f)??ls()),r.activeKey=r.slots.has(f)?f:null,r.activeKey!=null&&!r.tiersDone&&r.totalEdges>0&&mi(r),te())}function Wi(r,f,g){if(g=g??"user",f){Ct(r);const h=r.slots.get(g);h&&g!==r.activeKey&&He(h),g===r.activeKey&&Gl(r),Qn(r,ls()),r.activeKey=g,r.gintData=B1(f);const y=F1(r.gintData);qi(r,y),mi(r,{weightHist:y.weightHist}),{minZoom:r.minZoom,maxZoom:r.maxZoom}=Yu({arcMeta:r.gintData.arcMeta,minZoom:f.minZoom??null,maxZoom:f.maxZoom??null,precision:f.precision??6}),r.slots.set(g,{})}else if(g===r.activeKey)Gl(r),Qn(r,ls()),r.slots.delete(g),r.activeKey=null;else{const h=r.slots.get(g);h&&(He(h),r.slots.delete(g))}r===$t&&(Zt=-1),r.lastDrawData=null,te()}function Wa(r,f,g){if(g=g??"user",!f)return Wi(r,null,g);const h=r.activeKey;Ct(r);const y=r.slots.get(g);y&&g!==r.activeKey&&He(y),g===r.activeKey&&Gl(r),Qn(r,ls()),r.activeKey=g,r.gintData=f.gint,qi(r,f.artifacts);for(const M of f.tiers??[])M?.edgeCount&&r.lodTiers.push({minW:M.minW,edgeCount:M.edgeCount,chunks:M.chunks,tex:Yn(M.metaU32,M.edgeCount)});r.lodTiers.sort((M,Q)=>M.minW-Q.minW),r.tiersDone=!0,postMessage({action:"tiers",layer:r.id,tiers:r.lodTiers.map(M=>({minW:M.minW,edgeCount:M.edgeCount}))}),{minZoom:r.minZoom,maxZoom:r.maxZoom}=Yu({arcMeta:r.gintData.arcMeta,minZoom:f.minZoom??null,maxZoom:f.maxZoom??null,precision:f.precision??6}),r.slots.set(g,{}),r===$t&&(Zt=-1),r.lastDrawData=null,h!==g&&Qr(r,h),te()}function Ha(r,f){r.drawStyle=f??null,r.stylesDirty=!0,te()}function Xa(r,f){r.visible=!!f,te()}function zl(r,f){f?.table&&f.count>0?(Tl(r),Bo(r,f.table,f.count)):Vi(r),r.idOverlapMode=!!f?.overlap,te()}function En(r,f,g,h){let y=null,M=null;for(const v of r.lodTiers??[])v.minW<=f&&(!y||v.edgeCount<y.edgeCount)&&(y=v),(!M||v.minW<M.minW)&&(M=v);const Q=y?{tex:y.tex,count:y.edgeCount,runs:Cn(y.edgeCount,y.chunks),minW:y.minW}:{tex:g,count:h,runs:Cn(h,r.metaChunks,r.span),minW:0};if(r._pfRuns=Q.runs.length,r._pfChunks=(y?y.chunks:r.metaChunks)?.length??0,!y&&M){let v=0;for(const Me of Q.runs)v+=Me[1];if(v>M.edgeCount*1.5)return{tex:M.tex,count:M.edgeCount,runs:Cn(M.edgeCount,M.chunks),minW:M.minW}}return!y&&!M&&S1(Q),Q}const Cn=(r,f,g=null)=>G1(We.lastViewBbox,r,f,g),Zn=new ArrayBuffer(qt*4),ve=new Float32Array(Zn),Ut=new Uint32Array(Zn),Hi=new Int32Array(Zn);function er(r,f,g,h,y=!1,M=0,Q=null){const v=f>>2,Me=g.depth;ve.set(g.mvp,v),ve[v+16]=g.clipT[0],ve[v+17]=g.clipT[1],ve[v+18]=g.clipT[2],ve[v+19]=g.clipT[3];const qe=(g.origin[0]%360+540)%360-180,Ne=qe*Math.PI/180,wt=_d(g.origin[1])*Math.PI/180;ve[v+20]=Math.cos(Ne),ve[v+21]=Math.sin(Ne),ve[v+22]=Math.cos(wt),ve[v+23]=Math.sin(wt),ve[v+24]=g.eye[0],ve[v+25]=g.eye[1],ve[v+26]=g.eye[2],ve[v+27]=0,ve[v+28]=g.originPt[0],ve[v+29]=g.originPt[1],ve[v+30]=g.originPt[2],ve[v+31]=0,ve[v+32]=qe,ve[v+33]=g.origin[1],ve[v+34]=We.width,ve[v+35]=We.height,Ut[v+36]=Math.round((qe+180)*1e7)>>>0,Ut[v+37]=Math.round((g.origin[1]+90)*1e7)>>>0,Hi[v+38]=Di,Hi[v+39]=Bd;const me=fs(),Wt=g.origin[1]*Math.PI/180;ve[v+40]=g.originZr??0,ve[v+41]=h,ve[v+42]=me?Math.cos(2*Wt):0,ve[v+43]=me?Math.sin(2*Wt):0;const Dt=Q?Q.vbb:We.lastViewBbox;Dt?(Ut[v+44]=Math.max(0,Dt[0]-1e4),Ut[v+45]=Math.max(0,Dt[1]-1e4),Ut[v+46]=Math.min(4294967295,Dt[2]+1e4),Ut[v+47]=Math.min(4294967295,Dt[3]+1e4)):Ut[v+44]=Ut[v+45]=Ut[v+46]=Ut[v+47]=0,Ut[v+48]=!y&&r.pivotTex?1:0,Ut[v+49]=!y&&r.pivotTex&&Dt?1:0,Ut[v+50]=r.pivotW||1,Ut[v+51]=r.fidStyleTex?r.fidStyleW||1:0,ve[v+52]=Me?.logCoef??0,ve[v+53]=Me?.fogFar??1e9,ve[v+54]=Me?.elevScale??0,ve[v+55]=Me?.hasElev??0;const jt=Me?.elevBounds;ve[v+56]=jt?.[0]??0,ve[v+57]=jt?.[1]??0,ve[v+58]=jt?.[2]??1,ve[v+59]=jt?.[3]??1,ve[v+60]=Me?.edgeFade??0,ve[v+61]=me?Math.cos(4*Wt):0,ve[v+62]=me?Math.sin(4*Wt):0,ve[v+63]=me?1:0;const Ft=Me?.meshQ;ve[v+64]=Ft?.[0]??0,ve[v+65]=Ft?.[1]??0,ve[v+66]=Ft?.[2]??1,ve[v+67]=Ft?.[3]??1,ve[v+68]=Me?.meshG??0,ve[v+69]=g.near?.[0]??0,ve[v+70]=g.near?.[1]??0,ve[v+71]=M,ve[v+72]=Q?Q.off[0]:0,ve[v+73]=Q?Q.off[1]:0,ve[v+74]=Q?Q.inv[0]:1,ve[v+75]=Q?Q.inv[1]:1,ve[v+76]=Q?1:0,ve[v+77]=0,ve[v+78]=0,ve[v+79]=0;const Cr=Q?{atlas:Q}:g,Rt=!y&&r.pivotTex?y1(Cr,Dt):null,ur=y?h1(Cr,Dt,w1(r.polyBboxByFid)):null;Rt?(ve[v+128]=Rt.axes[0],ve[v+129]=Rt.axes[1],ve[v+130]=Rt.axes[2],ve[v+131]=Rt.axes[3]):ur&&(ve[v+128]=ur[0],ve[v+129]=ur[1],ve[v+130]=0,ve[v+131]=0),ve[v+132]=Rt?Rt.q[0]:0,ve[v+133]=Rt?Rt.q[1]:0,ve[v+134]=Rt?1:ur?2:0,ve[v+135]=P1,Ut[v+136]=Rt?Rt.big[0]:0,Ut[v+137]=Rt?Rt.big[1]:0,Ut[v+138]=!y&&r.pivotTex&&r.compTex?r.compW||1:0,Ut[v+139]=0;const we=pe();we&&Dr(ve,v+80,g.origin,we,v+140)}function Dr(r,f,g,h,y){const M=ir(g[0],g[1]),Q=Math.min(h.planes.length,6);r.fill(0,f,f+48);const v=h.poly;if(v&&v.edges.length){const qe=[M[0]-v.C[0],M[1]-v.C[1],M[2]-v.C[2]],Ne=Math.min(v.edges.length,xv);r[f+26]=Ne,r[f+27]=v.inverse?1:0,r.set([v.e[0],v.e[1],v.e[2],v.e[0]*qe[0]+v.e[1]*qe[1]+v.e[2]*qe[2],v.n[0],v.n[1],v.n[2],v.n[0]*qe[0]+v.n[1]*qe[1]+v.n[2]*qe[2]],y);for(let wt=0;wt<Ne;wt++)r.set(v.edges[wt],y+8+wt*4)}for(let qe=0;qe<Q;qe++){const[Ne,wt,me,Wt]=h.planes[qe];r[f+qe*4]=Ne,r[f+qe*4+1]=wt,r[f+qe*4+2]=me,r[f+qe*4+3]=Ne*M[0]+wt*M[1]+me*M[2]-Wt}r[f+24]=Q;const Me=as(h.st,g);r.set([...Me.F,0,...Me.X,0,...Me.Y,0,...Me.E,Me.c,...Me.EO,0],f+28)}const bi=new ArrayBuffer(Xn*11),wr=new Float32Array(bi),xi=new Int32Array(bi);function cr(r,{width:f=0,widthAdd:g=0,radius:h=0,hidden:y=0,dpr:M=null,fidW:Q=0,activeId:v=-1,pass:Me=0,color:qe=null}={}){const Ne=r*(Xn>>2);wr[Ne]=f,wr[Ne+1]=g,wr[Ne+2]=h,wr[Ne+3]=M??y,xi[Ne+4]=v,xi[Ne+5]=Me,xi[Ne+7]=0,Q?wr[Ne+6]=Q:xi[Ne+6]=0,qe?(wr[Ne+8]=qe[0],wr[Ne+9]=qe[1],wr[Ne+10]=qe[2],wr[Ne+11]=qe[3]):wr[Ne+8]=wr[Ne+9]=wr[Ne+10]=wr[Ne+11]=0}const yi=new Float32Array(2048);function Ml(r,f){const g=f.styleTable??ju,h=f.dashTable??p1;yi.set(g,0);for(let y=0;y<256;y++)yi[1024+y*4]=h[y*2],yi[1024+y*4+1]=h[y*2+1];F.queue.writeBuffer(r.styleBuf,0,yi),r.stylesDirty=!1}let El=0,Cl=0,Er=null;function ys(r,f,g=!1){const h=s.frameInfo();if(!h){for(const Q of Nt)hi(Q,r,"noFrame");return}We.width=h.w,We.height=h.h,We.dpr=r.dpr||1;const y=mo;if(g&&y){for(const Q of Nt)Go(Q,r,h,f);return}const M=!y||y.center[0]!==r.center[0]||y.center[1]!==r.center[1]||y.zoom!==r.zoom||y.pitch!==r.pitch||y.bearing!==r.bearing;mo={center:[r.center[0],r.center[1]],zoom:r.zoom,pitch:r.pitch,bearing:r.bearing},M?(Jt=!0,clearTimeout(Fn),Fn=null,hr=null,$n=0,Zt!==-1&&(Zt=-1,postMessage({action:"identify",featureId:null,layer:$t?.id??null}))):(Jt=!1,$n=($n??0)+1),Ni=NaN,Bn=NaN;for(const Q of Nt)Go(Q,r,h,f)}function hi(r,f,g){r._dbg={path:g,vis:r.visible,z:+(f.zoom??0).toFixed(2),t:Date.now()%1e5},(r._dbgRing??=[]).push(`${g[0]}${r.visible?"":"!"}z${(f.zoom??0).toFixed(1)}w${r._pfTierW??"?"}e${(r._pfLineEdges??0)/1e3|0}k`),r._dbgRing.length>90&&r._dbgRing.shift()}function Go(r,f,g,h){if(r.sbOn=zn(r),!r.visible&&!r.polyBboxByFid&&r.totalPoints===0){hi(r,f,"hidden"),r._inRange=!1,r.lastDrawData=null;return}const y=r.drawStyle?.moveBudget??25e4;if($n>=4?r._forceLowMove=!1:(r._pfLineEdges??0)>y&&(r._forceLowMove=!0),r._forceLowMove){const v=r.metaTexB&&r.totalEdgesB>0&&r.totalEdgesB<=y,Me=(r.polyBboxByFid?.size??0)>0&&(!r.fillOff||r.lowFill)&&r.polyEdgesB>0&&r.polyEdgesB<=y*8;if(!v&&!Me){hi(r,f,"budget"),r.lastDrawData=null,r._budgetSkipped=!0;return}Jt||p?.()}const M={cam:f,...r.drawStyle||{}};if(r._forceLowMove&&(M._forceLow=!0),!Wu(r,M)){hi(r,f,"range"),r._inRange=!1,r.lastDrawData=null,r._pfLineEdges=0,r._pfTierW=-1;return}if(r._inRange=!0,r.totalEdges===0&&r.totalPoints===0){r.lastDrawData=null,r._pfLineEdges=0,r._pfTierW=-1;return}r._budgetSkipped=!1;const Q=Hu(We,M);h&&h.terrainDepth&&!M.noDepth&&!os.noDepth&&(Q.depth=h),Qu.moveBias>0&&Q.lodRank!=null&&(Jt||h?.moving)&&(Q.lodRank=Math.min(63,Q.lodRank+Qu.moveBias),p?.()),h&&h.facesInAtlas&&(Q.noFaces=!0),r.visible&&hs(r,Q,g,h),hi(r,f,r.visible?"drew":"invisible"),r.lastDrawData=Q,r===$t&&bo&&(bo=!1,Ll())}function cn(r,f,g=!1){const h=f.styleTable??ju,y=f.zoom??99,M=f.outlineZoom??r.outlineZoom??bb,Q=y<M,v=Jt||($n??99)<4,Me=Q||v&&y<M+1.5||!!f._forceLow,qe=(r.polyBboxByFid?.size??0)>0&&(!r.fillOff||r.lowFill),Ne=f._forceLow?h[3]*.8:h[3]*.8*Math.max(0,Math.min(1,(M+1.2-y)/1.2)),wt=f.fillColor??(qe&&(Me||Ne>.004)?[h[0],h[1],h[2],Ne]:g1),me=!!(r.metaTexB&&r.polyEdgesB>0)&&!g,Wt=me?r.metaTexB:r.metaTex,Dt=me?r.polyEdgesB:r.polyEdges,jt=!f.noFaces&&wt[3]>0&&Dt>0&&r.arcTex&&!(f._forceLow&&Dt>(f.moveBudget??25e4)*8),Ft=!f.noFaces&&!f._forceLow&&vi(r);return{lowZoom:Q,lowZoomEff:Me,moving:v,fc:wt,hasB:me,stTex:Wt,stCount:Dt,doFill:jt,idFill:Ft}}function hs(r,f,g,h){const y=f.depth,M=ui(g.samples||s.samples||4,r.sbOn,!!pe());er(r,Kn*qt,f,f.lodRank??0),er(r,_l*qt,f,0),er(r,rt*qt,f,f.lodRank??0,!0),er(r,Fo*qt,f,0,!0),F.queue.writeBuffer(r.gfBuf,0,Zn),r.stylesDirty&&Ml(r,f);const Q=cn(r,f),{lowZoom:v,lowZoomEff:Me,moving:qe,fc:Ne,hasB:wt,stTex:me,stCount:Wt,doFill:Dt}=Q;!Jt&&qe&&!v&&Me&&p?.();const jt=Q.idFill&&Tn()&&!!jn(r);let Ft=null;if(r.totalEdges>0&&r.arcTex){const Tt=r.lodTiers?.length?r.lodTiers[0]:null;Ft=(f._forceLow?!!(r.metaTexB&&r.totalEdgesB>0&&r.totalEdgesB<=(f.moveBudget??25e4)):Me&&r.metaTexB&&r.polyEdgesB>0&&(Tt?r.totalEdgesB<=Tt.edgeCount*1.5:r.totalEdgesB<=6e5))?{tex:r.metaTexB,count:r.totalEdgesB,runs:null,minW:-2,boundary:!0,sub:_1(r.subB)}:f._forceLow?null:{...En(r,f.lodRank??0,r.metaTex,r.totalEdges),boundary:!1}}!Ft&&f._forceLow&&(r._pfLineEdges=0,r._pfTierW=-4);const Cr=r===$t?Zt:-1,Rt=f.lineWidth??1;cr(Bt.stencil,{}),cr(Bt.fill,{color:Ne}),cr(Bt.line,{width:Rt,activeId:Cr,pass:0,fidW:We.dpr}),cr(Bt.lineHidden,{width:Rt,activeId:Cr,pass:0,hidden:1,fidW:We.dpr}),cr(Bt.hilite,{width:Rt+2,widthAdd:2,radius:f.hiliteWidth||0,activeId:Cr,pass:1,color:f.hiliteColor,fidW:We.dpr}),cr(Bt.maskStencil,{activeId:Cr}),cr(Bt.maskFill,{color:f.maskColor??$u}),cr(Bt.point,{radius:f.ptRadius??1.5,activeId:-1,dpr:We.dpr}),cr(Bt.pointHi,{radius:f.ptRadius??1.5,activeId:Cr,dpr:We.dpr}),F.queue.writeBuffer(r.gpBuf,0,bi);const ur=Po(r,h?.elevView,h?.elevSampler);if(r._pickElev=h?.elevView?[h.elevView,h.elevSampler]:null,jt){Ir[0]=r.fidStyleW||1,Ir[1]=r.fidStyleCount,Ir[2]=r.idOverlapMode?1:0,Ir[3]=0;const Tt=pe();Tt&&(Dr(Ul,4,f.origin,Tt,56),Ul[52]=We.width,Ul[53]=We.height),F.queue.writeBuffer(r.idRBuf,0,Ir);const Pt=g.enc.beginRenderPass({timestampWrites:s.passTS?.("gint"),colorAttachments:[{view:Vt,loadOp:"clear",clearValue:{r:0,g:0,b:0,a:0},storeOp:"store"}]});Pt.setPipeline(r.sbOn?ht.sb:ht.t),Pt.setBindGroup(0,r.frameBG[_l]),Pt.setBindGroup(1,r.paramBG[Bt.stencil]),Pt.setBindGroup(2,Mr(r.sbOn,r.arcTex,r.metaTex)),Pt.setBindGroup(3,ur),Pt.draw(r.polyEdges*3),Pt.end()}const we=g.enc.beginRenderPass({timestampWrites:s.passTS?.("gint"),colorAttachments:[{view:g.colorView,loadOp:"load",storeOp:"store"}],depthStencilAttachment:{view:g.depthView,depthLoadOp:"load",depthStoreOp:"store",stencilLoadOp:"load",stencilStoreOp:"store"}});we.setStencilReference(0),we.setBindGroup(1,r.paramBG[Bt.stencil]),we.setBindGroup(3,ur),pi(we);const ti=!!(y&&(y.elevScale??0)>0&&y.hasElev);if(jt?(we.setPipeline(ti?M.idResolveOcc:M.idResolve),we.setBindGroup(0,jn(r)),we.draw(3)):Dt&&(we.setBindGroup(0,r.frameBG[wt?Fo:_l]),we.setBindGroup(2,Mr(r.sbOn,r.arcTex,me)),we.setPipeline(M.stencilFan),we.draw(Wt*3),ti&&(we.setStencilReference(128),we.setPipeline(M.occlude),we.draw(3),we.setStencilReference(0)),we.setPipeline(M.cover),we.setBindGroup(1,r.paramBG[Bt.fill]),we.draw(3),we.setPipeline(M.zero),we.draw(3)),jt&&we.setBindGroup(3,ur),Ft&&!os.noLines){we.setBindGroup(0,r.frameBG[Ft.boundary?rt:Kn]),we.setBindGroup(2,Mr(r.sbOn,r.arcTex,Ft.tex)),we.setPipeline(y?M.lineTest:M.line),we.setBindGroup(1,r.paramBG[Bt.line]);const Tt=Ft.runs??[[0,Ft.count]],Pt=Ft.runs?Ft.runs.sub:Ft.sub,Zr=Jt||!!(y&&y.moving),Pr=u1(y,Pt,Zr);Pr.skipE7>0&&(er(r,Kn*qt,f,f.lodRank??0,!1,Pr.skipE7),er(r,rt*qt,f,f.lodRank??0,!0,Pr.skipE7),F.queue.writeBuffer(r.gfBuf,0,Zn));const Al=()=>{for(const[Sr,ji]of Tt)Yr(we,ji,Sr);if(Pr.skipE7>0&&Pt)for(let Sr=0;Sr<M1;Sr++){const ji=Pr.N[Sr],Uo=Pt[Sr];if(!(ji<=1||!Uo))for(const[Bi,Ln]of Uo)Yr(we,Ln,Bi,ji,ji<<16)}};let dn=0;for(const Sr of Tt)dn+=Sr[1];Al(),r._pfLineEdges=dn,r._pfSubs=Pr.total,r._pfTierW=Ft.minW??-1,y&&!Zr&&dn<1e5&&(we.setPipeline(M.lineHidden),we.setBindGroup(1,r.paramBG[Bt.lineHidden]),Al())}if(r.totalPoints>0&&r.ptTex&&r.ptMetaTex&&(we.setPipeline(M.point),we.setBindGroup(0,r.frameBG[Kn]),we.setBindGroup(1,r.paramBG[Bt.point]),we.setBindGroup(2,Mr(r.sbOn,r.ptTex,r.ptMetaTex)),Yr(we,r.totalPoints,0)),Cr!==-1&&(r.arcTex||r.ptTex)){const Tt=r.polyEdgeByFid?.get(Cr),Pt=Tt?.[0]??null,Zr=Tt?.[1]??null,Pr=Pt!=null&&Zr>0;if(r.totalEdges>0&&r.metaTex){we.setPipeline(M.line),we.setBindGroup(0,r.frameBG[Kn]),we.setBindGroup(1,r.paramBG[Bt.hilite]),we.setBindGroup(2,Mr(r.sbOn,r.arcTex,r.metaTex));const dn=d1(y,[[0,Pr?Zr:r.totalEdges,r.span?.[0]??-1,r.span?.[1]??-1]])[0];Pr?Yr(we,Zr,Pt,dn,dn<<16):Yr(we,r.totalEdges,0,dn,dn<<16)}r.totalPoints>0&&r.ptTex&&r.ptMetaTex&&(we.setPipeline(M.point),we.setBindGroup(1,r.paramBG[Bt.pointHi]),we.setBindGroup(2,Mr(r.sbOn,r.ptTex,r.ptMetaTex)),Yr(we,r.totalPoints,0)),(f.maskColor??$u)[3]>0&&Pr&&r.metaTex&&(we.setPipeline(M.zero),we.setBindGroup(1,r.paramBG[Bt.maskStencil]),we.draw(3),we.setPipeline(M.stencilFan),we.setBindGroup(0,r.frameBG[Kn]),we.setBindGroup(2,Mr(r.sbOn,r.arcTex,r.metaTex)),we.draw(Zr*3,1,Pt*3),we.setPipeline(M.coverEq),we.setBindGroup(1,r.paramBG[Bt.maskFill]),we.draw(3),we.setPipeline(M.zero),we.draw(3))}we.end()}const kr=new ArrayBuffer(1280),Ir=new Uint32Array(kr),Ul=new Float32Array(kr);function Ll(){Jt=!1;const r=$t;if(!r)return;if(r._pfDrawn=(r._pfDrawn??0)+1,!r.lastDrawData){r._budgetSkipped&&(r._budgetSkipped=!1,$n=4,bo=!0,p?.());return}if(!r.polyBboxByFid&&r.totalPoints===0)return;r.sbOn=zn(r),(!Er||El!==We.width||Cl!==We.height)&&(Er&&Er.destroy(),Er=F.createTexture({size:[We.width,We.height],format:"rgba8unorm",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC}),El=We.width,Cl=We.height,r._pfFbo=(r._pfFbo??0)+1);const f=performance.now(),g=r.lastDrawData,h=12*(We.dpr??1);er(r,0,g,g.lodRank??0),F.queue.writeBuffer(r.gfBuf,0,Zn,0,qt),cr(Bt.pickLine,{width:(g.lineWidth??1)+h}),cr(Bt.pickPoint,{radius:Math.max(g.ptRadius??1.5,h*.5),dpr:We.dpr}),F.queue.writeBuffer(r.gpBuf,Bt.pickLine*Xn,bi,Bt.pickLine*Xn,Xn*2);const y=r._pickElev?s.gintCtx?.():null,M=Po(r,y?.elevView??r._pickElev?.[0]??null,y?.elevSampler??r._pickElev?.[1]??null),Q=F.createCommandEncoder(),v=Q.beginRenderPass({colorAttachments:[{view:Er.createView(),loadOp:"clear",clearValue:{r:0,g:0,b:0,a:0},storeOp:"store"}]});if(v.setBindGroup(0,r.frameBG[Kn]),v.setBindGroup(3,M),pi(v),r.totalEdges>0&&r.metaTex&&r.arcTex){const Me=En(r,g.lodRank??0,r.metaTex,r.totalEdges);v.setPipeline(le(r.sbOn,!!pe())[0]),v.setBindGroup(1,r.paramBG[Bt.pickLine]),v.setBindGroup(2,Mr(r.sbOn,r.arcTex,Me.tex));for(const[qe,Ne]of Me.runs??[[0,Me.count]])Yr(v,Ne,qe)}if(r.totalPoints>0&&r.ptTex&&r.ptMetaTex&&(v.setPipeline(le(r.sbOn,!!pe())[1]),v.setBindGroup(1,r.paramBG[Bt.pickPoint]),v.setBindGroup(2,Mr(r.sbOn,r.ptTex,r.ptMetaTex)),Yr(v,r.totalPoints,0)),v.end(),F.queue.submit([Q.finish()]),r._pfPickMs=(r._pfPickMs??0)+(performance.now()-f),hr){const Me=hr;hr=null,un(Me)}}let fn=null,Jn=null;function un(r){if(r.x===Ni&&r.y===Bn||(Ni=r.x,Bn=r.y,vo=r.x,Pl=r.y,!Er))return;const f=Math.max(0,Math.min(El-1,Math.round(r.x*We.dpr))),g=Math.max(0,Math.min(Cl-1,Math.round(r.y*We.dpr)));if(Jn){Jn.next={data:r};return}fn||(fn=F.createBuffer({size:256,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}));const h=F.createCommandEncoder();h.copyTextureToBuffer({texture:Er,origin:{x:f,y:g}},{buffer:fn,bytesPerRow:256},{width:1,height:1}),F.queue.submit([h.finish()]),Jn={data:r},setTimeout(()=>fn.mapAsync(GPUMapMode.READ).then(()=>{const y=new Uint8Array(fn.getMappedRange(0,4)).slice();fn.unmap();const M=Jn;Jn=null,M&&(Nr(y,M.data),M.next&&(Ni=NaN,un(M.next.data)))}).catch(()=>{Jn=null}),0)}function Nr(r,f){const g=$t;if(!g)return;const h=r[0]|r[1]<<8|r[2]<<16;let y=h===0?null:h-1;if(h===0&&g.gintData?.polyStream&&We.cam){const Q=xf(We.cam,f.x*We.dpr,f.y*We.dpr),v=pe();Q&&!(v&&(yv(v.planes,Q[0],Q[1],0)<0||v.poly&&hv(v.poly,Q[0],Q[1])<0))&&(y=L1(g.gintData.arcBuffer,g.gintData.arcMeta,g.gintData.polyStream,Math.round((Q[0]+180)*1e7),Math.round((Q[1]+90)*1e7),g.polyBboxByFid,We.lastViewBbox,T1(g)))}const M=y??-1;M!==Zt&&(Zt=M,postMessage({action:"identify",featureId:y??null,x:f.x,y:f.y,layer:g.id}),p?.())}function wi(r){const f=$t;if(f){if(!f._inRange){Xi();return}if(!Er&&f.lastDrawData&&!Jt&&Ll(),!We.cam||!f.gintData||Jt){Jt&&(hr=r);return}if(Fn!==null){hr=r;return}un(r),Fn=setTimeout(()=>{Fn=null,hr&&(un(hr),hr=null)},v1)}}function Xi(){clearTimeout(Fn),Fn=null,hr=null,Zt!==-1&&(Zt=-1,postMessage({action:"identify",featureId:null,layer:$t?.id??null}),p?.())}function fr(){if(Zt===-1)return;const r=We.cam?xf(We.cam,vo*We.dpr,Pl*We.dpr):null;postMessage({action:"click",featureId:Zt,x:vo,y:Pl,lng:r?.[0]??null,lat:r?.[1]??null,layer:$t?.id??null})}function be(r){Ct(r);for(const f of r.slots.values())He(f);r.slots.clear(),r.activeKey=null,Gl(r),Vi(r),r.gfBuf.destroy(),r.gpBuf.destroy(),r.styleBuf.destroy(),r.idRBuf.destroy(),r.gfBufA?.destroy(),r._idrA=null,r.gintData=null,r.polyEdgeByFid=null,r.polyBboxByFid=null,r.fillOff=!1,r.lowFill=!1,r.totalEdges=r.totalPoints=r.polyEdges=0,r.lastDrawData=null}function Un(){for(const r of Nt)be(r);Nt.length=0,$t=null,Zt=-1,Er&&(Er.destroy(),Er=null),fn&&(fn.destroy(),fn=null),an&&(an.destroy(),an=null);for(const r of $i.values())r.stTex.destroy(),r.idTex?.destroy();$i.clear(),di.destroy(),ms.destroy()}const Pi=new WeakMap;function To(r){const f=r.gintData,g=f?.arcBuffer,h=r.lastDrawData?.lodRank;if(!f||!g?.length||!f.arcMeta||h==null||r.totalEdges>3e6)return-1;let y=Pi.get(g);if(y===void 0){try{y=z1(f.arcMeta,f.polyStream,f.lineStream,new Uint32Array(g.buffer,g.byteOffset,g.byteLength/4))}catch{y=null}Pi.set(g,y)}return y?Math.max(0,y.hist[Math.max(0,Math.min(63,Math.round(h)))]-y.nUsages):-1}function $a(r){return{kept:To(r),drawn:r._pfDrawn??0,fbo:r._pfFbo??0,pickMs:r._pfPickMs??0,sb:ce?r.sbOn?1:0:-1,quad4:L?1:0,rank:r.lastDrawData?.lodRank??-1,tierW:r._pfTierW??-1,edges:r._pfLineEdges??0,dbg:r._dbg??null,ring:(r._dbgRing??[]).slice(-40).join(" "),style:r.drawStyle?{oz:r.drawStyle.outlineZoom,mb:r.drawStyle.moveBudget,nd:r.drawStyle.noDepth,lw:r.drawStyle.lineWidth}:null,tiers:r.lodTiers?.length??0,tiersDone:!!r.tiersDone,total:r.totalEdges,expr:r._exprJob?1:0,layers:Math.max(r.arcTex?.depthOrArrayLayers??0,r.metaTex?.depthOrArrayLayers??0,r.ptTex?.depthOrArrayLayers??0),layerH:G,sbLimit:N,runs:r._pfRuns??-1,chunks:r._pfChunks??-1,subs:r._pfSubs??0,vb:We.lastViewBbox}}function ws(r){return{set:(f,g)=>Wi(r,f,g),setSlot:f=>Qr(r,f),setBaked:(f,g)=>Wa(r,f,g),style:f=>Ha(r,f),setVisible:f=>Xa(r,f),paint:f=>zl(r,f),paintExpr:f=>xs(r,f),exprState:f=>Va(r,f),stats:()=>$a(r),range:()=>({minZoom:r.minZoom??null,maxZoom:r.maxZoom??null}),activate:()=>{$t!==r&&($t=r,Zt=-1)},setOrder:f=>{const g=Nt.indexOf(r);if(g<0)return;Nt.splice(g,1),r.order=f;const h=Nt.findIndex(y=>y.order>f);Nt.splice(h<0?Nt.length:h,0,r),te()},remove:()=>{const f=Nt.indexOf(r);f<0||(Nt.splice(f,1),be(r),$t===r&&($t=Nt.length?Nt[Nt.length-1]:null,Zt=-1),te())}}}let ja=0;function _o({id:r=null,order:f=null}={}){const g=Mn();g.id=r,g.order=f??++ja;const h=Nt.findIndex(y=>y.order>g.order);return Nt.splice(h<0?Nt.length:h,0,g),$t=g,Zt=-1,Se++,ws(g)}const zo={format:"stencil8",depthWriteEnabled:!1,depthCompare:"always"},Ps=(r,f,g,h,y,M,Q)=>F.createRenderPipeline({label:xt(),layout:y,vertex:{module:r,entryPoint:f},fragment:{module:r,entryPoint:g,targets:[{format:"rgba8unorm",blend:M,writeMask:Q}]},primitive:{topology:"triangle-list"},depthStencil:h,multisample:{count:1}}),Mo=new Map,Ya=r=>{let f=Mo.get(r);if(!f){const[g,h]=r?[fe,D]:[lt,R],y={compare:"not-equal",failOp:"keep",depthFailOp:"keep",passOp:"keep"};f=Sn(`gintAtlas${r?"SB":""}`,E,{stencilFan:()=>Ps(g,"vsStencil","fsNull",{...zo,stencilFront:H,stencilBack:_e,stencilWriteMask:255},h,void 0,0),cover:()=>Ps(g,"vsFull","fsFill",{...zo,stencilFront:y,stencilBack:y,stencilReadMask:255,stencilWriteMask:0},h,Ie,void 0),idResolve:()=>F.createRenderPipeline({label:xt(),layout:sn,vertex:{module:Ot,entryPoint:"vs"},fragment:{module:Ot,entryPoint:"fs",targets:[{format:"rgba8unorm",blend:Ie}]},primitive:{topology:"triangle-list"},depthStencil:zo,multisample:{count:1}})}),Mo.set(r,f)}return f},$i=new Map;function qr(r){let f=$i.get(r);if(!f){const g=F.createTexture({size:[r,r],format:"stencil8",usage:GPUTextureUsage.RENDER_ATTACHMENT});f={stTex:g,stView:g.createView(),idTex:null,idView:null,gen:0},$i.set(r,f)}return f}function Rl(r,f){return r.idTex||(r.idTex=F.createTexture({size:[f,f],format:Ve,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),r.idView=r.idTex.createView(),r.gen++),r.idView}function Eo(r,f,g){const h=r._idrA??=new Map,y=h.get(g);if(y&&y.gen===f.gen&&y.fid===r.fidStyleTex)return y.bg;const M=F.createBindGroup({layout:mr,entries:[{binding:0,resource:Rl(f,g)},{binding:1,resource:r.fidStyleTex.createView()},{binding:2,resource:{buffer:r.idRBuf}}]});return h.set(g,{gen:f.gen,fid:r.fidStyleTex,bg:M}),M}function Co(r,{enc:f,view:g,size:h,win:y,index:M,vp:Q}){if(!We.width)return 0;const v=qr(h),qe=y[0]<-180||y[0]+y[2]>180?null:[Math.round((y[0]+180)*1e7),Math.round((Math.max(-90,y[1])+90)*1e7),Math.round((y[0]+y[2]+180)*1e7),Math.round((Math.min(90,y[1]+y[3])+90)*1e7)],Ne=s.gintCtx?.();let wt=0;for(const me of Nt){if(!me.visible||(me.polyBboxByFid?.size??0)===0||!me.arcTex)continue;const Wt={cam:r,...me.drawStyle||{}};if(me._forceLowMove&&(Wt._forceLow=!0),!Wu(me,Wt)||me.totalEdges===0)continue;const Dt=Hu(We,Wt),jt=cn(me,Dt,!0),Ft=jt.idFill&&!!me.fidStyleTex;if(!Ft&&!jt.doFill)continue;me.sbOn=zn(me);let Rt=(Dt.origin[0]%360+540)%360-180-y[0];Rt-=360*Math.round((Rt-y[2]/2)/360);const ur={off:[Rt,Dt.origin[1]-y[1]],inv:[1/y[2],1/y[3]],vbb:qe};er(me,0,Dt,0,!1,0,ur),er(me,qt,Dt,0,!0,0,ur),F.queue.writeBuffer(me.gfBufA,M*2*qt,Zn,0,qt*2),me.stylesDirty&&Ml(me,Dt);const we=Po(me,Ne?.elevView,Ne?.elevSampler),ti=Ya(me.sbOn);if(Ft){Ir[0]=me.fidStyleW||1,Ir[1]=me.fidStyleCount,Ir[2]=me.idOverlapMode?1:0,Ir[3]=0,F.queue.writeBuffer(me.idRBuf,0,Ir);const Pt=f.beginRenderPass({colorAttachments:[{view:Rl(v,h),loadOp:"clear",clearValue:{r:0,g:0,b:0,a:0},storeOp:"store"}]});Q&&Pt.setViewport(Q[0],0,Q[1],h,0,1),Pt.setPipeline(me.sbOn?ht.sb:ht.t),Pt.setBindGroup(0,me.frameBGA[M*2]),Pt.setBindGroup(1,me.paramBG[Bt.stencil]),Pt.setBindGroup(2,Mr(me.sbOn,me.arcTex,me.metaTex)),Pt.setBindGroup(3,we),Pt.draw(me.polyEdges*3,2),Pt.end()}else cr(Bt.fill,{color:jt.fc}),F.queue.writeBuffer(me.gpBuf,Bt.fill*Xn,bi,Bt.fill*Xn,Xn);const Tt=f.beginRenderPass({colorAttachments:[{view:g,loadOp:"load",storeOp:"store"}],depthStencilAttachment:{view:v.stView,stencilLoadOp:"clear",stencilClearValue:0,stencilStoreOp:"discard"}});Tt.setStencilReference(0),Q&&Tt.setViewport(Q[0],0,Q[1],h,0,1),Ft?(Tt.setPipeline(ti.idResolve),Tt.setBindGroup(0,Eo(me,v,h)),Tt.draw(3)):(Tt.setBindGroup(0,me.frameBGA[M*2+(jt.hasB?1:0)]),Tt.setBindGroup(1,me.paramBG[Bt.stencil]),Tt.setBindGroup(2,Mr(me.sbOn,me.arcTex,jt.stTex)),Tt.setBindGroup(3,we),Tt.setPipeline(ti.stencilFan),Tt.draw(jt.stCount*3,2),Tt.setPipeline(ti.cover),Tt.setBindGroup(1,me.paramBG[Bt.fill]),Tt.draw(3)),Tt.end(),wt++}return wt}const Si=()=>`${Se}|${Jt||($n??99)<4?1:0}|${Nt.map(r=>r._forceLowMove?1:0).join("")}`,ei=_o();return{set:ei.set,setSlot:ei.setSlot,setBaked:ei.setBaked,style:ei.style,setVisible:ei.setVisible,paint:ei.paint,stats:ei.stats,activate:ei.activate,draw:ys,drawn:Ll,move:wi,leave:Xi,click:fr,dispose:Un,addLayer:_o,bakeFaces:Co,bakeSig:Si}}var zb=Object.freeze({__proto__:null,createGintLayerGPU:hb,createRendererGPU:nb});export{zb as b,go as r};
