// Display labels are curated. Paths and archive members never come from users.
export function blockFiles(label) {
  const stem=label.normalize('NFC').replace(/[^\p{L}\p{M}0-9 ]/gu,' ').trim().replace(/ +/g,' ').slice(0,78).trim()||'Block'
  return {label:stem,kit:'Build Kit – '+stem+'.zip',model:'3D Package – '+stem+'.zip',build:'3D Package – '+stem+'.json'}
}
export const quayFiles=blockFiles('Börshuset Quay A')
