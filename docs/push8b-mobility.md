# Push 8B vehicle and water checks

Use a signed-out guest preview. The private start switches reposition the player beside an ordinary world vehicle. They grant no inventory or ownership.

| Start query | Exercise |
| --- | --- |
| `?try=cart`, `?try=football` | Double tap a cart, walk behind it, turn, brake and let go. Check both hands on the grip. Pick up a ball, watch the reach, kick it and check the bounce. |
| `?try=hall`, `?try=train` | Open the street doors, walk to platform 7, board and walk along the train. Drive from either cab and return to the platform. |
| `?drive=police`, `?drive=compact`, `?drive=estate` | Read the markings and fictional plates, enter, accelerate, brake, reverse and exit. Check daylight visibility of the blue light bar. |
| `?drive=van`, `?drive=truck`, `?drive=motorcycle`, `?drive=scooter` | Compare turning and acceleration. Check rider posture, controls and low-speed dismount. |
| `?drive=forklift` | At a standstill, point the forks at the crate. Use **Lift load**, carry it to open ground and use **Lower load**. Try a blocked drop. Check both the exit button and alternate action. |
| `?drive=speedboat`, `?drive=jetski` | Face the quay ladder. Primary boards, alternate swims. Climb out, board, drive, exit into open water and reboard. Return within reach of a clear ladder and exit onto land. Check bank stops, reverse, bridge clearance and Reset. |

At low speeds check that a nudge leaves control intact. Try a hard impact and check rotation, local damage, temporary loss of control and recovery. Carts deflect without deformation. Boats and jet skis yaw and drift without flipping. The map limit on water should leave no damage. Rail vehicles stay on their own tracks and brake at the end of the available run.

Use the existing Push 6B throttle and steering. Repeat with touch and mouse. Check Stockholm at the quays near Operan, Stadshuset and Riddarholmen. Check a fresh nearby street interaction after returning to land.

Run `node tools/verify-mobility.mjs`, `node tools/verify-driving.mjs` and `node tools/verify-game.mjs`. These Node checks use synthetic input or scenes. The mobility suite supplies a cargo adapter and fixture shorelines. Verify the integrated props, boarding views, wake, sounds and frame times in the actual preview. Record emulation and physical-device results separately.

The package checker and game share `src/play/coast.js`. An explicit watercraft needs a navigable water patch, clear approach, dry reachable landing and space to turn. A checked plan takes precedence over runtime suggestions. A legacy package can receive one automatic jet ski after a bounded reachability check. Decorative water, surrounding scenery and water outside playable limits grant no travel rights.
