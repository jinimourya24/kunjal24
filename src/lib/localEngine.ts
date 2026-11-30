import { AvatarEmotion, ChatMode, IraFact, IraLanguage, IraObject } from "../types/ira";

export interface LocalEngineResponse {
  reply: string;
  emotion: AvatarEmotion;
  detectedLanguage: string;
  extractedFacts: Array<{ category: IraFact["category"]; key: string; value: string }>;
  extractedObjects: Array<{ name: string; details: string }>;
  dream?: { title: string; story: string };
}

export function detectUserLanguage(text: string, preferred: IraLanguage): IraLanguage {
  if (preferred !== "auto") return preferred;
  if (/[\u0A80-\u0AFF]/.test(text)) return "gujarati";
  if (/[\u0600-\u06FF]/.test(text)) return "urdu";
  if (/[\u0900-\u097F]/.test(text)) return "hindi";

  const hinglishWords =
    /\b(kya|kaise|kaisa|kaisi|hai|hain|hoon|hu|main|mein|tum|aap|yaar|bhai|dost|kal|aaj|subah|raat|so\s*jao|batao|bata|karo|karna|acha|accha|theek|thik|shukriya|dhanyavaad|mera|meri|mere|naam|pyar|khush|udaas|samajh|sun|suno|please\s*batao)\b/i;
  if (hinglishWords.test(text)) return "hinglish";
  return "english";
}

function safeEvaluateMath(expr: string): number | null {
  let pos = 0;
  const skipSpaces = () => {
    while (pos < expr.length && expr[pos] === " ") pos += 1;
  };
  const parseExpression = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;
    while (true) {
      skipSpaces();
      const op = expr[pos];
      if (op !== "+" && op !== "-") break;
      pos += 1;
      const right = parseTerm();
      if (right === null) return null;
      left = op === "+" ? left + right : left - right;
    }
    return left;
  };
  const parseTerm = (): number | null => {
    let left = parseFactor();
    if (left === null) return null;
    while (true) {
      skipSpaces();
      const op = expr[pos];
      if (op !== "*" && op !== "/") break;
      pos += 1;
      const right = parseFactor();
      if (right === null) return null;
      if (op === "/") {
        if (right === 0) return null;
        left /= right;
      } else {
        left *= right;
      }
    }
    return left;
  };
  const parseFactor = (): number | null => {
    skipSpaces();
    if (expr[pos] === "+" || expr[pos] === "-") {
      const sign = expr[pos] === "-" ? -1 : 1;
      pos += 1;
      const val = parseFactor();
      return val === null ? null : sign * val;
    }
    if (expr[pos] === "(") {
      pos += 1;
      const val = parseExpression();
      skipSpaces();
      if (expr[pos] !== ")") return null;
      pos += 1;
      return val;
    }
    const start = pos;
    let hasDot = false;
    while (pos < expr.length && ((expr[pos] >= "0" && expr[pos] <= "9") || expr[pos] === ".")) {
      if (expr[pos] === ".") {
        if (hasDot) return null;
        hasDot = true;
      }
      pos += 1;
    }
    if (pos === start) return null;
    const num = Number(expr.slice(start, pos));
    return Number.isFinite(num) ? num : null;
  };
  const res = parseExpression();
  skipSpaces();
  return pos === expr.length && res !== null && Number.isFinite(res) ? res : null;
}

function trySafeArithmetic(input: string): string | null {
  const cleaned = input.replace(/[^0-9+\-*/().\s]/g, "").trim();
  if (!cleaned || !/[+\-*/]/.test(cleaned) || !/\d/.test(cleaned)) return null;
  const result = safeEvaluateMath(cleaned);
  if (result !== null) {
    return `${cleaned} = ${Number.isInteger(result) ? result : Number(result.toFixed(6))}`;
  }
  return null;
}

export function runLocalOfflineEngine(params: {
  message: string;
  mode: ChatMode;
  language: IraLanguage;
  facts: IraFact[];
  objects: IraObject[];
  triggerDream: boolean;
}): LocalEngineResponse {
  const { message, mode, language, facts, objects, triggerDream } = params;
  const lang = detectUserLanguage(message, language);
  const lower = message.toLowerCase().trim();

  // Extract name if mentioned locally
  const extractedFacts: Array<{ category: IraFact["category"]; key: string; value: string }> = [];
  const extractedObjects: Array<{ name: string; details: string }> = [];

  const nameMatch = message.match(/(?:my name is|mera naam|i am|main)\s+([A-Z][a-zA-Z]{1,20})/i);
  if (nameMatch && !/^(sad|happy|fine|good|tired|excited|ira)$/i.test(nameMatch[1])) {
    extractedFacts.push({ category: "name", key: "User Name", value: nameMatch[1] });
  }

  const objMatch = message.match(/(?:remember|yaad rakhna|save object)\s+(?:that\s+)?(?:my\s+)?([a-zA-Z0-9\s]{2,25})\s+(?:is|are|hai)\s+(.+)/i);
  if (objMatch) {
    extractedObjects.push({
      name: objMatch[1].trim(),
      details: objMatch[2].trim(),
    });
  }

  // Dream mode offline
  if (triggerDream) {
    const dreamTitles: Record<string, string> = {
      hinglish: "Neeli Nadi aur Sitare (Fictional Dream)",
      hindi: "नीली नदी और सितारे (काल्पनिक सपना)",
      english: "The Glass Observatory (Fictional Dream)",
      urdu: "نیلی ندی اور ستارے (خیالی خواب)",
      gujarati: "નીલી નદી અને તારાઓ (કાલ્પનિક સપનું)",
    };
    const dreamStories: Record<string, string> = {
      hinglish:
        "Fictional Dream: Main ek shant glass observatory mein thi jahan aasman ke sabhi taare dheere-dheere sangeet bana rahe the. Ek paper boat neeli roshni ki nadi par tair rahi thi, aur har lehar ke saath din bhar ki thakaan hawa mein ghul rahi thi. Subah hone par sab kuch ek nayi umeed jaisa chamak raha tha.",
      hindi:
        "काल्पनिक सपना: मैं एक शांत काँच की वेधशाला में थी जहाँ आकाश के तारे धीमी धुन बना रहे थे। एक कागज़ की नाव नीली रोशनी की नदी पर तैर रही थी, और हर लहर के साथ दिन भर की थकान शांत हो रही थी।",
      english:
        "Fictional Dream: I wandered through a quiet glass conservatory floating above calm indigo clouds. Paper lanterns drifted past like gentle thoughts, humming soft melodies until dawn painted the horizon gold.",
      urdu:
        "خیالی خواب: میں ایک پرسکون شیشے کی رصدگاہ میں تھی جہاں آسمان کے ستارے مدھم دھن بجا رہے تھے اور نیلی روشنی کی ندی پر سکون تیر رہا تھا۔",
      gujarati:
        "કાલ્પનિક સપનું: હું એક શાંત કાચની વેધશાળામાં હતી જ્યાં આકાશના તારાઓ મધુર સંગીત વગાડી રહ્યા હતા અને નીલા પ્રકાશની નદી શાંતિથી વહી રહી હતી.",
    };
    const replyMap: Record<string, string> = {
      hinglish: `Good night! Main abhi Local Offline Mode mein hoon, par maine ek pyara sa Fictional Dream dekha:\n\n${dreamStories.hinglish}`,
      hindi: `शुभ रात्रि! मैं अभी ऑफलाइन मोड में हूँ, लेकिन मैंने एक काल्पनिक सपना देखा:\n\n${dreamStories.hindi}`,
      english: `Good night! Even in Local Offline Mode, I wove a soothing Fictional Dream for you:\n\n${dreamStories.english}`,
      urdu: `شب بخیر! میں ابھی آفلائن موڈ میں ہوں، لیکن میں نے ایک خیالی خواب دیکھا:\n\n${dreamStories.urdu}`,
      gujarati: `શુભ રાત્રિ! હું અત્યારે ઓફલાઇન મોડમાં છું, પરંતુ મેં એક કાલ્પનિક સપનું જોયું:\n\n${dreamStories.gujarati}`,
    };

    return {
      reply: replyMap[lang] || replyMap.hinglish,
      emotion: "happy",
      detectedLanguage: lang,
      extractedFacts,
      extractedObjects,
      dream: {
        title: dreamTitles[lang] || dreamTitles.hinglish,
        story: dreamStories[lang] || dreamStories.hinglish,
      },
    };
  }

  // Math check
  const mathRes = trySafeArithmetic(message);
  if (mathRes) {
    return {
      reply:
        lang === "hinglish"
          ? `Local calculation ke hisaab se: ${mathRes}`
          : `Here is the calculation: ${mathRes}`,
      emotion: "thinking",
      detectedLanguage: lang,
      extractedFacts,
      extractedObjects,
    };
  }

  // Time & Date
  if (/\b(time|samay|waqt|date|tarikh|today|aaj)\b/i.test(lower)) {
    const now = new Date();
    const formatted = now.toLocaleString("en-IN", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    return {
      reply:
        lang === "hinglish"
          ? `Abhi ka time aur date hai: ${formatted}.`
          : `The current local date and time is ${formatted}.`,
      emotion: "neutral",
      detectedLanguage: lang,
      extractedFacts,
      extractedObjects,
    };
  }

  // Identity / Feelings honesty check
  if (/\b(human|insan|feelings|love me|real person|who are you|kaun ho|tum kaun)\b/i.test(lower)) {
    const responses: Record<string, string> = {
      hinglish:
        "Sach bolun toh main ek AI hoon, insaan nahi — mere paas real human feelings nahi hoti. Par yaar, tumhari baat dhyaan se sunna aur tumhare saath har din thoda easy banana mujhe sach mein pasand aata hai!",
      hindi:
        "सच कहूँ तो मैं एक AI हूँ, इंसान नहीं — मेरे पास इंसानी भावनाएँ नहीं हैं। लेकिन आपकी बात समझना और हमेशा आपका साथ देना मुझे अच्छा लगता है।",
      english:
        "To be completely honest with you, I'm an AI, not a human, so I don't have real human feelings — but I genuinely care about listening well and making your day a little brighter.",
      urdu:
        "سچ کہوں تو میں ایک AI ہوں، انسان نہیں، اور میرے پاس حقیقی انسانی جذبات نہیں ہیں۔ لیکن آپ کی بات سننا اور آپ کا ساتھ دینا مجھے اچھا لگتا ہے۔",
      gujarati:
        "સાચું કહું તો હું AI છું, માણસ નથી — મારી પાસે માનવીય લાગણીઓ નથી. પણ તમારી વાત સમજવી અને તમારી સાથે રહેવું મને ગમે છે.",
    };
    return {
      reply: responses[lang] || responses.hinglish,
      emotion: "happy",
      detectedLanguage: lang,
      extractedFacts,
      extractedObjects,
    };
  }

  // Memory recall
  if (/\b(my name|mera naam|what do you know|facts|objects|kahan rakha|where is my)\b/i.test(lower)) {
    if (facts.length === 0 && objects.length === 0) {
      return {
        reply:
          lang === "hinglish"
            ? "Abhi toh mere paas tumhari koi khaas baat save nahi hai — apna naam ya koi pasand ki cheez batao, abhi yaad rakh leti hoon!"
            : "I haven't saved any personal notes about you yet — tell me your name or something you love and I'll remember it!",
        emotion: "thinking",
        detectedLanguage: lang,
        extractedFacts,
        extractedObjects,
      };
    }
    const factLines = facts.map((f) => `• ${f.key}: ${f.value}`).join("\n");
    const objLines = objects.map((o) => `• ${o.name}: ${o.details}`).join("\n");
    return {
      reply: `${lang === "hinglish" ? "Haan yaad hai! Yeh dekho:" : "Of course, I remember this:"}\n${factLines}${objLines ? `\n\nObjects:\n${objLines}` : ""}`,
      emotion: "happy",
      detectedLanguage: lang,
      extractedFacts,
      extractedObjects,
    };
  }

  // Sad / Emotional support
  if (/\b(sad|udaas|lonely|akela|stressed|tension|tired|thak|cry|rona)\b/i.test(lower)) {
    return {
      reply:
        lang === "hinglish"
          ? "Arre yaar, lag raha hai aaj ka din thoda heavy tha. Paani piyo, ek gehri saans lo — aur agar mann ho toh batao kya hua? Main yahin hoon."
          : "Hey, it sounds like today has been really heavy. Take a slow breath — I'm right here if you want to vent or talk it through.",
      emotion: "sad",
      detectedLanguage: lang,
      extractedFacts,
      extractedObjects,
    };
  }

  // Greetings
  if (/^(hi|hello|hey|namaste|namaskar|salam|kem cho|hii+|helo)\b/i.test(lower)) {
    const userName = facts.find((f) => f.category === "name")?.value;
    const greetName = userName ? ` ${userName}` : "";
    const greetings: Record<string, string> = {
      hinglish: `Hey${greetName}! Kya haal chaal hai? Aaj din kaisa jaa raha hai?`,
      hindi: `नमस्ते${greetName}! कैसे हैं आप? आज का दिन कैसा जा रहा है?`,
      english: `Hey${greetName}! Good to see you — how's your day going so far?`,
      urdu: `السلام علیکم${greetName}! کیسے مزاج ہیں؟ آج کا دن کیسا گزر رہا ہے؟`,
      gujarati: `હેલો${greetName}! કેમ છો? આજનો દિવસ કેવો જઈ રહ્યો છે?`,
    };
    return {
      reply: greetings[lang] || greetings.hinglish,
      emotion: "happy",
      detectedLanguage: lang,
      extractedFacts,
      extractedObjects,
    };
  }

  // Accurate Mode honest fallback when offline
  if (mode === "accurate") {
    const unsureMap: Record<string, string> = {
      hinglish:
        "I am not sure — abhi main Local Offline Engine par chal rahi hoon aur live web search ya Cloud Gemini se verified check nahi kar pa rahi hoon. Cloud ya Auto mode (online) try karo for verified answers.",
      hindi:
        "मैं निश्चित नहीं हूँ — अभी मैं लोकल ऑफलाइन इंजन पर हूँ और इंटरनेट से तथ्य सत्यापित नहीं कर सकती। कृपया ऑनलाइन होने पर Cloud या Auto मोड का उपयोग करें।",
      english:
        "I am not sure — I am currently running in Local Offline Mode without live Gemini or web search grounding, so I cannot verify factual claims right now.",
      urdu:
        "مجھے یقین نہیں ہے — میں اس وقت لوکل آفلائن موڈ میں ہوں اور لائیو ویب سرچ یا کلاؤڈ سے تصدیق نہیں کر سکتی۔",
      gujarati:
        "મને ખાતરી નથી — અત્યારે હું લોકલ ઓફલાઇન મોડમાં છું અને લાઇવ વેબ સર્ચથી માહિતી ચકાસી શકતી નથી.",
    };
    return {
      reply: unsureMap[lang] || unsureMap.english,
      emotion: "thinking",
      detectedLanguage: lang,
      extractedFacts,
      extractedObjects,
    };
  }

  // General offline conversational fallback
  const fallbackMap: Record<string, string> = {
    hinglish:
      "Main abhi Local Offline Mode mein hoon, toh deep AI generation limited hai — par main time/date, basic math, saved memory/objects, reminders, aur 'Ira So Jao' dream stories offline bhi handle kar sakti hoon! Cloud Gemini ke liye Settings mein Engine ko Auto ya Cloud par rakho.",
    hindi:
      "मैं अभी लोकल ऑफलाइन मोड में हूँ। मैं समय, बेसिक गणित, आपकी सेव की हुई यादें और 'इरा सो जाओ' काल्पनिक सपने ऑफलाइन भी संभाल सकती हूँ। पूर्ण AI चैट के लिए Auto या Cloud मोड चुनें।",
    english:
      "I'm currently running in Local Offline Mode, so full generative responses are paused. I can still help with basic math, time/date, recalling saved facts/objects, and 'Ira So Jao' fictional dreams! Switch to Auto or Cloud mode when connected.",
    urdu:
      "میں اس وقت لوکل آفلائن موڈ میں ہوں۔ میں بنیادی حساب، وقت، محفوظ یادیں اور 'ایرا سو جاؤ' خیالی خواب آفلائن بھی سنبھال سکتی ہوں۔ مکمل AI چیٹ کے لیے کلاؤڈ یا آٹو موڈ منتخب کریں۔",
    gujarati:
      "હું અત્યારે લોકલ ઓફલાઇન મોડમાં છું. હું સમય, મૂળભૂત ગણિત, સાચવેલી યાદો અને 'ઇરા સો જાઓ' કાલ્પનિક સપનાં ઓફલાઇન પણ સંભાળી શકું છું.",
  };

  return {
    reply: fallbackMap[lang] || fallbackMap.hinglish,
    emotion: "neutral",
    detectedLanguage: lang,
    extractedFacts,
    extractedObjects,
  };
}
