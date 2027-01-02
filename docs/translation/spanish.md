# Spanish: the words used everywhere

The site's Spanish ([ADR 0061](../adr/0061-spanish.md)) is for children of about 7 to 14 in Latin America and the
grown-ups helping them: plain, friendly, short sentences, as a good teacher in Mexico or Colombia would say them
aloud. Keep the meaning and every number exactly; add nothing and explain nothing the English does not.

It was written without a native speaker, so the rules here are strict and are checked by machine where they can be
(ADR 0061, D4). Where this page took a word from somewhere, it says from where:

- **Scratch** in "Español Latinoamericano", whose words children know from school
  ([scratch-l10n](https://github.com/scratchfoundation/scratch-l10n), `editor/blocks/es-419.json`, read 2027-01-01);
- **WRO**'s own Spanish rules for RoboMission 2026, as WRO Nicaragua gives them out.

Where the words live: `src/lib/i18n/es.ts`; `src/lib/learn/texts/es/<unit>.json` and `es-labels.json`;
`src/lib/blocks/texts/es.json` and `es-quotes.json`; the Docs in `src/components/docs/es/`, a file for each page, with
"Every block" in `every-block.json` and the sheets for teachers in `unit-sheets.json`; and the title and description of
each page with a Spanish address in `src/app/es/`.

When a page of the Docs changes in English, `src/components/docs/twins.test.ts` fails, naming the file, until its Spanish
follows and its `// from:` line has the new fingerprint.

## Rules

1. **Say tú**, never usted, vos or vosotros: "arrastra el bloque", "tu robot", "¿qué ves?".
2. **One Spanish for every country.** No word used in Spain only, and none that is rude somewhere in Latin America.

   | Use                           | Never                      |
   | ----------------------------- | -------------------------- |
   | computadora, celular, tableta | ordenador, móvil           |
   | tomar, agarrar, sujetar       | coger                      |
   | control (de Xbox)             | mando                      |
   | video                         | vídeo                      |
   | mouse                         | ratón                      |
   | aquí, ahí                     | acá, allá, vale, guay      |
   | manejar, conducir             | (not "correr" for a robot) |
   | pequeño                       | chico, chiquito            |

3. **No sentence that guesses whether the reader is a boy or a girl.** Not "¿Estás listo?" but "¿Todo listo?"; not
   "Bienvenido" but "Te damos la bienvenida"; not "solo" (alone) but "por tu cuenta". A teacher is "docente" or
   "quien enseña", a grown-up "una persona adulta" or "los adultos de la casa", children "niñas y niños".
4. **Straight on is "recto" or "en línea recta", never "derecho"**, which a child hears as right. Right is always "a la
   derecha", left "a la izquierda".
5. Questions and exclamations open and close: ¿…?, ¡…! Accents on capitals too (ÁREA).
6. Sentence case: only the first word and names begin with a capital. Not "Bloques De Movimiento".
7. **Numbers as in the English**: the same digits, a decimal point (0.5), a space before a unit (300 mm, 2 s), none
   before ° and % (90°, 50%).
8. **Ports stay letters** (A to F). Names stay as they are: MatPilot, Pybricks, Python, LEGO, SPIKE Prime, WRO,
   RoboMission, BrickLink Studio, GitHub, Xbox, and the controller's buttons (A, B, X, Y, LB, RB, LT, RT, D-pad).
9. **A `{slot}` stays as it is**, and the sentence round it must be right whatever is put in: no article or adjective
   that must agree with what the slot holds. "Conecta {device} al puerto {port}", with {device} = "un sensor de color".
10. Short. A button is one or two words, a verb where the English has one ("Guardar"). Spanish runs about a sixth longer
    than English, and the buttons have no room for more.
11. A command on a block is an infinitive, as in Scratch ("girar", "esperar"); what the page tells the reader to do is
    in the tú form ("gira", "espera").
12. Quotes are “…”, and are for blocks, names and titles only. An apostrophe or quote of another kind is not used.
13. Nothing that is not in the English: no "¡Genial!" added, no emoji, no explanation.

## Words

| English                                     | Spanish                                                                    |
| ------------------------------------------- | -------------------------------------------------------------------------- |
| level, unit, project, course                | nivel, unidad, proyecto, curso                                             |
| block, robot, mat                           | bloque, robot, tapete (WRO)                                                |
| hub, motor, wheel, axle, gear               | hub (el hub), motor, rueda, eje, engranaje                                 |
| colour / distance / touch sensor            | sensor de color / de distancia / de toque                                  |
| gyro; ball caster                           | giroscopio; rueda loca                                                     |
| claw                                        | pinza                                                                      |
| parcel, card, flag, wall                    | paquete, tarjeta, bandera, pared                                           |
| start area, home                            | área de inicio (WRO), inicio                                               |
| garage, depot, house, shop                  | garaje, depósito, casa, tienda                                             |
| road or street, side road, crossroads, lane | calle, calle lateral, cruce, carril                                        |
| narrow lane, one-lane passage               | callejón, paso de un solo carril                                           |
| line, edge, curve                           | línea, borde, curva                                                        |
| bus, bus stop                               | autobús, parada de autobús                                                 |
| goal (of a level), score                    | meta, puntaje                                                              |
| score sheet, judge, round, attempt          | hoja de puntuación (WRO), juez, ronda, intento                             |
| hint, star, challenge                       | pista, estrella, reto                                                      |
| program (noun), code                        | programa, código                                                           |
| to run a program; a run                     | ejecutar; un recorrido (what the robot did), una prueba (one press of Run) |
| simulation, pretend run                     | simulación, recorrido de ensayo                                            |
| loop, repeat                                | bucle, repetir                                                             |
| condition, if … else                        | condición, si … si no                                                      |
| variable, list, item                        | variable, lista, elemento (Scratch)                                        |
| set x to, change x by                       | fijar x a, cambiar x en (Scratch)                                          |
| your own block, input                       | tu propio bloque, entrada (Scratch)                                        |
| function, tab                               | función, pestaña                                                           |
| port, cable, plug in                        | puerto, cable, conectar                                                    |
| speed, heading, drift                       | velocidad, rumbo, desvío                                                   |
| move forward, move backward                 | avanzar, retroceder; on a block "mover hacia adelante / hacia atrás"       |
| turn left, right; spin                      | girar a la izquierda, a la derecha; girar en el lugar                      |
| clockwise, counterclockwise                 | en sentido horario, en sentido antihorario                                 |
| follow the line, line up on the line        | seguir la línea, alinearse con la línea                                    |
| square up on the wall                       | enderezarse contra la pared                                                |
| to get stuck, to stall                      | atascarse                                                                  |
| controller, stick, trigger, bumper          | control de Xbox (then: el control), palanca, gatillo, botón LB / RB        |
| message, to send, to receive                | mensaje, enviar, recibir (Scratch)                                         |
| AI, chatbot, prompt                         | IA, asistente de IA, mensaje para la IA                                    |
| file, folder, link, password                | archivo, carpeta, enlace, contraseña                                       |
| save, load or open, share, copy, download   | guardar, abrir, compartir, copiar, descargar                               |
| undo, redo, delete, cancel, close           | deshacer, rehacer, eliminar, cancelar, cerrar                              |
| press a button, tap, click, drag            | presiona, toca, haz clic, arrastra                                         |
| browser, screen, keyboard, settings         | navegador, pantalla, teclado, ajustes (Scratch)                            |
| ruler, to measure                           | regla, medir                                                               |
| certificate, learner                        | certificado, estudiante                                                    |
| grown-up, parents, teacher                  | una persona adulta, familias, docente                                      |

## The pages and the buttons

One name each, everywhere. A text names a button exactly as the page shows it, without quotes: "Presiona Ejecutar".

| English                | Spanish            | English            | Spanish           |
| ---------------------- | ------------------ | ------------------ | ----------------- |
| Learn                  | Aprender           | Run                | Ejecutar          |
| Blocks                 | Bloques            | Stop               | Detener           |
| Robots                 | Robots             | Save               | Guardar           |
| Mats                   | Tapetes            | Load               | Abrir             |
| Docs                   | Guía               | Share              | Compartir         |
| Videos                 | Videos             | Undo, Redo         | Deshacer, Rehacer |
| Monitor                | Monitor            | Start over         | Reiniciar         |
| Plotter                | Gráfica            | Debug              | Depurar           |
| Connect hub            | Conectar hub       | Hint               | Pista             |
| How to                 | Tutorial           | Watch how to pass  | Mira cómo se pasa |
| Help                   | Ayuda              | Think              | Pensar            |
| Success!               | ¡Lo lograste!      | Ask AI             | Preguntar a la IA |
| Try again              | Inténtalo de nuevo | Next level         | Siguiente nivel   |
| Step by step           | Paso a paso        | Set it up for real | Ármalo de verdad  |
| Set up (Real robot)    | Robot real         | Try on screen      | En pantalla       |
| Translate into Spanish | En español         | Blocks in English  | En inglés         |

## The toolbox

| English    | Spanish              | English                   | Spanish                       |
| ---------- | -------------------- | ------------------------- | ----------------------------- |
| Start      | Inicio               | Controller                | Control de Xbox               |
| Movement   | Movimiento (Scratch) | Messages                  | Mensajes                      |
| Motors     | Motores              | Operators                 | Operadores (Scratch)          |
| Light      | Luz                  | Variables                 | Variables                     |
| Sound      | Sonido (Scratch)     | Lists                     | Listas                        |
| Control    | Control (Scratch)    | Functions                 | Funciones                     |
| Conditions | Condiciones          | Advanced                  | Avanzado                      |
| Sensors    | Sensores (Scratch)   | Setup                     | Configuración                 |
| Where am I | Dónde estoy          | Output, Input, Flow, Data | Salida, Entrada, Flujo, Datos |

## The blocks

| English                            | Spanish                                           |
| ---------------------------------- | ------------------------------------------------- |
| when the program starts            | cuando empieza el programa                        |
| move forward for 300 mm            | mover hacia adelante 300 mm                       |
| turn right 90 degrees              | girar 90 grados a la derecha                      |
| move until … sees …                | mover … hasta que … vea …                         |
| start moving, stop moving          | empezar a moverse, dejar de moverse               |
| wait 1 seconds, wait until …       | esperar 1 segundos, esperar hasta que … (Scratch) |
| repeat 4 times, repeat forever     | repetir 4 veces, repetir por siempre (Scratch)    |
| repeat while …, repeat until …     | repetir mientras …, repetir hasta que … (Scratch) |
| if … do … else if … else           | si … hacer … si no, si … si no                    |
| when …                             | cuando …                                          |
| at the same time, wait for all     | al mismo tiempo, esperar a todos                  |
| switch on …, case, otherwise       | según …, caso, en otro caso                       |
| define … with …,                   | definir … con … (Scratch)                         |
| colour sensor D sees red           | sensor de color D ve rojo                         |
| reflection, ambient light          | reflejo, luz ambiente                             |
| is closer than 100 mm, is pressed  | está a menos de 100 mm, está presionado           |
| motor A run clockwise for 360 °    | motor A girar en sentido horario 360 °            |
| set motor speed to …, position     | fijar velocidad del motor … a …, posición         |
| hold, brake, coast                 | mantener, frenar, soltar                          |
| and, or, not, true, false          | y, o, no, verdadero, falso                        |
| random integer from … to …         | número entero al azar de … a …                    |
| round, round up, round down        | redondear, redondear hacia arriba, hacia abajo    |
| print, write, show                 | imprimir, escribir, mostrar                       |
| drive to x … y …, turn to face 90° | ir a x … y …, girar hasta mirar a 90°             |
| a line at x = …                    | una línea en x = …                                |
| close the claw until it holds      | cerrar la pinza hasta que sujete                  |

## The blocks a text quotes

As in Thai, the blocks start in English, and the button En español shows their Spanish words (ADR 0029, D5
step 3). A text of the site quotes a block in the block's Spanish, as the block reads; `es-quotes.json` gives the
English one shown while the blocks are English. A name a program gives (step, deliver, side, count) is the same in every
language.

**A block that a text names is always in “…”**, in a hint's list of blocks too: “repetir 4 veces”: “mover hacia adelante
350 mm”, “girar 90° a la izquierda”. The English needs no quotes there, since its words are the blocks' own, and the
first Spanish left them out as it did: a child read "girar 90° a la izquierda" and looked for it among blocks that said
"turn".

## The clips' captions

The 18 lesson clips speak English or Thai and have Spanish captions ([ADR 0030](../adr/0030-lesson-videos.md) D12):
`public/lesson-captions/<unit>.es.vtt`, one file a clip, plain text. To put a line right, change it there;
`src/lib/learn/lessons/captions.test.ts` says what does not fit. When a clip is filmed again and its English captions
change, that test names it: put its Spanish right first, then its line in `captions-from.json`, beside the test.

- **Times:** the English cues'. A cue may be cut in two where the voice pauses, never moved away from what the picture shows.
- **Room:** at most two rows of 42 letters, and 17 letters a second. Say less before saying it faster.
- **Rows:** break where a breath would be. No row ends with "de", "la", "que", "y" or another word that belongs to the next.
- **Names:** a unit, a level, a button and a block are called what the Spanish site calls them.
- **What the picture shows is English.** A block is named in Spanish, in “…”, then as the picture has it, in brackets:
  “repetir por siempre” (repeat forever). The same for a button, without the quotes: Ejecutar (Run). Once in a clip is
  enough. The names a program gives (step, side, stairs, go) are the same in every language.
- **Said the same in all 18:** "Ahora tú: nivel 3-7, …" (Your turn), "Para familias y docentes:" (For parents and
  teachers), "Pasaste el nivel." (Passed), "Las dos versiones pasan" (Both versions pass), and the last line, "Pruébalo tú
  en matpilot.org: Aprender, unidad 3."

## Words the second reading settled

| Not                                                        | But                                                | Why                                                            |
| ---------------------------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------- |
| arriba de, abajo de la calle (for above, below on the mat) | del lado de arriba, más arriba que                 | "arriba de" is "on top of" in Mexico and much of Latin America |
| hasta dentro de la casa                                    | hasta que quede dentro de, mételo en               | "hasta dentro de" is said of time                              |
| todo recto                                                 | sigue recto, en línea recta                        | Spain                                                          |
| pila de bloques                                            | grupo de bloques                                   | "pila" is a battery                                            |
| espacio, lugar (of "at the same time")                     | parte                                              | "espacio" is room                                              |
| qué tan seguro es                                          | qué tan confiable es                               | "seguro" is safe                                               |
| tapete (the red one on the road)                           | alfombra                                           | the mat is the tapete                                          |
| hacer los bloques                                          | ejecutar los bloques                               | "hacer" is to make                                             |
| testigo (of a relay)                                       | pasar el relevo                                    | a witness                                                      |
| pestaña principal, botón del centro, bloques simples       | pestaña main, botón central, bloques sencillos     | one name for one thing                                         |
| Ejecuta Primero lee el código                              | Ejecuta el programa de 13-3, Primero lee el código | a title that is an order needs "el nivel" before it            |

## For a native reader to judge

- "esperar hasta que sensor de color D ve rojo": a question block has one wording wherever it stands, so after "hasta
  que" its verb is not in the form a teacher would write. Scratch sets its questions in ¿…? instead.
- "ganancia" for the gain of a controller, "navegante" for what works out where the robot is, "jardinera" for a flower
  bed (a nursery teacher in Argentina), "bodega", "marrón" beside Mexico's "café".
- The messages “clear”, “crossing” and “free” stay English, as the programs send them.
- In the clips' captions: "está en x 900, y 700", where "y" may be read as "and" (the levels write it so too); "Arma la
  entrega en un bloque tuyo"; "las líneas negras son faros"; and whether the English name in brackets after a block helps
  or is in the way.
