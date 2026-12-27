// Western Harbour. Components are applied to measured street edges, not
// tiled rectangular proxy buildings. The glazing can share a material
// with the recessed entrance and the balustrades share a second indexed batch.
import {tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
const {min,max,round}=Math
const white=0xffffff,alloy=0xc7ccca,ink=0x293133,oak=0xd6ac7d,zinc=0x656e70
const porches=[0xcb713b,0x444444,0x355d63,0x9e3d2c,0x735023,0xb47d39,0x405667]
const expo=[0xfff9eb,0xe9e6d9,0xc5855c,0xf4eee1,0x9f4f3e,0xeee0ca,0xd78f49,0xebe8de,0xd4cac0]
const homes=[0xfff5dc,0xc77946,0xeaeae4,0xb4452b,0xfffcf4,0xefbc70,0xb54731,0xecdee3,0xebe1c3]
const flats=[0xf1ecdf,0xe4dfd4,0xe7d8c6,0xc7c6bb,0x82766c,0xf6f5eb,0xf3eedb,0xe6e1d5,0xb58365]
const fade=[0x747e7d,0x666952,0x233d41,0x4d5656,0x455b62,0x7d817f,0x66544c]
const glassTints=[0xc0d9de,0x91b3c0,0x7f9e9a,0xc3cfce,0xe3e4de,0xadc2c0]
const pick=(arr,i)=>arr[i%arr.length]
const uv=(i,row,rows=3)=>[
  ((i%4)+.017)/4,((row%rows)+.017)/rows,((i%4)+.983)/4,((row%rows)+.983)/rows]
export function seaside(q,t,house,bo){
  const k=q.id,glazing=!house?k%5:2+k%3
  const brick=!bo&&!house&&k%5===1
  const board=house&&k%7===1
  const wall=brick?0xd4c0ac:pick(house?homes:bo?expo:flats,k%79)
  const trim=k%3===0?pick(fade,k*3+2):alloy
  Object.assign(t,{
    residential:true,house,glazing,wall,trim,board,brick,frame:pick(fade,k),
    tile:brick?A.lintel:board?A.oak:A.plaster,columns:house?2.846:3.26,
    balconies:!house,awning:pick(porches,k),rock:pick([0x777e81,0xa69a89,0xa49884],k*2),
    cover:house&&q.rise?0x5d686a:0x747574,roofTile:A.roof
  })
}
export function serviceDoor(f,u,y,width,h,color,seed){
  const w=min(width-.28,3.8),top=y+h-.214
  if(w<.6||h<1.6)return
  f.door(u,y,w,h)
  f.panel(u-w*.5-.026,y,w+.052,h-.196,ink,.04)
  f.panel(u-w*.5+.064,y+.079,w-.128,h-.395,color,.071,A.cast,[0,0,w/3,(h-.05)/3])
  const n=round(h/.325)
  for(let k=1;k<n;k++)f.panel(u-w*.5+.064,y+.07+k*(h-.391)/n,w-.128,.032,tint(color,.55),.087)
  f.lip(u,top+.036,w+.211,.104,.167,zinc,.042,true)
  f.box(u,y+h*.344,.44,.066,.059,0x4a4741,.121)
  if(seed%3===0&&w>2)f.panel(u-w*.378,top-h*.287,w*.756,.21,alloy,.084,A.frame,[.03,.22,.46,.34])
}

export function lobby(f,u,y,width,h,t,number,seed,home=false){
  const H=min(3.21,h-.22),door=min(1.127,width*.68)
  const frame=home?pick(porches,seed):seed%2===0?zinc:ink
  const l=u-width/2,r=u+width/2
  f.panel(l,y,width,H,ink,.04)
  f.lip(u,y+H+.017,width+.18,.115,home?.434:.985,t.trim,.046,true)
  f.panel(l+.071,y+.094,width-.142,H-.16,0xd5d9d3,.069,46,[.17,.142,.91,.928])
  const left=l+(width-door)*.29
  const center=left+.5*door,d=min(H-.12,2.38)
  f.door(center,y,door,d)
  f.panel(left-.033,y,door+.066,d+.074,frame,.089)
  if(home){
    f.panel(left+.026,y+.043,door-.052,d-.109,0xc9a379,.097,A.oak,[0,0,1.52,1])
    f.panel(left+.154,y+.67,door-.342,d-.868,ink,.108)
    f.panel(left+.183,y+.708,door-.407,d-.943,white,.112,A.curtain,uv(seed,1,4))
  }else{
    f.panel(left+.045,y+.113,door-.097,d-.225,0xdfdbd3,.103,46,[.263,.153,.666,.868])
    f.panel(l,y+d,width,.074,frame,.12)
    if(H>2.66)f.panel(center-.023,y+d,.047,H-d,frame,.127)
  }
  f.panel(left+.028,y+.041,door-.066,.146,alloy,.124)
  f.box(left+door-.155,y+1.09,.04,.528,.041,alloy,.178)
  for(const z of [.847,1.329])f.box(left+door-.155,y+z,.036,.035,.086,zinc,.142)
  f.lip(u,y+.041,width+.117,.088,.231,alloy,.049)
  if(width>1.39){
    const intercom=r-.124
    f.box(intercom,y+1.227,.153,.312,.046,ink,.141)
    for(const z of [1.16,1.22,1.28])f.panel(intercom-.044,y+z,.086,.029,alloy,.17)
    f.panel(intercom-.042,y+1.327,.082,.021,0xb1b977,.171)
  }
  if(number){
    const x=r-.175
    f.panel(x-.168,y+1.854,.336,.231,ink,.167)
    f.sign(x,y+1.869,.303,.2,number,'#e7e7df','#1e2836',.179)
  }
}
function garden(f,x,y,l,a,v,s){
  f.lip(x,y+.107,l,.189,.223,a,v-.24,true)
  f.panel(x-l/2,y+.178,l,.14,0x536939,v-.173)
  for(let j=0;j<4;j++){
    const u=x+l*(.233*j-.339),h=.131+(j+s)%3*.047
    f.panel(u-.074,y+.264,.15,h,[0x748e4d,0x516633,0x7b934c][(s+j)%3],v-.14-j*.013)
  }
}
export function loggia(b,f,x,y,width,d,s,t,lite=false){
  const l=x-width*.5,r=l+width,pale=s%5===3,bar=pale?0xe2ddd1:0x54636a
  const col=s%4===0?0xc1bbb1:0xe9e3d6
  // Project a real soffit and two returns with the glass recessed
  // between the fascia and the top rail. Avoid separate transparent draws.
  f.lip(x,y-.071,width,.137,d,col,.014,true)
  const chair=!lite&&s%7!==1&&s%11===0&&width>1.74
  b.balcony?.(f,chair?x+width/4:x,y-.071+.137/2,chair?width/2:width,d-.046,y+.958+.052,d-.006,.026)
  f.panel(l,y+.958,width,.052,bar,d-.006)
  f.panel(l+.014,y+.062,width-.028,.882,pick(glassTints,s),d-.046,'glass')
  const n=lite?2:max(2,round(width/1.1))
  for(let j=0;j<=n;j++)f.panel(l+.015+j*(width-.061)/n,y,.033,.966,bar,d-.026)
  for(const u of [l+.026,r-.026]){
    b.wall(f.pt(u,.088),f.pt(u,d-.035),y+.96,.053,bar)
    b.wall(f.pt(u,.079),f.pt(u,d-.044),y+.071,.866,pick(glassTints,s),'glass')
  }
  if(lite)return
  f.panel(l,y+.065,width,.036,bar,d-.012)
  if(s%7===1||s%11===5){
    const side=s%3===0?1:-1
    garden(f,x+side*width*.229,y+.882,min(.893,width*.46),t.awning,d+.123,s)
  }else if(chair){
    // Wooden balcony chair. A single sloping back and visible armrest
    // silhouettes read much more clearly through the tinted rail.
    f.lip(x-.271,y+.457,.533,.072,.46,oak,d*.242,true)
    f.panel(x-.508,y+.46,.49,.449,oak,d*.249)
    for(const u of [x-.491,x-.052]){
      f.panel(u-.019,y,.038,.472,ink,d*.571)
      b.wall(f.pt(u,d*.244),f.pt(u,d*.58),y+.673,.042,ink)
    }
  }
}

export function seaFloor(b,f,q,t,i,row,n,low,h,enamel,door){
  const g=f.w/n,home=t.house,k=q.id,jumbo=t.glazing>=3
  if(row===0&&low<.13){
    f.panel(0,low,f.w,min(.393,h*.15),t.rock,.063,A.dressed,[0,0,f.w/3,.22])
    if(k%2===1&&q.floors>2)f.panel(0,low+h-.133,f.w,.141,t.rock,.071)
  }
  const cover=home?k%4===3:k%4===0
  if(!home&&t.glazing===4&&row)f.panel(.03,low-.04,f.w-.06,.116,t.trim,.036)
  for(let j=0;j<n;j++){
    const u=(j+.5)*g,s=k+23*i+5*j
    if(!row&&low<.13&&(enamel?.doors.size?enamel.doors.has(j):j===door)){
      lobby(f,u,low,min(2.46,g*.851),h,t,enamel?.doors.get(j),s,home)
      continue
    }
    const last=row===q.floors-1
    const slab=row&&!home&&g>1.78&&(t.glazing===4?(j+i)%2===0:
      t.glazing===0?(j+i+row%2)%3===0:(j+i)%3===1||n<3&&s%2===1)
    const threshold=slab?.071:jumbo?.318:home?.568:.615
    const H=h-threshold-min(.51,h*.154)
    const W=min(g-.31,slab?g*.797:home?g*(s%3===0?.518:.794):g*(jumbo?.742:.582))
    const y=low+threshold,l=u-W/2
    const frame=home||t.glazing===3?t.frame:t.trim
    if(cover&&row&&j%3===1){
      f.panel(l-.116,low+.015,W+.23,h-.023,k%3===1?t.awning:oak,.051,A.oak,[0,0,W/2.87,1])
    }
    f.panel(l-.072,y-.071,W+.144,H+.14,tint(frame,.6),.072)
    f.panel(l,y,W,H,white,.081,home||k%2===0?A.curtain:A.frame,uv(s,j+row,home||k%2===0?4:3),.86)
    f.lip(u,y-.046,W+.203,.091,.149,t.trim,.042)
    if(W>1.531){
      f.panel(l+W*(s%2?.334:.59)-.027,y,.055,H,frame,.107)
      if(!jumbo)f.panel(l,y+.72*H,W,.051,frame,.119)
    }
    if(t.glazing===3||home&&j%2===1){
      f.lip(u,y+H+.05,W+.183,.106,.182,frame,.036,true)
      for(const side of [-1,1])f.panel(u+side*(W*.5+.027)-.039,y,.078,H,frame,.095)
    }
    if(slab)loggia(b,f,u,low+.008,min(g-.257,W+.47),1.252,s+17*row,t,row>3)
    else if(row&&s%6===2&&home){
      const w=W+.171
      f.panel(u-w/2,y+.481,w,.05,ink,.238)
      f.panel(u-w/2,y+.042,w,.417,0x9eaead,.209,'glass')
    }else if(!row&&low<.14&&s%3!==1&&home)garden(f,u,y-.24,min(1.492,W),t.awning,.332,s)
    if(last&&cover&&row&&s%4===3)f.awning(u,y+H+.105,W+.13,.492,.306,t.awning)
  }
  if(!row||home)for(const edge of [.069,f.w-.069]){
    f.panel(edge-.031,low,.062,h,home?t.trim:t.rock,.087)
  }
}

// The office blocks range from a glazed curtain with a silvery spandrel
// to masonry frames around pairs of tall punched windows. Reuse the same
// projection at profile range, leaving the fins and heads to nearby tiles.
export function officeFloor(b,f,q,t,i,row,n,low,h,enamel,door){
  const k=q.id,kind=t.motif,band=kind===0||kind===4
  const base=!row&&low<.13,lobbyAt=base?door:-1
  const g=f.w/n,rung=k%4===0?t.shell:t.trim,whiteStone=0xe7ded0
  if(!row){
    f.panel(0,low,f.w,.319,t.rock,.074,A.dressed,[0,0,f.w/3,.17])
    if(q.floors>1)f.lip(f.w*.5,low+h-.031,f.w,.163,.218,rung,.032,true)
    if(kind===3&&q.floors>2)f.panel(0,q.h-.516,f.w,.26,ink,.161)
  }
  if(band){
    const y=low+(base?.24:kind===4?.56:.178),height=low+h-y-.146
    f.panel(.033,y,f.w-.066,height,white,.061,A.curtain,[.012,((k+row)%4+.025)/4,n/4-.013,((k+row)%4+.961)/4],.85)
    if(kind===4){
      f.panel(.033,low+.046,f.w-.066,.354,t.shell,.041,A.cast,[0,0,f.w/4,.164])
      f.lip(f.w*.5,y-.027,f.w,.088,.128,whiteStone,.061)
    }else f.panel(0,low+h-.094,f.w,.088,rung,.075)
    for(let j=0;j<=n;j++){
      const u=.067+j*(f.w-.134)/n
      if(base&&j===lobbyAt+1)continue
      if(!row||kind===0&&j%3===0)f.box(u,low+.499*h,!row?.135:.097,h,.244,kind===0?alloy:rung,.103)
      else f.panel(u-.025,y,.05,height,ink,.077)
    }
  }
  const compact=q.floors>=12&&row>4
  for(let j=0;j<n;j++){
    const u=(j+.5)*g
    if(base&&(enamel?.doors.size?enamel.doors.has(j):j===lobbyAt)){
      lobby(f,u,low,min(2.42,g*.846),h,t,enamel?.doors.get(j),k+i+j)
      continue
    }
    if(band)continue
    const louver=kind===2,deep=kind===1&&row!==0
    const y=low+(row?louver?.378:.524:.299),height=low+h-y-(deep?.486:.271)
    const w=g*(row?(kind===3?.658:.771):.841),left=u-w/2
    const mask=uv(j+2*k,row+i,4)
    f.panel(left-.095,y-.082,w+.19,height+.17,ink,.044)
    f.panel(left,y,w,height,white,.059,A.curtain,mask,.87)
    f.panel(u-.026,y,.052,height,t.shell,.081)
    if(!row||deep)f.panel(left,y+height*.764,w,.049,alloy,.084)
    if(compact)continue
    if(louver&&row){
      const x=left-.097
      f.box(x,y+.5*height,.099,height+.19,.336,rung,.168,A.cast)
      f.panel(x+.047,y,.135,height,0x444642,.088)
    }
    if(deep||!row)f.lip(u,y-.061,w+.224,.13,.171,t.trim,.061)
    else f.panel(left-.106,y-.079,w+.21,.084,rung,.125)
    if(kind===3&&j%3===1&&row>0){
      const inset=min(.55,g-w-.102)
      f.panel(u+.5*w+.108,y,inset,height,rung,.051,A.cast,[0,0,.24,1])
    }
  }
}

