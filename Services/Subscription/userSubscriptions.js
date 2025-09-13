const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const eventScheduleDetails = require("../../models/eventScheduleDetails");
const scheduledEventSubscriptionPlan = require("../../models/scheduledEventSubscriptionPlan");
const path = require('path')
const fs = require('fs')
const pdf = require('html-pdf');
const CryptoJS=require('crypto-js')
const Razorpay = require("razorpay");

var membershipPaymentTransaction = "membership_payment_transaction";

const applicationkey = process.env.APPLICATION_KEY;

var userSubscriptions = "user_subscriptions";
var viewUserSubscriptions = "view_" + userSubscriptions;

function reqData(req) {

    var data = {
        USER_ID: req.body.USER_ID,
        PLAN_ID: req.body.PLAN_ID,
        PURCHASE_DATE: req.body.PURCHASE_DATE,
        START_DATE: req.body.START_DATE,
        END_DATE: req.body.END_DATE,
        PAID_AMONT: req.body.PAID_AMONT ? req.body.PAID_AMONT : 0,
        USAGE_COUNT: req.body.USAGE_COUNT,
        TOTAL_DISCOUNT_RECEVIED: req.body.TOTAL_DISCOUNT_RECEVIED ? req.body.TOTAL_DISCOUNT_RECEVIED : 0,
        TOTAL_TICKET_RESERVED: req.body.TOTAL_TICKET_RESERVED,
        PLAN_SNAPSHOT_JSON: req.body.PLAN_SNAPSHOT_JSON,
        STATUS: req.body.STATUS,
        CREATED_ON: req.body.CREATED_ON,
        UPDATED_ON: req.body.UPDATED_ON,
        CLIENT_ID: req.body.CLIENT_ID,
        PLAN_AMOUNT: req.body.PLAN_AMOUNT,
        TAX_AMOUNT: req.body.TAX_AMOUNT,
        IS_COUPON_APPLIED: req.body.IS_COUPON_APPLIED,
        COUPON_CODE: req.body.COUPON_CODE,
        CONVIENCE_FEE: req.body.CONVIENCE_FEE,
        COUPON_DISCOUNT: req.body.COUPON_DISCOUNT,

    }
    return data;
}

exports.validate = function () {
    return [
        body('USER_ID').isInt().optional(),
        body('PLAN_ID').isInt().optional(),
        body('PURCHASE_DATE').optional(),
        body('START_DATE').optional(),
        body('START_DATE').optional(),
        body('PAID_AMONT').isDecimal().optional(),
        body('USAGE_COUNT').isInt().optional(),
        body('TOTAL_DISCOUNT_RECEVIED').isDecimal().optional(),
        body('TOTAL_TICKET_RESERVED').isInt().optional(),
        body('PLAN_SNAPSHOT_JSON').optional(),
        body('CREATED_ON').optional(),
        body('UPDATED_ON').optional(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewUserSubscriptions + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get userSubscriptions count.",
                    });
                }
                else {
                    console.log(results1);
                    mm.executeQuery('select * from ' + viewUserSubscriptions + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get userSubscriptions information."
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
            res.status(400).json({
                // code: 400,
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.status(500).json({
            // code: 500,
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
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData('INSERT INTO ' + userSubscriptions + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to save userSubscriptions information..."
                    });
                }
                else {
                    res.status(200).json({
                        "code": 200,
                        "message": "UserSubscriptions information saved successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.status(500).json({
                // code: 500,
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
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData(`UPDATE ` + userSubscriptions + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to update userSubscriptions information."
                    });
                }
                else {
                    res.status(200).json({
                        "code": 200,
                        "message": "UserSubscriptions information updated successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.status(500).json({
                // code: 500,
                message: "Something went wrong."
            });
        }
    }
}

function reqTxnData(req) {
    return {
        USER_ID: req.body.USER_ID,
        PLAN_ID: req.body.PLAN_ID,
        PAYMENT_MODE: req.body.PAYMENT_MODE,
        TRANSACTION_DATE: mm.getSystemDate(),  // always current system date
        TRANSACTION_ID: req.body.TRANSACTION_ID,
        TRANSACTION_STATUS: req.body.TRANSACTION_STATUS,
        TRANSACTION_AMOUNT: req.body.TRANSACTION_AMOUNT,
        PAYLOAD: req.body.PAYLOAD || null,
        RESPONSE_DATA: req.body.RESPONSE_DATA || null,
        RESPONSE_CODE: req.body.RESPONSE_CODE,
        MERCHENT_ORDER_ID: req.body.MERCHENT_ORDER_ID,
        MERCHENT_ID: req.body.MERCHENT_ID,
        RESPONSE_MESSAGE: req.body.RESPONSE_MESSAGE,
        CLIENT_ID: req.body.CLIENT_ID
    };
}

function addMemberLogs(MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, PLAN_ID, connection) {
    var systemDate = mm.getSystemDate();
    var data = {
        MEMBER_ID: MEMBER_ID,
        ACTION_TYPE: ACTION_TYPE,
        ACTION_DETAIL: ACTION_DETAIL,
        ACTION_STATUS: ACTION_STATUS,
        CREATED_AT: systemDate,
        FAILURE_REASON: FAILURE_REASON,
        CLIENT_ID: 1,
        PLAN_ID: PLAN_ID
    };
    mm.executeQueryData('INSERT INTO member_action_logs SET ?', data, '123456789', (error, results) => {
        if (error) {
            console.log("Error adding member logs:", error);
        } else {
            console.log("Member logs added successfully.");
        }
    });
}

exports.getUserSubscriptionsDetails = (req, res) => {
    const {
        pageIndex = '',
        pageSize = '',
        USER_ID,
        EVENT_ID,
        CATEGORY_ID,
        VENUE_ID,
        CITY_ID,
        ORGANISER_ID,
        filter = ''
    } = req.body;

    const TODAY = new Date().toISOString().split('T')[0];
    const supportKey = req.headers['supportkey'];
    const IS_FILTER_WRONG = mm.sanitizeFilter(filter);

    if (IS_FILTER_WRONG !== "0") {
        return res.status(400).json({
            code: 400,
            message: "Invalid filter parameter.",
        });
    }

    try {
        if (!USER_ID || !EVENT_ID || !CATEGORY_ID || !VENUE_ID || !CITY_ID) {
            return res.status(200).json({
                code: 300,
                message: "parameters are missing."
            });
        } else {
            let paginationClause = '';
            if (pageIndex !== '' && pageSize !== '') {
                const start = (pageIndex - 1) * pageSize;
                paginationClause = ` LIMIT ${start}, ${pageSize}`;
            }

            const queryOLD = `
           SELECT DISTINCT
    sp.ID as ID,
    sp.NAME AS NAME,
    sdr.DISCOUNT_TYPE as DISCOUNT_TYPE,
    sdr.DISCOUNT_VALUE as DISCOUNT_VALUE,
    us.USAGE_COUNT as USAGE_COUNT,
    us.END_DATE as END_DATE,
    sdr.RESERVE_TICKET_NOS as RESERVE_TICKET_NOS,
    us.USAGE_COUNT as USAGE_COUNT,
    us.TOTAL_TICKET_RESERVED as TOTAL_TICKET_RESERVED_BY_USER,
    sdr.TICKET_LIMIT as TICKET_LIMIT,
    sdr.DISCOUNT_VALUE as DISCOUNT_VALUE,
    sdr.MAX_TOTAL_DISCOUNT as MAX_TOTAL_DISCOUNT,
    sdr.MIN_FLAT_AMOUNT as MIN_FLAT_AMOUNT,
    sdr.MAX_OCCURENCES as MAX_OCCURENCES,
    sdr.IS_DISCOUNT_ON_TOTAL as IS_DISCOUNT_ON_TOTAL,
    sdr.IS_RESERVED_TICKETS as IS_RESERVED_TICKETS

FROM
    user_subscriptions us
JOIN subscription_plans sp ON sp.ID = us.PLAN_ID
LEFT JOIN subscription_discount_rules sdr ON sdr.PLAN_ID = sp.ID
WHERE
    us.USER_ID = ?
    AND us.START_DATE <= ?
    AND us.END_DATE >= ?
    AND sp.STATUS = 1
    AND EXISTS (
        SELECT 1 FROM subscription_scope_mapping ssm
        WHERE ssm.PLAN_ID = sp.ID AND ssm.ENTITY_TYPE = 'C' AND ssm.ENTITY_ID = ? AND STATUS=1
    )
    AND EXISTS (
        SELECT 1 FROM subscription_scope_mapping ssm
        WHERE ssm.PLAN_ID = sp.ID AND ssm.ENTITY_TYPE = 'V' AND ssm.ENTITY_ID = ? AND STATUS=1
    )
    AND EXISTS (
        SELECT 1 FROM subscription_scope_mapping ssm
        WHERE ssm.PLAN_ID = sp.ID AND ssm.ENTITY_TYPE = 'T' AND ssm.ENTITY_ID = ? AND STATUS=1
    )
    AND EXISTS (
        SELECT 1 FROM subscription_scope_mapping ssm
        WHERE ssm.PLAN_ID = sp.ID AND ssm.ENTITY_TYPE = 'E' AND ssm.ENTITY_ID = ? AND STATUS=1
    )
ORDER BY
    sp.ID
            ${paginationClause}
        `;

            const query = `
            SELECT DISTINCT
    sp.ID as ID,
    sp.NAME AS NAME,
    sp.IS_SPECIFIC_EVENT,
    sp.IS_SPECIFIC_VENUE,
    sp.IS_SPECIFIC_CITY,
    sp.IS_SPECIFIC_CATEGORY,
    sdr.DISCOUNT_TYPE as DISCOUNT_TYPE,
    sdr.DISCOUNT_VALUE as DISCOUNT_VALUE,
    us.USAGE_COUNT as USAGE_COUNT,
    us.END_DATE as END_DATE,
    sdr.RESERVE_TICKET_NOS as RESERVE_TICKET_NOS,
    us.TOTAL_TICKET_RESERVED as TOTAL_TICKET_RESERVED_BY_USER,
    sdr.TICKET_LIMIT as TICKET_LIMIT,
    sdr.DISCOUNT_VALUE as DISCOUNT_VALUE,
    sdr.MAX_TOTAL_DISCOUNT as MAX_TOTAL_DISCOUNT,
    sdr.MIN_FLAT_AMOUNT as MIN_FLAT_AMOUNT,
    sdr.MAX_OCCURENCES as MAX_OCCURENCES,
    sdr.IS_DISCOUNT_ON_TOTAL as IS_DISCOUNT_ON_TOTAL,
    sdr.IS_RESERVED_TICKETS as IS_RESERVED_TICKETS

FROM
    user_subscriptions us
JOIN subscription_plans sp ON sp.ID = us.PLAN_ID
LEFT JOIN subscription_discount_rules sdr ON sdr.PLAN_ID = sp.ID
WHERE
    us.USER_ID = ?
    AND us.START_DATE <= ?
    AND us.END_DATE >= ?
	AND sp.STATUS = 1
    AND IFNULL(us.USAGE_COUNT,0) < IFNULL(sdr.MAX_OCCURENCES,0)
    AND (
        sp.IS_SPECIFIC_CITY = 0
        OR EXISTS (
            SELECT 1 FROM subscription_scope_mapping ssm
            WHERE ssm.PLAN_ID = sp.ID AND ssm.ENTITY_TYPE = 'C' AND ssm.ENTITY_ID = ? AND STATUS = 1
        )
    )

    AND (
        sp.IS_SPECIFIC_VENUE = 0
        OR EXISTS (
            SELECT 1 FROM subscription_scope_mapping ssm
            WHERE ssm.PLAN_ID = sp.ID AND ssm.ENTITY_TYPE = 'V' AND ssm.ENTITY_ID = ? AND STATUS = 1
        )
    )

    AND (
        sp.IS_SPECIFIC_CATEGORY = 0
        OR EXISTS (
            SELECT 1 FROM subscription_scope_mapping ssm
            WHERE ssm.PLAN_ID = sp.ID AND ssm.ENTITY_TYPE = 'T' AND ssm.ENTITY_ID = ? AND STATUS = 1
        )
    )

    AND (
        sp.IS_SPECIFIC_EVENT = 0
        OR EXISTS (
            SELECT 1 FROM subscription_scope_mapping ssm
            WHERE ssm.PLAN_ID = sp.ID AND ssm.ENTITY_TYPE = 'E' AND ssm.ENTITY_ID = ? AND STATUS = 1
        )
    )

ORDER BY sp.ID
${paginationClause}

            `
            const params = [USER_ID, TODAY, TODAY, CITY_ID, VENUE_ID, CATEGORY_ID, EVENT_ID];

            mm.executeQueryData(query, params, supportKey, (error, results) => {
                if (error) {
                    console.error(error);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                    return res.status(400).json({
                        code: 400,
                        message: "Failed to get user subscription plans.",
                    });
                }
                else {
                    return res.status(200).json({
                        code: 200,
                        message: "success",
                        data: results
                    });
                }
            });
        }
    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.subscribePlanTW = (req, res) => {
    const errors = validationResult(req);
    const supportKey = req.headers['supportkey'];

    const data = reqData(req);
    const txnData = reqTxnData(req);

    if (!errors.isEmpty()) {
        console.log(errors);
        return res.status(422).json({
            code: 422,
            message: errors.errors
        });
    }

    try {
        const connection = mm.openConnection();
        mm.executeDML(`INSERT INTO ${userSubscriptions} SET ?`, data, supportKey, connection, (insertErr, insertRes) => {
            if (insertErr) {
                console.log(insertErr);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(insertErr)}`, applicationkey);
                mm.rollbackConnection(connection);
                return res.status(400).json({
                    code: 400,
                    message: "Failed to insert userSubscriptions..."
                });
            }
            else {
                mm.executeDML(`INSERT INTO user_plan_subscription_transactions SET ?`, txnData, supportKey, connection, (txnErr, txnRes) => {
                    if (txnErr) {
                        mm.rollbackConnection(connection);
                        console.log(txnErr);
                        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(txnErr)}`, applicationkey);
                    }
                    else {
                        mm.executeDML(`select * from  view_user_subscriptions where ID=?`, insertRes.insertId, supportKey, connection, (txnErr, result) => {
                            if (txnErr) {
                                mm.rollbackConnection(connection);
                                console.log(txnErr);
                                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(txnErr)}`, applicationkey);
                            }
                            addMemberLogs(data.USER_ID, 'SUBSCRIBE_PLAN', `Subscribed to plan ${req.body.PLAN_NAME}`, 'Success', null, data.PLAN_ID);
                            var CONTENTSID = 'HX22e6314e539019b8424e33ac19f1d791'
                            var BODY = JSON.stringify({
                                '1': result[0].PLAN_NAME,
                                '2': data.START_DATE,
                                '3': data.END_DATE,
                                '4': result[0].DESCRIPTION,
                            })
                            mm.sendWASMS(result[0].MOBILE_NO, BODY, CONTENTSID, (error, resultswsms) => {
                                if (error) {
                                    console.error("Error sending Message:", error);
                                }
                                else {
                                    console.log("Message sent successfully:", resultswsms);
                                }
                            })
                            mm.commitConnection(connection);
                            return res.status(200).json({
                                code: 200,
                                message: "Plan subscribed successfully."
                            });
                        });
                    }
                });
            }
        });
    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        res.status(500).json({
            message: "Something went wrong."
        });
    }
};

exports.getMembershipSummary = (req, res) => {
    const userId = req.body.USER_ID;
    const pageIndex = req.body.pageIndex || 1;
    const pageSize = req.body.pageSize || 10;

    if (!userId) {
        return res.status(400).json({ code: 400, message: "USER_ID is required" });
    }

    const start = (pageIndex - 1) * pageSize;
    const end = parseInt(pageSize);

    const supportKey = req.headers['supportkey'];



    try {
        const countQuery = `SELECT COUNT(*) as cnt FROM user_subscriptions WHERE USER_ID = ?   `;

        mm.executeQueryData(countQuery, [userId], supportKey, (error, countRes) => {
            if (error) {
                console.error(error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                return res.status(400).json({
                    code: 400,
                    message: "Failed to fetch count."
                });
            }
            else {
                const dataQuery = `
                           SELECT
                                    us.ID AS SUBSCRIPTION_ID,
                                    us.USER_ID,
                                    us.PLAN_ID,
                                    sp.NAME as PLAN_NAME,
                                    sp.RATE as RATE,
                                    us.START_DATE,
                                    us.END_DATE,
                                    us.USAGE_COUNT,
                                    us.TOTAL_TICKET_RESERVED,
                                    us.TOTAL_DISCOUNT_RECEVIED,
                                    sdr.EARLY_ACCESS_ALLOWED,
                                    sdr.EARLY_ACCESS_NOS,
                                    sdr.MAX_OCCURENCES,
                                    sdr.RESERVATION_PER_EVENT,
                                    sdr.DISCOUNT_TYPE,
                                    sdr.DISCOUNT_VALUE,
                                    sdr.MAX_DISCOONT_PER_TICKET,
                                    sdr.MAX_TOTAL_DISCOUNT,
                                    sp.ADDITIONAL_DETAILS,
                                    GREATEST(0, DATEDIFF(us.END_DATE, CURDATE())) AS REMAINING_DAYS,
                                    us.STATUS,
                                    us.DISCOUNTED_TICKETS_NOS
                                FROM user_subscriptions us
                                LEFT JOIN subscription_discount_rules sdr
                                    ON us.PLAN_ID = sdr.PLAN_ID
                                LEFT JOIN subscription_plans sp
                                    ON us.PLAN_ID = sp.ID
                                WHERE us.USER_ID = ?
                                GROUP BY
                                    us.ID,
                                    us.USER_ID,
                                    us.PLAN_ID,
                                    us.START_DATE,
                                    us.END_DATE,
                                    us.USAGE_COUNT,
                                    us.TOTAL_TICKET_RESERVED,
                                    us.TOTAL_DISCOUNT_RECEVIED,
                                    sdr.EARLY_ACCESS_ALLOWED,
                                    sdr.EARLY_ACCESS_NOS,
                                    sdr.MAX_OCCURENCES,
                                    sdr.RESERVATION_PER_EVENT,
                                    sdr.DISCOUNT_TYPE,
                                    sdr.DISCOUNT_VALUE,
                                    sdr.MAX_DISCOONT_PER_TICKET,
                                    sdr.MAX_TOTAL_DISCOUNT
                                ORDER BY us.ID DESC LIMIT ${start}, ${end} `;

                mm.executeQueryData(dataQuery, [userId], supportKey, (error, dataRes) => {
                    if (error) {
                        console.error(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        return res.status(400).json({
                            code: 400,
                            message: "Failed to fetch subscription data."
                        });
                    }
                    else {
                        res.status(200).json({
                            code: 200,
                            message: "success",
                            count: countRes[0].cnt,
                            data: dataRes
                        });
                    }
                });
            }
        });
    } catch (err) {
        console.error(err);
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.calculateUserSubscriptionUsageWithoutBenefits = async (req, res) => {
    const { TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, USER_ID, PLAN_ID, HOISTING_TYPE } = req.body;
    const supportKey = req.headers['supportkey'];
    const MH_STATE_ID = 1;

    if (!Array.isArray(TICKETS) || TICKETS.length === 0 || !VENUE_STATE_ID || !EVENT_DETAIL_ID) {
        return res.status(400).json({
            code: 400,
            message: "parameters are required."
        });
    }

    try {
        const ticketGSTData = await eventticketbooking
            .findById(EVENT_DETAIL_ID)
            .select("BOOKING_FEE BOOKING_FEE_TYPE AVAILABLE_FOR_BOOKING BOOKED_SEATS SEAT_LAYOUT_JSON RESERVER_SEAT_BOOKINGS RESERVATION_MODE VENUE_RESERVED_SEATS AVAILABLE_SEATS AVAILABLE");

        // Fetch user plan transactions
        const userSubscriptions = await new Promise((resolve, reject) => {
            mm.executeQueryData(`SELECT * FROM plan_transactions WHERE MEMBER_ID = ? AND PLAN_ID = ? AND STATUS = 'P' AND EVENT_TICKETBOOKING_ID = ? AND HOSTING_TYPE = ? AND RESERVER_MODE = ?`, [USER_ID, PLAN_ID, EVENT_DETAIL_ID, HOISTING_TYPE, ticketGSTData.RESERVATION_MODE], supportKey, (err, result) => {
                if (err) reject(err);
                else resolve(result);
            }
            );
        });

        // Build sectionCounts from plan_transactions data
        const sectionCounts = {};
        for (const sub of userSubscriptions) {
            const section = sub.SECTION_NAME;
            if (!sectionCounts[section]) {
                sectionCounts[section] = { reserved: 0, regular: 0 };
            }
            sectionCounts[section].reserved += parseInt(sub.RESERVERED_SEAT || 0);
            sectionCounts[section].regular += parseInt(sub.REGULAR_TICKET || 0);
        }

        if (!userSubscriptions || userSubscriptions.length === 0 && HOISTING_TYPE !== 'C') {
            return res.status(400).json({
                code: 400,
                message: "No active subscription found."
            });
        }

        // Flatten ticket prices for fee & tax calculations
        let expandedTickets = [];


        if (HOISTING_TYPE === 'C') {
            // For 'C', flatten seat-level tickets including is_reserved flag
            for (const ticket of TICKETS) {
                for (const seat of ticket.SEAT_NUMBERS) {
                    expandedTickets.push({
                        PRICE: parseFloat(seat.price || 0),
                        BOOKING_FEE: parseFloat(seat.booking_fee || 0),
                        IS_RESERVED: !!seat.is_reserved
                    });
                }
            }
        } else {
            // For other types, assume TICKETS have quantity and sectionPrice
            for (const ticket of TICKETS) {
                for (let i = 0; i < (ticket.QUANTITY || 0); i++) {
                    expandedTickets.push({
                        PRICE: parseFloat(ticket.sectionprice || 0),
                        BOOKING_FEE: parseFloat(ticket.BOOKING_FEE || 0),
                        BOOKING_FEE_TYPE: ticket.BOOKING_TYPE || "R",
                    });
                }
            }

        }
        let totalBookingFee = 0;
        for (const t of expandedTickets) {
            if (t.BOOKING_FEE_TYPE === "P") {
                totalBookingFee += (t.PRICE * t.BOOKING_FEE) / 100;
            } else {
                totalBookingFee += t.BOOKING_FEE;
            }
        }
        const isMaharashtra = VENUE_STATE_ID == MH_STATE_ID;

        let SGST = 0, CGST = 0, IGST = 0;
        let SGSTPrice = 0, CGSTPrice = 0, IGSTPrice = 0;
        if (isMaharashtra) {
            SGST = 0.09;
            CGST = 0.09;
            SGSTPrice = totalBookingFee * SGST;
            CGSTPrice = totalBookingFee * CGST;
        } else {
            IGST = 0.18;
            IGSTPrice = totalBookingFee * IGST;
        }

        const TOTAL_PRICE = expandedTickets.reduce((sum, t) => sum + t.PRICE, 0);
        const FINAL_PRICE = parseFloat((TOTAL_PRICE + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2));


        if (ticketGSTData.RESERVATION_MODE == "S") {
            if (HOISTING_TYPE === 'S') {
                try {
                    let layout = ticketGSTData.SEAT_LAYOUT_JSON;
                    if (typeof layout === "string") layout = JSON.parse(layout);

                    const layoutChildren = layout?.children || [];

                    // Traverse each layer
                    layoutChildren.forEach(layer => {
                        if (!Array.isArray(layer.children)) return;

                        layer.children.forEach(group => {
                            if (!Array.isArray(group.children)) return;

                            group.children.forEach(child => {
                                const sectionName = child?.attrs?.SN;
                                if (!sectionName || !sectionCounts[sectionName]) return;

                                const sectionCount = sectionCounts[sectionName];

                                const planSeats = parseInt(child.attrs.PLAN_SEATS || 0);
                                const regularSeats = parseInt(child.attrs.REGULAR_SEATS || 0);
                                const available = parseInt(child.attrs.AVAILABLE || 0);

                                // Update counts
                                child.attrs.PLAN_SEATS = (planSeats + sectionCount.reserved).toString();
                                child.attrs.REGULAR_SEATS = (regularSeats + sectionCount.regular).toString();
                                // child.attrs.AVAILABLE = (available + sectionCount.reserved + sectionCount.regular).toString();
                            });
                        });
                    });


                    // Final DB update
                    const totalReservedTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.reserved, 0);
                    const totalRegularTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.regular, 0);
                    const totalTickets = totalReservedTickets + totalRegularTickets;

                    await eventticketbooking.findByIdAndUpdate(EVENT_DETAIL_ID, {
                        $set: {
                            SEAT_LAYOUT_JSON: JSON.stringify(layout),
                            AVAILABLE_FOR_BOOKING: (ticketGSTData.AVAILABLE_FOR_BOOKING || 0) + totalTickets,
                            BOOKED_SEATS: (ticketGSTData.BOOKED_SEATS || 0) - totalTickets,
                            RESERVER_SEAT_BOOKINGS: (ticketGSTData.RESERVER_SEAT_BOOKINGS || 0) - totalReservedTickets
                        }
                    });


                } catch (error) {
                    console.error(error);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                    return res.status(500).json({ code: 500, message: "Failed to update seat layout." });
                }
            } else if (HOISTING_TYPE === 'U') {
                try {
                    const seatLayoutJson = JSON.parse(ticketGSTData.SEAT_LAYOUT_JSON || "[]")

                    // Update each section based on the counts we tracked
                    for (const sectionName in sectionCounts) {
                        const section = seatLayoutJson.find(s => s.SEAT_TYPE_NAME === sectionName);
                        if (section) {
                            const counts = sectionCounts[sectionName];

                            // Update reserved seats (PLAN_SEATS and RESERVED_SEATS)
                            // section.PLAN_SEATS = (parseInt(section.PLAN_SEATS || "0") + counts.reserved).toString();
                            section.PLAN_BOOKED = (parseInt(section.PLAN_BOOKED || "0") - counts.reserved).toString();

                            // Update regular seats
                            section.REGULAR_BOOKED = (parseInt(section.REGULAR_BOOKED || "0") - counts.regular).toString();
                            // section.REGULAR_SEATS = parseInt(section.REGULAR_SEATS || 0) + counts.regular;
                            section.TOTAL_BOOKED = (parseInt(section.TOTAL_BOOKED || "0") - (counts.regular + counts.reserved)).toString();

                            // section.AVAILABLE_SEATS = (parseInt(section.AVAILABLE_SEATS) + (counts.reserved + counts.regular)).toString();
                            // section.AVAILABLE = (parseInt(section.AVAILABLE) + (counts.reserved + counts.regular)).toString();
                        }
                    }

                    // Calculate total reserved tickets across all sections

                    const totalReservedTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.reserved, 0);
                    const totalRegularTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.regular, 0);
                    const totalTickets = totalReservedTickets + totalRegularTickets;

                    await eventticketbooking.findByIdAndUpdate(EVENT_DETAIL_ID, {
                        $set: {
                            SEAT_LAYOUT_JSON: JSON.stringify(seatLayoutJson),
                            AVAILABLE_FOR_BOOKING: (ticketGSTData.AVAILABLE_FOR_BOOKING || 0) + totalTickets,
                            BOOKED_SEATS: (ticketGSTData.BOOKED_SEATS || 0) - totalTickets,
                            RESERVER_SEAT_BOOKINGS: (ticketGSTData.RESERVER_SEAT_BOOKINGS || 0) - totalReservedTickets
                        }
                    });

                } catch (updateError) {
                    console.error(updateError);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(updateError)}`, applicationkey);
                    return res.status(500).json({ code: 500, message: "Failed to update seat layout." });
                }
            }
        } else if (ticketGSTData.RESERVATION_MODE == "V") {
            try {
                if (HOISTING_TYPE === 'S') {
                    let layout = ticketGSTData.SEAT_LAYOUT_JSON;
                    if (typeof layout === "string") layout = JSON.parse(layout);

                    const layoutChildren = layout?.children || [];

                    // Traverse each layer
                    layoutChildren.forEach(layer => {
                        if (!Array.isArray(layer.children)) return;

                        layer.children.forEach(group => {
                            if (!Array.isArray(group.children)) return;

                            group.children.forEach(child => {
                                const sectionName = child?.attrs?.SN;
                                if (!sectionName || !sectionCounts[sectionName]) return;

                                const sectionCount = sectionCounts[sectionName];
                                const regularSeats = parseInt(child.attrs.REGULAR_SEATS || 0);
                                const available = parseInt(child.attrs.AVAILABLE || 0);

                                // In V mode, we only update REGULAR_SEATS (no PLAN_SEATS)
                                child.attrs.REGULAR_SEATS = (regularSeats + sectionCount.regular).toString();
                                // child.attrs.AVAILABLE = (available + sectionCount.regular).toString();
                            });
                        });
                    });

                    const totalReservedTickets = Object.values(sectionCounts).reduce((sum, counts) => sum + counts.reserved, 0);
                    const totalRegularTickets = Object.values(sectionCounts).reduce((sum, counts) => sum + counts.regular, 0);
                    const totalTickets = totalReservedTickets + totalRegularTickets;

                    // Final DB update for V mode
                    await eventticketbooking.findByIdAndUpdate(EVENT_DETAIL_ID, {
                        $set: {
                            SEAT_LAYOUT_JSON: JSON.stringify(layout),
                            AVAILABLE_FOR_BOOKING: (ticketGSTData.AVAILABLE_FOR_BOOKING || 0) + totalTickets,
                            BOOKED_SEATS: (ticketGSTData.BOOKED_SEATS || 0) - totalTickets,
                            RESERVER_SEAT_BOOKINGS: (ticketGSTData.RESERVER_SEAT_BOOKINGS || 0) - totalReservedTickets,
                            VENUE_RESERVED_SEATS: (parseInt(ticketGSTData.VENUE_RESERVED_SEATS || 0)) + totalReservedTickets
                        }
                    });


                } else if (HOISTING_TYPE === 'U') {
                    const seatLayoutJson = JSON.parse(ticketGSTData.SEAT_LAYOUT_JSON || "[]");

                    // Update each section based on the counts we tracked
                    for (const sectionName in sectionCounts) {
                        const section = seatLayoutJson.find(s => s.SEAT_TYPE_NAME === sectionName);
                        if (section) {
                            const counts = sectionCounts[sectionName];

                            // In V mode, we only update REGULAR_SEATS (no PLAN_SEATS)
                            // section.REGULAR_SEATS = parseInt(section.REGULAR_SEATS || 0) + counts.regular;
                            section.REGULAR_BOOKED = (parseInt(section.REGULAR_BOOKED || "0") - counts.regular).toString();
                            section.TOTAL_BOOKED = (parseInt(section.TOTAL_BOOKED || "0") - (counts.regular + counts.reserved)).toString();
                            // Update available seats
                            // section.AVAILABLE_SEATS = (parseInt(section.AVAILABLE_SEATS || 0) + (counts.regular + counts.reserved)).toString();
                            // section.AVAILABLE = (parseInt(section.AVAILABLE || 0) + (counts.regular + counts.reserved)).toString();

                        }
                    }

                    // Update the event document for V mode

                    const totalRegularTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.regular, 0);
                    const totalReservedTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.reserved, 0);
                    const totalTickets = totalRegularTickets + totalReservedTickets;

                    await eventticketbooking.findByIdAndUpdate(EVENT_DETAIL_ID, {
                        $set: {
                            SEAT_LAYOUT_JSON: JSON.stringify(seatLayoutJson),
                            AVAILABLE_FOR_BOOKING: parseInt(ticketGSTData.AVAILABLE_FOR_BOOKING || 0) + totalTickets,
                            BOOKED_SEATS: parseInt(ticketGSTData.BOOKED_SEATS || 0) - totalTickets,
                            RESERVER_SEAT_BOOKINGS: parseInt(ticketGSTData.RESERVER_SEAT_BOOKINGS || 0) - totalReservedTickets,
                            VENUE_RESERVED_SEATS: parseInt(ticketGSTData.VENUE_RESERVED_SEATS || 0) + totalReservedTickets
                        }
                    });
                }

            } catch (error) {
                console.error(error);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                return res.status(500).json({ code: 500, message: "Failed to update seat layout for V mode." });
            }
        }


        // Set plan transactions to removed
        mm.executeQueryData(
            `UPDATE plan_transactions SET REMOVED_DATETIME = "${mm.getSystemDate()}", STATUS = "R" WHERE MEMBER_ID = ? AND PLAN_ID = ? AND EVENT_TICKETBOOKING_ID = ? AND HOSTING_TYPE = ? AND RESERVER_MODE = ?`,
            [USER_ID, PLAN_ID, EVENT_DETAIL_ID, HOISTING_TYPE, ticketGSTData.RESERVATION_MODE],
            supportKey,
            (err, result) => {
                if (err) {
                    console.error(err);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                    return res.status(500).json({
                        code: 500,
                        message: "Something went wrong."
                    });
                } else {
                    return res.status(200).json({
                        code: 200,
                        finalAmount: FINAL_PRICE,
                        totalTickets: expandedTickets.length,
                        totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
                        SGST: SGST * 100,
                        CGST: CGST * 100,
                        IGST: IGST * 100,
                        SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
                        CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
                        IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
                        totalTaxPrice: parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2)),
                        totalPrice: parseFloat(TOTAL_PRICE.toFixed(2)),
                        message: "Final amount calculated without subscription benefits."
                    });
                }
            }
        );
    } catch (error) {
        console.error(error);
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        return res.status(500).json({ code: 500, message: "Something went wrong." });
    }
};

exports.removeBefits = async (req, res) => {
    const { TICKETS, USER_ID, PLAN_ID, HOISTING_TYPE } = req.body;
    var EVENT_DETAIL_ID = req.body.EVENT_TICKET_BOOKING_ID
    const supportKey = req.headers['supportkey'];
    const MH_STATE_ID = 1;

    if (!EVENT_DETAIL_ID || !USER_ID || !PLAN_ID || !HOISTING_TYPE) {
        return res.status(400).json({
            code: 400,
            message: "parameters are required."
        });
    }

    try {
        const ticketGSTData = await eventticketbooking
            .findById(EVENT_DETAIL_ID)
            .select("BOOKING_FEE BOOKING_FEE_TYPE AVAILABLE_FOR_BOOKING BOOKED_SEATS SEAT_LAYOUT_JSON RESERVER_SEAT_BOOKINGS RESERVATION_MODE VENUE_RESERVED_SEATS AVAILABLE_SEATS AVAILABLE");

        // Fetch user plan transactions
        const userSubscriptions = await new Promise((resolve, reject) => {
            mm.executeQueryData(
                `SELECT * FROM plan_transactions
                 WHERE MEMBER_ID = ? AND PLAN_ID = ? AND STATUS = 'P'
                 AND EVENT_TICKETBOOKING_ID = ? AND HOSTING_TYPE = ? AND RESERVER_MODE = ?`,
                [USER_ID, PLAN_ID, EVENT_DETAIL_ID, HOISTING_TYPE, ticketGSTData.RESERVATION_MODE],
                supportKey,
                (err, result) => {
                    if (err) reject(err);
                    else resolve(result);
                }
            );
        });

        // Build sectionCounts from plan_transactions data
        const sectionCounts = {};
        for (const sub of userSubscriptions) {
            const section = sub.SECTION_NAME;
            if (!sectionCounts[section]) {
                sectionCounts[section] = { reserved: 0, regular: 0 };
            }
            sectionCounts[section].reserved += parseInt(sub.RESERVERED_SEAT || 0);
            sectionCounts[section].regular += parseInt(sub.REGULAR_TICKET || 0);
        }

        if (HOISTING_TYPE !== 'C') {
            if (!userSubscriptions || userSubscriptions.length === 0) {
                return res.status(400).json({
                    code: 400,
                    message: "No active subscription found."
                });
            }
        }

        // Flatten ticket prices for fee & tax calculations
        let expandedTickets = [];
        for (const ticket of TICKETS) {
            for (let i = 0; i < ticket.QUANTITY; i++) {
                expandedTickets.push({
                    PRICE: parseFloat(ticket.sectionprice || 0)
                });
            }
        }




        if (ticketGSTData.RESERVATION_MODE == "S") {
            if (HOISTING_TYPE === 'S') {
                try {
                    let layout = ticketGSTData.SEAT_LAYOUT_JSON;
                    if (typeof layout === "string") layout = JSON.parse(layout);

                    const layoutChildren = layout?.children || [];

                    // Traverse each layer
                    layoutChildren.forEach(layer => {
                        if (!Array.isArray(layer.children)) return;

                        layer.children.forEach(group => {
                            if (!Array.isArray(group.children)) return;

                            group.children.forEach(child => {
                                const sectionName = child?.attrs?.SN;
                                if (!sectionName || !sectionCounts[sectionName]) return;

                                const sectionCount = sectionCounts[sectionName];

                                const planSeats = parseInt(child.attrs.PLAN_SEATS || 0);
                                const regularSeats = parseInt(child.attrs.REGULAR_SEATS || 0);
                                const available = parseInt(child.attrs.AVAILABLE || 0);

                                // Update counts
                                child.attrs.PLAN_SEATS = (planSeats + sectionCount.reserved).toString();
                                child.attrs.REGULAR_SEATS = (regularSeats + sectionCount.regular).toString();
                                child.attrs.AVAILABLE = (available + sectionCount.reserved + sectionCount.regular).toString();
                            });
                        });
                    });


                    // Final DB update
                    const totalReservedTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.reserved, 0);
                    const totalRegularTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.regular, 0);
                    const totalTickets = totalReservedTickets + totalRegularTickets;

                    await eventticketbooking.findByIdAndUpdate(EVENT_DETAIL_ID, {
                        $set: {
                            SEAT_LAYOUT_JSON: JSON.stringify(layout),
                            AVAILABLE_FOR_BOOKING: (ticketGSTData.AVAILABLE_FOR_BOOKING || 0) + totalTickets,
                            BOOKED_SEATS: (ticketGSTData.BOOKED_SEATS || 0) - totalTickets,
                            RESERVER_SEAT_BOOKINGS: (ticketGSTData.RESERVER_SEAT_BOOKINGS || 0) - totalReservedTickets
                        }
                    });


                } catch (error) {
                    console.error(error);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                    return res.status(500).json({ code: 500, message: "Failed to update seat layout." });
                }
            } else if (HOISTING_TYPE === 'U') {
                try {
                    const seatLayoutJson = JSON.parse(ticketGSTData.SEAT_LAYOUT_JSON || "[]")

                    // Update each section based on the counts we tracked
                    for (const sectionName in sectionCounts) {
                        const section = seatLayoutJson.find(s => s.SEAT_TYPE_NAME === sectionName);
                        if (section) {
                            const counts = sectionCounts[sectionName];

                            // Update reserved seats (PLAN_SEATS and RESERVED_SEATS)
                            // section.PLAN_SEATS = (parseInt(section.PLAN_SEATS || "0") + counts.reserved).toString();
                            section.PLAN_BOOKED = (parseInt(section.PLAN_BOOKED || "0") - counts.reserved).toString();
                            // Update regular seats
                            // section.REGULAR_SEATS = parseInt(section.REGULAR_SEATS || 0) + counts.regular;
                            section.REGULAR_BOOKED = (parseInt(section.REGULAR_BOOKED || "0") - counts.regular).toString();
                            section.TOTAL_BOOKED = (parseInt(section.TOTAL_BOOKED || "0") - (counts.regular + counts.reserved)).toString();
                            // Update available seats (total capacity minus all booked seats)
                            // section.AVAILABLE_SEATS = (parseInt(section.AVAILABLE_SEATS) + (counts.reserved + counts.regular)).toString();
                            // section.AVAILABLE = (parseInt(section.AVAILABLE) + (counts.reserved + counts.regular)).toString();
                        }
                    }

                    // Calculate total reserved tickets across all sections

                    const totalReservedTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.reserved, 0);
                    const totalRegularTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.regular, 0);
                    const totalTickets = totalReservedTickets + totalRegularTickets;

                    await eventticketbooking.findByIdAndUpdate(EVENT_DETAIL_ID, {
                        $set: {
                            SEAT_LAYOUT_JSON: JSON.stringify(seatLayoutJson),
                            AVAILABLE_FOR_BOOKING: (ticketGSTData.AVAILABLE_FOR_BOOKING || 0) + totalTickets,
                            BOOKED_SEATS: (ticketGSTData.BOOKED_SEATS || 0) - totalTickets,
                            RESERVER_SEAT_BOOKINGS: (ticketGSTData.RESERVER_SEAT_BOOKINGS || 0) - totalReservedTickets
                        }
                    });

                } catch (updateError) {
                    console.error(updateError);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(updateError)}`, applicationkey);
                    return res.status(500).json({ code: 500, message: "Failed to update seat layout." });
                }
            }
        } else if (ticketGSTData.RESERVATION_MODE == "V") {
            try {
                if (HOISTING_TYPE === 'S') {
                    let layout = ticketGSTData.SEAT_LAYOUT_JSON;
                    if (typeof layout === "string") layout = JSON.parse(layout);

                    const layoutChildren = layout?.children || [];

                    // Traverse each layer
                    layoutChildren.forEach(layer => {
                        if (!Array.isArray(layer.children)) return;

                        layer.children.forEach(group => {
                            if (!Array.isArray(group.children)) return;

                            group.children.forEach(child => {
                                const sectionName = child?.attrs?.SN;
                                if (!sectionName || !sectionCounts[sectionName]) return;

                                const sectionCount = sectionCounts[sectionName];
                                const regularSeats = parseInt(child.attrs.REGULAR_SEATS || 0);
                                const available = parseInt(child.attrs.AVAILABLE || 0);

                                // In V mode, we only update REGULAR_SEATS (no PLAN_SEATS)
                                child.attrs.REGULAR_SEATS = (regularSeats + sectionCount.regular).toString();
                                child.attrs.AVAILABLE = (available + sectionCount.regular).toString();
                            });
                        });
                    });

                    const totalReservedTickets = Object.values(sectionCounts).reduce((sum, counts) => sum + counts.reserved, 0);
                    const totalRegularTickets = Object.values(sectionCounts).reduce((sum, counts) => sum + counts.regular, 0);
                    const totalTickets = totalReservedTickets + totalRegularTickets;

                    // Final DB update for V mode
                    await eventticketbooking.findByIdAndUpdate(EVENT_DETAIL_ID, {
                        $set: {
                            SEAT_LAYOUT_JSON: JSON.stringify(layout),
                            AVAILABLE_FOR_BOOKING: (ticketGSTData.AVAILABLE_FOR_BOOKING || 0) + totalTickets,
                            BOOKED_SEATS: (ticketGSTData.BOOKED_SEATS || 0) - totalTickets,
                            RESERVER_SEAT_BOOKINGS: (ticketGSTData.RESERVER_SEAT_BOOKINGS || 0) - totalReservedTickets,
                            VENUE_RESERVED_SEATS: (parseInt(ticketGSTData.VENUE_RESERVED_SEATS || 0)) + totalReservedTickets
                        }
                    });


                } else if (HOISTING_TYPE === 'U') {
                    const seatLayoutJson = JSON.parse(ticketGSTData.SEAT_LAYOUT_JSON || "[]");

                    // Update each section based on the counts we tracked
                    for (const sectionName in sectionCounts) {
                        const section = seatLayoutJson.find(s => s.SEAT_TYPE_NAME === sectionName);
                        if (section) {
                            const counts = sectionCounts[sectionName];

                            // In V mode, we only update REGULAR_SEATS (no PLAN_SEATS)
                            // section.REGULAR_SEATS = parseInt(section.REGULAR_SEATS || 0) + counts.regular;
                            section.REGULAR_BOOKED = (parseInt(section.REGULAR_BOOKED || "0") - counts.regular).toString();
                            section.TOTAL_BOOKED = (parseInt(section.TOTAL_BOOKED || "0") - (counts.regular + counts.reserved)).toString();
                            // Update available seats
                            // section.AVAILABLE_SEATS = (parseInt(section.AVAILABLE_SEATS || 0) + (counts.regular + counts.reserved)).toString();
                            // section.AVAILABLE = (parseInt(section.AVAILABLE || 0) + (counts.regular + counts.reserved)).toString();

                        }
                    }

                    // Update the event document for V mode

                    const totalRegularTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.regular, 0);
                    const totalReservedTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.reserved, 0);
                    const totalTickets = totalRegularTickets + totalReservedTickets;

                    await eventticketbooking.findByIdAndUpdate(EVENT_DETAIL_ID, {
                        $set: {
                            SEAT_LAYOUT_JSON: JSON.stringify(seatLayoutJson),
                            AVAILABLE_FOR_BOOKING: parseInt(ticketGSTData.AVAILABLE_FOR_BOOKING || 0) + totalTickets,
                            BOOKED_SEATS: parseInt(ticketGSTData.BOOKED_SEATS || 0) - totalTickets,
                            RESERVER_SEAT_BOOKINGS: parseInt(ticketGSTData.RESERVER_SEAT_BOOKINGS || 0) - totalReservedTickets,
                            VENUE_RESERVED_SEATS: parseInt(ticketGSTData.VENUE_RESERVED_SEATS || 0) + totalReservedTickets
                        }
                    });
                }

            } catch (error) {
                console.error(error);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                return res.status(500).json({ code: 500, message: "Failed to update seat layout for V mode." });
            }
        }


        // Set plan transactions to removed
        mm.executeQueryData(
            `UPDATE plan_transactions SET REMOVED_DATETIME = "${mm.getSystemDate()}", STATUS = "R" WHERE MEMBER_ID = ? AND PLAN_ID = ? AND EVENT_TICKETBOOKING_ID = ? AND HOSTING_TYPE = ? AND RESERVER_MODE = ?`,
            [USER_ID, PLAN_ID, EVENT_DETAIL_ID, HOISTING_TYPE, ticketGSTData.RESERVATION_MODE],
            supportKey,
            (err, result) => {
                if (err) {
                    console.error(err);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                    return res.status(500).json({
                        code: 500,
                        message: "Something went wrong."
                    });
                } else {
                    return res.status(200).json({
                        code: 200,
                        message: "Subscription benefits removed successfully.",
                    });
                }
            }
        );
    } catch (error) {
        console.error(error);
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        return res.status(500).json({ code: 500, message: "Something went wrong." });
    }
};

// darshan sir created this function on 11-07-2025
exports.removeBenifits = async (req, res) => {
    const { USER_ID, PLAN_ID, EVENT_DETAIL_ID, IS_PLAN_USED } = req.body;
    const supportKey = req.headers['supportkey'];

    if (!USER_ID || !PLAN_ID || !EVENT_DETAIL_ID || !IS_PLAN_USED) {
        return res.status(400).json({
            code: 400,
            message: "Missing required parameters: USER_ID, PLAN_ID, EVENT_DETAIL_ID"
        });
    }

    try {
        if (IS_PLAN_USED == 1) {
            // 1. Fetch all related transactions
            const query = `SELECT * FROM plan_transactions 
                       WHERE MEMBER_ID = ? AND PLAN_ID = ? AND EVENT_TICKETBOOKING_ID = ?`;

            mm.executeQueryData(query, [USER_ID, PLAN_ID, EVENT_DETAIL_ID], supportKey, async (err, transactions) => {
                if (err) {
                    console.error("❗ Transaction query failed:", err);
                    return res.status(400).json({
                        code: 400,
                        message: "Failed to fetch transactions"
                    });
                }

                if (!transactions || transactions.length === 0) {
                    return res.status(404).json({
                        code: 404,
                        message: "No transactions found for this booking"
                    });
                }

                // 2. Fetch the eventticketbooking document
                const eventBooking = await eventticketbooking.findById(EVENT_DETAIL_ID);
                if (!eventBooking) {
                    return res.status(404).json({
                        code: 404,
                        message: "Event booking not found"
                    });
                }

                // 3. Revert seat allocations
                let totalReserved = 0;
                let totalRegular = 0;
                const hostingType = transactions[0].HOSTING_TYPE;

                // Parse seat layout
                let updatedLayout = typeof eventBooking.SEAT_LAYOUT_JSON === 'string'
                    ? JSON.parse(eventBooking.SEAT_LAYOUT_JSON)
                    : eventBooking.SEAT_LAYOUT_JSON;

                // Helper function to find seat node (for Konva JSON)
                function findSeatNodeBySN(node, targetSN) {
                    if (node?.attrs?.SN === targetSN) return node;
                    if (Array.isArray(node?.children)) {
                        for (const child of node.children) {
                            const found = findSeatNodeBySN(child, targetSN);
                            if (found) return found;
                        }
                    }
                    return null;
                }

                // Process each transaction
                for (const txn of transactions) {
                    totalReserved += parseInt(txn.RESERVERED_SEAT || 0);
                    totalRegular += parseInt(txn.REGULAR_TICKET || 0);

                    const sectionName = txn.SECTION_NAME;
                    const reserved = parseInt(txn.RESERVERED_SEAT || 0);
                    const regular = parseInt(txn.REGULAR_TICKET || 0);

                    // Handle different hosting types
                    if (hostingType === 'U') {
                        // Uniform seating (array format)
                        const section = updatedLayout.find(s =>
                            s.SEAT_TYPE_NAME?.toLowerCase() === sectionName?.toLowerCase() ||
                            s.SEAT_TYPE === sectionName
                        );

                        if (section) {
                            section.PLAN_SEATS = (parseInt(section.PLAN_SEATS || 0) + reserved).toString();
                            section.REGULAR_SEATS = (parseInt(section.REGULAR_SEATS || 0) + regular).toString();
                            section.AVAILABLE_SEATS = (parseInt(section.PLAN_SEATS) + parseInt(section.REGULAR_SEATS)).toString();
                        }
                    }
                    else if (hostingType === 'S') {
                        // Seat-specific (Konva JSON)
                        const seatNode = findSeatNodeBySN(updatedLayout, sectionName);
                        if (seatNode && seatNode.attrs) {
                            seatNode.attrs.PLAN_SEATS = (parseInt(seatNode.attrs.PLAN_SEATS || 0) + reserved).toString();
                            seatNode.attrs.REGULAR_SEATS = (parseInt(seatNode.attrs.REGULAR_SEATS || 0) + regular).toString();
                            seatNode.attrs.AVAILABLE = (parseInt(seatNode.attrs.PLAN_SEATS) + parseInt(seatNode.attrs.REGULAR_SEATS)).toString();
                        }
                    }
                }

                // 4. Update overall booking counts
                const totalReverted = totalReserved + totalRegular;
                eventBooking.BOOKED_SEATS = Math.max(0, (eventBooking.BOOKED_SEATS || 0) - totalReverted);
                eventBooking.RESERVER_SEAT_BOOKINGS = Math.max(0, (eventBooking.RESERVER_SEAT_BOOKINGS || 0) - totalReserved);

                // Update available seats based on hosting type
                if (hostingType === 'C') {
                    eventBooking.AVAILABLE_FOR_BOOKING = (eventBooking.AVAILABLE_FOR_BOOKING || 0) + totalReverted;
                } else {
                    eventBooking.SEAT_LAYOUT_JSON = JSON.stringify(updatedLayout);
                    // Recalculate total available seats
                    if (hostingType === 'U') {
                        eventBooking.AVAILABLE_FOR_BOOKING = updatedLayout.reduce(
                            (sum, section) => sum + parseInt(section.AVAILABLE_SEATS || 0), 0
                        );
                    } else if (hostingType === 'S') {
                        function sumAvailableSeats(node) {
                            let sum = 0;
                            if (node?.attrs?.AVAILABLE) sum += parseInt(node.attrs.AVAILABLE);
                            if (Array.isArray(node?.children)) {
                                node.children.forEach(child => sum += sumAvailableSeats(child));
                            }
                            return sum;
                        }
                        eventBooking.AVAILABLE_FOR_BOOKING = sumAvailableSeats(updatedLayout);
                    }
                }

                // 5. Save updated document
                await eventBooking.save();

                // 6. Delete transactions
                const deleteQuery = `DELETE FROM plan_transactions 
                                WHERE MEMBER_ID = ? AND PLAN_ID = ? AND EVENT_TICKETBOOKING_ID = ?`;

                mm.executeQueryData(deleteQuery, [USER_ID, PLAN_ID, EVENT_DETAIL_ID], supportKey, (delErr) => {
                    if (delErr) {
                        console.error("❗ Failed to delete transactions:", delErr);
                        return res.status(500).json({
                            code: 500,
                            message: "Benefits reverted but failed to clean transactions"
                        });
                    }

                    // 7. Update user subscription counts
                    const updateUserQuery = `UPDATE user_subscriptions 
                                        SET USAGE_COUNT = USAGE_COUNT - 1,
                                            TOTAL_TICKET_RESERVED = TOTAL_TICKET_RESERVED - ?
                                        WHERE USER_ID = ? AND PLAN_ID = ?`;

                    mm.executeQueryData(updateUserQuery, [totalReserved, USER_ID, PLAN_ID], supportKey, (updateErr) => {
                        if (updateErr) {
                            console.error("❗ Failed to update user subscription:", updateErr);
                        }

                        return res.status(200).json({
                            code: 200,
                            message: "Benefits successfully reverted",
                            revertedTickets: totalReverted,
                            revertedReserved: totalReserved,
                            seatLayout: updatedLayout

                        });
                    });
                });
            });
        } else {
            // 2. Fetch the eventticketbooking document
            const eventBooking = await eventticketbooking.findById(EVENT_DETAIL_ID);
            if (!eventBooking) {
                return res.status(404).json({
                    code: 404,
                    message: "Event booking not found"
                });
            } else {
                return res.status(200).json({
                    code: 200,
                    message: "Event booking not found",
                    seatLayout: eventBooking.SEAT_LAYOUT_JSON
                });
            }
        }
    } catch (ex) {
        console.error("❗ Exception in removeBenefits:", ex);
        return res.status(500).json({
            code: 500,
            message: "Internal server error",
            error: ex.message
        });
    }
};

exports.getusedEventwithPlan = (req, res) => {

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
            mm.executeQuery('select count(*) as cnt from user_used_plans where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get userSubscriptions count.",
                    });
                }
                else {
                    mm.executeQuery('select USER_ID,PLAN_ID,EVENT_ID,EVENT_NAME,EVENT_SCHEDULED_DETAILS_ID,PLAN_USED_DATETIME,SHOW_DATE,SHOW_TIME,VENUE_NAME,VENUE_CITY_NAME,RESERVE_SEAT_NOS,EVENT_IMAGE from user_used_plans where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get userSubscriptions information."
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
            res.status(400).json({
                code: 400,
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }

}

exports.checkEarlyAccess = (req, res) => {
    const USER_ID = req.body.USER_ID;
    const supportKey = req.headers['supportkey'];

    if (!USER_ID) {
        return res.status(400).json({
            code: 400,
            message: "Missing user_id"
        });
    }
    try {
        const query = `
        SELECT sdr.EARLY_ACCESS_ALLOWED
        FROM user_subscriptions vus
        JOIN subscription_discount_rules sdr ON vus.PLAN_ID = sdr.PLAN_ID
        WHERE vus.USER_ID = ?
          AND vus.STATUS = 'A'
          AND CURDATE() BETWEEN vus.START_DATE AND vus.END_DATE `;

        mm.executeQueryData(query, [USER_ID], supportKey, (err, results) => {
            if (err) {
                console.error(err);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(err), applicationkey);
                return res.status(400).json({
                    code: 400,
                    message: "failed to check early access."
                });
            }
            else {
                const isEarlyAccess = results.some(r => r.EARLY_ACCESS_ALLOWED == 1) ? 1 : 0;

                return res.status(200).json({
                    code: 200,
                    message: "Success",
                    IS_EARLY_ACCESS: isEarlyAccess
                });
            }
        });

    } catch (error) {
        console.error(error);
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        return res.status(500).json({
            code: 500,
            message: "something went wrong."
        });
    }

};

exports.subscribePlanold = (req, res) => {
    const errors = validationResult(req);
    const supportKey = req.headers['supportkey'];

    const data = reqData(req);
    const COUPON_ID = req.body.COUPON_ID;

    const txnData = reqTxnData(req);

    if (!errors.isEmpty()) {
        console.log(errors);
        return res.status(422).json({
            code: 422,
            message: errors.errors
        });
    }

    try {
        const connection = mm.openConnection();
        data.STATUS = 'A' // A- active plan

        mm.executeDML(`INSERT INTO ${userSubscriptions} SET ?`, data, supportKey, connection, (insertErr, insertRes) => {
            if (insertErr) {
                console.log(insertErr);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(insertErr)}`, applicationkey);
                mm.rollbackConnection(connection);
                return res.status(400).json({
                    code: 400,
                    message: "Failed to insert userSubscriptions..."
                });
            }
            else {
                mm.executeDML(`INSERT INTO user_plan_subscription_transactions SET ?`, txnData, supportKey, connection, (txnErr, txnRes) => {
                    if (txnErr) {
                        mm.rollbackConnection(connection);
                        console.log(txnErr);
                        return res.status(400).json({
                            code: 400,
                            message: "Failed to insert userSubscriptions..."
                        });
                    }
                    else {
                        mm.executeDML(`select * from  view_user_subscriptions where ID=?`, insertRes.insertId, supportKey, connection, async (txnErr, result) => {
                            if (txnErr) {
                                mm.rollbackConnection(connection);
                                console.log(txnErr);
                                return res.status(400).json({
                                    code: 400,
                                    message: "Failed to insert userSubscriptions..."
                                });
                            }
                            addMemberLogs(data.USER_ID, 'SUBSCRIBE_PLAN', `Subscribed to plan ${req.body.PLAN_NAME}`, 'Success', null, data.PLAN_ID);
                            const templatePath = path.join(__dirname, '../../utilities/templates/membershipPlan.html');
                            const template = fs.readFileSync(templatePath, 'utf8');

                            const date = new Date();
                            const formatted = date.toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
                            // const qrBuffer = await QRCode.toBuffer(filled, {
                            //     color: { dark: '#000', light: '#FFF' }
                            // });

                            // uploadFilesTos3(qrBuffer, `${formatted}.pdf`, 'membershipReceipt')
                            mm.executeDML(`update user_subscriptions SET PDF_URL=? WHERE ID=?`, [formatted, insertRes.insertId], supportKey, connection, (error, result123) => {
                                if (error) {
                                    console.log("error", error)
                                    mm.rollbackConnection(connection)
                                    return res.status(400).json({
                                        code: 400,
                                        message: "Failed to insert userSubscriptions..."
                                    });
                                }
                                else {
                                    const START_DATE = new Date( result[0].START_DATE);
                                    const END_DATE = new Date(result[0].END_DATE);
                                    const options = {
                                        weekday: 'short',
                                        day: '2-digit',
                                        month: 'short',
                                        year: 'numeric'
                                    };

                                    const formattedStartDate = START_DATE.toLocaleDateString('en-GB', options);
                                    const formattedEndDate = END_DATE.toLocaleDateString('en-GB', options);

                                    var CONTENTSID = 'HX22e6314e539019b8424e33ac19f1d791'
                                    var BODY = JSON.stringify({
                                        '1': result[0].PLAN_NAME,
                                        '2': formattedStartDate,
                                        '3': formattedEndDate,
                                        '4': result[0].DESCRIPTION,
                                    })

                                    console.log("BODY", BODY)
                                    // mm.sendWASMS(result[0].MOBILE_NO, BODY, CONTENTSID,'','',null,null,data.USER_ID, (error, resultswsms) => {
                                    //     if (error) {
                                    //         console.error("Error sending Message:", error);
                                    //     }
                                    //     else {
                                    //         console.log("Message sent successfully:", resultswsms);
                                    //     }
                                    // })
                                    // mm.sendDynamicEmail(9, insertRes.insertId, supportKey)
                                    if (data.IS_COUPON_APPLIED) {
                                        mm.executeQueryData(`UPDATE coupon_transactions SET IS_PAYMENT_DONE = 1 WHERE COUPON_ID=? AND MEMBER_ID =?`, [COUPON_ID, data.USER_ID], 'supportKey', async (updateErr) => {
                                            if (updateErr) {
                                                console.log("Failed to update coupon usage count:", updateErr);
                                            }
                                            // else {
                                            //     await userTicketBookingService.findOneAndUpdate({ _id: BOOKING_ID }, { COUPON_CODE: Details.CODE, DISCOUNT: parseFloat(Details.COUPON_DISCOUNT) })
                                            // }
                                        });
                                    }
                                    mm.commitConnection(connection);
                                    return res.status(200).json({
                                        code: 200,
                                        message: "Plan subscribed successfully."
                                    });
                                }
                            })


                        });
                    }
                });
            }
        });
    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        res.status(500).json({
            message: "Something went wrong."
        });
    }
};

exports.getPlanTransactionsdata = (req, res) => {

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
            mm.executeQuery('select count(*) as cnt from view_user_plan_subscription_transactions where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get userSubscriptions count.",
                    });
                }
                else {
                    console.log(results1);
                    mm.executeQuery('select * from view_user_plan_subscription_transactions where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get userSubscriptions information."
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
            res.status(400).json({
                // code: 400,
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.status(500).json({
            // code: 500,
            message: "Something went wrong."
        });
    }

}

exports.calculateUserSubscriptionUsage01 = async (req, res) => {
    const {
        USER_ID, PLAN_ID, TICKETS, VENUE_STATE_ID, EVENT_TICKET_BOOKING_ID, EVENT_ID,
        SHOW_DATE, SHOW_TIME, VENUE_ID, HOISTING_TYPE, USER_RESERVED_TICKET_COUNT, NO_OF_SEATS,
        SEAT_NUMBERS, TEMP_UNIQUE_ID
    } = req.body;
    var EVENT_DETAIL_ID = req.body.EVENT_TICKET_BOOKING_ID

    const supportKey = req.headers['supportkey'];

    if (!USER_ID || !PLAN_ID || !Array.isArray(TICKETS) || TICKETS.length === 0) {
        console.log("❌ Missing required parameters.");
        return res.status(400).json({
            code: 400,
            message: "Required parameters are missing."
        });
    }

    try {
        const connection = mm.openConnection()
        mm.executeDML(`SELECT SEAT_LAYOUT_JSON,BOOKING_FEE, BOOKING_FEE_TYPE, RESERVATION_MODE, EVENT_DETAILS_ID, VENUE_RESERVED_SEATS, BOOKED_SEATS, AVAILABLE_FOR_BOOKING, RESERVER_SEAT_BOOKINGS, EVENT_DETAILS_ID FROM view_event_ticket_booking WHERE ID = ?`, [EVENT_DETAIL_ID], supportKey, connection, async (err, resultData) => {
            if (err) {
                mm.rollbackConnection(connection);
                console.log("❌ Error fetching seat layout data:", err);
                return res.status(400).json({ code: 400, message: "Failed to fetch seat layout data." });
            }

            if (resultData[0].length === 0) {
                mm.rollbackConnection(connection);
                return res.status(400).json({ code: 400, message: "Event details not found" });
            }

            const ticketGSTData = resultData[0]
            const scheduledEventSubscriptionPlanData = await scheduledEventSubscriptionPlan
                .findOne({ EVENT_SCHEDULE_DETAILS_ID: ticketGSTData.EVENT_DETAILS_ID, SUBSCRIPTION_PLAN_ID: PLAN_ID })
                .select(" _id NO_OF_RESERVED_SEATS USED_QUOTA")

            console.log("Scheduled Event Subscription Plan Data:", scheduledEventSubscriptionPlanData);
            if (!scheduledEventSubscriptionPlanData || scheduledEventSubscriptionPlanData.length === 0) {
                mm.rollbackConnection(connection);
                return res.status(400).json({ code: 400, message: "No subscription plan found for this event." });
            }

            const MEMBERSHIP_ID = scheduledEventSubscriptionPlanData._id
            const reserSeatsByPlan = (scheduledEventSubscriptionPlanData.NO_OF_RESERVED_SEATS || 0) - (scheduledEventSubscriptionPlanData.USED_QUOTA || 0);

            function findSeatNodeBySN(node, targetSN) {
                if (node?.attrs?.SN === targetSN) return node;
                if (Array.isArray(node?.children)) {
                    for (const child of node.children) {
                        const found = findSeatNodeBySN(child, targetSN);
                        if (found) return found;
                    }
                }
                return null;
            }

            let expandedTickets = [];
            const userReservedCount = USER_RESERVED_TICKET_COUNT || 0;
            const reservedTicketsAllowed = Math.max(0, 2 - userReservedCount);
            let reservedCount = 0;

            if (HOISTING_TYPE === 'C') {
                if (userReservedCount >= 2) {
                    mm.rollbackConnection(connection);
                    return res.status(200).json({
                        code: 300,
                        message: "You have already reserved 2 tickets. No more reservations allowed. Please book regular tickets."
                    });
                }

                let requestedReservedCount = 0;
                for (const ticket of TICKETS) {
                    for (const seat of ticket.SEAT_NUMBERS) {
                        if (seat.is_reserved) {
                            requestedReservedCount++;
                        }
                    }
                }

                if (requestedReservedCount > reservedTicketsAllowed) {
                    mm.rollbackConnection(connection);
                    return res.status(200).json({
                        code: 300,
                        message: `You can only reserve ${reservedTicketsAllowed} more ticket${reservedTicketsAllowed > 1 ? 's' : ''}.`
                    });
                }

                for (const ticket of TICKETS) {
                    for (const seat of ticket.SEAT_NUMBERS) {
                        const isReserved = seat.is_reserved && reservedCount < reservedTicketsAllowed;
                        if (isReserved) reservedCount++;

                        expandedTickets.push({
                            PRICE: parseFloat(seat.price || 0),
                            BOOKING_FEE: parseFloat(seat.booking_fee || 0),
                            IS_RESERVED: isReserved,
                            SECTION_NAME: seat.section_name || 'General Admission',
                        });
                    }
                }
            } else {
                for (const ticket of TICKETS) {
                    const quantity = parseInt(ticket.QUANTITY || 0);
                    const sectionName = ticket.TYPE;
                    const sectionBookingFee = parseFloat(ticket.BOOKING_FEE || 0);
                    const sectionBookingFeeType = ticket.BOOKING_FEE_TYPE || "R";

                    for (let i = 0; i < quantity; i++) {
                        expandedTickets.push({
                            TYPE: sectionName,
                            PRICE: parseFloat(ticket.sectionprice || 0),
                            SECTION_NAME: sectionName,
                            IS_RESERVED: false,
                            BOOKING_FEE: sectionBookingFee,
                            BOOKING_FEE_TYPE: sectionBookingFeeType
                        });
                    }
                }

                expandedTickets.sort((a, b) => a.PRICE - b.PRICE);

                if (ticketGSTData.RESERVATION_MODE === 'S') {
                    expandedTickets = expandedTickets.map(ticket => {
                        if (reservedCount < reservedTicketsAllowed) {
                            reservedCount++;
                            return { ...ticket, IS_RESERVED: true };
                        }
                        return ticket;
                    });
                } else {
                    const venueReservedSeats = ticketGSTData.VENUE_RESERVED_SEATS || 0;
                    const availableReservedSeats = Math.min(reservedTicketsAllowed, venueReservedSeats);

                    expandedTickets = expandedTickets.map(ticket => {
                        if (reservedCount < availableReservedSeats) {
                            reservedCount++;
                            return { ...ticket, IS_RESERVED: true };
                        }
                        return ticket;
                    });
                }
            }

            const query1 = `SELECT USAGE_COUNT, TOTAL_TICKET_RESERVED FROM user_subscriptions WHERE USER_ID = ? AND PLAN_ID = ?`;
            mm.executeDML(query1, [USER_ID, PLAN_ID], supportKey, connection, (usageErr, usageRes) => {
                if (usageErr) {
                    console.error("❗ Usage query failed:", usageErr);
                    mm.rollbackConnectionN(connection);
                    return res.status(400).json({ code: 400, message: "Failed to fetch subscription usage." });
                }

                if (!usageRes || usageRes.length === 0) {
                    mm.rollbackConnectionN(connection);
                    return res.status(200).json({ code: 300, message: "No active subscription found for this user and plan." });
                }

                const USAGE_COUNT = parseInt(usageRes[0].USAGE_COUNT || 0);
                const TOTAL_TICKET_RESERVED = parseInt(usageRes[0].TOTAL_TICKET_RESERVED || 0);

                const ruleQuery = `SELECT DISCOUNT_TYPE, DISCOUNT_VALUE, MIN_FLAT_AMOUNT, MAX_OCCURENCES, 
                             TICKET_LIMIT, MAX_DISCOONT_PER_TICKET, MAX_TOTAL_DISCOUNT, 
                             RESERVE_TICKET_NOS, IS_DISCOUNT_ON_TOTAL, IS_RESERVED_TICKETS 
                             FROM subscription_discount_rules WHERE PLAN_ID = ?`;

                mm.executeDML(ruleQuery, [PLAN_ID], supportKey, connection, async (ruleErr, ruleRes) => {
                    if (ruleErr) {
                        mm.rollbackConnection(connection);
                        console.error("❗ Discount rule query failed:", ruleErr);
                        return res.status(400).json({ code: 400, message: "Failed to get subscription discount rules." });
                    }

                    if (!ruleRes || ruleRes.length === 0) {
                        mm.rollbackConnection(connection);
                        return res.status(200).json({ code: 300, message: "No subscription discount rules found for the given PLAN_ID." });
                    }

                    const rule = ruleRes[0];
                    const {
                        DISCOUNT_TYPE, DISCOUNT_VALUE, MIN_FLAT_AMOUNT, MAX_OCCURENCES,
                        TICKET_LIMIT, MAX_DISCOONT_PER_TICKET, MAX_TOTAL_DISCOUNT,
                        IS_DISCOUNT_ON_TOTAL, IS_RESERVED_TICKETS
                    } = rule;

                    if (IS_RESERVED_TICKETS == 0 && HOISTING_TYPE !== 'C') {
                        expandedTickets = expandedTickets.map(ticket => ({
                            ...ticket,
                            IS_RESERVED: false
                        }));
                        reservedCount = 0;
                    } else if (IS_RESERVED_TICKETS == 0 && HOISTING_TYPE === 'C') {
                        const hasReservedTickets = TICKETS.some(ticket =>
                            ticket.SEAT_NUMBERS?.some(seat => seat.is_reserved)
                        );

                        if (hasReservedTickets) {
                            mm.rollbackConnection(connection);
                            return res.status(200).json({
                                code: 300,
                                message: "This plan doesn't allow reserved ticket bookings. Please book regular tickets."
                            });
                        }
                    }

                    if (USAGE_COUNT >= MAX_OCCURENCES) {
                        mm.rollbackConnection(connection);
                        return res.status(200).json({ code: 300, message: "Max occurrences reached." });
                    }

                    let totalBookingFee = 0;
                    const isMaharashtra = VENUE_STATE_ID == 1;
                    expandedTickets.forEach(ticket => {
                        if (ticket.BOOKING_FEE_TYPE === "P") {
                            totalBookingFee += (ticket.PRICE * ticket.BOOKING_FEE) / 100;
                        } else {
                            totalBookingFee += ticket.BOOKING_FEE;
                        }
                    });

                    if (HOISTING_TYPE === 'C') {
                        totalBookingFee = expandedTickets.reduce((sum, t) => sum + (t.BOOKING_FEE || 0), 0);
                    }

                    let SGST = 0, CGST = 0, IGST = 0;
                    let SGSTPrice = 0, CGSTPrice = 0, IGSTPrice = 0;

                    if (isMaharashtra) {
                        SGST = 0.09;
                        CGST = 0.09;
                        SGSTPrice = totalBookingFee * SGST;
                        CGSTPrice = totalBookingFee * CGST;
                    } else {
                        IGST = 0.18;
                        IGSTPrice = totalBookingFee * IGST;
                    }

                    const TOTAL_PRICE = expandedTickets.reduce((sum, t) => sum + t.PRICE, 0);
                    let applicableTickets = [...expandedTickets].sort((a, b) => a.PRICE - b.PRICE).slice(0, TICKET_LIMIT);

                    let totalDiscount = 0;

                    switch (DISCOUNT_TYPE) {
                        case 'Percentage': {
                            const percent = parseFloat(DISCOUNT_VALUE || 0);
                            const maxPerTicket = parseFloat(MAX_DISCOONT_PER_TICKET || 0);
                            const maxTotal = parseFloat(MAX_TOTAL_DISCOUNT || 0);

                            if (IS_DISCOUNT_ON_TOTAL) {
                                const limitedTotal = applicableTickets.reduce((sum, t) => sum + t.PRICE, 0);
                                const discount = (limitedTotal * percent) / 100;
                                totalDiscount = maxTotal ? Math.min(discount, maxTotal) : discount;
                            } else {
                                const temp = applicableTickets.map(ticket => {
                                    let d = (ticket.PRICE * percent) / 100;
                                    return { discount: maxPerTicket ? Math.min(d, maxPerTicket) : d };
                                });

                                let discSum = temp.reduce((sum, t) => sum + t.discount, 0);
                                if (maxTotal && discSum > maxTotal) {
                                    const ratio = maxTotal / discSum;
                                    totalDiscount = temp.reduce((sum, t) => sum + t.discount * ratio, 0);
                                } else {
                                    totalDiscount = discSum;
                                }
                            }
                            break;
                        }
                        case 'Flat': {
                            const minFlat = parseFloat(MIN_FLAT_AMOUNT || 0);
                            const flatVal = parseFloat(DISCOUNT_VALUE || 0);

                            const totalBeforeDiscount = TOTAL_PRICE + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice;

                            if (totalBeforeDiscount < minFlat) {
                                mm.rollbackConnection(connection);
                                return res.status(200).json({
                                    code: 300,
                                    message: `Minimum total amount of ₹${minFlat} (including taxes) is required to apply flat discount.`
                                });
                            }

                            totalDiscount = flatVal;
                            break;
                        }
                        case 'Bogo': {
                            const sortedTickets = [...expandedTickets].sort((a, b) => a.PRICE - b.PRICE);
                            if (sortedTickets.length !== 2) {
                                mm.rollbackConnection(connection);
                                return res.status(200).json({
                                    code: 300,
                                    message: "BOGO discount is applicable only for 2 tickets."
                                });
                            }

                            // 👇 commit/rollback handled in updateSeatLayoutForReservationMode callback
                        }
                    }

                    const finalPrice = TOTAL_PRICE - totalDiscount + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice;
                    const availableReservedSeatsByPlan = Math.min(
                        reserSeatsByPlan,
                        reservedTicketsAllowed
                    );

                    updateSeatLayoutForReservationMode(
                        expandedTickets,
                        ticketGSTData,
                        EVENT_DETAIL_ID,
                        HOISTING_TYPE,
                        PLAN_ID,
                        USER_ID,
                        totalDiscount,
                        finalPrice,
                        supportKey,
                        USER_RESERVED_TICKET_COUNT,
                        IS_RESERVED_TICKETS,
                        availableReservedSeatsByPlan,
                        NO_OF_SEATS,
                        SEAT_NUMBERS,
                        TEMP_UNIQUE_ID,
                        MEMBERSHIP_ID,
                        connection,
                        async (err, { updatedLayout, allocatedReservedCount, allocatedRegularCount, transactionEntries, mode, errmessage, reservedCountByType }) => {
                            if (err) {
                                // mm.rollbackConnection(connection);
                                console.error("❗ Error updating seat layout:", err);
                                return res.status(400).json({
                                    code: 400,
                                    message: "Internal server error.",
                                    error: err.message
                                });
                            } else {
                                if (errmessage === "NMRS") {
                                    // mm.rollbackConnection(connection);
                                    updatedLayout = typeof updatedLayout === 'string' ? JSON.parse(JSON.stringify(updatedLayout)) : JSON.stringify(updatedLayout);
                                    return res.status(200).json({
                                        code: 300,
                                        message: "The selected plan has reached its booking limit. Please select another plan.",
                                        data: updatedLayout
                                    });
                                } else {
                                    // await mm.commitConnectionN(connection);
                                    return res.status(200).json({
                                        code: 200,
                                        finalAmount: finalPrice.toFixed(2),
                                        planid: PLAN_ID,
                                        totalTickets: expandedTickets.length,
                                        reservedTickets: allocatedReservedCount,
                                        regularTickets: allocatedRegularCount,
                                        totalPrice: TOTAL_PRICE,
                                        discountedTickets: applicableTickets.length,
                                        membertotalDiscount: parseFloat(totalDiscount.toFixed(2)),
                                        totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
                                        SGST: SGST * 100,
                                        CGST: CGST * 100,
                                        IGST: IGST * 100,
                                        SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
                                        CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
                                        IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
                                        totalTaxPrice: parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2)),
                                        MODE: mode,
                                        reservedCountByType,
                                        message: "User subscription usage calculated successfully."
                                    });
                                }
                            }
                        }
                    );
                });
            });
        })
    } catch (ex) {
        console.error("❗ Exception in calculateUserSubscriptionUsage:", ex);
        return res.status(500).json({
            code: 500,
            message: "Internal server error.",
            error: ex.message
        });
    }
};

async function updateSeatLayoutForReservationMode01(
    expandedTickets,
    ticketGSTData,
    EVENT_TICKET_BOOKING_ID,
    HOSTING_TYPE,
    PLAN_ID,
    USER_ID,
    totalDiscount,
    finalPrice,
    supportKey,
    USER_RESERVED_TICKET_COUNT,
    IS_RESERVED_TICKETS,
    availableReservedSeatsByPlan,
    NO_OF_SEATS,
    SEAT_NUMBERS,
    TEMP_UNIQUE_ID,
    MEMBERSHIP_ID,
    connection,
    callback
) {
    try {
        console.log(`Processing seat layout update for ${ticketGSTData.RESERVATION_MODE} mode...`);

        // Get seat layout details directly from DB for 'U' (Uncharted) hosting
        let updatedLayout;
        if (HOSTING_TYPE === 'U') {
            updatedLayout = await mm.executeDMLN(
                `SELECT * FROM event_uncharted_seatlayout_details 
                 WHERE EVENT_TICKET_BOOKING_ID = ?`,
                [EVENT_TICKET_BOOKING_ID],
                supportKey, connection
            );
        } else {
            updatedLayout = typeof ticketGSTData.SEAT_LAYOUT_JSON === 'string'
                ? JSON.parse(ticketGSTData.SEAT_LAYOUT_JSON)
                : (ticketGSTData.SEAT_LAYOUT_JSON || {});
        }

        let allocationDataForTransactions = {};
        let allocatedReservedCount = 0;
        let allocatedRegularCount = 0;

        // utility function
        function findSeatNodeBySN(node, targetSN) {
            if (node?.attrs?.SN === targetSN) return node;
            if (Array.isArray(node?.children)) {
                for (const child of node.children) {
                    const found = findSeatNodeBySN(child, targetSN);
                    if (found) return found;
                }
            }
            return null;
        }

        // Initialize ticket flags
        expandedTickets.forEach(ticket => {
            ticket.IS_RESERVED = availableReservedSeatsByPlan > 0
                ? ticket.IS_RESERVED && IS_RESERVED_TICKETS === 1
                : false;
            ticket.SECTION_NAME = ticket.SECTION_NAME || ticket.TYPE || 'General Admission';
        });

        if (ticketGSTData.RESERVATION_MODE === "S") {
            console.log(`Processing in S (Subscription) mode for ${HOSTING_TYPE}-type hosting`);
            const remainingAllowance = IS_RESERVED_TICKETS === 1 && availableReservedSeatsByPlan > 0
                ? Math.min(availableReservedSeatsByPlan, Math.max(0, 2 - (USER_RESERVED_TICKET_COUNT || 0)))
                : 0;

            const sections = {};
            if (HOSTING_TYPE === 'U') {
                // Build sections object using rows from event_uncharted_seatlayout_details
                (Array.isArray(updatedLayout) ? updatedLayout : []).forEach(section => {
                    const sectionName = section.SEAT_TYPE_NAME || section.SEAT_TYPE;
                    sections[sectionName] = {
                        section,
                        planSeats: parseInt(section.PLAN_SEATS || 0),
                        planBooked: parseInt(section.PLAN_BOOKED || 0),
                        regularSeats: parseInt(section.REGULAR_SEATS || 0),
                        regularBooked: parseInt(section.REGULAR_BOOKED || 0),
                        price: parseInt(section.PRICE || section.sectionprice || 0),
                        tickets: []
                    };
                });
            } else {
                // (legacy/other) logic unchanged...
                function traverseKonva(node) {
                    if (node?.attrs?.SN) {
                        sections[node.attrs.SN] = {
                            section: node,
                            planSeats: parseInt(node.attrs.PLAN_SEATS || 0),
                            regularSeats: parseInt(node.attrs.REGULAR_SEATS || 0),
                            price: parseInt(node.attrs.SEAT_PRICE || 0),
                            tickets: []
                        };
                    }
                    if (Array.isArray(node?.children)) {
                        node.children.forEach(traverseKonva);
                    }
                }
                traverseKonva(updatedLayout);
            }

            // Group tickets by section
            for (const ticket of expandedTickets) {
                if (sections[ticket.SECTION_NAME]) {
                    sections[ticket.SECTION_NAME].tickets.push(ticket);
                }
            }

            // No reserved seats available — all regular
            if (availableReservedSeatsByPlan <= 0) {
                console.log("No reserved seats available in plan - converting all tickets to regular");
                for (const [sectionName, { tickets }] of Object.entries(sections)) {
                    tickets.forEach(t => t.IS_RESERVED = false);
                }
            } else {
                // Sort sections by price (cheapest first)
                const sortedSections = Object.entries(sections)
                    .sort((a, b) => a[1].price - b[1].price);

                // Allocate reservations with strict limits
                let remainingToAllocate = remainingAllowance;
                for (const [sectionName, { section, planSeats, planBooked, tickets }] of sortedSections) {
                    if (remainingToAllocate <= 0) break;

                    const availablePlanSeats = planSeats - planBooked;
                    if (availablePlanSeats <= 0) {
                        console.log(`No plan seats available in ${sectionName}`);
                        tickets.forEach(t => t.IS_RESERVED = false);
                        continue;
                    }

                    const canAllocate = Math.min(availablePlanSeats, remainingToAllocate);
                    const requestedReserved = tickets.filter(t => t.IS_RESERVED).length;

                    console.log(`Section ${sectionName}: can allocate ${canAllocate} reserved seats (${requestedReserved} requested)`);

                    let allocated = 0;
                    const reservedTickets = tickets.filter(t => t.IS_RESERVED);

                    if (canAllocate > 0 && reservedTickets.length === 0 && tickets.length > 0) {
                        tickets[0].IS_RESERVED = true;
                        allocated = 1;
                    } else {
                        for (const ticket of reservedTickets) {
                            if (allocated < canAllocate) {
                                allocated++;
                            } else {
                                ticket.IS_RESERVED = false;
                            }
                        }
                    }

                    if (HOSTING_TYPE === 'U') {
                        // We'll accumulate total to write in MySQL after the loop, see below
                        section.PLAN_BOOKED = planBooked + allocated;
                    }
                    remainingToAllocate -= allocated;
                    allocatedReservedCount += allocated;
                }
            }

            // Prepare allocation data for DB update and transactions
            allocationDataForTransactions = {};
            const sectionUpdateOps = [];
            let nmrsTriggered = false;
            let nmrsTriggered1 = false;
            let nmrsSection = null;
            for (const [sectionName, { section, tickets }] of Object.entries(sections)) {
                const reservedCount = tickets.filter(t => t.IS_RESERVED).length;
                const regularCount = tickets.length - reservedCount;

                if (regularCount > 0 && parseInt(section.REGULAR_BOOKED || 0) >= parseInt(section.REGULAR_SEATS || 0) || (section.REGULAR_BOOKED + regularCount) > parseInt(section.REGULAR_SEATS || 0)) {
                    nmrsTriggered = true;
                    nmrsSection = sectionName;
                }


                if (HOSTING_TYPE === 'U') {
                    if (reservedCount > 0 && parseInt(section.PLAN_BOOKED || 0) >= parseInt(section.PLAN_SEATS || 0) || (section.PLAN_BOOKED + reservedCount) > parseInt(section.PLAN_SEATS || 0)) {
                        nmrsTriggered1 = true;
                        nmrsSection = sectionName;
                    }

                    const updated_PLAN_BOOKED = parseInt(section.PLAN_BOOKED || 0);
                    const updated_REGULAR_BOOKED = parseInt(section.REGULAR_BOOKED || 0) + regularCount;
                    const updated_TOTAL_BOOKED = (parseInt(section.TOTAL_BOOKED || 0) || 0) + (reservedCount + regularCount);

                    sectionUpdateOps.push(
                        mm.executeDMLN(`UPDATE event_uncharted_seatlayout_details SET PLAN_BOOKED = ?, REGULAR_BOOKED = ?, TOTAL_BOOKED = ? WHERE ID = ?`,
                            [updated_PLAN_BOOKED, updated_REGULAR_BOOKED, updated_TOTAL_BOOKED, section.ID],
                            supportKey, connection
                        )
                    );
                }

                allocatedRegularCount += regularCount;
                if (reservedCount > 0 || regularCount > 0) {
                    allocationDataForTransactions[sectionName] = {
                        reserved: reservedCount,
                        regular: regularCount,
                        sectionName
                    };
                }
            }

            if (nmrsTriggered) {
                console.log(`❌ No more regular seats available in section: ${nmrsSection}`);

                let updatedLayouts = "";
                if (HOSTING_TYPE === 'U') {
                    updatedLayouts = await mm.executeQueryAsync(`SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey);
                } else {
                    updatedLayouts = "";
                }

                mm.rollbackConnection(connection);
                return callback(null, {
                    updatedLayout: JSON.stringify(updatedLayouts),
                    allocatedReservedCount: 0,
                    allocatedRegularCount: 0,
                    transactionEntries: {},
                    mode: ticketGSTData.RESERVATION_MODE,
                    errmessage: "NMRS",
                    reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                        TYPE: type,
                        RESERVED_COUNT: 0
                    }))
                });
            }
            if (nmrsTriggered1) {
                console.log(`\\nn\n\n\n\n\n***************************8❌ No more reserved seats available in section: ${nmrsSection}`);

                let updatedLayouts1 = "";
                if (HOSTING_TYPE === 'U') {
                    updatedLayouts1 = await mm.executeQueryAsync(`SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey);
                } else {
                    updatedLayouts1 = "";
                }

                console.log("\b\n\n\n\n\nUpdated Layouts1:", updatedLayouts1);
                mm.rollbackConnection(connection);
                return callback(null, {
                    updatedLayout: JSON.stringify(updatedLayouts1),
                    allocatedReservedCount: 0,
                    allocatedRegularCount: 0,
                    transactionEntries: {},
                    mode: ticketGSTData.RESERVATION_MODE,
                    errmessage: "NMRS",
                    reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                        TYPE: type,
                        RESERVED_COUNT: 0
                    }))
                });
            }

            // --- NEW: For 'U' hosting, persist stats to MySQL instead of writing JSON ---
            if (HOSTING_TYPE === 'U' && sectionUpdateOps.length > 0)
                await Promise.all(sectionUpdateOps);

        } else if (ticketGSTData.RESERVATION_MODE === "V") {
            // Venue mode
            console.log("Processing in V (Venue) mode");
            const venueReservedSeats = IS_RESERVED_TICKETS === 1
                ? parseInt(ticketGSTData.VENUE_RESERVED_SEATS || 0)
                : 0;
            const userReservedLimit = IS_RESERVED_TICKETS === 1
                ? Math.min(availableReservedSeatsByPlan, Math.max(0, 2 - (USER_RESERVED_TICKET_COUNT || 0)))
                : 0;

            const availableReservedSeats = Math.min(venueReservedSeats, userReservedLimit);

            const sections = {};
            if (HOSTING_TYPE === 'U') {
                (Array.isArray(updatedLayout) ? updatedLayout : []).forEach(section => {
                    const sectionName = section.SEAT_TYPE_NAME || section.SEAT_TYPE;
                    sections[sectionName] = {
                        section,
                        regularSeats: parseInt(section.REGULAR_SEATS || 0),
                        regularBooked: parseInt(section.REGULAR_BOOKED || 0),
                        price: parseInt(section.SEAT_PRICE || section.sectionprice || 0),
                        tickets: []
                    };
                });
            } else {
                function traverseKonva(node) {
                    if (node?.attrs?.SN) {
                        sections[node.attrs.SN] = {
                            section: node,
                            regularSeats: parseInt(node.attrs.REGULAR_SEATS || 0),
                            price: parseInt(node.attrs.SEAT_PRICE || 0),
                            tickets: []
                        };
                    }
                    if (Array.isArray(node?.children)) {
                        node.children.forEach(traverseKonva);
                    }
                }
                traverseKonva(updatedLayout);
            }

            // Group tickets by section
            for (const ticket of expandedTickets) {
                if (sections[ticket.SECTION_NAME]) {
                    sections[ticket.SECTION_NAME].tickets.push(ticket);
                }
            }

            const sortedSections = Object.entries(sections)
                .filter(([_, { tickets }]) => tickets.length > 0)
                .sort((a, b) => a[1].price - b[1].price);

            if (availableReservedSeats <= 0) {
                console.log("No reserved seats available in venue - converting all tickets to regular");
                for (const [_, { tickets }] of sortedSections) {
                    tickets.forEach(t => t.IS_RESERVED = false);
                }
            } else {
                let remainingToAllocate = availableReservedSeats;
                if (sortedSections.length === 1) {
                    // Only one section
                    const [sectionName, { section, tickets }] = sortedSections[0];
                    let allocated = 0;
                    for (const ticket of tickets) {
                        if (ticket.IS_RESERVED && allocated < remainingToAllocate) {
                            allocated++;
                        } else {
                            ticket.IS_RESERVED = false;
                        }
                    }
                    allocatedReservedCount += allocated;
                    if (HOSTING_TYPE === 'U') {
                        section.PLAN_BOOKED = (parseInt(section.PLAN_BOOKED || 0) + allocated);
                    }
                } else {
                    // Multiple sections — balance across 2 cheapest
                    const topTwoSections = sortedSections.slice(0, 2);
                    const maxPerSection = Math.floor(remainingToAllocate / 2);
                    let extra = remainingToAllocate % 2;

                    for (const [sectionName, { section, tickets }] of topTwoSections) {
                        let allowed = maxPerSection + (extra > 0 ? 1 : 0);
                        extra--;

                        let allocated = 0;
                        const reservedTickets = tickets.filter(t => t.IS_RESERVED);
                        if (allowed > 0 && reservedTickets.length === 0 && tickets.length > 0) {
                            tickets[0].IS_RESERVED = true;
                            allocated = 1;
                        } else {
                            for (const ticket of reservedTickets) {
                                if (allocated < allowed) {
                                    allocated++;
                                } else {
                                    ticket.IS_RESERVED = false;
                                }
                            }
                        }

                        allocatedReservedCount += allocated;
                        if (HOSTING_TYPE === 'U') {
                            section.PLAN_BOOKED = (parseInt(section.PLAN_BOOKED || 0) + allocated);
                        }
                    }
                }
            }

            // --- Stats update for sections ---
            allocationDataForTransactions = {};
            const sectionUpdateOps = [];
            for (const [sectionName, { section, tickets }] of Object.entries(sections)) {
                const reservedCount = tickets.filter(t => t.IS_RESERVED).length;
                const regularCount = tickets.length - reservedCount;

                console.log(`\nSection ${sectionName}: ${reservedCount} reserved, ${regularCount} regular`);
                if (HOSTING_TYPE === 'U') {
                    const updated_REGULAR_BOOKED = (parseInt(section.REGULAR_BOOKED || 0) + regularCount + reservedCount);
                    const updated_TOTAL_BOOKED = (parseInt(section.TOTAL_BOOKED || 0) + reservedCount + regularCount);
                    const updated_PLAN_BOOKED = (parseInt(section.PLAN_BOOKED || 0) || 0);

                    sectionUpdateOps.push(
                        mm.executeDMLN(
                            `UPDATE event_uncharted_seatlayout_details 
                            SET REGULAR_BOOKED = REGULAR_BOOKED + ?, TOTAL_BOOKED = TOTAL_BOOKED + ?, PLAN_BOOKED = PLAN_BOOKED + ?
                            WHERE ID = ?`,
                            [(regularCount + reservedCount), (regularCount + reservedCount), reservedCount, section.ID],
                            supportKey, connection
                        )
                    );
                }
                allocatedRegularCount += regularCount;
                if (reservedCount > 0 || regularCount > 0) {
                    allocationDataForTransactions[sectionName] = {
                        reserved: reservedCount,
                        regular: regularCount,
                        sectionName
                    };
                }
            }
            if (HOSTING_TYPE === 'U' && sectionUpdateOps.length > 0)
                await Promise.all(sectionUpdateOps);

            console.log("Final Allocation (V):", {
                reserved: allocatedReservedCount,
                regular: allocatedRegularCount,
                bySection: allocationDataForTransactions
            });
        }
        else {
            // C-mode logic, unchanged
            if (HOSTING_TYPE === 'C') {
                console.log("Processing C-type hosting with seat-level data");
                allocationDataForTransactions = {};
                allocatedReservedCount = 0;
                allocatedRegularCount = 0;

                for (const ticket of expandedTickets) {
                    const sectionName = ticket.SECTION_NAME || 'hosting C';
                    if (!allocationDataForTransactions[sectionName]) {
                        allocationDataForTransactions[sectionName] = {
                            reserved: 0,
                            regular: 0,
                            sectionName: 'Hosting-C'
                        };
                    }
                    const isReserved = ticket.IS_RESERVED === true;
                    if (isReserved) {
                        allocatedReservedCount++;
                        allocationDataForTransactions[sectionName].reserved++;
                    } else {
                        allocatedRegularCount++;
                        allocationDataForTransactions[sectionName].regular++;
                    }
                }
            }
        }

        // ----
        // For HOISTING_TYPE === 'U', STOP updating SEAT_LAYOUT_JSON in event_ticket_booking!
        // Instead, stats were already updated in event_uncharted_seatlayout_details above.

        // Update counters in event_ticket_booking (except the removed SEAT_LAYOUT_JSON, of course)
        // Compose query to update event_ticket_booking (but not seat layout json!)
        let updateQuery = `UPDATE event_ticket_booking SET CREATED_MODIFIED_DATE = ?`;
        let params = [mm.getSystemDate()];

        if (ticketGSTData.RESERVATION_MODE == "V") {
            updateQuery += ', VENUE_RESERVED_SEATS = VENUE_RESERVED_SEATS - ?';
            params.push(allocatedReservedCount);
        }
        updateQuery += ' WHERE ID = ?';
        params.push(EVENT_TICKET_BOOKING_ID);

        mm.executeDML(updateQuery, params, supportKey, connection, async (error, updateRes) => {
            if (error) {
                mm.rollbackConnection(connection);
                console.log("❌ Error updating event_ticket_booking:", error);
            } else {
                mm.executeDML(
                    `INSERT INTO temprory_hold_seats (TEMP_UNIQUE_ID,EVENT_TICKET_BOOKING_ID,NO_OF_SEATS,SEAT_NUMBERS,STATUS,HOSTING_TYPE,MEMBERSHIP_ID,PLAN_ID,USER_ID,MEMBERSHIP_USED_COUNT,CREATED_DATETIME,IS_PLAN_USED) 
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_NUMBERS, 'M', HOSTING_TYPE, MEMBERSHIP_ID.toString(), PLAN_ID, USER_ID, allocatedReservedCount, mm.formatedSystemDate(), true],
                    supportKey, connection,
                    async (error, updateRes) => {
                        if (error) {
                            mm.rollbackConnection(connection);
                            console.log("❌ Error inserting into temprory_hold_seats:", error);
                        } else {
                            const transactionRecords = Object.values(allocationDataForTransactions).map(entry => [
                                PLAN_ID,
                                USER_ID,
                                totalDiscount.toFixed(2),
                                finalPrice.toFixed(2),
                                mm.getSystemDate(),
                                1, // CLIENT_ID
                                null, // REMOVED_DATETIME
                                "P", // STATUS
                                entry.reserved,
                                EVENT_TICKET_BOOKING_ID,
                                ticketGSTData.RESERVATION_MODE === "V" ? (entry.regular + entry.reserved) : entry.regular,
                                entry.sectionName,
                                HOSTING_TYPE,
                                ticketGSTData.RESERVATION_MODE
                            ]);
                            let updatedLayouts = "";

                            if (transactionRecords.length > 0) {
                                const placeholders = transactionRecords.map(() => '(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').join(',');
                                const flatParams = transactionRecords.flat();

                                mm.executeDML(
                                    `INSERT INTO plan_transactions  
                                    (PLAN_ID, MEMBER_ID, DISCOUNT_AMOUNT, TOTAL_AMOUNT, USED_DATETIME, CLIENT_ID, REMOVED_DATETIME, STATUS, RESERVERED_SEAT, EVENT_TICKETBOOKING_ID, REGULAR_TICKET, SECTION_NAME, HOSTING_TYPE, RESERVER_MODE)  
                                    VALUES ${placeholders}`,
                                    flatParams,
                                    supportKey, connection,
                                    async (error, updateRes) => {
                                        if (error) {
                                            mm.rollbackConnection(connection);
                                            console.log("❌ Error inserting into plan_transactions:", error);
                                        } else {
                                            const scheduledEventSubscriptionPlanData2 = await scheduledEventSubscriptionPlan
                                                .findOne({ EVENT_SCHEDULE_DETAILS_ID: ticketGSTData.EVENT_DETAILS_ID, SUBSCRIPTION_PLAN_ID: PLAN_ID })
                                                .select(" _id NO_OF_RESERVED_SEATS USED_QUOTA");

                                            if (!scheduledEventSubscriptionPlanData2 || scheduledEventSubscriptionPlanData2.length === 0) {
                                                mm.rollbackConnection(connection);
                                                // return res.status(400).json({ code: 400, message: "No subscription plan found for this event." });
                                            }

                                            if ((scheduledEventSubscriptionPlanData2.USED_QUOTA + allocatedReservedCount) > scheduledEventSubscriptionPlanData2.NO_OF_RESERVED_SEATS && allocatedRegularCount <= 0) {
                                                if (HOSTING_TYPE === 'U') {
                                                    updatedLayouts = await mm.executeQueryAsync(
                                                        `SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?`,
                                                        [EVENT_TICKET_BOOKING_ID],
                                                        supportKey
                                                    );
                                                } else {
                                                    updatedLayouts = "";
                                                }
                                                mm.rollbackConnection(connection);
                                                return callback(null, {
                                                    updatedLayout: JSON.stringify(updatedLayouts),
                                                    allocatedReservedCount: 0,
                                                    allocatedRegularCount: 0,
                                                    transactionEntries: {},
                                                    mode: ticketGSTData.RESERVATION_MODE,
                                                    errmessage: "NMRS",
                                                    reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                                                        TYPE: type,
                                                        RESERVED_COUNT: 0
                                                    }))
                                                });
                                            } else {
                                                await scheduledEventSubscriptionPlan.updateOne(
                                                    {
                                                        SUBSCRIPTION_PLAN_ID: PLAN_ID,
                                                        EVENT_SCHEDULE_DETAILS_ID: ticketGSTData.EVENT_DETAILS_ID
                                                    },
                                                    { $inc: { USED_QUOTA: allocatedReservedCount } }
                                                );
                                                mm.commitConnection(connection);
                                                return callback(null, {
                                                    updatedLayout: updatedLayout,
                                                    allocatedReservedCount,
                                                    allocatedRegularCount,
                                                    transactionEntries: allocationDataForTransactions,
                                                    mode: ticketGSTData.RESERVATION_MODE,
                                                    errmessage: "",
                                                    reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                                                        TYPE: type,
                                                        RESERVED_COUNT: data.reserved
                                                    }))
                                                });
                                            }
                                        }
                                    }
                                );
                            } else {
                                if (HOSTING_TYPE === 'U') {
                                    updatedLayouts = await mm.executeQueryAsync(
                                        `SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?`,
                                        [EVENT_TICKET_BOOKING_ID],
                                        supportKey
                                    );
                                } else {
                                    updatedLayouts = "";
                                }
                                mm.rollbackConnection(connection);
                                return callback(null, {
                                    updatedLayout: JSON.stringify(updatedLayouts),
                                    allocatedReservedCount: 0,
                                    allocatedRegularCount: 0,
                                    transactionEntries: {},
                                    mode: ticketGSTData.RESERVATION_MODE,
                                    errmessage: "",
                                    reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                                        TYPE: type,
                                        RESERVED_COUNT: 0
                                    }))
                                });
                            }
                        }
                    }
                );
            }
        });

    } catch (error) {
        console.error("❌ Critical Error updating seat layout:", error);
        mm.rollbackConnection(connection);
        if (!callback.called) {
            callback.called = true;
            callback(error);
        }
    }
}

exports.calculateUserSubscriptionUsage = async (req, res) => {
    const {
        USER_ID, PLAN_ID, TICKETS, VENUE_STATE_ID, EVENT_TICKET_BOOKING_ID, EVENT_ID,
        SHOW_DATE, SHOW_TIME, VENUE_ID, HOISTING_TYPE, USER_RESERVED_TICKET_COUNT, NO_OF_SEATS,
        SEAT_NUMBERS, TEMP_UNIQUE_ID,SESSION_ID
    } = req.body;
    var EVENT_DETAIL_ID = req.body.EVENT_TICKET_BOOKING_ID

    const supportKey = req.headers['supportkey'];

    if (!USER_ID || !PLAN_ID || !Array.isArray(TICKETS) || TICKETS.length === 0) {
        console.log("❌ Missing required parameters.");
        return res.status(400).json({
            code: 400,
            message: "Required parameters are missing."
        });
    }

    try {
        const connection = mm.openConnection()
        mm.executeDML(`SELECT SEAT_LAYOUT_JSON,BOOKING_FEE, BOOKING_FEE_TYPE, RESERVATION_MODE, EVENT_DETAILS_ID, VENUE_RESERVED_SEATS, BOOKED_SEATS, AVAILABLE_FOR_BOOKING, RESERVER_SEAT_BOOKINGS, EVENT_DETAILS_ID FROM view_event_ticket_booking WHERE ID = ?`, [EVENT_DETAIL_ID], supportKey, connection, async (err, resultData) => {
            if (err) {
                mm.rollbackConnection(connection);
                console.log("❌ Error fetching seat layout data:", err);
                return res.status(400).json({ code: 400, message: "Failed to fetch seat layout data." });
            }

            if (resultData[0].length === 0) {
                mm.rollbackConnection(connection);
                return res.status(400).json({ code: 400, message: "Event details not found" });
            }

            const ticketGSTData = resultData[0]
            const scheduledEventSubscriptionPlanData = await scheduledEventSubscriptionPlan
                .findOne({ EVENT_SCHEDULE_DETAILS_ID: ticketGSTData.EVENT_DETAILS_ID, SUBSCRIPTION_PLAN_ID: PLAN_ID })
                .select(" _id NO_OF_RESERVED_SEATS USED_QUOTA")

            console.log("Scheduled Event Subscription Plan Data:", scheduledEventSubscriptionPlanData);
            if (!scheduledEventSubscriptionPlanData || scheduledEventSubscriptionPlanData.length === 0) {
                mm.rollbackConnection(connection);
                return res.status(400).json({ code: 400, message: "No subscription plan found for this event." });
            }

            const MEMBERSHIP_ID = scheduledEventSubscriptionPlanData._id
            const reserSeatsByPlan = (scheduledEventSubscriptionPlanData.NO_OF_RESERVED_SEATS || 0) - (scheduledEventSubscriptionPlanData.USED_QUOTA || 0);

            function findSeatNodeBySN(node, targetSN) {
                if (node?.attrs?.SN === targetSN) return node;
                if (Array.isArray(node?.children)) {
                    for (const child of node.children) {
                        const found = findSeatNodeBySN(child, targetSN);
                        if (found) return found;
                    }
                }
                return null;
            }

            let expandedTickets = [];
            const userReservedCount = USER_RESERVED_TICKET_COUNT || 0;
            const reservedTicketsAllowed = Math.max(0, 2 - userReservedCount);
            let reservedCount = 0;

            if (HOISTING_TYPE === 'C') {
                if (userReservedCount >= 2) {
                    mm.rollbackConnection(connection);
                    return res.status(200).json({
                        code: 300,
                        message: "You have already reserved 2 tickets. No more reservations allowed. Please book regular tickets."
                    });
                }

                let requestedReservedCount = 0;
                for (const ticket of TICKETS) {
                    for (const seat of ticket.SEAT_NUMBERS) {
                        if (seat.is_reserved) {
                            requestedReservedCount++;
                        }
                    }
                }

                if (requestedReservedCount > reservedTicketsAllowed) {
                    mm.rollbackConnection(connection);
                    return res.status(200).json({
                        code: 300,
                        message: `You can only reserve ${reservedTicketsAllowed} more ticket${reservedTicketsAllowed > 1 ? 's' : ''}.`
                    });
                }

                for (const ticket of TICKETS) {
                    for (const seat of ticket.SEAT_NUMBERS) {
                        const isReserved = seat.is_reserved && reservedCount < reservedTicketsAllowed;
                        if (isReserved) reservedCount++;

                        expandedTickets.push({
                            PRICE: parseFloat(seat.price || 0),
                            BOOKING_FEE: parseFloat(seat.booking_fee || 0),
                            IS_RESERVED: isReserved,
                            SECTION_NAME: seat.section_name || 'General Admission',
                        });
                    }
                }
            } else {
                for (const ticket of TICKETS) {
                    const quantity = parseInt(ticket.QUANTITY || 0);
                    const sectionName = ticket.TYPE;
                    const sectionBookingFee = parseFloat(ticket.BOOKING_FEE || 0);
                    const sectionBookingFeeType = ticket.BOOKING_FEE_TYPE || "R";

                    for (let i = 0; i < quantity; i++) {
                        expandedTickets.push({
                            TYPE: sectionName,
                            PRICE: parseFloat(ticket.sectionprice || 0),
                            SECTION_NAME: sectionName,
                            IS_RESERVED: false,
                            BOOKING_FEE: sectionBookingFee,
                            BOOKING_FEE_TYPE: sectionBookingFeeType
                        });
                    }
                }

                expandedTickets.sort((a, b) => a.PRICE - b.PRICE);

                if (ticketGSTData.RESERVATION_MODE === 'S') {
                    expandedTickets = expandedTickets.map(ticket => {
                        if (reservedCount < reservedTicketsAllowed) {
                            reservedCount++;
                            return { ...ticket, IS_RESERVED: true };
                        }
                        return ticket;
                    });
                } else {
                    const venueReservedSeats = ticketGSTData.VENUE_RESERVED_SEATS || 0;
                    const availableReservedSeats = Math.min(reservedTicketsAllowed, venueReservedSeats);

                    expandedTickets = expandedTickets.map(ticket => {
                        if (reservedCount < availableReservedSeats) {
                            reservedCount++;
                            return { ...ticket, IS_RESERVED: true };
                        }
                        return ticket;
                    });
                }
            }

            const query1 = `SELECT USAGE_COUNT, TOTAL_TICKET_RESERVED FROM user_subscriptions WHERE USER_ID = ? AND PLAN_ID = ?`;
            mm.executeDML(query1, [USER_ID, PLAN_ID], supportKey, connection, (usageErr, usageRes) => {
                if (usageErr) {
                    console.error("❗ Usage query failed:", usageErr);
                    mm.rollbackConnectionN(connection);
                    return res.status(400).json({ code: 400, message: "Failed to fetch subscription usage." });
                }

                if (!usageRes || usageRes.length === 0) {
                    mm.rollbackConnectionN(connection);
                    return res.status(200).json({ code: 300, message: "No active subscription found for this user and plan." });
                }

                const USAGE_COUNT = parseInt(usageRes[0].USAGE_COUNT || 0);
                const TOTAL_TICKET_RESERVED = parseInt(usageRes[0].TOTAL_TICKET_RESERVED || 0);

                const ruleQuery = `SELECT DISCOUNT_TYPE, DISCOUNT_VALUE, MIN_FLAT_AMOUNT, MAX_OCCURENCES, 
                             TICKET_LIMIT, MAX_DISCOONT_PER_TICKET, MAX_TOTAL_DISCOUNT, 
                             RESERVE_TICKET_NOS, IS_DISCOUNT_ON_TOTAL, IS_RESERVED_TICKETS 
                             FROM subscription_discount_rules WHERE PLAN_ID = ?`;

                mm.executeDML(ruleQuery, [PLAN_ID], supportKey, connection, async (ruleErr, ruleRes) => {
                    if (ruleErr) {
                        mm.rollbackConnection(connection);
                        console.error("❗ Discount rule query failed:", ruleErr);
                        return res.status(400).json({ code: 400, message: "Failed to get subscription discount rules." });
                    }

                    if (!ruleRes || ruleRes.length === 0) {
                        mm.rollbackConnection(connection);
                        return res.status(200).json({ code: 300, message: "No subscription discount rules found for the given PLAN_ID." });
                    }

                    const rule = ruleRes[0];
                    const {
                        DISCOUNT_TYPE, DISCOUNT_VALUE, MIN_FLAT_AMOUNT, MAX_OCCURENCES,
                        TICKET_LIMIT, MAX_DISCOONT_PER_TICKET, MAX_TOTAL_DISCOUNT,
                        IS_DISCOUNT_ON_TOTAL, IS_RESERVED_TICKETS
                    } = rule;

                    if (IS_RESERVED_TICKETS == 0 && HOISTING_TYPE !== 'C') {
                        expandedTickets = expandedTickets.map(ticket => ({
                            ...ticket,
                            IS_RESERVED: false
                        }));
                        reservedCount = 0;
                    } else if (IS_RESERVED_TICKETS == 0 && HOISTING_TYPE === 'C') {
                        const hasReservedTickets = TICKETS.some(ticket =>
                            ticket.SEAT_NUMBERS?.some(seat => seat.is_reserved)
                        );

                        if (hasReservedTickets) {
                            mm.rollbackConnection(connection);
                            return res.status(200).json({
                                code: 300,
                                message: "This plan doesn't allow reserved ticket bookings. Please book regular tickets."
                            });
                        }
                    }

                    if (USAGE_COUNT >= MAX_OCCURENCES) {
                        mm.rollbackConnection(connection);
                        return res.status(200).json({ code: 300, message: "Max occurrences reached." });
                    }

                    let totalBookingFee = 0;
                    const isMaharashtra = VENUE_STATE_ID == 1;
                    expandedTickets.forEach(ticket => {
                        if (ticket.BOOKING_FEE_TYPE === "P") {
                            totalBookingFee += (ticket.PRICE * ticket.BOOKING_FEE) / 100;
                        } else {
                            totalBookingFee += ticket.BOOKING_FEE;
                        }
                    });

                    if (HOISTING_TYPE === 'C') {
                        totalBookingFee = expandedTickets.reduce((sum, t) => sum + (t.BOOKING_FEE || 0), 0);
                    }

                    let SGST = 0, CGST = 0, IGST = 0;
                    let SGSTPrice = 0, CGSTPrice = 0, IGSTPrice = 0;

                    if (isMaharashtra) {
                        SGST = 0.09;
                        CGST = 0.09;
                        SGSTPrice = totalBookingFee * SGST;
                        CGSTPrice = totalBookingFee * CGST;
                    } else {
                        IGST = 0.18;
                        IGSTPrice = totalBookingFee * IGST;
                    }

                    const TOTAL_PRICE = expandedTickets.reduce((sum, t) => sum + t.PRICE, 0);
                    let applicableTickets = [...expandedTickets].sort((a, b) => a.PRICE - b.PRICE).slice(0, TICKET_LIMIT);

                    let totalDiscount = 0;

                    switch (DISCOUNT_TYPE) {
                        case 'Percentage': {
                            const percent = parseFloat(DISCOUNT_VALUE || 0);
                            const maxPerTicket = parseFloat(MAX_DISCOONT_PER_TICKET || 0);
                            const maxTotal = parseFloat(MAX_TOTAL_DISCOUNT || 0);

                            if (IS_DISCOUNT_ON_TOTAL) {
                                const limitedTotal = applicableTickets.reduce((sum, t) => sum + t.PRICE, 0);
                                const discount = (limitedTotal * percent) / 100;
                                totalDiscount = maxTotal ? Math.min(discount, maxTotal) : discount;
                            } else {
                                const temp = applicableTickets.map(ticket => {
                                    let d = (ticket.PRICE * percent) / 100;
                                    return { discount: maxPerTicket ? Math.min(d, maxPerTicket) : d };
                                });

                                let discSum = temp.reduce((sum, t) => sum + t.discount, 0);
                                if (maxTotal && discSum > maxTotal) {
                                    const ratio = maxTotal / discSum;
                                    totalDiscount = temp.reduce((sum, t) => sum + t.discount * ratio, 0);
                                } else {
                                    totalDiscount = discSum;
                                }
                            }
                            break;
                        }
                        case 'Flat': {
                            const minFlat = parseFloat(MIN_FLAT_AMOUNT || 0);
                            const flatVal = parseFloat(DISCOUNT_VALUE || 0);

                            const totalBeforeDiscount = TOTAL_PRICE + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice;

                            if (totalBeforeDiscount < minFlat) {
                                mm.rollbackConnection(connection);
                                return res.status(200).json({
                                    code: 300,
                                    message: `Minimum total amount of ₹${minFlat} (including taxes) is required to apply flat discount.`
                                });
                            }

                            totalDiscount = flatVal;
                            break;
                        }
                        case 'Bogo': {
                            const sortedTickets = [...expandedTickets].sort((a, b) => a.PRICE - b.PRICE);
                            if (sortedTickets.length !== 2) {
                                mm.rollbackConnection(connection);
                                return res.status(200).json({
                                    code: 300,
                                    message: "BOGO discount is applicable only for 2 tickets."
                                });
                            }

                            // 👇 commit/rollback handled in updateSeatLayoutForReservationMode callback
                        }
                    }

                    const finalPrice = TOTAL_PRICE - totalDiscount + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice;
                    const availableReservedSeatsByPlan = Math.min(
                        reserSeatsByPlan,
                        reservedTicketsAllowed
                    );

                    updateSeatLayoutForReservationMode(
                        expandedTickets,
                        ticketGSTData,
                        EVENT_DETAIL_ID,
                        HOISTING_TYPE,
                        PLAN_ID,
                        USER_ID,
                        totalDiscount,
                        finalPrice,
                        supportKey,
                        USER_RESERVED_TICKET_COUNT,
                        IS_RESERVED_TICKETS,
                        availableReservedSeatsByPlan,
                        NO_OF_SEATS,
                        SEAT_NUMBERS,
                        TEMP_UNIQUE_ID,
                        MEMBERSHIP_ID,
                        connection,
                        SESSION_ID,
                        async (err, { updatedLayout, allocatedReservedCount, allocatedRegularCount, transactionEntries, mode, errmessage, reservedCountByType }) => {
                            if (err) {
                                // mm.rollbackConnection(connection);
                                console.error("❗ Error updating seat layout:", err);
                                return res.status(400).json({
                                    code: 400,
                                    message: "Internal server error.",
                                    error: err.message
                                });
                            } else {
                                if (errmessage === "NMRS") {
                                    // mm.rollbackConnection(connection);
                                    updatedLayout = typeof updatedLayout === 'string' ? JSON.parse(JSON.stringify(updatedLayout)) : JSON.stringify(updatedLayout);
                                    return res.status(200).json({
                                        code: 300,
                                        message: "The selected plan has reached its booking limit. Please select another plan.",
                                        data: updatedLayout
                                    });
                                } else if (errmessage === "HSE") {
                                    // mm.rollbackConnection(connection);
                                    updatedLayout = typeof updatedLayout === 'string' ? JSON.parse(JSON.stringify(updatedLayout)) : JSON.stringify(updatedLayout);
                                    return res.status(200).json({
                                        code: 300,
                                        message: "You have already used plan for this event.",
                                        data: updatedLayout
                                    });
                                }
                                else {
                                    // await mm.commitConnectionN(connection);
                                    return res.status(200).json({
                                        code: 200,
                                        finalAmount: finalPrice.toFixed(2),
                                        planid: PLAN_ID,
                                        totalTickets: expandedTickets.length,
                                        reservedTickets: allocatedReservedCount,
                                        regularTickets: allocatedRegularCount,
                                        totalPrice: TOTAL_PRICE,
                                        discountedTickets: applicableTickets.length,
                                        membertotalDiscount: parseFloat(totalDiscount.toFixed(2)),
                                        totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
                                        SGST: SGST * 100,
                                        CGST: CGST * 100,
                                        IGST: IGST * 100,
                                        SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
                                        CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
                                        IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
                                        totalTaxPrice: parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2)),
                                        MODE: mode,
                                        reservedCountByType,
                                        message: "User subscription usage calculated successfully."
                                    });
                                }
                            }
                        }
                    );
                });
            });
        })
    } catch (ex) {
        console.error("❗ Exception in calculateUserSubscriptionUsage:", ex);
        return res.status(500).json({
            code: 500,
            message: "Internal server error.",
            error: ex.message
        });
    }
};

async function updateSeatLayoutForReservationMode(
    expandedTickets,
    ticketGSTData,
    EVENT_TICKET_BOOKING_ID,
    HOSTING_TYPE,
    PLAN_ID,
    USER_ID,
    totalDiscount,
    finalPrice,
    supportKey,
    USER_RESERVED_TICKET_COUNT,
    IS_RESERVED_TICKETS,
    availableReservedSeatsByPlan,
    NO_OF_SEATS,
    SEAT_NUMBERS,
    TEMP_UNIQUE_ID,
    MEMBERSHIP_ID,
    connection,
    SESSION_ID,
    callback
) {
    try {
        console.log(`Processing seat layout update for ${ticketGSTData.RESERVATION_MODE} mode...`);

        // Get seat layout details directly from DB for 'U' (Uncharted) hosting
        let updatedLayout;
        if (HOSTING_TYPE === 'U') {
            updatedLayout = await mm.executeDMLN(
                `SELECT * FROM event_uncharted_seatlayout_details 
                 WHERE EVENT_TICKET_BOOKING_ID = ?`,
                [EVENT_TICKET_BOOKING_ID],
                supportKey, connection
            );
        } else {
            updatedLayout = typeof ticketGSTData.SEAT_LAYOUT_JSON === 'string'
                ? JSON.parse(ticketGSTData.SEAT_LAYOUT_JSON)
                : (ticketGSTData.SEAT_LAYOUT_JSON || {});
        }

        let allocationDataForTransactions = {};
        let allocatedReservedCount = 0;
        let allocatedRegularCount = 0;

        // utility function
        function findSeatNodeBySN(node, targetSN) {
            if (node?.attrs?.SN === targetSN) return node;
            if (Array.isArray(node?.children)) {
                for (const child of node.children) {
                    const found = findSeatNodeBySN(child, targetSN);
                    if (found) return found;
                }
            }
            return null;
        }

        // Initialize ticket flags
        expandedTickets.forEach(ticket => {
            ticket.IS_RESERVED = availableReservedSeatsByPlan > 0
                ? ticket.IS_RESERVED && IS_RESERVED_TICKETS === 1
                : false;
            ticket.SECTION_NAME = ticket.SECTION_NAME || ticket.TYPE || 'General Admission';
        });

        if (ticketGSTData.RESERVATION_MODE === "S") {
            console.log(`Processing in S (Subscription) mode for ${HOSTING_TYPE}-type hosting`);
            const remainingAllowance = IS_RESERVED_TICKETS === 1 && availableReservedSeatsByPlan > 0
                ? Math.min(availableReservedSeatsByPlan, Math.max(0, 2 - (USER_RESERVED_TICKET_COUNT || 0)))
                : 0;

            const sections = {};
            let oldPlanBookedSeats = 0;
            if (HOSTING_TYPE === 'U') {
                // Build sections object using rows from event_uncharted_seatlayout_details
                (Array.isArray(updatedLayout) ? updatedLayout : []).forEach(section => {
                    const sectionName = section.SEAT_TYPE_NAME || section.SEAT_TYPE;
                    sections[sectionName] = {
                        section,
                        planSeats: parseInt(section.PLAN_SEATS || 0),
                        planBooked: parseInt(section.PLAN_BOOKED || 0),
                        regularSeats: parseInt(section.REGULAR_SEATS || 0),
                        regularBooked: parseInt(section.REGULAR_BOOKED || 0),
                        price: parseInt(section.PRICE || section.sectionprice || 0),
                        tickets: []
                    };
                });
            } else {
                // (legacy/other) logic unchanged...
                function traverseKonva(node) {
                    if (node?.attrs?.SN) {
                        sections[node.attrs.SN] = {
                            section: node,
                            planSeats: parseInt(node.attrs.PLAN_SEATS || 0),
                            regularSeats: parseInt(node.attrs.REGULAR_SEATS || 0),
                            price: parseInt(node.attrs.SEAT_PRICE || 0),
                            tickets: []
                        };
                    }
                    if (Array.isArray(node?.children)) {
                        node.children.forEach(traverseKonva);
                    }
                }
                traverseKonva(updatedLayout);
            }

            // Group tickets by section
            for (const ticket of expandedTickets) {
                if (sections[ticket.SECTION_NAME]) {
                    sections[ticket.SECTION_NAME].tickets.push(ticket);
                }
            }

            // No reserved seats available — all regular
            if (availableReservedSeatsByPlan <= 0) {
                for (const [sectionName, { tickets }] of Object.entries(sections)) {
                    tickets.forEach(t => t.IS_RESERVED = false);
                }
            } else {
                // Sort sections by price (cheapest first)
                const sortedSections = Object.entries(sections)
                    .sort((a, b) => a[1].price - b[1].price);

                // Allocate reservations with strict limits
                let remainingToAllocate = remainingAllowance;
                for (const [sectionName, { section, planSeats, planBooked, tickets }] of sortedSections) {
                    if (remainingToAllocate <= 0) break;

                    const availablePlanSeats = planSeats - planBooked;
                    if (availablePlanSeats <= 0) {
                        tickets.forEach(t => t.IS_RESERVED = false);
                        continue;
                    }

                    const canAllocate = Math.min(availablePlanSeats, remainingToAllocate);
                    const requestedReserved = tickets.filter(t => t.IS_RESERVED).length;

                    let allocated = 0;
                    const reservedTickets = tickets.filter(t => t.IS_RESERVED);

                    if (canAllocate > 0 && reservedTickets.length === 0 && tickets.length > 0) {
                        tickets[0].IS_RESERVED = true;
                        allocated = 1;
                    } else {
                        for (const ticket of reservedTickets) {
                            if (allocated < canAllocate) {
                                allocated++;
                            } else {
                                ticket.IS_RESERVED = false;
                            }
                        }
                    }

                    if (HOSTING_TYPE === 'U') {
                        oldPlanBookedSeats = planBooked;
                        // We'll accumulate total to write in MySQL after the loop, see below
                        section.PLAN_BOOKED = planBooked + allocated;
                    }
                    remainingToAllocate -= allocated;
                    allocatedReservedCount += allocated;
                }
            }

            // Prepare allocation data for DB update and transactions
            allocationDataForTransactions = {};
            const sectionUpdateOps = [];
            let nmrsTriggered = false;
            let nmrsTriggered1 = false;
            let nmrsSection = null;
            for (const [sectionName, { section, tickets }] of Object.entries(sections)) {
                const reservedCount = tickets.filter(t => t.IS_RESERVED).length;
                const regularCount = tickets.length - reservedCount;

                if (regularCount > 0 && parseInt(section.REGULAR_BOOKED || 0) >= parseInt(section.REGULAR_SEATS || 0) || (section.REGULAR_BOOKED + regularCount) > parseInt(section.REGULAR_SEATS || 0)) {
                    nmrsTriggered = true;
                    nmrsSection = sectionName;
                }


                if (HOSTING_TYPE === 'U') {

                    if (reservedCount > 0 && (parseInt(oldPlanBookedSeats || 0) > parseInt(section.PLAN_SEATS || 0) || (oldPlanBookedSeats + reservedCount) > parseInt(section.PLAN_SEATS || 0))) {
                        nmrsTriggered1 = true;
                        nmrsSection = sectionName;
                    }

                    const updated_PLAN_BOOKED = parseInt(section.PLAN_BOOKED || 0);
                    const updated_REGULAR_BOOKED = parseInt(section.REGULAR_BOOKED || 0) + regularCount;
                    const updated_TOTAL_BOOKED = (parseInt(section.TOTAL_BOOKED || 0) || 0) + (reservedCount + regularCount);

                    sectionUpdateOps.push(
                        mm.executeDMLN(`UPDATE event_uncharted_seatlayout_details SET PLAN_BOOKED = ?, REGULAR_BOOKED = ?, TOTAL_BOOKED = ? WHERE ID = ?`,
                            [updated_PLAN_BOOKED, updated_REGULAR_BOOKED, updated_TOTAL_BOOKED, section.ID],
                            supportKey, connection
                        )
                    );
                }

                allocatedRegularCount += regularCount;
                if (reservedCount > 0 || regularCount > 0) {
                    allocationDataForTransactions[sectionName] = {
                        reserved: reservedCount,
                        regular: regularCount,
                        sectionName
                    };
                }
            }

            if (nmrsTriggered) {
                let updatedLayouts = "";
                if (HOSTING_TYPE === 'U') {
                    updatedLayouts = await mm.executeQueryAsync(`SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey);
                } else {
                    updatedLayouts = "";
                }

                mm.rollbackConnection(connection);
                return callback(null, {
                    updatedLayout: JSON.stringify(updatedLayouts),
                    allocatedReservedCount: 0,
                    allocatedRegularCount: 0,
                    transactionEntries: {},
                    mode: ticketGSTData.RESERVATION_MODE,
                    errmessage: "NMRS",
                    reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                        TYPE: type,
                        RESERVED_COUNT: 0
                    }))
                });
            }
            if (nmrsTriggered1) {
                let updatedLayouts1 = "";
                if (HOSTING_TYPE === 'U') {
                    updatedLayouts1 = await mm.executeQueryAsync(`SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey);
                } else {
                    updatedLayouts1 = "";
                }

                mm.rollbackConnection(connection);
                return callback(null, {
                    updatedLayout: JSON.stringify(updatedLayouts1),
                    allocatedReservedCount: 0,
                    allocatedRegularCount: 0,
                    transactionEntries: {},
                    mode: ticketGSTData.RESERVATION_MODE,
                    errmessage: "NMRS",
                    reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                        TYPE: type,
                        RESERVED_COUNT: 0
                    }))
                });
            }

            // --- NEW: For 'U' hosting, persist stats to MySQL instead of writing JSON ---
            if (HOSTING_TYPE === 'U' && sectionUpdateOps.length > 0)
                await Promise.all(sectionUpdateOps);

        } else if (ticketGSTData.RESERVATION_MODE === "V") {
            // Venue mode
            console.log("Processing in V (Venue) mode");
            const venueReservedSeats = IS_RESERVED_TICKETS === 1
                ? parseInt(ticketGSTData.VENUE_RESERVED_SEATS || 0)
                : 0;
            const userReservedLimit = IS_RESERVED_TICKETS === 1
                ? Math.min(availableReservedSeatsByPlan, Math.max(0, 2 - (USER_RESERVED_TICKET_COUNT || 0)))
                : 0;

            const availableReservedSeats = Math.min(venueReservedSeats, userReservedLimit);

            const sections = {};
            if (HOSTING_TYPE === 'U') {
                (Array.isArray(updatedLayout) ? updatedLayout : []).forEach(section => {
                    const sectionName = section.SEAT_TYPE_NAME || section.SEAT_TYPE;
                    sections[sectionName] = {
                        section,
                        regularSeats: parseInt(section.REGULAR_SEATS || 0),
                        regularBooked: parseInt(section.REGULAR_BOOKED || 0),
                        price: parseInt(section.SEAT_PRICE || section.sectionprice || 0),
                        tickets: []
                    };
                });
            } else {
                function traverseKonva(node) {
                    if (node?.attrs?.SN) {
                        sections[node.attrs.SN] = {
                            section: node,
                            regularSeats: parseInt(node.attrs.REGULAR_SEATS || 0),
                            price: parseInt(node.attrs.SEAT_PRICE || 0),
                            tickets: []
                        };
                    }
                    if (Array.isArray(node?.children)) {
                        node.children.forEach(traverseKonva);
                    }
                }
                traverseKonva(updatedLayout);
            }

            // Group tickets by section
            for (const ticket of expandedTickets) {
                if (sections[ticket.SECTION_NAME]) {
                    sections[ticket.SECTION_NAME].tickets.push(ticket);
                }
            }

            const sortedSections = Object.entries(sections)
                .filter(([_, { tickets }]) => tickets.length > 0)
                .sort((a, b) => a[1].price - b[1].price);

            if (availableReservedSeats <= 0) {
                console.log("No reserved seats available in venue - converting all tickets to regular");
                for (const [_, { tickets }] of sortedSections) {
                    tickets.forEach(t => t.IS_RESERVED = false);
                }
            } else {
                let remainingToAllocate = availableReservedSeats;
                if (sortedSections.length === 1) {
                    // Only one section
                    const [sectionName, { section, tickets }] = sortedSections[0];
                    let allocated = 0;
                    for (const ticket of tickets) {
                        if (ticket.IS_RESERVED && allocated < remainingToAllocate) {
                            allocated++;
                        } else {
                            ticket.IS_RESERVED = false;
                        }
                    }
                    allocatedReservedCount += allocated;
                    if (HOSTING_TYPE === 'U') {
                        section.PLAN_BOOKED = (parseInt(section.PLAN_BOOKED || 0) + allocated);
                    }
                } else {
                    // Multiple sections — balance across 2 cheapest
                    const topTwoSections = sortedSections.slice(0, 2);
                    const maxPerSection = Math.floor(remainingToAllocate / 2);
                    let extra = remainingToAllocate % 2;

                    for (const [sectionName, { section, tickets }] of topTwoSections) {
                        let allowed = maxPerSection + (extra > 0 ? 1 : 0);
                        extra--;

                        let allocated = 0;
                        const reservedTickets = tickets.filter(t => t.IS_RESERVED);
                        if (allowed > 0 && reservedTickets.length === 0 && tickets.length > 0) {
                            tickets[0].IS_RESERVED = true;
                            allocated = 1;
                        } else {
                            for (const ticket of reservedTickets) {
                                if (allocated < allowed) {
                                    allocated++;
                                } else {
                                    ticket.IS_RESERVED = false;
                                }
                            }
                        }

                        allocatedReservedCount += allocated;
                        if (HOSTING_TYPE === 'U') {
                            section.PLAN_BOOKED = (parseInt(section.PLAN_BOOKED || 0) + allocated);
                        }
                    }
                }
            }

            // --- Stats update for sections ---
            allocationDataForTransactions = {};
            const sectionUpdateOps = [];
            for (const [sectionName, { section, tickets }] of Object.entries(sections)) {
                const reservedCount = tickets.filter(t => t.IS_RESERVED).length;
                const regularCount = tickets.length - reservedCount;

                if (HOSTING_TYPE === 'U') {
                    const updated_REGULAR_BOOKED = (parseInt(section.REGULAR_BOOKED || 0) + regularCount + reservedCount);
                    const updated_TOTAL_BOOKED = (parseInt(section.TOTAL_BOOKED || 0) + reservedCount + regularCount);
                    const updated_PLAN_BOOKED = (parseInt(section.PLAN_BOOKED || 0) || 0);

                    sectionUpdateOps.push(
                        mm.executeDMLN(
                            `UPDATE event_uncharted_seatlayout_details 
                            SET REGULAR_BOOKED = REGULAR_BOOKED + ?, TOTAL_BOOKED = TOTAL_BOOKED + ?, PLAN_BOOKED = PLAN_BOOKED + ?
                            WHERE ID = ?`,
                            [(regularCount + reservedCount), (regularCount + reservedCount), reservedCount, section.ID],
                            supportKey, connection
                        )
                    );
                }
                allocatedRegularCount += regularCount;
                if (reservedCount > 0 || regularCount > 0) {
                    allocationDataForTransactions[sectionName] = {
                        reserved: reservedCount,
                        regular: regularCount,
                        sectionName
                    };
                }
            }
            if (HOSTING_TYPE === 'U' && sectionUpdateOps.length > 0)
                await Promise.all(sectionUpdateOps);

            console.log("Final Allocation (V):", {
                reserved: allocatedReservedCount,
                regular: allocatedRegularCount,
                bySection: allocationDataForTransactions
            });
        }
        else {
            // C-mode logic, unchanged
            if (HOSTING_TYPE === 'C') {
                console.log("Processing C-type hosting with seat-level data");
                allocationDataForTransactions = {};
                allocatedReservedCount = 0;
                allocatedRegularCount = 0;

                for (const ticket of expandedTickets) {
                    const sectionName = ticket.SECTION_NAME || 'hosting C';
                    if (!allocationDataForTransactions[sectionName]) {
                        allocationDataForTransactions[sectionName] = {
                            reserved: 0,
                            regular: 0,
                            sectionName: 'Hosting-C'
                        };
                    }
                    const isReserved = ticket.IS_RESERVED === true;
                    if (isReserved) {
                        allocatedReservedCount++;
                        allocationDataForTransactions[sectionName].reserved++;
                    } else {
                        allocatedRegularCount++;
                        allocationDataForTransactions[sectionName].regular++;
                    }
                }
            }
        }

        // ----
        // For HOISTING_TYPE === 'U', STOP updating SEAT_LAYOUT_JSON in event_ticket_booking!
        // Instead, stats were already updated in event_uncharted_seatlayout_details above.

        // Update counters in event_ticket_booking (except the removed SEAT_LAYOUT_JSON, of course)
        // Compose query to update event_ticket_booking (but not seat layout json!)
        let updateQuery = `UPDATE event_ticket_booking SET CREATED_MODIFIED_DATE = ?`;
        let params = [mm.getSystemDate()];

        if (ticketGSTData.RESERVATION_MODE == "V") {
            updateQuery += ', VENUE_RESERVED_SEATS = VENUE_RESERVED_SEATS - ?';
            params.push(allocatedReservedCount);
        }
        updateQuery += ' WHERE ID = ?';
        params.push(EVENT_TICKET_BOOKING_ID);

        mm.executeDML(updateQuery, params, supportKey, connection, async (error, updateRes) => {
            if (error) {
                mm.rollbackConnection(connection);
                console.log("❌ Error updating event_ticket_booking:", error);
            } else {
                const existingHoldSeats = await mm.executeQueryAsync(`select count(*) as cnt from temprory_hold_seats where EVENT_TICKET_BOOKING_ID = ?  and USER_ID = ? and STATUS = 'M'`, [EVENT_TICKET_BOOKING_ID, USER_ID], supportKey)

                const seatCount = existingHoldSeats[0]?.cnt || 0;
                if (seatCount > 0) {
                    const newlayout = await mm.executeQueryAsync(`SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey);
                    mm.rollbackConnection(connection);
                    return callback(null, {
                        updatedLayout: JSON.stringify(newlayout),
                        allocatedReservedCount: 0,
                        allocatedRegularCount: 0,
                        transactionEntries: {},
                        mode: ticketGSTData.RESERVATION_MODE,
                        errmessage: "HSE",
                        reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                            TYPE: type,
                            RESERVED_COUNT: 0
                        }))
                    });
                } else {
                    mm.executeDML(
                        `INSERT INTO temprory_hold_seats (TEMP_UNIQUE_ID,EVENT_TICKET_BOOKING_ID,NO_OF_SEATS,SEAT_NUMBERS,STATUS,HOSTING_TYPE,MEMBERSHIP_ID,PLAN_ID,USER_ID,MEMBERSHIP_USED_COUNT,CREATED_DATETIME,IS_PLAN_USED,SESSION_ID) 
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,?)`,
                        [TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_NUMBERS, 'M', HOSTING_TYPE, MEMBERSHIP_ID.toString(), PLAN_ID, USER_ID, allocatedReservedCount, mm.formatedSystemDate(), true, SESSION_ID],
                        supportKey, connection,
                        async (error, updateRes) => {
                            if (error) {
                                mm.rollbackConnection(connection);
                                console.log("❌ Error inserting into temprory_hold_seats:", error);
                            } else {
                                const transactionRecords = Object.values(allocationDataForTransactions).map(entry => [
                                    PLAN_ID,
                                    USER_ID,
                                    totalDiscount.toFixed(2),
                                    finalPrice.toFixed(2),
                                    mm.getSystemDate(),
                                    1, // CLIENT_ID
                                    null, // REMOVED_DATETIME
                                    "P", // STATUS
                                    entry.reserved,
                                    EVENT_TICKET_BOOKING_ID,
                                    ticketGSTData.RESERVATION_MODE === "V" ? (entry.regular + entry.reserved) : entry.regular,
                                    entry.sectionName,
                                    HOSTING_TYPE,
                                    ticketGSTData.RESERVATION_MODE
                                ]);
                                let updatedLayouts = "";

                                if (transactionRecords.length > 0) {
                                    const placeholders = transactionRecords.map(() => '(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').join(',');
                                    const flatParams = transactionRecords.flat();

                                    mm.executeDML(
                                        `INSERT INTO plan_transactions  
                                    (PLAN_ID, MEMBER_ID, DISCOUNT_AMOUNT, TOTAL_AMOUNT, USED_DATETIME, CLIENT_ID, REMOVED_DATETIME, STATUS, RESERVERED_SEAT, EVENT_TICKETBOOKING_ID, REGULAR_TICKET, SECTION_NAME, HOSTING_TYPE, RESERVER_MODE)  
                                    VALUES ${placeholders}`,
                                        flatParams,
                                        supportKey, connection,
                                        async (error, updateRes) => {
                                            if (error) {
                                                mm.rollbackConnection(connection);
                                                console.log("❌ Error inserting into plan_transactions:", error);
                                            } else {
                                                const scheduledEventSubscriptionPlanData2 = await scheduledEventSubscriptionPlan
                                                    .findOne({ EVENT_SCHEDULE_DETAILS_ID: ticketGSTData.EVENT_DETAILS_ID, SUBSCRIPTION_PLAN_ID: PLAN_ID })
                                                    .select(" _id NO_OF_RESERVED_SEATS USED_QUOTA");

                                                if (!scheduledEventSubscriptionPlanData2 || scheduledEventSubscriptionPlanData2.length === 0) {
                                                    mm.rollbackConnection(connection);
                                                    // return res.status(400).json({ code: 400, message: "No subscription plan found for this event." });
                                                }
                                                console.log("?????????????????????????Scheduled Event Subscription Plan Data:", scheduledEventSubscriptionPlanData2);
                                                if ((scheduledEventSubscriptionPlanData2.USED_QUOTA + allocatedReservedCount) > scheduledEventSubscriptionPlanData2.NO_OF_RESERVED_SEATS && allocatedRegularCount <= 0) {
                                                    if (HOSTING_TYPE === 'U') {
                                                        updatedLayouts = await mm.executeQueryAsync(
                                                            `SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?`,
                                                            [EVENT_TICKET_BOOKING_ID],
                                                            supportKey
                                                        );
                                                    } else {
                                                        updatedLayouts = "";
                                                    }
                                                    mm.rollbackConnection(connection);
                                                    return callback(null, {
                                                        updatedLayout: JSON.stringify(updatedLayouts),
                                                        allocatedReservedCount: 0,
                                                        allocatedRegularCount: 0,
                                                        transactionEntries: {},
                                                        mode: ticketGSTData.RESERVATION_MODE,
                                                        errmessage: "NMRS",
                                                        reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                                                            TYPE: type,
                                                            RESERVED_COUNT: 0
                                                        }))
                                                    });
                                                } else {
                                                    await scheduledEventSubscriptionPlan.updateOne(
                                                        {
                                                            SUBSCRIPTION_PLAN_ID: PLAN_ID,
                                                            EVENT_SCHEDULE_DETAILS_ID: ticketGSTData.EVENT_DETAILS_ID
                                                        },
                                                        { $inc: { USED_QUOTA: allocatedReservedCount } }
                                                    );
                                                    mm.commitConnection(connection);
                                                    return callback(null, {
                                                        updatedLayout: updatedLayout,
                                                        allocatedReservedCount,
                                                        allocatedRegularCount,
                                                        transactionEntries: allocationDataForTransactions,
                                                        mode: ticketGSTData.RESERVATION_MODE,
                                                        errmessage: "",
                                                        reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                                                            TYPE: type,
                                                            RESERVED_COUNT: data.reserved
                                                        }))
                                                    });
                                                }
                                            }
                                        }
                                    );
                                } else {
                                    if (HOSTING_TYPE === 'U') {
                                        updatedLayouts = await mm.executeQueryAsync(
                                            `SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?`,
                                            [EVENT_TICKET_BOOKING_ID],
                                            supportKey
                                        );
                                    } else {
                                        updatedLayouts = "";
                                    }
                                    mm.rollbackConnection(connection);
                                    return callback(null, {
                                        updatedLayout: JSON.stringify(updatedLayouts),
                                        allocatedReservedCount: 0,
                                        allocatedRegularCount: 0,
                                        transactionEntries: {},
                                        mode: ticketGSTData.RESERVATION_MODE,
                                        errmessage: "",
                                        reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                                            TYPE: type,
                                            RESERVED_COUNT: 0
                                        }))
                                    });
                                }
                            }
                        }
                    );
                }
            }
        });

    } catch (error) {
        console.error("❌ Critical Error updating seat layout:", error);
        mm.rollbackConnection(connection);
        if (!callback.called) {
            callback.called = true;
            callback(error);
        }
    }
}

exports.subscribePlanComment = (req, res) => {
    const errors = validationResult(req);
    const supportKey = req.headers['supportkey'];

    const data = reqData(req);
    const COUPON_ID = req.body.COUPON_ID;

    const txnData = reqTxnData(req);

    if (!errors.isEmpty()) {
        console.log(errors);
        return res.status(422).json({
            code: 422,
            message: errors.errors
        });
    }

    try {
        const connection = mm.openConnection();
        data.STATUS = 'A' // A- active plan

        mm.executeDML(`INSERT INTO ${userSubscriptions} SET ?`, data, supportKey, connection, (insertErr, insertRes) => {
            if (insertErr) {
                console.log(insertErr);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(insertErr)}`, applicationkey);
                mm.rollbackConnection(connection);
                return res.status(400).json({
                    code: 400,
                    message: "Failed to insert userSubscriptions..."
                });
            }
            else {
                mm.executeDML(`INSERT INTO user_plan_subscription_transactions SET ?`, txnData, supportKey, connection, (txnErr, txnRes) => {
                    if (txnErr) {
                        mm.rollbackConnection(connection);
                        console.log(txnErr);
                        return res.status(400).json({
                            code: 400,
                            message: "Failed to insert userSubscriptions..."
                        });
                    }
                    else {
                        mm.executeDML(`select * from  view_user_subscriptions where ID=?`, insertRes.insertId, supportKey, connection, async (txnErr, result) => {
                            if (txnErr) {
                                mm.rollbackConnection(connection);
                                console.log(txnErr);
                                return res.status(400).json({
                                    code: 400,
                                    message: "Failed to insert userSubscriptions..."
                                });
                            }
                            addMemberLogs(data.USER_ID, 'SUBSCRIBE_PLAN', `Subscribed to plan ${req.body.PLAN_NAME}`, 'Success', null, data.PLAN_ID);
                            const templatePath = path.join(__dirname, '../../utilities/templates/membershipPlan.html');
                            const template = fs.readFileSync(templatePath, 'utf8');

                            const date = new Date();
                            const formatted = date.toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
                            // const qrBuffer = await QRCode.toBuffer(filled, {
                            //     color: { dark: '#000', light: '#FFF' }
                            // });

                            // uploadFilesTos3(qrBuffer, `${formatted}.pdf`, 'membershipReceipt')
                            mm.executeDML(`update user_subscriptions SET PDF_URL=? WHERE ID=?`, [formatted, insertRes.insertId], supportKey, connection, (error, result123) => {
                                if (error) {
                                    console.log("error", error)
                                    mm.rollbackConnection(connection)
                                    return res.status(400).json({
                                        code: 400,
                                        message: "Failed to insert userSubscriptions..."
                                    });
                                }
                                else {
                                    const START_DATE = new Date(result[0].START_DATE);
                                    const END_DATE = new Date(result[0].END_DATE);
                                    const options = {
                                        weekday: 'short',
                                        day: '2-digit',
                                        month: 'short',
                                        year: 'numeric'
                                    };

                                    const formattedStartDate = START_DATE.toLocaleDateString('en-GB', options);
                                    const formattedEndDate = END_DATE.toLocaleDateString('en-GB', options);

                                    var CONTENTSID = 'HX22e6314e539019b8424e33ac19f1d791'
                                    var BODY = JSON.stringify({
                                        '1': result[0].PLAN_NAME,
                                        '2': formattedStartDate,
                                        '3': formattedEndDate,
                                        '4': result[0].DESCRIPTION,
                                    })

                                    console.log("BODY", BODY)
                                    // mm.sendWASMS(result[0].MOBILE_NO, BODY, CONTENTSID,'','',null,null,data.USER_ID, (error, resultswsms) => {
                                    //     if (error) {
                                    //         console.error("Error sending Message:", error);
                                    //     }
                                    //     else {
                                    //         console.log("Message sent successfully:", resultswsms);
                                    //     }
                                    // })
                                    // mm.sendDynamicEmail(9, insertRes.insertId, supportKey)
                                    if (data.IS_COUPON_APPLIED) {
                                        mm.executeQueryData(`UPDATE coupon_transactions SET IS_PAYMENT_DONE = 1 WHERE COUPON_ID=? AND MEMBER_ID =?`, [COUPON_ID, data.USER_ID], 'supportKey', async (updateErr) => {
                                            if (updateErr) {
                                                console.log("Failed to update coupon usage count:", updateErr);
                                            }
                                            // else {
                                            //     await userTicketBookingService.findOneAndUpdate({ _id: BOOKING_ID }, { COUPON_CODE: Details.CODE, DISCOUNT: parseFloat(Details.COUPON_DISCOUNT) })
                                            // }
                                        });
                                    }
                                    mm.commitConnection(connection);
                                    return res.status(200).json({
                                        code: 200,
                                        message: "Plan subscribed successfully."
                                    });
                                }
                            })


                        });
                    }
                });
            }
        });
    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        res.status(500).json({
            message: "Something went wrong."
        });
    }
};

exports.subscribePlanold = (req, res) => {
    const errors = validationResult(req);
    const supportKey = req.headers['supportkey'];

    const data = reqData(req);
    const COUPON_ID = req.body.COUPON_ID;

    const txnData = reqTxnData(req);

    if (!errors.isEmpty()) {
        console.log(errors);
        return res.status(422).json({
            code: 422,
            message: errors.errors
        });
    }

    try {
        const connection = mm.openConnection();
        data.STATUS = 'A' // A- active plan

        mm.executeDML(`INSERT INTO ${userSubscriptions} SET ?`, data, supportKey, connection, (insertErr, insertRes) => {
            if (insertErr) {
                console.log(insertErr);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(insertErr)}`, applicationkey);
                mm.rollbackConnection(connection);
                return res.status(400).json({
                    code: 400,
                    message: "Failed to insert userSubscriptions..."
                });
            }
            else {
                mm.executeDML(`INSERT INTO user_plan_subscription_transactions SET ?`, txnData, supportKey, connection, (txnErr, txnRes) => {
                    if (txnErr) {
                        mm.rollbackConnection(connection);
                        console.log(txnErr);
                        return res.status(400).json({
                            code: 400,
                            message: "Failed to insert userSubscriptions..."
                        });
                    }
                    else {
                        mm.executeDML(`select * from  view_user_subscriptions where ID=?`, insertRes.insertId, supportKey, connection, async (txnErr, result) => {
                            if (txnErr) {
                                mm.rollbackConnection(connection);
                                console.log(txnErr);
                                return res.status(400).json({
                                    code: 400,
                                    message: "Failed to insert userSubscriptions..."
                                });
                            }
                            addMemberLogs(data.USER_ID, 'SUBSCRIBE_PLAN', `Subscribed to plan ${req.body.PLAN_NAME}`, 'Success', null, data.PLAN_ID);
                            const templatePath = path.join(__dirname, '../../utilities/templates/membershipPlan.html');
                            const template = fs.readFileSync(templatePath, 'utf8');

                            const date = new Date();
                            const formatted = date.toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
                            mm.executeDML(`update user_subscriptions SET PDF_URL=? WHERE ID=?`, [formatted, insertRes.insertId], supportKey, connection, (error, result123) => {
                                if (error) {
                                    console.log("error", error)
                                    mm.rollbackConnection(connection)
                                    return res.status(400).json({
                                        code: 400,
                                        message: "Failed to insert userSubscriptions..."
                                    });
                                }
                                else {
                                    const START_DATE = new Date(result[0].START_DATE);
                                    const END_DATE = new Date(result[0].END_DATE);
                                    const options = {
                                        weekday: 'short',
                                        day: '2-digit',
                                        month: 'short',
                                        year: 'numeric'
                                    };

                                    function encryptValue(value) {
                                        const stringData = String(value);
                                        return CryptoJS.AES.encrypt(stringData, process.env.SECRET_KEY).toString();
                                    }

                                    const formattedStartDate = START_DATE.toLocaleDateString('en-GB', options);
                                    const formattedEndDate = END_DATE.toLocaleDateString('en-GB', options);
                                    var USER_ID = encryptValue(data.USER_ID)
                                    var PLAN_ID = encryptValue(data.PLAN_ID)
                                    var url=`/planreceipt?planid=${PLAN_ID}&userid=${USER_ID}`
                                    console.log("url123456",url)
                                    // var CONTENTSID = 'HX48b8448cf812f731ca45b5bd4927390b' //testing
                                    var CONTENTSID = 'HX2ee28e2fbad906a20c3361f17a0d5beb'
                                    var BODY = JSON.stringify({
                                        '1': result[0].PLAN_NAME,
                                        '2': formattedStartDate,
                                        '3': formattedEndDate,
                                        '4': result[0].DESCRIPTION,
                                        '5':url
                                    })
                                    console.log("BODY", BODY)
                                    // mm.sendWASMS(result[0].MOBILE_NO, BODY, CONTENTSID, '', '', null, null, data.USER_ID, (error, resultswsms) => {
                                    //     if (error) {
                                    //         console.error("Error sending Message:", error);
                                    //     }
                                    //     else {
                                    //         console.log("Message sent successfully:", resultswsms);
                                    //     }
                                    // })
                                    mm.sendDynamicEmail(9, insertRes.insertId, supportKey)
                                    if (data.IS_COUPON_APPLIED) {
                                        mm.executeQueryData(`UPDATE coupon_transactions SET IS_PAYMENT_DONE = 1 WHERE COUPON_ID=? AND MEMBER_ID =?`, [COUPON_ID, data.USER_ID], 'supportKey', async (updateErr) => {
                                            if (updateErr) {
                                                console.log("Failed to update coupon usage count:", updateErr);
                                            }
                                            // else {
                                            //     await userTicketBookingService.findOneAndUpdate({ _id: BOOKING_ID }, { COUPON_CODE: Details.CODE, DISCOUNT: parseFloat(Details.COUPON_DISCOUNT) })
                                            // }
                                        });
                                    }
                                    mm.commitConnection(connection);
                                    return res.status(200).json({
                                        code: 200,
                                        message: "Plan subscribed successfully."
                                    });
                                }
                            })


                        });
                    }
                });
            }
        });
    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        res.status(500).json({
            message: "Something went wrong."
        });
    }
};



 exports.subscribePlan11 = (req, res) => {
    const errors = validationResult(req);
    const supportKey = req.headers['supportkey'];

    const data = reqData(req);
    const COUPON_ID = req.body.COUPON_ID;

    const txnData = reqTxnData(req);

    if (!errors.isEmpty()) {
        console.log(errors);
        return res.status(422).json({
            code: 422,
            message: errors.errors
        });
    }

    try {
        const connection = mm.openConnection();
        data.STATUS = 'A' // A- active plan

        mm.executeDML(`INSERT INTO ${userSubscriptions} SET ?`, data, supportKey, connection, (insertErr, insertRes) => {
            if (insertErr) {
                console.log(insertErr);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(insertErr)}`, applicationkey);
                mm.rollbackConnection(connection);
                return res.status(400).json({
                    code: 400,
                    message: "Failed to insert userSubscriptions..."
                });
            }
            else {
                mm.executeDML(`INSERT INTO user_plan_subscription_transactions SET ?`, txnData, supportKey, connection, (txnErr, txnRes) => {
                    if (txnErr) {
                        mm.rollbackConnection(connection);
                        console.log(txnErr);
                        return res.status(400).json({
                            code: 400,
                            message: "Failed to insert userSubscriptions..."
                        });
                    }
                    else {
                        mm.executeDML(`select * from  view_user_subscriptions where ID=?`, insertRes.insertId, supportKey, connection, async (txnErr, result) => {
                            if (txnErr) {
                                mm.rollbackConnection(connection);
                                console.log(txnErr);
                                return res.status(400).json({
                                    code: 400,
                                    message: "Failed to insert userSubscriptions..."
                                });
                            }
                            addMemberLogs(data.USER_ID, 'SUBSCRIBE_PLAN', `Subscribed to plan ${req.body.PLAN_NAME}`, 'Success', null, data.PLAN_ID);
                            const templatePath = path.join(__dirname, '../../utilities/templates/membershipPlan.html');
                            const template = fs.readFileSync(templatePath, 'utf8');

                            const date = new Date();
                            const formatted = date.toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
                            mm.executeDML(`update user_subscriptions SET PDF_URL=? WHERE ID=?`, [formatted, insertRes.insertId], supportKey, connection, (error, result123) => {
                                if (error) {
                                    console.log("error", error)
                                    mm.rollbackConnection(connection)
                                    return res.status(400).json({
                                        code: 400,
                                        message: "Failed to insert userSubscriptions..."
                                    });
                                }
                                else {
                                    const START_DATE = new Date(result[0].START_DATE);
                                    const END_DATE = new Date(result[0].END_DATE);
                                    const options = {
                                        weekday: 'short',
                                        day: '2-digit',
                                        month: 'short',
                                        year: 'numeric'
                                    };

                                    function encryptValue(value) {
                                        const stringData = String(value);
                                        return CryptoJS.AES.encrypt(stringData, process.env.SECRET_KEY).toString();
                                    }

                                    const formattedStartDate = START_DATE.toLocaleDateString('en-GB', options);
                                    const formattedEndDate = END_DATE.toLocaleDateString('en-GB', options);
                                    var USER_ID = encryptValue(data.USER_ID)
                                    var PLAN_ID = encryptValue(data.PLAN_ID)
                                    var url=`/planreceipt?planid=${PLAN_ID}&userid=${USER_ID}`
                                    console.log("url123456",url)
                                    // var CONTENTSID = 'HX48b8448cf812f731ca45b5bd4927390b' //testing
                                    var CONTENTSID = 'HX2ee28e2fbad906a20c3361f17a0d5beb'
                                    var BODY = JSON.stringify({
                                        '1': result[0].PLAN_NAME,
                                        '2': formattedStartDate,
                                        '3': formattedEndDate,
                                        '4': result[0].DESCRIPTION,
                                        '5':url
                                    })
                                    console.log("BODY", BODY)
                                    mm.sendWASMS(result[0].MOBILE_NO, BODY, CONTENTSID, '', '', null, null, data.USER_ID, (error, resultswsms) => {
                                        if (error) {
                                            console.error("Error sending Message:", error);
                                        }
                                        else {
                                            console.log("Message sent successfully:", resultswsms);
                                        }
                                    })
                                    mm.sendDynamicEmail(9, insertRes.insertId, supportKey)
                                    if (data.IS_COUPON_APPLIED) {
                                        mm.executeQueryData(`UPDATE coupon_transactions SET IS_PAYMENT_DONE = 1 WHERE COUPON_ID=? AND MEMBER_ID =?`, [COUPON_ID, data.USER_ID], 'supportKey', async (updateErr) => {
                                            if (updateErr) {
                                                console.log("Failed to update coupon usage count:", updateErr);
                                            }
                                            // else {
                                            //     await userTicketBookingService.findOneAndUpdate({ _id: BOOKING_ID }, { COUPON_CODE: Details.CODE, DISCOUNT: parseFloat(Details.COUPON_DISCOUNT) })
                                            // }
                                        });
                                    }
                                    mm.commitConnection(connection);
                                    return res.status(200).json({
                                        code: 200,
                                        message: "Plan subscribed successfully."
                                    });
                                }
                            })


                        });
                    }
                });
            }
        });
    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        res.status(500).json({
            message: "Something went wrong."
        });
    }
};

exports.subscribePlan = (req, res) => {
    const errors = validationResult(req);
    const supportKey = req.headers['supportkey'];

    const data = reqData(req);
    const COUPON_ID = req.body.COUPON_ID;

    const txnData = reqTxnData(req);

    if (!errors.isEmpty()) {
        console.log(errors);
        return res.status(422).json({
            code: 422,
            message: errors.errors
        });
    }

    try {
        const connection = mm.openConnection();
        data.STATUS = 'A' // A- active plan

        mm.executeDML(`INSERT INTO ${userSubscriptions} SET ?`, data, supportKey, connection, (insertErr, insertRes) => {
            if (insertErr) {
                console.log(insertErr);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(insertErr)}`, applicationkey);
                mm.rollbackConnection(connection);
                return res.status(400).json({
                    code: 400,
                    message: "Failed to insert userSubscriptions..."
                });
            }
            else {
                mm.executeDML(`INSERT INTO user_plan_subscription_transactions SET ?`, txnData, supportKey, connection, (txnErr, txnRes) => {
                    if (txnErr) {
                        mm.rollbackConnection(connection);
                        console.log(txnErr);
                        return res.status(400).json({
                            code: 400,
                            message: "Failed to insert userSubscriptions..."
                        });
                    }
                    else {
                        mm.executeDML(`select * from  view_user_subscriptions where ID=?`, insertRes.insertId, supportKey, connection, async (txnErr, result) => {
                            if (txnErr) {
                                mm.rollbackConnection(connection);
                                console.log(txnErr);
                                return res.status(400).json({
                                    code: 400,
                                    message: "Failed to insert userSubscriptions..."
                                });
                            }
                            addMemberLogs(data.USER_ID, 'SUBSCRIBE_PLAN', `Subscribed to plan ${req.body.PLAN_NAME}`, 'Success', null, data.PLAN_ID);
                            const templatePath = path.join(__dirname, '../../utilities/templates/membershipPlan.html');
                            const template = fs.readFileSync(templatePath, 'utf8');

                            const date = new Date();
                            const formatted = date.toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
                            mm.executeDML(`update user_subscriptions SET PDF_URL=? WHERE ID=?`, [formatted, insertRes.insertId], supportKey, connection, (error, result123) => {
                                if (error) {
                                    console.log("error", error)
                                    mm.rollbackConnection(connection)
                                    return res.status(400).json({
                                        code: 400,
                                        message: "Failed to insert userSubscriptions..."
                                    });
                                }
                                else {
                                    const START_DATE = new Date(result[0].START_DATE);
                                    const END_DATE = new Date(result[0].END_DATE);
                                    const options = {
                                        weekday: 'short',
                                        day: '2-digit',
                                        month: 'short',
                                        year: 'numeric'
                                    };

                                    function encryptValue(value) {
                                        const stringData = String(value);
                                        return CryptoJS.AES.encrypt(stringData, process.env.SECRET_KEY).toString();
                                    }

                                    const formattedStartDate = START_DATE.toLocaleDateString('en-GB', options);
                                    const formattedEndDate = END_DATE.toLocaleDateString('en-GB', options);
                                    var USER_ID = encryptValue(data.USER_ID)
                                    var PLAN_ID = encryptValue(data.PLAN_ID)
                                    var url=`/planreceipt?planid=${PLAN_ID}&userid=${USER_ID}`
                                    console.log("url123456",url)
                                    // var CONTENTSID = 'HX48b8448cf812f731ca45b5bd4927390b' //testing
                                    var CONTENTSID = 'HX2ffd3cad860fff1aedbf9030a5effb14' //live
                                    var BODY = JSON.stringify({
                                        '1': result[0].PLAN_NAME,
                                        '2': formattedStartDate,
                                        '3': formattedEndDate,
                                        '4': result[0].PLAN_AMOUNT,
                                        '5': url
                                    })
                                    console.log("BODY", BODY)
                                    /*mm.sendWASMS(result[0].MOBILE_NO, BODY, CONTENTSID, '', '', null, null, data.USER_ID, (error, resultswsms) => {
                                        if (error) {
                                            console.error("Error sending Message:", error);
                                        }
                                        else {
                                            console.log("Message sent successfully:", resultswsms);
                                        }
                                    })*/
                                    //mm.sendDynamicEmail(9, insertRes.insertId, supportKey)
                                    if (data.IS_COUPON_APPLIED) {
                                        mm.executeQueryData(`UPDATE coupon_transactions SET IS_PAYMENT_DONE = 1 WHERE COUPON_ID=? AND MEMBER_ID =?`, [COUPON_ID, data.USER_ID], 'supportKey', async (updateErr) => {
                                            if (updateErr) {
                                                console.log("Failed to update coupon usage count:", updateErr);
                                            }
                                            // else {
                                            //     await userTicketBookingService.findOneAndUpdate({ _id: BOOKING_ID }, { COUPON_CODE: Details.CODE, DISCOUNT: parseFloat(Details.COUPON_DISCOUNT) })
                                            // }
                                        });
                                    }
                                    mm.commitConnection(connection);
                                    return res.status(200).json({
                                        code: 200,
                                        message: "Plan subscribed successfully."
                                    });
                                }
                            })


                        });
                    }
                });
            }
        });
    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        res.status(500).json({
            message: "Something went wrong."
        });
    }
};


exports.membershipCartMaster = async (req, res) => {
    let supportKey = req.headers['supportkey'];
    const systemDate = mm.getSystemDate();

    let MEMBER_ID = req.body.MEMBER_ID;
    let CART_AMOUNT = req.body.CART_AMOUNT;
    let CART_CREATE_DATETIME = req.body.CART_CREATE_DATETIME ? req.body.CART_CREATE_DATETIME : systemDate;
    let COUPON_CODE = req.body.COUPON_CODE;
    let COUPON_DISCOUNT = req.body.COUPON_DISCOUNT;

    try {
        let RAZ_ORDER_ID = null;
        if (CART_AMOUNT > 0) {
            const totalAmount = parseFloat(CART_AMOUNT);
            const amountInPaise = Math.round(totalAmount * 100);
            const key_id = process.env.RAZORPAY_KEY_ID;
            const key_secret = process.env.RAZORPAY_KEY_SECRET;

            if (!key_id || !key_secret) {
                return res.status(500).json({
                    code: 500,
                    message: "Razorpay keys not configured in environment."
                });
            }
            const razorpay = new Razorpay({ key_id, key_secret });
            const razorOrder = await razorpay.orders.create({
                amount: amountInPaise,
                currency: "INR",
                receipt: `rcpt_${Date.now()}`,
                payment_capture: 1
            });

            RAZ_ORDER_ID = razorOrder.id;
        } else {
            RAZ_ORDER_ID = "FREE_ORDER";
        }

        mm.executeQueryData('INSERT INTO membership_cart_master(MEMBER_ID,CART_AMOUNT,CART_CREATE_DATETIME,COUPON_CODE,COUPON_DISCOUNT,RAZ_ORDER_ID,STATUS,CLIENT_ID) VALUES(?,?,?,?,?,?,?,?)', [MEMBER_ID, CART_AMOUNT, CART_CREATE_DATETIME, COUPON_CODE, COUPON_DISCOUNT, RAZ_ORDER_ID, 'P', 1], supportKey, (error, insertResult) => {
            if (error) {
                console.log(error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                res.status(400).json({
                    "code": 400,
                    "message": "Failed to get userSubscriptions count.",
                });
            }
            else {
                res.send({
                    "code": 200,
                    "message": "Added to cart successfully",
                    "data": insertResult.insertId,
                    "RAZ_ORDER_ID": RAZ_ORDER_ID

                })
            }
        })


    } catch (error) {
        console.log(error);
        res.send({
            code: 500,
            message: "Something went wrong"
        })
    }
}



function membershipPayment(req) {
    var data = {
        MEMBER_ID: req.body.MEMBER_ID,
        CART_ID: req.body.CART_ID,
        PAYMENT_MODE: req.body.PAYMENT_MODE,
        TRANSACTION_DATE: req.body.TRANSACTION_DATE,
        TRANSACTION_ID: req.body.TRANSACTION_ID,
        TRANSACTION_STATUS: req.body.TRANSACTION_STATUS,
        TRANSACTION_AMOUNT: req.body.TRANSACTION_AMOUNT,
        PAYLOAD: req.body.PAYLOAD,
        RESPONSE_DATA: req.body.RESPONSE_DATA,
        RESPONSE_CODE: req.body.RESPONSE_CODE,
        MERCHENT_ID: req.body.MERCHENT_ID,
        RESPONSE_MESSAGE: req.body.RESPONSE_MESSAGE,
        RAZ_ORDER_ID: req.body.RAZ_ORDER_ID,
        CLIENT_ID: req.body.CLIENT_ID
    }
    return data;
}

exports.membershipPaymentTransactions = async (req, res) => {

    var data = membershipPayment(req);
    const errors = validationResult(req);
    var supportKey = req.headers['supportkey'];
    const systemDate = mm.getSystemDate();
    const TRANSACTION_ID = data.TRANSACTION_ID;
    const TRANSACTION_STATUS = data.TRANSACTION_STATUS;
    const RAZ_ORDER_ID = data.RAZ_ORDER_ID;
    const CART_ID = data.CART_ID;

    data.RESPONSE_DATA = JSON.stringify(data.RESPONSE_DATA);
    data.PAYLOAD = JSON.stringify(data.PAYLOAD);

    if (!errors.isEmpty()) {
        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            const connection = mm.openConnection()

            if (TRANSACTION_STATUS == 'Failed' || TRANSACTION_STATUS == 'Cancel') {

                let STATUS = '';
                if (TRANSACTION_STATUS === 'Failed') {
                    STATUS = 'F';
                } else if (TRANSACTION_STATUS === 'Cancel') {
                    STATUS = 'CL';
                }

                mm.executeDML('UPDATE membership_cart_master SET CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ?,STATUS=? WHERE RAZ_ORDER_ID = ? AND ID =?', [systemDate, TRANSACTION_ID, STATUS, RAZ_ORDER_ID ,CART_ID], supportKey, connection, (error, results) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        mm.rollbackConnection(connection);
                        res.send({
                            "code": 400,
                            "message": "Failed to update membershipCartMaster information..."
                        });
                    } else {
                        mm.executeDML('INSERT INTO ' + membershipPaymentTransaction + ' SET ?', data, supportKey, connection, (error, results1) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                mm.rollbackConnection(connection);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save membershipPaymentTransaction information..."
                                });
                            }
                            else {
                                mm.commitConnection(connection);
                                res.send({
                                    "code": 200,
                                    "message": "membershipPaymentTransaction information saved successfully...",
                                });
                            }
                        });
                    }
                });
            } else {
                mm.executeDML('UPDATE membership_cart_master SET CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ?,STATUS=? WHERE RAZ_ORDER_ID = ? AND ID =?', [systemDate, TRANSACTION_ID, 'S', RAZ_ORDER_ID,CART_ID],supportKey, connection, (error, results1) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        mm.rollbackConnection(connection);
                        res.send({
                            "code": 400,
                            "message": "Failed to update membershipCartMaster information..."
                        });
                    } else {
                        mm.executeDML('INSERT INTO ' + membershipPaymentTransaction + ' SET ?', data, supportKey, connection, (error, results) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                mm.rollbackConnection(connection);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save membershipPaymentTransaction information..."
                                });
                            }
                            else {
                                mm.commitConnection(connection);
                                res.send({
                                    "code": 200,
                                    "message": "membershipPaymentTransaction information saved successfully...",
                                });
                            }
                        });
                    }
                })

            }
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error)
            res.send({
                code: 500,
                message: "Something Went Wrong."
            })
        }
    }
}