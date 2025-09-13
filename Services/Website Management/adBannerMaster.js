const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const moment = require('moment')
const eventMaster = require('../../models/event');

const applicationkey = process.env.APPLICATION_KEY;

var adBannerMaster = "ad_banner_master";
var viewAdBannerMaster = "view_" + adBannerMaster;

function reqData(req) {

    var data = {
        MINUTES: req.body.MINUTES,
        TITLE: req.body.TITLE,
        IMAGE_FOR_DESKTOP: req.body.IMAGE_FOR_DESKTOP,
        IMAGE_FOR_MOBILE: req.body.IMAGE_FOR_MOBILE,
        DISABLE_FROM_DATE_TIME: req.body.DISABLE_FROM_DATE_TIME,
        VISIBLE_FROM_DATE_TIME: req.body.VISIBLE_FROM_DATE_TIME,
        STATUS: req.body.STATUS ? '1' : '0',
        CLIENT_ID: req.body.CLIENT_ID,


        EVENT_SLUG: req.body.EVENT_SLUG,
        EVENT_ID: req.body.EVENT_ID,
        CATEGORY_NAME: req.body.CATEGORY_NAME,
        CLOSING_SECONDS: req.body.CLOSING_SECONDS,

    }
    return data;
}

exports.validate = function () {
    return [

        body('MINUTES').isInt(), 
        body('TITLE', ' parameter missing').optional(), 
        body('IMAGE_FOR_DESKTOP', ' parameter missing').optional(), 
        body('IMAGE_FOR_MOBILE', ' parameter missing').optional(), 
        body('DISABLE_FROM_DATE_TIME', ' parameter missing').optional(), 
        body('VISIBLE_FROM_DATE_TIME', ' parameter missing').optional(), 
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
            mm.executeQuery('select count(*) as cnt from ' + viewAdBannerMaster + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get adBannerMasters count.",
                    });
                }
                else {
                    console.log(results1);
                    mm.executeQuery('select * from ' + viewAdBannerMaster + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get adBannerMaster information."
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
            mm.executeQueryData('INSERT INTO ' + adBannerMaster + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to save adBannerMaster information..."
                    });
                }
                else {
                    console.log(results);
                    res.status(200).json({
                        "code": 200,
                        "message": "AdBannerMaster information saved successfully...",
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
}

exports.update = (req, res) => {
    const errors = validationResult(req);
    //console.log(req.body);
    var data = reqData(req);
    var supportKey = req.headers['supportkey'];
    var criteria = {
        ID: req.body.ID,
    };
    var systemDate = mm.getSystemDate();
    var setData = "";
    var recordData = [];
    Object.keys(data).forEach(key => {

        //data[key] ? setData += `${key}= '${data[key]}', ` : true;
        // setData += `${key}= :"${key}", `;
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
            mm.executeQueryData(`UPDATE ` + adBannerMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to update adBannerMaster information."
                    });
                }
                else {
                    console.log(results);
                    res.status(200).json({
                        "code": 200,
                        "message": "AdBannerMaster information updated successfully...",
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
}

//modified on 07-08-25 --> (I)
exports.getCurrentBanner = (req, res) => {
    const supportKey = req.headers['supportkey'] || 'bannerAPI';
    //const currentTime = moment().tz('Asia/Kolkata').format('HH:mm:ss');
    const currentTime = req.body.CURRENT_TIME;
    const today = req.body.TODAY_DATE;
 // moment().tz('Asia/Kolkata').format('YYYY-MM-DD');

    try {
        // First try to get exact current banner
        const currentBannerQuery = `
            SELECT b.*, 
                   ts.start_time, 
                   ts.end_time,
                   TIMESTAMPDIFF(SECOND, CURRENT_TIME(), ts.end_time) AS seconds_remaining
            FROM banner_time_slots ts
            JOIN ad_banner_master b ON ts.banner_id = b.ID
            WHERE ts.date = ? 
              AND ts.start_time <= ? 
              AND ts.end_time > ?
            LIMIT 1
        `;

        mm.executeQueryData(currentBannerQuery, [today, currentTime, currentTime], supportKey, (error, results) => {
            if (error) {
                logger.error(`${supportKey} Error fetching current banner: ${error.message}`, applicationkey);
                return res.status(500).json({
                    code: 500,
                    message: "Error fetching banner data"
                });
            }

            if (results && results.length > 0) {
                // Found current banner
                const banner = results[0];
                return res.status(200).json({
                    code: 200,
                    message: "success",
                    data: {
                        IMAGE_FOR_DESKTOP: banner.IMAGE_FOR_DESKTOP,
						EVENT_SLUG: banner.EVENT_SLUG,
						EVENT_ID: banner.EVENT_ID,
						CATEGORY_NAME: banner.CATEGORY_NAME,
						CLOSING_SECONDS: banner.CLOSING_SECONDS,
                        IMAGE_FOR_MOBILE: banner.IMAGE_FOR_MOBILE,
                        TITLE: banner.TITLE,
                        MINUTES: banner.MINUTES,
                        SECONDS_REMAINING: banner.seconds_remaining,
                        TIME_SLOT: `${banner.start_time} - ${banner.end_time}`
                    }
                });
            } else {
                // No current banner found, try to get next upcoming banner
                const nextBannerQuery = `
                    SELECT b.*, 
                           ts.start_time, 
                           ts.end_time,
                           TIMESTAMPDIFF(SECOND, CURRENT_TIME(), ts.start_time) AS seconds_until
                    FROM banner_time_slots ts
                    JOIN ad_banner_master b ON ts.banner_id = b.ID
                    WHERE ts.date = ? 
                      AND ts.start_time > ?
                    ORDER BY ts.start_time ASC
                    LIMIT 1
                `;

                mm.executeQueryData(nextBannerQuery, [today, currentTime], supportKey, (error, nextResults) => {
                    if (error) {
                        logger.error(`${supportKey} Error fetching next banner: ${error.message}`, applicationkey);
                        return res.status(500).json({
                            code: 500,
                            message: "Error fetching banner data"
                        });
                    }

                    if (nextResults && nextResults.length > 0) {
                        // Found next banner
                        const nextBanner = nextResults[0];
                        return res.status(200).json({
                            code: 200,
                            message: "No current banner, next banner upcoming",
                            next_banner: {
                                IMAGE_FOR_DESKTOP: nextBanner.IMAGE_FOR_DESKTOP,
                                IMAGE_FOR_MOBILE: nextBanner.IMAGE_FOR_MOBILE,
                                TITLE: nextBanner.TITLE,
                                STARTS_IN_SECONDS: nextBanner.seconds_until,
                                TIME_SLOT: `${nextBanner.start_time} - ${nextBanner.end_time}`
                            }
                        });
                    } else {
                        // No banners scheduled for today
                        return res.status(200).json({
                            code: 200,
                            message: "No banners scheduled for display",
                            data: null
                        });
                    }
                });
            }
        });
    } catch (error) {
        logger.error(`${supportKey} System error: ${error.message}`, applicationkey);
        return res.status(500).json({
            code: 500,
            message: "Internal server error"
        });
    }
};

// create and schedule (allocate time slot if visible for today) ---> (I) 08-08-25
exports.createBannerAndReschedule01 = (req, res) => {
    const errors = validationResult(req);
    var data = reqData(req);
    var supportKey = req.headers['supportkey'];
    var systemDate = mm.getSystemDate();
    console.log("data.................................................................", data);

    if (!errors.isEmpty()) {
        console.log(errors);
        return res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }

    try {
        // First insert the new banner
        mm.executeQueryData('INSERT INTO ' + adBannerMaster + ' SET ?', data, supportKey, async (error, results) => {
            if (error) {
                console.log(error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                return res.status(400).json({
                    "code": 400,
                    "message": "Failed to save adBannerMaster information..."
                });
            }

            console.log(results);
            const newBannerId = results.insertId;
            
            // Check if we need to schedule this banner
            try {
                const now = new Date();
                const ISTOffset = 5.5 * 60 * 60 * 1000;
                const istNow = new Date(now.getTime() + ISTOffset);
                const today = moment(istNow).format('YYYY-MM-DD');
                const todayDate = new Date(today);
                
                // Parse banner dates (convert to Date objects)
                const visibleFrom = new Date(data.VISIBLE_FROM_DATE_TIME || systemDate);
                const disableFrom = new Date(data.DISABLE_FROM_DATE_TIME || '9999-12-31');
                
                // Convert all dates to YYYY-MM-DD format for proper comparison
                const visibleFromDateOnly = moment(visibleFrom).format('YYYY-MM-DD');
                const disableFromDateOnly = moment(disableFrom).format('YYYY-MM-DD');
                const todayDateOnly = today;
                
                console.log(`Checking scheduling conditions:
                    Visible From: ${visibleFromDateOnly}
                    Disable From: ${disableFromDateOnly}
                    Today: ${todayDateOnly}
                    Status: ${data.STATUS}`);

                // Check if banner should be scheduled today
                if (visibleFromDateOnly <= todayDateOnly && 
                    disableFromDateOnly >= todayDateOnly && 
                    data.STATUS == 1) {
                    
                    console.log(`${supportKey} New banner ${newBannerId} is active today, performing scheduling`);
                    
                    const totalDayMinutes = 24 * 60;
                    let allocatedMinutes = 0;
                    const timeSlots = [];
                    
                    // Get all active banners including our new one
                    const banners = await new Promise((resolve, reject) => {
                        mm.executeQueryData(
                            `SELECT * FROM ad_banner_master
                             WHERE STATUS = 1
                             AND DATE(VISIBLE_FROM_DATE_TIME) <= ?
                             AND DATE(DISABLE_FROM_DATE_TIME) >= ?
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
                        return res.status(200).json({
                            "code": 200,
                            "message": "AdBannerMaster created successfully, but no eligible banners found for scheduling."
                        });
                    }

                    // Validate durations
                    banners.forEach(banner => {
                        if (!banner.MINUTES || banner.MINUTES <= 0) {
                            console.error(`Invalid duration for banner ${banner.ID}, using default 30 minutes`);
                            banner.MINUTES = 30;
                        }
                    });

                    // Calculate rotations
                    const totalBannerMinutes = banners.reduce((sum, banner) => sum + banner.MINUTES, 0);
                    const fullRotations = Math.floor(totalDayMinutes / totalBannerMinutes);
                    let remainingMinutes = totalDayMinutes % totalBannerMinutes;

                    // Delete existing slots if any
                    const existingSlots = await new Promise((resolve, reject) => {
                        mm.executeQueryData(
                            `SELECT 1 FROM banner_time_slots WHERE date = ? LIMIT 1`,
                            [today],
                            supportKey,
                            (err, results) => err ? reject(err) : resolve(results)
                        );
                    });

                    if (existingSlots && existingSlots.length > 0) {
                        await new Promise((resolve, reject) => {
                            mm.executeQueryData(
                                `DELETE FROM banner_time_slots WHERE date = ?`,
                                [today],
                                supportKey,
                                (err) => err ? reject(err) : resolve()
                            );
                        });
                        console.log(`${supportKey} Deleted existing time slots for ${today}`);
                    }

                    // Create new time slots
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

                    console.log(`${supportKey} Scheduled ${timeSlots.length} time slots for ${today} including new banner`);
                    
                    return res.status(200).json({
                        "code": 200,
                        "message": "AdBannerMaster created and time slots scheduled successfully."
                    });
                } else {
                    console.log(`${supportKey} New banner ${newBannerId} is not active today, skipping scheduling`);
                    return res.status(200).json({
                        "code": 200,
                        "message": "AdBannerMaster created successfully. No scheduling needed (banner not active today)."
                    });
                }
            } catch (schedulerError) {
                console.error(`${supportKey} Error in scheduling after creation: ${schedulerError.message}`);
                return res.status(200).json({
                    "code": 200,
                    "message": "AdBannerMaster created but scheduling failed."
                });
            }
        });
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        return res.status(500).json({
            message: "Something went wrong."
        });
    }
};

//update and reschedule the slots  --> (I) 08-08-25
exports.updateBannerAndReschedule01 = (req, res) => {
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
        return res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }

    try {
        mm.executeQueryData(`UPDATE ` + adBannerMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, async (error, results) => {
            if (error) {
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                console.log(error);
                return res.status(400).json({
                    "code": 400,
                    "message": "Failed to update adBannerMaster information."
                });
            }

            console.log(results);
            
            try {
                const now = new Date();
                const ISTOffset = 5.5 * 60 * 60 * 1000;
                const istNow = new Date(now.getTime() + ISTOffset);
                const today = moment(istNow).format('YYYY-MM-DD');
                const currentHour = istNow.getHours();
                const currentMinute = istNow.getMinutes();
                const currentSeconds = istNow.getSeconds();

                // Get the updated banner details
                const updatedBanner = await new Promise((resolve, reject) => {
                    mm.executeQueryData(
                        `SELECT * FROM ad_banner_master WHERE ID = ?`,
                        [criteria.ID],
                        supportKey,
                        (err, results) => err ? reject(err) : resolve(results[0])
                    );
                });

                if (!updatedBanner) {
                    return res.status(400).json({
                        "code": 400,
                        "message": "Banner not found after update"
                    });
                }

                // Parse banner dates
                const visibleFrom = new Date(updatedBanner.VISIBLE_FROM_DATE_TIME || systemDate);
                const disableFrom = new Date(updatedBanner.DISABLE_FROM_DATE_TIME || '9999-12-31');
                const visibleFromDateOnly = moment(visibleFrom).format('YYYY-MM-DD');
                const disableFromDateOnly = moment(disableFrom).format('YYYY-MM-DD');

                // Check if banner is currently scheduled today
                const isCurrentlyScheduled = await new Promise((resolve, reject) => {
                    mm.executeQueryData(
                        `SELECT 1 FROM banner_time_slots 
                         WHERE banner_id = ? 
                         AND date = ? 
                         LIMIT 1`,
                        [criteria.ID, today],
                        supportKey,
                        (err, results) => err ? reject(err) : resolve(results?.length > 0)
                    );
                });

                // Case 1: If banner is now inactive but was scheduled, we need to reschedule all banners
                if (updatedBanner.STATUS != 1 || isCurrentlyScheduled) {
                    // Delete all slots for today to prepare for full reschedule
                    await new Promise((resolve, reject) => {
                        mm.executeQueryData(
                            `DELETE FROM banner_time_slots 
                             WHERE date = ?`,
                            [today],
                            supportKey,
                            (err) => err ? reject(err) : resolve()
                        );
                    });
                    console.log(`${supportKey} Removed all time slots for today to reschedule after deactivating banner ${criteria.ID}`);
                }

                // Get all active banners (excluding our updated one if it's inactive)
                const banners = await new Promise((resolve, reject) => {
                    let query = `SELECT * FROM ad_banner_master
                               WHERE STATUS = 1
                               AND DATE(VISIBLE_FROM_DATE_TIME) <= ?
                               AND DATE(DISABLE_FROM_DATE_TIME) >= ?`;
                    
                    let params = [
                        moment(istNow).add(1, 'day').format('YYYY-MM-DD'),
                        today
                    ];
                    
                    // If we deactivated a banner, exclude it from the query
                    if (updatedBanner.STATUS != 1) {
                        query += ` AND ID != ?`;
                        params.push(criteria.ID);
                    }
                    
                    query += ` ORDER BY MINUTES DESC`;
                    
                    mm.executeQueryData(
                        query,
                        params,
                        supportKey,
                        (err, results) => err ? reject(err) : resolve(results)
                    );
                });

                if (!banners || banners.length === 0) {
                    console.error(`${supportKey} No eligible banners found for ${today}`);
                    return res.status(200).json({
                        "code": 200,
                        "message": "AdBannerMaster information updated successfully, but no eligible banners found for rescheduling."
                    });
                }

                // Validate durations
                banners.forEach(banner => {
                    if (!banner.MINUTES || banner.MINUTES <= 0) {
                        console.error(`Invalid duration for banner ${banner.ID}, using default 30 minutes`);
                        banner.MINUTES = 30;
                    }
                });

                // Calculate full day allocation (24 hours)
                const totalDayMinutes = 24 * 60;
                const totalBannerMinutes = banners.reduce((sum, banner) => sum + banner.MINUTES, 0);
                
                if (totalBannerMinutes === 0) {
                    console.log(`${supportKey} No active banners with positive duration left for scheduling`);
                    return res.status(200).json({
                        "code": 200,
                        "message": "AdBannerMaster updated. No active banners left to schedule."
                    });
                }

                const fullRotations = Math.floor(totalDayMinutes / totalBannerMinutes);
                let remainingMinutes = totalDayMinutes % totalBannerMinutes;
                let allocatedMinutes = 0;
                const timeSlots = [];

                // Create new time slots starting from midnight
                const startFromTime = new Date(istNow);
                startFromTime.setHours(0, 0, 0, 0); // Set to midnight

                // Full rotations
                for (let rotation = 0; rotation < fullRotations; rotation++) {
                    for (const banner of banners) {
                        const startTime = new Date(startFromTime);
                        startTime.setMinutes(startFromTime.getMinutes() + allocatedMinutes);
                        
                        const endTime = new Date(startTime);
                        endTime.setMinutes(startTime.getMinutes() + banner.MINUTES);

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

                    const startTime = new Date(startFromTime);
                    startTime.setMinutes(startFromTime.getMinutes() + allocatedMinutes);
                    
                    const endTime = new Date(startTime);
                    endTime.setMinutes(startTime.getMinutes() + duration);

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

                // Insert new slots for full day
                if (timeSlots.length > 0) {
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
                }

                console.log(`${supportKey} Rescheduled ${timeSlots.length} time slots for full day ${today}`);
                
                if (updatedBanner.STATUS != 1) {
                    return res.status(200).json({
                        "code": 200,
                        "message": "Banner deactivated and all remaining banners rescheduled successfully for full day."
                    });
                } else {
                    return res.status(200).json({
                        "code": 200,
                        "message": "AdBannerMaster information updated and time slots rescheduled successfully for full day."
                    });
                }

            } catch (schedulerError) {
                console.error(`${supportKey} Error in rescheduling after update: ${schedulerError.message}`);
                return res.status(200).json({
                    "code": 200,
                    "message": "AdBannerMaster information updated but rescheduling failed."
                });
            }
        });
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        return res.status(500).json({
            message: "Something went wrong."
        });
    }
};

//additional fields are added (I) -->14-08-25
exports.createBannerAndReschedule = (req, res) => {
    const errors = validationResult(req);
    var data = reqData(req);
    var supportKey = req.headers['supportkey'];
    var systemDate = mm.getSystemDate();
    console.log("data.................................................................", data);

    if (!errors.isEmpty()) {
        console.log(errors);
        return res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }

    try {
        // First insert the new banner
        mm.executeQueryData('INSERT INTO ' + adBannerMaster + ' SET ?', data, supportKey, async (error, results) => {
            if (error) {
                console.log(error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                return res.status(400).json({
                    "code": 400,
                    "message": "Failed to save adBannerMaster information..."
                });
            }

            console.log(results);
            const newBannerId = results.insertId;
            
            // Check if we need to schedule this banner
            try {
                const now = new Date();
                const ISTOffset = 5.5 * 60 * 60 * 1000;
                const istNow = new Date(now.getTime() + ISTOffset);
                const today = moment(istNow).format('YYYY-MM-DD');
                const todayDate = new Date(today);
                
                // Parse banner dates (convert to Date objects)
                const visibleFrom = new Date(data.VISIBLE_FROM_DATE_TIME || systemDate);
                const disableFrom = new Date(data.DISABLE_FROM_DATE_TIME || '9999-12-31');
                
                // Convert all dates to YYYY-MM-DD format for proper comparison
                const visibleFromDateOnly = moment(visibleFrom).format('YYYY-MM-DD');
                const disableFromDateOnly = moment(disableFrom).format('YYYY-MM-DD');
                const todayDateOnly = today;
                
                console.log(`Checking scheduling conditions:
                    Visible From: ${visibleFromDateOnly}
                    Disable From: ${disableFromDateOnly}
                    Today: ${todayDateOnly}
                    Status: ${data.STATUS}`);

                // Check if banner should be scheduled today
                if (visibleFromDateOnly <= todayDateOnly && 
                    disableFromDateOnly >= todayDateOnly && 
                    data.STATUS == 1) {
                    
                    console.log(`${supportKey} New banner ${newBannerId} is active today, performing scheduling`);
                    
                    const totalDayMinutes = 24 * 60;
                    let allocatedMinutes = 0;
                    const timeSlots = [];
                    
                    // Get all active banners including our new one
                    const banners = await new Promise((resolve, reject) => {
                        mm.executeQueryData(
                            `SELECT * FROM ad_banner_master
                             WHERE STATUS = 1
                             AND DATE(VISIBLE_FROM_DATE_TIME) <= ?
                             AND DATE(DISABLE_FROM_DATE_TIME) >= ?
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
                        return res.status(200).json({
                            "code": 200,
                            "message": "AdBannerMaster created successfully, but no eligible banners found for scheduling."
                        });
                    }

                    // Validate durations
                    banners.forEach(banner => {
                        if (!banner.MINUTES || banner.MINUTES <= 0) {
                            console.error(`Invalid duration for banner ${banner.ID}, using default 30 minutes`);
                            banner.MINUTES = 30;
                        }
                    });

                    // Calculate rotations
                    const totalBannerMinutes = banners.reduce((sum, banner) => sum + banner.MINUTES, 0);
                    const fullRotations = Math.floor(totalDayMinutes / totalBannerMinutes);
                    let remainingMinutes = totalDayMinutes % totalBannerMinutes;

                    // Delete existing slots if any
                    const existingSlots = await new Promise((resolve, reject) => {
                        mm.executeQueryData(
                            `SELECT 1 FROM banner_time_slots WHERE date = ? LIMIT 1`,
                            [today],
                            supportKey,
                            (err, results) => err ? reject(err) : resolve(results)
                        );
                    });

                    if (existingSlots && existingSlots.length > 0) {
                        await new Promise((resolve, reject) => {
                            mm.executeQueryData(
                                `DELETE FROM banner_time_slots WHERE date = ?`,
                                [today],
                                supportKey,
                                (err) => err ? reject(err) : resolve()
                            );
                        });
                        console.log(`${supportKey} Deleted existing time slots for ${today}`);
                    }

                    // Create new time slots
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
                                banner.MINUTES,
                                banner.EVENT_SLUG || null,
                                banner.EVENT_ID || null,
                                banner.CATEGORY_NAME || null,
                                banner.CLOSING_SECONDS || null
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
                            duration,
                            banner.EVENT_SLUG || null,
                            banner.EVENT_ID || null,
                            banner.CATEGORY_NAME || null,
                            banner.CLOSING_SECONDS || null
                        ]);

                        allocatedMinutes += duration;
                        remainingMinutes -= duration;
                    }

                    // Insert new slots
                    await new Promise((resolve, reject) => {
                        mm.executeQueryData(
                            `INSERT INTO banner_time_slots
                             (banner_id, date, start_time, end_time, 
                              image_for_desktop, image_for_mobile, title, duration,
                              event_slug, event_id, category_name, closing_seconds)
                             VALUES ?`,
                            [timeSlots],
                            supportKey,
                            (err) => err ? reject(err) : resolve()
                        );
                    });

                    console.log(`${supportKey} Scheduled ${timeSlots.length} time slots for ${today} including new banner`);
                    
                    return res.status(200).json({
                        "code": 200,
                        "message": "AdBannerMaster created and time slots scheduled successfully."
                    });
                } else {
                    console.log(`${supportKey} New banner ${newBannerId} is not active today, skipping scheduling`);
                    return res.status(200).json({
                        "code": 200,
                        "message": "AdBannerMaster created successfully. No scheduling needed (banner not active today)."
                    });
                }
            } catch (schedulerError) {
                console.error(`${supportKey} Error in scheduling after creation: ${schedulerError.message}`);
                return res.status(200).json({
                    "code": 200,
                    "message": "AdBannerMaster created but scheduling failed."
                });
            }
        });
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        return res.status(500).json({
            message: "Something went wrong."
        });
    }
};

//additional fields are added (I) -->14-08-25
exports.updateBannerAndReschedule = (req, res) => {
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
        return res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }

    try {
        mm.executeQueryData(`UPDATE ` + adBannerMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, async (error, results) => {
            if (error) {
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                console.log(error);
                return res.status(400).json({
                    "code": 400,
                    "message": "Failed to update adBannerMaster information."
                });
            }

            console.log(results);
            
            try {
                const now = new Date();
                const ISTOffset = 5.5 * 60 * 60 * 1000;
                const istNow = new Date(now.getTime() + ISTOffset);
                const today = moment(istNow).format('YYYY-MM-DD');
                const currentHour = istNow.getHours();
                const currentMinute = istNow.getMinutes();
                const currentSeconds = istNow.getSeconds();

                // Get the updated banner details
                const updatedBanner = await new Promise((resolve, reject) => {
                    mm.executeQueryData(
                        `SELECT * FROM ad_banner_master WHERE ID = ?`,
                        [criteria.ID],
                        supportKey,
                        (err, results) => err ? reject(err) : resolve(results[0])
                    );
                });

                if (!updatedBanner) {
                    return res.status(400).json({
                        "code": 400,
                        "message": "Banner not found after update"
                    });
                }

                // Parse banner dates
                const visibleFrom = new Date(updatedBanner.VISIBLE_FROM_DATE_TIME || systemDate);
                const disableFrom = new Date(updatedBanner.DISABLE_FROM_DATE_TIME || '9999-12-31');
                const visibleFromDateOnly = moment(visibleFrom).format('YYYY-MM-DD');
                const disableFromDateOnly = moment(disableFrom).format('YYYY-MM-DD');

                // Check if banner is currently scheduled today
                const isCurrentlyScheduled = await new Promise((resolve, reject) => {
                    mm.executeQueryData(
                        `SELECT 1 FROM banner_time_slots 
                         WHERE banner_id = ? 
                         AND date = ? 
                         LIMIT 1`,
                        [criteria.ID, today],
                        supportKey,
                        (err, results) => err ? reject(err) : resolve(results?.length > 0)
                    );
                });

                // Case 1: If banner is now inactive but was scheduled, we need to reschedule all banners
                if (updatedBanner.STATUS != 1 || isCurrentlyScheduled) {
                    // Delete all slots for today to prepare for full reschedule
                    await new Promise((resolve, reject) => {
                        mm.executeQueryData(
                            `DELETE FROM banner_time_slots 
                             WHERE date = ?`,
                            [today],
                            supportKey,
                            (err) => err ? reject(err) : resolve()
                        );
                    });
                    console.log(`${supportKey} Removed all time slots for today to reschedule after deactivating banner ${criteria.ID}`);
                }

                // Get all active banners (excluding our updated one if it's inactive)
                const banners = await new Promise((resolve, reject) => {
                    let query = `SELECT * FROM ad_banner_master
                               WHERE STATUS = 1
                               AND DATE(VISIBLE_FROM_DATE_TIME) <= ?
                               AND DATE(DISABLE_FROM_DATE_TIME) >= ?`;
                    
                    let params = [
                        moment(istNow).add(1, 'day').format('YYYY-MM-DD'),
                        today
                    ];
                    
                    // If we deactivated a banner, exclude it from the query
                    if (updatedBanner.STATUS != 1) {
                        query += ` AND ID != ?`;
                        params.push(criteria.ID);
                    }
                    
                    query += ` ORDER BY MINUTES DESC`;
                    
                    mm.executeQueryData(
                        query,
                        params,
                        supportKey,
                        (err, results) => err ? reject(err) : resolve(results)
                    );
                });

                if (!banners || banners.length === 0) {
                    console.error(`${supportKey} No eligible banners found for ${today}`);
                    return res.status(200).json({
                        "code": 200,
                        "message": "AdBannerMaster information updated successfully, but no eligible banners found for rescheduling."
                    });
                }

                // Validate durations
                banners.forEach(banner => {
                    if (!banner.MINUTES || banner.MINUTES <= 0) {
                        console.error(`Invalid duration for banner ${banner.ID}, using default 30 minutes`);
                        banner.MINUTES = 30;
                    }
                });

                // Calculate full day allocation (24 hours)
                const totalDayMinutes = 24 * 60;
                const totalBannerMinutes = banners.reduce((sum, banner) => sum + banner.MINUTES, 0);
                
                if (totalBannerMinutes === 0) {
                    console.log(`${supportKey} No active banners with positive duration left for scheduling`);
                    return res.status(200).json({
                        "code": 200,
                        "message": "AdBannerMaster updated. No active banners left to schedule."
                    });
                }

                const fullRotations = Math.floor(totalDayMinutes / totalBannerMinutes);
                let remainingMinutes = totalDayMinutes % totalBannerMinutes;
                let allocatedMinutes = 0;
                const timeSlots = [];

                // Create new time slots starting from midnight
                const startFromTime = new Date(istNow);
                startFromTime.setHours(0, 0, 0, 0); // Set to midnight

                // Full rotations
                for (let rotation = 0; rotation < fullRotations; rotation++) {
                    for (const banner of banners) {
                        const startTime = new Date(startFromTime);
                        startTime.setMinutes(startFromTime.getMinutes() + allocatedMinutes);
                        
                        const endTime = new Date(startTime);
                        endTime.setMinutes(startTime.getMinutes() + banner.MINUTES);

                        timeSlots.push([
                            banner.ID,
                            today,
                            moment(startTime).format('HH:mm:ss'),
                            moment(endTime).format('HH:mm:ss'),
                            banner.IMAGE_FOR_DESKTOP,
                            banner.IMAGE_FOR_MOBILE,
                            banner.TITLE,
                            banner.MINUTES,
                            banner.EVENT_SLUG || null,
                            banner.EVENT_ID || null,
                            banner.CATEGORY_NAME || null,
                            banner.CLOSING_SECONDS || null
                        ]);

                        allocatedMinutes += banner.MINUTES;
                    }
                }

                // Remaining time
                const bannersForRemaining = [...banners];
                while (remainingMinutes > 0 && bannersForRemaining.length > 0) {
                    const banner = bannersForRemaining.shift();
                    const duration = Math.min(banner.MINUTES, remainingMinutes);

                    const startTime = new Date(startFromTime);
                    startTime.setMinutes(startFromTime.getMinutes() + allocatedMinutes);
                    
                    const endTime = new Date(startTime);
                    endTime.setMinutes(startTime.getMinutes() + duration);

                    timeSlots.push([
                        banner.ID,
                        today,
                        moment(startTime).format('HH:mm:ss'),
                        moment(endTime).format('HH:mm:ss'),
                        banner.IMAGE_FOR_DESKTOP,
                        banner.IMAGE_FOR_MOBILE,
                        banner.TITLE,
                        duration,
                        banner.EVENT_SLUG || null,
                        banner.EVENT_ID || null,
                        banner.CATEGORY_NAME || null,
                        banner.CLOSING_SECONDS || null
                    ]);

                    allocatedMinutes += duration;
                    remainingMinutes -= duration;
                }

                // Insert new slots for full day
                if (timeSlots.length > 0) {
                    await new Promise((resolve, reject) => {
                        mm.executeQueryData(
                            `INSERT INTO banner_time_slots
                             (banner_id, date, start_time, end_time, 
                              image_for_desktop, image_for_mobile, title, duration,
                              event_slug, event_id, category_name, closing_seconds)
                             VALUES ?`,
                            [timeSlots],
                            supportKey,
                            (err) => err ? reject(err) : resolve()
                        );
                    });
                }

                console.log(`${supportKey} Rescheduled ${timeSlots.length} time slots for full day ${today}`);
                
                if (updatedBanner.STATUS != 1) {
                    return res.status(200).json({
                        "code": 200,
                        "message": "Banner deactivated and all remaining banners rescheduled successfully for full day."
                    });
                } else {
                    return res.status(200).json({
                        "code": 200,
                        "message": "AdBannerMaster information updated and time slots rescheduled successfully for full day."
                    });
                }

            } catch (schedulerError) {
                console.error(`${supportKey} Error in rescheduling after update: ${schedulerError.message}`);
                return res.status(200).json({
                    "code": 200,
                    "message": "AdBannerMaster information updated but rescheduling failed."
                });
            }
        });
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        return res.status(500).json({
            message: "Something went wrong."
        });
    }
};


exports.getBannersWithEvents = (req, res) => {
    const { pageIndex, pageSize, sortKey = 'ID', sortValue = 'DESC', filter = '', EVENT_NAME } = req.body;
    let start = 0;
    let end = 0;

    if (pageIndex && pageSize) {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let criteria = filter;
    const IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    const supportKey = req.headers['supportkey'];

    try {
        if (IS_FILTER_WRONG == "0") {
            // Base count query
            let countQuery = `select count(*) as cnt from ${viewAdBannerMaster} where 1 ${filter}`;
            
            // Base data query - NEVER include EVENT_NAME in SQL sort since it doesn't exist in the table
            let dataQuery = `select * from ${viewAdBannerMaster} where 1 ${filter}`;
            
            // Only apply SQL sorting for columns that exist in the table
            if (sortKey !== 'EVENT_NAME') {
                dataQuery += ` order by ${sortKey} ${sortValue}`;
            }
            
            // Add pagination if needed
            if (pageIndex && pageSize) {
                dataQuery += ` LIMIT ${start},${end}`;
            }

            // Execute count query
            mm.executeQuery(countQuery, supportKey, async (error, countResults) => {
                if (error) {
                    console.error(error);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                    return res.status(400).json({
                        code: 400,
                        message: "Failed to get adBannerMasters count.",
                    });
                }

                // Execute data query
                mm.executeQuery(dataQuery, supportKey, async (error, bannerResults) => {
                    if (error) {
                        console.error(error);
                        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                        return res.status(400).json({
                            code: 400,
                            message: "Failed to get adBannerMaster information."
                        });
                    }

                    try {
                        // Extract unique event IDs from banner results
                        const eventIds = [...new Set(
                            bannerResults
                                .map(item => item.EVENT_ID)
                                .filter(id => id)
                        )];

                        let eventsMap = {};
                        let eventFilter = {};

                        // If EVENT_NAME filter is provided, add it to the event query
                        if (EVENT_NAME) {
                            eventFilter.EVENT_NAME = { $regex: new RegExp(EVENT_NAME, 'i') };
                        }

                        // Get events (with optional name filter)
                        if (eventIds.length > 0) {
                            eventFilter._id = { $in: eventIds };
                            const events = await eventMaster.find(
                                eventFilter,
                                { _id: 1, EVENT_NAME: 1 }
                            ).lean();

                            eventsMap = events.reduce((map, event) => {
                                map[event._id.toString()] = event.EVENT_NAME;
                                return map;
                            }, {});
                        }

                        // Enhance results with EVENT_NAME
                        let enhancedResults = bannerResults.map(item => ({
                            ...item,
                            EVENT_NAME: item.EVENT_ID ? eventsMap[item.EVENT_ID.toString()] || null : null
                        }));

                        // Apply EVENT_NAME filter if specified
                        if (EVENT_NAME) {
                            enhancedResults = enhancedResults.filter(item => 
                                item.EVENT_NAME && item.EVENT_NAME.toLowerCase().includes(EVENT_NAME.toLowerCase())
                            );
                        }

                        // Apply sorting by EVENT_NAME if requested (in-memory sort)
                        if (sortKey === 'EVENT_NAME') {
                            enhancedResults.sort((a, b) => {
                                const aName = a.EVENT_NAME || '';
                                const bName = b.EVENT_NAME || '';
                                return sortValue === 'ASC' 
                                    ? aName.localeCompare(bName) 
                                    : bName.localeCompare(aName);
                            });
                            
                            // Apply pagination after sorting if needed
                            if (pageIndex && pageSize) {
                                enhancedResults = enhancedResults.slice(start, start + end);
                            }
                        }

                        // Recalculate count after filtering
                        const finalCount = EVENT_NAME ? enhancedResults.length : countResults[0].cnt;

                        return res.status(200).json({
                            code: 200,
                            message: "success",
                            count: finalCount,
                            data: enhancedResults
                        });

                    } catch (err) {
                        console.error("Error processing results:", err);
                        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
                        return res.status(500).json({
                            code: 500,
                            message: "Error while processing data."
                        });
                    }
                });
            });
        } else {
            return res.status(400).json({
                code: 400,
                message: "Invalid filter parameter."
            });
        }
    } catch (error) {
        console.error("Unexpected error:", error);
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};