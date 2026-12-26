/**
 * A simulated `pybricks` package (ADR 0016, step 7c), in Python, for MicroPython running in the
 * page: the same names the generated programs import (the list and its citations are in
 * ../blocks/pybricks.ts), each handing its work to the simulation (./bridge.ts, imported as
 * `_sim`). The constant lists come from the blocks' own option lists, so a colour, icon or button a
 * block offers always exists here.
 *
 * Calls that only read (an angle, a sensor, the timer) cost 1 ms of virtual time, so a loop that
 * only reads still moves the clock on, as on the hub. Sensors read the mat (./sensors.ts): the
 * colour sensor its picture, the distance sensor its edges and solid objects, the touch sensor
 * what it is pressed against.
 * Values come back as Pybricks v4.1 gives them: reflection and ambient light with one decimal,
 * the others as whole numbers (./sensors.ts).
 *
 * The package reaches the simulation through `_sim.py` (made by `simModule`), which calls the
 * JavaScript module `_simjs` and, once the simulation has halted (the time limit, or something the
 * mat cannot run), raises SystemExit: what the hub's stop button raises, so the program's
 * `finally` runs and stops its motors (FW bricks/_common/micropython.c#L44-L56, cited in
 * ../blocks/pybricks.ts). A JavaScript exception cannot do this: MicroPython's WebAssembly port
 * ends the whole run on one, without running `finally`.
 *
 * The Xbox controller is a recording (../controller/tape.ts, ADR 0022 unit 8) when the run has
 * one: connecting succeeds at once, and the sticks, triggers and buttons read as the recording
 * says at that moment, in the ranges Pybricks gives them (cited in ../blocks/pybricks.ts). Its
 * dead zone is not applied: a recording's values are whole pushes, never a stick's drift. Rumble
 * does nothing. Without a recording, the program cannot run on the mat.
 *
 * Tasks (ADR 0025, step 15a): `run_task` and `multitask` run coroutines as Pybricks v4.1.3 does,
 * on the virtual clock (`_tasks.py`, `tools.py`). Inside `run_task` every move, wait, sound
 * and sensor read gives something to `await`; outside, the same call blocks, as before. The
 * firmware's rules, each cited where it is used below:
 * - one switch decides it, set while `run_task` runs
 *   (FW [pb_module_tools.c#L39-L45](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_module_tools.c#L39-L45),
 *   [pb_type_async.c#L104-L151](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_type_async.c#L104-L151));
 * - `multitask` steps every unfinished task once a round, in order; with race the first to
 *   finish ends it and the others are closed; an error in one closes the others and is raised;
 *   it returns a tuple, None for the cancelled
 *   (FW [pb_type_task.c#L46-L162](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_type_task.c#L46-L162));
 * - a move whose task is closed stops its motor, coasting
 *   (FW [pb_type_motor.c#L307-L317](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_motor.c#L307-L317),
 *   [pb_type_drivebase.c#L105-L130](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/robotics/pb_type_drivebase.c#L105-L130));
 * - a newer command on the same motor or drive base takes over, and the older await ends at
 *   once without stopping it; run(), hold(), track_target() and reset_angle() end it too
 *   (FW [pb_type_motor.c#L246-L280](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_motor.c#L246-L280),
 *   [pb_type_async.c#L14-L64](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_type_async.c#L14-L64));
 * - devices are made before `run_task`: inside it their constructors raise
 *   (FW [pb_module_tools.c#L47-L51](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_module_tools.c#L47-L51));
 * - a sensor read with fresh data is done at once without giving the other tasks a turn, and a
 *   force sensor's read takes one turn
 *   (FW [pb_type_async.c#L72-L90](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_type_async.c#L72-L90),
 *   [pb_type_async.c#L153-L205](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_type_async.c#L153-L205)).
 * The hub's loop has no clock of its own; here each round of `run_task` takes 5 ms of virtual
 * time, the engine's step (./engine.ts), so `wait(1)` inside a task takes up to 5 ms.
 *
 * The gyro (ADR 0027, step 17a; how it moves is in ./engine.ts's header): `hub.imu.heading()` is
 * the heading the robot really turned, as a float
 * ([pb_type_imu.c#L299-L303](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_imu.c#L299-L303));
 * `reset_heading(angle)` needs its angle, and raises OSError while a drive base that uses the gyro
 * is driving or holding
 * ([pb_type_imu.c#L320-L335](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_imu.c#L320-L335));
 * `DriveBase.use_gyro(use_gyro)` turns the drive base's gyro on or off
 * ([pb_type_drivebase.c#L450-L464](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/robotics/pb_type_drivebase.c#L450-L464));
 * `DriveBase.reset(distance=0, angle=0)` takes both
 * ([pb_type_drivebase.c#L46-L58](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/robotics/pb_type_drivebase.c#L46-L58)).
 * The other IMU readings stay those of a hub lying still and flat.
 *
 * Step by step (ADR 0028, step 18b): the marked copy of a block program
 * (../blocks/generator.ts, `SteppedProgram`) calls `_mp_step(n, …)` before each block's code, a
 * builtin that `_steps.py` installs when the runner asks (./runner.ts). It notes the step, the
 * part running it (`_tasks._part`, the name the timeline uses) and the variables that changed,
 * with one call into the simulation that only reads: it takes no virtual time, never raises
 * after the halt, and gives no other part a turn (it is nothing to await). This package's other
 * code is the same for every run; only `_part` is kept, and nothing reads it but the steps.
 */
import { XBOX_BUTTONS } from '../controller/xbox';
import {
  BUTTON_OPTIONS,
  ICON_OPTIONS,
  LIGHT_COLOR_OPTIONS,
  PORTS,
  SENSOR_COLOR_OPTIONS,
} from '../blocks/pybricks';

const unique = (names: readonly string[]) => [...new Set(names)];
const members = (kind: string, names: readonly string[]) =>
  names.map((name) => `    ${name} = _Const('${kind}', '${name}')`).join('\n');

/** Pybricks' colours, and any the blocks offer. */
const COLORS = unique([
  'RED',
  'ORANGE',
  'YELLOW',
  'GREEN',
  'CYAN',
  'BLUE',
  'VIOLET',
  'MAGENTA',
  'WHITE',
  'GRAY',
  'BLACK',
  'NONE',
  ...LIGHT_COLOR_OPTIONS.map(([, value]) => value),
  ...SENSOR_COLOR_OPTIONS.map(([, value]) => value),
]);
const ICONS = unique(['UP', 'DOWN', 'LEFT', 'RIGHT', ...ICON_OPTIONS.map(([, value]) => value)]);
const BUTTONS = unique([
  'LEFT',
  'RIGHT',
  'CENTER',
  'BLUETOOTH',
  ...BUTTON_OPTIONS.map(([, value]) => value),
  ...XBOX_BUTTONS.map((button) => button.python),
]);

const PARAMETERS = `class _Const:
    def __init__(self, kind, name):
        self._kind = kind
        self.name = name

    def __repr__(self):
        return self._kind + '.' + self.name

    def __eq__(self, other):
        return isinstance(other, _Const) and other._kind == self._kind and other.name == self.name

    def __hash__(self):
        return hash(self._kind + '.' + self.name)


class Port:
${members('Port', PORTS)}


class Direction:
${members('Direction', ['CLOCKWISE', 'COUNTERCLOCKWISE'])}


class Stop:
${members('Stop', ['COAST', 'COAST_SMART', 'BRAKE', 'HOLD', 'NONE'])}


class Color:
${members('Color', COLORS)}


class Icon:
${members('Icon', ICONS)}


class Button:
${members('Button', BUTTONS)}


class Side:
${members('Side', ['TOP', 'BOTTOM', 'FRONT', 'BACK', 'LEFT', 'RIGHT'])}
`;

const TASKS = `import _sim

# Whether run_task is running: inside it, moves, waits, sounds and sensor reads are awaitable.
_loop = [False]
# The virtual time each round of run_task takes, ms (the engine's step).
ROUND_MS = 5
# In a team of robots (ADR 0026), each time a task gives the others a turn it tells the team's
# runner what it waits for: a time, a move to end, a stall, or just the next round. The runner
# then runs this robot's task again only when that may have happened (../sim/team.ts).
_TEAM = _sim.team()
# How many times a task has said what it waits for: a yield that said nothing waits a round.
_wakes = [0]
# The part running now, by its function's name ('main', 'part_1', 'when_1'), for a run's steps
# (ADR 0028); None outside run_task.
_part = [None]


def name(task):
    # MicroPython prints a coroutine as <generator object 'part_1' at 0x...>.
    text = repr(task)
    start = text.find("'")
    end = text.find("'", start + 1)
    return text[start + 1:end] if start >= 0 and end > start else '?'


def wake_on(kind, arg=0):
    _wakes[0] += 1
    if _TEAM:
        _sim.wake_on(kind, arg)


def active():
    return _loop[0]


def blocking_only():
    if _loop[0]:
        raise RuntimeError('This can only be called before multitasking starts.')


class Owner:
    # A motor's, drive base's or speaker's newest await: a newer command ends an older one.
    def __init__(self):
        self.op = None


def until(done, close=None, owner=None, result=None, kind='round', arg=0):
    # Yields a round at a time until done(); ended early, without stopping, by a newer command
    # on the same owner; closed (its task cancelled), it calls close(). kind and arg say what
    # done() waits for, for a team's runner (wake_on).
    token = object()
    if owner is not None:
        owner.op = token
    try:
        while True:
            if owner is not None and owner.op is not token:
                return None
            if done():
                break
            wake_on(kind, arg)
            yield
    except GeneratorExit:
        if close is not None and (owner is None or owner.op is token):
            close()
        raise
    return result() if result is not None else None


def now_value(value):
    # Done at once, without a turn for the other tasks.
    return value
    yield


def after_one(value):
    wake_on('round')
    yield
    return value


def wait_until(end):
    # wait(0) gives the other tasks exactly one turn.
    wake_on('time', end)
    yield
    while _sim.now() < end:
        wake_on('time', end)
        yield


class TeamHandover(BaseException):
    # In a team of robots (research, ADR 0026): run_task hands its task to the team's runner,
    # which runs every robot's task a round at a time on one clock (../sim/team.ts).
    pass


_main = [None]


def handover(task):
    _main[0] = task
    _loop[0] = True
    _part[0] = name(task)
    raise TeamHandover()


def step():
    # One round of the task handed over; True when it has ended.
    before = _wakes[0]
    try:
        _main[0].send(None)
    except StopIteration:
        _loop[0] = False
        return True
    if _wakes[0] == before:
        wake_on('round')
    return False
`;

const TOOLS = `import _sim
from pybricks import _tasks


def wait(time):
    if _tasks.active():
        return _tasks.wait_until(_sim.now() + time)
    _sim.wait(time)


def run_task(task=None):
    if task is None:
        return _tasks.active()
    if _tasks.active():
        raise RuntimeError('Run loop already active.')
    if _sim.team():
        _tasks.handover(task)
    _tasks._loop[0] = True
    _tasks._part[0] = _tasks.name(task)
    try:
        while True:
            try:
                task.send(None)
            except StopIteration:
                return None
            _sim.wait(_tasks.ROUND_MS)
    finally:
        _tasks._loop[0] = False
        _tasks._part[0] = None


def multitask(*coroutines, **race):
    # One keyword argument, whatever its name, is race (the firmware reads it so).
    return _multitask(list(coroutines), len(race) == 1 and bool(list(race.values())[0]))


# Each multitask's number, for the run's timeline (the page draws each part's span).
_groups = [0]


def _multitask(tasks, race):
    results = [None] * len(tasks)
    done = [False] * len(tasks)
    _groups[0] += 1
    group = _groups[0]
    names = [_tasks.name(task) for task in tasks]
    _sim.task_event('start', group, ','.join(names), race)
    try:
        while True:
            won = False
            for i in range(len(tasks)):
                if done[i]:
                    continue
                before = _tasks._wakes[0]
                # The part that runs now, for a run's steps; the one around it again after.
                outer = _tasks._part[0]
                _tasks._part[0] = names[i]
                try:
                    tasks[i].send(None)
                except StopIteration as stop:
                    done[i] = True
                    _sim.task_event('end', group, i, 'done')
                    results[i] = stop.args[0] if stop.args else None
                    if race:
                        won = True
                        break
                    continue
                finally:
                    _tasks._part[0] = outer
                # A task that gave a turn without saying what it waits for waits a round.
                if _tasks._wakes[0] == before:
                    _tasks.wake_on('round')
            # With race, only a winner ends it (so no coroutines at all never ends, as on the hub).
            if won if race else all(done):
                break
            yield
    except BaseException:
        for i in range(len(tasks)):
            if not done[i]:
                tasks[i].close()
                _sim.task_event('end', group, i, 'cut')
        raise
    if race:
        for i in range(len(tasks)):
            if not done[i]:
                tasks[i].close()
                _sim.task_event('end', group, i, 'cut')
    return tuple(results)


class StopWatch:
    def __init__(self):
        self._start = _sim.now()
        self._paused = None

    def time(self):
        _sim.tick()
        now = self._paused if self._paused is not None else _sim.now()
        return int(now - self._start)

    def reset(self):
        self._start = _sim.now()
        if self._paused is not None:
            self._paused = self._start

    def pause(self):
        if self._paused is None:
            self._paused = _sim.now()

    def resume(self):
        if self._paused is not None:
            self._start += _sim.now() - self._paused
            self._paused = None
`;

const PUPDEVICES = `import _sim
from pybricks import _tasks
from pybricks.parameters import Color, Direction, Stop


class _Control:
    def __init__(self, port):
        self._port = port

    def limits(self, *args):
        return (round(_sim.limit_speed(self._port)), round(_sim.limit_acceleration(self._port)), 0)


class _Lights:
    def on(self, *args):
        pass

    def off(self):
        pass


class Motor:
    def __init__(self, port, positive_direction=Direction.CLOCKWISE, gears=None, reset_angle=True, profile=None):
        _tasks.blocking_only()
        self._port = port.name
        _sim.motor_new(self._port, positive_direction == Direction.COUNTERCLOCKWISE)
        self.control = _Control(self._port)
        self._owner = _tasks.Owner()

    def _coast(self):
        _sim.motor_stop(self._port)

    def _done(self):
        return _sim.motor_done(self._port)

    def _await(self, wait):
        # Inside run_task: the move has started; its await lasts until it is done.
        return _tasks.until(self._done, self._coast, self._owner, None, 'motor', self._port) if wait else None

    def angle(self):
        _sim.tick()
        return round(_sim.motor_angle(self._port))

    def speed(self, window=100):
        _sim.tick()
        return round(_sim.motor_speed(self._port))

    def reset_angle(self, angle=None):
        self._owner.op = None
        _sim.motor_reset(self._port, 0 if angle is None else angle)

    def run(self, speed):
        self._owner.op = None
        _sim.motor_run(self._port, speed)

    def run_time(self, speed, time, then=Stop.HOLD, wait=True):
        if _tasks.active():
            _sim.motor_run_time(self._port, speed, time, False)
            return self._await(wait)
        _sim.motor_run_time(self._port, speed, time, wait)

    def run_angle(self, speed, rotation_angle, then=Stop.HOLD, wait=True):
        if _tasks.active():
            _sim.motor_run_angle(self._port, speed, rotation_angle, False)
            return self._await(wait)
        _sim.motor_run_angle(self._port, speed, rotation_angle, wait)

    def run_target(self, speed, target_angle, then=Stop.HOLD, wait=True):
        if _tasks.active():
            _sim.motor_run_target(self._port, speed, target_angle, False)
            return self._await(wait)
        _sim.motor_run_target(self._port, speed, target_angle, wait)

    def track_target(self, target_angle):
        self._owner.op = None
        _sim.motor_run_target(self._port, _sim.limit_speed(self._port), target_angle, False)

    def run_until_stalled(self, speed, then=Stop.COAST, duty_limit=None):
        # Gives the angle where it stopped (ADR 0020, step 13a; ./engine.ts cites the firmware).
        if _tasks.active():
            _sim.motor_start_until_stalled(self._port, speed)
            port = self._port
            return _tasks.until(
                lambda: _sim.motor_stall_reached(port), self._coast, self._owner,
                lambda: round(_sim.motor_end_stall(port)), 'stall', port)
        return round(_sim.motor_run_until_stalled(self._port, speed))

    def dc(self, duty):
        # The hub's dc() resets the motor's control, so an older await ends (it counts as done).
        self._owner.op = None
        _sim.motor_dc(self._port, duty)

    def stop(self):
        _sim.motor_stop(self._port)

    def brake(self):
        _sim.motor_stop(self._port)

    def hold(self):
        self._owner.op = None
        _sim.motor_stop(self._port)

    def done(self):
        _sim.tick()
        return bool(_sim.motor_done(self._port))

    def stalled(self):
        _sim.tick()
        return bool(_sim.motor_stalled(self._port))

    def load(self):
        return 0


class _HSV:
    def __init__(self, h, s, v):
        self.h = h
        self.s = s
        self.v = v

    def __repr__(self):
        return 'Color(h=' + str(self.h) + ', s=' + str(self.s) + ', v=' + str(self.v) + ')'


def _read(value):
    # Inside run_task a read is something to await; outside, the value itself.
    return _tasks.now_value(value) if _tasks.active() else value


class ColorSensor:
    def __init__(self, port):
        _tasks.blocking_only()
        self._port = port.name
        _sim.sensor_new(self._port, 'color')
        self._colors = None
        self.lights = _Lights()

    def color(self, surface=True):
        _sim.tick()
        names = '' if self._colors is None else ','.join(each.name for each in self._colors)
        return _read(getattr(Color, _sim.sensor_color(self._port, names)))

    def reflection(self):
        _sim.tick()
        return _read(round(_sim.sensor_value(self._port, 'reflection'), 1))

    def ambient(self):
        _sim.tick()
        return _read(round(_sim.sensor_value(self._port, 'ambient'), 1))

    def hsv(self, surface=True):
        _sim.tick()
        return _read(_HSV(round(_sim.sensor_hsv(self._port, 0)), round(_sim.sensor_hsv(self._port, 1)), round(_sim.sensor_hsv(self._port, 2))))

    def detectable_colors(self, colors=None):
        if colors is None:
            if self._colors is None:
                return (Color.RED, Color.YELLOW, Color.GREEN, Color.BLUE, Color.WHITE, Color.NONE)
            return self._colors
        self._colors = tuple(colors)


class UltrasonicSensor:
    def __init__(self, port):
        _tasks.blocking_only()
        self._port = port.name
        _sim.sensor_new(self._port, 'distance')
        self.lights = _Lights()

    def distance(self):
        _sim.tick()
        return _read(round(_sim.sensor_value(self._port, 'distance')))

    def presence(self):
        _sim.tick()
        return _read(False)


class ForceSensor:
    def __init__(self, port):
        _tasks.blocking_only()
        self._port = port.name
        _sim.sensor_new(self._port, 'force')

    def _read(self, value):
        # A force sensor's read always takes one turn inside run_task.
        return _tasks.after_one(value) if _tasks.active() else value

    def force(self):
        _sim.tick()
        return self._read(_sim.sensor_value(self._port, 'force'))

    def distance(self):
        _sim.tick()
        return self._read(_sim.sensor_value(self._port, 'travel'))

    def pressed(self, force=3):
        _sim.tick()
        return self._read(_sim.sensor_value(self._port, 'force') > force)

    def touched(self):
        _sim.tick()
        return self._read(_sim.sensor_value(self._port, 'force') > 0)
`;

const ROBOTICS = `import _sim
from pybricks import _tasks
from pybricks.parameters import Stop


class _DriveControl:
    def __init__(self, control):
        self._control = control

    def limits(self, *args):
        return (round(_sim.drive_limit(self._control, 0)), round(_sim.drive_limit(self._control, 1)), 0)


class DriveBase:
    def __init__(self, left_motor, right_motor, wheel_diameter, axle_track):
        self._left = left_motor._port
        _sim.drive_new(left_motor._port, right_motor._port, wheel_diameter, axle_track)
        self.distance_control = _DriveControl('distance')
        self.heading_control = _DriveControl('heading')
        self._owner = _tasks.Owner()

    def _await(self, wait):
        # Inside run_task: the move has started; its await lasts until the drive base is done.
        return _tasks.until(_sim.drive_done, _sim.drive_stop, self._owner, None, 'drive') if wait else None

    def straight(self, distance, then=Stop.HOLD, wait=True):
        # Stop.HOLD and Stop.NONE end the move with its control on (./engine.ts, the gyro).
        hold = then == Stop.HOLD or then == Stop.NONE
        if _tasks.active():
            _sim.drive_straight(distance, False, hold)
            return self._await(wait)
        _sim.drive_straight(distance, wait, hold)

    def turn(self, angle, then=Stop.HOLD, wait=True):
        hold = then == Stop.HOLD or then == Stop.NONE
        if _tasks.active():
            _sim.drive_turn(angle, False, hold)
            return self._await(wait)
        _sim.drive_turn(angle, wait, hold)

    def curve(self, radius, angle, then=Stop.HOLD, wait=True):
        _sim.unsupported('curve')

    def drive(self, speed, turn_rate):
        self._owner.op = None
        _sim.drive_drive(speed, turn_rate)

    def stop(self):
        self._owner.op = None
        _sim.drive_stop()

    def brake(self):
        self._owner.op = None
        _sim.drive_stop()

    def settings(self, straight_speed=None, straight_acceleration=None, turn_rate=None, turn_acceleration=None):
        values = (straight_speed, straight_acceleration, turn_rate, turn_acceleration)
        if all(value is None for value in values):
            return tuple(round(_sim.drive_setting(i)) for i in range(4))
        for i in range(4):
            if values[i] is not None:
                _sim.drive_set(i, values[i])

    def distance(self):
        _sim.tick()
        return round(_sim.drive_distance())

    def angle(self):
        _sim.tick()
        return round(_sim.drive_angle())

    def state(self):
        _sim.tick()
        return (round(_sim.drive_distance()), 0, round(_sim.drive_angle()), 0)

    def reset(self, distance=0, angle=0):
        # With the gyro, the gyro's heading is set to the angle too (./engine.ts).
        _sim.drive_reset(distance, angle)

    def done(self):
        _sim.tick()
        return bool(_sim.drive_done())

    def stalled(self):
        _sim.tick()
        return bool(_sim.drive_stalled())

    def use_gyro(self, use_gyro):
        # Its heading, for its control and for angle() and state(), is then the gyro's (./engine.ts).
        _sim.drive_use_gyro(bool(use_gyro))
`;

const HUBS = `import _sim
from pybricks import _tasks
from pybricks.parameters import Side


def _name(value):
    return str(getattr(value, 'name', ''))


def _whole(value):
    # A number as the hub takes it (a fraction cut), as text; '' when it is none.
    try:
        return str(int(value))
    except Exception:
        return ''


def _wholes(values):
    try:
        return ','.join([_whole(each) for each in values])
    except Exception:
        return ''


def _rows(icon):
    try:
        return ','.join([_wholes(row) for row in icon])
    except Exception:
        return ''


# hub_event says in words what the hub did; hub_show is the same command for the picture of the hub
# (./hub-lights.ts). It takes no time and never changes how the program goes.
class _Light:
    def on(self, color):
        _sim.hub_event('light', repr(color))
        _sim.hub_show('button', _name(color))

    def off(self):
        _sim.hub_event('light', 'off')
        _sim.hub_show('button', 'NONE')

    def blink(self, color, durations):
        _sim.hub_event('light', repr(color) + ' (blinking)')
        _sim.hub_show('button-blink', _name(color), _wholes(durations))

    def animate(self, colors, interval):
        _sim.hub_event('light', 'colours in turn')
        _sim.hub_show('button-animate', ','.join([_name(each) for each in colors]) if isinstance(colors, (list, tuple)) else '', _whole(interval))


def _shown(text):
    # How many letters come before the first the hub's lights cannot show (../blocks/pybricks.ts).
    for i, letter in enumerate(text):
        if not 32 <= ord(letter) <= 126:
            return i
    return len(text)


def _refuse():
    raise ValueError('Invalid argument')


class _Display:
    def __init__(self):
        self._owner = _tasks.Owner()

    def _cut(self):
        # A task's text cut short: the lights stay as they are, and no more letters come.
        _sim.hub_show('text-cut')

    def icon(self, icon):
        _sim.hub_event('display', repr(icon) if hasattr(icon, '_kind') else 'a picture')
        if hasattr(icon, '_kind'):
            _sim.hub_show('icon', _name(icon))
        else:
            _sim.hub_show('picture', _rows(icon))

    def text(self, text, on=500, off=50):
        # Letter by letter, as the hub: it stops with an error at the first letter it cannot show.
        text = str(text)
        good = _shown(text)
        refuse = _refuse if good < len(text) else None
        if good or not text:
            _sim.hub_event('display', text[:good])
        _sim.hub_show('text', text[:good], _whole(on), _whole(off))
        if _tasks.active():
            end = _sim.now() + good * (on + off)
            return _tasks.until(lambda: _sim.now() >= end, self._cut, self._owner, refuse, 'time', end)
        _sim.wait(good * (on + off))
        if refuse:
            refuse()

    def number(self, number):
        _sim.hub_event('display', str(number))
        _sim.hub_show('number', _whole(number))

    def char(self, char):
        if len(char) != 1 or not _shown(char):
            _refuse()
        _sim.hub_event('display', str(char))
        _sim.hub_show('char', str(char))

    def pixel(self, row, column, brightness=100):
        # As the firmware takes them (../blocks/pybricks.ts): a fraction is cut, only the last 8 bits
        # of a place are kept, and outside 0 to 4 nothing lights. Told in the block's words, from 1.
        row, column = int(row) & 255, int(column) & 255
        level = min(100, max(0, int(brightness)))
        _sim.hub_show('pixel', str(row), str(column), str(level))
        if row < 5 and column < 5:
            _sim.hub_event('display', 'light column %d row %d at %d %%' % (column + 1, row + 1, level))

    def off(self):
        _sim.hub_event('display', 'off')
        _sim.hub_show('off')

    def orientation(self, up):
        _sim.hub_show('up', _name(up))


class _Speaker:
    def __init__(self):
        self._owner = _tasks.Owner()

    def beep(self, frequency=500, duration=100):
        _sim.hub_event('sound', 'beep ' + str(frequency) + ' Hz')
        if _tasks.active():
            if duration < 0:
                return None
            end = _sim.now() + duration
            return _tasks.until(lambda: _sim.now() >= end, None, self._owner, None, 'time', end)
        if duration > 0:
            _sim.wait(duration)

    def play_notes(self, notes, tempo=120):
        _sim.hub_event('sound', 'notes')
        if _tasks.active():
            return _tasks.now_value(None)

    def volume(self, volume=None):
        if volume is None:
            return 100


class _IMU:
    def tilt(self):
        _sim.tick()
        return (0, 0)

    def up(self):
        return Side.TOP

    def heading(self):
        # The heading the robot really turned, clockwise positive, as a float (./engine.ts).
        _sim.tick()
        return float(_sim.gyro_heading())

    def reset_heading(self, angle):
        if _sim.gyro_in_use():
            raise OSError("Can't reset heading while gyro in use. Stop driving first.")
        _sim.gyro_reset(angle)

    def ready(self):
        return True

    def stationary(self):
        return True

    def acceleration(self, axis=None):
        return 0 if axis is not None else (0, 0, 9810)

    def angular_velocity(self, axis=None):
        return 0 if axis is not None else (0, 0, 0)


class _Buttons:
    def pressed(self):
        _sim.tick()
        return set()


class _Battery:
    def voltage(self):
        return 8000

    def current(self):
        return 100


class _System:
    def set_stop_button(self, button):
        pass

    def name(self):
        return 'MatPilot mat'

    def shutdown(self):
        raise SystemExit


class PrimeHub:
    def __init__(self, top_side=None, front_side=None, broadcast_channel=None, observe_channels=None):
        self.light = _Light()
        self.display = _Display()
        self.speaker = _Speaker()
        self.imu = _IMU()
        self.buttons = _Buttons()
        self.battery = _Battery()
        self.system = _System()
`;

const IODEVICES = `import _sim
from pybricks import _tasks
from pybricks.parameters import Button


class _XboxButtons:
    def pressed(self):
        _sim.tick()
        names = _sim.xbox_buttons()
        return set(getattr(Button, name) for name in names.split(',') if name)


class XboxController:
    # A run with a recorded controller (../controller/tape.ts) plays it back from the moment the
    # program connects; without one, the simulation cannot run the program.
    def __init__(self, joystick_deadzone=10, name=None, timeout=10000, connect=True):
        _tasks.blocking_only()
        _sim.xbox_connect()
        self.buttons = _XboxButtons()

    def joystick_left(self):
        _sim.tick()
        return (_sim.xbox_value(0), _sim.xbox_value(1))

    def joystick_right(self):
        _sim.tick()
        return (_sim.xbox_value(2), _sim.xbox_value(3))

    def triggers(self):
        _sim.tick()
        return (_sim.xbox_value(4), _sim.xbox_value(5))

    def rumble(self, power=100, duration=200, count=1, delay=100):
        _sim.tick()
        if _tasks.active():
            return _tasks.now_value(None)
`;

/**
 * BLERadio, hubs sending each other a little data without a connection (research for ADR 0026,
 * two robots). Ported from FW pybricks/messaging/pb_type_ble_radio.c at v4.1.3:
 * - the encoding, byte for byte: a type in 3 bits and a size in 5 for each value, a first byte
 *   that marks one value instead of a tuple, at most 26 bytes
 *   ([#L40-L41, #L62-L83](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L40-L83),
 *   [#L165-L250](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L165-L250),
 *   [#L274-L321](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L274-L321),
 *   [#L333-L400](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L333-L400));
 * - observe() returns the last data, or None when nothing came for 1 s
 *   ([#L413-L480](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L413-L480));
 * - channels 0 to 255, and observing must start before multitasking
 *   ([#L533-L581](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L533-L581));
 * - `pybricks.messaging.BLERadio`
 *   ([pb_module_messaging.c#L38-L49](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_module_messaging.c#L38-L49)).
 * The radio between the hubs, its delay and its timeout, is the team's (../sim/team.ts).
 */
const MESSAGING = `import _sim
import binascii
import struct
from pybricks import _tasks

_MAX = 26
_SINGLE = 0
_TRUE = 1
_FALSE = 2
_INT = 3
_FLOAT = 4
_STR = 5
_BYTES = 6


def _append(out, kind, raw):
    if len(out) + len(raw) + 1 > _MAX:
        raise ValueError('payload limited to 26 bytes')
    out.append(kind << 5 | len(raw))
    out.extend(raw)


def _encode(out, value):
    if value is True:
        _append(out, _TRUE, b'')
    elif value is False:
        _append(out, _FALSE, b'')
    elif isinstance(value, int):
        if -128 <= value <= 127:
            _append(out, _INT, struct.pack('<b', value))
        elif -32768 <= value <= 32767:
            _append(out, _INT, struct.pack('<h', value))
        elif -2147483648 <= value <= 2147483647:
            _append(out, _INT, struct.pack('<i', value))
        else:
            raise OverflowError('integers are limited to 32 bits')
    elif isinstance(value, float):
        _append(out, _FLOAT, struct.pack('<f', value))
    elif isinstance(value, str):
        _append(out, _STR, value.encode())
    elif isinstance(value, (bytes, bytearray)):
        _append(out, _BYTES, bytes(value))
    else:
        raise TypeError('must be True, False, int, float, str or bytes')


def _decode(data, i):
    kind = data[i] >> 5
    size = data[i] & 0x1F
    i += 1
    raw = data[i:i + size]
    if kind == _TRUE:
        return True, i
    if kind == _FALSE:
        return False, i
    if kind == _INT and size == 1:
        return struct.unpack('<b', raw)[0], i + size
    if kind == _INT and size == 2:
        return struct.unpack('<h', raw)[0], i + size
    if kind == _INT and size == 4:
        return struct.unpack('<i', raw)[0], i + size
    if kind == _FLOAT:
        return struct.unpack('<f', raw)[0], i + size
    if kind == _STR:
        return raw.decode(), i + size
    if kind == _BYTES:
        return bytes(raw), i + size
    raise RuntimeError('received bad data')


class BLERadio:
    def __init__(self, broadcast_channel=None, observe_channels=[]):
        if broadcast_channel is not None and not 0 <= broadcast_channel <= 255:
            raise ValueError('Broadcast channel must be 0 to 255 or None')
        for channel in observe_channels:
            if not 0 <= channel <= 255:
                raise ValueError('observe channel must be 0 to 255')
        if len(observe_channels) > 0:
            _tasks.blocking_only()
        self._broadcast_channel = broadcast_channel
        self._observe_channels = list(observe_channels)

    def broadcast(self, data):
        if self._broadcast_channel is None:
            raise RuntimeError('no broadcast channel selected')
        if data is None:
            encoded = ''
        else:
            out = bytearray()
            if isinstance(data, (tuple, list)):
                for value in data:
                    _encode(out, value)
            else:
                out.append(_SINGLE << 5)
                _encode(out, data)
            encoded = binascii.hexlify(out).decode()
        _sim.radio_broadcast(self._broadcast_channel, encoded)
        if _tasks.active():
            return _tasks.after_one(None)

    def observe(self, channel):
        if channel not in self._observe_channels:
            raise ValueError('channel not configured')
        # A read: on the mat alone it costs 1 ms, as other reads do; in a team it counts towards
        # the reads a robot may make in one round (../sim/runner.ts, TEAM_READS_PER_ROUND).
        _sim.tick()
        encoded = _sim.radio_observe(channel)
        if not encoded:
            return None
        data = binascii.unhexlify(encoded)
        if data[0] >> 5 == _SINGLE:
            return _decode(data, 1)[0]
        values = []
        i = 0
        while i < len(data):
            value, i = _decode(data, i)
            values.append(value)
        return tuple(values)

    def version(self):
        return 'MatPilot mat'
`;

/**
 * Step by step (ADR 0028, step 18b): `_mp_step(n, g, *names, **inputs)`, the marker of the marked
 * copy (../blocks/step-marks.ts), installed as a builtin so a tab's module needs no import. It
 * notes the step through `_sim.step`: its number, the part running it, and each of the program's
 * variables (`names`, read from the module's `globals()`, or from the module a dotted name says)
 * and each input of the block of your own it is in, when its value changed since the last step.
 * A value other than None, a bool, a number or a text is noted as a short text: a list (ADR 0041)
 * as its things, or the last ones and how many it has. It never raises: a step changes nothing in
 * the run. Once the run has noted as many steps as it keeps, it stops noting.
 */
const STEPS = `import _sim
import builtins
import sys
from pybricks import _tasks

_on = [True]
_last = {}
_MISSING = object()
# Whole numbers that reach JavaScript as they are: MicroPython's small ints (an int goes as a
# 32-bit number: micropython.mjs 1.29.0-6, proxy_convert_mp_to_js_obj_jsside); bigger ones that a
# JavaScript number keeps exactly go as floats, and the others as text.
_SMALL = 1073741823
_SAFE = 9007199254740991


def _short(text, size):
    return text if len(text) <= size else text[:size - 3] + '...'


def _list(items):
    # A list, or the end of a long one, where things are added, and how many it has.
    size = len(items)
    text = repr(items[-8:])
    if size <= 8 and len(text) <= 40:
        return text
    for shown in (5, 3, 2, 1):
        text = repr(items[-shown:])
        if len(text) <= 26:
            return '[... ' + text[1:] + ' (' + str(size) + ')'
    return '[...] (' + str(size) + ')'


def _value(value):
    if value is None or isinstance(value, (bool, float)):
        return value
    if isinstance(value, int):
        if -_SMALL <= value <= _SMALL:
            return value
        return float(value) if -_SAFE <= value <= _SAFE else str(value)
    if isinstance(value, str):
        return _short(value, 60)
    if isinstance(value, list):
        return _list(value)
    return _short(repr(value), 40)


def _note(changed, name, value):
    value = _value(value)
    last = _last.get(name, _MISSING)
    if last is _MISSING or type(last) is not type(value) or last != value:
        _last[name] = value
        changed.append(name)
        changed.append(value)


def _mp_step(*args, **inputs):
    # (n, globals(), 'name', ...), and the inputs by name: positional only, so an input may
    # have any name.
    if not _on[0]:
        return
    changed = []
    g = args[1] if len(args) > 1 else None
    try:
        for name in args[2:]:
            dot = name.find('.')
            if dot < 0:
                value = _MISSING if g is None else g.get(name, _MISSING)
            else:
                module = sys.modules.get(name[:dot])
                value = _MISSING if module is None else getattr(module, name[dot + 1:], _MISSING)
            if value is not _MISSING:
                _note(changed, name, value)
        for name in inputs:
            _note(changed, name, inputs[name])
    except Exception:
        pass
    if not _sim.step(args[0], _tasks._part[0], *changed):
        _on[0] = False


builtins._mp_step = _mp_step
`;

/** Calls that may run after the halt, while the program's `finally` stops its motors. */
const SAFE_AFTER_HALT = new Set([
  'now',
  'halted',
  // Only notes what a task waits for; whatever halted the run raised as it did.
  'wake_on',
  'motor_stop',
  'drive_stop',
  'hub_event',
  'hub_show',
  // A part's end is noted as the run stops it.
  'task_event',
  // A step of the marked copy (ADR 0028): only noted, as the run stops wherever it stops.
  'step',
  'motor_new',
  'drive_new',
  'sensor_new',
]);

/**
 * `_sim.py`: each JavaScript call, then SystemExit once the simulation has halted. Each JavaScript
 * function is looked up once, when the module is imported: looking it up on every call costs a
 * trip into JavaScript of its own, and a run makes these calls tens of thousands of times.
 */
export function simModule(names: readonly string[]): string {
  const lines = ['import _simjs', '', '_halted = _simjs.halted', ''];
  for (const name of names) {
    lines.push(`_js_${name} = _simjs.${name}`, '', '');
    lines.push(`def ${name}(*args):`, `    result = _js_${name}(*args)`);
    if (!SAFE_AFTER_HALT.has(name)) lines.push('    if _halted():', '        raise SystemExit');
    lines.push('    return result', '', '');
  }
  return lines.join('\n');
}

/** The package's files, by path in MicroPython's file system. */
export const PYBRICKS_FILES: Readonly<Record<string, string>> = {
  'pybricks/__init__.py': '',
  'pybricks/parameters.py': PARAMETERS,
  'pybricks/_tasks.py': TASKS,
  'pybricks/tools.py': TOOLS,
  'pybricks/pupdevices.py': PUPDEVICES,
  'pybricks/robotics.py': ROBOTICS,
  'pybricks/hubs.py': HUBS,
  'pybricks/iodevices.py': IODEVICES,
  'pybricks/messaging.py': MESSAGING,
  'pybricks/_steps.py': STEPS,
};

/** The module that installs the `_mp_step` builtin; the runner imports it for a marked run. */
export const STEPS_MODULE = 'pybricks._steps';
