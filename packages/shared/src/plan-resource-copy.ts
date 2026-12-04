const copy: Record<string, readonly [string, string, string, string, string, string]> = {
  en: ["Companies", "Agents per company", "Projects", "Databases", "Unlimited", "You’ve reached a resource limit on your plan."],
  uk: ["Компанії", "Агенти в кожній компанії", "Проєкти", "Бази даних", "Без обмежень", "Досягнуто ліміту ресурсів за вашим тарифом."],
  ru: ["Компании", "Агенты в каждой компании", "Проекты", "Базы данных", "Без ограничений", "Достигнут лимит ресурсов вашего тарифа."],
  de: ["Unternehmen", "Agenten je Unternehmen", "Projekte", "Datenbanken", "Unbegrenzt", "Ein Ressourcenlimit Ihres Tarifs ist erreicht."],
  fr: ["Entreprises", "Agents par entreprise", "Projets", "Bases de données", "Illimité", "Vous avez atteint une limite de ressources de votre forfait."],
  es: ["Empresas", "Agentes por empresa", "Proyectos", "Bases de datos", "Sin límite", "Has alcanzado un límite de recursos de tu plan."],
  it: ["Aziende", "Agenti per azienda", "Progetti", "Database", "Illimitato", "Hai raggiunto un limite di risorse del tuo piano."],
  pl: ["Firmy", "Agenci w każdej firmie", "Projekty", "Bazy danych", "Bez limitu", "Osiągnięto limit zasobów Twojego planu."],
  pt: ["Empresas", "Agentes por empresa", "Projetos", "Bases de dados", "Sem limite", "Atingiu um limite de recursos do seu plano."],
  nl: ["Bedrijven", "Agenten per bedrijf", "Projecten", "Databases", "Onbeperkt", "U hebt een resourcelimiet van uw abonnement bereikt."],
  tr: ["Şirketler", "Şirket başına ajan", "Projeler", "Veritabanları", "Sınırsız", "Planınızdaki bir kaynak sınırına ulaştınız."],
  zh: ["公司", "每家公司的智能体", "项目", "数据库", "不限", "您已达到套餐的资源上限。"],
  ja: ["企業", "企業ごとのエージェント数", "プロジェクト", "データベース", "無制限", "プランのリソース上限に達しました。"],
  ko: ["회사", "회사당 에이전트", "프로젝트", "데이터베이스", "무제한", "요금제의 리소스 한도에 도달했습니다."],
  ar: ["الشركات", "الوكلاء لكل شركة", "المشاريع", "قواعد البيانات", "بلا حد", "بلغت أحد حدود الموارد في خطتك."],
  hi: ["कंपनियाँ", "प्रति कंपनी एजेंट", "प्रोजेक्ट", "डेटाबेस", "असीमित", "आप अपनी योजना की संसाधन सीमा तक पहुँच गए हैं।"],
};

export function planResourceCopy(language: string) {
  const [companies, agents, projects, databases, unlimited, exhausted] = copy[language] ?? copy.en!;
  return { companies, agents, projects, databases, unlimited, exhausted };
}
