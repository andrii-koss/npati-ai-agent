import type { CompanyChatLanguage, SpreadsheetProgressEvent } from "@npati/shared";

type SpreadsheetProgressCopy = Record<SpreadsheetProgressEvent["step"] | "history", string>;

export const spreadsheetProgressCopy: Record<CompanyChatLanguage, SpreadsheetProgressCopy> = {
  en: { read: "Opening spreadsheet", analyze: "Analyzing spreadsheet", apply: "Applying changes", save: "Saving updated file", history: "Spreadsheet activity" },
  uk: { read: "Читання таблиці", analyze: "Аналіз таблиці", apply: "Внесення змін", save: "Збереження оновленого файлу", history: "Етапи роботи з таблицею" },
  fr: { read: "Ouverture du classeur", analyze: "Analyse du classeur", apply: "Application des modifications", save: "Enregistrement du fichier modifié", history: "Activité du classeur" },
  de: { read: "Tabelle öffnen", analyze: "Tabelle analysieren", apply: "Änderungen anwenden", save: "Aktualisierte Datei speichern", history: "Tabellenaktivität" },
  es: { read: "Apertura de la hoja de cálculo", analyze: "Análisis de la hoja de cálculo", apply: "Aplicación de cambios", save: "Guardado del archivo actualizado", history: "Actividad de la hoja de cálculo" },
  it: { read: "Apertura del foglio di calcolo", analyze: "Analisi del foglio di calcolo", apply: "Applicazione delle modifiche", save: "Salvataggio del file aggiornato", history: "Attività del foglio di calcolo" },
  pl: { read: "Otwieranie arkusza", analyze: "Analizowanie arkusza", apply: "Wprowadzanie zmian", save: "Zapisywanie zaktualizowanego pliku", history: "Aktywność arkusza" },
  pt: { read: "Abertura da planilha", analyze: "Análise da planilha", apply: "Aplicação das alterações", save: "Salvamento do arquivo atualizado", history: "Atividade da planilha" },
  nl: { read: "Spreadsheet openen", analyze: "Spreadsheet analyseren", apply: "Wijzigingen toepassen", save: "Bijgewerkt bestand opslaan", history: "Spreadsheetactiviteit" },
  tr: { read: "E-tablo açılıyor", analyze: "E-tablo inceleniyor", apply: "Değişiklikler uygulanıyor", save: "Güncellenen dosya kaydediliyor", history: "E-tablo işlemleri" },
  ru: { read: "Чтение таблицы", analyze: "Анализ таблицы", apply: "Внесение изменений", save: "Сохранение обновлённого файла", history: "Этапы работы с таблицей" },
  zh: { read: "打开电子表格", analyze: "分析电子表格", apply: "应用更改", save: "保存更新后的文件", history: "电子表格处理记录" },
  ja: { read: "スプレッドシートを開いています", analyze: "スプレッドシートを分析しています", apply: "変更を適用しています", save: "更新したファイルを保存しています", history: "スプレッドシートの処理履歴" },
  ko: { read: "스프레드시트 여는 중", analyze: "스프레드시트 분석 중", apply: "변경 사항 적용 중", save: "수정된 파일 저장 중", history: "스프레드시트 작업 기록" },
  ar: { read: "فتح جدول البيانات", analyze: "تحليل جدول البيانات", apply: "تطبيق التغييرات", save: "حفظ الملف المحدّث", history: "خطوات العمل على جدول البيانات" },
  hi: { read: "स्प्रेडशीट खोल रहे हैं", analyze: "स्प्रेडशीट का विश्लेषण कर रहे हैं", apply: "बदलाव लागू कर रहे हैं", save: "अपडेट की गई फ़ाइल सहेज रहे हैं", history: "स्प्रेडशीट गतिविधि" },
};
