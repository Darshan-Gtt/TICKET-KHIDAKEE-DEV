const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const scheduledEventSubscriptionPlan = require("../../models/scheduledEventSubscriptionPlan");
const path = require('path')
const fs = require('fs')
const pdf = require('html-pdf');
const CryptoJS = require('crypto-js')

const applicationkey = process.env.APPLICATION_KEY;
const supportKey = "supportKey";

exports.chartedUserSubscriptionUsage = async (req, res) => {
    const {
        USER_ID, PLAN_ID, EVENT_DETAIL_ID, VENUE_STATE_ID, HOISTING_TYPE, USER_RESERVED_TICKET_COUNT, NO_OF_SEATS,
        SEAT_IDS, TEMP_UNIQUE_ID, SESSION_ID, EVENT_TICKET_BOOKING_ID
    } = req.body;

    if (!USER_ID || !PLAN_ID) {
        console.log("❌ Missing required parameters.");
        return res.status(400).json({
            code: 400,
            message: "Required parameters are missing."
        });
    }
    try {
        const connection = mm.openConnection()
        const scheduledEventSubscriptionPlanData = await scheduledEventSubscriptionPlan
            .findOne({ EVENT_SCHEDULE_DETAILS_ID: EVENT_DETAIL_ID, SUBSCRIPTION_PLAN_ID: PLAN_ID })
            .select(" _id NO_OF_RESERVED_SEATS USED_QUOTA")

        console.log("Scheduled Event Subscription Plan Data:", scheduledEventSubscriptionPlanData);
        if (!scheduledEventSubscriptionPlanData || scheduledEventSubscriptionPlanData.length === 0) {
            mm.rollbackConnection(connection);
            return res.status(400).json({ code: 400, message: "No subscription plan found for this event." });
        }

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
        let grouped = validateSeats.reduce((acc, item) => {
            if (!acc[item.SN]) acc[item.SN] = [];
            acc[item.SN].push(item);
            return acc;
        }, {});

        var TICKETS_CHARTED = Object.entries(grouped).map(([type, seats]) => ({
            SEAT_NUMBERS: seats.map(s => ({
                price: parseFloat(s.S_SP),
                booking_fee_type: s.BT,
                booking_fee: parseFloat(s.BF),
                is_reserved: s.S_PR
            })),
            TYPE: type,
            QUANTITY: seats.length
        }));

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

        const MEMBERSHIP_ID = scheduledEventSubscriptionPlanData._id
        const reserSeatsByPlan = (scheduledEventSubscriptionPlanData.NO_OF_RESERVED_SEATS || 0) - (scheduledEventSubscriptionPlanData.USED_QUOTA || 0);

        let expandedTickets = [];
        const userReservedCount = USER_RESERVED_TICKET_COUNT || 0;
        const reservedTicketsAllowed = Math.max(0, 2 - userReservedCount);
        let reservedCount = 0;

        if (userReservedCount >= 2) {
            mm.rollbackConnection(connection);
            return res.status(200).json({
                code: 300,
                message: "You have already reserved 2 tickets. No more reservations allowed. Please book regular tickets."
            });
        }

        let requestedReservedCount = 0;
        for (const ticket of TICKETS_CHARTED) {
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

        for (const ticket of TICKETS_CHARTED) {
            for (const seat of ticket.SEAT_NUMBERS) {
                const isReserved = seat.is_reserved && reservedCount < reservedTicketsAllowed;
                if (isReserved) reservedCount++;

                expandedTickets.push({
                    PRICE: parseFloat(seat.price || 0),
                    BOOKING_FEE: parseFloat(seat.booking_fee || 0),
                    IS_RESERVED: isReserved,
                    BOOKING_FEE_TYPE: seat.booking_fee_type,
                    SECTION_NAME: seat.section_name || 'General Admission',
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
                    const hasReservedTickets = TICKETS_CHARTED.some(ticket =>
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
                    }
                }

                const finalPrice = TOTAL_PRICE - totalDiscount + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice;
                const totTax = SGSTPrice + CGSTPrice + IGSTPrice;
                const availableReservedSeatsByPlan = Math.min(
                    reserSeatsByPlan,
                    reservedTicketsAllowed
                );

                let CART_MASTER_INFO = {
                    NO_OF_SEATS: NO_OF_SEATS,
                    CART_AMOUNT: parseFloat(TOTAL_PRICE || 0),
                    TOTAL_BASE_AMOUNT: parseFloat(finalPrice || 0),
                    TOTAL_BOOKING_FEE: parseFloat(totalBookingFee || 0),
                    TOTAL_TAX: parseFloat(totTax || 0)
                };

                updateSeatLayoutForCharted(
                    expandedTickets,
                    EVENT_TICKET_BOOKING_ID,
                    EVENT_DETAIL_ID,
                    HOISTING_TYPE,
                    PLAN_ID,
                    USER_ID,
                    totalDiscount,
                    finalPrice,
                    supportKey,
                    NO_OF_SEATS,
                    SEAT_IDS,
                    TEMP_UNIQUE_ID,
                    MEMBERSHIP_ID,
                    connection,
                    SESSION_ID,
                    CART_DETAILS_INFO,
                    CART_MASTER_INFO,
                    async (err, { updatedLayout, allocatedReservedCount, allocatedRegularCount, transactionEntries, mode, errmessage, reservedCountByType }) => {
                        if (err) {
                            console.error("❗ Error updating seat layout:", err);
                            return res.status(400).json({
                                code: 400,
                                message: "Internal server error.",
                                error: err.message
                            });
                        } else {
                            if (errmessage === "NMRS") {
                                return res.status(200).json({
                                    code: 300,
                                    message: "The selected plan has reached its booking limit. Please select another plan.",
                                    data: updatedLayout
                                });
                            } else if (errmessage === "HSE") {
                                return res.status(200).json({
                                    code: 300,
                                    message: "You have already used plan for this event.",
                                    data: updatedLayout
                                });
                            } else if (errmessage === "INVLD") {
                                return res.status(200).json({
                                    code: 300,
                                    message: "Some seats not found or invalid seat selection.",
                                    data: updatedLayout
                                });
                            } else if (errmessage === "ALBOOKED") {
                                return res.status(200).json({
                                    code: 300,
                                    message: "Some selected seats are already in process or booked.",
                                    data: updatedLayout
                                });
                            }
                            else {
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


async function updateSeatLayoutForCharted(
    expandedTickets,
    EVENT_TICKET_BOOKING_ID,
    EVENT_DETAIL_ID,
    HOSTING_TYPE,
    PLAN_ID,
    USER_ID,
    totalDiscount,
    finalPrice,
    supportKey,
    NO_OF_SEATS,
    SEAT_NUMBERS,
    TEMP_UNIQUE_ID,
    MEMBERSHIP_ID,
    connection,
    SESSION_ID,
    CART_DETAILS_INFO,
    CART_MASTER_INFO,
    callback
) {
    try {
        let isReseeredTicketConatin = false;
        let allocationDataForTransactions = {};
        let allocatedReservedCount = 0;
        let allocatedRegularCount = 0;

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

                const isReserved = ticket.IS_RESERVED === true || ticket.IS_RESERVED === 1;
                if (isReserved) {
                    isReseeredTicketConatin = true
                    allocatedReservedCount++;
                    allocationDataForTransactions[sectionName].reserved++;
                } else {
                    allocatedRegularCount++;
                    allocationDataForTransactions[sectionName].regular++;
                }
            }
        }

        const existingHoldSeats = await mm.executeQueryAsync(`select count(*) as cnt from temprory_hold_seats where EVENT_TICKET_BOOKING_ID = ?  and USER_ID = ? and STATUS = 'M'`, [EVENT_TICKET_BOOKING_ID, USER_ID], supportKey)
        const seatCount = existingHoldSeats[0]?.cnt || 0;
        if (seatCount > 0) {
            mm.rollbackConnection(connection);
            return callback(null, {
                updatedLayout: {},
                allocatedReservedCount: 0,
                allocatedRegularCount: 0,
                transactionEntries: {},
                mode: "C",
                errmessage: "HSE",
                reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                    TYPE: type,
                    RESERVED_COUNT: 0
                }))
            });
        } else {
            //Update the seat layout for charted events
            let finalLayouts
            const seatIdsArray = SEAT_NUMBERS.split(",").map((id) => id.trim()).filter(Boolean);
            mm.executeDML(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ? AND id IN (${seatIdsArray.map(() => '?').join(',')})`,
                [EVENT_TICKET_BOOKING_ID, ...seatIdsArray], supportKey, connection,
                async (error, resultsCheckP) => {
                    if (error) {
                        mm.rollbackConnection(connection);
                        console.log("❌ Error inserting into temprory_hold_seats:", error);
                    } else {
                        try {
                            const rows = await mm.executeQueryAsync(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey)
                            finalLayouts = rows
                        } catch (error) {
                            console.error("Error in getChartedSeatLayout API:", error);
                            return res.send({ code: 400, message: "Internal server error" });
                        }
                        if (!resultsCheckP || resultsCheckP.length !== seatIdsArray.length) {
                            mm.rollbackConnection(connection);
                            return callback(null, {
                                updatedLayout: finalLayouts,
                                allocatedReservedCount: 0,
                                allocatedRegularCount: 0,
                                transactionEntries: {},
                                mode: "C",
                                errmessage: "INVLD",
                                reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                                    TYPE: type,
                                    RESERVED_COUNT: 0
                                }))
                            });
                        } else if (resultsCheckP.length > 0) {
                            // Check if any seat is already booked or held by another user
                            const alreadyBookedSeats = resultsCheckP.filter(seat =>
                                (seat.S_U !== TEMP_UNIQUE_ID && seat.S_IB === 'P') || seat.S_IB === 'B'
                            );
                            if (alreadyBookedSeats.length > 0) {
                                mm.rollbackConnection(connection);
                                return callback(null, {
                                    updatedLayout: finalLayouts,
                                    allocatedReservedCount: 0,
                                    allocatedRegularCount: 0,
                                    transactionEntries: {},
                                    mode: "C",
                                    errmessage: "ALBOOKED",
                                    reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                                        TYPE: type,
                                        RESERVED_COUNT: 0
                                    }))
                                });
                            }
                            mm.executeDML(`UPDATE charted_seat_layout SET S_IB='P', S_U=? WHERE id IN (${seatIdsArray.map(() => "?").join(",")})`,
                                [TEMP_UNIQUE_ID, ...seatIdsArray], supportKey, connection,
                                async (error, updateRes) => {
                                    if (error) {
                                        mm.rollbackConnection(connection);
                                        console.log("❌ Error inserting into temprory_hold_seats:", error);
                                    } else {
                                        mm.executeDML(`INSERT INTO temprory_hold_seats (TEMP_UNIQUE_ID,EVENT_TICKET_BOOKING_ID,NO_OF_SEATS,SEAT_NUMBERS,STATUS,HOSTING_TYPE,MEMBERSHIP_ID,PLAN_ID,USER_ID,MEMBERSHIP_USED_COUNT,CREATED_DATETIME,IS_PLAN_USED,SESSION_ID,CART_MASTER_INFO,CART_DETAILS_INFO)VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                                            [TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID, NO_OF_SEATS, SEAT_NUMBERS, 'M', HOSTING_TYPE, MEMBERSHIP_ID.toString(), PLAN_ID, USER_ID, allocatedReservedCount, mm.formatedSystemDate(), true, SESSION_ID, JSON.stringify(CART_MASTER_INFO), JSON.stringify(CART_DETAILS_INFO),],
                                            supportKey, connection,
                                            async (error, updateRes) => {
                                                if (error) {
                                                    mm.rollbackConnection(connection);
                                                    console.log("❌ Error inserting into temprory_hold_seats:", error);
                                                } else {
                                                    const transactionRecords = Object.values(allocationDataForTransactions).map(entry => [
                                                        PLAN_ID, USER_ID, totalDiscount.toFixed(2), finalPrice.toFixed(2), mm.getSystemDate(), 1, null, "P", entry.reserved, EVENT_TICKET_BOOKING_ID, entry.regular, entry.sectionName, HOSTING_TYPE, "C"]);
                                                    if (transactionRecords.length > 0) {
                                                        const placeholders = transactionRecords.map(() => '(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').join(',');
                                                        const flatParams = transactionRecords.flat();
                                                        try {
                                                            const rows = await mm.executeQueryAsync(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey)
                                                            finalLayouts = rows
                                                        } catch (error) {
                                                            console.error("Error in getChartedSeatLayout API:", error);
                                                            return res.send({ code: 400, message: "Internal server error" });
                                                        }
                                                        mm.executeDML(`INSERT INTO plan_transactions (PLAN_ID, MEMBER_ID, DISCOUNT_AMOUNT, TOTAL_AMOUNT, USED_DATETIME, CLIENT_ID, REMOVED_DATETIME, STATUS, RESERVERED_SEAT, EVENT_TICKETBOOKING_ID, REGULAR_TICKET, SECTION_NAME, HOSTING_TYPE, RESERVER_MODE) VALUES ${placeholders}`,
                                                            flatParams,
                                                            supportKey, connection,
                                                            async (error, updateRes) => {
                                                                if (error) {
                                                                    mm.rollbackConnection(connection);
                                                                    console.log("❌ Error inserting into plan_transactions:", error);
                                                                } else {
                                                                    const scheduledEventSubscriptionPlanData2 = await scheduledEventSubscriptionPlan
                                                                        .findOne({ EVENT_SCHEDULE_DETAILS_ID: EVENT_DETAIL_ID, SUBSCRIPTION_PLAN_ID: PLAN_ID })
                                                                        .select(" _id NO_OF_RESERVED_SEATS USED_QUOTA");

                                                                    if (!scheduledEventSubscriptionPlanData2 || scheduledEventSubscriptionPlanData2.length === 0) {
                                                                        mm.rollbackConnection(connection);
                                                                    }

                                                                    if ((scheduledEventSubscriptionPlanData2.USED_QUOTA + allocatedReservedCount) > scheduledEventSubscriptionPlanData2.NO_OF_RESERVED_SEATS) {
                                                                        // updatedLayouts = JSON.stringify(finalLayouts)
                                                                        mm.rollbackConnection(connection);
                                                                        return callback(null, {
                                                                            updatedLayout: finalLayouts,
                                                                            allocatedReservedCount: 0,
                                                                            allocatedRegularCount: 0,
                                                                            transactionEntries: {},
                                                                            mode: "C",
                                                                            errmessage: "NMRS",
                                                                            reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                                                                                TYPE: type,
                                                                                RESERVED_COUNT: 0
                                                                            }))
                                                                        });
                                                                    } else {

                                                                        if (isReseeredTicketConatin == true && allocatedRegularCount > 0 && (scheduledEventSubscriptionPlanData2.USED_QUOTA + allocatedReservedCount) > scheduledEventSubscriptionPlanData2.NO_OF_RESERVED_SEATS) {
                                                                            mm.rollbackConnection(connection);
                                                                            return callback(null, {
                                                                                updatedLayout: finalLayouts,
                                                                                allocatedReservedCount: 0,
                                                                                allocatedRegularCount: 0,
                                                                                transactionEntries: {},
                                                                                mode: "C",
                                                                                errmessage: "NMRS",
                                                                                reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                                                                                    TYPE: type,
                                                                                    RESERVED_COUNT: 0
                                                                                }))
                                                                            });
                                                                        } else {

                                                                            if (isReseeredTicketConatin == true) {
                                                                                await scheduledEventSubscriptionPlan.updateOne(
                                                                                    {
                                                                                        SUBSCRIPTION_PLAN_ID: PLAN_ID,
                                                                                        EVENT_SCHEDULE_DETAILS_ID: EVENT_DETAIL_ID
                                                                                    },
                                                                                    { $inc: { USED_QUOTA: allocatedReservedCount } }
                                                                                );
                                                                            }
                                                                            mm.commitConnection(connection);
                                                                            return callback(null, {
                                                                                updatedLayout: finalLayouts,
                                                                                allocatedReservedCount,
                                                                                allocatedRegularCount,
                                                                                transactionEntries: allocationDataForTransactions,
                                                                                mode: "C",
                                                                                errmessage: "",
                                                                                reservedCountByType: Object.entries(allocationDataForTransactions).map(([type, data]) => ({
                                                                                    TYPE: type,
                                                                                    RESERVED_COUNT: data.reserved
                                                                                }))
                                                                            });
                                                                        }
                                                                    }
                                                                }
                                                            }
                                                        );
                                                    } else {
                                                        updatedLayouts = "";
                                                        mm.rollbackConnection(connection);
                                                        return callback(null, {
                                                            updatedLayout: finalLayouts,
                                                            allocatedReservedCount: 0,
                                                            allocatedRegularCount: 0,
                                                            transactionEntries: {},
                                                            mode: "C",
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
                            )
                        }
                    }
                }
            )
        }
    } catch (error) {
        console.error("❌ Critical Error updating seat layout:", error);
        mm.rollbackConnection(connection);
        if (!callback.called) {
            callback.called = true;
            callback(error);
        }
    }
}