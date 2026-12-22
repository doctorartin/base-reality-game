import {postalTowers} from './post-towers.js'
import {localEntrance} from './entrances.js'
import * as T from 'three'
import {drawPostContext} from './post-walk.js'
import {authority} from './neptuni.js'

// Narrow rows follow both sloping street fronts. Break exactly at each
// corner, so a step in the postal building never fills the side forecourt.
export function buildingRows(ring,h){
  const rows=[],cuts=[...new Set(ring.map(p=>p[1]))].sort((a,b)=>a-b)
  for(let i=1;i<cuts.length;i++){
    const top=cuts[i-1],base=cuts[i],mid=(top+base)/2,edges=[]
    for(const [j,[x,z]] of ring.entries()){
      const [u,v]=ring[(j+1)%ring.length]
      if((z<mid)===(v<mid))continue
      edges.push(t=>x+(t-z)*(u-x)/(v-z))
    }
    edges.sort((a,b)=>a(mid)-b(mid))
    for(let j=0;j<edges.length;j+=2){
      const a=edges[j],b=edges[j+1]
      // Limit normal error to 19 cm even on near-horizontal sides.
      const run=Math.max(Math.abs(a(top)-a(base)),Math.abs(b(top)-b(base)))
      const n=Math.max(1,Math.ceil((base-top)*run/Math.hypot(run,base-top)/.38))
      const d=(base-top)/n
      for(let k=0;k<n;k++){
        const z=top+d*(k+.5),lo=a(z),hi=b(z)
        rows.push({x:(lo+hi)/2,z,w:hi-lo,d,h})
      }
    }
  }
  return rows
}

// Original artwork replaces legacy architecture. Public joins stay fixed.
export function renderNeptuni(build,palette,paint,{publicReturn=false}={}){
  const {geometry,policy}=authority
  const scene=new T.Group(),barriers=[],bins=new Map()
  scene.name='Neptunigatan street'
  scene.userData.streetLife={post:true,activity:build.activity??'busy'}
  const xyz=([x,z],y)=>[x,y,z]
  const tint=new T.Color()
  function face(key,p,color=0xffffff,uv=[[0,0],[1,0],[1,1],[0,1]]){
    if(!bins.has(key))bins.set(key,{positions:[],colors:[],uv:[]})
    const b=bins.get(key)
    tint.setHex(color)
    for(let k=2;k<p.length;k++)for(const j of [0,k-1,k]){
      b.positions.push(...p[j]);b.colors.push(tint.r,tint.g,tint.b);b.uv.push(...uv[j])
    }
  }
  if(build.art)scene.add(build.art)
  if(publicReturn)drawPostContext(face)
  for(const tri of geometry.publicSpace)face('pavement',tri.map(p=>xyz(p,-.005)),0xffffff,tri.map(([x,z])=>[(x+53.5)/4.8,(36.9-z)/4.8]))
  for(const tri of geometry.road)face('roadMap',tri.map(p=>xyz(p,.012)),0xffffff,tri.map(([x,z])=>[(x+53)/7.2,(z-13.69)/7.2]))
  for(const kind of ['curbs','paint'])for(const [[x,z],[u,v]] of geometry[kind]){
    const len=Math.hypot(u-x,v-z),r=(kind==='paint'?.05:.10)/len
    const a=(v-z)*r,b=(x-u)*r
    const ring=[[x+a,z+b],[x-a,z-b],[u-a,v-b],[u+a,v+b]]
    if(kind==='paint'){face('paint',ring.map(p=>xyz(p,.029)));continue}
    const uv=[[0,0],[0,.2/3],[len/3,.2/3],[len/3,0]]
    face('stone',ring.map(p=>xyz(p,.10)),0xffffff,uv)
    for(const [j,k] of [[1,2],[3,0]]){
      const f=ring[j],e=ring[k]
      face('stone',[xyz(f,-.01),xyz(f,.1),xyz(e,.1),xyz(e,-.01)],0xc5c5c5,uv)
    }
  }
  for(const [i,{facade:f}] of build.exteriors.entries()){
    const {ringXZ:ring,entryEdge}=policy.structures[i],h=f.height
    const metal={verdigris:0x477772,'dark-copper':0x364944,zinc:0x667476,graphite:0x36424a}[f.roof]
    const base={jade:0x365953,'sea-green':0x3b5858,russet:0xf9dfce,oxblood:0xd4a6a6}[f.finish]
    const core=i?[-139,-76]:[-140,-9]
    const ridge=([x,z])=>[core[0]+(x-core[0])*.70,h+(i?0:3.7),core[1]+(z-core[1])*.70]
    barriers.push(...buildingRows(ring,h))
    for(const [j,p] of ring.entries()){
      const q=ring[(j+1)%ring.length],dx=q[0]-p[0],dz=q[1]-p[1],length=Math.hypot(dx,dz)
      // Clockwise in XZ. Positive offset faces the street.
      const point=(s,y,d)=>[p[0]+(dx*s-dz*d)/length,y,p[1]+(dz*s+dx*d)/length]
      function panel(key,a,b,y,Y,d,color,uv){
        face(key,[point(a,y,d),point(b,y,d),point(b,Y,d),point(a,Y,d)],color,uv)
      }
      const bays=f.bays[j],pitch=length/bays,level=h/f.levels
      if(!build.art)panel(i?'trim':'brick',0,length,-.005,h,0,base,[[0,0],[length/3,0],[length/3,h/3],[0,h/3]])
      const lo=ridge(p),hi=ridge(q)
      if(!build.art)face('trim',[xyz(p,h),xyz(q,h),hi,lo],metal)
      if(!build.art)face('trim',[lo,hi,xyz(core,lo[1])],metal)
      if(build.art){
        if(!i&&j===2){
          const [x,,z]=point(9.5,0,.22)
          localEntrance(scene,'Posthuset · Klocktorn',x,z,-dz/length,dx/length,2.4,3.8,.38)
        }
        if(j===entryEdge){
          const [x,,z]=point((f.entryBay+.5)*pitch,0,.18)
          localEntrance(scene,policy.structures[i].name,x,z,-dz/length,dx/length,pitch*.68,level-.56,.38)
        }
        continue
      }
      if(i)for(let k=0;k<bays;k++){
        const u=(k+.06)*pitch
        const hue=[0x679961,0x4e8c75,0x9ab958,0x306252,0x477f67][(j*3+k)%5]
        panel('trim',u-.06,u+.06,.1,h,.14,hue)
        face('trim',[point(u,h/f.levels,.14),point(u,h,.14),point(u,h,.42),point(u,h/f.levels,.42)],hue)
      }
      for(let k=0;k<f.levels;k++){
        const bottom=k*level,top=bottom+level
        const ledge=i?.13:k===0?.45:.19
        panel('trim',.06,length-.06,top-ledge,top,.042,i?0x273737:0xc5aa87)
        if(!i)panel('trim',.06,length-.06,bottom,bottom+.25,.025,0x8b7970)
        for(let n=0;n<bays;n++){
          const door=k===0&&j===entryEdge&&n===f.entryBay
          const cx=(n+.5)*pitch,w=Math.min(pitch*(i?.437:door?.33:.276),i?2:1.33)
          const sill=bottom+(door?0:f.sill),head=top-ledge-(i?.08:.48)
          const frame=i?.045:.12
          const shade=(n+3*k+j*7)%5
          panel('trim',cx-w-frame,cx+w+frame,Math.max(0,sill-frame),head+frame,.05,i?0x273e40:0xcdb69b)
          panel('glass',cx-w,cx+w,sill,head,.083,door?0x5e6868:i?(f.finish==='jade'?0x8bd6af:0x9fe8da):[0xddddda,0xfdf6f0,0xb5c9cb,0xfbe7c6,0xcccccb][shade])
          if(i){
            panel('trim',cx-w,cx+w,sill,Math.min(head,sill+.16),.10,[0x8ca850,0x558865,0x487957,0x8ea264,0x42665c][shade])
          }else{
            panel('trim',cx-.045,cx+.045,sill,head,.10,0x483932)
            panel('trim',cx-w,cx+w,head-.52,head-.44,.10,0x483932)
            if(!door)panel('trim',cx-w-.15,cx+w+.15,sill-.10,sill,.12,0xbda38b)
          }
          if(door){
            const [x,,z]=point(cx,0,.18)
            localEntrance(scene,policy.structures[i].name,x,z,-dz/length,dx/length,w*2,head,.38)
            panel('trim',cx-.06,cx+.06,0,head,.12,0x1c2824)
            panel('trim',cx-w,cx+w,head-.27,head,.13,metal)
            panel('trim',cx+.12,cx+.18,.82,1.48,.14,0xdac59b)
          }
        }
      }
    }
    if(!i&&!build.art)postalTowers(scene,face,ring,h,metal)
  }
  for(const door of scene.userData.entrances||[])door.slope=door.label!=='Glasvasen'
  let count=0
  for(const [key,b] of bins){
    const geo=new T.BufferGeometry()
    for(const [attribute,values,dim] of [['position',b.positions,3],['color',b.colors,3],['uv',b.uv,2]])
      geo.setAttribute(attribute,new T.Float32BufferAttribute(values,dim))
    geo.computeVertexNormals()
    count+=b.positions.length/9
    const mat=key==='paint'?paint.clone():key==='glass'?palette.glass.clone():
      new T.MeshLambertMaterial({map:palette[key]?.isTexture?palette[key]:null})
    mat.side=T.DoubleSide;mat.vertexColors=true
    const mesh=new T.Mesh(geo,mat)
    mesh.name='street/'+key
    mesh.receiveShadow=true
    scene.add(mesh)
  }
  if(count>17000||barriers.length>240||bins.size>8)throw Error('placement')
  return {scene,barriers}
}
