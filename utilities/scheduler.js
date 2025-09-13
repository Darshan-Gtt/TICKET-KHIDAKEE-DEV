var scheduler = require('node-schedule');
const mm = require('../utilities/globalModule');
const db = require('../utilities/globalModule');
const fs = require('fs')
const async = require('async');
const Razorpay = require('razorpay');
const scheduledEventSubscriptionPlan = require("../models/scheduledEventSubscriptionPlan");
const mongoose = require('mongoose');
var formatedDate = mm.formatedSystemDate();

const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET

});

exports.schedulerJob = (req, res) => {
    try {
        console.log("scheduler started");
        var j = scheduler.scheduleJob(" */1 * * * *", getSchedulerMaster);
    } catch (error) {
        console.log(error);
    }
}

var log = "schedularLog";

function getSchedulerMaster11() {
    try {

        var systemdate = mm.getSystemDate();
        var dateTime = systemdate.toString().split(' ');
        var todayDate = new Date(systemdate);

        var dayName = todayDate.toString().split(' ')[0];
        var date = dateTime[0].split('-');
        var time = dateTime[1].split(':');

        var dhours = ("0" + todayDate.getHours()).slice(-2) + ':00:00';

        var dmin = '00:' + ("0" + todayDate.getMinutes()).slice(-2) + ':' + ("0" + todayDate.getSeconds()).slice(-2);
        var dsec = '00:' + '00:' + ("0" + todayDate.getSeconds()).slice(-2);


        var query = `select * from view_scheduler_master where  STATUS = 'A' AND ((REPEAT_MODE = 'C' AND REPEAT_DATA = '${dateTime[1]}') or (REPEAT_MODE = 'H' AND REPEAT_DATA = '${dateTime[1]}') or (REPEAT_MODE = 'N' AND REPEAT_DATA = '${dateTime[1]}') or (TIME = '${dateTime[1]}' AND ( (REPEAT_MODE = 'D') OR (REPEAT_MODE = 'W' AND REPEAT_DATA ='${dayName}') OR (REPEAT_MODE = 'M' AND REPEAT_DATA = '${date[2]}') OR (REPEAT_MODE = 'Y' AND REPEAT_DATA = '${date[1]}-${date[2]}') OR (REPEAT_MODE = 'S' AND REPEAT_DATA = '${dateTime[0]}'))))`;

        mm.executeQuery(query, log, (error, results) => {
            if (error) {
                console.log(error);
            }
            else {
                var timeObject = new Date(systemdate);
                var milliseconds = 60 * 1000; // 10 seconds = 10000 milliseconds
                timeObject = new Date(timeObject.getTime() + milliseconds);
                var hours = ("0" + timeObject.getHours()).slice(-2);

                // current minutes	
                var minutes = ("0" + timeObject.getMinutes()).slice(-2);

                // current seconds
                var seconds = ("0" + timeObject.getSeconds()).slice(-2);
                var curTime = hours + ":" + minutes + ":" + seconds;


                mm.executeQuery(`update scheduler_master set REPEAT_DATA = '${curTime}'  WHERE  REPEAT_MODE= 'N' AND STATUS ='A'`, log, (error, resultsUpdateIsFetched) => {
                    if (error) {
                        console.log("Error in last 1 : ", error);

                    }
                    else {
                        if (results.length > 0) {

                            for (let i = 0; i < results.length; i++) {
                                var record = results[i];
                                executeTask(record);
                            }
                        }
                        else {
                            console.log('No record');
                        }
                    }
                });
            }
        });
    } catch (error) {
        console.log(error);
    }
}

function getSchedulerMaster() {
    try {

        var systemdate = mm.getSystemDate();
        var dateTime = systemdate.toString().split(' ');
        var todayDate = new Date(systemdate);

        var dayName = todayDate.toString().split(' ')[0];
        var date = dateTime[0].split('-');
        var time = dateTime[1].split(':');

        var dhours = ("0" + todayDate.getHours()).slice(-2) + ':00:00';

        var dmin = '00:' + ("0" + todayDate.getMinutes()).slice(-2) + ':' + ("0" + todayDate.getSeconds()).slice(-2);
        var dsec = '00:' + '00:' + ("0" + todayDate.getSeconds()).slice(-2);


        var query = `select * from view_scheduler_master where  STATUS = 'A' AND ((REPEAT_MODE = 'C' AND REPEAT_DATA = '${dateTime[1]}') or (REPEAT_MODE = 'H' AND REPEAT_DATA = '${dateTime[1]}') or (REPEAT_MODE = 'N' AND REPEAT_DATA = '${dateTime[1]}') or (TIME = '${dateTime[1]}' AND ( (REPEAT_MODE = 'D') OR (REPEAT_MODE = 'W' AND REPEAT_DATA ='${dayName}') OR (REPEAT_MODE = 'M' AND REPEAT_DATA = '${date[2]}') OR (REPEAT_MODE = 'Y' AND REPEAT_DATA = '${date[1]}-${date[2]}') OR (REPEAT_MODE = 'S' AND REPEAT_DATA = '${dateTime[0]}'))))`;

        mm.executeQuery(query, log, (error, results) => {
            if (error) {
                console.log(error);
            }
            else {
                var timeObject = new Date(systemdate);
                var milliseconds = 60 * 1000; // 10 seconds = 10000 milliseconds
                timeObject = new Date(timeObject.getTime() + milliseconds);
                var hours = ("0" + timeObject.getHours()).slice(-2);

                // current minutes	
                var minutes = ("0" + timeObject.getMinutes()).slice(-2);

                // current seconds
                var seconds = ("0" + timeObject.getSeconds()).slice(-2);
                var curTime = hours + ":" + minutes + ":" + seconds;


                mm.executeQuery(`update scheduler_master set REPEAT_DATA = '${curTime}'  WHERE  REPEAT_MODE= 'N' AND STATUS ='A'`, log, (error, resultsUpdateIsFetched) => {
                    if (error) {
                        console.log("Error in last 1 : ", error);

                    }
                    else {
                        if (results.length > 0) {
                            for (let i = 0; i < results.length; i++) {
                                var record = results[i];
                                executeTask(record);
                            }
                        }
                        else {
                            console.log('No record');
                        }
                    }
                });
            }
        });
    } catch (error) {
        console.log(error);
    }
}

async function executeTask1111(data) {
    var supportKey = "schedular";
    var systemDate = mm.getSystemDate();

    switch (data.NOTIFICATION_TYPE_ID) {
        case 1:
            try {
                const pendingRefunds = await userTicketBooking.find({
                    IS_REFUNDED: 'P',
                    RAZ_REFUND_ID: { $ne: null }
                });

                if (pendingRefunds.length === 0) {
                    console.log('No pending refunds found.');
                    return;
                }

                const refundGroups = {};
                for (const booking of pendingRefunds) {
                    const refundId = booking.RAZ_REFUND_ID;
                    if (!refundGroups[refundId]) {
                        refundGroups[refundId] = [];
                    }
                    refundGroups[refundId].push(booking);
                }

                for (const [refundId, bookings] of Object.entries(refundGroups)) {
                    try {
                        const refundDetails = await razorpay.refunds.fetch(refundId);

                        let updatedStatus = 'P';
                        if (refundDetails.status === 'processed') updatedStatus = 'R';
                        else if (refundDetails.status === 'failed') updatedStatus = 'NR';

                        if (updatedStatus !== 'P') {
                            const updatePromises = bookings.map(booking =>
                                userTicketBooking.findByIdAndUpdate(
                                    booking._id,
                                    {
                                        $set: {
                                            IS_REFUNDED: updatedStatus,
                                            RAZ_REFUND_DATETIME: systemDate,
                                            REFUND_AMOUNT: refundDetails.amount / 100,
                                        }
                                    }
                                )
                            );
                            await Promise.all(updatePromises);
                            console.log(`Updated ${bookings.length} booking(s) for refund ID ${refundId} to status ${updatedStatus}`);
                        } else {
                            console.log(`No update needed for refund ID ${refundId}`);
                        }
                    } catch (err) {
                        console.error(`Error processing refund ID ${refundId}:`, err.message);
                    }
                }

                console.log('All pending refund statuses processed.');
            } catch (err) {
                console.error('Main query error:', err.message);
            }
            break;

        case 3:
            try {
                mm.executeQuery(`update scheduler_master set REPEAT_DATA = TIME(DATE_ADD(NOW(), INTERVAL 1 MINUTE)) WHERE  REPEAT_MODE= 'C' AND STATUS ='A'`, log, async (error, resultsUpdateIsFetched) => {
                    if (error) {
                        console.log("Error in last 1 : ", error);

                    }
                    else {
                        const thresholdTime = new Date(Date.now() - 10 * 60 * 1000);
                        const expiredSeats = await temporarySeats.find({
                            STATUS: 'P',
                            CREATED_DATETIME: { $lte: thresholdTime },
                            HOSTING_TYPE: 'C'

                        });

                        console.log("expiredSeats", expiredSeats)
                        for (let index = 0; index < expiredSeats.length; index++) {
                            const element = expiredSeats[index];
                            const eventTicketBookings = await eventTicketBooking.find({
                                _id: element.EVENT_TICKET_BOOKING_ID

                            });

                            var parsedSeatLayout = JSON.parse(eventTicketBookings[0].SEAT_LAYOUT_JSON);

                            const seatsindex2 = element.SEAT_NUMBERS.split(',');

                            for (var o = 0; o < seatsindex2.length; o++) {

                                var seatsindex = seatsindex2[o].split('-');
                                if (parsedSeatLayout[seatsindex[0]]['R'][seatsindex[1]]['ST'][seatsindex[2]]['IB'] = "P") {
                                    console.log("parsedSeatLayout[seatsindex[0]]['R'][seatsindex[1]]['ST'][seatsindex[2]]['IB']", parsedSeatLayout[seatsindex[0]]['R'][seatsindex[1]]['ST'][seatsindex[2]]['IB'] = "P")
                                    parsedSeatLayout[seatsindex[0]]['R'][seatsindex[1]]['ST'][seatsindex[2]]['IB'] = "A"
                                    parsedSeatLayout[seatsindex[0]]['R'][seatsindex[1]]['ST'][seatsindex[2]]['U'] = ""
                                }
                            }
                            const ticketBooking1 = await eventTicketBooking.findByIdAndUpdate({ _id: element.EVENT_TICKET_BOOKING_ID }, {
                                SEAT_LAYOUT_JSON: JSON.stringify(parsedSeatLayout),
                            });
                        }
                        const expiredSeatIds = expiredSeats.map(seat => seat._id);
                        await temporarySeats.deleteMany({ _id: { $in: expiredSeatIds } });
                        console.log("sucess")
                    }

                });
            } catch (err) {
                console.error('Main query error:', err.message);
            }
            break;

        case 4:
            try {
                mm.executeQueryData('SELECT * FROM coupon_transactions WHERE TIME(USED_DATETIME)<=TIME(NOW() - INTERVAL 10 MINUTE) AND IS_PAYMENT_DONE=0', [], supportKey, (deleteErr, deleteResult) => {
                    if (deleteErr) {
                        console.log("Error deleting coupon transaction:", deleteErr);
                    }
                    else {
                        async.eachSeries(deleteResult, function iteratorOverElems(element, inner_callback) {
                            mm.executeQueryData(`DELETE FROM coupon_transactions WHERE ID=?`, [element.ID], supportKey, (deleteErr, deleteResult) => {
                                if (deleteErr) {
                                    console.log("Error deleting coupon transaction:", deleteErr);
                                    inner_callback(deleteErr)
                                }
                                else {
                                    mm.executeQueryData(`UPDATE COUPON_MASTER SET CURRENT_USED_COUNT = GREATEST(CURRENT_USED_COUNT - ?, 0) WHERE ID = ?`, [element.TICKET_COUNT, element.COUPON_ID], supportKey, (updateErr, updateResult) => {
                                        if (updateErr) {
                                            console.log("Error updating coupon usage count:", updateErr);
                                            inner_callback(deleteErr)
                                        }
                                        else {
                                            inner_callback(null)
                                            console.log("sucess")
                                        }
                                    });
                                }
                            });
                        }, function subCb(error) {
                            if (error) {
                                console.log("error", error)
                            } else {
                                console.log("success")
                            }
                        });
                    }
                });
            } catch (err) {
                console.error('Main query error:', err.message);
            }
            break;

        case 5:
            try {
                mm.executeQueryData('select * FROM VIEW_user_subscriptions WHERE USAGE_COUNT=1 AND IS_MESSAGE_SEND<>1 ', [], supportKey, (error, Result) => {
                    if (error) {
                        console.log("Error deleting coupon transaction:", error);
                    }
                    else {
                        async.eachSeries(Result, function iteratorOverElems(element, inner_callback) {
                            mm.executeQueryData('UPDATE user_subscriptions SET IS_MESSAGE_SEND=1 WHERE ID=? ', [element.ID], supportKey, (error, Result) => {
                                if (error) {
                                    console.log("Error deleting coupon transaction:", error);
                                }
                                else {
                                    var CONTENTSID = 'HX67ae82d3b6204dd99ceac5ebbc681807'
                                    var BODY = JSON.stringify({
                                        '1': element.PLAN_NAME,
                                        '2': element.END_DATE
                                    })
                                    //mm.sendWASMS(element.MOBILE_NO, BODY, CONTENTSID, (error, result) => {
                                    //   if (error) {
                                    //       inner_callback(error)
                                    // }
                                    // else {
                                    //    inner_callback(null)
                                    // }   
                                    //})
                                    mm.sendDynamicEmail(10, element.ID, supportKey)
                                    inner_callback(null)

                                }
                            });

                        }, function subCb(error) {
                            if (error) {
                                console.log("error", error)
                            } else {
                                console.log("success")
                            }
                        });
                    }
                });
            } catch (err) {
                console.error('Main query error:', err.message);
            }
            break;

        case 6:
            try {
                const pendingRefunds = await userTicketBooking.find({
                    IS_REFUNDED: 'I',
                    RAZ_REFUND_ID: { $ne: null }
                });

                for (const ticket of pendingRefunds) {
                    try {
                        const refundDetails = await razorpay.refunds.fetch(ticket.RAZ_REFUND_ID);

                        if (refundDetails.status === 'processed') {
                            await userTicketBooking.updateOne(
                                { _id: ticket._id },
                                { $set: { IS_REFUNDED: 'P' } }
                            );
                            console.log(`Refund processed for ${ticket._id}`);
                        } else if (refundDetails.status === 'failed') {
                            await userTicketBooking.updateOne(
                                { _id: ticket._id },
                                { $set: { IS_REFUNDED: 'F' } }
                            );
                            console.log(`Refund failed for ${ticket._id}`);
                        } else {
                            console.log(`Refund still in progress for ${ticket._id} - Status: ${refundDetails.status}`);
                        }

                    } catch (err) {
                        console.error(`Error fetching refund for ${ticket._id}:`, err.message);
                    }
                }


            } catch (err) {
                console.error('Main query error:', err.message);
            }
            break;

        default:
            break;
    }
}

async function executeTask(data) {
    var supportKey = "schedular";
    var systemDate = mm.getSystemDate();

    switch (data.NOTIFICATION_TYPE_ID) {
        case 1:
            try {
                const pendingRefunds = await userTicketBooking.find({
                    IS_REFUNDED: 'P',
                    RAZ_REFUND_ID: { $ne: null }
                });

                if (pendingRefunds.length === 0) {
                    console.log('No pending refunds found.');
                    return;
                }

                const refundGroups = {};
                for (const booking of pendingRefunds) {
                    const refundId = booking.RAZ_REFUND_ID;
                    if (!refundGroups[refundId]) {
                        refundGroups[refundId] = [];
                    }
                    refundGroups[refundId].push(booking);
                }

                for (const [refundId, bookings] of Object.entries(refundGroups)) {
                    try {
                        const refundDetails = await razorpay.refunds.fetch(refundId);

                        let updatedStatus = 'P';
                        if (refundDetails.status === 'processed') updatedStatus = 'R';
                        else if (refundDetails.status === 'failed') updatedStatus = 'NR';

                        if (updatedStatus !== 'P') {
                            const updatePromises = bookings.map(booking =>
                                userTicketBooking.findByIdAndUpdate(
                                    booking._id,
                                    {
                                        $set: {
                                            IS_REFUNDED: updatedStatus,
                                            RAZ_REFUND_DATETIME: systemDate,
                                            REFUND_AMOUNT: refundDetails.amount / 100,
                                        }
                                    }
                                )
                            );
                            await Promise.all(updatePromises);
                            console.log(`Updated ${bookings.length} booking(s) for refund ID ${refundId} to status ${updatedStatus}`);
                        } else {
                            console.log(`No update needed for refund ID ${refundId}`);
                        }
                    } catch (err) {
                        console.error(`Error processing refund ID ${refundId}:`, err.message);
                    }
                }

                console.log('All pending refund statuses processed.');
            } catch (err) {
                console.error('Main query error:', err.message);
            }
            break;

         case 3:
            try {
                // console.log('Checking for expired Charted seats...');
                const thresholdTime = mm.MinusTenSystemDate();
                console.log(thresholdTime);
                const supportKey = 'supportkey'
                const expiredUncharted = await mm.executeQueryAsync(`SELECT TEMP_UNIQUE_ID, EVENT_TICKET_BOOKING_ID, SEAT_NUMBERS FROM temprory_hold_seats  WHERE STATUS = 'P'  AND CREATED_DATETIME <= ? AND HOSTING_TYPE = 'C' `, [thresholdTime], supportKey);

                // console.log('Expired Charted seats found:', expiredUncharted);
                if (expiredUncharted.length > 0) {
                    const connection = await mm.openConnectionN();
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
                            console.log("No seats found to release");
                            return;
                        }
                        // await mm.executeDMLN(`UPDATE temprory_hold_seats SET PROGRESS_STATUS = "IN" WHERE STATUS IN ('P')   AND CREATED_DATETIME <= ?   AND HOSTING_TYPE = 'C' AND PROGRESS_STATUS IS NULL`, [thresholdTime], supportKey, connection);
                        await mm.executeDMLN(`DELETE FROM temprory_hold_seats  WHERE TEMP_UNIQUE_ID IN (${[...tempIds].map(() => '?').join(',')})    AND EVENT_TICKET_BOOKING_ID IN (${[...bookingIds].map(() => '?').join(',')})`, [...tempIds, ...bookingIds], supportKey, connection);
                        await mm.executeDMLN(`UPDATE charted_seat_layout   SET S_IB = 'A', S_U = NULL   WHERE id IN (${allSeatIds.map(() => '?').join(',')}) AND S_IB = 'P'`, allSeatIds, supportKey, connection);

                        await mm.commitConnectionN(connection);
                        console.log(`Released ${allSeatIds.length} seats across ${bookingIds.size} bookings`);
                    } catch (err) {
                        await mm.rollbackConnectionN(connection);
                        console.error("Bulk release error:", err.message);
                    }
                }
            } catch (err) {
                console.error("Main query error:", err.message);
            }
            break;
 

        // coupon expire after 8 min after no action will take 
        case 4:
            try {
                mm.executeQueryData('SELECT * FROM coupon_transactions WHERE TIME(USED_DATETIME)<=TIME(NOW() - INTERVAL 8 MINUTE) AND IS_PAYMENT_DONE=0', [], supportKey, (deleteErr, deleteResult) => {
                    if (deleteErr) {
                        console.log("Error deleting coupon transaction:", deleteErr);
                    }
                    else {
                        async.eachSeries(deleteResult, function iteratorOverElems(element, inner_callback) {
                            mm.executeQueryData(`DELETE FROM coupon_transactions WHERE ID=?`, [element.ID], supportKey, (deleteErr, deleteResult) => {
                                if (deleteErr) {
                                    console.log("Error deleting coupon transaction:", deleteErr);
                                    inner_callback(deleteErr)
                                }
                                else {
                                    mm.executeQueryData(`UPDATE COUPON_MASTER SET CURRENT_USED_COUNT = GREATEST(CURRENT_USED_COUNT - ?, 0) WHERE ID = ?`, [element.TICKET_COUNT, element.COUPON_ID], supportKey, (updateErr, updateResult) => {
                                        if (updateErr) {
                                            console.log("Error updating coupon usage count:", updateErr);
                                            inner_callback(deleteErr)
                                        }
                                        else {
                                            inner_callback(null)
                                            console.log("sucess")
                                        }
                                    });
                                }
                            });
                        }, function subCb(error) {
                            if (error) {
                                console.log("error", error)
                            } else {
                                console.log("success")
                            }
                        });
                    }
                });
            } catch (err) {
                console.error('Main query error:', err.message);
            }
            break;

        case 5:
            try {
                mm.executeQueryData(`SELECT * FROM view_user_subscriptions WHERE DATEDIFF(END_DATE, CURDATE()) = 7 AND IS_7DAYS_REMINDER_SEND = 0`, [], "123456789", (err, result) => {
                    if (err) {
                        console.error("Scheduler main error:", err);
                    } else {
                        if (result.length > 0) {
                            async.eachSeries(result, (row, callback) => {
                                mm.executeQueryData(`UPDATE user_subscriptions SET IS_7DAYS_REMINDER_SEND = 1 WHERE ID = ?`, [row.ID], "123456789", (err, resultUpdate) => {
                                    if (err) {
                                        console.error("Scheduler update error:", err);
                                        callback(err);
                                    } else {
                                        var CONTENTSID = 'HX67ae82d3b6204dd99ceac5ebbc681807'
                                        var BODY = JSON.stringify({
                                            '1': row.PLAN_NAME,
                                            '2': row.FORMATED_END_DATE
                                        })

                                        /*mm.sendWASMS(row.MOBILE_NO, BODY, CONTENTSID,'','',null,null,row.USER_ID, (error, resultswsms) => {
                                            if (error) {
                                                console.error("Error sending Message:", error);
                                            } else {
                                                console.log("Message sent successfully:", resultswsms);
                                            }
                                        });*/
                                        // var wBparams = [
                                        //     {
                                        //         "type": "text",
                                        //         "text": row.PLAN_NAME
                                        //     },
                                        //     {
                                        //         "type": "text",
                                        //         "text": row.FORMATED_END_DATE
                                        //     }

                                        // ]

                                        // var wparams = [
                                        //     {
                                        //         "type": "body",
                                        //         "parameters": wBparams
                                        //     }
                                        // ]
                                        // mm.sendWAToolSMS(row.MOBILE_NO, "membership_expiry_reminder", wparams, 'En', (error, resultswsms) => {
                                        //     if (error) {
                                        //         console.log(error)
                                        //     }
                                        //     else {
                                        //         console.log(" whatsapp msg send : ", resultswsms)
                                        //     }
                                        // })
                                        //mm.sendDynamicEmail(10, row.ID, supportKey);
                                        callback();
                                    }
                                });

                            }, (finalErr) => {
                                if (finalErr) {
                                    console.error("Error during async eachSeries:", finalErr);
                                } else {
                                    console.log("All reminders processed.");
                                }
                            });
                        } else {
                            console.log("No reminders to process.");
                        }
                    }
                });
            } catch (err) {
                console.error("Scheduler main error:", err);
            }
            break;

        case 6:
            try {
                mm.executeQuery(`SELECT id, RAZ_REFUND_ID FROM user_ticket_booking WHERE IS_REFUNDED = 'I' AND RAZ_REFUND_ID IS NOT NULL`, supportKey, async (err, pendingRefunds) => {
                    if (err) {
                        console.log("err", err)
                    }
                    else {
                        if (pendingRefunds) {
                            for (const ticket of pendingRefunds) {
                                try {
                                    const refundDetails = await razorpay.refunds.fetch(ticket.RAZ_REFUND_ID);

                                    if (refundDetails.status === 'processed') {
                                        
                                        const refundDateTime = new Date(refundDetails.created_at * 1000);
                                        
                                        mm.executeQueryData(`UPDATE user_ticket_booking SET IS_REFUNDED = 'P', REFUND_PROCESSED_DATETIME = ?, REFUND_FAILED_REASON = NULL WHERE id = ?`, [refundDateTime, ticket.id], supportKey, async (err, pendingRefunds) => {
                                            if (err) {
                                                console.log(err)
                                            }
                                            else {
                                                console.log(`Refund processed for ${ticket.id}`);
                                            }
                                        })

                                    } else if (refundDetails.status === 'failed') {

                                        const refundDateTime = new Date(refundDetails.created_at * 1000);

                                        mm.executeQueryData(`UPDATE user_ticket_booking SET IS_REFUNDED = 'F', REFUND_PROCESSED_DATETIME = ?, REFUND_FAILED_REASON = ? WHERE id = ?`, [refundDateTime, refundDetails.error_reason || 'Unknown reason', ticket.id,], supportKey, async (err, pendingRefunds) => {
                                            if (err) {
                                                console.log(err)
                                            }
                                            else {
                                                console.log(`Refund failed for ${ticket.id}`);
                                            }
                                        })
                                    } else {
                                        console.log(`Refund still in progress for ${ticket.id} - Status: ${refundDetails.status}`);
                                    }

                                } catch (err) {
                                    console.error(`Error fetching refund for ${ticket.id}:`, err.message);
                                }
                            }

                        }
                        else {
                            console.error(`No data found`);

                        }
                    }
                })


            } catch (err) {
                console.error('MySQL error:', err.message);
            }
            break;



        case 7: // for uncharted seat release 
            try {
                const thresholdTime = mm.MinusTenSystemDate();

                const expiredUncharted = await mm.executeQueryAsync(`SELECT * FROM temprory_hold_seats WHERE STATUS IN ('P', 'M') AND CREATED_DATETIME <= ? AND HOSTING_TYPE = 'U'`, [thresholdTime], supportKey);

                if (expiredUncharted.length > 0) {
                    // Separate plan used and non-plan used seats
                    const planUsedSeats = expiredUncharted.filter(item => item.IS_PLAN_USED === 1);
                    const nonPlanUsedSeats = expiredUncharted.filter(item => item.IS_PLAN_USED !== 1);
                    const connection = await mm.openConnectionAwait();

                    if (planUsedSeats.length > 0) {
                     

                        try {
                            const planUsedGrouped = {};
                            planUsedSeats.forEach(item => {
                                const key = item.EVENT_TICKET_BOOKING_ID;
                                if (!planUsedGrouped[key]) planUsedGrouped[key] = [];
                                planUsedGrouped[key].push(item);
                            });

                            // Process each event's plan used seats
                            for (const [eventId, items] of Object.entries(planUsedGrouped)) {
                                try {
                                    // Get all plan transactions for this event
                                    // const result1 = await new Promise((resolve, reject) => {
                                    //     mm.executeQueryData(`SELECT  ID,PLAN_ID, SECTION_NAME, RESERVERED_SEAT, REGULAR_TICKET, EVENT_TICKETBOOKING_ID, HOSTING_TYPE, RESERVER_MODE FROM plan_transactions WHERE STATUS = 'P' AND EVENT_TICKETBOOKING_ID = ?`, [eventId], "12334566", (err, result) => {
                                    //         if (err) reject(err);
                                    //         else resolve(result);
                                    //     });
                                    // });
                                    const result1 = await mm.executeDMLPromise(`SELECT  ID, PLAN_ID, SECTION_NAME, RESERVERED_SEAT, REGULAR_TICKET, EVENT_TICKETBOOKING_ID, HOSTING_TYPE, RESERVER_MODE FROM plan_transactions WHERE STATUS = 'P' AND EVENT_TICKETBOOKING_ID = ?`, [eventId], "12334566", connection);
                                    if (!result1 || result1.length === 0) {
                                        
                                        continue;
                                    }

                                    const grouped = {};
                                    result1.forEach(p => {
                                        const key = `${p.EVENT_TICKETBOOKING_ID}_${p.HOSTING_TYPE}_${p.RESERVER_MODE}`;
                                        if (!grouped[key]) grouped[key] = [];
                                        grouped[key].push(p);
                                    });

                                    // Get event details from MySQL
                                    const eventDoc = await mm.executeDMLPromise(`SELECT * FROM event_ticket_booking WHERE ID = ?`, [eventId], supportKey, connection);
                                    if (!eventDoc || eventDoc.length === 0) continue;
                                    const eventData = eventDoc[0];

                                    // Get layout sections from MySQL table
                                    const layoutSections = await mm.executeDMLPromise(`SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?`, [eventId], supportKey, connection);
                                    if (!layoutSections || layoutSections.length === 0) continue;

                                    // Process each group of plans
                                    for (const [key, plans] of Object.entries(grouped)) {
                                        const [EVENT_TICKETBOOKING_ID, HOSTING_TYPE, RESERVATION_MODE] = key.split("_");

                                        const sectionCounts = {};
                                        plans.forEach(p => {
                                            const sn = p.SECTION_NAME;
                                            if (!sectionCounts[sn]) sectionCounts[sn] = { reserved: 0, regular: 0 };
                                            sectionCounts[sn].reserved += parseInt(p.RESERVERED_SEAT || 0);
                                            sectionCounts[sn].regular += parseInt(p.REGULAR_TICKET || 0);
                                        });

                                        const totalReserved = Object.values(sectionCounts).reduce((a, b) => a + b.reserved, 0);
                                        const totalRegular = Object.values(sectionCounts).reduce((a, b) => a + b.regular, 0);
                                        const total = totalReserved + totalRegular;

                                        // Update layout sections in MySQL
                                        for (const section of layoutSections) {
                                            const sc = sectionCounts[section.SEAT_TYPE_NAME];
                                            if (!sc) continue;

                                            if (RESERVATION_MODE === "S") {
                                                if (HOSTING_TYPE === "S") {
                                                    // For seat-based layout with section reservation
                                                    section.PLAN_SEATS = parseInt(section.PLAN_SEATS || 0) + sc.reserved;
                                                    section.REGULAR_SEATS = parseInt(section.REGULAR_SEATS || 0) + sc.regular;
                                                    section.AVAILABLE = parseInt(section.AVAILABLE || 0) + (sc.reserved + sc.regular);
                                                } else {
                                                    // For venue-based layout with section reservation
                                                    section.PLAN_BOOKED = parseInt(section.PLAN_BOOKED || 0) - sc.reserved;
                                                    section.REGULAR_BOOKED = parseInt(section.REGULAR_BOOKED || 0) - sc.regular;
                                                    section.TOTAL_BOOKED = parseInt(section.TOTAL_BOOKED || 0) - (sc.regular + sc.reserved);
                                                }
                                            } else if (RESERVATION_MODE === "V") {
                                                if (HOSTING_TYPE === "S") {
                                                    // For seat-based layout with venue reservation
                                                    section.REGULAR_SEATS = parseInt(section.REGULAR_SEATS || 0) + sc.regular;
                                                    section.AVAILABLE = parseInt(section.AVAILABLE || 0) + sc.regular;
                                                } else {
                                                    // For venue-based layout with venue reservation
                                                    section.TOTAL_BOOKED = parseInt(section.TOTAL_BOOKED || 0) - (sc.regular);
                                                    section.REGULAR_BOOKED = parseInt(section.REGULAR_BOOKED || 0) - (sc.regular);
                                                    section.PLAN_BOOKED = parseInt(section.PLAN_BOOKED || 0) - sc.reserved;
                                                }
                                            }

                                            // Update the section in MySQL
                                            await mm.executeDMLPromise(`UPDATE event_uncharted_seatlayout_details SET  PLAN_BOOKED = ?, REGULAR_BOOKED = ?, TOTAL_BOOKED = ? WHERE ID = ?`,
                                                [
                                                    section.PLAN_BOOKED,
                                                    section.REGULAR_BOOKED,
                                                    section.TOTAL_BOOKED,
                                                    section.ID
                                                ],
                                                supportKey,
                                                connection
                                            );
                                        }

                                        // Update event ticket booking in MySQL
                                        // const AVAILABLE_FOR_BOOKING = (eventData.AVAILABLE_FOR_BOOKING || 0) + total;
                                        // const BOOKED_SEATS = (eventData.BOOKED_SEATS || 0) - total;
                                        // const RESERVER_SEAT_BOOKINGS = (eventData.RESERVER_SEAT_BOOKINGS || 0) - totalReserved;

                                        let query = `UPDATE event_ticket_booking SET CREATED_MODIFIED_DATE = ?`;

                                        const params = [mm.getSystemDate()];

                                        // Add VENUE_RESERVED_SEATS if RESERVATION_MODE is 'V'
                                        if (RESERVATION_MODE === 'V') {
                                            const VENUE_RESERVED_SEATS = parseInt((eventData.VENUE_RESERVED_SEATS || 0)) + totalReserved;
                                            query += `, VENUE_RESERVED_SEATS = ?`;
                                            params.push(VENUE_RESERVED_SEATS);
                                        }

                                        query += ` WHERE ID = ?`;
                                        params.push(EVENT_TICKETBOOKING_ID);

                                        await mm.executeDMLPromise(query, params, supportKey, connection);

                                        const ids = plans.map(p => p.ID).join(",");
                                        // await new Promise((resolve, reject) => {
                                        //     mm.executeQueryData(`UPDATE plan_transactions SET STATUS = 'R', REMOVED_DATETIME = "${mm.getSystemDate()}" WHERE ID IN (${ids})`, [], "1234567678", (error, result2) => {
                                        //         if (error) reject(error);
                                        //         else {
                                        //             console.log(`Reverted ${plans.length} plan(s) for event ${EVENT_TICKETBOOKING_ID}`);
                                        //             resolve();
                                        //         }
                                        //     }
                                        //     );
                                        // });
                                        const queryq = `UPDATE plan_transactions SET STATUS = 'R', REMOVED_DATETIME = "${mm.getSystemDate()}" WHERE ID IN (${ids})`;
                                        await mm.executeDMLPromise(queryq, [], "1234567678", connection);
                                        console.log(`Reverted ${plans.length} plan(s) for event ${EVENT_TICKETBOOKING_ID}`);
                                        for (const p of plans) {
                                            const planId = p.PLAN_ID;
                                            const reservedTickets = parseInt(p.RESERVERED_SEAT || 0);
                                            await scheduledEventSubscriptionPlan.updateOne(
                                                {
                                                    SUBSCRIPTION_PLAN_ID: planId,
                                                    EVENT_SCHEDULE_DETAILS_ID: new mongoose.Types.ObjectId(eventDoc[0].EVENT_DETAILS_ID)
                                                },
                                                {
                                                    $inc: { USED_QUOTA: -reservedTickets }
                                                }
                                            );
                                        }
                                    }
                                } catch (ex) {
                                    await mm.rollbackConnectionAwait(connection);
                                    console.error(`Failed processing event ${eventId}:`, ex);
                                }
                            }
                        } catch (err) {
                            await mm.rollbackConnectionAwait(connection);
                            console.error("Error in plan used seats processing:", err);
                        }
                    }

                    // Process non-plan used seats if any exist
                    if (nonPlanUsedSeats.length > 0) {
                        try {
                            const groupedByBookingId = {};
                            for (const tempSeat of nonPlanUsedSeats) {
                                const bookingId = tempSeat.EVENT_TICKET_BOOKING_ID;
                                if (!groupedByBookingId[bookingId]) {
                                    groupedByBookingId[bookingId] = [];
                                }
                                groupedByBookingId[bookingId].push(tempSeat);
                            }
                            for (const [bookingId, seatEntries] of Object.entries(groupedByBookingId)) {
                                try {
                                    const ticketBooking = await mm.executeDMLPromise(`SELECT * FROM event_ticket_booking WHERE ID = ?`, [bookingId], 'supportKey', connection);
                                    if (!ticketBooking) continue;
                                    const layoutSections = await mm.executeDMLPromise(`SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?`, [bookingId], 'supportKey', connection);

                                    if (!layoutSections || layoutSections.length === 0) continue;

                                    let totalReleased = 0;

                                    for (const entry of seatEntries) {
                                        const seatArray = typeof entry.SEAT_NUMBERS === 'string'
                                            ? JSON.parse(entry.SEAT_NUMBERS)
                                            : entry.SEAT_NUMBERS;

                                        seatArray.forEach(update => {
                                            const section = layoutSections.find(item =>
                                                item.SEAT_TYPE === update.TYPE ||
                                                (item.SEAT_TYPE_NAME?.trim().toLowerCase() === update.TYPE.trim().toLowerCase())
                                            );

                                            if (section) {
                                                section.TOTAL_BOOKED = Math.max(0, (section.TOTAL_BOOKED || 0) - update.QUANTITY);
                                                section.REGULAR_BOOKED = Math.max(0, (section.REGULAR_BOOKED || 0) - update.QUANTITY);
                                                totalReleased += update.QUANTITY;
                                            }
                                        });
                                    }
                                    const updatedAvailable = (ticketBooking.AVAILABLE_FOR_BOOKING || 0) + totalReleased;
                                    const updatedBooked = Math.max(0, (ticketBooking.BOOKED_SEATS || 0) - totalReleased);
                                    for (const section of layoutSections) {
                                        await mm.executeDMLPromise(`UPDATE event_uncharted_seatlayout_details SET TOTAL_BOOKED = ?, REGULAR_BOOKED = ? WHERE ID = ?`, [section.TOTAL_BOOKED, section.REGULAR_BOOKED, section.ID], 'supportKey', connection);
                                    }

                                } catch (ex) {
                                    await mm.rollbackConnectionAwait(connection);
                                    console.error(`Failed processing booking ${bookingId}:`, ex);
                                }
                            }
                        } catch (err) {
                            await mm.rollbackConnectionAwait(connection);
                            console.error("Error in non-plan used seats processing:", err);
                        }
                    }
                    const allProcessedSeatIds = expiredUncharted.map(seat => seat.ID);

                    await mm.executeDMLPromise(`DELETE FROM temprory_hold_seats WHERE ID IN (?) OR STATUS = 'B'`, [allProcessedSeatIds], 'supportKey', connection);
                    await mm.commitConnectionAwait(connection);
                    console.log("Expired uncharted seat holds cleared successfully.");
                } else {
                    console.log("\n No temporary seats found to process \n");
                }
            } catch (err) {

                console.error("Scheduler main error:", err);
            }
            break;

        case 8:
            try {
                mm.executeQueryData(`SELECT vus.*, sdr.MAX_OCCURENCES FROM view_user_subscriptions vus LEFT JOIN subscription_discount_rules sdr ON vus.PLAN_ID = sdr.PLAN_ID  WHERE  vus.USAGE_COUNT = sdr.MAX_OCCURENCES-1 AND ONE_LIMIT_REMINDER_SEND=0;`, [], "123456789", (err, result) => {
                    if (err) {
                        console.error("Scheduler main error:", err);
                    } else {
                        if (result.length > 0) {
                            async.eachSeries(result, (row, callback) => {
                                mm.executeQueryData(`UPDATE user_subscriptions SET ONE_LIMIT_REMINDER_SEND = 1 WHERE ID = ?`, [row.ID], "123456789", (err, resultUpdate) => {
                                    if (err) {
                                        console.error("Scheduler update error:", err);
                                        callback(err);
                                    } else {
                                        const CONTENTSID = 'HX220c61d989c47d4530f0ffd52ab92672';
                                        const BODY = JSON.stringify({
                                            '1': row.MEMBER_NAME,
                                            '2': row.PLAN_NAME,
                                            '3': row.USAGE_COUNT,
                                            '4': row.MAX_OCCURENCES,
                                            '5': process.env.MEMBERSHIP_LINK
                                        });


                                        /*mm.sendWASMS(row.MOBILE_NO, BODY, CONTENTSID, '', '', null, null, row.USER_ID, (error, resultswsms) => {
                                            if (error) {
                                                console.error("Error sending Message:", error);
                                            } else {
                                                console.log("Message sent successfully:", resultswsms);
                                            }
                                        });*/

                                        // var wBparams = [
                                        //     {
                                        //         "type": "text",
                                        //         "text": row.MEMBER_NAME
                                        //     },
                                        //     {
                                        //         "type": "text",
                                        //         "text": row.PLAN_NAME
                                        //     },
                                        //     {
                                        //         "type": "text",
                                        //         "text": row.USAGE_COUNT
                                        //     },
                                        //     {
                                        //         "type": "text",
                                        //         "text": row.MAX_OCCURENCES
                                        //     },
                                        //     {
                                        //         "type": "text",
                                        //         "text": row.MEMBERSHIP_LINK
                                        //     }
                                        // ]

                                        // var wparams = [
                                        //     {
                                        //         "type": "body",
                                        //         "parameters": wBparams
                                        //     }
                                        // ]
                                        // mm.sendWAToolSMS(row.MOBILE_NO, "membership_about_to_expire_count", wparams, 'En', (error, resultswsms) => {
                                        //     if (error) {
                                        //         console.log(error)
                                        //     }
                                        //     else {
                                        //         console.log(" whatsapp msg send : ", resultswsms)
                                        //     }
                                        // })
                                        //mm.sendDynamicEmail(13, row.ID, supportKey);
                                        callback();
                                    }
                                });

                            }, (finalErr) => {
                                if (finalErr) {
                                    console.error("Error during async eachSeries:", finalErr);
                                } else {
                                    console.log("All reminders processed.");
                                }
                            });
                        } else {
                            console.log("No reminders to process.");
                        }
                    }
                });
            } catch (err) {
                console.error("Scheduler main error:", err);
            }
            break;

        case 9:
            try {
                mm.executeQueryData(`SELECT vus.*, sdr.MAX_OCCURENCES FROM view_user_subscriptions vus LEFT JOIN subscription_discount_rules sdr ON vus.PLAN_ID = sdr.PLAN_ID WHERE ((vus.USAGE_COUNT = sdr.MAX_OCCURENCES OR vus.END_DATE <= CURRENT_DATE()) AND (vus.IS_LIMITOVER_REMINDER_SEND = 0 OR vus.IS_EXPIRY_REMINDER_SEND = 0));`, [], "123456789", (err, result) => {
                    if (err) {
                        console.error("Scheduler main error:", err);
                    } else {
                        if (result.length > 0) {
                            console.log("result", result)

                            async.eachSeries(result, (row, callback) => {
                                const today = new Date().toISOString().slice(0, 10);
                                const endDate = row.END_DATE ? new Date(row.END_DATE).toISOString().slice(0, 10) : null;

                                const isLimitOver = row.USAGE_COUNT === row.MAX_OCCURENCES && row.IS_LIMITOVER_REMINDER_SEND === 0;
                                const isExpiredToday = endDate === today && row.IS_EXPIRY_REMINDER_SEND === 0;

                                let updateFields = [];
                                let updateValues = [];
                                if (isLimitOver) {
                                    updateFields.push("IS_LIMITOVER_REMINDER_SEND = 1");
                                }

                                if (isExpiredToday) {
                                    updateFields.push("IS_EXPIRY_REMINDER_SEND = 1");
                                }

                                // ✅ If both are true, also update status to 'E'
                                if (isExpiredToday) {
                                    updateFields.push("STATUS = 'E'");
                                }


                                if (updateFields.length === 0) {
                                    return callback(); // Nothing to update
                                }

                                const updateQuery = `UPDATE user_subscriptions SET ${updateFields.join(", ")} WHERE ID = ?`;
                                updateValues.push(row.ID);
                                
                                mm.executeQueryData(updateQuery, updateValues, "123456789", (err, resultUpdate) => {
                                    if (err) {
                                        console.error("Scheduler update error:", err);
                                        return callback(err);
                                    }

                                    const CONTENTSID = 'HXcaae0018918d2cb0b24d9460241aa069';
                                    const BODY = JSON.stringify({
                                        '1': row.MEMBER_NAME,
                                        '2': row.PLAN_NAME
                                    });

                                     /*mm.sendWASMS(row.MOBILE_NO, BODY, CONTENTSID, '', '', null, null, row.USER_ID, (error, resultswsms) => {
                                        if (error) {
                                            console.error("Error sending Message:", error);
                                        } else {
                                            console.log("Message sent successfully:", resultswsms);
                                        }
                                    });*/

                                    // var wBparams = [
                                    //         {
                                    //             "type": "text",
                                    //             "text": row.MEMBER_NAME
                                    //         },
                                    //         {
                                    //             "type": "text",
                                    //             "text": row.PLAN_NAME
                                    //         },
                                    //         {
                                    //             "type": "text",
                                    //             "text": "https://ticketkhidakee.com/"
                                    //         }
                                    //     ]

                                    //     var wparams = [
                                    //         {
                                    //             "type": "body",
                                    //             "parameters": wBparams
                                    //         }
                                    //     ]
                                    //     mm.sendWAToolSMS(row.MOBILE_NO, "membership_plan_expired", wparams, 'En', (error, resultswsms) => {
                                    //         if (error) {
                                    //             console.log(error)
                                    //         }
                                    //         else {
                                    //             console.log(" whatsapp msg send : ", resultswsms)
                                    //         }
                                    //     })

                                    //mm.sendDynamicEmail(13, row.ID, supportKey);
                                    callback();
                                });

                            }, (finalErr) => {
                                if (finalErr) {
                                    console.error("Error during async eachSeries:", finalErr);
                                } else {
                                    console.log("All reminders processed.");
                                }
                            });
                        } else {
                            console.log("No reminders to process.");
                        }
                    }
                });
            } catch (err) {
                console.error("Scheduler main error:", err);
            }
            break;
			
			
                case 10:
            try {
                var EventScheduleDetails = require('../models/eventScheduleDetails')
                const allScheduleItems = await EventScheduleDetails.find({ BOOKING_STATUS: "S" }).lean();
                const filteredIds = allScheduleItems
                    .filter(sched => {
                        const dateStr = sched.BOOKING_DATE_END;
                        if (!dateStr) return false;

                        const [datePart, timePart, ampm] = dateStr.trim().split(/\s+/);
                        let [hour, minute] = timePart.split(':').map(Number);
                        if (ampm === 'PM' && hour !== 12) hour += 12;
                        if (ampm === 'AM' && hour === 12) hour = 0;

                        const [year, month, day] = datePart.split('-').map(Number);
                        const bookingDate = new Date(year, month - 1, day, hour, minute);

                        const systemDate = new Date(mm.getSystemDate());
                        return bookingDate < systemDate;
                    });
                
                for (let index = 0; index < filteredIds.length; index++) {
                    const element = filteredIds[index];
                    await EventScheduleDetails.findByIdAndUpdate(
                        { _id:element._id  },
                        { $set: { BOOKING_STATUS: 'BS' } }
                    );
                    const eventScheduleDetailsData = await EventScheduleDetails.find({
                        EVENT_ID: element.EVENT_ID,
                        BOOKING_STATUS: { $in: ['S', 'NS'] }
                    });
                    if (!eventScheduleDetailsData.length > 0) {

                        mm.executeQueryData('update global_search_data set IS_VISIBLE=0 where GLOBAL_ID=?', element.EVENT_ID.toString(), supportKey, async (error, userTicketBookingDETAILS) => {
                            if (error) {
                                console.error("Failed to get booking detail:", error);
                            }
                            else {
                               console.log("success")
                            }
                        }
                        );
                    }
                    // const filteredScheduleIds = filteredIds.map(s => s._id);
                    // if (filteredScheduleIds.length > 0) {
                    //     await EventScheduleDetails.updateMany(
                    //         { _id: { $in: filteredScheduleIds } },
                    //         { $set: { BOOKING_STATUS: 'BS' } }
                    //     );

                }
            } catch (err) {
                console.error("Scheduler main error:", err);
            }
            break;
			

        case 11: // Daily Banner Scheduling
            try {
                // Asia/Kolkata date without moment-timezone
                const now = new Date();
                const ISTOffset = 5.5 * 60 * 60 * 1000; // 5:30 in ms
                const istNow = new Date(now.getTime() + ISTOffset);
                const today = moment(istNow).format('YYYY-MM-DD');

                const totalDayMinutes = 24 * 60;
                let allocatedMinutes = 0;
                const timeSlots = [];

                // 1. Get all active banners
                const banners = await new Promise((resolve, reject) => {
                    mm.executeQueryData(
                        `SELECT * FROM ad_banner_master
                 WHERE STATUS = 1
                 AND VISIBLE_FROM_DATE_TIME <= ?
                 AND DISABLE_FROM_DATE_TIME >= ?
                 ORDER BY MINUTES DESC`,
                        [
                            moment(istNow).add(1, 'day').format('YYYY-MM-DD'),
                            today
                        ],
                        supportKey,
                        (err, results) => err ? reject(err) : resolve(results)
                    );
                });

                if (!banners || banners.length === 0) {
                    console.error(`${supportKey} No eligible banners found for ${today}`);
                    return;
                }

                // Validate durations
                banners.forEach(banner => {
                    if (!banner.MINUTES || banner.MINUTES <= 0) {
                        console.error(`Invalid duration for banner ${banner.ID}, using default 30 minutes`);
                        banner.MINUTES = 30;
                    }
                });

                // 2. Calculate rotations
                const totalBannerMinutes = banners.reduce((sum, banner) => sum + banner.MINUTES, 0);
                const fullRotations = Math.floor(totalDayMinutes / totalBannerMinutes);
                let remainingMinutes = totalDayMinutes % totalBannerMinutes;

                // 3. Create time slots
                try {
                    // Delete old slots
                    await new Promise((resolve, reject) => {
                        mm.executeQueryData(
                            `DELETE FROM banner_time_slots WHERE date = ?`,
                            [today],
                            supportKey,
                            (err) => err ? reject(err) : resolve()
                        );
                    });

                    // Helper: get IST start of day
                    const istStartOfDay = new Date(
                        istNow.getFullYear(),
                        istNow.getMonth(),
                        istNow.getDate(),
                        0, 0, 0
                    );

                    // Full rotations
                    for (let rotation = 0; rotation < fullRotations; rotation++) {
                        for (const banner of banners) {
                            const startTime = new Date(istStartOfDay.getTime() + allocatedMinutes * 60000);
                            const endTime = new Date(startTime.getTime() + banner.MINUTES * 60000);

                            timeSlots.push([
                                banner.ID,
                                today,
                                moment(startTime).format('HH:mm:ss'),
                                moment(endTime).format('HH:mm:ss'),
                                banner.IMAGE_FOR_DESKTOP,
                                banner.IMAGE_FOR_MOBILE,
                                banner.TITLE,
                                banner.MINUTES
                            ]);

                            allocatedMinutes += banner.MINUTES;
                        }
                    }

                    // Remaining time
                    const bannersForRemaining = [...banners];
                    while (remainingMinutes > 0 && bannersForRemaining.length > 0) {
                        const banner = bannersForRemaining.shift();
                        const duration = Math.min(banner.MINUTES, remainingMinutes);

                        const startTime = new Date(istStartOfDay.getTime() + allocatedMinutes * 60000);
                        const endTime = new Date(startTime.getTime() + duration * 60000);

                        timeSlots.push([
                            banner.ID,
                            today,
                            moment(startTime).format('HH:mm:ss'),
                            moment(endTime).format('HH:mm:ss'),
                            banner.IMAGE_FOR_DESKTOP,
                            banner.IMAGE_FOR_MOBILE,
                            banner.TITLE,
                            duration
                        ]);

                        allocatedMinutes += duration;
                        remainingMinutes -= duration;
                    }

                    // Insert new slots
                    await new Promise((resolve, reject) => {
                        mm.executeQueryData(
                            `INSERT INTO banner_time_slots
                    (banner_id, date, start_time, end_time, 
                     image_for_desktop, image_for_mobile, title, duration)
                    VALUES ?`,
                            [timeSlots],
                            supportKey,
                            (err) => err ? reject(err) : resolve()
                        );
                    });

                } catch (error) {
                    console.error(`${supportKey} Error in banner scheduling: ${error.message}`);
                    throw error;
                }

            } catch (error) {
                console.error(`${supportKey} Banner scheduling failed: ${error.message}`);
            }
            break;

        default:
            break;
    }
}

