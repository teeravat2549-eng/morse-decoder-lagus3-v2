// ============================================================================
// SIGNAL & PORT GLOSSARY FOR LAGUS3 (D:\LAGUS3_Edit — Pure Moore FSM)
// Covers 100% of every Port (50), every Net (67), all 11 Project Pins,
// and all 16 Unconnected Output Pins across 55 Symbols in LAGUS3.bdf.
// ============================================================================
(function () {
  const STATE_MEANINGS = {
    '0': 'S0 (000) — IDLE ว่างรอรับรหัสใหม่',
    '1': 'S1 (001) — รับ "—" แล้ว (1 ตัว)',
    '2': 'S2 (010) — รับ "— •" แล้ว (พร้อมเป็น N เมื่อเจอ END)',
    '3': 'S3 (011) — รับ "— • —" แล้ว (กำลังเดินเส้นทาง C)',
    '4': 'S4 (100) — รับ "— • — •" แล้ว (พร้อมเป็น C เมื่อเจอ END)',
    '5': 'S5 (101) — TRAP กับดักรหัสผิด/ยาวเกิน (รอ END กลับ S0)',
    '6': 'S6 (110) — LATCH_N ล็อกผลตัวอักษร N (ต่อตรงออก LED_N)',
    '7': 'S7 (111) — LATCH_C ล็อกผลตัวอักษร C (ต่อตรงออก LED_C)'
  };

  // ==========================================================================
  // 1. PORT EXPLANATIONS (Context-aware by chipType)
  // ==========================================================================
  function explainPort(port, chipType) {
    const p = String(port || '');
    const t = String(chipType || '');

    if (t === '74161') {
      const map161 = {
        CLK:  { short: 'Clock นับจังหวะ', desc: 'ขารับสัญญาณนาฬิกาหลัก — นับเพิ่มทีละ 1 ที่ขอบขาขึ้น (Rising Edge)' },
        CLRN: { short: 'ล้างตัวนับ (0=ล้าง)', desc: 'Clear Active-LOW — เมื่อเป็น 0 จะล้างค่าตัวนับกลับเป็น 0000 ทันที (Async)' },
        LDN:  { short: 'โหลดค่าตั้งต้น (ต่อ VCC)', desc: 'Parallel Load Active-LOW — ต่อ LOGIC_HIGH (1) ตลอดเพราะให้นับจาก 0 ไม่ใช้โหลดค่า' },
        ENP:  { short: 'อนุญาตให้นับ (Parallel)', desc: 'Enable Parallel — ต้องเป็น 1 คู่กับ ENT ตัวนับจึงเดินต่อ (พอเป็น 0 จะหยุดนับค้างค่าไว้)' },
        ENT:  { short: 'อนุญาตให้นับ (Trickle)', desc: 'Enable Trickle — ต่อคู่กับ ENP เพื่อล็อกตัวนับให้หยุดเองเมื่อนับครบเป้า' },
        A:    { short: 'อินพุตโหลดบิต 0 (GND)', desc: 'ขาตั้งค่าโหลดบิต 0 (ไม่ใช้งาน ต่อลง TIMING_GND=0 ไม่ปล่อยลอย)' },
        B:    { short: 'อินพุตโหลดบิต 1 (GND)', desc: 'ขาตั้งค่าโหลดบิต 1 (ไม่ใช้งาน ต่อลง TIMING_GND=0 ไม่ปล่อยลอย)' },
        C:    { short: 'อินพุตโหลดบิต 2 (GND)', desc: 'ขาตั้งค่าโหลดบิต 2 (ไม่ใช้งาน ต่อลง TIMING_GND=0 ไม่ปล่อยลอย)' },
        D:    { short: 'อินพุตโหลดบิต 3 (GND)', desc: 'ขาตั้งค่าโหลดบิต 3 (ไม่ใช้งาน ต่อลง TIMING_GND=0 ไม่ปล่อยลอย)' },
        QA:   { short: 'บิตนับค่า 1 (2⁰)', desc: 'เอาต์พุตบิตที่ 0 ของตัวนับ (น้ำหนัก 1 รอบ Clock — เว้นว่างไม่ได้ใช้)' },
        QB:   { short: 'บิตนับค่า 2 (2¹)', desc: 'เอาต์พุตบิตที่ 1 ของตัวนับ (น้ำหนัก 2 รอบ Clock — เว้นว่างไม่ได้ใช้)' },
        QC:   { short: 'บิตนับค่า 4 (2²=DASH)', desc: 'เอาต์พุตบิตที่ 2 — เป็น 1 เมื่อนับครบ 4 รอบ Clock (ใช้ตัดสินขีดยาว DASH ใน PRESS_COUNT)' },
        QD:   { short: 'บิตนับค่า 8 (2³=PAUSE)', desc: 'เอาต์พุตบิตที่ 3 — เป็น 1 เมื่อนับครบ 8 รอบ Clock (ใช้ตัดสินช่วงว่างส่ง END ใน PAUSE_COUNT)' },
        RCO:  { short: 'ขาทดครบ 15 (Carry)', desc: 'Ripple Carry Output — เป็น 1 เมื่อนับถึง 15 (เว้นว่างไม่ได้ใช้ในวงจรนี้)' }
      };
      if (map161[p]) return map161[p];
    }

    if (t === '74138') {
      const map138 = {
        A:    { short: 'บิตเลือก LSB (Q0)', desc: 'ขารหัสเลือกบิตหลักหน่วย (2⁰) รับค่า Q0 จาก STATE_FF' },
        B:    { short: 'บิตเลือกกลาง (Q1)', desc: 'ขารหัสเลือกบิตหลักสอง (2¹) รับค่า Q1 จาก STATE_FF' },
        C:    { short: 'บิตเลือก MSB (Q2)', desc: 'ขารหัสเลือกบิตหลักสี่ (2²) รับค่า Q2 จาก STATE_FF' },
        G1:   { short: 'เปิดชิป Active-HIGH', desc: 'Enable Active-HIGH — ต้องต่อ LOGIC_HIGH (VCC=1) ตลอด ชิป 74138 จึงทำงาน' },
        G2AN: { short: 'เปิดชิป Active-LOW A', desc: 'Enable Active-LOW — ต้องต่อ STATE_GND (0) ตลอด ชิปจึงทำงาน' },
        G2BN: { short: 'เปิดชิป Active-LOW B', desc: 'Enable Active-LOW — ต้องต่อ STATE_GND (0) ตลอด ชิปจึงทำงาน' }
      };
      if (map138[p]) return map138[p];
      const my = p.match(/^Y([0-7])N$/);
      if (my) {
        return {
          short: `ออก S${my[1]} (Active-LOW)`,
          desc: `เอาต์พุตสถานะ ${STATE_MEANINGS[my[1]]} แบบ Active-LOW (เป็น 0 เมื่ออยู่ S${my[1]}, ช่องอื่นเป็น 1) ต่อเข้าเกต NOT (S${my[1]}_N) เพื่อสร้างสาย Active-HIGH S${my[1]}`
        };
      }
    }

    if (t === '7474') {
      const map74 = {
        '1CLK':  { short: 'Clock ฝั่ง 1', desc: 'ขานาฬิกาของ D-FF ฝั่งที่ 1 — เก็บค่า Morse_In รอบก่อนหน้า (MORSE_PREV) เพื่อจับจังหวะปล่อยปุ่ม' },
        '1D':    { short: 'ข้อมูลเข้า ฝั่ง 1', desc: 'ขา Data Input ฝั่งที่ 1 รับสัญญาณปุ่มกด Morse_In' },
        '1Q':    { short: 'เอาต์พุต 1Q (MORSE_PREV)', desc: 'เอาต์พุตฝั่งที่ 1 — เก็บค่า Morse_In ย้อนหลัง 1 รอบ Clock ใช้สร้าง PULSE และหน่วงการล้างตัวนับ PRESS_CLR_N' },
        '1QN':   { short: 'เอาต์พุต 1Q\' (เว้นว่าง)', desc: 'เอาต์พุตกลับขั้วฝั่งที่ 1 — ไม่ได้ใช้งานในวงจรนี้ (เว้นว่างไว้ปลอดภัย)' },
        '1PRN':  { short: 'Preset ฝั่ง 1 (ต่อ VCC)', desc: 'Preset Active-LOW ฝั่งที่ 1 — ต่อ LOGIC_HIGH (1) เพื่อปิดไม่ให้บังคับตั้งค่า' },
        '1CLRN': { short: 'Clear ฝั่ง 1 (ต่อ VCC)', desc: 'Clear Active-LOW ฝั่งที่ 1 — ต่อ LOGIC_HIGH (1) เพื่อไม่ให้ล้างค้าง' },
        '2CLK':  { short: 'Clock ฝั่ง 2 (ไม่ใช้→VCC)', desc: 'ฝั่งที่ 2 ไม่ได้ใช้งานในแบบ Pure Moore จึงผูก LOGIC_HIGH (VCC) ป้องกันขาลอยและสัญญาณรบกวน' },
        '2D':    { short: 'ข้อมูลเข้า ฝั่ง 2 (ไม่ใช้→VCC)', desc: 'ฝั่งที่ 2 ไม่ได้ใช้งานจึงผูก LOGIC_HIGH (VCC) ป้องกันขาลอยตามหลักปฏิบัติฮาร์ดแวร์' },
        '2PRN':  { short: 'Preset ฝั่ง 2 (ไม่ใช้→VCC)', desc: 'ฝั่งที่ 2 ไม่ได้ใช้งานจึงผูก LOGIC_HIGH (VCC) ป้องกันขาลอย' },
        '2CLRN': { short: 'Clear ฝั่ง 2 (ไม่ใช้→VCC)', desc: 'ฝั่งที่ 2 ไม่ได้ใช้งานจึงผูก LOGIC_HIGH (VCC) ป้องกันขาลอย' },
        '2Q':    { short: 'เอาต์พุต 2Q (เว้นว่าง)', desc: 'เอาต์พุตฝั่งที่ 2 — ไม่ได้ใช้งานในแบบ Pure Moore (เว้นว่างไว้ปลอดภัย)' },
        '2QN':   { short: 'เอาต์พุต 2Q\' (เว้นว่าง)', desc: 'เอาต์พุตกลับขั้วฝั่งที่ 2 — ไม่ได้ใช้งานในแบบ Pure Moore (เว้นว่างไว้ปลอดภัย)' }
      };
      if (map74[p]) return map74[p];
    }

    if (t === '74175') {
      const map175 = {
        CLK:  { short: 'Clock อัปเดตสถานะ', desc: 'ขานาฬิกาหลัก — โอนค่า Next State (D2..D0) ไปเป็น Present State (Q2..Q0) พร้อมกันที่ขอบขาขึ้น' },
        CLRN: { short: 'Reset สถานะ (0=กลับ S0)', desc: 'Master Clear Active-LOW — เมื่อ RST_N=0 จะล้าง Q2,Q1,Q0 เป็น 000 (S0) และดับ LED ทันที (Async)' },
        '1D': { short: 'Next State บิต 0 (D0)', desc: 'ขาเข้าสถานะถัดไปบิตหลักหน่วย (D0)' },
        '2D': { short: 'Next State บิต 1 (D1)', desc: 'ขาเข้าสถานะถัดไปบิตกลาง (D1)' },
        '3D': { short: 'Next State บิต 2 (D2)', desc: 'ขาเข้าสถานะถัดไปบิตหลักสี่ (D2)' },
        '4D': { short: 'ช่องสำรอง (ต่อ GND)', desc: 'ขาเข้าช่องที่ 4 ไม่ได้ใช้ — ต่อ STATE_GND (0) ป้องกันขาลอย' },
        '1Q': { short: 'State บิต 0 (Q0)', desc: 'เอาต์พุตสถานะปัจจุบันบิตหลักหน่วย (Q0)' },
        '2Q': { short: 'State บิต 1 (Q1)', desc: 'เอาต์พุตสถานะปัจจุบันบิตกลาง (Q1)' },
        '3Q': { short: 'State บิต 2 (Q2)', desc: 'เอาต์พุตสถานะปัจจุบันบิตหลักสี่ (Q2)' },
        '4Q': { short: 'ช่องสำรอง 4Q (เว้นว่าง)', desc: 'เอาต์พุตช่องที่ 4 ไม่ได้ใช้งานในวงจรนี้' },
        '1QN':{ short: 'กลับขั้ว Q0\' (เว้นว่าง)', desc: 'เอาต์พุตกลับขั้วของ Q0 (ไม่ได้ใช้งานในผังนี้)' },
        '2QN':{ short: 'กลับขั้ว Q1\' (เว้นว่าง)', desc: 'เอาต์พุตกลับขั้วของ Q1 (ไม่ได้ใช้งาน)' },
        '3QN':{ short: 'กลับขั้ว Q2\' (เว้นว่าง)', desc: 'เอาต์พุตกลับขั้วของ Q2 (ไม่ได้ใช้งาน)' },
        '4QN':{ short: 'กลับขั้ว 4Q\' (เว้นว่าง)', desc: 'เอาต์พุตกลับขั้วช่องที่ 4 (ไม่ได้ใช้งาน)' }
      };
      if (map175[p]) return map175[p];
    }

    if (p === '1') {
      return t === 'VCC'
        ? { short: 'จ่ายไฟ +5V (Logic 1)', desc: 'ขาจ่ายระดับลอจิก 1 (HIGH / +5V)' }
        : { short: 'จ่ายกราวด์ 0V (Logic 0)', desc: 'ขาจ่ายระดับลอจิก 0 (LOW / GND)' };
    }
    if (p === 'IN')  return { short: 'อินพุตเข้าเกต', desc: 'ขารับสัญญาณเข้าของเกต NOT (กลับค่า 0↔1)' };
    if (p === 'OUT') return { short: 'เอาต์พุตออกเกต', desc: `ขาส่งผลลัพธ์ออกจากเกต ${t || 'ลอจิก'}` };
    const mi = p.match(/^IN([1-4])$/);
    if (mi) {
      return { short: `อินพุตช่องที่ ${mi[1]}`, desc: `ขารับสัญญาณเข้าช่องที่ ${mi[1]} ของเกต ${t || 'ลอจิก'}` };
    }
    return { short: `ขา ${p}`, desc: `ขาเชื่อมต่อ ${p} ของชิ้นส่วน ${t}` };
  }

  // ==========================================================================
  // 2. NAMED SIGNAL NET DICTIONARY (LAGUS3 — Pure Moore)
  // ==========================================================================
  const NAMED_NETS = {
    CLK: {
      full: 'System Clock (สัญญาณนาฬิกาหลัก)',
      desc: 'สัญญาณนาฬิกาจังหวะหลักของทั้งระบบ (จำลอง 100 ns/รอบ, บอร์ดจริง 4 Hz จากขา PA8 ของ STM32F103C8T6) ต่อเข้า RX_FF.1CLK, PRESS_COUNT.CLK, PAUSE_COUNT.CLK และ STATE_FF.CLK'
    },
    RST_N: {
      full: 'Master Reset Active-LOW (ปุ่มรีเซ็ตระบบ)',
      desc: 'สัญญาณรีเซ็ตแบบ Active-LOW ต่อเข้าขา CLRN ของ STATE_FF (74175) — เมื่อเป็น 0 จะล้างสถานะกลับ S0 (000) และดับ LED_N/LED_C ทันที (Async); ปกติใช้งานค้างที่ 1'
    },
    Morse_In: {
      full: 'Morse Key Input (ปุ่มกดคันเคาะมอร์ส)',
      desc: 'อินพุตหลักจากปุ่มกดผู้ใช้ — 1 = กำลังกดปุ่มค้างลง, 0 = ปล่อยปุ่มว่าง (ต้องผ่าน Debounce บนบอร์ดจริง)'
    },
    NOT_MORSE: {
      full: 'Inverted Morse_In (ค่าตรงข้ามปุ่มกด — MORSE_NOT.OUT)',
      desc: 'ค่ากลับขั้วของ Morse_In (1 = ปล่อยปุ่มว่าง, 0 = กำลังกดปุ่ม) ใช้จับขอบปล่อยปุ่มสร้าง PULSE และปล่อยขา CLRN ให้ตัวนับช่วงว่าง PAUSE_COUNT เริ่มนับหา END'
    },
    MORSE_PREV: {
      full: 'Morse Previous (ค่าปุ่มกดรอบก่อนหน้า — RX_FF.1Q)',
      desc: 'ค่า Morse_In ย้อนหลัง 1 รอบ Clock จากขา 1Q ของ RX_FF ใช้เทียบกับ NOT_MORSE เพื่อสร้าง PULSE ตอนปล่อยปุ่ม และหน่วงการล้างตัวนับกดปุ่ม (PRESS_CLR_N)'
    },
    PRESS_CLR_N: {
      full: 'Delayed Press Counter Clear Active-LOW (Morse_In + MORSE_PREV)',
      desc: 'สายล้างตัวนับความกว้างปุ่ม PRESS_COUNT ที่คงค่าเป็น 1 ต่อไปจนถึงขอบขาขึ้น Clock ถัดไปหลังปล่อยปุ่ม (เมื่อ MORSE_PREV ลงเป็น 0 จึงล้างเป็น 0) เพื่อให้ค่า DASH (QC) นิ่งทันจังหวะ PULSE อ่าน'
    },
    PULSE: {
      full: 'Release Pulse (พัลส์จังหวะปล่อยปุ่มถึงขอบ Clock ถัดไป)',
      desc: 'พัลส์ตอนปล่อยปุ่ม (= MORSE_PREV · NOT_MORSE) ที่ขึ้นทันทีเมื่อปล่อยแล้วลงที่ขอบขาขึ้น Clock ถัดไป (เช่น 3,100 → 3,150 ns ใน VCD) เพื่อให้ FSM รับ DOT/DASH เพียงขอบ Clock เดียวไม่เบิ้ล (ถ้าแตะสั้นระหว่างขอบ Clock จะไม่เกิด PULSE)'
    },
    DASH: {
      full: 'Dash Threshold Flag (PRESS_COUNT.QC = 4 รอบ Clock)',
      desc: 'เอาต์พุตจากขา QC ของตัวนับกดปุ่ม 74161 — เป็น 1 เมื่อกดปุ่มค้างครบ ≥4 รอบ Clock (ตีความเป็นขีดยาว DASH "—")'
    },
    NOT_QC: {
      full: 'Inverted QC (QC = 0 เมื่อกด 0–3 ขอบ ต้องมี PULSE ด้วยจึงเป็น DOT)',
      desc: 'ค่ากลับขั้วของ DASH (1 = กดสั้นกว่า 4 รอบ คือ DOT "•") ใช้ส่งเข้า DOT_PULSE และป้อนกลับขา ENP/ENT ของ PRESS_COUNT เพื่อหยุดนับเมื่อครบ 4 ไม่ให้ล้น'
    },
    PAUSE: {
      full: 'Pause / End-of-Character Flag (PAUSE_COUNT.QD = 8 รอบ Clock)',
      desc: 'เอาต์พุตจากขา QD ของตัวนับช่วงว่าง PAUSE_COUNT — เป็น 1 เมื่อปล่อยปุ่มว่างครบ ≥8 รอบ Clock เพื่อส่งรหัสจบตัวอักษร END (11)'
    },
    NOT_QD: {
      full: 'Inverted QD (หยุดนับช่วงว่างเมื่อครบ 8 — PAUSE_NOT.OUT)',
      desc: 'ค่ากลับขั้วของ PAUSE ป้อนกลับขา ENP/ENT ของ PAUSE_COUNT เพื่อล็อกให้หยุดนับค้างค่า END (11) ไว้ไม่ให้นับวนกลับ 0'
    },
    DASH_VALID: {
      full: 'Valid Dash Event (PULSE · DASH)',
      desc: 'พัลส์ยืนยันว่าปล่อยปุ่มแล้วได้ขีดยาว DASH (=1 ช่วงจังหวะปล่อยปุ่มหลังกด ≥4 รอบ) ส่งเข้า CODE_X1 เพื่อสร้างบิต X1 (รหัส 10)'
    },
    DOT_VALID: {
      full: 'Valid Dot Event (PULSE · NOT_QC)',
      desc: 'พัลส์ยืนยันว่าปล่อยปุ่มแล้วได้จุดสั้น DOT (=1 ช่วงจังหวะปล่อยปุ่มหลังกด 1–3 ขอบ) ส่งเข้า CODE_X0 เพื่อสร้างบิต X0 (รหัส 01)'
    },
    X1: {
      full: 'Encoded Input Bit 1 (MSB = DASH_VALID + PAUSE)',
      desc: 'บิตบนของรหัสอินพุต 2 บิตที่ Stage 1 ส่งเข้า Core FSM: 00=WAIT, 01=DOT, 10=DASH, 11=END'
    },
    X0: {
      full: 'Encoded Input Bit 0 (LSB = DOT_VALID + PAUSE)',
      desc: 'บิตล่างของรหัสอินพุต 2 บิตที่ Stage 1 ส่งเข้า Core FSM: 00=WAIT, 01=DOT, 10=DASH, 11=END'
    },
    NOT_X1: {
      full: 'Inverted X1 (X1\' — X1_NOT.OUT)',
      desc: 'ค่ากลับขั้วของบิต X1 ใช้ถอดรหัสสร้างสายควบคุม IN_00 และ IN_01'
    },
    NOT_X0: {
      full: 'Inverted X0 (X0\' — X0_NOT.OUT)',
      desc: 'ค่ากลับขั้วของบิต X0 ใช้ถอดรหัสสร้างสายควบคุม IN_00 และ IN_10'
    },
    IN_00: {
      full: 'Input Decode 00 — WAIT (รอ/ไม่มีเหตุการณ์)',
      desc: 'เป็น 1 เมื่อ X1X0 = 00 (ยังไม่ได้ปล่อยปุ่มและยังไม่ครบช่วงว่าง) สั่งให้ FSM คงอยู่สถานะเดิม'
    },
    IN_01: {
      full: 'Input Decode 01 — DOT (จุดสั้น •)',
      desc: 'เป็น 1 เมื่อ X1X0 = 01 (เพิ่งปล่อยปุ่มหลังกดสั้น 1–3 ขอบ) สั่งให้ FSM เดินตามเส้นทาง DOT (หากค้างอยู่ S6/S7 จะดับไฟและย้ายไป S5 ที่ขอบ Clock)'
    },
    IN_10: {
      full: 'Input Decode 10 — DASH (ขีดยาว —)',
      desc: 'เป็น 1 เมื่อ X1X0 = 10 (เพิ่งปล่อยปุ่มหลังกดยาว ≥4 รอบ) ส่งตรงเข้า D0_OR.IN3 และแยกไป D1_10N.IN2 กับ D2_10N.IN2 (หากค้างอยู่ S6/S7 จะดับไฟและย้ายไป S1 ที่ขอบ Clock)'
    },
    IN_11: {
      full: 'Input Decode 11 — END (จบตัวอักษร >2s)',
      desc: 'เป็น 1 เมื่อ X1X0 = 11 (ปล่อยปุ่มว่างครบ 8 รอบ) สั่งให้ FSM ตัดสินผลติดไฟ (S2→S6, S4→S7) หรือรีเซ็ตกลับ S0'
    },
    Q0: { full: 'Present State Bit 0 (LSB — STATE_FF.1Q)', desc: 'บิตสถานะปัจจุบันหลักหน่วย (2⁰) ร่วมกับ Q2, Q1 แทนสถานะ S0 (000) ถึง S7 (111) ป้อนเข้า STATE_DECODER.A' },
    Q1: { full: 'Present State Bit 1 (STATE_FF.2Q)', desc: 'บิตสถานะปัจจุบันหลักสอง (2¹) ป้อนเข้า STATE_DECODER.B' },
    Q2: { full: 'Present State Bit 2 (MSB — STATE_FF.3Q)', desc: 'บิตสถานะปัจจุบันหลักสี่ (2²) ป้อนเข้า STATE_DECODER.C' },
    D0: { full: 'Next State Bit 0 (เข้า STATE_FF.1D)', desc: 'ค่าสถานะถัดไปบิต 0 คำนวณจากสมการบูลีน Core 32/32 ป้อนเข้าขา 1D ของ 74175' },
    D1: { full: 'Next State Bit 1 (เข้า STATE_FF.2D)', desc: 'ค่าสถานะถัดไปบิต 1 คำนวณจากสมการบูลีน Core 32/32 ป้อนเข้าขา 2D ของ 74175' },
    D2: { full: 'Next State Bit 2 (เข้า STATE_FF.3D)', desc: 'ค่าสถานะถัดไปบิต 2 คำนวณจากสมการบูลีน Core 32/32 ป้อนเข้าขา 3D ของ 74175' },
    S1_NOT: {
      full: 'State S1 Active-LOW (Y1N = ทุกสถานะยกเว้น S1)',
      desc: 'สายพิเศษจากขา Y1N ของ 74138 (เป็น 1 ในทุกสถานะยกเว้น S1) — ใช้ทำพจน์ DOT ของ D2 (D2_01N = S1_NOT · IN_01) ในเกต AND ตัวเดียว ช่วยลดเกต OR ไปถึง 6 ตัว!'
    },
    LED_N: {
      full: 'Pure Moore LED Output for Letter N (— •) = S6 (Q2·Q1·Q0\')',
      desc: 'เอาต์พุตหลอดไฟตัวอักษร N ต่อตรงจากสาย S6 (S6_N.OUT → PIN:LED_N) — สว่างค้างที่ S6 และดับพร้อมการเปลี่ยนสถานะไป S1/S5 ที่ขอบขาขึ้น Clock แรกที่รับ DOT/DASH (ตัว N คือชื่อตัวอักษร ไม่ใช่ Active-LOW)'
    },
    LED_C: {
      full: 'Pure Moore LED Output for Letter C (— • — •) = S7 (Q2·Q1·Q0)',
      desc: 'เอาต์พุตหลอดไฟตัวอักษร C ต่อตรงจากสาย S7 (S7_N.OUT → PIN:LED_C) — สว่างค้างที่ S7 และดับพร้อมการเปลี่ยนสถานะไป S1/S5 ที่ขอบขาขึ้น Clock แรกที่รับ DOT/DASH'
    },
    'LED_N|S6': {
      alias: 'S6 = LED_N (Pure Moore)',
      full: 'สายสถานะ S6 ต่อตรงออกพิน LED_N (Pure Moore Output)',
      desc: 'สาย Active-HIGH จากเกต S6_N.OUT ที่ใช้ทั้งป้อนกลับเข้าบัส Core FSM (D0/D1/D2) และลากตรงออกพินเอาต์พุต LED_N โดยไม่มีเกตกั้น ทำให้ LED_N = S6 = Q2·Q1·Q0\' เสมอ'
    },
    'LED_C|S7': {
      alias: 'S7 = LED_C (Pure Moore)',
      full: 'สายสถานะ S7 ต่อตรงออกพิน LED_C (Pure Moore Output)',
      desc: 'สาย Active-HIGH จากเกต S7_N.OUT ที่ใช้ทั้งป้อนกลับเข้าบัส Core FSM (D0/D1/D2) และลากตรงออกพินเอาต์พุต LED_C โดยไม่มีเกตกั้น ทำให้ LED_C = S7 = Q2·Q1·Q0 เสมอ'
    },
    UNCONNECTED: {
      full: 'ขาเอาต์พุตเว้นว่าง (ไม่ได้ต่อในผัง)',
      desc: 'ขาเอาต์พุตที่วงจรไม่ได้นำไปใช้งานต่อ (ปล่อยลอยไว้ตามดีไซน์ได้อย่างปลอดภัย — ไม่มีขาอินพุตตัวไหนปล่อยลอย!)'
    }
  };

  for (let i = 0; i <= 7; i++) {
    NAMED_NETS[`S${i}`] = {
      full: `State S${i} Active-HIGH`,
      desc: `สายสถานะ ${STATE_MEANINGS[String(i)]} แบบ Active-HIGH (เป็น 1 เฉพาะตอนอยู่ S${i}) หลังกลับเฟสจาก 74138 ผ่านเกต NOT (S${i}_N)`
    };
  }

  // ==========================================================================
  // 3. MASTER NET RESOLVER (100% COVERAGE FOR LAGUS3 Pure Moore)
  // ==========================================================================
  function explainNet(rawNet) {
    const net = String(rawNet || '').trim();
    if (!net) return { alias: '', full: '—', desc: 'ไม่มีการเชื่อมต่อ' };
    if (NAMED_NETS[net]) return { alias: '', ...NAMED_NETS[net] };

    if (net === 'LOGIC_HIGH.1') {
      return {
        alias: 'VCC (+5V)',
        full: 'Logic HIGH จากบล็อก LOGIC_HIGH',
        desc: 'สายไฟลอจิก 1 (+5V) ต่อขาที่ต้องบังคับเป็น 1 ตลอด: G1 (74138), LDN (74161×2), 1PRN/1CLRN และขาฝั่ง 2 ที่ไม่ใช้ทั้งหมดของ RX_FF (2PRN/2D/2CLRN/2CLK)'
      };
    }
    if (net === 'STATE_GND.1') {
      return {
        alias: 'GND (0V)',
        full: 'Logic LOW โซน State (STATE_GND)',
        desc: 'สายกราวด์ลอจิก 0 (0V) ฝั่ง Stage 2 ต่อขา G2AN/G2BN ของ 74138 และขา 4D ที่ไม่ใช้ของ STATE_FF (74175) ลงกราวด์'
      };
    }
    if (net === 'TIMING_GND.1') {
      return {
        alias: 'GND (0V)',
        full: 'Logic LOW โซนตัวนับ (TIMING_GND)',
        desc: 'สายกราวด์ลอจิก 0 (0V) ฝั่ง Stage 1 ต่อขาโหลดตั้งต้น A, B, C, D ของตัวนับ 74161 ทั้ง 2 ตัวลงกราวด์'
      };
    }

    const mDec = net.match(/^STATE_DECODER\.Y([0-7])N$/);
    if (mDec) {
      const idx = mDec[1];
      return {
        alias: `Y${idx}N (Active-LOW)`,
        full: `เอาต์พุต Y${idx}N จาก 74138`,
        desc: `สายสถานะ ${STATE_MEANINGS[idx]} แบบ Active-LOW (เป็น 0 เมื่ออยู่ S${idx}) ส่งจาก 74138 เข้าเกต NOT (S${idx}_N) เพื่อกลับเป็น S${idx}`
      };
    }

    const inputLabelMap = { '00': 'WAIT (IN_00)', '01': 'DOT (IN_01)', '10': 'DASH (IN_10)', '11': 'END (IN_11)' };
    const mStSub = net.match(/^(D[0-2])_(00|01|10|11)_STATES(?:_([AB]))?\.OUT$/);
    if (mStSub) {
      const [, dBit, code, part] = mStSub;
      const partTxt = part ? ` (กลุ่มย่อย ${part})` : '';
      return {
        alias: `กลุ่มสถานะ ${dBit} [${code}]${partTxt}`,
        full: `สายรวมสถานะสำหรับ ${dBit} กรณี ${inputLabelMap[code]}${partTxt}`,
        desc: `สายเชื่อมภายในจากเกต OR ที่รวมสถานะของสมการ ${dBit} เมื่ออินพุตเป็น ${inputLabelMap[code]}${partTxt} ส่งต่อไปคูณ (AND) กับ IN_${code}`
      };
    }
    const mTerm = net.match(/^(D[0-2])_(00|01|10|11)N\.OUT$/);
    if (mTerm) {
      const [, dBit, code] = mTerm;
      return {
        alias: `พจน์ ${inputLabelMap[code]} ของ ${dBit}`,
        full: `ผลคูณ (AND) กรณี ${inputLabelMap[code]} ของ ${dBit}`,
        desc: `สายเชื่อมภายในจากเกต AND2 ของพจน์ ${inputLabelMap[code]} ส่งเข้าเกต OR4 (${dBit}_OR) เพื่อรวมเป็นสัญญาณ ${dBit}`
      };
    }

    return { alias: '', full: net, desc: `สายสัญญาณเชื่อมภายใน (${net})` };
  }

  // ==========================================================================
  // 4. CURATED GLOSSARY ENTRIES FOR TAB 4 (LAGUS3 Pure Moore)
  // ==========================================================================
  const GLOSSARY_ENTRIES = [
    // --- Category: main (⏱️ สัญญาณหลัก & Stage 1) ---
    {
      name: 'CLK',
      full: 'System Clock (สัญญาณนาฬิกาหลัก)',
      cat: 'main',
      focus: 'STATE_FF',
      desc: 'สัญญาณนาฬิกาหลักของทั้งระบบ (จำลอง 100 ns/รอบ, บอร์ดจริง 4 Hz จากขา PA8 ของ STM32F103C8T6) ต่อเข้า RX_FF.1CLK, PRESS_COUNT.CLK, PAUSE_COUNT.CLK และ STATE_FF.CLK'
    },
    {
      name: 'RST_N',
      full: 'Master Reset Active-LOW (ปุ่มรีเซ็ตระบบ)',
      cat: 'main',
      focus: 'STATE_FF',
      desc: 'ปุ่มรีเซ็ตระบบแบบทำงานเมื่อเป็น 0 ต่อเข้า STATE_FF.CLRN — กดเป็น 0 จะล้างสถานะ FSM กลับ S0 (000) และดับ LED_N/LED_C ทันที (ปกติใช้งานค้างที่ 1)'
    },
    {
      name: 'Morse_In',
      full: 'Morse Key Input (ปุ่มกดคันเคาะมอร์ส)',
      cat: 'main',
      focus: 'RX_FF',
      desc: 'อินพุตปุ่มกดจากผู้ใช้ — 1 = กำลังกดปุ่มค้างลง, 0 = ปล่อยปุ่มว่าง ส่งเข้า RX_FF.1D, PRESS_CLEAR และ MORSE_NOT'
    },
    {
      name: 'NOT_MORSE',
      full: 'Inverted Morse_In (MORSE_NOT.OUT)',
      cat: 'main',
      focus: 'MORSE_NOT',
      desc: 'เป็น 1 เมื่อปล่อยปุ่มว่าง ใช้จับขอบปล่อยปุ่มสร้าง PULSE และปล่อยขา CLRN ให้ตัวนับช่วงว่าง PAUSE_COUNT เริ่มนับหา END'
    },
    {
      name: 'MORSE_PREV (RX_FF.1Q)',
      full: 'Morse Previous (ปุ่มกดย้อนหลัง 1 Clock)',
      cat: 'main',
      focus: 'RX_FF',
      desc: 'เก็บค่าปุ่มกดย้อนหลัง 1 รอบ Clock ใช้จับจังหวะปล่อยปุ่ม (รอบก่อน=1, ตอนนี้=0 → PULSE) และหน่วงการล้างตัวนับความกว้าง PRESS_CLR_N'
    },
    {
      name: 'PRESS_CLR_N',
      full: 'Delayed Press Counter Clear Active-LOW',
      cat: 'main',
      focus: 'PRESS_CLEAR',
      desc: 'สายล้างตัวนับกดปุ่ม (= Morse_In OR MORSE_PREV) คงค่าตัวนับไว้หลังปล่อยปุ่มจนถึงขอบขาขึ้น Clock ถัดไป (เมื่อ MORSE_PREV ลงเป็น 0 จึงล้าง) เพื่อไม่ให้ค่า DASH (QC) หายก่อนจังหวะ PULSE อ่านเสร็จ'
    },
    {
      name: 'PULSE',
      full: 'Release Pulse (MORSE_PREV · NOT_MORSE — พัลส์ปล่อยปุ่ม)',
      cat: 'main',
      focus: 'RELEASE_PULSE',
      searchExtra: 'PULSE RELEASE_PULSE',
      desc: 'ขึ้นเป็น 1 ทันทีเมื่อปล่อยปุ่มหลัง Clock จับการกดได้แล้ว และลงเป็น 0 ที่ขอบขาขึ้น Clock ถัดไป (เช่น 3,100 → 3,150 ns) ส่งเข้า DASH_PULSE และ DOT_PULSE เพื่อสร้างรหัส X1X0 ให้ Core FSM รับเพียงครั้งเดียว (ถ้าแตะสั้น 20,170–20,190 ns จะไม่เกิด PULSE ไฟเดิมจึงยังค้าง)'
    },
    {
      name: 'DASH / NOT_QC',
      full: 'Press Width Threshold (4 Clocks — DASH_NOT)',
      cat: 'main',
      focus: 'PRESS_COUNT',
      desc: 'DASH มาจากขา QC ของ PRESS_COUNT (เป็น 1 เมื่อกดค้างครบ ≥4 รอบ Clock = ขีดยาว "—") • NOT_QC คือค่าตรงข้ามจาก DASH_NOT (เมื่อ PULSE = 1 และ QC = 0 จึงได้ DOT ส่วน NOT_QC คุมการนับให้หยุดเมื่อครบ 4)'
    },
    {
      name: 'PAUSE / NOT_QD',
      full: 'Idle End-of-Character Threshold (8 Clocks — PAUSE_NOT)',
      cat: 'main',
      focus: 'PAUSE_COUNT',
      searchExtra: 'PAUSE_NOT PAUSE NOT_QD',
      desc: 'PAUSE มาจากขา QD ของ PAUSE_COUNT (เป็น 1 เมื่อปล่อยปุ่มว่างครบ ≥8 รอบ Clock เพื่อส่งรหัสจบตัวอักษร END=11) • NOT_QD จาก PAUSE_NOT ป้อนกลับล็อกตัวนับไม่ให้นับวน'
    },
    {
      name: 'DASH_VALID / DOT_VALID',
      full: 'Qualified Symbol Events (แยก X1 / X0 ตอนปล่อยปุ่ม)',
      cat: 'main',
      focus: 'DASH_PULSE',
      desc: 'DASH_VALID = PULSE·DASH (ปล่อยปุ่มแล้วได้ขีด) ส่งเข้า CODE_X1 และ DOT_VALID = PULSE·NOT_QC (ปล่อยปุ่มแล้วได้จุด) ส่งเข้า CODE_X0'
    },
    {
      name: 'LOGIC_HIGH.1 (VCC)',
      full: 'Logic 1 (+5V Power Supply)',
      cat: 'main',
      focus: 'LOGIC_HIGH',
      desc: 'สายไฟเลี้ยงลอจิก 1 (+5V) ต่อขาที่ต้องบังคับเป็น 1 ตลอด: G1 (74138), LDN (74161×2), 1PRN/1CLRN และขาฝั่ง 2 ที่ไม่ใช้ทั้งหมดของ RX_FF (2PRN/2D/2CLRN/2CLK)'
    },
    {
      name: 'STATE_GND.1 / TIMING_GND.1 (GND)',
      full: 'Logic 0 (0V Ground)',
      cat: 'main',
      focus: 'STATE_GND',
      desc: 'สายกราวด์ลอจิก 0 (0V) ต่อขาที่ต้องบังคับเป็น 0 ตลอด: G2AN/G2BN (74138), 4D (74175) และขาโหลดตั้งต้น A–D ของ 74161 ทั้ง 2 ตัว'
    },

    // --- Category: fsm (🧠 สถานะ, อินพุต FSM & Pure Moore LED) ---
    {
      name: 'X1, X0 (และ NOT_X1, NOT_X0)',
      full: '2-Bit Encoded Input to Core Moore FSM',
      cat: 'fsm',
      focus: 'CODE_X1',
      desc: 'รหัสอินพุต 2 บิตที่ Stage 1 ส่งให้ Core FSM: 00 = WAIT (ว่าง), 01 = DOT (•), 10 = DASH (—), 11 = END (จบตัวอักษร)'
    },
    {
      name: 'IN_00, IN_01, IN_10, IN_11',
      full: '2-to-4 Decoded Input Control Lines',
      cat: 'fsm',
      focus: 'IN_01_GATE',
      desc: 'สายควบคุมแยก 4 กรณี (ทีละเส้นเป็น 1): IN_00=WAIT, IN_01=DOT, IN_10=DASH, IN_11=END ใช้คำนวณ D0, D1, D2 โดย IN_10 ต่อเข้า D0_OR.IN3 โดยตรง'
    },
    {
      name: 'Q2, Q1, Q0',
      full: 'Present State Bits (3-Bit Moore FSM)',
      cat: 'fsm',
      focus: 'STATE_FF',
      desc: 'บิตสถานะปัจจุบัน 3 บิตออกจาก STATE_FF (74175) แทนสถานะ S0 (000) ถึง S7 (111) ส่งเข้าตัวถอดรหัส 74138'
    },
    {
      name: 'D2, D1, D0',
      full: 'Next State Bits (เข้า STATE_FF)',
      cat: 'fsm',
      focus: 'D0_OR',
      desc: 'บิตสถานะถัดไปคำนวณจากสมการบูลีน Core 32/32 ป้อนเข้าขา 3D, 2D, 1D ของ 74175 เพื่อเปลี่ยนสถานะในขอบ Clock ถัดไป'
    },
    {
      name: 'S0 – S7 (และ Y0N–Y7N)',
      full: 'Decoded States S0..S7 (ครบทุกสถานะจาก 74138 + NOT×8)',
      cat: 'fsm',
      focus: 'STATE_DECODER',
      desc: 'S0=IDLE, S1="—", S2="—•"(รอจบเป็น N), S3="—•—", S4="—•—•"(รอจบเป็น C), S5=กับดัก TRAP, S6=ล็อกผล N (ต่อตรง LED_N), S7=ล็อกผล C (ต่อตรง LED_C)'
    },
    {
      name: 'S1_NOT (STATE_DECODER.Y1N)',
      full: 'Not-State-S1 Shortcut (ทุกสถานะยกเว้น S1)',
      cat: 'fsm',
      focus: 'D2_01N',
      desc: 'สายทริกประหยัดเกต! ดึงตรงจากขา Y1N ของ 74138 (=1 ทุกสถานะยกเว้น S1) เพื่อทำพจน์ D2 กรณี DOT ได้ในเกต AND2 (D2_01N) ตัวเดียว'
    },
    {
      name: 'LED_N (= S6 ตรง)',
      full: 'Pure Moore Latching LED for Letter N (— •)',
      cat: 'fsm',
      focus: 'S6_N',
      searchExtra: 'LED_N|S6 LED_N S6 Pure Moore',
      desc: 'ต่อตรงจากขาออกของ S6_N (S6 = Q2·Q1·Q0\') ไม่มีเกตกั้น — ติดค้างที่ S6 และดับพร้อมการเปลี่ยนสถานะไป S1/S5 ที่ขอบขาขึ้น Clock แรกที่รับ DOT/DASH (เช่น 5,050 ns) (ตัว N คือชื่อตัวอักษร ไม่ใช่ Active-LOW)'
    },
    {
      name: 'LED_C (= S7 ตรง)',
      full: 'Pure Moore Latching LED for Letter C (— • — •)',
      cat: 'fsm',
      focus: 'S7_N',
      searchExtra: 'LED_C|S7 LED_C S7 Pure Moore',
      desc: 'ต่อตรงจากขาออกของ S7_N (S7 = Q2·Q1·Q0) ไม่มีเกตกั้น — ติดค้างที่ S7 และดับพร้อมการเปลี่ยนสถานะไป S1/S5 ที่ขอบขาขึ้น Clock แรกที่รับ DOT/DASH (เช่น 3,150 ns)'
    },

    // --- Category: ports (🔌 ชื่อขา IC มาตรฐาน) ---
    {
      name: '1PRN, 2PRN (PRE\')',
      full: 'Preset Active-LOW (7474 / RX_FF)',
      cat: 'ports',
      focus: 'RX_FF',
      desc: 'ขาบังคับตั้งค่า Flip-Flop เป็น 1 เมื่อได้รับลอจิก 0 — ใน LAGUS3 รุ่น Pure Moore ทั้ง 1PRN และ 2PRN ต่อ LOGIC_HIGH (VCC) เพื่อปิดไม่ให้บังคับตั้งค่า'
    },
    {
      name: 'CLRN, 1CLRN, 2CLRN (CLR\')',
      full: 'Clear Active-LOW (7474 / 74161 / 74175)',
      cat: 'ports',
      focus: 'STATE_FF',
      desc: 'ขาล้างค่า Flip-Flop หรือตัวนับเป็น 0 เมื่อได้รับลอจิก 0 — บน STATE_FF (74175) ต่อ RST_N เพื่อรีเซ็ตกลับ S0, บน PRESS_COUNT ต่อ PRESS_CLR_N, บน PAUSE_COUNT ต่อ NOT_MORSE และบน RX_FF (1CLRN/2CLRN) ต่อ VCC'
    },
    {
      name: '1D–4D / 1Q–4Q / 1QN–4QN',
      full: 'Flip-Flop Data, Output & Inverted Output',
      cat: 'ports',
      focus: 'RX_FF',
      desc: 'ตัวเลขข้างหน้า (1–4) คือช่องของ Flip-Flop ในชิปเดียวกัน: D = ขาเข้าข้อมูล, Q = ขาออกปกติ, QN (Q\') = ขาออกกลับขั้วตรงข้าม (ขาอินพุตช่องที่ไม่ใช้ต่อ VCC/GND เสมอ ส่วนขาเอาต์พุตเว้นว่างได้)'
    },
    {
      name: 'ENP, ENT, LDN, RCO',
      full: '74161 Counter Control Pins',
      cat: 'ports',
      focus: 'PRESS_COUNT',
      desc: 'ENP & ENT = ขาอนุญาตให้นับ (ต้องเป็น 1 คู่กันถึงนับต่อ, เป็น 0 จะหยุดค้าง) • LDN = โหลดค่าตั้งต้น Active-LOW (ต่อ VCC) • RCO = ขาทดครบ 15 (เว้นว่าง)'
    },
    {
      name: 'QA, QB, QC, QD',
      full: '74161 4-Bit Binary Counter Outputs',
      cat: 'ports',
      focus: 'PRESS_COUNT',
      desc: 'ขาออกค่านับฐานสอง 4 บิต: QA=1, QB=2, QC=4 (ใช้ตัดสิน DASH ใน PRESS_COUNT), QD=8 (ใช้ตัดสิน PAUSE ส่ง END ใน PAUSE_COUNT)'
    },
    {
      name: 'G1, G2AN, G2BN (74138)',
      full: '74138 Decoder Chip Enable Pins',
      cat: 'ports',
      focus: 'STATE_DECODER',
      desc: 'ขาเปิดทำงานชิป 74138 — ต้องต่อ G1=VCC (LOGIC_HIGH) และ G2AN/G2BN=GND (STATE_GND) ชิปถึงจะถอดรหัสสถานะ S0–S7 ได้'
    },
    {
      name: 'A, B, C (และ D บน 74161)',
      full: 'Decoder Select Inputs / Counter Load Inputs',
      cat: 'ports',
      focus: 'STATE_DECODER',
      desc: 'บน 74138: รับบิตสถานะ A=Q0, B=Q1, C=Q2 • บนตัวนับ 74161: ขาโหลดค่าตั้งต้น A, B, C, D ต่อ TIMING_GND (0) ทั้งหมด'
    },
    {
      name: 'Y0N – Y7N (74138)',
      full: '74138 Active-LOW State Outputs',
      cat: 'ports',
      focus: 'STATE_DECODER',
      desc: 'ขาเอาต์พุตสถานะ S0–S7 แบบ Active-LOW — สถานะที่กำลังทำงานอยู่จะมีลอจิกเป็น 0 เพียงขาเดียว ที่เหลือเป็น 1 ทั้งหมด'
    }
  ];

  // ==========================================================================
  // 5. FULL AUTO-INDEXER: ALL 11 PROJECT PINS + ALL 67 NETS & 16 UNCONNECTED OUTPUTS
  // ==========================================================================
  const OUTPUT_PORT_RE = /^(OUT|1|QA|QB|QC|QD|RCO|[1-4]QN?|Y[0-7]N)$/;

  function buildFullIndex(lagusData) {
    const pinEntries = [];
    const internalEntries = [];
    if (!lagusData) return { pinEntries, internalEntries };

    const pinFocusMap = {
      CLK: 'STATE_FF', RST_N: 'STATE_FF', Morse_In: 'RX_FF',
      PULSE: 'RELEASE_PULSE',
      X1: 'CODE_X1', X0: 'CODE_X0',
      Q2: 'STATE_FF', Q1: 'STATE_FF', Q0: 'STATE_FF',
      LED_N: 'S6_N', LED_C: 'S7_N'
    };

    for (const pin of (lagusData.pins || [])) {
      const nInfo = explainNet(pin.name);
      const dirTxt = pin.dir === 'input' ? 'INPUT (พินรับเข้า)' : 'OUTPUT (พินส่งออก)';
      pinEntries.push({
        name: `PIN:${pin.name}`,
        full: `${dirTxt} — ${nInfo.full}`,
        cat: 'pins',
        focus: pinFocusMap[pin.name] || 'STATE_FF',
        searchExtra: `${pin.name} PIN:${pin.name} ${pin.dir}`,
        desc: nInfo.desc
      });
    }

    const netGroups = new Map();
    const unconnItems = [];
    for (const s of (lagusData.symbols || [])) {
      for (const [port, rawNet] of Object.entries(s.conns || {})) {
        if (rawNet === 'UNCONNECTED') {
          const pInfo = explainPort(port, s.type);
          unconnItems.push({
            name: `${s.inst}.${port}`,
            full: 'ขาเอาต์พุตเว้นว่าง (ไม่ได้ต่อในผัง)',
            cat: 'internal',
            focus: s.inst,
            route: `เว้นว่างที่ ${s.inst}.${port} (${s.type})`,
            searchExtra: `UNCONNECTED ${s.inst} ${s.inst}.${port} ${port} ${s.type} ไม่ได้ต่อ เว้นว่าง`,
            desc: `${pInfo.desc} — ไม่ได้ต่อสายในผังจริง (ปล่อยลอยปลอดภัย)`
          });
          continue;
        }
        if (!netGroups.has(rawNet)) netGroups.set(rawNet, { sources: [], sinks: [], all: [] });
        const g = netGroups.get(rawNet);
        const ep = `${s.inst}.${port}`;
        g.all.push({ inst: s.inst, type: s.type, port, ep });
        if (OUTPUT_PORT_RE.test(port)) g.sources.push(ep);
        else g.sinks.push(ep);
      }
    }

    for (const [netName, grp] of netGroups.entries()) {
      const nInfo = explainNet(netName);
      const firstInst = grp.all[0] ? grp.all[0].inst : '';
      const srcTxt = grp.sources.length ? grp.sources.join(', ') : 'พินอินพุตภายนอก';
      const dstTxt = grp.sinks.length ? grp.sinks.join(', ') : 'พินเอาต์พุตภายนอก';
      const route = `${srcTxt} → ${dstTxt}`;
      internalEntries.push({
        name: netName + (nInfo.alias ? ` [${nInfo.alias}]` : ''),
        full: nInfo.full,
        cat: 'internal',
        focus: firstInst,
        route,
        searchExtra: `${netName} ${nInfo.alias || ''} ${route} ${grp.all.map(x => x.inst + ' ' + x.ep + ' ' + x.type).join(' ')}`,
        desc: nInfo.desc
      });
    }

    internalEntries.push(...unconnItems);
    return { pinEntries, internalEntries };
  }

  window.SIGNAL_GLOSSARY = {
    explainPort,
    explainNet,
    entries: GLOSSARY_ENTRIES,
    buildFullIndex
  };
})();
