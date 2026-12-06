// ============================================================
// EMAIL CONFIGURATION
// ============================================================
const EMAIL_CONFIG = {
  wine: '#2A0E14',
  ivory: '#F5EFE6',
  coral: '#E24E42',
  gold: '#B8935A',
  logoUrl: '', // Paste your hosted logo URL here
  coupleEmail: 'mediumana@gmail.com, okparaemmanuel2017@gmail.com' 
};

// ============================================================
// HELPER — Format and send admin notifications
// ============================================================
function sendAdminNotification(subject, bodyLines) {
  try {
    MailApp.sendEmail({
      to: EMAIL_CONFIG.coupleEmail,
      subject: subject,
      body: bodyLines.join('\n')
    });
    Logger.log('Admin notification sent: ' + subject);
  } catch (err) {
    Logger.log('Admin notification failed: ' + err.toString());
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);

  try {
    const doc = SpreadsheetApp.getActiveSpreadsheet();
    
    // ==========================================================
    // 0. HANDLE PAYSTACK WEBHOOK (With Secure Verification)
    // ==========================================================
    if ((e.parameter && e.parameter.type === 'webhook') || (e.postData && e.postData.type === 'application/json')) {
      try {
        const payload = JSON.parse(e.postData.contents);
        
        if (payload.event !== 'charge.success') {
          return ContentService.createTextOutput('ignored');
        }

        const ref = payload.data.reference;
        const secretKey = PropertiesService.getScriptProperties().getProperty('PAYSTACK_SECRET_KEY');
        
        if (!secretKey) {
          Logger.log('Error: PAYSTACK_SECRET_KEY missing in Script Properties.');
          return ContentService.createTextOutput('error');
        }

        // --- VERIFY THE TRANSACTION WITH PAYSTACK ---
        const verifyUrl = 'https://api.paystack.co/transaction/verify/' + ref;
        const options = {
          method: 'get',
          headers: { Authorization: 'Bearer ' + secretKey },
          muteHttpExceptions: true
        };
        
        const response = UrlFetchApp.fetch(verifyUrl, options);
        const json = JSON.parse(response.getContentText());
        
        if (!json.status || json.data.status !== 'success' || json.data.amount !== (payload.data.amount)) {
          Logger.log('Webhook verification failed for ref: ' + ref);
          return ContentService.createTextOutput('verification failed');
        }

        // --- If we get here, the payment is 100% verified by Paystack ---
        const amount = json.data.amount / 100; 
        const name = (json.data.metadata && json.data.metadata.name) || 'A guest';
        const email = json.data.customer && json.data.customer.email;
        const itemId = (json.data.metadata && json.data.metadata.itemId) || 'CASH';

        const paySheet = doc.getSheetByName('Payments');
        if (paySheet) {
          paySheet.appendRow([new Date(), ref, itemId, amount, name, 'Success']);
        }

        // Update Registry if it's not a cash fund donation
        if (itemId !== 'CASH') {
          const regSheet = doc.getSheetByName('Registry');
          if (regSheet) {
            const regData = regSheet.getDataRange().getValues();
            const headers = regData[0];
            const idCol = headers.indexOf('ID');
            const raisedCol = headers.indexOf('Raised');
            const paidCol = headers.indexOf('PaidBy');
            const statCol = headers.indexOf('Status');
            const targetCol = headers.indexOf('Target');

            for (let i = 1; i < regData.length; i++) {
              if (String(regData[i][idCol]) === itemId) {
                const curRaised = Number(regData[i][raisedCol] || 0);
                const target = Number(regData[i][targetCol] || 0);
                const newRaised = curRaised + amount;
                const existing = regData[i][paidCol] ? String(regData[i][paidCol]) : '';
                const newPaid = existing ? existing + ', ' + name : name;

                regSheet.getRange(i + 1, raisedCol + 1).setValue(newRaised);
                regSheet.getRange(i + 1, paidCol + 1).setValue(newPaid);
                
                if (target > 0 && newRaised >= target) {
                  regSheet.getRange(i + 1, statCol + 1).setValue('Paid');
                }
                break;
              }
            }
          }
        }

        sendAdminNotification(
          `Payment Confirmed: ${name} — ₦${amount}`,
          [`Name: ${name}`, `Email: ${email || 'N/A'}`, `Item: ${itemId}`, `Amount: ₦${amount}`, `Reference: ${ref}`, '', 'Status: SUCCESS — Sheet updated.']
        );

        if (email) {
          try {
            MailApp.sendEmail({
              to: email,
              subject: 'Thank you — Mmedara & Ikedinachi',
              htmlBody: `<p>Dear ${name},</p><p>Thank you for your generous gift of ₦${amount.toLocaleString()} toward ${itemId === 'CASH' ? 'our new life together' : 'our registry'}. We are deeply grateful.</p><p>— Mmedara & Ikedinachi</p>`
            });
          } catch (err) { Logger.log(err); }
        }

        return ContentService.createTextOutput('ok');
      } catch (err) {
        Logger.log('Webhook error: ' + err.toString());
        return ContentService.createTextOutput('error');
      }
    }

    // ==========================================================
    // 1. HANDLE FORM SUBMISSIONS (RSVP & Letters)
    // ==========================================================
    const formType = (e.parameter.formType || 'Letters').toString().trim();

    if (formType === 'RSVP' || formType === 'Letters') {
      const sheetName = formType === 'RSVP' ? 'RSVP' : 'Letters';
      const sheet = doc.getSheetByName(sheetName);
      
      if (!sheet) throw new Error('Sheet not found: ' + sheetName);

      // --- SIMPLE ANTI-SPAM: Prevent exact duplicate within 5 minutes ---
      const existingData = sheet.getDataRange().getValues();
      const nameToCheck = e.parameter.Name || '';
      if (nameToCheck && existingData.length > 1) {
        for (let i = existingData.length - 1; i > 0; i--) {
          const rowTime = new Date(existingData[i][0]).getTime();
          const rowName = existingData[i][1];
          if (rowName === nameToCheck && (Date.now() - rowTime < 300000)) {
             return ContentService.createTextOutput(JSON.stringify({ result: 'error', message: 'Duplicate submission detected.' }));
          }
        }
      }

      const rawHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
      const nextRow = sheet.getLastRow() + 1;

      const newRow = rawHeaders.map(header => {
        const cleanHeader = header.toString().toLowerCase().trim();
        if (cleanHeader === 'timestamp') {
          return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
        }
        if (e.parameter[header] !== undefined) return e.parameter[header];
        if (e.parameter[cleanHeader] !== undefined) return e.parameter[cleanHeader];
        return '';
      });

      sheet.getRange(nextRow, 1, 1, newRow.length).setValues([newRow]);

      const attendingVal = (e.parameter.Attending || e.parameter.attending || '').toString().trim().toLowerCase();
      const emailVal = (e.parameter.Email || e.parameter.email || '').toString().trim();

      if (formType === 'RSVP') {
        sendAdminNotification(
          `New RSVP: ${e.parameter.Name} (${attendingVal === 'yes' ? 'Attending' : 'Declined'})`,
          [`Name: ${e.parameter.Name}`, `Attending: ${attendingVal === 'yes' ? 'Yes' : 'No'}`, `Email: ${emailVal || 'N/A'}`, `Guests: ${e.parameter.Guests || 'N/A'}`, `Requests: ${e.parameter.Requests || 'N/A'}`]
        );
      } 
      else if (formType === 'Letters') {
        sendAdminNotification(
          `New Letter from ${e.parameter.Name}`,
          [`From: ${e.parameter.Name}`, '', 'Message:', e.parameter.Message]
        );
      }

      if (formType === 'RSVP' && attendingVal === 'yes' && emailVal) {
        try {
          const logoSection = EMAIL_CONFIG.logoUrl
            ? `<img src="${EMAIL_CONFIG.logoUrl}" alt="M&I" width="64" height="64" style="display: block; margin: 0 auto 20px auto; border-radius: 50%; border: 2px solid ${EMAIL_CONFIG.gold};">`
            : `<div style="width: 64px; height: 64px; border-radius: 50%; border: 2px solid ${EMAIL_CONFIG.gold}; margin: 0 auto 20px auto; text-align: center; line-height: 64px; font-family: Georgia, serif; font-style: italic; font-size: 24px; color: ${EMAIL_CONFIG.coral};">M&I</div>`;

          const emailHtml = `
            <div style="background-color: ${EMAIL_CONFIG.wine}; padding: 40px 20px; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;">
              <div style="max-width: 600px; margin: 0 auto; background-color: ${EMAIL_CONFIG.ivory}; border: 1px solid ${EMAIL_CONFIG.gold}; padding: 40px 30px; text-align: center;">
                ${logoSection}
                <h2 style="margin: 0 0 20px 0; font-family: Georgia, serif; font-style: italic; font-size: 32px; color: ${EMAIL_CONFIG.coral}; font-weight: normal;">Received.</h2>
                <p style="margin: 0 0 16px 0; font-family: Georgia, serif; font-size: 16px; line-height: 1.6; color: ${EMAIL_CONFIG.wine};">Dear ${e.parameter.Name},</p>
                <p style="margin: 0 0 16px 0; font-family: Georgia, serif; font-size: 16px; line-height: 1.6; color: ${EMAIL_CONFIG.wine};">
                  We are delighted to confirm your RSVP for our wedding celebration on <strong>16 December 2028</strong> in Eket.
                </p>
                <p style="margin: 0 0 16px 0; font-family: Georgia, serif; font-size: 16px; line-height: 1.6; color: ${EMAIL_CONFIG.wine};">
                  The white wedding details will be shared soon, followed by the reception at 12:00 pm.
                </p>
                <p style="margin: 0 0 32px 0; font-family: Georgia, serif; font-size: 16px; line-height: 1.6; color: ${EMAIL_CONFIG.wine};">
                  We have reserved a place for your party of ${e.parameter.Guests}. Please remember to bring your physical invitation card.
                </p>
                <p style="margin: 0 0 24px 0; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase; color: ${EMAIL_CONFIG.gold};">
                  Two Rivers. One Sea.
                </p>
                <p style="margin: 0; font-family: Georgia, serif; font-style: italic; font-size: 18px; color: ${EMAIL_CONFIG.wine};">
                  Mmedara &amp; Ikedinachi
                </p>
              </div>
            </div>
          `;

          MailApp.sendEmail({ to: emailVal, subject: 'RSVP Confirmed — Mmedara & Ikedinachi', htmlBody: emailHtml });
        } catch (mailErr) { Logger.log('Guest email failed: ' + mailErr.toString()); }
      }
    }

    // ==========================================================
    // 2. PLEDGE NOTIFICATION
    // ==========================================================
    if (formType === 'Pledge') {
      sendAdminNotification(
        `New Pledge: ${e.parameter.Name} reserved ${e.parameter.ItemID}`,
        [`Name: ${e.parameter.Name}`, `Email: ${e.parameter.Email || 'N/A'}`, `Item: ${e.parameter.ItemID}`, `Amount: ${e.parameter.Amount || 'N/A'}`, `Note: ${e.parameter.Note || 'N/A'}`]
      );
    }

    // ==========================================================
    // 3. MANUAL TRANSFER NOTIFICATION
    // ==========================================================
    if (formType === 'ManualTransfer') {
      sendAdminNotification(
        `New Transfer Logged: ${e.parameter.Name}`,
        [`Name: ${e.parameter.Name}`, `Email: ${e.parameter.Email || 'N/A'}`, `Item: ${e.parameter.ItemID}`, `Amount: ${e.parameter.Amount}`, `Reference: ${e.parameter.Reference}`, '', 'Action: verify this against your bank alert, then update the Registry sheet.']
      );
    }

    // ==========================================================
    // 4. HANDLE CHECK-INS (Scanner)
    // ==========================================================
    if (formType === 'CheckIn') {
      const guestData = (e.parameter.GuestData || '').toString().trim();
      const sheet = doc.getSheetByName('RSVP');
      
      if (!sheet) throw new Error('RSVP sheet not found.');
      
      const data = sheet.getDataRange().getValues();
      const headers = data[0];
      const checkedInIndex = headers.indexOf('CheckedIn');
      
      if (checkedInIndex === -1) throw new Error('CheckedIn column not found.');
      
      let found = false;
      for (let i = 1; i < data.length; i++) {
        const rowName = data[i][1].toString(); 
        if (guestData.includes(rowName) && rowName !== '') {
          sheet.getRange(i + 1, checkedInIndex + 1).setValue('Yes - ' + new Date().toLocaleTimeString());
          found = true;
          break;
        }
      }
      
      if (!found) throw new Error('Guest not found in list: ' + guestData);
      
      return ContentService.createTextOutput(JSON.stringify({ result: 'success', message: 'Checked in successfully' })).setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({ result: 'success' })).setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    Logger.log('Error: ' + error.toString());
    return ContentService.createTextOutput(JSON.stringify({ result: 'error', error: error.toString() })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

// ============================================================
// GET HANDLER (Letters, Registry, Photos)
// ============================================================
function doGet(e) {
  const doc = SpreadsheetApp.getActiveSpreadsheet();
  const type = (e && e.parameter && e.parameter.type) || 'Letters';

  // 1. REGISTRY FETCH
  if (type === 'Registry') {
    const sheet = doc.getSheetByName('Registry');
    if (!sheet) return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
    
    const data = sheet.getDataRange().getValues();
    data.shift();
    
    const items = data
      .filter(r => r[0] && String(r[5]).toLowerCase() !== 'hidden')
      .map(r => ({
        id: String(r[0] || ''),
        name: String(r[1] || ''),
        target: Number(r[2] || 0),
        raised: Number(r[3] || 0),
        crowdfund: String(r[4] || '').toLowerCase() === 'yes',
        status: String(r[5] || ''),
        pledgedBy: String(r[6] || ''),
        paidBy: String(r[7] || ''),
        image: String(r[8] || ''),
        notes: String(r[9] || ''),
        paylink: String(r[10] || '')
      }));
      
    return ContentService.createTextOutput(JSON.stringify(items)).setMimeType(ContentService.MimeType.JSON);
  }

  // 2. PHOTOS FETCH
  if (type === 'Photos') {
    const sheet = doc.getSheetByName('Photos');
    if (!sheet) return ContentService.createTextOutput(JSON.stringify({ hero: [], story: [], gallery: [] })).setMimeType(ContentService.MimeType.JSON);

    const data = sheet.getDataRange().getValues();
    data.shift();

    const items = data
      .filter(r => r[0] && String(r[4]).toLowerCase() !== 'hide')
      .map(r => ({
        url: String(r[0] || ''),
        caption: String(r[1] || ''),
        section: String(r[2] || '').toLowerCase().trim(),
        order: Number(r[3] || 0)
      }))
      .filter(r => ['hero', 'story', 'gallery'].includes(r.section));

    const pick = (sec) => items.filter(i => i.section === sec).sort((a, b) => a.order - b.order);

    return ContentService.createTextOutput(JSON.stringify({
      hero: pick('hero').slice(0, 1),
      story: pick('story').slice(0, 1),
      gallery: pick('gallery')
    })).setMimeType(ContentService.MimeType.JSON);
  }

  // 3. ALL LETTERS FETCH (for wishes.html)
  if (type === 'AllLetters') {
    const sheet = doc.getSheetByName('Letters');
    if (!sheet) return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
    
    const data = sheet.getDataRange().getValues();
    data.shift();
    
    const letters = data
      .filter(row => row[1] && row[2])
      .map(row => ({ name: row[1], message: row[2] }))
      .reverse(); 
      
    return ContentService.createTextOutput(JSON.stringify(letters)).setMimeType(ContentService.MimeType.JSON);
  }

  // 4. RECENT LETTERS FETCH (Default for index.html)
  const sheet = doc.getSheetByName('Letters');
  if (!sheet) return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);

  const data = sheet.getDataRange().getValues();
  data.shift();

  const letters = data
    .filter(row => row[1] && row[2])
    .map(row => ({ name: row[1], message: row[2] }))
    .reverse()
    .slice(0, 6);

  return ContentService.createTextOutput(JSON.stringify(letters)).setMimeType(ContentService.MimeType.JSON);
}