"""How well can a robot know where it is on a WRO-sized table, like a navigator?

A self-contained Monte Carlo experiment for ADR 0027 (proposed, docs/adr/0027-navigation.md): a robot drives a mission-like
route with a slightly wrong robot (wheel size, a slow sideways creep, turns a little off), and
four estimators guess where it is from what a SPIKE Prime robot can measure:

  wheels           the distance and turns the wheels report (dead reckoning by encoders)
  wheels + lines   the same, corrected each time the colour sensor crosses a known black line
  gyro             the wheels' distance with the hub's gyro heading (a little noise)
  gyro + lines     the same, corrected at each line

A line gives one coordinate (x for a line across the way, y for one along it): the estimate's
sensor is moved onto the line, as a navigator uses one line of position. A crossing is used only
when the estimate's sensor is within GATE mm of a known line, so a lost robot does not snap to
the wrong one; wrong snaps are counted.

The drift model is src/lib/sim/spread.ts's (a choice, not a measurement): per run, the robot
drives (1 + a) times as far as its wheels say (a ~ N(0, d/1000)), curves so that after 1 m it is
about d mm to one side, and turns (1 + b) times as far as asked (b ~ N(0, e/90)). Seeded.
"""
import math
import random
import statistics
import sys

TABLE = (2362, 1143)
LINE_W = 20                       # mm, WRO's black lines
SENSOR_AHEAD = 24                 # mm ahead of the wheels' axle: the course robot's colour sensors
GATE = 80                         # mm: how near the estimate must be to a line to use it
STEP = 2.0                        # mm per integration step
SPEED = 300.0                     # mm/s, for the detection delay
POLL_MS = 10                      # the "when" block's 10 ms

# Black lines across the table (x = const, full height) and along it (y = const, full width).
LINES_X = [600, 1200, 1800]
LINES_Y = [300, 850]

# A mission-like route: (drive mm) or ('turn', degrees, + = left).
# It stays on the table: (200, 570) east to x 1700, north to y 970, west to x 500, south to y 270,
# east to x 2000, north to y 770, west to x 1400.
ROUTE = [1500, ('turn', 90), 400, ('turn', 90), 1200, ('turn', 90), 700, ('turn', 90),
         1500, ('turn', 90), 500, ('turn', 90), 600]
START = (200.0, 570.0, 0.0)       # x, y, heading (radians, counter-clockwise from +x)


def run(seed, drift_mm, turn_deg, gyro_noise_deg, use_gyro, use_lines):
    rng = random.Random(seed)
    a = rng.gauss(0, drift_mm / 1000)
    k = rng.gauss(0, 2 * drift_mm / 1000 ** 2)      # rad per mm: about d mm sideways after 1 m
    b = rng.gauss(0, turn_deg / 90)
    gyro_bias = rng.gauss(0, gyro_noise_deg) * math.pi / 180

    tx, ty, th = START                               # the truth
    ex, ey, eh = START                               # the estimate
    worst = 0.0
    wrong = 0
    used = 0
    delay = SPEED * POLL_MS / 1000 / 2               # on average half a poll late, mm

    def sensor(x, y, h):
        return x + SENSOR_AHEAD * math.cos(h), y + SENSOR_AHEAD * math.sin(h)

    def on_line(px, py):
        hits = []
        for lx in LINES_X:
            if abs(px - lx) <= LINE_W / 2:
                hits.append(('x', lx))
        for ly in LINES_Y:
            if abs(py - ly) <= LINE_W / 2:
                hits.append(('y', ly))
        return hits

    for leg in ROUTE:
        if isinstance(leg, tuple):
            turn = math.radians(leg[1])
            th += turn * (1 + b)
            eh = th + gyro_bias if use_gyro else eh + turn
            continue
        seen = set(h for h in on_line(*sensor(tx, ty, th)))
        travelled = 0.0
        while travelled < leg:
            step = min(STEP, leg - travelled)
            travelled += step
            # The truth: a little further than the wheels say, and curving.
            th += k * step * (1 + a)
            tx += step * (1 + a) * math.cos(th)
            ty += step * (1 + a) * math.sin(th)
            # The estimate: what the wheels say, the heading from the gyro or the wheels.
            if use_gyro:
                eh = th + gyro_bias
            ex += step * math.cos(eh)
            ey += step * math.sin(eh)
            now = set(on_line(*sensor(tx, ty, th)))
            for axis, value in now - seen:
                if not use_lines:
                    continue
                # Which known line is the estimate's sensor near? None within GATE: skip.
                sx, sy = sensor(ex, ey, eh)
                candidates = LINES_X if axis == 'x' else LINES_Y
                here = sx if axis == 'x' else sy
                nearest = min(candidates, key=lambda c: abs(c - here))
                if abs(nearest - here) > GATE:
                    continue
                used += 1
                if nearest != value:
                    wrong += 1
                # The sensor saw the line's near edge, a little late.
                forward = math.cos(eh) if axis == 'x' else math.sin(eh)
                edge = nearest - math.copysign(LINE_W / 2, forward) + math.copysign(delay, forward)
                if axis == 'x':
                    ex += edge - sx
                else:
                    ey += edge - sy
            seen = now
            worst = max(worst, math.hypot(tx - ex, ty - ey))
    return math.hypot(tx - ex, ty - ey), worst, used, wrong


def summary(values):
    ordered = sorted(values)
    return statistics.median(ordered), ordered[int(0.9 * (len(ordered) - 1))]


def main():
    runs = int(sys.argv[1]) if len(sys.argv) > 1 else 500
    print(f"route {sum(l for l in ROUTE if not isinstance(l, tuple))} mm, {sum(1 for l in ROUTE if isinstance(l, tuple))} turns; {runs} runs each")
    for drift_mm, turn_deg in [(5, 1), (10, 2), (20, 3)]:
        print(f"\ndrift {drift_mm} mm per metre, {turn_deg} deg per 90 deg turn (gyro noise 0.5 deg)")
        print(f"  {'estimator':<16} {'end: median':>12} {'9 in 10':>9} {'worst on the way: median':>26} {'9 in 10':>9} {'fixes':>6} {'wrong':>6}")
        for name, gyro, lines in [('wheels', False, False), ('wheels + lines', False, True),
                                  ('gyro', True, False), ('gyro + lines', True, True)]:
            ends, worsts, used, wrong = [], [], 0, 0
            for seed in range(runs):
                end, worst, u, w = run(seed, drift_mm, turn_deg, 0.5, gyro, lines)
                ends.append(end)
                worsts.append(worst)
                used += u
                wrong += w
            e50, e90 = summary(ends)
            w50, w90 = summary(worsts)
            print(f"  {name:<16} {e50:>10.0f} mm {e90:>6.0f} mm {w50:>24.0f} mm {w90:>6.0f} mm {used / runs:>6.1f} {wrong:>6}")


if __name__ == '__main__':
    main()
