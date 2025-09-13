const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const { connection } = require('mongoose');
const applicationkey = process.env.APPLICATION_KEY;

var couponMaster = "coupon_master";
var viewCouponMaster = "view_" + couponMaster;

function reqData(req) {

    var data = {
        CODE: req.body.CODE,
        NAME: req.body.NAME,
        DESCRIPTION: req.body.DESCRIPTION,
        COUPON_TYPE_ID: req.body.COUPON_TYPE_ID,
        DISCOUNT_VALUE: req.body.DISCOUNT_VALUE,
        MAX_DISCOUNT: req.body.MAX_DISCOUNT,
        MIN_ORDER_VALUE: req.body.MIN_ORDER_VALUE,
        CURRENT_USED_COUNT: req.body.CURRENT_USED_COUNT,
        COUPON_VALUE_TYPE: req.body.COUPON_VALUE_TYPE,
        MAX_USAGE_COUNT: req.body.MAX_USAGE_COUNT,
        START_DATE: req.body.START_DATE,
        END_DATE: req.body.END_DATE,
        STATUS: req.body.STATUS ? '1' : '0',
        CLIENT_ID: req.body.CLIENT_ID,
        EVENT_SPECIFIC: req.body.EVENT_SPECIFIC ? '1' : '0',
        VENUE_SPECIFIC: req.body.VENUE_SPECIFIC ? '1' : '0',
        CATEGORY_SPECIFIC: req.body.CATEGORY_SPECIFIC ? '1' : '0',
        CITY_SPECIFIC: req.body.CITY_SPECIFIC ? '1' : '0',
        SPECIFIC_COUPON: req.body.SPECIFIC_COUPON ? '1' : '0',
        PER_USER_TICKET_COUNT: req.body.PER_USER_TICKET_COUNT,
        MEMBERSHIP_SPECIFIC: req.body.MEMBERSHIP_SPECIFIC ? '1' : '0',
    }
    return data;
}

exports.validate = function () {
    return [
        body('CODE').optional(),
        body('NAME').optional(),
        body('DESCRIPTION').optional(),
        body('COUPON_TYPE_ID').isInt().optional(),
        body('DISCOUNT_VALUE').optional(),
        body('MAX_DISCOUNT').optional(),
        body('MIN_ORDER_VALUE').optional(),
        body('START_DATE').optional(),
        body('END_DATE').optional(),
        body('VENUE_SPECIFIC').exists(),
        body('CATEGORY_SPECIFIC').exists(),
        body('CITY_SPECIFIC').exists(),
        body('EVENT_SPECIFIC').exists(),
        body('ID').optional(),
    ]
}

exports.get = (req, res) => {

    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';

    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    console.log(pageIndex + " " + pageSize)
    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
        console.log(start + " " + end);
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
            mm.executeQuery('select count(*) as cnt from ' + viewCouponMaster + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get couponMasters count.",
                    });
                }
                else {
                    console.log(results1);
                    mm.executeQuery('select * from ' + viewCouponMaster + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get couponMaster information."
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

};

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
            data.CURRENT_USED_COUNT = 0;
            mm.executeQueryData('INSERT INTO ' + couponMaster + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to save couponMaster information..."
                    });
                }
                else {
                    console.log(results);
                    res.status(200).json({
                        "code": 200,
                        "message": "CouponMaster information saved successfully...",
                    });
                }
            });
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
};

exports.update = (req, res) => {
    const errors = validationResult(req);
    var data = reqData(req);
    console.log("data", data)
    var supportKey = req.headers['supportkey'];
    var criteria = {
        ID: req.body.ID,
    };
    var systemDate = mm.getSystemDate();
    var setData = "";
    var recordData = [];
    Object.keys(data).forEach(key => {
        if (data[key] !== undefined) {
            setData += `${key}= ? , `;
            recordData.push(data[key]);
        }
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
            mm.executeQueryData(`UPDATE ` + couponMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to update couponMaster information."
                    });
                }
                else {
                    console.log(results);
                    res.status(200).json({
                        "code": 200,
                        "message": "CouponMaster information updated successfully...",
                    });
                }
            });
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
};

///changes case sensitive
exports.getApplicableCoupons = (req, res) => {

    const pageIndex = req.body.pageIndex ? parseInt(req.body.pageIndex) : '';
    const pageSize = req.body.pageSize ? parseInt(req.body.pageSize) : '';
    const start = pageIndex && pageSize ? (pageIndex - 1) * pageSize : 0;
    const end = pageSize || 0;

    const sortKey = req.body.sortKey || 'ID';
    const sortValue = req.body.sortValue || 'DESC';

    const {
        EVENT_ID,
        VENUE_ID,
        VENUE_CITY_ID,
        CATEGORY_ID
    } = req.body;

    const supportKey = req.headers['supportkey'];

    let baseFilter = ` cm.STATUS = 1 AND cm.START_DATE <= NOW() AND cm.END_DATE >= NOW() `;

    const scopeConditions = [];

    if (EVENT_ID) {
        scopeConditions.push(`
            (cm.EVENT_SPECIFIC = 0 OR EXISTS (
                SELECT 1 FROM COUPON_SCOPE_MAPPING sm
                WHERE sm.COUPON_ID = cm.ID
                AND sm.ENTITY_TYPE = 'E'
                AND sm.ENTITY_ID = '${EVENT_ID}'
                AND sm.STATUS = 1
            ))
        `);
    }

    if (VENUE_ID) {
        scopeConditions.push(`
            (cm.VENUE_SPECIFIC = 0 OR EXISTS (
                SELECT 1 FROM COUPON_SCOPE_MAPPING sm
                WHERE sm.COUPON_ID = cm.ID
                AND sm.ENTITY_TYPE = 'V'
                AND sm.ENTITY_ID = '${VENUE_ID}'
                AND sm.STATUS = 1
            ))
        `);
    }

    if (VENUE_CITY_ID) {
        scopeConditions.push(`
            (cm.CITY_SPECIFIC = 0 OR EXISTS (
                SELECT 1 FROM COUPON_SCOPE_MAPPING sm
                WHERE sm.COUPON_ID = cm.ID
                AND sm.ENTITY_TYPE = 'C'
                AND sm.ENTITY_ID = '${VENUE_CITY_ID}'
                AND sm.STATUS = 1
            ))
        `);
    }

    if (CATEGORY_ID) {
        scopeConditions.push(`
            (cm.CATEGORY_SPECIFIC = 0 OR EXISTS (
                SELECT 1 FROM COUPON_SCOPE_MAPPING sm
                WHERE sm.COUPON_ID = cm.ID
                AND sm.ENTITY_TYPE = 'T'
                AND sm.ENTITY_ID = '${CATEGORY_ID}'
                AND sm.STATUS = 1
            ))
        `);
    }

    const fullFilter = `${baseFilter}${scopeConditions.length ? ' AND ' + scopeConditions.join(' AND ') : ''}`;

    const criteria = `
        WHERE ${fullFilter}
        ORDER BY cm.${sortKey} ${sortValue}
        ${pageSize ? `LIMIT ${start}, ${end}` : ''}
    `;

    const countCriteria = `WHERE ${fullFilter}`;

    try {
        mm.executeQuery(`SELECT COUNT(*) AS cnt FROM coupon_master cm ${countCriteria}`, supportKey, (error, results1) => {
            if (error) {
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                return res.send({ code: 400, message: "Failed to get coupon count." });
            }

            mm.executeQuery(`SELECT * FROM coupon_master cm ${criteria}`, supportKey, (error, results) => {
                if (error) {
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                    return res.send({ code: 400, message: "Failed to get applicable coupons." });
                }

                res.send({
                    code: 200,
                    message: "Success",
                    count: results1[0].cnt,
                    data: results
                });
            });
        });
    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        return res.send({ message: "Something went wrong." });
    }
};

// case sensitive
exports.applyCoupon = (req, res) => {

    const { COUPON_ID, ORDER_AMOUNT, MEMBER_ID, CART_ID, EVENT_ID, VENUE_ID, CATEGORY_ID, CITY_ID } = req.body;
    const supportKey = req.headers['supportkey'];

    if (!COUPON_ID || !ORDER_AMOUNT || !MEMBER_ID) {
        return res.send({
            code: 400,
            message: "COUPON_ID, order_amount, and MEMBER_ID are required."
        });
    }

    const couponQuery = ` SELECT * FROM coupon_master WHERE ID = ? AND STATUS = 1 AND START_DATE <= NOW() AND END_DATE >= NOW()`;

    mm.executeQuery(couponQuery, supportKey, [COUPON_ID], (err, coupons) => {
        if (err || coupons.length === 0) {
            return res.send({
                code: 404,
                message: "Invalid or expired coupon."
            });
        }

        const coupon = coupons[0];

        const scopeChecks = [];
        const scopeValues = [];

        if (coupon.EVENT_SPECIFIC) {
            scopeChecks.push("(ENTITY_TYPE = 'E' AND ENTITY_ID = ?)");
            scopeValues.push(EVENT_ID);
        }

        if (coupon.VENUE_SPECIFIC) {
            scopeChecks.push("(ENTITY_TYPE = 'V' AND ENTITY_ID = ?)");
            scopeValues.push(VENUE_ID);
        }

        if (coupon.CATEGORY_SPECIFIC) {
            scopeChecks.push("(ENTITY_TYPE = 'T' AND ENTITY_ID = ?)");
            scopeValues.push(CATEGORY_ID);
        }

        if (coupon.CITY_SPECIFIC) {
            scopeChecks.push("(ENTITY_TYPE = 'C' AND ENTITY_ID = ?)");
            scopeValues.push(CITY_ID);
        }

        const scopeQuery = `SELECT * FROM coupon_scope_mapping WHERE COUPON_ID = ? AND STATUS = 1 AND (${scopeChecks.join(" OR ")}) `;

        if (scopeChecks.length > 0) {
            mm.executeQuery(scopeQuery, supportKey, [COUPON_ID, ...scopeValues], (scopeErr, scopeResults) => {
                if (scopeErr || scopeResults.length === 0) {
                    return res.send({
                        code: 403,
                        message: "Coupon is not applicable for the provided event/venue/category/city."
                    });
                }

                proceedToDiscount();
            });
        } else {
            proceedToDiscount();
        }

        function proceedToDiscount() {
            const usageCheckQuery = `
                SELECT COUNT(*) AS usageCount
                FROM coupon_transactions
                WHERE COUPON_ID = ? AND MEMBER_ID = ?
            `;

            mm.executeQuery(usageCheckQuery, supportKey, [COUPON_ID, MEMBER_ID], (usageErr, usageResult) => {
                if (usageErr) {
                    return res.send({ code: 500, message: "Error checking previous usage." });
                }

                if (usageResult[0].usageCount > 0) {
                    return res.send({
                        code: 403,
                        message: "This coupon has already been used by this member."
                    });
                }

                const minOrderValue = parseFloat(coupon.MIN_ORDER_VALUE || 0);
                const maxDiscount = parseFloat(coupon.MAX_DISCOUNT || 0);
                const discountValue = parseFloat(coupon.DISCOUNT_VALUE || 0);
                const valueType = coupon.COUPON_VALUE_TYPE;

                if (ORDER_AMOUNT < minOrderValue) {
                    return res.send({
                        code: 400,
                        message: `Minimum order value must be ${minOrderValue} to apply this coupon.`
                    });
                }

                let discount = 0;
                if (valueType === 'P') {
                    discount = (ORDER_AMOUNT * discountValue) / 100;
                    if (maxDiscount && discount > maxDiscount) discount = maxDiscount;
                } else {
                    discount = discountValue;
                }

                const finalAmount = Math.max(0, order_amount - discount);

                const logQuery = `
                    INSERT INTO coupon_transactions
                    (COUPON_ID, MEMBER_ID, COUPON_AMOUT, DISCOUNT_AMOUNT, TOTAL_AMOUNT,
                     USED_DATETIME, COUPON_CODE, CART_ID, CREATED_MODIFIED_DATE, CLIENT_ID)
                    VALUES (?, ?, ?, ?, ?, NOW(), ?, ?, NOW(), ?)
                `;

                const logParams = [
                    COUPON_ID,
                    MEMBER_ID,
                    discount.toFixed(2),
                    discount.toFixed(2),
                    ORDER_AMOUNT,
                    coupon.CODE,
                    CART_ID || null,
                    coupon.CLIENT_ID
                ];

                mm.executeQuery(logQuery, supportKey, logParams, (logErr) => {
                    if (logErr) {
                        return res.send({ code: 500, message: "Failed to log coupon usage." });
                    }

                    const updateQuery = `
                        UPDATE coupon_master
                        SET CURRENT_USED_COUNT = CURRENT_USED_COUNT + 1
                        WHERE ID = ?
                    `;

                    mm.executeQuery(updateQuery, supportKey, [COUPON_ID], () => {
                        return res.send({
                            code: 200,
                            message: "Coupon applied successfully.",
                            discount_amount: parseFloat(discount.toFixed(2)),
                            final_payable_amount: parseFloat(finalAmount.toFixed(2)),
                            coupon_details: {
                                CODE: coupon.CODE,
                                DISCOUNT_VALUE: coupon.DISCOUNT_VALUE,
                                TYPE: coupon.COUPON_VALUE_TYPE,
                                MAX_DISCOUNT: coupon.MAX_DISCOUNT,
                                MIN_ORDER_VALUE: coupon.MIN_ORDER_VALUE
                            }
                        });
                    });
                });
            });
        }
    });
};

//changed case senc
exports.clearAppliedCouponWithoutCalculation = (req, res) => {
    const { COUPON_CODE, MEMBER_ID } = req.body;
    const supportKey = req.headers['supportkey'];

    if (!COUPON_CODE || !MEMBER_ID) {
        return res.status(400).json({
            code: 400,
            message: "COUPON_CODE and MEMBER_ID are required to clear applied coupon."
        });
    }

    mm.executeQueryData(`select * from coupon_master where CODE=?`, COUPON_CODE, supportKey, (deleteErr, getCode) => {
        if (deleteErr) {
            console.log("Error deleting coupon transaction:", deleteErr);
            return res.status(500).json({
                code: 500,
                message: "Failed to clear coupon transaction."
            });
        }
        const deleteQuery = `DELETE FROM coupon_transactions WHERE COUPON_ID = ? AND MEMBER_ID = ? `;

        const deleteParams = [getCode[0].ID, MEMBER_ID];
        mm.executeQueryData(deleteQuery, deleteParams, supportKey, (deleteErr, deleteResult) => {
            if (deleteErr) {
                console.log("Error deleting coupon transaction:", deleteErr);
                return res.status(500).json({
                    code: 500,
                    message: "Failed to clear coupon transaction."
                });
            }

            const updateQuery = `UPDATE coupon_master SET CURRENT_USED_COUNT = GREATEST(CURRENT_USED_COUNT - 1, 0) WHERE ID = ?`;

            mm.executeQueryData(updateQuery, [getCode[0].ID], supportKey, (updateErr, updateResult) => {
                if (updateErr) {
                    console.log("Error updating coupon usage count:", updateErr);
                    return res.status(500).json({
                        code: 500,
                        message: "Failed to update coupon usage count."
                    });
                }
                return res.status(200).json({
                    code: 200,
                    message: "Coupon cleared successfully."
                });
            });
        });
    });
};

exports.getMembershipWithCoupon = async (req, res) => {
    const { COUPON_CODE, MEMBER_ID, PLAN_PRICE = 0, CART_ID = null, CLIENT_ID = null, PLAN_ID } = req.body;
    const supportKey = req.headers['supportkey'];

    if (!COUPON_CODE && PLAN_ID) {
        return res.status(400).json({
            code: 400,
            message: "COUPON_CODE, PLAN_ID is required."
        });
    }

    const connection = await mm.openConnectionAwait();

    try {
        const couponQuery = `SELECT * FROM coupon_master WHERE BINARY CODE = ? AND MEMBERSHIP_SPECIFIC = 1 AND STATUS = 1 AND START_DATE <= CURRENT_DATE AND END_DATE >= CURRENT_DATE`;
        const coupons = await mm.executeDMLPromise(couponQuery, [COUPON_CODE], supportKey, connection);

        if (!coupons.length) {
            await mm.rollbackConnectionAwait(connection);
            return res.status(404).json({
                code: 404,
                message: "Invalid coupon code."
            });
        }

        const coupon = coupons[0];

        if (coupon.MAX_USAGE_COUNT !== null && coupon.CURRENT_USED_COUNT >= coupon.MAX_USAGE_COUNT) {
            await mm.rollbackConnectionAwait(connection);
            return res.status(403).json({
                code: 403,
                message: "Coupon usage limit exceeded."
            });
        }

        const mappingQuery = `SELECT ENTITY_ID, ENTITY_NAME FROM coupon_scope_mapping WHERE COUPON_ID = ? AND ENTITY_TYPE = 'M' AND ENTITY_ID=? AND STATUS = 1`;
        const mappings = await mm.executeDMLPromise(mappingQuery, [coupon.ID, PLAN_ID], supportKey, connection);

        if (mappings.length == 0) {
            await mm.rollbackConnectionAwait(connection);
            return res.status(405).json({
                code: 405,
                message: "Coupon is not valid for memberships."
            });
        }

         const globalUsageQuery = `SELECT count(*) AS total_used FROM coupon_transactions WHERE COUPON_CODE = ? AND (IS_PAYMENT_DONE = 0 or IS_PAYMENT_DONE = 1)`;
        const globalUsageRes = await mm.executeDMLPromise(globalUsageQuery, [coupon.CODE], supportKey, connection);
        const globalUsed = parseInt(globalUsageRes?.[0]?.total_used || "0", 10);
        const maxGlobal = parseInt(coupon.MAX_USAGE_COUNT || "0", 10);
        const currentRequestTickets = 1;

        if (maxGlobal && (globalUsed + currentRequestTickets > maxGlobal)) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 310,

                message: `This coupon has reached its global usage limit. Remaining allowed: ${maxGlobal - globalUsed}`
            });
        }

        const userUsageQuery = `SELECT count(*) AS user_used FROM coupon_transactions WHERE COUPON_CODE = ? AND MEMBER_ID = ? AND (IS_PAYMENT_DONE = 0 or IS_PAYMENT_DONE = 1)`;
        const userUsageRes = await mm.executeDMLPromise(userUsageQuery, [coupon.CODE, MEMBER_ID], supportKey, connection);
        const userUsed = parseInt(userUsageRes?.[0]?.user_used || "0", 10);
        const maxUser = parseInt(coupon.PER_USER_TICKET_COUNT || "0", 10);
        if (maxUser && (userUsed + currentRequestTickets > maxUser)) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 311,
                message: `You have reached the per-user limit for this coupon. Max allowed: ${maxUser}`
            });
        }

        const discountValue = parseFloat(coupon.DISCOUNT_VALUE || 0);
        const maxDiscount = parseFloat(coupon.MAX_DISCOUNT || 0);
        let discount = 0;

        if (coupon.COUPON_VALUE_TYPE === 'A') {
            discount = discountValue;
        } else if (coupon.COUPON_VALUE_TYPE === 'P') {
            discount = (PLAN_PRICE * discountValue) / 100;
        }

        if (maxDiscount && discount > maxDiscount) {
            discount = maxDiscount;
        }

        const finalAmount = Math.max(0, PLAN_PRICE - discount);
        const logParams = [
            coupon.ID, MEMBER_ID, PLAN_PRICE, discount, finalAmount, coupon.CODE, CART_ID || null, CLIENT_ID || 1
        ];

        const logQuery = `INSERT INTO coupon_transactions (COUPON_ID, MEMBER_ID, COUPON_AMOUT, DISCOUNT_AMOUNT, TOTAL_AMOUNT, USED_DATETIME, COUPON_CODE, CART_ID, CREATED_MODIFIED_DATE, CLIENT_ID, IS_PAYMENT_DONE) VALUES (?, ?, ?, ?, ?, NOW(), ?, ?, NOW(), ?, 0)`;
        await mm.executeDMLPromise(logQuery, logParams, supportKey, connection);

        const updateQuery = `UPDATE coupon_master SET CURRENT_USED_COUNT = CURRENT_USED_COUNT + 1 WHERE ID = ?`;
        await mm.executeDMLPromise(updateQuery, [coupon.ID], supportKey, connection);

        await mm.commitConnectionAwait(connection);

        return res.status(200).json({
            code: 200,
            message: "Valid membership coupon",
            data: {
                CODE: coupon.CODE,
                NAME: coupon.NAME,
                DESCRIPTION: coupon.DESCRIPTION,
                DISCOUNT: discount,
                FINAL_AMOUNT: finalAmount,
                COUPON_VALUE_TYPE: coupon.COUPON_VALUE_TYPE,
                MAX_DISCOUNT: coupon.MAX_DISCOUNT,
                START_DATE: coupon.START_DATE,
                END_DATE: coupon.END_DATE,
                COUPON_ID: coupon.ID
            }
        });

    } catch (error) {
        await mm.rollbackConnectionAwait(connection);
        console.error("❌ Error in getMembershipWithCoupon:", error);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    } finally {
        if (connection && typeof connection.end === 'function') {
            connection.end(err => {
                if (err) console.error('Error ending connection:', err);
            });
        }
    }
};

exports.clearMembershipCoupon = async (req, res) => {
    const { COUPON_CODE, MEMBER_ID, CART_ID = null } = req.body;
    const supportKey = req.headers['supportkey'];

    if (!COUPON_CODE || !MEMBER_ID) {
        return res.status(400).json({
            code: 400,
            message: "COUPON_CODE and MEMBER_ID are required."
        });
    }

    const connection = await mm.openConnectionAwait();

    try {

        const couponQuery = `SELECT ID FROM coupon_master WHERE BINARY CODE = ? AND MEMBERSHIP_SPECIFIC = 1 AND STATUS = 1`;
        const coupons = await mm.executeDMLPromise(couponQuery, [COUPON_CODE], supportKey, connection);

        if (coupons.length === 0) {
            await mm.commitConnectionAwait(connection);
            return res.status(404).json({
                status: 404,
                message: "Coupon Not Found."
            });
        }

        const couponId = coupons[0].ID;

        const txnQuery = `SELECT ID FROM coupon_transactions WHERE COUPON_ID = ? AND MEMBER_ID = ? AND CART_ID <=> ? AND IS_PAYMENT_DONE = 0 ORDER BY USED_DATETIME DESC LIMIT 1`;
        const transactions = await mm.executeDMLPromise(txnQuery, [couponId, MEMBER_ID, CART_ID], supportKey, connection);

        if (transactions.length === 0) {
            await mm.commitConnectionAwait(connection);
            return res.status(403).json({
                status: 403,
                message: "No reversible coupon transaction found."
            });
        }

        const txnId = transactions[0].ID;
        const deleteQuery = `DELETE FROM coupon_transactions WHERE ID = ?`;

        await mm.executeDMLPromise(deleteQuery, [txnId], supportKey, connection);

        const updateQuery = `UPDATE coupon_master SET CURRENT_USED_COUNT = GREATEST(0, CURRENT_USED_COUNT - 1) WHERE ID = ?`;

        await mm.executeDMLPromise(updateQuery, [couponId], supportKey, connection);

        await mm.commitConnectionAwait(connection);

        return res.status(200).json({
            code: 200,
            message: "Membership coupon removed successfully."
        });

    } catch (error) {
        await mm.rollbackConnectionAwait(connection);
        console.error("❌ Error in clearMembershipCoupon:", error);

        return res.status(error.status || 500).json({
            code: error.status || 500,
            message: error.message || "Something went wrong."
        });

    } finally {
        if (connection && typeof connection.end === 'function') {
            connection.end(err => {
                if (err) console.error('Error ending connection:', err);
            });
        }
    }
};

exports.clearAppliedCoupon1309 = async (req, res) => {
    const {
        TICKETS = [],
        VENUE_STATE_ID,
        COUPON_CODE,
        MEMBER_ID,
        CART_ID = null
    } = req.body;

    const supportKey = req.headers['supportkey'];
    const MH_STATE_ID = 1;

    const connection = await mm.openConnectionAwait();

    try {
        if (!COUPON_CODE || !MEMBER_ID) {
            await mm.commitConnectionAwait(connection);
            return res.status(400).json({
                code: 400,
                message: "COUPON_CODE and MEMBER_ID are required."
            });
        }

        let totalTickets = 0, totalPrice = 0, totalBookingFee = 0;
        for (const ticket of TICKETS) {
            const quantity = parseInt(ticket.QUANTITY || 0);
            const price = parseFloat(ticket.PRICE || 0);
            const fee = parseFloat(ticket.BOOKING_FEE || 0);
            totalTickets += quantity;
            totalPrice += price;

            if (ticket.BOOKING_FEE_TYPE === 'R') {
                totalBookingFee += fee * quantity;
            } else if (ticket.BOOKING_FEE_TYPE === 'P') {
                totalBookingFee += (price * fee / 100) * quantity;
            }
        }

        const isMH = VENUE_STATE_ID == MH_STATE_ID;
        let SGST = 0, CGST = 0, IGST = 0;
        let SGSTPrice = 0, CGSTPrice = 0, IGSTPrice = 0;

        if (isMH) {
            SGST = 0.09;
            CGST = 0.09;
            SGSTPrice = totalBookingFee * SGST;
            CGSTPrice = totalBookingFee * CGST;
        } else {
            IGST = 0.18;
            IGSTPrice = totalBookingFee * IGST;
        }

        const finalAmount = totalPrice + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice;

        const [couponRows] = await mm.executeDMLPromise(`SELECT ID FROM  coupon_master WHERE BINARY CODE = ?`, [COUPON_CODE], supportKey, connection);

        if (couponRows.length == 0) {
            await mm.commitConnectionAwait(connection);
            return res.status(404).json({
                code: 404,
                message: "Coupon not found."
            });
        }

        const couponId = couponRows.ID;

        const [transactionRow] = await mm.executeDMLPromise(`SELECT * FROM coupon_transactions WHERE COUPON_ID = ? AND MEMBER_ID = ? AND CART_ID <=> ? AND IS_PAYMENT_DONE = 0 ORDER BY USED_DATETIME DESC LIMIT 1`, [couponId, MEMBER_ID, CART_ID], supportKey, connection);

        if (!transactionRow) {
            await mm.commitConnectionAwait(connection); // still return success
            return res.status(200).json({
                code: 200,
                finalAmount: parseFloat(finalAmount.toFixed(2)),
                discount: 0,
                totalTickets,
                totalPrice: parseFloat(totalPrice.toFixed(2)),
                totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
                SGST: SGST * 100,
                CGST: CGST * 100,
                IGST: IGST * 100,
                SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
                CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
                IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
                totalTaxPrice: parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2)),
                coupon_details: null,
                message: "Coupon removed and payable recalculated without coupon."
            });
        }

        await mm.executeDMLPromise(`DELETE FROM coupon_transactions WHERE ID = ?`, [transactionRow.ID], supportKey, connection);

        await mm.executeDMLPromise(`UPDATE coupon_master SET CURRENT_USED_COUNT = GREATEST(0, CURRENT_USED_COUNT - ?) WHERE ID = ?`, [transactionRow.TICKET_COUNT || 1, couponId], supportKey, connection);

        await mm.commitConnectionAwait(connection);

        return res.status(200).json({
            code: 200,
            finalAmount: parseFloat(finalAmount.toFixed(2)),
            discount: 0,
            totalTickets,
            totalPrice: parseFloat(totalPrice.toFixed(2)),
            totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
            SGST: SGST * 100,
            CGST: CGST * 100,
            IGST: IGST * 100,
            SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
            CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
            IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
            totalTaxPrice: parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2)),
            coupon_details: null,
            message: "Coupon removed and payable recalculated without coupon."
        });

    } catch (error) {
        await mm.rollbackConnectionAwait(connection);
        console.error("❌ Error in clearAppliedCoupon:", error);
        return res.status(500).json({
            code: 500,
            message: error.message || "Something went wrong."
        });
    } finally {
        if (connection && typeof connection.end === 'function') {
            connection.end(err => {
                if (err) console.error('Error ending connection:', err);
            });
        }
    }
};

// modified --> for uncharted and charted --> 22-08-25 (I) 
exports.getPayableWithCoupon21 = async (req, res) => {
    let {
        TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, COUPON_CODE, MEMBER_ID,
        EVENT_ID, VENUE_ID, CATEGORY_ID, CITY_ID, CART_ID ,HOISTING_TYPE
    } = req.body;
const HOSTING_TYPE = HOISTING_TYPE;
    MEMBER_ID = parseInt(MEMBER_ID);
    const supportKey = req.headers['supportkey'];
    const MH_STATE_ID = 1;

    if (!Array.isArray(TICKETS) || TICKETS.length === 0 || !VENUE_STATE_ID || !EVENT_DETAIL_ID) {
        return res.send({
            code: 400,
            message: "TICKETS, VENUE_STATE_ID, and EVENT_DETAIL_ID are required."
        });
    }

    const connection = await mm.openConnectionAwait();

    try {
        if(HOSTING_TYPE == "U"){
        const coupons = await mm.executeDMLPromise(`SELECT * FROM coupon_master WHERE BINARY CODE = ? AND START_DATE <= CURRENT_DATE AND END_DATE >= CURRENT_DATE  AND MEMBERSHIP_SPECIFIC !=1 `, [COUPON_CODE], supportKey, connection);

        if (!coupons || coupons.length === 0) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 302,
                message: "Invalid or expired coupon code."
            });
        }

        const coupon = coupons[0];
        const couponId = coupon.ID;

        const scopeMappings = await mm.executeDMLPromise(`SELECT ENTITY_TYPE, ENTITY_ID FROM coupon_scope_mapping WHERE COUPON_ID = ? AND STATUS = 1`, [couponId], supportKey, connection);

        const mapped = {
            C: scopeMappings.filter(m => m.ENTITY_TYPE === 'C').map(m => String(m.ENTITY_ID)),
            V: scopeMappings.filter(m => m.ENTITY_TYPE === 'V').map(m => String(m.ENTITY_ID)),
            T: scopeMappings.filter(m => m.ENTITY_TYPE === 'T').map(m => String(m.ENTITY_ID)),
            E: scopeMappings.filter(m => m.ENTITY_TYPE === 'E').map(m => String(m.ENTITY_ID))
        };

        const ticketGSTData = await mm.executeDMLPromise(`SELECT BOOKING_FEE, BOOKING_FEE_TYPE, ID, EVENT_DETAILS_ID FROM event_ticket_booking WHERE ID = ?`, [EVENT_DETAIL_ID], supportKey, connection);

        const ticketRow = ticketGSTData[0];
        EVENT_ID = ticketRow.EVENT_DETAILS_ID?.toString();

        const mappingFlags = {
            city: coupon.CITY_SPECIFIC === 1,
            venue: coupon.VENUE_SPECIFIC === 1,
            category: coupon.CATEGORY_SPECIFIC === 1,
            event: coupon.EVENT_SPECIFIC === 1
        };

        let isValid = true;
        if (mappingFlags.city) isValid = mapped.C.includes(String(CITY_ID));
        if (mappingFlags.venue) isValid = isValid && mapped.V.includes(String(VENUE_ID));
        if (mappingFlags.category) isValid = isValid && mapped.T.includes(String(CATEGORY_ID));
        if (mappingFlags.event) isValid = isValid && mapped.E.includes(String(EVENT_ID));

        if (!isValid) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 302,
                message: "Invalid Coupon Code."
            });
        }

        const totalTickets = TICKETS.reduce((sum, t) => sum + parseInt(t.QUANTITY || 0), 0);
        let subTotal = 0;
        const perSectionTotals = [];

        TICKETS.forEach(t => {
            const quantity = parseInt(t.QUANTITY || 0);
            const price = parseFloat(t.PRICE || 0);
            const sectionTotal = price;
            subTotal += sectionTotal;

            perSectionTotals.push({
                TYPE: t.TYPE,
                quantity,
                originalPrice: price,
                sectionTotal,
                BOOKING_FEE_TYPE: t.BOOKING_FEE_TYPE,
                BOOKING_FEE: parseFloat(t.BOOKING_FEE || 0)
            });
        });

        let totalDiscount = 0;
        perSectionTotals.forEach(s => {
            const sectionDiscount = coupon.COUPON_VALUE_TYPE === 'P'
                ? (s.sectionTotal * parseFloat(coupon.DISCOUNT_VALUE || 0)) / 100
                : (parseFloat(coupon.DISCOUNT_VALUE || 0) / subTotal) * s.sectionTotal;

            s.discountShare = sectionDiscount;
            totalDiscount += sectionDiscount;
            s.discountedTotal = s.sectionTotal - sectionDiscount;
        });

        const maxDiscount = parseFloat(coupon.MAX_DISCOUNT || 0);
        const actualDiscount = maxDiscount && totalDiscount > maxDiscount ? maxDiscount : totalDiscount;

        if (actualDiscount < totalDiscount) {
            perSectionTotals.forEach(s => {
                s.discountShare = (s.discountShare / totalDiscount) * actualDiscount;
                s.discountedTotal = s.sectionTotal - s.discountShare;
            });
        }

        let totalBookingFee = 0;
        perSectionTotals.forEach(s => {
            s.bookingFee = 0;
            if (s.BOOKING_FEE_TYPE === 'R') {
                s.bookingFee = s.BOOKING_FEE * s.quantity;
            } else if (s.BOOKING_FEE_TYPE === 'P') {
                s.bookingFee = (s.discountedTotal * s.BOOKING_FEE) / 100;
            }
            totalBookingFee += s.bookingFee;
        });

        const totalPrice = perSectionTotals.reduce((sum, s) => sum + s.discountedTotal, 0);
        const isMaharashtra = VENUE_STATE_ID == MH_STATE_ID;
        let SGST = 0, CGST = 0, IGST = 0;
        let SGSTPrice = 0, CGSTPrice = 0, IGSTPrice = 0;

        perSectionTotals.forEach(s => {
            if (isMaharashtra) {
                SGST = 0.09;
                CGST = 0.09;
                SGSTPrice += s.bookingFee * SGST;
                CGSTPrice += s.bookingFee * CGST;
            } else {
                IGST = 0.18;
                IGSTPrice += s.bookingFee * IGST;
            }
        });

        let finalAmount = totalPrice + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice;
        finalAmount = parseFloat(finalAmount.toFixed(2));

        const globalUsageQuery = `SELECT COALESCE(SUM(TICKET_COUNT), 0) AS total_used FROM coupon_transactions WHERE COUPON_CODE = ? AND (IS_PAYMENT_DONE = 0 or IS_PAYMENT_DONE = 1)`;
        const globalUsageRes = await mm.executeDMLPromise(globalUsageQuery, [coupon.CODE], supportKey, connection);
        const globalUsed = parseInt(globalUsageRes?.[0]?.total_used || "0", 10);
        const maxGlobal = parseInt(coupon.MAX_USAGE_COUNT || "0", 10);
        const currentRequestTickets = parseInt(totalTickets || "0", 10);

        if (maxGlobal && (globalUsed + currentRequestTickets > maxGlobal)) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 310,
                message: `This coupon has reached its global usage limit. Remaining allowed: ${maxGlobal - globalUsed}`
            });
        }

        const userUsageQuery = `SELECT COALESCE(SUM(TICKET_COUNT), 0) AS user_used FROM coupon_transactions WHERE COUPON_CODE = ? AND MEMBER_ID = ? AND (IS_PAYMENT_DONE = 0 or IS_PAYMENT_DONE = 1)`;
        const userUsageRes = await mm.executeDMLPromise(userUsageQuery, [coupon.CODE, MEMBER_ID], supportKey, connection);
        const userUsed = parseInt(userUsageRes?.[0]?.user_used || "0", 10);
        const maxUser = parseInt(coupon.PER_USER_TICKET_COUNT || "0", 10);
        if (maxUser && (userUsed + currentRequestTickets > maxUser)) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 311,
                message: `You have reached the per-user limit for this coupon. Max allowed: ${maxUser}`
            });
        }

        const minOrder = parseFloat(coupon.MIN_ORDER_VALUE || 0);
        if (subTotal < minOrder) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 301,
                message: `Coupon requires minimum cart value of ₹${minOrder.toFixed(2)}`
            });
        }

        const logParams = [couponId, MEMBER_ID, actualDiscount.toFixed(2), actualDiscount.toFixed(2), (finalAmount + actualDiscount).toFixed(2), coupon.CODE, CART_ID || null, coupon.CLIENT_ID, totalTickets];
        const logQuery = `INSERT INTO coupon_transactions (COUPON_ID, MEMBER_ID, COUPON_AMOUT, DISCOUNT_AMOUNT, TOTAL_AMOUNT, USED_DATETIME, COUPON_CODE, CART_ID, CREATED_MODIFIED_DATE, CLIENT_ID, TICKET_COUNT, IS_PAYMENT_DONE) VALUES (?, ?, ?, ?, ?, NOW(), ?, ?, NOW(), ?, ?, 0)`;
        const logResult = await mm.executeDMLPromise(logQuery, logParams, supportKey, connection);

        await mm.executeDMLPromise(`UPDATE coupon_master SET CURRENT_USED_COUNT = CURRENT_USED_COUNT + ? WHERE ID = ?`, [totalTickets, couponId], supportKey, connection);

        await mm.commitConnectionAwait(connection);

        return res.send({
            code: 200,
            finalAmount,
            discount: parseFloat(actualDiscount.toFixed(2)),
            totalTickets,
            totalPrice: parseFloat((totalPrice + actualDiscount).toFixed(2)),
            totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
            SGST: SGST * 100,
            CGST: CGST * 100,
            IGST: IGST * 100,
            SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
            CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
            IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
            totalTaxPrice: parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2)),
            coupon_details: {
                CODE: coupon.CODE,
                DISCOUNT_VALUE: coupon.DISCOUNT_VALUE,
                TYPE: coupon.COUPON_VALUE_TYPE,
                MAX_DISCOUNT: coupon.MAX_DISCOUNT,
                MIN_ORDER_VALUE: coupon.MIN_ORDER_VALUE,
                TRANSACTION_ID: logResult.insertId,
                COUPON_DISCOUNT: actualDiscount.toFixed(2),
            },
            message: "Payable calculated successfully."
        });}else if(HOSTING_TYPE == "C") {
const TICKETS_CHARTED = req.body.TICKETS_CHARTED;
 const coupons = await mm.executeDMLPromise(`SELECT * FROM coupon_master WHERE BINARY CODE = ? AND START_DATE <= CURRENT_DATE AND END_DATE >= CURRENT_DATE  AND MEMBERSHIP_SPECIFIC !=1 `, [COUPON_CODE], supportKey, connection);

            if (!coupons || coupons.length === 0) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 302,
                    message: "Invalid or expired coupon code."
                });
            }

            const coupon = coupons[0];
            const couponId = coupon.ID;

            const scopeMappings = await mm.executeDMLPromise(`SELECT ENTITY_TYPE, ENTITY_ID FROM coupon_scope_mapping WHERE COUPON_ID = ? AND STATUS = 1`, [couponId], supportKey, connection);

            const mapped = {
                C: scopeMappings.filter(m => m.ENTITY_TYPE === 'C').map(m => String(m.ENTITY_ID)),
                V: scopeMappings.filter(m => m.ENTITY_TYPE === 'V').map(m => String(m.ENTITY_ID)),
                T: scopeMappings.filter(m => m.ENTITY_TYPE === 'T').map(m => String(m.ENTITY_ID)),
                E: scopeMappings.filter(m => m.ENTITY_TYPE === 'E').map(m => String(m.ENTITY_ID))
            };

            const ticketGSTData = await mm.executeDMLPromise(`SELECT ID, EVENT_DETAILS_ID FROM event_ticket_booking WHERE ID = ?`, [EVENT_DETAIL_ID], supportKey, connection);

            const ticketRow = ticketGSTData[0];
            EVENT_ID = ticketRow.EVENT_DETAILS_ID?.toString();

            const mappingFlags = {
                city: coupon.CITY_SPECIFIC === 1,
                venue: coupon.VENUE_SPECIFIC === 1,
                category: coupon.CATEGORY_SPECIFIC === 1,
                event: coupon.EVENT_SPECIFIC === 1
            };

            let isValid = true;
            if (mappingFlags.city) isValid = mapped.C.includes(String(CITY_ID));
            if (mappingFlags.venue) isValid = isValid && mapped.V.includes(String(VENUE_ID));
            if (mappingFlags.category) isValid = isValid && mapped.T.includes(String(CATEGORY_ID));
            if (mappingFlags.event) isValid = isValid && mapped.E.includes(String(EVENT_ID));

            if (!isValid) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 302,
                    message: "Invalid Coupon Code."
                });
            }

            // For charted, process seats from TICKETS_CHARTED with their individual booking fees
            const totalTickets = TICKETS.reduce((sum, t) => sum + parseInt(t.QUANTITY || 0), 0);
            let subTotal = 0;
            const perSeatTotals = [];

            // Extract all seats with their prices and booking fees from TICKETS_CHARTED
            TICKETS_CHARTED.forEach(ticketType => {
                const bookingFeeType = ticketType.BOOKING_FEE_TYPE;
                const bookingFeeValue = parseFloat(ticketType.BOOKING_FEE || 0);
                
                ticketType.SEAT_NUMBERS.forEach(seat => {
                    const price = parseFloat(seat.price || 0);
                    subTotal += price;

                    perSeatTotals.push({
                        TYPE: ticketType.TYPE,
                        SEAT_NUMBER: seat.seat,
                        originalPrice: price,
                        BOOKING_FEE_TYPE: seat.booking_fee_type,
                        BOOKING_FEE: seat.booking_fee
                    });
                });
            });

            let totalDiscount = 0;
            perSeatTotals.forEach(s => {
                const seatDiscount = coupon.COUPON_VALUE_TYPE === 'P'
                    ? (s.originalPrice * parseFloat(coupon.DISCOUNT_VALUE || 0)) / 100
                    : parseFloat(coupon.DISCOUNT_VALUE || 0) / totalTickets;

                s.discountShare = seatDiscount;
                totalDiscount += seatDiscount;
                s.discountedPrice = s.originalPrice - seatDiscount;
            });

            const maxDiscount = parseFloat(coupon.MAX_DISCOUNT || 0);
            const actualDiscount = maxDiscount && totalDiscount > maxDiscount ? maxDiscount : totalDiscount;

            if (actualDiscount < totalDiscount) {
                perSeatTotals.forEach(s => {
                    s.discountShare = (s.discountShare / totalDiscount) * actualDiscount;
                    s.discountedPrice = s.originalPrice - s.discountShare;
                });
            }

            let totalBookingFee = 0;
            perSeatTotals.forEach(s => {
                s.bookingFee = 0;
                if (s.BOOKING_FEE_TYPE === 'R') {
                    s.bookingFee = s.BOOKING_FEE;
                } else if (s.BOOKING_FEE_TYPE === 'P') {
                    s.bookingFee = (s.discountedPrice * s.BOOKING_FEE) / 100;
                }
                totalBookingFee += s.bookingFee;
            });

            const totalPrice = perSeatTotals.reduce((sum, s) => sum + s.discountedPrice, 0);
            const isMaharashtra = VENUE_STATE_ID == MH_STATE_ID;
            let SGST = 0, CGST = 0, IGST = 0;
            let SGSTPrice = 0, CGSTPrice = 0, IGSTPrice = 0;

            perSeatTotals.forEach(s => {
                if (isMaharashtra) {
                    SGST = 0.09;
                    CGST = 0.09;
                    SGSTPrice += s.bookingFee * SGST;
                    CGSTPrice += s.bookingFee * CGST;
                } else {
                    IGST = 0.18;
                    IGSTPrice += s.bookingFee * IGST;
                }
            });

            let finalAmount = totalPrice + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice;
            console.log("finalAmount....................................",finalAmount);
            finalAmount = parseFloat(finalAmount.toFixed(2));

            const globalUsageQuery = `SELECT COALESCE(SUM(TICKET_COUNT), 0) AS total_used FROM coupon_transactions WHERE COUPON_CODE = ? AND (IS_PAYMENT_DONE = 0 or IS_PAYMENT_DONE = 1)`;
            const globalUsageRes = await mm.executeDMLPromise(globalUsageQuery, [coupon.CODE], supportKey, connection);
            const globalUsed = parseInt(globalUsageRes?.[0]?.total_used || "0", 10);
            const maxGlobal = parseInt(coupon.MAX_USAGE_COUNT || "0", 10);
            const currentRequestTickets = parseInt(totalTickets || "0", 10);

            if (maxGlobal && (globalUsed + currentRequestTickets > maxGlobal)) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 310,
                    message: `This coupon has reached its global usage limit. Remaining allowed: ${maxGlobal - globalUsed}`
                });
            }

            const userUsageQuery = `SELECT COALESCE(SUM(TICKET_COUNT), 0) AS user_used FROM coupon_transactions WHERE COUPON_CODE = ? AND MEMBER_ID = ? AND (IS_PAYMENT_DONE = 0 or IS_PAYMENT_DONE = 1)`;
            const userUsageRes = await mm.executeDMLPromise(userUsageQuery, [coupon.CODE, MEMBER_ID], supportKey, connection);
            const userUsed = parseInt(userUsageRes?.[0]?.user_used || "0", 10);
            const maxUser = parseInt(coupon.PER_USER_TICKET_COUNT || "0", 10);
            if (maxUser && (userUsed + currentRequestTickets > maxUser)) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 311,
                    message: `You have reached the per-user limit for this coupon. Max allowed: ${maxUser}`
                });
            }

            const minOrder = parseFloat(coupon.MIN_ORDER_VALUE || 0);
            if (subTotal < minOrder) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 301,
                    message: `Coupon requires minimum cart value of ₹${minOrder.toFixed(2)}`
                });
            }

            const logParams = [couponId, MEMBER_ID, actualDiscount.toFixed(2), actualDiscount.toFixed(2), (finalAmount + actualDiscount).toFixed(2), coupon.CODE, CART_ID || null, coupon.CLIENT_ID, totalTickets];
            const logQuery = `INSERT INTO coupon_transactions (COUPON_ID, MEMBER_ID, COUPON_AMOUT, DISCOUNT_AMOUNT, TOTAL_AMOUNT, USED_DATETIME, COUPON_CODE, CART_ID, CREATED_MODIFIED_DATE, CLIENT_ID, TICKET_COUNT, IS_PAYMENT_DONE) VALUES (?, ?, ?, ?, ?, NOW(), ?, ?, NOW(), ?, ?, 0)`;
            const logResult = await mm.executeDMLPromise(logQuery, logParams, supportKey, connection);

            await mm.executeDMLPromise(`UPDATE coupon_master SET CURRENT_USED_COUNT = CURRENT_USED_COUNT + ? WHERE ID = ?`, [totalTickets, couponId], supportKey, connection);

            await mm.commitConnectionAwait(connection);

            return res.send({
                code: 200,
                finalAmount,
                discount: parseFloat(actualDiscount.toFixed(2)),
                totalTickets,
                totalPrice: parseFloat((totalPrice + actualDiscount).toFixed(2)),
                totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
                SGST: SGST * 100,
                CGST: CGST * 100,
                IGST: IGST * 100,
                SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
                CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
                IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
                totalTaxPrice: parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2)),
                coupon_details: {
                    CODE: coupon.CODE,
                    DISCOUNT_VALUE: coupon.DISCOUNT_VALUE,
                    TYPE: coupon.COUPON_VALUE_TYPE,
                    MAX_DISCOUNT: coupon.MAX_DISCOUNT,
                    MIN_ORDER_VALUE: coupon.MIN_ORDER_VALUE,
                    TRANSACTION_ID: logResult.insertId,
                    COUPON_DISCOUNT: actualDiscount.toFixed(2),
                },
                perSeatDetails: perSeatTotals.map(seat => ({
                    seatNumber: seat.SEAT_NUMBER,
                    type: seat.TYPE,
                    originalPrice: seat.originalPrice,
                    discount: parseFloat(seat.discountShare.toFixed(2)),
                    discountedPrice: parseFloat(seat.discountedPrice.toFixed(2)),
                    bookingFee: parseFloat(seat.bookingFee.toFixed(2)),
                    bookingFeeType: seat.BOOKING_FEE_TYPE,
                    bookingFeeValue: seat.BOOKING_FEE
                })),
                message: "Payable calculated successfully for charted seats."
            });
        }

    } catch (error) {
        console.error("❌ Unexpected error in getPayableWithCoupon:", error);
        await mm.rollbackConnectionAwait(connection);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    } finally {
        if (connection && typeof connection.end === 'function') {
            connection.end(err => {
                if (err) console.error('Error ending connection:', err);
            });
        }
    }
};



exports.getPayableWithCoupon1309 = async (req, res) => {
    let {
        TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, COUPON_CODE, MEMBER_ID,
        EVENT_ID, VENUE_ID, CATEGORY_ID, CITY_ID, CART_ID ,HOISTING_TYPE ,NO_OF_SEATS, SESSION_ID ,TEMP_UNIQUE_ID
    } = req.body;
const HOSTING_TYPE = HOISTING_TYPE;
    MEMBER_ID = parseInt(MEMBER_ID);
    const supportKey = req.headers['supportkey'];
    const MH_STATE_ID = 1;

    if (!Array.isArray(TICKETS) || TICKETS.length === 0 || !VENUE_STATE_ID || !EVENT_DETAIL_ID) {
        return res.send({
            code: 400,
            message: "TICKETS, VENUE_STATE_ID, and EVENT_DETAIL_ID are required."
        });
    }

    const connection = await mm.openConnectionAwait();

    try {
        if(HOSTING_TYPE == "U"){
        const coupons = await mm.executeDMLPromise(`SELECT * FROM coupon_master WHERE BINARY CODE = ? AND START_DATE <= CURRENT_DATE AND END_DATE >= CURRENT_DATE  AND MEMBERSHIP_SPECIFIC !=1 `, [COUPON_CODE], supportKey, connection);

        if (!coupons || coupons.length === 0) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 302,
                message: "Invalid or expired coupon code."
            });
        }

        const coupon = coupons[0];
        const couponId = coupon.ID;

        const scopeMappings = await mm.executeDMLPromise(`SELECT ENTITY_TYPE, ENTITY_ID FROM coupon_scope_mapping WHERE COUPON_ID = ? AND STATUS = 1`, [couponId], supportKey, connection);

        const mapped = {
            C: scopeMappings.filter(m => m.ENTITY_TYPE === 'C').map(m => String(m.ENTITY_ID)),
            V: scopeMappings.filter(m => m.ENTITY_TYPE === 'V').map(m => String(m.ENTITY_ID)),
            T: scopeMappings.filter(m => m.ENTITY_TYPE === 'T').map(m => String(m.ENTITY_ID)),
            E: scopeMappings.filter(m => m.ENTITY_TYPE === 'E').map(m => String(m.ENTITY_ID))
        };

        const ticketGSTData = await mm.executeDMLPromise(`SELECT BOOKING_FEE, BOOKING_FEE_TYPE, ID, EVENT_DETAILS_ID FROM event_ticket_booking WHERE ID = ?`, [EVENT_DETAIL_ID], supportKey, connection);

        const ticketRow = ticketGSTData[0];
        EVENT_ID = ticketRow.EVENT_DETAILS_ID?.toString();

        const mappingFlags = {
            city: coupon.CITY_SPECIFIC === 1,
            venue: coupon.VENUE_SPECIFIC === 1,
            category: coupon.CATEGORY_SPECIFIC === 1,
            event: coupon.EVENT_SPECIFIC === 1
        };

        let isValid = true;
        if (mappingFlags.city) isValid = mapped.C.includes(String(CITY_ID));
        if (mappingFlags.venue) isValid = isValid && mapped.V.includes(String(VENUE_ID));
        if (mappingFlags.category) isValid = isValid && mapped.T.includes(String(CATEGORY_ID));
        if (mappingFlags.event) isValid = isValid && mapped.E.includes(String(EVENT_ID));

        if (!isValid) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 302,
                message: "Invalid Coupon Code."
            });
        }

        const totalTickets = TICKETS.reduce((sum, t) => sum + parseInt(t.QUANTITY || 0), 0);
        let subTotal = 0;
        const perSectionTotals = [];

        TICKETS.forEach(t => {
            const quantity = parseInt(t.QUANTITY || 0);
            const price = parseFloat(t.PRICE || 0);
            const sectionTotal = price;
            subTotal += sectionTotal;

            perSectionTotals.push({
                TYPE: t.TYPE,
                quantity,
                originalPrice: price,
                sectionTotal,
                BOOKING_FEE_TYPE: t.BOOKING_FEE_TYPE,
                BOOKING_FEE: parseFloat(t.BOOKING_FEE || 0)
            });
        });

        let totalDiscount = 0;
        perSectionTotals.forEach(s => {
            const sectionDiscount = coupon.COUPON_VALUE_TYPE === 'P'
                ? (s.sectionTotal * parseFloat(coupon.DISCOUNT_VALUE || 0)) / 100
                : (parseFloat(coupon.DISCOUNT_VALUE || 0) / subTotal) * s.sectionTotal;

            s.discountShare = sectionDiscount;
            totalDiscount += sectionDiscount;
            s.discountedTotal = s.sectionTotal - sectionDiscount;
        });

        const maxDiscount = parseFloat(coupon.MAX_DISCOUNT || 0);
        const actualDiscount = maxDiscount && totalDiscount > maxDiscount ? maxDiscount : totalDiscount;

        if (actualDiscount < totalDiscount) {
            perSectionTotals.forEach(s => {
                s.discountShare = (s.discountShare / totalDiscount) * actualDiscount;
                s.discountedTotal = s.sectionTotal - s.discountShare;
            });
        }

        let totalBookingFee = 0;
        perSectionTotals.forEach(s => {
            s.bookingFee = 0;
            if (s.BOOKING_FEE_TYPE === 'R') {
                s.bookingFee = s.BOOKING_FEE * s.quantity;
            } else if (s.BOOKING_FEE_TYPE === 'P') {
                s.bookingFee = (s.discountedTotal * s.BOOKING_FEE) / 100;
            }
            totalBookingFee += s.bookingFee;
        });

        const totalPrice = perSectionTotals.reduce((sum, s) => sum + s.discountedTotal, 0);
        const isMaharashtra = VENUE_STATE_ID == MH_STATE_ID;
        let SGST = 0, CGST = 0, IGST = 0;
        let SGSTPrice = 0, CGSTPrice = 0, IGSTPrice = 0;

        perSectionTotals.forEach(s => {
            if (isMaharashtra) {
                SGST = 0.09;
                CGST = 0.09;
                SGSTPrice += s.bookingFee * SGST;
                CGSTPrice += s.bookingFee * CGST;
            } else {
                IGST = 0.18;
                IGSTPrice += s.bookingFee * IGST;
            }
        });

        let finalAmount = totalPrice + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice;
        finalAmount = parseFloat(finalAmount.toFixed(2));

        const globalUsageQuery = `SELECT COALESCE(SUM(TICKET_COUNT), 0) AS total_used FROM coupon_transactions WHERE COUPON_CODE = ? AND (IS_PAYMENT_DONE = 0 or IS_PAYMENT_DONE = 1)`;
        const globalUsageRes = await mm.executeDMLPromise(globalUsageQuery, [coupon.CODE], supportKey, connection);
        const globalUsed = parseInt(globalUsageRes?.[0]?.total_used || "0", 10);
        const maxGlobal = parseInt(coupon.MAX_USAGE_COUNT || "0", 10);
        const currentRequestTickets = parseInt(totalTickets || "0", 10);

        if (maxGlobal && (globalUsed + currentRequestTickets > maxGlobal)) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 310,
                message: `This coupon has reached its global usage limit. Remaining allowed: ${maxGlobal - globalUsed}`
            });
        }

        const userUsageQuery = `SELECT COALESCE(SUM(TICKET_COUNT), 0) AS user_used FROM coupon_transactions WHERE COUPON_CODE = ? AND MEMBER_ID = ? AND (IS_PAYMENT_DONE = 0 or IS_PAYMENT_DONE = 1)`;
        const userUsageRes = await mm.executeDMLPromise(userUsageQuery, [coupon.CODE, MEMBER_ID], supportKey, connection);
        const userUsed = parseInt(userUsageRes?.[0]?.user_used || "0", 10);
        const maxUser = parseInt(coupon.PER_USER_TICKET_COUNT || "0", 10);
        if (maxUser && (userUsed + currentRequestTickets > maxUser)) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 311,
                message: `You have reached the per-user limit for this coupon. Max allowed: ${maxUser}`
            });
        }

        const minOrder = parseFloat(coupon.MIN_ORDER_VALUE || 0);
        if (subTotal < minOrder) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 301,
                message: `Coupon requires minimum cart value of ₹${minOrder.toFixed(2)}`
            });
        }

        const logParams = [couponId, MEMBER_ID, actualDiscount.toFixed(2), actualDiscount.toFixed(2), (finalAmount + actualDiscount).toFixed(2), coupon.CODE, CART_ID || null, coupon.CLIENT_ID, totalTickets];
        const logQuery = `INSERT INTO coupon_transactions (COUPON_ID, MEMBER_ID, COUPON_AMOUT, DISCOUNT_AMOUNT, TOTAL_AMOUNT, USED_DATETIME, COUPON_CODE, CART_ID, CREATED_MODIFIED_DATE, CLIENT_ID, TICKET_COUNT, IS_PAYMENT_DONE) VALUES (?, ?, ?, ?, ?, NOW(), ?, ?, NOW(), ?, ?, 0)`;
        const logResult = await mm.executeDMLPromise(logQuery, logParams, supportKey, connection);

        await mm.executeDMLPromise(`UPDATE coupon_master SET CURRENT_USED_COUNT = CURRENT_USED_COUNT + ? WHERE ID = ?`, [totalTickets, couponId], supportKey, connection);
         let CART_MASTER_INFO ={
                    NO_OF_SEATS : NO_OF_SEATS,
                    CART_AMOUNT : finalAmount
                }
         await mm.executeDMLN(`UPDATE temprory_hold_seats SET CART_MASTER_INFO = ? WHERE TEMP_UNIQUE_ID = ? AND SESSION_ID = ?`, [JSON.stringify(CART_MASTER_INFO),TEMP_UNIQUE_ID,SESSION_ID],supportKey, connection);
        
        await mm.commitConnectionAwait(connection);

        return res.send({
            code: 200,
            finalAmount,
            discount: parseFloat(actualDiscount.toFixed(2)),
            totalTickets,
            totalPrice: parseFloat((totalPrice + actualDiscount).toFixed(2)),
            totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
            SGST: SGST * 100,
            CGST: CGST * 100,
            IGST: IGST * 100,
            SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
            CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
            IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
            totalTaxPrice: parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2)),
            coupon_details: {
                CODE: coupon.CODE,
                DISCOUNT_VALUE: coupon.DISCOUNT_VALUE,
                TYPE: coupon.COUPON_VALUE_TYPE,
                MAX_DISCOUNT: coupon.MAX_DISCOUNT,
                MIN_ORDER_VALUE: coupon.MIN_ORDER_VALUE,
                TRANSACTION_ID: logResult.insertId,
                COUPON_DISCOUNT: actualDiscount.toFixed(2),
            },
            message: "Payable calculated successfully."
        });}else if(HOSTING_TYPE == "C") {
const TICKETS_CHARTED = req.body.TICKETS_CHARTED;
 const coupons = await mm.executeDMLPromise(`SELECT * FROM coupon_master WHERE BINARY CODE = ? AND START_DATE <= CURRENT_DATE AND END_DATE >= CURRENT_DATE  AND MEMBERSHIP_SPECIFIC !=1 `, [COUPON_CODE], supportKey, connection);

            if (!coupons || coupons.length === 0) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 302,
                    message: "Invalid or expired coupon code."
                });
            }

            const coupon = coupons[0];
            const couponId = coupon.ID;

            const scopeMappings = await mm.executeDMLPromise(`SELECT ENTITY_TYPE, ENTITY_ID FROM coupon_scope_mapping WHERE COUPON_ID = ? AND STATUS = 1`, [couponId], supportKey, connection);

            const mapped = {
                C: scopeMappings.filter(m => m.ENTITY_TYPE === 'C').map(m => String(m.ENTITY_ID)),
                V: scopeMappings.filter(m => m.ENTITY_TYPE === 'V').map(m => String(m.ENTITY_ID)),
                T: scopeMappings.filter(m => m.ENTITY_TYPE === 'T').map(m => String(m.ENTITY_ID)),
                E: scopeMappings.filter(m => m.ENTITY_TYPE === 'E').map(m => String(m.ENTITY_ID))
            };

            const ticketGSTData = await mm.executeDMLPromise(`SELECT ID, EVENT_DETAILS_ID FROM event_ticket_booking WHERE ID = ?`, [EVENT_DETAIL_ID], supportKey, connection);

            const ticketRow = ticketGSTData[0];
            EVENT_ID = ticketRow.EVENT_DETAILS_ID?.toString();

            const mappingFlags = {
                city: coupon.CITY_SPECIFIC === 1,
                venue: coupon.VENUE_SPECIFIC === 1,
                category: coupon.CATEGORY_SPECIFIC === 1,
                event: coupon.EVENT_SPECIFIC === 1
            };

            let isValid = true;
            if (mappingFlags.city) isValid = mapped.C.includes(String(CITY_ID));
            if (mappingFlags.venue) isValid = isValid && mapped.V.includes(String(VENUE_ID));
            if (mappingFlags.category) isValid = isValid && mapped.T.includes(String(CATEGORY_ID));
            if (mappingFlags.event) isValid = isValid && mapped.E.includes(String(EVENT_ID));

            if (!isValid) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 302,
                    message: "Invalid Coupon Code."
                });
            }

            // For charted, process seats from TICKETS_CHARTED with their individual booking fees
            const totalTickets = TICKETS.reduce((sum, t) => sum + parseInt(t.QUANTITY || 0), 0);
            let subTotal = 0;
            const perSeatTotals = [];

            // Extract all seats with their prices and booking fees from TICKETS_CHARTED
            TICKETS_CHARTED.forEach(ticketType => {
                const bookingFeeType = ticketType.BOOKING_FEE_TYPE;
                const bookingFeeValue = parseFloat(ticketType.BOOKING_FEE || 0);
                
                ticketType.SEAT_NUMBERS.forEach(seat => {
                    const price = parseFloat(seat.price || 0);
                    subTotal += price;

                    perSeatTotals.push({
                        TYPE: ticketType.TYPE,
                        SEAT_NUMBER: seat.seat,
                        originalPrice: price,
                        BOOKING_FEE_TYPE: seat.booking_fee_type,
                        BOOKING_FEE: seat.booking_fee
                    });
                });
            });

            let totalDiscount = 0;
            perSeatTotals.forEach(s => {
                const seatDiscount = coupon.COUPON_VALUE_TYPE === 'P'
                    ? (s.originalPrice * parseFloat(coupon.DISCOUNT_VALUE || 0)) / 100
                    : parseFloat(coupon.DISCOUNT_VALUE || 0) / totalTickets;

                s.discountShare = seatDiscount;
                totalDiscount += seatDiscount;
                s.discountedPrice = s.originalPrice - seatDiscount;
            });

            const maxDiscount = parseFloat(coupon.MAX_DISCOUNT || 0);
            const actualDiscount = maxDiscount && totalDiscount > maxDiscount ? maxDiscount : totalDiscount;

            if (actualDiscount < totalDiscount) {
                perSeatTotals.forEach(s => {
                    s.discountShare = (s.discountShare / totalDiscount) * actualDiscount;
                    s.discountedPrice = s.originalPrice - s.discountShare;
                });
            }

            let totalBookingFee = 0;
            perSeatTotals.forEach(s => {
                s.bookingFee = 0;
                if (s.BOOKING_FEE_TYPE === 'R') {
                    s.bookingFee = s.BOOKING_FEE;
                } else if (s.BOOKING_FEE_TYPE === 'P') {
                    s.bookingFee = (s.discountedPrice * s.BOOKING_FEE) / 100;
                }
                totalBookingFee += s.bookingFee;
            });

            const totalPrice = perSeatTotals.reduce((sum, s) => sum + s.discountedPrice, 0);
            const isMaharashtra = VENUE_STATE_ID == MH_STATE_ID;
            let SGST = 0, CGST = 0, IGST = 0;
            let SGSTPrice = 0, CGSTPrice = 0, IGSTPrice = 0;

            perSeatTotals.forEach(s => {
                if (isMaharashtra) {
                    SGST = 0.09;
                    CGST = 0.09;
                    SGSTPrice += s.bookingFee * SGST;
                    CGSTPrice += s.bookingFee * CGST;
                } else {
                    IGST = 0.18;
                    IGSTPrice += s.bookingFee * IGST;
                }
            });

            let finalAmount = totalPrice + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice;
            console.log("finalAmount....................................",finalAmount);
            finalAmount = parseFloat(finalAmount.toFixed(2));

            const globalUsageQuery = `SELECT COALESCE(SUM(TICKET_COUNT), 0) AS total_used FROM coupon_transactions WHERE COUPON_CODE = ? AND (IS_PAYMENT_DONE = 0 or IS_PAYMENT_DONE = 1)`;
            const globalUsageRes = await mm.executeDMLPromise(globalUsageQuery, [coupon.CODE], supportKey, connection);
            const globalUsed = parseInt(globalUsageRes?.[0]?.total_used || "0", 10);
            const maxGlobal = parseInt(coupon.MAX_USAGE_COUNT || "0", 10);
            const currentRequestTickets = parseInt(totalTickets || "0", 10);

            if (maxGlobal && (globalUsed + currentRequestTickets > maxGlobal)) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 310,
                    message: `This coupon has reached its global usage limit. Remaining allowed: ${maxGlobal - globalUsed}`
                });
            }

            const userUsageQuery = `SELECT COALESCE(SUM(TICKET_COUNT), 0) AS user_used FROM coupon_transactions WHERE COUPON_CODE = ? AND MEMBER_ID = ? AND (IS_PAYMENT_DONE = 0 or IS_PAYMENT_DONE = 1)`;
            const userUsageRes = await mm.executeDMLPromise(userUsageQuery, [coupon.CODE, MEMBER_ID], supportKey, connection);
            const userUsed = parseInt(userUsageRes?.[0]?.user_used || "0", 10);
            const maxUser = parseInt(coupon.PER_USER_TICKET_COUNT || "0", 10);
            if (maxUser && (userUsed + currentRequestTickets > maxUser)) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 311,
                    message: `You have reached the per-user limit for this coupon. Max allowed: ${maxUser}`
                });
            }

            const minOrder = parseFloat(coupon.MIN_ORDER_VALUE || 0);
            if (subTotal < minOrder) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 301,
                    message: `Coupon requires minimum cart value of ₹${minOrder.toFixed(2)}`
                });
            }

            const logParams = [couponId, MEMBER_ID, actualDiscount.toFixed(2), actualDiscount.toFixed(2), (finalAmount + actualDiscount).toFixed(2), coupon.CODE, CART_ID || null, coupon.CLIENT_ID, totalTickets];
            const logQuery = `INSERT INTO coupon_transactions (COUPON_ID, MEMBER_ID, COUPON_AMOUT, DISCOUNT_AMOUNT, TOTAL_AMOUNT, USED_DATETIME, COUPON_CODE, CART_ID, CREATED_MODIFIED_DATE, CLIENT_ID, TICKET_COUNT, IS_PAYMENT_DONE) VALUES (?, ?, ?, ?, ?, NOW(), ?, ?, NOW(), ?, ?, 0)`;
            const logResult = await mm.executeDMLPromise(logQuery, logParams, supportKey, connection);

            await mm.executeDMLPromise(`UPDATE coupon_master SET CURRENT_USED_COUNT = CURRENT_USED_COUNT + ? WHERE ID = ?`, [totalTickets, couponId], supportKey, connection);
           let CART_MASTER_INFO ={
                    NO_OF_SEATS : NO_OF_SEATS,
                    CART_AMOUNT : finalAmount,
                    COUPON_DISCOUNT : actualDiscount
                }
           await mm.executeDMLN(`UPDATE temprory_hold_seats SET CART_MASTER_INFO = ? WHERE TEMP_UNIQUE_ID = ? AND SESSION_ID = ?`, [JSON.stringify(CART_MASTER_INFO),TEMP_UNIQUE_ID,SESSION_ID],supportKey, connection);
        
            await mm.commitConnectionAwait(connection);

            return res.send({
                code: 200,
                finalAmount,
                discount: parseFloat(actualDiscount.toFixed(2)),
                totalTickets,
                totalPrice: parseFloat((totalPrice + actualDiscount).toFixed(2)),
                totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
                SGST: SGST * 100,
                CGST: CGST * 100,
                IGST: IGST * 100,
                SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
                CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
                IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
                totalTaxPrice: parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2)),
                coupon_details: {
                    CODE: coupon.CODE,
                    DISCOUNT_VALUE: coupon.DISCOUNT_VALUE,
                    TYPE: coupon.COUPON_VALUE_TYPE,
                    MAX_DISCOUNT: coupon.MAX_DISCOUNT,
                    MIN_ORDER_VALUE: coupon.MIN_ORDER_VALUE,
                    TRANSACTION_ID: logResult.insertId,
                    COUPON_DISCOUNT: actualDiscount.toFixed(2),
                },
                perSeatDetails: perSeatTotals.map(seat => ({
                    seatNumber: seat.SEAT_NUMBER,
                    type: seat.TYPE,
                    originalPrice: seat.originalPrice,
                    discount: parseFloat(seat.discountShare.toFixed(2)),
                    discountedPrice: parseFloat(seat.discountedPrice.toFixed(2)),
                    bookingFee: parseFloat(seat.bookingFee.toFixed(2)),
                    bookingFeeType: seat.BOOKING_FEE_TYPE,
                    bookingFeeValue: seat.BOOKING_FEE
                })),
                message: "Payable calculated successfully for charted seats."
            });
        }

    } catch (error) {
        console.error("❌ Unexpected error in getPayableWithCoupon:", error);
        await mm.rollbackConnectionAwait(connection);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    } finally {
        if (connection && typeof connection.end === 'function') {
            connection.end(err => {
                if (err) console.error('Error ending connection:', err);
            });
        }
    }
};



exports.getPayableWithCoupon = async (req, res) => {
    let {
        TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, COUPON_CODE, MEMBER_ID,
        EVENT_ID, VENUE_ID, CATEGORY_ID, CITY_ID, CART_ID ,HOISTING_TYPE ,NO_OF_SEATS, SESSION_ID ,TEMP_UNIQUE_ID
    } = req.body;
const HOSTING_TYPE = HOISTING_TYPE;
    MEMBER_ID = parseInt(MEMBER_ID);
    const supportKey = req.headers['supportkey'];
    const MH_STATE_ID = 1;

    if (!Array.isArray(TICKETS) || TICKETS.length === 0 || !VENUE_STATE_ID || !EVENT_DETAIL_ID) {
        return res.send({
            code: 400,
            message: "TICKETS, VENUE_STATE_ID, and EVENT_DETAIL_ID are required."
        });
    }

    const connection = await mm.openConnectionAwait();

    try {
        if(HOSTING_TYPE == "U"){
        const coupons = await mm.executeDMLPromise(`SELECT * FROM coupon_master WHERE BINARY CODE = ? AND START_DATE <= CURRENT_DATE AND END_DATE >= CURRENT_DATE  AND MEMBERSHIP_SPECIFIC !=1 `, [COUPON_CODE], supportKey, connection);

        if (!coupons || coupons.length === 0) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 302,
                message: "Invalid or expired coupon code."
            });
        }

        const coupon = coupons[0];
        const couponId = coupon.ID;

        const scopeMappings = await mm.executeDMLPromise(`SELECT ENTITY_TYPE, ENTITY_ID FROM coupon_scope_mapping WHERE COUPON_ID = ? AND STATUS = 1`, [couponId], supportKey, connection);

        const mapped = {
            C: scopeMappings.filter(m => m.ENTITY_TYPE === 'C').map(m => String(m.ENTITY_ID)),
            V: scopeMappings.filter(m => m.ENTITY_TYPE === 'V').map(m => String(m.ENTITY_ID)),
            T: scopeMappings.filter(m => m.ENTITY_TYPE === 'T').map(m => String(m.ENTITY_ID)),
            E: scopeMappings.filter(m => m.ENTITY_TYPE === 'E').map(m => String(m.ENTITY_ID))
        };

        const ticketGSTData = await mm.executeDMLPromise(`SELECT BOOKING_FEE, BOOKING_FEE_TYPE, ID, EVENT_DETAILS_ID FROM event_ticket_booking WHERE ID = ?`, [EVENT_DETAIL_ID], supportKey, connection);

        const ticketRow = ticketGSTData[0];
        EVENT_ID = ticketRow.EVENT_DETAILS_ID?.toString();

        const mappingFlags = {
            city: coupon.CITY_SPECIFIC === 1,
            venue: coupon.VENUE_SPECIFIC === 1,
            category: coupon.CATEGORY_SPECIFIC === 1,
            event: coupon.EVENT_SPECIFIC === 1
        };

        let isValid = true;
        if (mappingFlags.city) isValid = mapped.C.includes(String(CITY_ID));
        if (mappingFlags.venue) isValid = isValid && mapped.V.includes(String(VENUE_ID));
        if (mappingFlags.category) isValid = isValid && mapped.T.includes(String(CATEGORY_ID));
        if (mappingFlags.event) isValid = isValid && mapped.E.includes(String(EVENT_ID));

        if (!isValid) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 302,
                message: "Invalid Coupon Code."
            });
        }

        const totalTickets = TICKETS.reduce((sum, t) => sum + parseInt(t.QUANTITY || 0), 0);
        let subTotal = 0;
        const perSectionTotals = [];

        TICKETS.forEach(t => {
            const quantity = parseInt(t.QUANTITY || 0);
            const price = parseFloat(t.PRICE || 0);
            const sectionTotal = price;
            subTotal += sectionTotal;

            perSectionTotals.push({
                TYPE: t.TYPE,
                quantity,
                originalPrice: price,
                sectionTotal,
                BOOKING_FEE_TYPE: t.BOOKING_FEE_TYPE,
                BOOKING_FEE: parseFloat(t.BOOKING_FEE || 0)
            });
        });

        let totalDiscount = 0;
        perSectionTotals.forEach(s => {
            const sectionDiscount = coupon.COUPON_VALUE_TYPE === 'P'
                ? (s.sectionTotal * parseFloat(coupon.DISCOUNT_VALUE || 0)) / 100
                : (parseFloat(coupon.DISCOUNT_VALUE || 0) / subTotal) * s.sectionTotal;

            s.discountShare = sectionDiscount;
            totalDiscount += sectionDiscount;
            s.discountedTotal = s.sectionTotal - sectionDiscount;
        });

        const maxDiscount = parseFloat(coupon.MAX_DISCOUNT || 0);
        const actualDiscount = maxDiscount && totalDiscount > maxDiscount ? maxDiscount : totalDiscount;

        if (actualDiscount < totalDiscount) {
            perSectionTotals.forEach(s => {
                s.discountShare = (s.discountShare / totalDiscount) * actualDiscount;
                s.discountedTotal = s.sectionTotal - s.discountShare;
            });
        }

        let totalBookingFee = 0;
        perSectionTotals.forEach(s => {
            s.bookingFee = 0;
            if (s.BOOKING_FEE_TYPE === 'R') {
                s.bookingFee = s.BOOKING_FEE * s.quantity;
            } else if (s.BOOKING_FEE_TYPE === 'P') {
                s.bookingFee = (s.discountedTotal * s.BOOKING_FEE) / 100;
            }
            totalBookingFee += s.bookingFee;
        });

        const totalPrice = perSectionTotals.reduce((sum, s) => sum + s.discountedTotal, 0);
        const isMaharashtra = VENUE_STATE_ID == MH_STATE_ID;
        let SGST = 0, CGST = 0, IGST = 0;
        let SGSTPrice = 0, CGSTPrice = 0, IGSTPrice = 0;

        perSectionTotals.forEach(s => {
            if (isMaharashtra) {
                SGST = 0.09;
                CGST = 0.09;
                SGSTPrice += s.bookingFee * SGST;
                CGSTPrice += s.bookingFee * CGST;
            } else {
                IGST = 0.18;
                IGSTPrice += s.bookingFee * IGST;
            }
        });

        let finalAmount = totalPrice + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice;
        finalAmount = parseFloat(finalAmount.toFixed(2));

        const globalUsageQuery = `SELECT COALESCE(SUM(TICKET_COUNT), 0) AS total_used FROM coupon_transactions WHERE COUPON_CODE = ? AND (IS_PAYMENT_DONE = 0 or IS_PAYMENT_DONE = 1)`;
        const globalUsageRes = await mm.executeDMLPromise(globalUsageQuery, [coupon.CODE], supportKey, connection);
        const globalUsed = parseInt(globalUsageRes?.[0]?.total_used || "0", 10);
        const maxGlobal = parseInt(coupon.MAX_USAGE_COUNT || "0", 10);
        const currentRequestTickets = parseInt(totalTickets || "0", 10);

        if (maxGlobal && (globalUsed + currentRequestTickets > maxGlobal)) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 310,
                message: `This coupon has reached its global usage limit. Remaining allowed: ${maxGlobal - globalUsed}`
            });
        }

        const userUsageQuery = `SELECT COALESCE(SUM(TICKET_COUNT), 0) AS user_used FROM coupon_transactions WHERE COUPON_CODE = ? AND MEMBER_ID = ? AND (IS_PAYMENT_DONE = 0 or IS_PAYMENT_DONE = 1)`;
        const userUsageRes = await mm.executeDMLPromise(userUsageQuery, [coupon.CODE, MEMBER_ID], supportKey, connection);
        const userUsed = parseInt(userUsageRes?.[0]?.user_used || "0", 10);
        const maxUser = parseInt(coupon.PER_USER_TICKET_COUNT || "0", 10);
        if (maxUser && (userUsed + currentRequestTickets > maxUser)) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 311,
                message: `You have reached the per-user limit for this coupon. Max allowed: ${maxUser}`
            });
        }

        const minOrder = parseFloat(coupon.MIN_ORDER_VALUE || 0);
        if (subTotal < minOrder) {
            await mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 301,
                message: `Coupon requires minimum cart value of ₹${minOrder.toFixed(2)}`
            });
        }

        const logParams = [couponId, MEMBER_ID, actualDiscount.toFixed(2), actualDiscount.toFixed(2), (finalAmount + actualDiscount).toFixed(2), coupon.CODE, CART_ID || null, coupon.CLIENT_ID, totalTickets];
        const logQuery = `INSERT INTO coupon_transactions (COUPON_ID, MEMBER_ID, COUPON_AMOUT, DISCOUNT_AMOUNT, TOTAL_AMOUNT, USED_DATETIME, COUPON_CODE, CART_ID, CREATED_MODIFIED_DATE, CLIENT_ID, TICKET_COUNT, IS_PAYMENT_DONE) VALUES (?, ?, ?, ?, ?, NOW(), ?, ?, NOW(), ?, ?, 0)`;
        const logResult = await mm.executeDMLPromise(logQuery, logParams, supportKey, connection);

        await mm.executeDMLPromise(`UPDATE coupon_master SET CURRENT_USED_COUNT = CURRENT_USED_COUNT + ? WHERE ID = ?`, [totalTickets, couponId], supportKey, connection);
         let CART_MASTER_INFO ={
                    NO_OF_SEATS : NO_OF_SEATS,
                    CART_AMOUNT : finalAmount
                }
         await mm.executeDMLN(`UPDATE temprory_hold_seats SET CART_MASTER_INFO = ? WHERE TEMP_UNIQUE_ID = ? AND SESSION_ID = ?`, [JSON.stringify(CART_MASTER_INFO),TEMP_UNIQUE_ID,SESSION_ID],supportKey, connection);
        
        await mm.commitConnectionAwait(connection);

        return res.send({
            code: 200,
            finalAmount,
            discount: parseFloat(actualDiscount.toFixed(2)),
            totalTickets,
            totalPrice: parseFloat((totalPrice + actualDiscount).toFixed(2)),
            totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
            SGST: SGST * 100,
            CGST: CGST * 100,
            IGST: IGST * 100,
            SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
            CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
            IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
            totalTaxPrice: parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2)),
            coupon_details: {
                CODE: coupon.CODE,
                DISCOUNT_VALUE: coupon.DISCOUNT_VALUE,
                TYPE: coupon.COUPON_VALUE_TYPE,
                MAX_DISCOUNT: coupon.MAX_DISCOUNT,
                MIN_ORDER_VALUE: coupon.MIN_ORDER_VALUE,
                TRANSACTION_ID: logResult.insertId,
                COUPON_DISCOUNT: actualDiscount.toFixed(2),
            },
            message: "Payable calculated successfully."
        });} else if(HOSTING_TYPE == "C") {
            const TICKETS_CHARTED = req.body.TICKETS_CHARTED;
            const coupons = await mm.executeDMLPromise(`SELECT * FROM coupon_master WHERE BINARY CODE = ? AND START_DATE <= CURRENT_DATE AND END_DATE >= CURRENT_DATE  AND MEMBERSHIP_SPECIFIC !=1 `, [COUPON_CODE], supportKey, connection);

            if (!coupons || coupons.length === 0) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 302,
                    message: "Invalid or expired coupon code."
                });
            }

            const coupon = coupons[0];
            const couponId = coupon.ID;

            const scopeMappings = await mm.executeDMLPromise(`SELECT ENTITY_TYPE, ENTITY_ID FROM coupon_scope_mapping WHERE COUPON_ID = ? AND STATUS = 1`, [couponId], supportKey, connection);

            const mapped = {
                C: scopeMappings.filter(m => m.ENTITY_TYPE === 'C').map(m => String(m.ENTITY_ID)),
                V: scopeMappings.filter(m => m.ENTITY_TYPE === 'V').map(m => String(m.ENTITY_ID)),
                T: scopeMappings.filter(m => m.ENTITY_TYPE === 'T').map(m => String(m.ENTITY_ID)),
                E: scopeMappings.filter(m => m.ENTITY_TYPE === 'E').map(m => String(m.ENTITY_ID))
            };

            const ticketGSTData = await mm.executeDMLPromise(`SELECT ID, EVENT_DETAILS_ID FROM event_ticket_booking WHERE ID = ?`, [EVENT_DETAIL_ID], supportKey, connection);

            const ticketRow = ticketGSTData[0];
            EVENT_ID = ticketRow.EVENT_DETAILS_ID?.toString();

            const mappingFlags = {
                city: coupon.CITY_SPECIFIC === 1,
                venue: coupon.VENUE_SPECIFIC === 1,
                category: coupon.CATEGORY_SPECIFIC === 1,
                event: coupon.EVENT_SPECIFIC === 1
            };

            let isValid = true;
            if (mappingFlags.city) isValid = mapped.C.includes(String(CITY_ID));
            if (mappingFlags.venue) isValid = isValid && mapped.V.includes(String(VENUE_ID));
            if (mappingFlags.category) isValid = isValid && mapped.T.includes(String(CATEGORY_ID));
            if (mappingFlags.event) isValid = isValid && mapped.E.includes(String(EVENT_ID));

            if (!isValid) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 302,
                    message: "Invalid Coupon Code."
                });
            }

           
            const totalTickets = TICKETS.reduce((sum, t) => sum + parseInt(t.QUANTITY || 0), 0);
            let subTotal = 0;
            const perSeatTotals = [];

           
            TICKETS_CHARTED.forEach(ticketType => {
                ticketType.SEAT_NUMBERS.forEach(seat => {
                    const price = parseFloat(seat.price || 0);
                    subTotal += price;

                    perSeatTotals.push({
                        TYPE: ticketType.TYPE,
                        SEAT_NUMBER: seat.seat,
                        originalPrice: price,
                        BOOKING_FEE_TYPE: seat.booking_fee_type,
                        BOOKING_FEE: parseFloat(seat.booking_fee || 0)
                    });
                });
            });

            let totalDiscount = 0;
            perSeatTotals.forEach(s => {
               
                const seatDiscount = coupon.COUPON_VALUE_TYPE === 'P'
                    ? (s.originalPrice * parseFloat(coupon.DISCOUNT_VALUE || 0)) / 100
                    : (parseFloat(coupon.DISCOUNT_VALUE || 0) / subTotal) * s.originalPrice; 

                s.discountShare = seatDiscount;
                totalDiscount += seatDiscount;
                s.discountedPrice = s.originalPrice - seatDiscount;
            });

            const maxDiscount = parseFloat(coupon.MAX_DISCOUNT || 0);
            const actualDiscount = maxDiscount && totalDiscount > maxDiscount ? maxDiscount : totalDiscount;

            if (actualDiscount < totalDiscount) {
                perSeatTotals.forEach(s => {
                    s.discountShare = (s.discountShare / totalDiscount) * actualDiscount;
                    s.discountedPrice = s.originalPrice - s.discountShare;
                });
            }

            let totalBookingFee = 0;
            perSeatTotals.forEach(s => {
                s.bookingFee = 0;
                if (s.BOOKING_FEE_TYPE === 'R') {
                    s.bookingFee = s.BOOKING_FEE;
                } else if (s.BOOKING_FEE_TYPE === 'P') {
                    s.bookingFee = (s.discountedPrice * s.BOOKING_FEE) / 100;
                }
                totalBookingFee += s.bookingFee;
            });

            const totalPrice = perSeatTotals.reduce((sum, s) => sum + s.discountedPrice, 0);
            const isMaharashtra = VENUE_STATE_ID == MH_STATE_ID;
            let SGST = 0, CGST = 0, IGST = 0;
            let SGSTPrice = 0, CGSTPrice = 0, IGSTPrice = 0;

            perSeatTotals.forEach(s => {
                if (isMaharashtra) {
                    SGST = 0.09;
                    CGST = 0.09;
                    SGSTPrice += s.bookingFee * SGST;
                    CGSTPrice += s.bookingFee * CGST;
                } else {
                    IGST = 0.18;
                    IGSTPrice += s.bookingFee * IGST;
                }
            });

            let finalAmount = totalPrice + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice;
            finalAmount = parseFloat(finalAmount.toFixed(2));

            const globalUsageQuery = `SELECT COALESCE(SUM(TICKET_COUNT), 0) AS total_used FROM coupon_transactions WHERE COUPON_CODE = ? AND (IS_PAYMENT_DONE = 0 or IS_PAYMENT_DONE = 1)`;
            const globalUsageRes = await mm.executeDMLPromise(globalUsageQuery, [coupon.CODE], supportKey, connection);
            const globalUsed = parseInt(globalUsageRes?.[0]?.total_used || "0", 10);
            const maxGlobal = parseInt(coupon.MAX_USAGE_COUNT || "0", 10);
            const currentRequestTickets = parseInt(totalTickets || "0", 10);

            if (maxGlobal && (globalUsed + currentRequestTickets > maxGlobal)) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 310,
                    message: `This coupon has reached its global usage limit. Remaining allowed: ${maxGlobal - globalUsed}`
                });
            }

            const userUsageQuery = `SELECT COALESCE(SUM(TICKET_COUNT), 0) AS user_used FROM coupon_transactions WHERE COUPON_CODE = ? AND MEMBER_ID = ? AND (IS_PAYMENT_DONE = 0 or IS_PAYMENT_DONE = 1)`;
            const userUsageRes = await mm.executeDMLPromise(userUsageQuery, [coupon.CODE, MEMBER_ID], supportKey, connection);
            const userUsed = parseInt(userUsageRes?.[0]?.user_used || "0", 10);
            const maxUser = parseInt(coupon.PER_USER_TICKET_COUNT || "0", 10);
            if (maxUser && (userUsed + currentRequestTickets > maxUser)) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 311,
                    message: `You have reached the per-user limit for this coupon. Max allowed: ${maxUser}`
                });
            }

            const minOrder = parseFloat(coupon.MIN_ORDER_VALUE || 0);
            if (subTotal < minOrder) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 301,
                    message: `Coupon requires minimum cart value of ₹${minOrder.toFixed(2)}`
                });
            }

            const logParams = [couponId, MEMBER_ID, actualDiscount.toFixed(2), actualDiscount.toFixed(2), (finalAmount + actualDiscount).toFixed(2), coupon.CODE, CART_ID || null, coupon.CLIENT_ID, totalTickets];
            const logQuery = `INSERT INTO coupon_transactions (COUPON_ID, MEMBER_ID, COUPON_AMOUT, DISCOUNT_AMOUNT, TOTAL_AMOUNT, USED_DATETIME, COUPON_CODE, CART_ID, CREATED_MODIFIED_DATE, CLIENT_ID, TICKET_COUNT, IS_PAYMENT_DONE) VALUES (?, ?, ?, ?, ?, NOW(), ?, ?, NOW(), ?, ?, 0)`;
            const logResult = await mm.executeDMLPromise(logQuery, logParams, supportKey, connection);

            await mm.executeDMLPromise(`UPDATE coupon_master SET CURRENT_USED_COUNT = CURRENT_USED_COUNT + ? WHERE ID = ?`, [totalTickets, couponId], supportKey, connection);
            
            let CART_MASTER_INFO = {
                NO_OF_SEATS: NO_OF_SEATS,
                CART_AMOUNT: finalAmount,
                COUPON_DISCOUNT: actualDiscount
            }
            
            await mm.executeDMLN(`UPDATE temprory_hold_seats SET CART_MASTER_INFO = ? WHERE TEMP_UNIQUE_ID = ? AND SESSION_ID = ?`, [JSON.stringify(CART_MASTER_INFO), TEMP_UNIQUE_ID, SESSION_ID], supportKey, connection);

            await mm.commitConnectionAwait(connection);

            return res.send({
                code: 200,
                finalAmount,
                discount: parseFloat(actualDiscount.toFixed(2)),
                totalTickets,
                totalPrice: parseFloat((totalPrice + actualDiscount).toFixed(2)),
                totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
                SGST: SGST * 100,
                CGST: CGST * 100,
                IGST: IGST * 100,
                SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
                CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
                IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
                totalTaxPrice: parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2)),
                coupon_details: {
                    CODE: coupon.CODE,
                    DISCOUNT_VALUE: coupon.DISCOUNT_VALUE,
                    TYPE: coupon.COUPON_VALUE_TYPE,
                    MAX_DISCOUNT: coupon.MAX_DISCOUNT,
                    MIN_ORDER_VALUE: coupon.MIN_ORDER_VALUE,
                    TRANSACTION_ID: logResult.insertId,
                    COUPON_DISCOUNT: actualDiscount.toFixed(2),
                },
                perSeatDetails: perSeatTotals.map(seat => ({
                    seatNumber: seat.SEAT_NUMBER,
                    type: seat.TYPE,
                    originalPrice: seat.originalPrice,
                    discount: parseFloat(seat.discountShare.toFixed(2)),
                    discountedPrice: parseFloat(seat.discountedPrice.toFixed(2)),
                    bookingFee: parseFloat(seat.bookingFee.toFixed(2)),
                    bookingFeeType: seat.BOOKING_FEE_TYPE,
                    bookingFeeValue: seat.BOOKING_FEE
                })),
                message: "Payable calculated successfully for charted seats."
            });
        }

    } catch (error) {
        console.error("❌ Unexpected error in getPayableWithCoupon:", error);
        await mm.rollbackConnectionAwait(connection);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    } finally {
        if (connection && typeof connection.end === 'function') {
            connection.end(err => {
                if (err) console.error('Error ending connection:', err);
            });
        }
    }
};

exports.clearAppliedCoupon = async (req, res) => {
    const {
        TICKETS = [],
        VENUE_STATE_ID,
        COUPON_CODE,
        MEMBER_ID,
        CART_ID = null,
        HOISTING_TYPE, 
        TICKETS_CHARTED = [] 
    } = req.body;

    const supportKey = req.headers['supportkey'];
    const MH_STATE_ID = 1;

    const connection = await mm.openConnectionAwait();

    try {
        if (!COUPON_CODE || !MEMBER_ID) {
            await mm.commitConnectionAwait(connection);
            return res.status(400).json({
                code: 400,
                message: "COUPON_CODE and MEMBER_ID are required."
            });
        }

        let totalTickets = 0, totalPrice = 0, totalBookingFee = 0;

        // Handle different hosting types
        if (HOISTING_TYPE === "C") {
            // Process charted seats from TICKETS_CHARTED
            for (const ticketType of TICKETS_CHARTED) {
                for (const seat of ticketType.SEAT_NUMBERS) {
                    const price = parseFloat(seat.price || 0);
                    const fee = parseFloat(seat.booking_fee || 0);
                    const feeType = seat.booking_fee_type;
                    
                    totalTickets += 1;
                    totalPrice += price;

                    if (feeType === 'R') {
                        totalBookingFee += fee;
                    } else if (feeType === 'P') {
                        totalBookingFee += (price * fee / 100);
                    }
                }
            }
        } else {
            // Process uncharted seats from TICKETS
            for (const ticket of TICKETS) {
                const quantity = parseInt(ticket.QUANTITY || 0);
                const price = parseFloat(ticket.PRICE || 0);
                const fee = parseFloat(ticket.BF || 0);
                const feeType = ticket.BT;
                
                totalTickets += quantity;
                totalPrice += price * quantity;

                if (feeType === 'R') {
                    totalBookingFee += fee * quantity;
                } else if (feeType === 'P') {
                    totalBookingFee += (price * fee / 100) * quantity;
                }
            }
        }

        const isMH = VENUE_STATE_ID == MH_STATE_ID;
        let SGST = 0, CGST = 0, IGST = 0;
        let SGSTPrice = 0, CGSTPrice = 0, IGSTPrice = 0;

        if (isMH) {
            SGST = 0.09;
            CGST = 0.09;
            SGSTPrice = totalBookingFee * SGST;
            CGSTPrice = totalBookingFee * CGST;
        } else {
            IGST = 0.18;
            IGSTPrice = totalBookingFee * IGST;
        }

        const finalAmount = totalPrice + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice;

        const couponRows = await mm.executeDMLPromise(`SELECT ID FROM coupon_master WHERE BINARY CODE = ?`, [COUPON_CODE], supportKey, connection); // 🔥 Fixed variable name

        if (!couponRows || couponRows.length === 0) {
            await mm.commitConnectionAwait(connection);
            return res.status(404).json({
                code: 404,
                message: "Coupon not found."
            });
        }

        const couponId = couponRows[0].ID;

        const transactionRows = await mm.executeDMLPromise(`SELECT * FROM coupon_transactions WHERE COUPON_ID = ? AND MEMBER_ID = ? AND CART_ID <=> ? AND IS_PAYMENT_DONE = 0 ORDER BY USED_DATETIME DESC LIMIT 1`, [couponId, MEMBER_ID, CART_ID], supportKey, connection);

        if (!transactionRows || transactionRows.length === 0) {
            await mm.commitConnectionAwait(connection);
            return res.status(200).json({
                code: 200,
                finalAmount: parseFloat(finalAmount.toFixed(2)),
                discount: 0,
                totalTickets,
                totalPrice: parseFloat(totalPrice.toFixed(2)),
                totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
                SGST: SGST * 100,
                CGST: CGST * 100,
                IGST: IGST * 100,
                SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
                CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
                IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
                totalTaxPrice: parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2)),
                coupon_details: null,
                message: "Coupon removed and payable recalculated without coupon."
            });
        }

        const transactionRow = transactionRows[0];

        await mm.executeDMLPromise(`DELETE FROM coupon_transactions WHERE ID = ?`, [transactionRow.ID], supportKey, connection);

        await mm.executeDMLPromise(`UPDATE coupon_master SET CURRENT_USED_COUNT = GREATEST(0, CURRENT_USED_COUNT - ?) WHERE ID = ?`, [transactionRow.TICKET_COUNT || 1, couponId], supportKey, connection);

        await mm.commitConnectionAwait(connection);

        return res.status(200).json({
            code: 200,
            finalAmount: parseFloat(finalAmount.toFixed(2)),
            discount: 0,
            totalTickets,
            totalPrice: parseFloat(totalPrice.toFixed(2)),
            totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
            SGST: SGST * 100,
            CGST: CGST * 100,
            IGST: IGST * 100,
            SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
            CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
            IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
            totalTaxPrice: parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2)),
            coupon_details: null,
            message: "Coupon removed and payable recalculated without coupon."
        });

    } catch (error) {
        await mm.rollbackConnectionAwait(connection);
        console.error("❌ Error in clearAppliedCoupon:", error);
        return res.status(500).json({
            code: 500,
            message: error.message || "Something went wrong."
        });
    } finally {
        if (connection && typeof connection.end === 'function') {
            connection.end(err => {
                if (err) console.error('Error ending connection:', err);
            });
        }
    }
};