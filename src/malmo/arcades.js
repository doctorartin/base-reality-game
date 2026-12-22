// Real exterior passages, marked tunnel=building_passage. Open thresholds,
// soffits and the listed ground floor walls share one collision footprint.
// No interior level or synthetic connection between unrelated yards.
import {loops,length,from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation} from './detail.js'
const {abs,min,max,ceil,atan2}=Math

export function arcadeDeck(b,q,near,col,tile){
  const {height:h,walls,deck}=q.pass
  for(const p of deck){
    b.surface(p,h-.002,0x524e48,A.plaster,4)
    if(!q.pass.channel)b.surface(p,.013,0xa39a90,A.cobble,2.38)
  }
  for(const poly of walls)for(const r of poly)loops(r,(a,c)=>{
    const d=length(a,c)
    if(d>.018){
      // Inset the substrate one centimetre where a finished ground
      // facade is painted on top. Avoid two coincident walls.
      const shift=.009/d,l=(a[1]-c[1])*shift,r=(c[0]-a[0])*shift
      b.wall([a[0]+l,a[1]+r],[c[0]+l,c[1]+r],-.03,h+.034,col,tile,[0,0,d/3.2,(h+.03)/3.2],.698)
    }
  })
  // Long arcades read as covered streets, with continuous shop plinths
  // and a short line of warm ceiling fixtures visible from both ends.
  for(const [id,name,line] of q.pass.ways){
    for(let i=1;i<line.length;i++){
      const a=line[i-1],c=line[i],d=length(a,c)
      if(d<1.6)continue
      const t=atan2(a[1]-c[1],c[0]-a[0])
      const n=ceil(d/5)
      for(let j=0;j<n;j++){
        const [x,z]=from(...a,t,(j+.5)*d/n)
        if(x<q.l||x>q.r||z<q.t||z>q.d)continue
        if(near)b.box(x,h-.046,z,.555,.077,.279,0x2d312f,t)
        b.flat(x,h-.091,z,.413,.18,t,0xffdea8)
      }
    }
  }
}

export function arcadeFace(b,q,i,near,trim){
  const f=elevation(b,q.ring[(i+1)%q.ring.length],q.ring[i])
  const {w}=f,h=q.pass.height
  let label=''
  for(const [id,name] of q.pass.ways)if(name)label=name
  const stores=q.shops.filter(s=>s[0]===i).map(([k,u,...rest])=>[k,100-u,...rest])
  const spans=q.pass.cuts[i].slice().sort((a,b)=>a[0]-b[0])
  if(w>1.75)f.lip(w*.5,h+.084,w,.172,.143,trim)
  for(const [l,r] of spans){
    const u=(l+r)*.5
    for(const x of [l-.117,r+.117])if(x>.06&&x<w-.06)
      f.box(x,h*.5,.221,h+.143,.211,trim,.055,A.dressed)
    if(label&&r-l>1.74)f.sign(u,h-.065,Math.min(r-l,.196*label.length+.57),.291,label,'#29516a','#fafbe9',.211,'bold',27)
  }
  let x=0
  for(const [l,r] of [...spans,[w,w]]){
    const d=l-x
    if(d>1.43){
      const available=stores.filter(s=>w*s[1]/100>=x-.3&&w*s[1]/100<=l+.3)
      const n=max(1,Math.round(d/3.2))
      for(let j=0;j<n;j++){
        const u=(j+.5)*d/n+x
        const title=available.find(s=>abs(w*s[1]/100-u)<=d/n*.5)?.[2]
        const width=d/n-.61
        const shop=title||available.length||d>6.5&&q.front.includes(i)
        const y=shop?.27:.65,W=shop?width:min(1.38,width),H=h-y-.65
        f.panel(u-W/2-.078,y-.052,W+.156,H+.114,0x3e3732,.116)
        f.panel(u-W/2,y,W,H,0xeae3d8,.126,shop?A.retail:A.sash,shop?
          [(j%2)*.5,0,(j%2+1)*.5,1]:[0,0,.25,.332])
        if(near){
          f.lip(u,y,W+.29,.113,.22,trim)
          f.lip(u,y+H,W+.19,.093,.192,tint(trim,.85))
          f.panel(u-.03,y,.06,H,trim,.139)
        }
        if(title)f.sign(u,h-.47,width+.168,.412,title,'#343c38','#fff0d9',.244)
      }
    }
    x=r
  }
}
