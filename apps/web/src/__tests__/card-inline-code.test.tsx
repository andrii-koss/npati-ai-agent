// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { ChatMessageContent } from "../ChatMessageContent";
import { formatCardDraft } from "../chat-card-format";

// V6 step 12: an automation card showed the cron `30 18 * * *` as "30 18 *": italics ran inside the code span.
it("keeps code spans verbatim in cards while emphasis still works outside them", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
  await act(async () => root.render(<ChatMessageContent content={"```card:V6TEST план постів\n**Розклад:** `30 18 * * *` and `0 9 * * 1`\nPlain *italic* text\n```"} />));
  const codes = [...host.querySelectorAll("code")].map(node => node.textContent);
  expect(codes).toEqual(["30 18 * * *", "0 9 * * 1"]);
  expect(host.querySelector("em")?.textContent).toBe("italic");
  expect(host.querySelector("strong")?.textContent).toBe("Розклад:");
  await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals();
});

it.each([
  ["en", "Subject:"], ["uk", "Тема:"], ["de", "Betreff:"], ["fr", "Objet :"],
  ["es", "Asunto:"], ["it", "Oggetto:"], ["pl", "Temat:"], ["pt", "Assunto:"],
  ["nl", "Onderwerp:"], ["tr", "Konu:"], ["ru", "Тема:"], ["zh", "主题："],
  ["ja", "件名："], ["ko", "제목:"], ["ar", "الموضوع:"], ["hi", "विषय:"],
])("emphasizes the %s subject while keeping a simple letter as prose", (_language, label) => {
  const body = "Hello!\n\nCould we meet next week?\n\nBest,\nAlex";
  const subject = label + " Project Aurora";
  expect(formatCardDraft(subject + "\n\n" + body)).toBe("**" + subject + "**\n\n" + body);
});

it("renders a saved plain status letter as an editable summary with its original wording", async () => {
  const subject = "Тема: Minimalist Website - що зроблено і в якому стані";
  const details = [
    "Створено сайт на HTML/CSS: шапка з логотипом, перший екран і контактна форма.",
    "На сайті є каталог із п’яти букетів, а також кнопка завантаження таблиці CSV.",
    "Щодо бази даних: базу створено й підключено до проєкту. Таблиць у ній поки немає.",
    "Рекомендації: завантажувати фото у JPEG або WebP, а відео у форматі MP4.",
  ];
  const paragraphs = [subject, "Добрий день!", "Коротко про стан проєкту.", ...details, "З повагою,\n[Ваше ім’я]"];
  const content = ["```card:Лист про проєкт", paragraphs.join("\n\n"), "```"].join("\n");
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  document.body.append(host);
  try {
    await act(async () => root.render(<ChatMessageContent content={content} />));
    const editor = host.querySelector(".editable-card-body[contenteditable=true]");
    expect(editor?.querySelector("p > strong")?.textContent).toBe(subject);
    expect([...editor!.querySelectorAll("ul li")].map(item => item.textContent)).toEqual(details);
    expect([...editor!.querySelectorAll("li strong")].map(item => item.textContent)).toEqual([
      "Створено сайт на HTML/CSS:", "Щодо бази даних:", "Рекомендації:",
    ]);
    expect([...editor!.querySelectorAll("p")].slice(1).map(item => item.textContent)).toEqual([
      "Добрий день!", "Коротко про стан проєкту.", "З повагою,", "[Ваше ім’я]",
    ]);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
