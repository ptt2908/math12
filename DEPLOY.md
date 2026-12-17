# Deploy Math 12 online (free)

*Bản tiếng Việt: [DEPLOY.vi.md](DEPLOY.vi.md)*

When you are done, the site has an address like `https://math12.onrender.com`. Students can open it from anywhere, on a computer or a phone. You do not need to buy a domain or enter a bank card.

| Service | Used for | Free plan |
|---|---|---|
| **GitHub** | Holds the source code that Render deploys | Free |
| **Turso** | Stores the data: questions, exams, accounts, attempts, figures | 5 GB, no card |
| **Render** | Runs the website | Sleeps after 15 minutes without visitors; the next visit waits about 1 minute |

All three let you sign up with **Sign in with GitHub**, so create a GitHub account first.

---

## Step 1. Create the database on Turso

1. Go to https://turso.tech, click **Sign up** and sign in with GitHub.
2. Click **Create Database**, name it `math12` and pick the region closest to your students (an Asian region for Vietnam).
3. Open the database and copy two values:
   - **URL**, like `libsql://math12-yourname.aws-ap-southeast-1.turso.io`.
   - **Token**: click **Create Token** (or **Generate Token**) *on the database page* – not under Settings → API Tokens – choose **Read & Write** and **no expiration**, then copy the long string.

> Keep the token secret: anyone who has it can read and change your site's data. Paste it only into Render, never into a chat or a document.

## Step 2. Put the code on GitHub (in VS Code)

1. In VS Code, choose **File → Open Folder…** and open `D:\O_E\Day_D\Web\math12`.
2. Click **Source Control** in the left bar (branch icon, `Ctrl+Shift+G`).
3. Click **Publish to GitHub**, sign in if asked, and choose **Publish to GitHub private repository**.
4. The local `data` folder is **not** uploaded (it is listed in `.gitignore`).

## Step 3. Create the website on Render

1. Go to https://render.com, click **Get Started** and sign in with GitHub.
2. Click **New → Blueprint**, give Render access to the `math12` repository and select it. Render reads `render.yaml` and fills in almost everything.
3. Render asks for three values:
   - `TURSO_DATABASE_URL` – the URL from Step 1.
   - `TURSO_AUTH_TOKEN` – the token from Step 1.
   - `SETUP_CODE` – a secret code you make up, e.g. `mrnam-2027-xyz`. It is used **once**, to create the teacher account, so strangers cannot create it first.
4. Click **Apply** (or **Deploy Blueprint**) and wait a few minutes. When the status turns **Live**, the address appears at the top, e.g. `https://math12.onrender.com`. If the name is taken, Render adds a few characters.

> No Blueprint option? Choose **New → Web Service**, pick the `math12` repository and enter: Runtime `Node`, Build Command `npm install`, Start Command `node server.js`, Instance Type **Free**. Then add the three variables under **Environment**.

## Step 4. Set up the online site

1. Open the address. The **First-time setup** screen appears: enter the `SETUP_CODE`, then create the teacher account.
2. **Move your local data online** (if you already wrote questions on your computer):
   - Locally: run `start.bat`, go to **Account → Download backup**.
   - Online: **Account → Restore from a backup** and choose that file. Then sign in with the teacher account **from the backup**.
3. Go to **Students** to create accounts (or reset passwords) and send each student the address, username and password.

---

## Things to know about the free plan

- **The site sleeps after 15 minutes without visitors.** The next visit shows a Render loading screen for about a minute, then the site opens. No data is lost – it is in Turso.
  - Tip: open the site yourself a minute before a lesson or a test.
  - While a student is taking an exam, the page sends answers every few minutes, so the server does not fall asleep mid-test.
- **Updating the site:** edit the code in VS Code → **Source Control** → **Commit** → **Sync / Push**. Render redeploys automatically within a few minutes.
- **Backups:** download one from **Account → Download backup** now and then.
- **Your own domain (optional):** if you buy one later, add it under Render → service `math12` → **Settings → Custom Domains**.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Deploy fails and the Logs show "Could not read data… Turso returned HTTP 401" | The token is wrong or expired. Create a new one on Turso and update `TURSO_AUTH_TOKEN` in Render → **Environment**. |
| "Setup not available yet" screen | `SETUP_CODE` is missing. Add it in Render → **Environment** and wait for the restart. |
| "Incorrect setup code" | Enter exactly the `SETUP_CODE` value (case-sensitive). |
| Forgot the teacher password | In Render → **Environment**, add `TEACHER_RESET_PASSWORD` with the new password and wait for the restart. Sign in with it, then **delete the variable**. |
