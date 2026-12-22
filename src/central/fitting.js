// SPDX-License-Identifier: MIT
// Original geometry for two tailored outfits. Local coordinates in metres.
// The original atlas, head and joints (including wrist subranges) are reused.
import {Vector3,BufferAttribute,BufferGeometry} from 'three'
const {sin,cos,abs,exp,max}=Math
const pocket=0x262d30
const lobe=(t,c,b)=>exp(-(((t-c)/b)**2))
const seam=0x657277
function drape(p,a,i,tint,s,k,g=1){
  const twist=sin(a)*s
  const flute=.56*cos(a*3+.69*i)+.28*sin(a*5-.41*i)+.16*cos(8*a+.16*i)
  p[0]+=k*sin(a)*flute
  p[2]+=k*cos(a)*flute
  p[1]+=k*g*(1.22*sin(a+i*.33)+twist)
  tint.multiplyScalar(.94+flute*.115-.114*lobe(twist,.995,.04))
}
export function jacketShape({loft,line,ribbon},coat,shade,index){
 const pack=index===0,hem=pack?-.081:-.096
 loft(coat,[
  [hem-.004,0,0],[hem,.195,.156,.003,0,shade],[hem+.009,.199,.158,.004],
  [hem+.023,.197,.16,.004],[hem+.027,.194,.158,.006,0,shade],
  [hem+.037,.199,.163,.006],[-.016,.196,.146,.008],
  [.019,.19,.132,.007],[.041,.182,.128,.004],[.061,.188,.132,.003],
  [.081,.177,.119,.004],[.102,.179,.121,.005],
  [.135,.17,.118,.004],[.169,.174,.123,.006],[.201,.179,.128,.005],
  [.261,.192,.141,.003],[.32,.204,.145],[.363,.211,.144,-.005],
  [.409,.206,.129,-.009],[.451,.193,.112,-.013],[.479,.145,.09,-.014],
  [.495,.103,.08,-.013],[.502,.057,.063,-.01],[.503,0,0]
 ],[0,1,6,12,16,19,21,23],24,(p,a,i,tint)=>{
    if(i===0||i===23)return
    const front=max(0,cos(a)),s=sin(a),side=abs(s),y=p[1]
    if(i>=16)p[1]-=.028*side**2
    // The lower jacket wraps two legs. The original circular profile
    // exposed the outer hip on a turn. Round off a boxier lower edge,
    // tapering back into the waist, and lift the side vents.
    if(i<=8){
      const cover=1-lobe(i,8,2.1)
      p[0]+=s*.014*cover
      p[2]+=cos(a)*(.095*side*side+.012*(1-front))*cover
      p[1]+=cover*(.018*side*side-.007*(1-front)-.004*sin(a*3+.5))
    }
    if(i>4&&i<17){
       drape(p,a,i,tint,s<0?-1:1,(.0038+.004*lobe(i,8,2))*(1-front**12),1.2)
       p[1]+=.019*s*cos(a*.5+i*.38)+.009*sin(a*3+.5*i)
       // Weight of the straps draws the chest inward beside the front zip.
       p[2]-=front*.011*lobe(side,.66,.095)*lobe(y,.26,.23)
    }
    const occlusion=.22*lobe(i,4,.78)+.13*lobe(i,8,.53)+.11*lobe(i,10,.64)+.22*lobe(side,1,.082)*lobe(y,.34,.15)
    tint.multiplyScalar((.99-occlusion)*(.94+.068*cos(3*a+.26*i)))
 })
 for(const s of [-1,1]){
    const reflect=rows=>rows.map(([x,...tail])=>[x*s,...tail])
    // Arced yoke and seam tape. These stay in the torso draw.
    line(shade,reflect([[.065,.461,.081],[.106,.439,.09],[.151,.411,.086],[.188,.387,.057],[.204,.364,.014]]),.0032)
    if(!pack){
      line(0x899178,reflect([[.009,.357,-.153],[.084,.358,-.137],[.152,.346,-.109],[.195,.336,-.067]]),.0025)
      ribbon(0x38443d,reflect([[.015,.345,-.15,.011],[.096,.344,-.135,.011,-.004],[.155,.332,-.105,.01],[.186,.322,-.069,.006]]))
    }
    line(shade,reflect([[.197,-.024,-.009],[.178,.086,-.02],[.171,.139,-.022],[.177,.22,-.019],[.191,.298,-.022]]),.0025)
    line(pack?0x75918f:0x9ca08c,reflect([[.016,hem+.018,.165],[.088,hem+.019,.167],[.169,hem+.024,.141],[.203,hem+.026,.074]]),.0014)
 }
}
export function trouserTop({loft,line,ribbon},cloth,s,index){
 const fit=index===0
 loft(cloth,[
  [-.469,0,0],[-.459,.049,.048,.006],[-.434,.064,.069,.009],[-.417,.066,.071,.011],
  [-.401,.063,.071,.012],[-.374,.068,.073,.014],[-.351,.066,.066,.008],
  [-.328,.071,.073,.007],[-.302,.069,.078,.007],[-.273,.074,.081,.006],
  [-.19,.084,.093,.003],[-.122,.09,.092,-.002],[-.065,.088,.087,-.004],
  [-.033,.083,.08,-.003],[.021,.074,.072,-.002],[.033,0,0]
 ],[0,2,7,10,12,14,15],14,(p,a,i,tint)=>{
   if(i===0||i===15)return
   const outer=s*sin(a),rear=max(0,-cos(a)),crease=lobe(i,6,2)
   p[0]*=(fit?.98:1.04)*(1-.105*max(0,-outer)*lobe(i,12,2.4))
   p[2]+=rear*(-.004*lobe(i,12,1.9)+.008*lobe(i,4.2,1.4))
   p[2]+=.004*lobe(sin(a),0,.17)*lobe(i,9,3)
   drape(p,a,i,tint,s,.0024+.0057*crease,1.1)
   p[1]+=s*sin(a)*.009*sin(i*.88)
   tint.multiplyScalar((.96+.12*lobe(i,9,2.3)-.22*lobe(i,6,.71)-.12*lobe(i,4,.69))*(1-.36*lobe(i,13,2.5))*(1-.17*max(0,-outer)))
 })
 const path=[[s*.088,-.071,-.009],[s*.089,-.104,-.011],[s*.084,-.194,-.012],[s*.074,-.271,-.007],[s*.072,-.321,-.002],[s*.067,-.374,.006],[s*.064,-.412,.003]]
 line(pocket,path,.0029)
 line(seam,path.map(([x,y,z])=>[x+s*.001,y,z+.003]),.0014)
 // Pocket welt, front creases and a shadow at the back of the knee.
 line(0x212933,[[s*.059,-.074,.064],[s*.079,-.113,.041],[s*.088,-.163,.011]],.004)
 ribbon(0x253444,[[s*.057,-.384,-.031,.003],[s*.012,-.401,-.057,.008,-.004],[-s*.044,-.404,-.043,.003]])
}
export function trouserLeg({loft,line},cloth,s,index){
 const wide=index===4
 loft(cloth,[
  [-.399,.047,.05,.002,0,0x242c33],[-.394,.06,.062,.007],[-.384,.063,.067,.008],
  [-.368,.059,.063,.005],[-.361,.06,.066,.007],[-.349,.058,.061,.009],
  [-.331,.064,.068,.004],[-.309,.056,.059,.004],[-.292,.056,.058,.002],
  [-.238,.057,.061,-.004],[-.178,.064,.068,-.01],[-.125,.071,.077,-.012],
  [-.09,.067,.072,-.006],[-.071,.068,.068,-.004],[-.053,.066,.066],
  [-.036,.068,.07,.001],[-.011,.062,.069,.006],[.03,.059,.066,.004]
 ],[0,2,7,11,14,17],14,(p,a,i,tint)=>{
   const broken=lobe(i,5,2.5),bend=lobe(i,14,1.8)
   p[0]*=wide?1.055:1
   drape(p,a,i,tint,s,.0023+.005*broken+.004*bend,1.1)
   p[1]+=s*.013*sin(a-.55)*cos(i*.47)*(broken+bend)
   p[2]+=.0042*lobe(sin(a),0,.14)*cos(a)*lobe(i,11,3.8)
   tint.multiplyScalar((1-.22*lobe(i,5,.73)-.14*lobe(i,7,.6)-.21*lobe(i,14,.68))*(i<2?.83:1))
 })
 line(pocket,[[s*.059,-.014,.004],[s*.069,-.111,-.019],[s*.065,-.191,-.015],[s*.057,-.25,-.006],[s*.058,-.32,-.008],[s*.062,-.367,-.007]],.0022)
}
export function shoulder({loft,line},coat,shade,s,index){
 const pack=index===0
 loft(coat,[
  [-.355,0,0],[-.341,.046,.048,.004],[-.321,.062,.063,.001],[-.30,.068,.072,-.002],
  [-.284,.069,.072],[-.275,.062,.064,.003],[-.256,.07,.075,.002],[-.246,.065,.069],
  [-.222,.073,.076],[-.192,.072,.077,.003],[-.14,.074,.077,.006],[-.093,.079,.084,.003],
  [-.056,.081,.087,-.001],[-.012,.084,.089,-.002,-.006*s],
  [.027,.078,.08,-.002,-.011*s],[.053,.063,.067,-.004,-.024*s],
  [.072,.043,.052,-.007,-.048*s],[.078,.008,.01,-.007,-.073*s]
 ],[0,2,8,11,13,15,17],16,(p,a,i,tint)=>{
   if(i===0)return
   const crease=lobe(i,6,2.8)
   drape(p,a,i,tint,s,.0027+.0048*crease,.9)
   p[1]+=.008*sin(3*a-.6*i)*crease-.02*s*sin(a)*lobe(i,14,2)
   if(i>13)p[1]-=.014
   tint.multiplyScalar((.98-.238*lobe(i,5,.65)-.147*lobe(i,7,.57)-.095*lobe(i,12,.8))*(1-.16*max(0,-sin(a)*s)))
 })
 line(shade,[[s*.073,.014,-.012],[s*.086,-.035,-.004],[s*.079,-.102,.006],[s*.073,-.189,.002],[s*.066,-.229,.006]],.002)
 if(pack){
  line(0x627c81,[[s*.045,.019,-.064],[s*.08,-.016,-.025],[s*.082,-.028,.018],[s*.053,-.013,.064]],.0018)
 }else{
  line(0x65796b,[[s*.066,-.151,-.042],[s*.073,-.15,-.005],[s*.063,-.15,.044]],.003)
 }
}
export function sleeve({loft,line},coat,shade,s,index){
 loft(coat,[
  [-.255,0,0],[-.254,.041,.046,.002,0,shade],[-.246,.046,.05,.002],
  [-.216,.05,.052,.002],[-.209,.048,.05,.002,0,shade],[-.202,.058,.063],
  [-.187,.057,.065],[-.174,.054,.058,.003],[-.151,.063,.069],[-.129,.061,.062,-.005],
  [-.111,.062,.067,-.004],[-.078,.066,.071,-.004],[-.05,.069,.073,-.006],
  [-.032,.063,.066,-.007],[-.015,.068,.069,-.006],[.021,.062,.063],[.051,.045,.049]
 ],[0,1,5,11,14,16],14,(p,a,i,tint)=>{
    if(i<5)return
    drape(p,a,i,tint,s,.003+.003*lobe(i,8,3))
    p[1]+=.01*sin(2*a+.83*i)
    tint.multiplyScalar(1-.17*lobe(i,7,.8)-.18*lobe(i,9,.7)-.16*lobe(i,13,.83))
 })
 line(index===0?0x50696f:0x55695d,[[s*.045,-.245,-.009],[s*.051,-.219,-.01],[s*.058,-.19,-.009],[s*.062,-.155,-.011],[s*.065,-.1,-.013]],.0019)
}
// The relaxed hand remains part of the forearm after the sleeve draw range.
// The inspection pose can substitute its original open hand as before.
export function relaxedHand({loft},skin,s){
 loft(skin,[[-.345,.003,.022,.004,-s*.007],[-.335,.016,.034,.003,-s*.004],
   [-.318,.023,.042,.005],[-.302,.024,.041,.005],[-.282,.021,.032,.004],
   [-.261,.022,.03,.003],[-.241,.023,.027,.001]],[0,2,4,6],12,(p,a,k,tint)=>{
    p[0]+=s*(.004*sin(a)*cos(a)+.002*max(0,cos(a)))
    p[1]-=.008*cos(a)*lobe(k,1,1.3)
    tint.multiplyScalar((.96+.12*sin(s*a)-.16*max(0,-cos(a)))*(.98-.29*lobe(k,5,.95)))
 })
 // Offset the knuckles instead of making a straight comb. The little
 // finger tucks further into the palm and settles sooner.
 for(let finger=0;finger<4;finger++){
   const h=-.319+.0025*finger,z=.033-.0187*finger
   const len=[.071,.078,.073,.06][finger],curl=.019+finger*.0046
   const scale=[.96,1,.95,.82][finger]
   const track=[
    [1,.23,1], [.983,.63,.94], [.88,.73,.68], [.75,.8,.39],
    [.65,.8,.24], [.47,.92,.032], [.33,.96,-.061], [0,1.08,-.034]
   ]
   loft(skin,track.map(([v,w,k])=>[h-v*len,.0091*w*scale,.0091*w*scale,z-.004*v*v,-s*k*curl]),null,6,(p,a,i,tint)=>{
      p[0]+=.0013*sin(a)*s*max(0,cos(a))
      p[1]-=.0032*s*sin(a)*lobe(i,2,1.9)
      tint.multiplyScalar((.89+.12*s*sin(a))*(1-.16*lobe(i,4,.72)-.1*lobe(i,6,.45)))
   })
 }
 loft(skin,[[-.348,.002,.003,.033,-s*.038],[-.344,.0075,.0095,.037,-s*.037],
  [-.33,.0094,.01,.043,-s*.033],[-.316,.012,.013,.044,-s*.027],
  [-.301,.014,.017,.035,-s*.017],[-.289,.015,.013,.022,-s*.009],[-.279,0,0,.017]],null,10,
  (p,a,i,tint)=>tint.multiplyScalar(.94-.16*lobe(i,3,.8)+.06*s*sin(a)))
}
// Soft suede facing, molded heel and laced instep. All trim sits above the
// existing outsole and shares the same joint mesh. The contact patch is C's.
export function trainer({loft,line},s,index){
 const light=index===0
 const panel=light?0x55616a:0x544e42,cap=light?0x303e48:0x35312c
 const cord=light?0xddd8c9:0xb8aa8a
 const edge=light?0x8c999d:0x8e8474
 loft(cap,[[-.053,.06,.134,.048],[-.046,.061,.134,.048],
   [-.043,.061,.133,.048,0,panel],[-.03,.06,.121,.047,0,panel],
   [-.017,.058,.103,.037,0,panel],[.001,.055,.085,.016,0,panel],
   [.028,.05,.067,.006],[.04,.044,.061,.003],[.04,0,0]],null,16,(p,a,k,tint)=>{
   const toe=max(0,cos(a))
   p[0]=p[0]*(.93+.37*toe)-s*.008*toe
   p[1]+=.01*(toe**8)*(k<=4?1:.1)
   if(k===4)p[1]+=.003*sin(4*a)
   tint.multiplyScalar((.95-.17*lobe(k,4,.6)-.28*lobe(k,7,.64))*(1+.085*sin(5*a)))
 })
 const arc=[]
 for(let k=0;k<15;k++){
   const a=(k/14-.5)*Math.PI*1.6,toe=max(0,cos(a))
   arc.push([.0618*sin(a)*(.93+.37*toe)-s*.008*toe,-.05+.01*toe**8,.048+.135*cos(a)])
 }
 line(cord,arc,.0016)
 line(0x84634c,[[0,-.041,-.086],[0,-.012,-.072],[0,.015,-.064],[0,.036,-.062]],.006)
 for(let i=0;i<4;i++){
   const y=.019-.0089*i,z=.074+.014*i
   const a=i%2?1:-1
   line(cord,[[a*.035,y-.004,z-.016],[.003*a,y+.003,z],[-a*.034,y-.008,z-.01]],.0022)
 }
 for(const side of [-1,1]){
   line(edge,[[side*.037,.017,.059],[side*.041,-.002,.089],[side*.044,-.018,.117]],.0021)
   line(cap,[[side*.05,-.015,-.023],[side*.056,-.02,.022],[side*.056,-.03,.067]],.0033)
 }
}
// Sweep one continuous four-sided hem through all knots. Only two end caps
// are needed. Keep thread-level geometry confined to the high-detail rig.
export function piping(bone){
 return (color,points,radius)=>{
   const count=points.length
   if(count<2)return 0
   const positions=new Float32Array(count*12),normals=new Float32Array(count*12),indices=[]
   const dir=new Vector3(),right=new Vector3(),up=new Vector3(),rot=new Vector3()
   const curve=points.map(v=>new Vector3(...v))
   for(let i=0;i<count;i++){
     dir.subVectors(curve[Math.min(count-1,i+1)],curve[Math.max(0,i-1)]).normalize()
     if(i===0||Math.abs(dir.dot(right))>.96){
       right.set(0,0,1)
       if(Math.abs(dir.z)>.8)right.set(1,0,0)
     }
     right.addScaledVector(dir,-right.dot(dir)).normalize()
     up.crossVectors(dir,right)
     for(let q=0;q<4;q++){
       const k=i*4+q,next=i*4+(q+1)%4
       rot.copy((q%2)?up:right).multiplyScalar(q<2?1:-1)
       rot.toArray(normals,3*k)
       rot.multiplyScalar(radius*1.07).add(curve[i]).toArray(positions,3*k)
       if(i)indices.push(k-4,next-4,k,next-4,next,k)
     }
   }
   const end=4*(count-1)
   indices.push(0,2,1,0,3,2,end,end+1,end+2,end,end+2,end+3)
   const g=new BufferGeometry()
   g.setAttribute('position',new BufferAttribute(positions,3))
   g.setAttribute('normal',new BufferAttribute(normals,3))
   g.setIndex(indices)
   bone.geometry(g,false,color)
   return count*4
 }
}
