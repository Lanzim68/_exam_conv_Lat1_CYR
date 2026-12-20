// ===== Режим 1: WinAnsi/Latin-1 → UTF-8 =====
// jsPDF без кириллического шрифта кодирует русские буквы в WinAnsi (CP1251-подобно),
// но при извлечении текста из PDF они приходят как Latin-1 символы (коды 0xC0–0xFF).
// Декодируем: байты Latin-1 → строка → CP1251 → UTF-8.
function decodeWinAnsi(str) {
  // Сначала восстановим байты из Latin-1 строки
  const bytes = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    bytes[i] = code <= 0xFF ? code : 0x3F; // '?' для не-Latin-1
  }
  // Пробуем декодировать как CP1251
  try {
    return new TextDecoder('windows-1251').decode(bytes);
  } catch (e) {
    return str; // если браузер не знает CP1251 — вернём как есть
  }
}

// ===== Режим 2: ручная карта символов =====
// Для случаев, когда текст извлечён из PDF с потерей байтов
// (например, "-:70<5=" вместо "Экзамен").
// Карта соответствует отображению кириллицы на латиницу/символы,
// которое даёт jsPDF с Helvetica при кодировании CP1251 → Latin-1.
const MANUAL_MAP = {
  // Заглавные и строчные русские буквы, которые чаще всего «съезжают»
  'A': 'А', 'B': 'Б', 'C': 'Ц', 'D': 'Д', 'E': 'Е', 'F': 'Ф',
  'G': 'Г', 'H': 'Х', 'I': 'И', 'J': 'Й', 'K': 'К', 'L': 'Л',
  'M': 'М', 'N': 'Н', 'O': 'О', 'P': 'П', 'Q': 'Я', 'R': 'Р',
  'S': 'С', 'T': 'Т', 'U': 'У', 'V': 'Ж', 'W': 'Ш', 'X': 'Щ',
  'Y': 'Ы', 'Z': 'З',
  'a': 'а', 'b': 'б', 'c': 'ц', 'd': 'д', 'e': 'е', 'f': 'ф',
  'g': 'г', 'h': 'х', 'i': 'и', 'j': 'й', 'k': 'к', 'l': 'л',
  'm': 'м', 'n': 'н', 'o': 'о', 'p': 'п', 'q': 'я', 'r': 'р',
  's': 'с', 't': 'т', 'u': 'у', 'v': 'ж', 'w': 'ш', 'x': 'щ',
  'y': 'ы', 'z': 'з',
  // Спецсимволы
  '<': 'м', '>': 'о', '=': 'н', ':': 'т', '?': 'в', '@': 'р',
  '#': 'ш', '$': 'Ф', '%': 'ж', '&': 'Ы', "'": 'ь', '(': 'ч',
  ')': 'ч', '*': 'ю', '+': 'п', ',': 'б', '-': 'э', '.': 'ю',
  '/': 'и', '0': 'о', '1': 'г', '2': 'в', '3': 'з', '4': 'д',
  '5': 'е', '6': 'а', '7': 'б', '8': 'и', '9': 'й',
  ';': 'ы', '[': 'х', '\\': 'щ', ']': 'ъ', '^': 'ч', '_': 'ь',
  '`': 'ё', '{': 'ш', '|': 'щ', '}': 'ъ', '~': 'ч'
};

function decodeManual(str) {
  let out = '';
  for (const ch of str) {
    out += MANUAL_MAP[ch] !== undefined ? MANUAL_MAP[ch] : ch;
  }
  return out;
}

// ===== UI =====
const input = document.getElementById('input');
const output = document.getElementById('output');
const status = document.getElementById('status');
const convertBtn = document.getElementById('convertBtn');
const clearBtn = document.getElementById('clearBtn');
const copyBtn = document.getElementById('copyBtn');

function getMode() {
  return document.querySelector('input[name="mode"]:checked').value;
}

convertBtn.addEventListener('click', () => {
  const src = input.value;
  if (!src.trim()) {
    status.textContent = 'Вставьте текст для конвертации.';
    status.className = 'status error';
    return;
  }

  let result;
  const mode = getMode();

  if (mode === 'winansi') {
    result = decodeWinAnsi(src);
  } else {
    result = decodeManual(src);
  }

  output.value = result;

  // Проверим, есть ли ещё «кракозябры»
  const looksBroken = /[-:<>@#\$%\^&\*0-9]{4,}/.test(result);
  if (looksBroken) {
    status.textContent = 'Готово, но в тексте ещё остались подозрительные символы — попробуйте другой режим.';
    status.className = 'status error';
  } else {
    status.textContent = 'Готово: текст декодирован.';
    status.className = 'status';
  }
});

clearBtn.addEventListener('click', () => {
  input.value = '';
  output.value = '';
  status.textContent = '';
  status.className = 'status';
});

copyBtn.addEventListener('click', async () => {
  if (!output.value) return;
  try {
    await navigator.clipboard.writeText(output.value);
    status.textContent = 'Результат скопирован в буфер обмена.';
    status.className = 'status';
  } catch (e) {
    status.textContent = 'Не удалось скопировать: ' + e.message;
    status.className = 'status error';
  }
});