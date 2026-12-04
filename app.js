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
  // 2. เอนจินเสียงขลุ่ยเพียงออสมจริง (อ้างอิงสเกล 7 เสียงเท่าไทย + Sample เครื่องเป่าไม้)
  //    Reference:
  //    - Thai 7-Tone Equidistant Tuning System: f_n = f_0 * 2^(n/7), C4 = 261.63 Hz
  //    - Woodwind Sample Buffer: University of Iowa Electronic Music Studios / FreePats Archive
  // ==========================================================================
  class AuthenticThaiKhluiEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.activeVoice = null;
      this.noiseBuffer = null;
      this.fluteSampleBuffer = null;
      this.sampleBaseFreq = 261.63; // C4
      this.volume = 1.0;

      // สเกลเสียงขลุ่ยเพียงออระบบ 7 เสียงเท่าดนตรีไทยแท้ (1 คู่แปดแบ่ง 7 ขั้นเท่ากัน = 171.43 cents/ขั้น)
      const C4 = 261.63;
      this.thaiScaleFreqs = {
        'ด':  C4 * Math.pow(2, 0 / 7), // 261.63 Hz
        'ร':  C4 * Math.pow(2, 1 / 7), // 288.86 Hz
        'ม':  C4 * Math.pow(2, 2 / 7), // 318.92 Hz
        'ฟ':  C4 * Math.pow(2, 3 / 7), // 352.10 Hz
        'ซ':  C4 * Math.pow(2, 4 / 7), // 388.74 Hz
        'ล':  C4 * Math.pow(2, 5 / 7), // 429.19 Hz
        'ท':  C4 * Math.pow(2, 6 / 7), // 473.85 Hz
        'ดํ': C4 * Math.pow(2, 7 / 7), // 523.25 Hz (คู่แปด)
        'รํ': C4 * Math.pow(2, 8 / 7), // 577.71 Hz
        'มํ': C4 * Math.pow(2, 9 / 7)  // 637.83 Hz
      };
    }

    async init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;

        // จำลองความกังวานของห้องและท่อไม้ไผ่
        const reverb = this.createBambooReverb(1.4, 2.7);
        const dryGain = this.ctx.createGain();
        const wetGain = this.ctx.createGain();
        dryGain.gain.value = 0.86;
        wetGain.gain.value = 0.24;

        this.masterGain.connect(dryGain);
        this.masterGain.connect(reverb);
        reverb.connect(wetGain);

        dryGain.connect(this.ctx.destination);
        wetGain.connect(this.ctx.destination);

        this.noiseBuffer = this.createBreathNoiseBuffer();
        this.loadReferenceFluteSample();
      }
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
    }

    // โหลดไฟล์เสียงตัวอย่างเครื่องเป่าไม้จริง (FreePats / FluidR3 Woodwind Sample)
    async loadReferenceFluteSample() {
      const sampleUrls = [
        'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/pan_flute-mp3/C4.mp3',
        'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/flute-mp3/C4.mp3'
      ];

      for (const url of sampleUrls) {
        try {
          const resp = await fetch(url);
          if (!resp.ok) continue;
          const arrayBuf = await resp.arrayBuffer();
          this.fluteSampleBuffer = await this.ctx.decodeAudioData(arrayBuf);
          const badge = document.getElementById('audioSourceStatus');
          if (badge) {
            badge.textContent = '🎋 Thai 7-Tone • Real Woodwind Sample Loaded';
          }
          break;
        } catch (err) {
          // หากออฟไลน์ จะใช้เอนจิน Formant Bamboo Synthesis ทำงานแทนทันที
        }
      }
    }

    setVolume(percent) {
      this.volume = Math.max(0, Math.min(1.5, percent / 100));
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
        data[i] = (lastOut + 0.035 * white) / 1.035;
        lastOut = data[i];
        data[i] *= 2.5;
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

    playNoteId(noteId, isHighOctave = false) {
      this.init();
      const freq = this.thaiScaleFreqs[noteId] || 388.74;
      const now = this.ctx.currentTime;
      const breathLevel = isHighOctave ? 0.022 : 0.013;

      // หากกำลังเป่าค้างอยู่ ให้เลื่อนระดับเสียงแบบ Legato (พรมนิ้วเชื่อมเสียง)
      if (this.activeVoice) {
        const v = this.activeVoice;
        if (v.sampleSrc) {
          v.sampleSrc.playbackRate.setTargetAtTime(freq / this.sampleBaseFreq, now, 0.02);
        }
        v.osc1.frequency.setTargetAtTime(freq, now, 0.02);
        v.osc2.frequency.setTargetAtTime(freq * 2, now, 0.02);
        v.osc3.frequency.setTargetAtTime(freq * 3, now, 0.02);
        v.formantFilter.frequency.setTargetAtTime(freq * 2.2, now, 0.03);
        v.bodyFilter.frequency.setTargetAtTime(freq * 3.2, now, 0.03);

        v.breathGain.gain.cancelScheduledValues(now);
        v.breathGain.gain.setValueAtTime(isHighOctave ? 0.075 : 0.048, now);
        v.breathGain.gain.exponentialRampToValueAtTime(breathLevel, now + 0.11);
        return;
      }

      // 1. แหล่งเสียงที่ 1: ตัวอย่างเสียงเครื่องเป่าไม้จริง (Real Woodwind Sample)
      let sampleSrc = null;
      const sampleGain = this.ctx.createGain();
      if (this.fluteSampleBuffer) {
        sampleSrc = this.ctx.createBufferSource();
        sampleSrc.buffer = this.fluteSampleBuffer;
        sampleSrc.loop = true;
        sampleSrc.loopStart = 0.25;
        sampleSrc.loopEnd = Math.max(0.5, this.fluteSampleBuffer.duration - 0.25);
        sampleSrc.playbackRate.value = freq / this.sampleBaseFreq;
        sampleGain.gain.value = 0.65;
        sampleSrc.connect(sampleGain);
      }

      // 2. แหล่งเสียงที่ 2: Formant Bamboo Bore Modeling (เสริมความอุ่นและฮาร์มอนิกของท่อไม้ไผ่)
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const osc3 = this.ctx.createOscillator();

      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc3.type = 'sine';

      osc1.frequency.setValueAtTime(freq * 0.988, now);
      osc1.frequency.exponentialRampToValueAtTime(freq, now + 0.04);
      osc2.frequency.setValueAtTime(freq * 2 * 0.988, now);
      osc2.frequency.exponentialRampToValueAtTime(freq * 2, now + 0.04);
      osc3.frequency.setValueAtTime(freq * 3, now);

      // Vibrato ลูกเอื้อนธรรมชาติของขลุ่ยไทย
      const vibratoOsc = this.ctx.createOscillator();
      const vibratoGain = this.ctx.createGain();
      vibratoOsc.frequency.value = 5.1;
      vibratoGain.gain.setValueAtTime(0, now);
      vibratoGain.gain.linearRampToValueAtTime(0, now + 0.24);
      vibratoGain.gain.linearRampToValueAtTime(freq * 0.011, now + 0.62);

      vibratoOsc.connect(vibratoGain);
      vibratoGain.connect(osc1.frequency);
      vibratoGain.connect(osc2.frequency);

      const g1 = this.ctx.createGain();
      const g2 = this.ctx.createGain();
      const g3 = this.ctx.createGain();
      const synthScale = this.fluteSampleBuffer ? 0.42 : 0.78;
      g1.gain.value = 0.72 * synthScale;
      g2.gain.value = (isHighOctave ? 0.25 : 0.19) * synthScale;
      g3.gain.value = 0.05 * synthScale;

      // 3. แหล่งเสียงที่ 3: เสียงลมผ่านดากขลุ่ย (Air Jet Breath)
      const breathSrc = this.ctx.createBufferSource();
      breathSrc.buffer = this.noiseBuffer;
      breathSrc.loop = true;

      const formantFilter = this.ctx.createBiquadFilter();
      formantFilter.type = 'bandpass';
      formantFilter.frequency.value = freq * 2.1;
      formantFilter.Q.value = 2.4;

      const breathGain = this.ctx.createGain();
      breathGain.gain.setValueAtTime(0.001, now);
      breathGain.gain.linearRampToValueAtTime(isHighOctave ? 0.12 : 0.085, now + 0.025);
      breathGain.gain.exponentialRampToValueAtTime(breathLevel, now + 0.15);

      const bodyFilter = this.ctx.createBiquadFilter();
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.value = freq * 3.2;
      bodyFilter.Q.value = 1.05;

      const voiceEnv = this.ctx.createGain();
      voiceEnv.gain.setValueAtTime(0.0001, now);
      voiceEnv.gain.linearRampToValueAtTime(0.88, now + 0.055);
      voiceEnv.gain.exponentialRampToValueAtTime(0.76, now + 0.22);

      if (sampleSrc) sampleGain.connect(bodyFilter);
      osc1.connect(g1); osc2.connect(g2); osc3.connect(g3);
      g1.connect(bodyFilter); g2.connect(bodyFilter); g3.connect(bodyFilter);

      breathSrc.connect(formantFilter);
      formantFilter.connect(breathGain);
      breathGain.connect(bodyFilter);

      bodyFilter.connect(voiceEnv);
      voiceEnv.connect(this.masterGain);

      if (sampleSrc) sampleSrc.start(now);
      osc1.start(now); osc2.start(now); osc3.start(now);
      vibratoOsc.start(now); breathSrc.start(now);

      this.activeVoice = {
        sampleSrc, osc1, osc2, osc3, vibratoOsc, breathSrc,
        formantFilter, breathGain, bodyFilter, voiceEnv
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
          if (v.sampleSrc) v.sampleSrc.stop();
          v.osc1.stop(); v.osc2.stop(); v.osc3.stop();
          v.vibratoOsc.stop(); v.breathSrc.stop();
        } catch (e) {}
      }, 160);
    }
  }

  const khluiAudio = new AuthenticThaiKhluiEngine();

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

  // สร้างตารางนิ้วจับย่อในลิ้นชักด้านล่างโน้ตเพลง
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
      }, 480);
    });

    fingeringTableBody.appendChild(tr);
  });

  // ==========================================================================
  // 4. โน้ตเพลงเขมรพายเรือ ท่อน 1 และ ท่อน 2 (ซิงก์กับรูขลุ่ยฝั่งซ้ายทันที)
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
