// ============================================================================
// REALISTIC THAI KHLUI PIANG OR — PHYSICAL & HARMONIC AUDIO ENGINE
// ============================================================================
class RealisticKhluiEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.reverbNode = null;
    this.activeVoice = null;
    this.noiseBuffer = null;

    // ย่านความถี่เสียงขลุ่ยเพียงออมาตรฐานไทย (คีย์ C / Bb ไทย)
    this.noteFrequencies = {
      'โดต่ำ': 261.63, // C4 (ปิดหมด)
      'เร':    293.66, // D4
      'มี':    329.63, // E4
      'ฟา':    349.23, // F4
      'ซอล':   392.00, // G4
      'ลา':    440.00, // A4
      'ที':    493.88, // B4
      'โดสูง': 523.25, // C5
      'เรสูง': 587.33  // D5
    };
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      // Master Output & Warmth Filter
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.75;

      // สร้าง Impulse Response จำลองเสียงกังวานไม้ไผ่ธรรมชาติ
      this.reverbNode = this.createBambooReverb(1.35, 2.8);
      const dryGain = this.ctx.createGain();
      const wetGain = this.ctx.createGain();
      dryGain.gain.value = 0.82;
      wetGain.gain.value = 0.24;

      this.masterGain.connect(dryGain);
      this.masterGain.connect(this.reverbNode);
      this.reverbNode.connect(wetGain);

      dryGain.connect(this.ctx.destination);
      wetGain.connect(this.ctx.destination);

      // สร้าง Noise Buffer สำหรับเสียงลมเป่า
      this.noiseBuffer = this.createBreathNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  createBreathNoiseBuffer() {
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;
    // Pink-ish noise เพื่อให้เสียงลมนุ่มไม่แหลมบาดหู
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.8;
    }
    return buffer;
  }

  createBambooReverb(duration, decay) {
    const length = this.ctx.sampleRate * duration;
    const impulse = this.ctx.createBuffer(2, length, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const channelData = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    const convolver = this.ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  /**
   * เป่าโน้ตขลุ่ย (รองรับการเชื่อมเสียง Legato/Slide เหมือนการพรมนิ้วจริง)
   * @param {string|number} noteOrFreq - ชื่อโน้ตภาษาไทย (เช่น 'ซอล') หรือความถี่ Hz
   */
  playNote(noteOrFreq) {
    this.init();
    const freq = typeof noteOrFreq === 'number'
      ? noteOrFreq
      : (this.noteFrequencies[noteOrFreq] || 392.00);

    const now = this.ctx.currentTime;

    // หากกำลังเป่าค้างอยู่ ให้เลื่อนเสียง (Portamento / พรมนิ้ว) อย่างนุ่มนวลแทนการตัดเสียง
    if (this.activeVoice) {
      const v = this.activeVoice;
      v.osc1.frequency.setTargetAtTime(freq, now, 0.022);
      v.osc2.frequency.setTargetAtTime(freq * 2, now, 0.022);
      v.osc3.frequency.setTargetAtTime(freq * 3, now, 0.022);
      v.breathFilter.frequency.setTargetAtTime(freq * 1.8, now, 0.03);
      v.bodyFilter.frequency.setTargetAtTime(freq * 3.4, now, 0.03);

      // เติมเสียงลมกระทบขอบรูขลุ่ยเบาๆ ตอนเปลี่ยนนิ้ว
      v.breathGain.gain.cancelScheduledValues(now);
      v.breathGain.gain.setValueAtTime(0.065, now);
      v.breathGain.gain.exponentialRampToValueAtTime(0.018, now + 0.12);
      return;
    }

    // 1. สร้างตัวกำเนิดเสียงหลัก + ฮาร์มอนิกไม้ไผ่ (Fundamental + 2nd + 3rd)
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const osc3 = this.ctx.createOscillator();

    osc1.type = 'sine';
    osc2.type = 'triangle'; // ให้เนื้อเสียงอุ่นแบบท่อไม้
    osc3.type = 'sine';

    // เริ่มต่ำกว่าโน้ตจริงเล็กน้อยแล้วดีดขึ้น (Chiff / Attack Pitch Scoop) เหมือนลมเป่าแรก
    osc1.frequency.setValueAtTime(freq * 0.985, now);
    osc1.frequency.exponentialRampToValueAtTime(freq, now + 0.045);

    osc2.frequency.setValueAtTime(freq * 2 * 0.985, now);
    osc2.frequency.exponentialRampToValueAtTime(freq * 2, now + 0.045);

    osc3.frequency.setValueAtTime(freq * 3, now);

    // 2. สร้าง Vibrato (ลูกเอื้อนสั่นเครือท้ายเสียง)
    const vibratoOsc = this.ctx.createOscillator();
    const vibratoGain = this.ctx.createGain();
    vibratoOsc.frequency.value = 5.2; // 5.2 Hz จังหวะเอื้อนธรรมชาติ
    vibratoGain.gain.setValueAtTime(0, now);
    vibratoGain.gain.linearRampToValueAtTime(0, now + 0.25); // หน่วง 0.25 วิ ก่อนเริ่มเอื้อน
    vibratoGain.gain.linearRampToValueAtTime(freq * 0.012, now + 0.65);

    vibratoOsc.connect(vibratoGain);
    vibratoGain.connect(osc1.frequency);
    vibratoGain.connect(osc2.frequency);

    // 3. สัดส่วนความดังของแต่ละฮาร์มอนิก
    const gain1 = this.ctx.createGain();
    const gain2 = this.ctx.createGain();
    const gain3 = this.ctx.createGain();
    gain1.gain.value = 0.68;
    gain2.gain.value = 0.22;
    gain3.gain.value = 0.06;

    // 4. สร้างเสียงลมเป่า (Air Breath Noise)
    const breathSource = this.ctx.createBufferSource();
    breathSource.buffer = this.noiseBuffer;
    breathSource.loop = true;

    const breathFilter = this.ctx.createBiquadFilter();
    breathFilter.type = 'bandpass';
    breathFilter.frequency.value = freq * 1.8;
    breathFilter.Q.value = 2.2;

    const breathGain = this.ctx.createGain();
    // ลมพุ่งชัดช่วง 0.08 วินาทีแรก (Tonguing / Chiff) แล้วเบาลงเป็นเสียงลมประคองโน้ต
    breathGain.gain.setValueAtTime(0.001, now);
    breathGain.gain.linearRampToValueAtTime(0.11, now + 0.025);
    breathGain.gain.exponentialRampToValueAtTime(0.018, now + 0.16);

    // 5. ตัวกรองเสียงอุ่นของเนื้อไม้ไผ่ (Bamboo Body Lowpass Filter)
    const bodyFilter = this.ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.value = freq * 3.4;
    bodyFilter.Q.value = 1.1;

    // 6. Envelope หลักของเสียงขลุ่ย (ADSR)
    const voiceEnv = this.ctx.createGain();
    voiceEnv.gain.setValueAtTime(0.0001, now);
    voiceEnv.gain.linearRampToValueAtTime(0.85, now + 0.065); // Attack นุ่มนวล
    voiceEnv.gain.exponentialRampToValueAtTime(0.72, now + 0.25); // Sustain

    // เชื่อมวงจรทั้งหมด
    osc1.connect(gain1);
    osc2.connect(gain2);
    osc3.connect(gain3);

    gain1.connect(bodyFilter);
    gain2.connect(bodyFilter);
    gain3.connect(bodyFilter);

    breathSource.connect(breathFilter);
    breathFilter.connect(breathGain);
    breathGain.connect(bodyFilter);

    bodyFilter.connect(voiceEnv);
    voiceEnv.connect(this.masterGain);

    // เริ่มทำงาน
    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    vibratoOsc.start(now);
    breathSource.start(now);

    this.activeVoice = {
      osc1, osc2, osc3,
      vibratoOsc, breathSource,
      breathFilter, breathGain,
      bodyFilter, voiceEnv
    };
  }

  /**
   * หยุดเป่า (ค่อยๆ ผ่อนลมหายใจออก ไม่ตัดเสียงดังกึก)
   */
  stopNote() {
    if (!this.activeVoice || !this.ctx) return;
    const now = this.ctx.currentTime;
    const v = this.activeVoice;
    this.activeVoice = null;

    v.voiceEnv.gain.cancelScheduledValues(now);
    v.voiceEnv.gain.setValueAtTime(v.voiceEnv.gain.value, now);
    v.voiceEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    setTimeout(() => {
      try {
        v.osc1.stop();
        v.osc2.stop();
        v.osc3.stop();
        v.vibratoOsc.stop();
        v.breathSource.stop();
      } catch (e) {}
    }, 160);
  }
}

// สร้าง Instance พร้อมใช้งานทันทีในหน้าเว็บ Khlui-thai
const khluiAudio = new RealisticKhluiEngine();
