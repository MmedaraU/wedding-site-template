// ============================================================
// EMAIL CONFIGURATION
// ============================================================
const EMAIL_CONFIG = {
  wine: '#2A0E14',
  ivory: '#F5EFE6',
  coral: '#E24E42',
  gold: '#B8935A',
  logoUrl: '', 
  coupleEmail: 'mediumana@gmail.com, okparaemmanuel2017@gmail.com' 
};


const ASO_PAYLINKS = {
  'Inner Circle': '[PAYSTACK_LINK_INNER]',
  'Extended Family': '[PAYSTACK_LINK_EXTENDED]',
  'Guests': '[PAYSTACK_LINK_GUESTS]'
};
// ============================================================
// HELPER — Format and send admin notifications
// ============================================================
sendAdminNotification(
  `New Aso-Ebi Order: ${guestName} — ${cadre}`,
  [
    `Name: ${guestName}`,
    `Email: ${guestEmail}`,
    `Cadre: ${cadre}`,
    `Quantity: ${quantity} yards`,
    `Price per yard: ₦${pricePerYard.toLocaleString()}`,
    `Total to pay: ₦${totalAmount.toLocaleString()}`,
    '',
    'Payment link: ' + (ASO_PAYLINKS[cadre] || 'NOT SET')
  ]
);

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
        // --- HANDLE ASO-EBI PAYMENTS ---
if (itemId.startsWith('ASO-')) {
  const cadreName = itemId.replace('ASO-', '');
  const asoSheet = doc.getSheetByName('AsoEbi');
  if (asoSheet) {
    const asoData = asoSheet.getDataRange().getValues();
    // Find the most recent 'Pending Payment' for this person and cadre
    for (let i = asoData.length - 1; i > 0; i--) {
      if (String(asoData[i][1]) === name && String(asoData[i][3]) === cadreName && String(asoData[i][5]) === 'Pending Payment') {
        asoSheet.getRange(i + 1, 6).setValue('Paid');
        break;
      }
    }
  }
  
  sendAdminNotification(
    `Aso-Ebi Payment Confirmed: ${name} — ₦${amount}`,
    [`Name: ${name}`, `Cadre: ${cadreName}`, `Amount: ₦${amount}`, 'Status: PAID']
  );
  
  return ContentService.createTextOutput('ok');
}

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
            const pledgedCol = headers.indexOf('PledgedBy');

            for (let i = 1; i < regData.length; i++) {
              if (String(regData[i][idCol]) === itemId) {
                const curRaised = Number(regData[i][raisedCol] || 0);
                const target = Number(regData[i][targetCol] || 0);
                const newRaised = curRaised + amount;
                const existing = regData[i][paidCol] ? String(regData[i][paidCol]) : '';
                const newPaid = existing ? existing + ', ' + name : name;
                const pledgedBy = String(regData[i][pledgedCol] || '');

                regSheet.getRange(i + 1, raisedCol + 1).setValue(newRaised);
                regSheet.getRange(i + 1, paidCol + 1).setValue(newPaid);
                
                if (target > 0 && newRaised >= target) {
                  regSheet.getRange(i + 1, statCol + 1).setValue('Paid');
                  
                  // If someone else had pledged this item, notify them they don't need to pay
                  if (pledgedBy) {
                    const pledgeSheet = doc.getSheetByName('Pledges');
                    if (pledgeSheet) {
                      const pledgeData = pledgeSheet.getDataRange().getValues();
                      for (let j = 1; j < pledgeData.length; j++) {
                        if (String(pledgeData[j][1]) === itemId && String(pledgeData[j][2]) === pledgedBy) {
                          const pledgeeEmail = String(pledgeData[j][3] || '');
                          if (pledgeeEmail) {
                            MailApp.sendEmail({
                              to: pledgeeEmail,
                              subject: 'Update on your pledge — Mmedara & Ikedinachi',
                              body: `Dear ${pledgedBy},\n\nThank you so much for pledging ${itemId}. We wanted to let you know that this gift has now been covered by another generous guest.\n\nPlease do not send any payment for it. Instead, if you would still like to bless us, you can contribute to our cash fund or choose another item from the registry.\n\nWith gratitude,\nMmedara & Ikedinachi`
                            });
                          }
                          break;
                        }
                      }
                    }
                  }
                }
                break;
              }
            }
          }
        }

        // Notify Couple of Payment
        sendAdminNotification(
          `Payment Confirmed: ${name} — ₦${amount}`,
          [`Name: ${name}`, `Email: ${email || 'N/A'}`, `Item: ${itemId}`, `Amount: ₦${amount}`, `Reference: ${ref}`, '', 'Status: SUCCESS — Sheet updated.']
        );

        // Send Thank You to Guest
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
    // 2. PLEDGE NOTIFICATION (AUTOMATED)
    // ==========================================================
    if (formType === 'Pledge') {
      const guestName = e.parameter.Name;
      const guestEmail = e.parameter.Email;
      const itemId = e.parameter.ItemID;
      const guestNote = e.parameter.Note || '';
      
      const pledgeSheet = doc.getSheetByName('Pledges');
      if (pledgeSheet) {
        pledgeSheet.appendRow([new Date(), itemId, guestName, guestEmail || '', guestNote]);
      }

      sendAdminNotification(
        `New Pledge: ${guestName} pledged ${itemId}`,
        [`Name: ${guestName}`, `Email: ${guestEmail || 'N/A'}`, `Item: ${itemId}`, `Amount: ${e.parameter.Amount || 'N/A'}`, `Note: ${guestNote}`]
      );

      if (guestEmail) {
        try {
          const regSheet = doc.getSheetByName('Registry');
          if (regSheet) {
            const regData = regSheet.getDataRange().getValues();
            const headers = regData[0];
            const idCol = headers.indexOf('ID');
            const linkCol = headers.indexOf('PayLink');
            const nameCol = headers.indexOf('Name');
            const statCol = headers.indexOf('Status');
            
            let payLink = '';
            let itemName = itemId;
            let itemStatus = '';

            for (let i = 1; i < regData.length; i++) {
              if (String(regData[i][idCol]) === itemId) {
                payLink = String(regData[i][linkCol] || '');
                itemName = String(regData[i][nameCol] || itemId);
                itemStatus = String(regData[i][statCol] || '');
                break;
              }
            }

            if (itemStatus === 'Paid') {
              MailApp.sendEmail({
                to: guestEmail,
                subject: 'Update on your pledge — Mmedara & Ikedinachi',
                body: `Dear ${guestName},\n\nThank you for pledging ${itemName}. We wanted to let you know that this gift was just covered by another guest.\n\nPlease do not send any payment for it. If you would still like to bless us, you can contribute to our cash fund or choose another item.\n\nWith gratitude,\nMmedara & Ikedinachi`
              });
            } else if (payLink && payLink.startsWith('http')) {
              const emailHtml = `
                <div style="background-color: ${EMAIL_CONFIG.wine}; padding: 40px 20px; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;">
                  <div style="max-width: 600px; margin: 0 auto; background-color: ${EMAIL_CONFIG.ivory}; border: 1px solid ${EMAIL_CONFIG.gold}; padding: 40px 30px; text-align: center;">
                    <h2 style="margin: 0 0 20px 0; font-family: Georgia, serif; font-style: italic; font-size: 32px; color: ${EMAIL_CONFIG.coral}; font-weight: normal;">Thank you.</h2>
                    <p style="margin: 0 0 16px 0; font-family: Georgia, serif; font-size: 16px; line-height: 1.6; color: ${EMAIL_CONFIG.wine};">Dear ${guestName},</p>
                    <p style="margin: 0 0 16px 0; font-family: Georgia, serif; font-size: 16px; line-height: 1.6; color: ${EMAIL_CONFIG.wine};">
                      We have reserved <strong>${itemName}</strong> for you. Thank you for pledging this gift.
                    </p>
                    <p style="margin: 0 0 32px 0; font-family: Georgia, serif; font-size: 16px; line-height: 1.6; color: ${EMAIL_CONFIG.wine};">
                      When you are ready, please click the link below to complete your payment securely.
                    </p>
                    <p style="margin: 0 0 32px 0;">
                      <a href="${payLink}" style="display: inline-block; padding: 12px 26px; background-color: ${EMAIL_CONFIG.wine}; color: ${EMAIL_CONFIG.ivory}; text-decoration: none; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 11px; font-weight: 600; letter-spacing: 0.22em; text-transform: uppercase; border: 1px solid ${EMAIL_CONFIG.gold};">
                        Complete Payment
                      </a>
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
              MailApp.sendEmail({ to: guestEmail, subject: 'Complete your pledge — Mmedara & Ikedinachi', htmlBody: emailHtml });
            } else {
              MailApp.sendEmail({ 
                to: guestEmail, 
                subject: 'Thank you for pledging — Mmedara & Ikedinachi', 
                body: `Dear ${guestName},\n\nThank you for pledging ${itemName}. We will send you the payment details shortly.\n\n— Mmedara & Ikedinachi` 
              });
            }
          }
        } catch (err) {
          Logger.log('Failed to send pledge email: ' + err.toString());
        }
      }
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
// 3.5 ASO-EBI ORDER & PAYMENT REDIRECT
// ==========================================================
if (formType === 'AsoEbi') {
  const guestName = e.parameter.Name;
  const guestEmail = e.parameter.Email;
  const cadre = e.parameter.Cadre;
  const quantity = Number(e.parameter.Quantity || 0);
  
  // Define the price per yard for each cadre
  const prices = {
    'Inner Circle': 35000,
    'Extended Family': 18000,
    'Guests': 8000
  };
  
  const pricePerYard = prices[cadre] || 0;
  const totalAmount = pricePerYard * quantity;

  // Log the order as Pending
  const asoSheet = doc.getSheetByName('AsoEbi');
  if (asoSheet) {
    asoSheet.appendRow([new Date(), guestName, guestEmail, cadre, quantity, 'Pending Payment']);
  }

  sendAdminNotification(
    `New Aso-Ebi Order: ${guestName}`,
    [`Name: ${guestName}`, `Email: ${guestEmail}`, `Cadre: ${cadre}`, `Quantity: ${quantity} yards`, `Total Expected: ₦${totalAmount.toLocaleString()}`]
  );

  // Redirect them to Paystack
  const payLink = ASO_PAYLINKS[cadre];
  
  if (payLink && payLink.startsWith('http')) {
    const u = new URL(payLink);
    u.searchParams.set('amount', String(totalAmount * 100)); // Convert to kobo
    u.searchParams.set('email', guestEmail);
    u.searchParams.set('metadata[name]', guestName);
    u.searchParams.set('metadata[itemId]', 'ASO-' + cadre);
    u.searchParams.set('reference', `ASO-${Date.now()}`);
    
    return ContentService.createTextOutput(u.toString()).setMimeType(ContentService.MimeType.TEXT);
  } else {
    // Fallback if no link exists yet
    return ContentService.createTextOutput('error').setMimeType(ContentService.MimeType.TEXT);
  }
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
  gallery: pick('gallery'),
  'aso-inner': pick('aso-inner').slice(0, 1),
  'aso-extended': pick('aso-extended').slice(0, 1),
  'aso-guests': pick('aso-guests').slice(0, 1)
})).setMimeType(ContentService.MimeType.JSON);
  }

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

// ============================================================
// DAILY PLEDGE REMINDER (Checks for unredeemed pledges)
// ============================================================
function checkPendingPledges() {
  const doc = SpreadsheetApp.getActiveSpreadsheet();
  const regSheet = doc.getSheetByName('Registry');
  if (!regSheet) return;

  const data = regSheet.getDataRange().getValues();
  const headers = data[0];
  const idCol = headers.indexOf('ID');
  const nameCol = headers.indexOf('Name');
  const statCol = headers.indexOf('Status');
  const pledgedCol = headers.indexOf('PledgedBy');

  const pending = [];

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][statCol]) === 'Pledged') {
      pending.push({
        item: data[i][nameCol],
        pledgee: data[i][pledgedCol] || 'Unknown'
      });
    }
  }

  if (pending.length > 0) {
    let body = 'The following gifts are currently pledged but have not been paid for yet:\n\n';
    pending.forEach(p => {
      body += `• ${p.item} — pledged by ${p.pledgee}\n`;
    });
    body += '\nPlease check your Paystack dashboard or bank alert to confirm if payment has arrived. If they have paid, manually update the Status column in your Google Sheet to "Paid".\n\nIf it has been more than a few days, consider sending a gentle follow-up to the guest.';

    MailApp.sendEmail({
      to: EMAIL_CONFIG.coupleEmail,
      subject: `⏳ Pledge Reminder: ${pending.length} item(s) awaiting payment`,
      body: body
    });
  }
}

// ============================================================
// CUSTOM MENU & MANUAL REMINDERS
// ============================================================

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('⚙️ Registry Tools')
    .addItem('Send Reminders for Unpaid Pledges', 'sendPledgeReminders')
    .addToUi();
}

function sendPledgeReminders() {
  const doc = SpreadsheetApp.getActiveSpreadsheet();
  const pledgeSheet = doc.getSheetByName('Pledges');
  const regSheet = doc.getSheetByName('Registry');
  
  if (!pledgeSheet || !regSheet) {
    SpreadsheetApp.getUi().alert('Error: Pledges or Registry sheet not found.');
    return;
  }

  const pledgeData = pledgeSheet.getDataRange().getValues();
  const regData = regSheet.getDataRange().getValues();
  
  // Get Registry headers
  const regHeaders = regData[0];
  const idCol = regHeaders.indexOf('ID');
  const nameCol = regHeaders.indexOf('Name');
  const statCol = regHeaders.indexOf('Status');

  let emailsSent = 0;
  const now = new Date();

  // Loop through pledges (skipping header row)
  for (let i = 1; i < pledgeData.length; i++) {
    const pledgeDate = new Date(pledgeData[i][0]);
    const itemId = pledgeData[i][1];
    const pledgeName = pledgeData[i][2];
    const pledgeEmail = pledgeData[i][3];
    
    // Check if the pledge is older than 5 days
    const daysSince = (now - pledgeDate) / (1000 * 60 * 60 * 24);
    
    if (daysSince >= 5 && pledgeEmail) {
      // Check if the item is still pending (not Paid)
      let itemName = itemId;
      let isStillPledged = false;
      
      for (let j = 1; j < regData.length; j++) {
        if (String(regData[j][idCol]) === itemId) {
          itemName = String(regData[j][nameCol] || itemId);
          if (String(regData[j][statCol]) === 'Pledged') {
            isStillPledged = true;
          }
          break;
        }
      }

      if (isStillPledged) {
        try {
          MailApp.sendEmail({
            to: pledgeEmail,
            subject: 'A gentle follow-up from Mmedara & Ikedinachi',
            htmlBody: `
              <div style="font-family: Georgia, serif; font-size: 16px; line-height: 1.6; color: #2A0E14; max-width: 600px; margin: 0 auto;">
                <p>Dear ${pledgeName},</p>
                <p>We hope you're well. We wanted to check in about the <strong>${itemName}</strong> you so kindly pledged toward. We are just updating our records and wanted to make sure everything is okay.</p>
                <p>If you need the payment link resent, just let us know and we'll send it right over. If your plans have changed, no worries at all — just let us know so we can release the gift back to the registry for others.</p>
                <p style="margin-top: 30px;">With love and gratitude,</p>
                <p style="font-style: italic; font-size: 18px;">Mmedara &amp; Ikedinachi</p>
              </div>
            `
          });
          emailsSent++;
        } catch (err) {
          Logger.log('Failed to send reminder to ' + pledgeEmail + ': ' + err);
        }
      }
    }
  }

  SpreadsheetApp.getUi().alert(`Done! Sent ${emailsSent} reminder(s) to guests whose pledges are over 5 days old and still unpaid.`);
}

