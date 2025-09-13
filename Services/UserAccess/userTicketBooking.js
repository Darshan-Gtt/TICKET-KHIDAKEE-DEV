const mm = require('../../utilities/globalModule');
const mongoose = require("mongoose");
const venueMaster = require('../../models/venue');
const Razorpay = require("razorpay");
const eventScheduleDetails = require('../../models/eventScheduleDetails');
const eventMaster = require('../../models/event');
const eventVenueDateChanges = require('../../models/eventVenueDateChanges');
const eventResendTicket = require('../../models/eventResendTicket');
const dayjs = require('dayjs');
const customParseFormat = require('dayjs/plugin/customParseFormat');
dayjs.extend(customParseFormat);
const fs = require('fs')
const path = require('path')
const asyncs = require("async")
const moment = require("moment");
const { ObjectId } = require('mongoose').Types;
require('dotenv').config();
const CryptoJS = require('crypto-js')
const eventorganisermappings = require('../../models/eventOrganiserMapping');

const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
});

exports.create = async (req, res) => {
    try {
        const data = req.body;
        const newBooking = new userTicketBooking(data);
        const savedBooking = await newBooking.save();

        if (!savedBooking) {
            res.send({
                code: 400,
                message: "Failed to save userTicketBooking.",
            });
        } else {
            res.send({
                code: 200,
                message: "userTicketBooking information saved successfully."
            });
        }
    } catch (error) {
        console.error(error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.update = async (req, res) => {
    try {
        const { ID, ...data } = req.body;

        if (!ID) {
            return res.send({
                code: 400,
                message: "ID is required for updating.",
            });
        } else {
            const updatedBooking = await userTicketBooking.findByIdAndUpdate(ID, data, { new: true });

            if (!updatedBooking) {
                return res.status(404).json({
                    code: 404,
                    message: "userTicketBooking not found.",
                });
            } else {
                res.send({
                    code: 200,
                    message: "userTicketBooking information updated successfully.",
                });
            }
        }
    } catch (error) {
        console.error(error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.memberGetBookings = async (req, res) => {
    try {
        let {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
            searchFields = []
        } = req.body;

        // Ensure proper integers and non-negative skip
        pageIndex = Math.max(1, parseInt(pageIndex));
        pageSize = Math.max(1, parseInt(pageSize));
        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        let filter = req.body.filter || {};
        // If searchValue is provided, build $or filter
        if (searchValue && Array.isArray(searchFields) && searchFields.length > 0) {
            const searchFilter = {
                $or: searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            filter = { $and: [filter, searchFilter] };
        }

        // Step 1: Get bookings
       /* const totalCount = await userTicketBooking.countDocuments(filter);
        const bookings = await userTicketBooking.find(filter)
            .sort({ [sortKey]: sortOrder })
            .skip(skip)
            .limit(pageSize);

        const enrichedData = [];

        for (const booking of bookings) {
            const schedule = await eventScheduleDetails.findOne({
                EVENT_ID: booking.EVENT_ID,
                VENUE_ID: booking.VENUE_ID,
                SHOW_DATE: booking.SHOW_DATE,
                SHOW_TIME: booking.SHOW_TIME
            });

            const event = await eventMaster.findOne({ _id: booking.EVENT_ID });
            const venue = await venueMaster.findOne({ _id: booking.VENUE_ID });


            if (schedule && event) {
                enrichedData.push({
                    EVENT_ID: booking.EVENT_ID,
                    // BANNER_IMAGE: event.BANNER_IMAGE,
                    EVENT_IMAGE: event.EVENT_IMAGE,
                    SHOW_DATE: schedule.SHOW_DATE,
                    SHOW_TIME: schedule.SHOW_TIME,
                    EVENT_NAME: event.EVENT_NAME,
                    CATEGORY_ID: event.CATEGORY_ID,
                    LANGUAGE_NAMES: event.LANGUAGE_NAMES,
                    GENRE_NAMES: event.GENRE_NAMES,
                    TAGS_NAMES: event.TAGS_NAMES,
                    SUB_CATEGORY_NAME: event.SUB_CATEGORY_NAME,
                    TICKET_PDF: booking.PDF_TICKET_PATH,
                    VENUE_NAME: venue.VENUE_NAME,
                    TOTAL_TICKETS: booking.NUMBERS_OF_SEATS,
                    BOOKING_CODE: booking.BOOKING_CODE,
					BOOKING_STATUS: schedule.BOOKING_STATUS,
                });
            }
        }

        return res.send({
            code: 200,
            message: "success",
            count: totalCount,
            data: enrichedData
        });*/
		
		const allBookings = await userTicketBooking.find(filter).sort({ [sortKey]: sortOrder });
const enrichedData = [];

for (const booking of allBookings) {
    const schedule = await eventScheduleDetails.findOne({
        EVENT_ID: booking.EVENT_ID,
        VENUE_ID: booking.VENUE_ID,
        SHOW_DATE: booking.SHOW_DATE,
        SHOW_TIME: booking.SHOW_TIME
    });

    const event = await eventMaster.findOne({ _id: booking.EVENT_ID });
    const venue = await venueMaster.findOne({ _id: booking.VENUE_ID });

    if (schedule && event) {
        enrichedData.push({
            EVENT_ID: booking.EVENT_ID,
            EVENT_IMAGE: event.EVENT_IMAGE,
            SHOW_DATE: schedule.SHOW_DATE,
            SHOW_TIME: schedule.SHOW_TIME,
            EVENT_NAME: event.EVENT_NAME,
            CATEGORY_ID: event.CATEGORY_ID,
            LANGUAGE_NAMES: event.LANGUAGE_NAMES,
            GENRE_NAMES: event.GENRE_NAMES,
            TAGS_NAMES: event.TAGS_NAMES,
            SUB_CATEGORY_NAME: event.SUB_CATEGORY_NAME,
            TICKET_PDF: booking.PDF_TICKET_PATH,
            VENUE_NAME: venue?.VENUE_NAME || "",
            TOTAL_TICKETS: booking.NUMBERS_OF_SEATS,
            BOOKING_CODE: booking.BOOKING_CODE,
            BOOKING_STATUS: schedule.BOOKING_STATUS
        });
    }
}

// Final pagination
const paginatedData = enrichedData.slice(skip, skip + pageSize);
const totalCount = enrichedData.length;

return res.send({
    code: 200,
    message: "success",
    count: totalCount,
    data: paginatedData
});


    } catch (error) {
        console.error(error);
        return res.status(500).send({
            code: 500,
            message: "Something went wrong"
        });
    }
};

exports.getUserPaymentsDetails = (req, res) => {

    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = req.body.sortKey ? req.body.sortKey : 'utb.ID';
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
            mm.executeQuery('SELECT COUNT(*)cnt from user_ticket_booking utb LEFT join member_master mm on utb.USER_ID=mm.ID where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to get blogLikeMapping count.",
                    });
                }
                else {
                    mm.executeQuery('SELECT utb.ID,utb.USER_ID,EVENT_NAME,SHOW_DATE,NUMBERS_OF_SEATS, CHECK_IN_COUNT,BOOKING_CODE,BOOKING_DATETIME,RAZ_ORDER_ID,TRANSACTION_ID,RAZ_SIGNATURE,PAYMENT_METHOD,PAYMENT_STATUS,PAYMENT_PLATFORM,TOTAL_AMOUNT,AMOUNT,BOOKING_FEE,TAX_AMOUNT,CGSTPrice,SGSTPrice,IGSTPrice,mm.EMAIL_ID USER_EMAIL_ID,mm.NAME USER_NAME,mm.MOBILE_NO USER_MOBILE_NUMBER,TIMESTAMPDIFF(YEAR, mm.BIRTH_DATE, CURDATE()) AS AGE,REFUND_AMOUNT,IS_REFUNDED from user_ticket_booking utb LEFT join member_master mm on utb.USER_ID=mm.ID where 1 ' + criteria, supportKey, async (error, results) => {
                        if (error) {
                            console.log(error);
                            res.send({
                                "code": 400,
                                "message": "Failed to get blogLikeMapping information."
                            });
                        }
                        else {
                            const venueIds = [...new Set(results.map(r => r.VENUE_ID).filter(Boolean))];

                            let venueMap = {};
                            if (venueIds.length > 0) {
                                const venueDocs = await venueMaster.find({ _id: { $in: venueIds } });

                                venueDocs.forEach(doc => {
                                    venueMap[doc._id.toString()] = doc.VENUE_NAME;
                                });
                            }

                            const enrichedResults = results.map(r => ({
                                ...r,
                                VENUE_NAME: venueMap[r.VENUE_ID] || null
                            }));

                            res.send({
                                "code": 200,
                                "message": "success",
                                "count": results1[0].cnt,
                                "data": enrichedResults
                            });


                        }
                    });
                }
            });
        }
        else {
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

exports.addTORefundRequest = async (req, res) => {
    const {

        REFUND_REASON,
        users = [] //here users is expected to be an array of objects with USER_ID, TRANSACTION_ID and REFUND_AMOUNT
    } = req.body;

    const systemDate = mm.getSystemDate();


    const razorpayInstance = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET
    });

    try {
        if (!REFUND_REASON || !Array.isArray(users) || users.length === 0) {
            return res.status(400).send({
                code: 400,
                message: "Missing required fields or empty users array."
            });
        }

        const results = [];

        for (const user of users) {
            const { USER_ID, TRANSACTION_ID, REFUND_AMOUNT, ID } = user;
            if (!TRANSACTION_ID) {
                results.push({
                    USER_ID,
                    status: "failed",
                    message: "Missing  TRANSACTION_ID "
                });
            }
            else {
                try {
                    const paymentDetails = await razorpayInstance.payments.fetch(TRANSACTION_ID);
                    if (paymentDetails.status !== 'captured') {
                        console.log('Cannot refund: Payment is not captured');
                        throw new Error('Cannot refund: Payment is not captured');
                    }

                    const razorRes = await razorpayInstance.payments.refund(TRANSACTION_ID, {
                        amount: parseFloat(REFUND_AMOUNT) * 100, // paisa
                        speed: "optimum"
                    });

                    // Step 2: Update ticket booking DB
                    mm.executeQueryDataAsync('update user_ticket_booking set IS_REFUNDED=?,REFUND_REASON=?,REFUND_REQUESTED_DATETIME=?,CREATED_MODIFIED_DATETIME=?,RAZ_REFUND_ID=? WHERE ', ['P', REFUND_REASON, systemDate, systemDate, razorRes.id, ID], supportKey, (err, result) => {
                        if (err) {
                            results.push({
                                USER_ID,
                                status: "not_found",
                                message: "No booking found for this user."
                            });
                        } else {
                            results.push({
                                USER_ID,
                                status: "success",
                                message: "Refund initiated successfully.",
                                razorpay_refund_id: razorRes.id
                            });
                        }
                    })


                } catch (err) {
                    console.error(`Refund error for USER_ID ${USER_ID}:`, err);
                    results.push({
                        USER_ID,
                        status: "error",
                        message: err?.error?.description || err.message || "Refund failed"
                    });
                }
            }
        }

        return res.status(200).json({
            code: 200,
            message: "Refund processing completed.",
            results
        });

    } catch (error) {
        console.error("Main try-catch error:", error);
        return res.status(500).send({
            code: 500,
            message: "Internal server error."
        });
    }
};

exports.getPaymentDetails = (req, res) => {

    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = req.body.sortKey ? req.body.sortKey : 'utb.ID';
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
            mm.executeQuery('SELECT COUNT(*)cnt from user_ticket_booking utb LEFT join member_master mm on utb.USER_ID=mm.ID WHERE 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get blogLikeMapping count.",
                    });
                }
                else {
                    mm.executeQuery('SELECT EVENT_NAME,SHOW_DATE,NUMBERS_OF_SEATS, CHECK_IN_COUNT,BOOKING_CODE,BOOKING_DATETIME,RAZ_ORDER_ID,TRANSACTION_ID,RAZ_SIGNATURE,PAYMENT_METHOD,PAYMENT_STATUS,PAYMENT_PLATFORM,TOTAL_AMOUNT,AMOUNT,BOOKING_FEE,TAX_AMOUNT,CGSTPrice,SGSTPrice,IGSTPrice,mm.EMAIL_ID,mm.NAME,mm.MOBILE_NO,TIMESTAMPDIFF(YEAR, mm.BIRTH_DATE, CURDATE()) AS AGE from user_ticket_booking utb LEFT join member_master mm on utb.USER_ID=mm.ID WHERE 1 ' + criteria, supportKey, async (error, results) => {
                        if (error) {
                            console.log(error);
                            res.send({
                                "code": 400,
                                "message": "Failed to get blogLikeMapping information."
                            });
                        }
                        else {
                            const venueIds = [...new Set(results.map(r => r.VENUE_ID).filter(Boolean))];

                            let venueMap = {};
                            if (venueIds.length > 0) {
                                const venueDocs = await venueMaster.find({ _id: { $in: venueIds } });

                                venueDocs.forEach(doc => {
                                    venueMap[doc._id.toString()] = doc.VENUE_NAME;
                                });
                            }

                            const enrichedResults = results.map(r => ({
                                ...r,
                                VENUE_NAME: venueMap[r.VENUE_ID] || null
                            }));

                            res.send({
                                "code": 200,
                                "message": "success",
                                "count": results1[0].cnt,
                                "data": enrichedResults
                            });


                        }
                    });
                }
            });
        }
        else {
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

exports.getDetails = (req, res) => {
    try {
        const ID = req.body.ID
        var supportKey = req.headers['supportkey'];
        mm.executeQueryData('select * from user_ticket_booking where 1 AND ID=?', [ID], supportKey, (error, results) => {
            if (error) {
                console.log(error);
                res.send({
                    "code": 400,
                    "message": "Failed to get form information..."
                });
            }
            else {
                res.send({
                    code: 200,
                    message: "success",
                    data: results,
                });
            }
        });



    } catch (error) {
        console.error(error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.memberGetBookings = async (req, res) => {
    try {
        var supportKey = req.headers['supportkey'];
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
        let criteria = '';

        if (pageIndex === '' && pageSize === '')
            criteria = filter + " order by " + sortKey + " " + sortValue;
        else
            criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;

        const connection = await mm.openConnectionAwait();
        const count = await mm.executeDMLPromise(`SELECT count(*) as cnt FROM  user_ticket_booking WHERE 1 ` + filter, [], supportKey, connection);
        const allBookings = await mm.executeDMLPromise(`SELECT * FROM  user_ticket_booking WHERE 1 ` + filter, [], supportKey, connection);
        await mm.commitConnectionAwait(connection);
        const enrichedData = [];

        for (const booking of allBookings) {
            const schedule = await eventScheduleDetails.findOne({ _id: booking.EVENT_SCHEDULE_DETAILS_ID });
            const event = await eventMaster.findOne({ _id: booking.EVENT_ID });
            const venue = await venueMaster.findOne({ _id: booking.VENUE_ID });
            if (schedule && event) {
                enrichedData.push({
                    EVENT_ID: booking.EVENT_ID,
                    EVENT_IMAGE: event.EVENT_IMAGE,
                    SHOW_DATE: schedule.SHOW_DATE,
                    SHOW_TIME: schedule.SHOW_TIME,
                    EVENT_NAME: event.EVENT_NAME,
                    CATEGORY_ID: event.CATEGORY_ID,
                    LANGUAGE_NAMES: event.LANGUAGE_NAMES,
                    GENRE_NAMES: event.GENRE_NAMES,
                    TAGS_NAMES: event.TAGS_NAMES,
                    SUB_CATEGORY_NAME: event.SUB_CATEGORY_NAME,
                    TICKET_PDF: booking.PDF_TICKET_PATH,
                    VENUE_NAME: venue?.VENUE_NAME || "",
                    TOTAL_TICKETS: booking.NUMBERS_OF_SEATS,
                    BOOKING_CODE: booking.BOOKING_CODE,
                    BOOKING_STATUS: schedule.BOOKING_STATUS
                });
            }
        }


        return res.send({
            code: 200,
            message: "success",
            count: count[0].cnt,
            data: enrichedData
        });


    } catch (error) {
        console.error(error);
        return res.status(500).send({
            code: 500,
            message: "Something went wrong"
        });
    }
};

exports.updateCheckInByBookingCode = async (req, res) => {
    try {
        const { BOOKING_CODE, CHECK_IN_COUNT = 0, CHECK_IN_STATUS, CHECK_IN_USER_ID = 0 } = req.body;

        if (!BOOKING_CODE) {
            return res.send({
                code: 400,
                message: "BOOKING_CODE is required.",
            });
        }

        mm.executeQueryData('SELECT * FROM user_ticket_booking WHERE BOOKING_CODE=?', [BOOKING_CODE], 'supportKey', (error, existingBooking) => {
            if (error) {
                return res.send({
                    code: 400,
                    message: "failed to get data",
                });
            }
            else {
                if (!existingBooking) {
                    return res.send({
                        code: 404,
                        message: "No booking found with the provided BOOKING_CODE.",
                    });
                }
                const currentCount = parseInt(existingBooking.CHECK_IN_COUNT || "0", 10);
                const newCount = parseInt(CHECK_IN_COUNT || "0", 10);
                const totalCount = currentCount + newCount;

                const totalSeats = parseInt(existingBooking.NUMBERS_OF_SEATS || "0", 10);
                let statusToUpdate = CHECK_IN_STATUS || existingBooking.CHECK_IN_STATUS || "P";

                if (totalCount === totalSeats) {
                    statusToUpdate = "C";
                }

                var updatePayload = ''
                if (!existingBooking.CHECK_IN_INITIATE) {
                    updatePayload = ` ,CHECK_IN_INITIATE='${mm.getSystemDate()}'`;
                }

                mm.executeQueryData(`update user_ticket_booking set CHECK_IN_COUNT=?,CHECK_IN_UPDATED_DATETIME=?,CHECK_IN_STATUS=?,CHECK_IN_USER_ID=? ${updatePayload} WHERE ID=?`, [totalCount.toString(), mm.getSystemDate(), statusToUpdate, CHECK_IN_USER_ID, existingBooking[0].ID], 'supportKey', (error, result) => {
                    if (error) {
                        console.log(error)
                        return res.send({
                            code: 400,
                            message: "failed to get data",
                        });
                    }
                    else {

                        res.send({
                            code: 200,
                            message: "Check-in details updated successfully.",
                            data: {
                                BOOKING_CODE,
                                CHECK_IN_COUNT: totalCount,
                                CHECK_IN_STATUS: statusToUpdate,
                            }
                        });

                    }
                })



            }
        })




    } catch (error) {
        console.error(error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.refundBaseAmount21 = async (req, res) => {

    const connection = mm.openConnection()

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

        mm.executeDML('select * from user_ticket_booking where ID=?', [ID], supportKey, connection, async (err, data) => {
            if (err) {
                console.log(err)
                mm.rollbackConnection(connection)
                res.send({
                    code: 400,
                    message: "failed to update details",
                });
            }
            else {
                const FORMATTED_DATE = date.toLocaleString('en-GB', options);
                if (data[0].TRANSACTION_ID && data[0].AMOUNT) {
                    let couponDiscount = data[0].DISCOUNT;
                    let membershipDiscount = data[0].DISCOUNT_AMOUNT ? data[0].DISCOUNT_AMOUNT : 0;
                    let refAmount = data[0].AMOUNT - membershipDiscount - couponDiscount;

                    if (refAmount <= 0) {
                        return res.send({
                            code: 400,
                            message: "Refund amount is zero or negative after discounts."
                        });
                    }
                    try {
                        const refundAmount = Math.round(Number(refAmount) * 100); // ✅ convert ₹ to paise
                        const refund = await razorpay.payments.refund(data[0].TRANSACTION_ID, {
                            amount: refundAmountPaise,
                            notes: { reason: REASON }
                        });
                        if (refund.entity === 'refund') {
                            var PAYMENT_METHOD = data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                            mm.executeDML(`update user_ticket_booking set IS_REFUNDED=?,REFUND_AMOUNT=?,REFUND_REASON=?,REFUND_REQUESTED_DATETIME=?,RAZ_REFUND_ID=? WHERE ID=?`, ['I', refAmount, REASON, mm.getSystemDate(), refund.id, data[0].ID], supportKey, connection, (err, results) => {
                                if (err) {
                                    console.log(err)
                                    mm.rollbackConnection(connection)
                                    res.send({
                                        code: 400,
                                        message: "failed to update details",
                                    });
                                }
                                else {
                                    mm.executeDML(`update event_ticket_bokking_details set PAYMENT_METHOD=?,REFUNDED_DATE=?,REFUNDED_AMOUNT=? WHERE BOOKING_ID=?`, [PAYMENT_METHOD, mm.getSystemDate(), refAmount, ID], supportKey, connection, (err, results) => {
                                        if (err) {
                                            console.log(err)
                                            mm.rollbackConnection(connection)
                                            res.send({
                                                code: 400,
                                                message: "failed to update details",
                                            });
                                        }
                                        else {
                                            mm.executeDML(`select * from event_ticket_bokking_details  WHERE BOOKING_ID=?`, [ID], supportKey, connection, (err, results) => {
                                                if (err) {
                                                    console.log(err)
                                                    mm.rollbackConnection(connection)
                                                    res.send({
                                                        code: 400,
                                                        message: "failed to update details",
                                                    });
                                                }
                                                else {
                                                    mm.executeDML(`select * from member_email_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [results[0].USER_ID], supportKey, connection, (err, results1) => {
                                                        if (err) {
                                                            console.log(err)
                                                            mm.rollbackConnection(connection)
                                                            res.send({
                                                                code: 400,
                                                                message: "failed to update details",
                                                            });
                                                        }
                                                        else {
                                                            mm.executeDML(`select * from member_whatsapp_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [results[0].USER_ID], supportKey, connection, (err, results2) => {
                                                                if (err) {
                                                                    console.log(err)
                                                                    mm.rollbackConnection(connection)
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
                                                                            '2': `"${refAmount.toString()}"`,
                                                                            '3': FORMATTED_DATE,
                                                                            '4': data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                        })
                                                                        if (USER_MOBILE_NUMBER) {
                                                                            mm.sendWASMS(USER_MOBILE_NUMBER, BODY, CONTENTSID, results[0].EVENT_NAME, results[0].VENUE_NAME, data[0].SHOW_DATE, data[0].SHOW_TIME, data[0].USER_ID, (error, resultswsms) => {
                                                                                if (error) {
                                                                                    console.error("Error sending Message:", error);
                                                                                }
                                                                                else {
                                                                                    console.log("Message sent successfully:", resultswsms);
                                                                                }
                                                                            })
                                                                        }
                                                                        // var wBparams = [
                                                                        //     {
                                                                        //         "type": "text",
                                                                        //         "text": BOOKING_CODE
                                                                        //     },
                                                                        //     {
                                                                        //         "type": "text",
                                                                        //         "text": data[0].AMOUNT.toString()
                                                                        //     },
                                                                        //     {
                                                                        //         "type": "text",
                                                                        //         "text": FORMATTED_DATE
                                                                        //     },
                                                                        //     {
                                                                        //         "type": "text",
                                                                        //         "text": data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                        //     }
                                                                        // ]

                                                                        // var wparams = [
                                                                        //     {
                                                                        //         "type": "body",
                                                                        //         "parameters": wBparams
                                                                        //     }
                                                                        // ]
                                                                        // if (USER_MOBILE_NUMBER) {
                                                                        //     mm.sendWAToolSMS(USER_MOBILE_NUMBER, "refund_processed_notification", wparams, 'en', (error, resultswsms) => {
                                                                        //         if (error) {
                                                                        //             console.log(error)
                                                                        //         }
                                                                        //         else {
                                                                        //             console.log("Message sent successfully")
                                                                        //         }
                                                                        //     })
                                                                        // }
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
                            mm.rollbackConnection(connection)
                            res.send({
                                code: 400,
                                message: refund.error.description,
                            });
                        }
                    } catch (refundErr) {
                        console.error("Refund error:", refundErr);
                        mm.rollbackConnection(connection)
                        res.send({
                            code: 400,
                            message: refundErr.error?.description || "Failed to process refund",
                        });
                    }
                }
                else {
                    mm.rollbackConnection(connection)
                    res.send({
                        code: 400,
                        message: "Transaction id and amount not found ",
                    });
                }
            }
        })
    } catch (error) {
        console.error("error", error);
        mm.rollbackConnection(connection)
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.refundFullAmount = async (req, res) => {

    const connection = mm.openConnection()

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

        mm.executeDML('select * from user_ticket_booking where ID=?', [ID], supportKey, connection, async (err, data) => {
            if (err) {
                console.log(err)
                mm.rollbackConnection(connection)
                res.send({
                    code: 400,
                    message: "failed to update details",
                });
            }
            else {
                const FORMATTED_DATE = date.toLocaleString('en-GB', options);

                if (data[0].TRANSACTION_ID && data[0].TOTAL_AMOUNT > 0) {
                    try {
                        //const refundAmount = parseFloat(Number(data[0].TOTAL_AMOUNT) * 100); // convert ₹ to paise
						const refundAmount = Math.round(Number(data[0].TOTAL_AMOUNT) * 100);
                        const refund = await razorpay.payments.refund(data[0].TRANSACTION_ID, {
                            amount: refundAmount,
                            notes: {
                                reason: REASON
                            }
                        });
                        if (refund.entity === 'refund') {

                            mm.executeDML(`update user_ticket_booking set IS_REFUNDED=?,REFUND_AMOUNT=?,REFUND_REASON=?,REFUND_REQUESTED_DATETIME=?,RAZ_REFUND_ID=? WHERE ID=?`, ['I', data[0].TOTAL_AMOUNT, REASON, mm.getSystemDate(), refund.id, data[0].ID], supportKey, connection, (err, results) => {
                                if (err) {
                                    console.log(err)
                                    mm.rollbackConnection(connection)
                                    res.send({
                                        code: 400,
                                        message: "failed to update details",
                                    });
                                }
                                else {
                                    mm.executeDML(`update event_ticket_bokking_details set PAYMENT_METHOD=?,REFUNDED_DATE=?,REFUNDED_AMOUNT=? WHERE BOOKING_ID=?`, [data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online', mm.getSystemDate(), data[0].TOTAL_AMOUNT.toString(), ID], supportKey, connection, (err, results) => {
                                        if (err) {
                                            console.log(err)
                                            mm.rollbackConnection(connection)
                                            res.send({
                                                code: 400,
                                                message: "failed to update details",
                                            });
                                        }
                                        else {
                                            mm.executeDML(`select * from event_ticket_bokking_details  WHERE BOOKING_ID=?`, [ID], supportKey, connection, (err, results) => {
                                                if (err) {
                                                    console.log(err)
                                                    mm.rollbackConnection(connection)
                                                    res.send({
                                                        code: 400,
                                                        message: "failed to update details",
                                                    });
                                                }
                                                else {
                                                    mm.executeDML(`select * from member_email_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [data[0].USER_ID], supportKey, connection, (err, results1) => {
                                                        if (err) {
                                                            console.log(err)
                                                            mm.rollbackConnection(connection)
                                                            res.send({
                                                                code: 400,
                                                                message: "failed to update details",
                                                            });
                                                        }
                                                        else {
                                                            mm.executeDML(`select * from member_whatsapp_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [data[0].USER_ID], supportKey, connection, (err, results2) => {
                                                                if (err) {
                                                                    console.log(err)
                                                                    mm.rollbackConnection(connection)
                                                                    res.send({
                                                                        code: 400,
                                                                        message: "failed to update details",
                                                                    });
                                                                }
                                                                else {

                                                                    if (results1.length > 0) {
                                                                        //mm.sendDynamicEmail(11, results[0].ID, 'supportkey')
                                                                    }

                                                                    if (results2.length > 0) {
                                                                        var CONTENTSID = 'HXea7e5dba6c6ccaaafe15a629b01ea262'
                                                                        var BODY = JSON.stringify({
                                                                            '1': BOOKING_CODE,
                                                                            '2': `"${data[0].TOTAL_AMOUNT.toString()}"`,
                                                                            '3': FORMATTED_DATE,
                                                                            '4': data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                        })
                                                                        console.log("BODY", BODY)
                                                                        if (USER_MOBILE_NUMBER) {

                                                                            /*mm.sendWASMS(USER_MOBILE_NUMBER, BODY, CONTENTSID, results[0].EVENT_NAME, results[0].VENUE_NAME, data[0].SHOW_DATE, data[0].SHOW_TIME, data[0].USER_ID, (error, resultswsms) => {
                                                                                if (error) {
                                                                                    console.error("Error sending Message:", err);
                                                                                }
                                                                                else {

                                                                                    console.log("Message sent successfully:", resultswsms);
                                                                                }
                                                                            })*/
                                                                        }

                                                                        // var wBparams = [
                                                                        //     {
                                                                        //         "type": "text",
                                                                        //         "text": BOOKING_CODE
                                                                        //     },
                                                                        //     {
                                                                        //         "type": "text",
                                                                        //         "text": data[0].TOTAL_AMOUNT.toString()
                                                                        //     },
                                                                        //     {
                                                                        //         "type": "text",
                                                                        //         "text": FORMATTED_DATE
                                                                        //     },
                                                                        //     {
                                                                        //         "type": "text",
                                                                        //         "text": data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                        //     }
                                                                        // ]

                                                                        // var wparams = [
                                                                        //     {
                                                                        //         "type": "body",
                                                                        //         "parameters": wBparams
                                                                        //     }
                                                                        // ]
                                                                        // if (USER_MOBILE_NUMBER) {
                                                                        //     mm.sendWAToolSMS(USER_MOBILE_NUMBER, "refund_processed_notification", wparams, 'en', (error, resultswsms) => {
                                                                        //         if (error) {
                                                                        //             console.log(error)
                                                                        //         }
                                                                        //         else {
                                                                        //             console.log("Message sent successfully")
                                                                        //         }
                                                                        //     })
                                                                        // }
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
                            mm.rollbackConnection(connection)
                            res.send({
                                code: 400,
                                message: refund.error.description,
                            });
                        }
                    } catch (refundErr) {
                        console.error("Refund error:", refundErr);
                        mm.rollbackConnection(connection)
                        res.send({
                            code: 400,
                            message: refundErr.error?.description || "Failed to process refund",
                        });
                    }
                }
                else {
                    mm.rollbackConnection(connection)
                    res.send({
                        code: 400,
                        message: "Transaction id and amount not found ",
                    });
                }
            }
        })
    } catch (error) {
        console.error("error", error);
        mm.rollbackConnection(connection)
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.emailChangedVenue3333 = (req, res) => {
    var supportKey = req.headers['supportkey'];
    var DATA = req.body.DATA
    var IS_DATE_CHANGES = req.body.IS_DATE_CHANGES
    var REMARK = req.body.REMARK
    var TYPE = req.body.TYPE
    try {
        asyncs.eachSeries(DATA, async function iteratorOverElems(element, innercallback) {

            var EVENT_NAME = await eventMaster.findById(element.EVENT_ID).select('EVENT_NAME')
            var VENUE_NAME = await venueMaster.findById(element.VENUE_ID).select('VENUE_NAME')
            var ShowDateTime = `${element.SHOW_DATE} ${element.SHOW_TIME}`
            const date = new Date(ShowDateTime);
            const options = {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: true
            };
            const FORMATED_DATE = date.toLocaleString('en-US', options).replace(',', '');
            var data = {
                DATE: mm.getSystemDate(),
                USER_TICKET_BOOKING_ID: element._id,
                USER_NAME: element.USER_NAME,
                USER_ID: element.USER_ID,
                EMAIL_ID: element.USER_EMAIL_ID,
                REMARK: REMARK,
                PDF_URL: `${element.TRANSACTION_ID}.pdf`,
                EVENT_ID: element.EVENT_ID,
                EVENT_NAME: JSON.stringify(EVENT_NAME.EVENT_NAME),
                VENUE_ID: element.VENUE_ID,
                VENUE_NAME: VENUE_NAME.VENUE_NAME,
                CHANGED_date: IS_DATE_CHANGES ? ShowDateTime : null,
                BOOKING_CODE: element.BOOKING_CODE,
                BOOKING_DATETIME: element.BOOKING_DATETIME,
                TRANSACTION_ID: element.TRANSACTION_ID,
                IS_VENUE_CHANGES: IS_DATE_CHANGES == true ? false : true,
                USER_MOBILE_NO: element.USER_MOBILE_NUMBER,
            }
            mm.executeQueryData('select * from  event_ticket_bokking_details where BOOKING_ID=?', [element._id], 'supportKey', (error, results) => {
                if (error) {
                    console.error("Error sending Message:", error);
                }
                else {
                    if (results.length > 0) {
                        mm.executeQueryData('UPDATE event_ticket_bokking_details SET  VENUE_NAME=?, SHOW_DATE_TIME=?, EMAIL_ID=?,MOBILE_NUMBER=? WHERE  ID=?', [VENUE_NAME.VENUE_NAME, FORMATED_DATE, element.USER_EMAIL_ID, element.USER_MOBILE_NUMBER, results[0].ID], 'supportKey', (error, results1) => {
                            if (error) {
                                console.error("Error sending Message:", error);
                            }
                            else {
                                const formattedDateTime = element.BOOKING_DATETIME
                                var IS_VENUE_CHANGES = IS_DATE_CHANGES == true ? false : true
                                mm.executeQueryData('INSERT INTO event_venue_date_changes (DATE, USER_TICKET_BOOKING_ID, USER_NAME, USER_ID, EMAIL_ID, REMARK, EVENT_ID, EVENT_NAME, VENUE_ID, VENUE_NAME, BOOKING_CODE, BOOKING_DATETIME, TRANSACTION_ID, USER_MOBILE_NO,  CLIENT_ID,IS_VENUE_CHANGES) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [mm.getSystemDate(), element._id, element.USER_NAME, element.USER_ID, element.USER_EMAIL_ID, REMARK, element.EVENT_ID, JSON.stringify(EVENT_NAME.EVENT_NAME), element.VENUE_ID, VENUE_NAME.VENUE_NAME, element.BOOKING_CODE, formattedDateTime, element.TRANSACTION_ID, element.USER_MOBILE_NUMBER, 1, IS_VENUE_CHANGES], 'supportKey', (error, results1) => {
                                    if (error) {
                                        console.error("Error sending Message:", error);
                                        return reject(error);
                                    }
                                    else {
                                        mm.executeQueryData('select * from member_email_preferences where TICKET_DOWNLOAD_LINK=1 and MEMBER_ID=?;', element.USER_ID, 'supportKey', (error, results2) => {
                                            if (error) {
                                                console.error("Error sending Message:", error);
                                                return reject(error);
                                            }
                                            else {
                                                mm.executeQueryData('select * from member_whatsapp_preferences WHERE TICKET_DOWNLOAD_LINK=1 and MEMBER_ID=?', element.USER_ID, 'supportKey', (error, results3) => {
                                                    if (error) {
                                                        console.error("Error sending Message:", error);
                                                        return reject(error);
                                                    }
                                                    else {

                                                        if (IS_DATE_CHANGES == true) {
                                                            var CONTENTSID = 'HX5e4720df42d57a412822d9896e0bd71a'
                                                            var BODY = JSON.stringify({
                                                                '1': results[0].EVENT_NAME,
                                                                '2': results[0].SHOW_DATE_TIME,
                                                                '3': FORMATED_DATE,
                                                                '4': results[0].VENUE_NAME,
                                                                '5': results[0].BOOKING_CODE
                                                            })
                                                            // var wBparams = [
                                                            //     {
                                                            //         "type": "text",
                                                            //         "text": results[0].EVENT_NAME
                                                            //     },
                                                            //     {
                                                            //         "type": "text",
                                                            //         "text": results[0].SHOW_DATE_TIME
                                                            //     },
                                                            //     {
                                                            //         "type": "text",
                                                            //         "text": FORMATED_DATE
                                                            //     },
                                                            //     {
                                                            //         "type": "text",
                                                            //         "text": results[0].VENUE_NAME
                                                            //     }
                                                            // ]

                                                            // var wparams = [
                                                            //     {
                                                            //         "type": "body",
                                                            //         "parameters": wBparams
                                                            //     }
                                                            // ]

                                                            function formatTime(t) {
                                                                let [time, mod] = t.split(' ');
                                                                let [h, m] = time.split(':');
                                                                h = (mod === 'PM' && h !== '12') ? +h + 12 : (mod === 'AM' && h === '12') ? '00' : h.padStart(2, '0');
                                                                return `${h}:${m}:00`;
                                                            }
                                                            var SHOW_TIME = formatTime(element.SHOW_TIME)
                                                            if (TYPE == 'E') {
                                                                if (element.USER_EMAIL_ID && results2.length>0) {
                                                                    mm.sendDynamicEmail(2, results[0].ID, "supportkey")
                                                                }
                                                            }
                                                            else if (TYPE == 'W') {
                                                                if (element.USER_MOBILE_NUMBER) {
                                                                    mm.sendWASMS(element.USER_MOBILE_NUMBER, BODY, CONTENTSID, results[0].EVENT_NAME, element.VENUE_ID, element.SHOW_DATE, SHOW_TIME, element.USER_ID, (error, resultswsms) => {
                                                                        if (error) {
                                                                            console.error("Error sending Message:", error);
                                                                        }
                                                                        else {
                                                                            console.log("Message sent successfully:", resultswsms);
                                                                        }
                                                                    })
                                                                }
                                                                // if (element.USER_MOBILE_NUMBER && results3.length>0) {
                                                                //     mm.sendWAToolSMS(parseInt(element.USER_MOBILE_NUMBER), "show_datetime_change_notification", wparams, 'en', (error, resultswsms) => {
                                                                //         if (error) {
                                                                //             console.log(error)
                                                                //         }
                                                                //         else {
                                                                //             console.log("Message sent successfully")
                                                                //         }
                                                                //     })
                                                                // }
                                                            }
                                                            else {
                                                                if (element.USER_EMAIL_ID && results2.length>0)  {
                                                                    mm.sendDynamicEmail(2, results[0].ID, "supportkey")
                                                                }
                                                                if (element.USER_MOBILE_NUMBER) {
                                                                    mm.sendWASMS(element.USER_MOBILE_NUMBER, BODY, CONTENTSID, results[0].EVENT_NAME, results[0].VENUE_NAME, element.SHOW_DATE, SHOW_TIME, element.USER_ID, (error, resultswsms) => {
                                                                        if (error) {
                                                                            console.error("Error sending Message:", error);
                                                                        }
                                                                        else {
                                                                            console.log("Message sent successfully:", resultswsms);
                                                                        }
                                                                    })
                                                                }
                                                                // if (element.USER_MOBILE_NUMBER && results3.length>0) {
                                                                //     mm.sendWAToolSMS(parseInt(element.USER_MOBILE_NUMBER), "show_datetime_change_notification", wparams, 'en', (error, resultswsms) => {
                                                                //         if (error) {
                                                                //             console.log(error)
                                                                //         }
                                                                //         else {
                                                                //             console.log("Message sent successfully")
                                                                //         }
                                                                //     })
                                                                // }
                                                            }

                                                        }
                                                        else {
                                                            // var CONTENTSID = 'HX5e4720df42d57a412822d9896e0bd71a'
                                                            // var BODY = JSON.stringify({
                                                            //     '1': results[0].EVENT_NAME,
                                                            //     '2': results[0].SHOW_DATE_TIME,
                                                            //     '3': results[0].SHOW_DATE_TIME,
                                                            //     '4': element.VENUE_NAME,
                                                            //     '5': results[0].BOOKING_CODE
                                                            // })

                                                            var wBparams = [
                                                                {
                                                                    "type": "text",
                                                                    "text": results[0].EVENT_NAME
                                                                },
                                                                {
                                                                    "type": "text",
                                                                    "text": results[0].SHOW_DATE_TIME
                                                                },
                                                                {
                                                                    "type": "text",
                                                                    "text": FORMATED_DATE
                                                                },
                                                                {
                                                                    "type": "text",
                                                                    "text": results[0].VENUE_NAME
                                                                }
                                                            ]

                                                            var wparams = [
                                                                {
                                                                    "type": "body",
                                                                    "parameters": wBparams
                                                                }
                                                            ]
                                                            if (TYPE == 'E') {
                                                                if (element.USER_EMAIL_ID && results2.length>0) {
                                                                    mm.sendDynamicEmail(3, results[0].ID, "supportkey")
                                                                }
                                                            }
                                                            else if (TYPE == 'W') {
                                                                if (element.USER_MOBILE_NUMBER) {
                                                                    mm.sendWASMS(element.USER_MOBILE_NUMBER, BODY, CONTENTSID, results[0].EVENT_NAME, element.VENUE_NAME, element.SHOW_DATE, SHOW_TIME, element.USER_ID, (error, resultswsms) => {
                                                                        if (error) {
                                                                            console.error("Error sending Message:", err);
                                                                        }
                                                                        else {
                                                                            console.log("Message sent successfully:", resultswsms);
                                                                        }
                                                                    })
                                                                }
                                                                // if (element.USER_MOBILE_NUMBER && results3.length>0) {
                                                                //     mm.sendWAToolSMS(parseInt(element.USER_MOBILE_NUMBER), "show_datetime_change_notification", wparams, 'en', (error, resultswsms) => {
                                                                //         if (error) {
                                                                //             console.log(error)
                                                                //         }
                                                                //         else {
                                                                //             console.log("Message sent successfully")
                                                                //         }
                                                                //     })
                                                                // }
                                                            }
                                                            else {
                                                                if (element.USER_EMAIL_ID && results2.length>0) {
                                                                    mm.sendDynamicEmail(3, results[0].ID, "supportkey")
                                                                }
                                                                if (element.USER_MOBILE_NUMBER) {
                                                                    mm.sendWASMS(element.USER_MOBILE_NUMBER, BODY, CONTENTSID, results[0].EVENT_NAME, element.VENUE_NAME, element.SHOW_DATE, SHOW_TIME, element.USER_ID, (error, resultswsms) => {
                                                                        if (error) {
                                                                            console.error("Error sending Message:", err);
                                                                        }
                                                                        else {
                                                                            console.log("Message sent successfully:", resultswsms);
                                                                        }
                                                                    })
                                                                }
                                                                // if (element.USER_MOBILE_NUMBER && results3.length>0) {
                                                                //     mm.sendWAToolSMS(parseInt(element.USER_MOBILE_NUMBER), "show_datetime_change_notification", wparams, 'en', (error, resultswsms) => {
                                                                //         if (error) {
                                                                //             console.log(error)
                                                                //         }
                                                                //         else {
                                                                //             console.log("Message sent successfully")
                                                                //         }
                                                                //     })
                                                                // }
                                                            }
                                                        }
                                                        console.log("sucess")
                                                    }
                                                })

                                            }
                                        })

                                    }
                                })
                            }
                        })
                    }
                    else {
                        console.log("sucess")
                    }

                }
            })
        }, function subCb(error) {
            if (error) {
                console.log(error)
                res.send({
                    "code": 400,
                    "message": "Failed to send message"
                });
            } else {
                res.send({
                    "code": 200,
                    "message": "Send sucessfully",
                });
            }
        });
    } catch (error) {
        console.error(error);
        return res.status(500).send({
            code: 500,
            message: "Something went wrong"
        });
    }
};

exports.resentTicket = (req, res) => {
    var supportKey = req.headers['supportkey'];
    var DATA = req.body.DATA
    var REMARK = req.body.REMARK
    var TYPE = req.body.TYPE
    try {
        asyncs.eachSeries(DATA, async function iteratorOverElems(element, innercallback) {
            var EVENT_NAME = await eventMaster.findById(element.EVENT_ID).select('EVENT_NAME')
            var VENUE_NAME = await venueMaster.findById(element.VENUE_ID).select('VENUE_NAME')
            var ShowDateTime = `${element.SHOW_DATE} ${element.SHOW_TIME}`
            const date = new Date(ShowDateTime);
            const options = {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: true
            };
            const FORMATED_DATE = date.toLocaleString('en-US', options).replace(',', '');

            var data = {
                DATE: mm.getSystemDate(),
                USER_TICKET_BOOKING_ID: element._id,
                USER_NAME: element.USER_NAME,
                USER_ID: element.USER_ID,
                EMAIL_ID: element.USER_EMAIL_ID,
                REMARK: REMARK,
                PDF_URL: `${element.TRANSACTION_ID}.pdf`,
                EVENT_ID: element.EVENT_ID,
                EVENT_NAME: JSON.stringify(EVENT_NAME.EVENT_NAME),
                VENUE_ID: element.VENUE_ID,
                VENUE_NAME: VENUE_NAME.VENUE_NAME,
                BOOKING_CODE: element.BOOKING_CODE,
                BOOKING_DATETIME: element.BOOKING_DATETIME,
                TRANSACTION_ID: element.TRANSACTION_ID,
                USER_MOBILE_NO: element.USER_MOBILE_NUMBER,
            }

            mm.executeQueryData('select * from event_ticket_bokking_details where BOOKING_ID=?', [element._id], 'supportKey', (error, results) => {
                if (error) {
                    console.error("Error sending Message:", error);
                    return reject(error);
                }
                else {
                    if (results.length > 0) {
                        mm.executeQueryData('update event_ticket_bokking_details set EMAIL_ID=? Where BOOKING_ID=?', [element.USER_EMAIL_ID, element._id], 'supportKey', (error, results1) => {
                            if (error) {
                                console.error("Error sending Message:", error);
                                return reject(error);
                            }
                            else {
                                const date = new Date(element.BOOKING_DATETIME);

                                const pad = (n) => String(n).padStart(2, '0');

                                const year = date.getFullYear();
                                const month = pad(date.getMonth() + 1);
                                const day = pad(date.getDate());

                                const hours = pad(date.getHours());
                                const minutes = pad(date.getMinutes());
                                const seconds = pad(date.getSeconds());

                                const formattedDateTime = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
                                mm.executeQueryData('INSERT INTO event_resend_ticket (DATE, USER_TICKET_BOOKING_ID, USER_NAME, USER_ID, EMAIL_ID, REMARK, EVENT_ID, EVENT_NAME, VENUE_ID, VENUE_NAME, BOOKING_CODE, BOOKING_DATETIME, TRANSACTION_ID, USER_MOBILE_NO,  CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [mm.getSystemDate(), element._id, element.USER_NAME, element.USER_ID, element.USER_EMAIL_ID, REMARK, element.EVENT_ID, JSON.stringify(EVENT_NAME.EVENT_NAME), element.VENUE_ID, VENUE_NAME.VENUE_NAME, element.BOOKING_CODE, formattedDateTime, element.TRANSACTION_ID, element.USER_MOBILE_NUMBER, 1], 'supportKey', (error, results1) => {
                                    if (error) {
                                        console.error("Error sending Message:", error);
                                        return reject(error);
                                    }
                                    else {
                                        mm.executeQueryData('select * from member_email_preferences where BOOKING_CONFIRMATION=1 and MEMBER_ID=?;', element.USER_ID, 'supportKey', (error, results2) => {
                                            if (error) {
                                                console.error("Error sending Message:", error);
                                                return reject(error);
                                            }
                                            else {

                                                mm.executeQueryData('select * from member_whatsapp_preferences WHERE BOOKING_CONFIRMATION=1 and MEMBER_ID=?', element.USER_ID, 'supportKey', (error, results3) => {
                                                    if (error) {
                                                        console.error("Error sending Message:", error);
                                                        return reject(error);
                                                    }
                                                    else {

                                                        const inputDate = new Date(element.SHOW_DATE);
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
                                                        const formattedDate = inputDate.toLocaleDateString('en-GB', options);
                                                        var CONTENTSID = 'HXeecc9a2c818010e540036d5b98c70ddb'
                                                        var BODY = JSON.stringify({
                                                            '1': results[0].EVENT_NAME,
                                                            '2': formattedDate,
                                                            '3': element.SHOW_TIME,
                                                            '4': results[0].VENUE_NAME,
                                                            '5': `${results[0].NUMBERS_OF_SEATS}`,
                                                            '6': results[0].SEAT_NUMBER.replace('<br>', ','),
                                                            '7': `${results[0].TOTAL_AMOUNT}` ? `${results[0].TOTAL_AMOUNT}` : '1',
                                                            '8': `/myticket?bookingcode=${encryptValue(results[0].BOOKING_CODE)}&amp;userid=${encryptValue(results[0].USER_ID)}`,
                                                        })

                                                        var wBparams = [
                                                            {
                                                                "type": "text",
                                                                "text": results[0].EVENT_NAME
                                                            },
                                                            {
                                                                "type": "text",
                                                                "text": formattedDate
                                                            },
                                                            {
                                                                "type": "text",
                                                                "text": element.SHOW_TIME
                                                            },
                                                            {
                                                                "type": "text",
                                                                "text": results[0].VENUE_NAME
                                                            },
                                                            {
                                                                "type": "text",
                                                                "text": `${results[0].NUMBERS_OF_SEATS}`
                                                            },
                                                            {
                                                                "type": "text",
                                                                "text": results[0].SEAT_NUMBER.replace('<br>', ','),
                                                            },
                                                            {
                                                                "type": "text",
                                                                "text": `${results[0].TOTAL_AMOUNT}` ? `${results[0].TOTAL_AMOUNT}` : '1'
                                                            }
                                                        ]

                                                        var wparams = [
                                                            {
                                                                "type": "body",
                                                                "parameters": wBparams
                                                            },
                                                            {
                                                                "type": "button",
                                                                "sub_type": "url",
                                                                "index": "0",
                                                                "parameters": [
                                                                    {
                                                                        "type": "text",
                                                                        "text": `/myticket?bookingcode=${encryptValue(results[0].BOOKING_CODE)}&amp;userid=${encryptValue(results[0].USER_ID)}`
                                                                    }
                                                                ]
                                                            }
                                                        ]
                                                        function formatTime(t) {
                                                            let [time, mod] = t.split(' ');
                                                            let [h, m] = time.split(':');
                                                            h = (mod === 'PM' && h !== '12') ? +h + 12 : (mod === 'AM' && h === '12') ? '00' : h.padStart(2, '0');
                                                            return `${h}:${m}:00`;
                                                        }
                                                        var SHOW_TIME = formatTime(element.SHOW_TIME)
                                                        if (TYPE == 'E') {
                                                            if (element.USER_EMAIL_ID && results2.length > 0) {
                                                                //mm.sendDynamicEmail(6, results[0].ID, "supportkey")
                                                            }
                                                        }
                                                        else if (TYPE == 'W') {
                                                            if (element.USER_MOBILE_NUMBER) {
                                                                /*mm.sendWASMS(element.USER_MOBILE_NUMBER, BODY, CONTENTSID, results[0].EVENT_NAME, results[0].VENUE_NAME, element.SHOW_DATE, SHOW_TIME, element.USER_ID, (error, resultswsms) => {
                                                                    if (error) {
                                                                        console.error("Error sending Message:", error);
                                                                    }
                                                                    else {
                                                                        console.log("Message sent successfully:", resultswsms);
                                                                    }
                                                                })*/
                                                            }
                                                            // if (element.USER_MOBILE_NUMBER && results3.length > 0) {
                                                            //     mm.sendWAToolSMS(element.USER_MOBILE_NUMBER, "live_ticket_booking_url", wparams, 'en', (error, resultswsms) => {
                                                            //         if (error) {
                                                            //             console.log(error)
                                                            //         }
                                                            //         else {
                                                            //             console.log("Message sent successfully")
                                                            //         }
                                                            //     })
                                                            // }
                                                        }
                                                        else {
                                                            if (element.USER_EMAIL_ID && results2.length > 0) {
                                                                //mm.sendDynamicEmail(6, results[0].ID, "supportkey")
                                                            }
                                                            if (element.USER_MOBILE_NUMBER) {
                                                                /*mm.sendWASMS(element.USER_MOBILE_NUMBER, BODY, CONTENTSID, results[0].EVENT_NAME, results[0].VENUE_NAME, element.SHOW_DATE, SHOW_TIME, element.USER_ID, (error, resultswsms) => {
                                                                    if (error) {
                                                                        console.error("Error sending Message:", error);
                                                                    }
                                                                    else {
                                                                        console.log("Message sent successfully:", resultswsms);
                                                                    }
                                                                })*/
                                                            }
                                                            // if (element.USER_MOBILE_NUMBER && results3.length > 0) {
                                                            //     mm.sendWAToolSMS(element.USER_MOBILE_NUMBER, "live_ticket_booking_url", wparams, 'en', (error, resultswsms) => {
                                                            //         if (error) {
                                                            //             console.log(error)
                                                            //         }
                                                            //         else {
                                                            //             console.log("Message sent successfully")
                                                            //         }
                                                            //     })
                                                            // }
                                                        }
                                                        console.log("sucess")
                                                    }
                                                })
                                            }
                                        })
                                    }
                                })
                            }
                        })
                    }
                    else {
                        console.log("sucess")
                    }

                }
            })
        }, function subCb(error) {
            if (error) {
                console.log("error", error)
                res.send({
                    "code": 400,
                    "message": "Failed to send message"
                });
            } else {
                res.send({
                    "code": 200,
                    "message": "Send sucessfully",
                });
            }
        });
    } catch (error) {
        console.error(error);
        return res.status(500).send({
            code: 500,
            message: "Something went wrong"
        });
    }
};

exports.getBookingByCode2223 = async (req, res) => {
    try {
        const { BOOKING_CODE, USER_ID, ORG_ID } = req.body;

        if (!BOOKING_CODE || !USER_ID) {
            return res.send({
                code: 400,
                message: "BOOKING_CODE and USER_ID are required.",
            });
        }

        mm.executeQueryData('SELECT * FROM user_ticket_booking WHERE BOOKING_CODE=?', [BOOKING_CODE], 'supportKey', (error, booking) => {
            if (error) {
                return res.send({
                    code: 400,
                    message: "failed to get data",
                });
            }
            else {
                if (!booking) {
                    return res.send({
                        code: 300,
                        message: "No booking found for the provided code " + BOOKING_CODE + ".",
                    });
                }


                if (booking.length > 0) {
                    var booking = booking[0]
                    mm.executeQueryData('SELECT * FROM user_event_mapping WHERE USER_ID=? AND EVENT_ID=? AND STATUS=1', [USER_ID, booking.EVENT_ID], 'supportKey', async (error, result) => {
                        if (error) {
                            return res.send({
                                code: 400,
                                message: "failed to get data",
                            });
                        }
                        else {
                            if (result.length > 0) {
                                const scheduleDetails = await eventScheduleDetails.findOne({
                                    _id: booking.EVENT_SCHEDULE_DETAILS_ID,
                                    BOOKING_STATUS : {$ne : 'SC'}
                                });
                                console.log("scheduleDetails", scheduleDetails)
                                if (!scheduleDetails) {
                                    return res.send({
                                        code: 300,
                                        message: "Event's Schedule has been Cancelled or Event schedule details not found for the booking.",
                                    });
                                }

                                if (scheduleDetails.USER_ID == 1) {
                                    var eventData = await eventMaster.findOne({
                                        _id: new mongoose.Types.ObjectId(booking.EVENT_ID)
                                    });
                                    if (eventData.ORGANISER_ID) {
                                        if (String(eventData.ORGANISER_ID) != String(ORG_ID)) {
                                            return res.send({
                                                code: 300,
                                                message: "Invalid user for this booking code.",
                                            });
                                        }
                                    }
                                    else {
                                        if (String(scheduleDetails.USER_ID) !== String(ORG_ID)) {
                                            return res.send({
                                                code: 300,
                                                message: "Invalid user for this booking code.",
                                            });
                                        }
                                    }

                                }

                                var BOOKING_DATE_END = `${scheduleDetails.SHOW_DATE} ${scheduleDetails.SHOW_TIME}`
                                console.log("BOOKING_DATE_END", BOOKING_DATE_END)
                                let date = new Date(BOOKING_DATE_END);
                                date.setMinutes(date.getMinutes() + scheduleDetails.DURATION);
                                let formatted =
                                    date.getFullYear() + "-" +
                                    String(date.getMonth() + 1).padStart(2, '0') + "-" +
                                    String(date.getDate()).padStart(2, '0') + " " +
                                    date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

                                const currentDate = moment(mm.getSystemDate(), "YYYY-MM-DD HH:mm:ss");
                                const checkDateStart = moment(booking.CHECK_DATE_START, "YYYY-MM-DD hh:mm A");
                                const bookingDateEnd = moment(formatted, "YYYY-MM-DD hh:mm A");
                                const originalBookingEnd = moment(BOOKING_DATE_END, "YYYY-MM-DD hh:mm A");
                                console.log("currentDate", currentDate)
                                console.log("originalBookingEnd", originalBookingEnd)

                                if (currentDate.isAfter(originalBookingEnd)) {
                                    return res.send({
                                        code: 300,
                                        message: "The show has already ended for the provided code " + BOOKING_CODE + ".",
                                    });
                                }

                                if (currentDate.isBefore(checkDateStart)) {
                                    return res.send({
                                        code: 300,
                                        message: "Check In Process is not started yet for the provided code " + BOOKING_CODE + ".",
                                    });
                                }

                                if (currentDate.isSameOrAfter(bookingDateEnd)) {
                                    return res.send({
                                        code: 300,
                                        message: "Check In Process is now completed for the provided code " + BOOKING_CODE + ".",
                                    });
                                }

                                const totalSeats = parseInt(booking.NUMBERS_OF_SEATS || "0", 10);
                                const checkedIn = parseInt(booking.CHECK_IN_COUNT || "0", 10);
                                const status = booking.CHECK_IN_STATUS || "P";


                                res.send({
                                    code: 200,
                                    message: "success",
                                    data: {
                                        EVENT_NAME: booking.EVENT_NAME,
                                        VENUE_NAME: scheduleDetails.VENUE_NAME,
                                        VENUE_CITY: scheduleDetails.VENUE_CITY,
                                        SHOW_DATE: booking.SHOW_DATE,
                                        SHOW_TIME: booking.SHOW_TIME,
                                        BOOKING_CODE: booking.BOOKING_CODE,
                                        BOOKING_DATA: booking.BOOKING_DATA,
                                        NUMBERS_OF_SEATS: totalSeats,
                                        HOSTING_TYPE: booking.HOSTING_TYPE,
                                        CHECK_IN_COUNT: checkedIn,
                                        CHECK_IN_STATUS: status,
                                        IS_COMPLETED: checkedIn >= totalSeats,
                                        CHECK_DATE_START: scheduleDetails.CHECK_DATE_START
                                    }
                                });
                            }
                            else {
                                return res.send({
                                    code: 301,
                                    message: "You don't have access of this event",
                                });
                            }
                        }
                    })
                }
                else {
                    return res.send({
                        code: 302,
                        message: "No data found",
                    });
                }

            }
        })
    } catch (error) {
        console.error("Error in getBookingByCode:", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.getBookingByCode222 = async (req, res) => {
    try {
        const { BOOKING_CODE, USER_ID, ORG_ID } = req.body;
 
        if (!BOOKING_CODE || !USER_ID) {
            return res.send({
                code: 400,
                message: "BOOKING_CODE and USER_ID are required.",
            });
        }
 
        mm.executeQueryData('SELECT * FROM user_ticket_booking WHERE BOOKING_CODE=?', [BOOKING_CODE], 'supportKey', (error, booking) => {
            if (error) {
                return res.send({
                    code: 400,
                    message: "failed to get data",
                });
            }
            else {
                if (!booking) {
                    return res.send({
                        code: 300,
                        message: "No booking found for the provided code " + BOOKING_CODE + ".",
                    });
                }
 
                if (booking.length > 0) {
                    var booking = booking[0]
                    mm.executeQueryData('SELECT * FROM user_event_mapping WHERE USER_ID=? AND EVENT_ID=? AND STATUS=1', [USER_ID, booking.EVENT_ID], 'supportKey', async (error, result) => {
                        if (error) {
                            return res.send({
                                code: 400,
                                message: "failed to get data",
                            });
                        }
                        else {
                            if (result.length > 0) {
                                const scheduleDetails = await eventScheduleDetails.findOne({
                                    _id: booking.EVENT_SCHEDULE_DETAILS_ID,
                                    BOOKING_STATUS: { $ne: 'SC' }
                                });
                                console.log("scheduleDetails", scheduleDetails)
                                if (!scheduleDetails) {
                                    return res.send({
                                        code: 300,
                                        message: "Event's Schedule has been Cancelled or Event schedule details not found for the booking.",
                                    });
                                }
 
                                if (scheduleDetails.USER_ID == 1) {
                                    var eventData = await eventMaster.findOne({
                                        _id: new mongoose.Types.ObjectId(booking.EVENT_ID)
                                    });
                                    if (eventData.ORGANISER_ID) {
                                        if (String(eventData.ORGANISER_ID) != String(ORG_ID)) {
                                            return res.send({
                                                code: 300,
                                                message: "Invalid user for this booking code.",
                                            });
                                        }
                                    }
                                    else {
                                        if (String(scheduleDetails.USER_ID) !== String(ORG_ID)) {
                                            return res.send({
                                                code: 300,
                                                message: "Invalid user for this booking code.",
                                            });
                                        }
                                    }
                                }
 
                              
                                const currentDate = moment();
                               
                            
                                const checkDateStart = moment(scheduleDetails.CHECK_DATE_START, "YYYY-MM-DD hh:mm A");
                               
                             
                                const showDateTime = moment(`${scheduleDetails.SHOW_DATE} ${scheduleDetails.SHOW_TIME}`, "YYYY-MM-DD hh:mm A");
                                const bookingDateEnd = showDateTime.clone().add(scheduleDetails.DURATION, 'minutes');
                               
                               
 
 
                                 // if (currentDate.isAfter(originalBookingEnd)) {
                                //     return res.send({
                                //         code: 300,
                                //         message: "The show has already ended for the provided code " + BOOKING_CODE + ".",
                                //     });
                                // }
 
                     
                                if (currentDate.isBefore(checkDateStart)) {
                                    return res.send({
                                        code: 300,
                                        message: "Check In Process is not started yet for the provided code " + BOOKING_CODE + ".",
                                    });
                                }
 
                                if (currentDate.isSameOrAfter(bookingDateEnd)) {
                                    return res.send({
                                        code: 300,
                                        message: "Check In Process is now completed for the provided code " + BOOKING_CODE + ".",
                                    });
                                }
 
                                const totalSeats = parseInt(booking.NUMBERS_OF_SEATS || "0", 10);
                                const checkedIn = parseInt(booking.CHECK_IN_COUNT || "0", 10);
                                const status = booking.CHECK_IN_STATUS || "P";
 
                                res.send({
                                    code: 200,
                                    message: "success",
                                    data: {
                                        EVENT_NAME: booking.EVENT_NAME,
                                        VENUE_NAME: scheduleDetails.VENUE_NAME,
                                        VENUE_CITY: scheduleDetails.VENUE_CITY,
                                        SHOW_DATE: booking.SHOW_DATE,
                                        SHOW_TIME: booking.SHOW_TIME,
                                        BOOKING_CODE: booking.BOOKING_CODE,
                                        BOOKING_DATA: booking.BOOKING_DATA,
                                        NUMBERS_OF_SEATS: totalSeats,
                                        HOSTING_TYPE: booking.HOSTING_TYPE,
                                        CHECK_IN_COUNT: checkedIn,
                                        CHECK_IN_STATUS: status,
                                        IS_COMPLETED: checkedIn >= totalSeats,
                                        CHECK_DATE_START: scheduleDetails.CHECK_DATE_START
                                    }
                                });
                            }
                            else {
                                return res.send({
                                    code: 301,
                                    message: "You don't have access of this event",
                                });
                            }
                        }
                    })
                }
                else {
                    return res.send({
                        code: 302,
                        message: "No data found",
                    });
                }
            }
        })
    } catch (error) {
        console.error("Error in getBookingByCode:", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.getold = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 0,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        let filter = req.body.filter || "";
        const IS_FILTER_WRONG = mm.sanitizeFilter(filter);

        if (IS_FILTER_WRONG == 0) {
            // Step 1: Count
            const totalCount = await new Promise((resolve, reject) => {
                mm.executeQueryData(
                    `SELECT COUNT(*) as cnt FROM user_ticket_booking WHERE 1 ${filter}`,
                    [],
                    req.headers.supportkey,
                    (err, results) => {
                        if (err) return reject(err);
                        resolve(results?.[0]?.cnt || 0);
                    }
                );
            });

            // Step 2: Fetch data with or without limit
            let limitClause = "";
            if (pageSize > 0 && pageIndex > 0) {
                const skip = (pageIndex - 1) * pageSize;
                limitClause = ` LIMIT ${skip}, ${pageSize}`;
            }

            const data = await new Promise((resolve, reject) => {
                mm.executeQueryData(
                    `SELECT * FROM user_ticket_booking WHERE 1 ${filter} ORDER BY ${sortKey} ${sortValue} ${limitClause}`,
                    [],
                    req.headers.supportkey,
                    (err, results) => {
                        if (err) return reject(err);
                        resolve(results);
                    }
                );
            });

            // Step 3: Extract USER_IDs & BOOKING_CODEs
            const userIds = [...new Set(data.map(d => d.USER_ID).filter(Boolean))];
            const bookingCodes = data
                .map(d => `'${d.BOOKING_CODE.toString()}'`)
                .join(',');

            // Step 4: User info map
            let userMap = {};
            if (userIds.length > 0) {
                const sql = `SELECT ID, NAME, EMAIL_ID, MOBILE_NO 
                             FROM member_master 
                             WHERE ID IN (${userIds.join(',')})`;
                const users = await new Promise((resolve, reject) => {
                    mm.executeQuery(sql, req.headers.supportkey, (err, results) => {
                        if (err) return reject(err);
                        resolve(results);
                    });
                });

                users.forEach(user => {
                    userMap[user.ID] = {
                        NAME: user.NAME,
                        EMAIL_ID: user.EMAIL_ID,
                        MOBILE_NUMBER: user.MOBILE_NO,
                    };
                });
            }

            // Step 5: Section data
            let sectionData = [];
            if (bookingCodes.length > 0) {
                sectionData = await new Promise((resolve, reject) => {
                    const query = `
                        SELECT 
                            tbd.*, 
                            (
                                SELECT JSON_ARRAYAGG(
                                    JSON_OBJECT(
                                        'ID', eusd.ID,
                                        'EVENT_TICKET_BOOKING_ID', eusd.EVENT_TICKET_BOOKING_ID,
                                        'SEAT_PRICE', eusd.SEAT_PRICE,
                                        'SEAT_TYPE', eusd.SEAT_TYPE,
                                        'SEAT_TYPE_NAME', eusd.SEAT_TYPE_NAME,
                                        'CAPACITY', eusd.CAPACITY,
                                        'MAX_TICKETS', eusd.MAX_TICKETS,
                                        'AVAILABLE_SEATS', eusd.AVAILABLE_SEATS,
                                        'RESERVED_SEATS', eusd.RESERVED_SEATS,
                                        'PLAN_SEATS', eusd.PLAN_SEATS,
                                        'REGULAR_SEATS', eusd.REGULAR_SEATS,
                                        'EDIT_ON', eusd.EDIT_ON,
                                        'BOOKING_FEE_TYPE', eusd.BOOKING_FEE_TYPE,
                                        'BOOKING_FEE', eusd.BOOKING_FEE,
                                        'TOTAL_BOOKED', eusd.TOTAL_BOOKED,
                                        'REGULAR_BOOKED', eusd.REGULAR_BOOKED,
                                        'PLAN_BOOKED', eusd.PLAN_BOOKED
                                    )
                                )
                                FROM event_uncharted_seatlayout_details eusd
                                WHERE eusd.EVENT_TICKET_BOOKING_ID = tbd.TICKET_BOOKING_EVENT_ID
                            ) AS SEAT_LAYOUT_JSON
                        FROM event_ticket_booking_details tbd
                        WHERE tbd.BOOKING_CODE IN (${bookingCodes})`;

                    mm.executeQueryData(query, [], req.headers.supportkey, (err, results) => {
                        if (err) return reject(err);
                        resolve(results);
                    });
                });
            }

            // Step 6: Map section details
            const sectionMap = {};
            sectionData.forEach(detail => {
                if (!sectionMap[detail.BOOKING_CODE]) {
                    sectionMap[detail.BOOKING_CODE] = [];
                }
                sectionMap[detail.BOOKING_CODE].push({
                    SECTION_NAME: detail.SECTION_NAME,
                    SEAT_NUMBERS: detail.SEAT_NUMBERS,
                    NO_OF_TICKETS: detail.NO_OF_TICKETS,
                    AMOUNT: parseFloat(detail.AMOUNT.toString())
                });
            });

            // Step 7: Build response
            const enrichedData = data.map(item => {
                const userInfo = userMap[item.USER_ID] || {};
                return {
                    _id: item.ID,
                    TRANSACTION_ID: item.TRANSACTION_ID,
                    USER_ID: item.USER_ID,
                    EVENT_ID: item.EVENT_ID,
                    VENUE_ID: item.VENUE_ID,
                    SHOW_DATE: item.SHOW_DATE,
                    SHOW_TIME: item.SHOW_TIME,
                    TOTAL_BOOKING_FEE: item.TOTAL_BOOKING_FEE,
                    CGSTPrice: parseFloat(item.CGSTPrice),
                    SGSTPrice: parseFloat(item.SGSTPrice),
                    IGSTPrice: parseFloat(item.IGSTPrice),
                    COUPON_CODE: item.COUPON_CODE,
                    DISCOUNT: parseFloat(item.DISCOUNT),
                    MEMBERSHIP_NAME: item.PLAN_NAME,
                    MEMBERSHIP_DISCOUNT: parseFloat(item.DISCOUNT_AMOUNT),
                    AMOUNT: parseFloat(item.AMOUNT.toString()),
                    TOTAL_AMOUNT: parseFloat(item.TOTAL_AMOUNT.toString()),
                    NUMBERS_OF_SEATS: item.NUMBERS_OF_SEATS,
                    BOOKING_DATETIME: item.BOOKING_DATETIME,
                    PDF_TICKET_PATH: item.PDF_TICKET_PATH,
                    BOOKING_CODE: item.BOOKING_CODE,
                    CREATED_MODIFIED_DATETIME: item.CREATED_MODIFIED_DATETIME,
                    USER_NAME: userInfo.NAME || null,
                    USER_EMAIL_ID: userInfo.EMAIL_ID || null,
                    USER_MOBILE_NUMBER: userInfo.MOBILE_NUMBER || null,
                    SEAT_IDS: item.SEAT_IDS || "",
                    SECTION_WISE_DETAILS: sectionMap[item.BOOKING_CODE] || [],
                    EVENT_SCHEDULE_DETAILS_ID: item.EVENT_SCHEDULE_DETAILS_ID,
                    EVENT_NAME: item.EVENT_NAME,
                    VENUE_NAME: item.VENUE_NAME,
                    IS_REFUNDED: item.IS_REFUNDED,
                    REQUESTED_FAILURE_REASON : item.REQUESTED_FAILURE_REASON
                };
            });

            res.send({
                code: 200,
                message: "success",
                count: totalCount,
                data: enrichedData,
            });
        } else {
            res.send({
                code: 300,
                message: "Invalid Filter"
            });
        }

    } catch (error) {
        console.error(error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

//modified to fetch user details
exports.bulkRefundBaseAmount = async (req, res) => {
    let connection
    try {
        connection = mm.openConnection();
        const updateFailureReason = async (ID, reason) => {
            await mm.executeQueryDataAsync(`update user_ticket_booking set REQUESTED_FAILURE_REASON=? WHERE ID=?`,
                [reason, ID],
                supportKey
            );
        };
        var supportKey = req.headers['supportkey'];
        const bookingIds = req.body.bookingIds;
        const REASON = req.body.REASON;


        if (!Array.isArray(bookingIds) || bookingIds.length === 0) {
            return res.send({
                code: 400,
                message: "bookingIds array is required"
            });
        }

        const date = new Date();
        const options = {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        };
        const FORMATTED_DATE = date.toLocaleString('en-GB', options);

        let results = [];
        let emailQueue = []; // Store IDs for email after commit
        let whatsappQueue = []; //  store WhatsApp message data for processing after commit
        for (const ID of bookingIds) {
            await new Promise((resolve) => {
                mm.executeDML('select * from user_ticket_booking where ID=?', [ID], supportKey, connection, async (err, data) => {
                    if (err || !data || data.length === 0) {
                        results.push({
                            ID,
                            status: "failed",
                            reason: "Booking not found or query error"
                        });
                       // updateFailureReason(ID,"Booking not found");
                        return resolve();
                    }

                    // Fetch user details from member_master for this specific booking
                    mm.executeDML('select MOBILE_NO from member_master where ID=?', [data[0].USER_ID], supportKey, connection, async (err, userData) => {
                        if (err || !userData || userData.length === 0) {
                            results.push({
                                ID,
                                status: "failed",
                                reason: "User not found"
                            });
                            updateFailureReason(ID,"User not found");
                            return resolve();
                        }

                        const USER_MOBILE_NUMBER = userData[0].MOBILE_NO;
                        const BOOKING_CODE = data[0].BOOKING_CODE;
                        if (data[0].TRANSACTION_ID && data[0].AMOUNT) {
                            let couponDiscount = data[0].DISCOUNT;
                            let membershipDiscount = data[0].DISCOUNT_AMOUNT ? data[0].DISCOUNT_AMOUNT : 0;
                            let refAmount = data[0].AMOUNT - membershipDiscount - couponDiscount;

                            if (refAmount <= 0) {
                                results.push({
                                    ID,
                                    status: "failed",
                                    reason: "Refund amount is zero or negative after discounts"
                                });
                                 updateFailureReason(ID,"Refund amount is zero or negative after discounts");
                                return resolve();
                            }

                            try {
                                const refundAmountPaise = parseInt(refAmount * 100);
                                const refund = await razorpay.payments.refund(data[0].TRANSACTION_ID, {
                                    amount: refundAmountPaise,
                                    notes: { reason: REASON }
                                });

                                if (refund.entity == 'refund') {
                                    var PAYMENT_METHOD = data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online';
                                    mm.executeDML(`update user_ticket_booking set IS_REFUNDED=?,REFUND_AMOUNT=?,REFUND_REASON=?,REFUND_REQUESTED_DATETIME=?,RAZ_REFUND_ID=? WHERE ID=?`, ['I', refAmount, REASON, mm.getSystemDate(), refund.id, data[0].ID], supportKey, connection, (err, updateResults) => {
                                        if (err) {
                                            results.push({
                                                ID,
                                                status: "failed",
                                                reason: "Failed to update user_ticket_booking"
                                            });
                                            updateFailureReason(ID,"Failed to update user details");
                                            return resolve();
                                        }

                                        mm.executeDML(`update event_ticket_bokking_details set PAYMENT_METHOD=?,REFUNDED_DATE=?,REFUNDED_AMOUNT=? WHERE BOOKING_ID=?`, [PAYMENT_METHOD, mm.getSystemDate(), refAmount, ID], supportKey, connection, (err, eventResults) => {
                                            if (err) {
                                                results.push({
                                                    ID,
                                                    status: "failed",
                                                    reason: "Failed to update event_ticket_bokking_details"
                                                });
                                                updateFailureReason(ID,"Failed to update bokking");
                                                return resolve();
                                            }

                                            mm.executeDML(`select * from event_ticket_bokking_details WHERE BOOKING_ID=?`, [ID], supportKey, connection, (err, bookingDetails) => {
                                                if (err) {
                                                    results.push({
                                                        ID,
                                                        status: "failed",
                                                        reason: "Failed to fetch booking details"
                                                    });
                                                    updateFailureReason(ID,"Failed to fetch booking details");
                                                    return resolve();
                                                }

                                                mm.executeDML(`select * from member_email_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [data[0].USER_ID], supportKey, connection, (err, emailPrefs) => {
                                                    if (err) {
                                                        results.push({
                                                            ID,
                                                            status: "failed",
                                                            reason: "Failed to fetch email preferences"
                                                        });
                                                        updateFailureReason(ID,"Failed to fetch email preferences");
                                                        return resolve();
                                                    }

                                                    mm.executeDML(`select * from member_whatsapp_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [data[0].USER_ID], supportKey, connection, (err, whatsappPrefs) => {
                                                        if (err) {
                                                            results.push({
                                                                ID,
                                                                status: "failed",
                                                                reason: "Failed to fetch whatsapp preferences"
                                                            });
                                                            updateFailureReason(ID,"Failed to fetch whatsapp preferences");
                                                            return resolve();
                                                        }

                                                        // Queue email instead of sending now
                                                        if (emailPrefs.length > 0) {
                                                            emailQueue.push({
                                                                bookingId: bookingDetails[0].ID,
                                                                userId: data[0].USER_ID
                                                            });
                                                        }


                                                        if (whatsappPrefs.length > 0 && USER_MOBILE_NUMBER) {
                                                            whatsappQueue.push({
                                                                mobileNumber: USER_MOBILE_NUMBER,
                                                                body: JSON.stringify({
                                                                    '1': BOOKING_CODE,
                                                                    '2': `"${refAmount.toString()}"`,
                                                                    '3': FORMATTED_DATE,
                                                                    '4': data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                }),
                                                                contentSid: 'HXea7e5dba6c6ccaaafe15a629b01ea262',
                                                                eventName: bookingDetails[0].EVENT_NAME,
                                                                venueName: bookingDetails[0].VENUE_NAME,
                                                                showDate: data[0].SHOW_DATE,
                                                                showTime: data[0].SHOW_TIME,
                                                                userId: data[0].USER_ID,
                                                                bookingId: ID
                                                            });
                                                        }

                                                        results.push({
                                                            ID,
                                                            status: "success",
                                                            refundId: refund.id,
                                                            amount: refAmount,
                                                            mobileNumber: USER_MOBILE_NUMBER,
                                                            bookingCode: BOOKING_CODE
                                                        });
                                                        return resolve();
                                                    });
                                                });
                                            });
                                        });
                                    });
                                } else {
                                    let failureReason = refund.error?.description || "Refund entity not created";
                                    results.push({
                                        ID,
                                        status: "failed",
                                        reason: failureReason
                                    });
                                    updateFailureReason(ID,failureReason);
                                    return resolve();
                                }
                            } catch (refundErr) {
                                let failureReason =  refundErr.error?.description || "Failed to process refund" ;
                                results.push({
                                    ID,
                                    status: "failed",
                                    reason:failureReason
                                });
                                 updateFailureReason(ID,failureReason);
                                return resolve();
                            }
                        } else {
                            results.push({
                                ID,
                                status: "failed",
                                reason: "Transaction id and amount not found"
                            });
                            updateFailureReason(ID,"Transaction id and amount not found");
                            return resolve();
                        }
                    });
                });
            });

            await new Promise(r => setTimeout(r, 1000));
        }

        mm.commitConnection(connection);


        const successCount = results.filter(r => r.status === "success").length;
        const failedCount = results.filter(r => r.status === "failed").length;

        res.send({
            code: 200,
            message: "Bulk base refund process completed. Notifications are being sent in background.",
            TotalRequests: bookingIds.length,
            successCount,
            failedCount,
            results
        });


        if (emailQueue.length > 0) {
            processEmailQueue(emailQueue, supportKey);
        }

        if (whatsappQueue.length > 0) {
            processWhatsappQueue(whatsappQueue);
        }

    } catch (error) {
        console.error("bulk base refund error", error);
        if(connection){
            mm.rollbackConnection(connection);
        }
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

//modified for fetching user mobile number 
exports.bulkRefundFullAmount = async (req, res) => {
    let connection

    try {
         connection = mm.openConnection();
        const updateFailureReason = async (ID, reason) => {
            await mm.executeQueryDataAsync(`update user_ticket_booking set REQUESTED_FAILURE_REASON=? WHERE ID=?`,
                [reason, ID],
                supportKey
            );
        };
        const supportKey = req.headers['supportkey'];
        const bookingIds = req.body.bookingIds;
        const REASON = req.body.REASON;

        if (!Array.isArray(bookingIds) || bookingIds.length === 0) {
            return res.send({
                code: 400,
                message: "bookingIds array is required"
            });
        }

        const date = new Date();
        const options = {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        };
        const FORMATTED_DATE = date.toLocaleString('en-GB', options);

        let results = [];
        let emailQueue = []; // Store IDs for email after commit
        let whatsappQueue = []; // Store WhatsApp message data for processing after commit

        for (const ID of bookingIds) {
            await new Promise((resolve) => {
                mm.executeDML('select * from user_ticket_booking where ID=?', [ID], supportKey, connection, async (err, data) => {
                    if (err || !data || data.length === 0) {
                        results.push({
                            ID,
                            status: "failed",
                            reason: "Booking not found or query error"
                        });
                         updateFailureReason(ID,"Booking not found ");
                        return resolve();
                    }

                    // Fetch user details from member_master for this specific booking
                    mm.executeDML('select MOBILE_NO from member_master where ID=?', [data[0].USER_ID], supportKey, connection, async (err, userData) => {
                        if (err || !userData || userData.length === 0) {
                            results.push({
                                ID,
                                status: "failed",
                                reason: "User not found"
                            });
                             updateFailureReason(ID,"User not found");
                            return resolve();
                        }

                        const USER_MOBILE_NUMBER = userData[0].MOBILE_NO;
                        const BOOKING_CODE = data[0].BOOKING_CODE; // Assuming BOOKING_CODE is stored in user_ticket_booking

                        if (data[0].TRANSACTION_ID && data[0].TOTAL_AMOUNT > 0) {
                            try {
                                const refundAmount = parseInt(Number(data[0].TOTAL_AMOUNT) * 100); // convert ₹ to paise
                                const refund = await razorpay.payments.refund(data[0].TRANSACTION_ID, {
                                    amount: refundAmount,
                                    notes: {
                                        reason: REASON
                                    }
                                });

                                if (refund.entity === 'refund') {
                                    mm.executeDML(`update user_ticket_booking set IS_REFUNDED=?,REFUND_AMOUNT=?,REFUND_REASON=?,REFUND_REQUESTED_DATETIME=?,RAZ_REFUND_ID=? WHERE ID=?`, ['I', data[0].TOTAL_AMOUNT, REASON, mm.getSystemDate(), refund.id, data[0].ID], supportKey, connection, (err, updateResults) => {
                                        if (err) {
                                            results.push({
                                                ID,
                                                status: "failed",
                                                reason: "Failed to update user_ticket_booking"
                                            });
                                            return resolve();
                                        }

                                        mm.executeDML(`update event_ticket_bokking_details set PAYMENT_METHOD=?,REFUNDED_DATE=?,REFUNDED_AMOUNT=? WHERE BOOKING_ID=?`, [data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online', mm.getSystemDate(), data[0].TOTAL_AMOUNT.toString(), ID], supportKey, connection, (err, eventResults) => {
                                            if (err) {
                                                results.push({
                                                    ID,
                                                    status: "failed",
                                                    reason: "Failed to update event_ticket_bokking_details"
                                                });
                                                updateFailureReason(ID,"Failed to update bokking");
                                                return resolve();
                                            }

                                            mm.executeDML(`select * from event_ticket_bokking_details WHERE BOOKING_ID=?`, [ID], supportKey, connection, (err, bookingDetails) => {
                                                if (err) {
                                                    results.push({
                                                        ID,
                                                        status: "failed",
                                                        reason: "Failed to fetch booking details"
                                                    });
                                                    updateFailureReason(ID,"Failed to fetch bokking");
                                                    return resolve();
                                                }

                                                mm.executeDML(`select * from member_email_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [data[0].USER_ID], supportKey, connection, (err, emailPrefs) => {
                                                    if (err) {
                                                        results.push({
                                                            ID,
                                                            status: "failed",
                                                            reason: "Failed to fetch email preferences"
                                                        });
                                                        updateFailureReason(ID,"Failed to fetch emil preferences");
                                                        return resolve();
                                                    }

                                                    mm.executeDML(`select * from member_whatsapp_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [data[0].USER_ID], supportKey, connection, (err, whatsappPrefs) => {
                                                        if (err) {
                                                            results.push({
                                                                ID,
                                                                status: "failed",
                                                                reason: "Failed to fetch whatsapp preferences"
                                                            });
                                                            updateFailureReason(ID,"Failed to fetch whatsapp preferences");
                                                            return resolve();
                                                        }

                                                        // Queue email instead of sending now
                                                        if (emailPrefs.length > 0) {
                                                            emailQueue.push({
                                                                bookingId: bookingDetails[0].ID,
                                                                userId: data[0].USER_ID
                                                            });
                                                        }

                                                        // Queue WhatsApp instead of sending now
                                                        if (whatsappPrefs.length > 0 && USER_MOBILE_NUMBER) {
                                                            whatsappQueue.push({
                                                                mobileNumber: USER_MOBILE_NUMBER,
                                                                body: JSON.stringify({
                                                                    '1': BOOKING_CODE,
                                                                    '2': `"${data[0].TOTAL_AMOUNT.toString()}"`,
                                                                    '3': FORMATTED_DATE,
                                                                    '4': data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                }),
                                                                contentSid: 'HXea7e5dba6c6ccaaafe15a629b01ea262',
                                                                eventName: bookingDetails[0].EVENT_NAME,
                                                                venueName: bookingDetails[0].VENUE_NAME,
                                                                showDate: data[0].SHOW_DATE,
                                                                showTime: data[0].SHOW_TIME,
                                                                userId: data[0].USER_ID,
                                                                bookingId: ID
                                                            });
                                                        }

                                                        results.push({
                                                            ID,
                                                            status: "success",
                                                            refundId: refund.id,
                                                            amount: data[0].TOTAL_AMOUNT,
                                                            mobileNumber: USER_MOBILE_NUMBER,
                                                            bookingCode: BOOKING_CODE
                                                        });
                                                        return resolve();
                                                    });
                                                });
                                            });
                                        });
                                    });
                                } else {
                                    let failureReason = refund.error?.description || "Refund entity not created";
                                    results.push({
                                        ID,
                                        status: "failed",
                                        reason: failureReason
                                    });
                                    updateFailureReason(ID,failureReason);
                                    return resolve();
                                }
                            } catch (refundErr) {
                                let failureReason =  refundErr.error?.description || "Failed to process refund"
                                results.push({
                                    ID,
                                    status: "failed",
                                    reason: failureReason
                                });
                                updateFailureReason(ID,failureReason);
                                return resolve();
                            }
                        } else {
                            results.push({
                                ID,
                                status: "failed",
                                reason: "Transaction id and amount not found"
                            });
                            updateFailureReason(ID, "Transaction id and amount not found");
                            return resolve();
                        }
                    });
                });
            });

            // Add delay between processing each booking to avoid rate limiting
            await new Promise(r => setTimeout(r, 1000));
        }

        mm.commitConnection(connection);


        const successCount = results.filter(r => r.status === "success").length;
        const failedCount = results.filter(r => r.status === "failed").length;

        res.send({
            code: 200,
            message: "Bulk refund process completed. Notifications are being sent in background.",
            TotalRequests: bookingIds.length,
            successCount,
            failedCount,
            results
        });

        // Process email queue asynchronously after sending response
        if (emailQueue.length > 0) {
            processEmailQueue(emailQueue, supportKey);
        }

        // Process WhatsApp queue asynchronously after sending response
        if (whatsappQueue.length > 0) {
            processWhatsappQueue(whatsappQueue);
        }

    } catch (error) {
        console.error("bulk refund error", error);
        if(connection){
            mm.rollbackConnection(connection);
        }
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.get = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 0,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        let filter = req.body.filter || "";
        const IS_FILTER_WRONG = mm.sanitizeFilter(filter);

        if (IS_FILTER_WRONG == 0) {
            // Step 1: Count
            const totalCount = await new Promise((resolve, reject) => {
                mm.executeQueryData(
                    `SELECT COUNT(*) as cnt FROM user_ticket_booking WHERE 1 ${filter}`,
                    [],
                    req.headers.supportkey,
                    (err, results) => {
                        if (err) return reject(err);
                        resolve(results?.[0]?.cnt || 0);
                    }
                );
            });

            // Step 2: Fetch data with or without limit
            let limitClause = "";
            if (pageSize > 0 && pageIndex > 0) {
                const skip = (pageIndex - 1) * pageSize;
                limitClause = ` LIMIT ${skip}, ${pageSize}`;
            }

            const data = await new Promise((resolve, reject) => {
                mm.executeQueryData(
                    `SELECT * FROM user_ticket_booking WHERE 1 ${filter} ORDER BY ${sortKey} ${sortValue} ${limitClause}`,
                    [],
                    req.headers.supportkey,
                    (err, results) => {
                        if (err) return reject(err);
                        resolve(results);
                    }
                );
            });

            // Step 3: Extract USER_IDs & BOOKING_CODEs
            const userIds = [...new Set(data.map(d => d.USER_ID).filter(Boolean))];
            const bookingCodes = data
                .map(d => `'${d.BOOKING_CODE.toString()}'`)
                .join(',');

            // Step 4: User info map
            let userMap = {};
            if (userIds.length > 0) {
                const sql = `SELECT ID, NAME, EMAIL_ID, MOBILE_NO 
                             FROM member_master 
                             WHERE ID IN (${userIds.join(',')})`;
                const users = await new Promise((resolve, reject) => {
                    mm.executeQuery(sql, req.headers.supportkey, (err, results) => {
                        if (err) return reject(err);
                        resolve(results);
                    });
                });

                users.forEach(user => {
                    userMap[user.ID] = {
                        NAME: user.NAME,
                        EMAIL_ID: user.EMAIL_ID,
                        MOBILE_NUMBER: user.MOBILE_NO,
                    };
                });
            }

            // Step 5: Section data
            let sectionData = [];
            if (bookingCodes.length > 0) {
                sectionData = await new Promise((resolve, reject) => {
                    const query = `
                        SELECT 
                            tbd.*, 
                            (
                                SELECT JSON_ARRAYAGG(
                                    JSON_OBJECT(
                                        'ID', eusd.ID,
                                        'EVENT_TICKET_BOOKING_ID', eusd.EVENT_TICKET_BOOKING_ID,
                                        'SEAT_PRICE', eusd.SEAT_PRICE,
                                        'SEAT_TYPE', eusd.SEAT_TYPE,
                                        'SEAT_TYPE_NAME', eusd.SEAT_TYPE_NAME,
                                        'CAPACITY', eusd.CAPACITY,
                                        'MAX_TICKETS', eusd.MAX_TICKETS,
                                        'AVAILABLE_SEATS', eusd.AVAILABLE_SEATS,
                                        'RESERVED_SEATS', eusd.RESERVED_SEATS,
                                        'PLAN_SEATS', eusd.PLAN_SEATS,
                                        'REGULAR_SEATS', eusd.REGULAR_SEATS,
                                        'EDIT_ON', eusd.EDIT_ON,
                                        'BOOKING_FEE_TYPE', eusd.BOOKING_FEE_TYPE,
                                        'BOOKING_FEE', eusd.BOOKING_FEE,
                                        'TOTAL_BOOKED', eusd.TOTAL_BOOKED,
                                        'REGULAR_BOOKED', eusd.REGULAR_BOOKED,
                                        'PLAN_BOOKED', eusd.PLAN_BOOKED
                                    )
                                )
                                FROM event_uncharted_seatlayout_details eusd
                                WHERE eusd.EVENT_TICKET_BOOKING_ID = tbd.TICKET_BOOKING_EVENT_ID
                            ) AS SEAT_LAYOUT_JSON
                        FROM event_ticket_booking_details tbd
                        WHERE tbd.BOOKING_CODE IN (${bookingCodes})`;

                    mm.executeQueryData(query, [], req.headers.supportkey, (err, results) => {
                        if (err) return reject(err);
                        resolve(results);
                    });
                });
            }

            // Step 6: Map section details
            const sectionMap = {};

            sectionData.forEach(detail => {
                if (!sectionMap[detail.BOOKING_CODE]) {
                    sectionMap[detail.BOOKING_CODE] = {};
                }

                const key = detail.SECTION_NAME;

                if (!sectionMap[detail.BOOKING_CODE][key]) {
                    sectionMap[detail.BOOKING_CODE][key] = {
                        SECTION_NAME: detail.SECTION_NAME,
                        NO_OF_TICKETS: 0
                    };
                }

                sectionMap[detail.BOOKING_CODE][key].NO_OF_TICKETS += detail.NO_OF_TICKETS || 0;
            });

            Object.keys(sectionMap).forEach(code => {
                sectionMap[code] = Object.values(sectionMap[code]);
            });

            Object.keys(sectionMap).forEach(code => {
                sectionMap[code] = Object.values(sectionMap[code]);
            });

            Object.keys(sectionMap).forEach(code => {
                sectionMap[code] = Object.values(sectionMap[code]);
            });


            // Step 7: Build response
            const enrichedData = data.map(item => {
                const userInfo = userMap[item.USER_ID] || {};
                return {
                    _id: item.ID,
                    TRANSACTION_ID: item.TRANSACTION_ID,
                    USER_ID: item.USER_ID,
                    EVENT_ID: item.EVENT_ID,
                    VENUE_ID: item.VENUE_ID,
                    SHOW_DATE: item.SHOW_DATE,
                    SHOW_TIME: item.SHOW_TIME,
                    TOTAL_BOOKING_FEE: item.TOTAL_BOOKING_FEE,
                    CGSTPrice: parseFloat(item.CGSTPrice),
                    SGSTPrice: parseFloat(item.SGSTPrice),
                    IGSTPrice: parseFloat(item.IGSTPrice),
                    COUPON_CODE: item.COUPON_CODE,
                    DISCOUNT: parseFloat(item.DISCOUNT),
                    MEMBERSHIP_NAME: item.PLAN_NAME,
                    MEMBERSHIP_DISCOUNT: parseFloat(item.DISCOUNT_AMOUNT),
                    AMOUNT: parseFloat(item.AMOUNT.toString()),
                    TOTAL_AMOUNT: parseFloat(item.TOTAL_AMOUNT.toString()),
                    NUMBERS_OF_SEATS: item.NUMBERS_OF_SEATS,
                    BOOKING_DATETIME: item.BOOKING_DATETIME,
                    PDF_TICKET_PATH: item.PDF_TICKET_PATH,
                    BOOKING_CODE: item.BOOKING_CODE,
                    CREATED_MODIFIED_DATETIME: item.CREATED_MODIFIED_DATETIME,
                    USER_NAME: userInfo.NAME || null,
                    USER_EMAIL_ID: userInfo.EMAIL_ID || null,
                    USER_MOBILE_NUMBER: userInfo.MOBILE_NUMBER || null,
                    SEAT_IDS: item.SEAT_IDS || "",
                    SECTION_WISE_DETAILS: sectionMap[item.BOOKING_CODE] || [],
                    EVENT_SCHEDULE_DETAILS_ID: item.EVENT_SCHEDULE_DETAILS_ID,
                    EVENT_NAME: item.EVENT_NAME,
                    VENUE_NAME: item.VENUE_NAME,
                    IS_REFUNDED: item.IS_REFUNDED,
                    REQUESTED_FAILURE_REASON: item.REQUESTED_FAILURE_REASON
                };
            });

            res.send({
                code: 200,
                message: "success",
                count: totalCount,
                data: enrichedData,
            });
        } else {
            res.send({
                code: 300,
                message: "Invalid Filter"
            });
        }

    } catch (error) {
        console.error(error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.getBookingByCode1309 = async (req, res) => {
    try {
        const { BOOKING_CODE, USER_ID, ORG_ID } = req.body;

        if (!BOOKING_CODE || !USER_ID) {
            return res.send({
                code: 400,
                message: "BOOKING_CODE and USER_ID are required.",
            });
        }

        mm.executeQueryData('SELECT * FROM user_ticket_booking WHERE BOOKING_CODE=?', [BOOKING_CODE], 'supportKey', (error, booking) => {
            if (error) {
                return res.send({
                    code: 400,
                    message: "failed to get data",
                });
            }
            else {
                if (!booking) {
                    return res.send({
                        code: 300,
                        message: "No booking found for the provided code " + BOOKING_CODE + ".",
                    });
                }

                if (booking.length > 0) {
                    var booking = booking[0]
                    mm.executeQueryData('SELECT * FROM user_event_mapping WHERE USER_ID=? AND EVENT_ID=? AND STATUS=1', [USER_ID, booking.EVENT_ID], 'supportKey', async (error, result) => {
                        if (error) {
                            return res.send({
                                code: 400,
                                message: "failed to get data",
                            });
                        }
                        else {
                            if (result.length > 0) {
                                const scheduleDetails = await eventScheduleDetails.findOne({
                                    _id: booking.EVENT_SCHEDULE_DETAILS_ID,
                                    BOOKING_STATUS: { $ne: 'SC' }
                                });
                                if (!scheduleDetails) {
                                    return res.send({
                                        code: 300,
                                        message: "Event's Schedule has been Cancelled.",
                                    });
                                }

                                if (scheduleDetails.USER_ID == 1) {
                                    var eventData = await eventorganisermappings.find({
                                        EVENT_ID: booking.EVENT_ID
                                    });

                                    if (eventData && eventData.length > 0) {
                                        let organiserIds = eventData.map(e => String(e.ORGANISER_ID));

                                        if (!organiserIds.includes(String(ORG_ID))) {
                                            return res.send({
                                                code: 300,
                                                message: "Invalid user for this booking code."
                                            });
                                        }
                                    }

                                    else {
                                        if (String(scheduleDetails.USER_ID) !== String(ORG_ID)) {
                                            return res.send({
                                                code: 300,
                                                message: "Invalid user for this booking code.",
                                            });
                                        }
                                    }
                                }


                                const currentDate = moment();


                                const checkDateStart = moment(scheduleDetails.CHECK_DATE_START, "YYYY-MM-DD hh:mm A");


                                const showDateTime = moment(`${scheduleDetails.SHOW_DATE} ${scheduleDetails.SHOW_TIME}`, "YYYY-MM-DD hh:mm A");
                                const bookingDateEnd = showDateTime.clone().add(scheduleDetails.DURATION, 'minutes');




                                // if (currentDate.isAfter(originalBookingEnd)) {
                                //     return res.send({
                                //         code: 300,
                                //         message: "The show has already ended for the provided code " + BOOKING_CODE + ".",
                                //     });
                                // }


                                if (currentDate.isBefore(checkDateStart)) {
                                    return res.send({
                                        code: 300,
                                        message: "Check In Process is not started yet for the provided code " + BOOKING_CODE + ".",
                                    });
                                }

                                if (currentDate.isSameOrAfter(bookingDateEnd)) {
                                    return res.send({
                                        code: 300,
                                        message: "Check In Process is now completed for the provided code " + BOOKING_CODE + ".",
                                    });
                                }

                                const totalSeats = parseInt(booking.NUMBERS_OF_SEATS || "0", 10);
                                const checkedIn = parseInt(booking.CHECK_IN_COUNT || "0", 10);
                                const status = booking.CHECK_IN_STATUS || "P";

                                res.send({
                                    code: 200,
                                    message: "success",
                                    data: {
                                        EVENT_NAME: booking.EVENT_NAME,
                                        VENUE_NAME: scheduleDetails.VENUE_NAME,
                                        VENUE_CITY: scheduleDetails.VENUE_CITY,
                                        SHOW_DATE: booking.SHOW_DATE,
                                        SHOW_TIME: booking.SHOW_TIME,
                                        BOOKING_CODE: booking.BOOKING_CODE,
                                        BOOKING_DATA: booking.BOOKING_DATA,
                                        NUMBERS_OF_SEATS: totalSeats,
                                        HOSTING_TYPE: booking.HOSTING_TYPE,
                                        CHECK_IN_COUNT: checkedIn,
                                        CHECK_IN_STATUS: status,
                                        IS_COMPLETED: checkedIn >= totalSeats,
                                        CHECK_DATE_START: scheduleDetails.CHECK_DATE_START
                                    }
                                });
                            }
                            else {
                                return res.send({
                                    code: 301,
                                    message: "You don't have access of this event",
                                });
                            }
                        }
                    })
                }
                else {
                    return res.send({
                        code: 302,
                        message: "No data found",
                    });
                }
            }
        })
    } catch (error) {
        console.error("Error in getBookingByCode:", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.refundBaseAmount = async (req, res) => {

    const connection = mm.openConnection()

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

        mm.executeDML('select * from user_ticket_booking where ID=?', [ID], supportKey, connection, async (err, data) => {
            if (err) {
                console.log(err)
                mm.rollbackConnection(connection)
                res.send({
                    code: 400,
                    message: "failed to update details",
                });
            }
            else {
                const FORMATTED_DATE = date.toLocaleString('en-GB', options);
                if (data[0].TRANSACTION_ID && data[0].AMOUNT) {
                    let couponDiscount = data[0].DISCOUNT;
                    let membershipDiscount = data[0].DISCOUNT_AMOUNT ? data[0].DISCOUNT_AMOUNT : 0;
                    let refAmount = data[0].AMOUNT - membershipDiscount - couponDiscount;

                    if (refAmount <= 0) {
                        return res.send({
                            code: 400,
                            message: "Refund amount is zero or negative after discounts."
                        });
                    }
                    try {
                        const refundAmount = Math.round(Number(refAmount) * 100); // ✅ convert ₹ to paise
                        const refund = await razorpay.payments.refund(data[0].TRANSACTION_ID, {
                            amount: refundAmount,
                            notes: { reason: REASON }
                        });
                        if (refund.entity === 'refund') {
                            var PAYMENT_METHOD = data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                            mm.executeDML(`update user_ticket_booking set IS_REFUNDED=?,REFUND_AMOUNT=?,REFUND_REASON=?,REFUND_REQUESTED_DATETIME=?,RAZ_REFUND_ID=? WHERE ID=?`, ['I', refAmount, REASON, mm.getSystemDate(), refund.id, data[0].ID], supportKey, connection, (err, results) => {
                                if (err) {
                                    console.log(err)
                                    mm.rollbackConnection(connection)
                                    res.send({
                                        code: 400,
                                        message: "failed to update details",
                                    });
                                }
                                else {
                                    mm.executeDML(`update event_ticket_bokking_details set PAYMENT_METHOD=?,REFUNDED_DATE=?,REFUNDED_AMOUNT=? WHERE BOOKING_ID=?`, [PAYMENT_METHOD, mm.getSystemDate(), refAmount, ID], supportKey, connection, (err, results) => {
                                        if (err) {
                                            console.log(err)
                                            mm.rollbackConnection(connection)
                                            res.send({
                                                code: 400,
                                                message: "failed to update details",
                                            });
                                        }
                                        else {
                                            mm.executeDML(`select * from event_ticket_bokking_details  WHERE BOOKING_ID=?`, [ID], supportKey, connection, (err, results) => {
                                                if (err) {
                                                    console.log(err)
                                                    mm.rollbackConnection(connection)
                                                    res.send({
                                                        code: 400,
                                                        message: "failed to update details",
                                                    });
                                                }
                                                else {
                                                    mm.executeDML(`select * from member_email_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [results[0].USER_ID], supportKey, connection, (err, results1) => {
                                                        if (err) {
                                                            console.log(err)
                                                            mm.rollbackConnection(connection)
                                                            res.send({
                                                                code: 400,
                                                                message: "failed to update details",
                                                            });
                                                        }
                                                        else {
                                                            mm.executeDML(`select * from member_whatsapp_preferences where PAYMENT_FAILURE_FOLLOWUP=1 and MEMBER_ID=?`, [results[0].USER_ID], supportKey, connection, (err, results2) => {
                                                                if (err) {
                                                                    console.log(err)
                                                                    mm.rollbackConnection(connection)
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
                                                                            '2': `"${refAmount.toString()}"`,
                                                                            '3': FORMATTED_DATE,
                                                                            '4': data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                        })
                                                                        if (USER_MOBILE_NUMBER) {
                                                                            mm.sendWASMS(USER_MOBILE_NUMBER, BODY, CONTENTSID, results[0].EVENT_NAME, results[0].VENUE_NAME, data[0].SHOW_DATE, data[0].SHOW_TIME, data[0].USER_ID, (error, resultswsms) => {
                                                                                if (error) {
                                                                                    console.error("Error sending Message:", error);
                                                                                }
                                                                                else {
                                                                                    console.log("Message sent successfully:", resultswsms);
                                                                                }
                                                                            })
                                                                        }
                                                                        // var wBparams = [
                                                                        //     {
                                                                        //         "type": "text",
                                                                        //         "text": BOOKING_CODE
                                                                        //     },
                                                                        //     {
                                                                        //         "type": "text",
                                                                        //         "text": data[0].AMOUNT.toString()
                                                                        //     },
                                                                        //     {
                                                                        //         "type": "text",
                                                                        //         "text": FORMATTED_DATE
                                                                        //     },
                                                                        //     {
                                                                        //         "type": "text",
                                                                        //         "text": data[0].PAYMENT_METHOD == 'C' ? 'Cash' : 'Online'
                                                                        //     }
                                                                        // ]

                                                                        // var wparams = [
                                                                        //     {
                                                                        //         "type": "body",
                                                                        //         "parameters": wBparams
                                                                        //     }
                                                                        // ]
                                                                        // if (USER_MOBILE_NUMBER) {
                                                                        //     mm.sendWAToolSMS(USER_MOBILE_NUMBER, "refund_processed_notification", wparams, 'en', (error, resultswsms) => {
                                                                        //         if (error) {
                                                                        //             console.log(error)
                                                                        //         }
                                                                        //         else {
                                                                        //             console.log("Message sent successfully")
                                                                        //         }
                                                                        //     })
                                                                        // }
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
                            mm.rollbackConnection(connection)
                            res.send({
                                code: 400,
                                message: refund.error.description,
                            });
                        }
                    } catch (refundErr) {
                        console.error("Refund error:", refundErr);
                        mm.rollbackConnection(connection)
                        res.send({
                            code: 400,
                            message: refundErr.error?.description || "Failed to process refund",
                        });
                    }
                }
                else {
                    mm.rollbackConnection(connection)
                    res.send({
                        code: 400,
                        message: "Transaction id and amount not found ",
                    });
                }
            }
        })
    } catch (error) {
        console.error("error", error);
        mm.rollbackConnection(connection)
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};


exports.emailChangedVenue = (req, res) => {
    var supportKey = req.headers['supportkey'];
    var DATA = req.body.DATA
    var IS_DATE_CHANGES = req.body.IS_DATE_CHANGES
    var REMARK = req.body.REMARK
    var TYPE = req.body.TYPE
    try {
        asyncs.eachSeries(DATA, async function iteratorOverElems(element, innercallback) {

            var EVENT_NAME = await eventMaster.findById(element.EVENT_ID).select('EVENT_NAME')
            var VENUE_NAME = await venueMaster.findById(element.VENUE_ID).select('VENUE_NAME')
            var ShowDateTime = `${element.SHOW_DATE} ${element.SHOW_TIME}`
            const date = new Date(ShowDateTime);
            const options = {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: true
            };
            const FORMATED_DATE = date.toLocaleString('en-US', options).replace(',', '');
            var data = {
                DATE: mm.getSystemDate(),
                USER_TICKET_BOOKING_ID: element._id,
                USER_NAME: element.USER_NAME,
                USER_ID: element.USER_ID,
                EMAIL_ID: element.USER_EMAIL_ID,
                REMARK: REMARK,
                PDF_URL: `${element.TRANSACTION_ID}.pdf`,
                EVENT_ID: element.EVENT_ID,
                EVENT_NAME: JSON.stringify(EVENT_NAME.EVENT_NAME),
                VENUE_ID: element.VENUE_ID,
                VENUE_NAME: VENUE_NAME.VENUE_NAME,
                CHANGED_date: IS_DATE_CHANGES ? ShowDateTime : null,
                BOOKING_CODE: element.BOOKING_CODE,
                BOOKING_DATETIME: element.BOOKING_DATETIME,
                TRANSACTION_ID: element.TRANSACTION_ID,
                IS_VENUE_CHANGES: IS_DATE_CHANGES == true ? false : true,
                USER_MOBILE_NO: element.USER_MOBILE_NUMBER,
            }
            mm.executeQueryData('select * from  event_ticket_bokking_details where BOOKING_ID=?', [element._id], 'supportKey', (error, results) => {
                if (error) {
                    console.error("Error sending Message:", error);
                }
                else {
                    if (results.length > 0) {
                        mm.executeQueryData('UPDATE event_ticket_bokking_details SET  VENUE_NAME=?, SHOW_DATE_TIME=?, EMAIL_ID=?,MOBILE_NUMBER=? WHERE  ID=?', [VENUE_NAME.VENUE_NAME, FORMATED_DATE, element.USER_EMAIL_ID, element.USER_MOBILE_NUMBER, results[0].ID], 'supportKey', (error, results1) => {
                            if (error) {
                                console.error("Error sending Message:", error);
                            }
                            else {
                                const formattedDateTime = element.BOOKING_DATETIME
                                var IS_VENUE_CHANGES = IS_DATE_CHANGES == true ? false : true
                                mm.executeQueryData('INSERT INTO event_venue_date_changes (DATE, USER_TICKET_BOOKING_ID, USER_NAME, USER_ID, EMAIL_ID, REMARK, EVENT_ID, EVENT_NAME, VENUE_ID, VENUE_NAME, BOOKING_CODE, BOOKING_DATETIME, TRANSACTION_ID, USER_MOBILE_NO,  CLIENT_ID,IS_VENUE_CHANGES) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [mm.getSystemDate(), element._id, element.USER_NAME, element.USER_ID, element.USER_EMAIL_ID, REMARK, element.EVENT_ID, JSON.stringify(EVENT_NAME.EVENT_NAME), element.VENUE_ID, VENUE_NAME.VENUE_NAME, element.BOOKING_CODE, formattedDateTime, element.TRANSACTION_ID, element.USER_MOBILE_NUMBER, 1, IS_VENUE_CHANGES], 'supportKey', (error, results1) => {
                                    if (error) {
                                        console.error("Error sending Message:", error);
                                        return reject(error);
                                    }
                                    else {
                                        mm.executeQueryData('select * from member_email_preferences where TICKET_DOWNLOAD_LINK=1 and MEMBER_ID=?;', element.USER_ID, 'supportKey', (error, results2) => {
                                            if (error) {
                                                console.error("Error sending Message:", error);
                                                return reject(error);
                                            }
                                            else {
                                                mm.executeQueryData('select * from member_whatsapp_preferences WHERE TICKET_DOWNLOAD_LINK=1 and MEMBER_ID=?', element.USER_ID, 'supportKey', (error, results3) => {
                                                    if (error) {
                                                        console.error("Error sending Message:", error);
                                                        return reject(error);
                                                    }
                                                    else {

                                                        if (IS_DATE_CHANGES == true) {
                                                            var CONTENTSID = 'HX5e4720df42d57a412822d9896e0bd71a'
                                                            var BODY = JSON.stringify({
                                                                '1': results[0].EVENT_NAME,
                                                                '2': results[0].SHOW_DATE_TIME,
                                                                '3': FORMATED_DATE,
                                                                '4': results[0].VENUE_NAME,
                                                                '5': results[0].BOOKING_CODE
                                                            })
                                                            // var wBparams = [
                                                            //     {
                                                            //         "type": "text",
                                                            //         "text": results[0].EVENT_NAME
                                                            //     },
                                                            //     {
                                                            //         "type": "text",
                                                            //         "text": results[0].SHOW_DATE_TIME
                                                            //     },
                                                            //     {
                                                            //         "type": "text",
                                                            //         "text": FORMATED_DATE
                                                            //     },
                                                            //     {
                                                            //         "type": "text",
                                                            //         "text": results[0].VENUE_NAME
                                                            //     }
                                                            // ]

                                                            // var wparams = [
                                                            //     {
                                                            //         "type": "body",
                                                            //         "parameters": wBparams
                                                            //     }
                                                            // ]

                                                            function formatTime(t) {
                                                                let [time, mod] = t.split(' ');
                                                                let [h, m] = time.split(':');
                                                                h = (mod === 'PM' && h !== '12') ? +h + 12 : (mod === 'AM' && h === '12') ? '00' : h.padStart(2, '0');
                                                                return `${h}:${m}:00`;
                                                            }
                                                            var SHOW_TIME = formatTime(element.SHOW_TIME)
                                                            if (TYPE == 'E') {
                                                                if (element.USER_EMAIL_ID && results2.length>0) {
                                                                    mm.sendDynamicEmail(2, results[0].ID, "supportkey")
                                                                }
                                                            }
                                                            else if (TYPE == 'W') {
                                                                if (element.USER_MOBILE_NUMBER) {
                                                                    mm.sendWASMS(element.USER_MOBILE_NUMBER, BODY, CONTENTSID, results[0].EVENT_NAME,results[0].VENUE_NAME, element.SHOW_DATE, SHOW_TIME, element.USER_ID, (error, resultswsms) => {
                                                                        if (error) {
                                                                            console.error("Error sending Message:", error);
                                                                        }
                                                                        else {
                                                                            console.log("Message sent successfully:", resultswsms);
                                                                        }
                                                                    })
                                                                }
                                                                // if (element.USER_MOBILE_NUMBER && results3.length>0) {
                                                                //     mm.sendWAToolSMS(parseInt(element.USER_MOBILE_NUMBER), "show_datetime_change_notification", wparams, 'en', (error, resultswsms) => {
                                                                //         if (error) {
                                                                //             console.log(error)
                                                                //         }
                                                                //         else {
                                                                //             console.log("Message sent successfully")
                                                                //         }
                                                                //     })
                                                                // }
                                                            }
                                                            else {
                                                                if (element.USER_EMAIL_ID && results2.length>0)  {
                                                                    mm.sendDynamicEmail(2, results[0].ID, "supportkey")
                                                                }
                                                                if (element.USER_MOBILE_NUMBER) {
                                                                    mm.sendWASMS(element.USER_MOBILE_NUMBER, BODY, CONTENTSID, results[0].EVENT_NAME, results[0].VENUE_NAME, element.SHOW_DATE, SHOW_TIME, element.USER_ID, (error, resultswsms) => {
                                                                        if (error) {
                                                                            console.error("Error sending Message:", error);
                                                                        }
                                                                        else {
                                                                            console.log("Message sent successfully:", resultswsms);
                                                                        }
                                                                    })
                                                                }
                                                                // if (element.USER_MOBILE_NUMBER && results3.length>0) {
                                                                //     mm.sendWAToolSMS(parseInt(element.USER_MOBILE_NUMBER), "show_datetime_change_notification", wparams, 'en', (error, resultswsms) => {
                                                                //         if (error) {
                                                                //             console.log(error)
                                                                //         }
                                                                //         else {
                                                                //             console.log("Message sent successfully")
                                                                //         }
                                                                //     })
                                                                // }
                                                            }

                                                        }
                                                        else {
                                                            // var CONTENTSID = 'HX5e4720df42d57a412822d9896e0bd71a'
                                                            // var BODY = JSON.stringify({
                                                            //     '1': results[0].EVENT_NAME,
                                                            //     '2': results[0].SHOW_DATE_TIME,
                                                            //     '3': results[0].SHOW_DATE_TIME,
                                                            //     '4': element.VENUE_NAME,
                                                            //     '5': results[0].BOOKING_CODE
                                                            // })

                                                            var wBparams = [
                                                                {
                                                                    "type": "text",
                                                                    "text": results[0].EVENT_NAME
                                                                },
                                                                {
                                                                    "type": "text",
                                                                    "text": results[0].SHOW_DATE_TIME
                                                                },
                                                                {
                                                                    "type": "text",
                                                                    "text": FORMATED_DATE
                                                                },
                                                                {
                                                                    "type": "text",
                                                                    "text": results[0].VENUE_NAME
                                                                }
                                                            ]

                                                            var wparams = [
                                                                {
                                                                    "type": "body",
                                                                    "parameters": wBparams
                                                                }
                                                            ]
                                                            if (TYPE == 'E') {
                                                                if (element.USER_EMAIL_ID && results2.length>0) {
                                                                    mm.sendDynamicEmail(3, results[0].ID, "supportkey")
                                                                }
                                                            }
                                                            else if (TYPE == 'W') {
                                                                if (element.USER_MOBILE_NUMBER) {
                                                                    mm.sendWASMS(element.USER_MOBILE_NUMBER, BODY, CONTENTSID, results[0].EVENT_NAME, element.VENUE_NAME, element.SHOW_DATE, SHOW_TIME, element.USER_ID, (error, resultswsms) => {
                                                                        if (error) {
                                                                            console.error("Error sending Message:", err);
                                                                        }
                                                                        else {
                                                                            console.log("Message sent successfully:", resultswsms);
                                                                        }
                                                                    })
                                                                }
                                                                // if (element.USER_MOBILE_NUMBER && results3.length>0) {
                                                                //     mm.sendWAToolSMS(parseInt(element.USER_MOBILE_NUMBER), "show_datetime_change_notification", wparams, 'en', (error, resultswsms) => {
                                                                //         if (error) {
                                                                //             console.log(error)
                                                                //         }
                                                                //         else {
                                                                //             console.log("Message sent successfully")
                                                                //         }
                                                                //     })
                                                                // }
                                                            }
                                                            else {
                                                                if (element.USER_EMAIL_ID && results2.length>0) {
                                                                    mm.sendDynamicEmail(3, results[0].ID, "supportkey")
                                                                }
                                                                if (element.USER_MOBILE_NUMBER) {
                                                                    mm.sendWASMS(element.USER_MOBILE_NUMBER, BODY, CONTENTSID, results[0].EVENT_NAME, element.VENUE_NAME, element.SHOW_DATE, SHOW_TIME, element.USER_ID, (error, resultswsms) => {
                                                                        if (error) {
                                                                            console.error("Error sending Message:", err);
                                                                        }
                                                                        else {
                                                                            console.log("Message sent successfully:", resultswsms);
                                                                        }
                                                                    })
                                                                }
                                                                // if (element.USER_MOBILE_NUMBER && results3.length>0) {
                                                                //     mm.sendWAToolSMS(parseInt(element.USER_MOBILE_NUMBER), "show_datetime_change_notification", wparams, 'en', (error, resultswsms) => {
                                                                //         if (error) {
                                                                //             console.log(error)
                                                                //         }
                                                                //         else {
                                                                //             console.log("Message sent successfully")
                                                                //         }
                                                                //     })
                                                                // }
                                                            }
                                                        }
                                                        console.log("sucess")
                                                    }
                                                })

                                            }
                                        })

                                    }
                                })
                            }
                        })
                    }
                    else {
                        console.log("sucess")
                    }

                }
            })
        }, function subCb(error) {
            if (error) {
                console.log(error)
                res.send({
                    "code": 400,
                    "message": "Failed to send message"
                });
            } else {
                res.send({
                    "code": 200,
                    "message": "Send sucessfully",
                });
            }
        });
    } catch (error) {
        console.error(error);
        return res.status(500).send({
            code: 500,
            message: "Something went wrong"
        });
    }
};


exports.getBookingByCode = async (req, res) => {
    try {
        const { BOOKING_CODE, USER_ID, ORG_ID } = req.body;

        if (!BOOKING_CODE || !USER_ID) {
            return res.send({
                code: 400,
                message: "BOOKING_CODE and USER_ID are required.",
            });
        }

        mm.executeQueryData('SELECT * FROM user_ticket_booking WHERE BOOKING_CODE=?', [BOOKING_CODE], 'supportKey', (error, booking) => {
            if (error) {
                return res.send({
                    code: 400,
                    message: "failed to get data",
                });
            }
            else {
                if (!booking) {
                    return res.send({
                        code: 300,
                        message: "No booking found for the provided code " + BOOKING_CODE + ".",
                    });
                }

                if (booking.length > 0) {
                    var booking = booking[0]
                    mm.executeQueryData('SELECT SEAT_NUMBERS,SECTION_NAME,NO_OF_TICKETS from event_ticket_booking_details where TICKET_BOOKING_EVENT_ID=?', [booking.EVENT_TICKET_BOOKING_ID], 'supportKey', async (error, result123) => {
                        if (error) {
                            return res.send({
                                code: 400,
                                message: "failed to get data",
                            });
                        }
                        else {
                            mm.executeQueryData('SELECT * FROM user_event_mapping WHERE USER_ID=? AND EVENT_ID=? AND STATUS=1', [USER_ID, booking.EVENT_ID], 'supportKey', async (error, result) => {
                                if (error) {
                                    return res.send({
                                        code: 400,
                                        message: "failed to get data",
                                    });
                                }
                                else {
                                    if (result.length > 0) {
                                        const scheduleDetails = await eventScheduleDetails.findOne({
                                            _id: booking.EVENT_SCHEDULE_DETAILS_ID,
                                            BOOKING_STATUS: { $ne: 'SC' }
                                        });
                                        if (!scheduleDetails) {
                                            return res.send({
                                                code: 300,
                                                message: "Event's Schedule has been Cancelled.",
                                            });
                                        }

                                        if (scheduleDetails.USER_ID == 1) {
                                            var eventData = await eventorganisermappings.find({
                                                EVENT_ID: booking.EVENT_ID
                                            });

                                            if (eventData && eventData.length > 0) {
                                                let organiserIds = eventData.map(e => String(e.ORGANISER_ID));

                                                if (!organiserIds.includes(String(ORG_ID))) {
                                                    return res.send({
                                                        code: 300,
                                                        message: "Invalid user for this booking code."
                                                    });
                                                }
                                            }

                                            else {
                                                if (String(scheduleDetails.USER_ID) !== String(ORG_ID)) {
                                                    return res.send({
                                                        code: 300,
                                                        message: "Invalid user for this booking code.",
                                                    });
                                                }
                                            }
                                        }


                                        const currentDate = moment();


                                        const checkDateStart = moment(scheduleDetails.CHECK_DATE_START, "YYYY-MM-DD hh:mm A");


                                        const showDateTime = moment(`${scheduleDetails.SHOW_DATE} ${scheduleDetails.SHOW_TIME}`, "YYYY-MM-DD hh:mm A");
                                        const bookingDateEnd = showDateTime.clone().add(scheduleDetails.DURATION, 'minutes');




                                        // if (currentDate.isAfter(originalBookingEnd)) {
                                        //     return res.send({
                                        //         code: 300,
                                        //         message: "The show has already ended for the provided code " + BOOKING_CODE + ".",
                                        //     });
                                        // }


                                        if (currentDate.isBefore(checkDateStart)) {
                                            return res.send({
                                                code: 300,
                                                message: "Check In Process is not started yet for the provided code " + BOOKING_CODE + ".",
                                            });
                                        }

                                        if (currentDate.isSameOrAfter(bookingDateEnd)) {
                                            return res.send({
                                                code: 300,
                                                message: "Check In Process is now completed for the provided code " + BOOKING_CODE + ".",
                                            });
                                        }

                                        const totalSeats = parseInt(booking.NUMBERS_OF_SEATS || "0", 10);
                                        const checkedIn = parseInt(booking.CHECK_IN_COUNT || "0", 10);
                                        const status = booking.CHECK_IN_STATUS || "P";

                                        res.send({
                                            code: 200,
                                            message: "success",
                                            data: {
                                                EVENT_NAME: booking.EVENT_NAME,
                                                VENUE_NAME: scheduleDetails.VENUE_NAME,
                                                VENUE_CITY: scheduleDetails.VENUE_CITY,
                                                SHOW_DATE: booking.SHOW_DATE,
                                                SHOW_TIME: booking.SHOW_TIME,
                                                BOOKING_CODE: booking.BOOKING_CODE,
                                                BOOKING_DATA: result123,
                                                NUMBERS_OF_SEATS: totalSeats,
                                                HOSTING_TYPE: booking.HOSTING_TYPE,
                                                CHECK_IN_COUNT: checkedIn,
                                                CHECK_IN_STATUS: status,
                                                IS_COMPLETED: checkedIn >= totalSeats,
                                                CHECK_DATE_START: scheduleDetails.CHECK_DATE_START
                                            }
                                        });
                                    }
                                    else {
                                        return res.send({
                                            code: 301,
                                            message: "You don't have access of this event",
                                        });
                                    }
                                }
                            })
                        }
                    })
                }
                else {
                    return res.send({
                        code: 302,
                        message: "No data found",
                    });
                }
            }
        })
    } catch (error) {
        console.error("Error in getBookingByCode:", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};