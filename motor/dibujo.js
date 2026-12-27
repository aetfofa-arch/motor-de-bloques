// Biblioteca de dibujo animado (corre dentro de Edge). Sirve para todos los videos.
const O = '#1d1620';
const S = (w = 11) => `stroke="${O}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const R = (x, y, w, h, f, m = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${m}/>`;
const C = (x, y, r, f, m = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${m}/>`;
const L = (x, y, a, b, f, m = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${m}/>`;
const P = (d, f = 'none', m = '') => `<path d="${d}" fill="${f}" ${m}/>`;
const T = (x, y, s, f, txt, m = '') => `<text x="${x}" y="${y}" font-size="${s}" fill="${f}" text-anchor="middle" font-family="Segoe UI Black,Arial Black" ${m}>${txt}</text>`;
const G = (x, y, e, c, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${e})">${c}</g>`;
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const suave = u => { u = lim(u); return u * u * (3 - 2 * u); };
const pop = (t, t0, d = .38) => { const u = lim((t - t0) / d) - 1; return t < t0 ? 0.001 : 1 + 2.7 * u ** 3 + 1.7 * u ** 2; };
const azar = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const grad = (id, cs, v = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${v ? 0 : 1}" y2="${v ? 1 : 0}">${cs.map((c, i) => `<stop offset="${i / (cs.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const halo = (id, c, o = .8) => `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
const DEFS = `<defs>${grad('pared', ['#f7d79a', '#eeb567', '#d98d45'])}${grad('madera', ['#b9652c', '#8f4420', '#6f3018'])}${grad('maderaL', ['#7a3719', '#c4703a', '#8d4520'], 0)}${grad('piso', ['#c98242', '#f2b868'])}${grad('oro', ['#fff0a8', '#e8ae3c', '#a86a1c'])}${grad('oroL', ['#a86a1c', '#ffe48f', '#b87820'], 0)}${grad('acero', ['#7f8fa3', '#d3dde6', '#8394a8'], 0)}${grad('vieja', ['#6c7a73', '#4b5853', '#2e3836'])}${grad('viejaM', ['#54483f', '#3a312c', '#28211f'])}${grad('viejaP', ['#3b3a37', '#6d675c'])}${grad('noche', ['#1d2b63', '#5a4c9c'])}${halo('luz', '#fff4c0', .9)}${halo('rojo', '#ff3b2a', .75)}
<filter id="veta" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".09 .006" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 .2  0 0 0 0 .07  0 0 0 0 .02  0 0 0 1.6 -.62"/></filter>
<filter id="mancha" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".006" numOctaves="4" seed="9"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .15  0 0 0 0 .05  0 0 0 1.5 -.6"/></filter><filter id="bl"><feGaussianBlur stdDeviation="22"/></filter></defs>`;
const textura = (f, x, y, w, h, o) => R(x, y, w, h, '#000', `filter="url(#${f})" opacity="${o}"`);
const rayos = o => [[60, 300], [420, 210], [760, 330]].map(([x, w]) => P(`M${x} -20h${w}L${x + w - 330} 1500h-${w * 1.3}Z`, '#fff6cf', `opacity="${o}" filter="url(#bl)"`)).join('');

// ---------- Personajes ----------
const miembro = (d, w, c) => P(d, 'none', `stroke="${O}" stroke-width="${w + 18}" stroke-linecap="round" stroke-linejoin="round"`) + P(d, 'none', `stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`);
const TIPOS = {
  chico: { piel: '#ffd3a8', ropa: '#1fa7a0', manga: '#1fa7a0', pierna: '#34508c', zapato: '#e8503a', pelo: '#5a3018' },
  mama: { piel: '#ffdcbc', ropa: '#8a55b5', manga: '#8a55b5', pierna: '#ffdcbc', zapato: '#b03a5b', pelo: '#3b2430' }
};
function personaje(o) {
  const { x, y, e = 1, tipo = 'chico', b = 0, t = 0, animo = 'normal', mira = [0, 0], bi = [-225, -285], bd = [225, -285], palido = 0, corre = 0, giro = 0, fijo = 0, lid = 0, bostezo = 0 } = o;
  const k = TIPOS[tipo], base = k.base || tipo, raro = animo === 'raro', miedo = animo === 'miedo', triste = animo === 'triste', piel = palido ? '#e9e6dc' : k.piel;
  const tiem = miedo ? Math.sin(t * 47) * 3.5 : 0, bob = Math.sin(t * 4.6) * 6 - b * 9, paso = corre ? Math.sin(t * 16) * 60 : 0;
  let s = L(0, 8, 235, 30, '#3a1a08', 'opacity=".32"');
  for (const [q, v] of [[-68, paso], [68, -paso]]) s += miembro(`M${q} -250L${q + v * .5} -45`, 34, k.pierna) + P(`M${q + v * .5 - 58} -8Q${q + v * .5 - 62} -66 ${q + v * .5 - 5} -68Q${q + v * .5 + 58} -62 ${q + v * .5 + 58} -8Z`, k.zapato, S());
  let u = '';
  const brazo = (h, l) => miembro(`M${l * 128} -535Q${(l * 128 + h[0]) / 2 + l * 62} ${(-535 + h[1]) / 2 + 45} ${h[0]} ${h[1]}`, 34, k.manga) + C(h[0], h[1], 33, piel, S(10));
  if (base === 'mama') u += P('M-228 -760Q-265 -560 -200 -500H200Q265 -560 228 -760Z', k.pelo, S());
  u += P('M-128 -590Q0 -640 128 -590Q168 -420 162 -262Q0 -215 -162 -262Q-168 -420 -128 -590Z', k.ropa, S()) + P('M70 -610Q168 -590 162 -262Q130 -245 84 -240Q120 -420 70 -610Z', '#000', 'opacity=".14"');
  if (k.simple) u += k.adorno || '';
  else if (base === 'chico') u += P('M-78 -395H78L98 -290H-98Z', '#17857f', S(8)) + P('M-36 -590V-490M36 -590V-505', 'none', 'stroke="#fff" stroke-width="9" stroke-linecap="round"') + P('M-126 -585L-92 -262M126 -585L92 -262', 'none', `stroke="${O}" stroke-width="40"`) + P('M-126 -585L-92 -262M126 -585L92 -262', 'none', 'stroke="#f2b632" stroke-width="22"');
  else u += P('M-84 -560H84L118 -255Q0 -225 -118 -255Z', '#fff3dc', S(8)) + P('M-60 -400H60V-345Q0 -300 -60 -345Z', '#ffd2dc', S(7)) + C(0, -505, 20, '#ff7a93', S(7));
  let h = L(0, -790, 232, 214, piel, S(12)) + P('M120 -970Q300 -800 130 -610Q215 -790 120 -970Z', '#7a2c10', 'opacity=".13"');
  if (!palido) h += L(-150, -715, 36, 22, '#ff7f6b', 'opacity=".45"') + L(150, -715, 36, 22, '#ff7f6b', 'opacity=".45"');
  if (base === 'chico') h += P('M-236 -800Q-262 -985 -130 -1010Q-120 -1075 -50 -1045Q0 -1110 60 -1042Q140 -1068 150 -1000Q262 -970 236 -800Q205 -880 160 -905Q120 -880 80 -920Q30 -885 -15 -922Q-60 -885 -105 -912Q-190 -890 -236 -800Z', k.pelo, S(12)) + P('M-150 -975Q-60 -1025 20 -1010', 'none', 'stroke="#a8663a" stroke-width="16" stroke-linecap="round" opacity=".8"');
  else h += C(0, -1048, 82, k.pelo, S(12)) + P('M-238 -740Q-280 -1010 0 -1015Q280 -1010 238 -740Q215 -880 90 -915Q-40 -850 -200 -870Q-225 -820 -238 -740Z', k.pelo, S(12)) + P('M-150 -960Q-60 -995 40 -985', 'none', 'stroke="#80566a" stroke-width="15" stroke-linecap="round" opacity=".8"');
  const guiño = !miedo && !raro && !fijo && t % 2.9 > 2.77, ro = miedo ? 76 : raro ? 80 : 66, rp = miedo ? 17 : raro ? 13 : 29, cierre = Math.max(lid, bostezo * .85);
  for (const l of [-1, 1]) {
    const ex = l * 88;
    if (guiño) h += P(`M${ex - 48} -782Q${ex} -755 ${ex + 48} -782`, 'none', S(12));
    else h += C(ex, -785, ro, '#fff', S(11)) + C(ex + mira[0] * 26, -785 + mira[1] * 24, rp, '#2b1a14') + C(ex + mira[0] * 26 + 9, -795 + mira[1] * 24, rp * .33, '#fff') + (cierre > .02 ? (() => { const q = lim(cierre, .03, .97), yy = -ro + 2 * ro * q, w = Math.sqrt(ro * ro - yy * yy); return P(`M${ex - w} ${-785 + yy}A${ro} ${ro} 0 ${q > .5 ? 1 : 0} 1 ${ex + w} ${-785 + yy}Z`, piel, S(10)); })() : '');
    const cy = -888 - b * 14 - (miedo ? 14 : 0), inc = miedo || triste ? 24 : -6;
    h += P(`M${ex + l * 46} ${cy + inc}Q${ex} ${cy - 16} ${ex - l * 42} ${cy - inc * .7}`, 'none', `stroke="${k.pelo}" stroke-width="19" stroke-linecap="round"`);
  }
  if (tipo === 'mama') h += [-88, 88].map(q => C(q, -785, 84, '#bfe8ff', 'fill-opacity=".12" stroke="#e0475c" stroke-width="13"')).join('') + P('M-8 -790H8', 'none', 'stroke="#e0475c" stroke-width="13"');
  if (bostezo > .15) h += L(0, -640, 40 + bostezo * 26, 18 + bostezo * 62, '#6b1420', S(11)) + L(0, -640 + bostezo * 38, 34 + bostezo * 12, bostezo * 26, '#ff7d85');
  else if (raro) { const ab = 34 + b * 62; h += P(`M-118 -706Q0 ${-672} 118 -706Q92 ${-700 + ab + 34} 0 ${-690 + ab + 34}Q-92 ${-700 + ab + 34} -118 -706Z`, b > .15 ? '#4a0d18' : '#fffdf2', S(11)) + (b > .15 ? P('M-104 -699Q0 -668 104 -699L92 -672Q0 -644 -92 -672Z', '#fffdf2', S(6)) : P('M-60 -690V-650M-20 -684V-634M20 -684V-634M60 -690V-650', 'none', S(6))); }
  else if (b > .1) { const rx = 42 - b * 6, ry = 10 + b * 44; h += L(0, -658, rx, ry, '#6b1420', S(10)) + L(0, -658 + ry * .5, rx * .62, ry * .38, '#ff7d85'); }
  else h += P(miedo ? 'M-46 -655q15 -20 30 0t30 0t30 0' : triste ? 'M-38 -642Q0 -676 38 -642' : 'M-44 -668Q0 -628 44 -668', 'none', S(11));
  if (miedo) { const g = (t * 1.1) % 1; h += P(`M205 ${-930 + g * 90}q-26 40 0 52q26 -12 0 -52Z`, '#7fd4ff', S(6)); }
  if (triste) { const g = (t * .7) % 1; h += P(`M-118 ${-706 + g * 100}q-22 36 0 46q22 -10 0 -46Z`, '#7fd4ff', S(6)); }
  h += k.extra || '';
  u += `<g transform="rotate(${(Math.sin(t * 2.3) * 2.4 + b * 2.5).toFixed(2)} 0 -600)">${h}</g>` + brazo(bi, -1) + brazo(bd, 1);
  return G(x + tiem, y, e, s + `<g transform="translate(0 ${bob.toFixed(1)})">${u}</g>`, giro);
}
function sombra(x, y, e, t, saluda) {
  const a = Math.sin(t * 15), m = d => P(d, 'none', 'stroke="#0d0a14" stroke-width="46" stroke-linecap="round" stroke-linejoin="round"');
  return G(x, y, e, L(0, 5, 190, 26, '#000', 'opacity=".4"') + (saluda ? m('M-50 -260V-20M50 -260V-20') + m(`M110 -520L215 -600L${235 + a * 45} -760M-110 -520L-180 -300`) : m(`M-50 -270L${-70 + a * 70} -140L${-60 + a * 110} -15M50 -270L${70 - a * 70} -140L${60 - a * 110} -15`) + m(`M-110 -530L-215 ${-450 + a * 60}L-150 ${-330 + a * 90}M110 -530L215 ${-450 - a * 60}L150 ${-330 - a * 90}`)) +
    P('M-125 -580Q0 -640 125 -580L105 -230H-105Z', '#0d0a14') + L(0, -760, 190, 178, '#0d0a14') + P('M-150 -860L-120 -990L-60 -915L0 -1010L60 -915L120 -990L150 -860Z', '#0d0a14') +
    [-72, 72].map(q => C(q, -780, 95, 'url(#rojo)') + L(q, -780, 40, 48, '#ff4a35') + C(q, -776, 13, '#fff2c9')).join('') + P('M-85 -672L-55 -645L-28 -672L0 -645L28 -672L55 -645L85 -672Q0 -580 -85 -672Z', '#ff4a35'));
}

// ---------- Objetos ----------
const planta = (x, y, e, viva = 1) => G(x, y, e, [-95, -58, -20, 22, 60, 98].map((a, i) => P(`M0 -120Q${a * .5} -290 ${a * (viva ? 1.75 : 2)} ${viva ? -350 + Math.abs(a) * 1.1 : -130}Q${a * 1.5} -210 0 -120Z`, viva ? (i % 2 ? '#3f9a4e' : '#2c7a40') : '#7d6a3f', S(8))).join('') + P('M-82 -135H82L60 0H-60Z', viva ? '#d8653a' : '#5e4b42', S(10)) + R(-94, -158, 188, 38, viva ? '#ec8150' : '#6d594e', `rx="10" ${S(10)}`));
const lampara = (x, y, e, on = 1) => C(x, y + 40 * e, 300 * e, 'url(#luz)', `opacity="${on ? .85 : .15}"`) + G(x, y, e, P('M0 -90V-20', 'none', S(12)) + P('M-70 60L-42 -30H42L70 60Z', on ? '#ffe9a6' : '#8b8468', S(10)) + L(0, 62, 70, 13, on ? '#fff8dc' : '#6d6751', S(8)));
function edificio(x, y, e, p6, t) {
  const piso = (i, c, n) => R(-150, -150 * i, 300, 150, c, S(12)) + [-88, 88].map(q => R(q - 34, -150 * i + 38, 68, 76, n === 6 ? '#ff5b46' : '#ffe27a', `rx="6" ${S(9)}`) + P(`M${q} ${-150 * i + 38}v76`, 'none', S(6))).join('') + T(0, -150 * i + 103, 74, '#fff', n, `stroke="${O}" stroke-width="12" paint-order="stroke"`);
  let s = L(0, 6, 250, 34, '#3a1a08', 'opacity=".3"') + L(0, 0, 225, 30, '#8a9a56', S(10));
  for (let i = 1; i <= 5; i++) s += piso(i, i % 2 ? '#e8734a' : '#f08c57', i);
  s += `<g transform="translate(0 ${-150 * 6 * p6})">${P('M-178 -750 h356 l-34 -62 h-288Z'.replace(/-750/, '-' + 750 * (1 - p6)).replace('h356', 'h356'), '#3d63a8', S(12))}</g>`.replace(/translate\(0 [^)]*\)/, 'translate(0 ' + (-150 * lim(p6, 0, 1.2)) + ')').replace(/M-178 -[\d.]+/, 'M-178 -750');
  if (p6 > .05) s += C(0, -825, 300, 'url(#rojo)', `opacity="${(.6 + .4 * Math.sin(t * 9)).toFixed(2)}"`) + `<g transform="translate(0 -750) scale(1 ${p6}) translate(0 750)">${piso(6, '#5b2f66', 6)}</g>`;
  return G(x, y, e, s);
}
function panel(x, y, e, n, t) {
  const b = (i, q, w) => { const on = i === n || i === 3; return (on ? C(q, w, 130, 'url(#luz)') : '') + C(q, w, 66, on ? '#ffc93c' : '#f4ead6', S(11)) + T(q, w + 27, 74, on ? '#7a3500' : '#4a3a35', i); };
  return G(x, y, e, R(-210, -520, 440, 900, '#7a4a12', 'rx="46" opacity=".35"') + R(-220, -540, 440, 900, 'url(#oro)', `rx="46" ${S(13)}`) + R(-150, -490, 300, 230, '#1a0d10', `rx="26" ${S(12)}`) + (n === 6 ? C(0, -375, 270, 'url(#rojo)', `opacity="${.6 + .4 * Math.sin(t * 10)}"`) : '') + T(0, -305, 205, n === 6 ? '#ff4a35' : '#ffb03a', n) + b(5, 0, -160) + b(3, -95, 10) + b(4, 95, 10) + b(1, -95, 180) + b(2, 95, 180) + [[-185, -505], [185, -505], [-185, 325], [185, 325]].map(q => C(q[0], q[1], 13, '#a86a1c', S(5))).join(''));
}
function cartel(x, y, e, fecha, circulo = 0, rot = -3) {
  return G(x, y, e, R(-282, -385, 590, 800, '#1a0c05', 'opacity=".35"') + P('M-295 -400L292 -395L298 385L262 398L215 384L160 400L-292 395Z', '#fff0cb', S(13)) + T(0, -300, 78, '#d3262e', '¿DÓNDE ESTÁ?', 'textLength="520" lengthAdjust="spacingAndGlyphs"') + R(-205, -262, 410, 400, '#8fd0e6', S(11)) +
    `<svg x="-200" y="-257" width="400" height="390" viewBox="-300 -1120 600 585">${personaje({ x: 0, y: 0, t: 1 })}</svg>` + T(0, 205, 46, '#4a2c1c', 'DESAPARECIDO') + T(0, 312, 92, '#d3262e', fecha, 'textLength="480" lengthAdjust="spacingAndGlyphs"') +
    (circulo ? P('M-265 285C-270 190 260 175 278 275C290 375 -240 385 -268 290', 'none', `stroke="#ff2a2a" stroke-width="19" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1 - circulo}"`) : '') + C(0, -385, 23, '#e8343f', S(8)), rot);
}
const puertasAsc = (a, y = 0, h = 1920) => { const d = 540 * suave(a); return [[-d, 1], [540 + d, 0]].map(([x, z]) => R(x, y, 540, h, 'url(#acero)', S(14)) + R(x + 70, y + 170, 400, h - 420, 'none', 'stroke="#6b7b90" stroke-width="10" rx="20" opacity=".6"') + R(z ? x + 505 : x + 12, y, 22, h, '#4d5a6b', 'opacity=".5"')).join(''); };
const burbuja = (x, y, e, txt) => G(x, y, e, P('M-215 -120H215Q265 -120 265 -70V50Q265 100 215 100H-60L-140 185L-135 100H-215Q-265 100 -265 50V-70Q-265 -120 -215 -120Z', '#fff', S(13)) + txt);
const calendario = (x, y, e, n, vuelta) => G(x, y, e, R(-160, -170, 330, 350, '#1a0c05', 'opacity=".3" rx="26"') + R(-170, -180, 340, 350, '#fffaf0', `rx="26" ${S(13)}`) + P('M-170 -80V-154Q-170 -180 -144 -180H144Q170 -180 170 -154V-80Z', '#e8434b', S(13)) + [-85, 85].map(q => R(q - 13, -215, 26, 70, '#d5dbe3', `rx="12" ${S(9)}`)).join('') + T(0, 75, 150, '#3a2230', n) + T(0, 138, 56, '#d3262e', 'AÑOS'), Math.sin(vuelta * 22) * 3);
const polvoAire = (t, n = 60) => { const z = azar(77); let s = ''; for (let i = 0; i < n; i++) { const a = z(), b = z(), c = z(); s += C((a * 1080 + Math.sin(t * .8 + i) * 40).toFixed(1), ((b * 1920 + t * (25 + c * 50)) % 1920).toFixed(1), (3 + c * 7).toFixed(1), '#fff3d0', `opacity="${(.2 + c * .45).toFixed(2)}"`); } return s; };
const araña = (x, y, t) => P(`M${x} 0V${y}`, 'none', 'stroke="#f0eee4" stroke-width="5" opacity=".8"') + G(x, y, 1, [-1, 1].map(l => [0, 1, 2, 3].map(i => P(`M${l * 25} ${i * 9}Q${l * 75} ${-45 + i * 28 + Math.sin(t * 12 + i) * 7} ${l * 92} ${15 + i * 27}`, 'none', S(9))).join('')).join('') + C(0, 12, 48, '#41335a', S(9)) + C(-17, 8, 15, '#fff') + C(17, 8, 15, '#fff') + C(-15, 11, 7, O) + C(19, 11, 7, O));

// ---------- Fondos (se dibujan una vez por escena) ----------
const FONDOS = {
  vestibulo: () => R(0, 0, 1080, 1920, 'url(#pared)') + [90, 270, 450, 630, 810, 990].map(x => R(x - 14, 0, 28, 1250, '#fff2c4', 'opacity=".22"')).join('') + textura('mancha', 0, 0, 1080, 1920, .35) +
    R(0, 960, 1080, 420, 'url(#madera)', S(9)) + [30, 240, 700, 910].map(x => R(x, 1010, 160, 310, '#a4562a', 'rx="12" stroke="#4a1f0e" stroke-width="8"')).join('') + R(0, 940, 1080, 34, 'url(#oro)', S(8)) + textura('veta', 0, 960, 1080, 420, .6) +
    P('M0 1380H1080V1920H0Z', 'url(#piso)') + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => P(`M${540 + (i - 4) * 150} 1380L${540 + (i - 4) * 330} 1920`, 'none', 'stroke="#a55c26" stroke-width="7" opacity=".6"')).join('') + [1450, 1560, 1720].map(y => P(`M0 ${y}H1080`, 'none', 'stroke="#a55c26" stroke-width="7" opacity=".6"')).join('') +
    P('M250 1385V560Q250 330 540 330Q830 330 830 560V1385Z', 'url(#oroL)', S(12)) + P('M310 1385V590Q310 400 540 400Q770 400 770 590V1385Z', '#6f3018', S(10)) + R(345, 600, 190, 785, 'url(#acero)', S(9)) + R(545, 600, 190, 785, 'url(#acero)', S(9)) + R(450, 460, 180, 100, '#241014', `rx="16" ${S(9)}`) + P('M480 530l28 -40 28 40ZM552 490h50l-25 40Z', '#ffb03a') +
    R(30, 560, 170, 220, 'url(#oro)', S(9)) + R(52, 582, 126, 176, '#7cc4d8') + P('M52 758V700L95 640L130 690L150 665L178 705V758Z', '#4b8f58') + C(145, 620, 16, '#fff3b0') + lampara(920, 560, 1) + planta(985, 1470, 1.05) + rayos(.2),
  cabina: () => R(0, 0, 1080, 1920, 'url(#madera)') + [0, 360, 720].map(x => R(x + 22, 330, 316, 620, 'url(#maderaL)', 'rx="18" stroke="#4a1f0e" stroke-width="10"') + R(x + 22, 1060, 316, 330, 'url(#maderaL)', 'rx="18" stroke="#4a1f0e" stroke-width="10"')).join('') + textura('veta', 0, 0, 1080, 1430, .75) +
    R(-20, 985, 1120, 40, 'url(#oro)', S(9)) + [100, 540, 980].map(x => C(x, 1005, 30, 'url(#oro)', S(8))).join('') + P('M0 0H1080V170L960 260H120L0 170Z', '#ffe5a0', S(10)) + L(540, 130, 330, 62, '#fffbe6', S(9)) + C(540, 200, 760, 'url(#luz)', 'opacity=".75"') +
    R(0, 1420, 1080, 500, '#b23a3a') + textura('mancha', 0, 1420, 1080, 500, .8) + [0, 1, 2, 3, 4, 5].map(i => [0, 1, 2].map(j => P(`M${i * 216 - 108 * (j % 2) + 108} ${1510 + j * 160}l54 42l-54 42l-54 -42Z`, '#e8a53c', 'opacity=".55"')).join('')).join('') + R(0, 1405, 1080, 30, 'url(#oro)', S(8)),
  pasillo: v => {
    const w = v ? 'url(#vieja)' : 'url(#pared)', m = v ? 'url(#viejaM)' : 'url(#madera)';
    let s = R(0, 0, 1080, 1920, w) + P('M0 0H1080L735 560H345Z', v ? '#39423f' : '#fbe3b0', S(7)) + P('M0 0L345 560V1130L0 1920Z', w, S(7)) + P('M1080 0L735 560V1130L1080 1920Z', w, S(7)) + P('M1080 0L735 560V1130L1080 1920Z', '#5a1f00', 'opacity=".14"');
    for (const d of [0, 1]) { const X = q => d ? 1080 - q : q; s += P(`M${X(0)} 1180L${X(345)} 890V1130L${X(0)} 1920Z`, m, S(8)) + P(`M${X(40)} 560L${X(165)} 640V1445L${X(40)} 1800Z`, v ? '#4a3c35' : '#c4602f', S(10)) + P(`M${X(62)} 640L${X(143)} 690V1010L${X(62)} 1080Z`, v ? '#3a2f2a' : '#a34a22', S(6)) + P(`M${X(235)} 685L${X(305)} 725V1190L${X(235)} 1335Z`, v ? '#4a3c35' : '#c4602f', S(9)) + C(X(148), 1130, 15, '#f2c24a', S(6)) + C(X(294), 975, 9, '#f2c24a', S(5)); }
    s += P('M0 1920L345 1130H735L1080 1920Z', v ? 'url(#viejaP)' : 'url(#piso)', S(7)) + P('M235 1920L455 1130H625L845 1920Z', v ? '#5a3f3c' : '#cf3f3f', S(7)) + P('M285 1920L468 1130H612L795 1920Z', 'none', `stroke="${v ? '#8d7a58' : '#f5c04a'}" stroke-width="11"`) + R(345, 560, 390, 570, v ? '#4d5a55' : '#f1bd70', S(8)) + R(445, 720, 190, 410, v ? '#4a3c35' : '#c4602f', S(11)) + R(475, 760, 130, 130, v ? '#3a2f2a' : '#a34a22', S(6)) + T(540, 850, 78, '#f2c24a', '3') + C(612, 945, 13, '#f2c24a', S(6));
    s += textura('mancha', 0, 0, 1080, 1920, v ? 1 : .4) + lampara(540, 290, 1.15, !v) + lampara(540, 520, .55, !v) + planta(255, 1650, .95, !v) + planta(835, 1650, .95, !v);
    if (v) for (const d of [0, 1]) { const X = q => d ? 1080 - q : q; for (const q of [130, 230, 340]) s += P(`M${X(0)} ${q}Q${X(q * .38)} ${q * .38} ${X(q)} 0`, 'none', 'stroke="#e8ece6" stroke-width="5" opacity=".6"'); for (const [a, b] of [[350, 75], [270, 270], [75, 350]]) s += P(`M${X(0)} 0L${X(a)} ${b}`, 'none', 'stroke="#e8ece6" stroke-width="5" opacity=".6"'); s += P(`M${X(210)} 470l${d ? -30 : 30} 70 ${d ? 25 : -25} 45 ${d ? -35 : 35} 90`, 'none', S(9)); }
    return s + (v ? '' : rayos(.14));
  },
  viejo: () => FONDOS.pasillo(1),
  puerta: () => R(0, 0, 1080, 1920, 'url(#vieja)') + textura('mancha', 0, 0, 1080, 1920, 1) + R(250, 110, 900, 1500, 'url(#madera)', S(14)) + R(310, 170, 900, 1440, 'url(#maderaL)', S(10)) + textura('veta', 310, 170, 770, 1440, .9) + R(0, 1600, 1080, 320, 'url(#viejaP)', S(10)) + C(760, 560, 700, 'url(#luz)', 'opacity=".45"'),
  sala: () => R(0, 0, 1080, 1920, 'url(#pared)') + [60, 180, 300, 420, 540, 660, 780, 900, 1020].map(x => R(x - 22, 0, 44, 1300, '#e5914f', 'opacity=".22"')).join('') + textura('mancha', 0, 0, 1080, 1920, .35) +
    R(600, 380, 380, 440, '#a4562a', S(12)) + R(630, 410, 320, 380, 'url(#noche)', S(9)) + C(850, 510, 46, '#fff6cc') + [[690, 480], [740, 580], [900, 650], [670, 690]].map(q => C(q[0], q[1], 6, '#fff')).join('') + P('M790 410V790M630 600H950', 'none', 'stroke="#a4562a" stroke-width="16"') + P('M570 350Q640 600 575 850H510V350ZM1010 350Q940 600 1005 850H1080V350Z', '#d9484f', S(10)) + R(490, 335, 590, 30, 'url(#oro)', S(8)) +
    R(-20, 520, 400, 860, 'url(#madera)', S(12)) + [560, 760, 960, 1160].map((y, j) => R(10, y, 340, 170, '#54230f', S(8)) + [0, 1, 2, 3, 4, 5].map(i => R(22 + i * 46, y + 28 + ((i * 7 + j * 5) % 4) * 11, 42, 142 - ((i * 7 + j * 5) % 4) * 11, ['#d9484f', '#3d8f9a', '#f2b632', '#6f9a4b', '#7d5aa8', '#e8804a'][(i + j * 2) % 6], S(6))).join('')).join('') + lampara(180, 420, 1.05) +
    R(0, 1370, 1080, 550, 'url(#piso)') + textura('veta', 0, 1370, 1080, 550, .4) + R(0, 1350, 1080, 34, '#8f4420', S(8)) + L(540, 1690, 520, 150, '#3f8f96', S(10)) + L(540, 1690, 440, 115, 'none', 'stroke="#f7d79a" stroke-width="12"') + R(520, 1050, 620, 330, '#d8653a', `rx="60" ${S(12)}`) + R(480, 1160, 130, 260, '#ec8150', `rx="46" ${S(12)}`) + rayos(.12)
};

// ---------- Cuadro: compone fondo + frente en un lienzo y devuelve un JPEG en base64 ----------
let fondoActual = '', capaFondo = null, salidaCv = null;
const lienzo = c => `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">${c}</svg>`;
const rasterizar = async c => { const im = new Image(), u = URL.createObjectURL(new Blob([lienzo(c)], { type: 'image/svg+xml' })); im.src = u; try { await im.decode(); } finally { URL.revokeObjectURL(u); } return im; };
const nuevoCv = () => { const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; return c; };
// q.cam = [zoom, centroX, centroY] mueve la camara; q.encima = dibujo fijo sobre todo (parpados, contadores)
async function cuadro(nombre, a) {
  const q = ESCENAS[nombre](a);
  if (fondoActual !== q.fondo) {
    capaFondo = nuevoCv(); const g = capaFondo.getContext('2d', { willReadFrequently: true });
    g.filter = 'blur(1.6px)'; g.drawImage(await rasterizar(DEFS + FONDOS[q.fondo]()), 0, 0); fondoActual = q.fondo;
  }
  const z = 1.04 + (q.zoom ?? .05) * a.t / a.dur, dx = (q.sacude || 0) * Math.sin(a.t * 53), dy = (q.sacude || 0) * Math.cos(a.t * 67);
  const [cz, qx, qy] = q.cam || [1, 540, 960], cx = lim(qx, 540 / cz, 1080 - 540 / cz), cy = lim(qy, 960 / cz, 1920 - 960 / cz), camara = `translate(540 960) scale(${cz}) translate(${-cx} ${-cy})`;
  const ancho = Math.max(420, a.titulo.length * 47 + 90), pt = a.primera ? pop(a.t, 0, .3) : 1;
  const rot = q.sinRotulo ? '' : G(540, 262, pt, R(-ancho / 2 + 8, -58, ancho, 134, '#0d0a1c', 'rx="20" opacity=".45"') + R(-ancho / 2, -68, ancho, 134, q.colorRotulo || '#2f3272', `rx="20" ${S(10)}`) + T(0, 30, 80, '#fff', a.titulo, `textLength="${ancho - 80}" lengthAdjust="spacingAndGlyphs" stroke="${O}" stroke-width="10" paint-order="stroke"`), -3 + Math.sin(a.t * 1.7) * .7);
  const frente = await rasterizar(DEFS + `<g transform="${camara}"><g transform="translate(${dx * .6} ${dy * .6})">${q.frente}</g></g>` + (q.encima || '') + rot);
  salidaCv ||= nuevoCv(); const g = salidaCv.getContext('2d', { willReadFrequently: true, alpha: false });
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, 1080, 1920);
  g.translate(540, 960); g.scale(cz, cz); g.translate(-cx, -cy);
  g.translate(540 + dx, 864 + dy); g.scale(z, z); g.translate(-540, -864); g.drawImage(capaFondo, 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(frente, 0, 0);
  return salidaCv.toDataURL('image/jpeg', .94).slice(23);
}
