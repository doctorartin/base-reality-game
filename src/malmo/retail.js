// Lit window bays. Awnings and the framing sit proud of a display with a
// separate back wall, stock, reveal and sky-facing pane. All pieces are
// batched as part of the building. Only street-facing bays use real glazing.
import {A} from './materials.js'
import {displayTile,displayCrop} from './showcase.js'
import {tint} from '../stockholm/geometry.js'

const {max,min,round,floor,cos,PI}=Math
const black=0x202428,lead=0x53504a,warm=0xeed7ac
const swatches=[0xddd5bb,0x414f68,0x98603f,0x77734e,0x992d21,0x607a83,0x33262b]

function shopDress(f,u,y,c,v,flip){
  // A pair of hangers on the rail, with a folded sleeve and a slightly
  // asymmetrical hem. The display is shallow enough to stay behind glass.
  const k=flip?-1:1
  const p=(s,h,off=0)=>f.at(u+k*s,y+h,v+off)
  f.face(p(-.273,0),p(.224,.033),p(.189,.55),p(-.164,.577),c)
  f.face(p(-.164,.577),p(.189,.55),p(.215,.756),p(-.187,.769),c)
  f.face(p(-.189,.768),p(-.134,.593),p(-.225,.374),p(-.33,.429),tint(c,.73))
  f.face(p(.15,.55),p(.211,.765),p(.346,.496),p(.227,.457),tint(c,.92))
  f.face(p(-.073,.769,.006),p(.069,.763,.006),p(.002,.68,.006),null,black)
}
function jars(f,l,y,w,h,v,seed){
  const n=min(8,max(3,floor(w/.293)))
  f.lip(l+w*.5,y,w,.044,.135,lead,v)
  for(let i=0;i<n;i++){
    const u=l+w*(i+.44)/n
    const width=w/n*.647,height=h*(.67+.267*cos(i*4.66+seed))
    const col=swatches[(i+seed)%swatches.length]
    f.panel(u-width*.5,y+.022,width,height,col,v+.073)
    f.panel(u-width*.43,y+.034+height*.56,width*.86,height*.185,warm,v+.077)
  }
}
const special={books:40,bakery:41,office:46,tech:46,watch:45,footwear:42,linen:42,milliner:42}
function shelf(f,l,y,w,v,type,seed){
  if(type==='books'){
    const qty=max(2,floor(w/.204))
    for(let j=0;j<3;j++){
      const h=y+.421+j*.415
      f.lip(l+w*.5,h-.026,w,.05,.141,0x927453,v)
      for(let i=0;i<qty;i++){
        const key=seed+j*4+i*5,m=l+i*w/qty
        const height=.254+(key%5)*.021,width=w/qty-.023
        f.panel(m,h,width,height,swatches[key%7],v+.087)
        f.panel(m+.018,h+height*.663,width-.036,.018,warm,v+.096)
        f.panel(m+.018,h+height*.472,width*.686,.014,warm,v+.096)
      }
    }
    return
  }
  const shoes=type==='footwear',buns=type==='bakery',homes=type==='linen'
  const step=buns?.342:shoes?.437:homes?.458:.58
  const rows=buns?2:shoes?3:2
  for(let j=0;j<rows;j++){
    const h=y+.477+j*step,qty=max(1,floor(w/(buns?.244:homes?.42:shoes?.498:.63)))
    f.lip(l+w*.5,h-.02,w,.05,.144,homes?warm:buns?0x9f7753:lead,v)
    for(let i=0;i<qty;i++){
      const n=(seed+i*3+j)%7,u=l+(i+.5)*w/qty,c=swatches[n]
      if(type==='milliner'){
        f.panel(u-.035,h,.07,.155,0x936549,v+.052)
        f.panel(u-.107,h,.221,.041,warm,v+.056)
        const r=.273+(n%3)*.016
        f.arch(u,h+.151,r,.18,.091,c,v+.084,-1,6)
        f.panel(u-.216,h+.143,.432,.026,tint(c,.835),v+.102)
        f.panel(u-.5*r,h+.168,r,.035,n%2?warm:black,v+.103)
      }else if(shoes){
        const d=n%2===0?-1:1,pt=(x,y)=>f.at(u+x*d,h+y,v+.091)
        f.face(pt(-.168,.018),pt(.167,.018),pt(.15,.16),pt(.013,.181),c)
        f.face(pt(-.168,.019),pt(.018,.178),pt(-.059,.086),pt(-.156,.069),tint(c,.87))
        f.panel(u-.169,h,.337,.036,0xe4ddca,v+.102)
        f.panel(u-.08,h+.088,.132,.011,lead,v+.097)
      }else if(buns){
        const dough=[0xd58d44,0xd89548,0xb36831,0xc8894f][n%4]
        f.arch(u,h,.212,.118,.104,dough,v+.08,-1,5)
        for(let k=-1;k<=1;k++)f.beam(u+.044*k-.01,h+.079,u+.044*k+.01,h+.033,.012,0xf6d692,v+.09)
      }else if(homes){
        for(let k=0;k<3;k++){
          f.panel(u-.188,h+.084*k,.376,.078,swatches[(n+k)%7],v+.089+.008*k)
          f.panel(u-.128,h+.084*k,.037,.075,warm,v+.108+.008*k)
        }
      }else{
        const watch=type==='watch',width=watch?.239:.514
        f.panel(u-width*.5,h,width,.34,watch?0xc7ab7c:0x202126,v+.098)
        if(watch){
          f.panel(u-.036,h+.011,.072,.297,c,v+.114)
          f.panel(u-.059,h+.145,.118,.109,0xf7ecc9,v+.119)
          f.beam(u-.025,h+.21,u+.018,h+.185,.01,black,v+.132)
        }else f.panel(u-width*.47,h+.036,width*.94,.286,0x538eb0,v+.109,A.reflection)
      }
    }
  }
}

export function storefront(f,u,w,h,title,near,opts={}){
  const {panel,box,lip,sign}=f
  const {frame=black,face=frame,bg='#1e2b30',fg='#fff4db',door=false,
    stock='fashion',seed=0,awning,striped=false,back=.039,raised=0,labelHeight,display=true}=opts
  const l=u-w*.5,t=u+w*.5
  const H=title?(labelHeight??min(.841,max(.452,h*.174))):.092
  const y=raised+(door?.064:.226),top=raised+h-H
  const depth=back+.228
  panel(l,raised,w,h,frame,back)
  if(door){
    panel(l+.085,y,w-.17,top-y-.051,0x899192,back+.023,A.reflection)
    panel(u-.032,y,.065,top-y-.058,frame,back+.047)
    if(near){
      for(const d of [-1,1]){
        box(u+d*.111,y+1.191,.046,.669,.075,0xb7b5ac,back+.132)
        panel(u+d*w*.237-w*.184,y+.731,w*.368,.036,0xe5e6da,back+.048)
      }
      lip(u,y,w-.055,.06,.298,lead,.019)
      panel(l+.06,y+2.068,w-.12,.071,frame,back+.055)
    }
  }else{
    const iw=w-.24
    const type=special[stock]??(stock==='press'?40:stock==='counter'?38+seed%2:
      stock==='fashion'?35+seed%3:displayTile(title||'',false,seed))
    const color=[0xcac1b2,0xd3c5ac,0xabadb0,0xb5b7b0,0xcdc6b7][Math.abs(seed)%5]
    panel(l+.119,y,iw,top-y-.081,color,back+.018,type,displayCrop(0,1,Math.abs(seed)))
    if(near&&display){
      const n=min(4,max(1,round(iw/1.53)))
      for(let i=0;i<n;i++){
        const a=l+.152+i*iw/n,b=a+iw/n-.067
        if(stock==='counter'||stock==='press'){
          for(let j=0;j<(stock==='press'?3:1);j++){
            jars(f,a,y+.542+j*.441,b-a,.356,back+.043,seed+i+j*4)
          }
          panel(a,y+.102,b-a,.385,0x8e6e52,back+.168,A.oak)
        }else if(special[stock]&&stock!=='office'){
          shelf(f,a,y,b-a,back+.046,stock,seed+i)
        }else if(stock==='fashion'){
          const high=min(top-y-.355,1.926)
          panel(a,y+high,b-a,.021,warm,back+.135)
          for(let j=0;j<2;j++){
            const mid=a+(b-a)*(.3+.405*j)
            shopDress(f,mid,y+high-.811,swatches[(seed*2+j+i*3)%7],back+.122,!!j)
          }
          box((a+b)*.5,y+.128,b-a,.261,.125,0xd4cdc0,back+.105)
        }
        panel(a,y+min(top-y-.192,2.411),b-a,.032,0xfde9bb,back+.062)
      }
      panel(l+.083,y,w-.166,top-y-.018,0xfdf6f2,depth-.026,'glass')
    }
    lip(u,y-.107,w,.194,.236,face,back)
    if(near&&w>2.61)panel(u-.022,y,.041,top-y,frame,depth+.018)
  }
  if(near){
    for(const x of [l+.041,t-.041])box(x,(top+raised)*.5,.086,top-raised,.244,frame,back+.13)
    lip(u,top-.036,w,.073,.279,frame,back,true)
  }
  if(title){
    if(near)box(u,top+H/2,w,H,.31,face,back+.146)
    sign(u,top+.035,w-.081,H-.07,title,bg,fg,back+.307,'bold',min(40,22+round(H*11)))
  }
  if(awning&&near)f.awning(u,top-.082,w,1.381,.57,awning,striped?1:0)
}

// Match a run of bays to the marked shop, leaving a separate double door.
export function frontage(f,l,w,h,title,near,opts={}){
  const {frame=black,stone=0xafada0,step=3.76,seed=0,entry=.5,bg,fg,
    relief=.34}=opts
  const n=max(1,round(w/step)),bay=w/n
  const j=min(n-1,max(0,floor(n*entry)))
  const scale=opts.labelHeight??min(.901,h*.191)
  for(let i=0;i<n;i++){
    const u=l+bay*(i+.5)
    storefront(f,u,bay-.103,h-scale,null,near,{...opts,door:entry>=0&&i===j,
      seed:seed+i,back:.046,display:(seed+i)%3!==2})
  }
  f.lip(l+w/2,h-scale*.5,w,scale,relief,frame,.024,true)
  if(title){
    const W=min(w-.127,max(2.42,title.length*scale*.565+.372))
    const center=max(l+W/2,min(l+w-W/2,l+bay*(j+.5)))
    f.sign(center,h-scale+.026,W,scale-.067,title,bg||'#252729',fg||'#fff5e3',relief+.047,'bold',39)
  }
  if(near)for(const x of [l,l+w])f.box(x,h*.5,.221,h,.38,stone,.132,A.dressed)
}

// A narrow blade facing the footway tells approaching players which shop
// is around the corner. Both sides read in the direction of travel.
export function blade(b,f,u,y,w,h,text,bg,fg,near){
  if(near){
    f.line(u,y+h+.102,.04,u,y+h+.102,w+.425,.033,black,4)
    f.line(u,y+h+.589,.059,u,y+h+.104,.721,.021,black,4)
    for(const j of [.47,w+.184])f.line(u,y+h,j,u,y+h+.111,j,.015,black,4)
  }
  f.box(u,y+h/2,.132,h+.074,w+.08,black,.33+w*.5)
  for(const s of [-1,1]){
    const a=f.angle+s*PI/2
    const [x,z]=f.pt(u+.075*s,.33+w*.5)
    b.sign(x,y,z,w,h,a,text,bg,fg,'bold',38)
  }
}
