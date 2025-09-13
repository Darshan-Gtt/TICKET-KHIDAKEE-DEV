const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const mongoose = require('mongoose');
const { Types } = require('mongoose');
const eventScheduleDetails = require('../../models/eventScheduleDetails');
const eventScheduleMaster = require('../../models/eventSchedule');
const eventMaster = require('../../models/event');
const VenueMaster = require('../../models/venue');

const applicationkey = process.env.APPLICATION_KEY;

var websiteSectionMapping = "website_section_mapping";
var viewWebsiteSectionMapping = "view_" + websiteSectionMapping;

function reqData(req) {

    var data = {
        SECTION_ID: req.body.SECTION_ID,
        EVENT_ID: req.body.EVENT_ID,
        SEQUENCE_NUMBER: req.body.SEQUENCE_NUMBER,
        STATUS: req.body.STATUS ? '1' : '0',
        CLIENT_ID: req.body.CLIENT_ID,
        BANNER_ID: req.body.BANNER_ID,
        DISPLAY_TIME: req.body.DISPLAY_TIME

    }
    return data;
}

exports.validate = function () {
    return [
        body('SECTION_ID').isInt().optional(),
        body('EVENT_ID').isInt().optional(),
        body('SEQUENCE_NUMBER').isInt().optional(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewWebsiteSectionMapping + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get websiteSectionMappings count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewWebsiteSectionMapping + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get websiteSectionMapping information."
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
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData('INSERT INTO ' + websiteSectionMapping + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save websiteSectionMapping information..."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "WebsiteSectionMapping information saved successfully...",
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
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData(`UPDATE ` + websiteSectionMapping + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to update websiteSectionMapping information."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "WebsiteSectionMapping information updated successfully...",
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

exports.getSectionsWithEvents_old = (req, res) => {
    const pageIndex = req.body.pageIndex;
    const pageSize = req.body.pageSize;
    const start = (pageIndex - 1) * pageSize;

    const sortKey = req.body.sortKey || 'sm.SEQUENCE_NUMBER';
    const sortValue = req.body.sortValue || 'ASC';

    const filter = req.body.filter || '';
    const CITY_ID = req.body.CITY_ID;

    const IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    const supportKey = req.headers['supportkey'];

    if (IS_FILTER_WRONG !== "0") {
        return res.send({ code: 400, message: "Invalid filter parameter." });
    }

    const countQuery = `SELECT COUNT(DISTINCT sm.ID) AS cnt FROM view_website_section_management sm LEFT JOIN view_website_section_mapping map ON sm.ID = map.SECTION_ID WHERE 1=1 AND sm.STATUS = 1 ${filter}`;
    const mainQuery = `
        SELECT 
            sm.ID AS SECTION_ID,
            sm.TITLE,
            sm.DESCRIPTION,
            sm.SECTION_TYPE,
            sm.SEQUENCE_NUMBER AS SECTION_SEQUENCE,
            sm.STATUS AS SECTION_STATUS,
            map.EVENT_ID,
            map.SEQUENCE_NUMBER AS EVENT_SEQUENCE,
            map.STATUS AS EVENT_STATUS,
            map.PLAY_NAME AS PLAY_NAME,
            map.PLAY_IMAGES AS PLAY_IMAGES,
            map.EVENT_TYPE AS EVENT_TYPE,
            map.LANGUAGES AS LANGUAGES
        FROM 
            view_website_section_management sm
        LEFT JOIN 
            view_website_section_mapping map ON sm.ID = map.SECTION_ID
        WHERE 1=1 AND sm.STATUS = 1 ${filter}
        ORDER BY ${sortKey} ${sortValue}
    `;

    try {
        mm.executeQuery(countQuery, supportKey, (err1, countResult) => {
            if (err1) {
                console.error(err1);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err1)}`, applicationkey);
                return res.send({ code: 500, message: "Failed to count sections." });
            }

            const totalCount = countResult[0].cnt;

            mm.executeQuery(mainQuery, supportKey, async (err2, rows) => {
                if (err2) {
                    console.error(err2);
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err2)}`, applicationkey);
                    return res.send({ code: 500, message: "Failed to fetch sections and events." });
                }

                const sectionMap = {};
                const eventIdSet = new Set();

                rows.forEach(row => {
                    const sectionId = row.SECTION_ID;
                    if (!sectionMap[sectionId]) {
                        sectionMap[sectionId] = {
                            SECTION_ID: sectionId,
                            TITLE: row.TITLE,
                            DESCRIPTION: row.DESCRIPTION,
                            SECTION_TYPE: row.SECTION_TYPE,
                            SEQUENCE_NUMBER: row.SECTION_SEQUENCE,
                            STATUS: row.SECTION_STATUS,
                            EVENTS: []
                        };
                    }

                    if (row.EVENT_ID && !sectionMap[sectionId].EVENTS.some(e => e.EVENT_ID === row.EVENT_ID)) {
                        sectionMap[sectionId].EVENTS.push({
                            EVENT_ID: row.EVENT_ID,
                            SEQUENCE_NUMBER: row.EVENT_SEQUENCE,
                            PLAY_NAME: row.PLAY_NAME,
                            PLAY_IMAGES: row.PLAY_IMAGES,
                            EVENT_TYPE: row.EVENT_TYPE,
                            LANGUAGES: row.LANGUAGES
                        });
                        eventIdSet.add(row.EVENT_ID);
                    }
                });

                const finalData = Object.values(sectionMap);

                // Fetch schedule data from MongoDB
                const playIds = Array.from(eventIdSet);
                let scheduleData = [];
                try {
                    const mongoFilter = { PLAY_ID: { $in: playIds } };
                    if (CITY_ID) mongoFilter.THEATER_CITY_ID = CITY_ID;

                    scheduleData = await schedulePlayDetailsMongo.find(mongoFilter).lean();
                } catch (mongoErr) {
                    console.error(mongoErr);
                    return res.send({ code: 500, message: "Failed to fetch schedule data." });
                }

                if (scheduleData.length === 0) {
                    return res.send({ code: 200, message: "success", count: 0, data: [] });
                }

                const playScheduleMap = {};

                // Only one schedule per PLAY_ID in the selected city
                scheduleData.forEach(s => {
                    if (!s.THEATER_CITY_ID || String(s.THEATER_CITY_ID) !== String(CITY_ID)) return;

                    const playId = s.PLAY_ID;

                    const { SCREEN_LAYOUT_JSON, ...rest } = s;

                    if (
                        !playScheduleMap[playId] ||
                        new Date(s.DATE) < new Date(playScheduleMap[playId].DATE)
                    ) {
                        playScheduleMap[playId] = {
                            ...rest,
                            THEATER_INFO: {
                                NAME: s.THEATRE_NAME || '',
                                ADDRESS: s.THEATRE_ADDRESS || ''
                            }
                        };
                    }
                });

                finalData.forEach(section => {
                    section.EVENTS = section.EVENTS
                        .filter(event => playScheduleMap[event.EVENT_ID])
                        .map(event => ({
                            ...event,
                            SCHEDULE_DETAILS: [playScheduleMap[event.EVENT_ID]]
                        }));
                });

                const filteredData = finalData.filter(sec => sec.EVENTS.length > 0);

                res.send({
                    code: 200,
                    message: "success",
                    count: totalCount,
                    data: filteredData
                });
            });
        });
    } catch (err) {
        console.error(err);
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
        res.send({ code: 500, message: "Something went wrong." });
    }
};

exports.saveSectionWithMappings = (req, res) => {
    const supportKey = req.headers['supportkey'];
    const sectionData = {
        TITLE: req.body.TITLE,
        DESCRIPTION: req.body.DESCRIPTION,
        SECTION_TYPE: req.body.SECTION_TYPE,
        SEQUENCE_NUMBER: req.body.SEQUENCE_NUMBER,
        STATUS: req.body.STATUS ? '1' : '0',
        CLIENT_ID: req.body.CLIENT_ID,
        // EVENT_NAME : req.body.EVENT_NAME,
        CREATED_MODIFIED_DATE: mm.getSystemDate(),
        READ_ONLY: 'N',
        ARCHIVE_FLAG: 'N'
    };

    const mappings = req.body.MAPPING;

    if (!mappings || !Array.isArray(mappings) || mappings.length === 0) {

        return res.status(422).json({
            code: 422,
            message: "At least one mapping is required."
        });
    }

    try {
        // Step 1: Insert into website_section_management
        mm.executeQueryData('INSERT INTO website_section_management SET ?', sectionData, supportKey, (err, result) => {
            if (err) {
                logger.error(supportKey + ' POST /saveSectionWithMappings ' + JSON.stringify(err), applicationkey);
                return res.send({
                    code: 400,
                    message: "Failed to insert section."
                });
            }

            const newSectionId = result.insertId;

            // Step 2: Prepare all mappings with SECTION_ID
            const mappingInsertData = mappings.map(item => [
                newSectionId,
                item.EVENT_ID,
                item.SEQUENCE_NUMBER,
                item.STATUS ? '1' : '0',
                sectionData.CLIENT_ID
            ]);
            const insertQuery = ` INSERT INTO ${websiteSectionMapping}(SECTION_ID, EVENT_ID, EVENT_TYPE ,SEQUENCE_NUMBER, STATUS, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?)`;

            let insertCount = 0;
            let hasErrorOccurred = false;

            mappings.forEach((item, index) => {
                const values = [
                    newSectionId,
                    item.EVENT_ID,
                    item.EVENT_TYPE,
                    item.SEQUENCE_NUMBER,
                    item.STATUS ? '1' : '0',
                    sectionData.CLIENT_ID
                ];

                mm.executeQueryData(insertQuery, values, supportKey, (err3, result3) => {
                    if (hasErrorOccurred) return;

                    if (err3) {
                        hasErrorOccurred = true;
                        logger.error(err3);
                        return res.send({
                            code: 400,
                            message: `Section saved, but failed to save mapping at index ${index}.`
                        });
                    }

                    insertCount++;
                    if (insertCount === mappings.length) {
                        return res.send({
                            code: 200,
                            message: "Section and mappings saved successfully.",
                            SECTION_ID: newSectionId
                        });
                    }
                });
            });

            // const insertQuery = `
            //     INSERT INTO ${websiteSectionMapping}
            //     (SECTION_ID, EVENT_ID, SEQUENCE_NUMBER, STATUS, CLIENT_ID)
            //     VALUES ?
            // `;

            // // Step 3: Insert all mappings=======================
            // mm.executeQueryDataMultiple(
            //     insertQuery,
            //     [mappingInsertData],
            //     supportKey,
            //     (err2, result2) => {
            //         if (err2) {
            //             logger.error(supportKey + ' POST /saveSectionWithMappings ' + JSON.stringify(err2), applicationkey);
            //             return res.send({
            //                 code: 400,
            //                 message: "Section saved, but failed to save mappings."
            //             });
            //         }

            //         return res.send({
            //             code: 200,
            //             message: "Section and mappings saved successfully.",
            //             SECTION_ID: newSectionId
            //         });
            //     }
            // );
        }
        );
    } catch (error) {
        logger.error(supportKey + ' POST /saveSectionWithMappings ' + JSON.stringify(error), applicationkey);
        res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.getSectionWithMappings = (req, res) => {
    const SECTION_ID = req.body.SECTION_ID;
    const supportKey = req.headers['supportkey'];

    if (!SECTION_ID) {
        return res.send({
            code: 400,
            message: "SECTION_ID is required."
        });
    }

    try {
        // Step 1: Get section details
        mm.executeQuery(
            `SELECT * FROM ${websiteSectionManagement} WHERE ID = ${SECTION_ID}`, supportKey, (err, sectionResults) => {
                if (err) {
                    logger.error(err);
                    return res.send({
                        code: 400,
                        message: "Failed to fetch section details."
                    });
                }

                if (sectionResults.length === 0) {
                    return res.status(404).json({
                        code: 404,
                        message: "Section not found."
                    });
                }

                const section = sectionResults[0];

                // Step 2: Get all mappings for this SECTION_ID
                mm.executeQuery(
                    `SELECT * FROM ${websiteSectionMapping} WHERE SECTION_ID = ${SECTION_ID}`,
                    supportKey,
                    (err, mappingResults) => {
                        if (err) {
                            logger.error(err);
                            return res.send({
                                code: 400,
                                message: "Failed to fetch section mappings."
                            });
                        }

                        return res.send({
                            code: 200,
                            message: "success",
                            section: section,
                            mappings: mappingResults
                        });
                    }
                );
            }
        );
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        return res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.updateSectionWithMappings_09_06 = (req, res) => {

    const supportKey = req.headers['supportkey'];
    const ID = req.body.ID;

    const data1 = {
        TITLE: req.body.TITLE,
        DESCRIPTION: req.body.DESCRIPTION,
        SECTION_TYPE: req.body.SECTION_TYPE,
        SEQUENCE_NUMBER: req.body.SEQUENCE_NUMBER,
        STATUS: req.body.STATUS ? '1' : '0',
    };

    const connection = mm.openConnection();
    const mappings = req.body.MAPPING;

    if (!mappings || !Array.isArray(mappings) || mappings.length === 0) {
        return res.status(422).json({
            code: 422,
            message: "At least one mapping is required."
        });
    }

    try {
        mm.executeDML(`UPDATE website_section_management SET TITLE = ?, SEQUENCE_NUMBER = ?, SECTION_TYPE = ?, DESCRIPTION = ?, STATUS = ? WHERE ID = ?`, [data1.TITLE, data1.SEQUENCE_NUMBER, data1.SECTION_TYPE, data1.DESCRIPTION, data1.STATUS, ID], supportKey, connection, (err, result) => {
            if (err) {
                mm.rollbackConnection(connection);
                console.error(err);
                logger.error(err);
                return res.send({
                    code: 400,
                    message: "Failed to update section."
                });
            }

            mm.executeDML('DELETE FROM website_section_mapping WHERE SECTION_ID = ?', [ID], supportKey, connection, (err, result1) => {
                if (err) {
                    mm.rollbackConnection(connection);
                    console.error(err);
                    logger.error(err);
                    return res.send({
                        code: 400,
                        message: "Failed to update section mappings."
                    });
                }

                let insertData = [];
                let insertQuery = `INSERT INTO website_section_mapping 
                            (SECTION_ID, EVENT_ID, EVENT_TYPE, SEQUENCE_NUMBER, STATUS, CLIENT_ID, BANNER_ID, DISPLAY_TIME) VALUES ?`;

                for (let i = 0; i < mappings.length; i++) {
                    const mapping = mappings[i];
                    insertData.push([
                        ID,
                        mapping._id,
                        req.body.SECTION_TYPE || 'E',
                        mapping.SEQUENCE_NUMBER || 0,
                        mapping.STATUS ? 1 : 0,
                        1,
                        mapping.BANNER_ID,
                        mapping.DISPLAY_TIME
                    ]);
                }

                mm.executeDML(insertQuery, [insertData], supportKey, connection, (err, result2) => {
                    if (err) {
                        mm.rollbackConnection(connection);
                        console.error(err);
                        logger.error(err);
                        return res.send({
                            code: 400,
                            message: "Failed to insert section mappings."
                        });
                    }

                    mm.commitConnection(connection);
                    return res.send({
                        code: 200,
                        message: "Success"
                    });
                });
            });
        });
    } catch (error) {
        mm.rollbackConnection(connection);
        console.error(error);
        logger.error(error);
        return res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

function executeQueryAsync(query, supportKey) {
    return new Promise((resolve, reject) => {
        mm.executeQuery(query, supportKey, (err, result) => {
            if (err) return reject(err);
            resolve(result);
        });
    });
}

exports.getHomeSectionsWithEvents12 = async (req, res) => {
    try {
        const pageIndex = parseInt(req.body.pageIndex) || 1;
        const pageSize = parseInt(req.body.pageSize) || 10;
        const start = (pageIndex - 1) * pageSize;

        const sortKey = req.body.sortKey || 'sm.SEQUENCE_NUMBER';
        const sortValue = req.body.sortValue || 'ASC';
        const filter = req.body.filter || '';
        const CITY_ID = req.body.CITY_ID;
        const supportKey = req.headers['supportkey'];

        if (mm.sanitizeFilter(filter) !== '0') {
            return res.send({
                code: 400,
                message: 'Invalid filter parameter.'
            });
        }

        const countQuery = `SELECT COUNT(DISTINCT sm.ID) AS cnt FROM view_website_section_management sm LEFT JOIN view_website_section_mapping map ON sm.ID = map.SECTION_ID WHERE sm.STATUS = 1 ${filter}`;

        const mainQuery = `SELECT sm.ID AS SECTION_ID, sm.TITLE, sm.DESCRIPTION, sm.SECTION_TYPE, sm.SEQUENCE_NUMBER AS SECTION_SEQUENCE, sm.STATUS AS SECTION_STATUS, map.EVENT_ID, map.BANNER_ID, map.SEQUENCE_NUMBER AS EVENT_SEQUENCE_NUMBER, map.STATUS AS MAPPING_STATUS, map.EVENT_TYPE, sm.IS_MAIN_BANNER FROM view_website_section_management sm LEFT JOIN view_website_section_mapping map ON sm.ID = map.SECTION_ID WHERE sm.STATUS = 1 ${filter} ORDER BY ${sortKey} ${sortValue} LIMIT ${start}, ${pageSize} `;

        const countResult = await new Promise((resolve, reject) =>
            mm.executeQuery(countQuery, supportKey, (err, result) => (err ? reject(err) : resolve(result)))
        );
        const totalCount = countResult[0].cnt;

        const rows = await new Promise((resolve, reject) =>
            mm.executeQuery(mainQuery, supportKey, (err, result) => (err ? reject(err) : resolve(result)))
        );

        const sectionMap = {};
        const eventIdSet = new Set();
        const bannerIdSet = new Set();

        row.forEach(row => {
            const sectionId = row.SECTION_ID;
            if (!sectionMap[sectionId]) {
                sectionMap[sectionId] = {
                    SECTION_ID: sectionId,
                    TITLE: row.TITLE,
                    DESCRIPTION: row.DESCRIPTION,
                    SECTION_TYPE: row.SECTION_TYPE,
                    SEQUENCE_NUMBER: row.SECTION_SEQUENCE,
                    STATUS: row.SECTION_STATUS,
                    IS_MAIN_BANNER: row.IS_MAIN_BANNER,
                    SECTION_DATA: [],
                };
            }

            // if (row.SECTION_TYPE === 'B' && row.BANNER_ID && !sectionMap[sectionId].SECTION_DATA.some(e => e._id === row.BANNER_ID)) {
            //     sectionMap[sectionId].SECTION_DATA.push({ _id: row.BANNER_ID });
            //     bannerIdSet.add(row.BANNER_ID);
            // } else if (row.EVENT_ID && !sectionMap[sectionId].SECTION_DATA.some(e => e._id === row.EVENT_ID)) {
            //     sectionMap[sectionId].SECTION_DATA.push({ _id: row.EVENT_ID });
            //     eventIdSet.add(row.EVENT_ID);
            // }
            console.log("row1234567", row);

            if (row.SECTION_TYPE === 'B' && row.BANNER_ID && !sectionMap[sectionId].SECTION_DATA.some(e => e._id === row.BANNER_ID)) {
                console.log("row.BANNER_ID", row.BANNER_ID, "row.EVENT_SEQUENCE_NUMBER", row.EVENT_SEQUENCE_NUMBER);
                sectionMap[sectionId].SECTION_DATA.push({ _id: row.BANNER_ID, sequence: row.EVENT_SEQUENCE_NUMBER });
                bannerIdSet.add(row.BANNER_ID);
            } else if (row.EVENT_ID && !sectionMap[sectionId].SECTION_DATA.some(e => e._id === row.EVENT_ID)) {
                console.log("row.EVENT_ID", row.EVENT_ID, "row.EVENT_SEQUENCE_NUMBER", row.EVENT_SEQUENCE_NUMBER);
                sectionMap[sectionId].SECTION_DATA.push({ _id: row.EVENT_ID, sequence: row.EVENT_SEQUENCE_NUMBER });
                eventIdSet.add(row.EVENT_ID);
            }
            console.log("sectionMap[sectionId].SECTION_DATA", sectionMap[sectionId].SECTION_DATA)
        });

        // Fetch banner data if applicable
        const bannerDataMap = {};
        if (bannerIdSet.size > 0) {
            const bannerIds = Array.from(bannerIdSet).map(id => `'${id}'`).join(',');
            const bannerQuery = `SELECT BANNER_ID, TITLE, IMG_URL FROM view_banner_city_mapping WHERE BANNER_ID IN (${bannerIds}) AND CITY_ID = ${CITY_ID}`;

            const bannerResults = await new Promise((resolve, reject) =>
                mm.executeQuery(bannerQuery, supportKey, (err, result) => (err ? reject(err) : resolve(result)))
            );

            // FIXED: Map using BANNER_ID instead of ID
            bannerResults.forEach(b => {
                bannerDataMap[b.BANNER_ID] = b;
            });
        }

        // Process event sections (Mongo)
        const eventIds = Array.from(eventIdSet);
        let mongoObjectIds;
        try {
            mongoObjectIds = eventIds.map(id => new Types.ObjectId(id));
        } catch (e) {
            console.error('Invalid EVENT_ID format:', e);
            return res.send({ code: 400, message: 'Invalid EVENT_ID format.' });
        }

        const mongoFilter = { EVENT_ID: { $in: mongoObjectIds } };
        console.log("mongoFilter", mongoFilter)
        if (CITY_ID) mongoFilter.VENUE_CITY_ID = parseInt(CITY_ID);

        const scheduleData = await eventScheduleDetails.find(mongoFilter, {
            SCHEDULE_EVENT_ID: 1,
            VENUE_ID: 1,
            BOOKING_STATUS: 1,
            VENUE_CITY: 1,
            VENUE_CITY_ID: 1,
            SHOW_DATE: 1,
            SHOW_TIME: 1,
        }).lean();
        console.log("scheduleData", scheduleData)
        const scheduleEventIds = scheduleData.map(ev => ev.SCHEDULE_EVENT_ID).filter(id => id);
        let scheduleEventObjectIds;
        try {
            scheduleEventObjectIds = scheduleEventIds.map(id => new Types.ObjectId(id));
        } catch (e) {
            console.error('Invalid SCHEDULE_EVENT_ID format:', e);
            return res.send({ code: 400, message: 'Invalid SCHEDULE_EVENT_ID format.' });
        }

        const masterData = await eventScheduleMaster.find(
            { _id: { $in: scheduleEventObjectIds } },
            { EVENT_ID: 1, IS_PUBLISHED: 1 }
        ).lean();

        const masterDataMap = {};
        masterData.forEach(md => {
            masterDataMap[md._id.toString()] = md;
        });

        const eventMasterIds = masterData.map(md => md.EVENT_ID).filter(id => id);
        let eventMasterObjectIds = [];
        try {
            eventMasterObjectIds = eventMasterIds.map(id => new Types.ObjectId(id));
        } catch (e) {
            console.error('Invalid EVENT_ID in eventScheduleMaster:', e);
            return res.send({ code: 400, message: 'Invalid EVENT_ID in schedule master.' });
        }

        const eventMasterData = await eventMaster.find(
            { _id: { $in: eventMasterObjectIds } },
            {
                EVENT_NAME: 1,
                CATEGORY_ID: 1,
                CATEGORY_NAME: 1,
                SUB_CATEGORY_ID: 1,
                SUB_CATEGORY_NAME: 1,
                LANGUAGE_IDS: 1,
                LANGUAGE_NAMES: 1,
                GENRE_IDS: 1,
                GENRE_NAMES: 1,
                TAGS: 1,
                TAGS_NAMES: 1,
                DURATION: 1,
                CERTIFICATES: 1,
                EVENT_IMAGE: 1,
            }
        ).lean();

        const eventMasterMap = {};
        eventMasterData.forEach(em => {
            eventMasterMap[em._id.toString()] = em;
        });

        const eventDataMap = {};
        scheduleData.forEach(ev => {
            const masterInfo = ev.SCHEDULE_EVENT_ID ? masterDataMap[ev.SCHEDULE_EVENT_ID.toString()] : null;
            const eventMasterInfo = (masterInfo && masterInfo.EVENT_ID)
                ? eventMasterMap[masterInfo.EVENT_ID.toString()] || null
                : null;

            eventDataMap[ev._id.toString()] = {
                ...ev,
                SCHEDULE_EVENT_MASTER: masterInfo || null,
                EVENT_MASTER: eventMasterInfo || null,
            };
        });
        const finalData = Object.values(sectionMap).map(section => {
            section.SECTION_DATA = section.SECTION_DATA
                .map(item => {
                    console.log("item", item)
                    console.log("section.SECTION_TYPE", section.SECTION_TYPE)
                    console.log("bannerDataMap", bannerDataMap)
                    console.log("eventDataMap", eventDataMap)
                    const data = section.SECTION_TYPE === 'B' ? bannerDataMap[item._id] : eventDataMap[item._id];
                    if (data) {
                        return { ...data, SEQUENCE: item.sequence };
                    }
                    return null;
                })
            // .filter(item => item)
            // .sort((a, b) => a.sequence - b.sequence);

            console.log("section123456", section)

            return section; // ✅ this was missing
        });
        return res.send({
            code: 200,
            message: 'success',
            count: totalCount,
            data: finalData,
        });

    } catch (err) {
        console.error(err);
        const supportKey = req.headers['supportkey'] || 'N/A';
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
        return res.send({ code: 500, message: 'Something went wrong.' });
    }
};

exports.getHomeSectionsWithEvents_original = async (req, res) => {
    try {
        const pageIndex = parseInt(req.body.pageIndex) || 1;
        const pageSize = parseInt(req.body.pageSize) || 10;
        const start = (pageIndex - 1) * pageSize;

        const sortKey = req.body.sortKey || 'sm.SEQUENCE_NUMBER';
        const sortValue = req.body.sortValue || 'ASC';
        const filter = req.body.filter || '';
        const CITY_ID = req.body.CITY_ID;
        const supportKey = req.headers['supportkey'];

        if (mm.sanitizeFilter(filter) !== '0') {
            return res.send({
                code: 400,
                message: 'Invalid filter parameter.'
            });
        }

        const countQuery = `SELECT COUNT(DISTINCT sm.ID) AS cnt FROM view_website_section_management sm LEFT JOIN view_website_section_mapping map ON sm.ID = map.SECTION_ID WHERE sm.STATUS = 1 ${filter}`;

        const mainQuery = `SELECT sm.ID AS SECTION_ID, sm.TITLE, sm.DESCRIPTION, sm.SECTION_TYPE, sm.SEQUENCE_NUMBER AS SECTION_SEQUENCE, sm.STATUS AS SECTION_STATUS, map.EVENT_ID, map.BANNER_ID, map.SEQUENCE_NUMBER AS EVENT_SEQUENCE_NUMBER, map.STATUS AS MAPPING_STATUS, map.EVENT_TYPE, sm.IS_MAIN_BANNER,sm.IS_MIXED_CATEGORY,sm.CATEGORY_ID FROM view_website_section_management sm LEFT JOIN view_website_section_mapping map ON sm.ID = map.SECTION_ID WHERE sm.STATUS = 1 ${filter} ORDER BY ${sortKey} ${sortValue} `;

        const countResult = await new Promise((resolve, reject) =>
            mm.executeQuery(countQuery, supportKey, (err, result) => (err ? reject(err) : resolve(result)))
        );
        const totalCount = countResult[0].cnt;

        const rows = await new Promise((resolve, reject) =>
            mm.executeQuery(mainQuery, supportKey, (err, result) => (err ? reject(err) : resolve(result)))
        );

        const sectionMap = {};
        const eventIdSet = new Set();
        const bannerIdSet = new Set();

        rows.forEach(row => {
            const sectionId = row.SECTION_ID;
            if (!sectionMap[sectionId]) {
                sectionMap[sectionId] = {
                    SECTION_ID: sectionId,
                    TITLE: row.TITLE,
                    DESCRIPTION: row.DESCRIPTION,
                    SECTION_TYPE: row.SECTION_TYPE,
                    IS_MIXED_CATEGORY: row.IS_MIXED_CATEGORY,
                    CATEGORY_ID: row.CATEGORY_ID,
                    SEQUENCE_NUMBER: row.SECTION_SEQUENCE,
                    STATUS: row.SECTION_STATUS,
                    IS_MAIN_BANNER: row.IS_MAIN_BANNER,
                    SECTION_DATA: [],
                };
            }
            if (row.SECTION_TYPE === 'B' && row.BANNER_ID && !sectionMap[sectionId].SECTION_DATA.some(e => e._id === row.BANNER_ID)) {
                sectionMap[sectionId].SECTION_DATA.push({ _id: row.BANNER_ID, sequence: row.EVENT_SEQUENCE_NUMBER });
                bannerIdSet.add(row.BANNER_ID);
            } else if (row.EVENT_ID && !sectionMap[sectionId].SECTION_DATA.some(e => e._id === row.EVENT_ID)) {
                sectionMap[sectionId].SECTION_DATA.push({ _id: row.EVENT_ID, sequence: row.EVENT_SEQUENCE_NUMBER });
                eventIdSet.add(row.EVENT_ID);
            }
        });

        // Fetch banner data if applicable
        const bannerDataMap = {};
        if (bannerIdSet.size > 0) {
            const bannerIds = Array.from(bannerIdSet).map(id => `'${id}'`).join(',');
            const bannerQuery = `SELECT BANNER_ID, TITLE, IMG_URL,REDIRECT_TYPE,PAGE_URL,EVENT_TYPE_ID FROM view_banner_city_mapping WHERE BANNER_ID IN (${bannerIds}) AND CITY_ID = ${CITY_ID}`;

            const bannerResults = await new Promise((resolve, reject) =>
                mm.executeQuery(bannerQuery, supportKey, (err, result) => (err ? reject(err) : resolve(result)))
            );

            // FIXED: Map using BANNER_ID instead of ID
            bannerResults.forEach(b => {
                bannerDataMap[b.BANNER_ID] = b;
            });
        }

        // Process event sections (Mongo)
        const eventIds = Array.from(eventIdSet);
        let mongoObjectIds;
        try {
            mongoObjectIds = eventIds.map(id => new Types.ObjectId(id));
        } catch (e) {
            console.error('Invalid EVENT_ID format:', e);
            return res.send({ code: 400, message: 'Invalid EVENT_ID format.' });
        }

        const mongoFilter = { _id: { $in: mongoObjectIds } };
        if (CITY_ID) mongoFilter.VENUE_CITY_ID = parseInt(CITY_ID);

        const scheduleData = await eventScheduleDetails.find(mongoFilter, {
            SCHEDULE_EVENT_ID: 1,
            VENUE_ID: 1,
            BOOKING_STATUS: 1,
            VENUE_CITY: 1,
            VENUE_CITY_ID: 1,
            SHOW_DATE: 1,
            SHOW_TIME: 1,
        }).lean();

        const scheduleEventIds = scheduleData.map(ev => ev.SCHEDULE_EVENT_ID).filter(id => id);
        let scheduleEventObjectIds;
        try {
            scheduleEventObjectIds = scheduleEventIds.map(id => new Types.ObjectId(id));
        } catch (e) {
            console.error('Invalid SCHEDULE_EVENT_ID format:', e);
            return res.send({ code: 400, message: 'Invalid SCHEDULE_EVENT_ID format.' });
        }

        const masterData = await eventScheduleMaster.find(
            { _id: { $in: scheduleEventObjectIds } },
            { EVENT_ID: 1, IS_PUBLISHED: 1 }
        ).lean();

        const masterDataMap = {};
        masterData.forEach(md => {
            masterDataMap[md._id.toString()] = md;
        });

        const eventMasterIds = masterData.map(md => md.EVENT_ID).filter(id => id);
        let eventMasterObjectIds = [];
        try {
            eventMasterObjectIds = eventMasterIds.map(id => new Types.ObjectId(id));
        } catch (e) {
            console.error('Invalid EVENT_ID in eventScheduleMaster:', e);
            return res.send({ code: 400, message: 'Invalid EVENT_ID in schedule master.' });
        }

        const eventMasterData = await eventMaster.find(
            { _id: { $in: eventMasterObjectIds } },
            {
                EVENT_NAME: 1,
                CATEGORY_ID: 1,
                CATEGORY_NAME: 1,
                SUB_CATEGORY_ID: 1,
                SUB_CATEGORY_NAME: 1,
                LANGUAGE_IDS: 1,
                LANGUAGE_NAMES: 1,
                GENRE_IDS: 1,
                GENRE_NAMES: 1,
                TAGS: 1,
                TAGS_NAMES: 1,
                DURATION: 1,
                CERTIFICATES: 1,
                EVENT_IMAGE: 1,
            }
        ).lean();

        const eventMasterMap = {};
        eventMasterData.forEach(em => {
            eventMasterMap[em._id.toString()] = em;
        });

        const eventDataMap = {};
        scheduleData.forEach(ev => {
            const masterInfo = ev.SCHEDULE_EVENT_ID ? masterDataMap[ev.SCHEDULE_EVENT_ID.toString()] : null;
            const eventMasterInfo = (masterInfo && masterInfo.EVENT_ID)
                ? eventMasterMap[masterInfo.EVENT_ID.toString()] || null
                : null;

            eventDataMap[ev._id.toString()] = {
                ...ev,
                SCHEDULE_EVENT_MASTER: masterInfo || null,
                EVENT_MASTER: eventMasterInfo || null,
            };
        });

        const finalData = Object.values(sectionMap).map(section => {
            section.SECTION_DATA = section.SECTION_DATA
                .map(item => {
                    const data = section.SECTION_TYPE === 'B' ? bannerDataMap[item._id] : eventDataMap[item._id];
                    if (data) {
                        return { ...data, SEQUENCE: item.sequence };
                    }
                    return null;
                })
                .filter(item => item)
                .sort((a, b) => a.sequence - b.sequence);

            return section; // ✅ this was missing
        });
        return res.send({
            code: 200,
            message: 'success',
            count: finalData.length,
            data: finalData,
        });

    } catch (err) {
        console.error(err);
        const supportKey = req.headers['supportkey'] || 'N/A';
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
        return res.send({ code: 500, message: 'Something went wrong.' });
    }
};

function transformAndFilterEvents1(events, requestedCityId) {
    return events.map(event => {
        // Collect all relevant schedule details for this event
        const allRelevantDetails = [];
        event.eventSchedules.forEach(schedule => {
            schedule.eventScheduleDetails.forEach(detail => {
                // Ensure detail is 'S' status and matches CITY_ID if provided
                if (detail.BOOKING_STATUS === 'S' && (!requestedCityId || detail.VENUE_CITY_ID === requestedCityId)) {
                    allRelevantDetails.push(detail);
                }
            });
        });

        // If no relevant details, return null or an empty object (will be filtered out)
        if (allRelevantDetails.length === 0) {
            return null; // This event won't appear in the final output
        }

        const uniqueDates = [...new Set(allRelevantDetails.map(detail => detail.SHOW_DATE))].sort();
        const uniqueCities = [...new Set(allRelevantDetails.map(detail => detail.VENUE_CITY))];

        const formatDate = dateStr => {
            if (!dateStr) return ''; // Handle cases where dateStr might be null
            const [year, month, day] = dateStr.split("-");
            return `${day}-${month}-${year}`;
        };

        const startDate = uniqueDates.length > 0 ? formatDate(uniqueDates[0]) : '';
        const endDate = uniqueDates.length > 0 ? formatDate(uniqueDates[uniqueDates.length - 1]) : '';

        // Construct the single, aggregated schedule detail
        const aggregatedScheduleDetail = {
            SHOW_START_DATES: `${startDate}${startDate && endDate && startDate !== endDate ? ` TO ${endDate}` : ''}`,
            SHOW_CITIES: uniqueCities.join(', '),
            // You might want to pick a representative venue ID/details or merge them
            VENUE_ID: allRelevantDetails[0]?.VENUE_ID, // Taking first available venue details
            venu_details: allRelevantDetails[0]?.venu_details || {},
        };

        // Return the event with its aggregated schedule information
        return {
            _id: event._id,
            EVENT_NAME: event.EVENT_NAME,
            CATEGORY_ID: event.CATEGORY_ID,
            CATEGORY_NAME: event.CATEGORY_NAME,
            SUB_CATEGORY_ID: event.SUB_CATEGORY_ID,
            SUB_CATEGORY_NAME: event.SUB_CATEGORY_NAME,
            LANGUAGE_IDS: event.LANGUAGE_IDS,
            LANGUAGE_NAMES: event.LANGUAGE_NAMES,
            GENRE_IDS: event.GENRE_IDS,
            GENRE_NAMES: event.GENRE_NAMES,
            TAGS: event.TAGS,
            TAGS_NAMES: event.TAGS_NAMES,
            EVENT_SLUG: event.EVENT_SLUG,
            SEQUENCE_NO: event.SEQUENCE_NO,
            STATUS: event.STATUS,
            EVENT_IMAGE: event.EVENT_IMAGE,
            IS_DRAFT: event.IS_DRAFT,
            // Include aggregated schedule data directly
            eventSchedules: [aggregatedScheduleDetail] // This is now an array containing one aggregated object
        };
    }).filter(event => event !== null); // Filter out events that had no relevant details
}

exports.getHomeSectionsWithEventsoLD = async (req, res) => {
    try {
        const pageIndex = parseInt(req.body.pageIndex) || 1;
        const pageSize = parseInt(req.body.pageSize) || 10;
        const start = (pageIndex - 1) * pageSize;

        const sortKey = req.body.sortKey || 'sm.SEQUENCE_NUMBER';
        const sortValue = req.body.sortValue || 'ASC';
        const rawFilter = req.body.filter || ''; // Use a different name for raw filter
        const CITY_ID = req.body.CITY_ID ? parseInt(req.body.CITY_ID) : null; // Ensure CITY_ID is a number or null
        const supportKey = req.headers['supportkey'];

        // Input validation for filter (assuming mm.sanitizeFilter returns '0' for safe)
        if (mm.sanitizeFilter(rawFilter) !== '0') {
            return res.send({
                code: 400,
                message: 'Invalid filter parameter.'
            });
        }
        // Construct the SQL filter string if needed.
        // For dynamic filters from req.body.filter, it's safer to build a parameterized query.
        // For now, let's assume `rawFilter` is safe to append directly,
        // or that it's an empty string for no additional filtering.
        const sqlFilter = rawFilter ? ` AND ${rawFilter}` : '';


        const countQuery = `SELECT COUNT(DISTINCT sm.ID) AS cnt FROM view_website_section_management sm LEFT JOIN view_website_section_mapping map ON sm.ID = map.SECTION_ID WHERE sm.STATUS = 1 ${sqlFilter}`;
        const mainQuery = `SELECT sm.ID AS SECTION_ID, sm.TITLE, sm.DESCRIPTION, sm.SECTION_TYPE, sm.SEQUENCE_NUMBER AS SECTION_SEQUENCE, sm.STATUS AS SECTION_STATUS, map.EVENT_ID, map.BANNER_ID, map.SEQUENCE_NUMBER AS EVENT_SEQUENCE_NUMBER, map.STATUS AS MAPPING_STATUS, map.EVENT_TYPE, sm.IS_MAIN_BANNER,sm.IS_MIXED_CATEGORY,sm.CATEGORY_ID FROM view_website_section_management sm LEFT JOIN view_website_section_mapping map ON sm.ID = map.SECTION_ID WHERE sm.STATUS = 1 ${sqlFilter} ORDER BY ${sortKey} ${sortValue} `;

        const countResult = await new Promise((resolve, reject) =>
            mm.executeQuery(countQuery, supportKey, (err, result) => (err ? reject(err) : resolve(result)))
        );
        // const totalCount = countResult[0].cnt; // Not strictly needed for the response structure

        const rows = await new Promise((resolve, reject) =>
            mm.executeQuery(mainQuery, supportKey, (err, result) => (err ? reject(err) : resolve(result)))
        );

        const sectionMap = {};
        const eventIdSet = new Set();
        const bannerIdSet = new Set();

        rows.forEach(row => {
            const sectionId = row.SECTION_ID;
            if (!sectionMap[sectionId]) {
                sectionMap[sectionId] = {
                    SECTION_ID: sectionId,
                    TITLE: row.TITLE,
                    DESCRIPTION: row.DESCRIPTION,
                    SECTION_TYPE: row.SECTION_TYPE,
                    IS_MIXED_CATEGORY: row.IS_MIXED_CATEGORY,
                    CATEGORY_ID: row.CATEGORY_ID,
                    SEQUENCE_NUMBER: row.SECTION_SEQUENCE,
                    STATUS: row.SECTION_STATUS,
                    IS_MAIN_BANNER: row.IS_MAIN_BANNER,
                    SECTION_DATA: [],
                };
            }

            // Ensure we add unique items to SECTION_DATA and collect IDs for batch fetching
            if (row.SECTION_TYPE === 'B' && row.BANNER_ID) {
                // Check if this banner ID is already added to prevent duplicates within a section
                if (!sectionMap[sectionId].SECTION_DATA.some(item => item.id === row.BANNER_ID)) {
                    sectionMap[sectionId].SECTION_DATA.push({ id: row.BANNER_ID, sequence: row.EVENT_SEQUENCE_NUMBER });
                    bannerIdSet.add(row.BANNER_ID);
                }
            } else if (row.EVENT_ID) {
                // Check if this event ID is already added to prevent duplicates within a section
                if (!sectionMap[sectionId].SECTION_DATA.some(item => item.id === row.EVENT_ID)) {
                    sectionMap[sectionId].SECTION_DATA.push({ id: row.EVENT_ID, sequence: row.EVENT_SEQUENCE_NUMBER });
                    eventIdSet.add(row.EVENT_ID);
                }
            }
        });

        // --- Fetch Banner Data (MySQL) ---
        const bannerDataMap = {};
        if (bannerIdSet.size > 0) {
            const bannerIds = Array.from(bannerIdSet).map(id => `'${id}'`).join(',');
            // Assuming view_banner_city_mapping has BANNER_ID, TITLE, IMG_URL, REDIRECT_TYPE, PAGE_URL, EVENT_TYPE_ID, CITY_ID
            let bannerQuery = `SELECT BANNER_ID, TITLE, IMG_URL, REDIRECT_TYPE, PAGE_URL, EVENT_TYPE_ID FROM view_banner_city_mapping WHERE BANNER_ID IN (${bannerIds})`;
            if (CITY_ID !== null) { // Add city filter for banners if provided
                bannerQuery += ` AND CITY_ID = ${CITY_ID}`;
            }

            const bannerResults = await new Promise((resolve, reject) =>
                mm.executeQuery(bannerQuery, supportKey, (err, result) => (err ? reject(err) : resolve(result)))
            );

            bannerResults.forEach(b => {
                bannerDataMap[b.BANNER_ID] = b;
            });
        }

        // --- Fetch Event Data (MongoDB) ---
        const eventDataFullMap = {}; // This will store the fully enriched and transformed event objects

        if (eventIdSet.size > 0) {
            const mongoEventIds = Array.from(eventIdSet).map(id => new Types.ObjectId(id));

            // 1. Fetch eventMaster details for all required events
            const eventMasterData = await eventMaster.find(
                { _id: { $in: mongoEventIds } },
                {
                    EVENT_NAME: 1,
                    CATEGORY_ID: 1,
                    CATEGORY_NAME: 1,
                    SUB_CATEGORY_ID: 1,
                    SUB_CATEGORY_NAME: 1,
                    LANGUAGE_IDS: 1,
                    LANGUAGE_NAMES: 1,
                    GENRE_IDS: 1,
                    GENRE_NAMES: 1,
                    TAGS: 1,
                    TAGS_NAMES: 1,
                    EVENT_SLUG: 1, // Added for consistency with previous transformation
                    SEQUENCE_NO: 1, // Added for consistency
                    STATUS: 1, // Added for consistency
                    EVENT_IMAGE: 1,
                    IS_DRAFT: 1, // Added for consistency
                    DURATION: 1,
                    CERTIFICATES: 1,
                }
            ).lean();

            // 2. Fetch eventScheduleMaster for these events
            const eventScheduleMasterData = await eventScheduleMaster.find(
                { EVENT_ID: { $in: mongoEventIds } },
                { _id: 1, EVENT_ID: 1, EVENT_NAME: 1, IS_PUBLISHED: 1 }
            ).lean();

            const scheduleMasterMap = {}; // Map schedule ID to its details
            eventScheduleMasterData.forEach(sch => {
                scheduleMasterMap[sch._id.toString()] = sch;
            });

            // 3. Fetch eventScheduleDetails for all schedules (filtered by CITY_ID and BOOKING_STATUS)
            const scheduleDetailsFilter = { SCHEDULE_EVENT_ID: { $in: Object.keys(scheduleMasterMap).map(id => new Types.ObjectId(id)) } };
            if (CITY_ID !== null) {
                scheduleDetailsFilter.VENUE_CITY_ID = CITY_ID;
            }
            scheduleDetailsFilter.BOOKING_STATUS = 'S'; // Only fetch "Sold" details

            const eventScheduleDetailsData = await eventScheduleDetails.find(scheduleDetailsFilter, {
                _id: 1, SCHEDULE_EVENT_ID: 1, VENUE_ID: 1, BOOKING_STATUS: 1,
                VENUE_CITY: 1, VENUE_CITY_ID: 1, FREQUENCY: 1, SHOW_DATE: 1, SHOW_TIME: 1
            }).lean();

            // 4. Fetch VenueMaster details
            const venueIds = [...new Set(eventScheduleDetailsData.map(d => d.VENUE_ID).filter(Boolean))];
            const venueData = await VenueMaster.find({ _id: { $in: venueIds } }).select('_id VENUE_NAME ADDRESS_DETAILS').lean();
            const venueMap = {};
            venueData.forEach(v => {
                venueMap[v._id.toString()] = {
                    VENUE_NAME: v.VENUE_NAME,
                    VENUE_DETAILED_ADDRESS: v.ADDRESS_DETAILS
                };
            });

            // 5. Consolidate all event-related data
            const enrichedEventsTemp = {}; // Map EVENT_ID to a partially enriched event object

            eventMasterData.forEach(event => {
                enrichedEventsTemp[event._id.toString()] = {
                    ...event,
                    eventSchedules: [] // Placeholder for schedules
                };
            });

            eventScheduleDetailsData.forEach(detail => {
                const schedule = scheduleMasterMap[detail.SCHEDULE_EVENT_ID.toString()];
                if (schedule && enrichedEventsTemp[schedule.EVENT_ID.toString()]) {
                    const eventObj = enrichedEventsTemp[schedule.EVENT_ID.toString()];
                    let existingSchedule = eventObj.eventSchedules.find(s => s._id.toString() === schedule._id.toString());

                    if (!existingSchedule) {
                        existingSchedule = { ...schedule, eventScheduleDetails: [] };
                        eventObj.eventSchedules.push(existingSchedule);
                    }

                    // Add venue details to the schedule detail
                    const detailWithVenue = {
                        ...detail,
                        venu_details: venueMap[detail.VENUE_ID?.toString()] || {}
                    };
                    existingSchedule.eventScheduleDetails.push(detailWithVenue);
                }
            });

            // 6. Apply final transformation (similar to transformEventData)
            const transformedEvents = transformAndFilterEvents(Object.values(enrichedEventsTemp), CITY_ID);

            transformedEvents.forEach(event => {
                eventDataFullMap[event._id.toString()] = event;
            });
        }

        // --- Final Assembly of Sections ---
        const finalData = Object.values(sectionMap).map(section => {
            section.SECTION_DATA = section.SECTION_DATA
                .map(item => {
                    if (section.SECTION_TYPE === 'B') {
                        // For banners, use the data from bannerDataMap
                        const banner = bannerDataMap[item.id]; // Use item.id as defined when pushing to SECTION_DATA
                        if (banner) {
                            return {
                                BANNER_ID: banner.BANNER_ID,
                                TITLE: banner.TITLE,
                                IMG_URL: banner.IMG_URL,
                                REDIRECT_TYPE: banner.REDIRECT_TYPE,
                                PAGE_URL: banner.PAGE_URL,
                                EVENT_TYPE_ID: banner.EVENT_TYPE_ID,
                                SEQUENCE: item.sequence // Use the sequence from the mapping
                            };
                        }
                    } else if (section.SECTION_TYPE === 'E') {
                        // For events, use the data from eventDataFullMap
                        const event = eventDataFullMap[item.id]; // Use item.id (which is EVENT_ID)
                        if (event) {
                            // Extract relevant fields for SECTION_DATA
                            // Note: The example output for SECTION_DATA for events is empty.
                            // If you want the full event object, just return 'event'.
                            // If you want a subset, define it here.
                            return {
                                _id: event._id,
                                EVENT_NAME: event.EVENT_NAME,
                                EVENT_IMAGE: event.EVENT_IMAGE,
                                EVENT_SLUG: event.EVENT_SLUG,
                                SHOW_START_DATES: event.eventSchedules[0]?.SHOW_START_DATES,
                                SHOW_CITIES: event.eventSchedules[0]?.SHOW_CITIES,
                                // Add any other fields you need for the event's SECTION_DATA
                                SEQUENCE: item.sequence // Use the sequence from the mapping
                            };
                        }
                    }
                    return null; // Item not found or not applicable
                })
                .filter(item => item) // Remove nulls
                .sort((a, b) => a.SEQUENCE - b.SEQUENCE); // Sort by the sequence from the mapping

            return section;
        });

        // Filter out sections that end up with no data after filtering
        const filteredFinalData = finalData.filter(section => section.SECTION_DATA.length > 0 || section.SECTION_TYPE !== 'E');
        // The above line ensures that event sections with no actual events are filtered out,
        // but banner sections (even if empty) might be included if desired by design.
        // If an empty event section should still show, remove `section.SECTION_DATA.length > 0` part.
        // Or if all empty sections should be filtered, make it simpler:
        // const filteredFinalData = finalData.filter(section => section.SECTION_DATA.length > 0);


        return res.send({
            code: 200,
            message: 'success',
            count: filteredFinalData.length, // Count of sections returned
            data: filteredFinalData,
        });

    } catch (err) {
        console.error("Error in getHomeSectionsWithEvents:", err);
        const supportKey = req.headers['supportkey'] || 'N/A';
        // Assuming 'logger' is defined and imported
        // logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
        return res.send({ code: 500, message: 'Something went wrong.' });
    }
};


exports.getHomeSectionsWithEventsOLD = async (req, res) => {
    try {
        const pageIndex = parseInt(req.body.pageIndex) || 1;
        const pageSize = parseInt(req.body.pageSize) || 2;
        const supportKey = req.headers['supportkey'];
        const CITY_ID = req.body.CITY_ID ? parseInt(req.body.CITY_ID) : null;

        const sortKey = req.body.sortKey || 'sm.SEQUENCE_NUMBER';
        const sortValue = req.body.sortValue || 'ASC';
        const rawFilter = req.body.filter || '';

        if (mm.sanitizeFilter(rawFilter) !== '0') {
            return res.send({ code: 400, message: 'Invalid filter parameter.' });
        }

        const sqlFilter = rawFilter ? ` AND ${rawFilter}` : '';

        // Get all sections and mappings
        const mainQuery = `
            SELECT sm.ID AS SECTION_ID, sm.TITLE, sm.DESCRIPTION, sm.SECTION_TYPE,
                   sm.SEQUENCE_NUMBER AS SECTION_SEQUENCE, sm.STATUS AS SECTION_STATUS,
                   sm.IS_MAIN_BANNER, sm.IS_MIXED_CATEGORY, sm.CATEGORY_ID,
                   map.EVENT_ID, map.BANNER_ID, map.SEQUENCE_NUMBER AS EVENT_SEQUENCE_NUMBER,
                   map.STATUS AS MAPPING_STATUS, map.EVENT_TYPE
            FROM view_website_section_management sm
            LEFT JOIN view_website_section_mapping map ON sm.ID = map.SECTION_ID
            WHERE sm.STATUS = 1 ${sqlFilter}
            ORDER BY ${sortKey} ${sortValue}
        `;

        const rows = await new Promise((resolve, reject) =>
            mm.executeQuery(mainQuery, supportKey, (err, result) => err ? reject(err) : resolve(result))
        );

        const sectionMap = {};
        const eventIdSet = new Set();
        const bannerIdSet = new Set();

        rows.forEach(row => {
            const sectionId = row.SECTION_ID;
            if (!sectionMap[sectionId]) {
                sectionMap[sectionId] = {
                    SECTION_ID: sectionId,
                    TITLE: row.TITLE,
                    DESCRIPTION: row.DESCRIPTION,
                    SECTION_TYPE: row.SECTION_TYPE,
                    IS_MIXED_CATEGORY: row.IS_MIXED_CATEGORY,
                    CATEGORY_ID: row.CATEGORY_ID,
                    SEQUENCE_NUMBER: row.SECTION_SEQUENCE,
                    STATUS: row.SECTION_STATUS,
                    IS_MAIN_BANNER: row.IS_MAIN_BANNER,
                    SECTION_DATA: [],
                };
            }

            if (row.SECTION_TYPE === 'B' && row.BANNER_ID) {
                if (!sectionMap[sectionId].SECTION_DATA.some(i => i.id === row.BANNER_ID)) {
                    sectionMap[sectionId].SECTION_DATA.push({ id: row.BANNER_ID, sequence: row.EVENT_SEQUENCE_NUMBER });
                    bannerIdSet.add(row.BANNER_ID);
                }
            } else if (row.EVENT_ID) {
                if (!sectionMap[sectionId].SECTION_DATA.some(i => i.id === row.EVENT_ID)) {
                    sectionMap[sectionId].SECTION_DATA.push({ id: row.EVENT_ID, sequence: row.EVENT_SEQUENCE_NUMBER });
                    eventIdSet.add(row.EVENT_ID);
                }
            }
        });

        // Fetch banners
        const bannerDataMap = {};
        if (bannerIdSet.size > 0) {
            const bannerIds = Array.from(bannerIdSet).map(id => `'${id}'`).join(',');
            let bannerQuery = `SELECT BANNER_ID, TITLE, IMG_URL, REDIRECT_TYPE, PAGE_URL, EVENT_TYPE_ID FROM view_banner_city_mapping WHERE BANNER_ID IN (${bannerIds})`;
            if (CITY_ID !== null) {
                bannerQuery += ` AND CITY_ID = ${CITY_ID}`;
            }

            const bannerResults = await new Promise((resolve, reject) =>
                mm.executeQuery(bannerQuery, supportKey, (err, result) => err ? reject(err) : resolve(result))
            );

            bannerResults.forEach(b => {
                bannerDataMap[b.BANNER_ID] = b;
            });
        }

        // Fetch event data
        const eventDataFullMap = {};
        if (eventIdSet.size > 0) {
            const eventIdsArray = Array.from(eventIdSet);
            const mongoEventIds = eventIdsArray.filter(id => Types.ObjectId.isValid(id)).map(id => new Types.ObjectId(id));

            const [eventMasterData, eventScheduleMasterData] = await Promise.all([
                eventMaster.find(
                    { _id: { $in: mongoEventIds } },
                    {
                        EVENT_NAME: 1, CATEGORY_ID: 1, CATEGORY_NAME: 1, SUB_CATEGORY_ID: 1, SUB_CATEGORY_NAME: 1,
                        LANGUAGE_IDS: 1, LANGUAGE_NAMES: 1, GENRE_IDS: 1, GENRE_NAMES: 1, TAGS: 1, TAGS_NAMES: 1,
                        EVENT_SLUG: 1, EVENT_IMAGE: 1, DURATION: 1, CERTIFICATES: 1, STATUS: 1,
                        SEQUENCE_NO: 1, IS_DRAFT: 1
                    }
                ).lean(),
                eventScheduleMaster.find(
                    { EVENT_ID: { $in: mongoEventIds } },
                    { _id: 1, EVENT_ID: 1, EVENT_NAME: 1, IS_PUBLISHED: 1 }
                ).lean()
            ]);

            const scheduleMasterMap = {};
            eventScheduleMasterData.forEach(sch => {
                scheduleMasterMap[sch._id.toString()] = sch;
            });

            const scheduleEventIds = Object.keys(scheduleMasterMap).map(id => new Types.ObjectId(id));
            const scheduleFilter = {
                SCHEDULE_EVENT_ID: { $in: scheduleEventIds },
                BOOKING_STATUS: 'S'
            };
            if (CITY_ID !== null) scheduleFilter.VENUE_CITY_ID = CITY_ID;

            const eventScheduleDetailsData = await eventScheduleDetails.find(scheduleFilter, {
                _id: 1, SCHEDULE_EVENT_ID: 1, VENUE_ID: 1, BOOKING_STATUS: 1,
                VENUE_CITY: 1, VENUE_CITY_ID: 1, FREQUENCY: 1, SHOW_DATE: 1, SHOW_TIME: 1
            }).lean();

            const venueIds = [...new Set(eventScheduleDetailsData.map(d => d.VENUE_ID).filter(Boolean))];
            const venueData = await VenueMaster.find({ _id: { $in: venueIds } })
                .select('_id VENUE_NAME ADDRESS_DETAILS')
                .lean();

            const venueMap = {};
            venueData.forEach(v => {
                venueMap[v._id.toString()] = {
                    VENUE_NAME: v.VENUE_NAME,
                    VENUE_DETAILED_ADDRESS: v.ADDRESS_DETAILS
                };
            });

            const enrichedEventsTemp = {};
            eventMasterData.forEach(event => {
                enrichedEventsTemp[event._id.toString()] = {
                    ...event,
                    eventSchedules: []
                };
            });

            eventScheduleDetailsData.forEach(detail => {
                const schedule = scheduleMasterMap[detail.SCHEDULE_EVENT_ID.toString()];
                if (schedule && enrichedEventsTemp[schedule.EVENT_ID.toString()]) {
                    const eventObj = enrichedEventsTemp[schedule.EVENT_ID.toString()];
                    let existingSchedule = eventObj.eventSchedules.find(s => s._id.toString() === schedule._id.toString());

                    if (!existingSchedule) {
                        existingSchedule = { ...schedule, eventScheduleDetails: [] };
                        eventObj.eventSchedules.push(existingSchedule);
                    }

                    const detailWithVenue = {
                        ...detail,
                        venu_details: venueMap[detail.VENUE_ID?.toString()] || {}
                    };
                    existingSchedule.eventScheduleDetails.push(detailWithVenue);
                }
            });

            // Now transform events using the helper function
            const transformedEvents = transformAndFilterEvents(Object.values(enrichedEventsTemp), CITY_ID);

            transformedEvents.forEach(event => {
                eventDataFullMap[event._id.toString()] = event;
            });
        }

        // Combine section data with banners/events
        const finalData = Object.values(sectionMap).map(section => {
            section.SECTION_DATA = section.SECTION_DATA
                .map(item => {
                    if (section.SECTION_TYPE === 'B') {
                        const banner = bannerDataMap[item.id];
                        return banner ? { ...banner, SEQUENCE: item.sequence } : null;
                    } else if (section.SECTION_TYPE === 'E') {
                        const event = eventDataFullMap[item.id];
                        return event ? { ...event, SEQUENCE: item.sequence } : null;
                    }
                    return null;
                })
                .filter(Boolean)
                .sort((a, b) => a.SEQUENCE - b.SEQUENCE);

            return section;
        });

        // PAGINATION with MAIN BANNER on page 1 only
        const mainBannerSection = finalData.find(section => section.IS_MAIN_BANNER === 1);
        const otherSections = finalData.filter(section => section.IS_MAIN_BANNER !== 1);
        otherSections.sort((a, b) => a.SEQUENCE_NUMBER - b.SEQUENCE_NUMBER);

        let paginatedSections = [];

        if (pageIndex === 1 && mainBannerSection) {
            paginatedSections = [mainBannerSection, ...otherSections.slice(0, pageSize - 1)];
        } else {
            const offset = (pageIndex - 2) * pageSize + (pageIndex === 1 ? 0 : 1);
            paginatedSections = otherSections.slice(offset, offset + pageSize);
        }

        const totalSectionCount = otherSections.length + (mainBannerSection ? 1 : 0);

        return res.send({
            code: 200,
            message: 'success',
            count: totalSectionCount,
            data: paginatedSections,
        });

    } catch (err) {
        console.error("Error in getHomeSectionsWithEvents:", err);
        return res.send({ code: 500, message: 'Something went wrong.' });
    }
};


function transformAndFilterEvents(events, requestedCityId) {
    return events.map(event => {
        const allRelevantDetails = [];
        event.eventSchedules.forEach(schedule => {
            schedule.eventScheduleDetails.forEach(detail => {
                if (detail.BOOKING_STATUS === 'S' && (!requestedCityId || detail.VENUE_CITY_ID === requestedCityId)) {
                    allRelevantDetails.push(detail);
                }
            });
        });

        if (allRelevantDetails.length === 0) {
            return null;
        }

        const uniqueDates = [...new Set(allRelevantDetails.map(d => d.SHOW_DATE))].sort();
        const uniqueCities = [...new Set(allRelevantDetails.map(d => d.VENUE_CITY))];
        const showTimes = [...new Set(allRelevantDetails.map(d => d.SHOW_TIME))];

        const formatDate = dateStr => {
            if (!dateStr) return '';
            const [year, month, day] = dateStr.split("-");
            return `${day}-${month}-${year}`;
        };

        const startDate = uniqueDates.length > 0 ? formatDate(uniqueDates[0]) : '';
        const endDate = uniqueDates.length > 0 ? formatDate(uniqueDates[uniqueDates.length - 1]) : '';

        // Format comma-separated strings from arrays if needed (like Language, Genre, Tags)
        const toCommaString = val => {
            if (!val) return '';
            if (Array.isArray(val)) return val.join(',');
            if (typeof val === 'string') return val;
            return '';
        };

        // Ensure sub category name can be string or array
        const subCategoryName = event.SUB_CATEGORY_NAME || '';
        const tagsNames = event.TAGS_NAMES || '';
        const genreNames = event.GENRE_NAMES || '';
        const languageNames = event.LANGUAGE_NAMES || '';

        return {
            _id: event._id.toString(),
            EVENT_NAME: event.EVENT_NAME || '',
            EVENT_IMAGE: event.EVENT_IMAGE || '',
            EVENT_SLUG: event.EVENT_SLUG || '',
            SHOW_START_DATES: startDate && endDate ? `${startDate} TO ${endDate}` : (startDate || endDate || ''),
            SHOW_CITIES: uniqueCities.join(', '),
            LANGUAGE_NAMES: languageNames,
            GENRE_NAMES: genreNames,
            SUB_CATEGORY_NAME: subCategoryName,
            TAGS_NAMES: tagsNames,
            SHOW_TIME: showTimes.join(', '),
            CATEGORY_ID: event.CATEGORY_ID ? event.CATEGORY_ID.toString() : '',
            CATEGORY_NAME: event.CATEGORY_NAME || '',
            SEQUENCE: event.SEQUENCE_NO || 0,
			PUBLISH_FOR_GUEST: event.eventSchedules?.[0]?.PUBLISH_FOR_GUEST || null,
			IS_PROMOTED: event.IS_PROMOTED || null,
        };
    }).filter(e => e !== null);
}

exports.updateSectionWithMappings = (req, res) => {

    const supportKey = req.headers['supportkey'];
    const ID = req.body.ID;

    const data1 = {
        TITLE: req.body.TITLE,
        DESCRIPTION: req.body.DESCRIPTION,
        SECTION_TYPE: req.body.SECTION_TYPE,
        SEQUENCE_NUMBER: req.body.SEQUENCE_NUMBER,
        STATUS: req.body.STATUS ? '1' : '0',
    };

    const connection = mm.openConnection();
    const mappings = req.body.MAPPING;

    if (!mappings || !Array.isArray(mappings) || mappings.length === 0) {
        return res.status(422).json({
            code: 422,
            message: "At least one mapping is required."
        });
    }

    try {
        mm.executeDML(`UPDATE website_section_management SET TITLE = ?, SEQUENCE_NUMBER = ?, SECTION_TYPE = ?, DESCRIPTION = ?, STATUS = ? WHERE ID = ?`, [data1.TITLE, data1.SEQUENCE_NUMBER, data1.SECTION_TYPE, data1.DESCRIPTION, data1.STATUS, ID], supportKey, connection, (err, result) => {
            if (err) {
                mm.rollbackConnection(connection);
                console.error(err);
                logger.error(err);
                return res.send({
                    code: 400,
                    message: "Failed to update section."
                });
            }

            mm.executeDML('DELETE FROM website_section_mapping WHERE SECTION_ID = ?', [ID], supportKey, connection, (err, result1) => {
                if (err) {
                    mm.rollbackConnection(connection);
                    console.error(err);
                    logger.error(err);
                    return res.send({
                        code: 400,
                        message: "Failed to update section mappings."
                    });
                }

                let insertData = [];
                let insertQuery = `INSERT INTO website_section_mapping 
                            (SECTION_ID, EVENT_ID, EVENT_TYPE, SEQUENCE_NUMBER, STATUS, CLIENT_ID, BANNER_ID, DISPLAY_TIME) VALUES ?`;

                for (let i = 0; i < mappings.length; i++) {
                    const mapping = mappings[i];
                    insertData.push([
                        ID,
                        mapping._id,
                        req.body.SECTION_TYPE || 'E',
                        i+1,
						//mapping.SEQUENCE_NUMBER || mapping.SEQUENCE_NO,
                        mapping.STATUS ? 1 : 0,
                        1,
                        mapping.BANNER_ID,
                        mapping.DISPLAY_TIME
                    ]);
                }

                mm.executeDML(insertQuery, [insertData], supportKey, connection, (err, result2) => {
                    if (err) {
                        mm.rollbackConnection(connection);
                        console.error(err);
                        logger.error(err);
                        return res.send({
                            code: 400,
                            message: "Failed to insert section mappings."
                        });
                    }

                    mm.commitConnection(connection);
                    return res.send({
                        code: 200,
                        message: "Success"
                    });
                });
            });
        });
    } catch (error) {
        mm.rollbackConnection(connection);
        console.error(error);
        logger.error(error);
        return res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.getHomeSectionsWithEvents = async (req, res) => {
    try {
        const pageIndex = parseInt(req.body.pageIndex) || 1;
        const pageSize = parseInt(req.body.pageSize) || 2;
        const supportKey = req.headers['supportkey'];
        const CITY_ID = req.body.CITY_ID ? parseInt(req.body.CITY_ID) : null;

        const sortKey = req.body.sortKey || 'sm.SEQUENCE_NUMBER';
        const sortValue = req.body.sortValue || 'ASC';
        const rawFilter = req.body.filter || '';

        if (mm.sanitizeFilter(rawFilter) !== '0') {
            return res.send({ code: 400, message: 'Invalid filter parameter.' });
        }

        const sqlFilter = rawFilter ? ` AND ${rawFilter}` : '';

        const mainQuery = `
            SELECT sm.ID AS SECTION_ID, sm.TITLE, sm.DESCRIPTION, sm.SECTION_TYPE,
                   sm.SEQUENCE_NUMBER AS SECTION_SEQUENCE, sm.STATUS AS SECTION_STATUS,
                   sm.IS_MAIN_BANNER, sm.IS_MIXED_CATEGORY, sm.CATEGORY_ID,
                   map.EVENT_ID, map.BANNER_ID, map.SEQUENCE_NUMBER AS EVENT_SEQUENCE_NUMBER,
                   map.STATUS AS MAPPING_STATUS, map.EVENT_TYPE
            FROM view_website_section_management sm
            LEFT JOIN view_website_section_mapping map ON sm.ID = map.SECTION_ID
            WHERE sm.STATUS = 1 ${sqlFilter}
            ORDER BY ${sortKey} ${sortValue}
        `;

        const rows = await new Promise((resolve, reject) =>
            mm.executeQuery(mainQuery, supportKey, (err, result) => err ? reject(err) : resolve(result))
        );

        const sectionMap = {};
        const eventIdSet = new Set();
        const bannerIdSet = new Set();

        rows.forEach(row => {
            const sectionId = row.SECTION_ID;
            if (!sectionMap[sectionId]) {
                sectionMap[sectionId] = {
                    SECTION_ID: sectionId,
                    TITLE: row.TITLE,
                    DESCRIPTION: row.DESCRIPTION,
                    SECTION_TYPE: row.SECTION_TYPE,
                    IS_MIXED_CATEGORY: row.IS_MIXED_CATEGORY,
                    CATEGORY_ID: row.CATEGORY_ID,
                    SEQUENCE_NUMBER: row.SECTION_SEQUENCE,
                    STATUS: row.SECTION_STATUS,
                    IS_MAIN_BANNER: row.IS_MAIN_BANNER,
                    SECTION_DATA: [],
                };
            }

            if (row.SECTION_TYPE === 'B' && row.BANNER_ID) {
                if (!sectionMap[sectionId].SECTION_DATA.some(i => i.id === row.BANNER_ID)) {
                    sectionMap[sectionId].SECTION_DATA.push({ id: row.BANNER_ID, sequence: row.EVENT_SEQUENCE_NUMBER });
                    bannerIdSet.add(row.BANNER_ID);
                }
            } else if (row.EVENT_ID) {
                if (!sectionMap[sectionId].SECTION_DATA.some(i => i.id === row.EVENT_ID)) {
                    sectionMap[sectionId].SECTION_DATA.push({ id: row.EVENT_ID, sequence: row.EVENT_SEQUENCE_NUMBER });
                    eventIdSet.add(row.EVENT_ID);
                }
            }
        });

        const bannerDataMap = {};
        if (bannerIdSet.size > 0) {
            const bannerIds = Array.from(bannerIdSet).map(id => `'${id}'`).join(',');
            let bannerQuery = `SELECT BANNER_ID, TITLE, IMG_URL, REDIRECT_TYPE, PAGE_URL, CATEGORY_NAME, EVENT_TYPE_ID,DISPLAY_TIME FROM view_banner_city_mapping WHERE BANNER_ID IN (${bannerIds}) AND STATUS = 'M' AND IS_ACTIVE = 1 and BANNER_STATUS = 1 `;
            if (CITY_ID !== null) {
                bannerQuery += ` AND CITY_ID = ${CITY_ID}`;
            }

            const bannerResults = await new Promise((resolve, reject) =>
                mm.executeQuery(bannerQuery, supportKey, (err, result) => err ? reject(err) : resolve(result))
            );

            bannerResults.forEach(b => {
                bannerDataMap[b.BANNER_ID] = b;
            });
        }

        const eventDataFullMap = {};
        if (eventIdSet.size > 0) {
            const eventIdsArray = Array.from(eventIdSet);
            const mongoEventIds = eventIdsArray.filter(id => Types.ObjectId.isValid(id)).map(id => new Types.ObjectId(id));

            const [eventMasterData, eventScheduleMasterData] = await Promise.all([
                eventMaster.find(
                    { _id: { $in: mongoEventIds } },
                    {
                        EVENT_NAME: 1, CATEGORY_ID: 1, CATEGORY_NAME: 1, SUB_CATEGORY_ID: 1, SUB_CATEGORY_NAME: 1,
                        LANGUAGE_IDS: 1, LANGUAGE_NAMES: 1, GENRE_IDS: 1, GENRE_NAMES: 1, TAGS: 1, TAGS_NAMES: 1,
                        EVENT_SLUG: 1, EVENT_IMAGE: 1, DURATION: 1, CERTIFICATES: 1, STATUS: 1,
                        SEQUENCE_NO: 1, IS_DRAFT: 1
                    }
                ).lean(),
                eventScheduleMaster.find(
                    { EVENT_ID: { $in: mongoEventIds } },
                    { _id: 1, EVENT_ID: 1, EVENT_NAME: 1, IS_PUBLISHED: 1, PUBLISH_FOR_GUEST: 1, IS_PROMOTED: 1 }
                ).lean()
            ]);

            const scheduleMasterMap = {};
            eventScheduleMasterData.forEach(sch => {
                scheduleMasterMap[sch._id.toString()] = sch;
            });

            const scheduleEventIds = Object.keys(scheduleMasterMap).map(id => new Types.ObjectId(id));
            const scheduleFilter = {
                SCHEDULE_EVENT_ID: { $in: scheduleEventIds },
                BOOKING_STATUS: 'S'
            };
            if (CITY_ID !== null) scheduleFilter.VENUE_CITY_ID = CITY_ID;

            const eventScheduleDetailsData = await eventScheduleDetails.find(scheduleFilter, {
                _id: 1, SCHEDULE_EVENT_ID: 1, VENUE_ID: 1, BOOKING_STATUS: 1,
                VENUE_CITY: 1, VENUE_CITY_ID: 1, FREQUENCY: 1, SHOW_DATE: 1, SHOW_TIME: 1
            }).lean();

            const venueIds = [...new Set(eventScheduleDetailsData.map(d => d.VENUE_ID).filter(Boolean))];
            const venueData = await VenueMaster.find({ _id: { $in: venueIds } })
                .select('_id VENUE_NAME ADDRESS_DETAILS')
                .lean();

            const venueMap = {};
            venueData.forEach(v => {
                venueMap[v._id.toString()] = {
                    VENUE_NAME: v.VENUE_NAME,
                    VENUE_DETAILED_ADDRESS: v.ADDRESS_DETAILS
                };
            });

            const enrichedEventsTemp = {};
            eventMasterData.forEach(event => {
                enrichedEventsTemp[event._id.toString()] = {
                    ...event,
                    eventSchedules: []
                };
            });

            eventScheduleDetailsData.forEach(detail => {
                const schedule = scheduleMasterMap[detail.SCHEDULE_EVENT_ID.toString()];
                if (schedule && enrichedEventsTemp[schedule.EVENT_ID.toString()]) {
                    const eventObj = enrichedEventsTemp[schedule.EVENT_ID.toString()];
                    let existingSchedule = eventObj.eventSchedules.find(s => s._id.toString() === schedule._id.toString());

                    if (!existingSchedule) {
                        existingSchedule = { ...schedule, eventScheduleDetails: [] };
                        eventObj.eventSchedules.push(existingSchedule);
                    }

                    const detailWithVenue = {
                        ...detail,
                        venu_details: venueMap[detail.VENUE_ID?.toString()] || {}
                    };
                    existingSchedule.eventScheduleDetails.push(detailWithVenue);
                }
            });

            const transformedEvents = transformAndFilterEvents(Object.values(enrichedEventsTemp), CITY_ID);

            transformedEvents.forEach(event => {
                eventDataFullMap[event._id.toString()] = event;
            });
        }

        const finalData = Object.values(sectionMap).map(section => {
            section.SECTION_DATA = section.SECTION_DATA
                .map(item => {
                    if (section.SECTION_TYPE === 'B') {
                        const banner = bannerDataMap[item.id];
                        return banner ? { ...banner, SEQUENCE: item.sequence } : null;
                    } else if (section.SECTION_TYPE === 'E') {
                        const event = eventDataFullMap[item.id];
                        return event ? { ...event, SEQUENCE: item.sequence } : null;
                    }
                    return null;
                })
                .filter(Boolean)
                .sort((a, b) => a.SEQUENCE - b.SEQUENCE);

            return section;
        });

        // ✅ FILTER SECTIONS WITH NON-EMPTY SECTION_DATA
        const nonEmptySections = finalData.filter(section => section.SECTION_DATA.length > 0);

        // ✅ PAGINATION WITH MAIN BANNER ON PAGE 1 ONLY
        const mainBannerSection = nonEmptySections.find(section => section.IS_MAIN_BANNER === 1);
        const otherSections = nonEmptySections.filter(section => section.IS_MAIN_BANNER !== 1);
        otherSections.sort((a, b) => a.SEQUENCE_NUMBER - b.SEQUENCE_NUMBER);

        let paginatedSections = [];

        if (pageIndex === 1 && mainBannerSection) {
            paginatedSections = [mainBannerSection, ...otherSections.slice(0, pageSize - 1)];
        } else {
            const offset = (pageIndex - 1) * pageSize - (mainBannerSection ? 1 : 0);
            paginatedSections = otherSections.slice(offset, offset + pageSize);
        }

        const totalSectionCount = nonEmptySections.length;

        return res.send({
            code: 200,
            message: 'success',
            count: totalSectionCount,
            data: paginatedSections,
        });

    } catch (err) {
        console.error("Error in getHomeSectionsWithEvents:", err);
        return res.send({ code: 500, message: 'Something went wrong.' });
    }
};

