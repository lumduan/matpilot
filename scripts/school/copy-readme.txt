MATPILOT FOR A ROOM WITHOUT INTERNET
(ภาษาไทยอยู่ถัดไป / En español, al final)
======================================================================

One computer gives MatPilot to all the others in the room.

P| 1. Unpack the whole zip on one computer.
P| 2. That computer needs Python, once, from the internet. It is free:
P|    Windows: "Python install manager" in the Microsoft Store.
P|    macOS and others: www.python.org/downloads (3.7 or newer).
P|    (For Windows 10 and 11 there is another zip with Python in it,
P|    matpilot-school-windows.zip: nothing to install.)
P| 3. Put this computer and the others on the same Wi-Fi or cable.
P|    A Wi-Fi box without internet is enough.
P| 4. Open this folder in a terminal and type:   python serve.py
P|    (macOS, Linux:  python3 serve.py)
P|    Windows 11: right-click in the folder, Open in Terminal.
P|    Press Enter. If a firewall asks, allow it on private networks.
W| 1. Copy the zip to one computer with Windows 10 or 11. Right-click it,
W|    Extract All. There is nothing to install.
W| 2. Put this computer and the others on the same Wi-Fi or cable.
W|    A Wi-Fi box without internet is enough.
W| 3. Windows calls a new network "public" and hides this computer from the
W|    others on it. In Settings, Network & internet, choose your network,
W|    then "Private network". Only where you trust everybody on it.
W| 4. In the unpacked folder, double-click Start-MatPilot. Windows may ask
W|    two things, the first time:
W|    - "Windows protected your PC". It says so of files from the internet
W|      that few people have. If you got the zip from MatPilot's own page,
W|      press More info, then Run anyway.
W|    - The firewall asks about Python, after you press Enter in the black
W|      window. Choose private networks and allow it. This needs an account
W|      that may change the computer (an administrator): with any other,
W|      Windows blocks it whatever you press.
 5. This computer's browser opens a page for the big screen: the address
    for the others and its QR code. The window shows the address too.
 6. On the other devices, type that address in the browser, with http://
    in front, or point the camera at the QR code.

KEEP THE ADDRESS. What the children make is kept in each browser, under
the address it was made at. In the Wi-Fi box's settings, reserve this
computer's address. If you cannot, press Back up on the Learn page at the
end of each meeting, and Restore at the next.

ON THE OTHER DEVICES everything works but connecting a robot, installing
MatPilot and keeping a copy of it: browsers allow those only at https://
addresses. Connect a robot at this computer, in Chrome or Edge, at the
http://localhost address it shows. Type no keys or passwords at an http://
address, and use this only on a network you trust.

IF THE OTHERS CANNOT OPEN IT: are they on the same network? Did the
firewall ask? On Windows, is the network "private"? Does the Wi-Fi keep
devices apart ("guest network", "AP isolation")? Is this computer asleep?
Did a phone leave the Wi-Fi because it has no internet?

W|IF THE FIREWALL ASKED AND THE ANSWER WAS NO, it does not ask again. In
W|Windows Security, Firewall & network protection, Allow an app through
W|firewall, tick Python for private networks. If you move this folder, it
W|asks again.
W|
W|IF WINDOWS DOES NOT LET IT START AT ALL (Smart App Control on some
W|Windows 11, or your school's rules), take the other zip,
W|matpilot-school.zip, and get Python from the Microsoft Store.
W|
W|NOT TRIED IN A SCHOOL YET: a program started this zip on a Windows and
W|all went well, but the questions that Windows asks a person are told
W|here as Microsoft describes them. If one is different, please tell us:
W|https://github.com/lumduan/matpilot/issues
W|
A NEWER COPY goes in place of the old folder. At the same address, the
children's work stays.

MatPilot is free: https://matpilot.org. Its licences: LICENSE, NOTICE.txt.
W|The folder "python" is Python {python} from python.org, unchanged, under its
W|own licence: python\LICENSE.txt.


MATPILOT สำหรับห้องที่ไม่มีอินเทอร์เน็ต
======================================================================

คอมพิวเตอร์เครื่องเดียวแจก MatPilot ให้ทุกเครื่องในห้อง

P| 1. แตกไฟล์ zip ทั้งหมดในคอมพิวเตอร์เครื่องหนึ่ง
P| 2. เครื่องนั้นต้องมี Python ติดตั้งครั้งเดียวผ่านอินเทอร์เน็ต ใช้ฟรี
P|    Windows: "Python install manager" ใน Microsoft Store
P|    macOS และอื่น ๆ: www.python.org/downloads (รุ่น 3.7 ขึ้นไป)
P|    (สำหรับ Windows 10 และ 11 มีไฟล์ zip อีกไฟล์ที่มี Python อยู่ข้างในแล้ว
P|    ชื่อ matpilot-school-windows.zip ไม่ต้องติดตั้งอะไร)
P| 3. ต่อเครื่องนี้กับเครื่องอื่นเข้า Wi-Fi หรือสายแลนเดียวกัน
P|    กล่อง Wi-Fi ที่ไม่มีอินเทอร์เน็ตก็ใช้ได้
P| 4. เปิดโฟลเดอร์นี้ในเทอร์มินัล แล้วพิมพ์   python serve.py
P|    (macOS, Linux:  python3 serve.py)
P|    Windows 11: คลิกขวาในโฟลเดอร์ แล้วเลือก Open in Terminal
P|    กด Enter ถ้าไฟร์วอลล์ถาม ให้อนุญาตสำหรับเครือข่ายส่วนตัว
W| 1. ก๊อปปี้ไฟล์ zip ไปไว้ในคอมพิวเตอร์เครื่องหนึ่งที่เป็น Windows 10 หรือ 11
W|    คลิกขวาที่ไฟล์ แล้วเลือก แยกทั้งหมด (Extract All) ไม่ต้องติดตั้งอะไร
W| 2. ต่อเครื่องนี้กับเครื่องอื่นเข้า Wi-Fi หรือสายแลนเดียวกัน
W|    กล่อง Wi-Fi ที่ไม่มีอินเทอร์เน็ตก็ใช้ได้
W| 3. Windows ถือว่าเครือข่ายใหม่เป็น "สาธารณะ" (Public) และซ่อนเครื่องนี้จากเครื่องอื่น
W|    ไปที่ การตั้งค่า (Settings) > เครือข่ายและอินเทอร์เน็ต (Network & internet)
W|    เลือกเครือข่ายที่ใช้ แล้วเลือก เครือข่ายส่วนตัว (Private network)
W|    ทำเฉพาะเครือข่ายที่ไว้ใจทุกคนที่ใช้
W| 4. ในโฟลเดอร์ที่แตกไฟล์แล้ว ดับเบิลคลิก Start-MatPilot ครั้งแรก Windows อาจถามสองเรื่อง
W|    - "Windows protected your PC" Windows เตือนแบบนี้กับไฟล์จากอินเทอร์เน็ตที่ยังมีคนใช้น้อย
W|      ถ้าเอาไฟล์ zip มาจากหน้าของ MatPilot เอง ให้กด More info (ดูข้อมูลเพิ่มเติม)
W|      แล้วกด Run anyway (ให้เปิดต่อ)
W|    - ไฟร์วอลล์ถามเรื่อง Python หลังจากกด Enter ในหน้าต่างสีดำ ให้เลือกเครือข่ายส่วนตัว
W|      แล้วกดอนุญาต ต้องใช้บัญชีที่แก้ไขเครื่องได้ (ผู้ดูแลระบบ)
W|      ถ้าเป็นบัญชีอื่น กดอะไร Windows ก็จะกั้นไว้
 5. เบราว์เซอร์ของเครื่องนี้จะเปิดหน้าสำหรับจอใหญ่ มีที่อยู่สำหรับเครื่องอื่นและ QR code
    ในหน้าต่างก็มีที่อยู่ให้เห็นด้วย
 6. ที่เครื่องอื่น พิมพ์ที่อยู่นั้นในเบราว์เซอร์ โดยมี http:// นำหน้า
    หรือเอากล้องส่องที่ QR code

ใช้ที่อยู่เดิมทุกครั้ง งานของเด็กเก็บไว้ในเบราว์เซอร์แต่ละเครื่อง ตามที่อยู่ที่ใช้ตอนทำ
ให้จองที่อยู่ของคอมพิวเตอร์เครื่องนี้ไว้ในหน้าตั้งค่าของกล่อง Wi-Fi ถ้าทำไม่ได้
ให้กด สำรอง ในหน้าเรียนตอนจบคาบ แล้วกด กู้คืน ในคาบถัดไป

ที่เครื่องอื่นใช้ได้ทุกอย่าง ยกเว้นการเชื่อมต่อหุ่นจริง การติดตั้ง MatPilot
และการเก็บ MatPilot ไว้ในเครื่อง เพราะเบราว์เซอร์ให้ทำได้เฉพาะที่อยู่แบบ https://
ถ้าจะใช้หุ่นจริง ให้เชื่อมต่อที่คอมพิวเตอร์เครื่องนี้ ใน Chrome หรือ Edge
ที่ที่อยู่ http://localhost ที่เห็น อย่าพิมพ์คีย์หรือรหัสผ่านในที่อยู่แบบ http://
และใช้เฉพาะในเครือข่ายที่ไว้ใจได้

ถ้าเครื่องอื่นเปิดไม่ได้: อยู่ในเครือข่ายเดียวกันไหม ไฟร์วอลล์ถามหรือเปล่า
ถ้าเป็น Windows ตั้งเครือข่ายเป็น "ส่วนตัว" แล้วหรือยัง
Wi-Fi กั้นเครื่องออกจากกันไหม ("guest network", "AP isolation")
คอมพิวเตอร์เครื่องนี้หลับอยู่หรือเปล่า โทรศัพท์ออกจาก Wi-Fi เองเพราะไม่มีอินเทอร์เน็ตหรือเปล่า

W|ถ้าไฟร์วอลล์เคยถามแล้วตอบว่าไม่ มันจะไม่ถามอีก ให้เปิด ความปลอดภัยของ Windows (Windows Security)
W|> Firewall & network protection > Allow an app through firewall
W|แล้วติ๊ก Python สำหรับเครือข่ายส่วนตัว ถ้าย้ายโฟลเดอร์นี้ มันจะถามใหม่
W|
W|ถ้า Windows ไม่ยอมให้เปิดเลย (Smart App Control ใน Windows 11 บางเครื่อง หรือกฎของโรงเรียน)
W|ให้ใช้ไฟล์ zip อีกไฟล์ คือ matpilot-school.zip และติดตั้ง Python จาก Microsoft Store
W|
W|ยังไม่เคยลองในโรงเรียนจริง: มีโปรแกรมเปิดไฟล์ zip นี้บน Windows แล้ว ใช้ได้ดี แต่คำถามที่ Windows ถามคน
W|เขียนไว้ตามที่ Microsoft อธิบาย ถ้าตรงไหนไม่เหมือน ช่วยบอกเราที่ https://github.com/lumduan/matpilot/issues
W|
ชุดที่ใหม่กว่าให้วางแทนโฟลเดอร์เดิม ถ้าที่อยู่เหมือนเดิม งานของเด็กก็ยังอยู่

MatPilot ใช้ฟรี: https://matpilot.org  สัญญาอนุญาต: LICENSE, NOTICE.txt
W|โฟลเดอร์ "python" คือ Python {python} จาก python.org ไม่ได้แก้ไขอะไร
W|สัญญาอนุญาตของ Python อยู่ใน python\LICENSE.txt


MATPILOT PARA UN SALÓN SIN INTERNET
======================================================================

Una computadora les da MatPilot a todas las demás del salón.

P| 1. Descomprime todo el zip en una computadora.
P| 2. Esa computadora necesita Python, una sola vez, de internet. Es gratis:
P|    Windows: "Python install manager" en Microsoft Store.
P|    macOS y otros: www.python.org/downloads (3.7 o más nuevo).
P|    (Para Windows 10 y 11 hay otro zip que ya trae Python,
P|    matpilot-school-windows.zip: no hay que instalar nada.)
P| 3. Conecta esta computadora y las demás al mismo Wi-Fi o cable.
P|    Basta un aparato de Wi-Fi sin internet.
P| 4. Abre esta carpeta en una terminal y escribe:   python serve.py
P|    (macOS, Linux:  python3 serve.py)
P|    Windows 11: clic derecho en la carpeta, Abrir en Terminal.
P|    Presiona Enter. Si un firewall pregunta, permítelo en redes privadas.
W| 1. Copia el zip a una computadora con Windows 10 u 11. Clic derecho en
W|    él, Extraer todo. No hay que instalar nada.
W| 2. Conecta esta computadora y las demás al mismo Wi-Fi o cable.
W|    Basta un aparato de Wi-Fi sin internet.
W| 3. Windows llama "pública" a una red nueva y esconde esta computadora de
W|    las demás. En Configuración, Red e Internet, elige tu red y luego "Red
W|    privada" (Private network). Solo donde confíes en todas las personas
W|    de la red.
W| 4. En la carpeta descomprimida, haz doble clic en Start-MatPilot. Windows
W|    puede preguntar dos cosas, la primera vez:
W|    - "Windows protegió su PC" (Windows protected your PC). Lo dice de
W|      archivos de internet que poca gente tiene. Si bajaste el zip de la
W|      página de MatPilot, presiona Más información y luego Ejecutar de
W|      todas formas.
W|    - El firewall pregunta por Python, después de que presionas Enter en
W|      la ventana negra. Elige redes privadas y permítelo. Necesitas una
W|      cuenta que pueda cambiar la computadora (administrador): con otra,
W|      Windows lo bloquea sin importar qué presiones.
 5. El navegador de esta computadora abre una página para la pantalla
    grande: la dirección para las demás y su código QR. La ventana también
    muestra la dirección.
 6. En los demás dispositivos, escribe esa dirección en el navegador, con
    http:// al principio, o apunta la cámara al código QR.

USA SIEMPRE LA MISMA DIRECCIÓN. Lo que hacen las niñas y los niños se
guarda en cada navegador, en la dirección donde lo hicieron. En los ajustes
del aparato de Wi-Fi, reserva la dirección de esta computadora. Si no
puedes, presiona Respaldar en la página Aprender al final de cada sesión, y
Restaurar en la siguiente.

EN LOS DEMÁS DISPOSITIVOS funciona todo menos conectar un robot, instalar
MatPilot y guardar una copia: los navegadores solo lo permiten en
direcciones https://. Conecta el robot a esta computadora, en Chrome o Edge,
en la dirección http://localhost que muestra. No escribas claves ni
contraseñas en una dirección http://, y usa esto solo en una red en la que
confíes.

SI LOS DEMÁS NO PUEDEN ABRIRLA: ¿están en la misma red? ¿Preguntó el
firewall? En Windows, ¿la red es "privada"? ¿El Wi-Fi separa los
dispositivos ("guest network", "AP isolation")? ¿Esta computadora está
dormida? ¿Un celular dejó el Wi-Fi porque no tiene internet?

W|SI EL FIREWALL PREGUNTÓ Y LA RESPUESTA FUE NO, no vuelve a preguntar. En
W|Seguridad de Windows, Firewall y protección de red, Permitir una
W|aplicación a través del firewall, marca Python para redes privadas. Si
W|mueves esta carpeta, pregunta otra vez.
W|
W|SI WINDOWS NO LO DEJA INICIAR (Smart App Control en algunos Windows 11, o
W|las reglas de tu escuela), usa el otro zip, matpilot-school.zip, e instala
W|Python desde Microsoft Store.
W|
W|TODAVÍA SIN PROBAR EN UNA ESCUELA: un programa inició este zip en un
W|Windows y todo salió bien, pero lo que Windows pregunta a una persona se
W|cuenta aquí como lo describe Microsoft. Si algo es distinto, avísanos:
W|https://github.com/lumduan/matpilot/issues
W|
UNA COPIA MÁS NUEVA va en lugar de la carpeta anterior. En la misma
dirección, el trabajo de las niñas y los niños se queda.

MatPilot es gratis: https://matpilot.org. Sus licencias: LICENSE, NOTICE.txt.
W|La carpeta "python" es Python {python} de python.org, sin cambios, con su
W|propia licencia: python\LICENSE.txt.
