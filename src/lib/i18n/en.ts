/**
 * The site's words in English (ADR 0029): the source table. Every other language's table has
 * exactly these keys (./th.ts; the type checker and ./words.test.ts hold it to that). A `{name}`
 * is a slot filled in where the words are used, with the same name in every language.
 *
 * Step 1 of ADR 0029 D5: the top bar, the language button, the home page's own words, the Learn
 * map and its units, and a Learn level's buttons and its Success and Try again sign.
 */
export const EN = {
  // --- The top bar ---------------------------------------------------------------------------
  'nav.blocks': 'Blocks',
  'nav.robots': 'Robots',
  'nav.mats': 'Mats',
  'nav.learn': 'Learn',
  'nav.docs': 'Docs',
  'nav.pages': 'Pages',
  'nav.home': 'Back to {name}',
  'nav.menu': 'Page: {page}. Other pages',
  'lang.label': 'Language',
  'lang.button': 'Language: {name}. Change the language',
  'sound.title': 'Sounds',
  'sound.off': 'Sounds: off',
  'sound.effects': 'Block sounds',
  'sound.effectsHint': 'Blocks clicking together, dials, Run, and a level’s result',
  'sound.motors': 'Motor sounds',
  'sound.motorsHint': 'The robot’s motors while a run plays, faster sounds higher',
  'sound.motorButton': 'Motor sound',
  'sound.motorOn': 'The robot’s motors are heard as the run plays. Press to mute them.',
  'sound.motorOff': 'The robot’s motors are muted. Press to hear them as the run plays.',

  // --- The home page -------------------------------------------------------------------------
  'home.title': 'Program your LEGO® SPIKE Prime robot with blocks',
  'home.lead':
    'Snap blocks together, see the Python they make, and run it on your hub. MatPilot is free, runs in your browser, and needs no account. It is made for classrooms and robot competitions.',
  'home.try': 'Try it in 3D, no robot needed',
  'home.blocks': 'Start with blocks',
  'home.docs': 'Read the Docs',
  'home.steps': 'Get started in four steps',
  'home.step1.title': 'A computer',
  'home.step1.text':
    'With Chrome or Edge, on Windows, macOS, ChromeOS or Android. iPads, iPhones and Firefox cannot connect to a hub.',
  'home.step2.title': 'Pybricks on the hub',
  'home.step2.text': 'Once, with a USB cable: {link}.',
  'home.step2.link': 'see below',
  'home.step3.title': 'Connect',
  'home.step3.text': 'Turn the hub on, press {button} and choose your hub.',
  'home.step3.button': 'Connect hub',
  'home.step4.title': 'Blocks and Run',
  'home.step4.text': 'Snap blocks together and press {button}. The hub does what they say.',
  'home.step4.button': 'Run',
  'home.blocksPage': 'The Blocks page',
  'home.blocksMore': 'More about blocks, with pictures',
  'home.more': 'Robots and mats',
  'home.robots':
    'Tell MatPilot about your robot: its wheels, its motors and sensors. Measure it, or make it from a LEGO® model built in BrickLink Studio.',
  'home.mats':
    'Put a competition mat on the screen, place your robot on it, and try a program on the mat before the real run.',
  'home.docsCard':
    'Every page explained, with pictures: for children, and for the grown-ups helping.',
  'home.check': 'Check this computer and your hub',
  'home.checkText':
    'For grown-ups setting up. Write MicroPython yourself on {program}; testing with a real hub, the {test} walks through each check and makes a report.',
  'home.checkProgram': 'Program & Monitor',
  'home.checkTest': 'hardware test',
  'home.later':
    'Some parts of MatPilot are still in English only: the rest of each page will be in Thai step by step.',

  // --- The Learn map -------------------------------------------------------------------------
  'learn.title': 'Learn to program a robot, one level at a time',
  'learn.intro':
    'Each level is a small problem for the claw robot on a mat: a parcel to deliver, a house to reach, a bug to fix. Use the blocks, press Run, and watch the robot in 3D. The same program runs on the real robot. The course builds up to a WRO RoboMission style mission.',
  'learn.count':
    '{passed} of {total} levels passed. Your progress stays in this browser: save it to a file to keep it safe, or to carry on at another computer.',
  'learn.start': 'Start',
  'learn.carryOn': 'Carry on',
  'learn.save': 'Save progress to a file',
  'learn.load': 'Load progress from a file',
  'learn.tooLarge': 'This file is too large to be a Learn progress file.',
  'learn.unreadable': 'This file could not be read.',
  'learn.loaded':
    'Loaded “{file}”: {count} passed in it. For each level, the better of this browser’s and the file’s is kept.',
  'learn.oneLevel': 'one level',
  'learn.levels': '{n} levels',
  'learn.unitProgress': '{done} of {of}',
  'learn.unitProgressLabel': '{done} of {of} levels passed',
  'learn.certificate': 'Certificate',
  'learn.coming': 'Coming soon.',

  // --- The units (ADR 0022) -----------------------------------------------------------------
  'unit.build.title': 'Build your robot',
  'unit.build.about': 'Build the claw robot from its steps, and plug in its motors and sensors.',
  'unit.moves.title': 'First moves',
  'unit.moves.about': 'Drive in millimetres, turn in degrees, and push a parcel home.',
  'unit.loops.title': 'Loops',
  'unit.loops.about':
    'Repeat moves instead of building them again: rounds, steps, and a loop in a loop.',
  'unit.sensors.title': 'Sensors and decisions',
  'unit.sensors.about':
    'Look at the mat with the colour sensor, and choose what to do with “if … else …”.',
  'unit.lines.title': 'Lines',
  'unit.lines.about':
    'Follow a road with the colour sensors, and line up on a line to know where you are.',
  'unit.functions.title': 'Your own blocks',
  'unit.functions.about': 'Give a job a name, build it once, and use it wherever it is needed.',
  'unit.variables.title': 'Variables',
  'unit.variables.about':
    'Give a value a name: remember what the robot saw, count, and let a number grow.',
  'unit.claw.title': 'The claw',
  'unit.claw.about': 'Grab a parcel, carry it, and put it down where it belongs.',
  'unit.controller.title': 'The controller',
  'unit.controller.about':
    'Drive with the Xbox controller: a program that reads it again and again, as the driver drives.',
  'unit.sure.title': 'Make it sure',
  'unit.sure.about':
    'Make a run work however the robot is put down, and in time, as on competition day.',
  'unit.mission.title': 'The mission',
  'unit.mission.about':
    'A whole WRO-style mission: read the cards, deliver every parcel, and come home.',
  'unit.inputs.title': 'Blocks with inputs',
  'unit.inputs.about': 'Give a block of your own a number: one block for a job of any size.',
  'unit.parking.title': 'The parking sensor',
  'unit.parking.about':
    'A distance sensor at the back, as cars have: back up until the wall is close.',
  'unit.tables.title': 'Competition tables',
  'unit.tables.about':
    'Special: jobs like those of past WRO RoboMission seasons, on a full-size table with walls, a score sheet with points, random pieces drawn before each run, and two minutes for it all.',
  'unit.together.title': 'Two things at once',
  'unit.together.about':
    'Special: one robot doing two things at the same time, the ideas of parallel programming: save time, wait for the slower part, end a part that runs for ever, give something a time limit, share a motor, and send a signal between the parts.',
  'unit.team.title': 'Two robots, one team',
  'unit.team.about':
    'Special: two robots on one mat, each with its own program, that work together only by sending messages: two jobs at once, passing a message, both waiting for ever, taking turns in one lane, timing in parallel, splitting the work, and sending what a robot saw.',
  'unit.events.title': 'When something happens',
  'unit.events.about':
    'Special: a “when” block keeps watching while the program does its job: stop as soon as the robot reaches the tape, and count the crossings as the robot passes them.',
  'unit.where.title': 'Know where you are',
  'unit.where.about':
    'Special: the robot keeps track of where it is, like a ship’s navigator: places by their x and y, keeping count, and a black line that puts it right.',

  // --- A Learn level's buttons and sign --------------------------------------------------------
  'level.unit': 'Unit {n}',
  'level.kind.build': 'Build it',
  'level.kind.fix': 'Fix the bug',
  'level.kind.predict': 'Predict',
  'level.kind.challenge': 'Challenge',
  'level.kind.guide': 'With the real robot',
  'thumb.guide': 'real robot',
  'thumb.fix': 'fix the bug',
  'thumb.predict': 'predict',
  'thumb.challenge': 'challenge',
  'thumb.mats': '{n} mats',
  'thumb.matsTitle': 'The mat changes from run to run',
  'idea:messages': 'messages',
  'idea:when …': 'when …',
  'idea:at the same time': 'at the same time',
  'idea:controller': 'controller',
  'idea:claw': 'claw',
  'idea:variable': 'variable',
  'idea:parking sensor': 'parking sensor',
  'idea:block input': 'block input',
  'idea:my block': 'my block',
  'idea:follow the line': 'follow the line',
  'idea:line up': 'line up',
  'idea:speed': 'speed',
  'idea:wall': 'wall',
  'idea:repeat until': 'repeat until',
  'idea:if / else': 'if / else',
  'idea:colour sensor': 'colour sensor',
  'idea:repeat': 'repeat',
  'idea:move and turn': 'move and turn',
  'level.hint': 'Hint',
  'level.anotherHint': 'Another hint',
  'level.hintCount': '{which} ({n} of {of})',
  'level.hintN': 'Hint {n}:',
  'level.next': 'Next: {n} {title}',
  'level.backToAll': 'Back to all levels',
  'cert.brand': '{name} · Learn',
  'cert.title': 'Certificate',
  'cert.says': 'This certificate says that',
  'cert.name': 'Your name',
  'cert.finished': 'has finished',
  'cert.unit': 'Unit {n}: {title}',
  'cert.stars': '{stars} of {most} stars, in {levels} levels',
  'cert.levels': "The unit's levels",
  'cert.print': 'Print',
  'cert.close': 'Close',
  'cert.private': 'The name stays in this browser: it is not sent anywhere.',
  'level.remix': 'Make your own version of this level',
  'level.chose': 'You chose {choice}:',
  'level.stoppedIn': 'the robot stopped in {zone}.',
  'level.stoppedNone': 'the robot stopped in none of the choices.',
  'level.setUp': 'Set it up for real',
  'view.dragHint': 'Drag to turn, scroll or pinch to zoom.',
  'level.allLevels': 'All levels',
  'level.goal': 'Goal:',
  'level.run': 'Run',
  'level.running': 'Running…',
  'level.skip': 'Skip to the end',
  'level.pause': 'Pause',
  'level.again': 'Watch again',
  'level.steps': 'Step by step',
  'level.stepsLoading': 'Getting the steps…',
  'level.toStart': 'Robot to start',
  'level.startOver': 'Start over',
  'level.python': 'Python',
  'level.realRobot': 'On the real robot',
  'level.measure': 'Measure',
  'level.camera.whole': 'Whole mat',
  'level.camera.above': 'From above',
  'level.camera.follow': 'Follow the robot',
  'level.success': 'Success!',
  'level.tryAgain': 'Try again',
  'level.closeSign': 'Close the {sign} sign',
} as const;

/** A key of the words' tables. */
export type WordKey = keyof typeof EN;
