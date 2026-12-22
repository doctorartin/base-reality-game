import {Batch,trim,loops,from,oval,length,quad,tau} from './geometry.js'
import {cut,pit,low,high,viaduct,bridgeY,bridgeAngle,flights,fountain} from './streets.js'
import {M,random} from './surfaces.js'
import * as T from 'three'
const {abs,sin,cos,PI,atan2,ceil,floor,hypot}=Math
const black=0x303b41,rail=0x7b8383,stone=0xbeb9b1,white=0xf5f2e9
const blue='#0b489c'
export function subway(b,x,y,z,a=0,w=1.6){
  const symbol=(c,l,t,d)=>{
    c.save()
    c.translate(l+d/2,t+d/2)
    c.fillStyle='#f8fcff';c.beginPath();c.arc(0,0,d*.444,0,tau);c.fill()
    c.fillStyle=blue;c.fillRect(-d*.31,-d*.259,d*.62,d*.127)
    c.fillRect(-d*.084,-d*.14,d*.168,d*.475);c.restore()
  }
  b.box(x,y+w/2,z,w+.055,w+.055,.16,black,a)
  for(const s of [-1,1]){
    const [u,v]=from(x,z,a,0,.088*s)
    b.sign(u,y,v,w,w,a+(s===-1?PI:0),'T',blue,blue,symbol,116)
  }
}
function glassEdge(b,a,c,glazed=true){
  const L=length(a,c),n=ceil(L/2.5),angle=-atan2(c[1]-a[1],c[0]-a[0])
  b.rail(a,c,.105,.21,.33,0xaaa79e,M.stone)
  b.rail(a,c,1.14,.074,.115,black)
  b.rail(a,c,1.183,.018,.087,0xcac9be)
  b.rail(a,c,.28,.044,.058,black)
  if(glazed)b.wall(a,c,.28,.854,0x9ccbd4,'glass')
  for(let j=0;j<n;j++){
    const [x,z]=from(...a,angle,j*L/n)
    b.box(x,.66,z,.055,.91,.086,black,angle)
  }
}
function stair(b,f,nav){
  const {x,end,z,Z,start,rise,count,over}=f
  const p=over?viaduct:(u,v)=>[u,v],a=over?bridgeAngle:0
  const stride=(end-x)/count,H=rise/count,base=Math.min(start,start+rise)
  for(let j=0;j<count;j++){
    const step=x+j*stride,top=start+H*(j+.5)
    const [u,v]=p(step+stride/2,(z+Z)/2)
    b.box(u,top-abs(H)*.58,v,stride,abs(H)*1.16,Z-z,j%4?0xd4cbbc:0xc2bdb2,a,M.granite,2)
    b.strip(p(step+stride*.5,z),p(step+stride*.5,Z),top+.005,.022,0xdedbcf)
    b.wall(p(step,z),p(step,Z),base-.08,top-base+.08,0x736d67)
    if(j%2===0)for(let k=z+1.4;k<Z;k+=1.4){
      const [m,n]=p(step+stride/2,k)
      b.flat(m,top+.006,n,stride,.011,a,0x99978f)
    }
  }
  for(const v of [z,Z]){
    const a=p(x,v),c=p(end,v)
    b.face([a[0],base-.06,a[1]],[c[0],base-.06,c[1]],[c[0],start+rise+.12,c[1]],[a[0],start+.12,a[1]],0x787777)
    if(!over)b.wall(a,c,low,4.48,0xb8b3ad,M.concrete,[0,0,3,1])
    const [u,w]=p((x+end)/2,v)
    nav.box(u,w,end-x,.11,over?bridgeAngle:0,base,base+abs(rise)+1)
  }
  const spans=over?[z+.1,Z-.1]:Z-z>10?[z+.12,z+3.45,Z-3.45,Z-.12]:[z+.1,Z-.1]
  for(const v of spans){
    const first=p(x,v),last=p(end,v),segments=over?10:7
    for(let i=0;i<=segments;i++){
      const [u,w]=p(x+i*(end-x)/segments,v)
      b.post(u,start+i*rise/segments-.09,w,1.025,.034,rail,6)
    }
    for(const dy of [.59,.93])b.link([first[0],start+dy,first[1]],[last[0],start+rise+dy,last[1]],.038,0xa6aaa6,7)
    if(v>z+.3&&v<Z-.3){
      const [u,w]=p((x+end)*.5,v)
      nav.box(u,w,end-x,.07,a,base,base+abs(rise)+1)
    }
  }
}
function arcade(b,nav){
  // The actual opening is smaller than the walkable shopping arcade.
  // Leave the perimeter under the street decks open behind the columns.
  b.surface([pit],low,0xf2f2eb,M.tiles,5.6,11.2,[-103.8,24.2])
  const perimeter=[[-104,4],[-104,-1],[-101,-1],[-101,-22.3],[-62,-22.3],[-52,-19],[-42,-12],[-34,-3],[-31,9],[-31,19.5],[-41.1,19.5]]
  // Wall bays face in, each separated by granite reveals and a light strip.
  const shops=['T-CENTRALEN   →','Pressbyrån','MAX','GALLERIAN   →','MODERNA','KULTURHUSET','Stadsteatern','Café Plattan','BIBLIOTEK']
  function row(a,c,j){
    const l=length(a,c),angle=-atan2(c[1]-a[1],c[0]-a[0])
    if(l<1)return
    b.wall(a,c,low,3.49,0xffffff,M.shop,[0,0,Math.max(.25,Math.round(l/3)/4),1],.71)
    const at=(d,k)=>from(...a,angle,d,k)
    b.rail(a,c,low+.14,.28,.12,black)
    b.rail(a,c,-.985,.97,.15,0x555351)
    b.rail(a,c,-1.47,.077,.24,0xffe6af)
    nav.box(...at(l/2,0),l,.125,angle,low,-.25)
    for(let u=0;u<l;u+=4.5){
      const [x,z]=at(u,0)
      b.box(x,low+1.68,z,.245,3.45,.29,rail,angle)
    }
    if(l>5){
      const count=Math.ceil(l/14)
      for(let u=0;u<count;u++){
        const [x,z]=at((u+.5)*l/count,.096)
        const text=shops[(u+j)%shops.length]
        b.sign(x,-1.31,z,Math.min(l/count-.5,text.length*.385+.5),.69,angle,text,j===2?blue:'#252827','#f4eeda','bold',44)
      }
    }
  }
  for(let i=1;i<perimeter.length;i++)row(perimeter[i-1],perimeter[i],i-1)
  row([-41.1,26.5],[-41.1,33],4)
  row([-41.1,33],[-103.8,33],5)
  row([-103.8,33],[-103.8,23.5],8)
  // The soffit follows the deck opening. Avoid touching contours in earcut.
  b.surface([quad(-74,-0,90,78),cut],-.58,0xbeb8aa,M.concrete,5)
  loops(cut,(a,c,j)=>{
    if([12,20].includes(j))return
    const l=length(a,c)
    b.wall(a,c,-.58,.58,0xaaa39a,M.granite,[0,0,l/2,.27])
    b.rail(a,c,-.49,.07,.17,black)
    if(![0,18,19].includes(j))glassEdge(b,a,c)
    if(j===0||j===19){
      b.rail(a,c,.22,.44,.28,stone,M.granite)
      b.rail(a,c,.74,.58,.21,0x565e60)
      b.rail(a,c,1.06,.07,.26,rail)
    }
  })
  // Tiled columns, bronze foot collars and the rectangular ceiling lights.
  function column(x,z){
    b.post(x,low,z,-low-.53,.413,0xe3ded3,12,.46)
    b.post(x,low,z,.27,.437,0x5b5753,12)
    b.post(x,-.78,z,.2,.53,black,12)
    nav.box(x,z,.88,.88,0,low,-.48)
  }
  for(const [x,z] of [[-96,-16.9],[-87,-16.7],[-78,-16.4],[-69,-16.2],[-61,-15.3],[-54,-12.1],[-47,-7.3],[-41,-1.1],[-37.8,6],[-37,14],[-100,26.85],[-91,26.85],[-82,26.8],[-74,30],[-66,30],[-58,30],[-49,29.3]]){
    column(x,z)
    for(const offset of [-2,2]){
      b.box(x+offset,-.655,z,2.25,.085,.38,0x353639,0,-1,1,true)
      b.flat(x+offset,-.707,z,2.15,.28,0,0xffefd2)
    }
  }
  // Wayfinding hung below the north deck, separated from the walking lane.
  for(const [x,z,text] of [[-91,-16,'←   T-Centralen'],[-71,-15.1,'Sergelgången   →'],[-64,29.6,'Kulturhuset   ↑']]){
    const a=z>0?PI:0
    b.box(x,-1,z,4.74,.65,.16,black,a)
    b.sign(x,-1.3,z+(z>0?-.086:.086),4.67,.59,a,text,blue)
  }
  // T-Centralen pavilion on Drottninggatan.
  b.box(-112.1,1.74,-4.78,12.4,3.48,14.95,0xeaf0f3,0,M.room,10)
  nav.box(-112.1,-4.78,12.45,14.95,0,-.16,4.2)
  b.box(-112.1,3.59,-4.78,13.2,.37,15.95,0x465059,0,-1,1,true)
  b.box(-112.1,3.84,-4.78,13.29,.12,16,0xc9cdca)
  for(let i=0;i<=6;i++){
    for(const t of [-1,1]){
      b.box(-112.1+6.23*t,1.73,-12.25+2.49*i,.116,3.46,.17,0x252f35)
      b.box(-118.3+2.06*i,1.73,-4.78+t*7.52,.125,3.46,.13,0x232e36)
    }
  }
  // Double sliding doors, stainless kick plates, a blue header, line
  // colours and the yellow tactile path at the top of the main descent.
  for(const s of [-1,1]){
    b.box(-112.1+2.86*s,1.219,2.711,.138,2.462,.32,rail)
    b.panel(-112.1+1.371*s,.173,2.823,2.663,2.199,0xf5ebdd,M.room,[0,0,.255,.5])
    b.box(-112.1+.043*s,1.181,2.852,.046,2.379,.075,black)
    b.box(-112.1+1.366*s,.172,2.892,2.81,.281,.136,0x959b9a)
    b.box(-112.1+.257*s,1.193,2.925,.063,.732,.114,0xe5ddd4)
    for(let i=0;i<8;i++){
      const x=-112.1+(.231+i*.339)*s
      b.box(x,1.452,2.898,.141,.064,.013,0xfffcde)
    }
  }
  b.box(-112.1,2.837,2.722,7.35,.796,.215,black)
  b.sign(-105.796,2.491,-4.76,8.739,.757,PI/2,'T-Centralen    •    Stockholm City',blue)
  for(const s of [-1,1]){
    const x=-112.1+s*4.449
    b.box(x,1.375,2.803,1.22,2.044,.113,black)
    b.sign(x,.46,2.875,1.094,1.83,0,'timetable','#f4f4ef','#293031',(c,x,y,w,h)=>{
      c.fillStyle='#135092';c.fillRect(x,y,w,h*.12)
      for(let j=0;j<3;j++){
        c.fillStyle=['#24815f','#ba3626','#2466a5'][j]
        c.fillRect(x+w*.085,y+h*(.218+j*.243),w*.830,h*.033)
        for(let i=0;i<6;i++)c.fillRect(x+w*(.108+i*.143),y+h*(.203+j*.243),w*.033,h*.065)
        c.fillStyle='#61626a'
        for(let i=0;i<4;i++)c.fillRect(x+w*.089,y+h*(.301+j*.243+i*.029),w*.692,h*.009)
      }
    },124)
  }
  b.flat(-115.548,.022,13.74,.61,18.86,0,0xe1ce8e,M.stone,[0,0,.261,6.17])
  for(let i=0;i<3;i++)b.flat(-115.756+i*.166,.024,13.74,.054,18.86,0,0xf0dda8)
  b.sign(-112.12,2.46,2.853,6.45,.76,0,'T-Centralen      ↓',blue)
  b.sign(-118.45,2.46,-5.1,7,.74,-PI/2,'T-Centralen      ↓',blue)
  for(const s of [-1,1])b.post(-112+.6*s,3.82,1.98,.93,.05,rail)
  subway(b,-112,4.18,1.98,0,2.12)
  b.post(-119.14,0,-10.65,4.3,.092,rail)
  subway(b,-119.14,3.57,-10.65,-PI/2,1.68)
}
function elevated(b,nav){
  // Hamngatan passes beneath this curving city spine. Ramps at both ends
  // slope back to the wider map instead of dropping the player a floor.
  const v=[-109,-45,-2.34,2.34,7,48,51,115]
  const at=(u,s,h=0)=>{const [x,z]=viaduct(u,s);return [x,bridgeY(s)+h,z]}
  for(let j=1;j<v.length;j++){
    const s=v[j-1],t=v[j]
    const strip=(u,w,dy,col,tex=-1)=>b.face(at(u,s,dy),at(u,t,dy),at(u+w,t,dy),at(u+w,s,dy),col,tex,[0,0,(t-s)/5,w/5])
    strip(-8,16,0,0xe1dfd9,M.pavement)
    strip(-3.5,7,.031,0xd9e1eb,M.road)
    strip(-8,16,-.71,0x939296,M.concrete)
    for(const sign of [-1,1]){
      const u=8*sign
      const bot=j===5?-.71:null
      const foot=q=>at(u,q,bot??-bridgeY(q)-.1)
      b.face(foot(s),foot(t),at(u,t),at(u,s),0xb2b0ad,M.concrete,[0,0,(t-s)/5,1])
      if(j===3&&sign<0)continue
      for(const h of [.07,.64,1.095])b.link(at(u,s,h),at(u,t,h),h===.07?.126:.043,black,5)
      const n=ceil((t-s)/2.58)
      for(let i=0;i<n;i++)b.link(at(u,s+(t-s)*i/n),at(u,s+(t-s)*i/n,1.1),.044,black)
    }
  }
  for(const s of [8.2,45.8]){
    const [x,z]=viaduct(0,s)
    b.box(x,2.51,z,15.92,5.05,1.12,0xcac7c1,bridgeAngle,M.concrete)
    nav.box(x,z,15.92,1.12,bridgeAngle,0,5.05)
    for(const v of [-1,1])b.rail(viaduct(-7.74,s+v*.75),viaduct(7.74,s+v*.75),4.81,.16,.35,0xf8e8be)
  }
  for(const s of [-41,2,49])for(const u of [-5,5]){
    const [x,z]=viaduct(u,s)
    b.post(x,high,z,5.1,.07,0x373f43)
    b.post(x,high+5.1,z,.23,.39,0x555557,10,.31)
  }
}
function sculpture(parent,mats){
  const b=new Batch(mats),rnd=random(1980)
  b.extrude(fountain,.005,.41,0x767575,M.stone,2,0x777e85,false)
  trim(b,fountain,.445,.64,.19,0xdedacf,M.granite)
  b.surface([fountain],.37,0x99d1cb,M.water,7.3,5.8)
  const C=1.3
  b.post(C,.32,0,.45,3.04,0xb6b8b1,24)
  b.post(C,.65,0,36.57,1.25,0x405862,14,.62)
  // Alternating flanges, stepped glass fins and dark slots break up the
  // silhouette of Öhrström's 37.5 m vertical. No per-block draw calls.
  for(let j=0;j<20;j++){
    const a=tau*j/20,peak=j===0?37.5:34.1+rnd()*3.32
    const base=1.24+rnd()*.51,k=rnd()*tau
    const f=(t,d=0,w=0)=>{
      const r=base*(1-.46*t)+.18*sin(t*9+k)+d
      return [C+cos(a)*r-sin(a)*w,.75+(peak-.75)*t,sin(a)*r+cos(a)*w]
    }
    for(let n=0;n<26;n++){
      const t=n/26,s=(n+1)/26,d=.15+rnd()*.22
      const w=(.19+.047*sin(k+6*t))*(1-.41*t)
      const c=[0x8ba7ae,0xadced3,0x516f79,0xc5d5d4,0x86b9c9,0x587888][floor(rnd()*6)]
      b.face(f(t,d,-w),f(t,d,w),f(s,d,w),f(s,d,-w),c,M.crystal,[0,0,.22,.6])
      for(const sign of [-1,1]){
        b.face(f(t,-.5,sign*w),f(t,d,sign*w),f(s,d,sign*w),f(s,-.5,sign*w),sign>0?0xcde6e7:0x436471)
      }
      b.face(f(s,-.4,-w),f(s,d,-w),f(s,d,w),f(s,-.4,w),0xb8c9cd)
      if(n%2===0)b.link(f(t,d+.012,w*.58),f(s,d+.012,w*.58),.024,0xf5f4ed,3)
    }
  }
  // Three concentric rings of circular glazed skylights in the pool.
  // Bright rims show through the water even with the shadow pass disabled.
  for(const [n,rx,rz] of [[12,5.56,5.13],[20,10.64,9.89],[32,15.57,13.43]]){
    for(const [x,z] of oval(C,0,rx,rz,n,2.52)){
      b.post(x,.366,z,.022,.49,0x899e9d,10)
      b.flat(x,.39,z,.592,.592,PI/4,0xabcede,M.crystal)
    }
  }
  // Short water columns around the rim, taller fans on the inner ring.
  const spray=[]
  for(const [n,rx,rz,H,r] of [[56,18.86,16.9,1.28,.046],[27,8.2,7.8,2.86,.074]]){
    for(const [x,z] of oval(C,0,rx,rz,n,2.56)){
      const h=H*(.8+rnd()*.4)
      b.post(x,.37,z,h*.75,r,0xcee2e3,4,r*.58,false)
      const a=atan2(z,x-C)
      const foot=(k,r)=>[x+cos(k)*r,.387,z+.72*sin(k)*r]
      for(let j=0;j<8;j++){
        const a=j*tau/8,b0=a+tau/8
        b.face(foot(a,.459),foot(a,.35),foot(b0,.347),foot(b0,.44),j%3?0x9bbdbd:0xc2dddd)
      }
      if(H>2){
        const p=t=>[x-cos(a)*t*2.83,.394+5.23*h*t*(1-t),z-sin(a)*t*2.83]
        for(let l=0;l<7;l++)b.link(p(l/7),p((l+1)/7),.023,0xd1e8ed,3)
      }
      for(let i=0;i<34;i++)spray.push(x,z,h,rnd(),rnd(),rnd())
    }
  }
  b.finish(parent,'Kristallvertikalaccent',true,true)
  mist(parent,mats,spray,'Sergelfontänen')
}
export function mist(parent,mats,spray,name){
  const g=new T.BufferGeometry(),positions=[],params=[]
  for(let j=0;j<spray.length;j+=6){
    positions.push(spray[j],spray[j+2],spray[j+1]);params.push(...spray.slice(j+3,j+6))
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('jet',new T.Float32BufferAttribute(params,3))
  const mat=new T.ShaderMaterial({
    uniforms:{time:mats.clock},transparent:true,depthWrite:false,
    vertexShader:`uniform float time; attribute vec3 jet;
      varying float mist;
      void main(){
        float t=fract(jet.x+time*(.8+jet.y*.42));
        vec3 p=position;
        p.y=.39+4.*t*(1.-t)*position.y;
        p.xz+=vec2(.55+cos(jet.z*6.28),sin(jet.z*6.28))*(.044+t*t*.63);
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((33.+jet.y*29.)/max(1.,-v.z),1.,15.);
        mist=(.34+jet.y*.32)*(1.-smoothstep(70.,136.,-v.z));
      }`,
    fragmentShader:`varying float mist;
      void main(){
        gl_FragColor=vec4(.85,.96,1.,mist*(1.-smoothstep(.15,.5,length(gl_PointCoord-.5))));
        #include <colorspace_fragment>
      }`
  })
  const m=new T.Points(g,mat);m.name=name+' · jets';m.userData.range=142;parent.add(m)
}
export function centralSquare(parent,mats,nav){
  const b=new Batch(mats)
  arcade(b,nav)
  elevated(b,nav)
  for(const f of flights)stair(b,f,nav)
  b.finish(parent,'Sergelarkaden · Soltrappan')
  sculpture(parent,mats)
}
