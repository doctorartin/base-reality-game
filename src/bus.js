import { CylinderGeometry, PlaneGeometry } from 'three'
import { play } from './play-options.js'

// Illustrative low-floor bus along the existing west platform tangent.
// No operator marks, destination or assumption of a current service.
export function stationBus(g,wall,{group,box,mesh,age,texture}) {
  const z = -14, x = 39.15 + .022*(z+43)
  const b = group(g,x,.016,z,Math.atan(.022))
  if(play.stationDetail)return articulated(b,wall,x,z,{box,mesh,group,texture})
  const green = 0x31854a, trim = 0x18262b, glass = 0x374d55, metal = 0x96a5a2
  box(b,green,0,1.56,0,2.45,2.62,11.46)
  box(b,trim,0,1.94,0,2.48,1.53,11.52)
  box(b,green,0,2.78,0,2.5,.19,11.54)
  box(b,metal,0,2.94,-.4,2.22,.17,7.8)
  box(b,trim,0,.29,0,2.48,.13,11.49)
  const rim = new CylinderGeometry(1,1,1,16).rotateZ(Math.PI/2)
  for(const s of [-1,1]){
    box(b,glass,0,1.77,5.775*s,2.27,1.27,.04)
    box(b,trim,0,.62,5.75*s,1.24,.36,.05)
    box(b,0xeae0c3,0,.59,5.79*s,.51,.13,.04)
    for (const side of [-1,1])
      box(b,s>0?0xffefd8:0xb83927,side*.93,.68,5.76*s,.38,.19,.06)
    box(b,trim,1.31*s,2.47,5.25,.22,.095,.1)
    box(b,trim,1.41*s,2.28,5.25,.11,.36,.18)
    for(let i=0;i<8;i++){
      const u = -4.97+1.42*i
      if(s===1 && [1,4,7].includes(i)){
        box(b,trim,1.245,1.44,u,.05,2.34,1.42)
        for(const d of [-1,1])box(b,glass,1.28,1.43,u+d*.34,.03,2.06,.565)
      }else box(b,glass,1.245*s,1.91,u,.035,1.23,1.33)
    }
    for(const axle of [-3.18,3.19]){
      mesh(b,rim,trim,1.17*s,.49,axle,.25,.5,.5)
      mesh(b,rim,metal,1.31*s,.49,axle,.045,.294,.294)
      mesh(b,rim,trim,1.34*s,.49,axle,.03,.138,.138)
    }
  }
  wall(x,z,2.89,11.7,3.08)
  age.contact(x,z,2.46,10.98,.91)
}

// Original drawing. Longitudinal coordinate runs from nose to tail in
// decimetre-scale panels. Both flanks share a material and a mip chain.
function livery(texture){
  return texture(2048,640,c=>{
    c.scale(2048/1740,320/264)
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
    const dark='#101920'
    for(const doors of [true,false]){
      rect(0,0,1740,264,'#60bd17')
      rect(0,0,1740,8,'#9adb34')
      rect(0,15,1740,155,dark)
      for(let i=0;i<15;i++){
        const x=i*116
        const sky=c.createLinearGradient(x,30,x+36,160)
        sky.addColorStop(0,'#18232c');sky.addColorStop(.4,'#39505b')
        sky.addColorStop(.74,'#243238');sky.addColorStop(1,'#131d23')
        rect(x+3,23,110,137,sky)
        rect(x+4,24,108,2,'#597078')
        rect(x+4,46,108,4,dark)
        for(let k=0;k<3;k++)rect(x+11+36*k,124-k%2*8,27,37,'#0d1a2166')
        rect(x+41,52,3,85,'#d8c18a41')
        rect(x+1,174,1.4,81,'#1e490d88')
        rect(x+87,243,12,4,'#edbe4e')
      }
      // Two offset rows of opposed chevrons under the window band.
      for(const side of [1,-1])for(let i=-1;i<36;i++){
        c.save();c.translate(i*51+(side+1)*13,side===1?192:231);c.scale(side,1)
        c.fillStyle=i%4===0?'#87d326':'#4da914'
        c.beginPath()
        for(const [x,y] of [[-21,-18],[4,-18],[24,0],[4,18],[-21,18],[-1,0]])c.lineTo(x,y)
        c.fill();c.restore()
      }
      rect(0,254,1740,10,'#294132')
      for(const axle of [269,829,1438]){
        c.beginPath();c.arc(axle,244,57,Math.PI,2*Math.PI);c.fillStyle=dark;c.fill()
        rect(axle-57,243,114,21,dark)
      }
      for(let j=0;j<14;j++)rect(1562,179+4*j,147,2,'#234938')
      if(doors)for(const x of [18,522,1110,1512]){
        rect(x,12,135,252,dark)
        for(const i of [x+7,x+70]){
          rect(i,29,57,216,'#304348');rect(i,71,57,172,'#203338')
          rect(i+7,91,3,137,'#c8ab50');rect(i+13,32,4,205,'#62757888')
          rect(i,247,57,4,'#949d99')
        }
        rect(x+138,117,18,18,'#197eb7')
        c.strokeStyle='white';c.lineWidth=1.6
        c.beginPath();c.arc(x+145,129,4,0,5);c.stroke()
        c.beginPath();c.arc(x+145,120,1.8,0,7);c.fillStyle='white';c.fill()
        c.beginPath();c.moveTo(x+145,122);c.lineTo(x+146,127);c.lineTo(x+151,127);c.lineTo(x+153,132);c.stroke()
      }
      c.translate(0,264)
    }
  })
}

function articulated(b,wall,x,z,{box,mesh,group,texture}){
  const paint=livery(texture)
  paint.name='Bus flanks'
  const green=0x60be1a,black=0x121b20,alloy=0xa1aeaf
  for(const [start,end] of [[0,9.65],[10.7,17.4]]){
    const mid=8.7-(start+end)/2,len=end-start
    box(b,green,0,1.62,mid,2.44,2.64,len)
    box(b,green,0,2.98,mid,2.49,.12,len)
    box(b,0x96ac8b,0,3.11,mid,2,.14,len*.69)
    box(b,black,0,.31,mid,2.42,.14,len)
    for(const s of [-1,1]){
      const panel=new PlaneGeometry(len,2.64)
      const uv=panel.attributes.uv
      for(let i=0;i<4;i++){
        const u=s===1?uv.getX(i):1-uv.getX(i)
        uv.setXY(i,(start+u*len)/17.4,(s===1?.5:0)+.003+uv.getY(i)*.494)
      }
      mesh(b,panel,paint,s*1.227,1.62,mid).rotation.y=s*Math.PI/2
    }
  }
  box(b,0x495152,0,1.65,-1.475,2.24,2.55,1.08)
  for(let i=0;i<13;i++)box(b,alloy,0,1.65,-.99-i*.081,2.37,2.62,.048)
  const disc=new CylinderGeometry(1,1,1,20).rotateZ(Math.PI/2)
  for(const side of [-1,1]){
    box(b,black,0,1.94,side*8.71,2.39,1.87,.036)
    box(b,0x344952,0,1.76,side*8.74,2.25,1.32,.03)
    box(b,black,0,.38,side*8.71,2.43,.135,.055)
    box(b,black,0,.63,side*8.73,1.19,.23,.04)
    for(const s of [-1,1]){
      box(b,black,s*.96,.75,side*8.73,.44,.29,.05)
      box(b,side>0?0xfaf4d8:0xe1361b,s*.96,.77,side*8.77,.35,.125,.045)
      box(b,0xeeb350,s*1.11,.66,side*8.77,.073,.075,.04)
    }
    box(b,black,side*1.33,2.56,8.43,.31,.07,.08)
    box(b,black,side*1.46,2.38,8.43,.11,.37,.19)
    for(const axle of [6.01,.41,-5.68]){
      mesh(b,disc,0x171a1e,side*1.18,.502,axle,.24,.50,.50)
      mesh(b,disc,alloy,side*1.306,.502,axle,.033,.298,.298)
      mesh(b,disc,0x445057,side*1.33,.502,axle,.026,.178,.178)
      mesh(b,disc,alloy,side*1.35,.502,axle,.025,.09,.09)
    }
  }
  // Preserve the authored local +Z livery and axle locations. The rear
  // section pivots inside the bellows, which bend half the trailer angle.
  const front=group(b),tail=group(b,0,0,-1.475),joint=group(b,0,0,-1.475)
  for(const part of [...b.children]){
    if(!part.isMesh)continue
    const section=part.position.z<-2.01?tail:part.position.z<-.94?joint:front
    section.add(part)
    part.position.z-=section.position.z
  }
  // Ten short proxies follow both bodies instead of fencing off the
  // empty corners of a single, rotating 17.6 m bounding rectangle.
  const spans=Array.from({length:10},()=>wall(x,z,2.7,1.8,3.19))
  b.name='Station bus'
  b.userData.vehicle={bus:true,proxy:spans[0],spans,front,tail,joint}
}
