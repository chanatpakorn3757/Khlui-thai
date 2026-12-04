document.addEventListener('DOMContentLoaded', () => {
  // ==========================================================================
  // 1. ซิงก์ธีมหลักและเฉดสีร่วมกับ SEIKO KAMINARI / SEIKOLEARN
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
  // 2. เอนจินเสียงขลุ่ยไม้ไผ่สมจริง + ปุ่มปรับระดับเสียง (Volume Control)
  // ==========================================================================
  class RealisticKhluiEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.activeVoice = null;
      this.noiseBuffer = null;
      this.volume = 0.80;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;

        const reverb = this.createBambooReverb(1.3, 2.8);
        const dryGain = this.ctx.createGain();
        const wetGain = this.ctx.createGain();
        dryGain.gain.value = 0.84;
        wetGain.gain.value = 0.22;

        this.masterGain.connect(dryGain);
        this.masterGain.connect(reverb);
        reverb.connect(wetGain);

        dryGain.connect(this.ctx.destination);
        wetGain.connect(this.ctx.destination);

        this.noiseBuffer = this.createBreathNoiseBuffer();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    }

    setVolume(percent) {
      this.volume = Math.max(0, Math.min(1, percent / 100));
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
      }
    }

    createBreathNoiseBuffer() {
      const size = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < size; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = data[i];
        data[i] *= 2.6;
      }
      return buffer;
    }

    createBambooReverb(duration, decay) {
      const len = this.ctx.sampleRate * duration;
      const impulse = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = impulse.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
        }
      }
      const conv = this.ctx.createConvolver();
      conv.buffer = impulse;
      return conv;
    }

    playFreq(freq, isHighOctave = false) {
      this.init();
      const now = this.ctx.currentTime;
      const breathIntensity = isHighOctave ? 0.026 : 0.015;

      if (this.activeVoice) {
        const v = this.activeVoice;
        v.osc1.frequency.setTargetAtTime(freq, now, 0.02);
        v.osc2.frequency.setTargetAtTime(freq * 2, now, 0.02);
        v.osc3.frequency.setTargetAtTime(freq * 3, now, 0.02);
        v.breathFilter.frequency.setTargetAtTime(freq * 1.8, now, 0.03);
        v.bodyFilter.frequency.setTargetAtTime(freq * 3.4, now, 0.03);

        v.breathGain.gain.cancelScheduledValues(now);
        v.breathGain.gain.setValueAtTime(isHighOctave ? 0.085 : 0.055, now);
        v.breathGain.gain.exponentialRampToValueAtTime(breathIntensity, now + 0.12);
        return;
      }

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const osc3 = this.ctx.createOscillator();

      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc3.type = 'sine';

      osc1.frequency.setValueAtTime(freq * 0.985, now);
      osc1.frequency.exponentialRampToValueAtTime(freq, now + 0.045);
      osc2.frequency.setValueAtTime(freq * 2 * 0.985, now);
      osc2.frequency.exponentialRampToValueAtTime(freq * 2, now + 0.045);
      osc3.frequency.setValueAtTime(freq * 3, now);

      const vibratoOsc = this.ctx.createOscillator();
      const vibratoGain = this.ctx.createGain();
      vibratoOsc.frequency.value = 5.2;
      vibratoGain.gain.setValueAtTime(0, now);
      vibratoGain.gain.linearRampToValueAtTime(0, now + 0.25);
      vibratoGain.gain.linearRampToValueAtTime(freq * 0.012, now + 0.65);

      vibratoOsc.connect(vibratoGain);
      vibratoGain.connect(osc1.frequency);
      vibratoGain.connect(osc2.frequency);

      const g1 = this.ctx.createGain();
      const g2 = this.ctx.createGain();
      const g3 = this.ctx.createGain();
      g1.gain.value = 0.68;
      g2.gain.value = isHighOctave ? 0.26 : 0.20;
      g3.gain.value = 0.06;

      const breathSrc = this.ctx.createBufferSource();
      breathSrc.buffer = this.noiseBuffer;
      breathSrc.loop = true;

      const breathFilter = this.ctx.createBiquadFilter();
      breathFilter.type = 'bandpass';
      breathFilter.frequency.value = freq * 1.8;
      breathFilter.Q.value = 2.2;

      const breathGain = this.ctx.createGain();
      breathGain.gain.setValueAtTime(0.001, now);
      breathGain.gain.linearRampToValueAtTime(isHighOctave ? 0.14 : 0.10, now + 0.025);
      breathGain.gain.exponentialRampToValueAtTime(breathIntensity, now + 0.16);

      const bodyFilter = this.ctx.createBiquadFilter();
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.value = freq * 3.4;
      bodyFilter.Q.value = 1.1;

      const voiceEnv = this.ctx.createGain();
      voiceEnv.gain.setValueAtTime(0.0001, now);
      voiceEnv.gain.linearRampToValueAtTime(0.85, now + 0.06);
      voiceEnv.gain.exponentialRampToValueAtTime(0.72, now + 0.24);

      osc1.connect(g1); osc2.connect(g2); osc3.connect(g3);
      g1.connect(bodyFilter); g2.connect(bodyFilter); g3.connect(bodyFilter);

      breathSrc.connect(breathFilter);
      breathFilter.connect(breathGain);
      breathGain.connect(bodyFilter);

      bodyFilter.connect(voiceEnv);
      voiceEnv.connect(this.masterGain);

      osc1.start(now); osc2.start(now); osc3.start(now);
      vibratoOsc.start(now); breathSrc.start(now);

      this.activeVoice = {
        osc1, osc2, osc3, vibratoOsc, breathSrc,
        breathFilter, breathGain, bodyFilter, voiceEnv
      };
    }

    stop() {
      if (!this.activeVoice || !this.ctx) return;
      const now = this.ctx.currentTime;
      const v = this.activeVoice;
      this.activeVoice = null;

      v.voiceEnv.gain.cancelScheduledValues(now);
      v.voiceEnv.gain.setValueAtTime(v.voiceEnv.gain.value, now);
      v.voiceEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      setTimeout(() => {
        try {
          v.osc1.stop(); v.osc2.stop(); v.osc3.stop();
          v.vibratoOsc.stop(); v.breathSrc.stop();
        } catch (e) {}
      }, 160);
    }
  }

  const khluiAudio = new RealisticKhluiEngine();

  // เชื่อมต่อปุ่มปรับระดับเสียง (Volume Slider)
  const volumeSlider = document.getElementById('volumeSlider');
  const volumeLabel = document.getElementById('volumeLabel');
  const volIcon = document.getElementById('volIcon');

  volumeSlider.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    volumeLabel.textContent = `${val}%`;
    volIcon.textContent = val === 0 ? '🔇' : val < 45 ? '🔉' : '🔊';
    khluiAudio.setVolume(val);
  });

  // ==========================================================================
  // 3. ข้อมูลผังเปิด-ปิดรูและแรงลมขลุ่ยเพียงออจริง (1 = ปิดรู, 0 = เปิดรู)
  // ==========================================================================
  const frontHoleLabels = [
    'รู 1 (ชี้ซ้าย)',
    'รู 2 (กลางซ้าย)',
    'รู 3 (นางซ้าย)',
    'รู 4 (ชี้ขวา)',
    'รู 5 (กลางขวา)',
    'รู 6 (นางขวา)',
    'รู 7 (ก้อยขวา)'
  ];

  const frontHolesContainer = document.getElementById('frontHolesContainer');
  frontHoleLabels.forEach((label, idx) => {
    const holeNum = idx + 1;
    const row = document.createElement('div');
    row.className = 'hole-row';
    row.innerHTML = `
      <button class="khlui-hole" id="hole-${holeNum}" data-hole="${holeNum}">${holeNum}</button>
      <span class="hole-finger-tag">${label}</span>
    `;
    frontHolesContainer.appendChild(row);
  });

  // ตารางโน้ตขลุ่ยเพียงออจริง [รูค้ำหลัง, รู1, รู2, รู3, รู4, รู5, รู6, รู7]
  const khluiNotes = [
    { id: 'ด',  char: 'ด', isHigh: false, name: 'โด (ต่ำ)',  freq: 261.63, key: 'a', holes: [1, 1, 1, 1, 1, 1, 1, 1], breath: 'เป่าลมปกติ (เบา-นุ่ม)', desc: 'ปิดสนิททุกนิ้ว (รูค้ำหลัง + รูหน้า 1-7)' },
    { id: 'ร',  char: 'ร', isHigh: false, name: 'เร (ต่ำ)',  freq: 293.66, key: 's', holes: [1, 1, 1, 1, 1, 1, 1, 0], breath: 'เป่าลมปกติ', desc: 'เปิดรูที่ 7 (ยกนิ้วก้อยขวา)' },
    { id: 'ม',  char: 'ม', isHigh: false, name: 'มี (ต่ำ)',  freq: 329.63, key: 'd', holes: [1, 1, 1, 1, 1, 1, 0, 0], breath: 'เป่าลมปกติ', desc: 'เปิดรูที่ 6-7 (ยกนิ้วนางขวาและก้อยขวา)' },
    { id: 'ฟ',  char: 'ฟ', isHigh: false, name: 'ฟา',        freq: 349.23, key: 'f', holes: [1, 1, 1, 1, 1, 0, 0, 0], breath: 'เป่าลมปกติ', desc: 'เปิดรูที่ 5-7 (ยกนิ้วกลาง นาง ก้อยขวา)' },
    { id: 'ซ',  char: 'ซ', isHigh: false, name: 'ซอล',       freq: 392.00, key: 'g', holes: [1, 1, 1, 1, 0, 0, 0, 0], breath: 'เป่าลมปกติ', desc: 'เปิดมือขวาทั้งหมด (ปิดรูค้ำหลัง + รู 1-3)' },
    { id: 'ล',  char: 'ล', isHigh: false, name: 'ลา',        freq: 440.00, key: 'h', holes: [1, 1, 1, 0, 0, 0, 0, 0], breath: 'เป่าลมปกติ', desc: 'ปิดรูค้ำหลัง + รู 1-2 (นิ้วชี้และกลางซ้าย)' },
    { id: 'ท',  char: 'ท', isHigh: false, name: 'ที',        freq: 493.88, key: 'j', holes: [1, 1, 0, 0, 0, 0, 0, 0], breath: 'เป่าลมปกติ', desc: 'ปิดรูค้ำหลัง + รู 1 (นิ้วชี้ซ้าย)' },
    { id: 'ดํ', char: 'ด', isHigh: true,  name: 'โด (สูง)',  freq: 523.25, key: 'k', holes: [1, 0, 0, 0, 0, 0, 0, 0], breath: 'เป่าลมแรงขึ้น (จุดแดง)', desc: 'ปิดเฉพาะรูค้ำหลัง (โป้งซ้าย) เปิดรูหน้าทั้งหมด 1-7' },
    { id: 'รํ', char: 'ร', isHigh: true,  name: 'เร (สูง)',  freq: 587.33, key: 'l', holes: [1, 1, 1, 1, 1, 1, 1, 0], breath: 'เป่าลมแรงขึ้น (จุดแดง)', desc: 'ปิดรูค้ำหลัง + รู 1-6 เปิดรู 7 แล้วเร่งลมขึ้นคู่แปด' },
    { id: 'มํ', char: 'ม', isHigh: true,  name: 'มี (สูง)',  freq: 659.25, key: ';', holes: [1, 1, 1, 1, 1, 1, 0, 0], breath: 'เป่าลมแรงขึ้น (จุดแดง)', desc: 'ปิดรูค้ำหลัง + รู 1-5 เปิดรู 6-7 แล้วเร่งลมขึ้นคู่แปด' }
  ];

  function updateFingeringVisual(holesArray, noteObj, isBlowing = true) {
    holesArray.forEach((state, idx) => {
      const holeEl = document.getElementById(`hole-${idx}`);
      if (holeEl) holeEl.classList.toggle('closed', state === 1);
    });

    const airEl = document.getElementById('airStream');
    const breathBox = document.getElementById('breathStatusBox');
    const breathText = document.getElementById('breathModeText');

    if (noteObj) {
      document.getElementById('currentNoteDisplay').textContent = `โน้ต: ${noteObj.name}`;
      document.getElementById('fingeringInstruction').textContent = `วิธีวางนิ้ว "${noteObj.name}": ${noteObj.desc}`;

      if (isBlowing) {
        breathText.textContent = noteObj.breath;
        breathBox.className = `mouthpiece-status ${noteObj.isHigh ? 'high-air' : 'normal-air'}`;
        airEl.className = `air-stream blowing ${noteObj.isHigh ? 'strong' : ''}`;
      } else {
        breathText.textContent = 'พักเสียง / ผ่อนลม';
        breathBox.className = 'mouthpiece-status';
        airEl.className = 'air-stream';
      }
    }
  }

  // สร้างปุ่มแป้นเป่าโน้ต
  const noteKeysGrid = document.getElementById('noteKeysGrid');
  khluiNotes.forEach(note => {
    const btn = document.createElement('button');
    btn.className = 'note-key-btn';
    btn.dataset.noteId = note.id;
    btn.innerHTML = `
      <span class="nk-thai ${note.isHigh ? 'is-high' : ''}">${note.char}</span>
      <span class="nk-sub">${note.name} [${note.key.toUpperCase()}]</span>
    `;

    const startPlay = (e) => {
      e.preventDefault();
      document.querySelectorAll('.note-key-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      updateFingeringVisual(note.holes, note, true);
      khluiAudio.playFreq(note.freq, note.isHigh);
    };

    const stopPlay = () => {
      btn.classList.remove('active');
      updateFingeringVisual(note.holes, note, false);
      khluiAudio.stop();
    };

    btn.addEventListener('pointerdown', startPlay);
    btn.addEventListener('pointerup', stopPlay);
    btn.addEventListener('pointerleave', stopPlay);

    noteKeysGrid.appendChild(btn);
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const found = khluiNotes.find(n => n.key === e.key.toLowerCase());
    if (found) {
      const btn = document.querySelector(`.note-key-btn[data-note-id="${found.id}"]`);
      if (btn) btn.classList.add('active');
      updateFingeringVisual(found.holes, found, true);
      khluiAudio.playFreq(found.freq, found.isHigh);
    }
  });

  window.addEventListener('keyup', (e) => {
    const found = khluiNotes.find(n => n.key === e.key.toLowerCase());
    if (found) {
      const btn = document.querySelector(`.note-key-btn[data-note-id="${found.id}"]`);
      if (btn) btn.classList.remove('active');
      updateFingeringVisual(found.holes, found, false);
      khluiAudio.stop();
    }
  });

  // ==========================================================================
  // 4. โน้ตเพลงเขมรพายเรือ ตรงตามภาพต้นฉบับ (ท่อน ๑ และ ท่อน ๒)
  // ==========================================================================
  const khamenSongSections = [
    {
      title: 'ท่อน ๑',
      rows: [
        [ ['-', '-', '-', '-'], ['-', '-', '-', '-'], ['ด', 'ร', 'ด', 'ฟ'], ['-', 'ซ', '-', 'ล'], ['-', '-', '-', '-'], ['ซ', 'ล', 'ดํ', 'รํ'], ['มํ', 'ดํ', 'มํ', 'รํ'], ['-', 'ดํ', '-', 'ล'] ],
        [ ['-', '-', '-', 'ดํ'], ['ล', 'ล', 'ล', 'ล'], ['ฟ', 'ร', 'ด', 'ฟ'], ['-', 'ซ', '-', 'ล'], ['-', '-', '-', '-'], ['ซ', 'ล', 'ดํ', 'รํ'], ['มํ', 'ดํ', 'มํ', 'รํ'], ['-', 'ดํ', '-', 'ล'] ],
        [ ['-', 'รํ', 'ดํ', 'ล'], ['ดํ', 'ซ', 'ล', 'ดํ'], ['-', '-', '-', 'ล'], ['ดํ', 'ล', 'ซ', 'ฟ'], ['-', '-', '-', '-'], ['ด', 'ร', 'ฟ', 'ซ'], ['ล', 'ฟ', 'ล', 'ซ'], ['-', 'ฟ', '-', 'ร'] ],
        [ ['-', 'รํ', 'ดํ', 'ล'], ['ดํ', 'ซ', 'ล', 'ดํ'], ['-', '-', '-', 'ล'], ['ดํ', 'ล', 'ซ', 'ฟ'], ['-', '-', '-', '-'], ['ด', 'ร', 'ฟ', 'ซ'], ['ล', 'ฟ', 'ล', 'ซ'], ['-', 'ฟ', '-', 'ร'] ]
      ]
    },
    {
      title: 'ท่อน ๒',
      rows: [
        [ ['-', '-', '-', '-'], ['-', '-', '-', '-'], ['ซ', 'ฟ', 'ร', 'ซ'], ['-', 'ฟ', '-', 'ร'], ['-', '-', '-', '-'], ['ด', 'ร', 'ฟ', 'ซ'], ['ล', 'ฟ', 'ล', 'ซ'], ['-', 'ฟ', '-', 'ร'] ],
        [ ['-', 'รํ', 'ดํ', 'ล'], ['ดํ', 'ซ', 'ล', 'ดํ'], ['-', '-', '-', 'ล'], ['ดํ', 'ล', 'ซ', 'ฟ'], ['-', '-', '-', '-'], ['ด', 'ร', 'ฟ', 'ซ'], ['ล', 'ฟ', 'ล', 'ซ'], ['-', 'ฟ', '-', 'ร'] ],
        [ ['-', 'รํ', 'ดํ', 'ล'], ['ดํ', 'ซ', 'ล', 'ดํ'], ['-', '-', '-', 'ล'], ['ดํ', 'ล', 'ซ', 'ฟ'], ['-', '-', '-', '-'], ['ด', 'ร', 'ฟ', 'ซ'], ['ล', 'ฟ', 'ล', 'ซ'], ['-', 'ฟ', '-', 'ร'] ]
      ]
    }
  ];

  const songSheetGrid = document.getElementById('songSheetGrid');
  const timelineBeats = []; // ลำดับจังหวะย่อยทั้งหมดสำหรับเป่าอัตโนมัติ

  khamenSongSections.forEach(section => {
    const secLabel = document.createElement('div');
    secLabel.className = 'section-divider-label';
    secLabel.textContent = section.title;
    songSheetGrid.appendChild(secLabel);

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

        // คลิกที่ห้องเพลงเพื่อฟังเสียงของห้องนั้นทันที (4 จังหวะย่อย)
        measureEl.addEventListener('click', () => {
          stopAutoSong();
          const tempoMs = parseInt(document.getElementById('tempoSelect').value, 10) || 290;
          const startIdx = timelineBeats.findIndex(b => b.measureEl === measureEl);
          if (startIdx === -1) return;

          let step = 0;
          const previewTimer = setInterval(() => {
            document.querySelectorAll('.beat-char').forEach(el => el.classList.remove('active-beat'));
            document.querySelectorAll('.measure-cell').forEach(el => el.classList.remove('active-measure'));

            if (step >= 4) {
              clearInterval(previewTimer);
              khluiAudio.stop();
              return;
            }

            const item = timelineBeats[startIdx + step];
            if (item) {
              item.measureEl.classList.add('active-measure');
              item.charEl.classList.add('active-beat');
              if (item.note) {
                updateFingeringVisual(item.note.holes, item.note, true);
                khluiAudio.playFreq(item.note.freq, item.note.isHigh);
              }
            }
            step++;
          }, tempoMs);
        });

        rowDiv.appendChild(measureEl);
      });

      songSheetGrid.appendChild(rowDiv);
    });
  });

  // ==========================================================================
  // 5. ระบบเป่าเพลงอัตโนมัติ (ข้ามห้องพักว่างตอนต้นให้เริ่มเป่าได้ต่อเนื่อง)
  // ==========================================================================
  let songTimer = null;
  let beatPointer = 0;

  function stopAutoSong() {
    if (songTimer) {
      clearInterval(songTimer);
      songTimer = null;
    }
    khluiAudio.stop();
    document.querySelectorAll('.beat-char').forEach(el => el.classList.remove('active-beat'));
    document.querySelectorAll('.measure-cell').forEach(el => el.classList.remove('active-measure'));
    document.getElementById('breathStatusBox').className = 'mouthpiece-status';
    document.getElementById('breathModeText').textContent = 'หยุดเป่า';
    document.getElementById('airStream').className = 'air-stream';
    document.getElementById('playSongBtn').textContent = '▶ เป่าเพลงอัตโนมัติ';
  }

  document.getElementById('playSongBtn').addEventListener('click', () => {
    if (songTimer) {
      stopAutoSong();
      return;
    }

    const tempoMs = parseInt(document.getElementById('tempoSelect').value, 10) || 290;
    document.getElementById('playSongBtn').textContent = '⏸ กำลังเป่า...';
    // เริ่มจากห้องที่ 3 (ด ร ด ฟ) เพื่อไม่ต้องรอ 2 ห้องว่างแรกนานเกินไป
    beatPointer = 8;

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
        // โน้ตตัวใหม่ -> เปลี่ยนตำแหน่งนิ้วและเสียงตามโน้ตนั้น
        updateFingeringVisual(b.note.holes, b.note, true);
        khluiAudio.playFreq(b.note.freq, b.note.isHigh);
      } else {
        // เครื่องหมาย "-"
        // หากเป็นห้องว่าง 4 ขีดติดกัน ("----") ให้หยุดพักลมหายใจ
        const measureIdx = Math.floor(beatPointer / 4);
        const isFullRestMeasure = timelineBeats
          .slice(measureIdx * 4, measureIdx * 4 + 4)
          .every(item => item.isRest);

        if (isFullRestMeasure) {
          khluiAudio.stop();
          document.getElementById('breathModeText').textContent = 'พักหายใจ (ห้องว่าง)';
          document.getElementById('airStream').className = 'air-stream';
        }
        // หากเป็น "-" หน้าโน้ต (เช่น -ซ-ล) ให้ลากเสียงเดิมค้างไว้ตามจังหวะเพลงไทย
      }

      beatPointer++;
    };

    tick();
    songTimer = setInterval(tick, tempoMs);
  });

  document.getElementById('stopSongBtn').addEventListener('click', stopAutoSong);

  // ตั้งค่าเริ่มต้นแสดงผังนิ้วโน้ต "โด (ต่ำ)"
  updateFingeringVisual(khluiNotes[0].holes, khluiNotes[0], false);
});
