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
  // ==========================================
  const khluiNotes = {
    'ด': {
      title: 'ด (โดต่ำ)',
      isHigh: false,
      freq: 261.63,
      holes: [1, 1, 1, 1, 1, 1, 1, 1],
      leftDesc: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightDesc: 'ปิดครบทุกนิ้ว (ชี้ + กลาง + นาง + ก้อย)',
      tip: 'เป่าลมเบาและนุ่มนวล หากเป่าแรงเกินไปเสียงจะเพี้ยนขึ้นสูง'
    },
    'ร': {
      title: 'ร (เรกลาง)',
      isHigh: false,
      freq: 293.66,
      holes: [1, 1, 1, 1, 1, 1, 1, 0],
      leftDesc: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightDesc: 'ปิด ชี้ + กลาง + นาง | เปิดนิ้วก้อยขวา (รูล่างสุด)',
      tip: 'ยกนิ้วก้อยขวาขึ้นเพียงนิ้วเดียว'
    },
    'ม': {
      title: 'ม (มีกลาง)',
      isHigh: false,
      freq: 329.63,
      holes: [1, 1, 1, 1, 1, 1, 0, 0],
      leftDesc: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightDesc: 'ปิด ชี้ + กลาง | เปิดนิ้วนางและนิ้วก้อยขวา',
      tip: 'เปิด 2 รูล่างสุดของมือขวา'
    },
    'ฟ': {
      title: 'ฟ (ฟา)',
      isHigh: false,
      freq: 349.23,
      holes: [1, 1, 1, 1, 1, 0, 0, 0],
      leftDesc: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightDesc: 'ปิดเฉพาะนิ้วชี้ขวา | เปิด กลาง + นาง + ก้อยขวา',
      tip: 'เปิด 3 รูล่างของมือขวา (เหลือเพียงนิ้วชี้ขวาที่ปิด)'
    },
    'ซ': {
      title: 'ซ (ซอล)',
      isHigh: false,
      freq: 392.00,
      holes: [1, 1, 1, 1, 0, 0, 0, 0],
      leftDesc: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightDesc: 'เปิดทั้งหมด 4 นิ้ว (ชี้ + กลาง + นาง + ก้อยขวา)',
      tip: 'มือซ้ายปิดทั้งหมด มือขวาเปิดทั้งหมด'
    },
    'ล': {
      title: 'ล (ลา)',
      isHigh: false,
      freq: 440.00,
      holes: [1, 1, 1, 0, 0, 0, 0, 0],
      leftDesc: 'ปิด โป้งหลัง + ชี้ + กลาง | เปิดนิ้วนางซ้าย',
      rightDesc: 'เปิดทั้งหมด 4 นิ้ว',
      tip: 'ยกนิ้วนางซ้ายขึ้นเพิ่มจากเสียง ซอล'
    },
    'ท': {
      title: 'ท (ที)',
      isHigh: false,
      freq: 493.88,
      holes: [1, 1, 0, 0, 0, 0, 0, 0],
      leftDesc: 'ปิด โป้งหลัง + นิ้วชี้ซ้าย | เปิด กลาง + นางซ้าย',
      rightDesc: 'เปิดทั้งหมด 4 นิ้ว',
      tip: 'ปิดเฉพาะนิ้วโป้งหลังและนิ้วชี้ซ้าย'
    },
    'ดํ': {
      title: 'ดํ (โดสูง • จุดบน)',
      isHigh: true,
      freq: 523.25,
      holes: [1, 0, 0, 0, 0, 0, 0, 0],
      leftDesc: 'ปิดเฉพาะนิ้วโป้งค้ำด้านหลัง | เปิดรูหน้าทั้งหมด',
      rightDesc: 'เปิดทั้งหมด 4 นิ้ว (ใช้ปลายนิ้วก้อยประคองเลาขลุ่ย)',
      tip: 'เสียงสูง (มีจุดแดงด้านบน): เปิดรูหน้าทั้งหมด ปิดเฉพาะรูค้ำหลัง'
    },
    'รํ': {
      title: 'รํ (เรสูง • จุดบน)',
      isHigh: true,
      freq: 587.33,
      holes: [1, 1, 1, 1, 0, 0, 0, 0],
      leftDesc: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightDesc: 'เปิดทั้งหมด 4 นิ้ว (เป่าลมแรงขึ้นเป็นเสียงเรสูง)',
      tip: 'เสียงเรสูง (มีจุดแดงด้านบน): จับนิ้วเหมือนเสียง "ซอล" แต่เป่าลมแรงขึ้น'
    },
    'มํ': {
      title: 'มํ (มีสูง • จุดบน)',
      isHigh: true,
      freq: 659.25,
      holes: [1, 1, 1, 0, 0, 0, 0, 0],
      leftDesc: 'ปิด โป้งหลัง + ชี้ + กลาง | เปิดนิ้วนางซ้าย',
      rightDesc: 'เปิดทั้งหมด 4 นิ้ว (เป่าลมแรงขึ้นเป็นเสียงมีสูง)',
      tip: 'เสียงมีสูง (มีจุดแดงด้านบน): จับนิ้วเหมือนเสียง "ลา" แต่เป่าลมแรงขึ้น'
    }
  };

  // ==========================================
  // 3. ระบบสังเคราะห์เสียงขลุ่ยกำลังสูง (BOOSTED WEB AUDIO API)
  // ==========================================
  let soundEnabled = true;
  let volumeMultiplier = 1.5; // ค่าเริ่มต้น 150% ดังชัดเจน
  let audioCtx = null;
  let compressor = null;

  const soundToggleBtn = document.getElementById('soundToggleBtn');
  const volumeSlider = document.getElementById('volumeSlider');
  const volumeLabel = document.getElementById('volumeLabel');

  soundToggleBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundToggleBtn.textContent = soundEnabled ? '🔊' : '🔇';
  });

  volumeSlider.addEventListener('input', (e) => {
    const val = Number(e.target.value);
    volumeMultiplier = val / 100;
    volumeLabel.textContent = val + '%';
    if (val === 0) {
      soundEnabled = false;
      soundToggleBtn.textContent = '🔇';
    } else if (!soundEnabled) {
      soundEnabled = true;
      soundToggleBtn.textContent = '🔊';
    }
  });

  function playKhluiTone(noteKey, durationSec = 0.42) {
    if (!soundEnabled || volumeMultiplier <= 0 || !khluiNotes[noteKey]) return;

    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      compressor = audioCtx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-10, audioCtx.currentTime);
      compressor.knee.setValueAtTime(12, audioCtx.currentTime);
      compressor.ratio.setValueAtTime(6, audioCtx.currentTime);
      compressor.attack.setValueAtTime(0.005, audioCtx.currentTime);
      compressor.release.setValueAtTime(0.15, audioCtx.currentTime);
      compressor.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const baseFreq = khluiNotes[noteKey].freq;

    // 1. คลื่นหลัก (Triangle) ให้ความนุ่มแบบเลาขลุ่ย
    const oscMain = audioCtx.createOscillator();
    oscMain.type = 'triangle';
    oscMain.frequency.setValueAtTime(baseFreq, now);

    // 2. คลื่นเสริม (Sine 1x) เพิ่มความหนาและพุ่งของเสียง
    const oscBody = audioCtx.createOscillator();
    oscBody.type = 'sine';
    oscBody.frequency.setValueAtTime(baseFreq, now);

    // 3. ฮาร์มอนิกคู่แปด (Sine 2x) ให้ความใสกังวานแบบลมเป่าขลุ่ยไม้ไผ่
    const oscAir = audioCtx.createOscillator();
    oscAir.type = 'sine';
    oscAir.frequency.setValueAtTime(baseFreq * 2, now);

    const masterGain = audioCtx.createGain();
    const airGain = audioCtx.createGain();
    airGain.gain.setValueAtTime(0.24, now);

    const peakLevel = Math.min(1.15, 0.62 * volumeMultiplier);

    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.exponentialRampToValueAtTime(peakLevel, now + 0.03);
    masterGain.gain.setValueAtTime(peakLevel * 0.88, now + durationSec * 0.65);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    oscMain.connect(masterGain);
    oscBody.connect(masterGain);
    oscAir.connect(airGain);
    airGain.connect(masterGain);

    masterGain.connect(compressor);

    oscMain.start(now);
    oscBody.start(now);
    oscAir.start(now);

    oscMain.stop(now + durationSec + 0.03);
    oscBody.stop(now + durationSec + 0.03);
    oscAir.stop(now + durationSec + 0.03);
  }

  // ==========================================
  // 4. วาดแผนภาพเลาขลุ่ยเพียงออ (CANVAS DIAGRAM)
  // ==========================================
  const khluiCanvas = document.getElementById('khluiCanvas');
  const ctx = khluiCanvas.getContext('2d');
  const currentNoteBadge = document.getElementById('currentNoteBadge');
  const fingerGuideBox = document.getElementById('fingerGuideBox');

  function selectNote(noteKey, shouldPlay = true) {
    if (!khluiNotes[noteKey]) return;

    document.querySelectorAll('.n-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.note === noteKey);
    });

    const info = khluiNotes[noteKey];
    currentNoteBadge.textContent = `โน้ต: ${info.title}`;
    currentNoteBadge.style.color = info.isHigh ? '#f87171' : 'var(--accent)';
    currentNoteBadge.style.borderColor = info.isHigh ? '#f87171' : 'var(--accent)';

    fingerGuideBox.innerHTML =
      `<strong>มือซ้าย (บน):</strong> ${info.leftDesc}<br>` +
      `<strong>มือขวา (ล่าง):</strong> ${info.rightDesc}<br>` +
      `<span style="color:${info.isHigh ? '#f87171' : 'var(--accent)'}">💡 เคล็ดลับ: ${info.tip}</span>`;

    drawKhluiDiagram(info.holes, info.isHigh);
    if (shouldPlay) playKhluiTone(noteKey);
  }

  function drawKhluiDiagram(holes, isHigh) {
    const w = khluiCanvas.width;
    const h = khluiCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const pipeX = 165;
    const pipeW = 36;
    const topY = 26;
    const pipeH = 382;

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

    // ปากนกแก้ว
    ctx.fillStyle = '#78350f';
    ctx.fillRect(pipeX + 11, topY + 18, 14, 14);
    ctx.fillStyle = isHigh ? '#f87171' : '#94a3b8';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(isHigh ? 'เป่าลมแรง (เสียงสูง)' : 'เป่าลมปกติ', pipeX + pipeW + 10, topY + 28);

    // 1. รูนิ้วค้ำด้านหลัง (นิ้วโป้งซ้าย)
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
  // 5. โน้ตเพลง "เขมรพายเรือ" พร้อมจุดเสียงสูง (ดํ รํ มํ)
  // ==========================================
  const khemPhaiRueaSheet = [
    {
      section: 'ท่อน 1',
      rows: [
        [
          ['-', '-', '-', '-'],
          ['-', '-', '-', '-'],
          ['ด', 'ร', 'ด', 'ฟ'],
          ['-', 'ซ', '-', 'ล'],
          ['-', '-', '-', '-'],
          ['ซ', 'ล', 'ดํ', 'รํ'],
          ['มํ', 'ดํ', 'มํ', 'รํ'],
          ['-', 'ดํ', '-', 'ล']
        ],
        [
          ['-', '-', '-', 'ดํ'],
          ['ล', 'ล', 'ล', 'ล'],
          ['ฟ', 'ร', 'ด', 'ฟ'],
          ['-', 'ซ', '-', 'ล'],
          ['-', '-', '-', '-'],
          ['ซ', 'ล', 'ดํ', 'รํ'],
          ['มํ', 'ดํ', 'มํ', 'รํ'],
          ['-', 'ดํ', '-', 'ล']
        ],
        [
          ['-', 'รํ', 'ดํ', 'ล'],
          ['ดํ', 'ซ', 'ล', 'ดํ'],
          ['-', '-', '-', 'ล'],
          ['ดํ', 'ล', 'ซ', 'ฟ'],
          ['-', '-', '-', '-'],
          ['ด', 'ร', 'ฟ', 'ซ'],
          ['ล', 'ฟ', 'ล', 'ซ'],
          ['-', 'ฟ', '-', 'ร']
        ],
        [
          ['-', 'รํ', 'ดํ', 'ล'],
          ['ดํ', 'ซ', 'ล', 'ดํ'],
          ['-', '-', '-', 'ล'],
          ['ดํ', 'ล', 'ซ', 'ฟ'],
          ['-', '-', '-', '-'],
          ['ด', 'ร', 'ฟ', 'ซ'],
          ['ล', 'ฟ', 'ล', 'ซ'],
          ['-', 'ฟ', '-', 'ร']
        ]
      ]
    },
    {
      section: 'ท่อน 2',
      rows: [
        [
          ['-', '-', '-', '-'],
          ['-', '-', '-', '-'],
          ['ซ', 'ฟ', 'ร', 'ซ'],
          ['-', 'ฟ', '-', 'ร'],
          ['-', '-', '-', '-'],
          ['ด', 'ร', 'ฟ', 'ซ'],
          ['ล', 'ฟ', 'ล', 'ซ'],
          ['-', 'ฟ', '-', 'ร']
        ],
        [
          ['-', 'รํ', 'ดํ', 'ล'],
          ['ดํ', 'ซ', 'ล', 'ดํ'],
          ['-', '-', '-', 'ล'],
          ['ดํ', 'ล', 'ซ', 'ฟ'],
          ['-', '-', '-', '-'],
          ['ด', 'ร', 'ฟ', 'ซ'],
          ['ล', 'ฟ', 'ล', 'ซ'],
          ['-', 'ฟ', '-', 'ร']
        ],
        [
          ['-', 'รํ', 'ดํ', 'ล'],
          ['ดํ', 'ซ', 'ล', 'ดํ'],
          ['-', '-', '-', 'ล'],
          ['ดํ', 'ล', 'ซ', 'ฟ'],
          ['-', '-', '-', '-'],
          ['ด', 'ร', 'ฟ', 'ซ'],
          ['ล', 'ฟ', 'ล', 'ซ'],
          ['-', 'ฟ', '-', 'ร']
        ]
      ]
    }
  ];

  const musicSheetContainer = document.getElementById('musicSheetContainer');
  const playableSequence = [];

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
        rowCells.forEach(noteTokens => {
          const td = document.createElement('td');
          noteTokens.forEach(tok => {
            const span = document.createElement('span');
            if (khluiNotes[tok]) {
              const noteObj = khluiNotes[tok];
              span.className = 'note-char' + (noteObj.isHigh ? ' is-high' : '');
              span.textContent = tok;
              span.title = `คลิกดูนิ้วจับ: ${noteObj.title}`;
              span.addEventListener('click', () => {
                stopAutoPlay();
                highlightSpan(span);
                selectNote(tok, true);
              });
              playableSequence.push({ note: tok, el: span });
            } else {
              span.className = 'note-dash';
              span.textContent = tok;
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
        <span class="mfc-note" style="color:${info.isHigh ? '#f87171' : 'var(--accent)'}">${info.title}</span>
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
