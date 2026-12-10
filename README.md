# Wedding Website — Maintenance Guide

This is a static HTML/CSS/JS site linked to Google Apps Script. This guide covers the essential things you need to know to keep it running.

## 🚨 1. The Pre-Launch Checklist
Before sharing the link with guests, ensure the following placeholders are replaced:
1.  **Bank Details:** In `index.html` and `registry.html`, replace `[YOUR BANK NAME]`, `[YOUR ACCOUNT NAME]`, `[YOUR ACCOUNT NUMBER]`.
2.  **Photos:** In `index.html`, replace `[YOUR_GOOGLE_PHOTOS_LINK_HERE]` (found in the hero, gallery, and programme sections).
3.  **Coordinators:** In `index.html`, replace `[Coordinator Name 1]`, `[Phone Number 1]`, etc.
4.  **Paystack Links:** In `index.html` and `registry.html`, replace `WEDDING.cashPaylink` with your actual Paystack URL.
5.  **Venue:** In `index.html`, update the `WEDDING.venue` string inside the `<script>` tag.

## 📝 2. How to Update Content (Google Sheets)
The site reads from your Google Sheet automatically. Do not edit the HTML unless you need to change static text (like the Story or Two Rivers).

### Adding/Editing Gifts
Open the `Registry` tab. 
*   **Status:** Must be exactly `Open`, `Pledged`, or `Paid`. (Case-sensitive).
*   **Target:** The price (numbers only).
*   **Crowdfund:** `Yes` (multiple people can give) or `No` (one person must pay full).
*   **Image:** Paste a direct image URL (from Imgur or Sirv). 
*   **PayLink:** Paste the Paystack payment page URL for that specific item.

### Adding Photos
Open the `Photos` tab.
*   **Section:** Must be exactly `hero`, `story`, or `gallery`.
*   **Order:** 1, 2, 3, etc.
*   **Status:** Type `hide` to remove a photo without deleting the row.

### Un-pledging an item
If a guest pledges an item but never pays, go to the `Registry` tab:
1. Change `Status` from `Pledged` back to `Open`.
2. Delete their name from the `PledgedBy` column.

## ⚙️ 3. Required Apps Script Triggers
You must set up the following triggers in your Apps Script editor (**Clock icon on the left sidebar → + Add Trigger**). If you do not set these up, the automated reminders and cleanups will not run.

### Trigger 1: Daily Pledge Reminder (For You)
*   **Function:** `checkPendingPledges`
*   **Event Source:** Time-driven
*   **Type:** Day timer
*   **Time:** 8am to 9am
*   **What it does:** Sends you an email every morning listing any gifts that are still marked `Pledged` but haven't been paid for yet, so you know who to gently follow up with.

### Trigger 2: 24-Hour RSVP Follow-up (For Guests)
*   **Function:** `send24HourFollowUps`
*   **Event Source:** Time-driven
*   **Type:** Hour timer
*   **Every:** 1 hour
*   **What it does:** Sends guests who RSVP'd "Yes" a friendly follow-up email 24 hours later, reminding them to add the date to their calendar and book accommodation. *(Requires the `FollowUps` tab to exist).*

### Trigger 3: Auto-Release Stale Pledges
*   **Function:** `autoReleaseStalePledges`
*   **Event Source:** Time-driven
*   **Type:** Day timer
*   **Time:** Midnight to 1am
*   **What it does:** If someone pledges a gift but doesn't pay within 7 days, this script automatically changes the status back to `Open` so other guests can claim it.

## 🛠️ 4. The Apps Script (Backend)
The script lives inside the Google Sheet (`Extensions > Apps Script`).

**⚠️ The Golden Rule:** If you change the code, you **must** click **Deploy > Manage deployments > Edit > New Version > Deploy**. If you skip this, the website will keep running the old code.

### What triggers an email to you?
1.  **New RSVP** (Admin notification + guest confirmation).
2.  **New Letter** (Admin notification).
3.  **New Pledge** (Admin notification). *The guest automatically gets a payment link.*
4.  **Payment Confirmed** (Paystack Webhook).
5.  **Daily Reminder** (The trigger above).

### The Registry Tools Menu
Inside the Google Sheet, there is a custom menu at the top: **⚙️ Registry Tools**.
*   Click **Send Reminders for Unpaid Pledges** to instantly send the gentle nudge email to anyone who pledged over 5 days ago and hasn't paid yet. *(This is a manual button, separate from the daily trigger).*

## 🚨 5. Troubleshooting

**The gallery is empty.**
Check the `Photos` tab. Ensure the URLs are direct image links (ending in .jpg or .png) and the `Section` says exactly `gallery`.

**A payment succeeded but the Registry didn't update.**
1. Check the `Payments` tab to see if the webhook arrived.
2. Check the Paystack Dashboard -> Settings -> API Keys & Webhooks. Ensure the Webhook URL is exactly `[YOUR_SCRIPT_URL]?type=webhook`.

**I'm not getting email notifications.**
Check the Apps Script "Executions" log. Google limits free accounts to **100 emails/day**. If you hit the limit during a busy RSVP week, emails will stop until the next day. The data will still save to the sheet safely.

## 📅 6. Key Dates (Automated)
*   **Dec 16, 2028:** The "View Programme" button appears.
*   **Dec 17, 2028:** The "Wedding Photos" button appears, the "Thank You" section reveals, and the RSVP/Dress Code sections disappear.
*   **Feb 1, 2028:** The password gate automatically unlocks (or change `UNLOCK_DATE` in `index.html`).