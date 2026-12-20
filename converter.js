// ===== Настройка pdf.js =====
if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
}

// ===== 1. Точная таблица байтов jsPDF (Helvetica/WinAnsi) для русского CP1251 =====
// Ключ — код символа (0..255), значение — русская буква.
// Соответствует тому, как старый jsPDF без TTF-шрифта кодирует кириллицу:
// 0xC0..0xFF — заглавные и строчные, 0x80..0xBF и ASCII — спецсимволы и цифры.
const CP1251_TO_UNICODE = {
  0xC0: 'А', 0xC1: 'Б', 0xC2: 'В', 0xC3: 'Г', 0xC4: 'Д', 0xC5: 'Е', 0xC6: 'Ж', 0xC7: 'З',
  0xC8: 'И', 0xC9: 'Й', 0xCA: 'К', 0xCB: 'Л', 0xCC: 'М', 0xCD: 'Н', 0xCE: 'О', 0xCF: 'П',
  0xD0: 'Р', 0xD1: 'С', 0xD2: 'Т', 0xD3: 'У', 0xD4: 'Ф', 0xD5: 'Х', 0xD6: 'Ц', 0xD7: 'Ч',
  0xD8: 'Ш', 0xD9: 'Щ', 0xDA: 'Ъ', 0xDB: 'Ы', 0xDC: 'Ь', 0xDD: 'Э', 0xDE: 'Ю', 0xDF: 'Я',
  0xE0: 'а', 0xE1: 'б', 0xE2: 'в', 0xE3: 'г', 0xE4: 'д', 0xE5: 'е', 0xE6: 'ж', 0xE7: 'з',
  0xE8: 'и', 0xE9: 'й', 0xEA: 'к', 0xEB: 'л', 0xEC: 'м', 0xED: 'н', 0xEE: 'о', 0xEF: 'п',
  0xF0: 'р', 0xF1: 'с', 0xF2: 'т', 0xF3: 'у', 0xF4: 'ф', 0xF5: 'х', 0xF6: 'ц', 0xF7: 'ч',
  0xF8: 'ш', 0xF9: 'щ', 0xFA: 'ъ', 0xFB: 'ы', 0xFC: 'ь', 0xFD: 'э', 0xFE: 'ю', 0xFF: 'я',
  0xA8: 'Ё', 0xB8: 'ё', 0xB9: '№', 0x96: '–', 0x97: '—', 0xAB: '«', 0xBB: '»', 0x85: '…'
};

// Таблица для тех случаев, когда pdf.js отдаёт уже ASCII-замену цифр и знаков
// (как в вашем файле: "-:70<5=", "P222", "B2>B", "8;5B").
// ВАЖНО: применяется ТОЛЬКО к словам, которые выглядят как закодированные
// (содержат цифры/знаки внутри слова или заглавные латинские посреди слова),
// чтобы не портить даты, группы и обычные латинские сокращения.
const ASCII_CRYPTO_MAP = {
  '-': 'Э', ':': 'т', '7': 'к', '0': 'з', '<': 'а', '5': 'м', '=': 'е',
  '>': 'о', '@': 'р', '?': 'в', 'C': 'С', '8': 'и', ';': 'л', 'A': 'а',
  'B': 'т', 'D': 'д', 'E': 'е', 'F': 'ф', 'G': 'г', 'H': 'х', 'I': 'и',
  'J': 'й', 'K': 'к', 'L': 'л', 'M': 'м', 'N': 'н', 'O': 'о', 'P': 'п',
  'Q': 'я', 'R': 'р', 'S': 'с', 'T': 'т', 'U': 'у', 'V': 'ж', 'W': 'ш',
  'X': 'щ', 'Y': 'ы', 'Z': 'з',
  'a': 'а', 'b': 'б', 'c': 'ц', 'd': 'д', 'e': 'е', 'f': 'ф', 'g': 'г',
  'h': 'х', 'i': 'и', 'j': 'й', 'k': 'к', 'l': 'л', 'm': 'м', 'n': 'н',
  'o': 'о', 'p': 'п', 'q': 'я', 'r': 'р', 's': 'с', 't': 'т', 'u': 'у',
  'v': 'ж', 'w': 'ш', 'x': 'щ', 'y': 'ы', 'z': 'з',
  '1': 'г', '2': 'в', '3': 'з', '4': 'д', '6': 'а', '9': 'й',
  '#': 'ш', '$': 'Ф', '%': 'ж', '&': 'Ы', "'": 'ь', '(': 'ч', ')': 'ч',
  '*': 'ю', '+': 'п', ',': 'б', '/': 'и'
};

// ===== 2. Декодеры =====

// Режим 1: побайтово через CP1251 (когда в тексте символы U+0080..U+00FF)
function decodeByteCp1251(str) {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (CP1251_TO_UNICODE[code] !== undefined) {
      out += CP1251_TO_UNICODE[code];
    } else if (code <= 0xFF) {
      out += str[i];
    } else {
      out += str[i];
    }
  }
  return out;
}

// Проверка: похоже ли слово на ASCII-криптограмму из jsPDF
// (например: "-:70<5=", "P222", "B2>B", "8;5B", "04=85", ">?@>A")
function looksEncodedWord(word) {
  if (!word) return false;
  // Уже есть кириллица — не трогаем
  if (/[А-Яа-яЁё]/.test(word)) return false;
  // Есть последовательность цифр как дата/номер (20.12.2026, 12:29:42) — не трогаем
  if (/^\d{2}[.:]\d{2}[.:]\d{2,4}$/.test(word)) return false;
  if (/^\d+$/.test(word) && word.length <= 2) return false; // "17", "7"
  // Признак криптограммы: цифры/спецзнаки внутри или в начале/конце слова
  // или слово из одних заглавных латинских длиной >=3
  return (
    /[-:<>@?=]/.test(word) ||
    /[0-9]/.test(word) ||
    /^[A-Z]{2,}$/.test(word) ||
    (/[A-Za-z]/.test(word) && /[0-9<>@?=:]/.test(word))
  );
}

// Декодирование одного «слова-криптограммы»
function decodeCryptoWord(word) {
  // Пропускаем настоящие даты/время полностью
  if (/^\d{2}[.]\d{2}[.]\d{4},?$/.test(word) || /^\d{2}:\d{2}:\d{2}$/.test(word)) {
    return word;
  }
  let out = '';
  for (const ch of word) {
    if (ASCII_CRYPTO_MAP[ch] !== undefined) out += ASCII_CRYPTO_MAP[ch];
    else out += ch;
  }
  return out;
}

// Умный построчный декодер: сохраняет даты, группы (Р222), числа,
// но декодирует слова-криптограммы.
function decodeSmartText(text) {
  // Сначала если есть байты U+0080..U+00FF — прогоняем побайтовый CP1251
  const hasHighBytes = /[\u0080-\u00FF]/.test(text);
  if (hasHighBytes) {
    return decodeByteCp1251(text);
  }

  // Иначе работаем построчно по словам
  return text.split(/(\s+)/).map(token => {
    if (/^\s+$/.test(token)) return token;
    // Очищаем знаки препинания по краям для проверки
    const m = token.match(/^([«"(\[]?)(.*?)([»")\],.;:!?]?)$/);
    if (!m) return token;
    const [, pre, core, post] = m;
    if (!core) return token;
    if (looksEncodedWord(core)) {
      return pre + decodeCryptoWord(core) + post;
    }
    return token;
  }).join('');
}

// ===== 3. Извлечение текста из PDF =====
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

// ===== 4. UI =====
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
    // Автовыбор режима: если в тексте уже есть кириллица — режим 1, иначе режим 2
    const hasCyr = /[А-Яа-яЁё]/.test(currentText);
    const radio = document.querySelector(`input[name="mode"][value="${hasCyr ? 'winansi' : 'manual'}"]`);
    if (radio) radio.checked = true;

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
  const result = (mode === 'winansi')
    ? decodeByteCp1251(currentText)
    : decodeSmartText(currentText);

  output.value = result;

  const cyr = (result.match(/[А-Яа-яЁё]/g) || []).length;
  const total = result.replace(/\s/g, '').length || 1;
  const ratio = Math.round(cyr / total * 100);

  if (ratio < 25) {
    setStatus(`Готово, но кириллицы ${ratio}% — переключите режим и нажмите «Конвертировать».`, true);
  } else {
    setStatus(`Готово: текст декодирован (кириллица ${ratio}%).`);
  }
}

// ===== Drag-and-drop =====
['dragenter', 'dragover'].forEach(evt => {
  dropZone.addEventListener(evt, e => {
    e.preventDefault(); e.stopPropagation();
    dropZone.classList.add('dragover');
  });
});
['dragleave', 'drop'].forEach(evt => {
  dropZone.addEventListener(evt, e => {
    e.preventDefault(); e.stopPropagation();
    dropZone.classList.remove('dragover');
  });
});
dropZone.addEventListener('drop', e => {
  const file = e.dataTransfer.files && e.dataTransfer.files[0];
  handleFile(file);
});
dropZone.addEventListener('click', e => {
  if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'LABEL') fileInput.click();
});
fileInput.addEventListener('change', e => handleFile(e.target.files[0]));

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