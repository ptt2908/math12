# Math 12 – Class website

*Bản tiếng Việt: [README.vi.md](README.vi.md)*

A small website for teaching Grade 12 mathematics (Vietnamese 2018 curriculum). The teacher builds a question bank, generates exams in the national high-school exam format (Multiple choice, True/False, Short answer), assigns them to students and gets automatic grading. The interface is bilingual (**VI / EN** switch).

## Run it on your computer

1. Install **Node.js** (LTS) from https://nodejs.org. No other packages are needed.
2. Double-click **`start.bat`**, or open a terminal in this folder and run:
   ```
   node server.js
   ```
3. Open **http://localhost:3000**.
4. On first visit, create the teacher account (the site's only admin account).
5. Go to **Students** to create an account for each student.

Press `Ctrl + C` in the server window to stop it.

**Students on other devices**
- **Same Wi-Fi:** the server window prints an address like `http://192.168.x.x:3000`. If Windows asks about the firewall, allow Node.js on private networks.
- **From home / anywhere:** deploy the site for free (Render + Turso). See **[DEPLOY.md](DEPLOY.md)**.

## Features

| Area | What it does |
|---|---|
| Accounts | One teacher account. The teacher creates student accounts, resets passwords and keeps private notes. Everyone can change their own password. |
| Question bank | 3 question types, LaTeX formulas between `$` signs with live preview, figures (choose a file or paste with Ctrl+V), worked solutions, chapter / lesson / level (Recall, Understand, Apply) tags, filters and search. |
| Exam builder | Build from a blueprint (chapter × type × level, random pick) or pick questions by hand. Multiple versions with shuffled questions and options. |
| Export | Print / save as PDF in the official layout (with or without solutions), answer key for every version, Word (.doc) export. |
| Assignments | Choose exam, students, time limit and optional deadline; show or hide solutions after submission; allow a retake. |
| Taking an exam | Countdown timer, autosave (reloading the page loses nothing), automatic submission when time runs out, instant grading. |
| Progress | Score history chart, score by chapter, detailed review of each attempt. |
| Bilingual UI | **VI / EN** switch in the sidebar (also on the sign-in and print pages) changes the interface, printouts and messages. Question content stays as written. |

### Scoring

Follows the Vietnamese national high-school exam format (from 2025):

- **Part I:** 0.25 points per question.
- **Part II:** up to 1 point per question – 1 correct statement: 0.1; 2: 0.25; 3: 0.5; all 4: 1 point.
- **Part III:** 0.5 points per question.

The final score is scaled to 10. For short answers, `0,16` and `0.16` count as the same.

## Writing formulas

| To show | Type |
|---|---|
| Fraction | `$\dfrac{a}{b}$` |
| Square root | `$\sqrt{x}$` |
| Integral | `$\displaystyle\int_0^1 x^2\,dx$` |
| Vector | `$\vec{u}$` |
| System | `$\begin{cases} x = 1 + t \\ y = 2t \end{cases}$` |
| Table | One row per line like `\| cell 1 \| cell 2 \|`, header separated by `\|---\|---\|` |

The toolbar above the question box inserts the common ones.

**Word export:** formulas stay as `$...$`. With MathType, use *Convert Equations* (input: TeX) to turn them into real equations.

## Data & backups

- Locally, everything is stored in `data/` (`db.json` plus the `uploads/` folder of figures). Online, data lives in the Turso database.
- On first run the site loads **29 sample questions** (in Vietnamese) covering all 6 chapters, tagged "mẫu". Edit or delete them freely.
- **Account → Download backup** saves everything, figures included. Do it regularly.
- **Account → Restore from a backup** replaces all data. Use it to move data between your computer and the online site.

## Project layout

```
server.js              Node.js server: API, sign-in, grading (bilingual messages)
storage.js             Storage: local files or Turso
render.yaml            Render Blueprint for one-click deployment
seed-questions.json    Sample questions (loaded only when there is no data yet)
start.bat              Windows launcher
public/index.html      Page shell
public/app.js          The whole interface (teacher and student, VI / EN)
public/style.css       Styles, including the print layout
public/vendor/katex/   Formula rendering library (works offline)
data/                  Local data (created on first run, not committed)
```

### Environment variables

| Variable | Meaning |
|---|---|
| `PORT` | Port to listen on, default 3000 |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | When both are set, data is stored in Turso instead of `data/` |
| `SETUP_CODE` | Code required to create the teacher account the first time (mandatory with Turso) |
| `TEACHER_RESET_PASSWORD` | Resets the teacher password if forgotten; remove it after signing in |
| `DATA_DIR` | Use a different local data folder |

## Ideas for later

- Lesson library per chapter.
- Interactive tools: graphs with parameters, area under a curve, 3D coordinate geometry.
- Bulk import of questions from Word files.
- Generate similar questions from a sample one.
