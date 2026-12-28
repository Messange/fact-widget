# Setup

Part A puts the widget on your phone with built-in facts. Part B turns on fresh facts every day. You can do A now and B later.

## A. The widget (5 minutes)

1. Install **Scriptable** from the App Store (free).
2. Get `widget/FACT.js` onto your phone: on the Mac, right-click it in Finder → Share → AirDrop (or copy it into Notes).
3. On the phone, open the file, select all the text and copy it. In Scriptable tap **+**, paste, tap the name at the top and call it **FACT**. Tap **Done**.
4. Tap FACT once. A fact should pop up.
5. **Lock screen:** hold the lock screen → Customize → Lock Screen → tap the widget area → Scriptable → the **wide rectangular** one. Tap the new widget and set Script to **FACT**.
6. **Home screen:** hold an empty spot → Edit → Add Widget → Scriptable → **medium** or **large**. Hold the widget → Edit Widget → Script: **FACT**, When Interacting: **Run Script**.

iOS decides when widgets refresh, often every 30–60 minutes. Each refresh shows the right fact for that moment.

## B. Fresh facts every day (about 15 minutes)

1. **Two free keys.** Do not add a card or turn on billing for either.
   - Gemini: https://aistudio.google.com/api-keys → Create API key. The project should say **Free**.
   - Groq: https://console.groq.com/keys → Create API key. Stay on the **Free** plan.
2. **Public GitHub repo.** At https://github.com/new, name it `fact-widget`, choose **Public**, and add nothing else. Everything in it is visible to anyone, so never put the keys in a file.
3. **Hide your email.** In GitHub → Settings → Emails, turn on "Keep my email addresses private" and copy the `...@users.noreply.github.com` address.
4. **Upload.** In Terminal, with your own values. The second command puts the private address on the existing commit, so do this before the push:
   ```
   cd ~/projects/fact-widget
   git config user.email "YOUR-NOREPLY-ADDRESS"
   git commit --amend --reset-author --no-edit
   git remote add origin https://github.com/YOUR-NAME/fact-widget.git
   git push -u origin main
   ```
5. **Add the keys.** In the repo: Settings → Secrets and variables → Actions → New repository secret. Add `GEMINI_API_KEY` and `GROQ_API_KEY`.
6. **First run.** Actions tab → Daily facts → Run workflow. It can take up to an hour. The first day or two may fail with "Not enough verified items" while it builds a stock. What it verified is kept, and the widget uses built-in facts meanwhile.
7. **Connect the phone.** Hold each widget → Edit Widget → Parameter:
   ```
   https://raw.githubusercontent.com/YOUR-NAME/fact-widget/main
   ```
   For other hours, add them after a semicolon: `https://raw…/main ; 8-22`

If a daily run has a problem, GitHub emails you. The widget keeps going on saved facts.
