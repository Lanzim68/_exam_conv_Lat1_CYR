// ===== Настройка pdf.js =====
if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
}

// ===== 1. Таблица CP1251 (побайтовое декодирование) =====
const CP1251_TO_UNICODE = {
  0xC0:'А',0xC1:'Б',0xC2:'В',0xC3:'Г',0xC4:'Д',0xC5:'Е',0xC6:'Ж',0xC7:'З',
  0xC8:'И',0xC9:'Й',0xCA:'К',0xCB:'Л',0xCC:'М',0xCD:'Н',0xCE:'О',0xCF:'П',
  0xD0:'Р',0xD1:'С',0xD2:'Т',0xD3:'У',0xD4:'Ф',0xD5:'Х',0xD6:'Ц',0xD7:'Ч',
  0xD8:'Ш',0xD9:'Щ',0xDA:'Ъ',0xDB:'Ы',0xDC:'Ь',0xDD:'Э',0xDE:'Ю',0xDF:'Я',
  0xE0:'а',0xE1:'б',0xE2:'в',0xE3:'г',0xE4:'д',0xE5:'е',0xE6:'ж',0xE7:'з',
  0xE8:'и',0xE9:'й',0xEA:'к',0xEB:'л',0xEC:'м',0xED:'н',0xEE:'о',0xEF:'п',
  0xF0:'р',0xF1:'с',0xF2:'т',0xF3:'у',0xF4:'ф',0xF5:'х',0xF6:'ц',0xF7:'ч',
  0xF8:'ш',0xF9:'щ',0xFA:'ъ',0xFB:'ы',0xFC:'ь',0xFD:'э',0xFE:'ю',0xFF:'я',
  0xA8:'Ё',0xB8:'ё',0xB9:'№',0x96:'–',0x97:'—',0xAB:'«',0xBB:'»',0x85:'…'
};

// ===== 2. Таблица ASCII-криптограмм jsPDF (как в вашем файле) =====
const ASCII_CRYPTO_MAP = {
  '-':'Э', ':':'т', '7':'к', '0':'з', '<':'а', '5':'м', '=':'е',
  '>':'о', '@':'р', '?':'в', 'C':'С', '8':'и', ';':'л', 'A':'а',
  'B':'т', 'D':'д', 'E':'е', 'F':'ф', 'G':'г', 'H':'х', 'I':'и',
  'J':'й', 'K':'к', 'L':'л', 'M':'м', 'N':'н', 'O':'о', 'P':'п',
  'Q':'я', 'R':'р', 'S':'с', 'T':'т', 'U':'у', 'V':'ж', 'W':'ш',
  'X':'щ', 'Y':'ы', 'Z':'з',
  'a':'а','b':'б','c':'ц','d':'д','e':'е','f':'ф','g':'г',
  'h':'х','i':'и','j':'й','k':'к','l':'л','m':'м','n':'н',
  'o':'о','p':'п','q':'я','r':'р','s':'с','t':'т','u':'у',
  'v':'ж','w':'ш','x':'щ','y':'ы','z':'з',
  '1':'г','2':'в','3':'з','4':'д','6':'а','9':'й',
  '#':'ш','$':'Ф','%':'ж','&':'Ы',"'":'ь','(':'ч',')':'ч',
  '*':'ю','+':'п',',':'б','/':'и'
};

// ===== 3. Декодеры =====

// Режим 1: побайтово CP1251
function decodeByteCp1251(str) {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    out += CP1251_TO_UNICODE[code] !== undefined ? CP1251_TO_UNICODE[code] : str[i];
  }
  return out;
}

// Режим 2: посимвольное декодирование ASCII-криптограмм
// ВАЖНО: сохраняем пробелы, переносы строк и знаки препинания
function decodeAsciiCrypto(text) {
  let out = '';
  for (const ch of text) {
    if (ch === ' ' || ch === '\n' || ch === '\r' || ch === '\t') {
      out += ch;
    } else if (ASCII_CRYPTO_MAP[ch] !== undefined) {
      out += ASCII_CRYPTO_MAP[ch];
    } else {
      out += ch;
    }
  }
  return out;
}

// Универсальный декодер, который пробует оба режима и выбирает лучший
// по количеству кириллицы.
function decodeBest(text) {
  const r1 = decodeByteCp1251(text);
  const r2 = decodeAsciiCrypto(text);

  const score = s => (s.match(/[А-Яа-яЁё]/g) || []).length;

  if (score(r2) > score(r1)) return { text: r2, mode: 'ascii-crypto' };
  return { text: r1, mode: 'cp1251' };
}

// ===== 4. Извлечение текста из PDF =====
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

// ===== 5. UI =====
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const fileName = document.getElementById('fileName');
const output = document.getElementById('output');
const status = document.getElementById('status');
const convertBtn = document.getElementById('convertBtn');
const clearBtn = document.getElementById('clearBtn');
const copyBtn = document.getElementById('copyBtn');

let currentText = '';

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

  // Всегда выбираем лучший результат автоматически
  const best = decodeBest(currentText);
  output.value = best.text;

  const cyr = (best.text.match(/[А-Яа-яЁё]/g) || []).length;
  const total = best.text.replace(/\s/g, '').length || 1;
  const ratio = Math.round(cyr / total * 100);

  if (ratio < 10) {
    // Показываем сырой текст в консоли и в статусе — чтобы понять, что пришло
    console.log('RAW TEXT:', JSON.stringify(currentText.slice(0, 300)));
    setStatus(`Кириллицы ${ratio}%. Сырой текст: ${currentText.slice(0, 120)}...`, true);
  } else {
    setStatus(`Готово (${best.mode}): кириллица ${ratio}%.`);
  }
}

// Drag-and-drop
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
