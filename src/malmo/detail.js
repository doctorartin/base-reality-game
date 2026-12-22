import {from,tint,length,quad,loops} from '../stockholm/geometry.js'
import {A} from './materials.js'
const {cos,sin,PI,atan2,max,min,ceil}=Math
const white=0xffffff

// Local drawings run left to right with +v towards the pavement. Depth is
// independent of compass direction so the same profiles fit any OSM party wall.
export function elevation(b,start,end){
  const [x,z]=start
  const w=length(start,end),angle=atan2(z-end[1],end[0]-x)
  const c=cos(angle),s=sin(angle)
  const pt=(u,v=0)=>[x+c*u+s*v,z-s*u+c*v]
  const at=(u,y,v=0)=>[x+c*u+s*v,y,z-s*u+c*v]
  const door=(u,y,l,h,v=.09)=>b?.door?.(pt(u,v),angle,y,l,h)
  function panel(u,y,l,h,col,v=0,tile=-1,uv,shade=1){
    if(b.door&&y>=-.07&&y<.39&&l>=.76&&l<=2.28&&h>=1.83&&h<3.86&&v>=0&&v<.5)
      b.door(pt(u+l*.5,v),angle,y,l,h,'panel')
    b.wall(pt(u,v),pt(u+l,v),y,h,col,tile,uv,shade)
  }
  function box(u,y,l,h,d,col,v=0,tile=-1,scale=3,bottom=false){
    const p=pt(u,v)
    b.box(p[0],y,p[1],l,h,d,col,angle,tile,scale,bottom)
  }
  function sign(u,y,l,h,text,bg,fg,v=.16,style,size){
    const p=pt(u,v)
    return b.sign(p[0],y,p[1],l,h,angle,text,bg,fg,style,size)
  }
  function beam(u,y,a,k,width,col,v=.08){
    const du=a-u,dy=k-y,l=Math.hypot(du,dy)
    const a0=width*.5*dy/l,b0=width*.5*du/l
    b.face(at(u+a0,y-b0,v),at(a+a0,k-b0,v),at(a-a0,k+b0,v),at(u-a0,y+b0,v),col)
  }
  function line(u,y,v,a,k,d,r,col,n=5){b.link(at(u,y,v),at(a,k,d),r,col,n)}
  function lip(u,y,l,h,depth,col,v=.015,underside=false){
    const left=u-l*.5,right=u+l*.5,bottom=y-h*.5,top=y+h*.5
    panel(left,bottom,l,h,col,v+depth,-1,undefined,.8)
    b.face(at(left,top,v+depth),at(right,top,v+depth),at(right,top,v),at(left,top,v),col)
    if(underside)b.face(at(left,bottom,v),at(right,bottom,v),at(right,bottom,v+depth),at(left,bottom,v+depth),tint(col,.45))
    for(const side of [left,right])b.wall(pt(side,v),pt(side,v+depth),bottom,h,col)
  }
  function arch(u,foot,l,h,r,col,v=.02,tile=-1,n=14,uv=[0,0,1,1]){
    const center=foot+h-r
    const [u0,v0,u1,v1]=uv
    const tex=k=>u0+(u1-u0)*k
    // Broken into vertical strips so a shop or window's UVs don't fan.
    for(let i=0;i<n;i++){
      const phase=t=>PI*(1-t/n)
      const l0=.5+.5*cos(phase(i)),l1=.5+.5*cos(phase(i+1))
      const a=u+l*(l0-.5),d=u+l*(l1-.5)
      const y0=center+r*sin(phase(i)),y1=center+r*sin(phase(i+1))
      b.face(at(a,foot,v),at(d,foot,v),at(d,y1,v),at(a,y0,v),
        col,tile,[tex(l0),v0,tex(l1),v0+(v1-v0)*((y0+y1)*.5-foot)/h],.8)
    }
  }
  function voussoirs(u,y,rx,ry,crown,col,v=.09,n=15,tile=-1){
    for(let i=0;i<n;i++){
      const point=(a,d,depth)=>at(u+cos(a)*(rx+d),y+sin(a)*(ry+d),depth)
      const lower=i*PI/n,upper=(i+1)*PI/n-.002
      const color=tint(col,1-.08*(i%2))
      b.face(point(lower,0,v),point(lower,crown,v),point(upper,crown,v),point(upper,0,v),color,tile,[0,0,.1,.15])
      if(v>.075)b.face(point(lower,0,v),point(upper,0,v),point(upper,0,0),point(lower,0,0),tint(color,.66))
    }
  }
  function awning(u,y,l,depth,rise,col,style=0){
    const n=style?max(3,ceil(l/.29)):1
    for(let j=0;j<n;j++){
      const x=u-l*.5+j*l/n,X=x+l/n,c=j%2?0xeeddbb:col
      b.face(at(x,y,.04),at(X,y,.04),at(X,y-rise,depth),at(x,y-rise,depth),c)
      panel(x,y-rise-.15,l/n,.155,c,depth)
    }
    for(const side of [u-l*.5,u+l*.5]){
      b.face(at(side,y,.04),at(side,y-rise-.14,depth),at(side,y-rise,.04),null,tint(col,.72))
    }
  }
  return {at,pt,door,face:b?.face.bind(b),panel,box,lip,line,sign,angle,w,arch,beam,voussoirs,awning}
}

// Geometry for metal-clad domes, tapered turrets and lanterns. Each
// [elevation,radius] pair fixes a genuine change of profile.
export function lathe(b,x,z,profile,color,tile=-1,sides=24,stretch=1,angle=0,scale=3){
  for(let i=1;i<profile.length;i++){
    const [y,r]=profile[i-1],[Y,R,cl=color,tx=tile]=profile[i]
    const pt=(rad,h,t)=>{
      const [u,v]=from(x,z,angle,cos(t)*rad,sin(t)*rad*stretch)
      return [u,h,v]
    }
    for(let j=0;j<sides;j++){
      const a=j*2*PI/sides,q=(j+1)*2*PI/sides
      const uv=[0,0,Math.abs(a-q)*max(r,R)/scale,Math.hypot(Y-y,R-r)/scale]
      if(r===0)b.face(pt(r,y,q),pt(R,Y,a),pt(R,Y,q),null,cl,tx,uv)
      else b.face(pt(r,y,q),pt(r,y,a),pt(R,Y,a),R?pt(R,Y,q):null,cl,tx,uv,.9)
    }
  }
}
export function ridge(b,x,z,w,d,a,base,rise,color=0x9c5e43,endColor=0xd5c0a3,tile=A.pantile,hip=0){
  const pt=(u,v,h)=>{const [X,Z]=from(x,z,a,u,v);return [X,h,Z]}
  const p=w*.5, q=d*.5
  const top=k=>pt((p-hip)*k,0,base+rise)
  for(const s of [-1,1]){
    b.face(pt(-s*p,s*q,base),pt(s*p,s*q,base),top(s),top(-s),color,tile,
      [0,0,w/4.5,Math.hypot(rise,q)/5],.89)
    b.face(pt(s*p,s*q,base),pt(s*p,-s*q,base),top(s),null,hip?color:endColor,
      hip?tile:A.plaster,[0,0,d/4.5,rise/5])
  }
  b.rail(from(x,z,a,-p+hip),from(x,z,a,p-hip),base+rise,.16,.23,tint(color,.85),tile)
}
export function frustum(b,x,z,w,d,a,y,h,W,D,c,tile=A.roof){
  const r=quad(x,z,w,d,a),s=quad(x,z,W,D,a)
  const vec=([u,v],height)=>[u,height,v]
  loops(r,(v,u,i)=>b.face(vec(u,y),vec(v,y),vec(s[i],y+h),vec(s[(i+1)%4],y+h),c,tile,[0,0,length(u,v)/4,h/4]))
  b.surface([s],y+h,c,tile,4)
}

export function sphere(b,x,y,z,w,h,d,color,steps=6){
  const profile=[]
  for(let j=0;j<=steps;j++){
    const t=PI*(j/steps-.5)
    profile.push([y+h*sin(t),j===0||j===steps?0:w*cos(t)])
  }
  lathe(b,x,z,profile,color,-1,steps+2,d/w)
}
export function ellipse(b,x,y,z,rx,rz,a,col,tile=-1,n=28){
  const ring=Array.from({length:n},(_,i)=>from(x,z,a,rx*cos(i*2*PI/n),rz*sin(i*2*PI/n)))
  b.surface([ring],y,col,tile,4)
}
