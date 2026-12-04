document.addEventListener('DOMContentLoaded', () => {
  // ==========================================================================
  // 1. ซิงก์ธีมหลักร่วมกับ SEIKO KAMINARI / SEIKOLEARN
  // ==========================================================================
  const baseThemes = {
    abyssal:  { label: 'ABYSSAL',   defaultHex: '#38bdf8' },
    phosphor: { label: 'PHOSPHOR',  defaultHex: '#4ade80' },
    amber:    { label: 'AMBER CRT', defaultHex: '#fbbf24' },
    titanium: { label: 'TITANIUM',  defaultHex: '#0284c7' }
  };
  const themeOrder = ['abyssal', 'phosphor', 'amber', 'titanium'];

  let activeThemeId = localStorage.getItem('seiko_labs_theme') || 'abyssal';
  if (!baseThemes[activeThemeId]) activeThemeId = 'abyssal';
  let activeAccentHex = localStorage.getItem('seiko_custom_accent') || baseThemes[activeThemeId].defaultHex;

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const bigint = parseInt(clean, 16);
    return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
  }

  function applySyncedTheme(themeId, customHex) {
    activeThemeId = themeId;
    activeAccentHex = customHex.toLowerCase();
    const root = document.documentElement;
    root.setAttribute('data-theme', activeThemeId);

    const { r, g, b } = hexToRgb(activeAccentHex);
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;
    const contrastText = brightness > 145 ? '#03060e' : '#ffffff';

    root.style.setProperty('--accent', activeAccentHex);
    root.style.setProperty('--accent-contrast', contrastText);
    root.style.setProperty('--accent-soft', `rgba(${r}, ${g}, ${b}, 0.16)`);
    root.style.setProperty('--border-strong', `rgba(${r}, ${g}, ${b}, 0.58)`);

    localStorage.setItem('seiko_labs_theme', activeThemeId);
    localStorage.setItem('seiko_custom_accent', activeAccentHex);
    document.getElementById('themeLabel').textContent = baseThemes[activeThemeId].label;
  }

  document.getElementById('themeBtn').addEventListener('click', () => {
    const nextTheme = themeOrder[(themeOrder.indexOf(activeThemeId) + 1) % themeOrder.length];
    applySyncedTheme(nextTheme, baseThemes[nextTheme].defaultHex);
  });
  applySyncedTheme(activeThemeId, activeAccentHex);

  // ==========================================================================
  // 2. เอนจินเสียงขลุ่ยเพียงออ (playRealisticKhlui) ตามโค้ดเดิม + รองรับการลากเสียงยาว
  // ==========================================================================
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  let masterVolumeScale = 1.0; // ปรับตามแถบ Volume 0% - 150%
  let activeHoldVoice = null;

  const khluiFreqMap = {
    'ด':  233.08, // Bb3 (do)
    'ร':  261.63, // C4  (re)
    'ม':  293.66, // D4  (mi)
    'ฟ':  311.13, // Eb4 (fa)
    'ซ':  349.23, // F4  (sol)
    'ล':  392.00, // G4  (la)
    'ท':  440.00, // A4  (ti)
    'ดํ': 466.16, // Bb4 (doHigh)
    'รํ': 523.25, // C5  (re * 2)
    'มํ': 587.33  // D5  (mi * 2)
  };

  // สร้างบัฟเฟอร์เสียงลม (White Noise)
  function createNoiseBuffer() {
    const bufferSize = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }
  const noiseBuffer = createNoiseBuffer();

  function stopRealisticKhlui() {
    if (!activeHoldVoice) return;
    const now = audioCtx.currentTime;
    const v = activeHoldVoice;
    activeHoldVoice = null;

    try {
      v.masterGain.gain.cancelScheduledValues(now);
      v.masterGain.gain.setValueAtTime(Math.max(0.0001, v.masterGain.gain.value), now);
      v.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      v.noiseGain.gain.cancelScheduledValues(now);
      v.noiseGain.gain.setValueAtTime(Math.max(0.0001, v.noiseGain.gain.value), now);
      v.noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

      setTimeout(() => {
        try {
          v.oscMain.stop();
          v.oscHarmonic.stop();
          v.lfo.stop();
          v.noise.stop();
        } catch (e) {}
      }, 160);
    } catch (e) {}
  }

  function playRealisticKhlui(noteId, duration = 0.8, holdUntilRelease = false) {
    const freq = khluiFreqMap[noteId];
    if (!freq) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();

    stopRealisticKhlui();

    const now = audioCtx.currentTime;
    const safeDur = Math.max(0.32, duration);

    // 1. ตัวกำเนิดเสียงหลัก (ผสม Triangle + Sine ให้เนื้อเสียงอุ่นแบบไม้ไผ่)
    const oscMain = audioCtx.createOscillator();
    const oscHarmonic = audioCtx.createOscillator();
    oscMain.type = 'triangle';
    oscHarmonic.type = 'sine';

    // จำลองการตวัดลมขึ้นเล็กน้อยตอนเริ่มเป่า (ป้องกันเสียงแข็งแบบ Auto-Tune)
    oscMain.frequency.setValueAtTime(freq * 0.985, now);
    oscMain.frequency.exponentialRampToValueAtTime(freq, now + 0.06);

    oscHarmonic.frequency.setValueAtTime(freq * 2 * 0.985, now); // คู่แปดอ่อน ๆ
    oscHarmonic.frequency.exponentialRampToValueAtTime(freq * 2, now + 0.06);

    // 2. เสียงสั่นลูกคอ (Vibrato) แบบหน่วงเวลาให้ค่อย ๆ สั่นทีหลัง
    const lfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    lfo.frequency.setValueAtTime(5.2, now);
    lfoGain.gain.setValueAtTime(0, now);
    lfoGain.gain.linearRampToValueAtTime(0, now + 0.2); // นิ่งก่อน 0.2 วิ
    lfoGain.gain.linearRampToValueAtTime(3.5, now + 0.5); // ค่อย ๆ สั่นพริ้ว
    lfo.connect(lfoGain);
    lfoGain.connect(oscMain.frequency);
    lfoGain.connect(oscHarmonic.frequency);

    // 3. เสียงลมเป่า (Breath Noise)
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const noiseFilter = audioCtx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(freq * 2.5, now); // กรองลมตามระดับเสียงโน้ต
    noiseFilter.Q.setValueAtTime(3, now);

    const noiseGain = audioCtx.createGain();
    noiseGain.gain.setValueAtTime(0.001, now);
    noiseGain.gain.linearRampToValueAtTime(Math.max(0.001, 0.045 * masterVolumeScale), now + 0.04); // ลมพุ่งตอนเริ่มเป่า

    // 4. ตัวกรองเสียงรวมและน้ำหนักลม (Envelope)
    const mainFilter = audioCtx.createBiquadFilter();
    mainFilter.type = 'lowpass';
    mainFilter.frequency.setValueAtTime(1100, now);

    const harmonicGain = audioCtx.createGain();
    harmonicGain.gain.setValueAtTime(0.15, now); // ผสมฮาร์มอนิกเบา ๆ

    const masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(Math.max(0.0001, 0.4 * masterVolumeScale), now + 0.12); // ค่อย ๆ เป่าเต็มเสียง

    // เชื่อมต่อสัญญาณเสียง
    oscMain.connect(mainFilter);
    oscHarmonic.connect(harmonicGain);
    harmonicGain.connect(mainFilter);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(audioCtx.destination);

    mainFilter.connect(masterGain);
    masterGain.connect(audioCtx.destination);

    // เริ่มเสียง
    oscMain.start(now);
    oscHarmonic.start(now);
    lfo.start(now);
    noise.start(now);

    if (holdUntilRelease) {
      noiseGain.gain.exponentialRampToValueAtTime(Math.max(0.001, 0.012 * masterVolumeScale), now + 0.5);
      activeHoldVoice = { oscMain, oscHarmonic, lfo, noise, masterGain, noiseGain, noteId };
    } else {
      noiseGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.012 * masterVolumeScale), now + safeDur);
      masterGain.gain.setValueAtTime(Math.max(0.0001, 0.38 * masterVolumeScale), now + safeDur - 0.15);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + safeDur); // ผ่อนลมจบ

      const stopTime = now + safeDur + 0.05;
      oscMain.stop(stopTime);
      oscHarmonic.stop(stopTime);
      lfo.stop(stopTime);
      noise.stop(stopTime);
    }
  }

  const badge = document.getElementById('audioSourceStatus');
  if (badge) {
    badge.textContent = '🎋 ขลุ่ยเพียงออ (โด ≈ B♭3) • Triangle + Breath Noise';
  }

  // แถบปรับระดับเสียง 0% - 150%
  const volumeSlider = document.getElementById('volumeSlider');
  const volumeLabel = document.getElementById('volumeLabel');
  const volIcon = document.getElementById('volIcon');

  volumeSlider.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    volumeLabel.textContent = `${val}%`;
    volIcon.textContent = val === 0 ? '🔇' : val < 50 ? '🔉' : '🔊';
    masterVolumeScale = Math.max(0, Math.min(1.5, val / 100));
  });

  // ==========================================================================
  // 3. ผังเปิด-ปิดรูขลุ่ยเพียงออและตารางสรุป
  // ==========================================================================
  const fingerNames = [
    'นิ้วชี้ซ้าย',
    'นิ้วกลางซ้าย',
    'นิ้วนางซ้าย',
    'นิ้วชี้ขวา',
    'นิ้วกลางขวา',
    'นิ้วนางขวา',
    'นิ้วก้อยขวา'
  ];

  const frontHolesContainer = document.getElementById('frontHolesContainer');
  const rightFingerLabels = document.getElementById('rightFingerLabels');

  fingerNames.forEach((fName, idx) => {
    const holeNum = idx + 1;
    const holeBtn = document.createElement('button');
    holeBtn.className = 'hole-circle';
    holeBtn.id = `hole-${holeNum}`;
    holeBtn.dataset.hole = holeNum;
    holeBtn.title = `รูที่ ${holeNum} (${fName})`;
    frontHolesContainer.appendChild(holeBtn);

    const labelRow = document.createElement('div');
    labelRow.className = 'finger-status-item';
    labelRow.id = `finger-label-${holeNum}`;
    labelRow.innerHTML = `${fName} <span class="state-tag">[ปิด]</span>`;
    rightFingerLabels.appendChild(labelRow);
  });

  const khluiNotes = [
    {
      id: 'ด', char: 'ด', isHigh: false, label: 'ด (โดต่ำ • B♭3)', key: 'a',
      holes: [1, 1, 1, 1, 1, 1, 1, 1],
      breath: 'เป่าลมปกติ',
      leftSummary: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightSummary: 'ปิดครบทุกนิ้ว (ชี้ + กลาง + นาง + ก้อย)',
      tip: '💡 เคล็ดลับ: เป่าลมเบาและนุ่มนวล หากเป่าแรงเกินไปเสียงจะเพี้ยนขึ้นคู่แปด'
    },
    {
      id: 'ร', char: 'ร', isHigh: false, label: 'ร (เรต่ำ • C4)', key: 's',
      holes: [1, 1, 1, 1, 1, 1, 1, 0],
      breath: 'เป่าลมปกติ',
      leftSummary: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightSummary: 'ปิดนิ้วชี้ กลาง นาง (ยกนิ้วก้อยขวาเปิดรู 7)',
      tip: '💡 เคล็ดลับ: ยกนิ้วก้อยขวาขึ้นเล็กน้อยพอให้ลมระบายออกสะดวก'
    },
    {
      id: 'ม', char: 'ม', isHigh: false, label: 'ม (มีต่ำ • D4)', key: 'd',
      holes: [1, 1, 1, 1, 1, 1, 0, 0],
      breath: 'เป่าลมปกติ',
      leftSummary: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightSummary: 'ปิดนิ้วชี้ กลาง (เปิดรู 6-7 นิ้วนางและก้อยขวา)',
      tip: '💡 เคล็ดลับ: รักษาแรงลมสม่ำเสมอ เสียงมีจะกังวานนุ่มนวล'
    },
    {
      id: 'ฟ', char: 'ฟ', isHigh: false, label: 'ฟ (ฟา • E♭4)', key: 'f',
      holes: [1, 1, 1, 1, 1, 0, 0, 0],
      breath: 'เป่าลมปกติ',
      leftSummary: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightSummary: 'ปิดเฉพาะนิ้วชี้ขวา (เปิดรู 5-6-7)',
      tip: '💡 เคล็ดลับ: ใช้นิ้วโป้งขวาช่วยประคองด้านใต้เลาขลุ่ยไม่ให้ขลุ่ยแกว่ง'
    },
    {
      id: 'ซ', char: 'ซ', isHigh: false, label: 'ซ (ซอล • F4)', key: 'g',
      holes: [1, 1, 1, 1, 0, 0, 0, 0],
      breath: 'เป่าลมปกติ',
      leftSummary: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightSummary: 'เปิดทั้งหมด (ยกนิ้วมือขวาทุกนิ้ว)',
      tip: '💡 เคล็ดลับ: เป็นเสียงหลักของขลุ่ยเพียงออ เป่าง่ายและกังวานที่สุด'
    },
    {
      id: 'ล', char: 'ล', isHigh: false, label: 'ล (ลา • G4)', key: 'h',
      holes: [1, 1, 1, 0, 0, 0, 0, 0],
      breath: 'เป่าลมปกติ',
      leftSummary: 'ปิดโป้งหลัง + ชี้ซ้าย + กลางซ้าย (เปิดนิ้วนางซ้าย)',
      rightSummary: 'เปิดทั้งหมด (ยกนิ้วมือขวาทุกนิ้ว)',
      tip: '💡 เคล็ดลับ: ระวังอย่าให้ขอบนิ้วนางซ้ายบังรูที่ 3'
    },
    {
      id: 'ท', char: 'ท', isHigh: false, label: 'ท (ที • A4)', key: 'j',
      holes: [1, 1, 0, 0, 0, 0, 0, 0],
      breath: 'เป่าลมปกติ',
      leftSummary: 'ปิดโป้งหลัง + นิ้วชี้ซ้าย (เปิดกลางและนางซ้าย)',
      rightSummary: 'เปิดทั้งหมด (ยกนิ้วมือขวาทุกนิ้ว)',
      tip: '💡 เคล็ดลับ: ควบคุมลมให้นิ่ง เสียงทีจะคมชัดไม่แกว่ง'
    },
    {
      id: 'ดํ', char: 'ด', isHigh: true, label: 'ดํ (โดสูง • B♭4)', key: 'k',
      holes: [1, 0, 0, 0, 0, 0, 0, 0],
      breath: 'เป่าลมแรงขึ้น',
      leftSummary: 'ปิดเฉพาะนิ้วโป้งซ้าย (รูค้ำหลัง) เปิดนิ้วหน้าทั้งหมด',
      rightSummary: 'เปิดทั้งหมด (ยกนิ้วมือขวาทุกนิ้ว)',
      tip: '💡 เคล็ดลับ: บีบช่องลมริมฝีปากให้เล็กลงและเป่าลมพุ่งขึ้นเล็กน้อย'
    },
    {
      id: 'รํ', char: 'ร', isHigh: true, label: 'รํ (เรสูง • C5)', key: 'l',
      holes: [1, 1, 1, 1, 1, 1, 1, 0],
      breath: 'เป่าลมแรงขึ้น',
      leftSummary: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightSummary: 'ปิดนิ้วชี้ กลาง นาง (เปิดรู 7) + เร่งลมขึ้นคู่แปด',
      tip: '💡 เคล็ดลับ: จับนิ้วเหมือนเสียง "เรต่ำ" แต่เป่าลมแรงขึ้นเพื่อขึ้นเสียงสูง'
    },
    {
      id: 'มํ', char: 'ม', isHigh: true, label: 'มํ (มีสูง • D5)', key: ';',
      holes: [1, 1, 1, 1, 1, 1, 0, 0],
      breath: 'เป่าลมแรงขึ้น',
      leftSummary: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightSummary: 'ปิดนิ้วชี้ กลาง (เปิดรู 6-7) + เร่งลมขึ้นคู่แปด',
      tip: '💡 เคล็ดลับ: จับนิ้วเหมือนเสียง "มีต่ำ" แล้วส่งลมกระชับขึ้นคู่แปด'
    }
  ];

  function selectAndShowNote(noteObj, isBlowing = false) {
    if (!noteObj) return;

    document.querySelectorAll('.pad-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.noteId === noteObj.id);
    });

    document.getElementById('currentNoteDisplay').textContent = `โน้ต: ${noteObj.label}`;

    noteObj.holes.forEach((state, idx) => {
      const holeEl = document.getElementById(`hole-${idx}`);
      if (holeEl) holeEl.classList.toggle('closed', state === 1);

      if (idx >= 1) {
        const labelEl = document.getElementById(`finger-label-${idx}`);
        if (labelEl) {
          labelEl.classList.toggle('is-open', state === 0);
          labelEl.querySelector('.state-tag').textContent = state === 1 ? '[ปิด]' : '[เปิด]';
        }
      }
    });

    const breathText = document.getElementById('breathModeText');
    const airStream = document.getElementById('airStream');
    breathText.textContent = noteObj.breath;
    breathText.classList.toggle('strong', noteObj.isHigh);

    if (isBlowing) {
      airStream.className = `mouth-slot blowing ${noteObj.isHigh ? 'strong' : ''}`;
    } else {
      airStream.className = 'mouth-slot';
    }

    document.getElementById('fingeringInstruction').innerHTML = `
      <div><strong>มือซ้าย (บน):</strong> ${noteObj.leftSummary}</div>
      <div><strong>มือขวา (ล่าง):</strong> ${noteObj.rightSummary}</div>
      <div class="tip-highlight">${noteObj.tip}</div>
    `;
  }

  // [เพิ่มระบบลากเสียง] รองรับการกดค้างและลากนิ้วข้ามปุ่มโน้ต (Slide / Glissando)
  let isSlidingPad = false;
  let currentSlidNoteId = null;

  const noteKeysGrid = document.getElementById('noteKeysGrid');
  khluiNotes.forEach(note => {
    const btn = document.createElement('button');
    btn.className = `pad-btn ${note.isHigh ? 'is-high' : ''}`;
    btn.dataset.noteId = note.id;
    btn.title = `${note.label} [กดค้างเพื่อลากเสียง / ลากข้ามปุ่มได้]`;
    btn.innerHTML = `<span class="pad-char">${note.char}</span>`;

    const startPlay = (e) => {
      e.preventDefault();
      isSlidingPad = true;
      currentSlidNoteId = note.id;
      selectAndShowNote(note, true);
      playRealisticKhlui(note.id, 0.8, true);
    };

    btn.addEventListener('pointerdown', startPlay);
    btn.addEventListener('pointerenter', () => {
      if (isSlidingPad && currentSlidNoteId !== note.id) {
        currentSlidNoteId = note.id;
        selectAndShowNote(note, true);
        playRealisticKhlui(note.id, 0.8, true);
      }
    });

    noteKeysGrid.appendChild(btn);
  });

  // รองรับการลากนิ้วบนหน้าจอสัมผัส (Touch Slide) ข้ามแป้นโน้ต
  noteKeysGrid.addEventListener('pointermove', (e) => {
    if (!isSlidingPad) return;
    const target = document.elementFromPoint(e.clientX, e.clientY);
    const padBtn = target && target.closest('.pad-btn');
    if (padBtn) {
      const noteId = padBtn.dataset.noteId;
      if (noteId && noteId !== currentSlidNoteId) {
        const found = khluiNotes.find(n => n.id === noteId);
        if (found) {
          currentSlidNoteId = found.id;
          selectAndShowNote(found, true);
          playRealisticKhlui(found.id, 0.8, true);
        }
      }
    }
  });

  window.addEventListener('pointerup', () => {
    if (isSlidingPad) {
      isSlidingPad = false;
      currentSlidNoteId = null;
      document.getElementById('airStream').className = 'mouth-slot';
      stopRealisticKhlui();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const found = khluiNotes.find(n => n.key === e.key.toLowerCase());
    if (found) {
      selectAndShowNote(found, true);
      playRealisticKhlui(found.id, 0.8, true);
    }
  });

  window.addEventListener('keyup', (e) => {
    const found = khluiNotes.find(n => n.key === e.key.toLowerCase());
    if (found && (!activeHoldVoice || activeHoldVoice.noteId === found.id)) {
      document.getElementById('airStream').className = 'mouth-slot';
      stopRealisticKhlui();
    }
  });

  // สร้างตารางนิ้วจับย่อ
  const fingeringTableBody = document.getElementById('fingeringTableBody');
  khluiNotes.forEach(note => {
    const tr = document.createElement('tr');
    const thumbDot = `<span class="mini-dot ${note.holes[0] ? 'closed' : ''}"></span>`;
    const leftDots = note.holes.slice(1, 4).map(h => `<span class="mini-dot ${h ? 'closed' : ''}"></span>`).join('');
    const rightDots = note.holes.slice(4, 8).map(h => `<span class="mini-dot ${h ? 'closed' : ''}"></span>`).join('');

    tr.innerHTML = `
      <td><strong>${note.label}</strong></td>
      <td><div class="mini-holes">${thumbDot}</div></td>
      <td><div class="mini-holes">${leftDots}</div></td>
      <td><div class="mini-holes">${rightDots}</div></td>
      <td>${note.breath}</td>
    `;

    tr.addEventListener('click', () => {
      selectAndShowNote(note, true);
      playRealisticKhlui(note.id, 0.7, false);
      setTimeout(() => {
        document.getElementById('airStream').className = 'mouth-slot';
      }, 650);
    });

    fingeringTableBody.appendChild(tr);
  });

  // ==========================================================================
  // 4. โน้ตเพลงเขมรพายเรือ ท่อน 1 และ ท่อน 2
  // ==========================================================================
  const khamenSongSections = [
    {
      title: 'ท่อน 1',
      rows: [
        [ ['-', '-', '-', '-'], ['-', '-', '-', '-'], ['ด', 'ร', 'ด', 'ฟ'], ['-', 'ซ', '-', 'ล'], ['-', '-', '-', '-'], ['ซ', 'ล', 'ดํ', 'รํ'], ['มํ', 'ดํ', 'มํ', 'รํ'], ['-', 'ดํ', '-', 'ล'] ],
        [ ['-', '-', '-', 'ดํ'], ['ล', 'ล', 'ล', 'ล'], ['ฟ', 'ร', 'ด', 'ฟ'], ['-', 'ซ', '-', 'ล'], ['-', '-', '-', '-'], ['ซ', 'ล', 'ดํ', 'รํ'], ['มํ', 'ดํ', 'มํ', 'รํ'], ['-', 'ดํ', '-', 'ล'] ],
        [ ['-', 'รํ', 'ดํ', 'ล'], ['ดํ', 'ซ', 'ล', 'ดํ'], ['-', '-', '-', 'ล'], ['ดํ', 'ล', 'ซ', 'ฟ'], ['-', '-', '-', '-'], ['ด', 'ร', 'ฟ', 'ซ'], ['ล', 'ฟ', 'ล', 'ซ'], ['-', 'ฟ', '-', 'ร'] ],
        [ ['-', 'รํ', 'ดํ', 'ล'], ['ดํ', 'ซ', 'ล', 'ดํ'], ['-', '-', '-', 'ล'], ['ดํ', 'ล', 'ซ', 'ฟ'], ['-', '-', '-', '-'], ['ด', 'ร', 'ฟ', 'ซ'], ['ล', 'ฟ', 'ล', 'ซ'], ['-', 'ฟ', '-', 'ร'] ]
      ]
    },
    {
      title: 'ท่อน 2',
      rows: [
        [ ['-', '-', '-', '-'], ['-', '-', '-', '-'], ['ซ', 'ฟ', 'ร', 'ซ'], ['-', 'ฟ', '-', 'ร'], ['-', '-', '-', '-'], ['ด', 'ร', 'ฟ', 'ซ'], ['ล', 'ฟ', 'ล', 'ซ'], ['-', 'ฟ', '-', 'ร'] ],
        [ ['-', 'รํ', 'ดํ', 'ล'], ['ดํ', 'ซ', 'ล', 'ดํ'], ['-', '-', '-', 'ล'], ['ดํ', 'ล', 'ซ', 'ฟ'], ['-', '-', '-', '-'], ['ด', 'ร', 'ฟ', 'ซ'], ['ล', 'ฟ', 'ล', 'ซ'], ['-', 'ฟ', '-', 'ร'] ],
        [ ['-', 'รํ', 'ดํ', 'ล'], ['ดํ', 'ซ', 'ล', 'ดํ'], ['-', '-', '-', 'ล'], ['ดํ', 'ล', 'ซ', 'ฟ'], ['-', '-', '-', '-'], ['ด', 'ร', 'ฟ', 'ซ'], ['ล', 'ฟ', 'ล', 'ซ'], ['-', 'ฟ', '-', 'ร'] ]
      ]
    }
  ];

  const songSheetGrid = document.getElementById('songSheetGrid');
  const timelineBeats = [];

  khamenSongSections.forEach(section => {
    const pill = document.createElement('div');
    pill.className = 'section-pill';
    pill.textContent = section.title;
    songSheetGrid.appendChild(pill);

    section.rows.forEach(rowMeasures => {
      const rowDiv = document.createElement('div');
      rowDiv.className = 'sheet-row';

      rowMeasures.forEach(measureBeats => {
        const measureEl = document.createElement('div');
        measureEl.className = 'measure-cell';

        measureBeats.forEach(symbol => {
          const span = document.createElement('span');
          const isRest = symbol === '-';
          const noteObj = isRest ? null : khluiNotes.find(n => n.id === symbol);

          span.className = 'beat-char'
            + (isRest ? ' is-rest' : '')
            + (noteObj && noteObj.isHigh ? ' is-high' : '');
          span.textContent = isRest ? '-' : noteObj.char;

          measureEl.appendChild(span);
          timelineBeats.push({ charEl: span, measureEl, note: noteObj, isRest });
        });

        measureEl.addEventListener('click', () => {
          stopAutoSong();
          const tempoMs = parseInt(document.getElementById('tempoSelect').value, 10) || 310;
          const startIdx = timelineBeats.findIndex(b => b.measureEl === measureEl);
          if (startIdx === -1) return;

          let step = 0;
          const runStep = () => {
            document.querySelectorAll('.beat-char').forEach(el => el.classList.remove('active-beat'));
            document.querySelectorAll('.measure-cell').forEach(el => el.classList.remove('active-measure'));

            if (step >= 4) {
              clearInterval(previewTimer);
              stopRealisticKhlui();
              document.getElementById('airStream').className = 'mouth-slot';
              return;
            }

            const item = timelineBeats[startIdx + step];
            if (item) {
              item.measureEl.classList.add('active-measure');
              item.charEl.classList.add('active-beat');
              if (item.note) {
                selectAndShowNote(item.note, true);
                // [เพิ่มระบบลากเสียง] เป่าค้างไว้จนกว่าจะเจอตัวโน้ตถัดไปหรือจบห้อง
                playRealisticKhlui(item.note.id, 0.8, true);
              }
            }
            step++;
          };

          runStep();
          const previewTimer = setInterval(runStep, tempoMs);
        });

        rowDiv.appendChild(measureEl);
      });

      songSheetGrid.appendChild(rowDiv);
    });
  });

  // ==========================================================================
  // 5. ระบบเล่นอัตโนมัติ (Auto-Play + ลากเสียงตามขีด '-' ในโน้ตเพลงไทย)
  // ==========================================================================
  let songTimer = null;
  let beatPointer = 0;

  function stopAutoSong() {
    if (songTimer) {
      clearInterval(songTimer);
      songTimer = null;
    }
    stopRealisticKhlui();
    document.querySelectorAll('.beat-char').forEach(el => el.classList.remove('active-beat'));
    document.querySelectorAll('.measure-cell').forEach(el => el.classList.remove('active-measure'));
    document.getElementById('airStream').className = 'mouth-slot';
    document.getElementById('playSongBtn').textContent = '▶ เล่นอัตโนมัติ';
  }

  document.getElementById('playSongBtn').addEventListener('click', () => {
    if (songTimer) {
      stopAutoSong();
      return;
    }

    const tempoMs = parseInt(document.getElementById('tempoSelect').value, 10) || 310;
    document.getElementById('playSongBtn').textContent = '⏸ กำลังเล่น...';
    beatPointer = 8; // เริ่มเป่าตั้งแต่ห้องที่ 3 (ด ร ด ฟ)

    const tick = () => {
      if (beatPointer >= timelineBeats.length) {
        stopAutoSong();
        return;
      }

      document.querySelectorAll('.beat-char').forEach(el => el.classList.remove('active-beat'));
      document.querySelectorAll('.measure-cell').forEach(el => el.classList.remove('active-measure'));

      const b = timelineBeats[beatPointer];
      b.measureEl.classList.add('active-measure');
      b.charEl.classList.add('active-beat');

      if (b.note) {
        selectAndShowNote(b.note, true);
        // [เพิ่มระบบลากเสียง] เป่าค้างต่อเนื่อง เพื่อให้ขีด '-' ถัดไปลากเสียงได้เนียน
        playRealisticKhlui(b.note.id, 0.8, true);
      } else {
        // หากเป็นห้องว่างทั้ง 4 จังหวะ ['-', '-', '-', '-'] ให้หยุดลมหายใจพักเสียง
        const measureIdx = Math.floor(beatPointer / 4);
        const isFullRest = timelineBeats
          .slice(measureIdx * 4, measureIdx * 4 + 4)
          .every(item => item.isRest);

        if (isFullRest) {
          stopRealisticKhlui();
          document.getElementById('airStream').className = 'mouth-slot';
        }
      }

      beatPointer++;
    };

    tick();
    songTimer = setInterval(tick, tempoMs);
  });

  document.getElementById('stopSongBtn').addEventListener('click', stopAutoSong);

  // ตั้งค่าเริ่มต้นแสดงโน้ต "ด (โดต่ำ)"
  selectAndShowNote(khluiNotes[0], false);
});
