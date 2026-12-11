// Which report a college wants when a report is made or emailed: the placement PDF, the NAAC-format workbook, or both.
const FORMATS = ['standard', 'naac', 'both'];
const cleanFormat = (v) => (FORMATS.includes(v) ? v : 'standard');
const wantsStandard = (v) => cleanFormat(v) !== 'naac';
const wantsNaac = (v) => cleanFormat(v) !== 'standard';
module.exports = { FORMATS, cleanFormat, wantsStandard, wantsNaac };
