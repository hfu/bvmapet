const h={MAP_READ:1,COPY_DST:8,UNIFORM:64,STORAGE:128},$={COPY_SRC:1,COPY_DST:2,TEXTURE_BINDING:4,RENDER_ATTACHMENT:16},O={VERTEX:1,FRAGMENT:2},V=512,ye=64,xe={rgb:0,classification:1,intensity:2,elevation:3,ground:4,heightAboveGround:5},we=`
struct Uni {
	mvp: mat4x4f,                    // mvp·T(origin)（倍精度で掛けてから f32）
	origin: vec3f, spacing: f32,     // 節の原点（単位球）・この節の点の間隔（世界単位）
	eye: vec3f, focal: f32,          // 目（単位球）・焦点距離（px）
	vp: vec2f, ddim: vec2f,          // 描画面（device px）・本体の深度テクスチャの大きさ
	elev: vec2f, intRange: vec2f,    // 段彩の範囲（m）・強度の範囲
	size: f32, atten: f32, maxRad: f32, opacity: f32,
	lift: f32, liftM: f32, logCoef: f32, eps: f32,
	mode: u32, depthOn: u32, hasRgb: u32, pad: u32,
	gLon: vec3f, gndN: f32,          // 節の原点からの変位（世界単位）→ 経度の差（度）の行・地面アトラスの窓の数（0..4）
	gLat: vec3f, gSplit: f32,        // 同じく緯度の行・左右 2 枚のアトラス（1＝左半分）
	elevUV: vec4f,                   // 標高アトラス：uv＝xy ＋ 経緯度の差 × zw（原点の分は倍精度で前計算）
	gw: array<vec4f, 4>,             // 地面アトラスの窓 k：uv＝xy ＋ 経緯度の差 × zw（細かい順）
	gp: vec4f,                       // x＝標高アトラスあり・y＝点の間隔（度・ミップの段を選ぶ）
};
@group(0) @binding(0) var<uniform> U: Uni;
@group(0) @binding(1) var dep: texture_2d<f32>;
// 本体の地面（共通化 段 3）＝同じ GPUDevice の地面アトラス（前乗算 RGBA・v は北が 0）と標高アトラス（r16float・m）
@group(0) @binding(2) var gSamp: sampler;
@group(0) @binding(3) var gTex0: texture_2d<f32>;
@group(0) @binding(4) var gTex1: texture_2d<f32>;
@group(0) @binding(5) var gTex2: texture_2d<f32>;
@group(0) @binding(6) var gTex3: texture_2d<f32>;
@group(0) @binding(7) var eTex: texture_2d<f32>;
@group(1) @binding(0) var<storage, read> P: array<f32>;     // 位置（原点相対・x y z）
@group(1) @binding(1) var<storage, read> RGB: array<u32>;   // 色（rgba8・無い層は 1 語のダミー）
@group(1) @binding(2) var<storage, read> INT: array<u32>;   // 強度（u16 を 2 つずつ）
@group(1) @binding(3) var<storage, read> CLS: array<u32>;   // 分類（u8 を 4 つずつ）
@group(1) @binding(4) var<storage, read> ELEV: array<f32>;  // 標高（m）
fn inWin(uv: vec2f) -> bool { return all(uv >= vec2f(0.0)) && all(uv <= vec2f(1.0)); }
fn gUV(uv: vec2f) -> vec2f { var t = vec2f(uv.x, 1.0 - uv.y); if (U.gSplit > 0.5) { t.x = clamp(t.x * 0.5, 0.002, 0.498); } return t; }
fn gLod(span: f32, dim: f32) -> f32 { return max(0.0, log2(max(1e-12, U.gp.y * dim / max(1e-12, span)))); }
// 地面アトラスの色（点を含む一番細かい窓・前乗算）＝a は覆いの濃さ（0＝何も描いていない所）
fn groundAt(dll: vec2f) -> vec4f {
	let n = U.gndN;
	let u0 = U.gw[0].xy + dll * U.gw[0].zw;
	if (n > 0.5 && inWin(u0)) { return textureSampleLevel(gTex0, gSamp, gUV(u0), gLod(1.0 / U.gw[0].w, f32(textureDimensions(gTex0).y))); }
	let u1 = U.gw[1].xy + dll * U.gw[1].zw;
	if (n > 1.5 && inWin(u1)) { return textureSampleLevel(gTex1, gSamp, gUV(u1), gLod(1.0 / U.gw[1].w, f32(textureDimensions(gTex1).y))); }
	let u2 = U.gw[2].xy + dll * U.gw[2].zw;
	if (n > 2.5 && inWin(u2)) { return textureSampleLevel(gTex2, gSamp, gUV(u2), gLod(1.0 / U.gw[2].w, f32(textureDimensions(gTex2).y))); }
	let u3 = U.gw[3].xy + dll * U.gw[3].zw;
	if (n > 3.5 && inWin(u3)) { return textureSampleLevel(gTex3, gSamp, gUV(u3), gLod(1.0 / U.gw[3].w, f32(textureDimensions(gTex3).y))); }
	return vec4f(0.0);
}
struct VO { @builtin(position) pos: vec4f, @location(0) col: vec4f, @location(1) p: vec2f, @location(2) rad: f32, @location(3) w: f32 }
fn ramp(t0: f32) -> vec3f {   // 標高の段彩（青→緑→黄→赤）＝copc-gl.ts と同じ
	let t = clamp(t0, 0.0, 1.0);
	if (t < 0.33) { return mix(vec3f(0.17, 0.35, 0.75), vec3f(0.20, 0.65, 0.35), t / 0.33); }
	if (t < 0.66) { return mix(vec3f(0.20, 0.65, 0.35), vec3f(0.95, 0.85, 0.25), (t - 0.33) / 0.33); }
	return mix(vec3f(0.95, 0.85, 0.25), vec3f(0.80, 0.22, 0.15), (t - 0.66) / 0.34);
}
fn clsColor(k: u32) -> vec3f {   // ASPRS LAS 1.4 の分類
	switch k {
		case 2u: { return vec3f(0.63, 0.47, 0.30); }
		case 3u: { return vec3f(0.62, 0.84, 0.45); }
		case 4u: { return vec3f(0.35, 0.70, 0.30); }
		case 5u: { return vec3f(0.13, 0.50, 0.18); }
		case 6u: { return vec3f(0.90, 0.35, 0.25); }
		case 7u, 18u: { return vec3f(0.85, 0.20, 0.85); }
		case 9u: { return vec3f(0.20, 0.45, 0.90); }
		case 10u: { return vec3f(0.45, 0.35, 0.55); }
		case 11u: { return vec3f(0.55, 0.55, 0.58); }
		case 17u: { return vec3f(0.95, 0.65, 0.20); }
		default: { return vec3f(0.72, 0.72, 0.72); }
	}
}
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) i: u32) -> VO {
	var o: VO;
	o.pos = vec4f(2.0, 2.0, 2.0, 1.0); o.col = vec4f(0.0); o.p = vec2f(0.0); o.rad = 0.0; o.w = 1.0;   // 画面の外＝描かない
	let p0 = vec3f(P[i * 3u], P[i * 3u + 1u], P[i * 3u + 2u]);
	let pos = p0 + normalize(p0 + U.origin) * U.lift;   // 高さの足し込み（球の法線）
	let d = (pos + U.origin) - U.eye;   // 地平線の向こう（球の裏側）は描かない
	let a = dot(d, d); let b = dot(U.eye, d); let c = dot(U.eye, U.eye) - 1.0; let disc = b * b - a * c;
	if (disc > 0.0) { let s = sqrt(disc); let t0 = (-b - s) / a; if (t0 > 1e-4 && t0 < 1.0 - 1e-4) { return o; } }
	let cpos = U.mvp * vec4f(pos, 1.0);
	if (cpos.w <= 0.0) { return o; }
	var rad = U.size;
	if (U.atten > 0.5) { rad = clamp(0.5 * U.spacing * U.focal / max(1e-9, sqrt(a)), 1.0, U.size * 2.0); }
	rad = min(rad, U.maxRad);
	var corner = vec2f(-1.0, -1.0);
	switch vi { case 1u: { corner = vec2f(1.0, -1.0); } case 2u, 4u: { corner = vec2f(1.0, 1.0); } case 5u: { corner = vec2f(-1.0, 1.0); } default: {} }
	let half = rad + 1.0;   // GL の gl_PointSize＝rad×2＋2 と同じ
	let ndc = cpos.xy / cpos.w;
	o.pos = vec4f(ndc + corner * half * 2.0 / U.vp, 0.0, 1.0);   // z＝0（深度は書かない・GL 向きの mvp の z を WebGPU の [0,1] で切らせない）
	o.p = corner * half; o.rad = rad; o.w = cpos.w;
	var col = vec3f(0.85);
	if (U.mode == 0u) { if (U.hasRgb != 0u) { col = unpack4x8unorm(RGB[i]).rgb; } }
	else if (U.mode == 1u) { col = clsColor((CLS[i >> 2u] >> ((i & 3u) * 8u)) & 0xffu); }
	else if (U.mode == 2u) { let v = f32((INT[i >> 1u] >> ((i & 1u) * 16u)) & 0xffffu); col = vec3f(clamp((v - U.intRange.x) / max(1e-6, U.intRange.y - U.intRange.x), 0.0, 1.0)); }
	else if (U.mode == 3u) { col = ramp((ELEV[i] + U.liftM - U.elev.x) / max(1e-6, U.elev.y - U.elev.x)); }
	else {
		let dll = vec2f(dot(p0, U.gLon), dot(p0, U.gLat));   // 節の原点からの経緯度の差（度）
		if (U.mode == 4u) {   // 地面の色（オルソ等）＝無い所は点の RGB（無ければ灰）
			let g = groundAt(dll);
			var base = vec3f(0.72);
			if (U.hasRgb != 0u) { base = unpack4x8unorm(RGB[i]).rgb; }
			col = g.rgb + base * (1.0 - g.a);
		} else {   // 地面からの高さ（標高アトラス）＝段彩の範囲は m（0..）。アトラスが無ければ標高の段彩
			var h = ELEV[i] + U.liftM;
			let eu = U.elevUV.xy + dll * U.elevUV.zw;
			if (U.gp.x > 0.5 && inWin(eu)) { h = h - textureSampleLevel(eTex, gSamp, eu, 0.0).r; }
			col = ramp((h - U.elev.x) / max(1e-6, U.elev.y - U.elev.x));
		}
	}
	o.col = vec4f(col, U.opacity);
	return o;
}
// 本体の深度（詰めた 24 bit の対数深度・行は下から＝GL）で隠れるか＝splat と同じ
fn occluded(pos: vec2f, w: f32) -> bool {
	if (U.depthOn == 0u) { return false; }
	let uv = vec2f(pos.x / U.vp.x, 1.0 - pos.y / U.vp.y);
	let t = vec2i(clamp(uv * U.ddim, vec2f(0.0), U.ddim - 1.0));
	let c = floor(textureLoad(dep, t, 0).rgb * 255.0 + 0.5);
	let s = dot(c, vec3f(65536.0, 256.0, 1.0)) / 16777215.0;
	let d = 0.5 * log2(max(1.0 + w, 1e-6)) * U.logCoef;
	return s < 1.0 && d > s + U.eps;
}
@fragment fn fs(v: VO) -> @location(0) vec4f {
	let cov = clamp(v.rad + 0.5 - length(v.p), 0.0, 1.0);
	if (cov <= 0.0) { discard; }
	if (occluded(v.pos.xy, v.w)) { discard; }
	let a = v.col.a * cov;
	return vec4f(v.col.rgb * a, a);
}`,_=180/Math.PI,Ue=c=>Math.ceil(c/256)*256;function he(){let c=null,M=null,D=null,B="rgba8unorm",oe=!1,j=!1,N=!1,H=null,K=null,Q=null,G=null,Z=0,F=new ArrayBuffer(0),W=null,ee=null,q=null,ae=null,ie=null,te=[],le=null,ce=null;const ue=new WeakMap,w=new Map,ne=[];let v={mode:"rgb",size:2,attenuation:!0,elevRange:[0,100],intensityRange:[0,65535],opacity:1,lift:0,liftM:0};const re=new Float64Array(16),z=(e,r,s)=>{const f=Math.max(16,Math.ceil(e.byteLength/16)*16),o=c.createBuffer({label:s,size:f,usage:r,mappedAtCreation:!0});return new Uint8Array(o.getMappedRange()).set(new Uint8Array(e.buffer,e.byteOffset,e.byteLength)),o.unmap(),o};async function fe(e,r={},s=null){D=s;const f=globalThis.navigator?.gpu;if(!f)throw new Error("WebGPU is not available (navigator.gpu)");const o=s?.gpuDevice?.()??null;if(!o)throw new Error("map is not drawing with WebGPU (no shared device)");if(c=o,oe=!0,N)return;j=r.depth!==!1,B=f.getPreferredCanvasFormat(),K=c.createBindGroupLayout({label:"copc-u",entries:[{binding:0,visibility:O.VERTEX|O.FRAGMENT,buffer:{type:"uniform",hasDynamicOffset:!0}},{binding:1,visibility:O.FRAGMENT,texture:{sampleType:"float",viewDimension:"2d"}},{binding:2,visibility:O.VERTEX,sampler:{type:"filtering"}},...[3,4,5,6,7].map(d=>({binding:d,visibility:O.VERTEX,texture:{sampleType:"float",viewDimension:"2d"}}))]}),Q=c.createBindGroupLayout({label:"copc-pts",entries:[0,1,2,3,4].map(d=>({binding:d,visibility:O.VERTEX,buffer:{type:"read-only-storage"}}))});const i=c.createShaderModule({code:we,label:"copc"}),p=((await i.getCompilationInfo()).messages||[]).filter(d=>d.type==="error").map(d=>`${d.lineNum}:${d.linePos} ${d.message}`);if(p.length)throw new Error(`copc WGSL: ${p.join("; ")}`);if(N)return;const l={color:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"},alpha:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"}};if(H=await c.createRenderPipelineAsync({label:"copc-draw",layout:c.createPipelineLayout({bindGroupLayouts:[K,Q]}),vertex:{module:i,entryPoint:"vs"},fragment:{module:i,entryPoint:"fs",targets:[{format:B,blend:l}]},primitive:{topology:"triangle-list"}}),N)return;W=c.createTexture({label:"copc-dep0",size:[1,1],format:"rgba8unorm",usage:$.TEXTURE_BINDING|$.COPY_DST}),le=W.createView(),ce=c.createSampler({label:"copc-ground",magFilter:"linear",minFilter:"linear",mipmapFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"}),ee=c.createBuffer({label:"copc-rgb0",size:16,usage:h.STORAGE}),se(64);const m=e.getContext("webgpu");if(!m)throw new Error("webgpu canvas context unavailable");m.configure({device:c,format:B,alphaMode:"premultiplied",usage:$.RENDER_ATTACHMENT|$.COPY_SRC}),M=m}function se(e){if(e<=Z)return;let r=Math.max(64,Z);for(;r<e;)r*=2;G?.destroy(),G=c.createBuffer({label:"copc-ub",size:r*V,usage:h.UNIFORM|h.COPY_DST}),Z=r,F=new ArrayBuffer(r*V)}const I=e=>{if(e)for(const r of e.bufs)r.destroy()};function ge(e){if(e.type==="probe"){ne.push(e.id),D?.requestDraw?.();return}if(!(!c||!M)){if(e.type==="layer"){I(w.get(e.q));let r=null;if(e.rgb){const o=new Uint32Array(e.n);for(let i=0,g=0;i<e.n;i++,g+=3)o[i]=4278190080|e.rgb[g+2]<<16|e.rgb[g+1]<<8|e.rgb[g];r=z(o,h.STORAGE,"copc-rgb")}const s=[z(e.pos,h.STORAGE,"copc-pos"),z(e.intensity,h.STORAGE,"copc-int"),z(e.cls,h.STORAGE,"copc-cls"),z(e.elev,h.STORAGE,"copc-elev")];r&&s.push(r);const f=c.createBindGroup({layout:Q,entries:[{binding:0,resource:{buffer:s[0]}},{binding:1,resource:{buffer:r??ee}},{binding:2,resource:{buffer:s[1]}},{binding:3,resource:{buffer:s[2]}},{binding:4,resource:{buffer:s[3]}}]});w.set(e.q,{n:e.n,bufs:s,bg:f,origin:e.origin,spacing:e.spacing||0,on:!0,hasRgb:!!r})}else if(e.type==="remove")I(w.get(e.q)),w.delete(e.q);else if(e.type==="vis"){const r=w.get(e.q);r&&(r.on=!!e.on)}else e.type==="clear"?(w.forEach(I),w.clear()):e.type==="style"&&(v={...v,...e});D?.requestDraw?.()}}async function pe(e,r){const s=M.getCurrentTexture(),f=Ue(e*4),o=c.createBuffer({size:f*r,usage:h.MAP_READ|h.COPY_DST}),i=c.createCommandEncoder();i.copyTextureToBuffer({texture:s},{buffer:o,bytesPerRow:f},[e,r]),c.queue.submit([i.finish()]),await o.mapAsync(h.MAP_READ);const g=new Uint8Array(o.getMappedRange()),p=new Uint8Array(e*r*4),l=/^bgra/.test(B);for(let m=0;m<r;m++)for(let d=0;d<e;d++){const x=m*f+d*4,T=(m*e+d)*4;p[T]=g[x+(l?2:0)],p[T+1]=g[x+1],p[T+2]=g[x+(l?0:2)],p[T+3]=g[x+3]}return o.unmap(),o.destroy(),p}function de(e,r){if(!ne.length)return;const s=ne.splice(0),f={layers:w.size,depth:j,backend:"webgpu"};pe(e,r).then(o=>{for(const i of s)D?.post?.({type:"pixels",id:i,w:e,h:r,flipY:!1,info:f,data:i===s[s.length-1]?o:o.slice()})}).catch(o=>{for(const i of s)D?.post?.({type:"pixels",id:i,error:String(o?.message||o)})})}function ve(e,r){const s=ue.get(e);if(s&&s.rAx===r)return s;const f=e.origin,o=Math.hypot(f[0],f[2]),i=Math.atan2(f[2],f[0]),g=Math.atan(f[1]/(r*o)),p=(u,A)=>{const E=Math.cos(A),n=Math.sin(A),a=Math.hypot(E,r*n),L=E/a;return[L*Math.cos(u),r*n/a,L*Math.sin(u)]},l=1e-6,m=p(i+l,g),d=p(i-l,g),x=p(i,g+l),T=p(i,g-l),b=[0,1,2].map(u=>(m[u]-d[u])/(2*l*_)),y=[0,1,2].map(u=>(x[u]-T[u])/(2*l*_)),k=b[0]*b[0]+b[1]*b[1]+b[2]*b[2],X=y[0]*y[0]+y[1]*y[1]+y[2]*y[2],R=b[0]*y[0]+b[1]*y[1]+b[2]*y[2],t=k*X-R*R,C=[0,1,2].map(u=>(X*b[u]-R*y[u])/t),Y=[0,1,2].map(u=>(k*y[u]-R*b[u])/t),J={rAx:r,lon0:i*_,lat0:g*_,gLon:C,gLat:Y};return ue.set(e,J),J}function me(e,r,{w:s,h:f},o){if(!c||!M||!H)return!1;const i=[...w.values()].filter(l=>l.on&&l.n),g=c.createCommandEncoder({label:"copc-frame"});if(i.length){const l=j&&o?.depth?{tex:o.depth.gpuTexture(c),w:o.depth.w,h:o.depth.h,logCoef:o.depth.logCoef}:null,m=l?l.tex:W;se(i.length);const x=v.mode==="ground"||v.mode==="heightAboveGround"?D?.groundGpu?.()??null:null,T=x&&v.mode==="ground"?x.windows.slice(0,4):[],b=x&&v.mode==="heightAboveGround"?x.elev:null,y=[0,1,2,3].map(u=>T[u]?.view??null);y.push(b?.view??null),(!q||ae!==m||ie!==G||y.some((u,A)=>u!==te[A]))&&(q=c.createBindGroup({layout:K,entries:[{binding:0,resource:{buffer:G,size:V}},{binding:1,resource:m.createView()},{binding:2,resource:ce},...y.map((u,A)=>({binding:3+A,resource:u??le}))]}),ae=m,ie=G,te=y);const k=o?.rAx||1,X=e.dpr||1,R=r.mvp,t=new Float32Array(F),C=new Uint32Array(F),Y=xe[v.mode]??0,J=Math.max(.5,v.size*X);i.forEach((u,A)=>{const E=u.origin,n=A*(V/4);for(let a=0;a<12;a++)re[a]=R[a];for(let a=0;a<4;a++)re[12+a]=R[a]*E[0]+R[4+a]*E[1]+R[8+a]*E[2]+R[12+a];for(let a=0;a<16;a++)t[n+a]=re[a];if(t[n+16]=E[0],t[n+17]=E[1],t[n+18]=E[2],t[n+19]=u.spacing,t[n+20]=r.eye[0],t[n+21]=r.eye[1],t[n+22]=r.eye[2],t[n+23]=r.focal,t[n+24]=s,t[n+25]=f,t[n+26]=l?l.w:1,t[n+27]=l?l.h:1,t[n+28]=v.elevRange[0],t[n+29]=v.elevRange[1],t[n+30]=v.intensityRange[0],t[n+31]=v.intensityRange[1],t[n+32]=J,t[n+33]=v.attenuation?1:0,t[n+34]=ye,t[n+35]=v.opacity??1,t[n+36]=v.lift||0,t[n+37]=v.liftM||0,t[n+38]=l?l.logCoef:1,t[n+39]=2e-6,C[n+40]=Y,C[n+41]=l?1:0,C[n+42]=u.hasRgb?1:0,C[n+43]=0,Y>=4){const a=ve(u,k),L=[a.lon0,a.lat0];if(t[n+44]=a.gLon[0],t[n+45]=a.gLon[1],t[n+46]=a.gLon[2],t[n+47]=T.length,t[n+48]=a.gLat[0],t[n+49]=a.gLat[1],t[n+50]=a.gLat[2],t[n+51]=x?.split?1:0,b){const U=b.bounds;t[n+52]=(L[0]-U[0])/U[2],t[n+53]=(L[1]-U[1])/U[3],t[n+54]=1/U[2],t[n+55]=1/U[3]}for(let U=0;U<4;U++){const P=T[U],S=n+56+U*4;P?(t[S]=(L[0]-P.win[0])/P.win[2],t[S+1]=(L[1]-P.win[1])/P.win[3],t[S+2]=1/P.win[2],t[S+3]=1/P.win[3]):(t[S]=-1,t[S+1]=-1,t[S+2]=0,t[S+3]=0)}t[n+72]=b?1:0,t[n+73]=u.spacing*_,t[n+74]=0,t[n+75]=0}}),c.queue.writeBuffer(G,0,F,0,i.length*V)}const p=g.beginRenderPass({label:"copc-draw",colorAttachments:[{view:M.getCurrentTexture().createView(),loadOp:"clear",clearValue:{r:0,g:0,b:0,a:0},storeOp:"store"}]});return i.length&&(p.setPipeline(H),i.forEach((l,m)=>{p.setBindGroup(0,q,[m*V]),p.setBindGroup(1,l.bg),p.draw(6,l.n)})),p.end(),c.queue.submit([g.finish()]),de(s,f),!1}function be(){N=!0,w.forEach(I),w.clear(),G?.destroy(),W?.destroy(),ee?.destroy(),te=[];try{M?.unconfigure()}catch{}c=null,M=null,q=null}return{init:fe,message:ge,frame:me,destroy:be,get shared(){return oe}}}export{he as create};
