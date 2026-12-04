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
  // 2. เอนจินเสียงขลุ่ยเพียงออจากตัวอย่างเสียงบันทึกจริง (Multi-Sample Bamboo Wind)
  //    - โหลดไฟล์เสียงบันทึกจริงครบทุกตัวโน้ต (C4 - E5) ไม่ใช้คลื่นสังเคราะห์แข็งๆ
  //    - ปรับจูนละเอียดเข้าสู่สเกล 7 เสียงเท่าดนตรีไทย (Thai 7-Tone Equidistant)
  //    - ใช้ระบบ Crossfade พรมนิ้วข้ามโน้ต ไม่ดึง Pitch แบบ Auto-Tune
  // ==========================================================================
  class NaturalThaiKhluiEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.warmthFilter = null;
      this.sampleBuffers = {}; // เก็บ AudioBuffer แยกตามโน้ตจริง
      this.activeVoices = [];
      this.volume = 1.0;
      this.isLoaded = false;

      // สเกลเสียงขลุ่ยเพียงออระบบ 7 เสียงเท่าดนตรีไทย (C4 = 261.63 Hz)
      const C4 = 261.63;
      this.thaiScaleMap = {
        'ด':  { targetFreq: C4 * Math.pow(2, 0 / 7), sampleNote: 'C4', baseFreq: 261.63 },
        'ร':  { targetFreq: C4 * Math.pow(2, 1 / 7), sampleNote: 'D4', baseFreq: 293.66 },
        'ม':  { targetFreq: C4 * Math.pow(2, 2 / 7), sampleNote: 'E4', baseFreq: 329.63 },
        'ฟ':  { targetFreq: C4 * Math.pow(2, 3 / 7), sampleNote: 'F4', baseFreq: 349.23 },
        'ซ':  { targetFreq: C4 * Math.pow(2, 4 / 7), sampleNote: 'G4', baseFreq: 392.00 },
        'ล':  { targetFreq: C4 * Math.pow(2, 5 / 7), sampleNote: 'A4', baseFreq: 440.00 },
        'ท':  { targetFreq: C4 * Math.pow(2, 6 / 7), sampleNote: 'B4', baseFreq: 493.88 },
        'ดํ': { targetFreq: C4 * Math.pow(2, 7 / 7), sampleNote: 'C5', baseFreq: 523.25 },
        'รํ': { targetFreq: C4 * Math.pow(2, 8 / 7), sampleNote: 'D5', baseFreq: 587.33 },
        'มํ': { targetFreq: C4 * Math.pow(2, 9 / 7), sampleNote: 'E5', baseFreq: 659.25 }
      };
    }

    async init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;

        // กรองความอุ่นของท่อไม้ไผ่ ลดความแหลมบาดหู
        this.warmthFilter = this.ctx.createBiquadFilter();
        this.warmthFilter.type = 'lowpass';
        this.warmthFilter.frequency.value = 2600;
        this.warmthFilter.Q.value = 0.7;

        // เสียงก้องห้องธรรมชาติ (Natural Room Ambience)
        const reverb = this.createNaturalRoomReverb(1.35, 3.0);
        const dryGain = this.ctx.createGain();
        const wetGain = this.ctx.createGain();
        dryGain.gain.value = 0.88;
        wetGain.gain.value = 0.20;

        this.warmthFilter.connect(dryGain);
        this.warmthFilter.connect(reverb);
        reverb.connect(wetGain);

        dryGain.connect(this.masterGain);
        wetGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.preloadAllBambooSamples();
      }
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
    }

    // โหลดไฟล์เสียงบันทึกจริงแยกตามโน้ตทั้ง 10 เสียง (Pan Flute / Shakuhachi Woodwind)
    async preloadAllBambooSamples() {
      const notesToLoad = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5'];
      // ใช้ pan_flute ของ FluidR3_GM ซึ่งให้เนื้อเสียงลมไม้ไผ่กลมมนใกล้เคียงขลุ่ยเพียงออที่สุด
      const primaryBase = 'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/pan_flute-mp3';
      const fallbackBase = 'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/flute-mp3';

      const badge = document.getElementById('audioSourceStatus');
      if (badge) badge.textContent = '🎋 กำลังโหลดเสียงขลุ่ยไม้ไผ่จริง...';

      let loadedCount = 0;
      await Promise.all(notesToLoad.map(async (noteName) => {
        try {
          let resp = await fetch(`${primaryBase}/${noteName}.mp3`);
          if (!resp.ok) {
            resp = await fetch(`${fallbackBase}/${noteName}.mp3`);
          }
          if (resp.ok) {
            const arrayBuf = await resp.arrayBuffer();
            this.sampleBuffers[noteName] = await this.ctx.decodeAudioData(arrayBuf);
            loadedCount++;
          }
        } catch (e) {
          // ข้ามหากโหลดไม่สำเร็จ
        }
      }));

      this.isLoaded = loadedCount > 0;
      if (badge) {
        badge.textContent = this.isLoaded
          ? `🎋 เสียงขลุ่ยไม้ไผ่จริง (${loadedCount}/10 โน้ต) • Thai 7-Tone`
          : '🎋 โหมดเสียงสำรอง (ออฟไลน์)';
      }
    }

    setVolume(percent) {
      this.volume = Math.max(0, Math.min(1.5, percent / 100));
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
      }
    }

    createNaturalRoomReverb(duration, decay) {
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

    // เป่าโน้ตขลุ่ยด้วยเสียงบันทึกจริง + Crossfade นุ่มนวล
    playNoteId(noteId, isHighOctave = false) {
      this.init();
      const spec = this.thaiScaleMap[noteId] || this.thaiScaleMap['ซ'];
      const now = this.ctx.currentTime;

      // ค่อยๆ เฟดเสียงโน้ตเก่าออกอย่างนุ่มนวล (Crossfade 45ms) เหมือนคนยกนิ้วเปลี่ยนรู
      this.fadeOutOldVoices(0.045);

      const buffer = this.sampleBuffers[spec.sampleNote];
      if (buffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;

        // ปรับจูนละเอียดเข้าสเกลไทย 7 เสียงเท่า (ขยับเพียงเล็กน้อย ไม่ยืดเสียงจนเพี้ยน)
        src.playbackRate.value = spec.targetFreq / spec.baseFreq;

        // วนลูปช่วงกลางของเสียงเป่าอย่างเนียนกริบหากกดค้างไว้นาน
        if (buffer.duration > 1.2) {
          src.loop = true;
          src.loopStart = 0.45;
          src.loopEnd = buffer.duration - 0.35;
        }

        const voiceGain = this.ctx.createGain();
        // เสียงสูง (ดํ รํ มํ) เพิ่มน้ำหนักลมเล็กน้อยให้คมชัด
        const peakGain = isHighOctave ? 1.15 : 1.0;

        voiceGain.gain.setValueAtTime(0.001, now);
        voiceGain.gain.linearRampToValueAtTime(peakGain, now + 0.045);

        src.connect(voiceGain);
        voiceGain.connect(this.warmthFilter);

        src.start(now, 0.03); // ข้ามช่วงเงียบต้นไฟล์ 30ms เพื่อให้ตอบสนองไว

        const voiceObj = { src, voiceGain, stopped: false };
        this.activeVoices.push(voiceObj);
      } else {
        // กรณีออฟไลน์สนิท ใช้เสียงขลุ่ยแบบ Soft Breath-Filtered Triangle
        this.playOfflineFallback(spec.targetFreq, isHighOctave);
      }
    }

    playOfflineFallback(freq, isHighOctave) {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;

      const subOsc = this.ctx.createOscillator();
      subOsc.type = 'triangle';
      subOsc.frequency.value = freq;

      const subGain = this.ctx.createGain();
      subGain.gain.value = isHighOctave ? 0.16 : 0.10;

      const voiceGain = this.ctx.createGain();
      voiceGain.gain.setValueAtTime(0.001, now);
      voiceGain.gain.linearRampToValueAtTime(0.55, now + 0.05);

      osc.connect(voiceGain);
      subOsc.connect(subGain);
      subGain.connect(voiceGain);
      voiceGain.connect(this.warmthFilter);

      osc.start(now);
      subOsc.start(now);

      this.activeVoices.push({
        src: {
          stop: () => {
            try { osc.stop(); subOsc.stop(); } catch (e) {}
          }
        },
        voiceGain,
        stopped: false
      });
    }

    fadeOutOldVoices(fadeTime = 0.08) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      while (this.activeVoices.length > 0) {
        const v = this.activeVoices.shift();
        if (v.stopped) continue;
        v.stopped = true;
        try {
          v.voiceGain.gain.cancelScheduledValues(now);
          v.voiceGain.gain.setValueAtTime(Math.max(0.001, v.voiceGain.gain.value), now);
          v.voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + fadeTime);
          setTimeout(() => {
            try { v.src.stop(); } catch (e) {}
          }, Math.round(fadeTime * 1000) + 25);
        } catch (e) {}
      }
    }

    stop() {
      this.fadeOutOldVoices(0.09);
    }
  }

  const khluiAudio = new NaturalThaiKhluiEngine();
  // เริ่มโหลดเสียงขลุ่ยไม้ไผ่จริงทันทีเมื่อเปิดหน้าเว็บ
  khluiAudio.init();

  // แถบปรับระดับเสียง 0% - 150%
  const volumeSlider = document.getElementById('volumeSlider');
  const volumeLabel = document.getElementById('volumeLabel');
  const volIcon = document.getElementById('volIcon');

  volumeSlider.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    volumeLabel.textContent = `${val}%`;
    volIcon.textContent = val === 0 ? '🔇' : val < 50 ? '🔉' : '🔊';
    khluiAudio.setVolume(val);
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
      id: 'ด', char: 'ด', isHigh: false, label: 'ด (โดต่ำ)', key: 'a',
      holes: [1, 1, 1, 1, 1, 1, 1, 1],
      breath: 'เป่าลมปกติ',
      leftSummary: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightSummary: 'ปิดครบทุกนิ้ว (ชี้ + กลาง + นาง + ก้อย)',
      tip: '💡 เคล็ดลับ: เป่าลมเบาและนุ่มนวล หากเป่าแรงเกินไปเสียงจะเพี้ยนขึ้นคู่แปด'
    },
    {
      id: 'ร', char: 'ร', isHigh: false, label: 'ร (เรต่ำ)', key: 's',
      holes: [1, 1, 1, 1, 1, 1, 1, 0],
      breath: 'เป่าลมปกติ',
      leftSummary: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightSummary: 'ปิดนิ้วชี้ กลาง นาง (ยกนิ้วก้อยขวาเปิดรู 7)',
      tip: '💡 เคล็ดลับ: ยกนิ้วก้อยขวาขึ้นเล็กน้อยพอให้ลมระบายออกสะดวก'
    },
    {
      id: 'ม', char: 'ม', isHigh: false, label: 'ม (มีต่ำ)', key: 'd',
      holes: [1, 1, 1, 1, 1, 1, 0, 0],
      breath: 'เป่าลมปกติ',
      leftSummary: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightSummary: 'ปิดนิ้วชี้ กลาง (เปิดรู 6-7 นิ้วนางและก้อยขวา)',
      tip: '💡 เคล็ดลับ: รักษาแรงลมสม่ำเสมอ เสียงมีจะกังวานนุ่มนวล'
    },
    {
      id: 'ฟ', char: 'ฟ', isHigh: false, label: 'ฟ (ฟา)', key: 'f',
      holes: [1, 1, 1, 1, 1, 0, 0, 0],
      breath: 'เป่าลมปกติ',
      leftSummary: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightSummary: 'ปิดเฉพาะนิ้วชี้ขวา (เปิดรู 5-6-7)',
      tip: '💡 เคล็ดลับ: ใช้นิ้วโป้งขวาช่วยประคองด้านใต้เลาขลุ่ยไม่ให้ขลุ่ยแกว่ง'
    },
    {
      id: 'ซ', char: 'ซ', isHigh: false, label: 'ซ (ซอล)', key: 'g',
      holes: [1, 1, 1, 1, 0, 0, 0, 0],
      breath: 'เป่าลมปกติ',
      leftSummary: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightSummary: 'เปิดทั้งหมด (ยกนิ้วมือขวาทุกนิ้ว)',
      tip: '💡 เคล็ดลับ: เป็นเสียงหลักของขลุ่ยเพียงออ เป่าง่ายและกังวานที่สุด'
    },
    {
      id: 'ล', char: 'ล', isHigh: false, label: 'ล (ลา)', key: 'h',
      holes: [1, 1, 1, 0, 0, 0, 0, 0],
      breath: 'เป่าลมปกติ',
      leftSummary: 'ปิดโป้งหลัง + ชี้ซ้าย + กลางซ้าย (เปิดนิ้วนางซ้าย)',
      rightSummary: 'เปิดทั้งหมด (ยกนิ้วมือขวาทุกนิ้ว)',
      tip: '💡 เคล็ดลับ: ระวังอย่าให้ขอบนิ้วนางซ้ายบังรูที่ 3'
    },
    {
      id: 'ท', char: 'ท', isHigh: false, label: 'ท (ที)', key: 'j',
      holes: [1, 1, 0, 0, 0, 0, 0, 0],
      breath: 'เป่าลมปกติ',
      leftSummary: 'ปิดโป้งหลัง + นิ้วชี้ซ้าย (เปิดกลางและนางซ้าย)',
      rightSummary: 'เปิดทั้งหมด (ยกนิ้วมือขวาทุกนิ้ว)',
      tip: '💡 เคล็ดลับ: ควบคุมลมให้นิ่ง เสียงทีจะคมชัดไม่แกว่ง'
    },
    {
      id: 'ดํ', char: 'ด', isHigh: true, label: 'ดํ (โดสูง)', key: 'k',
      holes: [1, 0, 0, 0, 0, 0, 0, 0],
      breath: 'เป่าลมแรงขึ้น',
      leftSummary: 'ปิดเฉพาะนิ้วโป้งซ้าย (รูค้ำหลัง) เปิดนิ้วหน้าทั้งหมด',
      rightSummary: 'เปิดทั้งหมด (ยกนิ้วมือขวาทุกนิ้ว)',
      tip: '💡 เคล็ดลับ: บีบช่องลมริมฝีปากให้เล็กลงและเป่าลมพุ่งขึ้นเล็กน้อย'
    },
    {
      id: 'รํ', char: 'ร', isHigh: true, label: 'รํ (เรสูง)', key: 'l',
      holes: [1, 1, 1, 1, 1, 1, 1, 0],
      breath: 'เป่าลมแรงขึ้น',
      leftSummary: 'ปิดครบทุกนิ้ว (โป้งหลัง + ชี้ + กลาง + นาง)',
      rightSummary: 'ปิดนิ้วชี้ กลาง นาง (เปิดรู 7) + เร่งลมขึ้นคู่แปด',
      tip: '💡 เคล็ดลับ: จับนิ้วเหมือนเสียง "เรต่ำ" แต่เป่าลมแรงขึ้นเพื่อขึ้นเสียงสูง'
    },
    {
      id: 'มํ', char: 'ม', isHigh: true, label: 'มํ (มีสูง)', key: ';',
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

  // สร้างปุ่มแป้นโน้ต 2x5
  const noteKeysGrid = document.getElementById('noteKeysGrid');
  khluiNotes.forEach(note => {
    const btn = document.createElement('button');
    btn.className = `pad-btn ${note.isHigh ? 'is-high' : ''}`;
    btn.dataset.noteId = note.id;
    btn.title = `${note.label} [คีย์ ${note.key.toUpperCase()}]`;
    btn.innerHTML = `<span class="pad-char">${note.char}</span>`;

    const startPlay = (e) => {
      e.preventDefault();
      selectAndShowNote(note, true);
      khluiAudio.playNoteId(note.id, note.isHigh);
    };

    const stopPlay = () => {
      document.getElementById('airStream').className = 'mouth-slot';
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
      selectAndShowNote(found, true);
      khluiAudio.playNoteId(found.id, found.isHigh);
    }
  });

  window.addEventListener('keyup', (e) => {
    const found = khluiNotes.find(n => n.key === e.key.toLowerCase());
    if (found) {
      document.getElementById('airStream').className = 'mouth-slot';
      khluiAudio.stop();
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
      khluiAudio.playNoteId(note.id, note.isHigh);
      setTimeout(() => {
        khluiAudio.stop();
        document.getElementById('airStream').className = 'mouth-slot';
      }, 520);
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
              khluiAudio.stop();
              document.getElementById('airStream').className = 'mouth-slot';
              return;
            }

            const item = timelineBeats[startIdx + step];
            if (item) {
              item.measureEl.classList.add('active-measure');
              item.charEl.classList.add('active-beat');
              if (item.note) {
                selectAndShowNote(item.note, true);
                khluiAudio.playNoteId(item.note.id, item.note.isHigh);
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
  // 5. ระบบเล่นอัตโนมัติ (Auto-Play)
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
        khluiAudio.playNoteId(b.note.id, b.note.isHigh);
      } else {
        const measureIdx = Math.floor(beatPointer / 4);
        const isFullRest = timelineBeats
          .slice(measureIdx * 4, measureIdx * 4 + 4)
          .every(item => item.isRest);

        if (isFullRest) {
          khluiAudio.stop();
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
