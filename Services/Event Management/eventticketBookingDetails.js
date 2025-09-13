const mm = require('../../utilities/globalModule');
const moment = require('moment');
const EventMaster = require("../../models/event");
const VenueMaster = require("../../models/venue");
const fs = require('fs');
const path = require('path');
const dayjs = require('dayjs');
const customParseFormat = require('dayjs/plugin/customParseFormat');
dayjs.extend(customParseFormat);
const eventScheduleDetailsService = require("../../models/eventScheduleDetails");
const { Console } = require("console");
const Razorpay = require("razorpay");
const mongoose = require("mongoose");
const dotenv = require('dotenv').config();
const doubleBookedSeats = require('../../models/doubleBookedSeats')
var formatedDate = mm.formatedSystemDate();
const scheduledEventSubscriptionPlan = require("../../models/scheduledEventSubscriptionPlan");
const CryptoJS = require('crypto-js')
const crypto = require("crypto");


var member = "member_master";
var viewMember = "view_" + member;

// Replace with your actual Razorpay keys
const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
});

exports.get = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;
        let filter = req.body.filter || {};

        if (searchValue) {
            searchFilter = {
                $or: req.body.searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            filter = { $and: [filter, searchFilter] }
        }

        const totalCount = await eventticketBookingDetailsService.countDocuments(filter);
        const data = await eventticketBookingDetailsService.find(filter)
            .sort({ [sortKey]: sortOrder })
            .skip(skip)
            .limit(parseInt(pageSize));

        res.status(200).json({
            code: 200,
            message: "success",
            count: totalCount,
            data,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.create = async (req, res) => {
    try {

        const data = req.body;
        const neweventticketBookingDetailsService = new eventticketBookingDetailsService(data);

        const savedeventticketBookingDetailsService = await neweventticketBookingDetailsService.save();
        if (!savedeventticketBookingDetailsService) {
            res.status(400).json({
                code: 400,
                message: "Failed to save eventticketBookingDetailsService.",
            });
        } else {
            res.status(200).json({
                code: 200,
                message: "eventticketBookingDetailsService information saved successfully."
            });
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.update = async (req, res) => {
    try {
        const { ID, ...data } = req.body;

        if (!ID) {
            return res.status(400).json({
                code: 400,
                message: "ID is required for updating.",
            });
        } else {

            const updatedeventticketBookingDetailsService = await eventticketBookingDetailsService.findByIdAndUpdate(ID, data, { new: true });

            if (!updatedeventticketBookingDetailsService) {
                return res.status(404).json({
                    code: 404,
                    message: "eventticketBookingDetailsService not found.",
                });
            }
            else {
                res.status(200).json({
                    code: 200,
                    message: "eventticketBookingDetailsService information updated successfully.",
                });
            }
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

function generateSectionTicketSummary(bookings) {
    const summary = {};

    bookings.forEach(b => {
        if (b.SECTION_NAME) {
            summary[b.SECTION_NAME] = (summary[b.SECTION_NAME] || 0) + (b.NO_OF_TICKETS || 1);
        }
    });

    return Object.entries(summary)
        .map(([section, count]) => `${section} - ${count} `) //Ticket${count > 1 ? 's' : ''}
        .join('<br>');
}

function generateSectionTicketSummaryCharted(bookings) {
    const sectionMap = {};

    bookings.forEach(b => {
        const section = b.SECTION_NAME || "Unknown";
        const seats = b.SEAT_NUMBERS || [];

        if (!sectionMap[section]) {
            sectionMap[section] = [];
        }

        sectionMap[section].push(...seats);
    });

    const summaryLines = Object.entries(sectionMap).map(
        ([section, seats]) => `${section} - ${seats.join(', ')}`
    );

    return summaryLines.join('<br>'); // For PDF use (HTML)
}

async function addMemberLogs(MEMBER_ID, ACTION_TYPE, ACTION_DETAILS, ACTION_STATUS, FAILURE_REASON, EVENT_ID, EVENT_SCHEDULED_DETAILS_ID, VENUE_ID, connection, supportKey) {
    const systemDate = mm.getSystemDate();
    const data = {
        MEMBER_ID,
        ACTION_TYPE,
        ACTION_DETAIL: ACTION_DETAILS,
        ACTION_STATUS,
        CREATED_AT: systemDate,
        FAILURE_REASON,
        CLIENT_ID: 1,
        EVENT_ID,
        EVENT_SCHEDULED_DETAILS_ID,
        VENUE_ID
    };

    try {
        await mm.executeDMLPromise(`INSERT INTO member_action_logs SET ?`, [data], supportKey, connection);
        console.log("Member logs added successfully.");
    } catch (err) {
        mm.rollbackConnectionAwait(connection);
        console.error("Error adding member logs:", err);
    }
}

async function handleBooking({
    baseAmount,
    seatList,
    seatLayout,
    USER_ID,
    EVENT_TICKET_BOOKING_ID,
    TEMP_UNIQUE_ID,
    bookings,
    EVENT_ID,
    VENUE_ID,
    SHOW_DATE_formattedDate,
    SHOW_TIME,
    BOOKING_FEE_TYPE,
    BOOKING_FEE,
    applyIGST,
    IGST,
    SGST,
    CGST,
    VENUE_SHORT_CODE,
    EVENT_SHORT_CODE,
    systemDate,
    totalPrice,
    totalTaxPrice,
    finalAmount,
    TRANSACTION_ID,
    PAYMENT_METHOD,
    PAYMENT_PLATFORM,
    RAZ_SIGNATURE,
    RAZ_ORDER_ID,
    IGSTPrice,
    SGSTPrice,
    CGSTPrice,
    USER_TYPE,
    TICKET_TYPE,
    RESERVE_TICKET_NOS,
    BOOKING_DATE_START,
    BOOKING_DATE_END,
    CHECK_DATE_START,
    EARLY_ACCESS_DATE,
    USER_EMAIL,
    USER_NAME,
    USER_MOBILE,
    AGE_GROUP,
    TERMS_CONDITIONS,
    ADDITIONAL_MOBILE_NO,
    IS_MEMBER,
    PLAN_ID,
    TOTAL_DISCOUNT_RECIVED,
    EVENT_SCHEDULE_DETAILS_ID,
    VENUE_NAME,
    VENUE_CITY_NAME,
    EVENT_NAME,
    req,
    SHOW_DATE,
    RESERVER_SEAT_BOOKINGS,
    TOTAL_BOOKING_FEE,
    IS_PLAN_USED,
    SEAT_NUMBERS,
    IS_COUPON_USED,
    COUPON_DETAILS,
    DISCOUNTED_TICKETS
}) {
    seatList.forEach(seat => {
        const [sec, row, index] = seat.split('-');
        seatLayout[sec].R[row].ST[index].IB = 'B';
        seatLayout[sec].R[row].ST[index].U = USER_ID;
    });

    await eventTicketBooking.findByIdAndUpdate(EVENT_TICKET_BOOKING_ID, {
        SEAT_LAYOUT_JSON: JSON.stringify(seatLayout)
    });

    temporarySeats.deleteMany({
        TEMP_UNIQUE_ID,
        EVENT_TICKET_BOOKING_ID
    });

    var userTicketBookingCount = await userTicketBookingService.countDocuments({
        EVENT_ID: EVENT_ID,
        VENUE_ID: VENUE_ID,
        SHOW_DATE: SHOW_DATE_formattedDate,
        SHOW_TIME: SHOW_TIME
    });

    const formattedDate = SHOW_DATE.replace(/-/g, '');
    const formattedTime = moment(SHOW_TIME, ["h:mm A"]).format("HH:mm");
    userTicketBookingCount++;

    // 🔧 Initialize totals
    let totalBasePrice = 0;
    let totalBookingFee = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalIgst = 0;

    const code = generateBookingCode();

    const preparedBookings = bookings.map(entry => {
        const baseAmountForThisLineItem = typeof entry.AMOUNT === 'string'
            ? parseFloat(entry.AMOUNT.replace(/[^0-9.-]+/g, ''))
            : parseFloat(entry.AMOUNT);
        baseAmount += baseAmountForThisLineItem;
        totalBasePrice += baseAmountForThisLineItem;

        const numberOfTicketsInThisItem = 1;
        let bookingFee = 0;

        if (BOOKING_FEE_TYPE === 'R') {
            bookingFee = BOOKING_FEE * numberOfTicketsInThisItem;
        } else if (BOOKING_FEE_TYPE === 'P') {
            bookingFee = (baseAmountForThisLineItem * BOOKING_FEE / 100);
        }

        totalBookingFee += bookingFee;

        const taxOnFee = applyIGST
            ? bookingFee * IGST
            : bookingFee * (SGST + CGST);

        if (applyIGST) {
            totalIgst += bookingFee * IGST;
        } else {
            totalCgst += bookingFee * CGST;
            totalSgst += bookingFee * SGST;
        }

        const totalAmountForThisLineItemWithTax = baseAmountForThisLineItem + bookingFee + taxOnFee;

        return {
            ...entry,
            BOOKING_DATETIME: systemDate,
            BOOKING_CODE: code,
            CREATED_MODIFIED_DATETIME: systemDate,
            AMOUNT: totalAmountForThisLineItemWithTax,
            NO_OF_TICKETS: 1
        };
    });

    const savedBookings = await eventticketBookingDetailsService.insertMany(preparedBookings);
    const amount = totalPrice;
    const tax = totalTaxPrice;
    const totalAmount = finalAmount;
    const seatNumbers = savedBookings.flatMap(b => b.SEAT_NUMBERS || []);
    const bookingDatetime = systemDate;

    const numSeats = savedBookings.reduce((total, booking) => {
        const count = booking.NO_OF_TICKETS ? parseInt(booking.NO_OF_TICKETS) : (booking.SEAT_NUMBERS?.length || 0);
        return total + count;
    }, 0);

    const bookingMasterDoc = await userTicketBookingService.create({
        TRANSACTION_ID,
        USER_ID: savedBookings[0].USER_ID,
        EVENT_ID: EVENT_ID,
        VENUE_ID: VENUE_ID,
        SHOW_DATE: SHOW_DATE_formattedDate,
        SHOW_TIME: SHOW_TIME,
        TOTAL_AMOUNT: totalAmount.toFixed(2),
        AMOUNT: amount,
        TAX_AMOUNT: tax,
        SEAT_NUMBERS: seatNumbers,
        NUMBERS_OF_SEATS: numSeats,
        SECTION_NAMES: [...new Set(savedBookings.map(b => b.SECTION_NAME || ""))],
        BOOKING_DATETIME: bookingDatetime,
        BOOKING_CODE: savedBookings[0].BOOKING_CODE,
        CREATED_MODIFIED_DATETIME: systemDate,
        PAYMENT_STATUS: "Success",
        CGST: CGST,
        SGST: SGST,
        IGST: IGST,
        PAYMENT_METHOD: PAYMENT_METHOD,
        PAYMENT_PLATFORM: PAYMENT_PLATFORM,
        RAZ_SIGNATURE: RAZ_SIGNATURE,
        RAZ_ORDER_ID: RAZ_ORDER_ID,
        IGSTPrice: IGSTPrice,
        SGSTPrice: SGSTPrice,
        CGSTPrice: CGSTPrice,
        BOOKING_FEE_TYPE: BOOKING_FEE_TYPE,
        BOOKING_FEE: BOOKING_FEE,
        USER_TYPE,
        TICKET_TYPE: TICKET_TYPE,
        RESERVE_TICKET_NOS: RESERVE_TICKET_NOS,
        BOOKING_DATE_START: BOOKING_DATE_START,
        BOOKING_DATE_END: BOOKING_DATE_END,
        CHECK_DATE_START: CHECK_DATE_START,
        EARLY_ACCESS_DATE: EARLY_ACCESS_DATE,
        SEAT_IDS: SEAT_NUMBERS,
        TOTAL_BOOKING_FEE: TOTAL_BOOKING_FEE,
        EVENT_SCHEDULE_DETAILS_ID: EVENT_SCHEDULE_DETAILS_ID,
        BOOKING_DATA: bookings.map(b => ({
            SECTION_NAME: b.SECTION_NAME,
            SEAT_NUMBERS: b.SEAT_NUMBERS
        })),
    });

    const BOOKING_ID = bookingMasterDoc._id.toString();
    const bookingMap = new Map();

    for (const booking of savedBookings) {
        const {
            TICKET_BOOKING_EVENT_ID,
            SEAT_NUMBERS
        } = booking;

        if (!TICKET_BOOKING_EVENT_ID || !SEAT_NUMBERS?.length) continue;

        if (!bookingMap.has(TICKET_BOOKING_EVENT_ID)) {
            bookingMap.set(TICKET_BOOKING_EVENT_ID, []);
        }

        bookingMap.get(TICKET_BOOKING_EVENT_ID).push({
            SEAT_NUMBERS: booking.SEAT_NUMBERS,
            AMOUNT: booking.AMOUNT
        });
    }

    for (const [ticketBookingId, updates] of bookingMap.entries()) {
        const eventBooking = await eventTicketBooking.findById(ticketBookingId);
        if (!eventBooking) continue;

        let totalBooked = 0;
        updates.forEach(u => {
            totalBooked += u.SEAT_NUMBERS.length;
        });

        const newAvailable = Math.max(0, (eventBooking.AVAILABLE_FOR_BOOKING || 0) - totalBooked);
        const newBooked = (eventBooking.BOOKED_SEATS || 0) + totalBooked;

        let additionalRevenue = 0;
        updates.forEach(u => {
            if (u.AMOUNT) {
                additionalRevenue += parseFloat(u.AMOUNT.toString() || "0");
            }
        });

        const previousRevenue = parseFloat(eventBooking.TOTAL_REVENUE || "0");
        const updatedRevenue = (previousRevenue + additionalRevenue).toFixed(2);

        await eventTicketBooking.findByIdAndUpdate(ticketBookingId, {
            BOOKED_SEATS: newBooked,
            AVAILABLE_FOR_BOOKING: newAvailable,
            TOTAL_REVENUE: updatedRevenue.toString(),
            CREATED_MODIFIED_DATETIME: systemDate,
            RESERVER_SEAT_BOOKINGS: eventBooking.RESERVER_SEAT_BOOKINGS + RESERVER_SEAT_BOOKINGS,
            TOTAL_BASE_PRICE: (parseFloat(eventBooking.TOTAL_BASE_PRICE || 0) + totalBasePrice).toFixed(2),
            TOTAL_BOOKING_FEE: (parseFloat(eventBooking.TOTAL_BOOKING_FEE || 0) + totalBookingFee).toFixed(2),
            TOTAL_CGST: (parseFloat(eventBooking.TOTAL_CGST || 0) + totalCgst).toFixed(2),
            TOTAL_SGST: (parseFloat(eventBooking.TOTAL_SGST || 0) + totalSgst).toFixed(2),
            TOTAL_IGST: (parseFloat(eventBooking.TOTAL_IGST || 0) + totalIgst).toFixed(2)
        });
    }

    const ticketBookingIds = savedBookings.map(b => b.TICKET_BOOKING_EVENT_ID);
    const eventBookings = await eventTicketBooking.find({
        _id: { $in: ticketBookingIds }
    }).lean();

    (async () => {
        try {
            let qrText = "Event Ticket Details\n\n";
            savedBookings.forEach((booking, index) => {
                const event = eventBookings.find(e => e._id.toString() === booking.TICKET_BOOKING_EVENT_ID.toString());
                qrText += `#${index + 1}\n`;
                qrText += `Booking_Code: ${booking.BOOKING_CODE}\n`;
                qrText += `Section: ${booking.SECTION_NAME || 'N/A'}\n`;
                qrText += `Seats: ${(booking.SEAT_NUMBERS || []).join(", ") || 'N/A'}\n`;
                qrText += `Tickets: ${booking.NO_OF_TICKETS || booking.SEAT_NUMBERS?.length || 0}\n`;
                qrText += `Amount: ₹${booking.AMOUNT || 0}\n`;
                qrText += `Date & Time: ${event?.SHOW_DATE_formattedDate || 'N/A'} @ ${event?.SHOW_TIME || 'N/A'}\n`;
                qrText += `Venue: ${VENUE_SHORT_CODE || 'N/A'}\n`;
                qrText += `Event: ${EVENT_SHORT_CODE || 'N/A'}\n`;
                qrText += `----------------------\n`;
            });

            const qrCodeImage = await QRCode.toDataURL(qrText);

            const pdfPath = await generateTicketPDF(
                EVENT_NAME,
                VENUE_NAME,
                `${SHOW_DATE} ${SHOW_TIME}`,
                SHOW_DATE,
                SHOW_TIME,
                generateSectionTicketSummaryCharted(bookings),
                totalAmount.toFixed(2),
                savedBookings[0].BOOKING_CODE,
                systemDate,
                qrCodeImage,
                BOOKING_ID,
                amount,
                tax,
                USER_EMAIL,
                USER_NAME,
                USER_MOBILE,
                AGE_GROUP,
                TERMS_CONDITIONS,
                USER_ID,
                ADDITIONAL_MOBILE_NO,
                numSeats,
                IS_MEMBER,
                TRANSACTION_ID,
                EVENT_ID
            );

            await userTicketBookingService.findByIdAndUpdate(BOOKING_ID, {
                PDF_TICKET_PATH: `${BOOKING_ID}.pdf`
            });

            if (IS_PLAN_USED) {
                addPlanBenfits(RESERVE_TICKET_NOS, TOTAL_DISCOUNT_RECIVED, savedBookings[0].USER_ID, PLAN_ID, EVENT_NAME, EVENT_SCHEDULE_DETAILS_ID, EVENT_ID, SHOW_DATE, SHOW_TIME, VENUE_NAME, VENUE_CITY_NAME, EVENT_TICKET_BOOKING_ID, "C", VENUE_ID, DISCOUNTED_TICKETS, EVENT_IMAGE);
            }

            if (IS_COUPON_USED === true) {
                addCouponDetails(COUPON_DETAILS, BOOKING_ID);
            }

            addMemberLogs(
                savedBookings[0].USER_ID,
                "event ticket booking",
                `Booked Event Ticket Successfully for Event ${EVENT_NAME}`,
                "Success",
                null,
                EVENT_ID,
                EVENT_SCHEDULE_DETAILS_ID,
                VENUE_ID
            );



        } catch (err) {
            console.error("Error generating PDF in background:", err);
        }
    })();
    var BOOKING_CODE = savedBookings[0].BOOKING_CODE;
    var BOOKING_PDF = BOOKING_ID;
    return { BOOKING_CODE, BOOKING_PDF };
}

exports.getUserBookingData = async (req, res) => {
    try {
        const { BOOKING_CODE } = req.body;
        const supportKey = req.headers['supportkey'];

        if (!BOOKING_CODE) {
            return res.status(400).json({
                code: 400,
                message: "BOOKING_CODE is required."
            });
        }

        const bookings = await mm.executeQueryDataAsync(`SELECT * FROM view_user_ticket_booking WHERE BOOKING_CODE = ?`, [BOOKING_CODE], supportKey);

        if (!bookings.length) {
            return res.status(404).json({
                code: 404,
                message: "No bookings found for the given BOOKING_CODE."
            });
        }

        const eventId = bookings[0].EVENT_ID;
        const venueId = bookings[0].VENUE_ID;
        const userId = bookings[0].USER_ID;

        const [event, venue] = await Promise.all([
            EventMaster.findById(eventId)
                .select("EVENT_NAME EVENT_IMAGE TERMS_CONDITIONS AGE_GROUP")
                .lean(),
            VenueMaster.findById(venueId)
                .select("VENUE_NAME CITY_NAME")
                .lean()
        ]);

        const memberData = await mm.executeQueryDataAsync(`SELECT NAME FROM member_master WHERE ID = ?`, [userId], supportKey);

        const MEMBER_NAME = memberData[0]?.NAME || null;

        const formattedData = bookings.map(item => ({
            ...item,
            TOTAL_AMOUNT: parseFloat(item.TOTAL_AMOUNT?.toString() || "0"),
            AMOUNT: parseFloat(item.AMOUNT?.toString() || "0"),
            TAX_AMOUNT: parseFloat(item.TAX_AMOUNT?.toString() || "0"),
            CGSTPrice: parseFloat(item.CGSTPrice?.toString() || "0"),
            SGSTPrice: parseFloat(item.SGSTPrice?.toString() || "0"),
            IGSTPrice: parseFloat(item.IGSTPrice?.toString() || "0"),
            DISCOUNT_AMOUNT: parseFloat(item.DISCOUNT_AMOUNT?.toString() || "0"),
            REFUND_AMOUNT: parseFloat(item.REFUND_AMOUNT?.toString() || "0"),
            EVENT_NAME: event?.EVENT_NAME || null,
            EVENT_IMAGE: event?.EVENT_IMAGE || null,
            TERMS_CONDITIONS: event?.TERMS_CONDITIONS || null,
            AGE_GROUP: event?.AGE_GROUP || null,
            VENUE_NAME: venue?.VENUE_NAME || null,
            CITY_NAME: venue?.CITY_NAME || null,
            MEMBER_NAME
        }));

        return res.status(200).json({
            code: 200,
            message: "Success",
            count: formattedData.length,
            data: formattedData
        });

    } catch (error) {
        console.error("❌ Error in getUserBookingData:", error);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    }
};

async function addPlanBenfits(
    RESERVE_TICKETS, TOTAL_DISCOUNT_RECIVED, USER_ID, PLAN_ID,
    EVENT_NAME, EVENT_DETAILS_ID, EVENT_ID, SHOW_DATE, SHOW_TIME,
    VENUE_NAME, VENUE_CITY_NAME, EVENT_TICKET_BOOKING_ID,
    HOSTING_TYPE, VENUE_ID, DISCOUNT_TICKETS, EVENT_IMAGE, connection, supportKey
) {
    const systemDate = mm.getSystemDate();

    try {
        const eventTicketBookingIdStr = EVENT_TICKET_BOOKING_ID.toString ? EVENT_TICKET_BOOKING_ID.toString() : EVENT_TICKET_BOOKING_ID;

        await mm.executeDMLPromise(`UPDATE user_subscriptions SET USAGE_COUNT = COALESCE(USAGE_COUNT,0) + ?, TOTAL_TICKET_RESERVED = COALESCE(TOTAL_TICKET_RESERVED,0) + ?, TOTAL_DISCOUNT_RECEVIED = TOTAL_DISCOUNT_RECEVIED + ?, UPDATED_ON = ?, CREATED_MODIFIED_DATE = ?, DISCOUNTED_TICKETS_NOS = COALESCE(DISCOUNTED_TICKETS_NOS,0) + ? WHERE USER_ID = ? AND PLAN_ID = ? AND STATUS = 'A' LIMIT 1`,
            [1, RESERVE_TICKETS, TOTAL_DISCOUNT_RECIVED, systemDate, systemDate, DISCOUNT_TICKETS, USER_ID, PLAN_ID], supportKey,
            connection
        );

        await mm.executeDMLPromise(`INSERT INTO user_used_plans (PLAN_ID, USER_ID, EVENT_ID, EVENT_NAME, EVENT_SCHEDULED_DETAILS_ID, CLIENT_ID, PLAN_USED_DATETIME, SHOW_DATE, SHOW_TIME, RESERVE_SEAT_NOS, VENUE_NAME, VENUE_CITY_NAME, EVENT_IMAGE) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [PLAN_ID, USER_ID, EVENT_ID, EVENT_NAME, EVENT_DETAILS_ID, 1, systemDate, SHOW_DATE, SHOW_TIME, RESERVE_TICKETS, VENUE_NAME, VENUE_CITY_NAME, EVENT_IMAGE], supportKey,
            connection
        );

        await mm.executeDMLPromise(`UPDATE plan_transactions SET STATUS = ? WHERE EVENT_TICKETBOOKING_ID = ? AND HOSTING_TYPE = ? AND STATUS = 'P' AND MEMBER_ID = ? AND PLAN_ID = ?`,
            ['B', eventTicketBookingIdStr, HOSTING_TYPE, USER_ID, PLAN_ID], supportKey,
            connection
        );

        const result1234 = await mm.executeDMLPromise(`SELECT USAGE_COUNT FROM user_subscriptions WHERE USER_ID = ? AND PLAN_ID = ?`,
            [USER_ID, PLAN_ID], supportKey,
            connection
        );
        const result12345 = await mm.executeDMLPromise(`SELECT MAX_OCCURENCES FROM subscription_discount_rules WHERE PLAN_ID = ?`,
            [PLAN_ID], supportKey,
            connection
        );

        const maxOccurrences = result12345[0]?.MAX_OCCURENCES || 0;
        const usageCount = result1234[0]?.USAGE_COUNT || 0;

        if (usageCount == maxOccurrences) {
            await mm.executeDMLPromise(`UPDATE user_subscriptions SET STATUS = 'IN' WHERE USER_ID = ? AND PLAN_ID = ?`,
                [USER_ID, PLAN_ID], supportKey,
                connection
            );
        }

        console.log("User subscription updated successfully.");

    } catch (err) {
        await mm.rollbackConnectionAwait(connection);
        console.error("Error in addPlanBenfits:", err);
    }
}

function generateBookingCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code; // e.g., '5K2L9X'
}

async function addCouponDetails(Details, BOOKING_ID, connection, supportKey) {
    try {
        await mm.executeDMLPromise(`UPDATE coupon_transactions SET IS_PAYMENT_DONE = 1 WHERE ID = ?`,
            [Details.TRANSACTION_ID], supportKey, connection
        );

        await mm.executeDMLPromise(`UPDATE user_ticket_booking SET COUPON_CODE = ?, DISCOUNT = ? WHERE ID = ?`,
            [Details.CODE, parseFloat(Details.COUPON_DISCOUNT), BOOKING_ID], supportKey, connection
        );
    } catch (err) {
        mm.rollbackConnectionAwait(connection)
        console.error("Failed to update coupon usage count:", err);
    }
}

exports.addCartDetailsold = async (req, res) => {
    const connection = await mm.openConnectionAwait();

    try {
        const { CART_DETAILS = [], CART_MASTER = [] } = req.body;
        const supportKey = '1123456789';

        const EVENT_TICKET_BOOKING_ID = req.body.EVENT_TICKET_BOOKING_ID;
        const NO_OF_SEATS = req.body.NO_OF_SEATS;
        const SEAT_NUMBERS = req.body.SEAT_NUMBERS;
        const STATUS = 'P';
        const TEMP_UNIQUE_ID = req.body.TEMP_UNIQUE_ID;
        const SESSION_ID = req.body.SESSION_ID;
        const SECTION_NAME = req.body.SECTION_NAME;
        const updatedDate = new Date();

        if (!Array.isArray(CART_DETAILS) || CART_DETAILS.length === 0 || !Array.isArray(CART_MASTER) || CART_MASTER.length === 0) {
            return res.status(400).json({
                code: 400,
                message: "CART_DETAILS and CART_MASTER must be non-empty arrays."
            });
        }

        const cartMaster = CART_MASTER[0];
        const totalAmount = parseFloat(cartMaster.TOTAL_AMOUNT || 0);
        const amountInPaise = Math.round(totalAmount * 100);

        const key_id = process.env.RAZORPAY_KEY_ID;
        const key_secret = process.env.RAZORPAY_KEY_SECRET;

        if ((totalAmount > 0) && (!key_id || !key_secret)) {
            return res.status(500).json({
                code: 500,
                message: "Razorpay keys not configured in environment."
            });
        }

        let RAZ_ORDER_ID = null;

        if (totalAmount > 0) {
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

        const systemDate = mm.getSystemDate();

        var cartData = {
            MEMBER_ID: cartMaster.MEMBER_ID,
            NO_OF_SEATS: cartMaster.NO_OF_SEATS,
            CART_DATETIME: systemDate,
            RAZ_ORDER_ID,
            CART_AMOUNT: totalAmount.toFixed(2),
            EVENT_TICKET_BOOKING_ID: cartMaster.EVENT_TICKET_BOOKING_ID,
            BOOKING_STATUS: cartMaster.BOOKING_STATUS || "C",
            CART_CREATE_DATETIME: systemDate,
            EVENT_NAME: cartMaster.EVENT_NAME,
            VENUE_NAME: cartMaster.VENUE_NAME,
            VENUE_CITY: cartMaster.VENUE_CITY,
            SHOW_DATE: cartMaster.SHOW_DATE,
            SHOW_TIME: cartMaster.SHOW_TIME,
            MEMBER_NAME: cartMaster.MEMBER_NAME,
            MEMBER_EMAIL: cartMaster.MEMBER_EMAIL,
            MEMBER_MOBILE: cartMaster.MEMBER_MOBILE,
            MEMBERSHIP_NAME: cartMaster.MEMBERSHIP_NAME,
            MEMBERSHIP_DISCOUNT: cartMaster.MEMBERSHIP_DISCOUNT,
            COUPON_CODE: cartMaster.COUPON_CODE,
            COUPON_DISCOUNT: cartMaster.COUPON_DISCOUNT,
            EXTRA_INFORMATION_DATA: cartMaster.EXTRA_INFORMATION_DATA,
        };


        const savedMaster = await mm.executeDMLPromise(`INSERT INTO booking_cart_master SET ? `, cartData, supportKey, connection);

        const BOOKING_CART_ID = savedMaster.insertId;
        const detailEntries = [];
        let totalSeats = 0;
        let allSeatNumbers = [];

        for (const item of CART_DETAILS) {
            const MEMBER_ID = Number(item.USER_ID);
            const SECTION_NAME = item.SECTION_NAME;
            const BOOKING_FEE = Number(item.BOOKING_FEE || 0);
            const BOOKING_FEE_TYPE = item.BOOKING_FEE_TYPE;

            if (Array.isArray(item.SEAT_NUMBERS) && item.SEAT_NUMBERS.length > 0) {
                for (const seat of item.SEAT_NUMBERS) {
                    const price = Number(seat.price || 0);
                    let bookingFee = 0;

                    if (BOOKING_FEE_TYPE === 'P') {
                        bookingFee = +(price * BOOKING_FEE / 100).toFixed(2);
                    } else {
                        bookingFee = BOOKING_FEE;
                    }

                    const bookingFeeTax = +(bookingFee * 0.18).toFixed(2);
                    const total = price + bookingFee + bookingFeeTax;

                    totalSeats += 1;
                    allSeatNumbers.push(seat.seat);

                    detailEntries.push({
                        MEMBER_ID,
                        SECTION_NAME,
                        NO_OF_SEATS: "1",
                        SEAT_NUMBERS: seat.seat,
                        RAZ_ORDER_ID,
                        BOOKING_CART_ID,
                        BASE_AMOUNT: parseFloat(price.toFixed(2)),
                        BOOKING_FEE: parseFloat(bookingFee.toFixed(2)),
                        BOOKING_FEE_TAX: parseFloat(bookingFeeTax.toFixed(2)),
                        TOTAL_AMOUNT: parseFloat(total.toFixed(2))
                    });
                }
            } else {
                const amount = Number(item.AMOUNT || 0);
                const tickets = Number(item.NO_OF_TICKETS || 1);
                let bookingFee = 0;

                if (BOOKING_FEE_TYPE === 'P') {
                    bookingFee = +(amount * BOOKING_FEE / 100).toFixed(2);
                } else {
                    bookingFee = BOOKING_FEE;
                }

                const bookingFeeTax = +(bookingFee * 0.18).toFixed(2);
                const total = amount + bookingFee + bookingFeeTax;

                totalSeats += tickets;

                detailEntries.push({
                    MEMBER_ID,
                    SECTION_NAME,
                    NO_OF_SEATS: tickets.toString(),
                    SEAT_NUMBERS: null,
                    RAZ_ORDER_ID,
                    BOOKING_CART_ID,
                    BASE_AMOUNT: parseFloat(amount.toFixed(2)),
                    BOOKING_FEE: parseFloat(bookingFee.toFixed(2)),
                    BOOKING_FEE_TAX: parseFloat(bookingFeeTax.toFixed(2)),
                    TOTAL_AMOUNT: parseFloat(total.toFixed(2))
                });
            }
        }

        const insertQuery = `INSERT INTO booking_cart_details (MEMBER_ID, SECTION_NAME, NO_OF_SEATS, SEAT_NUMBERS, RAZ_ORDER_ID, BOOKING_CART_ID, BASE_AMOUNT, BOOKING_FEE, BOOKING_FEE_TAX, TOTAL_AMOUNT) VALUES ?`;

        const values = detailEntries.map(e => [
            e.MEMBER_ID,
            e.SECTION_NAME,
            e.NO_OF_SEATS,
            e.SEAT_NUMBERS,
            e.RAZ_ORDER_ID,
            e.BOOKING_CART_ID,
            e.BASE_AMOUNT,
            e.BOOKING_FEE,
            e.BOOKING_FEE_TAX,
            e.TOTAL_AMOUNT
        ]);

        const savedDetails = await mm.executeDMLPromise(insertQuery, [values], supportKey, connection);

        // const updateTempold = await mm.executeDMLPromise(`UPDATE temprory_hold_seats SET NO_OF_SEATS = ?, SEAT_NUMBERS = ?, STATUS = ?, UPDATED_DATETIME = ? WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`, [totalSeats, JSON.stringify(allSeatNumbers), STATUS, updatedDate, TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID], supportKey, connection);
        const updateTemp = await mm.executeDMLPromise(`UPDATE temprory_hold_seats SET NO_OF_SEATS = ?,  STATUS = ?, UPDATED_DATETIME = ? WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ? AND SESSION_ID = ?`, [totalSeats, STATUS, updatedDate, TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID, SESSION_ID], supportKey, connection);

        await mm.commitConnectionAwait(connection);
        return res.status(200).json({
            code: 200,
            message: "Cart saved successfully.",
            RAZ_ORDER_ID,
            BOOKING_CART_ID
        });

    } catch (error) {
        console.error("❌ Error in addTicketBookingDetails:", error);
        await mm.rollbackConnectionAwait(connection);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    } finally {
        if (connection && typeof connection.end === 'function') {
            connection.end(err => {
                if (err) console.error('Error ending connection:', err);
            });
        }
    }
};

const async = require('async');

exports.importChartedSeatLayout = (req, res) => {

    var supportKey = req.headers['supportkey'];
    var EVENT_TICKET_BOOKING_ID = req.body.EVENT_TICKET_BOOKING_ID;

    try {
        const jsonData = require(`../Event Management/CHARTED_JSON.json`);
        const connection = mm.openConnection();

        const flattenSeat = (layout, row, seat) => {
            let record = {};

            record["EVENT_TICKET_BOOKING_ID"] = EVENT_TICKET_BOOKING_ID;

            Object.keys(layout).forEach(k => {
                if (k !== "R") record[k] = layout[k];
            });

            Object.keys(row).forEach(k => {
                if (k !== "ST") record[`R_${k}`] = row[k];
            });

            Object.keys(seat).forEach(k => {
                record[`S_${k}`] = seat[k];
            });

            return record;
        };

        let firstSeatRecord = null;
        outerLoop:
        for (const layout of jsonData) {
            for (const row of layout.R || []) {
                for (const seat of row.ST || []) {
                    firstSeatRecord = flattenSeat(layout, row, seat);
                    break outerLoop;
                }
            }
        }
        if (!firstSeatRecord) {
            return res.send({ code: 400, message: "No seat data found in JSON" });
        }

        const allColumns = Object.keys(firstSeatRecord);

        let seatRecords = [];
        for (const layout of jsonData) {
            for (const row of layout.R || []) {
                for (const seat of row.ST || []) {
                    seatRecords.push(flattenSeat(layout, row, seat));
                }
            }
        }
        async.eachSeries(seatRecords, function iteratorOverElems(element, inner_callback) {

            const placeholders = allColumns.map(() => "?").join(",");
            const sql = `INSERT INTO charted_seat_layout (${allColumns.join(",")}) VALUES (${placeholders})`;

            const values = allColumns.map(col => element[col] ?? null);

            mm.executeDML(sql, values, supportKey, connection, (error, result) => {
                if (error) {
                    console.log("Error inserting seat row: ", error);
                    inner_callback(error);
                } else {
                    inner_callback(null);
                }
            });

        }, function subCb(error) {
            if (error) {
                mm.rollbackConnection(connection);
                res.send({ code: 400, message: "Failed to save seat layout" });
            } else {
                mm.commitConnection(connection);
                res.send({
                    code: 200,
                    message: "Seat layout saved successfully",
                    totalRows: seatRecords.length
                });
            }
        });
    } catch (error) {
        console.log("Error in import method try block: ", error);
        res.send({ code: 400, message: "Internal server error" });
    }
};

exports.getChartedSeatLayout = (req, res) => {
    var supportKey = req.headers["supportkey"];
    var EVENT_TICKET_BOOKING_ID = 256;

    try {
        const connection = mm.openConnection();

        mm.executeDML(
            `SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`,
            [EVENT_TICKET_BOOKING_ID],
            supportKey,
            connection,
            (error, rows) => {
                if (error) {
                    console.error("Error fetching seat layout:", error);
                    return res.send({ code: 400, message: "Failed to fetch seat layout" });
                }

                const numToBool = (val) => val === 1;
                let layoutsMap = new Map();
                let seatIdCounter = 1; // Counter for generating unique seat IDs

                rows.forEach(row => {
                    let layoutKeyObj = {};
                    let rowKeyObj = {};
                    let seatKeyObj = {};

                    for (let col in row) {
                        if (col.startsWith("R_")) {
                            rowKeyObj[col.substring(2)] = row[col];
                        } else if (col.startsWith("S_")) {
                            seatKeyObj[col.substring(2)] = row[col];
                        } else if (col !== "EVENT_TICKET_BOOKING_ID") {
                            layoutKeyObj[col] = row[col]; // keep id
                        }
                    }

                    // Boolean conversions at layout level
                    if ("IA" in layoutKeyObj) layoutKeyObj.IA = numToBool(layoutKeyObj.IA);
                    if ("ISSWN" in layoutKeyObj) layoutKeyObj.ISSWN = numToBool(layoutKeyObj.ISSWN);

                    // Create grouping key WITHOUT id
                    let layoutKeyObjForGrouping = { ...layoutKeyObj };
                    delete layoutKeyObjForGrouping.id;

                    let layoutKey = JSON.stringify(layoutKeyObjForGrouping);
                    if (!layoutsMap.has(layoutKey)) {
                        layoutsMap.set(layoutKey, { ...layoutKeyObj, R: [] });
                    }
                    let layoutObj = layoutsMap.get(layoutKey);

                    // Boolean conversions at row level
                    if ("IRG" in rowKeyObj) rowKeyObj.IRG = numToBool(rowKeyObj.IRG);
                    if ("IRH" in rowKeyObj) rowKeyObj.IRH = numToBool(rowKeyObj.IRH);
                    if ("IRHS" in rowKeyObj) rowKeyObj.IRHS = numToBool(rowKeyObj.IRHS);

                    // Find or add row
                    let rowFound = layoutObj.R.find(r => {
                        let rCopy = { ...r };
                        delete rCopy.ST;
                        return JSON.stringify(rCopy) === JSON.stringify(rowKeyObj);
                    });

                    if (!rowFound) {
                        rowFound = { ...rowKeyObj, ST: [] };
                        layoutObj.R.push(rowFound);
                    }

                    // Boolean conversions at seat level
                    ["IH", "IHS", "IS", "IN", "ICG", "ID", "M"].forEach(k => {
                        if (k in seatKeyObj) seatKeyObj[k] = numToBool(seatKeyObj[k]);
                    });

                    // Remove U if null or undefined
                    if (seatKeyObj.U === null || seatKeyObj.U === undefined) {
                        delete seatKeyObj.U;
                    }

                    // Add unique ID to the seat
                    seatKeyObj.id = row.id

                    rowFound.ST.push(seatKeyObj);
                });

                let finalLayouts = Array.from(layoutsMap.values());

                // Sort seats in each row by N ascending
                finalLayouts.forEach(layout => {
                    layout.R.forEach(row => {
                        row.ST.sort((a, b) => (a.N || 0) - (b.N || 0));
                    });
                });

                res.setHeader("Content-Type", "application/json");
                res.send(JSON.stringify({
                    code: 200,
                    message: "Fetched charted seat layout successfully",
                    data: finalLayouts
                }));
            }
        );

    } catch (error) {
        console.error("Error in getChartedSeatLayout API:", error);
        res.send({ code: 400, message: "Internal server error" });
    }
};

//for charted
exports.seatReleaseCharted = async (req, res) => {
    return retryTransaction(req, res, async (req, res) => {
        const {
            TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, EVENT_TICKET_BOOKING_ID,
            NO_OF_SEATS, SEAT_IDS, TEMP_UNIQUE_ID, HOSTING_TYPE, IS_PLAN_USED,
            USER_ID, PLAN_ID, HOISTING_TYPE
        } = req.body;

        const supportKey = req.headers['supportkey'];
        let connection;

        if (!Array.isArray(TICKETS) || TICKETS.length === 0 || !VENUE_STATE_ID || !EVENT_DETAIL_ID || !EVENT_TICKET_BOOKING_ID || !TEMP_UNIQUE_ID) {
            return res.status(200).json({
                code: 400,
                message: "TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, EVENT_TICKET_BOOKING_ID, TEMP_UNIQUE_ID are required."
            });
        }

        if (!SEAT_IDS || typeof SEAT_IDS !== 'string') {
            return res.status(200).json({
                code: 400,
                message: "SEAT_IDS is required and should be a comma separated string of seat ids."
            });
        }

        const seatIdsArray = SEAT_IDS.split(',').map(id => id.trim()).filter(Boolean);

        try {
            connection = await mm.openConnectionN();
            await mm.executeDMLN(`SET SESSION innodb_lock_wait_timeout = 15`, [], supportKey, connection);

            if (HOISTING_TYPE !== 'C') {
                await mm.rollbackConnectionN(connection);
                return res.send({ code: 300, message: "Wrong hosting type" });
            }

            // Lock the seat rows to release FOR UPDATE
            const seatsQuery = `
        SELECT * FROM charted_seat_layout 
        WHERE EVENT_TICKET_BOOKING_ID = ? AND id IN (${seatIdsArray.map(() => '?').join(',')})
        FOR UPDATE
      `;
            const seatsParams = [EVENT_TICKET_BOOKING_ID, ...seatIdsArray];
            const seats = await mm.executeDMLN(seatsQuery, seatsParams, supportKey, connection);

            if (!seats || seats.length !== seatIdsArray.length) {
                await mm.rollbackConnectionN(connection);
                return res.send({ code: 300, message: "Some seats not found or invalid seat IDs." });
            }

            // Check if seat is held/processing by this TEMP_UNIQUE_ID or already booked
            for (const seat of seats) {
                if (seat.IB === 'B') {
                    // Booked seat cannot be released
                    await mm.rollbackConnectionN(connection);
                    return res.send({
                        code: 300,
                        message: `Seat ID ${seat.id} is already booked, cannot release.`,
                    });
                }
                // Only allow release if seat held by this TEMP_UNIQUE_ID or IB='P'
                if (seat.IB !== 'P' || seat.U !== TEMP_UNIQUE_ID) {
                    // Seat either not held or held by another user, skip release for safety
                    await mm.rollbackConnectionN(connection);
                    return res.send({
                        code: 300,
                        message: `Seat ID ${seat.id} is not held by this user or already available.`,
                    });
                }
            }

            // Delete temporary hold records for these seats and this user
            await mm.executeDMLN(
                `DELETE FROM temprory_hold_seats WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`,
                [TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID],
                supportKey, connection
            );

            // Update seats in charted_seat_layout to mark as available (IB='A'), clear user assignment (U=null)
            const updateSeatsQuery = `
        UPDATE charted_seat_layout
        SET IB = 'A', U = NULL
        WHERE id IN (${seatIdsArray.map(() => '?').join(',')})
      `;
            await mm.executeDMLN(updateSeatsQuery, seatIdsArray, supportKey, connection);

            await mm.commitConnectionN(connection);

            return res.status(200).send({
                code: 200,
                message: "Seats released successfully.",
                releasedSeats: seatIdsArray,
            });

        } catch (error) {
            if (connection) await mm.rollbackConnectionN(connection);

            if (error.code === 'ER_LOCK_WAIT_TIMEOUT') {
                throw error; // Let retryTransaction handle retries
            }

            console.error("[seatRelease] Unexpected error:", error);
            return res.status(500).json({
                code: 500,
                message: "Something went wrong while releasing seats.",
                error: error.message
            });
        }
    }).catch(error => {
        if (error.code === 'ER_LOCK_WAIT_TIMEOUT') {
            return res.status(409).json({
                code: 409,
                message: "System busy with seat releases. Please try again.",
                conflict: true
            });
        }
        console.error('Final error after retries:', error);
        return res.status(500).json({
            code: 500,
            message: "Failed after multiple attempts. Please try again later.",
            error: error.message
        });
    });
};

const retryTransaction = async (req, res, operation, maxRetries = 3) => {
    let retries = 0;
    let lastError;

    while (retries < maxRetries) {
        try {
            return await operation(req, res);
        } catch (error) {
            lastError = error;
            if (error.code === 'ER_LOCK_WAIT_TIMEOUT' && retries < maxRetries - 1) {
                retries++;
                await new Promise(resolve => setTimeout(resolve, 200 * retries));
                continue;
            }
            throw error;
        }
    }
    throw lastError;
};

async function generateTicketPDFold(EVENT_NAME, VENUE_NAME, SHOW_DATE_TIME, SHOW_DATE, SHOW_TIME, SEAT_NUMBERS, TOTAL_AMOUNT, BOOKING_CODE, systemDate, BOOKING_ID, AMOUNT, TAX, USER_EMAIL, USER_NAME, USER_MOBILE, AGE_GROUP, TERMS_CONDITIONS, USER_ID, ADDITIONAL_MOBILE_NO, NUMBERS_OF_SEATS, IS_MEMBER, TRANSACTION_ID, EVENT_ID, ADDITIONAL_USER_NAME, ADDITIONAL_EMAIL_ID, connection, supportKey) {

    const istDate = new Date().toLocaleString("en-IN", {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata'
    });

    USER_NAME = USER_NAME ? USER_NAME : "Guest User";

    const insertResult = await mm.executeDMLPromise(`INSERT INTO event_ticket_bokking_details 
             (BOOKING_ID, USER_NAME, EMAIL_ID, EVENT_NAME, VENUE_NAME, SHOW_DATE_TIME, SEAT_NUMBER, TOTAL_AMOUNT, BOOKING_CODE, BOOKIBG_DATE, TRANSACTION_ID, CLIENT_ID, USER_ID, MOBILE_NUMBER, NUMBERS_OF_SEATS, EVENT_ID) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            BOOKING_ID,
            USER_NAME,
            [USER_EMAIL, ADDITIONAL_EMAIL_ID].filter(e => e).join(','),
            EVENT_NAME, VENUE_NAME, SHOW_DATE_TIME, SEAT_NUMBERS,
            TOTAL_AMOUNT, BOOKING_CODE, istDate, TRANSACTION_ID,
            "1", USER_ID, USER_MOBILE, NUMBERS_OF_SEATS, EVENT_ID
        ], supportKey, connection);

    if (USER_ID) {
        //mm.sendDynamicEmail(1, insertResult.insertId, "supportkey");
    }

    function encryptValue(value) {
        const stringData = String(value);
        return CryptoJS.AES.encrypt(stringData, process.env.SECRET_KEY).toString();
    }

    const inputDate = new Date(SHOW_DATE);
    const options = {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    };

    const formattedDate = inputDate.toLocaleDateString('en-GB', options);
    // var CONTENTSID = 'HXeecc9a2c818010e540036d5b98c70ddb' //testing
    var CONTENTSID = 'HXce50420b8f4f8896b49b9250eb8c36a4' // live
    var BODY = JSON.stringify({
        '1': EVENT_NAME,
        '2': formattedDate,
        '3': SHOW_TIME,
        '4': VENUE_NAME,
        '5': `${NUMBERS_OF_SEATS}`,
        '6': SEAT_NUMBERS.replace('', ','),
        '7': `${TOTAL_AMOUNT}`,
        '8': `/myticket?bookingcode=${encryptValue(BOOKING_CODE)}&amp;userid=${encryptValue(USER_ID)}`,
    })
    // console.log("BODY", BODY)
    // if (ADDITIONAL_MOBILE_NO || USER_MOBILE) {
    //     ADDITIONAL_MOBILE_NO = ADDITIONAL_MOBILE_NO ? ADDITIONAL_MOBILE_NO : USER_MOBILE
    //     let url = `myticket?bookingcode=${encryptValue(BOOKING_CODE)}&amp;userid=${encryptValue(USER_ID)}`;
    //     var wBparams = [
    //         {
    //             "type": "text",
    //             "text": EVENT_NAME
    //         },
    //         {
    //             "type": "text",
    //             "text": formattedDate
    //         },
    //         {
    //             "type": "text",
    //             "text": SHOW_TIME
    //         },
    //         {
    //             "type": "text",
    //             "text": VENUE_NAME
    //         },
    //         {
    //             "type": "text",
    //             "text": NUMBERS_OF_SEATS
    //         },
    //         {
    //             "type": "text",
    //             "text": SEAT_NUMBERS.replace('', ','),
    //         },
    //         {
    //             "type": "text",
    //             "text": TOTAL_AMOUNT
    //         }
    //     ]

    //     var wparams = [
    //         {
    //             "type": "body",
    //             "parameters": wBparams
    //         },
    //         {
    //             "type": "button",
    //             "sub_type": "url",
    //             "index": "0",
    //             "parameters": [
    //                 {
    //                     "type": "text",
    //                     "text": url
    //                 }
    //             ]
    //         }
    //     ]

    //     console.log("wparams", wparams);
    //     mm.sendWAToolSMS(ADDITIONAL_MOBILE_NO, "live_ticket_booking_url1", wparams, 'En', (error, resultswsms) => {
    //         if (error) {
    //             console.log(error)
    //         }
    //         else {
    //             console.log(" whatsapp msg send : ", resultswsms)
    //         }
    //     })
    // }

    if (USER_MOBILE) {
        /*mm.sendWASMS(USER_MOBILE, BODY, CONTENTSID, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, (error, resultswsms) => {
            if (error) {
                console.error("Error sending Message:", error);
                return reject(error);
            }
            else {
                console.log("Message sent successfully:", resultswsms);
            }
        })*/
    }
    if (ADDITIONAL_MOBILE_NO) {
        /*mm.sendWASMS(ADDITIONAL_MOBILE_NO, BODY, CONTENTSID, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, (error, resultswsms) => {
            if (error) {
                console.error("Error sending Message:", error);
                return reject(error);
            }
            else {
                console.log("Message sent successfully:", resultswsms);
            }
        })*/
    }
};

async function generateTicketPDF(EVENT_NAME, VENUE_NAME, SHOW_DATE_TIME, SHOW_DATE, SHOW_TIME, SEAT_NUMBERS, TOTAL_AMOUNT, BOOKING_CODE, systemDate, BOOKING_ID, AMOUNT, TAX, USER_EMAIL, USER_NAME, USER_MOBILE, AGE_GROUP, TERMS_CONDITIONS, USER_ID, ADDITIONAL_MOBILE_NO, NUMBERS_OF_SEATS, IS_MEMBER, TRANSACTION_ID, EVENT_ID, ADDITIONAL_USER_NAME, ADDITIONAL_EMAIL_ID, connection, supportKey) {

    const istDate = new Date().toLocaleString("en-IN", {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata'
    });

    USER_NAME = USER_NAME ? USER_NAME : "Guest User";

    const insertResult = await mm.executeDMLPromise(`INSERT INTO event_ticket_bokking_details 
             (BOOKING_ID, USER_NAME, EMAIL_ID, EVENT_NAME, VENUE_NAME, SHOW_DATE_TIME, SEAT_NUMBER, TOTAL_AMOUNT, BOOKING_CODE, BOOKIBG_DATE, TRANSACTION_ID, CLIENT_ID, USER_ID, MOBILE_NUMBER, NUMBERS_OF_SEATS, EVENT_ID) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            BOOKING_ID,
            USER_NAME,
            [USER_EMAIL, ADDITIONAL_EMAIL_ID].filter(e => e).join(','),
            EVENT_NAME, VENUE_NAME, SHOW_DATE_TIME, SEAT_NUMBERS,
            TOTAL_AMOUNT, BOOKING_CODE, istDate, TRANSACTION_ID,
            "1", USER_ID, USER_MOBILE, NUMBERS_OF_SEATS, EVENT_ID
        ], supportKey, connection);

    if (USER_ID) {
        //mm.sendDynamicEmail(1, insertResult.insertId, "supportkey");
    }

    function encryptValue(value) {
        const stringData = String(value);
        return CryptoJS.AES.encrypt(stringData, process.env.SECRET_KEY).toString();
    }

    const inputDate = new Date(SHOW_DATE);
    const options = {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    };

    const formattedDate = inputDate.toLocaleDateString('en-GB', options);
    // var CONTENTSID = 'HXeecc9a2c818010e540036d5b98c70ddb' //testing
    var CONTENTSID = 'HXce50420b8f4f8896b49b9250eb8c36a4' // live
    var BODY = JSON.stringify({
        '1': EVENT_NAME,
        '2': formattedDate,
        '3': SHOW_TIME,
        '4': VENUE_NAME,
        '5': `${NUMBERS_OF_SEATS}`,
        '6': SEAT_NUMBERS.replace('<br>', ',').trim(),
        '7': `${TOTAL_AMOUNT}`,
        '8': `/myticket?bookingcode=${encryptValue(BOOKING_CODE)}&amp;userid=${encryptValue(USER_ID)}`,
    })
	
    if (ADDITIONAL_MOBILE_NO || USER_MOBILE) {
        // ADDITIONAL_MOBILE_NO = ADDITIONAL_MOBILE_NO ? ADDITIONAL_MOBILE_NO : USER_MOBILE
        // let url = `myticket?bookingcode=${encryptValue(BOOKING_CODE)}&amp;userid=${encryptValue(USER_ID)}`;
        // var wBparams = [
        //     {
        //         "type": "text",
        //         "text": EVENT_NAME
        //     },
        //     {
        //         "type": "text",
        //         "text": formattedDate
        //     },
        //     {
        //         "type": "text",
        //         "text": SHOW_TIME
        //     },
        //     {
        //         "type": "text",
        //         "text": VENUE_NAME
        //     },
        //     {
        //         "type": "text",
        //         "text": NUMBERS_OF_SEATS
        //     },
        //     {
        //         "type": "text",
        //         "text": SEAT_NUMBERS.replace('<br>', ',').trim(),
        //     },
        //     {
        //         "type": "text",
        //         "text": TOTAL_AMOUNT
        //     }
        // ]

        // var wparams = [
        //     {
        //         "type": "body",
        //         "parameters": wBparams
        //     },
        //     {
        //         "type": "button",
        //         "sub_type": "url",
        //         "index": "0",
        //         "parameters": [
        //             {
        //                 "type": "text",
        //                 "text": url
        //             }
        //         ]
        //     }
        // ]
        // mm.sendWAToolSMS(ADDITIONAL_MOBILE_NO, "live_ticket_booking_url1", wparams, 'En', (error, resultswsms) => {
        //     if (error) {
        //         console.log(error)
        //     }
        //     else {
        //         console.log(" whatsapp msg send : ", resultswsms)
        //     }
        // })
    }

    if (USER_MOBILE) {
        // mm.sendWASMS(USER_MOBILE, BODY, CONTENTSID, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, (error, resultswsms) => {
        //     if (error) {
        //         console.error("Error sending Message:", error);
        //         return reject(error);
        //     }
        //     else {
        //         console.log("Message sent successfully:", resultswsms);
        //     }
        // })
    }
    if (ADDITIONAL_MOBILE_NO) {
        /*mm.sendWASMS(ADDITIONAL_MOBILE_NO, BODY, CONTENTSID, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, USER_ID, (error, resultswsms) => {
            if (error) {
                console.error("Error sending Message:", error);
                return reject(error);
            }
            else {
                console.log("Message sent successfully:", resultswsms);
            }
        })*/
    }
};

exports.getPayableChartedFrebase = async (req, res) => {
	
    let connection;
    try {
        const {
            TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, EVENT_TICKET_BOOKING_ID,
            NO_OF_SEATS, SEAT_NUMBERS, TEMP_UNIQUE_ID, SESSION_ID, USER_ID,
            PLAN_ID, EVENT_ID, SHOW_DATE, SHOW_TIME, VENUE_ID, HOISTING_TYPE,
            USER_RESERVED_TICKET_COUNT,
        } = req.body;

        const MH_STATE_ID = 1;

        // Input validation
        if (!Array.isArray(TICKETS) || TICKETS.length === 0 || !VENUE_STATE_ID || !EVENT_DETAIL_ID) {
            return res.status(400).json({ code: 400, message: "TICKETS, VENUE_STATE_ID, and EVENT_DETAIL_ID are required." });
        }

        if (!SEAT_NUMBERS || typeof SEAT_NUMBERS !== "string") {
            return res.status(400).json({ code: 400, message: "SEAT_NUMBERS is required and should be a comma separated string of indexes (e.g. 0-0-0,0-0-1)." });
        }

        const supportKey = req.headers["supportkey"];
        const seatIndexes = SEAT_NUMBERS.split(",").map(s => s.trim()).filter(Boolean);

        connection = await mm.openConnectionN();

        if (HOISTING_TYPE !== "C") {
            await mm.rollbackConnectionN(connection);
            return res.status(400).json({ code: 400, message: "Wrong hosting type" });
        }

        // STEP 1: Read specific seats from Firebase using exact paths
        let selectedSeats = [];
        try {

            const seatPromises = seatIndexes.map(index =>
                new Promise((resolve, reject) => {
                    const [sectionIndex, rowIndex, seatIndex] = index.split('-').map(Number);

                    // Construct the exact Firebase path for this specific seat
                    const seatPath = `tk/${EVENT_TICKET_BOOKING_ID}/${sectionIndex}/R/${rowIndex}/ST/${seatIndex}`;
					
                    mm.firebaseRead(seatPath, (error, seatData) => {
                        if (error) {
                            console.error(`Error reading seat ${index}:`, error);
                            return reject(error);
                        }
                        if (!seatData) {
                            console.error(`Seat data not found at index ${index}`);
                            return reject(new Error(`Seat not found at index ${index}`));
                        }
                        resolve({
                            ...seatData,
                            index: index,
                            sectionIndex: sectionIndex,
                            rowIndex: rowIndex,
                            seatIndex: seatIndex
                        });
                    });
                })
            );

            selectedSeats = await Promise.all(seatPromises);

        } catch (err) {
            console.error("❌ Firebase seat fetch error:", err);
            await mm.rollbackConnectionN(connection);
            return res.status(500).json({
                code: 300,
                message: "Some seats not found or invalid seat indexes.",
                data: []
            });
        }

        // Check for already booked seats
        const alreadyBookedSeats = selectedSeats.filter(
            (seat) => (seat.U !== TEMP_UNIQUE_ID && seat.IB === "P") || seat.IB === "B"
        );

        if (alreadyBookedSeats.length > 0) {
            await mm.rollbackConnectionN(connection);
            return res.status(409).json({
                code: 300,
                message: "Some selected seats are already in process or booked.",
                alreadyBookedSeats: alreadyBookedSeats.map(s => s.index),
                data: []
            });
        }

        // // STEP 2: Check existing temporary hold
        // console.log("🔄 Checking existing temporary holds...");
        // const tempHoldQuery = `SELECT * FROM temprory_hold_seats WHERE EVENT_TICKET_BOOKING_ID = ? AND TEMP_UNIQUE_ID = ? AND STATUS = 'P' FOR UPDATE`;
        // const existingTempEntry = await mm.executeDMLN(tempHoldQuery, [EVENT_TICKET_BOOKING_ID, TEMP_UNIQUE_ID], supportKey, connection);
        // console.log("📄 Existing temporary hold entry:", existingTempEntry);

        // if (existingTempEntry && existingTempEntry.length > 0) {
        //     console.log("🔄 Releasing old temporary seats...");
        //     const oldSeatIndexes = existingTempEntry[0].SEAT_NUMBERS.split(",").map(s => s.trim()).filter(Boolean);

        //     // Use individual writes for releasing old seats (since multi-path doesn't work with slashes)
        //     const releasePromises = oldSeatIndexes.map(index =>
        //         new Promise((resolve, reject) => {
        //             const [sectionIndex, rowIndex, seatIndex] = index.split('-').map(Number);
        //             const seatPath = `tk/${EVENT_TICKET_BOOKING_ID}/${sectionIndex}/R/${rowIndex}/ST/${seatIndex}`;

        //             mm.firebaseRead(seatPath, (error, seatData) => {
        //                 if (error || !seatData) {
        //                     console.warn(`Could not read seat ${index} for release, skipping`);
        //                     return resolve();
        //                 }

        //                 // Update seat status
        //                 const updatedSeat = {
        //                     ...seatData,
        //                     IB: "A",
        //                     U: null
        //                 };

        //                 mm.firebaseWrite(seatPath, updatedSeat, (err) => {
        //                     if (err) {
        //                         console.error(`Error releasing seat ${index}:`, err);
        //                         reject(err);
        //                     } else {
        //                         console.log(`✅ Seat ${index} released`);
        //                         resolve();
        //                     }
        //                 });
        //             });
        //         })
        //     );

        //     try {
        //         await Promise.all(releasePromises);
        //         console.log("✅ Old temporary seats released");

        //         await mm.executeDMLN(
        //             `UPDATE temprory_hold_seats SET NO_OF_SEATS=?, SEAT_NUMBERS=?, STATUS=?, HOSTING_TYPE=?, CREATED_DATETIME=?  
        //              WHERE TEMP_UNIQUE_ID=? AND SESSION_ID=? AND EVENT_TICKET_BOOKING_ID=?`,
        //             [NO_OF_SEATS, SEAT_NUMBERS, "P", HOISTING_TYPE, mm.formatedSystemDate(),
        //                 TEMP_UNIQUE_ID, SESSION_ID, EVENT_TICKET_BOOKING_ID],
        //             supportKey, connection
        //         );
        //         console.log("✅ Temporary hold entry updated");
        //     } catch (releaseError) {
        //         console.error("❌ Error releasing old seats:", releaseError);
        //         await mm.rollbackConnectionN(connection);
        //         return res.status(500).json({
        //             code: 300,
        //             message: "Error releasing previous seat holds."
        //         });
        //     }
        // } else {
        //     console.log("🔄 Inserting new temporary hold entry...");
        //     try {
        //         await mm.executeDMLN(
        //             `INSERT INTO temprory_hold_seats (NO_OF_SEATS, SEAT_NUMBERS, STATUS, HOSTING_TYPE, CREATED_DATETIME, TEMP_UNIQUE_ID, SESSION_ID, EVENT_TICKET_BOOKING_ID)  
        //              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        //             [NO_OF_SEATS, SEAT_NUMBERS, "P", HOISTING_TYPE, mm.formatedSystemDate(),
        //                 TEMP_UNIQUE_ID, SESSION_ID, EVENT_TICKET_BOOKING_ID],
        //             supportKey, connection
        //         );
        //         console.log("✅ Temporary hold entry inserted");
        //     } catch (insertError) {
        //         console.error("❌ Error inserting temporary hold:", insertError);
        //         await mm.rollbackConnectionN(connection);
        //         return res.status(500).json({
        //             code: 300,
        //             message: "Error creating temporary seat hold."
        //         });
        //     }
        // }

        // STEP 3: Update Firebase for selected seats using individual writes

        try {
            const updatePromises = selectedSeats.map(seat => {
                const seatPath = `tk/${EVENT_TICKET_BOOKING_ID}/${seat.sectionIndex}/R/${seat.rowIndex}/ST/${seat.seatIndex}`;

                const updatedSeat = {
                    ...seat,
                    IB: "P",
                    U: TEMP_UNIQUE_ID
                };

                return new Promise((resolve, reject) => {
                    mm.firebaseWrite(seatPath, updatedSeat, (error) => {
                        if (error) {
                            console.error(`Error updating seat ${seat.index}:`, error);
                            reject(error);
                        } else {
                            console.log(`✅ Seat ${seat.index} updated in Firebase`);
                            resolve();
                        }
                    });
                });
            });

            await Promise.all(updatePromises);
            console.log("✅ Firebase updated with selected seats");
        } catch (updateError) {
            console.error("❌ Error updating Firebase:", updateError);
            await mm.rollbackConnectionN(connection);
            return res.status(500).json({
                code: 300,
                message: "Error reserving seats."
            });
        }

        // STEP 4: Calculate price, booking fee, and taxes

        // Also need to read section data to get booking fee information
        let sectionDataMap = new Map();
        try {
            // Get unique sections from selected seats
            const uniqueSections = [...new Set(selectedSeats.map(seat => seat.sectionIndex))];

            const sectionPromises = uniqueSections.map(sectionIndex =>
                new Promise((resolve, reject) => {
                    const sectionPath = `tk/${EVENT_TICKET_BOOKING_ID}/${sectionIndex}`;
                    mm.firebaseRead(sectionPath, (error, data) => {
                        if (error) {
                            console.error(`Error reading section ${sectionIndex}:`, error);
                            reject(error);
                        } else {
                            resolve({ sectionIndex, data });
                        }
                    });
                })
            );

            const sectionResults = await Promise.all(sectionPromises);
            sectionResults.forEach(({ sectionIndex, data }) => {
                sectionDataMap.set(sectionIndex, data);
            });
            console.log("✅ Section data loaded for booking fee calculation");
        } catch (sectionError) {
            console.error("❌ Error reading section data:", sectionError);
            // Continue with calculation using request data as fallback
        }

        let totalTickets = selectedSeats.length;
        let totalPrice = 0;
        let totalBookingFee = 0;
        let BookingFeeType = "";

        // Calculate based on actual seat prices from Firebase
        selectedSeats.forEach(seat => {
            const seatPrice = parseFloat(seat.SP || 0);
            totalPrice += seatPrice;

            // Try to get booking fee from section data, fallback to request data
            const sectionData = sectionDataMap.get(seat.sectionIndex);
            let sectionBF = parseFloat(sectionData?.BF || 0);
            let sectionBT = sectionData?.BT || "R";

            // If section data not available, use first ticket from request as fallback
            if (!sectionData && TICKETS.length > 0) {
                sectionBF = parseFloat(TICKETS[0].BF || 0);
                sectionBT = TICKETS[0].BT || "R";
            }

            BookingFeeType = sectionBT;

            if (sectionBT === 'R') {
                totalBookingFee += sectionBF;
            } else if (sectionBT === 'P') {
                totalBookingFee += (seatPrice * sectionBF / 100);
            }
        });

        const isMaharashtra = parseInt(VENUE_STATE_ID) === MH_STATE_ID;
        let SGSTPrice = isMaharashtra ? totalBookingFee * 0.09 : 0;
        let CGSTPrice = isMaharashtra ? totalBookingFee * 0.09 : 0;
        let IGSTPrice = isMaharashtra ? 0 : totalBookingFee * 0.18;

        const totalTaxPrice = parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2));
        const FINAL_PRICE = parseFloat((totalPrice + totalBookingFee + totalTaxPrice).toFixed(2));

        await mm.commitConnectionN(connection);

        return res.status(200).json({
            code: 200,
            bookingFeeType: BookingFeeType || null,
            BOOKING_FEE: parseFloat(totalBookingFee.toFixed(2)),
            BOOKING_FEE_TYPE: BookingFeeType,
            finalAmount: FINAL_PRICE,
            totalTickets,
            totalPrice: parseFloat(totalPrice.toFixed(2)),
            totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
            SGST: isMaharashtra ? 9 : 0,
            CGST: isMaharashtra ? 9 : 0,
            IGST: isMaharashtra ? 0 : 18,
            SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
            CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
            IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
            totalTaxPrice,
            message: "Tax and booking fee calculated successfully.",
        });

    } catch (error) {
        console.error("❌ Error in getPayableCharted:", error);
        if (connection) {
            await mm.rollbackConnectionN(connection);
        }
        return res.status(500).json({
            code: 300,
            message: "Something went wrong while processing the booking.",
            error: error.message,
        });
    }
};

exports.addCartDetails21 = async (req, res) => {
    const connection = await mm.openConnectionAwait();

    try {
        const { CART_DETAILS = [], CART_MASTER = [] } = req.body;
        const supportKey = '1123456789';

        const EVENT_TICKET_BOOKING_ID = req.body.EVENT_TICKET_BOOKING_ID;
        const NO_OF_SEATS = req.body.NO_OF_SEATS;
        const SEAT_NUMBERS = req.body.SEAT_NUMBERS;
        const STATUS = 'P';
        const TEMP_UNIQUE_ID = req.body.TEMP_UNIQUE_ID;
        const SESSION_ID = req.body.SESSION_ID;
        const SECTION_NAME = req.body.SECTION_NAME;
        const updatedDate = new Date();

        if (!Array.isArray(CART_DETAILS) || CART_DETAILS.length === 0 || !Array.isArray(CART_MASTER) || CART_MASTER.length === 0) {
            return res.status(400).json({
                code: 400,
                message: "CART_DETAILS and CART_MASTER must be non-empty arrays."
            });
        }

        const cartMaster = CART_MASTER[0];
        const totalAmount = parseFloat(cartMaster.TOTAL_AMOUNT || 0);
        const amountInPaise = Math.round(totalAmount * 100);

        const key_id = process.env.RAZORPAY_KEY_ID;
        const key_secret = process.env.RAZORPAY_KEY_SECRET;

        if ((totalAmount > 0) && (!key_id || !key_secret)) {
            return res.status(500).json({
                code: 500,
                message: "Razorpay keys not configured in environment."
            });
        }

        let RAZ_ORDER_ID = null;

        if (totalAmount > 0) {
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

        const systemDate = mm.getSystemDate();

        var cartData = {
            MEMBER_ID: cartMaster.MEMBER_ID,
            NO_OF_SEATS: cartMaster.NO_OF_SEATS,
            CART_DATETIME: systemDate,
            RAZ_ORDER_ID,
            CART_AMOUNT: totalAmount.toFixed(2),
            EVENT_TICKET_BOOKING_ID: cartMaster.EVENT_TICKET_BOOKING_ID,
            BOOKING_STATUS: cartMaster.BOOKING_STATUS || "C",
            CART_CREATE_DATETIME: systemDate,
            EVENT_NAME: cartMaster.EVENT_NAME,
            VENUE_NAME: cartMaster.VENUE_NAME,
            VENUE_CITY: cartMaster.VENUE_CITY,
            SHOW_DATE: cartMaster.SHOW_DATE,
            SHOW_TIME: cartMaster.SHOW_TIME,
            MEMBER_NAME: cartMaster.MEMBER_NAME,
            MEMBER_EMAIL: cartMaster.MEMBER_EMAIL,
            MEMBER_MOBILE: cartMaster.MEMBER_MOBILE,
            MEMBERSHIP_NAME: cartMaster.MEMBERSHIP_NAME,
            MEMBERSHIP_DISCOUNT: cartMaster.MEMBERSHIP_DISCOUNT,
            COUPON_CODE: cartMaster.COUPON_CODE,
            COUPON_DISCOUNT: cartMaster.COUPON_DISCOUNT,
            EXTRA_INFORMATION_DATA: cartMaster.EXTRA_INFORMATION_DATA,
            IS_REFUNDED : 'NR',
			PAYMENT_TRANSACTION_BODY: cartMaster.PAYMENT_TRANSACTION_BODY,
            ADD_TICKET_BOOKING_BODY: cartMaster.ADD_TICKET_BOOKING_BODY
        };


        const savedMaster = await mm.executeDMLPromise(`INSERT INTO booking_cart_master SET ? `, cartData, supportKey, connection);

        const BOOKING_CART_ID = savedMaster.insertId;
        const detailEntries = [];
        let totalSeats = 0;
        let allSeatNumbers = [];

        for (const item of CART_DETAILS) {
            const MEMBER_ID = Number(item.USER_ID);
            const SECTION_NAME = item.SECTION_NAME;
            const BOOKING_FEE = Number(item.BOOKING_FEE || 0);
            const BOOKING_FEE_TYPE = item.BOOKING_FEE_TYPE;

            if (Array.isArray(item.SEAT_NUMBERS) && item.SEAT_NUMBERS.length > 0) {
                for (const seat of item.SEAT_NUMBERS) {
                    const price = Number(seat.price || 0);
                    let bookingFee = 0;

                    if (BOOKING_FEE_TYPE === 'P') {
                        bookingFee = +(price * BOOKING_FEE / 100).toFixed(2);
                    } else {
                        bookingFee = BOOKING_FEE;
                    }

                    const bookingFeeTax = +(bookingFee * 0.18).toFixed(2);
                    const total = price + bookingFee + bookingFeeTax;

                    totalSeats += 1;
                    allSeatNumbers.push(seat.seat);

                    detailEntries.push({
                        MEMBER_ID,
                        SECTION_NAME,
                        NO_OF_SEATS: "1",
                        SEAT_NUMBERS: seat.seat,
                        RAZ_ORDER_ID,
                        BOOKING_CART_ID,
                        BASE_AMOUNT: parseFloat(price.toFixed(2)),
                        BOOKING_FEE: parseFloat(bookingFee.toFixed(2)),
                        BOOKING_FEE_TAX: parseFloat(bookingFeeTax.toFixed(2)),
                        TOTAL_AMOUNT: parseFloat(total.toFixed(2))
                    });
                }
            } else {
                const amount = Number(item.AMOUNT || 0);
                const tickets = Number(item.NO_OF_TICKETS || 1);
                let bookingFee = 0;

                if (BOOKING_FEE_TYPE === 'P') {
                    bookingFee = +(amount * BOOKING_FEE / 100).toFixed(2);
                } else {
                    bookingFee = BOOKING_FEE;
                }

                const bookingFeeTax = +(bookingFee * 0.18).toFixed(2);
                const total = amount + bookingFee + bookingFeeTax;

                totalSeats += tickets;

                detailEntries.push({
                    MEMBER_ID,
                    SECTION_NAME,
                    NO_OF_SEATS: tickets.toString(),
                    SEAT_NUMBERS: null,
                    RAZ_ORDER_ID,
                    BOOKING_CART_ID,
                    BASE_AMOUNT: parseFloat(amount.toFixed(2)),
                    BOOKING_FEE: parseFloat(bookingFee.toFixed(2)),
                    BOOKING_FEE_TAX: parseFloat(bookingFeeTax.toFixed(2)),
                    TOTAL_AMOUNT: parseFloat(total.toFixed(2))
                });
            }
        }

        const insertQuery = `INSERT INTO booking_cart_details (MEMBER_ID, SECTION_NAME, NO_OF_SEATS, SEAT_NUMBERS, RAZ_ORDER_ID, BOOKING_CART_ID, BASE_AMOUNT, BOOKING_FEE, BOOKING_FEE_TAX, TOTAL_AMOUNT) VALUES ?`;

        const values = detailEntries.map(e => [
            e.MEMBER_ID,
            e.SECTION_NAME,
            e.NO_OF_SEATS,
            e.SEAT_NUMBERS,
            e.RAZ_ORDER_ID,
            e.BOOKING_CART_ID,
            e.BASE_AMOUNT,
            e.BOOKING_FEE,
            e.BOOKING_FEE_TAX,
            e.TOTAL_AMOUNT
        ]);

        const savedDetails = await mm.executeDMLPromise(insertQuery, [values], supportKey, connection);

        // const updateTempold = await mm.executeDMLPromise(`UPDATE temprory_hold_seats SET NO_OF_SEATS = ?, SEAT_NUMBERS = ?, STATUS = ?, UPDATED_DATETIME = ? WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`, [totalSeats, JSON.stringify(allSeatNumbers), STATUS, updatedDate, TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID], supportKey, connection);
        const updateTemp = await mm.executeDMLPromise(`UPDATE temprory_hold_seats SET NO_OF_SEATS = ?,  STATUS = ?, UPDATED_DATETIME = ? WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ? AND SESSION_ID = ?`, [totalSeats, STATUS, updatedDate, TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID, SESSION_ID], supportKey, connection);

        await mm.commitConnectionAwait(connection);
        return res.status(200).json({
            code: 200,
            message: "Cart saved successfully.",
            RAZ_ORDER_ID,
            BOOKING_CART_ID
        });

    } catch (error) {
        console.error("❌ Error in addTicketBookingDetails:", error);
        await mm.rollbackConnectionAwait(connection);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    } finally {
        if (connection && typeof connection.end === 'function') {
            connection.end(err => {
                if (err) console.error('Error ending connection:', err);
            });
        }
    }
};

exports.addTicketBookingDetails32 = async (req, res) => {

    const supportKey = req.headers['supportkey'];
    const connection = await mm.openConnectionAwait();
    const systemDate = mm.getSystemDate();

    try {
        let { bookings, HOSTING_TYPE, TRANSACTION_ID, USER_EMAIL, USER_ID, USER_NAME = "Customer", VENUE_ID, EVENT_ID, EVENT_SHORT_CODE, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, AGE_GROUP, TERMS_CONDITIONS, CGST, SGST, IGST, PAYMENT_METHOD, PAYMENT_PLATFORM, RAZ_SIGNATURE, RAZ_ORDER_ID, ADDITIONAL_MOBILE_NO, ADDITIONAL_USER_NAME, ADDITIONAL_EMAIL_ID, USER_MOBILE, BOOKING_FEE, BOOKING_FEE_TYPE, totalPrice, finalAmount, totalTaxPrice, IGSTPrice, SGSTPrice, CGSTPrice, discountPrice, USER_TYPE, TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID, SEAT_NUMBERS, BOOKING_DATE_START, BOOKING_DATE_END, CHECK_DATE_START, EARLY_ACCESS_DATE, reservedCountByType, seatIds, VENUE_CITY_NAME, TOTAL_BOOKING_FEE, IS_COUPON_USED, COUPON_DETAILS, discountedTickets, TICKET_TYPE, RESERVE_TICKET_NOS, IS_MEMBER, IS_PLAN_USED, PLAN_ID, TOTAL_DISCOUNT_RECIVED, DISCOUNT_TYPE, DISCOUNT_VALUE, NAME: PLAN_NAME, EVENT_IMAGE, EVENT_SCHEDULE_ID, EXTRA_INFORMATION_DATA, SESSION_ID, SEAT_IDS
        } = req.body

        var RESERVER_SEAT_BOOKINGS = 0;
        //const SEAT_IDS = seatIds.toString();
        const seatIdsArray = SEAT_IDS.split(",").map(seat => seat.trim());

        CGST = CGST / 100;
        SGST = SGST / 100;
        IGST = IGST / 100;

        if (!Array.isArray(bookings) || bookings.length === 0) {
            await mm.rollbackConnectionAwait(connection);
            return res.status(400).json({
                code: 400,
                message: "Input must be a non-empty array."
            });
        }

        if (!EVENT_SCHEDULE_ID) {
            await mm.rollbackConnectionAwait(connection);
            return res.status(400).json({
                code: 400,
                message: "EVENT_SCHEDULE_ID is required."
            });
        }

        const eventBooking = await mm.executeQueryDataAsync(`SELECT * FROM event_ticket_booking WHERE ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey);

        if (!eventBooking || eventBooking.length === 0) {
            await mm.rollbackConnectionAwait(connection);
            return res.status(404).json({
                code: 404,
                message: "Event ticket booking not found."
            });
        }

        if (HOSTING_TYPE == 'U') {

            const STATUS = 'B';
            const code = generateBookingCode();

            let baseAmount = 0;
            const preparedBookings = await Promise.all(bookings.map(async (entry) => {
                const base = parseFloat(entry.AMOUNT?.toString().replace(/[^0-9.-]+/g, '') || '0');
                baseAmount += base;

                const ticketCount = entry.NO_OF_TICKETS || entry.SEAT_NUMBERS?.length || 0;
                let fee = 0;
                if (entry.BOOKING_FEE_TYPE === 'R') {
                    fee = entry.BOOKING_FEE * ticketCount;
                } else if (entry.BOOKING_FEE_TYPE === 'P') {
                    fee = base * entry.BOOKING_FEE / 100;
                }

                const taxOnFee = fee * (IGST > 0 ? IGST : SGST + CGST);
                const totalAmt = base + fee + taxOnFee;

                return {
                    ...entry,
                    BOOKING_DATETIME: systemDate,
                    BOOKING_CODE: code,
                    CREATED_MODIFIED_DATETIME: systemDate,
                    AMOUNT: totalAmt,
                    PLAN_SEATS: reservedCountByType?.find(r => r.TYPE === entry.TYPE)?.RESERVED_COUNT || 0
                };
            }));

            const bookingValues = preparedBookings.map(booking => ([
                EVENT_TICKET_BOOKING_ID,
                USER_ID,
                USER_TYPE,
                Array.isArray(booking.SEAT_NUMBERS) ? booking.SEAT_NUMBERS.join(',') : booking.SEAT_NUMBERS,
                booking.AMOUNT,
                booking.SECTION_NAME,
                EVENT_ID,
                systemDate,
                code,
                booking.NO_OF_TICKETS
            ]));

            const seatNumbers = preparedBookings.flatMap(b => b.SEAT_NUMBERS || []);
            const sectionNames = [...new Set(preparedBookings.map(b => b.SECTION_NAME || ""))].join(', ');
            const numSeats = preparedBookings.reduce((total, b) => total + (b.NO_OF_TICKETS || b.SEAT_NUMBERS?.length || 0), 0);

            const bookingMasterDoc = {
                TRANSACTION_ID,
                USER_ID,
                EVENT_ID,
                VENUE_ID,
                SHOW_DATE,
                SHOW_TIME,
                TOTAL_AMOUNT: finalAmount,
                AMOUNT: totalPrice,
                TAX_AMOUNT: totalTaxPrice,
                SEAT_NUMBERS: seatNumbers.join(','),
                NUMBERS_OF_SEATS: numSeats,
                SECTION_NAMES: sectionNames,
                BOOKING_DATETIME: systemDate,
                BOOKING_CODE: code,
                CREATED_MODIFIED_DATETIME: systemDate,
                PAYMENT_STATUS: "Success",
                CGST, SGST, IGST,
                PAYMENT_METHOD,
                PAYMENT_PLATFORM,
                RAZ_SIGNATURE,
                RAZ_ORDER_ID,
                IGSTPrice,
                SGSTPrice,
                CGSTPrice,
                BOOKING_FEE_TYPE,
                BOOKING_FEE,
                USER_TYPE,
                TICKET_TYPE,
                RESERVE_TICKET_NOS,
                BOOKING_DATE_START,
                BOOKING_DATE_END,
                CHECK_DATE_START,
                EARLY_ACCESS_DATE,
                TOTAL_BOOKING_FEE,
                EVENT_SCHEDULE_DETAILS_ID: EVENT_SCHEDULE_ID,
                ADDITIONAL_USER_NAME,
                ADDITIONAL_MOBILE_NO,
                ADDITIONAL_EMAIL_ID,
                DISCOUNT_TYPE,
                DISCOUNT_AMOUNT: TOTAL_DISCOUNT_RECIVED,
                DISCOUNT_VALUE,
                PLAN_ID,
                PLAN_NAME,
                DISCOUNT_TICKETS: discountedTickets,
                EVENT_NAME,
                EVENT_TICKET_BOOKING_ID,
                BOOKING_DATA: JSON.stringify(bookings.map(b => ({ SECTION_NAME: b.SECTION_NAME, NO_OF_TICKETS: b.NO_OF_TICKETS }))),
                EXTRA_INFORMATION_DATA,
                VENUE_NAME
            };

            const bookingInsert = await mm.executeDMLPromise(`INSERT INTO user_ticket_booking SET ?`, [bookingMasterDoc], supportKey, connection);
            const BOOKING_ID = bookingInsert.insertId;

            await mm.executeDMLPromise(`UPDATE booking_cart_master SET BOOKING_STATUS = ?, CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ? WHERE RAZ_ORDER_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`, [STATUS, systemDate, TRANSACTION_ID, RAZ_ORDER_ID, EVENT_TICKET_BOOKING_ID], supportKey, connection);
			
			const insertQuery = `INSERT INTO event_ticket_booking_details (TICKET_BOOKING_EVENT_ID, USER_ID, USER_TYPE, SEAT_NUMBERS, AMOUNT, SECTION_NAME, EVENT_ID, BOOKING_DATETIME, BOOKING_CODE, NO_OF_TICKETS) VALUES ?`;

            await mm.executeDMLPromise(insertQuery, [bookingValues], supportKey, connection);

            if (IS_PLAN_USED) {
                await addPlanBenfits(RESERVE_TICKET_NOS, TOTAL_DISCOUNT_RECIVED, USER_ID, PLAN_ID, EVENT_NAME, EVENT_SCHEDULE_ID, EVENT_ID, SHOW_DATE, SHOW_TIME, VENUE_NAME, VENUE_CITY_NAME, EVENT_TICKET_BOOKING_ID, HOSTING_TYPE, VENUE_ID, discountedTickets, EVENT_IMAGE, connection, supportKey);
            }

            if (IS_COUPON_USED) {
                await addCouponDetails(COUPON_DETAILS, BOOKING_ID, connection, supportKey);
            }

            await generateTicketPDF(
                EVENT_NAME, VENUE_NAME, `${SHOW_DATE} ${SHOW_TIME}`, SHOW_DATE, SHOW_TIME,
                generateSectionTicketSummary(bookings), finalAmount, code, systemDate, BOOKING_ID,
                totalPrice, totalTaxPrice, USER_EMAIL, USER_NAME, USER_MOBILE, AGE_GROUP,
                TERMS_CONDITIONS, USER_ID, ADDITIONAL_MOBILE_NO, numSeats, IS_MEMBER,
                TRANSACTION_ID, EVENT_ID, ADDITIONAL_USER_NAME, ADDITIONAL_EMAIL_ID, connection, supportKey
            );

            await addMemberLogs(USER_ID, "event ticket booking", `Booked Event Ticket Successfully for Event ${EVENT_NAME}`, "Success", null, EVENT_ID, EVENT_SCHEDULE_ID, VENUE_ID, connection, supportKey);

            await mm.executeDMLPromise(`UPDATE temprory_hold_seats SET STATUS = ? WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ? AND HOSTING_TYPE = ? and SESSION_ID = ?`, [STATUS, TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID, HOSTING_TYPE, SESSION_ID], supportKey, connection);

            await mm.commitConnectionAwait(connection);

            return res.status(200).json({
                code: 200,
                message: "Booking confirmed. Single QR code generated successfully.",
                BOOKING_CODE: code
            });

        } else if (HOSTING_TYPE == 'C') {

            const STATUS = 'B';
            const code = generateBookingCode();

            let baseAmount = 0;
            const preparedBookings = await Promise.all(bookings.map(async (entry) => {
                const base = parseFloat(entry.AMOUNT?.toString().replace(/[^0-9.-]+/g, '') || '0');
                baseAmount += base;

                const ticketCount = entry.NO_OF_TICKETS || entry.SEAT_NUMBERS?.length || 0;
                let fee = 0;
                if (entry.BOOKING_FEE_TYPE === 'R') {
                    fee = entry.BOOKING_FEE * ticketCount;
                } else if (entry.BOOKING_FEE_TYPE === 'P') {
                    fee = base * entry.BOOKING_FEE / 100;
                }

                const taxOnFee = fee * (IGST > 0 ? IGST : SGST + CGST);
                const totalAmt = base + fee + taxOnFee;

                return {
                    ...entry,
                    BOOKING_DATETIME: systemDate,
                    BOOKING_CODE: code,
                    CREATED_MODIFIED_DATETIME: systemDate,
                    AMOUNT: totalAmt,
                    PLAN_SEATS: reservedCountByType?.find(r => r.TYPE === entry.TYPE)?.RESERVED_COUNT || 0
                };
            }));

            const bookingValues = preparedBookings.map(booking => ([
                EVENT_TICKET_BOOKING_ID,
                USER_ID,
                USER_TYPE,
                Array.isArray(booking.SEAT_NUMBERS) ? booking.SEAT_NUMBERS.join(',') : booking.SEAT_NUMBERS,
                booking.AMOUNT,
                booking.SECTION_NAME,
                EVENT_ID,
                systemDate,
                code,
                booking.NO_OF_TICKETS
            ]));

            const seatNumbers = preparedBookings.flatMap(b => b.SEAT_NUMBERS || []);
            const sectionNames = [...new Set(preparedBookings.map(b => b.SECTION_NAME || ""))].join(', ');
            const numSeats = preparedBookings.reduce((total, b) => total + (b.NO_OF_TICKETS || b.SEAT_NUMBERS?.length || 0), 0);

            const bookingMasterDoc = {
                TRANSACTION_ID, USER_ID, EVENT_ID, VENUE_ID, SHOW_DATE, SHOW_TIME, TOTAL_AMOUNT: finalAmount, AMOUNT: totalPrice, TAX_AMOUNT: totalTaxPrice, SEAT_NUMBERS: seatNumbers.join(','), NUMBERS_OF_SEATS: numSeats, SECTION_NAMES: sectionNames, BOOKING_DATETIME: systemDate, BOOKING_CODE: code, CREATED_MODIFIED_DATETIME: systemDate, PAYMENT_STATUS: "Success", CGST, SGST, IGST, PAYMENT_METHOD, PAYMENT_PLATFORM, RAZ_SIGNATURE, RAZ_ORDER_ID, IGSTPrice, SGSTPrice, CGSTPrice, BOOKING_FEE_TYPE, BOOKING_FEE, USER_TYPE, TICKET_TYPE, RESERVE_TICKET_NOS, BOOKING_DATE_START, BOOKING_DATE_END, CHECK_DATE_START, EARLY_ACCESS_DATE, TOTAL_BOOKING_FEE, EVENT_SCHEDULE_DETAILS_ID: EVENT_SCHEDULE_ID, ADDITIONAL_USER_NAME, ADDITIONAL_MOBILE_NO, ADDITIONAL_EMAIL_ID, DISCOUNT_TYPE, DISCOUNT_AMOUNT: TOTAL_DISCOUNT_RECIVED, DISCOUNT_VALUE, PLAN_ID, PLAN_NAME, DISCOUNT_TICKETS: discountedTickets, EVENT_NAME, EVENT_TICKET_BOOKING_ID, BOOKING_DATA: JSON.stringify(bookings.map(b => ({ SECTION_NAME: b.SECTION_NAME, NO_OF_TICKETS: b.NO_OF_TICKETS }))), EXTRA_INFORMATION_DATA, VENUE_NAME
            };

            const bookingInsert = await mm.executeDMLPromise(`INSERT INTO user_ticket_booking SET ?`, [bookingMasterDoc], supportKey, connection);
            const BOOKING_ID = bookingInsert.insertId;

            await mm.executeDMLPromise(`UPDATE booking_cart_master SET BOOKING_STATUS = ?, CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ? WHERE RAZ_ORDER_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`, [STATUS, systemDate, TRANSACTION_ID, RAZ_ORDER_ID, EVENT_TICKET_BOOKING_ID], supportKey, connection);
			
			const insertQuery = `INSERT INTO event_ticket_booking_details (TICKET_BOOKING_EVENT_ID, USER_ID, USER_TYPE, SEAT_NUMBERS, AMOUNT, SECTION_NAME, EVENT_ID, BOOKING_DATETIME, BOOKING_CODE, NO_OF_TICKETS) VALUES ?`;

            await mm.executeDMLPromise(insertQuery, [bookingValues], supportKey, connection);

            if (IS_PLAN_USED) {
                await addPlanBenfits(RESERVE_TICKET_NOS, TOTAL_DISCOUNT_RECIVED, USER_ID, PLAN_ID, EVENT_NAME, EVENT_SCHEDULE_ID, EVENT_ID, SHOW_DATE, SHOW_TIME, VENUE_NAME, VENUE_CITY_NAME, EVENT_TICKET_BOOKING_ID, HOSTING_TYPE, VENUE_ID, discountedTickets, EVENT_IMAGE, connection, supportKey);
            }

            if (IS_COUPON_USED) {
                await addCouponDetails(COUPON_DETAILS, BOOKING_ID, connection, supportKey);
            }

            await generateTicketPDF(
                EVENT_NAME, VENUE_NAME, `${SHOW_DATE} ${SHOW_TIME}`, SHOW_DATE, SHOW_TIME,
                generateSectionTicketSummary(bookings), finalAmount, code, systemDate, BOOKING_ID,
                totalPrice, totalTaxPrice, USER_EMAIL, USER_NAME, USER_MOBILE, AGE_GROUP,
                TERMS_CONDITIONS, USER_ID, ADDITIONAL_MOBILE_NO, numSeats, IS_MEMBER,
                TRANSACTION_ID, EVENT_ID, ADDITIONAL_USER_NAME, ADDITIONAL_EMAIL_ID, connection, supportKey
            );

            for (const seatId of seatIdsArray) {
                await mm.executeDMLPromise(
                    `UPDATE charted_seat_layout 
                 SET S_IB = 'B', S_U = ?
                 WHERE id = ? AND EVENT_TICKET_BOOKING_ID = ?`,
                    [TEMP_UNIQUE_ID, seatId, bookings[0].TICKET_BOOKING_EVENT_ID],
                    supportKey,
                    connection
                );
            }
            await addMemberLogs(USER_ID, "event ticket booking", `Booked Event Ticket Successfully for Event ${EVENT_NAME}`, "Success", null, EVENT_ID, EVENT_SCHEDULE_ID, VENUE_ID, connection, supportKey);

            await mm.executeDMLPromise(`UPDATE temprory_hold_seats SET STATUS = ? WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ? AND HOSTING_TYPE = ? and SESSION_ID = ?`, [STATUS, TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID, HOSTING_TYPE, SESSION_ID], supportKey, connection);

            await mm.commitConnectionAwait(connection);

            return res.status(200).json({
                code: 200,
                message: "Booking confirmed. Single QR code generated successfully.",
                BOOKING_CODE: code
            });

        }

    } catch (error) {
        console.error("❌ Error in addTicketBookingDetails:", error);
        await mm.rollbackConnectionAwait(connection);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    } finally {
        if (connection && typeof connection.end === 'function') {
            connection.end(err => {
                if (err) console.error('Error ending connection:', err);
            });
        }
    }
};

exports.addTicketBookingDetailsAdmin32 = async (req, res) => {
    const connection = await mm.openConnectionAwait();
    try {
        var supportKey = req.headers['supportkey'];
        const bookings = req.body.bookings;
        const HOSTING_TYPE = req.body.HOSTING_TYPE;
        const TRANSACTION_ID = req.body.TRANSACTION_ID;
        const USER_EMAIL = req.body.USER_EMAIL;
        const USER_NAME = req.body.USER_NAME ? req.body.USER_NAME : "Customer";
        var VENUE_ID = req.body.VENUE_ID;
        var EVENT_ID = req.body.EVENT_ID;
        var VENUE_SHORT_CODE = req.body.VENUE_SHORT_CODE;
        var EVENT_SHORT_CODE = req.body.EVENT_SHORT_CODE;
        var EVENT_NAME = req.body.EVENT_NAME;
        var VENUE_NAME = req.body.VENUE_NAME;
        var SHOW_DATE = req.body.SHOW_DATE;
        var SHOW_TIME = req.body.SHOW_TIME;
        var AGE_GROUP = req.body.AGE_GROUP;
        var TERMS_CONDITIONS = req.body.TERMS_CONDITIONS;
        var PAYMENT_METHOD = req.body.PAYMENT_METHOD;
        var PAYMENT_PLATFORM = req.body.PAYMENT_PLATFORM;
        var RAZ_SIGNATURE = req.body.RAZ_SIGNATURE;
        var RAZ_ORDER_ID = req.body.RAZ_ORDER_ID;
        var ADDITIONAL_MOBILE_NO = req.body.ADDITIONAL_MOBILE_NO;
        var ADDITIONAL_USER_NAME = req.body.ADDITIONAL_USER_NAME;
        var ADDITIONAL_EMAIL_ID = req.body.ADDITIONAL_EMAIL_ID;
        var USER_MOBILE = req.body.USER_MOBILE;
        var USER_TYPE = req.body.USER_TYPE;
        var IS_COMPLIMENTARY = req.body.IS_COMPLIMENTARY;
        var TEMP_UNIQUE_ID = req.body.TEMP_UNIQUE_ID;
        var BOOKING_FEE = req.body.BOOKING_FEE;
        var BOOKING_FEE_TYPE = req.body.BOOKING_FEE_TYPE;
        const seatIds = req.body.seatIds;
        let BOOKING_DATE_START = req.body.BOOKING_DATE_START;
        let BOOKING_DATE_END = req.body.BOOKING_DATE_END;
        let CHECK_DATE_START = req.body.CHECK_DATE_START;
        let EARLY_ACCESS_DATE = req.body.EARLY_ACCESS_DATE;
        let ORGANISER_ID = req.body.ORGANISER_ID;

        const EVENT_SCHEDULE_DETAILS_ID = req.body.EVENT_SCHEDULE_ID;
        const systemDate = mm.getSystemDate();
        //const connection = await mm.openConnectionAwait();
        const eventBooking = await mm.executeDMLPromise(`SELECT * FROM event_ticket_booking WHERE ID = ?`, [bookings[0].TICKET_BOOKING_EVENT_ID], supportKey, connection);
        const formattedShowDate = moment(SHOW_DATE).format("YYYY-MM-DD");  //  Fix here
        let seatArray;


        if (!eventBooking) {
            mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 404,
                message: "Event ticket booking not found"
            });
        }

        if (!EVENT_SCHEDULE_DETAILS_ID) {
            mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 400,
                message: "EVENT_SCHEDULE_ID is required."
            });
        }




        let checkQuery = `SELECT ID FROM ${member} WHERE MOBILE_NO = ? `;
        let USER_ID;

        const checkResults = await mm.executeDMLPromise(checkQuery, [USER_MOBILE], supportKey, connection);

        if (checkResults.length > 0) {
            USER_ID = checkResults[0].ID;
        } else {
            const insertResults = await mm.executeDMLPromise(`INSERT INTO ${member} (NAME,EMAIL_ID,MOBILE_NO ,STATUS,IS_MOBILE_VERIFIED,IS_EMAIL_VERIFIED,IS_REGISTERED,CLIENT_ID) VALUES (?,?,?,?,?,?,?,?)`, [USER_NAME, USER_EMAIL, USER_MOBILE, 1, 0, 0, 0, 1], supportKey, connection);
            USER_ID = insertResults.insertId;
        }
        if (HOSTING_TYPE == "U") {
            try {
                seatArray = bookings.map(b => ({
                    TYPE: b.SECTION_NAME,
                    QUANTITY: b.NO_OF_TICKETS
                }));
                let totalSeats = seatArray.reduce((sum, seat) => sum + seat.QUANTITY, 0);

                await mm.executeDMLPromise(`INSERT INTO temprory_hold_seats (EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_NUMBERS, TEMP_UNIQUE_ID, STATUS, HOSTING_TYPE, USER_ID, IS_PLAN_USED, CLIENT_ID) VALUES (?,?,?,?,?,?,?,?,?)`, [bookings[0].TICKET_BOOKING_EVENT_ID, totalSeats, JSON.stringify(seatArray), TEMP_UNIQUE_ID, 'P', HOSTING_TYPE, USER_ID, 0, 1], supportKey, connection);


                if (!Array.isArray(seatArray) || seatArray.length === 0) {
                    throw new Error("Empty or invalid seat array.");
                }

                for (const seat of seatArray) {
                    const sectionDetails = await mm.executeDMLPromise(
                        `SELECT * FROM event_uncharted_seatlayout_details WHERE (SEAT_TYPE = ? OR SEAT_TYPE_NAME = ?) AND EVENT_TICKET_BOOKING_ID = ?`,
                        [seat.TYPE, seat.TYPE, bookings[0].TICKET_BOOKING_EVENT_ID],
                        supportKey,
                        connection
                    );

                    const holdResult = await mm.executeDMLPromise(
                        `SELECT SEAT_NUMBERS FROM temprory_hold_seats 
             WHERE TEMP_UNIQUE_ID != ? AND EVENT_TICKET_BOOKING_ID = ? AND HOSTING_TYPE = ? AND STATUS = 'P'`,
                        [TEMP_UNIQUE_ID, bookings[0].TICKET_BOOKING_EVENT_ID, HOSTING_TYPE],
                        supportKey,
                        connection
                    );

                    let holdTotal = 0;
                    for (const rec of holdResult) {
                        if (rec.SEAT_NUMBERS) {
                            const heldSeats = JSON.parse(rec.SEAT_NUMBERS);
                            heldSeats.forEach(hs => {
                                if (hs.TYPE === seat.TYPE) {
                                    holdTotal += parseInt(hs.QUANTITY);
                                }
                            });
                        }
                    }

                    if (!sectionDetails.length) {
                        throw new Error(`Section ${seat.TYPE} not found in layout.`);
                    }

                    const section = sectionDetails[0];
                    const totalBooked = parseInt(section.REGULAR_BOOKED || 0) + holdTotal;
                    const totalAvailable = parseInt(section.REGULAR_SEATS || 0);

                    if (totalAvailable - totalBooked < parseInt(seat.QUANTITY)) {
                        await mm.rollbackConnectionAwait(connection);
                        return res.status(400).json({
                            code: 300,
                            message: `Insufficient seats available in section "${seat.TYPE}".`,
                            seatStatus: "locked_by_another_user"
                        });
                    }
                }
            } catch (err) {
                await mm.rollbackConnectionAwait(connection);
                return res.status(400).json({
                    code: 300,
                    message: "Invalid seat data or layout check failed.",
                    seatStatus: "invalid_seat_check"
                });
            }
            let baseAmount = 0;

            if (!Array.isArray(bookings) || bookings.length === 0) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 400,
                    message: "Input must be a non-empty array."
                });
            }

            const code = generateBookingCode();

            const preparedBookings = bookings.map(entry => {
                const baseAmountForThisLineItem = typeof entry.AMOUNT === 'string'
                    ? parseFloat(entry.AMOUNT.replace(/[^0-9.-]+/g, ''))
                    : parseFloat(entry.AMOUNT);

                const lineTotalAmount = entry.AMOUNT * (entry.NO_OF_TICKETS || 0);
                baseAmount += lineTotalAmount;

                return {
                    ...entry,
                    USER_ID: USER_ID,
                    BOOKING_DATETIME: systemDate,
                    BOOKING_CODE: code,
                    CREATED_MODIFIED_DATETIME: systemDate,
                    AMOUNT: lineTotalAmount,
                };
            });


            const savedBookings = [];
            for (const booking of preparedBookings) {
                const insertResult = await mm.executeDMLPromise(
                    `INSERT INTO event_ticket_booking_details SET ?`,
                    [booking],
                    supportKey,
                    connection
                );
                savedBookings.push({
                    ...booking,
                    ID: insertResult.insertId
                });
            }

            const amount = baseAmount;
            const tax = 0;
            const totalAmount = baseAmount;

            const seatNumbers = savedBookings.flatMap(b => b.SEAT_NUMBERS || []);
            const bookingDatetime = systemDate;
            const numSeats = savedBookings.reduce((total, b) => total + (b.NO_OF_TICKETS ? parseInt(b.NO_OF_TICKETS) : (b.SEAT_NUMBERS?.length || 0)), 0);

            const bookingMasterDoc = {
                TRANSACTION_ID,
                USER_ID: USER_ID,
                EVENT_ID,
                VENUE_ID,
                SHOW_DATE: formattedShowDate,//SHOW_DATE_formattedDate,
                SHOW_TIME,
                TOTAL_AMOUNT: totalAmount,
                AMOUNT: amount,
                //  SEAT_NUMBERS: seatNumbers,
                NUMBERS_OF_SEATS: numSeats,
                //  SECTION_NAMES: [...new Set(savedBookings.map(b => b.SECTION_NAME || ""))],
                BOOKING_DATETIME: bookingDatetime,
                BOOKING_CODE: savedBookings[0].BOOKING_CODE,
                CREATED_MODIFIED_DATETIME: systemDate,
                PAYMENT_STATUS: "Success",
                USER_TYPE,
                PAYMENT_METHOD,
                PAYMENT_PLATFORM,
                IS_COMPLIMENTARY,
                BOOKING_DATE_START,
                BOOKING_DATE_END,
                CHECK_DATE_START,
                EARLY_ACCESS_DATE,
                ORGANISER_ID: ORGANISER_ID,
                EVENT_SCHEDULE_DETAILS_ID: EVENT_SCHEDULE_DETAILS_ID,
                BOOKING_DATA: JSON.stringify(
                    bookings.map(b => ({
                        SECTION_NAME: b.SECTION_NAME,
                        NO_OF_TICKETS: b.NO_OF_TICKETS
                    }))
                ),
                EVENT_NAME,
                SEAT_NUMBERS: JSON.stringify(seatNumbers || []),
                SECTION_NAMES: [...new Set(savedBookings.map(b => b.SECTION_NAME || ""))].join(', '), // or JSON.stringify(...)
                EVENT_TICKET_BOOKING_ID: bookings[0].TICKET_BOOKING_EVENT_ID,
				VENUE_NAME
            }

            const bookingInsert = await mm.executeDMLPromise(`INSERT INTO user_ticket_booking SET ?`, [bookingMasterDoc], supportKey, connection);
            const BOOKING_ID = bookingInsert.insertId;

            // Fetch seat layout for this booking
            let layout = await mm.executeDMLPromise(
                `SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?`,
                [bookings[0].TICKET_BOOKING_EVENT_ID],
                supportKey,
                connection
            );

            let totalBooked = 0;
            let totalRevenue = 0;

            for (const booking of savedBookings) {
                const sectionName = (booking.SECTION_NAME || "").trim();
                const section = layout.find(item =>
                    item.SEAT_TYPE_NAME?.trim().toLowerCase() === sectionName.toLowerCase()
                );

                if (!section) {
                    console.warn(`No matching section found for SECTION_NAME: "${sectionName}"`);
                    continue;
                }

                const bookedCount = parseInt(booking.NO_OF_TICKETS || 0);
                const amount = parseFloat(booking.AMOUNT || 0);

                section.REGULAR_BOOKED = (section.REGULAR_BOOKED || 0) + bookedCount;
                section.TOTAL_BOOKED = (section.TOTAL_BOOKED || 0) + bookedCount;


                totalBooked += bookedCount;
                totalRevenue += amount;

                //  Update modified section back into DB
                await mm.executeDMLPromise(
                    `UPDATE event_uncharted_seatlayout_details SET REGULAR_BOOKED = ?, TOTAL_BOOKED = ?, CREATED_MODIFIED_DATE = ? WHERE ID = ?`,
                    [section.REGULAR_BOOKED, section.TOTAL_BOOKED, systemDate, section.ID],
                    supportKey,
                    connection
                );
            }
            const formattedShowDateTimeForPDF = SHOW_DATE +" "+ SHOW_TIME ;

            const IS_MEMBER = null;
             const SEAT_SUMMARY = generateSectionTicketSummary(req.body.bookings);
            // const code1 = generateTicketPDF(EVENT_NAME, VENUE_NAME, formattedShowDateTimeForPDF, SHOW_DATE, SHOW_TIME, SEAT_SUMMARY, totalAmount.toFixed(2), savedBookings[0].BOOKING_CODE, systemDate, BOOKING_ID, amount, tax, USER_EMAIL, USER_NAME, USER_MOBILE, AGE_GROUP, TERMS_CONDITIONS, USER_ID, ADDITIONAL_MOBILE_NO, numSeats, IS_MEMBER, TRANSACTION_ID, EVENT_ID, ADDITIONAL_USER_NAME, ADDITIONAL_EMAIL_ID, connection, supportKey);

            // addMemberLogs(USER_ID, "event ticket booking", `Booked Event Ticket Successfully for Event ${EVENT_NAME} `, "Success", null, EVENT_ID, EVENT_SCHEDULE_DETAILS_ID, VENUE_ID, connection, supportKey);
            await mm.executeDMLPromise(`UPDATE temprory_hold_seats SET STATUS = ? WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ? AND HOSTING_TYPE = ?`, ['B', TEMP_UNIQUE_ID, bookings[0].TICKET_BOOKING_EVENT_ID, HOSTING_TYPE], supportKey, connection);
            // await mm.executeDMLN(`UPDATE event_ticket_booking SET BOOKED_SEATS = BOOKED_SEATS + ?, AVAILABLE_FOR_BOOKING = AVAILABLE_FOR_BOOKING - ? , TOTAL_BASE_PRICE = TOTAL_BASE_PRICE + ?  WHERE ID = ?`,
            //     [
            //         totalBooked,
            //         totalBooked,
            //         totalAmount,
            //         bookings[0].TICKET_BOOKING_EVENT_ID

            //     ],
            //     supportKey, connection
            // );
            mm.commitConnectionAwait(connection);
            res.status(200).json({
                code: 200,
                message: "Booking confirmed at admin counter. QR code generated successfully.",
                BOOKING_CODE: savedBookings[0].BOOKING_CODE,
                BOOKING_ID,
                SEAT_LAYOUT_JSON: layout
            });

        } else if (HOSTING_TYPE == "C") {
            const seatIdsArray = seatIds.split(",").map(seat => seat.trim());
            const noOfSeats = seatIdsArray.length;

            const conflictingSeats = await mm.executeDMLPromise(
                `SELECT * FROM temprory_hold_seats  WHERE EVENT_TICKET_BOOKING_ID = ?  AND STATUS IN ('P', 'PR', 'B')  AND SEAT_NUMBERS IN (${[...seatIdsArray]})`, [bookings[0].TICKET_BOOKING_EVENT_ID],//seatIdsArray[0]
                supportKey,
                connection
            );



            if (conflictingSeats.length > 0) {
                await mm.rollbackConnectionAwait(connection);
                return res.status(400).json({
                    code: 400,
                    message: "Selected seats are under booking by someone else"
                });
            }

            // Hold seats temporarily
            await mm.executeDMLPromise(
                `INSERT INTO temprory_hold_seats 
             (EVENT_TICKET_BOOKING_ID, STATUS, NO_OF_SEATS, SEAT_NUMBERS, TEMP_UNIQUE_ID, HOSTING_TYPE, USER_ID)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                    bookings[0].TICKET_BOOKING_EVENT_ID,
                    'P',
                    noOfSeats,
                    seatIds,
                    TEMP_UNIQUE_ID,
                    HOSTING_TYPE,
                    USER_ID
                ],
                supportKey,
                connection
            );

            // Process bookings
            let baseAmount = 0;
            const formattedDate = SHOW_DATE.replace(/-/g, '');
            const formattedTime = moment(SHOW_TIME, ["h:mm A"]).format("HH:mm");

            // Get booking count for unique code
            const userTicketBookingCount = await mm.executeDMLPromise(
                `SELECT COUNT(*) as count FROM user_ticket_booking 
             WHERE EVENT_ID = ? AND VENUE_ID = ? AND SHOW_DATE = ? AND SHOW_TIME = ?`,
                [EVENT_ID, VENUE_ID, SHOW_DATE, SHOW_TIME],
                supportKey,
                connection
            );

            const bookingCount = userTicketBookingCount[0].count + 1;
            // const bookingCode = `TK/${VENUE_SHORT_CODE}/${EVENT_SHORT_CODE}/${formattedDate}/${formattedTime}/${bookingCount}`;
            const bookingCode = generateBookingCode();

            // Prepare and insert booking details
            const preparedBookings = bookings.map(entry => {
                const seatNumbers = Array.isArray(entry.SEAT_NUMBERS) ? entry.SEAT_NUMBERS : [entry.SEAT_NUMBERS];
                const amount = typeof entry.AMOUNT === 'string'
                    ? parseFloat(entry.AMOUNT.replace(/[^0-9.-]+/g, ''))
                    : parseFloat(entry.AMOUNT);

                baseAmount += amount;

                return {
                    TICKET_BOOKING_EVENT_ID: entry.TICKET_BOOKING_EVENT_ID,
                    SECTION_NAME: entry.SECTION_NAME,
                    SEAT_NUMBERS: JSON.stringify(seatNumbers),
                    AMOUNT: amount,
                    USER_ID: USER_ID,
                    BOOKING_DATETIME: systemDate,
                    BOOKING_CODE: bookingCode,
                    CREATED_MODIFIED_DATETIME: systemDate,
                    NO_OF_TICKETS: 1
                    //,SEAT_IDS: seatIds
                };
            });

            // Insert booking details
            const savedBookings = [];
            for (const booking of preparedBookings) {
                const insertResult = await mm.executeDMLPromise(
                    `INSERT INTO event_ticket_booking_details SET ?`,
                    [booking],
                    supportKey,
                    connection
                );
                savedBookings.push({
                    ...booking,
                    ID: insertResult.insertId
                });
            }

            // Calculate totals
            const amount = baseAmount;
            const tax = 0;
            const totalAmount = baseAmount;
            const seatNumbers = savedBookings.flatMap(b => JSON.parse(b.SEAT_NUMBERS || '[]'));
            const bookingDatetime = systemDate;
            const numSeats = savedBookings.reduce((total, booking) => {
                return total + (JSON.parse(booking.SEAT_NUMBERS || '[]').length);
            }, 0);
            const bookingDataBySection = bookings.reduce((acc, booking) => {
                const existingSection = acc.find(item => item.SECTION_NAME === booking.SECTION_NAME);
                if (existingSection) {
                    existingSection.NO_OF_TICKETS += 1;
                } else {
                    acc.push({
                        SECTION_NAME: booking.SECTION_NAME,
                        NO_OF_TICKETS: 1
                    });
                }
                return acc;
            }, []);
            // Create master booking record
            const bookingMasterDoc = {
                TRANSACTION_ID,
                USER_ID: USER_ID,
                EVENT_ID: EVENT_ID,
                VENUE_ID: VENUE_ID,
                SHOW_DATE: SHOW_DATE,
                SHOW_TIME: SHOW_TIME,
                TOTAL_AMOUNT: totalAmount.toFixed(2),
                AMOUNT: amount,
                TAX_AMOUNT: tax,
                SEAT_NUMBERS: JSON.stringify(seatNumbers),
                NUMBERS_OF_SEATS: numSeats,
                SECTION_NAMES: [...new Set(savedBookings.map(b => b.SECTION_NAME || ""))].join(','),
                BOOKING_DATETIME: bookingDatetime,
                BOOKING_CODE: bookingCode,
                CREATED_MODIFIED_DATETIME: systemDate,
                PAYMENT_STATUS: "Success",
                USER_TYPE: USER_TYPE,
                PAYMENT_METHOD: PAYMENT_METHOD,
                PAYMENT_PLATFORM: PAYMENT_PLATFORM,
                IS_COMPLIMENTARY: IS_COMPLIMENTARY,
                SEAT_IDS: seatIds,
                BOOKING_DATE_START: BOOKING_DATE_START,
                BOOKING_DATE_END: BOOKING_DATE_END,
                CHECK_DATE_START: CHECK_DATE_START,
                EARLY_ACCESS_DATE: EARLY_ACCESS_DATE,
                ORGANISER_ID: ORGANISER_ID,
                EVENT_SCHEDULE_DETAILS_ID: EVENT_SCHEDULE_DETAILS_ID,
                EVENT_NAME: EVENT_NAME,
                VENUE_NAME: VENUE_NAME,
                // BOOKING_DATA: JSON.stringify(bookings.map(b => ({ SECTION_NAME: b.SECTION_NAME, NO_OF_TICKETS: b.NO_OF_TICKETS }))),
                BOOKING_DATA: JSON.stringify(bookingDataBySection),
                EVENT_TICKET_BOOKING_ID: bookings[0].TICKET_BOOKING_EVENT_ID
            };

            const bookingInsert = await mm.executeDMLPromise(
                `INSERT INTO user_ticket_booking SET ?`,
                [bookingMasterDoc],
                supportKey,
                connection
            );
            const BOOKING_ID = bookingInsert.insertId;

            // Update seat layout in charted_seat_layout table
            // First get all seat details for the selected seats
            const seatDetails = await mm.executeDMLPromise(
                `SELECT * FROM charted_seat_layout 
             WHERE EVENT_TICKET_BOOKING_ID = ? AND id IN (${seatIdsArray.map(() => '?').join(',')})`,
                [bookings[0].TICKET_BOOKING_EVENT_ID, ...seatIdsArray],
                supportKey,
                connection
            );

            if (!seatDetails || seatDetails.length !== seatIdsArray.length) {
                await mm.rollbackConnectionAwait(connection);
                return res.status(400).json({
                    code: 400,
                    message: "Some selected seats not found in charted_seat_layout"
                });
            }

            // Update each seat to mark as booked (S_IB = 'B')
            for (const seatId of seatIdsArray) {
                await mm.executeDMLPromise(
                    `UPDATE charted_seat_layout 
                 SET S_IB = 'B', S_U = ?
                 WHERE id = ? AND EVENT_TICKET_BOOKING_ID = ?`,
                    [TEMP_UNIQUE_ID, seatId, bookings[0].TICKET_BOOKING_EVENT_ID],
                    supportKey,
                    connection
                );
            }

            // try {
            //     const rows = await mm.executeDMLPromise(
            //         `SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`,
            //         [bookings[0].TICKET_BOOKING_EVENT_ID],
            //         supportKey, connection
            //     );
            //     const numToBool = (val) => val === 1;
            //     let layoutsMap = new Map();
            //     rows.forEach((row) => {
            //         let layoutKeyObj = {};
            //         let rowKeyObj = {};
            //         let seatKeyObj = {};

            //         for (let col in row) {
            //             if (col.startsWith("R_")) {
            //                 rowKeyObj[col.substring(2)] = row[col];
            //             } else if (col.startsWith("S_")) {
            //                 seatKeyObj[col.substring(2)] = row[col];
            //             } else if (col !== "EVENT_TICKET_BOOKING_ID") {
            //                 layoutKeyObj[col] = row[col]; // keep id
            //             }
            //         }

            //         // Boolean conversions at layout level
            //         if ("IA" in layoutKeyObj)
            //             layoutKeyObj.IA = numToBool(layoutKeyObj.IA);
            //         if ("ISSWN" in layoutKeyObj)
            //             layoutKeyObj.ISSWN = numToBool(layoutKeyObj.ISSWN);

            //         // Create grouping key WITHOUT id
            //         let layoutKeyObjForGrouping = { ...layoutKeyObj };
            //         delete layoutKeyObjForGrouping.id;

            //         let layoutKey = JSON.stringify(layoutKeyObjForGrouping);
            //         if (!layoutsMap.has(layoutKey)) {
            //             layoutsMap.set(layoutKey, { ...layoutKeyObj, R: [] });
            //         }
            //         let layoutObj = layoutsMap.get(layoutKey);

            //         // Boolean conversions at row level
            //         if ("IRG" in rowKeyObj) rowKeyObj.IRG = numToBool(rowKeyObj.IRG);
            //         if ("IRH" in rowKeyObj) rowKeyObj.IRH = numToBool(rowKeyObj.IRH);
            //         if ("IRHS" in rowKeyObj) rowKeyObj.IRHS = numToBool(rowKeyObj.IRHS);

            //         // Find or add row
            //         let rowFound = layoutObj.R.find((r) => {
            //             let rCopy = { ...r };
            //             delete rCopy.ST;
            //             return JSON.stringify(rCopy) === JSON.stringify(rowKeyObj);
            //         });

            //         if (!rowFound) {
            //             rowFound = { ...rowKeyObj, ST: [] };
            //             layoutObj.R.push(rowFound);
            //         }

            //         // Boolean conversions at seat level
            //         ["IH", "IHS", "IS", "IN", "ICG", "ID", "M"].forEach((k) => {
            //             if (k in seatKeyObj) seatKeyObj[k] = numToBool(seatKeyObj[k]);
            //         });

            //         // Remove U if null or undefined
            //         if (seatKeyObj.U === null || seatKeyObj.U === undefined) {
            //             delete seatKeyObj.U;
            //         }

            //         // Add unique ID to the seat
            //         seatKeyObj.id = row.id;

            //         rowFound.ST.push(seatKeyObj);
            //     });

            //     let finalLayouts = Array.from(layoutsMap.values());

            //     // Sort seats in each row by N ascending
            //     finalLayouts.forEach((layout) => {
            //         layout.R.forEach((row) => {
            //             row.ST.sort((a, b) => (a.N || 0) - (b.N || 0));
            //         });
            //     });
            //     //write json to firbase
            //     mm.firebaseWrite(`tk/${bookings[0].TICKET_BOOKING_EVENT_ID}`, JSON.stringify(finalLayouts), (error) => {
            //         if (error) throw error;
            //         console.log("data inserted to firebase");
            //     });
            // } catch (error) {
            //     console.error("Error in getChartedSeatLayout API:", error);
            //     await mm.commitConnectionAwait(connection);
            //     return res
            //         .status(200)
            //         .json({ code: 300, message: "Something went wrong. Please try again after some time", data: "" });
            // }
            // Update temporary hold status to Booked
            await mm.executeDMLPromise(
                `UPDATE temprory_hold_seats 
             SET STATUS = 'B', UPDATED_DATETIME = ?
             WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`,
                [systemDate, TEMP_UNIQUE_ID, bookings[0].TICKET_BOOKING_EVENT_ID],
                supportKey,
                connection
            );

            await mm.commitConnectionAwait(connection);
            let finalLayouts = null;
            const rows = await mm.executeQueryAsync(
                    `SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`,
                    [bookings[0].TICKET_BOOKING_EVENT_ID],
                    supportKey
                );

            //code to fecth the updated seat_layout_json
            // try {
            //      rows = await mm.executeQueryAsync(
            //         `SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`,
            //         [bookings[0].TICKET_BOOKING_EVENT_ID],
            //         supportKey
            //     );

            //     const numToBool = (val) => val === 1;
            //     let layoutsMap = new Map();

            //     rows.forEach(row => {
            //         let layoutKeyObj = {};
            //         let rowKeyObj = {};
            //         let seatKeyObj = {};

            //         // Separate columns into layout, row, and seat properties
            //         for (let col in row) {
            //             if (col.startsWith("R_")) {
            //                 rowKeyObj[col.substring(2)] = row[col];
            //             } else if (col.startsWith("S_")) {
            //                 seatKeyObj[col.substring(2)] = row[col];
            //             } else if (col !== "EVENT_TICKET_BOOKING_ID") {
            //                 layoutKeyObj[col] = row[col];
            //             }
            //         }

            //         // Convert numeric booleans to real booleans at layout level
            //         if ("IA" in layoutKeyObj) layoutKeyObj.IA = numToBool(layoutKeyObj.IA);
            //         if ("ISSWN" in layoutKeyObj) layoutKeyObj.ISSWN = numToBool(layoutKeyObj.ISSWN);

            //         // Create grouping key (excluding id)
            //         let layoutKeyObjForGrouping = { ...layoutKeyObj };
            //         delete layoutKeyObjForGrouping.id;
            //         let layoutKey = JSON.stringify(layoutKeyObjForGrouping);

            //         if (!layoutsMap.has(layoutKey)) {
            //             layoutsMap.set(layoutKey, { ...layoutKeyObj, R: [] });
            //         }

            //         let layoutObj = layoutsMap.get(layoutKey);

            //         // Convert numeric booleans at row level
            //         if ("IRG" in rowKeyObj) rowKeyObj.IRG = numToBool(rowKeyObj.IRG);
            //         if ("IRH" in rowKeyObj) rowKeyObj.IRH = numToBool(rowKeyObj.IRH);
            //         if ("IRHS" in rowKeyObj) rowKeyObj.IRHS = numToBool(rowKeyObj.IRHS);

            //         // Find or create row
            //         let rowFound = layoutObj.R.find(r => {
            //             let rCopy = { ...r };
            //             delete rCopy.ST;
            //             return JSON.stringify(rCopy) === JSON.stringify(rowKeyObj);
            //         });

            //         if (!rowFound) {
            //             rowFound = { ...rowKeyObj, ST: [] };
            //             layoutObj.R.push(rowFound);
            //         }

            //         // Convert numeric booleans at seat level
            //         ["IH", "IHS", "IS", "IN", "ICG", "ID", "M"].forEach(k => {
            //             if (k in seatKeyObj) seatKeyObj[k] = numToBool(seatKeyObj[k]);
            //         });

            //         // Clean up U field
            //         if (seatKeyObj.U === null || seatKeyObj.U === undefined) {
            //             delete seatKeyObj.U;
            //         }

            //         // Add seat to row
            //         seatKeyObj.id = row.id;
            //         rowFound.ST.push(seatKeyObj);
            //     });

            //     // Convert map to array and sort seats
            //     finalLayouts = Array.from(layoutsMap.values());
            //     finalLayouts.forEach(layout => {
            //         layout.R.forEach(row => {
            //             row.ST.sort((a, b) => (a.N || 0) - (b.N || 0));
            //         });
            //     });

            //     finalLayouts.length > 0 ? JSON.stringify(finalLayouts) : null;
            // } catch (error) {
            //     console.error("Error in getChartedSeatLayout:", error);
            //     // throw error;
            //     //if (connection) await mm.rollbackConnectionAwait(connection);
            //     res.status(500).json({
            //         code: 500,
            //         message: "Error in getChartedSeatLayout:"
            //     });
            // }
           const formattedShowDateTimeForPDF = SHOW_DATE +" "+ SHOW_TIME ;
             const SEAT_SUMMARY = generateSectionTicketSummary(req.body.bookings);
           //  const code1 = generateTicketPDF(EVENT_NAME, VENUE_NAME, formattedShowDateTimeForPDF, SHOW_DATE, SHOW_TIME, SEAT_SUMMARY, totalAmount.toFixed(2), savedBookings[0].BOOKING_CODE, systemDate, BOOKING_ID, amount, tax, USER_EMAIL, USER_NAME, USER_MOBILE, AGE_GROUP, TERMS_CONDITIONS, USER_ID, ADDITIONAL_MOBILE_NO, numSeats, IS_MEMBER, TRANSACTION_ID, EVENT_ID, ADDITIONAL_USER_NAME, ADDITIONAL_EMAIL_ID, connection, supportKey);

            
            res.status(200).json({
                code: 200,
                message: "Booking confirmed at admin counter. QR code generated successfully.",
                BOOKING_CODE: bookingCode,
                BOOKING_ID: BOOKING_ID,
                seatDetails: seatDetails, // Return the updated seat details if needed
                SEAT_LAYOUT_JSON: rows
            });
        }
    } catch (error) {
        console.error("Error in addAndUpdateTicketBookings:", error);
        await mm.rollbackConnectionAwait(connection);
        res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.webhookHandler = async (req, res) => {

    const connection = await mm.openConnectionAwait()

    try {
        const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
        const signature = req.headers["x-razorpay-signature"];
        const systemDate = mm.getSystemDate();

        const event = req.body;
        const eventType = event.event;
        const payload = event.payload;
        const orderId = payload?.payment?.entity?.order_id || null;
        const paymentId = payload?.payment?.entity?.id || null;
        const paymentStatus = payload?.payment?.entity?.status || null;
        const reason = payload?.payment?.entity?.error_description || payload?.payment?.entity?.error_reason || "Unknown reason";
        const responseData = JSON.stringify(payload?.payment?.entity || {});
        const responseCode = paymentStatus || reason;

        const rawBody = JSON.stringify(req.body);

        var TRANSACTION_STATUS = '';
        var RESPONSE_MESSAGE = '';

        const expectedSignature = crypto
            .createHmac("sha256", secret)
            .update(rawBody)
            .digest("hex");

        if (expectedSignature !== signature) {
            console.error("Invalid webhook signature");
            return res.status(400).send("Invalid signature");
        }
		
		var getCartData = await mm.executeDMLPromise(`SELECT * from booking_cart_master where RAZ_ORDER_ID = ?`, [orderId], req.headers['supportkey'], connection)
		
		if (!getCartData.length) {
            console.error("No booking found for ORDER_ID:", orderId);
            return res.json({ status: "No booking found", orderId });
        }

        var results = await mm.executeDMLPromise(`INSERT INTO razorpay_webhook_logs SET ?`, { EVENT_TYPE: eventType, ORDER_ID: orderId, PAYMENT_ID: paymentId, STATUS: paymentStatus, PAYLOAD: JSON.stringify(event), }, req.headers['supportkey'], connection)

        const booking = getCartData[0];

        if (booking.BOOKING_STATUS === "B") {

            console.log("Ticket already issued for ORDER_ID:", orderId);

            await mm.commitConnectionAwait(connection);

            return res.json({ status: "Ticket already issued", orderId });

        } else if (booking.BOOKING_STATUS === 'C') {
			
            if ((eventType === "payment.captured" && paymentStatus === "captured") || (eventType === "order.paid" && paymentStatus === "captured")) {

                //var updateSuccessCart = await mm.executeDMLPromise(`UPDATE booking_cart_master SET BOOKING_STATUS = 'B',  CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ?, REASON = ? WHERE RAZ_ORDER_ID = ?`, [systemDate, paymentId, "", orderId], req.headers['supportkey'], connection)

                //console.log(`Booking marked as B for ORDER_ID: ${orderId}`);

                TRANSACTION_STATUS = "Success";
                RESPONSE_MESSAGE = "Transaction success";

                addPaymentTransactions(eventType, booking.PAYMENT_TRANSACTION_BODY, paymentId, TRANSACTION_STATUS, responseData, responseCode, RESPONSE_MESSAGE, systemDate, orderId, booking.ADD_TICKET_BOOKING_BODY, connection);

                await mm.commitConnectionAwait(connection);


            } else if (eventType === "payment.failed" || paymentStatus === "failed") {

                var updateFailCart = await mm.executeDMLPromise(`UPDATE booking_cart_master SET BOOKING_STATUS = 'F' , CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ?, REASON = ? WHERE RAZ_ORDER_ID = ?`, [systemDate, paymentId, reason, orderId], req.headers['supportkey'], connection)

                console.log(`Booking marked as F (failed) for ORDER_ID: ${orderId}`);

                TRANSACTION_STATUS = "Failed";
                RESPONSE_MESSAGE = "Transaction Failed";

                addPaymentTransactions(eventType, booking.PAYMENT_TRANSACTION_BODY, paymentId, TRANSACTION_STATUS, responseData, responseCode, RESPONSE_MESSAGE, systemDate, orderId, booking.ADD_TICKET_BOOKING_BODY, connection);

                await mm.commitConnectionAwait(connection);

            } else {

                await mm.commitConnectionAwait(connection);

                console.log(`Payment not captured yet for ORDER_ID: ${orderId}`);
            }
        }

        await mm.commitConnectionAwait(connection);

        return res.json({
            status: "ok",
            orderId,
            eventType,
            paymentStatus
        });

    } catch (error) {
        console.error("Webhook error:", error);

        await mm.rollbackConnectionAwait(connection);

        res.status(500).send("Internal server error");
    }
};

async function addPaymentTransactions(eventType, PAYMENT_TRANSACTION_BODY, PAYMENT_ID, TRANSACTION_STATUS, responseData, responseCode, RESPONSE_MESSAGE, systemDate, orderId, ADD_TICKET_BOOKING_BODY, connection) {

    if (typeof PAYMENT_TRANSACTION_BODY === "string") {
        PAYMENT_TRANSACTION_BODY = JSON.parse(PAYMENT_TRANSACTION_BODY);
    }

    const insertData = {
        USER_ID: PAYMENT_TRANSACTION_BODY.USER_ID,
        PAYMENT_MODE: PAYMENT_TRANSACTION_BODY.PAYMENT_MODE,
        TRANSACTION_DATE: PAYMENT_TRANSACTION_BODY.TRANSACTION_DATE,
        TRANSACTION_ID: PAYMENT_ID,
        TRANSACTION_STATUS: TRANSACTION_STATUS,
        TRANSACTION_AMOUNT: PAYMENT_TRANSACTION_BODY.TRANSACTION_AMOUNT,
        PAYLOAD: JSON.stringify(PAYMENT_TRANSACTION_BODY.PAYLOAD),
        RESPONSE_DATA: responseData,
        RESPONSE_CODE: responseCode,
        MERCHENT_ID: PAYMENT_TRANSACTION_BODY.MERCHENT_ID,
        RESPONSE_MESSAGE: RESPONSE_MESSAGE,
        CLIENT_ID: 1,
        SHOW_TIME: PAYMENT_TRANSACTION_BODY.SHOW_TIME,
        SHOW_DATE: PAYMENT_TRANSACTION_BODY.SHOW_DATE,
        VENUE_NAME: PAYMENT_TRANSACTION_BODY.VENUE_NAME,
        VENUE_CITY: PAYMENT_TRANSACTION_BODY.VENUE_CITY,
        EVENT_NAME: PAYMENT_TRANSACTION_BODY.EVENT_NAME,
        RAZ_ORDER_ID: orderId,
        CART_CREATED_DATETIME: systemDate,
        TRANSACTION_START_DATETIME: systemDate
    };

    try {

        if (eventType === "payment.failed" || eventType === "failed") {

            let STATUS = '';
            PAYMENT_TRANSACTION_BODY.TRANSACTION_STATUS = eventType;

            if (PAYMENT_TRANSACTION_BODY.TRANSACTION_STATUS === "failed" || PAYMENT_TRANSACTION_BODY.TRANSACTION_STATUS === "payment.failed") {
                STATUS = 'F';
            } else if (PAYMENT_TRANSACTION_BODY.TRANSACTION_STATUS === 'Cancel') {
                STATUS = 'CL';
            }

            const failPaymentResult = await mm.executeDMLPromise('INSERT INTO payment_gateway_transactions SET ?', insertData, "supportkey", connection)

            return failPaymentResult;

        } else {

            const successPaymentResult = await mm.executeDMLPromise('INSERT INTO payment_gateway_transactions SET ?', insertData, "supportkey", connection);

            await addTicketBookingDetails(ADD_TICKET_BOOKING_BODY, orderId, PAYMENT_ID, connection);

        }
    } catch (error) {
        console.log(error)
        await mm.rollbackConnectionAwait(connection);
        console.log("Something Went Wrong.");
    }
}

async function addTicketBookingDetails(ADD_TICKET_BOOKING_BODY, orderId, PAYMENT_ID, connection) {

    if (typeof ADD_TICKET_BOOKING_BODY === "string") {
        ADD_TICKET_BOOKING_BODY = JSON.parse(ADD_TICKET_BOOKING_BODY);
    }

    const systemDate = mm.getSystemDate();

    try {
        let insertTicketData = {
            bookings: ADD_TICKET_BOOKING_BODY.bookings,
            HOSTING_TYPE: ADD_TICKET_BOOKING_BODY.HOSTING_TYPE,
            TRANSACTION_ID: PAYMENT_ID,
            USER_EMAIL: ADD_TICKET_BOOKING_BODY.USER_EMAIL,
            USER_ID: ADD_TICKET_BOOKING_BODY.USER_ID,
            USER_NAME: "Customer",
            VENUE_ID: ADD_TICKET_BOOKING_BODY.VENUE_ID,
            EVENT_ID: ADD_TICKET_BOOKING_BODY.EVENT_ID,
            EVENT_NAME: ADD_TICKET_BOOKING_BODY.EVENT_NAME,
            VENUE_NAME: ADD_TICKET_BOOKING_BODY.VENUE_NAME,
            SHOW_DATE: ADD_TICKET_BOOKING_BODY.SHOW_DATE,
            SHOW_TIME: ADD_TICKET_BOOKING_BODY.SHOW_TIME,
            AGE_GROUP: ADD_TICKET_BOOKING_BODY.AGE_GROUP,
            TERMS_CONDITIONS: ADD_TICKET_BOOKING_BODY.TERMS_CONDITIONS,
            CGST: ADD_TICKET_BOOKING_BODY.CGST,
            SGST: ADD_TICKET_BOOKING_BODY.SGST,
            IGST: ADD_TICKET_BOOKING_BODY.IGST,
            PAYMENT_METHOD: ADD_TICKET_BOOKING_BODY.PAYMENT_METHOD,
            PAYMENT_PLATFORM: ADD_TICKET_BOOKING_BODY.PAYMENT_PLATFORM,
            RAZ_SIGNATURE: ADD_TICKET_BOOKING_BODY.RAZ_SIGNATURE,
            RAZ_ORDER_ID: orderId,
            ADDITIONAL_MOBILE_NO: ADD_TICKET_BOOKING_BODY.ADDITIONAL_MOBILE_NO,
            ADDITIONAL_USER_NAME: ADD_TICKET_BOOKING_BODY.ADDITIONAL_USER_NAME,
            ADDITIONAL_EMAIL_ID: ADD_TICKET_BOOKING_BODY.ADDITIONAL_EMAIL_ID,
            USER_MOBILE: ADD_TICKET_BOOKING_BODY.USER_MOBILE,
            BOOKING_FEE: ADD_TICKET_BOOKING_BODY.BOOKING_FEE,
            BOOKING_FEE_TYPE: ADD_TICKET_BOOKING_BODY.BOOKING_FEE_TYPE,
            totalPrice: ADD_TICKET_BOOKING_BODY.totalPrice,
            finalAmount: ADD_TICKET_BOOKING_BODY.finalAmount,
            totalTaxPrice: ADD_TICKET_BOOKING_BODY.totalTaxPrice,
            IGSTPrice: ADD_TICKET_BOOKING_BODY.IGSTPrice,
            SGSTPrice: ADD_TICKET_BOOKING_BODY.SGSTPrice,
            CGSTPrice: ADD_TICKET_BOOKING_BODY.CGSTPrice,
            discountPrice: ADD_TICKET_BOOKING_BODY.discountPrice,
            USER_TYPE: ADD_TICKET_BOOKING_BODY.USER_TYPE,
            TEMP_UNIQUE_ID: ADD_TICKET_BOOKING_BODY.TEMP_UNIQUE_ID,
            EVENT_TICKET_BOOKING_ID: ADD_TICKET_BOOKING_BODY.EVENT_TICKET_BOOKING_ID,
            SEAT_NUMBERS: ADD_TICKET_BOOKING_BODY.SEAT_NUMBERS,
            BOOKING_DATE_START: ADD_TICKET_BOOKING_BODY.BOOKING_DATE_START,
            BOOKING_DATE_END: ADD_TICKET_BOOKING_BODY.BOOKING_DATE_END,
            CHECK_DATE_START: ADD_TICKET_BOOKING_BODY.CHECK_DATE_START,
            EARLY_ACCESS_DATE: ADD_TICKET_BOOKING_BODY.EARLY_ACCESS_DATE,
            reservedCountByType: ADD_TICKET_BOOKING_BODY.reservedCountByType,
            seatIds: ADD_TICKET_BOOKING_BODY.seatIds,
            VENUE_CITY_NAME: ADD_TICKET_BOOKING_BODY.VENUE_CITY_NAME,
            TOTAL_BOOKING_FEE: ADD_TICKET_BOOKING_BODY.TOTAL_BOOKING_FEE,
            IS_COUPON_USED: ADD_TICKET_BOOKING_BODY.IS_COUPON_USED,
            COUPON_DETAILS: ADD_TICKET_BOOKING_BODY.COUPON_DETAILS,
            discountedTickets: ADD_TICKET_BOOKING_BODY.discountedTickets,
            TICKET_TYPE: ADD_TICKET_BOOKING_BODY.TICKET_TYPE,
            RESERVE_TICKET_NOS: ADD_TICKET_BOOKING_BODY.RESERVE_TICKET_NOS,
            IS_MEMBER: ADD_TICKET_BOOKING_BODY.IS_MEMBER,
            IS_PLAN_USED: ADD_TICKET_BOOKING_BODY.IS_PLAN_USED,
            PLAN_ID: ADD_TICKET_BOOKING_BODY.PLAN_ID,
            TOTAL_DISCOUNT_RECIVED: ADD_TICKET_BOOKING_BODY.TOTAL_DISCOUNT_RECIVED,
            DISCOUNT_TYPE: ADD_TICKET_BOOKING_BODY.DISCOUNT_TYPE,
            DISCOUNT_VALUE: ADD_TICKET_BOOKING_BODY.DISCOUNT_VALUE,
            NAME: ADD_TICKET_BOOKING_BODY.PLAN_NAME,
            EVENT_IMAGE: ADD_TICKET_BOOKING_BODY.EVENT_IMAGE,
            EVENT_SCHEDULE_ID: ADD_TICKET_BOOKING_BODY.EVENT_SCHEDULE_ID,
            EXTRA_INFORMATION_DATA: ADD_TICKET_BOOKING_BODY.EXTRA_INFORMATION_DATA,
            SESSION_ID: ADD_TICKET_BOOKING_BODY.SESSION_ID,
            SEAT_IDS: ADD_TICKET_BOOKING_BODY.SEAT_IDS,
        };

        var RESERVER_SEAT_BOOKINGS = 0;
        const seatIdsArray = (insertTicketData.SEAT_IDS || "")
            .split(",")
            .map(seat => seat.trim())
            .filter(Boolean);

        CGST = insertTicketData.CGST / 100;
        SGST = insertTicketData.SGST / 100;
        IGST = insertTicketData.IGST / 100;

        if (!Array.isArray(insertTicketData.bookings) || insertTicketData.bookings.length === 0) {
            await mm.rollbackConnectionAwait(connection);
            console.log("Input must be a non-empty array....")
        }

        if (!insertTicketData.EVENT_SCHEDULE_ID) {
            await mm.rollbackConnectionAwait(connection);
            console.log("EVENT_SCHEDULE_ID is required.")
        }

        const eventBooking = await mm.executeDMLPromise(`SELECT * FROM event_ticket_booking WHERE ID = ?`, [insertTicketData.EVENT_TICKET_BOOKING_ID], "supportKey", connection);

        if (!eventBooking || eventBooking.length === 0) {
            console.log("Event ticket booking not found...");
        }

        if (insertTicketData.HOSTING_TYPE == 'U') {

            const STATUS = 'B';
            const code = generateBookingCode();

            let baseAmount = 0;
            const preparedBookings = await Promise.all(insertTicketData.bookings.map(async (entry) => {
                const base = parseFloat(entry.AMOUNT?.toString().replace(/[^0-9.-]+/g, '') || '0');
                baseAmount += base;

                const ticketCount = entry.NO_OF_TICKETS || entry.SEAT_NUMBERS?.length || 0;
                let fee = 0;
                if (entry.BOOKING_FEE_TYPE === 'R') {
                    fee = entry.BOOKING_FEE * ticketCount;
                } else if (entry.BOOKING_FEE_TYPE === 'P') {
                    fee = base * entry.BOOKING_FEE / 100;
                }

                const taxOnFee = fee * (IGST > 0 ? IGST : SGST + CGST);
                const totalAmt = base + fee + taxOnFee;

                return {
                    ...entry,
                    BOOKING_DATETIME: systemDate,
                    BOOKING_CODE: code,
                    CREATED_MODIFIED_DATETIME: systemDate,
                    AMOUNT: totalAmt,
                    PLAN_SEATS: insertTicketData.reservedCountByType?.find(r => r.TYPE === entry.TYPE)?.RESERVED_COUNT || 0
                };
            }));

            const bookingValues = preparedBookings.map(booking => ([
                insertTicketData.EVENT_TICKET_BOOKING_ID,
                insertTicketData.USER_ID,
                insertTicketData.USER_TYPE,
                Array.isArray(booking.SEAT_NUMBERS) ? booking.SEAT_NUMBERS.join(',') : booking.SEAT_NUMBERS,
                booking.AMOUNT,
                booking.SECTION_NAME,
                insertTicketData.EVENT_ID,
                systemDate,
                code,
                booking.NO_OF_TICKETS
            ]));

            const seatNumbers = preparedBookings.flatMap(b => b.SEAT_NUMBERS || []);
            const sectionNames = [...new Set(preparedBookings.map(b => b.SECTION_NAME || ""))].join(', ');
            const numSeats = preparedBookings.reduce((total, b) => total + (b.NO_OF_TICKETS || b.SEAT_NUMBERS?.length || 0), 0);

            const bookingMasterDoc = {
                TRANSACTION_ID: insertTicketData.TRANSACTION_ID,
                USER_ID: insertTicketData.USER_ID,
                EVENT_ID: insertTicketData.EVENT_ID,
                VENUE_ID: insertTicketData.VENUE_ID,
                SHOW_DATE: insertTicketData.SHOW_DATE,
                SHOW_TIME: insertTicketData.SHOW_TIME,
                TOTAL_AMOUNT: insertTicketData.finalAmount,
                AMOUNT: insertTicketData.totalPrice,
                TAX_AMOUNT: insertTicketData.totalTaxPrice,
                SEAT_NUMBERS: seatNumbers.join(','),
                NUMBERS_OF_SEATS: numSeats,
                SECTION_NAMES: sectionNames,
                BOOKING_DATETIME: systemDate,
                BOOKING_CODE: code,
                CREATED_MODIFIED_DATETIME: systemDate,
                PAYMENT_STATUS: "Success",
                CGST: CGST,
                SGST: SGST,
                IGST: IGST,
                PAYMENT_METHOD: insertTicketData.PAYMENT_METHOD,
                PAYMENT_PLATFORM: insertTicketData.PAYMENT_PLATFORM,
                RAZ_SIGNATURE: insertTicketData.RAZ_SIGNATURE,
                RAZ_ORDER_ID: insertTicketData.RAZ_ORDER_ID,
                IGSTPrice: insertTicketData.IGSTPrice,
                SGSTPrice: insertTicketData.SGSTPrice,
                CGSTPrice: insertTicketData.CGSTPrice,
                BOOKING_FEE_TYPE: insertTicketData.BOOKING_FEE_TYPE,
                BOOKING_FEE: insertTicketData.BOOKING_FEE,
                USER_TYPE: insertTicketData.USER_TYPE,
                TICKET_TYPE: insertTicketData.TICKET_TYPE,
                RESERVE_TICKET_NOS: insertTicketData.RESERVE_TICKET_NOS,
                BOOKING_DATE_START: insertTicketData.BOOKING_DATE_START,
                BOOKING_DATE_END: insertTicketData.BOOKING_DATE_END,
                CHECK_DATE_START: insertTicketData.CHECK_DATE_START,
                EARLY_ACCESS_DATE: insertTicketData.EARLY_ACCESS_DATE,
                TOTAL_BOOKING_FEE: insertTicketData.TOTAL_BOOKING_FEE,
                EVENT_SCHEDULE_DETAILS_ID: insertTicketData.EVENT_SCHEDULE_ID,
                ADDITIONAL_USER_NAME: insertTicketData.ADDITIONAL_USER_NAME,
                ADDITIONAL_MOBILE_NO: insertTicketData.ADDITIONAL_MOBILE_NO,
                ADDITIONAL_EMAIL_ID: insertTicketData.ADDITIONAL_EMAIL_ID,
                DISCOUNT_TYPE: insertTicketData.DISCOUNT_TYPE,
                DISCOUNT_AMOUNT: insertTicketData.TOTAL_DISCOUNT_RECIVED,
                DISCOUNT_VALUE: insertTicketData.DISCOUNT_VALUE,
                PLAN_ID: insertTicketData.PLAN_ID,
                PLAN_NAME: insertTicketData.NAME,
                DISCOUNT_TICKETS: insertTicketData.discountedTickets,
                EVENT_NAME: insertTicketData.EVENT_NAME,
                EVENT_TICKET_BOOKING_ID: insertTicketData.EVENT_TICKET_BOOKING_ID,
                BOOKING_DATA: JSON.stringify(insertTicketData.bookings.map(b => ({ SECTION_NAME: b.SECTION_NAME, NO_OF_TICKETS: b.NO_OF_TICKETS }))),
                EXTRA_INFORMATION_DATA: insertTicketData.EXTRA_INFORMATION_DATA,
                VENUE_NAME: insertTicketData.VENUE_NAME
            };

            const bookingInsert = await mm.executeDMLPromise(`INSERT INTO user_ticket_booking SET ?`, [bookingMasterDoc], "supportKey", connection);
            const BOOKING_ID = bookingInsert.insertId;

            await mm.executeDMLPromise(`UPDATE booking_cart_master SET BOOKING_STATUS = ?, CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ? WHERE RAZ_ORDER_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`, [STATUS, systemDate, insertTicketData.TRANSACTION_ID, insertTicketData.RAZ_ORDER_ID, insertTicketData.EVENT_TICKET_BOOKING_ID], "supportKey", connection);
			
			const insertQuery = `INSERT INTO event_ticket_booking_details (TICKET_BOOKING_EVENT_ID, USER_ID, USER_TYPE, SEAT_NUMBERS, AMOUNT, SECTION_NAME, EVENT_ID, BOOKING_DATETIME, BOOKING_CODE, NO_OF_TICKETS) VALUES ?`;

            await mm.executeDMLPromise(insertQuery, [bookingValues], "supportKey", connection);

            if (insertTicketData.IS_PLAN_USED) {
                
                await addPlanBenfits(insertTicketData.RESERVE_TICKET_NOS, insertTicketData.TOTAL_DISCOUNT_RECIVED, insertTicketData.USER_ID, insertTicketData.PLAN_ID, insertTicketData.EVENT_NAME, insertTicketData.EVENT_SCHEDULE_ID, insertTicketData.EVENT_ID, insertTicketData.SHOW_DATE, insertTicketData.SHOW_TIME, insertTicketData.VENUE_NAME, insertTicketData.VENUE_CITY_NAME, insertTicketData.EVENT_TICKET_BOOKING_ID, insertTicketData.HOSTING_TYPE, insertTicketData.VENUE_ID, insertTicketData.discountedTickets, insertTicketData.EVENT_IMAGE, connection, "supportKey");
            }

            if (insertTicketData.IS_COUPON_USED) {
                
                await addCouponDetails(insertTicketData.COUPON_DETAILS, BOOKING_ID, connection, "supportKey");
            }

            await generateTicketPDF(
                insertTicketData.EVENT_NAME, insertTicketData.VENUE_NAME, `${insertTicketData.SHOW_DATE} ${insertTicketData.SHOW_TIME}`, insertTicketData.SHOW_DATE, insertTicketData.SHOW_TIME,
                generateSectionTicketSummary(insertTicketData.bookings), insertTicketData.finalAmount, code, systemDate, BOOKING_ID,
                insertTicketData.totalPrice, insertTicketData.totalTaxPrice, insertTicketData.USER_EMAIL, insertTicketData.USER_NAME, insertTicketData.USER_MOBILE, insertTicketData.AGE_GROUP,
                insertTicketData.TERMS_CONDITIONS, insertTicketData.USER_ID, insertTicketData.ADDITIONAL_MOBILE_NO, numSeats, insertTicketData.IS_MEMBER,
                insertTicketData.TRANSACTION_ID, insertTicketData.EVENT_ID, insertTicketData.ADDITIONAL_USER_NAME, insertTicketData.ADDITIONAL_EMAIL_ID, connection, "supportKey"
            );

            await addMemberLogs(insertTicketData.USER_ID, "event ticket booking", `Booked Event Ticket Successfully for Event ${insertTicketData.EVENT_NAME}`, "Success", null, insertTicketData.EVENT_ID, insertTicketData.EVENT_SCHEDULE_ID, insertTicketData.VENUE_ID, connection, "supportKey");

            await mm.executeDMLPromise(`UPDATE temprory_hold_seats SET STATUS = ? WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ? AND HOSTING_TYPE = ? and SESSION_ID = ?`, [STATUS, insertTicketData.TEMP_UNIQUE_ID, insertTicketData.EVENT_TICKET_BOOKING_ID, insertTicketData.HOSTING_TYPE, insertTicketData.SESSION_ID], "supportKey", connection);

            await mm.commitConnectionAwait(connection);

            console.log("Booking confirmed, with booking code: ", code);

        } else if (insertTicketData.HOSTING_TYPE == 'C') {

            const STATUS = 'B';
            const code = generateBookingCode();

            let baseAmount = 0;
            const preparedBookings = await Promise.all(insertTicketData.bookings.map(async (entry) => {
                const base = parseFloat(entry.AMOUNT?.toString().replace(/[^0-9.-]+/g, '') || '0');
                baseAmount += base;

                const ticketCount = entry.NO_OF_TICKETS || entry.SEAT_NUMBERS?.length || 0;
                let fee = 0;
                if (entry.BOOKING_FEE_TYPE === 'R') {
                    fee = entry.BOOKING_FEE * ticketCount;
                } else if (entry.BOOKING_FEE_TYPE === 'P') {
                    fee = base * entry.BOOKING_FEE / 100;
                }

                const taxOnFee = fee * (IGST > 0 ? IGST : SGST + CGST);
                const totalAmt = base + fee + taxOnFee;

                return {
                    ...entry,
                    BOOKING_DATETIME: systemDate,
                    BOOKING_CODE: code,
                    CREATED_MODIFIED_DATETIME: systemDate,
                    AMOUNT: totalAmt,
                    PLAN_SEATS: insertTicketData.reservedCountByType?.find(r => r.TYPE === entry.TYPE)?.RESERVED_COUNT || 0
                };
            }));

            const bookingValues = preparedBookings.map(booking => ([
                insertTicketData.EVENT_TICKET_BOOKING_ID,
                insertTicketData.USER_ID,
                insertTicketData.USER_TYPE,
                Array.isArray(booking.SEAT_NUMBERS) ? booking.SEAT_NUMBERS.join(',') : booking.SEAT_NUMBERS,
                booking.AMOUNT,
                booking.SECTION_NAME,
                insertTicketData.EVENT_ID,
                systemDate,
                code,
                booking.NO_OF_TICKETS
            ]));

			const seatNumbers = preparedBookings
				.flatMap(b => b.SEAT_NUMBERS || [])   
				.map(s => s.seat);                  

            const sectionNames = [...new Set(preparedBookings.map(b => b.SECTION_NAME || ""))].join(', ');
            const numSeats = preparedBookings.reduce((total, b) => total + (b.NO_OF_TICKETS || b.SEAT_NUMBERS?.length || 0), 0);

            const bookingMasterDoc = {
                TRANSACTION_ID: insertTicketData.TRANSACTION_ID,
                USER_ID: insertTicketData.USER_ID,
                EVENT_ID: insertTicketData.EVENT_ID,
                VENUE_ID: insertTicketData.VENUE_ID,
                SHOW_DATE: insertTicketData.SHOW_DATE,
                SHOW_TIME: insertTicketData.SHOW_TIME,
                TOTAL_AMOUNT: insertTicketData.finalAmount,
                AMOUNT: insertTicketData.totalPrice,
                TAX_AMOUNT: insertTicketData.totalTaxPrice,
                SEAT_NUMBERS: seatNumbers.join(','),
                NUMBERS_OF_SEATS: numSeats,
                SECTION_NAMES: sectionNames,
                BOOKING_DATETIME: systemDate,
                BOOKING_CODE: code,
                CREATED_MODIFIED_DATETIME: systemDate,
                PAYMENT_STATUS: "Success",
                CGST: CGST,
                SGST: SGST,
                IGST: IGST,
                PAYMENT_METHOD: insertTicketData.PAYMENT_METHOD,
                PAYMENT_PLATFORM: insertTicketData.PAYMENT_PLATFORM,
                RAZ_SIGNATURE: insertTicketData.RAZ_SIGNATURE,
                RAZ_ORDER_ID: insertTicketData.RAZ_ORDER_ID,
                IGSTPrice: insertTicketData.IGSTPrice,
                SGSTPrice: insertTicketData.SGSTPrice,
                CGSTPrice: insertTicketData.CGSTPrice,
                BOOKING_FEE_TYPE: insertTicketData.BOOKING_FEE_TYPE,
                BOOKING_FEE: insertTicketData.BOOKING_FEE,
                USER_TYPE: insertTicketData.USER_TYPE,
                TICKET_TYPE: insertTicketData.TICKET_TYPE,
                RESERVE_TICKET_NOS: insertTicketData.RESERVE_TICKET_NOS,
                BOOKING_DATE_START: insertTicketData.BOOKING_DATE_START,
                BOOKING_DATE_END: insertTicketData.BOOKING_DATE_END,
                CHECK_DATE_START: insertTicketData.CHECK_DATE_START,
                EARLY_ACCESS_DATE: insertTicketData.EARLY_ACCESS_DATE,
                TOTAL_BOOKING_FEE: insertTicketData.TOTAL_BOOKING_FEE,
                EVENT_SCHEDULE_DETAILS_ID: insertTicketData.EVENT_SCHEDULE_ID,
                ADDITIONAL_USER_NAME: insertTicketData.ADDITIONAL_USER_NAME,
                ADDITIONAL_MOBILE_NO: insertTicketData.ADDITIONAL_MOBILE_NO,
                ADDITIONAL_EMAIL_ID: insertTicketData.ADDITIONAL_EMAIL_ID,
                DISCOUNT_TYPE: insertTicketData.DISCOUNT_TYPE,
                DISCOUNT_AMOUNT: insertTicketData.TOTAL_DISCOUNT_RECIVED,
                DISCOUNT_VALUE: insertTicketData.DISCOUNT_VALUE,
                PLAN_ID: insertTicketData.PLAN_ID,
                PLAN_NAME: insertTicketData.NAME,
                DISCOUNT_TICKETS: insertTicketData.discountedTickets,
                EVENT_NAME: insertTicketData.EVENT_NAME,
                EVENT_TICKET_BOOKING_ID: insertTicketData.EVENT_TICKET_BOOKING_ID,
                BOOKING_DATA: JSON.stringify(insertTicketData.bookings.map(b => ({ SECTION_NAME: b.SECTION_NAME, NO_OF_TICKETS: b.NO_OF_TICKETS }))),
                EXTRA_INFORMATION_DATA: insertTicketData.EXTRA_INFORMATION_DATA,
                VENUE_NAME: insertTicketData.VENUE_NAME,
				SEAT_IDS:insertTicketData.SEAT_IDS,
            };

            const bookingInsert = await mm.executeDMLPromise(`INSERT INTO user_ticket_booking SET ?`, [bookingMasterDoc], "supportKey", connection);
            const BOOKING_ID = bookingInsert.insertId;

            await mm.executeDMLPromise(`UPDATE booking_cart_master SET BOOKING_STATUS = ?, CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ? WHERE RAZ_ORDER_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`, [STATUS, systemDate, insertTicketData.TRANSACTION_ID, insertTicketData.RAZ_ORDER_ID, insertTicketData.EVENT_TICKET_BOOKING_ID], "supportKey", connection);
			
			const insertQuery = `INSERT INTO event_ticket_booking_details (TICKET_BOOKING_EVENT_ID, USER_ID, USER_TYPE, SEAT_NUMBERS, AMOUNT, SECTION_NAME, EVENT_ID, BOOKING_DATETIME, BOOKING_CODE, NO_OF_TICKETS) VALUES ?`;

            await mm.executeQueryAsync(insertQuery, [bookingValues], "supportKey");

            if (insertTicketData.IS_PLAN_USED) {
                await addPlanBenfits(insertTicketData.RESERVE_TICKET_NOS, insertTicketData.TOTAL_DISCOUNT_RECIVED, insertTicketData.USER_ID, insertTicketData.PLAN_ID, insertTicketData.EVENT_NAME, insertTicketData.EVENT_SCHEDULE_ID, insertTicketData.EVENT_ID, insertTicketData.SHOW_DATE, insertTicketData.SHOW_TIME, insertTicketData.VENUE_NAME, insertTicketData.VENUE_CITY_NAME, insertTicketData.EVENT_TICKET_BOOKING_ID, insertTicketData.HOSTING_TYPE, insertTicketData.VENUE_ID, insertTicketData.discountedTickets, insertTicketData.EVENT_IMAGE, connection, "supportKey");
            }

            if (insertTicketData.IS_COUPON_USED) {
                await addCouponDetails(insertTicketData.COUPON_DETAILS, insertTicketData.BOOKING_ID, connection, "supportKey");
            }

           await generateTicketPDF(
                insertTicketData.EVENT_NAME, insertTicketData.VENUE_NAME, `${insertTicketData.SHOW_DATE} ${insertTicketData.SHOW_TIME}`, insertTicketData.SHOW_DATE, insertTicketData.SHOW_TIME,
                generateSectionTicketSummary(insertTicketData.bookings), insertTicketData.finalAmount, code, systemDate, BOOKING_ID,
                insertTicketData.totalPrice, insertTicketData.totalTaxPrice, insertTicketData.USER_EMAIL, insertTicketData.USER_NAME, insertTicketData.USER_MOBILE, insertTicketData.AGE_GROUP,
                insertTicketData.TERMS_CONDITIONS, insertTicketData.USER_ID, insertTicketData.ADDITIONAL_MOBILE_NO, numSeats, insertTicketData.IS_MEMBER,
                insertTicketData.TRANSACTION_ID, insertTicketData.EVENT_ID, insertTicketData.ADDITIONAL_USER_NAME, insertTicketData.ADDITIONAL_EMAIL_ID, connection, "supportKey"
            );
			
            for (const seatId of seatIdsArray) {
                
                await mm.executeDMLPromise(`UPDATE charted_seat_layout SET S_IB = 'B', S_U = ? WHERE id = ? AND EVENT_TICKET_BOOKING_ID = ?`, [insertTicketData.TEMP_UNIQUE_ID, seatId, insertTicketData.bookings[0].TICKET_BOOKING_EVENT_ID], "supportKey", connection);
            
            }
            await addMemberLogs(insertTicketData.USER_ID, "event ticket booking", `Booked Event Ticket Successfully for Event ${insertTicketData.EVENT_NAME}`, "Success", null, insertTicketData.EVENT_ID, insertTicketData.EVENT_SCHEDULE_ID, insertTicketData.VENUE_ID, connection, "supportKey");

            await mm.executeDMLPromise(`UPDATE temprory_hold_seats SET STATUS = ? WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ? AND HOSTING_TYPE = ? and SESSION_ID = ?`, [STATUS, insertTicketData.TEMP_UNIQUE_ID, insertTicketData.EVENT_TICKET_BOOKING_ID, insertTicketData.HOSTING_TYPE, insertTicketData.SESSION_ID], "supportKey", connection);

            await mm.commitConnectionAwait(connection);

            console.log("Booking confirmed, with booking code: ", code);

        }

    } catch (error) {
        console.error("❌ Error in addTicketBookingDetails:", error);
        await mm.rollbackConnectionAwait(connection);
        console.log("Something went wrong.")
    } finally {
        if (connection && typeof connection.end === 'function') {
            connection.end(err => {
                if (err) console.error('Error ending connection:', err);
            });
        }
    }
}

exports.changeChartedSeats32 = async (req, res) => {
    const connection = await mm.openConnectionAwait();
    try {
        const { _id, oldSeats, newSeats, TEMP_UNIQUE_ID, bookings = [], VENUE_NAME, EVENT_NAME, USER_EMAIL, USER_MOBILE, USER_NAME } = req.body;
        const supportKey = req.headers['supportkey'];
        
        // Validate input
        if (!_id || !oldSeats || !newSeats || !bookings.length || !TEMP_UNIQUE_ID) {
            mm.rollbackConnectionAwait(connection);
            return res.status(400).json({ code: 400, message: "Missing required fields." });
        }

        const newSeatArray = newSeats.split(",").map(seat => seat.trim());
        const numSeats = newSeatArray.length;
        const ticketEventId = bookings[0].TICKET_BOOKING_EVENT_ID;

        // Get temporary seats
        const allTemporarySeats = await mm.executeDMLPromise(
            `SELECT * FROM temprory_hold_seats WHERE EVENT_TICKET_BOOKING_ID = ? AND STATUS IN ('P', 'PR')`, 
            [ticketEventId], supportKey, connection
        );

        // Check for conflicts
        const conflictingSeatDoc = allTemporarySeats.find(temp => {
            if (!temp.SEAT_NUMBERS) return false;
            const tempSeatArray = temp.SEAT_NUMBERS.split(",").map(s => s.trim());
            return tempSeatArray.some(seat => newSeatArray.includes(seat));
        });

        if (conflictingSeatDoc) {
            mm.rollbackConnectionAwait(connection);
            return res.status(400).json({
                code: 400,
                message: "Seats are already under booking by someone else"
            });
        }

        // Hold seats temporarily
        await mm.executeDMLPromise(
            `INSERT INTO temprory_hold_seats 
             (EVENT_TICKET_BOOKING_ID, STATUS, NO_OF_SEATS, SEAT_NUMBERS, TEMP_UNIQUE_ID, HOSTING_TYPE, USER_ID)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                bookings[0].TICKET_BOOKING_EVENT_ID,
                'P',
                bookings.length,
                newSeats,
                TEMP_UNIQUE_ID,
                'C',
                bookings[0].USER_ID
            ],
            supportKey,
            connection
        );

        // Get old booking
        const oldBookingResult = await mm.executeDMLPromise(
            `SELECT * FROM user_ticket_booking WHERE ID = ?`, 
            [_id], supportKey, connection
        );
        
        if (!oldBookingResult || oldBookingResult.length === 0) {
            mm.rollbackConnectionAwait(connection);
            return res.status(404).json({ code: 404, message: "Booking not found" });
        }

        const oldBooking = oldBookingResult[0];
        const formattedShowDateTimeForPDF = dayjs(oldBooking.SHOW_DATE).format("DD-MM-YYYY") + ' ' + oldBooking.SHOW_TIME;

        const oldSeatArray = oldSeats.split(',').map(id => parseInt(id.trim()));
        const newSeatIdArray = newSeats.split(',').map(id => parseInt(id.trim()));
        
        // Update old seats to available
        await mm.executeDMLPromise(
            `UPDATE charted_seat_layout SET S_IB = 'A' 
             WHERE EVENT_TICKET_BOOKING_ID = ? AND id IN (?)`,
            [ticketEventId, oldSeatArray], supportKey, connection
        );
          
        // Update new seats to booked
        await mm.executeDMLPromise(
            `UPDATE charted_seat_layout SET S_IB = 'B' 
             WHERE EVENT_TICKET_BOOKING_ID = ? AND id IN (?)`,
            [ticketEventId, newSeatIdArray], supportKey, connection
        );

        // Mark as changed
        await mm.executeDMLPromise(
            `UPDATE event_ticket_booking_details SET IS_SEATS_CHANGED = 1 
             WHERE BOOKING_CODE = ?`,
            [oldBooking.BOOKING_CODE], supportKey, connection
        );

        // Create new booking code and prepare entries
        const newBookingCode = generateBookingCode();
        const systemDate = new Date();

        const newDetailEntries = bookings.map(entry => ({
            TICKET_BOOKING_EVENT_ID: entry.TICKET_BOOKING_EVENT_ID,
            USER_ID: entry.USER_ID,
            USER_TYPE: entry.USER_TYPE,
            SEAT_NUMBERS: Array.isArray(entry.SEAT_NUMBERS) 
                ? entry.SEAT_NUMBERS.join(',') 
                : entry.SEAT_NUMBERS,
            AMOUNT: entry.AMOUNT,
            SECTION_NAME: entry.SECTION_NAME,
            EVENT_ID: oldBooking.EVENT_ID,
            BOOKING_DATETIME: systemDate,
            BOOKING_CODE: newBookingCode,
            CREATED_MODIFIED_DATETIME: systemDate,
            NO_OF_TICKETS: entry.NO_OF_TICKETS || 1
        }));

        // Insert each detail entry individually
        for (const entry of newDetailEntries) {
            await mm.executeDMLPromise(
                `INSERT INTO event_ticket_booking_details SET ?`,
                [entry],
                supportKey,
                connection
            );
        }

        // Invalidate old booking
        await mm.executeDMLPromise(
            `UPDATE user_ticket_booking SET CHECK_IN_STATUS = 'X' WHERE id = ?`,
            [_id], supportKey, connection
        );

        // Create new master booking
        const newSeatLabels = bookings.flatMap(b => b.SEAT_NUMBERS);
        const newSections = [...new Set(bookings.map(b => b.SECTION_NAME))];
        const seatCount = newSeatLabels.length;
        const totalAmount = parseFloat(oldBooking.TOTAL_AMOUNT.toString() || "0");

        const bookingMasterDoc = {
            ...oldBooking,
            BOOKING_CODE: newBookingCode,
            SEAT_NUMBERS: Array.isArray(newSeatLabels) ? newSeatLabels.join(',') : newSeatLabels,
            SECTION_NAMES: Array.isArray(newSections) ? newSections.join(',') : newSections,
            NUMBERS_OF_SEATS: seatCount.toString(),
            CHECK_IN_STATUS: 'P',
            BOOKING_DATETIME: systemDate,
            CREATED_MODIFIED_DATETIME: systemDate,
            PDF_TICKET_PATH: null,
            SEAT_IDS: newSeats
        };

       
        delete bookingMasterDoc.id;
        delete bookingMasterDoc.ID;
        delete bookingMasterDoc.CREATED_AT;
        delete bookingMasterDoc.UPDATED_AT;

        const newMaster = await mm.executeDMLPromise(
            `INSERT INTO user_ticket_booking SET ?`,
            [bookingMasterDoc],
            supportKey,
            connection
        );

        const BOOKING_ID_NEW = newMaster.insertId;
        const eventData = await EventMaster.findOne({ _id: oldBooking.EVENT_ID }).lean();

       
        const pdfPath = await generateTicketPDF(
            EVENT_NAME || "Event",
            VENUE_NAME || "Venue",
            formattedShowDateTimeForPDF,
            oldBooking.SHOW_DATE,
            oldBooking.SHOW_TIME,
            generateSectionTicketSummaryCharted(newDetailEntries),
            totalAmount.toFixed(2),
            newBookingCode,
            systemDate,
            BOOKING_ID_NEW,
            oldBooking.AMOUNT,
            oldBooking.TAX_AMOUNT,
            USER_EMAIL,
            USER_NAME || null,
            USER_MOBILE,
            eventData.AGE_GROUP,
            eventData.TERMS_CONDITIONS,
            bookings[0].USER_ID,
            oldBooking.ADDITIONAL_MOBILE_NO,
            seatCount,
            oldBooking.IS_MEMBER,
            oldBooking.TRANSACTION_ID,
            oldBooking.EVENT_ID,
            oldBooking.ADDITIONAL_USER_NAME,
            oldBooking.ADDITIONAL_EMAIL_ID,
            connection,
            supportKey
        );

   
        addMemberLogs(oldBooking.USER_ID, "event ticket seat change", `Changed seats for event ${EVENT_NAME}`, "Success", null, oldBooking.EVENT_ID, oldBooking.EVENT_SCHEDULE_DETAILS_ID, oldBooking.VENUE_ID,connection,supportKey);
        
        mm.commitConnectionAwait(connection);
        return res.status(200).json({
            code: 200,
            message: "Seats changed successfully. New booking created.",
            NEW_BOOKING_ID: BOOKING_ID_NEW,
            NEW_BOOKING_CODE: newBookingCode
        });

    } catch (error) {
        mm.rollbackConnectionAwait(connection);
        console.error("Seat Change Error:", error);
        return res.status(500).json({ code: 500, message: "Internal server error" });
    }
};

exports.seatRelease32 = async (req, res) => {
    const { TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, EVENT_TICKET_BOOKING_ID, SEAT_IDS, NO_OF_SEATS, SEAT_NUMBERS, TEMP_UNIQUE_ID, HOSTING_TYPE, IS_PLAN_USED, USER_ID, PLAN_ID, HOISTING_TYPE, RESERVATION_MODE } = req.body;
    const supportKey = req.headers['supportkey'];
    const createdDate = new Date();
    let connection;
    try {
        if (!Array.isArray(TICKETS) || TICKETS.length === 0 || !VENUE_STATE_ID || !EVENT_DETAIL_ID || !EVENT_TICKET_BOOKING_ID || !TEMP_UNIQUE_ID) {
            return res.status(200).json({
                code: 400,
                message: "TICKETS, VENUE_STATE_ID, and EVENT_DETAIL_ID and EVENT_TICKET_BOOKING_ID are required."
            });
        }

        connection = await mm.openConnectionN();

        // Check for temporary seat entry
        const [tempEntry] = await mm.executeDMLN(
            `SELECT * FROM temprory_hold_seats 
             WHERE TEMP_UNIQUE_ID = ? 
             AND (SEAT_NUMBERS = ? OR SEAT_NUMBERS = ?)
             AND EVENT_TICKET_BOOKING_ID = ?`,
            [TEMP_UNIQUE_ID, SEAT_NUMBERS, SEAT_IDS, EVENT_TICKET_BOOKING_ID],
            supportKey, connection
        );

        if (!tempEntry) {
            await mm.rollbackConnectionN(connection);
            return res.status(200).send({
                code: 300,
                message: "No temporary seat entry found. Cannot release."
            });
        }

        if (IS_PLAN_USED) {
            if (HOISTING_TYPE === 'C') {
                return retryTransaction(req, res, async (req, res) => {
                    const {
                        TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, EVENT_TICKET_BOOKING_ID,
                        NO_OF_SEATS, SEAT_IDS, TEMP_UNIQUE_ID, HOSTING_TYPE, IS_PLAN_USED,
                        USER_ID, PLAN_ID, TICKETS_CHARTED, HOISTING_TYPE
                    } = req.body;

                    const supportKey = req.headers['supportkey'];
                    let SEAT_LAYOUT_JSON = [];

                    if (!Array.isArray(TICKETS) || TICKETS.length === 0 || !VENUE_STATE_ID || !EVENT_DETAIL_ID || !EVENT_TICKET_BOOKING_ID || !TEMP_UNIQUE_ID) {
                        await mm.rollbackConnectionN(connection);
                        return res.status(200).json({
                            code: 400,
                            message: "TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, EVENT_TICKET_BOOKING_ID, TEMP_UNIQUE_ID are required."
                        });
                    }

                    if (!SEAT_IDS || typeof SEAT_IDS !== 'string') {
                        await mm.rollbackConnectionN(connection);
                        return res.status(200).json({
                            code: 400,
                            message: "SEAT_IDS is required and should be a comma separated string of seat ids."
                        });
                    }

                    const seatIdsArray = SEAT_IDS.split(',').map(id => id.trim()).filter(Boolean);

                    try {
                        await mm.executeDMLN(`SET SESSION innodb_lock_wait_timeout = 15`, [], supportKey, connection);

                        if (HOISTING_TYPE !== 'C') {
                            await mm.rollbackConnectionN(connection);
                            return res.status(200).send({ code: 300, message: "Wrong hosting type" });
                        }

                        // Lock the seat rows to release FOR UPDATE
                        const seatsQuery = ` SELECT * FROM charted_seat_layout  WHERE EVENT_TICKET_BOOKING_ID = ? AND id IN (${seatIdsArray.map(() => '?').join(',')}) FOR UPDATE`;
                        const seatsParams = [EVENT_TICKET_BOOKING_ID, ...seatIdsArray];
                        const seats = await mm.executeDMLN(seatsQuery, seatsParams, supportKey, connection);

                        if (!seats || seats.length !== seatIdsArray.length) {
                            await mm.rollbackConnectionN(connection);
                            return res.status(200).send({ code: 300, message: "Some seats not found or invalid seat IDs." });
                        }

                        // Check if seat is held/processing by this TEMP_UNIQUE_ID or already booked
                        for (const seat of seats) {
                            if (seat.S_IB === 'B') {
                                // Booked seat cannot be released
                                await mm.rollbackConnectionN(connection);
                                return res.status(200).send({
                                    code: 300,
                                    message: `Seat ID ${seat.id} is already booked, cannot release.`,
                                });
                            }
                            // Only allow release if seat held by this TEMP_UNIQUE_ID or IB='P'
                            if (seat.S_IB !== 'P' || seat.S_U !== TEMP_UNIQUE_ID) {
                                // Seat either not held or held by another user, skip release for safety
                                await mm.rollbackConnectionN(connection);
                                return res.status(200).send({
                                    code: 300,
                                    message: `Seat ID ${seat.id} is not held by this user or already available.`,
                                });
                            }
                        }
                        let requestedReservedCount = 0
                        for (const ticket of TICKETS_CHARTED) {
                            for (const seat of ticket.SEAT_NUMBERS) {
                                if (seat.is_reserved) {
                                    requestedReservedCount++;
                                }
                            }
                        }
                        if (requestedReservedCount > 0) {
                            await scheduledEventSubscriptionPlan.updateOne(
                                {
                                    SUBSCRIPTION_PLAN_ID: PLAN_ID,
                                    EVENT_SCHEDULE_DETAILS_ID: EVENT_DETAIL_ID
                                },
                                { $inc: { USED_QUOTA: -requestedReservedCount } }
                            );
                        }
                        // Delete temporary hold records for these seats and this user
                        await mm.executeDMLN(`DELETE FROM temprory_hold_seats WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`, [TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID], supportKey, connection);

                        // Update seats in charted_seat_layout to mark as available (IB='A'), clear user assignment (U=null)
                        const updateSeatsQuery = ` UPDATE charted_seat_layout SET S_IB = 'A', S_U = NULL WHERE id IN (${seatIdsArray.map(() => '?').join(',')})`;
                        await mm.executeDMLN(updateSeatsQuery, seatIdsArray, supportKey, connection);
                        try {
                            const rows = await mm.executeDMLN(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey, connection)
                            SEAT_LAYOUT_JSON = rows.length > 0 ? rows : null;
                        } catch (error) {
                            mm.rollbackConnectionN(connection);
                            console.error("Error in getChartedSeatLayout API:", error);
                            return res.send({ code: 400, message: "Internal server error" });
                        }
                        await mm.commitConnectionN(connection);
                        return res.status(200).send({
                            code: 200,
                            message: "Seats released successfully.",
                            releasedSeats: seatIdsArray,
                            data: SEAT_LAYOUT_JSON
                        });

                    } catch (error) {
                        if (connection) await mm.rollbackConnectionN(connection);

                        if (error.code === 'ER_LOCK_WAIT_TIMEOUT') {
                            throw error; // Let retryTransaction handle retries
                        }

                        console.error("[seatRelease] Unexpected error:", error);
                        return res.status(500).json({
                            code: 500,
                            message: "Something went wrong while releasing seats.",
                            error: error.message
                        });
                    }
                }).catch(error => {
                    if (error.code === 'ER_LOCK_WAIT_TIMEOUT') {
                        return res.status(200).json({
                            code: 300,
                            message: "Something went wrong while releasing seats. Please try again.",
                            conflict: true
                        });
                    }
                    console.error('Final error after retries:', error);
                    return res.status(200).json({
                        code: 300,
                        message: "Something went wrong while releasing seats. Please try again.",
                        error: error.message
                    });
                });
            } else if (HOSTING_TYPE === 'U' && RESERVATION_MODE) {
                try {
                    // Fetch user plan transactions
                    const userSubscriptions = await mm.executeDMLN(
                        `SELECT * FROM plan_transactions
                     WHERE MEMBER_ID = ? AND PLAN_ID = ? AND STATUS = 'P'
                     AND EVENT_TICKETBOOKING_ID = ? AND HOSTING_TYPE = ? AND RESERVER_MODE = ?`,
                        [USER_ID, PLAN_ID, EVENT_TICKET_BOOKING_ID, HOISTING_TYPE, RESERVATION_MODE],
                        supportKey, connection
                    );

                    // Get updated seat layout details for response
                    const newSeatLayout = await mm.executeDMLN(
                        `SELECT * FROM event_uncharted_seatlayout_details 
                     WHERE EVENT_TICKET_BOOKING_ID = ?`,
                        [EVENT_TICKET_BOOKING_ID],
                        supportKey, connection
                    );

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
                            await mm.rollbackConnectionN(connection);
                            return res.status(200).json({
                                code: 200,
                                data: JSON.stringify(newSeatLayout),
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

                    if (RESERVATION_MODE == "S") {
                        try {
                            if (HOISTING_TYPE === 'U') {
                                try {
                                    const seatLayoutDetails = await mm.executeDMLN(
                                        `SELECT * FROM event_uncharted_seatlayout_details 
                                 WHERE EVENT_TICKET_BOOKING_ID = ?`,
                                        [EVENT_TICKET_BOOKING_ID],
                                        supportKey, connection
                                    );

                                    for (const sectionName in sectionCounts) {
                                        const section = seatLayoutDetails.find(s => s.SEAT_TYPE_NAME === sectionName);
                                        if (section) {
                                            const counts = sectionCounts[sectionName];
                                            await mm.executeDMLN(
                                                `UPDATE event_uncharted_seatlayout_details SET 
                                         PLAN_BOOKED = PLAN_BOOKED - ?,
                                         REGULAR_BOOKED = REGULAR_BOOKED - ?,
                                         TOTAL_BOOKED = TOTAL_BOOKED - ?
                                         WHERE ID = ?`,
                                                [
                                                    counts.reserved,
                                                    counts.regular,
                                                    (counts.regular + counts.reserved),
                                                    section.ID
                                                ],
                                                supportKey, connection
                                            );
                                        }
                                    }

                                    const totalReservedTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.reserved, 0);
                                    await scheduledEventSubscriptionPlan.updateOne(
                                        {
                                            SUBSCRIPTION_PLAN_ID: PLAN_ID,
                                            EVENT_SCHEDULE_DETAILS_ID: EVENT_DETAIL_ID
                                        },
                                        {
                                            $inc: { USED_QUOTA: -totalReservedTickets }
                                        }
                                    );
                                } catch (updateError) {
                                    await mm.rollbackConnectionN(connection);
                                    console.error("[seatRelease] Error updating seat layout for HOISTING_TYPE U:", updateError);
                                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(updateError)}`, applicationkey);
                                    return res.status(500).json({ code: 500, message: "Failed to update seat layout." });
                                }
                            }
                        } catch (error) {
                            await mm.rollbackConnectionN(connection);
                            console.error("[seatRelease] Error updating seat layout for S mode:", error);
                            logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                            return res.status(500).json({ code: 500, message: "Failed to update seat layout for V mode." });
                        }
                    } else if (RESERVATION_MODE == "V") {
                        try {
                            if (HOISTING_TYPE === 'U') {
                                const seatLayoutDetails = await mm.executeDMLN(
                                    `SELECT * FROM event_uncharted_seatlayout_details 
                                 WHERE EVENT_TICKET_BOOKING_ID = ?`,
                                    [EVENT_TICKET_BOOKING_ID],
                                    supportKey, connection
                                );

                                for (const sectionName in sectionCounts) {
                                    const section = seatLayoutDetails.find(s => s.SEAT_TYPE_NAME === sectionName);
                                    if (section) {
                                        const counts = sectionCounts[sectionName];
                                        await mm.executeDMLN(
                                            `UPDATE event_uncharted_seatlayout_details SET 
                                         REGULAR_BOOKED = REGULAR_BOOKED - ?,
                                         TOTAL_BOOKED = TOTAL_BOOKED - ?,
                                         PLAN_BOOKED = PLAN_BOOKED - ?
                                         WHERE ID = ?`,
                                            [
                                                (counts.regular),
                                                (counts.regular),
                                                counts.reserved,
                                                section.ID
                                            ],
                                            supportKey, connection
                                        );
                                    }
                                }

                                const totalRegularTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.regular, 0);
                                const totalReservedTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.reserved, 0);
                                const totalTickets = totalRegularTickets + totalReservedTickets;

                                await mm.executeDMLN(
                                    `UPDATE event_ticket_booking SET 
                                 VENUE_RESERVED_SEATS = VENUE_RESERVED_SEATS + ?
                                 WHERE ID = ?`,
                                    [
                                        totalReservedTickets,
                                        EVENT_TICKET_BOOKING_ID
                                    ],
                                    supportKey, connection
                                );

                                await scheduledEventSubscriptionPlan.updateOne(
                                    {
                                        SUBSCRIPTION_PLAN_ID: PLAN_ID,
                                        EVENT_SCHEDULE_DETAILS_ID: EVENT_DETAIL_ID
                                    },
                                    {
                                        $inc: { USED_QUOTA: -totalReservedTickets }
                                    }
                                );
                            }
                        } catch (error) {
                            await mm.rollbackConnectionN(connection);
                            console.error("[seatRelease] Error updating seat layout for V mode:", error);
                            logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                            return res.status(500).json({ code: 500, message: "Failed to update seat layout for V mode." });
                        }
                    }

                    // Set plan transactions to removed
                    await mm.executeDMLN(
                        `UPDATE plan_transactions SET REMOVED_DATETIME = "${mm.getSystemDate()}", STATUS = "R" 
                     WHERE MEMBER_ID = ? AND PLAN_ID = ? AND EVENT_TICKETBOOKING_ID = ? AND HOSTING_TYPE = ? AND RESERVER_MODE = ?`,
                        [USER_ID, PLAN_ID, EVENT_TICKET_BOOKING_ID, HOISTING_TYPE, RESERVATION_MODE],
                        supportKey, connection
                    );

                    // Delete temporary seat entry
                    await mm.executeDMLN(
                        `DELETE FROM temprory_hold_seats WHERE ID = ?`,
                        [tempEntry.ID],
                        supportKey, connection
                    );

                    // Get updated seat layout details for response
                    const seatLayoutDetails = await mm.executeDMLN(
                        `SELECT * FROM event_uncharted_seatlayout_details 
                     WHERE EVENT_TICKET_BOOKING_ID = ?`,
                        [EVENT_TICKET_BOOKING_ID],
                        supportKey, connection
                    );

                    await mm.commitConnectionN(connection);
                    return res.status(200).send({
                        code: 200,
                        data: JSON.stringify(seatLayoutDetails),
                        message: "Released and updated seat layout successfully."
                    });
                } catch (error) {
                    if (connection) await mm.rollbackConnectionN(connection);
                    console.error("[seatRelease] Error during release with plan used:", error);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                    return res.status(500).json({ code: 500, message: "Something went wrong." });
                }
            }
        } else {
            if (HOISTING_TYPE === 'C') {
                return retryTransaction(req, res, async (req, res) => {
                    const {
                        TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, EVENT_TICKET_BOOKING_ID,
                        NO_OF_SEATS, SEAT_IDS, TEMP_UNIQUE_ID, HOSTING_TYPE, IS_PLAN_USED,
                        USER_ID, PLAN_ID, HOISTING_TYPE
                    } = req.body;

                    const supportKey = req.headers['supportkey'];
                    let SEAT_LAYOUT_JSON = [];

                    if (!Array.isArray(TICKETS) || TICKETS.length === 0 || !VENUE_STATE_ID || !EVENT_DETAIL_ID || !EVENT_TICKET_BOOKING_ID || !TEMP_UNIQUE_ID) {
                        await mm.rollbackConnectionN(connection);
                        return res.status(200).json({
                            code: 400,
                            message: "TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, EVENT_TICKET_BOOKING_ID, TEMP_UNIQUE_ID are required."
                        });
                    }

                    if (!SEAT_IDS || typeof SEAT_IDS !== 'string') {
                        await mm.rollbackConnectionN(connection);
                        return res.status(200).json({
                            code: 400,
                            message: "SEAT_IDS is required and should be a comma separated string of seat ids."
                        });
                    }

                    const seatIdsArray = SEAT_IDS.split(',').map(id => id.trim()).filter(Boolean);

                    try {
                        await mm.executeDMLN(`SET SESSION innodb_lock_wait_timeout = 15`, [], supportKey, connection);

                        if (HOISTING_TYPE !== 'C') {
                            await mm.rollbackConnectionN(connection);
                            return res.status(200).send({ code: 300, message: "Wrong hosting type" });
                        }

                        // Lock the seat rows to release FOR UPDATE
                        const seatsQuery = ` SELECT * FROM charted_seat_layout  WHERE EVENT_TICKET_BOOKING_ID = ? AND id IN (${seatIdsArray.map(() => '?').join(',')}) FOR UPDATE`;
                        const seatsParams = [EVENT_TICKET_BOOKING_ID, ...seatIdsArray];
                        const seats = await mm.executeDMLN(seatsQuery, seatsParams, supportKey, connection);

                        if (!seats || seats.length !== seatIdsArray.length) {
                            await mm.rollbackConnectionN(connection);
                            return res.status(200).send({ code: 300, message: "Some seats not found or invalid seat IDs." });
                        }

                        // Check if seat is held/processing by this TEMP_UNIQUE_ID or already booked
                        for (const seat of seats) {
                            if (seat.S_IB === 'B') {
                                // Booked seat cannot be released
                                await mm.rollbackConnectionN(connection);
                                return res.status(200).send({
                                    code: 300,
                                    message: `Seat ID ${seat.id} is already booked, cannot release.`,
                                });
                            }
                            // Only allow release if seat held by this TEMP_UNIQUE_ID or IB='P'
                            if (seat.S_IB !== 'P' || seat.S_U !== TEMP_UNIQUE_ID) {
                                // Seat either not held or held by another user, skip release for safety
                                await mm.rollbackConnectionN(connection);
                                return res.status(200).send({
                                    code: 300,
                                    message: `Seat ID ${seat.id} is not held by this user or already available.`,
                                });
                            }
                        }

                        // Delete temporary hold records for these seats and this user
                        await mm.executeDMLN(`DELETE FROM temprory_hold_seats WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`, [TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID], supportKey, connection);

                        // Update seats in charted_seat_layout to mark as available (IB='A'), clear user assignment (U=null)
                        const updateSeatsQuery = ` UPDATE charted_seat_layout SET S_IB = 'A', S_U = NULL WHERE id IN (${seatIdsArray.map(() => '?').join(',')})`;
                        await mm.executeDMLN(updateSeatsQuery, seatIdsArray, supportKey, connection);
                        try {
                            const rows = await mm.executeDMLN(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey, connection)
                            SEAT_LAYOUT_JSON = rows.length > 0 ? rows : null;
                        } catch (error) {
                            mm.rollbackConnectionN(connection);
                            console.error("Error in getChartedSeatLayout API:", error);
                            return res.send({ code: 400, message: "Internal server error" });
                        }
                        await mm.commitConnectionN(connection);
                        return res.status(200).send({
                            code: 200,
                            message: "Seats released successfully.",
                            releasedSeats: seatIdsArray,
                            data: SEAT_LAYOUT_JSON
                        });

                    } catch (error) {
                        if (connection) await mm.rollbackConnectionN(connection);

                        if (error.code === 'ER_LOCK_WAIT_TIMEOUT') {
                            throw error; // Let retryTransaction handle retries
                        }

                        console.error("[seatRelease] Unexpected error:", error);
                        return res.status(500).json({
                            code: 500,
                            message: "Something went wrong while releasing seats.",
                            error: error.message
                        });
                    }
                }).catch(error => {
                    if (error.code === 'ER_LOCK_WAIT_TIMEOUT') {
                        return res.status(200).json({
                            code: 300,
                            message: "Something went wrong while releasing seats. Please try again.",
                            conflict: true
                        });
                    }
                    console.error('Final error after retries:', error);
                    return res.status(200).json({
                        code: 300,
                        message: "Something went wrong while releasing seats. Please try again.",
                        error: error.message
                    });
                });
            } else if (HOSTING_TYPE === 'U' && RESERVATION_MODE) {
                try {
                    const seatArray = typeof tempEntry.SEAT_NUMBERS === 'string'
                        ? JSON.parse(tempEntry.SEAT_NUMBERS)
                        : tempEntry.SEAT_NUMBERS;

                    let totalReleased = 0;
                    for (const update of seatArray) {
                        const [section] = await mm.executeDMLN(
                            `SELECT * FROM event_uncharted_seatlayout_details 
                             WHERE EVENT_TICKET_BOOKING_ID = ? 
                             AND (SEAT_TYPE = ? OR LOWER(SEAT_TYPE_NAME) = LOWER(?))`,
                            [EVENT_TICKET_BOOKING_ID, update.TYPE, update.TYPE],
                            supportKey, connection
                        );
                        if (section) {
                            await mm.executeDMLN(
                                `UPDATE event_uncharted_seatlayout_details SET 
                                 TOTAL_BOOKED = TOTAL_BOOKED - ?,
                                 REGULAR_BOOKED = REGULAR_BOOKED - ?
                                 WHERE ID = ?`,
                                [update.QUANTITY, update.QUANTITY, section.ID],
                                supportKey, connection
                            );
                            totalReleased += update.QUANTITY;
                        }
                    }

                    await mm.executeDMLN(
                        `DELETE FROM temprory_hold_seats WHERE ID = ?`,
                        [tempEntry.ID],
                        supportKey, connection
                    );

                    // Get updated seat layout details for response
                    const seatLayoutDetails = await mm.executeDMLN(
                        `SELECT * FROM event_uncharted_seatlayout_details 
                         WHERE EVENT_TICKET_BOOKING_ID = ?`,
                        [EVENT_TICKET_BOOKING_ID],
                        supportKey, connection
                    );

                    await mm.commitConnectionN(connection);
                    return res.status(200).send({
                        code: 200,
                        data: JSON.stringify(seatLayoutDetails),
                        message: "Released and updated seat layout successfully."
                    });
                } catch (error) {
                    await mm.rollbackConnectionN(connection);
                    console.error("[seatRelease] Error during uncharted seat release:", error);
                    return res.status(500).json({
                        code: 500,
                        message: "Something went wrong while releasing uncharted seats."
                    });
                }
            } else {
                await mm.rollbackConnectionN(connection);
                return res.status(400).send({ code: 400, message: "Wrong HOSTING_TYPE or RESERVATION_MODE" });
            }
        }
    } catch (error) {
        if (connection) await mm.rollbackConnectionN(connection);
        console.error("[seatRelease] Unexpected error:", error);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong while releasing seats."
        });
    }
};

exports.getPayable = async (req, res) => {
    const { TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_NUMBERS, TEMP_UNIQUE_ID, SESSION_ID, USER_ID, PLAN_ID, EVENT_ID, SHOW_DATE, SHOW_TIME, VENUE_ID, HOISTING_TYPE, USER_RESERVED_TICKET_COUNT } = req.body;
    var HOSTING_TYPE = HOISTING_TYPE;
    const MH_STATE_ID = 1;
    let supportKey = 'SupportKeys';
    let applicationkey = 'ApplicationKeys';
    let connection;

    if (!Array.isArray(TICKETS) || TICKETS.length === 0 || !VENUE_STATE_ID || !EVENT_DETAIL_ID) {
        return res.status(400).json({
            code: 400,
            message: "TICKETS, VENUE_STATE_ID, and EVENT_DETAIL_ID are required."
        });
    }
    let finalTempId = '';
    if (!TEMP_UNIQUE_ID || TEMP_UNIQUE_ID == "" || TEMP_UNIQUE_ID == null || TEMP_UNIQUE_ID == undefined || TEMP_UNIQUE_ID == NaN || TEMP_UNIQUE_ID == " ") {
        finalTempId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
            const r = (Math.random() * 16) | 0;
            const v = c === 'x' ? r : (r & 0x3) | 0x8;
            return v.toString(16);
        });
    } else {
        finalTempId = TEMP_UNIQUE_ID;
    }
    try {
        connection = await mm.openConnectionN();
        // Get only necessary fields from event_ticket_booking
        const ticketBookingData = await mm.executeDMLN(
            `SELECT RESERVATION_MODE, TOTAL_SEATS FROM event_ticket_booking WHERE ID = ?`,
            [EVENT_TICKET_BOOKING_ID],
            supportKey, connection
        );

        if (!ticketBookingData || ticketBookingData.length === 0) {
            await mm.rollbackConnectionN(connection);
            return res.status(404).json({ code: 404, message: "Ticket booking not found", TEMP_UNIQUE_ID: finalTempId });
        }

        const RESERVATION_MODE = ticketBookingData[0].RESERVATION_MODE;
        const TOTAL_SEATS = ticketBookingData[0].TOTAL_SEATS;

        // Helper function for optimistic locking updates
        const updateSeatWithOptimisticLock = async (updateParams) => {
            const maxRetries = 1;
            let attempts = 0;

            while (attempts < maxRetries) {
                try {
                    // Get current version and availability
                    const [seatData] = await mm.executeDMLN(
                        `SELECT version, REGULAR_SEATS, REGULAR_BOOKED 
                         FROM event_uncharted_seatlayout_details
                         WHERE (SEAT_TYPE = ? OR SEAT_TYPE_NAME = ?)
                         AND EVENT_TICKET_BOOKING_ID = ?`,
                        [updateParams.TYPE, updateParams.TYPE, updateParams.EVENT_TICKET_BOOKING_ID],
                        supportKey, connection
                    );

                    if (!seatData) {
                        throw new Error('Seat section not found');
                    }

                    const available = seatData.REGULAR_SEATS - seatData.REGULAR_BOOKED;

                    if (updateParams.UPDATE_TYPE === "release") {
                        // Attempt update with version check
                        const result = await mm.executeDMLN(
                            `UPDATE event_uncharted_seatlayout_details SET 
                         REGULAR_BOOKED = REGULAR_BOOKED - ?,
                         PLAN_BOOKED = PLAN_BOOKED - ?,
                         TOTAL_BOOKED = TOTAL_BOOKED - ?,
                         version = version + 1
                         WHERE (SEAT_TYPE = ? OR SEAT_TYPE_NAME = ?) 
                         AND EVENT_TICKET_BOOKING_ID = ?
                         AND version = ?`,
                            [updateParams.REGULAR_TICKETS, updateParams.RESERVERED_SEATS, updateParams.QUANTITY,
                            updateParams.TYPE, updateParams.TYPE,
                            updateParams.EVENT_TICKET_BOOKING_ID, seatData.version],
                            supportKey, connection
                        );

                        if (result.affectedRows === 0) {
                            throw new Error('Concurrent modification detected');
                        }
                    } else {
                        // Check availability
                        const available = seatData.REGULAR_SEATS - seatData.REGULAR_BOOKED;
                        if (available < updateParams.QUANTITY) {
                            throw new Error('Not enough seats available');
                        }
                        // Attempt update with version check
                        const result = await mm.executeDMLN(
                            `UPDATE event_uncharted_seatlayout_details SET 
                         REGULAR_BOOKED = REGULAR_BOOKED + ?,
                         PLAN_BOOKED = PLAN_BOOKED + ?,
                         TOTAL_BOOKED = TOTAL_BOOKED + ?,
                         version = version + 1
                         WHERE (SEAT_TYPE = ? OR SEAT_TYPE_NAME = ?) 
                         AND EVENT_TICKET_BOOKING_ID = ?
                         AND version = ?`,
                            [updateParams.REGULAR_TICKETS, updateParams.RESERVERED_SEATS, updateParams.QUANTITY,
                            updateParams.TYPE, updateParams.TYPE,
                            updateParams.EVENT_TICKET_BOOKING_ID, seatData.version],
                            supportKey, connection
                        );
                        if (result.affectedRows === 0) {
                            throw new Error('Concurrent modification detected');
                        }
                    }

                    return true;
                } catch (error) {
                    attempts++;
                    if (attempts >= maxRetries) {
                        throw error;
                    }
                    await new Promise(resolve => setTimeout(resolve, 100 * attempts));
                }
            }
        };

        if (PLAN_ID && USER_ID) {
            if (HOISTING_TYPE === 'U') {
                const tempEntries = await mm.executeDMLN(
                    `SELECT * FROM temprory_hold_seats 
                    WHERE TEMP_UNIQUE_ID = ? 
                    AND EVENT_TICKET_BOOKING_ID = ?`,
                    [finalTempId, EVENT_TICKET_BOOKING_ID],
                    supportKey, connection
                );
                const tempEntry = tempEntries[0] || null;

                if (tempEntry && (tempEntry.STATUS === 'P' || tempEntry.STATUS === 'M')) {
                    try {
                        const seatLayoutDetails = await mm.executeDMLN(
                            `SELECT * FROM event_uncharted_seatlayout_details 
                            WHERE EVENT_TICKET_BOOKING_ID = ?`,
                            [EVENT_TICKET_BOOKING_ID],
                            supportKey, connection
                        );

                        const userSubscriptions = await mm.executeDMLN(
                            `SELECT * FROM plan_transactions 
                            WHERE MEMBER_ID = ? 
                            AND PLAN_ID = ? 
                            AND STATUS = 'P' 
                            AND EVENT_TICKETBOOKING_ID = ? 
                            AND HOSTING_TYPE = ? 
                            AND RESERVER_MODE = ?`,
                            [USER_ID, PLAN_ID, EVENT_TICKET_BOOKING_ID, HOISTING_TYPE, RESERVATION_MODE],
                            supportKey, connection
                        );

                        const sectionCounts = {};
                        for (const sub of userSubscriptions) {
                            const section = sub.SECTION_NAME;
                            if (!sectionCounts[section]) {
                                sectionCounts[section] = { reserved: 0, regular: 0 };
                            }
                            sectionCounts[section].reserved += parseInt(sub.RESERVERED_SEAT || 0);
                            sectionCounts[section].regular += parseInt(sub.REGULAR_TICKET || 0);
                        }

                        // Update all relevant seat sections with optimistic locking
                        for (const sectionName in sectionCounts) {
                            const counts = sectionCounts[sectionName];
                            try {
                                if (RESERVATION_MODE === "S") {

                                    await updateSeatWithOptimisticLock({
                                        TYPE: sectionName,
                                        QUANTITY: (counts.regular + counts.reserved),
                                        RESERVERED_SEATS: counts.reserved,
                                        REGULAR_TICKETS: counts.regular,
                                        EVENT_TICKET_BOOKING_ID: EVENT_TICKET_BOOKING_ID,
                                        UPDATE_TYPE: "release"
                                    });
                                } else if (RESERVATION_MODE === "V") {

                                    await updateSeatWithOptimisticLock({
                                        TYPE: sectionName,
                                        QUANTITY: counts.regular,
                                        RESERVERED_SEATS: counts.reserved,
                                        REGULAR_TICKETS: counts.regular,
                                        EVENT_TICKET_BOOKING_ID: EVENT_TICKET_BOOKING_ID,
                                        UPDATE_TYPE: "release"
                                    });
                                }
                            } catch (error) {
                                console.log("error in updateSeatWithOptimisticLock", error);
                                await mm.rollbackConnectionN(connection);
                                return res.send({
                                    code: 300,
                                    message: "Seat already reserved by another user.",
                                    seatStatus: "locked_by_another_user",
                                    data: JSON.stringify(seatLayoutDetails),
                                    TEMP_UNIQUE_ID: finalTempId
                                });
                            }
                        }

                        const totalReservedTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.reserved, 0);
                        await scheduledEventSubscriptionPlan.updateOne(
                            {
                                SUBSCRIPTION_PLAN_ID: PLAN_ID,
                                EVENT_SCHEDULE_DETAILS_ID: EVENT_DETAIL_ID
                            },
                            {
                                $inc: { USED_QUOTA: -totalReservedTickets }
                            }
                        );

                        if (RESERVATION_MODE == "V") {
                            await mm.executeDMLN(
                                `UPDATE event_ticket_booking SET 
                                    VENUE_REServed_SEATS = VENUE_RESERVED_SEATS + ?,RESERVER_SEAT_BOOKINGS = RESERVER_SEAT_BOOKINGS - ?
                                    WHERE ID = ?`,
                                [
                                    totalReservedTickets,
                                    totalReservedTickets,
                                    EVENT_TICKET_BOOKING_ID
                                ],
                                supportKey, connection
                            );
                        }

                        await mm.executeDMLN(
                            `UPDATE plan_transactions SET REMOVED_DATETIME = "${mm.getSystemDate()}", STATUS = "R" 
                            WHERE MEMBER_ID = ? AND PLAN_ID = ? AND EVENT_TICKETBOOKING_ID = ? AND HOSTING_TYPE = ? AND RESERVER_MODE = ?`,
                            [USER_ID, PLAN_ID, EVENT_TICKET_BOOKING_ID, HOISTING_TYPE, RESERVATION_MODE],
                            supportKey, connection
                        );

                        await mm.executeDMLN(
                            `DELETE FROM temprory_hold_seats WHERE ID = ?`,
                            [tempEntry.ID],
                            supportKey, connection
                        );

                        const newSeatArray = typeof SEAT_NUMBERS === 'string' ? JSON.parse(SEAT_NUMBERS) : SEAT_NUMBERS;

                        for (const update of newSeatArray) {
                            const section = seatLayoutDetails.find(item =>
                                item.SEAT_TYPE === update.TYPE || item.SEAT_TYPE_NAME === update.TYPE
                            );
                            if (!section || ((parseInt(section.AVAILABLE_SEATS) - parseInt(section.TOTAL_BOOKED)) < parseInt(update.QUANTITY))) {
                                await mm.rollbackConnectionN(connection);
                                return res.status(200).json({
                                    code: 300,
                                    message: "Seat already reserved by another user.",
                                    seatStatus: "locked_by_another_user",
                                    data: JSON.stringify(seatLayoutDetails),
                                    TEMP_UNIQUE_ID: finalTempId
                                });
                            }
                        }

                        const STATUS = 'M';
                        await mm.executeDMLN(
                            `INSERT INTO temprory_hold_seats 
                            (EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_NUMBERS, TEMP_UNIQUE_ID, STATUS, CREATED_DATETIME, HOSTING_TYPE,SESSION_ID) 
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?) 
                            ON DUPLICATE KEY UPDATE 
                            NO_OF_SEATS = VALUES(NO_OF_SEATS), 
                            SEAT_NUMBERS = VALUES(SEAT_NUMBERS), 
                            STATUS = VALUES(STATUS), 
                            HOSTING_TYPE = VALUES(HOSTING_TYPE), 
                            CREATED_DATETIME = VALUES(CREATED_DATETIME),
                            SESSION_ID = VALUES(SESSION_ID)`,
                            [EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_NUMBERS, finalTempId, STATUS, mm.formatedSystemDate(), HOISTING_TYPE, SESSION_ID],
                            supportKey, connection
                        );

                        await require('../Subscription/userSubscriptions').calculateUserSubscriptionUsage(req, res);
                        await mm.commitConnectionN(connection);
                    } catch (error) {
                        await mm.rollbackConnectionN(connection);
                        console.error('Error in processing existing temporary hold:', error);
                        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                        return res.status(500).json({ code: 500, message: "Something went wrong.", TEMP_UNIQUE_ID: finalTempId });
                    }
                } else {
                    try {
                        const seatLayoutDetails = await mm.executeDMLN(
                            `SELECT * FROM event_uncharted_seatlayout_details 
                            WHERE EVENT_TICKET_BOOKING_ID = ?`,
                            [EVENT_TICKET_BOOKING_ID],
                            supportKey, connection
                        );

                        if (seatLayoutDetails && seatLayoutDetails.length > 0) {
                            const seatArray = typeof SEAT_NUMBERS === 'string' ? JSON.parse(SEAT_NUMBERS) : SEAT_NUMBERS;
                            for (const update of seatArray) {
                                const section = seatLayoutDetails.find(item =>
                                    item.SEAT_TYPE === update.TYPE || item.SEAT_TYPE_NAME === update.TYPE
                                );
                                if (!section || ((parseInt(section.AVAILABLE_SEATS) - parseInt(section.TOTAL_BOOKED)) < parseInt(update.QUANTITY))) {
                                    await mm.rollbackConnectionN(connection);
                                    return res.status(200).json({
                                        code: 300,
                                        message: "Seat already reserved by another user.",
                                        seatStatus: "locked_by_another_user",
                                        data: JSON.stringify(seatLayoutDetails),
                                        TEMP_UNIQUE_ID: finalTempId
                                    });
                                }
                            }

                            await require('../Subscription/userSubscriptions').calculateUserSubscriptionUsage(req, res);
                            await mm.commitConnectionN(connection);
                        } else {
                            await mm.rollbackConnectionN(connection);
                            return res.status(200).json({
                                code: 300,
                                message: "Seat already reserved by another user.",
                                seatStatus: "locked_by_another_user",
                                data: JSON.stringify(seatLayoutDetails),
                                TEMP_UNIQUE_ID: finalTempId
                            });
                        }
                    } catch (error) {
                        await mm.rollbackConnectionN(connection);
                        console.error('Error in processing new temporary hold:', error);
                        return res.status(500).json({ code: 500, message: "Something went wrong.", TEMP_UNIQUE_ID: finalTempId });
                    }
                }
            } else {
                await mm.rollbackConnectionN(connection);
                return res.status(200).json({ code: 300, message: "Wrong hosting type.", data: "", TEMP_UNIQUE_ID: finalTempId });
            }
        } else {
            if (HOISTING_TYPE === 'U') {
                const tempEntries = await mm.executeDMLN(
                    `SELECT * FROM temprory_hold_seats 
                    WHERE TEMP_UNIQUE_ID = ? 
                    AND EVENT_TICKET_BOOKING_ID = ?`,
                    [finalTempId, EVENT_TICKET_BOOKING_ID],
                    supportKey, connection
                );
                const tempEntry = tempEntries[0] || null;

                if (tempEntry && (tempEntry.STATUS === 'P' || tempEntry.STATUS === 'M')) {
                    try {
                        const seatDetails = await mm.executeDMLN(
                            `SELECT * FROM event_uncharted_seatlayout_details 
                            WHERE EVENT_TICKET_BOOKING_ID = ?`,
                            [EVENT_TICKET_BOOKING_ID],
                            supportKey, connection
                        );
                        const seatArray = typeof tempEntry.SEAT_NUMBERS === 'string'
                            ? JSON.parse(tempEntry.SEAT_NUMBERS)
                            : tempEntry.SEAT_NUMBERS;

                        // Release previously held seats with optimistic locking
                        for (const update of seatArray) {
                            try {
                                await updateSeatWithOptimisticLock({
                                    TYPE: update.TYPE,
                                    QUANTITY: update.QUANTITY,
                                    RESERVERED_SEATS: 0,
                                    REGULAR_TICKETS: update.QUANTITY,
                                    EVENT_TICKET_BOOKING_ID: EVENT_TICKET_BOOKING_ID,
                                    UPDATE_TYPE: "release"
                                });
                            } catch (error) {
                                await mm.rollbackConnectionN(connection);
                                return res.send({
                                    code: 300,
                                    message: "Seat already reserved by another user.",
                                    seatStatus: "locked_by_another_user",
                                    data: JSON.stringify(seatDetails),
                                    TEMP_UNIQUE_ID: finalTempId
                                });
                            }
                        }

                        await mm.executeDMLN(
                            `DELETE FROM temprory_hold_seats WHERE ID = ?`,
                            [tempEntry.ID],
                            supportKey, connection
                        );

                        const newSeatArray = typeof SEAT_NUMBERS === 'string' ? JSON.parse(SEAT_NUMBERS) : SEAT_NUMBERS;
                        // Reserve new seats with optimistic locking
                        for (const update of newSeatArray) {
                            try {
                                await updateSeatWithOptimisticLock({
                                    TYPE: update.TYPE,
                                    QUANTITY: update.QUANTITY,
                                    RESERVERED_SEATS: 0,
                                    REGULAR_TICKETS: update.QUANTITY,
                                    EVENT_TICKET_BOOKING_ID: EVENT_TICKET_BOOKING_ID,
                                    UPDATE_TYPE: "add"
                                });
                            } catch (error) {
                                await mm.rollbackConnectionN(connection);
                                return res.status(200).json({
                                    code: 300,
                                    message: "Seat already reserved by another user.",
                                    seatStatus: "locked_by_another_user",
                                    data: JSON.stringify(seatDetails),
                                    TEMP_UNIQUE_ID: finalTempId
                                });
                            }
                        }

                        // Calculate pricing
                        const totalTickets = NO_OF_SEATS;
                        const totalPrice = TICKETS.reduce((sum, t) => sum + parseFloat(t.PRICE || 0), 0);

                        let totalBookingFee = 0;
                        let bookingFeeType = null;
                        let bookingFeeRate = null;
                        let CART_DETAILS_INFO = [];
                        
                        // FIXED: Calculate booking fee per section instead of accumulating incorrectly
                        TICKETS.forEach(ticket => {
                            const section = seatDetails.find(item =>
                                item.SEAT_TYPE === ticket.TYPE || item.SEAT_TYPE_NAME === ticket.TYPE
                            );

                            if (section) {
                                const fee = parseFloat(section.BOOKING_FEE || 0);
                                const type = section.BOOKING_FEE_TYPE;
                                let sectionBookingFee = 0;

                                // Calculate booking fee for this specific section
                                if (type === 'R') {
                                    sectionBookingFee = fee;
                                } else if (type === 'P') {
                                    sectionBookingFee = (parseFloat(ticket.PRICE) * fee / 100);
                                }

                                totalBookingFee += sectionBookingFee; // Add to total

                                const isMaharashtra = VENUE_STATE_ID == MH_STATE_ID;
                                let sectionTax = 0;
                                
                                if (isMaharashtra) {
                                    sectionTax = sectionBookingFee * 0.18; 
                                } else {
                                    sectionTax = sectionBookingFee * 0.18; 
                                }

                                const sectionTotalAmount = parseFloat(ticket.PRICE) + sectionBookingFee + sectionTax;

                                // ADDED: Push cart details for this section
                                CART_DETAILS_INFO.push({
                                    TOTAL_AMOUNT: parseFloat(sectionTotalAmount.toFixed(2)),
                                    SECTION_NAME: ticket.TYPE,
                                    NO_OF_SEATS: parseInt(ticket.QUANTITY),
                                    BASE_AMOUNT: parseFloat(ticket.PRICE.toFixed(2)),
                                    BOOKING_FEE: parseFloat(sectionBookingFee.toFixed(2)),
                                    BOOKING_FEE_TAX: parseFloat(sectionTax.toFixed(2))
                                });
                                bookingFeeType = type;
                                bookingFeeRate = fee;
                            }
                        });

                        const isMaharashtra = VENUE_STATE_ID == MH_STATE_ID;
                        let SGST = 0, CGST = 0, IGST = 0;
                        let SGSTPrice = 0, CGSTPrice = 0, IGSTPrice = 0;

                        if (isMaharashtra) {
                            SGST = CGST = 0.09;
                            SGSTPrice = totalBookingFee * SGST;
                            CGSTPrice = totalBookingFee * CGST;
                        } else {
                            IGST = 0.18;
                            IGSTPrice = totalBookingFee * IGST;
                        }

                        const FINAL_PRICE = parseFloat((totalPrice + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2));
                        const totalTaxPrice = parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2));
                        
                        let CART_MASTER_INFO = {
                            NO_OF_SEATS: NO_OF_SEATS,
                            CART_AMOUNT: FINAL_PRICE,
                            TOTAL_BASE_AMOUNT: parseFloat(totalPrice.toFixed(2)),
                            TOTAL_BOOKING_FEE: parseFloat(totalBookingFee.toFixed(2)),
                            TOTAL_TAX: parseFloat(totalTaxPrice.toFixed(2))
                        };

                        const STATUS = 'P';
                        await mm.executeDMLN(
                            `INSERT INTO temprory_hold_seats 
                            (EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_NUMBERS, TEMP_UNIQUE_ID, STATUS, HOSTING_TYPE, CREATED_DATETIME,SESSION_ID,CART_MASTER_INFO,CART_DETAILS_INFO) 
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) 
                            ON DUPLICATE KEY UPDATE 
                            NO_OF_SEATS = VALUES(NO_OF_SEATS), 
                            SEAT_NUMBERS = VALUES(SEAT_NUMBERS), 
                            STATUS = VALUES(STATUS), 
                            HOSTING_TYPE = VALUES(HOSTING_TYPE), 
                            CREATED_DATETIME = VALUES(CREATED_DATETIME),
                            SESSION_ID = VALUES(SESSION_ID),
                            CART_MASTER_INFO = VALUES(CART_MASTER_INFO),
                            CART_DETAILS_INFO = VALUES(CART_DETAILS_INFO)`,
                            [EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_NUMBERS, finalTempId, STATUS, HOSTING_TYPE, mm.formatedSystemDate(), SESSION_ID, JSON.stringify(CART_MASTER_INFO), JSON.stringify(CART_DETAILS_INFO)],
                            supportKey, connection
                        );

                        await mm.commitConnectionN(connection);

                        return res.send({
                            code: 200,
                            data: JSON.stringify(seatDetails),
                            bookingFeeType: bookingFeeType || null,
                            bookingFeeRate: bookingFeeRate || 0,
                            finalAmount: FINAL_PRICE,
                            BOOKING_FEE: bookingFeeRate || 0,
                            BOOKING_FEE_TYPE: bookingFeeType || null,
                            totalTickets,
                            totalPrice: parseFloat(totalPrice.toFixed(2)),
                            totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
                            SGST: SGST * 100,
                            CGST: CGST * 100,
                            IGST: IGST * 100,
                            SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
                            CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
                            IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
                            totalTaxPrice,
                            message: "Tax and booking fee calculated successfully.",
                            TEMP_UNIQUE_ID: finalTempId
                        });
                    } catch (error) {
                        await mm.rollbackConnectionN(connection);
                        console.error('Error in processing existing temporary hold:', error);
                        return res.status(500).json({ code: 500, message: "Something went wrong.", TEMP_UNIQUE_ID: finalTempId });
                    }
                } else {
                    try {
                        const seatArray = typeof SEAT_NUMBERS === 'string' ? JSON.parse(SEAT_NUMBERS) : SEAT_NUMBERS;

                        // First check total capacity
                        const totalRequestedSeats = seatArray.reduce((sum, seat) => sum + parseInt(seat.QUANTITY), 0);
                        if (totalRequestedSeats > TOTAL_SEATS) {
                            await mm.rollbackConnectionN(connection);
                            return res.status(200).json({
                                code: 300,
                                message: "Not enough seats available.",
                                seatStatus: "sold_out",
                                data: JSON.stringify(seatDetails),
                                TEMP_UNIQUE_ID: finalTempId
                            });
                        }

                        // Get seat details
                        const seatDetails = await mm.executeDMLN(
                            `SELECT * FROM event_uncharted_seatlayout_details 
                            WHERE EVENT_TICKET_BOOKING_ID = ?`,
                            [EVENT_TICKET_BOOKING_ID],
                            supportKey, connection
                        );

                        if (seatDetails && seatDetails.length > 0) {
                            // Reserve seats with optimistic locking
                            for (const update of seatArray) {
                                try {
                                    await updateSeatWithOptimisticLock({
                                        TYPE: update.TYPE,
                                        QUANTITY: update.QUANTITY,
                                        RESERVERED_SEATS: 0,
                                        REGULAR_TICKETS: update.QUANTITY,
                                        EVENT_TICKET_BOOKING_ID: EVENT_TICKET_BOOKING_ID
                                    });
                                } catch (error) {
                                    await mm.rollbackConnectionN(connection);
                                    return res.status(200).json({
                                        code: 300,
                                        message: "Seat already reserved by another user.",
                                        seatStatus: "locked_by_another_user",
                                        data: JSON.stringify(seatDetails),
                                        TEMP_UNIQUE_ID: finalTempId
                                    });
                                }
                            }

                            // Calculate pricing
                            const totalTickets = NO_OF_SEATS;
                            const totalPrice = TICKETS.reduce((sum, t) => sum + parseFloat(t.PRICE || 0), 0);

                            let totalBookingFee = 0;
                            let bookingFeeType = null;
                            let bookingFeeRate = null;
                            let CART_DETAILS_INFO = [];
                            
                            // FIXED: Calculate booking fee per section instead of accumulating incorrectly
                            TICKETS.forEach(ticket => {
                                const section = seatDetails.find(item =>
                                    item.SEAT_TYPE === ticket.TYPE || item.SEAT_TYPE_NAME === ticket.TYPE
                                );

                                if (section) {
                                    const sectionFee = parseFloat(section.BOOKING_FEE || 0);
                                    const sectionType = section.BOOKING_FEE_TYPE;
                                    let sectionBookingFee = 0;

                                    if (sectionType === "R") {
                                        sectionBookingFee = sectionFee * ticket.QUANTITY;
                                    } else if (sectionType === "P") {
                                        sectionBookingFee = (parseFloat(ticket.PRICE) * sectionFee / 100) * ticket.QUANTITY;
                                    }

                                    totalBookingFee += sectionBookingFee;

                                    const isMaharashtra = VENUE_STATE_ID == MH_STATE_ID;
                                    let sectionTax = 0;
                                    
                                    if (isMaharashtra) {
                                        sectionTax = sectionBookingFee * 0.18; 
                                    } else {
                                        sectionTax = sectionBookingFee * 0.18; 
                                    }

                                    const sectionTotalAmount = parseFloat(ticket.PRICE) + sectionBookingFee + sectionTax;

                                    // ADDED: Push cart details for this section
                                    CART_DETAILS_INFO.push({
                                        TOTAL_AMOUNT: parseFloat(sectionTotalAmount.toFixed(2)),
                                        SECTION_NAME: ticket.TYPE,
                                        NO_OF_SEATS: parseInt(ticket.QUANTITY),
                                        BASE_AMOUNT: (parseFloat(ticket.PRICE).toFixed(2)),
                                        BOOKING_FEE: parseFloat(sectionBookingFee.toFixed(2)),
                                        BOOKING_FEE_TAX: parseFloat(sectionTax.toFixed(2))
                                    });

                                    bookingFeeType = sectionType;
                                    bookingFeeRate = sectionFee;
                                }
                            });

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

                            const FINAL_PRICE = parseFloat((totalPrice + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2));
                            const totalTaxPrice = parseFloat((SGSTPrice + CGSTPrice + IGSTPrice).toFixed(2));

                            let CART_MASTER_INFO = {
                                NO_OF_SEATS: NO_OF_SEATS,
                                CART_AMOUNT: FINAL_PRICE,
                                TOTAL_BASE_AMOUNT: parseFloat(totalPrice.toFixed(2)),
                                TOTAL_BOOKING_FEE: parseFloat(totalBookingFee.toFixed(2)),
                                TOTAL_TAX: parseFloat(totalTaxPrice.toFixed(2))
                            };

                            const STATUS = 'P';
                            await mm.executeDMLN(
                                `INSERT INTO temprory_hold_seats 
                                (EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_NUMBERS, TEMP_UNIQUE_ID, STATUS, HOSTING_TYPE, CREATED_DATETIME,SESSION_ID,CART_MASTER_INFO,CART_DETAILS_INFO) 
                                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) 
                                ON DUPLICATE KEY UPDATE 
                                NO_OF_SEATS = VALUES(NO_OF_SEATS), 
                                SEAT_NUMBERS = VALUES(SEAT_NUMBERS), 
                                STATUS = VALUES(STATUS), 
                                HOSTING_TYPE = VALUES(HOSTING_TYPE), 
                                CREATED_DATETIME = VALUES(CREATED_DATETIME),
                                SESSION_ID = VALUES(SESSION_ID),
                                CART_MASTER_INFO = VALUES(CART_MASTER_INFO),
                                CART_DETAILS_INFO = VALUES(CART_DETAILS_INFO)`,
                                [EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_NUMBERS, finalTempId, STATUS, HOSTING_TYPE, mm.formatedSystemDate(), SESSION_ID, JSON.stringify(CART_MASTER_INFO), JSON.stringify(CART_DETAILS_INFO)],
                                supportKey, connection
                            );

                            await mm.commitConnectionN(connection);
                            return res.send({
                                code: 200,
                                data: JSON.stringify(seatDetails),
                                bookingFeeType: bookingFeeType || null,
                                bookingFeeRate: bookingFeeRate || 0,
                                finalAmount: FINAL_PRICE,
                                BOOKING_FEE: bookingFeeRate || 0,
                                BOOKING_FEE_TYPE: bookingFeeType || null,
                                totalTickets,
                                totalPrice: parseFloat(totalPrice.toFixed(2)),
                                totalBookingFee: parseFloat(totalBookingFee.toFixed(2)),
                                SGST: SGST * 100,
                                CGST: CGST * 100,
                                IGST: IGST * 100,
                                SGSTPrice: parseFloat(SGSTPrice.toFixed(2)),
                                CGSTPrice: parseFloat(CGSTPrice.toFixed(2)),
                                IGSTPrice: parseFloat(IGSTPrice.toFixed(2)),
                                totalTaxPrice: totalTaxPrice,
                                message: "Tax and booking fee calculated successfully.",
                                TEMP_UNIQUE_ID: finalTempId
                            });
                        } else {
                            await mm.rollbackConnectionN(connection);
                            return res.status(200).json({
                                code: 300,
                                message: "No seat details found.",
                                data: "",
                                TEMP_UNIQUE_ID: finalTempId
                            });
                        }
                    } catch (error) {
                        await mm.rollbackConnectionN(connection);
                        console.error('Error in processing new temporary hold:', error);
                        return res.status(500).json({ code: 500, message: "Something went wrong.", TEMP_UNIQUE_ID: finalTempId });
                    }
                }
            } else {
                await mm.rollbackConnectionN(connection);
                return res.send({
                    code: 300,
                    message: "Wrong hosting type.",
                    data: "",
                    TEMP_UNIQUE_ID: finalTempId
                });
            }
        }
    } catch (error) {
        if (connection) {
            await mm.rollbackConnectionN(connection);
        }
        console.error('Error in getPayable function:', error);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong while calculating tax.",
            TEMP_UNIQUE_ID: finalTempId
        });
    }
};

exports.addCartDetails = async (req, res) => {
    const connection = await mm.openConnectionAwait();

    try {
        const { CART_DETAILS = [], CART_MASTER = [] } = req.body;
        const supportKey = '1123456789';

        const EVENT_TICKET_BOOKING_ID = req.body.EVENT_TICKET_BOOKING_ID;
        const NO_OF_SEATS = req.body.NO_OF_SEATS;
        const SEAT_NUMBERS = req.body.SEAT_NUMBERS;
        const STATUS = 'P';
        const TEMP_UNIQUE_ID = req.body.TEMP_UNIQUE_ID;
        const SESSION_ID = req.body.SESSION_ID;
        const SECTION_NAME = req.body.SECTION_NAME;
        const updatedDate = new Date();

        // ADDED: Fetch cart data from temporary hold table
        const tempHoldData = await mm.executeDMLPromise(
            `SELECT CART_MASTER_INFO, CART_DETAILS_INFO FROM temprory_hold_seats 
             WHERE TEMP_UNIQUE_ID = ? AND SESSION_ID = ?`,
            [TEMP_UNIQUE_ID, SESSION_ID],
            supportKey, connection
        );
       

        if (!tempHoldData || tempHoldData.length === 0) {
            return res.status(400).json({
                code: 400,
                message: "No temporary hold data found for the given session."
            });
        }

        const cartMasterInfo = JSON.parse(tempHoldData[0].CART_MASTER_INFO || '{}');
        const cartDetailsInfo = JSON.parse(tempHoldData[0].CART_DETAILS_INFO || '[]');

        if (!Array.isArray(cartDetailsInfo) || cartDetailsInfo.length === 0 || Object.keys(cartMasterInfo).length === 0) {
            return res.status(400).json({
                code: 400,
                message: "Cart data not found in temporary hold."
            });
        }

        const totalAmount = parseFloat(cartMasterInfo.CART_AMOUNT || 0);
        const amountInPaise = Math.round(totalAmount * 100);

        const key_id = process.env.RAZORPAY_KEY_ID;
        const key_secret = process.env.RAZORPAY_KEY_SECRET;

        if ((totalAmount > 0) && (!key_id || !key_secret)) {
            return res.status(500).json({
                code: 500,
                message: "Razorpay keys not configured in environment."
            });
        }

        let RAZ_ORDER_ID = null;

        if (totalAmount > 0) {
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

        const systemDate = mm.getSystemDate();

        // MODIFIED: Use cartMasterInfo values instead of payload values
        var cartData = {
            MEMBER_ID: CART_MASTER[0].MEMBER_ID,
            NO_OF_SEATS: cartMasterInfo.NO_OF_SEATS,
            CART_DATETIME: systemDate,
            RAZ_ORDER_ID,
            CART_AMOUNT: totalAmount.toFixed(2),
            EVENT_TICKET_BOOKING_ID: CART_MASTER[0].EVENT_TICKET_BOOKING_ID,
            BOOKING_STATUS: CART_MASTER[0].BOOKING_STATUS || "C",
            CART_CREATE_DATETIME: systemDate,
            EVENT_NAME: CART_MASTER[0].EVENT_NAME,
            VENUE_NAME: CART_MASTER[0].VENUE_NAME,
            VENUE_CITY: CART_MASTER[0].VENUE_CITY,
            SHOW_DATE: CART_MASTER[0].SHOW_DATE,
            SHOW_TIME: CART_MASTER[0].SHOW_TIME,
            MEMBER_NAME: CART_MASTER[0].MEMBER_NAME,
            MEMBER_EMAIL: CART_MASTER[0].MEMBER_EMAIL,
            MEMBER_MOBILE: CART_MASTER[0].MEMBER_MOBILE,
            MEMBERSHIP_NAME: CART_MASTER[0].MEMBERSHIP_NAME,
            MEMBERSHIP_DISCOUNT: CART_MASTER[0].MEMBERSHIP_DISCOUNT,
            COUPON_CODE: CART_MASTER[0].COUPON_CODE,
            COUPON_DISCOUNT: cartMasterInfo.COUPON_DISCOUNT,
            EXTRA_INFORMATION_DATA: CART_MASTER[0].EXTRA_INFORMATION_DATA,
            IS_REFUNDED: 'NR',
            PAYMENT_TRANSACTION_BODY: CART_MASTER[0].PAYMENT_TRANSACTION_BODY,
            ADD_TICKET_BOOKING_BODY: CART_MASTER[0].ADD_TICKET_BOOKING_BODY
        };

        const savedMaster = await mm.executeDMLPromise(`INSERT INTO booking_cart_master SET ? `, cartData, supportKey, connection);

        const BOOKING_CART_ID = savedMaster.insertId;
        const detailEntries = [];
        let totalSeats = 0;
        let allSeatNumbers = [];

        // MODIFIED: Use cartDetailsInfo instead of CART_DETAILS payload
        for (const item of cartDetailsInfo) {
            const MEMBER_ID = Number(CART_MASTER[0].MEMBER_ID);
            const SECTION_NAME = item.SECTION_NAME;
            const NO_OF_SEATS = item.NO_OF_SEATS;
            const BASE_AMOUNT = item.BASE_AMOUNT;
            const BOOKING_FEE = item.BOOKING_FEE;
            const BOOKING_FEE_TAX = item.BOOKING_FEE_TAX;
            const TOTAL_AMOUNT = item.TOTAL_AMOUNT;

            // Handle seat-based entries
            if (Array.isArray(item.SEAT_NUMBERS) && item.SEAT_NUMBERS.length > 0) {
                for (const seat of item.SEAT_NUMBERS) {
                    totalSeats += 1;
                    allSeatNumbers.push(seat);

                    detailEntries.push({
                        MEMBER_ID,
                        SECTION_NAME,
                        NO_OF_SEATS: "1",
                        SEAT_NUMBERS: seat,
                        RAZ_ORDER_ID,
                        BOOKING_CART_ID,
                        BASE_AMOUNT: parseFloat(BASE_AMOUNT.toFixed(2)),
                        BOOKING_FEE: parseFloat(BOOKING_FEE.toFixed(2)),
                        BOOKING_FEE_TAX: parseFloat(BOOKING_FEE_TAX.toFixed(2)),
                        TOTAL_AMOUNT: parseFloat(TOTAL_AMOUNT.toFixed(2))
                    });
                }
            } else {
                // Handle quantity-based entries
                totalSeats += NO_OF_SEATS;

                detailEntries.push({
                    MEMBER_ID,
                    SECTION_NAME,
                    NO_OF_SEATS: NO_OF_SEATS.toString(),
                    SEAT_NUMBERS: null,
                    RAZ_ORDER_ID,
                    BOOKING_CART_ID,
                    BASE_AMOUNT: parseFloat(BASE_AMOUNT),
                    BOOKING_FEE: parseFloat(BOOKING_FEE.toFixed(2)),
                    BOOKING_FEE_TAX: parseFloat(BOOKING_FEE_TAX.toFixed(2)),
                    TOTAL_AMOUNT: parseFloat(TOTAL_AMOUNT.toFixed(2))
                });
            }
        }

        const insertQuery = `INSERT INTO booking_cart_details (MEMBER_ID, SECTION_NAME, NO_OF_SEATS, SEAT_NUMBERS, RAZ_ORDER_ID, BOOKING_CART_ID, BASE_AMOUNT, BOOKING_FEE, BOOKING_FEE_TAX, TOTAL_AMOUNT) VALUES ?`;

        const values = detailEntries.map(e => [
            e.MEMBER_ID,
            e.SECTION_NAME,
            e.NO_OF_SEATS,
            e.SEAT_NUMBERS,
            e.RAZ_ORDER_ID,
            e.BOOKING_CART_ID,
            e.BASE_AMOUNT,
            e.BOOKING_FEE,
            e.BOOKING_FEE_TAX,
            e.TOTAL_AMOUNT
        ]);

        const savedDetails = await mm.executeDMLPromise(insertQuery, [values], supportKey, connection);

        const updateTemp = await mm.executeDMLPromise(
            `UPDATE temprory_hold_seats SET NO_OF_SEATS = ?, STATUS = ?, UPDATED_DATETIME = ? 
             WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ? AND SESSION_ID = ?`,
            [totalSeats, STATUS, updatedDate, TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID, SESSION_ID],
            supportKey, connection
        );

        await mm.commitConnectionAwait(connection);
        return res.status(200).json({
            code: 200,
            message: "Cart saved successfully.",
            RAZ_ORDER_ID,
            BOOKING_CART_ID
        });

    } catch (error) {
        console.error("❌ Error in addTicketBookingDetails:", error);
        await mm.rollbackConnectionAwait(connection);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    } finally {
        if (connection && typeof connection.end === 'function') {
            connection.end(err => {
                if (err) console.error('Error ending connection:', err);
            });
        }
    }
};

//created data from TICKETS_CHARTED
exports.getPayableCharted32 = async (req, res) => {
    const { VENUE_STATE_ID, HOISTING_TYPE, PLAN_ID, USER_ID, TICKETS_CHARTED, EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_IDS, TEMP_UNIQUE_ID, SESSION_ID, CLIENT_ID } = req.body;
    let supportKey = 'getPayableCharted';
    if (!VENUE_STATE_ID || !HOISTING_TYPE || !EVENT_TICKET_BOOKING_ID || !NO_OF_SEATS || !SEAT_IDS || !SESSION_ID) {
        return res.status(400).json({
            code: 400,
            message: "All required parameters are required."
        });
    }

    if (typeof SEAT_IDS !== "string") {
        return res.status(400).json({
            code: 400,
            message: "SEAT_IDS must be a comma-separated string of seat IDs."
        });
    }

    try {
        let finalTempId = '';
        if (!TEMP_UNIQUE_ID || TEMP_UNIQUE_ID == "" || TEMP_UNIQUE_ID == null || TEMP_UNIQUE_ID == undefined || TEMP_UNIQUE_ID == NaN || TEMP_UNIQUE_ID == " ") {
            finalTempId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                const r = (Math.random() * 16) | 0;
                const v = c === 'x' ? r : (r & 0x3) | 0x8;
                return v.toString(16);
            });
        } else {
            finalTempId = TEMP_UNIQUE_ID;
        }
        let MH_STATE_ID = 1;
        const isMaharashtra = VENUE_STATE_ID == MH_STATE_ID;
        if (HOISTING_TYPE !== "C") {
            return res.status(400).json({ code: 400, message: "Wrong hosting type" });
        }
        const expiredUncharted = await mm.executeQueryAsync(`SELECT TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID, SEAT_NUMBERS FROM temprory_hold_seats  WHERE STATUS = 'P'  AND EVENT_TICKET_BOOKING_ID = ? AND HOSTING_TYPE = 'C' AND TEMP_UNIQUE_ID = ?`, [EVENT_TICKET_BOOKING_ID, finalTempId], supportKey);
        
        // Release Previous holds by this temp unique id for Bookings
        if (expiredUncharted.length > 0) {
            try {
                const allSeatIds = [];
                const bookingIds = new Set();
                const tempIds = new Set();
                for (const record of expiredUncharted) {
                    bookingIds.add(record.EVENT_TICKET_BOOKING_ID);
                    tempIds.add(record.TEMP_UNIQUE_ID);

                    const seatIdsArray = record.SEAT_NUMBERS.split(',')
                        .map(id => id.trim())
                        .filter(Boolean);

                    allSeatIds.push(...seatIdsArray);
                }

                if (allSeatIds.length === 0) {
                    return res.status(400).json({ code: 400, message: "Something went wrong. While processing the booking please try again later." });
                }

                await mm.executeQueryAsync(`DELETE FROM temprory_hold_seats  WHERE TEMP_UNIQUE_ID IN (${[...tempIds].map(() => '?').join(',')})    AND EVENT_TICKET_BOOKING_ID IN (${[...bookingIds].map(() => '?').join(',')})`, [...tempIds, ...bookingIds], supportKey);

                await mm.executeQueryAsync(`UPDATE charted_seat_layout   SET S_IB = 'A', S_U = NULL   WHERE id IN (${allSeatIds.map(() => '?').join(',')}) AND S_IB = 'P'`, allSeatIds, supportKey);
                if (PLAN_ID && USER_ID) {
                    try {
                        const [seatLayoutDetails] = await mm.executeQueryDataAsync(`SELECT SUM(CASE WHEN S_IB = 'A' THEN 1 ELSE 0 END) AS AVAILABLE_SEATS,SUM(CASE WHEN S_IB = 'B' THEN 1 ELSE 0 END) AS BOOKED_SEATS,SUM(CASE WHEN S_IB = 'P' THEN 1 ELSE 0 END) AS PENDING_SEATS,COUNT(*) AS TOTAL_SEATS FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], "supportKey");

                        if (seatLayoutDetails) {
                            if ((seatLayoutDetails.AVAILABLE_SEATS - seatLayoutDetails.TOTAL_BOOKED) < NO_OF_SEATS) {
                                return res.status(200).json({
                                    code: 300,
                                    message: "Seat already reserved by another user.",
                                    seatStatus: "locked_by_another_user",
                                    data: {}
                                });
                            } else {
                                await require('../Subscription/userSubscriptionsCharted').chartedUserSubscriptionUsage(req, res);
                            }
                        } else {
                            return res.status(400).json({
                                code: 400,
                                message: "Something went wrong. While processing the booking please try again later.",
                            });
                        }
                    } catch (error) {
                        console.error('Error in processing new temporary hold:', error);
                        return res.status(500).json({ code: 500, message: "Something went wrong." });
                    }
                } else {
                    const spQuery = `CALL sp_getpayablecharted(?, ?, ?, ?, ?, ?, ?, ?)`;
                    const spParams = [VENUE_STATE_ID, HOISTING_TYPE, EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_IDS, finalTempId, SESSION_ID, CLIENT_ID];

                    const [rows] = await mm.executeQueryDataAsync(spQuery, spParams, req.headers["supportkey"]);
                    const finalResult = rows[0];

                    if (!finalResult) {
                        return res.status(500).json({ code: 300, message: "Could not fetch payable chart details" });
                    }

                    if (finalResult.CODE == 300) {
                        try {
                            const rows = await mm.executeQueryAsync(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey)
                            return res.status(200).json({
                                code: finalResult.CODE,
                                message: finalResult.MESSAGE,
                                data: rows
                            });
                        } catch (error) {
                            console.error("Error in getChartedSeatLayout API:", error);
                            return res.send({ code: 400, message: "Internal server error" });
                        }
                    } else {
                        // ADDED: Calculate seat-wise cart details from TICKETS_CHARTED
                        let CART_DETAILS_INFO = [];
                        if (Array.isArray(TICKETS_CHARTED) && TICKETS_CHARTED.length > 0) {
                            TICKETS_CHARTED.forEach(ticketSection => {
                                if (Array.isArray(ticketSection.SEAT_NUMBERS)) {
                                    ticketSection.SEAT_NUMBERS.forEach(seat => {
                                        const baseAmount = parseFloat(seat.price || 0);
                                        let bookingFee = 0;
                                        let bookingFeeTax = 0;
                                        
                                        if (seat.booking_fee_type === 'R') {
                                            bookingFee = parseFloat(seat.booking_fee || 0);
                                        } else if (seat.booking_fee_type === 'P') {
                                            bookingFee = (baseAmount * parseFloat(seat.booking_fee || 0)) / 100;
                                        }
                                        
                                        bookingFeeTax = bookingFee * 0.18;
                                        const totalAmount = baseAmount + bookingFee + bookingFeeTax;

                                        CART_DETAILS_INFO.push({
                                            TOTAL_AMOUNT: parseFloat(totalAmount.toFixed(2)),
                                            SECTION_NAME: ticketSection.TYPE,
                                            NO_OF_SEATS: 1,
                                            BASE_AMOUNT: parseFloat(baseAmount.toFixed(2)),
                                            BOOKING_FEE: parseFloat(bookingFee.toFixed(2)),
                                            BOOKING_FEE_TAX: parseFloat(bookingFeeTax.toFixed(2)),
                                            SEAT_NUMBER: seat.seat,
                                            BOOKING_FEE_TYPE: seat.booking_fee_type
                                        });
                                    });
                                }
                            });
                        }

                        // ADDED: Create cart master info
                        let CART_MASTER_INFO = {
                            NO_OF_SEATS: NO_OF_SEATS,
                            CART_AMOUNT: parseFloat(finalResult.FINAL_AMOUNT || 0),
                            TOTAL_BASE_AMOUNT: parseFloat(finalResult.TOTAL_PRICE || 0),
                            TOTAL_BOOKING_FEE: parseFloat(finalResult.TOTAL_BOOKING_FEE || 0),
                            TOTAL_TAX: parseFloat(finalResult.TOTAL_TAX_PRICE || 0)
                        };

                        // ADDED: Store cart data in temporary hold
                        // await mm.executeQueryAsync(
                        //     `INSERT INTO temprory_hold_seats 
                        //      (EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_NUMBERS, TEMP_UNIQUE_ID, STATUS, HOSTING_TYPE, CREATED_DATETIME, SESSION_ID, CART_MASTER_INFO, CART_DETAILS_INFO) 
                        //      VALUES (?, ?, ?, ?, 'P', ?, NOW(), ?, ?, ?) 
                        //      ON DUPLICATE KEY UPDATE 
                        //      NO_OF_SEATS = VALUES(NO_OF_SEATS), 
                        //      SEAT_NUMBERS = VALUES(SEAT_NUMBERS), 
                        //      STATUS = VALUES(STATUS), 
                        //      HOSTING_TYPE = VALUES(HOSTING_TYPE), 
                        //      CREATED_DATETIME = VALUES(CREATED_DATETIME),
                        //      SESSION_ID = VALUES(SESSION_ID),
                        //      CART_MASTER_INFO = VALUES(CART_MASTER_INFO),
                        //      CART_DETAILS_INFO = VALUES(CART_DETAILS_INFO)`,
                        //     [EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_IDS, finalTempId, HOISTING_TYPE, SESSION_ID, JSON.stringify(CART_MASTER_INFO), JSON.stringify(CART_DETAILS_INFO)],
                        //     supportKey
                        // );
                        await mm.executeQueryAsync(
                        `UPDATE  temprory_hold_seats SET CART_MASTER_INFO =? ,CART_DETAILS_INFO = ? WHERE TEMP_UNIQUE_ID = ? AND SESSION_ID =?`,
                        [JSON.stringify(CART_MASTER_INFO), JSON.stringify(CART_DETAILS_INFO),finalTempId ,SESSION_ID],
                        supportKey);


                        return res.status(200).json({
                            code: finalResult.CODE,
                            message: finalResult.MESSAGE,
                            BOOKING_FEE: finalResult.BOOKING_FEE,
                            finalAmount: finalResult.FINAL_AMOUNT,
                            totalTickets: finalResult.TOTAL_TICKETS,
                            totalPrice: finalResult.TOTAL_PRICE,
                            totalBookingFee: finalResult.TOTAL_BOOKING_FEE,
                            SGST: isMaharashtra ? 9 : 0,
                            CGST: isMaharashtra ? 9 : 0,
                            IGST: isMaharashtra ? 0 : 18,
                            SGSTPrice: finalResult.SGST_PRICE,
                            CGSTPrice: finalResult.CGST_PRICE,
                            IGSTPrice: finalResult.IGST_PRICE,
                            totalTaxPrice: finalResult.TOTAL_TAX_PRICE,
                        });
                    }
                }
            } catch (error) {
                console.error("Error in getChartedSeatLayout API:", error);
                return res.send({ code: 400, message: "Internal server error" });
            }
        } else {
            if (PLAN_ID && USER_ID) {
                try {
                    const [seatLayoutDetails] = await mm.executeQueryDataAsync(`SELECT SUM(CASE WHEN S_IB = 'A' THEN 1 ELSE 0 END) AS AVAILABLE_SEATS,SUM(CASE WHEN S_IB = 'B' THEN 1 ELSE 0 END) AS BOOKED_SEATS,SUM(CASE WHEN S_IB = 'P' THEN 1 ELSE 0 END) AS PENDING_SEATS,COUNT(*) AS TOTAL_SEATS FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], "supportKey");

                    if (seatLayoutDetails) {
                        if ((seatLayoutDetails.AVAILABLE_SEATS - seatLayoutDetails.TOTAL_BOOKED) < NO_OF_SEATS) {

                            try {
                                const rows = await mm.executeQueryAsync(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey)
                                return res.status(200).json({
                                    code: 300,
                                    message: "Seat already reserved by another user.",
                                    seatStatus: "locked_by_another_user",
                                    data: rows
                                });
                            } catch (error) {
                                console.error("Error in getChartedSeatLayout API:", error);
                                return res.send({ code: 400, message: "Internal server error" });
                            }
                        } else {
                            await require('../Subscription/userSubscriptionsCharted').chartedUserSubscriptionUsage(req, res);
                        }
                    } else {
                        return res.status(400).json({
                            code: 400,
                            message: "Something went wrong. While processing the booking please try again later.",
                        });
                    }
                } catch (error) {
                    console.error('Error in processing new temporary hold:', error);
                    return res.status(500).json({ code: 500, message: "Something went wrong." });
                }
            } else {
                const spQuery = `CALL sp_getpayablecharted(?, ?, ?, ?, ?, ?, ?, ?)`;
                const spParams = [VENUE_STATE_ID, HOISTING_TYPE, EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_IDS, finalTempId, SESSION_ID, CLIENT_ID];

                const [rows] = await mm.executeQueryDataAsync(spQuery, spParams, req.headers["supportkey"]);
                const finalResult = rows[0];

                if (!finalResult) {
                    return res.status(500).json({ code: 300, message: "Could not fetch payable chart details" });
                }

                if (finalResult.CODE == 300) {

                    try {
                        const rows = await mm.executeQueryAsync(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey);
                        return res.status(200).json({
                            code: finalResult.CODE,
                            message: finalResult.MESSAGE,
                            data: rows
                        });
                    } catch (error) {
                        console.error("Error in getChartedSeatLayout API:", error);
                        return res.send({ code: 400, message: "Internal server error" });
                    }
                } else {
                    // ADDED: Calculate seat-wise cart details from TICKETS_CHARTED
                    let CART_DETAILS_INFO = [];
                    if (Array.isArray(TICKETS_CHARTED) && TICKETS_CHARTED.length > 0) {
                        TICKETS_CHARTED.forEach(ticketSection => {
                            if (Array.isArray(ticketSection.SEAT_NUMBERS)) {
                                ticketSection.SEAT_NUMBERS.forEach(seat => {
                                    const baseAmount = parseFloat(seat.price || 0);
                                    let bookingFee = 0;
                                    let bookingFeeTax = 0;
                                    
                                    if (seat.booking_fee_type === 'R') {
                                        bookingFee = parseFloat(seat.booking_fee || 0);
                                    } else if (seat.booking_fee_type === 'P') {
                                        bookingFee = (baseAmount * parseFloat(seat.booking_fee || 0)) / 100;
                                    }
                                    
                                    bookingFeeTax = bookingFee * 0.18;
                                    const totalAmount = baseAmount + bookingFee + bookingFeeTax;

                                    CART_DETAILS_INFO.push({
                                        TOTAL_AMOUNT: parseFloat(totalAmount.toFixed(2)),
                                        SECTION_NAME: ticketSection.TYPE,
                                        NO_OF_SEATS: 1,
                                        BASE_AMOUNT: parseFloat(baseAmount.toFixed(2)),
                                        BOOKING_FEE: parseFloat(bookingFee.toFixed(2)),
                                        BOOKING_FEE_TAX: parseFloat(bookingFeeTax.toFixed(2)),
                                        SEAT_NUMBER: seat.seat,
                                        BOOKING_FEE_TYPE: seat.booking_fee_type
                                    });
                                });
                            }
                        });
                    }

                    // ADDED: Create cart master info
                    let CART_MASTER_INFO = {
                        NO_OF_SEATS: NO_OF_SEATS,
                        CART_AMOUNT: parseFloat(finalResult.FINAL_AMOUNT || 0),
                        TOTAL_BASE_AMOUNT: parseFloat(finalResult.TOTAL_PRICE || 0),
                        TOTAL_BOOKING_FEE: parseFloat(finalResult.TOTAL_BOOKING_FEE || 0),
                        TOTAL_TAX: parseFloat(finalResult.TOTAL_TAX_PRICE || 0)
                    };

                    // ADDED: Store cart data in temporary hold
                    await mm.executeQueryAsync(
                        `UPDATE  temprory_hold_seats SET CART_MASTER_INFO =? ,CART_DETAILS_INFO = ? WHERE TEMP_UNIQUE_ID = ? AND SESSION_ID =?`,
                        [JSON.stringify(CART_MASTER_INFO), JSON.stringify(CART_DETAILS_INFO),finalTempId ,SESSION_ID],
                        supportKey
                    );

                    return res.status(200).json({
                        code: finalResult.CODE,
                        message: finalResult.MESSAGE,
                        BOOKING_FEE: finalResult.BOOKING_FEE,
                        finalAmount: finalResult.FINAL_AMOUNT,
                        totalTickets: finalResult.TOTAL_TICKETS,
                        totalPrice: finalResult.TOTAL_PRICE,
                        totalBookingFee: finalResult.TOTAL_BOOKING_FEE,
                        SGST: isMaharashtra ? 9 : 0,
                        CGST: isMaharashtra ? 9 : 0,
                        IGST: isMaharashtra ? 0 : 18,
                        SGSTPrice: finalResult.SGST_PRICE,
                        CGSTPrice: finalResult.CGST_PRICE,
                        IGSTPrice: finalResult.IGST_PRICE,
                        totalTaxPrice: finalResult.TOTAL_TAX_PRICE,
                    });
                }
            }
        }
    } catch (error) {
        console.error("API Error:", error);
        return res.status(500).json({
            code: 300,
            message: "Something went wrong while processing the booking.",
            error: error.message
        });
    }
}

exports.getPayableCharted = async (req, res) => {
    const { VENUE_STATE_ID, HOISTING_TYPE, PLAN_ID, USER_ID, EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_IDS, TEMP_UNIQUE_ID, SESSION_ID, CLIENT_ID } = req.body;
    let supportKey = 'getPayableCharted';
    if (!VENUE_STATE_ID || !HOISTING_TYPE || !EVENT_TICKET_BOOKING_ID || !NO_OF_SEATS || !SEAT_IDS || !SESSION_ID) {
        return res.status(400).json({ code: 400, message: "Missing some required parameters to proceed the booking." });
    }
    if (typeof SEAT_IDS !== "string") {
        return res.status(400).json({ code: 400, message: "SEAT_IDS must be a comma-separated string of seat IDs." });
    }
    if (HOISTING_TYPE !== "C") {
        return res.status(400).json({ code: 400, message: "Wrong hosting type" });
    }
    try {
        let TICKETS_CHARTED = []
        let finalTempId = '';
        if (!TEMP_UNIQUE_ID || TEMP_UNIQUE_ID == "" || TEMP_UNIQUE_ID == null || TEMP_UNIQUE_ID == undefined || TEMP_UNIQUE_ID == NaN || TEMP_UNIQUE_ID == " ") {
            finalTempId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
                const r = (Math.random() * 16) | 0;
                const v = c === 'x' ? r : (r & 0x3) | 0x8;
                return v.toString(16);
            });
        } else {
            finalTempId = TEMP_UNIQUE_ID;
        }
        let MH_STATE_ID = 1;
        const isMaharashtra = VENUE_STATE_ID == MH_STATE_ID;

        const expiredUncharted = await mm.executeQueryAsync(`SELECT TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID, SEAT_NUMBERS FROM temprory_hold_seats  WHERE STATUS IN('P','M')  AND EVENT_TICKET_BOOKING_ID = ? AND HOSTING_TYPE = 'C' AND TEMP_UNIQUE_ID = ?`, [EVENT_TICKET_BOOKING_ID, finalTempId], supportKey);
        // Release Previous holds by this temp unique id for Bookings
        if (expiredUncharted.length > 0) {
            try {
                const allSeatIds = [];
                const bookingIds = new Set();
                const tempIds = new Set();
                for (const record of expiredUncharted) {
                    bookingIds.add(record.EVENT_TICKET_BOOKING_ID);
                    tempIds.add(record.TEMP_UNIQUE_ID);
                    const seatIdsArray = record.SEAT_NUMBERS.split(',')
                        .map(id => id.trim())
                        .filter(Boolean);
                    allSeatIds.push(...seatIdsArray);
                }
                if (allSeatIds.length === 0) {
                    return res.status(400).json({
                        code: 400,
                        message: "Something went wrong. While processing the booking please try again later."
                    });
                }
                await mm.executeQueryAsync(`DELETE FROM temprory_hold_seats  WHERE TEMP_UNIQUE_ID IN (${[...tempIds].map(() => '?').join(',')})    AND EVENT_TICKET_BOOKING_ID IN (${[...bookingIds].map(() => '?').join(',')})`, [...tempIds, ...bookingIds], supportKey);
                await mm.executeQueryAsync(`UPDATE charted_seat_layout   SET S_IB = 'A', S_U = NULL   WHERE id IN (${allSeatIds.map(() => '?').join(',')}) AND S_IB = 'P'`, allSeatIds, supportKey);

                if (PLAN_ID && USER_ID) {
                    try {
                        const [seatLayoutDetails] = await mm.executeQueryDataAsync(`SELECT SUM(CASE WHEN S_IB = 'A' THEN 1 ELSE 0 END) AS AVAILABLE_SEATS,SUM(CASE WHEN S_IB = 'B' THEN 1 ELSE 0 END) AS BOOKED_SEATS,SUM(CASE WHEN S_IB = 'P' THEN 1 ELSE 0 END) AS PENDING_SEATS,COUNT(*) AS TOTAL_SEATS FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], "supportKey");
                        if (seatLayoutDetails) {
                            if ((seatLayoutDetails.AVAILABLE_SEATS - seatLayoutDetails.TOTAL_BOOKED) < NO_OF_SEATS) {
                                const layoutRows = await mm.executeQueryAsync(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey)
                                return res.status(200).json({
                                    code: 300,
                                    message: "Seat already reserved by another user.",
                                    seatStatus: "locked_by_another_user",
                                    data: layoutRows
                                });
                            } else {
                                await require('../Subscription/userSubscriptionsCharted').chartedUserSubscriptionUsage(req, res);
                            }
                        } else {
                            return res.status(400).json({
                                code: 400,
                                message: "Something went wrong. While processing the booking please try again later.",
                            });
                        }
                    } catch (error) {
                        console.error('Error in processing new temporary hold:', error);
                        return res.status(500).json({
                            code: 500,
                            message: "Something went wrong while processing the booking."
                        });
                    }
                } else {
                    const seatIdsArray = SEAT_IDS.split(",").map((id) => id.trim()).filter(Boolean);
                    const layoutRows = await mm.executeQueryAsync(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey);
                    const validateSeats = layoutRows.filter(row => seatIdsArray.includes(row.id.toString()));
                    if (!validateSeats || validateSeats.length !== seatIdsArray.length) {
                        return res.status(200).json({
                            code: 300,
                            message: "Some seats not found or invalid seat selection.",
                            data: layoutRows
                        });
                    }
                    const alreadyBookedSeats = validateSeats.filter(seat =>
                        (seat.S_U !== TEMP_UNIQUE_ID && seat.S_IB === 'P') || seat.S_IB === 'B'
                    );
                    if (alreadyBookedSeats.length > 0) {
                        return res.status(200).json({
                            code: 300,
                            message: "Some selected seats are already in process or booked.",
                            seatStatus: "locked_by_another_user",
                            data: layoutRows
                        });
                    }

                    const [spResult] = await mm.executeQueryDataAsync(`CALL sp_getpayablecharted(?, ?, ?, ?, ?, ?, ?, ?)`, [VENUE_STATE_ID, HOISTING_TYPE, EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_IDS, finalTempId, SESSION_ID, CLIENT_ID], req.headers["supportkey"]);
                    const finalResult = spResult[0];
                    if (!finalResult) {
                        return res.status(400).json({
                            code: 400,
                            message: "Something went wrong while processing the booking.",
                            data: layoutRows
                        });
                    }
                    if (finalResult.CODE == 300) {
                        try {
                            const rows = await mm.executeQueryAsync(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey)
                            return res.status(200).json({
                                code: finalResult.CODE,
                                message: finalResult.MESSAGE,
                                data: rows
                            });
                        } catch (error) {
                            console.error("Error getting layout data:", error);
                            return res.send({
                                code: 400,
                                message: "Something went wrong while prceeding the booking."
                            });
                        }
                    } else {
                        let CART_DETAILS_INFO = validateSeats.map(seat => {
                            const baseAmount = parseFloat(seat.S_SP || 0);
                            let bookingFee = 0;
                            if (seat.BT === 'R') {
                                bookingFee = parseFloat(seat.BF || 0);
                            } else if (seat.BT === 'P') {
                                bookingFee = (baseAmount * parseFloat(seat.BF || 0)) / 100;
                            }
                            const bookingFeeTax = bookingFee * 0.18;
                            const totalAmount = baseAmount + bookingFee + bookingFeeTax;
                            return {
                                TOTAL_AMOUNT: parseFloat(totalAmount.toFixed(2)),
                                SECTION_NAME: seat.SN,
                                NO_OF_SEATS: 1,
                                BASE_AMOUNT: parseFloat(baseAmount.toFixed(2)),
                                BOOKING_FEE: parseFloat(bookingFee.toFixed(2)),
                                BOOKING_FEE_TAX: parseFloat(bookingFeeTax.toFixed(2)),
                                SEAT_NUMBER: seat.id,
                                BOOKING_FEE_TYPE: seat.BT
                            };
                        });
                        let CART_MASTER_INFO = {
                            NO_OF_SEATS: NO_OF_SEATS,
                            CART_AMOUNT: parseFloat(finalResult.FINAL_AMOUNT || 0),
                            TOTAL_BASE_AMOUNT: parseFloat(finalResult.TOTAL_PRICE || 0),
                            TOTAL_BOOKING_FEE: parseFloat(finalResult.TOTAL_BOOKING_FEE || 0),
                            TOTAL_TAX: parseFloat(finalResult.TOTAL_TAX_PRICE || 0)
                        };

                        await mm.executeQueryAsync(`UPDATE  temprory_hold_seats SET CART_MASTER_INFO =? ,CART_DETAILS_INFO = ? WHERE TEMP_UNIQUE_ID = ? AND SESSION_ID =?`, [JSON.stringify(CART_MASTER_INFO), JSON.stringify(CART_DETAILS_INFO), finalTempId, SESSION_ID], supportKey);

                        return res.status(200).json({
                            code: finalResult.CODE,
                            message: finalResult.MESSAGE,
                            BOOKING_FEE: finalResult.BOOKING_FEE,
                            finalAmount: finalResult.FINAL_AMOUNT,
                            totalTickets: finalResult.TOTAL_TICKETS,
                            totalPrice: finalResult.TOTAL_PRICE,
                            totalBookingFee: finalResult.TOTAL_BOOKING_FEE,
                            SGST: isMaharashtra ? 9 : 0,
                            CGST: isMaharashtra ? 9 : 0,
                            IGST: isMaharashtra ? 0 : 18,
                            SGSTPrice: finalResult.SGST_PRICE,
                            CGSTPrice: finalResult.CGST_PRICE,
                            IGSTPrice: finalResult.IGST_PRICE,
                            totalTaxPrice: finalResult.TOTAL_TAX_PRICE,
                        });
                    }
                }
            } catch (error) {
                console.error("Error in getChartedSeatLayout API:", error);
                return res.send({ code: 400, message: "Internal server error" });
            }
        } else {
            if (PLAN_ID && USER_ID) {
                try {
                    const [seatLayoutDetails] = await mm.executeQueryDataAsync(`SELECT SUM(CASE WHEN S_IB = 'A' THEN 1 ELSE 0 END) AS AVAILABLE_SEATS,SUM(CASE WHEN S_IB = 'B' THEN 1 ELSE 0 END) AS BOOKED_SEATS,SUM(CASE WHEN S_IB = 'P' THEN 1 ELSE 0 END) AS PENDING_SEATS,COUNT(*) AS TOTAL_SEATS FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], "supportKey");
                    if (seatLayoutDetails) {
                        if ((seatLayoutDetails.AVAILABLE_SEATS - seatLayoutDetails.TOTAL_BOOKED) < NO_OF_SEATS) {
                            const layoutRows = await mm.executeQueryAsync(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey)
                            return res.status(200).json({
                                code: 300,
                                message: "Seat already reserved by another user.",
                                seatStatus: "locked_by_another_user",
                                data: layoutRows
                            });
                        } else {
                            await require('../Subscription/userSubscriptionsCharted').chartedUserSubscriptionUsage(req, res);
                        }
                    } else {
                        return res.status(400).json({
                            code: 400,
                            message: "Something went wrong. While processing the booking please try again later.",
                        });
                    }
                } catch (error) {
                    console.error('Error in processing new temporary hold:', error);
                    return res.status(500).json({
                        code: 500,
                        message: "Something went wrong while processing the booking."
                    });
                }
            } else {
                const seatIdsArray = SEAT_IDS.split(",").map((id) => id.trim()).filter(Boolean);
                const layoutRows = await mm.executeQueryAsync(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey);
                const validateSeats = layoutRows.filter(row => seatIdsArray.includes(row.id.toString()));
                if (!validateSeats || validateSeats.length !== seatIdsArray.length) {
                    return res.status(200).json({
                        code: 300,
                        message: "Some seats not found or invalid seat selection.",
                        data: layoutRows
                    });
                }
                const alreadyBookedSeats = validateSeats.filter(seat =>
                    (seat.S_U !== TEMP_UNIQUE_ID && seat.S_IB === 'P') || seat.S_IB === 'B'
                );
                if (alreadyBookedSeats.length > 0) {
                    return res.status(200).json({
                        code: 300,
                        message: "Some selected seats are already in process or booked.",
                        seatStatus: "locked_by_another_user",
                        data: layoutRows
                    });
                }

                const [spResult] = await mm.executeQueryDataAsync(`CALL sp_getpayablecharted(?, ?, ?, ?, ?, ?, ?, ?)`, [VENUE_STATE_ID, HOISTING_TYPE, EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_IDS, finalTempId, SESSION_ID, CLIENT_ID], req.headers["supportkey"]);
                const finalResult = spResult[0];
                if (!finalResult) {
                    return res.status(400).json({
                        code: 400,
                        message: "Something went wrong while prceeding the booking.",
                        data: layoutRows
                    });
                }
                if (finalResult.CODE == 300) {
                    try {
                        const rows = await mm.executeQueryAsync(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey)
                        return res.status(200).json({
                            code: finalResult.CODE,
                            message: finalResult.MESSAGE,
                            data: rows
                        });
                    } catch (error) {
                        console.error("Error getting layout data:", error);
                        return res.send({
                            code: 400,
                            message: "Something went wrong while prceeding the booking."
                        });
                    }
                } else {
                    let CART_DETAILS_INFO = validateSeats.map(seat => {
                        const baseAmount = parseFloat(seat.S_SP || 0);
                        let bookingFee = 0;
                        if (seat.BT === 'R') {
                            bookingFee = parseFloat(seat.BF || 0);
                        } else if (seat.BT === 'P') {
                            bookingFee = (baseAmount * parseFloat(seat.BF || 0)) / 100;
                        }
                        const bookingFeeTax = bookingFee * 0.18;
                        const totalAmount = baseAmount + bookingFee + bookingFeeTax;
                        return {
                            TOTAL_AMOUNT: parseFloat(totalAmount.toFixed(2)),
                            SECTION_NAME: seat.SN,
                            NO_OF_SEATS: 1,
                            BASE_AMOUNT: parseFloat(baseAmount.toFixed(2)),
                            BOOKING_FEE: parseFloat(bookingFee.toFixed(2)),
                            BOOKING_FEE_TAX: parseFloat(bookingFeeTax.toFixed(2)),
                            SEAT_NUMBER: seat.id,
                            BOOKING_FEE_TYPE: seat.BT
                        };
                    });
                    let CART_MASTER_INFO = {
                        NO_OF_SEATS: NO_OF_SEATS,
                        CART_AMOUNT: parseFloat(finalResult.FINAL_AMOUNT || 0),
                        TOTAL_BASE_AMOUNT: parseFloat(finalResult.TOTAL_PRICE || 0),
                        TOTAL_BOOKING_FEE: parseFloat(finalResult.TOTAL_BOOKING_FEE || 0),
                        TOTAL_TAX: parseFloat(finalResult.TOTAL_TAX_PRICE || 0)
                    };

                    await mm.executeQueryAsync(`UPDATE  temprory_hold_seats SET CART_MASTER_INFO =? ,CART_DETAILS_INFO = ? WHERE TEMP_UNIQUE_ID = ? AND SESSION_ID =?`, [JSON.stringify(CART_MASTER_INFO), JSON.stringify(CART_DETAILS_INFO), finalTempId, SESSION_ID], supportKey);

                    return res.status(200).json({
                        code: finalResult.CODE,
                        message: finalResult.MESSAGE,
                        BOOKING_FEE: finalResult.BOOKING_FEE,
                        finalAmount: finalResult.FINAL_AMOUNT,
                        totalTickets: finalResult.TOTAL_TICKETS,
                        totalPrice: finalResult.TOTAL_PRICE,
                        totalBookingFee: finalResult.TOTAL_BOOKING_FEE,
                        SGST: isMaharashtra ? 9 : 0,
                        CGST: isMaharashtra ? 9 : 0,
                        IGST: isMaharashtra ? 0 : 18,
                        SGSTPrice: finalResult.SGST_PRICE,
                        CGSTPrice: finalResult.CGST_PRICE,
                        IGSTPrice: finalResult.IGST_PRICE,
                        totalTaxPrice: finalResult.TOTAL_TAX_PRICE,
                    });
                }
            }
        }
    } catch (error) {
        console.error("API Error:", error);
        return res.status(500).json({
            code: 300,
            message: "Something went wrong while processing the booking.",
            error: error.message
        });
    }
}

exports.seatRelease = async (req, res) => {
    const { TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, EVENT_TICKET_BOOKING_ID, SEAT_IDS, NO_OF_SEATS, SEAT_NUMBERS, TEMP_UNIQUE_ID, HOSTING_TYPE, IS_PLAN_USED, USER_ID, PLAN_ID, HOISTING_TYPE, RESERVATION_MODE } = req.body;
    const supportKey = req.headers['supportkey'];
    let connection;
    try {
        if (!VENUE_STATE_ID || !EVENT_DETAIL_ID || !EVENT_TICKET_BOOKING_ID || !TEMP_UNIQUE_ID) {
            return res.status(200).json({
                code: 400,
                message: "Some required parameters are missing.Please check and try again."
            });
        }
        connection = await mm.openConnectionN();
        // Check for temporary seat entry
        const [tempEntry] = await mm.executeDMLN(
            `SELECT * FROM temprory_hold_seats 
             WHERE TEMP_UNIQUE_ID = ? 
             AND (SEAT_NUMBERS = ? OR SEAT_NUMBERS = ?)
             AND EVENT_TICKET_BOOKING_ID = ?`,
            [TEMP_UNIQUE_ID, SEAT_NUMBERS, SEAT_IDS, EVENT_TICKET_BOOKING_ID],
            supportKey, connection
        );

        if (!tempEntry) {
            await mm.rollbackConnectionN(connection);
            return res.status(200).send({
                code: 300,
                message: "No temporary seat entry found. Cannot release."
            });
        }
        if (IS_PLAN_USED) {
            if (HOISTING_TYPE === 'C') {
                return retryTransaction(req, res, async (req, res) => {
                    const {
                        VENUE_STATE_ID, EVENT_DETAIL_ID, EVENT_TICKET_BOOKING_ID,
                        SEAT_IDS, TEMP_UNIQUE_ID, PLAN_ID, HOISTING_TYPE
                    } = req.body;

                    const supportKey = req.headers['supportkey'];
                    let SEAT_LAYOUT_JSON = [];

                    if (!VENUE_STATE_ID || !EVENT_DETAIL_ID || !EVENT_TICKET_BOOKING_ID || !TEMP_UNIQUE_ID) {
                        await mm.rollbackConnectionN(connection);
                        return res.status(200).json({
                            code: 400,
                            message: "TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, EVENT_TICKET_BOOKING_ID, TEMP_UNIQUE_ID are required."
                        });
                    }

                    if (!SEAT_IDS || typeof SEAT_IDS !== 'string') {
                        await mm.rollbackConnectionN(connection);
                        return res.status(200).json({
                            code: 400,
                            message: "SEAT_IDS is required and should be a comma separated string of seat ids."
                        });
                    }

                    const seatIdsArray = SEAT_IDS.split(',').map(id => id.trim()).filter(Boolean);

                    try {
                        await mm.executeDMLN(`SET SESSION innodb_lock_wait_timeout = 15`, [], supportKey, connection);

                        if (HOISTING_TYPE !== 'C') {
                            await mm.rollbackConnectionN(connection);
                            return res.status(200).send({ code: 300, message: "Wrong hosting type" });
                        }

                        // Lock the seat rows to release FOR UPDATE
                        const seatsQuery = ` SELECT * FROM charted_seat_layout  WHERE EVENT_TICKET_BOOKING_ID = ? AND id IN (${seatIdsArray.map(() => '?').join(',')}) FOR UPDATE`;
                        const seatsParams = [EVENT_TICKET_BOOKING_ID, ...seatIdsArray];
                        const seats = await mm.executeDMLN(seatsQuery, seatsParams, supportKey, connection);

                        if (!seats || seats.length !== seatIdsArray.length) {
                            await mm.rollbackConnectionN(connection);
                            return res.status(200).send({ code: 300, message: "Some seats not found or invalid seat IDs." });
                        }

                        // Check if seat is held/processing by this TEMP_UNIQUE_ID or already booked
                        let requestedReservedCount = 0
                        for (const seat of seats) {
                            if (seat.S_IB === 'B') {
                                // Booked seat cannot be released
                                await mm.rollbackConnectionN(connection);
                                return res.status(200).send({
                                    code: 300,
                                    message: `Seat ID ${seat.id} is already booked, cannot release.`,
                                });
                            }
                            if (seat.S_PR == 1) {
                                requestedReservedCount++;
                            }
                            // Only allow release if seat held by this TEMP_UNIQUE_ID or IB='P'
                            if (seat.S_IB !== 'P' || seat.S_U !== TEMP_UNIQUE_ID) {
                                // Seat either not held or held by another user, skip release for safety
                                await mm.rollbackConnectionN(connection);
                                return res.status(200).send({
                                    code: 300,
                                    message: `Seat ID ${seat.id} is not held by this user or already available.`,
                                });
                            }
                        }
                        if (requestedReservedCount > 0) {
                            await scheduledEventSubscriptionPlan.updateOne(
                                {
                                    SUBSCRIPTION_PLAN_ID: PLAN_ID,
                                    EVENT_SCHEDULE_DETAILS_ID: EVENT_DETAIL_ID
                                },
                                { $inc: { USED_QUOTA: -requestedReservedCount } }
                            );
                        }
                        // Delete temporary hold records for these seats and this user
                        await mm.executeDMLN(`DELETE FROM temprory_hold_seats WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`, [TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID], supportKey, connection);

                        // Update seats in charted_seat_layout to mark as available (IB='A'), clear user assignment (U=null)
                        const updateSeatsQuery = ` UPDATE charted_seat_layout SET S_IB = 'A', S_U = NULL WHERE id IN (${seatIdsArray.map(() => '?').join(',')})`;
                        await mm.executeDMLN(updateSeatsQuery, seatIdsArray, supportKey, connection);
                        try {
                            const rows = await mm.executeDMLN(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey, connection)
                            SEAT_LAYOUT_JSON = rows.length > 0 ? rows : null;
                        } catch (error) {
                            mm.rollbackConnectionN(connection);
                            console.error("Error in getChartedSeatLayout API:", error);
                            return res.send({ code: 400, message: "Internal server error" });
                        }
                        await mm.commitConnectionN(connection);
                        return res.status(200).send({
                            code: 200,
                            message: "Seats released successfully.",
                            releasedSeats: seatIdsArray,
                            data: SEAT_LAYOUT_JSON
                        });

                    } catch (error) {
                        if (connection) await mm.rollbackConnectionN(connection);

                        if (error.code === 'ER_LOCK_WAIT_TIMEOUT') {
                            throw error; // Let retryTransaction handle retries
                        }

                        console.error("[seatRelease] Unexpected error:", error);
                        return res.status(500).json({
                            code: 500,
                            message: "Something went wrong while releasing seats.",
                            error: error.message
                        });
                    }
                }).catch(error => {
                    if (error.code === 'ER_LOCK_WAIT_TIMEOUT') {
                        return res.status(200).json({
                            code: 300,
                            message: "Something went wrong while releasing seats. Please try again.",
                            conflict: true
                        });
                    }
                    console.error('Final error after retries:', error);
                    return res.status(200).json({
                        code: 300,
                        message: "Something went wrong while releasing seats. Please try again.",
                        error: error.message
                    });
                });
            } else if (HOSTING_TYPE === 'U' && RESERVATION_MODE) {
                try {
                    if (!Array.isArray(TICKETS) || TICKETS.length === 0 || !VENUE_STATE_ID || !EVENT_DETAIL_ID || !EVENT_TICKET_BOOKING_ID || !TEMP_UNIQUE_ID || !SEAT_NUMBERS) {
                        mm.rollbackConnectionN(connection);
                        return res.status(200).json({
                            code: 400,
                            message: "TICKETS, VENUE_STATE_ID, and EVENT_DETAIL_ID and EVENT_TICKET_BOOKING_ID are required."
                        });
                    }
                    // Fetch user plan transactions
                    const userSubscriptions = await mm.executeDMLN(
                        `SELECT * FROM plan_transactions
                     WHERE MEMBER_ID = ? AND PLAN_ID = ? AND STATUS = 'P'
                     AND EVENT_TICKETBOOKING_ID = ? AND HOSTING_TYPE = ? AND RESERVER_MODE = ?`,
                        [USER_ID, PLAN_ID, EVENT_TICKET_BOOKING_ID, HOISTING_TYPE, RESERVATION_MODE],
                        supportKey, connection
                    );

                    // Get updated seat layout details for response
                    const newSeatLayout = await mm.executeDMLN(
                        `SELECT * FROM event_uncharted_seatlayout_details 
                     WHERE EVENT_TICKET_BOOKING_ID = ?`,
                        [EVENT_TICKET_BOOKING_ID],
                        supportKey, connection
                    );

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
                            await mm.rollbackConnectionN(connection);
                            return res.status(200).json({
                                code: 200,
                                data: JSON.stringify(newSeatLayout),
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

                    if (RESERVATION_MODE == "S") {
                        try {
                            if (HOISTING_TYPE === 'U') {
                                try {
                                    const seatLayoutDetails = await mm.executeDMLN(
                                        `SELECT * FROM event_uncharted_seatlayout_details 
                                 WHERE EVENT_TICKET_BOOKING_ID = ?`,
                                        [EVENT_TICKET_BOOKING_ID],
                                        supportKey, connection
                                    );

                                    for (const sectionName in sectionCounts) {
                                        const section = seatLayoutDetails.find(s => s.SEAT_TYPE_NAME === sectionName);
                                        if (section) {
                                            const counts = sectionCounts[sectionName];
                                            await mm.executeDMLN(
                                                `UPDATE event_uncharted_seatlayout_details SET 
                                         PLAN_BOOKED = PLAN_BOOKED - ?,
                                         REGULAR_BOOKED = REGULAR_BOOKED - ?,
                                         TOTAL_BOOKED = TOTAL_BOOKED - ?
                                         WHERE ID = ?`,
                                                [
                                                    counts.reserved,
                                                    counts.regular,
                                                    (counts.regular + counts.reserved),
                                                    section.ID
                                                ],
                                                supportKey, connection
                                            );
                                        }
                                    }

                                    const totalReservedTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.reserved, 0);
                                    await scheduledEventSubscriptionPlan.updateOne(
                                        {
                                            SUBSCRIPTION_PLAN_ID: PLAN_ID,
                                            EVENT_SCHEDULE_DETAILS_ID: EVENT_DETAIL_ID
                                        },
                                        {
                                            $inc: { USED_QUOTA: -totalReservedTickets }
                                        }
                                    );
                                } catch (updateError) {
                                    await mm.rollbackConnectionN(connection);
                                    console.error("[seatRelease] Error updating seat layout for HOISTING_TYPE U:", updateError);
                                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(updateError)}`, applicationkey);
                                    return res.status(500).json({ code: 500, message: "Failed to update seat layout." });
                                }
                            }
                        } catch (error) {
                            await mm.rollbackConnectionN(connection);
                            console.error("[seatRelease] Error updating seat layout for S mode:", error);
                            logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                            return res.status(500).json({ code: 500, message: "Failed to update seat layout for V mode." });
                        }
                    } else if (RESERVATION_MODE == "V") {
                        try {
                            if (HOISTING_TYPE === 'U') {
                                const seatLayoutDetails = await mm.executeDMLN(
                                    `SELECT * FROM event_uncharted_seatlayout_details 
                                 WHERE EVENT_TICKET_BOOKING_ID = ?`,
                                    [EVENT_TICKET_BOOKING_ID],
                                    supportKey, connection
                                );

                                for (const sectionName in sectionCounts) {
                                    const section = seatLayoutDetails.find(s => s.SEAT_TYPE_NAME === sectionName);
                                    if (section) {
                                        const counts = sectionCounts[sectionName];
                                        await mm.executeDMLN(
                                            `UPDATE event_uncharted_seatlayout_details SET 
                                         REGULAR_BOOKED = REGULAR_BOOKED - ?,
                                         TOTAL_BOOKED = TOTAL_BOOKED - ?,
                                         PLAN_BOOKED = PLAN_BOOKED - ?
                                         WHERE ID = ?`,
                                            [
                                                (counts.regular),
                                                (counts.regular),
                                                counts.reserved,
                                                section.ID
                                            ],
                                            supportKey, connection
                                        );
                                    }
                                }

                                const totalRegularTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.regular, 0);
                                const totalReservedTickets = Object.values(sectionCounts).reduce((sum, c) => sum + c.reserved, 0);
                                const totalTickets = totalRegularTickets + totalReservedTickets;

                                await mm.executeDMLN(
                                    `UPDATE event_ticket_booking SET 
                                 VENUE_RESERVED_SEATS = VENUE_RESERVED_SEATS + ?
                                 WHERE ID = ?`,
                                    [
                                        totalReservedTickets,
                                        EVENT_TICKET_BOOKING_ID
                                    ],
                                    supportKey, connection
                                );

                                await scheduledEventSubscriptionPlan.updateOne(
                                    {
                                        SUBSCRIPTION_PLAN_ID: PLAN_ID,
                                        EVENT_SCHEDULE_DETAILS_ID: EVENT_DETAIL_ID
                                    },
                                    {
                                        $inc: { USED_QUOTA: -totalReservedTickets }
                                    }
                                );
                            }
                        } catch (error) {
                            await mm.rollbackConnectionN(connection);
                            console.error("[seatRelease] Error updating seat layout for V mode:", error);
                            logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                            return res.status(500).json({ code: 500, message: "Failed to update seat layout for V mode." });
                        }
                    }

                    // Set plan transactions to removed
                    await mm.executeDMLN(
                        `UPDATE plan_transactions SET REMOVED_DATETIME = "${mm.getSystemDate()}", STATUS = "R" 
                     WHERE MEMBER_ID = ? AND PLAN_ID = ? AND EVENT_TICKETBOOKING_ID = ? AND HOSTING_TYPE = ? AND RESERVER_MODE = ?`,
                        [USER_ID, PLAN_ID, EVENT_TICKET_BOOKING_ID, HOISTING_TYPE, RESERVATION_MODE],
                        supportKey, connection
                    );

                    // Delete temporary seat entry
                    await mm.executeDMLN(
                        `DELETE FROM temprory_hold_seats WHERE ID = ?`,
                        [tempEntry.ID],
                        supportKey, connection
                    );

                    // Get updated seat layout details for response
                    const seatLayoutDetails = await mm.executeDMLN(
                        `SELECT * FROM event_uncharted_seatlayout_details 
                     WHERE EVENT_TICKET_BOOKING_ID = ?`,
                        [EVENT_TICKET_BOOKING_ID],
                        supportKey, connection
                    );

                    await mm.commitConnectionN(connection);
                    return res.status(200).send({
                        code: 200,
                        data: JSON.stringify(seatLayoutDetails),
                        message: "Released and updated seat layout successfully."
                    });
                } catch (error) {
                    if (connection) await mm.rollbackConnectionN(connection);
                    console.error("[seatRelease] Error during release with plan used:", error);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                    return res.status(500).json({ code: 500, message: "Something went wrong." });
                }
            }
        } else {
            if (HOISTING_TYPE === 'C') {
                return retryTransaction(req, res, async (req, res) => {
                    const {
                        TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, EVENT_TICKET_BOOKING_ID,
                        SEAT_IDS, TEMP_UNIQUE_ID, HOISTING_TYPE
                    } = req.body;

                    const supportKey = req.headers['supportkey'];
                    let SEAT_LAYOUT_JSON = [];

                    if (!VENUE_STATE_ID || !EVENT_DETAIL_ID || !EVENT_TICKET_BOOKING_ID || !TEMP_UNIQUE_ID) {
                        await mm.rollbackConnectionN(connection);
                        return res.status(200).json({
                            code: 400,
                            message: "TICKETS, VENUE_STATE_ID, EVENT_DETAIL_ID, EVENT_TICKET_BOOKING_ID, TEMP_UNIQUE_ID are required."
                        });
                    }

                    if (!SEAT_IDS || typeof SEAT_IDS !== 'string') {
                        await mm.rollbackConnectionN(connection);
                        return res.status(200).json({
                            code: 400,
                            message: "SEAT_IDS is required and should be a comma separated string of seat ids."
                        });
                    }

                    const seatIdsArray = SEAT_IDS.split(',').map(id => id.trim()).filter(Boolean);

                    try {
                        await mm.executeDMLN(`SET SESSION innodb_lock_wait_timeout = 15`, [], supportKey, connection);

                        if (HOISTING_TYPE !== 'C') {
                            await mm.rollbackConnectionN(connection);
                            return res.status(200).send({ code: 300, message: "Wrong hosting type" });
                        }

                        // Lock the seat rows to release FOR UPDATE
                        const seatsQuery = ` SELECT * FROM charted_seat_layout  WHERE EVENT_TICKET_BOOKING_ID = ? AND id IN (${seatIdsArray.map(() => '?').join(',')}) FOR UPDATE`;
                        const seatsParams = [EVENT_TICKET_BOOKING_ID, ...seatIdsArray];
                        const seats = await mm.executeDMLN(seatsQuery, seatsParams, supportKey, connection);

                        if (!seats || seats.length !== seatIdsArray.length) {
                            await mm.rollbackConnectionN(connection);
                            return res.status(200).send({ code: 300, message: "Some seats not found or invalid seat IDs." });
                        }

                        // Check if seat is held/processing by this TEMP_UNIQUE_ID or already booked
                        for (const seat of seats) {
                            if (seat.S_IB === 'B') {
                                // Booked seat cannot be released
                                await mm.rollbackConnectionN(connection);
                                return res.status(200).send({
                                    code: 300,
                                    message: `Seat ID ${seat.id} is already booked, cannot release.`,
                                });
                            }
                            // Only allow release if seat held by this TEMP_UNIQUE_ID or IB='P'
                            if (seat.S_IB !== 'P' || seat.S_U !== TEMP_UNIQUE_ID) {
                                // Seat either not held or held by another user, skip release for safety
                                await mm.rollbackConnectionN(connection);
                                return res.status(200).send({
                                    code: 300,
                                    message: `Seat ID ${seat.id} is not held by this user or already available.`,
                                });
                            }
                        }

                        // Delete temporary hold records for these seats and this user
                        await mm.executeDMLN(`DELETE FROM temprory_hold_seats WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`, [TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID], supportKey, connection);

                        // Update seats in charted_seat_layout to mark as available (IB='A'), clear user assignment (U=null)
                        const updateSeatsQuery = ` UPDATE charted_seat_layout SET S_IB = 'A', S_U = NULL WHERE id IN (${seatIdsArray.map(() => '?').join(',')})`;
                        await mm.executeDMLN(updateSeatsQuery, seatIdsArray, supportKey, connection);
                        try {
                            const rows = await mm.executeDMLN(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey, connection)
                            SEAT_LAYOUT_JSON = rows.length > 0 ? rows : null;
                        } catch (error) {
                            mm.rollbackConnectionN(connection);
                            console.error("Error in getChartedSeatLayout API:", error);
                            return res.send({ code: 400, message: "Internal server error" });
                        }
                        await mm.commitConnectionN(connection);
                        return res.status(200).send({
                            code: 200,
                            message: "Seats released successfully.",
                            releasedSeats: seatIdsArray,
                            data: SEAT_LAYOUT_JSON
                        });

                    } catch (error) {
                        if (connection) await mm.rollbackConnectionN(connection);

                        if (error.code === 'ER_LOCK_WAIT_TIMEOUT') {
                            throw error; // Let retryTransaction handle retries
                        }

                        console.error("[seatRelease] Unexpected error:", error);
                        return res.status(500).json({
                            code: 500,
                            message: "Something went wrong while releasing seats.",
                            error: error.message
                        });
                    }
                }).catch(error => {
                    if (error.code === 'ER_LOCK_WAIT_TIMEOUT') {
                        return res.status(200).json({
                            code: 300,
                            message: "Something went wrong while releasing seats. Please try again.",
                            conflict: true
                        });
                    }
                    console.error('Final error after retries:', error);
                    return res.status(200).json({
                        code: 300,
                        message: "Something went wrong while releasing seats. Please try again.",
                        error: error.message
                    });
                });
            } else if (HOSTING_TYPE === 'U' && RESERVATION_MODE) {
                try {
                    if (!Array.isArray(TICKETS) || TICKETS.length === 0 || !VENUE_STATE_ID || !EVENT_DETAIL_ID || !EVENT_TICKET_BOOKING_ID || !TEMP_UNIQUE_ID || !SEAT_NUMBERS) {
                        mm.rollbackConnectionN(connection);
                        return res.status(200).json({
                            code: 400,
                            message: "TICKETS, VENUE_STATE_ID, and EVENT_DETAIL_ID and EVENT_TICKET_BOOKING_ID are required."
                        });
                    }
                    const seatArray = typeof tempEntry.SEAT_NUMBERS === 'string'
                        ? JSON.parse(tempEntry.SEAT_NUMBERS)
                        : tempEntry.SEAT_NUMBERS;

                    let totalReleased = 0;
                    for (const update of seatArray) {
                        const [section] = await mm.executeDMLN(
                            `SELECT * FROM event_uncharted_seatlayout_details 
                             WHERE EVENT_TICKET_BOOKING_ID = ? 
                             AND (SEAT_TYPE = ? OR LOWER(SEAT_TYPE_NAME) = LOWER(?))`,
                            [EVENT_TICKET_BOOKING_ID, update.TYPE, update.TYPE],
                            supportKey, connection
                        );
                        if (section) {
                            await mm.executeDMLN(
                                `UPDATE event_uncharted_seatlayout_details SET 
                                 TOTAL_BOOKED = TOTAL_BOOKED - ?,
                                 REGULAR_BOOKED = REGULAR_BOOKED - ?
                                 WHERE ID = ?`,
                                [update.QUANTITY, update.QUANTITY, section.ID],
                                supportKey, connection
                            );
                            totalReleased += update.QUANTITY;
                        }
                    }

                    await mm.executeDMLN(
                        `DELETE FROM temprory_hold_seats WHERE ID = ?`,
                        [tempEntry.ID],
                        supportKey, connection
                    );

                    // Get updated seat layout details for response
                    const seatLayoutDetails = await mm.executeDMLN(
                        `SELECT * FROM event_uncharted_seatlayout_details 
                         WHERE EVENT_TICKET_BOOKING_ID = ?`,
                        [EVENT_TICKET_BOOKING_ID],
                        supportKey, connection
                    );

                    await mm.commitConnectionN(connection);
                    return res.status(200).send({
                        code: 200,
                        data: JSON.stringify(seatLayoutDetails),
                        message: "Released and updated seat layout successfully."
                    });
                } catch (error) {
                    await mm.rollbackConnectionN(connection);
                    console.error("[seatRelease] Error during uncharted seat release:", error);
                    return res.status(500).json({
                        code: 500,
                        message: "Something went wrong while releasing uncharted seats."
                    });
                }
            } else {
                await mm.rollbackConnectionN(connection);
                return res.status(400).send({ code: 400, message: "Wrong HOSTING_TYPE or RESERVATION_MODE" });
            }
        }
    } catch (error) {
        if (connection) await mm.rollbackConnectionN(connection);
        console.error("[seatRelease] Unexpected error:", error);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong while releasing seats."
        });
    }
};

exports.addTicketBookingDetails = async (req, res) => {

    const supportKey = req.headers['supportkey'];
    const connection = await mm.openConnectionAwait();
    const systemDate = mm.getSystemDate();

    try {
        let { bookings, HOSTING_TYPE, TRANSACTION_ID, USER_EMAIL, USER_ID, USER_NAME = "Customer", VENUE_ID, EVENT_ID, EVENT_SHORT_CODE, EVENT_NAME, VENUE_NAME, SHOW_DATE, SHOW_TIME, AGE_GROUP, TERMS_CONDITIONS, CGST, SGST, IGST, PAYMENT_METHOD, PAYMENT_PLATFORM, RAZ_SIGNATURE, RAZ_ORDER_ID, ADDITIONAL_MOBILE_NO, ADDITIONAL_USER_NAME, ADDITIONAL_EMAIL_ID, USER_MOBILE, BOOKING_FEE, BOOKING_FEE_TYPE, totalPrice, finalAmount, totalTaxPrice, IGSTPrice, SGSTPrice, CGSTPrice, discountPrice, USER_TYPE, TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID, SEAT_NUMBERS, BOOKING_DATE_START, BOOKING_DATE_END, CHECK_DATE_START, EARLY_ACCESS_DATE, reservedCountByType, seatIds, VENUE_CITY_NAME, TOTAL_BOOKING_FEE, IS_COUPON_USED, COUPON_DETAILS, discountedTickets, TICKET_TYPE, RESERVE_TICKET_NOS, IS_MEMBER, IS_PLAN_USED, PLAN_ID, TOTAL_DISCOUNT_RECIVED, DISCOUNT_TYPE, DISCOUNT_VALUE, NAME: PLAN_NAME, EVENT_IMAGE, EVENT_SCHEDULE_ID, EXTRA_INFORMATION_DATA, SESSION_ID, SEAT_IDS
        } = req.body

        var RESERVER_SEAT_BOOKINGS = 0;
        //const SEAT_IDS = seatIds.toString();
        const seatIdsArray = SEAT_IDS.split(",").map(seat => seat.trim());

        CGST = CGST / 100;
        SGST = SGST / 100;
        IGST = IGST / 100;

        if (!Array.isArray(bookings) || bookings.length === 0) {
            await mm.rollbackConnectionAwait(connection);
            return res.status(400).json({
                code: 400,
                message: "Input must be a non-empty array."
            });
        }

        if (!EVENT_SCHEDULE_ID) {
            await mm.rollbackConnectionAwait(connection);
            return res.status(400).json({
                code: 400,
                message: "EVENT_SCHEDULE_ID is required."
            });
        }

        const eventBooking = await mm.executeQueryDataAsync(`SELECT * FROM event_ticket_booking WHERE ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey);

        if (!eventBooking || eventBooking.length === 0) {
            await mm.rollbackConnectionAwait(connection);
            return res.status(404).json({
                code: 404,
                message: "Event ticket booking not found."
            });
        }

        if (HOSTING_TYPE == 'U') {

            const STATUS = 'B';
            const code = generateBookingCode();

            let baseAmount = 0;
            const preparedBookings = await Promise.all(bookings.map(async (entry) => {
                const base = parseFloat(entry.AMOUNT?.toString().replace(/[^0-9.-]+/g, '') || '0');
                baseAmount += base;

                const ticketCount = entry.NO_OF_TICKETS || entry.SEAT_NUMBERS?.length || 0;
                let fee = 0;
                if (entry.BOOKING_FEE_TYPE === 'R') {
                    fee = entry.BOOKING_FEE * ticketCount;
                } else if (entry.BOOKING_FEE_TYPE === 'P') {
                    fee = base * entry.BOOKING_FEE / 100;
                }

                const taxOnFee = fee * (IGST > 0 ? IGST : SGST + CGST);
                const totalAmt = base + fee + taxOnFee;

                return {
                    ...entry,
                    BOOKING_DATETIME: systemDate,
                    BOOKING_CODE: code,
                    CREATED_MODIFIED_DATETIME: systemDate,
                    AMOUNT: totalAmt,
                    PLAN_SEATS: reservedCountByType?.find(r => r.TYPE === entry.TYPE)?.RESERVED_COUNT || 0
                };
            }));

            const bookingValues = preparedBookings.map(booking => ([
                EVENT_TICKET_BOOKING_ID,
                USER_ID,
                USER_TYPE,
                Array.isArray(booking.SEAT_NUMBERS) ? booking.SEAT_NUMBERS.join(',') : booking.SEAT_NUMBERS,
                booking.AMOUNT,
                booking.SECTION_NAME,
                EVENT_ID,
                systemDate,
                code,
                booking.NO_OF_TICKETS
            ]));

            const seatNumbers = preparedBookings.flatMap(b => b.SEAT_NUMBERS || []);
            const sectionNames = [...new Set(preparedBookings.map(b => b.SECTION_NAME || ""))].join(', ');
            const numSeats = preparedBookings.reduce((total, b) => total + (b.NO_OF_TICKETS || b.SEAT_NUMBERS?.length || 0), 0);

            const bookingMasterDoc = {
                TRANSACTION_ID,
                USER_ID,
                EVENT_ID,
                VENUE_ID,
                SHOW_DATE,
                SHOW_TIME,
                TOTAL_AMOUNT: finalAmount,
                AMOUNT: totalPrice,
                TAX_AMOUNT: totalTaxPrice,
                SEAT_NUMBERS: seatNumbers.join(','),
                NUMBERS_OF_SEATS: numSeats,
                SECTION_NAMES: sectionNames,
                BOOKING_DATETIME: systemDate,
                BOOKING_CODE: code,
                CREATED_MODIFIED_DATETIME: systemDate,
                PAYMENT_STATUS: "Success",
                CGST, SGST, IGST,
                PAYMENT_METHOD,
                PAYMENT_PLATFORM,
                RAZ_SIGNATURE,
                RAZ_ORDER_ID,
                IGSTPrice,
                SGSTPrice,
                CGSTPrice,
                BOOKING_FEE_TYPE,
                BOOKING_FEE,
                USER_TYPE,
                TICKET_TYPE,
                RESERVE_TICKET_NOS,
                BOOKING_DATE_START,
                BOOKING_DATE_END,
                CHECK_DATE_START,
                EARLY_ACCESS_DATE,
                TOTAL_BOOKING_FEE,
                EVENT_SCHEDULE_DETAILS_ID: EVENT_SCHEDULE_ID,
                ADDITIONAL_USER_NAME,
                ADDITIONAL_MOBILE_NO,
                ADDITIONAL_EMAIL_ID,
                DISCOUNT_TYPE,
                DISCOUNT_AMOUNT: TOTAL_DISCOUNT_RECIVED,
                DISCOUNT_VALUE,
                PLAN_ID,
                PLAN_NAME,
                DISCOUNT_TICKETS: discountedTickets,
                EVENT_NAME,
                EVENT_TICKET_BOOKING_ID,
                BOOKING_DATA: JSON.stringify(bookings.map(b => ({ SECTION_NAME: b.SECTION_NAME, NO_OF_TICKETS: b.NO_OF_TICKETS }))),
                EXTRA_INFORMATION_DATA,
                VENUE_NAME
            };

            const bookingInsert = await mm.executeDMLPromise(`INSERT INTO user_ticket_booking SET ?`, [bookingMasterDoc], supportKey, connection);
            const BOOKING_ID = bookingInsert.insertId;

            await mm.executeDMLPromise(`UPDATE booking_cart_master SET BOOKING_STATUS = ?, CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ? WHERE RAZ_ORDER_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`, [STATUS, systemDate, TRANSACTION_ID, RAZ_ORDER_ID, EVENT_TICKET_BOOKING_ID], supportKey, connection);
			
			const insertQuery = `INSERT INTO event_ticket_booking_details (TICKET_BOOKING_EVENT_ID, USER_ID, USER_TYPE, SEAT_NUMBERS, AMOUNT, SECTION_NAME, EVENT_ID, BOOKING_DATETIME, BOOKING_CODE, NO_OF_TICKETS) VALUES ?`;

            await mm.executeDMLPromise(insertQuery, [bookingValues], supportKey, connection);

            if (IS_PLAN_USED) {
                await addPlanBenfits(RESERVE_TICKET_NOS, TOTAL_DISCOUNT_RECIVED, USER_ID, PLAN_ID, EVENT_NAME, EVENT_SCHEDULE_ID, EVENT_ID, SHOW_DATE, SHOW_TIME, VENUE_NAME, VENUE_CITY_NAME, EVENT_TICKET_BOOKING_ID, HOSTING_TYPE, VENUE_ID, discountedTickets, EVENT_IMAGE, connection, supportKey);
            }

            if (IS_COUPON_USED) {
                await addCouponDetails(COUPON_DETAILS, BOOKING_ID, connection, supportKey);
            }

            await generateTicketPDF(
                EVENT_NAME, VENUE_NAME, `${SHOW_DATE} ${SHOW_TIME}`, SHOW_DATE, SHOW_TIME,
                generateSectionTicketSummary(bookings), finalAmount, code, systemDate, BOOKING_ID,
                totalPrice, totalTaxPrice, USER_EMAIL, USER_NAME, USER_MOBILE, AGE_GROUP,
                TERMS_CONDITIONS, USER_ID, ADDITIONAL_MOBILE_NO, numSeats, IS_MEMBER,
                TRANSACTION_ID, EVENT_ID, ADDITIONAL_USER_NAME, ADDITIONAL_EMAIL_ID, connection, supportKey
            );

            await addMemberLogs(USER_ID, "event ticket booking", `Booked Event Ticket Successfully for Event ${EVENT_NAME}`, "Success", null, EVENT_ID, EVENT_SCHEDULE_ID, VENUE_ID, connection, supportKey);

            await mm.executeDMLPromise(`UPDATE temprory_hold_seats SET STATUS = ? WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ? AND HOSTING_TYPE = ? and SESSION_ID = ?`, [STATUS, TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID, HOSTING_TYPE, SESSION_ID], supportKey, connection);

            await mm.commitConnectionAwait(connection);

            return res.status(200).json({
                code: 200,
                message: "Booking confirmed. Single QR code generated successfully.",
                BOOKING_CODE: code
            });

        } else if (HOSTING_TYPE == 'C') {

            const STATUS = 'B';
            const code = generateBookingCode();

            let baseAmount = 0;
            const preparedBookings = await Promise.all(bookings.map(async (entry) => {
                const base = parseFloat(entry.AMOUNT?.toString().replace(/[^0-9.-]+/g, '') || '0');
                baseAmount += base;

                const ticketCount = entry.NO_OF_TICKETS || entry.SEAT_NUMBERS?.length || 0;
                let fee = 0;
                if (entry.BOOKING_FEE_TYPE === 'R') {
                    fee = entry.BOOKING_FEE * ticketCount;
                } else if (entry.BOOKING_FEE_TYPE === 'P') {
                    fee = base * entry.BOOKING_FEE / 100;
                }

                const taxOnFee = fee * (IGST > 0 ? IGST : SGST + CGST);
                const totalAmt = base + fee + taxOnFee;

                return {
                    ...entry,
                    BOOKING_DATETIME: systemDate,
                    BOOKING_CODE: code,
                    CREATED_MODIFIED_DATETIME: systemDate,
                    AMOUNT: totalAmt,
                    PLAN_SEATS: reservedCountByType?.find(r => r.TYPE === entry.TYPE)?.RESERVED_COUNT || 0
                };
            }));

            const bookingValues = preparedBookings.map(booking => ([
                EVENT_TICKET_BOOKING_ID,
                USER_ID,
                USER_TYPE,
                Array.isArray(booking.SEAT_NUMBERS) ? booking.SEAT_NUMBERS.join(',') : booking.SEAT_NUMBERS,
                booking.AMOUNT,
                booking.SECTION_NAME,
                EVENT_ID,
                systemDate,
                code,
                booking.NO_OF_TICKETS
            ]));

            const seatNumbers = preparedBookings.flatMap(b => b.SEAT_NUMBERS || []);
            const sectionNames = [...new Set(preparedBookings.map(b => b.SECTION_NAME || ""))].join(', ');
            const numSeats = preparedBookings.reduce((total, b) => total + (b.NO_OF_TICKETS || b.SEAT_NUMBERS?.length || 0), 0);

            const bookingMasterDoc = {
                TRANSACTION_ID, USER_ID, EVENT_ID, VENUE_ID, SHOW_DATE, SHOW_TIME, TOTAL_AMOUNT: finalAmount, AMOUNT: totalPrice, TAX_AMOUNT: totalTaxPrice, SEAT_NUMBERS: seatNumbers.join(','), NUMBERS_OF_SEATS: numSeats, SECTION_NAMES: sectionNames, BOOKING_DATETIME: systemDate, BOOKING_CODE: code, CREATED_MODIFIED_DATETIME: systemDate, PAYMENT_STATUS: "Success", CGST, SGST, IGST, PAYMENT_METHOD, PAYMENT_PLATFORM, RAZ_SIGNATURE, RAZ_ORDER_ID, IGSTPrice, SGSTPrice, CGSTPrice, BOOKING_FEE_TYPE, BOOKING_FEE, USER_TYPE, TICKET_TYPE, RESERVE_TICKET_NOS, BOOKING_DATE_START, BOOKING_DATE_END, CHECK_DATE_START, EARLY_ACCESS_DATE, TOTAL_BOOKING_FEE, EVENT_SCHEDULE_DETAILS_ID: EVENT_SCHEDULE_ID, ADDITIONAL_USER_NAME, ADDITIONAL_MOBILE_NO, ADDITIONAL_EMAIL_ID, DISCOUNT_TYPE, DISCOUNT_AMOUNT: TOTAL_DISCOUNT_RECIVED, DISCOUNT_VALUE, PLAN_ID, PLAN_NAME, DISCOUNT_TICKETS: discountedTickets, EVENT_NAME, EVENT_TICKET_BOOKING_ID, BOOKING_DATA: JSON.stringify(bookings.map(b => ({ SECTION_NAME: b.SECTION_NAME, NO_OF_TICKETS: b.NO_OF_TICKETS }))), EXTRA_INFORMATION_DATA, VENUE_NAME,SEAT_IDS
            };

            const bookingInsert = await mm.executeDMLPromise(`INSERT INTO user_ticket_booking SET ?`, [bookingMasterDoc], supportKey, connection);
            const BOOKING_ID = bookingInsert.insertId;

            await mm.executeDMLPromise(`UPDATE booking_cart_master SET BOOKING_STATUS = ?, CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ? WHERE RAZ_ORDER_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`, [STATUS, systemDate, TRANSACTION_ID, RAZ_ORDER_ID, EVENT_TICKET_BOOKING_ID], supportKey, connection);
			
			const insertQuery = `INSERT INTO event_ticket_booking_details (TICKET_BOOKING_EVENT_ID, USER_ID, USER_TYPE, SEAT_NUMBERS, AMOUNT, SECTION_NAME, EVENT_ID, BOOKING_DATETIME, BOOKING_CODE, NO_OF_TICKETS) VALUES ?`;

            await mm.executeDMLPromise(insertQuery, [bookingValues], supportKey, connection);

            if (IS_PLAN_USED) {
                await addPlanBenfits(RESERVE_TICKET_NOS, TOTAL_DISCOUNT_RECIVED, USER_ID, PLAN_ID, EVENT_NAME, EVENT_SCHEDULE_ID, EVENT_ID, SHOW_DATE, SHOW_TIME, VENUE_NAME, VENUE_CITY_NAME, EVENT_TICKET_BOOKING_ID, HOSTING_TYPE, VENUE_ID, discountedTickets, EVENT_IMAGE, connection, supportKey);
            }

            if (IS_COUPON_USED) {
                await addCouponDetails(COUPON_DETAILS, BOOKING_ID, connection, supportKey);
            }

            await generateTicketPDF(
                EVENT_NAME, VENUE_NAME, `${SHOW_DATE} ${SHOW_TIME}`, SHOW_DATE, SHOW_TIME,
                generateSectionTicketSummary(bookings), finalAmount, code, systemDate, BOOKING_ID,
                totalPrice, totalTaxPrice, USER_EMAIL, USER_NAME, USER_MOBILE, AGE_GROUP,
                TERMS_CONDITIONS, USER_ID, ADDITIONAL_MOBILE_NO, numSeats, IS_MEMBER,
                TRANSACTION_ID, EVENT_ID, ADDITIONAL_USER_NAME, ADDITIONAL_EMAIL_ID, connection, supportKey
            );

            for (const seatId of seatIdsArray) {
                await mm.executeDMLPromise(
                    `UPDATE charted_seat_layout 
                 SET S_IB = 'B', S_U = ?
                 WHERE id = ? AND EVENT_TICKET_BOOKING_ID = ?`,
                    [TEMP_UNIQUE_ID, seatId, bookings[0].TICKET_BOOKING_EVENT_ID],
                    supportKey,
                    connection
                );
            }
            await addMemberLogs(USER_ID, "event ticket booking", `Booked Event Ticket Successfully for Event ${EVENT_NAME}`, "Success", null, EVENT_ID, EVENT_SCHEDULE_ID, VENUE_ID, connection, supportKey);

            await mm.executeDMLPromise(`UPDATE temprory_hold_seats SET STATUS = ? WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ? AND HOSTING_TYPE = ? and SESSION_ID = ?`, [STATUS, TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID, HOSTING_TYPE, SESSION_ID], supportKey, connection);

            await mm.commitConnectionAwait(connection);

            return res.status(200).json({
                code: 200,
                message: "Booking confirmed. Single QR code generated successfully.",
                BOOKING_CODE: code
            });

        }

    } catch (error) {
        console.error("❌ Error in addTicketBookingDetails:", error);
        await mm.rollbackConnectionAwait(connection);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    } finally {
        if (connection && typeof connection.end === 'function') {
            connection.end(err => {
                if (err) console.error('Error ending connection:', err);
            });
        }
    }
};

exports.addTicketBookingDetailsAdmin = async (req, res) => {
    const connection = await mm.openConnectionAwait();
    try {
        var supportKey = req.headers['supportkey'];
        const bookings = req.body.bookings;
        const HOSTING_TYPE = req.body.HOSTING_TYPE;
        const TRANSACTION_ID = req.body.TRANSACTION_ID;
        const USER_EMAIL = req.body.USER_EMAIL;
        const USER_NAME = req.body.USER_NAME ? req.body.USER_NAME : "Customer";
        var VENUE_ID = req.body.VENUE_ID;
        var EVENT_ID = req.body.EVENT_ID;
        var VENUE_SHORT_CODE = req.body.VENUE_SHORT_CODE;
        var EVENT_SHORT_CODE = req.body.EVENT_SHORT_CODE;
        var EVENT_NAME = req.body.EVENT_NAME;
        var VENUE_NAME = req.body.VENUE_NAME;
        var SHOW_DATE = req.body.SHOW_DATE;
        var SHOW_TIME = req.body.SHOW_TIME;
        var AGE_GROUP = req.body.AGE_GROUP;
        var TERMS_CONDITIONS = req.body.TERMS_CONDITIONS;
        var PAYMENT_METHOD = req.body.PAYMENT_METHOD;
        var PAYMENT_PLATFORM = req.body.PAYMENT_PLATFORM;
        var RAZ_SIGNATURE = req.body.RAZ_SIGNATURE;
        var RAZ_ORDER_ID = req.body.RAZ_ORDER_ID;
        var ADDITIONAL_MOBILE_NO = req.body.ADDITIONAL_MOBILE_NO;
        var ADDITIONAL_USER_NAME = req.body.ADDITIONAL_USER_NAME;
        var ADDITIONAL_EMAIL_ID = req.body.ADDITIONAL_EMAIL_ID;
        var USER_MOBILE = req.body.USER_MOBILE;
        var USER_TYPE = req.body.USER_TYPE;
        var IS_COMPLIMENTARY = req.body.IS_COMPLIMENTARY;
        var TEMP_UNIQUE_ID = req.body.TEMP_UNIQUE_ID;
        var BOOKING_FEE = req.body.BOOKING_FEE;
        var BOOKING_FEE_TYPE = req.body.BOOKING_FEE_TYPE;
        const seatIds = req.body.seatIds;
        let BOOKING_DATE_START = req.body.BOOKING_DATE_START;
        let BOOKING_DATE_END = req.body.BOOKING_DATE_END;
        let CHECK_DATE_START = req.body.CHECK_DATE_START;
        let EARLY_ACCESS_DATE = req.body.EARLY_ACCESS_DATE;
        let ORGANISER_ID = req.body.ORGANISER_ID;

        const EVENT_SCHEDULE_DETAILS_ID = req.body.EVENT_SCHEDULE_ID;
        const systemDate = mm.getSystemDate();
        //const connection = await mm.openConnectionAwait();
        const eventBooking = await mm.executeDMLPromise(`SELECT * FROM event_ticket_booking WHERE ID = ?`, [bookings[0].TICKET_BOOKING_EVENT_ID], supportKey, connection);
        const formattedShowDate = moment(SHOW_DATE).format("YYYY-MM-DD");  //  Fix here
        let seatArray;


        if (!eventBooking) {
            mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 404,
                message: "Event ticket booking not found"
            });
        }

        if (!EVENT_SCHEDULE_DETAILS_ID) {
            mm.rollbackConnectionAwait(connection);
            return res.send({
                code: 400,
                message: "EVENT_SCHEDULE_ID is required."
            });
        }




        let checkQuery = `SELECT ID FROM ${member} WHERE MOBILE_NO = ? `;
        let USER_ID;

        const checkResults = await mm.executeDMLPromise(checkQuery, [USER_MOBILE], supportKey, connection);

        if (checkResults.length > 0) {
            USER_ID = checkResults[0].ID;
        } else {
            const insertResults = await mm.executeDMLPromise(`INSERT INTO ${member} (NAME,EMAIL_ID,MOBILE_NO ,STATUS,IS_MOBILE_VERIFIED,IS_EMAIL_VERIFIED,IS_REGISTERED,CLIENT_ID) VALUES (?,?,?,?,?,?,?,?)`, [USER_NAME, USER_EMAIL, USER_MOBILE, 1, 0, 0, 0, 1], supportKey, connection);
            USER_ID = insertResults.insertId;
        }
        if (HOSTING_TYPE == "U") {
            try {
                seatArray = bookings.map(b => ({
                    TYPE: b.SECTION_NAME,
                    QUANTITY: b.NO_OF_TICKETS
                }));
                let totalSeats = seatArray.reduce((sum, seat) => sum + seat.QUANTITY, 0);

                await mm.executeDMLPromise(`INSERT INTO temprory_hold_seats (EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_NUMBERS, TEMP_UNIQUE_ID, STATUS, HOSTING_TYPE, USER_ID, IS_PLAN_USED, CLIENT_ID) VALUES (?,?,?,?,?,?,?,?,?)`, [bookings[0].TICKET_BOOKING_EVENT_ID, totalSeats, JSON.stringify(seatArray), TEMP_UNIQUE_ID, 'P', HOSTING_TYPE, USER_ID, 0, 1], supportKey, connection);


                if (!Array.isArray(seatArray) || seatArray.length === 0) {
                    throw new Error("Empty or invalid seat array.");
                }

                for (const seat of seatArray) {
                    const sectionDetails = await mm.executeDMLPromise(
                        `SELECT * FROM event_uncharted_seatlayout_details WHERE (SEAT_TYPE = ? OR SEAT_TYPE_NAME = ?) AND EVENT_TICKET_BOOKING_ID = ?`,
                        [seat.TYPE, seat.TYPE, bookings[0].TICKET_BOOKING_EVENT_ID],
                        supportKey,
                        connection
                    );

                    const holdResult = await mm.executeDMLPromise(
                        `SELECT SEAT_NUMBERS FROM temprory_hold_seats 
             WHERE TEMP_UNIQUE_ID != ? AND EVENT_TICKET_BOOKING_ID = ? AND HOSTING_TYPE = ? AND STATUS = 'P'`,
                        [TEMP_UNIQUE_ID, bookings[0].TICKET_BOOKING_EVENT_ID, HOSTING_TYPE],
                        supportKey,
                        connection
                    );

                    let holdTotal = 0;
                    for (const rec of holdResult) {
                        if (rec.SEAT_NUMBERS) {
                            const heldSeats = JSON.parse(rec.SEAT_NUMBERS);
                            heldSeats.forEach(hs => {
                                if (hs.TYPE === seat.TYPE) {
                                    holdTotal += parseInt(hs.QUANTITY);
                                }
                            });
                        }
                    }

                    if (!sectionDetails.length) {
                        throw new Error(`Section ${seat.TYPE} not found in layout.`);
                    }

                    const section = sectionDetails[0];
                    const totalBooked = parseInt(section.REGULAR_BOOKED || 0) + holdTotal;
                    const totalAvailable = parseInt(section.REGULAR_SEATS || 0);

                    if (totalAvailable - totalBooked < parseInt(seat.QUANTITY)) {
                        await mm.rollbackConnectionAwait(connection);
                        return res.status(300).json({
                            code: 300,
                            message: `Insufficient seats available in section "${seat.TYPE}".`,
                            seatStatus: "locked_by_another_user"
                        });
                    }
                }
            } catch (err) {
                await mm.rollbackConnectionAwait(connection);
                return res.status(400).json({
                    code: 300,
                    message: "Invalid seat data or layout check failed.",
                    seatStatus: "invalid_seat_check"
                });
            }
            let baseAmount = 0;

            if (!Array.isArray(bookings) || bookings.length === 0) {
                await mm.rollbackConnectionAwait(connection);
                return res.send({
                    code: 400,
                    message: "Input must be a non-empty array."
                });
            }

            const code = generateBookingCode();

            const preparedBookings = bookings.map(entry => {
                const baseAmountForThisLineItem = typeof entry.AMOUNT === 'string'
                    ? parseFloat(entry.AMOUNT.replace(/[^0-9.-]+/g, ''))
                    : parseFloat(entry.AMOUNT);

                const lineTotalAmount = entry.AMOUNT * (entry.NO_OF_TICKETS || 0);
                baseAmount += lineTotalAmount;

                return {
                    ...entry,
                    USER_ID: USER_ID,
                    BOOKING_DATETIME: systemDate,
                    BOOKING_CODE: code,
                    CREATED_MODIFIED_DATETIME: systemDate,
                    AMOUNT: lineTotalAmount,
                };
            });


            const savedBookings = [];
            for (const booking of preparedBookings) {
                const insertResult = await mm.executeDMLPromise(
                    `INSERT INTO event_ticket_booking_details SET ?`,
                    [booking],
                    supportKey,
                    connection
                );
                savedBookings.push({
                    ...booking,
                    ID: insertResult.insertId
                });
            }

            const amount = baseAmount;
            const tax = 0;
            const totalAmount = baseAmount;

            const seatNumbers = savedBookings.flatMap(b => b.SEAT_NUMBERS || []);
            const bookingDatetime = systemDate;
            const numSeats = savedBookings.reduce((total, b) => total + (b.NO_OF_TICKETS ? parseInt(b.NO_OF_TICKETS) : (b.SEAT_NUMBERS?.length || 0)), 0);

            const bookingMasterDoc = {
                TRANSACTION_ID,
                USER_ID: USER_ID,
                EVENT_ID,
                VENUE_ID,
                SHOW_DATE: formattedShowDate,//SHOW_DATE_formattedDate,
                SHOW_TIME,
                TOTAL_AMOUNT: totalAmount,
                AMOUNT: amount,
                //  SEAT_NUMBERS: seatNumbers,
                NUMBERS_OF_SEATS: numSeats,
                //  SECTION_NAMES: [...new Set(savedBookings.map(b => b.SECTION_NAME || ""))],
                BOOKING_DATETIME: bookingDatetime,
                BOOKING_CODE: savedBookings[0].BOOKING_CODE,
                CREATED_MODIFIED_DATETIME: systemDate,
                PAYMENT_STATUS: "Success",
                USER_TYPE,
                PAYMENT_METHOD,
                PAYMENT_PLATFORM,
                IS_COMPLIMENTARY,
                BOOKING_DATE_START,
                BOOKING_DATE_END,
                CHECK_DATE_START,
                EARLY_ACCESS_DATE,
                ORGANISER_ID: ORGANISER_ID,
                EVENT_SCHEDULE_DETAILS_ID: EVENT_SCHEDULE_DETAILS_ID,
                BOOKING_DATA: JSON.stringify(
                    bookings.map(b => ({
                        SECTION_NAME: b.SECTION_NAME,
                        NO_OF_TICKETS: b.NO_OF_TICKETS
                    }))
                ),
                EVENT_NAME,
                SEAT_NUMBERS: JSON.stringify(seatNumbers || []),
                SECTION_NAMES: [...new Set(savedBookings.map(b => b.SECTION_NAME || ""))].join(', '), // or JSON.stringify(...)
                EVENT_TICKET_BOOKING_ID: bookings[0].TICKET_BOOKING_EVENT_ID,
				VENUE_NAME
            }

            const bookingInsert = await mm.executeDMLPromise(`INSERT INTO user_ticket_booking SET ?`, [bookingMasterDoc], supportKey, connection);
            const BOOKING_ID = bookingInsert.insertId;

            // Fetch seat layout for this booking
            let layout = await mm.executeDMLPromise(
                `SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?`,
                [bookings[0].TICKET_BOOKING_EVENT_ID],
                supportKey,
                connection
            );

            let totalBooked = 0;
            let totalRevenue = 0;

            for (const booking of savedBookings) {
                const sectionName = (booking.SECTION_NAME || "").trim();
                const section = layout.find(item =>
                    item.SEAT_TYPE_NAME?.trim().toLowerCase() === sectionName.toLowerCase()
                );

                if (!section) {
                    console.warn(`No matching section found for SECTION_NAME: "${sectionName}"`);
                    continue;
                }

                const bookedCount = parseInt(booking.NO_OF_TICKETS || 0);
                const amount = parseFloat(booking.AMOUNT || 0);

                section.REGULAR_BOOKED = (section.REGULAR_BOOKED || 0) + bookedCount;
                section.TOTAL_BOOKED = (section.TOTAL_BOOKED || 0) + bookedCount;


                totalBooked += bookedCount;
                totalRevenue += amount;

                //  Update modified section back into DB
                await mm.executeDMLPromise(
                    `UPDATE event_uncharted_seatlayout_details SET REGULAR_BOOKED = ?, TOTAL_BOOKED = ?, CREATED_MODIFIED_DATE = ? WHERE ID = ?`,
                    [section.REGULAR_BOOKED, section.TOTAL_BOOKED, systemDate, section.ID],
                    supportKey,
                    connection
                );
            }
            const formattedShowDateTimeForPDF = SHOW_DATE +" "+ SHOW_TIME ;

            const IS_MEMBER = null;
             const SEAT_SUMMARY = generateSectionTicketSummary(req.body.bookings);
            // const code1 = generateTicketPDF(EVENT_NAME, VENUE_NAME, formattedShowDateTimeForPDF, SHOW_DATE, SHOW_TIME, SEAT_SUMMARY, totalAmount.toFixed(2), savedBookings[0].BOOKING_CODE, systemDate, BOOKING_ID, amount, tax, USER_EMAIL, USER_NAME, USER_MOBILE, AGE_GROUP, TERMS_CONDITIONS, USER_ID, ADDITIONAL_MOBILE_NO, numSeats, IS_MEMBER, TRANSACTION_ID, EVENT_ID, ADDITIONAL_USER_NAME, ADDITIONAL_EMAIL_ID, connection, supportKey);

            // addMemberLogs(USER_ID, "event ticket booking", `Booked Event Ticket Successfully for Event ${EVENT_NAME} `, "Success", null, EVENT_ID, EVENT_SCHEDULE_DETAILS_ID, VENUE_ID, connection, supportKey);
            await mm.executeDMLPromise(`UPDATE temprory_hold_seats SET STATUS = ? WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ? AND HOSTING_TYPE = ?`, ['B', TEMP_UNIQUE_ID, bookings[0].TICKET_BOOKING_EVENT_ID, HOSTING_TYPE], supportKey, connection);
            // await mm.executeDMLN(`UPDATE event_ticket_booking SET BOOKED_SEATS = BOOKED_SEATS + ?, AVAILABLE_FOR_BOOKING = AVAILABLE_FOR_BOOKING - ? , TOTAL_BASE_PRICE = TOTAL_BASE_PRICE + ?  WHERE ID = ?`,
            //     [
            //         totalBooked,
            //         totalBooked,
            //         totalAmount,
            //         bookings[0].TICKET_BOOKING_EVENT_ID

            //     ],
            //     supportKey, connection
            // );
            mm.commitConnectionAwait(connection);
            res.status(200).json({
                code: 200,
                message: "Booking confirmed at admin counter. QR code generated successfully.",
                BOOKING_CODE: savedBookings[0].BOOKING_CODE,
                BOOKING_ID,
                SEAT_LAYOUT_JSON: layout
            });

        } else if (HOSTING_TYPE == "C") {
            const seatIdsArray = seatIds.split(",").map(seat => seat.trim());
            const noOfSeats = seatIdsArray.length;

            const conflictingSeats = await mm.executeDMLPromise(
                `SELECT * FROM temprory_hold_seats  WHERE EVENT_TICKET_BOOKING_ID = ?  AND STATUS IN ('P', 'PR', 'B')  AND SEAT_NUMBERS IN (${[...seatIdsArray]})`, [bookings[0].TICKET_BOOKING_EVENT_ID],//seatIdsArray[0]
                supportKey,
                connection
            );



            if (conflictingSeats.length > 0) {
                await mm.rollbackConnectionAwait(connection);
                return res.status(300).json({
                    code: 300,
                    message: "Some selected seats are already in process or booked."
                });
            }

            // Hold seats temporarily
            await mm.executeDMLPromise(
                `INSERT INTO temprory_hold_seats 
             (EVENT_TICKET_BOOKING_ID, STATUS, NO_OF_SEATS, SEAT_NUMBERS, TEMP_UNIQUE_ID, HOSTING_TYPE, USER_ID)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                    bookings[0].TICKET_BOOKING_EVENT_ID,
                    'P',
                    noOfSeats,
                    seatIds,
                    TEMP_UNIQUE_ID,
                    HOSTING_TYPE,
                    USER_ID
                ],
                supportKey,
                connection
            );

            // Process bookings
            let baseAmount = 0;
            const formattedDate = SHOW_DATE.replace(/-/g, '');
            const formattedTime = moment(SHOW_TIME, ["h:mm A"]).format("HH:mm");

            // Get booking count for unique code
            const userTicketBookingCount = await mm.executeDMLPromise(
                `SELECT COUNT(*) as count FROM user_ticket_booking 
             WHERE EVENT_ID = ? AND VENUE_ID = ? AND SHOW_DATE = ? AND SHOW_TIME = ?`,
                [EVENT_ID, VENUE_ID, SHOW_DATE, SHOW_TIME],
                supportKey,
                connection
            );

            const bookingCount = userTicketBookingCount[0].count + 1;
            // const bookingCode = `TK/${VENUE_SHORT_CODE}/${EVENT_SHORT_CODE}/${formattedDate}/${formattedTime}/${bookingCount}`;
            const bookingCode = generateBookingCode();

            // Prepare and insert booking details
            const preparedBookings = bookings.map(entry => {
                const seatNumbers = Array.isArray(entry.SEAT_NUMBERS) ? entry.SEAT_NUMBERS : [entry.SEAT_NUMBERS];
                const amount = typeof entry.AMOUNT === 'string'
                    ? parseFloat(entry.AMOUNT.replace(/[^0-9.-]+/g, ''))
                    : parseFloat(entry.AMOUNT);

                baseAmount += amount;

                return {
                    TICKET_BOOKING_EVENT_ID: entry.TICKET_BOOKING_EVENT_ID,
                    SECTION_NAME: entry.SECTION_NAME,
                    SEAT_NUMBERS: JSON.stringify(seatNumbers),
                    AMOUNT: amount,
                    USER_ID: USER_ID,
                    BOOKING_DATETIME: systemDate,
                    BOOKING_CODE: bookingCode,
                    CREATED_MODIFIED_DATETIME: systemDate,
                    NO_OF_TICKETS: 1
                    //,SEAT_IDS: seatIds
                };
            });

            // Insert booking details
            const savedBookings = [];
            for (const booking of preparedBookings) {
                const insertResult = await mm.executeDMLPromise(
                    `INSERT INTO event_ticket_booking_details SET ?`,
                    [booking],
                    supportKey,
                    connection
                );
                savedBookings.push({
                    ...booking,
                    ID: insertResult.insertId
                });
            }

            // Calculate totals
            const amount = baseAmount;
            const tax = 0;
            const totalAmount = baseAmount;
            const seatNumbers = savedBookings.flatMap(b => JSON.parse(b.SEAT_NUMBERS || '[]'));
            const bookingDatetime = systemDate;
            const numSeats = savedBookings.reduce((total, booking) => {
                return total + (JSON.parse(booking.SEAT_NUMBERS || '[]').length);
            }, 0);
            const bookingDataBySection = bookings.reduce((acc, booking) => {
                const existingSection = acc.find(item => item.SECTION_NAME === booking.SECTION_NAME);
                if (existingSection) {
                    existingSection.NO_OF_TICKETS += 1;
                } else {
                    acc.push({
                        SECTION_NAME: booking.SECTION_NAME,
                        NO_OF_TICKETS: 1
                    });
                }
                return acc;
            }, []);
            // Create master booking record
            const bookingMasterDoc = {
                TRANSACTION_ID,
                USER_ID: USER_ID,
                EVENT_ID: EVENT_ID,
                VENUE_ID: VENUE_ID,
                SHOW_DATE: SHOW_DATE,
                SHOW_TIME: SHOW_TIME,
                TOTAL_AMOUNT: totalAmount.toFixed(2),
                AMOUNT: amount,
                TAX_AMOUNT: tax,
                SEAT_NUMBERS: JSON.stringify(seatNumbers),
                NUMBERS_OF_SEATS: numSeats,
                SECTION_NAMES: [...new Set(savedBookings.map(b => b.SECTION_NAME || ""))].join(','),
                BOOKING_DATETIME: bookingDatetime,
                BOOKING_CODE: bookingCode,
                CREATED_MODIFIED_DATETIME: systemDate,
                PAYMENT_STATUS: "Success",
                USER_TYPE: USER_TYPE,
                PAYMENT_METHOD: PAYMENT_METHOD,
                PAYMENT_PLATFORM: PAYMENT_PLATFORM,
                IS_COMPLIMENTARY: IS_COMPLIMENTARY,
                SEAT_IDS: seatIds,
                BOOKING_DATE_START: BOOKING_DATE_START,
                BOOKING_DATE_END: BOOKING_DATE_END,
                CHECK_DATE_START: CHECK_DATE_START,
                EARLY_ACCESS_DATE: EARLY_ACCESS_DATE,
                ORGANISER_ID: ORGANISER_ID,
                EVENT_SCHEDULE_DETAILS_ID: EVENT_SCHEDULE_DETAILS_ID,
                EVENT_NAME: EVENT_NAME,
                VENUE_NAME: VENUE_NAME,
                // BOOKING_DATA: JSON.stringify(bookings.map(b => ({ SECTION_NAME: b.SECTION_NAME, NO_OF_TICKETS: b.NO_OF_TICKETS }))),
                BOOKING_DATA: JSON.stringify(bookingDataBySection),
                EVENT_TICKET_BOOKING_ID: bookings[0].TICKET_BOOKING_EVENT_ID
            };

            const bookingInsert = await mm.executeDMLPromise(
                `INSERT INTO user_ticket_booking SET ?`,
                [bookingMasterDoc],
                supportKey,
                connection
            );
            const BOOKING_ID = bookingInsert.insertId;

            // Update seat layout in charted_seat_layout table
            // First get all seat details for the selected seats
            const seatDetails = await mm.executeDMLPromise(
                `SELECT * FROM charted_seat_layout 
             WHERE EVENT_TICKET_BOOKING_ID = ? AND id IN (${seatIdsArray.map(() => '?').join(',')})`,
                [bookings[0].TICKET_BOOKING_EVENT_ID, ...seatIdsArray],
                supportKey,
                connection
            );

            if (!seatDetails || seatDetails.length !== seatIdsArray.length) {
                await mm.rollbackConnectionAwait(connection);
                return res.status(400).json({
                    code: 400,
                    message: "Some selected seats not found in charted_seat_layout"
                });
            }

            // Update each seat to mark as booked (S_IB = 'B')
            for (const seatId of seatIdsArray) {
                await mm.executeDMLPromise(
                    `UPDATE charted_seat_layout 
                 SET S_IB = 'B', S_U = ?
                 WHERE id = ? AND EVENT_TICKET_BOOKING_ID = ?`,
                    [TEMP_UNIQUE_ID, seatId, bookings[0].TICKET_BOOKING_EVENT_ID],
                    supportKey,
                    connection
                );
            }

            // try {
            //     const rows = await mm.executeDMLPromise(
            //         `SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`,
            //         [bookings[0].TICKET_BOOKING_EVENT_ID],
            //         supportKey, connection
            //     );
            //     const numToBool = (val) => val === 1;
            //     let layoutsMap = new Map();
            //     rows.forEach((row) => {
            //         let layoutKeyObj = {};
            //         let rowKeyObj = {};
            //         let seatKeyObj = {};

            //         for (let col in row) {
            //             if (col.startsWith("R_")) {
            //                 rowKeyObj[col.substring(2)] = row[col];
            //             } else if (col.startsWith("S_")) {
            //                 seatKeyObj[col.substring(2)] = row[col];
            //             } else if (col !== "EVENT_TICKET_BOOKING_ID") {
            //                 layoutKeyObj[col] = row[col]; // keep id
            //             }
            //         }

            //         // Boolean conversions at layout level
            //         if ("IA" in layoutKeyObj)
            //             layoutKeyObj.IA = numToBool(layoutKeyObj.IA);
            //         if ("ISSWN" in layoutKeyObj)
            //             layoutKeyObj.ISSWN = numToBool(layoutKeyObj.ISSWN);

            //         // Create grouping key WITHOUT id
            //         let layoutKeyObjForGrouping = { ...layoutKeyObj };
            //         delete layoutKeyObjForGrouping.id;

            //         let layoutKey = JSON.stringify(layoutKeyObjForGrouping);
            //         if (!layoutsMap.has(layoutKey)) {
            //             layoutsMap.set(layoutKey, { ...layoutKeyObj, R: [] });
            //         }
            //         let layoutObj = layoutsMap.get(layoutKey);

            //         // Boolean conversions at row level
            //         if ("IRG" in rowKeyObj) rowKeyObj.IRG = numToBool(rowKeyObj.IRG);
            //         if ("IRH" in rowKeyObj) rowKeyObj.IRH = numToBool(rowKeyObj.IRH);
            //         if ("IRHS" in rowKeyObj) rowKeyObj.IRHS = numToBool(rowKeyObj.IRHS);

            //         // Find or add row
            //         let rowFound = layoutObj.R.find((r) => {
            //             let rCopy = { ...r };
            //             delete rCopy.ST;
            //             return JSON.stringify(rCopy) === JSON.stringify(rowKeyObj);
            //         });

            //         if (!rowFound) {
            //             rowFound = { ...rowKeyObj, ST: [] };
            //             layoutObj.R.push(rowFound);
            //         }

            //         // Boolean conversions at seat level
            //         ["IH", "IHS", "IS", "IN", "ICG", "ID", "M"].forEach((k) => {
            //             if (k in seatKeyObj) seatKeyObj[k] = numToBool(seatKeyObj[k]);
            //         });

            //         // Remove U if null or undefined
            //         if (seatKeyObj.U === null || seatKeyObj.U === undefined) {
            //             delete seatKeyObj.U;
            //         }

            //         // Add unique ID to the seat
            //         seatKeyObj.id = row.id;

            //         rowFound.ST.push(seatKeyObj);
            //     });

            //     let finalLayouts = Array.from(layoutsMap.values());

            //     // Sort seats in each row by N ascending
            //     finalLayouts.forEach((layout) => {
            //         layout.R.forEach((row) => {
            //             row.ST.sort((a, b) => (a.N || 0) - (b.N || 0));
            //         });
            //     });
            //     //write json to firbase
            //     mm.firebaseWrite(`tk/${bookings[0].TICKET_BOOKING_EVENT_ID}`, JSON.stringify(finalLayouts), (error) => {
            //         if (error) throw error;
            //         console.log("data inserted to firebase");
            //     });
            // } catch (error) {
            //     console.error("Error in getChartedSeatLayout API:", error);
            //     await mm.commitConnectionAwait(connection);
            //     return res
            //         .status(200)
            //         .json({ code: 300, message: "Something went wrong. Please try again after some time", data: "" });
            // }
            // Update temporary hold status to Booked
            await mm.executeDMLPromise(
                `UPDATE temprory_hold_seats 
             SET STATUS = 'B', UPDATED_DATETIME = ?
             WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`,
                [systemDate, TEMP_UNIQUE_ID, bookings[0].TICKET_BOOKING_EVENT_ID],
                supportKey,
                connection
            );

            await mm.commitConnectionAwait(connection);
            let finalLayouts = null;
            const rows = await mm.executeQueryAsync(
                    `SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`,
                    [bookings[0].TICKET_BOOKING_EVENT_ID],
                    supportKey
                );

            //code to fecth the updated seat_layout_json
            // try {
            //      rows = await mm.executeQueryAsync(
            //         `SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`,
            //         [bookings[0].TICKET_BOOKING_EVENT_ID],
            //         supportKey
            //     );

            //     const numToBool = (val) => val === 1;
            //     let layoutsMap = new Map();

            //     rows.forEach(row => {
            //         let layoutKeyObj = {};
            //         let rowKeyObj = {};
            //         let seatKeyObj = {};

            //         // Separate columns into layout, row, and seat properties
            //         for (let col in row) {
            //             if (col.startsWith("R_")) {
            //                 rowKeyObj[col.substring(2)] = row[col];
            //             } else if (col.startsWith("S_")) {
            //                 seatKeyObj[col.substring(2)] = row[col];
            //             } else if (col !== "EVENT_TICKET_BOOKING_ID") {
            //                 layoutKeyObj[col] = row[col];
            //             }
            //         }

            //         // Convert numeric booleans to real booleans at layout level
            //         if ("IA" in layoutKeyObj) layoutKeyObj.IA = numToBool(layoutKeyObj.IA);
            //         if ("ISSWN" in layoutKeyObj) layoutKeyObj.ISSWN = numToBool(layoutKeyObj.ISSWN);

            //         // Create grouping key (excluding id)
            //         let layoutKeyObjForGrouping = { ...layoutKeyObj };
            //         delete layoutKeyObjForGrouping.id;
            //         let layoutKey = JSON.stringify(layoutKeyObjForGrouping);

            //         if (!layoutsMap.has(layoutKey)) {
            //             layoutsMap.set(layoutKey, { ...layoutKeyObj, R: [] });
            //         }

            //         let layoutObj = layoutsMap.get(layoutKey);

            //         // Convert numeric booleans at row level
            //         if ("IRG" in rowKeyObj) rowKeyObj.IRG = numToBool(rowKeyObj.IRG);
            //         if ("IRH" in rowKeyObj) rowKeyObj.IRH = numToBool(rowKeyObj.IRH);
            //         if ("IRHS" in rowKeyObj) rowKeyObj.IRHS = numToBool(rowKeyObj.IRHS);

            //         // Find or create row
            //         let rowFound = layoutObj.R.find(r => {
            //             let rCopy = { ...r };
            //             delete rCopy.ST;
            //             return JSON.stringify(rCopy) === JSON.stringify(rowKeyObj);
            //         });

            //         if (!rowFound) {
            //             rowFound = { ...rowKeyObj, ST: [] };
            //             layoutObj.R.push(rowFound);
            //         }

            //         // Convert numeric booleans at seat level
            //         ["IH", "IHS", "IS", "IN", "ICG", "ID", "M"].forEach(k => {
            //             if (k in seatKeyObj) seatKeyObj[k] = numToBool(seatKeyObj[k]);
            //         });

            //         // Clean up U field
            //         if (seatKeyObj.U === null || seatKeyObj.U === undefined) {
            //             delete seatKeyObj.U;
            //         }

            //         // Add seat to row
            //         seatKeyObj.id = row.id;
            //         rowFound.ST.push(seatKeyObj);
            //     });

            //     // Convert map to array and sort seats
            //     finalLayouts = Array.from(layoutsMap.values());
            //     finalLayouts.forEach(layout => {
            //         layout.R.forEach(row => {
            //             row.ST.sort((a, b) => (a.N || 0) - (b.N || 0));
            //         });
            //     });

            //     finalLayouts.length > 0 ? JSON.stringify(finalLayouts) : null;
            // } catch (error) {
            //     console.error("Error in getChartedSeatLayout:", error);
            //     // throw error;
            //     //if (connection) await mm.rollbackConnectionAwait(connection);
            //     res.status(500).json({
            //         code: 500,
            //         message: "Error in getChartedSeatLayout:"
            //     });
            // }
           const formattedShowDateTimeForPDF = SHOW_DATE +" "+ SHOW_TIME ;
             const SEAT_SUMMARY = generateSectionTicketSummary(req.body.bookings);
           //  const code1 = generateTicketPDF(EVENT_NAME, VENUE_NAME, formattedShowDateTimeForPDF, SHOW_DATE, SHOW_TIME, SEAT_SUMMARY, totalAmount.toFixed(2), savedBookings[0].BOOKING_CODE, systemDate, BOOKING_ID, amount, tax, USER_EMAIL, USER_NAME, USER_MOBILE, AGE_GROUP, TERMS_CONDITIONS, USER_ID, ADDITIONAL_MOBILE_NO, numSeats, IS_MEMBER, TRANSACTION_ID, EVENT_ID, ADDITIONAL_USER_NAME, ADDITIONAL_EMAIL_ID, connection, supportKey);

            
            res.status(200).json({
                code: 200,
                message: "Booking confirmed at admin counter. QR code generated successfully.",
                BOOKING_CODE: bookingCode,
                BOOKING_ID: BOOKING_ID,
                seatDetails: seatDetails, // Return the updated seat details if needed
                SEAT_LAYOUT_JSON: rows
            });
        }
    } catch (error) {
        console.error("Error in addAndUpdateTicketBookings:", error);
        await mm.rollbackConnectionAwait(connection);
        res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.changeChartedSeats = async (req, res) => {
    const connection = await mm.openConnectionAwait();
    try {
        const { _id, oldSeats, newSeats, TEMP_UNIQUE_ID, bookings = [], VENUE_NAME, EVENT_NAME, USER_EMAIL, USER_MOBILE, USER_NAME } = req.body;
        const supportKey = req.headers['supportkey'];
        
        // Validate input
        if (!_id || !oldSeats || !newSeats || !bookings.length || !TEMP_UNIQUE_ID) {
            mm.rollbackConnectionAwait(connection);
            return res.status(400).json({ code: 400, message: "Missing required fields." });
        }

        const newSeatArray = newSeats.split(",").map(seat => seat.trim());
        const numSeats = newSeatArray.length;
        const ticketEventId = bookings[0].TICKET_BOOKING_EVENT_ID;

        // Get temporary seats
        const allTemporarySeats = await mm.executeDMLPromise(
            `SELECT * FROM temprory_hold_seats WHERE EVENT_TICKET_BOOKING_ID = ? AND STATUS IN ('P', 'PR')`, 
            [ticketEventId], supportKey, connection
        );

        // Check for conflicts
        const conflictingSeatDoc = allTemporarySeats.find(temp => {
            if (!temp.SEAT_NUMBERS) return false;
            const tempSeatArray = temp.SEAT_NUMBERS.split(",").map(s => s.trim());
            return tempSeatArray.some(seat => newSeatArray.includes(seat));
        });

        if (conflictingSeatDoc) {
            mm.rollbackConnectionAwait(connection);
            return res.status(400).json({
                code: 400,
                message: "Seats are already under booking by someone else"
            });
        }

        // Hold seats temporarily
        // await mm.executeDMLPromise(
        //     `INSERT INTO temprory_hold_seats 
        //      (EVENT_TICKET_BOOKING_ID, STATUS, NO_OF_SEATS, SEAT_NUMBERS, TEMP_UNIQUE_ID, HOSTING_TYPE, USER_ID)
        //      VALUES (?, ?, ?, ?, ?, ?, ?)`,
        //     [
        //         bookings[0].TICKET_BOOKING_EVENT_ID,
        //         'P',
        //         bookings.length,
        //         newSeats,
        //         TEMP_UNIQUE_ID,
        //         'C',
        //         bookings[0].USER_ID
        //     ],
        //     supportKey,
        //     connection
        // );

        // Get old booking
        const oldBookingResult = await mm.executeDMLPromise(
            `SELECT * FROM user_ticket_booking WHERE ID = ?`, 
            [_id], supportKey, connection
        );
        
        if (!oldBookingResult || oldBookingResult.length === 0) {
            mm.rollbackConnectionAwait(connection);
            return res.status(404).json({ code: 404, message: "Booking not found" });
        }

        const oldBooking = oldBookingResult[0];
        const formattedShowDateTimeForPDF = dayjs(oldBooking.SHOW_DATE).format("DD-MM-YYYY") + ' ' + oldBooking.SHOW_TIME;

        const oldSeatArray = oldSeats.split(',').map(id => parseInt(id.trim()));
        const newSeatIdArray = newSeats.split(',').map(id => parseInt(id.trim()));
        
        // Update old seats to available
        await mm.executeDMLPromise(
            `UPDATE charted_seat_layout SET S_IB = 'A' 
             WHERE EVENT_TICKET_BOOKING_ID = ? AND id IN (?)`,
            [ticketEventId, oldSeatArray], supportKey, connection
        );
          
        // Update new seats to booked
        await mm.executeDMLPromise(
            `UPDATE charted_seat_layout SET S_IB = 'B' 
             WHERE EVENT_TICKET_BOOKING_ID = ? AND id IN (?)`,
            [ticketEventId, newSeatIdArray], supportKey, connection
        );

        // Mark as changed
        await mm.executeDMLPromise(
            `UPDATE event_ticket_booking_details SET IS_SEATS_CHANGED = 1 
             WHERE BOOKING_CODE = ?`,
            [oldBooking.BOOKING_CODE], supportKey, connection
        );

        // Create new booking code and prepare entries
        const newBookingCode = generateBookingCode();
        const systemDate = new Date();

        const newDetailEntries = bookings.map(entry => ({
            TICKET_BOOKING_EVENT_ID: entry.TICKET_BOOKING_EVENT_ID,
            USER_ID: entry.USER_ID,
            USER_TYPE: entry.USER_TYPE,
            SEAT_NUMBERS: Array.isArray(entry.SEAT_NUMBERS) 
                ? entry.SEAT_NUMBERS.join(',') 
                : entry.SEAT_NUMBERS,
            AMOUNT: entry.AMOUNT,
            SECTION_NAME: entry.SECTION_NAME,
            EVENT_ID: oldBooking.EVENT_ID,
            BOOKING_DATETIME: systemDate,
            BOOKING_CODE: newBookingCode,
            CREATED_MODIFIED_DATETIME: systemDate,
            NO_OF_TICKETS: entry.NO_OF_TICKETS || 1
        }));

        // Insert each detail entry individually
        for (const entry of newDetailEntries) {
            await mm.executeDMLPromise(
                `INSERT INTO event_ticket_booking_details SET ?`,
                [entry],
                supportKey,
                connection
            );
        }

        // Invalidate old booking
        await mm.executeDMLPromise(
            `UPDATE user_ticket_booking SET CHECK_IN_STATUS = 'X' WHERE id = ?`,
            [_id], supportKey, connection
        );

        // Create new master booking
        const newSeatLabels = bookings.flatMap(b => b.SEAT_NUMBERS);
        const newSections = [...new Set(bookings.map(b => b.SECTION_NAME))];
        const seatCount = newSeatLabels.length;
        const totalAmount = parseFloat(oldBooking.TOTAL_AMOUNT.toString() || "0");

        const bookingMasterDoc = {
            ...oldBooking,
            BOOKING_CODE: newBookingCode,
            SEAT_NUMBERS: Array.isArray(newSeatLabels) ? newSeatLabels.join(',') : newSeatLabels,
            SECTION_NAMES: Array.isArray(newSections) ? newSections.join(',') : newSections,
            NUMBERS_OF_SEATS: seatCount.toString(),
            CHECK_IN_STATUS: 'P',
            BOOKING_DATETIME: systemDate,
            CREATED_MODIFIED_DATETIME: systemDate,
            PDF_TICKET_PATH: null,
            SEAT_IDS: newSeats
        };

       
        delete bookingMasterDoc.id;
        delete bookingMasterDoc.ID;
        delete bookingMasterDoc.CREATED_AT;
        delete bookingMasterDoc.UPDATED_AT;

        const newMaster = await mm.executeDMLPromise(
            `INSERT INTO user_ticket_booking SET ?`,
            [bookingMasterDoc],
            supportKey,
            connection
        );

        const BOOKING_ID_NEW = newMaster.insertId;
        const eventData = await EventMaster.findOne({ _id: oldBooking.EVENT_ID }).lean();

       
        const pdfPath = await generateTicketPDF(
            EVENT_NAME || "Event",
            VENUE_NAME || "Venue",
            formattedShowDateTimeForPDF,
            oldBooking.SHOW_DATE,
            oldBooking.SHOW_TIME,
            generateSectionTicketSummaryCharted(newDetailEntries),
            totalAmount.toFixed(2),
            newBookingCode,
            systemDate,
            BOOKING_ID_NEW,
            oldBooking.AMOUNT,
            oldBooking.TAX_AMOUNT,
            USER_EMAIL,
            USER_NAME || null,
            USER_MOBILE,
            eventData.AGE_GROUP,
            eventData.TERMS_CONDITIONS,
            bookings[0].USER_ID,
            oldBooking.ADDITIONAL_MOBILE_NO,
            seatCount,
            oldBooking.IS_MEMBER,
            oldBooking.TRANSACTION_ID,
            oldBooking.EVENT_ID,
            oldBooking.ADDITIONAL_USER_NAME,
            oldBooking.ADDITIONAL_EMAIL_ID,
            connection,
            supportKey
        );

   
        addMemberLogs(oldBooking.USER_ID, "event ticket seat change", `Changed seats for event ${EVENT_NAME}`, "Success", null, oldBooking.EVENT_ID, oldBooking.EVENT_SCHEDULE_DETAILS_ID, oldBooking.VENUE_ID,connection,supportKey);
        
        mm.commitConnectionAwait(connection);
        return res.status(200).json({
            code: 200,
            message: "Seats changed successfully. New booking created.",
            NEW_BOOKING_ID: BOOKING_ID_NEW,
            NEW_BOOKING_CODE: newBookingCode
        });

    } catch (error) {
        mm.rollbackConnectionAwait(connection);
        console.error("Seat Change Error:", error);
        return res.status(500).json({ code: 500, message: "Internal server error" });
    }
};

exports.reissueTicket1309 = async (req, res) => {

    const connection = await mm.openConnectionAwait()

    try {

        const systemDate = mm.getSystemDate();

        const RAZ_ORDER_ID = req.body.RAZ_ORDER_ID;
        const MEMBER_ID = req.body.MEMBER_ID;
        const EVENT_TICKET_BOOKING_ID = req.body.EVENT_TICKET_BOOKING_ID;

        if (!RAZ_ORDER_ID) {
            await mm.rollbackConnectionAwait(connection);
            return res.status(404).json({
                "code": 404,
                "message": "Missing RAZ_ORDER_ID"
            });
        }

        const getCartData = await mm.executeDMLPromise(`SELECT * FROM booking_cart_master WHERE RAZ_ORDER_ID = ? and MEMBER_ID = ? and EVENT_TICKET_BOOKING_ID = ?`, [RAZ_ORDER_ID, MEMBER_ID, EVENT_TICKET_BOOKING_ID], req.headers['supportkey'], connection);

        if (!getCartData.length) {
            console.error("No booking found for ORDER_ID:", RAZ_ORDER_ID);
            await mm.rollbackConnectionAwait(connection);
            return res.status(404).json({
                "code": 404,
                "message": "No booking found",
                "orderId": RAZ_ORDER_ID
            });
        }

        const booking = getCartData[0];

        if (booking.BOOKING_STATUS === "B") {
            await mm.commitConnectionAwait(connection);
            return res.status(200).json({
                "code": 200,
                "message": "Ticket already issued",
                "orderId": RAZ_ORDER_ID
            });
        }

        const payments = await razorpay.orders.fetchPayments(RAZ_ORDER_ID);

        if (!payments.items || payments.items.length === 0) {
            await mm.commitConnectionAwait(connection);
            return res.status(300).json({
                "code": 300,
                "message": "No payments found",
                "orderId": RAZ_ORDER_ID
            });
        }

        const payment = payments.items[0];
        const paymentId = payment.id;
        const paymentStatus = payment.status;
        const responseData = JSON.stringify(payment);
        const responseCode = payment.error_code || null;
        const reason = payment.error_description || null;
        var eventType = "";

        let TRANSACTION_STATUS = "";
        let RESPONSE_MESSAGE = "";

        if (paymentStatus === "captured") {

            eventType = "success";
            TRANSACTION_STATUS = "Success";
            RESPONSE_MESSAGE = "Transaction success";

            await addreissueTicketPaymentTransactions(eventType, booking.PAYMENT_TRANSACTION_BODY, paymentId, TRANSACTION_STATUS, responseData, responseCode, RESPONSE_MESSAGE, systemDate, RAZ_ORDER_ID, booking.ADD_TICKET_BOOKING_BODY,req, res, connection);

        } else if (paymentStatus === "failed") {

            eventType = "failed";
            TRANSACTION_STATUS = "Failed";
            RESPONSE_MESSAGE = "Transaction failed";

            var updateFailCart = await mm.executeDMLPromise(`UPDATE booking_cart_master SET BOOKING_STATUS = 'F' , CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ?, REASON = ? WHERE RAZ_ORDER_ID = ? AND MEMBER_ID = ? and EVENT_TICKET_BOOKING_ID = ?`, [systemDate, paymentId, reason, RAZ_ORDER_ID, MEMBER_ID, EVENT_TICKET_BOOKING_ID], req.headers['supportkey'], connection)

            console.log(`Booking marked as F (failed) for ORDER_ID: ${RAZ_ORDER_ID}`);

            TRANSACTION_STATUS = "Failed";
            RESPONSE_MESSAGE = "Transaction Failed";

            await addreissueTicketPaymentTransactions(eventType, booking.PAYMENT_TRANSACTION_BODY, paymentId, TRANSACTION_STATUS, responseData, responseCode, RESPONSE_MESSAGE, systemDate, RAZ_ORDER_ID, booking.ADD_TICKET_BOOKING_BODY,req, res, connection);

        } else {
            await mm.rollbackConnectionAwait(connection);
            return res.status(404).json({
                "code": 404,
                "message": "Payment not captured yet",
                "orderId": RAZ_ORDER_ID, paymentStatus
            });
        }

    } catch (error) {
        console.error("error in reissue ticket:", error);

        await mm.rollbackConnectionAwait(connection);

        return res.status(500).json({
            "code": 500,
            "message": "Internal server error",
        });
    }
};

async function addreissueTicketPaymentTransactions(eventType, PAYMENT_TRANSACTION_BODY, PAYMENT_ID, TRANSACTION_STATUS, responseData, responseCode, RESPONSE_MESSAGE, systemDate, orderId, ADD_TICKET_BOOKING_BODY,req, res, connection) {

    if (typeof PAYMENT_TRANSACTION_BODY === "string") {
        PAYMENT_TRANSACTION_BODY = JSON.parse(PAYMENT_TRANSACTION_BODY);
    }

    const insertData = {
        USER_ID: PAYMENT_TRANSACTION_BODY.USER_ID,
        PAYMENT_MODE: PAYMENT_TRANSACTION_BODY.PAYMENT_MODE,
        TRANSACTION_DATE: PAYMENT_TRANSACTION_BODY.TRANSACTION_DATE,
        TRANSACTION_ID: PAYMENT_ID,
        TRANSACTION_STATUS: TRANSACTION_STATUS,
        TRANSACTION_AMOUNT: PAYMENT_TRANSACTION_BODY.TRANSACTION_AMOUNT,
        PAYLOAD: JSON.stringify(PAYMENT_TRANSACTION_BODY.PAYLOAD),
        RESPONSE_DATA: responseData,
        RESPONSE_CODE: responseCode,
        MERCHENT_ID: PAYMENT_TRANSACTION_BODY.MERCHENT_ID,
        RESPONSE_MESSAGE: RESPONSE_MESSAGE,
        CLIENT_ID: 1,
        SHOW_TIME: PAYMENT_TRANSACTION_BODY.SHOW_TIME,
        SHOW_DATE: PAYMENT_TRANSACTION_BODY.SHOW_DATE,
        VENUE_NAME: PAYMENT_TRANSACTION_BODY.VENUE_NAME,
        VENUE_CITY: PAYMENT_TRANSACTION_BODY.VENUE_CITY,
        EVENT_NAME: PAYMENT_TRANSACTION_BODY.EVENT_NAME,
        RAZ_ORDER_ID: orderId,
        CART_CREATED_DATETIME: systemDate,
        TRANSACTION_START_DATETIME: systemDate
    };

    try {

        if (eventType === "payment.failed" || eventType === "failed") {

            let STATUS = '';
            PAYMENT_TRANSACTION_BODY.TRANSACTION_STATUS = eventType;

            if (PAYMENT_TRANSACTION_BODY.TRANSACTION_STATUS === "failed" || PAYMENT_TRANSACTION_BODY.TRANSACTION_STATUS === "payment.failed") {
                STATUS = 'F';
            } else if (PAYMENT_TRANSACTION_BODY.TRANSACTION_STATUS === 'Cancel') {
                STATUS = 'CL';
            }

            const failPaymentResult = await mm.executeDMLPromise('INSERT INTO payment_gateway_transactions SET ?', insertData, "supportkey", connection)

            await mm.commitConnectionAwait(connection);

            return res.status(200).json({
                "code": 400,
                "message": `Booking is failed for Order Id: ${RAZ_ORDER_ID}`,
            });

        } else {

            const successPaymentResult = await mm.executeDMLPromise('INSERT INTO payment_gateway_transactions SET ?', insertData, "supportkey", connection);

            await addreissueTicketTicketBookingDetails(ADD_TICKET_BOOKING_BODY, orderId, PAYMENT_ID, connection);

        }
    } catch (error) {
        console.log(error)
        await mm.rollbackConnectionAwait(connection);
        return res.status(500).json({
            "code": 500,
            "message": `Internal Server Error`,
        });
    }
}

async function addreissueTicketTicketBookingDetails(ADD_TICKET_BOOKING_BODY, orderId, PAYMENT_ID, req, res, connection) {

    if (typeof ADD_TICKET_BOOKING_BODY === "string") {
        ADD_TICKET_BOOKING_BODY = JSON.parse(ADD_TICKET_BOOKING_BODY);
    }

    const systemDate = mm.getSystemDate();

    try {
        let insertTicketData = {
            bookings: ADD_TICKET_BOOKING_BODY.bookings,
            HOSTING_TYPE: ADD_TICKET_BOOKING_BODY.HOSTING_TYPE,
            TRANSACTION_ID: PAYMENT_ID,
            USER_EMAIL: ADD_TICKET_BOOKING_BODY.USER_EMAIL,
            USER_ID: ADD_TICKET_BOOKING_BODY.USER_ID,
            USER_NAME: "Customer",
            VENUE_ID: ADD_TICKET_BOOKING_BODY.VENUE_ID,
            EVENT_ID: ADD_TICKET_BOOKING_BODY.EVENT_ID,
            EVENT_NAME: ADD_TICKET_BOOKING_BODY.EVENT_NAME,
            VENUE_NAME: ADD_TICKET_BOOKING_BODY.VENUE_NAME,
            SHOW_DATE: ADD_TICKET_BOOKING_BODY.SHOW_DATE,
            SHOW_TIME: ADD_TICKET_BOOKING_BODY.SHOW_TIME,
            AGE_GROUP: ADD_TICKET_BOOKING_BODY.AGE_GROUP,
            TERMS_CONDITIONS: ADD_TICKET_BOOKING_BODY.TERMS_CONDITIONS,
            CGST: ADD_TICKET_BOOKING_BODY.CGST,
            SGST: ADD_TICKET_BOOKING_BODY.SGST,
            IGST: ADD_TICKET_BOOKING_BODY.IGST,
            PAYMENT_METHOD: ADD_TICKET_BOOKING_BODY.PAYMENT_METHOD,
            PAYMENT_PLATFORM: ADD_TICKET_BOOKING_BODY.PAYMENT_PLATFORM,
            RAZ_SIGNATURE: ADD_TICKET_BOOKING_BODY.RAZ_SIGNATURE,
            RAZ_ORDER_ID: orderId,
            ADDITIONAL_MOBILE_NO: ADD_TICKET_BOOKING_BODY.ADDITIONAL_MOBILE_NO,
            ADDITIONAL_USER_NAME: ADD_TICKET_BOOKING_BODY.ADDITIONAL_USER_NAME,
            ADDITIONAL_EMAIL_ID: ADD_TICKET_BOOKING_BODY.ADDITIONAL_EMAIL_ID,
            USER_MOBILE: ADD_TICKET_BOOKING_BODY.USER_MOBILE,
            BOOKING_FEE: ADD_TICKET_BOOKING_BODY.BOOKING_FEE,
            BOOKING_FEE_TYPE: ADD_TICKET_BOOKING_BODY.BOOKING_FEE_TYPE,
            totalPrice: ADD_TICKET_BOOKING_BODY.totalPrice,
            finalAmount: ADD_TICKET_BOOKING_BODY.finalAmount,
            totalTaxPrice: ADD_TICKET_BOOKING_BODY.totalTaxPrice,
            IGSTPrice: ADD_TICKET_BOOKING_BODY.IGSTPrice,
            SGSTPrice: ADD_TICKET_BOOKING_BODY.SGSTPrice,
            CGSTPrice: ADD_TICKET_BOOKING_BODY.CGSTPrice,
            discountPrice: ADD_TICKET_BOOKING_BODY.discountPrice,
            USER_TYPE: ADD_TICKET_BOOKING_BODY.USER_TYPE,
            TEMP_UNIQUE_ID: ADD_TICKET_BOOKING_BODY.TEMP_UNIQUE_ID,
            EVENT_TICKET_BOOKING_ID: ADD_TICKET_BOOKING_BODY.EVENT_TICKET_BOOKING_ID,
            SEAT_NUMBERS: ADD_TICKET_BOOKING_BODY.SEAT_NUMBERS,
            BOOKING_DATE_START: ADD_TICKET_BOOKING_BODY.BOOKING_DATE_START,
            BOOKING_DATE_END: ADD_TICKET_BOOKING_BODY.BOOKING_DATE_END,
            CHECK_DATE_START: ADD_TICKET_BOOKING_BODY.CHECK_DATE_START,
            EARLY_ACCESS_DATE: ADD_TICKET_BOOKING_BODY.EARLY_ACCESS_DATE,
            reservedCountByType: ADD_TICKET_BOOKING_BODY.reservedCountByType,
            seatIds: ADD_TICKET_BOOKING_BODY.seatIds,
            VENUE_CITY_NAME: ADD_TICKET_BOOKING_BODY.VENUE_CITY_NAME,
            TOTAL_BOOKING_FEE: ADD_TICKET_BOOKING_BODY.TOTAL_BOOKING_FEE,
            IS_COUPON_USED: ADD_TICKET_BOOKING_BODY.IS_COUPON_USED,
            COUPON_DETAILS: ADD_TICKET_BOOKING_BODY.COUPON_DETAILS,
            discountedTickets: ADD_TICKET_BOOKING_BODY.discountedTickets,
            TICKET_TYPE: ADD_TICKET_BOOKING_BODY.TICKET_TYPE,
            RESERVE_TICKET_NOS: ADD_TICKET_BOOKING_BODY.RESERVE_TICKET_NOS,
            IS_MEMBER: ADD_TICKET_BOOKING_BODY.IS_MEMBER,
            IS_PLAN_USED: ADD_TICKET_BOOKING_BODY.IS_PLAN_USED,
            PLAN_ID: ADD_TICKET_BOOKING_BODY.PLAN_ID,
            TOTAL_DISCOUNT_RECIVED: ADD_TICKET_BOOKING_BODY.TOTAL_DISCOUNT_RECIVED,
            DISCOUNT_TYPE: ADD_TICKET_BOOKING_BODY.DISCOUNT_TYPE,
            DISCOUNT_VALUE: ADD_TICKET_BOOKING_BODY.DISCOUNT_VALUE,
            NAME: ADD_TICKET_BOOKING_BODY.PLAN_NAME,
            EVENT_IMAGE: ADD_TICKET_BOOKING_BODY.EVENT_IMAGE,
            EVENT_SCHEDULE_ID: ADD_TICKET_BOOKING_BODY.EVENT_SCHEDULE_ID,
            EXTRA_INFORMATION_DATA: ADD_TICKET_BOOKING_BODY.EXTRA_INFORMATION_DATA,
            SESSION_ID: ADD_TICKET_BOOKING_BODY.SESSION_ID,
            SEAT_IDS: ADD_TICKET_BOOKING_BODY.SEAT_IDS,
        };

        var RESERVER_SEAT_BOOKINGS = 0;
        const seatIdsArray = (insertTicketData.SEAT_IDS || "")
            .split(",")
            .map(seat => seat.trim())
            .filter(Boolean);

        CGST = insertTicketData.CGST / 100;
        SGST = insertTicketData.SGST / 100;
        IGST = insertTicketData.IGST / 100;

        if (!Array.isArray(insertTicketData.bookings) || insertTicketData.bookings.length === 0) {
            await mm.rollbackConnectionAwait(connection);
            console.log("Input must be a non-empty array....")
        }

        if (!insertTicketData.EVENT_SCHEDULE_ID) {
            await mm.rollbackConnectionAwait(connection);
            console.log("EVENT_SCHEDULE_ID is required.")
        }

        const eventBooking = await mm.executeDMLPromise(`SELECT * FROM event_ticket_booking WHERE ID = ?`, [insertTicketData.EVENT_TICKET_BOOKING_ID], "supportKey", connection);
		
		console.log(eventBooking);

        if (!eventBooking || eventBooking.length === 0) {
            await mm.rollbackConnectionAwait(connection);
            console.log("Event ticket booking not found...");
        }

        if (insertTicketData.HOSTING_TYPE == 'U') {

            const STATUS = 'B';
            const code = generateBookingCode();

            let baseAmount = 0;
            const preparedBookings = await Promise.all(insertTicketData.bookings.map(async (entry) => {
                const base = parseFloat(entry.AMOUNT?.toString().replace(/[^0-9.-]+/g, '') || '0');
                baseAmount += base;

                const ticketCount = entry.NO_OF_TICKETS || entry.SEAT_NUMBERS?.length || 0;
                let fee = 0;
                if (entry.BOOKING_FEE_TYPE === 'R') {
                    fee = entry.BOOKING_FEE * ticketCount;
                } else if (entry.BOOKING_FEE_TYPE === 'P') {
                    fee = base * entry.BOOKING_FEE / 100;
                }

                const taxOnFee = fee * (IGST > 0 ? IGST : SGST + CGST);
                const totalAmt = base + fee + taxOnFee;

                return {
                    ...entry,
                    BOOKING_DATETIME: systemDate,
                    BOOKING_CODE: code,
                    CREATED_MODIFIED_DATETIME: systemDate,
                    AMOUNT: totalAmt,
                    PLAN_SEATS: insertTicketData.reservedCountByType?.find(r => r.TYPE === entry.TYPE)?.RESERVED_COUNT || 0
                };
            }));

            const bookingValues = preparedBookings.map(booking => ([
                insertTicketData.EVENT_TICKET_BOOKING_ID,
                insertTicketData.USER_ID,
                insertTicketData.USER_TYPE,
                Array.isArray(booking.SEAT_NUMBERS) ? booking.SEAT_NUMBERS.join(',') : booking.SEAT_NUMBERS,
                booking.AMOUNT,
                booking.SECTION_NAME,
                insertTicketData.EVENT_ID,
                systemDate,
                code,
                booking.NO_OF_TICKETS
            ]));

            const seatNumbers = preparedBookings.flatMap(b => b.SEAT_NUMBERS || []);
            const sectionNames = [...new Set(preparedBookings.map(b => b.SECTION_NAME || ""))].join(', ');
            const numSeats = preparedBookings.reduce((total, b) => total + (b.NO_OF_TICKETS || b.SEAT_NUMBERS?.length || 0), 0);

            const bookingMasterDoc = {
                TRANSACTION_ID: insertTicketData.TRANSACTION_ID,
                USER_ID: insertTicketData.USER_ID,
                EVENT_ID: insertTicketData.EVENT_ID,
                VENUE_ID: insertTicketData.VENUE_ID,
                SHOW_DATE: insertTicketData.SHOW_DATE,
                SHOW_TIME: insertTicketData.SHOW_TIME,
                TOTAL_AMOUNT: insertTicketData.finalAmount,
                AMOUNT: insertTicketData.totalPrice,
                TAX_AMOUNT: insertTicketData.totalTaxPrice,
                SEAT_NUMBERS: seatNumbers.join(','),
                NUMBERS_OF_SEATS: numSeats,
                SECTION_NAMES: sectionNames,
                BOOKING_DATETIME: systemDate,
                BOOKING_CODE: code,
                CREATED_MODIFIED_DATETIME: systemDate,
                PAYMENT_STATUS: "Success",
                CGST: CGST,
                SGST: SGST,
                IGST: IGST,
                PAYMENT_METHOD: insertTicketData.PAYMENT_METHOD,
                PAYMENT_PLATFORM: insertTicketData.PAYMENT_PLATFORM,
                RAZ_SIGNATURE: insertTicketData.RAZ_SIGNATURE,
                RAZ_ORDER_ID: insertTicketData.RAZ_ORDER_ID,
                IGSTPrice: insertTicketData.IGSTPrice,
                SGSTPrice: insertTicketData.SGSTPrice,
                CGSTPrice: insertTicketData.CGSTPrice,
                BOOKING_FEE_TYPE: insertTicketData.BOOKING_FEE_TYPE,
                BOOKING_FEE: insertTicketData.BOOKING_FEE,
                USER_TYPE: insertTicketData.USER_TYPE,
                TICKET_TYPE: insertTicketData.TICKET_TYPE,
                RESERVE_TICKET_NOS: insertTicketData.RESERVE_TICKET_NOS,
                BOOKING_DATE_START: insertTicketData.BOOKING_DATE_START,
                BOOKING_DATE_END: insertTicketData.BOOKING_DATE_END,
                CHECK_DATE_START: insertTicketData.CHECK_DATE_START,
                EARLY_ACCESS_DATE: insertTicketData.EARLY_ACCESS_DATE,
                TOTAL_BOOKING_FEE: insertTicketData.TOTAL_BOOKING_FEE,
                EVENT_SCHEDULE_DETAILS_ID: insertTicketData.EVENT_SCHEDULE_ID,
                ADDITIONAL_USER_NAME: insertTicketData.ADDITIONAL_USER_NAME,
                ADDITIONAL_MOBILE_NO: insertTicketData.ADDITIONAL_MOBILE_NO,
                ADDITIONAL_EMAIL_ID: insertTicketData.ADDITIONAL_EMAIL_ID,
                DISCOUNT_TYPE: insertTicketData.DISCOUNT_TYPE,
                DISCOUNT_AMOUNT: insertTicketData.TOTAL_DISCOUNT_RECIVED,
                DISCOUNT_VALUE: insertTicketData.DISCOUNT_VALUE,
                PLAN_ID: insertTicketData.PLAN_ID,
                PLAN_NAME: insertTicketData.NAME,
                DISCOUNT_TICKETS: insertTicketData.discountedTickets,
                EVENT_NAME: insertTicketData.EVENT_NAME,
                EVENT_TICKET_BOOKING_ID: insertTicketData.EVENT_TICKET_BOOKING_ID,
                BOOKING_DATA: JSON.stringify(insertTicketData.bookings.map(b => ({ SECTION_NAME: b.SECTION_NAME, NO_OF_TICKETS: b.NO_OF_TICKETS }))),
                EXTRA_INFORMATION_DATA: insertTicketData.EXTRA_INFORMATION_DATA,
                VENUE_NAME: insertTicketData.VENUE_NAME
            };

            const bookingInsert = await mm.executeDMLPromise(`INSERT INTO user_ticket_booking SET ?`, [bookingMasterDoc], "supportKey", connection);
            const BOOKING_ID = bookingInsert.insertId;

            await mm.executeDMLPromise(`UPDATE booking_cart_master SET BOOKING_STATUS = ?, CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ? WHERE RAZ_ORDER_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`, [STATUS, systemDate, insertTicketData.TRANSACTION_ID, insertTicketData.RAZ_ORDER_ID, insertTicketData.EVENT_TICKET_BOOKING_ID], "supportKey", connection);

            const insertQuery = `INSERT INTO event_ticket_booking_details (TICKET_BOOKING_EVENT_ID, USER_ID, USER_TYPE, SEAT_NUMBERS, AMOUNT, SECTION_NAME, EVENT_ID, BOOKING_DATETIME, BOOKING_CODE, NO_OF_TICKETS) VALUES ?`;

            await mm.executeDMLPromise(insertQuery, [bookingValues], "supportKey", connection);

            if (insertTicketData.IS_PLAN_USED) {

                await addPlanBenfits(insertTicketData.RESERVE_TICKET_NOS, insertTicketData.TOTAL_DISCOUNT_RECIVED, insertTicketData.USER_ID, insertTicketData.PLAN_ID, insertTicketData.EVENT_NAME, insertTicketData.EVENT_SCHEDULE_ID, insertTicketData.EVENT_ID, insertTicketData.SHOW_DATE, insertTicketData.SHOW_TIME, insertTicketData.VENUE_NAME, insertTicketData.VENUE_CITY_NAME, insertTicketData.EVENT_TICKET_BOOKING_ID, insertTicketData.HOSTING_TYPE, insertTicketData.VENUE_ID, insertTicketData.discountedTickets, insertTicketData.EVENT_IMAGE, connection, "supportKey");
            }

            if (insertTicketData.IS_COUPON_USED) {

                await addCouponDetails(insertTicketData.COUPON_DETAILS, BOOKING_ID, connection, "supportKey");
            }

            await generateTicketPDF(
                insertTicketData.EVENT_NAME, insertTicketData.VENUE_NAME, `${insertTicketData.SHOW_DATE} ${insertTicketData.SHOW_TIME}`, insertTicketData.SHOW_DATE, insertTicketData.SHOW_TIME,
                generateSectionTicketSummary(insertTicketData.bookings), insertTicketData.finalAmount, code, systemDate, BOOKING_ID,
                insertTicketData.totalPrice, insertTicketData.totalTaxPrice, insertTicketData.USER_EMAIL, insertTicketData.USER_NAME, insertTicketData.USER_MOBILE, insertTicketData.AGE_GROUP,
                insertTicketData.TERMS_CONDITIONS, insertTicketData.USER_ID, insertTicketData.ADDITIONAL_MOBILE_NO, numSeats, insertTicketData.IS_MEMBER,
                insertTicketData.TRANSACTION_ID, insertTicketData.EVENT_ID, insertTicketData.ADDITIONAL_USER_NAME, insertTicketData.ADDITIONAL_EMAIL_ID, connection, "supportKey"
            );

            await addMemberLogs(insertTicketData.USER_ID, "event ticket booking", `Booked Event Ticket Successfully for Event ${insertTicketData.EVENT_NAME}`, "Success", null, insertTicketData.EVENT_ID, insertTicketData.EVENT_SCHEDULE_ID, insertTicketData.VENUE_ID, connection, "supportKey");

            await mm.executeDMLPromise(`UPDATE temprory_hold_seats SET STATUS = ? WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ? AND HOSTING_TYPE = ? and SESSION_ID = ?`, [STATUS, insertTicketData.TEMP_UNIQUE_ID, insertTicketData.EVENT_TICKET_BOOKING_ID, insertTicketData.HOSTING_TYPE, insertTicketData.SESSION_ID], "supportKey", connection);

            await mm.commitConnectionAwait(connection);

            console.log("Booking confirmed, with booking code: ", code);

            return res.status(200).json({
                "code": 200,
                "message": `Booking is confirmed for Order Id: ${RAZ_ORDER_ID}`,
                "Booking_Code": code
            });

        } else if (insertTicketData.HOSTING_TYPE == 'C') {

            const STATUS = 'B';
            const code = generateBookingCode();

            let baseAmount = 0;
            const preparedBookings = await Promise.all(insertTicketData.bookings.map(async (entry) => {
                const base = parseFloat(entry.AMOUNT?.toString().replace(/[^0-9.-]+/g, '') || '0');
                baseAmount += base;

                const ticketCount = entry.NO_OF_TICKETS || entry.SEAT_NUMBERS?.length || 0;
                let fee = 0;
                if (entry.BOOKING_FEE_TYPE === 'R') {
                    fee = entry.BOOKING_FEE * ticketCount;
                } else if (entry.BOOKING_FEE_TYPE === 'P') {
                    fee = base * entry.BOOKING_FEE / 100;
                }

                const taxOnFee = fee * (IGST > 0 ? IGST : SGST + CGST);
                const totalAmt = base + fee + taxOnFee;

                return {
                    ...entry,
                    BOOKING_DATETIME: systemDate,
                    BOOKING_CODE: code,
                    CREATED_MODIFIED_DATETIME: systemDate,
                    AMOUNT: totalAmt,
                    PLAN_SEATS: insertTicketData.reservedCountByType?.find(r => r.TYPE === entry.TYPE)?.RESERVED_COUNT || 0
                };
            }));

            const bookingValues = preparedBookings.map(booking => ([
                insertTicketData.EVENT_TICKET_BOOKING_ID,
                insertTicketData.USER_ID,
                insertTicketData.USER_TYPE,
                Array.isArray(booking.SEAT_NUMBERS) ? booking.SEAT_NUMBERS.join(',') : booking.SEAT_NUMBERS,
                booking.AMOUNT,
                booking.SECTION_NAME,
                insertTicketData.EVENT_ID,
                systemDate,
                code,
                booking.NO_OF_TICKETS
            ]));

            const seatNumbers = preparedBookings
                .flatMap(b => b.SEAT_NUMBERS || [])
                .map(s => s.seat);

            const sectionNames = [...new Set(preparedBookings.map(b => b.SECTION_NAME || ""))].join(', ');
            const numSeats = preparedBookings.reduce((total, b) => total + (b.NO_OF_TICKETS || b.SEAT_NUMBERS?.length || 0), 0);

            const bookingMasterDoc = {
                TRANSACTION_ID: insertTicketData.TRANSACTION_ID,
                USER_ID: insertTicketData.USER_ID,
                EVENT_ID: insertTicketData.EVENT_ID,
                VENUE_ID: insertTicketData.VENUE_ID,
                SHOW_DATE: insertTicketData.SHOW_DATE,
                SHOW_TIME: insertTicketData.SHOW_TIME,
                TOTAL_AMOUNT: insertTicketData.finalAmount,
                AMOUNT: insertTicketData.totalPrice,
                TAX_AMOUNT: insertTicketData.totalTaxPrice,
                SEAT_NUMBERS: seatNumbers.join(','),
                NUMBERS_OF_SEATS: numSeats,
                SECTION_NAMES: sectionNames,
                BOOKING_DATETIME: systemDate,
                BOOKING_CODE: code,
                CREATED_MODIFIED_DATETIME: systemDate,
                PAYMENT_STATUS: "Success",
                CGST: CGST,
                SGST: SGST,
                IGST: IGST,
                PAYMENT_METHOD: insertTicketData.PAYMENT_METHOD,
                PAYMENT_PLATFORM: insertTicketData.PAYMENT_PLATFORM,
                RAZ_SIGNATURE: insertTicketData.RAZ_SIGNATURE,
                RAZ_ORDER_ID: insertTicketData.RAZ_ORDER_ID,
                IGSTPrice: insertTicketData.IGSTPrice,
                SGSTPrice: insertTicketData.SGSTPrice,
                CGSTPrice: insertTicketData.CGSTPrice,
                BOOKING_FEE_TYPE: insertTicketData.BOOKING_FEE_TYPE,
                BOOKING_FEE: insertTicketData.BOOKING_FEE,
                USER_TYPE: insertTicketData.USER_TYPE,
                TICKET_TYPE: insertTicketData.TICKET_TYPE,
                RESERVE_TICKET_NOS: insertTicketData.RESERVE_TICKET_NOS,
                BOOKING_DATE_START: insertTicketData.BOOKING_DATE_START,
                BOOKING_DATE_END: insertTicketData.BOOKING_DATE_END,
                CHECK_DATE_START: insertTicketData.CHECK_DATE_START,
                EARLY_ACCESS_DATE: insertTicketData.EARLY_ACCESS_DATE,
                TOTAL_BOOKING_FEE: insertTicketData.TOTAL_BOOKING_FEE,
                EVENT_SCHEDULE_DETAILS_ID: insertTicketData.EVENT_SCHEDULE_ID,
                ADDITIONAL_USER_NAME: insertTicketData.ADDITIONAL_USER_NAME,
                ADDITIONAL_MOBILE_NO: insertTicketData.ADDITIONAL_MOBILE_NO,
                ADDITIONAL_EMAIL_ID: insertTicketData.ADDITIONAL_EMAIL_ID,
                DISCOUNT_TYPE: insertTicketData.DISCOUNT_TYPE,
                DISCOUNT_AMOUNT: insertTicketData.TOTAL_DISCOUNT_RECIVED,
                DISCOUNT_VALUE: insertTicketData.DISCOUNT_VALUE,
                PLAN_ID: insertTicketData.PLAN_ID,
                PLAN_NAME: insertTicketData.NAME,
                DISCOUNT_TICKETS: insertTicketData.discountedTickets,
                EVENT_NAME: insertTicketData.EVENT_NAME,
                EVENT_TICKET_BOOKING_ID: insertTicketData.EVENT_TICKET_BOOKING_ID,
                BOOKING_DATA: JSON.stringify(insertTicketData.bookings.map(b => ({ SECTION_NAME: b.SECTION_NAME, NO_OF_TICKETS: b.NO_OF_TICKETS }))),
                EXTRA_INFORMATION_DATA: insertTicketData.EXTRA_INFORMATION_DATA,
                VENUE_NAME: insertTicketData.VENUE_NAME,
                SEAT_IDS: insertTicketData.SEAT_IDS,
            };

            const bookingInsert = await mm.executeDMLPromise(`INSERT INTO user_ticket_booking SET ?`, [bookingMasterDoc], "supportKey", connection);
            const BOOKING_ID = bookingInsert.insertId;

            await mm.executeDMLPromise(`UPDATE booking_cart_master SET BOOKING_STATUS = ?, CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ? WHERE RAZ_ORDER_ID = ? AND EVENT_TICKET_BOOKING_ID = ?`, [STATUS, systemDate, insertTicketData.TRANSACTION_ID, insertTicketData.RAZ_ORDER_ID, insertTicketData.EVENT_TICKET_BOOKING_ID], "supportKey", connection);

            const insertQuery = `INSERT INTO event_ticket_booking_details (TICKET_BOOKING_EVENT_ID, USER_ID, USER_TYPE, SEAT_NUMBERS, AMOUNT, SECTION_NAME, EVENT_ID, BOOKING_DATETIME, BOOKING_CODE, NO_OF_TICKETS) VALUES ?`;

            await mm.executeQueryAsync(insertQuery, [bookingValues], "supportKey");

            if (insertTicketData.IS_PLAN_USED) {
                
                await addPlanBenfits(insertTicketData.RESERVE_TICKET_NOS, insertTicketData.TOTAL_DISCOUNT_RECIVED, insertTicketData.USER_ID, insertTicketData.PLAN_ID, insertTicketData.EVENT_NAME, insertTicketData.EVENT_SCHEDULE_ID, insertTicketData.EVENT_ID, insertTicketData.SHOW_DATE, insertTicketData.SHOW_TIME, insertTicketData.VENUE_NAME, insertTicketData.VENUE_CITY_NAME, insertTicketData.EVENT_TICKET_BOOKING_ID, insertTicketData.HOSTING_TYPE, insertTicketData.VENUE_ID, insertTicketData.discountedTickets, insertTicketData.EVENT_IMAGE, connection, "supportKey");
            
            }

            if (insertTicketData.IS_COUPON_USED) {
            
                await addCouponDetails(insertTicketData.COUPON_DETAILS, insertTicketData.BOOKING_ID, connection, "supportKey");
            
            }

            await generateTicketPDF(
                insertTicketData.EVENT_NAME, insertTicketData.VENUE_NAME, `${insertTicketData.SHOW_DATE} ${insertTicketData.SHOW_TIME}`, insertTicketData.SHOW_DATE, insertTicketData.SHOW_TIME,
                generateSectionTicketSummary(insertTicketData.bookings), insertTicketData.finalAmount, code, systemDate, BOOKING_ID,
                insertTicketData.totalPrice, insertTicketData.totalTaxPrice, insertTicketData.USER_EMAIL, insertTicketData.USER_NAME, insertTicketData.USER_MOBILE, insertTicketData.AGE_GROUP,
                insertTicketData.TERMS_CONDITIONS, insertTicketData.USER_ID, insertTicketData.ADDITIONAL_MOBILE_NO, numSeats, insertTicketData.IS_MEMBER,
                insertTicketData.TRANSACTION_ID, insertTicketData.EVENT_ID, insertTicketData.ADDITIONAL_USER_NAME, insertTicketData.ADDITIONAL_EMAIL_ID, connection, "supportKey"
            );

            for (const seatId of seatIdsArray) {

                await mm.executeDMLPromise(`UPDATE charted_seat_layout SET S_IB = 'B', S_U = ? WHERE id = ? AND EVENT_TICKET_BOOKING_ID = ?`, [insertTicketData.TEMP_UNIQUE_ID, seatId, insertTicketData.bookings[0].TICKET_BOOKING_EVENT_ID], "supportKey", connection);

            }
            await addMemberLogs(insertTicketData.USER_ID, "event ticket booking", `Booked Event Ticket Successfully for Event ${insertTicketData.EVENT_NAME}`, "Success", null, insertTicketData.EVENT_ID, insertTicketData.EVENT_SCHEDULE_ID, insertTicketData.VENUE_ID, connection, "supportKey");

            await mm.executeDMLPromise(`UPDATE temprory_hold_seats SET STATUS = ? WHERE TEMP_UNIQUE_ID = ? AND EVENT_TICKET_BOOKING_ID = ? AND HOSTING_TYPE = ? and SESSION_ID = ?`, [STATUS, insertTicketData.TEMP_UNIQUE_ID, insertTicketData.EVENT_TICKET_BOOKING_ID, insertTicketData.HOSTING_TYPE, insertTicketData.SESSION_ID], "supportKey", connection);

            await mm.commitConnectionAwait(connection);

            console.log("Booking confirmed, with booking code: ", code);

            return res.status(200).json({
                "code": 200,
                "message": `Booking is confirmed for Order Id: ${RAZ_ORDER_ID}`,
                "Booking_Code": code
            });

        }

    } catch (error) {
        console.error("❌ Error in addTicketBookingDetails:", error);
        await mm.rollbackConnectionAwait(connection);
        return res.status(500).json({
            "code": 500,
            "message": `Internal Server Error...`,
        });
    } finally {
        if (connection && typeof connection.end === 'function') {
            connection.end(err => {
                if (err) console.error('Error ending connection:', err);
            });
        }
    }
}


exports.reissueTicket = async (req, res) => {

    const connection = await mm.openConnectionAwait()

    try {

        const systemDate = mm.getSystemDate();

        const RAZ_ORDER_ID = req.body.RAZ_ORDER_ID;
        const MEMBER_ID = req.body.MEMBER_ID;
        const EVENT_TICKET_BOOKING_ID = req.body.EVENT_TICKET_BOOKING_ID;

        if (!RAZ_ORDER_ID) {
            await mm.rollbackConnectionAwait(connection);
            return res.status(404).json({
                "code": 404,
                "message": "Missing RAZ_ORDER_ID"
            });
        }

        const getCartData = await mm.executeDMLPromise(`SELECT * FROM booking_cart_master WHERE RAZ_ORDER_ID = ? and MEMBER_ID = ? and EVENT_TICKET_BOOKING_ID = ?`, [RAZ_ORDER_ID, MEMBER_ID, EVENT_TICKET_BOOKING_ID], req.headers['supportkey'], connection);

        if (!getCartData.length) {
            console.error("No booking found for ORDER_ID:", RAZ_ORDER_ID);
            await mm.rollbackConnectionAwait(connection);
            return res.status(404).json({
                "code": 404,
                "message": "No booking found",
                "orderId": RAZ_ORDER_ID
            });
        }

        const booking = getCartData[0];

        const getEventTicketData = await mm.executeDMLPromise(`SELECT * FROM event_ticket_booking WHERE ID = ?`, [EVENT_TICKET_BOOKING_ID], req.headers['supportkey'], connection);
        const venue = await VenueMaster.findById(getEventTicketData[0].VENUE_ID);
        if (venue.HOSTING_TYPE == 'C') {

            const addTicketBody = JSON.parse(booking.ADD_TICKET_BOOKING_BODY);

            const SEAT_IDS = addTicketBody.SEAT_IDS
                ? addTicketBody.SEAT_IDS.split(",")
                : '';


            const getChartedData = await mm.executeDMLPromise(`SELECT ID,CONCAT(SN,'-',R_RN,S_N)SEAT_NUMBER FROM charted_seat_layout WHERE ID IN (?) AND S_IB<>'A' `, SEAT_IDS, req.headers['supportkey'], connection);
            if (getChartedData.length > 0) {
                const seatNumbers = getChartedData.map(item => item.SEAT_NUMBER).join(", ");
                await mm.commitConnectionAwait(connection);
                return res.status(200).json({
                    "code": 401,
                    "message": "Ticket Already booked or in process",
                    "SEAT_NUMBERS":seatNumbers
                });
            }
        } else {
            const getCartBookingData = await mm.executeDMLPromise(`SELECT SECTION_NAME,NO_OF_SEATS FROM booking_cart_details WHERE BOOKING_CART_ID=? `, [booking.ID], req.headers['supportkey'], connection);
            let conditions = getCartBookingData.map(req =>
                `(SEAT_TYPE_NAME = '${req.SECTION_NAME}' AND AVAILABLE_SEATS >= ${req.NO_OF_SEATS})`
            );

            const whereClause = conditions.join(" OR ");
            const getUncharttedsData = await mm.executeDMLPromise(`SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ? AND (${whereClause})`, [EVENT_TICKET_BOOKING_ID], req.headers['supportkey'], connection);
            if (getUncharttedsData.length != getCartBookingData.length) {
                await mm.commitConnectionAwait(connection);
                return res.status(200).json({
                    "code": 401,
                    "message": "Ticket Already booked or in process",
                });
            }
        }



        if (booking.BOOKING_STATUS === "B") {
            await mm.commitConnectionAwait(connection);
            return res.status(200).json({
                "code": 200,
                "message": "Ticket already issued",
                "orderId": RAZ_ORDER_ID
            });
        }

        const payments = await razorpay.orders.fetchPayments(RAZ_ORDER_ID);

        if (!payments.items || payments.items.length === 0) {
            await mm.commitConnectionAwait(connection);
            return res.status(300).json({
                "code": 300,
                "message": "No payments found",
                "orderId": RAZ_ORDER_ID
            });
        }

        const payment = payments.items[0];
        const paymentId = payment.id;
        const paymentStatus = payment.status;
        const responseData = JSON.stringify(payment);
        const responseCode = payment.error_code || null;
        const reason = payment.error_description || null;
        var eventType = "";

        let TRANSACTION_STATUS = "";
        let RESPONSE_MESSAGE = "";

        if (paymentStatus === "captured") {

            eventType = "success";
            TRANSACTION_STATUS = "Success";
            RESPONSE_MESSAGE = "Transaction success";

            await addreissueTicketPaymentTransactions(eventType, booking.PAYMENT_TRANSACTION_BODY, paymentId, TRANSACTION_STATUS, responseData, responseCode, RESPONSE_MESSAGE, systemDate, RAZ_ORDER_ID, booking.ADD_TICKET_BOOKING_BODY, req, res, connection);

        } else if (paymentStatus === "failed") {

            eventType = "failed";
            TRANSACTION_STATUS = "Failed";
            RESPONSE_MESSAGE = "Transaction failed";

            var updateFailCart = await mm.executeDMLPromise(`UPDATE booking_cart_master SET BOOKING_STATUS = 'F' , CART_UPDATE_DATETIME = ?, TRANSACTION_ID = ?, REASON = ? WHERE RAZ_ORDER_ID = ? AND MEMBER_ID = ? and EVENT_TICKET_BOOKING_ID = ?`, [systemDate, paymentId, reason, RAZ_ORDER_ID, MEMBER_ID, EVENT_TICKET_BOOKING_ID], req.headers['supportkey'], connection)

            console.log(`Booking marked as F (failed) for ORDER_ID: ${RAZ_ORDER_ID}`);

            TRANSACTION_STATUS = "Failed";
            RESPONSE_MESSAGE = "Transaction Failed";

            await addreissueTicketPaymentTransactions(eventType, booking.PAYMENT_TRANSACTION_BODY, paymentId, TRANSACTION_STATUS, responseData, responseCode, RESPONSE_MESSAGE, systemDate, RAZ_ORDER_ID, booking.ADD_TICKET_BOOKING_BODY, req, res, connection);

        } else {
            await mm.rollbackConnectionAwait(connection);
            return res.status(404).json({
                "code": 404,
                "message": "Payment not captured yet",
                "orderId": RAZ_ORDER_ID, paymentStatus
            });
        }

    } catch (error) {
        console.error("error in reissue ticket:", error);

        await mm.rollbackConnectionAwait(connection);

        return res.status(500).json({
            "code": 500,
            "message": "Internal server error",
        });
    }
};