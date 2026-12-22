import ground from './centralplan-ground.json' with {type:'json'}

export {ground as centralplanGround}

export function underRoofPaving(){
  const [[left,far],[right],,[,near]]=ground.infillXZ
  const strips=[]
  for(let z=far;z<near;z++){
    const y=at=>{
      const t=Math.max(0,Math.min(1,(near-at-1)/3))
      return -.01+.005*t*t*(3-2*t)
    }
    const xyz=[left,y(z+1),z+1,right,y(z+1),z+1,right,y(z),z,left,y(z+1),z+1,right,y(z),z,left,y(z),z]
    const uv=[]
    for(let i=0;i<xyz.length;i+=3)uv.push((xyz[i]-30.5)/4.8,(-3-xyz[i+2])/4.8)
    strips.push({kind:'pavement',xyz,uv})
  }
  return strips
}
// Four metres of authored transition inside the new parcel. At -47 the
// sections coincide with the verified legacy mesh; at -43 with frontage().
export function clipCentralplanTriangle(triangle) {
  const points=[]
  for(let i=0;i<3;i++){
    const a=triangle[i], b=triangle[(i+1)%3]
    if(a[2]<=-47)points.push(a)
    if((a[2]<-47&&b[2]>-47)||(a[2]>-47&&b[2]<-47)){
      const t=(-47-a[2])/(b[2]-a[2])
      points.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),-47])
    }
  }
  return points.slice(2).flatMap((p,i)=>[points[0],points[i+1],p]).flat()
}
export function centralplanStrips(){
  const strips=[]
  for(const [lo,hi,c,slope,a,b] of [[32,44,39.15,.022,37.6235,40.6241],[52,71.5,55.4,.028,53.9797,56.9809]]){
    for(let i=0;i<4;i++){
      function row(d){
        const t=Math.max(0,(d-1)/3),smooth=t*t*(3-2*t)
        const mix=(x,y)=>x+(y-x)*smooth
        const left=mix(c-2.27-slope*d,a),right=mix(c+2.27-slope*d,b)
        const outer=mix(.11,.19),inner=mix(.11,0)
        return {x:[lo,left-outer,left+inner,right-inner,right+outer,hi],left,right,y:mix(-.01,-.005),curb:mix(.0905,-.005),road:mix(.016,-.005),paint:mix(.029,-.004),z:-43-d}
      }
      const p=row(i),q=row(i+1)
      function strip(kind,l,r,L,R,h,H,h2=h,H2=H){
        const xyz=[l,h,p.z,r,h2,p.z,R,H2,q.z,l,h,p.z,R,H2,q.z,L,H,q.z]
        const uv=[]
        for(let j=0;j<xyz.length;j+=3){
          const x=xyz[j],z=xyz[j+2],edge=z===p.z?p:q
          if(kind==='pavement')uv.push((x-30.5)/4.8,(-3-z)/4.8)
          else if(kind==='roadMap')uv.push((z+43)*Math.hypot(1,slope)/7.2,(x-edge.left)/7.2)
          else uv.push((z+43)/(kind==='paint'?1:3),j===0||j===9||j===15?0:1)
        }
        strips.push({kind,xyz,uv})
      }
      const bands=[['pavement','y'],['granite','curb'],['roadMap','road'],['granite','curb'],['pavement','y']]
      bands.forEach(([kind,h],j)=>strip(kind,p.x[j],p.x[j+1],q.x[j],q.x[j+1],p[h],q[h]))
      for(const [j,h,h2] of [[1,'y','curb'],[2,'curb','road'],[3,'road','curb'],[4,'curb','y']])
        strip('granite',p.x[j],p.x[j],q.x[j],q.x[j],p[h],q[h],p[h2],q[h2])
      for(const side of [-1,1]){
        const pX=side===-1?p.left+.2:p.right-.2,qX=side===-1?q.left+.2:q.right-.2
        const w=i===3?0:.044
        strip('paint',pX-.044,pX+.044,qX-w,qX+w,p.paint,q.paint)
      }
    }
  }
  return strips
}
