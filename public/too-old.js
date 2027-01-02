/*
 * The note in a browser too old for MatPilot (src/lib/compat/too-old.ts): the page's words are
 * there, but its code cannot run, so its buttons and blocks do nothing. Only such a browser
 * fetches this file. Written in the oldest JavaScript: nothing newer than 2009, in words too.
 */
(function () {
  var words = {
    en: 'This browser is too old for MatPilot, so the blocks and buttons do not work here. Update this device, or open MatPilot in a newer browser: Chrome or Edge from 2022 or later, Firefox from 2023 or later, or Safari 15.4 or later.',
    th: 'เบราว์เซอร์นี้เก่าเกินไปสำหรับ MatPilot บล็อกและปุ่มจึงใช้ไม่ได้ ลองอัปเดตเครื่องนี้ หรือเปิด MatPilot ในเบราว์เซอร์ที่ใหม่กว่า: Chrome หรือ Edge ตั้งแต่ปี 2022, Firefox ตั้งแต่ปี 2023 หรือ Safari 15.4 ขึ้นไป',
    es: 'Este navegador es demasiado antiguo para MatPilot, así que los bloques y los botones no funcionan aquí. Actualiza este dispositivo o abre MatPilot en un navegador más nuevo: Chrome o Edge de 2022 o después, Firefox de 2023 o después, o Safari 15.4 o después.',
  };
  function show() {
    var note = document.createElement('div');
    note.id = 'browser-too-old';
    note.setAttribute('role', 'alert');
    note.textContent = words[document.documentElement.lang] || words.en;
    document.body.appendChild(note);
  }
  if (document.body) show();
  else document.addEventListener('DOMContentLoaded', show);
})();
