// Append-only IDs shared by the client, the server ledger and the portable
// checker. Values are game units, game dollars and local metres respectively.
export const PLAY_VERSION=1
export const vehicleSizes={
  compact:[4.5,1.93,1.56],estate:[4.5,1.93,1.61],sport:[4.5,1.93,1.51],
  ev:[4.5,1.93,1.56],petrol:[4.5,1.93,1.56],van:[4.85,2.04,2.18],
  truck:[5.6,2.18,2.75],bus:[17.56,2.68,3.38],motorcycle:[2.18,.81,1.31],
  bicycle:[1.79,.51,1.13],scooter:[1.23,.56,1.21],police:[4.5,1.93,1.76],
  forklift:[3.74,1.34,2.31],speedboat:[4.82,1.96,1.32],jetski:[2.94,1.12,1.09]
}
const small=(label,price)=>({slot:'small',label,price})
const big=(label,price)=>({slot:'big',label,price})
export const EQUIPMENT={
  pop:small('Handgun',35),paintball:small('Paintball',25),bottle:small('Bottle',2),
  brick:small('Brick',2),toolkit:small('Toolkit',20),
  burst:big('Automatic rifle',140),shotgun:big('Shotgun',90),vista:big('Sniper rifle',300),
  bow:big('Bow',60),minigun:big('Minigun',750),puff:big('Pulse launcher',480),
  bat:big('Baseball bat',10),crowbar:big('Crowbar',15),grapple:big('Grappling hook',30),
  extinguisher:big('Extinguisher',15),hose:big('Hose',25)
}
const prop=(label,weight,material,anchored,w,d,h)=>({label,weight,material,anchored,w,d,h})
export const PROPS={
  chair:prop('Chair','light','wood',false,.52,.54,.91),
  table:prop('Table','heavy','wood',false,1.18,.78,.76),
  bin:prop('Bin','medium','metal',false,.5,.5,.92),
  cart:prop('Shopping cart','medium','metal',false,.6,1.08,1.04),
  bench:prop('Bench','heavy','wood',false,1.84,.6,.87),
  sign:prop('Street sign','heavy','metal',true,.58,.25,2.1),
  football:prop('Football','light','rubber',false,.27,.27,.27),
  crate:prop('Crate','heavy','wood',false,.86,.86,.82),
  barrier:prop('Barrier','heavy','plastic',false,1.4,.48,.86),
  vending:prop('Vending machine','heavy','metal',true,.86,.78,1.86)
}
export const ACTIVITY={
  race:{label:'Street race',reward:45},stunt:{label:'Stunt jump',reward:20},
  parkour:{label:'Grapple course',reward:40},delivery:{label:'Delivery',reward:30},
  escape:{label:'Police escape',reward:40},hunt:{label:'Scavenger hunt',reward:50},
  contract:{label:'Contract',reward:35}
}
export const GOODS={...EQUIPMENT,food:{label:'Toastie',price:5,hp:40},
  coffee:{label:'Coffee',price:2,hp:15},armor:{label:'Body armor',price:25,armor:50}}
export const SHOPS={
  cafe:{label:'Fika',stock:['coffee','food'],color:'#9c4236'},
  equipment:{label:'Verkstan',stock:['grapple','toolkit','armor','crowbar','extinguisher','hose'],color:'#126153'},
  arms:{label:'Bakgården',stock:['pop','shotgun','burst','vista','minigun','puff'],color:'#34435b'},
  sports:{label:'Friluft',stock:['paintball','bat','bow','grapple'],color:'#8e4e10'}
}
