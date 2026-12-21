# Coach’s Vision: automatic Drive + email reports

The website can preview/print reports without this setup. Automatic delivery requires a one-time owner deployment. **Do not publish your private key or staff email addresses in this repository.**

## Owner setup (once)

1. Open [Google Apps Script](https://script.google.com/home/projects/create) using the Google account that owns the **Jr Indians** Drive folder.
2. Name the project **Coach's Vision Film Reports**. Replace the contents of Code.gs with the code from [drive-report.gs](drive-report.gs).
3. In **Project Settings → Script properties**, add `CV_RECIPIENTS` with the approved coaching staff's email addresses, separated by commas. If multiple folders are named Jr Indians, also set `CV_FOLDER_ID` to the desired Google Drive folder ID (the text after /folders/ in its URL).
4. Select `setupCoachVision` in the function selector and click **Run**. Approve the requested Docs, Drive and email permissions using your own account. The script will create/find the **2026-2027 Game Report** subfolder and print a private delivery key in the execution log. It does not send mail during setup.
5. Go to **Deploy → New deployment → Web app**. Use **Execute as: Me** and **Who has access: Anyone** (if your Google account permits it). Copy the published URL ending in `/exec`. The server checks the private key before processing any report; it can only email the configured staff, never addresses supplied by a visitor.
6. Open [Coach's Vision Game Review](https://buddywil.github.io/rotationcoach/?v=35#review). In **Coach Buddy · game setup & Drive delivery**, paste the URL and private key; save setup.
7. Enter the game/opponent and date. Use **Copy Coach Review Link**, then share the private link only with the intended coaches. For a new game, paste the two new Drive file links first and enter the game details. Film sharing permissions still must allow coaches to view the videos.
8. Test one small real review with an approved coach. Click **Done · Save & Email PDF**, confirm the new tab reports success, verify the PDF in Drive and the email in Sent. Do not treat the system as live until this test succeeds.

## What coaches do

Open the private coach invite, enter their name, switch between first and second half, record notes and shot tags, then click Done. Both halves are bundled into a single PDF, saved under `Jr Indians / 2026-2027 Game Report / [date · game]` and attached to one email addressed to the configured staff. The opposing team and date must be confirmed because the game name is editable. Manual timestamps refer to video playback time, not necessarily game-clock time.

The **Preview / Save PDF** option works without a delivery connection. Use the browser print dialog and select Save as PDF. Notes remain on the reviewing device; the final PDF is the shared artifact, not a live multi-coach note database.

## Security and recovery

- The website is public; the private invite key is put in a URL fragment and not in the repository. Treat the invite as a secret and send it only to authorized staff. Apps Script is configured to run as the owner so coaches do not need to authorize their own Gmail access. It only accepts reports with the key, writes to the configured archive and emails the fixed recipient list. The script does not read or publicly share footage.
- If an invite is leaked, run `rotateCoachVisionKey` in Apps Script, replace the key in the website's delivery setup, and send updated coach invites. Old keys cease to work.
- Rapid duplicate submissions of identical reports are checked against the archive. If delivery status is uncertain, check Gmail Sent and the saved PDF before resending. A per-day delivery cap and Google quota check protect the owner's mail account.
- No reports or secrets are committed to GitHub. Report copies are subject to the existing sharing settings of the Jr Indians folder; confirm those permissions suit youth team information. 
