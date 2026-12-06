# Mmedara & Ikedinachi — Wedding Website

A custom, static wedding website. No frameworks, no build step. Just HTML, CSS, and vanilla JavaScript linked to Google Apps Script.

---

## 🚨 PRE-LAUNCH CHECKLIST (Placeholders to Replace)

Before sharing the link with guests, you must find and replace all the bracketed placeholders listed below.

### 1. Website Content (`index.html`, `registry.html`, `travel.html`)
*   **Bank Details:** In `index.html` and `registry.html`, replace `[YOUR BANK NAME]`, `[YOUR ACCOUNT NAME]`, and `[YOUR ACCOUNT NUMBER]`.
*   **Wedding Photos:** In `index.html`, replace `[YOUR_GOOGLE_PHOTOS_LINK_HERE]`. This appears in the Hero section, the Programme section, and the Gallery section.
*   **Coordinator Contacts:** In `index.html`, replace `[Coordinator Name 1]`, `[Phone Number 1]`, `[Coordinator Name 2]`, and `[Phone Number 2]`.
*   **Travel Guide Contact:** In `travel.html`, replace `[Local Contact]` and the `tel:` link.
*   **Paystack Cash Fund:** In `index.html` and `registry.html`, replace `WEDDING.cashPaylink` with your Paystack Cash Fund page URL. (Individual item links are pulled from the Google Sheet).
*   **Google Maps Links:** In the `index.html` Programme section, update the `<a href="...">` tags with the actual Google Maps links for the Family Compound, Church, and Reception Hall.

### 2. The Google Apps Script (`Wedding Site.gs`)
*   **`EMAIL_CONFIG.coupleEmail`:** Update this to your actual email addresses (comma-separated).
*   **`EMAIL_CONFIG.logoUrl`:** If you have a hosted logo, paste the direct URL here. If left blank, it falls back to the M&I monogram.
*   **Password:** Find `const CORRECT_HASH = '...';` in the `<script>` block at the bottom of `index.html`. Replace the hash with your new SHA-256 hashed password.

---

## 1. Where Everything Lives

*   **The Code:** Hosted on [Your Host].
*   **The Backend:** Google Apps Script (`Wedding Site.gs`) attached to the [Site Google Sheet].
*   **The Database:** The Site Google Sheet (Do not confuse this with the Wedding Planner sheet).
*   **The Payments:** Paystack Dashboard.

---

## 2. How to Update Content

### Adding/Editing Registry Items
1. Open the Site Google Sheet -> `Registry` tab.
2. Add a new row. **Do not change the headers.**
3. `ID`: Short slug (e.g., `sofa`).
4. `Target`: Price (numbers only, e.g., `150000`).
5. `Crowdfund`: Type `Yes` if multiple people can contribute. `No` if one person must buy it.
6. `Image`: Paste a direct image URL (from Sirv or Imgur).
7. `PayLink`: Paste the Paystack payment page URL for this item.

### Adding Photos
1. Open the `Photos` tab.
2. Paste the direct image URL.
3. Set the `Section` to exactly `hero`, `story`, or `gallery`.
4. Use `Order` to control the sequence (1, 2, 3...).
5. To hide a photo without deleting it, type `hide` in the `Status` column.

### Updating Bank Details
If you need to change the bank details in the Wishing Well:
1. Open `index.html` and `registry.html`.
2. Find the `<!-- CASH FUND / WISHING WELL -->` section.
3. Update the text inside the `<div class="cash-fund__transfer-body">`.

### The Password
The site is locked by default. The password is checked via a SHA-256 hash in `index.html`.
*   To change it: Generate a new hash, find `const CORRECT_HASH = '...';` in `index.html`, and replace it.

---

## 3. Backend Rules & Limits

### The "New Version" Rule
If you ever edit the Apps Script code (`Wedding Site.gs`), you **must** redeploy it as a New version. 
*   Go to Deploy > Manage deployments > Edit > New version > Deploy. 
*   If you don't do this, Google will keep running the old code.

### Paystack Webhook
If a payment is made but the Registry sheet doesn't update:
1. Check the `Payments` tab to see if the webhook arrived.
2. Check Paystack Dashboard -> Settings -> API Keys & Webhooks. Ensure the Webhook URL is exactly `[YOUR_SCRIPT_URL]?type=webhook`.

### Email Limits
Google limits free accounts to 100 emails/day. If you have a sudden surge of RSVPs or Letters, the admin notification emails might stop once you hit the limit. The data will still save to the sheet safely.

### What to do Post-Wedding (December 17, 2028)
The site is designed to automatically hide the Programme, Dress Code, and RSVP sections on December 17, 2028. It will also reveal a "Thank You" message. You don't need to do anything, but you may want to:
1. Change the hero photo (via the `Photos` sheet) to a photo from the wedding day.
2. Turn off the password gate so guests can return to look at the site freely.