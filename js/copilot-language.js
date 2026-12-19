function detectCopilotLanguage(question, fallback = "match") {
  const unquoted = question.replace(/"[^"]*"|“[^”]*”/g, " ");
  const text = /\p{L}/u.test(unquoted) ? unquoted : question;
  const hindiLetters = text.match(/(?=\p{L})\p{Script=Devanagari}/gu)?.length || 0;
  if (hindiLetters >= 2) return "hi";
  if (/\b(kya|kaise|kaunsa|kaunse|kaunsi|kitna|kitne|kitni|kyun|mera|meri|mere|mujhe|tumhara|aapka|agar|farq|farak|batao|bataiye|bachega|chahiye|karun|karoon|sakta|sakti|rupaye|hai|hain|nahi|nahin|aur)\b/i.test(text))
    return "hinglish";
  if (/\b(what|why|how|when|where|which|who|can|could|should|explain|calculate|tell|show|compare|give|please|difference|meaning|example|examples|the|without|with)\b/i.test(text))
    return "en";
  return fallback;
}

if (typeof module === "object") module.exports = detectCopilotLanguage;
