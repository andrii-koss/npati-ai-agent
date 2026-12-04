import type { ChatRequest, ChatResult } from "@npati/omniroute-adapter";

type Chat = (request: ChatRequest) => Promise<ChatResult>;

const INSTRUCTION = "Write the web search query for the user's request: only the subject to look up, as a person would type it "
  + "into a search engine, 2 to 8 words, in the language of the request, keeping names exactly as written. Leave out "
  + "instructions such as analyse, research, report, summary or briefly. Return only the query: no quotes, no explanation.";

/**
 * A search query written by the model, for when a web search for the request found nothing. The words removed by
 * `researchSearchQuery` cover the chat languages; this covers everything else (other languages, unusual wording).
 * Undefined when the model fails or gives nothing better than the query already searched.
 */
export async function modelSearchQuery(chat: Chat, base: Omit<ChatRequest, "messages">, request: string, searched: string): Promise<string | undefined> {
  try {
    const result = await chat({
      ...base,
      reasoningMode: "disabled",
      maxOutputTokens: 60,
      messages: [{ role: "system", content: INSTRUCTION }, { role: "user", content: request.slice(0, 2_000) }],
    });
    const query = (result.content.split(/\r?\n/u).map((line) => line.trim()).find(Boolean) ?? "")
      .replace(/^(?:query|search query|запит)\s*:\s*/iu, "")
      .replace(/^[\s"'«“„`*]+|[\s"'»”`*.]+$/gu, "")
      .replace(/[—–]/gu, " ")
      .replace(/\s+/gu, " ")
      .trim()
      .slice(0, 160);
    if (!/\p{L}{2}/u.test(query)) return undefined;
    return query.toLocaleLowerCase() === searched.trim().toLocaleLowerCase() ? undefined : query;
  } catch {
    return undefined;
  }
}
