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
| `firestore.rules` | Database rules: only @inditechme.com colleagues can read, and each person can write only their own tag |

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

## How colleagues use it
1. Open the link, enter their work email and choose a password (a new one, not their work password).
2. Click the confirmation link in the email, then go back to the board. This happens only once; after that, email and password are enough.
3. Add wishes (mark one as a top pick) and add "Good to know" hints such as sizes or allergies.
4. Tap any tag on the board to open it in a larger view, where **Copy wishes** copies that list. **Surprise me** shuffles across the tags and opens one at random.
5. In the header, drag the tree to spin it, and tap a bauble, the star or a gift for a sparkle.

All motion is turned off or simplified for anyone whose device is set to reduce motion.

## Moderation
To remove or change anyone's tag, use the Firebase console: **Firestore Database → wishes**. Each document is one person's tag.
