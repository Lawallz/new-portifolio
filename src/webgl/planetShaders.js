/**
 * Shaders do planeta. Todas as cores entram "cruas" (sem conversão sRGB),
 * igual à cena anterior, para bater exatamente com os hex do CSS.
 */

// Ruído simplex 3D (Ashima Arts / Stefan Gustavson, domínio público/MIT).
const noise = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
`;

/* ------------------------------------------------------------------ */
/* Planeta                                                             */
/* ------------------------------------------------------------------ */

export const planetVertex = /* glsl */ `
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vWorld;
void main(){
  vObj = position;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const planetFragment = /* glsl */ `
uniform float uTime;
uniform float uOctaves;
uniform float uDim;
uniform float uSeed;   // desloca o ruído: cada planeta tem seu próprio "clima"
uniform float uStorm;  // 0 = sem a grande tempestade
uniform float uBands;  // multiplica a frequência das faixas
uniform vec3 uLight;
uniform vec3 uDeep;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uColorC;
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vWorld;
${noise}
float fbm(vec3 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++){
    if (float(i) >= uOctaves) break;
    v += a * snoise(p);
    p *= 2.03; a *= 0.5;
  }
  return v;
}
void main(){
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 L = normalize(uLight);

  // Faixas de gás deformadas por ruído (estilo gigante gasoso)
  // Ruído esticado na horizontal: vira correntes de vento, não manchas.
  vec3 p = vObj * vec3(1.1, 4.2, 1.1);
  float warp = fbm(p + vec3(uTime * 0.02, 0.0, 0.0));
  float lat = vObj.y + warp * 0.07;
  float bandsWide = sin(lat * 8.0 + warp * 0.8) * 0.5 + 0.5;
  float bandsFine = sin(lat * 31.0 + warp * 1.6 + 1.3) * 0.5 + 0.5;

  vec3 col = mix(uDeep, uColorA, smoothstep(0.15, 0.85, bandsWide));
  col = mix(col, uColorB, smoothstep(0.55, 0.95, bandsFine) * 0.55);

  // Tempestade esmeralda (uma "grande mancha")
  vec3 sp = (vObj - normalize(vec3(0.55, -0.32, 0.77))) * vec3(1.0, 2.1, 1.0);
  float storm = smoothstep(0.32, 0.04, length(sp));
  float swirl = fbm(vObj * 5.0 + vec3(uTime * 0.04));
  col = mix(col, uColorC, storm * uStorm * (0.55 + swirl * 0.35));

  // Luz: terminador suave + lado noturno quase preto
  float ndl = dot(N, L);
  float lightWrap = smoothstep(-0.2, 0.75, ndl);
  vec3 lit = col * (0.035 + lightWrap * 1.15);

  // Brilho de borda (atmosfera vista por cima do disco)
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.6);
  lit += mix(uColorB, uColorA, lightWrap) * fres * (0.25 + lightWrap * 0.9);

  gl_FragColor = vec4(lit * uDim, 1.0);
}
`;

/* ------------------------------------------------------------------ */
/* Atmosfera (casca externa, só as faces de trás, aditiva)             */
/* ------------------------------------------------------------------ */

export const atmosphereVertex = /* glsl */ `
varying vec3 vNormalV;
varying vec3 vNormalW;
void main(){
  vNormalV = normalize(normalMatrix * normal);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const atmosphereFragment = /* glsl */ `
uniform vec3 uLight;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uIntensity;
varying vec3 vNormalV;
varying vec3 vNormalW;
void main(){
  // -z = quanto a face aponta pra longe da câmera: forte junto ao planeta, some na borda.
  float glow = pow(smoothstep(0.0, 0.62, -vNormalV.z), 1.7);
  float side = smoothstep(-0.45, 0.7, dot(normalize(vNormalW), normalize(uLight)));
  vec3 col = mix(uColorB, uColorA, side);
  gl_FragColor = vec4(col * glow * (0.25 + side * 0.95) * uIntensity, 1.0);
}
`;

/* ------------------------------------------------------------------ */
/* Anel                                                                */
/* ------------------------------------------------------------------ */

export const ringVertex = /* glsl */ `
varying float vR;
varying vec3 vWorld;
void main(){
  vR = length(position.xy);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const ringFragment = /* glsl */ `
uniform float uInner;
uniform float uOuter;
uniform float uOpacity;
uniform vec3 uLight;
uniform vec3 uCenter;
uniform float uRadius;
uniform vec3 uColorA;
uniform vec3 uColorC;
varying float vR;
varying vec3 vWorld;
void main(){
  float t = (vR - uInner) / (uOuter - uInner);
  float edge = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.82, t);
  float stripes = 0.45 + 0.55 * (0.5 + 0.5 * sin(t * 46.0 + sin(t * 9.0) * 2.2));
  float gap = 1.0 - 0.9 * exp(-pow((t - 0.63) / 0.022, 2.0));
  float alpha = edge * stripes * gap;

  // Sombra do planeta no anel: o raio até a luz cruza a esfera?
  vec3 L = normalize(uLight);
  vec3 d = vWorld - uCenter;
  float b = dot(d, L);
  float dist2 = dot(d, d) - b * b;
  float shadow = (b < 0.0) ? smoothstep(uRadius * uRadius * 0.82, uRadius * uRadius * 1.05, dist2) : 1.0;

  vec3 col = mix(uColorA, uColorC, smoothstep(0.55, 1.0, t)) * (0.12 + 0.88 * shadow);
  gl_FragColor = vec4(col, alpha * uOpacity);
}
`;

/* ------------------------------------------------------------------ */
/* Lua                                                                 */
/* ------------------------------------------------------------------ */

export const moonFragment = /* glsl */ `
uniform vec3 uLight;
uniform float uDim;
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vWorld;
${noise}
void main(){
  vec3 N = normalize(vNormalW);
  float craters = snoise(vObj * 4.0) * 0.5 + snoise(vObj * 9.0) * 0.25;
  vec3 base = mix(vec3(0.42, 0.40, 0.52), vec3(0.78, 0.77, 0.86), craters * 0.5 + 0.5);
  float ndl = smoothstep(-0.1, 0.8, dot(N, normalize(uLight)));
  gl_FragColor = vec4(base * (0.03 + ndl) * uDim, 1.0);
}
`;

/* ------------------------------------------------------------------ */
/* Estrelas                                                            */
/* ------------------------------------------------------------------ */

export const starVertex = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
uniform float uWarp;
uniform vec2 uShockCenter; // centro da onda de choque, em NDC
uniform float uShockT;     // segundos desde o clique (< 0 = sem onda)
uniform float uAspect;
attribute float aSize;
attribute float aSeed;
varying float vTwinkle;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  vTwinkle = 0.55 + 0.45 * sin(uTime * (0.6 + aSeed * 1.6) + aSeed * 40.0);
  // Em "dobra", as estrelas crescem e acendem (sensação de velocidade)
  vTwinkle = mix(vTwinkle, 1.6, uWarp);

  // Onda de choque: um anel que corre pela tela empurrando as estrelas
  float boost = 1.0;
  if (uShockT >= 0.0) {
    vec2 ndc = gl_Position.xy / gl_Position.w;
    vec2 d = ndc - uShockCenter;
    d.x *= uAspect;
    float dist = length(d);
    float wave = exp(-pow((dist - uShockT * 1.9) / 0.14, 2.0)) * exp(-uShockT * 1.1);
    vec2 dir = dist > 0.0001 ? d / dist : vec2(0.0);
    dir.x /= uAspect;
    ndc += dir * wave * 0.14;
    gl_Position.xy = ndc * gl_Position.w;
    vTwinkle += wave * 3.0;
    boost += wave * 2.5;
  }
  gl_PointSize = aSize * uPixelRatio * (24.0 / -mv.z) * (1.0 + uWarp * 1.8) * boost;
}
`;

export const starFragment = /* glsl */ `
uniform float uFade;
varying float vTwinkle;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vec3(0.86, 0.87, 1.0) * a * vTwinkle * uFade, 1.0);
}
`;

/* ------------------------------------------------------------------ */
/* Passe final: aberração cromática radial guiada pela velocidade      */
/* ------------------------------------------------------------------ */

export const finalPass = {
  uniforms: {
    tDiffuse: { value: null },
    uAmount: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uAmount;
    varying vec2 vUv;
    void main(){
      vec2 c = vUv - 0.5;
      // Desloca vermelho pra fora e azul pra dentro, mais forte nas bordas
      vec2 off = c * (dot(c, c) * 3.0 + 0.15) * uAmount;
      float r = texture2D(tDiffuse, vUv + off).r;
      vec4 g = texture2D(tDiffuse, vUv);
      float b = texture2D(tDiffuse, vUv - off).b;
      gl_FragColor = vec4(r, g.g, b, 1.0);
    }
  `,
};

/* ------------------------------------------------------------------ */
/* Anel da onda de choque (plano virado pra câmera)                    */
/* ------------------------------------------------------------------ */

export const shockVertex = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

export const shockFragment = /* glsl */ `
uniform float uLife;   // 0 → 1 ao longo da onda
uniform vec3 uColorA;
uniform vec3 uColorC;
varying vec2 vUv;
void main(){
  float d = length(vUv - 0.5) * 2.0;
  float width = mix(0.05, 0.015, uLife);
  float ring = smoothstep(width, 0.0, abs(d - 0.92));
  float inner = smoothstep(0.92, 0.0, d) * 0.12;
  vec3 col = mix(uColorC, uColorA, uLife);
  float fade = pow(1.0 - uLife, 1.6);
  gl_FragColor = vec4(col * (ring + inner) * fade * 2.2, 1.0);
}
`;

/* ------------------------------------------------------------------ */
/* Nebulosa de fundo (plano grande, ruído de baixa frequência)          */
/* ------------------------------------------------------------------ */

export const nebulaVertex = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

export const nebulaFragment = /* glsl */ `
uniform float uTime;
uniform float uScroll;
uniform float uOpacity;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uColorC;
varying vec2 vUv;
${noise}
float fbm3(vec3 p){ return snoise(p) * 0.55 + snoise(p * 2.1) * 0.3 + snoise(p * 4.3) * 0.15; }
void main(){
  vec2 uv = vUv * vec2(2.6, 1.5) + vec2(0.0, uScroll * 1.2);
  float n = fbm3(vec3(uv, uTime * 0.01));
  float m = fbm3(vec3(uv * 1.7 + 4.0, uTime * 0.008));
  float cloud = smoothstep(0.05, 0.75, n * 0.5 + 0.5) * smoothstep(-0.2, 0.6, m);
  vec3 col = mix(uColorA, uColorB, smoothstep(-0.4, 0.5, m));
  col = mix(col, uColorC, smoothstep(0.35, 0.8, n) * 0.6);
  float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x) * smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.8, vUv.y);
  gl_FragColor = vec4(col * cloud * edge * uOpacity, 1.0);
}
`;
