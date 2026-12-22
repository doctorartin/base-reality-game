import {lifeGuide} from './life-rules.js'
import {good,mischief} from './play-rules.js'
import {compiler} from './compiler-source.js'
export const meshGuide=`## Original artwork and interaction · read ART.md and STREET-LIFE.md

The ZIP supplies actual triangle meshes and textures, not asset names. Make new, site-specific art in original.json using your own Python generation code. Include original UV-mapped RGB textures and interactive objects. Cover the contributor's distinctive details, not just the large repeated elements. Read PLAY.md. Every new prop requires animated mischief on single tap and a distinct kind action on double tap. Model every visible roof face, rise and landing as traversable geometry. Check the walk, parkour, grapple and return routes before export. Apply the photo gate first. Preserve existing joins, door and roof access, public ground and neighboring blocks. Never include images of people, copied screenshots, scripts or external links. Only send the ZIP produced by export.py. Limit 8 MiB compressed and 16 MiB decoded.`
export const artManual=`# Make original meshes

Start with PROMPT.md. Follow the photo gate. Inventory objects and which details the user can see up close. Build original.json using your own local modeling script. Write one object with "textures" and "meshes". The exporter packs the actual triangles, UVs and texture pixels, not your code. Do not fetch or link runtime assets.
Require original textured meshes. Every prop gets its own pair of actions and separate triangles. Only permanent structure and surface treatments can be static. Declare those meshes with role architecture or surface as described in PLAY.md. For exterior blocks you can optionally set "customFacades" to the list of building indices for which your own meshes replace the entire compiled façade. In that case supply every wall and opening, registered to the contract entrance bays. For Posthuset the exporter still builds the tower entrance at 9.5 m along edge 2.
Textures is an object keyed by art0, art1 etc. Values are [size,base64] with size 32,64,128,256 or 512 and base64 the RGB bytes of a square original texture, bottom row first. Use up to 12 original images with 1 million original texels total. Paint original materials from permitted evidence. Never crop or trace Street View or copy a brand.
Meshes is an array. Each entry has "texture" ("solid" or your texture name) and "vertices", a flat triangle list of [x,y,z,u,v,"#RRGGBB"] rows, three per triangle. Use metres, Y up, counterclockwise exterior winding. UV repeats, |UV| <= 512. White tint preserves the original texture. Group static pieces by material. Use one mesh per interactive object. Limit 64 packed parts including generated materials, 100000 triangles total. Aim below 30000 on phones. Furnish with original meshes, not a row of repeated props. Detail right up to shared edges without changing traffic routes or entering adjacent blocks. For exteriors, coordinates follow DETAILS.md. Keep all geometry within the authorized envelope, remain at least 0.1 m from the outside edge and use 0..55 m elevation. Extend the building with local ornament, roof features, decorative cornices and unique objects. Keep the existing door and pavement clear. Generated façade and street meshes are compiled in your workspace too.
For interiors, follow the 8 by 6 m envelope in PROMPT.md. Art uses x from 0 to 8, y from 0 to 3.5, z from 0 at entry to 6 at the back. Reserve the middle aisle and stairs/lift landing for travel. Use low-profile visual treatments on surfaces and group furniture separately for collision. Keep original furniture bounding boxes off the access routes. Do not put an entire room into one interactive mesh.
For each prop include "interaction" as {"name":"Reading lamp","tap":"rattle","double":"light","message":"Warm brass shade"}. Use a short name (32 characters) and message (90 characters). The message is metadata. Both actions must animate. Follow PLAY.md for the allowed combinations, collision and roof checks. Test export.py, compare against the photo inventory, and list important gaps in chat.`
export const playManual=`# Play and movement for every new area

Keep the kit origin, axis directions, metric scale and locked edges unchanged. Register all meshes, collision shells, doors, path ends and shared roof edges to that frame. Public joins use the supplied ground level. Check the approach, entry, drainpipes, pitched roof seams and return path from the previous block in both directions. No artificial backdrop, fence, duplicate road, blank strip or collision wall may seal a shared route. When a neighbouring package is available, import both together and test the join before claiming it works.

Recreate the visible place from the contributor’s evidence. Give each reachable object something the player can do with it. Group bolts or leaves with their parent. A whole row of benches or an entire shop is never one target. In your working notes list each prop, approach side, good gesture, mischief gesture, contact effect and return path. Check those notes against the exported meshes.

## Original meshes

Use one interaction record per prop. A single tap causes visible mischief. A double tap is kind or playful and must work while holding an item. Keep the two results distinct and legible from a phone camera. The game highlights the selected mesh, handles tap timing, actor motion, contact, physics and any nearby-person check. Do not supply scripts, dialogue-only actions, triggers in empty space or baked outlines. Use the actual original mesh in metres, within 6 m per axis. Give the player at least a metre of approach space. Include texture and vertices as specified in ART.md.

For outdoor physical props use these exact tap and double values. Set the base on the ground, at most 0.42 m above it. Keep the narrow axis of a bench or rail aligned to the closest local X or Z axis. For a tree keep the trunk centred under the crown.

| Prop | double | tap | Result |
| --- | --- | --- | --- |
| Bench | sit | break | Rest or kick the seat apart |
| Mooring post | sit | slam | Perch or pull a nearby bystander against it |
| Lamp post | spin | slam | One-arm swing or a bystander collision |
| Street sign | spin | tag | Swing around the pole or draw a marker signature on the sign |
| Fruit tree | pick | branch | Climb for fruit or take a usable branch |
| Shelter pane | polish | smash | Wipe glass or punch it out |
| Rail or low rack | drum | kick | Play a rhythm or kick the rail |

A slam requires a visible, reachable bystander within 3 m. Leave swing clearance. Keep a pane separate from the frame so the glass can break independently. The indoor kit allows the bench pair and the custom combinations below. In details.json the compiler also separates rails, poles, bollards, crossing controls and asset fixtures. Use original.json when creating more specific objects. Avoid duplicating fixtures.

## Make the local details memorable

Invent a combination from these supported verbs. A record for a bicycle bell could be {"name":"Ferry bell","tap":"twist","double":"ring","message":"Brass ferry bell"}. Choose a tap from ${mischief.join(', ')} and a double from ${good.join(', ')}. Generic mischief verbs inflict lasting damage. Double-tap repairs a damaged object. Use slide on a separate moving door or lid for a persistent open and closed state. Other working fixtures toggle their lights. Use dedicated action pairs above whenever applicable. For each street entrance provide a vertical door leaf reaching ground level and name its adjacent controls Doorbell or Intercom. Keep the opening and the entire approach clear of parked cars and NPC routes. Split off the moving piece and allow room for the movement. Check that the gesture reaches the object. These verbs map to reusable character motions and physical or material effects. They do not replace the geometry you supply.

Use a separate mesh with "role":"building" for every background or horizon building, including buildings visible beyond the route. Supply a closed volume with a roof, a base, textured returns and a rear elevation, with real depth of at least two metres. Each triangle edge must meet a matching edge. Cover the entire silhouette, even from a roof or a vehicle. The game makes the shell solid for both walkers and traffic. Keep these shells clear of the street and entrances. A facade card, open gable or single plane fails review.

Leave a clear pedestrian lane within 3 m of each slam target on the same level. Keep both sides of step-downs free of collision boxes and reserve a landing for climbs down to 3 m. Verify with a walk and a drive past the rear of each backdrop.

Static exceptions need "role":"architecture" for fixed walls, stairs, decks and roofs or "role":"surface" for paving, markings and trim. Never use these exceptions to hide a prop. Keep the interactive part distinct from permanent walls. Keep low solid details faithful to their height.

## Walk every route

1. Preserve doors, seam elevations, pavement and public paths. Leave a continuous, body-wide route through the block. Do not stretch a collision box across a recessed corner, a stair, a bridge gap or a covered walkway. Match stair treads and risers to the actual steps. Give low obstacles clear approach and landing space for automatic vaults.
2. Model solid walls with wall faces, and landings with real top faces. Use connected nondegenerate triangles for both slopes of a gable, hips and dormers. Share ridge vertices, remove hidden caps above walkable space and test both directions across the roof. Never model a slope with a flat invisible deck at the eaves. Keep walking surfaces gentler than 60 degrees. Highest points must have an onward or return route.
3. For ledges up to and including 3 m leave a clear lip, at least 0.6 m of support beyond it, and 1.8 m of headroom. The player runs at the wall to climb. For taller rises leave an unobstructed face, clear line up from the base and a solid landing at the top. The game finds grapple and return anchors. Do not bake decorative hooks, invisible blockers or compulsory grapples on short steps.
4. Check the lift or stairs landing, both sides of each pitch, all roof huts, changes in level and a route back down. For interiors preserve both reserved routes and their approach. Test a walk past every prop, both gestures, blocked approaches and the no-bystander case. Review seams and visible coverage before returning the ZIP. Report any untested or unreachable routes to the contributor. The exporter checks the data contract. A successful export alone does not establish that the scene plays well.`
export const artFiles={'STREET-LIFE.md':lifeGuide,'ART.md':artManual,'PLAY.md':playManual,'asset_compiler.py':compiler}
export const pack=String.raw`
def save_scene(scene,name):
    raw=json.dumps(scene,allow_nan=False,separators=(',',':')).encode('utf-8')
    if len(raw)>16*1024*1024:raise ValueError('Reduce geometry or texture sizes to fit 16 MiB decoded')
    with zipfile.ZipFile(name,'w') as archive:
        archive.writestr(zipfile.ZipInfo('scene.json'),raw,compress_type=zipfile.ZIP_DEFLATED)
    if Path(name).stat().st_size>8*1024*1024:raise ValueError('Reduce artwork to fit 8 MiB ZIP')
from asset_compiler import compile_art
`
