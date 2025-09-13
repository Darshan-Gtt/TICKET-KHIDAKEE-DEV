const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const jwt = require('jsonwebtoken');
const applicationkey = process.env.APPLICATION_KEY;
const md5 = require('md5');
const mongoose = require('mongoose');
const async = require('async')
const eventScheduleDetails = require('../../models/eventScheduleDetails')
const event = require('../../models/event')
const venue = require('../../models/venue')

var userMaster = "user_master";
var viewUserMaster = "view_" + userMaster;

function reqData(req) {
    var data = {
        ROLE_ID: req.body.ROLE_ID ? req.body.ROLE_ID : 0,
        NAME: req.body.NAME,
        EMAIL_ID: req.body.EMAIL_ID,
        MOBILE_NUMBER: req.body.MOBILE_NUMBER,
        IS_ACTIVE: req.body.IS_ACTIVE ? '1' : '0',
        PASSWORD: req.body.PASSWORD,
        CLIENT_ID: req.body.CLIENT_ID,
        FIREBASE_REG_TOKEN: req.body.FIREBASE_REG_TOKEN,
        ADDRESS: req.body.ADDRESS,
        ORGANISER_ID: req.body.ORGANISER_ID,
        FULL_ACCESS: req.body.FULL_ACCESS ? '1' : '0',
        IS_ADMIN_CHECKIN: req.body.IS_ADMIN_CHECKIN,
    }
    return data;
}

exports.validate = function () {
    return [
        body('NAME', ' parameter missing').exists(),
        body('EMAIL_ID', ' parameter missing').exists(),
        body('MOBILE_NUMBER', ' parameter missing').exists(),
        body('PASSWORD', ' parameter missing').exists(),
        body('ID').optional()
    ]
}

exports.get = (req, res) => {

    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = req.body.sortKey ? req.body.sortKey : 'ID';
    let sortValue = req.body.sortValue ? req.body.sortValue : 'DESC';
    let filter = req.body.filter ? req.body.filter : '';
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);

    let criteria = '';

    if (pageIndex === '' && pageSize === '')
        criteria = filter + " order by " + sortKey + " " + sortValue;
    else
        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;

    let countCriteria = filter;
    var deviceid = req.headers['deviceid'];
    var supportKey = req.headers['supportkey']; //Supportkey ;
    try {
        if (IS_FILTER_WRONG == "0") {
            mm.executeQuery('select count(*) as cnt from ' + viewUserMaster + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                    res.send({
                        "code": 400,
                        "message": "Failed to get users count...",
                    });
                } else {
                    mm.executeQuery('select * from ' + viewUserMaster + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                            res.send({
                                "code": 400,
                                "message": "Failed to get user information..."
                            });
                        } else {
                            res.send({
                                "code": 200,
                                "message": "success",
                                "count": results1[0].cnt,
                                "data": results
                            });
                        }
                    });
                }
            });
        }
        else {
            res.send({
                code: 400,
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
        console.log(error);
    }
}

function generateToken(userId, res, resultsUser) {

    try {

        var data = {
            "USER_ID": userId,
            "USER_DATA": resultsUser
        }

        jwt.sign({ data }, process.env.SECRET, (error, token) => {
            if (error) {
                console.log("token error", error);
            }
            else {
                res.send({
                    "code": 200,
                    "message": "Logged in successfully...",
                    "data": [{
                        "token": token,
                        "UserData": resultsUser
                    }]
                });
            }
        });
    } catch (error) {
        console.log(error);
    }
}

exports.getForms = (req, res) => {
    try {
        var ROLE_ID = req.body.ROLE_ID;
        var supportKey = req.headers['supportkey'];

        if (ROLE_ID) {

            var query = `SET SESSION group_concat_max_len = 4294967290;SELECT replace(REPLACE(( CONCAT('[',GROUP_CONCAT(JSON_OBJECT('level',1,'title',m.FORM_NAME,'icon',m.ICON,'link',m.LINK,'SEQ_NO',m.SEQ_NO,'children',( IFNULL((SELECT replace(REPLACE(( CONCAT('[',GROUP_CONCAT(JSON_OBJECT('level',2,'title',FORM_NAME,'icon',ICON,'link',link,'SEQ_NO',SEQ_NO)),']')),'"[','['),']"',']') FROM view_role_details WHERE PARENT_ID = m.FORM_ID AND ROLE_ID = m.ROLE_ID  and IS_ALLOWED=1 AND SHOW_IN_MENU = 1 order by SEQ_NO ASC),'[]') )
            )),']')),'"[','['),']"',']') AS data FROM view_role_details m WHERE PARENT_ID = 0 AND ROLE_ID = ${ROLE_ID} AND IS_ALLOWED = 1 AND SHOW_IN_MENU = 1 order by SEQ_NO ASC`

            mm.executeQuery(query, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to get Record..."
                    });
                }
                else {

                    if (results.length > 0) {
                        var json = results[1][0].data
                        if (json) {
                            json = json.replace(/\\/g, '');
                            json = JSON.parse(json);
                        }
                        res.send({
                            "code": 200,
                            "message": "SUCCESS",
                            "data": json
                        });
                    }
                    else {
                        res.send({
                            "code": 400,
                            "message": "No Data...",
                        });
                    }
                }
            });
        }
        else {
            res.send({
                "code": 400,
                "message": "Parameter missing - ROLE_ID... "
            });
            return
        }
    } catch (error) {
        console.log(error);
    }
}

exports.updateold = (req, res) => {
    const errors = validationResult(req);

    var data = reqData(req);
    var deviceid = req.headers['deviceid'];
    var supportKey = req.headers['supportkey']; //Supportkey ;
    var roleData = req.body.ROLE_DATA;
    var theatreData = req.body.THEATRE_ID;
    var connection = mm.openConnection()
    data.PASSWORD = md5(data.PASSWORD);

    var criteria = {
        ID: req.body.ID,
    };

    var systemDate = mm.getSystemDate();
    var setData = "";
    var recordData = [];

    Object.keys(data).forEach(key => {
        data[key] ? setData += `${key}= ? , ` : true;
        data[key] ? recordData.push(data[key]) : true;
    });

    if (!errors.isEmpty()) {
        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    } else {
        try {
            mm.executeDML(`UPDATE ` + userMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, connection, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                    console.log(error);
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to update user information."
                    });
                } else {

                    if (data.ROLE_ID === 3) {
                        mm.executeDML(`delete from user_role_mapping where USER_ID = ?`, [criteria.ID], supportKey, connection, (error, resultDelete) => {
                            if (error) {
                                console.log(error);
                                mm.rollbackConnection(connection);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save user information..."
                                });
                            }
                            else {
                                var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,CLIENT_ID) VALUES ?`
                                var recordData = []

                                for (let index = 0; index < roleData.length; index++) {
                                    const roles = roleData[index];
                                    var rec = [criteria.ID, roles, data.CLIENT_ID];
                                    recordData.push(rec);
                                }
                                mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                    if (error) {
                                        console.log(error)
                                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                        mm.rollbackConnection(connection);
                                        res.send({
                                            "code": 400,
                                            "message": "Failed to save user information..."
                                        });
                                    }
                                    else {
                                        var recordData1 = []
                                        for (let index = 0; index < theatreData.length; index++) {
                                            const theatreId = theatreData[index];
                                            var rec2 = [criteria.ID, theatreId, data.CLIENT_ID];
                                            recordData1.push(rec2)
                                        }
                                        mm.executeDML(`DELETE FROM user_theatre_mapping where USER_ID = ${criteria.ID};INSERT INTO user_theatre_mapping (USER_ID,THEATRE_ID,CLIENT_ID) VALUES ?`, [recordData1], supportKey, connection, (error, resultRole) => {
                                            if (error) {
                                                console.log(error)
                                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                mm.rollbackConnection(connection);
                                                res.send({
                                                    "code": 400,
                                                    "message": "Failed to save user information..."
                                                });
                                            }
                                            else {
                                                mm.commitConnection(connection);
                                                res.send({
                                                    "code": 200,
                                                    "message": "User information saved successfully...",
                                                });
                                            }
                                        })
                                    }
                                });
                            }
                        })
                    } else {
                        if (roleData && roleData.length > 0) {
                            mm.executeDML(`delete from user_role_mapping where USER_ID = ?`, [criteria.ID], supportKey, connection, (error, resultDelete) => {
                                if (error) {
                                    console.log(error);
                                    mm.rollbackConnection(connection);
                                    res.send({
                                        "code": 400,
                                        "message": "Failed to save user information..."
                                    });
                                }
                                else {
                                    var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,COLLEGE_ID,COLLEGE_CONTACT_ID,CLIENT_ID) VALUES ?`
                                    var recordData = []

                                    for (let index = 0; index < roleData.length; index++) {
                                        const roles = roleData[index];

                                        var rec = [criteria.ID, roles, 0, 0, data.CLIENT_ID];
                                        recordData.push(rec);
                                    }

                                    mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                        if (error) {
                                            console.log(error)
                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                            mm.rollbackConnection(connection);
                                            res.send({
                                                "code": 400,
                                                "message": "Failed to save user information..."
                                            });
                                        }
                                        else {
                                            mm.commitConnection(connection);
                                            res.send({
                                                "code": 200,
                                                "message": "User information updated successfully...",
                                            });
                                        }
                                    });
                                }
                            })
                        }
                        else {
                            mm.commitConnection(connection);
                            res.send({
                                "code": 200,
                                "message": "User information updated successfully...",
                            });
                        }
                    }
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
            console.log(error);
        }
    }
}

exports.changePassword = (req, res) => {
    try {
        const userId = req.body.ID;
        let oldPassword = req.body.OLD_PASSWORD;
        oldPassword = md5(oldPassword);
        let newPassword = req.body.NEW_PASSWORD;
        newPassword = md5(newPassword);
        const supportKey = req.headers['supportkey'];
        var connection = mm.openConnection()

        if (!userId || !oldPassword || !newPassword) {
            return res.send({
                code: 400,
                message: "Missing required fields: ID, old_password, new_password"
            });
        }

        const checkQuery = `SELECT * FROM view_user_master WHERE ID = ? AND PASSWORD = ? AND IS_ACTIVE = 1`;

        mm.executeQueryData(checkQuery, [userId, oldPassword], supportKey, (err, result) => {
            if (err) {
                console.log(err);
                return res.send({
                    code: 500,
                    message: "Database error while verifying password."
                });
            }

            if (result.length === 0) {
                return res.send({
                    code: 401,
                    message: "Incorrect old password."
                });
            }

            const updateQuery = `UPDATE ${userMaster} SET PASSWORD = ? WHERE ID = ?`;

            mm.executeDML(updateQuery, [newPassword, userId], supportKey, connection, (err, updateResult) => {
                if (err) {
                    console.log(err);
                    return res.send({
                        code: 500,
                        message: "Failed to update password."
                    });
                } else {
                    mm.commitConnection(connection);
                    return res.send({
                        code: 200,
                        message: "Password changed successfully."
                    });
                }
            });
        });

    } catch (error) {
        console.log(error);
        return res.send({
            code: 500,
            message: "Internal server error."
        });
    }
}

exports.sendOTP = (req, res) => {

    var VALUE = req.body.VALUE
    var TYPE = req.body.TYPE;
    var systemDate = mm.getSystemDate()
    var supportKey = req.headers['supportkey'];
    const selectColumn = TYPE === 'M' ? 'MOBILE_NUMBER' : 'EMAIL_ID';


    try {

        mm.executeQueryData('select * from user_master where ' + selectColumn + ' =?', VALUE, supportKey, (error, results) => {
            if (error || results.length == 0) {
                console.log(error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey);
                res.send({
                    "code": 400,
                    "message": "Failed to get user information..."
                });
            } else {
                // });


                // var OTP = Math.floor(100000 + Math.random() * 900000);
                var OTP = "123456";
                if (TYPE == 'M') {
                    var QUERY = 'INSERT INTO  user_attempt_details (MOBILE_NO,IS_MOBILE_VERIFIED,IS_REGISTERED,TYPE,MOBILE_OTP,REGISTRATION_FOR) VALUES (?, ?, ?, ?, ?, ?)'
                    var data = [VALUE, 0, 0, '', OTP, 'Forgate Password']
                }
                else {
                    var QUERY = 'INSERT INTO  user_attempt_details (EMAIL_ID,IS_EMAIL_VERIFIED,IS_REGISTERED,TYPE,EMAIL_OTP,REGISTRATION_FOR) VALUES (?, ?, ?, ?, ?, ?)'
                    var data = [VALUE, 0, 0, '', OTP, 'Forgate Password']
                }
                mm.executeQueryData(QUERY, data, supportKey, (error, resultsOtp1) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        res.send({
                            "code": 400,
                            "message": "Failed to save user attempt information..."
                        });
                    }
                    else {
                        var template = 'Forgate Password';
                        sendOtp(TYPE, VALUE, "OTP Verify", body, OTP, '', template, supportKey, (err, result) => {
                            if (err) {
                                console.log(err);
                                res.send({
                                    "code": 400,
                                    message: "Failed to send OTP",
                                });
                            } else {
                                let responseId = TYPE === 'M' ? resultsOtp1.insertId : resultsOtp1.insertId;
                                res.send({
                                    "code": 200,
                                    "responseId": responseId,
                                    "userId": results[0].ID,
                                    "userName": results[0].NAME,
                                    "message": "Otp successfully sent..."
                                });
                            }
                        });
                    }
                });
            }
        });
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
            "code": 500,
            "message": "Something went wrong."
        });
    }
}

function sendOtp(TYPE, TYPE_VALUE, subject, body, OTP, USER_NAME, template, supportKey, callback) {
    var systemDate = mm.getSystemDate();
    var subject = "Your OTP for Ticket Khidakee Forgate Password"
    var otpText1

    if (TYPE == "M") {
        otpText1 = `${OTP} is your registration OTP. Please do not share this OTP with anyone. - Team UVTECH `;
    } else {
        otpText1 = `  <p style="text-align: justify; font-size: 16px;"><strong>Dear Student,</strong></p>

        <p style="text-align: justify; font-size: 14px;">
          Thank you for showing interest in <b>Hackathon 2025</b> presented by <b>GTT Data Solutions Ltd.</b></p>
         <p> To complete your registration process, please use the One-Time Password (OTP) provided below:</p>
        
        <p><b>Your 6-digit OTP: ${OTP}</b></p>
        
        <p>Please enter this OTP in the verification section of the registration form.</p>
        <p>If you did not initiate this registration, kindly ignore this email.</p>
        <p>We’re thrilled to have you as part of this exciting coding journey.</p>
        
        <p>Get ready to <b> Code | Compete | Conquer!</b></p>

        <p style="text-align: justify; font-size: 14px;"><strong>Best Regards,<br>GTT Data Solutions Ltd. </strong> <br>  +91 98909 41239 <br> hackathon@gttdata.ai<br>  https://hackathon.gttdata.ai </p>`;
    }
    // <p style="text-align: justify; font-size: 14px;"><strong>Best Regards,<br>GTT Data Solutions Ltd. </strong> <br> 📞 +91 98909 41239 <br>📧 hackathon@gttdata.ai<br> 🌐 https://hackathon.gttdata.ai </p>`;
    var otpSendStatus = "S";
    let otpText = otpText1;
    mm.executeQueryData(`INSERT INTO user_otp_details(TYPE, TYPE_VALUE, OTP, OTP_MESSAGE, REQUESTED_DATETIME, CLIENT_ID, STATUS, IS_VERIFIED, OTP_TYPE) values(?,?,?,?,?,?,?,?,?)`, [TYPE, TYPE_VALUE, OTP, otpText, systemDate, 1, 'P', '0', 'L'], supportKey, (error, insertOtpDetails) => {
        if (error) {
            callback(error);
        }
        else {

            sendSMSEmail(TYPE, TYPE_VALUE, subject, otpText, template, (error, results) => {
                if (error) {
                    callback(error);
                }
                else {
                    const VID = insertOtpDetails.insertId;
                    callback(null, VID);
                }
            });
        }
    });
}

function sendSMSEmail(type, to, subject, body, template, callback) {
    if (type == "M") {

        // mm.sendSMS(to, body, template, (error, result) => {
        //     if (error) {
        //         console.log(error);
        //         callback(null, result);
        //     } else {
        //         callback(null, result);
        //     }
        // });
        callback(null, { "message": "Sent" });
    } else if (type == "E") {
        let data = {
            USER_ID: '',
            TYPE: 'text',
            ATTACHMENT: '',
        }
        // mm.sendEmail(to, subject, body, template, "", (error, results) => {
        //     if (error) {
        //         console.log(error);
        //         callback(null, results);
        //     } else {
        //         callback(null, results);
        //     }
        // });
        callback(null, { "message": "Sent" });
    }
};

exports.verifyOTP = (req, res) => {

    const VALUE = req.body.VALUE;
    const OTP = req.body.OTP;
    const TYPE = req.body.TYPE; // 'M' for Mobile, 'E' for Email
    const ID = req.body.ID;


    const systemDate = mm.getSystemDate();
    const supportKey = req.headers['supportkey'];
    const label = TYPE === 'M' ? 'Mobile Number' : 'Email';

    try {
        const connection = mm.openConnection();
        mm.executeDML('SELECT OTP, ID FROM user_otp_details WHERE TYPE = ? AND TYPE_VALUE = ? ORDER BY ID DESC LIMIT 1', [TYPE, VALUE], supportKey, connection, (error, results2) => {
            if (error) {
                console.log(error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                mm.rollbackConnection(connection);
                return res.send({
                    code: 400,
                    message: "Failed to verify OTP."
                });
            } else {
                if (results2.length > 0) {
                    if (results2[0].OTP == OTP) {
                        mm.commitConnection(connection);
                        return res.send({
                            code: 200,
                            message: `OTP Verification Sucessfull`
                        });


                    } else {
                        mm.commitConnection(connection);
                        return res.send({
                            code: 404,
                            message: `Invalid OTP for ${label}.`
                        });
                    }
                } else {
                    mm.commitConnection(connection);
                    return res.send({
                        code: 404,
                        message: `The OTP you entered is invalid or the ${label} has been changed. Please request a new OTP and try again.`
                    });
                }
            }
        });
    }

    catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        return res.send({
            code: 500,
            message: "Internal Server Error"
        });
    }
};

exports.forgetChangePassword = (req, res) => {
    try {
        const userId = req.body.ID;
        let newPassword = req.body.NEW_PASSWORD;
        newPassword = md5(newPassword);
        const supportKey = req.headers['supportkey'];
        var connection = mm.openConnection()

        if (!userId || !newPassword) {

            return res.send({
                code: 400,
                message: "Missing required fields: ID, new_password"
            });
        }

        const checkQuery = `SELECT * FROM view_user_master WHERE ID = ? AND IS_ACTIVE = 1`;

        mm.executeQueryData(checkQuery, [userId], supportKey, (err, result) => {
            if (err) {
                console.log(err);
                return res.send({
                    code: 500,
                    message: "Database error while verifying password."
                });
            }

            if (result.length === 0) {
                return res.send({
                    code: 401,
                    message: "Invalid User Id"
                });
            }

            const updateQuery = `UPDATE ${userMaster} SET PASSWORD = ? WHERE ID = ?`;

            mm.executeDML(updateQuery, [newPassword, userId], supportKey, connection, (err, updateResult) => {
                if (err) {
                    console.log(err);
                    return res.send({
                        code: 500,
                        message: "Failed to update password."
                    });
                } else {
                    mm.commitConnection(connection);
                    return res.send({
                        code: 200,
                        message: "Password changed successfully."
                    });
                }
            });
        });

    } catch (error) {
        console.log(error);
        return res.send({
            code: 500,
            message: "Internal server error."
        });
    }
}

exports.loginold = (req, res) => {
    try {

        var username = req.body.username;
        var password = req.body.password;
        password = md5(password);
        var supportKey = req.headers['supportkey'];

        if ((!username || username == '' || username == undefined || !password || password == '' || password == undefined)) {
            res.send({
                "code": 400,
                "message": "username or password parameter missing...",
            });
        }
        else {
            mm.executeQueryData(`SELECT * FROM view_user_master  WHERE  (MOBILE_NUMBER = ? or EMAIL_ID = ?) and PASSWORD = ? and IS_ACTIVE = ?`, [username, username, password, 1], supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to get record...",
                    });
                }
                else {
                    if (results1.length > 0) {

                        var userDetails = [{
                            USER_ID: results1[0].ID,
                            CLIENT_ID: results1[0].CLIENT_ID,
                            ROLE_ID: results1[0].ROLE_ID,
                            NAME: results1[0].NAME,
                            EMAIL_ID: results1[0].EMAIL_ID,

                        }]
                        generateToken(results1[0].ID, res, userDetails);
                    }
                    else {
                        res.send({
                            "code": 404,
                            "message": "Incorrect username or password..."
                        });
                    }
                }
            });
        }
    } catch (error) {
        console.log(error);
    }
}

exports.createold = (req, res) => {
    var data = reqData(req);
    const errors = validationResult(req);
    var deviceid = req.headers['deviceid'];
    var supportKey = req.headers['supportkey']; //Supportkey ;
    var roleData = req.body.ROLE_DATA;
    var theatreData = req.body.THEATRE_ID;
    if (data.ROLE_ID == 11) {
        data.PASSWORD = md5("12345678");
    }
    else {
        data.PASSWORD = md5(data.PASSWORD);

    }

    var connection = mm.openConnection()
    if (!errors.isEmpty()) {
        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    } else {
        try {
            mm.executeDML('INSERT INTO ' + userMaster + ' SET ?', data, supportKey, connection, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to save user information..."
                    });
                } else {
                    if (data.ROLE_ID === 3) {
                        var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,CLIENT_ID) VALUES ?`
                        var recordData = []
                        for (let index = 0; index < roleData.length; index++) {
                            const roles = roleData[index];
                            var rec = [results.insertId, roles, data.CLIENT_ID];
                            recordData.push(rec)
                        }
                        mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                            if (error) {
                                console.log(error)
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                mm.rollbackConnection(connection);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save user information..."
                                });
                            }
                            else {
                                var recordData1 = []
                                for (let index = 0; index < theatreData.length; index++) {
                                    const theatreId = theatreData[index];
                                    var rec2 = [results.insertId, theatreId, data.CLIENT_ID];
                                    recordData1.push(rec2)
                                }
                                mm.executeDML("DELETE FROM user_theatre_mapping where THEATRE_ID IN (?) and USER_ID = ?;INSERT INTO user_theatre_mapping (USER_ID,THEATRE_ID,CLIENT_ID) VALUES ?", [theatreData, results.insertId, recordData1], supportKey, connection, (error, resultRole) => {
                                    if (error) {
                                        console.log(error)
                                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                        mm.rollbackConnection(connection);
                                        res.send({
                                            "code": 400,
                                            "message": "Failed to save user information..."
                                        });
                                    }
                                    else {

                                        mm.commitConnection(connection);
                                        res.send({
                                            "code": 200,
                                            "message": "User information saved successfully...",
                                        });
                                    }
                                })
                            }
                        });
                    } else {
                        if (roleData && roleData.length > 0) {
                            var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,CLIENT_ID) VALUES ?`
                            var recordData = []
                            for (let index = 0; index < roleData.length; index++) {
                                const roles = roleData[index];
                                var rec = [results.insertId, roles, data.CLIENT_ID];
                                recordData.push(rec)
                            }
                            mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                if (error) {
                                    console.log(error)
                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                    mm.rollbackConnection(connection);
                                    res.send({
                                        "code": 400,
                                        "message": "Failed to save user information..."
                                    });
                                }
                                else {
                                    if (data.ROLE_ID == 11) {
                                        mm.sendDynamicEmail(7, results.insertId, supportKey)
                                    }
                                    mm.commitConnection(connection);
                                    res.send({
                                        "code": 200,
                                        "message": "User information saved successfully...",
                                    });
                                }
                            });
                        }
                        else {
                            if (data.ROLE_ID == 11) {
                                mm.sendDynamicEmail(7, results.insertId, supportKey)
                            }
                            mm.commitConnection(connection);
                            res.send({
                                "code": 200,
                                "message": "User information saved successfully...",
                            });
                        }
                    }
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
            console.log(error)
        }
    }
}

exports.resendEmail01 = (req, res) => {
    var USER_ID = req.body.USER_ID;
    var EMAIL_ID = req.body.EMAIL_ID;
    var REMARK = req.body.REMARK;
    var supportKey = req.headers['supportkey']; //Supportkey ;

    try {
        mm.executeQueryData(`SELECT * FROM  user_master where EMAIL_ID=? AND ID<>?`, [EMAIL_ID, USER_ID], supportKey, (error, resultRole) => {
            if (error) {
                console.log(error)
                res.send({
                    "code": 400,
                    "message": "Failed to save user information..."
                });
            }
            else {
                if (resultRole.length > 0) {
                    res.send({
                        "code": 301,
                        "message": "Mail already exist",
                    });
                }
                else {
                    mm.executeQueryData(`update  user_master set EMAIL_ID=?, REMARK=? WHERE  ID=?`, [EMAIL_ID,REMARK, USER_ID], supportKey, (error, resultRole) => {
                        if (error) {
                            console.log(error)
                            res.send({
                                "code": 400,
                                "message": "Failed to save user information..."
                            });
                        }
                        else {
                            mm.sendDynamicEmail(7, USER_ID, supportKey)
                            res.send({
                                "code": 200,
                                "message": "Mail send succesfully",
                            });
                        }
                    });
                }

            }
        });
    } catch (error) {
        console.log(error)
        res.send({
            "code": 500,
            "message": "Something went wrong",
        });
    }

}

exports.getUnmappedScheduledEventsold = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            USER_ID,
            CATEGORY_ID

        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        // Prepare exclusion filter from subscription_scope_mapping
        mm.executeQueryData(
            "SELECT EVENT_SCHEDULE_ID FROM user_event_mapping WHERE USER_ID = ? ",
            [USER_ID],
            "123456789",
            async (err, result) => {
                if (err) {
                    console.error("Error fetching ENTITY_ID:", err);
                    return res.status(500).json({
                        code: 500,
                        message: "Something went wrong while fetching ENTITY_ID.",
                        error: err.message
                    });
                }

                const excludedIds = result.map(item => item.EVENT_SCHEDULE_ID);
                const baseMatchFilter = excludedIds.length > 0
                    ? {
                        EVENT_DETAILS_ID: {
                            $nin: excludedIds.map(id => new mongoose.Types.ObjectId(id))
                        }
                    }
                    : {};
                const pipeline = [
                    { $match: baseMatchFilter },

                    {
                        $lookup: {
                            from: 'eventscheduledetails',
                            localField: 'EVENT_DETAILS_ID',
                            foreignField: '_id',
                            as: 'eventDetails'
                        }
                    },
                    { $unwind: "$eventDetails" },

                    {
                        $lookup: {
                            from: 'eventmasters',
                            localField: 'eventDetails.EVENT_ID',
                            foreignField: '_id',
                            as: 'eventMaster'
                        }
                    },
                    { $unwind: "$eventMaster" },

                    {
                        $lookup: {
                            from: 'venuemasters',
                            let: { venueIdStr: '$eventDetails.VENUE_ID' },
                            pipeline: [
                                {
                                    $match: {
                                        $expr: {
                                            $eq: [
                                                { $toString: '$_id' },
                                                '$$venueIdStr'
                                            ]
                                        }
                                    }
                                }
                            ],
                            as: 'venueMaster'
                        }
                    },
                    { $unwind: { path: "$venueMaster", preserveNullAndEmptyArrays: true } },

                    {
                        $project: {
                            _id: 1,
                            EVENT_DETAILS_ID: 1,
                            EVENT_ID: "$eventDetails.EVENT_ID",
                            EVENT_NAME: "$eventMaster.EVENT_NAME",
                            EVENT_IMAGE: "$eventMaster.EVENT_IMAGE",
                            CATEGORY_ID: "$eventMaster.CATEGORY_ID",
                            CATEGORY_NAME: "$eventMaster.CATEGORY_NAME",
                            VENUE_ID: "$eventDetails.VENUE_ID",
                            VENUE_NAME: "$venueMaster.VENUE_NAME",
                            VENUE_CITY: "$eventDetails.VENUE_CITY",
                            SHOW_DATE: "$eventDetails.SHOW_DATE",
                            SHOW_TIME: "$eventDetails.SHOW_TIME"
                        }
                    },
                    ...(CATEGORY_ID
                        ? [{
                            $match: {
                                CATEGORY_ID: CATEGORY_ID
                            }
                        }]
                        : []),
                    // ✅ Search applied after projecting search fields
                    ...(searchValue && searchFields.length > 0
                        ? [{
                            $match: {
                                $or: searchFields.map(field => ({
                                    [field]: { $regex: searchValue, $options: "i" }
                                }))
                            }
                        }]
                        : []
                    ),

                    { $sort: { [sortKey]: sortOrder } },
                    { $skip: skip },
                    { $limit: parseInt(pageSize) }
                ];

                // Clone pipeline to compute count without pagination
                const countPipeline = pipeline.filter(stage =>
                    !('$skip' in stage) && !('$limit' in stage) && !('$sort' in stage)
                );

                const [data, countData] = await Promise.all([
                    eventTicketBooking.aggregate(pipeline),
                    eventTicketBooking.aggregate(countPipeline)
                ]);

                res.status(200).json({
                    code: 200,
                    message: "Success",
                    count: countData.length,
                    data: data
                });
            }
        );
    } catch (error) {
        console.error("Error in getScheduledEvents:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong",
            error: error.message
        });
    }
};

exports.mapEvents = (req, res) => {
    const USER_ID = req.body.USER_ID;
    var systemDate = mm.getSystemDate();
    var data = req.body.data;
    var CLIENT_ID = req.body.CLIENT_ID;
    var supportKey = req.headers['supportkey'];
    if (!USER_ID || !data || !CLIENT_ID) {
        return res.status(400).json({
            code: 400,
            message: "parameter missing."
        });
    }
    try {
        const connection = mm.openConnection()
        async.eachSeries(data, function iteratorOverElems(roleDetailsItem, inner_callback) {
            mm.executeDML(`select * from user_event_mapping where USER_ID=? and EVENT_SCHEDULE_ID=?`, [USER_ID, roleDetailsItem.EVENT_SCHEDULE_ID], supportKey, connection, (error, resultsIsDataPresent) => {
                if (error) {
                    console.log(error);
                    inner_callback(error);
                } else {
                    if (resultsIsDataPresent.length > 0) {
                        mm.executeDML(`update user_event_mapping set CREATED_MODIFIED_DATE = ?, STATUS = ? where  ID = ?`, [systemDate, roleDetailsItem.STATUS, resultsIsDataPresent[0].ID], supportKey, connection, (error, resultsUpdate) => {
                            if (error) {
                                console.log("error", error);
                                inner_callback(error);
                            } else {
                                inner_callback(null);
                            }
                        });
                    } else {
                        mm.executeDML('INSERT INTO user_event_mapping (USER_ID,EVENT_ID,CREATED_ON,STATUS,CLIENT_ID,EVENT_NAME,CATEGORY_ID,EVENT_SCHEDULE_ID,CATEGORY_NAME,SHOW_DATE, SHOW_TIME,VENUE_ID,VENUE_NAME) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', [USER_ID, roleDetailsItem.EVENT_ID, systemDate, roleDetailsItem.STATUS, CLIENT_ID, roleDetailsItem.EVENT_NAME, roleDetailsItem.CATEGORY_ID, roleDetailsItem.EVENT_SCHEDULE_ID, roleDetailsItem.CATEGORY_NAME, roleDetailsItem.SHOW_DATE, roleDetailsItem.SHOW_TIME, roleDetailsItem.VENUE_ID, roleDetailsItem.VENUE_NAME], supportKey, connection, (error, resultsInsert) => {
                            if (error) {
                                console.log("error", error);
                                inner_callback(error);
                            } else {
                                inner_callback(null)
                            }
                        });
                    }
                }
            });
        }, function subCb(error) {
            if (error) {
                mm.rollbackConnection(connection);
                res.send({
                    "code": 400,
                    "message": "Failed to Insert user event mapping information..."
                });
            } else {
                mm.commitConnection(connection);
                res.send({
                    "code": 200,
                    "message": "user event mapping information saved successfuly"
                });
            }
        });
    } catch (error) {
        console.log(error)
        res.send({
            "code": 500,
            "message": "Something went wrong."
        });
    }
}

exports.unMapEvents12 = (req, res) => {
    const USER_ID = req.body.USER_ID;
    const data = req.body.data;
    const supportKey = req.headers['supportkey'];
    const systemDate = mm.getSystemDate();

    try {
        const connection = mm.openConnection()
        async.eachSeries(data, function iteratorOverElems(roleDetailsItem, inner_callback) {
            mm.executeDML(`select * from user_event_mapping where USER_ID=? and EVENT_SCHEDULE_ID=?`, [USER_ID, roleDetailsItem.EVENT_SCHEDULE_ID], supportKey, connection, (error, resultsIsDataPresent) => {
                if (error) {
                    console.log(error);
                    inner_callback(error);
                } else {
                    if (resultsIsDataPresent.length > 0) {
                        mm.executeDML(`update user_event_mapping set CREATED_MODIFIED_DATE = ?, STATUS = ? where  ID = ?`, [systemDate, roleDetailsItem.STATUS, resultsIsDataPresent[0].ID], supportKey, connection, (error, resultsUpdate) => {
                            if (error) {
                                console.log("error", error);
                                inner_callback(error);
                            } else {
                                inner_callback(null);
                            }
                        });
                    } else {
                        inner_callback(null);
                    }
                }
            });
        }, function subCb(error) {
            if (error) {
                mm.rollbackConnection(connection);
                res.send({
                    "code": 400,
                    "message": "Failed to Insert user event mapping information..."
                });
            } else {
                mm.commitConnection(connection);
                res.send({
                    "code": 200,
                    "message": "user event mapping information saved successfuly"
                });
            }
        });
    } catch (error) {
        console.log(error)
        res.send({
            "code": 500,
            "message": "Something went wrong."
        });
    }
}

exports.getMappedScheduledEventsOld = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            USER_ID,
            filter = {},
            statusfilter = ""
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        mm.executeQueryData(
            "SELECT EVENT_SCHEDULE_ID, STATUS FROM user_event_mapping WHERE USER_ID = ?" + statusfilter,
            [USER_ID],
            "123456789",
            async (err, result) => {
                if (err) {
                    return res.status(500).json({
                        code: 500,
                        message: "Error fetching USER mappings.",
                        error: err.message
                    });
                }

                const includedIds = result.map(item => item.EVENT_SCHEDULE_ID);
                const statusMap = {};
                result.forEach(item => {
                    statusMap[item.EVENT_SCHEDULE_ID] = item.STATUS;
                });

                if (!includedIds.length) {
                    return res.status(200).json({
                        code: 200,
                        message: "No events found for this user.",
                        count: 0,
                        data: []
                    });
                }

                const baseMatch = {
                    EVENT_DETAILS_ID: {
                        $in: includedIds.map(id => new mongoose.Types.ObjectId(id))
                    }
                };

                const pipeline = [
                    { $match: baseMatch },

                    {
                        $lookup: {
                            from: "eventscheduledetails",
                            localField: "EVENT_DETAILS_ID",
                            foreignField: "_id",
                            as: "eventDetails"
                        }
                    },
                    { $unwind: "$eventDetails" },

                    {
                        $lookup: {
                            from: "eventmasters",
                            localField: "eventDetails.EVENT_ID",
                            foreignField: "_id",
                            as: "eventMaster"
                        }
                    },
                    { $unwind: "$eventMaster" },

                    {
                        $lookup: {
                            from: "venuemasters",
                            let: { venueIdStr: "$eventDetails.VENUE_ID" },
                            pipeline: [
                                {
                                    $match: {
                                        $expr: {
                                            $eq: [{ $toString: "$_id" }, "$$venueIdStr"]
                                        }
                                    }
                                }
                            ],
                            as: "venueMaster"
                        }
                    },
                    { $unwind: { path: "$venueMaster", preserveNullAndEmptyArrays: true } },
                    {
                        $lookup: {
                            from: "eventticketbookings",
                            let: { scheduleId: "$EVENT_DETAILS_ID" },
                            pipeline: [
                                {
                                    $match: {
                                        $expr: {
                                            $eq: ["$EVENT_DETAILS_ID", "$$scheduleId"]
                                        }
                                    }
                                },
                                {
                                    $group: {
                                        _id: "$EVENT_DETAILS_ID",
                                        BOOKED_SEATS: { $sum: "$SEATS" },
                                        TOTAL_SEATS: { $first: "$TOTAL_SEATS" } // assumes all entries have same total
                                    }
                                }
                            ],
                            as: "ticketStats"
                        }
                    },
                   { $unwind: { path: "$ticketStats", preserveNullAndEmptyArrays: true } },

                    // Dynamic filter before projection (filter applies on eventDetails fields)
                    {
                        $match: {
                            ...(filter.EVENT_ID
                                ? {
                                    "eventDetails.EVENT_ID": {
                                        $in: Array.isArray(filter.EVENT_ID)
                                            ? filter.EVENT_ID.map(id => new mongoose.Types.ObjectId(id))
                                            : [new mongoose.Types.ObjectId(filter.EVENT_ID)]
                                    }
                                }
                                : {}),
                            ...(filter.CATEGORY_ID
                                ? {
                                    "eventMaster.CATEGORY_ID": {
                                        $in: Array.isArray(filter.CATEGORY_ID)
                                            ? filter.CATEGORY_ID.map(id => id.toString())
                                            : [filter.CATEGORY_ID.toString()]
                                    }
                                }
                                : {}),
                            ...(filter.VENUE_ID
                                ? {
                                    "eventDetails.VENUE_ID": {
                                        $in: Array.isArray(filter.VENUE_ID)
                                            ? filter.VENUE_ID.map(id => id.toString())
                                            : [filter.VENUE_ID.toString()]
                                    }
                                }
                                : {}),
                            ...(filter.SHOW_DATE?.START_DATE && filter.SHOW_DATE?.END_DATE
                                ? {
                                    "eventDetails.SHOW_DATE": {
                                        $gte: filter.SHOW_DATE.START_DATE,
                                        $lte: filter.SHOW_DATE.END_DATE
                                    }
                                }
                                : {}),
                            ...(filter.SHOW_TIME
                                ? {
                                    "eventDetails.SHOW_TIME": filter.SHOW_TIME
                                }
                                : {})
                        }
                    },

                    {
                        $project: {
                            _id: 1,
                            EVENT_DETAILS_ID: 1,
                            EVENT_ID: "$eventDetails.EVENT_ID",
                            EVENT_NAME: "$eventMaster.EVENT_NAME",
                            EVENT_IMAGE: "$eventMaster.EVENT_IMAGE",
                            CATEGORY_ID: "$eventMaster.CATEGORY_ID",
                            CATEGORY_NAME: "$eventMaster.CATEGORY_NAME",
                            VENUE_ID: "$eventDetails.VENUE_ID",
                            VENUE_NAME: "$venueMaster.VENUE_NAME",
                            VENUE_CITY: "$eventDetails.VENUE_CITY",
                            SHOW_DATE: "$eventDetails.SHOW_DATE",
                            SHOW_TIME: "$eventDetails.SHOW_TIME",
                            BOOKED_SEATS: "$ticketStats.BOOKED_SEATS",
                            TOTAL_SEATS: "$ticketStats.TOTAL_SEATS"
                        }
                    },

                    ...(searchValue && searchFields.length
                        ? [
                            {
                                $match: {
                                    $or: searchFields.map(field => ({
                                        [field]: { $regex: searchValue, $options: "i" }
                                    }))
                                }
                            }
                        ]
                        : []),

                    { $sort: { [sortKey]: sortOrder } },
                    { $skip: skip },
                    { $limit: parseInt(pageSize) }
                ];

                const countPipeline = pipeline.filter(
                    stage => !("$skip" in stage) && !("$limit" in stage) && !("$sort" in stage)
                );

                const [data, countData] = await Promise.all([
                    eventTicketBooking.aggregate(pipeline),
                    eventTicketBooking.aggregate(countPipeline)
                ]);

                const enrichedData = data.map(event => {
                    const status = statusMap[event.EVENT_DETAILS_ID?.toString()] || 0;
                    return {
                        ...event,
                        STATUS: status
                    };
                });

                res.status(200).json({
                    code: 200,
                    message: "Success",
                    count: countData.length,
                    data: enrichedData
                });
            }
        );
    } catch (error) {
        console.error("Error in getMappedScheduledEvents:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong",
            error: error.message
        });
    }
};

exports.update67 = (req, res) => {
    const errors = validationResult(req);

    var data = reqData(req);
    var deviceid = req.headers['deviceid'];
    var supportKey = req.headers['supportkey']; //Supportkey ;
    var roleData = req.body.ROLE_DATA;
    var theatreData = req.body.THEATRE_ID;
    var connection = mm.openConnection()
    data.PASSWORD = md5(data.PASSWORD);

    var criteria = {
        ID: req.body.ID,
    };

    var systemDate = mm.getSystemDate();
    var setData = "";
    var recordData = [];

    Object.keys(data).forEach(key => {
        data[key] ? setData += `${key}= ? , ` : true;
        data[key] ? recordData.push(data[key]) : true;
    });

    if (!errors.isEmpty()) {
        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    } else {
        try {
            mm.executeDML(`select * from user_master where ID<>? and EMAIL_ID=?`, [criteria.ID, data.EMAIL_ID], supportKey, connection, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                    console.log(error);
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to update user information."
                    });
                } else {
                    if (results.length > 0) {
                        res.send({
                            "code": 301,
                            "message": "Email already exist"
                        });
                    }
                    else {
                        mm.executeDML(`UPDATE ` + userMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, connection, (error, results) => {
                            if (error) {
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                console.log(error);
                                mm.rollbackConnection(connection);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to update user information."
                                });
                            } else {

                                if (data.ROLE_ID === 3) {
                                    mm.executeDML(`delete from user_role_mapping where USER_ID = ?`, [criteria.ID], supportKey, connection, (error, resultDelete) => {
                                        if (error) {
                                            console.log(error);
                                            mm.rollbackConnection(connection);
                                            res.send({
                                                "code": 400,
                                                "message": "Failed to save user information..."
                                            });
                                        }
                                        else {
                                            var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,CLIENT_ID) VALUES ?`
                                            var recordData = []

                                            for (let index = 0; index < roleData.length; index++) {
                                                const roles = roleData[index];
                                                var rec = [criteria.ID, roles, data.CLIENT_ID];
                                                recordData.push(rec);
                                            }
                                            mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                                if (error) {
                                                    console.log(error)
                                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                    mm.rollbackConnection(connection);
                                                    res.send({
                                                        "code": 400,
                                                        "message": "Failed to save user information..."
                                                    });
                                                }
                                                else {
                                                    var recordData1 = []
                                                    for (let index = 0; index < theatreData.length; index++) {
                                                        const theatreId = theatreData[index];
                                                        var rec2 = [criteria.ID, theatreId, data.CLIENT_ID];
                                                        recordData1.push(rec2)
                                                    }
                                                    mm.executeDML(`DELETE FROM user_theatre_mapping where USER_ID = ${criteria.ID};INSERT INTO user_theatre_mapping (USER_ID,THEATRE_ID,CLIENT_ID) VALUES ?`, [recordData1], supportKey, connection, (error, resultRole) => {
                                                        if (error) {
                                                            console.log(error)
                                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                            mm.rollbackConnection(connection);
                                                            res.send({
                                                                "code": 400,
                                                                "message": "Failed to save user information..."
                                                            });
                                                        }
                                                        else {
                                                            mm.commitConnection(connection);
                                                            res.send({
                                                                "code": 200,
                                                                "message": "User information saved successfully...",
                                                            });
                                                        }
                                                    })
                                                }
                                            });
                                        }
                                    })
                                } else {
                                    if (roleData && roleData.length > 0) {
                                        mm.executeDML(`delete from user_role_mapping where USER_ID = ?`, [criteria.ID], supportKey, connection, (error, resultDelete) => {
                                            if (error) {
                                                console.log(error);
                                                mm.rollbackConnection(connection);
                                                res.send({
                                                    "code": 400,
                                                    "message": "Failed to save user information..."
                                                });
                                            }
                                            else {
                                                var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,COLLEGE_ID,COLLEGE_CONTACT_ID,CLIENT_ID) VALUES ?`
                                                var recordData = []

                                                for (let index = 0; index < roleData.length; index++) {
                                                    const roles = roleData[index];

                                                    var rec = [criteria.ID, roles, 0, 0, data.CLIENT_ID];
                                                    recordData.push(rec);
                                                }

                                                mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                                    if (error) {
                                                        console.log(error)
                                                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                        mm.rollbackConnection(connection);
                                                        res.send({
                                                            "code": 400,
                                                            "message": "Failed to save user information..."
                                                        });
                                                    }
                                                    else {
                                                        mm.commitConnection(connection);
                                                        res.send({
                                                            "code": 200,
                                                            "message": "User information updated successfully...",
                                                        });
                                                    }
                                                });
                                            }
                                        })
                                    }
                                    else {
                                        mm.commitConnection(connection);
                                        res.send({
                                            "code": 200,
                                            "message": "User information updated successfully...",
                                        });
                                    }
                                }
                            }
                        });
                    }
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
            console.log(error);
        }
    }
}

exports.login = (req, res) => {
    try {

        var username = req.body.username;
        var password = req.body.password;
        password = md5(password);
        var supportKey = req.headers['supportkey'];

        if ((!username || username == '' || username == undefined || !password || password == '' || password == undefined)) {
            res.send({
                "code": 400,
                "message": "username or password parameter missing...",
            });
        }
        else {
            mm.executeQueryData(`SELECT * FROM view_user_master  WHERE  (MOBILE_NUMBER = ? or EMAIL_ID = ?) and PASSWORD = ? and IS_ACTIVE = ?`, [username, username, password, 1], supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to get record...",
                    });
                }
                else {
                    if (results1.length > 0) {

                        var userDetails = [{
                            USER_ID: results1[0].ID,
                            CLIENT_ID: results1[0].CLIENT_ID,
                            ROLE_ID: results1[0].ROLE_ID,
                            NAME: results1[0].NAME,
                            EMAIL_ID: results1[0].EMAIL_ID,
                            ORGANISER_ID: results1[0].ORGANISER_ID,

                        }]
                        generateToken(results1[0].ID, res, userDetails);
                    }
                    else {
                        res.send({
                            "code": 404,
                            "message": "Incorrect username or password..."
                        });
                    }
                }
            });
        }
    } catch (error) {
        console.log(error);
    }
}

exports.create01 = (req, res) => {
    var data = reqData(req);
    const errors = validationResult(req);
    var deviceid = req.headers['deviceid'];
    var supportKey = req.headers['supportkey'];
    var roleData = req.body.ROLE_DATA;
    var theatreData = req.body.THEATRE_ID;
    if (data.ROLE_ID == 11) {
        data.PASSWORD = md5("12345678");
    }
    else {
        data.PASSWORD = md5(data.PASSWORD);

    }

    var connection = mm.openConnection()
    if (!errors.isEmpty()) {
        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    } else {
        try {
            mm.executeDML('select * from user_master where EMAIL_ID=?', data.EMAIL_ID, supportKey, connection, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to save user information..."
                    });
                } else {
                    if (results.length > 0) {
                        mm.commitConnection(connection);
                        res.send({
                            "code": 301,
                            "message": "Email already exist",
                        });
                    }
                    else {
                        mm.executeDML('INSERT INTO ' + userMaster + ' SET ?', data, supportKey, connection, (error, results) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                mm.rollbackConnection(connection);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save user information..."
                                });
                            } else {
                                if (data.ROLE_ID === 3) {
                                    var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,CLIENT_ID) VALUES ?`
                                    var recordData = []
                                    for (let index = 0; index < roleData.length; index++) {
                                        const roles = roleData[index];
                                        var rec = [results.insertId, roles, data.CLIENT_ID];
                                        recordData.push(rec)
                                    }
                                    mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                        if (error) {
                                            console.log(error)
                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                            mm.rollbackConnection(connection);
                                            res.send({
                                                "code": 400,
                                                "message": "Failed to save user information..."
                                            });
                                        }
                                        else {
                                            var recordData1 = []
                                            for (let index = 0; index < theatreData.length; index++) {
                                                const theatreId = theatreData[index];
                                                var rec2 = [results.insertId, theatreId, data.CLIENT_ID];
                                                recordData1.push(rec2)
                                            }
                                            mm.executeDML("DELETE FROM user_theatre_mapping where THEATRE_ID IN (?) and USER_ID = ?;INSERT INTO user_theatre_mapping (USER_ID,THEATRE_ID,CLIENT_ID) VALUES ?", [theatreData, results.insertId, recordData1], supportKey, connection, (error, resultRole) => {
                                                if (error) {
                                                    console.log(error)
                                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                    mm.rollbackConnection(connection);
                                                    res.send({
                                                        "code": 400,
                                                        "message": "Failed to save user information..."
                                                    });
                                                }
                                                else {

                                                    mm.commitConnection(connection);
                                                    res.send({
                                                        "code": 200,
                                                        "message": "User information saved successfully...",
                                                    });
                                                }
                                            })
                                        }
                                    });
                                } else {
                                    if (roleData && roleData.length > 0) {
                                        var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,CLIENT_ID) VALUES ?`
                                        var recordData = []
                                        for (let index = 0; index < roleData.length; index++) {
                                            const roles = roleData[index];
                                            var rec = [results.insertId, roles, data.CLIENT_ID];
                                            recordData.push(rec)
                                        }
                                        mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                            if (error) {
                                                console.log(error)
                                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                mm.rollbackConnection(connection);
                                                res.send({
                                                    "code": 400,
                                                    "message": "Failed to save user information..."
                                                });
                                            }
                                            else {
                                                if (data.ROLE_ID == 11) {
                                                    mm.sendDynamicEmail(7, results.insertId, supportKey)
                                                }
                                                mm.commitConnection(connection);
                                                res.send({
                                                    "code": 200,
                                                    "message": "User information saved successfully...",
                                                });
                                            }
                                        });
                                    }
                                    else {
                                        if (data.ROLE_ID == 11) {
                                            mm.sendDynamicEmail(7, results.insertId, supportKey)
                                        }
                                        mm.commitConnection(connection);
                                        res.send({
                                            "code": 200,
                                            "message": "User information saved successfully...",
                                        });
                                    }
                                }
                            }
                        });
                    }
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
            console.log(error)
        }
    }
}

exports.getUnmappedScheduledEvents21 = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            USER_ID,
            ORGANISER_ID,
            CATEGORY_ID
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        mm.executeQueryData(
            "SELECT EVENT_SCHEDULE_ID FROM user_event_mapping WHERE USER_ID = ?",
            [USER_ID],
            "123456789",
            async (err, result) => {
                if (err) {
                    console.error("Error fetching EVENT_SCHEDULE_ID:", err);
                    return res.status(500).json({
                        code: 500,
                        message: "Something went wrong while fetching EVENT_SCHEDULE_ID.",
                        error: err.message
                    });
                }

                const excludedIds = result.map(item => item.EVENT_SCHEDULE_ID);
                const baseMatchFilter = excludedIds.length > 0
                    ? {
                        EVENT_DETAILS_ID: {
                            $nin: excludedIds.map(id => new mongoose.Types.ObjectId(id))
                        }
                    }
                    : {};

                const basePipeline = [
                    { $match: baseMatchFilter },

                    {
                        $lookup: {
                            from: 'eventscheduledetails',
                            localField: 'EVENT_DETAILS_ID',
                            foreignField: '_id',
                            as: 'eventDetails'
                        }
                    },
                    { $unwind: "$eventDetails" },

                    {
                        $lookup: {
                            from: 'eventmasters',
                            localField: 'eventDetails.EVENT_ID',
                            foreignField: '_id',
                            as: 'eventMaster'
                        }
                    },
                    { $unwind: "$eventMaster" },

                    ...(ORGANISER_ID
                        ? [{
                            $match: {
                                "eventMaster.ORGANISER_ID": ORGANISER_ID
                            }
                        }]
                        : []),

                    {
                        $lookup: {
                            from: 'venuemasters',
                            let: { venueIdStr: '$eventDetails.VENUE_ID' },
                            pipeline: [
                                {
                                    $match: {
                                        $expr: {
                                            $eq: [
                                                { $toString: '$_id' },
                                                '$$venueIdStr'
                                            ]
                                        }
                                    }
                                }
                            ],
                            as: 'venueMaster'
                        }
                    },
                    { $unwind: { path: "$venueMaster", preserveNullAndEmptyArrays: true } },

                    {
                        $project: {
                            _id: 1,
                            EVENT_DETAILS_ID: 1,
                            EVENT_ID: "$eventDetails.EVENT_ID",
                            EVENT_NAME: "$eventMaster.EVENT_NAME",
                            EVENT_IMAGE: "$eventMaster.EVENT_IMAGE",
                            CATEGORY_ID: "$eventMaster.CATEGORY_ID",
                            CATEGORY_NAME: "$eventMaster.CATEGORY_NAME",
                            VENUE_ID: "$eventDetails.VENUE_ID",
                            VENUE_NAME: "$venueMaster.VENUE_NAME",
                            VENUE_CITY: "$eventDetails.VENUE_CITY",
                            SHOW_DATE: "$eventDetails.SHOW_DATE",
                            SHOW_TIME: "$eventDetails.SHOW_TIME"
                        }
                    },

                    ...(CATEGORY_ID
                        ? [{
                            $match: {
                                CATEGORY_ID: CATEGORY_ID
                            }
                        }]
                        : []),

                    ...(searchValue && searchFields.length > 0
                        ? [{
                            $match: {
                                $or: searchFields.map(field => ({
                                    [field]: { $regex: searchValue, $options: "i" }
                                }))
                            }
                        }]
                        : []),
                ];

                const paginationStages = [
                    { $sort: { [sortKey]: sortOrder } },
                    { $skip: skip },
                    { $limit: parseInt(pageSize) }
                ];

                const pipeline = [...basePipeline, ...paginationStages];
                const countPipeline = [...basePipeline];

                const [data, countData] = await Promise.all([
                    eventTicketBooking.aggregate(pipeline),
                    eventTicketBooking.aggregate(countPipeline)
                ]);

                res.status(200).json({
                    code: 200,
                    message: "Success",
                    count: countData.length,
                    data: data
                });
            }
        );
    } catch (error) {
        console.error("Error in getUnmappedScheduledEvents:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong",
            error: error.message
        });
    }
};

exports.update = (req, res) => {
    const errors = validationResult(req);

    var data = reqData(req);
    var deviceid = req.headers['deviceid'];
    var supportKey = req.headers['supportkey']; //Supportkey ;
    var roleData = req.body.ROLE_DATA;
    var theatreData = req.body.THEATRE_ID;
    var connection = mm.openConnection()
    // data.PASSWORD = md5(data.PASSWORD);

    var criteria = {
        ID: req.body.ID,
    };

    var systemDate = mm.getSystemDate();
    var setData = "";
    var recordData = [];

    Object.keys(data).forEach(key => {
        data[key] ? setData += `${key}= ? , ` : true;
        data[key] ? recordData.push(data[key]) : true;
    });

    if (!errors.isEmpty()) {
        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    } else {
        try {
            mm.executeDML(`select * from user_master where ID<>? and EMAIL_ID=?`, [criteria.ID, data.EMAIL_ID], supportKey, connection, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                    console.log(error);
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to update user information."
                    });
                } else {
                    if (results.length > 0) {
                        res.send({
                            "code": 301,
                            "message": "Email already exist"
                        });
                    }
                    else {
                        mm.executeDML(`select * from user_master where id=?`, criteria.ID, supportKey, connection, (error, results) => {
                            if (error) {
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                console.log(error);
                                mm.rollbackConnection(connection);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to update user information."
                                });
                            } else {
                                if(results[0].PASSWORD!=data.PASSWORD){
                                    setData += `PASSWORD= ? , `
                                    recordData.push(md5(data.PASSWORD))
                                }
                                

                                mm.executeDML(`UPDATE ` + userMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, connection, (error, results) => {
                                    if (error) {
                                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                        console.log(error);
                                        mm.rollbackConnection(connection);
                                        res.send({
                                            "code": 400,
                                            "message": "Failed to update user information."
                                        });
                                    } else {

                                        if (data.ROLE_ID === 3) {
                                            mm.executeDML(`delete from user_role_mapping where USER_ID = ?`, [criteria.ID], supportKey, connection, (error, resultDelete) => {
                                                if (error) {
                                                    console.log(error);
                                                    mm.rollbackConnection(connection);
                                                    res.send({
                                                        "code": 400,
                                                        "message": "Failed to save user information..."
                                                    });
                                                }
                                                else {
                                                    var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,CLIENT_ID) VALUES ?`
                                                    var recordData = []

                                                    for (let index = 0; index < roleData.length; index++) {
                                                        const roles = roleData[index];
                                                        var rec = [criteria.ID, roles, data.CLIENT_ID];
                                                        recordData.push(rec);
                                                    }
                                                    mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                                        if (error) {
                                                            console.log(error)
                                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                            mm.rollbackConnection(connection);
                                                            res.send({
                                                                "code": 400,
                                                                "message": "Failed to save user information..."
                                                            });
                                                        }
                                                        else {
                                                            var recordData1 = []
                                                            for (let index = 0; index < theatreData.length; index++) {
                                                                const theatreId = theatreData[index];
                                                                var rec2 = [criteria.ID, theatreId, data.CLIENT_ID];
                                                                recordData1.push(rec2)
                                                            }
                                                            mm.executeDML(`DELETE FROM user_theatre_mapping where USER_ID = ${criteria.ID};INSERT INTO user_theatre_mapping (USER_ID,THEATRE_ID,CLIENT_ID) VALUES ?`, [recordData1], supportKey, connection, (error, resultRole) => {
                                                                if (error) {
                                                                    console.log(error)
                                                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                                    mm.rollbackConnection(connection);
                                                                    res.send({
                                                                        "code": 400,
                                                                        "message": "Failed to save user information..."
                                                                    });
                                                                }
                                                                else {
                                                                    mm.commitConnection(connection);
                                                                    res.send({
                                                                        "code": 200,
                                                                        "message": "User information saved successfully...",
                                                                    });
                                                                }
                                                            })
                                                        }
                                                    });
                                                }
                                            })
                                        } else {
                                            if (roleData && roleData.length > 0) {
                                                mm.executeDML(`delete from user_role_mapping where USER_ID = ?`, [criteria.ID], supportKey, connection, (error, resultDelete) => {
                                                    if (error) {
                                                        console.log(error);
                                                        mm.rollbackConnection(connection);
                                                        res.send({
                                                            "code": 400,
                                                            "message": "Failed to save user information..."
                                                        });
                                                    }
                                                    else {
                                                        var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,COLLEGE_ID,COLLEGE_CONTACT_ID,CLIENT_ID) VALUES ?`
                                                        var recordData = []

                                                        for (let index = 0; index < roleData.length; index++) {
                                                            const roles = roleData[index];

                                                            var rec = [criteria.ID, roles, 0, 0, data.CLIENT_ID];
                                                            recordData.push(rec);
                                                        }

                                                        mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                                            if (error) {
                                                                console.log(error)
                                                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                                mm.rollbackConnection(connection);
                                                                res.send({
                                                                    "code": 400,
                                                                    "message": "Failed to save user information..."
                                                                });
                                                            }
                                                            else {
                                                                mm.commitConnection(connection);
                                                                res.send({
                                                                    "code": 200,
                                                                    "message": "User information updated successfully...",
                                                                });
                                                            }
                                                        });
                                                    }
                                                })
                                            }
                                            else {
                                                mm.commitConnection(connection);
                                                res.send({
                                                    "code": 200,
                                                    "message": "User information updated successfully...",
                                                });
                                            }
                                        }
                                    }
                                });
                            }
                        });
                    }
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
            console.log(error);
        }
    }
}

exports.getUnmappedScheduledEventsOld = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            USER_ID,
            ORGANISER_ID,
            CATEGORY_ID
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? "DESC" : "ASC";
        const start = (pageIndex - 1) * pageSize;

        const supportKey = req.headers['supportkey'];

        mm.executeQueryData(
            "SELECT EVENT_SCHEDULE_ID FROM user_event_mapping WHERE USER_ID = ?",
            [USER_ID],
            supportKey,
            async (err, mappedRows) => {
                if (err) {
                    return res.status(500).json({
                        code: 500,
                        message: "Error fetching mapped events",
                        error: err.message
                    });
                }

                const mappedIds = mappedRows.map(row => row.EVENT_SCHEDULE_ID);

                let query = `SELECT * FROM event_ticket_booking WHERE 1`;

                if (mappedIds.length > 0) {
                    query += ` AND EVENT_DETAILS_ID NOT IN (${mappedIds.map(id => `'${id}'`).join(",")})`;
                }

                query += ` ORDER BY ${sortKey} ${sortOrder}`;

                mm.executeQueryData(query, [], supportKey, async (err, bookingRows) => {
                    if (err) {
                        return res.status(500).json({
                            code: 500,
                            message: "Error fetching ticket bookings",
                            error: err.message
                        });
                    }

                    const eventDetailsIds = bookingRows.map(row => row.EVENT_DETAILS_ID);
                    const uniqueEventDetailsIds = [...new Set(eventDetailsIds.map(id => new mongoose.Types.ObjectId(id)))];

                    // Step 3: Fetch eventDetails from Mongo
                    const eventDetailsDocs = await eventScheduleDetails.find({
                        _id: { $in: uniqueEventDetailsIds }
                    });

                    const eventDetailsMap = {};
                    for (const detail of eventDetailsDocs) {
                        eventDetailsMap[detail._id.toString()] = detail;
                    }

                    const eventIds = eventDetailsDocs.map(ed => ed.EVENT_ID);
                    const eventMasterDocs = await event.find({
                        _id: { $in: [...new Set(eventIds)] }
                    });

                    const eventMasterMap = {};
                    for (const master of eventMasterDocs) {
                        eventMasterMap[master._id.toString()] = master;
                    }

                    const venueIds = eventDetailsDocs.map(ed => ed.VENUE_ID);
                    const venueDocs = await venue.find({
                        _id: { $in: [...new Set(venueIds)] }
                    });

                    const venueMap = {};
                    for (const venue of venueDocs) {
                        venueMap[venue._id.toString()] = venue;
                    }

                    // Step 4: Compose final enriched response
                    let finalData = bookingRows.map(row => {
                        const eventDetail = eventDetailsMap[row.EVENT_DETAILS_ID];
                        const eventMaster = eventDetail ? eventMasterMap[eventDetail.EVENT_ID] : null;
                        const venue = eventDetail ? venueMap[eventDetail.VENUE_ID] : null;

                        return {
                            _id: row.ID,
                            EVENT_DETAILS_ID: row.EVENT_DETAILS_ID,
                            EVENT_ID: eventDetail?.EVENT_ID || null,
                            EVENT_NAME: eventMaster?.EVENT_NAME || null,
                            EVENT_IMAGE: eventMaster?.EVENT_IMAGE || null,
                            CATEGORY_ID: eventMaster?.CATEGORY_ID || null,
                            CATEGORY_NAME: eventMaster?.CATEGORY_NAME || null,
                            ORGANISER_ID: eventMaster?.ORGANISER_ID || null,
                            VENUE_ID: eventDetail?.VENUE_ID || null,
                            VENUE_NAME: venue?.VENUE_NAME || null,
                            VENUE_CITY: eventDetail?.VENUE_CITY || null,
                            SHOW_DATE: eventDetail?.SHOW_DATE || null,
                            SHOW_TIME: eventDetail?.SHOW_TIME || null
                        };
                    });

                    if (CATEGORY_ID) {
                        finalData = finalData.filter(item => item.CATEGORY_ID === CATEGORY_ID);
                    }

                    if (ORGANISER_ID) {
                        finalData = finalData.filter(item => item.ORGANISER_ID === ORGANISER_ID);
                    }

                    if (searchValue && searchFields.length > 0) {
                        const lowerSearch = searchValue.toLowerCase();
                        finalData = finalData.filter(item =>
                            searchFields.some(field =>
                                (item[field] || '').toString().toLowerCase().includes(lowerSearch)
                            )
                        );
                    }

                    res.status(200).json({
                        code: 200,
                        message: "Success",
                        count: finalData.length,
                        data: finalData
                    });
                });
            }
        );
    } catch (error) {
        console.error("Error in getUnmappedScheduledEvents:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong",
            error: error.message
        });
    }
};

exports.getMappedScheduledEvents12 = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            USER_ID,
            filter = {},
            statusfilter = ""
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;

        const mysqlQuery = `SELECT EVENT_SCHEDULE_ID, STATUS FROM user_event_mapping WHERE USER_ID = ? ${statusfilter}`;
        const mysqlParams = statusfilter ? [USER_ID] : [USER_ID];

        mm.executeQueryData(mysqlQuery, mysqlParams, "mapFetch", async (err, result) => {
            if (err) {
                return res.status(500).json({ code: 500, message: "MySQL query failed", error: err.message });
            }

            if (!result.length) {
                return res.status(200).json({ code: 200, message: "No events found", count: 0, data: [] });
            }

            const mappedIds = result.map(r => new mongoose.Types.ObjectId(r.EVENT_SCHEDULE_ID));
            const statusMap = {};
            result.forEach(r => statusMap[r.EVENT_SCHEDULE_ID] = r.STATUS);

            const matchConditions = { _id: { $in: mappedIds } };

            const pipeline = [
                { $match: matchConditions },
                {
                    $lookup: {
                        from: "eventmasters",
                        localField: "EVENT_ID",
                        foreignField: "_id",
                        as: "eventMaster"
                    }
                },
                { $unwind: "$eventMaster" },
                {
                    $lookup: {
                        from: "venuemasters",
                        let: { venueIdStr: "$VENUE_ID" },
                        pipeline: [
                            {
                                $match: {
                                    $expr: { $eq: [{ $toString: "$_id" }, "$$venueIdStr"] }
                                }
                            }
                        ],
                        as: "venueMaster"
                    }
                },
                { $unwind: { path: "$venueMaster", preserveNullAndEmptyArrays: true } },
                {
                    $project: {
                        _id: 1,
                        EVENT_ID: 1,
                        EVENT_NAME: "$eventMaster.EVENT_NAME",
                        EVENT_IMAGE: "$eventMaster.EVENT_IMAGE",
                        CATEGORY_ID: "$eventMaster.CATEGORY_ID",
                        CATEGORY_NAME: "$eventMaster.CATEGORY_NAME",
                        VENUE_ID: 1,
                        VENUE_NAME: "$venueMaster.VENUE_NAME",
                        VENUE_CITY: 1,
                        SHOW_DATE: 1,
                        SHOW_TIME: 1
                    }
                }
            ];

            let data = await eventScheduleDetails.aggregate(pipeline);

            // Add status info
            data = data.map(item => {
                const idStr = item._id.toString();
                return {
                    ...item,
                    STATUS: statusMap[idStr] || 0
                };
            });
            console.log("filter.EVENT_ID",filter.EVENT_ID)
            // Apply JS-level filtering
            data = data.filter(item => {
                let pass = true;

                if (filter.EVENT_ID) {
                    const ids = Array.isArray(filter.EVENT_ID) ? filter.EVENT_ID : [filter.EVENT_ID];
                    pass = pass && ids.includes(item.EVENT_ID?.toString());
                }

                if (filter.VENUE_ID) {
                    const ids = Array.isArray(filter.VENUE_ID) ? filter.VENUE_ID : [filter.VENUE_ID];
                    pass = pass && ids.includes(item.VENUE_ID?.toString());
                }

                if (filter.CATEGORY_ID) {
                    const ids = Array.isArray(filter.CATEGORY_ID) ? filter.CATEGORY_ID : [filter.CATEGORY_ID];
                    pass = pass && ids.includes(item.CATEGORY_ID?.toString());
                }

                if (filter.SHOW_DATE?.START_DATE && filter.SHOW_DATE?.END_DATE) {
                    const showDate = new Date(item.SHOW_DATE);
                    const start = new Date(filter.SHOW_DATE.START_DATE);
                    const end = new Date(filter.SHOW_DATE.END_DATE);
                    pass = pass && showDate >= start && showDate <= end;
                }

                if (filter.SHOW_TIME) {
                    pass = pass && item.SHOW_TIME === filter.SHOW_TIME;
                }

                return pass;
            });

            // Sort final data
            data.sort((a, b) => {
                const valA = a[sortKey];
                const valB = b[sortKey];

                if (valA < valB) return sortOrder === -1 ? 1 : -1;
                if (valA > valB) return sortOrder === -1 ? -1 : 1;
                return 0;
            });

            const totalCount = data.length;

            // Apply pagination
            const paginatedData = data.slice((pageIndex - 1) * pageSize, pageIndex * pageSize);
            const finalIds = paginatedData.map(d => d._id.toString())||0;
            
            // Get seat stats only for final paginated records
            const statsQuery = `SELECT EVENT_DETAILS_ID, SUM(BOOKED_SEATS) AS BOOKED_SEATS, MAX(TOTAL_SEATS) AS TOTAL_SEATS FROM view_event_ticket_booking WHERE EVENT_DETAILS_ID IN (${finalIds.map(() => '?').join(',')||0}) GROUP BY EVENT_DETAILS_ID`;

            mm.executeQueryData(statsQuery, finalIds, "bookingStats", (err2, statsResult) => {
                if (err2) {
                    return res.status(500).json({ code: 500, message: "Failed to get seat stats", error: err2.message });
                }

                const statsMap = {};
                statsResult.forEach(stat => {
                    statsMap[stat.EVENT_DETAILS_ID] = {
                        BOOKED_SEATS: stat.BOOKED_SEATS,
                        TOTAL_SEATS: stat.TOTAL_SEATS
                    };
                });

                const finalData = paginatedData.map(item => {
                    const idStr = item._id.toString();
                    return {
                        ...item,
                        BOOKED_SEATS: statsMap[idStr]?.BOOKED_SEATS || 0,
                        TOTAL_SEATS: statsMap[idStr]?.TOTAL_SEATS || 0
                    };
                });

                return res.status(200).json({
                    code: 200,
                    message: "Success",
                    count: totalCount,
                    data: finalData
                });
            });
        });

    } catch (error) {
        console.error("Error in getMappedScheduledEvents (hybrid):", error);
        return res.status(500).json({
            code: 500,
            message: "Internal server error",
            error: error.message
        });
    }
};

exports.getUnmappedScheduledEvents22 = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            USER_ID,
            ORGANISER_ID,
            CATEGORY_ID
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? "DESC" : "ASC";
        const start = (pageIndex - 1) * pageSize;

        const supportKey = req.headers['supportkey'];

        mm.executeQueryData(
            "SELECT EVENT_SCHEDULE_ID FROM user_event_mapping WHERE USER_ID = ?",
            [USER_ID],
            supportKey,
            async (err, mappedRows) => {
                if (err) {
                    return res.status(500).json({
                        code: 500,
                        message: "Error fetching mapped events",
                        error: err.message
                    });
                }

                const mappedIds = mappedRows.map(row => row.EVENT_SCHEDULE_ID);

                let query = `SELECT * FROM event_ticket_booking WHERE 1`;

                if (mappedIds.length > 0) {
                    query += ` AND EVENT_DETAILS_ID NOT IN (${mappedIds.map(id => `'${id}'`).join(",")})`;
                }

                query += ` ORDER BY ${sortKey} ${sortOrder}`;

                mm.executeQueryData(query, [], supportKey, async (err, bookingRows) => {
                    if (err) {
                        return res.status(500).json({
                            code: 500,
                            message: "Error fetching ticket bookings",
                            error: err.message
                        });
                    }
                    const eventDetailsIds = bookingRows.map(row => row.EVENT_DETAILS_ID);
                    const uniqueEventDetailsIds = [...new Set(eventDetailsIds.map(id => new mongoose.Types.ObjectId(id)))];

                    // Step 3: Fetch eventDetails from Mongo
                    const eventDetailsDocs = await eventScheduleDetails.find({
                        _id: { $in: uniqueEventDetailsIds }
                    });

                    const eventDetailsMap = {};
                    for (const detail of eventDetailsDocs) {
                        eventDetailsMap[detail._id.toString()] = detail;
                    }

                    const eventIds = eventDetailsDocs.map(ed => ed.EVENT_ID);
                    const eventMasterDocs = await event.find({
                        _id: { $in: [...new Set(eventIds)] }
                    });

                    const eventMasterMap = {};
                    for (const master of eventMasterDocs) {
                        eventMasterMap[master._id.toString()] = master;
                    }

                    const venueIds = eventDetailsDocs.map(ed => ed.VENUE_ID);
                    const venueDocs = await venue.find({
                        _id: { $in: [...new Set(venueIds)] }
                    });

                    const venueMap = {};
                    for (const venue of venueDocs) {
                        venueMap[venue._id.toString()] = venue;
                    }

                    // Step 4: Compose final enriched response
                    let finalData = bookingRows.map(row => {
                        const eventDetail = eventDetailsMap[row.EVENT_DETAILS_ID];
                        const eventMaster = eventDetail ? eventMasterMap[eventDetail.EVENT_ID] : null;
                        const venue = eventDetail ? venueMap[eventDetail.VENUE_ID] : null;

                        return {
                            _id: row.ID,
                            EVENT_DETAILS_ID: row.EVENT_DETAILS_ID,
                            EVENT_ID: eventDetail?.EVENT_ID || null,
                            EVENT_NAME: eventMaster?.EVENT_NAME || null,
                            EVENT_IMAGE: eventMaster?.EVENT_IMAGE || null,
                            CATEGORY_ID: eventMaster?.CATEGORY_ID || null,
                            CATEGORY_NAME: eventMaster?.CATEGORY_NAME || null,
                            ORGANISER_ID: eventMaster?.ORGANISER_ID || null,
                            VENUE_ID: eventDetail?.VENUE_ID || null,
                            VENUE_NAME: venue?.VENUE_NAME || null,
                            VENUE_CITY: eventDetail?.VENUE_CITY || null,
                            SHOW_DATE: eventDetail?.SHOW_DATE || null,
                            SHOW_TIME: eventDetail?.SHOW_TIME || null
                        };
                    });
                    console.log("finalData", finalData)
                    if (CATEGORY_ID) {
                        finalData = finalData.filter(item => item.CATEGORY_ID === CATEGORY_ID);
                    }

                    if (ORGANISER_ID) {
                        finalData = finalData.filter(item => item.ORGANISER_ID === ORGANISER_ID);
                    }

                    if (searchValue && searchFields.length > 0) {
                        const lowerSearch = searchValue.toLowerCase();
                        finalData = finalData.filter(item =>
                            searchFields.some(field =>
                                (item[field] || '').toString().toLowerCase().includes(lowerSearch)
                            )
                        );
                    }

                    res.status(200).json({
                        code: 200,
                        message: "Success",
                        count: finalData.length,
                        data: finalData
                    });
                });
            }
        );
    } catch (error) {
        console.error("Error in getUnmappedScheduledEvents:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong",
            error: error.message
        });
    }
};

exports.refundBaseAmountold = async (req, res) => {
    try {
        var supportKey = req.headers['supportkey'];
        const ID = req.body.ID
        const REASON = req.body.REASON
        const USER_MOBILE_NUMBER = req.body.USER_MOBILE_NUMBER
        const BOOKING_CODE = req.body.BOOKING_CODE
        const date = new Date();
        const options = {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        };
        const connection = mm.openConnection()

        mm.executeDML('select * from user_ticket_booking where ID=?', [ID], supportKey, connection, async (err, data) => {
            if (err) {
                console.log(err)
                mm.rollbackConnection(err)
                res.send({
                    code: 400,
                    message: "failed to update details",
                });
            }
            else {
                const FORMATTED_DATE = date.toLocaleString('en-GB', options);
                if (data[0].TRANSACTION_ID && data[0].AMOUNT) {
                    const refund = await razorpay.payments.refund(data[0].TRANSACTION_ID, {
                        amount: data[0].AMOUNT.toString(), // convert to paise
                        notes: {
                            reason: REASON
                        }
                    });
                    if (refund.entity == 'refund') {
                        var PAYMENT_METHOD = data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                        mm.executeDML(`update user_ticket_booking set IS_REFUNDED=?,REFUND_AMOUNT=?,REFUND_REASON=?,REFUND_REQUESTED_DATETIME=?,RAZ_REFUND_ID=? WHERE ID=?`, ['I', data[0].AMOUNT, REASON, mm.getSystemDate(), refund.id, data[0].ID], supportKey, connection, (err, results) => {
                            if (err) {
                                console.log(err)
                                mm.rollbackConnection(err)
                                res.send({
                                    code: 400,
                                    message: "failed to update details",
                                });
                            }
                            else {
                                mm.executeDML(`update event_ticket_bokking_details set PAYMENT_METHOD=?,REFUNDED_DATE=?,REFUNDED_AMOUNT=? WHERE BOOKING_ID=?`, [PAYMENT_METHOD, mm.getSystemDate(), data[0].AMOUNT.toString() * 100, ID], supportKey, connection, (err, results) => {
                                    if (err) {
                                        console.log(err)
                                        mm.rollbackConnection(err)
                                        res.send({
                                            code: 400,
                                            message: "failed to update details",
                                        });
                                    }
                                    else {
                                        mm.executeDML(`select * from event_ticket_bokking_details  WHERE BOOKING_ID=?`, [ID], supportKey, connection, (err, results) => {
                                            if (err) {
                                                console.log(err)
                                                mm.rollbackConnection(err)
                                                res.send({
                                                    code: 400,
                                                    message: "failed to update details",
                                                });
                                            }
                                            else {
                                                mm.executeDML(`select * from member_email_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [results[0].USER_ID], supportKey, connection, (err, results1) => {
                                                    if (err) {
                                                        console.log(err)
                                                        mm.rollbackConnection(err)
                                                        res.send({
                                                            code: 400,
                                                            message: "failed to update details",
                                                        });
                                                    }
                                                    else {
                                                        mm.executeDML(`select * from member_whatsapp_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [results[0].USER_ID], supportKey, connection, (err, results2) => {
                                                            if (err) {
                                                                console.log(err)
                                                                mm.rollbackConnection(err)
                                                                res.send({
                                                                    code: 400,
                                                                    message: "failed to update details",
                                                                });
                                                            }
                                                            else {
                                                                if (results1.length > 0) {
                                                                    // mm.sendDynamicEmail(11, results[0].ID, 'supportkey')
                                                                }

                                                                if (results2.length > 0) {
                                                                    var CONTENTSID = 'HXea7e5dba6c6ccaaafe15a629b01ea262'
                                                                    var BODY = JSON.stringify({
                                                                        '1': BOOKING_CODE,
                                                                        '2': `"${data[0].AMOUNT.toString() * 100}"`,
                                                                        '3': FORMATTED_DATE,
                                                                        '4': data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                    })
                                                                    if (USER_MOBILE_NUMBER) {
                                                                        // mm.sendWASMS(USER_MOBILE_NUMBER, BODY, CONTENTSID, data[0].EVENT_ID, data[0].VENUE_ID, data[0].SHOW_DATE, data[0].SHOW_TIME, data[0].USER_ID, (error, resultswsms) => {
                                                                        //     if (error) {
                                                                        //         console.error("Error sending Message:", error);
                                                                        //     }
                                                                        //     else {
                                                                        //         console.log("Message sent successfully:", resultswsms);
                                                                        //     }
                                                                        // })
                                                                    }
                                                                }
                                                                mm.commitConnection(connection)
                                                                res.send({
                                                                    code: 200,
                                                                    message: "success",
                                                                });
                                                            }
                                                        });
                                                    }
                                                });
                                            }
                                        });
                                    }
                                });
                            }
                        });
                    }
                    else {
                        res.send({
                            code: 400,
                            message: refund.error.description,
                        });
                    }
                }
                else {
                    res.send({
                        code: 400,
                        message: "Transaction id and amount not found ",
                    });
                }
            }
        })
    } catch (error) {
        console.error("error", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.refundFullAmountold = async (req, res) => {
    try {
        var supportKey = req.headers['supportkey'];
        const ID = req.body.ID
        const REASON = req.body.REASON
        const USER_MOBILE_NUMBER = req.body.USER_MOBILE_NUMBER
        const BOOKING_CODE = req.body.BOOKING_CODE
        const date = new Date();
        const options = {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        };

        const connection = mm.openConnection()

        mm.executeDML('select * from user_ticket_booking where ID=?', [ID], supportKey, connection, async (err, data) => {
            if (err) {
                console.log(err)
                mm.rollbackConnection(err)
                res.send({
                    code: 400,
                    message: "failed to update details",
                });
            }
            else {
                const FORMATTED_DATE = date.toLocaleString('en-GB', options);

                if (data[0].TRANSACTION_ID && data[0].TOTAL_AMOUNT) {
                    const refund = await razorpay.payments.refund(data[0].TRANSACTION_ID, {
                        amount: data[0].TOTAL_AMOUNT.toString() * 100, // convert to paise
                        notes: {
                            reason: REASON
                        }
                    });
                    if (refund.entity = 'refund') {
                        const connection = mm.openConnection()
                        mm.executeDML(`update user_ticket_booking set IS_REFUNDED=?,REFUND_AMOUNT=?,REFUND_REASON=?,REFUND_REQUESTED_DATETIME=?,RAZ_REFUND_ID=? WHERE ID=?`, ['I', data[0].AMOUNT, REASON, mm.getSystemDate(), refund.id, data[0].ID], supportKey, connection, (err, results) => {
                            if (err) {
                                console.log(err)
                                mm.rollbackConnection(err)
                                res.send({
                                    code: 400,
                                    message: "failed to update details",
                                });
                            }
                            else {
                                mm.executeDML(`update event_ticket_bokking_details set PAYMENT_METHOD=?,REFUNDED_DATE=?,REFUNDED_AMOUNT=? WHERE BOOKING_ID=?`, [data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online', mm.getSystemDate(), data[0].TOTAL_AMOUNT.toString(), ID], supportKey, connection, (err, results) => {
                                    if (err) {
                                        console.log(err)
                                        mm.rollbackConnection(err)
                                        res.send({
                                            code: 400,
                                            message: "failed to update details",
                                        });
                                    }
                                    else {
                                        mm.executeDML(`select * from event_ticket_bokking_details  WHERE BOOKING_ID=?`, [ID], supportKey, connection, (err, results) => {
                                            if (err) {
                                                console.log(err)
                                                mm.rollbackConnection(err)
                                                res.send({
                                                    code: 400,
                                                    message: "failed to update details",
                                                });
                                            }
                                            else {
                                                mm.executeDML(`select * from member_email_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [data[0].USER_ID], supportKey, connection, (err, results1) => {
                                                    if (err) {
                                                        console.log(err)
                                                        mm.rollbackConnection(err)
                                                        res.send({
                                                            code: 400,
                                                            message: "failed to update details",
                                                        });
                                                    }
                                                    else {
                                                        mm.executeDML(`select * from member_whatsapp_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [data[0].USER_ID], supportKey, connection, (err, results2) => {
                                                            if (err) {
                                                                console.log(err)
                                                                mm.rollbackConnection(err)
                                                                res.send({
                                                                    code: 400,
                                                                    message: "failed to update details",
                                                                });
                                                            }
                                                            else {

                                                                if (results1.length > 0) {
                                                                    // mm.sendDynamicEmail(11, results[0].ID, 'supportkey')
                                                                }

                                                                if (results2.length > 0) {
                                                                    var CONTENTSID = 'HXea7e5dba6c6ccaaafe15a629b01ea262'
                                                                    var BODY = JSON.stringify({
                                                                        '1': BOOKING_CODE,
                                                                        '2': `"${data[0].TOTAL_AMOUNT.toString() * 100}"`,
                                                                        '3': FORMATTED_DATE,
                                                                        '4': data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                    })
                                                                    console.log("BODY", BODY)
                                                                    if (USER_MOBILE_NUMBER) {

                                                                        // mm.sendWASMS(USER_MOBILE_NUMBER, BODY, CONTENTSID, data[0].EVENT_ID, data[0].VENUE_ID, data[0].SHOW_DATE, data[0].SHOW_TIME, data[0].USER_ID, (error, resultswsms) => {
                                                                        //     if (error) {
                                                                        //         console.error("Error sending Message:", err);
                                                                        //     }
                                                                        //     else {

                                                                        //         console.log("Message sent successfully:", resultswsms);
                                                                        //     }
                                                                        // })
                                                                    }
                                                                }
                                                                mm.commitConnection(connection)
                                                                res.send({
                                                                    code: 200,
                                                                    message: "success",
                                                                });
                                                            }
                                                        });
                                                    }
                                                });
                                            }
                                        });
                                    }
                                });
                            }
                        });


                    }
                    else {
                        res.send({
                            code: 400,
                            message: refund.error.description,
                        });
                    }
                }
                else {
                    res.send({
                        code: 400,
                        message: "Transaction id and amount not found ",
                    });
                }
            }
        })


    } catch (error) {
        console.error("error", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.resendEmailold = (req, res) => {
    var USER_ID = req.body.USER_ID;
    var EMAIL_ID = req.body.EMAIL_ID;
    var REMARK = req.body.REMARK;
    var supportKey = req.headers['supportkey']; //Supportkey ;

    try {
        mm.executeQueryData(`SELECT * FROM  user_master where EMAIL_ID=? AND ID<>?`, [EMAIL_ID, USER_ID], supportKey, (error, resultRole) => {
            if (error) {
                console.log(error)
                res.send({
                    "code": 400,
                    "message": "Failed to save user information..."
                });
            }
            else {
                if (resultRole.length > 0) {
                    res.send({
                        "code": 301,
                        "message": "Mail already exist",
                    });
                }
                else {
                    mm.executeQueryData(`update  user_master set EMAIL_ID=?, REMARK=? WHERE  ID=?`, [EMAIL_ID,REMARK, USER_ID], supportKey, (error, resultRole) => {
                        if (error) {
                            console.log(error)
                            res.send({
                                "code": 400,
                                "message": "Failed to save user information..."
                            });
                        }
                        else {
                            // mm.sendDynamicEmail(7, USER_ID, supportKey)
                            res.send({
                                "code": 200,
                                "message": "Mail send succesfully",
                            });
                        }
                    });
                }

            }
        });
    } catch (error) {
        console.log(error)
        res.send({
            "code": 500,
            "message": "Something went wrong",
        });
    }

}

exports.createold = (req, res) => {
    var data = reqData(req);
    const errors = validationResult(req);
    var deviceid = req.headers['deviceid'];
    var supportKey = req.headers['supportkey'];
    var roleData = req.body.ROLE_DATA;
    var theatreData = req.body.THEATRE_ID;
    if (data.ROLE_ID == 11) {
        data.PASSWORD = md5("12345678");
    }
    else {
        data.PASSWORD = md5(data.PASSWORD);

    }

    var connection = mm.openConnection()
    if (!errors.isEmpty()) {
        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    } else {
        try {
            mm.executeDML('select * from user_master where EMAIL_ID=?', data.EMAIL_ID, supportKey, connection, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to save user information..."
                    });
                } else {
                    if (results.length > 0) {
                        mm.commitConnection(connection);
                        res.send({
                            "code": 301,
                            "message": "Email already exist",
                        });
                    }
                    else {
                        mm.executeDML('INSERT INTO ' + userMaster + ' SET ?', data, supportKey, connection, (error, results) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                mm.rollbackConnection(connection);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save user information..."
                                });
                            } else {
                                if (data.ROLE_ID === 3) {
                                    var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,CLIENT_ID) VALUES ?`
                                    var recordData = []
                                    for (let index = 0; index < roleData.length; index++) {
                                        const roles = roleData[index];
                                        var rec = [results.insertId, roles, data.CLIENT_ID];
                                        recordData.push(rec)
                                    }
                                    mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                        if (error) {
                                            console.log(error)
                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                            mm.rollbackConnection(connection);
                                            res.send({
                                                "code": 400,
                                                "message": "Failed to save user information..."
                                            });
                                        }
                                        else {
                                            var recordData1 = []
                                            for (let index = 0; index < theatreData.length; index++) {
                                                const theatreId = theatreData[index];
                                                var rec2 = [results.insertId, theatreId, data.CLIENT_ID];
                                                recordData1.push(rec2)
                                            }
                                            mm.executeDML("DELETE FROM user_theatre_mapping where THEATRE_ID IN (?) and USER_ID = ?;INSERT INTO user_theatre_mapping (USER_ID,THEATRE_ID,CLIENT_ID) VALUES ?", [theatreData, results.insertId, recordData1], supportKey, connection, (error, resultRole) => {
                                                if (error) {
                                                    console.log(error)
                                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                    mm.rollbackConnection(connection);
                                                    res.send({
                                                        "code": 400,
                                                        "message": "Failed to save user information..."
                                                    });
                                                }
                                                else {

                                                    mm.commitConnection(connection);
                                                    res.send({
                                                        "code": 200,
                                                        "message": "User information saved successfully...",
                                                    });
                                                }
                                            })
                                        }
                                    });
                                } else {
                                    if (roleData && roleData.length > 0) {
                                        var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,CLIENT_ID) VALUES ?`
                                        var recordData = []
                                        for (let index = 0; index < roleData.length; index++) {
                                            const roles = roleData[index];
                                            var rec = [results.insertId, roles, data.CLIENT_ID];
                                            recordData.push(rec)
                                        }
                                        mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                            if (error) {
                                                console.log(error)
                                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                mm.rollbackConnection(connection);
                                                res.send({
                                                    "code": 400,
                                                    "message": "Failed to save user information..."
                                                });
                                            }
                                            else {
                                                if (data.ROLE_ID == 11) {
                                                    // mm.sendDynamicEmail(7, results.insertId, supportKey)
                                                }
                                                mm.commitConnection(connection);
                                                res.send({
                                                    "code": 200,
                                                    "message": "User information saved successfully...",
                                                });
                                            }
                                        });
                                    }
                                    else {
                                        if (data.ROLE_ID == 11) {
                                            // mm.sendDynamicEmail(7, results.insertId, supportKey)
                                        }
                                        mm.commitConnection(connection);
                                        res.send({
                                            "code": 200,
                                            "message": "User information saved successfully...",
                                        });
                                    }
                                }
                            }
                        });
                    }
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
            console.log(error)
        }
    }
}

exports.unMapEvents = (req, res) => {
    const USER_ID = req.body.USER_ID;
    const data = req.body.data;
    const supportKey = req.headers['supportkey'];
    const systemDate = mm.getSystemDate();

    try {
        const connection = mm.openConnection()
        async.eachSeries(data, function iteratorOverElems(roleDetailsItem, inner_callback) {
            mm.executeDML(`select * from user_event_mapping where USER_ID=? and ID=?`, [USER_ID, roleDetailsItem.MAPPING_ID], supportKey, connection, (error, resultsIsDataPresent) => {
                if (error) {
                    console.log(error);
                    inner_callback(error);
                } else {
                    if (resultsIsDataPresent.length > 0) {
                        mm.executeDML(`update user_event_mapping set CREATED_MODIFIED_DATE = ?, STATUS = ? where  ID = ?`, [systemDate, roleDetailsItem.STATUS, resultsIsDataPresent[0].ID], supportKey, connection, (error, resultsUpdate) => {
                            if (error) {
                                console.log("error", error);
                                inner_callback(error);
                            } else {
                                inner_callback(null);
                            }
                        });
                    } else {
                        inner_callback(null);
                    }
                }
            });
        }, function subCb(error) {
            if (error) {
                mm.rollbackConnection(connection);
                res.send({
                    "code": 400,
                    "message": "Failed to Insert user event mapping information..."
                });
            } else {
                mm.commitConnection(connection);
                res.send({
                    "code": 200,
                    "message": "user event mapping information saved successfuly"
                });
            }
        });
    } catch (error) {
        console.log(error)
        res.send({
            "code": 500,
            "message": "Something went wrong."
        });
    }
}

exports.getMappedScheduledEvents = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            USER_ID,
            filter = {},
            statusfilter = ""
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;

        const mysqlQuery = `SELECT EVENT_SCHEDULE_ID, STATUS, ID FROM user_event_mapping WHERE USER_ID = ? ${statusfilter}`;
        const mysqlParams = statusfilter ? [USER_ID] : [USER_ID];

        mm.executeQueryData(mysqlQuery, mysqlParams, "mapFetch", async (err, result) => {
            if (err) {
                return res.status(500).json({ code: 500, message: "MySQL query failed", error: err.message });
            }

            if (!result.length) {
                return res.status(200).json({ code: 200, message: "No events found", count: 0, data: [] });
            }

            const mappedIds = result.map(r => new mongoose.Types.ObjectId(r.EVENT_SCHEDULE_ID));

            const statusMap = {};
            const mappingIdMap = {};
            result.forEach(r => {
                statusMap[r.EVENT_SCHEDULE_ID] = r.STATUS;
                mappingIdMap[r.EVENT_SCHEDULE_ID] = r.ID; // Store mapping ID
            });

            const matchConditions = { _id: { $in: mappedIds } };

            const pipeline = [
                { $match: matchConditions },
                {
                    $lookup: {
                        from: "eventmasters",
                        localField: "EVENT_ID",
                        foreignField: "_id",
                        as: "eventMaster"
                    }
                },
                { $unwind: "$eventMaster" },
                {
                    $lookup: {
                        from: "venuemasters",
                        let: { venueIdStr: "$VENUE_ID" },
                        pipeline: [
                            {
                                $match: {
                                    $expr: { $eq: [{ $toString: "$_id" }, "$$venueIdStr"] }
                                }
                            }
                        ],
                        as: "venueMaster"
                    }
                },
                { $unwind: { path: "$venueMaster", preserveNullAndEmptyArrays: true } },
                {
                    $project: {
                        _id: 1,
                        EVENT_ID: 1,
                        EVENT_NAME: "$eventMaster.EVENT_NAME",
                        EVENT_IMAGE: "$eventMaster.EVENT_IMAGE",
                        CATEGORY_ID: "$eventMaster.CATEGORY_ID",
                        CATEGORY_NAME: "$eventMaster.CATEGORY_NAME",
                        VENUE_ID: 1,
                        VENUE_NAME: "$venueMaster.VENUE_NAME",
                        VENUE_CITY: 1,
                        SHOW_DATE: 1,
                        SHOW_TIME: 1
                    }
                }
            ];

            let data = await eventScheduleDetails.aggregate(pipeline);

            // Add STATUS and MAPPING_ID info
            data = data.map(item => {
                const idStr = item._id.toString();
                return {
                    ...item,
                    STATUS: statusMap[idStr] || 0,
                    MAPPING_ID: mappingIdMap[idStr] || null
                };
            });

            // Apply JS-level filtering
            data = data.filter(item => {
                let pass = true;

                if (filter.EVENT_ID) {
                    const ids = Array.isArray(filter.EVENT_ID) ? filter.EVENT_ID : [filter.EVENT_ID];
                    pass = pass && ids.includes(item.EVENT_ID?.toString());
                }

                if (filter.VENUE_ID) {
                    const ids = Array.isArray(filter.VENUE_ID) ? filter.VENUE_ID : [filter.VENUE_ID];
                    pass = pass && ids.includes(item.VENUE_ID?.toString());
                }

                if (filter.CATEGORY_ID) {
                    const ids = Array.isArray(filter.CATEGORY_ID) ? filter.CATEGORY_ID : [filter.CATEGORY_ID];
                    pass = pass && ids.includes(item.CATEGORY_ID?.toString());
                }

                if (filter.SHOW_DATE?.START_DATE && filter.SHOW_DATE?.END_DATE) {
                    const showDate = new Date(item.SHOW_DATE);
                    const start = new Date(filter.SHOW_DATE.START_DATE);
                    const end = new Date(filter.SHOW_DATE.END_DATE);
                    pass = pass && showDate >= start && showDate <= end;
                }

                if (filter.SHOW_TIME) {
                    pass = pass && item.SHOW_TIME === filter.SHOW_TIME;
                }

                return pass;
            });

            // Sort final data
            data.sort((a, b) => {
                const valA = a[sortKey];
                const valB = b[sortKey];

                if (valA < valB) return sortOrder === -1 ? 1 : -1;
                if (valA > valB) return sortOrder === -1 ? -1 : 1;
                return 0;
            });

            const totalCount = data.length;

            // Apply pagination
            const paginatedData = data.slice((pageIndex - 1) * pageSize, pageIndex * pageSize);
            const finalIds = paginatedData.map(d => d._id.toString()) || 0;

            // Get seat stats only for final paginated records
            const statsQuery = `SELECT EVENT_DETAILS_ID, SUM(BOOKED_SEATS) AS BOOKED_SEATS, MAX(TOTAL_SEATS) AS TOTAL_SEATS 
                                FROM view_event_ticket_booking 
                                WHERE EVENT_DETAILS_ID IN (${finalIds.map(() => '?').join(',') || 0}) 
                                GROUP BY EVENT_DETAILS_ID`;

            mm.executeQueryData(statsQuery, finalIds, "bookingStats", (err2, statsResult) => {
                if (err2) {
                    return res.status(500).json({ code: 500, message: "Failed to get seat stats", error: err2.message });
                }

                const statsMap = {};
                statsResult.forEach(stat => {
                    statsMap[stat.EVENT_DETAILS_ID] = {
                        BOOKED_SEATS: stat.BOOKED_SEATS,
                        TOTAL_SEATS: stat.TOTAL_SEATS
                    };
                });

                const finalData = paginatedData.map(item => {
                    const idStr = item._id.toString();
                    return {
                        ...item,
                        BOOKED_SEATS: statsMap[idStr]?.BOOKED_SEATS || 0,
                        TOTAL_SEATS: statsMap[idStr]?.TOTAL_SEATS || 0
                    };
                });

                return res.status(200).json({
                    code: 200,
                    message: "Success",
                    count: totalCount,
                    data: finalData
                });
            });
        });

    } catch (error) {
        console.error("Error in getMappedScheduledEvents (hybrid):", error);
        return res.status(500).json({
            code: 500,
            message: "Internal server error",
            error: error.message
        });
    }
};

exports.refundBaseAmountComment = async (req, res) => {
    try {
        var supportKey = req.headers['supportkey'];
        const ID = req.body.ID
        const REASON = req.body.REASON
        const USER_MOBILE_NUMBER = req.body.USER_MOBILE_NUMBER
        const BOOKING_CODE = req.body.BOOKING_CODE
        const date = new Date();
        const options = {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        };
        const connection = mm.openConnection()

        mm.executeDML('select * from user_ticket_booking where ID=?', [ID], supportKey, connection, async (err, data) => {
            if (err) {
                console.log(err)
                mm.rollbackConnection(err)
                res.send({
                    code: 400,
                    message: "failed to update details",
                });
            }
            else {
                const FORMATTED_DATE = date.toLocaleString('en-GB', options);
                if (data[0].TRANSACTION_ID && data[0].AMOUNT) {
                    const refund = await razorpay.payments.refund(data[0].TRANSACTION_ID, {
                        amount: data[0].AMOUNT.toString(), // convert to paise
                        notes: {
                            reason: REASON
                        }
                    });
                    if (refund.entity == 'refund') {
                        var PAYMENT_METHOD = data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                        mm.executeDML(`update user_ticket_booking set IS_REFUNDED=?,REFUND_AMOUNT=?,REFUND_REASON=?,REFUND_REQUESTED_DATETIME=?,RAZ_REFUND_ID=? WHERE ID=?`, ['I', data[0].AMOUNT, REASON, mm.getSystemDate(), refund.id, data[0].ID], supportKey, connection, (err, results) => {
                            if (err) {
                                console.log(err)
                                mm.rollbackConnection(err)
                                res.send({
                                    code: 400,
                                    message: "failed to update details",
                                });
                            }
                            else {
                                mm.executeDML(`update event_ticket_bokking_details set PAYMENT_METHOD=?,REFUNDED_DATE=?,REFUNDED_AMOUNT=? WHERE BOOKING_ID=?`, [PAYMENT_METHOD, mm.getSystemDate(), data[0].AMOUNT.toString() * 100, ID], supportKey, connection, (err, results) => {
                                    if (err) {
                                        console.log(err)
                                        mm.rollbackConnection(err)
                                        res.send({
                                            code: 400,
                                            message: "failed to update details",
                                        });
                                    }
                                    else {
                                        mm.executeDML(`select * from event_ticket_bokking_details  WHERE BOOKING_ID=?`, [ID], supportKey, connection, (err, results) => {
                                            if (err) {
                                                console.log(err)
                                                mm.rollbackConnection(err)
                                                res.send({
                                                    code: 400,
                                                    message: "failed to update details",
                                                });
                                            }
                                            else {
                                                mm.executeDML(`select * from member_email_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [results[0].USER_ID], supportKey, connection, (err, results1) => {
                                                    if (err) {
                                                        console.log(err)
                                                        mm.rollbackConnection(err)
                                                        res.send({
                                                            code: 400,
                                                            message: "failed to update details",
                                                        });
                                                    }
                                                    else {
                                                        mm.executeDML(`select * from member_whatsapp_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [results[0].USER_ID], supportKey, connection, (err, results2) => {
                                                            if (err) {
                                                                console.log(err)
                                                                mm.rollbackConnection(err)
                                                                res.send({
                                                                    code: 400,
                                                                    message: "failed to update details",
                                                                });
                                                            }
                                                            else {
                                                                if (results1.length > 0) {
                                                                    // mm.sendDynamicEmail(11, results[0].ID, 'supportkey')
                                                                }

                                                                if (results2.length > 0) {
                                                                    var CONTENTSID = 'HXea7e5dba6c6ccaaafe15a629b01ea262'
                                                                    var BODY = JSON.stringify({
                                                                        '1': BOOKING_CODE,
                                                                        '2': `"${data[0].AMOUNT.toString() * 100}"`,
                                                                        '3': FORMATTED_DATE,
                                                                        '4': data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                    })
                                                                    if (USER_MOBILE_NUMBER) {
                                                                        // mm.sendWASMS(USER_MOBILE_NUMBER, BODY, CONTENTSID, data[0].EVENT_ID, data[0].VENUE_ID, data[0].SHOW_DATE, data[0].SHOW_TIME, data[0].USER_ID, (error, resultswsms) => {
                                                                        //     if (error) {
                                                                        //         console.error("Error sending Message:", error);
                                                                        //     }
                                                                        //     else {
                                                                        //         console.log("Message sent successfully:", resultswsms);
                                                                        //     }
                                                                        // })
                                                                    }
                                                                }
                                                                mm.commitConnection(connection)
                                                                res.send({
                                                                    code: 200,
                                                                    message: "success",
                                                                });
                                                            }
                                                        });
                                                    }
                                                });
                                            }
                                        });
                                    }
                                });
                            }
                        });
                    }
                    else {
                        res.send({
                            code: 400,
                            message: refund.error.description,
                        });
                    }
                }
                else {
                    res.send({
                        code: 400,
                        message: "Transaction id and amount not found ",
                    });
                }
            }
        })
    } catch (error) {
        console.error("error", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.refundBaseAmount26_08 = async (req, res) => {
    try {
        var supportKey = req.headers['supportkey'];
        const ID = req.body.ID
        const REASON = req.body.REASON
        const USER_MOBILE_NUMBER = req.body.USER_MOBILE_NUMBER
        const BOOKING_CODE = req.body.BOOKING_CODE
        const date = new Date();
        const options = {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        };
        const connection = mm.openConnection()

        mm.executeDML('select * from user_ticket_booking where ID=?', [ID], supportKey, connection, async (err, data) => {
            if (err) {
                console.log(err)
                mm.rollbackConnection(err)
                res.send({
                    code: 400,
                    message: "failed to update details",
                });
            }
            else {
                const FORMATTED_DATE = date.toLocaleString('en-GB', options);
                if (data[0].TRANSACTION_ID && data[0].AMOUNT) {
                    const refund = await razorpay.payments.refund(data[0].TRANSACTION_ID, {
                        amount: data[0].AMOUNT.toString(), // convert to paise
                        notes: {
                            reason: REASON
                        }
                    });
                    if (refund.entity == 'refund') {
                        var PAYMENT_METHOD = data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                        mm.executeDML(`update user_ticket_booking set IS_REFUNDED=?,REFUND_AMOUNT=?,REFUND_REASON=?,REFUND_REQUESTED_DATETIME=?,RAZ_REFUND_ID=? WHERE ID=?`, ['I', data[0].AMOUNT, REASON, mm.getSystemDate(), refund.id, data[0].ID], supportKey, connection, (err, results) => {
                            if (err) {
                                console.log(err)
                                mm.rollbackConnection(err)
                                res.send({
                                    code: 400,
                                    message: "failed to update details",
                                });
                            }
                            else {
                                mm.executeDML(`update event_ticket_bokking_details set PAYMENT_METHOD=?,REFUNDED_DATE=?,REFUNDED_AMOUNT=? WHERE BOOKING_ID=?`, [PAYMENT_METHOD, mm.getSystemDate(), data[0].AMOUNT.toString() * 100, ID], supportKey, connection, (err, results) => {
                                    if (err) {
                                        console.log(err)
                                        mm.rollbackConnection(err)
                                        res.send({
                                            code: 400,
                                            message: "failed to update details",
                                        });
                                    }
                                    else {
                                        mm.executeDML(`select * from event_ticket_bokking_details  WHERE BOOKING_ID=?`, [ID], supportKey, connection, (err, results) => {
                                            if (err) {
                                                console.log(err)
                                                mm.rollbackConnection(err)
                                                res.send({
                                                    code: 400,
                                                    message: "failed to update details",
                                                });
                                            }
                                            else {
                                                mm.executeDML(`select * from member_email_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [results[0].USER_ID], supportKey, connection, (err, results1) => {
                                                    if (err) {
                                                        console.log(err)
                                                        mm.rollbackConnection(err)
                                                        res.send({
                                                            code: 400,
                                                            message: "failed to update details",
                                                        });
                                                    }
                                                    else {
                                                        mm.executeDML(`select * from member_whatsapp_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [results[0].USER_ID], supportKey, connection, (err, results2) => {
                                                            if (err) {
                                                                console.log(err)
                                                                mm.rollbackConnection(err)
                                                                res.send({
                                                                    code: 400,
                                                                    message: "failed to update details",
                                                                });
                                                            }
                                                            else {
                                                                if (results1.length > 0) {
                                                                    mm.sendDynamicEmail(11, results[0].ID, 'supportkey')
                                                                }

                                                                if (results2.length > 0) {
                                                                    var CONTENTSID = 'HXea7e5dba6c6ccaaafe15a629b01ea262'
                                                                    var BODY = JSON.stringify({
                                                                        '1': BOOKING_CODE,
                                                                        '2': `"${data[0].AMOUNT.toString() * 100}"`,
                                                                        '3': FORMATTED_DATE,
                                                                        '4': data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                    })
                                                                    if (USER_MOBILE_NUMBER) {
                                                                        // mm.sendWASMS(USER_MOBILE_NUMBER, BODY, CONTENTSID, data[0].EVENT_ID, data[0].VENUE_ID, data[0].SHOW_DATE, data[0].SHOW_TIME, data[0].USER_ID, (error, resultswsms) => {
                                                                        //     if (error) {
                                                                        //         console.error("Error sending Message:", error);
                                                                        //     }
                                                                        //     else {
                                                                        //         console.log("Message sent successfully:", resultswsms);
                                                                        //     }
                                                                        // })
                                                                    }
                                                                }
                                                                mm.commitConnection(connection)
                                                                res.send({
                                                                    code: 200,
                                                                    message: "success",
                                                                });
                                                            }
                                                        });
                                                    }
                                                });
                                            }
                                        });
                                    }
                                });
                            }
                        });
                    }
                    else {
                        res.send({
                            code: 400,
                            message: refund.error.description,
                        });
                    }
                }
                else {
                    res.send({
                        code: 400,
                        message: "Transaction id and amount not found ",
                    });
                }
            }
        })
    } catch (error) {
        console.error("error", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.refundFullAmountComment = async (req, res) => {
    try {
        var supportKey = req.headers['supportkey'];
        const ID = req.body.ID
        const REASON = req.body.REASON
        const USER_MOBILE_NUMBER = req.body.USER_MOBILE_NUMBER
        const BOOKING_CODE = req.body.BOOKING_CODE
        const date = new Date();
        const options = {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        };

        const connection = mm.openConnection()

        mm.executeDML('select * from user_ticket_booking where ID=?', [ID], supportKey, connection, async (err, data) => {
            if (err) {
                console.log(err)
                mm.rollbackConnection(err)
                res.send({
                    code: 400,
                    message: "failed to update details",
                });
            }
            else {
                const FORMATTED_DATE = date.toLocaleString('en-GB', options);

                if (data[0].TRANSACTION_ID && data[0].TOTAL_AMOUNT) {
                    const refund = await razorpay.payments.refund(data[0].TRANSACTION_ID, {
                        amount: data[0].TOTAL_AMOUNT.toString() * 100, // convert to paise
                        notes: {
                            reason: REASON
                        }
                    });
                    if (refund.entity = 'refund') {
                        const connection = mm.openConnection()
                        mm.executeDML(`update user_ticket_booking set IS_REFUNDED=?,REFUND_AMOUNT=?,REFUND_REASON=?,REFUND_REQUESTED_DATETIME=?,RAZ_REFUND_ID=? WHERE ID=?`, ['I', data[0].AMOUNT, REASON, mm.getSystemDate(), refund.id, data[0].ID], supportKey, connection, (err, results) => {
                            if (err) {
                                console.log(err)
                                mm.rollbackConnection(err)
                                res.send({
                                    code: 400,
                                    message: "failed to update details",
                                });
                            }
                            else {
                                mm.executeDML(`update event_ticket_bokking_details set PAYMENT_METHOD=?,REFUNDED_DATE=?,REFUNDED_AMOUNT=? WHERE BOOKING_ID=?`, [data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online', mm.getSystemDate(), data[0].TOTAL_AMOUNT.toString(), ID], supportKey, connection, (err, results) => {
                                    if (err) {
                                        console.log(err)
                                        mm.rollbackConnection(err)
                                        res.send({
                                            code: 400,
                                            message: "failed to update details",
                                        });
                                    }
                                    else {
                                        mm.executeDML(`select * from event_ticket_bokking_details  WHERE BOOKING_ID=?`, [ID], supportKey, connection, (err, results) => {
                                            if (err) {
                                                console.log(err)
                                                mm.rollbackConnection(err)
                                                res.send({
                                                    code: 400,
                                                    message: "failed to update details",
                                                });
                                            }
                                            else {
                                                mm.executeDML(`select * from member_email_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [data[0].USER_ID], supportKey, connection, (err, results1) => {
                                                    if (err) {
                                                        console.log(err)
                                                        mm.rollbackConnection(err)
                                                        res.send({
                                                            code: 400,
                                                            message: "failed to update details",
                                                        });
                                                    }
                                                    else {
                                                        mm.executeDML(`select * from member_whatsapp_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [data[0].USER_ID], supportKey, connection, (err, results2) => {
                                                            if (err) {
                                                                console.log(err)
                                                                mm.rollbackConnection(err)
                                                                res.send({
                                                                    code: 400,
                                                                    message: "failed to update details",
                                                                });
                                                            }
                                                            else {

                                                                if (results1.length > 0) {
                                                                    // mm.sendDynamicEmail(11, results[0].ID, 'supportkey')
                                                                }

                                                                if (results2.length > 0) {
                                                                    var CONTENTSID = 'HXea7e5dba6c6ccaaafe15a629b01ea262'
                                                                    var BODY = JSON.stringify({
                                                                        '1': BOOKING_CODE,
                                                                        '2': `"${data[0].TOTAL_AMOUNT.toString() * 100}"`,
                                                                        '3': FORMATTED_DATE,
                                                                        '4': data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                    })
                                                                    console.log("BODY", BODY)
                                                                    if (USER_MOBILE_NUMBER) {

                                                                        // mm.sendWASMS(USER_MOBILE_NUMBER, BODY, CONTENTSID, data[0].EVENT_ID, data[0].VENUE_ID, data[0].SHOW_DATE, data[0].SHOW_TIME, data[0].USER_ID, (error, resultswsms) => {
                                                                        //     if (error) {
                                                                        //         console.error("Error sending Message:", err);
                                                                        //     }
                                                                        //     else {

                                                                        //         console.log("Message sent successfully:", resultswsms);
                                                                        //     }
                                                                        // })
                                                                    }
                                                                }
                                                                mm.commitConnection(connection)
                                                                res.send({
                                                                    code: 200,
                                                                    message: "success",
                                                                });
                                                            }
                                                        });
                                                    }
                                                });
                                            }
                                        });
                                    }
                                });
                            }
                        });


                    }
                    else {
                        res.send({
                            code: 400,
                            message: refund.error.description,
                        });
                    }
                }
                else {
                    res.send({
                        code: 400,
                        message: "Transaction id and amount not found ",
                    });
                }
            }
        })


    } catch (error) {
        console.error("error", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.refundFullAmount26_08 = async (req, res) => {
    try {
        var supportKey = req.headers['supportkey'];
        const ID = req.body.ID
        const REASON = req.body.REASON
        const USER_MOBILE_NUMBER = req.body.USER_MOBILE_NUMBER
        const BOOKING_CODE = req.body.BOOKING_CODE
        const date = new Date();
        const options = {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        };

        const connection = mm.openConnection()

        mm.executeDML('select * from user_ticket_booking where ID=?', [ID], supportKey, connection, async (err, data) => {
            if (err) {
                console.log(err)
                mm.rollbackConnection(err)
                res.send({
                    code: 400,
                    message: "failed to update details",
                });
            }
            else {
                const FORMATTED_DATE = date.toLocaleString('en-GB', options);

                if (data[0].TRANSACTION_ID && data[0].TOTAL_AMOUNT) {
                    const refund = await razorpay.payments.refund(data[0].TRANSACTION_ID, {
                        amount: data[0].TOTAL_AMOUNT.toString() * 100, // convert to paise
                        notes: {
                            reason: REASON
                        }
                    });
                    if (refund.entity = 'refund') {
                        const connection = mm.openConnection()
                        mm.executeDML(`update user_ticket_booking set IS_REFUNDED=?,REFUND_AMOUNT=?,REFUND_REASON=?,REFUND_REQUESTED_DATETIME=?,RAZ_REFUND_ID=? WHERE ID=?`, ['I', data[0].AMOUNT, REASON, mm.getSystemDate(), refund.id, data[0].ID], supportKey, connection, (err, results) => {
                            if (err) {
                                console.log(err)
                                mm.rollbackConnection(err)
                                res.send({
                                    code: 400,
                                    message: "failed to update details",
                                });
                            }
                            else {
                                mm.executeDML(`update event_ticket_bokking_details set PAYMENT_METHOD=?,REFUNDED_DATE=?,REFUNDED_AMOUNT=? WHERE BOOKING_ID=?`, [data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online', mm.getSystemDate(), data[0].TOTAL_AMOUNT.toString(), ID], supportKey, connection, (err, results) => {
                                    if (err) {
                                        console.log(err)
                                        mm.rollbackConnection(err)
                                        res.send({
                                            code: 400,
                                            message: "failed to update details",
                                        });
                                    }
                                    else {
                                        mm.executeDML(`select * from event_ticket_bokking_details  WHERE BOOKING_ID=?`, [ID], supportKey, connection, (err, results) => {
                                            if (err) {
                                                console.log(err)
                                                mm.rollbackConnection(err)
                                                res.send({
                                                    code: 400,
                                                    message: "failed to update details",
                                                });
                                            }
                                            else {
                                                mm.executeDML(`select * from member_email_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [data[0].USER_ID], supportKey, connection, (err, results1) => {
                                                    if (err) {
                                                        console.log(err)
                                                        mm.rollbackConnection(err)
                                                        res.send({
                                                            code: 400,
                                                            message: "failed to update details",
                                                        });
                                                    }
                                                    else {
                                                        mm.executeDML(`select * from member_whatsapp_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [data[0].USER_ID], supportKey, connection, (err, results2) => {
                                                            if (err) {
                                                                console.log(err)
                                                                mm.rollbackConnection(err)
                                                                res.send({
                                                                    code: 400,
                                                                    message: "failed to update details",
                                                                });
                                                            }
                                                            else {

                                                                if (results1.length > 0) {
                                                                    mm.sendDynamicEmail(11, results[0].ID, 'supportkey')
                                                                }

                                                                if (results2.length > 0) {
                                                                    var CONTENTSID = 'HXea7e5dba6c6ccaaafe15a629b01ea262'
                                                                    var BODY = JSON.stringify({
                                                                        '1': BOOKING_CODE,
                                                                        '2': `"${data[0].TOTAL_AMOUNT.toString() * 100}"`,
                                                                        '3': FORMATTED_DATE,
                                                                        '4': data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                    })
                                                                    console.log("BODY", BODY)
                                                                    if (USER_MOBILE_NUMBER) {

                                                                        // mm.sendWASMS(USER_MOBILE_NUMBER, BODY, CONTENTSID, data[0].EVENT_ID, data[0].VENUE_ID, data[0].SHOW_DATE, data[0].SHOW_TIME, data[0].USER_ID, (error, resultswsms) => {
                                                                        //     if (error) {
                                                                        //         console.error("Error sending Message:", err);
                                                                        //     }
                                                                        //     else {

                                                                        //         console.log("Message sent successfully:", resultswsms);
                                                                        //     }
                                                                        // })
                                                                    }
                                                                }
                                                                mm.commitConnection(connection)
                                                                res.send({
                                                                    code: 200,
                                                                    message: "success",
                                                                });
                                                            }
                                                        });
                                                    }
                                                });
                                            }
                                        });
                                    }
                                });
                            }
                        });


                    }
                    else {
                        res.send({
                            code: 400,
                            message: refund.error.description,
                        });
                    }
                }
                else {
                    res.send({
                        code: 400,
                        message: "Transaction id and amount not found ",
                    });
                }
            }
        })


    } catch (error) {
        console.error("error", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.resendEmailComment = (req, res) => {
    var USER_ID = req.body.USER_ID;
    var EMAIL_ID = req.body.EMAIL_ID;
    var REMARK = req.body.REMARK;
    var supportKey = req.headers['supportkey']; //Supportkey ;

    try {
        mm.executeQueryData(`SELECT * FROM  user_master where EMAIL_ID=? AND ID<>?`, [EMAIL_ID, USER_ID], supportKey, (error, resultRole) => {
            if (error) {
                console.log(error)
                res.send({
                    "code": 400,
                    "message": "Failed to save user information..."
                });
            }
            else {
                if (resultRole.length > 0) {
                    res.send({
                        "code": 301,
                        "message": "Mail already exist",
                    });
                }
                else {
                    mm.executeQueryData(`update  user_master set EMAIL_ID=?, REMARK=? WHERE  ID=?`, [EMAIL_ID,REMARK, USER_ID], supportKey, (error, resultRole) => {
                        if (error) {
                            console.log(error)
                            res.send({
                                "code": 400,
                                "message": "Failed to save user information..."
                            });
                        }
                        else {
                            // mm.sendDynamicEmail(7, USER_ID, supportKey)
                            res.send({
                                "code": 200,
                                "message": "Mail send succesfully",
                            });
                        }
                    });
                }

            }
        });
    } catch (error) {
        console.log(error)
        res.send({
            "code": 500,
            "message": "Something went wrong",
        });
    }

}

exports.resendEmail = (req, res) => {
    var USER_ID = req.body.USER_ID;
    var EMAIL_ID = req.body.EMAIL_ID;
    var REMARK = req.body.REMARK;
    var supportKey = req.headers['supportkey']; //Supportkey ;

    try {
        mm.executeQueryData(`SELECT * FROM  user_master where EMAIL_ID=? AND ID<>?`, [EMAIL_ID, USER_ID], supportKey, (error, resultRole) => {
            if (error) {
                console.log(error)
                res.send({
                    "code": 400,
                    "message": "Failed to save user information..."
                });
            }
            else {
                if (resultRole.length > 0) {
                    res.send({
                        "code": 301,
                        "message": "Mail already exist",
                    });
                }
                else {
                    mm.executeQueryData(`update  user_master set EMAIL_ID=?, REMARK=? WHERE  ID=?`, [EMAIL_ID,REMARK, USER_ID], supportKey, (error, resultRole) => {
                        if (error) {
                            console.log(error)
                            res.send({
                                "code": 400,
                                "message": "Failed to save user information..."
                            });
                        }
                        else {
                            mm.sendDynamicEmail(7, USER_ID, supportKey)
                            res.send({
                                "code": 200,
                                "message": "Mail send succesfully",
                            });
                        }
                    });
                }

            }
        });
    } catch (error) {
        console.log(error)
        res.send({
            "code": 500,
            "message": "Something went wrong",
        });
    }

}

exports.createComment = (req, res) => {
    var data = reqData(req);
    const errors = validationResult(req);
    var deviceid = req.headers['deviceid'];
    var supportKey = req.headers['supportkey'];
    var roleData = req.body.ROLE_DATA;
    var theatreData = req.body.THEATRE_ID;
    if (data.ROLE_ID == 11) {
        data.PASSWORD = md5("12345678");
    }
    else {
        data.PASSWORD = md5(data.PASSWORD);

    }

    var connection = mm.openConnection()
    if (!errors.isEmpty()) {
        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    } else {
        try {
            mm.executeDML('select * from user_master where EMAIL_ID=?', data.EMAIL_ID, supportKey, connection, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to save user information..."
                    });
                } else {
                    if (results.length > 0) {
                        mm.commitConnection(connection);
                        res.send({
                            "code": 301,
                            "message": "Email already exist",
                        });
                    }
                    else {
                        mm.executeDML('INSERT INTO ' + userMaster + ' SET ?', data, supportKey, connection, (error, results) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                mm.rollbackConnection(connection);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save user information..."
                                });
                            } else {
                                if (data.ROLE_ID === 3) {
                                    var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,CLIENT_ID) VALUES ?`
                                    var recordData = []
                                    for (let index = 0; index < roleData.length; index++) {
                                        const roles = roleData[index];
                                        var rec = [results.insertId, roles, data.CLIENT_ID];
                                        recordData.push(rec)
                                    }
                                    mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                        if (error) {
                                            console.log(error)
                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                            mm.rollbackConnection(connection);
                                            res.send({
                                                "code": 400,
                                                "message": "Failed to save user information..."
                                            });
                                        }
                                        else {
                                            var recordData1 = []
                                            for (let index = 0; index < theatreData.length; index++) {
                                                const theatreId = theatreData[index];
                                                var rec2 = [results.insertId, theatreId, data.CLIENT_ID];
                                                recordData1.push(rec2)
                                            }
                                            mm.executeDML("DELETE FROM user_theatre_mapping where THEATRE_ID IN (?) and USER_ID = ?;INSERT INTO user_theatre_mapping (USER_ID,THEATRE_ID,CLIENT_ID) VALUES ?", [theatreData, results.insertId, recordData1], supportKey, connection, (error, resultRole) => {
                                                if (error) {
                                                    console.log(error)
                                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                    mm.rollbackConnection(connection);
                                                    res.send({
                                                        "code": 400,
                                                        "message": "Failed to save user information..."
                                                    });
                                                }
                                                else {

                                                    mm.commitConnection(connection);
                                                    res.send({
                                                        "code": 200,
                                                        "message": "User information saved successfully...",
                                                    });
                                                }
                                            })
                                        }
                                    });
                                } else {
                                    if (roleData && roleData.length > 0) {
                                        var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,CLIENT_ID) VALUES ?`
                                        var recordData = []
                                        for (let index = 0; index < roleData.length; index++) {
                                            const roles = roleData[index];
                                            var rec = [results.insertId, roles, data.CLIENT_ID];
                                            recordData.push(rec)
                                        }
                                        mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                            if (error) {
                                                console.log(error)
                                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                mm.rollbackConnection(connection);
                                                res.send({
                                                    "code": 400,
                                                    "message": "Failed to save user information..."
                                                });
                                            }
                                            else {
                                                if (data.ROLE_ID == 11) {
                                                    // mm.sendDynamicEmail(7, results.insertId, supportKey)
                                                }
                                                mm.commitConnection(connection);
                                                res.send({
                                                    "code": 200,
                                                    "message": "User information saved successfully...",
                                                });
                                            }
                                        });
                                    }
                                    else {
                                        if (data.ROLE_ID == 11) {
                                            // mm.sendDynamicEmail(7, results.insertId, supportKey)
                                        }
                                        mm.commitConnection(connection);
                                        res.send({
                                            "code": 200,
                                            "message": "User information saved successfully...",
                                        });
                                    }
                                }
                            }
                        });
                    }
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
            console.log(error)
        }
    }
}

exports.createold = (req, res) => {
    var data = reqData(req);
    const errors = validationResult(req);
    var deviceid = req.headers['deviceid'];
    var supportKey = req.headers['supportkey'];
    var roleData = req.body.ROLE_DATA;
    var theatreData = req.body.THEATRE_ID;
    if (data.ROLE_ID == 11) {
        data.PASSWORD = md5("12345678");
    }
    else {
        data.PASSWORD = md5(data.PASSWORD);

    }

    var connection = mm.openConnection()
    if (!errors.isEmpty()) {
        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    } else {
        try {
            mm.executeDML('select * from user_master where EMAIL_ID=?', data.EMAIL_ID, supportKey, connection, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to save user information..."
                    });
                } else {
                    if (results.length > 0) {
                        mm.commitConnection(connection);
                        res.send({
                            "code": 301,
                            "message": "Email already exist",
                        });
                    }
                    else {
                        mm.executeDML('INSERT INTO ' + userMaster + ' SET ?', data, supportKey, connection, (error, results) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                mm.rollbackConnection(connection);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save user information..."
                                });
                            } else {
                                if (data.ROLE_ID === 3) {
                                    var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,CLIENT_ID) VALUES ?`
                                    var recordData = []
                                    for (let index = 0; index < roleData.length; index++) {
                                        const roles = roleData[index];
                                        var rec = [results.insertId, roles, data.CLIENT_ID];
                                        recordData.push(rec)
                                    }
                                    mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                        if (error) {
                                            console.log(error)
                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                            mm.rollbackConnection(connection);
                                            res.send({
                                                "code": 400,
                                                "message": "Failed to save user information..."
                                            });
                                        }
                                        else {
                                            var recordData1 = []
                                            for (let index = 0; index < theatreData.length; index++) {
                                                const theatreId = theatreData[index];
                                                var rec2 = [results.insertId, theatreId, data.CLIENT_ID];
                                                recordData1.push(rec2)
                                            }
                                            mm.executeDML("DELETE FROM user_theatre_mapping where THEATRE_ID IN (?) and USER_ID = ?;INSERT INTO user_theatre_mapping (USER_ID,THEATRE_ID,CLIENT_ID) VALUES ?", [theatreData, results.insertId, recordData1], supportKey, connection, (error, resultRole) => {
                                                if (error) {
                                                    console.log(error)
                                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                    mm.rollbackConnection(connection);
                                                    res.send({
                                                        "code": 400,
                                                        "message": "Failed to save user information..."
                                                    });
                                                }
                                                else {

                                                    mm.commitConnection(connection);
                                                    res.send({
                                                        "code": 200,
                                                        "message": "User information saved successfully...",
                                                    });
                                                }
                                            })
                                        }
                                    });
                                } else {
                                    if (roleData && roleData.length > 0) {
                                        var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,CLIENT_ID) VALUES ?`
                                        var recordData = []
                                        for (let index = 0; index < roleData.length; index++) {
                                            const roles = roleData[index];
                                            var rec = [results.insertId, roles, data.CLIENT_ID];
                                            recordData.push(rec)
                                        }
                                        mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                            if (error) {
                                                console.log(error)
                                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                mm.rollbackConnection(connection);
                                                res.send({
                                                    "code": 400,
                                                    "message": "Failed to save user information..."
                                                });
                                            }
                                            else {
                                                if (data.ROLE_ID == 11) {
                                                    mm.sendDynamicEmail(7, results.insertId, supportKey)
                                                }
                                                mm.commitConnection(connection);
                                                res.send({
                                                    "code": 200,
                                                    "message": "User information saved successfully...",
                                                });
                                            }
                                        });
                                    }
                                    else {
                                        if (data.ROLE_ID == 11) {
                                            mm.sendDynamicEmail(7, results.insertId, supportKey)
                                        }
                                        mm.commitConnection(connection);
                                        res.send({
                                            "code": 200,
                                            "message": "User information saved successfully...",
                                        });
                                    }
                                }
                            }
                        });
                    }
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
            console.log(error)
        }
    }
}

exports.create = (req, res) => {
    var data = reqData(req);
    const errors = validationResult(req);
    var deviceid = req.headers['deviceid'];
    var supportKey = req.headers['supportkey'];
    var roleData = req.body.ROLE_DATA;
    var theatreData = req.body.THEATRE_ID;
    if (data.ROLE_ID == 11 || data.ROLE_ID) {
        data.PASSWORD = md5("12345678");
    }
    else {
        data.PASSWORD = md5(data.PASSWORD);

    }

    var connection = mm.openConnection()
    if (!errors.isEmpty()) {
        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    } else {
        try {
            mm.executeDML('select * from user_master where EMAIL_ID=?', data.EMAIL_ID, supportKey, connection, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to save user information..."
                    });
                } else {
                    if (results.length > 0) {
                        mm.commitConnection(connection);
                        res.send({
                            "code": 301,
                            "message": "Email already exist",
                        });
                    }
                    else {
                        mm.executeDML('INSERT INTO ' + userMaster + ' SET ?', data, supportKey, connection, (error, results) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                mm.rollbackConnection(connection);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save user information..."
                                });
                            } else {
                                if (data.ROLE_ID === 3) {
                                    var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,CLIENT_ID) VALUES ?`
                                    var recordData = []
                                    for (let index = 0; index < roleData.length; index++) {
                                        const roles = roleData[index];
                                        var rec = [results.insertId, roles, data.CLIENT_ID];
                                        recordData.push(rec)
                                    }
                                    mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                        if (error) {
                                            console.log(error)
                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                            mm.rollbackConnection(connection);
                                            res.send({
                                                "code": 400,
                                                "message": "Failed to save user information..."
                                            });
                                        }
                                        else {
                                            var recordData1 = []
                                            for (let index = 0; index < theatreData.length; index++) {
                                                const theatreId = theatreData[index];
                                                var rec2 = [results.insertId, theatreId, data.CLIENT_ID];
                                                recordData1.push(rec2)
                                            }
                                            mm.executeDML("DELETE FROM user_theatre_mapping where THEATRE_ID IN (?) and USER_ID = ?;INSERT INTO user_theatre_mapping (USER_ID,THEATRE_ID,CLIENT_ID) VALUES ?", [theatreData, results.insertId, recordData1], supportKey, connection, (error, resultRole) => {
                                                if (error) {
                                                    console.log(error)
                                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                    mm.rollbackConnection(connection);
                                                    res.send({
                                                        "code": 400,
                                                        "message": "Failed to save user information..."
                                                    });
                                                }
                                                else {

                                                    mm.commitConnection(connection);
                                                    res.send({
                                                        "code": 200,
                                                        "message": "User information saved successfully...",
                                                    });
                                                }
                                            })
                                        }
                                    });
                                } else {
                                    if (roleData && roleData.length > 0) {
                                        var inserQuery = `INSERT INTO user_role_mapping(USER_ID,ROLE_ID,CLIENT_ID) VALUES ?`
                                        var recordData = []
                                        for (let index = 0; index < roleData.length; index++) {
                                            const roles = roleData[index];
                                            var rec = [results.insertId, roles, data.CLIENT_ID];
                                            recordData.push(rec)
                                        }
                                        mm.executeDML(inserQuery, [recordData], supportKey, connection, (error, resultRole) => {
                                            if (error) {
                                                console.log(error)
                                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
                                                mm.rollbackConnection(connection);
                                                res.send({
                                                    "code": 400,
                                                    "message": "Failed to save user information..."
                                                });
                                            }
                                            else {
                                                if (data.ROLE_ID == 11 || data.ROLE_ID == 14) {
                                                    mm.sendDynamicEmail(7, results.insertId, supportKey)
                                                }
                                                mm.commitConnection(connection);
                                                res.send({
                                                    "code": 200,
                                                    "message": "User information saved successfully...",
                                                });
                                            }
                                        });
                                    }
                                    else {
                                       if (data.ROLE_ID == 11 || data.ROLE_ID == 14)  {
                                            mm.sendDynamicEmail(7, results.insertId, supportKey)
                                        }
                                        mm.commitConnection(connection);
                                        res.send({
                                            "code": 200,
                                            "message": "User information saved successfully...",
                                        });
                                    }
                                }
                            }
                        });
                    }
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey, supportKey, deviceid);
            console.log(error)
        }
    }
}

exports.refundBaseAmount = async (req, res) => {
    try {
        var supportKey = req.headers['supportkey'];
        const ID = req.body.ID
        const REASON = req.body.REASON
        const USER_MOBILE_NUMBER = req.body.USER_MOBILE_NUMBER
        const BOOKING_CODE = req.body.BOOKING_CODE
        const date = new Date();
        const options = {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        };
        const connection = mm.openConnection()

        mm.executeDML('select * from user_ticket_booking where ID=?', [ID], supportKey, connection, async (err, data) => {
            if (err) {
                console.log(err)
                mm.rollbackConnection(err)
                res.send({
                    code: 400,
                    message: "failed to update details",
                });
            }
            else {
                const FORMATTED_DATE = date.toLocaleString('en-GB', options);
                if (data[0].TRANSACTION_ID && data[0].AMOUNT) {
                    const refund = await razorpay.payments.refund(data[0].TRANSACTION_ID, {
                        amount: data[0].AMOUNT.toString(), // convert to paise
                        notes: {
                            reason: REASON
                        }
                    });
                    if (refund.entity == 'refund') {
                        var PAYMENT_METHOD = data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                        mm.executeDML(`update user_ticket_booking set IS_REFUNDED=?,REFUND_AMOUNT=?,REFUND_REASON=?,REFUND_REQUESTED_DATETIME=?,RAZ_REFUND_ID=? WHERE ID=?`, ['I', data[0].AMOUNT, REASON, mm.getSystemDate(), refund.id, data[0].ID], supportKey, connection, (err, results) => {
                            if (err) {
                                console.log(err)
                                mm.rollbackConnection(err)
                                res.send({
                                    code: 400,
                                    message: "failed to update details",
                                });
                            }
                            else {
                                mm.executeDML(`update event_ticket_bokking_details set PAYMENT_METHOD=?,REFUNDED_DATE=?,REFUNDED_AMOUNT=? WHERE BOOKING_ID=?`, [PAYMENT_METHOD, mm.getSystemDate(), data[0].AMOUNT.toString() * 100, ID], supportKey, connection, (err, results) => {
                                    if (err) {
                                        console.log(err)
                                        mm.rollbackConnection(err)
                                        res.send({
                                            code: 400,
                                            message: "failed to update details",
                                        });
                                    }
                                    else {
                                        mm.executeDML(`select * from event_ticket_bokking_details  WHERE BOOKING_ID=?`, [ID], supportKey, connection, (err, results) => {
                                            if (err) {
                                                console.log(err)
                                                mm.rollbackConnection(err)
                                                res.send({
                                                    code: 400,
                                                    message: "failed to update details",
                                                });
                                            }
                                            else {
                                                mm.executeDML(`select * from member_email_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [results[0].USER_ID], supportKey, connection, (err, results1) => {
                                                    if (err) {
                                                        console.log(err)
                                                        mm.rollbackConnection(err)
                                                        res.send({
                                                            code: 400,
                                                            message: "failed to update details",
                                                        });
                                                    }
                                                    else {
                                                        mm.executeDML(`select * from member_whatsapp_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [results[0].USER_ID], supportKey, connection, (err, results2) => {
                                                            if (err) {
                                                                console.log(err)
                                                                mm.rollbackConnection(err)
                                                                res.send({
                                                                    code: 400,
                                                                    message: "failed to update details",
                                                                });
                                                            }
                                                            else {
                                                                if (results1.length > 0) {
                                                                    mm.sendDynamicEmail(11, results[0].ID, 'supportkey')
                                                                }

                                                                if (results2.length > 0) {
                                                                    var CONTENTSID = 'HXea7e5dba6c6ccaaafe15a629b01ea262'
                                                                    var BODY = JSON.stringify({
                                                                        '1': BOOKING_CODE,
                                                                        '2': `"${data[0].AMOUNT.toString() * 100}"`,
                                                                        '3': FORMATTED_DATE,
                                                                        '4': data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                    })
                                                                    if (USER_MOBILE_NUMBER) {
                                                                        mm.sendWASMS(USER_MOBILE_NUMBER, BODY, CONTENTSID, data[0].EVENT_ID, data[0].VENUE_ID, data[0].SHOW_DATE, data[0].SHOW_TIME, data[0].USER_ID, (error, resultswsms) => {
                                                                            if (error) {
                                                                                console.error("Error sending Message:", error);
                                                                            }
                                                                            else {
                                                                                console.log("Message sent successfully:", resultswsms);
                                                                            }
                                                                        })
                                                                    }
                                                                }
                                                                mm.commitConnection(connection)
                                                                res.send({
                                                                    code: 200,
                                                                    message: "success",
                                                                });
                                                            }
                                                        });
                                                    }
                                                });
                                            }
                                        });
                                    }
                                });
                            }
                        });
                    }
                    else {
                        res.send({
                            code: 400,
                            message: refund.error.description,
                        });
                    }
                }
                else {
                    res.send({
                        code: 400,
                        message: "Transaction id and amount not found ",
                    });
                }
            }
        })
    } catch (error) {
        console.error("error", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.refundFullAmount = async (req, res) => {
    try {
        var supportKey = req.headers['supportkey'];
        const ID = req.body.ID
        const REASON = req.body.REASON
        const USER_MOBILE_NUMBER = req.body.USER_MOBILE_NUMBER
        const BOOKING_CODE = req.body.BOOKING_CODE
        const date = new Date();
        const options = {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        };

        const connection = mm.openConnection()

        mm.executeDML('select * from user_ticket_booking where ID=?', [ID], supportKey, connection, async (err, data) => {
            if (err) {
                console.log(err)
                mm.rollbackConnection(err)
                res.send({
                    code: 400,
                    message: "failed to update details",
                });
            }
            else {
                const FORMATTED_DATE = date.toLocaleString('en-GB', options);

                if (data[0].TRANSACTION_ID && data[0].TOTAL_AMOUNT) {
                    const refund = await razorpay.payments.refund(data[0].TRANSACTION_ID, {
                        amount: data[0].TOTAL_AMOUNT.toString() * 100, // convert to paise
                        notes: {
                            reason: REASON
                        }
                    });
                    if (refund.entity = 'refund') {
                        const connection = mm.openConnection()
                        mm.executeDML(`update user_ticket_booking set IS_REFUNDED=?,REFUND_AMOUNT=?,REFUND_REASON=?,REFUND_REQUESTED_DATETIME=?,RAZ_REFUND_ID=? WHERE ID=?`, ['I', data[0].AMOUNT, REASON, mm.getSystemDate(), refund.id, data[0].ID], supportKey, connection, (err, results) => {
                            if (err) {
                                console.log(err)
                                mm.rollbackConnection(err)
                                res.send({
                                    code: 400,
                                    message: "failed to update details",
                                });
                            }
                            else {
                                mm.executeDML(`update event_ticket_bokking_details set PAYMENT_METHOD=?,REFUNDED_DATE=?,REFUNDED_AMOUNT=? WHERE BOOKING_ID=?`, [data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online', mm.getSystemDate(), data[0].TOTAL_AMOUNT.toString(), ID], supportKey, connection, (err, results) => {
                                    if (err) {
                                        console.log(err)
                                        mm.rollbackConnection(err)
                                        res.send({
                                            code: 400,
                                            message: "failed to update details",
                                        });
                                    }
                                    else {
                                        mm.executeDML(`select * from event_ticket_bokking_details  WHERE BOOKING_ID=?`, [ID], supportKey, connection, (err, results) => {
                                            if (err) {
                                                console.log(err)
                                                mm.rollbackConnection(err)
                                                res.send({
                                                    code: 400,
                                                    message: "failed to update details",
                                                });
                                            }
                                            else {
                                                mm.executeDML(`select * from member_email_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [data[0].USER_ID], supportKey, connection, (err, results1) => {
                                                    if (err) {
                                                        console.log(err)
                                                        mm.rollbackConnection(err)
                                                        res.send({
                                                            code: 400,
                                                            message: "failed to update details",
                                                        });
                                                    }
                                                    else {
                                                        mm.executeDML(`select * from member_whatsapp_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [data[0].USER_ID], supportKey, connection, (err, results2) => {
                                                            if (err) {
                                                                console.log(err)
                                                                mm.rollbackConnection(err)
                                                                res.send({
                                                                    code: 400,
                                                                    message: "failed to update details",
                                                                });
                                                            }
                                                            else {

                                                                if (results1.length > 0) {
                                                                    mm.sendDynamicEmail(11, results[0].ID, 'supportkey')
                                                                }

                                                                if (results2.length > 0) {
                                                                    var CONTENTSID = 'HXea7e5dba6c6ccaaafe15a629b01ea262'
                                                                    var BODY = JSON.stringify({
                                                                        '1': BOOKING_CODE,
                                                                        '2': `"${data[0].TOTAL_AMOUNT.toString() * 100}"`,
                                                                        '3': FORMATTED_DATE,
                                                                        '4': data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                    })
                                                                    console.log("BODY", BODY)
                                                                    if (USER_MOBILE_NUMBER) {

                                                                        mm.sendWASMS(USER_MOBILE_NUMBER, BODY, CONTENTSID, data[0].EVENT_ID, data[0].VENUE_ID, data[0].SHOW_DATE, data[0].SHOW_TIME, data[0].USER_ID, (error, resultswsms) => {
                                                                            if (error) {
                                                                                console.error("Error sending Message:", err);
                                                                            }
                                                                            else {

                                                                                console.log("Message sent successfully:", resultswsms);
                                                                            }
                                                                        })
                                                                    }
                                                                }
                                                                mm.commitConnection(connection)
                                                                res.send({
                                                                    code: 200,
                                                                    message: "success",
                                                                });
                                                            }
                                                        });
                                                    }
                                                });
                                            }
                                        });
                                    }
                                });
                            }
                        });


                    }
                    else {
                        res.send({
                            code: 400,
                            message: refund.error.description,
                        });
                    }
                }
                else {
                    res.send({
                        code: 400,
                        message: "Transaction id and amount not found ",
                    });
                }
            }
        })


    } catch (error) {
        console.error("error", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};




exports.getUnmappedScheduledEvents = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            USER_ID,
            ORGANISER_ID,
            CATEGORY_ID,
            ROLE_ID
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? "DESC" : "ASC";
        const start = (pageIndex - 1) * pageSize;

        const supportKey = req.headers['supportkey'];

        mm.executeQueryData(
            "SELECT EVENT_SCHEDULE_ID FROM user_event_mapping WHERE USER_ID = ?",
            [USER_ID],
            supportKey,
            async (err, mappedRows) => {
                if (err) {
                    return res.status(500).json({
                        code: 500,
                        message: "Error fetching mapped events",
                        error: err.message
                    });
                }

                const mappedIds = mappedRows.map(row => row.EVENT_SCHEDULE_ID);

                let query = `SELECT * FROM event_ticket_booking WHERE 1`;

                if (mappedIds.length > 0) {
                    query += ` AND EVENT_DETAILS_ID NOT IN (${mappedIds.map(id => `'${id}'`).join(",")})`;
                }

                query += ` ORDER BY ${sortKey} ${sortOrder}`;

                mm.executeQueryData(query, [], supportKey, async (err, bookingRows) => {
                    if (err) {
                        return res.status(500).json({
                            code: 500,
                            message: "Error fetching ticket bookings",
                            error: err.message
                        });
                    }
                    const eventDetailsIds = bookingRows.map(row => row.EVENT_DETAILS_ID);
                    const uniqueEventDetailsIds = [...new Set(eventDetailsIds.map(id => new mongoose.Types.ObjectId(id)))];

                    // Step 3: Fetch eventDetails from Mongo
                    const eventDetailsDocs = await eventScheduleDetails.find({
                        _id: { $in: uniqueEventDetailsIds }
                    });

                    const eventDetailsMap = {};
                    for (const detail of eventDetailsDocs) {
                        eventDetailsMap[detail._id.toString()] = detail;
                    }

                    const eventIds = eventDetailsDocs.map(ed => ed.EVENT_ID);
                    const eventMasterDocs = await event.find({
                        _id: { $in: [...new Set(eventIds)] }
                    });

                    const eventMasterMap = {};
                    for (const master of eventMasterDocs) {
                        eventMasterMap[master._id.toString()] = master;
                    }

                    const venueIds = eventDetailsDocs.map(ed => ed.VENUE_ID);
                    const venueDocs = await venue.find({
                        _id: { $in: [...new Set(venueIds)] }
                    });

                    const venueMap = {};
                    for (const venue of venueDocs) {
                        venueMap[venue._id.toString()] = venue;
                    }

                    // Step 4: Compose final enriched response
                    let finalData = bookingRows.map(row => {
                        const eventDetail = eventDetailsMap[row.EVENT_DETAILS_ID];
                        const eventMaster = eventDetail ? eventMasterMap[eventDetail.EVENT_ID] : null;
                        const venue = eventDetail ? venueMap[eventDetail.VENUE_ID] : null;

                        return {
                            _id: row.ID,
                            EVENT_DETAILS_ID: row.EVENT_DETAILS_ID,
                            EVENT_ID: eventDetail?.EVENT_ID || null,
                            EVENT_NAME: eventMaster?.EVENT_NAME || null,
                            EVENT_IMAGE: eventMaster?.EVENT_IMAGE || null,
                            CATEGORY_ID: eventMaster?.CATEGORY_ID || null,
                            CATEGORY_NAME: eventMaster?.CATEGORY_NAME || null,
                            ORGANISER_ID: eventMaster?.ORGANISER_ID || null,
                            VENUE_ID: eventDetail?.VENUE_ID || null,
                            VENUE_NAME: venue?.VENUE_NAME || null,
                            VENUE_CITY: eventDetail?.VENUE_CITY || null,
                            SHOW_DATE: eventDetail?.SHOW_DATE || null,
                            SHOW_TIME: eventDetail?.SHOW_TIME || null
                        };
                    });
                    //console.log("finalData", finalData)
                    if (CATEGORY_ID) {
                        finalData = finalData.filter(item => item.CATEGORY_ID === CATEGORY_ID);
                    }

                    if (ORGANISER_ID && ROLE_ID != 2) {
                        finalData = finalData.filter(item => item.ORGANISER_ID === ORGANISER_ID);
                    }

                    if (searchValue && searchFields.length > 0) {
                        const lowerSearch = searchValue.toLowerCase();
                        finalData = finalData.filter(item =>
                            searchFields.some(field =>
                                (item[field] || '').toString().toLowerCase().includes(lowerSearch)
                            )
                        );
                    }

                    res.status(200).json({
                        code: 200,
                        message: "Success",
                        count: finalData.length,
                        data: finalData
                    });
                });
            }
        );
    } catch (error) {
        console.error("Error in getUnmappedScheduledEvents:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong",
            error: error.message
        });
    }
};
