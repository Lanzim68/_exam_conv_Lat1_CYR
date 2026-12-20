// ===== Настройка pdf.js =====
// Указываем worker (обязательно для pdf.js)
if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
}

// ===== Декодеры =====

// Режим 1: WinAnsi/Latin-1 → UTF-8 (CP1251)
function decodeWinAnsi(str) {
  const bytes = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    bytes[i] = code <= 0xFF ? code : 0x3F;
  }
  try {
    return new TextDecoder('windows-1251').decode(bytes);
  } catch (e) {
    return str;
  }
}

// Режим 2: ручная карта символов
const MANUAL_MAP = {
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

// ===== Извлечение текста из PDF =====
async function extractPdfText(file) {
  const buf = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
  let full = '';
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const pageText = content.items.map(item => item.str).join(' ');
    full += pageText + '\n\n';
  }
  return full.trim();
}

// ===== UI =====
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const fileName = document.getElementById('fileName');
const output = document.getElementById('output');
const status = document.getElementById('status');
const convertBtn = document.getElementById('convertBtn');
const clearBtn = document.getElementById('clearBtn');
const copyBtn = document.getElementById('copyBtn');

let currentText = ''; // исходный извлечённый текст

function getMode() {
  return document.querySelector('input[name="mode"]:checked').value;
}

function setStatus(msg, isError = false) {
  status.textContent = msg;
  status.className = 'status' + (isError ? ' error' : '');
}

// Обработка файла
async function handleFile(file) {
  if (!file) return;
  if (file.type !== 'application/pdf') {
    setStatus('Это не PDF-файл.', true);
    return;
  }

  fileName.textContent = file.name;
  setStatus('Извлекаю текст из PDF...');

  try {
    currentText = await extractPdfText(file);
    if (!currentText.trim()) {
      setStatus('В PDF не найден текстовый слой (возможно, скан).', true);
      return;
    }
    // Автоматически конвертируем
    runConvert();
  } catch (err) {
    console.error(err);
    setStatus('Ошибка чтения PDF: ' + err.message, true);
  }
}

function runConvert() {
  if (!currentText.trim()) {
    setStatus('Сначала загрузите PDF.', true);
    return;
  }

  const mode = getMode();
  const result = mode === 'winansi'
    ? decodeWinAnsi(currentText)
    : decodeManual(currentText);

  output.value = result;

  const looksBroken = /[-:<>@#\$%\^&\*0-9]{4,}/.test(result);
  if (looksBroken) {
    setStatus('Готово, но остались подозрительные символы — попробуйте другой режим.', true);
  } else {
    setStatus('Готово: текст декодирован.');
  }
}

// Drag-and-drop
['dragenter', 'dragover'].forEach(evt => {
  dropZone.addEventListener(evt, e => {
    e.preventDefault();
    e.stopPropagation();
    dropZone.classList.add('dragover');
  });
});

['dragleave', 'drop'].forEach(evt => {
  dropZone.addEventListener(evt, e => {
    e.preventDefault();
    e.stopPropagation();
    dropZone.classList.remove('dragover');
  });
});

dropZone.addEventListener('drop', e => {
  const file = e.dataTransfer.files && e.dataTransfer.files[0];
  handleFile(file);
});

// Клик по зоне — открыть диалог выбора файла
dropZone.addEventListener('click', e => {
  if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'LABEL') {
    fileInput.click();
  }
});

fileInput.addEventListener('change', e => {
  handleFile(e.target.files[0]);
});

// Кнопки
convertBtn.addEventListener('click', runConvert);

clearBtn.addEventListener('click', () => {
  currentText = '';
  output.value = '';
  fileName.textContent = '';
  fileInput.value = '';
  setStatus('');
});

copyBtn.addEventListener('click', async () => {
  if (!output.value) return;
  try {
    await navigator.clipboard.writeText(output.value);
    setStatus('Результат скопирован в буфер обмена.');
  } catch (e) {
    setStatus('Не удалось скопировать: ' + e.message, true);
  }
});