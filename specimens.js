const specimenTemplates = new Map();
const wovenTones = new Set([0x30484c,0x697773,0x29343b,0x563e3b]);
const mineralTones = new Set([0xe6d6ad,0xe9c69a,0xe7be82,0xb9ae8a,0xa9b79b,0xc69b61,0x806f58]);
let specimenSurface, specimenLight;

function specimenMaterials() {
  if (specimenSurface) return;
  const grain = makeTex(128, 128, (ctx, width, height) => {
    const rand = seededRand(4703), pixels = ctx.createImageData(width, height);
    for (let row = 0; row < height; row++) for (let col = 0; col < width; col++) {
      const offset = (row * width + col) * 4, stripe = Math.cos(2 * Math.PI * (col / 8 + Math.sin(row / height * Math.PI * 4) * 0.6));
      const patina=0.5+0.5*Math.sin(col/128*2*Math.PI*3+1.4*Math.sin(row/128*2*Math.PI*2));
      const thread=Math.cos(row*Math.PI/2)*Math.cos(col*Math.PI/4), noise=rand(), tau=Math.PI*2;
      const scaleX=(col/16+0.5*(Math.floor(row/16)%2))%1-0.5, scaleY=(row%16)/16-0.5;
      const lip=Math.abs(Math.hypot(scaleX*1.35,scaleY+0.22)-0.58),shell=1-Math.exp(-lip*13);
      const vein=Math.abs(Math.sin(tau*(col/64+0.27*Math.sin(tau*row/128)+0.085*Math.sin(tau*row/32))));
      pixels.data.set([110+49*stripe+33*thread+34*noise,49+127*shell+42*patina+32*noise,112+73*Math.min(1,vein*6)+33*noise,255],offset);
    }
    ctx.putImageData(pixels, 0, 0);
  }, 1, 1, false);
  specimenSurface = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.12 });
  specimenSurface.onBeforeCompile = shader => {
    shader.uniforms.skinGrain = { value: grain };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float finishType; varying float skinFinish; varying vec3 skinPos; varying vec3 skinNormal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nskinPos = position; skinNormal = normal; skinFinish = finishType;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D skinGrain; varying float skinFinish; varying vec3 skinPos; varying vec3 skinNormal;').replace('#include <color_fragment>', `#include <color_fragment>
      vec3 weights = abs(normalize(skinNormal)); weights *= weights; weights /= max(dot(weights,vec3(1.0)),0.001);
      vec3 grainSample=texture2D(skinGrain,skinPos.yz*1.12).rgb*weights.x+texture2D(skinGrain,skinPos.xz*1.12).rgb*weights.y+texture2D(skinGrain,skinPos.xy*1.12).rgb*weights.z;
      float grain=skinFinish<0.5?grainSample.g:(skinFinish<1.5?grainSample.r:grainSample.b);
      float relief=grain*(skinFinish<0.5?0.018:(skinFinish<1.5?0.007:0.004));
      diffuseColor.rgb *= 0.42+0.90*grain;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp((skinFinish<0.5?0.43:(skinFinish<1.5?0.77:0.31))+(grain-0.55)*0.34,0.24,0.94);').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 tangentX=dFdx(-vViewPosition),tangentY=dFdy(-vViewPosition),crossX=cross(tangentY,normal),crossY=cross(normal,tangentX);
      float jacobian=dot(tangentX,crossX); if(abs(jacobian)>0.00000001) normal=normalize(abs(jacobian)*normal-sign(jacobian)*(dFdx(relief)*crossX+dFdy(relief)*crossY));`);
  };
  specimenLight = new THREE.MeshBasicMaterial({ vertexColors: true });
}

class SpecimenSculpt {
  constructor() { specimenMaterials(); this.root = new THREE.Group(); this.batches = new Map(); this.colors = new Map(); }
  joint(parent, name, x = 0, y = 0, z = 0) {
    const joint = new THREE.Group(); joint.name = name; joint.position.set(x, y, z); parent.add(joint); return joint;
  }
  lattice(parent, tint, rings, sides, point, luminous = false) {
    const material = luminous ? specimenLight : specimenSurface;
    if (!this.batches.has(parent)) this.batches.set(parent, new Map());
    const pair = this.batches.get(parent);
    if (!pair.has(material)) pair.set(material, { pos: [], colors: [], finish: [], index: [] });
    const batch = pair.get(material), base = batch.pos.length / 3;
    if (!this.colors.has(tint)) this.colors.set(tint, new THREE.Color(tint).convertSRGBToLinear());
    const color = this.colors.get(tint), finish = wovenTones.has(tint) ? 1 : mineralTones.has(tint) ? 2 : 0;
    for (let row = 0; row < rings; row++) for (let side = 0; side < sides; side++) {
      const angle = 2 * Math.PI * side / sides, coord = point(row, angle); batch.pos.push(...coord);
      const mottling = luminous ? 1 : 0.97 + 0.055 * Math.sin(row * 1.21 + 3 * angle) + 0.025 * Math.sin(5 * angle - row);
      batch.colors.push(color.r * mottling, color.g * mottling, color.b * mottling);
      batch.finish.push(finish);
      if (row === rings - 1) continue;
      const start = base + row * sides + side, next = base + row * sides + (side + 1) % sides;
      batch.index.push(start, next, start + sides, next, next + sides, start + sides);
    }
  }
  hull(parent, tint, axis, contours, sides = 18, luminous = false) {
    this.lattice(parent, tint, contours.length, sides, (row, angle) => {
      const [along, width, depth, offsetX = 0, offset = 0] = contours[row];
      return axis === 'y' ? [offsetX + width * Math.cos(angle), along, offset - depth * Math.sin(angle)] : [offsetX + width * Math.cos(angle), offset + depth * Math.sin(angle), along];
    }, luminous);
  }
  oval(parent, tint, x, y, z, width, height, depth, luminous = false, sides = 14) {
    const contours = [];
    for (let row = 0; row <= 8; row++) { const angle = Math.PI * row / 8, ring = Math.max(0.002, Math.sin(angle)); contours.push([y - Math.cos(angle) * height, width * ring, depth * ring, x, z]); }
    this.hull(parent, tint, 'y', contours, sides, luminous);
  }
  cord(parent, tint, knots, sides = 7, steps = 7, luminous = false) {
    const curve = new THREE.CatmullRomCurve3(knots.map(knot => new THREE.Vector3(...knot.slice(0, 3))));
    const frames = curve.computeFrenetFrames(steps, false), points = curve.getSpacedPoints(steps);
    this.lattice(parent, tint, steps + 1, sides, (row, angle) => {
      const param = curve.getUtoTmapping(row / steps) * (knots.length - 1), index = Math.min(knots.length - 2, Math.floor(param));
      const radius = Math.max(0.001, THREE.MathUtils.lerp(knots[index][3], knots[index + 1][3], param - index));
      const normal = frames.normals[row], binormal = frames.binormals[row], center = points[row], horizontal = radius * Math.cos(angle), vertical = radius * Math.sin(angle);
      return [center.x + normal.x * horizontal + binormal.x * vertical, center.y + normal.y * horizontal + binormal.y * vertical, center.z + normal.z * horizontal + binormal.z * vertical];
    }, luminous);
  }
  finish() {
    for (const [joint, pair] of this.batches) for (const [material, batch] of pair) {
      const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(batch.pos, 3));
      shape.setAttribute('finishType',new THREE.Float32BufferAttribute(batch.finish,1));
      shape.setAttribute('color', new THREE.Float32BufferAttribute(batch.colors, 3)); shape.setIndex(batch.index); shape.computeVertexNormals(); shape.computeBoundingSphere();
      const surface = new THREE.Mesh(shape, material); surface.castShadow = surface.receiveShadow = material === specimenSurface; joint.add(surface);
    }
    return this.root;
  }
}

function sculptKilnHound(art) {
  const clay = 0x984b3a, plates = 0xba6a43, dark = 0x4c3735, horn = 0xe9c69a, seams = 0xe3955a;
  for (let index = 0; index < 5; index++) {
    const size = [1, 1.08, 0.92, 0.75, 0.53][index];
    const body = art.joint(art.root, `trunk${index}`, 0, 0.5, 0.49 - index * 0.37);
    art.oval(body, clay, 0, 0, 0, 0.37 * size, 0.29 * size, 0.35);
    art.hull(body, plates, 'z', [[-0.39,0.008,0.012,0,0.21],[-0.22,0.27*size,0.11,0,0.19],[0.04,0.35*size,0.14,0,0.15],[0.20,0.27*size,0.07,0,0.14],[0.26,0.01,0.01,0,0.12]]);
    art.cord(body, horn, [[0,0.22,0,0.09],[0,0.47*size,-0.13,0.065],[0,0.62*size,-0.34,0.004]], 8);
    for (const side of [-1, 1]) {
      for (let ridge = 0; ridge < 3; ridge++) { const depth = 0.14 - ridge * 0.10;
        art.cord(body, ridge === 0 ? horn : seams, [[side*0.085,0.25*size,depth,0.017],[side*0.29*size,0.18*size,depth-0.05,0.024],[side*0.36*size,-0.035,depth-0.12,0.008]], 6, 6);
      }
      if (index >= 3) continue;
      const leg = art.joint(body, `leg${index}_${side}`, side*0.25, -0.02, 0);
      art.cord(leg, clay, [[0,0,0,0.145],[side*0.23,0.12,-0.09,0.12],[side*0.42,0.05,-0.12,0.085]]);
      const foot = art.joint(leg, `foot${index}_${side}`, side*0.42,0.05,-0.12);
      art.oval(foot, dark, 0,0,0,0.11,0.11,0.13);
      art.cord(foot, plates, [[0,0,0,0.094],[side*0.065,-0.22,0.12,0.078],[side*0.11,-0.42,0.27,0.042]]);
      for (let toe = -1; toe <= 1; toe++) art.cord(foot,horn,[[side*0.11,-0.42,0.25,0.042],[side*0.11+toe*0.06,-0.45,0.34,0.028],[side*0.10+toe*0.105,-0.47,0.42,0.002]],6,5);
    }
    if (index === 0) {
      const head = art.joint(body,'head',0,0.07,0.28);
      art.hull(head,horn,'z',[[-0.20,0.10,0.12,0,0.07],[-0.07,0.30,0.23,0,0.10],[0.16,0.26,0.19,0,0.07],[0.46,0.17,0.094,0,0.014],[0.61,0.065,0.05,0,-0.025],[0.64,0.006,0.006,0,-0.035]],22);
      art.oval(head,dark,0,-0.095,0.33,0.145,0.053,0.23);
      for (const side of [-1,1]) {
        art.oval(head,dark,side*0.224,0.135,0.24,0.065,0.064,0.08);
        art.oval(head,0xa4f4aa,side*0.246,0.143,0.267,0.039,0.024,0.056,true);
        art.cord(head,plates,[[side*0.10,0.22,0.22,0.05],[side*0.23,0.28,0.07,0.088],[side*0.33,0.35,-0.20,0.029],[side*0.35,0.40,-0.32,0.002]]);
        art.cord(head,dark,[[side*0.18,0.05,0.27,0.028],[side*0.17,0.03,0.43,0.018],[side*0.09,-0.003,0.56,0.005]],6,5);
      }
    } else if (index === 4) art.cord(body,plates,[[0,0,-0.1,0.14],[0.08,-0.05,-0.42,0.09],[0.18,0.03,-0.69,0.04],[0.21,0.17,-0.83,0.003]],8,10);
  }
}

function sculptWeaver(art, crown = false) {
  const shell = crown ? 0x6a3441 : 0x304b48, ridges = crown ? 0xac6752 : 0x67877b, dark = 0x313336;
  const horn = crown ? 0xe7be82 : 0xb9ae8a, glint = crown ? 0xffc777 : 0x98f3cf;
  const body = art.joint(art.root,'body',0,0.70,0);
  art.hull(body,shell,'z',[[-1.28,0.008,0.008,0,0.28],[-1.15,0.32,0.22,0,0.32],[-0.89,0.51,0.39,0,0.32],[-0.52,0.55,0.42,0,0.28],[-0.22,0.4,0.28,0,0.15],[-0.12,0.21,0.16,0,0.08]],24);
  for (let band = 0; band < 5; band++) {
    const depth = -0.99 + band*0.155, width = 0.41 + Math.sin(band*Math.PI/4)*0.11;
    for (const side of [-1,1]) art.cord(body,ridges,[[0,0.61,depth-0.09,0.03],[side*width*0.63,0.58,depth,0.038],[side*width,0.29,depth+0.07,0.029],[side*width*0.90,0.12,depth+0.12,0.008]],7,9);
  }
  art.oval(body,shell,0,0.05,0.16,0.43,0.31,0.53);
  art.hull(body,ridges,'z',[[0.17,0.12,0.07,0,0.18],[0.37,0.34,0.18,0,0.13],[0.58,0.29,0.14,0,0.07],[0.69,0.15,0.10,0,0.01],[0.70,0.02,0.02]]);
  for (const side of [-1,1]) {
    for (let eye = 0; eye < 4; eye++) {
      const offset=side*(0.075+eye*0.063), height=0.15+Math.sin(eye*0.98)*0.088, depth=0.61-eye*0.043, size=eye<2?0.065:0.042;
      art.oval(body,dark,offset,height,depth,size*1.35,size*1.35,size*1.27);
      art.oval(body,glint,offset,height+0.006,depth+size*0.63,size*0.76,size*0.73,size*0.86,true,10);
    }
    const palp = art.joint(body,`palp${side}`,side*0.18,-0.05,0.52);
    art.cord(palp,ridges,[[0,0,0,0.105],[side*0.075,-0.09,0.17,0.09],[side*0.075,-0.20,0.26,0.049]]);
    art.cord(palp,horn,[[side*0.078,-0.165,0.24,0.053],[side*0.035,-0.26,0.30,0.032],[-side*0.055,-0.28,0.34,0.002]]);
    for (let legIndex=0; legIndex<4; legIndex++) {
      const leg = art.joint(body,`leg${legIndex}_${side}`,side*0.28,0.026,0.38-legIndex*0.25), reach=0.78+0.07*Math.sin(legIndex);
      art.cord(leg,shell,[[0,0,0,0.12],[side*0.28,0.13,0,0.11],[side*(reach-0.13),0.38,-0.03,0.061],[side*reach,0.42,0,0.081]],9,9);
      art.cord(leg,ridges,[[side*0.12,0.11,0,0.024],[side*0.39,0.24,-0.026,0.034],[side*(reach-0.09),0.40,0,0.019]],6,6);
      const shin=art.joint(leg,`shin${legIndex}_${side}`,side*reach,0.42,0);
      art.oval(shin,ridges,0,0,0,0.11,0.093,0.102);
      art.cord(shin,dark,[[0,0,0,0.085],[side*0.19,-0.22,0.025,0.069],[side*0.32,-0.68,-0.035,0.045],[side*0.38,-0.98,0.03,0.036]],8,8);
      art.cord(shin,horn,[[side*0.373,-0.96,0.03,0.037],[side*0.38,-1.055,0.09,0.022],[side*0.43,-1.095,0.16,0.002]],6,6);
      if (crown) art.cord(shin,horn,[[0,0.01,0,0.073],[side*0.09,0.16,-0.045,0.041],[side*0.22,0.28,-0.11,0.002]]);
    }
    const quills=crown?7:3;
    for (let quill=0;quill<quills;quill++) {
      const depth=-1.05+quill*(crown?0.14:0.28), height=crown?0.65+0.24*Math.sin(quill*0.57):0.20;
      art.cord(body,crown?horn:ridges,[[side*0.32,0.44,depth,0.084],[side*0.45,0.44+height*0.46,depth-0.04,0.061],[side*(crown?0.68:0.47),0.44+height,depth-0.24,0.002]],8,7);
      if(crown) art.oval(body,glint,side*0.34,0.53,depth,0.032,0.041,0.04,true,8);
    }
  }
  if(crown) { art.root.scale.setScalar(1.48); art.cord(body,horn,[[0,0.52,-0.91,0.14],[0,0.89,-1.12,0.10],[0,1.08,-1.32,0.004]],10,9); }
}

function sculptListener(art) {
  const fabric=0x30484c, lining=0x697773, shadow=0x29343b, leather=0x563e3b, brass=0xc69b61, ivory=0xe6d6ad;
  const upper=art.joint(art.root,'upper',0,1.18,0), head=art.joint(upper,'head',0,1.03,0.12);
  const folds=[[-0.67,0.46,0.34],[-0.36,0.42,0.29],[0.02,0.32,0.23],[0.36,0.35,0.24],[0.72,0.47,0.27],[0.95,0.26,0.23]];
  art.lattice(upper,fabric,folds.length,56,(row,angle)=>{
    const [height,width,depth]=folds[row], ripple=1+0.12*Math.cos(13*angle+row*0.25), hem=row===0?0.15*Math.sin(7*angle)+0.08*Math.sin(12*angle):0;
    return [width*ripple*Math.cos(angle),height+hem,-depth*ripple*Math.sin(angle)-0.07*(1-row/5)];
  });
  for(let fold=0;fold<16;fold++) {
    const angle=Math.PI*2*fold/16, cosine=Math.cos(angle),sine=Math.sin(angle);
    art.cord(upper,fold%3===0?brass:lining,[[cosine*0.29,0.86,sine*0.21,0.022],[cosine*0.38,0.56,sine*0.255,0.024],[cosine*0.32,0.10,sine*0.24,0.015],[cosine*0.43,-0.52+0.11*Math.sin(fold),sine*0.30-0.06,0.003]],5,9);
  }
  for(const side of [-1,1]) {
    for(let feather=0;feather<5;feather++) {
      const front=0.18-feather*0.083, height=0.86-Math.abs(feather-2)*0.035;
      art.cord(upper,feather%2?lining:fabric,[[side*0.18,height,front,0.12],[side*0.38,height+0.13,front-0.04,0.15],[side*0.58,height+0.12,front-0.11,0.09],[side*(0.66+feather*0.018),height+0.19,front-0.18,0.003]],9,8);
      art.cord(upper,feather%2?brass:0x91a497,[[side*0.27,height+0.126,front+0.077,0.018],[side*0.42,height+0.22,front+0.042,0.025],[side*0.60,height+0.186,front-0.087,0.013],[side*0.69,height+0.205,front-0.17,0.002]],6,8);
    }
    art.hull(upper,lining,'y',[[-0.41,0.008,0.008,side*0.18,0.285],[-0.25,0.073,0.019,side*0.18,0.28],[0.20,0.073,0.022,side*0.14,0.254],[0.51,0.089,0.023,side*0.19,0.246],[0.72,0.077,0.027,side*0.28,0.241],[0.81,0.015,0.011,side*0.32,0.20]],12);
    for(let stitch=0;stitch<8;stitch++){const height=-0.20+0.105*stitch,center=side*(0.15+0.03*Math.cos(stitch*0.7));
      art.cord(upper,brass,[[center-0.026,height+0.022,0.282,0.007],[center,height,0.292,0.009],[center+0.027,height+0.022,0.282,0.006]],5,4);
    }
    const leg=art.joint(art.root,`hip${side}`,side*0.19,1.13,-0.015), knee=art.joint(leg,`knee${side}`,0,-0.55,0.06);
    art.cord(leg,leather,[[0,0,0,0.155],[side*0.02,-0.23,-0.06,0.125],[0,-0.55,0.06,0.095]],9);
    art.cord(knee,shadow,[[0,0,0,0.102],[-side*0.014,-0.25,-0.07,0.084],[0,-0.46,0.03,0.059]],9); art.oval(knee,leather,0,-0.48,0.14,0.103,0.073,0.21);
    const arm=art.joint(upper,`arm${side}`,side*0.41,0.77,0.03), elbow=art.joint(arm,`elbow${side}`,side*0.095,-0.51,-0.045);
    art.cord(arm,fabric,[[0,0,0,0.17],[side*0.07,-0.26,-0.03,0.12],[side*0.095,-0.51,-0.045,0.09]],10);
    art.cord(elbow,leather,[[0,0,0,0.10],[side*0.035,-0.25,0.08,0.093],[side*0.08,-0.51,0.18,0.054]],9);
    for(let cuff=0;cuff<3;cuff++)art.oval(elbow,cuff===1?brass:lining,side*(0.04+cuff*0.008),-0.29-cuff*0.055,0.11+cuff*0.02,0.093-cuff*0.007,0.038,0.089);
    for(let strap=0;strap<3;strap++)art.cord(elbow,shadow,[[side*0.087,-0.05-strap*0.064,0.027,0.014],[side*0.044,-0.105-strap*0.06,0.105,0.018],[-side*0.043,-0.15-strap*0.055,0.088,0.009]],6,6);
    art.oval(elbow,shadow,side*0.074,-0.55,0.19,0.10,0.13,0.063);
    for(let finger=0;finger<4;finger++){const offset=(finger-1.5)*0.046;
      art.cord(elbow,ivory,[[side*0.078+offset,-0.60,0.21,0.031],[side*0.08+offset*1.38,-0.71,0.245,0.024],[side*0.063+offset*1.56,-0.81+Math.abs(offset),0.30,0.015],[side*0.063+offset*1.48,-0.82+Math.abs(offset),0.35,0.002]],6,7);
    }
  }
  art.hull(head,fabric,'y',[[-0.27,0.20,0.19,0,-0.02],[-0.11,0.32,0.27,0,-0.03],[0.13,0.32,0.28,0,-0.045],[0.33,0.235,0.22,0,-0.06],[0.48,0.105,0.13,-0.045,-0.11],[0.53,0.005,0.005,-0.09,-0.17]],24);
  art.oval(head,shadow,0,0.09,0.19,0.238,0.285,0.075);
  for(const side of [-1,1]) {
    art.hull(head,ivory,'y',[[-0.20,0.007,0.008,side*0.034,0.25],[-0.065,0.05,0.050,side*0.083,0.267],[0.06,0.086,0.062,side*0.118,0.26],[0.19,0.099,0.059,side*0.118,0.252],[0.26,0.078,0.047,side*0.101,0.235],[0.295,0.007,0.008,side*0.07,0.228]],16);
    art.cord(head,shadow,[[side*0.061,0.085,0.316,0.015],[side*0.126,0.131,0.321,0.022],[side*0.18,0.147,0.286,0.006]],6,6);
    art.oval(head,0xffcf79,side*0.116,0.124,0.334,0.022,0.015,0.006,true,8);
    art.cord(head,0xffdb94,[[side*0.073,0.105,0.326,0.004],[side*0.115,0.127,0.335,0.010],[side*0.157,0.142,0.317,0.004]],6,6,true);
    art.cord(head,0x806f58,[[side*0.169,0.20,0.299,0.004],[side*0.14,0.177,0.317,0.006],[side*0.144,0.159,0.318,0.004],[side*0.112,0.149,0.323,0.003]],5,7);
    for(let dot=0;dot<4;dot++)art.oval(head,brass,side*(0.125-dot*0.017),0.065-dot*0.042,0.323-dot*0.005,0.009,0.012,0.007,false,8);
    art.cord(head,brass,[[side*0.09,0.30,0.24,0.019],[side*0.25,0.17,0.18,0.023],[side*0.265,-0.06,0.166,0.016],[side*0.19,-0.225,0.15,0.005]],6,9);
  }
  art.cord(upper,brass,[[-0.34,0.78,0.18,0.025],[-0.08,0.54,0.26,0.03],[0.23,0.33,0.21,0.026],[0.32,0.20,0.17,0.013]],7,10);
  art.oval(upper,brass,-0.07,0.50,0.28,0.069,0.084,0.023);
}

function sculptVeil(art) {
  const mantle=0x345f72, edge=0x87a9a0, dark=0x283e51, glow=0x8bf8d6;
  const core=art.joint(art.root,'core',0,1.66,0);
  const profile=[[-0.18,0.69],[-0.07,0.67],[0.12,0.54],[0.31,0.40],[0.44,0.24],[0.53,0.004]];
  art.lattice(core,mantle,profile.length,56,(row,angle)=>{ const [height,radius]=profile[row],rim=1+0.12*Math.cos(angle*8)*(1-row/6); return [radius*rim*Math.cos(angle),height+(row<2?0.13*Math.sin(angle*4):0),-radius*rim*Math.sin(angle)*0.79]; });
  art.oval(core,dark,0,-0.105,0,0.54,0.18,0.40);
  art.hull(core,glow,'y',[[-0.81,0.005,0.005],[-0.67,0.11,0.11],[-0.46,0.21,0.18],[-0.27,0.18,0.18],[-0.16,0.045,0.055]],12,true);
  for(let index=0;index<8;index++) {
    const angle=index*Math.PI/4, lateral=Math.cos(angle),depth=Math.sin(angle);
    art.cord(core,edge,[[lateral*0.06,0.47,depth*0.06,0.022],[lateral*0.33,0.30,depth*0.29,0.036],[lateral*0.53,0.08,depth*0.43,0.035],[lateral*0.72,-0.16,depth*0.57,0.016]],7,10);
    art.cord(core,mantle,[[lateral*0.30,-0.14,depth*0.24,0.065],[lateral*0.25,-0.44,depth*0.20,0.041],[lateral*0.105,-0.69,depth*0.10,0.021],[0,-0.83,0,0.006]],7,8);
    art.oval(core,glow,lateral*0.67,-0.092,depth*0.54,0.033,0.020,0.034,true,8);
    const frond=art.joint(core,`frond${index}`,lateral*0.49,-0.16,depth*0.38);
    const len=0.42+(index%3)*0.075,tip=art.joint(frond,`tip${index}`,lateral*0.12,-len,depth*0.12);
    art.cord(frond,mantle,[[0,0,0,0.078],[lateral*0.14,-len*0.47,depth*0.07,0.055],[lateral*0.12,-len,depth*0.12,0.036]],8,9);
    art.cord(tip,edge,[[0,0,0,0.039],[-lateral*0.09,-len*0.5,-depth*0.05,0.030],[-lateral*0.02,-len*0.88,depth*0.04,0.014],[lateral*0.08,-len,depth*0.09,0.002]],7,9);
    if(index%2===0)art.oval(tip,glow,-lateral*0.04,-len*0.8,depth*0.02,0.025,0.045,0.023,true,8);
  }
}

function sculptCoil(art) {
  const rim=0x689688, pale=0xa9b79b, spine=0x384f54, glow=0x8ff7c1;
  for(let index=0;index<13;index++) {
    const node=art.joint(art.root,`coil${index}`), radius=index<3?0.22+index*0.034:Math.max(0.055,0.40*(1-(index-3)/12));
    for(const side of [-1,1]) {
      art.cord(node,rim,[[0,radius*0.98,0.085,0.018],[side*radius*0.76,radius*0.67,0.06,0.027],[side*radius*0.99,-radius*0.07,0.003,0.023],[side*radius*0.6,-radius*0.72,-0.025,0.010]],7,7);
      for(let spot=0;spot<4;spot++)art.oval(node,glow,side*radius*(0.96-spot*0.018),radius*(0.16+spot*0.082),-0.10+spot*0.045,radius*0.066,radius*0.062,0.020,true,8);
      art.oval(node,pale,side*radius*0.53,-radius*0.70,0.05,radius*0.24,radius*0.12,0.10,false,8);
    }
    if(index<10)art.cord(node,spine,[[0,radius*0.81,0.025,radius*0.22],[0,radius*1.34,-0.035,radius*0.11],[0,radius*1.45,-0.14,0.002]]);
    if(index===0) {
      art.hull(node,rim,'z',[[-0.23,0.12,0.13],[-0.12,0.27,0.21,0,0.04],[0.13,0.30,0.20,0,0.035],[0.35,0.22,0.14],[0.50,0.13,0.09,0,-0.025],[0.55,0.003,0.004,0,-0.03]],22);
      for(const side of [-1,1]) {
        art.oval(node,spine,side*0.231,0.12,0.22,0.079,0.073,0.10);
        art.oval(node,glow,side*0.254,0.134,0.26,0.047,0.039,0.074,true,12);
        for(let barb=0;barb<3;barb++) art.cord(node,pale,[[side*0.22,0.09-barb*0.05,0.02,0.05],[side*(0.35+barb*0.02),0.12-barb*0.06,-0.12,0.034],[side*(0.47+barb*0.04),0.22-barb*0.09,-0.35,0.004]],6,8);
        art.cord(node,rim,[[side*0.16,0,0.37,0.022],[side*0.34,0.10,0.53,0.017],[side*0.42,0.20,0.62,0.008],[side*0.54,0.19,0.69,0.002]],5,9);
      }
    }
    if(index===12)art.cord(node,rim,[[0,0,-0.08,0.07],[0,0.03,-0.28,0.045],[0,0.09,-0.41,0.004]]);
  }
}

function poseCoil(bones,phase,time,moving,stunned) {
  let prevX=0,prevY=0,prevZ=0;
  for(let index=0;index<13;index++) {
    const reach=index/12, arc=index*0.39+0.16*Math.sin(phase*0.35), sway=Math.sin(phase*0.76-index*0.39), node=bones[`coil${index}`];
    const lateral=0.93*(1-Math.cos(arc))+sway*(moving?0.24:0.10)-reach*0.60;
    const height=0.20+1.12*Math.exp(-index*0.23)+(1-reach)*0.055*Math.sin(time*2.1-index*0.24);
    const depth=0.36-0.83*Math.sin(arc)-reach*1.44;
    node.position.set(lateral,stunned?height*0.74:height,depth);
    if(index){const dx=prevX-lateral,dy=prevY-node.position.y,dz=prevZ-depth;node.rotation.set(-Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(dx,dz),0,'YXZ');}
    else node.rotation.set(-0.06+0.07*sway,0.20*Math.sin(phase*0.47),0.09*sway,'YXZ');
    prevX=lateral;prevY=node.position.y;prevZ=depth;
  }
}

const specimenBuilders = { crawler: sculptKilnHound, spider: art=>sculptWeaver(art), spiderBoss: art=>sculptWeaver(art,true), stalker: sculptListener, wraith: sculptVeil, coil: sculptCoil };
const specimenCatalog = {
  stalker: { code:'LC-01', names:['Le Carillonneur','听钟人','Bell Listener'], notes:['Son masque est fendu en deux. Les plis du manteau oscillent après chaque pas.','面具由两片瓷壳拼成。它停步时，披风的褶皱还会再晃一下。','Two porcelain shells form its mask. The mantle settles a moment after each step.'], hp:4, speed:3.95, aim:1.45 },
  crawler: { code:'LC-02', names:['Courant de braise','窑背伏行者','Kiln Hound'], notes:['Six pattes sous cinq plaques de terre cuite. Les griffes avant touchent le sol les premières.','五节陶甲下有六只脚。它转向时，前爪先落地，尾端才跟上。','Six feet under five fired-clay plates. The foreclaws turn first; the tail follows.'], hp:3, speed:4.15, aim:0.55 },
  wraith: { code:'LC-03', names:['Veilleuse des puits','井灯浮灵','Well Lantern'], notes:['Une lumière captive se balance dans un berceau de huit filaments.','八条缎带状的触须垂在钟罩下，中央透着一束青光。','A captive light swings inside a cradle of eight ribbon-like filaments.'], hp:3, speed:4.35, aim:1.58 },
  coil: { code:'LC-04', names:['Spirale des drains','潮纹盘鳗','Tide Coil'], notes:['Les taches vertes dessinent une boucle. La tête reste haute, même immobile.','绿色斑点沿盘曲的躯体排开。即使停下，它的头也悬在地面上方。','Green photophores trace the coil. The head remains raised even at rest.'], hp:4, speed:3.65, aim:1.0 },
  spider: { code:'LC-05', names:['Tisseuse de cuivre','铜纹织蛛','Copper Weaver'], notes:['Des nervures de cuivre parcourent sa carapace. Les huit pattes marchent par groupes alternés.','铜色纹路勾出甲壳的边缘，八条长腿交替撑起身体。','Copper ridges pick out the shell. Its eight legs move in alternating sets.'], hp:2, speed:4.65, aim:0.72 },
  spiderBoss: { code:'LC-06', names:['La Couronne','冠棘蛛后','Crown Weaver'], notes:['Une couronne de quatorze épines s’ouvre sur le dos. Signalement : vague 10.','背甲两侧展开十四枚冠棘。首次出现于无尽模式第十波。','Fourteen crown spines fan across its back. First sighted on wave ten.'], hp:22, speed:3.85, aim:1.35 }
};
const specimenLanguage = () => ({fr:0,zh:1,en:2})[settings.lang] ?? 2;
const specimenStride = { stalker:7.8, crawler:12, wraith:5.2, coil:5.5, spider:14, spiderBoss:9.5 };
let coilSkinShape,coilSkinMaterial;
function bindCoilSkin(model,bones) {
  const step=0.32;
  if(!coilSkinShape){
    const positions=[],colors=[],indices=[],weights=[],joints=[],sides=32,rings=73;
    const back=new THREE.Color(0x255548).convertSRGBToLinear(),belly=new THREE.Color(0x9b9c75).convertSRGBToLinear(),copper=new THREE.Color(0x644e41).convertSRGBToLinear(),tint=new THREE.Color();
    for(let row=0;row<rings;row++){
      const axial=row/(rings-1)*12, first=Math.min(11,Math.floor(axial)), blend=axial-first;
      const radius=axial<3?0.215+axial*0.034:Math.max(0.055,0.324*(1-(axial-3)/11.5));
      for(let side=0;side<sides;side++){
        const angle=side*Math.PI*2/sides,level=Math.sin(angle), scale=radius*(1+0.028*Math.cos(2*Math.PI*axial));
        positions.push(scale*Math.cos(angle),scale*0.96*level,-axial*step);
        const ventral=THREE.MathUtils.smoothstep(-level,0.16,0.87),streak=(0.5+0.5*Math.cos(axial*Math.PI*2+Math.cos(angle*2.0)*1.25));
        tint.copy(back).lerp(belly,ventral*0.78).lerp(copper,streak*streak*0.34);colors.push(tint.r,tint.g,tint.b);
        joints.push(first,first+1,0,0);weights.push(1-blend,blend,0,0);
        if(row<rings-1){const curr=row*sides+side,next=row*sides+(side+1)%sides;indices.push(curr,curr+sides,next,next,curr+sides,next+sides);}
      }
    }
    coilSkinShape=new THREE.BufferGeometry();coilSkinShape.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));coilSkinShape.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    coilSkinShape.setAttribute('finishType',new THREE.BufferAttribute(new Float32Array(positions.length/3),1));
    coilSkinShape.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));coilSkinShape.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));coilSkinShape.setIndex(indices);coilSkinShape.computeVertexNormals();
    coilSkinShape.boundingBox=new THREE.Box3(new THREE.Vector3(-0.54,0,-1.9),new THREE.Vector3(1.75,1.65,0.74));coilSkinShape.boundingSphere=coilSkinShape.boundingBox.getBoundingSphere(new THREE.Sphere());
    coilSkinMaterial=specimenSurface.clone();coilSkinMaterial.skinning=true;coilSkinMaterial.onBeforeCompile=specimenSurface.onBeforeCompile;
  }
  const chain=Array.from({length:13},(_,index)=>{const bone=bones[`coil${index}`];bone.position.set(0,0,-index*step);return bone;});
  model.updateMatrixWorld(true);const mesh=new THREE.SkinnedMesh(coilSkinShape,coilSkinMaterial);mesh.castShadow=mesh.receiveShadow=true;model.add(mesh);mesh.bind(new THREE.Skeleton(chain));
}

function makeSpecimen(kind) {
  if (!specimenTemplates.has(kind)) { const art = new SpecimenSculpt(); specimenBuilders[kind](art); specimenTemplates.set(kind, art.finish()); }
  const model = specimenTemplates.get(kind).clone(true), bones = {};
  model.traverse(part => { if (part.name) bones[part.name] = part; });
  if(kind==='coil') bindCoilSkin(model,bones);
  return { model, bones };
}

function poseKilnHound(bones, phase, time, moving, stunned) {
  for (let index = 0; index < 5; index++) {
    const joint = bones[`trunk${index}`], wave = Math.sin(phase - index * 0.75);
    joint.position.x = wave * (moving ? 0.13 : 0.024); joint.position.y = (stunned ? 0.36 : 0.50) + Math.cos(phase - index * 0.48) * 0.021;
    joint.rotation.y = Math.cos(phase - index * 0.8) * (moving ? 0.22 : 0.039);
    if (index < 3) for (const side of [-1,1]) {
      const stride = phase + (index + (side > 0 ? 1 : 0)) * Math.PI;
      bones[`leg${index}_${side}`].rotation.y = side * Math.sin(stride) * (moving ? 0.59 : 0.05);
      bones[`foot${index}_${side}`].rotation.x = moving ? -0.44 * Math.max(0,Math.cos(stride)) : 0.07;
    }
  }
  bones.head.rotation.set(stunned ? 0.38 : Math.sin(time*1.8)*0.07, Math.sin(phase*0.45)*0.13, stunned ? 0.28 : 0);
}

function poseSpecimen(kind,bones,phase,time,moving,stunned) {
  if(kind==='crawler') {poseKilnHound(bones,phase,time,moving,stunned);return;}
  if(kind==='coil') {poseCoil(bones,phase,time,moving,stunned);return;}
  if(kind==='wraith') {
    bones.core.position.y=1.65+Math.sin(time*2+phase*0.16)*0.15-(stunned?0.28:0);
    bones.core.rotation.set(moving?-0.12:0.03,Math.sin(phase*0.22)*0.16,Math.cos(time*1.3)*0.095);
    for(let index=0;index<8;index++){const wave=phase*0.52+index*0.79;
      bones[`frond${index}`].rotation.set(Math.sin(wave)*0.38,0,Math.cos(wave)*(stunned?0.63:0.29));
      bones[`tip${index}`].rotation.set(Math.sin(wave-0.82)*0.49,0,Math.cos(wave-0.64)*0.34);
    }return;
  }
  if(kind==='stalker') {
    const stride=Math.sin(phase),amount=moving?1:0.075;
    bones.upper.position.y=1.18+(moving?Math.abs(stride)*0.058:Math.sin(time*1.7)*0.015);
    bones.upper.rotation.set(stunned?0.24:0.10,Math.cos(phase)*amount*0.14,stride*amount*0.055);
    bones.head.rotation.set(-0.12+Math.sin(time*1.7)*0.05,Math.sin(phase*0.43)*0.19,stunned?0.28:-0.085);
    for(const side of [-1,1]) {const wave=stride*side;
      bones[`hip${side}`].rotation.x=wave*amount*0.59; bones[`knee${side}`].rotation.x=0.05+Math.max(0,-side*Math.cos(phase))*0.62*amount;
      bones[`arm${side}`].rotation.set(-0.15-wave*amount*0.43,0,side*(0.11+0.03*Math.sin(phase)));
      bones[`elbow${side}`].rotation.x=stunned?-0.91:-0.25+wave*amount*0.17;
    }return;
  }
  const boss=kind==='spiderBoss'; bones.body.position.y=(stunned?0.54:0.70)+(moving?0.042:0.018)*Math.cos(phase*2);
  bones.body.rotation.z=Math.sin(phase)*(moving?0.043:0.014);
  for(const side of [-1,1]) {bones[`palp${side}`].rotation.x=0.1+Math.sin(time*(boss?3:5)+side)*0.16;
    for(let index=0;index<4;index++){const cycle=phase+Math.PI*(index+(side>0?1:0)),lift=Math.max(0,Math.cos(cycle));
      bones[`leg${index}_${side}`].rotation.set(0,side*((index-1.5)*0.36+Math.sin(cycle)*(moving?0.33:0.035)),side*(stunned?-0.23:lift*(moving?0.29:0.015)));
      bones[`shin${index}_${side}`].rotation.z=-side*lift*(moving?0.32:0.04);
    }
  }
}