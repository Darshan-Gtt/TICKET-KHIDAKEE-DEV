var mysql = require('mysql2');

var counter = 0;
var poolConfig = {
    host: process.env.MYSQL_HOST,
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,
    timezone: '+05:30',
    multipleStatements: true,
    connectTimeout: 30000,
    port: process.env.MYSQL_PORT
}

var pool = mysql.createPool(poolConfig);
pool.on('connection', function (connection) {
    connection.on('error', function (error) {
        console.error(new Date(), 'MySQL error', error.code);
    });
    connection.on('close', function (error) {
        console.error(new Date(), 'MySQL close', error);
    });
});