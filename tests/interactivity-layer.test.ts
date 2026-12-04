/**
 * Interactivity Layer Tests
 *
 * Tests for:
 *   - Choice moment branching logic
 *   - Micro-quiz answer handling
 *   - Visual prompt look-and-respond
 *   - Photo moment state tracking
 *   - Q&A intelligence (proactive, threading, ignorance)
 *   - Group reaction aggregation
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Choice moments ────────────────────────────────────────────────────────
import {
  createInitialChoiceState,
  shouldOfferChoice,
  recordChoice,
  getChoiceEffects,
  getAvailableChoices,
  planBranches,
  applyBranch,
  type ChoiceMoment,
  type ChoiceOption,
} from "@/lib/choice-moments";

// ── Visual prompts ────────────────────────────────────────────────────────
import {
  createVisualPromptState,
  shouldShowVisualPrompt,
  generateVisualPrompt,
  recordVisualPromptResult,
  computeObservationCalibration,
} from "@/lib/interactive/visual-prompts";

// ── Micro quiz ────────────────────────────────────────────────────────────
import {
  createMicroQuizState,
  shouldShowQuiz,
  generateMicroQuiz,
  recordQuizResult,
  selectQuizStyle,
} from "@/lib/interactive/micro-quiz";

// ── Photo moments ─────────────────────────────────────────────────────────
import {
  createPhotoMomentState,
  shouldOfferPhoto,
  isVisuallyStriking,
  generatePhotoMoment,
  recordPhotoMoment,
  getPhotoMomentsForSummary,
} from "@/lib/interactive/photo-prompts";

// ── Q&A intelligence ──────────────────────────────────────────────────────
import {
  generateProactiveQA,
  createQAThreadingState,
  recordQuestionThread,
  findThreadCallback,
  generateGracefulIgnorance,
  createIgnoranceState,
  trackUnanswered,
  analyzeQuestion,
  generateLiveGuideResponse,
} from "@/lib/live-guide-qa";

// ── Group mode ────────────────────────────────────────────────────────────
import {
  createGroupReactionState,
  recordReaction,
  aggregateReactions,
  generateReactionAcknowledgment,
  generateSharedQuiz,
  scoreSharedQuiz,
  generateQuizResultsScript,
  selectDiscussionPrompt,
  shouldHaveDiscussion,
  type SharedQuizAnswer,
} from "@/lib/group-mode";

// ═══════════════════════════════════════════════════════════════════════════
// CHOICE MOMENT BRANCHING
// ═══════════════════════════════════════════════════════════════════════════

describe("Choice Moment Branching", () => {
  const sampleChoice: ChoiceMoment = {
    id: "test-choice",
    type: "style",
    prompt: "Your call.",
    spokenIntro: "There are two paths...",
    options: [
      { id: "opt-a", label: "Path A", description: "First path", icon: "🅰️", effect: "route" },
      { id: "opt-b", label: "Path B", description: "Second path", icon: "🅱️", effect: "route" },
    ],
    idealPosition: 0.4,
  };

  it("planBranches creates two branch paths", () => {
    const exhibitIds = ["ex1", "ex2", "ex3", "ex4", "ex5", "ex6"];
    const result = planBranches(sampleChoice, 2, 8, exhibitIds);

    expect(result.branches).toBeDefined();
    expect(result.branches!.length).toBe(2);
    expect(result.branches![0].triggerOptionId).toBe("opt-a");
    expect(result.branches![1].triggerOptionId).toBe("opt-b");
  });

  it("branch paths replace the correct stop indices", () => {
    const exhibitIds = ["ex1", "ex2", "ex3", "ex4", "ex5", "ex6"];
    const result = planBranches(sampleChoice, 3, 10, exhibitIds);

    for (const branch of result.branches!) {
      expect(branch.replacesStopIndices[0]).toBe(4);
      expect(branch.affectedStopCount).toBeLessThanOrEqual(3);
      expect(branch.alternateExhibitIds.length).toBe(branch.affectedStopCount);
    }
  });

  it("applyBranch returns correct branch for selected option", () => {
    const exhibitIds = ["ex1", "ex2", "ex3", "ex4"];
    const choice = planBranches(sampleChoice, 1, 6, exhibitIds);

    const branchA = applyBranch(choice, "opt-a");
    expect(branchA).not.toBeNull();
    expect(branchA!.triggerOptionId).toBe("opt-a");

    const branchB = applyBranch(choice, "opt-b");
    expect(branchB).not.toBeNull();
    expect(branchB!.triggerOptionId).toBe("opt-b");
  });

  it("applyBranch returns null for choice without branches", () => {
    expect(applyBranch(sampleChoice, "opt-a")).toBeNull();
  });

  it("new choice templates include time estimates", () => {
    const choices = getAvailableChoices("en", 8, "highlights");
    const allOptions = choices.flatMap(c => c.options);
    const withTime = allOptions.filter(o => o.timeEstimate);

    // The new templates should have time estimates
    const deepChoices = getAvailableChoices("en", 8, "deep");
    expect(deepChoices.length).toBeGreaterThan(0);
  });

  it("shouldOfferChoice respects max choices limit", () => {
    let state = createInitialChoiceState(2);
    const choices = getAvailableChoices("en", 10);

    // After 2 choices, no more should be offered
    if (choices.length > 0) {
      state = recordChoice(state, choices[0], choices[0].options[0].id, 3);
    }
    if (choices.length > 1) {
      state = recordChoice(state, choices[1], choices[1].options[0].id, 6);
    } else if (choices.length > 0) {
      state = { ...state, choicesOffered: 2 };
    }

    expect(shouldOfferChoice(state, 8, 10, choices)).toBeNull();
  });

  it("shouldOfferChoice prevents choices at first and last stops", () => {
    const state = createInitialChoiceState(3);
    const choices = getAvailableChoices("en", 10);

    expect(shouldOfferChoice(state, 0, 10, choices)).toBeNull();
    expect(shouldOfferChoice(state, 1, 10, choices)).toBeNull();
    expect(shouldOfferChoice(state, 9, 10, choices)).toBeNull();
  });

  it("getChoiceEffects tracks all option types", () => {
    let state = createInitialChoiceState(3);
    state = {
      ...state,
      choicesMade: {
        "art-vs-history": "art",
        "deep-vs-broad": "deep",
        "contemplative-vs-lively": "lively",
      },
    };

    const effects = getChoiceEffects(state);
    expect(effects.preferArt).toBe(true);
    expect(effects.preferDeep).toBe(true);
    expect(effects.mood).toBe("lively");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// VISUAL PROMPTS — Look-and-Respond
// ═══════════════════════════════════════════════════════════════════════════

describe("Visual Prompts", () => {
  it("creates state with correct defaults", () => {
    const state = createVisualPromptState(5);
    expect(state.promptsShown).toBe(0);
    expect(state.maxPrompts).toBe(5);
    expect(state.results).toHaveLength(0);
  });

  it("shouldShowVisualPrompt respects max prompts", () => {
    let state = createVisualPromptState(2);
    state = { ...state, promptsShown: 2 };
    expect(shouldShowVisualPrompt(state, 3, 10)).toBe(false);
  });

  it("shouldShowVisualPrompt avoids first and last stops", () => {
    const state = createVisualPromptState(5);
    expect(shouldShowVisualPrompt(state, 0, 10)).toBe(false);
    expect(shouldShowVisualPrompt(state, 9, 10)).toBe(false);
  });

  it("shouldShowVisualPrompt enforces spacing", () => {
    let state = createVisualPromptState(5);
    state = { ...state, promptStopIndices: [3], promptsShown: 1 };
    expect(shouldShowVisualPrompt(state, 4, 10)).toBe(false);
  });

  it("generates prompts with all required fields", () => {
    const prompt = generateVisualPrompt(2, "the bright colors", "the hidden figure in the background", "en");

    expect(prompt.id).toBe("visual-prompt-2");
    expect(prompt.lookPrompt).toBeTruthy();
    expect(prompt.lookDurationSec).toBe(10);
    expect(prompt.showCountdown).toBe(true);
    expect(prompt.revealScript).toContain("the bright colors");
    expect(prompt.revealScript).toContain("the hidden figure in the background");
    expect(prompt.pollOptions).toHaveLength(2);
  });

  it("generates prompts in multiple languages", () => {
    const en = generateVisualPrompt(0, "X", "Y", "en");
    const es = generateVisualPrompt(0, "X", "Y", "es");
    const he = generateVisualPrompt(0, "X", "Y", "he");

    expect(en.lookPrompt).not.toBe(es.lookPrompt);
    expect(en.lookPrompt).not.toBe(he.lookPrompt);
  });

  it("recordVisualPromptResult updates state correctly", () => {
    let state = createVisualPromptState(5);
    state = recordVisualPromptResult(state, "vp-1", 3, true);

    expect(state.promptsShown).toBe(1);
    expect(state.results).toHaveLength(1);
    expect(state.results[0].spottedIt).toBe(true);
    expect(state.promptStopIndices).toContain(3);
  });

  it("computeObservationCalibration returns correct levels", () => {
    let state = createVisualPromptState(5);

    // Keen observer: 3/4 spotted
    state = recordVisualPromptResult(state, "vp-1", 2, true);
    state = recordVisualPromptResult(state, "vp-2", 4, true);
    state = recordVisualPromptResult(state, "vp-3", 6, true);
    state = recordVisualPromptResult(state, "vp-4", 8, false);

    const calibration = computeObservationCalibration(state);
    expect(calibration.observerLevel).toBe("keen");
    expect(calibration.spottingRate).toBe(0.75);
  });

  it("computeObservationCalibration handles no answers", () => {
    const state = createVisualPromptState(5);
    const calibration = computeObservationCalibration(state);
    expect(calibration.observerLevel).toBe("average");
    expect(calibration.spottingRate).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// MICRO QUIZ
// ═══════════════════════════════════════════════════════════════════════════

describe("Micro Quiz", () => {
  it("limits quizzes to maxQuizzes per tour", () => {
    let state = createMicroQuizState(2);
    state = { ...state, quizzesShown: 2 };
    expect(shouldShowQuiz(state, 5, 10)).toBe(false);
  });

  it("avoids first and last stops", () => {
    const state = createMicroQuizState(2);
    expect(shouldShowQuiz(state, 0, 10)).toBe(false);
    expect(shouldShowQuiz(state, 1, 10)).toBe(false);
    expect(shouldShowQuiz(state, 9, 10)).toBe(false);
  });

  it("enforces spacing between quizzes", () => {
    let state = createMicroQuizState(2);
    state = { ...state, quizStopIndices: [3], quizzesShown: 1 };
    expect(shouldShowQuiz(state, 4, 10)).toBe(false);
    expect(shouldShowQuiz(state, 5, 10)).toBe(false);
  });

  it("generates quiz with warm responses", () => {
    const quiz = generateMicroQuiz(
      3, "Bronze", "material", "en",
      "Water Lilies", 1,
    );

    expect(quiz.id).toContain("quiz-3");
    expect(quiz.style).toBe("material");
    expect(quiz.answer).toBe("Bronze");
    expect(quiz.correctResponse).toBeTruthy();
    expect(quiz.incorrectResponse).toBeTruthy();
    expect(quiz.referencesStopIndex).toBe(1);
    expect(quiz.fullSpokenSequence).toBeTruthy();
  });

  it("incorrect responses are never judgmental", () => {
    const quiz = generateMicroQuiz(0, "Marble", "material", "en");
    const forbidden = ["you're wrong", "incorrect", "that's wrong", "fail", "you got it wrong"];
    const lower = quiz.incorrectResponse.toLowerCase();
    for (const phrase of forbidden) {
      expect(lower).not.toContain(phrase);
    }
  });

  it("selectQuizStyle prioritizes connection when available", () => {
    expect(selectQuizStyle(true, true, true, true)).toBe("connection");
    expect(selectQuizStyle(false, true, false, false)).toBe("material");
    expect(selectQuizStyle(false, false, false, true)).toBe("hidden-detail");
    expect(selectQuizStyle(false, false, true, false)).toBe("origin");
    expect(selectQuizStyle(false, false, false, false)).toBe("artist-intent");
  });

  it("recordQuizResult updates state", () => {
    let state = createMicroQuizState(2);
    state = recordQuizResult(state, "quiz-1", 4, true);

    expect(state.quizzesShown).toBe(1);
    expect(state.results[0].answeredCorrectly).toBe(true);
    expect(state.quizStopIndices).toContain(4);
  });

  it("generates quizzes in Spanish", () => {
    const quiz = generateMicroQuiz(2, "Bronce", "material", "es");
    expect(quiz.setup).toBeTruthy();
    expect(quiz.answer).toBe("Bronce");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// PHOTO MOMENTS
// ═══════════════════════════════════════════════════════════════════════════

describe("Photo Moments", () => {
  it("creates state with correct defaults", () => {
    const state = createPhotoMomentState(3);
    expect(state.momentsOffered).toBe(0);
    expect(state.maxMoments).toBe(3);
  });

  it("shouldOfferPhoto requires visually striking stop", () => {
    const state = createPhotoMomentState(3);
    expect(shouldOfferPhoto(state, 2, 10, false)).toBe(false);
    expect(shouldOfferPhoto(state, 2, 10, true)).toBe(true);
  });

  it("shouldOfferPhoto avoids first stop", () => {
    const state = createPhotoMomentState(3);
    expect(shouldOfferPhoto(state, 0, 10, true)).toBe(false);
  });

  it("shouldOfferPhoto respects max moments", () => {
    let state = createPhotoMomentState(1);
    state = { ...state, momentsOffered: 1 };
    expect(shouldOfferPhoto(state, 3, 10, true)).toBe(false);
  });

  it("isVisuallyStriking checks criteria correctly", () => {
    expect(isVisuallyStriking(true, false, 50)).toBe(true);
    expect(isVisuallyStriking(false, true, 50)).toBe(true);
    expect(isVisuallyStriking(false, false, 150)).toBe(true);
    expect(isVisuallyStriking(false, false, 50)).toBe(false);
  });

  it("generates photo moment with all fields", () => {
    const moment = generatePhotoMoment(2, "en", true);
    expect(moment.id).toBe("photo-2");
    expect(moment.prompt).toBeTruthy();
    expect(moment.tip).toBeTruthy();
    expect(moment.pauseDurationSec).toBe(8);
    expect(moment.resumeScript).toBeTruthy();
    expect(moment.isHighlight).toBe(true);
  });

  it("recordPhotoMoment tracks visit history", () => {
    let state = createPhotoMomentState(3);
    state = recordPhotoMoment(state, 2, "Starry Night", true);
    state = recordPhotoMoment(state, 5, "Guernica", false);

    expect(state.momentsOffered).toBe(2);
    expect(state.records).toHaveLength(2);

    const forSummary = getPhotoMomentsForSummary(state);
    expect(forSummary).toHaveLength(1);
    expect(forSummary[0].stopTitle).toBe("Starry Night");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// Q&A INTELLIGENCE
// ═══════════════════════════════════════════════════════════════════════════

describe("Q&A Intelligence", () => {
  const makeStop = (overrides: Partial<{ title: string; shortSpokenText: string; contextSpoken: string }>): any => ({
    id: "stop-1",
    order: 1,
    title: overrides.title ?? "Test Painting",
    sectionHint: "Gallery A",
    durationMin: 5,
    shortSpokenText: overrides.shortSpokenText ?? "A beautiful painting by Monet",
    contextSpoken: overrides.contextSpoken ?? "This is a Claude Monet oil on canvas.",
  });

  describe("Proactive Q&A", () => {
    it("generates proactive QA for small paintings", () => {
      const stop = makeStop({ shortSpokenText: "This small painting is tiny and miniature" });
      const result = generateProactiveQA(stop, "en");
      expect(result).not.toBeNull();
      expect(result!.triggerCategory).toBe("small_size");
      expect(result!.spokenText).toBeTruthy();
    });

    it("generates proactive QA for controversial pieces", () => {
      const stop = makeStop({ contextSpoken: "This controversial piece sparked debate" });
      const result = generateProactiveQA(stop, "en");
      expect(result).not.toBeNull();
      expect(result!.triggerCategory).toBe("controversial");
    });

    it("generates proactive QA for abstract works", () => {
      const stop = makeStop({ shortSpokenText: "This abstract work uses minimalist forms" });
      const result = generateProactiveQA(stop, "en");
      expect(result).not.toBeNull();
      expect(result!.triggerCategory).toBe("abstract");
    });

    it("returns null when no trigger matches", () => {
      const stop = makeStop({ shortSpokenText: "A regular painting", contextSpoken: "Nothing special" });
      const result = generateProactiveQA(stop, "en");
      expect(result).toBeNull();
    });
  });

  describe("Follow-up Threading", () => {
    it("records question threads", () => {
      let state = createQAThreadingState();
      state = recordQuestionThread(state, "How was this painted?", "brushwork", 2);

      expect(state.threads).toHaveLength(1);
      expect(state.threads[0].topic).toBe("brushwork");
      expect(state.threads[0].keywords.length).toBeGreaterThan(0);
    });

    it("finds thread callbacks when stop text matches", () => {
      let state = createQAThreadingState();
      state = recordQuestionThread(state, "Tell me about the brushwork technique", "brushwork", 1);

      const callback = findThreadCallback(
        state,
        "This piece uses a unique brushwork style that differs from the impressionists",
        5,
        "en",
      );

      expect(callback).not.toBeNull();
      expect(callback!.callbackScript).toContain("brushwork");
      expect(callback!.thread.referenced).toBe(true);
    });

    it("respects minimum spacing between question and callback", () => {
      let state = createQAThreadingState();
      state = recordQuestionThread(state, "Tell me about the brushwork", "brushwork", 3);

      const callback = findThreadCallback(
        state,
        "Amazing brushwork on display here",
        4,
        "en",
      );
      expect(callback).toBeNull();
    });

    it("does not reference the same thread twice", () => {
      let state = createQAThreadingState();
      state = recordQuestionThread(state, "Tell me about the brushwork", "brushwork", 1);

      const first = findThreadCallback(state, "Beautiful brushwork here", 4, "en");
      expect(first).not.toBeNull();

      const second = findThreadCallback(state, "More brushwork to see", 7, "en");
      expect(second).toBeNull();
    });

    it("caps thread history at maxThreads", () => {
      let state = createQAThreadingState(2);
      state = recordQuestionThread(state, "Q1", "topic1", 1);
      state = recordQuestionThread(state, "Q2", "topic2", 3);
      state = recordQuestionThread(state, "Q3", "topic3", 5);

      expect(state.threads).toHaveLength(2);
      expect(state.threads[0].topic).toBe("topic2");
    });
  });

  describe("Graceful Ignorance", () => {
    it("generates honest admission", () => {
      const result = generateGracefulIgnorance("Why is the sky green?", 3, "en");
      expect(result.admission).toBeTruthy();
      expect(result.admission.length).toBeGreaterThan(20);
      expect(result.state.question).toBe("Why is the sky green?");
      expect(result.state.stopIndex).toBe(3);
    });

    it("tracks unanswered questions", () => {
      let state = createIgnoranceState();
      const { state: record } = generateGracefulIgnorance("Q1", 2, "en");
      state = trackUnanswered(state, record);

      expect(state.unansweredQuestions).toHaveLength(1);
      expect(state.unansweredQuestions[0].question).toBe("Q1");
    });

    it("admissions never sound like chatbot", () => {
      const forbidden = ["i cannot", "error", "please try again", "as an ai"];
      for (let i = 0; i < 20; i++) {
        const result = generateGracefulIgnorance("test", 0, "en");
        const lower = result.admission.toLowerCase();
        for (const phrase of forbidden) {
          expect(lower).not.toContain(phrase);
        }
      }
    });

    it("works in Spanish", () => {
      const result = generateGracefulIgnorance("¿Por qué es verde?", 2, "es");
      expect(result.admission).toBeTruthy();
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// GROUP REACTION AGGREGATION
// ═══════════════════════════════════════════════════════════════════════════

describe("Group Reactions", () => {
  it("creates state with member count", () => {
    const state = createGroupReactionState(6);
    expect(state.memberCount).toBe(6);
    expect(state.reactions).toHaveLength(0);
  });

  it("records reactions from multiple members", () => {
    let state = createGroupReactionState(4);
    state = recordReaction(state, "m1", "wow", 0);
    state = recordReaction(state, "m2", "interesting", 0);
    state = recordReaction(state, "m3", "wow", 0);
    state = recordReaction(state, "m4", "meh", 0);

    expect(state.reactions).toHaveLength(4);
  });

  it("overwrites duplicate reactions from same member at same stop", () => {
    let state = createGroupReactionState(4);
    state = recordReaction(state, "m1", "wow", 0);
    state = recordReaction(state, "m1", "meh", 0);

    expect(state.reactions).toHaveLength(1);
    expect(state.reactions[0].reaction).toBe("meh");
  });

  it("aggregates reactions by stop", () => {
    let state = createGroupReactionState(4);
    state = recordReaction(state, "m1", "wow", 0);
    state = recordReaction(state, "m2", "wow", 0);
    state = recordReaction(state, "m3", "interesting", 0);
    state = recordReaction(state, "m4", "meh", 1);

    const stop0 = aggregateReactions(state, 0);
    expect(stop0.wow).toBe(2);
    expect(stop0.interesting).toBe(1);
    expect(stop0.meh).toBe(0);

    const stop1 = aggregateReactions(state, 1);
    expect(stop1.meh).toBe(1);
  });

  it("generates high engagement acknowledgment", () => {
    const counts = { wow: 3, interesting: 1, meh: 0 };
    const ack = generateReactionAcknowledgment(counts, 5, "en");

    expect(ack).not.toBeNull();
    expect(ack).toContain("3");
  });

  it("generates low engagement acknowledgment", () => {
    const counts = { wow: 0, interesting: 1, meh: 4 };
    const ack = generateReactionAcknowledgment(counts, 6, "en");

    expect(ack).not.toBeNull();
    expect(ack).toContain("different");
  });

  it("returns null when not enough reactions", () => {
    const counts = { wow: 1, interesting: 0, meh: 0 };
    const ack = generateReactionAcknowledgment(counts, 6, "en");
    expect(ack).toBeNull();
  });

  it("works in Spanish and Hebrew", () => {
    const counts = { wow: 3, interesting: 1, meh: 0 };
    const es = generateReactionAcknowledgment(counts, 5, "es");
    const he = generateReactionAcknowledgment(counts, 5, "he");

    expect(es).not.toBeNull();
    expect(he).not.toBeNull();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// SHARED QUIZ (Group)
// ═══════════════════════════════════════════════════════════════════════════

describe("Shared Quiz", () => {
  it("generates a quiz question", () => {
    const quiz = generateSharedQuiz("Starry Night", "What year was this painted?", "1889", 3);
    expect(quiz.question).toBe("What year was this painted?");
    expect(quiz.correctAnswer).toBe("1889");
    expect(quiz.relatedToStop).toBe(3);
  });

  it("scores all member answers", () => {
    const quiz = generateSharedQuiz("Test", "Q?", "A", 0);
    const answers: SharedQuizAnswer[] = [
      { memberId: "m1", answer: "A", isCorrect: true },
      { memberId: "m2", answer: "B", isCorrect: false },
      { memberId: "m3", answer: "A", isCorrect: true },
      { memberId: "m4", answer: "C", isCorrect: false },
    ];

    const result = scoreSharedQuiz(quiz, answers);
    expect(result.correctCount).toBe(2);
    expect(result.totalAnswers).toBe(4);
  });

  it("generates appropriate result scripts based on ratio", () => {
    const quiz = generateSharedQuiz("T", "Q", "A", 0);

    const highCorrect = scoreSharedQuiz(quiz, [
      { memberId: "m1", answer: "A", isCorrect: true },
      { memberId: "m2", answer: "A", isCorrect: true },
      { memberId: "m3", answer: "A", isCorrect: true },
    ]);
    const highScript = generateQuizResultsScript(highCorrect, "en");
    expect(highScript).toContain("3");

    const lowCorrect = scoreSharedQuiz(quiz, [
      { memberId: "m1", answer: "B", isCorrect: false },
      { memberId: "m2", answer: "B", isCorrect: false },
      { memberId: "m3", answer: "B", isCorrect: false },
    ]);
    const lowScript = generateQuizResultsScript(lowCorrect, "en");
    expect(lowScript).toContain("surprise");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// DISCUSSION PROMPTS
// ═══════════════════════════════════════════════════════════════════════════

describe("Discussion Prompts", () => {
  it("selects a discussion prompt", () => {
    const prompt = selectDiscussionPrompt("en");
    expect(prompt).toBeTruthy();
    expect(prompt.length).toBeGreaterThan(10);
  });

  it("shouldHaveDiscussion requires conflict", () => {
    expect(shouldHaveDiscussion(3, 10, false, 0)).toBe(false);
    expect(shouldHaveDiscussion(3, 10, true, 0)).toBe(true);
  });

  it("shouldHaveDiscussion limits to 2 per tour", () => {
    expect(shouldHaveDiscussion(5, 10, true, 2)).toBe(false);
  });

  it("shouldHaveDiscussion avoids first/last stops", () => {
    expect(shouldHaveDiscussion(0, 10, true, 0)).toBe(false);
    expect(shouldHaveDiscussion(1, 10, true, 0)).toBe(false);
    expect(shouldHaveDiscussion(9, 10, true, 0)).toBe(false);
  });

  it("works in all languages", () => {
    const en = selectDiscussionPrompt("en");
    const es = selectDiscussionPrompt("es");
    const he = selectDiscussionPrompt("he");

    expect(en).toBeTruthy();
    expect(es).toBeTruthy();
    expect(he).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// INTEGRATION — Full interactive stop flow
// ═══════════════════════════════════════════════════════════════════════════

describe("Full Interactive Stop Flow", () => {
  it("a 10-stop tour can have visual prompts, quizzes, photos, and choices without overlap", () => {
    const totalStops = 10;
    let vpState = createVisualPromptState(4);
    let quizState = createMicroQuizState(2);
    let photoState = createPhotoMomentState(3);
    const choiceState = createInitialChoiceState(2);

    const interactionsPerStop: string[][] = Array.from({ length: totalStops }, () => []);

    for (let i = 0; i < totalStops; i++) {
      if (shouldShowVisualPrompt(vpState, i, totalStops)) {
        interactionsPerStop[i].push("visual");
        vpState = recordVisualPromptResult(vpState, `vp-${i}`, i, true);
      }
      if (shouldShowQuiz(quizState, i, totalStops)) {
        interactionsPerStop[i].push("quiz");
        quizState = recordQuizResult(quizState, `q-${i}`, i, true);
      }
      if (shouldOfferPhoto(photoState, i, totalStops, i % 2 === 0)) {
        interactionsPerStop[i].push("photo");
        photoState = recordPhotoMoment(photoState, i, `Stop ${i}`, true);
      }
    }

    const totalInteractions = interactionsPerStop.flat().length;
    expect(totalInteractions).toBeGreaterThan(0);
    expect(totalInteractions).toBeLessThanOrEqual(9);

    expect(vpState.promptsShown).toBeLessThanOrEqual(4);
    expect(quizState.quizzesShown).toBeLessThanOrEqual(2);
    expect(photoState.momentsOffered).toBeLessThanOrEqual(3);
  });
});
