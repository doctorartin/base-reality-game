// Small shared silhouettes for packages. The same lamp post, signal pole
// and counter footprints are used for physical contact at every location.
import {tint} from '../stockholm/geometry.js'
import {A} from '../malmo/materials.js'
import {locality} from './locality.js'

const slate=0x313b40,silver=0x929695,cream=0xf5e8c6
export function busStop(site){
  const {language}=locality(site)
  const bus={sv:'BUSS',no:'BUSS',fi:'BUSSI',es:'BUS',it:'BUS',ja:'バス',ko:'버스',zh:'公交',tr:'OTOBÜS',pl:'AUTOBUS',pt:'AUTOCARRO',br:'ÔNIBUS',ru:'АВТОБУС'}[language]||'BUS'
  return {x:0,z:0,a:0,L:3.8,name:bus,letter:bus.slice(0,1),bus}
}
export function streetLamp(b,style){
  const us=style==='US'||style==='CA',se=style==='SE',metal=us?0x535e60:0x888f91
  b.post(0,.003,0,.18,.133,slate,8,.122)
  b.post(0,.18,0,.46,.114,metal,8,.093)
  b.post(0,.64,0,4.02,.082,metal,8,.049)
  b.box(0,.972,.072,.076,.32,.021,slate)
  b.post(0,4.6,0,.084,.066,slate,8,.059)
  if(us){
    // Swept cobra-head arm, lower brace and cast shoe.
    b.link([0,4.31,0],[0,4.68,.53],.048,silver,6)
    b.link([0,4.68,.53],[0,4.78,1.15],.043,silver,6)
    b.link([0,4.58,0],[0,4.69,.57],.025,slate,5)
    b.box(0,4.8,1.324,.316,.109,.61,metal)
    b.box(0,4.887,1.3,.233,.076,.42,slate)
    b.box(0,4.715,1.33,.264,.083,.456,cream)
    b.post(0,4.92,1.22,.045,.041,0x354653,6)
  }else{
    b.link([0,4.575,0],[0,4.778,.629],.045,metal,6)
    b.box(0,4.802,.802,.291,.084,.66,slate)
    b.box(0,4.752,.866,.264,.041,.474,se?0xf6f2db:cream)
    b.box(0,4.866,.7,.202,.05,.382,metal)
    for(let i=-1;i<=1;i++)b.box(.064*i,4.726,.87,.019,.012,.406,silver)
  }
}

// +Z is the direction the lenses face. No automatic intersections,
// counterfeit route names or changes to permitted player movements.
export function signal(b,style){
  const us=style==='US'||style==='CA',se=style==='SE',body=us?0xe0a036:0x243031
  const height=us?4.96:3.09,x=us?1.6:0
  b.post(0,.005,0,.228,.149,slate,8,.133)
  b.post(0,.232,0,us?5.37:3.54,.099,us?0x465258:silver,8,.058)
  for(const y of [.52,2.14,3.6])b.post(0,y,0,.067,.105,slate,8)
  if(us){
    b.link([0,5.47,0],[1.92,5.68,0],.083,slate,7)
    b.link([0,5.14,0],[1.56,5.606,0],.043,slate,6)
    b.box(x,5.47,.03,.07,.455,.085,slate)
    b.box(.327,2.467,0,.492,.524,.29,body)
    b.box(.327,2.467,.151,.447,.464,.035,slate)
    b.box(.329,2.459,.174,.123,.159,.018,0xc85938)
    for(let i=0;i<4;i++)b.box(.288+.029*i,2.581,.174,.021,.093-.009*i,.018,0xd97837)
  }
  b.box(x,height,.206,.446,1.147,.231,body)
  b.box(x,height,.326,.373,1.07,.03,0x1f2625)
  for(let i=-1;i<=1;i++){
    const y=height-i*.348
    // Faceted lenses and half-round weather hoods.
    const rim=(k,d,r)=>[x+r*Math.cos(k),y+r*Math.sin(k),d]
    for(let j=0;j<12;j++){
      const a=Math.PI*j/6,c=a+Math.PI/6
      b.face([x,y,.372],rim(a,.353,.126),rim(c,.353,.126),null,[0xd44931,0x624e33,0x26594e][i+1])
      if(j<6)b.face(rim(a,.342,.145),rim(c,.342,.145),rim(c,.482,.152),rim(a,.482,.152),j%3?body:slate)
    }
  }
  b.box(0,1.108,.125,.157,.357,.135,se?0xe6b330:slate)
  b.box(0,1.13,.202,.13,.236,.03,se?0x265693:0xe0c570)
  b.box(0,1.087,.233,.086,.079,.041,silver)
}

const colours=[0xe4932c,0x88ac3e,0xca4531,0xe7ba42,0x8e3742,0x71a449]
// One shared normal across both rings. A recessed stem, a shaded base
// and the occasional two-tone leaf fit the same 900 triangle contract.
function produce(b,x,y,z,r,h,c,j){
  const buf=b.buffer(-1),start=buf.p.length/3
  const {sin,cos}=Math
  const vertex=(u,v,w,k)=>buf.vertex(x+u*r,y+v*h,z+w*r,tint(c,k),-1,0,0)
  const light=.94+.154*sin(j*11),pear=j%8===3
  vertex(0,-.93,0,.28)
  vertex(.062,.87,.03,.97*light)
  for(let i=0;i<6;i++){
    const theta=(i+j*.69)*Math.PI/3,axis=cos(theta),side=sin(theta)
    const rim=(pear?.59:.818)+sin(j+i*7)*.053
    const a=start+2+i*2,d=start+2+(i+1)%6*2
    vertex(axis*.95,-.261+.06*sin(i+j),side,.67*light)
    vertex(axis*rim+.045,.588+.075*sin(i*9+j),side*rim,light*(1.19+axis*.23))
    buf.idx.push(a,a+1,d+1,a,d+1,d,d,start,a,a+1,start+1,d+1)
  }
  if(j%3===1){
    const tip=[x+.076,y+h+.024,z+.047],base=[x,y+h*.84,z]
    const mid=[x+.03,y+h*1.12,z+.023]
    b.face(base,[x+.037,y+h*.918,z+.043],tip,mid,0x385a27)
    b.face(base,mid,tip,[x+.039,y+h+.006,z-.003],0x709435)
    b.face(base,[x-.006,y+h*1.19,z-.011],[x+.016,y+h*1.16,z-.012],null,0x684123)
  }
}
export function produceTable(b,f,w,v,seed,near=true){
  const n=Math.max(3,Math.round(w/.71)),step=w/n,dark=0x443128
  f.box(w/2,.476,w-.072,.839,.803,0x744834,v,A.oak)
  f.box(w/2,.912,w,.084,.95,0x936c43,v,A.oak)
  if(near)for(let i=0;i<=n;i++)f.box(.041+(w-.082)*i/n,.469,.06,.827,.044,dark,v+.41)
  for(let i=0;i<n;i++){
    const x=step*(i+.5),c=colours[(i+seed)%colours.length]
    f.box(x,1.009,step-.023,.132,.802,i%2?0x916437:0x273832,v)
    if(!near){
      // Three low mounds per crate keep the distant silhouette and colour
      // without a dense stem and leaf on every piece of fruit.
      for(let j=-1;j<=1;j++){
        const center=x+step*.315*j,half=step*.157
        const high=f.at(center,1.235+.036*Math.sin(seed+j*11+i),v+.019)
        const a=f.at(center-half,1.076,v-.35),d=f.at(center+half,1.076,v-.35)
        const m=f.at(center+half,1.076,v+.35),n=f.at(center-half,1.076,v+.35)
        b.face(a,n,high,null,tint(c,.85));b.face(n,m,high,null,c)
        b.face(m,d,high,null,tint(c,.82));b.face(d,a,high,null,tint(c,.91))
      }
      continue
    }
    for(const sign of [-1,1])f.box(x,1.104,step-.016,.071,.038,0xb88552,v+sign*.388)
    for(let j=0;j<3;j++)for(let k=0;k<3;k++){
      const h=Math.sin(j*11+i*4+k*19+seed),r=Math.min(.117,step*.155)
      const [a,d]=f.pt(x+(k-1)*step*.313+.011*h,v+(j-1)*.224)
      produce(b,a,1.155+h*.014,d,r,r*(.981+h*.099),c,k+j*3+i)
    }
    f.panel(x-.104,.838,.208,.111,0xf7ebca,v+.483)
    f.panel(x-.073,.887,.112,.017,dark,v+.488)
  }
}
