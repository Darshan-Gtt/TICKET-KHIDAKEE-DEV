const mm = require('../../utilities/globalModule');
const logger = require("../../utilities/logger");
const { validationResult, body } = require('express-validator');

const applicationkey = process.env.APPLICATION_KEY;

var paymentGatewayTransaction = "payment_gateway_transactions";
var viewpaymentGatewayTransaction = "view_" + paymentGatewayTransaction;

function reqData(req) {

    var data = {
        INVOICE_ID: req.body.INVOICE_ID,
        TRANSACTION_ID: req.body.TRANSACTION_ID,
        PAYMENT_DATE: req.body.PAYMENT_DATE,
        PAYMENT_METHOD: req.body.PAYMENT_METHOD,
        PAYMENT_STATUS: req.body.PAYMENT_STATUS,
        AMOUNT: req.body.AMOUNT ? req.body.AMOUNT : 0,
        PAYMENT_MODE: req.body.PAYMENT_MODE,
        CLIENT_ID: req.body.CLIENT_ID
    }
    return data;
}

function reqDataPyament(req) {

    var data = {
        BOOKING_ID: req.body.BOOKING_ID,
        USER_ID: req.body.USER_ID,
        MOBILE_NUMBER: req.body.MOBILE_NUMBER,
        EMAIL_ID: req.body.EMAIL_ID,
        PAYMENT_MODE: req.body.PAYMENT_MODE,//
        TRANSACTION_DATE: req.body.TRANSACTION_DATE,
        TRANSACTION_ID: req.body.TRANSACTION_ID,
        TRANSACTION_STATUS: req.body.TRANSACTION_STATUS,
        TRANSACTION_AMOUNT: req.body.TRANSACTION_AMOUNT,
        PAYLOAD: JSON.stringify(req.body.PAYLOAD),//rozerpay payload
        RESPONSE_DATA: JSON.stringify(req.body.RESPONSE_DATA),// response got from rozerpay
        RESPONSE_CODE: req.body.RESPONSE_CODE,// response code got from rozerpay
        MERCHENT_ID: req.body.MERCHENT_ID,
        MERCHENT_ORDER_ID: req.body.MERCHENT_ORDER_ID,
        RESPONSE_MESSAGE: req.body.RESPONSE_MESSAGE,//message got from rozerpay
        CLIENT_ID: req.body.CLIENT_ID,
        EVENT_NAME: req.body.EVENT_NAME,
        VENUE_NAME: req.body.VENUE_NAME,
        SHOW_DATE: req.body.SHOW_DATE,
        SHOW_TIME: req.body.SHOW_TIME,
        CART_CREATED_DATETIME: mm.getSystemDate(),
        TRANSACTION_START_DATETIME: mm.getSystemDate(),
        TRANSACTION_UPDATED_DATETIME: req.body.TRANSACTION_UPDATED_DATETIME,
        RAZ_ORDER_ID: req.body.RAZ_ORDER_ID,
        VENUE_CITY: req.body.VENUE_CITY,
    }
    return data;
}

exports.validate = function () {
    return [
        body('INVOICE_ID').isInt().optional(),
        body('TRANSACTION_ID').isInt().optional(),
        body('PAYMENT_DATE').optional(),
        body('PAYMENT_METHOD').optional(),
        body('PAYMENT_STATUS').optional(),
        body('AMOUNT').isDecimal().optional(),
        body('PAYMENT_MODE').optional(),
        body('ID').optional(),
    ]
}

exports.getPaymentTransactions = (req, res) => {
    var supportKey = req.headers['supportkey'];

    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    let sortKey = req.body.sortKey ? req.body.sortKey : 'ID';
    let sortValue = req.body.sortValue ? req.body.sortValue : 'DESC';
    let filter = req.body.filter ? req.body.filter : '';

    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);

    var start = 0;
    var end = 0;
    let criteria = '';
    let countCriteria = filter;

    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    if (pageIndex === '' && pageSize === '')
        criteria = filter + " order by " + sortKey + " " + sortValue;
    else
        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;
    try {
        if (IS_FILTER_WRONG == "0") {
            mm.executeQuery('select count(*) as cnt from view_payment_gateway_transactions where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get paymentGatewayTransaction count.",
                    });
                }
                else {
                    mm.executeQuery('select * from view_payment_gateway_transactions where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get paymentGatewayTransaction information."
                            });
                        }
                        else {
                            res.send({
                                "code": 200,
                                "message": "success",
                                "TAB_ID": 43,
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
                message: "Invalid filter parameter."
            })
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
            code: 500,
            message: "Something Went Wrong."
        })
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
            mm.executeQueryData('INSERT INTO ' + paymentGatewayTransaction + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save paymentGatewayTransaction information..."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "paymentGatewayTransaction information saved successfully...",
                    });
                }
            });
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
            mm.executeQueryData(`UPDATE ` + paymentGatewayTransaction + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to update paymentGatewayTransaction information."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "paymentGatewayTransaction information updated successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
                code: 500,
                message: "Something Went Wrong."
            })
        }
    }
}

exports.get = (req, res) => {
    var supportKey = req.headers['supportkey'];

    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    let sortKey = req.body.sortKey ? req.body.sortKey : 'ID';
    let sortValue = req.body.sortValue ? req.body.sortValue : 'DESC';
    let filter = req.body.filter ? req.body.filter : '';

    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);

    var start = 0;
    var end = 0;
    let criteria = '';
    let countCriteria = filter;

    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    if (pageIndex === '' && pageSize === '')
        criteria = filter + " order by " + sortKey + " " + sortValue;
    else
        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;
    try {
        if (IS_FILTER_WRONG == "0") {
            mm.executeQuery('select count(*) as cnt from payment_gateway_transactions where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get paymentGatewayTransaction count.",
                    });
                }
                else {
                    mm.executeQuery('select * from payment_gateway_transactions where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get paymentGatewayTransaction information."
                            });
                        }
                        else {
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
                message: "Invalid filter parameter."
            })
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
            code: 500,
            message: "Something Went Wrong."
        })
    }

}

exports.addPaymentTransactionsMongo = async (req, res) => {
    // let PAYMENT_TYPE = req.body.PAYMENT_TYPE;
    // let PAYMENT_FOR = req.body.PAYMENT_FOR;
    // let JOB_CARD_NO = req.body.JOB_CARD_NO
    var data = reqDataPyament(req);
    const errors = validationResult(req);
    var supportKey = req.headers['supportkey'];
    const systemDate = mm.getSystemDate();
    const TRANSACTION_ID = req.body.TRANSACTION_ID;
    const TRANSACTION_STATUS = req.body.TRANSACTION_STATUS;
    const RAZ_ORDER_ID = req.body.RAZ_ORDER_ID;
    const EVENT_TICKET_BOOKING_ID = req.body.EVENT_TICKET_BOOKING_ID;

    if (!errors.isEmpty()) {
        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            if (TRANSACTION_STATUS == 'Failed' || TRANSACTION_STATUS == 'Cancel') {

                const STATUS = 'F';

                const filter1 = {
                    RAZ_ORDER_ID,
                    EVENT_TICKET_BOOKING_ID
                };

                const updateData1 = {
                    BOOKING_STATUS: STATUS,
                    CART_UPDATE_DATETIME: systemDate,
                    TRANSACTION_ID,
                };

                const options1 = {
                    new: true,
                    upsert: false
                };

                const updatedRecord1 = await bookingCartMaster.findOneAndUpdate(filter1, updateData1, options1);

                mm.executeQueryData('INSERT INTO ' + paymentGatewayTransaction + ' SET ?', data, supportKey, (error, results) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        res.send({
                            "code": 400,
                            "message": "Failed to save paymentGatewayTransaction information..."
                        });
                    }
                    else {
                        res.send({
                            "code": 200,
                            "message": "paymentGatewayTransaction information saved successfully...",
                        });
                    }
                });

            } else {
                mm.executeQueryData('INSERT INTO ' + paymentGatewayTransaction + ' SET ?', data, supportKey, (error, results) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        res.send({
                            "code": 400,
                            "message": "Failed to save paymentGatewayTransaction information..."
                        });
                    }
                    else {
                        res.send({
                            "code": 200,
                            "message": "paymentGatewayTransaction information saved successfully...",
                        });
                    }
                });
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

exports.getCartDetailsReportMongo = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "",
            sortValue = "",
            searchValue = "",
            filter = {},
            searchFields = [],
            downloadExcel = false // ✅ Only new field added
        } = req.body;

        const sortField = sortKey && sortKey.trim() !== "" ? sortKey : "CART_CREATE_DATETIME";
        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        let finalFilter = filter;

        if (searchValue && Array.isArray(searchFields) && searchFields.length > 0) {
            const searchFilter = {
                $or: searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            finalFilter = { $and: [filter, searchFilter] };
        }

        const totalCount = await bookingCartMaster.countDocuments(finalFilter);

        const query = bookingCartMaster.find(finalFilter)
            .sort({ [sortField]: sortOrder });

        // ✅ Apply pagination only when not downloading Excel
        if (!downloadExcel) {
            query.skip(skip).limit(parseInt(pageSize));
        }

        const rawData = await query.lean();

        const data = rawData.map(item => ({
            ...item,
            CART_AMOUNT: item.CART_AMOUNT ? parseFloat(item.CART_AMOUNT.toString()) : 0,
            COUPON_DISCOUNT: item.COUPON_DISCOUNT ? parseFloat(item.COUPON_DISCOUNT.toString()) : 0,
            MEMBERSHIP_DISCOUNT: item.MEMBERSHIP_DISCOUNT ? parseFloat(item.MEMBERSHIP_DISCOUNT.toString()) : 0
        }));

        res.status(200).json({
            code: 200,
            message: "success",
            count: totalCount,
            data
        });

    } catch (error) {
        console.error("❌ Error fetching booking cart list:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    }
};

exports.addPaymentTransactionsold = async (req, res) => {

    var data = reqDataPyament(req);
    const errors = validationResult(req);
    var supportKey = req.headers['supportkey'];
    const systemDate = mm.getSystemDate();
    const TRANSACTION_ID = req.body.TRANSACTION_ID;
    const TRANSACTION_STATUS = req.body.TRANSACTION_STATUS;
    const RAZ_ORDER_ID = req.body.RAZ_ORDER_ID;
    const EVENT_TICKET_BOOKING_ID = req.body.EVENT_TICKET_BOOKING_ID;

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

                mm.executeDML('UPDATE booking_cart_master SET BOOKING_STATUS = ?, CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ?, REASON = ? WHERE  RAZ_ORDER_ID = ? AND EVENT_TICKET_BOOKING_ID = ? ', [STATUS, systemDate, TRANSACTION_ID, data.RESPONSE_DATA, RAZ_ORDER_ID, EVENT_TICKET_BOOKING_ID], supportKey, connection, (error, results) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        mm.rollbackConnection(connection);
                        res.send({
                            "code": 400,
                            "message": "Failed to update bookingCartMaster information..."
                        });
                    } else {
                        mm.executeDML('INSERT INTO ' + paymentGatewayTransaction + ' SET ?', data, supportKey, connection, (error, results1) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                mm.rollbackConnection(connection);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save paymentGatewayTransaction information..."
                                });
                            }
                            else {
                                mm.commitConnection(connection);
                                res.send({
                                    "code": 200,
                                    "message": "paymentGatewayTransaction information saved successfully...",
                                });
                            }
                        });
                    }
                });
            } else {
                mm.executeDML('INSERT INTO ' + paymentGatewayTransaction + ' SET ?', data, supportKey, connection, (error, results) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        mm.rollbackConnection(connection);
                        res.send({
                            "code": 400,
                            "message": "Failed to save paymentGatewayTransaction information..."
                        });
                    }
                    else {
                        mm.commitConnection(connection);
                        res.send({
                            "code": 200,
                            "message": "paymentGatewayTransaction information saved successfully...",
                        });
                    }
                });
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

exports.getCartDetailsReport = (req, res) => {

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
            mm.executeQuery('select count(*) as cnt from booking_cart_master where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get cart count.",
                    });
                } else {
                    mm.executeQuery('select * from booking_cart_master where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get cart information."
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
        } else {
            res.send({
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
            message: "Something went wrong."
        });
    }
}

exports.getPaymentDoneTicketNotReceived21 = (req, res) => {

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
            mm.executeQuery(`SELECT COUNT(*) AS cnt FROM booking_cart_master bcm INNER JOIN razorpay_webhook_logs rwl ON bcm.RAZ_ORDER_ID = rwl.ORDER_ID WHERE (bcm.TRANSACTION_ID IS NULL  OR bcm.TRANSACTION_ID = ''  OR bcm.TRANSACTION_ID = '0') AND rwl.EVENT_TYPE = 'payment.captured'` + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get cart count.",
                    });
                } else {
                    mm.executeQuery(`SELECT bcm.* FROM booking_cart_master bcm INNER JOIN razorpay_webhook_logs rwl ON bcm.RAZ_ORDER_ID = rwl.ORDER_ID WHERE (bcm.TRANSACTION_ID IS NULL OR bcm.TRANSACTION_ID = ''  OR bcm.TRANSACTION_ID = '0') and rwl.EVENT_TYPE = 'payment.captured'` + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get cart information."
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
        } else {
            res.send({
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
            message: "Something went wrong."
        });
    }
}

//added cart_details table 
exports.getPaymentDoneTicketNotReceived1309 = (req, res) => {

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
            mm.executeQuery(`SELECT COUNT(*) AS cnt FROM booking_cart_master bcm INNER JOIN razorpay_webhook_logs rwl ON bcm.RAZ_ORDER_ID = rwl.ORDER_ID WHERE ((bcm.TRANSACTION_ID IS NULL  OR bcm.TRANSACTION_ID = ''  OR bcm.TRANSACTION_ID = '0') and (bcm.BOOKING_STATUS ='C' or bcm.BOOKING_STATUS ='B')) AND rwl.EVENT_TYPE = 'payment.captured'` + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get cart count.",
                    });
                } else {
                    mm.executeQuery(`SELECT 
                        bcm.*,
                        COALESCE(SUM(bcd.TOTAL_AMOUNT), 0) as TOTAL_AMOUNT_SUM,
                        COALESCE(SUM(bcd.BOOKING_FEE_TAX), 0) as TOTAL_BOOKING_FEE_TAX,
                        COALESCE(SUM(bcd.BOOKING_FEE), 0) as TOTAL_BOOKING_FEE,
                        COALESCE(SUM(bcd.BASE_AMOUNT), 0) as TOTAL_BASE_AMOUNT
                    FROM booking_cart_master bcm 
                    INNER JOIN razorpay_webhook_logs rwl ON bcm.RAZ_ORDER_ID = rwl.ORDER_ID 
                    LEFT JOIN booking_cart_details bcd ON bcm.ID = bcd.BOOKING_CART_ID
                    WHERE ((bcm.TRANSACTION_ID IS NULL OR bcm.TRANSACTION_ID = ''  OR bcm.TRANSACTION_ID = '0') and (bcm.BOOKING_STATUS ='C' or bcm.BOOKING_STATUS ='B'))
                    AND rwl.EVENT_TYPE = 'payment.captured'
                    GROUP BY bcm.ID` + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get cart information."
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
        } else {
            res.send({
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
            message: "Something went wrong."
        });
    }
}

exports.addPaymentTransactions = async (req, res) => {

    var data = reqDataPyament(req);
    const errors = validationResult(req);
    var supportKey = req.headers['supportkey'];
    const systemDate = mm.getSystemDate();
    const TRANSACTION_ID = req.body.TRANSACTION_ID;
    const TRANSACTION_STATUS = req.body.TRANSACTION_STATUS;
    const RAZ_ORDER_ID = req.body.RAZ_ORDER_ID;
    const EVENT_TICKET_BOOKING_ID = req.body.EVENT_TICKET_BOOKING_ID;
    const MEMBERSHIP_PURCHASE = req.body.MEMBERSHIP_PURCHASE;

    if (MEMBERSHIP_PURCHASE == 0) {
        if (!RAZ_ORDER_ID || !EVENT_TICKET_BOOKING_ID || !data.USER_ID) {
            console.log("Missing required data:", { RAZ_ORDER_ID, EVENT_TICKET_BOOKING_ID, USER_ID: data.USER_ID });
            return res.status(400).send({
                code: 300,
                message: "RAZ_ORDER_ID, EVENT_TICKET_BOOKING_ID, and USER_ID are required."
            });
        } else {
            try {
                mm.executeQueryData('select BOOKING_STATUS from booking_cart_master where RAZ_ORDER_ID = ? AND EVENT_TICKET_BOOKING_ID = ? AND MEMBER_ID = ? ', [RAZ_ORDER_ID, EVENT_TICKET_BOOKING_ID, data.USER_ID], supportKey, (error, checkCartStatus) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        res.send({
                            "code": 400,
                            "message": "Failed to get bookingCartMaster information..."
                        });
                    } else {
                        mm.executeQueryData('select BOOKING_CODE from user_ticket_booking where RAZ_ORDER_ID = ? AND EVENT_TICKET_BOOKING_ID = ? AND USER_ID = ? ', [RAZ_ORDER_ID, EVENT_TICKET_BOOKING_ID, data.USER_ID], supportKey, (error, getBookingCode) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to get bookingCartMaster information..."
                                });
                            } else {
								console.log("checkCartStatus[0].BOOKING_STATUS",checkCartStatus[0].BOOKING_STATUS)
								console.log("getBookingCode.length > 0",getBookingCode.length > 0)
                                if (checkCartStatus[0].BOOKING_STATUS === "B" && getBookingCode.length > 0) {
                                    res.send({
                                        "code": 201,
                                        "message": "Ticket already sent on provided contact details...",
                                        BOOKING_CODE: getBookingCode[0].BOOKING_CODE
                                    });
                                } else {
                                    const connection = mm.openConnection();

                                    if (TRANSACTION_STATUS == 'Failed' || TRANSACTION_STATUS == 'Cancel') {

                                        let STATUS = '';
                                        if (TRANSACTION_STATUS === 'Failed') {
                                            STATUS = 'F';
                                        } else if (TRANSACTION_STATUS === 'Cancel') {
                                            STATUS = 'CL';
                                        }

                                        mm.executeDML('UPDATE booking_cart_master SET BOOKING_STATUS = ?, CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ?, REASON = ? WHERE  RAZ_ORDER_ID = ? AND EVENT_TICKET_BOOKING_ID = ? ', [STATUS, systemDate, TRANSACTION_ID, data.RESPONSE_DATA, RAZ_ORDER_ID, EVENT_TICKET_BOOKING_ID], supportKey, connection, (error, results) => {
                                            if (error) {
                                                console.log(error);
                                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                                mm.rollbackConnection(connection);
                                                res.send({
                                                    "code": 400,
                                                    "message": "Failed to update bookingCartMaster information..."
                                                });
                                            } else {
                                                mm.executeDML('INSERT INTO ' + paymentGatewayTransaction + ' SET ?', data, supportKey, connection, (error, results1) => {
                                                    if (error) {
                                                        console.log(error);
                                                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                                        mm.rollbackConnection(connection);
                                                        res.send({
                                                            "code": 400,
                                                            "message": "Failed to save paymentGatewayTransaction information..."
                                                        });
                                                    }
                                                    else {
                                                        mm.commitConnection(connection);
                                                        res.send({
                                                            "code": 200,
                                                            "message": "paymentGatewayTransaction information saved successfully...",
                                                        });
                                                    }
                                                });
                                            }
                                        });
                                    } else {
                                        mm.executeDML('INSERT INTO ' + paymentGatewayTransaction + ' SET ?', data, supportKey, connection, (error, results) => {
                                            if (error) {
                                                console.log(error);
                                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                                mm.rollbackConnection(connection);
                                                res.send({
                                                    "code": 400,
                                                    "message": "Failed to save paymentGatewayTransaction information..."
                                                });
                                            }
                                            else {
                                                mm.commitConnection(connection);
                                                res.send({
                                                    "code": 200,
                                                    "message": "paymentGatewayTransaction information saved successfully...",
                                                });
                                            }
                                        });
                                    }
                                }
                            }
                        });
                    }
                });
            } catch (error) {
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                console.log(error)
                res.send({
                    code: 500,
                    message: "Something Went Wrong."
                })
            }
        }
    } else {
        const connection = mm.openConnection();

        if (TRANSACTION_STATUS == 'Failed' || TRANSACTION_STATUS == 'Cancel') {

            let STATUS = '';
            if (TRANSACTION_STATUS === 'Failed') {
                STATUS = 'F';
            } else if (TRANSACTION_STATUS === 'Cancel') {
                STATUS = 'CL';
            }

            mm.executeDML('UPDATE booking_cart_master SET BOOKING_STATUS = ?, CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ?, REASON = ? WHERE  RAZ_ORDER_ID = ? AND EVENT_TICKET_BOOKING_ID = ? ', [STATUS, systemDate, TRANSACTION_ID, data.RESPONSE_DATA, RAZ_ORDER_ID, EVENT_TICKET_BOOKING_ID], supportKey, connection, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to update bookingCartMaster information..."
                    });
                } else {
                    mm.executeDML('INSERT INTO ' + paymentGatewayTransaction + ' SET ?', data, supportKey, connection, (error, results1) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            mm.rollbackConnection(connection);
                            res.send({
                                "code": 400,
                                "message": "Failed to save paymentGatewayTransaction information..."
                            });
                        }
                        else {
                            mm.commitConnection(connection);
                            res.send({
                                "code": 200,
                                "message": "paymentGatewayTransaction information saved successfully...",
                            });
                        }
                    });
                }
            });
        } else {
            mm.executeDML('INSERT INTO ' + paymentGatewayTransaction + ' SET ?', data, supportKey, connection, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to save paymentGatewayTransaction information..."
                    });
                }
                else {
                    mm.commitConnection(connection);
                    res.send({
                        "code": 200,
                        "message": "paymentGatewayTransaction information saved successfully...",
                    });
                }
            });
        }
    }
}


exports.getPaymentDoneTicketNotReceived = (req, res) => {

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
        criteria = filter + "  GROUP BY bcm.ID order by " + sortKey + " " + sortValue;
    else
        criteria = filter + "  GROUP BY bcm.ID  order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;

    let countCriteria = filter;
    var supportKey = req.headers['supportkey'];
    try {

        if (IS_FILTER_WRONG == "0") {
            mm.executeQuery(`SELECT COUNT(distinct bcm.ID) AS cnt FROM booking_cart_master bcm 
                    INNER JOIN razorpay_webhook_logs rwl ON bcm.RAZ_ORDER_ID = rwl.ORDER_ID 
                    LEFT JOIN booking_cart_details bcd ON bcm.ID = bcd.BOOKING_CART_ID
                    WHERE (bcm.TRANSACTION_ID IS NULL OR bcm.TRANSACTION_ID = ''  OR bcm.TRANSACTION_ID = '0') 
                    AND rwl.EVENT_TYPE = 'payment.captured'` + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get cart count.",
                    });
                } else {
                    mm.executeQuery(`SELECT 
                        bcm.*,
                        COALESCE(SUM(bcd.TOTAL_AMOUNT), 0) as TOTAL_AMOUNT_SUM,
                        COALESCE(SUM(bcd.BOOKING_FEE_TAX), 0) as TOTAL_BOOKING_FEE_TAX,
                        COALESCE(SUM(bcd.BOOKING_FEE), 0) as TOTAL_BOOKING_FEE,
                        COALESCE(SUM(bcd.BASE_AMOUNT), 0) as TOTAL_BASE_AMOUNT
                    FROM booking_cart_master bcm 
                    INNER JOIN razorpay_webhook_logs rwl ON bcm.RAZ_ORDER_ID = rwl.ORDER_ID 
                    LEFT JOIN booking_cart_details bcd ON bcm.ID = bcd.BOOKING_CART_ID
                    WHERE (bcm.TRANSACTION_ID IS NULL OR bcm.TRANSACTION_ID = ''  OR bcm.TRANSACTION_ID = '0') 
                    AND rwl.EVENT_TYPE = 'payment.captured'
                   ` + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get cart information."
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
        } else {
            res.send({
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
            message: "Something went wrong."
        });
    }
}