# StudySync Nova

StudySync Nova is a web application designed to help College students organize their studying and practice what they learn. Students can take practice quizzes, track their performance, and receive recommendations about which topics they should study next.

The goal is to make studying more organized and help students focus on topics they need to improve.

## Features

### Implemented

- **User Authentication:** Register and log in using a password that is securely hashed.
- **Course List:** View available courses, including sample CISC courses.
- **Practice Quizzes:** Generate multiple-choice quizzes for a selected topic.
- **Automatic Scoring:** Grade submitted answers on the server and save quiz results.
- **Adaptive Difficulty:** Adjust the difficulty of a topic's next quiz based on the previous quiz score.
- **Progress Tracking:** View performance by topic and identify areas that need more practice.
- **Study Recommendations:** Recommend topics based on quiz performance.
- **AI Quiz Generation:** Use the Gemini API to generate questions, with a mock-question fallback when the AI service is unavailable or returns an invalid response.


## Technologies Used

| Technology | Purpose |
|---|---|
| React | Frontend user interface |
| Vite | Frontend development and build tool |
| React Router | Frontend navigation |
| Node.js | Backend JavaScript runtime |
| Express.js | Backend API and routing |
| PostgreSQL | Store application data |
| Sequelize | Interact with the database using JavaScript |
| Supabase | Hosted PostgreSQL database |
| JWT | Handle authenticated sessions |
| bcrypt | Hash user passwords |
| Gemini API | Generate practice quiz questions |

## How It Works

1. A student creates an account and logs in.
2. The student chooses a course and a topic to practice.
3. The backend generates a multiple-choice quiz using the AI service or mock questions.
4. The student submits their answers.
5. The backend calculates the score and saves the results.
6. The application uses the student's recent performance to adjust the next quiz's difficulty.
7. The progress system identifies stronger topics and topics that need more practice.

### Adaptive Difficulty

StudySync Nova uses the previous completed quiz score for a topic to determine the next difficulty level:

## Project Structure

The repository is organized into a backend and a frontend.

```text
StudySync-Nova/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── controllers/
│   │   └── middleware/
│   ├── server.js
│   └── package.json
├── frontend/
├── .gitignore
└── README.md
```

- **config/** — Database and application configuration.
- **models/** — Sequelize models that represent database tables.
- **routes/** — Define API endpoints.
- **controllers/** — Handle requests and application logic.
- **middleware/** — Handle tasks such as checking authentication.
- **server.js** — Starts the Express server.
- **frontend/** — React and Vite frontend application.

## Testing

### Testing strategy

| Type | What it covers | How |
|---|---|---|
| Unit tests | Pure logic: adaptive difficulty, topic status, validation of Gemini output, shuffling, the question bank | `backend/tests/*.test.js` |
| Controller tests (with fakes) | Registration and login, the auth middleware, quiz creation, server-side scoring, progress and recommendations, and the Gemini retry, backup-model, saved-question and mock fallback chain | The real controllers and services run against a fake database and a fake Gemini client, so no network, Supabase or API quota is needed |
| Manual checks | The live Gemini API and the real database | `node test-gemini.js` prints real questions for grading, `node test-db.js` checks the database connection, plus clicking through the app |
| Question quality review | Whether generated questions are correct and fair | Graded by hand: is the key correct, is exactly one answer right, are the wrong answers plausible, does it fit the level |

### Running the tests

```bash
cd backend
npm install
npm test                # run every test
npm run test:coverage   # run the tests and print a coverage table
```

Reading the results: `ok` is a pass, and `not ok` is a failure with the file and line, the expected value and the actual value. A test marked `# TODO` is a known gap that is tracked on purpose (the double-submit race in `submitQuiz`).

### Test files

| File | What it checks |
|---|---|
| `adaptiveService.test.js`, `topicStatus.test.js` | Difficulty steps and score boundaries (39/40, 79/80, 59/60), status labels, invalid input |
| `aiService.test.js` | Validator rules, JSON parsing, shuffle keeps the answer key, mock questions, prompt contents |
| `aiService.fallback.test.js` | Retries on a 503, the backup model, a hung call timing out, saved questions, mock fallback |
| `questionBank.test.js` | Saving, de-duplication, topic matching, top-up from other levels, corrupt or unwritable files, serving a stocked topic before asking Gemini |
| `bankStore.test.js` | The database copy of the bank: loading saved questions on start, saving new ones, skipping duplicates |
| `chat.test.js` | The AI study helper: history cleaning, validation, the per-student rate limit, errors |
| `authController.test.js`, `authMiddleware.test.js` | Validation, duplicate emails, hashed passwords, token checks, expired and forged tokens |
| `quizController.test.js` | Adaptive difficulty, the answer key is never sent to the browser, scoring, 403/404/409 cases |
| `progressController.test.js` | Grouping by topic, averages, weakest-first order, recommendations, missed questions and study links |
| `resourceService.test.js` | Study links: always-valid search links, URL encoding, hand-picked pages only for the right course |
| `catalog.test.js` | The course catalog: unique codes, enough topics per course, original topics kept |



## Database

The application uses PostgreSQL to store its data. Sequelize provides the connection between the backend JavaScript code and the database.
