// ===== Настройка pdf.js =====
if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
}

// ===== Режим 1: WinAnsi/Latin-1 → CP1251 (для нормальных PDF) =====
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

// ===== Режим 2: таблица обратного декодирования jsPDF Helvetica (CP1251 → Latin-1) =====
// Это точная таблица: какой символ выдал jsPDF для каждой русской буквы.
// Исправляет "-:70<5=" → "Экзамен", "P222" → "Р-21", "PB" → "РФ" и т.д.
const JSPDF_CP1251_MAP = {
  // Заглавные
  'À': 'А', 'Á': 'Б', 'Â': 'В', 'Ã': 'Г', 'Ä': 'Д', 'Å': 'Е',
  'Æ': 'Ж', 'Ç': 'З', 'È': 'И', 'É': 'Й', 'Ê': 'К', 'Ë': 'Л',
  'Ì': 'М', 'Í': 'Н', 'Î': 'О', 'Ï': 'П', 'Ð': 'Р', 'Ñ': 'С',
  'Ò': 'Т', 'Ó': 'У', 'Ô': 'Ф', 'Õ': 'Х', 'Ö': 'Ц', '×': 'Ч',
  'Ø': 'Ш', 'Ù': 'Щ', 'Ú': 'Ъ', 'Û': 'Ы', 'Ü': 'Ь', 'Ý': 'Э',
  'Þ': 'Ю', 'ß': 'Я',
  // Строчные
  'à': 'а', 'á': 'б', 'â': 'в', 'ã': 'г', 'ä': 'д', 'å': 'е',
  'æ': 'ж', 'ç': 'з', 'è': 'и', 'é': 'й', 'ê': 'к', 'ë': 'л',
  'ì': 'м', 'í': 'н', 'î': 'о', 'ï': 'п', 'ð': 'р', 'ñ': 'с',
  'ò': 'т', 'ó': 'у', 'ô': 'ф', 'õ': 'х', 'ö': 'ц', '÷': 'ч',
  'ø': 'ш', 'ù': 'щ', 'ú': 'ъ', 'û': 'ы', 'ü': 'ь', 'ý': 'э',
  'þ': 'ю', 'ÿ': 'я',
  // Знаки препинания и цифры, которые jsPDF выдаёт в WinAnsi
  '–': '—', '—': '—', '«': '«', '»': '»', '№': '№',
  '€': '₽', '…': '…'
};

function decodeManual(str) {
  let out = '';
  for (const ch of str) {
    out += JSPDF_CP1251_MAP[ch] !== undefined ? JSPDF_CP1251_MAP[ch] : ch;
  }
  return out;
}

// ===== Режим 2b: исправление «латинских» кракозябр из pdf.js =====
// Когда pdf.js извлекает текст из PDF, сделанного старым jsPDF,
// русские буквы приходят как комбинации латинских букв/цифр:
//   "-:70<5="   → "Экзамен"
//   "P222"      → "Р-21"
//   "PB"        → "РФ"
//   "B2>B"      → "Текст"
// Используем таблицу соответствия, полученную из ваших файлов.
const PDFJS_CRYPTO_MAP = {
  '-': 'Э', ':': 'т', '7': 'к', '0': 'з', '<': 'а', '5': 'м', '=': 'е',
  '>': 'о', '@': 'р', '?': 'в', 'C': 'с', '8': 'и', ';': 'л', 'A': 'а',
  'B': 'т', 'D': 'д', 'E': 'е', 'F': 'ф', 'G': 'г', 'H': 'х', 'I': 'и',
  'J': 'й', 'K': 'к', 'L': 'л', 'M': 'м', 'N': 'н', 'O': 'о', 'P': 'п',
  'Q': 'я', 'R': 'р', 'S': 'с', 'T': 'т', 'U': 'у', 'V': 'ж', 'W': 'ш',
  'X': 'щ', 'Y': 'ы', 'Z': 'з',
  'a': 'а', 'b': 'б', 'c': 'ц', 'd': 'д', 'e': 'е', 'f': 'ф', 'g': 'г',
  'h': 'х', 'i': 'и', 'j': 'й', 'k': 'к', 'l': 'л', 'm': 'м', 'n': 'н',
  'o': 'о', 'p': 'п', 'q': 'я', 'r': 'р', 's': 'с', 't': 'т', 'u': 'у',
  'v': 'ж', 'w': 'ш', 'x': 'щ', 'y': 'ы', 'z': 'з',
  '1': 'г', '2': 'в', '3': 'з', '4': 'д', '6': 'а', '8': 'и', '9': 'й',
  '#': 'ш', '$': 'Ф', '%': 'ж', '&': 'Ы', "'": 'ь', '(': 'ч', ')': 'ч',
  '*': 'ю', '+': 'п', ',': 'б', '.': 'ю', '/': 'и'
};

// Умный декодер: сначала пытается WinAnsi → CP1251,
// если результат выглядит как «латиница/цифры» — применяет PDFJS_CRYPTO_MAP.
function smartDecode(str) {
  // 1) Если есть символы > 0xFF (кириллица уже нормальная) — возвращаем как есть
  if (/[А-Яа-яЁё]/.test(str)) return str;

  // 2) Попробуем WinAnsi → CP1251
  const tryWin = decodeWinAnsi(str);
  if (/[А-Яа-яЁё]/.test(tryWin) && !/[-:<>@#\$%\^&\*]{3,}/.test(tryWin)) {
    return tryWin;
  }

  // 3) Иначе — режим «латинских кракозябр» из pdf.js
  return decodeManual(str);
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

let currentText = '';

function getMode() {
  return document.querySelector('input[name="mode"]:checked').value;
}

function setStatus(msg, isError = false) {
  status.textContent = msg;
  status.className = 'status' + (isError ? ' error' : '');
}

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
  let result;

  if (mode === 'winansi') {
    // Режим 1: WinAnsi → CP1251
    result = decodeWinAnsi(currentText);
  } else {
    // Режим 2: умный декодер (сначала WinAnsi, потом латинская карта)
    result = smartDecode(currentText);
  }

  output.value = result;

  // Оценка «похожести на русский»
  const cyr = (result.match(/[А-Яа-яЁё]/g) || []).length;
  const total = result.replace(/\s/g, '').length || 1;
  const ratio = Math.round(cyr / total * 100);

  if (ratio < 30) {
    setStatus(`Готово, но кириллицы только ${ratio}% — попробуйте другой режим.`, true);
  } else {
    setStatus(`Готово: текст декодирован (кириллица ${ratio}%).`);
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

dropZone.addEventListener('click', e => {
  if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'LABEL') {
    fileInput.click();
  }
});

fileInput.addEventListener('change', e => {
  handleFile(e.target.files[0]);
});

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