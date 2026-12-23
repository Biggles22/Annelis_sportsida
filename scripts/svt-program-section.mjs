export const hasSvtProgram=text=>text.includes('Livesändningar')||text.includes('Nyhetssändningar')||/^Inga nyhetssändningar under (?:Julafton|Juldagen)\.$/i.test(text.trim());
