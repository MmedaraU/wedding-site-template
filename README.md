# Wedding Website

A custom, static wedding website. No frameworks, no build step. Just HTML, CSS, and vanilla JavaScript linked to Google Apps Script.

## 🚨 PRE-LAUNCH CHECKLIST (Before sharing the link)

Before sending the site to guests, you must find and replace all the bracketed placeholders listed below.

### 1. Placeholders to Replace (HTML Files)

*   **Wishing Well / Bank Transfer:** In `index.html` and `registry.html`, replace `[YOUR BANK NAME]`, `[YOUR ACCOUNT NAME]`, `[YOUR ACCOUNT NUMBER]`.
*   **Wedding Photos:** In `index.html`, replace `[YOUR_GOOGLE_PHOTOS_LINK_HERE]` (found in the Hero section, Programme section, and Gallery section).
*   **Local Help (Programme Section):** In `index.html`, replace `[Coordinator Name 1]`, `[Phone Number 1]`, `[Coordinator Name 2]`, `[Phone Number 2]`.
*   **Travel Guide Contact:** In `travel.html`, replace `[Local Contact]` and the `tel:` link.
*   **Paystack Links:** In `index.html` and `registry.html`, replace `WEDDING.cashPaylink` with your actual Paystack payment page URL. The individual item links are pulled from the Google Sheet.

### 2. Google Maps Links (`index.html`)
In the **Programme** section, update the `<a href="...">` tags with the actual Google Maps links for your venues.

### 3. The Google Apps Script
Open your Apps Script editor and update the `EMAIL_CONFIG` at the very top:
*   **`logoUrl`**: Host your logo on a public image host and paste the URL here.
*   **`coupleEmail`**: Enter both of your emails separated by a comma.

### 4. The Password Gate (`index.html`)
Find `const CORRECT_HASH = '...';` in the `<script>` block at the bottom. Replace the hash with your new SHA-256 hashed password.

### 5. Test the RSVP & Payment Flows
Before sharing the site:
1. Submit a test RSVP. Check the `RSVP` tab in the Google Sheet to ensure the row wrote correctly. Ensure you receive the admin email.
2. Go to `registry.html`, click "Contribute" on a test item, and complete a live test transaction. Check the `Payments` tab and ensure the `Raised` amount in the `Registry` tab updates.

---

## 1. The Files

The site is split into pages to keep the main ceremony page light and fast.

*   `index.html` — The main, dark-themed ceremony page.
*   `registry.html` — The full, light-themed gift registry with sorting.
*   `travel.html` — A light-themed travel guide.
*   `wishes.html` — A light-themed archive of all guest letters.
*   `404.html` — The custom "page not found" page.
*   `site.css` — The shared design system (colors, fonts, buttons, forms, cards).
*   `README.md` — This file.

---

## 2. The Forms & Google Sheets

### A. Google Sheet Setup
The site reads and writes to a single Google Sheet (the "Site Sheet"). **Do not confuse this with any personal or planning sheets you may have.** The site only cares about these tabs:

**RSVP Tab** (Headers in Row 1):
```text
Timestamp	Name	Email	Attending	Guests	Requests	CheckedIn
```

Letters Tab (Headers in Row 1):

```text
Timestamp	Name	Message
```

Registry Tab (Headers in Row 1):

```text
ID	Name	Target	Raised	Crowdfund	Status	PledgedBy	PaidBy	Image	Notes	PayLink
```

Photos Tab (Headers in Row 1):

```text
URL	Caption	Section	Order	Status
```

Payments Tab (Headers in Row 1):

```text
Timestamp	Reference	ItemID	Amount	Name	Status
```

B. The "New Version" Rule

If you make any change to the Apps Script code, you must redeploy it as a New version (Deploy > Manage deployments > Edit > Version: New version > Deploy). If you don't, Google will keep running the old code.

C. The Registry Engine

The site dynamically fetches items from the Registry tab.

· Target: The price (numbers only).
· Crowdfund: Yes allows multiple contributions. No requires one person to fund the full amount.
· Status: The site automatically updates this to Pledged or Paid.
· PayLink: The payment processor URL for that specific item.

D. The Photos Engine

The site dynamically populates the Hero, Story, and Gallery sections from the Photos tab.

· Set Section to exactly hero, story, or gallery.
· Use Order (1, 2, 3...) to control the sequence.
· Type hide in the Status column to remove a photo without deleting the row.

E. RSVP Notifications

When a guest submits the RSVP form, the script:

1. Writes to the RSVP tab.
2. Emails the couple a notification.
3. Emails the guest a confirmation (with an .ics calendar attachment).

---

3. Hiding Sections until a Specific Date

You can hide any element until a specific date by adding data-reveal-date="YYYY-MM-DD" to its container.

· The "View Programme" buttons are hidden until the wedding date.
· The "Wedding Photos" buttons and the "Thank You" section are hidden until the day after the wedding.

---

4. Post-Wedding

The site is designed to automatically hide the Programme, Dress Code, and RSVP sections the day after the wedding. It will also reveal a "Thank You" message. You don't need to do anything, but you may want to:

1. Change the hero photo (via the Photos sheet) to a photo from the wedding day.
2. Turn off the password gate so guests can return to look at the site freely.


```