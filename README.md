# Secret Santa wishlist board

Secret Santa wishlist board for the **X-citing Carnival** on 26 December. Colleagues pin their wishlists as gift tags. It's a static site for GitHub Pages, and uses Firebase for sign-in and storage. Only people with an **@inditechme.com** email can sign in, read the board or add wishes.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page: sign-in, your gift tag, and the board |
| `scene.js` | The interactive 3D Christmas tree in the header (three.js, loaded from a CDN). If it fails to load, a flat drawing of a tree shows instead and the rest of the board still works |
| `santa.js` | The 3D Santa who peeks in from the sides of the screen with Christmas wishes. His lines are in the `WISHES` list (each has a matching voice clip), and how often he visits is in `EVERY`, both at the top of the file |
| `sound.js` | Santa's laugh and voice, sleigh bells, carols and cartoon effects. The speaker button in the top bar turns all sound off |
| `voice/` | Santa's lines and laughs as small MP3 files, made with the open [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) speech model |
| `firebase-config.js` | Your Firebase project settings and the allowed domain |
| `firestore.rules` | Database rules: only @inditechme.com colleagues can read, and each person can write only their own tag. Who someone drew is readable only by them |
| `mailer.gs` | Emails people when the colleague they drew changes their tag. It runs in Google Apps Script, not on the website |

## One-time setup (about 10 minutes)

### 1. Create the Firebase project
1. Go to https://console.firebase.google.com and click **Add project** (Google Analytics is not needed). The free Spark plan is enough.
2. In the project, click the **Web** icon (`</>`) to register a web app. Copy the `firebaseConfig` values into `firebase-config.js`.

### 2. Turn on sign-in
**Build → Authentication → Get started → Sign-in method**:
Enable **Email/Password**. **Email link (passwordless sign-in)** isn't needed and can stay off. This works for every @inditechme.com mailbox, whether it's Google, Microsoft 365 or anything else.

**Free plan limits:** the Spark plan sends up to 1,000 address confirmations and 150 password resets a day. Each person needs one confirmation, when they create their account. (Emailed sign-in links are limited to 5 a day, which is why the board uses passwords.)

There's no need to add the site to **Authorized domains**: password sign-in works from any address, so the same board can run on GitHub Pages and Vercel at once.

### 3. Create the database and lock it to the domain
1. **Build → Firestore Database → Create database**. Pick a nearby location and start in **production mode**.
2. Open the **Rules** tab, paste in the contents of `firestore.rules`, then click **Publish**.

The rules are what actually enforce the domain: someone outside @inditechme.com can open the page but can't read or write any wishes.

### 4. Publish on GitHub Pages
1. Create a repository on GitHub, for example `secret-santa`.
2. Push this folder to it:
   ```
   git remote add origin https://github.com/<your-username>/secret-santa.git
   git push -u origin main
   ```
3. On the repository page, go to **Settings → Pages → Build and deployment**. Set **Source** to "Deploy from a branch", **Branch** to `main`, and the folder to `/ (root)`, then click **Save**.
4. After a minute the site is live at `https://<your-username>.github.io/secret-santa/`.

GitHub Pages on a free account needs a **public** repository. That's fine here: the code is public, but the wishes stay in Firebase behind the domain rules.

### 5. Turn on update emails
Colleagues can pick who they drew and get an email when that person changes their tag. The emails are sent by a small free Google Apps Script, from the Google account that owns the script.

1. If the board was set up before this feature existed, publish the current `firestore.rules` again (step 3). The "Who did you draw?" panel stays hidden until you do.
2. In the Firebase console, open **Project settings → Service accounts** and click **Generate new private key**. A `.json` file downloads. It gives full access to the database, so never add it to this repository or send it to anyone.
3. Go to https://script.google.com, click **New project**, replace the sample code with the contents of `mailer.gs`, and save.
4. In the script's **Project Settings → Script properties**, add a property named `SERVICE_ACCOUNT`. For its value, paste everything in the `.json` file. Save, then delete the file from your computer.
5. Back in the editor, choose `setup` in the toolbar and click **Run**. Google asks for permission; if it warns that the app isn't verified, choose **Advanced** and continue, since the script is your own. The log should say "Ready".

The script checks every 5 minutes and waits until someone has stopped editing for 2 minutes, so several quick edits arrive as one email. Reordering wishes or changing only a name doesn't send anything.

- **Limits:** a personal Google account can send to 100 people a day, a Google Workspace account to 1,500. If the limit runs out, the rest go out the next day.
- **Who can see the picks:** colleagues can't. Anyone with access to the Firebase project can look them up under **Firestore Database → watches**, and whoever owns the script may see sent or bounced emails in their mailbox. If the organiser is also playing, someone who isn't could own both.
- **After changing `mailer.gs` or `firestore.rules`:** paste the new version into the script editor and save, or publish the rules again. Pushing to GitHub doesn't update either one.
- **To switch it off:** delete the `checkTags` trigger on the script's **Triggers** page.

## How colleagues use it
1. Open the link, enter their work email and choose a password (a new one, not their work password).
2. Click the confirmation link in the email, then go back to the board. This happens only once; after that, email and password are enough.
3. Add wishes (mark one as a top pick) and add "Good to know" hints such as sizes or allergies.
4. Tap any tag on the board to open it in a larger view, where **Copy wishes** copies that list. **Surprise me** shuffles across the tags and opens one at random.
5. Under **Who did you draw?**, pick the person you're Secret Santa for to get an email whenever they change their tag. They aren't told. If they haven't pinned a tag yet, choose **Not on this list: add by email** and type their work email. The first email then arrives when they pin their tag.
6. In the header, drag the tree to spin it, and tap a bauble, the star or a gift for a sparkle.

All motion is turned off or simplified for anyone whose device is set to reduce motion.

## Moderation
To remove or change anyone's tag, use the Firebase console: **Firestore Database → wishes**. Each document is one person's tag.
