document.addEventListener('DOMContentLoaded', () => {
  // ==========================================
  // 1. ระบบเปลี่ยน THEME ร่วมกันทั้งเครือข่าย SEIKO
  // ==========================================
  const themes = [
    { id: 'abyssal',  label: 'ABYSSAL' },
    { id: 'phosphor', label: 'PHOSPHOR' },
    { id: 'amber',    label: 'AMBER CRT' },
    { id: 'titanium', label: 'TITANIUM' }
  ];

  let currentThemeIdx = 0;
  const savedThemeId = localStorage.getItem('seiko_labs_theme');
  if (savedThemeId) {
    const idx = themes.findIndex(t => t.id === savedThemeId);
    if (idx !== -1) currentThemeIdx = idx;
  }

  function applyTheme(idx) {
    const t = themes[idx];
    document.documentElement.setAttribute('data-theme', t.id);
    document.getElementById('themeLabel').textContent = t.label;
    localStorage.setItem('seiko_labs_theme', t.id);
  }

  document.getElementById('themeBtn').addEventListener('click', () => {
    currentThemeIdx = (currentThemeIdx + 1) % themes.length;
    applyTheme(currentThemeIdx);
  });
  applyTheme(currentThemeIdx);

  // ==========================================
  // 2. ข้อมูลการจับนิ้วขลุ่ยเพียงออ (1 = ปิดรู, 0 = เปิดรู)
  // ลำดับรู: [นิ้วโป้งหลัง, ซ้ายชี้, ซ้ายกลาง, ซ้ายนาง, ขวาชี้, ขวากลาง, ขวานาง, ขวาก้อย]
  // ==========================================
  const khluiNotes = {
    'ด': {
      title: 'ด (โดต่ำ)',
      freq: 261.63,
      holes: [1, 1, 1, 1, 1, 1, 1, 1],
      leftDesc: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightDesc: 'ปิดครบทุกนิ้ว (ชี้ + กลาง + นาง + ก้อย)',
      tip: 'เป่าลมเบาและนุ่มนวล หากเป่าแรงเกินไปเสียงจะเพี้ยนขึ้นสูง'
    },
    'ร': {
      title: 'ร (เร)',
      freq: 293.66,
      holes: [1, 1, 1, 1, 1, 1, 1, 0],
      leftDesc: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightDesc: 'ปิด ชี้ + กลาง + นาง | เปิดนิ้วก้อยขวา (รูล่างสุด)',
      tip: 'ยกนิ้วก้อยขวาขึ้นเพียงนิ้วเดียว'
    },
    'ม': {
      title: 'ม (มี)',
      freq: 329.63,
      holes: [1, 1, 1, 1, 1, 1, 0, 0],
      leftDesc: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightDesc: 'ปิด ชี้ + กลาง | เปิดนิ้วนางและนิ้วก้อยขวา',
      tip: 'เปิด 2 รูล่างสุดของมือขวา'
    },
    'ฟ': {
      title: 'ฟ (ฟา)',
      freq: 349.23,
      holes: [1, 1, 1, 1, 1, 0, 0, 0],
      leftDesc: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightDesc: 'ปิดเฉพาะนิ้วชี้ขวา | เปิด กลาง + นาง + ก้อยขวา',
      tip: 'เปิด 3 รูล่างของมือขวา (เหลือเพียงนิ้วชี้ขวาที่ปิด)'
    },
    'ซ': {
      title: 'ซ (ซอล)',
      freq: 392.00,
      holes: [1, 1, 1, 1, 0, 0, 0, 0],
      leftDesc: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightDesc: 'เปิดทั้งหมด 4 นิ้ว (ชี้ + กลาง + นาง + ก้อยขวา)',
      tip: 'มือซ้ายปิดทั้งหมด มือขวาเปิดทั้งหมด'
    },
    'ล': {
      title: 'ล (ลา)',
      freq: 440.00,
      holes: [1, 1, 1, 0, 0, 0, 0, 0],
      leftDesc: 'ปิด โป้งหลัง + ชี้ + กลาง | เปิดนิ้วนางซ้าย',
      rightDesc: 'เปิดทั้งหมด 4 นิ้ว',
      tip: 'ยกนิ้วนางซ้ายขึ้นเพิ่มจากเสียง ซอล'
    },
    'ท': {
      title: 'ท (ที)',
      freq: 493.88,
      holes: [1, 1, 0, 0, 0, 0, 0, 0],
      leftDesc: 'ปิด โป้งหลัง + นิ้วชี้ซ้าย | เปิด กลาง + นางซ้าย',
      rightDesc: 'เปิดทั้งหมด 4 นิ้ว',
      tip: 'ปิดเฉพาะนิ้วโป้งหลังและนิ้วชี้ซ้าย'
    },
    'ดํ': {
      title: 'ดํ (โดสูง)',
      freq: 523.25,
      holes: [1, 0, 0, 0, 0, 0, 0, 0],
      leftDesc: 'ปิดเฉพาะนิ้วโป้งค้ำด้านหลัง | เปิดหน้าทั้งหมด',
      rightDesc: 'เปิดทั้งหมด 4 นิ้ว (ใช้ปลายนิ้วก้อยประคองเลาขลุ่ย)',
      tip: 'เปิดรูด้านหน้าทั้งหมด ปิดเฉพาะรูค้ำด้านหลัง'
    }
  };

  // ==========================================
  // 3. ระบบสังเคราะห์เสียงขลุ่ยจำลอง (Web Audio API)
  // ==========================================
  let soundEnabled = true;
  let audioCtx = null;

  document.getElementById('soundToggleBtn').addEventListener('click', (e) => {
    soundEnabled = !soundEnabled;
    e.target.textContent = soundEnabled ? '🔊 เสียง: เปิด' : '🔇 เสียง: ปิด';
  });

  function playKhluiTone(noteKey, durationSec = 0.36) {
    if (!soundEnabled || !khluiNotes[noteKey]) return;
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(khluiNotes[noteKey].freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  // ==========================================
  // 4. วาดแผนภาพเลาขลุ่ยเพียงออ (CANVAS DIAGRAM)
  // ==========================================
  const khluiCanvas = document.getElementById('khluiCanvas');
  const ctx = khluiCanvas.getContext('2d');
  const currentNoteBadge = document.getElementById('currentNoteBadge');
  const fingerGuideBox = document.getElementById('fingerGuideBox');

  let activeNote = 'ด';

  function selectNote(noteKey, shouldPlay = true) {
    if (!khluiNotes[noteKey]) return;
    activeNote = noteKey;

    document.querySelectorAll('.n-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.note === noteKey);
    });

    const info = khluiNotes[noteKey];
    currentNoteBadge.textContent = `โน้ต: ${info.title}`;
    fingerGuideBox.innerHTML =
      `<strong>มือซ้าย (บน):</strong> ${info.leftDesc}<br>` +
      `<strong>มือขวา (ล่าง):</strong> ${info.rightDesc}<br>` +
      `<span style="color:var(--accent)">💡 เคล็ดลับ: ${info.tip}</span>`;

    drawKhluiDiagram(info.holes);
    if (shouldPlay) playKhluiTone(noteKey);
  }

  function drawKhluiDiagram(holes) {
    const w = khluiCanvas.width;
    const h = khluiCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const pipeX = 165;
    const pipeW = 36;
    const topY = 26;
    const pipeH = 382;

    // เลาขลุ่ย (สีไม้ไผ่ทอง)
    const grad = ctx.createLinearGradient(pipeX, 0, pipeX + pipeW, 0);
    grad.addColorStop(0, '#b45309');
    grad.addColorStop(0.45, '#f59e0b');
    grad.addColorStop(1, '#92400e');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(pipeX, topY, pipeW, pipeH, 8);
    ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // ปากนกแก้ว (ส่วนเป่าด้านบน)
    ctx.fillStyle = '#78350f';
    ctx.fillRect(pipeX + 11, topY + 18, 14, 14);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('ปากนกแก้ว (เป่าลม)', pipeX + pipeW + 12, topY + 28);

    // 1. รูนิ้วค้ำด้านหลัง (นิ้วโป้งซ้าย - วาดเยื้องด้านซ้ายของเลาขลุ่ย)
    const thumbX = pipeX - 36;
    const thumbY = 98;
    ctx.strokeStyle = '#64748b';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(thumbX + 12, thumbY);
    ctx.lineTo(pipeX, thumbY);
    ctx.stroke();
    ctx.setLineDash([]);

    drawHole(thumbX, thumbY, holes[0] === 1, 'นิ้วโป้งซ้าย', '(รูค้ำด้านหลัง)', 'right');

    // เส้นแบ่งโซนมือซ้าย (3 รูบน) และ มือขวา (4 รูล่าง)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(25, 224);
    ctx.lineTo(w - 20, 224);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('▲ มือซ้าย (บน)', 18, 216);
    ctx.fillText('▼ มือขวา (ล่าง)', 18, 240);

    // 2. รูด้านหน้าทั้ง 7 รู
    const frontLabels = [
      { finger: 'นิ้วชี้ซ้าย',   y: 126 },
      { finger: 'นิ้วกลางซ้าย', y: 162 },
      { finger: 'นิ้วนางซ้าย',  y: 198 },
      { finger: 'นิ้วชี้ขวา',    y: 262 },
      { finger: 'นิ้วกลางขวา',  y: 298 },
      { finger: 'นิ้วนางขวา',   y: 334 },
      { finger: 'นิ้วก้อยขวา',  y: 370 }
    ];

    frontLabels.forEach((item, idx) => {
      const isClosed = holes[idx + 1] === 1;
      drawHole(pipeX + pipeW / 2, item.y, isClosed, item.finger, isClosed ? 'ปิด' : 'เปิด', 'left');
    });
  }

  function drawHole(cx, cy, isClosed, labelMain, labelSub, alignSide) {
    ctx.beginPath();
    ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
    if (isClosed) {
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else {
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.font = 'bold 11.5px sans-serif';
    if (alignSide === 'left') {
      ctx.textAlign = 'left';
      ctx.fillStyle = isClosed ? '#38bdf8' : '#94a3b8';
      ctx.fillText(`${labelMain} [${labelSub}]`, cx + 26, cy + 4);
    } else {
      ctx.textAlign = 'right';
      ctx.fillStyle = isClosed ? '#38bdf8' : '#94a3b8';
      ctx.fillText(labelMain, cx - 15, cy - 1);
      ctx.font = '10px sans-serif';
      ctx.fillText(labelSub, cx - 15, cy + 12);
    }
  }

  document.querySelectorAll('.n-btn').forEach(btn => {
    btn.addEventListener('click', () => selectNote(btn.dataset.note, true));
  });

  // ==========================================
  // 5. โน้ตเพลง "เขมรพายเรือ" ครบทั้ง 2 ท่อน (ตามภาพต้นฉบับ)
  // ==========================================
  const khemPhaiRueaSheet = [
    {
      section: 'ท่อน 1',
      rows: [
        ['----', '----', 'ดรดฟ', '-ซ-ล', '----', 'ซลดร', 'มดมร', '-ด-ล'],
        ['---ด', 'ลลลล', 'ฟรดฟ', '-ซ-ล', '----', 'ซลดร', 'มดมร', '-ด-ล'],
        ['-รดล', 'ดซลด', '---ล', 'ดลซฟ', '----', 'ดรฟซ', 'ลฟลซ', '-ฟ-ร'],
        ['-รดล', 'ดซลด', '---ล', 'ดลซฟ', '----', 'ดรฟซ', 'ลฟลซ', '-ฟ-ร']
      ]
    },
    {
      section: 'ท่อน 2',
      rows: [
        ['----', '----', 'ซฟรซ', '-ฟ-ร', '----', 'ดรฟซ', 'ลฟลซ', '-ฟ-ร'],
        ['-รดล', 'ดซลด', '---ล', 'ดลซฟ', '----', 'ดรฟซ', 'ลฟลซ', '-ฟ-ร'],
        ['-รดล', 'ดซลด', '---ล', 'ดลซฟ', '----', 'ดรฟซ', 'ลฟลซ', '-ฟ-ร']
      ]
    }
  ];

  const musicSheetContainer = document.getElementById('musicSheetContainer');
  const playableSequence = []; // เก็บลำดับโน้ตทั้งหมดสำหรับเล่นอัตโนมัติ

  function buildMusicSheet() {
    musicSheetContainer.innerHTML = '';
    playableSequence.length = 0;

    khemPhaiRueaSheet.forEach(sec => {
      const secDiv = document.createElement('div');
      secDiv.className = 'section-block';

      const lbl = document.createElement('div');
      lbl.className = 'section-label';
      lbl.textContent = sec.section;
      secDiv.appendChild(lbl);

      const tableWrap = document.createElement('div');
      tableWrap.className = 'sheet-table-wrap';
      const table = document.createElement('table');
      table.className = 'thai-sheet-table';

      sec.rows.forEach(rowCells => {
        const tr = document.createElement('tr');
        rowCells.forEach(cellStr => {
          const td = document.createElement('td');
          // แยกตัวอักษรแต่ละจังหวะในห้องเพลง (4 จังหวะย่อย)
          const chars = Array.from(cellStr);
          chars.forEach(ch => {
            const span = document.createElement('span');
            if (khluiNotes[ch]) {
              span.className = 'note-char';
              span.textContent = ch;
              span.title = `คลิกดูวิธีจับนิ้วโน้ต "${ch}"`;
              span.addEventListener('click', () => {
                stopAutoPlay();
                highlightSpan(span);
                selectNote(ch, true);
              });
              playableSequence.push({ note: ch, el: span });
            } else {
              span.className = 'note-dash';
              span.textContent = ch;
              playableSequence.push({ note: null, el: span });
            }
            td.appendChild(span);
          });
          tr.appendChild(td);
        });
        table.appendChild(tr);
      });

      tableWrap.appendChild(table);
      secDiv.appendChild(tableWrap);
      musicSheetContainer.appendChild(secDiv);
    });
  }

  function highlightSpan(targetEl) {
    document.querySelectorAll('.note-char.playing-now').forEach(el => {
      el.classList.remove('playing-now');
    });
    if (targetEl) targetEl.classList.add('playing-now');
  }

  // ระบบเล่นเพลงอัตโนมัติ (Auto-Play)
  let playTimer = null;
  let seqIndex = 0;
  const playSongBtn = document.getElementById('playSongBtn');
  const stopSongBtn = document.getElementById('stopSongBtn');
  const tempoSelect = document.getElementById('tempoSelect');

  function stepPlay() {
    if (seqIndex >= playableSequence.length) {
      stopAutoPlay();
      return;
    }
    const item = playableSequence[seqIndex];
    if (item.note) {
      highlightSpan(item.el);
      selectNote(item.note, true);
    }
    seqIndex++;
  }

  function stopAutoPlay() {
    if (playTimer) {
      clearInterval(playTimer);
      playTimer = null;
    }
    playSongBtn.textContent = '▶ เล่นอัตโนมัติ';
    highlightSpan(null);
  }

  playSongBtn.addEventListener('click', () => {
    if (playTimer) {
      stopAutoPlay();
      return;
    }
    if (seqIndex >= playableSequence.length) seqIndex = 0;
    playSongBtn.textContent = '❚❚ พักชั่วคราว';
    const intervalMs = Number(tempoSelect.value);
    stepPlay();
    playTimer = setInterval(stepPlay, intervalMs);
  });

  stopSongBtn.addEventListener('click', () => {
    stopAutoPlay();
    seqIndex = 0;
  });

  // ==========================================
  // 6. สร้างตารางสรุปการจับนิ้วทั้งหมดในโหมดที่ 2
  // ==========================================
  const fullChartGrid = document.getElementById('fullChartGrid');
  Object.keys(khluiNotes).forEach(key => {
    const info = khluiNotes[key];
    const holesVisual = info.holes.map((h, i) => (i === 1 ? ' | ' : '') + (h === 1 ? '●' : '○')).join('');
    const card = document.createElement('div');
    card.className = 'mini-finger-card';
    card.innerHTML = `
      <div class="mfc-head">
        <span class="mfc-note">${info.title}</span>
        <span class="mfc-holes" title="หลัง | หน้า 7 รู">${holesVisual}</span>
      </div>
      <div style="font-size:0.78rem; color:var(--text-body); line-height:1.5;">
        <strong>ซ้าย:</strong> ${info.leftDesc}<br>
        <strong>ขวา:</strong> ${info.rightDesc}
      </div>
    `;
    fullChartGrid.appendChild(card);
  });

  // สลับโหมด
  const modeTabs = document.querySelectorAll('.m-tab');
  const modeSections = document.querySelectorAll('.mode-section');
  modeTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      modeTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const target = 'mode-' + tab.dataset.mode;
      modeSections.forEach(sec => sec.classList.toggle('hidden', sec.id !== target));
    });
  });

  // เริ่มต้นทำงาน
  buildMusicSheet();
  selectNote('ด', false);
});
