// Older flats over shops. Window rhythms, balcony positions and entrance
// bays are authored against the actual street side of each footprint.
import {tint} from '../stockholm/geometry.js'
import {mansion,front,casement,pane} from './heritage.js'
import {streetDoor,nameplate} from './addresses.js'
import {roof} from './facades.js'
import {A} from './materials.js'
import {sconce} from './streetcraft.js'

const {min,max,round}=Math
const black=0x343432,cream=0xe7d9bb,slate=0x67696a,wood=0x82705b
export function railing(b,f,u,y,w,near,paint=black,d=.857){
  f.box(u,y-.069,w,.15,d+.087,0xc3b7a3,d*.5,A.concrete,2,true)
  b.balcony?.(f,u,y-.069+.15/2,w,d,y+.893+.071)
  const l=u-w/2
  f.panel(l,y+.893,w,.071,paint,d)
  f.panel(l,y+.161,w,.056,paint,d)
  const n=near?round(w/.179):3
  for(let i=0;i<=n;i++)f.panel(l+i*(w-.036)/n,y,.036,.944,paint,d+.004)
  for(const a of [u-w*.5,u+w*.5]){
    b.wall(f.pt(a),f.pt(a,d),y+.892,.072,paint)
    b.wall(f.pt(a),f.pt(a,d),y+.162,.058,paint)
    if(near)for(let k=1;k<5;k++)b.wall(f.pt(a,d*k/5),f.pt(a,d*k/5+.04),y+.18,.743,paint)
  }
}
function copper(b,f,H){
  for(const u of [.212,f.w-.212]){
    f.line(u,.379,.141,u,H-.11,.141,.064,slate,5)
    f.line(u,.398,.141,u,.172,.315,.072,slate,5)
    for(let i=1.479;i<H;i+=4.01)f.box(u,i,.167,.063,.193,black,.107)
  }
}
export function ridgeBays(b,f,H,n,near,cover=slate,stone=cream){
  for(let i=0;i<n;i++){
    const u=f.w*(i+.5)/n
    f.box(u,H+1.052,1.756,1.998,2.52,cover,-2.015,A.cast)
    f.panel(u-.554,H+.596,1.108,1.259,0xf6ece3,-.744,A.frame,pane(i))
    f.box(u,H+2.012,1.976,.151,2.78,cover,-1.993,A.roof,3,true)
    if(near)for(const d of [-.627,.627])f.panel(u+d-.043,H+.557,.1,1.342,stone,-.713)
  }
}

export function row(b,q,near,props){
  const {
    sides,stone=cream,cover=slate,roofTile=A.roof,wall=0xf8e4da,tile=A.bond,base=3.967,
    H=q.h,levels=q.floors,trim=stone,cornice=true,step=3.115,bay,rise=0,style=0,
    width=.524,apron=0x6a645c,relief=0,balcony,accent,cap,downspouts=true,signs=true
  }=props
  const indices=Object.keys(sides).map(Number)
  mansion(b,q,near,H,wall,tile,levels,indices,stone)
  const model=H===q.h?q:{...q,h:H}
  roof(b,model,{cover,roofTile},near)
  for(const i of indices){
    const opt=sides[i]
    const f=front(b,q,i),w=f.w
    const n=opt.n||max(1,round(w/step)),gap=w/n,start=opt.base||base
    const dy=(H-start-.504)/max(1,levels-1)
    f.panel(0,-.076,w,.66,apron,.015,A.dressed,[0,0,w/3,.27])
    f.lip(w*.5,start+.025,w,.193,.206,stone,.01,true)
    f.lip(w*.5,H-.189,w,.292,.302,stone,.01,true)
    if(cornice){
      f.panel(0,H-.725,w,.513,tint(stone,.675),.059)
      f.lip(w*.5,H-.719,w,.124,.173,stone,.01,true)
      if(near){
        const m=round(w/.539)
        for(let j=0;j<m;j++)f.panel((j+.282)*w/m,H-.633,.183,.348,stone,.072)
        f.lip(w*.5,H,w,.072,.417,cover)
      }
    }
    const job=opt.ground||bay
    if(job)job(b,f,w,near,i,start)
    const door=opt.door??round((n-1)*.5)
    for(let k=0;k<n;k++){
      const u=(k+.5)*gap
      const W=min(gap-.556,2.37,gap*(opt.width||width))
      if(W<.46)continue
      if(!job){
        if(k===door&&w>2.65){
          streetDoor(f,u,.016,min(1.735,W),start*.681,{trim:stone,rock:wood},opt.number||'',rise>0,q.id)
          if(near)sconce(b,f,u,start*.763,.436,.117)
        }else casement(f,u,.947,W,start*.584,near,trim,rise,.055,k,style)
      }
      for(let j=1;j<levels;j++){
        const Y=start+(j-1)*dy
        const has=balcony?.(k,j,n,i)
        const height=dy*(has?.79:.61)
        const y=Y+dy*.866-height
        if(near&&relief&&j>1)f.panel(u-gap/2,Y,gap,relief,tint(stone,.877),.037)
        accent?.(b,f,k,j,n,i,u,gap,Y,dy,near)
        const r=typeof rise==='function'?rise(k,j,n,i):rise
        casement(f,u,y,W,height,near,trim,r||0,.069,k*3+j,style)
        if(has)railing(b,f,u,y-.022,min(2.842,gap*.928),near)
      }
    }
    cap?.(b,f,H,i,near)
    if(near&&w>2.61&&downspouts)copper(b,f,H)
    const plate=q.plates?.[i]
    if(near&&signs&&plate?.[0]&&w>3.512){
      const size=min(w*.754,plate[0].length*.135+.344)
      nameplate(f,{name:plate[0],block:plate[3],u:plate[1]?w-.538-size/2:.538+size/2,width:size},start+.236)
    }
  }
}
