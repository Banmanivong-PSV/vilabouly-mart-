/**
 * Compress an image file and convert it to a Base64 string.
 * This ensures files are small enough for Firestore storage (under 1MB limit).
 */
export function compressAndConvertToBase64(file: File, maxWidth = 600, maxHeight = 600): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        // Compress to JPEG with 70% quality
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        resolve(dataUrl);
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

/**
 * Format currency numbers as Lao Kip (LAK)
 */
export function formatKip(amount: number): string {
  return new Intl.NumberFormat('lo-LA', {
    style: 'currency',
    currency: 'LAK',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount).replace('LAK', '₭').trim() + ' ₭';
}

/**
 * Format a standard Lao-friendly date string YYYY-MM-DD to a readable Lao format
 */
export function formatLaoDate(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  
  const months = [
    'ມັງກອນ', 'ກຸມພາ', 'ມີນາ', 'ເມສາ', 'ພຶດສະພາ', 'ມິຖຸນາ',
    'ກໍລະກົດ', 'ສິງຫາ', 'ກັນຍາ', 'ຕຸລາ', 'ພະຈິກ', 'ທັນວາ'
  ];
  
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear() + 543}`; // Buddhist Era
}

/**
 * Send Admin PIN code to Admin's Gmail using Gmail API REST endpoint
 */
export async function sendGmailPin(to: string, pin: string, itemName: string, accessToken: string) {
  const subject = "⚠️ ລະຫັດ PIN ສໍາລັບຢືນຢັນການລຶບຂໍ້ມູນ - ວິລະບູລີ ມາດ";
  const htmlBody = `
    <div style="font-family: 'Inter', -apple-system, sans-serif; max-width: 550px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; background-color: #ffffff; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
      <div style="text-align: center; margin-bottom: 24px;">
        <div style="display: inline-block; background-color: #fef2f2; padding: 16px; border-radius: 50%; margin-bottom: 12px;">
          <span style="font-size: 32px;">⚠️</span>
        </div>
        <h2 style="color: #0f172a; margin: 0 0 8px 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px;">ຄຳຮ້ອງຂໍລຶບຂໍ້ມູນ</h2>
        <p style="color: #64748b; font-size: 14px; margin: 0; font-weight: 500;">ລະບົບຈັດການຮ້ານ ວິລະບູລີ ມາດ (Vilabouly Mart)</p>
      </div>
      
      <div style="background-color: #f8fafc; border: 1px solid #edf2f7; border-radius: 12px; padding: 18px; margin-bottom: 24px;">
        <p style="margin: 0 0 6px 0; font-size: 12px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">ລາຍການທີ່ຕ້ອງການລຶບ:</p>
        <p style="margin: 0; font-size: 15px; color: #1e293b; font-weight: 700; line-height: 1.5;">${itemName}</p>
      </div>

      <div style="text-align: center; margin-bottom: 28px; padding: 24px; background-color: #f0fdf4; border: 1px solid #dcfce7; border-radius: 12px;">
        <p style="margin: 0 0 10px 0; font-size: 13px; color: #15803d; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">ລະຫັດ PIN ຢືນຢັນຕົວຕົນ (Admin PIN)</p>
        <div style="font-size: 38px; font-weight: 900; letter-spacing: 10px; color: #166534; font-family: monospace; margin: 8px 0; text-align: center; padding-left: 10px;">${pin}</div>
        <p style="margin: 0; font-size: 11px; color: #166534; font-weight: 500; opacity: 0.8;">(ລະຫັດນີ້ມີອາຍຸການໃຊ້ງານ 5 ນາທີ, ກະລຸນາຢ່າເຜີຍແຜ່ໃຫ້ບຸກຄົນອື່ນ)</p>
      </div>

      <div style="border-top: 1px solid #e2e8f0; padding-top: 20px; font-size: 12px; color: #94a3b8; text-align: center; line-height: 1.6;">
        <p style="margin: 0 0 6px 0; font-weight: 500;">ຖ້າຫາກທ່ານບໍ່ໄດ້ສົ່ງຄຳຮ້ອງຂໍນີ້, ກະລຸນາປ່ຽນລະຫັດຜ່ານບັນຊີຂອງທ່ານທັນທີ.</p>
        <p style="margin: 0;">&copy; ${new Date().getFullYear()} Vilabouly Mart. All rights reserved.</p>
      </div>
    </div>
  `;

  // Base64 encode helper supporting Lao/UTF-8 characters
  const utf8Subject = `=?utf-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`;
  const emailLines = [
    `To: ${to}`,
    `Subject: ${utf8Subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    btoa(unescape(encodeURIComponent(htmlBody)))
  ];
  const emailStr = emailLines.join('\r\n');
  const base64urlEncoded = btoa(unescape(encodeURIComponent(emailStr)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      raw: base64urlEncoded
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error('Gmail send error:', errText);
    throw new Error(`Gmail API error: ${response.statusText} (${errText})`);
  }

  return await response.json();
}

/**
 * Clean up objects and nested fields to remove `undefined` properties before writing to Firestore.
 */
export function cleanFirestoreData<T extends Record<string, any>>(obj: T): T {
  const result: any = {};
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const value = obj[key];
      if (value !== undefined) {
        if (value && typeof value === 'object' && !Array.isArray(value) && !((value as any) instanceof Date)) {
          result[key] = cleanFirestoreData(value);
        } else if (Array.isArray(value)) {
          result[key] = value.map(item => {
            if (item && typeof item === 'object') {
              return cleanFirestoreData(item);
            }
            return item;
          });
        } else {
          result[key] = value;
        }
      }
    }
  }
  return result;
}

