const { query } = require("express");
const express = require("express");
const dbConfig = require("./dbConfig");
const mysql = require('mysql2');
const request = require('request')
const twilio = require('twilio');
const CryptoJS = require('crypto-js');
const { db } = require('./firebaseConfig')
const { log } = require("./logger1");

// Twilio Credentials from environment or config
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioPhoneNo = process.env.TWILIO_PHONE_NO;
const client = twilio(accountSid, authToken);

var applicationkey = process.env.APPLICATION_KEY

const awsKey = process.env.AWS_KEY
const awsKeyId = process.env.AWS_KEY_ID
const region = process.env.REGION
const from = process.env.FROM
var USER = process.env.SES_USER

var aws = require('aws-sdk');

var templates = {
    "HX15a03995bdb2122e30d3a0e8ea7ef6d9": "tk_testingserver_membership_purchased_url_withoutbenefits",
    "HX2ffd3cad860fff1aedbf9030a5effb14": "tk_live_membership_purchased_url_withoutbenifits",
    "HX48b8448cf812f731ca45b5bd4927390b": "tk_testingserver_membership_purchased_url",
    "HX2ee28e2fbad906a20c3361f17a0d5beb": "tk_live_membership_purchased_url",
    "HXce50420b8f4f8896b49b9250eb8c36a4": "live_ticket_booking_url",
    "HXcaae0018918d2cb0b24d9460241aa069": "membership_plan_expired",
    "HX220c61d989c47d4530f0ffd52ab92672": "membership_about_to_expire_count",
    "HXeecc9a2c818010e540036d5b98c70ddb": "ticket_booking_url",
    "HX73949b0a9433b133d1791eda090aa57e": "tk_membership_purchase_confirmation_send_pdf",
    "HX9d52cb2b69492a4ce73a07eaab1cb7c2": "ticket_booking_send_ticket",
    "HXea7e5dba6c6ccaaafe15a629b01ea262": "refund_processed_notification",
    "HX510c4b9731c15f6628dfa4040296ec49": "show_cancellation_notification",
    "HX67ae82d3b6204dd99ceac5ebbc681807": "membership_expiry_reminder",
    "HX5e4720df42d57a412822d9896e0bd71a": "show_datetime_change_notification",
    "HX22e6314e539019b8424e33ac19f1d791": "membership_purchase_confirmation",
	"HX6e5707c21e8633a0f36c0fa886333ef6" : "send_otp"
};

var config = {
    connectionLimit: 200,
    host: process.env.MYSQL_HOST,
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,
    timezone: '+05:30',
    multipleStatements: true,
    charset: 'utf8mb4',
    port: process.env.MYSQL_PORT,
    dateStrings: true
};

exports.executeQuery1 = (query, supportKey, callback) => {
    var connection = mysql.createConnection(config);
    try {
        connection.connect();
        console.log(query);
        connection.query(query, callback);
    } catch (error) {
        console.log("Exception  In : " + query + " Error : ", error);
        connection.end();
    } finally {
        connection.end();
    }
}

exports.executeQueryData1 = (query, data, supportKey, callback) => {
    var connection = mysql.createConnection(config);
    try {
        connection.connect();
        console.log(query, data);
        connection.query(query, data, callback);
    } catch (error) {
        console.log("Exception  In : " + query + " Error : ", error);
        connection.end();
    } finally {
        connection.end();
    }
}

exports.executeQueryDataAsync1 = (query, data, supportKey) => {
    return new Promise((resolve, reject) => {
        const connection = mysql.createConnection(config);

        connection.connect(err => {
            if (err) {
                console.error("Connection error:", err);
                return reject(err);
            }

            console.log(query, data);
            connection.query(query, data, (error, results) => {
                connection.end();
                if (error) {
                    return reject(error);
                }
                resolve(results);
            });
        });
    });
};

exports.executeDML1 = (query, data, supportKey, connection, callback) => {
    try {
        console.log(query, data);
        connection.query(query, data, callback);
    } catch (error) {
        console.log("Exception  In : " + query + " Error : ", error);
        callback(error);
    } finally {
        // dbConfig.end();
    }
}

exports.executeDMLPromise1 = (query, data, supportKey, connection) => {
    return new Promise((resolve, reject) => {
        console.log(query, data);
        connection.query(query, data, (err, results) => {
            if (err) {
                console.error("Query Error:", err);
                return reject(err);
            }
            resolve(results);
        });
    });
};

exports.getSystemDate = function () {
    let date_ob = new Date();

    // current date 
    // adjust 0 before single digit date
    let day = ("0" + date_ob.getDate()).slice(-2);

    // current month
    let month = ("0" + (date_ob.getMonth() + 1)).slice(-2);

    // current year
    let year = date_ob.getFullYear();

    // current hours
    let hours = ("0" + date_ob.getHours()).slice(-2);

    // current minutes
    let minutes = ("0" + date_ob.getMinutes()).slice(-2);

    // current seconds
    let seconds = ("0" + date_ob.getSeconds()).slice(-2);
    // prints date & time in YYYY-MM-DD HH:MM:SS format
    //console.log(year + "-" + month + "-" + date + " " + hours + ":" + minutes + ":" + seconds);
    date_cur = year + "-" + month + "-" + day + " " + hours + ":" + minutes + ":" + seconds;
    return date_cur;
}

exports.rollbackConnection = (connection) => {
    try {
        connection.rollback(function () {
            connection.end();
        });
    }
    catch (error) {
        console.error(error);
    }
}

exports.rollbackConnectionAwait = (connection) => {
    return new Promise((resolve) => {
        connection.rollback(() => resolve()); // always resolve to avoid double-throw
    });
};

exports.commitConnection = (connection) => {
    try {
        connection.commit(function () {
            connection.end();
        });
    }
    catch (error) {
        console.error(error);
    }
}

exports.commitConnectionAwait = (connection) => {
    return new Promise((resolve, reject) => {
        connection.commit(err => {
            if (err) return reject(err);
            resolve();
        });
    });
};

exports.openConnection = () => {
    try {
        const con = mysql.createConnection(config);
        con.connect();
        con.beginTransaction(function (err) {
            if (err) {
                throw err;
            }
        });
        return con;
    }
    catch (error) {
        console.error(error);
    }
}

exports.openConnectionAwait = async () => {
    const con = mysql.createConnection(config);
    return new Promise((resolve, reject) => {
        con.connect(err => {
            if (err) {
                console.error("Connection error:", err);
                return reject(err);
            }

            con.beginTransaction(err => {
                if (err) {
                    console.error("Transaction start error:", err);
                    return reject(err);
                }
                resolve(con);
            });
        });
    });
};

exports.sendNotificationToEmployeeId = (EMPLOYEE_ID, TITLE, DESCRIPTION, supportKey) => {
    try {

        this.executeQueryData("SELECT CLOUD_ID FROM EMPLOYEE_MASTER WHERE ID=?", [EMPLOYEE_ID], supportKey, (error, resultEmp) => {
            if (error) {
                console.log(error);
                //logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            }
            else {
                if (resultEmp[0].CLOUD_ID != '') {
                    firebase.generateNotification('', resultEmp[0].CLOUD_ID, "N", TITLE, DESCRIPTION, '', '', '', '', '', '9');
                } else {
                    console.log("cloud id not present..")
                }
            }
        });
    } catch (error) {
        console.log(error);
    }
}

exports.sendNotificationToOraganisationId = (ORG_ID, TITLE, DESCRIPTION, supportKey) => {
    try {
        console.log("supportKey", supportKey);
        if (ORG_ID != '') {
            firebase.generateNotification("all_org_" + ORG_ID, '', "N", TITLE, DESCRIPTION, '', '', '', '', '', '9');
        }
        else {
            console.log("Organisation Id not present..")
        }

    } catch (error) {
        console.log(error);
    }
}

exports.sendNotificationToDepartmentId = (TICKET_GROUP_ID, TITLE, DESCRIPTION, supportKey) => {

    try {
        console.log("supportKey", supportKey);
        this.executeQueryData("SELECT DEPARTMENT_ID,ORG_ID FROM ticket_group_master WHERE ID=?", [TICKET_GROUP_ID], supportKey, (error, resultEmp) => {
            //this.executeQueryData("SELECT * FROM DEPARTMENT_MASTER WHERE ID=?", [DEPARTMENT_ID], supportKey, (error, resultEmp) => {
            if (error) {
                console.log(error);
            }
            else {
                if (resultEmp.length > 0) {
                    console.log("resultEmp[0].ORG_ID", resultEmp[0].ORG_ID);
                    console.log("resultEmp[0].ID", resultEmp[0].DEPARTMENT_ID);
                    firebase.generateNotification("all_org_" + resultEmp[0].ORG_ID + "_dept_" + resultEmp[0].DEPARTMENT_ID, '', "N", TITLE, DESCRIPTION, '', '', '', '', '', '9');
                } else {
                    console.log("Cloud Id not present...");
                }
            }
        });
    } catch (error) {
        console.log(error);
    }
}

exports.sendNotificationToBranchId = (BRANCH_ID, TITLE, DESCRIPTION, supportKey) => {
    try {
        this.executeQueryData("SELECT * FROM BRANCH_MASTER WHERE ID=?", [BRANCH_ID], supportKey, (error, resultEmp) => {
            if (error) {
                console.log(error);
                //logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            }
            else {
                if (resultEmp[0].CLOUD_ID != '') {
                    firebase.generateNotification("all_org_" + resultEmp[0].ORG_ID + "_branch_" + resultEmp[0].ID, '', "N", TITLE, DESCRIPTION, '', '', '', '', '', '9');
                }
                else {
                    console.log("Organisation or Branch Id Not Present")
                }
            }
        });
    } catch (error) {
        console.log(error);
    }
}

exports.sendNotificationToDesignationId = (DESIGNATION_ID, TITLE, DESCRIPTION, supportKey) => {
    try {
        this.executeQueryData("SELECT * FROM DESIGNATION_MASTER WHERE ID=?", [DESIGNATION_ID], supportKey, (error, resultEmp) => {
            if (error) {
                console.log(error);
                //logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            }
            else {
                if (resultEmp[0].CLOUD_ID != '') {
                    console.log("ffhfhfgf", "all_org_" + resultEmp[0].ORG_ID + "_designation_" + resultEmp[0].ID);
                    firebase.generateNotification("all_org_" + resultEmp[0].ORG_ID + "_designation_" + resultEmp[0].ID, '', "N", TITLE, DESCRIPTION, '', '', '', '', '', '9');
                }
                else {
                    console.log("Organisation or Designation Id Not Present")
                }
            }
        });
    } catch (error) {
        console.log(error);
    }
}

exports.sendWAToolSMS = (MOBILE_NO, TEMPLATE_NAME, wparams, TEMP_LANG, callback) => {
    var supportKey = ['supportkey'];
    try {
        console.log("im in try block");

        var options = {
            url: process.env.WA_TOOLS_PLATFORM_URL,
            headers: {
                apikey: process.env.WA_TOOLS_PLATFORM_API_KEY,
            },
            body: {
                API_KEY: process.env.WA_TOOLS_CLIENT_API_KEY,
                WP_CLIENT_ID: process.env.WA_TOOLS_CLIENT_ID,
                TEMPLATE_NAME: TEMPLATE_NAME,
                MOBILE_NO: MOBILE_NO,
                TEMP_PARA: wparams,
                TEMP_LANG: TEMP_LANG
            },
            json: true
        };
        console.log("\n\n TEMP_PARA ARE :", JSON.stringify(options.body.TEMP_PARA));

        console.log("OPTIONS ARE :", options);

        request.post(options, (error, response, body) => {
            console.log("im in Request block");
            var SEND_TO = options.body.MOBILE_NO
            var PARAMS = JSON.stringify(options.body.TEMP_PARA)
            if (error) {
                console.log(error);
                callback(error);
            }
            else {
                if (response.body.code == 200) {
                    console.log(error);
                    this.executeQueryData(`INSERT INTO whatsapp_messages_history (SENT_TO,PARAMS,TEMPLATE_NAME,MEDIA_LINK,STATUS,RESPONSE_DATA,CLIENT_ID) VALUE (?,?,?,?,?,"?",1)`, [SEND_TO, PARAMS, TEMPLATE_NAME, '', 'S', JSON.stringify(body)], supportKey, (error, result) => {
                        if (error) {
                            console.log("Error :", body);
                            callback(error);
                        }
                        else {
                            console.log("success :", body);

                            callback(null, body);
                        }
                    })
                } else {
                    console.log("success");
                    this.executeQueryData(`INSERT INTO whatsapp_messages_history (SENT_TO,PARAMS,TEMPLATE_NAME,MEDIA_LINK,STATUS,RESPONSE_DATA,CLIENT_ID) VALUE (?,?,?,?,?,"?",1)`, [SEND_TO, PARAMS, TEMPLATE_NAME, '', 'F', body], supportKey, (error, result) => {
                        if (error) {
                            callback(error);
                        }
                        else {
                            callback(error);
                        }
                    })

                }
            }
        });

    } catch (error) {
        console.log(error);
        callback(error);
    }
}

exports.sendSMS = (to, body, callback) => {

    const request = require('request');
    console.log("in sms send method", body);
    var options = {
        url: process.env.GM_API + 'sendSms',
        headers: {
            "apikey": process.env.GM_API_KEY,
            "supportkey": process.env.SUPPORT_KEY,
            "applicationkey": process.env.APPLICATION_KEY
        },
        body: {
            KEY: body.search(/otp/i) ? process.env.SMS_SERVER_KEY_OTP : process.env.SMS_SERVER_KEY,
            TO: to,
            BODY: String.raw`${body}`
        },
        json: true
    };
    request.post(options, (error, response, responseBody) => {
        if (error) {
            this.executeQueryData(
                "INSERT INTO `sms_transactiona_history` (SENT_TO, PARAMS, MEDIA_LINK, STATUS, RESPONSE_DATA, TEMPLATE_NAME, CLIENT_ID) VALUES (?,?,?,?,?,?,?)",
                [to, JSON.stringify(body), null, 0, JSON.stringify(error), null, 1],
                process.env.SUPPORT_KEY,
                (err, result) => {
                    if (err) console.log(err);
                    else callback(error);
                }
            );
        } else {
            if (response.body.code === 400) {
                this.executeQueryData(
                    "INSERT INTO `sms_transactiona_history` (SENT_TO, PARAMS, MEDIA_LINK, STATUS, RESPONSE_DATA, TEMPLATE_NAME, CLIENT_ID) VALUES (?,?,?,?,?,?,?)",
                    [to, JSON.stringify(body), null, 0, JSON.stringify(response.body), null, 1],
                    process.env.SUPPORT_KEY,
                    (err, result) => {
                        if (err) console.log(err);
                        else callback(null);
                    }
                );
            } else {
                this.executeQueryData(
                    "INSERT INTO `sms_transactiona_history` (SENT_TO, PARAMS, MEDIA_LINK, STATUS, RESPONSE_DATA, TEMPLATE_NAME, CLIENT_ID) VALUES (?,?,?,?,?,?,?)",
                    [to, JSON.stringify(body), null, 1, JSON.stringify(response.body), null, 1],
                    process.env.SUPPORT_KEY,
                    (err, result) => {
                        if (err) console.log(err);
                        else callback(null);
                    }
                );
            }
        }
    });
};

exports.sendEmail = (to, subject, body, TEMPLATE_NAME, ATTACHMENTS, callback) => {
    var request = require('request');
    var supportKey = '242433';

    var options = {
        url: process.env.GM_API + 'sendEmail',
        headers: {
            "apikey": process.env.GM_API_KEY,
            "supportkey": process.env.SUPPORT_KEY,
            "applicationkey": process.env.APPLICATION_KEY
        },
        body: {
            KEY: process.env.EMAIL_SERVER_KEY,
            TO: to,
            SUBJECT: subject,
            BODY: body
        },
        json: true
    }

    request.post(options, (error, response, body) => {
        if (error) {
            console.log("request error -send email ", error);
            callback("EMAIL SEND ERROR.");
        } else {

            this.executeQueryData(
                `INSERT INTO email_transactiona_history 
                (SENT_TO, PARAMS, TEMPLATE_NAME, SUBJECT, BODY, ATTACHMENTS, RESPONSE_DATA, STATUS, CLIENT_ID) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    to,
                    JSON.stringify(body), // Serialized PARAMS
                    null,
                    subject,
                    JSON.stringify(body), // Serialized BODY to avoid invalid SQL
                    ATTACHMENTS || '',    // Ensure ATTACHMENTS is not undefined
                    JSON.stringify(response.body), // Serialized RESPONSE_DATA
                    1,                    // STATUS
                    1                     // CLIENT_ID
                ],
                supportKey,
                (error, result) => {
                    if (error) {
                        console.log("Error :", error);
                        callback(error);
                    } else {
                        console.log(result);
                        callback(null, response.body);
                    }
                }
            );

        }
    });
}

exports.sanitizeFilter = (input) => {
    if (!input || typeof input !== 'string') return "0";

    const dangerousPatterns = [
        /--/g,                              // SQL comments
        /;/g,                               // Query stacking
        /\/\*/g, /\*\//g,                   // Multi-line comments
        /\b(SELECT|INSERT|UPDATE|DELETE|DROP|TRUNCATE|ALTER|CREATE|RENAME|GRANT|REVOKE|EXECUTE|UNION|ROLLBACK|COMMIT)\b/i,
        /\(\s*SELECT\b/i,                   // Subqueries
        /\bOR\s+['"]?\d+['"]?\s*=\s*['"]?\d+['"]?/i,  // OR '1'='1'
        // /\bOR\s+['"]?.+['"]?\s*=\s*['"]?.+['"]?/i     // OR 'a'='a'
    ];

    for (const pattern of dangerousPatterns) {
        if (pattern.test(input)) {
            return "1"; // unsafe
        }
    }

    return "0"; // safe
};

function encryptValue(value) {
    const stringData = String(value);
    return CryptoJS.AES.encrypt(stringData, process.env.SECRET_KEY).toString();
}

exports.formatedSystemDate = function () {
    const now = new Date();
    const istTime = now.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    }).replace(/(\d{2})\/(\d{2})\/(\d{4}), (\d{2}):(\d{2})/, '$3-$2-$1 $4:$5:00');

    return istTime;
}

exports.MinusTenSystemDate = function () {
    const now = new Date();
    now.setMinutes(now.getMinutes() - 8); // Subtract 8 minutes

    const istTime = now.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    }).replace(/(\d{2})\/(\d{2})\/(\d{4}), (\d{2}):(\d{2})/, '$3-$2-$1 $4:$5:00');

    return istTime;
}

exports.rollbackConnectionN = (connection) => {
    // Return a new Promise to handle the asynchronous operation
    return new Promise((resolve, reject) => {
        try {
            // Call the connection.rollback method with a callback
            connection.rollback(function (error) {
                if (error) {
                    // If an error occurs during rollback, reject the promise
                    connection.end();
                    return reject(error);
                }

                // If rollback is successful, end the connection
                connection.end();
                // Resolve the promise to indicate success
                resolve();
            });
        } catch (error) {
            // Catch any synchronous errors and reject the promise
            reject(error);
        }
    });
};

exports.commitConnectionN = (connection) => {
    // Return a new Promise to handle the asynchronous operation
    return new Promise((resolve, reject) => {
        try {
            // Call the connection.commit method with a callback
            connection.commit(function (error) {
                if (error) {
                    // If an error occurs during commit, reject the promise
                    connection.end();
                    return reject(error);
                }

                // If commit is successful, end the connection
                connection.end();
                // Resolve the promise to indicate success
                resolve();
            });
        } catch (error) {
            // Catch any synchronous errors and reject the promise
            reject(error);
        }
    });
};

exports.openConnectionN = () => {
    return new Promise((resolve, reject) => {
        try {
            const con = mysql.createConnection(config);

            // Connect to the database
            con.connect((connectError) => {
                if (connectError) {
                    con.end();
                    return reject(connectError);
                }

                // Begin transaction
                con.beginTransaction((transactionError) => {
                    if (transactionError) {
                        con.end();
                        return reject(transactionError);
                    }

                    // If everything is successful, resolve with the connection
                    resolve(con);
                });
            });
        } catch (error) {
            // Catch any synchronous errors
            reject(error);
        }
    });
};

exports.firebaseRead = (path, callback) => {
    db.ref(path)
        .get()
        .then((snapshot) => {
            const data = snapshot.val();
            callback(null, data);
        })
        .catch((error) => {
            console.error("Error reading from Firebase:", error);
            callback(error);
        });
};

exports.firebaseWrite = (path, data, callback) => {
    db.ref(path)
        .set(data)
        .then(() => {
            console.log(`Data written at ${path}`);
            callback(null);
        })
        .catch((error) => {
            console.error("Error writing data:", error);
            callback(error);
        });
};

exports.sendWASMS = (MOBILE_NO, BODY, CONTENTSID, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, callback) => {
    try {
        var executeQueryData = this.executeQueryData
        client.messages.create({
            from: twilioPhoneNo,
            to: `whatsapp:+91${MOBILE_NO}`,
            contentSid: CONTENTSID,
            contentVariables: BODY
        })

            .then(message => {
                const logData = {
                    sid: message.sid,
                    to: message.to,
                    from: message.from,
                    body: message.body,
                    status: message.status,
                    dateCreated: message.dateCreated,
                    dateSent: message.dateSent,
                    uri: message.uri
                };
                console.log(`Message sent!`, logData);
                var TEMPLATE_NAME = templates[CONTENTSID] || "ID not found";
                var STATUS=message.status=='failed'?'F':'S'
                    
                executeQueryData("INSERT INTO whatsapp_messages_history (SENT_TO, CONTENTSID, BODY, RESPONSE_DATA, STATUS, CLIENT_ID,EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID,TEMPLATE_NAME) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", [MOBILE_NO, CONTENTSID, BODY, JSON.stringify(message), STATUS, 1, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, TEMPLATE_NAME], 'supportKey', (error, resultEmp) => {
                    if (error) {
                        console.log(error);
                        callback(error);

                    }
                    else {
                        console.log("scuss")
                        callback(null);

                    }
                });

            })
            .catch(error => {
                console.error('Error s`ending WhatsApp message:', error);
                callback(error);
            });
    } catch (error) {
        console.log(error);
        callback(error);
    }
}

exports.sendDynamicEmail = (templateID, referenceId, supportKey) => {

    this.executeQueryData(`SELECT TEMPLATE_NAME, TEMPLATE_CATEGORY_ID,ID, SUBJECT, BODY, BODY_VALUES, ATTACHMENTS FROM email_template_master  WHERE TEMPLATE_CATEGORY_ID = ?`, [templateID], supportKey, (error, template) => {
        if (error) {
            console.error("Error fetching template:", error);
            return;
        }
        if (!template.length) {
            console.error("Template not found!");
            return;
        }

        let { TEMPLATE_CATEGORY_ID, BODY, BODY_VALUES, ID } = template[0];
        BODY_VALUES = JSON.parse(template[0].BODY_VALUES);

        this.executeQueryData(`SELECT TABLE_COLUMN, TABLE_NAME FROM placeholder_master WHERE TEMPLATE_CATEGORY_ID = ?`, [TEMPLATE_CATEGORY_ID], supportKey, (error, mappings) => {
            if (error) {
                console.log("Error fetching mappings:", error);
                return;
            }

            if (!mappings.length) {
                console.log("No mappings found!");
                return;
            }

            let tableQueries = {};
            let emailTable = mappings[0].TABLE_NAME;
            let emailField = "EMAIL_ID";
            let eventIdField = "EVENT_NAME";
            let venueIdField = "VENUE_NAME";
            let ShowDateField = "SHOW_DATE";
            let ShowTimeField = "SHOW_TIME";
            let UserIdField = "USER_ID";
            let OrganizerIdField = "ORGANIZER_ID";

            for (let { TABLE_COLUMN, TABLE_NAME } of mappings) {
                if (!tableQueries[TABLE_NAME]) tableQueries[TABLE_NAME] = [];
                tableQueries[TABLE_NAME].push(TABLE_COLUMN);
            }

            if (!emailTable || !emailField) {
                console.log("Email table or field not found!");
                return;
            }

            let values = {};
            let queriesExecuted = 0;
            let totalQueries = Object.keys(tableQueries).length;
            let recipientEmail = "";
            let EVENT_NAME = '';
            let VENUE_NAME = '';
            let SHOW_DATE = null;
            let SHOW_TIME = null;
            let USER_ID = 0
            let ORGANIZER_ID = 0
            for (let table in tableQueries) {
                this.executeQueryData(`SELECT ${tableQueries[table].join(", ")} FROM ${table} WHERE ID = ?`, [referenceId], supportKey, (error, data) => {
                    if (error) {
                        console.log("Error fetching data from table:", error);
                        return;
                    }
                    console.log("data", data)
                    if (data.length) {
                        Object.assign(values, data[0]);
                        if (table === emailTable && data[0][emailField]) {
                            recipientEmail = data[0][emailField];
                        }
                        if (data[0][eventIdField]) {
                            EVENT_NAME = data[0][eventIdField]
                        }
                        if (data[0][venueIdField]) {
                            VENUE_NAME = data[0][venueIdField]
                        }
                        if (data[0][ShowDateField]) {
                            SHOW_DATE = data[0][ShowDateField]
                        }
                        if (data[0][ShowTimeField]) {
                            SHOW_TIME = data[0][ShowTimeField]
                        }
                        if (data[0][UserIdField]) {
                            USER_ID = data[0][UserIdField]
                        }

                        if (data[0][OrganizerIdField]) {
                            ORGANIZER_ID = data[0][OrganizerIdField]
                        }
                    }

                    queriesExecuted++;
                    if (queriesExecuted === totalQueries) {
                        let bodyMapping = {};
                        BODY_VALUES.forEach((key, index) => {
                            bodyMapping[index + 1] = key;
                        });

                        Object.keys(bodyMapping).forEach((num) => {
                            let regex = new RegExp(`{{\\s*${num}\\s*}}`, 'g');
                            BODY = BODY.replace(regex, `{{ ${bodyMapping[num]} }}`);
                        });

                        if (templateID == 1) {
                            if (values.USER_ID) {
                                values.USER_ID = encryptValue(JSON.stringify(values.USER_ID));
                            }
                            if (values.URL_BOOKING_CODE) {
                                values.URL_BOOKING_CODE = encryptValue(values.URL_BOOKING_CODE);
                                console.log("values.URL_BOOKING_CODE", values.URL_BOOKING_CODE)

                            }
                        }

                        Object.keys(values).forEach((key) => {
                            let regex = new RegExp(`{{\\s*${key}\\s*}}`, 'gi');
                            BODY = BODY.replace(regex, values[key] || "");
                        });


                        if (!recipientEmail) {
                            console.log("Recipient email not found!");
                            return;
                        }
                        const recipientArray = recipientEmail.split(',');
                        recipientArray.forEach(email => {
                            const trimmedEmail = email.trim();



                            this.sendMailAWS(trimmedEmail, template[0].SUBJECT, BODY, template[0].ID, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID, (error, result) => {
                                if (error) {
                                    console.log(`Failed to send email to ${trimmedEmail}:`, error);
                                } else {
                                    console.log(`Email sent successfully to: ${trimmedEmail}`);
                                }
                            })
                        });
                    }
                });
            }
        });
    });
};

exports.sendMailAWS = (to, subject, body, templateID, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID, callback) => {
    aws.config.update({
        accessKeyId: awsKeyId,
        secretAccessKey: awsKey,
        region: region

    });
    const ses = new aws.SES();
    var executeQueryData = this.executeQueryData

    var params = {
        Destination: {
            ToAddresses: [
                to
            ]
        },
        Message: {
            Body: {
                Html: {
                    Charset: "UTF-8",
                    Data: body
                },

            },
            Subject: {
                Charset: "UTF-8",
                Data: subject
            }
        },

        Source: `"${from}" <${USER}>`,
    };

    ses.sendEmail(params, function (err, data) {
        if (err) {
            console.log("err", err)
            executeQueryData("INSERT INTO email_transactiona_history (SENT_TO, PARAMS, TEMPLATE_ID, SUBJECT, BODY, ATTACHMENTS, RESPONSE_DATA, STATUS, CLIENT_ID,EVENT_NAME,VENUE_NAME,SHOW_DATE,SHOW_TIME,USER_ID,ORGANIZER_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?,?,?,?,?,?,?,?)", [to, '', templateID, subject, body, '', JSON.stringify(data), 'F', 1, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID], 'supportKey', (error, resultEmp) => {
                if (error) {
                    console.log(error);
                }
                else {
                    console.log("scuss")
                }
            });
        }
        else {
            console.log(data);
            executeQueryData("INSERT INTO email_transactiona_history (SENT_TO, PARAMS, TEMPLATE_ID, SUBJECT, BODY, ATTACHMENTS, RESPONSE_DATA, STATUS, CLIENT_ID,EVENT_NAME,VENUE_NAME,SHOW_DATE,SHOW_TIME,USER_ID,ORGANIZER_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?,?,?,?,?,?,?,?)", [to, '', templateID, subject, body, '', JSON.stringify(data), 'S', 1, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID], 'supportKey', (error, resultEmp) => {
                if (error) {
                    console.log(error);
                }
                else {
                    console.log("scuss")
                }
            });
        }
    });
}




exports.executeQuery = (query, supportKey, callback) => {
    var connection = mysql.createConnection(config);
    try {
        connection.connect();
        console.log("SQL Query:", query);
        connection.query(query, callback);
    } catch (error) {
        console.log("Exception  In : " + query + " Error : ", error);
        connection.end();
    } finally {
        connection.end();
    }
}

exports.executeQueryData = (query, data, supportKey, callback) => {
    var connection = mysql.createConnection(config);
    try {
        connection.connect();

        console.log("SQL Query:", query);
        console.log("SQL Data:", data);

        connection.query(query, data, callback);
    } catch (error) {
        console.log("Exception  In : " + query + " Error : ", error);
        connection.end();
    } finally {
        connection.end();
    }
}

exports.executeQueryDataAsync = (query, data, supportKey) => {
    return new Promise((resolve, reject) => {
        const connection = mysql.createConnection(config);

        //connection.connect(err => {
          //  if (err) {
            //    console.error("Connection error:", err);
              //  return reject(err);
            //}

            console.log("SQL Query:", query);
            console.log("SQL Data:", data);

            connection.query(query, data, (error, results) => {
                connection.end();
                if (error) {
					console.error("Query error:", error);   
                    return reject(error);
                }
                resolve(results);
            });
        //});
    });
};

exports.executeDML = (query, data, supportKey, connection, callback) => {
    try {
        log("SQL Query:", query);
        log("SQL Data:", data);

        connection.query(query, data, callback);
    } catch (error) {
        log("Exception in:", query, "Error:", error);
        callback(error);
    } finally {
        // dbConfig.end();
    }
}

exports.executeDMLPromise = (query, data, supportKey, connection) => {
    return new Promise((resolve, reject) => {
        console.log("SQL Query:", query);
        console.log("SQL Data:", data);

        connection.query(query, data, (err, results) => {
            if (err) {
                console.error("Query Error:", err);
                return reject(err);
            }
            resolve(results);
        });
    });
};

exports.executeQueryAsync = (query, data, supportKey) => {
    return new Promise((resolve, reject) => {
        const connection = mysql.createConnection(config);

        /*connection.connect((err) => {
            if (err) {
                connection.end();
                return reject(err);
            }
			*/
            console.log("SQL Query:", query);
            console.log("SQL Data:", data);

            connection.query(query, data, (error, results) => {
                connection.end(); // Always close connection

                if (error) {
                    console.error("Error in query:", query, "Error:", error);
                    return reject(error);
                }

                resolve(results);
            });
        //});
    });
};

exports.executeDMLN = (query, data, supportKey, connection) => {
    return new Promise((resolve, reject) => {
        try {
            console.log("SQL Query:", query);
        console.log("SQL Data:", data);

            connection.query(query, data, (error, results) => {
                if (error) {
                    console.log("Error in query: " + query + " Error: ", error);
                    reject(error);
                } else {
                    resolve(results);
                }
            });
        } catch (error) {
            console.log("Exception in query: " + query + " Error: ", error);
            reject(error);
        }
    });
};




exports.sendWASMS21 = (MOBILE_NO, BODY, CONTENTSID, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, callback) => {
    try {
        var executeQueryData = this.executeQueryData
        client.messages.create({
            from: twilioPhoneNo,
            to: `whatsapp:+91${MOBILE_NO}`,
            contentSid: CONTENTSID,
            contentVariables: BODY
        })

            .then(message => {
                const logData = {
                    sid: message.sid,
                    to: message.to,
                    from: message.from,
                    body: message.body,
                    status: message.status,
                    dateCreated: message.dateCreated,
                    dateSent: message.dateSent,
                    uri: message.uri
                };
                console.log(`Message sent!`, logData);
                var TEMPLATE_NAME = templates[CONTENTSID] || "ID not found";
                var STATUS=message.status=='failed'?'F':'S'
                    
                executeQueryData("INSERT INTO whatsapp_messages_history (SENT_TO, CONTENTSID, BODY, RESPONSE_DATA, STATUS, CLIENT_ID,EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID,TEMPLATE_NAME) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", [MOBILE_NO, CONTENTSID, BODY, JSON.stringify(message), STATUS, 1, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, TEMPLATE_NAME], 'supportKey', (error, resultEmp) => {
                    if (error) {
                        console.log(error);
                        callback(error);

                    }
                    else {
                        console.log("scuss")
                        callback(null);

                    }
                });

            })
            .catch(error => {
                console.error('Error s`ending WhatsApp message:', error);
                callback(error);
            });
    } catch (error) {
        console.log(error);
        callback(error);
    }
}

exports.sendDynamicEmail444 = (templateID, referenceId, supportKey) => {

    this.executeQueryData(`SELECT TEMPLATE_NAME, TEMPLATE_CATEGORY_ID,ID, SUBJECT, BODY, BODY_VALUES, ATTACHMENTS FROM email_template_master  WHERE TEMPLATE_CATEGORY_ID = ?`, [templateID], supportKey, (error, template) => {
        if (error) {
            console.error("Error fetching template:", error);
            return;
        }
        if (!template.length) {
            console.error("Template not found!");
            return;
        }

        let { TEMPLATE_CATEGORY_ID, BODY, BODY_VALUES, ID } = template[0];
        BODY_VALUES = JSON.parse(template[0].BODY_VALUES);

        this.executeQueryData(`SELECT TABLE_COLUMN, TABLE_NAME FROM placeholder_master WHERE TEMPLATE_CATEGORY_ID = ?`, [TEMPLATE_CATEGORY_ID], supportKey, (error, mappings) => {
            if (error) {
                console.log("Error fetching mappings:", error);
                return;
            }

            if (!mappings.length) {
                console.log("No mappings found!");
                return;
            }

            let tableQueries = {};
            let emailTable = mappings[0].TABLE_NAME;
            let emailField = "EMAIL_ID";
            let eventIdField = "EVENT_NAME";
            let venueIdField = "VENUE_NAME";
            let ShowDateField = "SHOW_DATE";
            let ShowTimeField = "SHOW_TIME";
            let UserIdField = "USER_ID";
            let OrganizerIdField = "ORGANIZER_ID";

            for (let { TABLE_COLUMN, TABLE_NAME } of mappings) {
                if (!tableQueries[TABLE_NAME]) tableQueries[TABLE_NAME] = [];
                tableQueries[TABLE_NAME].push(TABLE_COLUMN);
            }

            if (!emailTable || !emailField) {
                console.log("Email table or field not found!");
                return;
            }

            let values = {};
            let queriesExecuted = 0;
            let totalQueries = Object.keys(tableQueries).length;
            let recipientEmail = "";
            let EVENT_NAME = '';
            let VENUE_NAME = '';
            let SHOW_DATE = null;
            let SHOW_TIME = null;
            let USER_ID = 0
            let ORGANIZER_ID = 0
            for (let table in tableQueries) {
                this.executeQueryData(`SELECT ${tableQueries[table].join(", ")} FROM ${table} WHERE ID = ?`, [referenceId], supportKey, (error, data) => {
                    if (error) {
                        console.log("Error fetching data from table:", error);
                        return;
                    }
                    console.log("data", data)
                    if (data.length) {
                        Object.assign(values, data[0]);
                        if (table === emailTable && data[0][emailField]) {
                            recipientEmail = data[0][emailField];
                        }
                        if (data[0][eventIdField]) {
                            EVENT_NAME = data[0][eventIdField]
                        }
                        if (data[0][venueIdField]) {
                            VENUE_NAME = data[0][venueIdField]
                        }
                        if (data[0][ShowDateField]) {
                            SHOW_DATE = data[0][ShowDateField]
                        }
                        if (data[0][ShowTimeField]) {
                            SHOW_TIME = data[0][ShowTimeField]
                        }
                        if (data[0][UserIdField]) {
                            USER_ID = data[0][UserIdField]
                        }

                        if (data[0][OrganizerIdField]) {
                            ORGANIZER_ID = data[0][OrganizerIdField]
                        }
                    }

                    queriesExecuted++;
                    if (queriesExecuted === totalQueries) {
                        let bodyMapping = {};
                        BODY_VALUES.forEach((key, index) => {
                            bodyMapping[index + 1] = key;
                        });

                        Object.keys(bodyMapping).forEach((num) => {
                            let regex = new RegExp(`{{\\s*${num}\\s*}}`, 'g');
                            BODY = BODY.replace(regex, `{{ ${bodyMapping[num]} }}`);
                        });

                        if (templateID == 1) {
                            if (values.USER_ID) {
                                values.USER_ID = encryptValue(JSON.stringify(values.USER_ID));
                            }
                            if (values.URL_BOOKING_CODE) {
                                values.URL_BOOKING_CODE = encryptValue(values.URL_BOOKING_CODE);
                                console.log("values.URL_BOOKING_CODE", values.URL_BOOKING_CODE)

                            }
                        }

                        Object.keys(values).forEach((key) => {
                            let regex = new RegExp(`{{\\s*${key}\\s*}}`, 'gi');
                            BODY = BODY.replace(regex, values[key] || "");
                        });


                        if (!recipientEmail) {
                            console.log("Recipient email not found!");
                            return;
                        }
                        const recipientArray = recipientEmail.split(',');
                        recipientArray.forEach(email => {
                            const trimmedEmail = email.trim();



                            this.sendMailAWS(trimmedEmail, template[0].SUBJECT, BODY, template[0].ID, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID, template[0].TEMPLATE_NAME, (error, result) => {
                                if (error) {
                                    console.log(`Failed to send email to ${trimmedEmail}:`, error);
                                } else {
                                    console.log(`Email sent successfully to: ${trimmedEmail}`);
                                }
                            })
                        });
                    }
                });
            }
        });
    });
};

exports.sendMailAWS21 = (to, subject, body, templateID, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID,TEMPLATE_NAME, callback) => {
    aws.config.update({
        accessKeyId: awsKeyId,
        secretAccessKey: awsKey,
        region: region

    });
    const ses = new aws.SES();
    var executeQueryData = this.executeQueryData

    var params = {
        Destination: {
            ToAddresses: [
                to
            ]
        },
        Message: {
            Body: {
                Html: {
                    Charset: "UTF-8",
                    Data: body
                },

            },
            Subject: {
                Charset: "UTF-8",
                Data: subject
            }
        },

        Source: `"${from}" <${USER}>`,
    };

    ses.sendEmail(params, function (err, data) {
        if (err) {
            console.log("err", err)
            executeQueryData("INSERT INTO email_transactiona_history (SENT_TO, PARAMS, TEMPLATE_ID, SUBJECT, BODY, ATTACHMENTS, RESPONSE_DATA, STATUS, CLIENT_ID,EVENT_NAME,VENUE_NAME,SHOW_DATE,SHOW_TIME,USER_ID,ORGANIZER_ID,TEMPLATE_NAME) VALUES (?, ?, ?, ?, ?, ?, ?, ?,?,?,?,?,?,?,?,?)", [to, '', templateID, subject, body, '', JSON.stringify(data), 'F', 1, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID,TEMPLATE_NAME], 'supportKey', (error, resultEmp) => {
                if (error) {
                    console.log(error);
                }
                else {
                    console.log("scuss")
                }
            });
        }
        else {
            console.log(data);
            executeQueryData("INSERT INTO email_transactiona_history (SENT_TO, PARAMS, TEMPLATE_ID, SUBJECT, BODY, ATTACHMENTS, RESPONSE_DATA, STATUS, CLIENT_ID,EVENT_NAME,VENUE_NAME,SHOW_DATE,SHOW_TIME,USER_ID,ORGANIZER_ID,TEMPLATE_NAME) VALUES (?, ?, ?, ?, ?, ?, ?, ?,?,?,?,?,?,?,?,?)", [to, '', templateID, subject, body, '', JSON.stringify(data), 'S', 1, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID,TEMPLATE_NAME], 'supportKey', (error, resultEmp) => {
                if (error) {
                    console.log(error);
                }
                else {
                    console.log("scuss")
                }
            });
        }
    });
}

exports.sendMailAWSWithCallback = (to, subject, body, templateID, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID, callback) => {
    aws.config.update({
        accessKeyId: awsKeyId,
        secretAccessKey: awsKey,
        region: region
    });
    
    const ses = new aws.SES();
    var executeQueryData = this.executeQueryData;

    var params = {
        Destination: {
            ToAddresses: [to]
        },
        Message: {
            Body: {
                Html: {
                    Charset: "UTF-8",
                    Data: body
                },
            },
            Subject: {
                Charset: "UTF-8",
                Data: subject
            }
        },
        Source: `"${from}" <${USER}>`,
    };

    ses.sendEmail(params, function (err, data) {
        if (err) {
            console.log("AWS SES Error:", err);
            executeQueryData(
                "INSERT INTO email_transactiona_history (SENT_TO, PARAMS, TEMPLATE_ID, SUBJECT, BODY, ATTACHMENTS, RESPONSE_DATA, STATUS, CLIENT_ID,EVENT_NAME,VENUE_NAME,SHOW_DATE,SHOW_TIME,USER_ID,ORGANIZER_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?,?,?,?,?,?,?,?)", 
                [to, '', templateID, subject, body, '', JSON.stringify(err), 'F', 1, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID], 
                'supportKey', 
                (error, resultEmp) => {
                    if (error) {
                        console.log("Database Error:", error);
                    } else {
                        console.log("Email failure logged successfully");
                    }
                    // Call the callback with the error
                    if (callback) callback(err, null);
                }
            );
        } else {
            console.log("AWS SES Success:", data);
            executeQueryData(
                "INSERT INTO email_transactiona_history (SENT_TO, PARAMS, TEMPLATE_ID, SUBJECT, BODY, ATTACHMENTS, RESPONSE_DATA, STATUS, CLIENT_ID,EVENT_NAME,VENUE_NAME,SHOW_DATE,SHOW_TIME,USER_ID,ORGANIZER_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?,?,?,?,?,?,?,?)", 
                [to, '', templateID, subject, body, '', JSON.stringify(data), 'S', 1, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID], 
                'supportKey', 
                (error, resultEmp) => {
                    if (error) {
                        console.log("Database Error:", error);
                    } else {
                        console.log("Email success logged successfully");
                    }
                    // Call the callback with success
                    if (callback) callback(null, data);
                }
            );
        }
    });
};

//cg --> only  added callBack
exports.sendDynamicEmailWithCallback = (templateID, referenceId, supportKey, callback) => {

    this.executeQueryData(
        `SELECT TEMPLATE_NAME, TEMPLATE_CATEGORY_ID,ID, SUBJECT, BODY, BODY_VALUES, ATTACHMENTS 
         FROM email_template_master  
         WHERE TEMPLATE_CATEGORY_ID = ?`,
        [templateID],
        supportKey,
        (error, template) => {
            if (error) {
                console.error("Error fetching template:", error);
                return callback(error);
            }
            if (!template.length) {
                console.error("Template not found!");
                return callback(new Error("Template not found"));
            }

            let { TEMPLATE_CATEGORY_ID, BODY, BODY_VALUES, ID } = template[0];
            BODY_VALUES = JSON.parse(template[0].BODY_VALUES);

            this.executeQueryData(
                `SELECT TABLE_COLUMN, TABLE_NAME 
                 FROM placeholder_master 
                 WHERE TEMPLATE_CATEGORY_ID = ?`,
                [TEMPLATE_CATEGORY_ID],
                supportKey,
                (error, mappings) => {
                    if (error) {
                        console.log("Error fetching mappings:", error);
                        return callback(error);
                    }

                    if (!mappings.length) {
                        console.log("No mappings found!");
                        return callback(new Error("No mappings found"));
                    }

                    let tableQueries = {};
                    let emailTable = mappings[0].TABLE_NAME;
                    let emailField = "EMAIL_ID";
                    let eventIdField = "EVENT_NAME";
                    let venueIdField = "VENUE_NAME";
                    let ShowDateField = "SHOW_DATE";
                    let ShowTimeField = "SHOW_TIME";
                    let UserIdField = "USER_ID";
                    let OrganizerIdField = "ORGANIZER_ID";

                    for (let { TABLE_COLUMN, TABLE_NAME } of mappings) {
                        if (!tableQueries[TABLE_NAME]) tableQueries[TABLE_NAME] = [];
                        tableQueries[TABLE_NAME].push(TABLE_COLUMN);
                    }

                    if (!emailTable || !emailField) {
                        console.log("Email table or field not found!");
                        return callback(new Error("Email table or field not found"));
                    }

                    let values = {};
                    let queriesExecuted = 0;
                    let totalQueries = Object.keys(tableQueries).length;
                    let recipientEmail = "";
                    let EVENT_NAME = '';
                    let VENUE_NAME = '';
                    let SHOW_DATE = null;
                    let SHOW_TIME = null;
                    let USER_ID = 0;
                    let ORGANIZER_ID = 0;

                    for (let table in tableQueries) {
                        this.executeQueryData(
                            `SELECT ${tableQueries[table].join(", ")} FROM ${table} WHERE ID = ?`,
                            [referenceId],
                            supportKey,
                            (error, data) => {
                                if (error) {
                                    console.log("Error fetching data from table:", error);
                                    return callback(error);
                                }

                                if (data.length) {
                                    Object.assign(values, data[0]);
                                    if (table === emailTable && data[0][emailField]) {
                                        recipientEmail = data[0][emailField];
                                    }
                                    if (data[0][eventIdField]) EVENT_NAME = data[0][eventIdField];
                                    if (data[0][venueIdField]) VENUE_NAME = data[0][venueIdField];
                                    if (data[0][ShowDateField]) SHOW_DATE = data[0][ShowDateField];
                                    if (data[0][ShowTimeField]) SHOW_TIME = data[0][ShowTimeField];
                                    if (data[0][UserIdField]) USER_ID = data[0][UserIdField];
                                    if (data[0][OrganizerIdField]) ORGANIZER_ID = data[0][OrganizerIdField];
                                }

                                queriesExecuted++;
                                if (queriesExecuted === totalQueries) {
                                    let bodyMapping = {};
                                    BODY_VALUES.forEach((key, index) => {
                                        bodyMapping[index + 1] = key;
                                    });

                                    Object.keys(bodyMapping).forEach((num) => {
                                        let regex = new RegExp(`{{\\s*${num}\\s*}}`, 'g');
                                        BODY = BODY.replace(regex, `{{ ${bodyMapping[num]} }}`);
                                    });

                                    if (templateID == 1) {
                                        if (values.USER_ID) {
                                            values.USER_ID = encryptValue(JSON.stringify(values.USER_ID));
                                        }
                                        if (values.URL_BOOKING_CODE) {
                                            values.URL_BOOKING_CODE = encryptValue(values.URL_BOOKING_CODE);
                                        }
                                    }

                                    Object.keys(values).forEach((key) => {
                                        let regex = new RegExp(`{{\\s*${key}\\s*}}`, 'gi');
                                        BODY = BODY.replace(regex, values[key] || "");
                                    });

                                    if (!recipientEmail) {
                                        console.log("Recipient email not found!");
                                        return callback(new Error("Recipient email not found"));
                                    }

                                    const recipientArray = recipientEmail.split(',');
                                    let sendCount = 0;
                                    let errors = [];

                                    recipientArray.forEach(email => {
                                        const trimmedEmail = email.trim();

                                        this.sendMailAWSWithCallback(
                                            trimmedEmail,
                                            template[0].SUBJECT,
                                            BODY,
                                            template[0].ID,
                                            EVENT_NAME,
                                            VENUE_NAME,
                                            SHOW_DATE,
                                            SHOW_TIME,
                                            USER_ID,
                                            ORGANIZER_ID,
                                            (error, result) => {
                                                sendCount++;
                                                if (error) {
                                                    console.log(`Failed to send email to ${trimmedEmail}:`, error);
                                                    errors.push(error);
                                                } else {
                                                    console.log(`Email sent successfully to: ${trimmedEmail}`);
                                                }

                                                if (sendCount === recipientArray.length) {
                                                    if (errors.length) {
                                                        return callback(errors);
                                                    }
                                                    return callback(null, "Emails sent successfully");
                                                }
                                            }
                                        );
                                    });
                                }
                            }
                        );
                    }
                }
            );
        }
    );
};

exports.sendDynamicEmail = (templateID, referenceId, supportKey) => {

    this.executeQueryData(`SELECT TEMPLATE_NAME, TEMPLATE_CATEGORY_ID,ID, SUBJECT, BODY, BODY_VALUES, ATTACHMENTS FROM email_template_master  WHERE TEMPLATE_CATEGORY_ID = ?`, [templateID], supportKey, (error, template) => {
        if (error) {
            console.error("Error fetching template:", error);
            return;
        }
        if (!template.length) {
            console.error("Template not found!");
            return;
        }

        let { TEMPLATE_CATEGORY_ID, BODY, BODY_VALUES, ID } = template[0];
        BODY_VALUES = JSON.parse(template[0].BODY_VALUES);

        this.executeQueryData(`SELECT TABLE_COLUMN, TABLE_NAME FROM placeholder_master WHERE TEMPLATE_CATEGORY_ID = ?`, [TEMPLATE_CATEGORY_ID], supportKey, (error, mappings) => {
            if (error) {
                console.log("Error fetching mappings:", error);
                return;
            }

            if (!mappings.length) {
                console.log("No mappings found!");
                return;
            }

            let tableQueries = {};
            let emailTable = mappings[0].TABLE_NAME;
            let emailField = "EMAIL_ID";
            let eventIdField = "EVENT_NAME";
            let venueIdField = "VENUE_NAME";
            let ShowDateField = "SHOW_DATE";
            let ShowTimeField = "SHOW_TIME";
            let UserIdField = "USER_ID";
            let OrganizerIdField = "ORGANIZER_ID";

            for (let { TABLE_COLUMN, TABLE_NAME } of mappings) {
                if (!tableQueries[TABLE_NAME]) tableQueries[TABLE_NAME] = [];
                tableQueries[TABLE_NAME].push(TABLE_COLUMN);
            }

            if (!emailTable || !emailField) {
                console.log("Email table or field not found!");
                return;
            }

            let values = {};
            let queriesExecuted = 0;
            let totalQueries = Object.keys(tableQueries).length;
            let recipientEmail = "";
            let EVENT_NAME = '';
            let VENUE_NAME = '';
            let SHOW_DATE = null;
            let SHOW_TIME = null;
            let USER_ID = 0
            let ORGANIZER_ID = 0
            for (let table in tableQueries) {
                this.executeQueryData(`SELECT ${tableQueries[table].join(", ")} FROM ${table} WHERE ID = ?`, [referenceId], supportKey, (error, data) => {
                    if (error) {
                        console.log("Error fetching data from table:", error);
                        return;
                    }
                    console.log("data", data)
                    if (data.length) {
                        Object.assign(values, data[0]);
                        if (table === emailTable && data[0][emailField]) {
                            recipientEmail = data[0][emailField];
                        }
                        if (data[0][eventIdField]) {
                            EVENT_NAME = data[0][eventIdField]
                        }
                        if (data[0][venueIdField]) {
                            VENUE_NAME = data[0][venueIdField]
                        }
                        if (data[0][ShowDateField]) {
                            SHOW_DATE = data[0][ShowDateField]
                        }
                        if (data[0][ShowTimeField]) {
                            SHOW_TIME = data[0][ShowTimeField]
                        }
                        if (data[0][UserIdField]) {
                            USER_ID = data[0][UserIdField]
                        }

                        if (data[0][OrganizerIdField]) {
                            ORGANIZER_ID = data[0][OrganizerIdField]
                        }
                    }

                    queriesExecuted++;
                    if (queriesExecuted === totalQueries) {
                        let bodyMapping = {};
                        BODY_VALUES.forEach((key, index) => {
                            bodyMapping[index + 1] = key;
                        });

                        Object.keys(bodyMapping).forEach((num) => {
                            let regex = new RegExp(`{{\\s*${num}\\s*}}`, 'g');
                            BODY = BODY.replace(regex, `{{ ${bodyMapping[num]} }}`);
                        });

                        if (templateID == 1) {
                            if (values.USER_ID) {
                                values.USER_ID = encryptValue(JSON.stringify(values.USER_ID));
                            }
                            if (values.URL_BOOKING_CODE) {
                                values.URL_BOOKING_CODE = encryptValue(values.URL_BOOKING_CODE);
                                console.log("values.URL_BOOKING_CODE", values.URL_BOOKING_CODE)

                            }
                        }

                        if (templateID == 9) {
                            if (values.USER_ID) {
                                values.USER_ID = encryptValue(JSON.stringify(values.USER_ID));
                            }
                            if (values.PLAN_ID) {
                                values.PLAN_ID = encryptValue(values.PLAN_ID);
                            }
                        }

                        Object.keys(values).forEach((key) => {
                            let regex = new RegExp(`{{\\s*${key}\\s*}}`, 'gi');
                            BODY = BODY.replace(regex, values[key] || "");
                        });


                        if (!recipientEmail) {
                            console.log("Recipient email not found!");
                            return;
                        }
                        const recipientArray = recipientEmail.split(',');
                        recipientArray.forEach(email => {
                            const trimmedEmail = email.trim();



                            this.sendMailAWS(trimmedEmail, template[0].SUBJECT, BODY, template[0].TEMPLATE_CATEGORY_ID, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID, template[0].TEMPLATE_NAME, (error, result) => {
                                if (error) {
                                    console.log(`Failed to send email to ${trimmedEmail}:`, error);
                                } else {
                                    console.log(`Email sent successfully to: ${trimmedEmail}`);
                                }
                            })
                        });
                    }
                });
            }
        });
    });
};

exports.sendWASMS = (MOBILE_NO, BODY, CONTENTSID, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, callback) => {
    try {
        var executeQueryData = this.executeQueryData
        var message = 'success'
        var TEMPLATE_NAME = templates[CONTENTSID] || "ID not found";
        var STATUS = message.status == 'failed' ? 'F' : 'S'

        executeQueryData("INSERT INTO whatsapp_messages_history (SENT_TO, CONTENTSID, BODY, RESPONSE_DATA, STATUS, CLIENT_ID,EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID,TEMPLATE_NAME) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", [MOBILE_NO, CONTENTSID, BODY, JSON.stringify(message), STATUS, 1, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, TEMPLATE_NAME], 'supportKey', (error, resultEmp) => {
            if (error) {
                console.log(error);
                callback(error);

            }
            else {
                console.log("scuss")
                callback(null);

            }
        });
        // client.messages.create({
        //     from: twilioPhoneNo,
        //     to: `whatsapp:+91${MOBILE_NO}`,
        //     contentSid: CONTENTSID,
        //     contentVariables: BODY
        // })

        //     .then(message => {
        //         const logData = {
        //             sid: message.sid,
        //             to: message.to,
        //             from: message.from,
        //             body: message.body,
        //             status: message.status,
        //             dateCreated: message.dateCreated,
        //             dateSent: message.dateSent,
        //             uri: message.uri
        //         };
        //         console.log(`Message sent!`, logData);
        //         var TEMPLATE_NAME = templates[CONTENTSID] || "ID not found";
        //         var STATUS=message.status=='failed'?'F':'S'

        //         executeQueryData("INSERT INTO whatsapp_messages_history (SENT_TO, CONTENTSID, BODY, RESPONSE_DATA, STATUS, CLIENT_ID,EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID,TEMPLATE_NAME) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", [MOBILE_NO, CONTENTSID, BODY, JSON.stringify(message), STATUS, 1, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, TEMPLATE_NAME], 'supportKey', (error, resultEmp) => {
        //             if (error) {
        //                 console.log(error);
        //                 callback(error);

        //             }
        //             else {
        //                 console.log("scuss")
        //                 callback(null);

        //             }
        //         });

        //     })
        //     .catch(error => {
        //         console.error('Error s`ending WhatsApp message:', error);
        //         callback(error);
        //     });
    } catch (error) {
        console.log(error);
        callback(error);
    }
}

exports.sendMailAWS = (to, subject, body, templateID, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID, TEMPLATE_NAME,callback) => {
    aws.config.update({
        accessKeyId: awsKeyId,
        secretAccessKey: awsKey,
        region: region

    });
    const ses = new aws.SES();
    const data='data'
    var executeQueryData = this.executeQueryData
    executeQueryData("INSERT INTO email_transactiona_history (SENT_TO, PARAMS, TEMPLATE_ID, SUBJECT, BODY, ATTACHMENTS, RESPONSE_DATA, STATUS, CLIENT_ID,EVENT_NAME,VENUE_NAME,SHOW_DATE,SHOW_TIME,USER_ID,ORGANIZER_ID,TEMPLATE_NAME) VALUES (?, ?, ?, ?, ?, ?, ?, ?,?,?,?,?,?,?,?,?)", [to, '', templateID, subject, body, '', JSON.stringify(data), 'S', 1, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID,TEMPLATE_NAME], 'supportKey', (error, resultEmp) => {
        if (error) {
            console.log(error);
        }
        else {
            console.log("scuss")
        }
    });
    // var params = {
    //     Destination: {
    //         ToAddresses: [
    //             to
    //         ]
    //     },
    //     Message: {
    //         Body: {
    //             Html: {
    //                 Charset: "UTF-8",
    //                 Data: body
    //             },

    //         },
    //         Subject: {
    //             Charset: "UTF-8",
    //             Data: subject
    //         }
    //     },

    //     Source: `"${from}" <${USER}>`,
    // };

    // ses.sendEmail(params, function (err, data) {
    //     if (err) {
    //         console.log("err", err)
    //         executeQueryData("INSERT INTO email_transactiona_history (SENT_TO, PARAMS, TEMPLATE_ID, SUBJECT, BODY, ATTACHMENTS, RESPONSE_DATA, STATUS, CLIENT_ID,EVENT_NAME,VENUE_NAME,SHOW_DATE,SHOW_TIME,USER_ID,ORGANIZER_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?,?,?,?,?,?,?,?)", [to, '', templateID, subject, body, '', JSON.stringify(data), 'F', 1, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID], 'supportKey', (error, resultEmp) => {
    //             if (error) {
    //                 console.log(error);
    //             }
    //             else {
    //                 console.log("scuss")
    //             }
    //         });
    //     }
    //     else {
    //         console.log(data);
    //         executeQueryData("INSERT INTO email_transactiona_history (SENT_TO, PARAMS, TEMPLATE_ID, SUBJECT, BODY, ATTACHMENTS, RESPONSE_DATA, STATUS, CLIENT_ID,EVENT_NAME,VENUE_NAME,SHOW_DATE,SHOW_TIME,USER_ID,ORGANIZER_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?,?,?,?,?,?,?,?)", [to, '', templateID, subject, body, '', JSON.stringify(data), 'S', 1, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, ORGANIZER_ID], 'supportKey', (error, resultEmp) => {
    //             if (error) {
    //                 console.log(error);
    //             }
    //             else {
    //                 console.log("scuss")
    //             }
    //         });
    //     }
    // });
}