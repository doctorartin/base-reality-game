import * as T from 'three'

// Unique wardrobe and head geometry on the existing pedestrian skeleton.
// No source photos or promotional art are embedded in the game bundle.
export const names={trump:'Donald Trump',huang:'Jensen Huang',musk:'Elon Musk'}
export const looks={
 trump:{skin:0xe6a078,coat:0x142649,shade:0x091326,cloth:0x16233a,scale:[1.18,1.055,1.16]},
 huang:{skin:0xd19a78,coat:0x1e2024,shade:0x090b0d,cloth:0x1f2229,scale:[1.02,.98,1.01]},
 musk:{skin:0xe4b69d,coat:0x454954,shade:0x252730,cloth:0x171922,scale:[1.11,1.067,1.10]}
}

export function jacket(b,{loft,line,ribbon},id){
 const leather=id==='huang'
 if(id!=='trump'){
   // Shirt sits behind two individually folded jacket panels and a raised collar.
   const edge=leather?0x32353b:0x535862,zip=leather?0xdadbdd:0x161b22
   loft(0x111215,[[-.067,.061,.008,.166],[.045,.056,.008,.13],[.141,.053,.01,.129],
     [.29,.062,.014,.146],[.416,.069,.016,.131],[.478,.074,.073,.028],[.5,.067,.067,.01],[.501,0,0,.01]])
   loft(edge,[[.435,.11,.103,-.012],[.483,.098,.087,-.009],[.521,.084,.085,-.009],
    [.523,.079,.077,-.009],[.501,.072,.076,-.008]],[0,2,4],24,(p,a,i,tone)=>{
       const f=Math.max(0,Math.cos(a));p[1]-=.073*f**4;p[2]+=.02*f**3
       tone.multiplyScalar((i===3?.5:1)*(.87+.16*Math.cos(8*a)))
    })
   for(const s of [-1,1]){
     const seam=[[s*.073,-.064,.17],[s*.066,.048,.132],[s*.057,.15,.13],[s*.058,.29,.158],
      [s*.068,.402,.14],[s*.077,.452,.114],[s*.088,.485,.063],[s*.082,.515,.027]]
     line(0x0d1116,seam,.0056)
     line(zip,seam.map(([x,y,z])=>[x-s*.002,y,z+.004]),.0028)
     b.band(0xabb0b5,s*.074,.432,.127,.008,.022,.005,.14*s)
     if(leather){
       line(0x8e9098,[[s*.108,.109,.114],[s*.149,.211,.106]],.003)
       for(let j=0;j<4;j++)ribbon(edge,[[s*.068,.215+j*.037,.149,0],[s*.124,.206+j*.041,.119,.007,.003],[s*.168,.211+j*.036,.087,0]])
     }else{
       for(let i=0;i<5;i++)line(0x303540,[[s*.148,.414-i*.01,.099],[s*.195,.401-i*.01,.049]],.002)
       if(s<0){
         ribbon(edge,[[-.172,.336,.089,.009],[-.127,.329,.122,.009,.006],[-.078,.322,.146,.009]])
         line(0x171a22,[[-.172,.325,.09],[-.127,.318,.124],[-.078,.312,.147]],.0025)
         b.band(0x1c1c22,-.088,.307,.146,.008,.014,.005)
       }
     }
   }
   return
 }
 loft(0xf9f8f2,[[.23,.006,.012,.135],[.34,.043,.018,.137],[.45,.078,.032,.099],[.498,.084,.093,.003],[.51,.069,.076],[.512,0,0]])
 for(const s of [-1,1]){
   const lapel=0x203961
   ribbon(0xd2d8e6,[[s*.004,.457,.145,.003],[s*.043,.454,.131,.035,.006],[s*.067,.473,.101,.027,.003],[s*.077,.49,.053,0]])
   ribbon(lapel,[[0,.221,.144,0],[s*.062,.362,.14,.064,.007],[s*.112,.401,.119,.039,.004],[s*.148,.424,.097,0]])
   ribbon(lapel,[[s*.04,.407,.144,0],[s*.085,.455,.12,.046,.006],[s*.147,.44,.092,0]])
 }
 loft(0xd5151d,[[.214,0,0,.146],[.248,.021,.006,.151],[.392,.014,.006,.157],[.416,.019,.009,.152],[.454,.025,.01,.14],[.46,0,0,.137]])
 for(const [y,z] of [[.06,.124],[.16,.128]])b.oval(0x080c14,0,y,z,.009,.009,.004)
 b.band(0xffffff,.099,.411,.13,.041,.025,.005,-.17)
 for(let i=-1;i<=1;i++)b.band(0xb72430,.099+i*.0014,.411+i*.008,.134,.04,.004,.002,-.17)
 b.band(0x21458b,.091,.418,.136,.019,.013,.003,-.17)
}

// Sweep fine locks in the direction of each part. Glasses sit above the
// eye atlas, leaving the pupils and the blink visible through both lenses.
export function guestHair({line,loft},id,hair,shine){
 const silver=id==='huang',gold=id==='trump'
 if(silver)for(const side of [-1,1]){
   const pts=[[.008,.086,.117],[.036,.09,.11],[.065,.087,.1],[.062,.066,.099],[.055,.061,.103],[.023,.061,.111],[.012,.067,.115],[.008,.086,.117]]
   line(0x241d19,pts.map(([x,y,z])=>[x*side,y,z-.006]),.00135)
   line(0x49352c,[[0,.079,.114],[side*.012,.081,.111]],.0016)
   line(0x463127,[[side*.065,.085,.094],[side*.085,.084,.027],[side*.084,.077,-.012]],.0016)
 }
 // Lay the hairline against the brow and taper it into each temple.
 // Sweep curved strands tangentially over this same surface.
 const {sin,cos,max,abs,PI}=Math
 const part=gold?.49:silver?-.43:.16,highlight=new T.Color(shine)
 function lock(a,t){
   const f=max(0,cos(a)),s=sin(a)
   const start=.045+.037*abs(s)+.098*f**2+.036*abs(s)*f
      +(gold?-.012:silver?.002:.004)*f-.01*Math.exp(-(((s-part)/.36)**2))*f+.006*s*f
   const wave=.0016*sin(a*18+t*5)+.001*cos(a*9+t*3)
   const h=t*PI/2,u=sin(h)
   const lift=(silver?.007:gold?.006:.005)*f*(1-part*s)
   const crown=gold?.218:silver?.211:.217
   const y=start+(crown-start)*u+cos(h)*(wave+lift*sin(2*h))
   const age=max(0,(y-.125)/(crown-.125))
   const radius=Math.sqrt(max(0,1-age**2))
   const w=.086+.007*sin(2*h)+wave
   const d=.107+.012*sin(2*h)+wave
   const sweep=(gold||silver)?part*sin(2*h)*f:0
   return [s*w*radius-part*u*.018+.028*sweep,y+.013*sweep*s,cos(a)*d*radius-.004-u*.006]
 }
 const rows=Array.from({length:18},()=>[0,0,0])
 loft(hair,rows,null,80,(p,a,i,tone)=>{
   const t=Math.max(0,i-1)/16
   const coords=lock(a,t)
   p[0]=coords[0];p[1]=coords[1];p[2]=coords[2]
   if(!i){p[0]*=.8;p[2]*=.8;p[1]+=.007}
   const grain=sin(a*23+sin(t*3)*6)+.6*cos(a*32+4*t)
   tone.lerp(highlight,.26*t)
   tone.multiplyScalar((.95+.22*t+.09*grain)*(i<=1?.65:1))
 })
 loft(hair,[[.066,.085,.098,-.009],[.143,.09,.11],[.193,.067,.088],[.209,0,0]],[0,1,2,3],0)
}

// The first lane uses the station fastback. Keep the shared body and glass
// materials intact on the other cars and leave the damage rig in charge.
export function midnight(mesh){
 for(const [i,colour] of [0x1d2330,0x0e1925].entries()){
   const m=mesh.children[i]
   m.material=m.material.clone()
   m.material.color.setHex(colour)
   m.material.specular?.setHex(0x96a8c6)
   m.material.shininess=72
 }
 const light=new T.MeshBasicMaterial({color:0xe2f8ff}),trim=new T.MeshPhongMaterial({color:0x060b14})
 for(const s of [-1,1]){
   const strip=new T.Mesh(new T.BoxGeometry(.4,.032,.061),light)
   strip.position.set(1.946,.687,s*.697)
   strip.rotation.set(0,s*.53,-.37)
   mesh.add(strip)
 }
 const lip=new T.Mesh(new T.BoxGeometry(.044,.109,1.19),trim)
 lip.position.set(2.167,.352,0)
 mesh.add(lip)
}

function prize(){
 const group=new T.Group()
 function block(color,x,y,z,w,h,d){
   const b=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.48,metalness:.25}))
   group.add(b);b.position.set(x,y,z);return b
 }
 for(let i=-1;i<=1;i++){
   block(0x86bd74,0,i*.085,0,.50,.078,.245)
   block(0xffda71,0,i*.085,0,.10,.081,.249)
 }
 const c=document.createElement('canvas');c.width=256;c.height=100
 const ctx=c.getContext('2d')
 ctx.fillStyle='#17442c';ctx.fillRect(0,0,256,100)
 ctx.font='900 72px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff2a1'
 ctx.fillText('$1M',128,76)
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace
 const label=new T.MeshBasicMaterial({map:texture})
 for(const s of [-1,1]){
   const face=new T.Mesh(new T.PlaneGeometry(.37,.145),label)
   group.add(face);face.rotation.y=s<0?Math.PI:0;face.position.set(0,0,s*.127)
 }
 return group
}

export function prizes(outside,player,wallet,notify,update){
 const drops=outside.people.filter(p=>p.guest==='trump').map(p=>({p,amount:1000000}))
 return {
   reset(){for(const d of drops){d.item?.removeFromParent();d.spawned=d.claimed=d.spilled=false}},
   // Use the existing single local case. A normal punch at the cameo can
   // dislodge it too. Never pay out a second time or on a shared landing.
   spill(person){
     const d=drops.find(d=>d.p===person&&person.guest==='trump')
     if(!d||d.spilled||d.spawned||d.claimed)return false
     d.spilled=true
     return true
   },
   tick(dt,visible,canCollect){
     for(const d of drops){
       if(d.claimed)continue
       const {p}=d
       if(!d.spawned){
         if(!p.staysDown&&!d.spilled)continue
         d.item??=prize()
         d.spawned=true;d.t=0;d.level=p.level||0
         d.item.position.set(p.x,d.level+.65,p.z)
         outside.scene.add(d.item)
       }
       const item=d.item
       item.visible=visible
       if(!visible)continue
       d.t+=dt
       item.position.y=d.level+.63+.08*Math.sin(3*d.t)+Math.max(0,2*d.t-2.8*d.t*d.t)
       item.rotation.y=d.t*1.6
       if(canCollect&&d.t>1.3&&Math.abs((player.level||0)-d.level)<1.4&&Math.hypot(player.x-item.position.x,player.z-item.position.z)<1.65){
         d.claimed=true;item.removeFromParent()
         wallet.reward(d.amount);update()
         notify('+$1,000,000',2600)
       }
     }
   }
 }
}
