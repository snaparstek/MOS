# Setting up MOS for a Mosed

Three accounts are involved: Google (the Sheets), Cloudflare (hosting) and GitHub (this code). Allow about 30 minutes.

## 1. Make the two Sheets

1. In Google Drive, create two blank Google Sheets. Name them, for example, `MOS – <Mosed>` and `MOS community – <Mosed>`.
2. Copy each Sheet's ID. It is the long code in the address between `/d/` and `/edit`.

Leave both Sheets empty. The app creates every tab and header itself the first time it opens.

## 2. Give the app a Google identity

The app signs in to Google as a "service account": an identity that belongs to the app, not to a person.

1. Go to console.cloud.google.com and create a project (any name).
2. In **APIs & Services → Library**, find **Google Sheets API** and press **Enable**.
3. In **APIs & Services → Credentials**, press **Create credentials → Service account**. Give it a name and finish.
4. Open the new service account, go to **Keys → Add key → Create new key → JSON**. A file downloads. Keep it private.
5. Open the file. You need two values from it: `client_email` and `private_key`.
6. Share **both** Sheets with the `client_email` address, as **Editor**. Share the community Sheet with nobody else except the directors.

## 3. Host it on Cloudflare

1. In the Cloudflare dashboard, go to **Workers & Pages → Create → Pages → Connect to Git** and choose this repository.
2. Build settings: build command `npm run build`, build output directory `dist`.
3. Under **Settings → Variables and Secrets**, add these, each as a **Secret**:

| Name | Value |
| --- | --- |
| `MAIN_SHEET_ID` | The ID of the main Sheet |
| `COMMUNITY_SHEET_ID` | The ID of the community Sheet |
| `GOOGLE_CLIENT_EMAIL` | `client_email` from the key file |
| `GOOGLE_PRIVATE_KEY` | `private_key` from the key file, the whole value including the BEGIN and END lines |
| `SESSION_SECRET` | Any long random text, 40 characters or more. Keeps sign-ins secure |
| `TIME_ZONE` | Optional. Only for a Mosed outside New York time, such as `America/Chicago` |

4. Deploy (or redeploy, if the first deploy ran before the secrets were added).

## 4. Set the Mosed up

1. Open the site once. MOS makes a one-time setup link and puts it in the main Sheet, on the **Mosed** tab, beside `setup_link`.
2. Open that link, or send it to whoever will lead the workshop. Only people who can open the Sheet can see it.
3. Enter the Mosed's name, your own name and a PIN.
4. The workshop opens, in two phases that can be on different days. **Vision**: the name and look, vision, mission, values and the three plans. **Structure**: everyone gets the app, learns how it works, and plays it on the Mosed's own work, which fills in the items, roles, positions and departments. **Bring in from a typical Chabad House** helps with the lists.
5. Lead it from a computer on a big screen, with **My notes** open on your phone. The notes say what to say and what to watch for, and they move the big screen. Nobody else sees them.

Whoever opens the setup link becomes the **super director**, who leads the workshop and can edit it. The link works once and then disappears from the Sheet. After that, add each person under **People and roles** and send them the sign-in link the app gives you.

## If something goes wrong

- **"The app could not open its Google Sheets"**: check the two Sheet IDs, that the Google Sheets API is enabled, and that both Sheets are shared with the service account as Editor.
- **A person's link expired or was used**: a director presses **New sign-in link** beside their name.
- **A new phone**: the same. Each phone needs its own link once.
