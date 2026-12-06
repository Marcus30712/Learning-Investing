# Learning Service Template

[한국어](README.md)

Drop in a company's **job posting, product manual and help-center articles**, and get a
**mobile learning app** for studying that company's products and customer support.

- Swipe through cards, answer pick-the-right-one questions, and finish with **speak-aloud cards**: answer an interviewer's question or a customer's inquiry out loud.
- Every question shows its **source** (document name and page).
- 5–10 minutes a day, no typing. Works offline and can be added to the home screen like an app.
- One app can hold several companies. Progress is saved per company.

Turning the materials into lessons is done **in a conversation with Claude (Claude Code)**. The app itself has no AI, no server and no sign-up.

<p>
<img src="docs/img/home.png" width="220" alt="Home screen">
<img src="docs/img/lesson.png" width="220" alt="Lesson screen">
<img src="docs/img/speak-back.png" width="220" alt="Speak card">
</p>

---

## 1. Make your own repository

1. On this repository's page, click the green **Use this template** button → **Create a new repository**.
2. Pick a name and make it **Public**. (On a free account, GitHub Pages needs a public repository.)
3. Download (clone) your new repository to your computer. If you are not sure how, ask Claude Code: "Clone this repository to my computer: `<repository URL>`".

## 2. Add a company's materials

Inside the `inbox/` folder, make **one folder per company** and put the materials there.

1. Name the folder with **lowercase letters, digits and hyphens**. Example: `inbox/acme/`
2. What you can put in it:
   - The job posting (PDF, photo or text — any of these) — **please include it.** It decides which topics to focus on.
   - Product or service manuals (PDF, Word)
   - Screenshots or scans (PNG, JPG)
   - Saved help articles (`.md`, `.html`, `.txt`)
   - `urls.txt` — help-center addresses, **one per line**

```
inbox/
  acme/
    job-posting.pdf
    manual.pdf
    help-refund.png
    urls.txt
```

Files in `inbox/` are **never uploaded to GitHub** (they stay on your computer).

## 3. Ask Claude

Open Claude Code in the repository folder and say, for example:

- "Make a company pack from the files in inbox/acme"
- "I added a new manual to inbox/acme. Convert only what changed"
- "Add more customer-inquiry questions to the refund lesson in the acme pack"

Claude reads `CLAUDE.md` (the conversion guide) and works in this order:

1. Reads the job posting and shows you **the role and focus topics** → tell it whether they are right.
2. Shows the list of materials it read, and names any file it could not read.
3. Shows **the chapter and lesson plan** → tell it whether it is right.
4. Writes the lessons into `data/packs/acme/`.
5. Runs the checker, the tests and the build, and reports the result (it is done when the checker says `오류 0`, i.e. 0 errors).

For interview questions about **your own experience or motivation**, the model answer is a **frame**.
Only facts about the company are filled in; your own story is left as bracketed slots such as `[내 경험: 고객 응대에서 ○○한 일]` ("my experience: something I did in customer support").
Claude never invents experience, numbers or results, and does not put your career history in the lessons, because the lessons are public. When you practice, fill the slots with what really happened.

Lessons are written in the language of the materials. Claude talks to you in Korean by default; just ask if you prefer English.

## 4. Preview

Open the app on your computer. You only need Python 3.

1. In the repository folder, run:
   ```bash
   python3 tools/dev.py
   ```
2. Open **http://127.0.0.1:8765/** in your browser.
3. When you are done, press `Ctrl + C` in that window to stop it.

Not sure how to run it? Ask Claude: "Open the preview".

## 5. Publish (GitHub Pages)

Set it up once; after that, every push to `main` republishes the app automatically.

1. In your repository on GitHub, go to **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Push your changes to the `main` branch. If you are not sure how, ask Claude: "Commit and push my changes".
4. In the **Actions** tab, wait until the "Pages" run shows a green check (2–3 minutes).
5. Your address is `https://<your GitHub username>.github.io/<repository name>/`. It is also shown at the top of Settings → Pages.

Open that address on your phone and choose **Add to Home Screen** to use it like an app.

> If the run ends with a red X, there is usually an error in a company pack. Show the Actions log to Claude and ask it to fix the error.

## 6. Please read: materials and responsibility

- Lessons in `data/packs/` are **published in a public repository and on a public web page.** **Each user is responsible** for what they publish.
- **Do not copy long passages** from manuals or help articles. Lessons should be written in your own words, with only short quotes where truly needed. (Claude follows this rule too.)
- Your original materials (`inbox/`) are **not uploaded** to GitHub.
- Do not add internal documents you do not want to make public.

## 7. Change the app name, color or icon

Edit `app.config.json`.

```json
{"id":"interview-prep","name":"면접 준비 노트","tagline":"회사 자료로 면접과 고객 응대를 연습해요","color":"#3b6ef5","iconText":"면","lang":"ko","keepExample":false}
```

| Field | Meaning |
|---|---|
| `name` | App name (top of the screen, under the home-screen icon) |
| `tagline` | One-line description |
| `color` | Accent color: `#` and 6 digits (e.g. `#e8590c`) |
| `iconText` | One character drawn on the icon |
| `lang` | Starting screen language: `"ko"` or `"en"` (lesson content is not translated) |
| `id` | Name used to save progress: lowercase letters, digits, hyphens. **Do not change it after publishing** (progress would start over) |
| `keepExample` | `true` to keep showing the example company |

## 8. The example company

The template includes a fictional company, **예시컴퍼니** (`data/packs/example-co/`).

- As soon as you have one company pack of your own, **the example company disappears automatically** (in preview and when published). You do not need to delete it.
- To keep showing it, set `"keepExample": true` in `app.config.json`. It is then marked "Sample".

## More

- Development and tests: [docs/develop.md](docs/develop.md) (Korean)
- Conversion rules and lesson format Claude follows: [CLAUDE.md](CLAUDE.md) (Korean)
- License: [MIT](LICENSE)
