// Which extracted strings are real words that need translating (units, symbols and tiny labels are left as they are).
const skipUnit = /^(mm|cm|km|m²|in²|ft²|yd²|mi²|cm²|km²|m³|mL|mg|kg|kPa|kW|kJ|kN|MB|GB|TB|KB|KiB|MiB|GiB|ms|mph|km\/h|m\/s|ft\/s|Pa|psi|atm|bar|BTU|BTU\/h|MJ|Wh|kWh|eV|mmHg|torr|dyne|kgf|lbf|µm|°C|°F|kcal|ha|kelvin|Q1|Q3)$/;
module.exports = s => {
  if (skipUnit.test(s) || /→/.test(s) || /^[A-Z]{6,}$/.test(s) || /^(GCD|LCM)\(/.test(s) || (/\d/.test(s) && s.length <= 20)) return false;
  const toks = s.split(/[\s()=,.:·×÷−+|^\/<>≤≥≠-]+/).filter(Boolean); if (toks.every(x => x.length <= 3)) return false;
  return !/^(Root \d|Row \d)/.test(s);
};
