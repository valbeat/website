/* 馬を素の WebGL2 で描く。ライブラリなし。
   普段は止まっていて、触れた所から面が割れて線になり、橙の電流が辺を伝う。離すと元に戻る。 */
import { HORSE, type EyeBlocks, type IconMaps, type Level, type Vec3 } from "./mesh.ts";

/** カメラ。位置と向き、画面のどこに馬を置くか、ぼかし方 */
export interface Camera {
  eye: Vec3;
  tgt: Vec3;
  /** 画角（度） */
  fov: number;
  /** 画面の横のどこに馬を置くか（0が左端、1が右端）と、そこからのずれ */
  a: number;
  s: number;
  sy?: number;
  /** 枠がこの縦横比より縦長なら、馬を小さくして収める */
  fit?: number;
  /** 光の向き */
  rot: number;
  org?: number;
  /** ピントの合う距離、ぼけの強さ、ぼけ始めるまでの幅 */
  focus?: number;
  ap?: number;
  dz?: number;
}

export type LightName = keyof typeof LIGHTS;
type Light = LightName | number;
type Rgb = [number, number, number];

export interface HorseOptions {
  cam: Camera;
  light?: Light;
  /** 地の色（0〜255）。塗らずに、明るい地か暗い地かを見る */
  bg?: Rgb;
  /** 触れた事を受け取る要素。省くと canvas */
  hit?: HTMLElement;
  /** 馬の細かさの段階（HORSE.levels の番号） */
  level?: number;
  top?: number;
  /** 壊れる範囲、境目の幅、浮き上がる高さ、広がる速さ */
  radius?: number;
  soft?: number;
  lift?: number;
  speed?: number;
  /** 触れた点がこれだけ動いたら、壊れ始める点を移す */
  step?: number;
  /** 光が広がり始める点。省くと全身が同時に替わる */
  spread?: Vec3;
}

interface Program {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

const VS = `#version 300 es
precision highp float;
layout(location=0)in vec3 p;layout(location=1)in vec3 vn;layout(location=2)in vec3 fn;layout(location=3)in vec4 m;/*ao,seed,eye,面の大きさ*/
layout(location=4)in vec2 g;/*頂点までの距離, 面までの距離*/
layout(location=5)in vec2 uv;layout(location=6)in vec4 tg;layout(location=7)in vec3 on;/*icon の光だけ: 凹凸の画像の位置, 接線, 元の縦横比での向き*/
uniform vec3 uE,uR,uU,uD;uniform vec4 uP;/*k, asp, xoff, sy*/uniform vec4 uF;/*front, soft, pulse, lift*/
out vec3 W,N,FN,B,ON;out vec4 M,TG;out vec2 G,UV;out float K,Zv;
void main(){
  K=smoothstep(uF.x,uF.x-uF.y,g.y);
  float li=K*uF.w*m.w;vec3 q=p+fn*li*(.25+m.y)+vec3(0,0,li*.35*(m.y-.3));
  W=q;N=vn;FN=fn;M=m;G=g;UV=uv;TG=tg;ON=on;int i=gl_VertexID%3;B=vec3(i==0,i==1,i==2);
  vec3 d=q-uE;float z=dot(d,uD);Zv=z;
  float n=.05,f=20.;
  gl_Position=vec4((dot(d,uR)*uP.x+uP.z*z)/uP.y,dot(d,uU)*uP.x+uP.w*z,(z*(f+n)-2.*f*n)/(f-n),z);
}`;
const FS = `#version 300 es
precision highp float;
in vec3 W,N,FN,B,ON;in vec4 M,TG;in vec2 G,UV;in float K,Zv;layout(location=0)out vec4 o;layout(location=1)out vec4 cv;/*色とぼけ, 馬のある所なら1*/
uniform vec3 uE,uR,uU,uD;uniform vec4 uF;uniform vec4 uL;/*rot, orange, pass, wireGain*/uniform vec3 uC;/*focus,dz,ap*/uniform vec4 uB;/*地の色, 明るい地なら1*/uniform vec3 uG;/*光, 次の光, 混ぜる割合*/uniform vec4 uS;/*次の光が広がり始める点, 一番遠い所までの距離。0なら全身が同時に替わる*/uniform vec3 uT[6];uniform sampler2D tI,tD,tN;/*完成画像を写した時のカメラ, 明るさ, 奥行き, 凹凸*/
float gL;
const vec3 OR=vec3(1.,.198,.0066);
float ss(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
float box(float az,float z,float c,float w,float e0,float e1,float s){float d=abs(atan(sin(az-c),cos(az-c)));return ss(w+s,w,d)*ss(e0-.04,e0+.04,z)*ss(e1+.04,e1-.04,z);}
float uOrg;
vec3 lit(vec3 r){/* 0以外の光。向きはカメラから見て決める */
  float z=r.z,az=atan(r.y,r.x)-atan(uD.y,uD.x);const vec3 W_=vec3(.96,.98,1.);
  if(gL<1.5)return W_*(.006+1.15*ss(.30,.98,z)+.35*box(az,z,2.3,.35,.05,.8,.25));/*上からの1灯*/
  if(gL<2.5)return W_*(.006+2.6*box(az,z,.42,.16,-.7,.95,.10)+1.7*box(az,z,-.62,.10,-.7,.95,.08)+.9*ss(.93,.99,z));/*後ろから*/
  if(gL<3.5)return W_*(.006+2.4*box(az,z,1.62,.55,-.6,.94,.22)+.05*exp(-z*z*6.));/*横からの1灯*/
  if(gL<4.5){float k=abs(fract(az/1.0472+.5)-.5)*1.0472;return W_*(.010+2.0*ss(.10,.06,k)*ss(-.75,-.6,z)*ss(.9,.8,z)+1.2*ss(.03,.012,abs(z-.86)))+uOrg*2.6*box(az,z,.5236,.06,-.6,.8,.03)*OR;}/*細い帯*/
  return W_*(.006+.34*box(az,z,2.5,.45,-.1,.8,.2))+uOrg*OR*(3.6*box(az,z,.40,.15,-.8,.95,.10)+2.2*box(az,z,-.55,.08,-.8,.95,.08));/*後ろから橙*/
}
vec3 env(vec3 r){if(gL>.5)return lit(r);float z=r.z,az=atan(r.y,r.x)-uL.x;
  float g=z<0.?.008+.07*exp(z*7.):.012+.16*exp(-z*4.);
  g+=.75*exp(-pow(abs(z-.03)/.035,2.));
  g+=1.9*box(az,z,2.5,.34,.38,.78,.05)+1.2*box(az,z,-.35,.12,-.15,.9,.05)+1.3*ss(.88,.95,z)+.9*box(az,z,-2.2,.07,-.35,.8,.05)+.7*box(az,z,1.6,.05,-.2,.9,.05);
  return g*vec3(.96,.98,1.)+uOrg*2.6*box(az,z,.75,.05,-.45,.72,.03)*OR;}
vec3 tone(vec3 x){x*=1.05;x=x*(1.+x/6.)/(1.+x)*1.22;return pow(clamp(x,0.,1.),vec3(1./2.2));}
/* 元の horse.blend の材質。凹凸の画像と、2つの光。縦横比を元に戻して計算する */
float untone(float s){float y=pow(clamp(s,0.,1.),2.2)/1.22,k=1.-y;return 3.*(sqrt(k*k+y*.66667)-k)/1.05;}
float mat(vec3 E){
  const vec3 S=vec3(1.,1.,1./1.5),A=vec3(-.909,.270,-.317),C=vec3(.228,-.337,.913);
  vec3 e=normalize(E*S),n=normalize(ON);if(M.z>.5)n=normalize(FN/S);
  else{vec3 t=normalize(TG.xyz),q=texture(tN,UV).xyz*2.-1.;n=normalize(t*q.x-cross(n,t)*TG.w*q.y+n*q.z);}
  if(dot(FN,E)>0.)n=-n;
  float p=dot(n,A),y=.5*max(p,0.)+.1*step(0.,p)*pow(max(dot(n,normalize(A-e)),0.),10.)+.48*max(dot(n,C),0.);
  float s=y<.0031?y*12.92:1.055*pow(y,1./2.4)-.055;
  /* 正面は完成画像の明暗をそのまま使う。横へ回るほど、計算した明暗に移る */
  vec3 q=W-uT[0];float z=dot(q,uT[3]);vec2 v=vec2(dot(q,uT[1]),dot(q,uT[2]))/z+uT[4].xy;float dz=mix(uT[5].x,uT[5].y,texture(tD,v).r);
  float k=ss(.07,.03,z-dz)*ss(.06,.30,dot(normalize(FN/S),-normalize(q*S))*sign(dot(FN,-E)));
  return untone(mix(s,texture(tI,v).r,k));}
/* 明るい部屋の光。白い壁と天井、暗い床、黒い板が馬に映る */
vec3 day(vec3 r){float z=r.z,az=atan(r.y,r.x)-uL.x;
  float g=mix(.03,.62,ss(-.25,.22,z))*(1.+.45*cos(az-2.4));
  g+=2.2*box(az,z,2.75,.40,.05,.85,.30)+1.6*ss(.72,.95,z);
  g*=1.-.96*box(az,z,2.02,.15,-.95,.93,.04);g*=1.-.94*box(az,z,-.95,.16,-.95,.93,.04);
  g*=1.-.92*box(az,z,.22,.13,-.95,.9,.04);g*=1.-.9*box(az,z,3.6,.10,-.95,.8,.04);
  g*=1.-.92*exp(-pow(abs(z+.06)/.06,2.));
  return mix(g*vec3(1.,.985,.955),1.7*OR,uOrg*box(az,z,.75,.06,-.45,.75,.03));}
vec3 shade(vec3 n,vec3 E,float f,float a,bool big){vec3 R=reflect(E,n);
  if(gL>6.5){
    if(M.z>.5)return vec3(.003,.003,.004)+day(R)*.03;
    float az=uL.x+.75,rl=clamp(dot(n,vec3(cos(az)*.97,sin(az)*.97,.24)),0.,1.);
    return mix(day(R)*(.72+.4*f)*mix(.35,1.,a),1.5*OR,clamp(uL.y*f*rl*rl*(big?.8:2.2),0.,.9));}
  if(gL>5.5){/*アイコンの光。アイコンの画像から、面の向きごとの明るさを測った値。上が明るい灰色で、下は黒*/
    vec2 h=normalize(uD.xy);float z=R.z,az=atan(dot(R,uR),-dot(R.xy,h)),hz=-.122-.017*cos(az)+.225*sin(az)-.123*cos(2.*az)-.235*sin(2.*az)-.038*cos(3.*az)+.105*sin(3.*az);
    float g=(.002+(.262+.305*z)*ss(-.13,.13,z-hz))*(M.z>.5?1.:a);
    if(uT[4].z>.5)g=mat(E);
    return vec3(g);}
float tp=gL<.5?uL.w:gL<1.5?.62:gL<2.5?0.:gL<3.5?.015:gL<4.5?.03:.06;
  vec3 c;
  if(M.z>.5)c=vec3(.003,.003,.004)+env(R)*.35;
  else{c=env(R)*(.72+.6*f);
    if(tp>0.){float la=gL>.5?atan(uD.y,uD.x)+2.5:uL.x+2.6;c=c*(1.-.25*tp)+tp*pow(clamp(dot(n,normalize(vec3(cos(la)*.55,sin(la)*.55,.8))),0.,1.),gL>.5&&gL<1.5?2.8:1.6)*vec3(.96,.98,1.);}
    c*=a;
    c+=(.5+.5*cos(f*7.+n.z*3.+vec3(0.,2.1,4.2)))*f*(gL>.5?.015:.07)*a;
    float az=uL.x+.75;if(gL<.5){float rl=clamp(dot(n,vec3(cos(az)*.97,sin(az)*.97,.24)),0.,1.);
    c+=uL.y*OR*f*rl*rl*(big?.8:2.)*a;}
    else if(gL>1.5&&gL<2.5)c+=vec3(.5)*f*a;else if(gL>4.5)c+=OR*1.1*f*a;}
  return c;}
void main(){
  cv=vec4(1.);bool brk=K>.004;
  if(uL.z<.5&&brk)discard;if(uL.z>.5&&!brk)discard;
  bool big=M.z>.1&&M.z<.5;uOrg=uL.y*(big?.65:1.);float fl=big?.12:.45;
  vec3 E=normalize(W-uE),n=normalize(normalize(N)*(1.-fl)+normalize(FN)*fl);if(dot(n,E)>0.)n=-n;
  vec3 R=reflect(E,n);float f=pow(1.-clamp(-dot(E,n),0.,1.),4.),a=pow(M.x,1.3);
  float mr=uG.z,eg=0.;if(uS.w>0.&&mr>.001&&mr<.999){/*点から遠い面ほど遅れて替わる。境目は面ごとに少しずれ、細く明るい*/
    float fr=mix(-.06,1.26,mr);mr=ss(fr,fr-.16,distance(W,uS.xyz)/uS.w+(M.y-.5)*.12);eg=4.*mr*(1.-mr);}
  gL=uG.x;vec3 c=shade(n,E,f,a,big);if(mr>.001){gL=uG.y;c=mix(c,shade(n,E,f,a,big),mr);}
  c+=eg*(c*.8+vec3(.96,.98,1.)*.05*a);
  c=tone(c);
  float co=uC.z>0.?clamp((abs(Zv-uC.x)-uC.y)*uC.z,0.,.98):0.;
  if(uL.z<.5){o=vec4(c,co);return;}
  /* 壊れている面: 半透明の面 + 線 + 電流 */
  vec3 w=fwidth(B),e3=smoothstep(w*1.6,w*.5,B);float e=max(e3.x,max(e3.y,e3.z));
  float pu=exp(-pow((G.x-uF.z)/.13,2.)),tail=ss(uF.z-1.1,uF.z,G.x)*step(G.x,uF.z)*.55;
  float cur=(pu+tail*step(.55,M.y));
  vec3 wc=mix(vec3(.95,.94,.92)*(.42+.5*f)*(.45+.55*min(M.w,1.)),vec3(1.,.478,.102)*1.25,clamp(cur*1.3,0.,1.));
  float A=mix(1.,.10+.08*M.y,ss(0.,.75,K));
  if(uB.w>.5){/*明るい地: 線を暗くし、地の上に重ねる*/float s=clamp(e*K*(.55+1.6*cur)+pu*.35*K,0.,1.)*(1.-A);o=vec4(c*A+mix(vec3(.05,.05,.055),vec3(1.,.40,.04),ss(.08,.42,cur+pu))*s,A+s);return;}
  vec3 col=c*A+wc*e*K*(.75+cur)+vec3(1.,.478,.102)*pu*.30*K;
  o=vec4(col,A);
}`;
const QV = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}`;
const QF = `#version 300 es
precision highp float;uniform sampler2D t,v;/*色とぼけ, 馬のある所*/uniform vec3 s;/*w,h,R*/out vec4 o;
void main(){vec2 uv=gl_FragCoord.xy/s.xy;vec4 c=texture(t,uv),a=vec4(c.rgb,texture(v,uv).r);float w=1.;bool bg=c.a>.99;
 for(int i=0;i<96;i++){float r=sqrt((float(i)+.5)/96.),h=float(i)*2.39996;vec2 p=uv+vec2(cos(h),sin(h))*r*s.z/s.xy;vec4 q=texture(t,p);
  float k=bg?q.a:min(q.a,c.a);float m=smoothstep(r-.08,r+.08,k);w+=m;if(m>0.&&q.a<1.)a+=vec4(q.rgb,textureLod(v,p,0.).r)*m;/*透ける所は足す物が無い*/}
 o=a/w;}`;
const LIGHTS = { studio: 0, rim: 2, orange: 5, icon: 6, day: 7 };
const lightNumber = (light: Light) => (typeof light === "number" ? light : LIGHTS[light]);
/** 3つの成分を、番号から作る */
const xyz = (f: (i: number) => number): Vec3 => [f(0), f(1), f(2)];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a: Vec3, b: Vec3): Vec3 => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  len = (a: Vec3) => Math.hypot(...a),
  norm = (a: Vec3): Vec3 => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
const still = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const SH = (gl: WebGL2RenderingContext, t: GLenum, s: string) => {
  const x = gl.createShader(t);
  if (!x) throw Error("shader");
  gl.shaderSource(x, s);
  gl.compileShader(x);
  if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x) ?? "shader");
  return x;
};
const PR = (gl: WebGL2RenderingContext, v: string, f: string): Program => {
  const p = gl.createProgram();
  gl.attachShader(p, SH(gl, gl.VERTEX_SHADER, v));
  gl.attachShader(p, SH(gl, gl.FRAGMENT_SHADER, f));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) ?? "program");
  const u: Program["u"] = {};
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) {
    const n = gl.getActiveUniform(p, i)?.name.replace("[0]", "");
    if (!n) continue;
    u[n] = gl.getUniformLocation(p, n);
  }
  return { p, u };
};
/** 面の3つの頂点の位置 */
const xyzOf = (f: Vec3, V: Vec3[]): [Vec3, Vec3, Vec3] => [V[f[0]], V[f[1]], V[f[2]]];
class Mesh {
  gl: WebGL2RenderingContext;
  /** 頂点、面、面の向き、層の区切り */
  V: Vec3[];
  F: Vec3[];
  fn: Vec3[];
  y: Level["y"];
  /** 描く頂点の数 */
  n: number;
  /** 頂点ごとの、つながる頂点とそこまでの長さ */
  adj: [number, number][][];
  vao: WebGLVertexArrayObject;
  gb: WebGLBuffer;
  g: Float32Array<ArrayBuffer>;
  /** 触れた点から一番遠い頂点までの距離 */
  max: number;
  /** 光が広がり始める点から、一番遠い頂点までの距離 */
  far?: number;
  im = false;

  constructor(gl: WebGL2RenderingContext, L: Level, eye: EyeBlocks) {
    this.gl = gl;
    const V = [...L.v],
      F = [...L.f],
      A = [...L.a],
      nv = V.length;
    eye.v.forEach((v) => {
      V.push(v);
      A.push(1);
    });
    eye.f.forEach((f) => F.push(xyz((k) => f[k] + nv)));
    const vn = V.map((): Vec3 => [0, 0, 0]);
    this.V = V;
    this.F = F;
    this.y = L.y;
    this.fn = F.map((f) => {
      const n = cross(sub(V[f[1]], V[f[0]]), sub(V[f[2]], V[f[0]]));
      f.forEach((i) => {
        for (let k = 0; k < 3; k++) vn[i][k] += n[k];
      });
      return norm(n);
    });
    this.n = F.length * 3;
    const d = new Float32Array(this.n * 13);
    let o = 0,
      h = 1;
    F.forEach((f, j) => {
      h = (h * 16807) % 2147483647;
      let ly = 0;
      if (L.g) {
        let q = j;
        while (ly < L.g.length && q >= L.g[ly]) q -= L.g[ly++];
      }
      const big = L.g && ly < L.g.length && L.g[ly] < 1000;
      const s = h / 2147483647,
        sz =
          (big ? 1.45 - ly * 0.06 : 1) *
          Math.min(
            1,
            Math.sqrt(len(cross(sub(V[f[1]], V[f[0]]), sub(V[f[2]], V[f[0]]))) / 2) / 0.075,
          );
      f.forEach((i) => {
        d.set(
          [
            ...V[i],
            ...norm(vn[i]),
            ...this.fn[j],
            A[i],
            s,
            j >= L.f.length ? 1 : big ? 0.3 : 0,
            sz,
          ],
          o,
        );
        o += 13;
      });
    });
    this.adj = V.map(() => []);
    F.forEach((f) => {
      for (let k = 0; k < 3; k++) {
        const a = f[k],
          b = f[(k + 1) % 3],
          l = len(sub(V[a], V[b]));
        this.adj[a].push([b, l]);
        this.adj[b].push([a, l]);
      }
    });
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    [
      [0, 3, 0],
      [1, 3, 12],
      [2, 3, 24],
      [3, 4, 36],
    ].forEach(([l, c, q]) => {
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, c, gl.FLOAT, false, 52, q);
    });
    this.gb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.gb);
    this.g = new Float32Array(this.n * 2).fill(99);
    gl.bufferData(gl.ARRAY_BUFFER, this.g, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 2, gl.FLOAT, false, 8, 0);
    this.max = 3;
  }
  /* icon の光で使う、凹凸の画像の位置と接線。元の縦横比で求める */
  mat(I: IconMaps) {
    if (this.im) return;
    this.im = true;
    const gl = this.gl,
      b = atob(I.t),
      t = new Uint16Array(new Uint8Array([...b].map((c) => c.charCodeAt(0))).buffer),
      n = t.length / 2,
      Q = this.V.map((v): Vec3 => [v[0], v[1], v[2] / 1.5]),
      d = new Float32Array(this.n * 9),
      N = Q.map((): Vec3 => [0, 0, 0]),
      T = new Map<string, Vec3>(),
      C: ({ u: [number, number][]; s: number; w: Vec3; t: Vec3 } | null)[] = [];
    const add = (o: Vec3, v: Vec3, w: number) => {
      for (let k = 0; k < 3; k++) o[k] += v[k] * w;
    };
    this.F.forEach((f, j) => {
      const p = xyzOf(f, Q),
        a = sub(p[1], p[0]),
        c = sub(p[2], p[0]),
        fn = norm(cross(a, c)),
        w = xyz((k) =>
          Math.acos(
            Math.max(
              -1,
              Math.min(1, dot(norm(sub(p[(k + 1) % 3], p[k])), norm(sub(p[(k + 2) % 3], p[k])))),
            ),
          ),
        );
      f.forEach((i, k) => add(N[i], fn, w[k]));
      if (j * 3 >= n) {
        C.push(null);
        return;
      }
      const u = [0, 1, 2].map((k): [number, number] => [
          t[j * 6 + k * 2] / 4095,
          t[j * 6 + k * 2 + 1] / 4095,
        ]),
        x1 = u[1][0] - u[0][0],
        y1 = u[1][1] - u[0][1],
        x2 = u[2][0] - u[0][0],
        y2 = u[2][1] - u[0][1],
        s = x1 * y2 - x2 * y1 < 0 ? -1 : 1;
      C.push({ u, s, w, t: norm(xyz((k) => (a[k] * y2 - c[k] * y1) * s)) });
    });
    const key = (i: number, u: [number, number], s: number) => i + "_" + u + "_" + s;
    N.forEach((v, i) => (N[i] = norm(v)));
    this.F.forEach((f, j) => {
      const c = C[j];
      if (c)
        f.forEach((i, k) => {
          const q = key(i, c.u[k], c.s);
          let o = T.get(q);
          if (!o) T.set(q, (o = [0, 0, 0]));
          const e = dot(c.t, N[i]);
          add(o, norm(xyz((h) => c.t[h] - N[i][h] * e)), c.w[k]);
        });
    });
    let o = 0;
    this.F.forEach((f, j) => {
      const c = C[j];
      f.forEach((i, k) => {
        d.set(
          c
            ? [...c.u[k], ...norm(T.get(key(i, c.u[k], c.s)) ?? [0, 0, 0]), c.s, ...N[i]]
            : [0, 0, 1, 0, 0, 0, ...N[i]],
          o,
        );
        o += 9;
      });
    });
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    [
      [5, 2, 0],
      [6, 4, 8],
      [7, 3, 24],
    ].forEach(([l, c, q]) => {
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, c, gl.FLOAT, false, 36, q);
    });
  }
  /* 触れた点から、辺に沿った距離をすべての頂点について求める */
  from(pt: Vec3) {
    const V = this.V,
      D = V.map(() => 1e9);
    const st = 0.04,
      B: number[][] = [],
      ds = V.map((v) => len(sub(v, pt)));
    /* 重なった層ごとに、触れた点に一番近い頂点から始める */
    (this.y || [[0, V.length]]).forEach(([a, n]) => {
      let s = a;
      for (let i = a; i < a + n; i++) if (ds[i] < ds[s]) s = i;
      const d = this.y ? ds[s] : 0;
      D[s] = d;
      (B[Math.floor(d / st)] ||= []).push(s);
    });
    for (let q = 0; q < B.length; q++)
      for (const i of B[q] || []) {
        if (D[i] < q * st - 1e-9) continue;
        for (const [j, l] of this.adj[i]) {
          const n = D[i] + l;
          if (n < D[j] - 1e-6) {
            D[j] = n;
            const k = Math.max(q, Math.floor(n / st));
            (B[k] ||= []).push(j);
          }
        }
      }
    this.max = 0;
    V.forEach((v, i) => {
      if (D[i] > 1e8) D[i] = len(sub(v, pt)) * 1.05;
      this.max = Math.max(this.max, D[i]);
    });
    let o = 0;
    this.F.forEach((f) => {
      const m = (D[f[0]] + D[f[1]] + D[f[2]]) / 3;
      f.forEach((i) => {
        this.g[o++] = D[i];
        this.g[o++] = m;
      });
    });
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.gb);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.g);
  }
}
const DPR_CAPS = [2, 1.5, 1];

/**
 * GPU が使えず CPU で描く環境か。1枚に時間がかかり、ページの操作まで止まるので静止画のままにする。
 * failIfMajorPerformanceCaveat だけでは見分けられない環境があるため、描画装置の名前も見る
 */
function isSoftware(gl: WebGL2RenderingContext) {
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}
const DEFAULTS = { radius: 9, lift: 0.1, soft: 0.35, speed: 2.2, level: 6 };
class Horse {
  cv: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  o: HorseOptions & Required<Pick<HorseOptions, keyof typeof DEFAULTS>>;
  cam: Camera;
  /** 光: 前の光、次の光、混ぜる割合 */
  lt: [number, number, number];
  /** 光を時間で替えている途中か */
  lg = false;
  /** 描画の手順。Q はぼかし用 */
  P: Program;
  Q: Program;
  M: Mesh[] = [];
  /** 今の段階と、次に見せたい段階 */
  lv: number;
  want?: number;
  /** 壊れている範囲、向かう先、電流の位置、触れた点 */
  front = 0;
  goal = 0;
  pulse = 99;
  at: Vec3 | null = null;
  busy = false;
  seen = true;
  off = new AbortController();
  watch: (ResizeObserver | IntersectionObserver)[];
  tm?: ReturnType<typeof setTimeout>;
  raf = 0;
  /** 前のコマの時刻。t0 は動いていない間は0 */
  t0 = 0;
  last = 0;
  times: number[] = [];
  dprCap = DPR_CAPS[0];
  empty: WebGLVertexArrayObject;
  fb: WebGLFramebuffer | null = null;
  f2: WebGLFramebuffer | null = null;
  /** 馬の色と、馬のある所 */
  tx: WebGLTexture[] = [];
  /** icon の光の画像が、3枚それぞれ読めたか */
  it?: [boolean, boolean, boolean];

  constructor(cv: HTMLCanvasElement, opt: HorseOptions) {
    this.cv = cv;
    this.o = { ...DEFAULTS, ...opt };
    const gl = cv.getContext("webgl2", {
      failIfMajorPerformanceCaveat: true,
      antialias: true,
      powerPreference: "low-power",
    });
    if (!gl) throw Error("webgl2");
    this.gl = gl;
    if (isSoftware(gl)) {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      throw Error("software rendering");
    }
    this.P = PR(gl, VS, FS);
    this.Q = PR(gl, QV, QF);
    this.empty = gl.createVertexArray();
    this.lv = this.o.level;
    this.cam = this.o.cam;
    const l0 = lightNumber(this.o.light ?? 0);
    this.lt = [l0, l0, 0];
    const { signal } = this.off;
    this.watch = [
      new ResizeObserver(() => this.kick()),
      new IntersectionObserver((e) => {
        this.seen = e[0].isIntersecting;
        this.kick();
      }),
    ];
    for (const observer of this.watch) observer.observe(cv);
    cv.addEventListener(
      "webglcontextlost",
      (e) => {
        e.preventDefault();
        cv.style.visibility = "hidden";
        cv.hidden = true;
      },
      { signal },
    );
    const T = this.o.hit || cv;
    let down: [number, number] | null = null;
    T.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "mouse") this.touch(e);
      },
      { signal },
    );
    T.addEventListener(
      "pointerleave",
      (e) => {
        if (e.pointerType === "mouse") this.heal();
      },
      { signal },
    );
    /* 指: 軽く触れたら壊れ、すぐ戻る。スクロールは止めない */
    T.addEventListener(
      "pointerdown",
      (e) => {
        if (e.pointerType !== "mouse") down = [e.clientX, e.clientY];
      },
      { passive: true, signal },
    );
    T.addEventListener(
      "pointerup",
      (e) => {
        if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 12 && this.touch(e)) {
          clearTimeout(this.tm);
          this.tm = setTimeout(() => this.heal(), 1500);
        }
        down = null;
      },
      { passive: true, signal },
    );
    this.kick();
  }
  /* 片付ける。触れた時の反応は canvas の外に付けているので、canvas を消すだけでは残る */
  dispose() {
    this.off.abort();
    for (const observer of this.watch) observer.disconnect();
    clearTimeout(this.tm);
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.seen = false;
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    this.cv.remove();
  }
  mesh(i: number) {
    return (this.M[i] ||= new Mesh(this.gl, HORSE.levels[i], HORSE.eye));
  }
  basis() {
    const c = this.cam,
      d = norm(sub(c.tgt, c.eye)),
      r = norm(cross(d, [0, 0, 1])),
      u = cross(r, d),
      asp = this.cv.clientWidth / this.cv.clientHeight,
      f = c.fit ? Math.min(1, asp / c.fit) : 1;
    return {
      d,
      r,
      u,
      k: f / Math.tan((c.fov * Math.PI) / 360),
      asp,
      x: (2 * c.a - 1) * asp + c.s * f,
      y: (c.sy || 0) * f,
    };
  }
  pick(e: PointerEvent) {
    const b = this.basis(),
      R = this.cv.getBoundingClientRect(),
      nx = (((e.clientX - R.left) / R.width) * 2 - 1) * b.asp,
      ny = 1 - ((e.clientY - R.top) / R.height) * 2,
      X = (nx - b.x) / b.k,
      Y = (ny - b.y) / b.k,
      D = norm(xyz((i) => b.d[i] + b.r[i] * X + b.u[i] * Y)),
      O = this.cam.eye,
      m = this.mesh(this.lv);
    let t = 1e9;
    for (const f of m.F) {
      const A = m.V[f[0]],
        a = sub(m.V[f[1]], A),
        c = sub(m.V[f[2]], A),
        p = cross(D, c),
        de = dot(a, p);
      if (Math.abs(de) < 1e-10) continue;
      const T = sub(O, A),
        u = dot(T, p) / de;
      if (u < 0 || u > 1) continue;
      const q = cross(T, a),
        v = dot(D, q) / de;
      if (v < 0 || u + v > 1) continue;
      const h = dot(c, q) / de;
      if (h > 0 && h < t) t = h;
    }
    return t < 1e8 ? xyz((i) => O[i] + D[i] * t) : null;
  }
  touch(e: PointerEvent) {
    if (still() || this.busy) return false;
    const p = this.pick(e);
    if (!p) {
      this.heal();
      return false;
    }
    if (!this.at || len(sub(p, this.at)) > (this.o.step || 0.22)) {
      if (this.front < 0.05 || this.o.radius < 5) this.strike(p);
    }
    this.goal = Math.min(this.o.radius, this.mesh(this.lv).max + 0.5);
    this.kick();
    return true;
  }
  strike(p: Vec3) {
    this.at = p;
    this.mesh(this.lv).from(p);
    this.pulse = 0;
  }
  /* 光を替える。名前は LIGHTS にある物。混ぜる割合を渡すと、その途中を見せる。
    spread に点を渡すと、全身が同時に替わらず、その点から体へ広がる */
  light(to: Light, mixed?: [from: Light, t: number]) {
    const n = lightNumber(to);
    if (mixed) {
      this.lt = [lightNumber(mixed[0]), n, mixed[1]];
      this.lg = false;
    } else if (still() || (this.lt[2] < 0.001 && this.lt[0] === n)) this.lt = [n, n, 0];
    else {
      this.lt = [this.lt[2] > 0.5 ? this.lt[1] : this.lt[0], n, 0];
      this.lg = true;
    }
    this.kick();
  }
  heal() {
    if (this.goal) {
      this.goal = 0;
      this.kick();
    }
  }
  /* 段階を替える: 今の馬を割り、次の馬を線から組み立てる */
  async level(i: number) {
    if (i === this.lv) return;
    this.want = i;
    if (still()) {
      this.lv = i;
      this.kick();
      return;
    }
    if (this.busy) return;
    this.busy = true;
    while (this.want !== this.lv) {
      const a = this.mesh(this.lv);
      a.from([0, -1.15, 1.5]);
      this.pulse = 0;
      this.goal = a.max + 0.5;
      await this.until(() => this.front >= this.goal - 0.02);
      this.lv = this.want;
      const b = this.mesh(this.lv);
      b.from([0, 0.7, 0.6]);
      this.pulse = 0;
      this.front = b.max + 0.5;
      this.goal = 0;
      await this.until(() => this.front < 0.02);
    }
    this.at = null;
    this.busy = false;
  }
  until(f: () => boolean) {
    return new Promise<void>((r) => {
      const t0 = performance.now(),
        c = () => (f() || performance.now() - t0 > 2500 ? r() : setTimeout(c, 30));
      this.kick();
      c();
    });
  }
  kick() {
    if (!this.raf && this.seen) this.raf = requestAnimationFrame((t) => this.frame(t));
  }
  frame(t: number) {
    this.raf = 0;
    const dt = Math.min(0.05, (t - (this.t0 || t)) / 1000 || 0.016);
    const running = this.t0 > 0;
    this.t0 = t;
    let on = false;
    const v = (this.busy ? 4.2 : this.o.speed) * dt;
    if (this.front !== this.goal) {
      this.front += Math.max(-v * 1.25, Math.min(v, this.goal - this.front));
      on = true;
    }
    if (this.pulse < this.mesh(this.lv).max + 1) {
      this.pulse += dt * (this.busy ? 4.2 : this.o.speed);
      on = true;
    }
    if (!this.front && !this.goal && !this.busy) {
      this.at = null;
      this.pulse = 99;
      on = false;
    }
    if (this.lg) {
      this.lt[2] = Math.min(1, this.lt[2] + dt / (this.o.spread ? 1 : 0.5));
      on = true;
      if (this.lt[2] >= 1) {
        this.lt = [this.lt[1], this.lt[1], 0];
        this.lg = false;
      }
    }
    this.pace(t - this.last, running);
    this.last = t;
    this.draw();
    if (on) this.kick();
    else this.t0 = 0;
  }
  /* 描く細かさの上限。続けて描いたコマの間隔を30個ためて、中央値が20msを超えたら1段下げる。
     スクロールなどで間があいた後のコマ（100ms超）は数えない。続けて動いている途中なら、遅くても数える。
     切り替わりが目につかないよう、自動では上げない */
  pace(ms: number, running: boolean) {
    if (ms > 100 && !running) return;
    this.times.push(ms);
    if (this.times.length < 30) return;
    const sorted = this.times.sort((a, b) => a - b);
    const median = (sorted[14] + sorted[15]) / 2;
    this.times = [];
    if (median > 20) this.dprCap = DPR_CAPS.find((cap) => cap < this.dprCap) ?? this.dprCap;
  }
  /* 凹凸と明暗の画像を、icon の光を使う時だけ読む */
  icon(u: Program["u"], m: Mesh) {
    const gl = this.gl,
      I = HORSE.icon,
      on = I && HORSE.levels.length < 2 && (this.lt[0] === LIGHTS.icon || this.lt[1] === LIGHTS.icon);
    if (!u.uT) return;
    if (on && !this.it) {
      const loaded: [boolean, boolean, boolean] = [false, false, false];
      this.it = loaded;
      const tx = (i: number, im: HTMLImageElement) => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE1 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
        [
          [gl.TEXTURE_MIN_FILTER, i > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR],
          [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
        if (i > 1) gl.generateMipmap(gl.TEXTURE_2D);
        gl.activeTexture(gl.TEXTURE0);
        loaded[i] = true;
        this.kick();
      };
      [I.y, I.h, I.n].forEach((s, i) => {
        const m = new Image();
        m.onload = () => tx(i, m);
        m.src = s;
      });
    }
    if (on) {
      m.mat(I);
      gl.bindVertexArray(m.vao);
    }
    const r = on && this.it?.every(Boolean) ? 1 : 0;
    gl.uniform1i(u.tI, 1);
    gl.uniform1i(u.tD, 2);
    gl.uniform1i(u.tN, 3);
    if (I)
      gl.uniform3fv(u.uT, new Float32Array([...I.e, ...I.r, ...I.u, ...I.d, ...I.o, r, ...I.z, 0]));
  }
  draw() {
    const gl = this.gl,
      cv = this.cv,
      dp = Math.min(devicePixelRatio || 1, this.dprCap),
      w = Math.round(cv.clientWidth * dp),
      h = Math.round(cv.clientHeight * dp);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
      this.fb = null;
    }
    const layers = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1];
    if (!this.fb) {
      const S = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
      this.fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
      [
        [gl.RGBA8, layers[0]],
        [gl.RGBA8, layers[1]],
        [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT],
      ].forEach(([f, a]) => {
        const r = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, r);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, S, f, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r);
      });
      this.f2 = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.f2);
      this.tx = layers.map((layer) => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        [
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
          [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
        gl.framebufferTexture2D(gl.FRAMEBUFFER, layer, gl.TEXTURE_2D, t, 0);
        return t;
      });
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.drawBuffers(layers);
    gl.viewport(0, 0, w, h);
    const g = this.o.bg || [10, 10, 11],
      lb = g[0] > 127 ? 1 : 0;
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    /* 馬の無い所は塗らずに透かす。ぼけの大きさは一番大きくし、隣の馬の色がにじむようにする */
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]);
    gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);
    gl.clearBufferfv(gl.DEPTH, 0, [1]);
    const c = this.cam,
      b = this.basis(),
      { p, u } = this.P,
      m = this.mesh(this.lv);
    gl.useProgram(p);
    gl.bindVertexArray(m.vao);
    gl.uniform4f(u.uB, g[0] / 255, g[1] / 255, g[2] / 255, lb);
    gl.uniform3fv(u.uE, c.eye);
    gl.uniform3fv(u.uR, b.r);
    gl.uniform3fv(u.uU, b.u);
    gl.uniform3fv(u.uD, b.d);
    gl.uniform4f(u.uP, b.k, b.asp, b.x, b.y);
    gl.uniform4f(u.uF, this.front || -9, this.o.soft, this.pulse, this.o.lift);
    {
      const L = this.lt;
      gl.uniform3f(u.uG, L[0], L[1], L[2]);
      if (this.o.spread) {
        const e = this.o.spread;
        m.far ??= Math.max(...m.V.map((v) => len(sub(v, e))));
        gl.uniform4f(u.uS, ...e, m.far);
      } else gl.uniform4f(u.uS, 0, 0, 0, 0);
    }
    gl.uniform3f(u.uC, c.focus || 0, c.dz || 0, c.ap || 0);
    this.icon(u, m);
    gl.uniform4f(u.uL, c.rot, c.org ?? 1, 0, this.o.top || 0);
    gl.drawArrays(gl.TRIANGLES, 0, m.n);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.f2);
    layers.forEach((layer, i) => {
      gl.readBuffer(layer);
      gl.drawBuffers(layers.map((_, k) => (k === i ? layer : gl.NONE)));
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.Q.p);
    gl.bindVertexArray(this.empty);
    [this.Q.u.t, this.Q.u.v].forEach((sampler, i) => {
      const unit = i * 4; /* 1から3は icon の画像が使う */
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, this.tx[i]);
      gl.uniform1i(sampler, unit);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform3f(this.Q.u.s, w, h, h * 0.03);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    if (this.front > 0) {
      gl.useProgram(p);
      gl.bindVertexArray(m.vao);
      gl.colorMask(false, false, false, false);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
      gl.colorMask(true, true, true, true);
    }
    if (this.front > 0) {
      gl.uniform4f(u.uL, c.rot, c.org ?? 1, 1, this.o.top || 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
      gl.depthMask(true);
    }
    cv.classList.add("on");
  }
}
/** 2つのカメラの間。片方にしか無い値は、はじめのカメラの物を使う */
const mix = (from: Camera, to: Camera, t: number): Camera => {
  const a = from as unknown as Record<string, number | number[]>;
  const b = to as unknown as Record<string, number | number[]>;
  const lerp = (x: number, y: number) => x + (y - x) * t;
  return Object.fromEntries(
    Object.entries(a).map(([key, x]) => {
      const y = b[key];
      if (Array.isArray(x) && Array.isArray(y)) return [key, x.map((v, i) => lerp(v, y[i]))];
      return [key, typeof x === "number" && typeof y === "number" ? lerp(x, y) : x];
    }),
  ) as unknown as Camera;
};
export { Horse, mix };
