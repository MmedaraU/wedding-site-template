# Wedding Website — Maintenance Guide

This is a static HTML/CSS/JS site linked to Google Apps Script. This guide covers the essential things you need to know to keep it running.

## 🚨 1. The Pre-Launch Checklist
Before sharing the link with guests, ensure the following placeholders are replaced:
1.  **Bank Details:** In `index.html` and `registry.html`, replace `[YOUR BANK NAME]`, `[YOUR ACCOUNT NAME]`, `[YOUR ACCOUNT NUMBER]`.
2.  **Photos:** In `index.html`, replace `[YOUR_GOOGLE_PHOTOS_LINK_HERE]` (found in the hero, gallery, and programme sections).
3.  **Coordinators:** In `index.html`, replace `[Coordinator Name 1]`, `[Phone Number 1]`, etc.
4.  **Paystack Links (Registry & Cash):** In `index.html` and `registry.html`, replace `WEDDING.cashPaylink` with your actual Paystack URL.
5.  **Paystack Links (Aso-Ebi):** In `Code.gs`, replace the placeholders in `ASO_PAYLINKS` with the live Paystack URLs for each cadre.
6.  **Venue:** In `index.html`, update the `WEDDING.venue` string inside the `<script>` tag.
7.  **Secret Key:** In Apps Script **Project Settings > Script Properties**, add `PAYSTACK_SECRET_KEY` with your live secret key.

## 📝 2. How to Update Content (Google Sheets)
The site reads from your Google Sheet automatically. Do not edit the HTML unless you need to change static text.

### Adding/Editing Gifts
Open the `Registry` tab. 
*   **Status:** Must be exactly `Open`, `Pledged`, or `Paid`. (Case-sensitive).
*   **Target:** The price (numbers only).
*   **Crowdfund:** `Yes` (multiple people can give) or `No` (one person must pay full).
*   **Image:** Paste a direct image URL (from Imgur or Sirv). 
*   **PayLink:** Paste the Paystack payment page URL for that specific item.

### Adding Photos
Open the `Photos` tab.
*   **Section:** Must be exactly `hero`, `story`, `gallery`, `aso-inner`, `aso-extended`, or `aso-guests`.
*   **Order:** 1, 2, 3, etc.
*   **Status:** Type `hide` to remove a photo without deleting the row.

### Managing Aso-Ebi Orders
Open the `AsoEbi` tab. Every order has a `Status` column.
*   **Pending Payment:** The guest has filled out the form but hasn't completed the Paystack payment.
*   **Paid:** The Paystack webhook has confirmed the payment. You can now prepare their fabric.

## ⚙️ 3. Required Apps Script Triggers
Set these up in **Clock icon (Triggers)** on the left sidebar of the Apps Script editor.

### Trigger 1: Daily Pledge Reminder (For You)
*   **Function:** `checkPendingPledges`
*   **Type:** Day timer, **8am to 9am**
*   **What it does:** Emails you every morning listing any gifts marked `Pledged` but not yet paid.

### Trigger 2: 24-Hour RSVP Follow-up (For Guests)
*   **Function:** `send24HourFollowUps`
*   **Type:** Hour timer, **Every hour**
*   **What it does:** Sends guests who RSVP'd a friendly reminder 24h later to book flights and accommodation. *(Requires `FollowUps` tab).*

### Trigger 3: Auto-Release Stale Pledges
*   **Function:** `autoReleaseStalePledges`
*   **Type:** Day timer, **Midnight to 1am**
*   **What it does:** If someone pledges a gift but doesn't pay in 7 days, it releases it back to `Open`.

## 🛠️ 4. The Apps Script (Backend)
The script lives inside the Google Sheet (`Extensions > Apps Script`).

**⚠️ The Golden Rule:** If you change the code, you **must** click **Deploy > Manage deployments > Edit > New Version > Deploy**. If you skip this, the website will keep running the old code.

### What triggers an email to you?
1.  **New RSVP** (Admin notification + guest confirmation).
2.  **New Letter** (Admin notification).
3.  **New Pledge** (Admin notification + guest auto-payment link).
4.  **New Aso-Ebi Order** (Admin notification + guest auto-payment redirect).
5.  **Payment Confirmed** (Paystack Webhook for Registry, Cash Fund, or Aso-Ebi).
6.  **Daily Reminder** (Trigger #1).

### The Registry Tools Menu
Inside the Google Sheet, there is a custom menu: **⚙️ Registry Tools**.
*   Click **Send Reminders for Unpaid Pledges** to manually trigger the 5-day nudge email.

## 🚨 5. Troubleshooting

**The gallery is empty.**
Check the `Photos` tab. Ensure URLs are direct image links and the `Section` says exactly `gallery`.

**A payment succeeded but the sheet didn't update.**
1. Check the `Payments` tab to see if the webhook arrived.
2. Check Paystack Dashboard -> Settings -> API Keys & Webhooks. Ensure the Webhook URL ends in `?type=webhook`.

**An Aso-Ebi order is stuck on "Pending Payment".**
1. Open the Apps Script Executions log to see if the webhook fired.
2. If the guest paid via bank transfer (not Paystack), manually change their `Status` to `Paid` in the `AsoEbi` tab.

**I'm not getting email notifications.**
Google limits free accounts to **100 emails/day**. Data still saves to the sheet safely; the emails just pause until the next day.

## 📅 6. Key Dates (Automated)
*   **Dec 16, 2028:** "View Programme" button appears.
*   **Dec 17, 2028:** "Wedding Photos" button appears, "Thank You" section reveals, and RSVP/Dress Code sections disappear.
*   **Feb 1, 2028:** Password gate automatically unlocks (change `UNLOCK_DATE` in `index.html`).

## 🔒 7. The Private Aso-Ebi Page
The file `asoebi-private.html` is intentionally **not linked from anywhere on the main site**. 
*   **How to use:** Send the direct URL to the Inner Circle and Extended Family via WhatsApp.
*   **What it shows:** All three cadres (Inner Circle, Extended Family, Guests). The public page (`index.html`) only shows the Guests cadre.
*   **Why:** Prevents strangers from purchasing the family fabric.