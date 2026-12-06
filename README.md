# Mmedara & Ikedinachi — Wedding Website

A bespoke, static wedding website. No build step, no frameworks, no dependencies. Just HTML, CSS, and vanilla JavaScript.

The site features a custom design system, a dynamic registry linked to Google Sheets, a travel guide, and a fully integrated RSVP system with Google Apps Script.

---

## 🚨 PRE-LAUNCH CHECKLIST (Placeholders to Replace)

Before sharing the link with guests, you must find and replace all the bracketed placeholders listed below.

### 1. Website Content
*   **Wishing Well / Bank Transfer:** In `index.html` and `registry.html`, replace `[YOUR BANK NAME]`, `[YOUR ACCOUNT NAME]`, `[YOUR ACCOUNT NUMBER]`.
*   **Wedding Photos:** In `index.html`, replace `[YOUR_GOOGLE_PHOTOS_LINK_HERE]` (found in the Hero section, Programme section, and Gallery section).
*   **Local Help (Programme Section):** In `index.html`, replace `[Coordinator Name 1]`, `[Phone Number 1]`, `[Coordinator Name 2]`, `[Phone Number 2]`.
*   **Travel Guide Contact:** In `travel.html`, replace `[Local Contact]` and the `tel:` link.
*   **Paystack Links:** In `index.html` and `registry.html`, replace `WEDDING.cashPaylink` with your actual Paystack payment page URL. The individual item links are pulled from the Google Sheet.

### 2. Google Maps Links (`index.html`)
In the **Programme** section, update the `<a href="...">` tags with the actual Google Maps links for your venues.

### 3. The Google Apps Script
Open your Apps Script editor and update the `EMAIL_CONFIG` at the very top:
*   **`logoUrl`**: Host your logo on Sirv (or any public image host) and paste the URL here.
*   **`coupleEmail`**: Enter both of your emails separated by a comma (e.g., `'a@gmail.com, b@gmail.com'`).

### 4. The Password Gate (`index.html`)
Find `const CORRECT_HASH = '...';` in the `<script>` block at the bottom. Replace the hash with your new SHA-256 hashed password.

---

## 1. The Files

The site is split into pages to keep the main ceremony page light and fast.

*   `index.html` — The main, dark-themed ceremony page.
*   `registry.html` — The full, light-themed gift registry with sorting.
*   `travel.html` — A light-themed travel guide for Eket.
*   `wishes.html` — A light-themed archive of all guest letters.
*   `404.html` — The custom "page not found" page.
*   `site.css` — The shared design system (colors, fonts, buttons, forms, cards).
*   `README.md` — This file.

---

## 2. The Forms & Google Sheets

### A. Google Sheet Setup
The site reads and writes to a single Google Sheet. **Do not confuse this with the Wedding Planner Sheet.** The site only cares about these tabs:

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

If you make any change to the Apps Script code (Wedding Site.gs), you must redeploy it as a New version (Deploy > Manage deployments > Edit > Version: New version > Deploy). If you don't, Google will keep running the old code.

C. The Registry Engine

The site dynamically fetches items from the Registry tab.

· Target: The price (numbers only).
· Crowdfund: Yes allows multiple contributions. No requires one person to fund the full amount.
· Status: The site automatically updates this to Pledged or Paid.
· PayLink: The Paystack payment page URL for that specific item.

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

(Note: The RSVP → Guest List sync has been removed. The site is now completely independent of the Wedding Planner's Guest List).

---

3. Hiding Sections until a Specific Date

You can hide any element until a specific date by adding data-reveal-date="YYYY-MM-DD" to its container.

· The "View Programme" buttons are hidden until 2028-12-16.
· The "Wedding Photos" buttons and the "Thank You" section are hidden until 2028-12-17.

---

4. Design System

Colors

· Background (Wine): #2A0E14
· Text (Ivory): #F5EFE6
· Accent 1 (Coral): #E24E42
· Accent 2 (Gold): #B8935A

Themes

· Dark Theme: Applied to index.html and 404.html.
· Light Theme: Applied to registry.html, travel.html, and wishes.html via the body.page-light class.

Fonts (Google Fonts)

· Display: Fraunces
· Body: Newsreader
· Sans/UI: Inter

---

5. Deploying the Site

Because this is pure static HTML/CSS/JS, you can host it anywhere for free (Netlify, Vercel, GitHub Pages).

Ensure index.html and 404.html are at the root of your deployment folder.