import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import { MemoryRouter } from "react-router";
import { formatVisualReviewNotice, researchSourceLabels } from "@npati/shared";
import { ChatMessageContent } from "../ChatMessageContent";
import { FloatingNotice } from "../business-workspace-cards";

it.each(Object.entries(researchSourceLabels))("renders a saved sourced brief with bold labels and source links (%s)", (_language, sources) => {
  const card = [
    "```card:Hostkoss - короткий звід",
    "Що це: тестовий опис сервісу.",
    "",
    "Основні послуги: хостинг і домени.",
    "",
    "Обмеження аналізу: дані зі стислих описів.",
    "```",
  ].join("\n");
  const html = renderToStaticMarkup(<ChatMessageContent content={card + "\n\n" + sources + ":\n- [Опис сервісу](https://example.org/service)"} />);
  expect(html).toContain("<strong>Що це:</strong> тестовий опис сервісу.");
  expect(html).toContain('<ul class="chat-message-list"><li><strong>Основні послуги:</strong> хостинг і домени.</li>');
  expect(html).toContain("<strong>Обмеження аналізу:</strong> дані зі стислих описів.");
  expect(html).toContain('href="https://example.org/service');
  expect(html).toContain(sources + ":");
  expect(html).not.toContain('class="editable-content-card"');
  const draft = renderToStaticMarkup(<ChatMessageContent content={card} />);
  expect(draft).toContain('class="editable-content-card"');
});

it("renders new and saved visual reviews with a bold verdict, separate findings and a note", () => {
  const minorDifferences = ["The logo is slightly lighter.", "Letter spacing is tighter.", "The logo sits farther to the left."];
  const saved = "Preview працює; візуальна перевірка референсу пройшла. Бізнес-функції потребують окремих сценарних перевірок. Дрібні відмінності: " + minorDifferences.join("; ");
  const current = formatVisualReviewNotice("uk", { status: "passed", differences: [], minorDifferences });
  for (const content of [saved, current]) {
    const html = renderToStaticMarkup(<ChatMessageContent content={content} />);
    expect(html).toContain("<strong>Попередній перегляд (Preview) працює. Візуальну перевірку за референсом пройдено.</strong>");
    expect(html).toContain("<strong>Дрібні відмінності</strong>");
    expect(html).toContain('<ul class="chat-message-list">' + minorDifferences.map(item => `<li>${item}</li>`).join("") + "</ul>");
    expect(html).toContain('<div class="chat-message-note"><div>Бізнес-функції потребують окремих сценарних перевірок.</div></div>');
  }
  const codeExample = renderToStaticMarkup(<ChatMessageContent content={"```text\n" + saved + "\n```"} />);
  expect(codeExample).not.toContain('class="chat-message-list"');
});

// The final reply of a coding run is Markdown: a bold result line, short sections with bullets, file names in
// backticks and a closing note. The chat showed the raw "- ", "> " and backticks as one block of text.
it("renders a structured agent reply as headings, lists, a note and inline code", () => {
  const reply = [
    "**Сайт кав'ярні готовий.**",
    "",
    "### Що зроблено",
    "- Меню в `app.js`",
    "- Форма бронювання",
    "",
    "1. Відкрийте Preview",
    "2. Додайте товар",
    "",
    "> **Припущення:** назви є прикладами.",
  ].join("\n");
  const html = renderToStaticMarkup(<ChatMessageContent content={reply} />);
  expect(html).toContain("<strong>Сайт кав&#x27;ярні готовий.</strong>");
  expect(html).toContain("<h3>Що зроблено</h3>");
  expect(html).toContain('<ul class="chat-message-list"><li>Меню в <code class="chat-inline-code">app.js</code></li><li>Форма бронювання</li></ul>');
  expect(html).toContain('<ol class="chat-message-list"><li>Відкрийте Preview</li><li>Додайте товар</li></ol>');
  expect(html).toContain('<div class="chat-message-note"><div><strong>Припущення:</strong> назви є прикладами.</div></div>');
  expect(html).not.toMatch(/>- |&gt; |`/);
});

it("keeps bold text at the start of a line out of list detection", () => {
  const html = renderToStaticMarkup(<ChatMessageContent content={"**Готово** без списку"} />);
  expect(html).not.toContain("<ul");
});

it("renders the company offer with a bold intro and two ways to reply", () => {
  const offer = "Щоб створити сайт, спершу потрібна компанія: кожен проєкт належить компанії. Я можу створити її просто зараз. Відповідайте «так» або вкажіть назву, наприклад «так, Пекарня Світанок». Я оберу її в цьому чаті й одразу почну створювати сайт.";
  const html = renderToStaticMarkup(<ChatMessageContent content={offer} />);
  expect(html).toContain("<strong>Щоб створити сайт, спершу потрібна компанія.</strong>");
  expect(html).toContain('<ul class="chat-message-list"><li><strong>Без назви</strong>');
  expect(html).toContain("<li><strong>З назвою</strong>");
  expect(html).toContain("«так, Пекарня Світанок»");
});

it("reformats a saved Japanese company offer to match a new localized offer", () => {
  const offer = "ウェブサイトを作成するには、まず会社が必要です（プロジェクトは会社に属します）。今すぐ作成できます。「はい」と返信するか、「はい、朝焼けベーカリー」のように名前を指定してください。このチャットで会社を選択し、すぐにウェブサイトの作成を始めます。";
  const html = renderToStaticMarkup(<ChatMessageContent content={offer} />);
  expect(html).toContain("<strong>ウェブサイトを作成するには、まず会社が必要です。</strong>");
  expect(html).toContain("<li><strong>名前を指定する場合</strong>");
  expect(html).toContain("「はい、朝焼けベーカリー」");
});

it("renders credit notices as a summary, a list of amounts and an upgrade link", () => {
  const saved = "Доступний залишок у кредитах Npati становить 1. Для цього запиту потрібно щонайменше 6. Спробуйте скоротити запит або почніть новий чат. [Перейдіть на вищий тариф](/settings/billing) або підключіть власну AI-модель.";
  const current = "Доступний залишок у кредитах Npati становить **1**. Для цього запиту потрібно щонайменше **6**. Спробуйте скоротити запит або почніть новий чат.\n\n[**Перейдіть на вищий тариф**](/settings/billing) або підключіть власну AI-модель.";
  const link = '<a href="/settings/billing" class="chat-credit-upgrade-link">Перейдіть на вищий тариф</a>';
  for (const content of [current, saved]) {
    const html = renderToStaticMarkup(<ChatMessageContent content={content} />);
    expect(html).toContain("<strong>Для цього запиту бракує кредитів Npati.</strong>");
    expect(html).toContain('<ul class="chat-message-list"><li><strong>Доступний залишок</strong> - <strong>1</strong>.');
    expect(html).toContain("<li><strong>Мінімум для запуску</strong> - <strong>6</strong>.");
    expect(html).toContain(link);
  }
  const notice = renderToStaticMarkup(<MemoryRouter><FloatingNotice message={current} /></MemoryRouter>);
  expect(notice).toContain('<ul class="chat-message-list">');
  expect(notice).toContain("<strong>6</strong>");
  expect(notice).toContain(link);
  const defaultLink = renderToStaticMarkup(<ChatMessageContent content="[Тарифи](/settings/billing)" />);
  expect(defaultLink).toContain('class="chat-internal-link"');
});

it("keeps Arabic digits, the localized list and the upgrade link for saved credit notices", () => {
  const saved = "لديك **١** من أرصدة Npati المتاحة. يتطلب هذا الطلب **١٬٢٣٤** على الأقل. اختصر الطلب أو ابدأ محادثة جديدة.\n\n[**رقِّ خطتك**](/settings/billing) أو اربط نموذج الذكاء الاصطناعي الخاص بك.";
  const html = renderToStaticMarkup(<ChatMessageContent content={saved} />);
  expect(html).toContain("<strong>يتطلب هذا الطلب مزيدًا من أرصدة Npati.</strong>");
  expect(html).toContain("<li><strong>الرصيد المتاح</strong> - <strong>١</strong>.");
  expect(html).toContain("<li><strong>الحد الأدنى للبدء</strong> - <strong>١٬٢٣٤</strong>.");
  expect(html).toContain('class="chat-credit-upgrade-link">رقِّ خطتك</a>');
});
