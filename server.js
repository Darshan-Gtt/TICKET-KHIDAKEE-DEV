const express = require('express');
const app = express();
const helmet = require('helmet');
const dotenv = require('dotenv').config();
const path = require('path');
const cors = require('cors');
const http = require('http');
const connectMongo = require('./utilities/mongoConfig');
const bodyParser = require('body-parser');
const globalRoutes = require('./routes/global');
// const { getIO, initIO, selectedSeats } = require('./socket');
const { initIO, getIO } = require('./socket'); // ✅ Ensure getIO is imported

const port = process.env.PORT;
const hostname = process.env.HOST_NAME;

connectMongo();

const httpsServer = http.createServer(app);
const io = initIO(httpsServer); // ✅ initIO now handles socket events

httpsServer.listen(port, hostname, () => {
    console.log(`Ticket Khidkee app listening on ${hostname}:${port}!`);
});

// ✅ No need for `setupSocketEvents(io);` here!

app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));
app.use(bodyParser.json({ limit: '50mb', extended: true }));
app.use('/static', express.static(path.join(__dirname, 'Uploads')));
app.use(cors());
app.use(express.json());
app.use(express.raw({ type: 'application/pdf', limit: '10mb' }));

// app.use('/', (req, res, next) => {
//     const supportKey = req.headers['supportkey'];
//     res.header("Access-Control-Allow-Origin", "*");
//     res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
//     console.log("Requested Method:", req.method, req.url);
//      console.log("\n\n\n\n**********");
//     console.log("\nRequested Method : -", req.method, req.url);
//     console.log("\nRequested Body : -", req.body);
//     console.log("\n\n\n\n**********");
//     next();
// });

 app.use('/', (req, res, next) => {
    const start = Date.now();
    const supportKey = req.headers['supportkey'];
 
    // CORS Headers
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
 
    // Helper function to pad numbers (e.g., 5 → "05")
    const pad = (n) => (n < 10 ? '0' + n : n);
 
    // Format date in IST (Indian Standard Time) with milliseconds
    const formatISTDateTime = (date) => {
        const istOffset = 330 * 60 * 1000; // IST = UTC + 5:30 (in ms)
        const istTime = new Date(date.getTime() + istOffset);
 
        return `${istTime.getUTCFullYear()}-${pad(istTime.getUTCMonth() + 1)}-${pad(istTime.getUTCDate())} ` +
            `${pad(istTime.getUTCHours())}:${pad(istTime.getUTCMinutes())}:${pad(istTime.getUTCSeconds())}.` +
            `${String(istTime.getUTCMilliseconds()).padStart(3, '0')}`;
    };
 
    const requestTime = new Date();
 
    console.log('\n====================');
    console.log('📡 Request Method:', req.method);
    console.log('🔗 Request URL:', req.url);
    console.log('⏱️  Request Time (IST):', formatISTDateTime(requestTime));
    const timestamp = requestTime.getTime();
    const date = new Date(timestamp);
    const istDate = new Date(date.getTime() + (5.5 * 60 * 60 * 1000));
    const formattedIST = istDate.toISOString()
        .replace('T', ' ')
        .replace('Z', '')
        .split('.')[0] + `.${istDate.getMilliseconds().toString().padStart(3, '0')}`;
 
    console.log('🕒 Timestamp (ms):', formattedIST);
 
    // Log request body (if present)
    if (req.body && Object.keys(req.body).length > 0) {
        console.log('📦 Request Body:', JSON.stringify(req.body, null, 2));
    }
 
    res.on('finish', () => {
        const duration = Date.now() - start;
        const responseTime = new Date();
 
        console.log('✅ Response Status:', res.statusCode);
        console.log('⏳ Processing Time:', duration + 'ms');
        console.log('🛑 Response Time (IST):', formatISTDateTime(responseTime));
        console.log('====================\n');
    });
 
    next();
});
 


// require("./utilities/scheduler").schedulerJob()


app.use(helmet());
app.disable('x-powered-by');
app.use('/', globalRoutes);

module.exports = { app, initIO, getIO }; // ✅ Ensure getIO is exported