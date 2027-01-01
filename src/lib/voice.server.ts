import { GatewayError, generateSpeech, transcribeAudio } from "@lovable.dev/ai-gateway";

import { cartTotal, type CartLine } from "@/game/sim/cart";
import { MISSING_IDS, missingName } from "@/game/sim/missing";
import { sellerSentence, type SellerName, type SellerSpeech } from "@/game/sim/phrases";
import { buildAnnouncementScript, type RadioAnnouncementPayload } from "@/game/sim/radio";
import { politeTotal } from "@/game/sim/receipt";

const UNAVAILABLE = "Ovozli xizmat hozircha ishlamayapti. Birozdan keyin urinib ko‘ring.";

function isGatewayConfigured(): boolean {
  return Boolean(process.env["LOVABLE_API_KEY"]?.trim());
}

function report(error: unknown) {
  if (error instanceof GatewayError) {
    if (error.code === "configuration_error") return;
    console.error("voice gateway error", error.code, error.httpStatus, error.ids);
  } else {
    console.error("voice error", error);
  }
}

export async function transcribe(file: File): Promise<{ text: string; error: string | null }> {
  if (!isGatewayConfigured()) return { text: "", error: UNAVAILABLE };
  try {
    const result = await transcribeAudio({
      model: "openai/gpt-transcribe",
      file,
      prompt:
        "O‘zbek tilida, lotin yozuvida. Do‘kon buyurtmasi: olma, banan, uzum, non, sut, qahva, choy, yorma, suv, shokolad, kitob, hisoblang. " +
        `Do‘konda yo‘q narsalar ham so‘ralishi mumkin: ${MISSING_IDS.map(missingName).join(", ")}.`,
    });
    const text = typeof result === "string" ? result : result.text;
    return { text: text.slice(0, 300), error: null };
  } catch (error) {
    report(error);
    return { text: "", error: UNAVAILABLE };
  }
}

type Voice = "Kore" | "Puck" | "Aoede";

const SELLER_VOICES: Record<SellerName, Voice> = { Jasur: "Puck", Dilnoza: "Aoede" };

async function speak(sentence: string, voiceName: Voice): Promise<{ audio: string | null }> {
  if (!isGatewayConfigured()) return { audio: null };
  try {
    const speech = await generateSpeech({
      model: "google/gemini-3.8-flash-tts",
      contents: [{ role: "user", parts: [{ text: sentence }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
      },
    });
    return { audio: Buffer.from(await speech.arrayBuffer()).toString("base64") };
  } catch (error) {
    report(error);
    return { audio: null };
  }
}

/** Gaplar serverda tuziladi: brauzer istalgan matnni ovozlashtira olmaydi. */
export const sayTotal = (lines: CartLine[]) => speak(politeTotal(cartTotal(lines)), "Kore");

export const saySeller = (speech: SellerSpeech) =>
  speak(sellerSentence(speech), SELLER_VOICES[speech.seller]);

export const sayAnnouncementFallback = (payload: RadioAnnouncementPayload) =>
  speak(buildAnnouncementScript(payload), "Aoede");
