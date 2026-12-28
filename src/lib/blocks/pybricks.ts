/**
 * The Pybricks names the block editor generates, with their upstream source. Every block maps to
 * one of these calls (ADR 0008); nothing here is guessed.
 *
 * Cited at Pybricks v4.1.3, FW = https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/
 * and its MicroPython, MP = https://github.com/pybricks/micropython/blob/740cbf265cda4d404fef11848e3bdf32fcd24420/
 *
 * Classes and modules
 * - pybricks.hubs.PrimeHub: FW pybricks/hubs/pb_module_hubs.c#L14-L21; its attributes light,
 *   display, speaker, buttons, imu: FW pybricks/hubs/pb_type_primehub.c#L89-L102
 * - pybricks.pupdevices Motor, ColorSensor, ForceSensor, UltrasonicSensor:
 *   FW pybricks/pupdevices/pb_module_pupdevices.c#L15 #L20 #L21 #L38
 * - Motor(port, positive_direction=Direction.CLOCKWISE, ...): FW pybricks/common/pb_type_motor.c#L79-L85
 * - pybricks.parameters Button, Color, Direction, Icon, Port, Stop:
 *   FW pybricks/parameters/pb_module_parameters.c#L11-L32
 * - pybricks.tools wait, StopWatch: FW pybricks/tools/pb_module_tools.c#L418 #L432
 * - math and random are built in on SPIKE Prime: FW bricks/_common/mpconfigport.h#L19 #L25,
 *   MP py/modmath.c#L457, MP extmod/modrandom.c#L258 (randint at #L232-L249). There is no
 *   `numbers` module and no sys.exit (FW bricks/_common/mpconfigport.h#L96), which is why the
 *   generator overrides Blockly's `math_change` and stops a program with `raise SystemExit`.
 *
 * Methods (registration line; signature from the argument parser)
 * - Motor.run(speed): FW pybricks/common/pb_type_motor.c#L494
 * - Motor.run_angle(speed, rotation_angle, then=Stop.HOLD, wait=True): #L497, #L374-L396
 * - Motor.run_target(speed, target_angle, then=Stop.HOLD, wait=True): #L498, #L399-L421
 * - Motor.run_time(speed, time, then=Stop.HOLD, wait=True): #L495, #L320-L343
 * - Motor.stop(), brake(), hold(): #L483, #L484 (#L187-L192), #L490 (#L277-L283)
 * - Motor.reset_angle(angle=None): #L493, #L233-L249
 * - Motor.dc(duty): #L482, #L165-L176
 * - Motor.angle(), speed(): #L491, #L492
 * - hub.light.on(color), off(): FW pybricks/common/pb_type_colorlight_internal.c#L35-L55
 * - hub.display.text(text, on=500, off=50), number(number), icon(icon), off():
 *   FW pybricks/common/pb_type_lightmatrix.c#L321-L342 #L226-L235 #L95-L149 #L172-L179
 * - hub.display.text() shows one character at a time (on for `on` ms, then off for `off` ms) and
 *   the program waits until the last one: FW pybricks/common/pb_type_lightmatrix.c#L285-L340; a
 *   character outside 32 to 126 (English letters, digits and signs) is an error: #L295-L298. The
 *   text is looked at byte by byte (its UTF-8, #L333), so every other letter's first byte is over
 *   126. The check is made in the loop, as each character's turn comes, not beforehand: the ones
 *   before it are shown, each for its on and off time (#L293-L315), and then the error ends the
 *   wait, or the `await` (FW pybricks/tools/pb_type_async.c#L72-L81 #L144-L149), as "ValueError:
 *   Invalid argument" (FW pybricks/util_pb/pb_error.c#L101-L103, FW lib/pbio/src/error.c#L19-L20,
 *   with the messages in full on SPIKE Prime: FW bricks/primehub_f4/mpconfigport.h#L71). The font
 *   has a picture for exactly those 95: FW pybricks/common/pb_type_lightmatrix_fonts.c#L83-L85.
 *   hub.display.char() takes exactly one of them, and is the same error at once: #L67-L81.
 *   ./display-letters.ts says it on the block; ../sim/pybricks.ts does it on the mat
 * - hub.speaker.beep(frequency=500, duration=100): FW pybricks/common/pb_type_speaker.c#L93-L119
 * - hub.buttons.pressed() returns a set of Button: FW pybricks/common/pb_type_keypad.c#L25-L34,
 *   FW pybricks/hubs/pb_type_primehub.c#L45-L62
 * - hub.imu.tilt() returns (pitch, roll) in degrees: FW pybricks/common/pb_type_imu.c#L60-L85
 * - ColorSensor.color(), reflection(), ambient():
 *   FW pybricks/pupdevices/pb_type_pupdevices_colorsensor.c#L113-L124 #L144 #L54-L60
 * - UltrasonicSensor.distance() in mm, 2000 when nothing is in range:
 *   FW pybricks/pupdevices/pb_type_pupdevices_ultrasonicsensor.c#L36-L39
 * - ForceSensor.force() (newtons), pressed(force=3), touched():
 *   FW pybricks/pupdevices/pb_type_pupdevices_forcesensor.c#L90 #L68-L85 #L33-L43
 * - wait(time) in ms: FW pybricks/tools/pb_module_tools.c#L69-L105
 * - StopWatch.time(), reset(): FW pybricks/tools/pb_type_stopwatch.c#L78-L79
 *
 * Behaviour the generator relies on
 * - Stop raises SystemExit in the program, so `finally` runs and the motors stop:
 *   FW bricks/_common/micropython.c#L44-L56 #L78-L82
 * - The centre button is the stop button on SPIKE Prime, so no block reads it:
 *   FW lib/pbio/platform/prime_hub_f4/pbsysconfig.h#L12
 *
 * The simple blocks (ADR 0010, ./simple-generator.ts) also use
 * - pybricks.robotics.DriveBase: FW pybricks/robotics/pb_module_robotics.c#L18, built for SPIKE
 *   Prime with the gyro option: FW bricks/primehub_f4/mpconfigport.h#L59-L60
 * - DriveBase(left_motor, right_motor, wheel_diameter, axle_track), sizes in mm (stored in µm):
 *   FW pybricks/robotics/pb_type_drivebase.c#L61-L80, FW lib/pbio/src/drivebase.c#L269-L279
 * - DriveBase.straight(distance) in mm, turn(angle) in degrees, both waiting by default:
 *   pb_type_drivebase.c#L133-L152 #L155-L175; drive(speed, turn_rate): #L296-L312;
 *   stop() coasts: #L106-L117; brake(): #L315-L326; the method table: #L477-L496
 * - A positive turn is clockwise seen from above (to the right): the heading is
 *   (left - right) / 2 of the wheel angles, FW lib/pbio/src/drivebase.c#L146-L151
 * - DriveBase.settings() returns (straight_speed, straight_acceleration, turn_rate,
 *   turn_acceleration); with keywords it sets them: pb_type_drivebase.c#L404-L447. A speed below
 *   a small minimum (about 5 mm/s or 5 °/s with SPIKE wheels), such as 0, is refused:
 *   FW lib/pbio/src/drivebase.c#L997-L1017, FW lib/pbio/src/trajectory.c#L130-L140
 * - Default speeds: 40 % of the top speed straight, 33 % turning:
 *   FW lib/pbio/src/drivebase.c#L76-L78 #L105-L108
 * - DriveBase.distance_control and heading_control: pb_type_drivebase.c#L468-L471; Motor.control:
 *   FW pybricks/common/pb_type_motor.c#L465; Control.limits() returns (speed, acceleration,
 *   torque), the speed being the top speed: FW pybricks/common/pb_type_control.c#L83-L105
 * - Motor.run_angle(speed, angle) turns the other way for a negative angle:
 *   FW lib/pbio/src/servo.c#L746-L777, FW lib/pbio/src/control.c#L627-L631; with speed 0 it
 *   ends at once: servo.c#L769-L774. Motor.brake(), run_time(): pb_type_motor.c#L484 #L495
 * - A motor command or stop also stops the drive base that uses the motor:
 *   servo.c#L548-L552
 * - Motor.run_target(speed, target_angle) ("motor … go to position", added 2026-12-03): "The speed
 *   sign is ignored. It always goes in the direction needed to read the target angle", and with
 *   then=Stop.HOLD it holds there: FW lib/pbio/src/servo.c#L684-L696
 * - Several motors at once (⊕ on "motor … run for", ADR 0010 amendment of 2026-11-29): with
 *   wait=False, run_time() and run_angle() start the motor and return at once ("Old way to do
 *   parallel movement is to start and not wait on anything"): pb_type_motor.c#L336-L339
 *   #L389-L392; Motor.done() is true when the motor has finished its command: #L446-L451, in the
 *   method table at #L500
 * - hub.display.icon() takes 5 rows of 5 brightness values, 0 to 100:
 *   FW pybricks/common/pb_type_lightmatrix.c#L95-L149; pixel(row, column, brightness=100):
 *   #L270-L282; the method table: #L347 #L352
 * - pixel() with a place that is no light (ADR 0010, amendment of 2026-12-26): out of range,
 *   "nothing will happen", and it is no error: FW lib/pbio/src/light/light_matrix.c
 *   #L62-L66 #L185-L210. But a fraction is cut towards 0 first (pb_type_lightmatrix.c#L279, FW
 *   pybricks/util_mp/pb_obj_helper.c#L19-L24), and the number is then handed over as a uint8_t (FW
 *   lib/pbio/include/pbio/light_matrix.h#L48), which keeps its last 8 bits: 256 is 0 again, so
 *   pixel(256, 0) lights the top left light, and so does pixel(-0.5, 0). The brightness is cut to 0
 *   to 100: pb_obj_helper.c#L53-L77. So the block checks the place itself (light_at() in
 *   ./simple-generator.ts)
 * - round(x) gives a whole number, a half to the even one (nearbyint; 2.5 is 2, 3.5 is 4), as the
 *   "round" block does: MP py/modbuiltins.c#L461-L511, in the module at #L734
 * - hub.speaker.volume(volume), 0 to 100: FW pybricks/common/pb_type_speaker.c#L46-L60 #L332
 * - Speeds, angles, distances and times may be floats; they are cut to whole numbers:
 *   FW pybricks/util_mp/pb_obj_helper.c#L18-L24, floats being on for SPIKE Prime:
 *   FW bricks/primehub_f4/mpconfigport.h#L70, FW bricks/_common/mpconfigport.h#L106-L110
 * - min, max and abs are built in: FW bricks/_common/mpconfigport.h#L86,
 *   MP py/modbuiltins.c#L680 #L722-L723; math.pi: MP py/modmath.c#L392, math being on with
 *   floats: FW bricks/_common/mpconfigport.h#L19
 * - Finding the robot's place ("move … until … sees …", "set the line" and "follow the line",
 *   ADR 0021; their helpers are ../robots/line-program.ts, whose header cites the same lines):
 *   DriveBase.distance(), the distance driven in mm: pb_type_drivebase.c#L342-L351, in the method
 *   table at #L485, FW lib/pbio/src/drivebase.c#L846-L869. drive(), brake(), settings(),
 *   ColorSensor.reflection() and color(), hub.speaker.beep() and wait() are cited above. Black is
 *   not among the colours color() detects by default (FW lib/pbio/src/color/color_map.c#L50-L57),
 *   so the line is found with reflection(), and "sees" offers only color()'s default colours
 *   (SENSOR_COLOR_OPTIONS). "follow the line" steers with drive(speed, turn_rate) every 10 ms,
 *   a positive turn rate turning clockwise (both cited above); its steering rule is ordinary
 *   control, not Pybricks behaviour. "follow the line between …" (the amendment of 2026-11-30)
 *   uses only the same calls; that it steers so both sensors read alike is ordinary control too
 * - "square up on the wall" (ADR 0021, D6; its helper is ../robots/wall-program.ts, whose header
 *   cites the same lines) pushes both wheel motors with Motor.dc(duty), then brake(), both cited
 *   above. dc() sets a voltage worked out from the duty percentage, not a speed:
 *   pb_type_motor.c#L164-L176. dc() and brake() first stop the drive base that uses the motor:
 *   FW lib/pbio/src/dcmotor.c#L214-L226. The duty's sign follows the motor's positive direction
 *   (FW lib/pbio/src/dcmotor.c#L188-L191), as the drive base's distance does, the average of its
 *   two motors (FW lib/pbio/src/drivebase.c#L140-L144), so a positive duty pushes forward and a
 *   negative one backward. Then DriveBase.reset(distance=0, angle=0): pb_type_drivebase.c#L46-L58,
 *   in the method table at #L489; it stops the motors and sets the distance and angle it reports
 *   from now on, and the hub's heading too when the drive base uses the gyro:
 *   FW lib/pbio/src/drivebase.c#L893-L936. wait() is cited above. That the robot comes to lie
 *   flat against the wall is mechanics, not Pybricks behaviour
 * - "line up on the line" (ADR 0021, 14c; its helper is ../robots/line-program.ts, whose header
 *   cites the same lines) runs each wheel motor with Motor.run(speed), cited above:
 *   pb_type_motor.c#L263-L274. It keeps running until another command (FW
 *   lib/pbio/src/servo.c#L630-L633), and it first stops the drive base that uses the motor:
 *   servo.c#L603-L607. A positive speed turns the motor in its positive direction, as the drive
 *   base sets its wheels up: the servo gives its tacho and its DC motor the direction it was set
 *   up with (servo.c#L337 #L343), the tacho counts the angle that way (FW
 *   lib/pbio/src/tacho.c#L38-L41) and the DC motor drives that way (FW
 *   lib/pbio/src/dcmotor.c#L188-L191), so a positive speed moves a wheel forward and a negative
 *   one backward. A speed that is a float is cut to a whole number (cited above). While the
 *   wheels run on their own, DriveBase.distance() is still the average of the two motors (cited
 *   above), so the search stops after LINE_SEARCH_MM. Then brake() and DriveBase.reset(), both
 *   cited above; ColorSensor.reflection(), hub.speaker.beep() and wait() are cited above too. How
 *   each wheel heads for the line's edge (slower as its sensor reads nearer halfway) is ordinary
 *   control, not Pybricks behaviour
 * - "motor … run … until it stalls" (ADR 0020) makes Motor.run_until_stalled(speed,
 *   then=Stop.COAST, duty_limit=None): pb_type_motor.c#L345-L371, in the method table at #L496.
 *   It starts the same endless run as Motor.run(speed) (FW lib/pbio/src/servo.c#L665-L666; run():
 *   pb_type_motor.c#L264-L273, servo.c#L630-L633), so ↺ gives it -speed as "motor … start" does
 *   (a negative speed turns the motor the other way, cited above for "line up on the line"). It
 *   adds stalling as the run's goal (servo.c#L658-L682): it is done when the motor stalls (FW
 *   lib/pbio/src/control.c#L101-L104), then does `then` (servo.c#L671-L673). The block gives
 *   Stop.HOLD (FW pybricks/parameters/pb_type_stop.c#L38-L42, "actively hold the motor in place":
 *   FW lib/pbio/include/pbio/control.h#L39-L40), which after a run like this one holds the motor
 *   where it is (control.c#L369-L377). The program waits (pb_type_motor.c#L369, #L307-L317), and
 *   the call gives the angle where the motor stopped (#L297-L305), which the block leaves unused.
 *   duty_limit is a percentage, cut to 0 to 100 (FW pybricks/util_mp/pb_obj_helper.c#L61-L77), of
 *   the battery's voltage (FW lib/pbio/src/battery.c#L71-L74), turned into the most torque the
 *   motor may use for this run (pb_type_motor.c#L356-L363, servo.c#L678-L679); without it, the
 *   motor's full torque (pb_type_motor.c#L361-L363)
 * - "motor … is stalled" makes Motor.stalled(): pb_type_motor.c#L436-L444, in the method table at
 *   #L499. A motor under control is stalled when "the controller cannot maintain the target speed
 *   or position while using maximum allowed torque" (servo.c#L809-L812 #L828-L833): it turns
 *   slower than 20 °/s while it is told to turn, for 200 ms (servo.c#L269-L270, FW
 *   lib/pbio/src/integrator.c#L110-L134 #L278-L309). That a claw, an arm or a wheel is stopped by
 *   something is mechanics, not Pybricks behaviour
 * - "the robot is stuck" (ADR 0020) makes DriveBase.stalled(): FW
 *   pybricks/robotics/pb_type_drivebase.c#L393-L401, in the method table at #L491. While the drive
 *   base drives (as after "start moving"), it is stalled when its distance control or its heading
 *   control is (FW lib/pbio/src/drivebase.c#L1060-L1071), each by the same rule as a motor (FW
 *   lib/pbio/src/control.c#L851-L864, the integrator cited above); otherwise when either wheel's
 *   motor is (drivebase.c#L1073-L1089). That a wall or a heavy object stops the robot is
 *   mechanics, not Pybricks behaviour
 *
 * The Controller blocks (ADR 0012, ./controller-generator.ts) also use
 * (XB = FW pybricks/iodevices/pb_type_iodevices_xbox_controller.c)
 * - pybricks.iodevices.XboxController: FW pybricks/iodevices/pb_module_iodevices.c#L94-L95, on for
 *   SPIKE Prime: FW bricks/primehub_f4/mpconfigport.h#L42
 * - XboxController(joystick_deadzone=10, name=None, timeout=10000, connect=True): XB#L417-L421;
 *   timeout in ms (None: no limit): XB#L437; on SPIKE Prime a failed attempt is tried once more
 *   after 2 s: XB#L295-L301. Not found in time: OSError(ETIMEDOUT),
 *   FW lib/pbio/drv/bluetooth/bluetooth_btstack.c#L918, FW pybricks/util_pb/pb_error.c#L131.
 *   It may not be made once tasks run (multitask): XB#L423, FW pybricks/tools/pb_module_tools.c
 *   #L47-L51
 * - Connecting (the Setup lines, ADR 0012 amendment of 2026-11-08):
 *   - a controller still connected from the last run is used at once: XB#L451-L466; it stays
 *     connected when a program ends: FW CHANGELOG.md#L341-L342 (v4.0.0b6);
 *   - a controller that is just turned on, not in pairing mode, is found too, and Pybricks' own
 *     comment says it connects only if this hub was its most recent connection: XB#L140-L153;
 *   - the hub pairs afresh on every connection (it deletes the old bond first):
 *     FW lib/pbio/drv/bluetooth/bluetooth_btstack.c#L963-L971;
 *   - connected but not allowed to read the buttons: OSError "Connected, but not allowed to read
 *     buttons. Try putting the controller in pairing mode.": XB#L366-L380
 * - hub.light.blink(color, durations), durations in ms, repeated: FW pybricks/common/
 *   pb_type_colorlight_internal.c#L57-L92. It keeps blinking while the program waits for the
 *   controller: the animation is a process of the hub's own (FW lib/pbio/src/light/animation.c
 *   #L33-L42 #L53-L68), and a waiting call keeps running the processes
 *   (FW pybricks/tools/pb_type_async.c#L144-L148, FW bricks/_common/mpconfigport.h#L172-L185)
 * - joystick_left(), joystick_right() return (x, y), each -100 to 100, y counted up from the
 *   bottom (the raw axis is turned over): XB#L515-L545. triggers() returns (left, right), 0 to
 *   100: XB#L547-L555. The method table: XB#L635-L647
 * - buttons.pressed() returns the set of pressed Buttons, with the D-pad as UP, DOWN, LEFT, RIGHT
 *   (two at once on a diagonal): XB#L175-L257 (the D-pad at #L234-L254); the buttons attribute:
 *   XB#L650-L653, Keypad.pressed: FW pybricks/common/pb_type_keypad.c#L25-L29
 * - Button members LEFT, RIGHT, UP, DOWN, A, B, X, Y, LB, RB, VIEW, MENU, GUIDE, LJ, RJ:
 *   FW pybricks/parameters/pb_type_button.c#L23-L24 #L31-L32 #L39-L49
 * - Reading a controller that went away raises OSError(ENODEV): XB#L164-L173,
 *   FW pybricks/util_pb/pb_error.c#L115
 * - rumble(power=100, duration=200, count=1, delay=100), durations in ms (10 ms steps, at most
 *   2.5 s), waiting only for the command to be sent: XB#L568-L633, #L394-L403
 * - print() never blocks the program for a missing link: without a connected computer the text
 *   is dropped: FW bricks/_common/mphalport.c#L61-L83, FW lib/pbio/sys/host.c#L345-L373
 * - Motor.hold(): pb_type_motor.c#L490; dict.get(key, default): MP py/objdict.c#L339 #L600
 *
 * The Messages blocks (ADR 0026 D3, ./messages.ts) use the hub's radio
 * (BR = FW pybricks/messaging/pb_type_ble_radio.c):
 * - pybricks.messaging.BLERadio: FW pybricks/messaging/pb_module_messaging.c#L38-L49, on for
 *   SPIKE Prime: FW bricks/primehub_f4/mpconfigport.h#L46; not on the EV3:
 *   FW bricks/ev3/mpconfigport.h#L47
 * - BLERadio(broadcast_channel=None, observe_channels=[]): BR#L576-L581; channels 0 to 255:
 *   BR#L533-L556; with channels to observe it starts observing as it is made, which may not
 *   happen once tasks run: BR#L566-L571, FW pybricks/tools/pb_module_tools.c#L47-L51. So the
 *   radio is made in Setup, before run_task
 * - broadcast(data): one value (True, False, int, float, str or bytes) or a tuple of them,
 *   encoded to at most 26 bytes; one value takes a byte that says so and a byte for its type and
 *   size: BR#L40-L41 #L165-L250 #L274-L321. So a word of at most 24 bytes fits. The hub keeps
 *   sending the data until the next broadcast: FW lib/pbio/drv/bluetooth/bluetooth_btstack.c
 *   #L1240-L1241 (every 30 ms). Inside run_task it gives something to await: BR#L252-L259
 * - observe(channel): the last data heard on the channel, in the form it was sent, or None when
 *   nothing came for 1 s; it returns at once: BR#L40 #L413-L481. A channel not given to
 *   observe_channels raises ValueError: BR#L413-L420
 *
 * The "Where am I" blocks (ADR 0027, ./navigator.ts) keep track of where the robot is:
 * - hub.imu.heading() is the hub's 3D heading: FW pybricks/common/pb_type_imu.c#L299-L303,
 *   FW lib/pbio/src/imu.c#L686-L688; it is positive clockwise, the angle of the hub's x axis as
 *   atan2(−y, x) in the horizontal plane: FW lib/pbio/src/imu.c#L240-L262. So the navigator
 *   negates its changes for the mat's counter-clockwise degrees. hub.imu.reset_heading() is
 *   refused while a drive base uses the gyro (FW pybricks/common/pb_type_imu.c#L320-L335), so the
 *   navigator never resets it: it keeps the heading it started from
 * - DriveBase.use_gyro(True) makes the drive base use that same 3D heading:
 *   FW pybricks/robotics/pb_type_drivebase.c#L448-L465; its heading, for its control and for
 *   angle(), is then the gyro's: FW lib/pbio/src/drivebase.c#L180-L189 #L855-L869. So turn()
 *   turns by the gyro, and straight() holds the gyro's heading
 * - DriveBase.distance(): the distance driven, mm, read at once (the wheels', with or without the
 *   gyro): pb_type_drivebase.c#L342-L351, FW lib/pbio/src/drivebase.c#L855-L869
 * - math.sqrt, cos, sin, atan2, radians and degrees (math is on, above): MP py/modmath.c#L99
 *   #L141 #L143 #L152-L163 #L313-L323, in the module at #L398 #L415-L416 #L421 #L437-L438.
 *   MicroPython's math has no hypot, so the navigator works out a distance with sqrt
 *
 * A program in tabs (ADR 0013, ./generator.ts, ./functions.ts) is several modules in one upload:
 * - The upload is a list of (size, name, .mpy); the hub runs the first as __main__ and imports
 *   the others by name: FW bricks/_common/micropython.c#L141-L180 #L241-L245 (and
 *   ../pybricks/mpy.ts).
 * - `import name` looks in this order: modules already loaded, the hub's built-in modules, then
 *   the program's modules; relative imports are refused: FW bricks/_common/micropython.c
 *   #L443-L481, #L504. So a tab may not take a built-in module's name (./tabs.ts).
 * - A program module is made and registered as loaded before its code runs:
 *   FW bricks/_common/micropython.c#L472-L477, MP py/objmodule.c#L122-L144. So two tabs that
 *   import each other get each other's module, and `other.function()` works once both have run;
 *   the generator writes calls between tabs that way, never `from tab import name`.
 * - `from module import name` copies the name's value from the module once: MP py/runtime.c
 *   #L1551-L1563. So a tab changes a motor's speed through its module
 *   (`setup.motor_a_speed = ...`), and every tab sees the new value.
 * - `module.name = value` stores into the module's own names unless the module's dict is fixed
 *   (a built-in module): MP py/objmodule.c#L85-L111; a program module gets a new dict
 *   (#L134). So `setup.score += 1` changes a shared variable for every tab (./shared.ts), and
 *   `setup.motor_a_speed = ...` works the same way.
 */

export type Option = readonly [label: string, value: string];

/** Port.A-F: FW pybricks/parameters/pb_type_port.c#L98-L113 */
export const PORTS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
export type PortName = (typeof PORTS)[number];

/** Direction members: FW pybricks/parameters/pb_type_direction.c#L27-L28 */
export const DIRECTION_OPTIONS: readonly Option[] = [
  ['clockwise', 'CLOCKWISE'],
  ['counterclockwise', 'COUNTERCLOCKWISE'],
];

/**
 * What a motor does when a move ends. Stop members: FW pybricks/parameters/pb_type_stop.c#L51-L56
 */
export const THEN_OPTIONS: readonly Option[] = [
  ['hold', 'HOLD'],
  ['brake', 'BRAKE'],
  ['coast', 'COAST'],
];

/**
 * How hard a new "motor … run … until it stalls" block may push, in %: the duty_limit it gives
 * Motor.run_until_stalled() (cited in the header). MatPilot's choice, a gentle push for a claw.
 */
export const STALL_STRENGTH_DEFAULT = 40;

/** Colour names for the hub light. Color members: FW pybricks/parameters/pb_type_color.c#L143-L160 */
export const LIGHT_COLOR_OPTIONS: readonly Option[] = [
  ['red', 'RED'],
  ['orange', 'ORANGE'],
  ['yellow', 'YELLOW'],
  ['green', 'GREEN'],
  ['cyan', 'CYAN'],
  ['blue', 'BLUE'],
  ['violet', 'VIOLET'],
  ['magenta', 'MAGENTA'],
  ['white', 'WHITE'],
];

/**
 * The colours ColorSensor.color() reports by default:
 * FW lib/pbio/src/color/color_map.c#L49-L59
 */
export const SENSOR_COLOR_OPTIONS: readonly Option[] = [
  ['red', 'RED'],
  ['yellow', 'YELLOW'],
  ['green', 'GREEN'],
  ['blue', 'BLUE'],
  ['white', 'WHITE'],
  ['no colour', 'NONE'],
];

/** A subset of the built-in icons. Icon names: FW pybricks/parameters/pb_type_icon.c#L19-L238 */
export const ICON_OPTIONS: readonly Option[] = [
  ['happy', 'HAPPY'],
  ['sad', 'SAD'],
  ['heart', 'HEART'],
  ['arrow up', 'ARROW_UP'],
  ['arrow down', 'ARROW_DOWN'],
  ['arrow left', 'ARROW_LEFT'],
  ['arrow right', 'ARROW_RIGHT'],
  ['tick', 'TRUE'],
  ['cross', 'FALSE'],
  ['square', 'SQUARE'],
  ['circle', 'CIRCLE'],
  ['full', 'FULL'],
];

/**
 * Hub buttons a program may read. The centre button is the stop button (see the header), so it is
 * left out. Prime Hub buttons: FW pybricks/hubs/pb_type_primehub.c#L45-L62
 */
export const BUTTON_OPTIONS: readonly Option[] = [
  ['left', 'LEFT'],
  ['right', 'RIGHT'],
  ['Bluetooth', 'BLUETOOTH'],
];

/** The pitch and roll of hub.imu.tilt(), by index. */
export const TILT_OPTIONS: readonly Option[] = [
  ['pitch', '0'],
  ['roll', '1'],
];

/** Device kinds. Each is a Blockly variable type, a Python class, and a setup block. */
export const DEVICES = {
  Motor: {
    pythonClass: 'Motor',
    setupBlock: 'mp_setup_motor',
    defaultName: 'motor',
    label: 'motor',
    /** Ports tried first for a new device: the maintainer's bench layout. */
    preferredPorts: ['A', 'B', 'C'],
  },
  ColorSensor: {
    pythonClass: 'ColorSensor',
    setupBlock: 'mp_setup_color_sensor',
    defaultName: 'colour sensor',
    label: 'colour sensor',
    preferredPorts: ['D'],
  },
  UltrasonicSensor: {
    pythonClass: 'UltrasonicSensor',
    setupBlock: 'mp_setup_ultrasonic_sensor',
    defaultName: 'distance sensor',
    label: 'distance sensor',
    preferredPorts: ['E'],
  },
  ForceSensor: {
    pythonClass: 'ForceSensor',
    setupBlock: 'mp_setup_force_sensor',
    defaultName: 'touch sensor',
    label: 'touch sensor',
    preferredPorts: ['F'],
  },
} as const satisfies Record<
  string,
  {
    pythonClass: string;
    setupBlock: string;
    defaultName: string;
    label: string;
    preferredPorts: readonly PortName[];
  }
>;

export type DeviceType = keyof typeof DEVICES;
export const DEVICE_TYPES = Object.keys(DEVICES) as DeviceType[];

export function isDeviceType(type: string): type is DeviceType {
  return type in DEVICES;
}
