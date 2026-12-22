// Original MIT kit models. Parts are in metres, relative to the centre of
// the contact patch. A rigid bone rotates about its named local-space pivot.
import {prefabs} from './contract.js'
export const rigs={
  keeper:{arm:{pivot:[.298,1.33,0],axis:'x'},head:{pivot:[0,1.43,0],axis:'y'}},
  windmill:{rotor:{pivot:[0,1.31,.29],axis:'z'}},
  telescope:{scope:{pivot:[0,1.12,0],axis:'y'}},
  postbox:{flap:{pivot:[0,1.11,.261],axis:'x'}},
  lantern:{light:{pivot:[0,1.04,0],axis:'y'}}
}
export const clips={
  wave:[['arm',[0,0],[.4,-2.62],[.68,-2.12],[.92,-2.7],[1.15,-2.15],[1.4,-2.74],[1.9,0]],
    ['head',[0,0],[.4,-.23],[1.2,.26],[1.85,0]]],
  turn:[['rotor',[0,0],[.31,-.85],[1.12,-6.283],[1.98,-12.566],[2.5,-13.7],[3.3,-14.137]],
    ['scope',[0,0],[.68,-1.34],[1.98,1.51],[2.8,0]]],
  unfold:[['flap',[0,0],[.4,-1.62],[1.16,-1.62],[1.45,0]]],
  signal:[['light',[0,0],[1,3.14159],[2,6.28318]]]
}
export function pose(track,t){
  for(let i=2;i<track.length;i++){
    const [a,u]=track[i-1],[b,v]=track[i]
    if(t>b)continue
    const f=Math.max(0,(t-a)/(b-a))
    return u+(v-u)*f*f*(3-2*f)
  }
  return track.at(-1)[1]
}
const copper='#537e71',iron='#203238',wood='#99542f',oak='#c3905c',linen='#f1dcb8',
  glass='#284854',hot='#ffcc59',red='#b4452a',roof='#683b32',slate='#3c4753',gold='#c99245'
export function partsFor(id,tint){
  const parts=[]
  const box=(x,y,z,w,h,d,color,bone,rz,shape='box')=>
    parts.push({shape,center:[x,y,z],size:[w,h,d],color,...(bone?{bone}:{}),...(rz?{rz}:{})})
  const rod=(x,y,z,r,h,c,bone,rz)=>box(x,y,z,r,h,r,c,bone,rz,'drum')
  const orb=(x,y,z,w,h,d,c,bone)=>box(x,y,z,w,h,d,c,bone,null,'orb')
  const gable=(x,y,z,w,h,d,c)=>box(x,y,z,w,h,d,c,null,null,'gable')
  const pair=[-1,1]
  switch(id){
    case 'townhouse':case 'warehouse':{
      const tall=id==='townhouse',w=tall?7.6:10,d=tall?6.2:7,h=tall?9.42:4.77
      box(0,h/2,0,w-.42,h,d-.48,tint||(tall?'#b05f3e':'#cfa26a'))
      box(0,.29,0,w-.31,.58,d-.39,'#928674')
      gable(0,h+(tall?.96:.92),0,w,tall?1.92:1.84,d,roof)
      box(0,h-.08,0,w,.19,d,slate)
      if(tall){
        box(w*.32,h+.4,0,.62,2.24,.63,red)
        box(w*.32,h+1.54,0,.76,.14,.77,roof)
      }
      for(const s of pair){
        const z=s*(d/2-.23)
        for(let row=0;row<(tall?3:1);row++){
          const n=tall?3:4
          for(let col=0;col<n;col++){
            const entrance=row===0&&col===1&&s===1
            const x=(col-(n-1)/2)*2.14,y=1.84+row*2.9
            box(x,entrance?1.42:y,z,1.44,entrance?2.84:2.08,.105,linen)
            box(x,entrance?1.37:y,z+s*.068,1.236,entrance?2.74:1.9,.068,entrance?iron:glass)
            box(x,y,z+s*.115,.062,1.87,.036,oak)
            box(x,y+.34,z+s*.118,1.21,.06,.034,oak)
            box(x,y-.04,z+s*.122,1.08,.036,.023,'#7494a7')
            if(!entrance)box(x,y-1.08,z+s*.035,1.63,.12,.27,linen)
            else box(x+.47,1.11,z+s*.12,.063,.43,.09,gold)
          }
          if(row===0)box(0,3.19,z,w-.19,.18,.33,linen)
        }
        for(const x of pair)box(x*(w/2-.31),h/2,z,.17,h,.15,linen)
      }
      for(const s of pair){
        for(let y=1.86;y<h-1;y+=2.9)for(let k=-1;k<=1;k++){
          box(s*(w/2-.183),y,k*1.77,.091,1.88,1.08,glass)
          box(s*(w/2-.118),y+.43,k*1.77,.053,.08,1.09,linen)
        }
      }
      break
    }
    case 'kiosk':{
      box(0,1.4,-.15,3.48,2.8,2.18,tint||copper)
      box(0,2.82,-.05,3.8,.29,2.6,iron)
      box(0,3.205,-.05,3.18,.55,2.05,copper)
      box(0,1.76,.964,2.9,1.4,.076,glass)
      for(let i=-5;i<=5;i++)box(i*.319,2.48,1.03,.319,.27,.54,i%2?red:linen)
      box(0,1.08,1.11,3.11,.16,.46,oak)
      for(let i=-3;i<=3;i++)box(i*.43,.5,.955,.04,.95,.044,iron)
      break
    }
    case 'lamp':{
      for(const [y,h,r,c] of [[.11,.22,.46,iron],[.45,.64,.27,copper],[1.81,2.88,.113,iron],[3.08,.055,.56,gold],[3.22,.31,.375,linen],[3.42,.09,.592,iron],[3.519,.109,.31,copper]])
        rod(0,y,0,r,h,c)
      break
    }
    case 'spruce':case 'linden':{
      const big=id==='linden'
      rod(0,1.61,0,.22,3.22,wood)
      if(big){
        for(let n=0;n<6;n++)orb(.675*Math.cos(n*1.047),3.12+(n%2)*.34,.672*Math.sin(n*1.047),1.85,2.31,1.86,n%3===0?'#687c42':(tint||'#476641'))
        orb(0,4.27,0,1.87,2.16,1.94,'#789247')
      }else for(let i=0;i<4;i++)orb(0,1.9+i*.83,0,2.11-.35*i,2.15,2.11-.35*i,i%2?tint||'#4b7053':'#355c4b')
      break
    }
    case 'planter':
      box(0,.29,0,1.21,.58,.68,tint||'#9f6952')
      box(0,.528,0,1.34,.125,.758,'#bc7d54')
      box(0,.59,0,1.19,.04,.66,wood)
      for(let n=0;n<5;n++)orb(-.5+.25*n,.73,-.08*(n%2),.34,.37,.48,n%2?'#557d49':'#7b9648')
      break
    case 'bench':
      for(const x of pair){
        box(x*.71,.26,0,.066,.52,.62,iron)
        box(x*.71,.617,-.258,.066,.62,.06,iron)
        box(x*.71,.62,0,.076,.067,.64,copper)
      }
      for(let i=0;i<4;i++)box(0,.465,-.186+i*.138,1.864,.068,.121,tint||oak)
      for(let i=0;i<2;i++)box(0,.72+i*.132,-.246,1.855,.11,.08,tint||oak)
      break
    case 'plinth':
      for(const [y,w,h] of [[.07,.965,.14],[.56,.693,.94],[1.095,.91,.17]])box(0,y,0,w,h,w,tint||'#b9afa2')
      box(0,.686,.35,.42,.245,.031,gold)
      break
    case 'lantern':
      rod(0,.08,0,.595,.16,iron)
      rod(0,.5,0,.236,.82,tint||copper)
      rod(0,.817,0,.576,.074,gold)
      rod(0,1.05,0,.415,.42,hot,'light')
      rod(0,1.292,0,.566,.074,iron)
      for(const x of pair)for(const z of pair)box(x*.176,1.037,z*.176,.046,.483,.046,iron,'light')
      break
    case 'display':
      box(0,.41,0,1.199,.82,.536,tint||wood)
      box(0,1.145,-.079,1.25,.618,.411,glass)
      for(const x of pair)box(x*.58,1.1,.17,.045,.722,.052,gold)
      box(0,.84,0,1.341,.07,.63,gold)
      box(0,1.474,0,1.338,.12,.64,tint||wood)
      orb(0,1.104,.158,.332,.336,.313,hot)
      break
    case 'windmill':{
      box(0,.089,0,.892,.178,.835,slate)
      rod(0,.78,0,.483,1.36,tint||linen)
      rod(0,1.281,0,.571,.091,copper)
      for(const s of pair){
        box(0,1.31+s*.39,.29,.12,.689,.048,oak,'rotor')
        box(s*.384,1.31,.29,.69,.129,.047,oak,'rotor')
        box(.072*s,1.31+s*.439,.305,.186,.513,.043,red,'rotor')
        box(.44*s,1.31-.072*s,.305,.513,.186,.043,red,'rotor')
      }
      orb(0,1.31,.34,.214,.212,.211,gold)
      break
    }
    case 'telescope':
      for(const s of pair)box(s*.211,.514,0,.073,1.07,.066,wood,null,s*.36)
      rod(0,.526,.229,.091,1.052,iron)
      rod(0,1.034,0,.382,.142,iron)
      rod(0,1.19,0,.24,.89,tint||gold,'scope',1.25)
      rod(-.333,1.305,0,.25,.076,iron,'scope',1.25)
      break
    case 'postbox':
      box(0,.48,0,.339,.96,.284,iron)
      box(0,1.014,0,.698,.68,.513,tint||red)
      box(0,1.058,.257,.541,.102,.018,iron)
      box(0,1.072,.266,.551,.076,.027,gold,'flap')
      box(0,.857,.26,.319,.162,.026,linen)
      break
    case 'keeper':
      for(const s of pair){
        box(.125*s,.414,.01,.198,.828,.212,slate)
        box(.125*s,.078,.073,.22,.155,.33,iron)
        box(.31*s,1.118,0,.143,.54,.173,tint||copper,s===1?'arm':'')
        orb(.31*s,.796,0,.14,.179,.157,oak,s===1?'arm':'')
      }
      box(0,1.109,0,.485,.632,.325,tint||copper)
      for(let i=0;i<4;i++)box(0,.91+i*.113,.175,.038,.038,.031,gold)
      rod(0,1.47,0,.19,.207,wood)
      orb(0,1.595,.028,.342,.417,.33,oak,'head')
      rod(0,1.792,0,.39,.166,slate,'head')
      box(0,1.738,.152,.388,.043,.178,iron,'head')
      for(const s of pair)orb(s*.068,1.612,.183,.042,.044,.036,iron,'head')
      break
    default:throw Error('Unknown kit mesh '+id)
  }
  return parts
}
export function library(){
  return Object.fromEntries(Object.entries(prefabs).map(([id,[w,d,h,triangles]])=>[id,{size:[w,h,d],triangles,parts:partsFor(id),rig:rigs[id]}]))
}
