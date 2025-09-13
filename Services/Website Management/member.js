const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const jwt = require('jsonwebtoken');
const { connect, connection } = require('mongoose');
const https = require('https');

const applicationkey = process.env.APPLICATION_KEY;

var member = "member_master";
var viewMember = "view_" + member;

var additionalMemberInfo = "additional_member_info";
var viewAdditionalMemberInfo = "view_" + additionalMemberInfo;

function reqData(req) {

    var data = {
        NAME: req.body.NAME,
        EMAIL_ID: req.body.EMAIL_ID,
        MOBILE_NO: req.body.MOBILE_NO,
        BIRTH_DATE: req.body.BIRTH_DATE,
        GENDER: req.body.GENDER,
        MARITAL_STATUS: req.body.MARITAL_STATUS,
        PROFILE_IMAGE: req.body.PROFILE_IMAGE,
        PREFERED_LANGUAGES: req.body.PREFERED_LANGUAGES,
        LAST_LOCATION: req.body.LAST_LOCATION,
        STATUS: req.body.STATUS ? '1' : '0',
        IS_MOBILE_VERIFIED: req.body.IS_MOBILE_VERIFIED ? '1' : '0',
        IS_EMAIL_VERIFIED: req.body.IS_EMAIL_VERIFIED ? '1' : '0',
        //CREATED_AT: req.body.CREATED_AT,
        // LAST_UPDATED_AT: req.body.LAST_UPDATED_AT,
        LAST_LOGIN: req.body.LAST_LOGIN,
        LONGITUDE: req.body.LONGITUDE,
        LATITUDE: req.body.LATITUDE,
        ADDRESS_LINE_1: req.body.ADDRESS_LINE_1,
        ADDRESS_LINE_2: req.body.ADDRESS_LINE_2,
        CITY_ID: req.body.CITY_ID,
        PINCODE: req.body.PINCODE,
        IS_REGISTERED: req.body.IS_REGISTERED ? '1' : '0',
        CLIENT_ID: req.body.CLIENT_ID,
        PREFERED_GENRES: req.body.PREFERED_GENRES,
        PREFERED_CATEGORIES: req.body.PREFERED_CATEGORIES,
    }
    return data;
}

exports.validate = function () {
    return [
        body('NAME').exists(),
        body('EMAIL_ID').exists(),
        body('MOBILE_NO').exists(),
        body('PASSWORD').exists(),
        body('BIRTH_DATE').exists(),
        body('GENDER').exists(),
        body('MARITAL_STATUS').exists(),
        body('PROFILE_IMAGE').exists(),
        body('PREFERED_LANGUAGES').exists(),
        body('LOCATION').exists(),
        body('LAST_UPDATED_AT').exists(),
        body('LAST_LOGIN').exists(),
        body('SOCIAL_LOGIN_TYPE').exists(),
        body('SOCIAL_LOGIN_ID').exists(),
        body('LONGITUDE').exists(),
        body('LATITUDE').exists(),
        body('ADDRESS_LINE_1').exists(),
        body('ADDRESS_LINE_2').exists(),
        body('CITY').exists(),
        body('PINCODE').exists(),
        body('ID').optional(),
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
    var supportKey = req.headers['supportkey'];
    try {

        if (IS_FILTER_WRONG == "0") {
            mm.executeQuery('select count(*) as cnt from ' + viewMember + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get members count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewMember + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get member information."
                            });
                        }
                        else {
                            res.status(200).json({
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
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
}

exports.create = (req, res) => {

    var data = reqData(req);
    const errors = validationResult(req);
    var supportKey = req.headers['supportkey'];

    if (!errors.isEmpty()) {

        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData('INSERT INTO ' + member + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save member information..."
                    });
                }
                else {
                    console.log(results);
                    res.send({
                        "code": 200,
                        "message": "Member information saved successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
                code: 500,
                message: "Something went wrong."
            });
        }
    }
}

exports.update = (req, res) => {

    const errors = validationResult(req);
    var data = reqData(req);
    var supportKey = req.headers['supportkey'];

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
    }
    else {
        try {
            mm.executeQueryData(`UPDATE ` + member + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to update member information."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "Member information updated successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
                code: 500,
                message: "Something went wrong."
            });
        }
    }
}

function generateToken(memberId, res, memberData, VALUE, connection) {
    const systemDate = mm.getSystemDate();
    const supportKey = '123456';

    const data = { MEMBER_ID: memberId };

    jwt.sign({ data }, process.env.SECRET, { expiresIn: '1d' }, (error, token) => {
        if (error) {
            console.log("token error", error);
            return res.send({
                code: 500,
                message: "Token generation failed"
            });
        }

        const memberDetails = {
            MEMBER_ID: memberData[0].ID,
            NAME: memberData[0].NAME,
            EMAIL_ID: memberData[0].EMAIL_ID,
            MOBILE_NO: memberData[0].MOBILE_NO,
            GENDER: memberData[0].GENDER,
            LAST_LOCATION_NAME: memberData[0].LAST_LOCATION_NAME,
            LAST_LOCATION: memberData[0].LAST_LOCATION
        };

        // mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?)`, [memberId, 'Login', null, 'Success', systemDate, 1], supportKey, connection, (error) => {
        //     if (error) {
        //         mm.rollbackConnection(connection);
        //         return res.send({
        //             code: 400,
        //             message: `Failed to store logs...`
        //         });
        //     }

            mm.commitConnection(connection);
        res.send({
            code: 200,
            message: "Logged in successfully...",
            data: [{
                token: token,
                memberData: memberData
            }]
        });
    });
    //});
}

exports.profileVerifyOTP3 = (req, res) => {
    const VALUE = req.body.VALUE;
    const OTP = req.body.OTP;
    const TYPE = req.body.TYPE; // 'M' for Mobile, 'E' for Email
    const ID = req.body.ID;
    const MEMBER_ID = req.body.MEMBER_ID;

    const systemDate = mm.getSystemDate();
    const supportKey = req.headers['supportkey'];
    const label = TYPE === 'M' ? 'Mobile Number' : 'Email';

    try {
        const connection = mm.openConnection();
        mm.executeDML('SELECT OTP, ID FROM registration_otp_details WHERE TYPE = ? AND TYPE_VALUE = ? ORDER BY ID DESC LIMIT 1', [TYPE, VALUE], supportKey, connection, (error, results2) => {
            if (error) {
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                logMemberAction(null, 'OTP_Verify', label, 'Failed', 'DB error fetching OTP', systemDate, CLIENT_ID, supportKey, connection);
                mm.rollbackConnection(connection);
                return res.send({
                    code: 400,
                    message: "Failed to verify OTP."
                });
            }

            if (results2.length > 0) {
                if (results2[0].OTP == OTP) {
                    mm.executeDML('UPDATE registration_otp_details SET IS_VERIFIED=?, VERIFICATION_DATETIME=? WHERE ID = ?', ["1", systemDate, results2[0].ID], supportKey, connection, (error) => {
                        if (error) {
                            mm.rollbackConnection(connection);
                            return res.send({
                                code: 400,
                                message: `Failed to verify ${label}.`
                            });
                        }

                        const updateQuery = TYPE === 'M'
                            ? `UPDATE registration_attempt_details SET IS_MOBILE_VERIFIED = ?, MOBILE_VERIFICATION_DATETIME = ? WHERE ID = ?`
                            : `UPDATE registration_attempt_details SET IS_EMAIL_VERIFIED = ?, EMAIL_VERIFICATION_DATETIME = ?, IS_REGISTERED = ? WHERE ID = ?`;

                        const updateData = TYPE === 'M'
                            ? [1, systemDate, ID]
                            : [1, systemDate, 1, ID];

                        mm.executeDML(updateQuery, updateData, supportKey, connection, (error) => {
                            if (error) {
                                mm.rollbackConnection(connection);
                                return res.send({
                                    code: 400,
                                    message: `Failed to verify ${label}.`
                                });
                            }

                            mm.executeDML('SELECT * FROM member_master WHERE ID = ?', [MEMBER_ID], supportKey, connection, (error, checkMemberData) => {
                                if (error || checkMemberData.length === 0) {
                                    mm.rollbackConnection(connection);
                                    return res.send({
                                        code: 404,
                                        message: `Member Data Not Found...`
                                    });
                                }

                                const updateMemberQuery = TYPE === 'M'
                                    ? `UPDATE member_master SET IS_MOBILE_VERIFIED = ? WHERE ID = ?`
                                    : `UPDATE member_master SET IS_EMAIL_VERIFIED = ? WHERE ID = ?`;

                                mm.executeDML(updateMemberQuery, [1, checkMemberData[0].ID], supportKey, connection, (error) => {
                                    if (error) {
                                        mm.rollbackConnection(connection);
                                        return res.send({
                                            code: 400,
                                            message: `Failed to verify ${label}.`
                                        });
                                    }

                                    logMemberAction(MEMBER_ID, 'OTP_Verify', label, 'Success', null, systemDate, 1, supportKey, connection);
                                    mm.commitConnection(connection);
                                    return res.send({
                                        code: 200,
                                        message: `${label} Verified Successfully...`
                                    });
                                });
                            });
                        });
                    });
                } else {
                    logMemberAction(MEMBER_ID, 'OTP_Verify', label, 'Failed', 'Invalid OTP', systemDate, 1, supportKey, connection);
                    mm.rollbackConnection(connection);
                    return res.send({
                        code: 404,
                        message: `Invalid OTP for ${label}.`
                    });
                }
            } else {
                logMemberAction(MEMBER_ID, 'OTP_Verify', label, 'Failed', 'OTP not found or expired', systemDate, 1, supportKey, connection);
                mm.rollbackConnection(connection);
                return res.send({
                    code: 404,
                    message: `The OTP you entered is invalid or the ${label} has been changed. Please request a new OTP and try again.`
                });
            }
        });
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        const connection = null;
        logMemberAction(MEMBER_ID, 'OTP_Verify', label, 'Failed', 'Unhandled Exception', systemDate, 1, supportKey, connection);
        return res.send({
            code: 500,
            message: "Internal Server Error"
        });
    }
};

function logMemberAction(memberId, actionType, otpPurpose, status, failureReason, createdAt, clientId, supportKey, connection) {
    const sql = `INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`;
    const values = [memberId, actionType, otpPurpose, status, failureReason, createdAt, clientId];

    mm.executeDML(sql, values, supportKey, connection, (err) => {
        if (err) console.error("Failed to log member action:", err);
    });
}

exports.logout = (req, res) => {
    const VALUE = req.body.VALUE;
    const supportKey = req.headers['supportkey'];
    const CLIENT_ID = 1;
    const systemDate = mm.getSystemDate();

    try {
        const connection = mm.openConnection();
        mm.executeDML('SELECT * FROM member_master WHERE MOBILE_NO = ? OR EMAIL_ID = ? LIMIT 1', [VALUE, VALUE], supportKey, connection, async (error, results) => {
            if (error) {
                console.log(error);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                logMemberAction(null, 'Logout', null, 'Failed', 'DB error while fetching member', systemDate, CLIENT_ID, supportKey, connection);
                mm.rollbackConnection(connection);
                return res.send({
                    code: 400,
                    message: "Failed to get member data..."
                });
            }

            if (results.length > 0) {
                const memberId = results[0].ID;

                try {
                    logMemberAction(memberId, 'Logout', null, 'Success', null, systemDate, CLIENT_ID, supportKey, connection);
                    mm.commitConnection(connection);
                    return res.send({
                        code: 200,
                        message: "Logout Successfully..."
                    });
                } catch (logErr) {
                    console.log(logErr);
                    mm.rollbackConnection(connection);
                    return res.send({
                        code: 400,
                        message: "Failed to store logout details..."
                    });
                }

            } else {
                logMemberAction(null, 'Logout', null, 'Failed', 'Member not found for logout', systemDate, CLIENT_ID, supportKey, connection);
                mm.commitConnection(connection);
                return res.send({
                    code: 404,
                    message: "Member Data Not Found..."
                });
            }
        }
        );
    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        const connection = null; // no DB connection available in this scope
        logMemberAction(null, 'Logout', null, 'Failed', 'Unhandled Exception occurred in logout', systemDate, CLIENT_ID, supportKey, connection);
        return res.send({
            code: 500,
            message: "Internal Server Error"
        });
    }
};

exports.verifyOTP3 = (req, res) => {

    const VALUE = req.body.VALUE;
    const OTP = req.body.OTP;
    const TYPE = req.body.TYPE; // 'M' for Mobile, 'E' for Email
    const ID = req.body.ID;
    const NAME = req.body.NAME;
    const SIGNIN_WITH = req.body.SIGNIN_WITH;

    const systemDate = mm.getSystemDate();
    const supportKey = req.headers['supportkey'];
    const label = TYPE === 'M' ? 'Mobile Number' : 'Email';

    try {
        if (VALUE && SIGNIN_WITH === 'Google' && TYPE === 'E') {

            const connection = mm.openConnection();

            mm.executeDML('SELECT * FROM view_member_master WHERE EMAIL_ID = ? OR MOBILE_NO = ?', [VALUE, VALUE], supportKey, connection, (error, checkMemberData) => {
                if (error) {
                    mm.rollbackConnection(connection);
                    return res.send({
                        code: 400,
                        message: `Failed to verify ${label}.`
                    });
                } else {
                    if (checkMemberData.length > 0) {
                        const member = checkMemberData[0];
                        const isNameMissing = member.NAME === null || member.NAME === undefined || member.NAME.trim() === '';

                        if (isNameMissing) {
                            const updateQuery = TYPE === 'E' ? 'UPDATE member_master SET NAME = ? where ID = ?' : 'UPDATE member_master SET NAME = ? where ID = ?';
                            const updateValue = [NAME, member.ID];
                            mm.executeDML(updateQuery, updateValue, supportKey, connection, (error, result1234589) => {
                                if (error) {
                                    console.log(error)
                                    mm.rollbackConnection(connection);
                                    return res.send({
                                        code: 400,
                                        message: `Failed to verify11 ${label}.`
                                    });
                                } else {
                                    generateToken(member.ID, res, checkMemberData, VALUE, connection);
                                }
                            });
                        } else {
                            generateToken(member.ID, res, checkMemberData, VALUE, connection);
                        }
                    } else {
                        const insertQuery = TYPE === 'E' ? 'INSERT INTO member_master (NAME,EMAIL_ID, CLIENT_ID, IS_REGISTERED, IS_EMAIL_VERIFIED, CREATED_AT, STATUS, LAST_LOGIN) VALUES (?,?, ?, ?, ?, ?, 1, ?)' : 'INSERT INTO member_master (NAME,MOBILE_NO, CLIENT_ID, IS_REGISTERED, IS_MOBILE_VERIFIED, CREATED_AT, STATUS, LAST_LOGIN) VALUES (?,?, ?, ?, ?, ?, 1, ?)';
                        const insertValues = [NAME, VALUE, 1, 1, 1, systemDate, systemDate];

                        mm.executeDML(insertQuery, insertValues, supportKey, connection, (error, result1234) => {
                            if (error) {
                                console.log(error)
                                mm.rollbackConnection(connection);
                                return res.send({
                                    code: 400,
                                    message: `Failed to verify11 ${label}.`
                                });
                            } else {
                                mm.executeDML('SELECT * FROM view_member_master WHERE EMAIL_ID = ? OR MOBILE_NO = ?', [VALUE, VALUE], supportKey, connection, (error, findMemberData) => {
                                    if (error) {
                                        mm.rollbackConnection(connection);
                                        return res.send({
                                            code: 400,
                                            message: `Failed to verify ${label}.`
                                        });
                                    } else {
                                        mm.executeDML(`INSERT INTO member_email_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, NEWSLETTER_OPTION, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                            if (error) {
                                                console.log(error)
                                                mm.rollbackConnection(connection);
                                                return res.send({
                                                    code: 400,
                                                    message: `Failed to add email preferences...`
                                                });
                                            } else {
                                                mm.executeDML(`INSERT INTO member_in_app_preferences (MEMBER_ID, BOOKING_STATUS, EVENT_REMINDER, PAYMENT_FOLLOWUP, EVENT_ANNOUNCEMENT_CHANGES, PROMO_ALERTS, FEEDBACK_REQUEST, INVITE_FROM_ORGANIZER, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertInAppPreferences) => {
                                                    if (error) {
                                                        console.log(error)
                                                        mm.rollbackConnection(connection);
                                                        return res.send({
                                                            code: 400,
                                                            message: `Failed to add in app preferences...`
                                                        });
                                                    } else {
                                                        mm.executeDML(`INSERT INTO member_push_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDER, PAYMENT_FAILURE_ALERT, EVENT_CHANGE_NOTIFICATION, PROMOTION_OFFERS, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertPushPreferences) => {
                                                            if (error) {
                                                                console.log(error)
                                                                mm.rollbackConnection(connection);
                                                                return res.send({
                                                                    code: 400,
                                                                    message: `Failed to add push preferences ${label}.`
                                                                });
                                                            } else {
                                                                mm.executeDML(`INSERT INTO member_sms_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                                                    if (error) {
                                                                        console.log(error)
                                                                        mm.rollbackConnection(connection);
                                                                        return res.send({
                                                                            code: 400,
                                                                            message: `Failed to add email preferences...`
                                                                        });
                                                                    } else {
                                                                        mm.executeDML(`INSERT INTO member_whatsapp_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                                                            if (error) {
                                                                                console.log(error)
                                                                                mm.rollbackConnection(connection);
                                                                                return res.send({
                                                                                    code: 400,
                                                                                    message: `Failed to add email preferences...`
                                                                                });
                                                                            } else {
                                                                                generateToken(findMemberData[0].ID, res, findMemberData, VALUE, connection);
                                                                                mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                                                                                    [findMemberData[0].ID, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Success', '', systemDate, 1], supportKey, connection, () => { });
                                                                            }
                                                                        });
                                                                    }
                                                                });
                                                            }
                                                        });
                                                    }
                                                })
                                            }
                                        });
                                    }
                                });
                            }
                        });
                    }
                }
            });
        } else {
            const connection = mm.openConnection();
            mm.executeDML('SELECT OTP, ID FROM registration_otp_details WHERE TYPE = ? AND TYPE_VALUE = ? ORDER BY ID DESC LIMIT 1', [TYPE, VALUE], supportKey, connection, (error, results2) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [null, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Failed', 'DB error fetching OTP', systemDate, 1], supportKey, connection, () => { });
                    mm.rollbackConnection(connection);
                    return res.send({
                        code: 400,
                        message: "Failed to verify OTP."
                    });
                } else {
                    if (results2.length > 0) {
                        if (results2[0].OTP == OTP) {
                            mm.executeDML(`UPDATE registration_otp_details SET IS_VERIFIED = ?, STATUS = 'V', VERIFICATION_DATETIME = ? WHERE ID = ?`, ["1", systemDate, results2[0].ID], supportKey, connection, (error) => {
                                if (error) {
                                    mm.rollbackConnection(connection);
                                    return res.send({
                                        code: 400,
                                        message: `Failed to verify ${label}.`
                                    });
                                } else {
                                    const updateQuery = TYPE === 'M' ? `UPDATE registration_attempt_details SET IS_MOBILE_VERIFIED = ?, MOBILE_VERIFICATION_DATETIME = ? WHERE ID = ?` : `UPDATE registration_attempt_details SET IS_EMAIL_VERIFIED = ?, EMAIL_VERIFICATION_DATETIME = ?, IS_REGISTERED = ? WHERE ID = ?`;
                                    const updateData = TYPE === 'M' ? [1, systemDate, ID] : [1, systemDate, 1, ID];

                                    mm.executeDML(updateQuery, updateData, supportKey, connection, (error, result123) => {
                                        if (error) {
                                            mm.rollbackConnection(connection);
                                            return res.send({
                                                code: 400,
                                                message: `Failed to verify ${label}.`
                                            });
                                        } else {
                                            mm.executeDML('SELECT * FROM view_member_master WHERE EMAIL_ID = ? OR MOBILE_NO = ?', [VALUE, VALUE], supportKey, connection, (error, checkMemberData) => {
                                                if (error) {
                                                    mm.rollbackConnection(connection);
                                                    return res.send({
                                                        code: 400,
                                                        message: `Failed to verify ${label}.`
                                                    });
                                                } else {
                                                    if (checkMemberData.length > 0) {
                                                        const member = checkMemberData[0];
                                                        const isNameMissing = member.NAME === null || member.NAME === undefined || member.NAME.trim() === '';

                                                        if (isNameMissing) {
                                                            const updateQuery = TYPE === 'E' ? 'UPDATE member_master SET NAME = ? where ID = ?' : 'UPDATE member_master SET NAME = ? where ID = ?';
                                                            const updateValue = [NAME, member.ID];
                                                            mm.executeDML(updateQuery, updateValue, supportKey, connection, (error, result1234589) => {
                                                                if (error) {
                                                                    console.log(error)
                                                                    mm.rollbackConnection(connection);
                                                                    return res.send({
                                                                        code: 400,
                                                                        message: `Failed to verify11 ${label}.`
                                                                    });
                                                                } else {
                                                                    generateToken(member.ID, res, checkMemberData, VALUE, connection);
                                                                }
                                                            });
                                                        } else {
                                                            generateToken(member.ID, res, checkMemberData, VALUE, connection);
                                                        }
                                                    } else {
                                                        const insertQuery = TYPE === 'E' ? 'INSERT INTO member_master (NAME,EMAIL_ID, CLIENT_ID, IS_REGISTERED, IS_EMAIL_VERIFIED, CREATED_AT, STATUS) VALUES (?,?, ?, ?, ?, ?, 1)' : 'INSERT INTO member_master (NAME,MOBILE_NO, CLIENT_ID, IS_REGISTERED, IS_MOBILE_VERIFIED, CREATED_AT, STATUS) VALUES (?,?, ?, ?, ?, ?, 1)';
                                                        const insertValues = [NAME, VALUE, 1, 1, 1, systemDate];

                                                        mm.executeDML(insertQuery, insertValues, supportKey, connection, (error, result1234) => {
                                                            if (error) {
                                                                console.log(error)
                                                                mm.rollbackConnection(connection);
                                                                return res.send({
                                                                    code: 400,
                                                                    message: `Failed to verify11 ${label}.`
                                                                });
                                                            } else {
                                                                mm.executeDML('SELECT * FROM view_member_master WHERE EMAIL_ID = ? OR MOBILE_NO = ?', [VALUE, VALUE], supportKey, connection, (error, findMemberData) => {
                                                                    if (error) {
                                                                        mm.rollbackConnection(connection);
                                                                        return res.send({
                                                                            code: 400,
                                                                            message: `Failed to verify ${label}.`
                                                                        });
                                                                    } else {
                                                                        mm.executeDML(`INSERT INTO member_email_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, NEWSLETTER_OPTION, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                                                            if (error) {
                                                                                console.log(error)
                                                                                mm.rollbackConnection(connection);
                                                                                return res.send({
                                                                                    code: 400,
                                                                                    message: `Failed to add email preferences...`
                                                                                });
                                                                            } else {
                                                                                mm.executeDML(`INSERT INTO member_in_app_preferences (MEMBER_ID, BOOKING_STATUS, EVENT_REMINDER, PAYMENT_FOLLOWUP, EVENT_ANNOUNCEMENT_CHANGES, PROMO_ALERTS, FEEDBACK_REQUEST, INVITE_FROM_ORGANIZER, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertInAppPreferences) => {
                                                                                    if (error) {
                                                                                        console.log(error)
                                                                                        mm.rollbackConnection(connection);
                                                                                        return res.send({
                                                                                            code: 400,
                                                                                            message: `Failed to add in app preferences...`
                                                                                        });
                                                                                    } else {
                                                                                        mm.executeDML(`INSERT INTO member_push_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDER, PAYMENT_FAILURE_ALERT, EVENT_CHANGE_NOTIFICATION, PROMOTION_OFFERS, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertPushPreferences) => {
                                                                                            if (error) {
                                                                                                console.log(error)
                                                                                                mm.rollbackConnection(connection);
                                                                                                return res.send({
                                                                                                    code: 400,
                                                                                                    message: `Failed to add push preferences ${label}.`
                                                                                                });
                                                                                            } else {
                                                                                                mm.executeDML(`INSERT INTO member_sms_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                                                                                    if (error) {
                                                                                                        console.log(error)
                                                                                                        mm.rollbackConnection(connection);
                                                                                                        return res.send({
                                                                                                            code: 400,
                                                                                                            message: `Failed to add email preferences...`
                                                                                                        });
                                                                                                    } else {
                                                                                                        mm.executeDML(`INSERT INTO member_whatsapp_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                                                                                            if (error) {
                                                                                                                console.log(error)
                                                                                                                mm.rollbackConnection(connection);
                                                                                                                return res.send({
                                                                                                                    code: 400,
                                                                                                                    message: `Failed to add email preferences...`
                                                                                                                });
                                                                                                            } else {
                                                                                                                generateToken(findMemberData[0].ID, res, findMemberData, VALUE, connection);
                                                                                                                mm.executeQueryData(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                                                                                                                    [results2[0].ID, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Success', '', systemDate, 1], supportKey, () => { });
                                                                                                            }
                                                                                                        })
                                                                                                    }
                                                                                                })
                                                                                            }
                                                                                        });
                                                                                    }
                                                                                })
                                                                            }
                                                                        });
                                                                    }
                                                                });
                                                            }
                                                        });
                                                    }
                                                }
                                            });
                                        }
                                    });
                                }
                            });
                        } else {
                            mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [null, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Failed', 'Invalid OTP', systemDate, 1], supportKey, connection, () => { });
                            mm.commitConnection(connection);
                            return res.send({
                                code: 404,
                                message: `Invalid OTP for ${label}.`
                            });
                        }
                    } else {
                        mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [null, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Failed', 'OTP not found or expired', systemDate, 1], supportKey, connection, () => { });
                        mm.commitConnection(connection);
                        return res.send({
                            code: 404,
                            message: `The OTP you entered is invalid or the ${label} has been changed. Please request a new OTP and try again.`
                        });
                    }
                }
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        mm.executeQueryData(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [null, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Failed', 'Unhandled Exception', systemDate, 1], supportKey, () => { });
        return res.send({
            code: 500,
            message: "Internal Server Error"
        });
    }
};

exports.createOrGetMember = (req, res) => {

    var data = reqData(req);

    const errors = validationResult(req);

    var supportKey = req.headers['supportkey'];


    if (!errors.isEmpty()) {

        return res.send({

            code: 422,

            message: errors.errors

        });

    }



    // Step 1: Get mobile and otp from request data

    const mobileNo = req.body.MOBILE_NO;

    const otp = req.body.OTP;

    const type = req.body.TYPE



    if (!mobileNo || !otp || !type) {

        return res.send({

            code: 400,

            message: "Mobile number and OTP are required."

        });

    }



    try {

        // Step 2: Verify OTP from your OTP table (assume table name: otp_verification)

        let otpQuery = `SELECT ID, OTP FROM registration_otp_details WHERE TYPE = ? AND TYPE_VALUE = ? ORDER BY ID DESC LIMIT 1`;

        mm.executeQueryData(otpQuery, [type, mobileNo], supportKey, (otpError, otpResults) => {

            if (otpError) {

                logger.error(`${supportKey} OTP verification failed: ${JSON.stringify(otpError)}`, applicationkey);

                return res.send({

                    code: 301,

                    message: "Invalid or expired OTP."

                });

            } else {

                if (otpResults[0].OTP == otp) {

                    let checkQuery = `SELECT ID FROM ${member} WHERE MOBILE_NO = ?`;

                    mm.executeQueryData(checkQuery, [mobileNo], supportKey, (checkError, checkResults) => {

                        if (checkError) {

                            logger.error(`${supportKey} Member check failed: ${JSON.stringify(checkError)}`, applicationkey);

                            return res.send({

                                code: 400,

                                message: "Failed to check member..."

                            });

                        }



                        if (checkResults.length > 0) {

                            return res.send({

                                code: 301,

                                message: "Member already exists.",

                                memberId: checkResults[0].ID

                            });

                        } else {

                            // Step 4: Create new member

                            mm.executeQueryData(`INSERT INTO ${member} SET ?`, data, supportKey, (insertError, insertResults) => {

                                if (insertError) {

                                    logger.error(`${supportKey} Member insert failed: ${JSON.stringify(insertError)}`, applicationkey);

                                    return res.send({

                                        code: 400,

                                        message: "Failed to save member information..."

                                    });

                                } else {

                                    return res.send({

                                        code: 200,

                                        message: "New member created successfully.",

                                        memberId: insertResults.insertId

                                    });

                                }

                            });

                        }

                    });

                } else {

                    return res.send({

                        code: 404,

                        message: "Invalid OTP",

                    });

                }

            }

        });

    } catch (error) {

        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);

        return res.send({

            code: 500,

            message: "Something went wrong."

        });

    }

};

exports.createAdditionalMember = (req, res) => {
    const supportKey = req.headers['supportkey'];
    const IS_ADDITIONAL_INFO = req.body.IS_ADDITIONAL_INFO;
    const MEMBER_ID = req.body.MEMBER_ID;
    const ADDITIONAL_MEMBER_NAME = req.body.ADDITIONAL_MEMBER_NAME;
    const ADDITIONAL_MEMBER_EMAIL = req.body.ADDITIONAL_MEMBER_EMAIL;
    const ADDITIONAL_MEMBER_MOBILE = req.body.ADDITIONAL_MEMBER_MOBILE;
    const CLIENT_ID = req.body.CLIENT_ID
    try {
        if (!IS_ADDITIONAL_INFO) {
            return res.send({
                code: 301,
                message: "First need to login...",
            });
        }

        // Step 1: Check for existing record
        const checkQuery = `SELECT * FROM ${additionalMemberInfo} WHERE MEMBER_ID = ? AND ADDITIONAL_MEMBER_MOBILE = ?`;
        mm.executeQueryData(checkQuery, [MEMBER_ID, ADDITIONAL_MEMBER_MOBILE], supportKey, (checkErr, existingRecords) => {
            if (checkErr) {
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(checkErr)}`, applicationkey);
                console.log(checkErr);
                return res.send({
                    code: 500,
                    message: "Error checking existing member."
                });
            }

            if (existingRecords && existingRecords.length > 0) {
                return res.send({
                    code: 200,
                    message: "Additional member with this mobile number already exists for the given MEMBER_ID."
                });
            }

            // Step 2: Proceed with insert if not exists
            const insertQuery = `INSERT INTO ${additionalMemberInfo} (MEMBER_ID, ADDITIONAL_MEMBER_NAME, ADDITIONAL_MEMBER_EMAIL, ADDITIONAL_MEMBER_MOBILE,CLIENT_ID) VALUES (?, ?, ?, ?,?)`;
            mm.executeQueryData(insertQuery, [MEMBER_ID, ADDITIONAL_MEMBER_NAME, ADDITIONAL_MEMBER_EMAIL, ADDITIONAL_MEMBER_MOBILE,CLIENT_ID], supportKey, (insertErr, results) => {
                if (insertErr) {
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(insertErr)}`, applicationkey);
                    console.log(insertErr);
                    return res.send({
                        code: 400,
                        message: "Failed to save member information..."
                    });
                }

                return res.send({
                    code: 200,
                    message: "Additional Member information saved successfully..."
                });
            });
        });

    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

function sendOtpWA(TYPE, TYPE_VALUE, subject, body, OTP, USER_NAME, template, supportKey, callback) {
    var systemDate = mm.getSystemDate();
    var subject = "Your OTP for Ticket Khidakee Registration Verification"
    var otpText1
    if (TYPE == "M") {
        otpText1 = `'${OTP}'`;
    } else {
        otpText1 = `  <!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Your Ticket Khidkee Login OTP</title>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600&display=swap" rel="stylesheet">
<style>
    body {
      font-family: 'Poppins', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      background-color: #f2f4f8;
      padding: 20px;
      color: #333;
      font-size: 14px;
    }
    .container {a
      max-width: 600px;
      margin: auto;
      background: #ffffff;
      padding: 30px;
      border-radius: 10px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
    }
    .logo {
      text-align: center;
      margin-bottom: 20px;
    }
    .logo img {
      height: 60px;
    }
    h2 {
      color: #007bff;
      text-align: center;
      font-weight: 600;
    }
    .otp-box {
      font-size: 26px;
      font-weight: 600;
      color: #2c3e50;
      text-align: center;
      padding: 20px;
      border: 2px dashed #007bff;
      margin: 20px 0;
      background-color: #e9f5ff;
      border-radius: 8px;
      letter-spacing: 2px;
    }
    .highlight {
      color: #d9534f;
      font-weight: 600;
    }
    ul {
      padding-left: 20px;
    }
    .footer {
      margin-top: 30px;
      font-size: 14px;
      color: #666;
      line-height: 1.6;
    }
</style>
</head>
<body>
<div class="container">
<!-- Heading -->
<h2>🔐 Your Ticket Khidakee Login OTP</h2>
<!-- Greeting -->
<p>Dear <strong>Member</strong>,</p>
<!-- OTP Message -->
<p>We received a request to log in to your <strong>Ticket Khidakee</strong> account. Your One-Time Password (OTP) is:</p>
<!-- OTP Code -->
<div class="otp-box">${OTP}</div>
<!-- Warning -->
    Please <span class="highlight">do not share</span> this code with anyone.</p>
<!-- Contact Info -->
<p>If you did not request this OTP, please ignore this message.</p>
<!-- Footer -->
<div class="footer">
<p>Thank you,
<strong>GTT Data Solutions Ltd.</strong>
</div>
</div>
</body>
</html>
`;

    }
    var otpSendStatus = "S";
    mm.executeQueryData(`INSERT INTO registration_otp_details(TYPE, TYPE_VALUE, OTP, OTP_MESSAGE, REQUESTED_DATETIME, CLIENT_ID, STATUS, IS_VERIFIED, OTP_TYPE) values(?,?,?,?,?,?,?,?,?)`, [TYPE, TYPE_VALUE, OTP, otpText1, systemDate, 1, 'P', '0', 'L'], supportKey, (error, insertOtpDetails) => {
        if (error) {
            callback(error);
        }
        else {
			const VID = insertOtpDetails.insertId;
            /*sendSMSEmailWA(TYPE, TYPE_VALUE, subject, otpText1, template, supportKey, (error, results) => {
                if (error) {
                    callback(error);
                }
                else {
                    const VID = insertOtpDetails.insertId;
                    callback(null, VID);
                }
            });*/
			callback(null, VID);
        }
    });
}

exports.sendOTP3 = (req, res) => {
    var VALUE = req.body.VALUE;
    var TYPE = req.body.TYPE;
    var LOGGED_IN = req.body.LOGGED_IN;
	//var NAME=req.body.NAME;
    var systemDate = mm.getSystemDate();
    var supportKey = req.headers['supportkey'];
    //var OTP = Math.floor(100000 + Math.random() * 900000);
    const OTP = 123456;
    const template = 'Ticket Booking';

    const OTP_PURPOSE = TYPE === 'M' ? 'Mobile No. Verification' : 'Email Id Verification';

    const logMemberAction = (memberId, status, reason = '') => {
        if (LOGGED_IN === 1 && memberId) {
            mm.executeQueryData(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [memberId, 'OTP_Send', OTP_PURPOSE, status, reason, systemDate, 1],
                supportKey, (err) => {
                    if (err) {
                        console.log("Log insertion error:", err);
                        logger.error(`${supportKey} ${req.method} ${req.url} member_action_logs insert error: ${JSON.stringify(err)}`, applicationkey);
                    }
                }
            );
        }
    };

    try {
        let QUERY, data;

        if (TYPE === 'M') {
            QUERY = `INSERT INTO registration_attempt_details (MOBILE_NO, IS_MOBILE_VERIFIED, IS_REGISTERED, MOBILE_OTP) VALUES (?, ?, ?, ?)`;
            data = [VALUE, 0, 0, OTP];
        } else {
            QUERY = `INSERT INTO registration_attempt_details (EMAIL_ID, IS_EMAIL_VERIFIED, IS_REGISTERED, EMAIL_OTP) VALUES (?, ?, ?, ?)`;
            data = [VALUE, 0, 0, OTP];
        }

        mm.executeQueryData(QUERY, data, supportKey, (err, resultsOtp1) => {
            if (err) {
                console.log(err);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                return res.send({
                    code: 400,
                    message: "Failed to save registration information..."
                });
            }

            mm.executeQueryData(`SELECT * FROM member_master WHERE MOBILE_NO = ? OR EMAIL_ID = ? LIMIT 1`, [VALUE, VALUE], supportKey, (err, memberData) => {
                if (err) {
                    console.log(err);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                    return res.send({
                        code: 400,
                        message: "Failed to get member information..."
                    });
                }

                const member = memberData.length > 0 ? memberData[0] : null;
				const IS_NEW_MEMBER = !!member?.NAME;

                sendOtp(TYPE, VALUE, "OTP Verify", body, OTP, '', template, supportKey, (err, result) => {
                    const responseId = resultsOtp1.insertId;

                    if (err) {
                        console.log(err);
                        logMemberAction(member?.ID, 'Failed', 'Send OTP Failed');

                        return res.send({
                            code: 400,
                            message: "Failed to send OTP"
                        });
                    } else {
                        logMemberAction(member?.ID, 'Success');
                        return res.send({
                            code: 200,
                            responseId: responseId,
							IS_NEW_MEMBER:!IS_NEW_MEMBER,
                            message: "Otp successfully sent..."
                        });
                    }
                });
            });
        });

    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        return res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.profileOTP3 = (req, res) => {
    var VALUE = req.body.VALUE;
    var TYPE = req.body.TYPE;
    var LOGGED_IN = req.body.LOGGED_IN;
    var systemDate = mm.getSystemDate();
    var supportKey = req.headers['supportkey'];
    //var OTP = Math.floor(100000 + Math.random() * 900000);

    const OTP = 123456;
    const template = 'Ticket Booking';

    const OTP_PURPOSE = TYPE === 'M' ? 'Mobile No. Verification' : 'Email Id Verification';

    const logMemberAction = (memberId, status, reason = '') => {
        if (LOGGED_IN === 1 && memberId) {
            mm.executeQueryData(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [memberId, 'OTP_Send', OTP_PURPOSE, status, reason, systemDate, 1],
                supportKey, (err) => {
                    if (err) {
                        console.log("Log insertion error:", err);
                        logger.error(`${supportKey} ${req.method} ${req.url} member_action_logs insert error: ${JSON.stringify(err)}`, applicationkey);
                    }
                }
            );
        }
    };

    try {
        let QUERY, data, CHECK_QUERY;

        if (TYPE === 'M') {
            CHECK_QUERY = `select * from member_master where MOBILE_NO=? and STATUS=1 AND IS_MOBILE_VERIFIED=1`;
            QUERY = `INSERT INTO registration_attempt_details (MOBILE_NO, IS_MOBILE_VERIFIED, IS_REGISTERED, MOBILE_OTP) VALUES (?, ?, ?, ?)`;
            data = [VALUE, 0, 0, OTP];
        } else {
            QUERY = `INSERT INTO registration_attempt_details (EMAIL_ID, IS_EMAIL_VERIFIED, IS_REGISTERED, EMAIL_OTP) VALUES (?, ?, ?, ?)`;
            CHECK_QUERY = `select * from member_master where EMAIL_ID=? and STATUS=1 AND IS_EMAIL_VERIFIED=1`;
            data = [VALUE, 0, 0, OTP];
        }

        mm.executeQueryData(CHECK_QUERY, VALUE, supportKey, (err, result1) => {
            if (err) {
                console.log(err);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                return res.send({
                    code: 400,
                    message: "Failed to save registration information..."
                });
            }
            if (result1.length > 0) {
                if (TYPE == 'M') {
                    return res.send({
                        code: 301,
                        message: "Mobile number already exist"
                    });
                }
                else {
                    return res.send({
                        code: 301,
                        message: "Email already exist"
                    });
                }

            }

            mm.executeQueryData(QUERY, data, supportKey, (err, resultsOtp1) => {
                if (err) {
                    console.log(err);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                    return res.send({
                        code: 400,
                        message: "Failed to save registration information..."
                    });
                }

                mm.executeQueryData(`SELECT * FROM member_master WHERE MOBILE_NO = ? OR EMAIL_ID = ? LIMIT 1`, [VALUE, VALUE], supportKey, (err, memberData) => {
                    if (err) {
                        console.log(err);
                        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                        return res.send({
                            code: 400,
                            message: "Failed to get member information..."
                        });
                    }

                    const member = memberData.length > 0 ? memberData[0] : null;

                    sendOtp(TYPE, VALUE, "OTP Verify", body, OTP, '', template, supportKey, (err, result) => {
                        const responseId = resultsOtp1.insertId;

                        if (err) {
                            console.log(err);
                            logMemberAction(member?.ID, 'Failed', 'Send OTP Failed');

                            return res.send({
                                code: 400,
                                message: "Failed to send OTP"
                            });
                        } else {
                            logMemberAction(member?.ID, 'Success');
                            return res.send({
                                code: 200,
                                responseId: responseId,
                                message: "Otp successfully sent..."
                            });
                        }
                    });
                });
            });
        });

    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        return res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

function sendOtp(TYPE, TYPE_VALUE, subject, body, OTP, USER_NAME, template, supportKey, callback) {

    var systemDate = mm.getSystemDate();
    var subject = "Your OTP for Ticket Khidakee Registration Verification"
    var otpText1

    if (TYPE == "M") {
        otpText1 = `${OTP}`;
    } else {
        otpText1 = `  <p style="text-align: justify; font-size: 16px;"><strong>Dear User,</strong></p>

        <p style="text-align: justify; font-size: 14px;">
          Thank you for showing interest in <b>Ticket Khidakee</p>
		 <p> To complete your registration process, please use the One-Time Password (OTP) provided below:</p>
		
		<p><b>Your 6-digit OTP: ${OTP}</b></p>
		
		<p>Please enter this OTP in the verification section of the registration form.</p>

        <p style="text-align: justify; font-size: 14px;"><strong>Best Regards,<br>Ticket Khidakee Team. </strong> <br> 📞 +91 99703 76271 <br>📧 support@ticketkhidakee.com<br> 🌐 https://ticketkhidakee.com </p>`;
    }
    var otpSendStatus = "S";
    mm.executeQueryData(`INSERT INTO registration_otp_details(TYPE, TYPE_VALUE, OTP, OTP_MESSAGE, REQUESTED_DATETIME, CLIENT_ID, STATUS, IS_VERIFIED, OTP_TYPE) values(?,?,?,?,?,?,?,?,?)`, [TYPE, TYPE_VALUE, OTP, otpText1, systemDate, 1, 'P', '0', 'L'], supportKey, (error, insertOtpDetails) => {
        if (error) {
            callback(error);
        }
        else {
            if (TYPE == "M") {
                sendSMSEmailWA(TYPE, TYPE_VALUE, subject, otpText1, template, supportKey, (error, results) => {
                    if (error) {
                        callback(error);
                    }
                    else {
                        const VID = insertOtpDetails.insertId;
                        callback(null, VID);
                    }
                });
            } else {
                // console.log("insertOtpDetails.insertId",insertOtpDetails.insertId)
                //mm.sendDynamicEmail(15, insertOtpDetails.insertId, "supportkey")
                callback(null);
            }

            //});
        }
    });
}

exports.sendOTPWA3 = (req, res) => {
    var VALUE = req.body.VALUE;
    var TYPE = req.body.TYPE;
    var systemDate = mm.getSystemDate();
    var supportKey = req.headers['supportkey'];

    //var OTP = Math.floor(100000 + Math.random() * 900000);

    var OTP = 123456;

    const template = 'Ticket Booking';
    const OTP_PURPOSE = TYPE === 'M' ? 'Mobile No. Verification' : 'Email Id Verification';

    const logMemberAction = (memberId, status, reason = '') => {
        if (memberId) {
            mm.executeQueryData(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [memberId, 'OTP_Send', OTP_PURPOSE, status, reason, systemDate, 1],
                supportKey, (err) => {
                    if (err) {
                        console.log("Log insertion error:", err);
                        logger.error(`${supportKey} ${req.method} ${req.url} member_action_logs insert error: ${JSON.stringify(err)}`, applicationkey);
                    }
                }
            );
        }
    };

    try {
        let QUERY, data;
        if (TYPE === 'M') {
            QUERY = `INSERT INTO registration_attempt_details (MOBILE_NO, IS_MOBILE_VERIFIED, IS_REGISTERED, MOBILE_OTP) VALUES (?, ?, ?, ?)`;
            data = [VALUE, 0, 0, OTP];
        } else {
            QUERY = `INSERT INTO registration_attempt_details (EMAIL_ID, IS_EMAIL_VERIFIED, IS_REGISTERED, EMAIL_OTP) VALUES (?, ?, ?, ?)`;
            data = [VALUE, 0, 0, OTP];
        }

        mm.executeQueryData(QUERY, data, supportKey, (err, resultsOtp1) => {
            if (err) {
                console.log(err);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                return res.send({
                    code: 400,
                    message: "Failed to save registration information..."
                });
            }
            mm.executeQueryData(`SELECT * FROM member_master WHERE MOBILE_NO = ? OR EMAIL_ID = ? LIMIT 1`, [VALUE, VALUE], supportKey, (err, memberData) => {
                if (err) {
                    console.log(err);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                    return res.send({
                        code: 400,
                        message: "Failed to get member information..."
                    });
                }

                const member = memberData.length > 0 ? memberData[0] : null;
                sendOtpWA(TYPE, VALUE, "OTP Verify", body, OTP, '', template, supportKey, (err, result) => {
                    const responseId = resultsOtp1.insertId;
                    if (err) {
                        console.log(err);
                        logMemberAction(member?.ID, 'Failed', 'Send OTP Failed');
                        return res.send({
                            code: 400,
                            message: "Failed to send OTP"
                        });
                    } else {
                        logMemberAction(member?.ID, 'Success');
                        return res.send({
                            code: 200,
                            responseId: responseId,
                            message: "Otp successfully sent..."
                        });
                    }
                });
            });
        });
    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        return res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

function sendSMSEmail11(type, to, subject, body, template, supportKey, callback) {
    if (type == "M") {
        var wparams = [
            {
                "type": "body",
                "parameters": [
                    {
                        "type": "text",
                        "text": body
                    }
                ]
            },
            {
                "type": "button",
                "sub_type": "url",
                "index": "0",
                "parameters": [
                    {
                        "type": "text",
                        "text": body
                    }
                ]
            }
        ]

        /*mm.sendWAToolSMS(to, "genericotp1", wparams, 'en', (error, resultswsms) => {
            if (error) {
                console.log(error)
            }
            else {
                callback(null, { message: "sent" });
                console.log("SMS sent successfully", resultswsms);
            }
        })*/
		callback(null, { message: "sent" });
    } else if (type == "E") {
        let data = {
            USER_ID: '',
            TYPE: 'text',
            ATTACHMENT: '',
        }
        mm.sendEmail(to, subject, body, "", "", (error, results) => {
            if (error) {
                console.log(error);
                callback(null, results);
            } else {
                callback(null, { "message": "Sent" });
            }
        });
    }
};


function sendSMSEmailWA(type, to, subject, body, template, supportKey, callback) {
    if (type == "M") {
        // var wparams = [
        //     {
        //         "type": "body",
        //         "parameters": [
        //             {
        //                 "type": "text",
        //                 "text": body
        //             }
        //         ]
        //     },
        //     {
        //         "type": "button",
        //         "sub_type": "url",
        //         "index": "0",
        //         "parameters": [
        //             {
        //                 "type": "text",
        //                 "text": body
        //             }
        //         ]
        //     }
        // ]

        // mm.sendWAToolSMS(to, "genericotp1", wparams, 'en', (error, resultswsms) => {
        //     if (error) {
        //         console.log(error)
        //     }
        //     else {
        //         callback(null, { message: "sent" });
        //         console.log("SMS sent successfully", resultswsms);
        //     }
        // })

        var CONTENTSID = 'HX6e5707c21e8633a0f36c0fa886333ef6'
        var BODY = JSON.stringify({
            '1': body
        })
		callback(null, { "message": "Sent" });
        /*mm.sendWASMS(to, BODY, CONTENTSID,'','',null,null,'0', (error, resultswsms) => {
            if (error) {
                console.log(error)
                callback(null, resultswsms);
            }
            else {
                callback(null, { "message": "Sent" });
            }
        })*/
    } else if (type == "E") {
        let data = {
            USER_ID: '',
            TYPE: 'text',
            ATTACHMENT: '',
        }
		callback(null, { "message": "Sent" });
        /*mm.sendEmail(to, subject, body, "", "", supportKey, (error, results) => {
            if (error) {
                console.log(error);
                callback(null, results);
            } else {
                callback(null, { "message": "Sent" });
            }
        });*/
    }
};

function sendSMSEmailWA11(type, to, subject, body, template, supportKey, callback) {
    if (type == "M") {
        // var wparams = [
        //     {
        //         "type": "body",
        //         "parameters": [
        //             {
        //                 "type": "text",
        //                 "text": body
        //             }
        //         ]
        //     },
        //     {
        //         "type": "button",
        //         "sub_type": "url",
        //         "index": "0",
        //         "parameters": [
        //             {
        //                 "type": "text",
        //                 "text": body
        //             }
        //         ]
        //     }
        // ]

        // mm.sendWAToolSMS(to, "genericotp1", wparams, 'en', (error, resultswsms) => {
        //     if (error) {
        //         console.log(error)
        //     }
        //     else {
        //         callback(null, { message: "sent" });
        //         console.log("SMS sent successfully", resultswsms);
        //     }
        // })

        var CONTENTSID = 'HX6e5707c21e8633a0f36c0fa886333ef6'
        var BODY = JSON.stringify({
            '1': body
        })
		
		callback(null, { "message": "Sent" });
        /*mm.sendWASMS(to, BODY, CONTENTSID,'','',null,null,'0', (error, resultswsms) => {
            if (error) {
                console.log(error)
                callback(null, resultswsms);
            }
            else {
                callback(null, { "message": "Sent" });
            }
        })*/
    } else if (type == "E") {
        let data = {
            USER_ID: '',
            TYPE: 'text',
            ATTACHMENT: '',
        }
        mm.sendEmail(to, subject, body, "", "", supportKey, (error, results) => {
            if (error) {
                console.log(error);
                callback(null, results);
            } else {
                callback(null, { "message": "Sent" });
            }
        });
    }
};

// modified for rate limiting and CAPTCHA
exports.sendOTP1 = async (req, res) => {
    var VALUE = req.body.VALUE;
    var TYPE = req.body.TYPE;
    var LOGGED_IN = req.body.LOGGED_IN;
    var CAPTCHA_RESPONSE = req.body.CAPTCHA_RESPONSE;
    var systemDate = mm.getSystemDate();
    var supportKey = req.headers['supportkey'];
    const OTP = 123456; 
    // In production, use: Math.floor(100000 + Math.random() * 900000)
    const template = 'Ticket Booking';
    const OTP_PURPOSE = TYPE === 'M' ? 'Mobile No. Verification' : 'Email Id Verification';

    const logMemberAction = (memberId, status, reason = '') => {
        if (LOGGED_IN === 1 && memberId) {
            mm.executeQueryData(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [memberId, 'OTP_Send', OTP_PURPOSE, status, reason, systemDate, 1],
                supportKey, (err) => {
                    if (err) {
                        console.log("Log insertion error:", err);
                        logger.error(`${supportKey} ${req.method} ${req.url} member_action_logs insert error: ${JSON.stringify(err)}`, applicationkey);
                    }
                }
            );
        }
    };

    try {
        // Step 1: Verify CAPTCHA
        if (!CAPTCHA_RESPONSE) {
            return res.send({
                code: 400,
                message: "CAPTCHA verification required"
            });
        }

        const captchaValid = await verifyCaptcha(CAPTCHA_RESPONSE);
        if (!captchaValid) {
            logMemberAction(null, 'Failed', 'CAPTCHA verification failed');
            return res.send({
                code: 400,
                message: "Invalid CAPTCHA. Please try again."
            });
        }

        // Step 2: Check rate limit
        const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
        const oneHourAgoFormatted = oneHourAgo.toISOString().slice(0, 19).replace('T', ' ');
        
        mm.executeQueryData(
            `SELECT COUNT(*) as otpCount FROM registration_attempt_details 
             WHERE (MOBILE_NO = ? OR EMAIL_ID = ?) 
             AND CREATED_MODIFIED_DATE > ?`,
            [VALUE, VALUE, oneHourAgoFormatted],
            supportKey,
            (err, countResult) => {
                if (err) {
                    console.log(err);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                    return res.send({
                        code: 400,
                        message: "Failed to check OTP limit..."
                    });
                }

                const otpCount = countResult[0]?.otpCount || 0;
                
                if (otpCount >= 5) {
                    logMemberAction(null, 'Failed', 'OTP rate limit exceeded');
                    return res.send({
                        code: 300,
                        message: "Too many OTP requests. Please try again after some time."
                    });
                }

                // Step 3: Proceed with OTP generation if within limit
                let QUERY, data;

                if (TYPE === 'M') {
                    QUERY = `INSERT INTO registration_attempt_details (MOBILE_NO, IS_MOBILE_VERIFIED, IS_REGISTERED, MOBILE_OTP) VALUES (?, ?, ?, ?)`;
                    data = [VALUE, 0, 0, OTP];
                } else {
                    QUERY = `INSERT INTO registration_attempt_details (EMAIL_ID, IS_EMAIL_VERIFIED, IS_REGISTERED, EMAIL_OTP) VALUES (?, ?, ?, ?)`;
                    data = [VALUE, 0, 0, OTP];
                }

                mm.executeQueryData(QUERY, data, supportKey, (err, resultsOtp1) => {
                    if (err) {
                        console.log(err);
                        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                        return res.send({
                            code: 400,
                            message: "Failed to save registration information..."
                        });
                    }

                    mm.executeQueryData(`SELECT * FROM member_master WHERE MOBILE_NO = ? OR EMAIL_ID = ? LIMIT 1`, [VALUE, VALUE], supportKey, (err, memberData) => {
                        if (err) {
                            console.log(err);
                            logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                            return res.send({
                                code: 400,
                                message: "Failed to get member information..."
                            });
                        }

                        const member = memberData.length > 0 ? memberData[0] : null;
                        const IS_NEW_MEMBER = !!member?.NAME;

                        sendOtp(TYPE, VALUE, "OTP Verify", body, OTP, '', template, supportKey, (err, result) => {
                            const responseId = resultsOtp1.insertId;

                            if (err) {
                                console.log(err);
                                logMemberAction(member?.ID, 'Failed', 'Send OTP Failed');

                                return res.send({
                                    code: 400,
                                    message: "Failed to send OTP"
                                });
                            } else {
                                logMemberAction(member?.ID, 'Success');
                                return res.send({
                                    code: 200,
                                    responseId: responseId,
                                    IS_NEW_MEMBER: !IS_NEW_MEMBER,
                                    message: "Otp successfully sent..."
                                });
                            }
                        });
                    });
                });
            }
        );

    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        return res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.verifyOTP1 = (req, res) => {

    const VALUE = req.body.VALUE;
    const OTP = req.body.OTP;
    const TYPE = req.body.TYPE; // 'M' for Mobile, 'E' for Email
    const ID = req.body.ID;
    const NAME = req.body.NAME;
    const SIGNIN_WITH = req.body.SIGNIN_WITH;

    const systemDate = mm.getSystemDate();
    const supportKey = req.headers['supportkey'];
    const label = TYPE === 'M' ? 'Mobile Number' : 'Email';

    try {
         if (VALUE && SIGNIN_WITH === 'Google' && TYPE === 'E') {

            const connection = mm.openConnection();

            mm.executeDML('SELECT * FROM view_member_master WHERE EMAIL_ID = ? OR MOBILE_NO = ?', [VALUE, VALUE], supportKey, connection, (error, checkMemberData) => {
                if (error) {
                    mm.rollbackConnection(connection);
                    return res.send({
                        code: 400,
                        message: `Failed to verify ${label}.`
                    });
                } else {
                    if (checkMemberData.length > 0) {
                        const member = checkMemberData[0];
                        const isNameMissing = member.NAME === null || member.NAME === undefined || member.NAME.trim() === '';

                        if (isNameMissing) {
                            const updateQuery = TYPE === 'E' ? 'UPDATE member_master SET NAME = ? where ID = ?' : 'UPDATE member_master SET NAME = ? where ID = ?';
                            const updateValue = [NAME, member.ID];
                            mm.executeDML(updateQuery, updateValue, supportKey, connection, (error, result1234589) => {
                                if (error) {
                                    console.log(error)
                                    mm.rollbackConnection(connection);
                                    return res.send({
                                        code: 400,
                                        message: `Failed to verify11 ${label}.`
                                    });
                                } else {
                                    generateToken(member.ID, res, checkMemberData, VALUE, connection);
                                }
                            });
                        } else {
                            generateToken(member.ID, res, checkMemberData, VALUE, connection);
                        }
                    } else {
                        const insertQuery = TYPE === 'E' ? 'INSERT INTO member_master (NAME,EMAIL_ID, CLIENT_ID, IS_REGISTERED, IS_EMAIL_VERIFIED, CREATED_AT, STATUS, LAST_LOGIN) VALUES (?,?, ?, ?, ?, ?, 1, ?)' : 'INSERT INTO member_master (NAME,MOBILE_NO, CLIENT_ID, IS_REGISTERED, IS_MOBILE_VERIFIED, CREATED_AT, STATUS, LAST_LOGIN) VALUES (?,?, ?, ?, ?, ?, 1, ?)';
                        const insertValues = [NAME, VALUE, 1, 1, 1, systemDate, systemDate];

                        mm.executeDML(insertQuery, insertValues, supportKey, connection, (error, result1234) => {
                            if (error) {
                                console.log(error)
                                mm.rollbackConnection(connection);
                                return res.send({
                                    code: 400,
                                    message: `Failed to verify11 ${label}.`
                                });
                            } else {
                                mm.executeDML('SELECT * FROM view_member_master WHERE EMAIL_ID = ? OR MOBILE_NO = ?', [VALUE, VALUE], supportKey, connection, (error, findMemberData) => {
                                    if (error) {
                                        mm.rollbackConnection(connection);
                                        return res.send({
                                            code: 400,
                                            message: `Failed to verify ${label}.`
                                        });
                                    } else {
                                        mm.executeDML(`INSERT INTO member_email_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, NEWSLETTER_OPTION, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                            if (error) {
                                                console.log(error)
                                                mm.rollbackConnection(connection);
                                                return res.send({
                                                    code: 400,
                                                    message: `Failed to add email preferences...`
                                                });
                                            } else {
                                                mm.executeDML(`INSERT INTO member_in_app_preferences (MEMBER_ID, BOOKING_STATUS, EVENT_REMINDER, PAYMENT_FOLLOWUP, EVENT_ANNOUNCEMENT_CHANGES, PROMO_ALERTS, FEEDBACK_REQUEST, INVITE_FROM_ORGANIZER, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertInAppPreferences) => {
                                                    if (error) {
                                                        console.log(error)
                                                        mm.rollbackConnection(connection);
                                                        return res.send({
                                                            code: 400,
                                                            message: `Failed to add in app preferences...`
                                                        });
                                                    } else {
                                                        mm.executeDML(`INSERT INTO member_push_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDER, PAYMENT_FAILURE_ALERT, EVENT_CHANGE_NOTIFICATION, PROMOTION_OFFERS, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertPushPreferences) => {
                                                            if (error) {
                                                                console.log(error)
                                                                mm.rollbackConnection(connection);
                                                                return res.send({
                                                                    code: 400,
                                                                    message: `Failed to add push preferences ${label}.`
                                                                });
                                                            } else {
                                                                mm.executeDML(`INSERT INTO member_sms_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                                                    if (error) {
                                                                        console.log(error)
                                                                        mm.rollbackConnection(connection);
                                                                        return res.send({
                                                                            code: 400,
                                                                            message: `Failed to add email preferences...`
                                                                        });
                                                                    } else {
                                                                        mm.executeDML(`INSERT INTO member_whatsapp_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                                                            if (error) {
                                                                                console.log(error)
                                                                                mm.rollbackConnection(connection);
                                                                                return res.send({
                                                                                    code: 400,
                                                                                    message: `Failed to add email preferences...`
                                                                                });
                                                                            } else {
                                                                                generateToken(findMemberData[0].ID, res, findMemberData, VALUE, connection);
                                                                                mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                                                                                    [findMemberData[0].ID, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Success', '', systemDate, 1], supportKey, connection, () => { });
                                                                            }
                                                                        });
                                                                    }
                                                                });
                                                            }
                                                        });
                                                    }
                                                })
                                            }
                                        });
                                    }
                                });
                            }
                        });
                    }
                }
            });
        }  else {
            const connection = mm.openConnection();
            // MODIFIED: Add OTP expiration check (10 minutes)
            const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
            const tenMinutesAgoFormatted = tenMinutesAgo.toISOString().slice(0, 19).replace('T', ' ');
            
            mm.executeDML('SELECT OTP, ID, CREATED_MODIFIED_DATE FROM registration_otp_details WHERE TYPE = ? AND TYPE_VALUE = ? AND CREATED_MODIFIED_DATE > ? ORDER BY ID DESC LIMIT 1', 
                [TYPE, VALUE, tenMinutesAgoFormatted], supportKey, connection, (error, results2) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [null, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Failed', 'DB error fetching OTP', systemDate, 1], supportKey, connection, () => { });
                    mm.rollbackConnection(connection);
                    return res.send({
                        code: 400,
                        message: "Failed to verify OTP."
                    });
                } else {
                    if (results2.length > 0) {
                        if (results2[0].OTP == OTP) {
                            mm.executeDML(`UPDATE registration_otp_details SET IS_VERIFIED = ?, STATUS = 'V', VERIFICATION_DATETIME = ? WHERE ID = ?`, ["1", systemDate, results2[0].ID], supportKey, connection, (error) => {
                                if (error) {
                                    mm.rollbackConnection(connection);
                                    return res.send({
                                        code: 400,
                                        message: `Failed to verify ${label}.`
                                    });
                                } else {
                                    const updateQuery = TYPE === 'M' ? `UPDATE registration_attempt_details SET IS_MOBILE_VERIFIED = ?, MOBILE_VERIFICATION_DATETIME = ? WHERE ID = ?` : `UPDATE registration_attempt_details SET IS_EMAIL_VERIFIED = ?, EMAIL_VERIFICATION_DATETIME = ?, IS_REGISTERED = ? WHERE ID = ?`;
                                    const updateData = TYPE === 'M' ? [1, systemDate, ID] : [1, systemDate, 1, ID];

                                    mm.executeDML(updateQuery, updateData, supportKey, connection, (error, result123) => {
                                        if (error) {
                                            mm.rollbackConnection(connection);
                                            return res.send({
                                                code: 400,
                                                message: `Failed to verify ${label}.`
                                            });
                                        } else {
                                            mm.executeDML('SELECT * FROM view_member_master WHERE EMAIL_ID = ? OR MOBILE_NO = ?', [VALUE, VALUE], supportKey, connection, (error, checkMemberData) => {
                                                if (error) {
                                                    mm.rollbackConnection(connection);
                                                    return res.send({
                                                        code: 400,
                                                        message: `Failed to verify ${label}.`
                                                    });
                                                } else {
                                                    if (checkMemberData.length > 0) {
                                                        const member = checkMemberData[0];
                                                        const isNameMissing = member.NAME === null || member.NAME === undefined || member.NAME.trim() === '';

                                                        if (isNameMissing) {
                                                            const updateQuery = TYPE === 'E' ? 'UPDATE member_master SET NAME = ? where ID = ?' : 'UPDATE member_master SET NAME = ? where ID = ?';
                                                            const updateValue = [NAME, member.ID];
                                                            mm.executeDML(updateQuery, updateValue, supportKey, connection, (error, result1234589) => {
                                                                if (error) {
                                                                    console.log(error)
                                                                    mm.rollbackConnection(connection);
                                                                    return res.send({
                                                                        code: 400,
                                                                        message: `Failed to verify11 ${label}.`
                                                                    });
                                                                } else {
                                                                    generateToken(member.ID, res, checkMemberData, VALUE, connection);
                                                                }
                                                            });
                                                        } else {
                                                            generateToken(member.ID, res, checkMemberData, VALUE, connection);
                                                        }
                                                    } else {
                                                        const insertQuery = TYPE === 'E' ? 'INSERT INTO member_master (NAME,EMAIL_ID, CLIENT_ID, IS_REGISTERED, IS_EMAIL_VERIFIED, CREATED_AT, STATUS) VALUES (?,?, ?, ?, ?, ?, 1)' : 'INSERT INTO member_master (NAME,MOBILE_NO, CLIENT_ID, IS_REGISTERED, IS_MOBILE_VERIFIED, CREATED_AT, STATUS) VALUES (?,?, ?, ?, ?, ?, 1)';
                                                        const insertValues = [NAME, VALUE, 1, 1, 1, systemDate];

                                                        mm.executeDML(insertQuery, insertValues, supportKey, connection, (error, result1234) => {
                                                            if (error) {
                                                                console.log(error)
                                                                mm.rollbackConnection(connection);
                                                                return res.send({
                                                                    code: 400,
                                                                    message: `Failed to verify11 ${label}.`
                                                                });
                                                            } else {
                                                                mm.executeDML('SELECT * FROM view_member_master WHERE EMAIL_ID = ? OR MOBILE_NO = ?', [VALUE, VALUE], supportKey, connection, (error, findMemberData) => {
                                                                    if (error) {
                                                                        mm.rollbackConnection(connection);
                                                                        return res.send({
                                                                            code: 400,
                                                                            message: `Failed to verify ${label}.`
                                                                        });
                                                                    } else {
                                                                        mm.executeDML(`INSERT INTO member_email_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, NEWSLETTER_OPTION, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                                                            if (error) {
                                                                                console.log(error)
                                                                                mm.rollbackConnection(connection);
                                                                                return res.send({
                                                                                    code: 400,
                                                                                    message: `Failed to add email preferences...`
                                                                                });
                                                                            } else {
                                                                                mm.executeDML(`INSERT INTO member_in_app_preferences (MEMBER_ID, BOOKING_STATUS, EVENT_REMINDER, PAYMENT_FOLLOWUP, EVENT_ANNOUNCEMENT_CHANGES, PROMO_ALERTS, FEEDBACK_REQUEST, INVITE_FROM_ORGANIZER, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertInAppPreferences) => {
                                                                                    if (error) {
                                                                                        console.log(error)
                                                                                        mm.rollbackConnection(connection);
                                                                                        return res.send({
                                                                                            code: 400,
                                                                                            message: `Failed to add in app preferences...`
                                                                                        });
                                                                                    } else {
                                                                                        mm.executeDML(`INSERT INTO member_push_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDER, PAYMENT_FAILURE_ALERT, EVENT_CHANGE_NOTIFICATION, PROMOTION_OFFERS, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertPushPreferences) => {
                                                                                            if (error) {
                                                                                                console.log(error)
                                                                                                mm.rollbackConnection(connection);
                                                                                                return res.send({
                                                                                                    code: 400,
                                                                                                    message: `Failed to add push preferences ${label}.`
                                                                                                });
                                                                                            } else {
                                                                                                mm.executeDML(`INSERT INTO member_sms_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                                                                                    if (error) {
                                                                                                        console.log(error)
                                                                                                        mm.rollbackConnection(connection);
                                                                                                        return res.send({
                                                                                                            code: 400,
                                                                                                            message: `Failed to add email preferences...`
                                                                                                        });
                                                                                                    } else {
                                                                                                        mm.executeDML(`INSERT INTO member_whatsapp_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                                                                                            if (error) {
                                                                                                                console.log(error)
                                                                                                                mm.rollbackConnection(connection);
                                                                                                                return res.send({
                                                                                                                    code: 400,
                                                                                                                    message: `Failed to add email preferences...`
                                                                                                                });
                                                                                                            } else {
                                                                                                                generateToken(findMemberData[0].ID, res, findMemberData, VALUE, connection);
                                                                                                                mm.executeQueryData(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                                                                                                                    [results2[0].ID, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Success', '', systemDate, 1], supportKey, () => { });
                                                                                                            }
                                                                                                        })
                                                                                                    }
                                                                                                })
                                                                                            }
                                                                                        });
                                                                                    }
                                                                                })
                                                                            }
                                                                        });
                                                                    }
                                                                });
                                                            }
                                                        });
                                                    }
                                                }
                                            });
                                        }
                                    });
                                }
                            });
                        }else {
                            mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [null, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Failed', 'Invalid OTP', systemDate, 1], supportKey, connection, () => { });
                            mm.commitConnection(connection);
                            return res.send({
                                code: 404,
                                message: `Invalid OTP for ${label}.`
                            });
                        }
                    } else {
                        mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [null, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Failed', 'OTP not found or expired', systemDate, 1], supportKey, connection, () => { });
                        mm.commitConnection(connection);
                        return res.send({
                            code: 404,
                            message: `The OTP you entered is invalid or expired. OTPs are valid for 10 minutes only. Please request a new OTP and try again.`
                        });
                    }
                }
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        mm.executeQueryData(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [null, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Failed', 'Unhandled Exception', systemDate, 1], supportKey, () => { });
        return res.send({
            code: 500,
            message: "Internal Server Error"
        });
    }
};






exports.profileVerifyOTP = (req, res) => {
    const VALUE = req.body.VALUE;
    const OTP = req.body.OTP;
    const TYPE = req.body.TYPE; // 'M' for Mobile, 'E' for Email
    const ID = req.body.ID;
    const MEMBER_ID = req.body.MEMBER_ID;

    const systemDate = mm.getSystemDate();
    const supportKey = req.headers['supportkey'];
    const label = TYPE === 'M' ? 'Mobile Number' : 'Email';

    try {
        const connection = mm.openConnection();

        // Calculate 10 minutes ago in local time
        const tenMinutesAgo = mm.MinusTenSystemDate();

        mm.executeDML('SELECT OTP, ID, REQUESTED_DATETIME FROM registration_otp_details WHERE TYPE = ? AND TYPE_VALUE = ? AND REQUESTED_DATETIME > ? ORDER BY ID DESC LIMIT 1',
            [TYPE, VALUE, tenMinutesAgo], supportKey, connection, (error, results2) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [null, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Failed', 'DB error fetching OTP', systemDate, 1], supportKey, connection, () => { });
                    mm.rollbackConnection(connection);
                    return res.send({
                        code: 400,
                        message: "Failed to verify OTP."
                    });
                }

                if (results2.length > 0) {
                    if (results2[0].OTP == OTP) {
                        mm.executeDML('UPDATE registration_otp_details SET IS_VERIFIED=?, VERIFICATION_DATETIME=? WHERE ID = ?', ["1", systemDate, results2[0].ID], supportKey, connection, (error) => {
                            if (error) {
                                mm.rollbackConnection(connection);
                                return res.send({
                                    code: 400,
                                    message: `Failed to verify ${label}.`
                                });
                            }

                            const updateQuery = TYPE === 'M'
                                ? `UPDATE registration_attempt_details SET IS_MOBILE_VERIFIED = ?, MOBILE_VERIFICATION_DATETIME = ? WHERE ID = ?`
                                : `UPDATE registration_attempt_details SET IS_EMAIL_VERIFIED = ?, EMAIL_VERIFICATION_DATETIME = ?, IS_REGISTERED = ? WHERE ID = ?`;

                            const updateData = TYPE === 'M'
                                ? [1, systemDate, ID]
                                : [1, systemDate, 1, ID];

                            mm.executeDML(updateQuery, updateData, supportKey, connection, (error) => {
                                if (error) {
                                    mm.rollbackConnection(connection);
                                    return res.send({
                                        code: 400,
                                        message: `Failed to verify ${label}.`
                                    });
                                }

                                mm.executeDML('SELECT * FROM member_master WHERE ID = ?', [MEMBER_ID], supportKey, connection, (error, checkMemberData) => {
                                    if (error || checkMemberData.length === 0) {
                                        mm.rollbackConnection(connection);
                                        return res.send({
                                            code: 404,
                                            message: `Member Data Not Found...`
                                        });
                                    }

                                    const updateMemberQuery = TYPE === 'M'
                                        ? `UPDATE member_master SET IS_MOBILE_VERIFIED = ? WHERE ID = ?`
                                        : `UPDATE member_master SET IS_EMAIL_VERIFIED = ? WHERE ID = ?`;

                                    mm.executeDML(updateMemberQuery, [1, checkMemberData[0].ID], supportKey, connection, (error) => {
                                        if (error) {
                                            mm.rollbackConnection(connection);
                                            return res.send({
                                                code: 400,
                                                message: `Failed to verify ${label}.`
                                            });
                                        }

                                        mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [MEMBER_ID, 'OTP_Verify', label, 'Success', '', systemDate, 1], supportKey, connection, () => { });
                                        mm.commitConnection(connection);
                                        return res.send({
                                            code: 200,
                                            message: `${label} Verified Successfully...`
                                        });
                                    });
                                });
                            });
                        });
                    } else {
                        mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [MEMBER_ID, 'OTP_Verify', label, 'Failed', 'Invalid OTP', systemDate, 1], supportKey, connection, () => { });
                        mm.rollbackConnection(connection);
                        return res.send({
                            code: 404,
                            message: `Invalid OTP for ${label}.`
                        });
                    }
                } else {
                    mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [MEMBER_ID, 'OTP_Verify', label, 'Failed', 'OTP not found or expired', systemDate, 1], supportKey, connection, () => { });
                    mm.rollbackConnection(connection);
                    return res.send({
                        code: 404,
                        message: `The OTP you entered is expired.`
                    });
                }
            });
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        const connection = null;
        mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [MEMBER_ID, 'OTP_Verify', label, 'Failed', 'Unhandled Exception', systemDate, 1], supportKey, connection, () => { });
        return res.send({
            code: 500,
            message: "Internal Server Error"
        });
    }
};

exports.verifyOTP = (req, res) => {

    const VALUE = req.body.VALUE;
    const OTP = req.body.OTP;
    const TYPE = req.body.TYPE; // 'M' for Mobile, 'E' for Email
    const ID = req.body.ID;
    const NAME = req.body.NAME;
    const SIGNIN_WITH = req.body.SIGNIN_WITH;

    const systemDate = mm.getSystemDate();
    const supportKey = req.headers['supportkey'];
    const label = TYPE === 'M' ? 'Mobile Number' : 'Email';

    try {
        if (VALUE && SIGNIN_WITH === 'Google' && TYPE === 'E') {

            const connection = mm.openConnection();

            mm.executeDML('SELECT * FROM view_member_master WHERE EMAIL_ID = ? OR MOBILE_NO = ?', [VALUE, VALUE], supportKey, connection, (error, checkMemberData) => {
                if (error) {
                    mm.rollbackConnection(connection);
                    return res.send({
                        code: 400,
                        message: `Failed to verify ${label}.`
                    });
                } else {
                    if (checkMemberData.length > 0) {
                        const member = checkMemberData[0];
                        const isNameMissing = member.NAME === null || member.NAME === undefined || member.NAME.trim() === '';

                        if (isNameMissing) {
                            const updateQuery = TYPE === 'E' ? 'UPDATE member_master SET NAME = ? where ID = ?' : 'UPDATE member_master SET NAME = ? where ID = ?';
                            const updateValue = [NAME, member.ID];
                            mm.executeDML(updateQuery, updateValue, supportKey, connection, (error, result1234589) => {
                                if (error) {
                                    console.log(error)
                                    mm.rollbackConnection(connection);
                                    return res.send({
                                        code: 400,
                                        message: `Failed to verify11 ${label}.`
                                    });
                                } else {
                                    generateToken(member.ID, res, checkMemberData, VALUE, connection);
                                }
                            });
                        } else {
                            generateToken(member.ID, res, checkMemberData, VALUE, connection);
                        }
                    } else {
                        const insertQuery = TYPE === 'E' ? 'INSERT INTO member_master (NAME,EMAIL_ID, CLIENT_ID, IS_REGISTERED, IS_EMAIL_VERIFIED, CREATED_AT, STATUS, LAST_LOGIN) VALUES (?,?, ?, ?, ?, ?, 1, ?)' : 'INSERT INTO member_master (NAME,MOBILE_NO, CLIENT_ID, IS_REGISTERED, IS_MOBILE_VERIFIED, CREATED_AT, STATUS, LAST_LOGIN) VALUES (?,?, ?, ?, ?, ?, 1, ?)';
                        const insertValues = [NAME, VALUE, 1, 1, 1, systemDate, systemDate];

                        mm.executeDML(insertQuery, insertValues, supportKey, connection, (error, result1234) => {
                            if (error) {
                                console.log(error)
                                mm.rollbackConnection(connection);
                                return res.send({
                                    code: 400,
                                    message: `Failed to verify11 ${label}.`
                                });
                            } else {
                                mm.executeDML('SELECT * FROM view_member_master WHERE EMAIL_ID = ? OR MOBILE_NO = ?', [VALUE, VALUE], supportKey, connection, (error, findMemberData) => {
                                    if (error) {
                                        mm.rollbackConnection(connection);
                                        return res.send({
                                            code: 400,
                                            message: `Failed to verify ${label}.`
                                        });
                                    } else {
                                        mm.executeDML(`INSERT INTO member_email_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, NEWSLETTER_OPTION, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                            if (error) {
                                                console.log(error)
                                                mm.rollbackConnection(connection);
                                                return res.send({
                                                    code: 400,
                                                    message: `Failed to add email preferences...`
                                                });
                                            } else {
                                                mm.executeDML(`INSERT INTO member_in_app_preferences (MEMBER_ID, BOOKING_STATUS, EVENT_REMINDER, PAYMENT_FOLLOWUP, EVENT_ANNOUNCEMENT_CHANGES, PROMO_ALERTS, FEEDBACK_REQUEST, INVITE_FROM_ORGANIZER, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertInAppPreferences) => {
                                                    if (error) {
                                                        console.log(error)
                                                        mm.rollbackConnection(connection);
                                                        return res.send({
                                                            code: 400,
                                                            message: `Failed to add in app preferences...`
                                                        });
                                                    } else {
                                                        mm.executeDML(`INSERT INTO member_push_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDER, PAYMENT_FAILURE_ALERT, EVENT_CHANGE_NOTIFICATION, PROMOTION_OFFERS, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertPushPreferences) => {
                                                            if (error) {
                                                                console.log(error)
                                                                mm.rollbackConnection(connection);
                                                                return res.send({
                                                                    code: 400,
                                                                    message: `Failed to add push preferences ${label}.`
                                                                });
                                                            } else {
                                                                mm.executeDML(`INSERT INTO member_sms_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                                                    if (error) {
                                                                        console.log(error)
                                                                        mm.rollbackConnection(connection);
                                                                        return res.send({
                                                                            code: 400,
                                                                            message: `Failed to add email preferences...`
                                                                        });
                                                                    } else {
                                                                        mm.executeDML(`INSERT INTO member_whatsapp_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                                                            if (error) {
                                                                                console.log(error)
                                                                                mm.rollbackConnection(connection);
                                                                                return res.send({
                                                                                    code: 400,
                                                                                    message: `Failed to add email preferences...`
                                                                                });
                                                                            } else {
                                                                                generateToken(findMemberData[0].ID, res, findMemberData, VALUE, connection);
                                                                                mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                                                                                    [findMemberData[0].ID, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Success', '', systemDate, 1], supportKey, connection, () => { });
                                                                            }
                                                                        });
                                                                    }
                                                                });
                                                            }
                                                        });
                                                    }
                                                })
                                            }
                                        });
                                    }
                                });
                            }
                        });
                    }
                }
            });
        } else {
            const connection = mm.openConnection();

            // Calculate 10 minutes ago in local time
            const tenMinutesAgo = mm.MinusTenSystemDate();

            mm.executeDML('SELECT OTP, ID, REQUESTED_DATETIME FROM registration_otp_details WHERE TYPE = ? AND TYPE_VALUE = ? AND REQUESTED_DATETIME > ? ORDER BY ID DESC LIMIT 1',
                [TYPE, VALUE, tenMinutesAgo], supportKey, connection, (error, results2) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [null, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Failed', 'DB error fetching OTP', systemDate, 1], supportKey, connection, () => { });
                        mm.rollbackConnection(connection);
                        return res.send({
                            code: 400,
                            message: "Failed to verify OTP."
                        });
                    } else {
                        if (results2.length > 0) {
                            if (results2[0].OTP == OTP) {
                                mm.executeDML(`UPDATE registration_otp_details SET IS_VERIFIED = ?, STATUS = 'V', VERIFICATION_DATETIME = ? WHERE ID = ?`, ["1", systemDate, results2[0].ID], supportKey, connection, (error) => {
                                    if (error) {
                                        mm.rollbackConnection(connection);
                                        return res.send({
                                            code: 400,
                                            message: `Failed to verify ${label}.`
                                        });
                                    } else {
                                        const updateQuery = TYPE === 'M' ? `UPDATE registration_attempt_details SET IS_MOBILE_VERIFIED = ?, MOBILE_VERIFICATION_DATETIME = ? WHERE ID = ?` : `UPDATE registration_attempt_details SET IS_EMAIL_VERIFIED = ?, EMAIL_VERIFICATION_DATETIME = ?, IS_REGISTERED = ? WHERE ID = ?`;
                                        const updateData = TYPE === 'M' ? [1, systemDate, ID] : [1, systemDate, 1, ID];

                                        mm.executeDML(updateQuery, updateData, supportKey, connection, (error, result123) => {
                                            if (error) {
                                                mm.rollbackConnection(connection);
                                                return res.send({
                                                    code: 400,
                                                    message: `Failed to verify ${label}.`
                                                });
                                            } else {
                                                mm.executeDML('SELECT * FROM view_member_master WHERE EMAIL_ID = ? OR MOBILE_NO = ?', [VALUE, VALUE], supportKey, connection, (error, checkMemberData) => {
                                                    if (error) {
                                                        mm.rollbackConnection(connection);
                                                        return res.send({
                                                            code: 400,
                                                            message: `Failed to verify ${label}.`
                                                        });
                                                    } else {
                                                        if (checkMemberData.length > 0) {
                                                            const member = checkMemberData[0];
                                                            const isNameMissing = member.NAME === null || member.NAME === undefined || member.NAME.trim() === '';

                                                            if (isNameMissing) {
                                                                const updateQuery = TYPE === 'E' ? 'UPDATE member_master SET NAME = ? where ID = ?' : 'UPDATE member_master SET NAME = ? where ID = ?';
                                                                const updateValue = [NAME, member.ID];
                                                                mm.executeDML(updateQuery, updateValue, supportKey, connection, (error, result1234589) => {
                                                                    if (error) {
                                                                        console.log(error)
                                                                        mm.rollbackConnection(connection);
                                                                        return res.send({
                                                                            code: 400,
                                                                            message: `Failed to verify11 ${label}.`
                                                                        });
                                                                    } else {
                                                                        generateToken(member.ID, res, checkMemberData, VALUE, connection);
                                                                    }
                                                                });
                                                            } else {
                                                                generateToken(member.ID, res, checkMemberData, VALUE, connection);
                                                            }
                                                        } else {
                                                            const insertQuery = TYPE === 'E' ? 'INSERT INTO member_master (NAME,EMAIL_ID, CLIENT_ID, IS_REGISTERED, IS_EMAIL_VERIFIED, CREATED_AT, STATUS) VALUES (?,?, ?, ?, ?, ?, 1)' : 'INSERT INTO member_master (NAME,MOBILE_NO, CLIENT_ID, IS_REGISTERED, IS_MOBILE_VERIFIED, CREATED_AT, STATUS) VALUES (?,?, ?, ?, ?, ?, 1)';
                                                            const insertValues = [NAME, VALUE, 1, 1, 1, systemDate];

                                                            mm.executeDML(insertQuery, insertValues, supportKey, connection, (error, result1234) => {
                                                                if (error) {
                                                                    console.log(error)
                                                                    mm.rollbackConnection(connection);
                                                                    return res.send({
                                                                        code: 400,
                                                                        message: `Failed to verify11 ${label}.`
                                                                    });
                                                                } else {
                                                                    mm.executeDML('SELECT * FROM view_member_master WHERE EMAIL_ID = ? OR MOBILE_NO = ?', [VALUE, VALUE], supportKey, connection, (error, findMemberData) => {
                                                                        if (error) {
                                                                            mm.rollbackConnection(connection);
                                                                            return res.send({
                                                                                code: 400,
                                                                                message: `Failed to verify ${label}.`
                                                                            });
                                                                        } else {
                                                                            mm.executeDML(`INSERT INTO member_email_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, NEWSLETTER_OPTION, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                                                                if (error) {
                                                                                    console.log(error)
                                                                                    mm.rollbackConnection(connection);
                                                                                    return res.send({
                                                                                        code: 400,
                                                                                        message: `Failed to add email preferences...`
                                                                                    });
                                                                                } else {
                                                                                    mm.executeDML(`INSERT INTO member_in_app_preferences (MEMBER_ID, BOOKING_STATUS, EVENT_REMINDER, PAYMENT_FOLLOWUP, EVENT_ANNOUNCEMENT_CHANGES, PROMO_ALERTS, FEEDBACK_REQUEST, INVITE_FROM_ORGANIZER, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertInAppPreferences) => {
                                                                                        if (error) {
                                                                                            console.log(error)
                                                                                            mm.rollbackConnection(connection);
                                                                                            return res.send({
                                                                                                code: 400,
                                                                                                message: `Failed to add in app preferences...`
                                                                                            });
                                                                                        } else {
                                                                                            mm.executeDML(`INSERT INTO member_push_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDER, PAYMENT_FAILURE_ALERT, EVENT_CHANGE_NOTIFICATION, PROMOTION_OFFERS, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertPushPreferences) => {
                                                                                                if (error) {
                                                                                                    console.log(error)
                                                                                                    mm.rollbackConnection(connection);
                                                                                                    return res.send({
                                                                                                        code: 400,
                                                                                                        message: `Failed to add push preferences ${label}.`
                                                                                                    });
                                                                                                } else {
                                                                                                    mm.executeDML(`INSERT INTO member_sms_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                                                                                        if (error) {
                                                                                                            console.log(error)
                                                                                                            mm.rollbackConnection(connection);
                                                                                                            return res.send({
                                                                                                                code: 400,
                                                                                                                message: `Failed to add email preferences...`
                                                                                                            });
                                                                                                        } else {
                                                                                                            mm.executeDML(`INSERT INTO member_whatsapp_preferences (MEMBER_ID, BOOKING_CONFIRMATION, EVENT_REMINDERS, ORGANIZER_COMMUNICATION, ORGANIZER_INVITATION, EVENT_CANCELLATION_POSTPONE, TICKET_DOWNLOAD_LINK, PAYMENT_FAILURE_FOLLOWUP, OFFER_DISCOUNT, UPCOMING_EVENT, FEEDBACK_REQUEST, LAST_UPDATED_DATETIME, CLIENT_ID) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [findMemberData[0].ID, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, systemDate, 1], supportKey, connection, (error, insertEmailPreferences) => {
                                                                                                                if (error) {
                                                                                                                    console.log(error)
                                                                                                                    mm.rollbackConnection(connection);
                                                                                                                    return res.send({
                                                                                                                        code: 400,
                                                                                                                        message: `Failed to add email preferences...`
                                                                                                                    });
                                                                                                                } else {
                                                                                                                    generateToken(findMemberData[0].ID, res, findMemberData, VALUE, connection);
                                                                                                                    mm.executeQueryData(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                                                                                                                        [results2[0].ID, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Success', '', systemDate, 1], supportKey, () => { });
                                                                                                                }
                                                                                                            })
                                                                                                        }
                                                                                                    })
                                                                                                }
                                                                                            });
                                                                                        }
                                                                                    })
                                                                                }
                                                                            });
                                                                        }
                                                                    });
                                                                }
                                                            });
                                                        }
                                                    }
                                                });
                                            }
                                        });
                                    }
                                });
                            } else {
                                mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [null, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Failed', 'Invalid OTP', systemDate, 1], supportKey, connection, () => { });
                                mm.commitConnection(connection);
                                return res.send({
                                    code: 404,
                                    message: `Invalid OTP for ${label}.`
                                });
                            }
                        } else {
                            mm.executeDML(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [null, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Failed', 'OTP not found or expired', systemDate, 1], supportKey, connection, () => { });
                            mm.commitConnection(connection);
                            return res.send({
                                code: 404,
                                message: `The OTP you entered is expired.`
                            });
                        }
                    }
                });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        mm.executeQueryData(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [null, 'OTP_Verify', TYPE === 'M' ? 'Mobile' : 'Email', 'Failed', 'Unhandled Exception', systemDate, 1], supportKey, () => { });
        return res.send({
            code: 500,
            message: "Internal Server Error"
        });
    }
};

// modified for rate limiting and CAPTCHA
exports.sendOTP = async (req, res) => {
    var VALUE = req.body.VALUE;
    var TYPE = req.body.TYPE;
    var LOGGED_IN = req.body.LOGGED_IN;
    var CAPTCHA_RESPONSE = req.body.CAPTCHA_RESPONSE;
    var IS_RESEND = req.body.IS_RESEND;
    var systemDate = mm.getSystemDate();
    var supportKey = req.headers['supportkey'];
    const OTP = 123456;
    // In production, use: Math.floor(100000 + Math.random() * 900000)
    const template = 'Ticket Booking';
    const OTP_PURPOSE = TYPE === 'M' ? 'Mobile No. Verification' : 'Email Id Verification';

    const logMemberAction = (memberId, status, reason = '') => {
        if (LOGGED_IN === 1 && memberId) {
            mm.executeQueryData(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [memberId, 'OTP_Send', OTP_PURPOSE, status, reason, systemDate, 1],
                supportKey, (err) => {
                    if (err) {
                        console.log("Log insertion error:", err);
                        logger.error(`${supportKey} ${req.method} ${req.url} member_action_logs insert error: ${JSON.stringify(err)}`, applicationkey);
                    }
                }
            );
        }
    };

    try {

        if (!IS_RESEND) {
            // Step 1: Verify CAPTCHA
            if (!CAPTCHA_RESPONSE) {
                return res.send({
                    code: 400,
                    message: "CAPTCHA verification required"
                });
            }

            const captchaValid = await verifyCaptcha(CAPTCHA_RESPONSE);
            if (!captchaValid) {
                logMemberAction(null, 'Failed', 'CAPTCHA verification failed');
                return res.send({
                    code: 400,
                    message: "Invalid CAPTCHA. Please try again."
                });
            }
        }
        // Step 2: Check rate limit
        // const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
        // const oneHourAgoFormatted = oneHourAgo.toISOString().slice(0, 19).replace('T', ' ');

        mm.executeQueryData(`SELECT COUNT(*) as otpCount FROM registration_attempt_details WHERE (MOBILE_NO = ? OR EMAIL_ID = ?)  AND CREATED_MODIFIED_DATE >  NOW() - INTERVAL 1 HOUR`,
            [VALUE, VALUE],
            supportKey,
            (err, countResult) => {
                if (err) {
                    console.log(err);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                    return res.send({
                        code: 400,
                        message: "Failed to check OTP limit..."
                    });
                }

                const otpCount = countResult[0]?.otpCount || 0;

                if (otpCount >= 5) {
                    logMemberAction(null, 'Failed', 'OTP rate limit exceeded');
                    return res.send({
                        code: 300,
                        message: "Too many OTP requests. Please try again after some time."
                    });
                }

                // Step 3: Proceed with OTP generation if within limit
                let QUERY, data;

                if (TYPE === 'M') {
                    QUERY = `INSERT INTO registration_attempt_details (MOBILE_NO, IS_MOBILE_VERIFIED, IS_REGISTERED, MOBILE_OTP) VALUES (?, ?, ?, ?)`;
                    data = [VALUE, 0, 0, OTP];
                } else {
                    QUERY = `INSERT INTO registration_attempt_details (EMAIL_ID, IS_EMAIL_VERIFIED, IS_REGISTERED, EMAIL_OTP) VALUES (?, ?, ?, ?)`;
                    data = [VALUE, 0, 0, OTP];
                }

                mm.executeQueryData(QUERY, data, supportKey, (err, resultsOtp1) => {
                    if (err) {
                        console.log(err);
                        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                        return res.send({
                            code: 400,
                            message: "Failed to save registration information..."
                        });
                    }

                    mm.executeQueryData(`SELECT * FROM member_master WHERE MOBILE_NO = ? OR EMAIL_ID = ? LIMIT 1`, [VALUE, VALUE], supportKey, (err, memberData) => {
                        if (err) {
                            console.log(err);
                            logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                            return res.send({
                                code: 400,
                                message: "Failed to get member information..."
                            });
                        }

                        const member = memberData.length > 0 ? memberData[0] : null;
                        const IS_NEW_MEMBER = !!member?.NAME;

                        sendOtp(TYPE, VALUE, "OTP Verify", body, OTP, '', template, supportKey, (err, result) => {
                            const responseId = resultsOtp1.insertId;

                            if (err) {
                                console.log(err);
                                logMemberAction(member?.ID, 'Failed', 'Send OTP Failed');

                                return res.send({
                                    code: 400,
                                    message: "Failed to send OTP"
                                });
                            } else {
                                logMemberAction(member?.ID, 'Success');
                                return res.send({
                                    code: 200,
                                    responseId: responseId,
                                    IS_NEW_MEMBER: !IS_NEW_MEMBER,
                                    message: "Otp successfully sent..."
                                });
                            }
                        });
                    });
                });
            }
        );

    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        return res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

// CAPTCHA verification function using native https
function verifyCaptcha(token) {
    return new Promise((resolve) => {
        const secret = process.env.RECAPTCHA_SECRET_KEY;
        const url = `https://www.google.com/recaptcha/api/siteverify?secret=${secret}&response=${token}`;

        https.get(url, (response) => {
            let data = '';

            response.on('data', (chunk) => {
                data += chunk;
            });

            response.on('end', () => {
                try {
                    const result = JSON.parse(data);
                    resolve(result.success);
                } catch (error) {
                    console.error("CAPTCHA verification error:", error);
                    resolve(false);
                }
            });

        }).on('error', (error) => {
            console.error("CAPTCHA verification error:", error);
            resolve(false);
        });
    });
}

exports.profileOTP = async (req, res) => {
    var VALUE = req.body.VALUE;
    var TYPE = req.body.TYPE;
    var LOGGED_IN = req.body.LOGGED_IN;
    var CAPTCHA_RESPONSE = req.body.CAPTCHA_RESPONSE;
    var systemDate = mm.getSystemDate();
    var supportKey = req.headers['supportkey'];
    var IS_RESEND = req.body.IS_RESEND;
    //var OTP = Math.floor(100000 + Math.random() * 900000);
    var OTP = 123456;
    const template = 'Ticket Booking';
    const OTP_PURPOSE = TYPE === 'M' ? 'Mobile No. Verification' : 'Email Id Verification';

    const logMemberAction = (memberId, status, reason = '') => {
        if (LOGGED_IN === 1 && memberId) {
            mm.executeQueryData(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [memberId, 'OTP_Send', OTP_PURPOSE, status, reason, systemDate, 1],
                supportKey, (err) => {
                    if (err) {
                        console.log("Log insertion error:", err);
                        logger.error(`${supportKey} ${req.method} ${req.url} member_action_logs insert error: ${JSON.stringify(err)}`, applicationkey);
                    }
                }
            );
        }
    };

    try {
        if (!IS_RESEND) {
            // Step 1: Verify CAPTCHA
            if (!CAPTCHA_RESPONSE) {
                return res.send({
                    code: 400,
                    message: "CAPTCHA verification required"
                });
            }

            const captchaValid = await verifyCaptcha(CAPTCHA_RESPONSE);
            if (!captchaValid) {
                logMemberAction(null, 'Failed', 'CAPTCHA verification failed');
                return res.send({
                    code: 400,
                    message: "Invalid CAPTCHA. Please try again."
                });
            }
        }
        // Step 2: Check rate limit
        // const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
        // const oneHourAgoFormatted = oneHourAgo.toISOString().slice(0, 19).replace('T', ' ');

        mm.executeQueryData(`SELECT COUNT(*) as otpCount FROM registration_attempt_details  WHERE (MOBILE_NO = ? OR EMAIL_ID = ?)  AND CREATED_MODIFIED_DATE >  NOW() - INTERVAL 1 HOUR`,
            [VALUE, VALUE],
            supportKey,
            (err, countResult) => {
                if (err) {
                    console.log(err);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                    return res.send({
                        code: 400,
                        message: "Failed to check OTP limit..."
                    });
                }

                const otpCount = countResult[0]?.otpCount || 0;
                console.log("otpCount................................", otpCount)
                if (otpCount >= 5) {
                    logMemberAction(null, 'Failed', 'OTP rate limit exceeded');
                    return res.send({
                        code: 429,
                        message: "Too many OTP requests. Please try again after some time."
                    });
                }

                // Step 3: Proceed with existing logic
                let QUERY, data, CHECK_QUERY;

                if (TYPE === 'M') {
                    CHECK_QUERY = `select * from member_master where MOBILE_NO=? and STATUS=1 AND IS_MOBILE_VERIFIED=1`;
                    QUERY = `INSERT INTO registration_attempt_details (MOBILE_NO, IS_MOBILE_VERIFIED, IS_REGISTERED, MOBILE_OTP) VALUES (?, ?, ?, ?)`;
                    data = [VALUE, 0, 0, OTP];
                } else {
                    QUERY = `INSERT INTO registration_attempt_details (EMAIL_ID, IS_EMAIL_VERIFIED, IS_REGISTERED, EMAIL_OTP) VALUES (?, ?, ?, ?)`;
                    CHECK_QUERY = `select * from member_master where EMAIL_ID=? and STATUS=1 AND IS_EMAIL_VERIFIED=1`;
                    data = [VALUE, 0, 0, OTP];
                }

                mm.executeQueryData(CHECK_QUERY, VALUE, supportKey, (err, result1) => {
                    if (err) {
                        console.log(err);
                        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                        return res.send({
                            code: 400,
                            message: "Failed to save registration information..."
                        });
                    }
                    if (result1.length > 0) {
                        if (TYPE == 'M') {
                            return res.send({
                                code: 301,
                                message: "Mobile number already exist"
                            });
                        }
                        else {
                            return res.send({
                                code: 301,
                                message: "Email already exist"
                            });
                        }
                    }

                    mm.executeQueryData(QUERY, data, supportKey, (err, resultsOtp1) => {
                        if (err) {
                            console.log(err);
                            logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                            return res.send({
                                code: 400,
                                message: "Failed to save registration information..."
                            });
                        }

                        mm.executeQueryData(`SELECT * FROM member_master WHERE MOBILE_NO = ? OR EMAIL_ID = ? LIMIT 1`, [VALUE, VALUE], supportKey, (err, memberData) => {
                            if (err) {
                                console.log(err);
                                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                                return res.send({
                                    code: 400,
                                    message: "Failed to get member information..."
                                });
                            }

                            const member = memberData.length > 0 ? memberData[0] : null;

                            sendOtp(TYPE, VALUE, "OTP Verify", body, OTP, '', template, supportKey, (err, result) => {
                                const responseId = resultsOtp1.insertId;

                                if (err) {
                                    console.log(err);
                                    logMemberAction(member?.ID, 'Failed', 'Send OTP Failed');

                                    return res.send({
                                        code: 400,
                                        message: "Failed to send OTP"
                                    });
                                } else {
                                    logMemberAction(member?.ID, 'Success');
                                    return res.send({
                                        code: 200,
                                        responseId: responseId,
                                        message: "Otp successfully sent..."
                                    });
                                }
                            });
                        });
                    });
                });
            }
        );

    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        return res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

//modified for rate limiting 
exports.sendOTPWA = (req, res) => {
    var VALUE = req.body.VALUE;
    var TYPE = req.body.TYPE;
    var systemDate = mm.getSystemDate();
    var supportKey = req.headers['supportkey'];

    //var OTP = Math.floor(100000 + Math.random() * 900000);

    var OTP = 123456;

    const template = 'Ticket Booking';
    const OTP_PURPOSE = TYPE === 'M' ? 'Mobile No. Verification' : 'Email Id Verification';

    const logMemberAction = (memberId, status, reason = '') => {
        if (memberId) {
            mm.executeQueryData(`INSERT INTO member_action_logs (MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, CREATED_AT, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?)`, [memberId, 'OTP_Send', OTP_PURPOSE, status, reason, systemDate, 1],
                supportKey, (err) => {
                    if (err) {
                        console.log("Log insertion error:", err);
                        logger.error(`${supportKey} ${req.method} ${req.url} member_action_logs insert error: ${JSON.stringify(err)}`, applicationkey);
                    }
                }
            );
        }
    };

    try {
        // First check OTP rate limit using existing CREATED_MODIFIED_DATE column
        // const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
        // const oneHourAgoFormatted = oneHourAgo.toISOString().slice(0, 19).replace('T', ' ');

        mm.executeQueryData(`SELECT COUNT(*) as otpCount FROM registration_attempt_details WHERE (MOBILE_NO = ? OR EMAIL_ID = ?) AND CREATED_MODIFIED_DATE >  NOW() - INTERVAL 1 HOUR`, [VALUE, VALUE], supportKey, (err, countResult) => {
            if (err) {
                console.log(err);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                return res.send({
                    code: 400,
                    message: "Failed to check OTP limit..."
                });
            }

            const otpCount = countResult[0]?.otpCount || 0;

            if (otpCount >= 5) {
                logMemberAction(null, 'Failed', 'OTP rate limit exceeded');
                return res.send({
                    code: 300,
                    message: "Too many OTP requests. Please try again after some time."
                });
            }

            // Proceed with OTP generation if within limit
            let QUERY, data;
            if (TYPE === 'M') {
                QUERY = `INSERT INTO registration_attempt_details (MOBILE_NO, IS_MOBILE_VERIFIED, IS_REGISTERED, MOBILE_OTP) VALUES (?, ?, ?, ?)`;
                data = [VALUE, 0, 0, OTP];
            } else {
                QUERY = `INSERT INTO registration_attempt_details (EMAIL_ID, IS_EMAIL_VERIFIED, IS_REGISTERED, EMAIL_OTP) VALUES (?, ?, ?, ?)`;
                data = [VALUE, 0, 0, OTP];
            }

            mm.executeQueryData(QUERY, data, supportKey, (err, resultsOtp1) => {
                if (err) {
                    console.log(err);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                    return res.send({
                        code: 400,
                        message: "Failed to save registration information..."
                    });
                }
                mm.executeQueryData(`SELECT * FROM member_master WHERE MOBILE_NO = ? OR EMAIL_ID = ? LIMIT 1`, [VALUE, VALUE], supportKey, (err, memberData) => {
                    if (err) {
                        console.log(err);
                        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                        return res.send({
                            code: 400,
                            message: "Failed to get member information..."
                        });
                    }

                    const member = memberData.length > 0 ? memberData[0] : null;
                    sendOtpWA(TYPE, VALUE, "OTP Verify", body, OTP, '', template, supportKey, (err, result) => {
                        const responseId = resultsOtp1.insertId;
                        if (err) {
                            console.log(err);
                            logMemberAction(member?.ID, 'Failed', 'Send OTP Failed');
                            return res.send({
                                code: 400,
                                message: "Failed to send OTP"
                            });
                        } else {
                            logMemberAction(member?.ID, 'Success');
                            return res.send({
                                code: 200,
                                responseId: responseId,
                                message: "Otp successfully sent..."
                            });
                        }
                    });
                });
            });
        }
        );
    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        return res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};
