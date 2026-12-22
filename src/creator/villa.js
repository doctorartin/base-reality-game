// A small set of first-party residential construction details. Dimensions
// follow the supplied footprints. Roof shapes, openings and paint are estimates.
import * as T from 'three'
import {A} from '../malmo/materials.js'
import {from,loops,bounds,length,tint} from '../stockholm/geometry.js'
import {random} from '../stockholm/surfaces.js'
import {perennial} from '../malmo/herbarium.js'
const {abs,min,max,hypot,cos,sin,floor,atan2,PI}=Math
const finishes={
  lime:[0xe9e5db,A.plaster,0x4b625e,0x485145],
  brick:[0xf9eee1,A.bond,0xeee7d8,0x3e554c],
  ochre:[0xecc591,A.brick,0x544b40,0x4d5f66],
  timber:[0xbc5941,A.plaster,0xf1ebdc,0x484d43]
}
const skins={clay:[0xfff1e3,A.pantile],slate:[0x646567,A.roof],zinc:[0x7f8586,A.roof]}
function clip(poly,F,cut){
  const out=[]
  loops(poly,(a,b)=>{
    const u=F(a)-cut,v=F(b)-cut
    if(u>=0)out.push(a)
    if((u<0&&v>0)||(u>0&&v<0))out.push(a.map((x,i)=>x+(b[i]-x)*u/(u-v)))
  })
  return out
}
function onto(points,ax){
  const [x,z]=ax
  return points.map(([u,v])=>[x*u+z*v,-z*u+x*v])
}
function roofFrame(ring,top){
  let edge=0,axis
  loops(ring,(p,q)=>{
    const len=length(p,q)
    if(len>edge){edge=len;axis=[(q[0]-p[0])/len,(q[1]-p[1])/len]}
  })
  const [[x,z]]=[axis],r=onto(ring,axis),[l,t,right,b]=bounds(r),mid=(b+t)/2
  const rise=min(3.45,(b-t)*.245),slope=rise/((b-t)*.5)
  const at=([u,v])=>top+max(0,rise-abs(v-mid)*slope)
  const xyz=p=>[x*p[0]-z*p[1],at(p),z*p[0]+x*p[1]]
  return {r,xyz,l,t,right,b,mid,rise,slope,angle:atan2(-z,x)}
}
// Split each triangulated footprint at its real ridge. No AABB roof
// bridging a courtyard, a recess or an L-shaped wing.
function roof(batch,ring,top,wall,kind,index,near){
  if(kind==='flat'){
    batch.surface([ring],top,0x8b8b84,A.roof,4)
    loops(ring,([x,z],[u,v])=>batch.box((x+u)/2,top+.065,(z+v)/2,hypot(x-u,z-v),.18,.22,0x777571,atan2(z-v,u-x),A.oxidized,3))
    return
  }
  const {r,xyz,l,t,right,b,mid,slope,angle}=roofFrame(ring,top)
  const [pigment,tile]=skins[kind]
  const faces=T.ShapeUtils.triangulateShape(r.map(q=>new T.Vector2(...q)),[])
  const buf=batch.buffer(tile),tint=new T.Color(pigment)
  const section=(poly,half)=>{
    const part=clip(poly,p=>half*(p[1]-mid),0)
    if(part.length<3)return
    const start=buf.p.length/3
    for(const p of part)buf.vertex(...xyz(p),tint,tile,p[0]/(kind==='clay'?3.25:4.8),-abs(p[1]-mid)*hypot(1,slope)/3.62)
    for(let j=2;j<part.length;j++)buf.idx.push(start,start+j,start+j-1)
  }
  for(const f of faces){
    const p=f.map(i=>r[i])
    section(p,1);section(p,-1)
  }
  const ridge=[]
  loops(r,(a,c)=>{
    const span=(u,v)=>{
      const A=xyz(u),B=xyz(v),d=length(u,v)
      if(d<.001)return
      if(A[1]>top+.001||B[1]>top+.001){
        batch.face([A[0],top,A[2]],[B[0],top,B[2]],B,A,wall[0],wall[1],[0,0,d/3,(max(A[1],B[1])-top)/3],.79)
      }
      if(!near)return
      const n=[(A[2]-B[2])/d,(B[0]-A[0])/d],trim=wall[2]
      const outer=([x,y,z],dy=0)=>[x+n[0]*.18,y+dy,z+n[1]*.18]
      const O=outer(A),P=outer(B)
      batch.face(O,P,B,A,pigment,tile,[0,0,d/3,.05])
      batch.face(outer(A,-.145),outer(B,-.145),P,O,trim)
      if(abs(A[1]-B[1])<.26){
        batch.link(outer(A,-.097),outer(B,-.097),.063,0x454748,6)
        const [x,y,z]=outer(A,-.09)
        const X=A[0]+n[0]*.07,Z=A[2]+n[1]*.07
        batch.link([x,y,z],[X,y-.25,Z],.045,0x4b5153,6)
        batch.post(X,.18,Z,y-.41,.044,0x595859,6)
        batch.link([X,.2,Z],[x,.104,z],.043,0x484c4d,6)
      }
    }
    if((a[1]<mid)!==(c[1]<mid)){
      const f=(mid-a[1])/(c[1]-a[1]),q=[a[0]+(c[0]-a[0])*f,mid]
      ridge.push(q);span(a,q);span(q,c)
    }else span(a,c)
  })
  if(!near)return
  ridge.sort((a,c)=>a[0]-c[0])
  for(let i=0;i+1<ridge.length;i+=2){
    const a=ridge[i],c=ridge[i+1]
    if(c[0]-a[0]<.02)continue
    batch.link(xyz(a),xyz(c),.092,kind==='clay'?0xa95f40:0x343637,6)
    if(i||c[0]-a[0]<4.8||b-t<4)continue
    const [x,y,z]=xyz([a[0]+(c[0]-a[0])*(index%2?.31:.68),mid])
    batch.box(x,y+.32,z,.61,1.42,.78,0xccc2b2,angle,A.bond,2.8)
    batch.box(x,y+1.04,z,.74,.105,.86,0x535254,angle,A.oxidized)
    for(const k of [-.14,.14]){
      const [X,Z]=from(x,z,angle,k)
      batch.post(X,y+1.07,Z,.24,.105,0x3c3a39,8)
    }
  }
}
function approach(lanes,x,z){
  let best,dist=Infinity
  for(const [a,b,u,v,w] of lanes){
    const t=min(1,max(0,((x-a)*(u-a)+(z-b)*(v-b))/((u-a)**2+(v-b)**2)))
    const dx=a+(u-a)*t-x,dz=b+(v-b)*t-z,d=hypot(dx,dz)
    if(d<dist){best={dist:d,x:dx/d,z:dz/d,width:w};dist=d}
  }
  return best
}
export function villa(batch,home,ordinal,lanes,near=true){
  let ring=home.ring,orientation=0
  loops(ring,([x,z],[u,v])=>{orientation+=x*v-z*u})
  if(orientation>0)ring=[...ring].reverse()
  const wall=finishes[home.wall],paint=wall[0],frame=wall[2]
  const rng=random(2637+ordinal*449)
  const levels=home.levels||1,top=home.height||2.93+.16*(ordinal%4)+(levels-1)*3
  let main=-1,score=Infinity
  const faces=[]
  loops(ring,([x,z],[u,v],i)=>{
    const w=hypot(u-x,v-z),angle=atan2(z-v,u-x)
    const X=(x+u)/2,Z=(z+v)/2,road=approach(lanes,X,Z)||(home.backdrop&&{dist:1,x:-X/max(1,hypot(X,Z)),z:-Z/max(1,hypot(X,Z))})
    if(!road||!w)return
    const align=sin(angle)*road.x+cos(angle)*road.z
    const d=road.dist+6*(1-align)-.096*w
    if(align>.32&&w>=3.1&&d<score){main=i;score=d}
    faces.push({i,w,angle,X,Z,road,align})
  })
  for(const {i,w,angle,X,Z,road,align} of faces){
    const facade=i===main,palette=home.wall==='timber'?A.plaster:wall[1]
    const point=(s,d=0)=>from(X,Z,angle,s,d)
    const face=(s,y,d,width,h,c,tile=-1,uv,shade)=>{
      const [x,z]=point(s,d)
      batch.panel(x,y,z,width,h,angle,c,tile,uv,shade)
    }
    const block=(s,y,d,width,h,depth,c,tile=-1,repeats=2)=>{
      const [x,z]=point(s,d)
      batch.box(x,y,z,width,h,depth,c,angle,tile,repeats)
    }
    face(0,-.03,0,w,.38,0xa49e93,A.concrete,[0,0,w/2,.21],.59)
    face(0,.33,0,w,top-.33,paint,palette,[0,0,w/3.5,(top-.33)/2.8],.81)
    if(near!==true){
      // No interactive doors or entrances in the street beyond a claim.
      const mid=near==='frontage',count=min(mid?6:4,floor(w/2.84))
      if(mid)face(0,top-.22,.025,w,.22,frame)
      if(home.backdrop&&levels>1){
        if(levels>4||!mid)face(0,2.9,.018,w,top-3.12,0xdbd8d4,A.office,[0,0,w/8,(top-2.9)/9])
        else if(align>-.3)for(let level=1;level<levels;level++)for(let j=0;j<count;j++){
          const u=(j+ordinal)%4/4,v=(ordinal+level)%3/3
          face(((j+.5)/count-.5)*w,(level+.26)*top/levels,.036,1.46,1.44,0xc0ccd6,A.frame,[u+.004,v+.006,u+.247,v+.328])
        }
      }
      if(align>-.15)for(let j=0;j<count;j++){
        const d=((j+.5)/count-.5)*w
        const u=floor(rng()*4)/4,v=floor(rng()*3)/3
        if(mid&&facade&&j===floor(count*(ordinal%2?.35:.65))){
          face(d,.12,.051,1.32,2.32,wall[3])
          face(d,1.32,.074,.72,.88,0xacbbc0,A.frame,[.004,.003,.245,.332])
          block(d,.083,.31,1.59,.16,.71,0xbab4ac,A.dressed)
          block(d,2.55,.29,1.66,.143,.62,0x303638,A.oxidized)
          continue
        }
        const width=(ordinal+j)%3?1.62:2.08
        if(mid)face(d,.825,.024,width+.18,1.67,frame)
        face(d,.92,.042,width,1.45,0xc2ced4,ordinal%2?A.frame:A.sash,[u+.004,v+.006,u+.247,v+.328])
        if(mid&&facade)block(d,.869,.074,width+.29,.085,.18,0xc8c6bc,A.dressed)
      }
      continue
    }
    if(home.wall==='timber'){
      for(let v=-w/2+.075;v<w/2;v+=.195)face(v,.37,.009,.016,top-.37,0x7d372b)
    }
    face(0,top-.28,.012,w,.28,paint,palette,[0,.91,w/3.5,1],1.4)
    block(0,top-.14,.096,w,.088,.16,0x484441)
    block(0,.337,.013,w,.04,.052,0x888276)
    if(w<1.72)continue
    const count=min(7,max(1,floor(w/(facade?2.68:3.31)))),step=w/count
    const gate=facade?(ordinal%2?floor(count*.7):floor(count*.3)):-1
    const light=home.wall!=='lime'&&home.wall!=='ochre'
    const trim=light?0xe4dfd6:0x4e5354
    const corner=ordinal%2?0xe3e1df:0x8e8e81
    for(const side of [-1,1])block(side*(w*.5-.055),top/2+.15,.028,.115,top-.31,.086,corner,palette,2)
    // Upper storeys reuse the same atlas and batch as the entrance floor.
    for(let level=1;level<levels;level++){
      const y=.86+level*3,lighted=align>-.22
      if(lighted)block(0,y-.81,.038,w,.097,.095,frame,A.dressed)
      for(let j=0;j<count;j++){
        const d=(j+.5-count*.5)*step,width=min(step-.49,ordinal%2?1.44:1.71)
        const u=((j+i*2+level+ordinal)%4)/4,v=((level+j+ordinal)%3)/3
        face(d,y-.062,.023,width+.15,1.68,trim)
        face(d,y,.046,width,1.54,0xe1ebed,light?A.sash:A.frame,[u+.004,v+.006,u+.247,v+.328],.82)
        if(lighted){
          block(d,y-.031,.088,width+.24,.08,.211,0xc0bdb2,A.dressed)
          block(d,y+1.583,.071,width+.19,.068,.116,frame)
        }
      }
    }
    for(let j=0;j<count;j++){
      const d=(j+.5-count*.5)*step,door=gate===j
      const width=door?1.18:min(step-.49,(j+ordinal)%3===0?2.24:1.68)
      const bottom=door?.18:.84+(i%3)*.075,cap=door?2.45:2.39
      const height=cap-bottom
      const details=align>-.22&&near
      face(d,bottom-.07,.022,width+.19,height+.17,0x343535)
      if(door){
        face(d,bottom,.044,width,height,wall[3],-1)
        const tint=ordinal%2?0xb3ad96:0xb1c1c1
        face(d,1.26,.065,width*.52,.9,tint,A.frame,[.004,.003,.245,.332])
        block(d+.401,1.18,.101,.045,.315,.084,0xb4afa4)
        block(d,.165,.39,width+.4,.276,.78,0xbcb8ab,A.dressed)
        block(d,.081,.96,width+.6,.11,.38,0xadaca5,A.dressed)
        block(d,cap+.19,.414,width+.64,.098,1.01,0x414344,A.oxidized)
        block(d,cap+.1,.43,width+.56,.077,.91,0xc6beae,A.plaster)
        for(const k of [-.76,.76])block(d+k,2.24,.17,.09,.57,.25,trim)
        const [x,z]=point(d,.1),ext=approach(lanes,x,z)
        const len=max(0,min(17,ext.dist-ext.width/2-.59))
        if(len>0){
          batch.strip([x,z],[x+ext.x*len,z+ext.z*len],.012,1.7,0xe7e4d7,A.pavement,2.54)
          const [u,v]=point(d+1.05,.57)
          perennial(batch,u,v,angle,.96,.62,.54,ordinal%4,false,.018,ordinal)
        }
        block(d-.85,1.73,.107,.22,.28,.16,0x45474b)
        block(d-.85,1.75,.19,.134,.12,.019,0xf6e5bb)
      }else{
        const u=floor(rng()*4)/4,v=floor(rng()*3)/3
        face(d,bottom,.04,width,height,0xe3edf1,light?A.sash:A.frame,[u+.004,v+.006,u+.247,v+.328],.8)
        if(details){
          block(d,bottom-.043,.093,width+.24,.067,.215,0xd2ccbd,A.dressed)
          block(d,cap+.047,.084,width+.19,.078,.172,frame)
          if(width>1.99)block(d,bottom+height*.5,.053,.048,height,.041,trim)
          if((ordinal+i+j)%5===1)block(d,cap-.06,.158,width+.18,.114,.27,0x5f746b,A.cast)
        }
      }
      if(details||door)for(const s of [-1,1])block(d+s*(width/2+.034),bottom+height*.5,.083,.079,height+.14,.176,trim)
    }
  }
  roof(batch,ring,top,wall,home.roof,ordinal,near===true)
}
