const express = require('express');
const bodyParser = require('body-parser');
const twilio = require('twilio');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

// Serve HTML
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Send OTP SMS and log to file
app.post('/send-sms', async (req, res) => {
    const { to, message } = req.body;
    if (!to || !message) return res.status(400).send('Please provide "to"');

    try {
        const sms = await client.messages.create({
            body: message,
            from: process.env.TWILIO_PHONE_NUMBER,
            to: to
        });

        // سجل البيانات في ملف CSV
        const otp = message.match(/\d{6}/); // الرقم المكون من 6 أرقام
        const now = new Date().toISOString();
        const logLine = `"${to}","${otp}","${now}"\n`;
        fs.appendFileSync(path.join(__dirname, 'sent_otps.csv'), logLine, 'utf8');

        res.status(200).send(`OTP sent successfully! SID: ${sms.sid}`);
    } catch (error) {
        console.error(error);
        res.status(500).send('Failed to send message');
    }
});

// Endpoint لعرض جميع OTPs المرسلة
app.get('/get-sent-otps', (req, res) => {
    const filePath = path.join(__dirname, 'sent_otps.csv');

    if(!fs.existsSync(filePath)){
        return res.json([]);
    }

    const csvData = fs.readFileSync(filePath, 'utf8').trim();
    if(!csvData) return res.json([]);

    const lines = csvData.split('\n');
    const data = lines.map(line => {
        const [phone, otp, date] = line.split(',');
        return {
            phone: phone.replace(/"/g,''),
            otp: otp.replace(/"/g,''),
            date: date.replace(/"/g,'')
        };
    });

    res.json(data);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
