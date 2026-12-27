// Motor 3D de bloques (WebGL2, sin dependencias). Corre dentro de Edge; cuadro(nombre, a) devuelve un JPG en base64.
// Piezas: caja, bola, cil, toro, letrero. Se agrupan con G({p,r,s}, fn). Personajes: muneco, mano, cara.
const PI = Math.PI, lim = (x, a, b) => Math.max(a, Math.min(b, x)), mez = (a, b, k) => a + (b - a) * k;
const ent = (t, a, b) => { const x = lim((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const brinco = (t, a, d = 0.5) => { const x = (t - a) / d; return x <= 0 ? 0 : x >= 1 ? 1 : 1 + Math.pow(2, -9 * x) * Math.sin((x * 9 - 0.75) * 2.1) * -1 * -1; };
const az = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));

// ---------- Matrices ----------
const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const local = (p = [0, 0, 0], r = [0, 0, 0], s = 1) => {
  const [sx, sy, sz] = Array.isArray(s) ? s : [s, s, s], [a, b, c] = r, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  return [(cb * cc + sb * sa * sc) * sx, ca * sc * sx, (-sb * cc + cb * sa * sc) * sx, 0, (-cb * sc + sb * sa * cc) * sy, ca * cc * sy, (sb * sc + cb * sa * cc) * sy, 0, sb * ca * sz, -sa * sz, cb * ca * sz, 0, p[0], p[1], p[2], 1];
};
const V = { r: (a, b) => a.map((x, i) => x - b[i]), n: a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, x: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], d: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] };
const mirar = (e, t, up) => { const z = V.n(V.r(e, t)), x = V.n(V.x(up, z)), y = V.x(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.d(x, e), -V.d(y, e), -V.d(z, e), 1]; };

// ---------- Lista de dibujo ----------
let pila = [local()], L, ESC; const ESCENAS = {};
const G = (o, fn) => { pila.push(mul(pila[pila.length - 1], local(o.p, o.r, o.s))); fn(); pila.pop(); };
function pieza(malla, p, t, col, o = {}) {
  const m = mul(pila[pila.length - 1], local(p, o.rot, o.esc || 1)), h = t.map(x => Math.max(0.0005, x / 2)), c = lin(col), a = o.a ?? 1;
  const r = Math.min(o.r ?? 0.08, malla === 'toro' ? h[1] : Math.min(...h));
  (a < 1 ? L.claro : L.solido)[malla].push(m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14], h[0], malla === 'toro' ? r : h[1], h[2], r, c[0], c[1], c[2], o.luz || 0, o.aspero ?? 0.5, o.metal || 0, o.arr || 0, a, o.pat || 0, o.n || 0, 0, o.punta || 0);
}
const caja = (p, t, col, o) => pieza('caja', p, t, col, o), cil = (p, t, col, o) => pieza('cil', p, t, col, o);
const bola = (p, t, col, o = {}) => { const q = Array.isArray(t) ? t : [t, t, t]; pieza('caja', p, [1, 1, 1], col, { ...o, r: 0.5, esc: q }); };
const toro = (p, diam, grueso, col, o = {}) => pieza('toro', p, [diam, grueso, diam], col, { ...o, r: grueso / 2 });
const letrero = (txt, p, alto, o = {}) => { const n = o.gordo || 0; for (let i = n; i >= 0; i--) L.texto.push({ txt, alto, o: { ...o, fondoCapa: i > 0 }, m: mul(pila[pila.length - 1], mul(local(p, o.rot, o.s || 1), local([0, 0, -i * 0.022]))) }); };

// ---------- WebGL ----------
const cv = document.createElement('canvas'); let W = 1080, H = 1920; cv.width = W; cv.height = H;
const gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false, powerPreference: 'high-performance' });
if (!gl) throw new Error('Edge no tiene WebGL2'); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n' + s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
  ['c', 'n', 'm0', 'm1', 'm2', 'hr', 'ce', 'ma', 'ex'].forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i), n = a.name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, a.name); } return { p, u }; };
const VS = `in vec3 c,n;in vec4 m0,m1,m2,hr,ce,ma,ex;uniform mat4 VP;uniform float sesgo;invariant gl_Position;out vec3 wp,wn,lp,ln;out vec4 vc,vm,ve;out vec3 vh,lq;
void main(){vec3 p=c*max(hr.xyz-hr.w,0.)+n*hr.w;p.xz*=1.+ex.w*p.y/hr.y;vec4 q=vec4(p,1.);wp=vec3(dot(m0,q),dot(m1,q),dot(m2,q));vec3 l=m0.xyz*m0.xyz+m1.xyz*m1.xyz+m2.xyz*m2.xyz,k=n/l;wn=normalize(vec3(dot(m0.xyz,k),dot(m1.xyz,k),dot(m2.xyz,k)));lp=p*sqrt(l);ln=n;lq=p/hr.xyz;vh=hr.xyz;vc=ce;vm=ma;ve=ex;gl_Position=VP*vec4(wp,1.);}`;
const RUIDO = `float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ru(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const CIELO = `uniform vec3 cA,cB;uniform float estrellas;vec3 cielo(vec3 d){return mix(cB,cA,smoothstep(-.15,.65,d.y));}`;
const PF = prog(VS, `in vec3 wp,wn,lp,ln,vh,lq;in vec4 vc,vm,ve;out vec4 o;uniform vec3 ojo,solD,solC,amb,suelo,borde,pP[4],pC[4],niebla;uniform vec2 nieblaR;uniform mat4 SM;uniform sampler2DShadow som;uniform float T;${RUIDO}${CIELO}
vec3 bump(vec3 n,float h,float k){vec3 dx=dFdx(wp),dy=dFdy(wp);float a=dFdx(h),b=dFdy(h);vec3 r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);return normalize(abs(d)*n-k*sign(d)*(a*r1+b*r2));}
float sombra(vec3 p,vec3 n){vec4 q=SM*vec4(p+n*.035,1.);vec3 s=q.xyz*.5+.5;if(s.z>1.||any(lessThan(s.xy,vec2(0)))||any(greaterThan(s.xy,vec2(1))))return 1.;float a=0.,g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283;for(int i=0;i<16;i++){float r=sqrt((float(i)+.5)/16.)*.0034,t=float(i)*2.4+g;a+=texture(som,vec3(s.xy+r*vec2(cos(t),sin(t)),s.z-.0012));}return a/16.;}
void main(){vec3 n=normalize(wn),v=normalize(ojo-wp),b=vc.rgb;float R=vm.x,sombraP=1.;int pt=int(ve.x+.5);
vec3 an=abs(n);vec2 uv=an.y>an.x&&an.y>an.z?wp.xz:(an.x>an.z?wp.zy:wp.xy);
if(vm.z>0.){float q=ru(lq*vec3(1.6,1.9,1.)+7.);float s=sin(lq.x*10.+q*5.+sin(lq.y*3.)*.8)+.35*sin(lq.y*8.+q*9.),g=smoothstep(.2,1.1,s);float z=smoothstep(-.9,.5,ln.z+.55);g*=vm.z*z;n=bump(n,-g,.055);b*=1.-g*vec3(.34,.5,.52);}
if(pt==1){vec2 g=abs(fract(uv*1.15)-.5);float k=smoothstep(.455,.475,max(g.x,g.y));b=mix(b*(.93+.12*hs(vec3(floor(uv*1.15),1.))),vec3(.75),k*.75);R=mix(R,.9,k);n=bump(n,-smoothstep(.43,.48,max(g.x,g.y)),.03);}
if(pt==2){float f=floor(uv.y*1.4);float g=ru(vec3(uv.x*.7+f*7.,uv.y*13.,f));b*=.72+.45*g;float k=smoothstep(.46,.5,abs(fract(uv.y*1.4)-.5));b*=1.-.6*k;}
if(pt==3){float ch=smoothstep(.42,.6,ru(vec3(wp.xz*.55,2.)));R=mix(.85,.06,ch);b*=mix(.75+.5*ru(wp*14.),.35,ch);n=normalize(mix(bump(n,ru(wp*16.),.02),n,ch));n=normalize(n+ch*.05*vec3(sin(wp.x*9.+T*9.),0.,cos(wp.z*11.-T*8.)));}
if(pt==4){float h=ru(lp*7.),k=smoothstep(.56,.7,h);n=bump(n,-k,.07);b*=1.-.55*k;}
if(pt==5){float q=ru(lp*1.7)*3.;float s=abs(sin(lp.x*5.+q*2.)*.6+sin(lp.y*6.-q*2.4+lp.z*4.)*.6);float k=1.-smoothstep(.0,.42,s);n=bump(n,-k,.11);b*=1.-k*vec3(.4,.62,.55);}
if(pt==6){float k=sin(lp.x*70.)*sin(lp.y*70.);n=bump(n,k,.0012);b*=.98+.02*k;}
if(pt==7){b*=.75+.25*step(.5,fract(lp.y*9.+T*.6));}
if(pt==8){float q=ru(lp*2.6)*3.;float s=sin(lp.x*7.+q*2.4+sin(lp.y*4.)),k=smoothstep(.1,.9,s);n=bump(n,-k,.13);b*=1.-.5*k;}
if(pt==9){vec2 g=abs(fract(uv*.6)-.5);float k=smoothstep(.485,.495,max(g.x,g.y));b*=1.-.45*k;}
if(pt==10){float t=T;float h=sin(wp.x*3.+t*2.1)+sin(wp.z*4.3-t*1.7)+sin((wp.x+wp.z)*6.+t*2.9)*.5;n=bump(n,h,.05);}
if(pt==11){float k=step(.5,fract((lp.x+lp.y)*1.4+T*.5));b=mix(b,vec3(.02),k);}
float a=max(.03,R*R),nv=max(dot(n,v),.001);vec3 F0=mix(vec3(.045),b,vm.y),dif=b*(1.-vm.y),sum=vec3(0);float sh=sombra(wp,normalize(wn));
for(int i=0;i<5;i++){vec3 l,c;if(i==0){l=solD;c=solC*sh;}else{vec3 d=pP[i-1]-wp;float q=dot(d,d);l=d/sqrt(q);c=pC[i-1]/(1.+q*.35);}
if(c.x+c.y+c.z<.0005)continue;float nl=dot(n,l),w=max(0.,(nl+.18)/1.18);vec3 h=normalize(l+v);float nh=max(dot(n,h),0.),d=nh*nh*(a*a-1.)+1.,D=a*a/(3.1416*d*d),k=(R+1.)*(R+1.)/8.,m=max(nl,0.),Gs=1./((nv*(1.-k)+k)*(m*(1.-k)+k)*4.);vec3 F=F0+(1.-F0)*pow(1.-max(dot(h,v),0.),5.);sum+=c*(dif*w*mix(vec3(1),b/(max(b.r,max(b.g,b.b))+.01),(1.-m)*.35)/3.1416+min(D*Gs,40.)*F*m)*3.1416;}
vec3 am=mix(suelo,amb,n.y*.5+.5);sum+=dif*am;vec3 r=reflect(-v,n);vec3 env=cielo(r)*.9+am*.5;env+=vec3(1.5)*smoothstep(.8,.96,dot(r,normalize(solD+vec3(.4,.35,.5))))*(1.-R)*mix(.4,1.,sh);vec3 Fe=F0+(max(vec3(1.-R),F0)-F0)*pow(1.-nv,5.);sum+=env*Fe*mix(1.,.25,R)*(1.-R*.6);
sum+=borde*pow(1.-nv,3.)*(.35+.65*max(0.,dot(n,normalize(vec3(-solD.x,.5,-1.)))))*(.4+b);
sum=mix(sum,b*(1.+vc.w*2.2),min(1.,vc.w));float f=smoothstep(nieblaR.x,nieblaR.y,length(ojo-wp));sum=mix(sum,niebla,f);float al=vm.w;if(al<1.)al=min(1.,al+pow(1.-nv,3.)*.6);o=vec4(sum,al);}`);
const PS = prog(VS, `in vec3 wp;void main(){}`);
const PT = prog(`in vec3 c,n;uniform mat4 VP,M;uniform vec2 t;out vec2 u;void main(){u=c.xy;gl_Position=VP*M*vec4((c.xy-.5)*t*vec2(1,-1),0.,1.);}`, `in vec2 u;out vec4 o;uniform sampler2D x;uniform float luz,oscuro;void main(){vec4 q=texture(x,u);if(q.a<.02)discard;vec3 k=pow(q.rgb/max(q.a,.001),vec3(2.2));o=vec4(k*luz*oscuro,q.a);}`);
const VQ = `in vec3 c,n;out vec2 u;void main(){u=c.xy;gl_Position=vec4(c.xy*2.-1.,.99999,1.);}`;
const PC = prog(VQ, `in vec2 u;out vec4 o;uniform mat4 IV;uniform vec3 ojo;uniform float T;${RUIDO}${CIELO}void main(){vec4 q=IV*vec4(u*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w-ojo);vec3 k=cielo(d)*1.6;if(estrellas>0.){vec3 g=floor(d*95.);float e=step(.9965,hs(g))*smoothstep(.5,.1,length(fract(d*95.)-.5));k+=e*estrellas*(.6+.4*sin(T*3.+hs(g+3.)*40.));}o=vec4(k,1.);}`);
const PA = prog(VQ, `in vec2 u;out vec4 o;uniform sampler2D d;uniform mat4 IP;uniform vec2 px;vec3 P(vec2 q){vec4 r=IP*vec4(vec3(q,texture(d,q).r)*2.-1.,1.);return r.xyz/r.w;}
void main(){vec3 p=P(u);if(p.z<-80.){o=vec4(1);return;}vec3 n=normalize(cross(dFdx(p),dFdy(p)));float g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,R=.5/max(1.,-p.z)*1.1,s=0.;for(int i=0;i<14;i++){float r=(float(i)+.5)/14.*R,t=float(i)*2.4+g;vec3 q=P(u+r*vec2(cos(t),sin(t)*px.y/px.x))-p;float l=length(q);s+=max(0.,dot(n,q)/(l+.001)-.12)*smoothstep(.9,.1,l);}o=vec4(vec3(clamp(1.-s/14.*2.3,0.,1.)),1.);}`);
const PB = prog(VQ, `in vec2 u;out vec4 o;uniform sampler2D x;uniform vec2 dir;uniform float corte;void main(){vec4 s=vec4(0);float w=0.;for(int i=-7;i<=7;i++){float k=exp(-float(i*i)/18.);vec4 q=min(texture(x,u+dir*float(i)),vec4(12));if(corte>0.)q.rgb*=smoothstep(corte,corte+.9,max(q.r,max(q.g,q.b)));s+=q*k;w+=k;}o=s/w;}`);
const PZ = prog(VQ, `in vec2 u;out vec4 o;uniform sampler2D x,d,ao,bl;uniform vec2 px,foco;uniform float T,golpe,sat;uniform vec2 zf;
float z(vec2 q){float k=texture(d,q).r*2.-1.;return 2.*zf.x*zf.y/(zf.y+zf.x-k*(zf.y-zf.x));}float coc(float q){return clamp(abs(q-foco.x)/q-.05,0.,1.)*foco.y;}
vec3 tm(vec3 c){c*=.5;return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);}
void main(){float q=z(u),k=coc(q);vec3 c=texture(x,u).rgb*texture(ao,u).r;if(k>.7){float w=1.;float g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.28;for(int i=1;i<24;i++){float r=sqrt(float(i)/24.)*k,t=float(i)*2.4+g;vec2 h=u+r*px*vec2(cos(t),sin(t));float zz=z(h),kk=coc(zz);float m=zz<q-.3?smoothstep(r-1.,r+1.,kk):1.;c+=min(texture(x,h).rgb,vec3(6))*texture(ao,h).r*m;w+=m;}c/=w;}
c+=texture(bl,u).rgb*.2;vec2 e=u-.5;c*=1.-dot(e,e)*.85;c+=golpe;c=tm(c);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);c=pow(max(c,0.),vec3(.4545));c+=(fract(sin(dot(gl_FragCoord.xy+T*60.,vec2(12.98,78.23)))*43758.5)-.5)*.012;o=vec4(c,1.);}`);

// ---------- Mallas: todas usan posicion = c*(mitad-r)+n*r, asi el redondeo no se deforma ----------
const RANGO = {}, vtx = [];
{
  const N = 4, tri = (n, f) => { RANGO[n] = [vtx.length / 6, 0]; f(); RANGO[n][1] = vtx.length / 6 - RANGO[n][0]; };
  const cuad = (a, b, c, d) => vtx.push(...a, ...b, ...c, ...a, ...c, ...d);
  tri('caja', () => { const q = []; for (const s of [-1, 1]) for (let i = 0; i <= N; i++) q.push([s, Math.tan((s < 0 ? i / N - 1 : i / N) * PI / 4)]);
    for (let e = 0; e < 3; e++) for (const s of [-1, 1]) { const P = (i, j) => { const c = [0, 0, 0], n = [0, 0, 0]; c[e] = s; n[e] = s; c[(e + 1) % 3] = q[i][0]; n[(e + 1) % 3] = q[i][1]; c[(e + 2) % 3] = q[j][0]; n[(e + 2) % 3] = q[j][1]; return [...c, ...V.n(n)]; };
      for (let i = 0; i < q.length - 1; i++) for (let j = 0; j < q.length - 1; j++) s > 0 ? cuad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)) : cuad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)); } });
  const S = 48, pt = (t, cy, f) => [Math.cos(t), cy, Math.sin(t), Math.cos(t) * Math.cos(f), Math.sin(f), Math.sin(t) * Math.cos(f)];
  tri('cil', () => { const f = [...Array.from({ length: 6 }, (_, i) => [-1, (i / 5 - 1) * PI / 2]), ...Array.from({ length: 6 }, (_, i) => [1, i / 5 * PI / 2])];
    for (let i = 0; i < S; i++) { const a = i / S * 2 * PI, b = (i + 1) / S * 2 * PI; for (let j = 0; j < 11; j++) cuad(pt(a, ...f[j]), pt(a, ...f[j + 1]), pt(b, ...f[j + 1]), pt(b, ...f[j]));
      vtx.push(0, 1, 0, 0, 1, 0, ...pt(b, 1, PI / 2), ...pt(a, 1, PI / 2), 0, -1, 0, 0, -1, 0, ...pt(a, -1, -PI / 2), ...pt(b, -1, -PI / 2)); } });
  tri('toro', () => { for (let i = 0; i < S; i++) for (let j = 0; j < 14; j++) { const a = i / S * 2 * PI, b = (i + 1) / S * 2 * PI, f = j / 14 * 2 * PI, g = (j + 1) / 14 * 2 * PI; cuad(pt(a, 0, f), pt(a, 0, g), pt(b, 0, g), pt(b, 0, f)); } });
  tri('cuad', () => cuad([0, 0, 0, 0, 0, 1], [1, 0, 0, 0, 0, 1], [1, 1, 0, 0, 0, 1], [0, 1, 0, 0, 0, 1]));
}
const vb = gl.createBuffer(), ib = gl.createBuffer(), va = gl.createVertexArray(), vq = gl.createVertexArray();
gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vtx), gl.STATIC_DRAW);
for (const v of [va, vq]) { gl.bindVertexArray(v); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); } }
gl.bindVertexArray(va); for (let i = 2; i < 9; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
const cuadP = () => { gl.bindVertexArray(vq); gl.drawArrays(gl.TRIANGLES, ...RANGO.cuad); };
const lote = l => { gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, ib); for (const m of ['caja', 'cil', 'toro']) if (l[m].length) { gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l[m]), gl.DYNAMIC_DRAW); for (let i = 2; i < 9; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 112, (i - 2) * 16); gl.drawArraysInstanced(gl.TRIANGLES, ...RANGO[m], l[m].length / 28); } };

// ---------- Buffers ----------
const tex = (w, h, int, fmt, tipo, filtro) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, int, w, h, 0, fmt, tipo, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filtro], [gl.TEXTURE_MAG_FILTER, filtro], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
const fb = (c, d) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (c) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); return f; };
const NS = 2048, sT = tex(NS, NS, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); const sF = fb(null, sT);
let B;
function buffers() {
  const f16 = (w, h) => { const t = tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR); return { t, f: fb(t), w, h }; };
  B = { c: tex(W, H, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR), d: tex(W, H, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST) }; B.f = fb(B.c, B.d);
  B.m = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, B.m); for (const [fmt, at] of [[gl.RGBA16F, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, fmt, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); }
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Buffer 3D incompleto');
  B.a1 = f16(W >> 1, H >> 1); B.a2 = f16(W >> 1, H >> 1); B.b1 = f16(W >> 2, H >> 2); B.b2 = f16(W >> 2, H >> 2); B.g1 = f16(W >> 4, H >> 4); B.g2 = f16(W >> 4, H >> 4);
}
buffers();
const TX = new Map();
function texto(x, o) {
  const k = JSON.stringify([x, o.col, o.borde, o.fondo, o.fuente]); if (TX.has(k)) return TX.get(k);
  const c = document.createElement('canvas'), q = c.getContext('2d'), ls = x.split('\n'), f = `900 180px ${o.fuente || '"Segoe UI Black","Arial Black",sans-serif'}`; q.font = f; const pad = 46;
  c.width = Math.ceil(Math.max(...ls.map(l => q.measureText(l).width)) + pad * 2); c.height = ls.length * 190 + pad * 1.4; q.font = f; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round';
  if (o.fondo) { q.fillStyle = o.fondo; q.beginPath(); q.roundRect(4, 4, c.width - 8, c.height - 8, 40); q.fill(); }
  ls.forEach((l, i) => { const y = pad * 0.7 + 95 + i * 190; if (o.borde) { q.strokeStyle = o.borde; q.lineWidth = 42; q.strokeText(l, c.width / 2, y); } q.fillStyle = o.col || '#ffffff'; q.fillText(l, c.width / 2, y); });
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const r = { t, w: c.width, h: c.height, n: ls.length }; TX.set(k, r); return r;
}
const inv = m => new DOMMatrix(m).inverse().toFloat32Array();

async function cuadro(nombre, a) {
  if (!ESCENAS[nombre]) throw new Error('No existe la escena ' + nombre);
  if (a.w && (a.w !== W || a.h !== H)) { W = cv.width = a.w; H = cv.height = a.h; buffers(); }
  const vacio = () => ({ caja: [], cil: [], toro: [] }); L = { solido: vacio(), claro: vacio(), texto: [] }; pila = [local()];
  ESC = { cam: { p: [0, 3, 8], t: [0, 2.5, 0], f: 40, giro: 0 }, sol: { d: [0.6, 1, 0.75], c: [3, 2.7, 2.3] }, amb: [0.42, 0.46, 0.6], suelo: [0.25, 0.18, 0.16], borde: [0.6, 0.7, 1], puntos: [], cielo: ['#4a90d9', '#cfe6ff'], estrellas: 0, niebla: [30, 80], foco: 0, desenfoque: 9, radio: 9, centro: null, golpe: 0, sat: 1.16 };
  ESCENAS[nombre](a); const E = ESC, c = E.cam;
  const deriva = [Math.sin(a.t * 0.9) * 0.025, Math.sin(a.t * 1.3 + 1) * 0.02, 0], ojo = c.p.map((x, i) => x + deriva[i]);
  const zn = 0.1, zf = 120, f = 1 / Math.tan(c.f * PI / 360), P = [f / (W / H), 0, 0, 0, 0, f, 0, 0, 0, 0, (zf + zn) / (zn - zf), -1, 0, 0, 2 * zf * zn / (zn - zf), 0], Vw = mirar(ojo, c.t, [Math.sin(c.giro || 0), Math.cos(c.giro || 0), 0]), VP = mul(P, Vw);
  const sd = V.n(E.sol.d), ce = E.centro || c.t, R = E.radio, sV = mirar(ce.map((x, i) => x + sd[i] * 30), ce, [0, 1, 0.01]), SM = mul([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -1 / 30, 0, 0, 0, -1, 1], sV);
  const cA = lin(E.cielo[0]), cB = lin(E.cielo[1]);
  // sombra
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, sF); gl.viewport(0, 0, NS, NS); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(PS.p); gl.uniformMatrix4fv(PS.u.VP, false, SM); lote(L.solido);
  // escena
  gl.bindFramebuffer(gl.FRAMEBUFFER, B.m); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(PC.p); gl.depthMask(false); gl.uniformMatrix4fv(PC.u.IV, false, inv(VP)); gl.uniform3fv(PC.u.ojo, ojo); gl.uniform3fv(PC.u.cA, cA); gl.uniform3fv(PC.u.cB, cB); gl.uniform1f(PC.u.estrellas, E.estrellas); gl.uniform1f(PC.u.T, a.t); cuadP(); gl.depthMask(true);
  gl.useProgram(PF.p); const u = PF.u; gl.uniformMatrix4fv(u.VP, false, VP); gl.uniformMatrix4fv(u.SM, false, SM); gl.uniform3fv(u.ojo, ojo); gl.uniform3fv(u.solD, sd); gl.uniform3fv(u.solC, E.sol.c); gl.uniform3fv(u.amb, E.amb); gl.uniform3fv(u.suelo, E.suelo); gl.uniform3fv(u.borde, E.borde); gl.uniform3fv(u.cA, cA); gl.uniform3fv(u.cB, cB); gl.uniform3fv(u.niebla, cB.map(x => x * 1.6)); gl.uniform2fv(u.nieblaR, E.niebla); gl.uniform1f(u.T, a.t);
  const pp = new Float32Array(12), pc = new Float32Array(12); E.puntos.slice(0, 4).forEach((q, i) => { pp.set(q.p, i * 3); pc.set(q.c, i * 3); }); gl.uniform3fv(u.pP, pp); gl.uniform3fv(u.pC, pc);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sT); gl.uniform1i(u.som, 0); gl.useProgram(PS.p); gl.uniformMatrix4fv(PS.u.VP, false, VP); gl.colorMask(false, false, false, false); lote(L.solido); gl.colorMask(true, true, true, true); gl.useProgram(PF.p); lote(L.solido);
  gl.useProgram(PT.p); gl.uniformMatrix4fv(PT.u.VP, false, VP); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  for (const q of L.texto) { const t = texto(q.txt, q.o.fondoCapa ? { ...q.o, col: q.o.canto || '#1a1020' } : q.o); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.uniformMatrix4fv(PT.u.M, false, q.m); const h = q.alto * t.n * t.h / (t.n * 190); gl.uniform2f(PT.u.t, h * t.w / t.h, h); gl.uniform1f(PT.u.luz, q.o.luz ?? 2); gl.uniform1f(PT.u.oscuro, q.o.fondoCapa ? 0.6 : 1); cuadP(); }
  gl.useProgram(PF.p); gl.bindTexture(gl.TEXTURE_2D, sT); gl.depthMask(false); lote(L.claro); gl.depthMask(true); gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, B.m); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, B.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  // efectos de camara
  gl.disable(gl.DEPTH_TEST); const T = (i, t, l) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, i); };
  const a1 = (p, d, fn) => { gl.bindFramebuffer(gl.FRAMEBUFFER, d ? d.f : null); gl.viewport(0, 0, d ? d.w : W, d ? d.h : H); gl.useProgram(p.p); fn(p.u); cuadP(); };
  a1(PA, B.a1, u => { T(0, B.d, u.d); gl.uniformMatrix4fv(u.IP, false, inv(P)); gl.uniform2f(u.px, 1 / W, 1 / H); });
  const bor = (o, d, x, y, k = 0) => a1(PB, d, u => { T(0, o, u.x); gl.uniform2f(u.dir, x, y); gl.uniform1f(u.corte, k); });
  bor(B.a1.t, B.a2, 1 / B.a1.w, 0); bor(B.a2.t, B.a1, 0, 1 / B.a1.h);
  bor(B.c, B.b1, 1 / B.b1.w, 0, 2.4); bor(B.b1.t, B.b2, 0, 1 / B.b1.h); bor(B.b2.t, B.g1, 1 / B.g1.w, 0); bor(B.g1.t, B.g2, 0, 1 / B.g1.h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, B.b2.f); gl.viewport(0, 0, B.b2.w, B.b2.h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(PB.p); T(0, B.g2.t, PB.u.x); gl.uniform2f(PB.u.dir, 0, 0); gl.uniform1f(PB.u.corte, 0); cuadP(); gl.disable(gl.BLEND);
  a1(PZ, null, u => { T(0, B.c, u.x); T(1, B.d, u.d); T(2, B.a1.t, u.ao); T(3, B.b2.t, u.bl); gl.uniform2f(u.px, 1 / W, 1 / H); gl.uniform2f(u.foco, E.foco || Math.hypot(...V.r(ojo, c.t)), E.desenfoque); gl.uniform2f(u.zf, zn, zf); gl.uniform1f(u.T, a.t); gl.uniform1f(u.golpe, E.golpe); gl.uniform1f(u.sat, E.sat); });
  gl.activeTexture(gl.TEXTURE0); const er = gl.getError(); if (er) throw new Error('WebGL error ' + er + ' en ' + nombre);
  const bl = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.94)), by = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < by.length; i += 32768) s += String.fromCharCode.apply(null, by.subarray(i, i + 32768)); return btoa(s);
}

// ---------- Personajes ----------
const PIEL = '#e8a878';
// Cara de ojos grandes. animo: normal | feliz | miedo | triste | enojo | picaro. b = apertura de la boca (0 a 1)
function cara(o) {
  const t = o.t || 0, an = o.animo || 'normal', b = o.b || 0, [mx, my] = o.mira || [0, 0], pp = (t + (o.fase || 0)) % 3.1 < 0.11 && !o.fijo ? 0.12 : 1, grande = an === 'miedo' ? 1.22 : 1, lado = o.sep || 0.43;
  for (const s of [-1, 1]) G({ p: [s * lado, 0.1, 0], s: [1, pp * (an === 'feliz' && b < 0.1 ? 0.85 : 1), 1] }, () => {
    bola([0, 0, 0], [0.42 * grande, 0.56 * grande, 0.11], '#fffaf2', { aspero: 0.15 });
    const k = an === 'miedo' ? 0.68 : 1; bola([mx * 0.09, my * 0.1, 0.035], [0.29 * k, 0.4 * k, 0.09], o.iris || '#4a2413', { aspero: 0.1 }); bola([mx * 0.09, my * 0.1, 0.055], [0.19 * k, 0.28 * k, 0.075], '#0d0608', { aspero: 0.08 });
    bola([mx * 0.09 + 0.055, my * 0.1 + 0.09, 0.09], [0.1 * k, 0.12 * k, 0.03], '#ffffff', { luz: 0.7 }); bola([mx * 0.09 - 0.05, my * 0.1 - 0.09, 0.09], [0.045, 0.05, 0.02], '#ffffff', { luz: 0.6 });
  });
  const ce = { normal: [0, 0.5], feliz: [-0.08, 0.55], miedo: [-0.42, 0.6], triste: [-0.42, 0.52], enojo: [0.45, 0.43], picaro: [0.2, 0.48] }[an];
  if (!o.sinCejas) for (const s of [-1, 1]) caja([s * lado, ce[1] + (an === 'picaro' && s > 0 ? 0.13 : 0) + b * 0.04, 0.03], [0.44, 0.11, 0.1], o.ceja || '#2a1712', { r: 0.045, rot: [0, 0, s * (an === 'picaro' && s > 0 ? -0.15 : ce[0])] });
  if (b > 0.1 || an === 'miedo') { const h = 0.1 + 0.36 * Math.max(b, an === 'miedo' ? 0.28 : 0), w = 0.42 - 0.1 * b + (an === 'enojo' || an === 'feliz' ? 0.14 : 0); G({ p: [0, -0.42, 0] }, () => { bola([0, 0, 0], [w, h, 0.09], '#4a0f18'); bola([0, -h * 0.22, 0.022], [w * 0.62, h * 0.45, 0.07], '#f0687a'); if (h > 0.16) caja([0, h * 0.33, 0.034], [w * 0.55, 0.065, 0.05], '#ffffff', { r: 0.02 }); }); }
  else { const c = an === 'triste' || an === 'enojo' ? -1 : 1; for (let i = -3; i <= 3; i++) { const x = i * 0.062; caja([x, -0.42 + c * x * x * 2.4 - c * 0.05, 0.005], [0.085, 0.052, 0.07], '#4a1a1c', { r: 0.026, rot: [0, 0, c * x * 4.4] }); } }
  if (o.chapas !== false) for (const s of [-1, 1]) bola([s * (lado + 0.24), -0.24, -0.015], [0.27, 0.17, 0.06], o.chapa || '#f2806c');
  if (o.llanto) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const k = (t * 0.9 + i * 0.5 + (s > 0 ? 0.2 : 0)) % 1; bola([s * (lado + 0.05), -0.16 - k * 0.62, 0.05], [0.12, 0.2, 0.1], '#8fdcff', { aspero: 0.05, luz: 0.15 }); }
}
// Mano realista de bloques: muneca en el origen, dedos hacia +y, palma hacia +z. arr = arrugas (numero o [indice, medio, anular, menique, pulgar])
function mano(o = {}) {
  const pl = o.piel || PIEL, la = o.lado || 1, A = i => Array.isArray(o.arr) ? o.arr[i] : o.arr || 0, F = i => Array.isArray(o.flex) ? o.flex[i] : o.flex || 0.12;
  caja([0, 0.72, 0], [1.42, 1.45, 0.52], pl, { r: 0.24 }); bola([la * -0.4, 0.55, 0.2], [0.62, 0.95, 0.42], pl); bola([la * 0.42, 0.5, 0.2], [0.5, 0.85, 0.36], pl);
  const dedo = (w, l, f, arr, tinte) => { let y = 0; const seg = [0.42, 0.32, 0.34]; const rec = k => { if (k > 2) return; const h = l * seg[k]; G({ p: [0, k ? l * seg[k - 1] : 0, 0], r: [f * (k ? 1.1 : 0.7), 0, 0] }, () => { caja([0, h / 2, 0], [w, h + w * 0.55, w * 0.98], tinte || pl, { r: w * 0.45, arr: arr * (k === 2 ? 1 : k ? 0.45 : 0.1) }); if (k === 2) { bola([0, h * 0.5, w * 0.2], [w * 0.92, h * 1.15, w * 0.8], tinte || pl, { arr }); caja([0, h * 0.72, -w * 0.45], [w * 0.62, h * 0.62, 0.05], '#ffd9c7', { r: 0.024, aspero: 0.2 }); } rec(k + 1); }); }; rec(0); };
  [[-0.52, 1.0], [-0.175, 1.2], [0.175, 1.12], [0.52, 0.86]].forEach(([x, l], i) => G({ p: [x * la, 1.4, 0], r: [0, 0, -x * la * (o.abre ?? 0.22)] }, () => dedo(0.345, l, F(i), A(i), o.tinte && o.tinte[i])));
  G({ p: [la * -0.62, 0.55, 0.08], r: [0.15, 0, la * (o.pulgar ?? 0.75)] }, () => dedo(0.4, 1.02, F(4) * 0.6, A(4), o.tinte && o.tinte[4]));
}
// Personaje completo parado en el origen, viendo a +z. brazos: [[adelante, afuera, codo], [..]] (0 = colgando, 1.57 = al frente, 3 = arriba)
function muneco(o = {}) {
  const t = o.t || 0, pl = o.piel || PIEL, ropa = o.ropa || '#ff7a2f', br = o.brazos || [[0.1, 0.12, 0.2], [0.1, 0.12, 0.2]], res = Math.sin(t * 2.4 + (o.fase || 0)) * 0.015, paso = o.camina ? Math.sin(t * 11) * 0.7 : 0;
  G({ p: o.p, r: [0, o.ry || 0, 0], s: o.s || 1 }, () => {
    if (!o.sentado) for (const s of [-1, 1]) G({ p: [s * 0.38, 1.12, 0], r: [s * paso, 0, 0] }, () => { caja([0, -0.5, 0], [0.7, 1.1, 0.74], o.pantalon || '#27407d', { r: 0.1, pat: 6 }); caja([0, -0.98, 0.09], [0.76, 0.3, 0.98], o.zapato || '#f5f1ea', { r: 0.11 }); });
    G({ p: [0, 1.1 + Math.abs(paso) * 0.1, 0], r: [o.inclina || 0, 0, 0], s: [1, 1 + res, 1] }, () => {
      caja([0, 0.68, 0], [1.52, 1.4, 0.86], ropa, { r: 0.16, pat: 6 });
      if (o.bata) { caja([0, 0.4, 0], [1.62, 1.95, 0.94], '#f4f7fb', { r: 0.16 }); caja([0, 0.85, 0.45], [0.42, 0.95, 0.08], ropa, { r: 0.03 }); caja([0, 0.95, 0.5], [0.14, 0.7, 0.06], o.corbata || '#c33a3a', { r: 0.03 }); caja([0.48, 0.8, 0.48], [0.34, 0.34, 0.05], '#e1e8f0', { r: 0.03 }); }
      else if (!o.liso) { caja([0, 0.28, 0.43], [0.9, 0.42, 0.1], ropa, { r: 0.05 }); toro([0, 1.34, 0.02], 1.2, 0.3, ropa, { pat: 6 }); for (const s of [-1, 1]) caja([s * 0.2, 1.0, 0.47], [0.055, 0.42, 0.055], '#fff3df', { r: 0.025 }); }
      for (const [i, s] of [-1, 1].entries()) { if (!br[i]) continue; const [f, a, c] = br[i]; G({ p: [s * 0.99, 1.16, 0], r: [-f, 0, s * a] }, () => {
        const m = o.bata ? '#f4f7fb' : ropa; caja([0, -0.3, 0], [0.5, 0.82, 0.54], m, { r: 0.16, pat: 6 });
        G({ p: [0, -0.62, 0], r: [-c, 0, 0] }, () => { caja([0, -0.26, 0], [0.47, 0.74, 0.5], m, { r: 0.14, pat: 6 }); if (o.manos) G({ p: [0, -0.52, 0], r: [PI, 0, 0], s: (o.tamManos || 0.4) }, () => mano({ piel: pl, lado: -s, arr: o.arr, flex: o.flex, ...(o.mano && o.mano[i]) })); else caja([0, -0.7, 0], [0.43, 0.42, 0.46], pl, { r: 0.15 }); if (o.lleva && o.lleva[i]) G({ p: [0, -0.92, 0] }, o.lleva[i]); }); }); }
      G({ p: [0, 1.42, 0], r: [o.cab ? o.cab[0] : 0, o.cab ? o.cab[1] : 0, (o.cab ? o.cab[2] || 0 : 0) + Math.sin(t * 1.7) * 0.02] }, () => {
        caja([0, 0.86, 0], [1.86, 1.62, 1.6], pl, { r: 0.3 }); for (const s of [-1, 1]) caja([s * 0.95, 0.78, 0], [0.2, 0.42, 0.36], pl, { r: 0.09 }); caja([0, 0.72, 0.83], [0.17, 0.15, 0.14], pl, { r: 0.06 });
        G({ p: [0, 0.84, 0.8] }, () => cara({ ...o, ceja: o.ceja || o.pelo })); (PEINADO[o.peinado || 'chino'])(o.pelo || '#1597a5', o); });
    });
  });
}
const hueso = (a, b, w, col, o) => { const d = V.r(b, a), l = Math.hypot(...d), n = V.n(d); caja(a.map((x, i) => (x + b[i]) / 2), [w, l + w * 0.6, w], col, { r: w * 0.32, rot: [Math.atan2(n[2], n[1]), 0, -Math.asin(n[0])], ...o }); };
// Brazo derecho con el dedo en la boca (usar brazos: [.., null]); k = 0 abajo, 1 en su lugar
const shh = (ropa, k = 1, arr = 0) => { const m = [0.27, mez(0.4, 1.86, k), 1.32], c = [1.12, mez(0.9, 1.38, k), 0.72]; hueso([1.0, 2.22, 0], c, 0.5, ropa); hueso(c, m, 0.47, ropa); G({ p: m, r: [0, PI, 0], s: 0.52 }, () => mano({ lado: -1, arr, flex: [0.02, 1.5, 1.5, 1.5, 1.1], pulgar: 0.35 })); };
const PEINADO = {
  chino: c => { for (let i = 0; i < 26; i++) { const f = i % 5, r = Math.floor(i / 5), x = -0.8 + f * 0.4 + (az(i) - 0.5) * 0.12, z = 0.72 - r * 0.33, q = 0.46 + az(i + 40) * 0.2; caja([x, 1.72 + az(i + 9) * 0.2 - Math.abs(x) * 0.14, z], [q, q, q], c, { r: 0.11, rot: [az(i) - 0.5, az(i + 3) - 0.5, az(i + 5) - 0.5], aspero: 0.42 }); }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) caja([s * 0.96, 1.5 - (i % 2) * 0.32, 0.3 - Math.floor(i / 2) * 0.42], [0.34, 0.44, 0.46], c, { r: 0.1, rot: [az(i) - 0.5, 0, az(i + 7) * 0.5 - 0.25] }); for (let i = 0; i < 8; i++) caja([-0.72 + (i % 4) * 0.48, 1.35 - Math.floor(i / 4) * 0.45, -0.85], [0.56, 0.56, 0.36], c, { r: 0.12 }); },
  calvo: c => { for (const s of [-1, 1]) for (let i = 0; i < 6; i++) caja([s * 0.98, 1.2 - (i % 2) * 0.32, 0.12 - Math.floor(i / 2) * 0.4], [0.36, 0.42, 0.44], c, { r: 0.13, rot: [az(i) - 0.5, 0, 0] }); G({ p: [0, 0.6, 0.86] }, () => { for (const s of [-1, 1]) caja([s * 0.19, 0, 0], [0.42, 0.16, 0.14], c, { r: 0.07, rot: [0, 0, -s * 0.22] }); }); },
  chongo: c => { caja([0, 1.62, -0.1], [2.0, 0.5, 1.75], c, { r: 0.2 }); caja([0, 1.0, -0.72], [2.0, 1.5, 0.5], c, { r: 0.2 }); for (const s of [-1, 1]) caja([s * 0.96, 1.25, 0.2], [0.26, 0.9, 0.7], c, { r: 0.11 }); for (let i = 0; i < 4; i++) caja([-0.66 + i * 0.44, 1.58, 0.72], [0.5, 0.34, 0.3], c, { r: 0.11, rot: [0, 0, 0.18] }); bola([0, 2.12, -0.2], 0.85, c); toro([0, 1.86, -0.2], 0.62, 0.14, '#ffcc33'); }
};
const lentes = () => { for (const s of [-1, 1]) toro([s * 0.43, 0.94, 0.9], 0.74, 0.075, '#20242e', { rot: [PI / 2, 0, 0], aspero: 0.2 }); caja([0, 0.96, 0.92], [0.16, 0.06, 0.06], '#20242e', { r: 0.02 }); };
