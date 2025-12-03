// solution.js

import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import csv from "csv-parser";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();

// --------- Path setup ---------
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --------- Express setup ---------
const app = express();
const port = process.env.PORT || 3000;

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.set("view engine", "ejs");
app.use(express.static(path.join(__dirname, "public")));

// --------- Gemini AI state ---------
let genAI = null;
let model = null;
let aiEnabled = false;
let workingModelName = null;

// --------- Simple in‑memory sessions ---------
const userSessions = new Map();
let quiz = [];
let totalCorrect = 0;
let currentQuestion = {};

// Session middleware
app.use((req, res, next) => {
  if (!req.headers["user-session-id"]) {
    req.sessionId = `session_${Date.now()}_${Math.random()}`;
  } else {
    req.sessionId = req.headers["user-session-id"];
  }

  if (!userSessions.has(req.sessionId)) {
    userSessions.set(req.sessionId, {
      currentLevel: "basic",
      correctStreak: 0,
      incorrectStreak: 0,
      totalCorrect: 0,
      totalQuestions: 0,
      topic: "",
      questionHistory: [],
      useAI: true
    });
  }

  next();
});

// --------- Gemini initialization ---------
async function initializeGeminiAI() {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      console.error("❌ GEMINI_API_KEY not found in .env file");
      console.log("📝 Create .env with: GEMINI_API_KEY=your_actual_key");
      console.log("🔑 Get your key from: https://aistudio.google.com/app/apikey"); // [web:4]
      return false;
    }

    if (
      apiKey === "your_api_key_here" ||
      apiKey === "your_gemini_api_key_here" ||
      apiKey.trim() === ""
    ) {
      console.error("❌ API key not configured (using placeholder)");
      return false;
    }

    genAI = new GoogleGenerativeAI(apiKey); // Official SDK entry point [web:4][web:11]

    // Use currently available Gemini API models (text, generateContent). [web:18][web:31]
    const modelsToTry = [
      "gemini-2.0-flash",
      "gemini-2.0-pro-exp",
      "gemini-flash-latest",
      "gemini-pro-latest"
    ];

    console.log("🔍 Testing Gemini models...");

    for (const modelName of modelsToTry) {
      try {
        console.log(`   Trying ${modelName}...`);
        const testModel = genAI.getGenerativeModel({ model: modelName });
        const result = await testModel.generateContent("ping");
        await result.response;
        model = testModel;
        workingModelName = modelName;
        aiEnabled = true;
        console.log(`✅ Successfully connected using model: ${modelName}`);
        return true;
      } catch (error) {
        console.log(`   ❌ ${modelName} not available: ${error.message}`);
      }
    }

    console.error("❌ No working Gemini models found");
    console.log("💡 Check https://ai.google.dev/gemini-api/docs/models for valid ids."); // [web:18]
    return false;
  } catch (error) {
    console.error("❌ Failed to initialize Gemini AI:", error.message);
    return false;
  }
}

await initializeGeminiAI();

// --------- Views ---------
app.get("/", (req, res) => {
  res.render("main.ejs");
});

app.get("/basic", (req, res) => res.render("basic.ejs"));
app.get("/medium", (req, res) => res.render("medium.ejs"));
app.get("/hard", (req, res) => res.render("hard.ejs"));

// --------- CSV helper ---------
function readCSV(filePath) {
  return new Promise((resolve, reject) => {
    const results = [];
    fs.createReadStream(filePath)
      .pipe(csv())
      .on("data", (data) => results.push(data))
      .on("end", () => resolve(results))
      .on("error", (error) => reject(error));
  });
}

// --------- AI question generation ---------
async function generateAIQuestion(topic, level, previousQuestions = []) {
  if (!aiEnabled || !model) {
    throw new Error("AI not enabled. Check API key configuration.");
  }

  const difficultyDescriptions = {
    basic: "beginner-friendly, covering fundamental concepts and basic syntax",
    medium: "intermediate level, focusing on practical applications and problem-solving",
    hard: "advanced level, covering complex scenarios, optimization, and edge cases"
  };

  const topicMap = {
    c: "C Programming",
    python: "Python",
    javascript: "JavaScript",
    cplus: "C++",
    css: "CSS",
    html: "HTML",
    nodejs: "Node.js",
    sql: "SQL",
    java: "Java",
    numpy: "NumPy",
    pandas: "Pandas"
  };

  const fullTopicName = topicMap[topic] || topic;
  const previousContext =
    previousQuestions.length > 0
      ? `\n\nAvoid these topics already covered: ${previousQuestions
          .slice(-3)
          .map((q) => q.question)
          .join("; ")}`
      : "";

  const prompt = `Generate a ${difficultyDescriptions[level]} multiple-choice quiz question about ${fullTopicName}.

Requirements:
- Create ONE question appropriate for ${level} level
- Provide exactly 4 options labeled A, B, C, D
- Include the correct answer (A, B, C, or D)
- Provide a detailed explanation for why the answer is correct${previousContext}

IMPORTANT: Return ONLY valid JSON, no markdown, no extra text.

JSON format:
{
  "question": "Your question text here",
  "options": {
    "A": "First option",
    "B": "Second option",
    "C": "Third option",
    "D": "Fourth option"
  },
  "correctAnswer": "A",
  "explanation": "Detailed explanation here",
  "difficulty": "${level}"
}`;

  console.log("🤖 Generating AI question for", fullTopicName, "at", level, "level...");

  const result = await model.generateContent(prompt); // SDK usage [web:11]
  const response = await result.response;
  let text = response.text();

  let jsonText = text.trim();
  jsonText = jsonText.replace(/``````\n?/g, "").trim();

  const questionData = JSON.parse(jsonText);

  console.log(
    "✅ Successfully generated AI question:",
    questionData.question.substring(0, 50) + "..."
  );

  return {
    question: questionData.question,
    options: questionData.options,
    answer: questionData.correctAnswer,
    explanation: questionData.explanation,
    difficulty: level,
    aiGenerated: true
  };
}

// --------- AI hint generation ---------
async function generateHint(question, difficulty, hintNumber) {
  if (!aiEnabled || !model) {
    return "AI hints unavailable. Please check your API key configuration.";
  }

  const hintLevel = hintNumber === 1 ? "subtle" : "more direct";

  const prompt = `For this quiz question, provide a ${hintLevel} hint that helps guide toward the answer without giving it away directly.

Question: ${question.question}
Options: ${JSON.stringify(question.options)}
Difficulty: ${difficulty}

Hint ${hintNumber} should be ${hintLevel} and educational. Return ONLY the hint text, nothing else.`;

  console.log(`💡 Generating hint ${hintNumber}...`);

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const hint = response.text().trim();
    console.log("✅ Hint generated successfully");
    return hint;
  } catch (error) {
    console.error("❌ Error generating hint:", error.message);
    return "Hint unavailable at the moment. Please check your internet connection.";
  }
}

// --------- AI answer validation ---------
async function validateAnswer(userAnswer, correctAnswer, question) {
  try {
    const prompt = `Determine if the user's answer is correct for this quiz question.

Question: ${question.question}
Correct Answer: ${correctAnswer}
User's Answer: ${userAnswer}

Consider:
- Exact matches
- Semantically equivalent answers
- Common abbreviations
- Minor typos or spelling variations

Respond with ONLY "CORRECT" or "INCORRECT" followed by a brief explanation.
Format: CORRECT|explanation or INCORRECT|explanation`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text().trim();

    const upper = text.toUpperCase();
    const isCorrect = upper.startsWith("CORRECT");
    const explanation = text.split("|")[1] || "";

    return { isCorrect, explanation };
  } catch (error) {
    console.error("Error validating answer:", error);
    return {
      isCorrect:
        userAnswer.toLowerCase().trim() === correctAnswer.toLowerCase().trim(),
      explanation: "Standard comparison used."
    };
  }
}

// --------- Adaptive difficulty ---------
function adjustDifficulty(session) {
  const currentLevel = session.currentLevel;

  if (session.correctStreak >= 3 && currentLevel === "basic") {
    session.currentLevel = "medium";
    session.correctStreak = 0;
    session.incorrectStreak = 0;
    return { changed: true, newLevel: "medium", direction: "up" };
  } else if (session.correctStreak >= 3 && currentLevel === "medium") {
    session.currentLevel = "hard";
    session.correctStreak = 0;
    session.incorrectStreak = 0;
    return { changed: true, newLevel: "hard", direction: "up" };
  }

  if (session.incorrectStreak >= 2 && currentLevel === "hard") {
    session.currentLevel = "medium";
    session.correctStreak = 0;
    session.incorrectStreak = 0;
    return { changed: true, newLevel: "medium", direction: "down" };
  } else if (session.incorrectStreak >= 2 && currentLevel === "medium") {
    session.currentLevel = "basic";
    session.correctStreak = 0;
    session.incorrectStreak = 0;
    return { changed: true, newLevel: "basic", direction: "down" };
  }

  return { changed: false };
}

// --------- CSV fallback handler ---------
async function handleQuizRequestCSV(level, topic, res, sessionId = null) {
  totalCorrect = 0;
  try {
    let fileName;

    if (level === "basic") {
      const fileMap = {
        c: "cprogram.csv",
        python: "pythonquestions.csv",
        javascript: "javascript.csv",
        cplus: "cplus.csv",
        css: "css.csv",
        html: "html.csv",
        nodejs: "nodejs.csv",
        sql: "sql.csv",
        java: "java.csv",
        numpy: "numpy.csv",
        pandas: "pandas.csv"
      };
      fileName = fileMap[topic];
    } else if (level === "medium") {
      fileName = `${topic}medium.csv`;
    } else if (level === "hard") {
      fileName = `${topic}hard.csv`;
    }

    if (!fileName) {
      return res.status(404).send("Quiz not found");
    }

    const filePath = path.join(__dirname, "dataset", level, fileName);

    if (!fs.existsSync(filePath)) {
      return res.status(404).send("Quiz file not found");
    }

    quiz = await readCSV(filePath);

    if (quiz.length === 0) {
      return res.status(500).send("No questions found in the quiz file");
    }

    nextQuestion();
    console.log("CSV Question loaded:", currentQuestion);

    if (sessionId) {
      const session = userSessions.get(sessionId);
      res.render("index.ejs", {
        question: currentQuestion,
        sessionId: sessionId,
        currentLevel: session.currentLevel,
        stats: {
          correct: session.totalCorrect,
          total: session.totalQuestions,
          streak: session.correctStreak
        },
        aiMode: false
      });
    } else {
      res.render("index.ejs", { question: currentQuestion });
    }
  } catch (error) {
    console.error("Error handling quiz request:", error);
    res.status(500).send("Error loading quiz");
  }
}

// --------- AI‑powered quiz handler ---------
async function handleAIQuiz(sessionId, topic, res, manualLevel = null) {
  const session = userSessions.get(sessionId);
  session.topic = topic;

  if (manualLevel) {
    session.currentLevel = manualLevel;
  }

  if (!aiEnabled || !model) {
    console.error("⚠️  AI not enabled, falling back to CSV");
    session.useAI = false;
    return await handleQuizRequestCSV(session.currentLevel, topic, res, sessionId);
  }

  try {
    console.log("🎯 Attempting to generate AI question...");

    const question = await generateAIQuestion(
      topic,
      session.currentLevel,
      session.questionHistory
    );

    session.questionHistory.push(question);
    currentQuestion = question;

    console.log("✅ AI question generated successfully");
    console.log("📋 Question:", currentQuestion.question.substring(0, 60) + "...");

    res.render("index.ejs", {
      question: currentQuestion,
      sessionId: sessionId,
      currentLevel: session.currentLevel,
      stats: {
        correct: session.totalCorrect,
        total: session.totalQuestions,
        streak: session.correctStreak
      },
      aiMode: true
    });
  } catch (error) {
    console.error("❌ AI generation failed:", error.message);
    console.log("⚠️  Falling back to CSV questions");
    session.useAI = false;
    await handleQuizRequestCSV(session.currentLevel, topic, res, sessionId);
  }
}

// --------- Quiz routes ---------
app.get("/quiz/c", async (req, res) => {
  await handleAIQuiz(req.sessionId, "c", res);
});

app.get("/quiz/python", async (req, res) => {
  await handleAIQuiz(req.sessionId, "python", res);
});

app.get("/quiz/javascript", async (req, res) => {
  await handleAIQuiz(req.sessionId, "javascript", res);
});

app.get("/quiz/cplus", async (req, res) => {
  await handleAIQuiz(req.sessionId, "cplus", res);
});

app.get("/quiz/css", async (req, res) => {
  await handleAIQuiz(req.sessionId, "css", res);
});

app.get("/quiz/html", async (req, res) => {
  await handleAIQuiz(req.sessionId, "html", res);
});

app.get("/quiz/nodejs", async (req, res) => {
  await handleAIQuiz(req.sessionId, "nodejs", res);
});

app.get("/quiz/sql", async (req, res) => {
  await handleAIQuiz(req.sessionId, "sql", res);
});

app.get("/quiz/java", async (req, res) => {
  await handleAIQuiz(req.sessionId, "java", res);
});

app.get("/quiz/numpy", async (req, res) => {
  await handleAIQuiz(req.sessionId, "numpy", res);
});

app.get("/quiz/pandas", async (req, res) => {
  await handleAIQuiz(req.sessionId, "pandas", res);
});

// Medium & hard routes
const topics = [
  "c",
  "python",
  "javascript",
  "cplus",
  "css",
  "html",
  "nodejs",
  "sql",
  "java",
  "numpy",
  "pandas"
];

topics.forEach((topic) => {
  app.get(`/quiz/medium${topic}`, async (req, res) => {
    await handleAIQuiz(req.sessionId, topic, res, "medium");
  });

  app.get(`/quiz/hard${topic}`, async (req, res) => {
    await handleAIQuiz(req.sessionId, topic, res, "hard");
  });
});

// --------- Submit answer ---------
app.post("/submit", async (req, res) => {
  const session = userSessions.get(req.sessionId);
  let answer = (req.body.answer || "").trim();
  let isCorrect = false;
  let explanation = "";
  let levelChange = { changed: false };

  const correctAnswer =
    currentQuestion.answer ||
    currentQuestion.ans ||
    currentQuestion.correct_answer;

  if (currentQuestion.aiGenerated) {
    const validation = await validateAnswer(
      answer,
      correctAnswer,
      currentQuestion
    );
    isCorrect = validation.isCorrect;
    explanation = currentQuestion.explanation || validation.explanation;
  } else {
    isCorrect =
      correctAnswer &&
      answer &&
      correctAnswer.toLowerCase() === answer.toLowerCase();
  }

  session.totalQuestions++;

  if (isCorrect) {
    session.totalCorrect++;
    session.correctStreak++;
    session.incorrectStreak = 0;
    totalCorrect++;
  } else {
    session.incorrectStreak++;
    session.correctStreak = 0;
  }

  levelChange = adjustDifficulty(session);

  try {
    const nextQ = await generateAIQuestion(
      session.topic,
      session.currentLevel,
      session.questionHistory
    );
    session.questionHistory.push(nextQ);
    currentQuestion = nextQ;
  } catch (error) {
    console.error("Failed to generate next question:", error);
    nextQuestion();
  }

  res.render("index.ejs", {
    question: currentQuestion,
    wasCorrect: isCorrect,
    totalScore: session.totalCorrect,
    explanation: explanation,
    levelChange: levelChange,
    sessionId: req.sessionId,
    currentLevel: session.currentLevel,
    stats: {
      correct: session.totalCorrect,
      total: session.totalQuestions,
      streak: session.correctStreak
    },
    aiMode: !!currentQuestion.aiGenerated
  });
});

// --------- Hint endpoint ---------
app.post("/hint", async (req, res) => {
  const session = userSessions.get(req.sessionId);
  const hintNumber = Number(req.body.hintNumber) || 1;

  if (hintNumber > 2) {
    return res.json({ hint: "Maximum hints reached for this question." });
  }

  try {
    const hint = await generateHint(
      currentQuestion,
      session.currentLevel,
      hintNumber
    );
    res.json({ hint: hint, hintNumber: hintNumber });
  } catch (error) {
    res.json({ hint: "Unable to generate hint at this time." });
  }
});

// --------- Session utilities ---------
app.post("/reset-session", (req, res) => {
  const session = userSessions.get(req.sessionId);
  session.currentLevel = "basic";
  session.correctStreak = 0;
  session.incorrectStreak = 0;
  session.totalCorrect = 0;
  session.totalQuestions = 0;
  session.questionHistory = [];
  res.json({ message: "Session reset successfully" });
});

app.get("/session-stats", (req, res) => {
  const session = userSessions.get(req.sessionId);
  const accuracy =
    session.totalQuestions > 0
      ? ((session.totalCorrect / session.totalQuestions) * 100).toFixed(1)
      : 0;

  res.json({
    currentLevel: session.currentLevel,
    totalCorrect: session.totalCorrect,
    totalQuestions: session.totalQuestions,
    correctStreak: session.correctStreak,
    accuracy
  });
});

// --------- CSV question picker ---------
function nextQuestion() {
  if (quiz.length > 0) {
    const randomIndex = Math.floor(Math.random() * quiz.length);
    currentQuestion = quiz[randomIndex];
  }
}

// --------- Start server ---------
app.listen(port, () => {
  console.log("\n" + "=".repeat(50));
  console.log(`🚀 Server is running at http://localhost:${port}`);
  console.log("=".repeat(50));

  if (aiEnabled) {
    console.log("✅ AI-Powered Quiz Mode: ENABLED");
    console.log(`🤖 Using model: ${workingModelName}`);
  } else {
    console.log("⚠️  AI-Powered Quiz Mode: DISABLED");
    console.log("📁 Using CSV fallback questions");
  }

  console.log("=".repeat(50) + "\n");
});
