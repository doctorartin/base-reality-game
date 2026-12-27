import {Batch,from,quad,length,lineMap,bounds,loops,tint} from './geometry.js'
import {M,random} from './surfaces.js'
import {cut,along,inside} from './streets.js'
const {abs,PI,atan2,round,min,max,hypot,floor,ceil}=Math
const white=0xffffff, iron=0x323839,slate=0x494e4e
// Cut open the quays, not just blue planes on top of the pavement. Rail,
// road and footbridge polygons have already been removed from the water.
export function paving(parent,mats,data){
  const b=new Batch(mats)
  b.surface([quad(-70,24,220,192),cut],-.025,0xfdfbf5,M.pavement,5.6,4.2)
  for(const p of data.ground)b.surface(p,-.025,0xfdfbf5,M.pavement,5.6,4.2)
  b.finish(parent,'Paving',false)
  const banks=new Map()
  function coast(x,z){
    const key=floor((x+180)/360)+floor((z+180)/360)*40
    if(!banks.has(key))banks.set(key,new Batch(mats))
    return banks.get(key)
  }
  for(const p of data.water){
    b.surface(p,-1.62,white,M.water,8,7)
    for(const ring of p)loops(ring,(a,c)=>{
      const b=coast(...a)
      b.wall(a,c,-1.9,1.9,0x635e58,M.brick,[0,0,length(a,c)/4,1],.38)
      if(length(a,c)>.58)b.rail(a,c,.065,.185,.63,0xe3dbcd,M.granite)
    })
  }
  for(const p of data.gardens)coast(...p[0][0]).surface(p,-.005,0xe6eac5,M.lawn,7)
  for(const p of data.gravel)coast(...p[0][0]).surface(p,-.007,0xdedacc,M.gravel,4)
  b.finish(parent,'Water',false)
  for(const quay of banks.values())quay.finish(parent,'Quays and parks',false,true,275)
  // Area unions provide clean junctions without thousands of coplanar
  // asphalt crossings. The centre lines are retained for tram placement.
  for(const p of data.roads)b.surface(p,.006,white,M.road,5)
  b.finish(parent,'Roads',false)
  // Cull narrow pavement markings by neighbourhood. Avoid spending vertex
  // work on 2 km of track and street paint behind the player and buildings.
  const strokes=new Map()
  function region(u,v){
    const key=floor((u+150)/300)+floor((v+150)/300)*100
    if(!strokes.has(key))strokes.set(key,new Batch(mats))
    return strokes.get(key)
  }
  for(const p of data.roads)for(const r of p)loops(r,(a,c)=>{
    if(length(a,c)>.38)region(...a).strip(a,c,.014,.219,0xc0bcb6,M.granite)
  })
  for(const [w,one,p] of data.lines){
    if(w<6.45)continue
    lineMap(p,(a,c)=>{
      const L=length(a,c)
      if(L<19)return
      const angle=-atan2(c[1]-a[1],c[0]-a[0])
      for(let d=5.5;d<L-4;d+=6.1){
        const [u,v]=from(...a,angle,d)
        region(u,v).flat(u,.022,v,2.52,.113,angle,0xd3cfc6)
      }
    })
  }
  for(const [tram,p] of data.rails){
    lineMap(p,(a,c)=>{
      const L=length(a,c)
      if(L<.01)return
      const angle=-atan2(c[1]-a[1],c[0]-a[0])
      const b=region((a[0]+c[0])/2,(a[1]+c[1])/2)
      for(const s of [-1,1]){
        const A=from(...a,angle,0,.7175*s),B=from(...c,angle,0,.7175*s)
        b.strip(A,B,.032,.222,0x292c30)
        b.strip(A,B,.043,.074,0xb5b7b3)
      }
      if(!tram&&L>1.3&&Math.abs(a[1])<475&&Math.abs(a[0])<655){
        for(let d=0;d<L;d+=1.02){
          const [u,v]=from(...a,angle,d)
          b.flat(u,.004,v,.21,2.66,angle,0x574e44)
        }
      }
    })
  }
  for(const batch of strokes.values())batch.finish(parent,'Tram rails, kerbs, road paint',false,true,138)
  // Mark the busy pedestrian connections. Crossing bars lie on top of paint
  // but below the tram grooves on Klarabergsgatan.
  for(const [x,z,w,d,a] of [[-125.4,-29,9,9,0],[-45.4,-30,4,7,0],[-31,-1,4,10,-1.11],[10.78,24.57,5,7,0],[35.8,-73,5,25,1.7],[112.2,54.1,5,18,-.34],[271,110,5,24,-.34],[-387.1,62,7,15,1.5],[-31,-102,6,8,0],[-126.7,-103,5,9,0],[-126,139,7,7,0],[-213,-29,7,11,0],[-243,-26,5,10,0]]){
    for(let i=.43;i<d;i+=.92){
      const [u,v]=from(x,z,a,0,i-d/2)
      b.flat(u,.027,v,w,.46,a,0xf0ebe0)
    }
  }
  // The broad granite band around the pedestrian spine on Drottninggatan.
  for(const sign of [-1,1]){
    for(const [a,c] of [[[-127,-251],[-125,-39]],[[-124.5,-18],[-121.5,124]],[[-121,130],[-117.5,375]]]){
      const A=[a[0]+2.52*sign,a[1]],B=[c[0]+2.52*sign,c[1]]
      b.strip(A,B,-.009,.72,0x827f7b,M.stone)
    }
  }
  b.finish(parent,'Crossings',false)
}
const custom=new Set([4137,4248,4123,4295,4247,4121,3655,3656,3657,3654,4359,4428,4429,5222,4257,3640,3534,4306,3887,4301,4252,1631,1632,1633,4345,3635,3636,3637,3638,1269,3679,3865,3861,3862,4344,4346,4347,
  2626,4540,3867,3870,186,342,3620,4546,5013,5014,5015,5016,5226,1100,132,134,135,136,1473,1478,1562,301,1099,6337,18])
const hems=[0x963e33,0x235340,0x333e48,0xc8ae83,0x763a36,0x153b4c]
const ochres=[0xe99d60,0xe19a5e,0xd58455,0xdcbf89,0xe9aa56,0xeac88e,0xa05039,0xd99556]
const hues=[0xe9dbc5,0xf5ebd7,0xe1b789,0xffdda8,0xdfcdbc,0xa9ada7,0xd9a489,0xc29277,0xc0a895,0xddd4c6,0xc4b49f,0xe2cbbc]
const glazes=[0xe4e9e9,0xf8f2ed,0xc7d4da,0xc6c0b7,0xbac7c7,0xb5bdc0,0xe3dbcd]
const roofs=[0x476259,0x4b514c,0x656462,0x675e57,0x433f3f,0x946553]
const limited=new Map([[3939,25],[3938,27.28],[4287,24],[1357,29],[3859,20],[1306,15],
  [4041,14.4],[4043,13.2],[4193,14.7],[4044,15.2],[3294,22],[4249,22]])
const historic=new Set([3939,3938,4287,3859,1357,1306,4308,3294,4249,4318,4312,2711,2712,2972,4041,4043,4193,4044])
const palettes=new Map([[3939,0xf2dfa8],[3938,0xd8ae7e],[4287,0xe3b38a],[1357,0x9b4838],[1306,0xf5e2c3],
  [4043,0xf4bf5d],[4193,0xc3402b],[4044,0xe09958],[4041,0xf6e6c6],[4312,0xf3daaa]])
function shadeAt(e,x,z){
  const a=abs(x),j=e.id
  const hall=j>=1596&&j<=1599||j===1357||j===1577
  const modern=!hall&&!historic.has(j)&&((a<140&&z<277&&z>-272)||(x<0&&x>-584&&z<260&&z>-277)||(x>85&&x<180&&z<110&&z>-112)||e.h>32)
  const glass=modern&&(e.h>33||j%4===0)
  const gamla=z>729&&z<1268&&x<135&&x>-353
  const tone=palettes.get(j)??(e.color?parseInt(e.color.slice(1),16):modern?glazes[j%glazes.length]:gamla?ochres[j%ochres.length]:hues[j%hues.length])
  if(hall)return [false,false,0x964633,M.brick]
  return [modern,glass,tone,modern?glass?M.tower:M.office:M.stucco]
}
export function district(parent,mats,data){
  const tiles=new Map(),rand=random(21077)
  const shelves=new Set(),signs=[]
  for(const q of data.buildings){
    if(custom.has(q.id))continue
    const [x0,z0,x1,z1]=bounds(q.poly[0]),x=(x0+x1)/2,z=(z0+z1)/2
    const dist=hypot(x,z),g=Math.floor(x/178)+Math.floor(z/178)*100
    if(!tiles.has(g))tiles.set(g,[])
    tiles.get(g).push({q,x,z,dist,x0,z0,x1,z1})
  }
  // Streets use a two-tier mesh. Windows and roof profiles persist out to
  // the fog horizon. Recess details are culled separately in 178 m clusters.
  for(const list of tiles.values()){
    const b=new Batch(mats),d=new Batch(mats)
    for(const {q,x,z,dist,x0,z0,x1,z1} of list){
      const {id,lo,poly}=q
      const frontage=(x1-x0)*(z1-z0),landmark=historic.has(id)
      // A render height of 5 m is common for untagged footprints. Retain
      // kiosks and small dependencies, infer storeys on sizeable blocks.
      const estimate=q.h===5&&lo===0&&frontage>492&&z<2150&&x<990
      const top=limited.get(id)||(estimate?[12.7,15.3,18.42,14.7][id%4]:q.h),H=top-lo
      if(H<=0)continue
      const [modern,glass,tone,windows]=shadeAt(q,x,z)
      const floors=max(1,round(H/(modern?3.79:3.64)))
      // Persist the rendered game envelope, including height overrides. Raw
      // source levels alone do not describe the roof used in this scene.
      q.interiorEnvelope={floors,top,flat:true,modern}
      const oldTown=x>-342&&x<125&&z>773&&z<1290
      const shopping=dist<615&&z<448||oldTown||dist<847&&z<522&&id%3!==0||
        (z< -470&&x> -182&&x<64||z>1550&&z<2250&&x< -220&&x> -485)&&id%4===0
      const shop=lo===0&&H>=8&&!landmark&&shopping
      const ground=shop?min(4.39,H*.47):0
      const textureH=modern?4:3,textureW=modern?glass?8:6:4,cell=modern?glass?2.16:2.81:3.37
      const chic=dist<290||landmark,roof=modern?0x767777:roofs[id%roofs.length]
      const detail=dist<780||oldTown||id%3===0
      const base=(!shop&&lo===0&&H>7.5&&!landmark)
      for(const [index,r] of poly.entries())loops(r,(a,c)=>{
        const L=length(a,c)
        if(L<.1)return
        const n=max(1,round(L/(cell+(id%7-3)*.131))),a0=-atan2(a[1]-c[1],a[0]-c[0])
        const coords=(t,k=0)=>from(...c,a0,t*L,k)
        const fr=shop?max(1,floors-1):floors
        const phase=(id*7%textureW)/textureW,offset=(id*11%textureH)/textureH
        const hidden=L<1.6||H<3.5
        b.wall(c,a,lo+ground-.05,H-ground+.05,tone,hidden?M.granite:windows,[phase,offset,phase+n/textureW,offset+fr/textureH],.54)
        if(shop)b.wall(c,a,-.07,ground+.079,0xf2f1e7,L>2?M.shop:M.concrete,[phase,0,phase+max(1,round(L/3.5))/4,1],.73)
        if(index||L<3.6||H<6.5||(!detail&&L<10))return
        const [u,v]=coords(.5,.085)
        d.panel(u,top-.31,v,L,.355,a0,modern?slate:0x9b8c76)
        if(base){
          d.panel(u,.005,v,L,.62+(id%4)*.073,a0,0x8c8274,M.stone,[0,0,L/3,.16])
          if(L>9.73){
            const [px,pz]=coords(((id%Math.max(1,n-2))+1.5)/n,.114)
            d.panel(px,.017,pz,2.1,3.187,a0,0xd0bfa4)
            const [A,B]=from(px,pz,a0,0,.03)
            d.panel(A,.029,B,1.704,2.962,a0,id%2?0x7d6044:0x40504f,M.room,[.5,0,.75,.49])
            const [C,D]=from(px,pz,a0,0,.045)
            d.panel(C,.047,D,.094,2.941,a0,0x403832)
          }
          if(!modern&&L>11&&H>13&&detail)for(const y of [3.58,H-1.11])d.panel(u,y,v,L,.19,a0,tint(tone,1.221))
        }
        if(chic&&L>7)d.rail(c,a,top,.26,.54,modern?0x838484:0xb1a38b)
        if(shop){
          d.panel(u,.048,v,L,.331,a0,0x505150)
          d.panel(u,ground-.66,v,L,.644,a0,modern?iron:tint(tone,.41))
          if(L>8&&id%3===0&&!chic){
            const m=ceil(L/10)
            for(let k=0;k<m;k++){
              const center=(k+.5)/m
              const half=.433/m
              const top=(t,y,r)=>{const [m,n]=coords(t,r);return [m,y,n]}
              const shade=hems[id%hems.length]
              d.face(top(center-half,ground-.75,.116),top(center-half,ground-1.24,1.26),
                top(center+half,ground-1.24,1.26),top(center+half,ground-.75,.116),shade)
              const [m0,n0]=coords(center,1.26)
              d.panel(m0,ground-1.46,n0,L*half*2,.24,a0,shade)
            }
          }
          if(L>5&&dist<370){
            d.rail(c,a,ground,.265,.75,0x897e70)
            for(let j=0;j<L;j+=4.56){
              const [m,n]=coords(j/L,.046)
              d.box(m,ground/2,n,.21,ground,.37,modern?0x797977:0x9c8b7b,a0)
            }
          }
          if(L>5)signs.push({L,c,a,a0,coords,ground,dist})
        }else if(chic){
          d.panel(u,lo,v,L,.67,a0,0x857c6e,M.granite,[0,0,L/2,.45])
        }
        if(chic&&L>5){
          const rows=fr
          for(let k=1;k<rows;k++){
            const Y=lo+ground+(H-ground)*k/rows
            if(modern)d.panel(u,Y,v,L,.111,a0,0x525a5b)
            else d.rail(a,c,Y,.17,.34,tint(tone,1.09))
          }
          if(modern&&dist<186)for(let k=0;k<n;k+=2){
            const [px,pz]=coords(k/n,.042)
            d.box(px,ground+(H-ground)*.5,pz,.106,H-ground,.193,0x959a98,a0)
          }
        }
      })
      b.surface(poly,top,roof,M.roof,6.6)
      if(lo>0)b.surface(poly,lo,0x534f49,M.concrete)
      // Shallow hipped roofs, only when the centre is inside the footprint.
      if(poly.length===1&&inside(poly[0],x,z)&&x1-x0>10&&z1-z0>10&&H>7&&poly[0].length<=14&&(detail||id%4===1)){
        const r=poly[0]
        if(!modern){
          q.interiorEnvelope.flat=false
          const peak=top+min(5.1,min(z1-z0,x1-x0)*.24)
          q.interiorEnvelope.ridge={x,z,peak,stack:!!(chic||oldTown||id%3===1)}
          const interp=([p,t])=>[.69*p+.31*x,peak,.69*t+.31*z]
          loops(r,(a,c)=>{
            b.face([c[0],top,c[1]],[a[0],top,a[1]],interp(a),interp(c),roof,M.roof,[0,0,length(a,c)/6,1])
          })
          b.surface([r.map(t=>[interp(t)[0],interp(t)[2]])],peak,roof,M.roof,5)
          if(chic||oldTown||id%3===1)d.box(x,peak+1.3,z,1.07,2.6,.88,tone,0,M.brick)
        }else if(x1-x0>17){
          const w=4.3+rand()*2.9
          q.interiorEnvelope.unit={x,z,w,d:5.7,h:1.8}
          d.box(x,top+.89,z,w,1.8,5.7,slate,0,M.roof)
        }
      }
    }
    b.finish(parent,'City blocks')
    d.finish(parent,'Window reveals and cornices',true,true,166)
  }
  // Use only nearby ground-floor POIs. Keep each name on a single frontage.
  const sb=new Batch(mats),front=new Batch(mats)
  signs.sort((a,b)=>a.dist-b.dist)
  for(const {c,a,L,a0,coords,ground,dist} of signs){
    if(dist>518)break
    for(let j=0;j<Math.ceil(L/17);j++){
      const n=ceil(L/17),[x,z]=coords((j+.5)/n,.121)
      let best=10.4,name
      for(const [u,v,s] of data.shops){
        if(abs(u-x)>best||abs(v-z)>best||shelves.has(s))continue
        const d=hypot(u-x,v-z)
        if(d<best){best=d;name=s}
      }
      if(!name)continue
      const tone=['#202628','#132d3c','#852a2b','#223b30','#584844'][shelves.size%5]
      const w=min(L/n-.34,name.length*.38+1.33)
      const printed=sb.sign(x,ground-.958,z,w,.764,a0,name,tone,'#fff9e8','bold',28)
      if(!printed)break
      shelves.add(name)
      const colour=parseInt(tone.slice(1),16)
      const local=(u,v)=>from(x,z,a0,u,v)
      if(dist<260){
        const [u,v]=local(0,-.074)
        front.box(u,ground-.574,v,w+.096,.877,.132,colour,a0)
        // The small projecting flags remain visible when looking along
        // the street at a grazing angle.
        if(L/n>5.6&&shelves.size%3!==0){
          const t=L/n*.42
          const [k,l]=local(t,.64)
          front.box(k,ground-.52,l,.092,1.076,1.166,colour,a0)
          for(const s of [-1,1]){
            const [px,pz]=local(t+s*.051,.64)
            sb.sign(px,ground-1,pz,1.064,.964,a0+s*PI/2,name[0],tone,'#fff9e8','bold',30)
          }
          front.rail(local(t,0),local(t,1.23),ground+.074,.098,.092,iron)
        }
        if(shelves.size%3===0){
          const pt=(t,y,r)=>{const [m,n]=local(t,r);return [m,y,n]}
          const e=min(w*.67,L/n*.459)
          const shade=hems[shelves.size%hems.length]
          front.face(pt(-e,ground-1,.04),pt(-e,ground-1.42,1.11),pt(e,ground-1.42,1.11),pt(e,ground-1,.04),shade)
          const [m,n0]=local(0,1.112)
          front.panel(m,ground-1.62,n0,e*2,.24,a0,shade)
        }
      }
    }
  }
  sb.finish(parent,'Street addresses',false,true,240)
  front.finish(parent,'Shop flags and awnings',true,true,159)
}
