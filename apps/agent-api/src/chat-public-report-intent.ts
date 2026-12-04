import type { CompanyChatLanguage } from "@npati/shared";
import { forbidsNewWebResearch } from "./chat-text-directives";

const name = String.raw`[«“„"'‘「『]?([\p{L}\p{N}][\p{L}\p{M}\p{N}-]{1,49}?)[»”"'’」』]?`;
type ReportWording = { definition: string; request: RegExp; webPrefix: RegExp };

const wording: Record<CompanyChatLanguage, ReportWording> = {
  en: {
    definition: `(?:what|who) is ${name}`,
    request: /(?:please )?(?:give|write|make|provide|prepare)(?: me)?(?: a)? (?:short|brief|quick|concise) (?:report|summary|overview)/u,
    webPrefix: /^(?:search|research|look it up|analy[sz]e) (?:online|on the (?:web|internet))/iu,
  },
  uk: {
    definition: `(?:що таке|хто такий|хто така) ${name}`,
    request: /(?:зроби|дай|підготуй|напиши)(?: мені)? коротк\p{L}* (?:звіт|звід|огляд|зведення|резюме)/u,
    webPrefix: /^(?:проаналізуй|досліди|пошукай|пошукай інформацію) (?:в|у) інтернеті/iu,
  },
  ru: {
    definition: `(?:что такое|кто такой|кто такая) ${name}`,
    request: /(?:сделай|дай|напиши|подготовь)(?: мне)? кратк\p{L}* (?:отч[её]т|обзор|сводку|резюме)/u,
    webPrefix: /^(?:проанализируй|поищи|найди) в интернете/iu,
  },
  fr: {
    definition: `(?:qu'est-ce que|c'est quoi|qui est|que fait) ${name}`,
    request: /(?:fais|rédige|donne|prépare|présente)(?:-moi| moi)? (?:un |une )?(?:(?:bref|court) (?:rapport|résumé|aperçu)|(?:rapport|résumé|aperçu) (?:bref|court))/u,
    webPrefix: /^(?:cherche|recherche|analyse) (?:sur (?:le web|internet)|en ligne)/iu,
  },
  de: {
    definition: `(?:was ist|wer ist) ${name}`,
    request: /(?:erstelle|schreibe|gib|verfasse)(?: mir)? (?:einen |eine |ein )?(?:kurzbericht|kurz(?:en|e|es|er)? (?:bericht|überblick|zusammenfassung))/u,
    webPrefix: /^(?:recherchiere|suche|analysiere) (?:im internet|im web|online)/iu,
  },
  es: {
    definition: `¿?(?:qué es|quién es|qué hace) ${name}`,
    request: /(?:haz|dame|escribe|prepara|redacta|genera) (?:un |una )?(?:breve (?:informe|resumen|descripción)|(?:informe|resumen|descripción) (?:breve|cort[oa]))/u,
    webPrefix: /^(?:busca|investiga|analiza) (?:en internet|en la web|en línea)/iu,
  },
  it: {
    definition: `(?:cos'è|che cos'è|che cosa è|chi è) ${name}`,
    request: /(?:fai|scrivi|dammi|prepara|fornisci) (?:un |una )?(?:breve (?:resoconto|rapporto|riassunto|relazione|riepilogo|panoramica)|(?:resoconto|rapporto|riassunto|relazione|riepilogo|panoramica) breve)/u,
    webPrefix: /^(?:cerca|ricerca|analizza) (?:su internet|sul web|online)/iu,
  },
  pl: {
    definition: `(?:co to jest|co to|czym jest|kto to jest|kim jest) ${name}`,
    request: /(?:napisz|zrób|przygotuj|podaj|sporządź)(?: mi)? krótk(?:i|ie|ą) (?:raport|podsumowanie|opis|notatkę)/u,
    webPrefix: /^(?:poszukaj|sprawdź|wyszukaj) (?:w internecie|w sieci|online)/iu,
  },
  pt: {
    definition: `(?:o que [ée]|quem [ée]) ${name}`,
    request: /(?:faça|faz|elabore|escreva|prepare|dê|gera)(?:-me| me)? (?:um |uma )?(?:(?:breve|curt[oa]) (?:relatório|resumo|descrição)|(?:relatório|resumo|descrição) (?:breve|curt[oa]))/u,
    webPrefix: /^(?:pesquise|pesquisa|procure|analise) (?:na internet|na web|online)/iu,
  },
  nl: {
    definition: `(?:wat is|wie is) ${name}`,
    request: /(?:maak|schrijf|geef|stel)(?: me)? (?:een )?(?:kort(?:e)?|beknopt(?:e)?) (?:verslag|rapport|overzicht|samenvatting)(?: op)?/u,
    webPrefix: /^(?:zoek|onderzoek|bekijk) (?:op internet|op het web|online)/iu,
  },
  tr: {
    definition: `${name} (?:nedir|kimdir|ne işe yarar)`,
    request: /(?:bana )?(?:bir )?kısa (?:bir )?(?:rapor|özet|açıklama) (?:hazırla|yaz|ver|oluştur|hazırlar mısın)/u,
    webPrefix: /^(?:[iİ]nternette (?:araştır|ara|incele)|web'de ara)/iu,
  },
  zh: {
    definition: String.raw`(?:什么是\s*${name}|${name}\s*(?:是什么|是谁|是做什么的))`,
    request: /(?:请\s*)?(?:写|做|给我|提供|生成|整理)(?:一?[份个])?\s*(?:简短|简要|简单)(?:的)?\s*(?:报告|摘要|介绍|说明|概述)/u,
    webPrefix: /^(?:请\s*)?(?:在网上|在互联网上|上网)\s*(?:搜索|查找|调查|分析)/u,
  },
  ja: {
    definition: String.raw`${name}\s*(?:とは(?:何|なん)(?:ですか|でしょうか)?|って(?:何|なん)(?:ですか)?|とは)`,
    request: /(?:短い|簡単な|簡潔な)\s*(?:レポート|報告|概要|要約)(?:を)?\s*(?:作成して(?:ください)?|書いて(?:ください)?|まとめて(?:ください)?|お願いします)/u,
    webPrefix: /^(?:ネット|インターネット|ウェブ)(?:で|上で)(?:調べて|検索して|分析して)(?:ください)?/u,
  },
  ko: {
    definition: String.raw`${name}\s*(?:이란|[이가은는])?\s*(?:무엇인가요|무엇입니까|무엇이야|뭔가요|뭐예요|뭐야)`,
    request: /(?:(?:짧은|간단한|간략한)\s*(?:보고서|요약|개요)(?:를|을)?\s*(?:작성해|만들어|써)|(?:짧게|간단히|간략하게)\s*요약해)\s*(?:주세요|줘|주십시오)?/u,
    webPrefix: /^(?:인터넷|웹)(?:에서|으로)\s*(?:검색해|조사해|알아봐)\s*(?:주세요|줘)?/u,
  },
  ar: {
    definition: String.raw`(?:ما (?:هو|هي)|من (?:هو|هي)|ما المقصود بـ)\s*${name}`,
    request: /(?:يرجى )?(?:اكتب|أعد|قدم|أعطني|اعطني|اعمل)(?: لي)? (?:(?:تقرير|ملخص|وصف)ا? (?:موجز|مختصر|قصير)ا?|نبذة (?:موجزة|مختصرة|قصيرة))/u,
    webPrefix: /^(?:ابحث|حلل|تحقق) (?:في|على|عبر) (?:الإنترنت|الانترنت|الويب|الشبكة)/u,
  },
  hi: {
    definition: `${name} (?:क्या है|कौन है|क्या करता है)`,
    request: /(?:कृपया )?(?:एक )?(?:संक्षिप्त|छोटी|छोटा) (?:रिपोर्ट|सारांश|विवरण) (?:तैयार करें|दीजिए|दें|बनाएँ|बनाएं|लिखें|लिखिए)/u,
    webPrefix: /^(?:इंटरनेट|वेब|ऑनलाइन)(?: पर)? (?:खोजें|जाँचें|शोध करें|पता करें)/u,
  },
};

const separators = String.raw`[\s.,?!;:。！？؟।、，：]+`;
const endings = String.raw`[\s.!?。！？؟।]+`;
const patterns = (Object.entries(wording) as Array<[CompanyChatLanguage, ReportWording]>).map(([language, rule]) => ({
  language, webPrefix: rule.webPrefix,
  request: new RegExp(`^${rule.definition}${separators}${rule.request.source}(?:${endings})?$`, "iu"),
}));

const localReferences = new Set([
  "npati", "npati-agent", "it", "this", "that", "project", "website", "site", "company", "business", "workspace", "file",
  "це", "сайт", "проєкт", "проект", "компанія", "пам’ять", "компания", "файл",
  "projet", "entreprise", "projekt", "webseite", "firma", "proyecto", "empresa", "progetto", "azienda", "projeto",
  "bedrijf", "proje", "şirket", "项目", "网站", "公司", "プロジェクト", "サイト", "会社",
  "프로젝트", "사이트", "회사", "المشروع", "الموقع", "الشركة", "प्रोजेक्ट", "वेबसाइट", "कंपनी",
]);

export function namedPublicReport(message: string): { subject: string; language: CompanyChatLanguage } | undefined {
  if (forbidsNewWebResearch(message)) return;
  const prompt = message.normalize("NFKC").trim().replace(/[’‘]/g, "'").replace(/[\u0610-\u061a\u064b-\u065f\u0670]/gu, "").replace(/\s+/gu, " ");
  for (const { language, webPrefix, request } of patterns) {
    const question = prompt.replace(webPrefix, "").trim().replace(/^[:：]?\s*[«“„"'「『]?/u, "").replace(/[»”"'」』]$/u, "").trim();
    const subject = request.exec(question)?.slice(1).find(Boolean);
    if (subject && /\p{L}/u.test(subject) && !localReferences.has(subject.toLowerCase())) return { subject, language };
  }
}

// Instruction words around the subject of a research request, in every chat language. A search engine looks for every
// word it is given: "проаналізуй що таке hostkoss і коротко звіт мені" found nothing, "що таке hostkoss" did.
// Anything these words miss is still caught after the search: with no results, the model writes the query (chat-turn).
const any = (...words: string[]) => `(?:${words.join("|")})`;
const cjk = String.raw`\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}`;
const please = any("будь ласка", "пожалуйста", "please", "bitte", "s'il (?:te|vous) plaît", "por favor", "per favore", "proszę",
  "alsjeblieft", "lütfen", "请", "麻烦你", "من فضلك", "رجاءً", "يرجى", "कृपया");
const researchVerb = any(
  "проаналізуй(?:те)?", "досліди(?:ть)?", "знайди(?:ть)?", "пошукай(?:те)?", "розкажи(?:ть)?(?: про)?", "поясни(?:ть)?", "перевір(?:те)?",
  "проанализируй(?:те)?", "исследуй(?:те)?", "найди(?:те)?", "поищи(?:те)?", "расскажи(?:те)?(?: о| про)?", "объясни(?:те)?", "проверь(?:те)?",
  "analy[sz]e", "research", "investigate", "find out(?: about)?", "look up", "search(?: for)?", "tell me(?: about)?", "explain", "check",
  "analysiere(?:n sie)?", "recherchiere", "untersuche", "finde heraus", "such(?:e)?(?: nach)?", "erkläre", "erzähl(?:e)? mir(?: etwas)? über", "(?:über)?prüfe",
  "analysez", "recherchez", "cherchez?", "trouvez?", "expliquez?", "vérifiez?", "renseigne-toi sur", "dis-moi",
  "analiza", "analice", "investiga", "investigue", "busca", "busque", "encuentra", "averigua", "explica", "cuéntame(?: sobre)?", "revisa",
  "analizza", "analizzi", "ricerca", "cerca", "trova", "scopri", "spiega(?:mi)?", "raccontami(?: di)?", "verifica", "controlla",
  "przeanalizuj", "zbadaj", "sprawdź", "znajdź", "wyszukaj", "poszukaj", "wyjaśnij", "opowiedz(?: mi)?(?: o)?",
  "analise", "analisa", "pesquise", "pesquisa", "procure", "procura", "encontre", "descubra", "explique", "conte-me(?: sobre)?", "verifique",
  "analyseer", "onderzoek", "zoek(?: op| uit)?", "vind", "leg uit", "vertel(?: me)?(?: over)?", "controleer",
  "araştır", "incele", "analiz et",
  "(?:帮我)?(?:分析|研究|调查|搜索|查找|查|找|介绍|解释)(?:一下)?",
  "حلّ?ل", "ابحث(?: عن)?", "تحقق(?: من)?", "اشرح", "أخبرني(?: عن)?", "اعثر على", "ادرس");
const me = any("мені", "мне", "me", "mir", "moi", "mi", "mij", "我", "لي");
const online = any(String.raw`(?:в|у|на) (?:інтернеті|интернете|мережі|сети)`, "online", "on the (?:web|internet)", "im (?:internet|web|netz)",
  "sur (?:internet|le web)", "en ligne", "en (?:internet|la web|línea)", "su internet", "sul web", "w (?:internecie|sieci)",
  "na (?:internet|web)", "op (?:internet|het web)", "internette", "在网上", "上网", "(?:في|على|عبر) (?:الإنترنت|الانترنت|الويب)");
const opening = `(?:\\s*[,:，：、]\\s*|\\s+|(?<=[${cjk}]))`;
const leadingInstruction = new RegExp(`^(?:${please}[,\\s]*)?${researchVerb}(?:\\s*${me})?(?:\\s*${online})?${opening}`, "iu");

const and = any("і", "й", "та", "и", "and", "und", "et", "y", "e", "i", "oraz", "en", "ve", "并且?", "然后", "和", "و", "और", "그리고", "そして");
const give = any("зроби", "дай", "підготуй", "напиши", "склади", "сделай", "подготовь", "составь",
  "give", "write", "make", "prepare", "provide", "gib", "erstelle", "schreib(?:e)?", "mach(?:e)?",
  "fais(?:-moi)?", "donne(?:-moi)?", "rédige", "prépare", "dame", "haz(?:me)?", "escribe", "prepara", "redacta",
  "dammi", "fai", "fammi", "scrivi", "daj", "zrób", "napisz", "przygotuj", "dê-me", "me dê", "faça", "faz", "escreva",
  "geef", "maak", "schrijf", "给我", "写", "做", "提供", "生成", "整理", "أعطني", "اعطني", "اكتب", "قدم", "أعد");
const article = any("a", "an", "un", "une", "ein(?:en|e)?", "una", "uno", "um", "uma", "een", "bir", "一?[份个篇]");
const brief = any(String.raw`(?:дуже |очень )?коротк\p{L}*`, String.raw`кратк\p{L}*`, "(?:very )?short", "brief", "quick", "concise",
  String.raw`kurz\p{L}*`, "bref", "brève", "courte?", "breve", "cort[oa]", String.raw`krótk\p{L}*`, "korte?", "beknopte?", "kısa",
  "简短的?", "简要的?", "简单的?", "短い", "簡単な", "簡潔な", "간단한", "짧은", "간략한", "موجزا?", "مختصرا?", "संक्षिप्त", "छोटी", "छोटा");
const report = any("звіт", "звід", "огляд", "зведення", "резюме", "висновок", "отч[её]т", "обзор", String.raw`сводк\p{L}*`, "вывод",
  "report", "summary", "overview", "kurzbericht", "bericht", "überblick", "zusammenfassung", "rapport", "résumé", "aperçu", "synthèse",
  "informe", "resumen", "resoconto", "riassunto", "relazione", "riepilogo", "panoramica", "raport", "podsumowanie", "relatório", "resumo",
  "verslag", "overzicht", "samenvatting", "rapor", "özet", "报告", "摘要", "概述", "总结", "レポート", "報告書?", "概要", "要約", "まとめ",
  "보고서", "요약", "개요", "تقريرا?", "ملخصا?", "نبذة", "रिपोर्ट", "सारांश");
const afterReport = any("breve", "court", "bref", "cort[oa]", "curt[oa]", "موجزا?", "مختصرا?", "قصيرا?");
const reportVerb = any("hazırla", "yaz", "ver", "oluştur", "ください", "作成して(?:ください)?", "書いて(?:ください)?", "まとめて(?:ください)?",
  "お願いします", String.raw`(?:작성해|써|만들어)\s*(?:주세요|줘)?`, "दें", "दीजिए", "बनाएं", "बनाएँ", "लिखें", "तैयार करें");
// The report part must follow punctuation or start with a word of its own ("and", "give", "short"): "explain the report" stays.
const closing = `(?:\\s*[,;.，；。、]\\s*|\\s+(?=${and}\\s|و|${give}\\s|${brief})|(?<=[${cjk}]))`;
const trailingReport = new RegExp(`${closing}(?:${and}\\s*)?(?:${give}\\s*)?(?:${me}\\s*)?(?:${article}\\s+|${article}(?=[${cjk}]))?(?:${brief}\\s*)?${report}`
  + `(?:\\s+${afterReport})?(?:\\s*(?:for me|${me}))?(?:\\s*[をを을를]?\\s*${reportVerb})?[\\s.!?。！？؟।]*$`, "iu");
// Languages that put the verb last (Turkish, Japanese, Korean, Hindi): "hostkoss nedir araştır".
const trailingVerb = new RegExp(`(?:\\s*(?:について|에 대해|इसका|के बारे में)\\s*|\\s+|(?<=[${cjk}]))`
  + `${any("araştır", "incele", "analiz et", "調べて(?:ください)?", "分析して(?:ください)?", "検索して(?:ください)?",
    String.raw`(?:분석|조사)(?:하고|해\s*(?:주세요|줘)?)`, String.raw`알아봐\s*(?:주세요|줘)?`, "विश्लेषण करें", "पता करें", "खोजें")}[\\s,.!?、。]*$`, "iu");

/**
 * The search query for a research request that came without one: the request without the instructions around its
 * subject ("analyse …", "… and a short report for me"). Returns the request unchanged when nothing is left.
 */
export function researchSearchQuery(request: string): string {
  const original = request.normalize("NFKC").replace(/\s+/gu, " ").trim();
  const query = original.replace(leadingInstruction, "").replace(trailingReport, "").replace(trailingVerb, "")
    .replace(/^[\s,:;.!?«“"'，：]+|[\s,:;!?»”"'，。？！؟]+$/gu, "").trim();
  return /\p{L}{2}/u.test(query) ? query : original;
}
