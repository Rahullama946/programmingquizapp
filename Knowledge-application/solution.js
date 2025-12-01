import bodyParser from "body-parser";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import csv from "csv-parser";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = 3000;

let quiz = [];
let totalCorrect = 0;
let currentQuestion = {};

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.set("view engine", "ejs");
app.use(express.static("public"));

// GET home page
app.get("/", async (req, res) => {
  res.render("main.ejs");
});

// GET quiz pages
app.get("/basic", async (req, res) => {
  res.render("basic.ejs");
});

app.get("/medium", async (req, res) => {
  res.render("medium.ejs");
});

app.get("/hard", async (req, res) => {
  res.render("hard.ejs");
});

// Helper function to read CSV files
function readCSV(filePath) {
  return new Promise((resolve, reject) => {
    const results = [];
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (data) => results.push(data))
      .on('end', () => resolve(results))
      .on('error', (error) => reject(error));
  });
}

// Helper function to handle quiz requests from CSV
async function handleQuizRequestCSV(level, topic, res) {
  totalCorrect = 0;
  try {
    let fileName;
    
    // Determine the CSV file name based on level and topic
    if (level === 'basic') {
      const fileMap = {
        'c': 'cprogram.csv',
        'python': 'pythonquestions.csv', 
        'javascript': 'javascript.csv',
        'cplus': 'cplus.csv',
        'css': 'css.csv',
        'html': 'html.csv',
        'nodejs': 'nodejs.csv',
        'sql': 'sql.csv',
        'java': 'java.csv',
        'numpy': 'numpy.csv',
        'pandas': 'pandas.csv'
      };
      fileName = fileMap[topic];
    } else if (level === 'medium') {
      fileName = `${topic}medium.csv`;
    } else if (level === 'hard') {
      fileName = `${topic}hard.csv`;
    }

    if (!fileName) {
      return res.status(404).send('Quiz not found');
    }

    const filePath = path.join(__dirname, 'dataset', level, fileName);
    
    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).send('Quiz file not found');
    }

    quiz = await readCSV(filePath);
    
    if (quiz.length === 0) {
      return res.status(500).send('No questions found in the quiz file');
    }
    
    nextQuestion();
    console.log(currentQuestion);
    res.render("index.ejs", { question: currentQuestion });
  } catch (error) {
    console.error('Error handling quiz request:', error);
    res.status(500).send('Error loading quiz');
  }
}

// Basic level routes
app.get("/quiz/c", async (req, res) => {
  await handleQuizRequestCSV('basic', 'c', res);
});

app.get("/quiz/python", async (req, res) => {
  await handleQuizRequestCSV('basic', 'python', res);
});

app.get("/quiz/javascript", async (req, res) => {
  await handleQuizRequestCSV('basic', 'javascript', res);
});

app.get("/quiz/cplus", async (req, res) => {
  await handleQuizRequestCSV('basic', 'cplus', res);
});

app.get("/quiz/css", async (req, res) => {
  await handleQuizRequestCSV('basic', 'css', res);
});

app.get("/quiz/html", async (req, res) => {
  await handleQuizRequestCSV('basic', 'html', res);
});

app.get("/quiz/nodejs", async (req, res) => {
  await handleQuizRequestCSV('basic', 'nodejs', res);
});

app.get("/quiz/sql", async (req, res) => {
  await handleQuizRequestCSV('basic', 'sql', res);
});

app.get("/quiz/java", async (req, res) => {
  await handleQuizRequestCSV('basic', 'java', res);
});

app.get("/quiz/numpy", async (req, res) => {
  await handleQuizRequestCSV('basic', 'numpy', res);
});

app.get("/quiz/pandas", async (req, res) => {
  await handleQuizRequestCSV('basic', 'pandas', res);
});

// Medium level routes
app.get("/quiz/mediumc", async (req, res) => {
  await handleQuizRequestCSV('medium', 'c', res);
});

app.get("/quiz/mediumpython", async (req, res) => {
  await handleQuizRequestCSV('medium', 'python', res);
});

app.get("/quiz/mediumjavascript", async (req, res) => {
  await handleQuizRequestCSV('medium', 'javascript', res);
});

app.get("/quiz/mediumcplus", async (req, res) => {
  await handleQuizRequestCSV('medium', 'cplus', res);
});

app.get("/quiz/mediumcss", async (req, res) => {
  await handleQuizRequestCSV('medium', 'css', res);
});

app.get("/quiz/mediumhtml", async (req, res) => {
  await handleQuizRequestCSV('medium', 'html', res);
});

app.get("/quiz/mediumnodejs", async (req, res) => {
  await handleQuizRequestCSV('medium', 'nodejs', res);
});

app.get("/quiz/mediumsql", async (req, res) => {
  await handleQuizRequestCSV('medium', 'sql', res);
});

app.get("/quiz/mediumjava", async (req, res) => {
  await handleQuizRequestCSV('medium', 'java', res);
});

app.get("/quiz/mediumnumpy", async (req, res) => {
  await handleQuizRequestCSV('medium', 'numpy', res);
});

app.get("/quiz/mediumpandas", async (req, res) => {
  await handleQuizRequestCSV('medium', 'pandas', res);
});

// Hard level routes
app.get("/quiz/hardc", async (req, res) => {
  await handleQuizRequestCSV('hard', 'c', res);
});

app.get("/quiz/hardpython", async (req, res) => {
  await handleQuizRequestCSV('hard', 'python', res);
});

app.get("/quiz/hardjavascript", async (req, res) => {
  await handleQuizRequestCSV('hard', 'javascript', res);
});

app.get("/quiz/hardcplus", async (req, res) => {
  await handleQuizRequestCSV('hard', 'cplus', res);
});

app.get("/quiz/hardcss", async (req, res) => {
  await handleQuizRequestCSV('hard', 'css', res);
});

app.get("/quiz/hardhtml", async (req, res) => {
  await handleQuizRequestCSV('hard', 'html', res);
});

app.get("/quiz/hardnodejs", async (req, res) => {
  await handleQuizRequestCSV('hard', 'nodejs', res);
});

app.get("/quiz/hardsql", async (req, res) => {
  await handleQuizRequestCSV('hard', 'sql', res);
});

app.get("/quiz/hardjava", async (req, res) => {
  await handleQuizRequestCSV('hard', 'java', res);
});

app.get("/quiz/hardnumpy", async (req, res) => {
  await handleQuizRequestCSV('hard', 'numpy', res);
});

app.get("/quiz/hardpandas", async (req, res) => {
  await handleQuizRequestCSV('hard', 'pandas', res);
});

// POST a new answer
app.post("/submit", (req, res) => {
  let answer = req.body.answer.trim();
  let isCorrect = false;
  
  // Check if currentQuestion has the answer property (might be 'ans' or 'answer' depending on CSV)
  const correctAnswer = currentQuestion.ans || currentQuestion.answer;
  
  if (correctAnswer && answer && correctAnswer.toLowerCase() === answer.toLowerCase()) {
    totalCorrect++;
    console.log(totalCorrect);
    isCorrect = true;
  }

  nextQuestion();
  res.render("index.ejs", {
    question: currentQuestion,
    wasCorrect: isCorrect,
    totalScore: totalCorrect,
  });
});

function nextQuestion() {
  if (quiz.length > 0) {
    const randomIndex = Math.floor(Math.random() * quiz.length);
    currentQuestion = quiz[randomIndex];
  }
}

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});