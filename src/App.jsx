import { useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "memobox_ai_v3";
const DAY_MS = 86400000;

const ZONE_CONFIG = {
  0: { label: "Zone 0", days: 0, desc: "À ancrer / revient souvent" },
  1: { label: "Zone 1", days: 2, desc: "Tous les 2 jours" },
  2: { label: "Zone 2", days: 7, desc: "Toutes les semaines" },
  3: { label: "Zone 3", days: 14, desc: "Toutes les 2 semaines" },
  4: { label: "Zone 4", days: 30, desc: "Tous les mois" },
};
const MAX_ZONE = 4;

function uid() {
  return "id_" + Math.random().toString(36).slice(2, 10);
}

function shuffleArray(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeText(str, strictAccents = true) {
  let s = (str || "").toLowerCase().trim().replace(/[.,!?;:()"'«»]/g, "");
  if (!strictAccents) {
    s = s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d");
  } else {
    s = s.normalize("NFC");
  }
  return s.replace(/\s+/g, " ");
}

function createCard(raw, options = {}) {
  const isLanguage =
    raw.isLanguage !== undefined
      ? Boolean(raw.isLanguage)
      : Boolean(options.isLanguage);
  const defaultLang = isLanguage ? options.targetLang || "vi-VN" : "fr-FR";

  return {
    id: raw.id || uid(),
    isLanguage,
    front: {
      text: raw.front?.text || raw.front || "",
      lang: raw.front?.lang || raw.targetLang || defaultLang,
    },
    back: {
      text: raw.back?.text || raw.back || "",
      lang: raw.back?.lang || "fr-FR",
    },
    toneHint: isLanguage ? raw.toneHint || "" : "",
    hint: raw.hint || "",
    example: raw.example || "",
    isMinimalPair: isLanguage ? Boolean(raw.isMinimalPair) : false,
    bidirectional: raw.bidirectional !== false,
    progress: raw.progress || {
      frontToBack: { zone: 0, validated: false, nextReview: 0 },
      backToFront: { zone: 0, validated: false, nextReview: 0 },
      nextDirection: "frontToBack",
    },
  };
}

function createSentencePuzzle(raw, defaultLang = "vi-VN") {
  const tokens = Array.isArray(raw.tokens)
    ? raw.tokens.map((t) => String(t).trim()).filter(Boolean)
    : String(raw.targetSentence || raw.sentence || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean);

  const distractors = Array.isArray(raw.distractors)
    ? raw.distractors.map((d) => String(d).trim()).filter(Boolean)
    : [];

  const pool = shuffleArray([
    ...tokens.map((text, idx) => ({
      id: `t_${idx}_${uid()}`,
      text,
      isDistractor: false,
    })),
    ...distractors.slice(0, 3).map((text, idx) => ({
      id: `d_${idx}_${uid()}`,
      text,
      isDistractor: true,
    })),
  ]);

  const frenchPrompt = String(
    raw.french || raw.translation || raw.promptFr || ""
  ).trim();

  return {
    id: raw.id || uid(),
    lang: raw.lang || defaultLang,
    french: frenchPrompt,
    tokens,
    pool,
    toneHint: raw.toneHint || "",
  };
}

function getDefaultData() {
  return {
    decks: [
      {
        id: "deck_vi_north",
        title: "Vietnamien du Nord — Tons & bases",
        mode: "longTerm",
        selected: true,
        cards: [
          createCard(
            {
              front: "má",
              back: "maman (Nord) / joue",
              toneHint: "Thanh sắc — aigu montant (voix qui monte)",
              hint: "Lien familial proche ou zone du visage, ton montant",
              example: "Má ơi, con về rồi.",
              isMinimalPair: true,
              bidirectional: true,
            },
            { isLanguage: true, targetLang: "vi-VN" }
          ),
          createCard(
            {
              front: "mà",
              back: "mais / qui / dont",
              toneHint: "Thanh huyền — grave descendant doux",
              hint: "Mot de liaison ou relatif, voix grave qui descend doucement",
              example: "Cái này rẻ mà tốt.",
              isMinimalPair: true,
              bidirectional: true,
            },
            { isLanguage: true, targetLang: "vi-VN" }
          ),
          createCard(
            {
              front: "mả",
              back: "tombe / sépulture",
              toneHint: "Thanh hỏi — plongeant puis remontant",
              hint: "Lieu de sépulture, contour qui creuse puis remonte",
              example: "Thăm mả tổ tiên.",
              isMinimalPair: true,
              bidirectional: true,
            },
            { isLanguage: true, targetLang: "vi-VN" }
          ),
        ],
      },
      {
        id: "deck_space_basics",
        title: "Espace — Mécanique céleste",
        mode: "longTerm",
        selected: false,
        cards: [
          createCard(
            {
              front: "Point de Lagrange L2",
              back: "Position d'équilibre gravitationnel derrière la Terre vue du Soleil (idéal pour les télescopes infrarouges comme JWST)",
              hint: "Point d'équilibre à ~1,5 million de km côté nuit",
              example: "Le télescope James Webb orbite autour du point L2.",
              bidirectional: true,
            },
            { isLanguage: false }
          ),
          createCard(
            {
              front: "Vitesse de libération terrestre",
              back: "Environ 11,2 km/s (nécessaire pour quitter l'attraction terrestre sans propulsion continue)",
              hint: "Ordre de grandeur en km/s pour s'affranchir de la gravité terrestre",
              example: "À 11,2 km/s, l'énergie cinétique compense le puits gravitationnel.",
              bidirectional: true,
            },
            { isLanguage: false }
          ),
        ],
      },
    ],
    sentencePacks: [
      {
        id: "pack_vi_demo",
        title: "Vietnamien du Nord — Phrases d'exemple",
        puzzles: [
          createSentencePuzzle({
            lang: "vi-VN",
            french: "Maman, je suis rentré(e).",
            tokens: ["Má", "ơi,", "con", "về", "rồi."],
            distractors: ["chưa", "đi", "mà"],
            toneHint: "Pronom de modestie pour un enfant envers sa mère",
          }),
          createSentencePuzzle({
            lang: "vi-VN",
            french: "C'est pas cher et c'est bien.",
            tokens: ["Cái", "này", "rẻ", "mà", "tốt."],
            distractors: ["đắt", "không", "mả"],
            toneHint: "Opposition entre deux adjectifs courts",
          }),
        ],
      },
    ],
  };
}

function isCardMastered(card) {
  const f = card.progress.frontToBack;
  const b = card.progress.backToFront;
  if (!card.bidirectional) return f.validated && f.zone >= 1;
  return f.validated && b.validated && f.zone >= 1 && b.zone >= 1;
}

function isCardDue(card, mode) {
  if (mode === "sprint") return !isCardMastered(card);
  const now = Date.now();
  const dir = card.progress.nextDirection || "frontToBack";
  const dirState = card.progress[dir];
  return (dirState.nextReview || 0) <= now;
}

function speakText(text, lang = "vi-VN", rate = 1) {
  if (!("speechSynthesis" in window) || !text) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang;
  utter.rate = rate;
  const voices = window.speechSynthesis.getVoices();
  const match =
    voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
    voices.find((v) =>
      v.lang.toLowerCase().startsWith(lang.split("-")[0].toLowerCase())
    );
  if (match) utter.voice = match;
  window.speechSynthesis.speak(utter);
}

export default function App() {
  const [data, setData] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          decks: Array.isArray(parsed.decks) ? parsed.decks : getDefaultData().decks,
          sentencePacks: Array.isArray(parsed.sentencePacks)
            ? parsed.sentencePacks
            : getDefaultData().sentencePacks,
        };
      }
    } catch {
      // ignore storage errors
    }
    return getDefaultData();
  });

  const [tab, setTab] = useState("decks");
  const [onlyMinimalPairs, setOnlyMinimalPairs] = useState(false);
  const [listenOnlyMode, setListenOnlyMode] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);

  // Gestion des lots
  const [editingDeckId, setEditingDeckId] = useState(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [targetDeckId, setTargetDeckId] = useState("__NEW__");

  // Session de révision / drill
  const [session, setSession] = useState(null);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [hintUsed, setHintUsed] = useState(false);
  const [strictAccents, setStrictAccents] = useState(true);
  const [spokenText, setSpokenText] = useState("");
  const [speechStatus, setSpeechStatus] = useState("");

  // Édition manuelle d'une carte
  const [editingCard, setEditingCard] = useState(false);
  const [draftFront, setDraftFront] = useState("");
  const [draftBack, setDraftBack] = useState("");
  const [draftHint, setDraftHint] = useState("");
  const [draftToneHint, setDraftToneHint] = useState("");
  const [draftExample, setDraftExample] = useState("");
  const [draftF2bZone, setDraftF2bZone] = useState(0);
  const [draftB2fZone, setDraftB2fZone] = useState(0);
  const [draftNextDir, setDraftNextDir] = useState("frontToBack");

  // Mode Jeu rapide (Prononciation / Réflexe / Remise en ordre)
  const [gameSubMode, setGameSubMode] = useState("pronunciation");
  const [sentenceSeriesSize, setSentenceSeriesSize] = useState(10);
  const [game, setGame] = useState(null);
  const [gameFeedback, setGameFeedback] = useState("");
  const [gameSpoken, setGameSpoken] = useState("");
  const [gameListening, setGameListening] = useState(false);
  const [gameShowAnswer, setGameShowAnswer] = useState(false);

  // État remise en ordre de phrases
  const [placedTokenIds, setPlacedTokenIds] = useState([]);
  const [puzzleChecked, setPuzzleChecked] = useState(null);

  // Générateur de prompt & import (Flashcards)
  const [topic, setTopic] = useState("");
  const [extraContext, setExtraContext] = useState("");
  const [attachPdf, setAttachPdf] = useState(false);
  const [pdfName, setPdfName] = useState("");
  const [excludeExistingInDeck, setExcludeExistingInDeck] = useState(true);

  const [isLanguageMode, setIsLanguageMode] = useState(true);
  const [cardCount, setCardCount] = useState(30);
  const [targetLang, setTargetLang] = useState("vi-VN");
  const [northVietnamese, setNorthVietnamese] = useState(true);
  const [includeToneHint, setIncludeToneHint] = useState(true);
  const [generatedPrompt, setGeneratedPrompt] = useState("");
  const [promptFeedback, setPromptFeedback] = useState("");

  const [importTitle, setImportTitle] = useState("");
  const [jsonText, setJsonText] = useState("");
  const [previewCards, setPreviewCards] = useState(null);
  const [importError, setImportError] = useState("");

  // Prompt & import SÉPARÉ pour le jeu de remise en ordre de phrases
  const [sentenceTopic, setSentenceTopic] = useState("");
  const [sentenceCount, setSentenceCount] = useState(10);
  const [sentencePrompt, setSentencePrompt] = useState("");
  const [sentenceFeedback, setSentenceFeedback] = useState("");
  const [sentencePackTitle, setSentencePackTitle] = useState("");
  const [sentenceJsonText, setSentenceJsonText] = useState("");
  const [previewPuzzles, setPreviewPuzzles] = useState(null);
  const [sentenceImportError, setSentenceImportError] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage errors
    }
  }, [data]);

  useEffect(() => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = () => {};
    }
  }, []);

  const currentItem = useMemo(() => {
    if (!session || !session.queue.length) return null;
    const head = session.queue[0];
    const deck = data.decks.find((d) => d.id === head.deckId);
    const card = deck?.cards.find((c) => c.id === head.cardId);
    if (!deck || !card) return null;
    return { deck, card, forcedDir: head.forcedDir || null };
  }, [session, data.decks]);

  const activeDir = currentItem
    ? currentItem.forcedDir ||
      (currentItem.card.bidirectional
        ? currentItem.card.progress.nextDirection || "frontToBack"
        : "frontToBack")
    : "frontToBack";

  const askSide = currentItem
    ? activeDir === "frontToBack"
      ? currentItem.card.front
      : currentItem.card.back
    : null;

  const ansSide = currentItem
    ? activeDir === "frontToBack"
      ? currentItem.card.back
      : currentItem.card.front
    : null;

  const askIsLanguage = Boolean(
    currentItem?.card.isLanguage && askSide?.lang !== "fr-FR"
  );
  const ansIsLanguage = Boolean(
    currentItem?.card.isLanguage && ansSide?.lang !== "fr-FR"
  );

  useEffect(() => {
    if (
      session?.listenOnly &&
      currentItem &&
      tab === "study" &&
      currentItem.card.isLanguage &&
      activeDir === "frontToBack" &&
      currentItem.card.front
    ) {
      speakText(
        currentItem.card.front.text,
        currentItem.card.front.lang,
        speechRate
      );
    }
  }, [session, currentItem, tab, activeDir, speechRate]);

  function buildQueueFromDecks(
    deckIds,
    { dueOnly = true, forceFront = false } = {}
  ) {
    const chosenDecks = data.decks.filter((d) => deckIds.includes(d.id));
    const items = [];

    chosenDecks.forEach((deck) => {
      deck.cards.forEach((card) => {
        if (onlyMinimalPairs && !card.isMinimalPair) return;
        if (forceFront && !card.isLanguage) return;
        if (!dueOnly || isCardDue(card, deck.mode)) {
          items.push({
            deckId: deck.id,
            cardId: card.id,
            forcedDir: forceFront ? "frontToBack" : null,
          });
        }
      });
    });

    return shuffleArray(items);
  }

  function startSession(deckIds, { listenOnly = false, drillOnly = false } = {}) {
    const chosenDecks = data.decks.filter((d) => deckIds.includes(d.id));
    const useSprint = !drillOnly && chosenDecks.some((d) => d.mode === "sprint");
    const queue = buildQueueFromDecks(deckIds, {
      dueOnly: !drillOnly && !listenOnly,
      forceFront: listenOnly,
    });

    setSession({
      deckIds,
      mode: useSprint ? "sprint" : "longTerm",
      listenOnly,
      drillOnly,
      queue,
      allInitialQueue: [...queue],
      missedItems: [],
      finished: queue.length === 0,
    });
    setFlipped(false);
    setShowHint(false);
    setHintUsed(false);
    setEditingCard(false);
    setSpokenText("");
    setSpeechStatus("");
    setTab("study");
  }

  function replayCurrentSeries(onlyMissed = false) {
    if (!session) return;
    const base = onlyMissed
      ? session.missedItems
      : session.allInitialQueue?.length
      ? session.allInitialQueue
      : buildQueueFromDecks(session.deckIds, {
          dueOnly: false,
          forceFront: session.listenOnly,
        });

    const nextQueue = shuffleArray(base);
    setSession({
      ...session,
      drillOnly: true,
      queue: nextQueue,
      missedItems: [],
      finished: nextQueue.length === 0,
    });
    setFlipped(false);
    setShowHint(false);
    setHintUsed(false);
    setEditingCard(false);
    setSpokenText("");
    setSpeechStatus("");
  }

  function rateCard(quality) {
    if (!currentItem || !session) return;
    const { deck, card } = currentItem;
    const dir = activeDir;
    const nextQueue = session.queue.slice(1);
    const nextMissed =
      quality === "bad"
        ? [
            ...(session.missedItems || []),
            {
              deckId: deck.id,
              cardId: card.id,
              forcedDir: session.listenOnly ? "frontToBack" : null,
            },
          ]
        : session.missedItems || [];

    let updatedCard = null;

    if (!session.drillOnly && !session.listenOnly) {
      setData((prev) => ({
        ...prev,
        decks: prev.decks.map((d) => {
          if (d.id !== deck.id) return d;
          return {
            ...d,
            cards: d.cards.map((c) => {
              if (c.id !== card.id) return c;
              const p = {
                ...c.progress,
                frontToBack: { ...c.progress.frontToBack },
                backToFront: { ...c.progress.backToFront },
              };
              const sideState = p[dir];

              if (quality === "bad") {
                sideState.zone = 0;
                sideState.validated = false;
                sideState.nextReview = Date.now();
              } else if (quality === "mid") {
                const currentZone = sideState.zone ?? 0;
                sideState.zone = currentZone;
                sideState.nextReview =
                  Date.now() + (ZONE_CONFIG[currentZone]?.days || 0) * DAY_MS;
              } else if (quality === "easy") {
                const nextZone = Math.min(MAX_ZONE, (sideState.zone ?? 0) + 1);
                sideState.zone = nextZone;
                sideState.validated = true;
                sideState.nextReview =
                  Date.now() + (ZONE_CONFIG[nextZone]?.days || 2) * DAY_MS;
                if (c.bidirectional) {
                  p.nextDirection =
                    dir === "frontToBack" ? "backToFront" : "frontToBack";
                }
              }

              updatedCard = { ...c, progress: p };
              return updatedCard;
            }),
          };
        }),
      }));
    }

    if (
      !session.drillOnly &&
      !session.listenOnly &&
      session.mode === "sprint" &&
      updatedCard &&
      (quality === "bad" || !isCardMastered(updatedCard))
    ) {
      nextQueue.push({ deckId: deck.id, cardId: card.id, forcedDir: null });
    }

    setSession({
      ...session,
      queue: nextQueue,
      missedItems: nextMissed,
      finished: nextQueue.length === 0,
    });
    setFlipped(false);
    setShowHint(false);
    setHintUsed(false);
    setEditingCard(false);
    setSpokenText("");
    setSpeechStatus("");
  }

  function openCardEditor() {
    if (!currentItem) return;
    const { card } = currentItem;
    setDraftFront(card.front.text);
    setDraftBack(card.back.text);
    setDraftHint(card.hint || "");
    setDraftToneHint(card.toneHint || "");
    setDraftExample(card.example || "");
    setDraftF2bZone(card.progress.frontToBack?.zone ?? 0);
    setDraftB2fZone(card.progress.backToFront?.zone ?? 0);
    setDraftNextDir(card.progress.nextDirection || "frontToBack");
    setEditingCard(true);
  }

  function saveCardManualEdit(e) {
    e.preventDefault();
    if (!currentItem) return;
    const { deck, card } = currentItem;
    const zF2b = Math.max(0, Math.min(MAX_ZONE, Number(draftF2bZone) || 0));
    const zB2f = Math.max(0, Math.min(MAX_ZONE, Number(draftB2fZone) || 0));
    const now = Date.now();

    setData((prev) => ({
      ...prev,
      decks: prev.decks.map((d) => {
        if (d.id !== deck.id) return d;
        return {
          ...d,
          cards: d.cards.map((c) => {
            if (c.id !== card.id) return c;
            return {
              ...c,
              front: { ...c.front, text: draftFront.trim() || c.front.text },
              back: { ...c.back, text: draftBack.trim() || c.back.text },
              hint: draftHint.trim(),
              toneHint: c.isLanguage ? draftToneHint.trim() : "",
              example: draftExample.trim(),
              progress: {
                frontToBack: {
                  zone: zF2b,
                  validated: zF2b >= 1,
                  nextReview: now + (ZONE_CONFIG[zF2b]?.days || 0) * DAY_MS,
                },
                backToFront: {
                  zone: zB2f,
                  validated: zB2f >= 1,
                  nextReview: now + (ZONE_CONFIG[zB2f]?.days || 0) * DAY_MS,
                },
                nextDirection: c.bidirectional ? draftNextDir : "frontToBack",
              },
            };
          }),
        };
      }),
    }));

    setEditingCard(false);
  }

  function startRenameDeck(deck) {
    setEditingDeckId(deck.id);
    setEditingTitle(deck.title);
  }

  function commitRenameDeck(deckId) {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      setData((prev) => ({
        ...prev,
        decks: prev.decks.map((d) =>
          d.id === deckId ? { ...d, title: trimmed } : d
        ),
      }));
    }
    setEditingDeckId(null);
    setEditingTitle("");
  }

  function deleteDeck(deckId) {
    const deck = data.decks.find((d) => d.id === deckId);
    if (!deck) return;
    const ok = window.confirm(
      `Supprimer le lot « ${deck.title} » (${deck.cards.length} carte(s)) ?`
    );
    if (!ok) return;

    setData((prev) => ({
      ...prev,
      decks: prev.decks.filter((d) => d.id !== deckId),
    }));
    if (targetDeckId === deckId) {
      setTargetDeckId("__NEW__");
    }
  }

  function prepareEnrichDeck(deck) {
    const deckHasLang = deck.cards.some((c) => c.isLanguage);
    const detectedLang =
      deck.cards.find((c) => c.front?.lang && c.front.lang !== "fr-FR")?.front
        .lang || "vi-VN";

    setTargetDeckId(deck.id);
    setTopic(deck.title);
    setSentenceTopic(deck.title);
    setIsLanguageMode(deckHasLang);
    if (deckHasLang) {
      setTargetLang(detectedLang);
    }
    setExtraContext(
      `Enrichis le lot existant "${deck.title}" avec de nouvelles cartes utiles et progressives, sans répéter les bases déjà évidentes.`
    );
    setPromptFeedback("");
    setTab("import");
  }

  function handleSpeechTest(lang) {
    const SpeechRec =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechStatus(
        "Reconnaissance vocale indisponible ici (utilise Chrome en HTTPS)."
      );
      return;
    }
    const rec = new SpeechRec();
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 3;
    setSpeechStatus("Écoute en cours...");
    setSpokenText("");

    rec.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript || "";
      setSpokenText(transcript);
      setSpeechStatus("Transcription reçue");
    };
    rec.onerror = (err) => {
      setSpeechStatus(
        "Erreur micro : " + (err.error || "vérifie les permissions")
      );
    };
    rec.start();
  }

  // --- MODE JEU RAPIDE ---
  function startQuickGame(deckIds, subMode = gameSubMode) {
    const chosenDecks = data.decks.filter((d) => deckIds.includes(d.id));

    if (subMode === "sentenceBuilder") {
      const allPuzzles = data.sentencePacks.flatMap((p) => p.puzzles || []);
      const validPuzzles = allPuzzles.filter(
        (pz) => pz.french && Array.isArray(pz.tokens) && pz.tokens.length >= 2
      );
      const series = shuffleArray(validPuzzles).slice(0, sentenceSeriesSize);

      setGame({
        subMode: "sentenceBuilder",
        deckIds,
        score: 0,
        streak: 0,
        solvedCount: 0,
        skippedCount: 0,
        queue: series.map((pz) => ({ puzzle: pz })),
        missedCards: [],
        finished: series.length === 0,
      });
      setPlacedTokenIds([]);
      setPuzzleChecked(null);
      setGameFeedback("");
      setGameSpoken("");
      setGameShowAnswer(false);
      setTab("game");
      return;
    }

    const pool = [];
    chosenDecks.forEach((deck) => {
      deck.cards.forEach((card) => {
        if (subMode === "pronunciation" && !card.isLanguage) return;
        pool.push({ deckId: deck.id, cardId: card.id });
      });
    });

    const queue = shuffleArray(pool);
    setGame({
      subMode,
      deckIds,
      score: 0,
      streak: 0,
      solvedCount: 0,
      skippedCount: 0,
      queue,
      missedCards: [],
      finished: queue.length === 0,
    });
    setPlacedTokenIds([]);
    setPuzzleChecked(null);
    setGameFeedback("");
    setGameSpoken("");
    setGameListening(false);
    setGameShowAnswer(false);
    setTab("game");
  }

  const activeGameEntry = useMemo(() => {
    if (!game || !game.queue.length) return null;
    const head = game.queue[0];
    if (head.puzzle) {
      return { kind: "puzzle", puzzle: head.puzzle };
    }
    const deck = data.decks.find((d) => d.id === head.deckId);
    const card = deck?.cards.find((c) => c.id === head.cardId);
    if (!deck || !card) return null;
    return { kind: "card", deck, card };
  }, [game, data.decks]);

  function advanceGame({ success, penaltyPoints = 3, message = "" }) {
    if (!game || !activeGameEntry) return;
    const nextQueue = game.queue.slice(1);
    const nextScore = success
      ? game.score + 10
      : Math.max(0, game.score - penaltyPoints);

    const missedEntry =
      activeGameEntry.kind === "puzzle"
        ? { puzzle: activeGameEntry.puzzle }
        : { deckId: activeGameEntry.deck.id, cardId: activeGameEntry.card.id };

    setGame({
      ...game,
      score: nextScore,
      streak: success ? game.streak + 1 : 0,
      solvedCount: success ? game.solvedCount + 1 : game.solvedCount,
      skippedCount: success ? game.skippedCount : game.skippedCount + 1,
      missedCards: success
        ? game.missedCards
        : [...game.missedCards, missedEntry],
      queue: nextQueue,
      finished: nextQueue.length === 0,
    });
    setPlacedTokenIds([]);
    setPuzzleChecked(null);
    setGameFeedback(message);
    setGameSpoken("");
    setGameShowAnswer(false);
  }

  function handleCheckPuzzle() {
    if (!activeGameEntry || activeGameEntry.kind !== "puzzle") return;
    const { puzzle } = activeGameEntry;
    const placedWords = placedTokenIds
      .map((id) => puzzle.pool.find((item) => item.id === id)?.text || "")
      .filter(Boolean);

    const userSentence = normalizeText(placedWords.join(" "), strictAccents);
    const expectedSentence = normalizeText(puzzle.tokens.join(" "), strictAccents);
    const ok = userSentence === expectedSentence;

    setPuzzleChecked({
      ok,
      expected: puzzle.tokens.join(" "),
      user: placedWords.join(" "),
      toneHint: puzzle.toneHint,
    });

    if (ok) {
      setGameFeedback(`+10 pts ! Phrase exacte : « ${puzzle.tokens.join(" ")} »`);
    } else {
      setGameFeedback("Ordre ou mots à ajuster. Regarde la correction ci-dessous.");
    }
  }

  function handleGameListenAndCheck() {
    if (!activeGameEntry || activeGameEntry.kind !== "card") return;
    const SpeechRec =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setGameFeedback("Micro non disponible ici (utilise Chrome en HTTPS).");
      return;
    }

    const expectedText = activeGameEntry.card.front.text;
    const targetSpeechLang = activeGameEntry.card.front.lang || "vi-VN";
    const rec = new SpeechRec();
    rec.lang = targetSpeechLang;
    rec.interimResults = false;
    rec.maxAlternatives = 3;

    setGameListening(true);
    setGameFeedback("Parle maintenant dans la langue cible...");
    setGameSpoken("");

    rec.onresult = (event) => {
      setGameListening(false);
      const alternatives = [];
      for (let i = 0; i < event.results[0].length; i += 1) {
        alternatives.push(event.results[0][i].transcript || "");
      }
      const bestTranscript = alternatives[0] || "";
      setGameSpoken(bestTranscript);

      const expectedNorm = normalizeText(expectedText, strictAccents);
      const matched = alternatives.some(
        (alt) => normalizeText(alt, strictAccents) === expectedNorm
      );

      if (matched) {
        advanceGame({
          success: true,
          message: `+10 pts ! Prononciation validée : « ${expectedText} »`,
        });
      } else {
        setGameFeedback(
          `Entendu « ${bestTranscript} » — attendu « ${expectedText} ». Réessaie ou clique sur Passer (-3 pts).`
        );
      }
    };

    rec.onerror = (err) => {
      setGameListening(false);
      setGameFeedback(
        "Erreur micro : " + (err.error || "vérifie les permissions")
      );
    };

    rec.start();
  }

  // --- PROMPT & IMPORT FLASHCARDS ---
  function buildPromptText() {
    const targetDeckObj =
      targetDeckId !== "__NEW__"
        ? data.decks.find((d) => d.id === targetDeckId)
        : null;
    const cleanTopic =
      topic.trim() || targetDeckObj?.title || "concepts essentiels à retenir";
    const lines = [];

    if (attachPdf) {
      lines.push(
        `IMPORTANT : J'ai joint le fichier PDF${
          pdfName ? ` "${pdfName}"` : ""
        } à cette conversation. Base tes flashcards directement sur le contenu de ce document.`
      );
    }

    lines.push(`Génère exactement ${cardCount} flashcards sur : "${cleanTopic}".`);

    lines.push(
      "ANTI-DOUBLON : Ne répète AUCUNE flashcard déjà générée dans cette conversation en cours (ni mot, ni expression, ni sens équivalent)."
    );

    if (targetDeckObj && excludeExistingInDeck && targetDeckObj.cards.length > 0) {
      const existingSample = targetDeckObj.cards
        .slice(-40)
        .map((c) => c.front.text)
        .filter(Boolean)
        .join(" | ");
      lines.push(
        `Ces cartes viendront enrichir le lot existant "${targetDeckObj.title}" (${targetDeckObj.cards.length} cartes). Évite aussi ces éléments déjà présents : ${existingSample}`
      );
    }

    if (extraContext.trim()) {
      lines.push(
        `Contexte et précisions complémentaires : ${extraContext.trim()}`
      );
    }

    lines.push(
      "Règle pour 'hint' : rédige un VRAI indice (catégorie, contexte d'usage, nuance ou piste) qui aide à réfléchir SANS jamais dévoiler la réponse ni la traduction."
    );

    if (isLanguageMode) {
      if (targetLang.toLowerCase().startsWith("vi") && northVietnamese) {
        lines.push(
          "Mode langue activé : utilise exclusivement le vietnamien du Nord (accent de Hanoï) pour les mots/phrases et les explications."
        );
      } else {
        lines.push(
          `Mode langue activé : côté cible en ${targetLang}, traduction en français.`
        );
      }
      if (includeToneHint) {
        lines.push(
          "Remplis 'toneHint' avec la prononciation / le repère de ton (affiché au verso)."
        );
      }
    } else {
      lines.push(
        "Mode connaissances générales / sciences : pas besoin de ton ou prononciation audio, privilégie des explications claires, précises et synthétiques."
      );
    }

    lines.push(
      `Format de sortie OBLIGATOIRE : retourne UNIQUEMENT un unique bloc de code JSON valide (\`\`\`json ... \`\`\`), sans texte avant ni après :
\`\`\`json
[
  {
    "front": "question ou terme recto (langue cible)",
    "back": "réponse ou traduction verso (français)",
    "toneHint": ${
      isLanguageMode && includeToneHint
        ? '"repère de ton / prononciation"'
        : '""'
    },
    "hint": "indice non spoilant",
    "example": "exemple court ou application",
    "isMinimalPair": false,
    "bidirectional": true
  }
]
\`\`\``
    );

    return lines.join("\n\n");
  }

  async function handleCopyPrompt() {
    const prompt = buildPromptText();
    setGeneratedPrompt(prompt);

    try {
      await navigator.clipboard.writeText(prompt);
      setPromptFeedback(
        attachPdf
          ? "Prompt JSON copié (avec consigne anti-doublon) ! Pense à joindre ton PDF."
          : "Prompt JSON copié (avec consigne anti-doublon)."
      );
    } catch {
      setPromptFeedback(
        "Copie auto bloquée : sélectionne le bloc ci-dessous."
      );
    }
  }

  function handlePreview() {
    setImportError("");
    setPreviewCards(null);
    const cleaned = jsonText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    try {
      const parsed = JSON.parse(cleaned);
      const list = Array.isArray(parsed) ? parsed : parsed.cards;
      if (!Array.isArray(list) || !list.length) {
        setImportError("Aucune carte trouvée dans le JSON.");
        return;
      }
      setPreviewCards(
        list.map((item) =>
          createCard(item, {
            isLanguage: isLanguageMode,
            targetLang,
          })
        )
      );
    } catch (err) {
      setImportError("JSON invalide : " + err.message);
    }
  }

  function handleConfirmImport() {
    if (!previewCards || !previewCards.length) return;

    if (targetDeckId !== "__NEW__") {
      const existing = data.decks.find((d) => d.id === targetDeckId);
      if (existing) {
        setData((prev) => ({
          ...prev,
          decks: prev.decks.map((d) =>
            d.id === existing.id
              ? { ...d, selected: true, cards: [...d.cards, ...previewCards] }
              : d
          ),
        }));
        setJsonText("");
        setPreviewCards(null);
        setTab("decks");
        return;
      }
    }

    const title =
      importTitle.trim() ||
      topic.trim() ||
      pdfName.replace(/\.pdf$/i, "") ||
      `Nouveau lot (${new Date().toLocaleDateString("fr-FR")})`;

    setData((prev) => ({
      ...prev,
      decks: [
        {
          id: uid(),
          title,
          mode: "longTerm",
          selected: true,
          cards: previewCards,
        },
        ...prev.decks,
      ],
    }));

    setImportTitle("");
    setJsonText("");
    setPreviewCards(null);
    setTargetDeckId("__NEW__");
    setTab("decks");
  }

  // --- PROMPT & IMPORT SÉPARÉ : REMISE EN ORDRE DE PHRASES ---
  function targetDeckObjTitle() {
    if (targetDeckId === "__NEW__") return "";
    return data.decks.find((d) => d.id === targetDeckId)?.title || "";
  }

  function buildSentencePromptText() {
    const cleanTopic =
      sentenceTopic.trim() ||
      topic.trim() ||
      targetDeckObjTitle() ||
      "phrases courantes du quotidien";

    const lines = [
      `Génère exactement ${sentenceCount} exercices de traduction-reconstruction sur le thème : "${cleanTopic}".`,
      "RÈGLE ANTI-SPOILER : 'french' doit être une phrase naturelle en français. Ne mets JAMAIS la phrase cible, ni une partie de 'tokens', dans 'french' ou 'toneHint'.",
      "ANTI-DOUBLON : Ne répète aucune phrase déjà générée dans cette conversation en cours.",
    ];

    if (
      isLanguageMode &&
      targetLang.toLowerCase().startsWith("vi") &&
      northVietnamese
    ) {
      lines.push(
        "Utilise exclusivement le vietnamien du Nord (accent de Hanoï) pour 'tokens' et 'distractors'."
      );
    }

    lines.push(
      `Pour chaque exercice, fournis 'tokens' (les mots/morceaux de la réponse cachée dans le bon ordre) ET 'distractors' (2 ou 3 faux mots / intrus plausibles).
Réponds UNIQUEMENT avec un unique bloc JSON valide (\`\`\`json ... \`\`\`) :
\`\`\`json
[
  {
    "lang": "${isLanguageMode ? targetLang : "fr-FR"}",
    "french": "Phrase naturelle en français à reconstruire",
    "tokens": ["mot1", "mot2", "mot3", "mot4"],
    "distractors": ["intrus1", "intrus2", "intrus3"],
    "toneHint": ${
      isLanguageMode && includeToneHint
        ? '"indication grammaticale courte sans spoiler la phrase"'
        : '""'
    }
  }
]
\`\`\``
    );

    return lines.join("\n\n");
  }

  async function handleCopySentencePrompt() {
    const prompt = buildSentencePromptText();
    setSentencePrompt(prompt);
    try {
      await navigator.clipboard.writeText(prompt);
      setSentenceFeedback("Prompt « Phrases à ordonner » copié.");
    } catch {
      setSentenceFeedback(
        "Copie auto bloquée : sélectionne le bloc ci-dessous."
      );
    }
  }

  function handlePreviewSentences() {
    setSentenceImportError("");
    setPreviewPuzzles(null);
    const cleaned = sentenceJsonText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    try {
      const parsed = JSON.parse(cleaned);
      const list = Array.isArray(parsed)
        ? parsed
        : parsed.puzzles || parsed.sentences;
      if (!Array.isArray(list) || !list.length) {
        setSentenceImportError("Aucune phrase trouvée dans le JSON.");
        return;
      }
      const mapped = list.map((item) => createSentencePuzzle(item, targetLang));
      const missingFrench = mapped.filter((p) => !p.french || p.tokens.length < 2);
      if (missingFrench.length) {
        setSentenceImportError(
          "Chaque élément doit contenir 'french' (phrase FR) et au moins 2 'tokens'."
        );
        return;
      }
      setPreviewPuzzles(mapped);
    } catch (err) {
      setSentenceImportError("JSON invalide : " + err.message);
    }
  }

  function handleConfirmSentenceImport() {
    if (!previewPuzzles || !previewPuzzles.length) return;
    const title =
      sentencePackTitle.trim() ||
      sentenceTopic.trim() ||
      `Phrases (${new Date().toLocaleDateString("fr-FR")})`;

    setData((prev) => ({
      ...prev,
      sentencePacks: [
        { id: uid(), title, puzzles: previewPuzzles },
        ...prev.sentencePacks,
      ],
    }));

    setSentencePackTitle("");
    setSentenceJsonText("");
    setPreviewPuzzles(null);
    setGameSubMode("sentenceBuilder");
    setTab("game");
  }

  function handleExportBackup() {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "memobox-ai-v3-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportBackup(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        if (Array.isArray(parsed.decks)) {
          setData({
            decks: parsed.decks,
            sentencePacks: Array.isArray(parsed.sentencePacks)
              ? parsed.sentencePacks
              : getDefaultData().sentencePacks,
          });
          alert("Sauvegarde restaurée.");
        } else {
          alert("Fichier de sauvegarde invalide.");
        }
      } catch {
        alert("Impossible de lire ce fichier JSON.");
      }
    };
    reader.readAsText(file);
  }

  const speechMatches = useMemo(() => {
    if (!spokenText || !askSide) return null;
    return (
      normalizeText(spokenText, strictAccents) ===
      normalizeText(askSide.text, strictAccents)
    );
  }, [spokenText, askSide, strictAccents]);

  const currentZoneNum = currentItem
    ? currentItem.card.progress[activeDir]?.zone ?? 0
    : 0;
  const selectedTargetDeck =
    targetDeckId !== "__NEW__"
      ? data.decks.find((d) => d.id === targetDeckId)
      : null;

  const activePuzzle =
    activeGameEntry?.kind === "puzzle" ? activeGameEntry.puzzle : null;

  return (
    <div className="mb-page">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');

        :root {
          --paper: #FAF7F2;
          --paper-card: #FFFFFF;
          --paper-warm: #F2ECE1;
          --ink: #1C1917;
          --ink-muted: #68625C;
          --line: #E4DDD0;
          --accent: #B45309;
          --accent-soft: #FEF3C7;
          --ok: #15803D;
          --ok-soft: #DCFCE7;
          --bad: #B91C1C;
          --bad-soft: #FEE2E2;
          --shadow: 0 10px 28px -12px rgba(28, 25, 23, 0.12), 0 2px 6px rgba(28, 25, 23, 0.05);
        }

        * { box-sizing: border-box; }

        .mb-page {
          min-height: 100vh;
          background:
            radial-gradient(circle at 12% 0%, rgba(180, 83, 9, 0.06), transparent 42%),
            radial-gradient(circle at 90% 10%, rgba(28, 25, 23, 0.04), transparent 38%),
            var(--paper);
          color: var(--ink);
          font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          padding: 24px 16px 56px;
        }

        .mb-container { max-width: 860px; margin: 0 auto; }

        .mb-header {
          display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center;
          gap: 14px; padding-bottom: 18px; border-bottom: 1px solid var(--line); margin-bottom: 22px;
        }

        .mb-brand h1 {
          margin: 0; font-family: 'Fraunces', Georgia, serif; font-size: 1.75rem;
          letter-spacing: -0.02em; color: var(--ink);
        }
        .mb-brand p { margin: 2px 0 0; font-size: 0.9rem; color: var(--ink-muted); }

        .mb-nav {
          display: flex; flex-wrap: wrap; gap: 6px;
          background: var(--paper-warm); padding: 5px; border-radius: 12px; border: 1px solid var(--line);
        }
        .mb-nav button {
          border: none; background: transparent; color: var(--ink-muted); font-weight: 600;
          font-size: 0.88rem; padding: 8px 13px; border-radius: 8px; cursor: pointer;
        }
        .mb-nav button.is-active {
          background: var(--paper-card); color: var(--ink); box-shadow: 0 2px 6px rgba(28, 25, 23, 0.08);
        }

        .mb-panel {
          background: var(--paper-card); border: 1px solid var(--line); border-radius: 16px;
          padding: 20px; box-shadow: var(--shadow); margin-bottom: 16px;
        }

        .mb-btn {
          background: var(--paper-card); color: var(--ink); border: 1px solid var(--line);
          border-radius: 10px; padding: 9px 14px; font-weight: 600; font-size: 0.9rem; cursor: pointer;
        }
        .mb-btn:hover:not(:disabled) { background: var(--paper-warm); border-color: #CFC5B4; }
        .mb-btn:disabled { opacity: 0.42; cursor: not-allowed; }
        .mb-btn-primary { background: var(--ink); color: #FAF7F2; border-color: var(--ink); }
        .mb-btn-accent { background: var(--accent); color: #FFFFFF; border-color: var(--accent); }
        .mb-btn-danger { color: var(--bad); border-color: #FECACA; background: #FFF5F5; }

        .mb-deck-card {
          border: 1px solid var(--line); background: var(--paper-card); border-radius: 14px;
          padding: 16px 18px; margin-bottom: 12px; box-shadow: 0 3px 10px rgba(28, 25, 23, 0.04);
        }

        .mb-pill {
          display: inline-flex; align-items: center; gap: 6px; font-size: 0.78rem; font-weight: 600;
          padding: 4px 10px; border-radius: 999px; background: var(--paper-warm); color: var(--ink);
        }
        .mb-pill-lang { background: var(--accent-soft); color: #92400E; }

        .mb-zones-legend {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap: 8px; margin-top: 14px;
        }
        .mb-zone-chip {
          background: var(--paper); border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; font-size: 0.78rem;
        }
        .mb-zone-chip strong { display: block; font-size: 0.84rem; }

        .mb-flip-scene { perspective: 1200px; margin: 14px 0 18px; }
        .mb-flip-card { display: grid; transform-style: preserve-3d; transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1); }
        .mb-flip-card.is-flipped { transform: rotateY(180deg); }
        .mb-face {
          grid-area: 1 / 1; backface-visibility: hidden; -webkit-backface-visibility: hidden;
          background: linear-gradient(180deg, #FFFFFF 0%, #FDFBF7 100%);
          border: 1px solid var(--line); border-radius: 16px; padding: 22px; box-shadow: var(--shadow);
          min-height: 260px; max-height: 72vh; overflow-y: auto; overflow-wrap: anywhere;
          display: flex; flex-direction: column; justify-content: space-between;
        }
        .mb-face-back { transform: rotateY(180deg); background: linear-gradient(180deg, #FFFDF9 0%, #F7F2E8 100%); }

        .mb-word {
          font-family: 'Fraunces', Georgia, serif; font-size: 1.75rem; line-height: 1.28;
          margin: 12px 0; color: var(--ink); overflow-wrap: anywhere;
        }
        .mb-answer-word { font-size: 1.25rem; line-height: 1.4; font-weight: 700; color: var(--ink); }

        .mb-note-box {
          background: var(--paper); border-left: 3px solid var(--accent); border-radius: 8px;
          padding: 10px 12px; font-size: 0.9rem; margin-top: 10px; overflow-wrap: anywhere;
        }

        .mb-code-block {
          margin-top: 12px; background: #1C1917; color: #FAF7F2; border-radius: 12px;
          padding: 14px; font-family: 'JetBrains Mono', monospace; font-size: 0.8rem;
          line-height: 1.5; white-space: pre-wrap; overflow-x: auto; overflow-wrap: anywhere;
        }

        .mb-token-slot {
          min-height: 54px; padding: 10px; border-radius: 12px;
          border: 1.5px dashed #C7BFA9; background: var(--paper);
          display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 10px;
        }
        .mb-token-btn {
          background: var(--paper-card); border: 1px solid var(--line); border-radius: 9px;
          padding: 7px 12px; font-weight: 600; font-size: 0.95rem; cursor: pointer;
        }
        .mb-token-btn.is-placed { background: var(--accent-soft); border-color: #D97706; color: #92400E; }

        .mb-rate-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
        .mb-rate-bad { background: var(--bad-soft); border-color: #FCA5A5; color: var(--bad); }
        .mb-rate-mid { background: var(--accent-soft); border-color: #FCD34D; color: #92400E; }
        .mb-rate-easy { background: var(--ok-soft); border-color: #86EFAC; color: var(--ok); }

        input[type="text"], select, textarea {
          width: 100%; border: 1px solid var(--line); background: var(--paper); color: var(--ink);
          border-radius: 10px; padding: 10px 12px; font-family: inherit; font-size: 0.95rem;
        }
        textarea { font-family: 'JetBrains Mono', monospace; font-size: 0.85rem; }
        .mb-field-label { display: block; font-weight: 600; font-size: 0.88rem; margin: 12px 0 6px; }

        @media (max-width: 600px) {
          .mb-rate-grid { grid-template-columns: 1fr; }
          .mb-word { font-size: 1.45rem; }
        }
      `}</style>

      <div className="mb-container">
        <header className="mb-header">
          <div className="mb-brand">
            <h1>MemoBox AI · v3</h1>
            <p>Zones de mémoire, écoute face A, séries rejouables et jeux rapides</p>
          </div>

          <nav className="mb-nav" aria-label="Navigation principale">
            <button className={tab === "decks" ? "is-active" : ""} onClick={() => setTab("decks")}>
              Lots
            </button>
            <button className={tab === "study" ? "is-active" : ""} onClick={() => setTab("study")}>
              Réviser
            </button>
            <button className={tab === "game" ? "is-active" : ""} onClick={() => setTab("game")}>
              Jeu rapide
            </button>
            <button className={tab === "import" ? "is-active" : ""} onClick={() => setTab("import")}>
              Prompt & Import
            </button>
          </nav>
        </header>

        {tab === "decks" && (
          <section>
            <div className="mb-panel">
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <button
                    className="mb-btn mb-btn-primary"
                    onClick={() => {
                      const ids = data.decks.filter((d) => d.selected).map((d) => d.id);
                      startSession(ids.length ? ids : data.decks.map((d) => d.id), {
                        listenOnly: listenOnlyMode,
                        drillOnly: false,
                      });
                    }}
                  >
                    Réviser (mélangé)
                  </button>
                  <button
                    className="mb-btn"
                    onClick={() => {
                      const ids = data.decks.filter((d) => d.selected).map((d) => d.id);
                      startSession(ids.length ? ids : data.decks.map((d) => d.id), {
                        listenOnly: true,
                        drillOnly: true,
                      });
                    }}
                  >
                    Mode Écoute (Face A)
                  </button>
                  <button
                    className="mb-btn"
                    onClick={() => {
                      const ids = data.decks.filter((d) => d.selected).map((d) => d.id);
                      startSession(ids.length ? ids : data.decks.map((d) => d.id), {
                        listenOnly: false,
                        drillOnly: true,
                      });
                    }}
                  >
                    Drill libre (rejouer)
                  </button>
                  <button
                    className="mb-btn mb-btn-accent"
                    onClick={() => {
                      const ids = data.decks.filter((d) => d.selected).map((d) => d.id);
                      startQuickGame(ids.length ? ids : data.decks.map((d) => d.id), gameSubMode);
                    }}
                  >
                    Jeu rapide
                  </button>
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button className="mb-btn" onClick={handleExportBackup}>Exporter JSON</button>
                  <label className="mb-btn" style={{ cursor: "pointer" }}>
                    Importer sauvegarde
                    <input type="file" accept=".json" onChange={handleImportBackup} style={{ display: "none" }} />
                  </label>
                </div>
              </div>

              <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
                <label style={{ fontSize: "0.88rem", cursor: "pointer" }}>
                  <input type="checkbox" checked={onlyMinimalPairs} onChange={(e) => setOnlyMinimalPairs(e.target.checked)} />{" "}
                  Tons / Paires minimales
                </label>
                <label style={{ fontSize: "0.88rem", cursor: "pointer" }}>
                  <input type="checkbox" checked={listenOnlyMode} onChange={(e) => setListenOnlyMode(e.target.checked)} />{" "}
                  Forcer Mode Écoute sur Face A
                </label>
                <label style={{ fontSize: "0.88rem" }}>
                  Vitesse voix :{" "}
                  <select style={{ width: "auto", padding: "5px 8px" }} value={speechRate} onChange={(e) => setSpeechRate(Number(e.target.value))}>
                    <option value={0.75}>0.75x (lent)</option>
                    <option value={1}>1.0x (normal)</option>
                    <option value={1.2}>1.2x (rapide)</option>
                  </select>
                </label>
              </div>

              <div className="mb-zones-legend">
                {Object.entries(ZONE_CONFIG).map(([zKey, zInfo]) => (
                  <div key={zKey} className="mb-zone-chip">
                    <strong>{zInfo.label}</strong>
                    <span style={{ color: "var(--ink-muted)" }}>{zInfo.desc}</span>
                  </div>
                ))}
              </div>
            </div>

            {data.decks.map((deck) => {
              const mastered = deck.cards.filter(isCardMastered).length;
              const due = deck.cards.filter((c) => isCardDue(c, deck.mode)).length;
              const langCount = deck.cards.filter((c) => c.isLanguage).length;
              const isRenaming = editingDeckId === deck.id;

              return (
                <div key={deck.id} className="mb-deck-card">
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
                    {isRenaming ? (
                      <div style={{ display: "flex", gap: 8, flex: "1 1 280px", alignItems: "center" }}>
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") commitRenameDeck(deck.id);
                            if (e.key === "Escape") setEditingDeckId(null);
                          }}
                          style={{ padding: "7px 10px" }}
                        />
                        <button className="mb-btn mb-btn-primary" onClick={() => commitRenameDeck(deck.id)}>Valider</button>
                        <button className="mb-btn" onClick={() => setEditingDeckId(null)}>Annuler</button>
                      </div>
                    ) : (
                      <label style={{ fontWeight: 700, fontSize: "1.02rem", cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={Boolean(deck.selected)}
                          onChange={(e) =>
                            setData((prev) => ({
                              ...prev,
                              decks: prev.decks.map((d) =>
                                d.id === deck.id ? { ...d, selected: e.target.checked } : d
                              ),
                            }))
                          }
                        />{" "}
                        {deck.title}
                      </label>
                    )}

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      {langCount > 0 && <span className="mb-pill mb-pill-lang">Langue ({langCount})</span>}
                      <span className="mb-pill">{mastered}/{deck.cards.length} maîtrisées · {due} à revoir</span>
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginTop: 12, alignItems: "center" }}>
                    <label style={{ fontSize: "0.88rem" }}>
                      Rythme :{" "}
                      <select
                        style={{ width: "auto", padding: "6px 10px" }}
                        value={deck.mode}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            decks: prev.decks.map((d) =>
                              d.id === deck.id ? { ...d, mode: e.target.value } : d
                            ),
                          }))
                        }
                      >
                        <option value="longTerm">Zones (long terme)</option>
                        <option value="sprint">Sprint (rattrapage)</option>
                      </select>
                    </label>

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button className="mb-btn" onClick={() => prepareEnrichDeck(deck)}>+ Étoffer</button>
                      <button className="mb-btn" onClick={() => startRenameDeck(deck)}>Renommer</button>
                      <button className="mb-btn mb-btn-danger" onClick={() => deleteDeck(deck.id)}>Supprimer</button>
                      <button
                        className="mb-btn mb-btn-primary"
                        onClick={() => startSession([deck.id], { listenOnly: listenOnlyMode, drillOnly: false })}
                      >
                        Réviser ce lot
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {tab === "study" && (
          <section>
            {!session || session.finished || !currentItem ? (
              <div className="mb-panel">
                <h2 style={{ fontFamily: "'Fraunces', serif", marginTop: 0 }}>
                  {session?.finished ? "Série terminée !" : "Aucune session active"}
                </h2>
                <p style={{ color: "var(--ink-muted)" }}>
                  {session?.finished
                    ? "Tu peux rejouer cette série mélangée, ne cibler que les cartes manquées, ou lancer un jeu rapide."
                    : "Choisis un lot dans l'onglet Lots pour lancer une révision mélangée."}
                </p>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
                  {session && (
                    <>
                      <button className="mb-btn mb-btn-primary" onClick={() => replayCurrentSeries(false)}>
                        Refaire toute la série (mélangée)
                      </button>
                      {(session.missedItems?.length || 0) > 0 && (
                        <button className="mb-btn mb-btn-accent" onClick={() => replayCurrentSeries(true)}>
                          Revoir les erreurs ({session.missedItems.length})
                        </button>
                      )}
                    </>
                  )}
                  <button className="mb-btn" onClick={() => setTab("decks")}>Retour aux lots</button>
                </div>
              </div>
            ) : (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <span className="mb-pill">Zone {currentZoneNum}</span>
                    <span className="mb-pill">
                      {session.listenOnly ? "Écoute Face A" : activeDir === "frontToBack" ? "A → B" : "B → A"}
                    </span>
                    <span className="mb-pill">Restantes : {session.queue.length}</span>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button className="mb-btn" onClick={() => (editingCard ? setEditingCard(false) : openCardEditor())}>
                      {editingCard ? "Fermer l'édition" : "Modifier la carte"}
                    </button>
                    <button className="mb-btn" onClick={() => setSession(null)}>Quitter</button>
                  </div>
                </div>

                {editingCard && (
                  <form className="mb-panel" style={{ marginTop: 12 }} onSubmit={saveCardManualEdit}>
                    <h3 style={{ fontFamily: "'Fraunces', serif", marginTop: 0 }}>Mise à jour manuelle</h3>
                    <label className="mb-field-label">Recto (A)<input type="text" value={draftFront} onChange={(e) => setDraftFront(e.target.value)} /></label>
                    <label className="mb-field-label">Verso (B)<input type="text" value={draftBack} onChange={(e) => setDraftBack(e.target.value)} /></label>
                    <label className="mb-field-label">Indice<input type="text" value={draftHint} onChange={(e) => setDraftHint(e.target.value)} /></label>
                    {currentItem.card.isLanguage && (
                      <label className="mb-field-label">Repère de ton<input type="text" value={draftToneHint} onChange={(e) => setDraftToneHint(e.target.value)} /></label>
                    )}
                    <label className="mb-field-label">Exemple<input type="text" value={draftExample} onChange={(e) => setDraftExample(e.target.value)} /></label>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10, marginTop: 12 }}>
                      <label className="mb-field-label" style={{ margin: 0 }}>
                        Zone A → B
                        <select value={draftF2bZone} onChange={(e) => setDraftF2bZone(Number(e.target.value))}>
                          {[0, 1, 2, 3, 4].map((z) => <option key={z} value={z}>Zone {z}</option>)}
                        </select>
                      </label>
                      <label className="mb-field-label" style={{ margin: 0 }}>
                        Zone B → A
                        <select value={draftB2fZone} onChange={(e) => setDraftB2fZone(Number(e.target.value))}>
                          {[0, 1, 2, 3, 4].map((z) => <option key={z} value={z}>Zone {z}</option>)}
                        </select>
                      </label>
                      <label className="mb-field-label" style={{ margin: 0 }}>
                        Prochain sens
                        <select value={draftNextDir} onChange={(e) => setDraftNextDir(e.target.value)}>
                          <option value="frontToBack">A → B</option>
                          <option value="backToFront">B → A</option>
                        </select>
                      </label>
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                      <button type="submit" className="mb-btn mb-btn-primary">Enregistrer</button>
                      <button type="button" className="mb-btn" onClick={() => setEditingCard(false)}>Annuler</button>
                    </div>
                  </form>
                )}

                {session.listenOnly ? (
                  <div className="mb-panel" style={{ marginTop: 14 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                      <small style={{ color: "var(--ink-muted)", fontWeight: 600 }}>{currentItem.deck.title} · Écoute Face A</small>
                      {askIsLanguage && (
                        <button className="mb-btn mb-btn-accent" onClick={() => speakText(askSide.text, askSide.lang, speechRate)}>
                          Réécouter ({askSide.lang})
                        </button>
                      )}
                    </div>
                    <p style={{ margin: "18px 0", color: "var(--ink-muted)" }}>
                      Écoute attentivement et devine le sens (réponse masquée pour entraîner l'oreille).
                    </p>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <button className="mb-btn mb-btn-primary" onClick={() => rateCard("easy")}>Compris (suivante)</button>
                      <button className="mb-btn mb-rate-bad" onClick={() => rateCard("bad")}>Pas compris (à rejouer)</button>
                    </div>
                  </div>
                ) : (
                  <div className="mb-flip-scene">
                    <div className={`mb-flip-card ${flipped ? "is-flipped" : ""}`}>
                      <div className="mb-face">
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                            <small style={{ color: "var(--ink-muted)", fontWeight: 600 }}>{currentItem.deck.title}</small>
                            {askIsLanguage && (
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                                <button className="mb-btn" onClick={() => speakText(askSide.text, askSide.lang, speechRate)}>Écouter</button>
                                <button className="mb-btn" onClick={() => handleSpeechTest(askSide.lang)}>Tester voix</button>
                                <label style={{ fontSize: "0.82rem", cursor: "pointer" }}>
                                  <input type="checkbox" checked={strictAccents} onChange={(e) => setStrictAccents(e.target.checked)} /> Strict
                                </label>
                              </div>
                            )}
                          </div>
                          <div className="mb-word">{askSide.text}</div>
                          {speechStatus && askIsLanguage && (
                            <div className="mb-note-box">
                              <strong>{speechStatus}</strong>
                              {spokenText && (
                                <div style={{ marginTop: 4 }}>
                                  Entendu : <code>{spokenText}</code> · Attendu : <code>{askSide.text}</code> ·{" "}
                                  <strong>{speechMatches ? "OK" : "À vérifier"}</strong>
                                </div>
                              )}
                            </div>
                          )}
                          {showHint && (
                            <div className="mb-note-box">
                              <strong>Indice :</strong> {currentItem.card.hint || "Aucun indice enregistré."}
                            </div>
                          )}
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
                          <button className="mb-btn" onClick={() => { setShowHint((v) => !v); setHintUsed(true); }}>
                            {showHint ? "Masquer l'indice" : "Afficher l'indice"}
                          </button>
                          <button className="mb-btn mb-btn-primary" onClick={() => setFlipped(true)}>Retourner la carte</button>
                        </div>
                      </div>

                      <div className="mb-face mb-face-back">
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                            <small style={{ color: "var(--ink-muted)", fontWeight: 600 }}>
                              Réponse · Zone {currentZoneNum} → {hintUsed ? `Zone ${currentZoneNum}` : `Zone ${Math.min(MAX_ZONE, currentZoneNum + 1)} si Facile`}
                            </small>
                            {ansIsLanguage && (
                              <button className="mb-btn" onClick={() => speakText(ansSide.text, ansSide.lang, speechRate)}>Écouter réponse</button>
                            )}
                          </div>
                          <div className="mb-answer-word" style={{ marginTop: 12 }}>{ansSide.text}</div>
                          {currentItem.card.toneHint && (
                            <div className="mb-note-box"><strong>Ton :</strong> {currentItem.card.toneHint}</div>
                          )}
                          {currentItem.card.example && (
                            <p style={{ margin: "10px 0 0", color: "var(--ink-muted)", fontSize: "0.92rem" }}>
                              <strong>Exemple :</strong> {currentItem.card.example}
                            </p>
                          )}
                        </div>
                        <div style={{ marginTop: 16 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                            <small style={{ color: "var(--ink-muted)" }}>
                              {hintUsed ? "Indice consulté : « Facile » désactivé." : "Évalue ton rappel :"}
                            </small>
                            <button className="mb-btn" onClick={() => setFlipped(false)}>Voir le recto</button>
                          </div>
                          <div className="mb-rate-grid">
                            <button className="mb-btn mb-rate-bad" onClick={() => rateCard("bad")}>Ne sais pas (→ Zone 0)</button>
                            <button className="mb-btn mb-rate-mid" onClick={() => rateCard("mid")}>Avec indice (Zone {currentZoneNum})</button>
                            <button className="mb-btn mb-rate-easy" disabled={hintUsed} onClick={() => rateCard("easy")}>
                              Facile (→ Zone {Math.min(MAX_ZONE, currentZoneNum + 1)})
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {tab === "game" && (
          <section className="mb-panel">
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
              <div>
                <h2 style={{ fontFamily: "'Fraunces', serif", margin: 0 }}>Jeu rapide</h2>
                <p style={{ margin: "4px 0 0", color: "var(--ink-muted)", fontSize: "0.9rem" }}>
                  Cartes mélangées · +10 pts par réussite · -3 pts si tu passes
                </p>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <select style={{ width: "auto", padding: "7px 10px" }} value={gameSubMode} onChange={(e) => setGameSubMode(e.target.value)}>
                  <option value="pronunciation">Prononciation (FR → Langue cible)</option>
                  <option value="reflex">Réflexe (validation rapide)</option>
                  <option value="sentenceBuilder">Remise en ordre de phrases</option>
                </select>

                {gameSubMode === "sentenceBuilder" && (
                  <select style={{ width: "auto", padding: "7px 10px" }} value={sentenceSeriesSize} onChange={(e) => setSentenceSeriesSize(Number(e.target.value))}>
                    <option value={10}>Série 10</option>
                    <option value={20}>Série 20</option>
                    <option value={30}>Série 30</option>
                  </select>
                )}

                <button
                  className="mb-btn mb-btn-accent"
                  onClick={() => {
                    const ids = data.decks.filter((d) => d.selected).map((d) => d.id);
                    startQuickGame(ids.length ? ids : data.decks.map((d) => d.id), gameSubMode);
                  }}
                >
                  Lancer une manche
                </button>
              </div>
            </div>

            {!game ? (
              <div className="mb-note-box" style={{ marginTop: 16 }}>
                <strong>Modes disponibles :</strong> Prononciation à voix haute, Réflexe rapide, et <strong>Remise en ordre de phrases</strong> (phrase en français à reconstruire, réponse cachée jusqu'à vérification, 2 à 3 intrus).
              </div>
            ) : game.finished || !activeGameEntry ? (
              <div className="mb-note-box" style={{ marginTop: 16, borderLeftColor: game.subMode === "sentenceBuilder" ? "var(--accent)" : "var(--ok)" }}>
                <h3 style={{ fontFamily: "'Fraunces', serif", marginTop: 0 }}>
                  {game.subMode === "sentenceBuilder" && game.solvedCount + game.skippedCount === 0
                    ? "Aucun pack de phrases importé"
                    : `Fin de manche — Score : ${game.score} pts`}
                </h3>
                <p style={{ margin: "4px 0 12px" }}>
                  {game.subMode === "sentenceBuilder" && game.solvedCount + game.skippedCount === 0 ? (
                    <>
                      Va dans <strong>Prompt & Import (1B)</strong> pour copier le prompt dédié et importer un pack de phrases FR → cible.
                    </>
                  ) : (
                    <>
                      Validées : <strong>{game.solvedCount}</strong> · Passées (-3 pts) : <strong>{game.skippedCount}</strong>
                    </>
                  )}
                </p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button className="mb-btn mb-btn-primary" onClick={() => startQuickGame(game.deckIds, game.subMode)}>
                    Rejouer / Relancer
                  </button>
                  {game.missedCards.length > 0 && (
                    <button
                      className="mb-btn"
                      onClick={() => {
                        setGame({ ...game, queue: shuffleArray(game.missedCards), missedCards: [], finished: false });
                        setPlacedTokenIds([]);
                        setPuzzleChecked(null);
                        setGameFeedback("");
                      }}
                    >
                      Rejouer les passées ({game.missedCards.length})
                    </button>
                  )}
                  <button className="mb-btn" onClick={() => setTab("import")}>
                    Aller à Prompt & Import
                  </button>
                </div>
              </div>
            ) : activePuzzle ? (
              <div style={{ marginTop: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <span className="mb-pill">Score : {game.score} pts</span>
                    <span className="mb-pill">Série : {game.streak}</span>
                    <span className="mb-pill">Restantes : {game.queue.length}</span>
                  </div>
                  <label style={{ fontSize: "0.85rem", cursor: "pointer" }}>
                    <input type="checkbox" checked={strictAccents} onChange={(e) => setStrictAccents(e.target.checked)} /> Strict
                  </label>
                </div>

                <div className="mb-note-box" style={{ padding: 18, marginTop: 12 }}>
                  <small style={{ color: "var(--ink-muted)", fontWeight: 600 }}>
                    Traduis et reconstruis en {activePuzzle.lang} (réponse cachée jusqu'à vérification) :
                  </small>
                  <div className="mb-answer-word" style={{ marginTop: 6 }}>
                    {activePuzzle.french}
                  </div>

                  <div className="mb-token-slot" aria-label="Phrase construite">
                    {placedTokenIds.length === 0 ? (
                      <span style={{ color: "var(--ink-muted)", fontSize: "0.9rem" }}>
                        Clique sur les mots ci-dessous pour reconstituer la phrase…
                      </span>
                    ) : (
                      placedTokenIds.map((id) => {
                        const tok = activePuzzle.pool.find((p) => p.id === id);
                        if (!tok) return null;
                        return (
                          <button
                            key={id}
                            type="button"
                            className="mb-token-btn is-placed"
                            onClick={() => {
                              setPuzzleChecked(null);
                              setPlacedTokenIds((prev) => prev.filter((x) => x !== id));
                            }}
                          >
                            {tok.text} ×
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
                    {activePuzzle.pool.map((item) => {
                      const used = placedTokenIds.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="mb-token-btn"
                          disabled={used}
                          onClick={() => {
                            setPuzzleChecked(null);
                            setPlacedTokenIds((prev) => [...prev, item.id]);
                          }}
                        >
                          {item.text}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {puzzleChecked && (
                  <div className="mb-note-box" style={{ borderLeftColor: puzzleChecked.ok ? "var(--ok)" : "var(--bad)" }}>
                    <strong>{puzzleChecked.ok ? "Bravo !" : "Correction :"}</strong>{" "}
                    <code>{puzzleChecked.expected}</code>
                    {!puzzleChecked.ok && puzzleChecked.user && (
                      <div style={{ marginTop: 4 }}>
                        Ta proposition : <code>{puzzleChecked.user}</code>
                      </div>
                    )}
                    {puzzleChecked.toneHint && (
                      <div style={{ marginTop: 4 }}>
                        <strong>Repère :</strong> {puzzleChecked.toneHint}
                      </div>
                    )}
                  </div>
                )}

                {gameFeedback && <p style={{ fontWeight: 600, color: "var(--accent)", marginTop: 10 }}>{gameFeedback}</p>}

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
                  <button className="mb-btn mb-btn-primary" disabled={!placedTokenIds.length} onClick={handleCheckPuzzle}>
                    Vérifier
                  </button>
                  {puzzleChecked?.ok && (
                    <button
                      className="mb-btn mb-rate-easy"
                      onClick={() => advanceGame({ success: true, message: "Phrase suivante !" })}
                    >
                      Suivante (+10 pts)
                    </button>
                  )}
                  <button
                    className="mb-btn"
                    onClick={() => {
                      setPlacedTokenIds([]);
                      setPuzzleChecked(null);
                    }}
                  >
                    Effacer
                  </button>
                  <button
                    className="mb-btn mb-rate-bad"
                    onClick={() =>
                      advanceGame({
                        success: false,
                        penaltyPoints: 3,
                        message: `-3 pts · Réponse : ${activePuzzle.tokens.join(" ")}`,
                      })
                    }
                  >
                    Passer (-3 pts)
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ marginTop: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <span className="mb-pill">Score : {game.score} pts</span>
                    <span className="mb-pill">Série : {game.streak}</span>
                    <span className="mb-pill">Restantes : {game.queue.length}</span>
                  </div>
                  <label style={{ fontSize: "0.85rem", cursor: "pointer" }}>
                    <input type="checkbox" checked={strictAccents} onChange={(e) => setStrictAccents(e.target.checked)} /> Strict
                  </label>
                </div>

                <div className="mb-note-box" style={{ padding: 20, marginTop: 12 }}>
                  <small style={{ color: "var(--ink-muted)", fontWeight: 600 }}>
                    {game.subMode === "pronunciation"
                      ? `À prononcer en ${activeGameEntry.card.front.lang || "langue cible"} :`
                      : "Rappel rapide :"}
                  </small>
                  <div className="mb-word">
                    {game.subMode === "pronunciation"
                      ? activeGameEntry.card.back.text
                      : activeGameEntry.card.front.text}
                  </div>
                  {gameShowAnswer && (
                    <div className="mb-note-box" style={{ borderLeftColor: "var(--ok)" }}>
                      <strong>Cible :</strong> {activeGameEntry.card.front.text} — <strong>Sens :</strong> {activeGameEntry.card.back.text}
                    </div>
                  )}
                </div>

                {gameFeedback && <p style={{ fontWeight: 600, color: "var(--accent)", marginTop: 10 }}>{gameFeedback}</p>}
                {gameSpoken && <p style={{ fontSize: "0.88rem", color: "var(--ink-muted)" }}>Dernière écoute : <code>{gameSpoken}</code></p>}

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
                  {game.subMode === "pronunciation" ? (
                    <button className="mb-btn mb-btn-primary" disabled={gameListening} onClick={handleGameListenAndCheck}>
                      {gameListening ? "Écoute en cours..." : "Prononcer (+10 pts)"}
                    </button>
                  ) : (
                    <button
                      className="mb-btn mb-rate-easy"
                      onClick={() =>
                        advanceGame({
                          success: true,
                          message: `+10 pts ! ${activeGameEntry.card.front.text} → ${activeGameEntry.card.back.text}`,
                        })
                      }
                    >
                      Validé (+10 pts)
                    </button>
                  )}
                  <button
                    className="mb-btn mb-rate-bad"
                    onClick={() =>
                      advanceGame({
                        success: false,
                        penaltyPoints: 3,
                        message: `-3 pts · Réponse : ${activeGameEntry.card.front.text}`,
                      })
                    }
                  >
                    Passer (-3 pts)
                  </button>
                  <button className="mb-btn" onClick={() => setGameShowAnswer((v) => !v)}>
                    {gameShowAnswer ? "Masquer la solution" : "Voir la solution"}
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {tab === "import" && (
          <section className="mb-panel">
            <h2 style={{ fontFamily: "'Fraunces', serif", marginTop: 0 }}>
              1A. Prompt & Import — Flashcards
            </h2>

            <label className="mb-field-label">
              Sujet / Thème
              <input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Ex. Vietnamien du Nord — leçon 4" />
            </label>

            <div style={{ marginTop: 12, padding: 12, borderRadius: 12, background: "var(--paper)", border: "1px solid var(--line)" }}>
              <label style={{ fontWeight: 600, fontSize: "0.9rem", cursor: "pointer", display: "block" }}>
                <input type="checkbox" checked={attachPdf} onChange={(e) => setAttachPdf(e.target.checked)} />{" "}
                Joindre un PDF (ajoute un rappel dans le prompt)
              </label>
              {attachPdf && (
                <div style={{ marginTop: 10 }}>
                  <label className="mb-btn" style={{ cursor: "pointer" }}>
                    {pdfName ? `PDF : ${pdfName}` : "Choisir le PDF"}
                    <input type="file" accept="application/pdf,.pdf" style={{ display: "none" }} onChange={(e) => setPdfName(e.target.files?.[0]?.name || "")} />
                  </label>
                </div>
              )}
              <label style={{ fontWeight: 600, fontSize: "0.9rem", cursor: "pointer", display: "block", marginTop: 10 }}>
                <input type="checkbox" checked={excludeExistingInDeck} onChange={(e) => setExcludeExistingInDeck(e.target.checked)} />{" "}
                Lister les cartes déjà présentes du lot cible pour éviter les doublons
              </label>
              <label className="mb-field-label" style={{ marginTop: 10 }}>
                Contexte complémentaire (optionnel)
                <input type="text" value={extraContext} onChange={(e) => setExtraContext(e.target.value)} />
              </label>
            </div>

            <div style={{ marginTop: 12, padding: 12, borderRadius: 12, background: "var(--paper)", border: "1px solid var(--line)" }}>
              <label style={{ fontWeight: 700, fontSize: "0.92rem", cursor: "pointer" }}>
                <input type="checkbox" checked={isLanguageMode} onChange={(e) => setIsLanguageMode(e.target.checked)} />{" "}
                Mode apprentissage de langue
              </label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", marginTop: 10 }}>
                <label style={{ fontSize: "0.88rem" }}>
                  Cartes :{" "}
                  <select style={{ width: "auto", padding: "6px 10px" }} value={cardCount} onChange={(e) => setCardCount(Number(e.target.value))}>
                    {[10, 15, 20, 30, 50, 80].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
                {isLanguageMode && (
                  <>
                    <label style={{ fontSize: "0.88rem" }}>
                      Langue :{" "}
                      <input type="text" value={targetLang} onChange={(e) => setTargetLang(e.target.value)} style={{ width: 92, padding: "6px 8px" }} />
                    </label>
                    <label style={{ fontSize: "0.88rem", cursor: "pointer" }}>
                      <input type="checkbox" checked={northVietnamese} onChange={(e) => setNorthVietnamese(e.target.checked)} /> Nord
                    </label>
                    <label style={{ fontSize: "0.88rem", cursor: "pointer" }}>
                      <input type="checkbox" checked={includeToneHint} onChange={(e) => setIncludeToneHint(e.target.checked)} /> Tons
                    </label>
                  </>
                )}
              </div>
            </div>

            <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="mb-btn mb-btn-accent" onClick={handleCopyPrompt}>Copier le prompt flashcards</button>
              {generatedPrompt && <button className="mb-btn" onClick={() => setGeneratedPrompt("")}>Masquer</button>}
            </div>
            {promptFeedback && <p style={{ color: "var(--accent)", fontWeight: 600, marginTop: 8 }}>{promptFeedback}</p>}
            {generatedPrompt && <pre className="mb-code-block"><code>{generatedPrompt}</code></pre>}

            <label className="mb-field-label">Destination de l'import</label>
            <select value={targetDeckId} onChange={(e) => setTargetDeckId(e.target.value)}>
              <option value="__NEW__">Créer un nouveau lot</option>
              {data.decks.map((d) => (
                <option key={d.id} value={d.id}>Étoffer : {d.title} ({d.cards.length} cartes)</option>
              ))}
            </select>

            {!selectedTargetDeck && (
              <label className="mb-field-label">
                Titre du nouveau lot
                <input type="text" value={importTitle} onChange={(e) => setImportTitle(e.target.value)} />
              </label>
            )}

            <label className="mb-field-label">JSON flashcards</label>
            <textarea rows={5} value={jsonText} onChange={(e) => setJsonText(e.target.value)} placeholder="Colle ici le bloc ```json ... ``` des flashcards..." />
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10 }}>
              <button className="mb-btn" onClick={handlePreview}>Prévisualiser</button>
              <button className="mb-btn mb-btn-primary" disabled={!previewCards} onClick={handleConfirmImport}>
                {selectedTargetDeck ? `Ajouter à « ${selectedTargetDeck.title} »` : "Créer le lot"}
              </button>
            </div>
            {importError && <p style={{ color: "var(--bad)", fontWeight: 600 }}>{importError}</p>}
            {previewCards && (
              <div className="mb-note-box" style={{ borderLeftColor: "var(--ok)" }}>
                <strong>{previewCards.length} carte(s) prête(s)</strong>
              </div>
            )}

            <hr style={{ border: "none", borderTop: "1px solid var(--line)", margin: "26px 0" }} />

            <h2 style={{ fontFamily: "'Fraunces', serif", marginTop: 0 }}>
              1B. Prompt & Import séparé — Jeu « Phrases à ordonner »
            </h2>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
              <input
                type="text"
                value={sentenceTopic}
                onChange={(e) => setSentenceTopic(e.target.value)}
                placeholder="Thème des phrases (ex. Vietnamien du Nord — repas)"
                style={{ flex: "1 1 260px" }}
              />
              <select
                style={{ width: "auto", padding: "10px 12px" }}
                value={sentenceCount}
                onChange={(e) => setSentenceCount(Number(e.target.value))}
              >
                <option value={10}>10 phrases</option>
                <option value={20}>20 phrases</option>
                <option value={30}>30 phrases</option>
              </select>
              <button className="mb-btn mb-btn-accent" onClick={handleCopySentencePrompt}>
                Copier le prompt phrases
              </button>
            </div>
            {sentenceFeedback && <p style={{ color: "var(--accent)", fontWeight: 600, marginTop: 8 }}>{sentenceFeedback}</p>}
            {sentencePrompt && <pre className="mb-code-block"><code>{sentencePrompt}</code></pre>}

            <label className="mb-field-label">Nom du pack de phrases</label>
            <input type="text" value={sentencePackTitle} onChange={(e) => setSentencePackTitle(e.target.value)} placeholder="Ex. Vietnamien — Leçon 4 phrases" />

            <label className="mb-field-label">JSON phrases à ordonner</label>
            <textarea rows={5} value={sentenceJsonText} onChange={(e) => setSentenceJsonText(e.target.value)} placeholder="Colle ici le bloc ```json ... ``` des phrases avec distracteurs..." />
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10 }}>
              <button className="mb-btn" onClick={handlePreviewSentences}>Prévisualiser phrases</button>
              <button className="mb-btn mb-btn-primary" disabled={!previewPuzzles} onClick={handleConfirmSentenceImport}>
                Importer le pack de phrases
              </button>
            </div>
            {sentenceImportError && <p style={{ color: "var(--bad)", fontWeight: 600 }}>{sentenceImportError}</p>}
            {previewPuzzles && (
              <div className="mb-note-box" style={{ borderLeftColor: "var(--ok)" }}>
                <strong>{previewPuzzles.length} phrase(s) prête(s)</strong>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}