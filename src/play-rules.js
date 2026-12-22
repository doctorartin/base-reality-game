// Shared between the downloadable Python compiler and the game. Keep
// package actions declarative. Never evaluate creator-supplied code.
export const pairs={
 'sit/break':'bench','sit/slam':'bollard','spin/slam':'lamp','spin/tag':'sign',
 'pick/branch':'tree','polish/smash':'pane','drum/kick':'rail'
}
export const good=['polish','tune','ring','light','slide','turn','chime']
export const mischief=['kick','rattle','sway','switch','bounce','twist']
export const pairOf=r=>Object.hasOwn(pairs,r.tap+'/'+r.double)?pairs[r.tap+'/'+r.double]:null
export const animated=r=>!!pairOf(r)||good.includes(r.tap)&&mischief.includes(r.double)
