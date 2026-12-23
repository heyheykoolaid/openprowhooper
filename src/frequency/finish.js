// Repeating, metre-scaled alloy and volcanic relief maps. Generated once per load.
function finishSurfaces(T,texture,M,sheen){
 let seed=993;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const tile=(rock=false,deck=false)=>texture(512,512,g=>{
   const im=g.createImageData(512,512);
   const bits=Float32Array.from({length:65536},()=>random());
   const noise=(x,y,s)=>{
     let a=Math.floor(x/s),b=Math.floor(y/s),u=x/s-a,v=y/s-b;
     const w=512/s,at=(i,j)=>bits[(i%w)+(j%w)*256];
     return (1-v)*((1-u)*at(a,b)+u*at(a+1,b))+v*((1-u)*at(a,b+1)+u*at(a+1,b+1));
   };
   for(let y=0;y<512;y++)for(let x=0;x<512;x++){
     let shade=204+random()*15+bits[y]*19+noise(x,y,64)*14;
     if(rock){
       const field=noise(x,y,128)*.52+noise(x,y,32)*.26+noise(x,y,8)*.13+noise(x,y,2)*.09;
       shade=84+180*field+random()*42-46*Math.exp(-Math.abs(field-.47)*180);
     }
     const i=4*(x+y*512);im.data[i]=im.data[i+1]=im.data[i+2]=shade;im.data[i+3]=255;
   }
   g.putImageData(im,0,0);
   if(rock)return;
   const stroke=(pts,w,col)=>{
     g.lineWidth=w;g.strokeStyle=col;g.beginPath();
     pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();
   };
   for(let row=0;row<2;row++)for(let col=-1;col<=1;col++){
     g.save();g.translate(col*512+row*256,row*256);
     const edge=[[0,25],[25,0],[487,0],[512,25],[512,231],[487,256],[25,256],[0,231],[0,25]];
     stroke(edge,8,'#62626c');stroke(edge,3,'#282838');
     stroke([[14,42],[42,14],[241,14],[265,38],[465,38],[496,72]],3,'#868699');
     for(let n=0;n<3;n++)stroke([[16,169+n*6],[118,169+n*6],[158,209+n*6],[351,209+n*6],[381,239+n*6]],2,'#898894');
     for(const x of [34,478])for(const y of [43,213]){
       g.fillStyle='#333443';g.beginPath();g.arc(x,y,5,0,6.29);g.fill();g.fillStyle='#b0adbf';g.fillRect(x-3,y-1,6,2);
     }
     for(let j=0;j<12;j++)stroke([[340+j*10,177],[348+j*10,157]],5,'#575568');
     if(deck)for(let j=0;j<26;j++)stroke([[47+j*14,64],[20+j*14,91],[47+j*14,118]],3,'#b4b2be');
     g.restore();
   }
 });
 const panels=tile(),deck=tile(false,true),rock=tile(true);
 for(const tex of [panels,deck,rock]){
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
 }
 const colors={pearl:0x485575,alloy:0x373853,deck:0x353848,slate:0x45435e,glass:0x133157,silver:0x9dacca,heart:0x252536,prism:0x8fa9ca,rust:0x954538};
 for(const [name,mat] of Object.entries(M)){
   if(!mat.isMeshStandardMaterial||name==='gold')continue;
   const stone=['ice','rock','frost','basalt','nickel','shale'].includes(name);
   if(colors[name])mat.color.setHex(colors[name]);
   const map=stone?rock:['deck','slate'].includes(name)?deck:panels;
   mat.map=mat.bumpMap=map;mat.bumpScale=stone?.065:.022;
   mat.envMapIntensity=stone?.13:name==='glass'?.75:.46;
   if(stone)mat.color.lerp(new T.Color(0x8a9ebd),.3);
   if(!stone){
     mat.onBeforeCompile=s=>{
       s.uniforms.shipSheen=sheen;
       s.vertexShader='varying vec3 hullPos;\n'+s.vertexShader.replace('#include <begin_vertex>',
         '#include <begin_vertex>\n hullPos=(modelMatrix*vec4(position,1.)).xyz;');
       s.fragmentShader='varying vec3 hullPos; uniform vec2 shipSheen;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
         float edgeGlow=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
         outgoingLight+=edgeGlow*vec3(.085,.19,.34);
         vec3 offset=hullPos-vec3(0.,8.,0.);
         float mask=1.-smoothstep(12.,21.,length(offset));
         float flow=.43*abs(offset.x)+.28*offset.z+.33*offset.y-shipSheen.x*1.16;
         vec3 sheenColor=.5+.5*cos(flow+vec3(0.,2.094,4.188));
         outgoingLight+=mask*shipSheen.y*sheenColor*(.18+edgeGlow)*diffuseColor.rgb;
         #include <opaque_fragment>`);
     };
   }
 }
}
function smoothCarapace(T,stations){
 const loop=36,points=[],uv=[],tri=[];
 for(let i=0;i<stations.length;i++){
   const [z,x,y,w,h]=stations[i];
   for(let j=0;j<=loop;j++){
     const a=Math.PI*2*j/loop;
     points.push(x+w*Math.cos(a),y+h*Math.sin(a),z);
     uv.push(6*j/loop,z/3.5);
     if(i&&j){
       const n=i*(loop+1)+j;
       tri.push(n-loop-2,n-loop-1,n-1,n-1,n-loop-1,n);
     }
   }
 }
 const last=(stations.length-1)*(loop+1);
 for(let j=1;j<loop-1;j++)tri.push(0,j+1,j,last,last+j,last+j+1);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(tri);g.computeVertexNormals();return g;
}
