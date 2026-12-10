import{G as _}from"./pbf-base-CiJ2UBNh.js";import{e as q}from"./encodeZIP-BbgXDXij.js";import{e as $}from"./xml-DXCU6bpl.js";import"./pbf-BAkmwiOE.js";import"./utility-COSYcFzm.js";const D=(e,o=1)=>{const f=Math.round(o*255).toString(16).padStart(2,"0");if(Array.isArray(e))return f+e[2].toString(16).padStart(2,"0")+e[1].toString(16).padStart(2,"0")+e[0].toString(16).padStart(2,"0");const a=e.replace("#",""),b=a.substring(0,2),g=a.substring(2,4),d=a.substring(4,6);return f+d+g+b},Q=new Set(["absolute","relativeToGround","clampToGround"]),Y=new Set(["clampToSeaFloor","relativeToSeaFloor"]),k=(e,o)=>Array.isArray(e)?e[o]:null,U=(e,o)=>Array.isArray(e)&&e.length===o&&o>0&&e.every(f=>typeof f=="string"&&f!==""),A=e=>{if(typeof e!="string")return null;const o=/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(e.trim());return o?"#"+(o[1].length===3?o[1].replace(/./g,a=>a+a):o[1]).toLowerCase():null},X=e=>{const o=typeof e=="number"?e:typeof e=="string"&&e!==""?+e:NaN;return Number.isFinite(o)?Math.min(1,Math.max(0,o)):1};function z(e){const o=[];let f="",a="",b="";const g=A(e.stroke),d=A(e.fill),S=A(e["marker-color"]),M=typeof e["stroke-width"]=="number"?e["stroke-width"]:NaN;(g||Number.isFinite(M)||e["stroke-opacity"]===0)&&(g&&(f+=`<color>${D(g,X(e["stroke-opacity"]))}</color>`,o.push("stroke","stroke-opacity")),Number.isFinite(M)&&(f+=`<width>${M}</width>`,o.push("stroke-width"))),(d||e["fill-opacity"]===0||e["stroke-opacity"]===0)&&(d&&(a+=`<color>${D(d,X(e["fill-opacity"]))}</color>`,o.push("fill","fill-opacity")),e["fill-opacity"]===0&&(a+="<fill>0</fill>",o.push("fill-opacity")),e["stroke-opacity"]===0&&(a+="<outline>0</outline>",o.push("stroke-opacity")));const h=typeof e.icon=="string"&&e.icon&&!e.iconData?e.icon:"";return(S||h)&&(b=`<IconStyle>${S?`<color>${D(S)}</color>`:""}${h?`<Icon><href>${$(h)}</href></Icon>`:""}</IconStyle>`,S&&o.push("marker-color"),h&&o.push("icon")),!f&&!a&&!b?null:{kml:(f?`<LineStyle>${f}</LineStyle>`:"")+(a?`<PolyStyle>${a}</PolyStyle>`:"")+b,used:o}}onmessage=async e=>{const{buf:o,name:f,opts:a}=e.data,b=a&&a.kmz!==void 0?a.kmz:!0,g=String(a?.version??"2.2")==="2.3",d=g?"":"gx:";try{const S=await new _().name(f).set(o),M=[],h=new TextEncoder,{readable:H,writable:J}=new TransformStream,P=J.getWriter(),V=new Response(H).blob();(async()=>{let l=`<?xml version="1.0" encoding="UTF-8"?>
`+(g?'<kml xmlns="http://www.opengis.net/kml/2.3">':'<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">')+`
<Document>
`;l+=`  <Style id="geopbfDefault">
    <LineStyle><color>ff0000ff</color><width>2</width></LineStyle>
    <PolyStyle><color>400000ff</color></PolyStyle>
  </Style>
`,await P.write(h.encode(l));const j=n=>typeof n=="number"&&Number.isFinite(n)?n:0,B=(n,r)=>`${n[0]},${n[1]},${j(r)}`,E=(n,r)=>n.map((s,t)=>B(s,k(r,t))).join(" "),O=(n,r,s,t,u)=>(u.used.time=!0,`${t}<${d}Track>${u.mode}${s.map(c=>`<when>${$(c)}</when>`).join("")}${n.map((c,m)=>`<${d}coord>${c[0]} ${c[1]} ${j(k(r,m))}</${d}coord>`).join("")}</${d}Track>
`),W=(n,r,s,t)=>`${s}<Polygon>${t.head}
`+n.map((u,c)=>{const m=c===0?"outerBoundaryIs":"innerBoundaryIs";return`${s}  <${m}><LinearRing><coordinates>${E(u,k(r,c))}</coordinates></LinearRing></${m}>
`}).join("")+`${s}</Polygon>
`,v=(n,r,s,t,u)=>{if(!n)return"";const{type:c,coordinates:m}=n;if(c==="Point")return`${r}<Point>${u.head}<coordinates>${B(m,s)}</coordinates></Point>
`;if(c==="LineString")return U(t,m.length)?O(m,s,t,r,u):`${r}<LineString>${u.head}<coordinates>${E(m,s)}</coordinates></LineString>
`;if(c==="Polygon")return W(m,s,r,u);if(c==="MultiLineString"&&m.every((i,y)=>U(k(t,y),i.length)))return`${r}<${d}MultiTrack>${u.mode}
${m.map((i,y)=>O(i,k(s,y),k(t,y),r+"  ",u)).join("")}${r}</${d}MultiTrack>
`;const L=c==="MultiPoint"?m.map(i=>({type:"Point",coordinates:i})):c==="MultiLineString"?m.map(i=>({type:"LineString",coordinates:i})):c==="MultiPolygon"?m.map(i=>({type:"Polygon",coordinates:i})):c==="GeometryCollection"?n.geometries:null;return L?`${r}<MultiGeometry>
${L.map((i,y)=>v(i,r+"  ",k(s,y),k(t,y),u)).join("")}${r}</MultiGeometry>
`:""};for(let n=0,r=S.length;n<r;n++){const s=S.getFeature(n),t=s.properties,{color:u,fillOpacity:c,iconData:m,iconName:L}=t;l=`  <Placemark>
    <name>${$(s.id??n)}</name>
`;const i=new Set(["iconData","iconName"]);typeof t.time=="string"&&t.time&&(l+=`    <TimeStamp><when>${$(t.time)}</when></TimeStamp>
`,i.add("time"));const y=typeof t.begin=="string"?t.begin:"",x=typeof t.end=="string"?t.end:"";(y||x)&&(l+=`    <TimeSpan>${y?`<begin>${$(y)}</begin>`:""}${x?`<end>${$(x)}</end>`:""}</TimeSpan>
`,y&&i.add("begin"),x&&i.add("end"));const T=typeof t.altitudeMode=="string"?t.altitudeMode:"",F=Q.has(T)?`<altitudeMode>${T}</altitudeMode>`:Y.has(T)?`<${d}altitudeMode>${T}</${d}altitudeMode>`:"";F&&i.add("altitudeMode");const C=t.extrude===!0||t.extrude===1||t.extrude==="true";C&&i.add("extrude");const K={head:(C?"<extrude>1</extrude>":"")+F,mode:F,used:{time:!1}},I=t.ele;(typeof I=="number"||Array.isArray(I))&&i.add("ele");const Z=v(s.geometry,"    ",I,t.time,K);K.used.time&&i.add("time");const N=z(t);if(N)l+=`    <Style>${N.kml}</Style>
`,N.used.forEach(p=>i.add(p));else if(u){const p=D(u,c||1);l+=`    <Style><LineStyle><color>${p}</color></LineStyle><PolyStyle><color>${p}</color></PolyStyle></Style>
`}else l+=`    <styleUrl>#geopbfDefault</styleUrl>
`;if(m&&L){const p=`files/${L}`;l+=`    <Style><IconStyle><Icon><href>${$(p)}</href></Icon></IconStyle></Style>
`,M.push(new File([m],p))}l+=`    <ExtendedData>
`;for(const[p,w]of Object.entries(t)){if(i.has(p))continue;const R=w==null||typeof Blob<"u"&&w instanceof Blob||ArrayBuffer.isView(w)?null:w instanceof Date?w.toISOString():typeof w=="object"?JSON.stringify(w):String(w);R!==null&&(l+=`      <Data name="${$(p)}"><value>${$(R)}</value></Data>
`)}l+=`    </ExtendedData>
`,l+=Z,l+=`  </Placemark>
`,await P.write(h.encode(l))}await P.write(h.encode(`</Document>
</kml>`)),await P.close()})().catch(l=>P.abort(l));const G=new File([await V],"doc.kml",{type:"application/vnd.google-earth.kml+xml"});if(b){const l=await q([G,...M],`${f}.kmz`);postMessage(l)}else postMessage(G)}catch{postMessage(null)}};
