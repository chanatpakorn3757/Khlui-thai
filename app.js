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
  // 2. เอนจินเสียงขลุ่ยไม้ไผ่สมจริง (Realistic Thai Khlui Physical Audio Engine)
  // ==========================================================================
  class RealisticKhluiEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.activeVoice = null;
      this.noiseBuffer = null;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.78;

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

    playFreq(freq) {
      this.init();
      const now = this.ctx.currentTime;

      if (this.activeVoice) {
        const v = this.activeVoice;
        v.osc1.frequency.setTargetAtTime(freq, now, 0.02);
        v.osc2.frequency.setTargetAtTime(freq * 2, now, 0.02);
        v.osc3.frequency.setTargetAtTime(freq * 3, now, 0.02);
        v.breathFilter.frequency.setTargetAtTime(freq * 1.8, now, 0.03);
        v.bodyFilter.frequency.setTargetAtTime(freq * 3.4, now, 0.03);

        v.breathGain.gain.cancelScheduledValues(now);
        v.breathGain.gain.setValueAtTime(0.06, now);
        v.breathGain.gain.exponentialRampToValueAtTime(0.016, now + 0.12);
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
      g2.gain.value = 0.22;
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
      breathGain.gain.linearRampToValueAtTime(0.11, now + 0.025);
      breathGain.gain.exponentialRampToValueAtTime(0.016, now + 0.16);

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

  // ==========================================================================
  // 3. ข้อมูลผังการเปิด-ปิดรูขลุ่ยเพียงออ (รูหลัง 1 รู + รูหน้า 7 รู)
  // 1 = ปิดรูสนิท, 0 = เปิดรู (ยกนิ้ว)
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

  // สร้างรูด้านหน้า 7 รูบนหน้าเว็บ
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

  // ตารางโน้ตขลุ่ยเพียงออ [รูหลัง, รู1, รู2, รู3, รู4, รู5, รู6, รู7]
  const khluiNotes = [
    { id: 'ด',  name: 'โด (ต่ำ)',  freq: 261.63, key: 'a', holes: [1, 1, 1, 1, 1, 1, 1, 1], desc: 'ปิดสนิททุกนิ้ว (รูค้ำหลัง + รูหน้า 1-7)' },
    { id: 'ร',  name: 'เร',        freq: 293.66, key: 's', holes: [1, 1, 1, 1, 1, 1, 1, 0], desc: 'เปิดรูที่ 7 (ยกนิ้วก้อยขวา)' },
    { id: 'ม',  name: 'มี',        freq: 329.63, key: 'd', holes: [1, 1, 1, 1, 1, 1, 0, 0], desc: 'เปิดรูที่ 6-7 (ยกนิ้วนางขวาและก้อยขวา)' },
    { id: 'ฟ',  name: 'ฟา',        freq: 349.23, key: 'f', holes: [1, 1, 1, 1, 1, 0, 0, 0], desc: 'เปิดรูที่ 5-7 (ยกนิ้วกลาง นาง ก้อยขวา)' },
    { id: 'ซ',  name: 'ซอล',       freq: 392.00, key: 'g', holes: [1, 1, 1, 1, 0, 0, 0, 0], desc: 'เปิดมือขวาทั้งหมด (ปิดเฉพาะมือซ้าย)' },
    { id: 'ล',  name: 'ลา',        freq: 440.00, key: 'h', holes: [1, 1, 1, 0, 0, 0, 0, 0], desc: 'ปิดรูค้ำหลัง + รู 1-2 (นิ้วชี้และกลางซ้าย)' },
    { id: 'ท',  name: 'ที',        freq: 493.88, key: 'j', holes: [1, 1, 0, 0, 0, 0, 0, 0], desc: 'ปิดรูค้ำหลัง + รู 1 (นิ้วชี้ซ้าย)' },
    { id: 'ดํ', name: 'โด (สูง)',  freq: 523.25, key: 'k', holes: [1, 0, 0, 0, 0, 0, 0, 0], desc: 'ปิดเฉพาะรูค้ำหลัง (นิ้วโป้งซ้าย) เปิดหน้าทั้งหมด' },
    { id: 'รํ', name: 'เร (สูง)',  freq: 587.33, key: 'l', holes: [0, 0, 0, 0, 0, 0, 0, 0], desc: 'เปิดทุกรู (เป่าลมแรงขึ้นเล็กน้อย)' }
  ];

  // อัปเดตผังเปิด-ปิดรูขลุ่ยบนภาพ
  function updateFingeringVisual(holesArray, noteObj) {
    holesArray.forEach((state, idx) => {
      const holeEl = document.getElementById(`hole-${idx}`);
      if (holeEl) holeEl.classList.toggle('closed', state === 1);
    });

    const airEl = document.getElementById('airStream');
    if (noteObj) {
      document.getElementById('currentNoteDisplay').textContent = `โน้ต: ${noteObj.name} (${noteObj.id})`;
      document.getElementById('fingeringInstruction').textContent = `วิธีวางนิ้วเสียง "${noteObj.name}": ${noteObj.desc}`;
      if (airEl) airEl.classList.add('blowing');
    } else {
      if (airEl) airEl.classList.remove('blowing');
    }
  }

  // สร้างปุ่มแป้นเป่าโน้ต
  const noteKeysGrid = document.getElementById('noteKeysGrid');
  khluiNotes.forEach(note => {
    const btn = document.createElement('button');
    btn.className = 'note-key-btn';
    btn.dataset.noteId = note.id;
    btn.innerHTML = `
      <span class="nk-thai">${note.id}</span>
      <span class="nk-sub">${note.name} [${note.key.toUpperCase()}]</span>
    `;

    const startPlay = (e) => {
      e.preventDefault();
      document.querySelectorAll('.note-key-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      updateFingeringVisual(note.holes, note);
      khluiAudio.playFreq(note.freq);
    };

    const stopPlay = () => {
      btn.classList.remove('active');
      const airEl = document.getElementById('airStream');
      if (airEl) airEl.classList.remove('blowing');
      khluiAudio.stop();
    };

    btn.addEventListener('pointerdown', startPlay);
    btn.addEventListener('pointerup', stopPlay);
    btn.addEventListener('pointerleave', stopPlay);

    noteKeysGrid.appendChild(btn);
  });

  // รองรับการกดแป้นคีย์บอร์ด A-L
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const found = khluiNotes.find(n => n.key === e.key.toLowerCase());
    if (found) {
      const btn = document.querySelector(`.note-key-btn[data-note-id="${found.id}"]`);
      if (btn) btn.classList.add('active');
      updateFingeringVisual(found.holes, found);
      khluiAudio.playFreq(found.freq);
    }
  });

  window.addEventListener('keyup', (e) => {
    const found = khluiNotes.find(n => n.key === e.key.toLowerCase());
    if (found) {
      const btn = document.querySelector(`.note-key-btn[data-note-id="${found.id}"]`);
      if (btn) btn.classList.remove('active');
      const airEl = document.getElementById('airStream');
      if (airEl) airEl.classList.remove('blowing');
      khluiAudio.stop();
    }
  });

  // อนุญาตให้คลิกรูขลุ่ยแต่ละรูเพื่อลองเปิด-ปิดเองได้ด้วย
  document.querySelectorAll('.khlui-hole').forEach(holeBtn => {
    holeBtn.addEventListener('click', () => {
      holeBtn.classList.toggle('closed');
      const currentStates = Array.from({ length: 8 }, (_, i) =>
        document.getElementById(`hole-${i}`).classList.contains('closed') ? 1 : 0
      );
      const matchedNote = khluiNotes.find(n =>
        n.holes.every((val, idx) => val === currentStates[idx])
      );
      if (matchedNote) {
        updateFingeringVisual(matchedNote.holes, matchedNote);
        khluiAudio.playFreq(matchedNote.freq);
        setTimeout(() => {
          khluiAudio.stop();
          const airEl = document.getElementById('airStream');
          if (airEl) airEl.classList.remove('blowing');
        }, 450);
      }
    });
  });

  // ==========================================================================
  // 4. โน้ตเพลงเขมรพายเรือ (๒ ชั้น) และระบบเป่าเพลงอัตโนมัติ
  // ==========================================================================
  const khamenPhaiRueaSheet = [
    // ท่อน 1
    ['---ซ', '---ล', '---ดํ', '---รํ', '---ดํ', '---ล', '---ซ', '---ม'],
    ['---ซ', '---ล', '---ดํ', '---ล', '---ซ', '---ม', '---ร', '---ด'],
    ['---ร', '---ม', '---ซ', '---ล', '---ซ', '---ม', '---ร', '---ด'],
    ['---ด', '---ร', '---ม', '---ซ', '---ล', '---ซ', '---ม', '---ร']
  ];

  const songSheetGrid = document.getElementById('songSheetGrid');
  const beatCells = [];

  khamenPhaiRueaSheet.forEach((rowNotes, rIdx) => {
    const rowDiv = document.createElement('div');
    rowDiv.className = 'sheet-row';
    rowNotes.forEach((cellText, cIdx) => {
      const cell = document.createElement('div');
      cell.className = 'measure-cell';
      cell.textContent = cellText;

      // ดึงตัวโน้ตตัวสุดท้ายในห้องเพลงมาเป่าเมื่อผู้ใช้คลิกที่ห้องนั้น
      const cleanNoteSymbol = cellText.replace(/-/g, '').trim();
      const noteData = khluiNotes.find(n => n.id === cleanNoteSymbol);

      cell.addEventListener('click', () => {
        if (noteData) {
          document.querySelectorAll('.measure-cell').forEach(c => c.classList.remove('active-beat'));
          cell.classList.add('active-beat');
          updateFingeringVisual(noteData.holes, noteData);
          khluiAudio.playFreq(noteData.freq);
          setTimeout(() => {
            khluiAudio.stop();
            cell.classList.remove('active-beat');
            const airEl = document.getElementById('airStream');
            if (airEl) airEl.classList.remove('blowing');
          }, 420);
        }
      });

      rowDiv.appendChild(cell);
      beatCells.push({ el: cell, note: noteData });
    });
    songSheetGrid.appendChild(rowDiv);
  });

  let songTimer = null;
  let currentBeatIdx = 0;

  function stopAutoSong() {
    if (songTimer) {
      clearInterval(songTimer);
      songTimer = null;
    }
    khluiAudio.stop();
    document.querySelectorAll('.measure-cell').forEach(c => c.classList.remove('active-beat'));
    const airEl = document.getElementById('airStream');
    if (airEl) airEl.classList.remove('blowing');
    document.getElementById('playSongBtn').textContent = '▶ เป่าเพลงอัตโนมัติ';
  }

  document.getElementById('playSongBtn').addEventListener('click', () => {
    if (songTimer) {
      stopAutoSong();
      return;
    }

    const tempoMs = parseInt(document.getElementById('tempoSelect').value, 10) || 460;
    document.getElementById('playSongBtn').textContent = '⏸ กำลังเป่า...';
    currentBeatIdx = 0;

    const playStep = () => {
      if (currentBeatIdx >= beatCells.length) {
        stopAutoSong();
        return;
      }

      document.querySelectorAll('.measure-cell').forEach(c => c.classList.remove('active-beat'));
      const current = beatCells[currentBeatIdx];
      current.el.classList.add('active-beat');

      if (current.note) {
        updateFingeringVisual(current.note.holes, current.note);
        khluiAudio.playFreq(current.note.freq);
      }
      currentBeatIdx++;
    };

    playStep();
    songTimer = setInterval(playStep, tempoMs);
  });

  document.getElementById('stopSongBtn').addEventListener('click', stopAutoSong);

  // ตั้งค่าเริ่มต้นแสดงการวางนิ้วโน้ต "ซอล"
  const defaultSol = khluiNotes.find(n => n.id === 'ซ');
  if (defaultSol) updateFingeringVisual(defaultSol.holes, defaultSol);
});
