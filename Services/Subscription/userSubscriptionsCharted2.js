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
        USER_ID, PLAN_ID, TICKETS_CHARTED, EVENT_DETAILS_ID, EVENT_DETAIL_ID, VENUE_STATE_ID, HOISTING_TYPE, USER_RESERVED_TICKET_COUNT, NO_OF_SEATS,
        SEAT_NUMBERS, SEAT_IDS, TEMP_UNIQUE_ID, SESSION_ID, EVENT_TICKET_BOOKING_ID
    } = req.body;

    if (!USER_ID || !PLAN_ID || !Array.isArray(TICKETS_CHARTED) || TICKETS_CHARTED.length === 0) {
        console.log("❌ Missing required parameters.");
        return res.status(400).json({
            code: 400,
            message: "Required parameters are missing."
        });
    }
    try {
        const seatIdsArray = SEAT_IDS.split(",").map((id) => id.trim()).filter(Boolean);
        const connection = mm.openConnection()
        const scheduledEventSubscriptionPlanData = await scheduledEventSubscriptionPlan
            .findOne({ EVENT_SCHEDULE_DETAILS_ID: EVENT_DETAIL_ID, SUBSCRIPTION_PLAN_ID: PLAN_ID })
            .select(" _id NO_OF_RESERVED_SEATS USED_QUOTA")

        console.log("Scheduled Event Subscription Plan Data:", scheduledEventSubscriptionPlanData);
        if (!scheduledEventSubscriptionPlanData || scheduledEventSubscriptionPlanData.length === 0) {
            mm.rollbackConnection(connection);
            return res.status(400).json({ code: 400, message: "No subscription plan found for this event." });
        }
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
                    }
                }

                const finalPrice = TOTAL_PRICE - totalDiscount + totalBookingFee + SGSTPrice + CGSTPrice + IGSTPrice;
                const availableReservedSeatsByPlan = Math.min(
                    reserSeatsByPlan,
                    reservedTicketsAllowed
                );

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
                    USER_RESERVED_TICKET_COUNT,
                    IS_RESERVED_TICKETS,
                    availableReservedSeatsByPlan,
                    NO_OF_SEATS,
                    SEAT_IDS,
                    TEMP_UNIQUE_ID,
                    MEMBERSHIP_ID,
                    connection,
                    SESSION_ID,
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
                                updatedLayout = typeof updatedLayout === 'string' ? JSON.parse(JSON.stringify(updatedLayout)) : JSON.stringify(updatedLayout);
                                return res.status(200).json({
                                    code: 300,
                                    message: "The selected plan has reached its booking limit. Please select another plan.",
                                    data: updatedLayout
                                });
                            } else if (errmessage === "HSE") {
                                updatedLayout = typeof updatedLayout === 'string' ? JSON.parse(JSON.stringify(updatedLayout)) : JSON.stringify(updatedLayout);
                                return res.status(200).json({
                                    code: 300,
                                    message: "You have already used plan for this event.",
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
        });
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
        let allocationDataForTransactions = {};
        let allocatedReservedCount = 0;
        let allocatedRegularCount = 0;

        // Initialize ticket flags
        expandedTickets.forEach(ticket => {
            ticket.IS_RESERVED = availableReservedSeatsByPlan > 0
                ? ticket.IS_RESERVED && IS_RESERVED_TICKETS === 1
                : false;
            ticket.SECTION_NAME = ticket.SECTION_NAME || ticket.TYPE || 'General Admission';
        });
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

        const existingHoldSeats = await mm.executeQueryAsync(`select count(*) as cnt from temprory_hold_seats where EVENT_TICKET_BOOKING_ID = ?  and USER_ID = ? and STATUS = 'M'`, [EVENT_TICKET_BOOKING_ID, USER_ID], supportKey)
        const seatCount = existingHoldSeats[0]?.cnt || 0;
        if (seatCount > 0) {
            // const newlayout = await mm.executeQueryAsync(`SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey);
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
            const seatIdsArray = SEAT_NUMBERS.split(",").map((id) => id.trim()).filter(Boolean);
            let finalLayouts
            mm.executeDML(
                `UPDATE charted_seat_layout SET S_IB='P', S_U=? WHERE id IN (${seatIdsArray.map(() => "?").join(",")})`,
                [TEMP_UNIQUE_ID, ...seatIdsArray], supportKey, connection,
                async (error, updateRes) => {
                    if (error) {
                        mm.rollbackConnection(connection);
                        console.log("❌ Error inserting into temprory_hold_seats:", error);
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
                                        entry.regular,
                                        entry.sectionName,
                                        HOSTING_TYPE,
                                        "C",
                                    ]);
                                    let updatedLayouts = "";
                                    if (transactionRecords.length > 0) {
                                        const placeholders = transactionRecords.map(() => '(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').join(',');
                                        const flatParams = transactionRecords.flat();
                                        try {
                                            const rows = await mm.executeQueryAsync(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [EVENT_TICKET_BOOKING_ID], supportKey)
                                            updatedLayouts = rows
                                        } catch (error) {
                                            console.error("Error in getChartedSeatLayout API:", error);
                                            return res.send({ code: 400, message: "Internal server error" });
                                        }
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
                                                        .findOne({ EVENT_SCHEDULE_DETAILS_ID: EVENT_DETAIL_ID, SUBSCRIPTION_PLAN_ID: PLAN_ID })
                                                        .select(" _id NO_OF_RESERVED_SEATS USED_QUOTA");

                                                    if (!scheduledEventSubscriptionPlanData2 || scheduledEventSubscriptionPlanData2.length === 0) {
                                                        mm.rollbackConnection(connection);
                                                    }
                                                    // console.log("?????????????????????????Scheduled Event Subscription Plan Data:", scheduledEventSubscriptionPlanData2);
                                                    if ((scheduledEventSubscriptionPlanData2.USED_QUOTA + allocatedReservedCount) > scheduledEventSubscriptionPlanData2.NO_OF_RESERVED_SEATS && allocatedRegularCount <= 0) {
                                                        // updatedLayouts = JSON.stringify(finalLayouts)
                                                        mm.rollbackConnection(connection);
                                                        return callback(null, {
                                                            updatedLayout: JSON.stringify(finalLayouts),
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
                                                        await scheduledEventSubscriptionPlan.updateOne(
                                                            {
                                                                SUBSCRIPTION_PLAN_ID: PLAN_ID,
                                                                EVENT_SCHEDULE_DETAILS_ID: EVENT_DETAIL_ID
                                                            },
                                                            { $inc: { USED_QUOTA: allocatedReservedCount } }
                                                        );
                                                        mm.commitConnection(connection);
                                                        return callback(null, {
                                                            updatedLayout: JSON.stringify(finalLayouts),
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
                                        );
                                    } else {
                                        updatedLayouts = "";
                                        mm.rollbackConnection(connection);
                                        return callback(null, {
                                            updatedLayout: JSON.stringify(finalLayouts),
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
                })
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