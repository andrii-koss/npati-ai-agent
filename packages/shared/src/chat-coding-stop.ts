import { chatNotice, chatNoticeCode } from "./chat-notice-format";
import type { CompanyChatLanguage } from "./chat-language";

interface StopNoticeCopy {
  stopped: string;
  time: string;
  steps: string;
  budget: string;
  progress: string;
  review: string;
  verification: string;
  interrupted: string;
  minutesLabel: string;
  stepsLabel: string;
}

const stopCopy: Record<CompanyChatLanguage, StopNoticeCopy> = {
  en: {
    stopped: "The run stopped.",
    time: "The time limit was reached.",
    steps: "The step limit was reached.",
    budget: "The execution budget has been reached. Your changes are saved, but the task is unfinished.",
    progress: "The run stopped making progress.",
    review: "Code review stopped the run.",
    verification: "Verification checks still failed after repair.",
    interrupted: "The run was interrupted.",
    minutesLabel: "Time limit (minutes)",
    stepsLabel: "Step limit",
  },
  uk: {
    stopped: "Виконання зупинено.",
    time: "Досягнуто ліміту часу.",
    steps: "Досягнуто ліміту кроків.",
    budget: "Вичерпано налаштований бюджет виконання. Зміни збережено, але завдання ще не завершене.",
    progress: "Виконання зупинено через відсутність прогресу.",
    review: "Перевірка коду зупинила виконання.",
    verification: "Після виправлення перевірки все ще виявляють помилки.",
    interrupted: "Виконання перервано.",
    minutesLabel: "Ліміт часу (хв)",
    stepsLabel: "Ліміт кроків",
  },
  ru: {
    stopped: "Выполнение остановлено.",
    time: "Достигнут лимит времени.",
    steps: "Достигнут лимит шагов.",
    budget: "Бюджет выполнения исчерпан. Изменения сохранены, но задача ещё не завершена.",
    progress: "Выполнение остановлено из-за отсутствия прогресса.",
    review: "Проверка кода остановила выполнение.",
    verification: "После исправления проверки всё ещё находят ошибки.",
    interrupted: "Выполнение прервано.",
    minutesLabel: "Лимит времени (мин)",
    stepsLabel: "Лимит шагов",
  },
  de: {
    stopped: "Der Lauf wurde gestoppt.",
    time: "Das Zeitlimit wurde erreicht.",
    steps: "Das Schrittlimit wurde erreicht.",
    budget: "Das Ausführungsbudget ist aufgebraucht. Die Änderungen sind gespeichert, aber die Aufgabe ist noch nicht abgeschlossen.",
    progress: "Der Lauf wurde gestoppt, weil er keine Fortschritte machte.",
    review: "Die Code-Prüfung hat den Lauf gestoppt.",
    verification: "Die Prüfungen schlugen auch nach der Reparatur fehl.",
    interrupted: "Der Lauf wurde unterbrochen.",
    minutesLabel: "Zeitlimit (Minuten)",
    stepsLabel: "Schrittlimit",
  },
  fr: {
    stopped: "L’exécution a été arrêtée.",
    time: "La limite de temps a été atteinte.",
    steps: "La limite d’étapes a été atteinte.",
    budget: "Le budget d’exécution est épuisé. Les modifications sont enregistrées, mais la tâche reste inachevée.",
    progress: "L’exécution a été arrêtée faute de progrès.",
    review: "La revue du code a arrêté l’exécution.",
    verification: "Les vérifications ont encore échoué après la correction.",
    interrupted: "L’exécution a été interrompue.",
    minutesLabel: "Limite de temps (min)",
    stepsLabel: "Limite d’étapes",
  },
  es: {
    stopped: "La ejecución se ha detenido.",
    time: "Se alcanzó el límite de tiempo.",
    steps: "Se alcanzó el límite de pasos.",
    budget: "Se ha agotado el presupuesto de ejecución. Los cambios están guardados, pero la tarea sigue sin terminar.",
    progress: "La ejecución se detuvo porque dejó de avanzar.",
    review: "La revisión de código detuvo la ejecución.",
    verification: "Las comprobaciones siguieron fallando después de la corrección.",
    interrupted: "La ejecución se interrumpió.",
    minutesLabel: "Límite de tiempo (minutos)",
    stepsLabel: "Límite de pasos",
  },
  it: {
    stopped: "L’esecuzione è stata arrestata.",
    time: "È stato raggiunto il limite di tempo.",
    steps: "È stato raggiunto il limite di passaggi.",
    budget: "Il budget di esecuzione è esaurito. Le modifiche sono salvate, ma il lavoro è ancora incompleto.",
    progress: "L’esecuzione si è fermata per mancanza di progressi.",
    review: "La revisione del codice ha fermato l’esecuzione.",
    verification: "Le verifiche continuano a fallire dopo la correzione.",
    interrupted: "L’esecuzione è stata interrotta.",
    minutesLabel: "Limite di tempo (minuti)",
    stepsLabel: "Limite di passaggi",
  },
  pl: {
    stopped: "Wykonywanie zostało zatrzymane.",
    time: "Osiągnięto limit czasu.",
    steps: "Osiągnięto limit kroków.",
    budget: "Wyczerpano budżet wykonania. Zmiany zapisano, ale zadanie nadal nie jest ukończone.",
    progress: "Wykonywanie zatrzymano z powodu braku postępów.",
    review: "Przegląd kodu zatrzymał wykonywanie.",
    verification: "Po poprawce weryfikacja nadal wykrywa błędy.",
    interrupted: "Wykonywanie zostało przerwane.",
    minutesLabel: "Limit czasu (min)",
    stepsLabel: "Limit kroków",
  },
  pt: {
    stopped: "A execução foi interrompida.",
    time: "O limite de tempo foi atingido.",
    steps: "O limite de passos foi atingido.",
    budget: "O orçamento de execução esgotou-se. As alterações foram guardadas, mas a tarefa ainda não está concluída.",
    progress: "A execução foi interrompida por falta de progresso.",
    review: "A revisão do código interrompeu a execução.",
    verification: "As verificações continuaram a falhar após a correção.",
    interrupted: "A execução foi interrompida.",
    minutesLabel: "Limite de tempo (min)",
    stepsLabel: "Limite de passos",
  },
  nl: {
    stopped: "De uitvoering is gestopt.",
    time: "De tijdslimiet is bereikt.",
    steps: "De stappenlimiet is bereikt.",
    budget: "Het uitvoeringsbudget is op. De wijzigingen zijn opgeslagen, maar de taak is nog niet af.",
    progress: "De uitvoering is gestopt doordat er geen voortgang meer was.",
    review: "De codereview heeft de uitvoering gestopt.",
    verification: "De controles mislukten ook na de reparatie.",
    interrupted: "De uitvoering is onderbroken.",
    minutesLabel: "Tijdslimiet (minuten)",
    stepsLabel: "Stappenlimiet",
  },
  tr: {
    stopped: "Çalıştırma durduruldu.",
    time: "Süre sınırına ulaşıldı.",
    steps: "Adım sınırına ulaşıldı.",
    budget: "Çalıştırma bütçesi tükendi. Değişiklikler kaydedildi, ancak görev tamamlanmadı.",
    progress: "İlerleme kaydedilemediği için çalıştırma durdu.",
    review: "Kod incelemesi çalıştırmayı durdurdu.",
    verification: "Düzeltmeden sonra doğrulama kontrolleri yine başarısız oldu.",
    interrupted: "Çalıştırma kesintiye uğradı.",
    minutesLabel: "Süre sınırı (dakika)",
    stepsLabel: "Adım sınırı",
  },
  zh: {
    stopped: "运行已停止。",
    time: "已达到运行时间上限。",
    steps: "已达到运行步数上限。",
    budget: "运行预算已用完。更改已保存，任务尚未完成。",
    progress: "运行因没有取得进展而停止。",
    review: "代码审查已停止此次运行。",
    verification: "修复后仍未通过验证。",
    interrupted: "运行已中断。",
    minutesLabel: "时间上限（分钟）",
    stepsLabel: "步数上限",
  },
  ja: {
    stopped: "実行を停止しました。",
    time: "実行時間の上限に達しました。",
    steps: "実行ステップ数の上限に達しました。",
    budget: "実行予算を使い切りました。変更内容は保存されており、タスクは未完了です。",
    progress: "進展がなかったため実行を停止しました。",
    review: "コードレビューにより実行を停止しました。",
    verification: "修正後も検証でエラーが見つかりました。",
    interrupted: "実行が中断されました。",
    minutesLabel: "実行時間の上限（分）",
    stepsLabel: "ステップ数の上限",
  },
  ko: {
    stopped: "실행이 중지되었습니다.",
    time: "실행 시간 한도에 도달했습니다.",
    steps: "실행 단계 한도에 도달했습니다.",
    budget: "실행 예산을 모두 사용했습니다. 변경 사항은 저장되었으며 작업은 아직 완료되지 않았습니다.",
    progress: "진전이 없어 실행을 중지했습니다.",
    review: "코드 검토로 인해 실행이 중지되었습니다.",
    verification: "수정 후에도 검증을 통과하지 못했습니다.",
    interrupted: "실행이 중단되었습니다.",
    minutesLabel: "시간 한도(분)",
    stepsLabel: "단계 한도",
  },
  ar: {
    stopped: "توقف التنفيذ.",
    time: "بلغ التنفيذ الحد الزمني.",
    steps: "بلغ التنفيذ الحد الأقصى للخطوات.",
    budget: "نفدت ميزانية التنفيذ. حُفظت التغييرات، والمهمة لم تكتمل بعد.",
    progress: "توقف التنفيذ لعدم إحراز تقدم.",
    review: "أوقفت مراجعة الشيفرة التنفيذ.",
    verification: "ظلت فحوص التحقق تفشل بعد الإصلاح.",
    interrupted: "انقطع التنفيذ.",
    minutesLabel: "الحد الزمني (بالدقائق)",
    stepsLabel: "الحد الأقصى للخطوات",
  },
  hi: {
    stopped: "रन रोक दिया गया।",
    time: "समय सीमा पूरी हो गई।",
    steps: "चरणों की सीमा पूरी हो गई।",
    budget: "निष्पादन बजट समाप्त हो गया। बदलाव सहेजे गए हैं और काम अभी अधूरा है।",
    progress: "प्रगति न होने के कारण रन रोक दिया गया।",
    review: "कोड समीक्षा के कारण रन रोक दिया गया।",
    verification: "सुधार के बाद भी सत्यापन जाँच विफल रही।",
    interrupted: "रन बीच में रुक गया।",
    minutesLabel: "समय सीमा (मिनट)",
    stepsLabel: "चरणों की सीमा",
  },
};

const stopPatterns = [
  ["time", /^Stopped after (\d+) minutes: the time limit was reached\.$/u],
  ["steps", /^Stopped after (\d+) turns: the step limit was reached\.$/u],
  ["progress", /^Stopped(?:: the same (?:error|tool call|verification failure) \((.*?)\)|: repeating cycle of tool calls \[(.*?)\]|: repeated zero-diff edits on "([^"]+)"| after \d+ model turns without source progress)/u],
  ["review", /^Stopped: (?:the self-review could not be completed \(([^)]+)\)|(?:the )?self-review\b)/u],
  ["verification", /^Stopped: (?:verification still fails after \d+ repair attempt\(s\): ([^\r\n]+)|the checks still fail after the self-review fix \(([^)]+)\))/u],
  ["interrupted", /^Stopped: this process lost the run lease\b|^Stopped: the inbox finalization cutoff could not be recorded\b/u],
] as const;

export function formatCodingStopNotice(text: string, language = "en", reason?: string): string {
  const copy = Object.hasOwn(stopCopy, language) ? stopCopy[language as CompanyChatLanguage] : stopCopy.en;
  const raw = text.trim();
  if (reason === "budget_exhausted" || /^(?:Stopped:\s*)?(?:budget_exhausted$|A2A_(?:TOKEN|COST|DAILY)_QUOTA_EXCEEDED\b)/u.test(raw)) {
    const sentenceEnd = copy.budget.search(/[.。।]/u) + 1;
    return chatNotice(copy.budget.slice(0, sentenceEnd), copy.budget.slice(sentenceEnd).trim());
  }

  for (const [key, pattern] of stopPatterns) {
    const match = raw.match(pattern);
    if (!match) continue;
    const detail = match.slice(1).find(Boolean);
    if (key === "time" || key === "steps") {
      const label = key === "time" ? copy.minutesLabel : copy.stepsLabel;
      return chatNotice(copy[key], "- **" + label + "** · " + new Intl.NumberFormat(Object.hasOwn(stopCopy, language) ? language : "en").format(Number(detail)));
    }
    return chatNotice(copy[key], detail ? chatNoticeCode(detail) : "");
  }

  return raw.startsWith("Stopped: ") ? chatNotice(copy.stopped, chatNoticeCode(raw.slice("Stopped: ".length))) : text;
}
