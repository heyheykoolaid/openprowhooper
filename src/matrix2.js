// Matrix 1S 5IN1 II, solder-free. Visual layout from BETAFPV's front/back photos.
// Dimensions in mm, with the same mounting points and antenna seat as the flight kit.
// Small passives and copper paths are representative, not a circuit diagram.
function matrixStudy(T, document, kitBuilder, kitPlate, board, post) {
  const K = kitBuilder(), a = Math.PI / 4, h = .5, marks = [];
  const gold = 0xeab456, tin = 0xbcc3c9, body = 0x212229, white = 0xf5eddb;
  kitPlate(K, board.plate(post), board.holes(post), h, 0x15191f);
  function local(x,z,r) {
    const c = Math.cos(r), s = Math.sin(r);
    return (u,v) => [x+c*u+s*v,z-s*u+c*v];
  }
  function face(side) {
    const y = t => side*(h+t);
    function block(c,x,z,w,d,b,t,r=0,m='plastic') {
      K.box(c,x,y(b+t/2),z,w,t,d,r,m);
    }
    function metal(c,x,z,w,d,b,t,r=0) { block(c,x,z,w,d,b,t,r,'metal'); }
    function disc(c,x,z,r,b,t,n=12,m='metal') {
      K.disc(c,x,y(b+t/2),z,r,t,n,m);
    }
    function ink(text,x,z,w,d,r=0,b=.025) {
      marks.push({text,x,z,w,d,r,side,y:y(b)});
    }
    let traceHeight=.006;
    function trace(x,z,u,v,w=.085) {
      const len = Math.hypot(u-x,v-z);
      if(len>.01) block(0x293234,(x+u)/2,(z+v)/2,len,w,0,traceHeight,Math.atan2(z-v,u-x),'mask');
    }
    function via(x,z) {
      disc(0xb99554,x,z,.124,.01,.014,8);
      disc(0x090b0f,x,z,.076,.024,.008,8,'mask');
    }
    function chip(x,z,w,d,n,lines=[],r=a,t=.74) {
      const at=local(x,z,r);
      block(0x0d1016,x,z,w,d,.05,t-.09,r,'mask');
      block(body,x,z,w-.1,d-.1,t-.04,.04,r);
      disc(0x080a0c,...at(-w*.37,-d*.36),.12,t,.014,10,'mask');
      for(let i=0;i<n;i++) {
        const q=((i+.5)/n-.5)*.87;
        for(const s of [-1,1]) {
          metal(tin,...at(q*w,s*d/2),.19,.48,.025,.16,r);
          metal(tin,...at(s*w/2,q*d),.48,.19,.025,.16,r);
        }
      }
      lines.forEach((line,i)=>ink(line,...at(0,side*(i-(lines.length-1)/2)*d*.2),
        w*.76,d*.155,r,t+.012));
    }
    function bank(x,z,n,r=a,pitch=.66,len=1) {
      const at=local(x,z,r);
      for(let i=0;i<n;i++) {
        const pos=at(0,(i-(n-1)/2)*pitch);
        const res=i%3===1;
        metal(tin,...pos,len,.43,.02,res ? .23:.36,r);
        block(res?0x212329:0xb08c66,...pos,len*.61,.45,.02,res ? .27:.4,r);
      }
    }
    // Recessed housing with open mouth, locking rails, contact tails and gold blades.
    function socket(x,z,n,r,depth) {
      const at=local(x,z,r), w=n+1.56, d=3.04;
      block(0xb4a485,x,z,w,d,0,.45,r);
      for(const s of [-1,1]) {
        block(white,...at(s*(w-.5)/2,0),.5,d,.4,depth-.4,r);
        block(white,...at(0,s*(d-.42)/2),w-.96,.42,.4,depth-(s>0?1.12:.4),r);
        block(white,...at(s*(w/2-.87),1.31),.76,.42,depth-1,.99,r);
        metal(tin,...at(s*(w/2-.23),-1.42),.52,1.1,0,.22,r);
      }
      for(let i=0;i<n;i++) {
        const u=i-(n-1)/2;
        metal(gold,...at(u,0),.27,.28,.4,depth-.95,r);
        metal(tin,...at(u,-1.65),.33,.84,.01,.21,r);
      }
    }
    for(const s of [-1,1]) {
      for(const f of [-1,1]) {
        for(let i=0;i<5;i++) {
          const z=f*(1.3+i*.35), x=s*(14.65-i*.26);
          trace(x,z,s*9,z);
          trace(s*9,z,s*6,z+3*f);
          via(x,z);
        }
      }
      for(let i=0;i<6;i++) {
        const x=s*(.45+i*.37);
        trace(x,15-i*.3,x,10);
        trace(x,10,x+5*s,5);
        via(x,15-i*.3);
      }
    }
    traceHeight=.012;
    // Fan-out at the controller and the ESCs. End the runs in plated vias.
    for(const [x,z,r,count,len] of (side>0
      ? [[-.65,-5.9,-a,5,2.8],[-6,-1.9,a,4,2.4],[7.7,1.65,0,4,3.5],
         [-6.6,3.2,-a,4,2.6],[1.5,7.1,a,5,2.9],[-3.3,6.5,a,4,2.5]]
      : [[-3,1.9,a,6,3],[3,-1.9,a,6,3],[-3.2,-2,-a,4,2.8],[3.2,2,-a,4,2.8],
         [0,-5.4,Math.PI/2,4,2.2],[0,5.4,-Math.PI/2,4,2.2]])) {
      const at=local(x,z,r);
      for(let i=0;i<count;i++) {
        const v=(i-count/2)*.34, end=at(len+i*.13,v+.6);
        trace(...at(-1,v),...at(len-1,v));
        trace(...at(len-1,v),...end);
        via(...end);
      }
    }
    return {block,metal,disc,chip,bank,ink,socket,trace,via};
  }
  const top=face(1), low=face(-1);
  top.chip(-4.4,-5,7,7,12,['ST','STM32G473','CEU6'],a,.92);
  top.chip(-8.65,2.15,3.4,3.8,6,['ICM','42688P']);
  top.chip(4.55,6.5,4.7,4.7,8,['ESP','8285']);
  top.chip(-2,9.6,3.1,3.1,6,['SX1280']);
  top.chip(9.5,-2.4,3.1,3.1,5,['RF']);
  top.chip(1.55,-10.65,2.7,2.7,4,['25Q16'],0);
  top.chip(-1.7,3.9,2.8,2.8,4,['OSD']);
  top.block(0x393635,3.5,-.25,5,2.3,0,.26,a);
  top.metal(0xcacbc8,3.5,-.25,4.65,2,.26,.78,a);
  top.ink('26.000',3.5,-.25,3,.55,a,1.06);
  // Camera header, RF socket and split shield.
  top.socket(0,14.15,3,0,2.5);
  top.block(white,4.6,-7.4,2.55,2.55,0,.42);
  top.disc(0x242224,4.6,-7.4,1.06,.42,.09,24,'plastic');
  K.put('metal',new T.TorusGeometry(.94,.19,8,32),gold,4.6,1.24,-7.4,0,Math.PI/2);
  top.disc(gold,4.6,-7.4,.26,.49,.54,18);
  for(const s of [-1,1]) top.metal(tin,4.6+s*1.28,-7.4,.47,1.46,.02,.35);
  for(const [x,z,n,r] of [[-10,-2.9,5,a],[-4.25,1.44,4,a],[.52,-2.75,4,a],
    [8.5,1.25,5,-a],[-5.2,5.4,5,-a],[1.83,10.75,3,-a],[6.9,-5.6,3,a],
    [5,-3.9,4,a],[-8.4,6.85,4,-a],[-.5,7.6,3,a],[1.7,3.7,3,a],
    [-3.55,-10.95,3,-a],[8.79,5.1,3,a],[-12.2,1.2,3,0],[.2,1.4,4,a],[4.26,2.04,3,-a],[-6.67,-9.55,3,a]]) top.bank(x,z,n,r);
  for(const s of [-1,1]) {
    for(const f of [-1,1]) {
      for(let i=0;i<3;i++) {
        const x=s*(13.4-i*1.35), z=f*(3.4+i*1.35), r=-s*f*a;
        top.metal(gold,x,z,1.35,1.54,.015,.075,r);
        top.disc(0x59472b,x,z,.23,.09,.018);
        top.disc(0x19191c,x,z,.14,.11,.02);
      }
      low.socket(s*12.6,f*3.4,3,f>0?s*a:Math.PI-s*a,3.6);
      low.chip(s*7.9,f*3.65,2.8,2.8,4,['AON']);
      low.chip(s*4.7,f*6.85,2.8,2.8,4,['AON']);
      low.bank(s*6.3,f*5.25,4,s*f*a,.57,.69);
      low.bank(s*9.6,f*1.48,3,s*f*a,.57,.82);
    }
    low.chip(s*11,0,1.86,1.86,3);
    low.bank(s*6.4,0,5,0);
    top.ink(s>0?'3':'2',s*15.48,-1.45,.76,.92);
    top.ink(s>0?'1':'4',s*15.48,1.45,.65,.92);
    for(let i=0;i<4;i++) top.disc(gold,s*(14.6-i*.9),-.28,.32,.02,.07);
  }
  top.ink('BETAFPV',-6.2,8.4,4.1,.81,-a);
  top.ink('MATRIX II',-1.17,-12.28,2.94,.62);
  for(let i=0;i<2;i++) {
    const x=-6.6+2*i,z=10.5+2*i;
    top.disc(gold,x,z,1,.02,.08,24);
    K.put('metal',new T.SphereGeometry(.8,14,7).scale(1,.58,1),tin,x,.6,z);
  }
  low.chip(0,0,4.9,6.9,9,['AT7456E','OSD']);
  low.chip(-1.4,-9.9,3.75,3.75,6,['5.8G']);
  low.block(gold,4.4,-10.56,2.2,2.2,.02,1.25,a);
  low.disc(0x242329,4.4,-10.56,.57,1.27,.35,16,'plastic');
  low.metal(tin,-1.6,10,2.6,2.6,.05,1.64,a);
  low.socket(0,13.55,4,0,3.4);
  low.ink('USB',3.81,12.4,1.64,.65,a);
  for(const [x,z,n,r] of [[-5,-2,3,a],[5,2,3,a],[-1.42,-6.1,3,a],
    [1.35,6.6,3,a],[1.9,10.35,4,-a],[-5.2,10.15,3,-a],[2.14,-8.8,3,0],[4.75,-2.7,4,-a],[-4.75,2.7,4,-a],[-.68,5.97,4,0]]) low.bank(x,z,n,r);
  const group=K.done();
  group.name='Matrix II • Garage';
  group.userData.labels=[];
  // All chip marks and silkscreen share one atlas, one mesh and one material.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d'), pos=[], uv=[], ix=[];
  ctx.font='bold 24px monospace';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  marks.forEach(({text,x,z,w,d,r,side,y},i)=>{
    const u=i%4*128,v=Math.floor(i/4)*32, at=local(x,z,r);
    ctx.fillStyle=Math.abs(y)>.7?'#94989d':'#f5f1dc';
    ctx.fillText(text,u+64,v+16,122);
    const halfWidth=Math.min(62,ctx.measureText(text).width/2+2);
    for(const [p,q] of [[-1,-1],[-1,1],[1,1],[1,-1]]) {
      const [px,pz]=at(p*w/2,q*d*side/2);
      pos.push(px,y,pz);
      uv.push((u+64+p*halfWidth)/512,1-(v+16+q*15)/512);
    }
    const j=i*4;
    ix.push(j,j+1,j+2,j,j+2,j+3);
  });
  const geo=new T.BufferGeometry(), tex=new T.CanvasTexture(canvas);
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(ix);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  const print=new T.Mesh(geo,new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
  print.userData.marks=marks;
  group.add(print);
  return group;
}
